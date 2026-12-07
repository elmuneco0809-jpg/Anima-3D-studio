import {
  HISTORICAL_ARCHITECTURE_PROP_ORDER,
  HISTORICAL_COMMERCE_PROP_ORDER,
  HISTORICAL_CONSTRUCTION_PROP_ORDER,
  HISTORICAL_PROP_CATALOG,
  type HistoricalArchitecturePropId,
  type HistoricalCommercePropId,
  type HistoricalConstructionPropId,
  type HistoricalPropId,
} from '../civilizations/historicalProps';

export type PropCategoryId =
  | 'escritorio_router'
  | 'carretera_red'
  | 'arquitectura_historica'
  | 'construccion_historica'
  | 'comercio_cotidiano';

export type DeskPropId =
  | 'escritorio'
  | 'silla'
  | 'monitor'
  | 'teclado'
  | 'raton'
  | 'router'
  | 'escritorio_armado';

export type RoadPropId =
  | 'tramo_recto'
  | 'estrechamiento'
  | 'auto'
  | 'camioneta'
  | 'paquete_datos'
  | 'trafico_embotellamiento'
  | 'flujo_paquetes';

export type PropId = DeskPropId | RoadPropId | HistoricalPropId;

export type {
  HistoricalArchitecturePropId,
  HistoricalCommercePropId,
  HistoricalConstructionPropId,
  HistoricalPropId,
};

export type IndividualPropId = Exclude<DeskPropId, 'escritorio_armado'>;
export type RoadIndividualPropId = Exclude<
  RoadPropId,
  'trafico_embotellamiento' | 'flujo_paquetes'
>;

export interface PropCategoryMeta {
  id: PropCategoryId;
  label: string;
  shortLabel: string;
  defaultPropId: PropId;
  propOrder: readonly PropId[];
}

export type MonitorScreenMode = 'videocall' | 'off';

export type RouterLedId = 'power' | 'internet' | 'wifi';

export interface RouterLedState {
  on: boolean;
  color: string;
}

export type RouterLedMap = Record<RouterLedId, RouterLedState>;

export interface PropDimensions {
  width: number;
  depth: number;
  height: number;
}

export interface PropCardMeta {
  id: PropId;
  category: PropCategoryId;
  label: string;
  shortLabel: string;
  dimensionLabel: string;
  summary: string;
  dimensions: PropDimensions;
  /** Default camera direction (normalized or unnormalized azimuth/elevation vector) for studio inspection */
  cameraDir: readonly [number, number, number];
  /** Target framing vertical center fraction [0..1] of model height */
  targetHeightRatio: number;
  /** Padding factor around bounding sphere/box in orthographic view */
  frameMargin: number;
  /** Contact shadow footprint in meters [width, depth] */
  shadowFootprint: readonly [number, number];
  /** File path relative to repo root for README & asset inspection */
  modulePath: string;
  /** True for animated test scenes (Tráfico y embotellamiento / Flujo de paquetes) */
  isTestScene?: boolean;
}

export const DESK_TOP_Y = 0.74;
export const DESK_APRON_CLEAR_Y = 0.675;
export const DESK_LEG_INNER_HALF_X = 0.51;

export const CHAIR_SEAT_Y = 0.45;
export const MONITOR_SCREEN_WIDTH = 0.50;
export const MONITOR_SCREEN_ASPECT = 16 / 9;
export const MONITOR_SCREEN_HEIGHT = Number(
  (MONITOR_SCREEN_WIDTH / MONITOR_SCREEN_ASPECT).toFixed(4)
);

export const ROUTER_LED_ORDER: readonly RouterLedId[] = ['power', 'internet', 'wifi'] as const;

export const ROUTER_LED_LABELS: Record<RouterLedId, string> = {
  power: 'Encendido',
  internet: 'Internet',
  wifi: 'Wi-Fi',
};

export interface LedColorSwatch {
  id: string;
  label: string;
  hex: string;
}

export const ROUTER_LED_COLORS: readonly LedColorSwatch[] = [
  { id: 'green', label: 'Verde', hex: '#22c55e' },
  { id: 'blue', label: 'Azul', hex: '#0ea5e9' },
  { id: 'orange', label: 'Naranja', hex: '#f97316' },
  { id: 'red', label: 'Rojo', hex: '#ef4444' },
  { id: 'white', label: 'Blanco', hex: '#f8fafc' },
] as const;

export function createDefaultRouterLeds(): RouterLedMap {
  return {
    power: { on: true, color: '#22c55e' },
    internet: { on: true, color: '#0ea5e9' },
    wifi: { on: true, color: '#f97316' },
  };
}

