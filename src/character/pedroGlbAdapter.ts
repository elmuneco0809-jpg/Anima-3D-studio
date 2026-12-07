import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { PEDRO_METRICS } from './pedroConfig';
import { clamp, type PedroFacialState } from './pedroFaceRig';

export type PedroDisplayMode = 'base' | 'glb' | 'compare';
export type YawQuarterTurns = 0 | 1 | 2 | 3;

export interface GlbAnimationClipInfo {
  index: number;
  name: string;
  duration: number;
}

export interface GlbFacialCapabilities {
  hasMorphLipSync: boolean;
  hasMorphExpressions: boolean;
  hasJawBone: boolean;
  hasEyeBones: boolean;
  hasHeadBone: boolean;
  matchedMorphCount: number;
  matchedBoneCount: number;
}

export interface LoadedGlbSummary {
  fileName: string;
  fileSizeBytes: number;
  rawHeightMeters: number;
  calibratedHeightMeters: number;
  meshCount: number;
  boneCount: number;
  morphTargetCount: number;
  animations: GlbAnimationClipInfo[];
  capabilities: GlbFacialCapabilities;
  headTargetY: number;
  yawQuarterTurns: YawQuarterTurns;
}

export type GlbMorphChannel =
  | 'jawOpen'
  | 'mouthClose'
  | 'mouthFunnel'
  | 'mouthPucker'
  | 'mouthSmileL'
  | 'mouthSmileR'
  | 'mouthSmile'
  | 'mouthFrownL'
  | 'mouthFrownR'
  | 'mouthFrown'
  | 'mouthStretchL'
  | 'mouthStretchR'
  | 'mouthStretch'
  | 'mouthUpperUp'
  | 'visemeAA'
  | 'visemeEE'
  | 'visemeII'
  | 'visemeOH'
  | 'visemeOU'
  | 'visemePP'
  | 'browInnerUp'
  | 'browOuterUpL'
  | 'browOuterUpR'
  | 'browDownL'
  | 'browDownR'
  | 'browDown'
  | 'eyeBlinkL'
  | 'eyeBlinkR'
  | 'eyeBlink'
  | 'eyeSquintL'
  | 'eyeSquintR'
  | 'eyeSquint'
  | 'eyeLookInL'
  | 'eyeLookOutL'
  | 'eyeLookInR'
  | 'eyeLookOutR'
  | 'eyeLookUpL'
  | 'eyeLookUpR'
  | 'eyeLookDownL'
  | 'eyeLookDownR';

export type GlbBoneRole = 'jaw' | 'head' | 'neck' | 'eyeL' | 'eyeR';

export interface MorphTargetRef {
  influences: number[];
  index: number;
}

export interface BoneBinding {
  role: GlbBoneRole;
  bone: THREE.Object3D;
  baseRotation: THREE.Euler;
}

export interface GlbFacialBindings {
  morphs: Partial<Record<GlbMorphChannel, MorphTargetRef[]>>;
  bones: Partial<Record<GlbBoneRole, BoneBinding>>;
  capabilities: GlbFacialCapabilities;
}

export interface RawBoxBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface GlbNormalizationResult {
  scale: number;
  offset: [number, number, number];
  rawHeight: number;
  calibratedHeight: number;
}

export interface PedroGlbHandle {
  group: THREE.Group;
  summary: LoadedGlbSummary;
  bindings: GlbFacialBindings;
  setYawQuarterTurns: (turns: YawQuarterTurns) => void;
  setActiveClip: (clipIndex: number | null, playing: boolean) => void;
  setAnimationPlaying: (playing: boolean) => void;
  stepAnimation: (dtSec: number) => boolean;
  applyFacialState: (state: PedroFacialState, allowHeadMotion?: boolean) => void;
  dispose: () => void;
}

function normalizeSymbolName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^(wolf3d_|cc_base_|arkit_|blendshape\.|vrc\.v_|fcl_|morph_|bs_)/i, '')
    .replace(/[\s.:-]+/g, '_');
}

function detectSide(name: string): 'left' | 'right' | 'both' {
  const lower = name.toLowerCase();
  if (
    /(^|_)(left|l|izq|izquierda)(_|$)/.test(lower) ||
    /^left[a-z]/i.test(name) ||
    /left$/i.test(name) ||
    /_l$/i.test(lower) ||
    /\.l$/i.test(lower)
  ) {
    return 'left';
  }
  if (
    /(^|_)(right|r|der|derecha)(_|$)/.test(lower) ||
    /^right[a-z]/i.test(name) ||
    /right$/i.test(name) ||
    /_r$/i.test(lower) ||
    /\.r$/i.test(lower)
  ) {
    return 'right';
  }
  return 'both';
}

