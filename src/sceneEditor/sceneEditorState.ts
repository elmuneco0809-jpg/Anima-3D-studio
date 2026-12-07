import type { ScenarioId } from '../../assets/train';

export type EditablePropId =
  // Vegetación (El Último Tren)
  | 'pino_ocote'
  | 'encino'
  | 'oyamel'
  | 'arbusto_sierra'
  | 'pasto_sierra'
  // Muebles (Casa + Estudio)
  | 'mesa_casa'
  | 'silla_casa'
  | 'lampara_casa'
  | 'escritorio'
  | 'silla'
  // Equipo técnico (Pedro + Red)
  | 'router'
  | 'celular'
  | 'herramientas'
  | 'monitor'
  | 'teclado'
  | 'raton'
  | 'paquete_datos'
  // Vía y vehículos
  | 'auto'
  | 'camioneta'
  | 'tramo_recto'
  | 'estrechamiento';

export type EditablePropGroup = 'vegetacion' | 'muebles' | 'equipo_tecnico' | 'via_red';

export interface EditablePropCategoryMeta {
  id: EditablePropGroup;
  label: string;
  shortLabel: string;
}

export const EDITABLE_PROP_CATEGORIES: readonly EditablePropCategoryMeta[] = [
  { id: 'vegetacion', label: 'Vegetación', shortLabel: 'Vegetación' },
  { id: 'muebles', label: 'Muebles', shortLabel: 'Muebles' },
  { id: 'equipo_tecnico', label: 'Equipo técnico', shortLabel: 'Equipo' },
  { id: 'via_red', label: 'Vía y red', shortLabel: 'Vía' },
];

export interface EditablePropMeta {
  id: EditablePropId;
  label: string;
  shortLabel: string;
  group: EditablePropGroup;
  footprintRadius: number;
  approxHeight: number;
  /** True when the prop reuses El Último Tren's wind vertex shader animation. */
  animatedWind?: boolean;
  /** Brief origin tag for documentation/tests (e.g. 'El Último Tren', 'Casa', 'Pedro'). */
  sourceOrigin: 'ultimo_tren' | 'casa' | 'pedro' | 'objetos';
}

export interface PendingLibraryItemMeta {
  id: string;
  label: string;
  shortLabel: string;
  group: EditablePropGroup;
  reason: string;
}

/**
 * Extensible slots for requested models that do not yet exist in the project or
 * attached HTML sources, keeping the library ready to activate as soon as a file arrives.
 */
export const PENDING_LIBRARY_ITEMS: readonly PendingLibraryItemMeta[] = [
  {
    id: 'laptop',
    label: 'Laptop',
    shortLabel: 'Laptop',
    group: 'equipo_tecnico',
    reason: 'Requiere archivo fuente',
  },
];

