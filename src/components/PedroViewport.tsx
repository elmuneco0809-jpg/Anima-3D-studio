import { memo, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AdaptiveDprController,
  buildRenderDeviceProfile,
  detectMobileGpuDevice,
  setDatasetIfChanged,
} from '../utils/adaptiveRenderScheduler';
import {
  PROP_CATALOG,
  computePropOrthoZoom,
  createAssembledDeskScene,
  createBottleneckRoadProp,
  createCarProp,
  createChairProp,
  createDataPacketProp,
  createDeskProp,
  createHistoricalProp,
  createKeyboardProp,
  createMonitorProp,
  createMouseProp,
  createPacketFlowTestScene,
  createPickupProp,
  createRouterProp,
  createStraightRoadProp,
  createTrafficTestScene,
  isHistoricalPropId,
  type AssembledDeskHandle,
  type BottleneckRoadPropHandle,
  type DataPacketPropHandle,
  type MonitorPropHandle,
  type MonitorScreenMode,
  type PacketFlowTestSceneHandle,
  type PropId,
  type RouterLedMap,
  type RouterPropHandle,
  type StandalonePropHandle,
  type StraightRoadPropHandle,
  type TrafficMode,
  type TrafficTestSceneHandle,
  type VehiclePropHandle,
} from '../../assets/props';
import {
  CAMERA_PRESETS,
  type CameraViewId,
  type PedroPartId,
  computeOrthoFrustum,
  computePresetPosition,
  computePresetZoom,
} from '../character/pedroConfig';
import {
  evaluatePedroPose,
  stepPoseBlend,
  type PedroPoseId,
} from '../character/pedroPose';
import {
  composeFacialState,
  createNeutralFacialState,
  dampFacialState,
  isFacialStateSettled,
  type FacialExpressionId,
  type ManualFacialOverrides,
  type PedroFacialState,
} from '../character/pedroFaceRig';
import {
  createInitialJawSmootherState,
  stepAudioLipSync,
  type AudioEnvelopeTrack,
} from '../character/pedroAudioLipSync';
import { createContactShadowTexture } from '../character/pedroTextures';
import {
  loadPedroGlbFromBuffer,
  type LoadedGlbSummary,
  type PedroDisplayMode,
  type PedroGlbHandle,
  type YawQuarterTurns,
} from '../character/pedroGlbAdapter';
import {
  createConnectedHouseScene,
  getHouseViewCamera,
  isHouseRoomView,
  isHouseRoomVisible,
  nearestHouseRoom,
  snapToValidHousePoint,
  type ConnectedHouseHandle,
  type HouseDoorOpenStates,
  type HousePoint2D,
  type HouseRoomId,
  type HouseViewId,
} from '../../assets/house';
import {
  computeAnimaCharacterCamera,
  computeCreatorCameraPose,
  createAnimaCharacter,
  createCharacterConfigFromBuiltIn,
  createCharacterFromConfig,
  findAnimaCharacter,
  isBuiltInAnimaCharacter,
  loadCustomCharacters,
  type AnimaActionId,
  type AnimaCharacterHandle,
  type AnimaCharacterId,
  type CharacterConfig,
  type CreatorCameraViewId,
} from '../../assets/characters';
import {
  TRAIN_INTERIOR_LAMPS,
  TRAIN_SCENE_SCALE,
  TRAIN_SUN_DIR,
  createTrainScene,
  getTrainViewCamera,
  isTrainViewInterior,
  type ScenarioId,
  type TrainGroupId,
  type TrainPedroSpotId,
  type TrainSceneHandle,
  type TrainViewId,
} from '../../assets/train';
import type { HouseCompanionsMap } from './HouseDock';
import { createPedroAsset, type PedroAsset } from './PedroModel';
import {
  clampHorizontalDragPosition,
  computeFocusCameraForElement,
  yawRadiansToDegrees,
  type ScenePlacedObject,
  type SceneSelectionId,
} from '../sceneEditor/sceneEditorState';
import {
  createSceneAssetPool,
  createSelectionGizmo,
  findSelectableElementHit,
  findUpwardSurfaceHit,
  type PlacedPropRuntime,
} from '../sceneEditor/sceneEditorThree';

import {
  createHistoricalComedy9x16Project,
  evaluateTimelineAtTime,
  isAnatomyVideoStage,
  type EvaluatedTimelineFrame,
  type VideoCameraKeyframe,
  type VideoProject,
  type VideoShotStageContext,
  type VideoStageId,
} from '../video/videoTimeline';
import {
  drawVideoOverlaysOnCanvas,
  type ProjectedVideoLabel,
} from '../video/videoCompositor';
import type { OutfitConfig } from '../../assets/wardrobe';
import {
  computeAnimalCreatorCamera,
  computeAnimalProportions,
  createAnimalRig,
  getAnimalStructureKey,
  type AnimalAnimationId,
  type AnimalCameraViewId,
  type AnimalConfig,
  type AnimalRigHandle,
} from '../../assets/animals';
import {
  compileFlightTrajectory,
  computeBirdCreatorCamera,
  computeBirdFlightPose,
  createAutonomousFlightRuntime,
  createBirdRig,
  createFlightLabStage,
  evaluateBirdFlightAtTime,
  findBirdScenarioAnchor,
  getBirdStructureKey,
  stepAutonomousFlight,
  type AutonomousFlightRuntime,
  type BirdAnimationId,
  type BirdCameraViewId,
  type BirdConfig,
  type BirdFlightConfig,
  type BirdRigHandle,
  type CompiledFlightTrajectory,
  type EvaluatedFlightSample,
  type FlightLabStageHandle,
} from '../../assets/birds';
import {
  computeAmphibianDimensions,
  computeReptileDimensions,
  createAmphibianRig,
  createReptileRig,
  createSurfaceStageProps,
  evaluateSurfaceContact,
  findReptileSpecies,
  type AmphibianRigHandle,
  type HerpCameraViewId,
  type ReptileRigHandle,
  type SurfaceStageHandle,
} from '../../assets/herps';
import type { HerpViewportState } from '../herps/useHerpCreatorController';
import {
  AQUATIC_ENVIRONMENT_LIGHTING,
  createAquaticEnvironment,
  createAquaticRig,
  createCrossSpeciesAquaticRig,
  evaluateSwimmingStateAtTime,
  type AquaticCameraMode,
  type AquaticEnvironmentHandle,
  type AquaticEnvironmentId,
  type AquaticRigHandle,
  type CrossSpeciesAquaticRigHandle,
  type SwimmingStateSample,
} from '../../assets/aquatic';
import type { AquaticViewportState } from '../aquatic/useAquaticCreatorController';
import {
  computeArthropodRealDimensions,
  createArthropodEnvironmentStage,
  createArthropodRig,
  type ArthropodConfig,
  type ArthropodEnvironmentStageHandle,
  type ArthropodRigHandle,
} from '../../assets/arthropods';
import type { ArthropodViewportState } from '../arthropods/useArthropodCreatorController';
import {
  CREATURE_CATALOG,
  CREATURE_STAGE_LIGHTING,
  createCreatureEnvironmentStage,
  createCreatureRig,
  createDefaultCreatureConfig,
  getCreatureStructureKey,
  type CreatureAnimationId,
  type CreatureCameraPresetId,
  type CreatureConfig,
  type CreatureEnvironmentStageHandle,
  type CreatureRigHandle,
  type CreatureSpeciesId,
  type CreatureStageId,
} from '../../assets/creatures';
import type { CreatureViewportState } from '../creatures/useCreatureCreatorController';
import {
  ANATOMY_CATALOG,
  ANATOMY_DEMOS,
  buildHumanAnatomyRig,
  clampAnatomyConfig,
  computeAnatomyCamera,
  evaluateAnatomySequenceAt,
  projectWorldPointToPercent,
  type AnatomyConfig,
  type AnatomyRigHandle,
} from '../../assets/anatomy';
import type { AnatomyViewportState } from '../anatomy/useAnatomyLabController';
import {
  VETERINARY_DEMOS,
  buildComparativeAnatomyStage,
  buildVeterinaryAnatomyRig,
  clampComparativeAnatomyConfig,
  clampVeterinaryAnatomyConfig,
  computeComparativeCamera,
  computeVeterinaryCamera,
  evaluateVeterinarySequenceAt,
  getComparativeSpeciesHeight,
  getComparativeSpeciesName,
  getVeterinaryOrgansForSpecies,
  type AnatomyWorkspaceTab,
  type ComparativeAnatomyConfig,
  type ComparativeAnatomyStageHandle,
  type VeterinaryAnatomyConfig,
  type VeterinaryRigHandle,
} from '../../assets/veterinary';
import type { VeterinaryViewportState } from '../anatomy/useVeterinaryLabController';
import type { AnimalCreatorMode } from './BirdCreatorDock';
import type { FlightCameraMode, FlightLiveTelemetry } from './FlightLabDock';
import type { TrainBirdPlacement } from './TrainDock';
import {
  computeGazeToWorldTarget,
  createNeutralUniversalFacialState,
  evaluateFacialPerformanceAtTime,
  type FacialAnimationConfig,
  type FacialGestureId,
  type FacialLabCameraViewId,
  type RichAudioAnalysisTrack,
} from '../facial';

import {
  buildLocomotionTestStage,
  createLocomotionDebugVisualizer,
  evaluateHumanLocomotionAt,
  evaluateLegacyV1Frame,
  getBuiltInHumanProportions,
  type HumanProportions,
  type LocomotionCameraViewId,
  type LocomotionDebugVisualizerHandle,
  type LocomotionLabConfig,
  type LocomotionTelemetry,
  type LocomotionTestStageHandle,
  type TestCourseId,
} from '../locomotion';
import {
  BATHROOM_ACTOR_SPOT,
  BATHROOM_CAMERAS,
  CONSTANTINOPLE_CAMERAS,
  CONSTRUCTION_CAMERAS,
  CROWD_PRESETS,
  HISTORICAL_ARCHETYPES,
  LEGION_CAMP_CAMERAS,
  ROMAN_FORUM_CAMERAS,
  createConstantinopleScene,
  createCrowdSystem,
  createDefaultHistoricalStudioState,
  createImperialCouncilScene,
  createLegionCampScene,
  createMediterraneanMapScene,
  createModernBathroomScene,
  createOutfitFromHistoricalPreset,
  createProgressiveConstructionScene,
  createRomanForumScene,
  createSoapTreasureScene,
  isHistoricalScenarioId,
  serializeObject3DToAnimaBundle,
  type BathroomCameraId,
  type ConstantinopleHandle,
  type ConstantinopleSectorId,
  type CrowdGeneratorConfig,
  type CrowdPresetId,
  type CrowdSystemHandle,
  type HistoricalAnimationId,
  type HistoricalCharacterArchetypeId,
  type HistoricalCivilizationStudioState,
  type HistoricalScenarioId,
  type ImperialCouncilHandle,
  type LegionCampHandle,
  type MediterraneanMapHandle,
  type ModernBathroomHandle,
  type ProgressiveConstructionHandle,
  type RomanForumHandle,
  type SoapTreasureHandle,
} from '../../assets/civilizations';

export type ViewerSection =
  | 'pedro'
  | 'personajes'
  | 'creador'
  | 'animales'
  | 'criaturas'
  | 'anatomia'
  | 'vuelo'
  | 'locomocion'
  | 'vestidor'
  | 'cara_voz'
  | 'laboratorio'
  | 'casa'
  | 'historia'
  | 'narrativa'
  | 'subtitulos'
  | 'micro'
  | 'video'
  | 'objetos';

export interface FacialLabAudioBridgeEntry {
  track: RichAudioAnalysisTrack | null;
  getTime: () => number;
  isPlaying: boolean;
}

export interface FacialLabViewportState {
  actors: readonly FacialAnimationConfig[];
  activeActorIndex: number;
  multiActorMode: boolean;
  compareNeutral: boolean;
  cameraView: FacialLabCameraViewId;
  cameraZoom: number;
  cameraNonce: number;
  isPlaying: boolean;
  playheadSec: number;
  seekNonce: number;
  loopEnabled: boolean;
  loopRange: [number, number] | null;
  manualBlinkTrigger: { nonce: number; side: 'ambos' | 'izq' | 'der' };
  activeGesturePreview: {
    nonce: number;
    gesture: FacialGestureId;
    durationSec: number;
    intensity: number;
    loop: boolean;
  } | null;
  customCharacters: readonly CharacterConfig[];
}

export interface VideoViewportBridge {
  captureCurrentCamera: () => VideoCameraKeyframe;
  getPedroHeadPosition: () => [number, number, number];
  applyCameraKeyframe: (cam: VideoCameraKeyframe, instant?: boolean) => void;
  applyTimelineFrame: (frame: EvaluatedTimelineFrame, syncLipSync: boolean) => void;
  beginExport: (width: number, height: number) => void;
  renderExportFrame: (
    frame: EvaluatedTimelineFrame,
    syncLipSync: boolean,
    targetCtx: CanvasRenderingContext2D,
    width: number,
    height: number
  ) => void;
  endExport: () => void;
}

export interface GlbLoadRequest {
  id: number;
  buffer: ArrayBuffer;
  fileName: string;
  initialYaw: YawQuarterTurns;
}

export interface AudioLipSyncBridge {
  track: AudioEnvelopeTrack | null;
  isPlaying: boolean;
  mouthIntensity: number;
  getCurrentTime: () => number;
}

export interface PedroViewportProps {
  activeSection: ViewerSection;
  activeView: CameraViewId;
  activePose: PedroPoseId;
  viewRequestNonce: number;
  partVisibility: Record<PedroPartId, boolean>;
  activeExpression: FacialExpressionId;
  manualOverrides: ManualFacialOverrides;
  blinkNonce: number;
  audioPlaying: boolean;
  audioSeekNonce: number;
  audioLipSyncRef: { current: AudioLipSyncBridge };
  activeProp: PropId;
  propRequestNonce: number;
  monitorScreenMode: MonitorScreenMode;
  monitorCustomImageUrl: string | null;
  routerLeds: RouterLedMap;
  carColor: string;
  pickupColor: string;
  packetColor: string;
  trafficMode: TrafficMode;
  simPlaying: boolean;
  simResetNonce: number;
  pedroDisplayMode: PedroDisplayMode;
  glbLoadRequest: GlbLoadRequest | null;
  glbClearNonce: number;
  glbYawQuarterTurns: YawQuarterTurns;
  activeGlbClipIndex: number | null;
  glbAnimPlaying: boolean;
  glbLoadedName: string | null;
  // Scenarios library props (Casa + El Último Tren)
  activeScenario: ScenarioId;
  houseView: HouseViewId;
  houseViewRequestNonce: number;
  houseShowRoof: boolean;
  houseDoors: HouseDoorOpenStates;
  houseNight: boolean;
  pedroHouseVisible: boolean;
  pedroHousePos: HousePoint2D;
  pedroHouseY: number;
  pedroHouseYaw: number;
  houseCompanions: HouseCompanionsMap;
  trainView: TrainViewId;
  trainViewRequestNonce: number;
  pedroTrainVisible: boolean;
  pedroTrainSpot: TrainPedroSpotId;
  pedroTrainPos: { x: number; y: number; z: number };
  pedroTrainYaw: number;
  trainGroups: Record<TrainGroupId, boolean>;
  trainBirds: Record<string, TrainBirdPlacement>;
  // Scene Editor props
  sceneEditMode: boolean;
  placedObjects: ScenePlacedObject[];
  selectedSceneElementId: SceneSelectionId;
  surfacePickMode: boolean;
  focusSelectionNonce: number;
  undoCount: number;
  cameraTargetQueryRef: { current: () => { x: number; y: number; z: number } };
  // ANIMA Characters showcase props
  activeAnimaCharacter: AnimaCharacterId;
  activeAnimaAction: AnimaActionId;
  animaOutline: boolean;
  animaAnimPlaying: boolean;
  animaRecenterNonce: number;
  // Character Creator props
  creatorDraft: CharacterConfig;
  creatorCameraView: CreatorCameraViewId;
  creatorCameraNonce: number;
  creatorAction: AnimaActionId;
  creatorAnimPlaying: boolean;
  creatorOutline: boolean;
  customCharactersRevision: number;
  // Vestidor (Phase 3 Wardrobe) props
  pedroOutfit: OutfitConfig | null;
  vestidorTargetId: 'pedro' | string;
  vestidorCharacterConfig: CharacterConfig | null;
  vestidorCameraView: CreatorCameraViewId;
  vestidorCameraNonce: number;
  vestidorAction: AnimaActionId;
  vestidorAnimPlaying: boolean;
  // Animal Creator (Phase 1 Quadruped Mammals + Birds) props
  animalCreatorMode: AnimalCreatorMode;
  animalDraft: AnimalConfig;
  animalCameraView: AnimalCameraViewId;
  animalCameraNonce: number;
  animalAnimation: AnimalAnimationId;
  animalAnimPlaying: boolean;
  animalOutline: boolean;
  birdDraft: BirdConfig;
  birdCameraView: BirdCameraViewId;
  birdCameraNonce: number;
  birdAnimation: BirdAnimationId;
  birdAnimPlaying: boolean;
  birdOutline: boolean;
  herpState: HerpViewportState;
  aquaticState: AquaticViewportState;
  arthropodState: ArthropodViewportState;
  creatureState: CreatureViewportState;
  anatomyState: AnatomyViewportState;
  onSelectAnatomyOrgan?: (organId: string) => void;
  veterinaryState: VeterinaryViewportState;
  onSelectVeterinaryOrgan?: (organId: string) => void;
  // Video Studio props
  videoStage: VideoStageId;
  videoStageContext?: VideoShotStageContext;
  videoBridgeRef?: { current: VideoViewportBridge | null };
  // Vestidor built-in targets & Historical Civilization Expansion props
  builtInOutfits?: Record<string, OutfitConfig | null>;
  historicalStudioState?: HistoricalCivilizationStudioState;
  bathroomCamera?: BathroomCameraId;
  selectedArchetypeId?: HistoricalCharacterArchetypeId;
  selectedHistoricalActorId?: string;
  activeHistoricalAction?: HistoricalAnimationId;
  historicalActionPlaying?: boolean;
  historicalCameraNonce?: number;
  animaExportBridgeRef?: { current: (() => void) | null };
  // Facial Animation Lab 1.0 props
  facialLabState?: FacialLabViewportState;
  facialLabAudioRef?: { current: Record<string, FacialLabAudioBridgeEntry> };
  onFacialLabPlayheadSync?: (timeSec: number, ended: boolean) => void;
  // Avian Flight Engine 1.0 (Laboratorio de vuelo) props
  flightConfig?: BirdFlightConfig;
  flightBirdConfig?: BirdConfig;
  flightPlaying?: boolean;
  flightSlowMo?: 1 | 0.5 | 0.25;
  flightCameraMode?: FlightCameraMode;
  flightShowTrajectory?: boolean;
  flightShowJoints?: boolean;
  selectedFlightWaypointId?: string | null;
  flightResetNonce?: number;
  flightSeekNonce?: number;
  flightSeekTime?: number;
  flightThreatNonce?: number;
  flightRecenterNonce?: number;
  onFlightTelemetry?: (telemetry: FlightLiveTelemetry) => void;
  // Human Locomotion Engine 2.0 (Laboratorio de locomoción) props
  locomotionConfig?: LocomotionLabConfig;
  locomotionPlaying?: boolean;
  locomotionSlowMo?: 1 | 0.5 | 0.25;
  locomotionTimeNonce?: number;
  locomotionForcedTime?: number | null;
  locomotionRecenterNonce?: number;
  onLocomotionTelemetry?: (telemetry: LocomotionTelemetry) => void;
  onUserOrbit?: () => void;
  onModelMetrics?: (metrics: { height: number; wingspan: number }) => void;
  onGlbLoaded?: (summary: LoadedGlbSummary) => void;
  onGlbError?: (message: string) => void;
  onHouseFloorPlace?: (pos: HousePoint2D, room: HouseRoomId) => void;
  onSelectSceneElement?: (id: SceneSelectionId) => void;
  onCommitElementMove?: (id: 'pedro' | string, pos: { x: number; z: number }) => void;
  onCommitSurfacePlacement?: (
    id: 'pedro' | string,
    pos: { x: number; y: number; z: number }
  ) => void;
}

interface CameraTransition {
  active: boolean;
  targetPos: THREE.Vector3;
  targetLookAt: THREE.Vector3;
  targetZoom: number;
}

interface HouseCameraTransition {
  active: boolean;
  targetPos: THREE.Vector3;
  targetLookAt: THREE.Vector3;
  targetFov: number;
}

type AnyPropHandle =
  | StandalonePropHandle
  | MonitorPropHandle
  | RouterPropHandle
  | AssembledDeskHandle
  | StraightRoadPropHandle
  | BottleneckRoadPropHandle
  | VehiclePropHandle
  | DataPacketPropHandle
  | TrafficTestSceneHandle
  | PacketFlowTestSceneHandle;

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _propDir = new THREE.Vector3();

function getCharacterBodySignature(config: CharacterConfig): string {
  return JSON.stringify({
    body: config.body,
    face: config.face,
    hair: config.hair,
    clothing: config.clothing,
  });
}

function computeVestidorCamera(
  totalHeight: number,
  view: CreatorCameraViewId,
  aspect: number
): {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  minDistance: number;
  maxDistance: number;
} {
  const h = Math.max(0.95, Math.min(2.2, totalHeight));
  const hScale = h / 1.75;
  // On desktop landscape, keep full character (including helmets & boots) cleanly above the expanded bottom dock
  // and below the top header. On narrow mobile portrait, add a gentle horizontal boost so T-pose arms fit cleanly.
  const isPortrait = aspect < 0.85;
  const distBoost = isPortrait ? 1.12 : aspect < 1.1 ? 1.05 : 1.0;

  if (view === 'primer_plano') {
    const d = 1.65 * hScale * distBoost;
    return {
      position: [0.18 * d, h * 0.81, d],
      target: [0, h * 0.77, 0],
      fov: 34,
      minDistance: 0.45,
      maxDistance: 6.0,
    };
  }

  const d = 5.15 * hScale * distBoost;
  const targetY = isPortrait ? h * 0.34 : h * 0.25;
  const camY = isPortrait ? h * 0.46 : h * 0.37;

  if (view === 'lateral') {
    return {
      position: [d, camY, 0.22 * d],
      target: [0, targetY, 0],
      fov: 38,
      minDistance: 0.7,
      maxDistance: 11.0,
    };
  }
  if (view === 'posterior') {
    return {
      position: [-0.32 * d, camY, -d],
      target: [0, targetY, 0],
      fov: 38,
      minDistance: 0.7,
      maxDistance: 11.0,
    };
  }
  return {
    position: [0.3 * d, camY, d],
    target: [0, targetY, 0],
    fov: 38,
    minDistance: 0.7,
    maxDistance: 11.0,
  };
}

function getCharacterHeadHeightMeters(
  characterId: string,
  customCharacters: readonly CharacterConfig[]
): number {
  if (characterId === 'pedro') return 1.58;
  if (characterId === 'elena-adult-f') return 1.48;
  if (characterId === 'daniel') return 1.52;
  if (characterId === 'leo') return 0.99;
  if (characterId === 'rosa') return 1.36;
  const found = customCharacters.find((c) => c.id === characterId);
  if (found) {
    return Math.max(0.85, found.body.heightMeters * 0.87);
  }
  return 1.5;
}

function computeFacialLabCamera(
  headY: number,
  view: FacialLabCameraViewId,
  zoom: number,
  multiActorMode: boolean,
  aspect: number
): {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  minDistance: number;
  maxDistance: number;
} {
  const safeZoom = Math.max(0.6, Math.min(2.0, zoom || 1));
  const safeAspect = Math.max(0.42, aspect || 1.6);
  const isPortrait = safeAspect < 0.85;
  // Keep head nicely framed in upper portion of viewport above bottom dock and below top nav
  const targetY = headY - (multiActorMode ? (isPortrait ? 0.18 : 0.16) : isPortrait ? 0.08 : 0.095);

  if (multiActorMode) {
    const duoAspectBoost = isPortrait ? 1.12 / Math.max(0.45, safeAspect) : safeAspect < 1.15 ? 1.18 : 1.0;
    const baseDist =
      ((view === 'primer_plano' ? 1.78 : view === 'lateral' ? 2.08 : 2.18) * duoAspectBoost) / safeZoom;
    if (view === 'lateral') {
      return {
        position: [baseDist * 0.92, targetY + 0.06, baseDist * 0.36],
        target: [0, targetY, 0],
        fov: 34,
        minDistance: 0.55,
        maxDistance: 7.5,
      };
    }
    if (view === 'tres_cuartos') {
      return {
        position: [baseDist * 0.38, targetY + 0.06, baseDist * 0.94],
        target: [0, targetY, 0],
        fov: 34,
        minDistance: 0.55,
        maxDistance: 7.5,
      };
    }
    return {
      position: [0, targetY + 0.05, baseDist],
      target: [0, targetY, 0],
      fov: 34,
      minDistance: 0.55,
      maxDistance: 7.5,
    };
  }

  const singleAspectBoost = isPortrait ? 1.15 / Math.max(0.55, safeAspect) : safeAspect < 1.15 ? 1.12 : 1.0;
  const baseDist =
    ((view === 'primer_plano' ? 1.08 : view === 'frontal' ? 1.38 : 1.28) * singleAspectBoost) / safeZoom;

  if (view === 'lateral') {
    return {
      position: [baseDist * 0.96, targetY + 0.03, baseDist * 0.24],
      target: [0, targetY, 0],
      fov: 32,
      minDistance: 0.42,
      maxDistance: 5.5,
    };
  }
  if (view === 'tres_cuartos') {
    return {
      position: [baseDist * 0.52, targetY + 0.03, baseDist * 0.85],
      target: [0, targetY, 0],
      fov: 32,
      minDistance: 0.42,
      maxDistance: 5.5,
    };
  }
  return {
    position: [0, targetY + 0.03, baseDist],
    target: [0, targetY, 0],
    fov: 32,
    minDistance: 0.42,
    maxDistance: 5.5,
  };
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function PedroViewportInner({
  activeSection,
  activeView,
  activePose,
  viewRequestNonce,
  partVisibility,
  activeExpression,
  manualOverrides,
  blinkNonce,
  audioPlaying,
  audioSeekNonce,
  audioLipSyncRef,
  activeProp,
  propRequestNonce,
  monitorScreenMode,
  monitorCustomImageUrl,
  routerLeds,
  carColor,
  pickupColor,
  packetColor,
  trafficMode,
  simPlaying,
  simResetNonce,
  pedroDisplayMode,
  glbLoadRequest,
  glbClearNonce,
  glbYawQuarterTurns,
  activeGlbClipIndex,
  glbAnimPlaying,
  glbLoadedName,
  activeScenario,
  houseView,
  houseViewRequestNonce,
  houseShowRoof,
  houseDoors,
  houseNight,
  pedroHouseVisible,
  pedroHousePos,
  pedroHouseY,
  pedroHouseYaw,
  houseCompanions,
  trainView,
  trainViewRequestNonce,
  pedroTrainVisible,
  pedroTrainSpot,
  pedroTrainPos,
  pedroTrainYaw,
  trainGroups,
  trainBirds,
  sceneEditMode,
  placedObjects,
  selectedSceneElementId,
  surfacePickMode,
  focusSelectionNonce,
  undoCount,
  cameraTargetQueryRef,
  activeAnimaCharacter,
  activeAnimaAction,
  animaOutline,
  animaAnimPlaying,
  animaRecenterNonce,
  creatorDraft,
  creatorCameraView,
  creatorCameraNonce,
  creatorAction,
  creatorAnimPlaying,
  creatorOutline,
  customCharactersRevision,
  pedroOutfit,
  vestidorTargetId,
  vestidorCharacterConfig,
  vestidorCameraView,
  vestidorCameraNonce,
  vestidorAction,
  vestidorAnimPlaying,
  animalCreatorMode,
  animalDraft,
  animalCameraView,
  animalCameraNonce,
  animalAnimation,
  animalAnimPlaying,
  animalOutline,
  birdDraft,
  birdCameraView,
  birdCameraNonce,
  birdAnimation,
  birdAnimPlaying,
  birdOutline,
  herpState,
  aquaticState,
  arthropodState,
  creatureState,
  anatomyState,
  onSelectAnatomyOrgan,
  veterinaryState,
  onSelectVeterinaryOrgan,
  videoStage,
  videoStageContext,
  videoBridgeRef,
  builtInOutfits,
  historicalStudioState,
  bathroomCamera = 'general',
  selectedArchetypeId = 'legionario_romano',
  selectedHistoricalActorId = 'daniel',
  activeHistoricalAction = 'marchar_escudo',
  historicalActionPlaying = true,
  historicalCameraNonce = 0,
  animaExportBridgeRef,
  facialLabState,
  facialLabAudioRef,
  onFacialLabPlayheadSync,
  flightConfig,
  flightBirdConfig,
  flightPlaying = true,
  flightSlowMo = 1,
  flightCameraMode = 'follow',
  flightShowTrajectory = true,
  flightShowJoints = false,
  selectedFlightWaypointId = null,
  flightResetNonce = 0,
  flightSeekNonce = 0,
  flightSeekTime = 0,
  flightThreatNonce = 0,
  flightRecenterNonce = 0,
  onFlightTelemetry,
  locomotionConfig,
  locomotionPlaying = true,
  locomotionSlowMo = 1,
  locomotionTimeNonce = 0,
  locomotionForcedTime = null,
  locomotionRecenterNonce = 0,
  onLocomotionTelemetry,
  onUserOrbit,
  onModelMetrics,
  onGlbLoaded,
  onGlbError,
  onHouseFloorPlace,
  onSelectSceneElement,
  onCommitElementMove,
  onCommitSurfacePlacement,
}: PedroViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const viewportRootRef = useRef<HTMLDivElement | null>(null);
  const anatomyLabelsRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);

  const onUserOrbitRef = useRef(onUserOrbit);
  const onModelMetricsRef = useRef(onModelMetrics);
  const onGlbLoadedRef = useRef(onGlbLoaded);
  const onGlbErrorRef = useRef(onGlbError);
  const onHouseFloorPlaceRef = useRef(onHouseFloorPlace);
  const onSelectSceneElementRef = useRef(onSelectSceneElement);
  const onCommitElementMoveRef = useRef(onCommitElementMove);
  const onCommitSurfacePlacementRef = useRef(onCommitSurfacePlacement);
  const onFacialLabPlayheadSyncRef = useRef(onFacialLabPlayheadSync);
  const onFlightTelemetryRef = useRef(onFlightTelemetry);
  const onLocomotionTelemetryRef = useRef(onLocomotionTelemetry);
  const onSelectAnatomyOrganRef = useRef(onSelectAnatomyOrgan);
  const onSelectVeterinaryOrganRef = useRef(onSelectVeterinaryOrgan);
  onUserOrbitRef.current = onUserOrbit;
  onModelMetricsRef.current = onModelMetrics;
  onGlbLoadedRef.current = onGlbLoaded;
  onGlbErrorRef.current = onGlbError;
  onHouseFloorPlaceRef.current = onHouseFloorPlace;
  onSelectSceneElementRef.current = onSelectSceneElement;
  onCommitElementMoveRef.current = onCommitElementMove;
  onCommitSurfacePlacementRef.current = onCommitSurfacePlacement;
  onFacialLabPlayheadSyncRef.current = onFacialLabPlayheadSync;
  onFlightTelemetryRef.current = onFlightTelemetry;
  onLocomotionTelemetryRef.current = onLocomotionTelemetry;
  onSelectAnatomyOrganRef.current = onSelectAnatomyOrgan;
  onSelectVeterinaryOrganRef.current = onSelectVeterinaryOrgan;

  const sceneApiRef = useRef<{
    applySectionAndProp: (
      section: ViewerSection,
      propId: PropId,
      viewId: CameraViewId,
      instant?: boolean
    ) => void;
    applyScenario: (scenario: ScenarioId, instant?: boolean) => void;
    applyPreset: (viewId: CameraViewId, instant?: boolean) => void;
    frameProp: (propId: PropId, instant?: boolean) => void;
    applyHouseView: (viewId: HouseViewId, instant?: boolean) => void;
    updateHouseOptions: (
      viewId: HouseViewId,
      showRoof: boolean,
      doors: HouseDoorOpenStates,
      isNight: boolean
    ) => void;
    updatePedroHousePlacement: (
      visible: boolean,
      pos: HousePoint2D,
      y: number,
      yaw: number
    ) => void;
    updateHouseCompanions: (companions: HouseCompanionsMap) => void;
    applyTrainView: (viewId: TrainViewId, instant?: boolean) => void;
    updateTrainGroups: (groups: Record<TrainGroupId, boolean>) => void;
    updatePedroTrainPlacement: (
      visible: boolean,
      spotId: TrainPedroSpotId,
      pos: { x: number; y: number; z: number },
      yaw: number
    ) => void;
    updateSceneEditorState: (
      editMode: boolean,
      objects: ScenePlacedObject[],
      selectedId: SceneSelectionId,
      surfacePick: boolean
    ) => void;
    focusSelectedElement: () => void;
    updateAnimaCharacter: (
      id: AnimaCharacterId,
      action: AnimaActionId,
      outline: boolean,
      playing: boolean,
      recenter?: boolean
    ) => void;
    updateCreatorPreview: (
      config: CharacterConfig,
      action: AnimaActionId,
      outline: boolean,
      playing: boolean
    ) => void;
    applyCreatorCamera: (view: CreatorCameraViewId, instant?: boolean) => void;
    invalidateCustomCharacters: () => void;
    applyPedroOutfit: (outfit: OutfitConfig | null) => void;
    updateVestidorPreview: (
      targetId: 'pedro' | string,
      charConfig: CharacterConfig | null,
      action: AnimaActionId,
      playing: boolean
    ) => void;
    applyVestidorCamera: (view: CreatorCameraViewId, instant?: boolean) => void;
    updateAnimalPreview: (
      config: AnimalConfig,
      animation: AnimalAnimationId,
      outline: boolean,
      playing: boolean
    ) => void;
    applyAnimalCamera: (view: AnimalCameraViewId, instant?: boolean) => void;
    updateBirdPreview: (
      mode: AnimalCreatorMode,
      config: BirdConfig,
      animation: BirdAnimationId,
      outline: boolean,
      playing: boolean
    ) => void;
    applyBirdCamera: (view: BirdCameraViewId, instant?: boolean) => void;
    updateHerpPreview: (mode: AnimalCreatorMode, state: HerpViewportState) => void;
    applyHerpCamera: (view: HerpCameraViewId, instant?: boolean) => void;
    updateAquaticPreview: (mode: AnimalCreatorMode, state: AquaticViewportState) => void;
    applyAquaticCamera: (mode: AquaticCameraMode, instant?: boolean) => void;
    updateArthropodPreview: (mode: AnimalCreatorMode, state: ArthropodViewportState) => void;
    applyArthropodCamera: (instant?: boolean) => void;
    updateCreaturePreview: (state: CreatureViewportState) => void;
    applyCreatureCamera: (preset: CreatureCameraPresetId, instant?: boolean) => void;
    updateAnatomyPreview: (state: AnatomyViewportState) => void;
    updateVeterinaryPreview: (state: VeterinaryViewportState) => void;
    applyAnatomyCamera: (instant?: boolean) => void;
    updateTrainBirds: (birds: Record<string, TrainBirdPlacement>) => void;
    updateFacialLabState: (state: FacialLabViewportState) => void;
    applyFacialLabCamera: (view: FacialLabCameraViewId, zoom: number, instant?: boolean) => void;
    updateFlightState: (
      cfg: BirdFlightConfig,
      birdCfg: BirdConfig,
      playing: boolean,
      slowMo: 1 | 0.5 | 0.25,
      camMode: FlightCameraMode,
      showTraj: boolean,
      showJoints: boolean,
      selectedWpId: string | null
    ) => void;
    resetFlight: () => void;
    seekFlight: (timeSec: number) => void;
    triggerFlightThreat: () => void;
    recenterFlightCamera: () => void;
    updateLocomotionState: (
      cfg: LocomotionLabConfig,
      playing: boolean,
      slowMo: 1 | 0.5 | 0.25
    ) => void;
    seekLocomotionTime: (timeSec: number) => void;
    recenterLocomotionCamera: () => void;
    applyVideoStage: (stage: VideoStageId, stageContext?: VideoShotStageContext) => void;
    setPose: (poseId: PedroPoseId) => void;
    updateFacialInputs: (
      expressionId: FacialExpressionId,
      overrides: ManualFacialOverrides
    ) => void;
    triggerManualBlink: () => void;
    notifyAudioChanged: () => void;
    updateVisibility: (vis: Record<PedroPartId, boolean>) => void;
    loadGlb: (req: GlbLoadRequest) => void;
    clearGlb: () => void;
    setDisplayMode: (mode: PedroDisplayMode) => void;
    setGlbYaw: (turns: YawQuarterTurns) => void;
    setGlbAnimation: (clipIndex: number | null, playing: boolean) => void;
    updateMonitor: (mode: MonitorScreenMode, customUrl: string | null) => void;
    updateRouterLeds: (leds: RouterLedMap) => void;
    updateEditableColors: (carHex: string, pickupHex: string, packetHex: string) => void;
    updateTrafficMode: (mode: TrafficMode) => void;
    updateSimPlaying: (playing: boolean) => void;
    resetActiveSim: () => void;
    updateHistoricalState: (
      studioState: HistoricalCivilizationStudioState,
      bathroomCam: BathroomCameraId,
      archetypeId: HistoricalCharacterArchetypeId,
      actorId: string,
      actionId: HistoricalAnimationId,
      actionPlaying: boolean,
      outfitsMap: Record<string, OutfitConfig | null>
    ) => void;
    applyHistoricalCamera: (instant?: boolean) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const isMobileGpu = !isSoftwareGl && detectMobileGpuDevice();
    const renderProfile = buildRenderDeviceProfile(
      isSoftwareGl,
      isMobileGpu,
      window.devicePixelRatio || 1
    );
    const adaptiveDpr = new AdaptiveDprController(renderProfile);
    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError('No fue posible inicializar WebGL en este navegador.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setPixelRatio(adaptiveDpr.getPixelRatio());
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = renderProfile.useSoftShadows
      ? THREE.PCFSoftShadowMap
      : THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.setClearColor(0xffffff, 1);

    const markShadowDirty = () => {
      if (renderer.shadowMap.enabled) {
        renderer.shadowMap.needsUpdate = true;
      }
    };

    let lastWidth = Math.max(1, container.clientWidth);
    let lastHeight = Math.max(1, container.clientHeight);
    renderer.setSize(lastWidth, lastHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    let cachedCanvasRect = renderer.domElement.getBoundingClientRect();

    // Scene & Pure White Studio Backdrop
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xffffff);

    // Studio IBL environment (RoomEnvironment) shared across Pedro & Prop Library
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.45;
    pmremGenerator.dispose();

    // Soft Balanced 3-Point Studio Lighting (Pedro, Cara y voz, Objetos)
    const studioLights = new THREE.Group();
    studioLights.name = 'Studio_Lights';
    const hemiLight = new THREE.HemisphereLight(0xf6f8fc, 0xe8e4dc, 0.92);
    hemiLight.position.set(0, 6, 0);
    studioLights.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.28);
    keyLight.position.set(2.2, 3.8, 3.2);
    keyLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      keyLight.shadow.mapSize.set(renderProfile.shadowMapSize, renderProfile.shadowMapSize);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 10;
      keyLight.shadow.camera.left = -1.8;
      keyLight.shadow.camera.right = 1.8;
      keyLight.shadow.camera.top = 2.2;
      keyLight.shadow.camera.bottom = -0.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      keyLight.shadow.radius = renderProfile.useSoftShadows ? 4 : 2;
    }
    studioLights.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xeef4ff, 0.62);
    fillLight.position.set(-2.8, 2.2, 1.8);
    studioLights.add(fillLight);

    const backLight = new THREE.DirectionalLight(0xf8faff, 0.85);
    backLight.position.set(-0.6, 2.6, -3.4);
    studioLights.add(backLight);
    scene.add(studioLights);

    // ANIMA Connected House Lighting (Day / Night)
    const houseLights = new THREE.Group();
    houseLights.name = 'House_Lights';
    houseLights.visible = activeSection === 'casa' && activeScenario === 'casa';
    const houseHemiLight = new THREE.HemisphereLight('#fff9ea', '#91735d', 1.45);
    houseLights.add(houseHemiLight);
    const houseDirLight = new THREE.DirectionalLight('#fff1d6', 2.05);
    houseDirLight.position.set(4, 9, 6);
    houseLights.add(houseDirLight);
    // Dedicated 3-point rim/backlight for historical cinema separation (0 intensity in regular house mode)
    const cinemaRimLight = new THREE.DirectionalLight('#c4dcff', 0);
    cinemaRimLight.position.set(-10, 8, -10);
    houseLights.add(cinemaRimLight);
    scene.add(houseLights);

    // El Último Tren Lighting (harmonizes 1.75 m Pedro's PBR materials with ANIMA Sierra sunlight & warm cabin lamps)
    const trainLights = new THREE.Group();
    trainLights.name = 'UltimoTren_Lights';
    trainLights.visible = activeSection === 'casa' && activeScenario === 'ultimo_tren';
    const trainHemiLight = new THREE.HemisphereLight('#cfe1ee', '#665341', 0.95);
    trainLights.add(trainHemiLight);
    const trainSunLight = new THREE.DirectionalLight('#ffe4b8', 1.9);
    trainSunLight.position.set(
      TRAIN_SUN_DIR[0] * 24,
      TRAIN_SUN_DIR[1] * 24,
      TRAIN_SUN_DIR[2] * 24
    );
    trainLights.add(trainSunLight);
    const trainFillLight = new THREE.DirectionalLight('#9ec0d9', 0.55);
    trainFillLight.position.set(-10, 8, -14);
    trainLights.add(trainFillLight);
    const trainInteriorLamp = new THREE.PointLight('#ffcf86', 2.4, 9.5, 1.5);
    trainInteriorLamp.position.set(
      TRAIN_INTERIOR_LAMPS.cab[0] * TRAIN_SCENE_SCALE,
      TRAIN_INTERIOR_LAMPS.cab[1] * TRAIN_SCENE_SCALE,
      TRAIN_INTERIOR_LAMPS.cab[2] * TRAIN_SCENE_SCALE
    );
    trainLights.add(trainInteriorLamp);
    scene.add(trainLights);

    // ANIMA Characters Showcase & Creator Lighting & Floor (matching reference Toon stage)
    const animaLights = new THREE.Group();
    animaLights.name = 'Anima_Characters_Lights';
    animaLights.visible =
      activeSection === 'personajes' ||
      activeSection === 'creador' ||
      activeSection === 'animales';
    animaLights.add(new THREE.AmbientLight('#ffffff', 1.72));
    const animaKeyLight = new THREE.DirectionalLight('#ffffff', 2.12);
    animaKeyLight.position.set(3, 5, 4);
    animaLights.add(animaKeyLight);
    const animaRimLight = new THREE.DirectionalLight('#d8e6ff', 0.84);
    animaRimLight.position.set(-4, 2, -2);
    animaLights.add(animaRimLight);
    scene.add(animaLights);

    // Aquatic Life Engine 1.0 Underwater Lighting Group (isolated from studio/house/train/anima lights)
    const aquaticLights = new THREE.Group();
    aquaticLights.name = 'Aquatic_Underwater_Lights';
    aquaticLights.visible = activeSection === 'animales' && animalCreatorMode === 'aquatic';
    const aquaticAmbientLight = new THREE.AmbientLight('#aeeeff', 0.92);
    const aquaticHemiLight = new THREE.HemisphereLight('#c9f8ff', '#358199', 1.25);
    const aquaticKeyLight = new THREE.DirectionalLight('#fff7de', 1.52);
    aquaticKeyLight.position.set(2.5, 6.2, 3.8);
    const aquaticRimLight = new THREE.DirectionalLight('#7be2ff', 0.68);
    aquaticRimLight.position.set(-4.2, 2.2, -3.5);
    aquaticLights.add(aquaticAmbientLight, aquaticHemiLight, aquaticKeyLight, aquaticRimLight);
    scene.add(aquaticLights);

    // Creature Engine 1.0 Lighting Group (isolated from all other modes)
    const creatureLights = new THREE.Group();
    creatureLights.name = 'Creature_Engine_Lights';
    creatureLights.visible = activeSection === 'criaturas';
    const creatureAmbientLight = new THREE.AmbientLight('#cbd5e1', 0.85);
    const creatureHemiLight = new THREE.HemisphereLight('#94a3b8', '#1e293b', 0.95);
    const creatureKeyLight = new THREE.DirectionalLight('#e2e8f0', 1.65);
    creatureKeyLight.position.set(3.2, 5.4, 4.2);
    const creatureRimLight = new THREE.DirectionalLight('#7dd3fc', 0.88);
    creatureRimLight.position.set(-3.8, 3.0, -3.4);
    creatureLights.add(creatureAmbientLight, creatureHemiLight, creatureKeyLight, creatureRimLight);
    scene.add(creatureLights);

    // Human Anatomy Laboratory Lighting Group (isolated from all other sections)
    const anatomyLights = new THREE.Group();
    anatomyLights.name = 'Human_Anatomy_Lab_Lights';
    anatomyLights.visible = activeSection === 'anatomia';
    const anatomyAmbientLight = new THREE.AmbientLight('#e2e8f0', 0.9);
    const anatomyHemiLight = new THREE.HemisphereLight('#f8fafc', '#94a3b8', 1.15);
    const anatomyKeyLight = new THREE.DirectionalLight('#ffffff', 1.55);
    anatomyKeyLight.position.set(2.8, 4.6, 4.4);
    const anatomyFillLight = new THREE.DirectionalLight('#bae6fd', 0.72);
    anatomyFillLight.position.set(-3.4, 2.4, 2.2);
    const anatomyRimLight = new THREE.DirectionalLight('#99f6e4', 0.55);
    anatomyRimLight.position.set(-1.5, 3.2, -3.8);
    anatomyLights.add(
      anatomyAmbientLight,
      anatomyHemiLight,
      anatomyKeyLight,
      anatomyFillLight,
      anatomyRimLight
    );
    scene.add(anatomyLights);

    const animaFloorGeo = new THREE.PlaneGeometry(80, 80);
    animaFloorGeo.rotateX(-Math.PI / 2);
    const animaFloorMat = new THREE.MeshBasicMaterial({ color: '#e9e2d8', toneMapped: false });
    const animaFloorMesh = new THREE.Mesh(animaFloorGeo, animaFloorMat);
    animaFloorMesh.position.y = -0.015;
    animaFloorMesh.visible =
      activeSection === 'personajes' ||
      activeSection === 'creador' ||
      activeSection === 'animales';
    scene.add(animaFloorMesh);

    const animaStage = new THREE.Group();
    animaStage.name = 'Anima_Characters_Stage';
    animaStage.visible = activeSection === 'personajes';
    scene.add(animaStage);

    const creatorStage = new THREE.Group();
    creatorStage.name = 'Character_Creator_Stage';
    creatorStage.visible = activeSection === 'creador';
    scene.add(creatorStage);

    const animalStage = new THREE.Group();
    animalStage.name = 'Animal_Creator_Stage';
    animalStage.visible = activeSection === 'animales';
    scene.add(animalStage);

    const vestidorStage = new THREE.Group();
    vestidorStage.name = 'Vestidor_Stage';
    vestidorStage.visible = activeSection === 'vestidor' && vestidorTargetId !== 'pedro';
    scene.add(vestidorStage);

    const facialLabStage = new THREE.Group();
    facialLabStage.name = 'Facial_Lab_Stage';
    facialLabStage.visible = activeSection === 'laboratorio';
    scene.add(facialLabStage);

    const houseCompanionsStage = new THREE.Group();
    houseCompanionsStage.name = 'House_Companions_Stage';
    houseCompanionsStage.visible = activeSection === 'casa';
    scene.add(houseCompanionsStage);

    const trainBirdsStage = new THREE.Group();
    trainBirdsStage.name = 'Train_Birds_Stage';
    trainBirdsStage.visible = activeSection === 'casa' && activeScenario === 'ultimo_tren';
    scene.add(trainBirdsStage);

    const flightLabStage: FlightLabStageHandle = createFlightLabStage();
    flightLabStage.group.visible = activeSection === 'vuelo';
    scene.add(flightLabStage.group);

    // Human Locomotion Engine 2.0 Stage (lazy-populated on first visit to 'locomocion')
    const locomotionStage = new THREE.Group();
    locomotionStage.name = 'Human_Locomotion_Lab_Stage';
    locomotionStage.visible = activeSection === 'locomocion';
    scene.add(locomotionStage);

    // Historical Civilization Expansion Vol. 01 Stage (Rome, Constantinople & Modern Bathroom)
    const historicalStage = new THREE.Group();
    historicalStage.name = 'Historical_Civilization_Stage';
    historicalStage.visible = activeSection === 'historia';
    scene.add(historicalStage);

    const creatureStage = new THREE.Group();
    creatureStage.name = 'Creature_Creator_Stage';
    creatureStage.visible = activeSection === 'criaturas';
    scene.add(creatureStage);
    const creatureEnvStage: CreatureEnvironmentStageHandle = createCreatureEnvironmentStage();
    creatureStage.add(creatureEnvStage.group);
    let creatureRigHandle: CreatureRigHandle | null = null;
    let creatureStructureSig = '';
    let creatureCompanionHandle: AnimaCharacterHandle | null = null;
    let creatureCompanionId: 'elena-adult-f' | 'daniel' | null = null;
    let currentCreatureState: CreatureViewportState = creatureState;
    let creatureTimeSec = isSoftwareGl ? 1.45 : 0;
    const _creatureHeadVec = new THREE.Vector3();

    // Human Anatomy Laboratory Stage (lazy-built on first visit to 'anatomia')
    const anatomyStage = new THREE.Group();
    anatomyStage.name = 'Human_Anatomy_Lab_Stage';
    anatomyStage.visible = activeSection === 'anatomia';
    const anatomyPedestalGeo = new THREE.CylinderGeometry(0.62, 0.68, 0.03, 32);
    const anatomyPedestalMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.72,
      metalness: 0.08,
    });
    const anatomyPedestal = new THREE.Mesh(anatomyPedestalGeo, anatomyPedestalMat);
    anatomyPedestal.position.y = -0.015;
    anatomyPedestal.receiveShadow = true;
    anatomyStage.add(anatomyPedestal);
    scene.add(anatomyStage);

    let anatomyRigHandle: AnatomyRigHandle | null = null;
    let anatomyQualitySig: AnatomyViewportState['config']['quality'] | '' = '';
    let currentAnatomyState: AnatomyViewportState = anatomyState;
    let anatomyTimeSec = isSoftwareGl ? 1.35 : 0;

    let vetRigHandle: VeterinaryRigHandle | null = null;
    let vetRigSig = '';
    let comparativeStageHandle: ComparativeAnatomyStageHandle | null = null;
    let compQualitySig: VeterinaryViewportState['comparativeConfig']['quality'] | '' = '';
    let currentVetState: VeterinaryViewportState = veterinaryState;
    let vetTimeSec = isSoftwareGl ? 1.35 : 0;

    const _anatomyAnchorVec = new THREE.Vector3();
    let anatomyLabelLastUpdateMs = 0;

    const resolveEffectiveAnatomyTab = (): AnatomyWorkspaceTab => {
      if (currentSection === 'video') {
        if (currentVideoStage === 'anatomia_veterinaria') return 'veterinaria';
        if (currentVideoStage === 'anatomia_comparada') return 'comparada';
        return 'humana';
      }
      return currentVetState.workspaceTab;
    };

    const resolveEffectiveAnatomyConfig = (): AnatomyConfig => {
      const base = currentAnatomyState.config;
      if (currentSection !== 'video') return base;
      const demoId = activeVideoStageContext?.anatomyDemoId;
      if (!demoId || demoId === 'actual') return base;
      const demo = ANATOMY_DEMOS.find((d) => d.id === demoId);
      if (!demo) return base;
      return clampAnatomyConfig(demo.apply(base));
    };

    const resolveEffectiveVetConfig = (): VeterinaryAnatomyConfig => {
      const base = currentVetState.config;
      if (currentSection !== 'video') return base;
      const demoId = activeVideoStageContext?.vetDemoId;
      if (!demoId || demoId === 'actual') return base;
      const demo = VETERINARY_DEMOS.find((d) => d.id === demoId);
      if (!demo?.applyVet) return base;
      return clampVeterinaryAnatomyConfig(demo.applyVet(base));
    };

    const resolveEffectiveComparativeConfig = (): ComparativeAnatomyConfig => {
      const base = currentVetState.comparativeConfig;
      if (currentSection !== 'video') return base;
      const presetId = activeVideoStageContext?.comparativePresetId;
      const scaleOverride = activeVideoStageContext?.comparativeScaleMode;
      let next: ComparativeAnatomyConfig = base;
      if (presetId && presetId !== 'actual') {
        if (presetId === 'humano_gato') {
          next = { ...base, leftSpecies: 'humano', rightSpecies: 'gato', focus: 'esqueletos' };
        } else if (presetId === 'perro_gallina_resp') {
          next = { ...base, leftSpecies: 'perro', rightSpecies: 'gallina', focus: 'respiratorio' };
        } else if (presetId === 'vaca_caballo_dig') {
          next = { ...base, leftSpecies: 'vaca', rightSpecies: 'caballo', focus: 'digestivo' };
        } else if (presetId === 'humano_caballo_ext') {
          next = { ...base, leftSpecies: 'humano', rightSpecies: 'caballo', focus: 'extremidades' };
        }
      }
      if (scaleOverride) {
        next = { ...next, scaleMode: scaleOverride };
      }
      return clampComparativeAnatomyConfig(next);
    };

    const ensureAnatomyRig = (state: AnatomyViewportState) => {
      const cfg = resolveEffectiveAnatomyConfig();
      if (!anatomyRigHandle || anatomyQualitySig !== cfg.quality) {
        if (anatomyRigHandle) {
          anatomyStage.remove(anatomyRigHandle.root);
          anatomyRigHandle.dispose();
        }
        anatomyRigHandle = buildHumanAnatomyRig(cfg.quality);
        anatomyQualitySig = cfg.quality;
        anatomyStage.add(anatomyRigHandle.root);
      }
      return anatomyRigHandle;
    };

    const ensureVetRig = (_state: VeterinaryViewportState) => {
      const cfg = resolveEffectiveVetConfig();
      const nextSig = `${cfg.species}|${cfg.quality}`;
      if (!vetRigHandle || vetRigSig !== nextSig) {
        if (vetRigHandle) {
          anatomyStage.remove(vetRigHandle.root);
          vetRigHandle.dispose();
        }
        vetRigHandle = buildVeterinaryAnatomyRig(cfg.species, cfg.quality, true);
        vetRigSig = nextSig;
        anatomyStage.add(vetRigHandle.root);
      }
      return vetRigHandle;
    };

    const ensureComparativeStage = (_state: VeterinaryViewportState) => {
      const compCfg = resolveEffectiveComparativeConfig();
      if (!comparativeStageHandle || compQualitySig !== compCfg.quality) {
        if (comparativeStageHandle) {
          anatomyStage.remove(comparativeStageHandle.root);
          comparativeStageHandle.dispose();
        }
        comparativeStageHandle = buildComparativeAnatomyStage(compCfg);
        compQualitySig = compCfg.quality;
        anatomyStage.add(comparativeStageHandle.root);
      }
      return comparativeStageHandle;
    };

    const collectProjectedAnatomyLabels = (
      cam: THREE.Camera,
      forceShow = false
    ): ProjectedVideoLabel[] => {
      const tab = resolveEffectiveAnatomyTab();
      const labels: ProjectedVideoLabel[] = [];

      if (tab === 'comparada') {
        const compCfg = resolveEffectiveComparativeConfig();
        if (!comparativeStageHandle || (!forceShow && !compCfg.showLabels)) {
          return labels;
        }
        comparativeStageHandle.root.updateMatrixWorld(true);
        const anchors = comparativeStageHandle.getSpecimenAnchors();
        for (const item of [anchors.left, anchors.right]) {
          const proj = projectWorldPointToPercent(item.worldPos, cam);
          if (!proj.visible) continue;
          const label = `${getComparativeSpeciesName(item.species)} · ${getComparativeSpeciesHeight(item.species).toFixed(2)} m`;
          const clampedTop = Math.max(16, Math.min(62, proj.yPercent));
          labels.push({
            text: label,
            xNorm: proj.xPercent / 100,
            yNorm: clampedTop / 100,
            isSelected: false,
          });
        }
        return labels;
      }

      if (tab === 'veterinaria') {
        const cfg = resolveEffectiveVetConfig();
        if (
          !vetRigHandle ||
          (!forceShow && !cfg.showLabels) ||
          cfg.viewMode === 'camara_macro'
        ) {
          return labels;
        }
        const speciesCatalog = getVeterinaryOrgansForSpecies(cfg.species);
        const candidateIds = new Set<string>();
        if (cfg.selectedOrganId) candidateIds.add(cfg.selectedOrganId);
        for (const entry of speciesCatalog) {
          if (
            entry.defaultLabel &&
            (cfg.activeSystem === 'todos' || entry.system === cfg.activeSystem)
          ) {
            candidateIds.add(entry.id);
          }
          if (candidateIds.size >= 7) break;
        }
        vetRigHandle.root.updateMatrixWorld(true);
        for (const id of candidateIds) {
          if (!vetRigHandle.getOrganWorldAnchor(id, _anatomyAnchorVec)) continue;
          const proj = projectWorldPointToPercent(_anatomyAnchorVec, cam);
          if (!proj.visible) continue;
          const entry = speciesCatalog.find((e) => e.id === id);
          if (!entry) continue;
          labels.push({
            text: entry.name,
            xNorm: proj.xPercent / 100,
            yNorm: proj.yPercent / 100,
            accentHex: '#b45309',
            isSelected: id === cfg.selectedOrganId,
          });
        }
        return labels;
      }

      // Human Anatomy labels
      const cfg = resolveEffectiveAnatomyConfig();
      if (
        !anatomyRigHandle ||
        (!forceShow && !cfg.showLabels) ||
        cfg.viewMode === 'vista_ampliada'
      ) {
        return labels;
      }
      const candidateIds = new Set<string>();
      if (cfg.selectedOrganId) candidateIds.add(cfg.selectedOrganId);
      for (const entry of ANATOMY_CATALOG) {
        if (
          entry.primaryLabel &&
          (cfg.activeSystem === 'todos' || entry.system === cfg.activeSystem)
        ) {
          candidateIds.add(entry.id);
        }
        if (candidateIds.size >= 7) break;
      }
      anatomyRigHandle.root.updateMatrixWorld(true);
      for (const id of candidateIds) {
        if (!anatomyRigHandle.getOrganWorldAnchor(id, _anatomyAnchorVec)) continue;
        const proj = projectWorldPointToPercent(_anatomyAnchorVec, cam);
        if (!proj.visible) continue;
        const entry = ANATOMY_CATALOG.find((e) => e.id === id);
        if (!entry) continue;
        labels.push({
          text: entry.name,
          xNorm: proj.xPercent / 100,
          yNorm: proj.yPercent / 100,
          accentHex: '#0f766e',
          isSelected: id === cfg.selectedOrganId,
        });
      }
      return labels;
    };

    const syncAnatomyLabelsOverlay = (nowMs = performance.now(), force = false) => {
      const containerEl = anatomyLabelsRef.current;
      if (!containerEl) return;
      const showInAnatomy = currentSection === 'anatomia';
      const showInVideo =
        currentSection === 'video' &&
        isAnatomyVideoStage(currentVideoStage) &&
        activeVideoShowAnatomyLabels &&
        !isVideoExporting;
      if (!showInAnatomy && !showInVideo) {
        if (containerEl.childElementCount > 0) containerEl.innerHTML = '';
        return;
      }
      if (!force && nowMs - anatomyLabelLastUpdateMs < 90) return;
      anatomyLabelLastUpdateMs = nowMs;

      const rawLabels = collectProjectedAnatomyLabels(houseCamera, showInVideo);
      if (rawLabels.length === 0) {
        if (containerEl.childElementCount > 0) containerEl.innerHTML = '';
        return;
      }

      const tab = resolveEffectiveAnatomyTab();
      const placed: { x: number; y: number; name: string; isSel: boolean; accent: string }[] = [];
      for (const item of rawLabels) {
        let x = item.xNorm * 100;
        let y = item.yNorm * 100;
        if (tab !== 'comparada') {
          for (const prev of placed) {
            if (Math.abs(prev.x - x) < 9.5 && Math.abs(prev.y - y) < 4.3) {
              x += x >= 50 ? 7.8 : -7.8;
              y += 4.0;
            }
          }
        }
        placed.push({
          x,
          y,
          name: item.text,
          isSel: Boolean(item.isSelected),
          accent: item.accentHex ?? '#0f766e',
        });
      }
      const fragments = placed.map(
        (p) =>
          `<div style="position:absolute;left:${p.x.toFixed(1)}%;top:${p.y.toFixed(
            1
          )}%;transform:translate(-50%,-50%);pointer-events:none;white-space:nowrap;padding:${
            tab === 'comparada' ? '3px 8px' : '2px 6px'
          };border-radius:6px;font-size:${
            tab === 'comparada' ? '11px' : '10px'
          };font-weight:700;line-height:1.2;border:1px solid ${
            p.isSel ? p.accent : 'rgba(15,23,42,0.18)'
          };background:${p.isSel ? p.accent : 'rgba(255,255,255,0.93)'};color:${
            p.isSel ? '#ffffff' : '#0f172a'
          };box-shadow:0 2px 6px rgba(15,23,42,0.12);">${p.name}</div>`
      );
      containerEl.innerHTML = fragments.join('');
    };

    const applyAnatomyCamera = (instant = false) => {
      const tab = resolveEffectiveAnatomyTab();
      let pose;
      if (tab === 'comparada') {
        pose = computeComparativeCamera(resolveEffectiveComparativeConfig());
      } else if (tab === 'veterinaria') {
        const effCfg = resolveEffectiveVetConfig();
        const seq = currentSection === 'video' ? null : currentVetState.activeSequence;
        const seqFrame = seq
          ? evaluateVeterinarySequenceAt(
              seq,
              currentVetState.sequenceScrubTimeSec ?? vetTimeSec
            )
          : null;
        pose = computeVeterinaryCamera(effCfg, seqFrame);
      } else {
        const effCfg = resolveEffectiveAnatomyConfig();
        const seq = currentSection === 'video' ? null : currentAnatomyState.activeSequence;
        const seqFrame = seq
          ? evaluateAnatomySequenceAt(
              seq,
              currentAnatomyState.sequenceScrubTimeSec ?? anatomyTimeSec
            )
          : null;
        pose = computeAnatomyCamera(
          effCfg,
          currentAnatomyState.character,
          seqFrame
        );
      }
      houseControls.minDistance = 0.35;
      houseControls.maxDistance = 11.5;
      houseControls.minPolarAngle = 0.08;
      houseControls.maxPolarAngle = Math.PI * 0.92;
      houseTransition.targetPos.set(pose.position[0], pose.position[1], pose.position[2]);
      houseTransition.targetLookAt.set(pose.target[0], pose.target[1], pose.target[2]);
      houseTransition.targetFov = 34;
      if (instant || isSoftwareGl) {
        houseCamera.position.copy(houseTransition.targetPos);
        houseControls.target.copy(houseTransition.targetLookAt);
        houseCamera.fov = 34;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
        houseTransition.active = false;
      } else {
        houseTransition.active = true;
      }
      if (isSoftwareGl) {
        renderer.render(scene, houseCamera);
      } else {
        requestRender();
      }
    };

    const evaluateActiveAnatomyAt = (timeSec: number) => {
      const tab = resolveEffectiveAnatomyTab();
      const inVideo = currentSection === 'video';

      if (tab === 'comparada') {
        if (anatomyRigHandle) anatomyRigHandle.root.visible = false;
        if (vetRigHandle) vetRigHandle.root.visible = false;
        anatomyPedestal.visible = false;
        const compCfg = resolveEffectiveComparativeConfig();
        const stage = ensureComparativeStage(currentVetState);
        stage.root.visible = true;
        stage.applyConfig(compCfg);
        stage.evaluateAt(inVideo ? timeSec : vetTimeSec, compCfg);
        return;
      }

      if (tab === 'veterinaria') {
        if (anatomyRigHandle) anatomyRigHandle.root.visible = false;
        if (comparativeStageHandle) comparativeStageHandle.root.visible = false;
        const effCfg = resolveEffectiveVetConfig();
        const rig = ensureVetRig(currentVetState);
        rig.root.visible = true;
        const seq = inVideo ? null : currentVetState.activeSequence;
        const evalTime = inVideo
          ? timeSec
          : seq && currentVetState.sequenceScrubTimeSec !== null
            ? currentVetState.sequenceScrubTimeSec
            : vetTimeSec;
        const seqFrame = seq ? evaluateVeterinarySequenceAt(seq, evalTime) : null;
        rig.applyConfig(effCfg, seqFrame);
        rig.evaluateAt(evalTime, effCfg);
        const effMode = seqFrame ? seqFrame.viewMode : effCfg.viewMode;
        anatomyPedestal.visible = effMode !== 'camara_macro';
        const pedScale = Math.max(0.65, rig.build.bodyLengthMeters * 0.85);
        anatomyPedestal.scale.set(pedScale, 1, pedScale);

        if (seqFrame && !inVideo) {
          const pose = computeVeterinaryCamera(effCfg, seqFrame);
          houseCamera.position.set(pose.position[0], pose.position[1], pose.position[2]);
          houseControls.target.set(pose.target[0], pose.target[1], pose.target[2]);
          houseControls.update();
        }
        return;
      }

      // Human Anatomy tab
      if (vetRigHandle) vetRigHandle.root.visible = false;
      if (comparativeStageHandle) comparativeStageHandle.root.visible = false;
      const effCfg = resolveEffectiveAnatomyConfig();
      const rig = ensureAnatomyRig(currentAnatomyState);
      rig.root.visible = true;
      anatomyPedestal.scale.set(1, 1, 1);
      const seq = inVideo ? null : currentAnatomyState.activeSequence;
      const evalTime = inVideo
        ? timeSec
        : seq && currentAnatomyState.sequenceScrubTimeSec !== null
          ? currentAnatomyState.sequenceScrubTimeSec
          : timeSec;
      const seqFrame = seq ? evaluateAnatomySequenceAt(seq, evalTime) : null;
      rig.applyConfig(effCfg, currentAnatomyState.character, seqFrame);
      rig.evaluateAt(evalTime, effCfg);
      anatomyPedestal.visible =
        (seqFrame ? seqFrame.viewMode : effCfg.viewMode) !== 'vista_ampliada';

      if (seqFrame && !inVideo) {
        const pose = computeAnatomyCamera(
          effCfg,
          currentAnatomyState.character,
          seqFrame
        );
        houseCamera.position.set(pose.position[0], pose.position[1], pose.position[2]);
        houseControls.target.set(pose.target[0], pose.target[1], pose.target[2]);
        houseControls.update();
      }
    };

    const animaCharCache = new Map<AnimaCharacterId, AnimaCharacterHandle>();
    const houseCompanionCache = new Map<AnimaCharacterId, AnimaCharacterHandle>();
    const housePerchCache = new Map<string, THREE.Group>();
    const trainBirdCache = new Map<string, AnimaCharacterHandle>();
    const trainPerchCache = new Map<string, THREE.Group>();
    const facialLabCharCache = new Map<string, AnimaCharacterHandle>();
    let creatorPreviewHandle: AnimaCharacterHandle | null = null;
    let creatorBodySig = '';
    let animalPreviewHandle: AnimalRigHandle | null = null;
    let animalStructureSig = '';
    let animalAccessorySig = '';
    let birdPreviewHandle: BirdRigHandle | null = null;
    let birdStructureSig = '';
    const herpStage = new THREE.Group();
    herpStage.name = 'herp-creator-stage';
    herpStage.visible = animalCreatorMode === 'herps';
    animalStage.add(herpStage);
    const herpSurfaceStage: SurfaceStageHandle = createSurfaceStageProps();
    herpStage.add(herpSurfaceStage.group);
    let herpReptileHandle: ReptileRigHandle | null = null;
    let herpAmphibianHandle: AmphibianRigHandle | null = null;
    let herpStructureSig = '';
    const _herpHeadVec = new THREE.Vector3();
    const aquaticStage = new THREE.Group();
    aquaticStage.name = 'aquatic-creator-stage';
    aquaticStage.visible = animalCreatorMode === 'aquatic';
    animalStage.add(aquaticStage);
    let aquaticEnvHandle: AquaticEnvironmentHandle | null = null;
    let aquaticEnvId: AquaticEnvironmentId | null = null;
    let aquaticRigHandle: AquaticRigHandle | null = null;
    let aquaticCrossHandle: CrossSpeciesAquaticRigHandle | null = null;
    let aquaticStructureSig = '';
    let aquaticTrajectorySig = '';
    let currentAquaticState: AquaticViewportState = aquaticState;
    let aquaticTimeSec = isSoftwareGl ? 1.15 : 0;
    let lastAquaticSwimState: SwimmingStateSample | null = null;
    const _aquaticHeadVec = new THREE.Vector3();
    const _aquaticBounds = new THREE.Box3();
    const _aquaticSphere = new THREE.Sphere();
    const _aquaticFollowTarget = new THREE.Vector3();
    const _aquaticFollowDelta = new THREE.Vector3();
    const arthropodStage = new THREE.Group();
    arthropodStage.name = 'arthropod-creator-stage';
    arthropodStage.visible = animalCreatorMode === 'arthropods';
    animalStage.add(arthropodStage);
    const arthropodEnvStage: ArthropodEnvironmentStageHandle = createArthropodEnvironmentStage();
    arthropodStage.add(arthropodEnvStage.group);
    let arthropodRigHandle: ArthropodRigHandle | null = null;
    let arthropodStructureSig = '';
    let currentArthropodState: ArthropodViewportState = arthropodState;
    let arthropodTimeSec = isSoftwareGl ? 1.15 : 0;
    const _arthropodHeadVec = new THREE.Vector3();
    const _arthropodBounds = new THREE.Box3();
    const _arthropodSphere = new THREE.Sphere();
    const _arthropodFollowTarget = new THREE.Vector3();
    const _arthropodFollowDelta = new THREE.Vector3();
    let vestidorCharHandle: AnimaCharacterHandle | null = null;
    let vestidorBodySig = '';

    // Scalable Soft Floor Contact Shadow Plane
    const contactShadowTex = createContactShadowTexture();
    const contactShadowGeo = new THREE.PlaneGeometry(1, 1);
    contactShadowGeo.rotateX(-Math.PI / 2);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const contactShadowMesh = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadowMesh.position.set(0, 0.0012, 0.01);
    contactShadowMesh.scale.set(1.05, 1, 0.72);
    scene.add(contactShadowMesh);

    const floorCatchGeo = new THREE.PlaneGeometry(6, 6);
    floorCatchGeo.rotateX(-Math.PI / 2);
    const floorCatchMat = new THREE.ShadowMaterial({ opacity: 0.09 });
    const floorCatchMesh = new THREE.Mesh(floorCatchGeo, floorCatchMat);
    floorCatchMesh.position.y = 0.0005;
    floorCatchMesh.receiveShadow = true;
    scene.add(floorCatchMesh);

    // Build Pedro 3D Asset (isolated module)
    const maxAniso = isSoftwareGl
      ? 1
      : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const pedroAsset: PedroAsset = createPedroAsset(maxAniso);
    pedroAsset.group.traverse((obj) => {
      obj.userData.isPedroSelectable = true;
    });
    scene.add(pedroAsset.group);
    pedroAsset.setPartVisibility(partVisibility);
    pedroAsset.applyOutfit(pedroOutfit);

    // Scene Editor stage (placed objects + discreet selection/move gizmo)
    const placedObjectsStage = new THREE.Group();
    placedObjectsStage.name = 'SceneEditor_PlacedObjectsStage';
    placedObjectsStage.visible = activeSection === 'casa';
    scene.add(placedObjectsStage);

    const placedRuntimeMap = new Map<string, PlacedPropRuntime>();
    const sceneAssetPool = createSceneAssetPool({
      maxAnisotropy: maxAniso,
      monitorMode: monitorScreenMode,
      routerLeds,
      carColor,
      pickupColor,
      packetColor,
    });
    const hasVisibleAnimatedVegetation = (): boolean => {
      if (!placedObjectsStage.visible || !sceneAssetPool.hasInitializedVegetation()) return false;
      for (const runtime of placedRuntimeMap.values()) {
        if (runtime.animatedWind && runtime.root.visible) {
          return true;
        }
      }
      return false;
    };
    const selectionGizmo = createSelectionGizmo();
    scene.add(selectionGizmo.group);

    // Isolated Props Stage Container
    const propsStage = new THREE.Group();
    propsStage.name = 'Props_Library_Stage';
    propsStage.visible = activeSection === 'objetos';
    scene.add(propsStage);

    const propCache = new Map<PropId, AnyPropHandle>();
    let currentMonitorMode: MonitorScreenMode = monitorScreenMode;
    let currentCustomMonitorUrl: string | null = monitorCustomImageUrl;
    let currentRouterLeds: RouterLedMap = routerLeds;
    let currentCarColor = carColor;
    let currentPickupColor = pickupColor;
    let currentPacketColor = packetColor;
    let currentTrafficMode: TrafficMode = trafficMode;
    let currentSimPlaying = simPlaying;

    const getOrCreateProp = (propId: PropId): AnyPropHandle => {
      const cached = propCache.get(propId);
      if (cached) return cached;

      let created: AnyPropHandle;
      switch (propId) {
        case 'escritorio':
          created = createDeskProp({ maxAnisotropy: maxAniso });
          break;
        case 'silla':
          created = createChairProp({ maxAnisotropy: maxAniso });
          break;
        case 'monitor': {
          const mon = createMonitorProp({
            maxAnisotropy: maxAniso,
            initialMode: currentMonitorMode,
          });
          if (currentCustomMonitorUrl) {
            mon.setScreenImageUrl(currentCustomMonitorUrl, () => requestRender());
          }
          created = mon;
          break;
        }
        case 'teclado':
          created = createKeyboardProp();
          break;
        case 'raton':
          created = createMouseProp();
          break;
        case 'router':
          created = createRouterProp({
            maxAnisotropy: maxAniso,
            initialLeds: currentRouterLeds,
          });
          break;
        case 'escritorio_armado': {
          const assembled = createAssembledDeskScene({
            maxAnisotropy: maxAniso,
            initialMonitorMode: currentMonitorMode,
            initialRouterLeds: currentRouterLeds,
          });
          if (currentCustomMonitorUrl) {
            assembled.monitor.setScreenImageUrl(currentCustomMonitorUrl, () => requestRender());
          }
          created = assembled;
          break;
        }
        case 'tramo_recto':
          created = createStraightRoadProp();
          break;
        case 'estrechamiento':
          created = createBottleneckRoadProp();
          break;
        case 'auto':
          created = createCarProp({ color: currentCarColor });
          break;
        case 'camioneta':
          created = createPickupProp({ color: currentPickupColor });
          break;
        case 'paquete_datos':
          created = createDataPacketProp({ color: currentPacketColor });
          break;
        case 'trafico_embotellamiento':
          created = createTrafficTestScene({ initialMode: currentTrafficMode });
          break;
        case 'flujo_paquetes':
          created = createPacketFlowTestScene();
          break;
        default: {
          if (isHistoricalPropId(propId)) {
            created = createHistoricalProp(propId) as unknown as AnyPropHandle;
          } else {
            created = createDeskProp({ maxAnisotropy: maxAniso });
          }
          break;
        }
      }

      created.group.visible = false;
      propsStage.add(created.group);
      propCache.set(propId, created);
      return created;
    };

    onModelMetricsRef.current?.({
      height: pedroAsset.rig.measuredHeight,
      wingspan: pedroAsset.rig.wingspan,
    });

    // Orthographic Studio Camera (shared seamlessly between Pedro & Objetos)
    const initialFrustum = computeOrthoFrustum(lastWidth, lastHeight);
    const camera = new THREE.OrthographicCamera(
      initialFrustum.left,
      initialFrustum.right,
      initialFrustum.top,
      initialFrustum.bottom,
      0.02,
      30
    );
    const initialPos = computePresetPosition('frente');
    const initialPreset = CAMERA_PRESETS.frente;
    camera.position.set(initialPos[0], initialPos[1], initialPos[2]);
    camera.zoom = computePresetZoom('frente', lastWidth, lastHeight);
    camera.lookAt(initialPreset.target[0], initialPreset.target[1], initialPreset.target[2]);
    camera.updateProjectionMatrix();

    // Shared OrbitControls: 1-finger 360° orbit + 2-finger pinch zoom
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(
      initialPreset.target[0],
      initialPreset.target[1],
      initialPreset.target[2]
    );
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.085;
    controls.rotateSpeed = 0.82;
    controls.zoomSpeed = 1.05;
    controls.minZoom = 0.18;
    controls.maxZoom = 26.0;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI * 0.54;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.update();

    // Perspective Camera + OrbitControls for Scenarios (Casa & El Último Tren) and Personajes
    const houseCamera = new THREE.PerspectiveCamera(
      40,
      lastWidth / Math.max(1, lastHeight),
      0.08,
      420
    );
    const initialHousePose = getHouseViewCamera(
      houseView,
      lastWidth / Math.max(1, lastHeight),
      houseShowRoof
    );
    houseCamera.position.set(...initialHousePose.position);
    houseCamera.fov = initialHousePose.fov;
    houseCamera.updateProjectionMatrix();

    const houseControls = new OrbitControls(houseCamera, renderer.domElement);
    houseControls.target.set(...initialHousePose.target);
    houseControls.enableDamping = !isSoftwareGl;
    houseControls.dampingFactor = 0.085;
    houseControls.maxPolarAngle = Math.PI * 0.49;
    houseControls.minDistance = 1.2;
    houseControls.maxDistance = 75;
    houseControls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    houseControls.enabled =
      activeSection === 'casa' ||
      activeSection === 'historia' ||
      activeSection === 'personajes' ||
      activeSection === 'creador' ||
      activeSection === 'animales' ||
      activeSection === 'vestidor' ||
      activeSection === 'laboratorio';
    controls.enabled =
      activeSection !== 'casa' &&
      activeSection !== 'historia' &&
      activeSection !== 'personajes' &&
      activeSection !== 'creador' &&
      activeSection !== 'animales' &&
      activeSection !== 'vestidor' &&
      activeSection !== 'laboratorio';
    houseControls.update();

    let houseHandle: ConnectedHouseHandle | null = null;
    const ensureHouseHandle = (): ConnectedHouseHandle => {
      if (!houseHandle) {
        houseHandle = createConnectedHouseScene();
        houseHandle.group.visible = currentSection === 'casa' && currentScenario === 'casa';
        scene.add(houseHandle.group);
      }
      return houseHandle;
    };

    let trainHandle: TrainSceneHandle | null = null;
    const ensureTrainHandle = (): TrainSceneHandle => {
      if (!trainHandle) {
        trainHandle = createTrainScene({ isSoftwareGl });
        trainHandle.root.visible = currentSection === 'casa' && currentScenario === 'ultimo_tren';
        scene.add(trainHandle.root);
      }
      return trainHandle;
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const transition: CameraTransition = {
      active: false,
      targetPos: new THREE.Vector3(...initialPos),
      targetLookAt: new THREE.Vector3(...initialPreset.target),
      targetZoom: camera.zoom,
    };

    const houseTransition: HouseCameraTransition = {
      active: false,
      targetPos: new THREE.Vector3(...initialHousePose.position),
      targetLookAt: new THREE.Vector3(...initialHousePose.target),
      targetFov: initialHousePose.fov,
    };

    let currentSection: ViewerSection = activeSection;
    let currentPropId: PropId = activeProp;
    let activePresetId: CameraViewId = activeView;
    let targetPose: PedroPoseId = activePose;
    let poseBlend = activePose === 'relajado' ? 1 : 0;
    let relaxedElapsedSec = 0;

    // Scenarios library state (Casa + El Último Tren)
    let currentScenario: ScenarioId = activeScenario;
    let currentHouseView: HouseViewId = houseView;
    let currentHouseShowRoof = houseShowRoof;
    let currentHouseDoors: HouseDoorOpenStates = { ...houseDoors };
    let currentHouseNight = houseNight;
    let currentPedroHouseVisible = pedroHouseVisible;
    let currentPedroHousePos: HousePoint2D = { ...pedroHousePos };
    let currentPedroHouseY = pedroHouseY;
    let currentPedroHouseYaw = pedroHouseYaw;
    let currentHouseCompanions: HouseCompanionsMap = { ...houseCompanions };

    let currentTrainView: TrainViewId = trainView;
    let currentPedroTrainVisible = pedroTrainVisible;
    let currentPedroTrainSpot: TrainPedroSpotId = pedroTrainSpot;
    let currentPedroTrainPos = { ...pedroTrainPos };
    let currentPedroTrainYaw = pedroTrainYaw;
    let currentTrainGroups: Record<TrainGroupId, boolean> = { ...trainGroups };
    let currentTrainBirds: Record<string, TrainBirdPlacement> = { ...trainBirds };

    // Scene Editor state inside Three.js runtime
    let currentSceneEditMode = sceneEditMode;
    let currentPlacedObjects: ScenePlacedObject[] = [...placedObjects];
    let currentSelectedElementId: SceneSelectionId = selectedSceneElementId;
    let currentSurfacePickMode = surfacePickMode;
    let isGizmoDragging = false;

    cameraTargetQueryRef.current = () => ({
      x: houseControls.target.x,
      y: houseControls.target.y,
      z: houseControls.target.z,
    });

    // ANIMA Characters showcase & Creator state
    let currentAnimaCharId: AnimaCharacterId = activeAnimaCharacter;
    let currentAnimaAction: AnimaActionId = activeAnimaAction;
    let currentAnimaOutline = animaOutline;
    let currentAnimaAnimPlaying = animaAnimPlaying;
    let animaTimeSec = 0;

    let currentCreatorDraft: CharacterConfig = creatorDraft;
    let currentCreatorCameraView: CreatorCameraViewId = creatorCameraView;
    let currentCreatorAction: AnimaActionId = creatorAction;
    let currentCreatorAnimPlaying = creatorAnimPlaying;
    let currentCreatorOutline = creatorOutline;
    let creatorTimeSec = 0;

    let currentVestidorTargetId: 'pedro' | string = vestidorTargetId;
    let currentVestidorCharConfig: CharacterConfig | null = vestidorCharacterConfig;
    let currentVestidorCameraView: CreatorCameraViewId = vestidorCameraView;
    let currentVestidorAction: AnimaActionId = vestidorAction;
    let currentVestidorAnimPlaying = vestidorAnimPlaying;
    let vestidorTimeSec = 0;

    let currentAnimalCreatorMode: AnimalCreatorMode = animalCreatorMode;
    let currentAnimalDraft: AnimalConfig = animalDraft;
    let currentAnimalCameraView: AnimalCameraViewId = animalCameraView;
    let currentAnimalAnim: AnimalAnimationId = animalAnimation;
    let currentAnimalAnimPlaying = animalAnimPlaying;
    let currentAnimalOutline = animalOutline;
    let animalTimeSec = 0;

    let currentBirdDraft: BirdConfig = birdDraft;
    let currentBirdCameraView: BirdCameraViewId = birdCameraView;
    let currentBirdAnim: BirdAnimationId = birdAnimation;
    let currentBirdAnimPlaying = birdAnimPlaying;
    let currentBirdOutline = birdOutline;
    let birdTimeSec = 0;

    let currentHerpState: HerpViewportState = herpState;
    let herpTimeSec = isSoftwareGl ? 0.62 : 0;

    const getOrCreateAnimaCharacter = (id: AnimaCharacterId): AnimaCharacterHandle => {
      let handle = animaCharCache.get(id);
      if (!handle) {
        handle = createAnimaCharacter(id, {
          outline: currentAnimaOutline,
          action: currentAnimaAction,
        });
        handle.group.visible = false;
        animaStage.add(handle.group);
        animaCharCache.set(id, handle);
      }
      return handle;
    };

    const getOrCreateHouseCompanion = (id: AnimaCharacterId): AnimaCharacterHandle => {
      let handle = houseCompanionCache.get(id);
      if (!handle) {
        handle = createAnimaCharacter(id, {
          outline: true,
          action: currentHouseCompanions[id]?.action ?? 'idle',
        });
        handle.group.visible = false;
        houseCompanionsStage.add(handle.group);
        houseCompanionCache.set(id, handle);
      }
      return handle;
    };

    const rebuildCreatorPreviewMesh = (config: CharacterConfig) => {
      if (creatorPreviewHandle) {
        creatorStage.remove(creatorPreviewHandle.group);
        creatorPreviewHandle.dispose();
        creatorPreviewHandle = null;
      }
      const next = createCharacterFromConfig(config, {
        outline: currentCreatorOutline,
        action: currentCreatorAction,
      });
      next.setAction(currentCreatorAction, creatorTimeSec, true);
      next.update(creatorTimeSec);
      creatorStage.add(next.group);
      creatorPreviewHandle = next;
      creatorBodySig = getCharacterBodySignature(config);
    };

    const rebuildVestidorCharMesh = (config: CharacterConfig) => {
      if (vestidorCharHandle) {
        vestidorStage.remove(vestidorCharHandle.group);
        vestidorCharHandle.dispose();
        vestidorCharHandle = null;
      }
      const next = createCharacterFromConfig(config, {
        outline: true,
        action: currentVestidorAction,
      });
      next.setAction(currentVestidorAction, vestidorTimeSec, true);
      next.update(vestidorTimeSec);
      vestidorStage.add(next.group);
      vestidorCharHandle = next;
      vestidorBodySig = getCharacterBodySignature(config);
    };

    const rebuildAnimalPreviewMesh = (config: AnimalConfig) => {
      if (animalPreviewHandle) {
        animalStage.remove(animalPreviewHandle.group);
        animalPreviewHandle.dispose();
        animalPreviewHandle = null;
      }
      const next = createAnimalRig(config, { outline: currentAnimalOutline });
      next.setBehavior(config.behavior);
      next.setAnimation(currentAnimalAnim, animalTimeSec, true);
      next.update(animalTimeSec);
      next.group.visible = currentAnimalCreatorMode === 'mammals';
      animalStage.add(next.group);
      animalPreviewHandle = next;
      animalStructureSig = getAnimalStructureKey(config);
      animalAccessorySig = JSON.stringify(config.accessories);
    };

    const rebuildBirdPreviewMesh = (config: BirdConfig) => {
      if (birdPreviewHandle) {
        animalStage.remove(birdPreviewHandle.group);
        birdPreviewHandle.dispose();
        birdPreviewHandle = null;
      }
      const next = createBirdRig(config, {
        outline: currentBirdOutline,
        previewMode: true,
        showPreviewPerch: config.perchSurface === 'rama' || config.perchSurface === 'percha',
      });
      next.setWingPose(config.wingPose);
      next.setPerchSurface(
        config.perchSurface,
        config.perchSurface === 'rama' || config.perchSurface === 'percha'
      );
      next.setBehavior(config.behavior);
      next.setAnimation(currentBirdAnim, birdTimeSec, true);
      next.update(birdTimeSec);
      next.group.visible = currentAnimalCreatorMode === 'birds';
      animalStage.add(next.group);
      birdPreviewHandle = next;
      birdStructureSig = getBirdStructureKey(config);
    };

    const getHerpStructureKey = (state: HerpViewportState): string => {
      if (state.activeKind === 'reptile') {
        const c = state.reptileDraft;
        return JSON.stringify({
          k: 'r',
          s: c.species,
          sk: c.skin,
          an: c.anatomy,
        });
      }
      const c = state.amphibianDraft;
      return JSON.stringify({
        k: 'a',
        s: c.species,
        sk: c.skin,
        an: c.anatomy,
      });
    };

    const evaluateActiveHerpAt = (timeSec: number) => {
      const state = currentHerpState;
      const surface =
        state.activeKind === 'reptile'
          ? state.reptileDraft.surface
          : state.amphibianDraft.surface;
      herpSurfaceStage.setActiveSurface(surface, {
        showInsect: state.showInsect,
        showWaterBed: state.showWaterBed,
      });
      herpSurfaceStage.update(timeSec);

      if (state.activeKind === 'reptile' && herpReptileHandle) {
        herpReptileHandle.evaluateAtTime(timeSec, {
          animation: state.reptileAnimation,
          behavior: state.reptileDraft.behavior,
          surface: state.reptileDraft.surface,
          applySurfaceTransform: true,
        });
        const dist = houseCamera.position.distanceTo(houseControls.target);
        herpReptileHandle.applyCameraDistanceLod(dist);
      } else if (state.activeKind === 'amphibian' && herpAmphibianHandle) {
        herpAmphibianHandle.evaluateAtTime(timeSec, {
          animation: state.amphibianAnimation,
          behavior: state.amphibianDraft.behavior,
          surface: state.amphibianDraft.surface,
          applySurfaceTransform: true,
        });
        const dist = houseCamera.position.distanceTo(houseControls.target);
        herpAmphibianHandle.applyCameraDistanceLod(dist);
      }
    };

    const rebuildHerpPreviewMesh = (state: HerpViewportState) => {
      if (herpReptileHandle) {
        herpStage.remove(herpReptileHandle.group);
        herpReptileHandle.dispose();
        herpReptileHandle = null;
      }
      if (herpAmphibianHandle) {
        herpStage.remove(herpAmphibianHandle.group);
        herpAmphibianHandle.dispose();
        herpAmphibianHandle = null;
      }

      if (state.activeKind === 'reptile') {
        const next = createReptileRig(state.reptileDraft, {
          outline: state.outlineEnabled,
          castShadow: false,
          applySurfaceTransform: true,
        });
        next.setJointMarkersVisible(state.showJoints);
        herpStage.add(next.group);
        herpReptileHandle = next;
      } else {
        const next = createAmphibianRig(state.amphibianDraft, {
          outline: state.outlineEnabled,
          castShadow: false,
          applySurfaceTransform: true,
        });
        next.setJointMarkersVisible(state.showJoints);
        herpStage.add(next.group);
        herpAmphibianHandle = next;
      }
      herpStructureSig = getHerpStructureKey(state);
      herpStage.visible = currentAnimalCreatorMode === 'herps';
      evaluateActiveHerpAt(herpTimeSec);
    };

    const getAquaticStructureKey = (state: AquaticViewportState): string => {
      if (state.subjectSource === 'cross') {
        return JSON.stringify({ src: 'cross', sp: state.crossSpecies });
      }
      return JSON.stringify({
        src: 'aquatic',
        sp: state.draft.species,
        an: state.draft.anatomy,
        sk: state.draft.skin,
      });
    };

    const getAquaticTrajectoryKey = (state: AquaticViewportState): string =>
      JSON.stringify({
        env: state.sequence.environment,
        wp: state.sequence.waypoints,
        repeatMode: state.sequence.repeatMode,
      });

    const ensureAquaticEnvironment = (state: AquaticViewportState) => {
      const targetEnv = state.sequence.environment;
      if (!aquaticEnvHandle || aquaticEnvId !== targetEnv) {
        if (aquaticEnvHandle) {
          aquaticStage.remove(aquaticEnvHandle.group);
          aquaticEnvHandle.dispose();
          aquaticEnvHandle = null;
        }
        aquaticEnvHandle = createAquaticEnvironment(targetEnv, {
          causticsEnabled: state.sequence.causticsEnabled,
          showTrajectoryLine: state.sequence.showTrajectoryLine,
        });
        aquaticEnvHandle.updateTrajectory(state.sequence);
        aquaticEnvId = targetEnv;
        aquaticTrajectorySig = getAquaticTrajectoryKey(state);
        aquaticStage.add(aquaticEnvHandle.group);
      } else {
        aquaticEnvHandle.setCausticsEnabled(state.sequence.causticsEnabled);
        aquaticEnvHandle.setTrajectoryVisible(state.sequence.showTrajectoryLine);
        const nextTrajSig = getAquaticTrajectoryKey(state);
        if (nextTrajSig !== aquaticTrajectorySig) {
          aquaticEnvHandle.updateTrajectory(state.sequence);
          aquaticTrajectorySig = nextTrajSig;
        }
      }
    };

    const evaluateActiveAquaticAt = (timeSec: number) => {
      const state = currentAquaticState;
      ensureAquaticEnvironment(state);
      const bodyRadiusY =
        state.subjectSource === 'cross'
          ? (aquaticCrossHandle?.bodyRadiusY ?? 0.14)
          : (aquaticRigHandle?.bodyRadiusY ?? 0.16);
      const swimState = evaluateSwimmingStateAtTime(state.sequence, timeSec, {
        animation: state.activeAnimation,
        behavior: state.draft.behavior,
        bodyRadiusY,
      });
      lastAquaticSwimState = swimState;

      if (aquaticEnvHandle) {
        aquaticEnvHandle.updateAtTime(timeSec);
      }

      if (state.subjectSource === 'cross' && aquaticCrossHandle) {
        aquaticCrossHandle.evaluateAtTime(timeSec, swimState, { applySwimTransform: true });
        const dist = houseCamera.position.distanceTo(houseControls.target);
        aquaticCrossHandle.applyCameraDistanceLod(dist);
      } else if (state.subjectSource === 'aquatic' && aquaticRigHandle) {
        aquaticRigHandle.evaluateAtTime(timeSec, {
          animation: state.activeAnimation,
          behavior: state.draft.behavior,
          swimState,
          undulationFreqMult: state.sequence.undulationFreq,
          undulationAmpMult: state.sequence.undulationAmp,
          applySwimTransform: true,
        });
        const dist = houseCamera.position.distanceTo(houseControls.target);
        aquaticRigHandle.applyCameraDistanceLod(dist);
      }
    };

    const rebuildAquaticPreviewMesh = (state: AquaticViewportState) => {
      if (aquaticRigHandle) {
        aquaticStage.remove(aquaticRigHandle.group);
        aquaticRigHandle.dispose();
        aquaticRigHandle = null;
      }
      if (aquaticCrossHandle) {
        aquaticStage.remove(aquaticCrossHandle.group);
        aquaticCrossHandle.dispose();
        aquaticCrossHandle = null;
      }
      ensureAquaticEnvironment(state);

      if (state.subjectSource === 'cross') {
        const next = createCrossSpeciesAquaticRig(state.crossSpecies, {
          outline: state.outlineEnabled,
        });
        next.setJointMarkersVisible(state.showJoints);
        aquaticStage.add(next.group);
        aquaticCrossHandle = next;
      } else {
        const next = createAquaticRig(state.draft, {
          outline: state.outlineEnabled,
          castShadow: false,
        });
        next.setJointMarkersVisible(state.showJoints);
        aquaticStage.add(next.group);
        aquaticRigHandle = next;
      }
      aquaticStructureSig = getAquaticStructureKey(state);
      aquaticStage.visible = currentAnimalCreatorMode === 'aquatic';
      evaluateActiveAquaticAt(aquaticTimeSec);
    };

    const syncHouseCameraNear = () => {
      const needsMacroNear =
        (currentSection === 'animales' && currentAnimalCreatorMode === 'arthropods') ||
        (currentSection === 'personajes' &&
          findAnimaCharacter(currentAnimaCharId).kind === 'arthropod');
      const targetNear = needsMacroNear ? 0.002 : 0.08;
      const distScale = currentSection === 'historia' ? Math.max(0.45, Math.min(1.6, currentHistoricalState.renderDistanceScale || 1)) : 1;
      const targetFar = needsMacroNear ? 260 : Math.round(420 * distScale);
      if (
        Math.abs(houseCamera.near - targetNear) > 0.0005 ||
        Math.abs(houseCamera.far - targetFar) > 1
      ) {
        houseCamera.near = targetNear;
        houseCamera.far = targetFar;
        houseCamera.updateProjectionMatrix();
      }
    };

    const evaluateActiveArthropodAt = (timeSec: number) => {
      const state = currentArthropodState;
      arthropodEnvStage.setActiveState({
        surface: state.activeSurface,
        prop: state.activeProp,
        showPreyInsect: state.showPreyInsect,
      });
      arthropodEnvStage.update(timeSec);

      if (arthropodRigHandle) {
        arthropodRigHandle.evaluateAtTime(timeSec, {
          animation: state.activeAnimation,
          behavior: state.draft.behavior,
          surface: state.activeSurface,
          environmentProp: state.activeProp,
          applySurfaceTransform: true,
          cinematicOverride: state.cinematicOverride,
        });
        const dist = houseCamera.position.distanceTo(houseControls.target);
        arthropodRigHandle.applyCameraDistanceLod(dist);
      }
    };

    const getArthropodStructureSig = (draft: ArthropodConfig) =>
      JSON.stringify({
        s: draft.species,
        a: draft.anatomy,
        m: draft.material,
      });

    const rebuildArthropodPreviewMesh = (state: ArthropodViewportState) => {
      if (arthropodRigHandle) {
        arthropodStage.remove(arthropodRigHandle.group);
        arthropodRigHandle.dispose();
        arthropodRigHandle = null;
      }
      const next = createArthropodRig(state.draft, {
        outline: state.outlineEnabled,
        castShadow: false,
      });
      next.setJointMarkersVisible(state.showJoints);
      arthropodStage.add(next.group);
      arthropodRigHandle = next;
      arthropodStructureSig = getArthropodStructureSig(state.draft);
      arthropodStage.visible = currentAnimalCreatorMode === 'arthropods';
      evaluateActiveArthropodAt(arthropodTimeSec);
    };

    const syncCreatureCompanion = (companionId: 'elena-adult-f' | 'daniel' | null) => {
      if (creatureCompanionId === companionId && (companionId === null || creatureCompanionHandle)) {
        return;
      }
      if (creatureCompanionHandle) {
        creatureStage.remove(creatureCompanionHandle.group);
        creatureCompanionHandle.dispose();
        creatureCompanionHandle = null;
      }
      creatureCompanionId = companionId;
      if (companionId) {
        const comp = createAnimaCharacter(companionId, {
          outline: currentCreatureState.outlineEnabled,
          action: 'look',
          castShadow: false,
        });
        comp.group.position.set(1.35, 0, 1.1);
        comp.group.rotation.set(0, -2.35, 0);
        creatureStage.add(comp.group);
        creatureCompanionHandle = comp;
      }
    };

    const videoCreatureCache = new Map<
      string,
      { config: CreatureConfig; handle: CreatureRigHandle }
    >();

    const getOrCreateVideoCreatureEntry = (
      speciesId: CreatureSpeciesId,
      outline: boolean
    ): { config: CreatureConfig; handle: CreatureRigHandle } => {
      const existing = videoCreatureCache.get(speciesId);
      if (existing) return existing;
      const baseConfig = createDefaultCreatureConfig(speciesId);
      const handle = createCreatureRig(baseConfig, {
        outline,
        castShadow: false,
      });
      handle.group.visible = false;
      creatureStage.add(handle.group);
      const entry = { config: baseConfig, handle };
      videoCreatureCache.set(speciesId, entry);
      return entry;
    };

    const resolveEffectiveCreatureDraft = (): CreatureConfig => {
      const userBase = currentCreatureState.draft;
      if (currentSection !== 'video') return userBase;

      const speciesOverride = activeVideoStageContext?.creatureSpecies;
      const stageOverride = activeVideoStageContext?.creatureStage;
      const animOverride = activeVideoStageContext?.creatureAnim;

      let base = userBase;
      if (
        speciesOverride &&
        speciesOverride !== 'actual' &&
        speciesOverride !== userBase.species &&
        CREATURE_CATALOG.some((c) => c.id === speciesOverride)
      ) {
        const cached = videoCreatureCache.get(speciesOverride);
        base = cached ? cached.config : createDefaultCreatureConfig(speciesOverride as CreatureSpeciesId);
      }

      const validStages: CreatureStageId[] = [
        'estudio',
        'bosque_nocturno',
        'habitacion_abandonada',
        'pasillo_laboratorio',
      ];
      const nextStage: CreatureStageId =
        stageOverride &&
        stageOverride !== 'actual' &&
        validStages.includes(stageOverride as CreatureStageId)
          ? (stageOverride as CreatureStageId)
          : base.stage;
      const nextAnimId: CreatureAnimationId =
        animOverride && animOverride !== 'actual'
          ? (animOverride as CreatureAnimationId)
          : base.animation.animationId;
      if (nextStage === base.stage && nextAnimId === base.animation.animationId) return base;
      return {
        ...base,
        stage: nextStage,
        animation: {
          ...base.animation,
          animationId: nextAnimId,
        },
      };
    };

    const evaluateActiveCreatureAt = (timeSec: number) => {
      const state = currentCreatureState;
      const effDraft = resolveEffectiveCreatureDraft();
      creatureEnvStage.setStage(effDraft.stage);
      creatureEnvStage.update(timeSec);
      syncCreatureCompanion(state.companionHumanId);
      if (creatureCompanionHandle) {
        creatureCompanionHandle.setOutline(state.outlineEnabled);
        creatureCompanionHandle.update(timeSec);
      }

      const useVideoSpeciesOverride =
        currentSection === 'video' && effDraft.species !== state.draft.species;

      if (useVideoSpeciesOverride) {
        if (creatureRigHandle) {
          creatureRigHandle.group.visible = false;
        }
        const activeEntry = getOrCreateVideoCreatureEntry(
          effDraft.species,
          state.outlineEnabled
        );
        for (const [key, entry] of videoCreatureCache.entries()) {
          entry.handle.group.visible = key === effDraft.species;
        }
        activeEntry.handle.setOutline(state.outlineEnabled);
        activeEntry.handle.evaluateAtTime(timeSec, effDraft);
      } else {
        for (const entry of videoCreatureCache.values()) {
          entry.handle.group.visible = false;
        }
        if (creatureRigHandle) {
          creatureRigHandle.group.visible = true;
          creatureRigHandle.setOutline(state.outlineEnabled);
          creatureRigHandle.evaluateAtTime(timeSec, effDraft);
        }
      }
    };

    const rebuildCreaturePreviewMesh = (state: CreatureViewportState) => {
      if (creatureRigHandle) {
        creatureStage.remove(creatureRigHandle.group);
        creatureRigHandle.dispose();
        creatureRigHandle = null;
      }
      const next = createCreatureRig(state.draft, {
        outline: state.outlineEnabled,
        castShadow: false,
      });
      creatureStage.add(next.group);
      creatureRigHandle = next;
      creatureStructureSig = getCreatureStructureKey(state.draft);
      evaluateActiveCreatureAt(creatureTimeSec);
    };

    const applyCreatureCamera = (preset: CreatureCameraPresetId, instant = false) => {
      if (preset === 'libre' && !instant) return;
      const state = currentCreatureState;
      const h = Math.max(0.85, Math.min(3.3, state.draft.anatomy.heightMeters));
      const frameScale =
        state.draft.template === 'cuadrupedo' || state.draft.template === 'hexapodo'
          ? Math.max(h, 1.55)
          : h;
      const aspect = Math.max(
        0.4,
        Math.min(2.6, houseCamera.aspect || 16 / 9)
      );
      const portraitBoost = aspect < 0.85 ? 1.28 : 1.0;
      const hasCompanion = state.companionHumanId !== null;
      // Shift lookAt target slightly lower so the full creature renders cleanly in the upper 62% above the bottom dock
      const dockLiftOffset = aspect < 0.85 ? frameScale * 0.14 : frameScale * 0.24;

      let targetX = hasCompanion ? 0.62 : 0;
      let targetY = Math.max(0.05, h * 0.5 - dockLiftOffset);
      let targetZ = hasCompanion ? 0.45 : 0;
      let posX = 0;
      let posY = h * 0.62;
      let posZ = frameScale * 2.55 * portraitBoost;
      let fov = 36;

      if (preset === 'primer_plano') {
        if (creatureRigHandle) {
          creatureStage.updateMatrixWorld(true);
          creatureRigHandle.getHeadWorldPosition(_creatureHeadVec);
          targetX = _creatureHeadVec.x;
          targetY = _creatureHeadVec.y - 0.16;
          targetZ = _creatureHeadVec.z;
        } else {
          targetY = h * 0.74;
        }
        const closeDist = Math.max(1.05, h * 0.72) * portraitBoost;
        posX = targetX + closeDist * 0.26;
        posY = targetY + 0.08;
        posZ = targetZ + closeDist;
        fov = 32;
      } else if (preset === 'perfil') {
        const sideDist = Math.max(3.25, frameScale * 2.48) * portraitBoost;
        posX = targetX + sideDist;
        posY = targetY + frameScale * 0.22;
        posZ = targetZ + sideDist * 0.24;
      } else if (preset === 'espalda') {
        const backDist = Math.max(3.25, frameScale * 2.48) * portraitBoost;
        posX = targetX - backDist * 0.25;
        posY = targetY + frameScale * 0.24;
        posZ = targetZ - backDist;
      } else {
        // cuerpo / libre initial
        const hasLargeAttachments = state.draft.attachments.some(
          (att) => att.type === 'alas_membranosas' || att.type === 'alas_emplumadas' || att.type === 'cuernos'
        );
        const attachBoost = hasLargeAttachments ? 1.18 : 1.0;
        const bodyDist =
          Math.max(3.45, frameScale * (hasCompanion ? 2.72 : 2.58) * attachBoost) * portraitBoost;
        const sideFactor = hasCompanion ? 0.24 : 0.32;
        posX = targetX + bodyDist * sideFactor;
        if (state.draft.stage === 'pasillo_laboratorio') {
          posX = Math.max(-2.45, Math.min(2.45, posX));
        }
        posY = targetY + frameScale * 0.24;
        posZ = targetZ + bodyDist * 0.96;
      }

      houseControls.minDistance = 0.55;
      houseControls.maxDistance = Math.max(12, frameScale * 5.6);
      houseControls.minPolarAngle = 0.08;
      houseControls.maxPolarAngle = Math.PI * 0.49;

      houseTransition.targetPos.set(posX, posY, posZ);
      houseTransition.targetLookAt.set(targetX, targetY, targetZ);
      houseTransition.targetFov = fov;
      if (instant || isSoftwareGl) {
        houseCamera.position.copy(houseTransition.targetPos);
        houseControls.target.copy(houseTransition.targetLookAt);
        houseCamera.fov = fov;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
        houseTransition.active = false;
      } else {
        houseTransition.active = true;
      }
      if (isSoftwareGl) {
        renderer.render(scene, houseCamera);
      } else {
        requestRender();
      }
    };

    const computeArthropodMacroCamera = (
      state: ArthropodViewportState,
      aspect: number
    ): {
      position: [number, number, number];
      target: [number, number, number];
      fov: number;
      minDistance: number;
      maxDistance: number;
      maxPolarAngle: number;
    } => {
      const baseTarget = new THREE.Vector3(0, 0.015, 0);
      const dims = computeArthropodRealDimensions(state.draft);
      let radius = Math.max(0.008, dims.realLengthMeters * 0.58);

      if (arthropodRigHandle) {
        arthropodStage.updateMatrixWorld(true);
        _arthropodBounds.setFromObject(arthropodRigHandle.group);
        if (!_arthropodBounds.isEmpty()) {
          _arthropodBounds.getBoundingSphere(_arthropodSphere);
          if (Number.isFinite(_arthropodSphere.radius) && _arthropodSphere.radius > 0.002) {
            baseTarget.copy(_arthropodSphere.center);
            radius = Math.max(0.0055, Math.min(0.28, _arthropodSphere.radius));
          }
        }
      }

      const macro = state.macroCamera;
      const distScale = Math.max(0.55, Math.min(2.2, macro.distanceFactor || 1.0));
      const aspectBoost = aspect < 0.85 ? 1.32 : aspect < 1.15 ? 1.14 : 1.0;

      // True Relative Scale (Contexto) mode: pull camera back to natural studio scale so real mm size reads vs branch/leaf/rock
      if (!macro.enabled || macro.preset === 'escala_real') {
        const contextDist = Math.max(0.36, Math.min(0.82, 0.5 * distScale * aspectBoost));
        const contextTargetY = baseTarget.y - (aspect < 0.85 ? 0.03 : 0.06);
        return {
          position: [
            baseTarget.x + contextDist * 0.62,
            contextTargetY + contextDist * 0.44,
            baseTarget.z + contextDist * 0.72,
          ],
          target: [baseTarget.x, contextTargetY, baseTarget.z],
          fov: 38,
          minDistance: Math.max(0.012, radius * 0.8),
          maxDistance: 2.8,
          maxPolarAngle: Math.PI * 0.84,
        };
      }

      const preset = macro.preset;
      const fov = preset === 'macro_cabeza' ? 28 : 32;
      const fovRad = (fov * Math.PI) / 180;
      const isAerial =
        state.activeAnimation === 'volar' ||
        state.activeAnimation === 'despegar' ||
        state.activeAnimation === 'vuelo_estacionario' ||
        state.activeAnimation === 'posarse_flor';
      const baseMult =
        preset === 'macro_superior'
          ? 1.72
          : isAerial
            ? 1.78
            : state.showPreyInsect
              ? 1.85
              : 1.48;
      const dist = Math.max(
        0.016,
        (radius / Math.sin(fovRad * 0.5)) * baseMult * distScale * aspectBoost
      );

      // Keep the arthropod framed heroically in the open upper viewport above the bottom dock
      const dockLiftShift = aspect < 0.85 ? radius * 0.22 : radius * 0.46;
      baseTarget.y -= dockLiftShift;

      const minDistance = Math.max(0.008, radius * 0.55);
      const maxDistance = Math.max(1.8, radius * 42);

      if (preset === 'macro_cabeza') {
        if (arthropodRigHandle) {
          arthropodRigHandle.getHeadWorldPosition(_arthropodHeadVec);
          if (
            Number.isFinite(_arthropodHeadVec.x) &&
            Number.isFinite(_arthropodHeadVec.y) &&
            Number.isFinite(_arthropodHeadVec.z)
          ) {
            baseTarget.copy(_arthropodHeadVec);
            baseTarget.y -= radius * 0.14;
          }
        }
        const headDist = Math.max(0.012, dist * 0.62);
        return {
          position: [
            baseTarget.x + headDist * 0.52,
            baseTarget.y + headDist * 0.22,
            baseTarget.z + headDist * 0.84,
          ],
          target: [baseTarget.x, baseTarget.y, baseTarget.z],
          fov,
          minDistance,
          maxDistance,
          maxPolarAngle: Math.PI * 0.82,
        };
      }

      if (preset === 'macro_lateral') {
        return {
          position: [
            baseTarget.x + dist * 0.96,
            baseTarget.y + dist * 0.22,
            baseTarget.z + dist * 0.18,
          ],
          target: [baseTarget.x, baseTarget.y, baseTarget.z],
          fov,
          minDistance,
          maxDistance,
          maxPolarAngle: Math.PI * 0.84,
        };
      }

      if (preset === 'macro_superior') {
        return {
          position: [
            baseTarget.x + dist * 0.14,
            baseTarget.y + dist * 0.96,
            baseTarget.z + dist * 0.28,
          ],
          target: [baseTarget.x, baseTarget.y, baseTarget.z],
          fov,
          minDistance,
          maxDistance,
          maxPolarAngle: Math.PI * 0.84,
        };
      }

      // Default macro_3_4 hero angle
      return {
        position: [
          baseTarget.x + dist * 0.64,
          baseTarget.y + dist * 0.36,
          baseTarget.z + dist * 0.72,
        ],
        target: [baseTarget.x, baseTarget.y, baseTarget.z],
        fov,
        minDistance,
        maxDistance,
        maxPolarAngle: Math.PI * 0.84,
      };
    };

    const computeAquaticCreatorCamera = (
      state: AquaticViewportState,
      mode: AquaticCameraMode,
      aspect: number
    ): {
      position: [number, number, number];
      target: [number, number, number];
      fov: number;
      minDistance: number;
      maxDistance: number;
      maxPolarAngle: number;
    } => {
      const activeGroup =
        state.subjectSource === 'cross'
          ? aquaticCrossHandle?.group ?? null
          : aquaticRigHandle?.group ?? null;
      const baseTarget = new THREE.Vector3(0, 1.0, 0);
      let radius = 0.65;

      if (activeGroup) {
        aquaticStage.updateMatrixWorld(true);
        _aquaticBounds.setFromObject(activeGroup);
        if (!_aquaticBounds.isEmpty()) {
          _aquaticBounds.getBoundingSphere(_aquaticSphere);
          if (Number.isFinite(_aquaticSphere.radius) && _aquaticSphere.radius > 0.04) {
            baseTarget.copy(_aquaticSphere.center);
            radius = Math.max(0.32, Math.min(3.8, _aquaticSphere.radius));
          }
        }
      } else if (lastAquaticSwimState) {
        baseTarget.set(
          lastAquaticSwimState.position.x,
          lastAquaticSwimState.position.y,
          lastAquaticSwimState.position.z
        );
      }

      const isBreaching =
        state.activeAnimation === 'saltar_agua' || state.activeAnimation === 'respirar_superficie';
      const fov = mode === 'cabeza' ? 34 : mode === 'libre' ? 42 : 38;
      const fovRad = (fov * Math.PI) / 180;
      const aspectBoost = aspect < 0.85 ? 1.38 : aspect < 1.15 ? 1.16 : 1.0;
      const distMult =
        mode === 'libre'
          ? 2.08
          : mode === 'superior'
            ? 1.78
            : isBreaching
              ? 1.68
              : 1.52;
      const dist = Math.max(1.12, (radius / Math.sin(fovRad * 0.5)) * distMult * aspectBoost);

      // Keep the aquatic subject heroically visible in the open upper viewport above the bottom dock
      const dockLiftShift = aspect < 0.85 ? radius * 0.28 : radius * 0.62;
      baseTarget.y -= dockLiftShift;

      if (mode === 'cabeza') {
        const rigForHead = state.subjectSource === 'cross' ? aquaticCrossHandle : aquaticRigHandle;
        if (rigForHead) {
          rigForHead.getHeadWorldPosition(_aquaticHeadVec);
          if (
            Number.isFinite(_aquaticHeadVec.x) &&
            Number.isFinite(_aquaticHeadVec.y) &&
            Number.isFinite(_aquaticHeadVec.z)
          ) {
            baseTarget.copy(_aquaticHeadVec);
            baseTarget.y -= radius * 0.16;
          }
        }
        const closeDist = Math.max(0.52, dist * 0.54);
        return {
          position: [
            baseTarget.x + closeDist * 0.54,
            baseTarget.y + closeDist * 0.18,
            baseTarget.z + closeDist * 0.82,
          ],
          target: [baseTarget.x, baseTarget.y, baseTarget.z],
          fov,
          minDistance: Math.max(0.22, radius * 0.45),
          maxDistance: Math.max(6.5, radius * 10.0),
          maxPolarAngle: Math.PI * 0.78,
        };
      }

      if (mode === 'lateral') {
        return {
          position: [baseTarget.x + dist * 0.98, baseTarget.y + dist * 0.14, baseTarget.z + dist * 0.16],
          target: [baseTarget.x, baseTarget.y, baseTarget.z],
          fov,
          minDistance: Math.max(0.32, radius * 0.65),
          maxDistance: Math.max(9.0, radius * 12.0),
          maxPolarAngle: Math.PI * 0.82,
        };
      }

      if (mode === 'frontal') {
        return {
          position: [baseTarget.x + dist * 0.28, baseTarget.y + dist * 0.18, baseTarget.z + dist * 0.94],
          target: [baseTarget.x, baseTarget.y, baseTarget.z],
          fov,
          minDistance: Math.max(0.32, radius * 0.65),
          maxDistance: Math.max(9.0, radius * 12.0),
          maxPolarAngle: Math.PI * 0.82,
        };
      }

      if (mode === 'superior') {
        return {
          position: [baseTarget.x + dist * 0.12, baseTarget.y + dist * 0.96, baseTarget.z + dist * 0.24],
          target: [baseTarget.x, baseTarget.y + dockLiftShift * 0.45, baseTarget.z],
          fov,
          minDistance: Math.max(0.45, radius * 0.8),
          maxDistance: Math.max(10.0, radius * 12.5),
          maxPolarAngle: Math.PI * 0.72,
        };
      }

      if (mode === 'libre') {
        return {
          position: [baseTarget.x + dist * 0.74, baseTarget.y + dist * 0.36, baseTarget.z + dist * 0.78],
          target: [baseTarget.x, baseTarget.y, baseTarget.z],
          fov,
          minDistance: Math.max(0.35, radius * 0.65),
          maxDistance: Math.max(12.0, radius * 14.0),
          maxPolarAngle: Math.PI * 0.85,
        };
      }

      // Default 'seguimiento' (cinematic 3/4 underwater side-front follow framing)
      return {
        position: [baseTarget.x + dist * 0.76, baseTarget.y + dist * 0.22, baseTarget.z + dist * 0.64],
        target: [baseTarget.x, baseTarget.y, baseTarget.z],
        fov,
        minDistance: Math.max(0.32, radius * 0.65),
        maxDistance: Math.max(10.0, radius * 12.0),
        maxPolarAngle: Math.PI * 0.82,
      };
    };

    const _herpBounds = new THREE.Box3();
    const _herpSphere = new THREE.Sphere();

    const computeHerpCreatorCamera = (
      state: HerpViewportState,
      view: HerpCameraViewId,
      aspect: number
    ): {
      position: [number, number, number];
      target: [number, number, number];
      fov: number;
      minDistance: number;
      maxDistance: number;
      maxPolarAngle: number;
    } => {
      const surface =
        state.activeKind === 'reptile'
          ? state.reptileDraft.surface
          : state.amphibianDraft.surface;
      const contact = evaluateSurfaceContact(surface, 0, 0);

      // Measure actual rendered 3D bounding sphere so every species (14cm gecko to 3.1m crocodile)
      // frames heroically with zero clipping or zoom mismatch!
      const activeRig = state.activeKind === 'reptile' ? herpReptileHandle : herpAmphibianHandle;
      const baseTarget = contact.contactPoint.clone();
      let radius = 0.45;
      if (activeRig) {
        herpStage.updateMatrixWorld(true);
        _herpBounds.setFromObject(activeRig.group);
        if (!_herpBounds.isEmpty()) {
          _herpBounds.getBoundingSphere(_herpSphere);
          if (Number.isFinite(_herpSphere.radius) && _herpSphere.radius > 0.04) {
            baseTarget.copy(_herpSphere.center);
            radius = Math.max(0.24, _herpSphere.radius);
          }
        }
      }

      const fov = view === 'cabeza' ? 34 : surface === 'techo' ? 38 : 36;
      const fovRad = (fov * Math.PI) / 180;
      const aspectBoost = aspect < 0.85 ? 1.38 : aspect < 1.15 ? 1.16 : 1.0;
      // Fit bounding sphere comfortably inside the clear upper viewport above the collapsible bottom dock
      const fitDist = (radius / Math.sin(fovRad * 0.5)) * 1.32 * aspectBoost;
      const dist = Math.max(0.75, fitDist);

      // Push subject upward into the open upper 58% of the canvas (moving target Y down raises subject on screen)
      const dockLiftShift = aspect < 0.85 ? radius * 0.18 : radius * 0.44;
      if (surface === 'techo') {
        baseTarget.y -= radius * 0.22;
      } else if (surface === 'pared') {
        baseTarget.y -= radius * 0.34;
      } else {
        baseTarget.y -= dockLiftShift;
      }

      if (view === 'cabeza') {
        if (activeRig) {
          activeRig.getHeadWorldPosition(_herpHeadVec);
          if (
            Number.isFinite(_herpHeadVec.x) &&
            Number.isFinite(_herpHeadVec.y) &&
            Number.isFinite(_herpHeadVec.z)
          ) {
            baseTarget.copy(_herpHeadVec);
            baseTarget.y -= radius * 0.18;
          }
        }
        const closeDist = Math.max(0.45, dist * 0.56);
        const pos: [number, number, number] =
          surface === 'pared'
            ? [baseTarget.x + closeDist * 0.32, baseTarget.y + closeDist * 0.08, baseTarget.z + closeDist * 0.94]
            : surface === 'techo'
              ? [baseTarget.x + closeDist * 0.55, baseTarget.y - closeDist * 0.36, baseTarget.z + closeDist * 0.76]
              : [baseTarget.x + closeDist * 0.52, baseTarget.y + closeDist * 0.26, baseTarget.z + closeDist * 0.82];
        return {
          position: pos,
          target: [baseTarget.x, baseTarget.y, baseTarget.z],
          fov,
          minDistance: Math.max(0.18, radius * 0.45),
          maxDistance: Math.max(3.6, radius * 9.0),
          maxPolarAngle: surface === 'techo' ? Math.PI * 0.86 : Math.PI * 0.62,
        };
      }

      if (surface === 'pared') {
        // Always view from +Z so the vertical brick wall never occludes the gecko!
        const pos: [number, number, number] =
          view === 'lateral'
            ? [baseTarget.x + dist * 0.72, baseTarget.y + dist * 0.14, baseTarget.z + dist * 0.74]
            : view === 'frontal'
              ? [baseTarget.x, baseTarget.y + dist * 0.08, baseTarget.z + dist * 1.0]
              : view === 'superior'
                ? [baseTarget.x + dist * 0.2, baseTarget.y + dist * 0.64, baseTarget.z + dist * 0.78]
                : [baseTarget.x + dist * 0.44, baseTarget.y + dist * 0.16, baseTarget.z + dist * 0.92];
        return {
          position: pos,
          target: [baseTarget.x, baseTarget.y, baseTarget.z],
          fov,
          minDistance: Math.max(0.24, radius * 0.55),
          maxDistance: Math.max(4.0, radius * 9.0),
          maxPolarAngle: Math.PI * 0.62,
        };
      }

      if (surface === 'techo') {
        const pos: [number, number, number] =
          view === 'lateral'
            ? [baseTarget.x + dist * 0.94, baseTarget.y - dist * 0.34, baseTarget.z + dist * 0.14]
            : view === 'frontal'
              ? [baseTarget.x, baseTarget.y - dist * 0.32, baseTarget.z + dist * 0.96]
              : [baseTarget.x + dist * 0.66, baseTarget.y - dist * 0.36, baseTarget.z + dist * 0.68];
        return {
          position: pos,
          target: [baseTarget.x, baseTarget.y, baseTarget.z],
          fov,
          minDistance: Math.max(0.24, radius * 0.55),
          maxDistance: Math.max(4.0, radius * 9.0),
          maxPolarAngle: Math.PI * 0.88,
        };
      }

      let pos: [number, number, number];
      switch (view) {
        case 'lateral':
          pos = [baseTarget.x + dist * 0.96, baseTarget.y + dist * 0.26, baseTarget.z + dist * 0.18];
          break;
        case 'frontal':
          pos = [baseTarget.x + dist * 0.08, baseTarget.y + dist * 0.26, baseTarget.z + dist * 0.98];
          break;
        case 'superior':
          pos = [baseTarget.x + dist * 0.18, baseTarget.y + dist * 0.96, baseTarget.z + dist * 0.34];
          break;
        case 'tres_cuartos':
        default:
          pos = [baseTarget.x + dist * 0.72, baseTarget.y + dist * 0.38, baseTarget.z + dist * 0.74];
          break;
      }

      return {
        position: pos,
        target: [baseTarget.x, baseTarget.y, baseTarget.z],
        fov,
        minDistance: Math.max(0.24, radius * 0.55),
        maxDistance: Math.max(4.5, radius * 9.5),
        maxPolarAngle: Math.PI * 0.56,
      };
    };

    const createScenarioPerchStand = (
      surface: 'rama' | 'percha',
      barRadius: number,
      heightY: number
    ): THREE.Group => {
      const g = new THREE.Group();
      const woodMat = new THREE.MeshToonMaterial({
        color: surface === 'rama' ? 0x6f4a2e : 0x9c7248,
      });
      const baseMat = new THREE.MeshToonMaterial({ color: 0x3f434a });
      const barGeo = new THREE.CylinderGeometry(
        Math.max(0.014, barRadius * 0.85),
        Math.max(0.018, barRadius),
        0.52,
        8
      );
      const bar = new THREE.Mesh(barGeo, woodMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, -barRadius * 0.85, 0);
      g.add(bar);

      const postH = Math.max(0.25, heightY);
      const postGeo = new THREE.CylinderGeometry(0.022, 0.032, postH, 8);
      const post = new THREE.Mesh(postGeo, surface === 'rama' ? woodMat : baseMat);
      post.position.set(0, -barRadius - postH * 0.5, 0);
      g.add(post);

      const footGeo = new THREE.CylinderGeometry(0.14, 0.17, 0.04, 10);
      const foot = new THREE.Mesh(footGeo, baseMat);
      foot.position.set(0, -heightY + 0.02, 0);
      g.add(foot);
      return g;
    };

    let currentVideoStage: VideoStageId = videoStage;
    let activeVideoStageContext: VideoShotStageContext | undefined = videoStageContext;
    let activeVideoShowAnatomyLabels = true;
    let isVideoExporting = false;
    let lastVideoExportTimeSec = 0;
    const exportCamera = new THREE.PerspectiveCamera(42, 16 / 9, 0.08, 180);

    const HISTORICAL_VIDEO_STAGE_SET = new Set<VideoStageId>([
      'constantinopla',
      'foro_romano',
      'campamento_legiones',
      'construccion_historica',
      'bano_moderno',
      'puerto_comercial',
      'mapa_mediterraneo',
      'tesoro_jabon',
      'consejo_imperial',
    ]);

    const resolveEffectiveAnimalMode = (): AnimalCreatorMode => {
      if (currentSection === 'video') {
        const override = activeVideoStageContext?.animalMode;
        if (override && override !== 'actual') {
          return override as AnimalCreatorMode;
        }
      }
      return currentAnimalCreatorMode;
    };

    const isHistoricalActive = () =>
      currentSection === 'historia' ||
      (currentSection === 'video' && HISTORICAL_VIDEO_STAGE_SET.has(currentVideoStage));
    const resolveHistoricalScenario = (): HistoricalScenarioId => {
      if (currentSection === 'video') {
        if (currentVideoStage === 'puerto_comercial') return 'constantinopla';
        if (isHistoricalScenarioId(currentVideoStage)) return currentVideoStage;
      }
      return isHistoricalScenarioId(currentScenario) ? currentScenario : 'constantinopla';
    };
    const isHouseActive = () =>
      (currentSection === 'casa' && currentScenario === 'casa') ||
      (currentSection === 'video' && currentVideoStage === 'casa');
    const isTrainActive = () =>
      (currentSection === 'casa' && currentScenario === 'ultimo_tren') ||
      (currentSection === 'video' && currentVideoStage === 'ultimo_tren');
    const isAnimaActive = () =>
      currentSection === 'personajes' ||
      (currentSection === 'video' && currentVideoStage === 'personajes');
    const isCreatorActive = () =>
      currentSection === 'creador' ||
      (currentSection === 'video' && currentVideoStage === 'creador');
    const isAnimalsActive = () =>
      currentSection === 'animales' ||
      (currentSection === 'video' && currentVideoStage === 'animales');
    const isFlightActive = () =>
      currentSection === 'vuelo' ||
      (currentSection === 'video' && currentVideoStage === 'vuelo');
    const isLocomotionActive = () => currentSection === 'locomocion';
    const isCreaturesActive = () =>
      currentSection === 'criaturas' ||
      (currentSection === 'video' && currentVideoStage === 'criaturas');
    const isAnatomyActive = () =>
      currentSection === 'anatomia' ||
      (currentSection === 'video' && isAnatomyVideoStage(currentVideoStage));
    const isVideoPropsActive = () =>
      currentSection === 'video' && currentVideoStage === 'objetos';
    const isVestidorPedroActive = () =>
      currentSection === 'vestidor' && currentVestidorTargetId === 'pedro';
    const isVestidorCustomActive = () =>
      currentSection === 'vestidor' && currentVestidorTargetId !== 'pedro';
    const isPedroStageActive = () =>
      currentSection === 'pedro' ||
      currentSection === 'cara_voz' ||
      isVestidorPedroActive() ||
      isHouseActive() ||
      isTrainActive() ||
      (currentSection === 'video' && currentVideoStage === 'pedro');

    let currentFacialLab: FacialLabViewportState | null = facialLabState ?? null;
    let facialLabPlayheadSec = facialLabState?.playheadSec ?? 0;
    let facialLabIdleTimeSec = 0;
    let facialLabLastSyncMs = 0;
    let facialLabLastSeekNonce = facialLabState?.seekNonce ?? 0;
    let facialLabManualBlinkNonce = facialLabState?.manualBlinkTrigger.nonce ?? 0;
    let facialLabManualBlinkElapsed = -1;
    let facialLabManualBlinkSide: 'ambos' | 'izq' | 'der' = 'ambos';
    let facialLabGestureNonce = facialLabState?.activeGesturePreview?.nonce ?? 0;
    let facialLabGestureElapsed = 0;
    const _labHeadPosA = new THREE.Vector3();
    const _labHeadPosB = new THREE.Vector3();
    const _labNeutralState = createNeutralUniversalFacialState();

    // Avian Flight Engine 1.0 runtime (zero geometry rebuild during flight!)
    let flightBirdRig: BirdRigHandle | null = null;
    let flightBirdStructureSig = '';
    let currentFlightConfig: BirdFlightConfig | null = flightConfig ?? null;
    let currentFlightBirdConfig: BirdConfig | null = flightBirdConfig ?? null;
    let currentFlightPlaying = flightPlaying;
    let currentFlightSlowMo: 1 | 0.5 | 0.25 = flightSlowMo;
    let currentFlightCameraMode: FlightCameraMode = flightCameraMode;
    let currentFlightShowTrajectory = flightShowTrajectory;
    let currentFlightShowJoints = flightShowJoints;
    let currentFlightSelectedWpId: string | null = selectedFlightWaypointId;
    let compiledFlight: CompiledFlightTrajectory | null = currentFlightConfig
      ? compileFlightTrajectory(currentFlightConfig)
      : null;
    let autonomousFlightRt: AutonomousFlightRuntime | null = currentFlightConfig
      ? createAutonomousFlightRuntime(currentFlightConfig)
      : null;
    let flightSimTimeSec = 0;
    let flightLastTelemetryMs = 0;
    let flightLastEmittedState = '';
    let flightPrevConfigKey = currentFlightConfig
      ? `${currentFlightConfig.id}|${currentFlightConfig.environment}|${currentFlightConfig.species}`
      : '';
    let flightPrevAutoMode = currentFlightConfig?.autonomousMode ?? 'ninguno';
    let flightLastSample: EvaluatedFlightSample | null = null;
    const _flightBirdPos = new THREE.Vector3();
    const _flightCamTarget = new THREE.Vector3();
    const _flightCamDelta = new THREE.Vector3();

    const ensureFlightBirdRig = (cfg: BirdConfig): BirdRigHandle => {
      const nextSig = getBirdStructureKey(cfg);
      if (flightBirdRig && nextSig === flightBirdStructureSig) {
        flightBirdRig.updateAppearance(cfg);
        flightBirdRig.setJointMarkersVisible(currentFlightShowJoints);
        return flightBirdRig;
      }
      if (flightBirdRig) {
        flightLabStage.group.remove(flightBirdRig.group);
        flightBirdRig.dispose();
        flightBirdRig = null;
      }
      const next = createBirdRig(cfg, {
        outline: true,
        previewMode: false,
        showPreviewPerch: false,
      });
      // Mild readability scale clamp for tiny species (e.g. colibrí, gorrión, pollito) in open 3D worlds
      const visScale = Math.min(2.6, Math.max(1.0, 0.34 / Math.max(0.08, next.proportions.totalHeight)));
      next.group.scale.setScalar(visScale);
      next.setJointMarkersVisible(currentFlightShowJoints);
      flightLabStage.group.add(next.group);
      flightBirdRig = next;
      flightBirdStructureSig = nextSig;
      return next;
    };

    const syncFlightTrajectoryOverlay = () => {
      if (!currentFlightConfig || !compiledFlight) {
        flightLabStage.updateTrajectoryOverlay([], [], false, null);
        return;
      }
      flightLabStage.setBosqueVisible(currentFlightConfig.environment === 'bosque');
      const showLine = currentFlightShowTrajectory && currentFlightConfig.autonomousMode === 'ninguno';
      flightLabStage.updateTrajectoryOverlay(
        compiledFlight.samplePolyline,
        currentFlightConfig.waypoints,
        showLine,
        currentFlightSelectedWpId
      );
    };

    // Historical Civilization Expansion Vol. 01 runtime (lazy-allocated per scenario)
    let currentBuiltInOutfits: Record<string, OutfitConfig | null> = builtInOutfits ?? {};
    let currentPedroOutfit: OutfitConfig | null = pedroOutfit;
    let pedroHistoricalOutfitApplied = false;
    let currentHistoricalState: HistoricalCivilizationStudioState =
      historicalStudioState ?? createDefaultHistoricalStudioState();
    let currentBathroomCamera: BathroomCameraId = bathroomCamera;
    let currentSelectedArchetypeId: HistoricalCharacterArchetypeId = selectedArchetypeId;
    let currentSelectedHistActorId: string = selectedHistoricalActorId;
    let currentActiveHistAction: HistoricalAnimationId = activeHistoricalAction;
    let currentHistActionPlaying: boolean = historicalActionPlaying;
    let histTimeSec = isSoftwareGl ? 0.55 : 0;

    let constHandle: ConstantinopleHandle | null = null;
    let forumHandle: RomanForumHandle | null = null;
    let campHandle: LegionCampHandle | null = null;
    let constructionHandle: ProgressiveConstructionHandle | null = null;
    let constructionLoadedPreset = '';
    let bathroomHandle: ModernBathroomHandle | null = null;
    let medMapHandle: MediterraneanMapHandle | null = null;
    let soapTreasureHandle: SoapTreasureHandle | null = null;
    let councilHandle: ImperialCouncilHandle | null = null;
    let dirtyFaceOverlay: THREE.Group | null = null;
    let crowdSystem: CrowdSystemHandle | null = null;
    let historicalHeroHandle: AnimaCharacterHandle | null = null;
    let historicalHeroSig = '';

    const ensureDirtyFaceOverlay = (): THREE.Group => {
      if (dirtyFaceOverlay) return dirtyFaceOverlay;
      const g = new THREE.Group();
      g.name = 'BathroomDirtyFaceSmudges';
      const smudgeMat = new THREE.MeshStandardMaterial({
        color: '#6e523a',
        roughness: 0.95,
        metalness: 0.0,
        transparent: true,
        opacity: 0.56,
      });
      // Subtle cheek & forehead dust smudges positioned relative to BATHROOM_ACTOR_SPOT (Daniel facing -Z)
      const spots: [number, number, number, number, number][] = [
        [0.058, 1.495, 0.362, 0.024, 0.014],
        [-0.056, 1.485, 0.364, 0.022, 0.012],
        [0.022, 1.565, 0.362, 0.026, 0.010],
      ];
      for (const [sx, sy, sz, rx, ry] of spots) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(rx, ry, 0.008), smudgeMat);
        m.position.set(sx, sy, sz);
        g.add(m);
      }
      historicalStage.add(g);
      dirtyFaceOverlay = g;
      return g;
    };

    const resolveEffectiveHistoricalArchetype = (): HistoricalCharacterArchetypeId => {
      if (currentSection === 'video' && activeVideoStageContext?.historicalArchetype) {
        const match = HISTORICAL_ARCHETYPES.find(
          (a) => a.id === activeVideoStageContext?.historicalArchetype
        );
        if (match) return match.id;
      }
      return currentSelectedArchetypeId;
    };

    const resolveEffectiveHistoricalAction = (): HistoricalAnimationId => {
      if (currentSection === 'video' && activeVideoStageContext?.historicalAction) {
        return activeVideoStageContext.historicalAction as HistoricalAnimationId;
      }
      if (resolveHistoricalScenario() === 'bano_moderno') {
        return currentHistoricalState.bathroom.activeAction;
      }
      return currentActiveHistAction;
    };

    const resolveEffectiveHistoricalActorId = (): string => {
      const scenarioId = resolveHistoricalScenario();
      if (scenarioId === 'bano_moderno') {
        return currentHistoricalState.bathroom.actorCharacterId;
      }
      if (currentSection === 'video' && activeVideoStageContext?.historicalArchetype) {
        const arch = HISTORICAL_ARCHETYPES.find(
          (a) => a.id === activeVideoStageContext?.historicalArchetype
        );
        if (arch) return arch.recommendedBaseCharacterId;
      }
      return currentSelectedHistActorId || 'daniel';
    };

    const resolveEffectiveConstantinopleState = () => {
      const base = currentHistoricalState.constantinople;
      if (currentSection !== 'video') return base;
      const overrideList = activeVideoStageContext?.constantinopleSectors;
      const sectors: Record<ConstantinopleSectorId, boolean> =
        overrideList && overrideList.length > 0
          ? {
              murallas: overrideList.includes('murallas'),
              ciudad_interior: overrideList.includes('ciudad_interior'),
              puerto_comercial: overrideList.includes('puerto_comercial'),
              monumental: overrideList.includes('monumental'),
            }
          : currentVideoStage === 'puerto_comercial'
            ? {
                murallas: true,
                ciudad_interior: false,
                puerto_comercial: true,
                monumental: false,
              }
            : { ...base.sectors };
      return { ...base, sectors, seaWaveMotion: true };
    };

    const resolveEffectiveCrowdConfig = (): CrowdGeneratorConfig => {
      const base = currentHistoricalState.crowd;
      if (currentSection === 'video' && activeVideoStageContext?.crowdPreset) {
        const preset = CROWD_PRESETS.find((p) => p.id === activeVideoStageContext?.crowdPreset);
        if (preset) {
          const requestedCount =
            typeof activeVideoStageContext.crowdCount === 'number'
              ? activeVideoStageContext.crowdCount
              : Math.min(base.count || preset.count, 16);
          return {
            ...base,
            enabled: true,
            presetId: preset.id as CrowdPresetId,
            archetypeId: preset.archetypeId,
            count: requestedCount,
            rows: preset.rows,
            columns: Math.max(preset.columns, Math.ceil(requestedCount / Math.max(1, preset.rows))),
            spacingMeters: preset.spacingMeters,
            animationId: preset.animationId,
          };
        }
      }
      return base;
    };

    const getHistoricalPlacement = (scenarioId: HistoricalScenarioId) => {
      switch (scenarioId) {
        case 'constantinopla': {
          const effConst = resolveEffectiveConstantinopleState();
          const portOnly =
            currentVideoStage === 'puerto_comercial' ||
            (effConst.sectors.puerto_comercial && !effConst.sectors.ciudad_interior);
          return {
            heroPos: portOnly ? ([8.4, 1.23, 7.0] as [number, number, number]) : ([1.6, 0.06, 5.4] as [number, number, number]),
            heroYaw: portOnly ? Math.PI * 0.15 : 0.25,
            crowdPos: portOnly ? ([12.2, 1.23, 6.8] as [number, number, number]) : ([4.6, 0.06, 6.2] as [number, number, number]),
          };
        }
        case 'foro_romano':
          return {
            heroPos: [-0.4, 0.06, 1.8] as [number, number, number],
            heroYaw: 0.18,
            // Place citizens gathered in left plaza clear of Rostra hero sightline
            crowdPos: [-5.4, 0.06, 6.2] as [number, number, number],
          };
        case 'campamento_legiones':
          return {
            heroPos: [0.35, 0.03, 5.4] as [number, number, number],
            heroYaw: 0,
            crowdPos: [0, 0.03, -0.6] as [number, number, number],
          };
        case 'construccion_historica':
          return {
            heroPos: [3.2, 0.02, 4.4] as [number, number, number],
            heroYaw: -0.35,
            crowdPos: [-1.8, 0.02, 5.8] as [number, number, number],
          };
        case 'bano_moderno':
          return {
            heroPos: [BATHROOM_ACTOR_SPOT.x, BATHROOM_ACTOR_SPOT.y, BATHROOM_ACTOR_SPOT.z] as [number, number, number],
            heroYaw: BATHROOM_ACTOR_SPOT.yaw,
            crowdPos: [0, 0, 0] as [number, number, number],
          };
      }
    };

    const disposeHistoricalSubHandles = (keepScenario?: HistoricalScenarioId) => {
      if (keepScenario !== 'constantinopla' && constHandle) {
        historicalStage.remove(constHandle.group);
        constHandle.dispose();
        constHandle = null;
      }
      if (keepScenario !== 'foro_romano' && forumHandle) {
        historicalStage.remove(forumHandle.group);
        forumHandle.dispose();
        forumHandle = null;
      }
      if (keepScenario !== 'campamento_legiones' && campHandle) {
        historicalStage.remove(campHandle.group);
        campHandle.dispose();
        campHandle = null;
      }
      if (keepScenario !== 'construccion_historica' && constructionHandle) {
        historicalStage.remove(constructionHandle.group);
        constructionHandle.dispose();
        constructionHandle = null;
        constructionLoadedPreset = '';
      }
      if (keepScenario !== 'bano_moderno' && bathroomHandle) {
        historicalStage.remove(bathroomHandle.group);
        bathroomHandle.dispose();
        bathroomHandle = null;
      }
      if (!keepScenario) {
        if (medMapHandle) {
          historicalStage.remove(medMapHandle.group);
          medMapHandle.dispose();
          medMapHandle = null;
        }
        if (soapTreasureHandle) {
          historicalStage.remove(soapTreasureHandle.group);
          soapTreasureHandle.dispose();
          soapTreasureHandle = null;
        }
        if (councilHandle) {
          historicalStage.remove(councilHandle.group);
          councilHandle.dispose();
          councilHandle = null;
        }
        if (dirtyFaceOverlay) {
          historicalStage.remove(dirtyFaceOverlay);
          dirtyFaceOverlay.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.geometry.dispose();
              if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
              else obj.material.dispose();
            }
          });
          dirtyFaceOverlay = null;
        }
      }
    };

    const ensureHistoricalHeroHandle = (
      actorId: string,
      archetypeId: HistoricalCharacterArchetypeId,
      scenarioId: HistoricalScenarioId
    ): AnimaCharacterHandle | null => {
      if (actorId === 'pedro') {
        if (historicalHeroHandle) {
          historicalHeroHandle.group.visible = false;
        }
        return null;
      }

      const isBuiltInTarget =
        actorId === 'daniel' ||
        actorId === 'elena-adult-f' ||
        actorId === 'leo' ||
        actorId === 'rosa';
      const customMatch = !isBuiltInTarget
        ? loadCustomCharacters().find((c) => c.id === actorId)
        : undefined;
      const builtInId: 'daniel' | 'elena-adult-f' | 'leo' | 'rosa' = isBuiltInTarget
        ? actorId
        : 'daniel';

      const archMeta =
        HISTORICAL_ARCHETYPES.find((a) => a.id === archetypeId) ?? HISTORICAL_ARCHETYPES[0];
      const targetOutfit: OutfitConfig | null =
        scenarioId === 'bano_moderno'
          ? (currentBuiltInOutfits[actorId] ?? customMatch?.outfit ?? null)
          : createOutfitFromHistoricalPreset(archMeta.uniformPresetId);

      const outfitSig = targetOutfit
        ? `${targetOutfit.id}:${targetOutfit.updatedAt}:${targetOutfit.professionPresetId ?? ''}`
        : 'none';
      const nextSig = `${actorId}|${scenarioId}|${archetypeId}|${outfitSig}`;
      const bodyKey = customMatch
        ? `custom:${actorId}|${JSON.stringify(customMatch.body)}|${JSON.stringify(customMatch.hair)}`
        : `builtin:${builtInId}`;

      if (!historicalHeroHandle || !historicalHeroSig.startsWith(bodyKey)) {
        if (historicalHeroHandle) {
          historicalStage.remove(historicalHeroHandle.group);
          historicalHeroHandle.dispose();
          historicalHeroHandle = null;
        }
        const created = customMatch
          ? createCharacterFromConfig(
              { ...customMatch, outfit: targetOutfit ?? undefined },
              {
                outline: false,
                action: 'idle',
                castShadow: !isSoftwareGl && currentHistoricalState.shadowsEnabled,
              }
            )
          : createAnimaCharacter(builtInId, {
              outline: false,
              action: 'idle',
              castShadow: !isSoftwareGl && currentHistoricalState.shadowsEnabled,
            });
        if (!customMatch) {
          created.setOutfit?.(targetOutfit);
        }
        historicalStage.add(created.group);
        historicalHeroHandle = created;
        historicalHeroSig = `${bodyKey}|${nextSig}`;
      } else if (historicalHeroSig !== `${bodyKey}|${nextSig}`) {
        historicalHeroHandle.setOutfit?.(targetOutfit);
        historicalHeroSig = `${bodyKey}|${nextSig}`;
      }

      historicalHeroHandle.group.visible = true;
      return historicalHeroHandle;
    };

    const syncAndStepHistoricalStage = (timeSec: number, shotProgress = 0) => {
      const shadowsOn = !isSoftwareGl && currentHistoricalState.shadowsEnabled;

      // Dedicated permanent cinematic vignette stages (Mediterranean Map, Soap Treasure Chest, Imperial Council)
      const isVignetteStage =
        currentSection === 'video' &&
        (currentVideoStage === 'mapa_mediterraneo' ||
          currentVideoStage === 'tesoro_jabon' ||
          currentVideoStage === 'consejo_imperial');

      if (isVignetteStage) {
        if (constHandle) constHandle.group.visible = false;
        if (forumHandle) forumHandle.group.visible = false;
        if (campHandle) campHandle.group.visible = false;
        if (constructionHandle) constructionHandle.group.visible = false;
        if (bathroomHandle) bathroomHandle.group.visible = false;
        if (crowdSystem) crowdSystem.group.visible = false;
        if (historicalHeroHandle) historicalHeroHandle.group.visible = false;
        if (dirtyFaceOverlay) dirtyFaceOverlay.visible = false;
        pedroAsset.group.visible = false;

        if (medMapHandle) medMapHandle.group.visible = currentVideoStage === 'mapa_mediterraneo';
        if (soapTreasureHandle) soapTreasureHandle.group.visible = currentVideoStage === 'tesoro_jabon';
        if (councilHandle) councilHandle.group.visible = currentVideoStage === 'consejo_imperial';

        if (currentVideoStage === 'mapa_mediterraneo') {
          if (!medMapHandle) {
            medMapHandle = createMediterraneanMapScene(shadowsOn);
            historicalStage.add(medMapHandle.group);
          }
          medMapHandle.group.visible = true;
          medMapHandle.update(timeSec);
        } else if (currentVideoStage === 'tesoro_jabon') {
          if (!soapTreasureHandle) {
            soapTreasureHandle = createSoapTreasureScene(shadowsOn);
            historicalStage.add(soapTreasureHandle.group);
          }
          soapTreasureHandle.group.visible = true;
          const openStart = activeVideoStageContext?.chestOpenProgressStart ?? 0.25;
          const openEnd = activeVideoStageContext?.chestOpenProgressEnd ?? 1.0;
          const openP = openStart + (openEnd - openStart) * Math.max(0, Math.min(1, shotProgress));
          soapTreasureHandle.update(timeSec, openP, Boolean(activeVideoStageContext?.soapSpotlightMode));
        } else if (currentVideoStage === 'consejo_imperial') {
          if (!councilHandle) {
            councilHandle = createImperialCouncilScene(shadowsOn);
            historicalStage.add(councilHandle.group);
          }
          councilHandle.group.visible = true;
          councilHandle.update(timeSec, activeVideoStageContext?.councilMode ?? 'diplomacia');
        }
        return;
      }

      if (medMapHandle) medMapHandle.group.visible = false;
      if (soapTreasureHandle) soapTreasureHandle.group.visible = false;
      if (councilHandle) councilHandle.group.visible = false;

      const scenarioId = resolveHistoricalScenario();

      if (currentSection !== 'video') {
        disposeHistoricalSubHandles(scenarioId);
      } else {
        if (constHandle) constHandle.group.visible = scenarioId === 'constantinopla';
        if (forumHandle) forumHandle.group.visible = scenarioId === 'foro_romano';
        if (campHandle) campHandle.group.visible = scenarioId === 'campamento_legiones';
        if (constructionHandle) constructionHandle.group.visible = scenarioId === 'construccion_historica';
        if (bathroomHandle) bathroomHandle.group.visible = scenarioId === 'bano_moderno';
      }

      if (scenarioId === 'constantinopla') {
        if (!constHandle) {
          constHandle = createConstantinopleScene(shadowsOn);
          historicalStage.add(constHandle.group);
        }
        constHandle.group.visible = true;
        let effNaval = currentHistoricalState.naval;
        if (
          currentSection === 'video' &&
          typeof activeVideoStageContext?.shipProgressStart === 'number' &&
          typeof activeVideoStageContext?.shipProgressEnd === 'number'
        ) {
          const sp =
            activeVideoStageContext.shipProgressStart +
            (activeVideoStageContext.shipProgressEnd - activeVideoStageContext.shipProgressStart) *
              Math.max(0, Math.min(1, shotProgress));
          effNaval = { ...effNaval, playing: false, shipProgress: sp };
        }
        constHandle.update(timeSec, resolveEffectiveConstantinopleState(), effNaval);
      } else if (scenarioId === 'foro_romano') {
        if (!forumHandle) {
          forumHandle = createRomanForumScene(shadowsOn);
          historicalStage.add(forumHandle.group);
        }
        forumHandle.group.visible = true;
        forumHandle.update(timeSec);
      } else if (scenarioId === 'campamento_legiones') {
        if (!campHandle) {
          campHandle = createLegionCampScene(shadowsOn);
          historicalStage.add(campHandle.group);
        }
        campHandle.group.visible = true;
        campHandle.update(timeSec);
      } else if (scenarioId === 'construccion_historica') {
        const cState = currentHistoricalState.construction;
        if (!constructionHandle) {
          constructionHandle = createProgressiveConstructionScene(cState.presetId, shadowsOn);
          constructionLoadedPreset = cState.presetId;
          historicalStage.add(constructionHandle.group);
        } else if (constructionLoadedPreset !== cState.presetId) {
          constructionHandle.setPreset(cState.presetId);
          constructionLoadedPreset = cState.presetId;
        }
        constructionHandle.group.visible = true;
        let pct = cState.progressPct;
        if (currentSection === 'video') {
          if (
            typeof activeVideoStageContext?.constructionProgressStart === 'number' &&
            typeof activeVideoStageContext?.constructionProgressEnd === 'number'
          ) {
            pct =
              activeVideoStageContext.constructionProgressStart +
              (activeVideoStageContext.constructionProgressEnd -
                activeVideoStageContext.constructionProgressStart) *
                Math.max(0, Math.min(1, shotProgress));
          } else if (typeof activeVideoStageContext?.constructionProgress === 'number') {
            pct = activeVideoStageContext.constructionProgress;
          }
        }
        constructionHandle.setProgress(pct, timeSec);
      } else if (scenarioId === 'bano_moderno') {
        if (!bathroomHandle) {
          bathroomHandle = createModernBathroomScene(shadowsOn);
          historicalStage.add(bathroomHandle.group);
        }
        bathroomHandle.group.visible = true;
        const bState = {
          ...currentHistoricalState.bathroom,
          faucetOpen:
            currentSection === 'video' && typeof activeVideoStageContext?.bathroomFaucetOn === 'boolean'
              ? activeVideoStageContext.bathroomFaucetOn
              : currentHistoricalState.bathroom.faucetOpen,
          waterSplashActive:
            currentSection === 'video' && typeof activeVideoStageContext?.bathroomWaterSplash === 'boolean'
              ? activeVideoStageContext.bathroomWaterSplash
              : currentHistoricalState.bathroom.waterSplashActive,
          soapFoamLevel:
            currentSection === 'video' && typeof activeVideoStageContext?.bathroomSoapFoam === 'number'
              ? activeVideoStageContext.bathroomSoapFoam
              : currentHistoricalState.bathroom.soapFoamLevel,
          comicSparkleEnabled:
            currentSection === 'video' && activeVideoStageContext?.disableComicSparkle
              ? false
              : currentHistoricalState.bathroom.comicSparkleEnabled,
          reflectionMode:
            currentSection === 'video' && activeVideoStageContext?.bathroomMirrorMode
              ? activeVideoStageContext.bathroomMirrorMode
              : currentHistoricalState.bathroom.reflectionMode,
        };
        bathroomHandle.setReflectionMode(bState.reflectionMode);
        bathroomHandle.update(timeSec, bState);
      }

      // Keep Daniel's face clean and artifact-free (avoid floating world-space boxes near neck)
      if (dirtyFaceOverlay) {
        dirtyFaceOverlay.visible = false;
      }

      const placement = getHistoricalPlacement(scenarioId);

      // Crowd / Formation system (shown in outdoor Roman/Byzantine scenarios when enabled)
      const crowdCfg = resolveEffectiveCrowdConfig();
      const showCrowd =
        scenarioId !== 'bano_moderno' &&
        (crowdCfg.enabled ||
          (currentSection === 'video' && Boolean(activeVideoStageContext?.crowdPreset)));
      if (showCrowd) {
        if (!crowdSystem) {
          crowdSystem = createCrowdSystem(false);
          historicalStage.add(crowdSystem.group);
        }
        crowdSystem.group.visible = true;
        crowdSystem.group.position.set(...placement.crowdPos);
        crowdSystem.configure(crowdCfg);
        crowdSystem.update(timeSec, crowdCfg);
      } else if (crowdSystem) {
        crowdSystem.group.visible = false;
      }

      // Hero actor (Pedro, Daniel, Elena, Leo, Rosa, or custom character)
      const actorId = resolveEffectiveHistoricalActorId();
      const archetypeId = resolveEffectiveHistoricalArchetype();
      const actionId = resolveEffectiveHistoricalAction();
      const heroHandle = ensureHistoricalHeroHandle(actorId, archetypeId, scenarioId);

      if (actorId === 'pedro') {
        pedroAsset.group.visible = true;
        pedroAsset.group.position.set(...placement.heroPos);
        pedroAsset.group.rotation.set(0, placement.heroYaw, 0);
        if (scenarioId !== 'bano_moderno') {
          const archMeta =
            HISTORICAL_ARCHETYPES.find((a) => a.id === archetypeId) ?? HISTORICAL_ARCHETYPES[0];
          pedroAsset.applyOutfit(createOutfitFromHistoricalPreset(archMeta.uniformPresetId));
          pedroHistoricalOutfitApplied = true;
        } else if (pedroHistoricalOutfitApplied) {
          pedroAsset.applyOutfit(currentPedroOutfit);
          pedroHistoricalOutfitApplied = false;
        }
        pedroAsset.applyHistoricalAction(actionId, timeSec);
      } else if (heroHandle) {
        heroHandle.group.position.set(...placement.heroPos);
        heroHandle.group.rotation.set(0, placement.heroYaw, 0);
        heroHandle.setHistoricalAction?.(actionId, timeSec);
      }
    };

    const getHistoricalCameraPose = () => {
      const scenarioId = resolveHistoricalScenario();
      if (scenarioId === 'constantinopla') {
        const camId = currentHistoricalState.constantinople.cameraView;
        return CONSTANTINOPLE_CAMERAS.find((c) => c.id === camId) ?? CONSTANTINOPLE_CAMERAS[0];
      }
      if (scenarioId === 'foro_romano') {
        const camId = currentHistoricalState.forumCamera;
        return ROMAN_FORUM_CAMERAS.find((c) => c.id === camId) ?? ROMAN_FORUM_CAMERAS[0];
      }
      if (scenarioId === 'campamento_legiones') {
        const camId = currentHistoricalState.campCamera;
        return LEGION_CAMP_CAMERAS.find((c) => c.id === camId) ?? LEGION_CAMP_CAMERAS[0];
      }
      if (scenarioId === 'construccion_historica') {
        const camId = currentHistoricalState.construction.cameraView;
        return CONSTRUCTION_CAMERAS.find((c) => c.id === camId) ?? CONSTRUCTION_CAMERAS[0];
      }
      return BATHROOM_CAMERAS.find((c) => c.id === currentBathroomCamera) ?? BATHROOM_CAMERAS[0];
    };

    const applyHistoricalCamera = (instant = false) => {
      if (currentSection !== 'historia') return;
      const pose = getHistoricalCameraPose();
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const scenarioId = resolveHistoricalScenario();
      const isInterior = scenarioId === 'bano_moderno';
      houseControls.minDistance = isInterior ? 0.45 : 1.6;
      houseControls.maxDistance = isInterior ? 6.5 : 85;
      houseControls.minPolarAngle = 0.08;
      houseControls.maxPolarAngle = Math.PI * 0.49;

      if (instant || isSoftwareGl) {
        houseTransition.active = false;
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
        if (isSoftwareGl) {
          bathroomHandle?.renderMirrorIfNeeded(renderer, scene, houseCamera);
          renderer.render(scene, houseCamera);
        }
      } else {
        houseTransition.targetPos.set(...pose.position);
        houseTransition.targetLookAt.set(...pose.target);
        houseTransition.targetFov = pose.fov;
        houseTransition.active = true;
      }
      lastFrameTime = performance.now();
      requestRender();
    };

    const applyFlightCameraPreset = (instant = true) => {
      if (!currentFlightConfig) return;
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const aspect = cw / ch;
      const isCompactAspect = aspect < 0.85;
      houseCamera.aspect = aspect;
      houseControls.minDistance = currentFlightConfig.species === 'colibri' ? 1.1 : 1.8;
      houseControls.maxDistance = 42;
      houseControls.minPolarAngle = 0.08;
      houseControls.maxPolarAngle = Math.PI * 0.49;

      const env = currentFlightConfig.environment;
      const sp = currentFlightConfig.species;
      const birdPos = flightLastSample
        ? flightLastSample.position
        : currentFlightConfig.takeoffPoint;

      let camPos: [number, number, number];
      let camTarget: [number, number, number];
      let fov = isCompactAspect ? 50 : 42;

      if (env === 'casa') {
        camPos = [16.4, 6.2, 6.8];
        camTarget = [8.8, 2.3, -0.3];
        fov = isCompactAspect ? 52 : 44;
      } else if (env === 'ultimo_tren') {
        camPos = [6.6, 5.8, 8.8];
        camTarget = [-1.0, 3.0, 0.8];
        fov = isCompactAspect ? 52 : 44;
      } else if (sp === 'colibri') {
        camPos = [birdPos[0] + 1.45, birdPos[1] + 0.35, birdPos[2] + 1.95];
        camTarget = [birdPos[0] + 0.16, birdPos[1] - 0.16, birdPos[2] - 0.12];
        fov = isCompactAspect ? 46 : 38;
      } else if (sp === 'gallina' || sp === 'gallo' || sp === 'pavo' || sp === 'pollito') {
        camPos = [0.2, 2.0, 4.8];
        camTarget = [0.0, 0.65, 0.0];
      } else if (sp === 'buho') {
        camPos = [-4.4, 4.1, 6.2];
        camTarget = [0.2, 1.9, 0.0];
      } else if (sp === 'guacamaya_roja' || sp === 'guacamaya_azul_amarilla' || sp === 'loro_amazonico') {
        camPos = [-0.4, 3.2, 6.4];
        camTarget = [0.0, 1.75, 0.0];
      } else if (currentFlightCameraMode === 'follow') {
        camPos = [birdPos[0] + 3.6, Math.max(1.8, birdPos[1] + 1.4), birdPos[2] + 4.8];
        camTarget = [birdPos[0], Math.max(0.6, birdPos[1] - 0.25), birdPos[2]];
      } else {
        camPos = [0.4, 6.2, 11.4];
        camTarget = [0.0, 2.3, 0.0];
      }

      if (instant || isSoftwareGl) {
        houseTransition.active = false;
        houseCamera.position.set(...camPos);
        houseControls.target.set(...camTarget);
        houseCamera.fov = fov;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
      } else {
        houseTransition.active = true;
        houseTransition.targetPos.set(...camPos);
        houseTransition.targetLookAt.set(...camTarget);
        houseTransition.targetFov = fov;
      }
      requestRender();
    };

    const evaluateAndApplyFlightFrame = (dtSec: number, advanceClock: boolean, nowMs: number) => {
      if (!currentFlightConfig || !currentFlightBirdConfig) return;
      if (!compiledFlight) {
        compiledFlight = compileFlightTrajectory(currentFlightConfig);
      }
      const rig = ensureFlightBirdRig(currentFlightBirdConfig);
      const isAuto = currentFlightConfig.autonomousMode !== 'ninguno';

      let sample: EvaluatedFlightSample;
      if (isAuto) {
        if (!autonomousFlightRt) {
          autonomousFlightRt = createAutonomousFlightRuntime(currentFlightConfig);
        }
        const effDt = advanceClock ? dtSec * currentFlightSlowMo : 0.001;
        sample = stepAutonomousFlight(autonomousFlightRt, currentFlightConfig, effDt);
        flightSimTimeSec = autonomousFlightRt.timeSec;
      } else {
        if (advanceClock) {
          flightSimTimeSec += dtSec * currentFlightSlowMo;
          const dur = Math.max(0.5, compiledFlight.totalDurationSec);
          if (currentFlightConfig.loop) {
            flightSimTimeSec = ((flightSimTimeSec % dur) + dur) % dur;
          } else if (flightSimTimeSec > dur) {
            flightSimTimeSec = dur;
          }
        }
        sample = evaluateBirdFlightAtTime(
          currentFlightConfig,
          flightSimTimeSec,
          undefined,
          compiledFlight
        );
      }

      flightLastSample = sample;
      _flightBirdPos.set(sample.position[0], sample.position[1], sample.position[2]);
      rig.group.position.copy(_flightBirdPos);
      rig.group.rotation.set(0, sample.yawRad, 0);

      const camDist = houseCamera.position.distanceTo(_flightBirdPos);
      const pose = computeBirdFlightPose(
        sample,
        currentFlightBirdConfig.species,
        flightSimTimeSec,
        camDist
      );
      rig.applyExternalPose(pose);

      // Smooth follow camera tracks bird while preserving user orbit angle
      if (currentFlightCameraMode === 'follow' && !houseTransition.active) {
        const yBias = container.clientHeight < 640 ? -0.18 : -0.14;
        _flightCamTarget.set(
          _flightBirdPos.x,
          Math.max(0.35, _flightBirdPos.y + yBias),
          _flightBirdPos.z
        );
        const alpha = isSoftwareGl ? 0.55 : 1 - Math.exp(-5.2 * Math.max(0.016, dtSec));
        _flightCamDelta.subVectors(_flightCamTarget, houseControls.target).multiplyScalar(alpha);
        houseControls.target.add(_flightCamDelta);
        houseCamera.position.add(_flightCamDelta);
      }

      if (viewportRootRef.current) {
        viewportRootRef.current.dataset.flightState = sample.state;
        viewportRootRef.current.dataset.flightAlt = sample.altitudeM.toFixed(2);
        viewportRootRef.current.dataset.flightSpeed = sample.speedMps.toFixed(2);
        viewportRootRef.current.dataset.flightTime = sample.timeSec.toFixed(2);
        viewportRootRef.current.dataset.flightEnv = currentFlightConfig.environment;
        viewportRootRef.current.dataset.flightJoints = currentFlightShowJoints ? 'true' : 'false';
      }

      if (nowMs - flightLastTelemetryMs > 110 || sample.state !== flightLastEmittedState) {
        flightLastTelemetryMs = nowMs;
        flightLastEmittedState = sample.state;
        onFlightTelemetryRef.current?.({
          state: sample.state,
          timeSec: sample.timeSec,
          durationSec: sample.effectiveDurationSec,
          altitudeM: sample.altitudeM,
          speedMps: sample.speedMps,
          landingValid: sample.landingValidation.valid,
          landingReason: sample.landingValidation.reason,
          avoidedObstacleCount: sample.avoidedObstacleCount,
        });
      }
    };

    const getOrCreateFacialLabChar = (characterId: string): AnimaCharacterHandle | null => {
      if (characterId === 'pedro') return null;
      let handle = facialLabCharCache.get(characterId);
      if (!handle) {
        const customCfg = currentFacialLab?.customCharacters.find((c) => c.id === characterId);
        handle = customCfg
          ? createCharacterFromConfig(customCfg, { outline: true, action: 'idle' })
          : createAnimaCharacter(characterId as AnimaCharacterId, { outline: true, action: 'idle' });
        handle.group.visible = false;
        facialLabStage.add(handle.group);
        facialLabCharCache.set(characterId, handle);
      }
      return handle;
    };

    const getVisibleFacialLabActors = (): readonly FacialAnimationConfig[] => {
      if (!currentFacialLab || currentFacialLab.actors.length === 0) return [];
      if (currentFacialLab.multiActorMode && currentFacialLab.actors.length >= 2) {
        return currentFacialLab.actors.slice(0, 2);
      }
      const idx = Math.min(currentFacialLab.activeActorIndex, currentFacialLab.actors.length - 1);
      return [currentFacialLab.actors[Math.max(0, idx)]];
    };

    const isPedroInFacialLab = () =>
      currentSection === 'laboratorio' &&
      getVisibleFacialLabActors().some((a) => a.characterId === 'pedro');

    const syncFacialLabActorsLayout = () => {
      const inLab = currentSection === 'laboratorio';
      facialLabStage.visible = inLab;
      for (const handle of facialLabCharCache.values()) {
        handle.group.visible = false;
      }
      if (!inLab) return;

      const visibleActors = getVisibleFacialLabActors();
      const twoActors = visibleActors.length >= 2;
      let pedroShownInLab = false;

      visibleActors.forEach((actor, idx) => {
        const slotX = twoActors ? (idx === 0 ? -0.42 : 0.42) : 0;
        const slotYaw = twoActors ? (idx === 0 ? 0.46 : -0.46) : 0;
        if (actor.characterId === 'pedro') {
          pedroShownInLab = true;
          pedroAsset.group.visible = true;
          pedroAsset.group.position.set(slotX, 0, 0);
          pedroAsset.group.rotation.set(0, slotYaw, 0);
          if (glbHandle) glbHandle.group.visible = false;
        } else {
          const handle = getOrCreateFacialLabChar(actor.characterId);
          if (handle) {
            handle.group.visible = true;
            handle.group.position.set(slotX, 0, 0);
            handle.group.rotation.set(0, slotYaw, 0);
          }
        }
      });

      if (!pedroShownInLab) {
        pedroAsset.group.visible = false;
        if (glbHandle) glbHandle.group.visible = false;
      }
      contactShadowMesh.visible = false;
    };

    const evaluateAndApplyFacialLab = (timeSec: number, idleSec: number) => {
      if (currentSection !== 'laboratorio' || !currentFacialLab) return;
      const visibleActors = getVisibleFacialLabActors();
      const twoActors = visibleActors.length >= 2;

      // Step 1: update body idle poses & world matrices so getHeadWorldPosition is exact
      const actorHandles: ({ kind: 'pedro' } | { kind: 'anima'; handle: AnimaCharacterHandle })[] = [];
      for (const actor of visibleActors) {
        if (actor.characterId === 'pedro') {
          const poseState = evaluatePedroPose(1, idleSec);
          pedroAsset.applyPose(poseState, false);
          pedroAsset.group.updateMatrixWorld(true);
          actorHandles.push({ kind: 'pedro' });
        } else {
          const handle = getOrCreateFacialLabChar(actor.characterId);
          if (handle) {
            handle.update(idleSec);
            handle.group.updateMatrixWorld(true);
            actorHandles.push({ kind: 'anima', handle });
          }
        }
      }

      // Compute head world positions for character-to-character gaze tracking
      const headPositions: [number, number, number][] = visibleActors.map((actor, idx) => {
        const entry = actorHandles[idx];
        const vec = idx === 0 ? _labHeadPosA : _labHeadPosB;
        if (entry?.kind === 'pedro') {
          pedroAsset.getHeadWorldPosition(vec);
          return [vec.x, vec.y, vec.z];
        }
        if (entry?.kind === 'anima' && entry.handle.getHeadWorldPosition) {
          entry.handle.getHeadWorldPosition(vec);
          return [vec.x, vec.y, vec.z];
        }
        const fallbackY = getCharacterHeadHeightMeters(
          actor.characterId,
          currentFacialLab?.customCharacters ?? []
        );
        const slotX = twoActors ? (idx === 0 ? -0.42 : 0.42) : 0;
        return [slotX, fallbackY, 0];
      });

      const activeIdx = Math.min(currentFacialLab.activeActorIndex, Math.max(0, visibleActors.length - 1));
      let activeEvaluatedJaw = 0;

      visibleActors.forEach((actor, idx) => {
        const entry = actorHandles[idx];
        if (!entry) return;

        let finalState = _labNeutralState;
        if (!currentFacialLab?.compareNeutral) {
          const slotYaw = twoActors ? (idx === 0 ? 0.46 : -0.46) : 0;
          const headWorld = headPositions[idx];

          let gazeTargetWorld: [number, number, number] | null = null;
          if (actor.gazeTarget.kind === 'camara') {
            gazeTargetWorld = [
              houseCamera.position.x,
              houseCamera.position.y,
              houseCamera.position.z,
            ];
          } else if (actor.gazeTarget.kind === 'personaje') {
            if (twoActors) {
              gazeTargetWorld = headPositions[idx === 0 ? 1 : 0];
            } else {
              gazeTargetWorld = [0.75, headWorld[1], 0.55];
            }
          } else if (actor.gazeTarget.kind === 'objeto') {
            gazeTargetWorld = [0.55, headWorld[1] - 0.16, 0.65];
          } else if (actor.gazeTarget.kind === 'escenario') {
            gazeTargetWorld = actor.gazeTarget.worldPosition ?? [-0.7, headWorld[1] + 0.14, 0.5];
          }

          const audioEntry = facialLabAudioRef?.current?.[actor.id];
          const isSelectedActor = !twoActors || idx === activeIdx;

          const resolvedGazeOverride = gazeTargetWorld
            ? computeGazeToWorldTarget(
                headWorld,
                slotYaw,
                gazeTargetWorld,
                actor.gazeTarget.headFollow
              )
            : null;

          const manualBlinkWeight =
            isSelectedActor && facialLabManualBlinkElapsed >= 0
              ? Math.sin(Math.min(1, facialLabManualBlinkElapsed / 0.19) * Math.PI)
              : 0;

          const liveGesture =
            isSelectedActor && currentFacialLab?.activeGesturePreview
              ? {
                  id: currentFacialLab.activeGesturePreview.gesture,
                  localTimeSec: facialLabGestureElapsed,
                  durationSec: currentFacialLab.activeGesturePreview.durationSec,
                  intensity: currentFacialLab.activeGesturePreview.intensity,
                  loop: currentFacialLab.activeGesturePreview.loop,
                }
              : null;

          const evaluated = evaluateFacialPerformanceAtTime(actor, timeSec, {
            audioTrack: audioEntry?.track ?? null,
            resolvedGazeOverride,
            liveBlinkWeight: facialLabManualBlinkSide === 'ambos' ? manualBlinkWeight : 0,
            liveGesture,
            compareNeutral: false,
          });
          finalState = evaluated.state;
          if (manualBlinkWeight > 0 && facialLabManualBlinkSide !== 'ambos') {
            finalState = { ...finalState };
            if (facialLabManualBlinkSide === 'izq') {
              finalState.eyeOpenL = Math.max(0, finalState.eyeOpenL * (1 - manualBlinkWeight));
            } else {
              finalState.eyeOpenR = Math.max(0, finalState.eyeOpenR * (1 - manualBlinkWeight));
            }
          }
        }

        if (idx === activeIdx) {
          activeEvaluatedJaw = finalState.jawOpen;
        }

        if (entry.kind === 'pedro') {
          pedroAsset.applyUniversalFacialState(finalState);
          pedroAsset.rig.joints.headPivot.rotation.x += finalState.headPitch;
          pedroAsset.rig.joints.headPivot.rotation.y += finalState.headYaw;
          pedroAsset.rig.joints.headPivot.rotation.z += finalState.headRoll;
        } else {
          entry.handle.setFacialState?.(finalState);
        }
      });

      if (viewportRootRef.current) {
        viewportRootRef.current.dataset.facialLabJaw = activeEvaluatedJaw.toFixed(2);
        viewportRootRef.current.dataset.facialLabTime = timeSec.toFixed(2);
      }
    };

    // Human Locomotion Engine 2.0 runtime (zero per-frame geometry rebuild, isolated actors)
    interface LocomotionActorSlot {
      pedro: PedroAsset | null;
      animaMap: Map<string, AnimaCharacterHandle>;
    }
    const locoPrimarySlot: LocomotionActorSlot = { pedro: null, animaMap: new Map() };
    const locoSecondarySlot: LocomotionActorSlot = { pedro: null, animaMap: new Map() };
    let locoCourseHandle: LocomotionTestStageHandle | null = null;
    let locoCourseIdLoaded: TestCourseId | null = null;
    let locoDebugPrimary: LocomotionDebugVisualizerHandle | null = null;
    let locoDebugSecondary: LocomotionDebugVisualizerHandle | null = null;
    let currentLocoConfig: LocomotionLabConfig | null = locomotionConfig ?? null;
    let currentLocoPlaying = locomotionPlaying;
    let currentLocoSlowMo: 1 | 0.5 | 0.25 = locomotionSlowMo;
    let locoSimTimeSec = isSoftwareGl ? 0.55 : 0;
    let locoLastTelemetryMs = 0;
    let locoPrevConfigSig = '';
    const locoLastRootPos = new THREE.Vector3(0, 0, 0);
    let locoHasLastRootPos = false;

    const ensureLocomotionCourse = (courseId: TestCourseId) => {
      if (locoCourseHandle && locoCourseIdLoaded === courseId) return locoCourseHandle;
      if (locoCourseHandle) {
        locomotionStage.remove(locoCourseHandle.group);
        locoCourseHandle.dispose();
        locoCourseHandle = null;
      }
      locoCourseHandle = buildLocomotionTestStage(courseId);
      locomotionStage.add(locoCourseHandle.group);
      locoCourseIdLoaded = courseId;
      return locoCourseHandle;
    };

    const ensureLocomotionDebugViz = () => {
      if (!locoDebugPrimary) {
        locoDebugPrimary = createLocomotionDebugVisualizer();
        locomotionStage.add(locoDebugPrimary.group);
      }
      if (!locoDebugSecondary) {
        locoDebugSecondary = createLocomotionDebugVisualizer();
        locomotionStage.add(locoDebugSecondary.group);
      }
    };

    const hideLocomotionSlot = (slot: LocomotionActorSlot) => {
      if (slot.pedro) slot.pedro.group.visible = false;
      for (const h of slot.animaMap.values()) {
        h.group.visible = false;
      }
    };

    const getOrCreateLocomotionActor = (
      slot: LocomotionActorSlot,
      characterId: string
    ): {
      kind: 'pedro';
      asset: PedroAsset;
      proportions: HumanProportions;
    } | {
      kind: 'anima';
      handle: AnimaCharacterHandle;
      proportions: HumanProportions;
    } => {
      hideLocomotionSlot(slot);
      if (characterId === 'pedro') {
        if (!slot.pedro) {
          slot.pedro = createPedroAsset(maxAniso);
          slot.pedro.group.visible = false;
          locomotionStage.add(slot.pedro.group);
        }
        slot.pedro.group.visible = true;
        return {
          kind: 'pedro',
          asset: slot.pedro,
          proportions: getBuiltInHumanProportions('pedro'),
        };
      }
      let handle = slot.animaMap.get(characterId);
      if (!handle) {
        handle = createAnimaCharacter(characterId as AnimaCharacterId, {
          outline: true,
          action: 'idle',
        });
        handle.group.visible = false;
        locomotionStage.add(handle.group);
        slot.animaMap.set(characterId, handle);
      }
      handle.group.visible = true;
      const proportions =
        handle.getLocomotionProportions?.() ?? getBuiltInHumanProportions(characterId);
      return { kind: 'anima', handle, proportions };
    };

    const applyLocomotionCameraPreset = (
      view: LocomotionCameraViewId,
      instant = true
    ) => {
      const cfg = currentLocoConfig;
      const isTwoActors = cfg !== null && cfg.compareMode !== 'v2_unico';
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const aspect = cw / ch;
      const isCompactAspect = aspect < 0.85;
      houseCamera.aspect = aspect;
      houseControls.minDistance = 0.85;
      houseControls.maxDistance = 16;
      houseControls.minPolarAngle = 0.08;
      houseControls.maxPolarAngle = Math.PI * 0.49;

      const anchorX = isTwoActors ? 0 : locoLastRootPos.x;
      const anchorY = locoLastRootPos.y + 0.38;
      const anchorZ = locoLastRootPos.z;
      const distMult = (isTwoActors ? 1.56 : 1.38) * (isCompactAspect ? 1.22 : 1.0);

      let ox = 2.35 * distMult;
      let oy = 0.78;
      let oz = 2.75 * distMult;
      if (view === 'frontal') {
        ox = 0;
        oy = 0.62;
        oz = 3.45 * distMult;
      } else if (view === 'lateral') {
        ox = 3.55 * distMult;
        oy = 0.54;
        oz = 0.14;
      } else if (view === 'posterior') {
        ox = 0;
        oy = 0.66;
        oz = -3.45 * distMult;
      }

      const fov = isCompactAspect ? 46 : 38;
      if (instant || isSoftwareGl) {
        houseTransition.active = false;
        houseCamera.position.set(anchorX + ox, Math.max(0.55, anchorY + oy), anchorZ + oz);
        houseControls.target.set(anchorX, anchorY, anchorZ);
        houseCamera.fov = fov;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
      } else {
        houseTransition.targetPos.set(anchorX + ox, Math.max(0.55, anchorY + oy), anchorZ + oz);
        houseTransition.targetLookAt.set(anchorX, anchorY, anchorZ);
        houseTransition.targetFov = fov;
        houseTransition.active = true;
      }
      requestRender();
    };

    const evaluateAndApplyLocomotionFrame = (
      dtSec: number,
      advanceClock: boolean,
      nowMs: number,
      forceTelemetry = false
    ) => {
      const cfg = currentLocoConfig;
      if (!cfg) return;
      ensureLocomotionCourse(cfg.courseId);
      ensureLocomotionDebugViz();

      if (advanceClock) {
        locoSimTimeSec += dtSec * currentLocoSlowMo;
        if (locoSimTimeSec > 3600) locoSimTimeSec -= 3600;
      }

      const isCompareV1V2 = cfg.compareMode === 'comparar_v1_v2';
      const isPairMode = cfg.compareMode === 'pareja_velocidades';

      const primaryActor = getOrCreateLocomotionActor(locoPrimarySlot, cfg.characterId);
      const primaryFrame = evaluateHumanLocomotionAt(cfg, primaryActor.proportions, locoSimTimeSec);
      const primaryOffsetX = isCompareV1V2 ? 0.58 : isPairMode ? -0.56 : 0;

      if (primaryActor.kind === 'pedro') {
        primaryActor.asset.applyLocomotionFrame(primaryFrame, {
          applyRootTransform: true,
          applyFacialLayer: true,
        });
        if (primaryOffsetX !== 0) {
          primaryActor.asset.group.position.x += primaryOffsetX;
        }
      } else {
        primaryActor.handle.applyLocomotionFrame?.(primaryFrame, {
          applyRootTransform: true,
          applyFacialLayer: true,
        });
        if (primaryOffsetX !== 0) {
          primaryActor.handle.group.position.x += primaryOffsetX;
        }
      }

      if (locoDebugPrimary) {
        locoDebugPrimary.group.visible = cfg.showJoints || cfg.showContacts;
        locoDebugPrimary.update(primaryFrame, cfg.showJoints, cfg.showContacts, primaryOffsetX);
      }

      if (isCompareV1V2) {
        const legacyActor = getOrCreateLocomotionActor(locoSecondarySlot, cfg.characterId);
        const legacyFrame = evaluateLegacyV1Frame(
          cfg.motionId,
          legacyActor.proportions,
          cfg.params,
          locoSimTimeSec
        );
        legacyFrame.rootPos.y = primaryFrame.rootPos.y;
        legacyFrame.rootPos.z = primaryFrame.rootPos.z;
        const legacyOffsetX = -0.58;
        if (legacyActor.kind === 'pedro') {
          legacyActor.asset.applyLocomotionFrame(legacyFrame, {
            applyRootTransform: true,
            applyFacialLayer: false,
          });
          legacyActor.asset.group.position.x += legacyOffsetX;
        } else {
          legacyActor.handle.applyLocomotionFrame?.(legacyFrame, {
            applyRootTransform: true,
            applyFacialLayer: false,
          });
          legacyActor.handle.group.position.x += legacyOffsetX;
        }
        if (locoDebugSecondary) {
          locoDebugSecondary.group.visible = cfg.showJoints || cfg.showContacts;
          locoDebugSecondary.update(legacyFrame, cfg.showJoints, cfg.showContacts, legacyOffsetX);
        }
      } else if (isPairMode) {
        const secCharId = cfg.secondaryCharacterId || 'elena-adult-f';
        const secActor = getOrCreateLocomotionActor(locoSecondarySlot, secCharId);
        const secConfig: LocomotionLabConfig = {
          ...cfg,
          characterId: secCharId,
          params: {
            ...cfg.params,
            speedScale: cfg.secondarySpeedScale,
          },
        };
        const secFrame = evaluateHumanLocomotionAt(secConfig, secActor.proportions, locoSimTimeSec);
        const secOffsetX = 0.56;
        if (secActor.kind === 'pedro') {
          secActor.asset.applyLocomotionFrame(secFrame, {
            applyRootTransform: true,
            applyFacialLayer: true,
          });
          secActor.asset.group.position.x += secOffsetX;
        } else {
          secActor.handle.applyLocomotionFrame?.(secFrame, {
            applyRootTransform: true,
            applyFacialLayer: true,
          });
          secActor.handle.group.position.x += secOffsetX;
        }
        if (locoDebugSecondary) {
          locoDebugSecondary.group.visible = cfg.showJoints || cfg.showContacts;
          locoDebugSecondary.update(secFrame, cfg.showJoints, cfg.showContacts, secOffsetX);
        }
      } else {
        hideLocomotionSlot(locoSecondarySlot);
        if (locoDebugSecondary) locoDebugSecondary.group.visible = false;
      }

      // Smoothly track root travel with camera without breaking user OrbitControls
      const trackX = isCompareV1V2 || isPairMode ? 0 : primaryFrame.rootPos.x;
      const trackY = primaryFrame.rootPos.y;
      const trackZ = primaryFrame.rootPos.z;
      if (locoHasLastRootPos && !houseTransition.active) {
        const dx = trackX - locoLastRootPos.x;
        const dy = (trackY - locoLastRootPos.y) * 0.55;
        const dz = trackZ - locoLastRootPos.z;
        const jumpSq = dx * dx + dy * dy + dz * dz;
        if (jumpSq > 1e-8) {
          houseCamera.position.x += dx;
          houseCamera.position.y = Math.max(0.45, houseCamera.position.y + dy);
          houseCamera.position.z += dz;
          houseControls.target.x += dx;
          houseControls.target.y += dy;
          houseControls.target.z += dz;
        }
      }
      locoLastRootPos.set(trackX, trackY, trackZ);
      locoHasLastRootPos = true;

      if (viewportRootRef.current) {
        setDatasetIfChanged(viewportRootRef.current, 'locomotionTime', locoSimTimeSec.toFixed(2));
        setDatasetIfChanged(viewportRootRef.current, 'locomotionPhase', primaryFrame.phaseLabel);
        setDatasetIfChanged(viewportRootRef.current, 'locomotionSpeed', primaryFrame.speedMs.toFixed(2));
        setDatasetIfChanged(
          viewportRootRef.current,
          'locomotionAirborne',
          primaryFrame.isAirborne ? 'true' : 'false'
        );
      }

      const telemetryIntervalMs = isMobileGpu ? 150 : 100;
      if (
        onLocomotionTelemetryRef.current &&
        (forceTelemetry || nowMs - locoLastTelemetryMs >= telemetryIntervalMs)
      ) {
        locoLastTelemetryMs = nowMs;
        onLocomotionTelemetryRef.current({
          timeSec: locoSimTimeSec,
          phaseLabel: primaryFrame.phaseLabel,
          speedMs: primaryFrame.speedMs,
          leftGrounded: primaryFrame.leftLeg.isGrounded,
          rightGrounded: primaryFrame.rightLeg.isGrounded,
          pelvisDropMm: Math.round(primaryFrame.pelvisDropMeters * 1000),
          isAirborne: primaryFrame.isAirborne,
        });
      }
    };

    const getActiveCamera = (): THREE.Camera =>
      currentSection === 'casa' ||
      currentSection === 'historia' ||
      currentSection === 'personajes' ||
      currentSection === 'creador' ||
      currentSection === 'animales' ||
      currentSection === 'criaturas' ||
      currentSection === 'anatomia' ||
      currentSection === 'vuelo' ||
      currentSection === 'locomocion' ||
      currentSection === 'vestidor' ||
      currentSection === 'laboratorio' ||
      currentSection === 'video'
        ? houseCamera
        : camera;

    // External GLB model state
    let glbHandle: PedroGlbHandle | null = null;
    let activeGlbLoadId = 0;
    let currentDisplayMode: PedroDisplayMode = pedroDisplayMode;
    let currentGlbClipIndex: number | null = activeGlbClipIndex;
    let currentGlbAnimPlaying = glbAnimPlaying;

    // Facial rig & audio lip-sync state inside the 3D loop (zero 60 Hz React re-renders)
    let currentExpression: FacialExpressionId = activeExpression;
    let currentManualOverrides: ManualFacialOverrides = { ...manualOverrides };
    let smoothedFaceState: PedroFacialState = createNeutralFacialState();
    let audioJawSmoother = createInitialJawSmootherState();
    let manualBlinkElapsed = -1;

    pedroAsset.applyPose(evaluatePedroPose(poseBlend, relaxedElapsedSec), false);
    pedroAsset.applyFacialState(smoothedFaceState);

    let rafId = 0;
    let timerId = 0;
    let idlePaceTimerId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let pageHidden = typeof document !== 'undefined' ? document.hidden : false;
    let lastFrameTime = performance.now();
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext | null;
      if (!gl || typeof gl.fenceSync !== 'function') {
        timerId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(cb, 80);
        }
      };
      timerId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed || isVideoExporting || pageHidden) return;
      if (idlePaceTimerId) {
        window.clearTimeout(idlePaceTimerId);
        idlePaceTimerId = 0;
      }
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      rafId = window.requestAnimationFrame((now) => {
        if (disposed || isVideoExporting || pageHidden) {
          renderBusy = false;
          return;
        }
        renderDirty = false;
        const frameStartMs = performance.now();

        const rawDt = Math.max(0.001, (now - lastFrameTime) / 1000);
        const dt = Math.min(isSoftwareGl ? 0.22 : 0.08, rawDt);
        lastFrameTime = now;

        let needsMoreFrames = false;
        let hasActiveMotion = false;
        let shadowSubjectChanged = false;

        if (isPedroStageActive()) {
          const prevBlend = poseBlend;
          poseBlend = stepPoseBlend(poseBlend, targetPose, dt);
          const isPoseTransitioning =
            Math.abs(poseBlend - (targetPose === 'relajado' ? 1 : 0)) > 1e-4;
          const isRelaxedActive = poseBlend > 0.01;

          if (isRelaxedActive) {
            relaxedElapsedSec += dt;
          } else {
            relaxedElapsedSec = 0;
          }

          const poseState = evaluatePedroPose(poseBlend, relaxedElapsedSec);
          if (currentSection === 'cara_voz') {
            // Keep head aligned cleanly to camera in Cara y voz close-ups so front & 3/4 views stay true
            poseState.head = [0, 0, 0];
          }
          if (isRelaxedActive || prevBlend !== poseBlend || currentSection === 'cara_voz') {
            pedroAsset.applyPose(poseState, false);
          }

          // Compute manual one-shot blink curve if user clicked "Parpadear"
          let manualBlinkPulse = 0;
          if (manualBlinkElapsed >= 0) {
            manualBlinkElapsed += dt;
            const totalBlinkDur = 0.24;
            if (manualBlinkElapsed >= totalBlinkDur) {
              manualBlinkElapsed = -1;
            } else {
              const half = totalBlinkDur * 0.5;
              const t =
                manualBlinkElapsed < half
                  ? manualBlinkElapsed / half
                  : 1 - (manualBlinkElapsed - half) / half;
              manualBlinkPulse = t * t * (3 - 2 * t);
              needsMoreFrames = true;
            }
          }

          // Step browser-side audio volume lip-sync smoother
          const audioBridge = audioLipSyncRef.current;
          const lipSyncStep = stepAudioLipSync(
            audioJawSmoother,
            audioBridge.track,
            audioBridge.getCurrentTime(),
            audioBridge.isPlaying,
            audioBridge.mouthIntensity,
            dt
          );
          audioJawSmoother = lipSyncStep.state;

          const combinedBlink = Math.max(poseState.blink, manualBlinkPulse);
          const targetFaceState = composeFacialState(
            currentExpression,
            currentManualOverrides,
            lipSyncStep.sample,
            combinedBlink
          );

          // Smooth exponential transition between expressions & visemes.
          // When audio lip-sync is active, its mouth channels (jawOpen, lipStretch, lipRound, upperLipLift)
          // are already smoothly filtered by stepAudioLipSync — avoid double-damping them so speech stays crisp
          // while expression channels (brows, smile, gaze) still transition smoothly mid-speech.
          const damped =
            isSoftwareGl && !audioBridge.isPlaying && manualBlinkElapsed < 0
              ? { ...targetFaceState }
              : dampFacialState(smoothedFaceState, targetFaceState, dt, 12.0);
          smoothedFaceState = lipSyncStep.sample.active
            ? {
                ...damped,
                jawOpen: targetFaceState.jawOpen,
                lipStretch: targetFaceState.lipStretch,
                lipRound: targetFaceState.lipRound,
                upperLipLift: targetFaceState.upperLipLift,
              }
            : damped;

          if (pedroAsset.group.visible) {
            pedroAsset.applyFacialState(smoothedFaceState);
          }

          let glbAnimStepped = false;
          if (glbHandle && glbHandle.group.visible) {
            if (currentGlbAnimPlaying && currentGlbClipIndex !== null) {
              glbAnimStepped = glbHandle.stepAnimation(dt);
            }
            glbHandle.applyFacialState(smoothedFaceState, currentSection === 'pedro');
          }

          if (viewportRootRef.current) {
            setDatasetIfChanged(
              viewportRootRef.current,
              'jawOpen',
              smoothedFaceState.jawOpen.toFixed(2)
            );
          }

          if (isRelaxedActive || prevBlend !== poseBlend || glbAnimStepped) {
            shadowSubjectChanged = true;
          }

          const pedroActiveMotion =
            isPoseTransitioning ||
            audioBridge.isPlaying ||
            lipSyncStep.sample.active ||
            glbAnimStepped ||
            manualBlinkElapsed >= 0 ||
            !isFacialStateSettled(smoothedFaceState, targetFaceState);

          if (pedroActiveMotion) {
            needsMoreFrames = true;
            hasActiveMotion = true;
          } else if (targetPose === 'relajado') {
            // Subtle idle breathing/blinking — runs at smooth paced rhythm on mobile GPUs
            needsMoreFrames = true;
          }

          if (isHouseActive() && houseHandle) {
            const houseAnimating = houseHandle.step(dt, isSoftwareGl);
            if (houseAnimating) {
              needsMoreFrames = true;
            }
            let anyCompanionVisible = false;
            for (const handle of houseCompanionCache.values()) {
              if (handle.group.visible) {
                anyCompanionVisible = true;
                break;
              }
            }
            if (anyCompanionVisible) {
              animaTimeSec += dt;
              for (const handle of houseCompanionCache.values()) {
                if (handle.group.visible) {
                  handle.update(animaTimeSec);
                }
              }
              if (!isSoftwareGl) {
                needsMoreFrames = true;
              }
            }
          } else if (isTrainActive() && trainHandle) {
            trainHandle.update(dt, houseCamera.position);
            if (!isSoftwareGl) {
              needsMoreFrames = true;
            }
          }
          if (hasVisibleAnimatedVegetation()) {
            sceneAssetPool.stepWind(dt, houseCamera.position);
            if (!isSoftwareGl) {
              needsMoreFrames = true;
            }
          }
          if (isTrainActive()) {
            animaTimeSec += dt;
            for (const [birdId, cfg] of Object.entries(currentTrainBirds)) {
              if (!cfg?.visible) continue;
              const h = trainBirdCache.get(birdId);
              if (h && h.group.visible) h.update(animaTimeSec);
            }
          }
        } else if (isAnimaActive()) {
          const activeChar = getOrCreateAnimaCharacter(currentAnimaCharId);
          if (currentAnimaAnimPlaying || currentSection === 'video') {
            animaTimeSec += dt;
            activeChar.update(animaTimeSec);
            if (!isSoftwareGl) {
              needsMoreFrames = true;
            }
          }
        } else if (currentSection === 'creador') {
          if (!creatorPreviewHandle) {
            rebuildCreatorPreviewMesh(currentCreatorDraft);
          }
          if (creatorPreviewHandle && currentCreatorAnimPlaying) {
            creatorTimeSec += dt;
            creatorPreviewHandle.update(creatorTimeSec);
            if (!isSoftwareGl) {
              needsMoreFrames = true;
            }
          }
        } else if (currentSection === 'animales') {
          if (currentAnimalCreatorMode === 'birds') {
            if (!birdPreviewHandle) {
              rebuildBirdPreviewMesh(currentBirdDraft);
            }
            if (birdPreviewHandle && currentBirdAnimPlaying) {
              birdTimeSec += dt;
              birdPreviewHandle.update(birdTimeSec);
              if (!isSoftwareGl) {
                needsMoreFrames = true;
              }
            }
          } else if (currentAnimalCreatorMode === 'herps') {
            if (
              (currentHerpState.activeKind === 'reptile' && !herpReptileHandle) ||
              (currentHerpState.activeKind === 'amphibian' && !herpAmphibianHandle)
            ) {
              rebuildHerpPreviewMesh(currentHerpState);
            }
            if (currentHerpState.animPlaying) {
              herpTimeSec += dt * currentHerpState.playbackRate;
              evaluateActiveHerpAt(herpTimeSec);
              if (!isSoftwareGl) {
                needsMoreFrames = true;
              }
            }
          } else if (currentAnimalCreatorMode === 'aquatic') {
            if (
              (currentAquaticState.subjectSource === 'aquatic' && !aquaticRigHandle) ||
              (currentAquaticState.subjectSource === 'cross' && !aquaticCrossHandle)
            ) {
              rebuildAquaticPreviewMesh(currentAquaticState);
            }
            if (currentAquaticState.animPlaying) {
              aquaticTimeSec += dt * currentAquaticState.playbackRate;
              evaluateActiveAquaticAt(aquaticTimeSec);
              if (
                currentAquaticState.cameraMode === 'seguimiento' &&
                !houseTransition.active &&
                lastAquaticSwimState &&
                !isSoftwareGl
              ) {
                const bodyR =
                  currentAquaticState.subjectSource === 'cross'
                    ? (aquaticCrossHandle?.bodyRadiusY ?? 0.22)
                    : (aquaticRigHandle?.bodyRadiusY ?? 0.24);
                _aquaticFollowTarget.set(
                  lastAquaticSwimState.position.x,
                  lastAquaticSwimState.position.y - Math.max(0.22, bodyR * 0.9),
                  lastAquaticSwimState.position.z
                );
                _aquaticFollowDelta
                  .subVectors(_aquaticFollowTarget, houseControls.target)
                  .multiplyScalar(Math.min(1, dt * 3.2));
                houseControls.target.add(_aquaticFollowDelta);
                houseCamera.position.add(_aquaticFollowDelta);
                houseControls.update();
              }
              if (!isSoftwareGl) {
                needsMoreFrames = true;
              }
            }
          } else if (currentAnimalCreatorMode === 'arthropods') {
            if (!arthropodRigHandle) {
              rebuildArthropodPreviewMesh(currentArthropodState);
            }
            if (currentArthropodState.animPlaying) {
              arthropodTimeSec += dt * currentArthropodState.playbackRate;
              evaluateActiveArthropodAt(arthropodTimeSec);
              if (
                currentArthropodState.macroCamera.followTarget &&
                currentArthropodState.macroCamera.enabled &&
                currentArthropodState.macroCamera.preset !== 'escala_real' &&
                !houseTransition.active &&
                arthropodRigHandle &&
                !isSoftwareGl
              ) {
                arthropodStage.updateMatrixWorld(true);
                _arthropodBounds.setFromObject(arthropodRigHandle.group);
                if (!_arthropodBounds.isEmpty()) {
                  _arthropodBounds.getBoundingSphere(_arthropodSphere);
                  if (Number.isFinite(_arthropodSphere.radius) && _arthropodSphere.radius > 0.002) {
                    const lift = Math.max(0.003, _arthropodSphere.radius * 0.35);
                    _arthropodFollowTarget.set(
                      _arthropodSphere.center.x,
                      _arthropodSphere.center.y - lift,
                      _arthropodSphere.center.z
                    );
                    _arthropodFollowDelta
                      .subVectors(_arthropodFollowTarget, houseControls.target)
                      .multiplyScalar(Math.min(1, dt * 3.6));
                    houseControls.target.add(_arthropodFollowDelta);
                    houseCamera.position.add(_arthropodFollowDelta);
                    houseControls.update();
                  }
                }
              }
              if (!isSoftwareGl) {
                needsMoreFrames = true;
              }
            }
          } else {
            if (!animalPreviewHandle) {
              rebuildAnimalPreviewMesh(currentAnimalDraft);
            }
            if (animalPreviewHandle && currentAnimalAnimPlaying) {
              animalTimeSec += dt;
              animalPreviewHandle.update(animalTimeSec);
              if (!isSoftwareGl) {
                needsMoreFrames = true;
              }
            }
          }
        } else if (currentSection === 'criaturas') {
          if (!creatureRigHandle) {
            rebuildCreaturePreviewMesh(currentCreatureState);
          }
          if (currentCreatureState.animPlaying) {
            creatureTimeSec += dt * currentCreatureState.playbackRate;
            evaluateActiveCreatureAt(creatureTimeSec);
            if (!isSoftwareGl) {
              needsMoreFrames = true;
            }
          }
        } else if (currentSection === 'anatomia') {
          const tab = currentVetState.workspaceTab;
          if (tab === 'comparada') {
            ensureComparativeStage(currentVetState);
            if (currentVetState.comparativeConfig.playing) {
              vetTimeSec += dt * currentVetState.comparativeConfig.speedMultiplier;
              evaluateActiveAnatomyAt(vetTimeSec);
              if (!isSoftwareGl) {
                needsMoreFrames = true;
              }
            }
          } else if (tab === 'veterinaria') {
            ensureVetRig(currentVetState);
            if (
              currentVetState.config.animation.playing &&
              currentVetState.sequenceScrubTimeSec === null
            ) {
              vetTimeSec += dt * currentVetState.config.animation.speedMultiplier;
              evaluateActiveAnatomyAt(vetTimeSec);
              if (!isSoftwareGl) {
                needsMoreFrames = true;
              }
            }
          } else {
            ensureAnatomyRig(currentAnatomyState);
            if (
              currentAnatomyState.config.animation.playing &&
              currentAnatomyState.sequenceScrubTimeSec === null
            ) {
              anatomyTimeSec += dt * currentAnatomyState.config.animation.speedMultiplier;
              evaluateActiveAnatomyAt(anatomyTimeSec);
              if (!isSoftwareGl) {
                needsMoreFrames = true;
              }
            }
          }
          syncAnatomyLabelsOverlay(now, false);
        } else if (isVestidorCustomActive()) {
          if (!vestidorCharHandle && currentVestidorCharConfig) {
            rebuildVestidorCharMesh(currentVestidorCharConfig);
          }
          if (vestidorCharHandle && currentVestidorAnimPlaying) {
            vestidorTimeSec += dt;
            vestidorCharHandle.update(vestidorTimeSec);
            if (!isSoftwareGl) {
              needsMoreFrames = true;
            }
          }
        } else if (currentSection === 'laboratorio' && currentFacialLab) {
          facialLabIdleTimeSec += dt;

          if (facialLabManualBlinkElapsed >= 0) {
            facialLabManualBlinkElapsed += dt;
            if (facialLabManualBlinkElapsed >= 0.2) {
              facialLabManualBlinkElapsed = -1;
            }
          }

          if (currentFacialLab.activeGesturePreview) {
            facialLabGestureElapsed += dt;
            if (
              !currentFacialLab.activeGesturePreview.loop &&
              facialLabGestureElapsed >= currentFacialLab.activeGesturePreview.durationSec
            ) {
              facialLabGestureElapsed = currentFacialLab.activeGesturePreview.durationSec;
            }
          }

          let ended = false;
          if (currentFacialLab.isPlaying) {
            const visibleActors = getVisibleFacialLabActors();
            const dur = Math.max(
              0.5,
              ...visibleActors.map((a) => a.durationSec),
              currentFacialLab.actors[currentFacialLab.activeActorIndex]?.durationSec ?? 6
            );
            const rangeStart = currentFacialLab.loopRange ? currentFacialLab.loopRange[0] : 0;
            const rangeEnd = currentFacialLab.loopRange
              ? Math.min(dur, currentFacialLab.loopRange[1])
              : dur;

            facialLabPlayheadSec += dt;
            if (facialLabPlayheadSec >= rangeEnd) {
              if (currentFacialLab.loopEnabled || currentFacialLab.loopRange) {
                facialLabPlayheadSec = rangeStart;
              } else {
                facialLabPlayheadSec = rangeEnd;
                ended = true;
              }
            }

            const facialSyncMs = isMobileGpu ? 120 : 75;
            if (ended || now - facialLabLastSyncMs > facialSyncMs) {
              facialLabLastSyncMs = now;
              onFacialLabPlayheadSyncRef.current?.(facialLabPlayheadSec, ended);
            }
            if (!ended) {
              needsMoreFrames = true;
              hasActiveMotion = true;
            }
          }

          evaluateAndApplyFacialLab(facialLabPlayheadSec, facialLabIdleTimeSec);
          if (currentFacialLab.isPlaying || facialLabManualBlinkElapsed >= 0 || currentFacialLab.activeGesturePreview) {
            shadowSubjectChanged = true;
          }

          const facialActiveAnim =
            currentFacialLab.isPlaying ||
            facialLabManualBlinkElapsed >= 0 ||
            Boolean(
              currentFacialLab.activeGesturePreview &&
                (currentFacialLab.activeGesturePreview.loop ||
                  facialLabGestureElapsed < currentFacialLab.activeGesturePreview.durationSec)
            );
          if (!isSoftwareGl && facialActiveAnim) {
            needsMoreFrames = true;
            hasActiveMotion = true;
          } else if (
            !isSoftwareGl &&
            getVisibleFacialLabActors().some(
              (a) => a.gazeTarget.autoBlink || a.gazeTarget.microMovements
            )
          ) {
            // Passive auto-blink / micro-movements paced gently on mobile
            needsMoreFrames = true;
          }
        } else if (currentSection === 'vuelo') {
          evaluateAndApplyFlightFrame(dt, currentFlightPlaying, now);
          if (currentFlightConfig?.environment === 'ultimo_tren' && trainHandle) {
            trainHandle.update(dt, houseCamera.position);
          }
          if (currentFlightPlaying) {
            needsMoreFrames = true;
            hasActiveMotion = true;
          }
        } else if (currentSection === 'locomocion') {
          evaluateAndApplyLocomotionFrame(dt, currentLocoPlaying, now);
          if (currentLocoPlaying) {
            needsMoreFrames = true;
            hasActiveMotion = true;
            shadowSubjectChanged = true;
          }
        } else if (currentSection === 'historia') {
          const scenarioId = resolveHistoricalScenario();
          const anyHistMotion =
            (scenarioId === 'bano_moderno'
              ? currentHistoricalState.bathroom.actionPlaying ||
                currentHistoricalState.bathroom.faucetOpen ||
                currentHistoricalState.bathroom.comicSparkleEnabled
              : currentHistActionPlaying) ||
            (scenarioId === 'constantinopla' &&
              (currentHistoricalState.constantinople.seaWaveMotion ||
                currentHistoricalState.naval.playing)) ||
            (scenarioId === 'construccion_historica' &&
              currentHistoricalState.construction.timelapsePlaying) ||
            (scenarioId !== 'bano_moderno' && currentHistoricalState.crowd.enabled);
          if (anyHistMotion) {
            histTimeSec += dt;
            if (
              scenarioId === 'construccion_historica' &&
              currentHistoricalState.construction.timelapsePlaying
            ) {
              const speed = Math.max(0.25, currentHistoricalState.construction.timelapseSpeed || 1);
              currentHistoricalState = {
                ...currentHistoricalState,
                construction: {
                  ...currentHistoricalState.construction,
                  progressPct:
                    (currentHistoricalState.construction.progressPct + dt * 16 * speed) % 100.5,
                },
              };
            }
            syncAndStepHistoricalStage(histTimeSec);
            if (!isSoftwareGl) {
              needsMoreFrames = true;
              hasActiveMotion = true;
            }
            if (currentHistoricalState.shadowsEnabled) {
              shadowSubjectChanged = true;
            }
          }
        } else if (currentSection === 'objetos' && currentSimPlaying) {
          if (currentPropId === 'trafico_embotellamiento') {
            const trafficHandle = propCache.get('trafico_embotellamiento') as
              | TrafficTestSceneHandle
              | undefined;
            if (trafficHandle) {
              trafficHandle.step(dt);
              needsMoreFrames = true;
              hasActiveMotion = true;
              shadowSubjectChanged = true;
            }
          } else if (currentPropId === 'flujo_paquetes') {
            const packetHandle = propCache.get('flujo_paquetes') as
              | PacketFlowTestSceneHandle
              | undefined;
            if (packetHandle) {
              packetHandle.step(dt);
              needsMoreFrames = true;
              hasActiveMotion = true;
              shadowSubjectChanged = true;
            }
          }
        }

        if (
          currentSection === 'casa' ||
          currentSection === 'historia' ||
          currentSection === 'personajes' ||
          currentSection === 'creador' ||
          currentSection === 'animales' ||
          currentSection === 'criaturas' ||
          currentSection === 'anatomia' ||
          currentSection === 'vuelo' ||
          currentSection === 'locomocion' ||
          currentSection === 'vestidor' ||
          currentSection === 'laboratorio' ||
          currentSection === 'video'
        ) {
          if (houseTransition.active) {
            if (isSoftwareGl) {
              houseCamera.position.copy(houseTransition.targetPos);
              houseControls.target.copy(houseTransition.targetLookAt);
              houseCamera.fov = houseTransition.targetFov;
              houseCamera.updateProjectionMatrix();
              houseTransition.active = false;
            } else {
              const lambda = 9.5;
              const alpha = 1 - Math.exp(-lambda * dt);
              houseCamera.position.lerp(houseTransition.targetPos, alpha);
              houseControls.target.lerp(houseTransition.targetLookAt, alpha);
              houseCamera.fov = THREE.MathUtils.damp(
                houseCamera.fov,
                houseTransition.targetFov,
                lambda,
                dt
              );
              houseCamera.updateProjectionMatrix();

              const posDone = houseCamera.position.distanceTo(houseTransition.targetPos) < 0.015;
              const tgtDone = houseControls.target.distanceTo(houseTransition.targetLookAt) < 0.01;
              const fovDone = Math.abs(houseCamera.fov - houseTransition.targetFov) < 0.08;
              if (posDone && tgtDone && fovDone) {
                houseCamera.position.copy(houseTransition.targetPos);
                houseControls.target.copy(houseTransition.targetLookAt);
                houseCamera.fov = houseTransition.targetFov;
                houseCamera.updateProjectionMatrix();
                houseTransition.active = false;
              } else {
                needsMoreFrames = true;
                hasActiveMotion = true;
              }
            }
          }
          const houseDampingMoved = houseControls.update();
          if (!isSoftwareGl && houseDampingMoved) {
            needsMoreFrames = true;
            hasActiveMotion = true;
          }
          if (isTrainActive() && trainHandle) {
            trainHandle.update(0, houseCamera.position);
          }
          if ((isHouseActive() || isTrainActive()) && hasVisibleAnimatedVegetation()) {
            sceneAssetPool.stepWind(0, houseCamera.position);
          }
          if (shadowSubjectChanged) {
            markShadowDirty();
          }
          if (isHistoricalActive() && resolveHistoricalScenario() === 'bano_moderno') {
            bathroomHandle?.renderMirrorIfNeeded(renderer, scene, houseCamera);
          }
          renderer.render(scene, houseCamera);
          updateViewportDebugMetrics();
        } else {
          if (transition.active) {
            if (isSoftwareGl) {
              camera.position.copy(transition.targetPos);
              controls.target.copy(transition.targetLookAt);
              camera.zoom = transition.targetZoom;
              camera.updateProjectionMatrix();
              transition.active = false;
            } else {
              const lambda = 11.5;
              const alpha = 1 - Math.exp(-lambda * dt);
              camera.position.lerp(transition.targetPos, alpha);
              controls.target.lerp(transition.targetLookAt, alpha);
              camera.zoom = THREE.MathUtils.damp(
                camera.zoom,
                transition.targetZoom,
                lambda,
                dt
              );
              camera.updateProjectionMatrix();

              const posDone = camera.position.distanceTo(transition.targetPos) < 0.0025;
              const tgtDone = controls.target.distanceTo(transition.targetLookAt) < 0.0015;
              const zoomDone = Math.abs(camera.zoom - transition.targetZoom) < 0.004;

              if (posDone && tgtDone && zoomDone) {
                camera.position.copy(transition.targetPos);
                controls.target.copy(transition.targetLookAt);
                camera.zoom = transition.targetZoom;
                camera.updateProjectionMatrix();
                transition.active = false;
              } else {
                needsMoreFrames = true;
                hasActiveMotion = true;
              }
            }
          }

          const dampingMoved = controls.update();
          if (!isSoftwareGl && dampingMoved) {
            needsMoreFrames = true;
            hasActiveMotion = true;
          }

          if (shadowSubjectChanged) {
            markShadowDirty();
          }
          renderer.render(scene, camera);
        }

        // Smart mobile adaptive DPR: step down smoothly only under sustained load,
        // and restore crisp native baseline immediately when motion settles.
        let dprRestored = false;
        if (isMobileGpu) {
          const frameWorkMs = performance.now() - frameStartMs;
          const snap =
            needsMoreFrames && hasActiveMotion
              ? adaptiveDpr.recordFrame(frameWorkMs, now, true)
              : !needsMoreFrames
                ? adaptiveDpr.restoreBaseline(now)
                : adaptiveDpr.recordFrame(frameWorkMs, now, false);
          if (snap.changed) {
            renderer.setPixelRatio(snap.currentPixelRatio);
            dprRestored = !snap.isDowngraded && !needsMoreFrames;
          }
        }

        const isPassiveIdleOnly =
          needsMoreFrames && !hasActiveMotion && !renderDirty && renderProfile.idlePacingMs > 0;

        const done = () => {
          renderBusy = false;
          if (disposed || pageHidden) return;
          if (renderDirty || dprRestored || (needsMoreFrames && !isPassiveIdleOnly)) {
            requestRender();
          } else if (isPassiveIdleOnly) {
            idlePaceTimerId = window.setTimeout(() => {
              idlePaceTimerId = 0;
              requestRender();
            }, renderProfile.idlePacingMs);
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    };

    const handleControlStart = () => {
      if (transition.active) {
        transition.active = false;
      }
      if (houseTransition.active) {
        houseTransition.active = false;
      }
      onUserOrbitRef.current?.();
      requestRender();
    };

    const handleControlChange = () => {
      updateViewportDebugMetrics();
      requestRender();
    };

    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);
    houseControls.addEventListener('start', handleControlStart);
    houseControls.addEventListener('change', handleControlChange);

    // Capture-phase touch/pointer handler:
    // - Dragging the visible orange move gizmo locks OrbitControls so the camera NEVER moves by accident.
    // - Dragging empty space passes straight to OrbitControls to rotate camera.
    // - Two-finger pinch cancels gizmo drag and lets OrbitControls dolly/zoom smoothly.
    // - Short tap selects Pedro/object or commits "Colocar sobre superficie".
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const dragPlaneHit = new THREE.Vector3();
    const dragOffset = new THREE.Vector3();
    const activePointerIds = new Set<number>();

    let pointerDownClientX = 0;
    let pointerDownClientY = 0;
    let tapCandidateActive = false;
    let dragPointerId = -1;
    let dragElementId: 'pedro' | string | null = null;
    let dragStartPos = { x: 0, y: 0, z: 0 };
    let dragCurrentPos = { x: 0, y: 0, z: 0 };

    const getElementInfo = (
      id: SceneSelectionId
    ): {
      id: 'pedro' | string;
      pos: { x: number; y: number; z: number };
      radius: number;
      height: number;
      visible: boolean;
    } | null => {
      if (!id) return null;
      if (id === 'pedro') {
        if (currentScenario === 'ultimo_tren') {
          return {
            id: 'pedro',
            pos: { ...currentPedroTrainPos },
            radius: 0.34,
            height: 1.75,
            visible: currentPedroTrainVisible,
          };
        }
        return {
          id: 'pedro',
          pos: { x: currentPedroHousePos.x, y: currentPedroHouseY, z: currentPedroHousePos.z },
          radius: 0.34,
          height: 1.75,
          visible: currentPedroHouseVisible,
        };
      }
      const obj = currentPlacedObjects.find(
        (item) => item.id === id && item.scenario === currentScenario
      );
      if (!obj) return null;
      const runtime = placedRuntimeMap.get(id);
      return {
        id: obj.id,
        pos: { x: obj.x, y: obj.y, z: obj.z },
        radius: runtime?.footprintRadius ?? 0.35,
        height: runtime?.height ?? 0.5,
        visible: true,
      };
    };

    const _gizmoProjVec = new THREE.Vector3();
    const updateViewportDebugMetrics = () => {
      const rootEl = viewportRootRef.current;
      if (!rootEl) return;
      if (currentSection === 'casa') {
        setDatasetIfChanged(
          rootEl,
          'cameraPos',
          `${houseCamera.position.x.toFixed(2)},${houseCamera.position.y.toFixed(2)},${houseCamera.position.z.toFixed(2)}`
        );
        const pedroP =
          currentScenario === 'ultimo_tren'
            ? currentPedroTrainPos
            : { x: currentPedroHousePos.x, y: currentPedroHouseY, z: currentPedroHousePos.z };
        setDatasetIfChanged(
          rootEl,
          'pedroPos',
          `${pedroP.x.toFixed(3)},${pedroP.y.toFixed(3)},${pedroP.z.toFixed(3)}`
        );

        const selInfo = getElementInfo(currentSelectedElementId);
        const rect = cachedCanvasRect;
        if (selInfo) {
          setDatasetIfChanged(
            rootEl,
            'selectedPos',
            `${selInfo.pos.x.toFixed(3)},${selInfo.pos.y.toFixed(3)},${selInfo.pos.z.toFixed(3)}`
          );
          _gizmoProjVec.set(selInfo.pos.x, selInfo.pos.y + selInfo.height, selInfo.pos.z);
          _gizmoProjVec.project(houseCamera);
          const tx = rect.left + (_gizmoProjVec.x * 0.5 + 0.5) * rect.width;
          const ty = rect.top + (-_gizmoProjVec.y * 0.5 + 0.5) * rect.height;
          setDatasetIfChanged(rootEl, 'selectedTopScreen', `${Math.round(tx)},${Math.round(ty)}`);
        } else {
          setDatasetIfChanged(rootEl, 'selectedPos', '');
          setDatasetIfChanged(rootEl, 'selectedTopScreen', '');
        }

        if (selectionGizmo.group.visible) {
          _gizmoProjVec.copy(selectionGizmo.group.position);
          _gizmoProjVec.y += 0.04;
          _gizmoProjVec.project(houseCamera);
          const sx = rect.left + (_gizmoProjVec.x * 0.5 + 0.5) * rect.width;
          const sy = rect.top + (-_gizmoProjVec.y * 0.5 + 0.5) * rect.height;
          setDatasetIfChanged(rootEl, 'gizmoScreen', `${Math.round(sx)},${Math.round(sy)}`);
        } else {
          setDatasetIfChanged(rootEl, 'gizmoScreen', '');
        }
      }
    };

    const applyLiveDraggedPosition = (id: 'pedro' | string, pos: { x: number; y: number; z: number }) => {
      if (id === 'pedro') {
        if (currentScenario === 'ultimo_tren') {
          currentPedroTrainPos = { ...pos };
        } else {
          currentPedroHousePos = { x: pos.x, z: pos.z };
          currentPedroHouseY = pos.y;
        }
        syncPedroStageLayout();
        selectionGizmo.updateTarget(pos, 0.34, isGizmoDragging);
      } else {
        const runtime = placedRuntimeMap.get(id);
        if (runtime) {
          runtime.root.position.set(pos.x, pos.y, pos.z);
          selectionGizmo.updateTarget(pos, runtime.footprintRadius, isGizmoDragging);
        }
      }
    };

    const setPointerRayFromEvent = (event: PointerEvent): boolean => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, houseCamera);
      return true;
    };

    const endGizmoDrag = (commit: boolean) => {
      if (!isGizmoDragging) return;
      const finishedId = dragElementId;
      const start = { ...dragStartPos };
      const finalPos = { ...dragCurrentPos };
      isGizmoDragging = false;
      dragElementId = null;
      dragPointerId = -1;
      houseControls.enabled =
        currentSection === 'casa' ||
        currentSection === 'historia' ||
        currentSection === 'personajes' ||
        currentSection === 'creador' ||
        currentSection === 'animales' ||
        currentSection === 'vestidor';

      if (finishedId) {
        const info = getElementInfo(finishedId);
        if (info && selectionGizmo.group.visible) {
          selectionGizmo.updateTarget(info.pos, info.radius, false);
        }
      }

      if (commit && finishedId) {
        const movedDist = Math.hypot(finalPos.x - start.x, finalPos.z - start.z);
        if (movedDist > 0.004) {
          onCommitElementMoveRef.current?.(finishedId, { x: finalPos.x, z: finalPos.z });
        }
      }
      if (isSoftwareGl) renderer.render(scene, houseCamera);
      updateViewportDebugMetrics();
      requestRender();
    };

    const handleCanvasPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') {
        activePointerIds.clear();
      }
      activePointerIds.add(event.pointerId);

      // Multi-touch pinch gesture: abort any gizmo drag immediately so 2-finger zoom always works
      if (activePointerIds.size >= 2) {
        tapCandidateActive = false;
        if (isGizmoDragging) {
          endGizmoDrag(false);
        }
        return;
      }

      if ((currentSection !== 'casa' && currentSection !== 'anatomia') || event.button !== 0) return;

      pointerDownClientX = event.clientX;
      pointerDownClientY = event.clientY;
      tapCandidateActive = true;
      if (currentSection === 'anatomia') return;

      if (
        currentSceneEditMode &&
        !currentSurfacePickMode &&
        selectionGizmo.group.visible &&
        currentSelectedElementId &&
        setPointerRayFromEvent(event)
      ) {
        const gizmoHits = raycaster.intersectObjects(selectionGizmo.hitTargets, true);
        if (gizmoHits.length > 0) {
          const info = getElementInfo(currentSelectedElementId);
          if (info && info.visible) {
            event.stopImmediatePropagation();
            event.preventDefault();
            tapCandidateActive = false;
            isGizmoDragging = true;
            dragPointerId = event.pointerId;
            dragElementId = info.id;
            dragStartPos = { ...info.pos };
            dragCurrentPos = { ...info.pos };
            houseControls.enabled = false;
            houseTransition.active = false;
            try {
              renderer.domElement.setPointerCapture(event.pointerId);
            } catch {
              // Ignore synthetic events without active pointer capture
            }

            dragPlane.set(new THREE.Vector3(0, 1, 0), -info.pos.y);
            if (raycaster.ray.intersectPlane(dragPlane, dragPlaneHit)) {
              dragOffset.set(info.pos.x - dragPlaneHit.x, 0, info.pos.z - dragPlaneHit.z);
            } else {
              dragOffset.set(0, 0, 0);
            }
            selectionGizmo.updateTarget(info.pos, info.radius, true);
            if (isSoftwareGl) renderer.render(scene, houseCamera);
            requestRender();
          }
        }
      }
    };

    const handleCanvasPointerMove = (event: PointerEvent) => {
      if (!isGizmoDragging || event.pointerId !== dragPointerId || !dragElementId) return;
      event.stopImmediatePropagation();
      event.preventDefault();
      if (!setPointerRayFromEvent(event)) return;
      if (!raycaster.ray.intersectPlane(dragPlane, dragPlaneHit)) return;

      const clamped = clampHorizontalDragPosition(
        {
          x: dragPlaneHit.x + dragOffset.x,
          z: dragPlaneHit.z + dragOffset.z,
        },
        currentScenario
      );
      dragCurrentPos = {
        x: clamped.x,
        y: dragStartPos.y,
        z: clamped.z,
      };
      applyLiveDraggedPosition(dragElementId, dragCurrentPos);
      if (isSoftwareGl) renderer.render(scene, houseCamera);
      updateViewportDebugMetrics();
      requestRender();
    };

    const handleCanvasPointerUp = (event: PointerEvent) => {
      activePointerIds.delete(event.pointerId);

      if (isGizmoDragging && event.pointerId === dragPointerId) {
        event.stopImmediatePropagation();
        try {
          renderer.domElement.releasePointerCapture(event.pointerId);
        } catch {
          // Ignore if not captured
        }
        endGizmoDrag(true);
        return;
      }

      if (!tapCandidateActive || (currentSection !== 'casa' && currentSection !== 'anatomia')) {
        tapCandidateActive = false;
        return;
      }
      tapCandidateActive = false;

      const moveDist = Math.hypot(
        event.clientX - pointerDownClientX,
        event.clientY - pointerDownClientY
      );
      if (moveDist > 8) return;
      if (!setPointerRayFromEvent(event)) return;

      if (currentSection === 'anatomia') {
        const tab = currentVetState.workspaceTab;
        if (tab === 'humana' && anatomyRigHandle) {
          const pickables = anatomyRigHandle.getPickableMeshes();
          if (pickables.length > 0) {
            const hits = raycaster.intersectObjects(pickables, false);
            if (hits.length > 0) {
              const organId = hits[0].object.userData?.organId;
              if (typeof organId === 'string' && organId) {
                onSelectAnatomyOrganRef.current?.(organId);
              }
            }
          }
        } else if (tab === 'veterinaria' && vetRigHandle) {
          const pickables = vetRigHandle.getPickableMeshes();
          if (pickables.length > 0) {
            const hits = raycaster.intersectObjects(pickables, false);
            if (hits.length > 0) {
              const organId = hits[0].object.userData?.organId;
              if (typeof organId === 'string' && organId) {
                onSelectVeterinaryOrganRef.current?.(organId);
              }
            }
          }
        }
        return;
      }

      if (currentSceneEditMode) {
        // Mode 1: Surface placement pick ("Colocar sobre superficie")
        if (currentSurfacePickMode && currentSelectedElementId) {
          const surfaceRoots: THREE.Object3D[] = [placedObjectsStage];
          if (currentScenario === 'casa' && houseHandle) {
            surfaceRoots.push(houseHandle.group);
          } else if (currentScenario === 'ultimo_tren' && trainHandle) {
            surfaceRoots.push(trainHandle.worldGroup);
          }
          const hit = findUpwardSurfaceHit(raycaster, surfaceRoots, currentSelectedElementId);
          if (hit) {
            onCommitSurfacePlacementRef.current?.(currentSelectedElementId, {
              x: hit.point.x,
              y: hit.point.y + 0.0005,
              z: hit.point.z,
            });
          }
          return;
        }

        // Mode 2: Tap to select Pedro or a placed object directly in 3D
        const pedroRoots: THREE.Object3D[] = [pedroAsset.group];
        if (glbHandle) pedroRoots.push(glbHandle.group);
        const pickedId = findSelectableElementHit(
          raycaster,
          pedroRoots,
          placedRuntimeMap.values()
        );
        if (pickedId) {
          onSelectSceneElementRef.current?.(pickedId);
        }
        return;
      }

      // Non-edit Casa mode: preserve click-to-place Pedro on visible floor
      if (currentScenario !== 'casa' || !houseHandle) return;
      const visibleFloors = houseHandle.floorPickTargets.filter((target) => {
        let cur: THREE.Object3D | null = target;
        while (cur) {
          if (!cur.visible) return false;
          cur = cur.parent;
        }
        return true;
      });
      const hits = raycaster.intersectObjects(visibleFloors, false);
      if (hits.length === 0) return;
      const pt = hits[0].point;
      const snapped = snapToValidHousePoint({ x: pt.x, z: pt.z }, 0.28);
      const room = nearestHouseRoom(snapped);
      onHouseFloorPlaceRef.current?.(snapped, room);
    };

    const handleCanvasPointerCancel = (event: PointerEvent) => {
      activePointerIds.delete(event.pointerId);
      tapCandidateActive = false;
      if (isGizmoDragging && event.pointerId === dragPointerId) {
        endGizmoDrag(false);
      }
    };

    const handleWindowPointerEnd = (event: PointerEvent) => {
      activePointerIds.delete(event.pointerId);
      if (isGizmoDragging && event.pointerId === dragPointerId) {
        endGizmoDrag(event.type === 'pointerup');
      }
    };

    renderer.domElement.addEventListener('pointerdown', handleCanvasPointerDown, { capture: true });
    renderer.domElement.addEventListener('pointermove', handleCanvasPointerMove, { capture: true });
    renderer.domElement.addEventListener('pointerup', handleCanvasPointerUp, { capture: true });
    renderer.domElement.addEventListener('pointercancel', handleCanvasPointerCancel, {
      capture: true,
    });
    window.addEventListener('pointerup', handleWindowPointerEnd);
    window.addEventListener('pointercancel', handleWindowPointerEnd);

    const setCameraGoal = (
      pos: THREE.Vector3,
      target: THREE.Vector3,
      zoom: number,
      instant: boolean
    ) => {
      if (instant || isSoftwareGl) {
        transition.active = false;
        camera.position.copy(pos);
        controls.target.copy(target);
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
        controls.update();
        if (isSoftwareGl) {
          renderer.render(scene, camera);
        }
      } else {
        transition.targetPos.copy(pos);
        transition.targetLookAt.copy(target);
        transition.targetZoom = zoom;
        transition.active = true;
      }
      lastFrameTime = performance.now();
      requestRender();
    };

    const getEffectivePedroMode = (): PedroDisplayMode =>
      glbHandle ? currentDisplayMode : 'base';

    const _tmpSkyA = new THREE.Color();
    const _tmpSkyB = new THREE.Color();
    const _tmpSunA = new THREE.Color();
    const _tmpSunB = new THREE.Color();

    const applyHistoricalCinematicLighting = (shotProgress = 0) => {
      const ctx = currentSection === 'video' ? activeVideoStageContext : undefined;
      const isVignette =
        currentSection === 'video' &&
        (currentVideoStage === 'mapa_mediterraneo' ||
          currentVideoStage === 'tesoro_jabon' ||
          currentVideoStage === 'consejo_imperial');
      const histScenario = isVignette ? null : resolveHistoricalScenario();
      const inBathroom = !isVignette && histScenario === 'bano_moderno';
      const distScale = Math.max(0.45, Math.min(1.6, currentHistoricalState.renderDistanceScale || 1));

      // Reset sun direction to warm Mediterranean default before mood overrides
      houseDirLight.position.set(11, 14, 9);
      cinemaRimLight.color.set('#cfe3ff');
      cinemaRimLight.intensity = 0.65;
      cinemaRimLight.position.set(-10, 7.5, -10);

      if (ctx?.timelapseCycle) {
        // Multi-day/seasonal timelapse sweep (Dawn -> Noon -> Golden Sunset -> Luminous Moonlit Cobalt -> Dawn -> Triumphal Day)
        const stops = [
          { t: 0.0, sky: '#f2b880', sun: '#ffd399', hemi: '#ffe4c4', ground: '#8c6b54', rim: '#ffcf9e', sunInt: 1.95, hemiInt: 1.3, rimInt: 0.95 },
          { t: 0.25, sky: '#cde4f7', sun: '#fff6e0', hemi: '#ffffff', ground: '#9c866b', rim: '#c4e0ff', sunInt: 2.38, hemiInt: 1.58, rimInt: 0.95 },
          { t: 0.5, sky: '#df8c62', sun: '#ffae6b', hemi: '#ffd4ad', ground: '#785642', rim: '#ffd1a3', sunInt: 2.1, hemiInt: 1.2, rimInt: 1.15 },
          { t: 0.72, sky: '#2c4270', sun: '#b8d2ff', hemi: '#6b88c4', ground: '#2d3752', rim: '#a8ccff', sunInt: 1.35, hemiInt: 0.95, rimInt: 1.25 },
          { t: 0.88, sky: '#ecb788', sun: '#ffd499', hemi: '#ffe3bf', ground: '#8a6d58', rim: '#ffd8ae', sunInt: 2.1, hemiInt: 1.34, rimInt: 1.0 },
          { t: 1.0, sky: '#e8decb', sun: '#fff0cc', hemi: '#fff7e6', ground: '#9e856b', rim: '#cfe4ff', sunInt: 2.45, hemiInt: 1.56, rimInt: 1.05 },
        ];
        const p = Math.max(0, Math.min(1, shotProgress));
        let s0 = stops[0];
        let s1 = stops[stops.length - 1];
        for (let i = 0; i < stops.length - 1; i++) {
          if (p >= stops[i].t && p <= stops[i + 1].t) {
            s0 = stops[i];
            s1 = stops[i + 1];
            break;
          }
        }
        const localU = s1.t > s0.t ? (p - s0.t) / (s1.t - s0.t) : 0;
        _tmpSkyA.set(s0.sky).lerp(_tmpSkyB.set(s1.sky), localU);
        _tmpSunA.set(s0.sun).lerp(_tmpSunB.set(s1.sun), localU);
        scene.background = _tmpSkyA.clone();
        renderer.setClearColor(_tmpSkyA, 1);
        scene.fog = new THREE.Fog(_tmpSkyA.getHex(), 28 * distScale, 90 * distScale);
        const nightFactor = Math.max(0, 1 - Math.abs(p - 0.72) / 0.18);
        scene.environmentIntensity = 0.44 - 0.14 * nightFactor;
        houseHemiLight.color.set(s0.hemi).lerp(new THREE.Color(s1.hemi), localU);
        houseHemiLight.groundColor.set(s0.ground).lerp(new THREE.Color(s1.ground), localU);
        houseHemiLight.intensity = THREE.MathUtils.lerp(s0.hemiInt, s1.hemiInt, localU);
        houseDirLight.color.copy(_tmpSunA);
        houseDirLight.intensity = THREE.MathUtils.lerp(s0.sunInt, s1.sunInt, localU);
        cinemaRimLight.color.set(s0.rim).lerp(new THREE.Color(s1.rim), localU);
        cinemaRimLight.intensity = THREE.MathUtils.lerp(s0.rimInt, s1.rimInt, localU);
        const sunAngle = p * Math.PI * 2.2 - 0.4;
        const sunX = Math.cos(sunAngle) * 16;
        const sunY = Math.max(4.0, Math.sin(sunAngle) * 14 + 8);
        const sunZ = Math.sin(sunAngle * 0.7) * 12 + 4;
        houseDirLight.position.set(sunX, sunY, sunZ);
        cinemaRimLight.position.set(-sunX * 0.85, 8.5, -sunZ * 0.85);
        return;
      }

      if (ctx?.lightingMood === 'dramatic_spotlight' || ctx?.soapSpotlightMode) {
        const darkBg = '#1b1512';
        scene.background = new THREE.Color(darkBg);
        renderer.setClearColor(darkBg, 1);
        scene.fog = null;
        scene.environmentIntensity = 0.24;
        houseHemiLight.color.set('#ffdfb0');
        houseHemiLight.groundColor.set('#382920');
        houseHemiLight.intensity = 0.68;
        houseDirLight.color.set('#ffe5b4');
        houseDirLight.intensity = 2.1;
        houseDirLight.position.set(1.6, 7.2, 2.0);
        cinemaRimLight.color.set('#ffd4b8');
        cinemaRimLight.intensity = 1.35;
        cinemaRimLight.position.set(-2.2, 3.2, -3.6);
        return;
      }

      if (inBathroom || ctx?.lightingMood === 'bathroom_natural') {
        const bathBg = '#f2eee6';
        scene.background = new THREE.Color(bathBg);
        renderer.setClearColor(bathBg, 1);
        scene.fog = null;
        scene.environmentIntensity = 0.48;
        houseHemiLight.color.set('#fffcf6');
        houseHemiLight.groundColor.set('#cec2b4');
        houseHemiLight.intensity = 1.68;
        houseDirLight.color.set('#fff7eb');
        houseDirLight.intensity = 1.65;
        houseDirLight.position.set(3.2, 7.2, 4.5);
        cinemaRimLight.color.set('#d8ecff');
        cinemaRimLight.intensity = 0.78;
        cinemaRimLight.position.set(-3.0, 4.5, -4.0);
        return;
      }

      if (ctx?.lightingMood === 'diplomatic_tense' || ctx?.lightingMood === 'warm_dawn') {
        const hallBg = ctx.lightingMood === 'diplomatic_tense' ? '#3f342d' : '#4e4035';
        scene.background = new THREE.Color(hallBg);
        renderer.setClearColor(hallBg, 1);
        scene.fog = new THREE.Fog(hallBg, 16, 48);
        scene.environmentIntensity = 0.38;
        houseHemiLight.color.set('#ffe9c8');
        houseHemiLight.groundColor.set('#785d4a');
        houseHemiLight.intensity = 1.28;
        houseDirLight.color.set('#ffdba3');
        houseDirLight.intensity = 2.15;
        houseDirLight.position.set(5.5, 9.0, 5.2);
        cinemaRimLight.color.set(ctx.lightingMood === 'diplomatic_tense' ? '#9ec4f5' : '#ffd6a3');
        cinemaRimLight.intensity = ctx.lightingMood === 'diplomatic_tense' ? 1.25 : 1.05;
        cinemaRimLight.position.set(-6.0, 6.5, -7.5);
        return;
      }

      if (ctx?.lightingMood === 'golden_epic') {
        const epicSky = currentVideoStage === 'mapa_mediterraneo' ? '#3d332a' : '#e4d6be';
        scene.background = new THREE.Color(epicSky);
        renderer.setClearColor(epicSky, 1);
        scene.environmentIntensity = 0.47;
        scene.fog =
          currentVideoStage === 'mapa_mediterraneo'
            ? null
            : new THREE.Fog(epicSky, 28 * distScale, 92 * distScale);
        houseHemiLight.color.set('#fff3d6');
        houseHemiLight.groundColor.set('#8f7053');
        houseHemiLight.intensity = 1.5;
        houseDirLight.color.set('#ffe0a8');
        houseDirLight.intensity = 2.45;
        houseDirLight.position.set(14, 11.5, 9.5);
        cinemaRimLight.color.set('#b9d8ff');
        cinemaRimLight.intensity = 1.15;
        cinemaRimLight.position.set(-12, 8.5, -11);
        return;
      }

      // Standard interactive Mediterranean daylight fallback
      const medSky = histScenario === 'campamento_legiones' ? '#d4e6f5' : '#d9ebfa';
      scene.background = new THREE.Color(medSky);
      renderer.setClearColor(medSky, 1);
      scene.environmentIntensity = 0.42;
      scene.fog = new THREE.Fog(medSky, 30 * distScale, 96 * distScale);
      houseHemiLight.color.set('#fff9ea');
      houseHemiLight.groundColor.set('#9b836a');
      houseHemiLight.intensity = 1.52;
      houseDirLight.color.set('#fff1d2');
      houseDirLight.intensity = 2.18;
      cinemaRimLight.color.set('#cfe3ff');
      cinemaRimLight.intensity = 0.65;
      cinemaRimLight.position.set(-10, 7, -10);
    };

    const syncEnvironmentAndLights = () => {
      const inFlight = isFlightActive();
      const inLocomotion = isLocomotionActive();
      const inHistorical = isHistoricalActive();
      const histScenario = inHistorical ? resolveHistoricalScenario() : null;
      const inBathroom = inHistorical && histScenario === 'bano_moderno';
      const flightEnv = currentFlightConfig?.environment ?? 'bosque';
      const inHouse = isHouseActive() || (inFlight && flightEnv === 'casa');
      const inTrain = isTrainActive() || (inFlight && flightEnv === 'ultimo_tren');
      const inFlightBosque = inFlight && flightEnv === 'bosque';
      const inLab = currentSection === 'laboratorio';
      const pedroInLab = inLab && isPedroInFacialLab();
      const effAnimalMode = resolveEffectiveAnimalMode();
      const inCharacters =
        isAnimaActive() ||
        isCreatorActive() ||
        isAnimalsActive() ||
        isVestidorCustomActive() ||
        (inLab && !pedroInLab);
      const inAquatic = isAnimalsActive() && effAnimalMode === 'aquatic';
      const inCreatures = isCreaturesActive();
      const inAnatomy = isAnatomyActive();
      studioLights.visible =
        (!inHouse &&
          !inTrain &&
          !inFlightBosque &&
          !inHistorical &&
          !inCharacters &&
          !inCreatures &&
          !inAnatomy) ||
        pedroInLab ||
        inLocomotion;
      houseLights.visible = inHouse || inFlightBosque || inHistorical;
      trainLights.visible = inTrain;
      animaLights.visible =
        (inCharacters && !inAquatic && !inCreatures && !inAnatomy) ||
        (inLab && pedroInLab) ||
        inLocomotion;
      aquaticLights.visible = inAquatic;
      creatureLights.visible = inCreatures;
      anatomyLights.visible = inAnatomy;
      animaFloorMesh.visible =
        ((inCharacters && !inAquatic && !inCreatures && !inAnatomy) || inLab) && !inLocomotion;
      floorCatchMesh.visible =
        !inHouse &&
        !inTrain &&
        !inFlightBosque &&
        !inHistorical &&
        !inCharacters &&
        !inLab &&
        !inCreatures &&
        !inAnatomy &&
        !inLocomotion;

      // Enable local clipping planes only inside Anatomy stages
      renderer.localClippingEnabled = inAnatomy;

      // Enable shadow pass when studio shadow-casting lights or historical shadow toggle is active
      const shadowsNeeded =
        !isSoftwareGl &&
        (studioLights.visible || (inHistorical && currentHistoricalState.shadowsEnabled));
      renderer.shadowMap.enabled = shadowsNeeded;
      keyLight.castShadow = !isSoftwareGl && studioLights.visible;
      if (shadowsNeeded) {
        renderer.shadowMap.needsUpdate = true;
      }

      // Always clear fog outside underwater aquatic mode, horror creature stages, or distant outdoor historical horizon
      scene.fog = null;

      cinemaRimLight.intensity = 0;

      if (inHistorical) {
        applyHistoricalCinematicLighting(0);
      } else if (inLocomotion) {
        const locoBg = '#edf2f7';
        scene.background = new THREE.Color(locoBg);
        renderer.setClearColor(locoBg, 1);
        scene.environmentIntensity = 0.42;
      } else if (inAnatomy) {
        const tab = resolveEffectiveAnatomyTab();
        const isXRay =
          (tab === 'humana' && resolveEffectiveAnatomyConfig().viewMode === 'rayos_x') ||
          (tab === 'veterinaria' && resolveEffectiveVetConfig().viewMode === 'rayos_x') ||
          (tab === 'comparada' && resolveEffectiveComparativeConfig().viewStyle === 'rayos_x');
        const bgHex = isXRay ? '#0b1623' : '#edf2f7';
        scene.background = new THREE.Color(bgHex);
        renderer.setClearColor(bgHex, 1);
        scene.environmentIntensity = isXRay ? 0.14 : 0.34;
        anatomyPedestalMat.color.set(isXRay ? '#1e293b' : '#cbd5e1');
      } else if (inCreatures) {
        const effCreature = resolveEffectiveCreatureDraft();
        const lighting = CREATURE_STAGE_LIGHTING[effCreature.stage];
        const isDarkStage = effCreature.stage !== 'estudio';
        scene.background = new THREE.Color(lighting.backgroundHex);
        renderer.setClearColor(lighting.backgroundHex, 1);
        if (isDarkStage) {
          scene.fog = new THREE.Fog(lighting.fogHex, lighting.fogNear, lighting.fogFar);
        }
        scene.environmentIntensity = isDarkStage ? 0.14 : 0.25;
        creatureAmbientLight.color.set(lighting.hemiSkyHex);
        creatureAmbientLight.intensity = isDarkStage ? 0.34 : 0.45;
        creatureHemiLight.color.set(lighting.hemiSkyHex);
        creatureHemiLight.groundColor.set(lighting.hemiGroundHex);
        creatureHemiLight.intensity = lighting.hemiIntensity;
        creatureKeyLight.color.set(lighting.keyHex);
        creatureKeyLight.intensity = lighting.keyIntensity;
        creatureRimLight.color.set(lighting.rimHex);
        creatureRimLight.intensity = lighting.rimIntensity;
      } else if (inAquatic) {
        const lighting = AQUATIC_ENVIRONMENT_LIGHTING[currentAquaticState.sequence.environment];
        scene.background = new THREE.Color(lighting.backgroundHex);
        renderer.setClearColor(lighting.backgroundHex, 1);
        scene.fog = new THREE.FogExp2(lighting.fogHex, lighting.fogDensity);
        scene.environmentIntensity = 0.24;

        aquaticAmbientLight.color.set(lighting.ambientHex);
        aquaticAmbientLight.intensity = lighting.ambientIntensity;
        aquaticHemiLight.color.set(lighting.hemiSkyHex);
        aquaticHemiLight.groundColor.set(lighting.hemiGroundHex);
        aquaticHemiLight.intensity = 1.18;
        aquaticKeyLight.color.set(lighting.keyHex);
        aquaticKeyLight.intensity = lighting.keyIntensity;
      } else if (inFlightBosque) {
        const skyHex = '#cbe4f8';
        scene.background = new THREE.Color(skyHex);
        renderer.setClearColor(skyHex, 1);
        scene.environmentIntensity = 0.44;

        houseHemiLight.color.set('#f4fbff');
        houseHemiLight.groundColor.set('#a8cc88');
        houseHemiLight.intensity = 1.88;
        houseDirLight.color.set('#fff5dc');
        houseDirLight.intensity = 2.15;
      } else if (inHouse) {
        const useNight = !inFlight && currentHouseNight;
        const bgHex = useNight ? '#243447' : '#eee1ca';
        scene.background = new THREE.Color(bgHex);
        renderer.setClearColor(bgHex, 1);
        scene.environmentIntensity = useNight ? 0.16 : 0.35;

        houseHemiLight.color.set(useNight ? '#adc5f1' : '#fff9ea');
        houseHemiLight.groundColor.set('#91735d');
        houseHemiLight.intensity = useNight ? 0.83 : 1.45;
        houseDirLight.color.set(useNight ? '#b4c8f2' : '#fff1d6');
        houseDirLight.intensity = useNight ? 0.72 : 2.05;
      } else if (inTrain) {
        const hazeHex = '#7c93a5';
        scene.background = new THREE.Color(hazeHex);
        renderer.setClearColor(hazeHex, 1);

        const pedroIndoors = !inFlight && currentPedroTrainSpot !== 'vias';
        const viewingInterior = !inFlight && isTrainViewInterior(currentTrainView);
        scene.environmentIntensity = viewingInterior || pedroIndoors ? 0.18 : 0.3;

        trainHemiLight.color.set(pedroIndoors ? '#e8d7be' : '#cfe1ee');
        trainHemiLight.groundColor.set(pedroIndoors ? '#4d3a2c' : '#665341');
        trainHemiLight.intensity = pedroIndoors ? 0.82 : 1.05;

        trainSunLight.intensity = pedroIndoors ? 0.45 : 1.95;
        trainFillLight.intensity = pedroIndoors ? 0.35 : 0.58;

        if (!inFlight && currentPedroTrainSpot === 'cabina') {
          trainInteriorLamp.position.set(
            (TRAIN_INTERIOR_LAMPS.cab[0] - 0.35) * TRAIN_SCENE_SCALE,
            (TRAIN_INTERIOR_LAMPS.cab[1] - 0.18) * TRAIN_SCENE_SCALE,
            -0.1 * TRAIN_SCENE_SCALE
          );
          trainInteriorLamp.intensity = 2.4;
        } else if (!inFlight && currentPedroTrainSpot === 'vagon') {
          trainInteriorLamp.position.set(
            -5.65 * TRAIN_SCENE_SCALE,
            (TRAIN_INTERIOR_LAMPS.wagonFront[1] - 0.22) * TRAIN_SCENE_SCALE,
            0.22 * TRAIN_SCENE_SCALE
          );
          trainInteriorLamp.intensity = 2.5;
        } else {
          trainInteriorLamp.intensity = 0;
        }
      } else if (inLab) {
        scene.background = new THREE.Color('#efe9e0');
        renderer.setClearColor('#efe9e0', 1);
        scene.environmentIntensity = pedroInLab ? 0.42 : 0.0;
      } else if (inCharacters) {
        scene.background = new THREE.Color('#e9e2d8');
        renderer.setClearColor('#e9e2d8', 1);
        scene.environmentIntensity = 0.0;
      } else {
        scene.background = new THREE.Color(0xffffff);
        renderer.setClearColor(0xffffff, 1);
        scene.environmentIntensity = 0.45;
      }
    };

    const syncHouseCompanionsLayout = () => {
      if (!isHouseActive()) {
        houseCompanionsStage.visible = false;
        return;
      }
      houseCompanionsStage.visible = true;
      const viewMode: 'exterior' | 'full' | 'room' = isHouseRoomView(currentHouseView)
        ? 'room'
        : currentHouseView;
      const activeRoom: HouseRoomId = isHouseRoomView(currentHouseView)
        ? currentHouseView
        : 'sala';

      const activeIds = new Set(Object.keys(currentHouseCompanions));
      for (const [cachedId, cachedHandle] of houseCompanionCache.entries()) {
        if (!activeIds.has(cachedId)) {
          cachedHandle.group.visible = false;
        }
      }

      for (const perch of housePerchCache.values()) {
        perch.visible = false;
      }

      for (const [id, cfg] of Object.entries(currentHouseCompanions)) {
        if (!cfg || !cfg.visible) {
          const existing = houseCompanionCache.get(id);
          if (existing) existing.group.visible = false;
          continue;
        }
        const handle = getOrCreateHouseCompanion(id);
        const roomVisible = isHouseRoomVisible(cfg.room, viewMode, activeRoom);
        handle.group.visible = roomVisible;
        if (roomVisible) {
          const posY = typeof cfg.y === 'number' && Number.isFinite(cfg.y) ? cfg.y : 0;
          handle.group.position.set(cfg.x, posY, cfg.z);
          handle.group.rotation.set(0, cfg.yaw, 0);
          if (handle.setPerchSurface) {
            handle.setPerchSurface(cfg.perchSurface ?? 'suelo');
          }
          handle.setAction(cfg.action, animaTimeSec, isSoftwareGl);
          handle.update(animaTimeSec);

          const anchor = cfg.perchAnchorId ? findBirdScenarioAnchor(cfg.perchAnchorId) : undefined;
          if (anchor && anchor.needsVisualPerch && (anchor.surface === 'rama' || anchor.surface === 'percha')) {
            const pKey = `${id}:${anchor.id}`;
            let perchStand = housePerchCache.get(pKey);
            if (!perchStand) {
              perchStand = createScenarioPerchStand(anchor.surface, anchor.barRadius, posY);
              houseCompanionsStage.add(perchStand);
              housePerchCache.set(pKey, perchStand);
            }
            perchStand.visible = true;
            perchStand.position.set(cfg.x, posY, cfg.z);
            perchStand.rotation.set(0, cfg.yaw, 0);
          }
        }
      }
    };

    const syncTrainBirdsLayout = () => {
      if (!isTrainActive()) {
        trainBirdsStage.visible = false;
        return;
      }
      trainBirdsStage.visible = true;
      for (const h of trainBirdCache.values()) h.group.visible = false;
      for (const p of trainPerchCache.values()) p.visible = false;

      for (const [birdId, placement] of Object.entries(currentTrainBirds)) {
        if (!placement?.visible) continue;
        const anchor = findBirdScenarioAnchor(placement.anchorId);
        if (!anchor) continue;
        let handle = trainBirdCache.get(birdId);
        if (!handle) {
          handle = createAnimaCharacter(birdId, { outline: true, action: 'idle' });
          trainBirdsStage.add(handle.group);
          trainBirdCache.set(birdId, handle);
        }
        handle.group.visible = true;
        handle.group.position.set(anchor.position[0], anchor.position[1], anchor.position[2]);
        handle.group.rotation.set(0, anchor.yaw, 0);
        handle.setPerchSurface?.(anchor.surface);
        handle.setAction(anchor.surface === 'rama' || anchor.surface === 'percha' ? 'sit' : 'idle', animaTimeSec, true);
        handle.update(animaTimeSec);

        if (anchor.needsVisualPerch && (anchor.surface === 'rama' || anchor.surface === 'percha')) {
          const pKey = `${birdId}:${anchor.id}`;
          let perchStand = trainPerchCache.get(pKey);
          if (!perchStand) {
            perchStand = createScenarioPerchStand(
              anchor.surface,
              anchor.barRadius,
              Math.max(0.35, anchor.position[1] + 0.295)
            );
            trainBirdsStage.add(perchStand);
            trainPerchCache.set(pKey, perchStand);
          }
          perchStand.visible = true;
          perchStand.position.set(anchor.position[0], anchor.position[1], anchor.position[2]);
          perchStand.rotation.set(0, anchor.yaw, 0);
        }
      }
    };

    const syncPedroStageLayout = () => {
      if (currentSection === 'laboratorio') {
        syncFacialLabActorsLayout();
        return;
      }
      if (!isHistoricalActive() && pedroHistoricalOutfitApplied) {
        pedroAsset.applyOutfit(currentPedroOutfit);
        pedroHistoricalOutfitApplied = false;
      }
      if (isHistoricalActive()) {
        const actorId = resolveEffectiveHistoricalActorId();
        pedroAsset.group.visible = actorId === 'pedro';
        if (glbHandle) glbHandle.group.visible = false;
        contactShadowMesh.visible = false;
        return;
      }
      if (
        currentSection === 'objetos' ||
        isVideoPropsActive() ||
        isAnimaActive() ||
        isCreatorActive() ||
        isAnimalsActive() ||
        isCreaturesActive() ||
        isAnatomyActive() ||
        isFlightActive() ||
        isLocomotionActive() ||
        isVestidorCustomActive()
      ) {
        pedroAsset.group.visible = false;
        if (glbHandle) glbHandle.group.visible = false;
        contactShadowMesh.visible = currentSection === 'objetos' || isVideoPropsActive();
        return;
      }

      if (isVestidorPedroActive()) {
        pedroAsset.group.visible = true;
        pedroAsset.group.position.set(0, 0, 0);
        pedroAsset.group.rotation.set(0, 0, 0);
        if (glbHandle) glbHandle.group.visible = false;
        contactShadowMesh.visible = true;
        contactShadowMesh.scale.set(1.05, 1, 0.72);
        contactShadowMesh.position.set(0, 0.0012, 0.01);
        return;
      }

      if (isTrainActive()) {
        const effMode = getEffectivePedroMode();
        if (!currentPedroTrainVisible) {
          pedroAsset.group.visible = false;
          if (glbHandle) glbHandle.group.visible = false;
          contactShadowMesh.visible = false;
          return;
        }

        const spot = currentPedroTrainPos;
        const yaw = currentPedroTrainYaw;
        contactShadowMesh.visible = true;

        if (effMode === 'base') {
          pedroAsset.group.visible = true;
          pedroAsset.group.position.set(spot.x, spot.y, spot.z);
          pedroAsset.group.rotation.set(0, yaw, 0);
          if (glbHandle) glbHandle.group.visible = false;
          contactShadowMesh.scale.set(0.74, 1, 0.52);
          contactShadowMesh.position.set(spot.x, spot.y + 0.014, spot.z);
        } else if (effMode === 'glb' && glbHandle) {
          pedroAsset.group.visible = false;
          glbHandle.group.visible = true;
          glbHandle.group.position.set(spot.x, spot.y, spot.z);
          glbHandle.group.rotation.set(0, yaw, 0);
          contactShadowMesh.scale.set(0.74, 1, 0.52);
          contactShadowMesh.position.set(spot.x, spot.y + 0.014, spot.z);
        } else if (effMode === 'compare' && glbHandle) {
          const rx = Math.cos(yaw) * 0.34;
          const rz = -Math.sin(yaw) * 0.34;
          pedroAsset.group.visible = true;
          pedroAsset.group.position.set(spot.x - rx, spot.y, spot.z - rz);
          pedroAsset.group.rotation.set(0, yaw, 0);
          glbHandle.group.visible = true;
          glbHandle.group.position.set(spot.x + rx, spot.y, spot.z + rz);
          glbHandle.group.rotation.set(0, yaw, 0);
          contactShadowMesh.scale.set(1.36, 1, 0.58);
          contactShadowMesh.position.set(spot.x, spot.y + 0.014, spot.z);
        }
        return;
      }

      if (isHouseActive()) {
        const viewMode: 'exterior' | 'full' | 'room' = isHouseRoomView(currentHouseView)
          ? 'room'
          : currentHouseView;
        const activeRoom: HouseRoomId = isHouseRoomView(currentHouseView)
          ? currentHouseView
          : 'sala';
        const pedroRoom = nearestHouseRoom(currentPedroHousePos);
        const roomVisible = isHouseRoomVisible(pedroRoom, viewMode, activeRoom);
        const showPedro = currentPedroHouseVisible && roomVisible;
        const effMode = getEffectivePedroMode();

        if (!showPedro) {
          pedroAsset.group.visible = false;
          if (glbHandle) glbHandle.group.visible = false;
          contactShadowMesh.visible = false;
          return;
        }

        const { x, z } = currentPedroHousePos;
        const py = currentPedroHouseY;
        const yaw = currentPedroHouseYaw;
        contactShadowMesh.visible = true;

        if (effMode === 'base') {
          pedroAsset.group.visible = true;
          pedroAsset.group.position.set(x, py, z);
          pedroAsset.group.rotation.set(0, yaw, 0);
          if (glbHandle) glbHandle.group.visible = false;
          contactShadowMesh.scale.set(0.76, 1, 0.54);
          contactShadowMesh.position.set(x, py + 0.016, z);
        } else if (effMode === 'glb' && glbHandle) {
          pedroAsset.group.visible = false;
          glbHandle.group.visible = true;
          glbHandle.group.position.set(x, py, z);
          glbHandle.group.rotation.set(0, yaw, 0);
          contactShadowMesh.scale.set(0.76, 1, 0.54);
          contactShadowMesh.position.set(x, py + 0.016, z);
        } else if (effMode === 'compare' && glbHandle) {
          const rx = Math.cos(yaw) * 0.36;
          const rz = -Math.sin(yaw) * 0.36;
          pedroAsset.group.visible = true;
          pedroAsset.group.position.set(x - rx, py, z - rz);
          pedroAsset.group.rotation.set(0, yaw, 0);
          glbHandle.group.visible = true;
          glbHandle.group.position.set(x + rx, py, z + rz);
          glbHandle.group.rotation.set(0, yaw, 0);
          contactShadowMesh.scale.set(1.42, 1, 0.62);
          contactShadowMesh.position.set(x, py + 0.016, z);
        }
        return;
      }

      const effMode = getEffectivePedroMode();
      const isCloseUp =
        activePresetId === 'primer_plano' || activePresetId === 'primer_plano_34';
      contactShadowMesh.visible = true;

      if (effMode === 'base') {
        pedroAsset.group.visible = true;
        pedroAsset.group.position.set(0, 0, 0);
        pedroAsset.group.rotation.set(0, 0, 0);
        if (glbHandle) glbHandle.group.visible = false;
        contactShadowMesh.scale.set(1.05, 1, 0.72);
        contactShadowMesh.position.set(0, 0.0012, 0.01);
      } else if (effMode === 'glb' && glbHandle) {
        pedroAsset.group.visible = false;
        glbHandle.group.visible = true;
        glbHandle.group.position.set(0, 0, 0);
        glbHandle.group.rotation.set(0, 0, 0);
        contactShadowMesh.scale.set(1.05, 1, 0.72);
        contactShadowMesh.position.set(0, 0.0012, 0.01);
      } else if (effMode === 'compare' && glbHandle) {
        const sepX = isCloseUp ? 0.3 : 0.76;
        pedroAsset.group.visible = true;
        pedroAsset.group.position.set(-sepX, 0, 0);
        pedroAsset.group.rotation.set(0, 0, 0);
        glbHandle.group.visible = true;
        glbHandle.group.position.set(sepX, 0, 0);
        glbHandle.group.rotation.set(0, 0, 0);
        contactShadowMesh.scale.set(isCloseUp ? 1.55 : 2.35, 1, 0.78);
        contactShadowMesh.position.set(0, 0.0012, 0.01);
      }
    };

    const computePedroPresetFraming = (viewId: CameraViewId, cw: number, ch: number) => {
      const preset = CAMERA_PRESETS[viewId];
      const basePos = computePresetPosition(viewId);
      const effMode = getEffectivePedroMode();
      const isCloseUp = viewId === 'primer_plano' || viewId === 'primer_plano_34';
      const isPortrait = cw < ch;
      const isPortraitCloseUp = isPortrait && isCloseUp;
      const portraitShiftY = isPortraitCloseUp ? -0.105 : 0;

      let targetY = preset.target[1];
      if (isCloseUp && glbHandle) {
        if (effMode === 'glb') {
          targetY = glbHandle.summary.headTargetY;
        } else if (effMode === 'compare') {
          targetY = (preset.target[1] + glbHandle.summary.headTargetY) * 0.5;
        }
      }
      const deltaY = targetY - preset.target[1] + portraitShiftY;

      let zoom = computePresetZoom(viewId, cw, ch) * (isPortraitCloseUp ? 0.86 : 1.0);
      if (effMode === 'compare' && glbHandle) {
        const frustum = computeOrthoFrustum(cw, ch);
        if (isCloseUp) {
          zoom =
            Math.max(
              1.05,
              Math.min(frustum.visibleHeight / 0.66, frustum.visibleWidth / 1.04)
            ) * (isPortrait ? 0.88 : 1.0);
        } else if (preset.isFullBodyReference) {
          zoom = isPortrait ? 0.72 : 0.92;
        } else {
          // Uniforme detail comparison
          zoom = Math.max(1.0, zoom * 0.62);
        }
      }

      return {
        pos: [basePos[0], basePos[1] + deltaY, basePos[2]] as [number, number, number],
        target: [preset.target[0], preset.target[1] + deltaY, preset.target[2]] as [
          number,
          number,
          number,
        ],
        zoom,
      };
    };

    const applyPreset = (viewId: CameraViewId, instant = false) => {
      activePresetId = viewId;
      if (currentSection === 'objetos' || currentSection === 'casa') return;
      syncPedroStageLayout();
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const framing = computePedroPresetFraming(viewId, cw, ch);

      _desiredPos.set(framing.pos[0], framing.pos[1], framing.pos[2]);
      _desiredTarget.set(framing.target[0], framing.target[1], framing.target[2]);
      setCameraGoal(_desiredPos, _desiredTarget, framing.zoom, instant);
    };

    const setHouseCameraGoal = (
      viewId: HouseViewId,
      showRoof: boolean,
      instant: boolean
    ) => {
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const pose = getHouseViewCamera(viewId, cw / ch, showRoof);
      if (instant || isSoftwareGl) {
        houseTransition.active = false;
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
        if (isSoftwareGl) {
          renderer.render(scene, houseCamera);
        }
        updateViewportDebugMetrics();
      } else {
        houseTransition.targetPos.set(...pose.position);
        houseTransition.targetLookAt.set(...pose.target);
        houseTransition.targetFov = pose.fov;
        houseTransition.active = true;
      }
      lastFrameTime = performance.now();
      requestRender();
    };

    const applyHouseView = (viewId: HouseViewId, instant = false) => {
      currentHouseView = viewId;
      if (currentSection !== 'casa' || currentScenario !== 'casa') return;
      const handle = ensureHouseHandle();
      handle.applyState(
        {
          viewId: currentHouseView,
          showRoof: currentHouseShowRoof,
          doors: currentHouseDoors,
          isNight: currentHouseNight,
        },
        instant || isSoftwareGl
      );
      syncEnvironmentAndLights();
      syncPedroStageLayout();
      syncHouseCompanionsLayout();
      syncPlacedObjectsAndGizmo();
      houseControls.minDistance = 1.2;
      houseControls.maxDistance = 75;
      houseControls.minPolarAngle = 0.05;
      houseControls.maxPolarAngle = Math.PI * 0.49;
      setHouseCameraGoal(viewId, currentHouseShowRoof, instant);
    };

    const updateHouseOptions = (
      viewId: HouseViewId,
      showRoof: boolean,
      doors: HouseDoorOpenStates,
      isNight: boolean
    ) => {
      const roofChanged = showRoof !== currentHouseShowRoof;
      currentHouseView = viewId;
      currentHouseShowRoof = showRoof;
      currentHouseDoors = { ...doors };
      currentHouseNight = isNight;
      if (houseHandle) {
        houseHandle.applyState(
          {
            viewId: currentHouseView,
            showRoof: currentHouseShowRoof,
            doors: currentHouseDoors,
            isNight: currentHouseNight,
          },
          isSoftwareGl
        );
      }
      if (currentSection === 'casa' && currentScenario === 'casa') {
        syncEnvironmentAndLights();
        syncPedroStageLayout();
        syncHouseCompanionsLayout();
        if (roofChanged && currentHouseView === 'dormitorio') {
          setHouseCameraGoal('dormitorio', currentHouseShowRoof, isSoftwareGl);
        }
        lastFrameTime = performance.now();
        if (isSoftwareGl) renderer.render(scene, houseCamera);
        requestRender();
      }
    };

    const updatePedroHousePlacement = (
      visible: boolean,
      pos: HousePoint2D,
      y: number,
      yaw: number
    ) => {
      currentPedroHouseVisible = visible;
      currentPedroHousePos = { ...pos };
      currentPedroHouseY = y;
      currentPedroHouseYaw = yaw;
      if (currentSection === 'casa' && currentScenario === 'casa') {
        syncPedroStageLayout();
        syncPlacedObjectsAndGizmo();
        lastFrameTime = performance.now();
        if (isSoftwareGl) {
          renderer.render(scene, houseCamera);
          updateViewportDebugMetrics();
        }
        requestRender();
      }
    };

    const updateHouseCompanions = (companions: HouseCompanionsMap) => {
      currentHouseCompanions = { ...companions };
      if (currentSection === 'casa' && currentScenario === 'casa') {
        if (isSoftwareGl) {
          animaTimeSec = Math.max(animaTimeSec, 0.75);
        }
        syncHouseCompanionsLayout();
        lastFrameTime = performance.now();
        if (isSoftwareGl) renderer.render(scene, houseCamera);
        requestRender();
      }
    };

    const setTrainCameraGoal = (viewId: TrainViewId, instant: boolean) => {
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const pose = getTrainViewCamera(viewId, cw / ch);
      houseControls.minDistance = pose.minDistance;
      houseControls.maxDistance = pose.maxDistance;
      houseControls.minPolarAngle = pose.minPolarAngle;
      houseControls.maxPolarAngle = pose.maxPolarAngle;

      if (instant || isSoftwareGl) {
        houseTransition.active = false;
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
        if (trainHandle) {
          trainHandle.update(0.016, houseCamera.position);
        }
        if (isSoftwareGl) {
          renderer.render(scene, houseCamera);
        }
        updateViewportDebugMetrics();
      } else {
        houseTransition.targetPos.set(...pose.position);
        houseTransition.targetLookAt.set(...pose.target);
        houseTransition.targetFov = pose.fov;
        houseTransition.active = true;
      }
      lastFrameTime = performance.now();
      requestRender();
    };

    const applyTrainView = (viewId: TrainViewId, instant = false) => {
      currentTrainView = viewId;
      if (currentSection !== 'casa' || currentScenario !== 'ultimo_tren') return;
      const handle = ensureTrainHandle();
      handle.applyState({
        viewId: currentTrainView,
        groupVisibility: currentTrainGroups,
      });
      syncEnvironmentAndLights();
      syncPedroStageLayout();
      setTrainCameraGoal(viewId, instant);
    };

    const updateTrainGroups = (groups: Record<TrainGroupId, boolean>) => {
      currentTrainGroups = { ...groups };
      if (trainHandle) {
        trainHandle.applyState({
          viewId: currentTrainView,
          groupVisibility: currentTrainGroups,
        });
      }
      if (currentSection === 'casa' && currentScenario === 'ultimo_tren') {
        lastFrameTime = performance.now();
        if (isSoftwareGl) {
          trainHandle?.update(0, houseCamera.position);
          renderer.render(scene, houseCamera);
        }
        requestRender();
      }
    };

    const syncPlacedObjectsAndGizmo = () => {
      const inScenarios = isHouseActive() || isTrainActive();
      const activeScenarioKey: ScenarioId = isTrainActive() ? 'ultimo_tren' : 'casa';
      placedObjectsStage.visible = inScenarios;

      const desiredIds = new Set(currentPlacedObjects.map((obj) => obj.id));
      for (const [id, runtime] of placedRuntimeMap.entries()) {
        if (!desiredIds.has(id)) {
          placedObjectsStage.remove(runtime.root);
          runtime.dispose();
          placedRuntimeMap.delete(id);
        }
      }

      for (const obj of currentPlacedObjects) {
        let runtime = placedRuntimeMap.get(obj.id);
        if (!runtime) {
          runtime = sceneAssetPool.spawnInstance(obj.id, obj.propId);
          placedObjectsStage.add(runtime.root);
          placedRuntimeMap.set(obj.id, runtime);
        }
        runtime.root.visible = inScenarios && obj.scenario === activeScenarioKey;
        if (runtime.root.visible) {
          runtime.root.position.set(obj.x, obj.y, obj.z);
          runtime.root.rotation.set(0, obj.yaw, 0);
        }
      }
      if (inScenarios && hasVisibleAnimatedVegetation()) {
        sceneAssetPool.stepWind(0, houseCamera.position);
      }

      if (
        currentSection !== 'casa' ||
        !currentSceneEditMode ||
        currentSurfacePickMode ||
        !currentSelectedElementId
      ) {
        selectionGizmo.group.visible = false;
        return;
      }

      const info = getElementInfo(currentSelectedElementId);
      const isPedroVisibleInMesh =
        currentSelectedElementId !== 'pedro' ||
        pedroAsset.group.visible ||
        Boolean(glbHandle?.group.visible);

      if (info && info.visible && isPedroVisibleInMesh) {
        selectionGizmo.group.visible = true;
        selectionGizmo.updateTarget(info.pos, info.radius, isGizmoDragging);
      } else {
        selectionGizmo.group.visible = false;
      }
    };

    const updateSceneEditorState = (
      editMode: boolean,
      objects: ScenePlacedObject[],
      selectedId: SceneSelectionId,
      surfacePick: boolean
    ) => {
      currentSceneEditMode = editMode;
      currentPlacedObjects = [...objects];
      currentSelectedElementId = selectedId;
      currentSurfacePickMode = surfacePick;
      if (!editMode && isGizmoDragging) {
        endGizmoDrag(false);
      }
      syncPlacedObjectsAndGizmo();
      if (currentSection === 'casa') {
        lastFrameTime = performance.now();
        if (isSoftwareGl) {
          if (currentScenario === 'ultimo_tren') {
            trainHandle?.update(0, houseCamera.position);
          }
          renderer.render(scene, houseCamera);
          updateViewportDebugMetrics();
        }
        requestRender();
      }
    };

    const focusSelectedElement = () => {
      if (currentSection !== 'casa' || !currentSelectedElementId) return;
      const info = getElementInfo(currentSelectedElementId);
      if (!info) return;
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const pose = computeFocusCameraForElement(info.pos, info.radius, info.height, cw / ch, 0.72);
      if (isSoftwareGl) {
        houseTransition.active = false;
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
        if (currentScenario === 'ultimo_tren') {
          trainHandle?.update(0, houseCamera.position);
        }
        renderer.render(scene, houseCamera);
        updateViewportDebugMetrics();
      } else {
        houseTransition.targetPos.set(...pose.position);
        houseTransition.targetLookAt.set(...pose.target);
        houseTransition.targetFov = pose.fov;
        houseTransition.active = true;
      }
      lastFrameTime = performance.now();
      requestRender();
    };

    const updatePedroTrainPlacement = (
      visible: boolean,
      spotId: TrainPedroSpotId,
      pos: { x: number; y: number; z: number },
      yaw: number
    ) => {
      currentPedroTrainVisible = visible;
      currentPedroTrainSpot = spotId;
      currentPedroTrainPos = { ...pos };
      currentPedroTrainYaw = yaw;
      if (currentSection === 'casa' && currentScenario === 'ultimo_tren') {
        syncEnvironmentAndLights();
        syncPedroStageLayout();
        syncPlacedObjectsAndGizmo();
        lastFrameTime = performance.now();
        if (isSoftwareGl) {
          trainHandle?.update(0, houseCamera.position);
          renderer.render(scene, houseCamera);
          updateViewportDebugMetrics();
        }
        requestRender();
      }
    };

    const setAnimaCharacterCameraGoal = (id: AnimaCharacterId, instant: boolean) => {
      syncHouseCameraNear();
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const pose = computeAnimaCharacterCamera(id, cw / ch);
      houseControls.minDistance = pose.minDistance;
      houseControls.maxDistance = pose.maxDistance;
      if (instant || isSoftwareGl) {
        houseTransition.active = false;
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
        if (isSoftwareGl) {
          renderer.render(scene, houseCamera);
        }
      } else {
        houseTransition.targetPos.set(...pose.position);
        houseTransition.targetLookAt.set(...pose.target);
        houseTransition.targetFov = pose.fov;
        houseTransition.active = true;
      }
      lastFrameTime = performance.now();
      requestRender();
    };

    const updateAnimaCharacter = (
      id: AnimaCharacterId,
      action: AnimaActionId,
      outline: boolean,
      playing: boolean,
      recenter = false
    ) => {
      const charChanged = id !== currentAnimaCharId;
      const actionChanged = action !== currentAnimaAction;
      currentAnimaCharId = id;
      currentAnimaAction = action;
      currentAnimaOutline = outline;
      currentAnimaAnimPlaying = playing;

      if (currentSection !== 'personajes') {
        return;
      }

      const activeHandle = getOrCreateAnimaCharacter(id);
      for (const [key, entry] of animaCharCache.entries()) {
        entry.group.visible = key === id;
        entry.setOutline(outline);
      }
      if (isSoftwareGl && (charChanged || actionChanged)) {
        // Advance clock to a lively expressive mid-action pose for crisp instant preview on SwiftShader
        animaTimeSec += 0.55;
      }
      activeHandle.setAction(action, animaTimeSec, isSoftwareGl || charChanged);
      activeHandle.update(animaTimeSec);

      if (charChanged || recenter) {
        setAnimaCharacterCameraGoal(id, recenter || isSoftwareGl);
      } else {
        lastFrameTime = performance.now();
        if (isSoftwareGl) renderer.render(scene, houseCamera);
        requestRender();
      }
    };

    const applyCreatorCamera = (view: CreatorCameraViewId, instant = false) => {
      currentCreatorCameraView = view;
      if (currentSection !== 'creador') return;
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const pose = computeCreatorCameraPose(currentCreatorDraft, view, cw / ch);
      houseControls.minDistance = pose.minDistance;
      houseControls.maxDistance = pose.maxDistance;
      houseControls.minPolarAngle = 0.08;
      houseControls.maxPolarAngle = Math.PI * 0.49;

      if (instant || isSoftwareGl) {
        houseTransition.active = false;
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
        if (isSoftwareGl) {
          renderer.render(scene, houseCamera);
        }
      } else {
        houseTransition.targetPos.set(...pose.position);
        houseTransition.targetLookAt.set(...pose.target);
        houseTransition.targetFov = pose.fov;
        houseTransition.active = true;
      }
      lastFrameTime = performance.now();
      requestRender();
    };

    const updateCreatorPreview = (
      config: CharacterConfig,
      action: AnimaActionId,
      outline: boolean,
      playing: boolean
    ) => {
      const nextBodySig = getCharacterBodySignature(config);
      const outfitChanged = config.outfit !== currentCreatorDraft.outfit;
      const actionChanged = action !== currentCreatorAction;
      currentCreatorDraft = config;
      currentCreatorAction = action;
      currentCreatorOutline = outline;
      currentCreatorAnimPlaying = playing;

      if (currentSection !== 'creador') {
        return;
      }

      const needsRebuild = !creatorPreviewHandle || nextBodySig !== creatorBodySig;
      if (needsRebuild) {
        rebuildCreatorPreviewMesh(config);
      } else if (outfitChanged && creatorPreviewHandle) {
        creatorPreviewHandle.setOutfit?.(config.outfit ?? null);
      }
      if (creatorPreviewHandle) {
        creatorPreviewHandle.setOutline(outline);
        if (isSoftwareGl && actionChanged) {
          creatorTimeSec += 0.55;
        }
        creatorPreviewHandle.setAction(action, creatorTimeSec, isSoftwareGl || needsRebuild);
        creatorPreviewHandle.update(creatorTimeSec);
      }

      lastFrameTime = performance.now();
      if (isSoftwareGl) renderer.render(scene, houseCamera);
      requestRender();
    };

    const applyAnimalCamera = (view: AnimalCameraViewId, instant = false) => {
      currentAnimalCameraView = view;
      if (currentSection !== 'animales' || currentAnimalCreatorMode !== 'mammals') return;
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const props =
        animalPreviewHandle?.proportions ?? computeAnimalProportions(currentAnimalDraft);
      const pose = computeAnimalCreatorCamera(props, view, cw / ch);

      houseControls.minDistance = pose.minDistance;
      houseControls.maxDistance = pose.maxDistance;
      houseControls.minPolarAngle = 0.08;
      houseControls.maxPolarAngle = Math.PI * 0.49;

      if (instant || isSoftwareGl) {
        houseTransition.active = false;
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
        if (isSoftwareGl) {
          renderer.render(scene, houseCamera);
        }
      } else {
        houseTransition.targetPos.set(...pose.position);
        houseTransition.targetLookAt.set(...pose.target);
        houseTransition.targetFov = pose.fov;
        houseTransition.active = true;
      }
      lastFrameTime = performance.now();
      requestRender();
    };

    const applyBirdCamera = (view: BirdCameraViewId, instant = false) => {
      currentBirdCameraView = view;
      if (currentSection !== 'animales' || currentAnimalCreatorMode !== 'birds') return;
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const pose = computeBirdCreatorCamera(currentBirdDraft, view, cw / ch);

      houseControls.minDistance = pose.minDistance;
      houseControls.maxDistance = pose.maxDistance;
      houseControls.minPolarAngle = 0.08;
      houseControls.maxPolarAngle = Math.PI * 0.56;

      if (instant || isSoftwareGl) {
        houseTransition.active = false;
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
        if (isSoftwareGl) {
          renderer.render(scene, houseCamera);
        }
      } else {
        houseTransition.targetPos.set(...pose.position);
        houseTransition.targetLookAt.set(...pose.target);
        houseTransition.targetFov = pose.fov;
        houseTransition.active = true;
      }
      lastFrameTime = performance.now();
      requestRender();
    };

    const applyHerpCamera = (view: HerpCameraViewId, instant = false) => {
      if (currentSection !== 'animales' || currentAnimalCreatorMode !== 'herps') return;
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const pose = computeHerpCreatorCamera(currentHerpState, view, cw / ch);

      houseControls.minDistance = pose.minDistance;
      houseControls.maxDistance = pose.maxDistance;
      houseControls.minPolarAngle = 0.08;
      houseControls.maxPolarAngle = pose.maxPolarAngle;

      if (instant || isSoftwareGl) {
        houseTransition.active = false;
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
        if (isSoftwareGl) {
          renderer.render(scene, houseCamera);
        }
      } else {
        houseTransition.targetPos.set(...pose.position);
        houseTransition.targetLookAt.set(...pose.target);
        houseTransition.targetFov = pose.fov;
        houseTransition.active = true;
      }
      lastFrameTime = performance.now();
      requestRender();
    };

    const applyAquaticCamera = (mode: AquaticCameraMode, instant = false) => {
      if (currentSection !== 'animales' || currentAnimalCreatorMode !== 'aquatic') return;
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const pose = computeAquaticCreatorCamera(currentAquaticState, mode, cw / ch);

      houseControls.minDistance = pose.minDistance;
      houseControls.maxDistance = pose.maxDistance;
      houseControls.minPolarAngle = 0.08;
      houseControls.maxPolarAngle = pose.maxPolarAngle;

      if (instant || isSoftwareGl) {
        houseTransition.active = false;
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
        if (isSoftwareGl) {
          renderer.render(scene, houseCamera);
        }
      } else {
        houseTransition.targetPos.set(...pose.position);
        houseTransition.targetLookAt.set(...pose.target);
        houseTransition.targetFov = pose.fov;
        houseTransition.active = true;
      }
      lastFrameTime = performance.now();
      requestRender();
    };

    const applyArthropodCamera = (instant = false) => {
      if (currentSection !== 'animales' || currentAnimalCreatorMode !== 'arthropods') return;
      syncHouseCameraNear();
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const pose = computeArthropodMacroCamera(currentArthropodState, cw / ch);

      houseControls.minDistance = pose.minDistance;
      houseControls.maxDistance = pose.maxDistance;
      houseControls.minPolarAngle = 0.08;
      houseControls.maxPolarAngle = pose.maxPolarAngle;

      if (instant || isSoftwareGl) {
        houseTransition.active = false;
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
        if (isSoftwareGl) {
          renderer.render(scene, houseCamera);
        }
      } else {
        houseTransition.targetPos.set(...pose.position);
        houseTransition.targetLookAt.set(...pose.target);
        houseTransition.targetFov = pose.fov;
        houseTransition.active = true;
      }
      lastFrameTime = performance.now();
      requestRender();
    };

    const applyFacialLabCamera = (
      view: FacialLabCameraViewId,
      zoom: number,
      instant = false
    ) => {
      if (currentSection !== 'laboratorio' || !currentFacialLab) return;
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const visibleActors = getVisibleFacialLabActors();
      const twoActors = visibleActors.length >= 2;
      const headY =
        visibleActors.length > 0
          ? visibleActors.reduce(
              (acc, a) =>
                acc +
                getCharacterHeadHeightMeters(
                  a.characterId,
                  currentFacialLab?.customCharacters ?? []
                ),
              0
            ) / visibleActors.length
          : 1.54;
      const pose = computeFacialLabCamera(headY, view, zoom, twoActors, cw / ch);

      houseControls.minDistance = pose.minDistance;
      houseControls.maxDistance = pose.maxDistance;
      houseControls.minPolarAngle = 0.14;
      houseControls.maxPolarAngle = Math.PI * 0.62;

      if (instant || isSoftwareGl) {
        houseTransition.active = false;
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
        if (isSoftwareGl) {
          renderer.render(scene, houseCamera);
        }
      } else {
        houseTransition.targetPos.set(...pose.position);
        houseTransition.targetLookAt.set(...pose.target);
        houseTransition.targetFov = pose.fov;
        houseTransition.active = true;
      }
      lastFrameTime = performance.now();
      requestRender();
    };

    const updateFacialLabState = (nextState: FacialLabViewportState) => {
      const prevActorsKey = currentFacialLab
        ? `${currentFacialLab.multiActorMode}:${currentFacialLab.actors.map((a) => a.characterId).join(',')}:${currentFacialLab.activeActorIndex}`
        : '';
      currentFacialLab = nextState;

      if (nextState.seekNonce !== facialLabLastSeekNonce || !nextState.isPlaying) {
        facialLabLastSeekNonce = nextState.seekNonce;
        facialLabPlayheadSec = nextState.playheadSec;
      }

      if (nextState.manualBlinkTrigger.nonce !== facialLabManualBlinkNonce) {
        facialLabManualBlinkNonce = nextState.manualBlinkTrigger.nonce;
        facialLabManualBlinkSide = nextState.manualBlinkTrigger.side;
        facialLabManualBlinkElapsed = 0;
      }

      if (
        nextState.activeGesturePreview &&
        nextState.activeGesturePreview.nonce !== facialLabGestureNonce
      ) {
        facialLabGestureNonce = nextState.activeGesturePreview.nonce;
        facialLabGestureElapsed = 0;
      } else if (!nextState.activeGesturePreview) {
        facialLabGestureElapsed = 0;
      }

      const nextActorsKey = `${nextState.multiActorMode}:${nextState.actors.map((a) => a.characterId).join(',')}:${nextState.activeActorIndex}`;

      if (currentSection === 'laboratorio') {
        syncFacialLabActorsLayout();
        syncEnvironmentAndLights();
        evaluateAndApplyFacialLab(facialLabPlayheadSec, facialLabIdleTimeSec);
        if (prevActorsKey !== nextActorsKey) {
          applyFacialLabCamera(nextState.cameraView, nextState.cameraZoom, false);
        }
        lastFrameTime = performance.now();
        if (isSoftwareGl) renderer.render(scene, houseCamera);
        requestRender();
      }
    };

    const updateAnimalPreview = (
      config: AnimalConfig,
      animation: AnimalAnimationId,
      outline: boolean,
      playing: boolean
    ) => {
      const nextStructureSig = getAnimalStructureKey(config);
      const nextAccessorySig = JSON.stringify(config.accessories);
      const needsRebuild = !animalPreviewHandle || nextStructureSig !== animalStructureSig;
      const animChanged = animation !== currentAnimalAnim;

      currentAnimalDraft = config;
      currentAnimalAnim = animation;
      currentAnimalOutline = outline;
      currentAnimalAnimPlaying = playing;

      if (needsRebuild) {
        rebuildAnimalPreviewMesh(config);
      } else if (animalPreviewHandle) {
        // In-place coat/pattern/eye update without rebuilding the quadruped rig
        animalPreviewHandle.updateAppearance(config);
        if (nextAccessorySig !== animalAccessorySig) {
          animalPreviewHandle.updateAccessories(config);
          animalAccessorySig = nextAccessorySig;
        }
      }

      if (animalPreviewHandle) {
        animalPreviewHandle.setBehavior(config.behavior);
        animalPreviewHandle.setOutline(outline);
        if (isSoftwareGl && animChanged) {
          animalTimeSec += 0.55;
        }
        animalPreviewHandle.setAnimation(animation, animalTimeSec, isSoftwareGl || needsRebuild);
        animalPreviewHandle.update(animalTimeSec);
      }

      if (currentSection === 'animales' && currentAnimalCreatorMode === 'mammals') {
        lastFrameTime = performance.now();
        if (isSoftwareGl) renderer.render(scene, houseCamera);
        requestRender();
      }
    };

    const updateBirdPreview = (
      mode: AnimalCreatorMode,
      config: BirdConfig,
      animation: BirdAnimationId,
      outline: boolean,
      playing: boolean
    ) => {
      const modeChanged = mode !== currentAnimalCreatorMode;
      const speciesChanged = config.species !== currentBirdDraft.species;
      const perchChanged = config.perchSurface !== currentBirdDraft.perchSurface;
      const wingPoseChanged = config.wingPose !== currentBirdDraft.wingPose;
      const nextStructureSig = getBirdStructureKey(config);
      const needsRebuild = !birdPreviewHandle || nextStructureSig !== birdStructureSig;
      const animChanged = animation !== currentBirdAnim;

      currentAnimalCreatorMode = mode;
      currentBirdDraft = config;
      currentBirdAnim = animation;
      currentBirdOutline = outline;
      currentBirdAnimPlaying = playing;

      if (mode === 'birds') {
        if (needsRebuild) {
          rebuildBirdPreviewMesh(config);
        } else if (birdPreviewHandle) {
          // In-place plumage/color/pattern update WITHOUT rebuilding geometry!
          birdPreviewHandle.updateAppearance(config);
        }
      }

      if (animalPreviewHandle) {
        animalPreviewHandle.group.visible = mode === 'mammals';
      }
      if (birdPreviewHandle) {
        birdPreviewHandle.group.visible = mode === 'birds';
        if (mode === 'birds') {
          birdPreviewHandle.setWingPose(config.wingPose);
          birdPreviewHandle.setPerchSurface(
            config.perchSurface,
            config.perchSurface === 'rama' || config.perchSurface === 'percha'
          );
          birdPreviewHandle.setBehavior(config.behavior);
          birdPreviewHandle.setOutline(outline);
          if (isSoftwareGl && animChanged) {
            birdTimeSec += 0.65;
          }
          birdPreviewHandle.setAnimation(animation, birdTimeSec, isSoftwareGl || needsRebuild);
          birdPreviewHandle.update(birdTimeSec);
        }
      }
      herpStage.visible = mode === 'herps';
      aquaticStage.visible = mode === 'aquatic';
      arthropodStage.visible = mode === 'arthropods';

      if (currentSection === 'animales') {
        if (modeChanged) {
          syncEnvironmentAndLights();
          syncHouseCameraNear();
        }
        if (modeChanged || (mode === 'birds' && (speciesChanged || perchChanged || wingPoseChanged))) {
          if (mode === 'birds') {
            applyBirdCamera(currentBirdCameraView, true);
          } else if (mode === 'herps') {
            if (
              (currentHerpState.activeKind === 'reptile' && !herpReptileHandle) ||
              (currentHerpState.activeKind === 'amphibian' && !herpAmphibianHandle)
            ) {
              rebuildHerpPreviewMesh(currentHerpState);
            }
            herpStage.visible = true;
            evaluateActiveHerpAt(herpTimeSec);
            applyHerpCamera(currentHerpState.cameraView, true);
          } else if (mode === 'aquatic') {
            if (
              (currentAquaticState.subjectSource === 'aquatic' && !aquaticRigHandle) ||
              (currentAquaticState.subjectSource === 'cross' && !aquaticCrossHandle)
            ) {
              rebuildAquaticPreviewMesh(currentAquaticState);
            }
            aquaticStage.visible = true;
            evaluateActiveAquaticAt(aquaticTimeSec);
            applyAquaticCamera(currentAquaticState.cameraMode, true);
          } else if (mode === 'arthropods') {
            if (!arthropodRigHandle) {
              rebuildArthropodPreviewMesh(currentArthropodState);
            }
            arthropodStage.visible = true;
            evaluateActiveArthropodAt(arthropodTimeSec);
            applyArthropodCamera(true);
          } else {
            if (!animalPreviewHandle) rebuildAnimalPreviewMesh(currentAnimalDraft);
            if (animalPreviewHandle) animalPreviewHandle.group.visible = true;
            applyAnimalCamera(currentAnimalCameraView, true);
          }
        } else {
          lastFrameTime = performance.now();
          if (isSoftwareGl) renderer.render(scene, houseCamera);
          requestRender();
        }
      }
    };

    const updateHerpPreview = (mode: AnimalCreatorMode, state: HerpViewportState) => {
      const modeChanged = mode !== currentAnimalCreatorMode;
      const prevKind = currentHerpState.activeKind;
      const prevSpecies =
        prevKind === 'reptile'
          ? currentHerpState.reptileDraft.species
          : currentHerpState.amphibianDraft.species;
      const prevSurface =
        prevKind === 'reptile'
          ? currentHerpState.reptileDraft.surface
          : currentHerpState.amphibianDraft.surface;
      const prevAnim =
        prevKind === 'reptile'
          ? currentHerpState.reptileAnimation
          : currentHerpState.amphibianAnimation;

      const nextSpecies =
        state.activeKind === 'reptile'
          ? state.reptileDraft.species
          : state.amphibianDraft.species;
      const nextSurface =
        state.activeKind === 'reptile'
          ? state.reptileDraft.surface
          : state.amphibianDraft.surface;
      const nextAnim =
        state.activeKind === 'reptile' ? state.reptileAnimation : state.amphibianAnimation;

      const nextSig = getHerpStructureKey(state);
      const needsRebuild =
        nextSig !== herpStructureSig ||
        (state.activeKind === 'reptile' && !herpReptileHandle) ||
        (state.activeKind === 'amphibian' && !herpAmphibianHandle);

      currentAnimalCreatorMode = mode;
      currentHerpState = state;

      if (animalPreviewHandle) animalPreviewHandle.group.visible = mode === 'mammals';
      if (birdPreviewHandle) birdPreviewHandle.group.visible = mode === 'birds';
      herpStage.visible = mode === 'herps';
      aquaticStage.visible = mode === 'aquatic';
      arthropodStage.visible = mode === 'arthropods';

      if (mode === 'herps') {
        if (modeChanged && currentSection === 'animales') {
          syncEnvironmentAndLights();
        }
        if (needsRebuild) {
          rebuildHerpPreviewMesh(state);
        }
        if (herpReptileHandle) {
          herpReptileHandle.setOutline(state.outlineEnabled);
          herpReptileHandle.setJointMarkersVisible(state.showJoints);
        }
        if (herpAmphibianHandle) {
          herpAmphibianHandle.setOutline(state.outlineEnabled);
          herpAmphibianHandle.setJointMarkersVisible(state.showJoints);
        }
        if (isSoftwareGl && (prevAnim !== nextAnim || prevSpecies !== nextSpecies || prevKind !== state.activeKind)) {
          // Showcase deterministic mid-action pose in software-GL captures
          herpTimeSec =
            nextAnim === 'capturar_lengua' || nextAnim === 'capturar_insecto'
              ? 0.56
              : nextAnim === 'salto'
                ? 0.42
                : 0.68;
        }
        evaluateActiveHerpAt(herpTimeSec);

        if (currentSection === 'animales') {
          if (
            modeChanged ||
            prevKind !== state.activeKind ||
            prevSpecies !== nextSpecies ||
            prevSurface !== nextSurface
          ) {
            applyHerpCamera(state.cameraView, true);
          } else {
            lastFrameTime = performance.now();
            if (isSoftwareGl) renderer.render(scene, houseCamera);
            requestRender();
          }
        }
      }
    };

    const updateAquaticPreview = (mode: AnimalCreatorMode, state: AquaticViewportState) => {
      const modeChanged = mode !== currentAnimalCreatorMode;
      const prevSource = currentAquaticState.subjectSource;
      const prevSpecies =
        prevSource === 'cross'
          ? currentAquaticState.crossSpecies
          : currentAquaticState.draft.species;
      const prevEnv = currentAquaticState.sequence.environment;
      const prevAnim = currentAquaticState.activeAnimation;

      const nextSpecies = state.subjectSource === 'cross' ? state.crossSpecies : state.draft.species;
      const nextSig = getAquaticStructureKey(state);
      const needsRebuild =
        nextSig !== aquaticStructureSig ||
        (state.subjectSource === 'aquatic' && !aquaticRigHandle) ||
        (state.subjectSource === 'cross' && !aquaticCrossHandle);

      currentAnimalCreatorMode = mode;
      currentAquaticState = state;

      if (animalPreviewHandle) animalPreviewHandle.group.visible = mode === 'mammals';
      if (birdPreviewHandle) birdPreviewHandle.group.visible = mode === 'birds';
      herpStage.visible = mode === 'herps';
      aquaticStage.visible = mode === 'aquatic';
      arthropodStage.visible = mode === 'arthropods';

      if (mode === 'aquatic') {
        if (needsRebuild) {
          rebuildAquaticPreviewMesh(state);
        } else {
          ensureAquaticEnvironment(state);
        }
        if (aquaticRigHandle) {
          aquaticRigHandle.setOutline(state.outlineEnabled);
          aquaticRigHandle.setJointMarkersVisible(state.showJoints);
        }
        if (aquaticCrossHandle) {
          aquaticCrossHandle.setOutline(state.outlineEnabled);
          aquaticCrossHandle.setJointMarkersVisible(state.showJoints);
        }

        if (
          isSoftwareGl &&
          (prevAnim !== state.activeAnimation ||
            prevSpecies !== nextSpecies ||
            prevSource !== state.subjectSource)
        ) {
          // Showcase deterministic mid-action pose in software-GL captures
          aquaticTimeSec =
            state.activeAnimation === 'saltar_agua'
              ? state.sequence.durationSec * 0.5
              : state.activeAnimation === 'respirar_superficie'
                ? state.sequence.durationSec * 0.5
                : 1.15;
        }

        evaluateActiveAquaticAt(aquaticTimeSec);

        if (currentSection === 'animales') {
          if (modeChanged || prevEnv !== state.sequence.environment) {
            syncEnvironmentAndLights();
            syncHouseCameraNear();
          }
          if (
            modeChanged ||
            prevSource !== state.subjectSource ||
            prevSpecies !== nextSpecies ||
            prevEnv !== state.sequence.environment ||
            prevAnim !== state.activeAnimation
          ) {
            applyAquaticCamera(state.cameraMode, true);
          } else {
            lastFrameTime = performance.now();
            if (isSoftwareGl) renderer.render(scene, houseCamera);
            requestRender();
          }
        }
      } else if (modeChanged && currentSection === 'animales') {
        syncEnvironmentAndLights();
        syncHouseCameraNear();
      }
    };

    const updateArthropodPreview = (mode: AnimalCreatorMode, state: ArthropodViewportState) => {
      const modeChanged = mode !== currentAnimalCreatorMode;
      const prevSpecies = currentArthropodState.draft.species;
      const prevSurface = currentArthropodState.activeSurface;
      const prevAnim = currentArthropodState.activeAnimation;
      const prevProp = currentArthropodState.activeProp;

      const nextSig = getArthropodStructureSig(state.draft);
      const needsRebuild = nextSig !== arthropodStructureSig || !arthropodRigHandle;

      currentAnimalCreatorMode = mode;
      currentArthropodState = state;

      if (animalPreviewHandle) animalPreviewHandle.group.visible = mode === 'mammals';
      if (birdPreviewHandle) birdPreviewHandle.group.visible = mode === 'birds';
      herpStage.visible = mode === 'herps';
      aquaticStage.visible = mode === 'aquatic';
      arthropodStage.visible = mode === 'arthropods';

      if (mode === 'arthropods') {
        if (needsRebuild) {
          rebuildArthropodPreviewMesh(state);
        }
        if (arthropodRigHandle) {
          arthropodRigHandle.setOutline(state.outlineEnabled);
          arthropodRigHandle.setJointMarkersVisible(state.showJoints);
        }
        if (
          isSoftwareGl &&
          (prevAnim !== state.activeAnimation ||
            prevSpecies !== state.draft.species ||
            prevSurface !== state.activeSurface)
        ) {
          // Showcase deterministic hero pose in software-GL captures
          arthropodTimeSec =
            state.activeAnimation === 'capturar_presa'
              ? 1.65
              : state.activeAnimation === 'abrir_cerrar_alas' ||
                  state.activeAnimation === 'abrir_elitros'
                ? 1.15
                : state.activeAnimation === 'posarse_flor'
                  ? 1.35
                  : state.activeAnimation === 'vuelo_estacionario'
                    ? 0.95
                    : state.activeAnimation === 'abrir_cerrar_pinzas' ||
                        state.activeAnimation === 'elevar_metasoma'
                      ? 1.1
                      : 1.18;
        }

        evaluateActiveArthropodAt(arthropodTimeSec);

        if (currentSection === 'animales') {
          if (modeChanged) {
            syncEnvironmentAndLights();
            syncHouseCameraNear();
          }
          if (
            modeChanged ||
            prevSpecies !== state.draft.species ||
            prevSurface !== state.activeSurface ||
            prevAnim !== state.activeAnimation ||
            prevProp !== state.activeProp
          ) {
            applyArthropodCamera(true);
          } else {
            lastFrameTime = performance.now();
            if (isSoftwareGl) renderer.render(scene, houseCamera);
            requestRender();
          }
        }
      } else if (modeChanged && currentSection === 'animales') {
        syncEnvironmentAndLights();
        syncHouseCameraNear();
      }
    };

    const updateCreaturePreview = (state: CreatureViewportState) => {
      const prevStage = currentCreatureState.draft.stage;
      const prevSpecies = currentCreatureState.draft.species;
      const prevAnim = currentCreatureState.draft.animation.animationId;
      const prevCompanion = currentCreatureState.companionHumanId;
      const prevPreset = currentCreatureState.cameraPreset;

      const nextSig = getCreatureStructureKey(state.draft);
      const needsRebuild = nextSig !== creatureStructureSig || !creatureRigHandle;

      currentCreatureState = state;

      if (currentSection === 'criaturas') {
        creatureStage.visible = true;
        if (needsRebuild) {
          rebuildCreaturePreviewMesh(state);
        }
        if (
          isSoftwareGl &&
          (prevAnim !== state.draft.animation.animationId ||
            prevSpecies !== state.draft.species ||
            prevStage !== state.draft.stage)
        ) {
          creatureTimeSec =
            state.draft.animation.animationId === 'desmontarse'
              ? 1.35
              : state.draft.animation.animationId === 'reconstruirse'
                ? 1.15
                : state.draft.animation.animationId === 'levantarse_suelo' ||
                    state.draft.animation.animationId === 'levantarse'
                  ? 3.15
                  : state.draft.animation.animationId === 'materializarse' ||
                      state.draft.animation.animationId === 'aparecer'
                    ? 2.85
                    : state.draft.animation.animationId === 'rugir' ||
                        state.draft.animation.animationId === 'saltar'
                      ? 0.92
                      : 1.08;
        }
        evaluateActiveCreatureAt(creatureTimeSec);

        if (prevStage !== state.draft.stage) {
          syncEnvironmentAndLights();
          syncHouseCameraNear();
        }

        if (
          prevSpecies !== state.draft.species ||
          prevCompanion !== state.companionHumanId ||
          prevPreset !== state.cameraPreset
        ) {
          applyCreatureCamera(state.cameraPreset, isSoftwareGl);
        } else {
          lastFrameTime = performance.now();
          if (isSoftwareGl) {
            renderer.render(scene, houseCamera);
            updateViewportDebugMetrics();
          }
          requestRender();
        }
      }
    };

    const updateAnatomyPreview = (state: AnatomyViewportState) => {
      const prevMode = currentAnatomyState.config.viewMode;
      const prevMag = currentAnatomyState.config.magnifiedStructure;
      const prevPreset = currentAnatomyState.config.cameraPreset;
      const prevIsolated = currentAnatomyState.config.isolatedOrganId;
      currentAnatomyState = state;

      if (currentSection === 'anatomia' && currentVetState.workspaceTab === 'humana') {
        anatomyStage.visible = true;
        evaluateActiveAnatomyAt(anatomyTimeSec);
        if (prevMode !== state.config.viewMode) {
          syncEnvironmentAndLights();
        }
        if (
          prevMode !== state.config.viewMode ||
          prevMag !== state.config.magnifiedStructure ||
          prevPreset !== state.config.cameraPreset ||
          prevIsolated !== state.config.isolatedOrganId
        ) {
          applyAnatomyCamera(isSoftwareGl);
        }
        syncAnatomyLabelsOverlay(performance.now(), true);
        lastFrameTime = performance.now();
        if (isSoftwareGl) {
          renderer.render(scene, houseCamera);
          updateViewportDebugMetrics();
        }
        requestRender();
      }
    };

    const updateVeterinaryPreview = (state: VeterinaryViewportState) => {
      const prevTab = currentVetState.workspaceTab;
      const prevSpecies = currentVetState.config.species;
      const prevMode = currentVetState.config.viewMode;
      const prevSensory = currentVetState.config.sensoryStructure;
      const prevPreset = currentVetState.config.cameraPreset;
      const prevIsolated = currentVetState.config.isolatedOrganId;
      const prevCompLeft = currentVetState.comparativeConfig.leftSpecies;
      const prevCompRight = currentVetState.comparativeConfig.rightSpecies;
      const prevCompFocus = currentVetState.comparativeConfig.focus;
      const prevCompScale = currentVetState.comparativeConfig.scaleMode;
      const prevCompStyle = currentVetState.comparativeConfig.viewStyle;
      currentVetState = state;

      if (currentSection === 'anatomia') {
        anatomyStage.visible = true;
        evaluateActiveAnatomyAt(anatomyTimeSec);
        if (
          prevTab !== state.workspaceTab ||
          prevMode !== state.config.viewMode ||
          prevCompStyle !== state.comparativeConfig.viewStyle
        ) {
          syncEnvironmentAndLights();
        }
        if (
          prevTab !== state.workspaceTab ||
          prevSpecies !== state.config.species ||
          prevMode !== state.config.viewMode ||
          prevSensory !== state.config.sensoryStructure ||
          prevPreset !== state.config.cameraPreset ||
          prevIsolated !== state.config.isolatedOrganId ||
          prevCompLeft !== state.comparativeConfig.leftSpecies ||
          prevCompRight !== state.comparativeConfig.rightSpecies ||
          prevCompFocus !== state.comparativeConfig.focus ||
          prevCompScale !== state.comparativeConfig.scaleMode
        ) {
          applyAnatomyCamera(isSoftwareGl || prevTab !== state.workspaceTab);
        }
        syncAnatomyLabelsOverlay(performance.now(), true);
        lastFrameTime = performance.now();
        if (isSoftwareGl) {
          renderer.render(scene, houseCamera);
          updateViewportDebugMetrics();
        }
        requestRender();
      }
    };

    const updateTrainBirds = (birds: Record<string, TrainBirdPlacement>) => {
      currentTrainBirds = { ...birds };
      if (isTrainActive()) {
        syncTrainBirdsLayout();
        if (isSoftwareGl) renderer.render(scene, houseCamera);
        requestRender();
      }
    };

    const applyPedroOutfit = (outfit: OutfitConfig | null) => {
      currentPedroOutfit = outfit;
      pedroAsset.applyOutfit(outfit);
      pedroHistoricalOutfitApplied = false;
      markShadowDirty();
      lastFrameTime = performance.now();
      if (isSoftwareGl) renderer.render(scene, getActiveCamera());
      requestRender();
    };

    const applyVestidorCamera = (view: CreatorCameraViewId, instant = false) => {
      currentVestidorCameraView = view;
      if (currentSection !== 'vestidor') return;
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const targetHeight =
        currentVestidorTargetId === 'pedro' || !currentVestidorCharConfig
          ? 1.75
          : currentVestidorCharConfig.body.heightMeters;
      const pose = computeVestidorCamera(targetHeight, view, cw / ch);

      houseControls.minDistance = pose.minDistance;
      houseControls.maxDistance = pose.maxDistance;
      houseControls.minPolarAngle = 0.08;
      houseControls.maxPolarAngle = Math.PI * 0.49;

      if (instant || isSoftwareGl) {
        houseTransition.active = false;
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        houseControls.update();
        if (isSoftwareGl) {
          renderer.render(scene, houseCamera);
        }
      } else {
        houseTransition.targetPos.set(...pose.position);
        houseTransition.targetLookAt.set(...pose.target);
        houseTransition.targetFov = pose.fov;
        houseTransition.active = true;
      }
      lastFrameTime = performance.now();
      requestRender();
    };

    const updateVestidorPreview = (
      targetId: 'pedro' | string,
      charConfig: CharacterConfig | null,
      action: AnimaActionId,
      playing: boolean
    ) => {
      const targetChanged = targetId !== currentVestidorTargetId;
      const actionChanged = action !== currentVestidorAction;
      currentVestidorTargetId = targetId;
      currentVestidorCharConfig = charConfig;
      currentVestidorAction = action;
      currentVestidorAnimPlaying = playing;

      if (targetId !== 'pedro' && charConfig) {
        const nextBodySig = getCharacterBodySignature(charConfig);
        if (!vestidorCharHandle || nextBodySig !== vestidorBodySig) {
          rebuildVestidorCharMesh(charConfig);
        } else {
          // Incremental in-place outfit swap: NEVER rebuilds character or resets animation!
          vestidorCharHandle.setOutfit?.(charConfig.outfit ?? null);
        }
        if (vestidorCharHandle) {
          if (actionChanged) {
            if (isSoftwareGl) vestidorTimeSec += 0.55;
            vestidorCharHandle.setAction(action, vestidorTimeSec, isSoftwareGl);
          }
          vestidorCharHandle.update(vestidorTimeSec);
        }
      }

      if (currentSection === 'vestidor') {
        vestidorStage.visible = isVestidorCustomActive();
        syncEnvironmentAndLights();
        syncPedroStageLayout();
        if (targetChanged) {
          applyVestidorCamera(currentVestidorCameraView, true);
        } else {
          lastFrameTime = performance.now();
          if (isSoftwareGl) renderer.render(scene, houseCamera);
          requestRender();
        }
      }
    };

    const invalidateCustomCharacters = () => {
      // Drop cached custom character meshes so edits/outfits/deletions reflect immediately in Elenco & Casa
      // while leaving all 6 built-in originals untouched.
      for (const [id, handle] of animaCharCache.entries()) {
        if (!isBuiltInAnimaCharacter(id)) {
          animaStage.remove(handle.group);
          handle.dispose();
          animaCharCache.delete(id);
        }
      }
      for (const [id, handle] of houseCompanionCache.entries()) {
        if (!isBuiltInAnimaCharacter(id)) {
          houseCompanionsStage.remove(handle.group);
          handle.dispose();
          houseCompanionCache.delete(id);
        }
      }
      for (const [id, handle] of trainBirdCache.entries()) {
        trainBirdsStage.remove(handle.group);
        handle.dispose();
        trainBirdCache.delete(id);
      }
      for (const [id, handle] of facialLabCharCache.entries()) {
        if (!isBuiltInAnimaCharacter(id)) {
          facialLabStage.remove(handle.group);
          handle.dispose();
          facialLabCharCache.delete(id);
        }
      }
      for (const slot of [locoPrimarySlot, locoSecondarySlot]) {
        for (const [id, handle] of slot.animaMap.entries()) {
          if (!isBuiltInAnimaCharacter(id)) {
            locomotionStage.remove(handle.group);
            handle.dispose();
            slot.animaMap.delete(id);
          }
        }
      }
      if (currentSection === 'personajes') {
        updateAnimaCharacter(
          currentAnimaCharId,
          currentAnimaAction,
          currentAnimaOutline,
          currentAnimaAnimPlaying,
          false
        );
      } else if (currentSection === 'casa' && currentScenario === 'casa') {
        syncHouseCompanionsLayout();
        if (isSoftwareGl) renderer.render(scene, houseCamera);
        requestRender();
      } else if (currentSection === 'casa' && currentScenario === 'ultimo_tren') {
        syncTrainBirdsLayout();
        if (isSoftwareGl) renderer.render(scene, houseCamera);
        requestRender();
      }
    };

    const frameProp = (propId: PropId, instant = false) => {
      currentPropId = propId;
      const meta = PROP_CATALOG[propId];
      const handle = getOrCreateProp(propId);

      for (const [id, entry] of propCache.entries()) {
        entry.group.visible = id === propId;
      }

      contactShadowMesh.visible = true;
      contactShadowMesh.scale.set(meta.shadowFootprint[0], 1, meta.shadowFootprint[1]);
      contactShadowMesh.position.set(0, 0.0008, propId === 'escritorio_armado' ? 0.14 : 0.0);

      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      const zoom = computePropOrthoZoom(propId, cw, ch);
      const dims = handle.dimensions ?? meta.dimensions;
      const targetY = dims.height * meta.targetHeightRatio;
      const targetZ = propId === 'escritorio_armado' ? 0.12 : 0;

      _propDir.set(meta.cameraDir[0], meta.cameraDir[1], meta.cameraDir[2]).normalize();
      _desiredTarget.set(0, targetY, targetZ);
      _desiredPos.copy(_desiredTarget).addScaledVector(_propDir, 5.4);

      setCameraGoal(_desiredPos, _desiredTarget, zoom, instant);
    };

    const applySectionAndProp = (
      section: ViewerSection,
      propId: PropId,
      viewId: CameraViewId,
      instant = false
    ) => {
      currentSection = section;
      currentPropId = propId;
      activePresetId = viewId;
      syncHouseCameraNear();

      const inHouse = isHouseActive();
      const inTrain = isTrainActive();
      const inHistorical = isHistoricalActive();
      const inCharacters = isAnimaActive();
      const inCreator = isCreatorActive();
      const inAnimals = isAnimalsActive();
      const inCreatures = isCreaturesActive();
      const inAnatomy = isAnatomyActive();
      const inFlight = isFlightActive();
      const inLocomotion = isLocomotionActive();
      const inVestidor = section === 'vestidor';
      const inLab = section === 'laboratorio';
      const inVideoPedro = section === 'video' && currentVideoStage === 'pedro';
      const inVideoProps = isVideoPropsActive();
      const flightEnv = currentFlightConfig?.environment ?? 'bosque';
      const usesPerspective =
        inHouse ||
        inTrain ||
        inHistorical ||
        inCharacters ||
        inCreator ||
        inAnimals ||
        inCreatures ||
        inAnatomy ||
        inFlight ||
        inLocomotion ||
        inVestidor ||
        inLab ||
        inVideoPedro ||
        inVideoProps;
      controls.enabled = !usesPerspective;
      houseControls.enabled = usesPerspective;
      if (houseHandle) {
        houseHandle.group.visible = inHouse || (inFlight && flightEnv === 'casa');
      }
      if (trainHandle) {
        trainHandle.root.visible = inTrain || (inFlight && flightEnv === 'ultimo_tren');
      }
      historicalStage.visible = inHistorical;
      animaStage.visible = inCharacters;
      creatorStage.visible = inCreator;
      animalStage.visible = inAnimals;
      creatureStage.visible = inCreatures;
      anatomyStage.visible = inAnatomy;
      flightLabStage.group.visible = inFlight;
      locomotionStage.visible = inLocomotion;
      vestidorStage.visible = isVestidorCustomActive();
      facialLabStage.visible = inLab;
      houseCompanionsStage.visible = inHouse;
      trainBirdsStage.visible = inTrain;

      syncEnvironmentAndLights();
      if (!inAnatomy) {
        syncAnatomyLabelsOverlay(performance.now(), true);
      }

      // Free inactive heavy GPU stages when navigating between sections (skip inside multi-stage Video Studio)
      if (section !== 'video') {
        if (!inHouse && !(inFlight && flightEnv === 'casa') && houseHandle) {
          scene.remove(houseHandle.group);
          houseHandle.dispose();
          houseHandle = null;
          for (const h of houseCompanionCache.values()) {
            houseCompanionsStage.remove(h.group);
            h.dispose();
          }
          houseCompanionCache.clear();
          housePerchCache.clear();
        }
        if (!inTrain && !(inFlight && flightEnv === 'ultimo_tren') && trainHandle) {
          scene.remove(trainHandle.root);
          trainHandle.dispose();
          trainHandle = null;
          for (const h of trainBirdCache.values()) {
            trainBirdsStage.remove(h.group);
            h.dispose();
          }
          trainBirdCache.clear();
          trainPerchCache.clear();
        }
        if (!inAnatomy) {
          if (anatomyRigHandle) {
            anatomyStage.remove(anatomyRigHandle.root);
            anatomyRigHandle.dispose();
            anatomyRigHandle = null;
            anatomyQualitySig = '';
          }
          if (vetRigHandle) {
            anatomyStage.remove(vetRigHandle.root);
            vetRigHandle.dispose();
            vetRigHandle = null;
            vetRigSig = '';
          }
          if (comparativeStageHandle) {
            anatomyStage.remove(comparativeStageHandle.root);
            comparativeStageHandle.dispose();
            comparativeStageHandle = null;
            compQualitySig = '';
          }
        }
        if (!inCreatures) {
          if (creatureRigHandle) {
            creatureStage.remove(creatureRigHandle.group);
            creatureRigHandle.dispose();
            creatureRigHandle = null;
            creatureStructureSig = '';
          }
          if (creatureCompanionHandle) {
            creatureStage.remove(creatureCompanionHandle.group);
            creatureCompanionHandle.dispose();
            creatureCompanionHandle = null;
            creatureCompanionId = null;
          }
          if (videoCreatureCache.size > 0) {
            for (const entry of videoCreatureCache.values()) {
              creatureStage.remove(entry.handle.group);
              entry.handle.dispose();
            }
            videoCreatureCache.clear();
          }
        }
        if (!inAnimals) {
          if (animalPreviewHandle) {
            animalStage.remove(animalPreviewHandle.group);
            animalPreviewHandle.dispose();
            animalPreviewHandle = null;
            animalStructureSig = '';
          }
          if (birdPreviewHandle) {
            animalStage.remove(birdPreviewHandle.group);
            birdPreviewHandle.dispose();
            birdPreviewHandle = null;
            birdStructureSig = '';
          }
          if (herpReptileHandle) {
            herpStage.remove(herpReptileHandle.group);
            herpReptileHandle.dispose();
            herpReptileHandle = null;
            herpStructureSig = '';
          }
          if (herpAmphibianHandle) {
            herpStage.remove(herpAmphibianHandle.group);
            herpAmphibianHandle.dispose();
            herpAmphibianHandle = null;
            herpStructureSig = '';
          }
          if (aquaticRigHandle) {
            aquaticStage.remove(aquaticRigHandle.group);
            aquaticRigHandle.dispose();
            aquaticRigHandle = null;
            aquaticStructureSig = '';
          }
          if (aquaticCrossHandle) {
            aquaticStage.remove(aquaticCrossHandle.group);
            aquaticCrossHandle.dispose();
            aquaticCrossHandle = null;
            aquaticStructureSig = '';
          }
          if (aquaticEnvHandle) {
            aquaticStage.remove(aquaticEnvHandle.group);
            aquaticEnvHandle.dispose();
            aquaticEnvHandle = null;
            aquaticEnvId = null;
          }
          if (arthropodRigHandle) {
            arthropodStage.remove(arthropodRigHandle.group);
            arthropodRigHandle.dispose();
            arthropodRigHandle = null;
            arthropodStructureSig = '';
          }
        }
        if (!inFlight && flightBirdRig) {
          flightLabStage.group.remove(flightBirdRig.group);
          flightBirdRig.dispose();
          flightBirdRig = null;
          flightBirdStructureSig = '';
        }
        if (!inLocomotion) {
          const slotsToEvict = isMobileGpu
            ? [locoPrimarySlot, locoSecondarySlot]
            : [locoSecondarySlot];
          for (const slot of slotsToEvict) {
            if (slot.pedro) {
              locomotionStage.remove(slot.pedro.group);
              slot.pedro.dispose();
              slot.pedro = null;
            }
            for (const h of slot.animaMap.values()) {
              locomotionStage.remove(h.group);
              h.dispose();
            }
            slot.animaMap.clear();
          }
          if (locoCourseHandle) {
            locomotionStage.remove(locoCourseHandle.group);
            locoCourseHandle.dispose();
            locoCourseHandle = null;
            locoCourseIdLoaded = null;
          }
          if (locoDebugPrimary) {
            locomotionStage.remove(locoDebugPrimary.group);
            locoDebugPrimary.dispose();
            locoDebugPrimary = null;
          }
          if (locoDebugSecondary) {
            locomotionStage.remove(locoDebugSecondary.group);
            locoDebugSecondary.dispose();
            locoDebugSecondary = null;
          }
        }
        if (!inCreator && creatorPreviewHandle) {
          creatorStage.remove(creatorPreviewHandle.group);
          creatorPreviewHandle.dispose();
          creatorPreviewHandle = null;
        }
        if (!inVestidor && vestidorCharHandle) {
          vestidorStage.remove(vestidorCharHandle.group);
          vestidorCharHandle.dispose();
          vestidorCharHandle = null;
          vestidorBodySig = '';
        }
        if (!inHistorical) {
          disposeHistoricalSubHandles();
          if (crowdSystem) {
            historicalStage.remove(crowdSystem.group);
            crowdSystem.dispose();
            crowdSystem = null;
          }
          if (historicalHeroHandle) {
            historicalStage.remove(historicalHeroHandle.group);
            historicalHeroHandle.dispose();
            historicalHeroHandle = null;
            historicalHeroSig = '';
          }
        }
        if (section !== 'objetos' && propCache.size > 1) {
          for (const propHandle of propCache.values()) {
            propsStage.remove(propHandle.group);
            propHandle.dispose();
          }
          propCache.clear();
        }
      }

      if (inHouse) {
        propsStage.visible = false;
        const handle = ensureHouseHandle();
        handle.group.visible = true;
        handle.applyState(
          {
            viewId: currentHouseView,
            showRoof: currentHouseShowRoof,
            doors: currentHouseDoors,
            isNight: currentHouseNight,
          },
          true
        );
        houseControls.minDistance = 0.7;
        houseControls.maxDistance = 75;
        houseControls.minPolarAngle = 0.05;
        houseControls.maxPolarAngle = Math.PI * 0.49;
        syncPedroStageLayout();
        syncHouseCompanionsLayout();
        syncPlacedObjectsAndGizmo();
        if (section !== 'video') {
          setHouseCameraGoal(currentHouseView, currentHouseShowRoof, true);
        }
      } else if (inTrain) {
        propsStage.visible = false;
        const handle = ensureTrainHandle();
        handle.root.visible = true;
        handle.applyState({
          viewId: currentTrainView,
          groupVisibility: currentTrainGroups,
        });
        houseControls.minDistance = 0.7;
        houseControls.maxDistance = 75;
        houseControls.minPolarAngle = 0.05;
        houseControls.maxPolarAngle = Math.PI * 0.49;
        syncPedroStageLayout();
        syncHouseCompanionsLayout();
        syncTrainBirdsLayout();
        syncPlacedObjectsAndGizmo();
        if (section !== 'video') {
          setTrainCameraGoal(currentTrainView, true);
        }
      } else if (inCharacters) {
        propsStage.visible = false;
        syncPedroStageLayout();
        syncPlacedObjectsAndGizmo();
        houseControls.minDistance = 0.65;
        houseControls.maxDistance = 12;
        houseControls.minPolarAngle = 0.08;
        houseControls.maxPolarAngle = Math.PI * 0.49;
        const activeHandle = getOrCreateAnimaCharacter(currentAnimaCharId);
        for (const [key, entry] of animaCharCache.entries()) {
          entry.group.visible = key === currentAnimaCharId;
          entry.setOutline(currentAnimaOutline);
        }
        if (isSoftwareGl) {
          animaTimeSec = Math.max(animaTimeSec, 0.55);
        }
        activeHandle.setAction(currentAnimaAction, animaTimeSec, true);
        activeHandle.update(animaTimeSec);
        if (section !== 'video') {
          setAnimaCharacterCameraGoal(currentAnimaCharId, true);
        }
      } else if (inCreator) {
        propsStage.visible = false;
        syncPedroStageLayout();
        syncPlacedObjectsAndGizmo();
        if (!creatorPreviewHandle) {
          rebuildCreatorPreviewMesh(currentCreatorDraft);
        }
        if (creatorPreviewHandle) {
          creatorPreviewHandle.setOutline(currentCreatorOutline);
          creatorPreviewHandle.setAction(currentCreatorAction, creatorTimeSec, true);
          creatorPreviewHandle.update(creatorTimeSec);
        }
        if (section !== 'video') {
          applyCreatorCamera(currentCreatorCameraView, true);
        }
      } else if (inAnimals) {
        propsStage.visible = false;
        syncPedroStageLayout();
        syncPlacedObjectsAndGizmo();
        syncHouseCameraNear();
        const effAnimalMode = resolveEffectiveAnimalMode();
        if (effAnimalMode === 'birds') {
          if (!birdPreviewHandle) {
            rebuildBirdPreviewMesh(currentBirdDraft);
          }
          if (animalPreviewHandle) animalPreviewHandle.group.visible = false;
          herpStage.visible = false;
          aquaticStage.visible = false;
          arthropodStage.visible = false;
          if (birdPreviewHandle) {
            birdPreviewHandle.group.visible = true;
            birdPreviewHandle.setWingPose(currentBirdDraft.wingPose);
            birdPreviewHandle.setPerchSurface(
              currentBirdDraft.perchSurface,
              currentBirdDraft.perchSurface === 'rama' || currentBirdDraft.perchSurface === 'percha'
            );
            birdPreviewHandle.setBehavior(currentBirdDraft.behavior);
            birdPreviewHandle.setOutline(currentBirdOutline);
            birdPreviewHandle.setAnimation(currentBirdAnim, birdTimeSec, true);
            birdPreviewHandle.update(birdTimeSec);
          }
          if (section !== 'video') {
            applyBirdCamera(currentBirdCameraView, true);
          }
        } else if (effAnimalMode === 'herps') {
          if (animalPreviewHandle) animalPreviewHandle.group.visible = false;
          if (birdPreviewHandle) birdPreviewHandle.group.visible = false;
          herpStage.visible = true;
          aquaticStage.visible = false;
          arthropodStage.visible = false;
          if (
            (currentHerpState.activeKind === 'reptile' && !herpReptileHandle) ||
            (currentHerpState.activeKind === 'amphibian' && !herpAmphibianHandle)
          ) {
            rebuildHerpPreviewMesh(currentHerpState);
          }
          evaluateActiveHerpAt(herpTimeSec);
          if (section !== 'video') {
            applyHerpCamera(currentHerpState.cameraView, true);
          }
        } else if (effAnimalMode === 'aquatic') {
          if (animalPreviewHandle) animalPreviewHandle.group.visible = false;
          if (birdPreviewHandle) birdPreviewHandle.group.visible = false;
          herpStage.visible = false;
          aquaticStage.visible = true;
          arthropodStage.visible = false;
          if (
            (currentAquaticState.subjectSource === 'aquatic' && !aquaticRigHandle) ||
            (currentAquaticState.subjectSource === 'cross' && !aquaticCrossHandle)
          ) {
            rebuildAquaticPreviewMesh(currentAquaticState);
          }
          evaluateActiveAquaticAt(aquaticTimeSec);
          if (section !== 'video') {
            applyAquaticCamera(currentAquaticState.cameraMode, true);
          }
        } else if (effAnimalMode === 'arthropods') {
          if (animalPreviewHandle) animalPreviewHandle.group.visible = false;
          if (birdPreviewHandle) birdPreviewHandle.group.visible = false;
          herpStage.visible = false;
          aquaticStage.visible = false;
          arthropodStage.visible = true;
          if (!arthropodRigHandle) {
            rebuildArthropodPreviewMesh(currentArthropodState);
          }
          evaluateActiveArthropodAt(arthropodTimeSec);
          if (section !== 'video') {
            applyArthropodCamera(true);
          }
        } else {
          if (!animalPreviewHandle) {
            rebuildAnimalPreviewMesh(currentAnimalDraft);
          }
          if (birdPreviewHandle) birdPreviewHandle.group.visible = false;
          herpStage.visible = false;
          aquaticStage.visible = false;
          arthropodStage.visible = false;
          if (animalPreviewHandle) {
            animalPreviewHandle.group.visible = true;
            animalPreviewHandle.setBehavior(currentAnimalDraft.behavior);
            animalPreviewHandle.setOutline(currentAnimalOutline);
            animalPreviewHandle.setAnimation(currentAnimalAnim, animalTimeSec, true);
            animalPreviewHandle.update(animalTimeSec);
          }
          if (section !== 'video') {
            applyAnimalCamera(currentAnimalCameraView, true);
          }
        }
      } else if (inCreatures) {
        propsStage.visible = false;
        syncPedroStageLayout();
        syncPlacedObjectsAndGizmo();
        if (!creatureRigHandle) {
          rebuildCreaturePreviewMesh(currentCreatureState);
        }
        evaluateActiveCreatureAt(creatureTimeSec);
        if (section !== 'video') {
          applyCreatureCamera(currentCreatureState.cameraPreset, true);
        }
      } else if (inAnatomy) {
        propsStage.visible = false;
        syncPedroStageLayout();
        syncPlacedObjectsAndGizmo();
        evaluateActiveAnatomyAt(anatomyTimeSec);
        if (section !== 'video') {
          applyAnatomyCamera(true);
        }
        syncAnatomyLabelsOverlay(performance.now(), true);
      } else if (inFlight) {
        propsStage.visible = false;
        syncPedroStageLayout();
        syncPlacedObjectsAndGizmo();
        if (currentFlightConfig) {
          if (currentFlightConfig.environment === 'casa') {
            const h = ensureHouseHandle();
            h.group.visible = true;
            h.applyState(
              {
                viewId: 'exterior',
                showRoof: true,
                doors: { bedroom: false, patio: true },
                isNight: false,
              },
              true
            );
          } else if (currentFlightConfig.environment === 'ultimo_tren') {
            const t = ensureTrainHandle();
            t.root.visible = true;
            t.applyState({
              viewId: 'exterior',
              groupVisibility: currentTrainGroups,
            });
          }
          compiledFlight = compileFlightTrajectory(currentFlightConfig);
          syncFlightTrajectoryOverlay();
          if (isSoftwareGl && flightSimTimeSec === 0) {
            flightSimTimeSec = Math.min(1.4, compiledFlight.totalDurationSec * 0.25);
          }
          evaluateAndApplyFlightFrame(0.016, false, performance.now());
          if (section !== 'video') {
            applyFlightCameraPreset(true);
          }
        }
        requestRender();
      } else if (inLocomotion) {
        propsStage.visible = false;
        syncPedroStageLayout();
        syncPlacedObjectsAndGizmo();
        if (currentLocoConfig) {
          locoHasLastRootPos = false;
          if (isSoftwareGl && locoSimTimeSec === 0) {
            locoSimTimeSec = 0.55;
          }
          evaluateAndApplyLocomotionFrame(0.016, false, performance.now(), true);
          applyLocomotionCameraPreset(currentLocoConfig.cameraView, true);
          if (isSoftwareGl) {
            renderer.render(scene, getActiveCamera());
          }
        }
        requestRender();
      } else if (inVestidor) {
        propsStage.visible = false;
        syncPedroStageLayout();
        syncPlacedObjectsAndGizmo();
        if (isVestidorCustomActive() && currentVestidorCharConfig) {
          const nextSig = getCharacterBodySignature(currentVestidorCharConfig);
          if (!vestidorCharHandle || nextSig !== vestidorBodySig) {
            rebuildVestidorCharMesh(currentVestidorCharConfig);
          } else {
            vestidorCharHandle.setOutfit?.(currentVestidorCharConfig.outfit ?? null);
          }
          if (vestidorCharHandle) {
            vestidorCharHandle.setAction(currentVestidorAction, vestidorTimeSec, true);
            vestidorCharHandle.update(vestidorTimeSec);
          }
        }
        applyVestidorCamera(currentVestidorCameraView, true);
      } else if (inLab) {
        propsStage.visible = false;
        syncFacialLabActorsLayout();
        syncEnvironmentAndLights();
        syncPlacedObjectsAndGizmo();
        evaluateAndApplyFacialLab(facialLabPlayheadSec, facialLabIdleTimeSec);
        if (currentFacialLab) {
          applyFacialLabCamera(currentFacialLab.cameraView, currentFacialLab.cameraZoom, true);
        }
        requestRender();
      } else if (inHistorical) {
        propsStage.visible = false;
        historicalStage.visible = true;
        syncPedroStageLayout();
        syncPlacedObjectsAndGizmo();
        syncAndStepHistoricalStage(histTimeSec);
        if (section !== 'video') {
          applyHistoricalCamera(true);
        }
        markShadowDirty();
        requestRender();
      } else if (inVideoPedro) {
        propsStage.visible = false;
        syncPedroStageLayout();
        syncPlacedObjectsAndGizmo();
        houseControls.minDistance = 0.55;
        houseControls.maxDistance = 14;
        houseControls.minPolarAngle = 0.06;
        houseControls.maxPolarAngle = Math.PI * 0.52;
        const cw = Math.max(1, container.clientWidth);
        const ch = Math.max(1, container.clientHeight);
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        requestRender();
      } else if (inVideoProps) {
        pedroAsset.group.visible = false;
        if (glbHandle) glbHandle.group.visible = false;
        propsStage.visible = true;
        const effPropId = (activeVideoStageContext?.propId as PropId | undefined) ?? propId;
        getOrCreateProp(effPropId);
        for (const [id, entry] of propCache.entries()) {
          entry.group.visible = id === effPropId;
        }
        syncPlacedObjectsAndGizmo();
        houseControls.minDistance = 0.35;
        houseControls.maxDistance = 14;
        houseControls.minPolarAngle = 0.06;
        houseControls.maxPolarAngle = Math.PI * 0.52;
        const cw = Math.max(1, container.clientWidth);
        const ch = Math.max(1, container.clientHeight);
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        requestRender();
      } else if (section === 'pedro' || section === 'cara_voz') {
        propsStage.visible = false;
        syncPedroStageLayout();
        syncPlacedObjectsAndGizmo();
        applyPreset(viewId, instant);
      } else {
        pedroAsset.group.visible = false;
        if (glbHandle) glbHandle.group.visible = false;
        propsStage.visible = true;
        syncPlacedObjectsAndGizmo();
        frameProp(propId, instant);
      }
    };

    const applyScenario = (scenario: ScenarioId, instant = true) => {
      currentScenario = scenario;
      if (currentSection === 'casa' || currentSection === 'historia') {
        applySectionAndProp(currentSection, currentPropId, activePresetId, instant);
      }
    };

    const applyVideoStage = (stage: VideoStageId, stageContext?: VideoShotStageContext) => {
      currentVideoStage = stage;
      activeVideoStageContext = stageContext;
      if (currentSection === 'video') {
        applySectionAndProp('video', currentPropId, activePresetId, true);
      }
    };

    const stepSceneForVideoFrame = (
      frame: EvaluatedTimelineFrame,
      syncLipSync: boolean,
      dtSec: number,
      camPos: THREE.Vector3
    ) => {
      // 0. Seamlessly switch active 3D world & context whenever shot changes
      const prevCtxSig = JSON.stringify(activeVideoStageContext ?? null);
      const nextCtxSig = JSON.stringify(frame.stageContext ?? null);
      const nextShowLabels = Boolean(frame.overlay?.showAnatomyLabels);
      if (
        frame.stage !== currentVideoStage ||
        prevCtxSig !== nextCtxSig ||
        nextShowLabels !== activeVideoShowAnatomyLabels
      ) {
        currentVideoStage = frame.stage;
        activeVideoStageContext = frame.stageContext;
        activeVideoShowAnatomyLabels = nextShowLabels;
        if (currentSection === 'video') {
          applySectionAndProp('video', currentPropId, activePresetId, true);
        }
      }

      // 1. Update Pedro pose, expression & synced lip-sync
      if (isPedroStageActive()) {
        targetPose = frame.pedroPose;
        currentExpression = frame.pedroExpression;
        poseBlend = frame.pedroPose === 'relajado' ? 1 : 0;
        relaxedElapsedSec = frame.pedroPose === 'relajado' ? frame.timeSec : 0;
        const poseState = evaluatePedroPose(poseBlend, relaxedElapsedSec);
        pedroAsset.applyPose(poseState, false);

        const audioBridge = audioLipSyncRef.current;
        const hasSyncedAudio =
          syncLipSync && Boolean(audioBridge.track) && frame.audioTimeSec !== null;
        const lipSyncStep = stepAudioLipSync(
          audioJawSmoother,
          hasSyncedAudio ? audioBridge.track : null,
          frame.audioTimeSec ?? 0,
          hasSyncedAudio,
          audioBridge.mouthIntensity,
          Math.max(0.016, dtSec)
        );
        audioJawSmoother = lipSyncStep.state;

        const targetFaceState = composeFacialState(
          frame.pedroExpression,
          currentManualOverrides,
          lipSyncStep.sample,
          poseState.blink
        );
        smoothedFaceState = { ...targetFaceState };

        if (pedroAsset.group.visible) {
          pedroAsset.applyFacialState(smoothedFaceState);
        }
        if (glbHandle && glbHandle.group.visible) {
          glbHandle.applyFacialState(smoothedFaceState, false);
        }
      }

      // 2. Step the active world deterministically for this frame
      if (isHouseActive()) {
        houseHandle?.step(dtSec, false);
        for (const handle of houseCompanionCache.values()) {
          if (handle.group.visible) {
            handle.setAction(frame.companionAction, frame.timeSec, true);
            handle.update(frame.timeSec);
          }
        }
        if (hasVisibleAnimatedVegetation()) {
          sceneAssetPool.stepWind(dtSec, camPos);
        }
      } else if (isTrainActive()) {
        trainHandle?.update(dtSec, camPos);
        if (hasVisibleAnimatedVegetation()) {
          sceneAssetPool.stepWind(dtSec, camPos);
        }
      } else if (isAnimaActive()) {
        const activeChar = getOrCreateAnimaCharacter(currentAnimaCharId);
        activeChar.setAction(frame.companionAction, frame.timeSec, true);
        activeChar.update(frame.timeSec);
      } else if (isCreatorActive()) {
        if (!creatorPreviewHandle) rebuildCreatorPreviewMesh(currentCreatorDraft);
        if (creatorPreviewHandle) {
          creatorPreviewHandle.setAction(frame.companionAction, frame.shotLocalTimeSec, true);
          creatorPreviewHandle.update(frame.shotLocalTimeSec);
        }
      } else if (isAnimalsActive()) {
        const effAnimalMode = resolveEffectiveAnimalMode();
        if (effAnimalMode === 'birds') {
          if (!birdPreviewHandle) rebuildBirdPreviewMesh(currentBirdDraft);
          birdPreviewHandle?.update(frame.shotLocalTimeSec);
        } else if (effAnimalMode === 'herps') {
          evaluateActiveHerpAt(frame.shotLocalTimeSec);
        } else if (effAnimalMode === 'aquatic') {
          evaluateActiveAquaticAt(frame.shotLocalTimeSec);
        } else if (effAnimalMode === 'arthropods') {
          evaluateActiveArthropodAt(frame.shotLocalTimeSec);
        } else {
          if (!animalPreviewHandle) rebuildAnimalPreviewMesh(currentAnimalDraft);
          animalPreviewHandle?.update(frame.shotLocalTimeSec);
        }
      } else if (isFlightActive()) {
        if (currentFlightConfig && compiledFlight) {
          const dur = Math.max(1, compiledFlight.totalDurationSec);
          flightSimTimeSec = (frame.shotLocalTimeSec + 1.2) % dur;
          evaluateAndApplyFlightFrame(dtSec, false, performance.now());
        }
      } else if (isCreaturesActive()) {
        if (!creatureRigHandle) rebuildCreaturePreviewMesh(currentCreatureState);
        evaluateActiveCreatureAt(frame.shotLocalTimeSec);
      } else if (isAnatomyActive()) {
        evaluateActiveAnatomyAt(frame.shotLocalTimeSec);
      } else if (isHistoricalActive()) {
        syncAndStepHistoricalStage(frame.shotLocalTimeSec, frame.shotProgress);
        applyHistoricalCinematicLighting(frame.shotProgress);
      }
    };

    const round3 = (n: number) => Math.round(n * 1000) / 1000;

    if (videoBridgeRef) {
      videoBridgeRef.current = {
        captureCurrentCamera: () => ({
          position: [
            round3(houseCamera.position.x),
            round3(houseCamera.position.y),
            round3(houseCamera.position.z),
          ],
          target: [
            round3(houseControls.target.x),
            round3(houseControls.target.y),
            round3(houseControls.target.z),
          ],
          fov: Math.round(houseCamera.fov),
        }),
        getPedroHeadPosition: () => {
          if (isHouseActive()) {
            return [currentPedroHousePos.x, currentPedroHouseY + 1.54, currentPedroHousePos.z];
          }
          if (isTrainActive()) {
            return [currentPedroTrainPos.x, currentPedroTrainPos.y + 1.54, currentPedroTrainPos.z];
          }
          return [0, 1.54, 0];
        },
        applyCameraKeyframe: (cam, instant = true) => {
          const cw = Math.max(1, container.clientWidth);
          const ch = Math.max(1, container.clientHeight);
          houseCamera.aspect = cw / ch;
          if (instant || isSoftwareGl) {
            houseTransition.active = false;
            houseCamera.position.set(...cam.position);
            houseControls.target.set(...cam.target);
            houseCamera.fov = cam.fov;
            houseCamera.updateProjectionMatrix();
            houseControls.update();
          } else {
            houseTransition.targetPos.set(...cam.position);
            houseTransition.targetLookAt.set(...cam.target);
            houseTransition.targetFov = cam.fov;
            houseTransition.active = true;
          }
          if (isAnatomyActive()) {
            syncAnatomyLabelsOverlay(performance.now(), true);
          }
          requestRender();
        },
        applyTimelineFrame: (frame, syncLipSync) => {
          houseTransition.active = false;
          const cw = Math.max(1, container.clientWidth);
          const ch = Math.max(1, container.clientHeight);
          houseCamera.aspect = cw / ch;
          houseCamera.position.set(...frame.camera.position);
          houseControls.target.set(...frame.camera.target);
          houseCamera.fov = frame.camera.fov;
          houseCamera.updateProjectionMatrix();
          houseControls.update();

          const dtStep = Math.max(0.016, Math.min(0.1, Math.abs(frame.timeSec - lastVideoExportTimeSec) || 0.033));
          lastVideoExportTimeSec = frame.timeSec;
          stepSceneForVideoFrame(frame, syncLipSync, dtStep, houseCamera.position);
          if (isHistoricalActive() && resolveHistoricalScenario() === 'bano_moderno') {
            bathroomHandle?.renderMirrorIfNeeded(renderer, scene, houseCamera);
          }
          renderer.render(scene, houseCamera);
          syncAnatomyLabelsOverlay(performance.now(), true);
        },
        beginExport: (width, height) => {
          isVideoExporting = true;
          lastVideoExportTimeSec = 0;
          audioJawSmoother = createInitialJawSmootherState();
          houseTransition.active = false;
          houseControls.enabled = false;
          selectionGizmo.group.visible = false;
          syncAnatomyLabelsOverlay(performance.now(), true);
          renderer.setPixelRatio(1);
          renderer.setSize(width, height, false);
        },
        renderExportFrame: (frame, syncLipSync, targetCtx, width, height) => {
          const dtStep = Math.max(0.016, Math.min(0.1, frame.timeSec - lastVideoExportTimeSec || 0.033));
          lastVideoExportTimeSec = frame.timeSec;

          exportCamera.aspect = width / height;
          exportCamera.fov = frame.camera.fov;
          exportCamera.position.set(...frame.camera.position);
          exportCamera.lookAt(...frame.camera.target);
          exportCamera.updateProjectionMatrix();

          stepSceneForVideoFrame(frame, syncLipSync, dtStep, exportCamera.position);
          if (isHistoricalActive() && resolveHistoricalScenario() === 'bano_moderno') {
            bathroomHandle?.renderMirrorIfNeeded(renderer, scene, exportCamera);
          }
          renderer.render(scene, exportCamera);

          targetCtx.clearRect(0, 0, width, height);
          targetCtx.drawImage(renderer.domElement, 0, 0, width, height);

          const projectedLabels =
            frame.overlay?.showAnatomyLabels && isAnatomyVideoStage(frame.stage)
              ? collectProjectedAnatomyLabels(exportCamera, true)
              : [];

          drawVideoOverlaysOnCanvas(
            targetCtx,
            width,
            height,
            frame.overlay,
            projectedLabels,
            frame.fadeToBlackAlpha
          );
        },
        endExport: () => {
          isVideoExporting = false;
          const cw = Math.max(1, container.clientWidth);
          const ch = Math.max(1, container.clientHeight);
          const restored = adaptiveDpr.restoreBaseline(performance.now());
          renderer.setPixelRatio(restored.currentPixelRatio);
          renderer.setSize(cw, ch, false);
          cachedCanvasRect = renderer.domElement.getBoundingClientRect();
          houseCamera.aspect = cw / ch;
          houseCamera.updateProjectionMatrix();
          houseControls.enabled = true;
          lastFrameTime = performance.now();
          markShadowDirty();
          syncAnatomyLabelsOverlay(performance.now(), true);
          requestRender();
        },
      };
    }

    // Deterministic, zero-UI cinema frame renderer exposed for headless 30 FPS export via Visualizador 3D
    type CinemaCaptureBridge = {
      getDefaultRomanSoapProject: () => VideoProject;
      begin: (width: number, height: number, project?: VideoProject) => { width: number; height: number; totalDurationSec: number; shots: number };
      renderToCanvas: (
        timeSec: number,
        opts?: { suppressOverlays?: boolean }
      ) => HTMLCanvasElement;
      renderAt: (
        timeSec: number,
        opts?: { format?: 'image/png' | 'image/jpeg'; quality?: number; suppressOverlays?: boolean }
      ) => string;
      end: () => void;
    };
    let cinemaActiveProject: VideoProject | null = null;
    let cinemaWidth = 1080;
    let cinemaHeight = 1920;
    let cinemaPrevSection: ViewerSection = currentSection;
    let cinemaCanvas: HTMLCanvasElement | null = null;
    let cinemaCtx: CanvasRenderingContext2D | null = null;

    const renderCinemaFrameToCanvas = (
      timeSec: number,
      opts?: { suppressOverlays?: boolean }
    ): HTMLCanvasElement => {
      if (!cinemaActiveProject) {
        throw new Error('Cinema capture not initialized; call begin() first.');
      }
      const frame = evaluateTimelineAtTime(cinemaActiveProject, timeSec);
      const dtStep = Math.max(0.016, Math.min(0.1, Math.abs(frame.timeSec - lastVideoExportTimeSec) || 1 / 30));
      lastVideoExportTimeSec = frame.timeSec;

      exportCamera.aspect = cinemaWidth / cinemaHeight;
      exportCamera.fov = frame.camera.fov;
      exportCamera.position.set(...frame.camera.position);
      exportCamera.lookAt(...frame.camera.target);
      exportCamera.updateProjectionMatrix();

      stepSceneForVideoFrame(frame, false, dtStep, exportCamera.position);
      if (isHistoricalActive() && resolveHistoricalScenario() === 'bano_moderno') {
        bathroomHandle?.renderMirrorIfNeeded(renderer, scene, exportCamera);
      }
      renderer.render(scene, exportCamera);

      const suppressOverlays = opts?.suppressOverlays ?? true;
      if (cinemaCtx && cinemaCanvas) {
        cinemaCtx.clearRect(0, 0, cinemaWidth, cinemaHeight);
        cinemaCtx.drawImage(renderer.domElement, 0, 0, cinemaWidth, cinemaHeight);
        if (!suppressOverlays) {
          const projectedLabels =
            frame.overlay?.showAnatomyLabels && isAnatomyVideoStage(frame.stage)
              ? collectProjectedAnatomyLabels(exportCamera, true)
              : [];
          drawVideoOverlaysOnCanvas(
            cinemaCtx,
            cinemaWidth,
            cinemaHeight,
            frame.overlay,
            projectedLabels,
            frame.fadeToBlackAlpha
          );
        } else if (frame.fadeToBlackAlpha > 0.001) {
          cinemaCtx.fillStyle = `rgba(0,0,0,${Math.min(1, Math.max(0, frame.fadeToBlackAlpha))})`;
          cinemaCtx.fillRect(0, 0, cinemaWidth, cinemaHeight);
        }
        return cinemaCanvas;
      }
      return renderer.domElement;
    };

    const cinemaBridge: CinemaCaptureBridge = {
      getDefaultRomanSoapProject: () => createHistoricalComedy9x16Project(),
      begin: (width, height, project) => {
        cinemaPrevSection = currentSection;
        cinemaActiveProject = project ?? createHistoricalComedy9x16Project();
        cinemaWidth = Math.max(64, Math.round(width));
        cinemaHeight = Math.max(64, Math.round(height));
        isVideoExporting = true;
        currentSection = 'video';
        lastVideoExportTimeSec = 0;
        houseTransition.active = false;
        houseControls.enabled = false;
        selectionGizmo.group.visible = false;
        renderer.setPixelRatio(1);
        renderer.setSize(cinemaWidth, cinemaHeight, false);
        if (!cinemaCanvas) {
          cinemaCanvas = document.createElement('canvas');
        }
        cinemaCanvas.width = cinemaWidth;
        cinemaCanvas.height = cinemaHeight;
        cinemaCtx = cinemaCanvas.getContext('2d');
        const firstFrame = evaluateTimelineAtTime(cinemaActiveProject, 0);
        currentVideoStage = firstFrame.stage;
        activeVideoStageContext = firstFrame.stageContext;
        applySectionAndProp('video', currentPropId, activePresetId, true);
        return {
          width: cinemaWidth,
          height: cinemaHeight,
          totalDurationSec: firstFrame.totalDurationSec,
          shots: cinemaActiveProject.shots.length,
        };
      },
      renderToCanvas: (timeSec, opts) => renderCinemaFrameToCanvas(timeSec, opts),
      renderAt: (timeSec, opts) => {
        const format = opts?.format ?? 'image/jpeg';
        const quality = opts?.quality ?? 0.94;
        const targetCanvas = renderCinemaFrameToCanvas(timeSec, opts);
        return targetCanvas.toDataURL(format, quality);
      },
      end: () => {
        isVideoExporting = false;
        cinemaActiveProject = null;
        currentSection = cinemaPrevSection;
        const cw = Math.max(1, container.clientWidth);
        const ch = Math.max(1, container.clientHeight);
        const restored = adaptiveDpr.restoreBaseline(performance.now());
        renderer.setPixelRatio(restored.currentPixelRatio);
        renderer.setSize(cw, ch, false);
        cachedCanvasRect = renderer.domElement.getBoundingClientRect();
        houseCamera.aspect = cw / ch;
        houseCamera.updateProjectionMatrix();
        houseControls.enabled = true;
        applySectionAndProp(currentSection, currentPropId, activePresetId, true);
        lastFrameTime = performance.now();
        markShadowDirty();
        requestRender();
      },
    };
    (window as Window & { __PEDRO_CINEMA_CAPTURE__?: CinemaCaptureBridge }).__PEDRO_CINEMA_CAPTURE__ =
      cinemaBridge;

    const updateVisibility = (vis: Record<PedroPartId, boolean>) => {
      pedroAsset.setPartVisibility(vis);
      markShadowDirty();
      if (isSoftwareGl) renderer.render(scene, getActiveCamera());
      requestRender();
    };

    const disposeCurrentGlb = () => {
      if (!glbHandle) return;
      scene.remove(glbHandle.group);
      glbHandle.dispose();
      glbHandle = null;
      currentGlbClipIndex = null;
      currentGlbAnimPlaying = false;
    };

    const loadGlb = (req: GlbLoadRequest) => {
      const requestId = ++activeGlbLoadId;
      loadPedroGlbFromBuffer(req.buffer, req.fileName, {
        maxAnisotropy: maxAniso,
        initialYawQuarterTurns: req.initialYaw,
      })
        .then((handle) => {
          if (disposed || requestId !== activeGlbLoadId) {
            handle.dispose();
            return;
          }
          disposeCurrentGlb();
          glbHandle = handle;
          handle.group.traverse((obj) => {
            obj.userData.isPedroSelectable = true;
          });
          scene.add(handle.group);
          handle.applyFacialState(smoothedFaceState, currentSection === 'pedro');
          if (handle.summary.animations.length > 0) {
            currentGlbClipIndex = 0;
            currentGlbAnimPlaying = false;
            handle.setActiveClip(0, false);
          } else {
            currentGlbClipIndex = null;
            currentGlbAnimPlaying = false;
          }
          syncPedroStageLayout();
          if (currentSection === 'pedro' || currentSection === 'cara_voz') {
            applyPreset(activePresetId, true);
          }
          onGlbLoadedRef.current?.(handle.summary);
          lastFrameTime = performance.now();
          if (isSoftwareGl) renderer.render(scene, getActiveCamera());
          requestRender();
        })
        .catch((err) => {
          if (disposed || requestId !== activeGlbLoadId) return;
          const msg =
            err instanceof Error && err.message
              ? err.message
              : 'No se pudo leer el archivo GLB. Verifica que sea un modelo .glb o .gltf válido.';
          onGlbErrorRef.current?.(msg);
        });
    };

    const clearGlb = () => {
      activeGlbLoadId += 1;
      disposeCurrentGlb();
      currentDisplayMode = 'base';
      syncPedroStageLayout();
      if (currentSection === 'pedro' || currentSection === 'cara_voz') {
        applyPreset(activePresetId, false);
      }
      if (isSoftwareGl) renderer.render(scene, getActiveCamera());
      requestRender();
    };

    const setDisplayMode = (mode: PedroDisplayMode) => {
      currentDisplayMode = mode;
      syncPedroStageLayout();
      if (currentSection === 'pedro' || currentSection === 'cara_voz') {
        applyPreset(activePresetId, false);
      }
      if (isSoftwareGl) renderer.render(scene, getActiveCamera());
      requestRender();
    };

    const setGlbYaw = (turns: YawQuarterTurns) => {
      if (!glbHandle) return;
      glbHandle.setYawQuarterTurns(turns);
      if (isSoftwareGl) renderer.render(scene, getActiveCamera());
      requestRender();
    };

    const setGlbAnimation = (clipIndex: number | null, playing: boolean) => {
      currentGlbClipIndex = clipIndex;
      currentGlbAnimPlaying = playing;
      if (!glbHandle) return;
      glbHandle.setActiveClip(clipIndex, playing);
      lastFrameTime = performance.now();
      if (isSoftwareGl) renderer.render(scene, getActiveCamera());
      requestRender();
    };

    const setPose = (poseId: PedroPoseId) => {
      targetPose = poseId;
      markShadowDirty();
      lastFrameTime = performance.now();
      if (isSoftwareGl) {
        poseBlend = poseId === 'relajado' ? 1 : 0;
        relaxedElapsedSec = poseId === 'relajado' ? 0.45 : 0;
        const poseState = evaluatePedroPose(poseBlend, relaxedElapsedSec);
        if (currentSection === 'cara_voz') {
          poseState.head = [0, 0, 0];
        }
        pedroAsset.applyPose(poseState, false);
        renderer.render(scene, getActiveCamera());
      }
      requestRender();
    };

    const updateFacialInputs = (
      expressionId: FacialExpressionId,
      overrides: ManualFacialOverrides
    ) => {
      currentExpression = expressionId;
      currentManualOverrides = { ...overrides };
      lastFrameTime = performance.now();
      requestRender();
    };

    const triggerManualBlink = () => {
      manualBlinkElapsed = 0;
      lastFrameTime = performance.now();
      requestRender();
    };

    const notifyAudioChanged = () => {
      lastFrameTime = performance.now();
      requestRender();
    };

    const updateMonitor = (mode: MonitorScreenMode, customUrl: string | null) => {
      const urlChanged = customUrl !== currentCustomMonitorUrl;
      currentMonitorMode = mode;
      currentCustomMonitorUrl = customUrl;

      const targets: MonitorPropHandle[] = [];
      const mon = propCache.get('monitor') as MonitorPropHandle | undefined;
      if (mon) targets.push(mon);
      const assembled = propCache.get('escritorio_armado') as AssembledDeskHandle | undefined;
      if (assembled) targets.push(assembled.monitor);

      for (const target of targets) {
        if (urlChanged) {
          if (customUrl) {
            target.setScreenImageUrl(customUrl, () => {
              if (isSoftwareGl) renderer.render(scene, camera);
              requestRender();
            });
          } else {
            target.setScreenTexture(null);
          }
        }
        target.setScreenMode(mode);
      }
      if (isSoftwareGl) renderer.render(scene, camera);
      requestRender();
    };

    const updateRouterLeds = (leds: RouterLedMap) => {
      currentRouterLeds = leds;
      const rtr = propCache.get('router') as RouterPropHandle | undefined;
      if (rtr) rtr.setAllLeds(leds);
      const assembled = propCache.get('escritorio_armado') as AssembledDeskHandle | undefined;
      if (assembled) assembled.router.setAllLeds(leds);
      if (isSoftwareGl) renderer.render(scene, camera);
      requestRender();
    };

    const updateEditableColors = (carHex: string, pickupHex: string, packetHex: string) => {
      currentCarColor = carHex;
      currentPickupColor = pickupHex;
      currentPacketColor = packetHex;
      const car = propCache.get('auto') as VehiclePropHandle | undefined;
      if (car) car.setColor(carHex);
      const pickup = propCache.get('camioneta') as VehiclePropHandle | undefined;
      if (pickup) pickup.setColor(pickupHex);
      const packet = propCache.get('paquete_datos') as DataPacketPropHandle | undefined;
      if (packet) packet.setColor(packetHex);
      if (isSoftwareGl) renderer.render(scene, camera);
      requestRender();
    };

    const updateTrafficMode = (mode: TrafficMode) => {
      currentTrafficMode = mode;
      const traffic = propCache.get('trafico_embotellamiento') as
        | TrafficTestSceneHandle
        | undefined;
      if (traffic) {
        traffic.setMode(mode);
      }
      lastFrameTime = performance.now();
      if (isSoftwareGl) renderer.render(scene, camera);
      requestRender();
    };

    const updateSimPlaying = (playing: boolean) => {
      currentSimPlaying = playing;
      lastFrameTime = performance.now();
      if (playing) {
        requestRender();
      }
    };

    const resetActiveSim = () => {
      if (currentPropId === 'trafico_embotellamiento') {
        const traffic = propCache.get('trafico_embotellamiento') as
          | TrafficTestSceneHandle
          | undefined;
        traffic?.reset(currentTrafficMode);
      } else if (currentPropId === 'flujo_paquetes') {
        const packets = propCache.get('flujo_paquetes') as PacketFlowTestSceneHandle | undefined;
        packets?.reset();
      }
      lastFrameTime = performance.now();
      if (isSoftwareGl) renderer.render(scene, camera);
      requestRender();
    };

    const updateFlightState = (
      cfg: BirdFlightConfig,
      birdCfg: BirdConfig,
      playing: boolean,
      slowMo: 1 | 0.5 | 0.25,
      camMode: FlightCameraMode,
      showTraj: boolean,
      showJoints: boolean,
      selectedWpId: string | null
    ) => {
      const nextKey = `${cfg.id}|${cfg.environment}|${cfg.species}`;
      const envChanged = cfg.environment !== currentFlightConfig?.environment;
      const demoOrSpeciesChanged = nextKey !== flightPrevConfigKey;
      const autoModeChanged = cfg.autonomousMode !== flightPrevAutoMode;

      currentFlightConfig = cfg;
      currentFlightBirdConfig = birdCfg;
      currentFlightPlaying = playing;
      currentFlightSlowMo = slowMo;
      currentFlightCameraMode = camMode;
      currentFlightShowTrajectory = showTraj;
      currentFlightShowJoints = showJoints;
      currentFlightSelectedWpId = selectedWpId;

      compiledFlight = compileFlightTrajectory(cfg);
      if (demoOrSpeciesChanged || autoModeChanged || !autonomousFlightRt) {
        autonomousFlightRt = createAutonomousFlightRuntime(cfg);
      }
      if (demoOrSpeciesChanged) {
        flightSimTimeSec = isSoftwareGl ? Math.min(1.6, compiledFlight.totalDurationSec * 0.36) : 0;
      }
      flightPrevConfigKey = nextKey;
      flightPrevAutoMode = cfg.autonomousMode;

      if (currentSection === 'vuelo') {
        if (houseHandle) houseHandle.group.visible = cfg.environment === 'casa';
        if (trainHandle) trainHandle.root.visible = cfg.environment === 'ultimo_tren';
        if (cfg.environment === 'casa') {
          const h = ensureHouseHandle();
          h.group.visible = true;
          h.applyState(
            {
              viewId: 'exterior',
              showRoof: true,
              doors: { bedroom: false, patio: true },
              isNight: false,
            },
            true
          );
        } else if (cfg.environment === 'ultimo_tren') {
          const t = ensureTrainHandle();
          t.root.visible = true;
          t.applyState({
            viewId: 'exterior',
            groupVisibility: currentTrainGroups,
          });
        }
        syncEnvironmentAndLights();
        syncFlightTrajectoryOverlay();
        evaluateAndApplyFlightFrame(0.016, false, performance.now());
        if (demoOrSpeciesChanged || envChanged) {
          applyFlightCameraPreset(true);
        }
        lastFrameTime = performance.now();
        if (isSoftwareGl) {
          renderer.render(scene, getActiveCamera());
        }
        requestRender();
      }
    };

    const resetFlight = () => {
      flightSimTimeSec = 0;
      if (currentFlightConfig) {
        autonomousFlightRt = createAutonomousFlightRuntime(currentFlightConfig);
      }
      if (currentSection === 'vuelo') {
        evaluateAndApplyFlightFrame(0.016, false, performance.now());
        applyFlightCameraPreset(true);
        lastFrameTime = performance.now();
        if (isSoftwareGl) {
          renderer.render(scene, getActiveCamera());
        }
        requestRender();
      }
    };

    const seekFlight = (timeSec: number) => {
      flightSimTimeSec = Math.max(0, timeSec);
      if (currentSection === 'vuelo') {
        evaluateAndApplyFlightFrame(0.016, false, performance.now());
        if (isSoftwareGl) {
          renderer.render(scene, getActiveCamera());
        }
        requestRender();
      }
    };

    const triggerFlightThreat = () => {
      if (!autonomousFlightRt) return;
      const p = autonomousFlightRt.position;
      autonomousFlightRt.threatPos = [p[0] + 0.6, Math.max(0.2, p[1] - 0.3), p[2] + 0.6];
      if (currentSection === 'vuelo') {
        evaluateAndApplyFlightFrame(0.03, true, performance.now());
        requestRender();
      }
    };

    const recenterFlightCamera = () => {
      if (currentSection === 'vuelo') {
        applyFlightCameraPreset(false);
      }
    };

    const updateLocomotionState = (
      cfg: LocomotionLabConfig,
      playing: boolean,
      slowMo: 1 | 0.5 | 0.25
    ) => {
      const nextSig = `${cfg.characterId}|${cfg.motionId}|${cfg.courseId}|${cfg.compareMode}`;
      const layoutChanged = nextSig !== locoPrevConfigSig;
      const viewChanged = cfg.cameraView !== currentLocoConfig?.cameraView;
      currentLocoConfig = cfg;
      currentLocoPlaying = playing;
      currentLocoSlowMo = slowMo;
      locoPrevConfigSig = nextSig;

      if (currentSection === 'locomocion') {
        if (layoutChanged) {
          locoHasLastRootPos = false;
        }
        evaluateAndApplyLocomotionFrame(0.016, false, performance.now(), true);
        markShadowDirty();
        if (layoutChanged || viewChanged) {
          applyLocomotionCameraPreset(cfg.cameraView, layoutChanged);
        }
        lastFrameTime = performance.now();
        if (isSoftwareGl) {
          renderer.render(scene, getActiveCamera());
        }
        requestRender();
      }
    };

    const seekLocomotionTime = (timeSec: number) => {
      locoSimTimeSec = Math.max(0, timeSec);
      locoHasLastRootPos = false;
      if (currentSection === 'locomocion') {
        evaluateAndApplyLocomotionFrame(0.016, false, performance.now(), true);
        markShadowDirty();
        if (currentLocoConfig) {
          applyLocomotionCameraPreset(currentLocoConfig.cameraView, true);
        }
        lastFrameTime = performance.now();
        if (isSoftwareGl) {
          renderer.render(scene, getActiveCamera());
        }
        requestRender();
      }
    };

    const recenterLocomotionCamera = () => {
      if (currentSection === 'locomocion' && currentLocoConfig) {
        applyLocomotionCameraPreset(currentLocoConfig.cameraView, false);
      }
    };

    const updateHistoricalState = (
      studioState: HistoricalCivilizationStudioState,
      bathroomCam: BathroomCameraId,
      archetypeId: HistoricalCharacterArchetypeId,
      actorId: string,
      actionId: HistoricalAnimationId,
      actionPlaying: boolean,
      outfitsMap: Record<string, OutfitConfig | null>
    ) => {
      const prevCamSig = `${currentHistoricalState.constantinople.cameraView}|${currentHistoricalState.forumCamera}|${currentHistoricalState.campCamera}|${currentHistoricalState.construction.cameraView}|${currentBathroomCamera}`;
      const prevShadows = currentHistoricalState.shadowsEnabled;
      const prevDist = currentHistoricalState.renderDistanceScale;

      currentHistoricalState = studioState;
      currentBathroomCamera = bathroomCam;
      currentSelectedArchetypeId = archetypeId;
      currentSelectedHistActorId = actorId;
      currentActiveHistAction = actionId;
      currentHistActionPlaying = actionPlaying;
      currentBuiltInOutfits = outfitsMap;

      const nextCamSig = `${studioState.constantinople.cameraView}|${studioState.forumCamera}|${studioState.campCamera}|${studioState.construction.cameraView}|${bathroomCam}`;

      if (isHistoricalActive()) {
        if (prevShadows !== studioState.shadowsEnabled || prevDist !== studioState.renderDistanceScale) {
          syncEnvironmentAndLights();
          syncHouseCameraNear();
        }
        syncPedroStageLayout();
        syncAndStepHistoricalStage(histTimeSec);
        if (currentSection === 'historia' && prevCamSig !== nextCamSig) {
          applyHistoricalCamera(false);
        } else {
          lastFrameTime = performance.now();
          if (isSoftwareGl) {
            if (resolveHistoricalScenario() === 'bano_moderno') {
              bathroomHandle?.renderMirrorIfNeeded(renderer, scene, houseCamera);
            }
            renderer.render(scene, houseCamera);
          }
          requestRender();
        }
      }
    };

    if (animaExportBridgeRef) {
      animaExportBridgeRef.current = () => {
        const scenarioId = resolveHistoricalScenario();
        const actorId = resolveEffectiveHistoricalActorId();
        const archetypeId = resolveEffectiveHistoricalArchetype();
        const targetObj =
          historicalHeroHandle && historicalHeroHandle.group.visible
            ? historicalHeroHandle.group
            : actorId === 'pedro' && pedroAsset.group.visible
              ? pedroAsset.group
              : historicalStage;
        const bundle = serializeObject3DToAnimaBundle({
          object3D: targetObj,
          id: `anima_${scenarioId}_${archetypeId}`,
          name: `ANIMA ${scenarioId} · ${archetypeId}`,
          category:
            scenarioId === 'bano_moderno'
              ? 'bano_moderno'
              : targetObj === historicalStage
                ? 'escenario_historico'
                : 'personaje_historico',
          compatibleAnimations: [resolveEffectiveHistoricalAction()],
          dependencies: ['WardrobeBuilder', 'AnimaCharacterBuilder', 'CivilizationsVol01'],
          configs: {
            scenarioId,
            archetypeId,
            actorId,
          },
        });
        const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `anima_bundle_${scenarioId}_${archetypeId}.json`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      };
    }

    sceneApiRef.current = {
      applySectionAndProp,
      applyScenario,
      applyPreset,
      frameProp,
      applyHouseView,
      updateHouseOptions,
      updatePedroHousePlacement,
      updateHouseCompanions,
      applyTrainView,
      updateTrainGroups,
      updatePedroTrainPlacement,
      updateSceneEditorState,
      focusSelectedElement,
      updateAnimaCharacter,
      updateCreatorPreview,
      applyCreatorCamera,
      invalidateCustomCharacters,
      applyPedroOutfit,
      updateVestidorPreview,
      applyVestidorCamera,
      updateAnimalPreview,
      applyAnimalCamera,
      updateBirdPreview,
      applyBirdCamera,
      updateHerpPreview,
      applyHerpCamera,
      updateAquaticPreview,
      applyAquaticCamera,
      updateArthropodPreview,
      applyArthropodCamera,
      updateCreaturePreview,
      applyCreatureCamera,
      updateAnatomyPreview,
      updateVeterinaryPreview,
      applyAnatomyCamera,
      updateTrainBirds,
      updateFacialLabState,
      applyFacialLabCamera,
      updateFlightState,
      resetFlight,
      seekFlight,
      triggerFlightThreat,
      recenterFlightCamera,
      updateLocomotionState,
      seekLocomotionTime,
      recenterLocomotionCamera,
      applyVideoStage,
      setPose,
      updateFacialInputs,
      triggerManualBlink,
      notifyAudioChanged,
      updateVisibility,
      loadGlb,
      clearGlb,
      setDisplayMode,
      setGlbYaw,
      setGlbAnimation,
      updateMonitor,
      updateRouterLeds,
      updateEditableColors,
      updateTrafficMode,
      updateSimPlaying,
      resetActiveSim,
      updateHistoricalState,
      applyHistoricalCamera,
    };

    const handleResize = () => {
      if (disposed) return;
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      if (cw === lastWidth && ch === lastHeight) return;
      lastWidth = cw;
      lastHeight = ch;
      const bounds = computeOrthoFrustum(cw, ch);
      camera.left = bounds.left;
      camera.right = bounds.right;
      camera.top = bounds.top;
      camera.bottom = bounds.bottom;
      houseCamera.aspect = cw / ch;
      if (currentSection === 'pedro' || currentSection === 'cara_voz') {
        const framing = computePedroPresetFraming(activePresetId, cw, ch);
        if (
          !CAMERA_PRESETS[activePresetId].isFullBodyReference ||
          getEffectivePedroMode() === 'compare'
        ) {
          camera.zoom = framing.zoom;
          if (activePresetId === 'primer_plano' || activePresetId === 'primer_plano_34') {
            camera.position.set(framing.pos[0], framing.pos[1], framing.pos[2]);
            controls.target.set(framing.target[0], framing.target[1], framing.target[2]);
            controls.update();
          }
        }
      } else if (currentSection === 'objetos') {
        camera.zoom = computePropOrthoZoom(currentPropId, cw, ch);
      } else if (
        currentSection === 'casa' &&
        currentScenario === 'casa' &&
        (currentHouseView === 'full' || currentHouseView === 'exterior')
      ) {
        const pose = getHouseViewCamera(currentHouseView, cw / ch, currentHouseShowRoof);
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseControls.update();
      } else if (currentSection === 'casa' && currentScenario === 'ultimo_tren') {
        const pose = getTrainViewCamera(currentTrainView, cw / ch);
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseControls.update();
        trainHandle?.update(0, houseCamera.position);
      } else if (currentSection === 'personajes') {
        const pose = computeAnimaCharacterCamera(currentAnimaCharId, cw / ch);
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseControls.update();
      } else if (currentSection === 'creador') {
        const pose = computeCreatorCameraPose(
          currentCreatorDraft,
          currentCreatorCameraView,
          cw / ch
        );
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseControls.update();
      } else if (currentSection === 'vestidor') {
        const targetHeight =
          currentVestidorTargetId === 'pedro' || !currentVestidorCharConfig
            ? 1.75
            : currentVestidorCharConfig.body.heightMeters;
        const pose = computeVestidorCamera(targetHeight, currentVestidorCameraView, cw / ch);
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseControls.update();
      } else if (currentSection === 'animales') {
        if (currentAnimalCreatorMode === 'birds') {
          const pose = computeBirdCreatorCamera(currentBirdDraft, currentBirdCameraView, cw / ch);
          houseCamera.position.set(...pose.position);
          houseControls.target.set(...pose.target);
          houseCamera.fov = pose.fov;
          houseControls.update();
        } else if (currentAnimalCreatorMode === 'herps') {
          const pose = computeHerpCreatorCamera(
            currentHerpState,
            currentHerpState.cameraView,
            cw / ch
          );
          houseCamera.position.set(...pose.position);
          houseControls.target.set(...pose.target);
          houseCamera.fov = pose.fov;
          houseControls.update();
        } else if (currentAnimalCreatorMode === 'aquatic') {
          const pose = computeAquaticCreatorCamera(
            currentAquaticState,
            currentAquaticState.cameraMode,
            cw / ch
          );
          houseCamera.position.set(...pose.position);
          houseControls.target.set(...pose.target);
          houseCamera.fov = pose.fov;
          houseControls.update();
        } else if (currentAnimalCreatorMode === 'arthropods') {
          syncHouseCameraNear();
          const pose = computeArthropodMacroCamera(currentArthropodState, cw / ch);
          houseCamera.position.set(...pose.position);
          houseControls.target.set(...pose.target);
          houseCamera.fov = pose.fov;
          houseControls.update();
        } else {
          const props =
            animalPreviewHandle?.proportions ?? computeAnimalProportions(currentAnimalDraft);
          const pose = computeAnimalCreatorCamera(props, currentAnimalCameraView, cw / ch);
          houseCamera.position.set(...pose.position);
          houseControls.target.set(...pose.target);
          houseCamera.fov = pose.fov;
          houseControls.update();
        }
      } else if (currentSection === 'laboratorio' && currentFacialLab) {
        const visibleActors = getVisibleFacialLabActors();
        const headY =
          visibleActors.length > 0
            ? visibleActors.reduce(
                (acc, a) =>
                  acc +
                  getCharacterHeadHeightMeters(a.characterId, currentFacialLab?.customCharacters ?? []),
                0
              ) / visibleActors.length
            : 1.54;
        const pose = computeFacialLabCamera(
          headY,
          currentFacialLab.cameraView,
          currentFacialLab.cameraZoom,
          visibleActors.length >= 2,
          cw / ch
        );
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseControls.update();
      } else if (currentSection === 'historia') {
        const pose = getHistoricalCameraPose();
        houseCamera.position.set(...pose.position);
        houseControls.target.set(...pose.target);
        houseCamera.fov = pose.fov;
        houseControls.update();
      }
      camera.updateProjectionMatrix();
      houseCamera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
      renderer.setPixelRatio(adaptiveDpr.getPixelRatio());
      cachedCanvasRect = renderer.domElement.getBoundingClientRect();
      if (isSoftwareGl) {
        renderer.render(scene, getActiveCamera());
      }
      requestRender();
    };

    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });
    resizeObserver.observe(container);

    const handleVisibilityChange = () => {
      pageHidden = document.hidden;
      if (pageHidden) {
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(timerId);
        window.clearTimeout(idlePaceTimerId);
        idlePaceTimerId = 0;
        renderBusy = false;
      } else {
        lastFrameTime = performance.now();
        requestRender();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setWebglError('El contexto 3D se interrumpió temporalmente. Recarga para restaurar.');
    };
    const handleContextRestored = () => {
      setWebglError(null);
      markShadowDirty();
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    markShadowDirty();
    renderer.render(scene, getActiveCamera());
    setIsReady(true);
    requestRender();

    return () => {
      disposed = true;
      sceneApiRef.current = null;
      if (videoBridgeRef) {
        videoBridgeRef.current = null;
      }
      delete (window as Window & { __PEDRO_CINEMA_CAPTURE__?: unknown }).__PEDRO_CINEMA_CAPTURE__;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      window.clearTimeout(idlePaceTimerId);
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      houseControls.removeEventListener('start', handleControlStart);
      houseControls.removeEventListener('change', handleControlChange);
      houseControls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handleCanvasPointerDown, {
        capture: true,
      });
      renderer.domElement.removeEventListener('pointermove', handleCanvasPointerMove, {
        capture: true,
      });
      renderer.domElement.removeEventListener('pointerup', handleCanvasPointerUp, {
        capture: true,
      });
      renderer.domElement.removeEventListener('pointercancel', handleCanvasPointerCancel, {
        capture: true,
      });
      window.removeEventListener('pointerup', handleWindowPointerEnd);
      window.removeEventListener('pointercancel', handleWindowPointerEnd);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      disposeCurrentGlb();
      pedroAsset.dispose();
      selectionGizmo.dispose();
      for (const runtime of placedRuntimeMap.values()) {
        runtime.dispose();
      }
      placedRuntimeMap.clear();
      sceneAssetPool.dispose();
      if (houseHandle) {
        houseHandle.dispose();
        houseHandle = null;
      }
      if (trainHandle) {
        trainHandle.dispose();
        trainHandle = null;
      }
      for (const charHandle of animaCharCache.values()) {
        charHandle.dispose();
      }
      animaCharCache.clear();
      if (creatorPreviewHandle) {
        creatorPreviewHandle.dispose();
        creatorPreviewHandle = null;
      }
      if (animalPreviewHandle) {
        animalPreviewHandle.dispose();
        animalPreviewHandle = null;
      }
      if (birdPreviewHandle) {
        birdPreviewHandle.dispose();
        birdPreviewHandle = null;
      }
      if (herpReptileHandle) {
        herpReptileHandle.dispose();
        herpReptileHandle = null;
      }
      if (herpAmphibianHandle) {
        herpAmphibianHandle.dispose();
        herpAmphibianHandle = null;
      }
      herpSurfaceStage.dispose();
      if (aquaticRigHandle) {
        aquaticRigHandle.dispose();
        aquaticRigHandle = null;
      }
      if (aquaticCrossHandle) {
        aquaticCrossHandle.dispose();
        aquaticCrossHandle = null;
      }
      if (aquaticEnvHandle) {
        aquaticEnvHandle.dispose();
        aquaticEnvHandle = null;
      }
      if (arthropodRigHandle) {
        arthropodRigHandle.dispose();
        arthropodRigHandle = null;
      }
      arthropodEnvStage.dispose();
      if (creatureRigHandle) {
        creatureRigHandle.dispose();
        creatureRigHandle = null;
      }
      for (const entry of videoCreatureCache.values()) {
        entry.handle.dispose();
      }
      videoCreatureCache.clear();
      if (creatureCompanionHandle) {
        creatureCompanionHandle.dispose();
        creatureCompanionHandle = null;
      }
      creatureEnvStage.dispose();
      if (anatomyRigHandle) {
        anatomyRigHandle.dispose();
        anatomyRigHandle = null;
      }
      if (vetRigHandle) {
        vetRigHandle.dispose();
        vetRigHandle = null;
      }
      if (comparativeStageHandle) {
        comparativeStageHandle.dispose();
        comparativeStageHandle = null;
      }
      anatomyPedestalGeo.dispose();
      anatomyPedestalMat.dispose();
      if (vestidorCharHandle) {
        vestidorCharHandle.dispose();
        vestidorCharHandle = null;
      }
      for (const compHandle of houseCompanionCache.values()) {
        compHandle.dispose();
      }
      houseCompanionCache.clear();
      housePerchCache.clear();
      for (const tbHandle of trainBirdCache.values()) {
        tbHandle.dispose();
      }
      trainBirdCache.clear();
      trainPerchCache.clear();
      for (const labHandle of facialLabCharCache.values()) {
        labHandle.dispose();
      }
      facialLabCharCache.clear();
      if (flightBirdRig) {
        flightBirdRig.dispose();
        flightBirdRig = null;
      }
      flightLabStage.dispose();
      for (const slot of [locoPrimarySlot, locoSecondarySlot]) {
        if (slot.pedro) {
          slot.pedro.dispose();
          slot.pedro = null;
        }
        for (const h of slot.animaMap.values()) {
          h.dispose();
        }
        slot.animaMap.clear();
      }
      if (locoCourseHandle) {
        locoCourseHandle.dispose();
        locoCourseHandle = null;
      }
      if (locoDebugPrimary) {
        locoDebugPrimary.dispose();
        locoDebugPrimary = null;
      }
      if (locoDebugSecondary) {
        locoDebugSecondary.dispose();
        locoDebugSecondary = null;
      }
      disposeHistoricalSubHandles();
      if (crowdSystem) {
        crowdSystem.dispose();
        crowdSystem = null;
      }
      if (historicalHeroHandle) {
        historicalHeroHandle.dispose();
        historicalHeroHandle = null;
      }
      if (animaExportBridgeRef) {
        animaExportBridgeRef.current = null;
      }
      animaFloorGeo.dispose();
      animaFloorMat.dispose();
      for (const propHandle of propCache.values()) {
        propHandle.dispose();
      }
      propCache.clear();
      contactShadowGeo.dispose();
      contactShadowMat.dispose();
      contactShadowTex.dispose();
      floorCatchGeo.dispose();
      floorCatchMat.dispose();
      envTarget.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Mount WebGL scene once; all updates flow through sceneApiRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.applySectionAndProp(activeSection, activeProp, activeView, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.applyScenario(activeScenario, true);
  }, [activeScenario]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.applyVideoStage(videoStage, videoStageContext);
  }, [videoStage, videoStageContext]);

  useEffect(() => {
    if (!sceneApiRef.current || !historicalStudioState) return;
    sceneApiRef.current.updateHistoricalState(
      historicalStudioState,
      bathroomCamera,
      selectedArchetypeId,
      selectedHistoricalActorId,
      activeHistoricalAction,
      historicalActionPlaying,
      builtInOutfits ?? {}
    );
  }, [
    historicalStudioState,
    bathroomCamera,
    selectedArchetypeId,
    selectedHistoricalActorId,
    activeHistoricalAction,
    historicalActionPlaying,
    builtInOutfits,
  ]);

  useEffect(() => {
    if (!sceneApiRef.current || historicalCameraNonce === 0 || activeSection !== 'historia') return;
    sceneApiRef.current.applyHistoricalCamera(false);
  }, [activeSection, historicalCameraNonce]);

  useEffect(() => {
    if (
      !sceneApiRef.current ||
      activeSection === 'objetos' ||
      activeSection === 'casa' ||
      activeSection === 'historia' ||
      activeSection === 'personajes' ||
      activeSection === 'creador' ||
      activeSection === 'animales' ||
      activeSection === 'criaturas' ||
      activeSection === 'anatomia' ||
      activeSection === 'vuelo' ||
      activeSection === 'locomocion' ||
      activeSection === 'vestidor' ||
      activeSection === 'laboratorio' ||
      activeSection === 'video'
    ) {
      return;
    }
    sceneApiRef.current.applyPreset(activeView, viewRequestNonce === 0);
  }, [activeSection, activeView, viewRequestNonce]);

  useEffect(() => {
    if (!sceneApiRef.current || activeSection !== 'casa' || activeScenario !== 'casa') return;
    sceneApiRef.current.applyHouseView(houseView, houseViewRequestNonce === 0);
  }, [activeSection, activeScenario, houseView, houseViewRequestNonce]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateHouseOptions(houseView, houseShowRoof, houseDoors, houseNight);
  }, [houseView, houseShowRoof, houseDoors, houseNight]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updatePedroHousePlacement(
      pedroHouseVisible,
      pedroHousePos,
      pedroHouseY,
      pedroHouseYaw
    );
  }, [pedroHouseVisible, pedroHousePos, pedroHouseY, pedroHouseYaw]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateHouseCompanions(houseCompanions);
  }, [houseCompanions]);

  useEffect(() => {
    if (!sceneApiRef.current || activeSection !== 'casa' || activeScenario !== 'ultimo_tren') {
      return;
    }
    sceneApiRef.current.applyTrainView(trainView, trainViewRequestNonce === 0);
  }, [activeSection, activeScenario, trainView, trainViewRequestNonce]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateTrainGroups(trainGroups);
  }, [trainGroups]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updatePedroTrainPlacement(
      pedroTrainVisible,
      pedroTrainSpot,
      pedroTrainPos,
      pedroTrainYaw
    );
  }, [pedroTrainVisible, pedroTrainSpot, pedroTrainPos, pedroTrainYaw]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateSceneEditorState(
      sceneEditMode,
      placedObjects,
      selectedSceneElementId,
      surfacePickMode
    );
  }, [sceneEditMode, placedObjects, selectedSceneElementId, surfacePickMode]);

  useEffect(() => {
    if (!sceneApiRef.current || focusSelectionNonce === 0) return;
    sceneApiRef.current.focusSelectedElement();
  }, [focusSelectionNonce]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateAnimaCharacter(
      activeAnimaCharacter,
      activeAnimaAction,
      animaOutline,
      animaAnimPlaying,
      false
    );
  }, [activeAnimaCharacter, activeAnimaAction, animaOutline, animaAnimPlaying]);

  useEffect(() => {
    if (!sceneApiRef.current || animaRecenterNonce === 0 || activeSection !== 'personajes') return;
    sceneApiRef.current.updateAnimaCharacter(
      activeAnimaCharacter,
      activeAnimaAction,
      animaOutline,
      animaAnimPlaying,
      true
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animaRecenterNonce]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateCreatorPreview(
      creatorDraft,
      creatorAction,
      creatorOutline,
      creatorAnimPlaying
    );
  }, [creatorDraft, creatorAction, creatorOutline, creatorAnimPlaying]);

  useEffect(() => {
    if (!sceneApiRef.current || activeSection !== 'creador') return;
    sceneApiRef.current.applyCreatorCamera(creatorCameraView, creatorCameraNonce === 0);
  }, [activeSection, creatorCameraView, creatorCameraNonce]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateAnimalPreview(
      animalDraft,
      animalAnimation,
      animalOutline,
      animalAnimPlaying
    );
  }, [animalDraft, animalAnimation, animalOutline, animalAnimPlaying]);

  useEffect(() => {
    if (!sceneApiRef.current || activeSection !== 'animales' || animalCreatorMode !== 'mammals') {
      return;
    }
    sceneApiRef.current.applyAnimalCamera(animalCameraView, animalCameraNonce === 0);
  }, [activeSection, animalCreatorMode, animalCameraView, animalCameraNonce]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateBirdPreview(
      animalCreatorMode,
      birdDraft,
      birdAnimation,
      birdOutline,
      birdAnimPlaying
    );
  }, [animalCreatorMode, birdDraft, birdAnimation, birdOutline, birdAnimPlaying]);

  useEffect(() => {
    if (!sceneApiRef.current || activeSection !== 'animales' || animalCreatorMode !== 'birds') {
      return;
    }
    sceneApiRef.current.applyBirdCamera(birdCameraView, birdCameraNonce === 0);
  }, [activeSection, animalCreatorMode, birdCameraView, birdCameraNonce]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateHerpPreview(animalCreatorMode, herpState);
  }, [animalCreatorMode, herpState]);

  useEffect(() => {
    if (!sceneApiRef.current || activeSection !== 'animales' || animalCreatorMode !== 'herps') {
      return;
    }
    sceneApiRef.current.applyHerpCamera(herpState.cameraView, herpState.cameraNonce === 0);
  }, [activeSection, animalCreatorMode, herpState.cameraView, herpState.cameraNonce]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateAquaticPreview(animalCreatorMode, aquaticState);
  }, [animalCreatorMode, aquaticState]);

  useEffect(() => {
    if (!sceneApiRef.current || activeSection !== 'animales' || animalCreatorMode !== 'aquatic') {
      return;
    }
    sceneApiRef.current.applyAquaticCamera(aquaticState.cameraMode, aquaticState.cameraNonce === 0);
  }, [activeSection, animalCreatorMode, aquaticState.cameraMode, aquaticState.cameraNonce]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateArthropodPreview(animalCreatorMode, arthropodState);
  }, [animalCreatorMode, arthropodState]);

  useEffect(() => {
    if (!sceneApiRef.current || activeSection !== 'animales' || animalCreatorMode !== 'arthropods') {
      return;
    }
    sceneApiRef.current.applyArthropodCamera(arthropodState.cameraNonce === 0);
  }, [
    activeSection,
    animalCreatorMode,
    arthropodState.macroCamera.enabled,
    arthropodState.macroCamera.preset,
    arthropodState.macroCamera.distanceFactor,
    arthropodState.cameraNonce,
  ]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateCreaturePreview(creatureState);
  }, [creatureState]);

  useEffect(() => {
    if (!sceneApiRef.current || activeSection !== 'criaturas') return;
    sceneApiRef.current.applyCreatureCamera(
      creatureState.cameraPreset,
      creatureState.cameraNonce === 0
    );
  }, [activeSection, creatureState.cameraPreset, creatureState.cameraNonce]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateAnatomyPreview(anatomyState);
  }, [anatomyState]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateVeterinaryPreview(veterinaryState);
  }, [veterinaryState]);

  useEffect(() => {
    if (!sceneApiRef.current || activeSection !== 'anatomia') return;
    sceneApiRef.current.applyAnatomyCamera(
      anatomyState.cameraNonce === 0 && veterinaryState.cameraNonce === 0
    );
  }, [
    activeSection,
    anatomyState.config.cameraPreset,
    anatomyState.config.viewMode,
    anatomyState.config.magnifiedStructure,
    anatomyState.cameraNonce,
    veterinaryState.workspaceTab,
    veterinaryState.config.species,
    veterinaryState.config.cameraPreset,
    veterinaryState.config.viewMode,
    veterinaryState.config.sensoryStructure,
    veterinaryState.comparativeConfig.leftSpecies,
    veterinaryState.comparativeConfig.rightSpecies,
    veterinaryState.comparativeConfig.focus,
    veterinaryState.comparativeConfig.scaleMode,
    veterinaryState.cameraNonce,
  ]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateTrainBirds(trainBirds);
  }, [trainBirds]);

  useEffect(() => {
    if (!sceneApiRef.current || !facialLabState) return;
    sceneApiRef.current.updateFacialLabState(facialLabState);
  }, [facialLabState]);

  useEffect(() => {
    if (!sceneApiRef.current || activeSection !== 'laboratorio' || !facialLabState) return;
    sceneApiRef.current.applyFacialLabCamera(
      facialLabState.cameraView,
      facialLabState.cameraZoom,
      facialLabState.cameraNonce === 0
    );
  }, [activeSection, facialLabState?.cameraView, facialLabState?.cameraZoom, facialLabState?.cameraNonce]);

  useEffect(() => {
    if (!sceneApiRef.current || !flightConfig || !flightBirdConfig) return;
    sceneApiRef.current.updateFlightState(
      flightConfig,
      flightBirdConfig,
      flightPlaying,
      flightSlowMo,
      flightCameraMode,
      flightShowTrajectory,
      flightShowJoints,
      selectedFlightWaypointId
    );
  }, [
    flightConfig,
    flightBirdConfig,
    flightPlaying,
    flightSlowMo,
    flightCameraMode,
    flightShowTrajectory,
    flightShowJoints,
    selectedFlightWaypointId,
  ]);

  useEffect(() => {
    if (!sceneApiRef.current || flightResetNonce === 0) return;
    sceneApiRef.current.resetFlight();
  }, [flightResetNonce]);

  useEffect(() => {
    if (!sceneApiRef.current || flightSeekNonce === 0) return;
    sceneApiRef.current.seekFlight(flightSeekTime);
  }, [flightSeekNonce, flightSeekTime]);

  useEffect(() => {
    if (!sceneApiRef.current || flightThreatNonce === 0) return;
    sceneApiRef.current.triggerFlightThreat();
  }, [flightThreatNonce]);

  useEffect(() => {
    if (!sceneApiRef.current || flightRecenterNonce === 0) return;
    sceneApiRef.current.recenterFlightCamera();
  }, [flightRecenterNonce]);

  useEffect(() => {
    if (!sceneApiRef.current || !locomotionConfig) return;
    sceneApiRef.current.updateLocomotionState(
      locomotionConfig,
      locomotionPlaying,
      locomotionSlowMo
    );
  }, [locomotionConfig, locomotionPlaying, locomotionSlowMo]);

  useEffect(() => {
    if (!sceneApiRef.current || locomotionTimeNonce === 0 || locomotionForcedTime === null) return;
    sceneApiRef.current.seekLocomotionTime(locomotionForcedTime);
  }, [locomotionTimeNonce, locomotionForcedTime]);

  useEffect(() => {
    if (!sceneApiRef.current || locomotionRecenterNonce === 0) return;
    sceneApiRef.current.recenterLocomotionCamera();
  }, [locomotionRecenterNonce]);

  useEffect(() => {
    if (!sceneApiRef.current || customCharactersRevision === 0) return;
    sceneApiRef.current.invalidateCustomCharacters();
  }, [customCharactersRevision]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.applyPedroOutfit(pedroOutfit);
  }, [pedroOutfit]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateVestidorPreview(
      vestidorTargetId,
      vestidorCharacterConfig,
      vestidorAction,
      vestidorAnimPlaying
    );
  }, [vestidorTargetId, vestidorCharacterConfig, vestidorAction, vestidorAnimPlaying]);

  useEffect(() => {
    if (!sceneApiRef.current || activeSection !== 'vestidor') return;
    sceneApiRef.current.applyVestidorCamera(vestidorCameraView, vestidorCameraNonce === 0);
  }, [activeSection, vestidorCameraView, vestidorCameraNonce]);

  useEffect(() => {
    if (!sceneApiRef.current || activeSection !== 'objetos') return;
    sceneApiRef.current.frameProp(activeProp, false);
  }, [activeSection, activeProp, propRequestNonce]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.setPose(activePose);
  }, [activePose]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateFacialInputs(activeExpression, manualOverrides);
  }, [activeExpression, manualOverrides]);

  useEffect(() => {
    if (!sceneApiRef.current || blinkNonce === 0) return;
    sceneApiRef.current.triggerManualBlink();
  }, [blinkNonce]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.notifyAudioChanged();
  }, [audioPlaying, audioSeekNonce]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateVisibility(partVisibility);
  }, [partVisibility]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateMonitor(monitorScreenMode, monitorCustomImageUrl);
  }, [monitorScreenMode, monitorCustomImageUrl]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateRouterLeds(routerLeds);
  }, [routerLeds]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateEditableColors(carColor, pickupColor, packetColor);
  }, [carColor, pickupColor, packetColor]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateTrafficMode(trafficMode);
  }, [trafficMode]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.updateSimPlaying(simPlaying);
  }, [simPlaying]);

  useEffect(() => {
    if (!sceneApiRef.current || simResetNonce === 0) return;
    sceneApiRef.current.resetActiveSim();
  }, [simResetNonce]);

  useEffect(() => {
    if (!sceneApiRef.current || !glbLoadRequest) return;
    sceneApiRef.current.loadGlb(glbLoadRequest);
  }, [glbLoadRequest]);

  useEffect(() => {
    if (!sceneApiRef.current || glbClearNonce === 0) return;
    sceneApiRef.current.clearGlb();
  }, [glbClearNonce]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.setDisplayMode(pedroDisplayMode);
  }, [pedroDisplayMode]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.setGlbYaw(glbYawQuarterTurns);
  }, [glbYawQuarterTurns]);

  useEffect(() => {
    if (!sceneApiRef.current) return;
    sceneApiRef.current.setGlbAnimation(activeGlbClipIndex, glbAnimPlaying);
  }, [activeGlbClipIndex, glbAnimPlaying]);

  const routerLedSummary = `pwr:${routerLeds.power.on ? routerLeds.power.color : 'off'}|net:${
    routerLeds.internet.on ? routerLeds.internet.color : 'off'
  }|wifi:${routerLeds.wifi.on ? routerLeds.wifi.color : 'off'}`;

  return (
    <div
      ref={viewportRootRef}
      className="relative w-full h-full bg-white overflow-hidden select-none"
      data-testid="pedro-viewport"
      data-section={activeSection}
      data-active-view={activeView}
      data-active-pose={activePose}
      data-pedro-mode={pedroDisplayMode}
      data-glb-loaded={glbLoadedName ? 'true' : 'false'}
      data-glb-name={glbLoadedName ?? ''}
      data-active-expression={activeExpression}
      data-active-viseme={manualOverrides.viseme}
      data-audio-playing={audioPlaying ? 'true' : 'false'}
      data-active-prop={activeProp}
      data-prop-category={PROP_CATALOG[activeProp].category}
      data-monitor-mode={monitorScreenMode}
      data-router-leds={routerLedSummary}
      data-traffic-mode={trafficMode}
      data-sim-playing={simPlaying ? 'true' : 'false'}
      data-scenario={activeScenario}
      data-house-view={houseView}
      data-house-roof={houseShowRoof ? 'true' : 'false'}
      data-house-doors={`${houseDoors.bedroom ? 'open' : 'closed'}:${
        houseDoors.patio ? 'open' : 'closed'
      }`}
      data-house-night={houseNight ? 'true' : 'false'}
      data-pedro-house-visible={pedroHouseVisible ? 'true' : 'false'}
      data-pedro-house-room={nearestHouseRoom(pedroHousePos)}
      data-train-view={trainView}
      data-pedro-train-visible={pedroTrainVisible ? 'true' : 'false'}
      data-pedro-train-spot={pedroTrainSpot}
      data-train-skeleton={trainGroups.esqueleto ? 'true' : 'false'}
      data-anima-character={activeAnimaCharacter}
      data-anima-action={activeAnimaAction}
      data-anima-outline={animaOutline ? 'true' : 'false'}
      data-edit-mode={sceneEditMode ? 'true' : 'false'}
      data-selected-element={selectedSceneElementId ?? ''}
      data-surface-pick={surfacePickMode ? 'true' : 'false'}
      data-placed-count={String(placedObjects.filter((o) => o.scenario === activeScenario).length)}
      data-placed-summary={placedObjects
        .filter((o) => o.scenario === activeScenario)
        .map(
          (o) =>
            `${o.label}:${o.propId}:${o.x.toFixed(2)},${o.y.toFixed(2)},${o.z.toFixed(2)}:${yawRadiansToDegrees(o.yaw)}`
        )
        .join('|')}
      data-undo-count={String(undoCount)}
      data-vestidor-target={vestidorTargetId}
      data-vestidor-outfit={
        vestidorTargetId === 'pedro'
          ? pedroOutfit?.professionPresetId ?? (pedroOutfit ? 'custom' : 'original')
          : vestidorCharacterConfig?.outfit?.professionPresetId ??
            (vestidorCharacterConfig?.outfit ? 'custom' : 'base')
      }
      data-animal-mode={animalCreatorMode}
      data-animal-species={animalDraft.species}
      data-animal-breed={animalDraft.breedId}
      data-animal-age={animalDraft.ageStage}
      data-animal-animation={animalAnimation}
      data-animal-behavior={animalDraft.behavior}
      data-bird-species={birdDraft.species}
      data-bird-age={birdDraft.ageStage}
      data-bird-animation={birdAnimation}
      data-bird-wingpose={birdDraft.wingPose}
      data-bird-perch={birdDraft.perchSurface}
      data-bird-behavior={birdDraft.behavior}
      data-herp-kind={herpState.activeKind}
      data-herp-species={
        herpState.activeKind === 'reptile'
          ? herpState.reptileDraft.species
          : herpState.amphibianDraft.species
      }
      data-herp-surface={
        herpState.activeKind === 'reptile'
          ? herpState.reptileDraft.surface
          : herpState.amphibianDraft.surface
      }
      data-herp-animation={
        herpState.activeKind === 'reptile'
          ? herpState.reptileAnimation
          : herpState.amphibianAnimation
      }
      data-herp-behavior={
        herpState.activeKind === 'reptile'
          ? herpState.reptileDraft.behavior
          : herpState.amphibianDraft.behavior
      }
      data-herp-joints={herpState.showJoints ? 'true' : 'false'}
      data-herp-speed={String(herpState.playbackRate)}
      data-aquatic-source={aquaticState.subjectSource}
      data-aquatic-species={
        aquaticState.subjectSource === 'cross'
          ? aquaticState.crossSpecies
          : aquaticState.draft.species
      }
      data-aquatic-env={aquaticState.sequence.environment}
      data-aquatic-animation={aquaticState.activeAnimation}
      data-aquatic-camera={aquaticState.cameraMode}
      data-aquatic-joints={aquaticState.showJoints ? 'true' : 'false'}
      data-aquatic-speed={String(aquaticState.playbackRate)}
      data-arthropod-species={arthropodState.draft.species}
      data-arthropod-surface={arthropodState.activeSurface}
      data-arthropod-prop={arthropodState.activeProp}
      data-arthropod-animation={arthropodState.activeAnimation}
      data-arthropod-macro={arthropodState.macroCamera.preset}
      data-arthropod-dof={arthropodState.macroCamera.depthOfField ? 'true' : 'false'}
      data-arthropod-joints={arthropodState.showJoints ? 'true' : 'false'}
      data-arthropod-speed={String(arthropodState.playbackRate)}
      data-creature-species={creatureState.draft.species}
      data-creature-template={creatureState.draft.template}
      data-creature-stage={creatureState.draft.stage}
      data-creature-animation={creatureState.draft.animation.animationId}
      data-creature-behavior={creatureState.draft.behavior.mode}
      data-creature-transform={creatureState.draft.transformation.preset}
      data-creature-zombified={creatureState.draft.zombification.enabled ? 'true' : 'false'}
      data-creature-attachments={String(creatureState.draft.attachments.length)}
      data-creature-demo={creatureState.activeDemoId ?? ''}
      data-anatomy-workspace={veterinaryState.workspaceTab}
      data-anatomy-mode={anatomyState.config.viewMode}
      data-anatomy-system={anatomyState.config.activeSystem}
      data-anatomy-organ={anatomyState.config.selectedOrganId ?? ''}
      data-anatomy-character={anatomyState.config.characterId}
      data-anatomy-compatible={anatomyState.character.compatible ? 'true' : 'false'}
      data-anatomy-demo={anatomyState.config.activeDemoId ?? ''}
      data-vet-species={veterinaryState.config.species}
      data-vet-mode={veterinaryState.config.viewMode}
      data-vet-organ={veterinaryState.config.selectedOrganId ?? ''}
      data-vet-sensory={veterinaryState.config.sensoryStructure}
      data-vet-demo={veterinaryState.config.activeDemoId ?? ''}
      data-comp-left={veterinaryState.comparativeConfig.leftSpecies}
      data-comp-right={veterinaryState.comparativeConfig.rightSpecies}
      data-comp-focus={veterinaryState.comparativeConfig.focus}
      data-comp-scale={veterinaryState.comparativeConfig.scaleMode}
      data-facial-lab-char={
        facialLabState?.actors[facialLabState.activeActorIndex]?.characterId ?? ''
      }
      data-facial-lab-multi={facialLabState?.multiActorMode ? 'true' : 'false'}
      data-facial-lab-expr={
        facialLabState?.actors[facialLabState.activeActorIndex]?.primaryExpression ?? ''
      }
      data-flight-species={flightConfig?.species ?? ''}
      data-flight-env={flightConfig?.environment ?? ''}
      data-flight-camera={flightCameraMode}
      data-flight-joints={flightShowJoints ? 'true' : 'false'}
      data-locomotion-char={locomotionConfig?.characterId ?? ''}
      data-locomotion-motion={locomotionConfig?.motionId ?? ''}
      data-locomotion-course={locomotionConfig?.courseId ?? ''}
      data-locomotion-compare={locomotionConfig?.compareMode ?? ''}
      data-locomotion-ik={locomotionConfig?.params.ikEnabled ? 'true' : 'false'}
      data-historical-scenario={isHistoricalScenarioId(activeScenario) ? activeScenario : ''}
      data-historical-archetype={selectedArchetypeId}
      data-historical-action={activeHistoricalAction}
      data-crowd-count={String(historicalStudioState?.crowd.enabled ? historicalStudioState.crowd.count : 0)}
      data-camera-mode={
        activeSection === 'casa' ||
        activeSection === 'historia' ||
        activeSection === 'personajes' ||
        activeSection === 'creador' ||
        activeSection === 'animales' ||
        activeSection === 'criaturas' ||
        activeSection === 'anatomia' ||
        activeSection === 'vuelo' ||
        activeSection === 'locomocion' ||
        activeSection === 'vestidor' ||
        activeSection === 'laboratorio' ||
        activeSection === 'video'
          ? 'perspective'
          : 'orthographic'
      }
      data-ready={isReady ? 'true' : 'false'}
    >
      <div
        ref={mountRef}
        className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
        data-testid="pedro-canvas-mount"
      />
      <div
        ref={anatomyLabelsRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        data-testid="anatomy-labels-overlay"
      />
      {webglError && (
        <div
          role="alert"
          className="absolute inset-0 flex items-center justify-center bg-white p-6 text-center"
        >
          <div className="max-w-sm space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              Visor 3D no disponible
            </h2>
            <p className="text-sm text-slate-600">{webglError}</p>
          </div>
        </div>
      )}
    </div>
  );
}

const PedroViewport = memo(PedroViewportInner);
export default PedroViewport;

