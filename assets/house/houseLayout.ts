export type HouseRoomId = 'sala' | 'pasillo' | 'dormitorio' | 'cocina' | 'patio';
export type HouseViewId = 'exterior' | 'full' | HouseRoomId;
export type HouseDoorId = 'bedroom' | 'patio';
export type HouseTimeOfDay = 'day' | 'night';

export interface HousePoint2D {
  x: number;
  z: number;
}

export interface HouseBounds2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface HouseBounds3D extends HouseBounds2D {
  minY: number;
  maxY: number;
}

export interface HouseCameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface HouseRoomSpec {
  id: HouseRoomId;
  label: string;
  shortLabel: string;
  bounds: HouseBounds2D;
  center: HousePoint2D;
  floorColor: string;
  hasRoof: boolean;
  roomCamera: HouseCameraPose;
  mapFocusCamera: HouseCameraPose;
}

export interface HouseViewOption {
  id: HouseViewId;
  label: string;
  shortLabel: string;
  isRoom: boolean;
}

export interface HouseDoorwaySpec {
  id: string;
  axis: 'x' | 'z';
  x: number;
  zCenter: number;
  width: number;
  halfWidth: number;
  height: number;
  from: HouseRoomId;
  to: HouseRoomId;
  doorId?: HouseDoorId;
  approachA: HousePoint2D;
  approachB: HousePoint2D;
}

export interface HouseDoorSpec {
  id: HouseDoorId;
  label: string;
  doorwayId: string;
  hinge: [number, number, number];
  leafWidth: number;
  leafHeight: number;
  leafThickness: number;
  closedAngleY: number;
  openAngleY: number;
  axis: 'x' | 'z';
  isGlass: boolean;
}

export interface HouseWallSpec {
  id: string;
  label: string;
  rooms: HouseRoomId[];
}

export interface HouseObstacleSpec {
  id: string;
  room: HouseRoomId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  allowUnderBed?: boolean;
}

export interface PedroHouseSpot {
  id: HouseRoomId;
  label: string;
  shortLabel: string;
  room: HouseRoomId;
  x: number;
  z: number;
  yaw: number;
}

export interface HouseDoorOpenStates {
  bedroom: boolean;
  patio: boolean;
}

export const BEDROOM_BED_SPEC = {
  center: { x: 2.78, z: -4.38 },
  width: 1.54,
  depth: 1.92,
  underClearanceY: 0.44,
  mattressTopY: 0.6,
  onBedPoint: [2.82, 0.6, -4.16] as [number, number, number],
  underBedPoint: [2.78, 0, -4.28] as [number, number, number],
  approachPoint: [4.08, 0, -3.55] as [number, number, number],
  hideApproachPoint: [3.96, 0, -4.18] as [number, number, number],
  onBedYaw: Math.atan2(4.15 - 2.82, -1.6 - -4.16),
} as const;

export const HOUSE_WORLD_BOUNDS: HouseBounds2D = {
  minX: -2.42,
  maxX: 15.35,
  minZ: -5.28,
  maxZ: 2.1,
};

export const HOUSE_FULL_BOUNDS_3D: HouseBounds3D = {
  minX: -2.95,
  maxX: 15.95,
  minY: -0.15,
  maxY: 3.9,
  minZ: -5.85,
  maxZ: 2.65,
};

export const HOUSE_EXTERIOR_BOUNDS_3D: HouseBounds3D = {
  minX: -3.1,
  maxX: 16.05,
  minY: -0.15,
  maxY: 4.1,
  minZ: -5.95,
  maxZ: 2.85,
};