export const EDITABLE_PROP_CATALOG: Record<EditablePropId, EditablePropMeta> = {
  // ── Vegetación (El Último Tren) ───────────────────────────────────────
  pino_ocote: {
    id: 'pino_ocote',
    label: 'Pino',
    shortLabel: 'Pino',
    group: 'vegetacion',
    footprintRadius: 0.92,
    approxHeight: 3.48,
    animatedWind: true,
    sourceOrigin: 'ultimo_tren',
  },
  encino: {
    id: 'encino',
    label: 'Encino',
    shortLabel: 'Encino',
    group: 'vegetacion',
    footprintRadius: 1.0,
    approxHeight: 3.05,
    animatedWind: true,
    sourceOrigin: 'ultimo_tren',
  },
  oyamel: {
    id: 'oyamel',
    label: 'Oyamel',
    shortLabel: 'Oyamel',
    group: 'vegetacion',
    footprintRadius: 0.85,
    approxHeight: 3.65,
    animatedWind: true,
    sourceOrigin: 'ultimo_tren',
  },
  arbusto_sierra: {
    id: 'arbusto_sierra',
    label: 'Arbusto',
    shortLabel: 'Arbusto',
    group: 'vegetacion',
    footprintRadius: 0.52,
    approxHeight: 0.96,
    animatedWind: true,
    sourceOrigin: 'ultimo_tren',
  },
  pasto_sierra: {
    id: 'pasto_sierra',
    label: 'Pasto',
    shortLabel: 'Pasto',
    group: 'vegetacion',
    footprintRadius: 0.42,
    approxHeight: 0.56,
    animatedWind: true,
    sourceOrigin: 'ultimo_tren',
  },

  // ── Muebles (Casa + Estudio) ──────────────────────────────────────────
  mesa_casa: {
    id: 'mesa_casa',
    label: 'Mesa',
    shortLabel: 'Mesa',
    group: 'muebles',
    footprintRadius: 0.68,
    approxHeight: 0.83,
    sourceOrigin: 'casa',
  },
  silla_casa: {
    id: 'silla_casa',
    label: 'Silla',
    shortLabel: 'Silla',
    group: 'muebles',
    footprintRadius: 0.3,
    approxHeight: 0.83,
    sourceOrigin: 'casa',
  },
  lampara_casa: {
    id: 'lampara_casa',
    label: 'Lámpara',
    shortLabel: 'Lámpara',
    group: 'muebles',
    footprintRadius: 0.19,
    approxHeight: 0.46,
    sourceOrigin: 'casa',
  },
  escritorio: {
    id: 'escritorio',
    label: 'Escritorio',
    shortLabel: 'Escritorio',
    group: 'muebles',
    footprintRadius: 0.65,
    approxHeight: 0.74,
    sourceOrigin: 'objetos',
  },
  silla: {
    id: 'silla',
    label: 'Silla de oficina',
    shortLabel: 'Silla of.',
    group: 'muebles',
    footprintRadius: 0.34,
    approxHeight: 0.9,
    sourceOrigin: 'objetos',
  },

  // ── Equipo técnico (Pedro + Red) ──────────────────────────────────────
  router: {
    id: 'router',
    label: 'Router',
    shortLabel: 'Router',
    group: 'equipo_tecnico',
    footprintRadius: 0.16,
    approxHeight: 0.19,
    sourceOrigin: 'objetos',
  },
  celular: {
    id: 'celular',
    label: 'Celular',
    shortLabel: 'Celular',
    group: 'equipo_tecnico',
    footprintRadius: 0.11,
    approxHeight: 0.03,
    sourceOrigin: 'casa',
  },
  herramientas: {
    id: 'herramientas',
    label: 'Herramientas',
    shortLabel: 'Herram.',
    group: 'equipo_tecnico',
    footprintRadius: 0.12,
    approxHeight: 0.25,
    sourceOrigin: 'pedro',
  },
  monitor: {
    id: 'monitor',
    label: 'Monitor',
    shortLabel: 'Monitor',
    group: 'equipo_tecnico',
    footprintRadius: 0.3,
    approxHeight: 0.45,
    sourceOrigin: 'objetos',
  },
  teclado: {
    id: 'teclado',
    label: 'Teclado',
    shortLabel: 'Teclado',
    group: 'equipo_tecnico',
    footprintRadius: 0.24,
    approxHeight: 0.04,
    sourceOrigin: 'objetos',
  },
  raton: {
    id: 'raton',
    label: 'Ratón',
    shortLabel: 'Ratón',
    group: 'equipo_tecnico',
    footprintRadius: 0.08,
    approxHeight: 0.04,
    sourceOrigin: 'objetos',
  },
  paquete_datos: {
    id: 'paquete_datos',
    label: 'Paquete de datos',
    shortLabel: 'Paquete',
    group: 'equipo_tecnico',
    footprintRadius: 0.24,
    approxHeight: 0.34,
    sourceOrigin: 'objetos',
  },

  // ── Vía y red ─────────────────────────────────────────────────────────
  auto: {
    id: 'auto',
    label: 'Auto',
    shortLabel: 'Auto',
    group: 'via_red',
    footprintRadius: 0.62,
    approxHeight: 0.56,
    sourceOrigin: 'objetos',
  },
  camioneta: {
    id: 'camioneta',
    label: 'Camioneta',
    shortLabel: 'Camioneta',
    group: 'via_red',
    footprintRadius: 0.74,
    approxHeight: 0.68,
    sourceOrigin: 'objetos',
  },
  tramo_recto: {
    id: 'tramo_recto',
    label: 'Tramo recto',
    shortLabel: 'Tramo',
    group: 'via_red',
    footprintRadius: 0.9,
    approxHeight: 0.18,
    sourceOrigin: 'objetos',
  },
  estrechamiento: {
    id: 'estrechamiento',
    label: 'Estrechamiento',
    shortLabel: 'Embudo',
    group: 'via_red',
    footprintRadius: 0.9,
    approxHeight: 0.18,
    sourceOrigin: 'objetos',
  },
};

