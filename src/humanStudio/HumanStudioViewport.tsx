import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {
  createAnimaCharacter,
  createCharacterFromConfig,
  type AnimaCharacterHandle,
} from '../../assets/characters/AnimaCharacterBuilder';
import {
  buildStylizedHumanRig,
  type StylizedHumanRig,
} from './StylizedHumanBuilder';
import {
  buildEvolutionShowcaseActors,
  computeStylizedHumanProportions,
  createDanielProfile,
  createElenaProfile,
  createPedroProfile,
  HUMAN_INTERACTIONS_CATALOG,
  HUMAN_OBJECT_GRASP_CATALOG,
  HUMAN_QUALITY_PROFILES,
} from './humanPresets';
import {
  COMPLEX_ACTION_CATALOG,
  evaluateComplexActionPose,
  evaluateCustomClipAtTime,
  evaluatePhysicalInteractionAtTime,
  HUMAN_PHYSICAL_INTERACTIONS,
  type ComplexActionId,
  type PhysicalInteractionPropState,
} from './humanAnimationEngine';
import {
  evaluateEverydayCinematicDemo,
  EVERYDAY_CINEMATIC_DURATION_SEC,
  type EverydayActorKeyframeState,
  type EverydayCinematicFrame,
} from './humanCinematicDemo';
import { bakeHumanRigAnimationClips } from './humanGlbAnimationBaker';
import {
  humanProfileToLegacyCharacterConfig,
  type HumanBodyRegionId,
  type HumanCharacterProfile,
  type HumanConversationTurn,
  type HumanCustomAnimationClip,
  type HumanDisplayRenderMode,
  type HumanEvolutionShowcaseSceneId,
  type HumanFurnitureVariantId,
  type HumanGlbBakePresetId,
  type HumanInteractableObjectId,
  type HumanInteractionId,
  type HumanLightingPresetId,
  type HumanLodLevel,
  type HumanPhysicalInteractionId,
  type HumanPreviewCameraId,
  type HumanQualityProfileId,
} from './humanTypes';

export type HumanViewportInteractionMode = 'observar' | 'seleccionar' | 'editar';

export interface HumanGlbExportOptions {
  presetIds?: readonly HumanGlbBakePresetId[];
  activeCustomClip?: HumanCustomAnimationClip | null;
  fps?: number;
}

export interface HumanGlbExportResult {
  blob: Blob;
  clipNames: string[];
}

export interface HumanStudioViewportHandle {
  exportGlb: (options?: HumanGlbExportOptions) => Promise<HumanGlbExportResult>;
  capturePng: () => string | null;
  resetCamera: () => void;
}

export interface HumanStudioViewportProps {
  profile: HumanCharacterProfile;
  cameraPreset: HumanPreviewCameraId;
  cameraNonce: number;
  lightingPreset: HumanLightingPresetId;
  displayMode: HumanDisplayRenderMode;
  qualityProfile: HumanQualityProfileId;
  lodLevel: HumanLodLevel;
  outlineEnabled: boolean;
  /** HBD 4.1 r2: maniquí de forma (sin ropa ni detalles íntimos; adultos). */
  mannequin?: boolean;
  animPlaying: boolean;
  windStrength: number;
  compareClassic: boolean;
  interactionMode: HumanViewportInteractionMode;
  activeInteractionId: HumanInteractionId | null;
  activeObjectId: HumanInteractableObjectId | null;
  activeConversationTurn: HumanConversationTurn | null;
  conversationSpeakerIsPrimary: boolean;
  evolutionShowcaseScene?: HumanEvolutionShowcaseSceneId | null;
  // Evolution 2.0: 12 Physical Interactions with contact IK & props
  activePhysicalInteractionId?: HumanPhysicalInteractionId | null;
  activeComplexActionId?: ComplexActionId | null;
  complexActionProgressOverride?: number | null;
  furnitureVariant?: HumanFurnitureVariantId;
  stairDirection?: 'up' | 'down';
  physicalTimeOverrideSec?: number | null;
  onPhysicalPhaseLabel?: (label: string) => void;
  // Evolution 2.0: Real Keyframe Timeline Clip playback
  activeCustomClip?: HumanCustomAnimationClip | null;
  clipPlaying?: boolean;
  clipTimeSec?: number;
  clipScrubNonce?: number;
  onClipTimeUpdate?: (timeSec: number) => void;
  // Evolution 2.0: Everyday Cinematic Demo (Elena, Daniel, Pedro)
  everydayCinematicActive?: boolean;
  everydayDemoPlaying?: boolean;
  everydayDemoTimeSec?: number;
  everydayScrubNonce?: number;
  onEverydayDemoTick?: (info: {
    timeSec: number;
    chapterId: EverydayCinematicFrame['chapter']['id'];
    chapterLabel: string;
    chapterSummary: string;
    elenaTag: string;
    danielTag: string;
    pedroTag: string;
  }) => void;
  selectedRegion: HumanBodyRegionId | null;
  onSelectRegion?: (region: HumanBodyRegionId) => void;
  onRigStats?: (stats: { triangles: number; heightMeters: number; lod: HumanLodLevel }) => void;
}

interface LightingConfig {
  bg: number;
  fog: number;
  floor: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  keyPos: [number, number, number];
  fillColor: number;
  fillIntensity: number;
  fillPos: [number, number, number];
  rimColor: number;
  rimIntensity: number;
  rimPos: [number, number, number];
  envIntensity: number;
}

const LIGHTING_PRESETS: Record<HumanLightingPresetId, LightingConfig> = {
  estudio_neutro: {
    bg: 0xe6e0da,
    fog: 0xe6e0da,
    floor: 0xd9d1c9,
    hemiSky: 0xfff8f2,
    hemiGround: 0x9b8c80,
    hemiIntensity: 1.05,
    keyColor: 0xfff7ec,
    keyIntensity: 2.15,
    keyPos: [2.8, 4.4, 3.6],
    fillColor: 0xdbeafe,
    fillIntensity: 0.78,
    fillPos: [-3.2, 2.4, 2.2],
    rimColor: 0xfff1dc,
    rimIntensity: 0.95,
    rimPos: [-1.4, 3.2, -3.4],
    envIntensity: 0.75,
  },
  luz_calida: {
    bg: 0xefe2d3,
    fog: 0xefe2d3,
    floor: 0xdfccb8,
    hemiSky: 0xffedd5,
    hemiGround: 0x8f715a,
    hemiIntensity: 1.0,
    keyColor: 0xffd7a8,
    keyIntensity: 2.4,
    keyPos: [3.2, 3.8, 3.2],
    fillColor: 0xffe8d6,
    fillIntensity: 0.68,
    fillPos: [-2.8, 2.2, 2.0],
    rimColor: 0xfdba74,
    rimIntensity: 1.05,
    rimPos: [-1.8, 2.8, -3.0],
    envIntensity: 0.72,
  },
  luz_natural: {
    bg: 0xdce7f0,
    fog: 0xdce7f0,
    floor: 0xc9d4dc,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x7c867a,
    hemiIntensity: 1.15,
    keyColor: 0xfffbeb,
    keyIntensity: 2.3,
    keyPos: [3.6, 5.2, 3.2],
    fillColor: 0xbae6fd,
    fillIntensity: 0.85,
    fillPos: [-3.2, 2.6, 1.8],
    rimColor: 0xf8fafc,
    rimIntensity: 0.85,
    rimPos: [0.5, 3.4, -3.5],
    envIntensity: 0.85,
  },
  cinematografica: {
    bg: 0x161c28,
    fog: 0x161c28,
    floor: 0x1e2636,
    hemiSky: 0x94a3b8,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.62,
    keyColor: 0xffd2a6,
    keyIntensity: 2.85,
    keyPos: [2.6, 3.5, 2.8],
    fillColor: 0x60a5fa,
    fillIntensity: 0.92,
    fillPos: [-3.4, 2.1, 1.8],
    rimColor: 0x38bdf8,
    rimIntensity: 1.65,
    rimPos: [-1.2, 3.0, -3.2],
    envIntensity: 0.52,
  },
  contraluz: {
    bg: 0x1e1b24,
    fog: 0x1e1b24,
    floor: 0x262130,
    hemiSky: 0xcbd5e1,
    hemiGround: 0x312e81,
    hemiIntensity: 0.65,
    keyColor: 0xfef3c7,
    keyIntensity: 1.35,
    keyPos: [1.8, 3.0, 3.2],
    fillColor: 0x93c5fd,
    fillIntensity: 0.55,
    fillPos: [-2.6, 2.0, 2.4],
    rimColor: 0xfbbf24,
    rimIntensity: 2.8,
    rimPos: [0.0, 2.8, -3.2],
    envIntensity: 0.5,
  },
  luz_nocturna: {
    bg: 0x0d1320,
    fog: 0x0d1320,
    floor: 0x141d2e,
    hemiSky: 0x64748b,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.58,
    keyColor: 0x93c5fd,
    keyIntensity: 2.1,
    keyPos: [2.2, 4.2, 2.6],
    fillColor: 0x818cf8,
    fillIntensity: 0.72,
    fillPos: [-3.0, 2.0, 2.0],
    rimColor: 0x38bdf8,
    rimIntensity: 1.4,
    rimPos: [1.4, 2.8, -3.0],
    envIntensity: 0.45,
  },
};

