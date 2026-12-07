import * as THREE from 'three';

export type FacialExpressionId = 'neutral' | 'sonrisa' | 'duda' | 'preocupacion';

export type MouthVisemeId = 'manual' | 'closed_mpb' | 'open_a' | 'wide_ei' | 'round_ou';

/**
 * Complete, framework-agnostic facial state for Pedro.
 * Designed so the exact same state object and `applyFacialStateToPedro()`
 * function can be reused directly inside ANIMA 3D STUDIO.
 */
export interface PedroFacialState {
  /** Coordinated jaw + lower-lip opening [0 = closed, 1 = maximum cartoon open] */
  jawOpen: number;
  /** Horizontal mouth shape [-1 = narrow/pursed O/U, 0 = neutral, +1 = stretched E/I] */
  lipStretch: number;
  /** Forward lip rounding / funneling [0 = neutral, 1 = rounded O/U] */
  lipRound: number;
  /** Mouth corner elevation [-1 = empathetic downturn, 0 = neutral, +1 = warm smile] */
  smile: number;
  /** Subtle upper-lip lift [-0.2..1] carrying the anchored mustache naturally */
  upperLipLift: number;
  /** Left eyebrow vertical raise [-1 = lowered, 0 = neutral, +1 = raised] */
  browRaiseL: number;
  /** Right eyebrow vertical raise [-1 = lowered, 0 = neutral, +1 = raised] */
  browRaiseR: number;
  /** Left eyebrow tilt [-1 = inner-up worried/sad, 0 = neutral, +1 = inner-down focused] */
  browTiltL: number;
  /** Right eyebrow tilt [-1 = inner-up worried/sad, 0 = neutral, +1 = inner-down focused] */
  browTiltR: number;
  /** Horizontal eye gaze [-1 = Pedro's right / viewer left, +1 = Pedro's left / viewer right] */
  gazeX: number;
  /** Vertical eye gaze [-1 = down, +1 = up] */
  gazeY: number;
  /** Eyelid closure [0 = open, 1 = fully closed] */
  blink: number;
  /** Gentle lower-lid smile warmth / squint [0..1] */
  eyeSquint: number;
}

export interface FacialExpressionMeta {
  id: FacialExpressionId;
  label: string;
  shortLabel: string;
  description: string;
  state: PedroFacialState;
}

export interface MouthVisemeMeta {
  id: Exclude<MouthVisemeId, 'manual'>;
  label: string;
  shortLabel: string;
  phonemes: string;
  mouth: Pick<PedroFacialState, 'jawOpen' | 'lipStretch' | 'lipRound' | 'upperLipLift'>;
}

export interface ManualFacialOverrides {
  viseme: MouthVisemeId;
  /** Additive / direct manual jaw opening [0..1] */
  jawOpen: number;
  /** Manual brow raise offset [-1..1] */
  browOffset: number;
  /** Manual smile offset [-1..1] */
  smileOffset: number;
  /** Gaze horizontal [-1..1] */
  gazeX: number;
  /** Gaze vertical [-1..1] */
  gazeY: number;
  /** Manual blink [0..1] */
  blink: number;
}

