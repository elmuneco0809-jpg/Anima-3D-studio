import * as THREE from 'three';
import type { PedroFacialJoints } from '../character/pedroFaceRig';
import { clampFacial, type UniversalFacialState } from './facialTypes';

export interface AnimaFaceRigOptions {
  headW: number;
  headH: number;
  headD: number;
  faceFrontZ: number;
  skinColor: string;
  lipColor?: string;
  scleraColor?: string;
  eyeColor: string;
  browColor: string;
  eyebrowShape?: 'natural' | 'arqueada' | 'gruesa' | 'suave';
  eyeSize?: number;
  eyeSpacing?: number;
  mouthSize?: number;
  jawWidth?: number;
  faceShape?: 'ovalado' | 'redondo' | 'cuadrado' | 'alargado';
  eyeYOffset?: number;
  mouthYOffset?: number;
  isChild?: boolean;
  isOlder?: boolean;
  isStylizedBuiltIn?: boolean;
  getToonMaterial: (color: string) => THREE.Material;
  castShadow?: boolean;
}

export interface AnimaUniversalFaceJoints {
  eyeBallL: THREE.Group;
  eyeBallR: THREE.Group;
  upperLidL: THREE.Group;
  lowerLidL: THREE.Group;
  upperLidR: THREE.Group;
  lowerLidR: THREE.Group;
  browL: THREE.Group;
  browR: THREE.Group;
  cheekL: THREE.Mesh;
  cheekR: THREE.Mesh;
  upperLipRig: THREE.Group;
  mustacheAnchor: THREE.Group;
  jawPivot: THREE.Group;
  beardAnchor: THREE.Group;
  lowerLipRig: THREE.Group;
  mouthCornerL: THREE.Group;
  mouthCornerR: THREE.Group;
  upperTeeth: THREE.Group;
  lowerTeeth: THREE.Group;
  tongue: THREE.Mesh;
  mouthCavity: THREE.Mesh;
  closedSmileLine: THREE.Mesh;
  closedFrownLine: THREE.Mesh;
  metrics: {
    headW: number;
    headH: number;
    headD: number;
    mouthHalfW: number;
    eyeR: number;
    browLPos: [number, number, number];
    browRPos: [number, number, number];
    browLRotZ: number;
    browRRotZ: number;
    upperLipPos: [number, number, number];
    lowerLipPos: [number, number, number];
    cornerLPos: [number, number, number];
    cornerRPos: [number, number, number];
    upperTeethPos: [number, number, number];
    cavityPos: [number, number, number];
    tongueBasePos: [number, number, number];
    cheekLPos: [number, number, number];
    cheekRPos: [number, number, number];
    cheekBaseScale: [number, number, number];
  };
}

interface SharedFaceGeometries {
  unitSphere: THREE.SphereGeometry;
  upperLipArch: THREE.TubeGeometry;
  lowerLipArch: THREE.TubeGeometry;
  teethArch: THREE.TubeGeometry;
  smileLineArc: THREE.TubeGeometry;
  frownLineArc: THREE.TubeGeometry;
  curvedCavity: THREE.CircleGeometry;
  upperLidShell: THREE.SphereGeometry;
  lowerLidShell: THREE.SphereGeometry;
  lashArc: THREE.TorusGeometry;
  browCapsule: THREE.CapsuleGeometry;
  tongueGeo: THREE.SphereGeometry;
}

let cachedFaceGeos: SharedFaceGeometries | null = null;

function getSharedFaceGeometries(): SharedFaceGeometries {
  if (cachedFaceGeos) return cachedFaceGeos;

  // All mouth curves bend smoothly backward (-z) at the corners to hug the head sphere flush
  const upperLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.0, -0.05, -0.24),
    new THREE.Vector3(-0.5, 0.05, -0.05),
    new THREE.Vector3(0.0, 0.03, 0.02),
    new THREE.Vector3(0.5, 0.05, -0.05),
    new THREE.Vector3(1.0, -0.05, -0.24),
  ]);
  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.98, 0.05, -0.24),
    new THREE.Vector3(-0.5, -0.06, -0.05),
    new THREE.Vector3(0.0, -0.09, 0.02),
    new THREE.Vector3(0.5, -0.06, -0.05),
    new THREE.Vector3(0.98, 0.05, -0.24),
  ]);
  const teethCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.78, 0.02, -0.20),
    new THREE.Vector3(-0.40, 0.0, -0.04),
    new THREE.Vector3(0.0, 0.0, 0.02),
    new THREE.Vector3(0.40, 0.0, -0.04),
    new THREE.Vector3(0.78, 0.02, -0.20),
  ]);
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.0, 0.24, -0.24),
    new THREE.Vector3(-0.5, 0.06, -0.06),
    new THREE.Vector3(0.0, 0.0, 0.01),
    new THREE.Vector3(0.5, 0.06, -0.06),
    new THREE.Vector3(1.0, 0.24, -0.24),
  ]);
  const frownCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.0, -0.24, -0.24),
    new THREE.Vector3(-0.5, -0.06, -0.06),
    new THREE.Vector3(0.0, 0.0, 0.01),
    new THREE.Vector3(0.5, -0.06, -0.06),
    new THREE.Vector3(1.0, -0.24, -0.24),
  ]);

  // Slim, flat-profile tubes so lips hug the face with zero duck-lip bulge in side profile
  const upperLipArch = new THREE.TubeGeometry(upperLipCurve, 18, 0.068, 8, false);
  upperLipArch.scale(1, 1, 0.44);

  const lowerLipArch = new THREE.TubeGeometry(lowerLipCurve, 18, 0.072, 8, false);
  lowerLipArch.scale(1, 1, 0.44);

  const teethArch = new THREE.TubeGeometry(teethCurve, 14, 0.135, 8, false);
  teethArch.scale(1, 0.85, 0.34);

  const smileLineArc = new THREE.TubeGeometry(smileCurve, 16, 0.082, 7, false);
  smileLineArc.scale(1, 1, 0.42);

  const frownLineArc = new THREE.TubeGeometry(frownCurve, 16, 0.082, 7, false);
  frownLineArc.scale(1, 1, 0.42);

  // Curved oral cavity patch hugs the face sphere seamlessly without protruding or clipping
  const curvedCavity = new THREE.CircleGeometry(1, 22);
  const posAttr = curvedCavity.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    posAttr.setZ(i, -(x * x * 0.24 + y * y * 0.14));
  }
  curvedCavity.computeVertexNormals();

  const upperLidShell = new THREE.SphereGeometry(
    1.055,
    14,
    10,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.56
  );
  const lowerLidShell = new THREE.SphereGeometry(
    1.05,
    14,
    8,
    0,
    Math.PI * 2,
    Math.PI * 0.56,
    Math.PI * 0.44
  );

  // Sleek curved lash rim right on the eyelid sphere edge (no protruding visor box)
  const lashArc = new THREE.TorusGeometry(1.06, 0.048, 6, 14, Math.PI * 0.68);
  lashArc.rotateZ(Math.PI * 0.16);
  lashArc.rotateX(Math.PI * 0.5);

  // Sleek rounded capsule eyebrow (replaces protruding blocky box)
  const browCapsule = new THREE.CapsuleGeometry(0.48, 1.38, 4, 10);
  browCapsule.rotateZ(Math.PI * 0.5);
  browCapsule.scale(0.42, 0.95, 0.36);

  const tongueGeo = new THREE.SphereGeometry(1, 14, 10);
  tongueGeo.scale(1.0, 0.44, 0.34);

  cachedFaceGeos = {
    unitSphere: new THREE.SphereGeometry(0.5, 16, 12),
    upperLipArch,
    lowerLipArch,
    teethArch,
    smileLineArc,
    frownLineArc,
    curvedCavity,
    upperLidShell,
    lowerLidShell,
    lashArc,
    browCapsule,
    tongueGeo,
  };
  return cachedFaceGeos;
}

