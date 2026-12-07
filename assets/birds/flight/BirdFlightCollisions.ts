import { HOUSE_OBSTACLES, HOUSE_WORLD_BOUNDS } from '../../house/houseLayout';
import { TRAIN_BASE_GROUND_Y, TRAIN_SCENE_SCALE } from '../../train/trainLayout';
import type {
  BirdFlightEnvironmentId,
  BirdFlightSurfaceType,
  Vec3Tuple,
} from './BirdFlightConfig';

export type FlightObstacleKind = 'suelo' | 'arbol' | 'rama' | 'pared' | 'techo' | 'mueble' | 'tren' | 'roca';

export interface FlightObstacleBox {
  id: string;
  label: string;
  kind: FlightObstacleKind;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface FlightLandingSurface {
  id: string;
  label: string;
  surface: BirdFlightSurfaceType;
  position: Vec3Tuple;
  radius: number;
  /** Optional ceiling height above this surface (Infinity if open sky) */
  ceilingY: number;
}

export interface FlightEnvironmentData {
  id: BirdFlightEnvironmentId;
  groundY: number;
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
  };
  obstacles: readonly FlightObstacleBox[];
  surfaces: readonly FlightLandingSurface[];
}

export interface LandingValidationResult {
  valid: boolean;
  reason?: string;
  resolvedPoint: Vec3Tuple;
  usedFallback: boolean;
}

// ── 1. BOSQUE (LABORATORIO DE VUELO) OBSTACLES & LANDING SURFACES ────────────
const BOSQUE_OBSTACLES: readonly FlightObstacleBox[] = [
  // Pine tree trunks & foliage cones distributed around the clearing
  { id: 'pine_nw', label: 'Pino noroeste', kind: 'arbol', minX: -5.6, maxX: -3.6, minY: 0, maxY: 5.2, minZ: -5.2, maxZ: -3.2 },
  { id: 'pine_ne', label: 'Pino noreste', kind: 'arbol', minX: 4.0, maxX: 6.0, minY: 0, maxY: 5.8, minZ: -5.5, maxZ: -3.5 },
  { id: 'pine_sw', label: 'Pino suroeste', kind: 'arbol', minX: -6.2, maxX: -4.4, minY: 0, maxY: 4.8, minZ: 2.6, maxZ: 4.4 },
  { id: 'pine_se', label: 'Pino sureste', kind: 'arbol', minX: 4.6, maxX: 6.4, minY: 0, maxY: 5.4, minZ: 2.4, maxZ: 4.2 },
  { id: 'pine_mid_back', label: 'Pino central fondo', kind: 'arbol', minX: -0.9, maxX: 0.9, minY: 0, maxY: 5.6, minZ: -6.8, maxZ: -5.0 },
  // Central rocky outcrop
  { id: 'rock_outcrop', label: 'Roca del claro', kind: 'roca', minX: -1.35, maxX: -0.25, minY: 0, maxY: 0.92, minZ: 1.55, maxZ: 2.55 },
  // Wooden perch stand vertical post (solid trunk, bar top is a landing surface)
  { id: 'perch_post_left', label: 'Poste de rama izquierda', kind: 'rama', minX: -3.25, maxX: -2.95, minY: 0, maxY: 1.65, minZ: -0.65, maxZ: -0.35 },
  { id: 'perch_post_right', label: 'Poste de rama derecha', kind: 'rama', minX: 2.85, maxX: 3.15, minY: 0, maxY: 2.15, minZ: 0.25, maxZ: 0.55 },
];

const BOSQUE_SURFACES: readonly FlightLandingSurface[] = [
  { id: 'bosque_suelo_centro', label: 'Claro central (suelo)', surface: 'suelo', position: [0, 0, 0.4], radius: 4.5, ceilingY: Infinity },
  { id: 'bosque_rama_izq', label: 'Rama oeste', surface: 'rama', position: [-3.1, 1.72, -0.5], radius: 0.62, ceilingY: Infinity },
  { id: 'bosque_rama_der', label: 'Rama este alta', surface: 'rama', position: [3.0, 2.22, 0.4], radius: 0.65, ceilingY: Infinity },
  { id: 'bosque_percha_baja', label: 'Percha baja (gallina)', surface: 'percha', position: [1.15, 1.25, -0.35], radius: 0.55, ceilingY: Infinity },
  { id: 'bosque_roca', label: 'Roca del claro', surface: 'roca', position: [-0.8, 0.95, 2.05], radius: 0.52, ceilingY: Infinity },
  { id: 'bosque_rama_buho', label: 'Rama alta de pino (búho)', surface: 'rama', position: [-3.4, 3.85, -3.1], radius: 0.68, ceilingY: Infinity },
  { id: 'bosque_flor_colibri', label: 'Flor tropical (colibrí)', surface: 'rama', position: [0.0, 1.38, 0.2], radius: 0.4, ceilingY: Infinity },
];