function computeCameraTargetAndPos(
  preset: HumanPreviewCameraId,
  heightMeters: number,
  aspect: number,
  stageMode: 'solo' | 'duo' | 'showcase' | 'everyday' | 'stairs'
): { pos: THREE.Vector3; target: THREE.Vector3 } {
  const h = Math.max(0.95, Math.min(2.15, heightMeters || 1.72));
  const isPortrait = aspect < 0.85;
  const portraitScale = isPortrait ? 1.34 : 1.0;

  if (stageMode === 'everyday') {
    const centerX = isPortrait ? 0.18 : -0.18;
    const targetY = isPortrait ? 0.82 : 0.86;
    const distZ = isPortrait ? 8.65 : 6.15;
    return {
      pos: new THREE.Vector3(centerX + (isPortrait ? 0.35 : 0.65), targetY + 0.82, distZ),
      target: new THREE.Vector3(centerX, targetY, -0.05),
    };
  }

  if (stageMode === 'stairs') {
    const dist = isPortrait ? 5.65 : 4.65;
    const shiftX = isPortrait ? 0 : -0.22;
    return {
      pos: new THREE.Vector3(shiftX + dist * 0.84, 1.92, dist * 0.72),
      target: new THREE.Vector3(shiftX, 1.18, 0.52),
    };
  }

  const stageScale = stageMode === 'showcase' ? (isPortrait ? 1.85 : 1.56) : stageMode === 'duo' ? 1.36 : 1.0;
  const scale = (h / 1.72) * portraitScale * stageScale;
  // On mobile portrait, center actor cleanly between the compact top bar and bottom sheet
  const bodyTargetY = isPortrait ? h * 0.49 : h * 0.56;
  // On wide desktop solo view, gently shift target left so actor sits visually centered beside the left dock
  const desktopShiftX =
    !isPortrait && aspect > 1.25
      ? stageMode === 'solo'
        ? -0.24
        : stageMode === 'showcase'
          ? -0.32
          : 0
      : 0;

  switch (preset) {
    case 'frontal':
      return {
        pos: new THREE.Vector3(desktopShiftX, bodyTargetY + 0.14, 4.65 * scale),
        target: new THREE.Vector3(desktopShiftX, bodyTargetY + 0.08, 0),
      };
    case 'tres_cuartos':
      return {
        pos: new THREE.Vector3(desktopShiftX + 1.75 * scale, bodyTargetY + 0.18, 4.35 * scale),
        target: new THREE.Vector3(desktopShiftX, bodyTargetY + 0.08, 0),
      };
    case 'lateral':
      return {
        pos: new THREE.Vector3(4.1 * scale, bodyTargetY + 0.08, 0.18),
        target: new THREE.Vector3(0, bodyTargetY, 0),
      };
    case 'posterior':
      return {
        pos: new THREE.Vector3(0.42 * scale, bodyTargetY + 0.12, -4.15 * scale),
        target: new THREE.Vector3(0, bodyTargetY, 0),
      };
    case 'rostro':
      return {
        pos: new THREE.Vector3(
          desktopShiftX * 0.3 + 0.28 * portraitScale,
          h * (isPortrait ? 0.84 : 0.90),
          1.12 * portraitScale
        ),
        target: new THREE.Vector3(desktopShiftX * 0.3, h * (isPortrait ? 0.82 : 0.89), 0.02),
      };
    case 'manos':
      return {
        pos: new THREE.Vector3(0.68 * portraitScale, h * 0.49, 0.92 * portraitScale),
        target: new THREE.Vector3(0.24, h * 0.46, 0.06),
      };
    case 'cabello':
      return {
        pos: new THREE.Vector3(0.92 * portraitScale, h * 0.96, -0.92 * portraitScale),
        target: new THREE.Vector3(0, h * 0.9, -0.02),
      };
    case 'cuerpo_completo':
    default:
      return {
        pos: new THREE.Vector3(desktopShiftX + 1.15 * scale, bodyTargetY + 0.1, 4.45 * scale),
        target: new THREE.Vector3(desktopShiftX, bodyTargetY, 0),
      };
  }
}

function buildInteractablePropMesh(objectId: HumanInteractableObjectId): THREE.Group {
  const group = new THREE.Group();
  group.name = `Prop_${objectId}`;
  const addBox = (
    w: number,
    h: number,
    d: number,
    color: number,
    y = 0,
    x = 0,
    z = 0,
    metalness = 0.08,
    roughness = 0.62
  ) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, metalness, roughness })
    );
    m.position.set(x, y, z);
    m.castShadow = true;
    group.add(m);
    return m;
  };
  const addCyl = (
    rt: number,
    rb: number,
    h: number,
    color: number,
    y = 0,
    x = 0,
    z = 0,
    metalness = 0.08,
    roughness = 0.55
  ) => {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(rt, rb, h, 14),
      new THREE.MeshStandardMaterial({ color, metalness, roughness })
    );
    m.position.set(x, y, z);
    m.castShadow = true;
    group.add(m);
    return m;
  };

  switch (objectId) {
    case 'telefono':
      addBox(0.072, 0.146, 0.011, 0x1e293b, 0.015, 0, 0.01, 0.35, 0.32);
      addBox(0.064, 0.132, 0.004, 0x38bdf8, 0.015, 0, 0.016, 0.05, 0.18);
      addBox(0.022, 0.022, 0.004, 0x0f172a, 0.064, -0.018, 0.004, 0.4, 0.3);
      break;
    case 'taza': {
      addCyl(0.044, 0.038, 0.095, 0xf8fafc, 0, 0, 0, 0.06, 0.35);
      addCyl(0.037, 0.037, 0.014, 0x4b2e21, 0.039, 0, 0, 0.04, 0.25);
      const handle = new THREE.Mesh(
        new THREE.TorusGeometry(0.026, 0.007, 8, 16, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.06 })
      );
      handle.position.set(0.042, 0.002, 0);
      handle.rotation.z = -Math.PI * 0.5;
      handle.castShadow = true;
      group.add(handle);
      break;
    }
    case 'botella':
      addCyl(0.035, 0.038, 0.185, 0x0ea5e9, 0.015, 0, 0, 0.1, 0.24);
      addCyl(0.016, 0.018, 0.042, 0x1e3a8a, 0.125, 0, 0, 0.15, 0.35);
      break;
    case 'libro':
      addBox(0.16, 0.22, 0.03, 0x7c3aed, 0, 0, 0, 0.05, 0.72);
      addBox(0.152, 0.21, 0.023, 0xfef9c3, 0, 0.005, 0, 0.02, 0.85);
      break;
    case 'caja':
      addBox(0.32, 0.23, 0.24, 0xb88958, 0, 0, 0, 0.02, 0.88);
      addBox(0.324, 0.036, 0.042, 0xd8b589, 0.102, 0, 0, 0.03, 0.65);
      addBox(0.042, 0.08, 0.244, 0xd8b589, 0.08, 0, 0, 0.03, 0.65);
      break;
    case 'herramientas':
      addCyl(0.014, 0.012, 0.22, 0xd97706, 0.02, 0, 0, 0.08, 0.62);
      addBox(0.084, 0.032, 0.028, 0x94a3b8, 0.13, 0, 0, 0.65, 0.32);
      break;
    case 'puerta':
      // Grounded doorway frame (y=0..2.06) + slightly ajar door leaf + lever handle
      addBox(0.08, 2.04, 0.1, 0x5b4636, 1.02, -0.44, 0, 0.04, 0.78);
      addBox(0.08, 2.04, 0.1, 0x5b4636, 1.02, 0.44, 0, 0.04, 0.78);
      addBox(0.96, 0.09, 0.11, 0x5b4636, 2.04, 0, 0, 0.04, 0.78);
      {
        const leaf = new THREE.Group();
        leaf.position.set(0.4, 0, 0);
        leaf.rotation.y = 0.16;
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(0.78, 1.96, 0.05),
          new THREE.MeshStandardMaterial({ color: 0x8b6244, roughness: 0.72, metalness: 0.05 })
        );
        panel.position.set(-0.39, 0.99, 0);
        panel.castShadow = true;
        leaf.add(panel);
        const knob = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.026, 0.09),
          new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.32, metalness: 0.75 })
        );
        knob.position.set(-0.68, 0.98, 0.02);
        leaf.add(knob);
        group.add(leaf);
      }
      break;
    case 'computadora':
    case 'teclado':
      addBox(0.36, 0.018, 0.24, 0x334155, 0.72, 0, 0.38, 0.4, 0.4);
      addBox(0.36, 0.23, 0.014, 0x1e293b, 0.84, 0, 0.26, 0.4, 0.35);
      addBox(0.33, 0.2, 0.004, 0x38bdf8, 0.84, 0, 0.27, 0.05, 0.2);
      break;
    case 'silla':
    case 'sofa':
      addBox(objectId === 'sofa' ? 1.15 : 0.48, 0.08, 0.48, 0x475569, 0.44, 0, -0.18);
      addBox(objectId === 'sofa' ? 1.15 : 0.48, 0.52, 0.08, 0x334155, 0.72, 0, -0.4);
      addBox(0.06, 0.44, 0.06, 0x1e293b, 0.22, -0.2, -0.36);
      addBox(0.06, 0.44, 0.06, 0x1e293b, 0.22, 0.2, -0.36);
      addBox(0.06, 0.44, 0.06, 0x1e293b, 0.22, -0.2, 0.0);
      addBox(0.06, 0.44, 0.06, 0x1e293b, 0.22, 0.2, 0.0);
      break;
    case 'mochila':
      // Built in Socket_Back local frame: sits snugly against upper back!
      addBox(0.28, 0.36, 0.14, 0x0f766e, -0.02, 0, -0.08, 0.05, 0.82);
      addBox(0.22, 0.14, 0.05, 0x115e59, -0.08, 0, -0.16, 0.05, 0.82);
      addBox(0.11, 0.035, 0.03, 0x134e4a, 0.17, 0, -0.06, 0.05, 0.78);
      break;
    default:
      addBox(0.26, 0.24, 0.24, 0x64748b, 0.12, 0.44, 0.22);
      break;
  }

  return group;
}

/**
 * Builds grounded 3D environment props for the 12 Evolution 2.0 Physical Interactions
 * (chair, sofa, bench, bed, 4-step staircase, animated hinged door, heavy crate, etc.).
 */