function blendHex(hexA: string, hexB: string, t: number): string {
  const cA = new THREE.Color(hexA);
  const cB = new THREE.Color(hexB);
  cA.lerp(cB, clampFacial(t, 0, 1));
  return `#${cA.getHexString()}`;
}

/**
 * Builds a complete, proportion-adaptive, 3D articulated facial rig inside any ANIMA or Custom human head.
 * Features sit flush along the head's ellipsoid surface for a clean stylized front & side silhouette
 * with zero chin bulge ("papada") or protruding duck-lips.
 */
export function buildAnimaArticulatedFaceRig(
  head: THREE.Group,
  options: AnimaFaceRigOptions
): AnimaUniversalFaceJoints {
  const geos = getSharedFaceGeometries();
  const {
    headW,
    headH,
    headD,
    faceFrontZ,
    skinColor,
    eyeColor,
    browColor,
    eyebrowShape = 'natural',
    eyeSize = 1.0,
    eyeSpacing = 1.0,
    mouthSize = 1.0,
    isStylizedBuiltIn = false,
    getToonMaterial,
  } = options;

  const skinMat = getToonMaterial(skinColor);
  const lipColor = options.lipColor ?? blendHex(skinColor, '#7a423d', 0.58);
  const lipMat = getToonMaterial(lipColor);
  const darkLineMat = getToonMaterial('#4c2c27');
  const cavityMat = getToonMaterial('#2a1114');
  const teethMat = getToonMaterial('#fbf8f2');
  const tongueMat = getToonMaterial('#cf6b72');
  const scleraMat = getToonMaterial(options.scleraColor ?? (isStylizedBuiltIn ? '#fff4e4' : '#faf7f2'));
  const irisMat = getToonMaterial(eyeColor);
  const pupilMat = getToonMaterial('#191311');
  const catchlightMat = getToonMaterial('#ffffff');
  const browMat = getToonMaterial(browColor);
  const lashMat = getToonMaterial('#2f221e');

  // Ellipsoid surface Z at any (x, y) on the front face
  const rx = Math.max(0.02, headW * 0.5);
  const ry = Math.max(0.02, headH * 0.5);
  const rz = Math.max(0.02, Math.min(headD * 0.5, faceFrontZ * 1.12));
  const headCenterY = isStylizedBuiltIn ? 0 : 0.01;
  const surfaceZ = (x: number, y: number): number => {
    const nx = clampFacial(x / rx, -0.92, 0.92);
    const ny = clampFacial((y - headCenterY) / ry, -0.92, 0.92);
    const inside = Math.max(0.08, 1 - nx * nx - ny * ny);
    return rz * Math.sqrt(inside);
  };

  const eyeX = headW * 0.194 * eyeSpacing;
  const eyeY = options.eyeYOffset ?? (isStylizedBuiltIn ? 0.005 : headH * 0.055);
  const eyeR = (isStylizedBuiltIn ? 0.022 : headW * 0.068) * eyeSize;
  const eyeSurfaceZ = surfaceZ(eyeX, eyeY);

  let eyeBallL!: THREE.Group;
  let eyeBallR!: THREE.Group;
  let upperLidL!: THREE.Group;
  let lowerLidL!: THREE.Group;
  let upperLidR!: THREE.Group;
  let lowerLidR!: THREE.Group;

  // ── 1. ARTICULATED EYES (EYEBALLS + FLUSH UPPER/LOWER EYELIDS) ───────────
  for (const s of [-1, 1] as const) {
    const eyeSocket = new THREE.Group();
    eyeSocket.name = s > 0 ? 'eye_socket_L' : 'eye_socket_R';
    eyeSocket.position.set(s * eyeX, eyeY, eyeSurfaceZ - eyeR * 0.34);
    eyeSocket.rotation.y = s * 0.16;

    const eyeBallPivot = new THREE.Group();
    eyeBallPivot.name = s > 0 ? 'eyeball_pivot_L' : 'eyeball_pivot_R';

    const sclera = new THREE.Mesh(geos.unitSphere, scleraMat);
    sclera.scale.set(eyeR * 2.02, eyeR * 2.08, eyeR * 1.78);
    eyeBallPivot.add(sclera);

    const iris = new THREE.Mesh(geos.unitSphere, irisMat);
    iris.position.set(-s * eyeR * 0.04, 0, eyeR * 0.68);
    iris.scale.set(eyeR * 1.18, eyeR * 1.30, eyeR * 0.52);
    eyeBallPivot.add(iris);

    const pupil = new THREE.Mesh(geos.unitSphere, pupilMat);
    pupil.position.set(-s * eyeR * 0.04, 0, eyeR * 0.85);
    pupil.scale.set(eyeR * 0.62, eyeR * 0.72, eyeR * 0.28);
    eyeBallPivot.add(pupil);

    const catchlight = new THREE.Mesh(geos.unitSphere, catchlightMat);
    catchlight.position.set(s * eyeR * 0.20, eyeR * 0.22, eyeR * 0.94);
    catchlight.scale.set(eyeR * 0.25, eyeR * 0.25, eyeR * 0.14);
    eyeBallPivot.add(catchlight);

    eyeSocket.add(eyeBallPivot);

    // Smooth skin dome upper eyelid + thin flush curved lash rim
    const upperLidPivot = new THREE.Group();
    upperLidPivot.name = s > 0 ? 'upper_eyelid_L' : 'upper_eyelid_R';
    const upperLidMesh = new THREE.Mesh(geos.upperLidShell, skinMat);
    upperLidMesh.scale.set(eyeR * 1.03, eyeR * 1.05, eyeR * 0.92);
    upperLidPivot.add(upperLidMesh);

    const lashRim = new THREE.Mesh(geos.lashArc, lashMat);
    lashRim.scale.set(eyeR * 0.99, eyeR * 0.96, eyeR * 0.91);
    lashRim.position.set(0, -eyeR * 0.04, 0);
    upperLidPivot.add(lashRim);

    upperLidPivot.rotation.x = -0.78;
    upperLidPivot.rotation.z = s * -0.04;
    eyeSocket.add(upperLidPivot);

    // Lower eyelid shell rises gently on blink & smile squint
    const lowerLidPivot = new THREE.Group();
    lowerLidPivot.name = s > 0 ? 'lower_eyelid_L' : 'lower_eyelid_R';
    const lowerLidMesh = new THREE.Mesh(geos.lowerLidShell, skinMat);
    lowerLidMesh.scale.set(eyeR * 1.02, eyeR * 1.03, eyeR * 0.91);
    lowerLidPivot.add(lowerLidMesh);
    lowerLidPivot.rotation.x = 0.64;
    eyeSocket.add(lowerLidPivot);

    head.add(eyeSocket);

    if (s > 0) {
      eyeBallL = eyeBallPivot;
      upperLidL = upperLidPivot;
      lowerLidL = lowerLidPivot;
    } else {
      eyeBallR = eyeBallPivot;
      upperLidR = upperLidPivot;
      lowerLidR = lowerLidPivot;
    }
  }

  // ── 2. INDEPENDENT ARTICULATED EYEBROWS (FLUSH ROUNDED CAPSULES) ─────────
  const browY = eyeY + eyeR * 1.56;
  const browZ = surfaceZ(eyeX, browY) + eyeR * 0.09;
  const browW = eyeR * 2.05;
  const browH =
    eyebrowShape === 'gruesa'
      ? eyeR * 0.56
      : eyebrowShape === 'suave'
        ? eyeR * 0.34
        : eyeR * 0.44;
  const browD = eyeR * 0.38;

  const browLPos: [number, number, number] = [eyeX, browY, browZ];
  const browRPos: [number, number, number] = [-eyeX, browY, browZ];
  const baseTiltZ = eyebrowShape === 'suave' ? -0.07 : isStylizedBuiltIn ? 0.05 : 0;

  let browL!: THREE.Group;
  let browR!: THREE.Group;

  for (const s of [-1, 1] as const) {
    const browPivot = new THREE.Group();
    browPivot.name = s > 0 ? 'eyebrow_pivot_L' : 'eyebrow_pivot_R';
    const basePos = s > 0 ? browLPos : browRPos;
    browPivot.position.set(basePos[0], basePos[1], basePos[2]);
    browPivot.rotation.set(0, s * 0.28, s * baseTiltZ);

    if (eyebrowShape === 'arqueada') {
      const inner = new THREE.Mesh(geos.browCapsule, browMat);
      inner.position.set(s * -browW * 0.16, browH * 0.18, 0.0005);
      inner.scale.set(browW * 0.62, browH, browD);
      inner.rotation.z = s * 0.18;
      const outer = new THREE.Mesh(geos.browCapsule, browMat);
      outer.position.set(s * browW * 0.22, -browH * 0.14, -0.0015);
      outer.scale.set(browW * 0.52, browH * 0.86, browD);
      outer.rotation.z = s * -0.22;
      browPivot.add(inner, outer);
    } else {
      const bar = new THREE.Mesh(geos.browCapsule, browMat);
      bar.scale.set(browW, browH, browD);
      browPivot.add(bar);
    }

    head.add(browPivot);
    if (s > 0) browL = browPivot;
    else browR = browPivot;
  }

  // ── 3. CHEEK PUFF CUSHIONS (HIDDEN AT REST FOR 100% SMOOTH SKIN) ─────────
  const cheekX = headW * 0.26;
  const cheekY = eyeY - headH * 0.15;
  const cheekZ = surfaceZ(cheekX, cheekY) - headD * 0.06;
  const cheekLPos: [number, number, number] = [cheekX, cheekY, cheekZ];
  const cheekRPos: [number, number, number] = [-cheekX, cheekY, cheekZ];
  const cheekBaseScale: [number, number, number] = [
    headW * 0.19,
    headH * 0.14,
    headD * 0.10,
  ];

  const cheekL = new THREE.Mesh(geos.unitSphere, skinMat);
  cheekL.name = 'cheek_L';
  cheekL.position.set(cheekLPos[0], cheekLPos[1], cheekLPos[2]);
  cheekL.scale.set(cheekBaseScale[0], cheekBaseScale[1], cheekBaseScale[2]);
  cheekL.visible = false;
  head.add(cheekL);

  const cheekR = new THREE.Mesh(geos.unitSphere, skinMat);
  cheekR.name = 'cheek_R';
  cheekR.position.set(cheekRPos[0], cheekRPos[1], cheekRPos[2]);
  cheekR.scale.set(cheekBaseScale[0], cheekBaseScale[1], cheekBaseScale[2]);
  cheekR.visible = false;
  head.add(cheekR);

  // ── 4. FLUSH ANATOMICAL 3D ARTICULATED MOUTH (ZERO PAPADA, ZERO DUCK LIPS) ─
  const mouthY = options.mouthYOffset ?? (isStylizedBuiltIn ? -0.056 : -headH * 0.20);
  const mouthHalfW = Math.max(0.020, headW * 0.125 * mouthSize);
  const mouthSurfaceZ = surfaceZ(0, mouthY);
  const mouthZ = mouthSurfaceZ + 0.0022;

  // 4a. Curved dark oral cavity patch hugging the lower face cleanly
  const cavityPos: [number, number, number] = [0, mouthY - mouthHalfW * 0.02, mouthSurfaceZ + 0.0018];
  const mouthCavity = new THREE.Mesh(geos.curvedCavity, cavityMat);
  mouthCavity.name = 'mouth_inner_cavity';
  mouthCavity.position.set(cavityPos[0], cavityPos[1], cavityPos[2]);
  mouthCavity.scale.set(mouthHalfW * 0.96, mouthHalfW * 0.56, mouthHalfW * 0.96);
  mouthCavity.visible = false;
  head.add(mouthCavity);

  // 4b. Crisp white upper teeth strip tucked neatly inside the top of the opening
  const upperTeethPos: [number, number, number] = [0, mouthY + mouthHalfW * 0.08, mouthSurfaceZ + 0.0031];
  const upperTeeth = new THREE.Group();
  upperTeeth.name = 'upper_teeth_arch';
  upperTeeth.position.set(upperTeethPos[0], upperTeethPos[1], upperTeethPos[2]);
  const upperTeethMesh = new THREE.Mesh(geos.teethArch, teethMat);
  upperTeethMesh.scale.set(mouthHalfW * 0.90, mouthHalfW * 0.78, mouthHalfW * 0.85);
  upperTeeth.add(upperTeethMesh);
  upperTeeth.visible = false;
  head.add(upperTeeth);

  // 4c. Slim Upper Lip Rim + Mustache Anchor (hidden when mouth is cleanly closed)
  const upperLipPos: [number, number, number] = [0, mouthY + mouthHalfW * 0.12, mouthZ + 0.0016];
  const upperLipRig = new THREE.Group();
  upperLipRig.name = 'upper_lip_rig';
  upperLipRig.position.set(upperLipPos[0], upperLipPos[1], upperLipPos[2]);

  const upperLipMesh = new THREE.Mesh(geos.upperLipArch, lipMat);
  upperLipMesh.name = 'upper_lip';
  upperLipMesh.scale.set(mouthHalfW, mouthHalfW, mouthHalfW);
  upperLipMesh.visible = false;
  upperLipRig.add(upperLipMesh);

  const mustacheAnchor = new THREE.Group();
  mustacheAnchor.name = 'mustache_anchor';
  upperLipRig.add(mustacheAnchor);
  head.add(upperLipRig);

  // 4d. Jaw Hinge Pivot (coordinates lower lip, lower teeth, tongue, & chin beard — NO protruding chin blob!)
  const jawHingeY = mouthY + headH * 0.06;
  const jawHingeZ = mouthSurfaceZ - headD * 0.26;
  const jawPivot = new THREE.Group();
  jawPivot.name = 'jaw_pivot';
  jawPivot.position.set(0, jawHingeY, jawHingeZ);
  head.add(jawPivot);

  // Beard anchor mounted directly inside jawPivot so beards track speech cleanly
  const beardAnchor = new THREE.Group();
  beardAnchor.name = 'beard_anchor';
  jawPivot.add(beardAnchor);

  // Slim Lower Lip Rim inside jawPivot (hidden when mouth is closed)
  const lowerLipPos: [number, number, number] = [
    0,
    mouthY - jawHingeY - mouthHalfW * 0.08,
    mouthZ + 0.0014 - jawHingeZ,
  ];
  const lowerLipRig = new THREE.Group();
  lowerLipRig.name = 'lower_lip_rig';
  lowerLipRig.position.set(lowerLipPos[0], lowerLipPos[1], lowerLipPos[2]);
  const lowerLipMesh = new THREE.Mesh(geos.lowerLipArch, lipMat);
  lowerLipMesh.name = 'lower_lip';
  lowerLipMesh.scale.set(mouthHalfW, mouthHalfW, mouthHalfW);
  lowerLipMesh.visible = false;
  lowerLipRig.add(lowerLipMesh);
  jawPivot.add(lowerLipRig);

  // Lower teeth & mobile 3D tongue inside jawPivot
  const lowerTeeth = new THREE.Group();
  lowerTeeth.name = 'lower_teeth_and_tongue';
  lowerTeeth.position.set(
    0,
    mouthY - jawHingeY - mouthHalfW * 0.02,
    mouthSurfaceZ + 0.0026 - jawHingeZ
  );
  const lowerTeethMesh = new THREE.Mesh(geos.teethArch, teethMat);
  lowerTeethMesh.scale.set(mouthHalfW * 0.78, mouthHalfW * 0.56, mouthHalfW * 0.72);
  lowerTeeth.add(lowerTeethMesh);

  const tongueBasePos: [number, number, number] = [0, -mouthHalfW * 0.04, -0.0005];
  const tongue = new THREE.Mesh(geos.tongueGeo, tongueMat);
  tongue.name = 'tongue';
  tongue.position.set(tongueBasePos[0], tongueBasePos[1], tongueBasePos[2]);
  tongue.scale.set(mouthHalfW * 0.56, mouthHalfW * 0.42, mouthHalfW * 0.44);
  lowerTeeth.add(tongue);

  lowerTeeth.visible = false;
  jawPivot.add(lowerTeeth);

  // 4e. Left & Right Mouth Corners (slim flush joints visible only while mouth is open)
  const cornerLPos: [number, number, number] = [
    mouthHalfW * 0.94,
    mouthY + mouthHalfW * 0.01,
    mouthZ - mouthHalfW * 0.20,
  ];
  const cornerRPos: [number, number, number] = [
    -mouthHalfW * 0.94,
    mouthY + mouthHalfW * 0.01,
    mouthZ - mouthHalfW * 0.20,
  ];

  const mouthCornerL = new THREE.Group();
  mouthCornerL.name = 'mouth_corner_L';
  mouthCornerL.position.set(cornerLPos[0], cornerLPos[1], cornerLPos[2]);
  const cornerMeshL = new THREE.Mesh(geos.unitSphere, lipMat);
  cornerMeshL.scale.set(mouthHalfW * 0.13, mouthHalfW * 0.14, mouthHalfW * 0.08);
  mouthCornerL.add(cornerMeshL);
  mouthCornerL.visible = false;
  head.add(mouthCornerL);

  const mouthCornerR = new THREE.Group();
  mouthCornerR.name = 'mouth_corner_R';
  mouthCornerR.position.set(cornerRPos[0], cornerRPos[1], cornerRPos[2]);
  const cornerMeshR = new THREE.Mesh(geos.unitSphere, lipMat);
  cornerMeshR.scale.set(mouthHalfW * 0.13, mouthHalfW * 0.14, mouthHalfW * 0.08);
  mouthCornerR.add(cornerMeshR);
  mouthCornerR.visible = false;
  head.add(mouthCornerR);

  // 4f. Clean ANIMA Closed-Mouth Curves (upward smile/neutral & downward frown — flush on face!)
  const closedSmileLine = new THREE.Mesh(geos.smileLineArc, darkLineMat);
  closedSmileLine.name = 'closed_mouth_smile';
  closedSmileLine.position.set(0, mouthY - mouthHalfW * 0.02, mouthSurfaceZ + 0.0022);
  closedSmileLine.scale.set(mouthHalfW * 0.88, mouthHalfW * 0.45, mouthHalfW * 0.95);
  head.add(closedSmileLine);

  const closedFrownLine = new THREE.Mesh(geos.frownLineArc, darkLineMat);
  closedFrownLine.name = 'closed_mouth_frown';
  closedFrownLine.position.set(0, mouthY + mouthHalfW * 0.02, mouthSurfaceZ + 0.0022);
  closedFrownLine.scale.set(mouthHalfW * 0.88, mouthHalfW * 0.45, mouthHalfW * 0.95);
  closedFrownLine.visible = false;
  head.add(closedFrownLine);

  return {
    eyeBallL,
    eyeBallR,
    upperLidL,
    lowerLidL,
    upperLidR,
    lowerLidR,
    browL,
    browR,
    cheekL,
    cheekR,
    upperLipRig,
    mustacheAnchor,
    jawPivot,
    beardAnchor,
    lowerLipRig,
    mouthCornerL,
    mouthCornerR,
    upperTeeth,
    lowerTeeth,
    tongue,
    mouthCavity,
    closedSmileLine,
    closedFrownLine,
    metrics: {
      headW,
      headH,
      headD,
      mouthHalfW,
      eyeR,
      browLPos,
      browRPos,
      browLRotZ: baseTiltZ,
      browRRotZ: -baseTiltZ,
      upperLipPos,
      lowerLipPos,
      cornerLPos,
      cornerRPos,
      upperTeethPos,
      cavityPos,
      tongueBasePos,
      cheekLPos,
      cheekRPos,
      cheekBaseScale,
    },
  };
}

