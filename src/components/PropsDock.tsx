import { useEffect, useRef, type ChangeEvent } from 'react';
import {
  Activity,
  Anchor,
  Armchair,
  Box,
  Car,
  Castle,
  Coins,
  Columns3,
  Crown,
  Droplets,
  Flag,
  Focus,
  GitMerge,
  Hammer,
  ImageUp,
  Keyboard,
  Landmark,
  Layers,
  Monitor,
  MonitorOff,
  Mouse,
  Package,
  Pause,
  Play,
  Power,
  RotateCcw,
  Route,
  Router,
  ScrollText,
  Shield,
  ShoppingBag,
  Sparkles,
  Store,
  Table2,
  Truck,
  Video,
  Waypoints,
} from 'lucide-react';
import {
  PACKET_COLOR_PALETTE,
  PROP_CATALOG,
  PROP_CATEGORIES,
  PROP_CATEGORY_ORDER,
  ROUTER_LED_COLORS,
  ROUTER_LED_LABELS,
  ROUTER_LED_ORDER,
  VEHICLE_COLOR_PALETTE,
  type MonitorScreenMode,
  type PropCategoryId,
  type PropId,
  type RouterLedId,
  type RouterLedMap,
  type RouterLedState,
  type TrafficMode,
} from '../../assets/props';
import CollapsibleDockShell from './CollapsibleDockShell';

export interface PropsDockProps {
  activeCategory: PropCategoryId;
  activeProp: PropId;
  monitorScreenMode: MonitorScreenMode;
  hasCustomMonitorTexture: boolean;
  routerLeds: RouterLedMap;
  carColor: string;
  pickupColor: string;
  packetColor: string;
  trafficMode: TrafficMode;
  simPlaying: boolean;
  dockExpanded: boolean;
  isCompactViewport: boolean;
  isLandscapeCompact: boolean;
  onToggleDockExpanded: () => void;
  onRecenterProp: () => void;
  onSelectCategory: (categoryId: PropCategoryId) => void;
  onSelectProp: (propId: PropId) => void;
  onChangeMonitorMode: (mode: MonitorScreenMode) => void;
  onUploadMonitorTexture: (url: string) => void;
  onResetMonitorTexture: () => void;
  onChangeRouterLed: (ledId: RouterLedId, patch: Partial<RouterLedState>) => void;
  onChangeCarColor: (hex: string) => void;
  onChangePickupColor: (hex: string) => void;
  onChangePacketColor: (hex: string) => void;
  onChangeTrafficMode: (mode: TrafficMode) => void;
  onToggleSimPlaying: () => void;
  onResetSim: () => void;
}

const PROP_ICONS: Record<PropId, typeof Monitor> = {
  escritorio: Table2,
  silla: Armchair,
  monitor: Monitor,
  teclado: Keyboard,
  raton: Mouse,
  router: Router,
  escritorio_armado: Layers,
  tramo_recto: Route,
  estrechamiento: GitMerge,
  auto: Car,
  camioneta: Truck,
  paquete_datos: Box,
  trafico_embotellamiento: Waypoints,
  flujo_paquetes: Activity,
  // Arquitectura histórica
  bloque_piedra: Box,
  columna_romana: Columns3,
  capitel_clasico: Crown,
  arco_piedra: Landmark,
  muro_modular: Castle,
  almena: Shield,
  puerta_fortificada: Castle,
  pedestal: Landmark,
  escalera_piedra: Layers,
  cupula_bizantina: Crown,
  // Construcción histórica
  andamio_madera: Layers,
  grua_romana: Anchor,
  polea: Anchor,
  cuerda_construccion: Route,
  carreta_construccion: Truck,
  rampa_obra: Route,
  lote_bloques: Package,
  // Comercio y cotidianos
  anfora: Droplets,
  barril_historico: Package,
  caja_madera_hist: Box,
  saco_grano: ShoppingBag,
  puesto_mercado: Store,
  mesa_comercio: Table2,
  monedas_oro: Coins,
  pergamino_prop: ScrollText,
  estandarte_prop: Flag,
  barra_jabon: Sparkles,
};

