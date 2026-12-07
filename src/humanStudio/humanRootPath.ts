/**
 * HUMAN PRESENCE 2.3 — Trayectorias de raíz con perfil de velocidad (fábrica de locomoción, reutilizable).
 *
 * Una producción describe el recorrido como una curva suave por puntos (Catmull-Rom, parametrizada por distancia)
 * y la velocidad como fases (arranque, crucero, frenado). La marcha/carrera NO se elige a mano: la fase y el régimen
 * (caminar → trotar → correr) salen de la velocidad real con `plantedGaitFromRootPath`, así frenar de una carrera
 * a detenerse pasa por el trote y la caminata sin cortes, y los pies no patinan.
 */
export type XZ = readonly [number, number];

export interface RootPathSample {
  x: number;
  z: number;
  /** Orientación del avance (atan2(dx, dz), misma convención que el resto de la app). */
  yaw: number;
}

export interface RootPolyline {
  length: number;
  at(s: number): RootPathSample;
}

/** Curva Catmull-Rom (uniforme) por los puntos, con tabla de longitud de arco: `at(s)` con s en metros. */
export function createRootPolyline(points: readonly XZ[], samplesPerSegment = 24): RootPolyline {
  if (points.length < 2) throw new Error('createRootPolyline: hacen falta al menos 2 puntos');
  const P = (i: number): XZ => points[Math.max(0, Math.min(points.length - 1, i))]!;
  const pts: [number, number][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = P(i - 1);
    const p1 = P(i);
    const p2 = P(i + 1);
    const p3 = P(i + 2);
    for (let k = 0; k < samplesPerSegment; k++) {
      const u = k / samplesPerSegment;
      const u2 = u * u;
      const u3 = u2 * u;
      const cr = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
      pts.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  const last = points[points.length - 1]!;
  pts.push([last[0], last[1]]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  const length = cum[cum.length - 1]!;
  const yawOf = (i: number) => {
    const a = pts[Math.max(0, i)]!;
    const b = pts[Math.min(pts.length - 1, i + 1)]!;
    return Math.atan2(b[0] - a[0], b[1] - a[1]);
  };
  return {
    length,
    at(s: number): RootPathSample {
      if (s <= 0) return { x: pts[0]![0], z: pts[0]![1], yaw: yawOf(0) };
      if (s >= length) {
        // Más allá del final: sigue en línea recta (salida de cuadro) con la última dirección
        const yaw = yawOf(pts.length - 2);
        const extra = s - length;
        return { x: last[0] + Math.sin(yaw) * extra, z: last[1] + Math.cos(yaw) * extra, yaw };
      }
      let lo = 0;
      let hi = cum.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (cum[mid]! <= s) lo = mid;
        else hi = mid;
      }
      const u = (s - cum[lo]!) / Math.max(1e-9, cum[hi]! - cum[lo]!);
      const a = pts[lo]!;
      const b = pts[hi]!;
      // Orientación suavizada entre segmentos vecinos (sin escalones de la discretización)
      const y0 = yawOf(lo - 1);
      const y1 = yawOf(lo);
      let d = y1 - y0;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, yaw: y0 + d * (0.5 + 0.5 * u) };
    },
  };
}

/** Fase de velocidad: la velocidad pasa de v0 a v1 con una curva suave (smoothstep) en `duration` segundos. */
export interface SpeedPhase {
  duration: number;
  v0: number;
  v1: number;
}

export interface SpeedProfile {
  t0: number;
  tEnd: number;
  /** Distancia total recorrida al terminar las fases (después sigue a la velocidad final). */
  sEnd: number;
  sAt(t: number): number;
  speedAt(t: number): number;
}

/**
 * Perfil de velocidad por fases desde `t0`. Distancia exacta (integral cerrada del smoothstep: u³ − u⁴/2), así la
 * velocidad que mide la marcha coincide con la que se diseñó y la cadencia de los pies es la real.
 */
export function createSpeedProfile(t0: number, phases: readonly SpeedPhase[]): SpeedProfile {
  const starts: { t: number; s: number }[] = [];
  let t = t0;
  let s = 0;
  for (const p of phases) {
    starts.push({ t, s });
    t += p.duration;
    s += 0.5 * (p.v0 + p.v1) * p.duration;
  }
  const tEnd = t;
  const sEnd = s;
  const vEnd = phases.length ? phases[phases.length - 1]!.v1 : 0;
  const find = (tt: number) => {
    for (let i = phases.length - 1; i >= 0; i--) if (tt >= starts[i]!.t) return i;
    return -1;
  };
  return {
    t0,
    tEnd,
    sEnd,
    sAt(tt: number) {
      if (tt >= tEnd) return sEnd + vEnd * (tt - tEnd);
      const i = find(tt);
      if (i < 0) return 0;
      const p = phases[i]!;
      const u = (tt - starts[i]!.t) / Math.max(1e-9, p.duration);
      return starts[i]!.s + p.duration * (p.v0 * u + (p.v1 - p.v0) * (u * u * u - 0.5 * u * u * u * u));
    },
    speedAt(tt: number) {
      if (tt >= tEnd) return vEnd;
      const i = find(tt);
      if (i < 0) return phases.length ? phases[0]!.v0 : 0;
      const p = phases[i]!;
      const u = Math.max(0, Math.min(1, (tt - starts[i]!.t) / Math.max(1e-9, p.duration)));
      return p.v0 + (p.v1 - p.v0) * u * u * (3 - 2 * u);
    },
  };
}

/** Distancia de frenado de una fase suave de v a 0 en T segundos (= v·T/2): útil para planear dónde detenerse. */
export function smoothStopDistance(v: number, duration: number): number {
  return 0.5 * v * duration;
}