// ── 2. CASA OBSTACLES (WALLS, ROOF, FURNITURE) & LANDING SURFACES ────────────
function buildCasaObstacles(): FlightObstacleBox[] {
  const list: FlightObstacleBox[] = [
    // Exterior walls (solid bounds around interior house x: -2.7..10.2, z: -5.3..2.3)
    { id: 'casa_wall_west', label: 'Pared oeste', kind: 'pared', minX: -2.85, maxX: -2.55, minY: 0, maxY: 2.95, minZ: -2.35, maxZ: 2.35 },
    { id: 'casa_wall_north_main', label: 'Pared norte', kind: 'pared', minX: -2.75, maxX: 10.35, minY: 0, maxY: 2.95, minZ: -5.45, maxZ: -5.15 },
    { id: 'casa_wall_south', label: 'Pared sur', kind: 'pared', minX: -2.75, maxX: 10.35, minY: 0, maxY: 2.95, minZ: 2.18, maxZ: 2.48 },
    // Roof slab above interior rooms (y: 2.85..3.35) — birds fly cleanly under ceiling indoors or above roof outdoors!
    { id: 'casa_roof', label: 'Tejado de la casa', kind: 'techo', minX: -2.85, maxX: 10.35, minY: 2.86, maxY: 3.38, minZ: -5.35, maxZ: 2.35 },
    // Patio tree trunk
    { id: 'casa_patio_tree', label: 'Árbol del patio', kind: 'arbol', minX: 13.7, maxX: 14.6, minY: 0, maxY: 3.6, minZ: -1.2, maxZ: -0.3 },
  ];

  // Include real furniture obstacles from houseLayout.ts
  for (const obs of HOUSE_OBSTACLES) {
    list.push({
      id: `casa_obs_${obs.id}`,
      label: `Mueble ${obs.id}`,
      kind: 'mueble',
      minX: obs.minX,
      maxX: obs.maxX,
      minY: 0,
      maxY: 0.92,
      minZ: obs.minZ,
      maxZ: obs.maxZ,
    });
  }
  return list;
}

const CASA_SURFACES: readonly FlightLandingSurface[] = [
  { id: 'casa_patio_rama', label: 'Rama del patio', surface: 'rama', position: [13.85, 1.42, -0.35], radius: 0.65, ceilingY: Infinity },
  { id: 'casa_patio_suelo', label: 'Suelo del patio', surface: 'suelo', position: [12.55, 0, 0.78], radius: 2.4, ceilingY: Infinity },
  { id: 'casa_tejado', label: 'Tejado de la casa', surface: 'tejado', position: [3.8, 3.42, -0.8], radius: 2.2, ceilingY: Infinity },
  { id: 'casa_sala_percha', label: 'Percha de sala', surface: 'percha', position: [-1.45, 1.15, 0.85], radius: 0.45, ceilingY: 2.75 },
  { id: 'casa_cocina_barra', label: 'Barra de cocina', surface: 'mueble', position: [7.45, 0.92, -1.65], radius: 0.55, ceilingY: 2.75 },
];

