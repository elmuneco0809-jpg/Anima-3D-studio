/**
 * HUMAN PRESENCE 2.3 — Composición corporal (peso + % de grasa) para la fábrica de humanos.
 *
 * El usuario fija PESO (kg) y % DE GRASA; con la ESTATURA, el sexo y la edad se separa la masa en:
 *   masa grasa  FM  = peso · %grasa      →  FMI  = FM / h²   (índice de masa grasa)
 *   masa magra  LBM = peso − FM          →  FFMI = LBM / h²  (índice de masa libre de grasa ≈ músculo)
 * y se compara con una persona de referencia del mismo sexo y edad (hombre FFMI 19 / FMI 5, mujer 15.5 / 6.5,
 * niño 12.5 / 3.5; mayores −1 / +1.2). Así:
 *   · el MÚSCULO relativo (FFMI/ref) da anchos de tronco y grosor de extremidades firmes y el tono;
 *   · la GRASA relativa (FMI/ref) se convierte en el parámetro de forma `bodyFat` y se reparte por la distribución
 *     (abdomen, cadera/glúteos, muslos, brazos, pecho) con el modelo ya existente (humanBodyShape);
 *   · la estatura importa: 100 kg con 10 % de grasa a 1.80 m es un culturista (FFMI ≈ 28), a 2.00 m un atleta.
 * Volumen real: densidad de Siri ρ = 1/(f/0.9007 + (1−f)/1.1) kg/L → V = peso/ρ. La geometría se CALIBRA para que su
 * volumen respecto a la persona de referencia de la misma estatura sea el real (factor de contorno acotado
 * 0.8–1.25, ver `solveBodyCompositionCalibration` en humanPresets): el peso se nota aunque el modelo de forma sature.
 *
 * Valores de referencia aproximados (literatura de composición corporal, adultos sanos); es un modelo visual, no
 * una herramienta clínica.
 */
import type { HumanBodyShapeConfig, HumanCharacterProfile, HumanComputedProportions, HumanFatDistributionId } from './humanTypes';
import { resolveFacialAge } from './humanFaceAge';
import { buildTorsoAnatomy } from './humanTorsoAnatomy';
import { bodyDefinitionFrom, limbReliefVolumeFactor, type BodyDefinition } from './humanMuscleRelief';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const clamp01 = (v: number) => clamp(v, 0, 1);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Límites del modelo (UI y validación). */
export const BODY_WEIGHT_RANGE_KG = { min: 12, max: 220 } as const;
export const BODY_FAT_PERCENT_RANGE = { min: 3, max: 60 } as const;

export interface CompositionSubject {
  heightM: number;
  feminine: boolean;
  childness: number;
  seniority: number;
}

export interface CompositionReference {
  ffmi: number;
  fmi: number;
  weightKg: number;
  bodyFatPercent: number;
}

/** Persona de referencia (forma «promedio») para el sexo, la edad y la estatura. */
export function compositionReference(s: CompositionSubject): CompositionReference {
  const c = clamp01(s.childness);
  const sen = clamp01(s.seniority);
  const ffmi = lerp(s.feminine ? 15.5 : 19, 12.5, c) - 1.0 * sen;
  const fmi = lerp(s.feminine ? 6.5 : 5, 3.5, c) + 1.2 * sen;
  const h2 = s.heightM * s.heightM;
  return { ffmi, fmi, weightKg: (ffmi + fmi) * h2, bodyFatPercent: (100 * fmi) / (ffmi + fmi) };
}

/** Densidad corporal (kg/L) por la ecuación de Siri. */
export function siriDensityKgL(bodyFatFraction: number): number {
  const f = clamp(bodyFatFraction, 0.01, 0.75);
  return 1 / (f / 0.9007 + (1 - f) / 1.1);
}

