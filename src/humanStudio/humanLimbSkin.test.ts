/**
 * Piel continua de extremidades (cuerpo liso tipo animación 3D): brazos, piernas y dedos como una malla deformada
 * por los huesos, sin tapas ni esferas en las articulaciones.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { chainWeightsAt, type LimbSkinChain } from './humanLimbSkin';
import { applyOutfitPresetPreservingIdentity, createHumanProfileFromBaseMesh, UNIVERSAL_OUTFIT_PRESETS } from './humanPresets';
import { buildStylizedHumanRig } from './StylizedHumanBuilder';
import type { HumanBaseMeshId } from './humanTypes';

const person = (base: HumanBaseMeshId, outfit = 'base-anatomica') => {
  const p = createHumanProfileFromBaseMesh(base, base);
  p.identity.id = `skin-${base}-${outfit}`;
  return applyOutfitPresetPreservingIdentity(p, UNIVERSAL_OUTFIT_PRESETS.find((o) => o.id === `outfit-preset-${outfit}`)!);
};

const skinnedUnder = (o: THREE.Object3D) => {
  const out: THREE.SkinnedMesh[] = [];
  o.traverse((c) => {
    if ((c as THREE.SkinnedMesh).isSkinnedMesh) out.push(c as THREE.SkinnedMesh);
  });
  return out;
};

/** Malla con piel de mayor extensión bajo `o` cuyo esqueleto incluye `bone`. */
const skinFor = (o: THREE.Object3D, bone: THREE.Object3D) =>
  skinnedUnder(o)
    .filter((m) => m.skeleton?.bones.includes(bone as unknown as THREE.Bone))
    .sort((a, b) => b.geometry.attributes.position!.count - a.geometry.attributes.position!.count)[0]!;

test('pesos de cadena: suman 1, un hueso en el tramo, mezcla en la articulación y parte del padre arriba', () => {
  const o = () => new THREE.Object3D();
  const chain: LimbSkinChain = {
    root: o(),
    parent: { bone: o(), y: 0, blend: 0.04, max: 0.35 },
    joints: [
      { bone: o(), y: -0.3, blend: 0.04 },
      { bone: o(), y: -0.55, blend: 0.02 },
    ],
  };
  for (let y = 0.06; y > -0.62; y -= 0.005) {
    const ws = chainWeightsAt(chain, y);
    const sum = ws.reduce((a, [, w]) => a + w, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9, `suma ${sum} en y=${y}`);
    assert.ok(ws.length <= 2);
    for (const [, w] of ws) assert.ok(w >= 0 && w <= 1);
  }
  assert.deepEqual(chainWeightsAt(chain, -0.15), [[1, 1]], 'mitad del brazo: solo la raíz');
  assert.deepEqual(chainWeightsAt(chain, -0.42), [[2, 1]], 'mitad del antebrazo: solo el codo');
  const mid = chainWeightsAt(chain, -0.3);
  assert.ok(mid.some(([b, w]) => b === 1 && Math.abs(w - 0.5) < 1e-9) && mid.some(([b, w]) => b === 2 && Math.abs(w - 0.5) < 1e-9));
  const top = chainWeightsAt(chain, 0.06);
  const parentW = top.find(([b]) => b === 0)?.[1] ?? 0;
  assert.ok(Math.abs(parentW - 0.35) < 1e-9, `deltoides: ${parentW}`);
  assert.deepEqual(chainWeightsAt(chain, -0.6), [[3, 1]], 'palma: solo la muñeca');
});