function buildPhysicalPropMesh(kind: PhysicalInteractionPropState['kind']): THREE.Group | null {
  if (kind === 'none') return null;
  if (kind === 'mug' || kind === 'handoff_mug') return buildInteractablePropMesh('taza');
  if (kind === 'phone') return buildInteractablePropMesh('telefono');
  if (kind === 'carry_box') return buildInteractablePropMesh('caja');

  const group = new THREE.Group();
  group.name = `PhysicalProp_${kind}`;
  const addBox = (
    w: number,
    h: number,
    d: number,
    color: number,
    x: number,
    y: number,
    z: number,
    roughness = 0.72,
    metalness = 0.06
  ) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, roughness, metalness })
    );
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  switch (kind) {
    case 'furniture_silla': {
      // Seat top at y = 0.45, backrest at z = -0.22, all 4 legs grounded at y = 0
      addBox(0.5, 0.06, 0.48, 0x8b6244, 0, 0.42, 0, 0.68);
      addBox(0.46, 0.03, 0.44, 0x475569, 0, 0.455, 0.01, 0.85);
      addBox(0.5, 0.54, 0.06, 0x785038, 0, 0.72, -0.22, 0.68);
      for (const lx of [-0.21, 0.21]) {
        for (const lz of [-0.2, 0.2]) {
          addBox(0.05, 0.42, 0.05, 0x5c3d2e, lx, 0.21, lz, 0.72);
        }
      }
      break;
    }
    case 'furniture_sofa': {
      // Plush stylized sofa: seat top at y = 0.41, wide cushion + armrests
      addBox(1.36, 0.18, 0.64, 0x3b4d6b, 0, 0.22, -0.02, 0.86);
      addBox(1.16, 0.12, 0.54, 0x4e6487, 0, 0.35, 0.02, 0.88);
      addBox(1.36, 0.48, 0.16, 0x334155, 0, 0.56, -0.28, 0.86);
      addBox(0.14, 0.34, 0.62, 0x334155, -0.64, 0.44, -0.02, 0.86);
      addBox(0.14, 0.34, 0.62, 0x334155, 0.64, 0.44, -0.02, 0.86);
      for (const lx of [-0.58, 0.58]) {
        for (const lz of [-0.25, 0.22]) {
          addBox(0.06, 0.13, 0.06, 0x473326, lx, 0.065, lz, 0.72);
        }
      }
      break;
    }
    case 'furniture_banco': {
      // Grounded wood/steel bench: seat top at y = 0.48
      addBox(1.18, 0.06, 0.4, 0x9a6b43, 0, 0.45, 0, 0.66);
      addBox(0.06, 0.43, 0.34, 0x334155, -0.46, 0.215, 0, 0.45, 0.4);
      addBox(0.06, 0.43, 0.34, 0x334155, 0.46, 0.215, 0, 0.45, 0.4);
      addBox(0.92, 0.05, 0.05, 0x334155, 0, 0.18, 0, 0.45, 0.4);
      break;
    }
    case 'bed': {
      // Grounded single bed: mattress top y = 0.48, headboard behind, warm blanket & pillow
      addBox(0.98, 0.14, 1.98, 0x6b4c35, 0, 0.23, 0, 0.72);
      addBox(0.92, 0.18, 1.9, 0xf1f5f9, 0, 0.39, 0, 0.9);
      addBox(0.94, 0.06, 1.24, 0x4f6d8a, 0, 0.47, 0.32, 0.88);
      addBox(0.62, 0.12, 0.34, 0xfff8f1, 0, 0.52, -0.7, 0.86);
      addBox(1.02, 0.82, 0.09, 0x5c3d2e, 0, 0.46, -0.98, 0.72);
      for (const lx of [-0.44, 0.44]) {
        for (const lz of [-0.9, 0.9]) {
          addBox(0.07, 0.16, 0.07, 0x4a3123, lx, 0.08, lz, 0.72);
        }
      }
      break;
    }
    case 'stairs': {
      // 4 grounded steps matching computeStairStepKinematics (stepHeight=0.175, stepDepth=0.28)
      const stepH = 0.175;
      const stepD = 0.28;
      const width = 1.18;
      for (let s = 0; s < 4; s++) {
        const topY = (s + 1) * stepH;
        const zCenter = (s + 0.5) * stepD;
        addBox(width, topY, stepD, s % 2 === 0 ? 0x9b7453 : 0x8f694a, 0, topY * 0.5, zCenter, 0.76);
        // Subtle front nosing lip
        addBox(width + 0.02, 0.026, 0.03, 0x6b4c35, 0, topY - 0.013, s * stepD + 0.01, 0.65);
      }
      // Top landing platform
      addBox(width, 4 * stepH, 0.42, 0x8f694a, 0, 2 * stepH, 4 * stepD + 0.21, 0.76);
      // Handrail posts & sloped rail on far side (x = -0.56) so it never obscures the climbing character
      const railX = -0.56;
      const z0 = 0.08;
      const z1 = 4 * stepD + 0.28;
      const y0 = 0.96;
      const y1 = 0.96 + 4 * stepH;
      addBox(0.05, y0, 0.05, 0x334155, railX, y0 * 0.5, z0, 0.42, 0.38);
      addBox(0.05, 0.96, 0.05, 0x334155, railX, 4 * stepH + 0.48, z1, 0.42, 0.38);
      const dyRail = y1 - y0;
      const dzRail = z1 - z0;
      const railLen = Math.hypot(dyRail, dzRail) + 0.06;
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.055, railLen),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.35 })
      );
      rail.position.set(railX, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
      rail.rotation.x = -Math.atan2(dyRail, dzRail);
      rail.castShadow = true;
      group.add(rail);
      break;
    }
    case 'door': {
      // Grounded doorway frame + hinged doorLeaf at x = +0.40 (matching evaluatePhysicalInteractionAtTime)
      addBox(0.08, 2.08, 0.1, 0x5b4636, -0.44, 1.04, 0, 0.78);
      addBox(0.08, 2.08, 0.1, 0x5b4636, 0.44, 1.04, 0, 0.78);
      addBox(0.96, 0.09, 0.11, 0x5b4636, 0, 2.06, 0, 0.78);
      const leaf = new THREE.Group();
      leaf.name = 'DoorLeafPivot';
      leaf.position.set(0.4, 0, 0);
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(0.78, 1.98, 0.055),
        new THREE.MeshStandardMaterial({ color: 0x8b6244, roughness: 0.7, metalness: 0.05 })
      );
      panel.position.set(-0.39, 1.0, 0);
      panel.castShadow = true;
      panel.receiveShadow = true;
      leaf.add(panel);
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.78, 0.065),
        new THREE.MeshStandardMaterial({ color: 0x765136, roughness: 0.74, metalness: 0.04 })
      );
      trim.position.set(-0.39, 1.4, 0);
      leaf.add(trim);
      const knob = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.028, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.78 })
      );
      knob.position.set(-0.66, 0.98, 0.01);
      leaf.add(knob);
      group.add(leaf);
      group.userData.doorLeaf = leaf;
      break;
    }
    case 'heavy_crate': {
      addBox(0.58, 0.72, 0.46, 0xa47548, 0, 0.36, 0, 0.85);
      addBox(0.6, 0.06, 0.48, 0x7a5432, 0, 0.04, 0, 0.82);
      addBox(0.6, 0.06, 0.48, 0x7a5432, 0, 0.68, 0, 0.82);
      addBox(0.06, 0.72, 0.48, 0x7a5432, -0.27, 0.36, 0, 0.82);
      addBox(0.06, 0.72, 0.48, 0x7a5432, 0.27, 0.36, 0, 0.82);
      break;
    }
    case 'ground_box': {
      addBox(0.19, 0.16, 0.18, 0xc9935b, 0, 0, 0, 0.82);
      addBox(0.196, 0.03, 0.04, 0xe8c79b, 0, 0.065, 0, 0.65);
      break;
    }
    default:
      break;
  }

  return group;
}

/**
 * Builds the grounded Everyday Cinematic Demo 2.0 living studio set:
 * floor rug (y = 0.015 to avoid Z-fighting), hinged doorway, chair, coffee table, mug & phone.
 */
function buildEverydayLivingSet(propsLayout: EverydayCinematicFrame['props']): {
  root: THREE.Group;
  doorLeaf: THREE.Object3D | null;
  mug: THREE.Group;
  phone: THREE.Group;
} {
  const root = new THREE.Group();
  root.name = 'EverydayLivingSet';

  // Soft studio rug elevated cleanly above floor plane (y = 0.015)
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 0.016, 2.2),
    new THREE.MeshStandardMaterial({ color: 0xc9bfb5, roughness: 0.94, metalness: 0.0 })
  );
  rug.position.set(-0.22, 0.015, 0.08);
  rug.receiveShadow = true;
  root.add(rug);

  // Subtle backdrop wall strip for depth framing behind doorway and chair
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 2.55, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xded6cd, roughness: 0.9, metalness: 0.02 })
  );
  wall.position.set(0.32, 1.275, -0.82);
  wall.receiveShadow = true;
  root.add(wall);

  // Grounded hinged doorway at doorPos
  const door = buildPhysicalPropMesh('door')!;
  door.position.set(...propsLayout.doorPos);
  door.rotation.y = Math.PI * 0.5;
  root.add(door);

  // Grounded studio chair at chairPos
  const chair = buildPhysicalPropMesh('furniture_silla')!;
  chair.position.set(...propsLayout.chairPos);
  chair.rotation.y = 0.14;
  root.add(chair);

  // Grounded coffee table at tablePos
  const table = new THREE.Group();
  table.position.set(...propsLayout.tablePos);
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.05, 0.54),
    new THREE.MeshStandardMaterial({ color: 0x7c583c, roughness: 0.65, metalness: 0.06 })
  );
  top.position.set(0, 0.66, 0);
  top.castShadow = true;
  top.receiveShadow = true;
  table.add(top);
  for (const lx of [-0.32, 0.32]) {
    for (const lz of [-0.21, 0.21]) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.64, 0.045),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.3 })
      );
      leg.position.set(lx, 0.32, lz);
      leg.castShadow = true;
      table.add(leg);
    }
  }
  root.add(table);

  const mug = buildInteractablePropMesh('taza');
  root.add(mug);

  const phone = buildInteractablePropMesh('telefono');
  root.add(phone);

  return {
    root,
    doorLeaf: (door.userData.doorLeaf as THREE.Object3D | undefined) ?? null,
    mug,
    phone,
  };
}