export interface BodyComposition {
  heightM: number;
  weightKg: number;
  bodyFatPercent: number;
  fatMassKg: number;
  leanMassKg: number;
  bmi: number;
  ffmi: number;
  fmi: number;
  densityKgL: number;
  volumeL: number;
  reference: CompositionReference & { volumeL: number };
  /** Músculo relativo a la referencia (FFMI/ref). */
  muscle: number;
  /** Grasa relativa a la referencia (FMI/ref). */
  fatRatio: number;
  /** Parámetro de forma `bodyFat` (0..1; 0.3 = referencia). */
  shapeFat: number;
  /** Tono y blandura de extremidades/torso (sustituyen a los de la complexión). */
  tone: number;
  softness: number;
}

/** Grasa relativa → parámetro de forma (0.3 = referencia; obesidad 110 kg/35 % a 1.75 m ≈ 0.86). */
export function shapeFatFromRatio(r: number): number {
  const v = r <= 1 ? 0.3 * Math.pow(Math.max(0, r), 0.9) : 0.3 + 0.37 * (r - 1);
  return clamp(v, 0.03, 1);
}

export function composeBody(subject: CompositionSubject, weightKg: number, bodyFatPercent?: number): BodyComposition {
  const h = clamp(subject.heightM, 0.85, 2.15);
  const ref = compositionReference({ ...subject, heightM: h });
  const W = clamp(weightKg, BODY_WEIGHT_RANGE_KG.min, BODY_WEIGHT_RANGE_KG.max);
  const bfPct = clamp(bodyFatPercent ?? ref.bodyFatPercent, BODY_FAT_PERCENT_RANGE.min, BODY_FAT_PERCENT_RANGE.max);
  const bf = bfPct / 100;
  const h2 = h * h;
  const fatMassKg = W * bf;
  const leanMassKg = W - fatMassKg;
  const ffmi = leanMassKg / h2;
  const fmi = fatMassKg / h2;
  const muscle = ffmi / ref.ffmi;
  const fatRatio = fmi / ref.fmi;
  const densityKgL = siriDensityKgL(bf);
  const c = clamp01(subject.childness);
  const sen = clamp01(subject.seniority);
  // Tono: el músculo lo sube; la grasa lo cubre (con poca grasa se nota la definición).
  const muscleTone = clamp(0.8 + 1.7 * (muscle - 1), 0.45, 1.6);
  const leanness = fatRatio < 1 ? 1 + 0.25 * (1 - fatRatio) : 1 / (1 + 0.3 * (fatRatio - 1));
  const tone = clamp(muscleTone * leanness * (subject.feminine ? 0.78 : 1) * (1 - 0.7 * c) * (1 - 0.3 * sen), 0.2, 1.6);
  const softness = Math.min(1, clamp(0.3 + 0.3 * (fatRatio - 1), 0.05, 0.9) + 0.45 * c + 0.3 * sen);
  return {
    heightM: h,
    weightKg: W,
    bodyFatPercent: bfPct,
    fatMassKg,
    leanMassKg,
    bmi: W / h2,
    ffmi,
    fmi,
    densityKgL,
    volumeL: W / densityKgL,
    reference: { ...ref, volumeL: ref.weightKg / siriDensityKgL(ref.bodyFatPercent / 100) },
    muscle,
    fatRatio,
    shapeFat: shapeFatFromRatio(fatRatio),
    tone,
    softness,
  };
}

type CompositionProfile = Pick<HumanCharacterProfile, 'body' | 'face' | 'identity'>;

function isFeminineMesh(baseMesh: string): boolean {
  return /(_f$|^mujer|^nina|^adolescente_f|^adulto_mayor_f)/.test(baseMesh);
}

export function compositionSubjectFor(profile: CompositionProfile): CompositionSubject {
  const age = resolveFacialAge(profile);
  return {
    heightM: clamp(profile.body.heightMeters, 0.85, 2.15),
    feminine: isFeminineMesh(profile.body.baseMesh),
    childness: age.childness,
    seniority: age.seniority,
  };
}

