/**
 * HP2.2 — Editor de rostro por rasgos (estilo «crear un Sim»): cada rasgo (nariz, ojos, mandíbula…) ofrece tipos
 * predefinidos y sliders finos. Los rangos son los que la escultura/constructor admiten sin romper la cara (cada
 * parámetro expuesto mueve geometría real: lo verifica humanFaceFeaturePresets.test.ts).
 *
 * Nota: `face.jawLength` existe en el tipo pero el escultor no lo usa (lo cubre `chinLength`): no se expone.
 */
import type { HumanCharacterProfile, HumanEyeBrowConfig, HumanFaceSculptConfig } from './humanTypes';

type NumKeys<T> = { [K in keyof T]-?: NonNullable<T[K]> extends number ? K : never }[keyof T];
/** Parámetros opcionales: valor neutro cuando el perfil no lo tiene. */
const OPTIONAL_DEFAULTS: Partial<Record<string, number>> = {
  'face.browRidge': 1,
  'eyes.browHeight': 1,
  'face.skullLength': 1,
  'face.occiput': 1,
  'face.vaultHeight': 1,
  'face.foreheadSlope': 0,
};
export type FaceParamKey = `face.${NumKeys<HumanFaceSculptConfig>}` | `eyes.${NumKeys<HumanEyeBrowConfig>}`;

export interface FaceSliderDef {
  key: FaceParamKey;
  label: string;
  min: number;
  max: number;
  /** Solo en modo Pro. */
  pro?: boolean;
}

export type FacePresetValues = Partial<Record<FaceParamKey, number>> & {
  faceShape?: HumanFaceSculptConfig['faceShape'];
  browShape?: HumanEyeBrowConfig['browShape'];
};

export interface FaceFeaturePreset {
  id: string;
  label: string;
  values: FacePresetValues;
}

export type FaceFeatureId = 'forma' | 'craneo' | 'frente_pomulos' | 'nariz' | 'ojos' | 'cejas' | 'boca' | 'mandibula' | 'orejas';

export interface FaceFeatureDef {
  id: FaceFeatureId;
  label: string;
  sliders: FaceSliderDef[];
  presets: FaceFeaturePreset[];
}

const NEUTRAL_CONTOUR: Partial<Record<FaceParamKey, number>> = {
  'face.jawWidth': 1,
  'face.jawRoundness': 1,
  'face.cheekVolume': 1,
  'face.cheekboneHeight': 1,
  'face.chinLength': 1,
  'face.chinWidth': 1,
  'face.foreheadHeight': 1,
};
const shape = (faceShape: HumanFaceSculptConfig['faceShape'], v: Partial<Record<FaceParamKey, number>>): FacePresetValues => ({
  faceShape,
  ...NEUTRAL_CONTOUR,
  ...v,
});

