/**
 * Barba como capa de la piel (dic-08) y tipos de cráneo con índice cefálico real.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDanielProfile, HUMAN_POSE_PRESETS } from './humanPresets';
import { applyFaceFeaturePreset } from './humanFaceFeaturePresets';
import { buildStylizedHumanRig } from './StylizedHumanBuilder';
import { beardCoverageAt } from './humanBeardShell';
import type { HumanCharacterProfile, HumanFacialHairStyleId } from './humanTypes';

const find = (root: THREE.Object3D, name: string) => {
  let out: THREE.Mesh | null = null;
  root.traverse((o) => {
    if (!out && o.name === name) out = o as THREE.Mesh;
  });
  return out as THREE.Mesh | null;
};

function beardOf(style: HumanFacialHairStyleId, edit?: (p: HumanCharacterProfile) => void) {
  const p = createDanielProfile();
  p.facialHair.style = style;
  p.facialHair.density = 0.9;
  edit?.(p);
  const rig = buildStylizedHumanRig(p, { lod: 1, castShadow: false });
  return { rig, face: find(rig.root, 'HeadFaceMesh')!, beard: find(rig.root, 'BeardShell') };
}

test('barba: capa sobre la piel que comparte los morphs de la cara y respeta los labios', () => {
  const { face, beard } = beardOf('barba_corta');
  assert.ok(beard, 'hay capa de barba');
  // Mismos morphs (boca, mandíbula, expresiones) y mismo arreglo de influencias: la barba sigue cada gesto
  assert.equal(beard!.morphTargetInfluences, face.morphTargetInfluences);
  assert.equal(beard!.geometry.morphAttributes.position!.length, face.geometry.morphAttributes.position!.length);
  // Sobre la piel: ningún vértice por debajo de la cara y elevación máxima ≈ largo de barba corta (3–5 mm)
  const fp = face.geometry.attributes.position as THREE.BufferAttribute;
  const bp = beard!.geometry.attributes.position as THREE.BufferAttribute;
  let maxOff = 0;
  // Las capas se construyen copiando vértices: el más cercano de la cara está a la distancia del grosor
  const tmp = new THREE.Vector3();
  const fv = new THREE.Vector3();
  for (let i = 0; i < bp.count; i += 7) {
    tmp.fromBufferAttribute(bp, i);
    let best = Infinity;
    for (let j = 0; j < fp.count; j++) best = Math.min(best, fv.fromBufferAttribute(fp, j).distanceToSquared(tmp));
    maxOff = Math.max(maxOff, Math.sqrt(best));
  }
  assert.ok(maxOff > 0.002 && maxOff < 0.0065, `elevación máx ${(maxOff * 1000).toFixed(1)} mm`);
  // Bigote solo cubre menos que la barba corta; sin barba no hay capa
  const { beard: mustache } = beardOf('bigote');
  assert.ok(mustache && (mustache.geometry.index!.count < beard!.geometry.index!.count / 3));
  assert.equal(beardOf('ninguna').beard, null);
  // RGBA: el alfa del borde es 0 (empalme invisible con la piel)
  const col = beard!.geometry.attributes.color as THREE.BufferAttribute;
  assert.equal(col.itemSize, 4);
  let minA = 1;
  for (let i = 0; i < col.count; i++) minA = Math.min(minA, col.getW(i));
  assert.ok(minA < 0.05, `alfa mínimo ${minA.toFixed(2)}`);
});

test('barba: máscara anatómica (labios y frente sin vello; mentón, mandíbula y bigote con vello)', () => {
  const r = { rx: 0.08, ry: 0.115, rz: 0.1, mouthCenter: new THREE.Vector3(0, -0.06, 0.095), mouthHalfWidth: 0.024, lipThickness: 0.006 };
  const at = (style: HumanFacialHairStyleId, x: number, y: number, z: number) => beardCoverageAt(style, x, y, z, r);
  assert.equal(at('barba_corta', 0, -0.06, 0.1), 0, 'labios');
  assert.equal(at('barba_corta', 0.03, 0.05, 0.09), 0, 'frente/ojos');
  assert.ok(at('barba_corta', 0, -0.115, 0.07) > 0.9, 'mentón');
  assert.ok(at('barba_corta', 0.065, -0.09, 0.03) > 0.9, 'mandíbula');
  assert.ok(at('bigote', 0, -0.06 + 0.012, 0.1) > 0.9, 'bigote');
  assert.equal(at('bigote', 0, -0.115, 0.07), 0, 'el bigote no cubre el mentón');
});

test('cráneos: índice cefálico real (dolico < 75, meso 75–80, braqui 80–86) y occipucio medible', () => {
  const measure = (preset: string) => {
    const p = createDanielProfile();
    p.hair.style = 'calvo' as never;
    applyFaceFeaturePreset(p, 'craneo', preset);
    const rig = buildStylizedHumanRig(p, { lod: 2, castShadow: false });
    const pos = find(rig.root, 'HeadFaceMesh')!.geometry.attributes.position as THREE.BufferAttribute;
    let w = 0;
    let zmin = 1;
    let zmax = -1;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > 0.02) w = Math.max(w, Math.abs(pos.getX(i)) * 2);
      if (y < -0.005) continue;
      zmin = Math.min(zmin, pos.getZ(i));
      zmax = Math.max(zmax, pos.getZ(i));
    }
    return { index: (w / (zmax - zmin)) * 100, length: zmax - zmin };
  };
  const dol = measure('dolicocefalo');
  const meso = measure('mesocefalo');
  const braq = measure('braquicefalo');
  assert.ok(dol.index < 75, `dolicocéfalo ${dol.index.toFixed(1)}`);
  assert.ok(meso.index >= 75 && meso.index <= 80, `mesocéfalo ${meso.index.toFixed(1)}`);
  assert.ok(braq.index > 80 && braq.index <= 86, `braquicéfalo ${braq.index.toFixed(1)}`);
  const occ = measure('occipucio_prominente');
  const flat = measure('nuca_plana');
  assert.ok(occ.length - flat.length > 0.008, `occipucio vs nuca plana ${((occ.length - flat.length) * 1000).toFixed(1)} mm`);
});

test('brazos cruzados: los antebrazos se cruzan delante del pecho (cada muñeca pasa al lado contrario)', () => {
  const p = createDanielProfile();
  const rig = buildStylizedHumanRig(p, { lod: 2, castShadow: false });
  const J = rig.joints as Record<string, THREE.Object3D>;
  const pose = HUMAN_POSE_PRESETS.find((x) => x.id === 'brazos_cruzados')!;
  for (const [k, r] of Object.entries(pose.joints)) J[k]!.rotation.set(r[0], r[1], r[2]);
  rig.root.updateMatrixWorld(true);
  const loc = (k: string) => J.chest!.worldToLocal(J[k]!.getWorldPosition(new THREE.Vector3()));
  const wl = loc('wristL');
  const wr = loc('wristR');
  const el = loc('elbowL');
  assert.ok(wl.x < 0 && wr.x > 0, `muñecas cruzadas L ${wl.x.toFixed(3)} R ${wr.x.toFixed(3)}`);
  assert.ok(wl.z > 0.1 && wr.z > 0.1, 'delante del pecho');
  assert.ok(Math.abs(wl.y - el.y) < 0.15, 'antebrazo casi horizontal');
});