/**
 * Deterministic, zero-allocation application of UniversalFacialState to any ANIMA or Custom human rig.
 */
export function applyUniversalFacialStateToAnimaFace(
  joints: AnimaUniversalFaceJoints,
  state: UniversalFacialState
): void {
  const m = joints.metrics;
  const mw = m.mouthHalfW;

  const jaw = clampFacial(state.jawOpen, 0, 1);
  const width = clampFacial(state.mouthWidth, -1, 1);
  const round = clampFacial(state.lipRound, 0, 1);
  const upperLift = clampFacial(state.upperLipLift, -0.35, 1);
  const lowerDrop = clampFacial(state.lowerLipDrop, -0.35, 1);
  const smileL = clampFacial(state.smileL, -1, 1);
  const smileR = clampFacial(state.smileR, -1, 1);
  const smileAvg = (smileL + smileR) * 0.5;
  const cheekLVal = clampFacial(state.cheekL, -0.5, 1);
  const cheekRVal = clampFacial(state.cheekR, -0.5, 1);
  const tongueH = clampFacial(state.tongueHeight, 0, 1);
  const tongueOut = clampFacial(state.tongueOut, 0, 1);
  const browRaiseL = clampFacial(state.browRaiseL, -1, 1);
  const browRaiseR = clampFacial(state.browRaiseR, -1, 1);
  const browTiltL = clampFacial(state.browTiltL, -1, 1);
  const browTiltR = clampFacial(state.browTiltR, -1, 1);
  const eyeOpenL = clampFacial(state.eyeOpenL, 0, 1.35);
  const eyeOpenR = clampFacial(state.eyeOpenR, 0, 1.35);
  const squintL = clampFacial(state.eyeSquintL, 0, 1);
  const squintR = clampFacial(state.eyeSquintR, 0, 1);
  const gazeX = clampFacial(state.gazeX, -1, 1);
  const gazeY = clampFacial(state.gazeY, -1, 1);
  const tension = clampFacial(state.tension, 0, 1);
  const lipPress = clampFacial(state.lipPress, 0, 1);
  const cheekPuff = clampFacial(state.cheekPuff, 0, 1);
  const teethClench = clampFacial(state.teethClench, 0, 1);

  // ── 1. EYEBALLS & NATURAL GAZE ───────────────────────────────────────────
  const eyeYaw = gazeX * 0.34;
  const eyePitch = -gazeY * 0.24;
  joints.eyeBallL.rotation.set(eyePitch, eyeYaw, 0);
  joints.eyeBallR.rotation.set(eyePitch, eyeYaw, 0);

  // ── 2. INDEPENDENT UPPER & LOWER EYELIDS (FLUSH DOME BLINK/WINK/SQUINT) ──
  const applyEyeLids = (
    upperLid: THREE.Group,
    lowerLid: THREE.Group,
    openVal: number,
    squintVal: number,
    sideSign: number
  ) => {
    const closeAmt = clampFacial(1 - openVal, 0, 1);
    const wideAmt = Math.max(0, openVal - 1) / 0.35;
    const gazeLidFollow = -gazeY * 0.14 * (1 - closeAmt);
    const upperBase = -0.78 - wideAmt * 0.22 + squintVal * 0.28 + tension * 0.08 + gazeLidFollow;
    upperLid.rotation.x = THREE.MathUtils.lerp(upperBase, 0.48, closeAmt);
    upperLid.rotation.z = sideSign * (-0.04 + squintVal * 0.05);

    const lowerBase = 0.64 - squintVal * 0.36 + wideAmt * 0.12;
    lowerLid.rotation.x = THREE.MathUtils.lerp(lowerBase, -0.05, closeAmt);
  };

  applyEyeLids(joints.upperLidL, joints.lowerLidL, eyeOpenL, squintL, 1);
  applyEyeLids(joints.upperLidR, joints.lowerLidR, eyeOpenR, squintR, -1);

  // ── 3. INDEPENDENT EYEBROWS (HUGGING FOREHEAD CURVATURE) ─────────────────
  const browRangeY = m.eyeR * 0.56;
  const browRangeX = m.eyeR * 0.22;
  joints.browL.position.set(
    m.browLPos[0] - Math.max(0, browTiltL) * browRangeX - tension * m.eyeR * 0.10,
    m.browLPos[1] + browRaiseL * browRangeY,
    m.browLPos[2] - Math.abs(browRaiseL) * m.eyeR * 0.06
  );
  joints.browL.rotation.z = m.browLRotZ + browTiltL * 0.32;

  joints.browR.position.set(
    m.browRPos[0] + Math.max(0, browTiltR) * browRangeX + tension * m.eyeR * 0.10,
    m.browRPos[1] + browRaiseR * browRangeY,
    m.browRPos[2] - Math.abs(browRaiseR) * m.eyeR * 0.06
  );
  joints.browR.rotation.z = m.browRRotZ - browTiltR * 0.32;

  // ── 4. CHEEKS (INVISIBLE AT REST; ONLY EMERGE ON EXPLICIT CHEEK PUFF) ────
  const showCheekPuff = cheekPuff > 0.08;
  joints.cheekL.visible = showCheekPuff;
  joints.cheekR.visible = showCheekPuff;
  if (showCheekPuff) {
    const puffAmt = clampFacial((cheekPuff - 0.08) / 0.92, 0, 1);
    joints.cheekL.position.set(
      m.cheekLPos[0] + puffAmt * m.headW * 0.036,
      m.cheekLPos[1] + Math.max(0, cheekLVal) * m.headH * 0.02,
      m.cheekLPos[2] + puffAmt * m.headD * 0.052
    );
    joints.cheekL.scale.set(
      m.cheekBaseScale[0] * (0.9 + puffAmt * 0.52),
      m.cheekBaseScale[1] * (0.9 + puffAmt * 0.36),
      m.cheekBaseScale[2] * (0.9 + puffAmt * 0.72)
    );
    joints.cheekR.position.set(
      m.cheekRPos[0] - puffAmt * m.headW * 0.036,
      m.cheekRPos[1] + Math.max(0, cheekRVal) * m.headH * 0.02,
      m.cheekRPos[2] + puffAmt * m.headD * 0.052
    );
    joints.cheekR.scale.set(
      m.cheekBaseScale[0] * (0.9 + puffAmt * 0.52),
      m.cheekBaseScale[1] * (0.9 + puffAmt * 0.36),
      m.cheekBaseScale[2] * (0.9 + puffAmt * 0.72)
    );
  }

  // ── 5. COORDINATED FLUSH ANIMA MOUTH (CLEAN LINE AT REST -> 3D OPEN SPEECH)
  const effectiveOpen = Math.max(jaw, teethClench * 0.24, Math.max(0, upperLift - 0.26) * 0.45);
  const isOpenMouth = effectiveOpen > 0.045;
  const widthScale = clampFacial(
    1.0 + width * 0.24 + smileAvg * 0.14 - round * 0.38 - lipPress * 0.06,
    0.46,
    1.34
  );

  // 5a. Jaw pivot (drives lower lip, lower teeth, tongue & beard smoothly along face contour)
  const jawAngle = isOpenMouth
    ? Math.max(0, jaw * 0.18 + Math.max(0, lowerDrop) * 0.04)
    : 0;
  joints.jawPivot.rotation.x = jawAngle;

  // Show/hide lip rims vs clean closed smile/frown line
  const upperLipMesh = joints.upperLipRig.getObjectByName('upper_lip');
  const lowerLipMesh = joints.lowerLipRig.getObjectByName('lower_lip');
  if (upperLipMesh) upperLipMesh.visible = isOpenMouth;
  if (lowerLipMesh) lowerLipMesh.visible = isOpenMouth;
  joints.mouthCornerL.visible = isOpenMouth;
  joints.mouthCornerR.visible = isOpenMouth;

  // Mustache stays visible & moves gently whether open or closed
  joints.mustacheAnchor.position.set(0, Math.max(0, upperLift) * mw * 0.06, round * mw * 0.04);

  if (!isOpenMouth) {
    // CLOSED REST / SMILE / FROWN: sleek single curved ANIMA line hugging the face
    joints.mouthCavity.visible = false;
    joints.upperTeeth.visible = false;
    joints.lowerTeeth.visible = false;

    const isFrown = smileAvg < -0.06;
    joints.closedSmileLine.visible = !isFrown;
    joints.closedFrownLine.visible = isFrown;

    const activeLine = isFrown ? joints.closedFrownLine : joints.closedSmileLine;
    const curveStrength = isFrown
      ? 0.25 + Math.min(1, Math.abs(smileAvg)) * 1.15
      : 0.18 + Math.max(0, smileAvg) * 1.15;
    const closedWidth = mw * clampFacial(0.86 * widthScale * (1 - lipPress * 0.08), 0.42, 1.24);
    const closedOffsetY = isFrown
      ? m.cavityPos[1] + mw * (0.06 + Math.abs(smileAvg) * 0.08)
      : m.cavityPos[1] - mw * (0.04 + Math.max(0, smileAvg) * 0.06);

    activeLine.position.set(0, closedOffsetY, m.cavityPos[2] + 0.0008);
    activeLine.scale.set(
      closedWidth,
      mw * curveStrength,
      mw * (0.94 + round * 0.08)
    );
    activeLine.rotation.z = (smileL - smileR) * 0.16;
    return;
  }

  // OPEN MOUTH (SPEECH VISEMES, SURPRISE, LAUGH, CRY, CLENCH)
  joints.closedSmileLine.visible = false;
  joints.closedFrownLine.visible = false;

  const openSpan = clampFacial(
    jaw * 0.62 + teethClench * 0.18 + Math.max(0, upperLift) * 0.16 + Math.max(0, lowerDrop) * 0.14,
    0.10,
    0.82
  );
  const roundLipBoost = 1.0 + round * 0.16;

  // Upper lip rim lifts cleanly along the curved face
  const upperOffsetY = mw * (0.14 * openSpan + Math.max(0, upperLift) * 0.16);
  joints.upperLipRig.position.set(
    m.upperLipPos[0],
    m.upperLipPos[1] + upperOffsetY,
    m.upperLipPos[2] + round * mw * 0.06
  );
  joints.upperLipRig.scale.set(
    widthScale,
    roundLipBoost * (0.95 + openSpan * 0.18),
    1.0 + round * 0.16
  );
  joints.upperLipRig.rotation.x = -upperLift * 0.06;
  joints.upperLipRig.rotation.z = (smileL - smileR) * 0.07;

  // Lower lip rim drops smoothly downward along the face contour (hugging curvature in Z!)
  const lowerExtraDrop = mw * (0.58 * openSpan + Math.max(0, lowerDrop) * 0.18);
  const lowerCurveBackZ = -openSpan * mw * 0.14 + (lowerDrop < 0 ? lowerDrop * mw * 0.16 : 0);
  joints.lowerLipRig.position.set(
    m.lowerLipPos[0],
    m.lowerLipPos[1] - lowerExtraDrop,
    m.lowerLipPos[2] + lowerCurveBackZ + round * mw * 0.05
  );
  joints.lowerLipRig.scale.set(
    widthScale * (1 - openSpan * 0.08),
    roundLipBoost * (0.95 + openSpan * 0.15),
    1.0 + round * 0.16
  );

  // Subtle corner connectors bridging upper and lower lip ends
  const midCornerY = m.cavityPos[1] - openSpan * mw * 0.22;
  const cornerX = m.cornerLPos[0] * widthScale * (1 - openSpan * 0.06);
  const cornerZ = m.cavityPos[2] - mw * 0.18 * widthScale + 0.001;
  joints.mouthCornerL.position.set(cornerX, midCornerY + smileL * mw * 0.18, cornerZ);
  joints.mouthCornerL.scale.set(1.0, 0.9 + openSpan * 0.9, 1.0);

  joints.mouthCornerR.position.set(-cornerX, midCornerY + smileR * mw * 0.18, cornerZ);
  joints.mouthCornerR.scale.set(1.0, 0.9 + openSpan * 0.9, 1.0);

  // Curved dark oral cavity nestled neatly between upper and lower lip rims
  joints.mouthCavity.visible = true;
  const cavityCenterY = m.cavityPos[1] - openSpan * mw * 0.24;
  joints.mouthCavity.position.set(
    m.cavityPos[0],
    cavityCenterY,
    m.cavityPos[2] - openSpan * mw * 0.06
  );
  joints.mouthCavity.scale.set(
    mw * 0.94 * clampFacial(widthScale, 0.48, 1.26),
    mw * (0.18 + openSpan * 0.72),
    mw * 0.96
  );

  // Crisp white upper teeth strip neatly aligned at top of mouth opening
  const showUpperTeeth = jaw > 0.06 || teethClench > 0.14 || upperLift > 0.22;
  joints.upperTeeth.visible = showUpperTeeth;
  if (showUpperTeeth) {
    joints.upperTeeth.position.set(
      m.upperTeethPos[0],
      m.upperTeethPos[1] + Math.max(0, upperLift) * mw * 0.04,
      m.upperTeethPos[2]
    );
    joints.upperTeeth.scale.set(
      clampFacial(widthScale * 0.90, 0.48, 1.12),
      clampFacial(0.55 + openSpan * 0.65, 0.55, 1.0),
      1.0
    );
  }

  // Lower teeth & mobile pink tongue inside jawPivot
  const showLowerTeeth = jaw > 0.18 || teethClench > 0.24 || tongueH > 0.35;
  joints.lowerTeeth.visible = showLowerTeeth;
  if (showLowerTeeth) {
    joints.lowerTeeth.position.set(
      0,
      m.lowerLipPos[1] - lowerExtraDrop + mw * 0.16,
      m.lowerLipPos[2] + lowerCurveBackZ - 0.0005
    );
    joints.lowerTeeth.scale.set(
      clampFacial(widthScale * 0.84, 0.46, 1.06),
      clampFacial(0.6 + openSpan * 0.45, 0.6, 1.0),
      1.0
    );
    joints.tongue.position.set(
      m.tongueBasePos[0],
      m.tongueBasePos[1] + tongueH * mw * 0.26,
      m.tongueBasePos[2] + tongueOut * mw * 0.14
    );
    joints.tongue.rotation.x = -tongueH * 0.22;
    joints.tongue.scale.set(
      mw * (0.56 - tongueOut * 0.06),
      mw * (0.36 + tongueH * 0.16),
      mw * 0.42
    );
  }
}