/**
 * Maps ARKit, Ready Player Me / Oculus Visemes, VRM, Blender, and Spanish morph target names
 * to canonical facial channels used by Pedro's facial & audio lip-sync engine.
 */
export function classifyMorphTargetName(rawName: string): GlbMorphChannel | null {
  if (!rawName) return null;
  const side = detectSide(rawName);
  const norm = normalizeSymbolName(rawName);
  const compact = norm.replace(/_/g, '');

  // Visemes (Oculus / Ready Player Me / VRM)
  if (/^viseme_?(aa|a)$/.test(norm) || /^(aa|a|mth_a|v_aa)$/.test(norm)) return 'visemeAA';
  if (/^viseme_?(ee|e)$/.test(norm) || /^(ee|e|mth_e|v_ee)$/.test(norm)) return 'visemeEE';
  if (/^viseme_?(ih|ii|i)$/.test(norm) || /^(ih|ii|i|mth_i|v_ih)$/.test(norm)) return 'visemeII';
  if (/^viseme_?(oh|o)$/.test(norm) || /^(oh|o|mth_o|v_oh)$/.test(norm)) return 'visemeOH';
  if (/^viseme_?(ou|u)$/.test(norm) || /^(ou|u|mth_u|v_ou)$/.test(norm)) return 'visemeOU';
  if (/^viseme_?(pp|sil|mbp|p|b|m)$/.test(norm) || /^(pp|mth_close|v_pp)$/.test(norm)) {
    return 'visemePP';
  }

  // Jaw & Mouth opening
  if (
    compact.includes('jawopen') ||
    compact.includes('mouthopen') ||
    compact.includes('bocaabierta') ||
    compact.includes('mandibula') ||
    norm === 'open'
  ) {
    return 'jawOpen';
  }
  if (compact.includes('mouthclose') || compact.includes('bocacerrada')) {
    return 'mouthClose';
  }
  if (compact.includes('mouthfunnel') || compact.includes('mth_o')) {
    return 'mouthFunnel';
  }
  if (compact.includes('mouthpucker') || compact.includes('mouthround') || compact.includes('pucker')) {
    return 'mouthPucker';
  }

  // Smile / Frown / Stretch / Upper Lip
  if (
    compact.includes('mouthsmile') ||
    compact.includes('smile') ||
    compact.includes('sonrisa') ||
    norm === 'happy' ||
    norm === 'joy' ||
    norm === 'mth_fun'
  ) {
    if (side === 'left') return 'mouthSmileL';
    if (side === 'right') return 'mouthSmileR';
    return 'mouthSmile';
  }
  if (
    compact.includes('mouthfrown') ||
    compact.includes('frown') ||
    norm === 'sad' ||
    norm === 'sorrow' ||
    norm === 'mth_sorrow'
  ) {
    if (side === 'left') return 'mouthFrownL';
    if (side === 'right') return 'mouthFrownR';
    return 'mouthFrown';
  }
  if (compact.includes('mouthstretch') || compact.includes('mouthwide')) {
    if (side === 'left') return 'mouthStretchL';
    if (side === 'right') return 'mouthStretchR';
    return 'mouthStretch';
  }
  if (compact.includes('mouthupperup') || compact.includes('upperlip')) {
    return 'mouthUpperUp';
  }

  // Eyebrows
  if (compact.includes('browinnerup') || compact.includes('brw_sorrow') || compact.includes('cejasarriba')) {
    return 'browInnerUp';
  }
  if (compact.includes('browouterup') || compact.includes('browup') || compact.includes('brw_surprised')) {
    return side === 'right' ? 'browOuterUpR' : 'browOuterUpL';
  }
  if (compact.includes('browdown') || compact.includes('brw_angry') || compact.includes('cejasabajo')) {
    if (side === 'left') return 'browDownL';
    if (side === 'right') return 'browDownR';
    return 'browDown';
  }

  // Eyes: Blink, Squint, Gaze
  if (
    compact.includes('eyeblink') ||
    compact.includes('eyeclose') ||
    compact.includes('parpadeo') ||
    norm === 'blink' ||
    norm === 'blink_l' ||
    norm === 'blink_r'
  ) {
    if (side === 'left') return 'eyeBlinkL';
    if (side === 'right') return 'eyeBlinkR';
    return 'eyeBlink';
  }
  if (compact.includes('eyesquint') || compact.includes('squint')) {
    if (side === 'left') return 'eyeSquintL';
    if (side === 'right') return 'eyeSquintR';
    return 'eyeSquint';
  }
  if (compact.includes('eyelookin')) {
    return side === 'right' ? 'eyeLookInR' : 'eyeLookInL';
  }
  if (compact.includes('eyelookout')) {
    return side === 'right' ? 'eyeLookOutR' : 'eyeLookOutL';
  }
  if (compact.includes('eyelookup')) {
    return side === 'right' ? 'eyeLookUpR' : 'eyeLookUpL';
  }
  if (compact.includes('eyelookdown')) {
    return side === 'right' ? 'eyeLookDownR' : 'eyeLookDownL';
  }

  return null;
}

