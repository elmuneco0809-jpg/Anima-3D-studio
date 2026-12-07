/**
 * VOICE ENGINE 2.0 — Fuente glotal Liljencrants-Fant (LF) parametrizada por Rd (Fant, 1995).
 *
 * Rd es un único parámetro de "calidad de voz":
 *   ~0.4-0.7  voz presionada / tensa (gritos, enojo): cierre glotal abrupto, más armónicos agudos.
 *   ~0.9-1.3  voz modal (habla normal).
 *   ~1.6-2.7  voz relajada / soplada (afecto, tristeza, cansancio): cierre suave, espectro más oscuro.
 *
 * Se precalculan tablas de un período de la DERIVADA del flujo glotal (que ya incluye el efecto de
 * radiación labial) normalizadas a Ee = 1, más el flujo integrado (0..1) que se usa para modular el
 * ruido de aspiración de forma sincrónica con la apertura glotal. La síntesis usa la tabla de Rd más
 * cercana (fijada por ciclo glotal, ver sampleLf), así que el costo por muestra es una lectura de tabla.
 */

export const LF_TABLE_SIZE = 1024;
export const LF_RD_MIN = 0.3;
export const LF_RD_MAX = 2.9;
export const LF_RD_STEP = 0.05;
export const LF_RA_SCALE = 0.35;

export interface LfPulseTable {
  rd: number;
  /** Derivada del flujo glotal, un período, normalizada (pico negativo Ee = -1). */
  dflow: Float32Array;
  /** Flujo glotal normalizado 0..1 (para modular aspiración). */
  flow: Float32Array;
  /** RMS de la derivada (para compensar sonoridad entre calidades de voz). */
  rms: number;
}

interface LfTiming {
  tp: number;
  te: number;
  ta: number;
}

function rdToTiming(rd: number): LfTiming {
  // Fant (1995) — relaciones estadísticas Rd -> Ra, Rk, Rg.
  // Ra escalado (LF_RA_SCALE): la regresión de Fant da un retorno demasiado lento para voz modal
  // sintetizada a 24 kHz (inclinación > -10 dB/oct). Con 0.35 la pendiente ronda -6 dB/oct (medido).
  const rap = (LF_RA_SCALE * (-1 + 4.8 * rd)) / 100;
  const rkp = (22.4 + 11.8 * rd) / 100;
  const rgp = 1 / ((4 * ((0.11 * rd) / (0.5 + 1.2 * rkp) - rap)) / rkp);
  const tp = 1 / (2 * rgp);
  let te = tp * (1 + rkp);
  let ta = Math.max(0.002, rap);
  // Seguridad numérica: te debe quedar dentro del período con espacio para la fase de retorno.
  te = Math.min(0.97, Math.max(tp + 0.02, te));
  ta = Math.min(ta, (1 - te) * 0.9);
  return { tp: Math.min(tp, te - 0.01), te, ta };
}

/** Resuelve epsilon de la fase de retorno: eps*ta = 1 - exp(-eps*(1-te)). */
function solveEpsilon(ta: number, te: number): number {
  let eps = 1 / ta;
  for (let k = 0; k < 40; k++) {
    const f = eps * ta - 1 + Math.exp(-eps * (1 - te));
    const df = ta - (1 - te) * Math.exp(-eps * (1 - te));
    const next = eps - f / df;
    if (!Number.isFinite(next) || next <= 0) break;
    if (Math.abs(next - eps) < 1e-9) {
      eps = next;
      break;
    }
    eps = next;
  }
  return eps;
}

