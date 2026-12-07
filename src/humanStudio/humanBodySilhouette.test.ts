/**
 * HBD 4.1 r2 — siluetas reales: maniquí de forma (sin ropa ni detalles íntimos), unión tronco↔piernas sin costura,
 * caderas óseas fijas con la grasa y glúteo continuo tronco→muslo.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { applyOutfitPresetPreservingIdentity, computeStylizedHumanProportions, createHumanProfileFromBaseMesh, UNIVERSAL_OUTFIT_PRESETS } from './humanPresets';
import { applyHumanBodyType } from './humanBodyPresets';
import { buildStylizedHumanRig } from './StylizedHumanBuilder';
import type { HumanBaseMeshId } from './humanTypes';

const person = (base: HumanBaseMeshId, type?: string) => {
  let p = createHumanProfileFromBaseMesh(base, base);
  if (type) p = applyHumanBodyType(p, type);
  return applyOutfitPresetPreservingIdentity(p, UNIVERSAL_OUTFIT_PRESETS.find((o) => o.id === 'outfit-preset-base-anatomica')!);
};

const skinned = (o: THREE.Object3D) => {
  const out: THREE.SkinnedMesh[] = [];
  o.traverse((c) => {
    if ((c as THREE.SkinnedMesh).isSkinnedMesh) out.push(c as THREE.SkinnedMesh);
  });
  return out;
};

const posedWorld = (m: THREE.SkinnedMesh, i: number) => m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld);

test('maniquí: sin ropa en tronco/piernas, tronco de una pieza y piernas que nacen de su borde (también al moverse)', () => {
  const rig = buildStylizedHumanRig(person('mujer_adulta', 'mujer_gordita_con_curvas'), { lod: 1, castShadow: false, mannequin: true });
  const J = rig.joints;
  const skinHex = new THREE.Color(rig.profile.skin.skinColor).getHexString();
  // Ninguna malla de tela cuelga de pelvis/columna/caderas (sandalias aparte, bajo los tobillos)
  const underAnkle = (o: THREE.Object3D) => {
    for (let c: THREE.Object3D | null = o; c; c = c.parent) if (c === J.ankleL || c === J.ankleR) return true;
    return false;
  };
  for (const root of [J.pelvis]) {
    root.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh || underAnkle(m) || c === J.head || m.parent === J.head) return;
      // Ayudas de depuración (esqueleto) y mallas ocultas no cuentan
      for (let q: THREE.Object3D | null = m; q; q = q.parent) if (q === rig.skeletonOverlay || !q.visible) return;
      let p: THREE.Object3D | null = m;
      while (p && p !== J.shoulderL && p !== J.shoulderR && p !== J.neck) p = p.parent;
      if (p) return; // brazos, manos, cuello y cabeza fuera de esta comprobación
      const hex = (m.material as THREE.MeshStandardMaterial).color?.getHexString();
      assert.equal(hex, skinHex, `malla no-piel en el maniquí: ${m.name || m.parent?.name}`);
    });
  }
  // Tronco: una malla con piel (pelvis + columna); piernas con la pelvis en su esqueleto
  const torso = skinned(J.spine).find((m) => m.skeleton.bones.includes(J.pelvis as unknown as THREE.Bone) && !m.skeleton.bones.includes(J.hipL as unknown as THREE.Bone));
  assert.ok(torso, 'tronco de una pieza con piel');
  const legL = skinned(J.hipL).sort((a, b) => b.geometry.attributes.position!.count - a.geometry.attributes.position!.count)[0]!;
  // Borde inferior del tronco (primer anillo) ↔ fila 0 de la pierna: mismas posiciones, en reposo y con la cadera
  // flexionada (el borde está fijo a la pelvis en ambas mallas).
  const segs = 40; // bodyRadial LOD 1
  const gap = () => {
    rig.root.updateMatrixWorld(true);
    torso!.skeleton.update();
    legL.skeleton.update();
    let mx = 0;
    for (let k = 0; k <= segs / 2; k++) mx = Math.max(mx, posedWorld(torso!, k).distanceTo(posedWorld(legL, k)));
    return mx;
  };
  assert.ok(gap() < 0.001, `costura en reposo: ${(gap() * 1000).toFixed(2)} mm`);
  J.hipL.rotation.set(-0.7, 0, 0.15);
  assert.ok(gap() < 0.001, `costura con la cadera flexionada: ${(gap() * 1000).toFixed(2)} mm`);
  rig.dispose();
});

test('maniquí: los niños conservan siempre su ropa base', () => {
  const rig = buildStylizedHumanRig(person('nino'), { lod: 2, castShadow: false, mannequin: true });
  const skinHex = new THREE.Color(rig.profile.skin.skinColor).getHexString();
  let cloth = 0;
  rig.joints.spine.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh && (m.material as THREE.MeshStandardMaterial).color?.getHexString() !== skinHex) cloth++;
  });
  assert.ok(cloth > 0, 'el niño lleva su playera');
  rig.dispose();
});

test('caderas óseas: la grasa no separa las piernas (los muslos crecen hacia dentro y hacia fuera)', () => {
  const thin = computeStylizedHumanProportions(person('mujer_adulta', 'mujer_promedio'));
  const fat = computeStylizedHumanProportions(person('mujer_adulta', 'mujer_obesa'));
  assert.ok(Math.abs(fat.legColX - thin.legColX) < 0.004, `columna de la pierna ${thin.legColX.toFixed(3)} → ${fat.legColX.toFixed(3)}`);
  assert.ok(fat.thighR > thin.thighR * 1.2, 'el muslo engorda');
  // Con obesidad los muslos se tocan (radio ≥ distancia al plano medio)
  assert.ok(fat.thighR >= fat.legColX * 0.95, `muslos ${fat.thighR.toFixed(3)} vs columna ${fat.legColX.toFixed(3)}`);
});

test('glúteo continuo: su polo inferior está en el muslo (bajo la entrepierna), no cortado en ella', () => {
  const rig = buildStylizedHumanRig(person('mujer_adulta', 'mujer_curvy'), { lod: 1, castShadow: false });
  rig.root.updateMatrixWorld(true);
  const J = rig.joints;
  const pelvisH = Math.max(0.11, rig.proportions.torsoH * 0.28);
  const crotchW = J.pelvis.getWorldPosition(new THREE.Vector3()).y - pelvisH * 0.5;
  // Parte trasera de la pernera/muslo izquierdo justo bajo la entrepierna vs 8 cm más abajo: el glúteo la abomba
  const ray = new THREE.Raycaster();
  const meshes: THREE.Mesh[] = [];
  J.hipL.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) meshes.push(c as THREE.Mesh);
  });
  for (const m of meshes) if ((m as THREE.SkinnedMesh).isSkinnedMesh) (m as THREE.SkinnedMesh).skeleton.update();
  const backZ = (y: number) => {
    const x = J.hipL.getWorldPosition(new THREE.Vector3()).x;
    ray.set(new THREE.Vector3(x, y, -0.6), new THREE.Vector3(0, 0, 1));
    return ray.intersectObjects(meshes, false)[0]?.point.z ?? 0;
  };
  const nearFold = backZ(crotchW - 0.015);
  const below = backZ(crotchW - 0.09);
  assert.ok(nearFold < below - 0.012, `el polo inferior del glúteo sobresale en el muslo (${(nearFold * 100).toFixed(1)} vs ${(below * 100).toFixed(1)} cm)`);
  rig.dispose();
});
