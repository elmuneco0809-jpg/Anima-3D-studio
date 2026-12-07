/**
 * INF3.0 — Universal Export Manager: trabajos centrales (estado, progreso, velocidad/ETA, cancelación explícita,
 * archivo obligatorio, persistencia de historial, recarga → «interrumpido», fallo de almacenamiento).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { UniversalExportManager, type ExportJobMeta } from './universalExportManager';
import { UniversalExportError } from './universalExportEngine';
import type { UniversalExportResult } from './universalExportTypes';

const meta = (over: Partial<ExportJobMeta> = {}): ExportJobMeta => ({
  ownerId: 'frecuencia404:voz_viva',
  projectId: 'voz_viva',
  productionLabel: 'Voz Viva',
  resolution: '720p',
  aspectRatio: '16:9',
  fps: 24,
  rangeStartSec: 0,
  rangeEndSec: 10,
  ...over,
});

function memStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

function fakeResult(size = 1234): UniversalExportResult {
  return {
    id: 'exp_1', projectId: 'voz_viva', projectTitle: 'Voz Viva', productionKind: 'frecuencia_404', createdAt: '',
    blob: new Blob([new Uint8Array(size)]), objectUrl: 'blob:x', fileName: 'voz_viva_720p_24fps.mp4',
    mimeType: 'video/mp4', extension: 'mp4', formatLabel: 'MP4 H.264 + AAC', backendUsed: 'webcodecs_mp4',
    deterministic: true, width: 1280, height: 720, fps: 24, aspectRatio: '16:9', resolution: '720p',
    durationSec: 10, sizeBytes: size, framesRendered: 240, hasAudio: true, audioWarning: null,
    validation: {} as UniversalExportResult['validation'], persistedInIndexedDb: true, ffmpegConvertHint: null,
    segmentsCount: 1,
  };
}

test('INF3.0 gestor: ciclo completo con progreso, velocidad, ETA y archivo', async () => {
  let t = 1000;
  const store = memStorage();
  const mgr = new UniversalExportManager({ storage: store, now: () => t });
  let notified = 0;
  mgr.subscribe(() => notified++);
  const res = await mgr.run(meta(), async (job) => {
    assert.equal(mgr.hasActiveJobFor('frecuencia404:voz_viva'), true);
    assert.equal(mgr.getSnapshot().activeCount, 1);
    t += 2000;
    job.progress({ state: 'rendering', stateLabel: 'Renderizando', percent: 50, message: '', renderedFrames: 120, totalFrames: 240, currentTimeSec: 5, backend: 'webcodecs_mp4' });
    const j = mgr.getJob(job.id)!;
    assert.equal(j.renderFps, 60);
    assert.equal(j.speedX, 2.5); // 5 s de video en 2 s
    assert.equal(j.etaSec, 2);
    return fakeResult();
  });
  assert.equal(res.fileName, 'voz_viva_720p_24fps.mp4');
  const j = mgr.getSnapshot().jobs[0]!;
  assert.equal(j.state, 'completed');
  assert.equal(j.percent, 100);
  assert.equal(j.formatLabel, 'MP4 H.264 + AAC');
  assert.equal(mgr.hasActiveJobFor('frecuencia404:voz_viva'), false);
  assert.ok(mgr.getResult(j.id));
  assert.ok(notified >= 3);
  assert.match(store.m.get('pedro_export_jobs_v1')!, /"state":"completed"/);
});

test('INF3.0 gestor: cancelar es explícito, con motivo, y aborta la señal del motor', async () => {
  const mgr = new UniversalExportManager({ storage: null });
  let aborted = false;
  const p = mgr.run(meta(), (job) =>
    new Promise<UniversalExportResult>((_, reject) => {
      job.signal.addEventListener('abort', () => {
        aborted = true;
        reject(new UniversalExportError({ state: 'cancelled', code: 'CANCELLED', message: 'Exportación cancelada.' }));
      });
    })
  );
  const id = mgr.getSnapshot().jobs[0]!.id;
  mgr.cancel(id, 'Cancelado por el usuario desde el Centro de Exportación');
  await assert.rejects(p);
  assert.equal(aborted, true);
  const j = mgr.getJob(id)!;
  assert.equal(j.state, 'cancelled');
  assert.match(j.message, /Centro de Exportación/);
  assert.equal(j.error, null);
});

test('INF3.0 gestor: un archivo vacío NUNCA es éxito; los errores conservan su código', async () => {
  const mgr = new UniversalExportManager({ storage: null });
  await assert.rejects(mgr.run(meta(), async () => fakeResult(0)), (e: unknown) => e instanceof UniversalExportError && e.info.code === 'VALIDATION_FAILED');
  assert.equal(mgr.getSnapshot().jobs[0]!.state, 'failed');
  await assert.rejects(
    mgr.run(meta(), async () => {
      throw new UniversalExportError({ state: 'recoverable_error', code: 'AUDIO_REQUIRED', message: 'requiere audio' });
    })
  );
  const j = mgr.getSnapshot().jobs[0]!;
  assert.equal(j.state, 'failed');
  assert.equal(j.error?.code, 'AUDIO_REQUIRED');
});

test('INF3.0 gestor: tras recargar, un trabajo en curso queda «interrumpido» con explicación honesta', () => {
  const store = memStorage();
  const a = new UniversalExportManager({ storage: store, now: () => 5 });
  a.begin(meta({ ownerId: 'saltoMirador' }));
  const b = new UniversalExportManager({ storage: store, now: () => 9 }); // «recarga»
  const j = b.getSnapshot().jobs[0]!;
  assert.equal(j.state, 'interrupted');
  assert.match(j.message, /no continúa en segundo plano/);
  assert.equal(b.getSnapshot().activeCount, 0);
  assert.equal(b.hasActiveJobFor('saltoMirador'), false);
});

test('INF3.0 gestor: si el almacenamiento falla, la exportación sigue y el resultado queda en memoria', async () => {
  const broken = { getItem: () => { throw new Error('bloqueado'); }, setItem: () => { throw new Error('QuotaExceededError'); } };
  const mgr = new UniversalExportManager({ storage: broken });
  const r = await mgr.run(meta(), async () => fakeResult());
  assert.equal(r.sizeBytes, 1234);
  const j = mgr.getSnapshot().jobs[0]!;
  assert.equal(j.state, 'completed');
  assert.ok(mgr.getResult(j.id)?.blob.size);
  // eliminar solo trabajos terminados
  mgr.remove(j.id);
  assert.equal(mgr.getSnapshot().jobs.length, 0);
});

test('INF3.0 gestor: el progreso se guarda (máx. cada 2 s) → tras recargar, «interrumpido» conserva el % real', () => {
  let t = 0;
  const store = memStorage();
  const a = new UniversalExportManager({ storage: store, now: () => t });
  const job = a.begin(meta({ ownerId: 'saltoMirador' }));
  const evt = (percent: number) => ({ state: 'rendering' as const, stateLabel: 'Renderizando', percent, message: '', renderedFrames: percent, totalFrames: 100, currentTimeSec: 0, backend: 'webcodecs_webm' as const });
  const saved = () => JSON.parse(store.m.get('pedro_export_jobs_v1')!).jobs[0].percent;
  t = 100; job.progress(evt(10));
  assert.equal(saved(), 10, 'el primer progreso se guarda');
  t = 900; job.progress(evt(20));
  assert.equal(saved(), 10, 'no se escribe en cada cuadro');
  t = 2200; job.progress(evt(42));
  assert.equal(saved(), 42);
  const b = new UniversalExportManager({ storage: store, now: () => 9999 }); // «recarga»
  assert.equal(b.getSnapshot().jobs[0]!.state, 'interrupted');
  assert.equal(b.getSnapshot().jobs[0]!.percent, 42);
});
