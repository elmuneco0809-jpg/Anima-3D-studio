export type ScenarioId =
  | 'casa'
  | 'ultimo_tren'
  | 'constantinopla'
  | 'foro_romano'
  | 'campamento_legiones'
  | 'construccion_historica'
  | 'bano_moderno';

export type TrainViewId = 'exterior' | 'cabina' | 'vagon' | 'lateral';

export type TrainPedroSpotId = 'vias' | 'vagon' | 'cabina';

export type TrainGroupId = 'locomotora' | 'vagon' | 'vias' | 'vegetacion' | 'esqueleto';

export interface TrainBounds3D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface TrainCameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  minDistance: number;
  maxDistance: number;
  minPolarAngle: number;
  maxPolarAngle: number;
}

export interface TrainViewOption {
  id: TrainViewId;
  label: string;
  shortLabel: string;
  isInterior: boolean;
}

export interface PedroTrainSpot {
  id: TrainPedroSpotId;
  label: string;
  shortLabel: string;
  /** Position in native El Último Tren local meters (before TRAIN_SCENE_SCALE). */
  localX: number;
  localY: number;
  localZ: number;
  /** World-space position in Visor 3D de Pedro meters (after TRAIN_SCENE_SCALE). */
  x: number;
  y: number;
  z: number;
  yaw: number;
  isInterior: boolean;
  defaultView: TrainViewId;
}

export interface TrainGroupOption {
  id: TrainGroupId;
  label: string;
  shortLabel: string;
}

export interface TrainWindState {
  time: number;
  phase: 'calm' | 'breeze' | 'gust';
  intensity: number;
  targetIntensity: number;
  baseAngle: number;
  angle: number;
  dirX: number;
  dirZ: number;
  speedMps: number;
  vx: number;
  vz: number;
  gustEnvelope: number;
  gustTimer: number;
  gustAge: number;
  gustDuration: number;
  gustPeak: number;
  calmTimer: number;
  calmAge: number;
  calmDuration: number;
  seq: number;
}

/**
 * Uniform architectural scale factor matching the original HTML's FER_SCALE = 0.82
 * (1 / 0.82 ≈ 1.22). Keeps 100% of train, cab, wagon, rail, and forest proportions
 * identical while letting 1.75 m Pedro stand naturally inside the wagon (2.05 m ceiling)
 * and locomotive cab (2.07 m ceiling) without clipping through the roof or lamps.
 */
export const TRAIN_SCENE_SCALE = 1.22;

export const TRAIN_TILE_SIZE = 48;
export const TRAIN_BASE_GROUND_Y = -0.242;

export const WAGON_INTERIOR_BOUNDS: TrainBounds3D = {
  minX: -8.52,
  maxX: -1.16,
  minY: 1.52,
  maxY: 3.2,
  minZ: -1.09,
  maxZ: 1.09,
};

export const LOCO_INTERIOR_BOUNDS: TrainBounds3D = {
  minX: 0.25,
  maxX: 2.53,
  minY: 1.52,
  maxY: 3.22,
  minZ: -1.06,
  maxZ: 1.06,
};

export const TRAIN_REAR_EXIT = {
  hingeX: -8.625,
  hingeY: 1.52,
  hingeZ: -0.44,
  doorWidth: 0.88,
  doorHeight: 1.46,
  openAngle: 1.8,
} as const;

export const TRAIN_INTERIOR_LAMPS = {
  wagonRear: [-6.35, 3.04, 0] as const,
  wagonFront: [-3.33, 3.04, 0] as const,
  cab: [1.38, 3.08, 0] as const,
};

export const TRAIN_VIEWS: readonly TrainViewOption[] = [
  { id: 'exterior', label: 'Exterior', shortLabel: 'Exterior', isInterior: false },
  { id: 'cabina', label: 'Cabina', shortLabel: 'Cabina', isInterior: true },
  { id: 'vagon', label: 'Interior del vagón', shortLabel: 'Vagón', isInterior: true },
  { id: 'lateral', label: 'Vista lateral', shortLabel: 'Lateral', isInterior: false },
];

export const TRAIN_PART_GROUPS: readonly TrainGroupOption[] = [
  { id: 'locomotora', label: 'Locomotora azul', shortLabel: 'Locomotora' },
  { id: 'vagon', label: 'Vagón café', shortLabel: 'Vagón' },
  { id: 'vias', label: 'Vías y balasto', shortLabel: 'Vías' },
  { id: 'vegetacion', label: 'Bosque serrano', shortLabel: 'Bosque' },
  { id: 'esqueleto', label: 'Esqueleto de cabina', shortLabel: 'Esqueleto' },
];

export function createDefaultTrainGroupVisibility(): Record<TrainGroupId, boolean> {
  return {
    locomotora: true,
    vagon: true,
    vias: true,
    vegetacion: true,
    esqueleto: true,
  };
}