export const EDITABLE_PROP_ORDER: EditablePropId[] = [
  'pino_ocote',
  'encino',
  'oyamel',
  'arbusto_sierra',
  'pasto_sierra',
  'mesa_casa',
  'silla_casa',
  'lampara_casa',
  'escritorio',
  'silla',
  'router',
  'celular',
  'herramientas',
  'monitor',
  'teclado',
  'raton',
  'paquete_datos',
  'auto',
  'camioneta',
  'tramo_recto',
  'estrechamiento',
];

export function getEditablePropsByGroup(group: EditablePropGroup): EditablePropId[] {
  return EDITABLE_PROP_ORDER.filter((id) => EDITABLE_PROP_CATALOG[id].group === group);
}

export function isAnimatedWindProp(propId: EditablePropId): boolean {
  return Boolean(EDITABLE_PROP_CATALOG[propId].animatedWind);
}

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface ScenePlacedObject {
  id: string;
  propId: EditablePropId;
  label: string;
  scenario: ScenarioId;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export type SceneSelectionId = 'pedro' | string | null;

export interface PedroEditableState {
  visible: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface SceneUndoSnapshot {
  scenario: ScenarioId;
  pedro: PedroEditableState;
  objects: ScenePlacedObject[];
  selectedId: SceneSelectionId;
}

export interface SceneEditorCameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

const TWO_PI = Math.PI * 2;

export function normalizeYawRadians(rad: number): number {
  let wrapped = rad % TWO_PI;
  if (wrapped < 0) wrapped += TWO_PI;
  // Avoid -0
  return wrapped === 0 ? 0 : wrapped;
}

export function yawRadiansToDegrees(rad: number): number {
  const deg = Math.round((normalizeYawRadians(rad) * 180) / Math.PI) % 360;
  return deg === 0 ? 0 : deg;
}

export function yawDegreesToRadians(deg: number): number {
  return normalizeYawRadians((deg * Math.PI) / 180);
}

export function stepYawDegrees(currentYawRad: number, deltaDeg: number): number {
  const nextDeg = yawRadiansToDegrees(currentYawRad) + deltaDeg;
  return yawDegreesToRadians(nextDeg);
}

export function createNextObjectLabel(
  existingObjects: readonly ScenePlacedObject[],
  propId: EditablePropId,
  scenario: ScenarioId
): string {
  const baseLabel = EDITABLE_PROP_CATALOG[propId].label;
  const used = new Set(
    existingObjects.filter((obj) => obj.scenario === scenario).map((obj) => obj.label)
  );
  if (!used.has(baseLabel)) {
    return baseLabel;
  }
  let suffix = 2;
  while (used.has(`${baseLabel} ${suffix}`)) {
    suffix += 1;
  }
  return `${baseLabel} ${suffix}`;
}

export function computeSpawnPositionInView(
  cameraTarget: Vec3Tuple,
  floorY: number,
  existingInScenario: readonly ScenePlacedObject[],
  pedroPos?: Vec3Tuple,
  newPropId?: EditablePropId
): Vec3Tuple {
  const baseX = cameraTarget.x;
  const baseZ = cameraTarget.z;
  const newRadius = newPropId ? EDITABLE_PROP_CATALOG[newPropId].footprintRadius : 0.32;

  const occupied: Array<{ x: number; z: number; minDist: number }> = existingInScenario.map(
    (obj) => {
      const existingRadius = EDITABLE_PROP_CATALOG[obj.propId].footprintRadius;
      return {
        x: obj.x,
        z: obj.z,
        minDist: Math.max(0.45, Math.min(1.45, existingRadius * 0.7 + newRadius * 0.75)),
      };
    }
  );
  if (pedroPos) {
    occupied.push({
      x: pedroPos.x,
      z: pedroPos.z,
      minDist: Math.max(0.42, Math.min(1.15, 0.34 + newRadius * 0.65)),
    });
  }

  const isTooClose = (x: number, z: number): boolean =>
    occupied.some((pt) => Math.hypot(pt.x - x, pt.z - z) < pt.minDist);

  if (!isTooClose(baseX, baseZ)) {
    return {
      x: Number(baseX.toFixed(3)),
      y: Number(floorY.toFixed(3)),
      z: Number(baseZ.toFixed(3)),
    };
  }

  // Spiral search close to the camera target center so the spawned object stays right in view
  for (let ring = 1; ring <= 8; ring += 1) {
    const r = ring * 0.44;
    for (let step = 0; step < 8; step += 1) {
      const angle = (step / 8) * TWO_PI + ring * 0.35;
      const cx = baseX + Math.cos(angle) * r;
      const cz = baseZ + Math.sin(angle) * r;
      if (!isTooClose(cx, cz)) {
        return {
          x: Number(cx.toFixed(3)),
          y: Number(floorY.toFixed(3)),
          z: Number(cz.toFixed(3)),
        };
      }
    }
  }

  return {
    x: Number((baseX + 0.65).toFixed(3)),
    y: Number(floorY.toFixed(3)),
    z: Number((baseZ + 0.35).toFixed(3)),
  };
}

export function addSceneObject(
  objects: readonly ScenePlacedObject[],
  propId: EditablePropId,
  scenario: ScenarioId,
  pos: Vec3Tuple,
  id: string,
  yaw = 0
): { objects: ScenePlacedObject[]; created: ScenePlacedObject } {
  const created: ScenePlacedObject = {
    id,
    propId,
    label: createNextObjectLabel(objects, propId, scenario),
    scenario,
    x: Number(pos.x.toFixed(4)),
    y: Number(pos.y.toFixed(4)),
    z: Number(pos.z.toFixed(4)),
    yaw: normalizeYawRadians(yaw),
  };
  return {
    objects: [...objects, created],
    created,
  };
}

export function duplicateSceneObject(
  objects: readonly ScenePlacedObject[],
  sourceId: string,
  newId: string,
  offset = 0.28
): { objects: ScenePlacedObject[]; created: ScenePlacedObject | null } {
  const source = objects.find((obj) => obj.id === sourceId);
  if (!source) {
    return { objects: [...objects], created: null };
  }
  const meta = EDITABLE_PROP_CATALOG[source.propId];
  const shift = Math.max(offset, Math.min(1.5, meta.footprintRadius * 1.15));
  const dx = Math.cos(source.yaw) * shift;
  const dz = -Math.sin(source.yaw) * shift;
  const created: ScenePlacedObject = {
    id: newId,
    propId: source.propId,
    label: createNextObjectLabel(objects, source.propId, source.scenario),
    scenario: source.scenario,
    x: Number((source.x + dx).toFixed(4)),
    y: source.y,
    z: Number((source.z + dz).toFixed(4)),
    yaw: source.yaw,
  };
  return {
    objects: [...objects, created],
    created,
  };
}

export function removeSceneObject(
  objects: readonly ScenePlacedObject[],
  targetId: string
): ScenePlacedObject[] {
  return objects.filter((obj) => obj.id !== targetId);
}

export function updateSceneObjectTransform(
  objects: readonly ScenePlacedObject[],
  targetId: string,
  patch: Partial<Pick<ScenePlacedObject, 'x' | 'y' | 'z' | 'yaw'>>
): ScenePlacedObject[] {
  return objects.map((obj) => {
    if (obj.id !== targetId) return obj;
    return {
      ...obj,
      x: patch.x !== undefined ? Number(patch.x.toFixed(4)) : obj.x,
      y: patch.y !== undefined ? Number(patch.y.toFixed(4)) : obj.y,
      z: patch.z !== undefined ? Number(patch.z.toFixed(4)) : obj.z,
      yaw: patch.yaw !== undefined ? normalizeYawRadians(patch.yaw) : obj.yaw,
    };
  });
}

export function cloneSceneSnapshot(snapshot: SceneUndoSnapshot): SceneUndoSnapshot {
  return {
    scenario: snapshot.scenario,
    pedro: { ...snapshot.pedro },
    objects: snapshot.objects.map((o) => ({ ...o })),
    selectedId: snapshot.selectedId,
  };
}

export function pushUndoSnapshot(
  stack: readonly SceneUndoSnapshot[],
  snapshot: SceneUndoSnapshot,
  maxDepth = 40
): SceneUndoSnapshot[] {
  const next = [...stack, cloneSceneSnapshot(snapshot)];
  if (next.length > maxDepth) {
    return next.slice(next.length - maxDepth);
  }
  return next;
}

export function popUndoSnapshot(
  stack: readonly SceneUndoSnapshot[]
): { stack: SceneUndoSnapshot[]; snapshot: SceneUndoSnapshot | null } {
  if (stack.length === 0) {
    return { stack: [], snapshot: null };
  }
  const snapshot = stack[stack.length - 1];
  return {
    stack: stack.slice(0, -1),
    snapshot: cloneSceneSnapshot(snapshot),
  };
}

export function computeFocusCameraForElement(
  basePos: Vec3Tuple,
  footprintRadius: number,
  height: number,
  aspect: number,
  azimuthRad = 0.68
): SceneEditorCameraPose {
  const safeAspect = Math.max(0.45, Math.min(2.4, aspect || 1));
  const isPortrait = safeAspect < 0.85;
  const fov = isPortrait ? 44 : 38;
  const centerY = basePos.y + Math.max(0.18, height * 0.48);
  const boundingRadius = Math.max(0.42, Math.hypot(footprintRadius, height * 0.52));

  const vFovRad = (fov * Math.PI) / 180;
  const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * safeAspect);
  const limitingFov = Math.min(vFovRad, hFovRad);
  const fitDistance = (boundingRadius / Math.sin(limitingFov / 2)) * (isPortrait ? 1.55 : 1.38);
  const dist = Math.max(1.55, Math.min(12.5, fitDistance));

  const elevationRad = isPortrait ? 0.36 : 0.33;
  const horiz = Math.cos(elevationRad) * dist;
  const posX = basePos.x + Math.sin(azimuthRad) * horiz;
  const posY = centerY + Math.sin(elevationRad) * dist;
  const posZ = basePos.z + Math.cos(azimuthRad) * horiz;

  return {
    position: [Number(posX.toFixed(3)), Number(posY.toFixed(3)), Number(posZ.toFixed(3))],
    target: [Number(basePos.x.toFixed(3)), Number(centerY.toFixed(3)), Number(basePos.z.toFixed(3))],
    fov,
  };
}

export function clampHorizontalDragPosition(
  pos: { x: number; z: number },
  scenario: ScenarioId
): { x: number; z: number } {
  if (scenario === 'casa') {
    // Allow entire house interior + patio + front yard while preventing dragging off into infinity
    return {
      x: Math.max(-4.5, Math.min(16.2, pos.x)),
      z: Math.max(-8.2, Math.min(6.5, pos.z)),
    };
  }
  // El Último Tren corridor & forest clearing
  return {
    x: Math.max(-24, Math.min(24, pos.x)),
    z: Math.max(-16, Math.min(16, pos.z)),
  };
}
