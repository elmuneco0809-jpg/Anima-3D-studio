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
import { isAdultBody, resolveFacialAge } from './humanFaceAge';
import { bodyDefinitionFrom, type BodyDefinition } from './humanMuscleRelief';
import { regionalFat } from './humanFatDistribution';
import { limbToneFor } from './humanLimbAnatomy';
import {
  COMPLEXION_MUSCLE,
  composeBody,
  compositionReference,
  ratioFromShapeFat,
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

/**
 * Complexión que cuenta para la forma: con peso + % de grasa o con masa muscular explícita (`shape.muscle`, HBD 4.1)
 * la complexión ya no decide (la composición manda) y se mide todo desde la referencia «promedio».
 */
export function shapeComplexion(profile: ShapeProfile): HumanComplexionId {
  const s = profile.body.shape;
  return Number.isFinite(s?.weightKg) || Number.isFinite(s?.muscle) ? 'promedio' : profile.body.complexion;
}

/** Forma por defecto (sin `body.shape`): coherente con la complexión, el género y la edad. */
export function defaultBodyShape(profile: ShapeProfile): HumanBodyShapeConfig {
  const fem = isFeminineMesh(profile.body.baseMesh);
  const age = resolveFacialAge(profile);
  const adult = 1 - age.childness;
  // Con peso + % de grasa (humanBodyComposition) la complexión no decide: la composición manda.
  const c = shapeComplexion(profile);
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
  // HBD 4.1 (UI por categorías): en niños y adolescentes el busto y los glúteos nunca superan lo que da su edad
  // (presets, tipos de cuerpo o perfiles guardados no pueden darles formas adultas).
  if (!isAdultBody(profile)) {
    out.bust = Math.min(out.bust, d.bust);
    out.glutes = Math.min(out.glutes, d.glutes);
  }
  if (Number.isFinite(s.weightKg)) out.weightKg = s.weightKg;
  if (Number.isFinite(s.bodyFatPercent)) out.bodyFatPercent = s.bodyFatPercent;
  // HBD 4.1: composición (sin peso) y forma local
  const opt = (v: number | undefined, a: number, b: number) => (Number.isFinite(v) ? clamp(v as number, a, b) : undefined);
  const extra = {
    muscle: opt(s.muscle, 0.6, 1.7),
    definitionBias: opt(s.definitionBias, -1, 1),
    softness: opt(s.softness, 0, 1),
    robustness: opt(s.robustness, -1, 1),
    ribcage: opt(s.ribcage, -1, 1),
    abdomen: opt(s.abdomen, -1, 1),
    lowerAbdomen: opt(s.lowerAbdomen, -1, 1),
  };
  for (const [k, v] of Object.entries(extra)) if (v !== undefined) (out as unknown as Record<string, number>)[k] = v;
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

/** Multiplicadores de medidas por la grasa (regional) respecto a la que ya trae la complexión, y por la forma local. */
export interface BodyShapeMeasureMuls {
  waistW: number;
  waistD: number;
  chestW: number;
  chestD: number;
  pelvisW: number;
  /** Parte ÓSEA del ancho de pelvis (sin grasa): fija las articulaciones de la cadera. */
  pelvisBone: number;
  pelvisD: number;
  thighR: number;
  calfR: number;
  upperArmR: number;
  forearmR: number;
  neckR: number;
  /** Fracción de pierna (equilibrio torso↔piernas). */
  legFrac: number;
  /** Estructura ósea (robustez): hombros, manos, pies. */
  shoulder: number;
  hand: number;
  foot: number;
}

export interface MeasureSubject {
  feminine: boolean;
  childness: number;
  seniority: number;
}

/**
 * HBD 4.1: la grasa se reparte por REGIONES según sexo, edad y patrón (humanFatDistribution): en hombres sobre todo
 * abdomen, cintura, pecho y cuello; en mujeres caderas, glúteos, muslos, abdomen bajo y brazos. Calibrado con
 * perímetros reales (mujer 60→90 kg ≈ cintura ×1.39, cadera ×1.24, muslo ×1.18, brazo ×1.33). El pecho femenino por
 * grasa va al busto (volumen blando), no al ancho del tórax.
 */
export function bodyShapeMeasureMuls(
  shape: HumanBodyShapeConfig,
  complexion: HumanComplexionId,
  subject: MeasureSubject = { feminine: false, childness: 0, seniority: 0 }
): BodyShapeMeasureMuls {
  const r = regionalFat(shape, subject.feminine, subject.childness, subject.seniority, COMPLEXION_BASE_FAT[complexion]);
  const fem = subject.feminine ? 1 : 0;
  const chestFat = r.chest * (1 - 0.5 * fem);
  const rib = shape.ribcage ?? 0;
  const rob = shape.robustness ?? 0;
  // Saturación suave del tronco: con obesidad severa la cintura no puede seguir creciendo lineal (antes ×2 de ancho →
  // «llanta»); real: perímetro ×1.6–1.7, con la profundidad creciendo más que el ancho. Sin efecto con poca grasa.
  const sat = (x: number) => (x > 0 ? x / (1 + 0.4 * x) : x);
  return {
    waistW: (1 + 1.1 * sat(0.6 * r.waist + 0.4 * r.flanks)) * (1 + 0.025 * rib),
    waistD: 1 + 1.2 * sat(0.6 * r.abdomen + 0.25 * r.lowerAbdomen + 0.15 * r.back),
    // r2: en el hombre obeso el pecho (145 cm) superaba a la cintura (119 cm): real, la panza es el perímetro mayor
    // (pecho ≈126, cintura ≈122). El volumen del pecho masculino por grasa va al lóbulo blando, no al tórax.
    chestW: (1 + 0.3 * chestFat) * (1 + 0.05 * rib) * (1 + 0.05 * rob),
    chestD: (1 + 0.45 * chestFat) * (1 + 0.04 * rib) * (1 + 0.04 * rob),
    pelvisW: (1 + 0.7 * r.hips) * (1 + 0.05 * rob),
    pelvisBone: 1 + 0.05 * rob,
    pelvisD: 1 + 0.35 * r.hips + 0.25 * r.glutes,
    thighR: 1 + 0.6 * r.thighs,
    calfR: 1 + 0.9 * r.calves,
    upperArmR: 1 + 0.85 * r.arms,
    forearmR: (1 + 0.43 * r.arms) * (1 + 0.05 * rob),
    neckR: (1 + 0.6 * r.neck) * (1 + 0.07 * rob),
    legFrac: 1 - 0.085 * shape.torsoLegBalance,
    shoulder: 1 + 0.07 * rob,
    hand: 1 + 0.06 * rob,
    foot: 1 + 0.04 * rob,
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
  if (!preset || preset.id === 'natural') return applyBodyLook(profile, {});
  // Sin modo peso estos presets clásicos se combinan con la complexión (no fijan músculo: compatibilidad)
  return applyBodyLook(profile, preset.shape, isWeightMode(profile) ? preset.muscle : undefined);
}

/**
 * Aplica un ASPECTO (forma parcial + masa muscular relativa) sobre la forma por defecto del perfil. Sin modo peso el
 * músculo se guarda en `shape.muscle` (si se pide); con peso + % de grasa se convierte en kg y % (la composición
 * manda). Fuente común de los presets de forma y de los tipos de cuerpo por sexo (humanBodyPresets).
 */
export function applyBodyLook(profile: ShapeProfile, look: Partial<HumanBodyShapeConfig>, muscle?: number): HumanBodyShapeConfig {
  const base = defaultBodyShape(profile);
  const fem = isFeminineMesh(profile.body.baseMesh);
  const s: HumanBodyShapeConfig = { ...base, ...look };
  delete s.weightKg;
  delete s.bodyFatPercent;
  // En hombres el «busto» es solo el pecho por grasa (los presets no les ponen busto femenino)
  if (!fem) s.bust = Math.min(base.bust, look.bust ?? base.bust);
  if (!isWeightMode(profile)) {
    if (muscle !== undefined) s.muscle = clamp(muscle, 0.6, 1.7);
    else delete s.muscle;
    return s;
  }
  const { muscle: _m, ...rest } = s;
  return shapeToWeightMode(profile, rest, muscle ?? 1);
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

/**
 * Músculo, grasa y definición visibles del perfil (fuente única para el relieve muscular de torso y extremidades).
 * Con peso + % de grasa sale de la composición; sin él, de la complexión (músculo) y de la grasa de la forma.
 */
export function resolveBodyDefinition(profile: ShapeProfile): BodyDefinition {
  const subject = compositionSubjectFor(profile);
  const shape = resolveBodyShape(profile);
  // Sesgo de definición: cada unidad equivale a ~6 puntos de % de grasa en los umbrales de definición/abdominales
  const bias = 6 * (shape.definitionBias ?? 0);
  const comp = computeBodyComposition(profile);
  if (comp) {
    return bodyDefinitionFrom({ ...subject, muscle: comp.muscle, fatRatio: comp.fatRatio, bodyFatPercent: comp.bodyFatPercent - bias });
  }
  const ref = compositionReference(subject);
  const muscle = shapeMuscle(profile);
  const fatRatio = ratioFromShapeFat(shape.bodyFat);
  const fmi = fatRatio * ref.fmi;
  const ffmi = muscle * ref.ffmi;
  return bodyDefinitionFrom({ ...subject, muscle, fatRatio, bodyFatPercent: (100 * fmi) / (fmi + ffmi) - bias });
}

/** Masa muscular relativa sin modo peso: la explícita (`shape.muscle`) o la que implica la complexión. */
export function shapeMuscle(profile: ShapeProfile): number {
  const m = profile.body.shape?.muscle;
  return Number.isFinite(m) ? clamp(m as number, 0.6, 1.7) : (COMPLEXION_MUSCLE[profile.body.complexion] ?? 1);
}

/**
 * Tono y suavidad de brazos/piernas (fuente única para el constructor): de la composición real con peso; de la
 * composición «virtual» (grasa de forma + `shape.muscle`) si hay músculo explícito; si no, de la complexión. La
 * suavidad explícita (`shape.softness`) manda sobre la derivada.
 */
export function resolveBodyTone(profile: ShapeProfile): { tone: number; softness: number } {
  const subject = compositionSubjectFor(profile);
  const s = profile.body.shape;
  let out: { tone: number; softness: number };
  const comp = computeBodyComposition(profile);
  if (comp) out = { tone: comp.tone, softness: comp.softness };
  else if (Number.isFinite(s?.muscle)) {
    const shape = resolveBodyShape(profile);
    const t = compositionForShapeTarget(subject, shape.bodyFat, shapeMuscle(profile));
    const c = composeBody(subject, t.weightKg, t.bodyFatPercent);
    out = { tone: c.tone, softness: c.softness };
  } else out = limbToneFor(profile.body.complexion, subject);
  if (Number.isFinite(s?.softness)) out = { ...out, softness: clamp(s!.softness as number, 0, 1) };
  return out;
}
