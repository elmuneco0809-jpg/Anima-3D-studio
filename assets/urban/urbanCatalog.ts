import {
  CHARACTER_CONFIG_FORMAT,
  CHARACTER_CONFIG_SCHEMA_VERSION,
  type BodyBuildId,
  type BodyTemplateId,
  type CharacterConfig,
  type HairStyleId,
} from '../characters/characterConfig';
import {
  OUTFIT_CONFIG_FORMAT,
  OUTFIT_CONFIG_SCHEMA_VERSION,
  createDefaultSlotEntry,
  type OutfitConfig,
} from '../wardrobe/outfitConfig';

export const URBAN_EXPANSION_VERSION = '1.0.0' as const;

// ─────────────────────────────────────────────────────────────────────────────
// 1. MODULAR 5-SECTOR MODERN CITY
// ─────────────────────────────────────────────────────────────────────────────
export type CitySectorId =
  | 'sector_a_residencial'
  | 'sector_b_centro'
  | 'sector_c_hospitalario'
  | 'sector_d_comercial'
  | 'sector_e_infraestructura';

export interface CitySectorMeta {
  id: CitySectorId;
  code: string;
  label: string;
  shortLabel: string;
  description: string;
  centerWorld: [number, number, number];
}

export const CITY_SECTORS: readonly CitySectorMeta[] = [
  {
    id: 'sector_a_residencial',
    code: 'Sector A',
    label: 'Sector A — Zona residencial',
    shortLabel: 'Residencial',
    description: 'Edificios de apartamentos con ventanas iluminables, entradas, patios, farolas, aceras y árboles.',
    centerWorld: [-16, 0, -14],
  },
  {
    id: 'sector_b_centro',
    code: 'Sector B',
    label: 'Sector B — Centro urbano',
    shortLabel: 'Centro',
    description: 'Torres modernas, avenidas principales, cruces con semáforos funcionales y plazas.',
    centerWorld: [0, 0, -16],
  },
  {
    id: 'sector_c_hospitalario',
    code: 'Sector C',
    label: 'Sector C — Zona hospitalaria',
    shortLabel: 'Hospital',
    description: 'Hospital modular con acceso de urgencias iluminado, estacionamiento y ambulancias.',
    centerWorld: [16, 0, -14],
  },
  {
    id: 'sector_d_comercial',
    code: 'Sector D',
    label: 'Sector D — Zona comercial',
    shortLabel: 'Comercial',
    description: 'Supermercado, cafeterías, tiendas, vitrinas iluminables y letreros nocturnos.',
    centerWorld: [-15, 0, 14],
  },
  {
    id: 'sector_e_infraestructura',
    code: 'Sector E',
    label: 'Sector E — Infraestructura',
    shortLabel: 'Infraest.',
    description: 'Puentes elevados, postes eléctricos, pasos peatonales y silueta urbana de fondo.',
    centerWorld: [15, 0, 14],
  },
];

export type ActiveCitySectorsMap = Record<CitySectorId, boolean>;

