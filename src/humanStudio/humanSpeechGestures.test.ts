/**
 * HP2.2 — Cuerpo en conversación: gestos planificados desde el habla y prosodia visible.
 * Comprueba el plan (frases, golpe antes de la tónica, coarticulación, pregunta), que la mano LLEGA al espacio de gesto,
 * la continuidad temporal (sin saltos de posición, de orientación de palma ni de hombro al entrar una acción) y la
 * prosodia (acentos en tónicas, subida final en preguntas).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { evaluateSpeechGestures, planSpeechGestures, segmentSpeechPhrases, type SpeechGesturePlanOptions } from './humanSpeechGestures';
import { evaluateSpeechProsody } from './humanFacePerformance';
import { CONVERSATION_TEMPERAMENTS, evaluateConversationBody } from './humanConversationBody';
import { computeStylizedHumanProportions } from './humanPresets';
import { resolveCastCharacterProfile } from '../cinema/elUltimoGolpe/elUltimoGolpeProduction';

// Línea sintética: dos frases separadas por una pausa de 0.4 s; tónicas (strength 1) alternadas
const cue = (s: number, strong: boolean) => ({ startSec: s, endSec: s + 0.12, strength: strong ? 1 : 0.5 });
const LINE = [
  ...[0.05, 0.17, 0.29, 0.41, 0.53, 0.65, 0.77, 0.89, 1.01].map((s, i) => cue(s, i === 4 || i === 7)),
  ...[1.53, 1.65, 1.77, 1.89, 2.01, 2.13, 2.25].map((s, i) => cue(s, i === 1 || i === 5)),
];
const LINE_END = 2.37;
const daniel = CONVERSATION_TEMPERAMENTS.daniel_nervioso;
const opts = (question = false): SpeechGesturePlanOptions => ({
  seed: 23,
  gestureScale: daniel.gestureScale,
  energy: daniel.energy,
  warmth: daniel.warmth,
  nervousness: daniel.nervousness,
  question,
});
const props = computeStylizedHumanProportions(resolveCastCharacterProfile('daniel'));

test('HP2.2 gestos: frases por pausas, golpe ~100 ms antes de la tónica, pregunta → palmas arriba con las dos manos', () => {
  const ph = segmentSpeechPhrases(LINE);
  assert.equal(ph.length, 2);
  assert.ok(Math.abs(ph[0]!.end - 1.13) < 1e-9 && Math.abs(ph[1]!.start - 1.53) < 1e-9);
  assert.deepEqual(ph[0]!.accents, [0.53, 0.89]);
  // Frase larga sin pausas (3 s) → se parte
  const long = Array.from({ length: 26 }, (_, i) => cue(i * 0.12, i % 4 === 1));
  assert.ok(segmentSpeechPhrases(long).length >= 2, 'frase > 2.4 s se divide');

  const plan = planSpeechGestures(LINE, opts(true));
  assert.deepEqual(plan, planSpeechGestures(LINE, opts(true)), 'determinista');
  assert.ok(plan.length >= 1);
  const last = plan[plan.length - 1]!;
  assert.equal(last.kind, 'palmas_arriba');
  assert.equal(last.hands, 'both');
  for (const u of plan) {
    assert.ok(u.prepStart >= 0 && u.prepStart < u.strokeT && u.strokeT < u.holdEnd && u.holdEnd <= u.retractEnd);
    assert.ok(u.strokeT - u.prepStart >= 0.25, 'la preparación no es instantánea');
  }
  // El golpe de la primera frase llega antes de su primera tónica (el gesto precede a la palabra)
  const first = plan.find((u) => u.strokeT < 1.13);
  if (first) assert.ok(first.strokeT <= 0.53 && first.strokeT >= 0.53 - 0.12, `golpe ${first.strokeT.toFixed(2)} vs tónica 0.53`);
  // Coarticulación: si hay dos unidades seguidas, la primera se retira mientras la segunda se prepara
  if (plan.length >= 2) assert.ok(Math.abs(plan[0]!.retractEnd - plan[1]!.strokeT) < 1e-9 || plan[1]!.prepStart >= plan[0]!.holdEnd + 0.7);
});

test('HP2.2 gestos: la mano llega al espacio de gesto y la evolución es continua (posición, palma, peso)', () => {
  const plan = planSpeechGestures(LINE, opts(true));
  let prev: ReturnType<typeof evaluateSpeechGestures> | null = null;
  let maxW = 0;
  let maxStep = 0;
  let maxTurn = 0;
  let maxDw = 0;
  const dt = 1 / 120;
  for (let t = 0; t <= LINE_END + 1.0; t += dt) {
    const f = evaluateSpeechGestures({ plan, cues: LINE, t, props, options: opts(true), dominant: 'R', restHandsTogether: 0.7 });
    for (const s of ['L', 'R'] as const) {
      const a = f[s];
      const b = prev?.[s];
      maxW = Math.max(maxW, a?.weight ?? 0);
      if (a && b) {
        // Con peso casi nulo el objetivo apenas cuenta (el brazo se mezcla desde el reposo con ese peso): se pondera
        const wv = Math.min(a.weight, b.weight);
        maxStep = Math.max(maxStep, Math.hypot(a.ik.x - b.ik.x, a.ik.y - b.ik.y, a.ik.z - b.ik.z) * wv);
        const dot = a.palmFacing.x * b.palmFacing.x + a.palmFacing.y * b.palmFacing.y + a.palmFacing.z * b.palmFacing.z;
        maxTurn = Math.max(maxTurn, Math.acos(Math.min(1, dot)) * wv);
      }
      maxDw = Math.max(maxDw, Math.abs((a?.weight ?? 0) - (b?.weight ?? 0)));
    }
    prev = f;
  }
  assert.ok(maxW > 0.95, `peso pleno en el sostén (${maxW.toFixed(2)})`);
  // Tras la retracción (fin + 0.9 s) los brazos quedan libres
  const after = evaluateSpeechGestures({ plan, cues: LINE, t: LINE_END + 0.95, props, options: opts(true), dominant: 'R', restHandsTogether: 0.7 });
  assert.equal(after.L, null);
  assert.equal(after.R, null);
  assert.ok(maxStep / dt < 2.2, `velocidad del objetivo ${(maxStep / dt).toFixed(2)} m/s`);
  assert.ok(maxTurn / dt < 14, `giro de palma ${(maxTurn / dt).toFixed(1)} rad/s (sin vuelcos de un cuadro)`);
  assert.ok(maxDw / dt < 8, `peso continuo (${(maxDw / dt).toFixed(2)}/s)`);
});

test('HP2.2 cuerpo: un gesto y una acción lejana (mano a la nuca) se encadenan sin saltos de hombro', () => {
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  const e = new THREE.Euler();
  let prev: number[] | null = null;
  const vels: number[] = [];
  for (let t = 0.4; t < 3.4; t += 1 / 60) {
    const o = evaluateConversationBody({
      t,
      seed: 23,
      props,
      temperament: daniel,
      speaking: t <= LINE_END,
      speechEnergy: 0.5,
      speechTime: t,
      speechCues: LINE,
      speechQuestion: true,
      listening: false,
      partnerHeadLocal: { x: 0.3, y: 1.6, z: 1.2 },
      actions: [{ id: 'nuca', startSec: 0.6, endSec: 2.6, hand: 'L' }],
    });
    const v = o.joints.shoulderL! as number[];
    if (prev) {
      qa.setFromEuler(e.set(v[0]!, v[1]!, v[2]!, 'XYZ'));
      qb.setFromEuler(e.set(prev[0]!, prev[1]!, prev[2]!, 'XYZ'));
      vels.push(qa.angleTo(qb) * 60);
    }
    prev = [...v];
  }
  const max = Math.max(...vels);
  // Antes: ~190 rad/s en un cuadro (la interpolación esférica cambiaba de camino entre poses a ~180°)
  assert.ok(max < 25, `velocidad angular máx. del hombro ${max.toFixed(1)} rad/s`);
  for (let i = 1; i + 1 < vels.length; i++) {
    const nb = Math.max(vels[i - 1]!, vels[i + 1]!);
    assert.ok(vels[i]! < nb * 2.5 + 1, `sin picos de un cuadro (${vels[i]!.toFixed(1)} vs vecinos ${nb.toFixed(1)})`);
  }
});

test('HP2.2 prosodia: acento en las tónicas (anticipado), nada lejos de ellas; las preguntas cierran con cejas arriba', () => {
  const at = (t: number, q = false) => evaluateSpeechProsody(LINE, t, { question: q, seed: 3 });
  // Pico ~40 ms después del inicio de la tónica, ya presente 40 ms antes (anticipación)
  assert.ok(at(0.57).accent > 0.9, `pico ${at(0.57).accent.toFixed(2)}`);
  assert.ok(at(0.49).accent > 0.2 && at(0.4).accent < 0.05, 'anticipa la tónica (~80 ms), no antes');
  assert.ok(at(1.45).accent < 0.02, 'en la pausa el acento ya se extinguió');
  assert.equal(at(1.3).pause, 1);
  assert.ok(at(LINE_END - 0.02, true).browLift > at(LINE_END - 0.02, false).browLift + 0.15, 'pregunta: cejas arriba al final');
  assert.ok(at(LINE_END - 0.02, true).headNod < at(LINE_END - 0.02, false).headNod, 'pregunta: la cabeza sube');
  // Continuidad
  let maxD = 0;
  for (let t = 0; t < LINE_END + 0.5; t += 1 / 120) {
    const a = at(t, true);
    const b = at(t + 1 / 120, true);
    maxD = Math.max(maxD, Math.abs(a.browLift - b.browLift), Math.abs(a.headNod - b.headNod) * 5, Math.abs(a.headTilt - b.headTilt) * 5);
  }
  assert.ok(maxD < 0.04, `cambios suaves (${maxD.toFixed(3)} por cuadro a 120 fps)`);
});