/**
 * Full 28-channel UniversalFacialState applier for Pedro's sculpted face rig.
 * Keeps Pedro's original identity, mustache anchor, and proportions 100% intact
 * while unlocking all 15 visemes, 20 emotions, independent L/R eyes/brows/smiles, tongue & cheeks.
 */
export function applyUniversalFacialStateToPedro(
  joints: PedroFacialJoints,
  state: UniversalFacialState
): void {
  const b = joints.baseTransforms;

  const jaw = clampFacial(state.jawOpen, 0, 1);
  const width = clampFacial(state.mouthWidth, -1, 1);
  const round = clampFacial(state.lipRound, 0, 1);
  const upperLift = clampFacial(state.upperLipLift, -0.35, 1);
  const lowerDrop = clampFacial(state.lowerLipDrop, -0.35, 1);
  const smileL = clampFacial(state.smileL, -1, 1);
  const smileR = clampFacial(state.smileR, -1, 1);
  const smileAvg = (smileL + smileR) * 0.5;
  const cheekL = clampFacial(state.cheekL, -0.5, 1);
  const cheekR = clampFacial(state.cheekR, -0.5, 1);
  const tongueH = clampFacial(state.tongueHeight, 0, 1);
  const tongueOut = clampFacial(state.tongueOut, 0, 1);
  const browRaiseL = clampFacial(state.browRaiseL, -1, 1);
  const browRaiseR = clampFacial(state.browRaiseR, -1, 1);
  const browTiltL = clampFacial(state.browTiltL, -1, 1);
  const browTiltR = clampFacial(state.browTiltR, -1, 1);
  const eyeOpenL = clampFacial(state.eyeOpenL, 0, 1.35);
  const eyeOpenR = clampFacial(state.eyeOpenR, 0, 1.35);
  const squintL = clampFacial(state.eyeSquintL, 0, 1);
  const squintR = clampFacial(state.eyeSquintR, 0, 1);
  const gazeX = clampFacial(state.gazeX, -1, 1);
  const gazeY = clampFacial(state.gazeY, -1, 1);
  const tension = clampFacial(state.tension, 0, 1);
  const lipPress = clampFacial(state.lipPress, 0, 1);
  const cheekPuff = clampFacial(state.cheekPuff, 0, 1);
  const teethClench = clampFacial(state.teethClench, 0, 1);

  // 1. Articulated Eyeballs
  const eyeYaw = gazeX * 0.34;
  const eyePitch = -gazeY * 0.25;
  joints.eyeBallL.rotation.set(eyePitch, eyeYaw, 0);
  joints.eyeBallR.rotation.set(eyePitch, eyeYaw, 0);

  // 2. Independent Eyelids (blink, wink, squint, wide surprise/terror)
  const applyPedroEye = (
    upperLid: THREE.Group,
    lowerLid: THREE.Group,
    openVal: number,
    squintVal: number,
    sideSign: number
  ) => {
    const closeAmt = clampFacial(1 - openVal, 0, 1);
    const wideAmt = Math.max(0, openVal - 1) / 0.35;
    const gazeLidFollow = -gazeY * 0.14 * (1 - closeAmt);
    const upperBase = -0.58 - wideAmt * 0.26 + squintVal * 0.18 + tension * 0.08 + gazeLidFollow;
    upperLid.rotation.x = THREE.MathUtils.lerp(upperBase, 0.56, closeAmt);
    upperLid.rotation.z = sideSign * (-0.04 + squintVal * 0.04);

    const lowerBase = 0.36 - squintVal * 0.26 + wideAmt * 0.08;
    lowerLid.rotation.x = THREE.MathUtils.lerp(lowerBase, -0.1, closeAmt);
  };

  applyPedroEye(joints.upperLidL, joints.lowerLidL, eyeOpenL, squintL, 1);
  applyPedroEye(joints.upperLidR, joints.lowerLidR, eyeOpenR, squintR, -1);

  // 3. Independent Eyebrows
  joints.browL.position.set(
    b.browLPos[0] - Math.max(0, browTiltL) * 0.004 - tension * 0.002,
    b.browLPos[1] + browRaiseL * 0.011,
    b.browLPos[2] + Math.max(0, browRaiseL) * 0.0018
  );
  joints.browL.rotation.set(0, 0, browTiltL * 0.28);

  joints.browR.position.set(
    b.browRPos[0] + Math.max(0, browTiltR) * 0.004 + tension * 0.002,
    b.browRPos[1] + browRaiseR * 0.011,
    b.browRPos[2] + Math.max(0, browRaiseR) * 0.0018
  );
  joints.browR.rotation.set(0, 0, -browTiltR * 0.28);

  // 4. Optional Cheek Cushions (smile warmth & cheek puff)
  if (joints.cheekL && joints.cheekR && b.cheekLPos && b.cheekRPos) {
    joints.cheekL.position.set(
      b.cheekLPos[0] + cheekPuff * 0.008,
      b.cheekLPos[1] + Math.max(-0.2, cheekL) * 0.005,
      b.cheekLPos[2] + cheekPuff * 0.012 + Math.max(0, cheekL) * 0.004
    );
    joints.cheekL.scale.set(
      1 + cheekPuff * 0.44 + Math.max(0, cheekL) * 0.14,
      1 + cheekPuff * 0.28 + Math.max(0, cheekL) * 0.12,
      1 + cheekPuff * 0.62 + Math.max(0, cheekL) * 0.18
    );

    joints.cheekR.position.set(
      b.cheekRPos[0] - cheekPuff * 0.008,
      b.cheekRPos[1] + Math.max(-0.2, cheekR) * 0.005,
      b.cheekRPos[2] + cheekPuff * 0.012 + Math.max(0, cheekR) * 0.004
    );
    joints.cheekR.scale.set(
      1 + cheekPuff * 0.44 + Math.max(0, cheekR) * 0.14,
      1 + cheekPuff * 0.28 + Math.max(0, cheekR) * 0.12,
      1 + cheekPuff * 0.62 + Math.max(0, cheekR) * 0.18
    );
  }

  // 5. Coordinated Mouth, Jaw, Mustache, Teeth & Tongue
  const mouthWidthScale = clampFacial(
    1.0 + width * 0.24 + smileAvg * 0.12 - round * 0.30 - lipPress * 0.06,
    0.60,
    1.34
  );
  const lipForwardZ = round * 0.0068 - lipPress * 0.0022;

  joints.jawPivot.rotation.x = Math.max(
    -0.03,
    jaw * 0.36 + Math.max(0, lowerDrop) * 0.05 - lipPress * 0.03
  );

  // Upper lip + anchored mustache
  const upperLiftOffsetY =
    upperLift * 0.0044 + jaw * 0.0024 + teethClench * 0.0024 - lipPress * 0.0016;
  joints.upperLipRig.position.set(
    b.upperLipPos[0],
    b.upperLipPos[1] + upperLiftOffsetY,
    b.upperLipPos[2] + lipForwardZ * 0.85
  );
  joints.upperLipRig.scale.set(
    mouthWidthScale,
    1.0 + round * 0.12 - lipPress * 0.18,
    1.0 + round * 0.24
  );
  joints.upperLipRig.rotation.x = -upperLift * 0.08 - round * 0.07;
  joints.upperLipRig.rotation.z = (smileL - smileR) * 0.05;

  joints.mustacheAnchor.position.set(
    0,
    Math.max(0, upperLift) * 0.0014 + smileAvg * 0.0008,
    round * 0.0016
  );
  joints.mustacheAnchor.scale.set(
    clampFacial(1.0 + width * 0.08 + smileAvg * 0.06 - round * 0.11, 0.86, 1.14),
    1.0,
    1.0
  );

  // Lower lip inside jawPivot
  const lowerTuckZ = lowerDrop < 0 ? lowerDrop * 0.008 : 0;
  joints.lowerLipRig.position.set(
    b.lowerLipPos[0],
    b.lowerLipPos[1] - lowerDrop * 0.0042 + lipPress * 0.0016,
    b.lowerLipPos[2] + lipForwardZ * 0.92 + lowerTuckZ
  );
  joints.lowerLipRig.scale.set(
    mouthWidthScale * (1 - jaw * 0.06),
    1.0 + round * 0.16 - lipPress * 0.18,
    1.0 + round * 0.26
  );

  // Mouth corners
  const cornerDrop = jaw * 0.0056;
  const cornerPullZ = -width * 0.0024 + lipForwardZ * 0.48;
  joints.mouthCornerL.position.set(
    b.cornerLPos[0] * mouthWidthScale,
    b.cornerLPos[1] + smileL * 0.0058 - cornerDrop,
    b.cornerLPos[2] + cornerPullZ - smileL * 0.0022
  );
  joints.mouthCornerL.scale.set(1.0, 1.0 + jaw * 0.65, 1.0 + round * 0.2);

  joints.mouthCornerR.position.set(
    b.cornerRPos[0] * mouthWidthScale,
    b.cornerRPos[1] + smileR * 0.0058 - cornerDrop,
    b.cornerRPos[2] + cornerPullZ - smileR * 0.0022
  );
  joints.mouthCornerR.scale.set(1.0, 1.0 + jaw * 0.65, 1.0 + round * 0.2);

  // Inner mouth cavity
  const showCavity = jaw > 0.05 || teethClench > 0.16 || upperLift > 0.36;
  joints.mouthCavity.visible = showCavity;
  if (showCavity) {
    joints.mouthCavity.position.set(
      b.cavityPos[0],
      b.cavityPos[1] - jaw * 0.0068,
      b.cavityPos[2] + lipForwardZ * 0.25
    );
    joints.mouthCavity.scale.set(
      clampFacial(mouthWidthScale * 0.94, 0.58, 1.18),
      clampFacial(0.32 + jaw * 1.12 + teethClench * 0.32, 0.3, 1.48),
      1.0
    );
  }

  // Upper teeth
  const showUpperTeeth = jaw > 0.07 || teethClench > 0.16 || upperLift > 0.28;
  joints.upperTeeth.visible = showUpperTeeth;
  if (showUpperTeeth) {
    joints.upperTeeth.position.set(
      b.upperTeethPos[0],
      b.upperTeethPos[1] + Math.max(0, upperLift) * 0.0012,
      b.upperTeethPos[2]
    );
    joints.upperTeeth.scale.set(clampFacial(mouthWidthScale * 0.94, 0.62, 1.1), 1.0, 1.0);
  }

  // Lower teeth & mobile tongue
  const showLowerTeeth = jaw > 0.16 || teethClench > 0.24 || tongueH > 0.35;
  joints.lowerTeeth.visible = showLowerTeeth;
  if (showLowerTeeth) {
    joints.lowerTeeth.scale.set(clampFacial(mouthWidthScale * 0.92, 0.6, 1.08), 1.0, 1.0);
    if (joints.tongueMesh) {
      joints.tongueMesh.position.set(
        0,
        -0.0028 + tongueH * 0.0072,
        -0.008 + tongueOut * 0.0085 + tongueH * 0.0032
      );
      joints.tongueMesh.rotation.x = -tongueH * 0.34;
      joints.tongueMesh.scale.set(
        1.0 - tongueOut * 0.12,
        1.0 + tongueH * 0.32,
        1.0 + tongueOut * 0.36
      );
    }
  }

  // Closed parting line
  const showSmileLine = jaw < 0.065 && teethClench < 0.16 && upperLift < 0.24;
  joints.smileLine.visible = showSmileLine;
  if (showSmileLine) {
    joints.smileLine.position.set(0, smileAvg * 0.0022, lipForwardZ * 0.5);
    joints.smileLine.scale.set(mouthWidthScale, 1.0 + smileAvg * 0.36, 1.0);
    joints.smileLine.rotation.z = (smileL - smileR) * 0.12;
  }
}
