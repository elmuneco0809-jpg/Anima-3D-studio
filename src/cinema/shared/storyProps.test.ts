import test from 'node:test';
import assert from 'node:assert/strict';
import { assemblySchedule, buildConfetti, buildHammer, buildHardHat, buildHydroDam, buildMoneyRain, buildPoof, buildPowerCable, buildRoboticArm } from './storyProps';
import { buildWordTimedSubtitles } from './wordSubtitles';

test('brazo robótico: la IK lleva la punta exactamente al objetivo dentro del alcance', () => {
  const arm = buildRoboticArm();
  const targets: [number, number, number][] = [
    [0.3, 0.2, 0.7],
    [0.1, 0.6, 0.8],
    [-0.4, 0.05, 0.5],
    [0.6, 0.45, -0.2],
  ];
  for (const tip of targets) {
    arm.update({ appear: 1, tip, weld: 1, t: 1.3 });
    const got = arm.lastTip();
    const err = Math.hypot(got[0] - tip[0], got[1] - tip[1], got[2] - tip[2]);
    assert.ok(err < 0.005, `punta a ${err.toFixed(4)} m de ${tip.join(',')}`);
  }
  // fuera de alcance: se queda en la dirección del objetivo sin NaN
  arm.update({ appear: 1, tip: [3, 0.3, 0], weld: 0, t: 0 });
  assert.ok(arm.lastTip().every(Number.isFinite));
  arm.dispose();
});

test('utilería compartida: se construye sin DOM y sus estados son finitos', () => {
  const dam = buildHydroDam();
  dam.update({ rise: 0.5, flow: 0.7, turbineAngle: 3, t: 2, power: 1 });
  assert.ok(dam.root.children.length > 0 && Number.isFinite(dam.root.children[0]!.position.y));
  dam.update({ rise: 0, flow: 0, turbineAngle: 0, t: 0, power: 0 });
  assert.equal(dam.root.children[0]!.visible, false, 'oculta bajo el suelo');
  const cable = buildPowerCable([
    [0, 0.4, 0],
    [0.5, 0, 0.2],
    [1, 0.1, 1],
  ]);
  cable.update({ power: 1, t: 0.7 });
  for (const h of [buildConfetti({ emitters: [[0, 1, 0]] }), buildMoneyRain({ center: [0, 0, 0], half: [1, 1] })]) {
    h.update({ local: 1.2, fade: 1 });
    h.update({ local: -1, fade: 0 });
    assert.equal(h.root.visible, false);
    h.dispose();
  }
  const poof = buildPoof();
  poof.update({ u: 0.4 });
  assert.ok(poof.root.visible);
  for (const h of [buildHardHat(), buildHammer()]) {
    h.update({ visible: false });
    assert.equal(h.root.visible, false);
    h.dispose();
  }
  for (const h of [dam, cable, poof]) h.dispose();
});

test('calendario de montaje: monotónico, cada pieza se acerca y luego se construye', () => {
  let prev = -1;
  for (let i = 0; i <= 60; i++) {
    const s = assemblySchedule(6, i / 60);
    const progress = s.index + s.build;
    assert.ok(progress >= prev - 1e-9, `retrocede en ${i}`);
    prev = progress;
    if (s.build > 0) assert.ok(s.move >= 0.999, 'construye solo tras llegar');
  }
});

test('subtítulos por palabra: cortes en pausas y puntuación, nunca termina en artículo, ≤ máximo', () => {
  const words = 'Primero, localiza la pinche silla. Después, flexiona las rodillas y deposita cuidadosamente el culo sobre ella.'.split(' ').map((w, i) => ({ word: w, startSec: i * 0.4, endSec: i * 0.4 + 0.35 }));
  words[5]!.startSec += 0; // «Después,» sigue a un punto: corte obligatorio
  const blocks = buildWordTimedSubtitles(words, { maxChars: 30 });
  assert.equal(blocks.map((b) => b.text).join(' '), words.map((w) => w.word).join(' '));
  assert.ok(blocks.some((b) => b.text.endsWith('silla.')), 'corta tras el punto');
  for (const b of blocks) {
    assert.ok(b.text.length <= 30, b.text);
    const last = b.words[b.words.length - 1]!.word.toLowerCase();
    assert.ok(!['el', 'la', 'las', 'y', 'de'].includes(last), `no termina en «${last}»`);
  }
  for (let i = 1; i < blocks.length; i++) assert.ok(blocks[i - 1]!.endSec <= blocks[i]!.startSec);
  // una pausa larga obliga a cortar aunque quepa
  const p = buildWordTimedSubtitles([
    { word: 'Hola', startSec: 0, endSec: 0.3 },
    { word: 'mundo', startSec: 1.2, endSec: 1.5 },
  ]);
  assert.equal(p.length, 2);
});
