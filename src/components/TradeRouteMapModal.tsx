import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Anchor,
  Download,
  MapPin,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Route,
  Trash2,
  X,
} from 'lucide-react';
import {
  addTradeCityNode,
  connectTradeCities,
  evaluateTradeEdgePosition,
  moveTradeCityNode,
  removeTradeRouteEdge,
  toggleTradeRouteAnimated,
  type CivilizationId,
  type TradeCityNode,
  type TradeRouteNetwork,
} from '../../assets/civilizations';

export interface TradeRouteMapModalProps {
  isOpen: boolean;
  network: TradeRouteNetwork;
  onChangeNetwork: (next: TradeRouteNetwork) => void;
  onResetDefault: () => void;
  onDownloadJson: () => void;
  onClose: () => void;
}

export default function TradeRouteMapModal({
  isOpen,
  network,
  onChangeNetwork,
  onResetDefault,
  onDownloadJson,
  onClose,
}: TradeRouteMapModalProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [selectedCityId, setSelectedCityId] = useState<string>(
    network.cities[0]?.id ?? 'roma'
  );
  const [draggingCityId, setDraggingCityId] = useState<string | null>(null);
  const [animTime, setAnimTime] = useState(0);

  // Add node form
  const [newCityName, setNewCityName] = useState('');
  const [newCityCiv, setNewCityCiv] = useState<CivilizationId>('constantinopla_bizantina');
  const [newCitySpecialty, setNewCitySpecialty] = useState('Ánforas y especias');

  // Connect edge form
  const [fromCityId, setFromCityId] = useState<string>(network.cities[0]?.id ?? '');
  const [toCityId, setToCityId] = useState<string>(
    network.cities[3]?.id ?? network.cities[1]?.id ?? ''
  );
  const [edgeLabel, setEdgeLabel] = useState('Ruta imperial');
  const [edgeGoods, setEdgeGoods] = useState('Barras de jabón y aceite');
  const [edgeMode, setEdgeMode] = useState<'maritima' | 'terrestre'>('maritima');

  useEffect(() => {
    if (!isOpen) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setAnimTime((now - start) / 1000);
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [isOpen]);

  const cityById = useMemo(() => {
    const map = new Map<string, TradeCityNode>();
    network.cities.forEach((c) => map.set(c.id, c));
    return map;
  }, [network.cities]);

  const selectedCity = cityById.get(selectedCityId) ?? network.cities[0] ?? null;

  if (!isOpen) return null;

  const clientToSvgNorm = (clientX: number, clientY: number): { xNorm: number; yNorm: number } => {
    const svg = svgRef.current;
    if (!svg) return { xNorm: 50, yNorm: 50 };
    const rect = svg.getBoundingClientRect();
    const xNorm = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const yNorm = ((clientY - rect.top) / Math.max(1, rect.height)) * 100;
    return {
      xNorm: Math.max(6, Math.min(94, xNorm)),
      yNorm: Math.max(8, Math.min(92, yNorm)),
    };
  };

  const handleSvgPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!draggingCityId) return;
    const { xNorm, yNorm } = clientToSvgNorm(e.clientX, e.clientY);
    onChangeNetwork(moveTradeCityNode(network, draggingCityId, xNorm, yNorm));
  };

  const handleAddCity = () => {
    const trimmed = newCityName.trim();
    if (!trimmed) return;
    const offset = (network.cities.length % 5) * 7;
    const next = addTradeCityNode(network, {
      name: trimmed,
      xNorm: 35 + offset,
      yNorm: 42 + (network.cities.length % 3) * 8,
      civilization: newCityCiv,
      specialty: newCitySpecialty.trim() || 'Comercio imperial',
    });
    onChangeNetwork(next);
    const created = next.cities[next.cities.length - 1];
    if (created) setSelectedCityId(created.id);
    setNewCityName('');
  };

  const handleConnectCities = () => {
    if (!fromCityId || !toCityId || fromCityId === toCityId) return;
    onChangeNetwork(
      connectTradeCities(network, {
        fromCityId,
        toCityId,
        label: edgeLabel,
        goods: edgeGoods,
        mode: edgeMode,
        animated: true,
        color: edgeMode === 'maritima' ? '#0f5c73' : '#9c2d27',
      })
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mapa de rutas comerciales"
      data-testid="trade-route-map-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-2 sm:p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-2xl border border-slate-200 bg-white/[0.97] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2 min-w-0">
            <Route className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 truncate">{network.title}</h2>
              <p className="text-[11px] text-slate-600 truncate">
                Arrastra ciudades en el mapa, añade puertos o traza nuevas rutas entre Roma y Constantinopla.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onDownloadJson}
              className="min-h-[36px] px-2.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">JSON</span>
            </button>
            <button
              type="button"
              onClick={onResetDefault}
              className="min-h-[36px] px-2.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Restaurar</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar mapa de rutas"
              data-testid="trade-map-close-btn"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-4">
          {/* Interactive Mediterranean Map */}
          <div className="space-y-2">
            <div className="relative rounded-xl border border-slate-200 bg-[#d8ecf3] overflow-hidden aspect-[16/10] select-none">
              <svg
                ref={svgRef}
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                onPointerMove={handleSvgPointerMove}
                onPointerUp={() => setDraggingCityId(null)}
                onPointerLeave={() => setDraggingCityId(null)}
                className="w-full h-full touch-none"
              >
                {/* Sea gradient & navigational grid */}
                <rect x="0" y="0" width="100" height="100" fill="#cce5ef" />
                {[20, 40, 60, 80].map((g) => (
                  <g key={g}>
                    <line x1={g} y1={0} x2={g} y2={100} stroke="#b6d6e4" strokeWidth="0.25" />
                    <line x1={0} y1={g} x2={100} y2={g} stroke="#b6d6e4" strokeWidth="0.25" />
                  </g>
                ))}

                {/* Stylized Mediterranean landmasses */}
                {/* Italy + Europe */}
                <path
                  d="M0,0 L42,0 L38,18 L30,36 L34,47 L26,50 L21,37 L14,24 L0,22 Z"
                  fill="#ded4ba"
                  stroke="#bcae8e"
                  strokeWidth="0.4"
                />
                {/* Balkans & Greece */}
                <path
                  d="M42,0 L68,0 L66,22 L60,36 L58,52 L50,51 L47,36 L40,22 Z"
                  fill="#dcd1b5"
                  stroke="#bcae8e"
                  strokeWidth="0.4"
                />
                {/* Anatolia / Asia Minor + Levant */}
                <path
                  d="M70,12 L100,8 L100,66 L83,66 L79,52 L69,46 L68,26 Z"
                  fill="#d8cba8"
                  stroke="#b6a682"
                  strokeWidth="0.4"
                />
                {/* North Africa & Nile Delta */}
                <path
                  d="M0,76 L32,74 L56,81 L78,79 L100,72 L100,100 L0,100 Z"
                  fill="#e3d5b3"
                  stroke="#bfa980"
                  strokeWidth="0.4"
                />

                {/* Trade route arcs */}
                {network.routes.map((route, idx) => {
                  const from = cityById.get(route.fromCityId);
                  const to = cityById.get(route.toCityId);
                  if (!from || !to) return null;
                  const mx = (from.xNorm + to.xNorm) * 0.5;
                  const my = (from.yNorm + to.yNorm) * 0.5;
                  const dx = to.xNorm - from.xNorm;
                  const dy = to.yNorm - from.yNorm;
                  const cx = mx - dy * 0.14;
                  const cy = my + dx * 0.14;
                  const t = route.animated ? ((animTime * 0.18 + idx * 0.21) % 1) : 0.5;
                  const marker = evaluateTradeEdgePosition(from, to, t);

                  return (
                    <g key={route.id}>
                      <path
                        d={`M ${from.xNorm} ${from.yNorm} Q ${cx} ${cy} ${to.xNorm} ${to.yNorm}`}
                        fill="none"
                        stroke={route.color}
                        strokeWidth={route.mode === 'maritima' ? 0.95 : 0.85}
                        strokeDasharray={route.mode === 'maritima' ? '2.2 1.2' : '1.0 0.9'}
                        opacity={0.9}
                      />
                      {route.animated && (
                        <g transform={`translate(${marker.x}, ${marker.y}) rotate(${marker.angleDeg})`}>
                          <polygon points="1.8,0 -1.3,-1.1 -0.8,0 -1.3,1.1" fill={route.color} />
                        </g>
                      )}
                    </g>
                  );
                })}

                {/* City nodes */}
                {network.cities.map((city) => {
                  const selected = city.id === selectedCity?.id;
                  const fill =
                    city.civilization === 'constantinopla_bizantina'
                      ? '#1d5668'
                      : city.civilization === 'roma_antigua'
                        ? '#a42424'
                        : '#475569';
                  return (
                    <g
                      key={city.id}
                      transform={`translate(${city.xNorm}, ${city.yNorm})`}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedCityId(city.id);
                        setDraggingCityId(city.id);
                      }}
                      style={{ cursor: 'grab' }}
                    >
                      {selected && (
                        <circle r="3.8" fill="none" stroke="#ea580c" strokeWidth="0.65" />
                      )}
                      <circle r="2.2" fill={fill} stroke="#ffffff" strokeWidth="0.65" />
                      <text
                        x="0"
                        y="-3.3"
                        textAnchor="middle"
                        fontSize="3.1"
                        fontWeight="700"
                        fill="#1e293b"
                      >
                        {city.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {selectedCity && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-rose-700 shrink-0" aria-hidden="true" />
                  <span className="font-semibold text-slate-900 truncate">{selectedCity.name}</span>
                  <span className="text-slate-600 truncate">· {selectedCity.specialty}</span>
                </div>
                <span className="font-mono text-[11px] text-slate-500 shrink-0">
                  ({Math.round(selectedCity.xNorm)}, {Math.round(selectedCity.yNorm)})
                </span>
              </div>
            )}
          </div>

          {/* Editor panel */}
          <div className="space-y-3">
            {/* Active routes */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  Rutas activas ({network.routes.length})
                </span>
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                {network.routes.map((route) => {
                  const from = cityById.get(route.fromCityId)?.name ?? route.fromCityId;
                  const to = cityById.get(route.toCityId)?.name ?? route.toCityId;
                  return (
                    <div
                      key={route.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">
                          {route.label} ({from} → {to})
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{route.goods}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onChangeNetwork(toggleTradeRouteAnimated(network, route.id))}
                          aria-label={route.animated ? `Pausar ${route.label}` : `Animar ${route.label}`}
                          className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        >
                          {route.animated ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onChangeNetwork(removeTradeRouteEdge(network, route.id))}
                          aria-label={`Eliminar ${route.label}`}
                          className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Connect two cities */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2">
              <span className="block text-xs font-semibold text-slate-800">Conectar nueva ruta</span>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  aria-label="Ciudad de origen"
                  value={fromCityId}
                  onChange={(e) => setFromCityId(e.target.value)}
                  className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900"
                >
                  {network.cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Ciudad de destino"
                  value={toCityId}
                  onChange={(e) => setToCityId(e.target.value)}
                  className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900"
                >
                  {network.cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={edgeLabel}
                  onChange={(e) => setEdgeLabel(e.target.value)}
                  placeholder="Nombre de la ruta"
                  aria-label="Nombre de nueva ruta"
                  className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900"
                />
                <select
                  aria-label="Tipo de transporte"
                  value={edgeMode}
                  onChange={(e) => setEdgeMode(e.target.value as 'maritima' | 'terrestre')}
                  className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900"
                >
                  <option value="maritima">Marítima</option>
                  <option value="terrestre">Terrestre</option>
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={edgeGoods}
                  onChange={(e) => setEdgeGoods(e.target.value)}
                  placeholder="Mercancía transportada"
                  aria-label="Mercancía de la ruta"
                  className="flex-1 min-w-0 min-h-[34px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900"
                />
                <button
                  type="button"
                  onClick={handleConnectCities}
                  disabled={!fromCityId || !toCityId || fromCityId === toCityId}
                  className="min-h-[34px] px-3 inline-flex items-center gap-1 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
                >
                  <Anchor className="w-3.5 h-3.5" aria-hidden="true" />
                  Trazar
                </button>
              </div>
            </div>

            {/* Add city node */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2">
              <span className="block text-xs font-semibold text-slate-800">Añadir puerto o ciudad</span>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={newCityName}
                  onChange={(e) => setNewCityName(e.target.value)}
                  placeholder="Ej. Cartago o Éfeso"
                  aria-label="Nombre de nueva ciudad"
                  className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900"
                />
                <select
                  aria-label="Civilización de la ciudad"
                  value={newCityCiv}
                  onChange={(e) => setNewCityCiv(e.target.value as CivilizationId)}
                  className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900"
                >
                  <option value="roma_antigua">Roma Antigua</option>
                  <option value="constantinopla_bizantina">Constantinopla</option>
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newCitySpecialty}
                  onChange={(e) => setNewCitySpecialty(e.target.value)}
                  placeholder="Especialidad comercial"
                  aria-label="Especialidad de la ciudad"
                  className="flex-1 min-w-0 min-h-[34px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900"
                />
                <button
                  type="button"
                  onClick={handleAddCity}
                  disabled={!newCityName.trim()}
                  className="min-h-[34px] px-3 inline-flex items-center gap-1 rounded-lg bg-amber-700 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-40 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Añadir
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
