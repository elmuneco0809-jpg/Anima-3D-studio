import { Suspense, lazy, useRef, type ChangeEvent } from 'react';
import {
  Box,
  Captions,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Cuboid,
  Eye,
  EyeOff,
  Film,
  Focus,
  Footprints,
  HeartPulse,
  Home,
  Landmark,
  Layers,
  Maximize2,
  Mic,
  Microscope,
  MoreHorizontal,
  PawPrint,
  RotateCcw,
  Shirt,
  Skull,
  SlidersHorizontal,
  Smile,
  Upload,
  User,
  UserPlus,
  Users,
  Wind,
  X,
} from 'lucide-react';
import {
  CREATOR_CAMERA_VIEWS,
  findAnimaCharacter,
  resolveAnimaActionLabel,
  type AnimaActionId,
  type AnimaCharacterId,
  type BodyTemplateId,
  type BuiltInAnimaCharacterId,
  type CharacterConfig,
  type CreatorCameraViewId,
} from '../../assets/characters';
import {
  HOUSE_VIEWS,
  getHouseRoom,
  type HouseDoorId,
  type HouseDoorOpenStates,
  type HouseRoomId,
  type HouseViewId,
} from '../../assets/house';
import {
  PROP_CATALOG,
  type MonitorScreenMode,
  type PropCategoryId,
  type PropId,
  type RouterLedId,
  type RouterLedMap,
  type RouterLedState,
  type TrafficMode,
} from '../../assets/props';
import {
  CAMERA_PRESETS,
  CAMERA_VIEW_ORDER,
  PEDRO_PARTS,
  type CameraViewId,
  type PedroPartId,
} from '../character/pedroConfig';
import {
  FACIAL_EXPRESSION_PRESETS,
  type FacialExpressionId,
  type ManualFacialOverrides,
  type MouthVisemeId,
} from '../character/pedroFaceRig';
import type {
  LoadedGlbSummary,
  PedroDisplayMode,
  YawQuarterTurns,
} from '../character/pedroGlbAdapter';
import { PEDRO_POSES, type PedroPoseId } from '../character/pedroPose';
import {
  TRAIN_VIEWS,
  getPedroTrainSpot,
  type ScenarioId,
  type TrainGroupId,
  type TrainPedroSpotId,
  type TrainViewId,
} from '../../assets/train';
import type { AnimalCreatorDockProps } from './AnimalCreatorDock';
import type { AnimalCreatorMode, BirdCreatorDockProps } from './BirdCreatorDock';
import type { HerpCreatorDockProps } from './HerpCreatorDock';
import type { AquaticCreatorDockProps } from './AquaticCreatorDock';
import type { ArthropodCreatorDockProps } from './ArthropodCreatorDock';
import type { CreatureCreatorDockProps } from './CreatureCreatorDock';
import type { AnatomyLabController } from '../anatomy/useAnatomyLabController';
import type { VeterinaryLabController } from '../anatomy/useVeterinaryLabController';
import {
  VETERINARY_SPECIES_PROFILES,
  getComparativeSpeciesName,
} from '../../assets/veterinary';
import {
  CREATURE_STAGE_META,
  type CreatureConfig,
} from '../../assets/creatures';
import {
  HERP_CAMERA_VIEWS,
  findAmphibianSpecies,
  findReptileSpecies,
  type AmphibianConfig,
  type ReptileConfig,
} from '../../assets/herps';
import {
  AQUATIC_CAMERA_MODES,
  AQUATIC_CROSS_SPECIES_META,
  findAquaticSpecies,
  type AquaticConfig,
} from '../../assets/aquatic';
import {
  ARTHROPOD_CAMERA_PRESETS,
  computeArthropodRealDimensions,
  findArthropodSpecies,
  type ArthropodConfig,
} from '../../assets/arthropods';
import CollapsibleDockShell from './CollapsibleDockShell';
import type { FacialLabDockProps } from './FacialLabDock';
import type { FlightLabDockProps } from './FlightLabDock';
import { findMotionEntry } from '../locomotion';
import type { LocomotionLabController } from '../locomotion/useLocomotionLabController';
import { UNIVERSAL_EXPRESSION_CATALOG } from '../facial';
import GlbModelDrawer, { PedroSourceSwitcher } from './GlbModelDrawer';
import type { HouseCompanionsMap } from './HouseDock';
import type { ViewerSection } from './PedroViewport';
import type { TrainBirdPlacement } from './TrainDock';
import type { VideoStudioDockProps } from './VideoStudioDock';
import { getVideoStageMeta } from '../video/videoTimeline';
import type { WardrobeDockProps } from './WardrobeDock';
import type { CivilizationDockProps } from './CivilizationDock';
import {
  HISTORICAL_SCENARIO_META,
  isHistoricalScenarioId,
  type TradeRouteNetwork,
} from '../../assets/civilizations';

const AnimalCreatorDock = lazy(() => import('./AnimalCreatorDock'));
const BirdCreatorDock = lazy(() => import('./BirdCreatorDock'));
const HerpCreatorDock = lazy(() => import('./HerpCreatorDock'));
const AquaticCreatorDock = lazy(() => import('./AquaticCreatorDock'));
const ArthropodCreatorDock = lazy(() => import('./ArthropodCreatorDock'));
const CreatureCreatorDock = lazy(() => import('./CreatureCreatorDock'));
const AnatomyLabDock = lazy(() => import('./AnatomyLabDock'));
const VeterinaryLabDock = lazy(() => import('./VeterinaryLabDock'));
const CharacterCreatorDock = lazy(() => import('./CharacterCreatorDock'));
const CharactersDock = lazy(() => import('./CharactersDock'));
const FaceVoiceDock = lazy(() => import('./FaceVoiceDock'));
const FacialLabDock = lazy(() => import('./FacialLabDock'));
const FlightLabDock = lazy(() => import('./FlightLabDock'));
const LocomotionLabDock = lazy(() => import('./LocomotionLabDock'));
const HouseDock = lazy(() => import('./HouseDock'));
const PropsDock = lazy(() => import('./PropsDock'));
const SceneEditorDock = lazy(() => import('./SceneEditorDock'));
const TrainDock = lazy(() => import('./TrainDock'));
const VideoStudioDock = lazy(() => import('./VideoStudioDock'));
const WardrobeDock = lazy(() => import('./WardrobeDock'));
const CivilizationDock = lazy(() => import('./CivilizationDock'));
const TradeRouteMapModal = lazy(() => import('./TradeRouteMapModal'));
import {
  ANIMAL_CAMERA_VIEWS,
  findSpeciesDefinition,
  type AnimalConfig,
} from '../../assets/animals';
import {
  BIRD_CAMERA_VIEWS,
  BIRD_FLIGHT_STATE_LABELS,
  findBirdSpecies,
  type BirdConfig,
} from '../../assets/birds';
import type {
  EditablePropId,
  ScenePlacedObject,
  SceneSelectionId,
} from '../sceneEditor/sceneEditorState';

