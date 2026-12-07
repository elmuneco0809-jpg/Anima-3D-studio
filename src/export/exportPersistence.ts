/**
 * EXPORT PERSISTENCE & HONEST DOWNLOAD / SHARE HANDLER
 * Pedro Unified Studio · Production Patch 01.4
 *
 * - Almacenamiento transparente en IndexedDB: NUNCA elimina videos antiguos en silencio.
 * - Listado ligero solo de metadatos (`listPersistedExportMetadata`) para evitar cargar
 *   múltiples Blobs pesados ni acumular `URL.createObjectURL` sin revocar.
 * - Hidratación bajo demanda (`loadPersistedExportById`) y gestión de cuota/bloqueos/timeouts.
 * - Descarga, compartir (Web Share API) y apertura manual sin prometer descargas completadas por el SO.
 */

import type {
  ExportAspectRatioId,
  ExportBackendKind,
  ExportContainerExt,
  ExportResolutionId,
  UniversalExportRequest,
  UniversalExportResult,
  VideoValidationReport,
} from './universalExportTypes';

export const EXPORT_DB_NAME = 'pedro_unified_studio_exports_v1';
export const EXPORT_DB_VERSION = 2;
export const EXPORT_BLOB_STORE_NAME = 'exported_videos';
export const EXPORT_META_STORE_NAME = 'exported_video_metadata';
const IDB_OP_TIMEOUT_MS = 6500;

interface StoredExportRecord {
  id: string;
  projectId: string;
  projectTitle: string;
  productionKind: UniversalExportRequest['productionKind'];
  createdAt: string;
  fileName: string;
  mimeType: string;
  extension: ExportContainerExt;
  formatLabel: string;
  backendUsed: ExportBackendKind;
  deterministic: boolean;
  width: number;
  height: number;
  fps: number;
  aspectRatio: ExportAspectRatioId;
  resolution: ExportResolutionId;
  durationSec: number;
  sizeBytes: number;
  framesRendered: number;
  hasAudio: boolean;
  audioWarning: string | null;
  validation: VideoValidationReport;
  ffmpegConvertHint: string | null;
  segmentsCount: number;
  blob: Blob;
}

interface StoredExportBlobRecord {
  id: string;
  blob: Blob;
}

/**
 * Lightweight metadata view of a persisted video WITHOUT holding the Blob or creating an ObjectURL.
 */
export type PersistedExportMetadata = Omit<StoredExportRecord, 'blob'> & {
  persistedInIndexedDb: true;
};

export interface SaveExportOutcome {
  saved: boolean;
  reason?: 'unsupported' | 'quota_exceeded' | 'blocked' | 'timeout' | 'error';
  message: string | null;
}

export interface ExportStorageSummary {
  savedCount: number;
  savedTotalBytes: number;
  browserUsageMb: number | null;
  browserQuotaMb: number | null;
  quotaSupported: boolean;
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; message?: string };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    /quota|storage full|disk full/i.test(e.message ?? '')
  );
}

