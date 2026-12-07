import * as THREE from 'three';
import type {
  HerpBehaviorId,
  HerpTrajectoryPoint,
  ReptileAnimationId,
  ReptileConfig,
} from './ReptileConfig';
import { findReptileSpecies } from './ReptileCatalog';
import type { ReptileMaterialBundle } from './ReptileMaterials';

export interface SerpentineSample {
  /** Spine joint points from head-neck base (index 0) to tail tip (index N-1), strictly preserving arc length */
  spinePoints: THREE.Vector3[];
  /** Tangent direction at each spine node (pointing forward toward head) */
  tangents: THREE.Vector3[];
  /** Total measured arc length in meters */
  measuredLength: number;
  /** Target configured length in meters */
  targetLength: number;
  /** Head jaw open angle in radians */
  jawOpenRad: number;
  /** Forked tongue extension [0..1] */
  tongueExtension: number;
  /** Forked tongue vertical flick offset */
  tongueFlick: number;
  /** Cobra hood deployment factor [0..1] */
  hoodFlare: number;
  /** Rattlesnake rattle vibration intensity [0..1] */
  rattleShake: number;
  /** Head pitch & yaw accent in radians */
  headPitch: number;
  headYaw: number;
}

export interface SerpentineRigHandle {
  group: THREE.Group;
  jointMarkersGroup: THREE.Group;
  evaluateAtTime: (
    animation: ReptileAnimationId,
    timeSec: number,
    behavior: HerpBehaviorId
  ) => SerpentineSample;
  setOutline: (enabled: boolean) => void;
  setJointMarkersVisible: (visible: boolean) => void;
  getHeadWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

export const SERPENTINE_SEGMENTS = 28;
const RING_SIDES = 10;

const _tangent = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _lookMat = new THREE.Matrix4();

/**
 * Normalizes a spine polyline so that the arc length between consecutive points
 * strictly preserves the configured snake body length — zero stretching, zero compression,
 * and zero segment gaps!
 */
export function enforceConstantSpineLength(
  points: THREE.Vector3[],
  targetTotalLength: number
): number {
  const n = points.length;
  if (n < 2) return 0;
  const segLen = targetTotalLength / (n - 1);

  for (let i = 1; i < n; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    const dz = curr.z - prev.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < 1e-6) {
      curr.set(prev.x, prev.y, prev.z - segLen);
    } else {
      const inv = segLen / d;
      curr.set(prev.x + dx * inv, prev.y + dy * inv, prev.z + dz * inv);
    }
  }

  let measured = 0;
  for (let i = 1; i < n; i++) {
    measured += points[i].distanceTo(points[i - 1]);
  }
  return measured;
}

/**
 * Pure deterministic evaluator of serpentine locomotion, coiling, defensive hood rearing,
 * sidewinding, rectilinear creeping, and smooth 3D Catmull-Rom trajectory following at any `timeSec`.
 */