function buildPulse(rd: number): LfPulseTable {
  const { tp, te, ta } = rdToTiming(rd);
  const eps = solveEpsilon(ta, te);
  const wg = Math.PI / tp;
  const n = LF_TABLE_SIZE;

  // Busca alpha para que el área neta de la derivada sea cero (flujo regresa a 0 al cerrar).
  const returnArea = (() => {
    // Integral analítica de la fase de retorno con Ee = 1.
    const tc = 1;
    const a = Math.exp(-eps * (tc - te));
    return -(1 / (eps * ta)) * ((1 - a) / eps - (tc - te) * a);
  })();
  const openArea = (alpha: number): number => {
    // Integral de E0 e^{alpha t} sin(wg t) en [0, te] con E0 tal que E(te) = -1.
    const denom = Math.exp(alpha * te) * Math.sin(wg * te);
    const e0 = -1 / denom;
    const integral =
      (Math.exp(alpha * te) * (alpha * Math.sin(wg * te) - wg * Math.cos(wg * te)) + wg) /
      (alpha * alpha + wg * wg);
    return e0 * integral;
  };
  let lo = -25;
  let hi = 60;
  let alpha = 0;
  const g = (al: number) => openArea(al) + returnArea;
  let glo = g(lo);
  for (let k = 0; k < 120; k++) {
    alpha = (lo + hi) / 2;
    const gm = g(alpha);
    if (Math.abs(gm) < 1e-10) break;
    if (Math.sign(gm) === Math.sign(glo)) {
      lo = alpha;
      glo = gm;
    } else {
      hi = alpha;
    }
  }
  const e0 = -1 / (Math.exp(alpha * te) * Math.sin(wg * te));

  const dflow = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / n;
    let v: number;
    if (t <= te) {
      v = e0 * Math.exp(alpha * t) * Math.sin(wg * t);
    } else {
      v = -(1 / (eps * ta)) * (Math.exp(-eps * (t - te)) - Math.exp(-eps * (1 - te)));
    }
    dflow[i] = Number.isFinite(v) ? v : 0;
  }
  // Elimina cualquier residuo DC numérico.
  let mean = 0;
  for (let i = 0; i < n; i++) mean += dflow[i]!;
  mean /= n;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    dflow[i] = dflow[i]! - mean;
    sumSq += dflow[i]! * dflow[i]!;
  }
  // Flujo = integral de la derivada, normalizado 0..1.
  const flow = new Float32Array(n);
  let acc = 0;
  let minF = Infinity;
  let maxF = -Infinity;
  for (let i = 0; i < n; i++) {
    acc += dflow[i]!;
    flow[i] = acc;
    if (acc < minF) minF = acc;
    if (acc > maxF) maxF = acc;
  }
  const span = Math.max(1e-9, maxF - minF);
  for (let i = 0; i < n; i++) flow[i] = (flow[i]! - minF) / span;

  return { rd, dflow, flow, rms: Math.sqrt(sumSq / n) };
}

let cachedTables: LfPulseTable[] | null = null;

/** Tablas LF perezosas (se calculan la primera vez que se sintetiza una voz 2.0). */
export function getLfTables(): LfPulseTable[] {
  if (cachedTables) return cachedTables;
  const tables: LfPulseTable[] = [];
  for (let rd = LF_RD_MIN; rd <= LF_RD_MAX + 1e-6; rd += LF_RD_STEP) {
    tables.push(buildPulse(Number(rd.toFixed(2))));
  }
  cachedTables = tables;
  return tables;
}

/**
 * Lee la fuente glotal para fase 0..1 y Rd continuo.
 * Devuelve derivada de flujo (normalizada por RMS para que Rd no altere la sonoridad global)
 * y flujo 0..1.
 */
export function sampleLf(
  tables: LfPulseTable[],
  rd: number,
  phase: number,
  out: { dflow: number; flow: number }
): void {
  // Tabla más cercana (NO se mezclan dos pulsos: sus instantes de cierre te difieren y la suma
  // produce un filtro peine con un nulo espectral móvil en 2-3 kHz → timbre apagado/metálico).
  // El renderer fija Rd por ciclo glotal, así que el cambio de tabla ocurre siempre en el cierre.
  const pos = (Math.min(LF_RD_MAX, Math.max(LF_RD_MIN, rd)) - LF_RD_MIN) / LF_RD_STEP;
  const t = tables[Math.min(tables.length - 1, Math.round(pos))]!;
  const ph = phase * LF_TABLE_SIZE;
  const k0 = Math.floor(ph) % LF_TABLE_SIZE;
  const k1 = (k0 + 1) % LF_TABLE_SIZE;
  const fr = ph - Math.floor(ph);
  out.dflow = (t.dflow[k0]! + (t.dflow[k1]! - t.dflow[k0]!) * fr) / t.rms;
  out.flow = t.flow[k0]! + (t.flow[k1]! - t.flow[k0]!) * fr;
}
