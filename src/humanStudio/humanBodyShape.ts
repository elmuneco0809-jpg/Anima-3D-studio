/**
 * HUMAN PRESENCE 2.3 — Forma corporal realista (fábrica de humanos).
 *
 * Variedad de cuerpos con un modelo pequeño y continuo: grasa corporal y su distribución (manzana/pera/uniforme),
 * equilibrio torso↔piernas, busto, glúteos (tamaño y tono) y física de tejido blando. Lo consumen las proporciones
 * (`computeStylizedHumanProportions`), la anatomía del torso (`humanTorsoAnatomy`) y la física (`humanSoftTissue`).
 *
 * Sin forma explícita en el perfil se DERIVA de la complexión, el género y la edad, así los personajes existentes
 * conservan su silueta y cualquier perfil nuevo puede pedir cualquier cuerpo.
 */
import type { HumanBodyShapeConfig, HumanCharacterProfile, HumanComplexionId, HumanFatDistributionId } from './humanTypes';
import { resolveFacialAge } from './humanFaceAge';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Grasa que la complexión YA implica (sus multiplicadores de ancho la incluyen): la forma solo añade la diferencia. */
export const COMPLEXION_BASE_FAT: Record<HumanComplexionId, number> = {
  delgada: 0.12,
  promedio: 0.3,
  atletica: 0.16,
  musculosa: 0.12,
  robusta: 0.6,
  personalizada: 0.3,
};

type ShapeProfile = Pick<HumanCharacterProfile, 'body' | 'face' | 'identity'>;

function isFeminineMesh(baseMesh: string): boolean {
  return /(_f$|^mujer|^nina|^adolescente_f|^adulto_mayor_f)/.test(baseMesh);
}

/** Forma por defecto (sin `body.shape`): coherente con la complexión, el género y la edad. */
export function defaultBodyShape(profile: ShapeProfile): HumanBodyShapeConfig {
  const fem = isFeminineMesh(profile.body.baseMesh);
  const age = resolveFacialAge(profile);
  const adult = 1 - age.childness;
  const c = profile.body.complexion;
  const athletic = c === 'atletica' || c === 'musculosa';
  return {
    bodyFat: COMPLEXION_BASE_FAT[c] + 0.08 * age.seniority,
    fatDistribution: fem ? 'pera' : 'manzana',
    torsoLegBalance: 0,
    // La pubertad trae el busto: en niñas pequeñas es 0
    bust: fem ? clamp((0.42 + (c === 'robusta' ? 0.2 : 0) - (c === 'delgada' ? 0.1 : 0)) * Math.pow(adult, 2.2), 0, 1) : 0,
    bustFirmness: clamp(0.62 - 0.35 * age.seniority, 0.15, 1),
    glutes: clamp((fem ? 0.5 : 0.35) + (athletic ? 0.08 : 0) + (c === 'robusta' ? 0.15 : 0), 0, 1) * (0.55 + 0.45 * adult),
    gluteTone: athletic ? 0.8 : c === 'robusta' ? 0.25 : 0.5,
    softPhysics: true,
  };
}

/** Forma efectiva del perfil (la explícita, completada y acotada). */
export function resolveBodyShape(profile: ShapeProfile): HumanBodyShapeConfig {
  const d = defaultBodyShape(profile);
  const s = profile.body.shape;
  if (!s) return d;
  return {
    bodyFat: clamp(s.bodyFat ?? d.bodyFat, 0, 1),
    fatDistribution: s.fatDistribution ?? d.fatDistribution,
    torsoLegBalance: clamp(s.torsoLegBalance ?? 0, -1, 1),
    bust: clamp(s.bust ?? d.bust, 0, 1),
    bustFirmness: clamp(s.bustFirmness ?? d.bustFirmness, 0, 1),
    glutes: clamp(s.glutes ?? d.glutes, 0, 1),
    gluteTone: clamp(s.gluteTone ?? d.gluteTone, 0, 1),
    softPhysics: s.softPhysics ?? true,
  };
}

/** Multiplicadores de medidas por la grasa respecto a la que ya trae la complexión. */
export interface BodyShapeMeasureMuls {
  waistW: number;
  waistD: number;
  chestW: number;
  chestD: number;
  pelvisW: number;
  pelvisD: number;
  thighR: number;
  calfR: number;
  upperArmR: number;
  forearmR: number;
  neckR: number;
  /** Fracción de pierna (equilibrio torso↔piernas). */
  legFrac: number;
}