function openExportDb(timeoutMs = IDB_OP_TIMEOUT_MS): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no está disponible en este entorno.'));
      return;
    }

    let settled = false;
    const timer =
      typeof setTimeout !== 'undefined'
        ? setTimeout(() => {
            if (settled) return;
            settled = true;
            reject(new Error('TIMEOUT: IndexedDB tardó demasiado en abrir la base de datos.'));
          }, timeoutMs)
        : null;

    const finishResolve = (db: IDBDatabase) => {
      if (settled) {
        try {
          db.close();
        } catch {
          // ignore
        }
        return;
      }
      settled = true;
      if (timer !== null) clearTimeout(timer);
      resolve(db);
    };

    const finishReject = (err: Error) => {
      if (settled) return;
      settled = true;
      if (timer !== null) clearTimeout(timer);
      reject(err);
    };

    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(EXPORT_DB_NAME, EXPORT_DB_VERSION);
    } catch (err) {
      finishReject(err instanceof Error ? err : new Error(String(err)));
      return;
    }

    req.onupgradeneeded = (event) => {
      const db = req.result;
      const upgradeTx = req.transaction;

      if (!db.objectStoreNames.contains(EXPORT_BLOB_STORE_NAME)) {
        const blobStore = db.createObjectStore(EXPORT_BLOB_STORE_NAME, { keyPath: 'id' });
        blobStore.createIndex('createdAt', 'createdAt', { unique: false });
      }

      let metaStore: IDBObjectStore;
      if (!db.objectStoreNames.contains(EXPORT_META_STORE_NAME)) {
        metaStore = db.createObjectStore(EXPORT_META_STORE_NAME, { keyPath: 'id' });
        metaStore.createIndex('createdAt', 'createdAt', { unique: false });
        metaStore.createIndex('projectId', 'projectId', { unique: false });
      } else {
        metaStore = upgradeTx!.objectStore(EXPORT_META_STORE_NAME);
      }

      // Lossless v1 -> v2 migration: move metadata into its own lightweight store
      // while keeping every video Blob intact inside EXPORT_BLOB_STORE_NAME.
      // Because this runs inside IndexedDB's atomic versionchange transaction,
      // any error automatically rolls back without losing existing exports.
      if (event.oldVersion > 0 && event.oldVersion < 2 && upgradeTx) {
        const blobStore = upgradeTx.objectStore(EXPORT_BLOB_STORE_NAME);
        const cursorReq = blobStore.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (!cursor) return;
          const raw = cursor.value as Partial<StoredExportRecord> | undefined;
          if (raw && typeof raw.id === 'string' && raw.blob instanceof Blob) {
            if (typeof raw.fileName === 'string' && typeof raw.createdAt === 'string') {
              metaStore.put(stripBlobToMetadata(raw as StoredExportRecord));
              cursor.update({ id: raw.id, blob: raw.blob } satisfies StoredExportBlobRecord);
            }
          }
          cursor.continue();
        };
      }
    };
    req.onblocked = () => {
      finishReject(
        new Error(
          'BLOCKED: IndexedDB está bloqueada por otra pestaña o transacción pendiente.'
        )
      );
    };
    req.onsuccess = () => finishResolve(req.result);
    req.onerror = () =>
      finishReject(req.error ?? new Error('No se pudo abrir IndexedDB de exportaciones.'));
  });
}

function normalizeLegacyValidation(
  v: Partial<VideoValidationReport> | undefined,
  rec: Pick<StoredExportRecord, 'sizeBytes' | 'durationSec' | 'width' | 'height' | 'extension' | 'hasAudio'>
): VideoValidationReport {
  const isValid = Boolean(v?.isValid);
  return {
    isValid,
    validationStatus: v?.validationStatus ?? (isValid ? 'valid' : 'recoverable_warning'),
    containerValid: v?.containerValid ?? true,
    containerDetected: v?.containerDetected ?? rec.extension,
    nonEmpty: v?.nonEmpty ?? rec.sizeBytes > 0,
    sizeBytes: v?.sizeBytes ?? rec.sizeBytes,
    metadataReadable: v?.metadataReadable ?? true,
    playable: v?.playable ?? true,
    hasVideoTrack: v?.hasVideoTrack ?? true,
    hasAudioTrack: v?.hasAudioTrack ?? rec.hasAudio,
    audioTrackVerified: v?.audioTrackVerified ?? Boolean(v?.hasAudioTrack ?? rec.hasAudio),
    expectedDurationSec: v?.expectedDurationSec ?? rec.durationSec,
    measuredDurationSec: v?.measuredDurationSec ?? rec.durationSec,
    durationCoherent: v?.durationCoherent ?? true,
    resolutionCoherent: v?.resolutionCoherent ?? true,
    width: v?.width ?? rec.width,
    height: v?.height ?? rec.height,
    issues: Array.isArray(v?.issues) ? v.issues : [],
    warnings: Array.isArray(v?.warnings) ? v.warnings : [],
  };
}

