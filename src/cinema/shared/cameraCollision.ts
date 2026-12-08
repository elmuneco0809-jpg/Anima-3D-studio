/**
 * Cámara sin atravesar geometría (reutilizable por cualquier producción). Solo corrige PENETRACIONES: si la posición
 * deseada cae dentro de un obstáculo (mueble, personaje, suelo), se desliza por el brazo hacia el objetivo hasta el
 * primer punto libre (o, si no lo hay, hacia afuera). Que un personaje tape a otro es composición, no colisión: no
 * se toca. Los obstáculos que contienen al objetivo se ignoran (un primer plano no choca con la propia cabeza).
 */
export type V3c = [number, number, number];
export type CameraObstacle =
  | { kind: 'sphere'; c: V3c; r: number }
  | { kind: 'inside'; test: (p: V3c, margin: number) => boolean };

export interface CameraCollisionResult {
  pos: V3c;
  /** Distancia (m) que se movió la cámara para salir del obstáculo (0 = no penetraba). */
  pulledInM: number;
}

const inside = (o: CameraObstacle, p: V3c, margin: number) =>
  o.kind === 'sphere' ? (p[0] - o.c[0]) ** 2 + (p[1] - o.c[1]) ** 2 + (p[2] - o.c[2]) ** 2 < (o.r + margin) ** 2 : o.test(p, margin);

export function resolveCameraCollision(desired: V3c, target: V3c, obstacles: readonly CameraObstacle[], opts: { floorY?: number; margin?: number; step?: number } = {}): CameraCollisionResult {
  const margin = opts.margin ?? 0.06;
  const step = opts.step ?? 0.02;
  const floorY = opts.floorY ?? 0;
  const start: V3c = [desired[0], Math.max(desired[1], floorY + margin), desired[2]];
  const active = obstacles.filter((o) => !inside(o, target, margin));
  const blocked = (p: V3c) => active.some((o) => inside(o, p, margin));
  if (!blocked(start)) return { pos: start, pulledInM: Math.abs(start[1] - desired[1]) };
  const d: V3c = [target[0] - start[0], target[1] - start[1], target[2] - start[2]];
  const len = Math.hypot(d[0], d[1], d[2]) || 1;
  const u: V3c = [d[0] / len, d[1] / len, d[2] / len];
  // hacia el objetivo (sin pasarlo) y, si no hay salida, hacia atrás
  for (const dir of [1, -1]) {
    for (let s = step; s <= (dir > 0 ? len - 0.05 : 3); s += step) {
      const p: V3c = [start[0] + u[0] * s * dir, Math.max(floorY + margin, start[1] + u[1] * s * dir), start[2] + u[2] * s * dir];
      if (!blocked(p)) return { pos: p, pulledInM: s };
    }
  }
  return { pos: start, pulledInM: 0 };
}
