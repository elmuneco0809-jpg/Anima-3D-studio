import * as THREE from 'three';
import { isBirdSpeciesId } from '../BirdCatalog';
import type { BirdAgeStage, BirdPerchSurface, BirdSpeciesId } from '../BirdConfig';
import type { BirdWingJointAngles, EvaluatedBirdPose } from '../BirdAnimations';
import {
  getFlightEnvironmentData,
  resolvePointObstacleAvoidance,
  validateLandingPoint,
  type FlightEnvironmentData,
  type LandingValidationResult,
} from './BirdFlightCollisions';
import {
  BIRD_FLIGHT_CONFIG_FORMAT,
  BIRD_FLIGHT_CONFIG_VERSION,
  clampFlightNum,
  cloneBirdFlightConfig,
  cloneVec3,
  generateFlightConfigId,
  sanitizeVec3,
  type BirdFlightAutonomousMode,
  type BirdFlightConfig,
  type BirdFlightEnvironmentId,
  type BirdFlightKeyframe,
  type BirdFlightLocomotionMode,
  type BirdFlightState,
  type BirdFlightSurfaceType,
  type BirdFlightTransitionRecord,
  type BirdFlightWaypoint,
  type Vec3Tuple,
} from './BirdFlightConfig';
import {
  getEffectiveFlightLimits,
  getFlightProfileForSpecies,
  getFlightProfileIdForSpecies,
  type EffectiveFlightLimits,
} from './BirdFlightProfiles';

export interface EvaluatedFlightSample {
  timeSec: number;
  normalizedProgress: number;
  position: Vec3Tuple;
  velocity: Vec3Tuple;
  speedMps: number;
  verticalSpeedMps: number;
  altitudeM: number;
  yawRad: number;
  pitchRad: number;
  bankRad: number;
  turnRateRadPerSec: number;
  state: BirdFlightState;
  prevState: BirdFlightState;
  stateBlend: number; // 0..1 smooth transition weight
  locomotion: BirdFlightLocomotionMode;
  flapPhase: number;
  flapRateHz: number;
  flapAmplitude: number;
  /** 0 = active flapping, 1 = full outstretched soar/glide */
  glideWeight: number;
  /** 0 = grounded/perched, 1 = fully airborne */
  airborneWeight: number;
  /** 0 = legs tucked in flight, 1 = legs extended for takeoff/landing/perching */
  legExtension: number;
  /** 0 = normal tail, 1 = flared braking tail */
  tailBrake: number;
  /** 0 = normal head, 1 = hover-locked target look */
  hoverWeight: number;
  activeSurface: BirdFlightSurfaceType;
  landingValidation: LandingValidationResult;
  avoidedObstacleCount: number;
  /** Preview curve points (for optional trajectory overlay line) */
  effectiveDurationSec: number;
}