function toWorldSpot(
  id: TrainPedroSpotId,
  label: string,
  shortLabel: string,
  localX: number,
  localY: number,
  localZ: number,
  yaw: number,
  isInterior: boolean,
  defaultView: TrainViewId
): PedroTrainSpot {
  return {
    id,
    label,
    shortLabel,
    localX,
    localY,
    localZ,
    x: Number((localX * TRAIN_SCENE_SCALE).toFixed(3)),
    y: Number((localY * TRAIN_SCENE_SCALE).toFixed(3)),
    z: Number((localZ * TRAIN_SCENE_SCALE).toFixed(3)),
    yaw,
    isInterior,
    defaultView,
  };
}

/**
 * Curated standing spots for 1.75 m Pedro:
 * - vias: trackside shoulder beside the locomotive & open gangway
 * - vagon: center aisle of the brown wooden cargo wagon (clear of crates, barrels, shelves & sacks)
 * - cabina: open left-center cab floor beside the driver's seat & console
 */
export const PEDRO_TRAIN_SPOTS: readonly PedroTrainSpot[] = [
  toWorldSpot('vias', 'Junto a las vías', 'Vías', 0.45, TRAIN_BASE_GROUND_Y, 2.75, 0.28, false, 'exterior'),
  toWorldSpot('vagon', 'Dentro del vagón', 'Vagón', -4.75, WAGON_INTERIOR_BOUNDS.minY, 0.06, -Math.PI * 0.46, true, 'vagon'),
  toWorldSpot('cabina', 'En la cabina', 'Cabina', 1.48, LOCO_INTERIOR_BOUNDS.minY, -0.42, -Math.PI * 0.36, true, 'cabina'),
];

export function getPedroTrainSpot(id: TrainPedroSpotId): PedroTrainSpot {
  return PEDRO_TRAIN_SPOTS.find((s) => s.id === id) ?? PEDRO_TRAIN_SPOTS[0];
}

export function isTrainViewInterior(viewId: TrainViewId): boolean {
  return viewId === 'cabina' || viewId === 'vagon';
}

export function getTrainViewCamera(
  viewId: TrainViewId,
  viewportAspect: number
): TrainCameraPose {
  const aspect = Math.max(
    0.35,
    Math.min(3, Number.isFinite(viewportAspect) ? viewportAspect : 16 / 9)
  );
  const isPortrait = aspect < 0.85;
  const s = TRAIN_SCENE_SCALE;

  if (viewId === 'exterior') {
    const distMult = isPortrait ? 1.38 : 1.0;
    return {
      position: [
        Number((10.4 * distMult * s).toFixed(2)),
        Number((5.6 * (isPortrait ? 1.15 : 1.0) * s).toFixed(2)),
        Number((13.4 * distMult * s).toFixed(2)),
      ],
      target: [Number((-0.45 * s).toFixed(2)), Number((1.85 * s).toFixed(2)), 0],
      fov: isPortrait ? 48 : 42,
      minDistance: 4.5,
      maxDistance: 42,
      minPolarAngle: 0.22,
      maxPolarAngle: Math.PI * 0.485,
    };
  }

  if (viewId === 'lateral') {
    const distMult = isPortrait ? 1.56 : 1.0;
    return {
      position: [
        Number((-0.95 * s).toFixed(2)),
        Number((2.45 * s).toFixed(2)),
        Number((18.8 * distMult * s).toFixed(2)),
      ],
      target: [Number((-0.95 * s).toFixed(2)), Number((1.75 * s).toFixed(2)), 0],
      fov: isPortrait ? 46 : 40,
      minDistance: 5.5,
      maxDistance: 46,
      minPolarAngle: 0.25,
      maxPolarAngle: Math.PI * 0.485,
    };
  }

  if (viewId === 'cabina') {
    // Positioned cleanly inside rear-left of locomotive cab (x: 0.25..2.53, z: -1.06..1.06, y: 1.52..3.22)
    // framing the control console, gauges, notebook, drive lever, seated skeleton, Pedro, and panoramic windshield.
    return {
      position: [
        Number((0.48 * s).toFixed(3)),
        Number((2.52 * s).toFixed(3)),
        Number((-0.52 * s).toFixed(3)),
      ],
      target: [
        Number((1.66 * s).toFixed(3)),
        Number((2.22 * s).toFixed(3)),
        Number((0.22 * s).toFixed(3)),
      ],
      fov: isPortrait ? 68 : 60,
      minDistance: 0.35,
      maxDistance: 1.95,
      minPolarAngle: 0.45,
      maxPolarAngle: Math.PI * 0.72,
    };
  }

  // 'vagon': inside the brown cargo wagon rear aisle looking forward (+X) past crates,
  // shelves, barrels, coal sacks, glowing ceiling lamps, open windows with pines, Pedro, and doorway to cab.
  return {
    position: [
      Number((-7.12 * s).toFixed(3)),
      Number((2.46 * s).toFixed(3)),
      Number((0.08 * s).toFixed(3)),
    ],
    target: [
      Number((-4.55 * s).toFixed(3)),
      Number((2.18 * s).toFixed(3)),
      Number((0.02 * s).toFixed(3)),
    ],
    fov: isPortrait ? 68 : 60,
    minDistance: 0.65,
    maxDistance: 4.2,
    minPolarAngle: 0.42,
    maxPolarAngle: Math.PI * 0.72,
  };
}

