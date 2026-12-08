/**
 * HUMAN BODY DIVERSITY 4.1 — Tipos de cuerpo por sexo y presets de edad (fábrica de humanos, Human Studio, castings).
 *
 * Cada tipo de cuerpo es un ASPECTO completo: grasa (forma) + masa muscular + distribución + forma local (busto,
 * glúteos, abdomen, caja torácica, suavidad, robustez) + proporciones (pierna, torso, hombros, cadera, cintura) y, si
 * el tipo lo implica, estatura. Se aplica sobre las bases v3 (humanBodyBases) y funciona igual con o sin peso real:
 * en el modo peso + % de grasa se convierte en kg y % para la estatura del personaje.
 *
 * Los presets de EDAD cambian la malla base (estructura, cráneo, proporciones), la edad narrativa y la estatura
 * relativa: la edad no es solo escala.
 */
import type { HumanBaseMeshId, HumanBodyShapeConfig, HumanCharacterProfile } from './humanTypes';
import { applyBodyLook, defaultBodyShape } from './humanBodyShape';
import { HUMAN_BASE_MESHES, createHumanProfileFromBaseMesh } from './humanPresets';

export type BodySex = 'f' | 'm';

/**
 * Proporciones del cuerpo que un tipo fija, RELATIVAS a las de su malla base (p. ej. la cintura femenina de la malla
 * es 0.82): las que el tipo no nombra vuelven al valor de la malla para que el resultado sea reproducible.
 */
export const BODY_TYPE_PROPORTION_KEYS = ['legLength', 'torsoLength', 'shoulderWidth', 'hipWidth', 'waistWidth', 'thighThickness'] as const;
export type BodyTypeProportionKey = (typeof BODY_TYPE_PROPORTION_KEYS)[number];

export interface HumanBodyTypePreset {
  id: string;
  label: string;
  sex: BodySex;
  /** Grasa de forma (0.3 = referencia) y masa muscular relativa (1 = referencia). */
  bodyFat: number;
  muscle: number;
  shape?: Omit<Partial<HumanBodyShapeConfig>, 'bodyFat' | 'muscle' | 'weightKg' | 'bodyFatPercent'>;
  proportions?: Partial<Record<BodyTypeProportionKey, number>>;
  /** Estatura propia del tipo (alta, baja, compacta); sin ella se conserva la del personaje. */
  heightM?: number;
  /** Edad que implica el tipo (adulta mayor). */
  age?: AgePresetId;
}

const F = (id: string, label: string, bodyFat: number, muscle: number, rest: Partial<HumanBodyTypePreset> = {}): HumanBodyTypePreset => ({
  id,
  label,
  sex: 'f',
  bodyFat,
  muscle,
  ...rest,
});
const M = (id: string, label: string, bodyFat: number, muscle: number, rest: Partial<HumanBodyTypePreset> = {}): HumanBodyTypePreset => ({
  id,
  label,
  sex: 'm',
  bodyFat,
  muscle,
  ...rest,
});

