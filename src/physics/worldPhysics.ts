/**
 * WORLD PHYSICS 1.0 — Pedro Unified Studio
 *
 * Motor de física rígida determinista para escenas cinematográficas, interacciones de entorno,
 * objetos dinámicos (cajas, sillas, mesas, barriles), colisiones, impulsos, fricción, rebote,
 * inercia y caídas corporales controladas.
 *
 * Diseñado para:
 * - Reproducción fluida en tiempo real y en Safari móvil (iPhone 11).
 * - Horneado determinista por línea de tiempo (scrubbing exacto adelante/atrás y renderizado de video).
 * - Reutilización en cualquier producción futura de Pedro Unified Studio.
 */

export type Vec3 = [number, number, number];

export type PhysicsBodyShape = 'box' | 'cylinder' | 'sphere';

export interface PhysicsMaterialSpec {
  id: string;
  label: string;
  friction: number; // 0..1.2
  restitution: number; // 0..0.95
  linearDamping: number; // 0..2
  angularDamping: number; // 0..4
}

export const PHYSICS_MATERIALS: Record<string, PhysicsMaterialSpec> = {
  wood_crate: {
    id: 'wood_crate',
    label: 'Madera (caja industrial)',
    friction: 0.62,
    restitution: 0.16,
    linearDamping: 0.18,
    angularDamping: 0.72,
  },
  metal_light: {
    id: 'metal_light',
    label: 'Metal ligero (silla/estante)',
    friction: 0.44,
    restitution: 0.24,
    linearDamping: 0.14,
    angularDamping: 0.65,
  },
  metal_drum: {
    id: 'metal_drum',
    label: 'Tambor metálico',
    friction: 0.52,
    restitution: 0.22,
    linearDamping: 0.15,
    angularDamping: 0.58,
  },
  concrete_static: {
    id: 'concrete_static',
    label: 'Concreto estático',
    friction: 0.78,
    restitution: 0.08,
    linearDamping: 0.0,
    angularDamping: 0.0,
  },
  cloth_prop: {
    id: 'cloth_prop',
    label: 'Tela / prenda doblada',
    friction: 0.85,
    restitution: 0.04,
    linearDamping: 0.55,
    angularDamping: 1.4,
  },
};

export interface WorldPhysicsBodyDef {
  id: string;
  label: string;
  propType:
    | 'crate_wood'
    | 'crate_small'
    | 'chair_folding'
    | 'table_workshop'
    | 'drum_metal'
    | 'pallet_wood'
    | 'toolbox'
    | 'custom';
  shape: PhysicsBodyShape;
  halfExtents: Vec3; // [hx, hy, hz] in meters
  mass: number; // kg; 0 = static
  isStatic?: boolean;
  materialId: keyof typeof PHYSICS_MATERIALS | string;
  initialPosition: Vec3;
  initialRotation: Vec3; // Euler XYZ radians
  initialVelocity?: Vec3;
  initialAngularVelocity?: Vec3;
  allowSleep?: boolean;
}

export interface WorldPhysicsBodyState {
  id: string;
  position: Vec3;
  rotation: Vec3; // Euler XYZ radians
  velocity: Vec3;
  angularVelocity: Vec3;
  isStatic: boolean;
  sleeping: boolean;
  speed: number;
  lastImpactSpeed: number;
}

export interface WorldPhysicsImpulseEvent {
  id: string;
  timeSec: number;
  bodyId: string;
  impulse: Vec3; // N*s (kg*m/s)
  /** Local offset from body center in meters to induce realistic spin/topple torque */
  contactOffset?: Vec3;
  label?: string;
}