export function updateSingleRouterLed(
  leds: RouterLedMap,
  ledId: RouterLedId,
  patch: Partial<RouterLedState>
): RouterLedMap {
  return {
    ...leds,
    [ledId]: {
      ...leds[ledId],
      ...patch,
    },
  };
}

export const PROP_ORDER: readonly DeskPropId[] = [
  'escritorio',
  'silla',
  'monitor',
  'teclado',
  'raton',
  'router',
  'escritorio_armado',
] as const;

export const ROAD_PROP_ORDER: readonly RoadPropId[] = [
  'tramo_recto',
  'estrechamiento',
  'auto',
  'camioneta',
  'paquete_datos',
  'trafico_embotellamiento',
  'flujo_paquetes',
] as const;

export const INDIVIDUAL_PROP_ORDER: readonly IndividualPropId[] = [
  'escritorio',
  'silla',
  'monitor',
  'teclado',
  'raton',
  'router',
] as const;

export const ROAD_INDIVIDUAL_PROP_ORDER: readonly RoadIndividualPropId[] = [
  'tramo_recto',
  'estrechamiento',
  'auto',
  'camioneta',
  'paquete_datos',
] as const;

export const PROP_CATEGORY_ORDER: readonly PropCategoryId[] = [
  'escritorio_router',
  'carretera_red',
  'arquitectura_historica',
  'construccion_historica',
  'comercio_cotidiano',
] as const;

export const PROP_CATEGORIES: Record<PropCategoryId, PropCategoryMeta> = {
  escritorio_router: {
    id: 'escritorio_router',
    label: 'Escritorio y router',
    shortLabel: 'Escritorio',
    defaultPropId: 'escritorio_armado',
    propOrder: PROP_ORDER,
  },
  carretera_red: {
    id: 'carretera_red',
    label: 'Carretera y red',
    shortLabel: 'Carretera y red',
    defaultPropId: 'trafico_embotellamiento',
    propOrder: ROAD_PROP_ORDER,
  },
  arquitectura_historica: {
    id: 'arquitectura_historica',
    label: 'Arquitectura histórica',
    shortLabel: 'Arquitectura',
    defaultPropId: 'columna_romana',
    propOrder: HISTORICAL_ARCHITECTURE_PROP_ORDER,
  },
  construccion_historica: {
    id: 'construccion_historica',
    label: 'Construcción histórica',
    shortLabel: 'Construcción',
    defaultPropId: 'grua_romana',
    propOrder: HISTORICAL_CONSTRUCTION_PROP_ORDER,
  },
  comercio_cotidiano: {
    id: 'comercio_cotidiano',
    label: 'Comercio y cotidianos',
    shortLabel: 'Comercio / Jabón',
    defaultPropId: 'barra_jabon',
    propOrder: HISTORICAL_COMMERCE_PROP_ORDER,
  },
};