export interface PedroFacialJoints {
  /** Articulated eyeball pivots (reusing sclera + iris inside eye sockets) */
  eyeBallL: THREE.Group;
  eyeBallR: THREE.Group;
  /** Existing eyelid pivots reused for blinking + squint + gaze follow */
  upperLidL: THREE.Group;
  lowerLidL: THREE.Group;
  upperLidR: THREE.Group;
  lowerLidR: THREE.Group;
  /** Articulated eyebrow pivots centered on each brow */
  browL: THREE.Group;
  browR: THREE.Group;
  /** Upper lip rig with Pedro's sculpted mustache anchored directly as a child */
  upperLipRig: THREE.Group;
  /** Mustache group anchored inside upperLipRig for subtle secondary follow-through */
  mustacheAnchor: THREE.Group;
  /** Coordinated jaw pivot rotating chin, lower lip, lower teeth, and tongue together */
  jawPivot: THREE.Group;
  /** Lower lip rig mounted inside jawPivot */
  lowerLipRig: THREE.Group;
  /** Left and right mouth corners bridging upper & lower lips smoothly */
  mouthCornerL: THREE.Group;
  mouthCornerR: THREE.Group;
  /** Upper teeth arch tucked behind upper lip */
  upperTeeth: THREE.Group;
  /** Lower teeth + tongue mounted inside jawPivot */
  lowerTeeth: THREE.Group;
  /** Mobile tongue mesh inside lowerTeeth for L/T/D/N/R/Ñ visemes */
  tongueMesh?: THREE.Mesh;
  /** Subtle left & right cheek cushions for smile warmth & cheek puff gestures */
  cheekL?: THREE.Mesh;
  cheekR?: THREE.Mesh;
  /** Dark matte inner mouth cavity backing */
  mouthCavity: THREE.Mesh;
  /** Subtle closed-mouth parting line that fades away cleanly as jaw opens */
  smileLine: THREE.Mesh;
  /** Base local positions captured at rig build time so all transforms are deterministic */
  baseTransforms: {
    browLPos: [number, number, number];
    browRPos: [number, number, number];
    upperLipPos: [number, number, number];
    lowerLipPos: [number, number, number];
    cornerLPos: [number, number, number];
    cornerRPos: [number, number, number];
    upperTeethPos: [number, number, number];
    cavityPos: [number, number, number];
    cheekLPos?: [number, number, number];
    cheekRPos?: [number, number, number];
  };
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function createNeutralFacialState(): PedroFacialState {
  return {
    jawOpen: 0,
    lipStretch: 0,
    lipRound: 0,
    smile: 0.14,
    upperLipLift: 0,
    browRaiseL: 0,
    browRaiseR: 0,
    browTiltL: 0,
    browTiltR: 0,
    gazeX: 0,
    gazeY: 0,
    blink: 0,
    eyeSquint: 0.04,
  };
}

export function createDefaultManualOverrides(): ManualFacialOverrides {
  return {
    viseme: 'manual',
    jawOpen: 0,
    browOffset: 0,
    smileOffset: 0,
    gazeX: 0,
    gazeY: 0,
    blink: 0,
  };
}

export const FACIAL_EXPRESSION_ORDER: readonly FacialExpressionId[] = [
  'neutral',
  'sonrisa',
  'duda',
  'preocupacion',
] as const;

export const FACIAL_EXPRESSION_PRESETS: Record<FacialExpressionId, FacialExpressionMeta> = {
  neutral: {
    id: 'neutral',
    label: 'Neutral',
    shortLabel: 'Neutral',
    description: 'Expresión serena y cercana en reposo',
    state: createNeutralFacialState(),
  },
  sonrisa: {
    id: 'sonrisa',
    label: 'Sonrisa amable',
    shortLabel: 'Sonrisa',
    description: 'Sonrisa cálida con cejas relajadas y ojos expresivos',
    state: {
      jawOpen: 0,
      lipStretch: 0.48,
      lipRound: 0,
      smile: 0.96,
      upperLipLift: 0.12,
      browRaiseL: 0.26,
      browRaiseR: 0.26,
      browTiltL: -0.06,
      browTiltR: -0.06,
      gazeX: 0,
      gazeY: 0.04,
      blink: 0,
      eyeSquint: 0.36,
    },
  },
  duda: {
    id: 'duda',
    label: 'Duda',
    shortLabel: 'Duda',
    description: 'Ceja asimétrica, gesto inquisitivo y mirada lateral suave',
    state: {
      jawOpen: 0,
      lipStretch: -0.22,
      lipRound: 0.22,
      smile: -0.24,
      upperLipLift: 0.02,
      browRaiseL: 0.74,
      browRaiseR: -0.28,
      browTiltL: -0.18,
      browTiltR: 0.44,
      gazeX: 0.34,
      gazeY: 0.12,
      blink: 0,
      eyeSquint: 0.08,
    },
  },
  preocupacion: {
    id: 'preocupacion',
    label: 'Preocupación',
    shortLabel: 'Preocupación',
    description: 'Expresión empática y comprensiva con cejas inclinadas',
    state: {
      jawOpen: 0,
      lipStretch: -0.12,
      lipRound: 0.08,
      smile: -0.68,
      upperLipLift: 0.0,
      browRaiseL: 0.28,
      browRaiseR: 0.28,
      browTiltL: -0.84,
      browTiltR: -0.84,
      gazeX: 0,
      gazeY: -0.06,
      blink: 0,
      eyeSquint: 0.14,
    },
  },
};

export const MOUTH_VISEME_ORDER: readonly Exclude<MouthVisemeId, 'manual'>[] = [
  'closed_mpb',
  'open_a',
  'wide_ei',
  'round_ou',
] as const;

export const MOUTH_VISEME_PRESETS: Record<Exclude<MouthVisemeId, 'manual'>, MouthVisemeMeta> = {
  closed_mpb: {
    id: 'closed_mpb',
    label: 'Cerrada (M/P/B)',
    shortLabel: 'M / P / B',
    phonemes: 'M/P/B',
    mouth: {
      jawOpen: 0.0,
      lipStretch: -0.06,
      lipRound: 0.08,
      upperLipLift: -0.08,
    },
  },
  open_a: {
    id: 'open_a',
    label: 'Abierta (A)',
    shortLabel: 'Abierta A',
    phonemes: 'A',
    mouth: {
      jawOpen: 0.92,
      lipStretch: 0.1,
      lipRound: 0.08,
      upperLipLift: 0.36,
    },
  },
  wide_ei: {
    id: 'wide_ei',
    label: 'Estirada (E/I)',
    shortLabel: 'Estirada E/I',
    phonemes: 'E/I',
    mouth: {
      jawOpen: 0.36,
      lipStretch: 0.88,
      lipRound: 0.0,
      upperLipLift: 0.26,
    },
  },
  round_ou: {
    id: 'round_ou',
    label: 'Redondeada (O/U)',
    shortLabel: 'Redonda O/U',
    phonemes: 'O/U',
    mouth: {
      jawOpen: 0.48,
      lipStretch: -0.82,
      lipRound: 0.95,
      upperLipLift: 0.16,
    },
  },
};

export interface AudioLipSyncSample {
  /** Smoothed audio-driven jaw opening [0..1] */
  jawOpen: number;
  /** Subtle lip stretch [-0.35..0.35] from speech cadence/brightness */
  lipStretch: number;
  /** Subtle lip rounding [0..0.45] for rounded vowel cadence */
  lipRound: number;
  /** Whether audio playback is actively driving the mouth */
  active: boolean;
}

/**
 * Pure composition helper combining:
 * 1. Selected expression preset (Neutral, Sonrisa amable, Duda, Preocupación)
 * 2. Optional manual viseme & facial overrides
 * 3. Live audio lip-sync sample (if audio is playing)
 * 4. Automatic pose blink (from Relaxed pose)
 */
export function composeFacialState(
  expressionId: FacialExpressionId,
  overrides: ManualFacialOverrides,
  audioSample?: AudioLipSyncSample | null,
  autoBlink = 0
): PedroFacialState {
  const base = FACIAL_EXPRESSION_PRESETS[expressionId].state;

  let jawOpen = base.jawOpen;
  let lipStretch = base.lipStretch;
  let lipRound = base.lipRound;
  let upperLipLift = base.upperLipLift;

  if (audioSample && audioSample.active) {
    // When audio is playing, keep the selected expression's brows/smile/gaze intact,
    // while smoothly driving the mouth from the smoothed audio volume envelope.
    // During silent pauses (audioSample.jawOpen === 0), return mouth cleanly to closed rest.
    const speakingJaw = clamp(audioSample.jawOpen, 0, 1);
    jawOpen = speakingJaw;
    const speechFactor = clamp(speakingJaw * 1.4, 0, 1);
    lipStretch = clamp(base.lipStretch * 0.55 + audioSample.lipStretch * speechFactor, -1, 1);
    lipRound = clamp(base.lipRound * 0.4 + audioSample.lipRound * speechFactor, 0, 1);
    upperLipLift = clamp(base.upperLipLift * 0.5 + speakingJaw * 0.34, -0.2, 1);
  } else if (overrides.viseme !== 'manual') {
    const vis = MOUTH_VISEME_PRESETS[overrides.viseme].mouth;
    jawOpen = clamp(Math.max(vis.jawOpen, overrides.jawOpen), 0, 1);
    if (overrides.viseme === 'closed_mpb') {
      jawOpen = clamp(overrides.jawOpen, 0, 1);
    }
    lipStretch = vis.lipStretch;
    lipRound = vis.lipRound;
    upperLipLift = clamp(vis.upperLipLift + jawOpen * 0.12, -0.2, 1);
  } else {
    jawOpen = clamp(Math.max(base.jawOpen, overrides.jawOpen), 0, 1);
    upperLipLift = clamp(base.upperLipLift + jawOpen * 0.28, -0.2, 1);
  }

  const smile = clamp(base.smile + overrides.smileOffset, -1, 1);
  const browRaiseL = clamp(base.browRaiseL + overrides.browOffset, -1, 1);
  const browRaiseR = clamp(base.browRaiseR + overrides.browOffset, -1, 1);
  const gazeX = clamp(base.gazeX + overrides.gazeX, -1, 1);
  const gazeY = clamp(base.gazeY + overrides.gazeY, -1, 1);
  const blink = clamp(Math.max(base.blink, overrides.blink, autoBlink), 0, 1);

  return {
    jawOpen,
    lipStretch,
    lipRound,
    smile,
    upperLipLift,
    browRaiseL,
    browRaiseR,
    browTiltL: base.browTiltL,
    browTiltR: base.browTiltR,
    gazeX,
    gazeY,
    blink,
    eyeSquint: clamp(base.eyeSquint + Math.max(0, smile) * 0.12, 0, 1),
  };
}

/**
 * Smooth frame-rate-independent exponential interpolation between two facial states.
 * Guarantees silky transitions between Neutral, Sonrisa amable, Duda, and Preocupación.
 */
export function dampFacialState(
  current: PedroFacialState,
  target: PedroFacialState,
  dtSec: number,
  lambda = 11.5
): PedroFacialState {
  const safeDt = Math.max(0, Math.min(0.25, dtSec));
  const alpha = 1 - Math.exp(-lambda * safeDt);
  const lerp = (a: number, b: number) => {
    const next = a + (b - a) * alpha;
    return Math.abs(next - b) < 1e-4 ? b : next;
  };

  return {
    jawOpen: lerp(current.jawOpen, target.jawOpen),
    lipStretch: lerp(current.lipStretch, target.lipStretch),
    lipRound: lerp(current.lipRound, target.lipRound),
    smile: lerp(current.smile, target.smile),
    upperLipLift: lerp(current.upperLipLift, target.upperLipLift),
    browRaiseL: lerp(current.browRaiseL, target.browRaiseL),
    browRaiseR: lerp(current.browRaiseR, target.browRaiseR),
    browTiltL: lerp(current.browTiltL, target.browTiltL),
    browTiltR: lerp(current.browTiltR, target.browTiltR),
    gazeX: lerp(current.gazeX, target.gazeX),
    gazeY: lerp(current.gazeY, target.gazeY),
    blink: lerp(current.blink, target.blink),
    eyeSquint: lerp(current.eyeSquint, target.eyeSquint),
  };
}

export function isFacialStateSettled(a: PedroFacialState, b: PedroFacialState, eps = 0.0015): boolean {
  return (
    Math.abs(a.jawOpen - b.jawOpen) < eps &&
    Math.abs(a.lipStretch - b.lipStretch) < eps &&
    Math.abs(a.lipRound - b.lipRound) < eps &&
    Math.abs(a.smile - b.smile) < eps &&
    Math.abs(a.upperLipLift - b.upperLipLift) < eps &&
    Math.abs(a.browRaiseL - b.browRaiseL) < eps &&
    Math.abs(a.browRaiseR - b.browRaiseR) < eps &&
    Math.abs(a.browTiltL - b.browTiltL) < eps &&
    Math.abs(a.browTiltR - b.browTiltR) < eps &&
    Math.abs(a.gazeX - b.gazeX) < eps &&
    Math.abs(a.gazeY - b.gazeY) < eps &&
    Math.abs(a.blink - b.blink) < eps &&
    Math.abs(a.eyeSquint - b.eyeSquint) < eps
  );
}

/**
 * Standalone ANIMA-ready function that applies a `PedroFacialState` directly to Pedro's facial joints.
 * Coordinates:
 * - Jaw rotation + lower lip + lower teeth/tongue drop
 * - Upper lip lift & stretch with Pedro's sculpted mustache rigidly anchored to upperLipRig
 * - Mouth corners bridging upper/lower lips cleanly without gaps at max jaw opening
 * - Inner teeth & dark oral cavity reveal
 * - Expressive eyebrows (independent height & tilt for Neutral, Sonrisa, Duda, Preocupación)
 * - Eye gaze (eyeball rotation + subtle upper-lid gaze follow) and blinking/squinting
 */
export function applyFacialStateToPedro(
  joints: PedroFacialJoints,
  rawState: PedroFacialState
): void {
  const jawOpen = clamp(rawState.jawOpen, 0, 1);
  const lipStretch = clamp(rawState.lipStretch, -1, 1);
  const lipRound = clamp(rawState.lipRound, 0, 1);
  const smile = clamp(rawState.smile, -1, 1);
  const upperLipLift = clamp(rawState.upperLipLift, -0.2, 1);
  const browRaiseL = clamp(rawState.browRaiseL, -1, 1);
  const browRaiseR = clamp(rawState.browRaiseR, -1, 1);
  const browTiltL = clamp(rawState.browTiltL, -1, 1);
  const browTiltR = clamp(rawState.browTiltR, -1, 1);
  const gazeX = clamp(rawState.gazeX, -1, 1);
  const gazeY = clamp(rawState.gazeY, -1, 1);
  const blink = clamp(rawState.blink, 0, 1);
  const eyeSquint = clamp(rawState.eyeSquint, 0, 1);

  const base = joints.baseTransforms;

  // -------------------------------------------------------------------------
  // 1. EYE GAZE & BLINKING / SQUINT (reusing existing eyelid pivots cleanly)
  // -------------------------------------------------------------------------
  const eyeYaw = gazeX * 0.27;
  const eyePitch = -gazeY * 0.19;
  joints.eyeBallL.rotation.set(eyePitch, eyeYaw, 0);
  joints.eyeBallR.rotation.set(eyePitch, eyeYaw, 0);

  // Upper eyelids gently follow downward gaze & close cleanly during blink
  const gazeLidDrop = Math.max(0, -gazeY) * 0.16;
  const worryLidSoften = Math.max(0, -browTiltL) * 0.08;
  const upperOpenAngle = -0.58 + gazeLidDrop + worryLidSoften;
  const lowerOpenAngle = 0.36 - eyeSquint * 0.14;

  const upperAngle = THREE.MathUtils.lerp(upperOpenAngle, 0.56, blink);
  const lowerAngle = THREE.MathUtils.lerp(lowerOpenAngle, -0.10, blink);
  joints.upperLidL.rotation.x = upperAngle;
  joints.upperLidR.rotation.x = upperAngle;
  joints.lowerLidL.rotation.x = lowerAngle;
  joints.lowerLidR.rotation.x = lowerAngle;

  // -------------------------------------------------------------------------
  // 2. EYEBROWS (soft cartoon vertical travel + inner-brow tilt)
  // -------------------------------------------------------------------------
  // +X is Pedro's LEFT side (viewer's right in front view).
  // For Left brow (+X), negative Z rotation tilts inner end UP (worried/empathetic).
  // For Right brow (-X), positive Z rotation tilts inner end UP (worried/empathetic).
  joints.browL.position.set(
    base.browLPos[0] - Math.max(0, browTiltL) * 0.0022,
    base.browLPos[1] + browRaiseL * 0.0092,
    base.browLPos[2] + Math.max(0, browRaiseL) * 0.0012
  );
  joints.browL.rotation.set(0, 0, browTiltL * 0.24);

  joints.browR.position.set(
    base.browRPos[0] + Math.max(0, browTiltR) * 0.0022,
    base.browRPos[1] + browRaiseR * 0.0092,
    base.browRPos[2] + Math.max(0, browRaiseR) * 0.0012
  );
  joints.browR.rotation.set(0, 0, -browTiltR * 0.24);

  // -------------------------------------------------------------------------
  // 3. UPPER LIP + ANCHORED MUSTACHE
  // -------------------------------------------------------------------------
  // Width narrows for O/U rounding and widens for E/I stretch and smiles.
  const mouthWidthScale = clamp(1 + lipStretch * 0.20 + smile * 0.09 - lipRound * 0.22, 0.68, 1.26);
  const lipForwardPush = lipRound * 0.0065 - Math.max(0, lipStretch) * 0.0016;
  const upperLiftY = upperLipLift * 0.0046 + Math.max(0, smile) * 0.0018;

  joints.upperLipRig.position.set(
    base.upperLipPos[0],
    base.upperLipPos[1] + upperLiftY,
    base.upperLipPos[2] + lipForwardPush
  );
  joints.upperLipRig.scale.set(
    mouthWidthScale,
    1 + lipRound * 0.14 - Math.max(0, lipStretch) * 0.05,
    1 + lipRound * 0.24
  );
  // Subtle tilt so upper lip arches gently on smile & softens on worry
  joints.upperLipRig.rotation.set(-lipRound * 0.12 - upperLipLift * 0.08, 0, 0);

  // Mustache stays anchored on upperLipRig with tiny cartoon follow-through tilt
  joints.mustacheAnchor.rotation.set(
    -upperLipLift * 0.07 + lipRound * 0.06,
    0,
    0
  );
  joints.mustacheAnchor.position.set(
    0,
    Math.max(0, smile) * 0.0014 - Math.max(0, -smile) * 0.0008,
    0
  );

  // -------------------------------------------------------------------------
  // 4. COORDINATED JAW + LOWER LIP + LOWER TEETH / TONGUE
  // -------------------------------------------------------------------------
  // Soft rounded cartoon jaw rotation around anatomical hinge (max ~15.5 deg)
  const jawAngleX = jawOpen * 0.27;
  joints.jawPivot.rotation.set(jawAngleX, 0, 0);
  // Slight subtle downward translation at hinge so chin drops cleanly without receding too far
  joints.jawPivot.position.y = -jawOpen * 0.0042;
  joints.jawPivot.position.z = -jawOpen * 0.0015;

  const lowerLipYOffset = -jawOpen * 0.0022 + Math.max(0, -smile) * 0.001;
  const lowerLipZOffset = lipForwardPush * 0.92 + jawOpen * 0.0015;
  joints.lowerLipRig.position.set(
    base.lowerLipPos[0],
    base.lowerLipPos[1] + lowerLipYOffset,
    base.lowerLipPos[2] + lowerLipZOffset
  );
  joints.lowerLipRig.scale.set(
    clamp(mouthWidthScale * (1 - jawOpen * 0.06), 0.65, 1.24),
    1 + lipRound * 0.16,
    1 + lipRound * 0.22
  );
  joints.lowerLipRig.rotation.set(lipRound * 0.10 - smile * 0.06, 0, 0);

  // -------------------------------------------------------------------------
  // 5. MOUTH CORNERS (bridging upper & lower lips cleanly on smile, frown, O/U, A)
  // -------------------------------------------------------------------------
  const cornerX = base.cornerLPos[0] * mouthWidthScale;
  const cornerY =
    base.cornerLPos[1] +
    smile * 0.0052 -
    jawOpen * 0.0072 +
    upperLiftY * 0.32;
  const cornerZ =
    base.cornerLPos[2] +
    lipForwardPush * 0.72 -
    Math.max(0, smile) * 0.0024 -
    Math.max(0, lipStretch) * 0.0018;
  const cornerVerticalScale = 1 + jawOpen * 0.42;

  joints.mouthCornerL.position.set(cornerX, cornerY, cornerZ);
  joints.mouthCornerL.scale.set(1, cornerVerticalScale, 1);

  joints.mouthCornerR.position.set(-cornerX, cornerY, cornerZ);
  joints.mouthCornerR.scale.set(1, cornerVerticalScale, 1);

  // -------------------------------------------------------------------------
  // 6. INNER MOUTH CAVITY, TEETH & CLOSED SMILE LINE
  // -------------------------------------------------------------------------
  const openReveal = clamp((jawOpen - 0.04) / 0.16, 0, 1);
  joints.mouthCavity.visible = openReveal > 0.01;
  joints.mouthCavity.position.set(
    base.cavityPos[0],
    base.cavityPos[1] - jawOpen * 0.0075,
    base.cavityPos[2] + lipForwardPush * 0.24
  );
  joints.mouthCavity.scale.set(
    clamp(mouthWidthScale * 0.90, 0.56, 1.12),
    clamp(0.18 + jawOpen * 1.02, 0.18, 1.18),
    1
  );

  // Upper teeth appear cleanly beneath upper lip when mouth opens (A, E/I, active speech)
  joints.upperTeeth.visible = openReveal > 0.06;
  joints.upperTeeth.position.set(
    base.upperTeethPos[0],
    base.upperTeethPos[1] + upperLiftY * 0.18,
    base.upperTeethPos[2] + lipForwardPush * 0.28
  );
  joints.upperTeeth.scale.set(clamp(0.86 + lipStretch * 0.12 - lipRound * 0.28, 0.56, 1.02), 1, 1);

  // Lower teeth & tongue visible inside jaw cavity when jaw opens noticeably
  joints.lowerTeeth.visible = openReveal > 0.18;

  // Closed parting line visible at rest / M/P/B and hidden cleanly as soon as mouth parts
  joints.smileLine.visible = jawOpen < 0.055;
  joints.smileLine.position.set(0, smile * 0.0024, lipForwardPush * 0.65);
  joints.smileLine.scale.set(mouthWidthScale, 1 + Math.max(0, smile) * 0.28, 1);
}
