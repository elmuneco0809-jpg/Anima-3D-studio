import * as THREE from 'three';
import {
  evaluateSurfaceContact,
  type SurfaceContactPose,
} from '../herps/AnimalSurfaceLocomotion';
import type { HerpSurfaceId } from '../herps/ReptileConfig';
import type { ArthropodGaitPatternId } from './ArthropodCatalog';
import { findArthropodSpecies } from './ArthropodCatalog';
import type { ArthropodSpeciesId, ArthropodSurfaceId } from './ArthropodConfig';

export type MultiLegActionMode =
  | 'idle'
  | 'walk'
  | 'run'
  | 'turn'
  | 'reverse'
  | 'climb';

export interface MultiLegStepSample {
  /** Normalized gait phase in [0, 1) */
  phase: number;
  /** True when the foot is lifted in swing; false when firmly planted on the surface */
  inSwing: boolean;
  /** Forward/backward stride angle offset (radians) applied to coxa yaw */
  coxaSwingRad: number;
  /** Vertical lift angle offset (radians) applied to femur pitch (always >= 0 in swing, 0 in stance) */
  femurLiftRad: number;
  /** Knee/tibia curl compensation to keep tarsus grounded during stance */
  tibiaAdjustRad: number;
  /** Ground contact confidence [0..1] (1 = planted firmly on surface, 0 = apex of swing) */
  contactWeight: number;
}

export interface MultiLegGaitSample {
  legs: MultiLegStepSample[];
  bodyBobY: number;
  bodyPitchRad: number;
  bodyRollRad: number;
  bodyYawSwayRad: number;
  alongDelta: number;
  lateralDelta: number;
  headingYawRad: number;
}

export interface ArthropodSurfacePose {
  surface: ArthropodSurfaceId;
  contactPoint: THREE.Vector3;
  normal: THREE.Vector3;
  forward: THREE.Vector3;
  orientation: THREE.Quaternion;
  isInverted: boolean;
  isVertical: boolean;
}

const HERP_COMPATIBLE_SURFACES = new Set<string>([
  'suelo',
  'roca',
  'rama',
  'tronco',
  'pared',
  'inclinada',
  'techo',
]);

/**
 * Returns true if the given arthropod species is physically allowed to walk on the surface.
 */
export function isArthropodSurfaceAllowed(
  species: ArthropodSpeciesId,
  surface: ArthropodSurfaceId
): boolean {
  return findArthropodSpecies(species).compatibleSurfaces.includes(surface);
}

const _right = new THREE.Vector3();
const _orthoForward = new THREE.Vector3();
const _basis = new THREE.Matrix4();

function buildOrthonormalSurfacePose(
  surface: ArthropodSurfaceId,
  contactPoint: THREE.Vector3,
  normal: THREE.Vector3,
  forward: THREE.Vector3
): ArthropodSurfacePose {
  const n = normal.clone().normalize();
  _right.crossVectors(n, forward);
  if (_right.lengthSq() < 1e-6) {
    _right.set(1, 0, 0);
  } else {
    _right.normalize();
  }
  _orthoForward.crossVectors(_right, n).normalize();
  _basis.makeBasis(_right, n, _orthoForward);
  const orientation = new THREE.Quaternion().setFromRotationMatrix(_basis);
  return {
    surface,
    contactPoint,
    normal: n,
    forward: _orthoForward.clone(),
    orientation,
    isInverted: n.y < -0.5,
    isVertical: Math.abs(n.y) < 0.25,
  };
}

/**
 * Evaluates exact surface contact pose for all 11 arthropod surfaces,
 * directly reusing AnimalSurfaceLocomotion.ts for the 7 shared surfaces
 * and extending seamlessly to hoja, mueble, telarana, and flor.
 */
