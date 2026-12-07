/**
 * INFRASTRUCTURE 3.0 — UNIVERSAL EXPORT MANAGER
 *
 * Capa de TRABAJOS sobre Universal Export Engine 2.0 (no codifica nada: los codificadores siguen siendo los del
 * motor). Cada exportación de video, venga de donde venga (producción abierta, Filmoteca, editor, Video Studio,
 * Centro de Exportación), se registra aquí como un trabajo con estado, progreso, velocidad, ETA, cancelación,
 * error y archivo resultante. La UI (Centro de Exportación, barra de Estudio, controlador de navegación) lee este
 * almacén en lugar de estados locales sueltos.
 *
 * Reglas:
 * - Cancelar es SIEMPRE explícito (`cancel(id, reason)`); el motivo queda registrado.
 * - El historial (solo metadatos, nunca Blobs) se persiste en localStorage; los archivos viven en IndexedDB
 *   (`exportPersistence.ts`) o en memoria si IndexedDB falla.
 * - Tras recargar la página, un trabajo que estaba en curso queda como `interrupted` con explicación honesta: el
 *   render ocurre en esta pestaña y no continúa en segundo plano.
 */
import type {
  ExportAspectRatioId,
  ExportBackendKind,
  ExportErrorInfo,
  ExportFpsOption,
  ExportModePresetId,
  ExportResolutionId,
  ExportState,
  UniversalExportProgressEvent,
  UniversalExportResult,
} from './universalExportTypes';
import { UniversalExportError } from './universalExportEngine';

export type ExportJobState = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled' | 'interrupted';

export interface ExportJobMeta {
  /** Quién posee el trabajo (id de workspace/producción): el controlador de navegación lo retiene mientras exporta. */
  ownerId: string;
  projectId: string;
  productionLabel: string;
  revision?: string;
  resolution: ExportResolutionId;
  aspectRatio: ExportAspectRatioId;
  fps: ExportFpsOption | number;
  mode?: ExportModePresetId;
  requestedFormat?: 'auto' | 'mp4' | 'webm';
  rangeStartSec: number;
  rangeEndSec: number;
  segmented?: boolean;
}

export interface ExportJob extends ExportJobMeta {
  id: string;
  state: ExportJobState;
  engineState: ExportState | null;
  stateLabel: string;
  message: string;
  percent: number;
  renderedFrames: number;
  totalFrames: number;
  backend: ExportBackendKind | null;
  segmentIndex: number | null;
  totalSegments: number | null;
  createdAtMs: number;
  startedAtMs: number;
  updatedAtMs: number;
  finishedAtMs: number | null;
  /** Cuadros renderizados por segundo de reloj. */
  renderFps: number;
  /** Segundos de video producidos por segundo de reloj (1 = tiempo real). */
  speedX: number;
  etaSec: number | null;
  cancelReason: string | null;
  error: ExportErrorInfo | null;
  // Resultado (metadatos; el Blob vive en `results` en memoria y/o IndexedDB)
  resultId: string | null;
  fileName: string | null;
  mimeType: string | null;
  formatLabel: string | null;
  sizeBytes: number | null;
  durationSec: number | null;
  hasAudio: boolean | null;
  persistedInIndexedDb: boolean | null;
  storageWarning: string | null;
}

export interface ExportJobHandle {
  readonly id: string;
  readonly signal: AbortSignal;
  /** Ajusta metadatos conocidos tarde (p. ej. el rango real tras compilar el audio). */
  update(meta: Partial<ExportJobMeta>): void;
  progress(evt: UniversalExportProgressEvent): void;
  complete(result: UniversalExportResult): void;
  fail(err: unknown): void;
  cancel(reason: string): void;
}

