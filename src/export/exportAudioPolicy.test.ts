/**
 * INF3.0 — Regresiones de exportación:
 * #3 audio obligatorio (motor + Video Studio), #8 sondeo de códec con tiempo límite, #6 compilación «un solo vuelo».
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import type { RenderedMasterMix } from '../audio/audioMixer';
import { evaluateExportAudioPolicy, hasUsableMasterMix, SILENT_MIX_PEAK } from './exportAudioPolicy';
import {
  ENCODER_CONFIG_PROBE_TIMEOUT_MS,
  UniversalExportError,
  exportUniversalVideo,
  withTimeoutAndAbort,
} from './universalExportEngine';
import { createSingleFlight } from '../utils/singleFlight';

function mix(samples: number, amp: number, peakLevel: number = amp): RenderedMasterMix {
  const left = new Float32Array(samples).fill(amp);
  const right = new Float32Array(samples).fill(amp);
  return { left, right, sampleRate: 48000, durationSec: samples / 48000, peakLevel, wavBlob: new Blob([]) };
}

test('INF3.0 #3 política de audio: obligatorio sin mezcla / vacía / silencio → AUDIO_REQUIRED recuperable', () => {
  for (const masterMix of [null, undefined, mix(0, 0), mix(4800, 0, 0)]) {
    const v = evaluateExportAudioPolicy({ requireAudio: true, masterMix });
    assert.equal(v.ok, false);
    if (!v.ok) {
      assert.equal(v.error.code, 'AUDIO_REQUIRED');
      assert.equal(v.error.state, 'recoverable_error');
      assert.match(v.error.message, /no se modificó/);
    }
  }
  // Mezcla real → audio
  const ok = evaluateExportAudioPolicy({ requireAudio: true, masterMix: mix(4800, 0.3) });
  assert.deepEqual(ok, { ok: true, wantsAudio: true, silentByUserChoice: false });
  // Silencio SOLO por elección explícita del usuario
  const silent = evaluateExportAudioPolicy({ requireAudio: true, allowSilentExport: true, masterMix: null });
  assert.deepEqual(silent, { ok: true, wantsAudio: false, silentByUserChoice: true });
  // Proyecto sin audio obligatorio: comportamiento histórico intacto
  assert.deepEqual(evaluateExportAudioPolicy({ masterMix: null }), { ok: true, wantsAudio: false, silentByUserChoice: false });
  assert.deepEqual(evaluateExportAudioPolicy({ masterMix: mix(4800, 0, 0) }), { ok: true, wantsAudio: true, silentByUserChoice: false });
  // Pico no precalculado: se mide
  assert.equal(hasUsableMasterMix(mix(4800, SILENT_MIX_PEAK * 10, Number.NaN)), true);
  assert.equal(hasUsableMasterMix(mix(4800, 0, Number.NaN)), false);
});

test('INF3.0 #3 motor: exportUniversalVideo se detiene ANTES de renderizar si falta el audio obligatorio', async () => {
  let rendered = 0;
  let began = 0;
  await assert.rejects(
    exportUniversalVideo({
      projectId: 't',
      projectTitle: 'T',
      productionKind: 'custom',
      durationSec: 1,
      masterMix: null,
      requireAudio: true,
      beginExport: () => {
        began++;
      },
      renderFrame: () => {
        rendered++;
      },
    }),
    (err: unknown) => err instanceof UniversalExportError && err.info.code === 'AUDIO_REQUIRED'
  );
  assert.equal(began, 0, 'no toca el visor');
  assert.equal(rendered, 0, 'no renderiza ningún cuadro');
});

test('INF3.0 #3 Video Studio: fallo al decodificar la pista → AUDIO_DECODE_FAILED (antes: video mudo sin aviso)', async () => {
  const { exportTimelineVideo } = await import('../video/videoRecorder');
  const { createFeaturedShort15sProject } = await import('../video/videoTimeline');
  const project = createFeaturedShort15sProject();
  project.audio.includeAudio = true;
  let began = 0;
  await assert.rejects(
    exportTimelineVideo({
      project,
      audioBlob: new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/mpeg' }),
      beginViewportExport: () => {
        began++;
      },
      renderViewportFrame: () => {},
      endViewportExport: () => {},
    }),
    (err: unknown) => err instanceof UniversalExportError && err.info.code === 'AUDIO_DECODE_FAILED'
  );
  assert.equal(began, 0);
});

test('INF3.0 #8 sondeo de códec: una promesa que nunca resuelve termina por tiempo límite o cancelación', async () => {
  assert.ok(ENCODER_CONFIG_PROBE_TIMEOUT_MS > 0 && ENCODER_CONFIG_PROBE_TIMEOUT_MS <= 10000);
  const never = new Promise<never>(() => {});
  const t0 = Date.now();
  await assert.rejects(withTimeoutAndAbort(never, 40, undefined, () => new Error('timeout')), /timeout/);
  assert.ok(Date.now() - t0 < 1000);
  const ac = new AbortController();
  const p = withTimeoutAndAbort(never, 60_000, ac.signal, () => new Error('timeout'));
  ac.abort();
  await assert.rejects(p, (err: unknown) => err instanceof UniversalExportError && err.info.code === 'CANCELLED');
});

test('INF3.0 #6 un solo vuelo: llamadas simultáneas comparten la compilación; el estado se limpia también con error', async () => {
  const flight = createSingleFlight<number>();
  let runs = 0;
  let busy = false;
  const task = async () => {
    busy = true;
    try {
      runs++;
      await new Promise((r) => setTimeout(r, 5));
      return 42;
    } finally {
      busy = false;
    }
  };
  const [a, b] = await Promise.all([flight.run(task), flight.run(task)]);
  assert.equal(a, 42);
  assert.equal(b, 42);
  assert.equal(runs, 1);
  assert.equal(flight.inFlight, false);
  await assert.rejects(
    flight.run(async () => {
      busy = true;
      try {
        throw new Error('síntesis falló');
      } finally {
        busy = false;
      }
    }),
    /síntesis falló/
  );
  assert.equal(busy, false, 'el indicador «compilando» no queda pegado');
  assert.equal(flight.inFlight, false, 'se puede reintentar');
  assert.equal(await flight.run(task), 42);
  assert.equal(runs, 2);
});
