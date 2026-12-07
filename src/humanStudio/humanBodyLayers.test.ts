/**
 * HP2.3 #33 — Cuerpo base en ropa interior, prendas generadas desde el cuerpo y física de tejido blando.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildStylizedHumanRig } from './StylizedHumanBuilder';
import {
  applyOutfitPresetPreservingIdentity,
  computeStylizedHumanProportions,
  createHumanProfileFromBaseMesh,
  UNIVERSAL_OUTFIT_PRESETS,
} from './humanPresets';
import { applyBodyShapePreset, resolveBodyShape } from './humanBodyShape';
import { buildTorsoAnatomy, dressRings, overlapRings, softDisplacementAt } from './humanTorsoAnatomy';
import { lowerGarmentLayer, upperGarmentLayer } from './humanGarmentLayers';
import { SoftSpring3, softTissueParams } from './humanSoftTissue';
import { computeWardrobeBodyMask } from './humanIK';
import type { HumanBaseMeshId, HumanCharacterProfile } from './humanTypes';
import type { PhysicalActorFrame } from './humanAnimationEngine';

const preset = (id: string) => UNIVERSAL_OUTFIT_PRESETS.find((o) => o.id === `outfit-preset-${id}`)!;
const person = (base: HumanBaseMeshId, shape?: string, outfit = 'base-anatomica', id?: string): HumanCharacterProfile => {
  let p = createHumanProfileFromBaseMesh(base, base);
  // id fijo: la fase de la pose de reposo depende del id (antes era aleatorio → prueba inestable)
  p.identity.id = id ?? `qa-${base}-${shape ?? 'natural'}`;
  p = applyOutfitPresetPreservingIdentity(p, preset(outfit));
  if (shape) p.body.shape = applyBodyShapePreset(p, shape);
  return p;
};
const anatomyOf = (p: HumanCharacterProfile) => {
  const props = computeStylizedHumanProportions(p);
  return buildTorsoAnatomy({
    props,
    shape: resolveBodyShape(p),
    feminine: props.genderHint === 'feminine',
    childness: 0,
    seniority: 0,
    tone: 0.8,
    pelvisH: Math.max(0.11, props.torsoH * 0.28),
  });
};

describe('HP2.3 cuerpo base + capas de ropa', () => {
  it('ropa interior obligatoria por edad/género (nunca desnudo)', () => {
    const body = (base: HumanBaseMeshId) => ({ complexion: 'promedio' as const, chestWidth: 1, waistWidth: 1, baseMesh: base });
    const outfit = { topStyle: 'ropa_interior' as const, bottomStyle: 'ropa_interior' as const, topFit: 1 };
    const w = computeWardrobeBodyMask(outfit, body('mujer_adulta'));
    assert.equal(w.underwearKind, 'mujer');
    assert.ok(w.straps && w.torsoBareBelow > 0 && w.necklineBareAbove < 1, 'top con tirantes');
    assert.ok(w.thighCover > 0, 'short/calzón');
    const m = computeWardrobeBodyMask(outfit, body('hombre_adulto'));
    assert.equal(m.underwearKind, 'hombre');
    assert.ok(m.bareTorso && m.thighCover > 0, 'bóxer, torso al aire');
    const k = computeWardrobeBodyMask(outfit, body('nina'));
    assert.equal(k.underwearKind, 'nino');
    assert.ok(!k.bareTorso && k.sleeveMode === 'short' && k.torsoBareBelow === 0, 'playera');
    assert.ok(k.thighCover >= 0.4, 'short');
    // En los modelos: la cadera siempre lleva prenda (no piel) y la mujer lleva top sobre el busto
    for (const [base, needsTop] of [['mujer_adulta', true], ['hombre_adulto', false], ['nina', true]] as const) {
      const rig = buildStylizedHumanRig(person(base), { lod: 2, castShadow: false });
      const skinHex = new THREE.Color(rig.profile.skin.skinColor).getHexString();
      const pelvisMeshes = rig.joints.pelvis.children.filter((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh[];
      assert.ok(pelvisMeshes.length > 0 && pelvisMeshes.every((m) => (m.material as THREE.MeshStandardMaterial).color.getHexString() !== skinHex), `${base}: cadera cubierta`);
      const torsoFabric = rig.joints.spine.children.some(
        (c) => (c as THREE.Mesh).isMesh && ((c as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHexString() !== skinHex
      );
      assert.equal(torsoFabric, needsTop, `${base}: prenda superior`);
      rig.dispose();
    }
  });

  it('la forma del cuerpo cambia la anatomía: busto, vientre y glúteos', () => {
    const slim = anatomyOf(person('mujer_adulta', 'delgado'));
    const curvy = anatomyOf(person('mujer_adulta', 'curvilineo'));
    const big = anatomyOf(person('mujer_adulta', 'busto_grande'));
    const obese = anatomyOf(person('hombre_adulto', 'obesidad'));
    const lean = anatomyOf(person('hombre_adulto', 'atletico'));
    assert.ok(big.soft.bust!.depth > slim.soft.bust!.depth * 1.5, 'busto grande');
    assert.ok(curvy.soft.glute!.depth > slim.soft.glute!.depth * 1.5, 'glúteos curvilíneos');
    assert.ok(obese.soft.belly && obese.amounts.belly > 0.5, 'vientre con obesidad');
    assert.equal(lean.soft.bust, null, 'hombre atlético: sin busto');
    assert.equal(lean.soft.belly, null, 'hombre atlético: sin vientre');
    assert.ok(obese.soft.bust && obese.soft.bust.minBridge > 0, 'pecho por grasa sin escote');
  });

  it('capas: la prenda siempre queda por fuera de la piel (busto con sujeción incluido)', () => {
    const anat = anatomyOf(person('mujer_adulta', 'busto_grande'));
    for (const top of ['ropa_interior', 'top_deportivo', 'tirantes', 'playera', 'sudadera'] as const) {
      const L = upperGarmentLayer(top, 'mujer')!;
      const cloth = dressRings(anat.rings, L.ease, { smooth: L.smooth, loose: L.loose });
      for (let i = 0; i < anat.rings.length; i += 3) {
        const b = anat.rings[i]!;
        const c = cloth[i]!;
        assert.ok(c.rx >= b.rx && c.rz >= b.rz, `${top}: anillo ${i}`);
        // Delante, en el centro del busto, con la sujeción de la prenda: la tela por fuera de la piel recogida igual
        const x = anat.soft.bust!.cx;
        const skin = softDisplacementAt(anat, x, b.y, b.rz, { bridge: 0, drape: 0, gluteBridge: 0.3, support: L.soft.support });
        const tela = softDisplacementAt(anat, x, b.y, c.rz, L.soft);
        assert.ok(c.rz + tela.d[2] >= b.rz + skin.d[2] - 1e-6, `${top}: busto y=${b.y.toFixed(3)}`);
      }
    }
    // Orden de capas en la cadera: ropa interior < pantalón < cinturón
    assert.ok(lowerGarmentLayer('ropa_interior', 'mujer').ease < lowerGarmentLayer('jeans', 'mujer').ease);
    // Traslape de cintura: lo metido se estrecha, lo suelto se ensancha
    const tucked = overlapRings(anat.rings, anat.pelvisTopY, 0.02, -0.08);
    const loose = overlapRings(anat.rings, anat.pelvisTopY, 0.03, 0.05);
    const i0 = 2;
    assert.ok(tucked[i0]!.rx < anat.rings[i0]!.rx && loose[i0]!.rx > anat.rings[i0]!.rx);
    assert.equal(tucked[anat.rings.length - 1]!.rx, anat.rings[anat.rings.length - 1]!.rx, 'el pecho no cambia');
  });

  it('la piel no atraviesa la ropa interior en la cadera (cuerpos variados, varias fases de pose)', () => {
    const v = new THREE.Vector3();
    const cases = [['mujer_adulta', 'gluteos_atleticos'], ['hombre_adulto', 'obesidad'], ['mujer_adulta', 'curvilineo']] as const;
    for (const [base, shape] of cases) for (const id of ['a', 'c', 'e', 'k']) {
      const rig = buildStylizedHumanRig(person(base, shape, 'base-anatomica', id), { lod: 1, castShadow: false });
      rig.root.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(rig.joints.pelvis.matrixWorld).invert();
      const skinHex = new THREE.Color(rig.profile.skin.skinColor).getHexString();
      const skin = new Map<string, number>();
      const cloth = new Map<string, number>();
      // Altura del borde superior de la tela por columna angular: la piel POR ENCIMA del borde (la panza que cae
      // sobre la pretina) no es intrusión aunque comparta la franja de 6 mm (HBD 4.1: falso positivo en obesidad).
      const clothTop = new Map<number, number>();
      const skinPts: [string, number, number, number][] = [];
      for (const parent of [rig.joints.pelvis, rig.joints.spine]) {
        for (const c of parent.children) {
          const m = c as THREE.Mesh;
          if (!m.isMesh) continue;
          const isSkin = (m.material as THREE.MeshStandardMaterial).color.getHexString() === skinHex;
          const pos = m.geometry.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
            if (v.y < -0.1 || v.y > 0.12) continue;
            // Centros de tapa (r ≈ 0) no son superficie: sin esto un tramo con solo el centro daba falsos cruces
            if (Math.hypot(v.x, v.z) < 0.03) continue;
            const col = Math.round(Math.atan2(v.x, v.z) / 0.1);
            const key = `${col}|${Math.round(v.y / 0.006)}`;
            const r = Math.hypot(v.x, v.z);
            if (isSkin) skinPts.push([key, col, v.y, r]);
            else {
              cloth.set(key, Math.max(cloth.get(key) ?? 0, r));
              clothTop.set(col, Math.max(clothTop.get(col) ?? -Infinity, v.y));
            }
          }
        }
      }
      for (const [key, col, y, r] of skinPts) {
        if (y > (clothTop.get(col) ?? Infinity) + 0.0005) continue;
        skin.set(key, Math.max(skin.get(key) ?? 0, r));
      }
      let compared = 0;
      let pokes = 0;
      for (const [k, r] of skin) {
        const rc = cloth.get(k);
        if (rc === undefined) continue;
        compared++;
        if (r > rc + 0.0008) pokes++;
      }
      assert.ok(compared > 30, `${base}:${shape}:${id} comparados ${compared}`);
      assert.equal(pokes, 0, `${base}:${shape}:${id}: la piel asoma en ${pokes} zonas`);
      rig.dispose();
    }
  });
});

describe('HP2.3 física de tejido blando', () => {
  it('oscilador: equilibrio −g·a/ω², tope de amplitud y reposo', () => {
    const p = { freqHz: 3, damping: 0.3, gain: 1, maxAmp: 0.05 };
    const s = new SoftSpring3(p);
    const a = new THREE.Vector3(0, 2, 0);
    for (let i = 0; i < 300; i++) s.step(a, 1 / 60);
    const w = 2 * Math.PI * 3;
    assert.ok(Math.abs(s.x.y - -2 / (w * w)) < 1e-4, `equilibrio ${s.x.y}`);
    const big = new SoftSpring3({ ...p, maxAmp: 0.01 });
    for (let i = 0; i < 60; i++) big.step(new THREE.Vector3(0, -80, 0), 1 / 60);
    assert.ok(big.x.length() <= 0.01 + 1e-9, 'tope');
    for (let i = 0; i < 600; i++) s.step(new THREE.Vector3(), 1 / 60);
    assert.ok(s.x.length() < 1e-4, 'vuelve al reposo');
  });

  it('parámetros: la sujeción sube la frecuencia y baja la amplitud; sin física → nada', () => {
    const shape = resolveBodyShape(person('mujer_adulta', 'busto_grande'));
    const amounts = { bust: 0.9, belly: 0, glute: 0.5 };
    const free = softTissueParams(shape, amounts, 0.1).bust!;
    const sport = softTissueParams(shape, amounts, 0.85).bust!;
    assert.ok(sport.freqHz > free.freqHz && sport.maxAmp < free.maxAmp && sport.gain < free.gain);
    const off = softTissueParams({ ...shape, softPhysics: false }, amounts, 0);
    assert.equal(off.bust ?? off.belly ?? off.glute, null);
  });

  it('al trotar el busto rebota (acotado) y se calma al detenerse; un salto de tiempo reinicia', () => {
    const run = (outfit: string) => {
      const rig = buildStylizedHumanRig(person('mujer_adulta', 'busto_grande', outfit), { lod: 2, castShadow: false });
      assert.ok(rig.softTissue, 'física creada');
      const frame = (speed: number): PhysicalActorFrame => ({
        rootPos: [0, 0, 0],
        rootRotY: 0,
        pelvisPos: [0, rig.proportions.hipY, 0],
        jointOverrides: {},
        leftArmIK: null,
        rightArmIK: null,
        leftHandPose: 'relajada',
        rightHandPose: 'relajada',
        expression: 'neutral',
        expressionWeight: 0,
        ...(speed > 0 ? { locomotionOverride: 'trotar' as const, locomotionSpeed: speed } : {}),
      });
      let peak = 0;
      for (let i = 0; i <= 90; i++) {
        const t = i / 30;
        rig.applyPhysicalActorFrame(frame(3.2), t, 0);
        rig.root.updateMatrixWorld(true);
        rig.softTissue!.update(t);
        peak = Math.max(peak, rig.softTissue!.uniforms.uSoftBust.value.length());
      }
      for (let i = 91; i <= 240; i++) {
        const t = i / 30;
        rig.applyPhysicalActorFrame(frame(0), t, 0);
        rig.root.updateMatrixWorld(true);
        rig.softTissue!.update(t);
      }
      const rest = rig.softTissue!.uniforms.uSoftBust.value.length();
      rig.softTissue!.update(100);
      const afterJump = rig.softTissue!.uniforms.uSoftBust.value.length();
      const maxAmp = rig.softTissue!.params.bust!.maxAmp;
      rig.dispose();
      return { peak, rest, afterJump, maxAmp };
    };
    const base = run('base-anatomica');
    assert.ok(base.peak > 0.002, `rebote ${(base.peak * 1000).toFixed(1)} mm`);
    assert.ok(base.peak <= base.maxAmp + 1e-9, 'acotado');
    assert.ok(base.rest < base.peak * 0.35, `se calma: ${(base.rest * 1000).toFixed(2)} mm`);
    assert.equal(base.afterJump, 0, 'reinicio tras salto');
    const sport = run('gimnasio');
    assert.ok(sport.peak < base.peak, `top deportivo sujeta: ${(sport.peak * 1000).toFixed(1)} < ${(base.peak * 1000).toFixed(1)} mm`);
  });
});
