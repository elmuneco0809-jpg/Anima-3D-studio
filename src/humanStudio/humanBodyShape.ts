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
import {
  COMPLEXION_MUSCLE,
  composeBody,
  compositionForShapeTarget,
  compositionShapeDeltas,
  compositionSubjectFor,
  computeBodyComposition,
} from './humanBodyComposition';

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
  // Con peso + % de grasa (humanBodyComposition) la complexión no decide: la composición manda.
  const c: HumanComplexionId = Number.isFinite(profile.body.shape?.weightKg) ? 'promedio' : profile.body.complexion;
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

/**
 * Forma BASE del perfil (la explícita, completada y acotada), SIN la composición: es lo que editan los deslizadores.
 */
export function resolveBodyShapeBase(profile: ShapeProfile): HumanBodyShapeConfig {
  const d = defaultBodyShape(profile);
  const s = profile.body.shape;
  if (!s) return d;
  const out: HumanBodyShapeConfig = {
    bodyFat: clamp(s.bodyFat ?? d.bodyFat, 0, 1),
    fatDistribution: s.fatDistribution ?? d.fatDistribution,
    torsoLegBalance: clamp(s.torsoLegBalance ?? 0, -1, 1),
    bust: clamp(s.bust ?? d.bust, 0, 1),
    bustFirmness: clamp(s.bustFirmness ?? d.bustFirmness, 0, 1),
    glutes: clamp(s.glutes ?? d.glutes, 0, 1),
    gluteTone: clamp(s.gluteTone ?? d.gluteTone, 0, 1),
    softPhysics: s.softPhysics ?? true,
  };
  if (Number.isFinite(s.weightKg)) out.weightKg = s.weightKg;
  if (Number.isFinite(s.bodyFatPercent)) out.bodyFatPercent = s.bodyFatPercent;
  return out;
}

/**
 * Forma EFECTIVA del perfil. Con peso (`weightKg`) la grasa (`bodyFat`) se deriva de la composición y busto/glúteos/
 * tono se ajustan sumando su efecto a la forma base (humanBodyComposition).
 */
