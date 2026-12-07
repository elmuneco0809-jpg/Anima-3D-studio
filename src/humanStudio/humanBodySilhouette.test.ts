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
import { softDisplacementAt } from './humanTorsoAnatomy';
import { upperGarmentLayer } from './humanGarmentLayers';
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
      if (!m.isMesh || underAnkle(m) || c === J.head || m.parent === J.head || m.name.startsWith('Nipple')) return;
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

const nipples = (rig: { root: THREE.Object3D }) => {
  const out: THREE.Mesh[] = [];
  rig.root.traverse((c) => {
    if ((c as THREE.Mesh).isMesh && c.name.startsWith('Nipple')) out.push(c as THREE.Mesh);
  });
  return out;
};

test('pezones (r3): adultos con el pecho al aire sí; ropa, adolescentes y niños nunca', () => {
  for (const [base, type] of [['mujer_adulta', 'mujer_promedio'], ['hombre_adulto', 'hombre_promedio']] as const) {
    const rig = buildStylizedHumanRig(person(base, type), { lod: 1, castShadow: false, mannequin: true });
    const ns = nipples(rig);
    assert.equal(ns.length, 2, `${type}: dos pezones en el maniquí`);
    rig.root.updateMatrixWorld(true);
    for (const n of ns) {
      n.geometry.computeBoundingBox();
      const size = n.geometry.boundingBox!.getSize(new THREE.Vector3());
      const diam = Math.max(size.x, size.y);
      assert.ok(diam > 0.02 && diam < 0.065, `${type}: areola ${(diam * 100).toFixed(1)} cm`);
    }
    const c = ns.map((n) => {
      n.geometry.computeBoundingBox();
      return n.geometry.boundingBox!.getCenter(new THREE.Vector3()).applyMatrix4(n.matrixWorld);
    });
    const dist = c[0]!.distanceTo(c[1]!);
    assert.ok(dist > 0.15 && dist < 0.26, `${type}: distancia entre pezones ${(dist * 100).toFixed(1)} cm (real ≈ 19–21)`);
    rig.dispose();
  }
  // Hombre en ropa interior (torso descubierto): sí. Mujer vestida: no.
  const man = buildStylizedHumanRig(person('hombre_adulto'), { lod: 1, castShadow: false });
  assert.equal(nipples(man).length, 2, 'torso masculino descubierto');
  man.dispose();
  const woman = buildStylizedHumanRig(person('mujer_adulta'), { lod: 1, castShadow: false });
  assert.equal(nipples(woman).length, 0, 'mujer con top: sin pezones');
  woman.dispose();
  // Adolescentes y niños: el maniquí no aplica (conservan su ropa) y nunca hay pezones
  for (const base of ['adolescente_f', 'adolescente_m', 'nino', 'nina'] as const) {
    const rig = buildStylizedHumanRig(person(base), { lod: 1, castShadow: false, mannequin: true });
    assert.equal(nipples(rig).length, 0, `${base}: sin pezones`);
    const skinHex = new THREE.Color(rig.profile.skin.skinColor).getHexString();
    let cloth = 0;
    rig.joints.pelvis.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh && m.visible && (m.material as THREE.MeshStandardMaterial).color?.getHexString() !== skinHex) cloth++;
    });
    assert.ok(cloth > 0, `${base}: conserva su ropa con el maniquí pedido`);
    rig.dispose();
  }
});

test('busto (r3): dos pechos separados en la piel y en la camiseta (no una bola)', () => {
  const rig = buildStylizedHumanRig(person('mujer_adulta', 'mujer_curvy'), { lod: 2, castShadow: false });
  const A = rig.torsoAnatomy;
  const b = A.soft.bust!;
  const w = (x: number, soft: Parameters<typeof softDisplacementAt>[4]) => softDisplacementAt(A, x, b.cy, 1, soft).w[0];
  const skin = { bridge: 0, drape: 0, gluteBridge: 0.3 };
  const tee = upperGarmentLayer('camisa', 'mujer')!.soft;
  assert.ok(b.cx > 0.075, `columna del pezón a ${(b.cx * 100).toFixed(1)} cm del centro`);
  assert.ok(w(0, skin) < 0.15 * w(b.cx, skin), 'piel: escote entre los pechos');
  const mid = w(0, tee) / w(b.cx, tee);
  assert.ok(mid > 0.3 && mid < 0.85, `camiseta: la tela cruza con caída en el centro (${mid.toFixed(2)})`);
  assert.ok(w(0, tee) >= w(0, skin), 'la tela nunca entra bajo la piel');
  rig.dispose();
});