const DIST: Record<HumanFatDistributionId, { waist: number; belly: number; hips: number; thigh: number; chest: number }> = {
  manzana: { waist: 1.25, belly: 1.7, hips: 0.4, thigh: 0.4, chest: 0.4 },
  uniforme: { waist: 0.95, belly: 1.15, hips: 0.65, thigh: 0.6, chest: 0.3 },
  pera: { waist: 0.6, belly: 0.7, hips: 0.95, thigh: 0.85, chest: 0.2 },
};

export function bodyShapeMeasureMuls(shape: HumanBodyShapeConfig, complexion: HumanComplexionId): BodyShapeMeasureMuls {
  const fd = shape.bodyFat - COMPLEXION_BASE_FAT[complexion];
  const k = DIST[shape.fatDistribution];
  // La grasa crece más que linealmente con el sobrepeso (el abdomen y los muslos ganan volumen rápido)
  const g = fd > 0 ? fd + 0.6 * fd * fd : fd * 0.6;
  return {
    waistW: 1 + k.waist * g,
    waistD: 1 + k.belly * g,
    chestW: 1 + k.chest * 0.6 * g,
    chestD: 1 + k.chest * g,
    pelvisW: 1 + k.hips * 0.7 * g,
    pelvisD: 1 + k.hips * 0.55 * g,
    thighR: 1 + k.thigh * 0.85 * g,
    calfR: 1 + 0.32 * g,
    upperArmR: 1 + 0.62 * g,
    forearmR: 1 + 0.32 * g,
    neckR: 1 + 0.3 * g,
    legFrac: 1 - 0.085 * shape.torsoLegBalance,
  };
}

/** Presets de cuerpo (Human Studio y castings): combinables con cualquier complexión, edad y rostro. */
export const BODY_SHAPE_PRESETS: readonly { id: string; label: string; shape: Partial<HumanBodyShapeConfig> }[] = [
  { id: 'natural', label: 'Natural (según complexión)', shape: {} },
  { id: 'delgado', label: 'Delgado', shape: { bodyFat: 0.1, glutes: 0.3, bust: 0.25 } },
  { id: 'atletico', label: 'Atlético', shape: { bodyFat: 0.14, glutes: 0.6, gluteTone: 0.95, bustFirmness: 0.85 } },
  { id: 'curvilineo', label: 'Curvilíneo', shape: { bodyFat: 0.36, fatDistribution: 'pera', glutes: 0.85, bust: 0.7 } },
  { id: 'gluteos_atleticos', label: 'Glúteos grandes atléticos', shape: { bodyFat: 0.2, glutes: 0.95, gluteTone: 0.95 } },
  { id: 'busto_grande', label: 'Busto grande', shape: { bust: 0.9, bustFirmness: 0.5 } },
  { id: 'sobrepeso', label: 'Sobrepeso', shape: { bodyFat: 0.62, fatDistribution: 'uniforme', glutes: 0.65 } },
  { id: 'sobrepeso_abdomen', label: 'Sobrepeso (abdomen)', shape: { bodyFat: 0.68, fatDistribution: 'manzana' } },
  { id: 'obesidad', label: 'Obesidad', shape: { bodyFat: 0.92, fatDistribution: 'uniforme', glutes: 0.8, bust: 0.75 } },
  { id: 'torso_largo', label: 'Torso largo · piernas cortas', shape: { torsoLegBalance: 0.85 } },
  { id: 'piernas_largas', label: 'Piernas largas · torso corto', shape: { torsoLegBalance: -0.85 } },
];

/** Aplica un preset (Partial) sobre la forma efectiva del perfil. */
export function applyBodyShapePreset(profile: ShapeProfile, presetId: string): HumanBodyShapeConfig {
  const preset = BODY_SHAPE_PRESETS.find((p) => p.id === presetId);
  const base = defaultBodyShape(profile);
  if (!preset || preset.id === 'natural') return base;
  const fem = isFeminineMesh(profile.body.baseMesh);
  const s = { ...base, ...preset.shape };
  // En hombres el «busto» es solo el pecho por grasa (los presets no les ponen busto femenino)
  if (!fem) s.bust = Math.min(base.bust, preset.shape.bust ?? base.bust);
  return s;
}
