/// <reference lib="webworker" />
/** Sintetiza la banda sonora fuera del hilo principal (iPhone: la interfaz no se congela ~10–25 s). */
import { composeScore, type ComposeSpec } from '../../audio/musicComposer';
import { renderScore } from '../../audio/musicScoreRenderer';
import type { MusicScore } from '../../audio/musicScore';

self.onmessage = (e: MessageEvent<{ id: number; spec: ComposeSpec; score?: MusicScore; sampleRate: number }>) => {
  const { id, spec, score, sampleRate } = e.data;
  try {
    const sc = score ?? composeScore(spec);
    const r = renderScore(sc, { sampleRate });
    (self as unknown as Worker).postMessage({ id, ok: true, score: sc, left: r.left, right: r.right, sampleRate: r.sampleRate, durationSec: r.durationSec, peakDb: r.peakDb, rmsDb: r.rmsDb }, [r.left.buffer, r.right.buffer]);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