export const HOUSE_ROOMS: readonly HouseRoomSpec[] = [
  {
    id: 'sala',
    label: 'Sala',
    shortLabel: 'Sala',
    bounds: { minX: -2.7, maxX: 2.7, minZ: -2.3, maxZ: 2.3 },
    center: { x: 0, z: 0 },
    floorColor: '#c3976e',
    hasRoof: true,
    roomCamera: {
      position: [-0.35, 2.25, 5.1],
      target: [0.1, 0.86, -0.35],
      fov: 38,
    },
    mapFocusCamera: {
      position: [-0.45, 2.45, 5.25],
      target: [0.15, 0.85, -0.25],
      fov: 38,
    },
  },
  {
    id: 'pasillo',
    label: 'Pasillo',
    shortLabel: 'Pasillo',
    bounds: { minX: 2.7, maxX: 5.1, minZ: -1.6, maxZ: 1.8 },
    center: { x: 3.9, z: 0.15 },
    floorColor: '#cba278',
    hasRoof: true,
    roomCamera: {
      position: [3.88, 2.1, 4.75],
      target: [3.9, 0.84, -0.25],
      fov: 39,
    },
    mapFocusCamera: {
      position: [3.9, 2.35, 4.9],
      target: [3.9, 0.82, -0.2],
      fov: 39,
    },
  },
  {
    id: 'dormitorio',
    label: 'Dormitorio',
    shortLabel: 'Dorm.',
    bounds: { minX: 1.7, maxX: 5.9, minZ: -5.6, maxZ: -1.6 },
    center: { x: 3.8, z: -3.6 },
    floorColor: '#bc9169',
    hasRoof: true,
    roomCamera: {
      position: [5.58, 2.92, -2.52],
      target: [3.38, 0.8, -3.68],
      fov: 42,
    },
    mapFocusCamera: {
      position: [5.68, 3.05, -2.42],
      target: [3.42, 0.82, -3.65],
      fov: 42,
    },
  },
  {
    id: 'cocina',
    label: 'Cocina',
    shortLabel: 'Cocina',
    bounds: { minX: 5.1, maxX: 10.5, minZ: -2.3, maxZ: 2.3 },
    center: { x: 7.8, z: 0 },
    floorColor: '#dac6a7',
    hasRoof: true,
    roomCamera: {
      position: [5.95, 1.82, 1.88],
      target: [11.2, 1.04, -0.35],
      fov: 43,
    },
    mapFocusCamera: {
      position: [6.15, 2.02, 2.08],
      target: [10.85, 1, -0.32],
      fov: 42,
    },
  },
  {
    id: 'patio',
    label: 'Patio',
    shortLabel: 'Patio',
    bounds: { minX: 10.5, maxX: 15.8, minZ: -2.5, maxZ: 2.5 },
    center: { x: 13.15, z: 0 },
    floorColor: '#b7ab94',
    hasRoof: false,
    roomCamera: {
      position: [12.15, 2.85, 6.2],
      target: [13.2, 0.92, -0.35],
      fov: 40,
    },
    mapFocusCamera: {
      position: [12.05, 3.05, 6.4],
      target: [13.2, 0.9, -0.3],
      fov: 40,
    },
  },
];

export const HOUSE_VIEWS: readonly HouseViewOption[] = [
  { id: 'exterior', label: 'Casa cerrada', shortLabel: 'Cerrada', isRoom: false },
  { id: 'full', label: 'Casa sin techo', shortLabel: 'Sin techo', isRoom: false },
  ...HOUSE_ROOMS.map((room) => ({
    id: room.id,
    label: room.label,
    shortLabel: room.shortLabel,
    isRoom: true,
  })),
];

export const HOUSE_DOORWAYS: readonly HouseDoorwaySpec[] = [
  {
    id: 'sala-pasillo',
    axis: 'x',
    x: 2.7,
    zCenter: 0.25,
    width: 1.08,
    halfWidth: 0.54,
    height: 2.15,
    from: 'sala',
    to: 'pasillo',
    approachA: { x: 2.12, z: 0.25 },
    approachB: { x: 3.26, z: 0.25 },
  },
  {
    id: 'pasillo-cocina',
    axis: 'x',
    x: 5.1,
    zCenter: 0.25,
    width: 1.08,
    halfWidth: 0.54,
    height: 2.15,
    from: 'pasillo',
    to: 'cocina',
    approachA: { x: 4.54, z: 0.25 },
    approachB: { x: 5.68, z: 0.25 },
  },
  {
    id: 'pasillo-dormitorio',
    axis: 'z',
    x: 4.15,
    zCenter: -1.6,
    width: 0.96,
    halfWidth: 0.48,
    height: 2.12,
    from: 'pasillo',
    to: 'dormitorio',
    doorId: 'bedroom',
    approachA: { x: 4.15, z: -1.04 },
    approachB: { x: 4.15, z: -2.18 },
  },
  {
    id: 'cocina-patio',
    axis: 'x',
    x: 10.5,
    zCenter: -0.15,
    width: 1.04,
    halfWidth: 0.52,
    height: 2.14,
    from: 'cocina',
    to: 'patio',
    doorId: 'patio',
    approachA: { x: 9.85, z: -0.15 },
    approachB: { x: 11.18, z: -0.15 },
  },
];

