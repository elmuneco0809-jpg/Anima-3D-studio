/**
 * PEDRO 3D STUDIO — Human Locomotion Engine 2.0
 * Analytical 2-Bone Lower-Limb Inverse Kinematics Solver
 *
 * Zero-allocation math, strict bone-length preservation, physiological joint
 * angle clamping (prevents knee hyperextension and impossible twists),
 * automatic pelvis-drop compensation, and surface-normal foot orientation.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface TwoBoneLegIKInput {
  /** Hip joint position in character-local space (or world space) */
  hip: Vec3;
  /** Desired ankle joint position in the same space */
  targetAnkle: Vec3;
  /** Constant upper-leg (hip -> knee) length in meters */
  thighLength: number;
  /** Constant lower-leg (knee -> ankle) length in meters */
  shinLength: number;
  /** Forward knee pole direction (typically { x: 0, y: 0, z: 1 } in character space) */
  poleDir: Vec3;
  /** Minimum knee flexion angle in radians (prevents hyperextension / lock pop) */
  minKneeFlexRad?: number;
  /** Maximum physiological knee flexion angle in radians */
  maxKneeFlexRad?: number;
}

export interface TwoBoneLegIKResult {
  hip: Vec3;
  knee: Vec3;
  ankle: Vec3;
  /** Thigh pitch in radians (negative = swings forward +Z, positive = swings backward -Z) */
  hipPitchRad: number;
  /** Thigh abduction/adduction roll in radians */
  hipRollRad: number;
  /** Knee flexion angle in radians (>= minKneeFlexRad, bends shin backward naturally) */
  kneeFlexRad: number;
  /** True if target exceeded reachable limb length and was safely clamped */
  wasClamped: boolean;
  /** Recommended vertical pelvis drop (meters >= 0) to reach target without hyper-extension */
  pelvisDropNeeded: number;
}