// ── 3. EL ÚLTIMO TREN OBSTACLES & LANDING SURFACES ───────────────────────────
const TREN_GROUND_Y = Number((TRAIN_BASE_GROUND_Y * TRAIN_SCENE_SCALE).toFixed(3)); // ~ -0.295
const TREN_OBSTACLES: readonly FlightObstacleBox[] = [
  // Locomotive hull
  { id: 'tren_loco', label: 'Locomotora', kind: 'tren', minX: -0.4, maxX: 6.2, minY: TREN_GROUND_Y, maxY: 4.35, minZ: -1.75, maxZ: 1.75 },
  // Passenger wagon hull
  { id: 'tren_vagon', label: 'Vagón', kind: 'tren', minX: -11.2, maxX: -0.8, minY: TREN_GROUND_Y, maxY: 4.1, minZ: -1.7, maxZ: 1.7 },
  // Surrounding pine trees
  { id: 'tren_pino_1', label: 'Pino vía norte', kind: 'arbol', minX: -4.5, maxX: -2.5, minY: TREN_GROUND_Y, maxY: 6.8, minZ: -7.5, maxZ: -5.2 },
  { id: 'tren_pino_2', label: 'Pino vía sur', kind: 'arbol', minX: 2.4, maxX: 4.2, minY: TREN_GROUND_Y, maxY: 6.5, minZ: 4.8, maxZ: 6.8 },
  { id: 'tren_pino_3', label: 'Pino frontal', kind: 'arbol', minX: 7.5, maxX: 9.5, minY: TREN_GROUND_Y, maxY: 6.2, minZ: 2.2, maxZ: 4.2 },
];

const TREN_SURFACES: readonly FlightLandingSurface[] = [
  { id: 'tren_rama_pino', label: 'Rama de pino', surface: 'rama', position: [2.95, 1.45, 3.65], radius: 0.65, ceilingY: Infinity },
  { id: 'tren_percha_vias', label: 'Percha junto a vías', surface: 'percha', position: [-1.65, 1.12, 3.15], radius: 0.5, ceilingY: Infinity },
  { id: 'tren_suelo_anden', label: 'Suelo junto a vías', surface: 'suelo', position: [1.65, TREN_GROUND_Y, 3.45], radius: 2.5, ceilingY: Infinity },
  { id: 'tren_techo_vagon', label: 'Techo del vagón', surface: 'tejado', position: [-4.5, 4.18, 0], radius: 1.4, ceilingY: Infinity },
];

let cachedCasaObstacles: FlightObstacleBox[] | null = null;

export function getFlightEnvironmentData(envId: BirdFlightEnvironmentId): FlightEnvironmentData {
  if (envId === 'casa') {
    if (!cachedCasaObstacles) cachedCasaObstacles = buildCasaObstacles();
    return {
      id: 'casa',
      groundY: 0,
      bounds: {
        minX: HOUSE_WORLD_BOUNDS.minX - 2.0,
        maxX: HOUSE_WORLD_BOUNDS.maxX + 3.0,
        minY: 0,
        maxY: 12,
        minZ: HOUSE_WORLD_BOUNDS.minZ - 2.5,
        maxZ: HOUSE_WORLD_BOUNDS.maxZ + 3.5,
      },
      obstacles: cachedCasaObstacles,
      surfaces: CASA_SURFACES,
    };
  }
  if (envId === 'ultimo_tren') {
    return {
      id: 'ultimo_tren',
      groundY: TREN_GROUND_Y,
      bounds: {
        minX: -16,
        maxX: 16,
        minY: TREN_GROUND_Y,
        maxY: 16,
        minZ: -14,
        maxZ: 14,
      },
      obstacles: TREN_OBSTACLES,
      surfaces: TREN_SURFACES,
    };
  }
  return {
    id: 'bosque',
    groundY: 0,
    bounds: {
      minX: -12,
      maxX: 12,
      minY: 0,
      maxY: 14,
      minZ: -12,
      maxZ: 12,
    },
    obstacles: BOSQUE_OBSTACLES,
    surfaces: BOSQUE_SURFACES,
  };
}

export function pointInsideBox(
  p: Vec3Tuple,
  box: FlightObstacleBox,
  margin: number
): boolean {
  return (
    p[0] > box.minX - margin &&
    p[0] < box.maxX + margin &&
    p[1] > box.minY - margin * 0.5 &&
    p[1] < box.maxY + margin &&
    p[2] > box.minZ - margin &&
    p[2] < box.maxZ + margin
  );
}

/**
 * Resolves solid-object collisions for an airborne trajectory point or autonomous target,
 * steering cleanly around trees, walls, roofs, furniture, and train cars.
 */