export const HOUSE_DOORS: Record<HouseDoorId, HouseDoorSpec> = {
  bedroom: {
    id: 'bedroom',
    label: 'Puerta del dormitorio',
    doorwayId: 'pasillo-dormitorio',
    hinge: [3.69, 0, -1.6],
    leafWidth: 0.92,
    leafHeight: 2.08,
    leafThickness: 0.06,
    closedAngleY: 0,
    openAngleY: 1.62,
    axis: 'z',
    isGlass: false,
  },
  patio: {
    id: 'patio',
    label: 'Puerta del patio',
    doorwayId: 'cocina-patio',
    hinge: [10.5, 0, -0.65],
    leafWidth: 1,
    leafHeight: 2.1,
    leafThickness: 0.06,
    closedAngleY: 0,
    openAngleY: -1.58,
    axis: 'x',
    isGlass: true,
  },
};

export const HOUSE_WALLS: readonly HouseWallSpec[] = [
  { id: 'house-south-facade', label: 'Fachada frontal', rooms: ['sala', 'pasillo', 'cocina'] },
  { id: 'sala-west', label: 'Pared izq. sala', rooms: ['sala'] },
  { id: 'sala-north', label: 'Pared fondo sala', rooms: ['sala'] },
  { id: 'divider-sala-pasillo', label: 'Muro sala–pasillo', rooms: ['sala', 'pasillo'] },
  { id: 'pasillo-north', label: 'Muro pasillo–dorm.', rooms: ['pasillo', 'dormitorio'] },
  { id: 'dormitorio-west', label: 'Pared izq. dorm.', rooms: ['dormitorio'] },
  { id: 'dormitorio-north', label: 'Pared fondo dorm.', rooms: ['dormitorio'] },
  { id: 'dormitorio-east', label: 'Pared der. dorm.', rooms: ['dormitorio'] },
  { id: 'divider-pasillo-cocina', label: 'Muro pasillo–cocina', rooms: ['pasillo', 'cocina'] },
  { id: 'cocina-north', label: 'Pared fondo cocina', rooms: ['cocina'] },
  { id: 'cocina-east', label: 'Muro cocina–patio', rooms: ['cocina', 'patio'] },
  { id: 'patio-barda', label: 'Barda del patio', rooms: ['patio'] },
];

export const DEFAULT_HOUSE_BOWL_POSITION: HousePoint2D = { x: 7.45, z: -0.45 };