export const FACE_FEATURES: readonly FaceFeatureDef[] = [
  {
    id: 'forma',
    label: 'Forma',
    sliders: [
      { key: 'face.headWidth', label: 'Ancho de cabeza', min: 0.84, max: 1.2 },
      { key: 'face.headHeight', label: 'Alto de cabeza', min: 0.86, max: 1.18, pro: true },
      { key: 'face.headDepth', label: 'Profundidad de cabeza', min: 0.86, max: 1.18, pro: true },
    ],
    presets: [
      // Las formas definen TODO el contorno (aplicar «Ovalado» tras «Corazón» deshace el corazón)
      { id: 'ovalado', label: 'Ovalado', values: shape('ovalado', {}) },
      { id: 'redondo', label: 'Redondo', values: shape('redondo', { 'face.jawRoundness': 1.5, 'face.cheekVolume': 1.12 }) },
      { id: 'cuadrado', label: 'Cuadrado', values: shape('cuadrado', { 'face.jawWidth': 1.14, 'face.jawRoundness': 0.6 }) },
      { id: 'alargado', label: 'Alargado', values: shape('alargado', { 'face.chinLength': 1.2 }) },
      {
        id: 'corazon',
        label: 'Corazón',
        values: shape('ovalado', { 'face.jawWidth': 0.86, 'face.chinWidth': 0.84, 'face.cheekVolume': 1.1, 'face.foreheadHeight': 1.08 }),
      },
      {
        id: 'diamante',
        label: 'Diamante',
        values: shape('ovalado', { 'face.cheekboneHeight': 1.18, 'face.cheekVolume': 1.16, 'face.jawWidth': 0.88, 'face.foreheadHeight': 0.94 }),
      },
    ],
  },
  {
    // dic-08: tipos de cráneo reales (índice cefálico, occipucio, bóveda, frente)
    id: 'craneo',
    label: 'Cráneo',
    sliders: [
      { key: 'face.skullLength', label: 'Corto y ancho ↔ largo y estrecho', min: 0.92, max: 1.24 },
      { key: 'face.occiput', label: 'Nuca plana ↔ occipucio prominente', min: 0, max: 2 },
      { key: 'face.vaultHeight', label: 'Coronilla baja ↔ alta', min: 0.86, max: 1.18 },
      { key: 'face.foreheadSlope', label: 'Frente abombada ↔ inclinada', min: -1, max: 1 },
    ],
    presets: [
      { id: 'mesocefalo', label: 'Mesocéfalo (medio)', values: { 'face.skullLength': 1.1, 'face.occiput': 1, 'face.vaultHeight': 1, 'face.foreheadSlope': 0 } },
      { id: 'dolicocefalo', label: 'Dolicocéfalo (largo)', values: { 'face.skullLength': 1.19, 'face.occiput': 1.5, 'face.vaultHeight': 0.97, 'face.foreheadSlope': 0.25 } },
      { id: 'braquicefalo', label: 'Braquicéfalo (ancho)', values: { 'face.skullLength': 1.03, 'face.occiput': 0.6, 'face.vaultHeight': 1.07, 'face.foreheadSlope': -0.2 } },
      { id: 'occipucio_prominente', label: 'Occipucio prominente', values: { 'face.occiput': 1.8 } },
      { id: 'nuca_plana', label: 'Nuca plana', values: { 'face.occiput': 0.15 } },
      { id: 'boveda_alta', label: 'Bóveda alta', values: { 'face.vaultHeight': 1.14 } },
      { id: 'frente_inclinada', label: 'Frente inclinada', values: { 'face.foreheadSlope': 0.8 } },
      { id: 'frente_abombada', label: 'Frente abombada', values: { 'face.foreheadSlope': -0.75 } },
    ],
  },
  {
    id: 'frente_pomulos',
    label: 'Frente y pómulos',
    sliders: [
      { key: 'face.foreheadHeight', label: 'Altura de frente', min: 0.8, max: 1.3 },
      { key: 'face.cheekboneHeight', label: 'Altura de pómulos', min: 0.7, max: 1.4 },
      { key: 'face.cheekVolume', label: 'Volumen de pómulos', min: 0.75, max: 1.3 },
    ],
    presets: [
      { id: 'equilibrado', label: 'Equilibrado', values: { 'face.foreheadHeight': 1, 'face.cheekboneHeight': 1, 'face.cheekVolume': 1 } },
      { id: 'pomulos_altos', label: 'Pómulos altos', values: { 'face.cheekboneHeight': 1.3, 'face.cheekVolume': 1.12 } },
      { id: 'pomulos_marcados', label: 'Pómulos marcados', values: { 'face.cheekboneHeight': 1.15, 'face.cheekVolume': 1.26 } },
      { id: 'pomulos_altos_huecos', label: 'Pómulos altos y hundidos', values: { 'face.cheekboneHeight': 1.3, 'face.cheekVolume': 0.82 } },
      { id: 'plano', label: 'Rostro plano', values: { 'face.cheekVolume': 0.8, 'face.cheekboneHeight': 0.95 } },
      { id: 'frente_alta', label: 'Frente alta', values: { 'face.foreheadHeight': 1.22 } },
      { id: 'frente_baja', label: 'Frente baja', values: { 'face.foreheadHeight': 0.84 } },
    ],
  },
  {
    id: 'nariz',
    label: 'Nariz',
    sliders: [
      { key: 'face.noseLength', label: 'Largo', min: 0.72, max: 1.35 },
      { key: 'face.noseWidth', label: 'Ancho', min: 0.72, max: 1.35 },
      { key: 'face.noseBridge', label: 'Dorso (cóncavo ↔ giba)', min: 0.7, max: 1.35 },
      { key: 'face.noseTip', label: 'Punta (proyección)', min: 0.72, max: 1.3 },
      { key: 'face.noseTilt', label: 'Inclinación (caída ↔ respingada)', min: -0.5, max: 1 },
      { key: 'face.noseHeight', label: 'Altura en la cara', min: 1, max: 1.4, pro: true },
    ],
    presets: [
      { id: 'recta', label: 'Recta', values: { 'face.noseLength': 1, 'face.noseWidth': 1, 'face.noseBridge': 1, 'face.noseTip': 1, 'face.noseTilt': 0.08 } },
      { id: 'respingada', label: 'Respingada', values: { 'face.noseLength': 0.92, 'face.noseWidth': 0.95, 'face.noseBridge': 0.8, 'face.noseTip': 0.96, 'face.noseTilt': 0.9 } },
      { id: 'aguilena', label: 'Aguileña', values: { 'face.noseLength': 1.12, 'face.noseWidth': 1, 'face.noseBridge': 1.32, 'face.noseTip': 1.06, 'face.noseTilt': -0.4 } },
      { id: 'ancha', label: 'Ancha', values: { 'face.noseLength': 1, 'face.noseWidth': 1.3, 'face.noseBridge': 0.95, 'face.noseTip': 1.08, 'face.noseTilt': 0.1 } },
      { id: 'chata', label: 'Chata', values: { 'face.noseLength': 0.88, 'face.noseWidth': 1.18, 'face.noseBridge': 0.82, 'face.noseTip': 0.78, 'face.noseTilt': 0.3 } },
      { id: 'fina', label: 'Fina', values: { 'face.noseLength': 1.04, 'face.noseWidth': 0.8, 'face.noseBridge': 1.05, 'face.noseTip': 0.95, 'face.noseTilt': 0.12 } },
    ],
  },
  {
    id: 'ojos',
    label: 'Ojos',
    sliders: [
      { key: 'eyes.eyeSize', label: 'Tamaño', min: 0.78, max: 1.35 },
      { key: 'eyes.eyeSpacing', label: 'Separación', min: 0.86, max: 1.16 },
      { key: 'eyes.eyeTilt', label: 'Inclinación (caídos ↔ rasgados)', min: -0.25, max: 0.3 },
      { key: 'eyes.eyelidOpenness', label: 'Apertura del párpado', min: 0.75, max: 1.15 },
      { key: 'eyes.eyeHeight', label: 'Altura en la cara', min: 0.75, max: 1.25, pro: true },
    ],
    presets: [
      { id: 'almendrados', label: 'Almendrados', values: { 'eyes.eyeSize': 1, 'eyes.eyeTilt': 0.1, 'eyes.eyelidOpenness': 0.95 } },
      { id: 'grandes', label: 'Grandes', values: { 'eyes.eyeSize': 1.22, 'eyes.eyeTilt': 0.04, 'eyes.eyelidOpenness': 1.08 } },
      { id: 'rasgados', label: 'Rasgados', values: { 'eyes.eyeSize': 0.95, 'eyes.eyeTilt': 0.24, 'eyes.eyelidOpenness': 0.84 } },
      // «Mirada de cazador»: inclinación positiva moderada, párpado superior poco visible y ojo hundido (con el arco
      // superciliar marcado de las cejas «baja y marcada»)
      { id: 'cazador', label: 'Mirada de cazador', values: { 'eyes.eyeSize': 0.9, 'eyes.eyeTilt': 0.12, 'eyes.eyelidOpenness': 0.8, 'eyes.eyeSpacing': 1 } },
      { id: 'caidos', label: 'Caídos', values: { 'eyes.eyeSize': 1, 'eyes.eyeTilt': -0.16, 'eyes.eyelidOpenness': 0.92 } },
      { id: 'juntos', label: 'Juntos', values: { 'eyes.eyeSpacing': 0.9 } },
      { id: 'separados', label: 'Separados', values: { 'eyes.eyeSpacing': 1.12 } },
    ],
  },
  {
    id: 'cejas',
    label: 'Cejas',
    sliders: [
      { key: 'eyes.browThickness', label: 'Grosor', min: 0.65, max: 1.45 },
      { key: 'face.browRidge', label: 'Hueso de la ceja (arco superciliar)', min: 0.4, max: 1.8 },
      { key: 'eyes.browHeight', label: 'Altura (baja ↔ alta)', min: 0.78, max: 1.25 },
    ],
    presets: [
      { id: 'recta', label: 'Recta', values: { browShape: 'recta', 'eyes.browThickness': 1 } },
      { id: 'baja_marcada', label: 'Baja y marcada', values: { browShape: 'recta', 'eyes.browThickness': 1.18, 'face.browRidge': 1.55, 'eyes.browHeight': 0.82 } },
      { id: 'arqueada', label: 'Arqueada', values: { browShape: 'arqueada', 'eyes.browThickness': 1 } },
      { id: 'gruesa', label: 'Gruesa', values: { browShape: 'gruesa', 'eyes.browThickness': 1.3 } },
      { id: 'suave', label: 'Suave', values: { browShape: 'suave', 'eyes.browThickness': 0.86 } },
      { id: 'fina', label: 'Fina', values: { browShape: 'arqueada', 'eyes.browThickness': 0.7 } },
    ],
  },
  {
    id: 'boca',
    label: 'Boca y labios',
    sliders: [
      { key: 'face.mouthWidth', label: 'Ancho de boca', min: 0.75, max: 1.35 },
      { key: 'face.lipThickness', label: 'Grosor de labios', min: 0.75, max: 1.35 },
      { key: 'face.mouthCorners', label: 'Comisuras (seria ↔ sonriente)', min: -0.6, max: 0.6 },
      { key: 'face.mouthHeight', label: 'Altura en la cara', min: 0.75, max: 1.25, pro: true },
    ],
    presets: [
      { id: 'equilibrada', label: 'Equilibrada', values: { 'face.mouthWidth': 1, 'face.lipThickness': 1, 'face.mouthCorners': 0 } },
      { id: 'finos', label: 'Labios finos', values: { 'face.lipThickness': 0.78 } },
      { id: 'carnosos', label: 'Labios carnosos', values: { 'face.lipThickness': 1.3 } },
      { id: 'ancha', label: 'Boca ancha', values: { 'face.mouthWidth': 1.22 } },
      { id: 'pequena', label: 'Boca pequeña', values: { 'face.mouthWidth': 0.84, 'face.lipThickness': 1.05 } },
      { id: 'sonriente', label: 'Sonrisa natural', values: { 'face.mouthCorners': 0.3 } },
      { id: 'seria', label: 'Seria', values: { 'face.mouthCorners': -0.25 } },
    ],
  },
  {
    id: 'mandibula',
    label: 'Mandíbula y mentón',
    sliders: [
      { key: 'face.jawWidth', label: 'Ancho de mandíbula', min: 0.78, max: 1.24 },
      { key: 'face.jawRoundness', label: 'Ángulo (marcado ↔ redondo)', min: 0.3, max: 2 },
      { key: 'face.chinLength', label: 'Largo del mentón', min: 0.5, max: 1.6 },
      { key: 'face.chinWidth', label: 'Ancho del mentón', min: 0.75, max: 1.3 },
      { key: 'face.chinProjection', label: 'Proyección del mentón', min: 0.6, max: 1.45 },
    ],
    presets: [
      { id: 'suave', label: 'Suave', values: { 'face.jawWidth': 0.92, 'face.jawRoundness': 1.3, 'face.chinWidth': 0.95, 'face.chinProjection': 0.95, 'face.chinLength': 0.9 } },
      { id: 'marcada', label: 'Marcada', values: { 'face.jawWidth': 1.18, 'face.jawRoundness': 0.6, 'face.chinWidth': 1.15, 'face.chinProjection': 1.08, 'face.chinLength': 1 } },
      { id: 'cincelada', label: 'Cincelada', values: { 'face.jawWidth': 1.2, 'face.jawRoundness': 0.38, 'face.chinWidth': 1.12, 'face.chinProjection': 1.22, 'face.chinLength': 1.08 } },
      { id: 'en_v', label: 'En V', values: { 'face.jawWidth': 0.84, 'face.jawRoundness': 1, 'face.chinWidth': 0.82, 'face.chinProjection': 1.05, 'face.chinLength': 1.15 } },
      { id: 'redonda', label: 'Ancha y redonda', values: { 'face.jawWidth': 1.15, 'face.jawRoundness': 1.6, 'face.chinWidth': 1.08, 'face.chinProjection': 0.95, 'face.chinLength': 0.9 } },
      { id: 'menton_prominente', label: 'Mentón prominente', values: { 'face.chinProjection': 1.35, 'face.chinLength': 1.2 } },
      { id: 'menton_retraido', label: 'Mentón retraído', values: { 'face.chinProjection': 0.7, 'face.chinLength': 0.85 } },
    ],
  },
  {
    id: 'orejas',
    label: 'Orejas',
    sliders: [
      { key: 'face.earSize', label: 'Tamaño', min: 0.75, max: 1.32 },
      { key: 'face.earProtrusion', label: 'Separación de la cabeza', min: 0.5, max: 1.6 },
      { key: 'face.earHeight', label: 'Altura', min: 0.6, max: 1.4, pro: true },
    ],
    presets: [
      { id: 'normales', label: 'Normales', values: { 'face.earSize': 1, 'face.earProtrusion': 1, 'face.earHeight': 1 } },
      { id: 'pegadas', label: 'Pegadas', values: { 'face.earProtrusion': 0.6 } },
      { id: 'salidas', label: 'Salidas', values: { 'face.earProtrusion': 1.5 } },
      { id: 'pequenas', label: 'Pequeñas', values: { 'face.earSize': 0.85 } },
      { id: 'grandes', label: 'Grandes', values: { 'face.earSize': 1.2 } },
    ],
  },
];