export interface WorldPhysicsBounds {
  floorY: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WorldPhysicsConfig {
  gravityY: number; // default -9.81
  fixedStepSec: number; // default 1/60
  bounds: WorldPhysicsBounds;
  solverIterations: number; // default 3
}

export interface WorldPhysicsCollisionEvent {
  timeSec: number;
  bodyA: string;
  bodyB: string; // 'floor' | 'wall' | bodyId
  impactSpeed: number;
  position: Vec3;
}

export interface WorldPhysicsSnapshot {
  timeSec: number;
  bodies: Record<string, WorldPhysicsBodyState>;
}

export interface BakedWorldPhysicsTimeline {
  durationSec: number;
  sampleRateHz: number;
  config: WorldPhysicsConfig;
  bodyDefs: WorldPhysicsBodyDef[];
  snapshots: WorldPhysicsSnapshot[];
  collisions: WorldPhysicsCollisionEvent[];
}

export interface DynamicPropTemplate {
  id: string;
  name: string;
  category: 'almacen' | 'mobiliario' | 'industrial';
  propType: WorldPhysicsBodyDef['propType'];
  shape: PhysicsBodyShape;
  halfExtents: Vec3;
  mass: number;
  materialId: keyof typeof PHYSICS_MATERIALS;
  description: string;
}

export const WORLD_PHYSICS_DYNAMIC_PROPS: readonly DynamicPropTemplate[] = [
  {
    id: 'prop-crate-wood-std',
    name: 'Caja de madera industrial',
    category: 'almacen',
    propType: 'crate_wood',
    shape: 'box',
    halfExtents: [0.36, 0.34, 0.36],
    mass: 11.5,
    materialId: 'wood_crate',
    description: 'Caja dinámica de madera con masa, fricción, rotación y colisiones.',
  },
  {
    id: 'prop-crate-wood-small',
    name: 'Caja de madera compacta',
    category: 'almacen',
    propType: 'crate_small',
    shape: 'box',
    halfExtents: [0.24, 0.22, 0.24],
    mass: 5.2,
    materialId: 'wood_crate',
    description: 'Caja ligera apilable ideal para impactos y derrumbes en acción.',
  },
  {
    id: 'prop-chair-folding',
    name: 'Silla metálica plegable',
    category: 'mobiliario',
    propType: 'chair_folding',
    shape: 'box',
    halfExtents: [0.24, 0.43, 0.24],
    mass: 4.6,
    materialId: 'metal_light',
    description: 'Silla industrial interactiva que desliza, vibra o cae al impacto.',
  },
  {
    id: 'prop-table-workshop',
    name: 'Mesa metálica de taller',
    category: 'mobiliario',
    propType: 'table_workshop',
    shape: 'box',
    halfExtents: [0.78, 0.42, 0.42],
    mass: 36.0,
    materialId: 'metal_light',
    description: 'Mesa pesada de taller capaz de absorber empujones y desplazar objetos.',
  },
  {
    id: 'prop-drum-metal',
    name: 'Tambor metálico industrial',
    category: 'industrial',
    propType: 'drum_metal',
    shape: 'cylinder',
    halfExtents: [0.29, 0.45, 0.29],
    mass: 18.0,
    materialId: 'metal_drum',
    description: 'Bidón cilíndrico con inercia rotacional y sonido metálico al caer.',
  },
  {
    id: 'prop-toolbox-metal',
    name: 'Caja de herramientas metálica',
    category: 'industrial',
    propType: 'toolbox',
    shape: 'box',
    halfExtents: [0.22, 0.13, 0.14],
    mass: 3.8,
    materialId: 'metal_light',
    description: 'Caja compacta de herramientas para caída y rebote sobre concreto.',
  },
];

interface InternalBody {
  def: WorldPhysicsBodyDef;
  material: PhysicsMaterialSpec;
  invMass: number;
  invInertia: Vec3;
  pos: Vec3;
  rot: Vec3;
  vel: Vec3;
  angVel: Vec3;
  sleeping: boolean;
  sleepTimer: number;
  lastImpactSpeed: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function vecLen(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

function computeBoxInvInertia(mass: number, h: Vec3): Vec3 {
  if (mass <= 0) return [0, 0, 0];
  const wx = h[0] * 2;
  const wy = h[1] * 2;
  const wz = h[2] * 2;
  const ix = (mass / 12) * (wy * wy + wz * wz);
  const iy = (mass / 12) * (wx * wx + wz * wz);
  const iz = (mass / 12) * (wx * wx + wy * wy);
  return [
    ix > 1e-5 ? 1 / ix : 0,
    iy > 1e-5 ? 1 / iy : 0,
    iz > 1e-5 ? 1 / iz : 0,
  ];
}

/**
 * Computes effective vertical half-extent of a rotated box so tilted crates rest cleanly on the floor
 * without sinking through concrete or hovering in midair.
 */
function effectiveSupportHalfY(h: Vec3, rot: Vec3): number {
  const cx = Math.cos(rot[0]);
  const sx = Math.sin(rot[0]);
  const cz = Math.cos(rot[2]);
  const sz = Math.sin(rot[2]);
  // Projected vertical support radius along world Y (Euler XYZ approximation)
  return (
    Math.abs(h[0] * sz) +
    Math.abs(h[1] * cx * cz) +
    Math.abs(h[2] * sx * cz)
  );
}

/**
 * Computes effective horizontal AABB half-extents (X and Z) taking Y rotation and tilt into account.
 */
function effectiveHorizontalHalfExtents(h: Vec3, rot: Vec3): [number, number] {
  const cy = Math.abs(Math.cos(rot[1]));
  const sy = Math.abs(Math.sin(rot[1]));
  const tiltBonus = Math.min(h[1] * 0.55, (Math.abs(Math.sin(rot[0])) + Math.abs(Math.sin(rot[2]))) * h[1] * 0.5);
  return [
    h[0] * cy + h[2] * sy + tiltBonus * 0.45,
    h[2] * cy + h[0] * sy + tiltBonus * 0.45,
  ];
}

export class WorldPhysicsEngine {
  readonly config: WorldPhysicsConfig;
  private bodies = new Map<string, InternalBody>();
  private timeSec = 0;
  private collisionLog: WorldPhysicsCollisionEvent[] = [];

  constructor(config?: Partial<WorldPhysicsConfig>) {
    this.config = {
      gravityY: config?.gravityY ?? -9.81,
      fixedStepSec: config?.fixedStepSec ?? 1 / 60,
      solverIterations: config?.solverIterations ?? 3,
      bounds: {
        floorY: config?.bounds?.floorY ?? 0,
        minX: config?.bounds?.minX ?? -7.5,
        maxX: config?.bounds?.maxX ?? 7.5,
        minZ: config?.bounds?.minZ ?? -6.5,
        maxZ: config?.bounds?.maxZ ?? 6.5,
      },
    };
  }

  addBody(def: WorldPhysicsBodyDef): void {
    const isStatic = Boolean(def.isStatic) || def.mass <= 0;
    const mat = PHYSICS_MATERIALS[def.materialId] ?? PHYSICS_MATERIALS.wood_crate!;
    const invMass = isStatic ? 0 : 1 / Math.max(0.05, def.mass);
    const invInertia = isStatic ? ([0, 0, 0] as Vec3) : computeBoxInvInertia(def.mass, def.halfExtents);
    const vel: Vec3 = def.initialVelocity ? [...def.initialVelocity] : [0, 0, 0];
    const angVel: Vec3 = def.initialAngularVelocity ? [...def.initialAngularVelocity] : [0, 0, 0];
    this.bodies.set(def.id, {
      def,
      material: mat,
      invMass,
      invInertia,
      pos: [...def.initialPosition],
      rot: [...def.initialRotation],
      vel,
      angVel,
      sleeping: isStatic,
      sleepTimer: 0,
      lastImpactSpeed: 0,
    });
  }

  getBodyState(id: string): WorldPhysicsBodyState | null {
    const b = this.bodies.get(id);
    if (!b) return null;
    return {
      id: b.def.id,
      position: [b.pos[0], b.pos[1], b.pos[2]],
      rotation: [b.rot[0], b.rot[1], b.rot[2]],
      velocity: [b.vel[0], b.vel[1], b.vel[2]],
      angularVelocity: [b.angVel[0], b.angVel[1], b.angVel[2]],
      isStatic: b.invMass === 0,
      sleeping: b.sleeping,
      speed: vecLen(b.vel),
      lastImpactSpeed: b.lastImpactSpeed,
    };
  }

  getSnapshot(): WorldPhysicsSnapshot {
    const bodies: Record<string, WorldPhysicsBodyState> = {};
    for (const [id] of this.bodies) {
      const s = this.getBodyState(id);
      if (s) bodies[id] = s;
    }
    return {
      timeSec: this.timeSec,
      bodies,
    };
  }

  getCollisions(): WorldPhysicsCollisionEvent[] {
    return this.collisionLog;
  }

  applyImpulse(bodyId: string, impulse: Vec3, contactOffset?: Vec3): boolean {
    const b = this.bodies.get(bodyId);
    if (!b || b.invMass === 0) return false;
    b.sleeping = false;
    b.sleepTimer = 0;

    b.vel[0] += impulse[0] * b.invMass;
    b.vel[1] += impulse[1] * b.invMass;
    b.vel[2] += impulse[2] * b.invMass;

    if (contactOffset) {
      // torque impulse = r x J
      const rx = contactOffset[0];
      const ry = contactOffset[1];
      const rz = contactOffset[2];
      const tx = ry * impulse[2] - rz * impulse[1];
      const ty = rz * impulse[0] - rx * impulse[2];
      const tz = rx * impulse[1] - ry * impulse[0];
      b.angVel[0] += clamp(tx * b.invInertia[0], -14, 14);
      b.angVel[1] += clamp(ty * b.invInertia[1], -14, 14);
      b.angVel[2] += clamp(tz * b.invInertia[2], -14, 14);
    }
    return true;
  }

  step(dtInput?: number): void {
    const dt = clamp(dtInput ?? this.config.fixedStepSec, 1 / 240, 1 / 20);
    this.timeSec += dt;
    const bodyList = Array.from(this.bodies.values());

    // 1. Integrate forces & velocities
    for (const b of bodyList) {
      b.lastImpactSpeed = 0;
      if (b.invMass === 0 || b.sleeping) continue;

      b.vel[1] += this.config.gravityY * dt;

      const linDamp = Math.max(0, 1 - b.material.linearDamping * dt);
      const angDamp = Math.max(0, 1 - b.material.angularDamping * dt);
      b.vel[0] *= linDamp;
      b.vel[1] *= linDamp;
      b.vel[2] *= linDamp;
      b.angVel[0] *= angDamp;
      b.angVel[1] *= angDamp;
      b.angVel[2] *= angDamp;

      b.pos[0] += b.vel[0] * dt;
      b.pos[1] += b.vel[1] * dt;
      b.pos[2] += b.vel[2] * dt;

      b.rot[0] += b.angVel[0] * dt;
      b.rot[1] += b.angVel[1] * dt;
      b.rot[2] += b.angVel[2] * dt;
    }

    // 2. Iterative collision solver (floor, walls, and body-vs-body pairs)
    for (let iter = 0; iter < this.config.solverIterations; iter++) {
      // Floor & room wall bounds
      for (const b of bodyList) {
        if (b.invMass === 0) continue;
        const supY = effectiveSupportHalfY(b.def.halfExtents, b.rot);
        const minY = this.config.bounds.floorY + supY;

        if (b.pos[1] < minY) {
          b.pos[1] = minY;
          const impactY = -b.vel[1];
          if (impactY > 0.08) {
            if (iter === 0 && impactY > 0.65) {
              b.lastImpactSpeed = Math.max(b.lastImpactSpeed, impactY);
              this.collisionLog.push({
                timeSec: Number(this.timeSec.toFixed(3)),
                bodyA: b.def.id,
                bodyB: 'floor',
                impactSpeed: Number(impactY.toFixed(3)),
                position: [b.pos[0], this.config.bounds.floorY, b.pos[2]],
              });
            }
            const e = impactY > 0.55 ? b.material.restitution : 0;
            b.vel[1] = impactY * e;
          } else if (b.vel[1] < 0) {
            b.vel[1] = 0;
          }

          // Floor sliding friction
          const fric = Math.max(0, 1 - b.material.friction * 9.5 * dt);
          b.vel[0] *= fric;
          b.vel[2] *= fric;
          b.angVel[1] *= Math.max(0, 1 - b.material.friction * 5.2 * dt);

          // Stabilizing face-restoring torque on flat floor (settles tilted boxes cleanly to nearest 90° face)
          const snapStep = Math.PI / 2;
          const targetRx = Math.round(b.rot[0] / snapStep) * snapStep;
          const targetRz = Math.round(b.rot[2] / snapStep) * snapStep;
          const errRx = targetRx - b.rot[0];
          const errRz = targetRz - b.rot[2];
          b.angVel[0] += errRx * 14.0 * dt;
          b.angVel[2] += errRz * 14.0 * dt;
          b.angVel[0] *= Math.max(0, 1 - 4.8 * dt);
          b.angVel[2] *= Math.max(0, 1 - 4.8 * dt);
        }

        // Warehouse walls
        const [hx, hz] = effectiveHorizontalHalfExtents(b.def.halfExtents, b.rot);
        if (b.pos[0] - hx < this.config.bounds.minX) {
          b.pos[0] = this.config.bounds.minX + hx;
          if (b.vel[0] < 0) {
            const imp = -b.vel[0];
            b.vel[0] = imp * b.material.restitution;
            if (iter === 0 && imp > 0.7) {
              b.lastImpactSpeed = Math.max(b.lastImpactSpeed, imp);
              this.collisionLog.push({
                timeSec: Number(this.timeSec.toFixed(3)),
                bodyA: b.def.id,
                bodyB: 'wall',
                impactSpeed: Number(imp.toFixed(3)),
                position: [this.config.bounds.minX, b.pos[1], b.pos[2]],
              });
            }
          }
        } else if (b.pos[0] + hx > this.config.bounds.maxX) {
          b.pos[0] = this.config.bounds.maxX - hx;
          if (b.vel[0] > 0) {
            const imp = b.vel[0];
            b.vel[0] = -imp * b.material.restitution;
            if (iter === 0 && imp > 0.7) {
              b.lastImpactSpeed = Math.max(b.lastImpactSpeed, imp);
              this.collisionLog.push({
                timeSec: Number(this.timeSec.toFixed(3)),
                bodyA: b.def.id,
                bodyB: 'wall',
                impactSpeed: Number(imp.toFixed(3)),
                position: [this.config.bounds.maxX, b.pos[1], b.pos[2]],
              });
            }
          }
        }
        if (b.pos[2] - hz < this.config.bounds.minZ) {
          b.pos[2] = this.config.bounds.minZ + hz;
          if (b.vel[2] < 0) b.vel[2] = -b.vel[2] * b.material.restitution;
        } else if (b.pos[2] + hz > this.config.bounds.maxZ) {
          b.pos[2] = this.config.bounds.maxZ - hz;
          if (b.vel[2] > 0) b.vel[2] = -b.vel[2] * b.material.restitution;
        }
      }

      // Pairwise AABB collisions (handles stacked crates, flying crates hitting tables/chairs)
      for (let i = 0; i < bodyList.length; i++) {
        const a = bodyList[i]!;
        const [ahx, ahz] = effectiveHorizontalHalfExtents(a.def.halfExtents, a.rot);
        const ahy = effectiveSupportHalfY(a.def.halfExtents, a.rot);

        for (let j = i + 1; j < bodyList.length; j++) {
          const b = bodyList[j]!;
          if (a.invMass === 0 && b.invMass === 0) continue;
          if (a.sleeping && b.sleeping) continue;

          const [bhx, bhz] = effectiveHorizontalHalfExtents(b.def.halfExtents, b.rot);
          const bhy = effectiveSupportHalfY(b.def.halfExtents, b.rot);

          const dx = b.pos[0] - a.pos[0];
          const dy = b.pos[1] - a.pos[1];
          const dz = b.pos[2] - a.pos[2];

          const ox = ahx + bhx - Math.abs(dx);
          const oy = ahy + bhy - Math.abs(dy);
          const oz = ahz + bhz - Math.abs(dz);

          if (ox <= 0 || oy <= 0 || oz <= 0) continue;

          // Wake both dynamic bodies on contact
          if (a.invMass > 0) {
            a.sleeping = false;
            a.sleepTimer = 0;
          }
          if (b.invMass > 0) {
            b.sleeping = false;
            b.sleepTimer = 0;
          }

          // Minimum penetration axis
          let nx = 0;
          let ny = 0;
          let nz = 0;
          let pen = ox;
          if (ox <= oy && ox <= oz) {
            nx = dx >= 0 ? 1 : -1;
            pen = ox;
          } else if (oy <= ox && oy <= oz) {
            ny = dy >= 0 ? 1 : -1;
            pen = oy;
          } else {
            nz = dz >= 0 ? 1 : -1;
            pen = oz;
          }

          const totalInvMass = a.invMass + b.invMass;
          if (totalInvMass <= 0) continue;

          // Positional correction (80% slop-free)
          const corr = (Math.max(0, pen - 0.002) * 0.82) / totalInvMass;
          a.pos[0] -= nx * corr * a.invMass;
          a.pos[1] -= ny * corr * a.invMass;
          a.pos[2] -= nz * corr * a.invMass;
          b.pos[0] += nx * corr * b.invMass;
          b.pos[1] += ny * corr * b.invMass;
          b.pos[2] += nz * corr * b.invMass;

          // Relative velocity along normal
          const rvx = b.vel[0] - a.vel[0];
          const rvy = b.vel[1] - a.vel[1];
          const rvz = b.vel[2] - a.vel[2];
          const velAlongNormal = rvx * nx + rvy * ny + rvz * nz;

          if (velAlongNormal < 0) {
            const impactSpeed = -velAlongNormal;
            const e = impactSpeed > 0.5 ? Math.min(a.material.restitution, b.material.restitution) : 0;
            const jMag = (-(1 + e) * velAlongNormal) / totalInvMass;

            const jx = jMag * nx;
            const jy = jMag * ny;
            const jz = jMag * nz;

            a.vel[0] -= jx * a.invMass;
            a.vel[1] -= jy * a.invMass;
            a.vel[2] -= jz * a.invMass;
            b.vel[0] += jx * b.invMass;
            b.vel[1] += jy * b.invMass;
            b.vel[2] += jz * b.invMass;

            // Tangential friction impulse
            const tvx = rvx - velAlongNormal * nx;
            const tvy = rvy - velAlongNormal * ny;
            const tvz = rvz - velAlongNormal * nz;
            const tLen = Math.hypot(tvx, tvy, tvz);
            if (tLen > 1e-4) {
              const mu = Math.sqrt(a.material.friction * b.material.friction);
              const jt = Math.min(jMag * mu, tLen / totalInvMass);
              const tx = (tvx / tLen) * jt;
              const ty = (tvy / tLen) * jt;
              const tz = (tvz / tLen) * jt;
              a.vel[0] += tx * a.invMass;
              a.vel[1] += ty * a.invMass;
              a.vel[2] += tz * a.invMass;
              b.vel[0] -= tx * b.invMass;
              b.vel[1] -= ty * b.invMass;
              b.vel[2] -= tz * b.invMass;
            }

            // Induce realistic topple/spin when a horizontal impact strikes off-center vertically
            if (Math.abs(ny) < 0.5 && impactSpeed > 0.4) {
              const spinScale = clamp(jMag * 0.12, -4.5, 4.5);
              if (b.invMass > 0) {
                b.angVel[2] -= nx * spinScale * b.invInertia[2] * 0.45;
                b.angVel[0] += nz * spinScale * b.invInertia[0] * 0.45;
                b.angVel[1] += (dz * nx - dx * nz) * spinScale * 0.35;
              }
              if (a.invMass > 0) {
                a.angVel[2] += nx * spinScale * a.invInertia[2] * 0.3;
                a.angVel[0] -= nz * spinScale * a.invInertia[0] * 0.3;
              }
            }

            if (iter === 0 && impactSpeed > 0.65) {
              a.lastImpactSpeed = Math.max(a.lastImpactSpeed, impactSpeed);
              b.lastImpactSpeed = Math.max(b.lastImpactSpeed, impactSpeed);
              this.collisionLog.push({
                timeSec: Number(this.timeSec.toFixed(3)),
                bodyA: a.def.id,
                bodyB: b.def.id,
                impactSpeed: Number(impactSpeed.toFixed(3)),
                position: [
                  (a.pos[0] + b.pos[0]) * 0.5,
                  (a.pos[1] + b.pos[1]) * 0.5,
                  (a.pos[2] + b.pos[2]) * 0.5,
                ],
              });
            }
          }
        }
      }
    }

    // 3. Sleep stabilization to prevent micro-jittering on resting props
    for (const b of bodyList) {
      if (b.invMass === 0 || b.def.allowSleep === false) continue;
      const linSpd = vecLen(b.vel);
      const angSpd = vecLen(b.angVel);
      if (linSpd < 0.035 && angSpd < 0.06) {
        b.sleepTimer += dt;
        if (b.sleepTimer > 0.45) {
          b.vel[0] = 0;
          b.vel[1] = 0;
          b.vel[2] = 0;
          b.angVel[0] = 0;
          b.angVel[1] = 0;
          b.angVel[2] = 0;
          b.sleeping = true;
        }
      } else {
        b.sleepTimer = 0;
      }
    }
  }
}

/**
 * Deterministic timeline baker: runs World Physics 1.0 at fixed 60 Hz across `0..durationSec`,
 * triggering scheduled impulses at exact timestamps and storing compact snapshots at `sampleRateHz`
 * for instant scrubbing and frame-exact video export.
 */
export function bakeWorldPhysicsTimeline(params: {
  durationSec: number;
  sampleRateHz?: number;
  config?: Partial<WorldPhysicsConfig>;
  bodies: WorldPhysicsBodyDef[];
  impulses: WorldPhysicsImpulseEvent[];
}): BakedWorldPhysicsTimeline {
  const sampleRateHz = clamp(params.sampleRateHz ?? 30, 10, 60);
  const fixedStep = params.config?.fixedStepSec ?? 1 / 60;
  const engine = new WorldPhysicsEngine({
    ...params.config,
    fixedStepSec: fixedStep,
  });

  for (const def of params.bodies) {
    engine.addBody(def);
  }

  const sortedImpulses = [...params.impulses].sort((a, b) => a.timeSec - b.timeSec);
  let impIdx = 0;

  const snapshots: WorldPhysicsSnapshot[] = [engine.getSnapshot()];
  const totalSteps = Math.ceil(params.durationSec / fixedStep);
  const stepsPerSample = Math.max(1, Math.round(1 / (sampleRateHz * fixedStep)));

  for (let s = 1; s <= totalSteps; s++) {
    const t = s * fixedStep;
    while (impIdx < sortedImpulses.length && sortedImpulses[impIdx]!.timeSec <= t + 1e-6) {
      const ev = sortedImpulses[impIdx]!;
      engine.applyImpulse(ev.bodyId, ev.impulse, ev.contactOffset);
      impIdx++;
    }
    engine.step(fixedStep);
    if (s % stepsPerSample === 0 || s === totalSteps) {
      snapshots.push(engine.getSnapshot());
    }
  }

  return {
    durationSec: params.durationSec,
    sampleRateHz,
    config: engine.config,
    bodyDefs: params.bodies,
    snapshots,
    collisions: engine.getCollisions(),
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Interpolates a baked physics timeline at any arbitrary timestamp `timeSec` (supports scrubbing & slow motion).
 */
export function sampleBakedWorldPhysics(
  baked: BakedWorldPhysicsTimeline,
  timeSec: number
): Record<string, WorldPhysicsBodyState> {
  if (baked.snapshots.length === 0) return {};
  const t = clamp(timeSec, 0, baked.durationSec);
  const fIdx = (t / Math.max(0.001, baked.durationSec)) * (baked.snapshots.length - 1);
  const i0 = Math.floor(fIdx);
  const i1 = Math.min(baked.snapshots.length - 1, i0 + 1);
  const alpha = fIdx - i0;

  const snap0 = baked.snapshots[i0]!;
  const snap1 = baked.snapshots[i1]!;
  const out: Record<string, WorldPhysicsBodyState> = {};

  for (const id of Object.keys(snap0.bodies)) {
    const a = snap0.bodies[id]!;
    const b = snap1.bodies[id] ?? a;
    out[id] = {
      id,
      position: [
        lerp(a.position[0], b.position[0], alpha),
        lerp(a.position[1], b.position[1], alpha),
        lerp(a.position[2], b.position[2], alpha),
      ],
      rotation: [
        lerp(a.rotation[0], b.rotation[0], alpha),
        lerp(a.rotation[1], b.rotation[1], alpha),
        lerp(a.rotation[2], b.rotation[2], alpha),
      ],
      velocity: [
        lerp(a.velocity[0], b.velocity[0], alpha),
        lerp(a.velocity[1], b.velocity[1], alpha),
        lerp(a.velocity[2], b.velocity[2], alpha),
      ],
      angularVelocity: [
        lerp(a.angularVelocity[0], b.angularVelocity[0], alpha),
        lerp(a.angularVelocity[1], b.angularVelocity[1], alpha),
        lerp(a.angularVelocity[2], b.angularVelocity[2], alpha),
      ],
      isStatic: a.isStatic,
      sleeping: a.sleeping && b.sleeping,
      speed: lerp(a.speed, b.speed, alpha),
      lastImpactSpeed: Math.max(a.lastImpactSpeed, b.lastImpactSpeed),
    };
  }
  return out;
}

/**
 * Controlled Body Fall Solver (stylized physical actor fall without chaotic ragdoll artifacts).
 * Evaluates pelvis drop, horizontal slide with floor friction, torso pitch impact, and subtle concrete bounce.
 */
export interface ControlledBodyFallResult {
  pelvisY: number;
  slideDistance: number;
  torsoPitchRad: number;
  impactWeight: number; // 1 at ground impact moment, 0 otherwise
}

export function evaluateControlledBodyFall(params: {
  progress: number; // 0..1
  standingHipY: number;
  floorPelvisY?: number;
  initialHorizontalSpeed?: number;
  floorFriction?: number;
}): ControlledBodyFallResult {
  const u = clamp(params.progress, 0, 1);
  const floorPelvisY = params.floorPelvisY ?? 0.22;
  const v0 = params.initialHorizontalSpeed ?? 1.65;
  const mu = params.floorFriction ?? 0.72;

  // Phase 1 (0..0.52): accelerating drop under gravity
  // Phase 2 (0.52..0.72): damped concrete contact bounce
  // Phase 3 (0.72..1.0): settled resting contact
  let pelvisY = params.standingHipY;
  let impactWeight = 0;

  if (u < 0.52) {
    const k = u / 0.52;
    const drop = k * k;
    pelvisY = lerp(params.standingHipY, floorPelvisY, drop);
  } else if (u < 0.76) {
    const k = (u - 0.52) / 0.24;
    const bounce = Math.sin(k * Math.PI) * 0.075 * (1 - k * 0.5);
    pelvisY = floorPelvisY + bounce;
    impactWeight = Math.exp(-Math.pow((u - 0.54) / 0.06, 2));
  } else {
    pelvisY = floorPelvisY;
  }

  // Horizontal slide decelerated by concrete friction
  const slideT = Math.min(1, u / 0.85);
  const slideDistance = v0 * (slideT - 0.5 * mu * slideT * slideT) * 0.55;

  // Torso pitches back toward concrete with slight rebound
  const basePitch = -Math.PI * 0.44 * Math.min(1, Math.pow(u / 0.58, 1.45));
  const pitchRebound = u > 0.54 && u < 0.8 ? Math.sin(((u - 0.54) / 0.26) * Math.PI) * 0.14 : 0;

  return {
    pelvisY,
    slideDistance,
    torsoPitchRad: basePitch + pitchRebound,
    impactWeight,
  };
}