export const HOUSE_OBSTACLES: readonly HouseObstacleSpec[] = [
  // Sala
  { id: 'sala-sofa', room: 'sala', minX: -2.35, maxX: -0.55, minZ: -2.06, maxZ: -1.18 },
  { id: 'sala-coffee-table', room: 'sala', minX: -1.85, maxX: -1.12, minZ: -0.78, maxZ: -0.12 },
  { id: 'sala-credenza', room: 'sala', minX: 0.85, maxX: 1.95, minZ: -2.06, maxZ: -1.36 },
  // Pasillo
  { id: 'pasillo-console', room: 'pasillo', minX: 2.86, maxX: 3.44, minZ: -1.54, maxZ: -1.1 },
  // Dormitorio
  {
    id: 'dormitorio-bed',
    room: 'dormitorio',
    minX: 1.98,
    maxX: 3.58,
    minZ: -5.36,
    maxZ: -3.4,
    allowUnderBed: true,
  },
  {
    id: 'dormitorio-nightstand',
    room: 'dormitorio',
    minX: 3.82,
    maxX: 4.54,
    minZ: -5.42,
    maxZ: -4.74,
  },
  {
    id: 'dormitorio-dresser',
    room: 'dormitorio',
    minX: 4.92,
    maxX: 5.72,
    minZ: -3.05,
    maxZ: -2.05,
  },
  // Cocina
  { id: 'cocina-counter', room: 'cocina', minX: 5.55, maxX: 9.36, minZ: -2.22, maxZ: -1.36 },
  { id: 'cocina-fridge', room: 'cocina', minX: 9.4, maxX: 10.32, minZ: -2.22, maxZ: -1.32 },
  { id: 'cocina-table', room: 'cocina', minX: 8.65, maxX: 9.88, minZ: 0.35, maxZ: 1.78 },
  // Patio
  { id: 'patio-planter-ne', room: 'patio', minX: 14.72, maxX: 15.65, minZ: -2.35, maxZ: -1.45 },
  { id: 'patio-planter-se', room: 'patio', minX: 14.68, maxX: 15.62, minZ: 1.15, maxZ: 2.25 },
  { id: 'patio-bench', room: 'patio', minX: 12.65, maxX: 14.25, minZ: -2.28, maxZ: -1.48 },
];

/**
 * Curated standing spots for 1.75 m Pedro in each room and the patio.
 * Every point is guaranteed clear of furniture, doorways, and pet bowl,
 * with default yaw facing the room's primary camera angle.
 */
export const PEDRO_HOUSE_SPOTS: readonly PedroHouseSpot[] = [
  {
    id: 'sala',
    label: 'Sala',
    shortLabel: 'Sala',
    room: 'sala',
    x: -0.08,
    z: 0.45,
    yaw: -0.08,
  },
  {
    id: 'pasillo',
    label: 'Pasillo',
    shortLabel: 'Pasillo',
    room: 'pasillo',
    x: 3.9,
    z: 0.25,
    yaw: 0,
  },
  {
    id: 'dormitorio',
    label: 'Dormitorio',
    shortLabel: 'Dorm.',
    room: 'dormitorio',
    x: 4.12,
    z: -3.95,
    yaw: Math.atan2(5.58 - 4.12, -2.52 - -3.95),
  },
  {
    id: 'cocina',
    label: 'Cocina',
    shortLabel: 'Cocina',
    room: 'cocina',
    x: 8.15,
    z: -0.45,
    yaw: Math.atan2(5.95 - 8.15, 1.88 - -0.45),
  },
  {
    id: 'patio',
    label: 'Patio',
    shortLabel: 'Patio',
    room: 'patio',
    x: 11.75,
    z: -0.32,
    yaw: Math.atan2(12.15 - 11.75, 6.2 - -0.32),
  },
];

export function getHouseRoom(id: HouseRoomId): HouseRoomSpec {
  return HOUSE_ROOMS.find((room) => room.id === id) ?? HOUSE_ROOMS[0];
}

export function getPedroHouseSpot(roomId: HouseRoomId): PedroHouseSpot {
  return PEDRO_HOUSE_SPOTS.find((spot) => spot.id === roomId) ?? PEDRO_HOUSE_SPOTS[0];
}

export function isHouseRoomView(viewId: HouseViewId): viewId is HouseRoomId {
  return viewId !== 'exterior' && viewId !== 'full';
}