export function createAllCitySectorsEnabled(): ActiveCitySectorsMap {
  return {
    sector_a_residencial: true,
    sector_b_centro: true,
    sector_c_hospitalario: true,
    sector_d_comercial: true,
    sector_e_infraestructura: true,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. CITY EVOLUTION STATES (5 NON-DAY-BOUND PRESETS + 9 GRANULAR PARAMS)
// ─────────────────────────────────────────────────────────────────────────────
export type CityEvolutionStateId =
  | 'normalidad'
  | 'actividad_nocturna'
  | 'agotamiento_colectivo'
  | 'disrupcion_social'
  | 'ciudad_silenciosa';

export interface CityEnvironmentParams {
  trafficDensity: number;
  pedestrianDensity: number;
  lightsIntensity: number;
  windowLightsRatio: number;
  cleanliness: number;
  abandonedVehicles: number;
  emergencyPresence: number;
  publicServiceStatus: number;
  activityLevel: number;
}

export interface CityEvolutionPresetMeta {
  id: CityEvolutionStateId;
  code: string;
  label: string;
  shortLabel: string;
  description: string;
  params: CityEnvironmentParams;
}

export const CITY_EVOLUTION_STATES: readonly CityEvolutionPresetMeta[] = [
  {
    id: 'normalidad',
    code: 'Estado 01',
    label: 'Normalidad',
    shortLabel: 'Normalidad',
    description: 'Actividad urbana regular, calles limpias, tráfico fluido y servicios operativos.',
    params: {
      trafficDensity: 0.72,
      pedestrianDensity: 0.68,
      lightsIntensity: 0.9,
      windowLightsRatio: 0.42,
      cleanliness: 0.95,
      abandonedVehicles: 0.0,
      emergencyPresence: 0.12,
      publicServiceStatus: 1.0,
      activityLevel: 0.85,
    },
  },
  {
    id: 'actividad_nocturna',
    code: 'Estado 02',
    label: 'Actividad nocturna inusual',
    shortLabel: 'Nocturna',
    description: 'Ventanas encendidas, comercios abiertos y circulación inesperada de madrugada.',
    params: {
      trafficDensity: 0.64,
      pedestrianDensity: 0.62,
      lightsIntensity: 1.0,
      windowLightsRatio: 0.92,
      cleanliness: 0.84,
      abandonedVehicles: 0.05,
      emergencyPresence: 0.35,
      publicServiceStatus: 0.92,
      activityLevel: 0.88,
    },
  },
  {
    id: 'agotamiento_colectivo',
    code: 'Estado 03',
    label: 'Agotamiento colectivo',
    shortLabel: 'Agotamiento',
    description: 'Congestión lenta, fatiga generalizada en aceras, servicios tensos y más emergencias.',
    params: {
      trafficDensity: 0.82,
      pedestrianDensity: 0.52,
      lightsIntensity: 0.78,
      windowLightsRatio: 0.78,
      cleanliness: 0.56,
      abandonedVehicles: 0.25,
      emergencyPresence: 0.68,
      publicServiceStatus: 0.62,
      activityLevel: 0.54,
    },
  },
  {
    id: 'disrupcion_social',
    code: 'Estado 04',
    label: 'Disrupción social',
    shortLabel: 'Disrupción',
    description: 'Semáforos irregulares o apagados, autos abandonados, residuos en aceras y desorden.',
    params: {
      trafficDensity: 0.44,
      pedestrianDensity: 0.34,
      lightsIntensity: 0.48,
      windowLightsRatio: 0.52,
      cleanliness: 0.24,
      abandonedVehicles: 0.76,
      emergencyPresence: 0.85,
      publicServiceStatus: 0.28,
      activityLevel: 0.32,
    },
  },
  {
    id: 'ciudad_silenciosa',
    code: 'Estado 05',
    label: 'Ciudad silenciosa / semivacía',
    shortLabel: 'Silenciosa',
    description: 'Avenidas casi vacías, vehículos inmóviles, pocas luces activas y quietud inquietante.',
    params: {
      trafficDensity: 0.16,
      pedestrianDensity: 0.12,
      lightsIntensity: 0.32,
      windowLightsRatio: 0.22,
      cleanliness: 0.18,
      abandonedVehicles: 0.92,
      emergencyPresence: 0.4,
      publicServiceStatus: 0.14,
      activityLevel: 0.12,
    },
  },
];

export function getCityEvolutionPreset(id: CityEvolutionStateId): CityEvolutionPresetMeta {
  return CITY_EVOLUTION_STATES.find((p) => p.id === id) ?? CITY_EVOLUTION_STATES[0];
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. 6 ON-DEMAND NARRATIVE INTERIORS + HOME/SUPERMARKET CONTROLS
// ─────────────────────────────────────────────────────────────────────────────
export type NarrativeStageMode = 'ciudad_exterior' | 'interior' | 'ciencia_cerebro';

export type NarrativeInteriorId =
  | 'vivienda_daniel_elena'
  | 'hospital'
  | 'estudio_noticias'
  | 'laboratorio_cientifico'
  | 'supermercado'
  | 'pasillo_oscuro';

export interface NarrativeInteriorMeta {
  id: NarrativeInteriorId;
  label: string;
  shortLabel: string;
  description: string;
  sectorLink: CitySectorId;
  defaultCameraPos: [number, number, number];
  defaultCameraTarget: [number, number, number];
}

export const NARRATIVE_INTERIORS: readonly NarrativeInteriorMeta[] = [
  {
    id: 'vivienda_daniel_elena',
    label: 'Vivienda de Daniel y Elena',
    shortLabel: 'Vivienda',
    description: 'Dormitorio con cama doble, reloj 03:00, lámparas, puerta articulada, sala con TV 3D funcional y cocina.',
    sectorLink: 'sector_a_residencial',
    defaultCameraPos: [2.1, 1.48, 2.55],
    defaultCameraTarget: [-0.05, 0.96, -0.35],
  },
  {
    id: 'hospital',
    label: 'Hospital',
    shortLabel: 'Hospital',
    description: 'Recepción, sala de espera, pasillo iluminado, consultorio con camilla y monitor clínico.',
    sectorLink: 'sector_c_hospitalario',
    defaultCameraPos: [2.5, 1.58, 3.1],
    defaultCameraTarget: [0.0, 1.05, -0.3],
  },
  {
    id: 'estudio_noticias',
    label: 'Estudio de noticias',
    shortLabel: 'Noticias',
    description: 'Set con escritorio, iluminación televisiva, cámara 3D y pantalla conectada a emisión ficticia.',
    sectorLink: 'sector_b_centro',
    defaultCameraPos: [0.2, 1.65, 3.8],
    defaultCameraTarget: [0.0, 1.25, -1.2],
  },
  {
    id: 'laboratorio_cientifico',
    label: 'Laboratorio científico',
    shortLabel: 'Laboratorio',
    description: 'Mesas de análisis, microscopios, estanterías con muestras y monitores de sueño.',
    sectorLink: 'sector_c_hospitalario',
    defaultCameraPos: [2.6, 1.65, 3.2],
    defaultCameraTarget: [0.0, 1.1, -0.5],
  },
  {
    id: 'supermercado',
    label: 'Supermercado',
    shortLabel: 'Supermercado',
    description: 'Pasillos, estanterías con stock paramétrico 0–100%, caja registradora y vitrinas.',
    sectorLink: 'sector_d_comercial',
    defaultCameraPos: [0.4, 1.75, 4.4],
    defaultCameraTarget: [0.0, 1.1, -1.5],
  },
  {
    id: 'pasillo_oscuro',
    label: 'Pasillo nocturno / oscuro',
    shortLabel: 'Pasillo',
    description: 'Pasillo residencial con lámpara cálida, puertas y percepción subjetiva estrictamente acotada a POV.',
    sectorLink: 'sector_a_residencial',
    defaultCameraPos: [0.0, 1.48, 3.5],
    defaultCameraTarget: [0.0, 1.25, -3.5],
  },
];

export interface HomeInteriorControls {
  interiorLightLevel: number;
  clutterLevel: number;
  doorOpen: number;
  curtainsOpen: number;
  tvOn: boolean;
  appliancesOn: boolean;
  objectLayoutShift: number;
}

export function createDefaultHomeControls(): HomeInteriorControls {
  return {
    interiorLightLevel: 0.45,
    clutterLevel: 0.15,
    doorOpen: 0.2,
    curtainsOpen: 0.35,
    tvOn: true,
    appliancesOn: true,
    objectLayoutShift: 0,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. 8 REUSABLE URBAN WARDROBES + 13 URBAN CHARACTER ARCHETYPES
// ─────────────────────────────────────────────────────────────────────────────
export type UrbanWardrobePresetId =
  | 'pijama'
  | 'ropa_domestica'
  | 'ropa_urbana'
  | 'bata_medica'
  | 'uniforme_sanitario'
  | 'uniforme_emergencia'
  | 'ropa_formal'
  | 'ropa_trabajo';

export interface UrbanWardrobePresetMeta {
  id: UrbanWardrobePresetId;
  label: string;
  shortLabel: string;
  description: string;
}

export const URBAN_WARDROBE_PRESETS: readonly UrbanWardrobePresetMeta[] = [
  { id: 'pijama', label: 'Pijama nocturno', shortLabel: 'Pijama', description: 'Camisa y pantalón de pijama con pantuflas.' },
  { id: 'ropa_domestica', label: 'Ropa doméstica cómoda', shortLabel: 'Doméstica', description: 'Bata o sudadera de casa y pantalón suave.' },
  { id: 'ropa_urbana', label: 'Ropa urbana cotidiana', shortLabel: 'Urbana', description: 'Sudadera casual, mezclilla y tenis deportivos.' },
  { id: 'bata_medica', label: 'Bata médica clínica', shortLabel: 'Bata médica', description: 'Bata blanca, estetoscopio y pantalón clínico.' },
  { id: 'uniforme_sanitario', label: 'Uniforme sanitario', shortLabel: 'Sanitario', description: 'Gorro quirúrgico, conjunto sanitario y tenis.' },
  { id: 'uniforme_emergencia', label: 'Uniforme de emergencia', shortLabel: 'Emergencia', description: 'Gorra, chamarra de servicio, chaleco reflectante y botas.' },
  { id: 'ropa_formal', label: 'Ropa formal / noticiero', shortLabel: 'Formal', description: 'Camisa formal, pantalón de vestir y zapatos.' },
  { id: 'ropa_trabajo', label: 'Ropa de trabajo urbano', shortLabel: 'Trabajo', description: 'Polo técnico, pantalón cargo y botas de trabajo.' },
];

export function createUrbanWardrobeOutfit(
  presetId: UrbanWardrobePresetId,
  accentHex?: string
): OutfitConfig {
  const now = new Date().toISOString();
  const base: OutfitConfig = {
    format: OUTFIT_CONFIG_FORMAT,
    schemaVersion: OUTFIT_CONFIG_SCHEMA_VERSION,
    id: `urban-outfit-${presetId}`,
    name: URBAN_WARDROBE_PRESETS.find((w) => w.id === presetId)?.label ?? presetId,
    createdAt: now,
    updatedAt: now,
    slots: {},
    customLogos: {},
  };

  switch (presetId) {
    case 'pijama':
      base.slots = {
        torso_interior: createDefaultSlotEntry('torso_interior', 'camisa_pijama', {
          primaryColor: accentHex ?? '#355070',
          secondaryColor: '#cbd5e1',
          material: 'algodon',
        }),
        piernas: createDefaultSlotEntry('piernas', 'pantalon_pijama', {
          primaryColor: accentHex ?? '#2b415c',
          material: 'algodon',
        }),
        pies: createDefaultSlotEntry('pies', 'pantuflas_pijama', {
          primaryColor: '#475569',
          material: 'algodon',
        }),
      };
      break;
    case 'ropa_domestica':
      base.slots = {
        torso_exterior: createDefaultSlotEntry('torso_exterior', 'bata_casa', {
          primaryColor: accentHex ?? '#5f4b56',
          material: 'algodon',
        }),
        piernas: createDefaultSlotEntry('piernas', 'pantalon_pijama', {
          primaryColor: '#374151',
          material: 'algodon',
        }),
        pies: createDefaultSlotEntry('pies', 'pantuflas_pijama', {
          primaryColor: '#57534e',
          material: 'algodon',
        }),
      };
      break;
    case 'ropa_urbana':
      base.slots = {
        torso_exterior: createDefaultSlotEntry('torso_exterior', 'sudadera_deportiva', {
          primaryColor: accentHex ?? '#3f566e',
          material: 'algodon',
        }),
        piernas: createDefaultSlotEntry('piernas', 'pantalon_mezclilla', {
          primaryColor: '#2c3d55',
          material: 'mezclilla',
        }),
        pies: createDefaultSlotEntry('pies', 'tenis_deportivos', {
          primaryColor: '#e2e8f0',
          material: 'poliester',
        }),
      };
      break;
    case 'bata_medica':
      base.slots = {
        torso_exterior: createDefaultSlotEntry('torso_exterior', 'bata_medica', {
          primaryColor: '#f1f5f9',
          secondaryColor: accentHex ?? '#2b6cb0',
          material: 'algodon',
        }),
        cuello: createDefaultSlotEntry('cuello', 'estetoscopio', {
          primaryColor: '#1e293b',
          material: 'metalico',
        }),
        piernas: createDefaultSlotEntry('piernas', 'pantalon_quirurgico', {
          primaryColor: '#386f82',
          material: 'poliester',
        }),
        pies: createDefaultSlotEntry('pies', 'tenis_deportivos', {
          primaryColor: '#e2e8f0',
          material: 'poliester',
        }),
      };
      break;
    case 'uniforme_sanitario':
      base.slots = {
        cabeza: createDefaultSlotEntry('cabeza', 'gorro_cirujano', {
          primaryColor: accentHex ?? '#2f858a',
          material: 'poliester',
        }),
        torso_interior: createDefaultSlotEntry('torso_interior', 'filipina_medica', {
          primaryColor: accentHex ?? '#2f858a',
          material: 'poliester',
        }),
        piernas: createDefaultSlotEntry('piernas', 'pantalon_quirurgico', {
          primaryColor: '#266b70',
          material: 'poliester',
        }),
        pies: createDefaultSlotEntry('pies', 'zapatos_clinicos', {
          primaryColor: '#cbd5e1',
          material: 'poliester',
        }),
      };
      break;
    case 'uniforme_emergencia':
      base.slots = {
        cabeza: createDefaultSlotEntry('cabeza', 'gorra_policia', {
          primaryColor: accentHex ?? '#1e3554',
          material: 'poliester',
        }),
        torso_interior: createDefaultSlotEntry('torso_interior', 'polo_tecnico', {
          primaryColor: accentHex ?? '#1e3554',
          material: 'poliester',
        }),
        torso_exterior: createDefaultSlotEntry('torso_exterior', 'chaleco_reflectante', {
          primaryColor: '#eab308',
          secondaryColor: '#1e293b',
          material: 'reflectante',
        }),
        piernas: createDefaultSlotEntry('piernas', 'pantalon_cargo', {
          primaryColor: '#1f2937',
          material: 'poliester',
        }),
        pies: createDefaultSlotEntry('pies', 'botas_trabajo', {
          primaryColor: '#18181b',
          material: 'cuero',
        }),
      };
      break;
    case 'ropa_formal':
      base.slots = {
        torso_interior: createDefaultSlotEntry('torso_interior', 'camisa_formal', {
          primaryColor: '#eef2f7',
          material: 'algodon',
        }),
        torso_exterior: createDefaultSlotEntry('torso_exterior', 'saco_formal', {
          primaryColor: accentHex ?? '#243447',
          material: 'poliester',
        }),
        piernas: createDefaultSlotEntry('piernas', 'pantalon_formal', {
          primaryColor: '#1e293b',
          material: 'poliester',
        }),
        pies: createDefaultSlotEntry('pies', 'zapatos_formales', {
          primaryColor: '#1c1917',
          material: 'cuero',
        }),
      };
      break;
    case 'ropa_trabajo':
      base.slots = {
        torso_interior: createDefaultSlotEntry('torso_interior', 'polo_tecnico', {
          primaryColor: accentHex ?? '#4a5d4e',
          material: 'poliester',
        }),
        piernas: createDefaultSlotEntry('piernas', 'pantalon_cargo', {
          primaryColor: '#374151',
          material: 'algodon',
        }),
        pies: createDefaultSlotEntry('pies', 'botas_trabajo', {
          primaryColor: '#292524',
          material: 'cuero',
        }),
      };
      break;
  }
  return base;
}

export type UrbanArchetypeId =
  | 'ciudadano_hombre'
  | 'ciudadano_mujer'
  | 'adulto_mayor'
  | 'joven_universitario'
  | 'nino_ciudadano'
  | 'medico'
  | 'enfermera'
  | 'paramedico'
  | 'policia'
  | 'presentador_noticias'
  | 'cientifico'
  | 'trabajador_comercio'
  | 'conductor';

export interface UrbanArchetypeMeta {
  id: UrbanArchetypeId;
  label: string;
  shortLabel: string;
  role: string;
  defaultTemplate: BodyTemplateId;
  defaultHeightMeters: number;
  defaultBuild: BodyBuildId;
  defaultSkinColor: string;
  defaultHairStyle: HairStyleId;
  defaultHairColor: string;
  defaultWardrobe: UrbanWardrobePresetId;
  accentColor: string;
  glasses?: boolean;
}

export const URBAN_CHARACTER_ARCHETYPES: readonly UrbanArchetypeMeta[] = [
  { id: 'ciudadano_hombre', label: 'Ciudadano hombre', shortLabel: 'Ciudadano', role: 'Vecino urbano', defaultTemplate: 'hombre_adulto', defaultHeightMeters: 1.76, defaultBuild: 'media', defaultSkinColor: '#d9ab8a', defaultHairStyle: 'corto', defaultHairColor: '#2d241e', defaultWardrobe: 'ropa_urbana', accentColor: '#3f566e' },
  { id: 'ciudadano_mujer', label: 'Ciudadana mujer', shortLabel: 'Ciudadana', role: 'Vecina urbana', defaultTemplate: 'mujer_adulta', defaultHeightMeters: 1.65, defaultBuild: 'media', defaultSkinColor: '#e2b99b', defaultHairStyle: 'largo_ondulado', defaultHairColor: '#412b1f', defaultWardrobe: 'ropa_urbana', accentColor: '#6d4c5c' },
  { id: 'adulto_mayor', label: 'Adulto mayor', shortLabel: 'Adulto mayor', role: 'Residente senior', defaultTemplate: 'adulto_mayor', defaultHeightMeters: 1.68, defaultBuild: 'delgada', defaultSkinColor: '#d8b093', defaultHairStyle: 'corto', defaultHairColor: '#c2c7cf', defaultWardrobe: 'ropa_domestica', accentColor: '#5d574f', glasses: true },
  { id: 'joven_universitario', label: 'Joven universitario', shortLabel: 'Universitario', role: 'Estudiante', defaultTemplate: 'hombre_adulto', defaultHeightMeters: 1.74, defaultBuild: 'delgada', defaultSkinColor: '#cfa07d', defaultHairStyle: 'rizado', defaultHairColor: '#261e1a', defaultWardrobe: 'ropa_urbana', accentColor: '#3b6a6c' },
  { id: 'nino_ciudadano', label: 'Niño ciudadano', shortLabel: 'Niño', role: 'Estudiante escolar', defaultTemplate: 'nino', defaultHeightMeters: 1.28, defaultBuild: 'delgada', defaultSkinColor: '#dfb594', defaultHairStyle: 'corto', defaultHairColor: '#38261a', defaultWardrobe: 'ropa_urbana', accentColor: '#c2743b' },
  { id: 'medico', label: 'Médico / Doctora', shortLabel: 'Médico', role: 'Médico de guardia', defaultTemplate: 'mujer_adulta', defaultHeightMeters: 1.69, defaultBuild: 'media', defaultSkinColor: '#dbb190', defaultHairStyle: 'coleta', defaultHairColor: '#2f221b', defaultWardrobe: 'bata_medica', accentColor: '#2b6cb0', glasses: true },
  { id: 'enfermera', label: 'Enfermera', shortLabel: 'Enfermera', role: 'Personal de enfermería', defaultTemplate: 'mujer_adulta', defaultHeightMeters: 1.64, defaultBuild: 'media', defaultSkinColor: '#cfa182', defaultHairStyle: 'coleta', defaultHairColor: '#261b17', defaultWardrobe: 'uniforme_sanitario', accentColor: '#2e868c' },
  { id: 'paramedico', label: 'Paramédico', shortLabel: 'Paramédico', role: 'Atención de urgencias', defaultTemplate: 'hombre_adulto', defaultHeightMeters: 1.79, defaultBuild: 'musculosa', defaultSkinColor: '#c99877', defaultHairStyle: 'corto', defaultHairColor: '#221c18', defaultWardrobe: 'uniforme_emergencia', accentColor: '#9b2c2c' },
  { id: 'policia', label: 'Policía', shortLabel: 'Policía', role: 'Agente urbano', defaultTemplate: 'hombre_adulto', defaultHeightMeters: 1.81, defaultBuild: 'musculosa', defaultSkinColor: '#d4a685', defaultHairStyle: 'corto', defaultHairColor: '#1f1b18', defaultWardrobe: 'uniforme_emergencia', accentColor: '#1e3554' },
  { id: 'presentador_noticias', label: 'Presentador de noticias', shortLabel: 'Presentador', role: 'Conductor de noticiero', defaultTemplate: 'hombre_adulto', defaultHeightMeters: 1.78, defaultBuild: 'media', defaultSkinColor: '#dcb393', defaultHairStyle: 'lateral', defaultHairColor: '#30251f', defaultWardrobe: 'ropa_formal', accentColor: '#243447' },
  { id: 'cientifico', label: 'Científico / Investigador', shortLabel: 'Científico', role: 'Investigador del sueño', defaultTemplate: 'hombre_adulto', defaultHeightMeters: 1.75, defaultBuild: 'delgada', defaultSkinColor: '#dfc0a4', defaultHairStyle: 'lateral', defaultHairColor: '#565963', defaultWardrobe: 'bata_medica', accentColor: '#3f5c73', glasses: true },
  { id: 'trabajador_comercio', label: 'Trabajador de comercio', shortLabel: 'Comercio', role: 'Encargado de tienda', defaultTemplate: 'mujer_adulta', defaultHeightMeters: 1.66, defaultBuild: 'media', defaultSkinColor: '#d1a483', defaultHairStyle: 'medio', defaultHairColor: '#322219', defaultWardrobe: 'ropa_trabajo', accentColor: '#486856' },
  { id: 'conductor', label: 'Conductor urbano', shortLabel: 'Conductor', role: 'Chofer de transporte', defaultTemplate: 'hombre_adulto', defaultHeightMeters: 1.76, defaultBuild: 'robusta', defaultSkinColor: '#c79675', defaultHairStyle: 'corto', defaultHairColor: '#2c2420', defaultWardrobe: 'ropa_trabajo', accentColor: '#4b5563' },
];

export interface UrbanArchetypeVariantOverrides {
  name?: string;
  heightMeters?: number;
  build?: BodyBuildId;
  skinColor?: string;
  hairStyle?: HairStyleId;
  hairColor?: string;
  wardrobe?: UrbanWardrobePresetId;
  accentColor?: string;
  glasses?: boolean;
}

export function createUrbanArchetypeConfig(
  archetypeId: UrbanArchetypeId,
  overrides?: UrbanArchetypeVariantOverrides
): CharacterConfig {
  const meta =
    URBAN_CHARACTER_ARCHETYPES.find((a) => a.id === archetypeId) ?? URBAN_CHARACTER_ARCHETYPES[0];
  const now = new Date().toISOString();
  const wardrobeId = overrides?.wardrobe ?? meta.defaultWardrobe;
  const accent = overrides?.accentColor ?? meta.accentColor;

  return {
    format: CHARACTER_CONFIG_FORMAT,
    schemaVersion: CHARACTER_CONFIG_SCHEMA_VERSION,
    id: `urban-archetype-${meta.id}`,
    name: overrides?.name ?? meta.label,
    shortName: meta.shortLabel,
    role: meta.role,
    isCustom: true,
    createdAt: now,
    updatedAt: now,
    body: {
      template: meta.defaultTemplate,
      heightMeters: overrides?.heightMeters ?? meta.defaultHeightMeters,
      build: overrides?.build ?? meta.defaultBuild,
      shoulderWidth: meta.defaultTemplate === 'mujer_adulta' ? 0.94 : 1.0,
      hipWidth: meta.defaultTemplate === 'mujer_adulta' ? 1.04 : 1.0,
      headScale: 1.0,
      armLength: 1.0,
      legLength: 1.0,
      torsoWidth: 1.0,
      skinColor: overrides?.skinColor ?? meta.defaultSkinColor,
    },
    face: {
      faceShape: meta.defaultTemplate === 'nino' ? 'redondo' : 'ovalado',
      eyeSize: 1.0,
      eyeSpacing: 1.0,
      eyeColor: '#2f241c',
      eyebrowShape: meta.defaultTemplate === 'mujer_adulta' ? 'arqueada' : 'recta',
      noseSize: 1.0,
      jawWidth: meta.defaultTemplate === 'mujer_adulta' ? 0.92 : 1.0,
      mouthSize: 1.0,
      beardStyle: archetypeId === 'cientifico' ? 'corta' : 'ninguna',
      mustacheStyle: 'ninguno',
      facialHairColor: overrides?.hairColor ?? meta.defaultHairColor,
    },
    hair: {
      style: overrides?.hairStyle ?? meta.defaultHairStyle,
      color: overrides?.hairColor ?? meta.defaultHairColor,
    },
    clothing: {
      torsoStyle: 'camisa',
      torsoColor: accent,
      torsoAccentColor: '#2c3a4c',
      legsStyle: 'pantalon_casual',
      legsColor: '#2d3747',
      footwearStyle: 'zapatos',
      footwearColor: '#26292f',
    },
    accessories: {
      glasses: overrides?.glasses ?? Boolean(meta.glasses),
      glassesColor: '#252a32',
      cap: false,
      capColor: '#243a59',
      hat: false,
      hatColor: '#4c3e32',
      scarf: false,
      scarfColor: '#6d3942',
      watch: true,
      watchColor: '#2c313b',
    },
    outfit: createUrbanWardrobeOutfit(wardrobeId, accent),
    defaultAction: 'idle',
    materials: {
      shadingModel: 'anima-toon-3band',
      outlineDefault: false,
      outlineColor: '#1b1d24',
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. VEHICLES & TRAFFIC (7 TYPES + 4 TRAFFIC STATES)
// ─────────────────────────────────────────────────────────────────────────────
export type UrbanVehicleTypeId =
  | 'automovil'
  | 'camioneta'
  | 'motocicleta'
  | 'autobus'
  | 'ambulancia'
  | 'policia'
  | 'camion_mercancias';

export type TrafficStateId = 'normal' | 'congestionado' | 'irregular' | 'detenido';

export interface UrbanVehicleMeta {
  id: UrbanVehicleTypeId;
  label: string;
  shortLabel: string;
  lengthMeters: number;
  widthMeters: number;
  heightMeters: number;
  defaultColor: string;
  hasEmergencySiren: boolean;
}

export const URBAN_VEHICLES: readonly UrbanVehicleMeta[] = [
  { id: 'automovil', label: 'Automóvil urbano', shortLabel: 'Auto', lengthMeters: 4.1, widthMeters: 1.75, heightMeters: 1.45, defaultColor: '#4b6584', hasEmergencySiren: false },
  { id: 'camioneta', label: 'Camioneta SUV / Pickup', shortLabel: 'Camioneta', lengthMeters: 4.7, widthMeters: 1.92, heightMeters: 1.78, defaultColor: '#596275', hasEmergencySiren: false },
  { id: 'motocicleta', label: 'Motocicleta urbana', shortLabel: 'Moto', lengthMeters: 2.05, widthMeters: 0.78, heightMeters: 1.15, defaultColor: '#8d3b3b', hasEmergencySiren: false },
  { id: 'autobus', label: 'Autobús de transporte', shortLabel: 'Autobús', lengthMeters: 9.2, widthMeters: 2.35, heightMeters: 2.9, defaultColor: '#3b6978', hasEmergencySiren: false },
  { id: 'ambulancia', label: 'Ambulancia médica', shortLabel: 'Ambulancia', lengthMeters: 5.4, widthMeters: 2.05, heightMeters: 2.35, defaultColor: '#eef2f6', hasEmergencySiren: true },
  { id: 'policia', label: 'Patrulla policial', shortLabel: 'Policía', lengthMeters: 4.35, widthMeters: 1.82, heightMeters: 1.55, defaultColor: '#1e2c40', hasEmergencySiren: true },
  { id: 'camion_mercancias', label: 'Camión de mercancías', shortLabel: 'Camión', lengthMeters: 7.4, widthMeters: 2.3, heightMeters: 2.85, defaultColor: '#7f8c8d', hasEmergencySiren: false },
];

export const TRAFFIC_STATES: readonly {
  id: TrafficStateId;
  label: string;
  speedMultiplier: number;
  stopGoFactor: number;
}[] = [
  { id: 'normal', label: 'Tráfico normal fluido', speedMultiplier: 1.0, stopGoFactor: 0.0 },
  { id: 'congestionado', label: 'Tráfico congestionado', speedMultiplier: 0.34, stopGoFactor: 0.55 },
  { id: 'irregular', label: 'Tráfico errático / irregular', speedMultiplier: 0.58, stopGoFactor: 0.75 },
  { id: 'detenido', label: 'Tráfico detenido / abandonado', speedMultiplier: 0.0, stopGoFactor: 1.0 },
];

// ─────────────────────────────────────────────────────────────────────────────
// 6. TIME OF DAY (6 PERIODS), WEATHER & UNIFIED NARRATIVE CLOCK
// ─────────────────────────────────────────────────────────────────────────────
export type TimeOfDayId =
  | 'amanecer'
  | 'manana'
  | 'mediodia'
  | 'atardecer'
  | 'noche'
  | 'madrugada';

export interface TimeOfDayLightingSpec {
  id: TimeOfDayId;
  label: string;
  clockExample: string;
  skyHex: string;
  fogHex: string;
  sunHex: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  streetLightsOn: boolean;
}

export const TIME_OF_DAY_PRESETS: readonly TimeOfDayLightingSpec[] = [
  {
    id: 'amanecer',
    label: 'Amanecer',
    clockExample: '06:15',
    skyHex: '#7d8ea8',
    fogHex: '#929eb0',
    sunHex: '#ffd1a4',
    sunIntensity: 1.25,
    sunPosition: [32, 14, -18],
    hemiSkyHex: '#a8b7ce',
    hemiGroundHex: '#4b4642',
    hemiIntensity: 0.85,
    streetLightsOn: false,
  },
  {
    id: 'manana',
    label: 'Mañana',
    clockExample: '09:30',
    skyHex: '#8eb6dc',
    fogHex: '#a8c6e2',
    sunHex: '#fff4df',
    sunIntensity: 1.75,
    sunPosition: [26, 32, 16],
    hemiSkyHex: '#c6def5',
    hemiGroundHex: '#5c5a54',
    hemiIntensity: 1.05,
    streetLightsOn: false,
  },
  {
    id: 'mediodia',
    label: 'Mediodía',
    clockExample: '13:00',
    skyHex: '#7baad8',
    fogHex: '#9dc0df',
    sunHex: '#ffffff',
    sunIntensity: 1.95,
    sunPosition: [8, 42, 12],
    hemiSkyHex: '#d3e6f7',
    hemiGroundHex: '#636059',
    hemiIntensity: 1.12,
    streetLightsOn: false,
  },
  {
    id: 'atardecer',
    label: 'Atardecer',
    clockExample: '18:45',
    skyHex: '#57627e',
    fogHex: '#796f7b',
    sunHex: '#ffaa72',
    sunIntensity: 1.2,
    sunPosition: [-30, 11, 14],
    hemiSkyHex: '#8f8ba5',
    hemiGroundHex: '#3e3838',
    hemiIntensity: 0.78,
    streetLightsOn: true,
  },
  {
    id: 'noche',
    label: 'Noche',
    clockExample: '22:30',
    skyHex: '#152036',
    fogHex: '#1a2740',
    sunHex: '#8db4e8',
    sunIntensity: 0.54,
    sunPosition: [-18, 28, -16],
    hemiSkyHex: '#3e5782',
    hemiGroundHex: '#202636',
    hemiIntensity: 0.68,
    streetLightsOn: true,
  },
  {
    id: 'madrugada',
    label: 'Madrugada (03:00)',
    clockExample: '03:00',
    skyHex: '#111b30',
    fogHex: '#17233a',
    sunHex: '#89b0e4',
    sunIntensity: 0.48,
    sunPosition: [-14, 24, -22],
    hemiSkyHex: '#3a527a',
    hemiGroundHex: '#1d2433',
    hemiIntensity: 0.62,
    streetLightsOn: true,
  },
];

export function getTimeOfDayPreset(id: TimeOfDayId): TimeOfDayLightingSpec {
  return TIME_OF_DAY_PRESETS.find((t) => t.id === id) ?? TIME_OF_DAY_PRESETS[1];
}

export interface UrbanWeatherState {
  timeOfDay: TimeOfDayId;
  cloudiness: number;
  rain: number;
  fog: number;
  wind: number;
  streetLighting: number;
  interiorLighting: number;
}

export function createDefaultWeatherState(timeOfDay: TimeOfDayId = 'manana'): UrbanWeatherState {
  const preset = getTimeOfDayPreset(timeOfDay);
  return {
    timeOfDay,
    cloudiness: timeOfDay === 'atardecer' ? 0.45 : 0.2,
    rain: 0,
    fog: timeOfDay === 'madrugada' ? 0.24 : 0.1,
    wind: 0.18,
    streetLighting: preset.streetLightsOn ? 0.95 : 0.05,
    interiorLighting: preset.streetLightsOn ? 0.75 : 0.45,
  };
}

export interface NarrativeClockSnapshot {
  phase: number;
  timeOfDay: TimeOfDayId;
  cityState: CityEvolutionStateId;
  cityParams: CityEnvironmentParams;
  trafficState: TrafficStateId;
  recommendedFatiguePct: number;
  weather: UrbanWeatherState;
}

export function evaluateNarrativeClock(phaseRaw: number): NarrativeClockSnapshot {
  const phase = Math.max(0, Math.min(1, Number.isFinite(phaseRaw) ? phaseRaw : 0));
  if (phase < 0.2) {
    const preset = getCityEvolutionPreset('normalidad');
    return {
      phase,
      timeOfDay: 'manana',
      cityState: 'normalidad',
      cityParams: { ...preset.params },
      trafficState: 'normal',
      recommendedFatiguePct: 8,
      weather: createDefaultWeatherState('manana'),
    };
  }
  if (phase < 0.42) {
    const preset = getCityEvolutionPreset('actividad_nocturna');
    return {
      phase,
      timeOfDay: 'madrugada',
      cityState: 'actividad_nocturna',
      cityParams: { ...preset.params },
      trafficState: 'normal',
      recommendedFatiguePct: 26,
      weather: createDefaultWeatherState('madrugada'),
    };
  }
  if (phase < 0.65) {
    const preset = getCityEvolutionPreset('agotamiento_colectivo');
    return {
      phase,
      timeOfDay: 'atardecer',
      cityState: 'agotamiento_colectivo',
      cityParams: { ...preset.params },
      trafficState: 'congestionado',
      recommendedFatiguePct: 58,
      weather: { ...createDefaultWeatherState('atardecer'), cloudiness: 0.55, fog: 0.28 },
    };
  }
  if (phase < 0.85) {
    const preset = getCityEvolutionPreset('disrupcion_social');
    return {
      phase,
      timeOfDay: 'noche',
      cityState: 'disrupcion_social',
      cityParams: { ...preset.params },
      trafficState: 'irregular',
      recommendedFatiguePct: 80,
      weather: { ...createDefaultWeatherState('noche'), cloudiness: 0.72, fog: 0.42, rain: 0.22 },
    };
  }
  const preset = getCityEvolutionPreset('ciudad_silenciosa');
  return {
    phase,
    timeOfDay: 'madrugada',
    cityState: 'ciudad_silenciosa',
    cityParams: { ...preset.params },
    trafficState: 'detenido',
    recommendedFatiguePct: 94,
    weather: { ...createDefaultWeatherState('madrugada'), cloudiness: 0.8, fog: 0.52 },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. 4 PERFORMANCE PROFILES (TARGETING IPHONE 11 FLUIDITY)
// ─────────────────────────────────────────────────────────────────────────────
export type UrbanPerformanceProfileId =
  | 'mobile_preview'
  | 'balanced'
  | 'cinematic_high'
  | 'offline_render';

export interface UrbanPerformanceProfile {
  id: UrbanPerformanceProfileId;
  label: string;
  shortLabel: string;
  maxPixelRatio: number;
  shadowMapSize: number;
  shadowsEnabled: boolean;
  maxActiveCrowd: number;
  maxActiveVehicles: number;
  drawDistanceMeters: number;
  antialias: boolean;
  description: string;
}

export const URBAN_PERFORMANCE_PROFILES: readonly UrbanPerformanceProfile[] = [
  {
    id: 'mobile_preview',
    label: 'Vista previa móvil (iPhone 11)',
    shortLabel: 'iPhone 11',
    maxPixelRatio: 1.25,
    shadowMapSize: 512,
    shadowsEnabled: true,
    maxActiveCrowd: 14,
    maxActiveVehicles: 8,
    drawDistanceMeters: 135,
    antialias: false,
    description: 'Optimizado para Safari iOS / iPhone 11 con bajo consumo de RAM y GPU.',
  },
  {
    id: 'balanced',
    label: 'Equilibrado',
    shortLabel: 'Equilibrado',
    maxPixelRatio: 1.75,
    shadowMapSize: 1024,
    shadowsEnabled: true,
    maxActiveCrowd: 24,
    maxActiveVehicles: 14,
    drawDistanceMeters: 190,
    antialias: true,
    description: 'Balance ideal entre nitidez cinematográfica y fluidez en escritorio/tablet.',
  },
  {
    id: 'cinematic_high',
    label: 'Cinematográfico alto',
    shortLabel: 'Cinemático',
    maxPixelRatio: 2.0,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    maxActiveCrowd: 36,
    maxActiveVehicles: 20,
    drawDistanceMeters: 235,
    antialias: true,
    description: 'Sombras detalladas, mayor densidad urbana y alta nitidez en escritorio.',
  },
  {
    id: 'offline_render',
    label: 'Renderizado offline',
    shortLabel: 'Render',
    maxPixelRatio: 2.0,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    maxActiveCrowd: 42,
    maxActiveVehicles: 24,
    drawDistanceMeters: 260,
    antialias: true,
    description: 'Máxima fidelidad para exportación de video escena por escena.',
  },
];

export function getUrbanPerformanceProfile(id: UrbanPerformanceProfileId): UrbanPerformanceProfile {
  return URBAN_PERFORMANCE_PROFILES.find((p) => p.id === id) ?? URBAN_PERFORMANCE_PROFILES[1];
}