const PROP_BADGE_METRICS: Record<PropId, string> = {
  escritorio: '1.20 × 0.74 m',
  silla: 'Asiento 0.45 m',
  monitor: '0.50 m · 16:9',
  teclado: '0.43 m',
  raton: '0.11 m',
  router: '0.20 m · 3 LED',
  escritorio_armado: '6 piezas 1:1',
  tramo_recto: '0.80 m · 2c',
  estrechamiento: '1.00 m · 2→1',
  auto: '0.144 m · +Z',
  camioneta: '0.148 m · +Z',
  paquete_datos: 'Cubo 0.088 m',
  trafico_embotellamiento: '6 vehículos',
  flujo_paquetes: 'Cola + pérdida',
  bloque_piedra: '0.80 × 0.45 m',
  columna_romana: '3.20 m · Dórica',
  capitel_clasico: '0.78 × 0.52 m',
  arco_piedra: '2.40 × 2.60 m',
  muro_modular: '2.40 × 2.20 m',
  almena: '0.90 × 1.15 m',
  puerta_fortificada: '2.40 × 3.10 m',
  pedestal: '0.95 × 1.35 m',
  escalera_piedra: '5 peldaños',
  cupula_bizantina: '2.80 × 2.30 m',
  andamio_madera: '2.00 × 2.40 m',
  grua_romana: 'Polyspastos 3.4 m',
  polea: 'Bronce 0.72 m',
  cuerda_construccion: 'Cáñamo 0.52 m',
  carreta_construccion: '1.65 m · carga',
  rampa_obra: '2.40 m · obra',
  lote_bloques: 'Estiba pétrea',
  anfora: 'Terracota 0.78 m',
  barril_historico: 'Roble 0.78 m',
  caja_madera_hist: '0.68 × 0.50 m',
  saco_grano: 'Fardo 0.58 m',
  puesto_mercado: '2.10 × 2.15 m',
  mesa_comercio: 'Balanza 1.45 m',
  monedas_oro: 'Sólidos oro',
  pergamino_prop: 'Edicto sellado',
  estandarte_prop: 'Aquila 2.15 m',
  barra_jabon: 'Héroe 0.14 m',
};