export function getFaceFeature(id: FaceFeatureId): FaceFeatureDef {
  const f = FACE_FEATURES.find((x) => x.id === id);
  if (!f) throw new Error(`rasgo desconocido: ${id}`);
  return f;
}

const sliderFor = (key: FaceParamKey): FaceSliderDef | undefined => {
  for (const f of FACE_FEATURES) for (const s of f.sliders) if (s.key === key) return s;
  return undefined;
};

export function getFaceParam(profile: HumanCharacterProfile, key: FaceParamKey): number {
  const [group, field] = key.split('.') as ['face' | 'eyes', string];
  const v = (profile[group] as unknown as Record<string, unknown>)[field];
  return typeof v === 'number' ? v : (OPTIONAL_DEFAULTS[key] ?? NaN);
}

/** Fija un parámetro (limitado al rango de su slider, si lo tiene). */
export function setFaceParam(draft: HumanCharacterProfile, key: FaceParamKey, value: number): void {
  const [group, field] = key.split('.') as ['face' | 'eyes', string];
  const s = sliderFor(key);
  const v = s ? Math.min(s.max, Math.max(s.min, value)) : value;
  (draft[group] as unknown as Record<string, number>)[field] = v;
}

/** Aplica un tipo de rasgo sobre el perfil (solo toca los parámetros que el tipo define). */
export function applyFaceFeaturePreset(draft: HumanCharacterProfile, featureId: FaceFeatureId, presetId: string): void {
  const p = getFaceFeature(featureId).presets.find((x) => x.id === presetId);
  if (!p) throw new Error(`tipo desconocido: ${featureId}/${presetId}`);
  const { faceShape, browShape, ...nums } = p.values;
  if (faceShape) draft.face.faceShape = faceShape;
  if (browShape) draft.eyes.browShape = browShape;
  for (const [k, v] of Object.entries(nums) as [FaceParamKey, number][]) setFaceParam(draft, k, v);
}