export interface ViewerControlsProps {
  hideLegacyHeader?: boolean;
  activeSection: ViewerSection;
  activeView: CameraViewId;
  activePose: PedroPoseId;
  isFreeOrbit: boolean;
  modelHeight: number;
  partsOpen: boolean;
  partVisibility: Record<PedroPartId, boolean>;
  // Cara y voz state
  activeExpression: FacialExpressionId;
  manualOverrides: ManualFacialOverrides;
  audioLabel: string | null;
  audioDuration: number;
  audioTime: number;
  audioPlaying: boolean;
  audioLoading: boolean;
  audioError: string | null;
  mouthIntensity: number;
  liveAudioLevel: number;
  // Objetos state
  activePropCategory: PropCategoryId;
  activeProp: PropId;
  monitorScreenMode: MonitorScreenMode;
  hasCustomMonitorTexture: boolean;
  routerLeds: RouterLedMap;
  carColor: string;
  pickupColor: string;
  packetColor: string;
  trafficMode: TrafficMode;
  simPlaying: boolean;
  // External GLB model state
  pedroDisplayMode: PedroDisplayMode;
  glbSummary: LoadedGlbSummary | null;
  glbLoading: boolean;
  glbError: string | null;
  glbDrawerOpen: boolean;
  glbYawQuarterTurns: YawQuarterTurns;
  activeGlbClipIndex: number | null;
  glbAnimPlaying: boolean;
  // Scenarios library state (Casa + El Último Tren)
  activeScenario: ScenarioId;
  houseView: HouseViewId;
  houseShowRoof: boolean;
  houseDoors: HouseDoorOpenStates;
  houseNight: boolean;
  pedroHouseVisible: boolean;
  pedroHouseRoom: HouseRoomId;
  houseCompanions: HouseCompanionsMap;
  houseCompanionsOpen: boolean;
  trainView: TrainViewId;
  pedroTrainVisible: boolean;
  pedroTrainSpot: TrainPedroSpotId;
  trainGroups: Record<TrainGroupId, boolean>;
  trainBirds: Record<string, TrainBirdPlacement>;
  trainGroupsDrawerOpen: boolean;
  // Scene Editor state
  sceneEditMode: boolean;
  sceneEditorPanelExpanded: boolean;
  placedObjects: ScenePlacedObject[];
  selectedSceneElementId: SceneSelectionId;
  surfacePickMode: boolean;
  undoCount: number;
  pedroActiveScenarioYaw: number;
  // ANIMA Characters showcase state
  activeAnimaCharacter: AnimaCharacterId;
  activeAnimaAction: AnimaActionId;
  animaOutline: boolean;
  animaAnimPlaying: boolean;
  // Character Creator state
  customCharacters: readonly CharacterConfig[];
  creatorDraft: CharacterConfig;
  creatorCameraView: CreatorCameraViewId;
  creatorAction: AnimaActionId;
  creatorAnimPlaying: boolean;
  creatorOutline: boolean;
  creatorCanUndo: boolean;
  creatorCanRedo: boolean;
  creatorHasUnsaved: boolean;
  creatorStatus: { type: 'success' | 'error'; text: string } | null;
  // Viewport comfort & Clean Screen state
  cleanScreen: boolean;
  dockExpanded: boolean;
  isCompactViewport: boolean;
  isLandscapeCompact: boolean;
  mobileToolsOpen: boolean;
  // Callbacks
  onToggleCleanScreen: () => void;
  onToggleDockExpanded: () => void;
  onToggleMobileToolsOpen: () => void;
  onCloseMobileTools: () => void;
  onSelectSection: (section: ViewerSection) => void;
  onSelectView: (viewId: CameraViewId) => void;
  onSelectPose: (poseId: PedroPoseId) => void;
  onTogglePartsOpen: () => void;
  onTogglePart: (partId: PedroPartId) => void;
  onShowAllParts: () => void;
  onUploadGlbFile: (file: File) => void;
  onChangePedroDisplayMode: (mode: PedroDisplayMode) => void;
  onToggleGlbDrawer: () => void;
  onRotateGlb90: () => void;
  onSelectGlbClip: (clipIndex: number | null) => void;
  onToggleGlbAnimPlaying: () => void;
  onStopGlbAnim: () => void;
  onRemoveGlb: () => void;
  onDismissGlbError: () => void;
  onSelectExpression: (expressionId: FacialExpressionId) => void;
  onUpdateManualOverrides: (patch: Partial<ManualFacialOverrides>) => void;
  onSelectViseme: (visemeId: MouthVisemeId) => void;
  onTriggerBlink: () => void;
  onResetFace: () => void;
  onUploadAudioFile: (file: File) => void;
  onLoadDemoAudio: () => void;
  onToggleAudioPlay: () => void;
  onRestartAudio: () => void;
  onSeekAudio: (timeSec: number) => void;
  onChangeMouthIntensity: (value: number) => void;
  onSelectPropCategory: (categoryId: PropCategoryId) => void;
  onSelectProp: (propId: PropId) => void;
  onRecenterProp: () => void;
  onChangeMonitorMode: (mode: MonitorScreenMode) => void;
  onUploadMonitorTexture: (url: string) => void;
  onResetMonitorTexture: () => void;
  onChangeRouterLed: (ledId: RouterLedId, patch: Partial<RouterLedState>) => void;
  onChangeCarColor: (hex: string) => void;
  onChangePickupColor: (hex: string) => void;
  onChangePacketColor: (hex: string) => void;
  onChangeTrafficMode: (mode: TrafficMode) => void;
  onToggleSimPlaying: () => void;
  onResetSim: () => void;
  // Scenario callbacks
  onSelectScenario: (scenario: ScenarioId) => void;
  onSelectHouseView: (viewId: HouseViewId) => void;
  onRecenterHouse: () => void;
  onToggleHouseRoof: () => void;
  onToggleHouseDoor: (doorId: HouseDoorId) => void;
  onToggleHouseNight: () => void;
  onPlacePedroInRoom: (roomId: HouseRoomId) => void;
  onTogglePedroHouseVisible: () => void;
  onRotatePedroInHouse: () => void;
  onToggleHouseCompanionsOpen: () => void;
  onToggleHouseCompanion: (id: AnimaCharacterId) => void;
  onMoveHouseCompanionToRoom: (id: AnimaCharacterId, room: HouseRoomId) => void;
  onSelectHouseBirdAnchor: (id: AnimaCharacterId, anchorId: string) => void;
  onChangeHouseCompanionAction: (id: AnimaCharacterId, action: AnimaActionId) => void;
  onSelectTrainView: (viewId: TrainViewId) => void;
  onRecenterTrain: () => void;
  onPlacePedroAtTrainSpot: (spotId: TrainPedroSpotId) => void;
  onTogglePedroTrainVisible: () => void;
  onRotatePedroInTrain: () => void;
  onToggleTrainGroupsDrawer: () => void;
  onToggleTrainGroup: (groupId: TrainGroupId) => void;
  onToggleTrainBird: (birdId: string) => void;
  onSelectTrainBirdAnchor: (birdId: string, anchorId: string) => void;
  onShowAllTrainGroups: () => void;
  // Scene Editor callbacks
  onToggleSceneEditMode: () => void;
  onToggleSceneEditorPanelExpanded: () => void;
  onSelectSceneElement: (id: SceneSelectionId) => void;
  onAddSceneObject: (propId: EditablePropId) => void;
  onRotateSelectedBy: (deltaDeg: number) => void;
  onSetSelectedYawDeg: (deg: number) => void;
  onSnapSelectedToFloor: () => void;
  onToggleSurfacePickMode: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: (id?: string) => void;
  onUndoSceneEdit: () => void;
  onFocusSelectedElement: () => void;
  onOverviewScenarioCamera: () => void;
  // ANIMA Characters callbacks
  onSelectAnimaCharacter: (id: AnimaCharacterId) => void;
  onSelectAnimaAction: (action: AnimaActionId) => void;
  onToggleAnimaOutline: () => void;
  onToggleAnimaAnimPlaying: () => void;
  onRecenterAnimaCharacter: () => void;
  // Character Creator callbacks
  onUpdateCreatorDraft: (updater: (prev: CharacterConfig) => CharacterConfig) => void;
  onNewCreatorFromScratch: (template?: BodyTemplateId) => void;
  onUseBuiltInTemplate: (
    builtInId: Extract<BuiltInAnimaCharacterId, 'elena-adult-f' | 'daniel' | 'leo' | 'rosa'>
  ) => void;
  onEditCustomCharacter: (id: string) => void;
  onDuplicateCreatorDraft: () => void;
  onDuplicateCustomCharacter: (id: string) => void;
  onDeleteCustomCharacter: (id: string) => void;
  onSaveCreatorCharacter: () => void;
  onCreatorUndo: () => void;
  onCreatorRedo: () => void;
  onCreatorReset: () => void;
  onExportCreatorJson: () => void;
  onImportCreatorJsonFile: (file: File) => void;
  onSelectCreatorCameraView: (view: CreatorCameraViewId) => void;
  onRecenterCreatorCamera: () => void;
  onSelectCreatorAction: (action: AnimaActionId) => void;
  onToggleCreatorAnimPlaying: () => void;
  onToggleCreatorOutline: () => void;
  onOpenCustomInCast: (id: string) => void;
  // Video Studio props
  videoDockProps: Omit<
    VideoStudioDockProps,
    'isCompact' | 'isLandscapeCompact' | 'expanded' | 'onToggleExpanded'
  >;
  // Vestidor (Phase 3 Wardrobe) props
  wardrobeDockProps: Omit<
    WardrobeDockProps,
    'dockExpanded' | 'isCompactViewport' | 'isLandscapeCompact' | 'onToggleDockExpanded'
  >;
  onRecenterVestidorCamera: () => void;
  // Animal Creator (Quadruped Mammals + Birds + Reptiles & Amphibians + Aquatic Life + Arthropods) props
  animalCreatorMode: AnimalCreatorMode;
  customAnimals: readonly AnimalConfig[];
  customBirds: readonly BirdConfig[];
  customReptiles: readonly ReptileConfig[];
  customAmphibians: readonly AmphibianConfig[];
  customAquatic: readonly AquaticConfig[];
  customArthropods: readonly ArthropodConfig[];
  animalDockProps: Omit<
    AnimalCreatorDockProps,
    'dockExpanded' | 'isCompactViewport' | 'isLandscapeCompact' | 'onToggleDockExpanded'
  >;
  birdDockProps: Omit<
    BirdCreatorDockProps,
    'dockExpanded' | 'isCompactViewport' | 'isLandscapeCompact' | 'onToggleDockExpanded'
  >;
  herpDockProps: Omit<
    HerpCreatorDockProps,
    'dockExpanded' | 'isCompactViewport' | 'isLandscapeCompact' | 'onToggleDockExpanded'
  >;
  aquaticDockProps: Omit<
    AquaticCreatorDockProps,
    'dockExpanded' | 'isCompactViewport' | 'isLandscapeCompact' | 'onToggleDockExpanded'
  >;
  arthropodDockProps: Omit<
    ArthropodCreatorDockProps,
    'dockExpanded' | 'isCompactViewport' | 'isLandscapeCompact' | 'onToggleDockExpanded'
  >;
  onEditCustomAnimal: (id: string) => void;
  onEditCustomBird: (id: string) => void;
  onEditCustomHerp: (id: string) => void;
  onEditCustomAquatic: (id: string) => void;
  onEditCustomArthropod: (id: string) => void;
  onRecenterAnimalCamera: () => void;
  // Facial Animation Lab 1.0 props
  facialLabDockProps: Omit<
    FacialLabDockProps,
    'dockExpanded' | 'isCompactViewport' | 'isLandscapeCompact' | 'onToggleDockExpanded'
  >;
  onRecenterFacialLabCamera: () => void;
  // Avian Flight Engine 1.0 (Laboratorio de vuelo) props
  flightLabDockProps: FlightLabDockProps;
  onRecenterFlightCamera: () => void;
  // Human Locomotion Engine 2.0 (Laboratorio de locomoción) props
  locomotionController: LocomotionLabController;
  // Creature Engine 1.0 (Creador de criaturas) props
  customCreatures: readonly CreatureConfig[];
  creatureDockProps: Omit<
    CreatureCreatorDockProps,
    'dockExpanded' | 'isCompactViewport' | 'isLandscapeCompact' | 'onToggleDockExpanded'
  >;
  onEditCustomCreature: (id: string) => void;
  onRecenterCreatureCamera: () => void;
  // Human & Veterinary Anatomy Laboratories (Actualizaciones 12.1 & 12.2) props
  anatomyController: AnatomyLabController;
  veterinaryController: VeterinaryLabController;
  onRecenterAnatomyCamera: () => void;
  // Historical Civilization Expansion Vol. 01 (Historia) props
  civilizationDockProps: Omit<
    CivilizationDockProps,
    'dockExpanded' | 'isCompactViewport' | 'isLandscapeCompact' | 'onToggleDockExpanded'
  >;
  onRecenterHistoricalCamera: () => void;
  // Urban Narrative & Human Performance Expansion (Narrativa) props
  narrativeSummaryTitle?: string;
  onRecenterNarrativeCamera?: () => void;
  tradeRouteMapProps: {
    isOpen: boolean;
    network: TradeRouteNetwork;
    onChangeNetwork: (next: TradeRouteNetwork) => void;
    onResetDefault: () => void;
    onDownloadJson: () => void;
    onClose: () => void;
  };
}

