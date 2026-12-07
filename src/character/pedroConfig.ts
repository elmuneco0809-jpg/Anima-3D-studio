export type CameraViewId =
  | 'frente'
  | 'perfil'
  | 'espalda'
  | 'primer_plano'
  | 'primer_plano_34'
  | 'uniforme'
  | 'cuerpo';

export type PedroPartId =
  | 'head_and_face'
  | 'hair'
  | 'torso_uniform'
  | 'arms_and_hands'
  | 'waist_and_tools'
  | 'legs_and_jeans'
  | 'boots';

export interface PedroPartMeta {
  id: PedroPartId;
  label: string;
  shortLabel: string;
}

export interface CameraPreset {
  id: CameraViewId;
  label: string;
  shortLabel: string;
  /** Direction vector from target to camera (unit length or normalized on use) */
  direction: [number, number, number];
  /** Target point in world meters */
  target: [number, number, number];
  /** Whether this preset uses the canonical full-body reference scale */
  isFullBodyReference: boolean;
  /** Desired framed span [width, height] in meters for zoomed views */
  detailSpan?: { width: number; height: number };
}

/**
 * Canonical anatomical metrics for Pedro (all values in meters).
 * Total height = exactly 1.75 m from flat boot soles (y = 0) to top of combed hair (y = 1.75).
 */
export const PEDRO_METRICS = {
  totalHeight: 1.75,
  wingspan: 1.72,
  floorY: 0.0,
  bootTopY: 0.135,
  ankleY: 0.105,
  kneeY: 0.47,
  crotchY: 0.80,
  hipY: 0.88,
  waistY: 0.955,
  beltCenterY: 0.945,
  chestCenterY: 1.24,
  shoulderY: 1.355,
  torsoTopY: 1.405,
  neckBottomY: 1.395,
  neckTopY: 1.475,
  chinY: 1.475,
  mouthY: 1.525,
  noseY: 1.565,
  eyeY: 1.595,
  headCenterY: 1.595,
  crownY: 1.75,
  stanceHalfWidth: 0.112,
} as const;

export const FULL_BODY_FRUSTUM = {
  /** Base visible height in meters (gives generous head + boot + bottom dock breathing room) */
  height: 2.26,
  /** Base visible width in meters so full 1.72 m T-pose wingspan fits comfortably on narrow screens */
  width: 1.94,
  /** Vertical center of full-body framing (slightly below mid-height so dock never covers boots) */
  centerY: 0.84,
  /** Orbit distance for orthographic camera (keeps clip planes clean) */
  distance: 4.5,
} as const;

export const PEDRO_PARTS: readonly PedroPartMeta[] = [
  { id: 'head_and_face', label: 'Rostro y cabeza', shortLabel: 'Rostro' },
  { id: 'hair', label: 'Peinado', shortLabel: 'Peinado' },
  { id: 'torso_uniform', label: 'Polo IntechNology', shortLabel: 'Uniforme' },
  { id: 'arms_and_hands', label: 'Brazos y manos', shortLabel: 'Manos' },
  { id: 'waist_and_tools', label: 'Cinturón y herramientas', shortLabel: 'Herramientas' },
  { id: 'legs_and_jeans', label: 'Pantalón de mezclilla', shortLabel: 'Pantalón' },
  { id: 'boots', label: 'Botas cafés', shortLabel: 'Botas' },
] as const;