export interface ExportManagerSnapshot {
  jobs: readonly ExportJob[];
  activeCount: number;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ExportManagerOptions {
  storage?: StorageLike | null;
  now?: () => number;
  storageKey?: string;
  maxHistory?: number;
}

const ACTIVE_STATES: ReadonlySet<ExportJobState> = new Set(['queued', 'running']);
export const isActiveExportJob = (j: Pick<ExportJob, 'state'>): boolean => ACTIVE_STATES.has(j.state);

const INTERRUPTED_MESSAGE =
  'La página se recargó o se cerró durante la exportación. El render se hace en esta pestaña y no continúa en ' +
  'segundo plano (tampoco con la pantalla bloqueada). El proyecto está intacto: vuelve a exportar.';

function errorInfoFrom(err: unknown): ExportErrorInfo {
  const maybe = err as { info?: ExportErrorInfo; name?: string; message?: string } | null;
  if (maybe && maybe.info && typeof maybe.info.code === 'string') return maybe.info;
  if (maybe && maybe.name === 'AbortError') {
    return { state: 'cancelled', code: 'CANCELLED', message: 'Exportación cancelada.' };
  }
  return {
    state: 'recoverable_error',
    code: 'UNKNOWN',
    message: maybe?.message || 'Error inesperado al exportar.',
    suggestedRetryPreset: 'rapido',
  };
}

/** Intervalo mínimo entre guardados del progreso en el historial (ms). */
export const PROGRESS_PERSIST_INTERVAL_MS = 2000;

export class UniversalExportManager {
  private jobs: ExportJob[] = [];
  private readonly controllers = new Map<string, AbortController>();
  private readonly results = new Map<string, UniversalExportResult>();
  private readonly listeners = new Set<() => void>();
  private snapshot: ExportManagerSnapshot = { jobs: [], activeCount: 0 };
  private readonly storage: StorageLike | null;
  private readonly now: () => number;
  private readonly storageKey: string;
  private readonly maxHistory: number;
  private seq = 0;
  /** Último guardado del progreso: se persiste como mucho cada PROGRESS_PERSIST_INTERVAL_MS. */
  private lastProgressPersistMs = Number.NEGATIVE_INFINITY;

  constructor(opts: ExportManagerOptions = {}) {
    this.storage = opts.storage === undefined ? defaultStorage() : opts.storage;
    this.now = opts.now ?? (() => Date.now());
    this.storageKey = opts.storageKey ?? 'pedro_export_jobs_v1';
    this.maxHistory = opts.maxHistory ?? 60;
    this.load();
  }

  // ── Lectura (compatible con useSyncExternalStore) ────────────────────────────────────────────────
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): ExportManagerSnapshot => this.snapshot;

  getJob(id: string): ExportJob | undefined {
    return this.jobs.find((j) => j.id === id);
  }

  activeJobs(): ExportJob[] {
    return this.jobs.filter(isActiveExportJob);
  }

  /** ¿Este dueño (workspace) tiene una exportación en curso? Lo usa el controlador de navegación. */
  hasActiveJobFor(ownerId: string): boolean {
    return this.jobs.some((j) => j.ownerId === ownerId && isActiveExportJob(j));
  }

  /** Resultado en memoria de esta sesión (el Blob). Tras recargar, usar IndexedDB por `resultId`. */
  getResult(jobId: string): UniversalExportResult | undefined {
    return this.results.get(jobId);
  }

  // ── Escritura ────────────────────────────────────────────────────────────────────────────────────
  begin(meta: ExportJobMeta): ExportJobHandle {
    const t = this.now();
    const id = `job_${t.toString(36)}_${(this.seq++).toString(36)}`;
    const controller = new AbortController();
    this.controllers.set(id, controller);
    const job: ExportJob = {
      ...meta,
      id,
      state: 'running',
      engineState: 'preparing',
      stateLabel: 'Preparando',
      message: 'Preparando exportación…',
      percent: 0,
      renderedFrames: 0,
      totalFrames: Math.max(1, Math.round((meta.rangeEndSec - meta.rangeStartSec) * Number(meta.fps))),
      backend: null,
      segmentIndex: null,
      totalSegments: null,
      createdAtMs: t,
      startedAtMs: t,
      updatedAtMs: t,
      finishedAtMs: null,
      renderFps: 0,
      speedX: 0,
      etaSec: null,
      cancelReason: null,
      error: null,
      resultId: null,
      fileName: null,
      mimeType: null,
      formatLabel: null,
      sizeBytes: null,
      durationSec: null,
      hasAudio: null,
      persistedInIndexedDb: null,
      storageWarning: null,
    };
    this.jobs = [job, ...this.jobs];
    this.commit(true);
    return {
      id,
      signal: controller.signal,
      update: (partial) => this.update(id, partial),
      progress: (evt) => this.progress(id, evt),
      complete: (result) => this.complete(id, result),
      fail: (err) => this.fail(id, err),
      cancel: (reason) => this.cancel(id, reason),
    };
  }

