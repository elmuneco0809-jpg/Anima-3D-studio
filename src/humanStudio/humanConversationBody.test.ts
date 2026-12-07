/**
 * Human Presence 2.1 — capa corporal conversacional (cuerpo y manos).
 * Verifica con la cinemática REAL del rig (no con el propio solver) que las manos llegan a donde se pide.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildStylizedHumanRig } from './StylizedHumanBuilder';
import { createDanielProfile, createElenaProfile } from './humanPresets';
import {
  CONVERSATION_TEMPERAMENTS,
  actionEnvelope,
  evaluateConversationBody,
  type ConversationBodyAction,
  type ConversationBodyActionId,
  type ConversationBodyInput,
} from './humanConversationBody';

const daniel = buildStylizedHumanRig(createDanielProfile(), { lod: 2 });
const elena = buildStylizedHumanRig(createElenaProfile(), { lod: 2 });

function input(rig: typeof daniel, t: number, actions: ConversationBodyAction[], extra: Partial<ConversationBodyInput> = {}): ConversationBodyInput {
  return {
    t,
    seed: 3,
    props: rig.proportions,
    temperament: CONVERSATION_TEMPERAMENTS.daniel_nervioso,
    speaking: false,
    speechEnergy: 0,
    speechTime: -1,
    listening: false,
    partnerHeadLocal: { x: 0, y: 1.55, z: 0.9 },
    actions,
    seatHeight: 0.46,
    ...extra,
  };
}

/** Aplica la salida al rig y devuelve la palma (muñeca + 5.5 cm a lo largo del antebrazo) en el marco raíz. */
function palmOf(rig: typeof daniel, out: ReturnType<typeof evaluateConversationBody>, side: 'L' | 'R'): THREE.Vector3 {
  rig.applyPhysicalActorFrame(
    {
      rootPos: [0, 0, 0],
      rootRotY: 0,
      pelvisPos: out.pelvisPos,
      jointOverrides: out.joints,
      leftArmIK: null,
      rightArmIK: null,
      leftHandPose: out.leftHandPose,
      rightHandPose: out.rightHandPose,
      expression: 'neutral',
      expressionWeight: 0,
    },
    3,
    0
  );
  rig.root.updateMatrixWorld(true);
  const w = new THREE.Vector3();
  const e = new THREE.Vector3();
  rig.root.getObjectByName('Elbow_' + side)!.getWorldPosition(e);
  rig.root.getObjectByName('Wrist_' + side)!.getWorldPosition(w);
  return w.clone().add(w.clone().sub(e).normalize().multiplyScalar(0.055));
}

test('HP2.1 cuerpo: determinista y finito en todas las acciones', () => {
  const ids: ConversationBodyActionId[] = [
    'ajustar_ropa',
    'mirar_telefono',
    'guardar_telefono',
    'manos_nerviosas',
    'manos_juntas',
    'saludar',
    'risa',
    'suspiro',
    'nuca',
    'tocar_brazo',
    'senalar',
    'tomar_manija',
    'sentado',
  ];
  for (const id of ids) {
    for (let t = 0; t <= 4; t += 0.37) {
      const acts: ConversationBodyAction[] = [{ id, startSec: 0.5, endSec: 3.2, targetLocal: { x: -0.25, y: 1.05, z: 0.42 } }];
      const a = evaluateConversationBody(input(daniel, t, acts, { speaking: t > 2, speechEnergy: 0.6, speechTime: t - 2 }));
      const b = evaluateConversationBody(input(daniel, t, acts, { speaking: t > 2, speechEnergy: 0.6, speechTime: t - 2 }));
      assert.deepEqual(a, b, `${id} no determinista en t=${t}`);
      for (const [j, v] of Object.entries(a.joints)) for (const c of v!) assert.ok(Number.isFinite(c), `${id} ${j} t=${t}`);
      for (const c of a.pelvisPos) assert.ok(Number.isFinite(c));
    }
  }
});

test('HP2.1 cuerpo: envolvente de acción suave y acotada', () => {
  assert.equal(actionEnvelope(0.4, 1, 3), 0);
  assert.equal(actionEnvelope(3.1, 1, 3), 0);
  assert.ok(Math.abs(actionEnvelope(2, 1, 3) - 1) < 1e-9);
  let prev = 0;
  for (let t = 1; t <= 1.45; t += 0.05) {
    const v = actionEnvelope(t, 1, 3);
    assert.ok(v >= prev - 1e-9, 'el ataque debe ser monótono');
    prev = v;
  }
});

