/**
 * Planet Studio v1.0 — Persistence, .pedroPlanet.json Serialization & ANIMA 3D Studio Sidecar
 */

import { SCIENTIFIC_REFERENCE_SOURCES } from '../physics';
import { cloneBodyProfile, getSolarSystemBodyById } from './solarSystemCatalog';
import type {
  AnimaPlanetSidecarPackage,
  CelestialBodyProfile,
  OverlayVisibilityConfig,
  PlanetStudioProject,
  SolarLightingConfig,
} from './planetTypes';

const CUSTOM_PLANETS_STORAGE_KEY = 'pedro_unified_planet_studio_custom_bodies_v1';
const PLANET_PROJECTS_STORAGE_KEY = 'pedro_unified_planet_studio_projects_v1';

export const DEFAULT_SOLAR_LIGHTING: SolarLightingConfig = {
  sunAzimuthDeg: 38,
  sunDeclinationDeg: 14,
  sunIntensity: 2.35,
  sunColorHex: '#fff6e6',
  ambientSpaceFill: 0.07,
  localLatitudeDeg: 19.43,
  localLongitudeDeg: -99.13,
  localSolarHour: 10.5,
  orbitalDayOfYear: 172,
  dayNightPhasePreset: 'manana',
  showTerminatorAccent: true,
};

export const DEFAULT_OVERLAYS: OverlayVisibilityConfig = {
  showAxis: false,
  showOrbits: true,
  showPeriapsisApoapsis: false,
  showGravityVectors: false,
  showInertiaVectors: false,
  showLabels: true,
  showScaleGrid: false,
  inertiaLatitudeMarkers: false,
};

export function createDefaultPlanetProject(
  body: CelestialBodyProfile = getSolarSystemBodyById('tierra'),
  name?: string
): PlanetStudioProject {
  return {
    schemaVersion: '1.0.0',
    format: 'pedroPlanet',
    id: `planet-proj-${Date.now().toString(36)}`,
    name: name || `Proyecto ${body.name}`,
    updatedAt: new Date().toISOString(),
    simulationMode: 'cientifico',
    scaleMode: 'educativa',
    stageMode: 'cuerpo_unico',
    spaceEnvironment: 'banda_galactica',
    cameraPreset: 'orbita_cinematografica',
    activeDemoId: 'demo_01_tierra_cinematografica',
    whatIfId: 'ninguno',
    lighting: { ...DEFAULT_SOLAR_LIGHTING },
    overlays: { ...DEFAULT_OVERLAYS },
    activeBody: cloneBodyProfile(body),
    comparisonBodyId: 'marte',
  };
}

export function loadSavedCustomPlanets(): CelestialBodyProfile[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_PLANETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CelestialBodyProfile =>
        Boolean(item && typeof item.id === 'string' && typeof item.name === 'string')
    );
  } catch {
    return [];
  }
}

export function saveCustomPlanet(body: CelestialBodyProfile): CelestialBodyProfile[] {
  const existing = loadSavedCustomPlanets();
  const normalized: CelestialBodyProfile = {
    ...cloneBodyProfile(body),
    isCustom: true,
  };
  const idx = existing.findIndex((p) => p.id === normalized.id);
  const next =
    idx >= 0 ? existing.map((p, i) => (i === idx ? normalized : p)) : [normalized, ...existing];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CUSTOM_PLANETS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors gracefully
    }
  }
  return next;
}

export function deleteCustomPlanet(id: string): CelestialBodyProfile[] {
  const next = loadSavedCustomPlanets().filter((p) => p.id !== id);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CUSTOM_PLANETS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  }
  return next;
}

export function loadSavedPlanetProjects(): PlanetStudioProject[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PLANET_PROJECTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PlanetStudioProject =>
        Boolean(item && item.format === 'pedroPlanet' && item.activeBody)
    );
  } catch {
    return [];
  }
}

export function savePlanetProject(project: PlanetStudioProject): PlanetStudioProject[] {
  const existing = loadSavedPlanetProjects();
  const updated: PlanetStudioProject = {
    ...JSON.parse(JSON.stringify(project)),
    updatedAt: new Date().toISOString(),
  };
  const idx = existing.findIndex((p) => p.id === updated.id);
  const next =
    idx >= 0 ? existing.map((p, i) => (i === idx ? updated : p)) : [updated, ...existing];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PLANET_PROJECTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota error
    }
  }
  return next;
}

export function serializePlanetProjectJson(project: PlanetStudioProject): string {
  return JSON.stringify(project, null, 2);
}

export function parsePlanetProjectJson(rawJson: string): PlanetStudioProject | null {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') return null;

    // Support direct .pedroPlanet.json OR ANIMA sidecar wrapper
    const candidate =
      parsed.format === 'anima-planet-studio-package' && parsed.project
        ? parsed.project
        : parsed;

    if (
      candidate.format === 'pedroPlanet' &&
      candidate.activeBody &&
      typeof candidate.activeBody.name === 'string' &&
      typeof candidate.activeBody.radiusMeters === 'number'
    ) {
      return candidate as PlanetStudioProject;
    }

    // Also allow importing a standalone CelestialBodyProfile JSON
    if (
      candidate.schemaVersion === '1.0.0' &&
      typeof candidate.radiusMeters === 'number' &&
      typeof candidate.massKg === 'number'
    ) {
      return createDefaultPlanetProject(candidate as CelestialBodyProfile, candidate.name);
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Builds an honest ANIMA 3D Studio sidecar package clearly separating what survives
 * inside a standard .glb file vs what requires Planet Studio / ANIMA procedural code.
 */
export function buildAnimaPlanetSidecar(project: PlanetStudioProject): AnimaPlanetSidecarPackage {
  return {
    format: 'anima-planet-studio-package',
    schemaVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    sourceApp: 'Pedro Unified Studio — Planet Studio v1.0',
    bodyName: project.activeBody.name,
    bodyCategory: project.activeBody.category,
    glbPreservedElements: [
      'Geometría esférica de superficie planetaria y corte transversal interior si está activo.',
      'Texturas procedurales PBR horneadas en el momento de exportación (albedo sRGB, mapa de relieve/bump y rugosidad).',
      'Malla de capa de nubes independiente y discos de anillos planetarios con textura multibanda.',
      'Jerarquía de transformación (tiltGroup con inclinación axial + spinGroup de rotación).',
    ],
    proceduralCodeProperties: [
      'Shader GLSL atmosférico Fresnel dependiente de la dirección solar en tiempo real (uSunDirection).',
      'Máscara nocturna dinámica de luces urbanas de la Tierra (requiere uniform uSunDirection).',
      'Evaluación analítica de órbitas keplerianas, período orbital y fases de lunas.',
      'Motor de gravedad (g = GM/R², vectores de campo 3D) y visualización de inercia por latitud (Demo 08).',
      'Línea de tiempo de escenarios hipotéticos What If y semilla procedural regenerable.',
    ],
    scientificReferences: SCIENTIFIC_REFERENCE_SOURCES.map(
      (s) => `${s.organization} — ${s.title}`
    ),
    project: JSON.parse(JSON.stringify(project)) as PlanetStudioProject,
  };
}