export function evaluateSerpentinePose(
  config: ReptileConfig,
  animation: ReptileAnimationId,
  timeSec: number,
  behavior: HerpBehaviorId = config.behavior
): SerpentineSample {
  const sp = findReptileSpecies(config.species);
  const bodyScale = config.anatomy.overallSize;
  const targetLength =
    sp.baseLengthMeters *
    bodyScale *
    (0.68 + 0.32 * config.anatomy.bodyLength) *
    (0.84 + 0.16 * config.anatomy.tailLength);
  const baseRadius = 0.032 * bodyScale * config.anatomy.bodyWidth * config.anatomy.build;

  // Behavior modifiers (biological animal posture only)
  const alertLift =
    behavior === 'defensivo'
      ? 0.34
      : behavior === 'alerta'
        ? 0.2
        : behavior === 'curioso'
          ? 0.14
          : behavior === 'buscando_alimento'
            ? 0.06
            : behavior === 'tomando_sol' || behavior === 'descansando'
              ? 0.0
              : 0.04;

  const isCobra = sp.hasHood;
  const isRattlesnake = sp.hasRattle;

  let jawOpenRad = 0.02;
  let tongueExtension = 0;
  let tongueFlick = 0;
  let hoodFlare = isCobra && behavior === 'defensivo' ? 0.85 : isCobra && behavior === 'alerta' ? 0.45 : 0.08;
  let rattleShake = isRattlesnake && (behavior === 'defensivo' || behavior === 'alerta') ? 0.85 : 0;
  let headPitch = 0;
  let headYaw = 0;

  // Periodic natural tongue flick in exploration/slithering/alert modes
  const flickCycle = timeSec % 2.4;
  if (
    animation === 'lengua_bifida' ||
    animation === 'explorar' ||
    animation === 'ondulacion_lateral' ||
    behavior === 'curioso' ||
    behavior === 'buscando_alimento'
  ) {
    const activeWindow = animation === 'lengua_bifida' ? 1.15 : 0.48;
    if (flickCycle < activeWindow) {
      const p = flickCycle / activeWindow;
      tongueExtension = Math.sin(p * Math.PI);
      tongueFlick = Math.sin(timeSec * 36) * 0.26 * tongueExtension;
    }
  }

  const rawPoints: THREE.Vector3[] = [];
  const n = SERPENTINE_SEGMENTS;
  const segLen = targetLength / (n - 1);

  // Build optional Catmull-Rom 3D trajectory if defined
  const trajPts: HerpTrajectoryPoint[] =
    config.trajectory && config.trajectory.length >= 2
      ? config.trajectory
      : [
          { x: -0.9, y: 0, z: -0.4 },
          { x: -0.25, y: 0, z: 0.35 },
          { x: 0.45, y: 0, z: -0.2 },
          { x: 1.05, y: 0, z: 0.25 },
        ];
  const curve = new THREE.CatmullRomCurve3(
    trajPts.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
    false
  );
  const curveLength = Math.max(0.5, curve.getLength());

  if (animation === 'enrollamiento') {
    // Coiled spiral resting on ground with smooth rear-up head at center
    const coilPhase = 0.5 - 0.5 * Math.cos(Math.min(1, (timeSec % 4.0) / 2.4) * Math.PI);
    const coilTight = 0.58 + 0.42 * coilPhase;
    const baseCoilRadius = 0.14 * bodyScale * config.anatomy.bodyWidth;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1); // 0 = head, 1 = tail
      if (u < 0.24) {
        // S-shaped raised neck ready to strike
        const k = 1 - u / 0.24;
        const lift = baseRadius + (0.14 + 0.16 * coilTight + alertLift * 0.4) * Math.pow(k, 1.15);
        const sCurveX = Math.sin(k * Math.PI * 1.15) * 0.08 * bodyScale + Math.sin(timeSec * 2.2) * 0.025 * k;
        const z = 0.08 * bodyScale + k * 0.16 * bodyScale;
        rawPoints.push(new THREE.Vector3(sCurveX, lift, z));
      } else {
        const spiralU = (u - 0.24) / 0.76;
        const theta = spiralU * Math.PI * (3.2 + 0.8 * coilTight);
        const rad = baseCoilRadius + spiralU * 0.17 * bodyScale;
        const y = baseRadius + (spiralU > 0.86 && isRattlesnake ? (spiralU - 0.86) * 0.85 : 0);
        rawPoints.push(new THREE.Vector3(Math.cos(theta) * rad, y, Math.sin(theta) * rad));
      }
    }
    if (isRattlesnake) rattleShake = Math.max(rattleShake, 0.95);
    if (isCobra) hoodFlare = Math.max(hoodFlare, 0.82);
    headPitch = -0.1;
  } else if (
    animation === 'postura_defensiva' ||
    animation === 'despliegue_capucha' ||
    animation === 'elevacion_cabeza'
  ) {
    // Classic reared-up defensive S-posture (iconic cobra hood or rattlesnake strike coil)
    const sway = Math.sin(timeSec * 2.4) * 0.065 * bodyScale;
    const strikePulse =
      animation === 'postura_defensiva' ? Math.max(0, Math.sin(timeSec * 2.1 - 0.8)) * 0.08 : 0;
    const rearHeight =
      (isCobra ? 0.44 : 0.28) * bodyScale * (animation === 'elevacion_cabeza' ? 0.82 : 1.0);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      if (u < 0.36) {
        const k = 1 - u / 0.36; // 1 at head, 0 at ground transition
        const y = baseRadius + rearHeight * Math.sin(k * Math.PI * 0.5);
        const z = 0.12 * bodyScale + Math.sin(k * Math.PI * 0.75) * 0.14 * bodyScale + strikePulse * k;
        const x = sway * k + Math.sin(k * Math.PI * 1.2) * 0.04 * bodyScale;
        rawPoints.push(new THREE.Vector3(x, y, z));
      } else {
        const groundU = (u - 0.36) / 0.64;
        const theta = groundU * Math.PI * 2.55;
        const rad = (0.14 + groundU * 0.16) * bodyScale;
        const rattleLift = isRattlesnake && groundU > 0.84 ? (groundU - 0.84) * 1.15 * bodyScale : 0;
        rawPoints.push(
          new THREE.Vector3(
            Math.cos(theta) * rad,
            baseRadius + rattleLift,
            Math.sin(theta) * rad - 0.04 * bodyScale
          )
        );
      }
    }
    if (isCobra) hoodFlare = animation === 'elevacion_cabeza' ? 0.55 : 1.0;
    if (isRattlesnake) rattleShake = 1.0;
    if (animation === 'postura_defensiva') {
      jawOpenRad = 0.22 + 0.18 * Math.max(0, Math.sin(timeSec * 2.8));
    }
    headPitch = 0.08;
  } else if (animation === 'movimiento_lateral') {
    // Specialized sidewinding (rattlesnake desert locomotion): diagonal traveling wave with lifted arches
    const phase = timeSec * 4.2;
    const travelX = Math.sin(timeSec * 0.85) * 0.34;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const waveArg = u * Math.PI * 3.1 - phase;
      const diagZ = (0.45 - u) * targetLength * 0.62;
      const latX = travelX + Math.sin(waveArg) * 0.24 * bodyScale + (u - 0.5) * 0.22 * bodyScale;
      const archLift = Math.max(0, Math.cos(waveArg)) * 0.065 * bodyScale;
      const headLift = u < 0.12 ? (1 - u / 0.12) * 0.08 * bodyScale : 0;
      rawPoints.push(new THREE.Vector3(latX, baseRadius + archLift + headLift, diagZ));
    }
    if (isRattlesnake) rattleShake = 0.55;
  } else if (animation === 'desplazamiento_rectilineo') {
    // Straight-line muscular creeping (boa constrictor / heavy snakes) following smooth path gently
    const progress = ((timeSec * 0.14) % 1) * 0.35 + 0.45;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const sDist = Math.max(0, Math.min(1, progress - (u * targetLength * 0.55) / curveLength));
      const pt = curve.getPointAt(sDist);
      const bellyRipple = Math.max(0, Math.sin(u * Math.PI * 6 - timeSec * 5.2)) * 0.008 * bodyScale;
      const headLift = u < 0.1 ? (1 - u / 0.1) * (0.045 + alertLift * 0.25) * bodyScale : 0;
      rawPoints.push(new THREE.Vector3(pt.x, pt.y + baseRadius + bellyRipple + headLift, pt.z));
    }
  } else if (animation === 'ondulacion_lateral' || animation === 'explorar') {
    // Smooth lateral serpentine undulation along the 3D spline trajectory!
    const speed = animation === 'explorar' ? 0.16 : 0.24;
    const freq = animation === 'explorar' ? 3.2 : 4.8;
    const amp = (animation === 'explorar' ? 0.11 : 0.16) * bodyScale;
    const headCurveT = 0.38 + 0.58 * (0.5 + 0.5 * Math.sin(timeSec * speed * Math.PI));

    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const arcBack = (u * targetLength * 0.65) / curveLength;
      const t = Math.max(0.01, Math.min(0.99, headCurveT - arcBack * 0.72));
      const basePt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      _right.crossVectors(tan, _worldUp);
      if (_right.lengthSq() < 1e-4) _right.set(1, 0, 0);
      else _right.normalize();

      const wave = Math.sin(u * Math.PI * 3.2 - timeSec * freq) * amp * (0.35 + 0.65 * Math.sin(u * Math.PI));
      const lift =
        u < 0.16
          ? (1 - u / 0.16) * ((animation === 'explorar' ? 0.14 : 0.075) + alertLift * 0.35) * bodyScale
          : 0;
      rawPoints.push(
        new THREE.Vector3(
          basePt.x + _right.x * wave,
          basePt.y + baseRadius + lift,
          basePt.z + _right.z * wave
        )
      );
    }
    if (animation === 'explorar') {
      headYaw = Math.sin(timeSec * 2.1) * 0.36;
      headPitch = -0.06 + Math.sin(timeSec * 1.4) * 0.08;
    }
  } else {
    // Reposo, vibracion_cascabel, apertura_mandibula, lengua_bifida
    const breathe = Math.sin(timeSec * 1.8) * 0.008 * bodyScale;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const sCurve = Math.sin(u * Math.PI * 2.35) * 0.17 * bodyScale;
      const z = (0.42 - u) * targetLength * 0.78;
      let y = baseRadius + breathe * Math.sin(u * Math.PI);
      if (u < 0.2) {
        y += (1 - u / 0.2) * (0.05 + alertLift * 0.45) * bodyScale;
      }
      if (animation === 'vibracion_cascabel' && u > 0.78) {
        y += ((u - 0.78) / 0.22) * 0.22 * bodyScale;
      }
      rawPoints.push(new THREE.Vector3(sCurve, y, z));
    }
    if (animation === 'vibracion_cascabel') {
      rattleShake = 1.0;
    }
    if (animation === 'apertura_mandibula') {
      jawOpenRad = 0.14 + 0.58 * (0.5 - 0.5 * Math.cos(timeSec * 2.6));
      headPitch = -0.14 * jawOpenRad;
    }
    if (behavior === 'tomando_sol') {
      // Relaxed wide basking S-wave
      for (let i = 0; i < n; i++) {
        rawPoints[i].y = Math.min(rawPoints[i].y, baseRadius * 1.05);
      }
    }
  }

  // Strictly enforce exact configured body length!
  const measuredLength = enforceConstantSpineLength(rawPoints, targetLength);

  // Compute smooth forward tangents (pointing toward index 0 / head)
  const tangents: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const t = new THREE.Vector3();
    if (i === 0) {
      t.subVectors(rawPoints[0], rawPoints[1]);
    } else if (i === n - 1) {
      t.subVectors(rawPoints[n - 2], rawPoints[n - 1]);
    } else {
      t.subVectors(rawPoints[i - 1], rawPoints[i + 1]);
    }
    if (t.lengthSq() < 1e-8) {
      t.set(0, 0, 1);
    } else {
      t.normalize();
    }
    tangents.push(t);
  }

  return {
    spinePoints: rawPoints,
    tangents,
    measuredLength,
    targetLength,
    jawOpenRad,
    tongueExtension,
    tongueFlick,
    hoodFlare: isCobra ? hoodFlare : 0,
    rattleShake: isRattlesnake ? rattleShake : 0,
    headPitch,
    headYaw,
  };
}

