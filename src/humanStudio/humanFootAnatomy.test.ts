/**
 * HBD 4.1 r6 — pie descalzo (continuación de la piel de la pierna) y pulgar de la mano.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { applyOutfitPresetPreservingIdentity, createHumanProfileFromBaseMesh, UNIVERSAL_OUTFIT_PRESETS } from './humanPresets';
import { buildStylizedHumanRig } from './StylizedHumanBuilder';
import { bareFootSockRings } from './humanFootAnatomy';
import { createHandChains } from './humanHandBuilder';
import type { HumanBaseMeshId, HumanLodLevel } from './humanTypes';

const anatomica = UNIVERSAL_OUTFIT_PRESETS.find((o) => o.id === 'outfit-preset-base-anatomica')!;

/** Vértices de piel del pie izquierdo (bajo el tobillo) en mundo, pose de enlace. */
function leftFootSkin(base: HumanBaseMeshId, opts: { mannequin?: boolean; lod?: HumanLodLevel; descalzo?: boolean }) {
  let p = createHumanProfileFromBaseMesh(base, base);
  if (opts.mannequin) p = applyOutfitPresetPreservingIdentity(p, anatomica);
  if (opts.descalzo) p = { ...p, outfits: p.outfits.map((o) => (o.id === p.activeOutfitId ? { ...o, footwearStyle: 'descalzo' as const } : o)) };
  const rig = buildStylizedHumanRig(p, { lod: opts.lod ?? 1, castShadow: false, mannequin: !!opts.mannequin });
  rig.root.updateMatrixWorld(true);
  const ankle = new THREE.Vector3();
  rig.joints.ankleL.getWorldPosition(ankle);
  const pts: THREE.Vector3[] = [];
  let toes = 0;
  rig.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (m.name === 'BareToes') toes++;
    const sk = (m as THREE.SkinnedMesh).isSkinnedMesh ? (m as THREE.SkinnedMesh) : null;
    if (!sk) return;
    sk.skeleton.update();
    const pos = m.geometry.attributes.position!;
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3();
      sk.getVertexPosition(i, v);
      v.applyMatrix4(m.matrixWorld);
      if (v.y < ankle.y && Math.hypot(v.x - ankle.x, v.z - ankle.z) < 0.25) pts.push(v);
    }
  });
  const shoes = rig.root.getObjectByName('Footwear')?.children.filter((c) => c.name !== 'BareToes').length ?? 0;
  rig.dispose();
  return { pts, ankle, toes, shoes };
}

test('HBD 4.1 r6 pie descalzo', async (t) => {
  await t.test('los anillos del pie bajan del tobillo a la planta, de abajo arriba', () => {
    const rings = bareFootSockRings({ footLength: 0.27, footWidth: 0.12, footHeight: 0.07, side: 1, lod: 1, ankle: { rx: 0.038, rz: 0.037 } });
    assert.ok(Math.abs(rings[0]!.y + 0.07) < 1e-9, 'el primero está en la planta');
    for (let i = 1; i < rings.length; i++) assert.ok(rings[i]!.y > rings[i - 1]!.y, 'orden ascendente');
    assert.ok(rings[rings.length - 1]!.y < 0, 'no incluye el tobillo');
    // el talón queda detrás del tobillo y el empeine delante
    const low = rings[2]!;
    assert.ok((low.offsetZ ?? 0) - low.rz < -0.06 && (low.offsetZ ?? 0) + low.rz > 0.12);
  });

  await t.test('maniquí: el pie es la misma piel de la pierna, apoya en el suelo, con dedos (sin dedos en LOD 2)', () => {
    for (const lod of [0, 1, 2] as HumanLodLevel[]) {
      const f = leftFootSkin('hombre_adulto', { mannequin: true, lod });
      assert.ok(f.pts.length > 50, `LOD ${lod}: vértices de pie en la piel de la pierna`);
      const minY = Math.min(...f.pts.map((v) => v.y));
      assert.ok(Math.abs(minY) < 0.006, `LOD ${lod}: la planta toca el suelo (${minY.toFixed(4)})`);
      const zs = f.pts.map((v) => v.z - f.ankle.z);
      assert.ok(Math.min(...zs) < -0.05, `LOD ${lod}: talón detrás del tobillo`);
      assert.ok(Math.max(...zs) > 0.11, `LOD ${lod}: empeine hacia delante`);
      assert.equal(f.toes, lod < 2 ? 2 : 0, `LOD ${lod}: dedos`);
      assert.equal(f.shoes, 0, `LOD ${lod}: sin zapato`);
      assert.ok(f.pts.every((v) => Number.isFinite(v.x + v.y + v.z)));
    }
  });

  await t.test('«descalzo» con ropa: la piel baja desde el pantalón hasta el pie (también en niños)', () => {
    for (const base of ['mujer_adulta', 'nino'] as HumanBaseMeshId[]) {
      const f = leftFootSkin(base, { descalzo: true });
      assert.ok(f.pts.length > 50, `${base}: pie de piel`);
      assert.ok(Math.abs(Math.min(...f.pts.map((v) => v.y))) < 0.006, `${base}: apoya en el suelo`);
      assert.equal(f.toes, 2, `${base}: dedos`);
      assert.equal(f.shoes, 0, `${base}: sin zapato`);
    }
  });
});

test('HBD 4.1 r6 pulgar de la mano: el pulgar libre no es tan largo como un dedo', () => {
  const ch = createHandChains(1, 1);
  const thumbTip = ch.thumb.base.clone().add(new THREE.Vector3(0, -(ch.thumb.lengths[0] + ch.thumb.lengths[1] + ch.thumb.lengths[2]), 0).applyQuaternion(ch.thumb.basis));
  const indexKnuckleY = ch.index.base.y;
  // En reposo la punta del pulgar llega como mucho un poco por debajo del nudillo del índice (no a la punta del índice)
  const indexTipY = indexKnuckleY - (ch.index.lengths[0] + ch.index.lengths[1] + ch.index.lengths[2]);
  assert.ok(thumbTip.y > indexTipY + 0.04, `punta del pulgar ${thumbTip.y.toFixed(3)} vs punta del índice ${indexTipY.toFixed(3)}`);
  // y nace dentro de la palma (cerca de la muñeca), no fuera de ella
  assert.ok(Math.abs(ch.thumb.base.x) < 0.006 && ch.thumb.base.z < 0.02);
  // el metacarpiano + falanges visibles: falanges ≤ 5.5 cm (antes 5.6 y el metacarpiano se veía entero)
  assert.ok(ch.thumb.lengths[1] + ch.thumb.lengths[2] <= 0.0515);
});