export interface CompiledFlightTrajectory {
  resolvedPoints: Vec3Tuple[];
  segmentTimes: number[];
  totalFlightSec: number;
  prepSec: number;
  launchSec: number;
  recoverySec: number;
  totalDurationSec: number;
  landingValidation: LandingValidationResult;
  avoidedObstacleCount: number;
  isLoopingAirborne: boolean;
  limits: EffectiveFlightLimits;
  samplePolyline: Vec3Tuple[];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function wrapAngleRad(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function lerpAngleRad(a: number, b: number, t: number): number {
  return a + wrapAngleRad(b - a) * t;
}

/**
 * Evaluates a smooth Catmull-Rom 3D spline at parameter u in [0, N-1]
 * without allocating THREE.CatmullRomCurve3 every frame.
 */
function sampleCatmullRom(points: readonly Vec3Tuple[], u: number, closed: boolean): Vec3Tuple {
  const n = points.length;
  if (n === 0) return [0, 0, 0];
  if (n === 1) return cloneVec3(points[0]);

  const segCount = closed ? n : n - 1;
  const clampedU = closed
    ? ((u % segCount) + segCount) % segCount
    : Math.max(0, Math.min(segCount - 1e-6, u));
  const i = Math.floor(clampedU);
  const t = clampedU - i;

  const getPt = (idx: number): Vec3Tuple => {
    if (closed) return points[((idx % n) + n) % n];
    return points[Math.max(0, Math.min(n - 1, idx))];
  };

  const p0 = getPt(i - 1);
  const p1 = getPt(i);
  const p2 = getPt(i + 1);
  const p3 = getPt(i + 2);

  const t2 = t * t;
  const t3 = t2 * t;

  const evalAxis = (axis: 0 | 1 | 2): number => {
    const a0 = p0[axis];
    const a1 = p1[axis];
    const a2 = p2[axis];
    const a3 = p3[axis];
    return (
      0.5 *
      (2 * a1 +
        (-a0 + a2) * t +
        (2 * a0 - 5 * a1 + 4 * a2 - a3) * t2 +
        (-a0 + 3 * a1 - 3 * a2 + a3) * t3)
    );
  };

  return [evalAxis(0), evalAxis(1), evalAxis(2)];
}

/**
 * Compiles a BirdFlightConfig against species/age limits & environment obstacles.
 * Deterministic and lightweight; returns obstacle-safe spline points and polyline for UI/3D visualization.
 */
export function compileFlightTrajectory(
  config: BirdFlightConfig,
  envOverride?: FlightEnvironmentData
): CompiledFlightTrajectory {
  const env = envOverride ?? getFlightEnvironmentData(config.environment);
  const limits = getEffectiveFlightLimits(config.species, config.ageStage);
  const profile = limits.profile;

  const rawWps =
    config.waypoints.length >= 2
      ? config.waypoints
      : [
          {
            id: 'wp-start',
            label: 'Inicio',
            position: cloneVec3(config.takeoffPoint),
            segmentSpeed: limits.cruiseSpeed,
            locomotion: 'auto' as BirdFlightLocomotionMode,
            holdSec: 0,
            surface: config.takeoffSurface,
          },
          {
            id: 'wp-end',
            label: 'Destino',
            position: cloneVec3(config.landingPoint),
            segmentSpeed: limits.cruiseSpeed,
            locomotion: 'auto' as BirdFlightLocomotionMode,
            holdSec: 0,
            surface: config.landingSurface,
          },
        ];

  const isLoopingAirborne =
    config.loop &&
    rawWps.length >= 3 &&
    rawWps[0].position[1] > env.groundY + 0.6 &&
    rawWps[rawWps.length - 1].position[1] > env.groundY + 0.6 &&
    rawWps[0].surface === undefined &&
    rawWps[rawWps.length - 1].surface === undefined;

  let avoidedObstacleCount = 0;
  const maxAllowedY = env.groundY + limits.maxAltitude;

  // Resolve control points respecting altitude limits + obstacle avoidance
  const resolvedPoints: Vec3Tuple[] = rawWps.map((wp, idx) => {
    const isFirst = idx === 0;
    const isLast = idx === rawWps.length - 1;
    const hasSurfaceAnchor = Boolean(wp.surface) && (isFirst || isLast) && !isLoopingAirborne;
    const rawY = wp.position[1] + (hasSurfaceAnchor ? 0 : config.altitudeOffset);
    const clampedY = Math.max(env.groundY, Math.min(maxAllowedY, rawY));
    const candidate: Vec3Tuple = [wp.position[0], clampedY, wp.position[2]];

    if (hasSurfaceAnchor) {
      return candidate;
    }
    const res = resolvePointObstacleAvoidance(candidate, env, 0.45);
    if (res.avoidedObstacleId) avoidedObstacleCount++;
    return res.position;
  });

  // Enforce max single-flight range for short-hop flyers (e.g. pollito, gallina)
  if (!isLoopingAirborne && Number.isFinite(limits.maxFlightRange) && resolvedPoints.length >= 2) {
    const origin = resolvedPoints[0];
    for (let i = 1; i < resolvedPoints.length; i++) {
      const dx = resolvedPoints[i][0] - origin[0];
      const dz = resolvedPoints[i][2] - origin[2];
      const horiz = Math.hypot(dx, dz);
      if (horiz > limits.maxFlightRange) {
        const s = limits.maxFlightRange / horiz;
        resolvedPoints[i] = [
          origin[0] + dx * s,
          Math.min(maxAllowedY, resolvedPoints[i][1]),
          origin[2] + dz * s,
        ];
      }
    }
  }

  // Validate final landing point against solid obstacles
  const lastIdx = resolvedPoints.length - 1;
  const landingValidation: LandingValidationResult = isLoopingAirborne
    ? { valid: true, resolvedPoint: cloneVec3(resolvedPoints[lastIdx]), usedFallback: false }
    : validateLandingPoint(resolvedPoints[lastIdx], config.landingSurface, env, 0.28);

  if (!isLoopingAirborne && !landingValidation.valid) {
    resolvedPoints[lastIdx] = cloneVec3(landingValidation.resolvedPoint);
    avoidedObstacleCount++;
  }

  // Compute segment durations from segment speed + speedMultiplier + holdSec
  const segCount = isLoopingAirborne ? resolvedPoints.length : resolvedPoints.length - 1;
  const segmentTimes: number[] = [0];
  let accFlight = 0;

  for (let i = 0; i < segCount; i++) {
    const a = resolvedPoints[i];
    const b = resolvedPoints[(i + 1) % resolvedPoints.length];
    const wpNext = rawWps[(i + 1) % rawWps.length];
    const dist = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const targetSpeed = Math.max(
      0.35,
      Math.min(limits.maxSpeed, (wpNext.segmentSpeed || limits.cruiseSpeed) * config.speedMultiplier)
    );
    const travelSec = Math.max(0.45, dist / targetSpeed);
    const holdSec = Math.max(0, wpNext.holdSec || 0);
    accFlight += travelSec + holdSec;
    segmentTimes.push(accFlight);
  }

  const prepSec = isLoopingAirborne ? 0 : profile.takeoffPrepSec;
  const launchSec = isLoopingAirborne ? 0 : profile.takeoffLaunchSec;
  const recoverySec = isLoopingAirborne ? 0 : profile.recoverySec + 0.55;
  const totalFlightSec = Math.max(0.8, accFlight);
  const totalDurationSec = prepSec + totalFlightSec + recoverySec;

  // Build smooth polyline samples for 3D visualization (with midpoint obstacle resolution)
  const sampleCount = Math.min(72, Math.max(24, segCount * 14));
  const samplePolyline: Vec3Tuple[] = [];
  for (let k = 0; k <= sampleCount; k++) {
    const u = (k / sampleCount) * segCount;
    const rawPt = sampleCatmullRom(resolvedPoints, u, isLoopingAirborne);
    const isEndpoint = !isLoopingAirborne && (k === 0 || k === sampleCount);
    if (isEndpoint) {
      samplePolyline.push(rawPt);
    } else {
      const checked = resolvePointObstacleAvoidance(rawPt, env, 0.34);
      samplePolyline.push(checked.position);
    }
  }

  return {
    resolvedPoints,
    segmentTimes,
    totalFlightSec,
    prepSec,
    launchSec,
    recoverySec,
    totalDurationSec,
    landingValidation,
    avoidedObstacleCount,
    isLoopingAirborne,
    limits,
    samplePolyline,
  };
}

/**
 * Evaluates spline position + locomotion mode at flightTimeSec in [0, totalFlightSec].
 * Pure and time-independent (supports arbitrary seek/scrubbing for ANIMA 3D Studio!).
 */
function sampleTrajectoryFlightTime(
  config: BirdFlightConfig,
  compiled: CompiledFlightTrajectory,
  env: FlightEnvironmentData,
  flightTimeSec: number
): {
  position: Vec3Tuple;
  locomotion: BirdFlightLocomotionMode;
  isHoldingHover: boolean;
  segmentIndex: number;
} {
  const pts = compiled.resolvedPoints;
  const segCount = compiled.isLoopingAirborne ? pts.length : pts.length - 1;
  const tClamped = compiled.isLoopingAirborne
    ? ((flightTimeSec % compiled.totalFlightSec) + compiled.totalFlightSec) % compiled.totalFlightSec
    : Math.max(0, Math.min(compiled.totalFlightSec, flightTimeSec));

  let segIdx = 0;
  for (let i = 0; i < segCount; i++) {
    if (tClamped <= compiled.segmentTimes[i + 1] || i === segCount - 1) {
      segIdx = i;
      break;
    }
  }

  const segStart = compiled.segmentTimes[segIdx];
  const segEnd = compiled.segmentTimes[segIdx + 1];
  const wpNext = config.waypoints[(segIdx + 1) % config.waypoints.length];
  const holdSec = Math.max(0, wpNext?.holdSec || 0);
  const travelDur = Math.max(0.05, segEnd - segStart - holdSec);
  const localT = tClamped - segStart;

  let localFrac: number;
  let isHoldingHover = false;
  if (localT >= travelDur && holdSec > 0.01) {
    localFrac = 1.0;
    isHoldingHover = true;
  } else {
    const rawFrac = Math.max(0, Math.min(1, localT / travelDur));
    // Smooth ease-out into hover/landing, smooth ease-in out of takeoff
    if (!compiled.isLoopingAirborne && segIdx === 0 && rawFrac < 0.35) {
      localFrac = lerpNum(rawFrac * rawFrac * 1.4, rawFrac, smoothstep(0, 0.35, rawFrac));
    } else if (!compiled.isLoopingAirborne && segIdx === segCount - 1 && rawFrac > 0.55) {
      const k = (rawFrac - 0.55) / 0.45;
      const eased = 0.55 + 0.45 * (1 - (1 - k) * (1 - k) * 0.72 - (1 - k) * 0.28);
      localFrac = Math.min(1, eased);
    } else {
      localFrac = rawFrac;
    }
  }

  const u = segIdx + localFrac;
  const rawPos = sampleCatmullRom(pts, u, compiled.isLoopingAirborne);
  const isAtSurfaceEnd =
    !compiled.isLoopingAirborne && (tClamped < 0.08 || tClamped > compiled.totalFlightSec - 0.12);

  let pos: Vec3Tuple;
  if (isAtSurfaceEnd) {
    pos = rawPos;
  } else {
    pos = resolvePointObstacleAvoidance(rawPos, env, 0.32).position;
  }

  // Subtle natural hummingbird hover micro-drift while holding in front of a flower
  if (isHoldingHover && compiled.limits.profile.canHover) {
    pos = [
      pos[0] + Math.sin(flightTimeSec * 2.1) * 0.05,
      pos[1] + Math.sin(flightTimeSec * 3.4) * 0.035,
      pos[2] + Math.cos(flightTimeSec * 1.7) * 0.04,
    ];
  }

  return {
    position: pos,
    locomotion: wpNext?.locomotion ?? 'auto',
    isHoldingHover,
    segmentIndex: segIdx,
  };
}

/**
 * Time-independent deterministic flight evaluator (Requirement 11).
 * Given any BirdFlightConfig and timestamp `timeSec`, returns exact 3D position,
 * velocity, orientation, locomotion state, smooth transitions, and wing/tail/leg factors.
 */
export function evaluateBirdFlightAtTime(
  config: BirdFlightConfig,
  timeSec: number,
  envOverride?: FlightEnvironmentData,
  compiledOverride?: CompiledFlightTrajectory
): EvaluatedFlightSample {
  const env = envOverride ?? getFlightEnvironmentData(config.environment);
  const compiled = compiledOverride ?? compileFlightTrajectory(config, env);
  const profile = compiled.limits.profile;
  const totalDur = compiled.totalDurationSec;

  const t = config.loop
    ? ((timeSec % totalDur) + totalDur) % totalDur
    : Math.max(0, Math.min(totalDur, timeSec));

  const prepEnd = compiled.prepSec;
  const flightEnd = prepEnd + compiled.totalFlightSec;
  const recoveryEnd = flightEnd + profile.recoverySec;

  // Starting orientation toward waypoint 1
  const pStart = compiled.resolvedPoints[0] ?? [0, env.groundY, 0];
  const pNext = compiled.resolvedPoints[1] ?? [0, env.groundY, 1];
  const startYaw = Math.atan2(pNext[0] - pStart[0], pNext[2] - pStart[2]);

  const pEnd = compiled.resolvedPoints[compiled.resolvedPoints.length - 1] ?? pStart;
  const pPrev = compiled.resolvedPoints[Math.max(0, compiled.resolvedPoints.length - 2)] ?? pStart;
  const endYaw = Math.atan2(pEnd[0] - pPrev[0], pEnd[2] - pPrev[2]);

  const baseFreqHz = compiled.limits.flapFreqHz * config.flapFrequencyScale;
  const baseAmp = profile.flapAmplitude * config.flapAmplitudeScale;

  // ── PHASE A: REPOSO & PREPARACIÓN PARA DESPEGUE ──────────────────────────
  if (!compiled.isLoopingAirborne && t < prepEnd) {
    const prepFrac = prepEnd > 0 ? t / prepEnd : 1;
    const isPrep = prepFrac > 0.25;
    const state: BirdFlightState = isPrep ? 'preparacion_despegue' : 'reposo';
    return {
      timeSec: t,
      normalizedProgress: t / Math.max(0.01, totalDur),
      position: cloneVec3(pStart),
      velocity: [0, 0, 0],
      speedMps: 0,
      verticalSpeedMps: 0,
      altitudeM: Math.max(0, pStart[1] - env.groundY),
      yawRad: startYaw,
      pitchRad: 0,
      bankRad: 0,
      turnRateRadPerSec: 0,
      state,
      prevState: 'reposo',
      stateBlend: isPrep ? smoothstep(0.25, 0.7, prepFrac) : 1,
      locomotion: 'auto',
      flapPhase: 0,
      flapRateHz: baseFreqHz,
      flapAmplitude: baseAmp,
      glideWeight: 0,
      airborneWeight: 0,
      legExtension: 1,
      tailBrake: 0,
      hoverWeight: 0,
      activeSurface: config.takeoffSurface,
      landingValidation: compiled.landingValidation,
      avoidedObstacleCount: compiled.avoidedObstacleCount,
      effectiveDurationSec: totalDur,
    };
  }

  // ── PHASE C: RECUPERACIÓN DEL EQUILIBRIO & POSADO ────────────────────────
  if (!compiled.isLoopingAirborne && t >= flightEnd) {
    const postT = t - flightEnd;
    const recFrac = Math.min(1, postT / Math.max(0.05, profile.recoverySec));
    const isRecovering = t < recoveryEnd;
    const state: BirdFlightState = isRecovering ? 'recuperacion_equilibrio' : 'posado';
    const settleDecay = 1 - smoothstep(0, 1, recFrac);
    return {
      timeSec: t,
      normalizedProgress: t / Math.max(0.01, totalDur),
      position: cloneVec3(pEnd),
      velocity: [0, 0, 0],
      speedMps: 0,
      verticalSpeedMps: 0,
      altitudeM: Math.max(0, pEnd[1] - env.groundY),
      yawRad: endYaw,
      pitchRad: settleDecay * 0.14,
      bankRad: Math.sin(postT * 9.0) * settleDecay * 0.08,
      turnRateRadPerSec: 0,
      state,
      prevState: isRecovering ? 'aterrizaje' : 'recuperacion_equilibrio',
      stateBlend: smoothstep(0, 0.85, recFrac),
      locomotion: 'auto',
      flapPhase: postT * baseFreqHz * Math.PI * 2,
      flapRateHz: baseFreqHz * 0.6,
      flapAmplitude: baseAmp * settleDecay * 0.45,
      glideWeight: 0,
      airborneWeight: settleDecay * 0.12,
      legExtension: 1,
      tailBrake: settleDecay * 0.45,
      hoverWeight: 0,
      activeSurface: config.landingSurface,
      landingValidation: compiled.landingValidation,
      avoidedObstacleCount: compiled.avoidedObstacleCount,
      effectiveDurationSec: totalDur,
    };
  }

  // ── PHASE B: AIRBORNE TRAJECTORY (DESPEGUE -> VUELO -> ATERRIZAJE) ───────
  const fT = t - prepEnd;
  const eps = 0.05;
  const sNow = sampleTrajectoryFlightTime(config, compiled, env, fT);
  const sPrev = sampleTrajectoryFlightTime(config, compiled, env, fT - eps);
  const sNext = sampleTrajectoryFlightTime(config, compiled, env, fT + eps);

  const vx = (sNext.position[0] - sPrev.position[0]) / (2 * eps);
  const vy = (sNext.position[1] - sPrev.position[1]) / (2 * eps);
  const vz = (sNext.position[2] - sPrev.position[2]) / (2 * eps);

  const horizSpeed = Math.hypot(vx, vz);
  const speedMps = Math.hypot(vx, vy, vz);

  // Compute curvature / turn rate via finite difference of heading
  const vPrevX = sNow.position[0] - sPrev.position[0];
  const vPrevZ = sNow.position[2] - sPrev.position[2];
  const vNextX = sNext.position[0] - sNow.position[0];
  const vNextZ = sNext.position[2] - sNow.position[2];

  const yawPrev = Math.hypot(vPrevX, vPrevZ) > 1e-4 ? Math.atan2(vPrevX, vPrevZ) : startYaw;
  const yawNext = Math.hypot(vNextX, vNextZ) > 1e-4 ? Math.atan2(vNextX, vNextZ) : yawPrev;
  let yawRad = horizSpeed > 0.08 ? Math.atan2(vx, vz) : endYaw;

  // Special hummingbird lateral / backward flight orientation!
  if (profile.canFlyBackward && sNow.locomotion === 'reversa') {
    yawRad = wrapAngleRad(yawRad + Math.PI);
  } else if (profile.canFlyLateral && sNow.locomotion === 'lateral') {
    yawRad = wrapAngleRad(yawRad - Math.PI * 0.48);
  } else if (sNow.isHoldingHover && profile.canHover) {
    // Keep facing the flower / forward target steadily during hover
    yawRad = lerpAngleRad(yawPrev, endYaw, 0.35);
  }

  const rawTurnRate = wrapAngleRad(yawNext - yawPrev) / eps;
  const turnRateRadPerSec = Math.max(-3.6, Math.min(3.6, rawTurnRate));

  const distToEnd = Math.hypot(
    pEnd[0] - sNow.position[0],
    pEnd[1] - sNow.position[1],
    pEnd[2] - sNow.position[2]
  );
  const timeLeft = compiled.totalFlightSec - fT;

  // Determine active locomotion state smoothly across all 12 states
  let state: BirdFlightState = 'vuelo_activo';
  let prevState: BirdFlightState = 'vuelo_activo';
  let stateBlend = 1;
  let glideWeight = 0;
  let tailBrake = 0;
  let hoverWeight = 0;

  if (!compiled.isLoopingAirborne && fT < compiled.launchSec) {
    state = 'despegue';
    prevState = 'preparacion_despegue';
    stateBlend = smoothstep(0, compiled.launchSec, fT);
  } else if (!compiled.isLoopingAirborne && (timeLeft < 0.55 || distToEnd < 0.45)) {
    state = 'aterrizaje';
    prevState = 'aproximacion';
    stateBlend = smoothstep(0.55, 0.05, timeLeft);
    tailBrake = 0.92;
  } else if (
    !compiled.isLoopingAirborne &&
    (timeLeft < 1.35 || distToEnd < profile.approachDistance) &&
    fT > compiled.launchSec * 1.1
  ) {
    state = 'aproximacion';
    prevState = vy < -0.35 ? 'descenso' : 'vuelo_activo';
    stateBlend = smoothstep(profile.approachDistance, 0.45, distToEnd);
    tailBrake = 0.55 + stateBlend * 0.35;
  } else if (
    (sNow.isHoldingHover || sNow.locomotion === 'estacionario' || speedMps < 0.45) &&
    profile.canHover
  ) {
    state = 'vuelo_activo';
    prevState = 'vuelo_activo';
    hoverWeight = 1.0;
  } else if (vy > 0.55) {
    state = 'ascenso';
    prevState = 'vuelo_activo';
  } else if (vy < -0.55) {
    state = 'descenso';
    prevState = 'planeo';
    glideWeight = Math.min(0.95, profile.glidePreference * 1.25 + 0.25);
    tailBrake = 0.28;
  } else if (Math.abs(turnRateRadPerSec) > 0.52) {
    state = 'giro';
    prevState = profile.glidePreference > 0.45 ? 'planeo' : 'vuelo_activo';
    glideWeight = profile.glidePreference * 0.85;
  } else {
    // Decide smooth soaring glide vs active wingbeat by species profile & segment locomotion!
    if (sNow.locomotion === 'planeo' && !profile.canHover && !profile.isShortHopFlyer) {
      state = 'planeo';
      glideWeight = 1.0;
    } else if (sNow.locomotion === 'vuelo_activo' || sNow.locomotion === 'salto_asistido') {
      state = 'vuelo_activo';
      glideWeight = 0.0;
    } else if (profile.glidePreference > 0.4) {
      // Rhythmic soar cycle: deep wingbeats then long majestic glide!
      const soarWave = 0.5 + 0.5 * Math.sin(fT * 0.95 + 0.8);
      glideWeight = smoothstep(1 - profile.glidePreference, 1 - profile.glidePreference + 0.22, soarWave);
      state = glideWeight > 0.55 ? 'planeo' : 'vuelo_activo';
      prevState = glideWeight > 0.55 ? 'vuelo_activo' : 'planeo';
    } else {
      state = 'vuelo_activo';
      glideWeight = 0;
    }
  }

  // Smooth airborne & leg extension weights (legs tuck cleanly in cruise, extend cleanly on approach/landing!)
  const takeoffBlend = compiled.isLoopingAirborne
    ? 1
    : smoothstep(0, Math.max(0.25, compiled.launchSec * 0.9), fT);
  const landingBlend = compiled.isLoopingAirborne
    ? 1
    : smoothstep(0, 0.32, timeLeft);
  const airborneWeight = Math.min(takeoffBlend, landingBlend);

  const legExtendTakeoff = compiled.isLoopingAirborne
    ? 0
    : 1 - smoothstep(0.15, Math.max(0.5, compiled.launchSec * 1.35), fT);
  const legExtendLanding = compiled.isLoopingAirborne
    ? 0
    : smoothstep(profile.legExtendDistance, 0.18, distToEnd);
  const legExtension = Math.max(legExtendTakeoff, legExtendLanding);

  // Smooth banking angle proportional to turn rate & turn radius preference
  const radiusGain = Math.max(0.5, Math.min(1.6, 1.4 / Math.max(0.3, config.turnRadiusPreference)));
  const rawBank = -turnRateRadPerSec * 0.52 * radiusGain * (1 - hoverWeight * 0.75);
  const bankRad = Math.max(-profile.maxBankRad, Math.min(profile.maxBankRad, rawBank));

  // Body flight pitch: climb tilts nose up (-X), descent tilts nose down (+X), approach flares nose up!
  const climbAngle = Math.atan2(vy, Math.max(0.6, horizSpeed));
  const flarePitch = tailBrake * -0.46;
  const pitchRad = Math.max(
    -0.65,
    Math.min(0.65, -climbAngle * 0.72 + flarePitch)
  );

  // Flap frequency adapts to climb effort, takeoff burst, approach braking, and hovering!
  const effortMult =
    state === 'despegue'
      ? 1.28
      : state === 'ascenso'
        ? 1.18
        : state === 'aterrizaje' || state === 'aproximacion'
          ? 1.15
          : hoverWeight > 0.5
            ? 1.12
            : 1.0;

  const flapRateHz = baseFreqHz * effortMult;
  const flapPhase = fT * flapRateHz * Math.PI * 2;
  const flapAmplitude =
    baseAmp *
    (state === 'despegue' ? 1.15 : state === 'aterrizaje' ? 0.92 : 1.0) *
    (1 - glideWeight * 0.88);

  return {
    timeSec: t,
    normalizedProgress: t / Math.max(0.01, totalDur),
    position: sNow.position,
    velocity: [vx, vy, vz],
    speedMps,
    verticalSpeedMps: vy,
    altitudeM: Math.max(0, sNow.position[1] - env.groundY),
    yawRad,
    pitchRad,
    bankRad,
    turnRateRadPerSec,
    state,
    prevState,
    stateBlend,
    locomotion: sNow.locomotion,
    flapPhase,
    flapRateHz,
    flapAmplitude,
    glideWeight,
    airborneWeight,
    legExtension,
    tailBrake,
    hoverWeight,
    activeSurface:
      timeLeft < 0.75 && !compiled.isLoopingAirborne
        ? config.landingSurface
        : fT < compiled.launchSec && !compiled.isLoopingAirborne
          ? config.takeoffSurface
          : 'suelo',
    landingValidation: compiled.landingValidation,
    avoidedObstacleCount: compiled.avoidedObstacleCount,
    effectiveDurationSec: totalDur,
  };
}

// ── ADVANCED ARTICULATED FLIGHT POSE SYNTHESIZER ─────────────────────────────
function buildFlightWingAngles(
  sample: EvaluatedFlightSample,
  species: BirdSpeciesId,
  sideSign: 1 | -1,
  timeSec: number,
  simplifiedLod: boolean
): BirdWingJointAngles {
  const profile = getFlightProfileForSpecies(species);
  const air = sample.airborneWeight;

  // Grounded / Perched states: progressive clean wing folding!
  if (sample.state === 'reposo' || sample.state === 'posado') {
    return {
      openness: 0,
      shoulderYaw: -0.18,
      shoulderRoll: -0.06,
      shoulderPitch: 0.04,
      elbowBend: 1.15,
      wristBend: 1.05,
      primaryFan: 0,
    };
  }

  if (sample.state === 'preparacion_despegue') {
    const prep = sample.stateBlend;
    return {
      openness: prep * 0.62,
      shoulderYaw: -0.15 + prep * 0.32,
      shoulderRoll: -0.05 + prep * 0.68,
      shoulderPitch: -prep * 0.14,
      elbowBend: (1 - prep * 0.62) * 1.05,
      wristBend: (1 - prep * 0.62) * 0.95,
      primaryFan: prep * 0.65,
    };
  }

  if (sample.state === 'recuperacion_equilibrio') {
    const settle = 1 - sample.stateBlend;
    const balanceFlap = Math.sin(timeSec * 12 + sideSign * 0.4) * settle * 0.28;
    return {
      openness: settle * 0.52,
      shoulderYaw: -0.14 + settle * 0.20,
      shoulderRoll: -0.04 + settle * 0.42 + balanceFlap,
      shoulderPitch: 0.04,
      elbowBend: (1 - settle * 0.52) * 1.1,
      wristBend: (1 - settle * 0.52) * 1.0,
      primaryFan: settle * 0.55,
    };
  }

  // AIRBORNE WING KINEMATICS (Shoulder + Elbow + Wrist + Fanned Primaries)
  // Subtle natural left/right phase micro-variation + asymmetric turn adjustment!
  const organicVar = simplifiedLod
    ? 0
    : Math.sin(timeSec * 1.9 + sideSign * 1.1) * 0.045;
  const phase = sample.flapPhase + (simplifiedLod ? 0 : sideSign * 0.04);
  const stroke = Math.sin(phase); // +1 upstroke, -1 downstroke
  const downstrokeDrive = Math.max(0, -stroke);
  const upstrokeRecovery = Math.max(0, stroke);
  const wristLag = Math.sin(phase - 0.85);

  const glide = sample.glideWeight;
  const amp = sample.flapAmplitude;

  // Asymmetric banking adjustment: outside wing slightly higher/wider, inside wing subtly tucked
  const turnBias = sample.bankRad * sideSign * 0.24;

  // Hummingbird rapid horizontal figure-8 wingbeat!
  if (profile.canHover && sample.hoverWeight > 0.3) {
    const fig8 = Math.sin(phase);
    const fig8Sweep = Math.cos(phase);
    return {
      openness: 0.96,
      shoulderYaw: 0.18 + fig8Sweep * 0.52,
      shoulderRoll: 0.14 + fig8 * 0.42 * amp + turnBias,
      shoulderPitch: -0.22 + fig8Sweep * 0.28,
      elbowBend: 0.08 + Math.abs(fig8Sweep) * 0.12,
      wristBend: 0.06 + Math.max(0, fig8) * 0.14,
      primaryFan: 0.88,
    };
  }

  // Standard soaring / active flapping / braking approach kinematics
  const flapRoll =
    stroke * 0.72 * amp * (1 - glide * 0.92) +
    glide * (0.14 + organicVar) +
    turnBias;
  const flapYaw =
    Math.cos(phase) * 0.18 * (1 - glide * 0.88) +
    0.10 +
    sample.tailBrake * 0.22;
  const flapPitch =
    -0.08 + stroke * 0.16 * (1 - glide * 0.9) - sample.tailBrake * 0.26;

  // Real avian aerodynamics: elbow flexes slightly on upstroke recovery, straightens fully on downstroke & glide!
  const elbowFlex =
    0.05 + upstrokeRecovery * 0.34 * (1 - glide * 0.92) + (1 - air) * 0.35;
  const wristFlex =
    0.04 + Math.max(0, wristLag) * 0.36 * (1 - glide * 0.92) + (1 - air) * 0.30;

  // Primary flight feathers fan wide on downstroke, soaring glide, and braking landing!
  const primaryFan = Math.min(
    1.0,
    Math.max(
      0.22,
      0.55 + downstrokeDrive * 0.45 + glide * 0.42 + sample.tailBrake * 0.35
    )
  );

  // Strict anti-torso-clipping clamp: shoulderRoll never drops into torso while extended!
  const clampedRoll = Math.max(-0.56, Math.min(0.95, flapRoll));

  return {
    openness: Math.max(0.55, Math.min(1.0, 0.88 + glide * 0.12 - upstrokeRecovery * 0.08 * (1 - glide))),
    shoulderYaw: flapYaw,
    shoulderRoll: clampedRoll,
    shoulderPitch: flapPitch,
    elbowBend: Math.max(0.02, Math.min(0.75, elbowFlex)),
    wristBend: Math.max(0.02, Math.min(0.70, wristFlex)),
    primaryFan,
  };
}

/**
 * Converts an EvaluatedFlightSample into a complete EvaluatedBirdPose that directly
 * animates the existing BirdRigHandle joints (ZERO geometry rebuild!).
 * Automatically applies distance-based LOD simplification when `cameraDistance > 16m`.
 */
export function computeBirdFlightPose(
  sample: EvaluatedFlightSample,
  species: BirdSpeciesId,
  timeSec: number,
  cameraDistance = 5
): EvaluatedBirdPose {
  const profile = getFlightProfileForSpecies(species);
  const simplifiedLod = cameraDistance > 16;

  const wingL = buildFlightWingAngles(sample, species, 1, timeSec, simplifiedLod);
  const wingR = buildFlightWingAngles(sample, species, -1, timeSec, simplifiedLod);

  const air = sample.airborneWeight;
  const isPerchedSurface =
    sample.activeSurface === 'rama' || sample.activeSurface === 'percha';
  const prepCrouch = sample.state === 'preparacion_despegue' ? sample.stateBlend : 0;
  const recoveryBob =
    sample.state === 'recuperacion_equilibrio'
      ? Math.sin(sample.stateBlend * Math.PI) * 0.16
      : 0;

  // Body posture: leans forward horizontally into flight cruise, tilts upright when hovering or flaring to land!
  const cruiseTilt =
    profile.cruiseBodyPitchRad * air * (1 - sample.hoverWeight * 0.9) * (1 - sample.tailBrake * 0.65);
  const bodyPitch =
    cruiseTilt +
    sample.pitchRad * air +
    prepCrouch * 0.36 +
    recoveryBob;

  // Tail stabilizes, banks into turns, flares wide during braking/descent/landing!
  const tailPitch =
    -sample.tailBrake * 0.58 * profile.tailBrakeGain +
    (sample.state === 'descenso' ? -0.22 : 0) +
    (sample.state === 'ascenso' ? 0.18 : 0) +
    (air < 0.2 && isPerchedSurface ? -0.14 : 0);
  const tailYaw = Math.max(-0.42, Math.min(0.42, sample.bankRad * 0.45));
  const tailFanScale =
    1 +
    sample.tailBrake * 0.48 * profile.tailBrakeGain +
    sample.glideWeight * 0.24 +
    Math.abs(sample.bankRad) * 0.22;

  // Head & neck stabilize horizon while looking slightly into turns!
  const neckPitch = -bodyPitch * 0.42 + (sample.hoverWeight > 0.5 ? 0.12 : 0);
  const headPitch = -bodyPitch * 0.35;
  const headYaw = Math.max(-0.55, Math.min(0.55, sample.turnRateRadPerSec * 0.28));
  const headRoll = -sample.bankRad * 0.45; // avian vestibular horizon stabilization!

  // Legs: tucked neatly under torso during flight (tuck = 1 - legExtension), extended forward before landing!
  const tuck = air * (1 - sample.legExtension);
  const extendReach = air * sample.legExtension;
  const toeGrip =
    sample.state === 'reposo' || sample.state === 'posado' || sample.state === 'recuperacion_equilibrio'
      ? isPerchedSurface
        ? 0.95
        : 0.05
      : sample.state === 'aterrizaje'
        ? 0.65
        : tuck * 0.72;

  const legPose = {
    hipPitch: tuck * 0.95 - extendReach * 0.55,
    kneePitch: prepCrouch * 0.55 + tuck * 0.85,
    anklePitch: -prepCrouch * 0.45,
    footLiftY: tuck * 0.72 + extendReach * 0.12,
    footForwardZ: -tuck * 0.58 + extendReach * 0.55,
    toeGripCurl: toeGrip,
    hipRoll: 0,
  };

  // Automatic blink (skipped at far LOD distance)
  let eyeOpen = 1.0;
  if (!simplifiedLod) {
    const blinkLocal = ((timeSec + 0.4) % 4.1 + 4.1) % 4.1;
    if (blinkLocal > 3.92) {
      eyeOpen = Math.max(0.05, 1 - Math.sin(((blinkLocal - 3.92) / 0.18) * Math.PI));
    }
  }

  return {
    bodyOffsetY: -prepCrouch * 0.12 - recoveryBob * 0.06,
    bodyOffsetZ: 0,
    bodyPitch,
    bodyRoll: sample.bankRad * air,
    bodyYaw: 0, // World yaw is applied on root group transform!
    breathScale: 1 + (simplifiedLod ? 0 : Math.sin(timeSec * 3.1) * 0.02),
    plumagePuff: sample.state === 'recuperacion_equilibrio' ? 0.08 * (1 - sample.stateBlend) : 0,
    neckPitch,
    neckYaw: headYaw * 0.35,
    neckRoll: 0,
    neckLengthScale: 1 + (sample.state === 'despegue' ? 0.10 : 0) + (sample.state === 'aproximacion' ? -0.05 : 0),
    headPitch,
    headYaw: headYaw * 0.65,
    headRoll,
    upperBeakPitch: 0,
    lowerBeakPitch: sample.state === 'despegue' ? 0.12 * (1 - sample.stateBlend) : 0,
    eyeOpenL: eyeOpen,
    eyeOpenR: eyeOpen,
    earTuftPerk: sample.state === 'aproximacion' || sample.state === 'despegue' ? 0.4 : 0,
    tailPitch,
    tailYaw,
    tailFanScale,
    wingL,
    wingR,
    legL: { ...legPose },
    legR: { ...legPose },
    holdingFoodLeftFoot: false,
    isPerched: air < 0.1 && isPerchedSurface,
  };
}

// ── AUTONOMOUS FLIGHT CONTROLLER (7 BEHAVIORS) ───────────────────────────────
export interface AutonomousFlightRuntime {
  position: Vec3Tuple;
  velocity: Vec3Tuple;
  yawRad: number;
  bankRad: number;
  state: BirdFlightState;
  timeSec: number;
  orbitAngle: number;
  wanderTarget: Vec3Tuple;
  wanderTimer: number;
  homePerch: Vec3Tuple;
  homeSurface: BirdFlightSurfaceType;
  flapPhase: number;
  threatPos: Vec3Tuple | null;
}

export function createAutonomousFlightRuntime(config: BirdFlightConfig): AutonomousFlightRuntime {
  const start = cloneVec3(config.takeoffPoint);
  return {
    position: cloneVec3(start),
    velocity: [0, 0, 0],
    yawRad: 0,
    bankRad: 0,
    state: config.autonomousMode === 'posado' ? 'posado' : 'reposo',
    timeSec: 0,
    orbitAngle: 0,
    wanderTarget: cloneVec3(config.autonomousTarget),
    wanderTimer: 0,
    homePerch: cloneVec3(start),
    homeSurface: config.takeoffSurface,
    flapPhase: 0,
    threatPos: null,
  };
}

export function stepAutonomousFlight(
  rt: AutonomousFlightRuntime,
  config: BirdFlightConfig,
  dtRaw: number,
  envOverride?: FlightEnvironmentData
): EvaluatedFlightSample {
  const dt = Math.min(0.06, Math.max(0.001, dtRaw));
  rt.timeSec += dt;
  const env = envOverride ?? getFlightEnvironmentData(config.environment);
  const limits = getEffectiveFlightLimits(config.species, config.ageStage);
  const profile = limits.profile;
  const mode: BirdFlightAutonomousMode = config.autonomousMode;

  const baseFreqHz = limits.flapFreqHz * config.flapFrequencyScale;
  const baseAmp = profile.flapAmplitude * config.flapAmplitudeScale;

  // Mode: Permanecer posado
  if (mode === 'posado') {
    rt.position = cloneVec3(rt.homePerch);
    rt.velocity = [0, 0, 0];
    rt.state = 'posado';
    rt.bankRad = lerpNum(rt.bankRad, 0, dt * 6);
    return {
      timeSec: rt.timeSec,
      normalizedProgress: 0,
      position: cloneVec3(rt.position),
      velocity: [0, 0, 0],
      speedMps: 0,
      verticalSpeedMps: 0,
      altitudeM: Math.max(0, rt.position[1] - env.groundY),
      yawRad: rt.yawRad,
      pitchRad: 0,
      bankRad: rt.bankRad,
      turnRateRadPerSec: 0,
      state: 'posado',
      prevState: 'posado',
      stateBlend: 1,
      locomotion: 'auto',
      flapPhase: 0,
      flapRateHz: baseFreqHz,
      flapAmplitude: baseAmp,
      glideWeight: 0,
      airborneWeight: 0,
      legExtension: 1,
      tailBrake: 0,
      hoverWeight: 0,
      activeSurface: rt.homeSurface,
      landingValidation: { valid: true, resolvedPoint: cloneVec3(rt.homePerch), usedFallback: false },
      avoidedObstacleCount: 0,
      effectiveDurationSec: config.durationSec,
    };
  }

  // Mode: Recorrer trayectoria autonomously delegates cleanly to deterministic spline loop!
  if (mode === 'recorrer_trayectoria') {
    const loopCfg: BirdFlightConfig = { ...config, loop: true };
    const sample = evaluateBirdFlightAtTime(loopCfg, rt.timeSec, env);
    rt.position = cloneVec3(sample.position);
    rt.velocity = cloneVec3(sample.velocity);
    rt.yawRad = sample.yawRad;
    rt.bankRad = sample.bankRad;
    rt.state = sample.state;
    return sample;
  }

  // Determine desired target point for steering modes
  const maxAltY = env.groundY + Math.max(0.45, Math.min(limits.maxAltitude, 5.2 + config.altitudeOffset));
  const zoneR = Math.max(1.8, Math.min(10, config.autonomousZoneRadius));
  let target: Vec3Tuple = cloneVec3(config.autonomousTarget);
  let wantsLanding = false;
  let desiredSurface: BirdFlightSurfaceType = config.landingSurface;

  if (mode === 'circulos') {
    const orbitR = Math.min(zoneR, Math.max(profile.minTurnRadius * 1.35, 2.8));
    const angularSpeed = (limits.cruiseSpeed * config.speedMultiplier) / Math.max(1.2, orbitR);
    rt.orbitAngle += angularSpeed * dt;
    const orbitY = Math.min(maxAltY, Math.max(env.groundY + 1.4, rt.homePerch[1] + 2.2 + config.altitudeOffset));
    target = [
      rt.homePerch[0] + Math.cos(rt.orbitAngle) * orbitR,
      orbitY + Math.sin(rt.orbitAngle * 2) * 0.35,
      rt.homePerch[2] + Math.sin(rt.orbitAngle) * orbitR,
    ];
  } else if (mode === 'explorar_zona') {
    rt.wanderTimer -= dt;
    const distW = Math.hypot(
      rt.wanderTarget[0] - rt.position[0],
      rt.wanderTarget[1] - rt.position[1],
      rt.wanderTarget[2] - rt.position[2]
    );
    if (rt.wanderTimer <= 0 || distW < 0.85) {
      rt.wanderTimer = 3.2;
      const a = rt.timeSec * 1.73 + 0.9;
      const r = zoneR * (0.45 + 0.5 * Math.abs(Math.sin(rt.timeSec * 0.71)));
      const rawT: Vec3Tuple = [
        rt.homePerch[0] + Math.cos(a) * r,
        Math.min(maxAltY, env.groundY + 1.1 + Math.abs(Math.sin(rt.timeSec * 1.13)) * Math.min(3.4, limits.maxAltitude - 0.5)),
        rt.homePerch[2] + Math.sin(a) * r,
      ];
      rt.wanderTarget = resolvePointObstacleAvoidance(rawT, env, 0.6).position;
    }
    target = rt.wanderTarget;
  } else if (mode === 'regresar_percha') {
    target = cloneVec3(rt.homePerch);
    wantsLanding = true;
    desiredSurface = rt.homeSurface;
  } else if (mode === 'alejarse_amenaza') {
    const threat: Vec3Tuple = rt.threatPos ?? [0, env.groundY, 0.5];
    const awayX = rt.position[0] - threat[0];
    const awayZ = rt.position[2] - threat[2];
    const awayLen = Math.hypot(awayX, awayZ) || 1;
    const fleeDist = Math.min(zoneR * 1.25, Number.isFinite(limits.maxFlightRange) ? limits.maxFlightRange : 7.5);
    const rawFlee: Vec3Tuple = [
      threat[0] + (awayX / awayLen) * fleeDist,
      Math.min(maxAltY, env.groundY + Math.min(4.2, limits.maxAltitude * 0.85)),
      threat[2] + (awayZ / awayLen) * fleeDist,
    ];
    target = resolvePointObstacleAvoidance(rawFlee, env, 0.6).position;
  } else if (mode === 'volar_punto') {
    target = cloneVec3(config.autonomousTarget);
    wantsLanding = true;
  }

  const landingVal = wantsLanding
    ? validateLandingPoint(target, desiredSurface, env, 0.28)
    : { valid: true, resolvedPoint: target, usedFallback: false };
  const resolvedTarget = wantsLanding ? landingVal.resolvedPoint : resolvePointObstacleAvoidance(target, env, 0.5).position;

  const dx = resolvedTarget[0] - rt.position[0];
  const dy = resolvedTarget[1] - rt.position[1];
  const dz = resolvedTarget[2] - rt.position[2];
  const dist = Math.hypot(dx, dy, dz);

  const landed = wantsLanding && dist < 0.16;
  let desiredSpeed = Math.min(limits.maxSpeed, limits.cruiseSpeed * config.speedMultiplier);
  if (mode === 'alejarse_amenaza') desiredSpeed = Math.min(limits.maxSpeed, desiredSpeed * 1.25);
  if (wantsLanding && dist < profile.approachDistance) {
    desiredSpeed *= Math.max(0.18, dist / Math.max(0.3, profile.approachDistance));
  }
  if (landed) desiredSpeed = 0;

  const desVx = dist > 1e-3 ? (dx / dist) * desiredSpeed : 0;
  const desVy = dist > 1e-3 ? (dy / dist) * desiredSpeed : 0;
  const desVz = dist > 1e-3 ? (dz / dist) * desiredSpeed : 0;

  const accelRate = Math.min(1, dt * (desiredSpeed > Math.hypot(...rt.velocity) ? profile.acceleration : profile.deceleration));
  rt.velocity = [
    lerpNum(rt.velocity[0], desVx, accelRate),
    lerpNum(rt.velocity[1], desVy, accelRate),
    lerpNum(rt.velocity[2], desVz, accelRate),
  ];

  const nextRaw: Vec3Tuple = landed
    ? cloneVec3(resolvedTarget)
    : [
        rt.position[0] + rt.velocity[0] * dt,
        rt.position[1] + rt.velocity[1] * dt,
        rt.position[2] + rt.velocity[2] * dt,
      ];
  const avoidance = landed
    ? { position: nextRaw, avoidedObstacleId: null }
    : resolvePointObstacleAvoidance(nextRaw, env, 0.36);
  rt.position = avoidance.position;

  const horizSpd = Math.hypot(rt.velocity[0], rt.velocity[2]);
  const speedMps = Math.hypot(rt.velocity[0], rt.velocity[1], rt.velocity[2]);
  const prevYaw = rt.yawRad;
  if (horizSpd > 0.12) {
    const targetYaw = Math.atan2(rt.velocity[0], rt.velocity[2]);
    rt.yawRad = lerpAngleRad(rt.yawRad, targetYaw, Math.min(1, dt * 4.5));
  }
  const turnRate = wrapAngleRad(rt.yawRad - prevYaw) / dt;
  const desiredBank = Math.max(-profile.maxBankRad, Math.min(profile.maxBankRad, -turnRate * 0.45));
  rt.bankRad = lerpNum(rt.bankRad, landed ? 0 : desiredBank, Math.min(1, dt * 5.0));

  let state: BirdFlightState = 'vuelo_activo';
  let glideWeight = 0;
  let tailBrake = 0;
  if (landed) {
    state = 'posado';
  } else if (wantsLanding && dist < 0.55) {
    state = 'aterrizaje';
    tailBrake = 0.88;
  } else if (wantsLanding && dist < profile.approachDistance) {
    state = 'aproximacion';
    tailBrake = 0.58;
  } else if (rt.velocity[1] > 0.45) {
    state = 'ascenso';
  } else if (rt.velocity[1] < -0.45) {
    state = 'descenso';
    glideWeight = profile.glidePreference;
  } else if (Math.abs(turnRate) > 0.45) {
    state = 'giro';
    glideWeight = profile.glidePreference * 0.85;
  } else if (profile.glidePreference > 0.45 && Math.sin(rt.timeSec * 0.9) > 0.1) {
    state = 'planeo';
    glideWeight = 0.95;
  }
  rt.state = state;
  rt.flapPhase += dt * baseFreqHz * Math.PI * 2;

  const legExtension = landed ? 1 : wantsLanding ? smoothstep(profile.legExtendDistance, 0.15, dist) : 0;

  return {
    timeSec: rt.timeSec,
    normalizedProgress: 0,
    position: cloneVec3(rt.position),
    velocity: cloneVec3(rt.velocity),
    speedMps,
    verticalSpeedMps: rt.velocity[1],
    altitudeM: Math.max(0, rt.position[1] - env.groundY),
    yawRad: rt.yawRad,
    pitchRad: landed ? 0 : Math.max(-0.55, Math.min(0.55, -Math.atan2(rt.velocity[1], Math.max(0.5, horizSpd)) * 0.65 - tailBrake * 0.4)),
    bankRad: rt.bankRad,
    turnRateRadPerSec: turnRate,
    state,
    prevState: state,
    stateBlend: 1,
    locomotion: 'auto',
    flapPhase: rt.flapPhase,
    flapRateHz: baseFreqHz,
    flapAmplitude: baseAmp * (1 - glideWeight * 0.85),
    glideWeight,
    airborneWeight: landed ? 0 : 1,
    legExtension,
    tailBrake,
    hoverWeight: profile.canHover && speedMps < 0.5 ? 1 : 0,
    activeSurface: landed ? desiredSurface : 'suelo',
    landingValidation: landingVal,
    avoidedObstacleCount: avoidance.avoidedObstacleId ? 1 : 0,
    effectiveDurationSec: config.durationSec,
  };
}

// ── ANIMA EXPORT BAKE & JSON PARSING ─────────────────────────────────────────
/**
 * Populates `transitions`, `keyframes`, `durationSec`, `takeoffPoint`, and `landingPoint`
 * on a BirdFlightConfig so exported JSON is 100% self-contained for ANIMA 3D Studio!
 */
export function bakeFlightConfigForExport(config: BirdFlightConfig, fps = 6): BirdFlightConfig {
  const env = getFlightEnvironmentData(config.environment);
  const compiled = compileFlightTrajectory(config, env);
  const out = cloneBirdFlightConfig(config);
  out.profileId = getFlightProfileIdForSpecies(out.species);
  out.durationSec = Number(compiled.totalDurationSec.toFixed(3));
  out.takeoffPoint = cloneVec3(compiled.resolvedPoints[0] ?? out.takeoffPoint);
  out.landingPoint = cloneVec3(
    compiled.resolvedPoints[compiled.resolvedPoints.length - 1] ?? out.landingPoint
  );

  const step = 1 / Math.max(2, fps);
  const keyframes: BirdFlightKeyframe[] = [];
  const transitions: BirdFlightTransitionRecord[] = [];
  let prevState: BirdFlightState | null = null;

  for (let t = 0; t <= compiled.totalDurationSec + 1e-4; t += step) {
    const sample = evaluateBirdFlightAtTime(out, Math.min(t, compiled.totalDurationSec), env, compiled);
    keyframes.push({
      timeSec: Number(sample.timeSec.toFixed(3)),
      position: [
        Number(sample.position[0].toFixed(3)),
        Number(sample.position[1].toFixed(3)),
        Number(sample.position[2].toFixed(3)),
      ],
      velocity: [
        Number(sample.velocity[0].toFixed(3)),
        Number(sample.velocity[1].toFixed(3)),
        Number(sample.velocity[2].toFixed(3)),
      ],
      state: sample.state,
      yawRad: Number(sample.yawRad.toFixed(3)),
      pitchRad: Number(sample.pitchRad.toFixed(3)),
      bankRad: Number(sample.bankRad.toFixed(3)),
      flapPhase: Number(sample.flapPhase.toFixed(3)),
    });
    if (prevState && prevState !== sample.state) {
      transitions.push({
        timeSec: Number(sample.timeSec.toFixed(3)),
        from: prevState,
        to: sample.state,
        blendSec: 0.25,
      });
    }
    prevState = sample.state;
  }

  out.keyframes = keyframes;
  out.transitions = transitions;
  out.updatedAt = new Date().toISOString();
  return out;
}

const VALID_SURFACES: readonly BirdFlightSurfaceType[] = [
  'suelo',
  'rama',
  'percha',
  'roca',
  'tejado',
  'mueble',
  'agua_anclaje',
];

const VALID_LOCOMOTIONS: readonly BirdFlightLocomotionMode[] = [
  'auto',
  'vuelo_activo',
  'planeo',
  'estacionario',
  'salto_asistido',
  'lateral',
  'reversa',
];

const VALID_AUTONOMOUS: readonly BirdFlightAutonomousMode[] = [
  'ninguno',
  'posado',
  'volar_punto',
  'recorrer_trayectoria',
  'circulos',
  'explorar_zona',
  'regresar_percha',
  'alejarse_amenaza',
];

const VALID_ENVS: readonly BirdFlightEnvironmentId[] = ['bosque', 'casa', 'ultimo_tren'];

export function normalizeBirdFlightConfig(raw: unknown): BirdFlightConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const species: BirdSpeciesId = isBirdSpeciesId(obj.species) ? obj.species : 'aguila';
  const ageStage: BirdAgeStage = obj.ageStage === 'juvenil' ? 'juvenil' : 'adulto';
  const limits = getEffectiveFlightLimits(species, ageStage);
  const now = new Date().toISOString();

  const env: BirdFlightEnvironmentId = VALID_ENVS.includes(obj.environment as BirdFlightEnvironmentId)
    ? (obj.environment as BirdFlightEnvironmentId)
    : 'bosque';

  const takeoffSurface: BirdFlightSurfaceType = VALID_SURFACES.includes(
    obj.takeoffSurface as BirdFlightSurfaceType
  )
    ? (obj.takeoffSurface as BirdFlightSurfaceType)
    : 'rama';

  const landingSurface: BirdFlightSurfaceType = VALID_SURFACES.includes(
    obj.landingSurface as BirdFlightSurfaceType
  )
    ? (obj.landingSurface as BirdFlightSurfaceType)
    : 'rama';

  const rawWaypoints = Array.isArray(obj.waypoints) ? obj.waypoints : [];
  const waypoints: BirdFlightWaypoint[] = rawWaypoints
    .filter((w): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
    .slice(0, 16)
    .map((w, idx) => ({
      id: typeof w.id === 'string' && w.id.trim() ? w.id : `wp-${idx + 1}`,
      label: typeof w.label === 'string' && w.label.trim() ? w.label : `Punto ${idx + 1}`,
      position: sanitizeVec3(w.position, [idx * 2 - 2, 1.8, 0]),
      segmentSpeed: clampFlightNum(w.segmentSpeed, 0.3, 12, limits.cruiseSpeed),
      locomotion: VALID_LOCOMOTIONS.includes(w.locomotion as BirdFlightLocomotionMode)
        ? (w.locomotion as BirdFlightLocomotionMode)
        : 'auto',
      holdSec: clampFlightNum(w.holdSec, 0, 10, 0),
      surface: VALID_SURFACES.includes(w.surface as BirdFlightSurfaceType)
        ? (w.surface as BirdFlightSurfaceType)
        : undefined,
    }));

  if (waypoints.length < 2) {
    waypoints.push(
      {
        id: 'wp-1',
        label: 'Despegue',
        position: [-3.1, 1.72, -0.5],
        segmentSpeed: limits.cruiseSpeed,
        locomotion: 'auto',
        holdSec: 0,
        surface: takeoffSurface,
      },
      {
        id: 'wp-2',
        label: 'Aterrizaje',
        position: [3.0, 2.22, 0.4],
        segmentSpeed: limits.cruiseSpeed,
        locomotion: 'auto',
        holdSec: 0,
        surface: landingSurface,
      }
    );
  }

  return {
    format: BIRD_FLIGHT_CONFIG_FORMAT,
    version: BIRD_FLIGHT_CONFIG_VERSION,
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : generateFlightConfigId(species),
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 48) : 'Vuelo personalizado',
    birdId: typeof obj.birdId === 'string' && obj.birdId.trim() ? obj.birdId : `species:${species}`,
    species,
    ageStage,
    profileId: getFlightProfileIdForSpecies(species),
    environment: env,
    waypoints,
    speedMultiplier: clampFlightNum(obj.speedMultiplier, 0.35, 2.0, 1.0),
    altitudeOffset: clampFlightNum(obj.altitudeOffset, -1.5, 4.0, 0),
    flapFrequencyScale: clampFlightNum(obj.flapFrequencyScale, 0.5, 1.6, 1.0),
    flapAmplitudeScale: clampFlightNum(obj.flapAmplitudeScale, 0.5, 1.5, 1.0),
    turnRadiusPreference: clampFlightNum(obj.turnRadiusPreference, 0.4, 5.0, limits.profile.minTurnRadius),
    durationSec: clampFlightNum(obj.durationSec, 1, 120, 8),
    loop: typeof obj.loop === 'boolean' ? obj.loop : true,
    takeoffSurface,
    landingSurface,
    takeoffPoint: sanitizeVec3(obj.takeoffPoint, waypoints[0].position),
    landingPoint: sanitizeVec3(obj.landingPoint, waypoints[waypoints.length - 1].position),
    autonomousMode: VALID_AUTONOMOUS.includes(obj.autonomousMode as BirdFlightAutonomousMode)
      ? (obj.autonomousMode as BirdFlightAutonomousMode)
      : 'ninguno',
    autonomousZoneRadius: clampFlightNum(obj.autonomousZoneRadius, 1.8, 10, 4.5),
    autonomousTarget: sanitizeVec3(obj.autonomousTarget, waypoints[waypoints.length - 1].position),
    transitions: Array.isArray(obj.transitions) ? (obj.transitions as BirdFlightTransitionRecord[]) : [],
    keyframes: Array.isArray(obj.keyframes) ? (obj.keyframes as BirdFlightKeyframe[]) : [],
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : now,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : now,
  };
}

export function parseBirdFlightConfigJson(rawText: string): {
  config: BirdFlightConfig | null;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawText) as unknown;
    if (!parsed || typeof parsed !== 'object') {
      return { config: null, error: 'El archivo JSON no contiene un objeto válido.' };
    }
    const obj = parsed as Record<string, unknown>;
    if (obj.format && obj.format !== BIRD_FLIGHT_CONFIG_FORMAT) {
      return {
        config: null,
        error: `Formato incompatible (${String(obj.format)}). Se esperaba ${BIRD_FLIGHT_CONFIG_FORMAT}.`,
      };
    }
    const normalized = normalizeBirdFlightConfig(obj);
    if (!normalized) return { config: null, error: 'No se pudo leer la configuración de vuelo.' };
    return { config: normalized };
  } catch (err) {
    return {
      config: null,
      error: err instanceof Error ? err.message : 'JSON mal formado.',
    };
  }
}

// Helper to map BirdFlightSurfaceType -> BirdPerchSurface for rig integration
export function mapFlightSurfaceToBirdPerch(surface: BirdFlightSurfaceType): BirdPerchSurface {
  if (surface === 'rama') return 'rama';
  if (surface === 'percha') return 'percha';
  if (surface === 'mueble' || surface === 'tejado' || surface === 'roca') return 'mueble';
  return 'suelo';
}

export const _flightTempVec = new THREE.Vector3();