export function computeHouseFullCamera(viewportAspect: number): HouseCameraPose {
  const aspect = Math.max(
    0.35,
    Math.min(3, Number.isFinite(viewportAspect) ? viewportAspect : 9 / 16)
  );
  const fov = aspect < 0.85 ? 40 : 38;
  const vFovRad = (fov * Math.PI) / 180;
  const tanHalfV = Math.tan(vFovRad / 2);
  const tanHalfH = tanHalfV * aspect;
  const { minX, maxX, minY, maxY, minZ, maxZ } = HOUSE_FULL_BOUNDS_3D;
  const target: [number, number, number] = [(minX + maxX) / 2, 0.9, (minZ + maxZ) / 2 + 0.15];
  const azimuthRad = (aspect < 0.85 ? 6 : 8) * (Math.PI / 180);
  const elevationRad = (aspect < 0.85 ? 38 : 34) * (Math.PI / 180);
  const cosEl = Math.cos(elevationRad);
  const fx = Math.sin(azimuthRad) * cosEl;
  const fy = Math.sin(elevationRad);
  const fz = Math.cos(azimuthRad) * cosEl;
  const rLen = Math.hypot(fz, -fx) || 1;
  const rx = fz / rLen;
  const rz = -fx / rLen;
  const ux = fy * rz;
  const uy = fz * rx - fx * rz;
  const uz = -fy * rx;
  const xs = [minX, maxX];
  const ys = [minY, maxY];
  const zs = [minZ, maxZ];
  const marginFactor = aspect < 0.85 ? 1.14 : 1.13;
  let requiredDistance = 12.5;
  for (const x of xs) {
    for (const y of ys) {
      for (const z of zs) {
        const dx = x - target[0];
        const dy = y - target[1];
        const dz = z - target[2];
        const projRight = Math.abs(dx * rx + dz * rz);
        const projUp = Math.abs(dx * ux + dy * uy + dz * uz);
        const projAlong = dx * fx + dy * fy + dz * fz;
        requiredDistance = Math.max(
          requiredDistance,
          projAlong + (projRight * marginFactor) / tanHalfH,
          projAlong + (projUp * marginFactor) / tanHalfV
        );
      }
    }
  }
  return {
    position: [
      Number((target[0] + fx * requiredDistance).toFixed(2)),
      Number((target[1] + fy * requiredDistance).toFixed(2)),
      Number((target[2] + fz * requiredDistance).toFixed(2)),
    ],
    target,
    fov,
  };
}

export function computeHouseExteriorCamera(viewportAspect: number): HouseCameraPose {
  const aspect = Math.max(
    0.35,
    Math.min(3, Number.isFinite(viewportAspect) ? viewportAspect : 9 / 16)
  );
  const fov = aspect < 0.85 ? 40 : 38;
  const vFovRad = (fov * Math.PI) / 180;
  const tanHalfV = Math.tan(vFovRad / 2);
  const tanHalfH = tanHalfV * aspect;
  const { minX, maxX, minY, maxY, minZ, maxZ } = HOUSE_EXTERIOR_BOUNDS_3D;
  const target: [number, number, number] = [
    (minX + maxX) / 2 - 0.55,
    1.45,
    (minZ + maxZ) / 2 + 0.55,
  ];
  const azimuthRad = (aspect < 0.85 ? 12 : 16) * (Math.PI / 180);
  const elevationRad = (aspect < 0.85 ? 21 : 18) * (Math.PI / 180);
  const cosEl = Math.cos(elevationRad);
  const fx = Math.sin(azimuthRad) * cosEl;
  const fy = Math.sin(elevationRad);
  const fz = Math.cos(azimuthRad) * cosEl;
  const rLen = Math.hypot(fz, -fx) || 1;
  const rx = fz / rLen;
  const rz = -fx / rLen;
  const ux = fy * rz;
  const uy = fz * rx - fx * rz;
  const uz = -fy * rx;
  const xs = [minX, maxX];
  const ys = [minY, maxY];
  const zs = [minZ, maxZ];
  const marginFactor = aspect < 0.85 ? 1.12 : 1.1;
  let requiredDistance = 14.5;
  for (const x of xs) {
    for (const y of ys) {
      for (const z of zs) {
        const dx = x - target[0];
        const dy = y - target[1];
        const dz = z - target[2];
        const projRight = Math.abs(dx * rx + dz * rz);
        const projUp = Math.abs(dx * ux + dy * uy + dz * uz);
        const projAlong = dx * fx + dy * fy + dz * fz;
        requiredDistance = Math.max(
          requiredDistance,
          projAlong + (projRight * marginFactor) / tanHalfH,
          projAlong + (projUp * marginFactor) / tanHalfV
        );
      }
    }
  }
  return {
    position: [
      Number((target[0] + fx * requiredDistance).toFixed(2)),
      Number((target[1] + fy * requiredDistance).toFixed(2)),
      Number((target[2] + fz * requiredDistance).toFixed(2)),
    ],
    target,
    fov,
  };
}