/** Composición del perfil: solo si fija `body.shape.weightKg` (sin peso → modelo por complexión, sin cambios). */
export function computeBodyComposition(profile: CompositionProfile): BodyComposition | null {
  const s = profile.body.shape;
  if (!s || !Number.isFinite(s.weightKg)) return null;
  return composeBody(compositionSubjectFor(profile), s.weightKg as number, s.bodyFatPercent);
}

/** Cambios de forma por la composición (se SUMAN a la forma base del perfil: los deslizadores siguen mandando). */
export function compositionShapeDeltas(
  comp: BodyComposition,
  dist: HumanFatDistributionId,
  subject: Pick<CompositionSubject, 'feminine' | 'childness'>
): { glutes: number; gluteTone: number; bust: number; bustFirmness: number } {
  const m = comp.muscle - 1;
  const r = comp.fatRatio - 1;
  const adult = 1 - clamp01(subject.childness);
  const gk = dist === 'pera' ? 0.18 : dist === 'uniforme' ? 0.12 : 0.06;
  return {
    glutes: clamp((0.3 * m + gk * r) * (1 - 0.4 * clamp01(subject.childness)), -0.3, 0.45),
    gluteTone: clamp(0.6 * m - 0.2 * r, -0.5, 0.45),
    // El busto femenino es sobre todo grasa: crece y baja con ella (el pecho masculino por grasa ya lo da bodyFat).
    bust: subject.feminine ? clamp(0.16 * r * Math.pow(adult, 2.2), -0.25, 0.4) : 0,
    bustFirmness: -0.06 * Math.max(0, r),
  };
}

/** Multiplicadores de anchura por músculo (sustituyen a los de la complexión cuando hay composición). */
export function compositionMuscleMuls(comp: BodyComposition): { wMul: number; dMul: number; pelvisMul: number; limbMul: number } {
  return muscleMeasureMuls(comp.muscle);
}

/**
 * Multiplicadores de anchos por masa muscular relativa (1 = referencia). HBD 4.1: el exponente de las extremidades
 * baja (0.5 → 0.42) porque el relieve muscular (humanMuscleRelief) ya añade el volumen de bíceps, cuádriceps, etc.
 */
export function muscleMeasureMuls(muscle: number): { wMul: number; dMul: number; pelvisMul: number; limbMul: number } {
  const m = clamp(muscle, 0.65, 1.7);
  return {
    wMul: Math.pow(m, 0.3),
    dMul: Math.pow(m, 0.35),
    // La pelvis es sobre todo hueso
    pelvisMul: Math.pow(m, 0.12),
    limbMul: Math.pow(m, 0.42),
  };
}

/**
 * Volumen geométrico (L) del cuerpo generado: tronco (anillos de la anatomía + lóbulos de busto, vientre y glúteos),
 * extremidades (troncos de cono), cabeza y cuello. Aproximado: se usa como COCIENTE frente a la referencia.
 */