function stripBlobToMetadata(rec: StoredExportRecord): PersistedExportMetadata {
  return {
    id: rec.id,
    projectId: rec.projectId,
    projectTitle: rec.projectTitle,
    productionKind: rec.productionKind,
    createdAt: rec.createdAt,
    fileName: rec.fileName,
    mimeType: rec.mimeType,
    extension: rec.extension,
    formatLabel: rec.formatLabel,
    backendUsed: rec.backendUsed,
    deterministic: rec.deterministic,
    width: rec.width,
    height: rec.height,
    fps: rec.fps,
    aspectRatio: rec.aspectRatio,
    resolution: rec.resolution,
    durationSec: rec.durationSec,
    sizeBytes: rec.sizeBytes,
    framesRendered: rec.framesRendered,
    hasAudio: rec.hasAudio,
    audioWarning: rec.audioWarning,
    validation: normalizeLegacyValidation(rec.validation, rec),
    ffmpegConvertHint: rec.ffmpegConvertHint,
    segmentsCount: rec.segmentsCount,
    persistedInIndexedDb: true,
  };
}

function hydrateMetadataAndBlobToResult(
  meta: PersistedExportMetadata,
  blob: Blob
): UniversalExportResult {
  const objectUrl =
    typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
      ? URL.createObjectURL(blob)
      : '';
  return {
    ...meta,
    validation: normalizeLegacyValidation(meta.validation, meta),
    blob,
    objectUrl,
    persistedInIndexedDb: true,
    storageWarning: null,
  };
}

/**
 * Persists a validated export result in IndexedDB WITHOUT silently deleting older videos.
 * Returns a detailed outcome so the caller can keep the rendered video in session memory
 * even if local storage quota is full or blocked.
 */
export async function saveExportToPersistentStoreDetailed(
  result: UniversalExportResult
): Promise<SaveExportOutcome> {
  if (typeof indexedDB === 'undefined') {
    return {
      saved: false,
      reason: 'unsupported',
      message:
        'Este navegador no permite almacenamiento local IndexedDB; el video sigue disponible en esta sesión para descargar o compartir.',
    };
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openExportDb();
    const metaRecord: PersistedExportMetadata = {
      id: result.id,
      projectId: result.projectId,
      projectTitle: result.projectTitle,
      productionKind: result.productionKind,
      createdAt: result.createdAt,
      fileName: result.fileName,
      mimeType: result.mimeType,
      extension: result.extension,
      formatLabel: result.formatLabel,
      backendUsed: result.backendUsed,
      deterministic: result.deterministic,
      width: result.width,
      height: result.height,
      fps: result.fps,
      aspectRatio: result.aspectRatio,
      resolution: result.resolution,
      durationSec: result.durationSec,
      sizeBytes: result.sizeBytes,
      framesRendered: result.framesRendered,
      hasAudio: result.hasAudio,
      audioWarning: result.audioWarning,
      validation: result.validation,
      ffmpegConvertHint: result.ffmpegConvertHint,
      segmentsCount: result.segmentsCount,
      persistedInIndexedDb: true,
    };
    const blobRecord: StoredExportBlobRecord = {
      id: result.id,
      blob: result.blob,
    };

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const timer =
        typeof setTimeout !== 'undefined'
          ? setTimeout(() => {
              if (settled) return;
              settled = true;
              reject(new Error('TIMEOUT: Tiempo de espera agotado al guardar en IndexedDB.'));
            }, IDB_OP_TIMEOUT_MS)
          : null;

      const done = (err?: unknown) => {
        if (settled) return;
        settled = true;
        if (timer !== null) clearTimeout(timer);
        if (err) reject(err);
        else resolve();
      };

      const tx = db!.transaction([EXPORT_META_STORE_NAME, EXPORT_BLOB_STORE_NAME], 'readwrite');
      tx.oncomplete = () => done();
      tx.onerror = () => done(tx.error ?? new Error('Error al escribir en IndexedDB.'));
      tx.onabort = () => done(tx.error ?? new Error('Transacción IndexedDB abortada.'));
      tx.objectStore(EXPORT_META_STORE_NAME).put(metaRecord);
      tx.objectStore(EXPORT_BLOB_STORE_NAME).put(blobRecord);
    });

    return { saved: true, message: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (isQuotaError(err)) {
      return {
        saved: false,
        reason: 'quota_exceeded',
        message:
          'Almacenamiento local lleno (cuota de IndexedDB agotada). No se eliminó ningún video previo automáticamente. Puedes descargar o compartir este video ahora y liberar espacio manualmente en Exportar.',
      };
    }
    if (/BLOCKED/i.test(msg)) {
      return {
        saved: false,
        reason: 'blocked',
        message:
          'IndexedDB está bloqueada temporalmente por el navegador. El video sigue listo en memoria para descargar o compartir sin volver a renderizar.',
      };
    }
    if (/TIMEOUT/i.test(msg)) {
      return {
        saved: false,
        reason: 'timeout',
        message:
          'El almacenamiento local tardó demasiado en responder. El video sigue disponible en esta sesión para descargar o compartir.',
      };
    }
    return {
      saved: false,
      reason: 'error',
      message: `No se pudo guardar una copia en almacenamiento local (${msg}). El video sigue disponible en esta sesión para descargar o compartir.`,
    };
  } finally {
    db?.close();
  }
}