export function getHouseViewCamera(
  viewId: HouseViewId,
  viewportAspect: number,
  showRoof = false
): HouseCameraPose {
  if (viewId === 'exterior') {
    return computeHouseExteriorCamera(viewportAspect);
  }
  if (viewId === 'full') {
    return computeHouseFullCamera(viewportAspect);
  }
  const aspect = Math.max(
    0.35,
    Math.min(3, Number.isFinite(viewportAspect) ? viewportAspect : 9 / 16)
  );
  const room = getHouseRoom(viewId);
  const basePos: [number, number, number] =
    viewId === 'dormitorio' && showRoof
      ? [room.roomCamera.position[0], 2.32, room.roomCamera.position[2]]
      : [...room.roomCamera.position];
  const baseTarget: [number, number, number] = [...room.roomCamera.target];

  // On portrait phones (e.g. iPhone 390x844), horizontal FOV narrows considerably.
  // Pull room cameras back gracefully so Pedro, doorways, and added props remain
  // cleanly framed in the open upper canvas above the bottom panel.
  if (aspect < 0.85) {
    if (viewId === 'patio') {
      return {
        position: [12.1, 3.65, 8.2],
        target: [12.65, 0.58, -0.35],
        fov: 44,
      };
    }
    const pull = showRoof && viewId === 'dormitorio' ? 1.0 : 1.24;
    return {
      position: [
        Number((baseTarget[0] + (basePos[0] - baseTarget[0]) * pull).toFixed(2)),
        Number((baseTarget[1] + (basePos[1] - baseTarget[1]) * pull).toFixed(2)),
        Number((baseTarget[2] + (basePos[2] - baseTarget[2]) * pull).toFixed(2)),
      ],
      target: baseTarget,
      fov: Math.min(46, room.roomCamera.fov + 3),
    };
  }

  return {
    position: basePos,
    target: baseTarget,
    fov: room.roomCamera.fov,
  };
}

export function nearestHouseRoom(point: HousePoint2D): HouseRoomId {
  if (point.z < -1.6 && point.x >= 1.7 && point.x <= 5.9 && point.z >= -5.6) {
    return 'dormitorio';
  }
  for (const room of HOUSE_ROOMS) {
    if (room.id === 'dormitorio') continue;
    const { minX, maxX, minZ, maxZ } = room.bounds;
    if (point.x >= minX && point.x <= maxX && point.z >= minZ && point.z <= maxZ) {
      return room.id;
    }
  }
  let best: HouseRoomId = 'sala';
  let bestDist = Infinity;
  for (const room of HOUSE_ROOMS) {
    const d = Math.hypot(point.x - room.center.x, point.z - room.center.z);
    if (d < bestDist) {
      bestDist = d;
      best = room.id;
    }
  }
  return best;
}

export function isHouseRoomVisible(
  room: HouseRoomId,
  viewMode: 'exterior' | 'full' | 'room',
  activeRoom: HouseRoomId
): boolean {
  if (viewMode === 'room') {
    if (activeRoom === 'cocina' && room === 'patio') return true;
    return room === activeRoom;
  }
  return true;
}

export function isHouseWallVisible(
  wallId: string,
  viewMode: 'exterior' | 'full' | 'room',
  activeRoom: HouseRoomId,
  hiddenWalls: readonly string[] = []
): boolean {
  if (hiddenWalls.includes(wallId)) return false;
  if (viewMode === 'room') {
    const spec = HOUSE_WALLS.find((w) => w.id === wallId);
    if (!spec) return true;
    if (wallId === 'house-south-facade') return false;
    if (activeRoom === 'cocina' && wallId === 'patio-barda') return true;
    return spec.rooms.includes(activeRoom);
  }
  return true;
}

