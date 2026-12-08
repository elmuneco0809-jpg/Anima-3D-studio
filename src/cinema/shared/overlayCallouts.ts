/**
 * Colocación de etiquetas de rótulos científicos/explicativos sobre video (reutilizable por cualquier producción).
 *
 * Problema que resuelve: varias gráficas activas a la vez (articulaciones, centro de masa, músculos…) ponían sus
 * textos en posiciones fijas o pegadas al punto 3D proyectado, y se encimaban entre sí y sobre el cuerpo.
 * Aquí cada gráfica solo DECLARA sus etiquetas (ancla en pantalla + texto); este módulo:
 *  - apila los encabezados (títulos de panel) en una columna superior sin solapes;
 *  - elige para cada etiqueta anclada la columna lateral con más espacio libre (o la pedida);
 *  - resuelve solapes verticales en cada columna (empuja hacia abajo y, si se sale, compacta hacia arriba);
 *  - evita bandas reservadas (marca superior, subtítulos) y parte el texto en dos líneas si no cabe.
 * Es puro (sin canvas): recibe una función de medición, así se prueba en Node.
 */

export interface CalloutPoint {
  x: number;
  y: number;
}

export interface CalloutRequest {
  id?: string;
  /** Punto de la escena al que apunta (pantalla, px). Sin ancla = encabezado de panel. */
  anchor?: CalloutPoint;
  text: string;
  color: string;
  /** Tamaño de letra en px de salida. */
  size: number;
  /** Lado preferido; 'auto' = el de más espacio libre respecto del ancla. */
  side?: 'auto' | 'left' | 'right';
  /** Mayor = se coloca primero (queda más cerca de su ancla). */
  priority?: number;
}

export interface PlacedCallout {
  request: CalloutRequest;
  lines: string[];
  /** Caja del texto (sin el relleno de la píldora). */
  x: number;
  y: number;
  width: number;
  height: number;
  align: 'left' | 'right';
  /** Punto donde empieza la línea guía (borde de la caja más cercano al ancla); null en encabezados. */
  leaderFrom: CalloutPoint | null;
}

export interface CalloutLayoutOptions {
  width: number;
  height: number;
  /** Margen lateral seguro (px). */
  marginX: number;
  /** Zona vertical utilizable para etiquetas ancladas [y0, y1] (px). */
  bandTop: number;
  bandBottom: number;
  /** Bandas prohibidas extra [y0, y1] (p. ej., subtítulos). */
  reserved?: [number, number][];
  /** Separación mínima entre cajas (px). */
  gap: number;
  /** Altura de línea relativa al tamaño de letra. */
  lineHeight?: number;
  /** Ancho máximo de una columna lateral como fracción del ancho. */
  maxColumnFrac?: number;
  /** Primer y para los encabezados. */
  headerTop: number;
}

export type MeasureText = (text: string, size: number) => number;

function wrap(text: string, size: number, maxW: number, measure: MeasureText): string[] {
  if (measure(text, size) <= maxW) return [text];
  const words = text.split(/\s+/);
  let best: [string, string] = [text, ''];
  let bestCost = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    const cost = Math.max(measure(a, size), measure(b, size));
    if (cost < bestCost) {
      bestCost = cost;
      best = [a, b];
    }
  }
  return best[1] ? best : [text];
}

/** Separa intervalos [y, y+h] en orden, respetando gap y los límites; devuelve las y finales. */
function resolveColumn(items: { want: number; h: number }[], top: number, bottom: number, gap: number, reserved: [number, number][]): number[] {
  const ys = items.map((it) => Math.max(top, Math.min(bottom - it.h, it.want - it.h / 2)));
  const skipReserved = (y: number, h: number) => {
    for (const [r0, r1] of reserved) if (y < r1 && y + h > r0) return r1 + gap;
    return y;
  };
  for (let i = 0; i < ys.length; i++) {
    if (i > 0) ys[i] = Math.max(ys[i]!, ys[i - 1]! + items[i - 1]!.h + gap);
    ys[i] = skipReserved(ys[i]!, items[i]!.h);
  }
  // si el último se sale por abajo, compacta hacia arriba
  for (let i = ys.length - 1; i >= 0; i--) {
    const limit = i === ys.length - 1 ? bottom - items[i]!.h : ys[i + 1]! - gap - items[i]!.h;
    if (ys[i]! > limit) ys[i] = limit;
    for (const [r0, r1] of reserved) if (ys[i]! < r1 && ys[i]! + items[i]!.h > r0) ys[i] = r0 - gap - items[i]!.h;
  }
  return ys.map((y) => Math.max(top, y));
}