/**
 * Backward-compatible boolean wrapper around `saveExportToPersistentStoreDetailed`.
 */
export async function saveExportToPersistentStore(
  result: UniversalExportResult
): Promise<boolean> {
  const outcome = await saveExportToPersistentStoreDetailed(result);
  return outcome.saved;
}

/**
 * Lists metadata for all saved exports by reading EXCLUSIVELY from the independent
 * metadata store (`exported_video_metadata`), without touching or deserializing video Blobs.
 * Sorted newest-first.
 */
export async function listPersistedExportMetadata(
  projectId?: string
): Promise<PersistedExportMetadata[]> {
  if (typeof indexedDB === 'undefined') return [];
  let db: IDBDatabase | null = null;
  try {
    db = await openExportDb();
    const items = await new Promise<PersistedExportMetadata[]>((resolve, reject) => {
      let settled = false;
      const timer =
        typeof setTimeout !== 'undefined'
          ? setTimeout(() => {
              if (settled) return;
              settled = true;
              reject(new Error('TIMEOUT al leer metadatos de exportaciones guardadas.'));
            }, IDB_OP_TIMEOUT_MS)
          : null;

      const finish = (vals: PersistedExportMetadata[], err?: unknown) => {
        if (settled) return;
        settled = true;
        if (timer !== null) clearTimeout(timer);
        if (err) reject(err);
        else resolve(vals);
      };

      const tx = db!.transaction(EXPORT_META_STORE_NAME, 'readonly');
      const store = tx.objectStore(EXPORT_META_STORE_NAME);
      const req =
        projectId && store.indexNames.contains('projectId')
          ? store.index('projectId').getAll(projectId)
          : store.getAll();
      req.onsuccess = () => {
        const rawList = (req.result as PersistedExportMetadata[] | undefined) ?? [];
        const normalized = rawList
          .filter((rec) => !projectId || rec.projectId === projectId)
          .map((rec) => ({
            ...rec,
            validation: normalizeLegacyValidation(rec.validation, rec),
            persistedInIndexedDb: true as const,
          }));
        finish(normalized);
      };
      req.onerror = () => finish([], req.error ?? new Error('Error leyendo metadatos de IndexedDB.'));
    });

    return items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

/**
 * Hydrates a single persisted export (metadata + binary Blob + fresh ObjectURL) on demand.
 * Caller should revoke `result.objectUrl` via `revokeExportObjectUrl` when replaced or unmounted.
 */
export async function loadPersistedExportById(
  id: string
): Promise<UniversalExportResult | null> {
  if (typeof indexedDB === 'undefined' || !id) return null;
  let db: IDBDatabase | null = null;
  try {
    db = await openExportDb();
    const loaded = await new Promise<{
      meta?: PersistedExportMetadata;
      blobRec?: StoredExportBlobRecord | Partial<StoredExportRecord>;
    }>((resolve, reject) => {
      let settled = false;
      const timer =
        typeof setTimeout !== 'undefined'
          ? setTimeout(() => {
              if (settled) return;
              settled = true;
              reject(new Error('TIMEOUT al cargar video guardado.'));
            }, IDB_OP_TIMEOUT_MS)
          : null;
      const finish = (
        val: { meta?: PersistedExportMetadata; blobRec?: StoredExportBlobRecord | Partial<StoredExportRecord> },
        err?: unknown
      ) => {
        if (settled) return;
        settled = true;
        if (timer !== null) clearTimeout(timer);
        if (err) reject(err);
        else resolve(val);
      };

      const tx = db!.transaction([EXPORT_META_STORE_NAME, EXPORT_BLOB_STORE_NAME], 'readonly');
      let meta: PersistedExportMetadata | undefined;
      let blobRec: StoredExportBlobRecord | Partial<StoredExportRecord> | undefined;

      const metaReq = tx.objectStore(EXPORT_META_STORE_NAME).get(id);
      metaReq.onsuccess = () => {
        meta = metaReq.result as PersistedExportMetadata | undefined;
      };
      const blobReq = tx.objectStore(EXPORT_BLOB_STORE_NAME).get(id);
      blobReq.onsuccess = () => {
        blobRec = blobReq.result as StoredExportBlobRecord | Partial<StoredExportRecord> | undefined;
      };

      tx.oncomplete = () => finish({ meta, blobRec });
      tx.onerror = () => finish({}, tx.error ?? new Error('Error al leer video de IndexedDB.'));
      tx.onabort = () => finish({}, tx.error ?? new Error('Lectura de IndexedDB abortada.'));
    });

    const blob = loaded.blobRec?.blob;
    if (!(blob instanceof Blob)) return null;

    // Prefer independent metadata store; seamlessly fall back to legacy v1 full record if present
    const resolvedMeta =
      loaded.meta ??
      (loaded.blobRec && typeof (loaded.blobRec as Partial<StoredExportRecord>).fileName === 'string'
        ? stripBlobToMetadata(loaded.blobRec as StoredExportRecord)
        : null);
    if (!resolvedMeta) return null;

    return hydrateMetadataAndBlobToResult(resolvedMeta, blob);
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

/**
 * Legacy helper returning full hydrated exports (kept for backward compatibility;
 * prefer `listPersistedExportMetadata` + `loadPersistedExportById` in UI panels).
 */
export async function listPersistedExports(): Promise<UniversalExportResult[]> {
  const metas = await listPersistedExportMetadata();
  const out: UniversalExportResult[] = [];
  for (const m of metas) {
    const loaded = await loadPersistedExportById(m.id);
    if (loaded) out.push(loaded);
  }
  return out;
}

export async function deletePersistedExport(id: string): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return false;
  let db: IDBDatabase | null = null;
  try {
    db = await openExportDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction([EXPORT_META_STORE_NAME, EXPORT_BLOB_STORE_NAME], 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
      tx.objectStore(EXPORT_META_STORE_NAME).delete(id);
      tx.objectStore(EXPORT_BLOB_STORE_NAME).delete(id);
    });
    return true;
  } catch {
    return false;
  } finally {
    db?.close();
  }
}

export async function deleteMultiplePersistedExports(ids: readonly string[]): Promise<number> {
  if (typeof indexedDB === 'undefined' || ids.length === 0) return 0;
  let db: IDBDatabase | null = null;
  try {
    db = await openExportDb();
    let deleted = 0;
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction([EXPORT_META_STORE_NAME, EXPORT_BLOB_STORE_NAME], 'readwrite');
      const metaStore = tx.objectStore(EXPORT_META_STORE_NAME);
      const blobStore = tx.objectStore(EXPORT_BLOB_STORE_NAME);
      for (const id of ids) {
        metaStore.delete(id);
        blobStore.delete(id);
        deleted++;
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    return deleted;
  } catch {
    return 0;
  } finally {
    db?.close();
  }
}

export function revokeExportObjectUrl(url: string | null | undefined): void {
  if (!url || !url.startsWith('blob:')) return;
  try {
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(url);
    }
  } catch {
    // ignore
  }
}

export async function getExportStorageQuotaMb(): Promise<{
  usageMb: number | null;
  quotaMb: number | null;
}> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return { usageMb: null, quotaMb: null };
  }
  try {
    const est = await navigator.storage.estimate();
    return {
      usageMb:
        typeof est.usage === 'number' ? Number((est.usage / (1024 * 1024)).toFixed(1)) : null,
      quotaMb:
        typeof est.quota === 'number' ? Number((est.quota / (1024 * 1024)).toFixed(0)) : null,
    };
  } catch {
    return { usageMb: null, quotaMb: null };
  }
}