  /**
   * Ejecuta una exportación como trabajo gestionado: registra el trabajo, entrega el handle (señal de cancelación +
   * progreso) a `exec`, y marca completado/fallido/cancelado según el resultado. Devuelve el resultado o relanza el
   * error (las UIs locales siguen mostrando su propio estado).
   */
  async run(
    meta: ExportJobMeta,
    exec: (job: ExportJobHandle) => Promise<UniversalExportResult>
  ): Promise<UniversalExportResult> {
    const job = this.begin(meta);
    let result: UniversalExportResult;
    try {
      result = await exec(job);
    } catch (err) {
      this.fail(job.id, err);
      throw err;
    }
    this.complete(job.id, result);
    const after = this.getJob(job.id);
    if (after?.state !== 'completed') {
      throw new UniversalExportError(
        after?.error ?? { state: 'critical_error', code: 'VALIDATION_FAILED', message: 'Exportación sin archivo válido.' }
      );
    }
    return result;
  }

  update(id: string, partial: Partial<ExportJobMeta>): void {
    this.patch(id, (j) => {
      if (!isActiveExportJob(j)) return j;
      const next = { ...j, ...partial, ownerId: j.ownerId };
      next.totalFrames = Math.max(1, Math.round((next.rangeEndSec - next.rangeStartSec) * Number(next.fps)));
      return next;
    });
  }

  progress(id: string, evt: UniversalExportProgressEvent): void {
    this.patch(id, (j) => {
      if (!isActiveExportJob(j)) return j;
      const t = this.now();
      const elapsed = Math.max(1e-3, (t - j.startedAtMs) / 1000);
      const rendered = Math.max(j.renderedFrames, evt.renderedFrames || 0);
      const total = Math.max(1, evt.totalFrames || j.totalFrames);
      const renderFps = rendered / elapsed;
      const producedSec = rendered / Math.max(1, Number(j.fps));
      return {
        ...j,
        engineState: evt.state,
        stateLabel: evt.stateLabel,
        message: evt.message,
        percent: Math.max(j.percent, Math.min(100, evt.percent)),
        renderedFrames: rendered,
        totalFrames: total,
        backend: evt.backend ?? j.backend,
        segmentIndex: evt.segmentIndex ?? j.segmentIndex,
        totalSegments: evt.totalSegments ?? j.totalSegments,
        updatedAtMs: t,
        renderFps,
        speedX: producedSec / elapsed,
        etaSec: renderFps > 0 && rendered > 0 ? Math.max(0, (total - rendered) / renderFps) : null,
      };
    }, this.shouldPersistProgress());
  }

  complete(id: string, result: UniversalExportResult): void {
    // Éxito = el archivo existe y no está vacío (regla Hotfix 01.4.1 / INF3.0).
    if (!result || !result.blob || !(result.blob.size > 0)) {
      this.fail(id, {
        info: {
          state: 'critical_error',
          code: 'VALIDATION_FAILED',
          message: 'La exportación terminó sin un archivo válido (vacío). No se marca como completada.',
        },
      });
      return;
    }
    this.results.set(id, result);
    this.controllers.delete(id);
    this.patch(id, (j) => ({
      ...j,
      state: 'completed',
      engineState: 'completed',
      stateLabel: 'Completado',
      message: `Archivo listo: ${result.fileName}`,
      percent: 100,
      renderedFrames: result.framesRendered || j.renderedFrames,
      backend: result.backendUsed,
      finishedAtMs: this.now(),
      updatedAtMs: this.now(),
      etaSec: 0,
      resultId: result.id,
      fileName: result.fileName,
      mimeType: result.mimeType,
      formatLabel: result.formatLabel,
      sizeBytes: result.sizeBytes,
      durationSec: result.durationSec,
      hasAudio: result.hasAudio,
      persistedInIndexedDb: result.persistedInIndexedDb,
      storageWarning: result.storageWarning ?? null,
    }));
  }