/**
 * Identifies standard facial/head skeleton bones (Mixamo, Ready Player Me, Blender, CC4, VRM)
 * while filtering out helper/end bones.
 */
export function classifyBoneName(rawName: string): GlbBoneRole | null {
  if (!rawName) return null;
  const cleaned = rawName
    .trim()
    .toLowerCase()
    .replace(/^mixamorig\d*[:_]?/, '')
    .replace(/^cc_base_/, '')
    .replace(/^bip01_?/, '')
    .replace(/[\s.:-]+/g, '_');

  if (
    /eyelid|eyebrow|eyelash|socket|hair/.test(cleaned) ||
    /(^|_)(end|tip|top|nub|target|ik|pole|lid|brow|lash)(_|$)/.test(cleaned) ||
    /(top_end|end|tip|nub)$/.test(cleaned)
  ) {
    return null;
  }

  if (/(^|_)(jaw|jawroot|mandibula|chin_bone)(_|$)/.test(cleaned) || cleaned === 'jaw') {
    return 'jaw';
  }

  if (/(^|_)(eye|ojo|eyeball)(_|$)/.test(cleaned) || /lefteye|righteye|eye_l|eye_r/.test(cleaned)) {
    const side = detectSide(rawName);
    if (side === 'left') return 'eyeL';
    if (side === 'right') return 'eyeR';
    return null;
  }

  if (/(^|_)(head|cabeza)(_|$)/.test(cleaned) || cleaned === 'head') {
    return 'head';
  }

  if (/(^|_)(neck|cuello)(_|$)/.test(cleaned) || cleaned === 'neck') {
    return 'neck';
  }

  return null;
}

/**
 * Pure scale & floor-grounding calibration to normalize any loaded GLB to exact 1.75 m
 * with feet planted at y = 0 and centered cleanly on X and Z.
 */
export function computeGlbNormalization(
  rawBounds: RawBoxBounds,
  targetHeight: number = PEDRO_METRICS.totalHeight
): GlbNormalizationResult {
  const rawHeight = rawBounds.maxY - rawBounds.minY;
  if (!Number.isFinite(rawHeight) || rawHeight <= 1e-5) {
    return {
      scale: 1,
      offset: [0, 0, 0],
      rawHeight: 0,
      calibratedHeight: targetHeight,
    };
  }

  const scale = targetHeight / rawHeight;
  const centerX = (rawBounds.minX + rawBounds.maxX) * 0.5;
  const centerZ = (rawBounds.minZ + rawBounds.maxZ) * 0.5;

  return {
    scale,
    offset: [-centerX * scale, -rawBounds.minY * scale, -centerZ * scale],
    rawHeight,
    calibratedHeight: rawHeight * scale,
  };
}

function setMorphChannel(
  morphs: GlbFacialBindings['morphs'],
  channel: GlbMorphChannel,
  value: number
): void {
  const refs = morphs[channel];
  if (!refs || refs.length === 0) return;
  const v = clamp(value, 0, 1);
  for (let i = 0; i < refs.length; i++) {
    const ref = refs[i];
    if (ref.index >= 0 && ref.index < ref.influences.length) {
      ref.influences[ref.index] = v;
    }
  }
}