export function evaluateArthropodSurfaceContact(
  surface: ArthropodSurfaceId,
  alongOffset = 0,
  lateralOffset = 0
): ArthropodSurfacePose {
  if (HERP_COMPATIBLE_SURFACES.has(surface)) {
    const base: SurfaceContactPose = evaluateSurfaceContact(
      surface as HerpSurfaceId,
      alongOffset,
      lateralOffset
    );
    return {
      surface,
      contactPoint: base.contactPoint,
      normal: base.normal,
      forward: base.forward,
      orientation: base.orientation,
      isInverted: base.isInverted,
      isVertical: base.isVertical,
    };
  }

  switch (surface) {
    case 'hoja': {
      // Gently arched broad green leaf perched at y = 0.28..0.34
      const cz = Math.max(-0.42, Math.min(0.42, alongOffset));
      const cx = Math.max(-0.24, Math.min(0.24, lateralOffset));
      const archY = 0.30 - cz * cz * 0.26 + Math.abs(cx) * 0.08;
      const dYdz = -0.52 * cz;
      return buildOrthonormalSurfacePose(
        surface,
        new THREE.Vector3(cx, archY, cz),
        new THREE.Vector3(-Math.sign(cx) * 0.08, 1, -dYdz),
        new THREE.Vector3(0, dYdz, 1)
      );
    }
    case 'flor': {
      // Blossom crown at y = 0.42 with slightly domed pollen center
      const cz = Math.max(-0.18, Math.min(0.18, alongOffset));
      const cx = Math.max(-0.18, Math.min(0.18, lateralOffset));
      const domeY = 0.42 - (cx * cx + cz * cz) * 0.35;
      return buildOrthonormalSurfacePose(
        surface,
        new THREE.Vector3(cx, domeY, cz),
        new THREE.Vector3(cx * 0.4, 1, cz * 0.4),
        new THREE.Vector3(0, 0, 1)
      );
    }
    case 'mueble': {
      // Flat wooden tabletop surface at y = 0.36
      const cz = Math.max(-0.65, Math.min(0.65, alongOffset));
      const cx = Math.max(-0.55, Math.min(0.55, lateralOffset));
      return buildOrthonormalSurfacePose(
        surface,
        new THREE.Vector3(cx, 0.36, cz),
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(0, 0, 1)
      );
    }
    case 'telarana':
    default: {
      // Vertical orb web plane at z = -0.18 facing +Z so spiders walk across silk strands
      const cy = Math.max(0.26, Math.min(1.06, 0.66 + alongOffset));
      const cx = Math.max(-0.44, Math.min(0.44, lateralOffset));
      return buildOrthonormalSurfacePose(
        'telarana',
        new THREE.Vector3(cx, cy, -0.18),
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(0, 1, 0)
      );
    }
  }
}

/**
 * Computes the phase offset in [0, 1) for each individual leg based on biological gait rules:
 * - Insects (6 legs): Alternating tripod gait (L0, R1, L2 in phase 0.0; R0, L1, R2 in phase 0.5)
 * - Arachnids/Scorpions (8 legs): Alternating tetrapod gait (L0, R1, L2, R3 vs R0, L1, R2, L3)
 * - Centipedes: Metachronal traveling wave from tail to head with opposite-side antiphase
 * - Millipedes: Dense metachronal smooth ripple wave with in-phase bilateral pairs
 * - Caterpillars: Posterior-to-anterior peristaltic inchworm wave
 */