test('brazos, piernas y dedos son piel continua (sin esferas de codo/rodilla) y el GLB exporta las pieles', async () => {
  const rig = buildStylizedHumanRig(person('mujer_adulta'), { lod: 1, castShadow: false });
  const J = rig.joints;
  for (const [limb, bones] of [
    ['brazo izq.', [J.shoulderL, J.elbowL, J.wristL]],
    ['brazo der.', [J.shoulderR, J.elbowR, J.wristR]],
    ['pierna izq.', [J.hipL, J.kneeL, J.ankleL]],
    ['pierna der.', [J.hipR, J.kneeR, J.ankleR]],
  ] as const) {
    const m = skinFor(bones[0], bones[1]);
    assert.ok(m, `${limb}: sin malla con piel`);
    for (const b of bones) assert.ok(m.skeleton.bones.includes(b as unknown as THREE.Bone), `${limb}: falta ${b.name}`);
    // Ninguna esfera (casquete de codo/rodilla, rótula) cuelga de codo o rodilla
    for (const c of bones[1].children) {
      const g = (c as THREE.Mesh).geometry;
      assert.ok(!(g instanceof THREE.SphereGeometry), `${limb}: esfera en ${bones[1].name}`);
    }
  }
  // Dedos: un tubo con piel por dedo (3 huesos)
  let fingers = 0;
  for (const m of skinnedUnder(J.wristL)) if (m.skeleton.bones.length === 3) fingers++;
  assert.equal(fingers, 5, 'cinco dedos con piel en la mano izquierda');

  // Exportación GLB/glTF: cada piel con sus articulaciones como nodos
  (globalThis as unknown as { FileReader: unknown }).FileReader ??= class {
    result: unknown = null;
    onloadend: (() => void) | null = null;
    onload: (() => void) | null = null;
    readAsArrayBuffer(b: Blob) {
      void b.arrayBuffer().then((r) => {
        this.result = r;
        this.onload?.();
        this.onloadend?.();
      });
    }
    readAsDataURL(b: Blob) {
      void b.arrayBuffer().then((r) => {
        this.result = `data:application/octet-stream;base64,${Buffer.from(r).toString('base64')}`;
        this.onload?.();
        this.onloadend?.();
      });
    }
  };
  const warn = console.warn;
  console.warn = () => {};
  try {
    const gltf = (await new GLTFExporter().parseAsync(rig.root, { binary: false })) as { skins?: { joints: (number | undefined)[] }[] };
    const nSkinned = skinnedUnder(rig.root).length;
    assert.equal(gltf.skins?.length, nSkinned);
    for (const s of gltf.skins ?? []) assert.ok(s.joints.every((j) => typeof j === 'number'));
  } finally {
    console.warn = warn;
  }
  rig.dispose();
});

test('al doblar codo y rodilla la piel no se rasga y la palma sigue a la muñeca', () => {
  const rig = buildStylizedHumanRig(person('hombre_adulto'), { lod: 1, castShadow: false });
  const J = rig.joints;
  const arm = skinFor(J.shoulderL, J.elbowL);
  const leg = skinFor(J.hipL, J.kneeL);
  const posed = (m: THREE.SkinnedMesh) => {
    rig.root.updateMatrixWorld(true);
    m.skeleton.update();
    const pos = m.geometry.attributes.position!;
    const out: THREE.Vector3[] = [];
    for (let i = 0; i < pos.count; i++) out.push(m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld));
    return out;
  };
  const maxEdge = (m: THREE.SkinnedMesh, p: THREE.Vector3[]) => {
    const idx = m.geometry.index!;
    let e = 0;
    for (let t = 0; t < idx.count; t += 3) {
      const a = idx.getX(t);
      const b = idx.getX(t + 1);
      const c = idx.getX(t + 2);
      e = Math.max(e, p[a]!.distanceTo(p[b]!), p[b]!.distanceTo(p[c]!), p[c]!.distanceTo(p[a]!));
    }
    return e;
  };
  // Pose recta → doblada
  J.elbowL.rotation.set(0, 0, 0);
  J.kneeL.rotation.set(0, 0, 0);
  J.wristL.rotation.set(0, 0, 0);
  const armRest = maxEdge(arm, posed(arm));
  const legRest = maxEdge(leg, posed(leg));
  J.elbowL.rotation.set(-1.6, 0, 0);
  J.kneeL.rotation.set(1.5, 0, 0);
  const armBent = maxEdge(arm, posed(arm));
  const legBent = maxEdge(leg, posed(leg));
  assert.ok(armBent < armRest * 1.8, `brazo: arista ${armBent.toFixed(4)} vs ${armRest.toFixed(4)}`);
  assert.ok(legBent < legRest * 1.8, `pierna: arista ${legBent.toFixed(4)} vs ${legRest.toFixed(4)}`);

  // La palma (parte baja de la piel del brazo) gira con la muñeca: el vértice más bajo conserva su distancia a la
  // muñeca (peso ≈ 1 en la muñeca) y se desplaza al flexionarla.
  J.elbowL.rotation.set(0, 0, 0);
  const wristW = () => J.wristL.getWorldPosition(new THREE.Vector3());
  const rest = posed(arm);
  let iLow = 0;
  for (let i = 1; i < rest.length; i++) if (rest[i]!.y < rest[iLow]!.y) iLow = i;
  const d0 = rest[iLow]!.distanceTo(wristW());
  assert.ok(d0 > 0.06, `la palma entra en la piel del brazo (${d0.toFixed(3)} m bajo la muñeca)`);
  J.wristL.rotation.set(0.9, 0, 0);
  const flexed = posed(arm)[iLow]!;
  assert.ok(Math.abs(flexed.distanceTo(wristW()) - d0) < 0.01, 'la palma gira alrededor de la muñeca');
  assert.ok(flexed.distanceTo(rest[iLow]!) > 0.04, `la palma se mueve con la muñeca (${flexed.distanceTo(rest[iLow]!).toFixed(3)} m)`);
  rig.dispose();
});