/**
 * Applies Pedro's canonical `PedroFacialState` to a loaded GLB's discovered morph targets
 * and/or facial skeleton bones. Purely deterministic: calling repeatedly with the same state
 * produces identical influences and bone rotations with zero cumulative drift.
 */
export function applyFacialStateToGlbBindings(
  bindings: GlbFacialBindings,
  rawState: PedroFacialState,
  allowHeadMotion = false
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

  const { morphs, bones } = bindings;

  // --- Layer 1: Morph Targets (ARKit + Oculus Visemes + VRM) ---
  const smilePos = Math.max(0, smile);
  const frownPos = Math.max(0, -smile);
  const stretchPos = Math.max(0, lipStretch);
  const puckerPos = clamp(lipRound * 0.85 + Math.max(0, -lipStretch) * 0.35, 0, 1);
  const funnelPos = clamp(lipRound * 0.72 + jawOpen * lipRound * 0.45, 0, 1);

  setMorphChannel(morphs, 'jawOpen', jawOpen * 0.92);
  setMorphChannel(morphs, 'mouthClose', clamp((0.06 - jawOpen) * 8, 0, 1) * 0.25);
  setMorphChannel(morphs, 'mouthFunnel', funnelPos);
  setMorphChannel(morphs, 'mouthPucker', puckerPos);
  setMorphChannel(morphs, 'mouthSmileL', smilePos);
  setMorphChannel(morphs, 'mouthSmileR', smilePos);
  setMorphChannel(morphs, 'mouthSmile', smilePos);
  setMorphChannel(morphs, 'mouthFrownL', frownPos);
  setMorphChannel(morphs, 'mouthFrownR', frownPos);
  setMorphChannel(morphs, 'mouthFrown', frownPos);
  setMorphChannel(morphs, 'mouthStretchL', stretchPos);
  setMorphChannel(morphs, 'mouthStretchR', stretchPos);
  setMorphChannel(morphs, 'mouthStretch', stretchPos);
  setMorphChannel(morphs, 'mouthUpperUp', Math.max(0, upperLipLift));

  // Viseme channel decomposition for Oculus / Ready Player Me / VRM avatars
  const visAA = clamp(jawOpen * (1 - lipRound * 0.65) * (1 - stretchPos * 0.45), 0, 1);
  const visEE = clamp(stretchPos * (0.35 + jawOpen * 0.75), 0, 1);
  const visII = clamp(stretchPos * 0.55 * (1 - jawOpen * 0.35), 0, 1);
  const visOH = clamp(lipRound * (0.45 + jawOpen * 0.75), 0, 1);
  const visOU = clamp(lipRound * (0.75 - jawOpen * 0.25), 0, 1);
  const visPP = clamp(1 - jawOpen * 4.0, 0, 1) * 0.25;

  setMorphChannel(morphs, 'visemeAA', visAA);
  setMorphChannel(morphs, 'visemeEE', visEE);
  setMorphChannel(morphs, 'visemeII', visII);
  setMorphChannel(morphs, 'visemeOH', visOH);
  setMorphChannel(morphs, 'visemeOU', visOU);
  setMorphChannel(morphs, 'visemePP', visPP);

  // Brows
  const innerUp = clamp(
    Math.max(0, -(browTiltL + browTiltR) * 0.5) * 0.9 +
      Math.max(0, (browRaiseL + browRaiseR) * 0.5) * 0.45,
    0,
    1
  );
  setMorphChannel(morphs, 'browInnerUp', innerUp);
  setMorphChannel(morphs, 'browOuterUpL', Math.max(0, browRaiseL));
  setMorphChannel(morphs, 'browOuterUpR', Math.max(0, browRaiseR));
  const browDownL = clamp(Math.max(0, -browRaiseL) + Math.max(0, browTiltL) * 0.55, 0, 1);
  const browDownR = clamp(Math.max(0, -browRaiseR) + Math.max(0, browTiltR) * 0.55, 0, 1);
  setMorphChannel(morphs, 'browDownL', browDownL);
  setMorphChannel(morphs, 'browDownR', browDownR);
  setMorphChannel(morphs, 'browDown', (browDownL + browDownR) * 0.5);

  // Eyes
  setMorphChannel(morphs, 'eyeBlinkL', blink);
  setMorphChannel(morphs, 'eyeBlinkR', blink);
  setMorphChannel(morphs, 'eyeBlink', blink);
  setMorphChannel(morphs, 'eyeSquintL', eyeSquint);
  setMorphChannel(morphs, 'eyeSquintR', eyeSquint);
  setMorphChannel(morphs, 'eyeSquint', eyeSquint);

  // Gaze (+gazeX = Pedro's left / viewer's right)
  setMorphChannel(morphs, 'eyeLookOutL', Math.max(0, gazeX));
  setMorphChannel(morphs, 'eyeLookInL', Math.max(0, -gazeX));
  setMorphChannel(morphs, 'eyeLookInR', Math.max(0, gazeX));
  setMorphChannel(morphs, 'eyeLookOutR', Math.max(0, -gazeX));
  setMorphChannel(morphs, 'eyeLookUpL', Math.max(0, gazeY));
  setMorphChannel(morphs, 'eyeLookUpR', Math.max(0, gazeY));
  setMorphChannel(morphs, 'eyeLookDownL', Math.max(0, -gazeY));
  setMorphChannel(morphs, 'eyeLookDownR', Math.max(0, -gazeY));

  // --- Layer 2: Skeleton Bones (relative to captured rest rotations) ---
  if (bones.jaw) {
    // If morph lip-sync is already driving the jaw, keep bone motion subtle to avoid double-opening
    const jawScale = bindings.capabilities.hasMorphLipSync ? 0.12 : 0.34;
    bones.jaw.bone.rotation.set(
      bones.jaw.baseRotation.x + jawOpen * jawScale,
      bones.jaw.baseRotation.y,
      bones.jaw.baseRotation.z
    );
  }

  if (bones.eyeL) {
    bones.eyeL.bone.rotation.set(
      bones.eyeL.baseRotation.x - gazeY * 0.18,
      bones.eyeL.baseRotation.y + gazeX * 0.24,
      bones.eyeL.baseRotation.z
    );
  }
  if (bones.eyeR) {
    bones.eyeR.bone.rotation.set(
      bones.eyeR.baseRotation.x - gazeY * 0.18,
      bones.eyeR.baseRotation.y + gazeX * 0.24,
      bones.eyeR.baseRotation.z
    );
  }

  if (allowHeadMotion && bones.head) {
    const subtlePitch = -jawOpen * 0.03 + Math.max(0, -smile) * 0.04;
    const subtleYaw = gazeX * 0.07;
    const subtleTilt = (browRaiseL - browRaiseR) * 0.05;
    bones.head.bone.rotation.set(
      bones.head.baseRotation.x + subtlePitch,
      bones.head.baseRotation.y + subtleYaw,
      bones.head.baseRotation.z + subtleTilt
    );
  }
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function disposeMaterialAndTextures(material: THREE.Material): void {
  const mat = material as unknown as Record<string, unknown>;
  const textureKeys = [
    'map',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'emissiveMap',
    'aoMap',
    'alphaMap',
    'bumpMap',
    'displacementMap',
    'clearcoatMap',
    'clearcoatNormalMap',
    'clearcoatRoughnessMap',
    'sheenColorMap',
    'sheenRoughnessMap',
    'specularIntensityMap',
    'specularColorMap',
    'transmissionMap',
    'thicknessMap',
  ];
  for (const key of textureKeys) {
    const tex = mat[key];
    if (tex && tex instanceof THREE.Texture) {
      tex.dispose();
    }
  }
  material.dispose();
}

function inspectAndBindGlb(root: THREE.Object3D): {
  meshCount: number;
  boneCount: number;
  morphTargetCount: number;
  bindings: GlbFacialBindings;
} {
  let meshCount = 0;
  let boneCount = 0;
  const uniqueMorphNames = new Set<string>();
  const morphs: Partial<Record<GlbMorphChannel, MorphTargetRef[]>> = {};
  const bones: Partial<Record<GlbBoneRole, BoneBinding>> = {};

  root.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      boneCount += 1;
      const role = classifyBoneName(obj.name);
      if (role && !bones[role]) {
        bones[role] = {
          role,
          bone: obj,
          baseRotation: obj.rotation.clone(),
        };
      }
    }

    if ((obj as THREE.Mesh).isMesh) {
      meshCount += 1;
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        mesh.frustumCulled = false;
      }

      if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
        for (const [name, index] of Object.entries(mesh.morphTargetDictionary)) {
          uniqueMorphNames.add(name);
          const channel = classifyMorphTargetName(name);
          if (channel) {
            if (!morphs[channel]) {
              morphs[channel] = [];
            }
            morphs[channel]!.push({
              influences: mesh.morphTargetInfluences,
              index,
            });
          }
        }
      }
    }
  });

  const lipSyncChannels: GlbMorphChannel[] = [
    'jawOpen',
    'visemeAA',
    'visemeEE',
    'visemeII',
    'visemeOH',
    'visemeOU',
    'mouthFunnel',
    'mouthPucker',
  ];
  const expressionChannels: GlbMorphChannel[] = [
    'mouthSmile',
    'mouthSmileL',
    'mouthSmileR',
    'mouthFrown',
    'mouthFrownL',
    'mouthFrownR',
    'browInnerUp',
    'browOuterUpL',
    'browOuterUpR',
    'browDown',
    'browDownL',
    'browDownR',
    'eyeBlink',
    'eyeBlinkL',
    'eyeBlinkR',
  ];

  const hasMorphLipSync = lipSyncChannels.some((ch) => (morphs[ch]?.length ?? 0) > 0);
  const hasMorphExpressions = expressionChannels.some((ch) => (morphs[ch]?.length ?? 0) > 0);

  const capabilities: GlbFacialCapabilities = {
    hasMorphLipSync,
    hasMorphExpressions,
    hasJawBone: Boolean(bones.jaw),
    hasEyeBones: Boolean(bones.eyeL || bones.eyeR),
    hasHeadBone: Boolean(bones.head),
    matchedMorphCount: Object.keys(morphs).length,
    matchedBoneCount: Object.keys(bones).length,
  };

  return {
    meshCount,
    boneCount,
    morphTargetCount: uniqueMorphNames.size,
    bindings: { morphs, bones, capabilities },
  };
}