export function computeLegPhaseOffset(
  gait: ArthropodGaitPatternId,
  legIndex: number,
  side: -1 | 1,
  pairIndex: number,
  totalPairs: number
): number {
  const isRight = side === 1;
  switch (gait) {
    case 'tripod_6': {
      // Pair 0 (front), 1 (mid), 2 (hind)
      const tripodGroup = (pairIndex + (isRight ? 1 : 0)) % 2;
      // Subtle 0.035 stagger within each tripod avoids robotic mechanical simultaneity
      return (tripodGroup * 0.5 + pairIndex * 0.035) % 1;
    }
    case 'tetrapod_8': {
      // 4 legs per side: alternating tetrapod with subtle diagonal cascade
      const group = (pairIndex + (isRight ? 1 : 0)) % 2;
      return (group * 0.5 + pairIndex * 0.055) % 1;
    }
    case 'metachronal_centipede': {
      // Wave travels along body segments; left & right legs alternate 180° for sinuous drive
      const segWave = (pairIndex / Math.max(1, totalPairs)) * 2.2;
      return (segWave + (isRight ? 0.5 : 0.0)) % 1;
    }
    case 'metachronal_millipede': {
      // Millipedes move paired legs nearly in phase on both sides, creating a silky traveling wave
      const segWave = (pairIndex / Math.max(1, totalPairs)) * 2.6;
      return (segWave + (isRight ? 0.04 : 0.0)) % 1;
    }
    case 'inchworm_caterpillar': {
      // Wave propagates smoothly from rear prolegs to front thoracic legs
      const fromRear = Math.max(0, totalPairs - 1 - pairIndex);
      return ((fromRear / Math.max(1, totalPairs)) * 0.72 + (isRight ? 0.02 : 0)) % 1;
    }
    default:
      return (legIndex * 0.25) % 1;
  }
}

/**
 * Evaluates coherent multi-leg stance/swing kinematics at time `timeSec`.
 * Stance occupies >= 58% of the stride cycle so feet maintain solid surface contact
 * without floating or simultaneous artificial lifting.
 */