/** Tipo activo del rasgo: el MÁS ESPECÍFICO (más parámetros) cuyos valores coinciden con el perfil (tol. 0.015). */
export function activeFaceFeaturePreset(profile: HumanCharacterProfile, featureId: FaceFeatureId): string | null {
  let best: string | null = null;
  let bestN = -1;
  for (const p of getFaceFeature(featureId).presets) {
    const { faceShape, browShape, ...nums } = p.values;
    if (faceShape && profile.face.faceShape !== faceShape) continue;
    if (browShape && profile.eyes.browShape !== browShape) continue;
    let ok = true;
    for (const [k, v] of Object.entries(nums) as [FaceParamKey, number][]) {
      if (Math.abs(getFaceParam(profile, k) - v) > 0.015) {
        ok = false;
        break;
      }
    }
    const n = Object.keys(p.values).length;
    if (ok && n > bestN) {
      best = p.id;
      bestN = n;
    }
  }
  return best;
}

/**
 * Variación aleatoria plausible de un rasgo: cada slider se mueve dentro del 60 % central de su rango, alrededor del
 * valor actual (no salta a extremos). `rand` inyectable para pruebas/determinismo.
 */
export function randomizeFaceFeature(draft: HumanCharacterProfile, featureId: FaceFeatureId, rand: () => number = Math.random): void {
  for (const s of getFaceFeature(featureId).sliders) {
    const mid = (s.min + s.max) / 2;
    const half = ((s.max - s.min) / 2) * 0.6;
    const cur = getFaceParam(draft, s.key);
    const base = Number.isFinite(cur) ? cur * 0.4 + mid * 0.6 : mid;
    setFaceParam(draft, s.key, Math.min(mid + half, Math.max(mid - half, base + (rand() * 2 - 1) * half)));
  }
}

