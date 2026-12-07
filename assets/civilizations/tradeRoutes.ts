import type { TradeCityNode, TradeRouteEdge, TradeRouteNetwork } from './civilizationTypes';

export const TRADE_ROUTE_STORAGE_KEY = 'pedro_visor_trade_routes_v1';

export function createDefaultTradeRouteNetwork(): TradeRouteNetwork {
  return {
    title: 'Rutas Comerciales · Imperio Romano y Constantinopla',
    cities: [
      {
        id: 'roma',
        name: 'Roma (Ostia)',
        xNorm: 24,
        yNorm: 36,
        civilization: 'roma_antigua',
        specialty: 'Legiones, mármol, decretos imperiales',
      },
      {
        id: 'alejandria',
        name: 'Alejandría',
        xNorm: 58,
        yNorm: 82,
        civilization: 'roma_antigua',
        specialty: 'Grano, papiro, aceites esenciales',
      },
      {
        id: 'atenas',
        name: 'Atenas',
        xNorm: 55,
        yNorm: 49,
        civilization: 'roma_antigua',
        specialty: 'Ánforas, aceite de oliva, cantería',
      },
      {
        id: 'constantinopla',
        name: 'Constantinopla',
        xNorm: 74,
        yNorm: 26,
        civilization: 'constantinopla_bizantina',
        specialty: 'Puerto imperial, seda, especias y jabón',
      },
      {
        id: 'antioquia',
        name: 'Antioquía',
        xNorm: 86,
        yNorm: 59,
        civilization: 'constantinopla_bizantina',
        specialty: 'Aceite de laurel, barras de jabón, especias',
      },
    ],
    routes: [
      {
        id: 'ruta-roma-atenas',
        fromCityId: 'roma',
        toCityId: 'atenas',
        label: 'Ruta Jónica',
        goods: 'Mármol · Legiones · Suministros',
        mode: 'maritima',
        animated: true,
        color: '#b83227',
      },
      {
        id: 'ruta-atenas-constantinopla',
        fromCityId: 'atenas',
        toCityId: 'constantinopla',
        label: 'Estrecho del Bósforo',
        goods: 'Ánforas · Oro imperial',
        mode: 'maritima',
        animated: true,
        color: '#1d5668',
      },
      {
        id: 'ruta-alejandria-constantinopla',
        fromCityId: 'alejandria',
        toCityId: 'constantinopla',
        label: 'Flota del Grano',
        goods: 'Sacos de trigo · Papiro',
        mode: 'maritima',
        animated: true,
        color: '#c98a2c',
      },
      {
        id: 'ruta-antioquia-constantinopla',
        fromCityId: 'antioquia',
        toCityId: 'constantinopla',
        label: 'Vía Comercial de Oriente',
        goods: 'Jabón de oliva y laurel · Especias',
        mode: 'terrestre',
        animated: true,
        color: '#7c2d70',
      },
      {
        id: 'ruta-roma-constantinopla-directa',
        fromCityId: 'roma',
        toCityId: 'constantinopla',
        label: 'Ruta Imperial Directa',
        goods: 'Misión diplomática por una barra de jabón',
        mode: 'maritima',
        animated: true,
        color: '#d94872',
      },
    ],
  };
}

export function addTradeCityNode(
  network: TradeRouteNetwork,
  city: Omit<TradeCityNode, 'id'>
): TradeRouteNetwork {
  const cleanId = `city-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const clamped: TradeCityNode = {
    id: cleanId,
    name: city.name.trim() || 'Nueva ciudad',
    xNorm: Math.max(6, Math.min(94, city.xNorm)),
    yNorm: Math.max(8, Math.min(92, city.yNorm)),
    civilization: city.civilization,
    specialty: city.specialty.trim() || 'Puerto comercial',
  };
  return {
    ...network,
    cities: [...network.cities, clamped],
  };
}

export function moveTradeCityNode(
  network: TradeRouteNetwork,
  cityId: string,
  xNorm: number,
  yNorm: number
): TradeRouteNetwork {
  return {
    ...network,
    cities: network.cities.map((c) =>
      c.id === cityId
        ? {
            ...c,
            xNorm: Math.max(6, Math.min(94, xNorm)),
            yNorm: Math.max(8, Math.min(92, yNorm)),
          }
        : c
    ),
  };
}

export function connectTradeCities(
  network: TradeRouteNetwork,
  edge: Omit<TradeRouteEdge, 'id'>
): TradeRouteNetwork {
  if (edge.fromCityId === edge.toCityId) return network;
  const fromExists = network.cities.some((c) => c.id === edge.fromCityId);
  const toExists = network.cities.some((c) => c.id === edge.toCityId);
  if (!fromExists || !toExists) return network;

  const id = `route-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    ...network,
    routes: [
      ...network.routes,
      {
        ...edge,
        id,
        label: edge.label.trim() || 'Nueva ruta',
        goods: edge.goods.trim() || 'Mercancías',
      },
    ],
  };
}

export function removeTradeRouteEdge(
  network: TradeRouteNetwork,
  routeId: string
): TradeRouteNetwork {
  return {
    ...network,
    routes: network.routes.filter((r) => r.id !== routeId),
  };
}

export function toggleTradeRouteAnimated(
  network: TradeRouteNetwork,
  routeId: string
): TradeRouteNetwork {
  return {
    ...network,
    routes: network.routes.map((r) =>
      r.id === routeId ? { ...r, animated: !r.animated } : r
    ),
  };
}

/** Evaluates a quadratic Bezier point along a trade edge for animated ship/caravan markers (t in [0..1]). */
export function evaluateTradeEdgePosition(
  from: TradeCityNode,
  to: TradeCityNode,
  t: number
): { x: number; y: number; angleDeg: number } {
  const k = Math.max(0, Math.min(1, t));
  const mx = (from.xNorm + to.xNorm) * 0.5;
  const my = (from.yNorm + to.yNorm) * 0.5;
  const dx = to.xNorm - from.xNorm;
  const dy = to.yNorm - from.yNorm;
  // Gentle curved arc perpendicular to chord
  const cx = mx - dy * 0.14;
  const cy = my + dx * 0.14;

  const inv = 1 - k;
  const x = inv * inv * from.xNorm + 2 * inv * k * cx + k * k * to.xNorm;
  const y = inv * inv * from.yNorm + 2 * inv * k * cy + k * k * to.yNorm;

  const tx = 2 * inv * (cx - from.xNorm) + 2 * k * (to.xNorm - cx);
  const ty = 2 * inv * (cy - from.yNorm) + 2 * k * (to.yNorm - cy);
  const angleDeg = (Math.atan2(ty, tx) * 180) / Math.PI;
  return { x, y, angleDeg };
}

export function serializeTradeRouteNetwork(network: TradeRouteNetwork): string {
  return JSON.stringify(network, null, 2);
}
