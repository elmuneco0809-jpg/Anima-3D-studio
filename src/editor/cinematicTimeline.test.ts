import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TimelineHistory,
  addClip,
  addMarker,
  addTrack,
  automationGainAt,
  clipsAt,
  createClip,
  createTimelineProject,
  createTrack,
  deserializeTimeline,
  duplicateClip,
  findClip,
  mixTimelineAudio,
  moveClip,
  serializeTimeline,
  setAutomationPoint,
  snapSec,
  splitClip,
  trimClipEnd,
  trimClipStart,
  updateTrack,
  validateTimeline,
} from './cinematicTimeline';

function base() {
  let p = createTimelineProject({ id: 'qa', title: 'QA', durationSec: 4 });
  p = addTrack(p, createTrack('voz', 'narracion', 'Narración'));
  p = addTrack(p, createTrack('mus', 'musica', 'Música', { gainDb: -6 }));
  p = addTrack(p, createTrack('cam', 'camara', 'Cámara'));
  p = addTrack(p, createTrack('cam2', 'camara', 'Cámara B'));
  p = addClip(p, createClip({ id: 'n', trackId: 'voz', label: 'voz', startSec: 0.5, durationSec: 2, sourceId: 'rampa', sourceDurationSec: 3, payload: {} }));
  p = addClip(p, createClip({ id: 'c1', trackId: 'cam', label: 'plano', startSec: 0, durationSec: 2, payload: { shot: 'abierto' } }));
  return p;
}

// fuente: rampa (valor = segundos de la fuente), para comprobar recortes muestra a muestra
const SR = 1000;
const rampa = (() => {
  const l = new Float32Array(3 * SR);
  for (let i = 0; i < l.length; i++) l[i] = (i / SR) * 0.1;
  return { left: l, right: l, sampleRate: SR };
})();

test('recortar, dividir, mover y duplicar conservan el audio exacto de la fuente', () => {
  let p = base();
  const at = (proj: typeof p, t: number) => mixTimelineAudio(proj, { rampa }, { sampleRate: SR, ceiling: 10 }).left[Math.round(t * SR)]!;
  // en t = 1.5 suena el segundo 1.0 de la fuente
  assert.ok(Math.abs(at(p, 1.5) - 0.1) < 2e-3);
  // recortar el inicio a 1.0: el final queda en 2.5 y en t = 1.5 sigue sonando el segundo 1.0
  p = trimClipStart(p, 'n', 1.0);
  assert.deepEqual([findClip(p, 'n')!.startSec, findClip(p, 'n')!.durationSec, findClip(p, 'n')!.sourceInSec], [1, 1.5, 0.5]);
  assert.ok(Math.abs(at(p, 1.5) - 0.1) < 2e-3);
  assert.equal(at(p, 0.8), 0);
  // no se puede recortar antes del inicio de la fuente ni estirar más allá de su final
  assert.equal(findClip(trimClipStart(p, 'n', 0), 'n')!.startSec, 0.5);
  assert.equal(findClip(trimClipEnd(p, 'n', 9), 'n')!.durationSec, 2.5);
  // dividir en 2.0: dos clips, mismo audio
  const before = mixTimelineAudio(p, { rampa }, { sampleRate: SR, ceiling: 10 }).left;
  p = splitClip(p, 'n', 2);
  assert.equal(p.clips.filter((c) => c.trackId === 'voz').length, 2);
  const after = mixTimelineAudio(p, { rampa }, { sampleRate: SR, ceiling: 10 }).left;
  let maxd = 0;
  for (let i = 0; i < before.length; i++) maxd = Math.max(maxd, Math.abs(before[i]! - after[i]!));
  assert.ok(maxd < 1e-6, `diferencia tras dividir ${maxd}`);
  // mover la segunda mitad: suena su fuente desde 1.5 s
  p = moveClip(p, 'n_2', 3);
  assert.ok(Math.abs(at(p, 3.2) - 0.17) < 2e-3);
  // duplicar
  const d = duplicateClip(p, 'c1');
  assert.equal(findClip(d.project, d.clipId)!.startSec, 2);
  assert.deepEqual(findClip(d.project, d.clipId)!.payload, { shot: 'abierto' });
  // mover a otra pista de cámara sí; a una de música no
  assert.equal(findClip(moveClip(p, 'c1', 0, 'cam2'), 'c1')!.trackId, 'cam2');
  assert.throws(() => moveClip(p, 'c1', 0, 'mus'));
  // pista bloqueada
  const locked = updateTrack(p, 'cam', { locked: true });
  assert.throws(() => moveClip(locked, 'c1', 1));
});

test('automatización, silencio/solo, imán a marcadores y validación de solapes', () => {
  let p = base();
  p = setAutomationPoint(p, 'voz', 1, 1);
  p = setAutomationPoint(p, 'voz', 2, 0);
  assert.equal(automationGainAt(p.tracks[0]!.automation, 1.5), 0.5);
  const m = mixTimelineAudio(p, { rampa }, { sampleRate: SR, ceiling: 10 });
  assert.ok(Math.abs(m.left[1500]! - 0.1 * 0.5) < 2e-3);
  assert.equal(mixTimelineAudio(updateTrack(p, 'voz', { muted: true }), { rampa }, { sampleRate: SR }).peak, 0);
  // fuente ausente: se informa, no se inventa
  assert.deepEqual(mixTimelineAudio(p, {}, { sampleRate: SR }).missingSources, ['n']);
  p = addMarker(p, { id: 'golpe', sec: 2.04, label: 'golpe', kind: 'golpe' });
  assert.equal(snapSec(p, 2.1, 0.1, 'c1'), 2.04);
  assert.equal(clipsAt(p, 1, 'camara')[0]!.id, 'c1');
  p = addClip(p, createClip({ id: 'c2', trackId: 'cam', label: 'b', startSec: 1.5, durationSec: 1, payload: {} }));
  assert.equal(validateTimeline(p).length, 1);
});

test('guardar/abrir y deshacer/rehacer', () => {
  const h = new TimelineHistory(base());
  h.apply(splitClip(h.current, 'c1', 1));
  h.apply(moveClip(h.current, 'c1_2', 2.5));
  const text = serializeTimeline(h.current);
  assert.deepEqual(deserializeTimeline(text), h.current);
  assert.throws(() => deserializeTimeline('{"foo":1}'));
  h.undo();
  assert.equal(findClip(h.current, 'c1_2')!.startSec, 1);
  h.undo();
  assert.equal(findClip(h.current, 'c1_2'), undefined);
  h.redo();
  assert.ok(findClip(h.current, 'c1_2'));
});
