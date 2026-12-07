/**
 * HP2.3 #34 — Peso + % de grasa (composición corporal) en la fábrica de humanos.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  composeBody,
  compositionForShapeTarget,
  compositionReference,
  ratioFromShapeFat,
  shapeFatFromRatio,
  siriDensityKgL,
} from './humanBodyComposition';
import { computeStylizedHumanProportions, createHumanProfileFromBaseMesh, solveBodyCompositionCalibration } from './humanPresets';
import { applyBodyShapePreset, BODY_SHAPE_PRESETS, enableBodyComposition, resolveBodyShape } from './humanBodyShape';
import { buildTorsoAnatomy, softDisplacementAt } from './humanTorsoAnatomy';
import type { HumanBaseMeshId, HumanCharacterProfile } from './humanTypes';

const man = { heightM: 1.8, feminine: false, childness: 0, seniority: 0 };
const withWeight = (base: HumanBaseMeshId, heightM: number, weightKg: number, bodyFatPercent?: number): HumanCharacterProfile => {
  const p = createHumanProfileFromBaseMesh(base, base);
  p.identity.id = `qa-comp-${base}`;
  p.body.heightMeters = heightM;
  p.body.shape = { ...enableBodyComposition(p), weightKg, ...(bodyFatPercent === undefined ? {} : { bodyFatPercent }) };
  return p;
};

describe('HP2.3 composición corporal (peso + % de grasa)', () => {
  it('densidad de Siri y referencia por sexo/edad', () => {
    assert.ok(Math.abs(siriDensityKgL(0.2) - 1.0534) < 0.001);
    assert.ok(siriDensityKgL(0.4) < siriDensityKgL(0.1), 'más grasa → menos densidad');
    const m = compositionReference(man);
    const f = compositionReference({ ...man, heightM: 1.65, feminine: true });
    const kid = compositionReference({ heightM: 1.25, feminine: false, childness: 1, seniority: 0 });
    assert.ok(Math.abs(m.weightKg - 77.8) < 0.5 && m.bodyFatPercent > 19 && m.bodyFatPercent < 23, `hombre ${m.weightKg}`);
    assert.ok(f.bodyFatPercent > 27 && f.bodyFatPercent < 32, `mujer ${f.bodyFatPercent}`);
    assert.ok(kid.weightKg > 22 && kid.weightKg < 28, `niño ${kid.weightKg}`);
    // La inversa del parámetro de forma es exacta
    for (const v of [0.05, 0.2, 0.3, 0.6, 0.95]) assert.ok(Math.abs(shapeFatFromRatio(ratioFromShapeFat(v)) - v) < 1e-9);
  });

  it('100 kg con 10 % de grasa es musculoso y magro; con 35 % tiene sobrepeso', () => {
    const lean = composeBody(man, 100, 10);
    const fat = composeBody(man, 100, 35);
    assert.ok(lean.muscle > 1.35 && lean.shapeFat < 0.22 && lean.tone > 1.3, `magro m=${lean.muscle} f=${lean.shapeFat} t=${lean.tone}`);
    assert.ok(fat.shapeFat > 0.65 && fat.muscle < 1.15 && fat.tone < lean.tone, `graso f=${fat.shapeFat} m=${fat.muscle}`);
    // Mismo peso: el magro tiene más masa magra y menos volumen (el músculo es más denso)
    assert.ok(lean.leanMassKg - fat.leanMassKg > 20 && lean.volumeL < fat.volumeL);
    const pLean = computeStylizedHumanProportions(withWeight('hombre_adulto', 1.8, 100, 10));
    const pFat = computeStylizedHumanProportions(withWeight('hombre_adulto', 1.8, 100, 35));
    assert.ok(pFat.waistD > pLean.waistD * 1.4, `cintura ${pFat.waistD} vs ${pLean.waistD}`);
    assert.ok(pLean.upperArmR > pFat.upperArmR * 0.93, 'brazos firmes del magro');
    assert.ok(pLean.chestW > pFat.chestW, 'pecho/espalda más anchos en el musculoso');
  });

  it('la estatura cuenta: el mismo peso se ve más delgado en alguien más alto', () => {
    const c180 = composeBody(man, 100, 10);
    const c200 = composeBody({ ...man, heightM: 2.0 }, 100, 10);
    assert.ok(c200.muscle < c180.muscle - 0.2 && c200.bmi < c180.bmi);
    const p180 = computeStylizedHumanProportions(withWeight('hombre_adulto', 1.8, 100, 25));
    const p200 = computeStylizedHumanProportions(withWeight('hombre_adulto', 2.0, 100, 25));
    assert.ok(p200.waistW / p200.totalHeight < (p180.waistW / p180.totalHeight) * 0.9, 'cintura relativa menor');
    assert.ok(p200.thighR / p200.totalHeight < p180.thighR / p180.totalHeight, 'muslo relativo menor');
  });

  it('la geometría se calibra al volumen real (±3 % frente a la referencia de su estatura)', () => {
    const cases: [HumanBaseMeshId, number, number, number][] = [
      ['hombre_adulto', 1.8, 100, 10],
      ['hombre_adulto', 1.8, 100, 35],
      ['hombre_adulto', 1.75, 60, 12],
      ['mujer_adulta', 1.65, 90, 42],
      ['mujer_adulta', 1.65, 52, 20],
      ['nino', 1.25, 32, 30],
    ];
    for (const [base, h, w, bf] of cases) {
      const cal = solveBodyCompositionCalibration(withWeight(base, h, w, bf))!;
      assert.ok(cal.girthK > 0.8 && cal.girthK < 1.25, `${base} ${w}kg: k=${cal.girthK} sin saturar`);
      const err = Math.abs(cal.modelVolumeRatio / cal.targetVolumeRatio - 1);
      assert.ok(err < 0.03, `${base} ${w}kg ${bf}%: volumen ${cal.modelVolumeRatio.toFixed(3)} vs ${cal.targetVolumeRatio.toFixed(3)}`);
    }
    // Más peso → más volumen, siempre
    const v = [60, 80, 100, 130].map((w) => {
      const p = computeStylizedHumanProportions(withWeight('mujer_adulta', 1.65, w, 35));
      return p.waistW * p.waistD + p.pelvisW * p.pelvisD + 4 * p.thighR * p.thighR;
    });
    for (let i = 1; i < v.length; i++) assert.ok(v[i]! > v[i - 1]!, `monótono ${v.join(',')}`);
  });

  it('sin peso no cambia nada; activar el modo peso conserva el cuerpo (complexión promedio)', () => {
    const p = createHumanProfileFromBaseMesh('mujer_adulta', 'mujer_adulta');
    assert.equal(solveBodyCompositionCalibration(p), null);
    const a = computeStylizedHumanProportions(p);
    const q = structuredClone(p);
    q.body.shape = enableBodyComposition(q);
    assert.ok(Number.isFinite(q.body.shape.weightKg) && Number.isFinite(q.body.shape.bodyFatPercent));
    const b = computeStylizedHumanProportions(q);
    for (const k of ['waistW', 'waistD', 'chestW', 'pelvisW', 'thighR', 'upperArmR'] as const) {
      assert.ok(Math.abs(b[k] / a[k] - 1) < 0.02, `${k} ${a[k]} → ${b[k]}`);
    }
    const sa = resolveBodyShape(p);
    const sb = resolveBodyShape(q);
    assert.ok(Math.abs(sa.bust - sb.bust) < 0.01 && Math.abs(sa.glutes - sb.glutes) < 0.01);
  });

  it('los presets funcionan en el modo peso (fijan kg y %, y el aspecto pedido)', () => {
    const p = withWeight('mujer_adulta', 1.65, 62);
    for (const pr of BODY_SHAPE_PRESETS) {
      const q = structuredClone(p);
      q.body.shape = applyBodyShapePreset(q, pr.id);
      assert.ok(Number.isFinite(q.body.shape.weightKg), `${pr.id} fija el peso`);
      const eff = resolveBodyShape(q);
      if (pr.shape.bust !== undefined) assert.ok(Math.abs(eff.bust - pr.shape.bust) < 0.03, `${pr.id} busto ${eff.bust}`);
      if (pr.shape.glutes !== undefined) assert.ok(Math.abs(eff.glutes - pr.shape.glutes) < 0.03, `${pr.id} glúteos ${eff.glutes}`);
    }
    const obese = structuredClone(p);
    obese.body.shape = applyBodyShapePreset(obese, 'obesidad');
    assert.ok((obese.body.shape.weightKg ?? 0) > 90, `obesidad ${obese.body.shape.weightKg} kg`);
    const t = compositionForShapeTarget({ heightM: 1.65, feminine: true, childness: 0, seniority: 0 }, 0.3, 1);
    assert.ok(Math.abs(t.weightKg - 60) < 1, `referencia ${t.weightKg}`);
  });

  it('pliegue del vientre: la panza descansa sobre la pretina (sin rampa de tela bajo ella)', () => {
    const p = withWeight('hombre_adulto', 1.75, 150, 50);
    const props = computeStylizedHumanProportions(p);
    const anat = buildTorsoAnatomy({
      props,
      shape: resolveBodyShape(p),
      feminine: false,
      childness: 0,
      seniority: 0,
      tone: 0.8,
      pelvisH: Math.max(0.11, props.torsoH * 0.28),
    });
    const belly = anat.soft.belly!;
    assert.ok(belly && belly.cy > belly.creaseY, 'el domo queda sobre el pliegue');
    const at = (y: number, crease?: number) =>
      softDisplacementAt(anat, 0, y, 0.2, { bridge: 1, drape: crease === undefined ? 0 : 0.6, gluteBridge: 1, crease }).d[2];
    // Bajo el pliegue (prenda inferior) el vientre no empuja; justo encima ya sale (redondo), en el centro es máximo
    assert.equal(at(belly.creaseY - 0.01), 0);
    assert.ok(at(belly.creaseY + belly.creaseR * 0.3) > at(belly.cy) * 0.4);
    // Una playera suelta por fuera cae sobre la panza (no se mete en el pliegue)
    assert.ok(at(belly.creaseY - 0.01, 0.4) > 0.01);
    // La caída nunca lleva un vértice por debajo del pliegue
    for (let y = belly.creaseY; y < belly.cy; y += 0.002) {
      const dy = softDisplacementAt(anat, 0, y, 0.2, { bridge: 1, drape: 0, gluteBridge: 1 }).d[1];
      assert.ok(y + dy >= belly.creaseY - 1e-9);
    }
  });
});