export function isInsideHouseFootprint(point: HousePoint2D, margin = 0.2): boolean {
  for (const room of HOUSE_ROOMS) {
    const { minX, maxX, minZ, maxZ } = room.bounds;
    const leftPad = room.id === 'sala' || room.id === 'dormitorio' ? margin : 0;
    const rightPad = room.id === 'patio' || room.id === 'dormitorio' ? margin : 0;
    const northPad = room.id === 'pasillo' ? 0 : margin;
    const southPad = room.id === 'dormitorio' ? 0 : margin;
    if (
      point.x >= minX + leftPad &&
      point.x <= maxX - rightPad &&
      point.z >= minZ + northPad &&
      point.z <= maxZ - southPad
    ) {
      return true;
    }
  }
  return false;
}

export function hitsDividerWall(
  point: HousePoint2D,
  radius = 0.28,
  doorOpenStates?: Partial<HouseDoorOpenStates>
): boolean {
  for (const door of HOUSE_DOORWAYS) {
    const isDoorClosed = door.doorId ? doorOpenStates?.[door.doorId] === false : false;
    if (door.axis === 'x') {
      if (Math.abs(point.x - door.x) < radius + 0.06 && point.z >= -2.35 && point.z <= 2.35) {
        const clearance = Math.max(0.14, door.halfWidth - radius * 0.45);
        if (isDoorClosed || Math.abs(point.z - door.zCenter) > clearance) {
          return true;
        }
      }
    } else if (
      Math.abs(point.z - door.zCenter) < radius + 0.06 &&
      point.x >= 1.65 &&
      point.x <= 5.95
    ) {
      const clearance = Math.max(0.14, door.halfWidth - radius * 0.45);
      if (isDoorClosed || Math.abs(point.x - door.x) > clearance) {
        return true;
      }
    }
  }
  return false;
}

export function canPlaceInHouse(
  point: HousePoint2D,
  radius = 0.28,
  others: ReadonlyArray<HousePoint2D & { radius: number }> = [],
  options?: { allowUnderBed?: boolean; doorOpenStates?: Partial<HouseDoorOpenStates> }
): boolean {
  if (!isInsideHouseFootprint(point, Math.max(0.18, radius * 0.72))) {
    return false;
  }
  if (hitsDividerWall(point, radius, options?.doorOpenStates)) {
    return false;
  }
  const pad = Math.min(0.18, radius * 0.52);
  for (const obstacle of HOUSE_OBSTACLES) {
    if (obstacle.allowUnderBed && options?.allowUnderBed) continue;
    if (
      point.x >= obstacle.minX - pad &&
      point.x <= obstacle.maxX + pad &&
      point.z >= obstacle.minZ - pad &&
      point.z <= obstacle.maxZ + pad
    ) {
      return false;
    }
  }
  return others.every(
    (other) => Math.hypot(point.x - other.x, point.z - other.z) >= radius + other.radius
  );
}

export function snapToValidHousePoint(
  candidate: HousePoint2D,
  radius = 0.28,
  fallback: HousePoint2D = { x: -0.08, z: 0.45 }
): HousePoint2D {
  const clamped: HousePoint2D = {
    x: Math.max(
      HOUSE_WORLD_BOUNDS.minX,
      Math.min(HOUSE_WORLD_BOUNDS.maxX, Number(candidate.x.toFixed(2)))
    ),
    z: Math.max(
      HOUSE_WORLD_BOUNDS.minZ,
      Math.min(HOUSE_WORLD_BOUNDS.maxZ, Number(candidate.z.toFixed(2)))
    ),
  };
  if (canPlaceInHouse(clamped, radius)) return clamped;
  for (let r = 0.16; r <= 1.6; r += 0.16) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const probe: HousePoint2D = {
        x: Number((clamped.x + Math.cos(a) * r).toFixed(2)),
        z: Number((clamped.z + Math.sin(a) * r).toFixed(2)),
      };
      if (canPlaceInHouse(probe, radius)) return probe;
    }
  }
  return canPlaceInHouse(fallback, radius) ? fallback : { x: -0.08, z: 0.45 };
}