  fail(id: string, err: unknown): void {
    const info = errorInfoFrom(err);
    this.controllers.delete(id);
    this.patch(id, (j) => {
      if (!isActiveExportJob(j)) return j;
      const cancelled = info.code === 'CANCELLED' || info.state === 'cancelled';
      return {
        ...j,
        state: cancelled ? 'cancelled' : 'failed',
        engineState: cancelled ? 'cancelled' : j.engineState,
        stateLabel: cancelled ? 'Cancelado' : 'Error',
        message: cancelled ? `Cancelado${j.cancelReason ? `: ${j.cancelReason}` : ''}.` : info.message,
        error: cancelled ? null : info,
        finishedAtMs: this.now(),
        updatedAtMs: this.now(),
        etaSec: null,
      };
    });
  }

  /** Cancelación explícita con motivo (nunca silenciosa). */
  cancel(id: string, reason: string): void {
    const c = this.controllers.get(id);
    this.patch(id, (j) => (isActiveExportJob(j) ? { ...j, cancelReason: reason } : j), false);
    if (c && !c.signal.aborted) c.abort();
  }

  /** Quita un trabajo terminado del historial (los archivos en IndexedDB se borran aparte, con confirmación). */
  remove(id: string): void {
    const j = this.getJob(id);
    if (!j || isActiveExportJob(j)) return;
    this.results.delete(id);
    this.jobs = this.jobs.filter((x) => x.id !== id);
    this.commit(true);
  }

  // ── Interno ──────────────────────────────────────────────────────────────────────────────────────
  /**
   * El progreso se guarda con límite de frecuencia: así una recarga a mitad deja el trabajo «Interrumpido» con el %
   * realmente alcanzado (antes quedaba en 0 %), sin escribir en localStorage en cada cuadro.
   */
  private shouldPersistProgress(): boolean {
    const t = this.now();
    if (t - this.lastProgressPersistMs < PROGRESS_PERSIST_INTERVAL_MS) return false;
    this.lastProgressPersistMs = t;
    return true;
  }

  private patch(id: string, fn: (j: ExportJob) => ExportJob, persist = true): void {
    let changed = false;
    this.jobs = this.jobs.map((j) => {
      if (j.id !== id) return j;
      const next = fn(j);
      if (next !== j) changed = true;
      return next;
    });
    if (changed) this.commit(persist);
  }

  private commit(persist: boolean): void {
    this.snapshot = { jobs: this.jobs, activeCount: this.jobs.filter(isActiveExportJob).length };
    if (persist) this.save();
    for (const l of [...this.listeners]) {
      try {
        l();
      } catch {
        // un oyente roto no debe tumbar la exportación
      }
    }
  }

  private save(): void {
    if (!this.storage) return;
    try {
      const keep = this.jobs.slice(0, this.maxHistory);
      this.storage.setItem(this.storageKey, JSON.stringify({ v: 1, jobs: keep }));
    } catch {
      // Almacenamiento lleno o bloqueado: el historial queda solo en memoria; la exportación no se ve afectada.
    }
  }

  private load(): void {
    if (!this.storage) return;
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { v?: number; jobs?: ExportJob[] };
      if (parsed?.v !== 1 || !Array.isArray(parsed.jobs)) return;
      const t = this.now();
      this.jobs = parsed.jobs
        .filter((j) => j && typeof j.id === 'string')
        .map((j) =>
          isActiveExportJob(j)
            ? {
                ...j,
                state: 'interrupted' as const,
                stateLabel: 'Interrumpido',
                message: INTERRUPTED_MESSAGE,
                finishedAtMs: t,
                etaSec: null,
              }
            : j
        );
      this.snapshot = { jobs: this.jobs, activeCount: 0 };
      this.save();
    } catch {
      this.jobs = [];
    }
  }
}

/**
 * Enlaza una señal externa (botón «Cancelar» de una UI que ya tenía su propio AbortController) con el trabajo:
 * abortarla cancela el trabajo con motivo explícito. Devuelve la función para desenlazar.
 */
export function linkExternalAbort(signal: AbortSignal | undefined, job: ExportJobHandle, reason: string): () => void {
  if (!signal) return () => {};
  const onAbort = () => job.cancel(reason);
  if (signal.aborted) {
    onAbort();
    return () => {};
  }
  signal.addEventListener('abort', onAbort, { once: true });
  return () => signal.removeEventListener('abort', onAbort);
}

function defaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    // modo privado / bloqueado
  }
  return null;
}

/** Instancia única de la app. */
export const universalExportManager = new UniversalExportManager();