export function resolveBodyShape(profile: ShapeProfile): HumanBodyShapeConfig {
  const base = resolveBodyShapeBase(profile);
  const comp = computeBodyComposition(profile);
  if (!comp) return base;
  const subj = compositionSubjectFor(profile);
  const dl = compositionShapeDeltas(comp, base.fatDistribution, subj);
  return {
    ...base,
    bodyFat: comp.shapeFat,
    bust: clamp(base.bust + dl.bust, 0, 1),
    bustFirmness: clamp(base.bustFirmness + dl.bustFirmness, 0, 1),
    glutes: clamp(base.glutes + dl.glutes, 0, 1),
    gluteTone: clamp(base.gluteTone + dl.gluteTone, 0, 1),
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

// Reparto de la grasa (calibrado con perímetros reales: mujer 60→90 kg ≈ cintura ×1.39, cadera ×1.24, muslo ×1.18,
// brazo ×1.33). Antes la «pera» ponía casi todo en los muslos y una mujer de IMC 33 se veía de ~70 kg.
const DIST: Record<HumanFatDistributionId, { waist: number; belly: number; hips: number; thigh: number; chest: number }> = {
  manzana: { waist: 1.25, belly: 1.6, hips: 0.45, thigh: 0.35, chest: 0.45 },
  uniforme: { waist: 1.05, belly: 1.2, hips: 0.7, thigh: 0.5, chest: 0.4 },
  pera: { waist: 0.85, belly: 0.95, hips: 0.95, thigh: 0.6, chest: 0.3 },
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

/**
 * Presets de cuerpo (Human Studio y castings): combinables con cualquier complexión, edad y rostro. `muscle` = músculo
 * relativo del preset en el modo peso + % de grasa (sin él, 1 = referencia).
 */
export const BODY_SHAPE_PRESETS: readonly { id: string; label: string; shape: Partial<HumanBodyShapeConfig>; muscle?: number }[] = [
  { id: 'natural', label: 'Natural (según complexión)', shape: {} },
  { id: 'delgado', label: 'Delgado', shape: { bodyFat: 0.1, glutes: 0.3, bust: 0.25 }, muscle: 0.9 },
  { id: 'atletico', label: 'Atlético', shape: { bodyFat: 0.14, glutes: 0.6, gluteTone: 0.95, bustFirmness: 0.85 }, muscle: 1.15 },
  { id: 'curvilineo', label: 'Curvilíneo', shape: { bodyFat: 0.36, fatDistribution: 'pera', glutes: 0.85, bust: 0.7 } },
  { id: 'gluteos_atleticos', label: 'Glúteos grandes atléticos', shape: { bodyFat: 0.2, glutes: 0.95, gluteTone: 0.95 }, muscle: 1.1 },
  { id: 'busto_grande', label: 'Busto grande', shape: { bust: 0.9, bustFirmness: 0.5 } },
  { id: 'sobrepeso', label: 'Sobrepeso', shape: { bodyFat: 0.62, fatDistribution: 'uniforme', glutes: 0.65 }, muscle: 1.05 },
  { id: 'sobrepeso_abdomen', label: 'Sobrepeso (abdomen)', shape: { bodyFat: 0.68, fatDistribution: 'manzana' }, muscle: 1.05 },
  { id: 'obesidad', label: 'Obesidad', shape: { bodyFat: 0.92, fatDistribution: 'uniforme', glutes: 0.8, bust: 0.75 }, muscle: 1.1 },
  { id: 'torso_largo', label: 'Torso largo · piernas cortas', shape: { torsoLegBalance: 0.85 } },
  { id: 'piernas_largas', label: 'Piernas largas · torso corto', shape: { torsoLegBalance: -0.85 } },
];

const isWeightMode = (profile: ShapeProfile) => Number.isFinite(profile.body.shape?.weightKg);

/**
 * Pasa una forma «de aspecto» (bodyFat + músculo) al modo peso: calcula peso y % de grasa para este sujeto y resta a
 * busto/glúteos/tono el efecto que la composición les va a sumar (el cuerpo efectivo queda igual que el pedido).
 */
function shapeToWeightMode(profile: ShapeProfile, look: HumanBodyShapeConfig, muscle: number): HumanBodyShapeConfig {
  const subject = compositionSubjectFor(profile);
  const target = compositionForShapeTarget(subject, look.bodyFat, muscle);
  const comp = composeBody(subject, target.weightKg, target.bodyFatPercent);
  const dl = compositionShapeDeltas(comp, look.fatDistribution, subject);
  return {
    ...look,
    bodyFat: comp.shapeFat,
    bust: clamp(look.bust - dl.bust, 0, 1),
    bustFirmness: clamp(look.bustFirmness - dl.bustFirmness, 0, 1),
    glutes: clamp(look.glutes - dl.glutes, 0, 1),
    gluteTone: clamp(look.gluteTone - dl.gluteTone, 0, 1),
    weightKg: target.weightKg,
    bodyFatPercent: target.bodyFatPercent,
  };
}

/** Aplica un preset (Partial) sobre la forma efectiva del perfil (en el modo peso también fija peso y % de grasa). */
export function applyBodyShapePreset(profile: ShapeProfile, presetId: string): HumanBodyShapeConfig {
  const preset = BODY_SHAPE_PRESETS.find((p) => p.id === presetId);
  const base = defaultBodyShape(profile);
  const fem = isFeminineMesh(profile.body.baseMesh);
  const s = preset && preset.id !== 'natural' ? { ...base, ...preset.shape } : { ...base };
  // En hombres el «busto» es solo el pecho por grasa (los presets no les ponen busto femenino)
  if (!fem) s.bust = Math.min(base.bust, preset?.shape.bust ?? base.bust);
  if (!isWeightMode(profile)) return s;
  return shapeToWeightMode(profile, s, preset?.muscle ?? 1);
}

/**
 * Activa el modo peso + % de grasa conservando el aspecto actual (la grasa de forma y el músculo que implicaba la
 * complexión se convierten en kg y %).
 */
export function enableBodyComposition(profile: ShapeProfile): HumanBodyShapeConfig {
  if (isWeightMode(profile)) return resolveBodyShapeBase(profile);
  const look = resolveBodyShape(profile);
  const muscle = COMPLEXION_MUSCLE[profile.body.complexion] ?? 1;
  return shapeToWeightMode(profile, look, muscle);
}

/** Vuelve al modo por complexión conservando la grasa y los volúmenes efectivos. */
export function disableBodyComposition(profile: ShapeProfile): HumanBodyShapeConfig {
  const eff = resolveBodyShape(profile);
  const { weightKg: _w, bodyFatPercent: _b, ...rest } = eff;
  return rest;
}