export async function getExportStorageSummary(
  preloadedMeta?: readonly PersistedExportMetadata[]
): Promise<ExportStorageSummary> {
  const [metas, quota] = await Promise.all([
    preloadedMeta ? Promise.resolve(preloadedMeta) : listPersistedExportMetadata(),
    getExportStorageQuotaMb(),
  ]);
  const savedTotalBytes = metas.reduce((acc, item) => acc + Math.max(0, item.sizeBytes || 0), 0);
  return {
    savedCount: metas.length,
    savedTotalBytes,
    browserUsageMb: quota.usageMb,
    browserQuotaMb: quota.quotaMb,
    quotaSupported: quota.quotaMb !== null,
  };
}

export function isRunningInsideIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export interface DownloadActionOutcome {
  method: 'anchor_download' | 'web_share' | 'new_tab_open' | 'unsupported';
  triggered: boolean;
  honestMessage: string;
}

/**
 * Triggers a browser download request cleanly WITHOUT falsely claiming the OS completed saving.
 * Never revokes the Blob URL immediately so retries and Safari/iframe open remain functional.
 */
export function requestVideoDownload(result: UniversalExportResult): DownloadActionOutcome {
  if (typeof document === 'undefined') {
    return {
      method: 'unsupported',
      triggered: false,
      honestMessage: 'Descarga directa no disponible fuera del navegador.',
    };
  }
  const inIframe = isRunningInsideIframe();
  const a = document.createElement('a');
  a.href = result.objectUrl;
  a.download = result.fileName;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  return {
    method: 'anchor_download',
    triggered: true,
    honestMessage: inIframe
      ? 'Descarga solicitada al navegador. Si el entorno embebido (iframe) o Safari iOS bloquea la descarga directa, usa «Compartir» o «Abrir archivo» para guardarlo sin volver a renderizar.'
      : 'Descarga solicitada al navegador. Revisa la lista de descargas del dispositivo o usa «Reintentar descarga» si fue bloqueada.',
  };
}