export default function PropsDock({
  activeCategory,
  activeProp,
  monitorScreenMode,
  hasCustomMonitorTexture,
  routerLeds,
  carColor,
  pickupColor,
  packetColor,
  trafficMode,
  simPlaying,
  dockExpanded,
  isCompactViewport,
  isLandscapeCompact,
  onToggleDockExpanded,
  onRecenterProp,
  onSelectCategory,
  onSelectProp,
  onChangeMonitorMode,
  onUploadMonitorTexture,
  onResetMonitorTexture,
  onChangeRouterLed,
  onChangeCarColor,
  onChangePickupColor,
  onChangePacketColor,
  onChangeTrafficMode,
  onToggleSimPlaying,
  onResetSim,
}: PropsDockProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cardRefs = useRef<Partial<Record<PropId, HTMLButtonElement | null>>>({});

  useEffect(() => {
    const activeBtn = cardRefs.current[activeProp];
    activeBtn?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [activeProp, activeCategory, dockExpanded]);

  const showMonitorControls = activeProp === 'monitor' || activeProp === 'escritorio_armado';
  const showRouterControls = activeProp === 'router' || activeProp === 'escritorio_armado';
  const showVehicleColorControls = activeProp === 'auto' || activeProp === 'camioneta';
  const showPacketColorControls = activeProp === 'paquete_datos';
  const showTrafficControls = activeProp === 'trafico_embotellamiento';
  const showPacketFlowControls = activeProp === 'flujo_paquetes';

  const hasContextBar =
    showMonitorControls ||
    showRouterControls ||
    showVehicleColorControls ||
    showPacketColorControls ||
    showTrafficControls ||
    showPacketFlowControls;

  const activeCategoryMeta = PROP_CATEGORIES[activeCategory];
  const activePropMeta = PROP_CATALOG[activeProp];

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadMonitorTexture(reader.result);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const contextBarNode =
    hasContextBar && dockExpanded ? (
      <section
        aria-label="Controles de prueba del objeto"
        className="pointer-events-auto mb-2 w-full max-w-[min(980px,96vw)] rounded-2xl bg-white/[0.97] border border-slate-200/90 shadow-md shadow-slate-900/5 px-3 py-2 max-h-[26dvh] overflow-y-auto"
      >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {showMonitorControls && (
              <div
                role="group"
                aria-label="Pantalla del monitor"
                className="flex flex-wrap items-center gap-1.5"
              >
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mr-1">
                  Pantalla
                </span>
                <div className="inline-flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-xl">
                  <button
                    type="button"
                    aria-pressed={monitorScreenMode === 'off'}
                    onClick={() => onChangeMonitorMode('off')}
                    className={`inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-[10px] text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                      monitorScreenMode === 'off'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    <MonitorOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Apagada</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={monitorScreenMode === 'videocall'}
                    onClick={() => onChangeMonitorMode('videocall')}
                    className={`inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-[10px] text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                      monitorScreenMode === 'videocall'
                        ? 'bg-orange-600 text-white'
                        : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Videollamada</span>
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="sr-only"
                  aria-label="Cargar textura personalizada para el monitor"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                >
                  <ImageUp className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>Cambiar imagen</span>
                </button>

                {hasCustomMonitorTexture && (
                  <button
                    type="button"
                    onClick={onResetMonitorTexture}
                    className="inline-flex items-center gap-1 min-h-[34px] px-2 py-1 rounded-xl text-xs font-semibold text-orange-600 hover:bg-orange-50 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Prueba</span>
                  </button>
                )}
              </div>
            )}

            {showRouterControls && (
              <div
                role="group"
                aria-label="Control independiente de LEDs del router"
                className="flex flex-wrap items-center gap-2"
              >
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  LEDs
                </span>
                {ROUTER_LED_ORDER.map((ledId) => {
                  const state = routerLeds[ledId];
                  const label = ROUTER_LED_LABELS[ledId];
                  return (
                    <div
                      key={ledId}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/90 px-2 py-1"
                    >
                      <button
                        type="button"
                        aria-pressed={state.on}
                        aria-label={`Alternar LED ${label}`}
                        onClick={() => onChangeRouterLed(ledId, { on: !state.on })}
                        className={`inline-flex items-center gap-1.5 min-h-[30px] px-2 py-0.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                          state.on
                            ? 'bg-slate-900 text-white'
                            : 'bg-white text-slate-500 border border-slate-200'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: state.on ? state.color : '#94a3b8' }}
                          aria-hidden="true"
                        />
                        <span>{label}</span>
                        <Power className="w-3 h-3 opacity-75" aria-hidden="true" />
                      </button>

                      <div
                        className="flex items-center gap-1"
                        role="group"
                        aria-label={`Color del LED ${label}`}
                      >
                        {ROUTER_LED_COLORS.map((swatch) => {
                          const selected =
                            state.on && state.color.toLowerCase() === swatch.hex.toLowerCase();
                          return (
                            <button
                              key={swatch.id}
                              type="button"
                              title={`${label}: ${swatch.label}`}
                              aria-label={`Color ${swatch.label} para LED ${label}`}
                              aria-pressed={selected}
                              onClick={() =>
                                onChangeRouterLed(ledId, { on: true, color: swatch.hex })
                              }
                              className={`w-5 h-5 rounded-full border transition-transform focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-orange-600 ${
                                selected
                                  ? 'scale-110 border-slate-900 ring-2 ring-slate-900/20'
                                  : 'border-slate-300 hover:scale-105'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {showVehicleColorControls && (
              <div
                role="group"
                aria-label="Color editable de carrocería"
                className="flex flex-wrap items-center justify-between w-full gap-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Carrocería ({activeProp === 'auto' ? 'Auto' : 'Camioneta'})
                  </span>
                  <div className="flex items-center gap-1.5">
                    {VEHICLE_COLOR_PALETTE.map((swatch) => {
                      const currentHex = activeProp === 'auto' ? carColor : pickupColor;
                      const selected = currentHex.toLowerCase() === swatch.hex.toLowerCase();
                      return (
                        <button
                          key={swatch.id}
                          type="button"
                          title={swatch.label}
                          aria-label={`Color ${swatch.label} para ${
                            activeProp === 'auto' ? 'Auto' : 'Camioneta'
                          }`}
                          aria-pressed={selected}
                          onClick={() =>
                            activeProp === 'auto'
                              ? onChangeCarColor(swatch.hex)
                              : onChangePickupColor(swatch.hex)
                          }
                          className={`w-6 h-6 rounded-full border transition-transform focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-orange-600 ${
                            selected
                              ? 'scale-110 border-slate-900 ring-2 ring-slate-900/25'
                              : 'border-slate-300 hover:scale-105'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                      );
                    })}
                  </div>
                </div>
                <span className="text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
                  Origen: centro base · Avance: +Z
                </span>
              </div>
            )}

            {showPacketColorControls && (
              <div
                role="group"
                aria-label="Color editable del paquete de datos"
                className="flex flex-wrap items-center justify-between w-full gap-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Color del paquete
                  </span>
                  <div className="flex items-center gap-1.5">
                    {PACKET_COLOR_PALETTE.map((swatch) => {
                      const selected = packetColor.toLowerCase() === swatch.hex.toLowerCase();
                      return (
                        <button
                          key={swatch.id}
                          type="button"
                          title={swatch.label}
                          aria-label={`Color ${swatch.label} para Paquete de datos`}
                          aria-pressed={selected}
                          onClick={() => onChangePacketColor(swatch.hex)}
                          className={`w-6 h-6 rounded-full border transition-transform focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-orange-600 ${
                            selected
                              ? 'scale-110 border-slate-900 ring-2 ring-slate-900/25'
                              : 'border-slate-300 hover:scale-105'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                      );
                    })}
                  </div>
                </div>
                <span className="text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
                  Escala, posición y visibilidad por instancia
                </span>
              </div>
            )}

            {(showTrafficControls || showPacketFlowControls) && (
              <div className="flex flex-wrap items-center justify-between w-full gap-2">
                {showTrafficControls ? (
                  <div
                    role="group"
                    aria-label="Modo de tráfico"
                    className="inline-flex items-center gap-1.5"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mr-0.5">
                      Flujo
                    </span>
                    <div className="inline-flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-xl">
                      <button
                        type="button"
                        aria-pressed={trafficMode === 'fluido'}
                        onClick={() => onChangeTrafficMode('fluido')}
                        className={`min-h-[34px] px-3 py-1 rounded-[10px] text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                          trafficMode === 'fluido'
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-700 hover:text-slate-950'
                        }`}
                      >
                        Fluido
                      </button>
                      <button
                        type="button"
                        aria-pressed={trafficMode === 'embotellamiento'}
                        onClick={() => onChangeTrafficMode('embotellamiento')}
                        className={`min-h-[34px] px-3 py-1 rounded-[10px] text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                          trafficMode === 'embotellamiento'
                            ? 'bg-orange-600 text-white'
                            : 'text-slate-700 hover:text-slate-950'
                        }`}
                      >
                        Embotellamiento
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Prueba de paquetes
                    </span>
                    <span className="text-xs text-slate-600">
                      6 copias en línea · pausa en cola · 1 paquete perdido
                    </span>
                  </div>
                )}

                <div
                  role="group"
                  aria-label="Controles de reproducción"
                  className="inline-flex items-center gap-1.5"
                >
                  <button
                    type="button"
                    aria-pressed={simPlaying}
                    onClick={onToggleSimPlaying}
                    className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                      simPlaying
                        ? 'bg-slate-900 text-white hover:bg-slate-800'
                        : 'bg-orange-600 text-white hover:bg-orange-700'
                    }`}
                  >
                    {simPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Pausar</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reproducir</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onResetSim}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>Reiniciar</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      ) : null;

  const quickActions =
    showTrafficControls || showPacketFlowControls ? (
      <button
        type="button"
        aria-pressed={simPlaying}
        aria-label={simPlaying ? 'Pausar simulación' : 'Reproducir simulación'}
        onClick={onToggleSimPlaying}
        className={`inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
          simPlaying
            ? 'bg-slate-900 text-white hover:bg-slate-800'
            : 'bg-orange-600 text-white hover:bg-orange-700'
        }`}
      >
        {simPlaying ? (
          <Pause className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>{simPlaying ? 'Pausa' : 'Play'}</span>
      </button>
    ) : (
      <button
        type="button"
        onClick={onRecenterProp}
        aria-label="Centrar objeto"
        className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
      >
        <Focus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Centrar</span>
      </button>
    );

  return (
    <CollapsibleDockShell
      ariaLabel="Biblioteca de objetos 3D"
      summaryTitle={activePropMeta.label}
      summaryMeta={PROP_BADGE_METRICS[activeProp]}
      expanded={dockExpanded}
      isCompact={isCompactViewport}
      isLandscapeCompact={isLandscapeCompact}
      maxWidthClass="max-w-[min(980px,96vw)]"
      aboveDockSlot={contextBarNode}
      quickActions={quickActions}
      onToggleExpanded={onToggleDockExpanded}
    >
      <div className="flex items-center justify-between gap-2 px-1 pb-1.5 mb-1.5 border-b border-slate-100">
          <div
            role="group"
            aria-label="Categorías de objetos"
            className="inline-flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-xl overflow-x-auto max-w-full"
          >
            {PROP_CATEGORY_ORDER.map((categoryId) => {
              const cat = PROP_CATEGORIES[categoryId];
              const isSelected = activeCategory === categoryId;
              return (
                <button
                  key={categoryId}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectCategory(categoryId)}
                  className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-[10px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                    isSelected
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  {cat.shortLabel}
                </button>
              );
            })}
          </div>
          <span className="hidden lg:inline text-[11px] text-slate-500 font-medium truncate min-w-0">
            {PROP_CATALOG[activeProp].summary}
          </span>
        </div>

        <div
          className={`flex sm:grid ${
            activeCategoryMeta.propOrder.length <= 7 ? 'sm:grid-cols-7' : 'sm:grid-cols-5'
          } gap-1.5 overflow-x-auto pb-0.5 sm:pb-0`}
        >
          {activeCategoryMeta.propOrder.map((propId) => {
            const meta = PROP_CATALOG[propId];
            const Icon = PROP_ICONS[propId] ?? Hammer;
            const isActive = activeProp === propId;
            const isHighlight =
              propId === 'escritorio_armado' ||
              propId === 'trafico_embotellamiento' ||
              propId === 'flujo_paquetes' ||
              propId === 'barra_jabon' ||
              propId === 'grua_romana' ||
              propId === 'cupula_bizantina';

            return (
              <button
                key={propId}
                ref={(el) => {
                  cardRefs.current[propId] = el;
                }}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectProp(propId)}
                className={`group flex flex-col items-start justify-between text-left min-w-[112px] sm:min-w-0 min-h-[58px] px-2.5 py-2 rounded-xl border transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  isActive
                    ? isHighlight
                      ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                      : 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : isHighlight
                      ? 'bg-orange-50/70 text-slate-900 border-orange-200/80 hover:bg-orange-50'
                      : 'bg-slate-50/80 text-slate-800 border-slate-200/70 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between w-full gap-1">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive
                        ? 'text-white'
                        : isHighlight
                          ? 'text-orange-600'
                          : 'text-slate-500 group-hover:text-slate-800'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={`text-[10px] font-mono-tabular leading-none truncate ${
                      isActive ? 'text-white/80' : 'text-slate-500'
                    }`}
                  >
                    {PROP_BADGE_METRICS[propId]}
                  </span>
                </div>
                <span className="mt-1.5 text-xs font-semibold leading-tight whitespace-nowrap truncate w-full">
                  {meta.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
    </CollapsibleDockShell>
  );
}