/**
 * Builds a single continuous deformable tubular BufferGeometry for snakes so there are ZERO
 * gaps or disconnected bead/sphere artifacts while strictly preserving body length.
 */
export function createSerpentineRig(
  config: ReptileConfig,
  materials: ReptileMaterialBundle,
  options?: { outline?: boolean; castShadow?: boolean }
): SerpentineRigHandle {
  const sp = findReptileSpecies(config.species);
  const bodyScale = config.anatomy.overallSize;
  const baseRadius = 0.032 * bodyScale * config.anatomy.bodyWidth * config.anatomy.build;
  const tailThickness = config.anatomy.tailThickness;
  const headScale = config.anatomy.headSize * bodyScale;
  const outlineInit = options?.outline ?? config.outlineDefault;
  const castShadow = options?.castShadow ?? false;

  const group = new THREE.Group();
  group.name = `serpentine-rig-${config.species}`;

  // 1. Continuous deformable tubular body geometry (SERPENTINE_SEGMENTS rings x RING_SIDES)
  const ringCount = SERPENTINE_SEGMENTS;
  const vertCount = ringCount * (RING_SIDES + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let i = 0; i < ringCount; i++) {
    const v = i / (ringCount - 1);
    for (let s = 0; s <= RING_SIDES; s++) {
      const idx = i * (RING_SIDES + 1) + s;
      uvs[idx * 2] = s / RING_SIDES;
      uvs[idx * 2 + 1] = v * 4.0;
    }
  }
  for (let i = 0; i < ringCount - 1; i++) {
    for (let s = 0; s < RING_SIDES; s++) {
      const a = i * (RING_SIDES + 1) + s;
      const b = (i + 1) * (RING_SIDES + 1) + s;
      const c = (i + 1) * (RING_SIDES + 1) + (s + 1);
      const d = i * (RING_SIDES + 1) + (s + 1);
      // Outward-facing CCW winding so FrontSide shows scales and BackSide shows crisp outline rim
      indices.push(a, d, b, b, d, c);
    }
  }

  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  bodyGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  bodyGeo.setIndex(indices);

  const bodyMesh = new THREE.Mesh(bodyGeo, materials.body);
  bodyMesh.castShadow = castShadow;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Subtle back-face outline mesh sharing the deformed body geometry (scaled per-vertex along normal via small inflate)
  const outlinePositions = new Float32Array(vertCount * 3);
  const outlineGeo = new THREE.BufferGeometry();
  outlineGeo.setAttribute('position', new THREE.BufferAttribute(outlinePositions, 3));
  outlineGeo.setIndex(indices);
  const bodyOutlineMesh = new THREE.Mesh(outlineGeo, materials.outline);
  bodyOutlineMesh.visible = outlineInit;
  group.add(bodyOutlineMesh);

  // 2. Sculpted articulated Head + Hinged Jaw + Forked Tongue + Eyes
  const headPivot = new THREE.Group();
  headPivot.name = 'snake-head-pivot';
  group.add(headPivot);

  const outlineMeshes: THREE.Mesh[] = [bodyOutlineMesh];
  const addWithOutline = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos?: [number, number, number],
    scale?: [number, number, number],
    rot?: [number, number, number]
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    if (pos) mesh.position.set(...pos);
    if (scale) mesh.scale.set(...scale);
    if (rot) mesh.rotation.set(...rot);
    mesh.castShadow = castShadow;
    parent.add(mesh);

    const out = new THREE.Mesh(geo, materials.outline);
    out.position.copy(mesh.position);
    out.rotation.copy(mesh.rotation);
    out.scale.copy(mesh.scale).multiplyScalar(1.07);
    out.visible = outlineInit;
    parent.add(out);
    outlineMeshes.push(out);
    return mesh;
  };

  // Distinct species head silhouettes: triangular viper (rattlesnake), sleek hooded cobra, broad boa
  const skullWidth = sp.id === 'serpiente_cascabel' ? 0.052 : sp.id === 'boa_constrictora' ? 0.048 : 0.04;
  const skullLength = sp.id === 'boa_constrictora' ? 0.115 : 0.1;

  // Upper cranium + snout wedge
  addWithOutline(
    headPivot,
    new THREE.ConeGeometry(skullWidth * headScale, skullLength * headScale, 6),
    materials.body,
    [0, 0.008 * headScale, 0.042 * headScale],
    [1.12, 1.0, 0.56],
    [Math.PI / 2, 0, 0]
  );
  // Brow ridge plates
  addWithOutline(
    headPivot,
    new THREE.DodecahedronGeometry(skullWidth * 0.62 * headScale, 0),
    materials.accent,
    [0, 0.012 * headScale, 0.008 * headScale],
    [1.15, 0.62, 1.1]
  );

  // Articulated lower jaw pivot
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.006 * headScale, 0.006 * headScale);
  headPivot.add(jawPivot);
  addWithOutline(
    jawPivot,
    new THREE.ConeGeometry(skullWidth * 0.78 * headScale, skullLength * 0.88 * headScale, 6),
    materials.belly,
    [0, -0.004 * headScale, 0.036 * headScale],
    [1.02, 1.0, 0.36],
    [Math.PI / 2, 0, 0]
  );

  // Fangs inside upper jaw (visible when jaw opens)
  if (sp.id === 'serpiente_cascabel' || sp.id === 'cobra') {
    const fangGeo = new THREE.ConeGeometry(0.0042 * headScale, 0.022 * headScale, 5);
    const fangMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.25 });
    const leftFang = new THREE.Mesh(fangGeo, fangMat);
    leftFang.position.set(-0.013 * headScale, -0.004 * headScale, 0.062 * headScale);
    leftFang.rotation.x = Math.PI;
    const rightFang = leftFang.clone();
    rightFang.position.x = 0.013 * headScale;
    headPivot.add(leftFang, rightFang);
  }

  // Forked tongue pivot
  const tonguePivot = new THREE.Group();
  tonguePivot.position.set(0, -0.003 * headScale, 0.072 * headScale);
  headPivot.add(tonguePivot);
  const tongueStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0024 * headScale, 0.0032 * headScale, 0.068 * headScale, 5),
    materials.tongue
  );
  tongueStem.rotation.x = Math.PI / 2;
  tongueStem.position.z = 0.034 * headScale;
  const forkGeo = new THREE.ConeGeometry(0.002 * headScale, 0.026 * headScale, 4);
  const forkL = new THREE.Mesh(forkGeo, materials.tongue);
  forkL.position.set(-0.007 * headScale, 0, 0.074 * headScale);
  forkL.rotation.set(Math.PI / 2, 0, 0.36);
  const forkR = new THREE.Mesh(forkGeo, materials.tongue);
  forkR.position.set(0.007 * headScale, 0, 0.074 * headScale);
  forkR.rotation.set(Math.PI / 2, 0, -0.36);
  tonguePivot.add(tongueStem, forkL, forkR);

  // Eyes with species-compatible pupil texture
  const eyeGeo = new THREE.SphereGeometry(0.0115 * headScale, 10, 8);
  const leftEye = new THREE.Mesh(eyeGeo, materials.eye);
  leftEye.position.set(-skullWidth * 0.62 * headScale, 0.014 * headScale, 0.034 * headScale);
  leftEye.rotation.y = -Math.PI * 0.42;
  const rightEye = new THREE.Mesh(eyeGeo, materials.eye);
  rightEye.position.set(skullWidth * 0.62 * headScale, 0.014 * headScale, 0.034 * headScale);
  rightEye.rotation.y = Math.PI * 0.42;
  headPivot.add(leftEye, rightEye);

  // 3. Articulated Rattlesnake Rattle (segmented interlocking horny rings at tail tip)
  const rattlePivot = new THREE.Group();
  rattlePivot.visible = sp.hasRattle;
  group.add(rattlePivot);
  if (sp.hasRattle) {
    for (let i = 0; i < 6; i++) {
      const rSize = (0.018 - i * 0.0018) * bodyScale * tailThickness;
      const seg = new THREE.Mesh(
        new THREE.DodecahedronGeometry(Math.max(0.006, rSize), 0),
        materials.rattle
      );
      seg.position.set(0, 0, -i * 0.017 * bodyScale);
      seg.scale.set(0.95, 1.12, 1.05);
      rattlePivot.add(seg);
    }
  }

  // 4. Optional Joint Visualization Markers (spine nodes + head/jaw + rattle)
  const jointMarkersGroup = new THREE.Group();
  jointMarkersGroup.visible = false;
  const jointMat = new THREE.MeshBasicMaterial({ color: 0xff6b2c, depthTest: false });
  const jointGeo = new THREE.SphereGeometry(0.014 * bodyScale, 8, 6);
  const jointMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < ringCount; i += 2) {
    const m = new THREE.Mesh(jointGeo, jointMat);
    m.renderOrder = 20;
    jointMarkersGroup.add(m);
    jointMeshes.push(m);
  }
  group.add(jointMarkersGroup);

  // Reusable per-frame update of continuous deformable snake tube (ZERO allocations)
  const updateMeshFromSample = (sample: SerpentineSample, timeSec: number) => {
    const pts = sample.spinePoints;
    const tans = sample.tangents;
    const posAttr = bodyGeo.attributes.position as THREE.BufferAttribute;
    const outAttr = outlineGeo.attributes.position as THREE.BufferAttribute;
    const outlineThickness = 0.0042 * bodyScale;

    for (let i = 0; i < ringCount; i++) {
      const u = i / (ringCount - 1);
      const center = pts[i];
      _tangent.copy(tans[i]);

      // Smooth non-twisting cross-section frame (keeps raised cobra hood facing cleanly forward)
      const verticality = Math.min(1, Math.abs(_tangent.y));
      if (verticality > 0.72) {
        const blend = (verticality - 0.72) / 0.28;
        _up.set(0, 1 - blend, -blend).normalize();
        _right.crossVectors(_tangent, _up);
      } else {
        _right.crossVectors(_tangent, _worldUp);
      }
      if (_right.lengthSq() < 1e-5) {
        _right.set(1, 0, 0);
      } else {
        _right.normalize();
      }
      _up.crossVectors(_right, _tangent).normalize();

      // Natural anatomical radius taper: narrower neck -> muscular midbody -> tapered tail
      let radiusProfile = 1.0;
      if (u < 0.14) {
        radiusProfile = 0.68 + (u / 0.14) * 0.32;
      } else if (u > 0.65) {
        const tailU = (u - 0.65) / 0.35;
        radiusProfile = (1 - tailU * 0.78) * (0.65 + 0.35 * tailThickness);
      } else {
        radiusProfile = 0.96 + Math.sin(((u - 0.14) / 0.51) * Math.PI) * 0.14;
      }

      // Cobra cervical hood lateral rib expansion (segments 1..7)
      let widthMult = 1.04;
      let heightMult = 0.88;
      if (sp.hasHood && u >= 0.03 && u <= 0.28) {
        const hoodBell = Math.sin(((u - 0.03) / 0.25) * Math.PI);
        widthMult += hoodBell * sample.hoodFlare * 2.15;
        heightMult -= hoodBell * sample.hoodFlare * 0.36;
      }

      const rx = Math.max(0.004, baseRadius * radiusProfile * widthMult);
      const ry = Math.max(0.004, baseRadius * radiusProfile * heightMult);

      for (let s = 0; s <= RING_SIDES; s++) {
        const angle = (s / RING_SIDES) * Math.PI * 2;
        const ca = Math.cos(angle);
        const sa = Math.sin(angle);
        // Slightly flattened ventral belly contact for realistic ground adhesion
        const yOff = sa < 0 ? sa * ry * 0.78 : sa * ry;
        const xOff = ca * rx;

        const vx = center.x + _right.x * xOff + _up.x * yOff;
        const vy = center.y + _right.y * xOff + _up.y * yOff;
        const vz = center.z + _right.z * xOff + _up.z * yOff;

        const idx = i * (RING_SIDES + 1) + s;
        posAttr.setXYZ(idx, vx, vy, vz);

        const nx = _right.x * ca + _up.x * sa;
        const ny = _right.y * ca + _up.y * sa;
        const nz = _right.z * ca + _up.z * sa;
        outAttr.setXYZ(
          idx,
          vx + nx * outlineThickness,
          vy + ny * outlineThickness,
          vz + nz * outlineThickness
        );
      }
    }

    posAttr.needsUpdate = true;
    outAttr.needsUpdate = true;
    bodyGeo.computeVertexNormals();
    bodyGeo.computeBoundingSphere();

    // Align articulated Head to spine[0] tangent
    const headPos = pts[0];
    _tangent.copy(tans[0]);
    _right.crossVectors(_worldUp, _tangent);
    if (_right.lengthSq() < 1e-5) _right.set(1, 0, 0);
    else _right.normalize();
    _up.crossVectors(_tangent, _right).normalize();
    _lookMat.makeBasis(_right, _up, _tangent);
    headPivot.position.copy(headPos);
    headPivot.quaternion.setFromRotationMatrix(_lookMat);
    headPivot.rotateX(sample.headPitch);
    headPivot.rotateY(sample.headYaw);

    jawPivot.rotation.x = sample.jawOpenRad;

    const showTongue = sample.tongueExtension > 0.03;
    tonguePivot.visible = showTongue;
    if (showTongue) {
      tonguePivot.scale.set(1, 1, Math.max(0.05, sample.tongueExtension));
      tonguePivot.rotation.x = sample.tongueFlick;
    }

    // Align & vibrate rattle at tail tip
    if (sp.hasRattle) {
      const tipPos = pts[ringCount - 1];
      const tipTan = tans[ringCount - 1];
      _right.crossVectors(_worldUp, tipTan);
      if (_right.lengthSq() < 1e-5) _right.set(1, 0, 0);
      else _right.normalize();
      _up.crossVectors(tipTan, _right).normalize();
      _lookMat.makeBasis(_right, _up, tipTan);
      rattlePivot.position.copy(tipPos);
      rattlePivot.quaternion.setFromRotationMatrix(_lookMat);
      if (sample.rattleShake > 0.01) {
        rattlePivot.rotateY(Math.sin(timeSec * 62) * 0.24 * sample.rattleShake);
        rattlePivot.rotateZ(Math.cos(timeSec * 58) * 0.14 * sample.rattleShake);
      }
    }

    // Update optional joint markers
    if (jointMarkersGroup.visible) {
      for (let mIdx = 0; mIdx < jointMeshes.length; mIdx++) {
        const ptIdx = Math.min(ringCount - 1, mIdx * 2);
        jointMeshes[mIdx].position.copy(pts[ptIdx]);
      }
    }
  };

  // Initialize default pose immediately so bounding box is valid on frame 0
  const initialSample = evaluateSerpentinePose(
    config,
    config.defaultAnimation,
    0,
    config.behavior
  );
  updateMeshFromSample(initialSample, 0);

  return {
    group,
    jointMarkersGroup,
    evaluateAtTime(animation, timeSec, behavior) {
      const sample = evaluateSerpentinePose(config, animation, timeSec, behavior);
      updateMeshFromSample(sample, timeSec);
      return sample;
    },
    setOutline(enabled) {
      for (const m of outlineMeshes) {
        m.visible = enabled;
      }
    },
    setJointMarkersVisible(visible) {
      jointMarkersGroup.visible = visible;
    },
    getHeadWorldPosition(out) {
      return headPivot.getWorldPosition(out);
    },
    dispose() {
      bodyGeo.dispose();
      outlineGeo.dispose();
      jointGeo.dispose();
      jointMat.dispose();
      headPivot.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
      rattlePivot.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
      group.clear();
    },
  };
}
