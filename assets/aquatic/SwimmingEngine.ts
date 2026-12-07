import * as THREE from 'three';
import {
  type AquaticAnimationId,
  type AquaticBehaviorId,
  type AquaticCrossSpeciesId,
  type AquaticEnvironmentId,
  type AquaticSpeciesId,
  type SwimmingSequenceConfig,
  type SwimmingWaypoint,
} from './AquaticConfig';
import { findAquaticSpecies } from './AquaticCatalog';
import {
  evaluateAmphibiousTransition,
  findAquaticBehavior,
  type AmphibiousTransitionState,
} from './AquaticBehavior';

export interface WaterObstacle {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface WaterVolumeBounds {
  environment: AquaticEnvironmentId;
  surfaceY: number;
  floorY: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  currentVec: { x: number; y: number; z: number };
  obstacles: readonly WaterObstacle[];
}

export const WATER_VOLUME_PRESETS: Record<AquaticEnvironmentId, WaterVolumeBounds> = {
  acuario: {
    environment: 'acuario',
    surfaceY: 1.55,
    floorY: 0.0,
    minX: -2.2,
    maxX: 2.2,
    minZ: -1.45,
    maxZ: 1.45,
    currentVec: { x: 0.04, y: 0, z: 0.01 },
    obstacles: [
      { id: 'aq-rock-l', label: 'Roca de acuario', x: -1.15, y: 0.22, z: -0.55, radius: 0.34 },
      { id: 'aq-rock-r', label: 'Piedra decorativa', x: 1.1, y: 0.18, z: -0.42, radius: 0.28 },
    ],
  },
  rio_dulce: {
    environment: 'rio_dulce',
    surfaceY: 1.62,
    floorY: 0.0,
    minX: -2.8,
    maxX: 2.8,
    minZ: -2.2,
    maxZ: 2.2,
    currentVec: { x: 0.14, y: 0, z: 0.03 },
    obstacles: [
      { id: 'rio-boulder-1', label: 'Canto rodado', x: -1.05, y: 0.2, z: -0.78, radius: 0.36 },
      { id: 'rio-log', label: 'Tronco sumergido', x: 0.92, y: 0.22, z: -0.82, radius: 0.38 },
    ],
  },
  arrecife_coral: {
    environment: 'arrecife_coral',
    surfaceY: 1.72,
    floorY: 0.0,
    minX: -3.2,
    maxX: 3.2,
    minZ: -2.6,
    maxZ: 2.6,
    currentVec: { x: 0.07, y: 0, z: -0.04 },
    obstacles: [
      { id: 'coral-mound-1', label: 'Coral cerebro', x: -0.85, y: 0.3, z: -0.45, radius: 0.42 },
      { id: 'coral-mound-2', label: 'Arrecife ramificado', x: 0.95, y: 0.34, z: 0.35, radius: 0.44 },
      { id: 'coral-anemone', label: 'Anémona', x: -0.1, y: 0.24, z: -1.05, radius: 0.34 },
    ],
  },
  oceano_abierto: {
    environment: 'oceano_abierto',
    surfaceY: 1.68,
    floorY: 0.0,
    minX: -4.2,
    maxX: 4.2,
    minZ: -3.6,
    maxZ: 3.6,
    currentVec: { x: 0.11, y: 0, z: 0.05 },
    obstacles: [
      { id: 'ocean-seamount', label: 'Roca pelágica', x: -2.35, y: 0.32, z: -1.9, radius: 0.55 },
    ],
  },
  fondo_marino: {
    environment: 'fondo_marino',
    surfaceY: 1.92,
    floorY: 0.0,
    minX: -3.4,
    maxX: 3.4,
    minZ: -2.8,
    maxZ: 2.8,
    currentVec: { x: 0.06, y: 0, z: -0.02 },
    obstacles: [
      { id: 'seabed-rock-hero', label: 'Roca volcánica', x: 0.08, y: 0.26, z: -0.22, radius: 0.42 },
      { id: 'seabed-rock-2', label: 'Laja marina', x: -1.6, y: 0.24, z: 0.72, radius: 0.44 },
      { id: 'seabed-rock-3', label: 'Promontorio', x: 1.75, y: 0.28, z: -0.9, radius: 0.48 },
    ],
  },
};

export function getWaterVolumeBounds(env: AquaticEnvironmentId): WaterVolumeBounds {
  return WATER_VOLUME_PRESETS[env] ?? WATER_VOLUME_PRESETS.arrecife_coral;
}

export interface SwimmingStateSample {
  position: { x: number; y: number; z: number };
  velocity: { x: number; y: number; z: number };
  forward: { x: number; y: number; z: number };
  yawRad: number;
  pitchRad: number;
  rollRad: number;
  speed: number;
  progress: number;
  depthFromSurface: number;
  heightAboveFloor: number;
  zone: 'agua' | 'superficie' | 'aire' | 'fondo';
  isBreachingSurface: boolean;
  blowholeSprayIntensity: number;
  avoidedObstacle: boolean;
  amphibiousState?: AmphibiousTransitionState;
}

export interface EvaluateSwimmingOptions {
  animation?: AquaticAnimationId;
  behavior?: AquaticBehaviorId;
  /** Preview body half-height used to enforce bottom/surface clearance accurately */
  bodyRadiusY?: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function mapProgressWithRepeat(
  rawT: number,
  repeatMode: SwimmingSequenceConfig['repeatMode']
): number {
  if (!Number.isFinite(rawT) || rawT <= 0) return 0;
  if (repeatMode === 'once') {
    return clamp(rawT, 0, 0.9999);
  }
  if (repeatMode === 'pingpong') {
    const cycle = rawT % 2;
    return cycle <= 1 ? cycle : 2 - cycle;
  }
  return rawT % 1;
}

function buildCurveFromWaypoints(
  waypoints: readonly SwimmingWaypoint[],
  closed: boolean
): THREE.CatmullRomCurve3 {
  const pts =
    waypoints.length >= 2
      ? waypoints.map((w) => new THREE.Vector3(w.x, w.y, w.z))
      : [new THREE.Vector3(-1.2, 0.8, 0.3), new THREE.Vector3(1.2, 0.8, -0.3)];
  return new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', 0.45);
}

/**
 * Generates deterministic 3D preview points for the optional underwater trajectory line.
 */
export function sampleSwimmingTrajectoryPoints(
  sequence: SwimmingSequenceConfig,
  sampleCount = 48
): THREE.Vector3[] {
  const bounds = getWaterVolumeBounds(sequence.environment);
  const closed = sequence.repeatMode === 'loop' && sequence.waypoints.length >= 3;
  const curve = buildCurveFromWaypoints(sequence.waypoints, closed);
  const canBreach =
    sequence.subjectSource === 'aquatic'
      ? findAquaticSpecies(sequence.subjectSpecies as AquaticSpeciesId).canBreachSurface
      : sequence.subjectSpecies === 'pato' || sequence.subjectSpecies === 'tortuga_acuatica';
  const isDuck = sequence.subjectSource === 'cross' && sequence.subjectSpecies === 'pato';

  const count = Math.max(8, sampleCount);
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const pt = curve.getPoint(closed ? u % 1 : u);
    pt.x = clamp(pt.x, bounds.minX + 0.25, bounds.maxX - 0.25);
    pt.z = clamp(pt.z, bounds.minZ + 0.25, bounds.maxZ - 0.25);
    if (isDuck) {
      pt.y = bounds.surfaceY - 0.03;
    } else {
      const maxY = canBreach ? bounds.surfaceY + 0.42 : bounds.surfaceY - 0.16;
      pt.y = clamp(pt.y + sequence.depthOffset, bounds.floorY + 0.18, maxY);
    }
    out.push(pt);
  }
  return out;
}

/**
 * Enforces strict aquatic water-volume boundaries:
 * - Fish, sharks, rays, octopus, jellyfish, and axolotls stay cleanly submerged below `surfaceY`.
 * - Marine mammals (dolphin, orca, blue whale) may breach `surfaceY` during breathing/jumping.
 * - Ducks float at `surfaceY` while turtles/crocodiles stay in valid water/surface bounds.
 */
export function enforceWaterVolumeConstraints(
  pos: THREE.Vector3,
  bounds: WaterVolumeBounds,
  opts: {
    subjectSource: 'aquatic' | 'cross';
    subjectSpecies: AquaticSpeciesId | AquaticCrossSpeciesId;
    animation: AquaticAnimationId;
    bodyRadiusY: number;
    allowRockPerch?: boolean;
  }
): {
  zone: 'agua' | 'superficie' | 'aire' | 'fondo';
  isBreachingSurface: boolean;
  avoidedObstacle: boolean;
} {
  const marginX = 0.22;
  const marginZ = 0.22;
  pos.x = clamp(pos.x, bounds.minX + marginX, bounds.maxX - marginX);
  pos.z = clamp(pos.z, bounds.minZ + marginZ, bounds.maxZ - marginZ);

  const isCross = opts.subjectSource === 'cross';
  const isDuck = isCross && opts.subjectSpecies === 'pato';
  const sp = !isCross ? findAquaticSpecies(opts.subjectSpecies as AquaticSpeciesId) : null;
  const canBreach =
    Boolean(sp?.canBreachSurface) &&
    (opts.animation === 'respirar_superficie' || opts.animation === 'saltar_agua');

  const minY = bounds.floorY + Math.max(0.1, opts.bodyRadiusY * 0.92);
  let maxY = bounds.surfaceY - Math.max(0.12, opts.bodyRadiusY * 0.85);

  if (isDuck) {
    pos.y = bounds.surfaceY - 0.03;
    return { zone: 'superficie', isBreachingSurface: false, avoidedObstacle: false };
  }

  if (canBreach) {
    maxY =
      opts.animation === 'saltar_agua'
        ? bounds.surfaceY + 0.68
        : bounds.surfaceY + 0.22;
  } else if (isCross && (opts.subjectSpecies === 'cocodrilo' || opts.subjectSpecies === 'tortuga_acuatica')) {
    maxY = bounds.surfaceY - 0.04;
  }

  pos.y = clamp(pos.y, minY, maxY);

  // Smooth obstacle clearance (except when octopus explicitly grips the hero rock)
  let avoidedObstacle = false;
  if (!opts.allowRockPerch) {
    for (const obs of bounds.obstacles) {
      const dx = pos.x - obs.x;
      const dy = pos.y - obs.y;
      const dz = pos.z - obs.z;
      const safeDist = obs.radius + Math.max(0.24, opts.bodyRadiusY * 1.15);
      const dist = Math.hypot(dx, dy, dz);
      if (dist < safeDist && dist > 1e-4) {
        const push = (safeDist - dist) / dist;
        pos.x = clamp(pos.x + dx * push * 0.85, bounds.minX + marginX, bounds.maxX - marginX);
        pos.z = clamp(pos.z + dz * push * 0.85, bounds.minZ + marginZ, bounds.maxZ - marginZ);
        pos.y = clamp(pos.y + Math.max(0, dy) * push + 0.06, minY, maxY);
        avoidedObstacle = true;
      }
    }
  }

  const isBreachingSurface = pos.y > bounds.surfaceY - 0.04;
  let zone: 'agua' | 'superficie' | 'aire' | 'fondo' = 'agua';
  if (pos.y > bounds.surfaceY + 0.14) {
    zone = 'aire';
  } else if (pos.y >= bounds.surfaceY - 0.14) {
    zone = 'superficie';
  } else if (pos.y <= minY + 0.12) {
    zone = 'fondo';
  }

  return { zone, isBreachingSurface, avoidedObstacle };
}

/**
 * Pure, deterministic 3D aquatic locomotion evaluator at any `timeSec`.
 * Guarantees framerate independence and reproducible rendering for ANIMA 3D Studio.
 */
export function evaluateSwimmingStateAtTime(
  sequence: SwimmingSequenceConfig,
  timeSec: number,
  options?: EvaluateSwimmingOptions
): SwimmingStateSample {
  const bounds = getWaterVolumeBounds(sequence.environment);
  const isCross = sequence.subjectSource === 'cross';
  const sp = !isCross ? findAquaticSpecies(sequence.subjectSpecies as AquaticSpeciesId) : null;
  const animation: AquaticAnimationId =
    options?.animation ?? (sp ? sp.defaultAnimation : 'nadar_lento');
  const behaviorId: AquaticBehaviorId =
    options?.behavior ?? (sp ? sp.defaultBehavior : 'explorando');
  const behavior = findAquaticBehavior(behaviorId);
  const bodyRadiusY = options?.bodyRadiusY ?? (sp ? sp.previewScale * 0.16 : 0.18);

  const safeTime = Number.isFinite(timeSec) ? Math.max(0, timeSec) : 0;
  const speedAnimMult =
    animation === 'nadar_rapido' || animation === 'huir'
      ? 1.55
      : animation === 'frenar' || animation === 'reposo' || animation === 'mantener_posicion'
        ? 0.15
        : animation === 'descansar_fondo' || animation === 'agarrarse_roca' || animation === 'esconderse'
          ? 0.05
          : animation === 'caminar_fondo_pulpo'
            ? 0.48
            : animation === 'pulsacion_medusa' || animation === 'deriva_corriente'
              ? 0.55
              : 1.0;

  const effectiveSpeed = Math.max(
    0.05,
    sequence.baseSpeed * behavior.speedMultiplier * speedAnimMult
  );
  const duration = Math.max(3, sequence.durationSec);
  const rawProgress = (safeTime / duration) * Math.max(0.3, effectiveSpeed / Math.max(0.25, sequence.baseSpeed));
  const progress = mapProgressWithRepeat(rawProgress, sequence.repeatMode);

  const pos = new THREE.Vector3();
  const prevPos = new THREE.Vector3();
  const nextPos = new THREE.Vector3();
  const dtSample = 0.04;

  const isOctopusRockGrip =
    !isCross && sp?.id === 'pulpo' && (animation === 'agarrarse_roca' || animation === 'esconderse');
  const isBottomRest =
    animation === 'descansar_fondo' || (!isCross && sp?.id === 'pulpo' && animation === 'caminar_fondo_pulpo');
  const isJellyfish = !isCross && sp?.id === 'medusa';
  const isCetacean = Boolean(sp?.canBreachSurface);
  const isDuck = isCross && sequence.subjectSpecies === 'pato';

  if (isOctopusRockGrip) {
    // Anchor octopus smoothly atop the hero rock obstacle of the current environment
    const heroRock = bounds.obstacles[0] ?? { x: 0, y: 0.24, z: 0, radius: 0.36 };
    pos.set(
      heroRock.x + Math.sin(safeTime * 0.4) * 0.03,
      heroRock.y + heroRock.radius * 0.85,
      heroRock.z + Math.cos(safeTime * 0.35) * 0.03
    );
    prevPos.copy(pos).add(new THREE.Vector3(0, 0, -0.02));
    nextPos.copy(pos).add(new THREE.Vector3(0, 0, 0.02));
  } else if (sequence.followTrajectory && sequence.waypoints.length >= 2) {
    const closed = sequence.repeatMode === 'loop' && sequence.waypoints.length >= 3;
    const curve = buildCurveFromWaypoints(sequence.waypoints, closed);

    const sampleAt = (tSec: number, out: THREE.Vector3) => {
      const rP = (Math.max(0, tSec) / duration) * Math.max(0.3, effectiveSpeed / Math.max(0.25, sequence.baseSpeed));
      const p = mapProgressWithRepeat(rP, sequence.repeatMode);
      const pt = curve.getPoint(closed ? p % 1 : p);
      out.copy(pt);
      out.y += sequence.depthOffset + behavior.depthBias * 0.35;

      // Vertical depth accents per animation
      if (animation === 'ascender') {
        out.y += 0.26 + Math.sin(tSec * 1.1) * 0.14;
      } else if (animation === 'descender' || animation === 'sumergirse') {
        out.y -= 0.24 + Math.abs(Math.sin(tSec * 0.7)) * 0.16;
      } else if (isBottomRest) {
        out.y = bounds.floorY + Math.max(0.14, bodyRadiusY * 1.05);
      } else if (isCetacean && animation === 'respirar_superficie') {
        // Periodic smooth rise to the water surface to breathe via blowhole, then glide back down
        const cycle = (tSec % 5.6) / 5.6;
        const surfaceArc = Math.pow(Math.max(0, Math.sin(cycle * Math.PI)), 1.6);
        out.y = THREE.MathUtils.lerp(bounds.surfaceY - 0.78, bounds.surfaceY + 0.14, surfaceArc);
      } else if (isCetacean && animation === 'saltar_agua') {
        // Energetic dolphin/orca parabolic leap cleanly breaching above water surface
        const cycle = (tSec % 4.4) / 4.4;
        const leap = Math.sin(cycle * Math.PI);
        out.y = THREE.MathUtils.lerp(bounds.surfaceY - 0.82, bounds.surfaceY + 0.62, leap * leap);
      } else if (isJellyfish) {
        // Rhythmic bell contraction upward pulse + soft downward drift
        out.y += Math.sin(tSec * 2.2) * 0.14 + Math.cos(tSec * 0.85) * 0.08;
        out.x += Math.sin(tSec * 0.55) * 0.09;
      } else if (isDuck) {
        out.y = bounds.surfaceY - 0.03 + Math.sin(tSec * 2.4) * 0.014;
      }
    };

    sampleAt(safeTime, pos);
    sampleAt(Math.max(0, safeTime - dtSample), prevPos);
    sampleAt(safeTime + dtSample, nextPos);
  } else {
    // In-place showcase hover/swim centered cleanly in the water volume (for anatomy inspection)
    const midY = isDuck
      ? bounds.surfaceY - 0.03
      : isBottomRest
        ? bounds.floorY + Math.max(0.14, bodyRadiusY * 1.05)
        : (bounds.floorY + bounds.surfaceY) * 0.5 + sequence.depthOffset;
    const hoverX = Math.sin(safeTime * 0.65) * 0.08;
    const hoverY =
      isCetacean && animation === 'respirar_superficie'
        ? bounds.surfaceY - 0.18 + Math.max(0, Math.sin(safeTime * 1.25)) * 0.34
        : isCetacean && animation === 'saltar_agua'
          ? bounds.surfaceY - 0.35 + Math.pow(Math.max(0, Math.sin(safeTime * 1.5)), 2) * 0.96
          : midY + Math.sin(safeTime * (isJellyfish ? 2.1 : 1.3)) * (isJellyfish ? 0.14 : 0.045);
    const hoverZ = Math.cos(safeTime * 0.5) * 0.05;
    pos.set(hoverX, hoverY, hoverZ);
    prevPos.set(hoverX, hoverY, hoverZ - 0.04);
    nextPos.set(hoverX, hoverY, hoverZ + 0.04);
  }

  // Enforce strict water volume / surface / seabed / obstacle bounds
  const constraint = enforceWaterVolumeConstraints(pos, bounds, {
    subjectSource: sequence.subjectSource,
    subjectSpecies: sequence.subjectSpecies,
    animation,
    bodyRadiusY,
    allowRockPerch: isOctopusRockGrip,
  });
  enforceWaterVolumeConstraints(prevPos, bounds, {
    subjectSource: sequence.subjectSource,
    subjectSpecies: sequence.subjectSpecies,
    animation,
    bodyRadiusY,
    allowRockPerch: isOctopusRockGrip,
  });
  enforceWaterVolumeConstraints(nextPos, bounds, {
    subjectSource: sequence.subjectSource,
    subjectSpecies: sequence.subjectSpecies,
    animation,
    bodyRadiusY,
    allowRockPerch: isOctopusRockGrip,
  });

  // Compute smooth forward vector, velocity, yaw, pitch, and turning bank roll
  const velocity = new THREE.Vector3().subVectors(nextPos, prevPos).divideScalar(dtSample * 2);
  const instSpeed = velocity.length();

  const forward = new THREE.Vector3();
  if (instSpeed > 0.015 && sequence.followTrajectory && !isOctopusRockGrip) {
    forward.copy(velocity).normalize();
  } else {
    // Default gentle facing angle (+X/+Z 3/4 showcase angle)
    const turnOffset = animation === 'girar' ? safeTime * 0.9 : 0;
    forward.set(Math.sin(0.55 + turnOffset), 0, Math.cos(0.55 + turnOffset)).normalize();
  }

  let yawRad = Math.atan2(forward.x, forward.z);
  let pitchRad = 0;

  if (sequence.orientationMode === 'nivelado' || isDuck || isJellyfish || (!isCross && sp?.id === 'caballito_mar')) {
    pitchRad = sequence.bodyPitchBias * 0.4;
    if (isJellyfish) {
      // Gentle tilt along horizontal drift
      pitchRad = clamp(velocity.z * 0.22, -0.25, 0.25);
    }
  } else {
    const horizLen = Math.max(0.001, Math.hypot(forward.x, forward.z));
    const rawPitch = -Math.atan2(forward.y, horizLen);
    pitchRad = clamp(rawPitch + sequence.bodyPitchBias, -0.68, 0.68);
  }

  if (animation === 'girar' && !sequence.followTrajectory) {
    yawRad = safeTime * 0.9;
  }

  // Natural banking roll computed from curvature (cross product of prev->pos and pos->next)
  const v1 = new THREE.Vector3().subVectors(pos, prevPos);
  const v2 = new THREE.Vector3().subVectors(nextPos, pos);
  const crossY = v1.z * v2.x - v1.x * v2.z;
  const turnCurvature = instSpeed > 0.05 ? clamp(crossY * 260, -0.42, 0.42) : 0;
  const rollRad =
    isJellyfish || isDuck || (!isCross && sp?.id === 'caballito_mar')
      ? clamp(-velocity.x * 0.16, -0.22, 0.22)
      : turnCurvature + (animation === 'girar' ? 0.26 : 0);

  // Cetacean blowhole mist spray activates cleanly right when breaching near surfaceY
  let blowholeSprayIntensity = 0;
  if (isCetacean && pos.y >= bounds.surfaceY - 0.12) {
    const apex = clamp((pos.y - (bounds.surfaceY - 0.12)) / 0.24, 0, 1);
    const breathPulse = 0.55 + 0.45 * Math.sin(safeTime * 7.5);
    blowholeSprayIntensity = clamp(apex * breathPulse, 0, 1);
  }

  const amphibiousState = isCross
    ? evaluateAmphibiousTransition(
        sequence.subjectSpecies as AquaticCrossSpeciesId,
        pos.y,
        bounds.surfaceY,
        bounds.floorY
      )
    : undefined;

  return {
    position: { x: pos.x, y: pos.y, z: pos.z },
    velocity: { x: velocity.x, y: velocity.y, z: velocity.z },
    forward: { x: forward.x, y: forward.y, z: forward.z },
    yawRad,
    pitchRad,
    rollRad,
    speed: Number(instSpeed.toFixed(3)),
    progress,
    depthFromSurface: Number((bounds.surfaceY - pos.y).toFixed(3)),
    heightAboveFloor: Number((pos.y - bounds.floorY).toFixed(3)),
    zone: constraint.zone,
    isBreachingSurface: constraint.isBreachingSurface,
    blowholeSprayIntensity,
    avoidedObstacle: constraint.avoidedObstacle,
    amphibiousState,
  };
}