test('vientre (r3): el borde inferior sube hacia los costados (sonrisa), no una llanta horizontal', () => {
  const rig = buildStylizedHumanRig(person('hombre_adulto', 'hombre_obeso'), { lod: 2, castShadow: false });
  const A = rig.torsoAnatomy;
  const be = A.soft.belly!;
  const lowest = (ang: number) => {
    let yLow = be.cy;
    for (let y = be.cy; y > A.crotchY; y -= 0.002) {
      if (softDisplacementAt(A, Math.sin(ang), y, Math.cos(ang), { bridge: 0, drape: 0, gluteBridge: 0.3 }).w[1] > 0.05) yLow = y;
    }
    return yLow;
  };
  const center = lowest(0);
  const side = lowest(be.angW * 0.6);
  assert.ok(side > center + 0.015, `borde inferior: centro ${(center * 100).toFixed(1)} cm, costado ${(side * 100).toFixed(1)} cm`);
  rig.dispose();
});

test('vientre (r5): con obesidad la grasa llega a la pelvis (no «flota»): delantal sin pretina + almohadilla del pubis', () => {
  const rig = buildStylizedHumanRig(person('hombre_adulto', 'hombre_obeso'), { lod: 2, castShadow: false });
  const A = rig.torsoAnatomy;
  const be = A.soft.belly!;
  const pub = A.soft.pubic!;
  assert.ok(pub && A.amounts.pubic > 0.3, 'almohadilla suprapúbica presente en obesidad');
  const lowest = (waistband: boolean) => {
    let yLow = be.cy;
    for (let y = be.cy; y > A.crotchY; y -= 0.002) {
      if (softDisplacementAt(A, 0, y, 0.2, { bridge: 0, drape: 0, gluteBridge: 0.3, crease: 0.3, waistband }).w[1] > 0.05) yLow = y;
    }
    return yLow;
  };
  // Sin pretina (maniquí) el delantal baja ≥ 3 cm más que sobre la pretina
  const drop = lowest(true) - lowest(false);
  assert.ok(drop > 0.03, `el delantal baja ${(drop * 100).toFixed(1)} cm sin pretina`);
  // A la altura del pubis la piel sale ≥ 2 cm hacia delante (antes: bajo vientre plano)
  const dz = softDisplacementAt(A, 0, pub.cy, 0.15, { bridge: 0, drape: 0, gluteBridge: 0.3 }).d[2];
  assert.ok(dz > 0.02, `pubis +${(dz * 100).toFixed(1)} cm`);
  // Con pretina, la almohadilla termina bajo el pliegue (la panza sigue descansando sobre la pretina)
  assert.ok(pub.cy + pub.up <= be.creaseY);
  rig.dispose();
  // Cuerpo delgado: sin almohadilla
  const lean = buildStylizedHumanRig(person('hombre_adulto'), { lod: 2, castShadow: false });
  assert.equal(lean.torsoAnatomy.soft.pubic, null);
  lean.dispose();
});

test('entrepierna (r5): sin surco horizontal entre el muslo lleno y el borde inferior del tronco (maniquí obeso)', () => {
  const rig = buildStylizedHumanRig(person('hombre_adulto', 'hombre_obeso'), { lod: 1, castShadow: false, mannequin: true });
  rig.root.updateMatrixWorld(true);
  const pelvisH = Math.max(0.11, rig.proportions.torsoH * 0.28);
  const crotch = rig.joints.pelvis.getWorldPosition(new THREE.Vector3()).y - pelvisH * 0.5;
  const tris: number[] = [];
  for (const m of skinned(rig.root)) {
    m.skeleton.update();
    const idx = m.geometry.index!;
    for (let t = 0; t < idx.count; t++) {
      const v = posedWorld(m, idx.getX(t));
      tris.push(v.x, v.y, v.z);
    }
  }
  // z delantera máx. de la piel en la columna x = X a la altura y
  const zAt = (X: number, y: number) => {
    let best = -1;
    for (let t = 0; t < tris.length; t += 9) {
      const pts: [number, number][] = [];
      for (let e = 0; e < 3; e++) {
        const a = t + e * 3;
        const b = t + ((e + 1) % 3) * 3;
        if ((tris[a]! - X) * (tris[b]! - X) < 0) {
          const s = (X - tris[a]!) / (tris[b]! - tris[a]!);
          pts.push([tris[a + 1]! + s * (tris[b + 1]! - tris[a + 1]!), tris[a + 2]! + s * (tris[b + 2]! - tris[a + 2]!)]);
        }
      }
      if (pts.length !== 2) continue;
      const [p0, p1] = pts as [[number, number], [number, number]];
      if ((p0[0] - y) * (p1[0] - y) > 0 || p0[0] === p1[0]) continue;
      const z = p0[1] + ((y - p0[0]) / (p1[0] - p0[0])) * (p1[1] - p0[1]);
      if (z > best) best = z;
    }
    return best;
  };
  for (const X of [0.06, 0.1]) {
    const thigh = zAt(X, crotch - 0.06);
    for (const dy of [0, 0.01, 0.02]) {
      const z = zAt(X, crotch + dy);
      // Antes: 1.3–2.3 cm de surco justo sobre la entrepierna (línea horizontal de sombra)
      assert.ok(z > thigh - 0.011, `x=${X}: muslo ${(thigh * 100).toFixed(1)} → ${(z * 100).toFixed(1)} cm a +${dy * 100} cm`);
    }
  }
  rig.dispose();
});