export const FEMALE_BODY_TYPES: readonly HumanBodyTypePreset[] = [
  F('mujer_delgada', 'Delgada', 0.14, 0.92, { shape: { bust: 0.3, glutes: 0.36, gluteTone: 0.55, softness: 0.2 } }),
  F('mujer_promedio', 'Promedio', 0.32, 1),
  F('mujer_atletica', 'Atlética', 0.17, 1.18, { shape: { bust: 0.36, bustFirmness: 0.8, glutes: 0.62, gluteTone: 0.9, definitionBias: 0.2, softness: 0.15 } }),
  F('mujer_musculosa', 'Musculosa', 0.13, 1.4, {
    shape: { bust: 0.3, bustFirmness: 0.85, glutes: 0.66, gluteTone: 0.95, robustness: 0.3, definitionBias: 0.3, softness: 0.05 },
    proportions: { shoulderWidth: 1.05 },
  }),
  F('mujer_curvy', 'Curvy', 0.38, 1.02, {
    shape: { fatDistribution: 'pera', bust: 0.68, glutes: 0.82, gluteTone: 0.6, softness: 0.5 },
    proportions: { hipWidth: 1.08, waistWidth: 0.94, thighThickness: 1.06 },
  }),
  F('mujer_gordita_con_curvas', 'Gordita con curvas', 0.56, 1.05, {
    shape: { fatDistribution: 'pera', bust: 0.72, bustFirmness: 0.5, glutes: 0.85, gluteTone: 0.45, abdomen: -0.2, lowerAbdomen: 0.2, softness: 0.65 },
    proportions: { hipWidth: 1.08, waistWidth: 0.97, thighThickness: 1.06 },
  }),
  F('mujer_robusta', 'Robusta', 0.48, 1.15, {
    shape: { fatDistribution: 'uniforme', bust: 0.55, glutes: 0.6, robustness: 0.6, ribcage: 0.4, softness: 0.45 },
    proportions: { shoulderWidth: 1.05 },
  }),
  F('mujer_con_sobrepeso', 'Con sobrepeso', 0.66, 1.07, { shape: { fatDistribution: 'uniforme', bust: 0.65, glutes: 0.7, softness: 0.6 } }),
  F('mujer_obesa', 'Obesa', 0.9, 1.12, { shape: { fatDistribution: 'uniforme', bust: 0.78, bustFirmness: 0.4, glutes: 0.8, softness: 0.75 } }),
  F('mujer_baja_curvy', 'Baja y curvy', 0.42, 1.02, {
    heightM: 1.52,
    shape: { fatDistribution: 'pera', bust: 0.62, glutes: 0.8, softness: 0.5 },
    proportions: { legLength: 0.95, hipWidth: 1.06, waistWidth: 0.95, thighThickness: 1.05 },
  }),
  F('mujer_alta_delgada', 'Alta y delgada', 0.16, 0.95, { heightM: 1.8, shape: { bust: 0.3, glutes: 0.4 }, proportions: { legLength: 1.05 } }),
  F('mujer_compacta', 'Compacta', 0.34, 1.1, {
    heightM: 1.55,
    shape: { robustness: 0.35, glutes: 0.6 },
    proportions: { legLength: 0.94, torsoLength: 1.04 },
  }),
  F('mujer_adulta_mayor', 'Adulta mayor', 0.42, 0.92, { age: 'adulto_mayor', shape: { fatDistribution: 'uniforme', bustFirmness: 0.25, softness: 0.7 } }),
];

export const MALE_BODY_TYPES: readonly HumanBodyTypePreset[] = [
  M('hombre_delgado', 'Delgado', 0.13, 0.9, { shape: { softness: 0.1 } }),
  M('hombre_promedio', 'Promedio', 0.32, 1),
  M('hombre_atletico', 'Atlético', 0.15, 1.18, { shape: { definitionBias: 0.2, glutes: 0.45, gluteTone: 0.85 } }),
  M('hombre_musculoso', 'Musculoso', 0.13, 1.42, { shape: { definitionBias: 0.3, glutes: 0.5, gluteTone: 0.9, robustness: 0.3 }, proportions: { shoulderWidth: 1.04 } }),
  M('hombre_fuerte', 'Fuerte', 0.3, 1.32, { shape: { robustness: 0.5, glutes: 0.45, gluteTone: 0.75 }, proportions: { shoulderWidth: 1.04 } }),
  M('hombre_robusto', 'Robusto', 0.48, 1.18, { shape: { fatDistribution: 'uniforme', robustness: 0.6, ribcage: 0.3, softness: 0.35 } }),
  M('hombre_ancho', 'Ancho', 0.38, 1.12, { shape: { robustness: 0.8, ribcage: 0.4, softness: 0.3 }, proportions: { shoulderWidth: 1.1 } }),
  M('hombre_con_sobrepeso', 'Con sobrepeso', 0.66, 1.06, { shape: { fatDistribution: 'manzana', softness: 0.55 } }),
  M('hombre_obeso', 'Obeso', 0.92, 1.12, { shape: { fatDistribution: 'manzana', softness: 0.7 } }),
  M('hombre_compacto', 'Compacto', 0.34, 1.12, { heightM: 1.63, shape: { robustness: 0.4 }, proportions: { legLength: 0.95, torsoLength: 1.03 } }),
  M('hombre_alto_delgado', 'Alto y delgado', 0.14, 0.95, { heightM: 1.93, proportions: { legLength: 1.05 } }),
  M('hombre_adulto_mayor', 'Adulto mayor', 0.42, 0.92, { age: 'adulto_mayor', shape: { fatDistribution: 'manzana', softness: 0.6 } }),
];