function applyEverydayActorState(
  rig: StylizedHumanRig,
  shadow: { mesh: THREE.Mesh },
  state: EverydayActorKeyframeState,
  timeSec: number,
  windStrength: number
): void {
  rig.root.position.set(state.rootPos[0], state.rootPos[1], state.rootPos[2]);
  rig.root.rotation.y = state.rootRotY;
  shadow.mesh.position.set(state.rootPos[0], 0.003, state.rootPos[2]);

  const primaryExprEntry = Object.entries(state.expressions)[0];
  rig.applyPhysicalActorFrame(
    {
      rootPos: state.rootPos,
      rootRotY: state.rootRotY,
      pelvisPos: [
        state.pelvisOffsetPos[0],
        rig.proportions.hipY + state.pelvisOffsetPos[1],
        state.pelvisOffsetPos[2],
      ],
      jointOverrides: state.jointOverrides,
      locomotionOverride: state.locomotionWeight > 0.08 ? state.locomotion : undefined,
      leftArmIK: state.leftArmIK,
      rightArmIK: state.rightArmIK,
      leftHandPose: state.leftHandPose,
      rightHandPose: state.rightHandPose,
      expression: (primaryExprEntry?.[0] as keyof typeof state.expressions) ?? 'sonrisa',
      expressionWeight: primaryExprEntry?.[1] ?? 0.6,
      viseme: state.viseme,
      visemeStrength: state.visemeStrength,
      gazeYawDeg: state.gazeYawDeg,
      gazePitchDeg: state.gazePitchDeg,
    },
    timeSec,
    windStrength
  );
}

function createContactShadowMesh(): { mesh: THREE.Mesh; dispose: () => void } {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(18, 22, 32, 0.44)');
    grad.addColorStop(0.58, 'rgba(18, 22, 32, 0.18)');
    grad.addColorStop(1, 'rgba(18, 22, 32, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  const geo = new THREE.CircleGeometry(0.42, 28);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.003;
  return {
    mesh,
    dispose: () => {
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}

function syncActorPropAndIK(
  rig: StylizedHumanRig,
  propGrp: THREE.Group,
  objectId: HumanInteractableObjectId
): void {
  const h = rig.proportions.totalHeight;
  const spec = HUMAN_OBJECT_GRASP_CATALOG.find((o) => o.id === objectId);

  if (objectId === 'mochila') {
    rig.setArmIKTarget('left', null);
    rig.setArmIKTarget('right', null);
    rig.root.updateMatrixWorld(true);
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    rig.sockets.back.getWorldPosition(pos);
    rig.sockets.back.getWorldQuaternion(quat);
    propGrp.position.copy(pos);
    propGrp.quaternion.copy(quat);
    return;
  }

  if (objectId === 'caja' || objectId === 'libro') {
    const halfSpread = objectId === 'caja' ? 0.165 : 0.11;
    const carryY = h * 0.62;
    const carryZ = 0.30;
    rig.setArmIKTarget('left', { x: halfSpread, y: carryY, z: carryZ });
    rig.setArmIKTarget('right', { x: -halfSpread, y: carryY, z: carryZ });
    rig.root.updateMatrixWorld(true);
    const lPos = new THREE.Vector3();
    const rPos = new THREE.Vector3();
    rig.sockets.hand_l.getWorldPosition(lPos);
    rig.sockets.hand_r.getWorldPosition(rPos);
    propGrp.position.copy(lPos).add(rPos).multiplyScalar(0.5);
    propGrp.quaternion.copy(rig.root.quaternion);
    return;
  }

  if (objectId === 'puerta') {
    rig.setArmIKTarget('left', null);
    rig.setArmIKTarget('right', { x: -0.22, y: 0.98, z: 0.44 });
    rig.root.updateMatrixWorld(true);
    const doorOffset = new THREE.Vector3(0.08, 0, 0.56).applyQuaternion(rig.root.quaternion);
    propGrp.position.copy(rig.root.position).add(doorOffset);
    propGrp.position.y = 0;
    propGrp.quaternion.copy(rig.root.quaternion);
    return;
  }

  if (spec && spec.interactionType === 'grasp') {
    if (objectId === 'telefono') {
      rig.setArmIKTarget('right', { x: -0.12, y: h * 0.76, z: 0.34 });
    } else if (objectId === 'taza' || objectId === 'botella') {
      rig.setArmIKTarget('right', { x: -0.14, y: h * 0.74, z: 0.30 });
    } else if (objectId === 'herramientas') {
      rig.setArmIKTarget('right', { x: -0.22, y: h * 0.64, z: 0.32 });
    } else {
      rig.setArmIKTarget('right', null);
    }
    rig.setArmIKTarget('left', null);
    rig.root.updateMatrixWorld(true);
    const anchorWorld = new THREE.Vector3();
    const anchorQuat = new THREE.Quaternion();
    rig.sockets.hand_r.getWorldPosition(anchorWorld);
    rig.sockets.hand_r.getWorldQuaternion(anchorQuat);
    propGrp.position.copy(anchorWorld);
    propGrp.quaternion.copy(anchorQuat);
    return;
  }

  // Grounded world prop (chair, sofa, computer, etc.) anchored to actor origin
  rig.setArmIKTarget('left', null);
  rig.setArmIKTarget('right', null);
  propGrp.position.copy(rig.root.position);
  propGrp.position.y = 0;
  propGrp.quaternion.copy(rig.root.quaternion);
}

function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const m of mats) {
      if (m && typeof m.dispose === 'function') m.dispose();
    }
  });
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|Software|ANGLE.*SwiftShader/i.test(renderer)) {
        return true;
      }
    }
    const base = String(gl.getParameter(gl.RENDERER) || '');
    return /SwiftShader|llvmpipe|Software/i.test(base);
  } catch {
    return false;
  }
}

