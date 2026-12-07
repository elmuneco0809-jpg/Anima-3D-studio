/**
 * HP2.2 — Editor de rostro tipo Sims + forma craneofacial (r2, «sin papada»).
 * - Los tipos (presets) respetan los rangos de sus sliders, se reconocen como activos y el aleatorio queda en rango.
 * - CADA slider cambia algo real del personaje construido (malla de la cabeza, ojos, cejas, orejas): ningún control
 *   decorativo.
 * - Forma: lo más bajo de la cabeza es el mentón (delante), la nuca entra en la columna del cuello y los rasgos siguen
 *   el canon (ojos a media altura, boca a 1/3 entre nariz y mentón).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  FACE_FEATURES,
  activeFaceFeaturePreset,
  applyFaceFeaturePreset,
  getFaceParam,
  randomizeFaceFeature,
  setFaceParam,
  type FaceParamKey,
} from './humanFaceFeaturePresets';
import { createElenaProfile, createDanielProfile, computeStylizedHumanProportions } from './humanPresets';
import { HEAD_FACE_LAYOUT, headMouthY, headNeckColumn, makeHeadSculptor } from './humanGeometry';
import type { HumanCharacterProfile } from './humanTypes';

const clone = (p: HumanCharacterProfile): HumanCharacterProfile => structuredClone(p);

test('HP2.2 editor de rostro: tipos dentro de rango, reconocidos como activos; aleatorio en rango', () => {
  for (const f of FACE_FEATURES) {
    const range = new Map(f.sliders.map((s) => [s.key, s] as const));
    for (const p of f.presets) {
      const d = clone(createElenaProfile());
      applyFaceFeaturePreset(d, f.id, p.id);
      for (const [k, v] of Object.entries(p.values)) {
        const s = range.get(k as FaceParamKey);
        if (s && typeof v === 'number') assert.ok(v >= s.min - 1e-9 && v <= s.max + 1e-9, `${f.id}/${p.id}: ${k}=${v} fuera de [${s.min}, ${s.max}]`);
        if (typeof v === 'number') assert.ok(Math.abs(getFaceParam(d, k as FaceParamKey) - v) < 1e-9, `${f.id}/${p.id}: ${k} aplicado`);
      }
      const active = activeFaceFeaturePreset(d, f.id);
      assert.ok(active, `${f.id}/${p.id}: se reconoce un tipo activo`);
      // El activo puede ser otro tipo más específico, pero todos sus valores deben cumplirse
      const ap = f.presets.find((q) => q.id === active)!;
      for (const [k, v] of Object.entries(ap.values)) {
        if (typeof v === 'number') assert.ok(Math.abs(getFaceParam(d, k as FaceParamKey) - v) < 0.016, `${f.id}: activo ${active} coincide en ${k}`);
      }
    }
    // Aleatorio determinista: siempre en rango
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 40; i++) {
      const d = clone(createDanielProfile());
      randomizeFaceFeature(d, f.id, rand);
      for (const s of f.sliders) {
        const v = getFaceParam(d, s.key);
        assert.ok(v >= s.min - 1e-9 && v <= s.max + 1e-9, `${f.id}: aleatorio ${s.key}=${v.toFixed(3)} en rango`);
      }
    }
  }
  // setFaceParam recorta
  const d = clone(createElenaProfile());
  setFaceParam(d, 'face.noseLength', 99);
  const nose = FACE_FEATURES.find((f) => f.id === 'nariz')!.sliders.find((s) => s.key === 'face.noseLength')!;
  assert.equal(getFaceParam(d, 'face.noseLength'), nose.max);
});

test('HP2.2 editor de rostro: cada slider cambia el personaje construido (sin controles decorativos)', async () => {
  const { buildStylizedHumanRig } = await import('./StylizedHumanBuilder');
  const v = new THREE.Vector3();
  const signature = (profile: HumanCharacterProfile): number[] => {
    const rig = buildStylizedHumanRig(profile, { lod: 2 });
    rig.updatePerformance(0.5, 0);
    rig.root.updateMatrixWorld(true);
    const head = rig.root.getObjectByName('Head')!;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let sq = 0;
    head.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.visible) return;
      const pos = m.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 3) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        sx += v.x;
        sy += v.y;
        sz += v.z;
        sq += v.x * v.x * 3 + v.y * v.y * 5 + v.z * v.z * 7;
      }
    });
    rig.dispose?.();
    return [sx, sy, sz, sq];
  };
  const base = createElenaProfile();
  const dead: string[] = [];
  for (const f of FACE_FEATURES) {
    for (const s of f.sliders) {
      const lo = clone(base);
      const hi = clone(base);
      setFaceParam(lo, s.key, s.min);
      setFaceParam(hi, s.key, s.max);
      const a = signature(lo);
      const b = signature(hi);
      const diff = Math.max(...a.map((x, i) => Math.abs(x - b[i]!) / (Math.abs(x) + 1)));
      if (!(diff > 1e-5)) dead.push(`${f.id}:${s.key}`);
    }
  }
  assert.deepEqual(dead, [], `sliders sin efecto: ${dead.join(', ')}`);
});

test('HP2.2 r2 forma: el mentón es lo más bajo (delante), la nuca entra al cuello y los rasgos siguen el canon', () => {
  for (const profile of [createElenaProfile(), createDanielProfile()]) {
    const props = computeStylizedHumanProportions(profile);
    const fem = props.genderHint === 'feminine';
    const neck = headNeckColumn(props.neckR, props.headD);
    const sculpt = makeHeadSculptor(props.headW, props.headH, props.headD, profile.face, fem, { neck });
    const rz = props.headD * 0.5;
    let low = { y: Infinity, z: 0 };
    let maxOutsideNeck = 0;
    for (let i = 0; i <= 160; i++) {
      for (let j = 0; j <= 80; j++) {
        const th = (i / 160) * Math.PI * 2;
        const uy = -1 + (j / 80) * 1.2;
        const r = Math.sqrt(Math.max(0, 1 - uy * uy));
        const [x, y, z] = sculpt(Math.cos(th) * r, uy, Math.sin(th) * r);
        // Fuera de la columna del cuello (lo visible)
        const er = Math.hypot(x / neck.rx, (z - neck.z) / neck.rz);
        if (er > 1.0 && y < low.y) low = { y, z };
        // Detrás de la mandíbula y por debajo de la oreja, la base del cráneo no cuelga fuera del cuello
        if (uy < -0.82 && z < -rz * 0.15) maxOutsideNeck = Math.max(maxOutsideNeck, er);
      }
    }
    assert.ok(low.z > rz * 0.45, `lo más bajo visible está delante (mentón): z=${(low.z / rz).toFixed(2)}·rz`);
    assert.ok(maxOutsideNeck < 1.02, `nuca dentro de la columna del cuello (${maxOutsideNeck.toFixed(3)})`);
    // Canon: subnasal ~1/3 entre ceja y mentón; boca a ~1/3 entre nariz y mentón
    const ry = props.headH * 0.5;
    const mouth = headMouthY(profile.face, props.headH) / ry;
    const nose = HEAD_FACE_LAYOUT.subnasalFromEye;
    const ratio = (nose - mouth) / (mouth + 1);
    assert.ok(ratio > 0.4 && ratio < 0.65, `nariz→boca / boca→mentón = ${ratio.toFixed(2)} (canon ≈ 0.5)`);
    // Encuadres: la altura real de los ojos está por encima de la estimación histórica headY
    assert.ok(props.eyeY > props.headY && props.eyeY - props.headY < 0.09, `eyeY ${props.eyeY.toFixed(3)} vs headY ${props.headY.toFixed(3)}`);
  }
});