export const HUMAN_BODY_TYPES: readonly HumanBodyTypePreset[] = [...FEMALE_BODY_TYPES, ...MALE_BODY_TYPES];

// ── Edad ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export type AgePresetId = 'nino' | 'adolescente' | 'adulto_joven' | 'adulto' | 'adulto_mayor';

export const AGE_PRESETS: readonly { id: AgePresetId; label: string; mesh: Record<BodySex, HumanBaseMeshId> }[] = [
  { id: 'nino', label: 'Niño/a', mesh: { f: 'nina', m: 'nino' } },
  { id: 'adolescente', label: 'Adolescente', mesh: { f: 'adolescente_f', m: 'adolescente_m' } },
  { id: 'adulto_joven', label: 'Adulto joven', mesh: { f: 'mujer_joven', m: 'hombre_joven' } },
  { id: 'adulto', label: 'Adulto', mesh: { f: 'mujer_adulta', m: 'hombre_adulto' } },
  { id: 'adulto_mayor', label: 'Adulto mayor', mesh: { f: 'adulto_mayor_f', m: 'adulto_mayor_m' } },
];

const meshMeta = (id: HumanBaseMeshId) => HUMAN_BASE_MESHES.find((m) => m.id === id) ?? HUMAN_BASE_MESHES[0]!;

export function bodySexOf(profile: Pick<HumanCharacterProfile, 'body'>): BodySex {
  return meshMeta(profile.body.baseMesh).genderHint === 'feminine' ? 'f' : 'm';
}

/** Edad (preset) que corresponde a la malla base actual. */
export function agePresetOf(profile: Pick<HumanCharacterProfile, 'body'>): AgePresetId {
  const mesh = profile.body.baseMesh;
  return AGE_PRESETS.find((a) => a.mesh.f === mesh || a.mesh.m === mesh)?.id ?? 'adulto';
}

/**
 * Cambia la EDAD conservando sexo, rostro (rasgos), ropa y forma: malla base de esa edad, edad narrativa y estatura
 * relativa (alguien alto para su edad sigue siéndolo, ±12 %). Los morfos de edad explícitos del rostro se quitan para
 * que la edad nueva mande (cráneo, rasgos, cuello y proporciones).
 */
export function applyAgePreset(profile: HumanCharacterProfile, ageId: AgePresetId): HumanCharacterProfile {
  const age = AGE_PRESETS.find((a) => a.id === ageId);
  if (!age) return profile;
  const sex = bodySexOf(profile);
  const from = meshMeta(profile.body.baseMesh);
  const to = meshMeta(age.mesh[sex]);
  const rel = Math.max(0.88, Math.min(1.12, profile.body.heightMeters / from.defaultHeight));
  const heightMeters = Math.round(to.defaultHeight * rel * 100) / 100;
  const { childness: _c, seniority: _s, ...face } = profile.face;
  const next: HumanCharacterProfile = {
    ...profile,
    identity: { ...profile.identity, narrativeAge: to.narrativeAge, visualAge: to.visualAge, heightMeters },
    body: { ...profile.body, baseMesh: to.id, heightMeters },
    face: face as HumanCharacterProfile['face'],
  };
  // La forma por defecto depende de la edad (busto en la pubertad, glúteos, grasa de mayores): se recalcula si el
  // perfil no tenía forma propia; si la tenía, se conserva.
  return next;
}

/** Edades menores de 18: sus tipos de cuerpo son solo de complexión (sin curvas, busto, estatura ni edad propias). */
export const MINOR_AGE_PRESETS: readonly AgePresetId[] = ['nino', 'adolescente'];
export const isMinorAgePreset = (age: AgePresetId): boolean => MINOR_AGE_PRESETS.includes(age);
const MINOR_TYPE_RE = /_(delgad[ao]|promedio|atletic[ao]|robust[ao]|con_sobrepeso)$/;
/** Campos de forma con carácter sexual secundario: en menores los decide la edad (defaultBodyShape), no el tipo. */
const ADULT_SHAPE_KEYS = ['bust', 'bustFirmness', 'glutes', 'gluteTone', 'definitionBias'] as const;