export interface FootSurfaceOrientation {
  /** Pitch in radians (positive = toes angled downward / plantarflexion) */
  pitchRad: number;
  /** Roll in radians (lateral tilt matching terrain slope) */
  rollRad: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Pure analytical 2-bone IK solver for a human leg.
 * Guarantees:
 *   1. |knee - hip| === thighLength  (within floating-point epsilon)
 *   2. |ankle - knee| === shinLength (within floating-point epsilon)
 *   3. Knee always bends in the +poleDir hemisphere (never hyperextends backward)
 *   4. Knee flexion is bounded inside [minKneeFlexRad, maxKneeFlexRad]
 */
export function solveTwoBoneLegIK(input: TwoBoneLegIKInput): TwoBoneLegIKResult {
  const L1 = Math.max(0.05, input.thighLength);
  const L2 = Math.max(0.05, input.shinLength);
  const minKnee = clamp(input.minKneeFlexRad ?? 0.035, 0.01, 0.5);
  const maxKnee = clamp(input.maxKneeFlexRad ?? 2.38, minKnee + 0.1, 2.75);

  const dx = input.targetAnkle.x - input.hip.x;
  const dy = input.targetAnkle.y - input.hip.y;
  const dz = input.targetAnkle.z - input.hip.z;
  const rawDist = Math.hypot(dx, dy, dz);

  // Reach limits derived directly from physiological knee angle bounds:
  // Law of cosines: d^2 = L1^2 + L2^2 + 2*L1*L2*cos(kneeFlex)
  // (where kneeFlex = 0 is straight leg, PI is folded flat)
  const maxReach = Math.sqrt(
    Math.max(1e-6, L1 * L1 + L2 * L2 + 2 * L1 * L2 * Math.cos(minKnee))
  );
  const minReach = Math.sqrt(
    Math.max(1e-6, L1 * L1 + L2 * L2 + 2 * L1 * L2 * Math.cos(maxKnee))
  );

  const wasClamped = rawDist > maxReach || rawDist < minReach;
  const dist = clamp(rawDist, minReach, maxReach);

  // Estimate pelvis drop needed if target is below/farther than comfortable reach
  let pelvisDropNeeded = 0;
  if (rawDist > maxReach) {
    const horizSq = dx * dx + dz * dz;
    const targetVert = Math.abs(dy);
    const maxVertForHoriz = Math.sqrt(Math.max(0, maxReach * maxReach - horizSq));
    pelvisDropNeeded = Math.max(0, targetVert - maxVertForHoriz);
    if (pelvisDropNeeded === 0) {
      pelvisDropNeeded = Math.min(0.18, rawDist - maxReach);
    }
  }

  // Unit vector from hip toward ankle
  let ux = 0;
  let uy = -1;
  let uz = 0;
  if (rawDist > 1e-6) {
    const inv = 1 / rawDist;
    ux = dx * inv;
    uy = dy * inv;
    uz = dz * inv;
  }

  // Build orthonormal bend axis in the plane spanned by u and poleDir:
  // bendDir = normalize(poleDir - (poleDir · u) * u)
  const dotPole =
    input.poleDir.x * ux + input.poleDir.y * uy + input.poleDir.z * uz;
  let bx = input.poleDir.x - dotPole * ux;
  let by = input.poleDir.y - dotPole * uy;
  let bz = input.poleDir.z - dotPole * uz;
  let bLen = Math.hypot(bx, by, bz);

  if (bLen < 1e-5) {
    // Fallback if leg aims straight along poleDir: use world +Z or +Y perpendicular
    const fx = 0;
    const fy = Math.abs(uy) < 0.9 ? 1 : 0;
    const fz = Math.abs(uy) < 0.9 ? 0 : 1;
    const d2 = fx * ux + fy * uy + fz * uz;
    bx = fx - d2 * ux;
    by = fy - d2 * uy;
    bz = fz - d2 * uz;
    bLen = Math.hypot(bx, by, bz) || 1;
  }
  bx /= bLen;
  by /= bLen;
  bz /= bLen;

  // Law of cosines for exact knee placement along (u, bendDir)
  // Projection of thigh along u: a = (L1^2 + dist^2 - L2^2) / (2 * dist)
  const a = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * dist), -L1, L1);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));

  const kneeX = input.hip.x + ux * a + bx * h;
  const kneeY = input.hip.y + uy * a + by * h;
  const kneeZ = input.hip.z + uz * a + bz * h;

  const ankleX = input.hip.x + ux * dist;
  const ankleY = input.hip.y + uy * dist;
  const ankleZ = input.hip.z + uz * dist;

  // Exact knee flexion angle [minKnee, maxKnee]
  const cosKnee = clamp(
    (dist * dist - L1 * L1 - L2 * L2) / (2 * L1 * L2),
    -1,
    1
  );
  const kneeFlexRad = clamp(Math.acos(cosKnee), minKnee, maxKnee);

  // Thigh vector in character space (rest leg points along -Y)
  const tx = kneeX - input.hip.x;
  const ty = kneeY - input.hip.y;
  const tz = kneeZ - input.hip.z;

  // In Three.js right-handed coordinates (+Z forward, -Y down):
  // Rotating a -Y bone by negative X swings it toward +Z (forward hip flexion).
  // hipPitchRad = -atan2(tz, -ty)
  const hipPitchRad = clamp(-Math.atan2(tz, -ty), -1.78, 1.05);
  const sagittalLen = Math.hypot(-ty, tz) || 1e-5;
  const hipRollRad = clamp(Math.atan2(tx, sagittalLen), -0.58, 0.58);

  return {
    hip: { x: input.hip.x, y: input.hip.y, z: input.hip.z },
    knee: { x: kneeX, y: kneeY, z: kneeZ },
    ankle: { x: ankleX, y: ankleY, z: ankleZ },
    hipPitchRad,
    hipRollRad,
    kneeFlexRad,
    wasClamped,
    pelvisDropNeeded,
  };
}

/**
 * Computes physiological foot pitch and roll from a ground surface normal
 * expressed in world space, rotated into character-local frame by characterYaw.
 */
export function computeFootSurfaceAlignment(
  normalX: number,
  normalY: number,
  normalZ: number,
  characterYawRad: number
): FootSurfaceOrientation {
  const cosY = Math.cos(characterYawRad);
  const sinY = Math.sin(characterYawRad);

  // Rotate world normal into character-local frame (character faces local +Z)
  const localNX = normalX * cosY - normalZ * sinY;
  const localNY = Math.max(0.15, normalY);
  const localNZ = normalX * sinY + normalZ * cosY;

  // On an uphill slope (+Z goes up), surface normal tilts toward -Z (localNZ < 0).
  // Foot toes must angle upward (negative X rotation in Three.js) => pitch = atan2(localNZ, localNY).
  const pitchRad = clamp(Math.atan2(localNZ, localNY), -0.68, 0.68);
  const rollRad = clamp(-Math.atan2(localNX, localNY), -0.36, 0.36);

  return { pitchRad, rollRad };
}

/**
 * Enforces ankle physiological joint limits when combining surface slope
 * alignment with heel-strike / toe-off roll.
 */
export function clampAnkleAngles(
  pitchRad: number,
  rollRad: number
): FootSurfaceOrientation {
  return {
    pitchRad: clamp(pitchRad, -0.78, 0.68),
    rollRad: clamp(rollRad, -0.38, 0.38),
  };
}