export function layoutCallouts(requests: readonly CalloutRequest[], opt: CalloutLayoutOptions, measure: MeasureText): PlacedCallout[] {
  const lh = opt.lineHeight ?? 1.3;
  const colMax = opt.width * (opt.maxColumnFrac ?? 0.46);
  const out: PlacedCallout[] = [];

  // 1) encabezados: columna superior izquierda, en el orden recibido
  let hy = opt.headerTop;
  for (const r of requests.filter((q) => !q.anchor)) {
    const lines = wrap(r.text, r.size, opt.width - opt.marginX * 2, measure);
    const width = Math.max(...lines.map((l) => measure(l, r.size)));
    const height = lines.length * r.size * lh;
    out.push({ request: r, lines, x: opt.marginX, y: hy, width, height, align: 'left', leaderFrom: null });
    hy += height + opt.gap;
  }
  const headerRight = out.reduce((m, o) => Math.max(m, o.x + o.width), 0);

  // 2) etiquetas ancladas: lado por espacio libre
  const anchored = requests
    .filter((q): q is CalloutRequest & { anchor: CalloutPoint } => !!q.anchor)
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  const cols: Record<'left' | 'right', { r: CalloutRequest & { anchor: CalloutPoint }; lines: string[]; w: number; h: number }[]> = { left: [], right: [] };
  for (const r of anchored) {
    const spaceL = r.anchor.x - opt.marginX;
    const spaceR = opt.width - opt.marginX - r.anchor.x;
    const side: 'left' | 'right' = r.side === 'left' || r.side === 'right' ? r.side : spaceR >= spaceL ? 'right' : 'left';
    const avail = Math.max(opt.width * 0.24, Math.min(colMax, (side === 'left' ? spaceL : spaceR) - opt.gap * 2));
    const lines = wrap(r.text, r.size, avail, measure);
    const w = Math.max(...lines.map((l) => measure(l, r.size)));
    cols[side].push({ r, lines, w, h: lines.length * r.size * lh });
  }
  for (const side of ['left', 'right'] as const) {
    const items = cols[side].sort((a, b) => a.r.anchor.y - b.r.anchor.y);
    // los encabezados ocupan la parte alta izquierda: la columna derecha solo baja si choca con ellos
    const widest = items.reduce((m, it) => Math.max(m, it.w), 0);
    const clearsHeaders = side === 'right' && opt.width - opt.marginX - widest > headerRight + opt.gap;
    const bandTop = clearsHeaders ? opt.bandTop : Math.max(opt.bandTop, hy);
    const ys = resolveColumn(
      items.map((it) => ({ want: it.r.anchor.y, h: it.h })),
      bandTop,
      opt.bandBottom,
      opt.gap,
      opt.reserved ?? [],
    );
    items.forEach((it, i) => {
      const y = ys[i]!;
      const x = side === 'left' ? opt.marginX : opt.width - opt.marginX - it.w;
      out.push({
        request: it.r,
        lines: it.lines,
        x,
        y,
        width: it.w,
        height: it.h,
        align: side === 'left' ? 'left' : 'right',
        leaderFrom: { x: side === 'left' ? x + it.w : x, y: y + it.h / 2 },
      });
    });
  }
  return out;
}

/** Comprueba que ninguna pareja de cajas se solapa (usado por pruebas y por la validación de la producción). */
export function calloutOverlaps(placed: readonly PlacedCallout[], pad = 0): number {
  let n = 0;
  for (let i = 0; i < placed.length; i++)
    for (let j = i + 1; j < placed.length; j++) {
      const a = placed[i]!;
      const b = placed[j]!;
      if (a.x < b.x + b.width + pad && b.x < a.x + a.width + pad && a.y < b.y + b.height + pad && b.y < a.y + a.height + pad) n++;
    }
  return n;
}
