/**
 * SILLA 04/07 — mobiliario con anclajes + sentarse/levantarse sin penetraciones (medido sobre la malla deformada).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHumanProfileFromBaseMesh } from './humanPresets';
import { buildStylizedHumanRig } from './StylizedHumanBuilder';
import { FURNITURE_IDS, FURNITURE_LIBRARY, buildFurnitureMesh, furniturePenetration, type FurnitureSpec } from './furnitureLibrary';
import {
  applyBodyPose,
  collectBodyVertices,
  estimateCenterOfMass,
  measureBodyPenetration,
  planSit,
  sampleSitAction,
  setSeatHandPose,
  sitTimes,
  type SeatRig,
} from './humanSeatInteraction';

const rigOf = (id: string) => buildStylizedHumanRig(createHumanProfileFromBaseMesh(id as never, 'qa'), { lod: 1, castShadow: false }) as unknown as SeatRig;

test('biblioteca de muebles: medidas reales, anclajes coherentes y colisionadores girados', () => {
  assert.equal(FURNITURE_IDS.length, 9);
  for (const id of FURNITURE_IDS) {
    const f = FURNITURE_LIBRARY[id];
    assert.ok(f.colliders.length >= 3, `${id}: colisionadores`);
    assert.ok(buildFurnitureMesh(f).children.length >= f.colliders.length, `${id}: malla`);
    if (f.seat) {
      // la cara superior del asiento está a la altura del SeatAnchor
      const s = f.colliders.find((c) => c.support === 'asiento')!;
      assert.ok(Math.abs(s.center[1] + s.half[1] - f.seat.pos[1]) < 0.045, `${id}: asiento ${s.center[1] + s.half[1]} vs ${f.seat.pos[1]}`);
      assert.ok(f.seat.pos[1] >= 0.4 && f.seat.pos[1] <= 0.75, `${id}: altura de asiento ${f.seat.pos[1]}`);
    } else assert.ok(f.size.height >= 0.7 && f.size.height <= 0.95, `${id}: altura de mesa`);
  }
  // respaldo inclinado: el punto 10 cm detrás del plano frontal a media altura está dentro; 2 cm delante, fuera
  const silla = FURNITURE_LIBRARY.silla_madera;
  const r = silla.colliders.find((c) => c.id === 'respaldo')!;
  assert.ok((r.rotX ?? 0) < 0);
  const inside = furniturePenetration(silla, [0, r.center[1], r.center[2]], 0);
  assert.equal(inside.collider, 'respaldo');
  assert.ok(furniturePenetration(silla, [0, r.center[1], r.center[2] + 0.04], 0).depth === 0);
  // radios de la base de la silla de oficina (girados en Y): ningún radio apunta al frente (los pies caben)
  const of = FURNITURE_LIBRARY.silla_oficina;
  assert.equal(furniturePenetration(of, [0, 0.05, 0.25], 0).depth, 0);
  assert.ok(of.colliders.filter((c) => c.id.startsWith('radio')).length === 5);
});

test('sentarse y levantarse: pies plantados, sin atravesar la silla, CM sobre la base de apoyo (varios cuerpos)', () => {
  const cases: [string, FurnitureSpec, { maxRigid: number; feet: boolean; back?: boolean }][] = [
    ['hombre_adulto', FURNITURE_LIBRARY.silla_madera, { maxRigid: 0.002, feet: true, back: true }],
    ['hombre_adulto', FURNITURE_LIBRARY.banco, { maxRigid: 0.002, feet: true }],
    ['mujer_adulta', FURNITURE_LIBRARY.silla_plastico, { maxRigid: 0.002, feet: true, back: true }],
    // niño en silla de adulto: pies colgando (real) y roce medido de 7–9 mm de la mano con la pata al bajar
    ['nino', FURNITURE_LIBRARY.silla_madera, { maxRigid: 0.01, feet: false, back: true }],
  ];
  const rigs = new Map<string, SeatRig>();
  for (const [body, spec, exp] of cases) {
    const rig = rigs.get(body) ?? rigOf(body);
    rigs.set(body, rig);
    const plan = planSit(rig, spec);
    const m = plan.metrics;
    const tag = `${body}/${spec.id}`;
    assert.equal(plan.contact.feetOnFloor, exp.feet, `${tag}: pies en el suelo`);
    if (exp.back !== undefined) assert.equal(plan.contact.backContact, exp.back, `${tag}: respaldo`);
    if (exp.feet) {
      assert.ok(m.footSlideM < 0.004, `${tag}: deslizamiento de pies ${(m.footSlideM * 1000).toFixed(1)} mm`);
      assert.ok(m.comSupportedUntil >= 0.55, `${tag}: CM sobre la base hasta ${m.comSupportedUntil}`);
      assert.ok(m.comSupportedUntilRise >= 0.9, `${tag}: CM al levantarse ${m.comSupportedUntilRise}`);
      assert.ok(m.trunkLeanMaxRad <= 0.86, `${tag}: inclinación ${m.trunkLeanMaxRad}`);
    }
    // recorrido completo: giro, bajada, acomodo, cruzar piernas, levantarse
    const tl = { startSec: 0, cross: { startSec: 4, endSec: 5 }, standSec: 6.3 };
    const T = sitTimes(tl);
    let rigid = 0;
    let support = 0;
    let lowest = Infinity;
    for (let t = -0.1; t <= T.tUp! + 0.1; t += 0.1) {
      const s = sampleSitAction(plan, tl, t);
      applyBodyPose(rig, s.pose);
      setSeatHandPose(rig, s.handPose);
      const c = Math.cos(s.yawLocal);
      const sn = Math.sin(s.yawLocal);
      const pen = measureBodyPenetration(collectBodyVertices(rig), plan.spec, (x, y, z) => [s.rootLocal[0] + x * c + z * sn, y, s.rootLocal[2] - x * sn + z * c]);
      rigid = Math.max(rigid, pen.rigidMax);
      support = Math.max(support, pen.supportMax);
      lowest = Math.min(lowest, pen.lowestY);
    }
    assert.ok(rigid <= exp.maxRigid, `${tag}: penetración rígida ${(rigid * 1000).toFixed(1)} mm`);
    assert.ok(support <= spec.seat!.softness + 0.015 + 0.004, `${tag}: hundimiento en el asiento ${(support * 1000).toFixed(1)} mm`);
    assert.ok(lowest >= -0.004, `${tag}: pie bajo el suelo ${(lowest * 1000).toFixed(1)} mm`);
    // determinista
    assert.deepEqual(sampleSitAction(plan, tl, 3.21), sampleSitAction(plan, tl, 3.21));
  }
});

test('paso-pivote sin deslizar, piernas cruzadas por encima, silla regulable a la altura poplítea', () => {
  const rig = rigOf('hombre_adulto');
  const plan = planSit(rig, FURNITURE_LIBRARY.silla_madera);
  // la planta del pie de apoyo no se mueve durante cada medio giro
  const tl = { startSec: 0 };
  for (const [a, b] of [[0.02, 0.5], [0.58, 1.08]] as const) {
    const step = plan.turn.steps[a < 0.5 ? 0 : 1]!;
    const ball = (t: number) => {
      const s = sampleSitAction(plan, tl, t);
      const c = Math.cos(s.yawLocal);
      const sn = Math.sin(s.yawLocal);
      const bl = step.ballLocal;
      return [s.rootLocal[0] + bl[0] * c + bl[2] * sn, s.rootLocal[2] - bl[0] * sn + bl[2] * c];
    };
    const p0 = ball(a);
    for (let t = a; t <= b; t += 0.04) {
      const p = ball(t);
      assert.ok(Math.hypot(p[0]! - p0[0]!, p[1]! - p0[1]!) < 1e-6, `pivote fijo (${t.toFixed(2)})`);
    }
  }
  // termina de espaldas al asiento donde empieza la bajada
  const end = sampleSitAction(plan, tl, sitTimes(tl).tTurn + 1e-6);
  assert.ok(Math.abs(end.yawLocal) < 1e-9 && Math.abs(end.rootLocal[2] - plan.rootLocal[2]) < 1e-9);
  // piernas cruzadas: rodilla derecha por encima de la izquierda
  applyBodyPose(rig, plan.crossedPose);
  const kR = rig.joints.kneeR.getWorldPosition(new THREE.Vector3());
  const kL = rig.joints.kneeL.getWorldPosition(new THREE.Vector3());
  assert.ok(kR.y > kL.y + rig.proportions.thighR * 1.4, `rodilla cruzada ${(kR.y - kL.y).toFixed(3)} m arriba`);
  // CM de pie entre los pies (Winter): dentro de la base de apoyo
  applyBodyPose(rig, plan.standPose);
  const com = estimateCenterOfMass(rig);
  assert.ok(Math.abs(com.x) < 0.03 && com.z > -0.06 && com.z < 0.12 && com.y > 0.85 && com.y < 1.1, `CM de pie ${com.toArray().map((v) => v.toFixed(3))}`);
  // silla de oficina: se regula a la altura poplítea de cada cuerpo
  const office = planSit(rig, FURNITURE_LIBRARY.silla_oficina);
  applyBodyPose(rig, plan.standPose);
  const knee = rig.joints.kneeL.getWorldPosition(new THREE.Vector3()).y;
  const [lo, hi] = FURNITURE_LIBRARY.silla_oficina.adjustableSeatH!;
  assert.ok(Math.abs(office.spec.seat!.pos[1] - Math.min(hi, Math.max(lo, knee - 0.06))) < 0.005);
});