/** Tipos de cuerpo que se ofrecen para un sexo y una edad (fuente única de la UI por categorías). */
export function bodyTypesFor(sex: BodySex, age: AgePresetId): readonly HumanBodyTypePreset[] {
  const list = sex === 'f' ? FEMALE_BODY_TYPES : MALE_BODY_TYPES;
  if (!isMinorAgePreset(age)) return list;
  return list.filter((t) => t.heightM === undefined && !t.age && MINOR_TYPE_RE.test(t.id));
}

/**
 * Cambia el SEXO conservando edad, estatura relativa, proporciones relativas (respecto a la malla), grasa, músculo,
 * peso, rostro y ropa. Los rasgos de forma propios de cada sexo (busto, glúteos, distribución de la grasa) vuelven al
 * valor por defecto del sexo nuevo.
 */
export function applyBodySex(profile: HumanCharacterProfile, sex: BodySex): HumanCharacterProfile {
  if (bodySexOf(profile) === sex) return profile;
  const age = AGE_PRESETS.find((a) => a.id === agePresetOf(profile))!;
  const from = meshMeta(profile.body.baseMesh);
  const to = meshMeta(age.mesh[sex]);
  const rel = Math.max(0.88, Math.min(1.12, profile.body.heightMeters / from.defaultHeight));
  const heightMeters = Math.round(to.defaultHeight * rel * 100) / 100;
  const fromBody = createHumanProfileFromBaseMesh(from.id, from.id).body;
  const toBody = createHumanProfileFromBaseMesh(to.id, to.id).body;
  const body = { ...profile.body, baseMesh: to.id, heightMeters };
  for (const k of BODY_TYPE_PROPORTION_KEYS) body[k] = toBody[k] * (profile.body[k] / Math.max(1e-3, fromBody[k]));
  const next: HumanCharacterProfile = { ...profile, identity: { ...profile.identity, heightMeters }, body };
  if (profile.body.shape) {
    const def = defaultBodyShape({ ...next, body: { ...body, shape: undefined } });
    next.body.shape = {
      ...profile.body.shape,
      bust: def.bust,
      bustFirmness: def.bustFirmness,
      glutes: def.glutes,
      gluteTone: def.gluteTone,
      fatDistribution: def.fatDistribution,
    };
  }
  return next;
}

/**
 * Aplica un tipo de cuerpo: aspecto (grasa + músculo + forma local), proporciones y, si el tipo las implica,
 * estatura y edad. Si el tipo es del otro sexo, se cambia también la malla base (misma edad).
 */
export function applyHumanBodyType(profile: HumanCharacterProfile, typeId: string): HumanCharacterProfile {
  const t = HUMAN_BODY_TYPES.find((b) => b.id === typeId);
  if (!t) return profile;
  let p = profile;
  if (bodySexOf(p) !== t.sex) {
    const age = AGE_PRESETS.find((a) => a.id === agePresetOf(p))!;
    const mesh = meshMeta(age.mesh[t.sex]);
    p = { ...p, body: { ...p.body, baseMesh: mesh.id } };
  }
  if (t.age) p = applyAgePreset(p, t.age);
  const minor = isMinorAgePreset(agePresetOf(p));
  if (t.heightM !== undefined && !minor) {
    p = { ...p, identity: { ...p.identity, heightMeters: t.heightM }, body: { ...p.body, heightMeters: t.heightM } };
  }
  const body = { ...p.body };
  const meshBody = createHumanProfileFromBaseMesh(body.baseMesh, body.baseMesh).body;
  // Menores: conservan las proporciones de su malla (las de cada tipo son adultas)
  for (const k of BODY_TYPE_PROPORTION_KEYS) body[k] = meshBody[k] * (minor ? 1 : (t.proportions?.[k] ?? 1));
  p = { ...p, body };
  const look: Partial<HumanBodyShapeConfig> = { ...t.shape, bodyFat: t.bodyFat };
  if (minor) for (const k of ADULT_SHAPE_KEYS) delete look[k];
  // Conserva el modo peso del perfil (applyBodyLook convierte el aspecto en kg y %)
  const shape = applyBodyLook(p, look, minor ? Math.min(t.muscle, 1.1) : t.muscle);
  return { ...p, body: { ...p.body, shape } };
}