/**
 * Uses native Web Share API with File payload when supported (ideal on iPhone 11 / iOS Safari).
 */
export async function shareExportedVideo(
  result: UniversalExportResult
): Promise<DownloadActionOutcome> {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof File === 'undefined'
  ) {
    return {
      method: 'unsupported',
      triggered: false,
      honestMessage:
        'Este navegador no soporta la hoja nativa «Compartir archivos». Usa «Descargar» o «Abrir archivo».',
    };
  }

  try {
    const file = new File([result.blob], result.fileName, {
      type: result.mimeType || (result.extension === 'mp4' ? 'video/mp4' : 'video/webm'),
    });
    if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
      return {
        method: 'unsupported',
        triggered: false,
        honestMessage:
          'Este navegador no permite compartir archivos de video directamente. Usa «Descargar» o «Abrir archivo».',
      };
    }
    await navigator.share({
      title: result.projectTitle,
      text: `${result.projectTitle} (${result.formatLabel})`,
      files: [file],
    });
    return {
      method: 'web_share',
      triggered: true,
      honestMessage: 'Hoja nativa de «Compartir» completada.',
    };
  } catch (err) {
    const cancelled = err instanceof DOMException && err.name === 'AbortError';
    return {
      method: 'web_share',
      triggered: false,
      honestMessage: cancelled
        ? 'Compartir cancelado por el usuario. El video sigue disponible abajo.'
        : 'No se pudo abrir «Compartir archivos» en este entorno. Usa «Descargar» o «Abrir archivo».',
    };
  }
}

/**
 * Opens the persistent Blob URL in a separate tab/view via anchor target=_blank
 * (avoiding window.open popup blocks and preserving the file in memory).
 */
export function openExportedVideoFile(result: UniversalExportResult): DownloadActionOutcome {
  if (typeof document === 'undefined') {
    return {
      method: 'unsupported',
      triggered: false,
      honestMessage: 'Apertura manual no disponible fuera del navegador.',
    };
  }
  const a = document.createElement('a');
  a.href = result.objectUrl;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  return {
    method: 'new_tab_open',
    triggered: true,
    honestMessage:
      'Se solicitó abrir el video en una vista/pestaña aparte. Desde ahí puedes pulsar Guardar/Compartir en iOS o escritorio.',
  };
}

export function formatBytesHuman(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatExportDateHuman(isoDate: string): string {
  try {
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return isoDate;
    return d.toLocaleString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoDate;
  }
}