test('HP2.1 cuerpo: la palma llega al objetivo (FK real del rig) en tocar_brazo y tomar_manija', () => {
  for (const [rig, name] of [
    [daniel, 'daniel'],
    [elena, 'elena'],
  ] as const) {
    for (const id of ['tocar_brazo', 'tomar_manija'] as const) {
      const target = { x: -0.24, y: rig.proportions.shoulderY - 0.33, z: 0.4 };
      const out = evaluateConversationBody(input(rig, 2, [{ id, startSec: 0, endSec: 4, hand: 'R', targetLocal: target }]));
      const palm = palmOf(rig, out, 'R');
      const err = Math.hypot(palm.x - target.x, palm.y - target.y, palm.z - target.z);
      assert.ok(err < 0.03, `${name} ${id}: error de palma ${(err * 100).toFixed(1)} cm`);
      assert.ok(out.armActive.R > 0.95);
      assert.ok(out.handTargets.R !== null);
    }
  }
});

test('HP2.1 cuerpo: manos juntas cerca de la línea media (IK exacta, no la heurística)', () => {
  const out = evaluateConversationBody(input(elena, 2, [{ id: 'manos_juntas', startSec: 0, endSec: 4 }], { temperament: CONVERSATION_TEMPERAMENTS.elena_tranquila }));
  const l = palmOf(elena, out, 'L');
  const r = palmOf(elena, out, 'R');
  const tl = out.handTargets.L!;
  const tr = out.handTargets.R!;
  assert.ok(Math.hypot(l.x - tl.x, l.y - tl.y, l.z - tl.z) < 0.03, 'palma izquierda');
  assert.ok(Math.hypot(r.x - tr.x, r.y - tr.y, r.z - tr.z) < 0.03, 'palma derecha');
  assert.ok(Math.abs(l.x - r.x) < 0.09, `las palmas deben juntarse (sep. ${(Math.abs(l.x - r.x) * 100).toFixed(1)} cm)`);
});

test('HP2.1 cuerpo: objetivos «de torso» acompañan a la pelvis al sentarse (teléfono)', () => {
  const p = daniel.proportions;
  const standing = evaluateConversationBody(input(daniel, 2, [{ id: 'mirar_telefono', startSec: 0, endSec: 4 }]));
  const seated = evaluateConversationBody(
    input(daniel, 2, [
      { id: 'sentado', startSec: -2, endSec: 6 },
      { id: 'mirar_telefono', startSec: 0, endSec: 4 },
    ])
  );
  const drop = p.hipY - seated.pelvisPos[1];
  assert.ok(drop > 0.2, `la pelvis debe bajar al sentarse (${drop.toFixed(2)})`);
  const dy = standing.handTargets.R!.y - seated.handTargets.R!.y;
  assert.ok(Math.abs(dy - (standing.pelvisPos[1] - seated.pelvisPos[1])) < 0.02, `la mano baja con la pelvis (dy=${dy.toFixed(3)})`);
  assert.equal(seated.holdingPhone, true);
  // Sentado, la palma real sigue al objetivo desplazado
  const palm = palmOf(daniel, seated, 'R');
  const tgt = seated.handTargets.R!;
  assert.ok(Math.hypot(palm.x - tgt.x, palm.y - tgt.y, palm.z - tgt.z) < 0.04);
});

test('HP2.1 cuerpo: brazos libres sin acciones; teléfono se suelta al guardarlo', () => {
  const idle = evaluateConversationBody(input(daniel, 2, []));
  assert.equal(idle.armActive.L, 0);
  assert.equal(idle.armActive.R, 0);
  assert.equal(idle.handTargets.R, null);
  assert.equal(idle.holdingPhone, false);
  const acts: ConversationBodyAction[] = [
    { id: 'mirar_telefono', startSec: 0, endSec: 2 },
    { id: 'guardar_telefono', startSec: 1.9, endSec: 3.2 },
  ];
  assert.equal(evaluateConversationBody(input(daniel, 1, acts)).holdingPhone, true);
  assert.equal(evaluateConversationBody(input(daniel, 3.6, acts)).holdingPhone, false);
});

test('HP2.1 cuerpo: escuchar y hablar producen movimiento distinto (no estatua)', () => {
  // Desviación estándar del giro de cabeza (3 ejes) a lo largo de 6 s; el tiempo de habla avanza con t
  const sample = (extra: (t: number) => Partial<ConversationBodyInput>) => {
    const axes: number[][] = [[], [], []];
    for (let t = 0; t < 6; t += 0.25) {
      const h = evaluateConversationBody(input(elena, t, [], extra(t))).joints.head!;
      for (let k = 0; k < 3; k++) axes[k]!.push(h[k]!);
    }
    return Math.hypot(
      ...axes.map((a) => {
        const mean = a.reduce((x, v) => x + v, 0) / a.length;
        return Math.sqrt(a.reduce((x, v) => x + (v - mean) ** 2, 0) / a.length);
      })
    );
  };
  const listening = sample(() => ({ listening: true }));
  const speaking = sample((t) => ({ speaking: true, speechEnergy: 0.7, speechTime: t }));
  assert.ok(listening > 0.004, `asentimientos al escuchar (${listening.toFixed(4)})`);
  assert.ok(speaking > 0.004, `movimiento de cabeza al hablar (${speaking.toFixed(4)})`);
});
