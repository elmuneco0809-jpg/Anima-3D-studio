/**
 * HBD 4.1 r6 — pliegues abdominales según la postura (atributo `softFold` × `uSpineFlex` en la GPU).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { applyOutfitPresetPreservingIdentity, createHumanProfileFromBaseMesh, UNIVERSAL_OUTFIT_PRESETS } from './humanPresets';
import { enableBodyComposition } from './humanBodyShape';
import { buildStylizedHumanRig } from './StylizedHumanBuilder';

const anatomica = UNIVERSAL_OUTFIT_PRESETS.find((o) => o.id === 'outfit-preset-base-anatomica')!;

/** Máximo pliegue (hundimiento radial delante) y desplazamiento fuera de la ventana abdominal. */
function foldStats(weightKg: number, fat: number) {
  let p = createHumanProfileFromBaseMesh('hombre_adulto', 'hombre_adulto');
  p.body.heightMeters = 1.8;
  p.body.shape = { ...enableBodyComposition(p), weightKg, bodyFatPercent: fat };
  p = applyOutfitPresetPreservingIdentity(p, anatomica);
  const rig = buildStylizedHumanRig(p, { lod: 1, castShadow: false, mannequin: true });
  rig.root.updateMatrixWorld(true);
  const hip = new THREE.Vector3();
  const chest = new THREE.Vector3();
  rig.joints.hipL.getWorldPosition(hip);
  rig.joints.chest.getWorldPosition(chest);
  let meshes = 0;
  let maxMag = 0;
  let outside = 0;
  rig.root.traverse((o) => {
    const m = o as THREE.Mesh;
    const fold = m.isMesh ? (m.geometry.attributes.softFold as THREE.BufferAttribute | undefined) : undefined;
    if (!fold) return;
    meshes++;
    const pos = m.geometry.attributes.position!;
    const w = new THREE.Vector3();
    for (let i = 0; i < fold.count; i++) {
      const mag = Math.hypot(fold.getX(i), fold.getY(i), fold.getZ(i));
      maxMag = Math.max(maxMag, mag);
      w.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      // Muslos y pecho no se pliegan con la flexión de columna
      if (w.y < hip.y - 0.05 || w.y > chest.y + 0.08) outside = Math.max(outside, mag);
    }
  });
  rig.dispose();
  return { meshes, maxMag, outside };
}

test('HBD 4.1 r6 pliegues por postura: más grasa → pliegue más hondo, solo en el abdomen', () => {
  const heavy = foldStats(120, 40);
  const lean = foldStats(78, 12);
  assert.ok(heavy.meshes > 0, 'la piel del tronco lleva softFold');
  assert.ok(heavy.maxMag > 0.012 && heavy.maxMag < 0.08, `pliegue con grasa ${heavy.maxMag.toFixed(4)}`);
  assert.ok(lean.maxMag < heavy.maxMag * 0.6, `delgado ${lean.maxMag.toFixed(4)} < obeso ${heavy.maxMag.toFixed(4)}`);
  assert.ok(heavy.outside < 1e-3, `fuera del abdomen no hay pliegue (${heavy.outside.toFixed(4)})`);
});