export const PROP_CATALOG: Record<PropId, PropCardMeta> = {
  escritorio: {
    id: 'escritorio',
    category: 'escritorio_router',
    label: 'Escritorio',
    shortLabel: 'Escritorio',
    dimensionLabel: '1.20 × 0.60 × 0.74 m',
    summary: 'Madera clara con amplio espacio libre para las piernas',
    dimensions: { width: 1.2, depth: 0.6, height: DESK_TOP_Y },
    cameraDir: [0.68, 0.42, 0.84],
    targetHeightRatio: 0.52,
    frameMargin: 1.38,
    shadowFootprint: [1.46, 0.88],
    modulePath: 'assets/props/desk.ts',
  },
  silla: {
    id: 'silla',
    category: 'escritorio_router',
    label: 'Silla',
    shortLabel: 'Silla',
    dimensionLabel: 'Asiento 0.45 m · 0.48 × 0.48 m',
    summary: 'Respaldo curvo y asiento acolchado para acercar al escritorio',
    dimensions: { width: 0.48, depth: 0.48, height: 0.83 },
    cameraDir: [0.74, 0.36, 0.84],
    targetHeightRatio: 0.5,
    frameMargin: 1.42,
    shadowFootprint: [0.68, 0.68],
    modulePath: 'assets/props/chair.ts',
  },
  monitor: {
    id: 'monitor',
    category: 'escritorio_router',
    label: 'Monitor',
    shortLabel: 'Monitor',
    dimensionLabel: 'Pantalla 0.50 m (16:9)',
    summary: 'Pantalla independiente con textura reemplazable de videollamada',
    dimensions: { width: 0.53, depth: 0.19, height: 0.43 },
    cameraDir: [0.18, 0.14, 1.0],
    targetHeightRatio: 0.54,
    frameMargin: 1.42,
    shadowFootprint: [0.44, 0.28],
    modulePath: 'assets/props/monitor.ts',
  },
  teclado: {
    id: 'teclado',
    category: 'escritorio_router',
    label: 'Teclado',
    shortLabel: 'Teclado',
    dimensionLabel: '0.43 × 0.15 × 0.03 m',
    summary: 'Teclas en relieve de alto contraste legibles en primer plano',
    dimensions: { width: 0.43, depth: 0.148, height: 0.032 },
    cameraDir: [0.22, 0.78, 0.72],
    targetHeightRatio: 0.5,
    frameMargin: 1.36,
    shadowFootprint: [0.49, 0.21],
    modulePath: 'assets/props/keyboard.ts',
  },
  raton: {
    id: 'raton',
    category: 'escritorio_router',
    label: 'Ratón',
    shortLabel: 'Ratón',
    dimensionLabel: '0.11 m de largo',
    summary: 'Carcasa ergonómica redondeada con rueda de desplazamiento',
    dimensions: { width: 0.064, depth: 0.11, height: 0.039 },
    cameraDir: [0.76, 0.54, 0.78],
    targetHeightRatio: 0.48,
    frameMargin: 1.45,
    shadowFootprint: [0.11, 0.16],
    modulePath: 'assets/props/mouse.ts',
  },
  router: {
    id: 'router',
    category: 'escritorio_router',
    label: 'Router',
    shortLabel: 'Router',
    dimensionLabel: '0.20 m · 3 LEDs + cable',
    summary: 'Cable de alimentación y luces independientes de estado',
    dimensions: { width: 0.2, depth: 0.135, height: 0.165 },
    cameraDir: [0.34, 0.32, 0.96],
    targetHeightRatio: 0.42,
    frameMargin: 1.48,
    shadowFootprint: [0.32, 0.24],
    modulePath: 'assets/props/router.ts',
  },
  escritorio_armado: {
    id: 'escritorio_armado',
    category: 'escritorio_router',
    label: 'Escritorio armado',
    shortLabel: 'Armado',
    dimensionLabel: '6 piezas a escala 1:1 m',
    summary: 'Escritorio, silla, monitor, teclado, ratón y router ensamblados',
    dimensions: { width: 1.2, depth: 0.92, height: 1.17 },
    cameraDir: [0.72, 0.42, 0.88],
    targetHeightRatio: 0.48,
    frameMargin: 1.4,
    shadowFootprint: [1.56, 1.28],
    modulePath: 'assets/props/assembledDesk.ts',
  },
  tramo_recto: {
    id: 'tramo_recto',
    category: 'carretera_red',
    label: 'Tramo recto',
    shortLabel: 'Tramo recto',
    dimensionLabel: '2 carriles · 0.80 × 0.47 m',
    summary: 'Carretera de dos carriles en el mismo sentido (+Z) con empalme exacto',
    dimensions: { width: 0.472, depth: 0.80, height: 0.036 },
    cameraDir: [0.64, 0.72, 0.80],
    targetHeightRatio: 0.5,
    frameMargin: 1.32,
    shadowFootprint: [0.62, 0.96],
    modulePath: 'assets/props/roadStraight.ts',
  },
  estrechamiento: {
    id: 'estrechamiento',
    category: 'carretera_red',
    label: 'Estrechamiento',
    shortLabel: 'Estrechamiento',
    dimensionLabel: '2 a 1 carril · 1.00 m',
    summary: 'Reducción gradual con puntos de referencia para animar en ANIMA',
    dimensions: { width: 0.472, depth: 1.00, height: 0.068 },
    cameraDir: [0.66, 0.72, 0.80],
    targetHeightRatio: 0.45,
    frameMargin: 1.32,
    shadowFootprint: [0.62, 1.16],
    modulePath: 'assets/props/roadBottleneck.ts',
  },
  auto: {
    id: 'auto',
    category: 'carretera_red',
    label: 'Auto',
    shortLabel: 'Auto',
    dimensionLabel: '0.144 × 0.228 m · eje +Z',
    summary: 'Compacto con ventanas, faros, 4 ruedas y carrocería editable',
    dimensions: { width: 0.144, depth: 0.228, height: 0.108 },
    cameraDir: [0.80, 0.42, 0.84],
    targetHeightRatio: 0.48,
    frameMargin: 1.44,
    shadowFootprint: [0.22, 0.30],
    modulePath: 'assets/props/car.ts',
  },
  camioneta: {
    id: 'camioneta',
    category: 'carretera_red',
    label: 'Camioneta',
    shortLabel: 'Camioneta',
    dimensionLabel: '0.148 × 0.264 m · pickup',
    summary: 'Pickup con caja trasera abierta, barra y carrocería editable',
    dimensions: { width: 0.148, depth: 0.264, height: 0.122 },
    cameraDir: [0.82, 0.44, 0.80],
    targetHeightRatio: 0.48,
    frameMargin: 1.44,
    shadowFootprint: [0.23, 0.34],
    modulePath: 'assets/props/pickup.ts',
  },
  paquete_datos: {
    id: 'paquete_datos',
    category: 'carretera_red',
    label: 'Paquete de datos',
    shortLabel: 'Paquete',
    dimensionLabel: 'Cubo 0.088 m · editable',
    summary: 'Cubo de bordes suaves con color, escala y visibilidad por instancia',
    dimensions: { width: 0.088, depth: 0.088, height: 0.089 },
    cameraDir: [0.76, 0.56, 0.80],
    targetHeightRatio: 0.5,
    frameMargin: 1.52,
    shadowFootprint: [0.15, 0.15],
    modulePath: 'assets/props/dataPacket.ts',
  },
  trafico_embotellamiento: {
    id: 'trafico_embotellamiento',
    category: 'carretera_red',
    label: 'Tráfico y embotellamiento',
    shortLabel: 'Tráfico',
    dimensionLabel: '1.80 m · 6 vehículos',
    summary: 'Prueba animada de flujo fluido y fila con frenado sin colisiones',
    dimensions: { width: 0.472, depth: 1.80, height: 0.16 },
    cameraDir: [0.82, 0.76, 0.62],
    targetHeightRatio: 0.45,
    frameMargin: 1.24,
    shadowFootprint: [0.68, 1.98],
    modulePath: 'assets/props/trafficScene.ts',
    isTestScene: true,
  },
  flujo_paquetes: {
    id: 'flujo_paquetes',
    category: 'carretera_red',
    label: 'Flujo de paquetes',
    shortLabel: 'Paquetes',
    dimensionLabel: '6 instancias · pérdida',
    summary: 'Copias en línea con pausa en cola y desaparición de un paquete',
    dimensions: { width: 0.22, depth: 1.36, height: 0.18 },
    cameraDir: [0.84, 0.68, 0.66],
    targetHeightRatio: 0.48,
    frameMargin: 1.28,
    shadowFootprint: [0.34, 1.50],
    modulePath: 'assets/props/packetFlowScene.ts',
    isTestScene: true,
  },
  ...HISTORICAL_PROP_CATALOG,
};