export const CAMERA_PRESETS: Record<CameraViewId, CameraPreset> = {
  frente: {
    id: 'frente',
    label: 'Frente',
    shortLabel: 'Frente',
    direction: [0, 0.06, 1],
    target: [0, FULL_BODY_FRUSTUM.centerY, 0],
    isFullBodyReference: true,
  },
  perfil: {
    id: 'perfil',
    label: 'Perfil',
    shortLabel: 'Perfil',
    // +X is Pedro's left side (shows face profile + left-hip tool pouch + hair sweep)
    direction: [1, 0.06, 0],
    target: [0, FULL_BODY_FRUSTUM.centerY, 0],
    isFullBodyReference: true,
  },
  espalda: {
    id: 'espalda',
    label: 'Espalda',
    shortLabel: 'Espalda',
    direction: [0, 0.06, -1],
    target: [0, FULL_BODY_FRUSTUM.centerY, 0],
    isFullBodyReference: true,
  },
  primer_plano: {
    id: 'primer_plano',
    label: 'Primer plano',
    shortLabel: 'Primer plano',
    direction: [0, 0.03, 1],
    // Framed cleanly on head & shoulders with generous room above bottom panel on desktop & iPhone
    target: [0, 1.48, 0.02],
    isFullBodyReference: false,
    detailSpan: { width: 0.56, height: 0.60 },
  },
  primer_plano_34: {
    id: 'primer_plano_34',
    label: 'Primer plano 3/4',
    shortLabel: '3/4 rostro',
    // Classic 33° 3/4 portrait angle showing nose, mustache, jaw opening, and teeth volume cleanly
    direction: [0.54, 0.04, 0.84],
    target: [0, 1.48, 0.02],
    isFullBodyReference: false,
    detailSpan: { width: 0.56, height: 0.60 },
  },
  uniforme: {
    id: 'uniforme',
    label: 'Detalle del uniforme',
    shortLabel: 'Uniforme',
    direction: [0, 0.04, 1],
    target: [0.01, 1.13, 0],
    isFullBodyReference: false,
    detailSpan: { width: 0.78, height: 0.80 },
  },
  cuerpo: {
    id: 'cuerpo',
    label: 'Cuerpo completo',
    shortLabel: 'Cuerpo completo',
    direction: [0, 0.06, 1],
    target: [0, FULL_BODY_FRUSTUM.centerY, 0],
    isFullBodyReference: true,
  },
};

export const CAMERA_VIEW_ORDER: readonly CameraViewId[] = [
  'frente',
  'perfil',
  'espalda',
  'primer_plano',
  'uniforme',
  'cuerpo',
];

export interface OrthoFrustumBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
  visibleWidth: number;
  visibleHeight: number;
}

/**
 * Computes orthographic camera bounds that guarantee Pedro's entire 1.75 m height
 * and 1.72 m T-pose wingspan remain visible on both desktop (landscape) and iPhone (portrait).
 * Because every full-body preset uses zoom = 1.0 against these same bounds,
 * Frente, Perfil, Espalda, and Cuerpo completo strictly preserve identical visual scale.
 */
export function computeOrthoFrustum(
  viewportWidth: number,
  viewportHeight: number
): OrthoFrustumBounds {
  const safeW = Math.max(1, viewportWidth);
  const safeH = Math.max(1, viewportHeight);
  const aspect = safeW / safeH;

  const visibleHeight = Math.max(
    FULL_BODY_FRUSTUM.height,
    FULL_BODY_FRUSTUM.width / aspect
  );
  const visibleWidth = visibleHeight * aspect;

  return {
    left: -visibleWidth / 2,
    right: visibleWidth / 2,
    top: visibleHeight / 2,
    bottom: -visibleHeight / 2,
    visibleWidth,
    visibleHeight,
  };
}

/**
 * Computes the orthographic zoom factor for a given preset and viewport dimensions.
 * Full-body reference presets always return exactly 1.0.
 */
export function computePresetZoom(
  presetId: CameraViewId,
  viewportWidth: number,
  viewportHeight: number
): number {
  const preset = CAMERA_PRESETS[presetId];
  if (preset.isFullBodyReference || !preset.detailSpan) {
    return 1.0;
  }

  const frustum = computeOrthoFrustum(viewportWidth, viewportHeight);
  const zoomByHeight = frustum.visibleHeight / preset.detailSpan.height;
  const zoomByWidth = frustum.visibleWidth / preset.detailSpan.width;
  return Math.max(1.2, Math.min(zoomByHeight, zoomByWidth));
}

/**
 * Computes the camera world position for a preset at the canonical orthographic distance.
 */
export function computePresetPosition(presetId: CameraViewId): [number, number, number] {
  const preset = CAMERA_PRESETS[presetId];
  const [dx, dy, dz] = preset.direction;
  const len = Math.hypot(dx, dy, dz) || 1;
  const dist = FULL_BODY_FRUSTUM.distance;
  return [
    preset.target[0] + (dx / len) * dist,
    preset.target[1] + (dy / len) * dist,
    preset.target[2] + (dz / len) * dist,
  ];
}

/**
 * Pure helper to determine scale factor needed to normalize any measured height
 * to exact 1.75 m while keeping feet planted at y = 0.
 */
export function computeHeightNormalizationScale(measuredHeight: number): number {
  if (!Number.isFinite(measuredHeight) || measuredHeight <= 0) {
    return 1;
  }
  return PEDRO_METRICS.totalHeight / measuredHeight;
}