export default function ViewerControls({
  hideLegacyHeader = false,
  activeSection,
  activeView,
  activePose,
  isFreeOrbit,
  modelHeight,
  partsOpen,
  partVisibility,
  activeExpression,
  manualOverrides,
  audioLabel,
  audioDuration,
  audioTime,
  audioPlaying,
  audioLoading,
  audioError,
  mouthIntensity,
  liveAudioLevel,
  activePropCategory,
  activeProp,
  monitorScreenMode,
  hasCustomMonitorTexture,
  routerLeds,
  carColor,
  pickupColor,
  packetColor,
  trafficMode,
  simPlaying,
  pedroDisplayMode,
  glbSummary,
  glbLoading,
  glbError,
  glbDrawerOpen,
  glbYawQuarterTurns,
  activeGlbClipIndex,
  glbAnimPlaying,
  activeScenario,
  houseView,
  houseShowRoof,
  houseDoors,
  houseNight,
  pedroHouseVisible,
  pedroHouseRoom,
  houseCompanions,
  houseCompanionsOpen,
  trainView,
  pedroTrainVisible,
  pedroTrainSpot,
  trainGroups,
  trainBirds,
  trainGroupsDrawerOpen,
  sceneEditMode,
  sceneEditorPanelExpanded,
  placedObjects,
  selectedSceneElementId,
  surfacePickMode,
  undoCount,
  pedroActiveScenarioYaw,
  activeAnimaCharacter,
  activeAnimaAction,
  animaOutline,
  animaAnimPlaying,
  customCharacters,
  creatorDraft,
  creatorCameraView,
  creatorAction,
  creatorAnimPlaying,
  creatorOutline,
  creatorCanUndo,
  creatorCanRedo,
  creatorHasUnsaved,
  creatorStatus,
  cleanScreen,
  dockExpanded,
  isCompactViewport,
  isLandscapeCompact,
  mobileToolsOpen,
  onToggleCleanScreen,
  onToggleDockExpanded,
  onToggleMobileToolsOpen,
  onCloseMobileTools,
  onSelectSection,
  onSelectView,
  onSelectPose,
  onTogglePartsOpen,
  onTogglePart,
  onShowAllParts,
  onUploadGlbFile,
  onChangePedroDisplayMode,
  onToggleGlbDrawer,
  onRotateGlb90,
  onSelectGlbClip,
  onToggleGlbAnimPlaying,
  onStopGlbAnim,
  onRemoveGlb,
  onDismissGlbError,
  onSelectExpression,
  onUpdateManualOverrides,
  onSelectViseme,
  onTriggerBlink,
  onResetFace,
  onUploadAudioFile,
  onLoadDemoAudio,
  onToggleAudioPlay,
  onRestartAudio,
  onSeekAudio,
  onChangeMouthIntensity,
  onSelectPropCategory,
  onSelectProp,
  onRecenterProp,
  onChangeMonitorMode,
  onUploadMonitorTexture,
  onResetMonitorTexture,
  onChangeRouterLed,
  onChangeCarColor,
  onChangePickupColor,
  onChangePacketColor,
  onChangeTrafficMode,
  onToggleSimPlaying,
  onResetSim,
  onSelectScenario,
  onSelectHouseView,
  onRecenterHouse,
  onToggleHouseRoof,
  onToggleHouseDoor,
  onToggleHouseNight,
  onPlacePedroInRoom,
  onTogglePedroHouseVisible,
  onRotatePedroInHouse,
  onToggleHouseCompanionsOpen,
  onToggleHouseCompanion,
  onMoveHouseCompanionToRoom,
  onSelectHouseBirdAnchor,
  onChangeHouseCompanionAction,
  onSelectTrainView,
  onRecenterTrain,
  onPlacePedroAtTrainSpot,
  onTogglePedroTrainVisible,
  onRotatePedroInTrain,
  onToggleTrainGroupsDrawer,
  onToggleTrainGroup,
  onToggleTrainBird,
  onSelectTrainBirdAnchor,
  onShowAllTrainGroups,
  onToggleSceneEditMode,
  onToggleSceneEditorPanelExpanded,
  onSelectSceneElement,
  onAddSceneObject,
  onRotateSelectedBy,
  onSetSelectedYawDeg,
  onSnapSelectedToFloor,
  onToggleSurfacePickMode,
  onDuplicateSelected,
  onDeleteSelected,
  onUndoSceneEdit,
  onFocusSelectedElement,
  onOverviewScenarioCamera,
  onSelectAnimaCharacter,
  onSelectAnimaAction,
  onToggleAnimaOutline,
  onToggleAnimaAnimPlaying,
  onRecenterAnimaCharacter,
  onUpdateCreatorDraft,
  onNewCreatorFromScratch,
  onUseBuiltInTemplate,
  onEditCustomCharacter,
  onDuplicateCreatorDraft,
  onDuplicateCustomCharacter,
  onDeleteCustomCharacter,
  onSaveCreatorCharacter,
  onCreatorUndo,
  onCreatorRedo,
  onCreatorReset,
  onExportCreatorJson,
  onImportCreatorJsonFile,
  onSelectCreatorCameraView,
  onRecenterCreatorCamera,
  onSelectCreatorAction,
  onToggleCreatorAnimPlaying,
  onToggleCreatorOutline,
  onOpenCustomInCast,
  videoDockProps,
  wardrobeDockProps,
  onRecenterVestidorCamera,
  animalCreatorMode,
  customAnimals,
  customBirds,
  customReptiles,
  customAmphibians,
  customAquatic,
  customArthropods,
  animalDockProps,
  birdDockProps,
  herpDockProps,
  aquaticDockProps,
  arthropodDockProps,
  onEditCustomAnimal,
  onEditCustomBird,
  onEditCustomHerp,
  onEditCustomAquatic,
  onEditCustomArthropod,
  onRecenterAnimalCamera,
  facialLabDockProps,
  onRecenterFacialLabCamera,
  flightLabDockProps,
  onRecenterFlightCamera,
  locomotionController,
  customCreatures,
  creatureDockProps,
  onEditCustomCreature,
  onRecenterCreatureCamera,
  anatomyController,
  veterinaryController,
  onRecenterAnatomyCamera,
  civilizationDockProps,
  onRecenterHistoricalCamera,
  narrativeSummaryTitle,
  onRecenterNarrativeCamera,
  tradeRouteMapProps,
}: ViewerControlsProps) {
  const glbInputRef = useRef<HTMLInputElement | null>(null);
  const hiddenCount = PEDRO_PARTS.filter((p) => !partVisibility[p.id]).length;
  const primaryViews: CameraViewId[] = ['frente', 'perfil', 'espalda'];
  const secondaryViews: CameraViewId[] = ['primer_plano', 'uniforme', 'cuerpo'];
  const activePoseLabel = activePose === 'tpose' ? 'Pose T' : 'Relajado';
  const activePropMeta = PROP_CATALOG[activeProp];
  const activeExprMeta = FACIAL_EXPRESSION_PRESETS[activeExpression];
  const activeHouseViewMeta = HOUSE_VIEWS.find((v) => v.id === houseView) ?? HOUSE_VIEWS[1];
  const pedroRoomMeta = getHouseRoom(pedroHouseRoom);
  const activeTrainViewMeta = TRAIN_VIEWS.find((v) => v.id === trainView) ?? TRAIN_VIEWS[0];
  const pedroTrainSpotMeta = getPedroTrainSpot(pedroTrainSpot);
  const activeAnimaMeta = findAnimaCharacter(activeAnimaCharacter);
  const activeCreatorViewMeta =
    CREATOR_CAMERA_VIEWS.find((v) => v.id === creatorCameraView) ?? CREATOR_CAMERA_VIEWS[0];
  const activeAnimalSpecies = findSpeciesDefinition(animalDockProps.draft.species);
  const activeHerpSpeciesName =
    herpDockProps.activeKind === 'reptile'
      ? findReptileSpecies(herpDockProps.reptileDraft.species).name
      : findAmphibianSpecies(herpDockProps.amphibianDraft.species).name;
  const activeHerpDisplayName =
    herpDockProps.activeKind === 'reptile'
      ? herpDockProps.reptileDraft.name || activeHerpSpeciesName
      : herpDockProps.amphibianDraft.name || activeHerpSpeciesName;
  const activeHerpViewMeta =
    HERP_CAMERA_VIEWS.find((v) => v.id === herpDockProps.cameraView) ?? HERP_CAMERA_VIEWS[0];
  const activeAquaticSpecies = findAquaticSpecies(aquaticDockProps.draft.species);
  const activeCrossSpeciesLabel =
    AQUATIC_CROSS_SPECIES_META.find((c) => c.id === aquaticDockProps.crossSpecies)?.name ??
    aquaticDockProps.crossSpecies;
  const activeAquaticSpeciesName =
    aquaticDockProps.subjectSource === 'cross'
      ? activeCrossSpeciesLabel
      : activeAquaticSpecies.name;
  const activeAquaticDisplayName =
    aquaticDockProps.subjectSource === 'cross'
      ? activeCrossSpeciesLabel
      : aquaticDockProps.draft.name || activeAquaticSpecies.name;
  const activeAquaticCameraMeta =
    AQUATIC_CAMERA_MODES.find((m) => m.id === aquaticDockProps.cameraMode) ??
    AQUATIC_CAMERA_MODES[0];
  const activeArthropodSpecies = findArthropodSpecies(arthropodDockProps.draft.species);
  const activeArthropodDims = computeArthropodRealDimensions(arthropodDockProps.draft);
  const activeArthropodDisplayName = arthropodDockProps.draft.name || activeArthropodSpecies.name;
  const activeArthropodCameraMeta =
    ARTHROPOD_CAMERA_PRESETS.find((p) => p.id === arthropodDockProps.macroCamera.preset) ??
    ARTHROPOD_CAMERA_PRESETS[0];
  const showMacroDofCue =
    activeSection === 'animales' &&
    animalCreatorMode === 'arthropods' &&
    arthropodDockProps.macroCamera.enabled &&
    arthropodDockProps.macroCamera.depthOfField &&
    arthropodDockProps.macroCamera.preset !== 'escala_real';
  const activeAnimalViewMeta =
    ANIMAL_CAMERA_VIEWS.find((v) => v.id === animalDockProps.activeCameraView) ??
    ANIMAL_CAMERA_VIEWS[1];
  const activeBirdSpecies = findBirdSpecies(birdDockProps.draft.species);
  const activeBirdViewMeta =
    BIRD_CAMERA_VIEWS.find((v) => v.id === birdDockProps.activeCameraView) ??
    BIRD_CAMERA_VIEWS[0];
  const isTrainScenario = activeSection === 'casa' && activeScenario === 'ultimo_tren';
  const isAquaticDarkWater =
    activeSection === 'animales' &&
    animalCreatorMode === 'aquatic' &&
    (aquaticDockProps.sequence.environment === 'oceano_abierto' ||
      aquaticDockProps.sequence.environment === 'fondo_marino' ||
      aquaticDockProps.sequence.environment === 'arrecife_coral');
  const activeCreatureStageMeta =
    CREATURE_STAGE_META.find((s) => s.id === creatureDockProps.draft.stage) ?? CREATURE_STAGE_META[0];
  const isCreatureDarkStage =
    activeSection === 'criaturas' && activeCreatureStageMeta.isDark;
  const isAnatomyDarkStage =
    activeSection === 'anatomia' &&
    ((veterinaryController.workspaceTab === 'humana' &&
      anatomyController.config.viewMode === 'rayos_x') ||
      (veterinaryController.workspaceTab === 'veterinaria' &&
        veterinaryController.config.viewMode === 'rayos_x') ||
      (veterinaryController.workspaceTab === 'comparada' &&
        veterinaryController.comparativeConfig.viewStyle === 'rayos_x'));
  const activeVideoShot =
    videoDockProps.project.shots[videoDockProps.selectedShotIndex] ??
    videoDockProps.project.shots[0];
  const activeVideoStage = activeVideoShot?.stage ?? videoDockProps.project.stage;
  const activeVideoStageMeta = getVideoStageMeta(activeVideoStage);
  const isVideoDarkStage =
    activeSection === 'video' &&
    (activeVideoStage === 'ultimo_tren' ||
      (activeVideoStage === 'criaturas' &&
        (activeVideoShot?.stageContext?.creatureStage ?? creatureDockProps.draft.stage) !==
          'estudio') ||
      (activeVideoStage === 'anatomia_humana' &&
        activeVideoShot?.stageContext?.anatomyDemoId === 'esqueleto_rayos_x') ||
      (activeVideoStage === 'anatomia_veterinaria' &&
        activeVideoShot?.stageContext?.vetDemoId === 'esqueleto_perro_rx'));
  const isDarkHeader =
    (activeSection === 'casa' && activeScenario === 'casa' && houseNight) ||
    isAquaticDarkWater ||
    isCreatureDarkStage ||
    isAnatomyDarkStage ||
    isVideoDarkStage;
  const hasGlb = glbSummary !== null;

  const handleGlbFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onUploadGlbFile(file);
    }
    event.target.value = '';
  };

  const openGlbPicker = () => {
    glbInputRef.current?.click();
  };

  const glbDrawerNode =
    glbDrawerOpen && glbSummary ? (
      <GlbModelDrawer
        summary={glbSummary}
        yawQuarterTurns={glbYawQuarterTurns}
        activeClipIndex={activeGlbClipIndex}
        animPlaying={glbAnimPlaying}
        loading={glbLoading}
        onRotate90={onRotateGlb90}
        onSelectClip={onSelectGlbClip}
        onToggleAnimPlaying={onToggleGlbAnimPlaying}
        onStopAnim={onStopGlbAnim}
        onReplaceGlb={openGlbPicker}
        onRemoveGlb={onRemoveGlb}
        onClose={onToggleGlbDrawer}
      />
    ) : null;

  const partsDrawerNode =
    partsOpen && !glbDrawerOpen ? (
      <section
        id="pedro-parts-drawer"
        aria-label="Piezas editables del modelo"
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className="pointer-events-auto mb-2 w-full max-w-[min(980px,96vw)] rounded-2xl bg-white/[0.97] border border-slate-200 shadow-md shadow-slate-900/5 p-2.5 max-h-[34dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-2 px-1 pb-2">
          <span className="text-xs font-semibold text-slate-700">
            Piezas editables ({PEDRO_PARTS.length})
          </span>
          <div className="flex items-center gap-2">
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={onShowAllParts}
                className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:text-orange-700 whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Mostrar todo
              </button>
            )}
            <button
              type="button"
              onClick={onTogglePartsOpen}
              aria-label="Cerrar piezas editables"
              className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PEDRO_PARTS.map((part) => {
            const visible = partVisibility[part.id];
            return (
              <button
                key={part.id}
                type="button"
                aria-pressed={visible}
                onClick={() => onTogglePart(part.id)}
                className={`inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  visible
                    ? 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                    : 'bg-white text-slate-400 border-slate-200/80 line-through hover:text-slate-600'
                }`}
              >
                {visible ? (
                  <Eye className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                )}
                <span>{part.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </section>
    ) : null;

  const handleRecenterActiveSection = () => {
    if (activeSection === 'casa') {
      if (activeScenario === 'ultimo_tren') {
        onRecenterTrain();
      } else {
        onRecenterHouse();
      }
    } else if (activeSection === 'personajes') {
      onRecenterAnimaCharacter();
    } else if (activeSection === 'creador') {
      onRecenterCreatorCamera();
    } else if (activeSection === 'animales') {
      onRecenterAnimalCamera();
    } else if (activeSection === 'criaturas') {
      onRecenterCreatureCamera();
    } else if (activeSection === 'anatomia') {
      if (veterinaryController.workspaceTab === 'humana') {
        onRecenterAnatomyCamera();
      } else {
        veterinaryController.recenterCamera();
      }
    } else if (activeSection === 'vuelo') {
      onRecenterFlightCamera();
    } else if (activeSection === 'locomocion') {
      locomotionController.recenterCamera();
    } else if (activeSection === 'vestidor') {
      onRecenterVestidorCamera();
    } else if (activeSection === 'laboratorio') {
      onRecenterFacialLabCamera();
    } else if (activeSection === 'historia') {
      onRecenterHistoricalCamera();
    } else if (activeSection === 'narrativa') {
      onRecenterNarrativeCamera?.();
    } else if (activeSection === 'objetos') {
      onRecenterProp();
    } else if (activeSection === 'cara_voz') {
      onSelectView('primer_plano');
    } else {
      onSelectView('frente');
    }
  };

  const canUseGlbInSection =
    activeSection !== 'objetos' &&
    activeSection !== 'personajes' &&
    activeSection !== 'creador' &&
    activeSection !== 'animales' &&
    activeSection !== 'criaturas' &&
    activeSection !== 'anatomia' &&
    activeSection !== 'vuelo' &&
    activeSection !== 'locomocion' &&
    activeSection !== 'vestidor' &&
    activeSection !== 'laboratorio' &&
    activeSection !== 'historia' &&
    activeSection !== 'narrativa' &&
    activeSection !== 'subtitulos' &&
    activeSection !== 'micro' &&
    activeSection !== 'video';
  const canUsePartsInSection =
    (activeSection === 'pedro' || activeSection === 'casa') && pedroDisplayMode !== 'glb';
  const hasToolsBadge = (canUseGlbInSection && hasGlb) || (canUsePartsInSection && hiddenCount > 0);

  const builtInVestidorLabels: Record<string, string> = {
    pedro: 'Pedro',
    daniel: 'Daniel',
    'elena-adult-f': 'Elena',
    leo: 'Leo',
    rosa: 'Rosa',
  };
  const vestidorTargetLabel =
    builtInVestidorLabels[wardrobeDockProps.targetId] ??
    customCharacters.find((c) => c.id === wardrobeDockProps.targetId)?.name ??
    'Personaje';

  const facialLabCharLabel =
    facialLabDockProps.characterOptions.find(
      (c) => c.id === facialLabDockProps.activeConfig.characterId
    )?.label ?? facialLabDockProps.activeConfig.characterId;

  const historicalScenarioMeta = isHistoricalScenarioId(activeScenario)
    ? HISTORICAL_SCENARIO_META[activeScenario]
    : HISTORICAL_SCENARIO_META.constantinopla;

  const mobileContextSubtitle =
    activeSection === 'pedro'
      ? hasGlb && pedroDisplayMode === 'glb'
        ? `${glbSummary.fileName} · ${glbSummary.calibratedHeightMeters.toFixed(2)} m`
        : hasGlb && pedroDisplayMode === 'compare'
          ? `Comparar · ${modelHeight.toFixed(2)} m`
          : `IntechNology · ${modelHeight.toFixed(2)} m · ${activePoseLabel}`
      : activeSection === 'personajes'
        ? `${activeAnimaMeta.name} · ${activeAnimaMeta.heightMeters.toFixed(2)} m · ${resolveAnimaActionLabel(activeAnimaAction, activeAnimaMeta)}`
        : activeSection === 'creador'
          ? `Creador · ${creatorDraft.name || 'Nuevo'} · ${creatorDraft.body.heightMeters.toFixed(2)} m`
          : activeSection === 'animales'
            ? animalCreatorMode === 'birds'
              ? `Aves · ${birdDockProps.draft.name || activeBirdSpecies.name} · ${activeBirdSpecies.name}`
              : animalCreatorMode === 'herps'
                ? `Reptiles y anfibios · ${activeHerpDisplayName} · ${activeHerpSpeciesName}`
                : animalCreatorMode === 'aquatic'
                  ? `Vida acuática · ${activeAquaticDisplayName} · ${activeAquaticCameraMeta.label}`
                  : animalCreatorMode === 'arthropods'
                    ? `Artrópodos · ${activeArthropodDisplayName} · ${activeArthropodDims.realLengthMm} mm`
                    : `Animales · ${animalDockProps.draft.name || activeAnimalSpecies.name} · ${activeAnimalSpecies.name}`
            : activeSection === 'criaturas'
              ? `Criaturas · ${creatureDockProps.draft.name} · ${activeCreatureStageMeta.shortLabel}`
              : activeSection === 'anatomia'
                ? veterinaryController.workspaceTab === 'comparada'
                  ? `Comparada · ${getComparativeSpeciesName(veterinaryController.comparativeConfig.leftSpecies)} vs ${getComparativeSpeciesName(veterinaryController.comparativeConfig.rightSpecies)}`
                  : veterinaryController.workspaceTab === 'veterinaria'
                    ? `Veterinaria · ${VETERINARY_SPECIES_PROFILES[veterinaryController.config.species].name}${
                        veterinaryController.selectedOrgan ? ` · ${veterinaryController.selectedOrgan.name}` : ''
                      }`
                    : `Anatomía · ${anatomyController.activeCharacter.label}${
                        anatomyController.selectedOrgan ? ` · ${anatomyController.selectedOrgan.name}` : ''
                      }`
              : activeSection === 'vuelo'
                ? `Vuelo · ${flightLabDockProps.config.name} · ${BIRD_FLIGHT_STATE_LABELS[flightLabDockProps.telemetry.state]}`
              : activeSection === 'locomocion'
                ? `Locomoción · ${findMotionEntry(locomotionController.config.motionId).shortLabel} · ${locomotionController.telemetry.speedMs.toFixed(2)} m/s`
              : activeSection === 'vestidor'
              ? `Vestidor · ${vestidorTargetLabel} · ${wardrobeDockProps.activeOutfit?.name || 'Original'}`
              : activeSection === 'laboratorio'
                ? `Lab facial · ${facialLabCharLabel} · ${facialLabDockProps.activeConfig.primaryExpression}`
                : activeSection === 'cara_voz'
                  ? `Cara y voz · ${activeExprMeta.label}`
                  : activeSection === 'historia'
                    ? `Historia · ${historicalScenarioMeta.shortLabel}`
                  : activeSection === 'narrativa'
                    ? `Narrativa · ${narrativeSummaryTitle || 'Producción 3D'}`
                  : activeSection === 'subtitulos'
                    ? 'ANIMA Subtitle Studio · Subtítulos dinámicos'
                  : activeSection === 'micro'
                    ? 'Micro Mundo Vol. 01 · Supervivencia 5 mm'
                  : activeSection === 'video'
                    ? `Video · ${activeVideoStageMeta.shortLabel} · ${videoDockProps.project.aspectRatio}`
                    : activeSection === 'casa' && activeScenario === 'ultimo_tren'
                      ? `El Último Tren · ${activeTrainViewMeta.label}`
                      : activeSection === 'casa'
                        ? `Casa · ${activeHouseViewMeta.label} · ${houseNight ? 'Noche' : 'Día'}`
                        : `${activePropMeta.label} · ${activePropMeta.dimensionLabel}`;

  const pedroSummaryTitle =
    hasGlb && pedroDisplayMode === 'glb'
      ? glbSummary.fileName
      : hasGlb && pedroDisplayMode === 'compare'
        ? 'Pedro · Comparar'
        : 'Pedro';

  const pedroSummaryMeta = `${CAMERA_PRESETS[activeView].shortLabel} · ${activePoseLabel} · ${modelHeight.toFixed(2)} m`;

  const pedroQuickActions =
    pedroDisplayMode !== 'glb' ? (
      <button
        type="button"
        onClick={() => onSelectPose(activePose === 'tpose' ? 'relajado' : 'tpose')}
        aria-label={`Cambiar pose a ${activePose === 'tpose' ? 'Relajado' : 'Pose T'}`}
        className="inline-flex items-center justify-center min-h-[40px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 active:bg-slate-100 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
      >
        {activePose === 'tpose' ? 'Relajado' : 'Pose T'}
      </button>
    ) : (
      <button
        type="button"
        onClick={() => onSelectView('frente')}
        aria-label="Vista frontal"
        className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
      >
        <Focus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Frente</span>
      </button>
    );

  return (
    <>
      <input
        ref={glbInputRef}
        type="file"
        accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
        onChange={handleGlbFileChange}
        className="sr-only"
        aria-label="Cargar archivo GLB de Pedro"
        data-testid="glb-file-input"
      />

      {showMacroDofCue && (
        <div
          aria-hidden="true"
          data-testid="arthropod-macro-dof-overlay"
          className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-300"
          style={{
            background:
              'radial-gradient(ellipse 64% 56% at 50% 42%, rgba(244,239,232,0) 62%, rgba(44,36,28,0.05) 86%, rgba(30,24,18,0.11) 100%)',
          }}
        />
      )}

      {hideLegacyHeader ? null : cleanScreen ? (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-[max(0.75rem,env(safe-area-inset-right))] z-20"
        >
          <button
            type="button"
            onClick={onToggleCleanScreen}
            aria-label="Mostrar controles"
            title="Mostrar controles (H)"
            data-testid="restore-hud-btn"
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-2xl border shadow-lg text-xs font-semibold transition-transform active:scale-95 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
              isDarkHeader
                ? 'bg-slate-900/95 text-white border-white/20 hover:bg-slate-900'
                : 'bg-white/[0.97] text-slate-900 border-slate-200/90 hover:bg-white'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
            <span>Controles</span>
          </button>
        </div>
      ) : isCompactViewport ? (
        <header
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center gap-1.5 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pt-[max(0.45rem,env(safe-area-inset-top))]"
        >
          <div
            role="group"
            aria-label="Secciones del visor"
            className="pointer-events-auto flex-1 min-w-0 inline-flex items-center gap-0.5 rounded-2xl bg-white/[0.97] border border-slate-200/90 shadow-sm p-1 overflow-x-auto no-scrollbar touch-manipulation"
          >
            <button
              type="button"
              aria-pressed={activeSection === 'pedro'}
              onClick={() => onSelectSection('pedro')}
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                activeSection === 'pedro'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Pedro</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'personajes'}
              onClick={() => onSelectSection('personajes')}
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                activeSection === 'personajes'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Elenco</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'creador'}
              onClick={() => onSelectSection('creador')}
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                activeSection === 'creador'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Creador</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'animales'}
              onClick={() => onSelectSection('animales')}
              data-testid="nav-animales-mobile"
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                activeSection === 'animales'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <PawPrint className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Animales</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'criaturas'}
              onClick={() => onSelectSection('criaturas')}
              data-testid="nav-criaturas-mobile"
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                activeSection === 'criaturas'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <Skull className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Criaturas</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'anatomia'}
              onClick={() => onSelectSection('anatomia')}
              data-testid="nav-anatomia-mobile"
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                activeSection === 'anatomia'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <HeartPulse className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Anatomía</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'vuelo'}
              onClick={() => onSelectSection('vuelo')}
              data-testid="nav-vuelo-mobile"
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                activeSection === 'vuelo'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <Wind className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Vuelo</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'locomocion'}
              onClick={() => onSelectSection('locomocion')}
              data-testid="nav-locomocion-mobile"
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                activeSection === 'locomocion'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <Footprints className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Locomoción</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'vestidor'}
              onClick={() => onSelectSection('vestidor')}
              data-testid="nav-vestidor-mobile"
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                activeSection === 'vestidor'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <Shirt className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Vestidor</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'cara_voz'}
              onClick={() => onSelectSection('cara_voz')}
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                activeSection === 'cara_voz'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <Mic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Voz</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'laboratorio'}
              onClick={() => onSelectSection('laboratorio')}
              data-testid="nav-laboratorio-mobile"
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                activeSection === 'laboratorio'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <Smile className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Lab facial</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'casa'}
              onClick={() => onSelectSection('casa')}
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                activeSection === 'casa'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Escenarios</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'historia'}
              onClick={() => onSelectSection('historia')}
              data-testid="nav-historia-mobile"
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 ${
                activeSection === 'historia'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <Landmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Historia</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'narrativa'}
              onClick={() => onSelectSection('narrativa')}
              data-testid="nav-narrativa-mobile"
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                activeSection === 'narrativa'
                  ? 'bg-indigo-700 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <Clapperboard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Narrativa</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'subtitulos'}
              onClick={() => onSelectSection('subtitulos')}
              data-testid="nav-subtitulos-mobile"
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                activeSection === 'subtitulos'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <Captions className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Subtítulos</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'micro'}
              onClick={() => onSelectSection('micro')}
              data-testid="nav-micro-mobile"
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 ${
                activeSection === 'micro'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <Microscope className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Micro Mundo</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'video'}
              onClick={() => onSelectSection('video')}
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                activeSection === 'video'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <Film className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Video</span>
            </button>
            <button
              type="button"
              aria-pressed={activeSection === 'objetos'}
              onClick={() => onSelectSection('objetos')}
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                activeSection === 'objetos'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-slate-700 active:bg-slate-100'
              }`}
            >
              <Box className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Objetos</span>
            </button>
          </div>

          <div className="pointer-events-auto relative flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleMobileToolsOpen}
              aria-label="Herramientas y opciones"
              aria-expanded={mobileToolsOpen}
              aria-controls="mobile-tools-popover"
              data-testid="mobile-tools-btn"
              className={`relative inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-2xl border shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                mobileToolsOpen
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white/[0.97] text-slate-800 border-slate-200/90 active:bg-slate-100'
              }`}
            >
              <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
              {hasToolsBadge && !mobileToolsOpen && (
                <span
                  aria-hidden="true"
                  className="absolute top-2 right-2 w-2 h-2 rounded-full bg-orange-600"
                />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleCleanScreen}
              aria-label="Pantalla limpia"
              title="Pantalla limpia"
              data-testid="clean-screen-btn"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-2xl border border-slate-200/90 bg-white/[0.97] text-slate-800 active:bg-slate-100 shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
            </button>

            {mobileToolsOpen && (
              <>
                <div
                  aria-hidden="true"
                  onClick={onCloseMobileTools}
                  className="fixed inset-0 z-20"
                />
                <div
                  id="mobile-tools-popover"
                  role="menu"
                  aria-label="Opciones de la vista actual"
                  className="absolute right-0 top-[50px] w-[min(264px,88vw)] rounded-2xl bg-white/[0.98] border border-slate-200/95 shadow-xl shadow-slate-900/15 p-2 space-y-1 z-30"
                >
                <div className="px-2 py-1.5 border-b border-slate-100">
                  <p className="text-xs font-bold text-slate-900 leading-tight">
                    Visor 3D de Pedro
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 leading-tight truncate">
                    {mobileContextSubtitle}
                  </p>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    handleRecenterActiveSection();
                    onCloseMobileTools();
                  }}
                  className="w-full flex items-center gap-2.5 min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-800 hover:bg-slate-100 active:bg-slate-200/70 transition-colors text-left"
                >
                  <Focus className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                  <span>Centrar cámara</span>
                </button>

                {canUseGlbInSection && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!hasGlb && glbLoading}
                    onClick={() => {
                      onCloseMobileTools();
                      if (hasGlb) {
                        onToggleGlbDrawer();
                      } else {
                        openGlbPicker();
                      }
                    }}
                    className="w-full flex items-center justify-between gap-2 min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-800 hover:bg-slate-100 active:bg-slate-200/70 transition-colors text-left disabled:opacity-50"
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      {hasGlb ? (
                        <Cuboid className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
                      ) : (
                        <Upload className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
                      )}
                      <span className="truncate">
                        {hasGlb
                          ? 'Ajustes modelo GLB'
                          : glbLoading
                            ? 'Cargando GLB...'
                            : 'Cargar modelo GLB'}
                      </span>
                    </span>
                    {hasGlb && (
                      <span className="text-[11px] font-medium text-orange-600 shrink-0">
                        Activo
                      </span>
                    )}
                  </button>
                )}

                {canUsePartsInSection && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onCloseMobileTools();
                      onTogglePartsOpen();
                    }}
                    className="w-full flex items-center justify-between gap-2 min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-800 hover:bg-slate-100 active:bg-slate-200/70 transition-colors text-left"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Layers className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                      <span>Piezas de Pedro</span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-slate-500">
                      {PEDRO_PARTS.length - hiddenCount}/{PEDRO_PARTS.length}
                    </span>
                  </button>
                )}

                {!(activeSection === 'casa' && sceneEditMode) && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onCloseMobileTools();
                      onToggleDockExpanded();
                    }}
                    className="w-full flex items-center gap-2.5 min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-800 hover:bg-slate-100 active:bg-slate-200/70 transition-colors text-left border-t border-slate-100 mt-1 pt-2"
                  >
                    {dockExpanded ? (
                      <ChevronDown className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronUp className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
                    )}
                    <span>{dockExpanded ? 'Plegar panel inferior' : 'Desplegar panel inferior'}</span>
                  </button>
                )}
                </div>
              </>
            )}
          </div>
        </header>
      ) : (
        <header
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className={`pointer-events-none fixed inset-x-0 top-0 z-20 flex justify-between gap-2 ${
            activeSection === 'subtitulos' || activeSection === 'micro'
              ? 'flex-nowrap items-center bg-slate-950/95 border-b border-white/10 px-3 py-1.5'
              : 'flex-wrap items-start px-3 pt-3 sm:px-6 sm:pt-4'
          }`}
        >
          <div
            className={`pointer-events-auto min-w-0 shrink-0 ${
              activeSection === 'subtitulos' || activeSection === 'micro'
                ? 'rounded-xl bg-white/[0.96] border border-slate-200/85 px-2.5 py-1 shadow-xs'
                : isTrainScenario || activeSection === 'video' || activeSection === 'narrativa'
                  ? 'max-w-[270px] xl:max-w-[300px] rounded-xl bg-white/[0.96] border border-slate-200/85 px-2.5 py-1.5 shadow-xs'
                  : 'max-w-[270px] xl:max-w-[300px]'
            }`}
          >
            <h1
              className={`text-base sm:text-lg font-bold tracking-tight leading-tight whitespace-nowrap ${
                isDarkHeader && activeSection !== 'video'
                  ? 'text-white drop-shadow-[0_1px_2px_rgba(7,24,42,0.6)]'
                  : 'text-slate-900'
              }`}
            >
              Visor 3D de Pedro
            </h1>
            {activeSection === 'pedro' ? (
              <p className="mt-0.5 text-xs text-slate-500 flex items-center gap-1.5 whitespace-nowrap">
                {hasGlb && pedroDisplayMode === 'glb' ? (
                  <>
                    <span className="font-semibold text-slate-700 truncate max-w-[130px] sm:max-w-[200px]">
                      {glbSummary.fileName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {glbSummary.calibratedHeightMeters.toFixed(2)} m
                    </span>
                    <span className="hidden sm:inline" aria-hidden="true">
                      ·
                    </span>
                    <span className="hidden sm:inline">GLB calibrado</span>
                  </>
                ) : hasGlb && pedroDisplayMode === 'compare' ? (
                  <>
                    <span className="font-semibold text-slate-700">Comparar</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{modelHeight.toFixed(2)} m</span>
                    <span className="hidden sm:inline" aria-hidden="true">
                      ·
                    </span>
                    <span className="hidden sm:inline">Base vs GLB</span>
                  </>
                ) : (
                  <>
                    <span>IntechNology</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{modelHeight.toFixed(2)} m</span>
                    <span aria-hidden="true">·</span>
                    <span>{activePoseLabel}</span>
                    <span className="hidden sm:inline" aria-hidden="true">
                      ·
                    </span>
                    <span className="hidden sm:inline">Ortográfica</span>
                  </>
                )}
              </p>
            ) : activeSection === 'personajes' ? (
              <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-semibold text-slate-900">{activeAnimaMeta.name}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{activeAnimaMeta.heightMeters.toFixed(2)} m</span>
                <span aria-hidden="true">·</span>
                <span>{resolveAnimaActionLabel(activeAnimaAction, activeAnimaMeta)}</span>
                <span className="hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline">{activeAnimaMeta.role}</span>
              </p>
            ) : activeSection === 'creador' ? (
              <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-semibold text-slate-900">Creador de personajes</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-orange-700">
                  {creatorDraft.name || 'Nuevo personaje'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {creatorDraft.body.heightMeters.toFixed(2)} m
                </span>
                <span className="hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline">{activeCreatorViewMeta.label}</span>
              </p>
            ) : activeSection === 'animales' ? (
              animalCreatorMode === 'birds' ? (
                <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap overflow-hidden">
                  <span className="font-semibold text-orange-700 truncate">
                    {birdDockProps.draft.name || activeBirdSpecies.name}
                  </span>
                  <span aria-hidden="true" className="shrink-0">·</span>
                  <span className="shrink-0">{activeBirdSpecies.name}</span>
                  <span className="hidden sm:inline shrink-0" aria-hidden="true">
                    ·
                  </span>
                  <span className="hidden sm:inline shrink-0">{activeBirdViewMeta.label}</span>
                </p>
              ) : animalCreatorMode === 'herps' ? (
                <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap overflow-hidden">
                  <span className="font-semibold text-emerald-700 truncate">
                    {activeHerpDisplayName}
                  </span>
                  <span aria-hidden="true" className="shrink-0">·</span>
                  <span className="shrink-0">{activeHerpSpeciesName}</span>
                  <span className="hidden sm:inline shrink-0" aria-hidden="true">
                    ·
                  </span>
                  <span className="hidden sm:inline shrink-0">{activeHerpViewMeta.label}</span>
                </p>
              ) : animalCreatorMode === 'aquatic' ? (
                <p
                  className={`mt-0.5 text-xs flex items-center gap-1.5 whitespace-nowrap overflow-hidden ${
                    isDarkHeader
                      ? 'text-sky-100/95 drop-shadow-[0_1px_2px_rgba(7,24,42,0.55)]'
                      : 'text-slate-700'
                  }`}
                >
                  <span
                    className={`font-semibold truncate ${
                      isDarkHeader ? 'text-white' : 'text-sky-700'
                    }`}
                  >
                    {activeAquaticDisplayName}
                  </span>
                  <span aria-hidden="true" className="shrink-0">·</span>
                  <span className="shrink-0">{activeAquaticSpeciesName}</span>
                  <span className="hidden sm:inline shrink-0" aria-hidden="true">
                    ·
                  </span>
                  <span className="hidden sm:inline shrink-0">{activeAquaticCameraMeta.label}</span>
                </p>
              ) : animalCreatorMode === 'arthropods' ? (
                <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap overflow-hidden">
                  <span className="font-semibold text-amber-800 truncate">
                    {activeArthropodDisplayName}
                  </span>
                  <span aria-hidden="true" className="shrink-0">·</span>
                  <span className="shrink-0">{activeArthropodSpecies.name}</span>
                  <span aria-hidden="true" className="shrink-0">·</span>
                  <span className="shrink-0">{activeArthropodDims.realLengthMm} mm</span>
                  <span className="hidden sm:inline shrink-0" aria-hidden="true">
                    ·
                  </span>
                  <span className="hidden sm:inline shrink-0">{activeArthropodCameraMeta.label}</span>
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap overflow-hidden">
                  <span className="font-semibold text-orange-700 truncate">
                    {animalDockProps.draft.name || activeAnimalSpecies.name}
                  </span>
                  <span aria-hidden="true" className="shrink-0">·</span>
                  <span className="shrink-0">{activeAnimalSpecies.name}</span>
                  <span className="hidden sm:inline shrink-0" aria-hidden="true">
                    ·
                  </span>
                  <span className="hidden sm:inline shrink-0">{activeAnimalViewMeta.label}</span>
                </p>
              )
            ) : activeSection === 'criaturas' ? (
              <p
                className={`mt-0.5 text-xs flex items-center gap-1.5 whitespace-nowrap overflow-hidden ${
                  isDarkHeader
                    ? 'text-slate-200 drop-shadow-[0_1px_2px_rgba(7,24,42,0.6)]'
                    : 'text-slate-700'
                }`}
              >
                <span className={`font-semibold shrink-0 ${isDarkHeader ? 'text-white' : 'text-slate-900'}`}>
                  Criaturas
                </span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className={`font-semibold truncate ${isDarkHeader ? 'text-amber-300' : 'text-orange-700'}`}>
                  {creatureDockProps.draft.name}
                </span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="shrink-0">{activeCreatureStageMeta.shortLabel}</span>
              </p>
            ) : activeSection === 'anatomia' ? (
              <p
                className={`mt-0.5 text-xs flex items-center gap-1.5 whitespace-nowrap overflow-hidden ${
                  isDarkHeader
                    ? 'text-slate-200 drop-shadow-[0_1px_2px_rgba(7,24,42,0.6)]'
                    : 'text-slate-700'
                }`}
              >
                <span className={`font-semibold shrink-0 ${isDarkHeader ? 'text-white' : 'text-slate-900'}`}>
                  {veterinaryController.workspaceTab === 'comparada'
                    ? 'Anatomía comparada'
                    : veterinaryController.workspaceTab === 'veterinaria'
                      ? 'Anatomía veterinaria'
                      : 'Laboratorio anatómico'}
                </span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className={`font-semibold truncate ${isDarkHeader ? 'text-teal-300' : 'text-teal-700'}`}>
                  {veterinaryController.workspaceTab === 'comparada'
                    ? `${getComparativeSpeciesName(veterinaryController.comparativeConfig.leftSpecies)} vs ${getComparativeSpeciesName(veterinaryController.comparativeConfig.rightSpecies)}`
                    : veterinaryController.workspaceTab === 'veterinaria'
                      ? VETERINARY_SPECIES_PROFILES[veterinaryController.config.species].name
                      : anatomyController.activeCharacter.label}
                </span>
                {veterinaryController.workspaceTab === 'humana' && anatomyController.selectedOrgan && (
                  <>
                    <span aria-hidden="true" className="shrink-0">·</span>
                    <span className="truncate">{anatomyController.selectedOrgan.name}</span>
                  </>
                )}
                {veterinaryController.workspaceTab === 'veterinaria' && veterinaryController.selectedOrgan && (
                  <>
                    <span aria-hidden="true" className="shrink-0">·</span>
                    <span className="truncate">{veterinaryController.selectedOrgan.name}</span>
                  </>
                )}
                {veterinaryController.workspaceTab === 'comparada' && (
                  <>
                    <span aria-hidden="true" className="shrink-0">·</span>
                    <span className="truncate">
                      {veterinaryController.comparativeConfig.scaleMode === 'real_relativa'
                        ? 'Escala real relativa'
                        : 'Escala normalizada'}
                    </span>
                  </>
                )}
              </p>
            ) : activeSection === 'vuelo' ? (
              <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap overflow-hidden">
                <span className="font-semibold text-slate-900 shrink-0">Lab de vuelo</span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="font-semibold text-orange-700 truncate">
                  {flightLabDockProps.config.name}
                </span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="shrink-0">
                  {BIRD_FLIGHT_STATE_LABELS[flightLabDockProps.telemetry.state]}
                </span>
              </p>
            ) : activeSection === 'locomocion' ? (
              <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-semibold text-slate-900 shrink-0">Motor Locomoción 2.0</span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="font-semibold text-orange-700 shrink-0">
                  {findMotionEntry(locomotionController.config.motionId).label}
                </span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="shrink-0 font-mono-tabular">
                  {locomotionController.telemetry.speedMs.toFixed(2)} m/s
                </span>
              </p>
            ) : activeSection === 'vestidor' ? (
              <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-semibold text-slate-900">Vestidor</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-orange-700">{vestidorTargetLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{wardrobeDockProps.activeOutfit?.name || 'Original'}</span>
              </p>
            ) : activeSection === 'laboratorio' ? (
              <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-semibold text-slate-900">Laboratorio facial</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-orange-700">{facialLabCharLabel}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {facialLabDockProps.multiActorMode
                    ? '2 personajes'
                    : (UNIVERSAL_EXPRESSION_CATALOG[facialLabDockProps.activeConfig.primaryExpression]?.label ??
                        facialLabDockProps.activeConfig.primaryExpression)}
                </span>
              </p>
            ) : activeSection === 'cara_voz' ? (
              <p className="mt-0.5 text-xs text-slate-500 flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-semibold text-slate-700">Cara y voz</span>
                <span aria-hidden="true">·</span>
                <span>{activeExprMeta.label}</span>
                <span className="hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline">
                  {CAMERA_PRESETS[activeView].label}
                </span>
              </p>
            ) : activeSection === 'casa' && activeScenario === 'ultimo_tren' ? (
              <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-semibold text-slate-900">El Último Tren</span>
                <span aria-hidden="true">·</span>
                <span>{activeTrainViewMeta.label}</span>
                <span className="hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline">
                  {pedroTrainVisible
                    ? `Pedro ${pedroTrainSpotMeta.label.toLowerCase()}`
                    : 'Pedro oculto'}
                </span>
              </p>
            ) : activeSection === 'casa' ? (
              <p
                className={`mt-0.5 text-xs flex items-center gap-1.5 whitespace-nowrap ${
                  isDarkHeader ? 'text-slate-200' : 'text-slate-700'
                }`}
              >
                <span className={`font-semibold ${isDarkHeader ? 'text-white' : 'text-slate-900'}`}>
                  {activeHouseViewMeta.label}
                </span>
                <span aria-hidden="true">·</span>
                <span>{pedroHouseVisible ? `Pedro en ${pedroRoomMeta.label}` : 'Pedro oculto'}</span>
                <span className="hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline">{houseNight ? 'Noche' : 'Día'}</span>
              </p>
            ) : activeSection === 'historia' ? (
              <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-semibold text-amber-800">{historicalScenarioMeta.label}</span>
                <span aria-hidden="true">·</span>
                <span>{historicalScenarioMeta.civilization}</span>
                {activeScenario !== 'bano_moderno' && civilizationDockProps.studioState.crowd.enabled && (
                  <>
                    <span className="hidden sm:inline" aria-hidden="true">·</span>
                    <span className="hidden sm:inline font-mono-tabular">
                      Multitud {civilizationDockProps.studioState.crowd.count}
                    </span>
                  </>
                )}
              </p>
            ) : activeSection === 'narrativa' ? (
              <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap overflow-hidden">
                <span className="font-semibold text-indigo-800 shrink-0">Narrativa Urbana</span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="truncate">{narrativeSummaryTitle || 'Producción cinematográfica 3D'}</span>
              </p>
            ) : activeSection === 'subtitulos' ? (
              <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap overflow-hidden">
                <span className="font-semibold text-sky-700 shrink-0">ANIMA Subtitle Studio</span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="truncate">Subtítulos dinámicos</span>
              </p>
            ) : activeSection === 'micro' ? (
              <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap overflow-hidden">
                <span className="font-semibold text-amber-700 shrink-0">Micro Mundo Vol. 01</span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="truncate">Supervivencia y escala 5 mm</span>
              </p>
            ) : activeSection === 'video' ? (
              <p className="mt-0.5 text-xs text-slate-700 flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-semibold text-slate-900">Estudio de Video</span>
                <span aria-hidden="true">·</span>
                <span>{activeVideoStageMeta.shortLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{videoDockProps.project.aspectRatio}</span>
                <span aria-hidden="true">·</span>
                <span>{videoDockProps.project.shots.length} tomas</span>
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-slate-500 flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-semibold text-slate-700">{activePropMeta.label}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{activePropMeta.dimensionLabel}</span>
              </p>
            )}
          </div>

          <div
            className={`pointer-events-auto flex items-center gap-1 sm:gap-2 min-w-0 ${
              activeSection === 'subtitulos' || activeSection === 'micro'
                ? 'flex-nowrap flex-1 justify-end'
                : 'flex-wrap shrink-0 max-w-full'
            }`}
          >
            <div
              role="group"
              aria-label="Secciones del visor"
              className={`inline-flex items-center gap-0.5 rounded-xl bg-slate-100/95 border border-slate-200/80 p-0.5 overflow-x-auto no-scrollbar ${
                activeSection === 'subtitulos' || activeSection === 'micro' ? 'min-w-0 max-w-full' : 'max-w-full'
              }`}
            >
              <button
                type="button"
                aria-pressed={activeSection === 'pedro'}
                onClick={() => onSelectSection('pedro')}
                className={`inline-flex items-center gap-1 sm:gap-1.5 min-h-[36px] px-1.5 sm:px-2 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  activeSection === 'pedro'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Pedro</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'personajes'}
                onClick={() => onSelectSection('personajes')}
                className={`inline-flex items-center gap-1 sm:gap-1.5 min-h-[36px] px-1.5 sm:px-2 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  activeSection === 'personajes'
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="2xl:hidden">Elenco</span>
                <span className="hidden 2xl:inline">Personajes</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'creador'}
                onClick={() => onSelectSection('creador')}
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  activeSection === 'creador'
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Creador</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'animales'}
                onClick={() => onSelectSection('animales')}
                data-testid="nav-animales-desktop"
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  activeSection === 'animales'
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <PawPrint className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Animales</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'criaturas'}
                onClick={() => onSelectSection('criaturas')}
                data-testid="nav-criaturas-desktop"
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  activeSection === 'criaturas'
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Skull className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Criaturas</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'anatomia'}
                onClick={() => onSelectSection('anatomia')}
                data-testid="nav-anatomia-desktop"
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                  activeSection === 'anatomia'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <HeartPulse className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Anatomía</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'vuelo'}
                onClick={() => onSelectSection('vuelo')}
                data-testid="nav-vuelo-desktop"
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  activeSection === 'vuelo'
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Wind className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Vuelo</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'locomocion'}
                onClick={() => onSelectSection('locomocion')}
                data-testid="nav-locomocion-desktop"
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  activeSection === 'locomocion'
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Footprints className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Locomoción</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'vestidor'}
                onClick={() => onSelectSection('vestidor')}
                data-testid="nav-vestidor-desktop"
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  activeSection === 'vestidor'
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Shirt className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Vestidor</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'cara_voz'}
                onClick={() => onSelectSection('cara_voz')}
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  activeSection === 'cara_voz'
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Mic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="2xl:hidden">Voz</span>
                <span className="hidden 2xl:inline">Cara y voz</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'laboratorio'}
                onClick={() => onSelectSection('laboratorio')}
                data-testid="nav-laboratorio-desktop"
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  activeSection === 'laboratorio'
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Smile className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Lab facial</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'casa'}
                onClick={() => onSelectSection('casa')}
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  activeSection === 'casa'
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Escenarios</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'historia'}
                onClick={() => onSelectSection('historia')}
                data-testid="nav-historia-desktop"
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 ${
                  activeSection === 'historia'
                    ? 'bg-amber-700 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Landmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Historia</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'narrativa'}
                onClick={() => onSelectSection('narrativa')}
                data-testid="nav-narrativa-desktop"
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  activeSection === 'narrativa'
                    ? 'bg-indigo-700 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Clapperboard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Narrativa</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'subtitulos'}
                onClick={() => onSelectSection('subtitulos')}
                data-testid="nav-subtitulos-desktop"
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                  activeSection === 'subtitulos'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Captions className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Subtítulos</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'micro'}
                onClick={() => onSelectSection('micro')}
                data-testid="nav-micro-desktop"
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 ${
                  activeSection === 'micro'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Microscope className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Micro Mundo</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'video'}
                onClick={() => onSelectSection('video')}
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  activeSection === 'video'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Film className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Video</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'objetos'}
                onClick={() => onSelectSection('objetos')}
                className={`inline-flex items-center gap-1 min-h-[36px] px-1.5 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  activeSection === 'objetos'
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Box className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Objetos</span>
              </button>
            </div>

            {canUseGlbInSection && (
              hasGlb ? (
                <button
                  type="button"
                  onClick={onToggleGlbDrawer}
                  aria-label="Ajustes del modelo GLB"
                  aria-expanded={glbDrawerOpen}
                  aria-controls="pedro-glb-drawer"
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 bg-white text-slate-800 border-orange-300 hover:bg-orange-50"
                >
                  <Cuboid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Modelo GLB</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openGlbPicker}
                  disabled={glbLoading}
                  aria-label="Cargar archivo GLB de Pedro"
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 hover:border-slate-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                >
                  <Upload className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
                  <span>{glbLoading ? 'Cargando GLB...' : 'Cargar GLB'}</span>
                </button>
              )
            )}

            {canUsePartsInSection && (
              <button
                type="button"
                onClick={onTogglePartsOpen}
                aria-label="Piezas editables"
                aria-expanded={partsOpen}
                aria-controls="pedro-parts-drawer"
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  partsOpen || hiddenCount > 0
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Piezas</span>
                {hiddenCount > 0 && (
                  <span className="font-mono-tabular text-[11px] opacity-80">
                    ({PEDRO_PARTS.length - hiddenCount}/{PEDRO_PARTS.length})
                  </span>
                )}
              </button>
            )}

            {activeSection !== 'pedro' && activeSection !== 'subtitulos' && activeSection !== 'micro' && (
              <button
                type="button"
                onClick={handleRecenterActiveSection}
                aria-label="Centrar cámara"
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
              >
                <Focus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Centrar</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleCleanScreen}
              aria-label="Pantalla limpia"
              title="Pantalla limpia (H)"
              data-testid="clean-screen-btn"
              className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {activeSection !== 'subtitulos' && activeSection !== 'micro' && (
                <span className="hidden lg:inline">Pantalla limpia</span>
              )}
            </button>
          </div>
        </header>
      )}

      {!cleanScreen && glbError && (
        <div
          role="alert"
          className="fixed left-1/2 -translate-x-1/2 top-16 z-20 flex items-center gap-2 max-w-[min(480px,92vw)] rounded-xl border border-red-200 bg-white px-3.5 py-2.5 text-xs font-medium text-red-700 shadow-md"
        >
          <span className="flex-1">{glbError}</span>
          <button
            type="button"
            onClick={onDismissGlbError}
            aria-label="Cerrar aviso"
            className="p-1 rounded-lg text-red-500 hover:bg-red-50 shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <Suspense fallback={null}>
      {activeSection === 'casa' && sceneEditMode ? (
        <SceneEditorDock
          scenario={activeScenario}
          houseView={houseView}
          trainView={trainView}
          pedroVisible={activeScenario === 'ultimo_tren' ? pedroTrainVisible : pedroHouseVisible}
          pedroYaw={pedroActiveScenarioYaw}
          activePose={activePose}
          showPoseControls={pedroDisplayMode !== 'glb'}
          placedObjects={placedObjects}
          selectedId={selectedSceneElementId}
          surfacePickMode={surfacePickMode}
          canUndo={undoCount > 0}
          undoCount={undoCount}
          panelExpanded={sceneEditorPanelExpanded}
          cleanScreen={cleanScreen}
          isLandscapeCompact={isLandscapeCompact}
          onTogglePanelExpanded={onToggleSceneEditorPanelExpanded}
          onExitEditMode={onToggleSceneEditMode}
          onSelectElement={onSelectSceneElement}
          onAddObject={onAddSceneObject}
          onRotateSelectedBy={onRotateSelectedBy}
          onSetSelectedYawDeg={onSetSelectedYawDeg}
          onSnapSelectedToFloor={onSnapSelectedToFloor}
          onToggleSurfacePickMode={onToggleSurfacePickMode}
          onDuplicateSelected={onDuplicateSelected}
          onDeleteSelected={onDeleteSelected}
          onUndo={onUndoSceneEdit}
          onFocusSelection={onFocusSelectedElement}
          onOverviewCamera={onOverviewScenarioCamera}
          onTogglePedroVisible={
            activeScenario === 'ultimo_tren'
              ? onTogglePedroTrainVisible
              : onTogglePedroHouseVisible
          }
          onSelectPose={onSelectPose}
          onSelectHouseView={onSelectHouseView}
          onSelectTrainView={onSelectTrainView}
        />
      ) : cleanScreen ? null : activeSection === 'objetos' ? (
        <PropsDock
          activeCategory={activePropCategory}
          activeProp={activeProp}
          monitorScreenMode={monitorScreenMode}
          hasCustomMonitorTexture={hasCustomMonitorTexture}
          routerLeds={routerLeds}
          carColor={carColor}
          pickupColor={pickupColor}
          packetColor={packetColor}
          trafficMode={trafficMode}
          simPlaying={simPlaying}
          dockExpanded={dockExpanded}
          isCompactViewport={isCompactViewport}
          isLandscapeCompact={isLandscapeCompact}
          onToggleDockExpanded={onToggleDockExpanded}
          onRecenterProp={onRecenterProp}
          onSelectCategory={onSelectPropCategory}
          onSelectProp={onSelectProp}
          onChangeMonitorMode={onChangeMonitorMode}
          onUploadMonitorTexture={onUploadMonitorTexture}
          onResetMonitorTexture={onResetMonitorTexture}
          onChangeRouterLed={onChangeRouterLed}
          onChangeCarColor={onChangeCarColor}
          onChangePickupColor={onChangePickupColor}
          onChangePacketColor={onChangePacketColor}
          onChangeTrafficMode={onChangeTrafficMode}
          onToggleSimPlaying={onToggleSimPlaying}
          onResetSim={onResetSim}
        />
      ) : activeSection === 'cara_voz' ? (
        <FaceVoiceDock
          activeView={activeView}
          isFreeOrbit={isFreeOrbit}
          activeExpression={activeExpression}
          manualOverrides={manualOverrides}
          audioLabel={audioLabel}
          audioDuration={audioDuration}
          audioTime={audioTime}
          audioPlaying={audioPlaying}
          audioLoading={audioLoading}
          audioError={audioError}
          mouthIntensity={mouthIntensity}
          liveAudioLevel={liveAudioLevel}
          onSelectCameraAngle={onSelectView}
          onSelectExpression={onSelectExpression}
          onUpdateManualOverrides={onUpdateManualOverrides}
          onSelectViseme={onSelectViseme}
          onTriggerBlink={onTriggerBlink}
          onResetFace={onResetFace}
          onUploadAudioFile={onUploadAudioFile}
          onLoadDemoAudio={onLoadDemoAudio}
          onToggleAudioPlay={onToggleAudioPlay}
          onRestartAudio={onRestartAudio}
          onSeekAudio={onSeekAudio}
          onChangeMouthIntensity={onChangeMouthIntensity}
          hasGlb={hasGlb}
          pedroDisplayMode={pedroDisplayMode}
          dockExpanded={dockExpanded}
          isCompactViewport={isCompactViewport}
          isLandscapeCompact={isLandscapeCompact}
          onToggleDockExpanded={onToggleDockExpanded}
          onChangePedroDisplayMode={onChangePedroDisplayMode}
          glbDrawerSlot={glbDrawerNode}
        />
      ) : activeSection === 'personajes' ? (
        <CharactersDock
          activeCharacterId={activeAnimaCharacter}
          activeAction={activeAnimaAction}
          outlineEnabled={animaOutline}
          animPlaying={animaAnimPlaying}
          customCharacters={customCharacters}
          customAnimals={customAnimals}
          customBirds={customBirds}
          customReptiles={customReptiles}
          customAmphibians={customAmphibians}
          customAquatic={customAquatic}
          customArthropods={customArthropods}
          customCreatures={customCreatures}
          dockExpanded={dockExpanded}
          isCompactViewport={isCompactViewport}
          isLandscapeCompact={isLandscapeCompact}
          onToggleDockExpanded={onToggleDockExpanded}
          onSelectCharacter={onSelectAnimaCharacter}
          onSelectAction={onSelectAnimaAction}
          onToggleOutline={onToggleAnimaOutline}
          onToggleAnimPlaying={onToggleAnimaAnimPlaying}
          onOpenCreatorNew={() => {
            onNewCreatorFromScratch();
            onSelectSection('creador');
          }}
          onEditCustomCharacter={onEditCustomCharacter}
          onEditCustomAnimal={onEditCustomAnimal}
          onEditCustomBird={onEditCustomBird}
          onEditCustomHerp={onEditCustomHerp}
          onEditCustomAquatic={onEditCustomAquatic}
          onEditCustomArthropod={onEditCustomArthropod}
          onEditCustomCreature={onEditCustomCreature}
        />
      ) : activeSection === 'creador' ? (
        <CharacterCreatorDock
          draft={creatorDraft}
          customCharacters={customCharacters}
          activeCameraView={creatorCameraView}
          activeAction={creatorAction}
          animPlaying={creatorAnimPlaying}
          outlineEnabled={creatorOutline}
          canUndo={creatorCanUndo}
          canRedo={creatorCanRedo}
          hasUnsavedChanges={creatorHasUnsaved}
          statusMessage={creatorStatus}
          dockExpanded={dockExpanded}
          isCompactViewport={isCompactViewport}
          isLandscapeCompact={isLandscapeCompact}
          onToggleDockExpanded={onToggleDockExpanded}
          onUpdateDraft={onUpdateCreatorDraft}
          onNewFromScratch={onNewCreatorFromScratch}
          onUseBuiltInTemplate={onUseBuiltInTemplate}
          onEditCustomCharacter={onEditCustomCharacter}
          onDuplicateDraft={onDuplicateCreatorDraft}
          onDuplicateCustomCharacter={onDuplicateCustomCharacter}
          onDeleteCustomCharacter={onDeleteCustomCharacter}
          onSaveCharacter={onSaveCreatorCharacter}
          onUndo={onCreatorUndo}
          onRedo={onCreatorRedo}
          onResetDraft={onCreatorReset}
          onExportJson={onExportCreatorJson}
          onImportJsonFile={onImportCreatorJsonFile}
          onSelectCameraView={onSelectCreatorCameraView}
          onSelectAction={onSelectCreatorAction}
          onToggleAnimPlaying={onToggleCreatorAnimPlaying}
          onToggleOutline={onToggleCreatorOutline}
          onOpenInCast={onOpenCustomInCast}
        />
      ) : activeSection === 'animales' ? (
        animalCreatorMode === 'birds' ? (
          <BirdCreatorDock
            {...birdDockProps}
            dockExpanded={dockExpanded}
            isCompactViewport={isCompactViewport}
            isLandscapeCompact={isLandscapeCompact}
            onToggleDockExpanded={onToggleDockExpanded}
          />
        ) : animalCreatorMode === 'herps' ? (
          <HerpCreatorDock
            {...herpDockProps}
            dockExpanded={dockExpanded}
            isCompactViewport={isCompactViewport}
            isLandscapeCompact={isLandscapeCompact}
            onToggleDockExpanded={onToggleDockExpanded}
          />
        ) : animalCreatorMode === 'aquatic' ? (
          <AquaticCreatorDock
            {...aquaticDockProps}
            dockExpanded={dockExpanded}
            isCompactViewport={isCompactViewport}
            isLandscapeCompact={isLandscapeCompact}
            onToggleDockExpanded={onToggleDockExpanded}
          />
        ) : animalCreatorMode === 'arthropods' ? (
          <ArthropodCreatorDock
            {...arthropodDockProps}
            dockExpanded={dockExpanded}
            isCompactViewport={isCompactViewport}
            isLandscapeCompact={isLandscapeCompact}
            onToggleDockExpanded={onToggleDockExpanded}
          />
        ) : (
          <AnimalCreatorDock
            {...animalDockProps}
            dockExpanded={dockExpanded}
            isCompactViewport={isCompactViewport}
            isLandscapeCompact={isLandscapeCompact}
            onToggleDockExpanded={onToggleDockExpanded}
          />
        )
      ) : activeSection === 'criaturas' ? (
        <CreatureCreatorDock
          {...creatureDockProps}
          dockExpanded={dockExpanded}
          isCompactViewport={isCompactViewport}
          isLandscapeCompact={isLandscapeCompact}
          onToggleDockExpanded={onToggleDockExpanded}
        />
      ) : activeSection === 'anatomia' ? (
        veterinaryController.workspaceTab === 'humana' ? (
          <AnatomyLabDock
            controller={anatomyController}
            dockExpanded={dockExpanded}
            isCompact={isCompactViewport}
            isLandscapeCompact={isLandscapeCompact}
            onToggleDockExpanded={onToggleDockExpanded}
            workspaceTab={veterinaryController.workspaceTab}
            onSelectWorkspaceTab={veterinaryController.setWorkspaceTab}
          />
        ) : (
          <VeterinaryLabDock
            controller={veterinaryController}
            dockExpanded={dockExpanded}
            isCompact={isCompactViewport}
            isLandscapeCompact={isLandscapeCompact}
            onToggleDockExpanded={onToggleDockExpanded}
          />
        )
      ) : activeSection === 'vuelo' ? (
        <CollapsibleDockShell
          ariaLabel="Controles del Laboratorio de vuelo"
          summaryTitle={`Lab de vuelo · ${flightLabDockProps.config.name}`}
          summaryMeta={`${BIRD_FLIGHT_STATE_LABELS[flightLabDockProps.telemetry.state]} · Alt ${flightLabDockProps.telemetry.altitudeM.toFixed(1)}m`}
          expanded={dockExpanded}
          isCompact={isCompactViewport}
          isLandscapeCompact={isLandscapeCompact}
          maxWidthClass="max-w-[min(1040px,96vw)]"
          quickActions={
            <button
              type="button"
              onClick={flightLabDockProps.onTogglePlaying}
              className="inline-flex items-center justify-center min-h-[38px] px-2.5 py-1 rounded-xl bg-orange-600 text-white text-xs font-semibold whitespace-nowrap"
            >
              {flightLabDockProps.playing ? 'Pausar' : 'Volar'}
            </button>
          }
          onToggleExpanded={onToggleDockExpanded}
        >
          <FlightLabDock {...flightLabDockProps} />
        </CollapsibleDockShell>
      ) : activeSection === 'locomocion' ? (
        <CollapsibleDockShell
          ariaLabel="Controles del Laboratorio de locomoción"
          summaryTitle={`Locomoción 2.0 · ${findMotionEntry(locomotionController.config.motionId).shortLabel}`}
          summaryMeta={`${locomotionController.telemetry.phaseLabel} · ${locomotionController.telemetry.speedMs.toFixed(2)} m/s`}
          expanded={dockExpanded}
          isCompact={isCompactViewport}
          isLandscapeCompact={isLandscapeCompact}
          maxWidthClass="max-w-[min(1040px,96vw)]"
          quickActions={
            <button
              type="button"
              onClick={locomotionController.togglePlaying}
              className="inline-flex items-center justify-center min-h-[38px] px-2.5 py-1 rounded-xl bg-orange-600 text-white text-xs font-semibold whitespace-nowrap"
            >
              {locomotionController.playing ? 'Pausar' : 'Reproducir'}
            </button>
          }
          onToggleExpanded={onToggleDockExpanded}
        >
          <LocomotionLabDock
            controller={locomotionController}
            isCompactViewport={isCompactViewport}
          />
        </CollapsibleDockShell>
      ) : activeSection === 'vestidor' ? (
        <WardrobeDock
          {...wardrobeDockProps}
          dockExpanded={dockExpanded}
          isCompactViewport={isCompactViewport}
          isLandscapeCompact={isLandscapeCompact}
          onToggleDockExpanded={onToggleDockExpanded}
        />
      ) : activeSection === 'laboratorio' ? (
        <FacialLabDock
          {...facialLabDockProps}
          dockExpanded={dockExpanded}
          isCompactViewport={isCompactViewport}
          isLandscapeCompact={isLandscapeCompact}
          onToggleDockExpanded={onToggleDockExpanded}
        />
      ) : activeSection === 'casa' && activeScenario === 'ultimo_tren' ? (
        <TrainDock
          activeScenario={activeScenario}
          activeTrainView={trainView}
          isFreeOrbit={isFreeOrbit}
          pedroVisible={pedroTrainVisible}
          pedroSpot={pedroTrainSpot}
          activePose={activePose}
          hasGlb={hasGlb}
          pedroDisplayMode={pedroDisplayMode}
          trainGroups={trainGroups}
          customBirds={customBirds}
          trainBirds={trainBirds}
          groupsDrawerOpen={trainGroupsDrawerOpen}
          dockExpanded={dockExpanded}
          isCompactViewport={isCompactViewport}
          isLandscapeCompact={isLandscapeCompact}
          glbDrawerSlot={glbDrawerNode}
          partsDrawerSlot={partsDrawerNode}
          onToggleDockExpanded={onToggleDockExpanded}
          onSelectScenario={onSelectScenario}
          onSelectTrainView={onSelectTrainView}
          onPlacePedroAtSpot={onPlacePedroAtTrainSpot}
          onTogglePedroVisible={onTogglePedroTrainVisible}
          onRotatePedro={onRotatePedroInTrain}
          onSelectPose={onSelectPose}
          onChangePedroDisplayMode={onChangePedroDisplayMode}
          onToggleGroupsDrawer={onToggleTrainGroupsDrawer}
          onToggleTrainGroup={onToggleTrainGroup}
          onToggleTrainBird={onToggleTrainBird}
          onSelectTrainBirdAnchor={onSelectTrainBirdAnchor}
          onShowAllTrainGroups={onShowAllTrainGroups}
          onEnterSceneEdit={onToggleSceneEditMode}
        />
      ) : activeSection === 'casa' ? (
        <HouseDock
          activeScenario={activeScenario}
          activeHouseView={houseView}
          isFreeOrbit={isFreeOrbit}
          showRoof={houseShowRoof}
          doors={houseDoors}
          isNight={houseNight}
          pedroVisible={pedroHouseVisible}
          pedroRoom={pedroHouseRoom}
          activePose={activePose}
          hasGlb={hasGlb}
          pedroDisplayMode={pedroDisplayMode}
          companions={houseCompanions}
          customCharacters={customCharacters}
          customAnimals={customAnimals}
          customBirds={customBirds}
          customReptiles={customReptiles}
          customAmphibians={customAmphibians}
          customAquatic={customAquatic}
          customArthropods={customArthropods}
          customCreatures={customCreatures}
          companionsDrawerOpen={houseCompanionsOpen}
          dockExpanded={dockExpanded}
          isCompactViewport={isCompactViewport}
          isLandscapeCompact={isLandscapeCompact}
          glbDrawerSlot={glbDrawerNode}
          partsDrawerSlot={partsDrawerNode}
          onToggleDockExpanded={onToggleDockExpanded}
          onSelectScenario={onSelectScenario}
          onSelectHouseView={onSelectHouseView}
          onToggleRoof={onToggleHouseRoof}
          onToggleDoor={onToggleHouseDoor}
          onToggleNight={onToggleHouseNight}
          onPlacePedroInRoom={onPlacePedroInRoom}
          onTogglePedroVisible={onTogglePedroHouseVisible}
          onRotatePedro={onRotatePedroInHouse}
          onSelectPose={onSelectPose}
          onChangePedroDisplayMode={onChangePedroDisplayMode}
          onToggleCompanionsDrawer={onToggleHouseCompanionsOpen}
          onToggleHouseCompanion={onToggleHouseCompanion}
          onMoveHouseCompanionToRoom={onMoveHouseCompanionToRoom}
          onSelectHouseBirdAnchor={onSelectHouseBirdAnchor}
          onChangeHouseCompanionAction={onChangeHouseCompanionAction}
          onEnterSceneEdit={onToggleSceneEditMode}
        />
      ) : activeSection === 'historia' ? (
        <CivilizationDock
          {...civilizationDockProps}
          dockExpanded={dockExpanded}
          isCompactViewport={isCompactViewport}
          isLandscapeCompact={isLandscapeCompact}
          onToggleDockExpanded={onToggleDockExpanded}
        />
      ) : activeSection === 'narrativa' || activeSection === 'subtitulos' || activeSection === 'micro' ? null : activeSection === 'video' ? (
        <VideoStudioDock
          {...videoDockProps}
          isCompact={isCompactViewport}
          isLandscapeCompact={isLandscapeCompact}
          expanded={dockExpanded}
          onToggleExpanded={onToggleDockExpanded}
        />
      ) : (
        <CollapsibleDockShell
          ariaLabel="Controles de pose y cámara"
          summaryTitle={pedroSummaryTitle}
          summaryMeta={pedroSummaryMeta}
          expanded={dockExpanded}
          isCompact={isCompactViewport}
          isLandscapeCompact={isLandscapeCompact}
          maxWidthClass={hasGlb ? 'max-w-[min(1140px,96vw)]' : 'max-w-[min(940px,96vw)]'}
          aboveDockSlot={
            <>
              {glbDrawerNode}
              {partsDrawerNode}
            </>
          }
          quickActions={pedroQuickActions}
          onToggleExpanded={onToggleDockExpanded}
        >
          <div className="hidden sm:flex flex-wrap items-center justify-center gap-1.5">
            {hasGlb && (
              <>
                <PedroSourceSwitcher
                  mode={pedroDisplayMode}
                  onChangeMode={onChangePedroDisplayMode}
                />
                <div className="h-6 w-px bg-slate-200 mx-0.5 shrink-0" aria-hidden="true" />
              </>
            )}

            {pedroDisplayMode !== 'glb' && (
              <>
                <div
                  role="group"
                  aria-label="Pose del personaje"
                  className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl shrink-0"
                >
                  {PEDRO_POSES.map((pose) => {
                    const isActive = activePose === pose.id;
                    return (
                      <button
                        key={pose.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => onSelectPose(pose.id)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                          isActive
                            ? 'bg-orange-600 text-white shadow-xs'
                            : 'text-slate-700 hover:text-slate-950 hover:bg-white/70'
                        }`}
                      >
                        {pose.label}
                      </button>
                    );
                  })}
                </div>

                <div className="h-6 w-px bg-slate-200 mx-0.5 shrink-0" aria-hidden="true" />
              </>
            )}

            <div
              role="group"
              aria-label="Vistas de cámara de referencia"
              className="flex items-center gap-1 flex-wrap justify-center"
            >
              {CAMERA_VIEW_ORDER.map((viewId) => {
                const preset = CAMERA_PRESETS[viewId];
                const isActive = !isFreeOrbit && activeView === viewId;
                return (
                  <button
                    key={viewId}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSelectView(viewId)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                      isActive
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1 sm:hidden">
            {hasGlb ? (
              <div className="flex items-center justify-between gap-1">
                <PedroSourceSwitcher
                  compact
                  mode={pedroDisplayMode}
                  onChangeMode={onChangePedroDisplayMode}
                />
                {pedroDisplayMode !== 'glb' && (
                  <div
                    role="group"
                    aria-label="Pose del personaje"
                    className="inline-flex items-center gap-0.5 bg-slate-100/90 p-0.5 rounded-xl shrink-0"
                  >
                    {PEDRO_POSES.map((pose) => {
                      const isActive = activePose === pose.id;
                      return (
                        <button
                          key={pose.id}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => onSelectPose(pose.id)}
                          className={`min-h-[36px] px-2 py-1 rounded-[10px] text-[11px] font-semibold transition-colors whitespace-nowrap text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                            isActive
                              ? 'bg-orange-600 text-white shadow-xs'
                              : 'text-slate-700 active:bg-white'
                          }`}
                        >
                          {pose.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div
                role="group"
                aria-label="Pose del personaje"
                className="grid grid-cols-2 gap-1 bg-slate-100/90 p-0.5 rounded-xl"
              >
                {PEDRO_POSES.map((pose) => {
                  const isActive = activePose === pose.id;
                  return (
                    <button
                      key={pose.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => onSelectPose(pose.id)}
                      className={`min-h-[40px] px-2 py-1.5 rounded-[10px] text-xs font-semibold transition-colors whitespace-nowrap text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                        isActive
                          ? 'bg-orange-600 text-white shadow-xs'
                          : 'text-slate-700 active:bg-white'
                      }`}
                    >
                      {pose.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-3 gap-1">
              {primaryViews.map((viewId) => {
                const preset = CAMERA_PRESETS[viewId];
                const isActive = !isFreeOrbit && activeView === viewId;
                return (
                  <button
                    key={viewId}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSelectView(viewId)}
                    className={`min-h-[44px] px-2 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-50 text-slate-700 active:bg-slate-200'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-1">
              {secondaryViews.map((viewId) => {
                const preset = CAMERA_PRESETS[viewId];
                const isActive = !isFreeOrbit && activeView === viewId;
                return (
                  <button
                    key={viewId}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSelectView(viewId)}
                    className={`min-h-[44px] px-2 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-50 text-slate-700 active:bg-slate-200'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </CollapsibleDockShell>
      )}
      </Suspense>
      {tradeRouteMapProps.isOpen && (
        <Suspense fallback={null}>
          <TradeRouteMapModal {...tradeRouteMapProps} />
        </Suspense>
      )}
    </>
  );
}