export interface AssembledPlacement {
  position: readonly [number, number, number];
  rotationY: number;
}

/**
 * Exact 1:1 meter coordinates for "Escritorio armado".
 * Every prop has its origin at bottom-center (y = 0), so floor props rest at y = 0
 * and tabletop props rest flush on the desk surface at y = DESK_TOP_Y (0.74 m).
 */
export const ASSEMBLED_DESK_LAYOUT: Record<IndividualPropId, AssembledPlacement> = {
  escritorio: { position: [0, 0, 0], rotationY: 0 },
  silla: { position: [-0.04, 0, 0.44], rotationY: Math.PI - 0.14 },
  monitor: { position: [-0.08, DESK_TOP_Y, -0.145], rotationY: 0 },
  teclado: { position: [-0.08, DESK_TOP_Y, 0.105], rotationY: 0 },
  raton: { position: [0.225, DESK_TOP_Y, 0.115], rotationY: -0.05 },
  router: { position: [0.42, DESK_TOP_Y, -0.14], rotationY: -0.24 },
};

/**
 * Computes orthographic camera zoom so any prop (from the 0.088 m data packet up to the 1.80 m traffic diorama)
 * fills the studio viewport comfortably on desktop and iPhone without overlapping HUD controls.
 */
export function computePropOrthoZoom(
  propId: PropId,
  viewportWidth: number,
  viewportHeight: number,
  baseFrustumHeight = 2.38
): number {
  const meta = PROP_CATALOG[propId];
  const aspect = Math.max(0.45, viewportWidth / Math.max(1, viewportHeight));
  const { width, depth, height } = meta.dimensions;
  const diagXZ = Math.hypot(width, depth);
  const projectedWidth = Math.max(width, diagXZ * 0.86);
  const projectedHeight = Math.max(height, diagXZ * 0.46 + height * 0.72);

  // Reserve vertical space for top header & bottom cards dock (especially on portrait mobile)
  const verticalReserve = aspect < 0.82 ? 0.58 : 0.68;
  const horizontalReserve = aspect < 0.82 ? 0.90 : 0.78;

  const zoomForHeight = (baseFrustumHeight * verticalReserve) / (projectedHeight * meta.frameMargin);
  const zoomForWidth =
    (baseFrustumHeight * aspect * horizontalReserve) / (projectedWidth * meta.frameMargin);

  return Math.max(0.22, Math.min(20.0, Math.min(zoomForHeight, zoomForWidth)));
}