/**
 * Loads and parses a local GLB/GLTF ArrayBuffer in-browser, calibrates it to exact 1.75 m
 * resting cleanly on y = 0, binds its AnimationMixer and facial morphs/bones, and returns
 * a self-contained handle with deterministic disposal.
 */
export async function loadPedroGlbFromBuffer(
  arrayBuffer: ArrayBuffer,
  fileName: string,
  options: {
    maxAnisotropy: number;
    initialYawQuarterTurns?: YawQuarterTurns;
  }
): Promise<PedroGlbHandle> {
  const loader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  loader.setDRACOLoader(dracoLoader);

  let gltf: GLTF;
  try {
    gltf = await new Promise<GLTF>((resolve, reject) => {
      loader.parse(
        arrayBuffer.slice(0),
        '',
        (parsed) => resolve(parsed),
        (err) => reject(err)
      );
    });
  } finally {
    dracoLoader.dispose();
  }

  const glbScene = gltf.scene || gltf.scenes[0];
  if (!glbScene) {
    throw new Error('El archivo GLB no contiene ninguna escena 3D válida.');
  }

  // Apply studio anisotropy to diffuse/color maps
  glbScene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (std && std.map) {
          std.map.anisotropy = options.maxAnisotropy;
        }
      }
    }
  });

  // Compute raw bounding box & normalize to exact 1.75 m grounded on y = 0
  glbScene.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(glbScene);
  if (rawBox.isEmpty()) {
    throw new Error('El archivo GLB no tiene geometría visible para mostrar.');
  }

  const norm = computeGlbNormalization({
    minX: rawBox.min.x,
    maxX: rawBox.max.x,
    minY: rawBox.min.y,
    maxY: rawBox.max.y,
    minZ: rawBox.min.z,
    maxZ: rawBox.max.z,
  });

  const rootGroup = new THREE.Group();
  rootGroup.name = 'Pedro_GLB_Root';

  const yawGroup = new THREE.Group();
  yawGroup.name = 'Pedro_GLB_Yaw';
  const initialYaw: YawQuarterTurns = options.initialYawQuarterTurns ?? 0;
  yawGroup.rotation.y = initialYaw * (Math.PI / 2);

  const normalizedGroup = new THREE.Group();
  normalizedGroup.name = 'Pedro_GLB_Normalized';
  normalizedGroup.scale.setScalar(norm.scale);
  normalizedGroup.position.set(norm.offset[0], norm.offset[1], norm.offset[2]);
  normalizedGroup.add(glbScene);

  yawGroup.add(normalizedGroup);
  rootGroup.add(yawGroup);
  rootGroup.updateMatrixWorld(true);

  const { meshCount, boneCount, morphTargetCount, bindings } = inspectAndBindGlb(glbScene);

  // Estimate head vertical target so Primer plano & 3/4 frame the GLB face accurately
  let headTargetY = 1.48;
  if (bindings.bones.head) {
    const headWorld = new THREE.Vector3();
    bindings.bones.head.bone.getWorldPosition(headWorld);
    if (Number.isFinite(headWorld.y) && headWorld.y > 0.8 && headWorld.y < 1.74) {
      headTargetY = clamp(headWorld.y - 0.04, 1.32, 1.58);
    }
  }

  // Setup AnimationMixer for embedded GLB clips
  const clips = gltf.animations ?? [];
  const mixer = clips.length > 0 ? new THREE.AnimationMixer(glbScene) : null;
  const actions: THREE.AnimationAction[] = mixer
    ? clips.map((clip) => mixer.clipAction(clip))
    : [];
  let activeClipIndex: number | null = null;
  let isPlayingClip = false;

  const animations: GlbAnimationClipInfo[] = clips.map((clip, index) => ({
    index,
    name: clip.name?.trim() || `Animación ${index + 1}`,
    duration: Number.isFinite(clip.duration) ? clip.duration : 0,
  }));

  const summary: LoadedGlbSummary = {
    fileName,
    fileSizeBytes: arrayBuffer.byteLength,
    rawHeightMeters: norm.rawHeight,
    calibratedHeightMeters: norm.calibratedHeight,
    meshCount,
    boneCount,
    morphTargetCount,
    animations,
    capabilities: bindings.capabilities,
    headTargetY,
    yawQuarterTurns: initialYaw,
  };

  const setYawQuarterTurns = (turns: YawQuarterTurns) => {
    summary.yawQuarterTurns = turns;
    yawGroup.rotation.y = turns * (Math.PI / 2);
  };

  const setActiveClip = (clipIndex: number | null, playing: boolean) => {
    if (!mixer) {
      activeClipIndex = null;
      isPlayingClip = false;
      return;
    }

    if (clipIndex === null || clipIndex < 0 || clipIndex >= actions.length) {
      mixer.stopAllAction();
      activeClipIndex = null;
      isPlayingClip = false;
      return;
    }

    const prevIndex = activeClipIndex;
    const nextAction = actions[clipIndex];

    if (prevIndex !== null && prevIndex !== clipIndex && actions[prevIndex]) {
      const prevAction = actions[prevIndex];
      nextAction.reset();
      nextAction.enabled = true;
      nextAction.setEffectiveWeight(1);
      nextAction.play();
      prevAction.crossFadeTo(nextAction, 0.25, true);
    } else if (prevIndex !== clipIndex) {
      mixer.stopAllAction();
      nextAction.reset();
      nextAction.enabled = true;
      nextAction.setEffectiveWeight(1);
      nextAction.play();
    }

    nextAction.paused = !playing;
    activeClipIndex = clipIndex;
    isPlayingClip = playing;
  };

  const setAnimationPlaying = (playing: boolean) => {
    if (!mixer || activeClipIndex === null || !actions[activeClipIndex]) {
      isPlayingClip = false;
      return;
    }
    actions[activeClipIndex].paused = !playing;
    isPlayingClip = playing;
  };

  const stepAnimation = (dtSec: number): boolean => {
    if (!mixer || activeClipIndex === null || !isPlayingClip) {
      return false;
    }
    mixer.update(dtSec);
    return true;
  };

  const applyFacialState = (state: PedroFacialState, allowHeadMotion = false) => {
    // Avoid overriding skeletal head rotation when an embedded GLB animation clip is actively playing
    const permitHead = allowHeadMotion && !(isPlayingClip && activeClipIndex !== null);
    applyFacialStateToGlbBindings(bindings, state, permitHead);
  };

  const dispose = () => {
    if (mixer) {
      mixer.stopAllAction();
      mixer.uncacheRoot(glbScene);
    }
    glbScene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach(disposeMaterialAndTextures);
        } else if (mesh.material) {
          disposeMaterialAndTextures(mesh.material);
        }
      }
    });
  };

  return {
    group: rootGroup,
    summary,
    bindings,
    setYawQuarterTurns,
    setActiveClip,
    setAnimationPlaying,
    stepAnimation,
    applyFacialState,
    dispose,
  };
}