// ── HP2.3: arquetipos de rostro (combinaciones de tipos de rasgo) ─────────────────────────────────────────────────
/**
 * Arquetipo = un tipo por rasgo. Sirve para que el elenco NO sea una copia de Elena/Daniel (antes toda malla base
 * clonaba su cara) y como punto de partida rápido en el editor. Se combina con la edad facial (humanFaceAge): el mismo
 * arquetipo da un niño, un adulto o una persona mayor coherentes.
 */
export interface FaceArchetype {
  id: string;
  label: string;
  picks: Partial<Record<FaceFeatureId, string>>;
}

export const FACE_ARCHETYPES: readonly FaceArchetype[] = [
  { id: 'ovalado_suave', label: 'Ovalado suave', picks: { forma: 'ovalado', frente_pomulos: 'equilibrado', nariz: 'recta', ojos: 'almendrados', cejas: 'suave', boca: 'equilibrada', mandibula: 'suave' } },
  { id: 'redondo_dulce', label: 'Redondo dulce', picks: { forma: 'redondo', frente_pomulos: 'plano', nariz: 'respingada', ojos: 'grandes', cejas: 'arqueada', boca: 'pequena', mandibula: 'redonda' } },
  { id: 'cuadrado_firme', label: 'Cuadrado firme', picks: { forma: 'cuadrado', frente_pomulos: 'pomulos_marcados', nariz: 'ancha', ojos: 'rasgados', cejas: 'gruesa', boca: 'finos', mandibula: 'marcada' } },
  { id: 'corazon_vivo', label: 'Corazón expresivo', picks: { forma: 'corazon', frente_pomulos: 'pomulos_altos', nariz: 'fina', ojos: 'grandes', cejas: 'arqueada', boca: 'carnosos', mandibula: 'en_v' } },
  { id: 'alargado_sereno', label: 'Alargado sereno', picks: { forma: 'alargado', frente_pomulos: 'frente_alta', nariz: 'aguilena', ojos: 'caidos', cejas: 'recta', boca: 'seria', mandibula: 'menton_prominente' } },
  { id: 'diamante_marcado', label: 'Diamante marcado', picks: { forma: 'diamante', frente_pomulos: 'pomulos_marcados', nariz: 'recta', ojos: 'rasgados', cejas: 'fina', boca: 'ancha', mandibula: 'marcada' } },
  { id: 'chato_amable', label: 'Amable chato', picks: { forma: 'redondo', frente_pomulos: 'frente_baja', nariz: 'chata', ojos: 'separados', cejas: 'suave', boca: 'sonriente', mandibula: 'suave' } },
  { id: 'fino_elegante', label: 'Fino elegante', picks: { forma: 'ovalado', frente_pomulos: 'pomulos_altos', nariz: 'fina', ojos: 'almendrados', cejas: 'fina', boca: 'finos', mandibula: 'menton_retraido' } },
  // dic-08 (pedido del usuario: «un wey guapo, mandíbula marcada, mirada de cazador»)
  { id: 'galan_cincelado', label: 'Galán cincelado', picks: { forma: 'cuadrado', frente_pomulos: 'pomulos_altos_huecos', nariz: 'recta', ojos: 'cazador', cejas: 'baja_marcada', boca: 'seria', mandibula: 'cincelada' } },
];

/** Aplica un arquetipo completo (cada rasgo con su tipo). Los rasgos que el arquetipo no nombra no se tocan. */
export function applyFaceArchetype(draft: HumanCharacterProfile, archetypeId: string): void {
  const a = FACE_ARCHETYPES.find((x) => x.id === archetypeId);
  if (!a) throw new Error(`arquetipo desconocido: ${archetypeId}`);
  for (const [feature, preset] of Object.entries(a.picks) as [FaceFeatureId, string][]) {
    if (FACE_FEATURES.some((f) => f.id === feature && f.presets.some((p) => p.id === preset))) {
      applyFaceFeaturePreset(draft, feature, preset);
    }
  }
}
