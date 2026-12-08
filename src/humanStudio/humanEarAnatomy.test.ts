/**
 * Orejas con medidas reales y pegadas a la piel esculpida de la cabeza (dic-08).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { computeStylizedHumanProportions, createHumanProfileFromBaseMesh } from './humanPresets';
import { buildStylizedHumanRig } from './StylizedHumanBuilder';
import { createHeadSideSurface, earProportions } from './humanEarAnatomy';
import type { HumanBaseMeshId } from './humanTypes';

test('proporciones reales de la oreja por edad', () => {
  const adult = earProportions(0, 0);
  const kid = earProportions(1, 0);
  const old = earProportions(0, 1);
  assert.ok(Math.abs(adult.lengthToHeadH - 0.285) < 0.005);
  assert.ok(Math.abs(kid.lengthToHeadH - 0.285) < 0.01, 'niños: oreja proporcionalmente igual de grande');
  assert.ok(old.lengthToHeadH > 0.32, 'la oreja crece con la edad');
  assert.ok(old.widthToLength < adult.widthToLength && kid.widthToLength > adult.widthToLength);
});

test('la oreja mide lo real respecto a la cabeza y está pegada a la piel', () => {
  for (const base of ['nino', 'mujer_adulta', 'hombre_adulto', 'adulto_mayor_m'] as HumanBaseMeshId[]) {
    const p = createHumanProfileFromBaseMesh(base, 'calvo' as never);
    const headH = computeStylizedHumanProportions(p).headH;
    const rig = buildStylizedHumanRig(p, { lod: 1, castShadow: false });
    rig.root.updateMatrixWorld(true);
    const headMesh = rig.root.getObjectByName('HeadFaceMesh') as THREE.Mesh;
    const ear = headMesh.parent!.children.find((c) => c !== headMesh && (c as THREE.Mesh).isMesh && c.position.x > 0.03 && Math.abs(c.position.y) < 0.1) as THREE.Mesh;
    assert.ok(ear, `${base}: oreja derecha`);
    ear.updateMatrix();
    const pos = ear.geometry.attributes.position;
    const v = new THREE.Vector3();
    let yMin = Infinity;
    let yMax = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(ear.matrix);
      yMin = Math.min(yMin, v.y);
      yMax = Math.max(yMax, v.y);
    }
    const ratio = (yMax - yMin) / headH;
    assert.ok(ratio > 0.25 && ratio < 0.36, `${base}: largo/altura de cabeza ${ratio.toFixed(3)}`);
    // borde superior a la altura de la ceja (adulto: ojos a media altura, y=0; niño: ojos más bajos)
    assert.ok(yMax > -0.02 * headH && yMax < 0.12 * headH, `${base}: borde superior ${(yMax / headH).toFixed(3)}`);
    // pegada: nada flota (cara interna a ≤ 3 mm de la piel delante) y nada se hunde más de 3 mm
    const surf = createHeadSideSurface(headMesh.geometry, 1, { yMin: yMin - 0.01, yMax: yMax + 0.01, zMin: -0.12, zMax: 0.08 });
    let sink = 0;
    let out = 0;
    let frontMin = Infinity;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(ear.matrix);
      const sx = surf(v.y, v.z);
      if (sx === null) continue;
      const d = v.x - sx;
      sink = Math.max(sink, -d);
      out = Math.max(out, d);
      if (v.z > ear.position.z && Math.abs(v.y - ear.position.y) < (yMax - yMin) * 0.25) frontMin = Math.min(frontMin, d);
    }
    assert.ok(sink < 0.003, `${base}: hundida ${sink.toFixed(4)}`);
    assert.ok(frontMin < 0.003, `${base}: la raíz toca la piel (${frontMin.toFixed(4)})`);
    assert.ok(out > 0.012 && out < 0.035, `${base}: proyección ${out.toFixed(4)}`);
    rig.dispose();
  }
});