function windNoise(step: number): number {
  const v = Math.sin((step + 1) * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function createTrainWindState(): TrainWindState {
  const baseAngle = 2.32;
  const intensity = 0.42;
  const speedMps = 0.35 + intensity * 2.55;
  return {
    time: 0,
    phase: 'breeze',
    intensity,
    targetIntensity: intensity,
    baseAngle,
    angle: baseAngle,
    dirX: Math.cos(baseAngle),
    dirZ: Math.sin(baseAngle),
    speedMps,
    vx: Math.cos(baseAngle) * speedMps,
    vz: Math.sin(baseAngle) * speedMps,
    gustEnvelope: 0,
    gustTimer: 8.0,
    gustAge: 0,
    gustDuration: 5.5,
    gustPeak: 0.78,
    calmTimer: 24.0,
    calmAge: 0,
    calmDuration: 8.0,
    seq: 1,
  };
}

export function stepTrainWind(wind: TrainWindState, dt: number): void {
  const step = Math.max(0, Math.min(dt, 0.08));
  wind.time += step;
  const t = wind.time;
  wind.angle = wind.baseAngle + Math.sin(t * 0.072) * 0.24 + Math.cos(t * 0.039 + 1.15) * 0.14;
  let target = 0.36 + Math.sin(t * 0.18) * 0.065 + Math.cos(t * 0.105 + 0.8) * 0.045;

  if (wind.gustAge < wind.gustDuration && wind.gustTimer <= 0) {
    wind.gustAge += step;
    const u = Math.min(1, wind.gustAge / wind.gustDuration);
    wind.gustEnvelope = Math.pow(Math.sin(Math.PI * u), 1.35);
    target = target + (wind.gustPeak - target) * wind.gustEnvelope;
    if (wind.gustAge >= wind.gustDuration) {
      wind.gustEnvelope = 0;
      wind.gustAge = 0;
      wind.seq++;
      wind.gustTimer = 14.0 + windNoise(wind.seq * 3 + 1) * 16.0;
      wind.gustDuration = 4.8 + windNoise(wind.seq * 3 + 2) * 3.0;
      wind.gustPeak = 0.68 + windNoise(wind.seq * 3 + 3) * 0.2;
    }
  } else {
    wind.gustEnvelope = Math.max(0, wind.gustEnvelope - step * 0.8);
    wind.gustTimer = Math.max(0, wind.gustTimer - step);
    if (wind.gustTimer <= 0 && wind.calmTimer > 0) {
      wind.gustAge = 0;
    }
  }

  if (wind.gustEnvelope < 0.04) {
    if (wind.calmAge < wind.calmDuration && wind.calmTimer <= 0) {
      wind.calmAge += step;
      const u = Math.min(1, wind.calmAge / wind.calmDuration);
      const calmEnv = Math.sin(Math.PI * u);
      target = target * (1 - calmEnv * 0.58) + 0.15 * calmEnv;
      if (wind.calmAge >= wind.calmDuration) {
        wind.calmAge = 0;
        wind.seq++;
        wind.calmTimer = 22.0 + windNoise(wind.seq * 5 + 4) * 18.0;
        wind.calmDuration = 6.5 + windNoise(wind.seq * 5 + 5) * 4.5;
      }
    } else {
      wind.calmTimer = Math.max(0, wind.calmTimer - step);
      if (wind.calmTimer <= 0) wind.calmAge = 0;
    }
  }

  wind.targetIntensity = Math.max(0.1, Math.min(0.94, target));
  const smooth = 1 - Math.exp(-1.55 * step);
  wind.intensity = Math.max(
    0.05,
    Math.min(1.0, wind.intensity + (wind.targetIntensity - wind.intensity) * smooth)
  );
  wind.phase = wind.intensity >= 0.58 ? 'gust' : wind.intensity <= 0.25 ? 'calm' : 'breeze';
  wind.dirX = Math.cos(wind.angle);
  wind.dirZ = Math.sin(wind.angle);
  wind.speedMps = 0.35 + wind.intensity * 2.55;
  wind.vx = wind.dirX * wind.speedMps;
  wind.vz = wind.dirZ * wind.speedMps;
}