export function resolvePointObstacleAvoidance(
  point: Vec3Tuple,
  env: FlightEnvironmentData,
  clearance = 0.42
): { position: Vec3Tuple; avoidedObstacleId: string | null } {
  const out: Vec3Tuple = [
    Math.max(env.bounds.minX + clearance, Math.min(env.bounds.maxX - clearance, point[0])),
    Math.max(env.groundY + 0.08, Math.min(env.bounds.maxY - clearance, point[1])),
    Math.max(env.bounds.minZ + clearance, Math.min(env.bounds.maxZ - clearance, point[2])),
  ];

  let avoided: string | null = null;
  for (let pass = 0; pass < 2; pass++) {
    for (const box of env.obstacles) {
      if (!pointInsideBox(out, box, clearance)) continue;
      avoided = box.id;

      // Compute minimum push-out vector (preferring going over low obstacles or laterally around trees/walls)
      const dxMin = Math.abs(out[0] - (box.minX - clearance));
      const dxMax = Math.abs(box.maxX + clearance - out[0]);
      const dyTop = Math.abs(box.maxY + clearance - out[1]);
      const dzMin = Math.abs(out[2] - (box.minZ - clearance));
      const dzMax = Math.abs(box.maxZ + clearance - out[2]);

      const minHoriz = Math.min(dxMin, dxMax, dzMin, dzMax);
      if (dyTop < minHoriz * 1.15 && box.maxY + clearance < env.bounds.maxY) {
        out[1] = box.maxY + clearance;
      } else if (dxMin <= dxMax && dxMin <= dzMin && dxMin <= dzMax) {
        out[0] = box.minX - clearance;
      } else if (dxMax <= dzMin && dxMax <= dzMax) {
        out[0] = box.maxX + clearance;
      } else if (dzMin <= dzMax) {
        out[2] = box.minZ - clearance;
      } else {
        out[2] = box.maxZ + clearance;
      }
    }
  }

  return { position: out, avoidedObstacleId: avoided };
}

/**
 * Validates whether a requested landing point is clear of solid obstacles and above ground.
 * If invalid, finds the nearest safe fallback surface or elevated hover-abort point!
 */
export function validateLandingPoint(
  point: Vec3Tuple,
  surfaceType: BirdFlightSurfaceType,
  env: FlightEnvironmentData,
  birdRadius = 0.28
): LandingValidationResult {
  const minGround = env.groundY - 0.02;

  if (point[1] < minGround) {
    const fallback: Vec3Tuple = [point[0], env.groundY, point[2]];
    return {
      valid: false,
      reason: 'Punto de aterrizaje bajo el nivel del suelo; corregido a superficie.',
      resolvedPoint: fallback,
      usedFallback: true,
    };
  }

  // Check if landing spot itself sits strictly inside a solid wall/trunk/roof
  const probeCenter: Vec3Tuple = [point[0], point[1] + birdRadius * 0.9, point[2]];
  for (const box of env.obstacles) {
    // Allow landing cleanly ON TOP of a rock/roof/furniture/branch
    const isOnTop =
      Math.abs(point[1] - box.maxY) <= 0.16 &&
      point[0] >= box.minX - 0.15 &&
      point[0] <= box.maxX + 0.15 &&
      point[2] >= box.minZ - 0.15 &&
      point[2] <= box.maxZ + 0.15;
    if (isOnTop) continue;

    if (pointInsideBox(probeCenter, box, birdRadius * 0.65)) {
      // Find nearest valid predefined landing surface matching type or any safe surface
      let best: FlightLandingSurface | null = null;
      let bestDistSq = Infinity;
      for (const s of env.surfaces) {
        const bonus = s.surface === surfaceType ? 0.6 : 1.0;
        const dSq =
          ((s.position[0] - point[0]) ** 2 +
            (s.position[1] - point[1]) ** 2 +
            (s.position[2] - point[2]) ** 2) *
          bonus;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = s;
        }
      }
      const fallback: Vec3Tuple = best
        ? [best.position[0], best.position[1], best.position[2]]
        : [point[0], Math.max(env.groundY, box.maxY + 0.04), point[2]];
      return {
        valid: false,
        reason: `Aterrizaje bloqueado por «${box.label}»; usando aproximación alternativa.`,
        resolvedPoint: fallback,
        usedFallback: true,
      };
    }
  }

  return {
    valid: true,
    resolvedPoint: [point[0], point[1], point[2]],
    usedFallback: false,
  };
}