export function estimateBodyVolumeL(
  P: HumanComputedProportions,
  shape: HumanBodyShapeConfig,
  opts: { feminine: boolean; childness: number; seniority: number; tone: number; def?: BodyDefinition }
): number {
  const pelvisH = Math.max(0.11, P.torsoH * 0.28);
  const anat = buildTorsoAnatomy({
    props: P,
    shape,
    feminine: opts.feminine,
    childness: opts.childness,
    seniority: opts.seniority,
    tone: Math.min(1.3, opts.tone),
    pelvisH,
  });
  const area = (r: { rx: number; rz: number; frontScale?: number; backScale?: number }) =>
    (Math.PI * r.rx * r.rz * ((r.frontScale ?? 1) + (r.backScale ?? 1))) / 2;
  let v = 0;
  for (let i = 1; i < anat.rings.length; i++) {
    const a = anat.rings[i - 1];
    const b = anat.rings[i];
    v += ((area(a) + area(b)) / 2) * Math.abs(b.y - a.y);
  }
  const lobe = (l: { rx: number; up: number; down: number; depth: number } | null, n: number) =>
    l ? (n * Math.PI * l.rx * (l.up + l.down) * 0.5 * l.depth) / 3 : 0;
  v += lobe(anat.soft.bust, 2) + lobe(anat.soft.belly, 1) + lobe(anat.soft.glute, 2);
  const frustum = (L: number, r1: number, r2: number) => ((Math.PI * L) / 3) * (r1 * r1 + r1 * r2 + r2 * r2);
  // HBD 4.1: el relieve muscular/graso de las extremidades (humanMuscleRelief) también cuenta en el volumen
  const rf = (k: 'thigh' | 'shin' | 'upperArm' | 'forearm') => (opts.def ? limbReliefVolumeFactor(k, opts.def) : 1);
  v += 2 * (frustum(P.thighLength, P.thighR * anat.thighGluteBulge, P.thighR * 0.62) * rf('thigh') + frustum(P.shinLength, P.calfR, P.calfR * 0.55) * rf('shin'));
  v += 2 * (frustum(P.upperArmLen, P.upperArmR, P.upperArmR * 0.85) * rf('upperArm') + frustum(P.forearmLen, P.forearmR, P.forearmR * 0.7) * rf('forearm'));
  v += ((4 / 3) * Math.PI * P.headW * P.headH * P.headD) / 8;
  v += Math.PI * P.neckR * P.neckR * P.neckH;
  return v * 1000;
}

/** Definición muscular visible de una composición (para el relieve y su volumen). */
export function compositionDefinition(comp: BodyComposition, subject: CompositionSubject): BodyDefinition {
  return bodyDefinitionFrom({ ...subject, muscle: comp.muscle, fatRatio: comp.fatRatio, bodyFatPercent: comp.bodyFatPercent });
}

/** Inversa de `shapeFatFromRatio`: grasa relativa (FMI/ref) que da un parámetro de forma. */
export function ratioFromShapeFat(shapeFat: number): number {
  const v = clamp(shapeFat, 0.03, 1);
  return v <= 0.3 ? Math.pow(v / 0.3, 1 / 0.9) : 1 + (v - 0.3) / 0.37;
}

/**
 * Peso y % de grasa que producen un aspecto (parámetro de forma `bodyFat` + músculo relativo) para este sujeto:
 * permite activar el modo peso sin cambiar el cuerpo y que los presets funcionen también en ese modo.
 */
export function compositionForShapeTarget(subject: CompositionSubject, shapeFat: number, muscle = 1): { weightKg: number; bodyFatPercent: number } {
  const h = clamp(subject.heightM, 0.85, 2.15);
  const ref = compositionReference({ ...subject, heightM: h });
  const fmi = ratioFromShapeFat(shapeFat) * ref.fmi;
  const ffmi = clamp(muscle, 0.65, 1.7) * ref.ffmi;
  const weightKg = clamp((fmi + ffmi) * h * h, BODY_WEIGHT_RANGE_KG.min, BODY_WEIGHT_RANGE_KG.max);
  const bodyFatPercent = clamp((100 * fmi) / (fmi + ffmi), BODY_FAT_PERCENT_RANGE.min, BODY_FAT_PERCENT_RANGE.max);
  return { weightKg: Math.round(weightKg * 2) / 2, bodyFatPercent: Math.round(bodyFatPercent * 2) / 2 };
}

/** Músculo relativo que ya implicaba cada complexión (para pasar al modo peso sin cambiar el cuerpo). */
export const COMPLEXION_MUSCLE: Record<string, number> = {
  delgada: 0.9,
  promedio: 1,
  atletica: 1.15,
  musculosa: 1.35,
  robusta: 1.08,
  personalizada: 1,
};