export function evaluateMultiLegGait(params: {
  gait: ArthropodGaitPatternId;
  legCount: number;
  legDescriptors: readonly { side: -1 | 1; pairIndex: number }[];
  timeSec: number;
  mode: MultiLegActionMode;
  speedMultiplier?: number;
  surfaceInclinationRad?: number;
}): MultiLegGaitSample {
  const {
    gait,
    legDescriptors,
    timeSec,
    mode,
    speedMultiplier = 1,
    surfaceInclinationRad = 0,
  } = params;

  const totalPairs = Math.max(
    1,
    Math.ceil(legDescriptors.length / 2)
  );

  const isMoving = mode !== 'idle';
  const dirSign = mode === 'reverse' ? -1 : 1;
  const turnBias = mode === 'turn' ? 1 : 0;

  // Biological stride frequency by gait & mode
  const baseFreq =
    gait === 'metachronal_centipede'
      ? 2.8
      : gait === 'metachronal_millipede'
        ? 2.1
        : gait === 'inchworm_caterpillar'
          ? 0.95
          : gait === 'tetrapod_8'
            ? 2.2
            : 2.6;

  const modeFreqScale =
    mode === 'run'
      ? 1.75
      : mode === 'climb'
        ? 0.82
        : mode === 'reverse'
          ? 0.78
          : mode === 'turn'
            ? 0.9
            : mode === 'walk'
              ? 1.0
              : 0.0;

  const cycleRate = baseFreq * modeFreqScale * Math.max(0.25, speedMultiplier);
  // Duty factor > 0.56 ensures tripod/tetrapod always have a stable grounded support polygon
  const dutyFactor =
    mode === 'run'
      ? 0.54
      : gait === 'metachronal_millipede'
        ? 0.66
        : 0.62;
  const swingSpan = 1 - dutyFactor;

  const strideAmp =
    !isMoving
      ? 0
      : gait === 'metachronal_millipede'
        ? 0.26
        : gait === 'inchworm_caterpillar'
          ? 0.22
          : mode === 'run'
            ? 0.44
            : 0.34;
  const liftAmp =
    !isMoving
      ? 0
      : gait === 'metachronal_millipede'
        ? 0.16
        : mode === 'climb'
          ? 0.36
          : mode === 'run'
            ? 0.34
            : 0.26;

  const legs: MultiLegStepSample[] = legDescriptors.map((leg, i) => {
    if (!isMoving) {
      return {
        phase: 0,
        inSwing: false,
        coxaSwingRad: 0,
        femurLiftRad: 0,
        tibiaAdjustRad: 0,
        contactWeight: 1,
      };
    }

    const offset = computeLegPhaseOffset(gait, i, leg.side, leg.pairIndex, totalPairs);
    const rawPhase = (timeSec * cycleRate + offset) % 1;
    const phase = rawPhase < 0 ? rawPhase + 1 : rawPhase;

    // Differential turning: outer legs stride forward, inner legs counter-stride
    const sideDir = turnBias > 0 ? (leg.side === 1 ? -0.75 : 1.0) : dirSign;

    if (phase < dutyFactor) {
      // STANCE PHASE: foot planted firmly on surface pushing body forward (+1 -> -1 linear sweep)
      const u = phase / dutyFactor;
      const sweep = (1 - 2 * u) * strideAmp * sideDir;
      // Subtle knee flexion mid-stance to keep tarsus locked to the surface height
      const stanceArc = Math.sin(u * Math.PI);
      return {
        phase,
        inSwing: false,
        coxaSwingRad: sweep,
        femurLiftRad: 0,
        tibiaAdjustRad: -stanceArc * 0.08,
        contactWeight: 1,
      };
    } else {
      // SWING PHASE: foot lifts cleanly in a smooth arc and reaches forward (-1 -> +1)
      const u = (phase - dutyFactor) / swingSpan;
      const arch = Math.sin(u * Math.PI);
      const sweep = (-1 + 2 * u) * strideAmp * sideDir;
      return {
        phase,
        inSwing: true,
        coxaSwingRad: sweep,
        femurLiftRad: arch * liftAmp,
        tibiaAdjustRad: arch * 0.22,
        contactWeight: Math.max(0, 1 - arch),
      };
    }
  });

  const wavePhase = timeSec * cycleRate * Math.PI * 2;
  const bodyBobY = isMoving
    ? Math.abs(Math.sin(wavePhase)) * (gait === 'metachronal_millipede' ? 0.004 : 0.012)
    : Math.sin(timeSec * 2.1) * 0.003;
  const bodyRollRad = isMoving
    ? Math.sin(wavePhase) * (gait === 'tripod_6' ? 0.045 : 0.03)
    : 0;
  const bodyPitchRad =
    surfaceInclinationRad * 0.12 +
    (mode === 'climb' ? -0.06 : mode === 'run' ? 0.05 : 0);
  const bodyYawSwayRad =
    gait === 'metachronal_centipede' && isMoving
      ? Math.sin(wavePhase) * 0.14
      : isMoving
        ? Math.sin(wavePhase) * 0.03
        : 0;

  // Bounded showcase patrol travel along the active surface so the arthropod visibly covers ground
  // while staying comfortably inside the macro camera frame
  let alongDelta = 0;
  let lateralDelta = 0;
  let headingYawRad = 0;

  if (mode === 'turn') {
    headingYawRad = (timeSec * 1.15) % (Math.PI * 2);
  } else if (isMoving) {
    const travelSpeed =
      mode === 'run' ? 0.42 : mode === 'reverse' ? -0.18 : mode === 'climb' ? 0.22 : 0.25;
    const travelRange = mode === 'climb' ? 0.24 : 0.28;
    alongDelta = Math.sin(timeSec * Math.abs(travelSpeed) * 2.2) * travelRange * Math.sign(travelSpeed);
    headingYawRad = Math.cos(timeSec * Math.abs(travelSpeed) * 2.2) >= 0 ? 0 : Math.PI;
    if (mode === 'reverse') {
      headingYawRad = 0;
    }
    lateralDelta =
      gait === 'metachronal_centipede' ? Math.sin(timeSec * 2.4) * 0.045 : 0;
  }

  return {
    legs,
    bodyBobY,
    bodyPitchRad,
    bodyRollRad,
    bodyYawSwayRad,
    alongDelta,
    lateralDelta,
    headingYawRad,
  };
}