const HumanStudioViewport = forwardRef<HumanStudioViewportHandle, HumanStudioViewportProps>(
  function HumanStudioViewport(props, ref) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const propsRef = useRef(props);
    propsRef.current = props;

    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const primaryRigRef = useRef<StylizedHumanRig | null>(null);
    const primaryShadowRef = useRef<{ mesh: THREE.Mesh; dispose: () => void } | null>(null);
    const partnerRigRef = useRef<StylizedHumanRig | null>(null);
    const partnerShadowRef = useRef<{ mesh: THREE.Mesh; dispose: () => void } | null>(null);
    const classicHandleRef = useRef<AnimaCharacterHandle | null>(null);
    const propGroupRef = useRef<THREE.Group | null>(null);
    const physicalPropRef = useRef<{
      kind: PhysicalInteractionPropState['kind'];
      group: THREE.Group;
    } | null>(null);
    const everydayStageRef = useRef<{
      elena: StylizedHumanRig;
      daniel: StylizedHumanRig;
      pedro: StylizedHumanRig;
      elenaShadow: { mesh: THREE.Mesh; dispose: () => void };
      danielShadow: { mesh: THREE.Mesh; dispose: () => void };
      pedroShadow: { mesh: THREE.Mesh; dispose: () => void };
      setRoot: THREE.Group;
      doorLeaf: THREE.Object3D | null;
      mug: THREE.Group;
      phone: THREE.Group;
    } | null>(null);
    const clipClockRef = useRef<number>(0);
    const lastClipScrubRef = useRef<number>(-1);
    const everydayClockRef = useRef<number>(0);
    const lastEverydayScrubRef = useRef<number>(-1);
    const lastReportedPhaseRef = useRef<string>('');
    const lastClipEmitNowRef = useRef<number>(0);
    const lastEverydayEmitNowRef = useRef<number>(0);

    const showcaseActorsRef = useRef<
      Array<{
        rig: StylizedHumanRig;
        propGrp: THREE.Group | null;
        objectId: HumanInteractableObjectId | null;
        shadow: { mesh: THREE.Mesh; dispose: () => void };
      }>
    >([]);
    const desiredCamPosRef = useRef<THREE.Vector3 | null>(null);
    const desiredCamTargetRef = useRef<THREE.Vector3 | null>(null);
    const lightsRef = useRef<{
      hemi: THREE.HemisphereLight;
      key: THREE.DirectionalLight;
      fill: THREE.DirectionalLight;
      rim: THREE.DirectionalLight;
      floorMat: THREE.MeshStandardMaterial;
    } | null>(null);

    const requestCameraPreset = (preset: HumanPreviewCameraId, instant = false) => {
      const container = containerRef.current;
      const aspect =
        container && container.clientHeight > 0
          ? container.clientWidth / container.clientHeight
          : 16 / 9;
      const physMeta = propsRef.current.activePhysicalInteractionId
        ? HUMAN_PHYSICAL_INTERACTIONS.find((p) => p.id === propsRef.current.activePhysicalInteractionId)
        : null;
      const stageMode = propsRef.current.everydayCinematicActive
        ? 'everyday'
        : propsRef.current.evolutionShowcaseScene
          ? 'showcase'
          : propsRef.current.activePhysicalInteractionId === 'subir_bajar_escaleras'
            ? 'stairs'
            : propsRef.current.compareClassic ||
                propsRef.current.activeInteractionId ||
                physMeta?.requiresPartner
              ? 'duo'
              : 'solo';
      const { pos, target } = computeCameraTargetAndPos(
        preset,
        propsRef.current.profile.body.heightMeters,
        aspect,
        stageMode
      );
      if (instant && cameraRef.current && controlsRef.current) {
        cameraRef.current.position.copy(pos);
        controlsRef.current.target.copy(target);
        controlsRef.current.update();
        desiredCamPosRef.current = null;
        desiredCamTargetRef.current = null;
      } else {
        desiredCamPosRef.current = pos;
        desiredCamTargetRef.current = target;
      }
    };

    useImperativeHandle(ref, () => ({
      exportGlb: async (options?: HumanGlbExportOptions) => {
        const rig = primaryRigRef.current ?? everydayStageRef.current?.elena ?? null;
        if (!rig) throw new Error('No hay modelo humano activo para exportar.');
        const exporter = new GLTFExporter();
        const prevSkel = rig.skeletonOverlay.visible;
        rig.skeletonOverlay.visible = false;
        try {
          const presetIds = options?.presetIds ?? [];
          const bakedClips =
            presetIds.length > 0
              ? bakeHumanRigAnimationClips({
                  rig,
                  presetIds,
                  activeCustomClip: options?.activeCustomClip ?? null,
                  fps: options?.fps ?? 24,
                })
              : [];
          const result = await exporter.parseAsync(rig.root, {
            binary: true,
            animations: bakedClips,
          });
          const blob =
            result instanceof ArrayBuffer
              ? new Blob([result], { type: 'model/gltf-binary' })
              : new Blob([JSON.stringify(result, null, 2)], { type: 'model/gltf+json' });
          return {
            blob,
            clipNames: bakedClips.map((c) => c.name),
          };
        } finally {
          rig.skeletonOverlay.visible = prevSkel;
        }
      },
      capturePng: () => {
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        if (!renderer || !scene || !camera) return null;
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png');
      },
      resetCamera: () => {
        requestCameraPreset(propsRef.current.cameraPreset, false);
      },
    }));

    // Initialize WebGLRenderer, Scene, RoomEnvironment, Studio Floor, OrbitControls once
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const scene = new THREE.Scene();
      sceneRef.current = scene;

      const width = Math.max(320, container.clientWidth);
      const height = Math.max(240, container.clientHeight);
      const camera = new THREE.PerspectiveCamera(34, width / height, 0.05, 60);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      const gl = renderer.getContext();
      const isSoftwareGl = detectSoftwareGl(gl);
      const qualityMeta =
        HUMAN_QUALITY_PROFILES.find((q) => q.id === propsRef.current.qualityProfile) ??
        HUMAN_QUALITY_PROFILES[1];
      const maxDpr = isSoftwareGl
        ? 1
        : qualityMeta.id === 'mobile_preview'
          ? 1.5
          : qualityMeta.id === 'cinematic_high'
            ? 2
            : 1.75;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.shadowMap.enabled = !isSoftwareGl && qualityMeta.shadows;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      // RoomEnvironment IBL
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envTarget.texture;

      // Studio lights
      const hemi = new THREE.HemisphereLight(0xfff8f2, 0x9b8c80, 1.05);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfff7ec, 2.15);
      key.position.set(2.8, 4.4, 3.6);
      key.castShadow = !isSoftwareGl;
      if (!isSoftwareGl) {
        key.shadow.mapSize.set(1024, 1024);
        key.shadow.camera.near = 0.5;
        key.shadow.camera.far = 14;
        key.shadow.camera.left = -2.4;
        key.shadow.camera.right = 2.4;
        key.shadow.camera.top = 2.8;
        key.shadow.camera.bottom = -0.5;
        key.shadow.bias = -0.0006;
        key.shadow.normalBias = 0.018;
      }
      scene.add(key);

      const fill = new THREE.DirectionalLight(0xdbeafe, 0.78);
      fill.position.set(-3.2, 2.4, 2.2);
      scene.add(fill);

      const rim = new THREE.DirectionalLight(0xfff1dc, 0.95);
      rim.position.set(-1.4, 3.2, -3.4);
      scene.add(rim);

      // Studio ground pedestal + subtle ring grid
      const floorGeo = new THREE.CircleGeometry(7.5, 48);
      floorGeo.rotateX(-Math.PI / 2);
      const floorMat = new THREE.MeshStandardMaterial({
        color: 0xd9d1c9,
        roughness: 0.92,
        metalness: 0.02,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.receiveShadow = true;
      floorMesh.position.y = -0.002;
      scene.add(floorMesh);

      const ringGeo = new THREE.RingGeometry(0.46, 0.495, 48);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.28,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.y = 0.001;
      scene.add(ringMesh);

      lightsRef.current = { hemi, key, fill, rim, floorMat };

      // OrbitControls
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.minDistance = 0.52;
      controls.maxDistance = 7.5;
      controls.maxPolarAngle = Math.PI * 0.495;
      controls.minPolarAngle = 0.14;
      controls.addEventListener('start', () => {
        desiredCamPosRef.current = null;
        desiredCamTargetRef.current = null;
      });
      controlsRef.current = controls;

      requestCameraPreset(propsRef.current.cameraPreset, true);

      // Direct Click-to-Select raycasting
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downX = 0;
      let downY = 0;

      const onPointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
      };
      const onPointerUp = (e: PointerEvent) => {
        if (propsRef.current.interactionMode === 'observar') return;
        const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (dist > 7) return;
        const rig = primaryRigRef.current;
        if (!rig || !cameraRef.current) return;
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, cameraRef.current);
        const hits = raycaster.intersectObject(rig.root, true);
        for (const hit of hits) {
          let cur: THREE.Object3D | null = hit.object;
          while (cur) {
            const reg = cur.userData?.humanRegion as HumanBodyRegionId | undefined;
            if (reg) {
              propsRef.current.onSelectRegion?.(reg);
              return;
            }
            cur = cur.parent;
          }
        }
      };
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      // ResizeObserver
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(200, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      ro.observe(container);

      // Animation loop with software WebGL pacing
      let disposed = false;
      let rafId = 0;
      let timerId = 0;
      let simTime = 0;
      let lastNow = performance.now();

      const scheduleNext = (fn: FrameRequestCallback) => {
        if (disposed) return;
        if (isSoftwareGl) {
          timerId = window.setTimeout(() => {
            if (!disposed) rafId = requestAnimationFrame(fn);
          }, 55);
        } else {
          rafId = requestAnimationFrame(fn);
        }
      };

      const tick = (now: number) => {
        if (disposed) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
        lastNow = now;
        const curProps = propsRef.current;

        if (curProps.animPlaying) {
          simTime += dt;
        }

        // Smooth camera preset glide
        if (desiredCamPosRef.current && desiredCamTargetRef.current) {
          const lambda = 7.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPosRef.current.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPosRef.current.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPosRef.current.z, lambda, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredCamTargetRef.current.x, lambda, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredCamTargetRef.current.y, lambda, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredCamTargetRef.current.z, lambda, dt);
          if (
            camera.position.distanceTo(desiredCamPosRef.current) < 0.01 &&
            controls.target.distanceTo(desiredCamTargetRef.current) < 0.01
          ) {
            desiredCamPosRef.current = null;
            desiredCamTargetRef.current = null;
          }
        }
        controls.update();

        // Mode A: Everyday Cinematic Demo 2.0 (Elena, Daniel, Pedro + grounded living set)
        if (curProps.everydayCinematicActive && everydayStageRef.current) {
          const stage = everydayStageRef.current;
          const scrubN = curProps.everydayScrubNonce ?? 0;
          if (scrubN !== lastEverydayScrubRef.current) {
            lastEverydayScrubRef.current = scrubN;
            everydayClockRef.current = curProps.everydayDemoTimeSec ?? 0;
          } else if (curProps.everydayDemoPlaying !== false && curProps.animPlaying) {
            everydayClockRef.current =
              (everydayClockRef.current + dt) % EVERYDAY_CINEMATIC_DURATION_SEC;
          }

          const frame = evaluateEverydayCinematicDemo(everydayClockRef.current, {
            elena: stage.elena.proportions,
            daniel: stage.daniel.proportions,
            pedro: stage.pedro.proportions,
          });

          applyEverydayActorState(stage.elena, stage.elenaShadow, frame.elena, frame.timeSec, curProps.windStrength);
          applyEverydayActorState(stage.daniel, stage.danielShadow, frame.daniel, frame.timeSec, curProps.windStrength);
          applyEverydayActorState(stage.pedro, stage.pedroShadow, frame.pedro, frame.timeSec, curProps.windStrength);

          // Animate hinged door leaf
          if (stage.doorLeaf) {
            stage.doorLeaf.rotation.y = frame.props.doorOpenRad;
          }

          // Transfer mug cleanly between Pedro's hand -> Elena's hand -> Table
          stage.pedro.root.updateMatrixWorld(true);
          stage.elena.root.updateMatrixWorld(true);
          stage.daniel.root.updateMatrixWorld(true);
          const tmpPos = new THREE.Vector3();
          const tmpQuat = new THREE.Quaternion();
          if (frame.props.mugAttachment === 'pedro_hand_r') {
            stage.pedro.sockets.hand_r.getWorldPosition(tmpPos);
            stage.pedro.sockets.hand_r.getWorldQuaternion(tmpQuat);
            stage.mug.position.copy(tmpPos);
            stage.mug.quaternion.copy(tmpQuat);
          } else if (frame.props.mugAttachment === 'elena_hand_r') {
            stage.elena.sockets.hand_r.getWorldPosition(tmpPos);
            stage.elena.sockets.hand_r.getWorldQuaternion(tmpQuat);
            stage.mug.position.copy(tmpPos);
            stage.mug.quaternion.copy(tmpQuat);
          } else {
            stage.mug.position.set(
              frame.props.tablePos[0],
              0.73,
              frame.props.tablePos[2]
            );
            stage.mug.rotation.set(0, 0, 0);
          }

          // Phone attachment in Daniel's right hand during Acto 4
          if (frame.props.phoneAttachment === 'daniel_hand_r') {
            stage.phone.visible = true;
            stage.daniel.sockets.hand_r.getWorldPosition(tmpPos);
            stage.daniel.sockets.hand_r.getWorldQuaternion(tmpQuat);
            stage.phone.position.copy(tmpPos);
            stage.phone.quaternion.copy(tmpQuat);
          } else {
            stage.phone.visible = false;
          }

          // Throttle UI readout callback <= 8Hz
          if (curProps.onEverydayDemoTick && now - lastEverydayEmitNowRef.current > 125) {
            lastEverydayEmitNowRef.current = now;
            curProps.onEverydayDemoTick({
              timeSec: frame.timeSec,
              chapterId: frame.chapter.id,
              chapterLabel: frame.chapter.label,
              chapterSummary: frame.chapter.summary,
              elenaTag: frame.elena.statusTag,
              danielTag: frame.daniel.statusTag,
              pedroTag: frame.pedro.statusTag,
            });
          }
        }
        // Mode B: 12 Physical Interactions 2.0 with coherent contact IK & grounded props
        else if (curProps.activePhysicalInteractionId && primaryRigRef.current) {
          const rig = primaryRigRef.current;
          const partner = partnerRigRef.current;
          const physTime =
            curProps.physicalTimeOverrideSec !== null &&
            curProps.physicalTimeOverrideSec !== undefined
              ? curProps.physicalTimeOverrideSec
              : simTime;
          const res = evaluatePhysicalInteractionAtTime({
            id: curProps.activePhysicalInteractionId,
            timeSec: physTime,
            primaryProps: rig.proportions,
            partnerProps: partner?.proportions,
            furnitureVariant: curProps.furnitureVariant ?? 'silla',
            stairDirection: curProps.stairDirection ?? 'up',
          });

          rig.root.position.set(...res.primary.rootPos);
          rig.root.rotation.y = res.primary.rootRotY;
          rig.applyPhysicalActorFrame(res.primary, physTime, curProps.windStrength);
          if (primaryShadowRef.current) {
            primaryShadowRef.current.mesh.position.set(
              res.primary.rootPos[0],
              res.primary.rootPos[1] + 0.003,
              res.primary.rootPos[2]
            );
          }

          if (partner && res.partner) {
            partner.root.position.set(...res.partner.rootPos);
            partner.root.rotation.y = res.partner.rootRotY;
            partner.applyPhysicalActorFrame(res.partner, physTime, curProps.windStrength);
            if (partnerShadowRef.current) {
              partnerShadowRef.current.mesh.position.set(
                res.partner.rootPos[0],
                res.partner.rootPos[1] + 0.003,
                res.partner.rootPos[2]
              );
            }
          }

          // Update physical prop position / socket binding / door leaf angle
          const pProp = physicalPropRef.current;
          if (pProp && res.propState.kind !== 'none') {
            const ps = res.propState;
            const pPos = new THREE.Vector3();
            const pQuat = new THREE.Quaternion();
            if (ps.attachTo === 'primary_hand_r') {
              rig.root.updateMatrixWorld(true);
              rig.sockets.hand_r.getWorldPosition(pPos);
              rig.sockets.hand_r.getWorldQuaternion(pQuat);
              pProp.group.position.copy(pPos);
              pProp.group.quaternion.copy(pQuat);
            } else if (ps.attachTo === 'partner_hand_r' && partner) {
              partner.root.updateMatrixWorld(true);
              partner.sockets.hand_r.getWorldPosition(pPos);
              partner.sockets.hand_r.getWorldQuaternion(pQuat);
              pProp.group.position.copy(pPos);
              pProp.group.quaternion.copy(pQuat);
            } else if (ps.attachTo === 'primary_both_hands') {
              rig.root.updateMatrixWorld(true);
              const lPos = new THREE.Vector3();
              const rPos = new THREE.Vector3();
              rig.sockets.hand_l.getWorldPosition(lPos);
              rig.sockets.hand_r.getWorldPosition(rPos);
              pProp.group.position.copy(lPos).add(rPos).multiplyScalar(0.5);
              pProp.group.quaternion.copy(rig.root.quaternion);
            } else {
              pProp.group.position.set(...ps.position);
              pProp.group.rotation.set(0, ps.rotationY, 0);
            }
            if (ps.kind === 'door' && ps.doorOpenRad !== undefined && pProp.group.userData.doorLeaf) {
              (pProp.group.userData.doorLeaf as THREE.Object3D).rotation.y = ps.doorOpenRad;
            }
          }

          if (res.phaseLabel !== lastReportedPhaseRef.current) {
            lastReportedPhaseRef.current = res.phaseLabel;
            curProps.onPhysicalPhaseLabel?.(res.phaseLabel);
          }
        }
        // Mode B2: 8 Complex Biomechanical Action Animations (Parkour Vault, Climb, Kneel, Push, Throw, Catch, Spin, High-Five)
        else if (curProps.activeComplexActionId && primaryRigRef.current && !curProps.evolutionShowcaseScene) {
          const rig = primaryRigRef.current;
          const meta =
            COMPLEX_ACTION_CATALOG.find((a) => a.id === curProps.activeComplexActionId) ??
            COMPLEX_ACTION_CATALOG[0]!;
          const dur = Math.max(1.2, meta.defaultDurationSec);
          const progress =
            curProps.complexActionProgressOverride !== null &&
            curProps.complexActionProgressOverride !== undefined
              ? curProps.complexActionProgressOverride
              : (simTime % dur) / dur;
          const actionFrame = evaluateComplexActionPose({
            action: curProps.activeComplexActionId,
            progress,
            timeSec: simTime,
            props: rig.proportions,
          });
          rig.root.position.set(0, 0, 0);
          rig.root.rotation.y = 0;
          rig.applyPhysicalActorFrame(actionFrame, simTime, curProps.windStrength);
          if (primaryShadowRef.current) {
            const lift = Math.max(0, actionFrame.pelvisPos[1] - rig.proportions.hipY);
            const shadowScale = Math.max(0.58, 1 - lift * 0.45);
            primaryShadowRef.current.mesh.position.set(0, 0.003, 0);
            primaryShadowRef.current.mesh.scale.set(shadowScale, shadowScale, shadowScale);
          }
        }
        // Mode C: Real Custom Multi-Keyframe Timeline Clip playback
        else if (curProps.activeCustomClip && primaryRigRef.current && !curProps.evolutionShowcaseScene) {
          const rig = primaryRigRef.current;
          const clip = curProps.activeCustomClip;
          const scrubN = curProps.clipScrubNonce ?? 0;
          if (scrubN !== lastClipScrubRef.current) {
            lastClipScrubRef.current = scrubN;
            clipClockRef.current = curProps.clipTimeSec ?? 0;
          } else if (curProps.clipPlaying) {
            clipClockRef.current += dt;
            if (clip.loop) {
              clipClockRef.current = clipClockRef.current % Math.max(0.1, clip.durationSec);
            } else if (clipClockRef.current > clip.durationSec) {
              clipClockRef.current = clip.durationSec;
            }
          }

          const ev = evaluateCustomClipAtTime(clip, clipClockRef.current, rig.proportions);
          rig.root.position.set(...ev.rootPosition);
          rig.root.rotation.y = ev.rootRotationY;
          rig.profile.hands.leftPose = ev.leftHandPose;
          rig.profile.hands.rightPose = ev.rightHandPose;
          rig.setPerformance(
            {
              ...rig.profile.performance,
              locomotion: ev.locomotion,
              expressions: ev.expressions,
              viseme: ev.viseme,
              visemeStrength: ev.visemeStrength,
              gazeYawDeg: ev.gazeYawDeg,
              gazePitchDeg: ev.gazePitchDeg,
            },
            { snapImmediate: true }
          );
          rig.setArmIKTarget('left', ev.leftArmIK);
          rig.setArmIKTarget('right', ev.rightArmIK);
          rig.applyPoseSnapshotOverride(ev.poseSnapshot, ev.normalizedTimeSec, curProps.windStrength);
          if (primaryShadowRef.current) {
            primaryShadowRef.current.mesh.position.set(rig.root.position.x, 0.003, rig.root.position.z);
          }

          if (curProps.onClipTimeUpdate && now - lastClipEmitNowRef.current > 110) {
            lastClipEmitNowRef.current = now;
            curProps.onClipTimeUpdate(ev.normalizedTimeSec);
          }
        }
        // Mode D: Standard Studio Primary Rig / Showcase / 2-Actor Interactions
        else {
          const rig = primaryRigRef.current;
          if (rig) {
            if (propGroupRef.current && curProps.activeObjectId) {
              rig.updatePerformance(simTime, curProps.windStrength);
              syncActorPropAndIK(rig, propGroupRef.current, curProps.activeObjectId);
              rig.updatePerformance(simTime, curProps.windStrength);
              syncActorPropAndIK(rig, propGroupRef.current, curProps.activeObjectId);
            } else {
              rig.setArmIKTarget('left', null);
              rig.setArmIKTarget('right', null);
              rig.updatePerformance(simTime, curProps.windStrength);
            }
            if (primaryShadowRef.current) {
              primaryShadowRef.current.mesh.position.set(rig.root.position.x, 0.003, rig.root.position.z);
            }
          }

          // Update 3-actor Human Evolution Showcase rigs if active
          if (showcaseActorsRef.current.length > 0) {
            for (let idx = 0; idx < showcaseActorsRef.current.length; idx++) {
              const actor = showcaseActorsRef.current[idx]!;
              const tOffset = simTime + idx * 0.45;
              if (actor.propGrp && actor.objectId) {
                actor.rig.updatePerformance(tOffset, curProps.windStrength);
                syncActorPropAndIK(actor.rig, actor.propGrp, actor.objectId);
                actor.rig.updatePerformance(tOffset, curProps.windStrength);
                syncActorPropAndIK(actor.rig, actor.propGrp, actor.objectId);
              } else {
                actor.rig.setArmIKTarget('left', null);
                actor.rig.setArmIKTarget('right', null);
                actor.rig.updatePerformance(tOffset, curProps.windStrength);
              }
            }
          }

          // Update partner rig during 2-actor interactions / conversation
          const partner = partnerRigRef.current;
          if (partner) {
            partner.updatePerformance(simTime + 0.6, curProps.windStrength);
          }

          // Update classic comparison handle if present
          const classic = classicHandleRef.current;
          if (classic) {
            classic.update(simTime);
          }
        }

        renderer.render(scene, camera);
        scheduleNext(tick);
      };

      rafId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        clearTimeout(timerId);
        ro.disconnect();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        controls.dispose();
        if (primaryRigRef.current) {
          primaryRigRef.current.dispose();
          primaryRigRef.current = null;
        }
        if (primaryShadowRef.current) {
          primaryShadowRef.current.dispose();
          primaryShadowRef.current = null;
        }
        if (partnerRigRef.current) {
          partnerRigRef.current.dispose();
          partnerRigRef.current = null;
        }
        if (partnerShadowRef.current) {
          partnerShadowRef.current.dispose();
          partnerShadowRef.current = null;
        }
        if (classicHandleRef.current) {
          classicHandleRef.current.dispose();
          classicHandleRef.current = null;
        }
        if (propGroupRef.current) {
          disposeObject3D(propGroupRef.current);
          propGroupRef.current = null;
        }
        if (physicalPropRef.current) {
          disposeObject3D(physicalPropRef.current.group);
          physicalPropRef.current = null;
        }
        if (everydayStageRef.current) {
          everydayStageRef.current.elena.dispose();
          everydayStageRef.current.daniel.dispose();
          everydayStageRef.current.pedro.dispose();
          everydayStageRef.current.elenaShadow.dispose();
          everydayStageRef.current.danielShadow.dispose();
          everydayStageRef.current.pedroShadow.dispose();
          disposeObject3D(everydayStageRef.current.setRoot);
          everydayStageRef.current = null;
        }
        for (const actor of showcaseActorsRef.current) {
          actor.rig.dispose();
          actor.shadow.dispose();
          if (actor.propGrp) disposeObject3D(actor.propGrp);
        }
        showcaseActorsRef.current = [];
        floorGeo.dispose();
        floorMat.dispose();
        ringGeo.dispose();
        ringMat.dispose();
        envTarget.dispose();
        pmrem.dispose();
        renderer.dispose();
      };
    }, []);

    // Apply Lighting Preset changes
    useEffect(() => {
      const scene = sceneRef.current;
      const lights = lightsRef.current;
      if (!scene || !lights) return;
      const cfg = LIGHTING_PRESETS[props.lightingPreset] ?? LIGHTING_PRESETS.estudio_neutro;
      scene.background = new THREE.Color(cfg.bg);
      scene.fog = new THREE.Fog(cfg.fog, 9.5, 22);
      scene.environmentIntensity = cfg.envIntensity;
      lights.hemi.color.setHex(cfg.hemiSky);
      lights.hemi.groundColor.setHex(cfg.hemiGround);
      lights.hemi.intensity = cfg.hemiIntensity;
      lights.key.color.setHex(cfg.keyColor);
      lights.key.intensity = cfg.keyIntensity;
      lights.key.position.set(...cfg.keyPos);
      lights.fill.color.setHex(cfg.fillColor);
      lights.fill.intensity = cfg.fillIntensity;
      lights.fill.position.set(...cfg.fillPos);
      lights.rim.color.setHex(cfg.rimColor);
      lights.rim.intensity = cfg.rimIntensity;
      lights.rim.position.set(...cfg.rimPos);
      lights.floorMat.color.setHex(cfg.floor);
    }, [props.lightingPreset]);

    // Update quality profile pixel ratio
    useEffect(() => {
      const renderer = rendererRef.current;
      if (!renderer) return;
      const isSoft = detectSoftwareGl(renderer.getContext());
      const q =
        HUMAN_QUALITY_PROFILES.find((item) => item.id === props.qualityProfile) ??
        HUMAN_QUALITY_PROFILES[1];
      const cap =
        q.id === 'mobile_preview' ? 1.5 : q.id === 'cinematic_high' ? 2 : 1.75;
      renderer.setPixelRatio(isSoft ? 1 : Math.min(window.devicePixelRatio || 1, cap));
    }, [props.qualityProfile]);

    // Camera preset change
    useEffect(() => {
      requestCameraPreset(props.cameraPreset, false);
    }, [
      props.cameraPreset,
      props.cameraNonce,
      props.compareClassic,
      props.activeInteractionId,
      props.evolutionShowcaseScene,
      props.activePhysicalInteractionId,
      props.everydayCinematicActive,
    ]);

    // Build / Rebuild Primary Rig when geometry-affecting profile fields or LOD change
    const geometrySignature = JSON.stringify({
      id: props.profile.identity.id,
      builtInId: props.profile.builtInId,
      body: props.profile.body,
      face: props.profile.face,
      eyes: props.profile.eyes,
      skin: props.profile.skin,
      hair: {
        ...props.profile.hair,
        secondaryMotion: undefined,
      },
      facialHair: props.profile.facialHair,
      activeOutfitId: props.profile.activeOutfitId,
      outfits: props.profile.outfits,
      lod: props.lodLevel,
    });

    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      if (primaryRigRef.current) {
        scene.remove(primaryRigRef.current.root);
        primaryRigRef.current.dispose();
        primaryRigRef.current = null;
      }
      if (primaryShadowRef.current) {
        scene.remove(primaryShadowRef.current.mesh);
        primaryShadowRef.current.dispose();
        primaryShadowRef.current = null;
      }

      if (props.evolutionShowcaseScene || props.everydayCinematicActive) return;

      const rig = buildStylizedHumanRig(props.profile, {
        lod: props.lodLevel,
        castShadow: true,
        outline: props.outlineEnabled,
        mannequin: props.mannequin === true,
      });
      rig.setDisplayMode(props.displayMode);
      rig.setOutline(props.outlineEnabled);

      // Positioning for solo vs compare vs 2-actor interaction
      if (props.compareClassic) {
        rig.root.position.set(0.56, 0, 0);
        rig.root.rotation.y = -0.18;
      } else if (props.activeInteractionId) {
        const spec = HUMAN_INTERACTIONS_CATALOG.find((i) => i.id === props.activeInteractionId);
        const halfDist = Math.max(0.32, (spec?.relativeDistanceMeters ?? 1.1) * 0.5);
        rig.root.position.set(-halfDist, 0, 0);
        rig.root.rotation.y = Math.PI * 0.45;
      } else {
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.y = 0;
      }

      const shadow = createContactShadowMesh();
      shadow.mesh.position.set(rig.root.position.x, 0.003, rig.root.position.z);
      scene.add(shadow.mesh);
      primaryShadowRef.current = shadow;

      scene.add(rig.root);
      primaryRigRef.current = rig;

      props.onRigStats?.({
        triangles: rig.triangleCount,
        heightMeters: rig.proportions.totalHeight,
        lod: props.lodLevel,
      });
    }, [
      geometrySignature,
      props.mannequin,
      props.compareClassic,
      props.activeInteractionId,
      props.evolutionShowcaseScene,
      props.everydayCinematicActive,
    ]);

    // Live-update performance, displayMode, outline, hand poses, conversation turn without rebuilding geometry!
    useEffect(() => {
      const rig = primaryRigRef.current;
      if (!rig) return;
      rig.setDisplayMode(props.displayMode);
      rig.setOutline(props.outlineEnabled);

      const perf = structuredClone(props.profile.performance);

      // Apply interaction or conversation overrides cleanly
      if (props.activeInteractionId) {
        const spec = HUMAN_INTERACTIONS_CATALOG.find((i) => i.id === props.activeInteractionId);
        if (spec) {
          perf.expressions = { ...perf.expressions, [spec.primaryExpression]: 0.85 };
          rig.profile.hands.rightPose = spec.primaryHandPose;
          rig.profile.hands.leftPose = spec.primaryHandPose;
          if (spec.id === 'caminar_juntos') perf.locomotion = 'caminar_normal';
          else if (spec.id === 'conversacion_sentados') perf.posePreset = 'sentado';
          else if (spec.id === 'saludo') perf.posePreset = 'explorador';
        }
      }
      if (props.activeConversationTurn) {
        if (props.conversationSpeakerIsPrimary) {
          perf.expressions = { [props.activeConversationTurn.emotion]: 0.85 };
          perf.viseme = 'A';
          perf.visemeStrength = 0.72;
          rig.profile.hands.rightPose = props.activeConversationTurn.gesture;
        } else {
          perf.expressions = { curiosidad: 0.45 };
          perf.viseme = 'silencio';
          perf.visemeStrength = 0;
        }
      }
      if (props.activeObjectId) {
        const objSpec = HUMAN_OBJECT_GRASP_CATALOG.find((o) => o.id === props.activeObjectId);
        if (objSpec) {
          rig.profile.hands.rightPose = objSpec.fingerPose;
          if (objSpec.interactionType === 'sit') {
            perf.posePreset = 'sentado';
          }
        }
      } else {
        rig.profile.hands = structuredClone(props.profile.hands);
      }

      rig.profile.hair.secondaryMotion = structuredClone(props.profile.hair.secondaryMotion);
      rig.profile.personality = structuredClone(props.profile.personality);
      rig.setPerformance(perf);
      rig.updatePerformance(0, props.windStrength);
    }, [
      props.profile.performance,
      props.profile.hands,
      props.profile.hair.secondaryMotion,
      props.profile.personality,
      props.displayMode,
      props.outlineEnabled,
      props.activeInteractionId,
      props.activeObjectId,
      props.activeConversationTurn,
      props.conversationSpeakerIsPrimary,
      props.windStrength,
      geometrySignature,
    ]);

    // Compare Classic vs New actor mount
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      if (classicHandleRef.current) {
        scene.remove(classicHandleRef.current.group);
        classicHandleRef.current.dispose();
        classicHandleRef.current = null;
      }

      if (!props.compareClassic || props.evolutionShowcaseScene) return;

      let handle: AnimaCharacterHandle;
      if (
        props.profile.builtInId === 'daniel' ||
        props.profile.builtInId === 'elena-adult-f' ||
        props.profile.builtInId === 'leo' ||
        props.profile.builtInId === 'rosa'
      ) {
        handle = createAnimaCharacter(props.profile.builtInId, {
          legacyStyle: true,
          outline: true,
          action: 'idle',
        });
      } else {
        handle = createCharacterFromConfig(humanProfileToLegacyCharacterConfig(props.profile), {
          legacyStyle: true,
          outline: true,
          action: 'idle',
        });
      }
      handle.group.position.set(-0.56, 0, 0);
      handle.group.rotation.y = 0.18;
      scene.add(handle.group);
      classicHandleRef.current = handle;
    }, [
      props.compareClassic,
      props.evolutionShowcaseScene,
      props.profile.builtInId,
      props.profile.identity.id,
    ]);

    // Partner Actor mount for 2-Actor Interactions, Partner Physical Interactions & Conversation Director
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      if (partnerRigRef.current) {
        scene.remove(partnerRigRef.current.root);
        partnerRigRef.current.dispose();
        partnerRigRef.current = null;
      }
      if (partnerShadowRef.current) {
        scene.remove(partnerShadowRef.current.mesh);
        partnerShadowRef.current.dispose();
        partnerShadowRef.current = null;
      }

      const physMeta = props.activePhysicalInteractionId
        ? HUMAN_PHYSICAL_INTERACTIONS.find((p) => p.id === props.activePhysicalInteractionId)
        : null;
      const needsPartner = Boolean(
        props.activeInteractionId || props.activeConversationTurn || physMeta?.requiresPartner
      );

      if (!needsPartner || props.evolutionShowcaseScene || props.everydayCinematicActive) return;

      const partnerProfile =
        props.profile.builtInId === 'elena-adult-f'
          ? createDanielProfile()
          : createElenaProfile();

      const spec = props.activeInteractionId
        ? HUMAN_INTERACTIONS_CATALOG.find((i) => i.id === props.activeInteractionId)
        : null;

      if (spec) {
        partnerProfile.performance.expressions = { [spec.responseExpression]: 0.85 };
        partnerProfile.hands.rightPose = spec.responseHandPose;
        partnerProfile.hands.leftPose = spec.responseHandPose;
        if (spec.id === 'caminar_juntos') {
          partnerProfile.performance.locomotion = 'caminar_normal';
        } else if (spec.id === 'conversacion_sentados') {
          partnerProfile.performance.posePreset = 'sentado';
        }
      }
      if (props.activeConversationTurn && !props.conversationSpeakerIsPrimary) {
        partnerProfile.performance.expressions = { [props.activeConversationTurn.emotion]: 0.85 };
        partnerProfile.performance.viseme = 'O';
        partnerProfile.performance.visemeStrength = 0.68;
        partnerProfile.hands.rightPose = props.activeConversationTurn.gesture;
      }

      const partnerRig = buildStylizedHumanRig(partnerProfile, {
        lod: props.lodLevel,
        castShadow: true,
        outline: props.outlineEnabled,
      });
      const halfDist = Math.max(0.32, (spec?.relativeDistanceMeters ?? 1.15) * 0.5);
      partnerRig.root.position.set(halfDist, 0, 0);
      partnerRig.root.rotation.y = -Math.PI * 0.45;
      partnerRig.setDisplayMode(props.displayMode);
      scene.add(partnerRig.root);
      partnerRigRef.current = partnerRig;

      const shadow = createContactShadowMesh();
      shadow.mesh.position.set(halfDist, 0.003, 0);
      scene.add(shadow.mesh);
      partnerShadowRef.current = shadow;
    }, [
      props.activeInteractionId,
      props.activePhysicalInteractionId,
      props.activeConversationTurn,
      props.conversationSpeakerIsPrimary,
      props.evolutionShowcaseScene,
      props.everydayCinematicActive,
      props.profile.builtInId,
      props.lodLevel,
      props.displayMode,
      props.outlineEnabled,
    ]);

    // Interactable 3D Prop mount
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      if (propGroupRef.current) {
        scene.remove(propGroupRef.current);
        disposeObject3D(propGroupRef.current);
        propGroupRef.current = null;
      }

      if (
        !props.activeObjectId ||
        props.evolutionShowcaseScene ||
        props.everydayCinematicActive ||
        props.activePhysicalInteractionId
      ) {
        return;
      }
      const prop = buildInteractablePropMesh(props.activeObjectId);
      scene.add(prop);
      propGroupRef.current = prop;
    }, [
      props.activeObjectId,
      props.evolutionShowcaseScene,
      props.everydayCinematicActive,
      props.activePhysicalInteractionId,
    ]);

    // Physical Interaction 2.0 grounded prop mount (chair/sofa/bench/bed/stairs/door/crate/etc.)
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      if (physicalPropRef.current) {
        scene.remove(physicalPropRef.current.group);
        disposeObject3D(physicalPropRef.current.group);
        physicalPropRef.current = null;
      }

      if (
        !props.activePhysicalInteractionId ||
        props.evolutionShowcaseScene ||
        props.everydayCinematicActive
      ) {
        return;
      }

      const probe = evaluatePhysicalInteractionAtTime({
        id: props.activePhysicalInteractionId,
        timeSec: 0.1,
        primaryProps: primaryRigRef.current?.proportions ?? computeStylizedHumanProportions(props.profile),
        furnitureVariant: props.furnitureVariant ?? 'silla',
        stairDirection: props.stairDirection ?? 'up',
      });
      const built = buildPhysicalPropMesh(probe.propState.kind);
      if (built) {
        built.position.set(...probe.propState.position);
        built.rotation.y = probe.propState.rotationY;
        scene.add(built);
        physicalPropRef.current = { kind: probe.propState.kind, group: built };
      }
    }, [
      props.activePhysicalInteractionId,
      props.furnitureVariant,
      props.stairDirection,
      props.evolutionShowcaseScene,
      props.everydayCinematicActive,
    ]);

    // Everyday Cinematic Demo 2.0 mount (Elena, Daniel, Pedro + grounded living set)
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      if (everydayStageRef.current) {
        scene.remove(everydayStageRef.current.elena.root);
        scene.remove(everydayStageRef.current.daniel.root);
        scene.remove(everydayStageRef.current.pedro.root);
        scene.remove(everydayStageRef.current.elenaShadow.mesh);
        scene.remove(everydayStageRef.current.danielShadow.mesh);
        scene.remove(everydayStageRef.current.pedroShadow.mesh);
        scene.remove(everydayStageRef.current.setRoot);
        everydayStageRef.current.elena.dispose();
        everydayStageRef.current.daniel.dispose();
        everydayStageRef.current.pedro.dispose();
        everydayStageRef.current.elenaShadow.dispose();
        everydayStageRef.current.danielShadow.dispose();
        everydayStageRef.current.pedroShadow.dispose();
        disposeObject3D(everydayStageRef.current.setRoot);
        everydayStageRef.current = null;
      }

      if (!props.everydayCinematicActive) return;

      const elena = buildStylizedHumanRig(createElenaProfile(), {
        lod: props.lodLevel,
        castShadow: true,
        outline: props.outlineEnabled,
      });
      const daniel = buildStylizedHumanRig(createDanielProfile(), {
        lod: props.lodLevel,
        castShadow: true,
        outline: props.outlineEnabled,
      });
      const pedro = buildStylizedHumanRig(createPedroProfile(), {
        lod: props.lodLevel,
        castShadow: true,
        outline: props.outlineEnabled,
      });

      elena.setDisplayMode(props.displayMode);
      daniel.setDisplayMode(props.displayMode);
      pedro.setDisplayMode(props.displayMode);

      const elenaShadow = createContactShadowMesh();
      const danielShadow = createContactShadowMesh();
      const pedroShadow = createContactShadowMesh();

      const initFrame = evaluateEverydayCinematicDemo(props.everydayDemoTimeSec ?? 0, {
        elena: elena.proportions,
        daniel: daniel.proportions,
        pedro: pedro.proportions,
      });
      const set = buildEverydayLivingSet(initFrame.props);

      scene.add(set.root);
      scene.add(elena.root, daniel.root, pedro.root);
      scene.add(elenaShadow.mesh, danielShadow.mesh, pedroShadow.mesh);

      everydayClockRef.current = props.everydayDemoTimeSec ?? 0;
      lastEverydayScrubRef.current = props.everydayScrubNonce ?? 0;

      everydayStageRef.current = {
        elena,
        daniel,
        pedro,
        elenaShadow,
        danielShadow,
        pedroShadow,
        setRoot: set.root,
        doorLeaf: set.doorLeaf,
        mug: set.mug,
        phone: set.phone,
      };

      props.onRigStats?.({
        triangles: elena.triangleCount + daniel.triangleCount + pedro.triangleCount,
        heightMeters: 1.78,
        lod: props.lodLevel,
      });
    }, [
      props.everydayCinematicActive,
      props.lodLevel,
      props.displayMode,
      props.outlineEnabled,
    ]);

    // 3-Actor Human Evolution Showcase mount (Elena, Daniel, Pedro side-by-side)
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      for (const actor of showcaseActorsRef.current) {
        scene.remove(actor.rig.root);
        actor.rig.dispose();
        scene.remove(actor.shadow.mesh);
        actor.shadow.dispose();
        if (actor.propGrp) {
          scene.remove(actor.propGrp);
          disposeObject3D(actor.propGrp);
        }
      }
      showcaseActorsRef.current = [];

      if (!props.evolutionShowcaseScene || props.everydayCinematicActive) return;

      const specs = buildEvolutionShowcaseActors(props.evolutionShowcaseScene);
      let totalTris = 0;
      const mounted: typeof showcaseActorsRef.current = [];

      for (const spec of specs) {
        const rig = buildStylizedHumanRig(spec.profile, {
          lod: props.lodLevel,
          castShadow: true,
          outline: props.outlineEnabled,
        });
        rig.root.position.set(spec.position[0], spec.position[1], spec.position[2]);
        rig.root.rotation.y = spec.rotationY;
        rig.setDisplayMode(props.displayMode);
        rig.setOutline(props.outlineEnabled);
        rig.updatePerformance(0.25, props.windStrength);
        scene.add(rig.root);

        const shadow = createContactShadowMesh();
        shadow.mesh.position.set(spec.position[0], 0.003, spec.position[2]);
        scene.add(shadow.mesh);

        let propGrp: THREE.Group | null = null;
        if (spec.objectId) {
          propGrp = buildInteractablePropMesh(spec.objectId);
          scene.add(propGrp);
          syncActorPropAndIK(rig, propGrp, spec.objectId);
          rig.updatePerformance(0.25, props.windStrength);
          syncActorPropAndIK(rig, propGrp, spec.objectId);
        }

        totalTris += rig.triangleCount;
        mounted.push({ rig, propGrp, objectId: spec.objectId, shadow });
      }

      showcaseActorsRef.current = mounted;
      props.onRigStats?.({
        triangles: totalTris,
        heightMeters: 1.78,
        lod: props.lodLevel,
      });
    }, [
      props.evolutionShowcaseScene,
      props.everydayCinematicActive,
      props.lodLevel,
      props.displayMode,
      props.outlineEnabled,
    ]);

    return (
      <div
        ref={containerRef}
        data-testid="human-studio-viewport"
        className={`relative h-full w-full overflow-hidden select-none ${
          props.interactionMode === 'observar' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
        }`}
      />
    );
  }
);

export default HumanStudioViewport;
