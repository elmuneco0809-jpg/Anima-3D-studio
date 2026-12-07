/**
 * INF3.0 — Total de cuadros anunciado = cuadros codificados (Σ por segmento). Antes: ceil(total × fps) → «998/999».
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { countSegmentFrames, segmentFrameCount } from './universalExportEngine';

test('countSegmentFrames coincide con la suma real por segmento (Voz Viva completa: 41,59 s a 24 fps = 998)', () => {
  assert.equal(countSegmentFrames([{ startSec: 0, endSec: 41.59 }], 24), 998);
  const segs = [
    { startSec: 0, endSec: 10.02 },
    { startSec: 10.02, endSec: 20.04 },
    { startSec: 20.04, endSec: 30.06 },
  ];
  assert.equal(countSegmentFrames(segs, 24), segs.reduce((a, s) => a + segmentFrameCount(s, 24), 0));
  assert.equal(segmentFrameCount({ startSec: 5, endSec: 5 }, 24), 1, 'mínimo un cuadro');
});
