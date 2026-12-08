import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { Upload } from 'lucide-react';
import {
  getAreaForSection,
  getDefaultResourceKindForSection,
  getEngineForSection,
  LEGACY_SECTION_MAP,
  resolveTallerToolNavigation,
  type EstudioSubTabId,
  type ResourceKindId,
  type StudioAreaId,
  type TallerToolDescriptor,
} from './app/navigation';
import {
  applyThemeToDocument,
  loadStudioPreferences,
  pushRecentResource,
  saveStudioPreferences,
  toggleFavoriteResource,
} from './app/studioStore';
import {
  createNewStudioProject,
  deleteProjectRecord,
  duplicateProjectRecord,
  loadStudioProjects,
  parseImportedProjectJson,
  renameProjectRecord,
  saveStudioProjects,
  serializeProjectToJson,
  type CinematicDemoDefinition,
  type StudioProjectRecord,
  type StudioProjectType,
} from './projects/projectManager';
import {
  EXPORTING_WORKSPACES,
  STUDIO_WORKSPACE_IDS,
  WORKSPACE_HOME_AREA,
  initialAreaForWorkspace,
  SECTION_EXPORT_OWNERS,
  isWorkspaceMounted,
  openWorkspace,
  planWorkspaceSwitch,
  releaseFinishedExports,
  setWorkspaceActive,
  workspaceStateFromFlags,
  type StudioWorkspaceId,
  type WorkspaceControllerState,
} from './app/workspaceController';
import { universalExportManager } from './export/universalExportManager';
import { useExportJobs } from './export/useExportManager';
import { RetainedWorkspaceSlot } from './ui/RetainedWorkspaceSlot';
import { ActiveExportIndicator } from './export/ExportJobsPanel';
import UnifiedNavShell from './ui/UnifiedNavShell';
import UniversalInspector from './ui/UniversalInspector';
import InicioWorkspace from './workspaces/InicioWorkspace';
import RecursosWorkspace from './workspaces/RecursosWorkspace';
import TallerWorkspaceBar from './workspaces/TallerWorkspace';
import EstudioWorkspaceBar from './workspaces/EstudioWorkspace';
import ExportarWorkspace from './workspaces/ExportarWorkspace';
import {
  buildFullResourceCatalog,
  type StudioResourceItem,
} from './workspaces/resourceCatalogIndex';
import {
  ANIMA_CHARACTER_ORDER,
  DEFAULT_HOUSE_COMPANION_SPOTS,
  characterConfigToDescriptor,
  cloneCharacterConfig,
  createCharacterConfigFromBuiltIn,
  createCharacterConfigFromTemplate,
  duplicateCharacterConfig,
  generateCustomCharacterId,
  getDefaultHouseCompanionSpot,
  isBuiltInAnimaCharacter,
  loadCustomCharacters,
  makeShortCharacterName,
  parseCharacterConfigJson,
  resolveCharacterAction,
  saveCustomCharacters,
  serializeCharacterConfig,
  syncCustomCharactersRegistry,
  type AnimaActionId,
  type AnimaCharacterId,
  type BodyTemplateId,
  type BuiltInAnimaCharacterId,
  type CharacterConfig,
  type CreatorCameraViewId,
} from '../assets/characters';
import {
  buildAnimalDescriptor,
  cloneAnimalConfig,
  createAnimalConfigFromSpecies,
  duplicateAnimalConfig,
  findBreedPreset,
  findSpeciesDefinition,
  generateCustomAnimalId,
  generateRandomAnimalConfig,
  loadCustomAnimals,
  makeShortAnimalName,
  normalizeAnimalConfig,
  parseAnimalConfigJson,
  resolveCompatibleAnimalAnimation,
  saveCustomAnimals,
  serializeAnimalConfig,
  type AnimalAgeStage,
  type AnimalAnimationId,
  type AnimalBehaviorId,
  type AnimalCameraViewId,
  type AnimalConfig,
  type AnimalSpeciesId,
} from '../assets/animals';
import {
  buildBirdDescriptor,
  cloneBirdConfig,
  createDefaultBirdConfig,
  findBirdScenarioAnchor,
  findBirdSpecies,
  generateBirdId,
  getBirdAnchorsForScenario,
  loadRawBirdsFromStorage,
  normalizeBirdConfig,
  parseBirdConfigJson,
  randomizeBirdConfig,
  resolveCompatibleBirdAnimation,
  saveBirdsToStorage,
  serializeBirdConfig,
  type BirdAgeStage,
  type BirdAnimationId,
  type BirdBehaviorId,
  type BirdCameraViewId,
  type BirdConfig,
  type BirdPerchSurface,
  type BirdSpeciesId,
  type BirdWingPoseId,
} from '../assets/birds';
import {
  buildAmphibianDescriptor,
  buildReptileDescriptor,
  type AmphibianConfig,
  type ReptileConfig,
} from '../assets/herps';
import {
  loadInitialCustomHerps,
  useHerpCreatorController,
} from './herps/useHerpCreatorController';
import {
  buildAquaticDescriptor,
  type AquaticConfig,
} from '../assets/aquatic';
import {
  loadInitialCustomAquatic,
  useAquaticCreatorController,
} from './aquatic/useAquaticCreatorController';
import {
  buildArthropodDescriptor,
  type ArthropodConfig,
} from '../assets/arthropods';
import {
  loadInitialCustomArthropods,
  useArthropodCreatorController,
} from './arthropods/useArthropodCreatorController';
import {
  buildCreatureDescriptor,
  type CreatureConfig,
} from '../assets/creatures';
import {
  loadInitialCustomCreatures,
  useCreatureCreatorController,
} from './creatures/useCreatureCreatorController';
import { useAnatomyLabController } from './anatomy/useAnatomyLabController';
import { useVeterinaryLabController } from './anatomy/useVeterinaryLabController';
import type { AnatomyWorkspaceTab } from '../assets/veterinary';
import type { AnimalCreatorMode } from './components/BirdCreatorDock';
import type { TrainBirdPlacement } from './components/TrainDock';
import {
  cloneOutfitConfig,
  createDefaultSlotEntry,
  createEmptyOutfitConfig,
  createOutfitFromUniformPreset,
  createOutfitId,
  findWardrobeItem,
  generateRandomOutfit,
  loadPedroOutfit,
  loadSavedOutfits,
  parseOutfitConfigJson,
  pruneUnusedCustomLogos,
  savePedroOutfit,
  saveSavedOutfits,
  serializeOutfitConfig,
  type OutfitConfig,
  type WardrobeSlotEntry,
  type WardrobeSlotId,
} from '../assets/wardrobe';
import {
  CROWD_PRESETS,
  HISTORICAL_ARCHETYPES,
  createDefaultHistoricalStudioState,
  createDefaultTradeRouteNetwork,
  createOutfitFromHistoricalPreset,
  isHistoricalScenarioId,
  serializeTradeRouteNetwork,
  type BathroomCameraId,
  type BathroomSceneState,
  type ConstantinopleCameraId,
  type ConstantinopleSectorId,
  type ConstructionCameraId,
  type CrowdGeneratorConfig,
  type CrowdPresetId,
  type HistoricalAnimationId,
  type HistoricalCharacterArchetypeId,
  type HistoricalCivilizationStudioState,
  type LegionCampCameraId,
  type NavalSceneConfig,
  type ProgressiveStructurePresetId,
  type RomanForumCameraId,
  type TradeRouteNetwork,
} from '../assets/civilizations';
import {
  HOUSE_VIEWS,
  getPedroHouseSpot,
  isHouseRoomView,
  isHouseRoomVisible,
  snapToValidHousePoint,
  type HouseDoorId,
  type HouseDoorOpenStates,
  type HousePoint2D,
  type HouseRoomId,
  type HouseViewId,
} from '../assets/house';
import {
  TRAIN_VIEWS,
  createDefaultTrainGroupVisibility,
  getPedroTrainSpot,
  type ScenarioId,
  type TrainGroupId,
  type TrainPedroSpotId,
  type TrainViewId,
} from '../assets/train';
import {
  PROP_CATALOG,
  PROP_CATEGORIES,
  createDefaultRouterLeds,
  updateSingleRouterLed,
  type MonitorScreenMode,
  type PropCategoryId,
  type PropId,
  type RouterLedId,
  type RouterLedMap,
  type RouterLedState,
  type TrafficMode,
} from '../assets/props';
import {
  DEMO_PHRASE_LABEL,
  encodeMonoPcmToWav,
  extractAudioEnvelope,
  generateDemoSpeechSamples,
  mixAudioBufferToMono,
  sampleAudioEnvelopeAtTime,
  type AudioEnvelopeTrack,
} from './character/pedroAudioLipSync';
import {
  CAMERA_VIEW_ORDER,
  PEDRO_METRICS,
  type CameraViewId,
  type PedroPartId,
} from './character/pedroConfig';
import {
  MOUTH_VISEME_PRESETS,
  createDefaultManualOverrides,
  type FacialExpressionId,
  type ManualFacialOverrides,
  type MouthVisemeId,
} from './character/pedroFaceRig';
import type {
  LoadedGlbSummary,
  PedroDisplayMode,
  YawQuarterTurns,
} from './character/pedroGlbAdapter';
import {
  clearStoredPedroGlb,
  loadStoredPedroGlb,
  saveStoredPedroGlb,
  updateStoredPedroGlbYaw,
} from './character/pedroGlbStorage';
import type { PedroPoseId } from './character/pedroPose';
import { createDefaultPartVisibility } from './components/PedroModel';
import type { HouseCompanionsMap } from './components/HouseDock';
import PedroViewport, {
  type AudioLipSyncBridge,
  type GlbLoadRequest,
  type VideoViewportBridge,
  type ViewerSection,
} from './components/PedroViewport';
import VideoViewfinderOverlay from './components/VideoViewfinderOverlay';
import ViewerControls from './components/ViewerControls';

const VideoExportModal = lazy(() => import('./components/VideoExportModal'));
const FinishedProductionOverlay = lazy(() => import('./components/FinishedProductionOverlay'));
const UrbanNarrativeViewport = lazy(() => import('./components/UrbanNarrativeViewport'));
const UrbanNarrativeDock = lazy(() => import('./components/UrbanNarrativeDock'));
const AnimaSubtitleStudio = lazy(() => import('./components/subtitles/AnimaSubtitleStudio'));
const MicroWorldStudio = lazy(() => import('./components/micro/MicroWorldStudio'));
const HumanStudioWorkspace = lazy(() => import('./humanStudio/HumanStudioWorkspace'));
const PlanetStudioWorkspace = lazy(() => import('./planetStudio/PlanetStudioWorkspace'));
const ElUltimoGolpeWorkspace = lazy(() =>
  import('./cinema/elUltimoGolpe/ElUltimoGolpeWorkspace').then((m) => ({
    default: m.ElUltimoGolpeWorkspace,
  }))
);
const VoiceStudioWorkspace = lazy(() =>
  import('./audio/VoiceStudioWorkspace').then((m) => ({
    default: m.VoiceStudioWorkspace,
  }))
);
const MusicStudioWorkspace = lazy(() =>
  import('./audio/MusicStudioWorkspace').then((m) => ({
    default: m.MusicStudioWorkspace,
  }))
);
const AudioStudioWorkspace = lazy(() =>
  import('./audio/AudioStudioWorkspace').then((m) => ({
    default: m.AudioStudioWorkspace,
  }))
);
const Frecuencia404Workspace = lazy(() =>
  import('./cinema/audioStudioDemo/Frecuencia404Workspace').then((m) => ({
    default: m.Frecuencia404Workspace,
  }))
);
const AlgoAprendiendoWorkspace = lazy(() =>
  import('./cinema/algoAprendiendo/AlgoAprendiendoWorkspace').then((m) => ({
    default: m.AlgoAprendiendoWorkspace,
  }))
);
const UltimoTrenWorkspace = lazy(() =>
  import('./cinema/ultimoTren/UltimoTrenWorkspace').then((m) => ({
    default: m.UltimoTrenWorkspace,
  }))
);
const ArchivoSillaWorkspace = lazy(() =>
  import('./cinema/sillaProduction/ArchivoSillaWorkspace').then((m) => ({
    default: m.ArchivoSillaWorkspace,
  }))
);
const SaltoMiradorWorkspace = lazy(() =>
  import('./cinema/saltoMirador/SaltoMiradorWorkspace').then((m) => ({
    default: m.SaltoMiradorWorkspace,
  }))
);
const FilmotecaWorkspace = lazy(() =>
  import('./cinema/FilmotecaWorkspace').then((m) => ({
    default: m.FilmotecaWorkspace,
  }))
);
import type { AudioStudioTabId } from './audio/AudioStudioWorkspace';
import type { FilmotecaLaunchKey } from './cinema/filmotecaCatalog';
import type { ElUltimoGolpeWorkspaceProps } from './cinema/elUltimoGolpe/ElUltimoGolpeWorkspace';
import type { ProductionRevisionId } from './cinema/elUltimoGolpe/elUltimoGolpeProduction';
import { loadSavedCustomPlanets } from './planetStudio/planetStorage';
import type { CelestialBodyProfile, PlanetDemoId } from './planetStudio/planetTypes';
import type { MicroDemoId } from '../assets/micro/microAnimationsAndDemos';
import type { SubtitleDemoId } from './subtitles';
import type { UrbanNarrativeViewportHandle } from './components/UrbanNarrativeViewport';
import type { BrainVisualModeId } from '../assets/urban';
import {
  LA_CIUDAD_EP01_AUDIO_URL,
  LA_CIUDAD_EP01_ID,
  createLaCiudadEp01Project,
  createUrbanNarrativeDemoProject,
  loadNarrativeProjectsFromStorage,
  type ExpressionMixEntry,
  type UrbanNarrativeDemoId,
  type UrbanNarrativeProject,
} from './narrative';
import {
  VIDEO_TEMPLATES,
  applyCameraMotionPreset,
  clampShotDuration,
  cloneCameraKeyframe,
  createDefaultCamerasForStage,
  createDefaultShotOverlay,
  createDefaultVideoProject,
  createFeaturedShort15sProject,
  createHistoricalComedy9x16Project,
  createShotId,
  createTemplateSequence,
  evaluateTimelineAtTime,
  getShotTimeRange,
  getTotalTimelineDuration,
  getVideoStageMeta,
  isAnatomyVideoStage,
  loadVideoProject,
  parseVideoProjectJson,
  saveVideoProject,
  serializeVideoProject,
  type VideoAspectRatioId,
  type VideoMotionPresetId,
  type VideoProject,
  type VideoResolutionId,
  type VideoShot,
  type VideoStageId,
  type VideoTemplateId,
} from './video/videoTimeline';
import { generateArchivoInsolitoSoundtrack } from './video/proceduralSoundtrack';
import {
  exportTimelineVideo,
  type VideoExportProgress,
  type VideoExportResult,
} from './video/videoRecorder';
import { UniversalExportError } from './export/universalExportEngine';
import {
  addSceneObject,
  computeSpawnPositionInView,
  duplicateSceneObject,
  popUndoSnapshot,
  pushUndoSnapshot,
  removeSceneObject,
  stepYawDegrees,
  updateSceneObjectTransform,
  yawDegreesToRadians,
  type EditablePropId,
  type ScenePlacedObject,
  type SceneSelectionId,
  type SceneUndoSnapshot,
} from './sceneEditor/sceneEditorState';
import {
  applyCleanScreenTransition,
  applyDockCollapseTransition,
  readWindowViewportProfile,
  resolveInitialDockExpanded,
  shouldAutoCollapseOnViewportChange,
  useCompactViewport,
} from './ui/viewportComfort';
import { useFacialLabController } from './facial/useFacialLabController';
import { useFlightLabController } from './flight/useFlightLabController';
import { LOCOMOTION_VALIDATION_PRESETS } from './locomotion';
import { useLocomotionLabController } from './locomotion/useLocomotionLabController';
import { publicAssetUrl } from './utils/publicAssetUrl';

function createInitialHouseCompanions(): HouseCompanionsMap {
  return {
    'elena-adult-f': {
      visible: false,
      ...DEFAULT_HOUSE_COMPANION_SPOTS['elena-adult-f'],
    },
    daniel: {
      visible: false,
      ...DEFAULT_HOUSE_COMPANION_SPOTS.daniel,
    },
    leo: {
      visible: false,
      ...DEFAULT_HOUSE_COMPANION_SPOTS.leo,
    },
    rosa: {
      visible: false,
      ...DEFAULT_HOUSE_COMPANION_SPOTS.rosa,
    },
    gato: {
      visible: false,
      ...DEFAULT_HOUSE_COMPANION_SPOTS.gato,
    },
    perro: {
      visible: false,
      ...DEFAULT_HOUSE_COMPANION_SPOTS.perro,
    },
  };
}

function getInitialScenarioFromUrl(): { section: ViewerSection; scenario: ScenarioId } {
  if (typeof window === 'undefined') {
    return { section: 'pedro', scenario: 'casa' };
  }
  const params = new URLSearchParams(window.location.search);
  const sectionParam = params.get('section');
  if (
    sectionParam === 'subtitulos' ||
    sectionParam === 'subtitles' ||
    sectionParam === 'anima_subtitles'
  ) {
    return { section: 'subtitulos', scenario: 'casa' };
  }
  if (
    sectionParam === 'micro' ||
    sectionParam === 'micro_mundo' ||
    sectionParam === 'microworld'
  ) {
    return { section: 'micro', scenario: 'casa' };
  }
  if (
    sectionParam === 'narrativa' ||
    sectionParam === 'urban' ||
    sectionParam === 'cine'
  ) {
    return { section: 'narrativa', scenario: 'casa' };
  }
  if (
    sectionParam === 'creador' ||
    sectionParam === 'human_studio' ||
    sectionParam === 'humanos' ||
    params.get('humanDemo')
  ) {
    return { section: 'creador', scenario: 'casa' };
  }
  if (sectionParam === 'video') {
    return { section: 'video', scenario: 'casa' };
  }
  if (sectionParam === 'laboratorio') {
    return { section: 'laboratorio', scenario: 'casa' };
  }
  if (sectionParam === 'vuelo') {
    return { section: 'vuelo', scenario: 'casa' };
  }
  if (sectionParam === 'locomocion' || sectionParam === 'locomotion') {
    return { section: 'locomocion', scenario: 'casa' };
  }
  if (sectionParam === 'criaturas' || sectionParam === 'creatures') {
    return { section: 'criaturas', scenario: 'casa' };
  }
  if (
    sectionParam === 'anatomia' ||
    sectionParam === 'anatomy' ||
    sectionParam === 'veterinaria' ||
    sectionParam === 'comparada'
  ) {
    return { section: 'anatomia', scenario: 'casa' };
  }
  const modeParam = params.get('mode');
  if (
    sectionParam === 'animales' ||
    modeParam === 'aquatic' ||
    modeParam === 'acuatico' ||
    modeParam === 'arthropods' ||
    modeParam === 'artropodos' ||
    modeParam === 'insectos'
  ) {
    return { section: 'animales', scenario: 'casa' };
  }
  const scenario = params.get('scenario');
  if (sectionParam === 'historia' || sectionParam === 'civilizaciones') {
    return {
      section: 'historia',
      scenario: scenario && isHistoricalScenarioId(scenario) ? scenario : 'constantinopla',
    };
  }
  if (scenario && isHistoricalScenarioId(scenario)) {
    return { section: 'historia', scenario };
  }
  if (scenario === 'ultimo_tren') {
    return { section: 'casa', scenario: 'ultimo_tren' };
  }
  if (scenario === 'casa') {
    return { section: 'casa', scenario: 'casa' };
  }
  return { section: 'pedro', scenario: 'casa' };
}

const BUILT_IN_WARDROBE_IDS = ['daniel', 'elena-adult-f', 'leo', 'rosa'] as const;
const BUILT_IN_OUTFITS_STORAGE_KEY = 'pedro3d:builtin-outfits:v1';

function loadBuiltInOutfits(): Record<string, OutfitConfig | null> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(BUILT_IN_OUTFITS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, OutfitConfig | null>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveBuiltInOutfits(map: Record<string, OutfitConfig | null>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BUILT_IN_OUTFITS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota
  }
}

async function convertPngFileToPortableDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen PNG.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Archivo de imagen inválido.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('El archivo no es una imagen PNG válida.'));
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(1, img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const initialLaunch = getInitialScenarioFromUrl();
  const [activeSection, setActiveSection] = useState<ViewerSection>(initialLaunch.section);
  const [activeScenario, setActiveScenario] = useState<ScenarioId>(initialLaunch.scenario);
  const [activeView, setActiveView] = useState<CameraViewId>('frente');
  const [activePose, setActivePose] = useState<PedroPoseId>('tpose');
  const [viewRequestNonce, setViewRequestNonce] = useState(0);
  const [isFreeOrbit, setIsFreeOrbit] = useState(false);
  const [modelHeight, setModelHeight] = useState<number>(PEDRO_METRICS.totalHeight);
  const [partsOpen, setPartsOpen] = useState(false);
  const [partVisibility, setPartVisibility] = useState<Record<PedroPartId, boolean>>(
    createDefaultPartVisibility
  );

  // External GLB model state
  const [pedroDisplayMode, setPedroDisplayMode] = useState<PedroDisplayMode>('base');
  const [glbSummary, setGlbSummary] = useState<LoadedGlbSummary | null>(null);
  const [glbLoadRequest, setGlbLoadRequest] = useState<GlbLoadRequest | null>(null);
  const [glbClearNonce, setGlbClearNonce] = useState(0);
  const [glbLoading, setGlbLoading] = useState(false);
  const [glbError, setGlbError] = useState<string | null>(null);
  const [glbDrawerOpen, setGlbDrawerOpen] = useState(false);
  const [glbYawQuarterTurns, setGlbYawQuarterTurns] = useState<YawQuarterTurns>(0);
  const [activeGlbClipIndex, setActiveGlbClipIndex] = useState<number | null>(null);
  const [glbAnimPlaying, setGlbAnimPlaying] = useState(false);
  const [isDraggingGlb, setIsDraggingGlb] = useState(false);

  const glbRequestIdRef = useRef(0);
  const pendingGlbPersistRef = useRef<{
    fileName: string;
    buffer: ArrayBuffer;
    yawQuarterTurns: YawQuarterTurns;
    fromStorage: boolean;
  } | null>(null);
  const dragDepthRef = useRef(0);

  // Cara y voz state
  const [activeExpression, setActiveExpression] = useState<FacialExpressionId>('neutral');
  const [manualOverrides, setManualOverrides] = useState<ManualFacialOverrides>(
    createDefaultManualOverrides
  );
  const [blinkNonce, setBlinkNonce] = useState(0);

  // Browser-side Audio Lip-Sync state
  const [audioLabel, setAudioLabel] = useState<string | null>(null);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioTime, setAudioTime] = useState(0);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [mouthIntensity, setMouthIntensity] = useState(1.0);
  const [liveAudioLevel, setLiveAudioLevel] = useState(0);
  const [audioSeekNonce, setAudioSeekNonce] = useState(0);

  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const audioObjectUrlRef = useRef<string | null>(null);
  const audioBlobRef = useRef<Blob | null>(null);
  const audioTrackRef = useRef<AudioEnvelopeTrack | null>(null);
  const fallbackClockRef = useRef<{
    active: boolean;
    startedAtMs: number;
    baseTimeSec: number;
  }>({ active: false, startedAtMs: 0, baseTimeSec: 0 });
  const lastPedroViewRef = useRef<CameraViewId>('frente');

  const getAudioCurrentTime = useCallback((): number => {
    const track = audioTrackRef.current;
    const maxDur = track?.durationSec ?? 0;
    if (fallbackClockRef.current.active) {
      const elapsed = (performance.now() - fallbackClockRef.current.startedAtMs) / 1000;
      return Math.min(maxDur, Math.max(0, fallbackClockRef.current.baseTimeSec + elapsed));
    }
    const el = audioElementRef.current;
    if (el && Number.isFinite(el.currentTime)) {
      return Math.min(maxDur || el.duration || 0, Math.max(0, el.currentTime));
    }
    return fallbackClockRef.current.baseTimeSec;
  }, []);

  const audioLipSyncRef = useRef<AudioLipSyncBridge>({
    track: null,
    isPlaying: false,
    mouthIntensity: 1.0,
    getCurrentTime: getAudioCurrentTime,
  });

  // Sync ref properties immediately without recreating the bridge object
  audioLipSyncRef.current.mouthIntensity = mouthIntensity;
  audioLipSyncRef.current.getCurrentTime = getAudioCurrentTime;

  const stopAudioPlayback = useCallback((resetToZero = false) => {
    const el = audioElementRef.current;
    const current = resetToZero ? 0 : getAudioCurrentTime();
    if (el) {
      el.pause();
      if (resetToZero) {
        try {
          el.currentTime = 0;
        } catch {
          // Ignore seek errors if audio metadata is not loaded yet
        }
      }
    }
    fallbackClockRef.current = {
      active: false,
      startedAtMs: performance.now(),
      baseTimeSec: current,
    };
    audioLipSyncRef.current.isPlaying = false;
    setAudioPlaying(false);
    setLiveAudioLevel(0);
    if (resetToZero) {
      setAudioTime(0);
    }
    setAudioSeekNonce((n) => n + 1);
  }, [getAudioCurrentTime]);

  // Cleanup Audio object URL on unmount
  useEffect(() => {
    return () => {
      if (audioElementRef.current) {
        audioElementRef.current.pause();
      }
      if (audioObjectUrlRef.current) {
        URL.revokeObjectURL(audioObjectUrlRef.current);
      }
    };
  }, []);

  // Restore previously uploaded GLB from browser-local IndexedDB on startup
  useEffect(() => {
    let cancelled = false;
    loadStoredPedroGlb().then((stored) => {
      if (cancelled || !stored) return;
      const nextId = ++glbRequestIdRef.current;
      pendingGlbPersistRef.current = {
        fileName: stored.fileName,
        buffer: stored.buffer,
        yawQuarterTurns: stored.yawQuarterTurns,
        fromStorage: true,
      };
      setGlbLoading(true);
      setPedroDisplayMode('glb');
      setGlbYawQuarterTurns(stored.yawQuarterTurns);
      setGlbLoadRequest({
        id: nextId,
        buffer: stored.buffer,
        fileName: stored.fileName,
        initialYaw: stored.yawQuarterTurns,
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleUploadGlbFile = useCallback(async (file: File) => {
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.glb') && !lowerName.endsWith('.gltf')) {
      setGlbError('Formato no compatible. Selecciona un archivo .glb o .gltf de Pedro.');
      return;
    }

    setGlbLoading(true);
    setGlbError(null);
    try {
      const buffer = await file.arrayBuffer();
      if (buffer.byteLength === 0) {
        setGlbLoading(false);
        setGlbError('El archivo seleccionado está vacío.');
        return;
      }
      const nextId = ++glbRequestIdRef.current;
      pendingGlbPersistRef.current = {
        fileName: file.name,
        buffer,
        yawQuarterTurns: 0,
        fromStorage: false,
      };
      setActiveSection((prev) => (prev === 'objetos' ? 'pedro' : prev));
      setPartsOpen(false);
      setPedroDisplayMode('glb');
      setGlbYawQuarterTurns(0);
      setGlbLoadRequest({
        id: nextId,
        buffer,
        fileName: file.name,
        initialYaw: 0,
      });
    } catch {
      setGlbLoading(false);
      setGlbError('No se pudo leer el archivo seleccionado desde tu dispositivo.');
    }
  }, []);

  const handleGlbLoaded = useCallback((summary: LoadedGlbSummary) => {
    setGlbSummary(summary);
    setGlbLoading(false);
    setGlbError(null);
    setGlbYawQuarterTurns(summary.yawQuarterTurns);
    setActiveGlbClipIndex(summary.animations.length > 0 ? 0 : null);
    setGlbAnimPlaying(false);

    const pending = pendingGlbPersistRef.current;
    pendingGlbPersistRef.current = null;
    if (pending && !pending.fromStorage) {
      saveStoredPedroGlb({
        fileName: pending.fileName,
        fileSizeBytes: pending.buffer.byteLength,
        buffer: pending.buffer,
        yawQuarterTurns: summary.yawQuarterTurns,
        savedAt: Date.now(),
      });
    }
  }, []);

  const handleGlbError = useCallback((message: string) => {
    pendingGlbPersistRef.current = null;
    setGlbLoading(false);
    setGlbError(message);
    setGlbSummary((existing) => {
      if (!existing) {
        setPedroDisplayMode('base');
      }
      return existing;
    });
  }, []);

  const handleChangePedroDisplayMode = useCallback((mode: PedroDisplayMode) => {
    setPedroDisplayMode(mode);
    setIsFreeOrbit(false);
    if (mode === 'glb') {
      setPartsOpen(false);
    }
  }, []);

  const handleToggleGlbDrawer = useCallback(() => {
    setGlbDrawerOpen((open) => {
      const next = !open;
      if (next) setPartsOpen(false);
      return next;
    });
  }, []);

  const handleRotateGlb90 = useCallback(() => {
    setGlbYawQuarterTurns((prev) => {
      const next = ((prev + 1) % 4) as YawQuarterTurns;
      updateStoredPedroGlbYaw(next);
      return next;
    });
  }, []);

  const handleSelectGlbClip = useCallback((clipIndex: number | null) => {
    setActiveGlbClipIndex(clipIndex);
    setGlbAnimPlaying(clipIndex !== null);
  }, []);

  const handleToggleGlbAnimPlaying = useCallback(() => {
    setGlbAnimPlaying((playing) => !playing);
  }, []);

  const handleStopGlbAnim = useCallback(() => {
    setActiveGlbClipIndex(null);
    setGlbAnimPlaying(false);
  }, []);

  const handleRemoveGlb = useCallback(() => {
    pendingGlbPersistRef.current = null;
    clearStoredPedroGlb();
    setGlbSummary(null);
    setGlbLoadRequest(null);
    setGlbDrawerOpen(false);
    setGlbError(null);
    setGlbYawQuarterTurns(0);
    setActiveGlbClipIndex(null);
    setGlbAnimPlaying(false);
    setPedroDisplayMode('base');
    setGlbClearNonce((n) => n + 1);
  }, []);

  const handleDragEnter = useCallback((event: DragEvent<HTMLElement>) => {
    if (!event.dataTransfer?.types?.includes('Files')) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setIsDraggingGlb(true);
  }, []);

  const handleDragOver = useCallback((event: DragEvent<HTMLElement>) => {
    if (!event.dataTransfer?.types?.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }, []);

  const handleDragLeave = useCallback((event: DragEvent<HTMLElement>) => {
    if (!event.dataTransfer?.types?.includes('Files')) return;
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingGlb(false);
    }
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      dragDepthRef.current = 0;
      setIsDraggingGlb(false);
      const file = event.dataTransfer?.files?.[0];
      if (file) {
        handleUploadGlbFile(file);
      }
    },
    [handleUploadGlbFile]
  );

  // Gentle 15 Hz UI timecode & level meter update while playing (never 60 Hz!)
  useEffect(() => {
    if (!audioPlaying) return;
    const interval = window.setInterval(() => {
      const track = audioTrackRef.current;
      const dur = track?.durationSec ?? 0;
      const t = getAudioCurrentTime();
      if (dur > 0 && t >= dur - 0.015) {
        const el = audioElementRef.current;
        if (el) el.pause();
        fallbackClockRef.current = {
          active: false,
          startedAtMs: performance.now(),
          baseTimeSec: dur,
        };
        audioLipSyncRef.current.isPlaying = false;
        setAudioTime(dur);
        setAudioPlaying(false);
        setLiveAudioLevel(0);
        setAudioSeekNonce((n) => n + 1);
        return;
      }
      setAudioTime(t);
      const env = sampleAudioEnvelopeAtTime(track, t);
      setLiveAudioLevel(env.amplitude);
    }, 65);
    return () => window.clearInterval(interval);
  }, [audioPlaying, getAudioCurrentTime]);

  const attachAudioBufferAndBlob = useCallback(
    (blob: Blob, track: AudioEnvelopeTrack, label: string) => {
      stopAudioPlayback(true);
      if (audioObjectUrlRef.current) {
        URL.revokeObjectURL(audioObjectUrlRef.current);
      }
      const url = URL.createObjectURL(blob);
      audioObjectUrlRef.current = url;
      audioBlobRef.current = blob;

      let el = audioElementRef.current;
      if (!el) {
        el = new Audio();
        el.preload = 'auto';
        audioElementRef.current = el;
      }
      el.onended = () => {
        const dur = audioTrackRef.current?.durationSec ?? el?.duration ?? 0;
        fallbackClockRef.current = {
          active: false,
          startedAtMs: performance.now(),
          baseTimeSec: dur,
        };
        audioLipSyncRef.current.isPlaying = false;
        setAudioTime(dur);
        setAudioPlaying(false);
        setLiveAudioLevel(0);
        setAudioSeekNonce((n) => n + 1);
      };
      el.src = url;
      el.load();

      audioTrackRef.current = track;
      audioLipSyncRef.current.track = track;
      audioLipSyncRef.current.isPlaying = false;
      fallbackClockRef.current = { active: false, startedAtMs: 0, baseTimeSec: 0 };

      setAudioLabel(label);
      setAudioDuration(track.durationSec);
      setAudioTime(0);
      setAudioError(null);
      setAudioSeekNonce((n) => n + 1);
    },
    [stopAudioPlayback]
  );

  const handleUploadAudioFile = useCallback(
    async (file: File) => {
      setAudioLoading(true);
      setAudioError(null);
      try {
        const arrayBuffer = await file.arrayBuffer();
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        try {
          const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
          const mono = mixAudioBufferToMono(decoded);
          const track = extractAudioEnvelope(mono, decoded.sampleRate);
          attachAudioBufferAndBlob(file, track, file.name);
        } finally {
          await ctx.close().catch(() => {});
        }
      } catch {
        setAudioError('No se pudo leer este archivo de audio. Prueba con un MP3 o WAV válido.');
      } finally {
        setAudioLoading(false);
      }
    },
    [attachAudioBufferAndBlob]
  );

  const handleLoadDemoAudio = useCallback(() => {
    setAudioLoading(true);
    setAudioError(null);
    try {
      const sampleRate = 22050;
      const samples = generateDemoSpeechSamples(sampleRate);
      const track = extractAudioEnvelope(samples, sampleRate);
      const wavBuffer = encodeMonoPcmToWav(samples, sampleRate);
      const blob = new Blob([wavBuffer], { type: 'audio/wav' });
      attachAudioBufferAndBlob(blob, track, `«${DEMO_PHRASE_LABEL}»`);
    } finally {
      setAudioLoading(false);
    }
  }, [attachAudioBufferAndBlob]);

  const attachProceduralShortSoundtrack = useCallback(() => {
    setAudioLoading(true);
    setAudioError(null);
    try {
      const bundle = generateArchivoInsolitoSoundtrack(22050);
      const blob = new Blob([bundle.wavBuffer], { type: 'audio/wav' });
      attachAudioBufferAndBlob(blob, bundle.envelope, bundle.label);
    } finally {
      setAudioLoading(false);
    }
  }, [attachAudioBufferAndBlob]);

  const romanAudioLoadingRef = useRef(false);
  const attachRomanSoapMasterAudio = useCallback(async () => {
    if (romanAudioLoadingRef.current) return;
    romanAudioLoadingRef.current = true;
    setAudioLoading(true);
    setAudioError(null);
    const urls = [publicAssetUrl('/renders/imperio_romano_jabon_audio.mp3')];
    try {
      let blob: Blob | null = null;
      for (const u of urls) {
        try {
          const resp = await fetch(u);
          if (resp.ok) {
            blob = await resp.blob();
            break;
          }
        } catch {
          // Try fallback audio URL
        }
      }
      if (!blob) {
        throw new Error('No se encontró el audio maestro integrado.');
      }
      const arrayBuffer = await blob.arrayBuffer();
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      try {
        const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
        const mono = mixAudioBufferToMono(decoded);
        const track = extractAudioEnvelope(mono, decoded.sampleRate);
        attachAudioBufferAndBlob(
          blob,
          track,
          'Audio Maestro · El Imperio Romano y el Jabón (32.76 s)'
        );
      } finally {
        await ctx.close().catch(() => {});
      }
    } catch {
      setAudioError('No se pudo cargar el audio maestro integrado del cortometraje.');
    } finally {
      romanAudioLoadingRef.current = false;
      setAudioLoading(false);
    }
  }, [attachAudioBufferAndBlob]);

  const startPlaybackFrom = useCallback((startTimeSec: number) => {
    const track = audioTrackRef.current;
    if (!track || track.durationSec <= 0) return;

    const clampedStart = startTimeSec >= track.durationSec - 0.04 ? 0 : Math.max(0, startTimeSec);
    const el = audioElementRef.current;
    fallbackClockRef.current = {
      active: false,
      startedAtMs: performance.now(),
      baseTimeSec: clampedStart,
    };

    audioLipSyncRef.current.isPlaying = true;
    setAudioTime(clampedStart);
    setAudioPlaying(true);
    setAudioSeekNonce((n) => n + 1);

    if (el) {
      try {
        el.currentTime = clampedStart;
      } catch {
        // Ignore seek error before readyState
      }
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // If browser/headless environment blocks audible playback, keep deterministic lip-sync clock running
          if (audioLipSyncRef.current.isPlaying) {
            fallbackClockRef.current = {
              active: true,
              startedAtMs: performance.now(),
              baseTimeSec: clampedStart,
            };
          }
        });
      }
    } else {
      fallbackClockRef.current = {
        active: true,
        startedAtMs: performance.now(),
        baseTimeSec: clampedStart,
      };
    }
  }, []);

  const handleToggleAudioPlay = useCallback(() => {
    if (!audioTrackRef.current) return;
    if (audioPlaying) {
      stopAudioPlayback(false);
    } else {
      startPlaybackFrom(audioTime);
    }
  }, [audioPlaying, audioTime, startPlaybackFrom, stopAudioPlayback]);

  const handleRestartAudio = useCallback(() => {
    if (!audioTrackRef.current) return;
    if (audioPlaying) {
      startPlaybackFrom(0);
    } else {
      stopAudioPlayback(true);
    }
  }, [audioPlaying, startPlaybackFrom, stopAudioPlayback]);

  const handleSeekAudio = useCallback(
    (nextTimeSec: number) => {
      const track = audioTrackRef.current;
      if (!track) return;
      const clamped = Math.max(0, Math.min(track.durationSec, nextTimeSec));
      const el = audioElementRef.current;
      if (el) {
        try {
          el.currentTime = clamped;
        } catch {
          // Ignore seek errors
        }
      }
      fallbackClockRef.current = {
        active: fallbackClockRef.current.active && audioPlaying,
        startedAtMs: performance.now(),
        baseTimeSec: clamped,
      };
      setAudioTime(clamped);
      const env = sampleAudioEnvelopeAtTime(track, clamped);
      setLiveAudioLevel(audioPlaying ? env.amplitude : 0);
      setAudioSeekNonce((n) => n + 1);
    },
    [audioPlaying]
  );

  // Objetos Library state (Escritorio y router + Carretera y red)
  const [activePropCategory, setActivePropCategory] =
    useState<PropCategoryId>('escritorio_router');
  const [activeProp, setActiveProp] = useState<PropId>('escritorio_armado');
  const lastPropByCategoryRef = useRef<Record<PropCategoryId, PropId>>({
    escritorio_router: 'escritorio_armado',
    carretera_red: 'trafico_embotellamiento',
    arquitectura_historica: 'columna_romana',
    construccion_historica: 'grua_romana',
    comercio_cotidiano: 'barra_jabon',
  });
  const [propRequestNonce, setPropRequestNonce] = useState(0);

  // Desk & Router controls state
  const [monitorScreenMode, setMonitorScreenMode] = useState<MonitorScreenMode>('videocall');
  const [monitorCustomImageUrl, setMonitorCustomImageUrl] = useState<string | null>(null);
  const [routerLeds, setRouterLeds] = useState<RouterLedMap>(createDefaultRouterLeds);

  // Road & Network controls state
  const [carColor, setCarColor] = useState<string>('#f97316');
  const [pickupColor, setPickupColor] = useState<string>('#0ea5e9');
  const [packetColor, setPacketColor] = useState<string>('#f97316');
  const [trafficMode, setTrafficMode] = useState<TrafficMode>('fluido');
  const [simPlaying, setSimPlaying] = useState<boolean>(true);
  const [simResetNonce, setSimResetNonce] = useState<number>(0);

  // ANIMA Connected House scenario state
  const initialHouseSpot = getPedroHouseSpot('sala');
  const [houseView, setHouseView] = useState<HouseViewId>('full');
  const [houseViewRequestNonce, setHouseViewRequestNonce] = useState(0);
  const [houseShowRoof, setHouseShowRoof] = useState(false);
  const [houseDoors, setHouseDoors] = useState<HouseDoorOpenStates>({
    bedroom: true,
    patio: true,
  });
  const [houseNight, setHouseNight] = useState(false);
  const [pedroHouseVisible, setPedroHouseVisible] = useState(true);
  const [pedroHouseRoom, setPedroHouseRoom] = useState<HouseRoomId>(initialHouseSpot.room);
  const [pedroHousePos, setPedroHousePos] = useState<HousePoint2D>({
    x: initialHouseSpot.x,
    z: initialHouseSpot.z,
  });
  const [pedroHouseY, setPedroHouseY] = useState<number>(0);
  const [pedroHouseYaw, setPedroHouseYaw] = useState<number>(initialHouseSpot.yaw);
  const [houseCompanions, setHouseCompanions] = useState<HouseCompanionsMap>(
    createInitialHouseCompanions
  );
  const [houseCompanionsOpen, setHouseCompanionsOpen] = useState(false);

  // ANIMA El Último Tren scenario state
  const initialTrainSpot = getPedroTrainSpot('vias');
  const [trainView, setTrainView] = useState<TrainViewId>('exterior');
  const [trainViewRequestNonce, setTrainViewRequestNonce] = useState(0);
  const [pedroTrainVisible, setPedroTrainVisible] = useState(true);
  const [pedroTrainSpot, setPedroTrainSpot] = useState<TrainPedroSpotId>(initialTrainSpot.id);
  const [pedroTrainPos, setPedroTrainPos] = useState<{ x: number; y: number; z: number }>({
    x: initialTrainSpot.x,
    y: initialTrainSpot.y,
    z: initialTrainSpot.z,
  });
  const [pedroTrainYaw, setPedroTrainYaw] = useState<number>(initialTrainSpot.yaw);
  const [trainGroups, setTrainGroups] = useState<Record<TrainGroupId, boolean>>(
    createDefaultTrainGroupVisibility
  );
  const [trainBirds, setTrainBirds] = useState<Record<string, TrainBirdPlacement>>({});
  const [trainGroupsDrawerOpen, setTrainGroupsDrawerOpen] = useState(false);

  // Scene Editor («Editar escena») state
  const [sceneEditMode, setSceneEditMode] = useState(false);
  const [sceneEditorPanelExpanded, setSceneEditorPanelExpanded] = useState(true);
  const [placedObjects, setPlacedObjects] = useState<ScenePlacedObject[]>([]);
  const [selectedSceneElementId, setSelectedSceneElementId] = useState<SceneSelectionId>('pedro');
  const [surfacePickMode, setSurfacePickMode] = useState(false);
  const [undoStack, setUndoStack] = useState<SceneUndoSnapshot[]>([]);
  const [focusSelectionNonce, setFocusSelectionNonce] = useState(0);
  const nextPlacedIdRef = useRef(1);
  const cameraTargetQueryRef = useRef<() => { x: number; y: number; z: number }>(() => ({
    x: 0,
    y: 0,
    z: 0,
  }));

  // ANIMA Characters showcase state (Elena, Daniel, Leo, Rosa, Gato, Perro + custom humans, animals & birds)
  const [customCharacters, setCustomCharacters] = useState<CharacterConfig[]>(() =>
    loadCustomCharacters()
  );
  const [customBirds, setCustomBirds] = useState<BirdConfig[]>(() =>
    loadRawBirdsFromStorage()
      .map((raw) => normalizeBirdConfig(raw))
      .filter((b): b is BirdConfig => b !== null)
  );
  const [customAnimals, setCustomAnimals] = useState<AnimalConfig[]>(() => {
    const loadedAnimals = loadCustomAnimals(normalizeAnimalConfig);
    const loadedHumans = loadCustomCharacters();
    const loadedBirds = loadRawBirdsFromStorage()
      .map((raw) => normalizeBirdConfig(raw))
      .filter((b): b is BirdConfig => b !== null);
    const loadedHerps = loadInitialCustomHerps();
    const loadedAquatic = loadInitialCustomAquatic();
    const loadedArthropods = loadInitialCustomArthropods();
    const loadedCreatures = loadInitialCustomCreatures();
    syncCustomCharactersRegistry([
      ...loadedHumans.map(characterConfigToDescriptor),
      ...loadedAnimals.map(buildAnimalDescriptor),
      ...loadedBirds.map(buildBirdDescriptor),
      ...loadedHerps.reptiles.map(buildReptileDescriptor),
      ...loadedHerps.amphibians.map(buildAmphibianDescriptor),
      ...loadedAquatic.map(buildAquaticDescriptor),
      ...loadedArthropods.map(buildArthropodDescriptor),
      ...loadedCreatures.map(buildCreatureDescriptor),
    ]);
    return loadedAnimals;
  });
  const [customCharactersRevision, setCustomCharactersRevision] = useState(0);

  const [activeAnimaCharacter, setActiveAnimaCharacter] =
    useState<AnimaCharacterId>('elena-adult-f');
  const [activeAnimaAction, setActiveAnimaAction] = useState<AnimaActionId>('idle');
  const [animaOutline, setAnimaOutline] = useState(true);
  const [animaAnimPlaying, setAnimaAnimPlaying] = useState(true);
  const [animaRecenterNonce, setAnimaRecenterNonce] = useState(0);

  // Character Creator («Creador de personajes — Fase 1») state
  const [creatorDraft, setCreatorDraft] = useState<CharacterConfig>(() =>
    createCharacterConfigFromTemplate('hombre_adulto')
  );
  const [creatorUndoStack, setCreatorUndoStack] = useState<CharacterConfig[]>([]);
  const [creatorRedoStack, setCreatorRedoStack] = useState<CharacterConfig[]>([]);
  const [creatorCameraView, setCreatorCameraView] = useState<CreatorCameraViewId>('frontal');
  const [creatorCameraNonce, setCreatorCameraNonce] = useState(0);
  const [creatorAction, setCreatorAction] = useState<AnimaActionId>('idle');
  const [creatorAnimPlaying, setCreatorAnimPlaying] = useState(true);
  const [creatorOutline, setCreatorOutline] = useState(true);
  const [creatorHasUnsaved, setCreatorHasUnsaved] = useState(false);
  const [creatorStatus, setCreatorStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Animal Creator («Creador de animales — Fase 1: Mamíferos cuadrúpedos + Aves») state
  const [animalCreatorMode, setAnimalCreatorMode] = useState<AnimalCreatorMode>(() => {
    if (typeof window !== 'undefined') {
      const modeParam = new URLSearchParams(window.location.search).get('mode');
      if (modeParam === 'birds' || modeParam === 'aves') return 'birds';
      if (modeParam === 'herps' || modeParam === 'reptiles' || modeParam === 'anfibios') {
        return 'herps';
      }
      if (modeParam === 'aquatic' || modeParam === 'acuatico' || modeParam === 'peces') {
        return 'aquatic';
      }
      if (modeParam === 'arthropods' || modeParam === 'artropodos' || modeParam === 'insectos') {
        return 'arthropods';
      }
    }
    return 'mammals';
  });
  const [animalDraft, setAnimalDraft] = useState<AnimalConfig>(() =>
    createAnimalConfigFromSpecies('gato', { breedId: 'gato_atigrado' })
  );
  const [animalUndoStack, setAnimalUndoStack] = useState<AnimalConfig[]>([]);
  const [animalRedoStack, setAnimalRedoStack] = useState<AnimalConfig[]>([]);
  const [animalCameraView, setAnimalCameraView] = useState<AnimalCameraViewId>('lateral');
  const [animalCameraNonce, setAnimalCameraNonce] = useState(0);
  const [animalAnimation, setAnimalAnimation] = useState<AnimalAnimationId>('reposo');
  const [animalAnimPlaying, setAnimalAnimPlaying] = useState(true);
  const [animalOutline, setAnimalOutline] = useState(true);
  const [animalHasUnsaved, setAnimalHasUnsaved] = useState(false);
  const [animalStatus, setAnimalStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Bird Creator («Creador de aves — Fase 1») state
  const [birdDraft, setBirdDraft] = useState<BirdConfig>(() =>
    createDefaultBirdConfig('guacamaya_roja')
  );
  const [birdUndoStack, setBirdUndoStack] = useState<BirdConfig[]>([]);
  const [birdRedoStack, setBirdRedoStack] = useState<BirdConfig[]>([]);
  const [birdCameraView, setBirdCameraView] = useState<BirdCameraViewId>('tres_cuartos');
  const [birdCameraNonce, setBirdCameraNonce] = useState(0);
  const [birdAnimation, setBirdAnimation] = useState<BirdAnimationId>('reposo');
  const [birdAnimPlaying, setBirdAnimPlaying] = useState(true);
  const [birdOutline, setBirdOutline] = useState(true);
  const [birdHasUnsaved, setBirdHasUnsaved] = useState(false);
  const [birdStatus, setBirdStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Vestidor («Creador de personajes — Fase 3: Vestuario profesional y equipamiento») state
  const [pedroOutfit, setPedroOutfit] = useState<OutfitConfig | null>(() => loadPedroOutfit());
  const [builtInOutfits, setBuiltInOutfits] = useState<Record<string, OutfitConfig | null>>(() =>
    loadBuiltInOutfits()
  );
  const [savedOutfits, setSavedOutfits] = useState<OutfitConfig[]>(() => loadSavedOutfits());
  const [vestidorTargetId, setVestidorTargetId] = useState<'pedro' | string>('pedro');
  const [vestidorCameraView, setVestidorCameraView] = useState<CreatorCameraViewId>('frontal');
  const [vestidorCameraNonce, setVestidorCameraNonce] = useState(0);
  const [vestidorAction, setVestidorAction] = useState<AnimaActionId>('idle');
  const [vestidorAnimPlaying, setVestidorAnimPlaying] = useState(true);
  const [vestidorStatus, setVestidorStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Historical Civilization Expansion Vol. 01 (Roma & Constantinopla + Baño Moderno) state
  const [historicalStudioState, setHistoricalStudioState] =
    useState<HistoricalCivilizationStudioState>(() => createDefaultHistoricalStudioState());
  const [bathroomCamera, setBathroomCamera] = useState<BathroomCameraId>('general');
  const [selectedArchetypeId, setSelectedArchetypeId] =
    useState<HistoricalCharacterArchetypeId>('legionario_romano');
  const [selectedHistoricalActorId, setSelectedHistoricalActorId] =
    useState<string>('daniel');
  const [activeHistoricalAction, setActiveHistoricalAction] =
    useState<HistoricalAnimationId>('marchar_escudo');
  const [historicalActionPlaying, setHistoricalActionPlaying] = useState(true);
  const [historicalCameraNonce, setHistoricalCameraNonce] = useState(0);
  const [tradeRouteNetwork, setTradeRouteNetwork] = useState<TradeRouteNetwork>(() =>
    createDefaultTradeRouteNetwork()
  );
  const [tradeMapModalOpen, setTradeMapModalOpen] = useState(false);
  const animaExportBridgeRef = useRef<(() => void) | null>(null);

  const isHeadlessCaptureMode = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const sp = new URLSearchParams(window.location.search);
    return sp.get('capture') === '1' || sp.get('renderMode') === '1';
  }, []);

  const isNarrativeRenderMode = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('renderMode') === '1';
  }, []);

  const [finishedProductionOpen, setFinishedProductionOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const sp = new URLSearchParams(window.location.search);
    return sp.get('overlay') === '1';
  });

  const initialMicroDemoId = useMemo<MicroDemoId>(() => {
    if (typeof window === 'undefined') return 'demo_a_despertar';
    const sp = new URLSearchParams(window.location.search);
    const d = (sp.get('microdemo') || sp.get('demo') || '').toLowerCase();
    const map: Record<string, MicroDemoId> = {
      a: 'demo_a_despertar',
      demo_a: 'demo_a_despertar',
      b: 'demo_b_caida',
      demo_b: 'demo_b_caida',
      c: 'demo_c_gota',
      demo_c: 'demo_c_gota',
      d: 'demo_d_hormiga',
      demo_d: 'demo_d_hormiga',
      e: 'demo_e_bosque_hierba',
      demo_e: 'demo_e_bosque_hierba',
      f: 'demo_f_arana',
      demo_f: 'demo_f_arana',
    };
    return map[d] ?? 'demo_a_despertar';
  }, []);

  const initialSubtitleDemoId = useMemo<SubtitleDemoId>(() => {
    if (typeof window === 'undefined') return 'demo_c_ciudad_nunca_duerme';
    const sp = new URLSearchParams(window.location.search);
    const d = (sp.get('subdemo') || sp.get('demo') || '').toLowerCase();
    const map: Record<string, SubtitleDemoId> = {
      a: 'demo_a_ciencia',
      demo_a: 'demo_a_ciencia',
      demo_a_ciencia: 'demo_a_ciencia',
      b: 'demo_b_sin_filtros',
      demo_b: 'demo_b_sin_filtros',
      demo_b_sin_filtros: 'demo_b_sin_filtros',
      demo_b_ciencia_sin_filtros: 'demo_b_sin_filtros',
      c: 'demo_c_ciudad_nunca_duerme',
      demo_c: 'demo_c_ciudad_nunca_duerme',
      demo_c_ciudad_nunca_duerme: 'demo_c_ciudad_nunca_duerme',
      d: 'demo_d_imperio_romano',
      demo_d: 'demo_d_imperio_romano',
      demo_d_imperio_romano: 'demo_d_imperio_romano',
      e: 'demo_e_karaoke',
      demo_e: 'demo_e_karaoke',
      demo_e_karaoke: 'demo_e_karaoke',
      demo_e_karaoke_dinamico: 'demo_e_karaoke',
      f: 'demo_f_hormiga',
      hormiga: 'demo_f_hormiga',
      demo_f_hormiga: 'demo_f_hormiga',
    };
    return map[d] ?? 'demo_f_hormiga';
  }, []);
  const [selectedSubtitleDemoId, setSelectedSubtitleDemoId] = useState<SubtitleDemoId>(
    initialSubtitleDemoId
  );
  const [launchMicroProduction, setLaunchMicroProduction] = useState(false);

  // Urban Narrative & Human Performance Expansion state
  const [narrativeProject, setNarrativeProject] = useState<UrbanNarrativeProject>(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const episodeParam = sp.get('episode')?.toLowerCase();
      if (episodeParam === 'la_ciudad_ep01' || episodeParam === 'ep01') {
        return createLaCiudadEp01Project();
      }
      const demoParam = sp.get('demo')?.toLowerCase();
      const demoMap: Record<string, UrbanNarrativeDemoId> = {
        a: 'demo_a_tres_madrugada',
        demo_a: 'demo_a_tres_madrugada',
        demo_a_tres_madrugada: 'demo_a_tres_madrugada',
        b: 'demo_b_ciudad_despierta',
        demo_b: 'demo_b_ciudad_despierta',
        demo_b_ciudad_despierta: 'demo_b_ciudad_despierta',
        c: 'demo_c_hospital',
        demo_c: 'demo_c_hospital',
        demo_c_hospital: 'demo_c_hospital',
        d: 'demo_d_algo_no_esta_bien',
        demo_d: 'demo_d_algo_no_esta_bien',
        demo_d_algo_no_esta_bien: 'demo_d_algo_no_esta_bien',
        e: 'demo_e_misma_ciudad_estados',
        demo_e: 'demo_e_misma_ciudad_estados',
        demo_e_misma_ciudad_estados: 'demo_e_misma_ciudad_estados',
      };
      if (demoParam && demoMap[demoParam]) {
        return createUrbanNarrativeDemoProject(demoMap[demoParam]);
      }
    }
    return (
      loadNarrativeProjectsFromStorage()[0] ??
      createLaCiudadEp01Project()
    );
  });
  const [narrativeTimeSec, setNarrativeTimeSec] = useState(0);
  const [narrativePlaying, setNarrativePlaying] = useState(false);
  const [narrativeCameraFollow, setNarrativeCameraFollow] = useState(true);
  const [narrativeBrainMode, setNarrativeBrainMode] = useState<BrainVisualModeId>('ciclo_circadiano');
  const [narrativeBrainSymbolic, setNarrativeBrainSymbolic] = useState(true);
  const [narrativeBrainTransition, setNarrativeBrainTransition] = useState(0.7);
  const [narrativeSecondaryExpr, setNarrativeSecondaryExpr] = useState<ExpressionMixEntry | null>(
    null
  );
  const narrativeViewportRef = useRef<UrbanNarrativeViewportHandle | null>(null);
  const ep01AudioRef = useRef<HTMLAudioElement | null>(null);

  // Synchronize Ep01 master audio (IMG_9653.mp3) with interactive Narrative playback
  useEffect(() => {
    if (isNarrativeRenderMode) return;
    if (activeSection !== 'narrativa' || narrativeProject.id !== LA_CIUDAD_EP01_ID) {
      if (ep01AudioRef.current) {
        ep01AudioRef.current.pause();
      }
      return;
    }
    if (!ep01AudioRef.current) {
      const a = new Audio(LA_CIUDAD_EP01_AUDIO_URL);
      a.preload = 'auto';
      ep01AudioRef.current = a;
    }
    const audio = ep01AudioRef.current;
    if (narrativePlaying) {
      if (narrativeTimeSec < 73.7) {
        if (Math.abs(audio.currentTime - narrativeTimeSec) > 0.28) {
          try {
            audio.currentTime = narrativeTimeSec;
          } catch {
            // ignore before metadata
          }
        }
        void audio.play().catch(() => {});
      }
    } else {
      audio.pause();
    }
  }, [activeSection, narrativeProject.id, narrativePlaying, isNarrativeRenderMode]);

  const handleSeekNarrativeTime = useCallback((sec: number) => {
    setNarrativeTimeSec(sec);
    const audio = ep01AudioRef.current;
    if (audio && narrativeProject.id === LA_CIUDAD_EP01_ID) {
      try {
        audio.currentTime = Math.max(0, Math.min(73.75, sec));
      } catch {
        // ignore seek before ready
      }
    }
  }, [narrativeProject.id]);

  const handleSelectNarrativeDemo = useCallback((demoId: UrbanNarrativeDemoId) => {
    setNarrativePlaying(false);
    setNarrativeTimeSec(0);
    setNarrativeCameraFollow(true);
    setNarrativeProject(createUrbanNarrativeDemoProject(demoId));
  }, []);

  const handleSelectEpisode01 = useCallback(() => {
    setNarrativePlaying(false);
    setNarrativeTimeSec(0);
    setNarrativeCameraFollow(true);
    setNarrativeProject(createLaCiudadEp01Project());
  }, []);

  const handleRecenterNarrativeCamera = useCallback(() => {
    setNarrativeCameraFollow(true);
    narrativeViewportRef.current?.resetCameraToActiveScene();
  }, []);

  const handleChangeNarrativeBrainConfig = useCallback(
    (next: { mode: BrainVisualModeId; symbolicVisible: boolean; headTransition: number }) => {
      setNarrativeBrainMode(next.mode);
      setNarrativeBrainSymbolic(next.symbolicVisible);
      setNarrativeBrainTransition(next.headTransition);
    },
    []
  );

  // Video Studio («Estudio de Video») state
  const [videoProject, setVideoProject] = useState<VideoProject>(() => {
    if (typeof window !== 'undefined') {
      const presetParam = new URLSearchParams(window.location.search).get('preset');
      if (presetParam === 'corto_tren_15s') {
        return createFeaturedShort15sProject();
      }
      if (presetParam === 'imperio_romano_jabon') {
        return createHistoricalComedy9x16Project();
      }
    }
    const stored = loadVideoProject();
    if (stored) {
      // Seamlessly upgrade legacy 720p pre-refinement Roman Soap saved project to the redesigned 1080p cut
      if (
        stored.shots[0]?.id === 'roma-p01' &&
        stored.shots[0]?.label === 'P01 · Baño cotidiano (Daniel frente al lavabo)'
      ) {
        return createHistoricalComedy9x16Project();
      }
      return stored;
    }
    return createHistoricalComedy9x16Project();
  });
  const [videoSelectedShotIndex, setVideoSelectedShotIndex] = useState(0);
  const [videoPlayheadSec, setVideoPlayheadSec] = useState(0);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoFadeAlpha, setVideoFadeAlpha] = useState(0);
  const [videoIsExporting, setVideoIsExporting] = useState(false);
  const [videoExportProgress, setVideoExportProgress] = useState<VideoExportProgress | null>(null);
  const [videoExportError, setVideoExportError] = useState<string | null>(null);
  const [videoExportAudioBlocked, setVideoExportAudioBlocked] = useState(false);
  const [videoExportResult, setVideoExportResult] = useState<VideoExportResult | null>(null);
  const [videoStatus, setVideoStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const videoBridgeRef = useRef<VideoViewportBridge | null>(null);
  const videoExportAbortRef = useRef<AbortController | null>(null);
  const videoPlayheadRef = useRef(0);
  videoPlayheadRef.current = videoPlayheadSec;

  useEffect(() => {
    saveVideoProject(videoProject);
  }, [videoProject]);

  // Ensure direct launch or transition into Video Studio immediately syncs frame 0 world, camera & labels
  const videoProjectLatestRef = useRef(videoProject);
  videoProjectLatestRef.current = videoProject;
  useEffect(() => {
    if (activeSection !== 'video') return;
    // Auto-attach bundled audio without manual import when opening featured projects
    if (!audioTrackRef.current) {
      if (videoProjectLatestRef.current.shots[0]?.id === 'roma-p01') {
        void attachRomanSoapMasterAudio();
      } else if (videoProjectLatestRef.current.shots[0]?.id === 'short15-1') {
        attachProceduralShortSoundtrack();
      }
    }
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      const frame = evaluateTimelineAtTime(
        videoProjectLatestRef.current,
        videoPlayheadRef.current
      );
      videoBridgeRef.current?.applyTimelineFrame(frame, false);
      setVideoFadeAlpha(frame.fadeToBlackAlpha);
      raf2 = window.requestAnimationFrame(() => {
        const frame2 = evaluateTimelineAtTime(
          videoProjectLatestRef.current,
          videoPlayheadRef.current
        );
        videoBridgeRef.current?.applyTimelineFrame(frame2, false);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [activeSection]);

  useEffect(() => {
    return () => {
      videoExportAbortRef.current?.abort();
      if (videoExportResult) {
        URL.revokeObjectURL(videoExportResult.url);
      }
    };
  }, [videoExportResult]);

  // Facial Animation Lab («Laboratorio de animación facial — Facial Animation Engine 1.0»)
  const facialLab = useFacialLabController(customCharacters, activeSection === 'laboratorio');
  const flightLab = useFlightLabController(customBirds);
  const locomotionLab = useLocomotionLabController(customCharacters);

  // Optional direct URL preset launcher (?section=locomocion&locoPreset=...)
  const locoPresetAppliedRef = useRef(false);
  useEffect(() => {
    if (locoPresetAppliedRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const presetId = params.get('locoPreset');
    if (presetId) {
      const found = LOCOMOTION_VALIDATION_PRESETS.find((p) => p.id === presetId);
      if (found) {
        locomotionLab.applyValidationPreset(found);
      }
    }
    locoPresetAppliedRef.current = true;
  }, [locomotionLab]);

  // Aquatic Life Engine 1.0 («Vida acuática»), Arthropod Engine 1.0 («Artrópodos») & Creature Engine 1.0 («Criaturas»)
  const aquaticCustomRef = useRef<readonly AquaticConfig[]>(loadInitialCustomAquatic());
  const arthropodCustomRef = useRef<readonly ArthropodConfig[]>(loadInitialCustomArthropods());
  const creatureCustomRef = useRef<readonly CreatureConfig[]>(loadInitialCustomCreatures());
  const herpCustomRef = useRef<{
    reptiles: readonly ReptileConfig[];
    amphibians: readonly AmphibianConfig[];
  }>(loadInitialCustomHerps());

  // Reptile & Amphibian Engine 1.0 («Reptiles y anfibios»)
  const herpCreator = useHerpCreatorController(
    useCallback(
      (nextReptiles: readonly ReptileConfig[], nextAmphibians: readonly AmphibianConfig[]) => {
        herpCustomRef.current = { reptiles: nextReptiles, amphibians: nextAmphibians };
        syncCustomCharactersRegistry([
          ...customCharacters.map(characterConfigToDescriptor),
          ...customAnimals.map(buildAnimalDescriptor),
          ...customBirds.map(buildBirdDescriptor),
          ...nextReptiles.map(buildReptileDescriptor),
          ...nextAmphibians.map(buildAmphibianDescriptor),
          ...aquaticCustomRef.current.map(buildAquaticDescriptor),
          ...arthropodCustomRef.current.map(buildArthropodDescriptor),
          ...creatureCustomRef.current.map(buildCreatureDescriptor),
        ]);
        setCustomCharactersRevision((r) => r + 1);
      },
      [customCharacters, customAnimals, customBirds]
    )
  );

  const aquaticCreator = useAquaticCreatorController(
    useCallback(
      (nextAquatic: readonly AquaticConfig[]) => {
        aquaticCustomRef.current = nextAquatic;
        syncCustomCharactersRegistry([
          ...customCharacters.map(characterConfigToDescriptor),
          ...customAnimals.map(buildAnimalDescriptor),
          ...customBirds.map(buildBirdDescriptor),
          ...herpCustomRef.current.reptiles.map(buildReptileDescriptor),
          ...herpCustomRef.current.amphibians.map(buildAmphibianDescriptor),
          ...nextAquatic.map(buildAquaticDescriptor),
          ...arthropodCustomRef.current.map(buildArthropodDescriptor),
          ...creatureCustomRef.current.map(buildCreatureDescriptor),
        ]);
        setCustomCharactersRevision((r) => r + 1);
      },
      [customCharacters, customAnimals, customBirds]
    )
  );

  const arthropodCreator = useArthropodCreatorController(
    useCallback(
      (nextArthropods: readonly ArthropodConfig[]) => {
        arthropodCustomRef.current = nextArthropods;
        syncCustomCharactersRegistry([
          ...customCharacters.map(characterConfigToDescriptor),
          ...customAnimals.map(buildAnimalDescriptor),
          ...customBirds.map(buildBirdDescriptor),
          ...herpCustomRef.current.reptiles.map(buildReptileDescriptor),
          ...herpCustomRef.current.amphibians.map(buildAmphibianDescriptor),
          ...aquaticCustomRef.current.map(buildAquaticDescriptor),
          ...nextArthropods.map(buildArthropodDescriptor),
          ...creatureCustomRef.current.map(buildCreatureDescriptor),
        ]);
        setCustomCharactersRevision((r) => r + 1);
      },
      [customCharacters, customAnimals, customBirds]
    )
  );

  const creatureCreator = useCreatureCreatorController(
    customCharacters,
    useCallback(
      (nextCreatures: readonly CreatureConfig[]) => {
        creatureCustomRef.current = nextCreatures;
        syncCustomCharactersRegistry([
          ...customCharacters.map(characterConfigToDescriptor),
          ...customAnimals.map(buildAnimalDescriptor),
          ...customBirds.map(buildBirdDescriptor),
          ...herpCustomRef.current.reptiles.map(buildReptileDescriptor),
          ...herpCustomRef.current.amphibians.map(buildAmphibianDescriptor),
          ...aquaticCustomRef.current.map(buildAquaticDescriptor),
          ...arthropodCustomRef.current.map(buildArthropodDescriptor),
          ...nextCreatures.map(buildCreatureDescriptor),
        ]);
        setCustomCharactersRevision((r) => r + 1);
      },
      [customCharacters, customAnimals, customBirds]
    )
  );

  const anatomyCustomHumans = useMemo(
    () =>
      customCharacters.map((c) => ({
        id: c.id,
        name: c.name,
        heightMeters: c.body.heightMeters,
        proportions: {
          height: c.body.heightMeters,
          shoulderWidth: c.body.shoulderWidth,
          hipWidth: c.body.hipWidth,
          headScale: c.body.headScale,
        },
        appearance: {
          skinColor: c.body.skinColor,
        },
        ageGroup: c.body.template,
      })),
    [customCharacters]
  );

  const anatomyLab = useAnatomyLabController(anatomyCustomHumans);
  const initialAnatomyWorkspaceTab = useMemo<AnatomyWorkspaceTab>(() => {
    if (typeof window === 'undefined') return 'humana';
    const params = new URLSearchParams(window.location.search);
    const sec = params.get('section');
    const mode = params.get('mode');
    if (sec === 'comparada' || mode === 'comparada' || mode === 'comparative') return 'comparada';
    if (sec === 'veterinaria' || mode === 'veterinaria' || mode === 'veterinary') return 'veterinaria';
    return 'humana';
  }, []);
  const veterinaryLab = useVeterinaryLabController(initialAnatomyWorkspaceTab);

  // Viewport comfort (compact mobile collapsible sheet + Clean Screen mode)
  const viewportProfile = useCompactViewport();
  const prevViewportProfileRef = useRef(viewportProfile);
  const [cleanScreen, setCleanScreen] = useState(false);
  const [dockExpanded, setDockExpanded] = useState<boolean>(() =>
    resolveInitialDockExpanded(readWindowViewportProfile().isCompact)
  );
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);

  useEffect(() => {
    const prev = prevViewportProfileRef.current;
    if (shouldAutoCollapseOnViewportChange(prev, viewportProfile)) {
      setDockExpanded(false);
      setSceneEditorPanelExpanded(false);
      setMobileToolsOpen(false);
    } else if (prev.isCompact && !viewportProfile.isCompact) {
      setDockExpanded(true);
      setMobileToolsOpen(false);
    }
    prevViewportProfileRef.current = viewportProfile;
  }, [viewportProfile]);

  const handleToggleCleanScreen = useCallback(() => {
    const next = applyCleanScreenTransition(!cleanScreen, {
      partsOpen,
      glbDrawerOpen,
      houseCompanionsOpen,
      trainGroupsDrawerOpen,
      mobileToolsOpen,
    });
    setCleanScreen(next.cleanScreen);
    setPartsOpen(next.drawers.partsOpen);
    setGlbDrawerOpen(next.drawers.glbDrawerOpen);
    setHouseCompanionsOpen(next.drawers.houseCompanionsOpen);
    setTrainGroupsDrawerOpen(next.drawers.trainGroupsDrawerOpen);
    setMobileToolsOpen(next.drawers.mobileToolsOpen);
  }, [
    cleanScreen,
    partsOpen,
    glbDrawerOpen,
    houseCompanionsOpen,
    trainGroupsDrawerOpen,
    mobileToolsOpen,
  ]);

  const handleToggleDockExpanded = useCallback(() => {
    const next = applyDockCollapseTransition(!dockExpanded, {
      partsOpen,
      glbDrawerOpen,
      houseCompanionsOpen,
      trainGroupsDrawerOpen,
      mobileToolsOpen,
    });
    setDockExpanded(next.dockExpanded);
    setHouseCompanionsOpen(next.drawers.houseCompanionsOpen);
    setTrainGroupsDrawerOpen(next.drawers.trainGroupsDrawerOpen);
    setMobileToolsOpen(next.drawers.mobileToolsOpen);
  }, [
    dockExpanded,
    partsOpen,
    glbDrawerOpen,
    houseCompanionsOpen,
    trainGroupsDrawerOpen,
    mobileToolsOpen,
  ]);

  const handleToggleMobileToolsOpen = useCallback(() => {
    setMobileToolsOpen((open) => !open);
  }, []);

  const handleCloseMobileTools = useCallback(() => {
    setMobileToolsOpen(false);
  }, []);

  const handleSelectSection = useCallback(
    (section: ViewerSection) => {
      if (activeSection === 'pedro') {
        lastPedroViewRef.current = activeView;
      }
      if (activeSection === 'video' && section !== 'video') {
        setVideoPlaying(false);
        setVideoFadeAlpha(0);
        if (audioElementRef.current) {
          audioElementRef.current.pause();
        }
      }
      if (activeSection === 'laboratorio' && section !== 'laboratorio') {
        facialLab.pauseAllActorAudio();
      }
      if (
        (section === 'objetos' ||
          section === 'personajes' ||
          section === 'creador' ||
          section === 'animales' ||
          section === 'laboratorio' ||
          section === 'historia') &&
        audioPlaying
      ) {
        stopAudioPlayback(false);
      }
      if (section === 'historia' && !isHistoricalScenarioId(activeScenario)) {
        setActiveScenario('constantinopla');
      } else if (section === 'casa' && isHistoricalScenarioId(activeScenario)) {
        setActiveScenario('casa');
      }
      setActiveSection(section);
      setPartsOpen(false);
      setHouseCompanionsOpen(false);
      setTrainGroupsDrawerOpen(false);
      setMobileToolsOpen(false);
      if (section !== 'casa') {
        setSceneEditMode(false);
        setSurfacePickMode(false);
      }
      if (
        section === 'objetos' ||
        section === 'personajes' ||
        section === 'creador' ||
        section === 'animales' ||
        section === 'laboratorio' ||
        section === 'historia' ||
        section === 'video'
      ) {
        setGlbDrawerOpen(false);
      }
      setIsFreeOrbit(false);
      if (section === 'video') {
        window.requestAnimationFrame(() => {
          const frame = evaluateTimelineAtTime(videoProject, videoPlayheadRef.current);
          videoBridgeRef.current?.applyTimelineFrame(frame, false);
          setVideoFadeAlpha(frame.fadeToBlackAlpha);
        });
      } else if (section === 'historia') {
        setHistoricalCameraNonce((n) => n + 1);
      } else if (section === 'cara_voz') {
        setActiveView('primer_plano');
        setViewRequestNonce((n) => n + 1);
      } else if (section === 'pedro') {
        const restoreView =
          lastPedroViewRef.current === 'primer_plano_34' ? 'frente' : lastPedroViewRef.current;
        setActiveView(restoreView);
        setViewRequestNonce((n) => n + 1);
      }
    },
    [activeSection, activeScenario, activeView, audioPlaying, stopAudioPlayback, videoProject, facialLab]
  );

  const handleSelectView = useCallback((viewId: CameraViewId) => {
    setActiveView(viewId);
    setIsFreeOrbit(false);
    setViewRequestNonce((n) => n + 1);
  }, []);

  const handleSelectPose = useCallback((poseId: PedroPoseId) => {
    setActivePose(poseId);
  }, []);

  const handleSelectExpression = useCallback((expressionId: FacialExpressionId) => {
    setActiveExpression(expressionId);
  }, []);

  const handleSelectViseme = useCallback((visemeId: MouthVisemeId) => {
    setManualOverrides((prev) => {
      if (visemeId === 'manual') {
        return { ...prev, viseme: 'manual', jawOpen: 0 };
      }
      return {
        ...prev,
        viseme: visemeId,
        jawOpen: MOUTH_VISEME_PRESETS[visemeId].mouth.jawOpen,
      };
    });
  }, []);

  const handleUpdateManualOverrides = useCallback((patch: Partial<ManualFacialOverrides>) => {
    setManualOverrides((prev) => ({
      ...prev,
      ...patch,
    }));
  }, []);

  const handleTriggerBlink = useCallback(() => {
    setBlinkNonce((n) => n + 1);
  }, []);

  const handleResetFace = useCallback(() => {
    stopAudioPlayback(false);
    setActiveExpression('neutral');
    setManualOverrides(createDefaultManualOverrides());
  }, [stopAudioPlayback]);

  const handleUserOrbit = useCallback(() => {
    setIsFreeOrbit(true);
    setMobileToolsOpen(false);
  }, []);

  const handleModelMetrics = useCallback((metrics: { height: number; wingspan: number }) => {
    setModelHeight(metrics.height);
  }, []);

  const handleTogglePart = useCallback((partId: PedroPartId) => {
    setPartVisibility((prev) => ({
      ...prev,
      [partId]: !prev[partId],
    }));
  }, []);

  const handleShowAllParts = useCallback(() => {
    setPartVisibility(createDefaultPartVisibility());
  }, []);

  const handleSelectPropCategory = useCallback((categoryId: PropCategoryId) => {
    setActivePropCategory(categoryId);
    const nextProp =
      lastPropByCategoryRef.current[categoryId] ?? PROP_CATEGORIES[categoryId].defaultPropId;
    setActiveProp(nextProp);
    setIsFreeOrbit(false);
    setPropRequestNonce((n) => n + 1);
  }, []);

  const handleSelectProp = useCallback((propId: PropId) => {
    const category = PROP_CATALOG[propId].category;
    lastPropByCategoryRef.current[category] = propId;
    setActivePropCategory(category);
    setActiveProp(propId);
    setIsFreeOrbit(false);
    setPropRequestNonce((n) => n + 1);
  }, []);

  const handleRecenterProp = useCallback(() => {
    setIsFreeOrbit(false);
    setPropRequestNonce((n) => n + 1);
  }, []);

  const handleUploadMonitorTexture = useCallback((url: string) => {
    setMonitorCustomImageUrl(url);
    setMonitorScreenMode('videocall');
  }, []);

  const handleResetMonitorTexture = useCallback(() => {
    setMonitorCustomImageUrl(null);
    setMonitorScreenMode('videocall');
  }, []);

  const handleChangeRouterLed = useCallback(
    (ledId: RouterLedId, patch: Partial<RouterLedState>) => {
      setRouterLeds((prev) => updateSingleRouterLed(prev, ledId, patch));
    },
    []
  );

  const handleChangeTrafficMode = useCallback((mode: TrafficMode) => {
    setTrafficMode(mode);
    setSimPlaying(true);
  }, []);

  const handleToggleSimPlaying = useCallback(() => {
    setSimPlaying((p) => !p);
  }, []);

  const handleResetSim = useCallback(() => {
    setSimResetNonce((n) => n + 1);
  }, []);

  const handleSelectHouseView = useCallback((viewId: HouseViewId) => {
    setHouseView(viewId);
    setHouseShowRoof(viewId === 'exterior');
    setIsFreeOrbit(false);
    setHouseViewRequestNonce((n) => n + 1);
  }, []);

  const handleRecenterHouse = useCallback(() => {
    setIsFreeOrbit(false);
    setHouseViewRequestNonce((n) => n + 1);
  }, []);

  const handleToggleHouseRoof = useCallback(() => {
    setHouseShowRoof((prev) => !prev);
  }, []);

  const handleToggleHouseDoor = useCallback((doorId: HouseDoorId) => {
    setHouseDoors((prev) => ({
      ...prev,
      [doorId]: !prev[doorId],
    }));
  }, []);

  const handleToggleHouseNight = useCallback(() => {
    setHouseNight((prev) => !prev);
  }, []);

  const handlePlacePedroInRoom = useCallback(
    (roomId: HouseRoomId) => {
      const spot = getPedroHouseSpot(roomId);
      setPedroHouseVisible(true);
      setPedroHouseRoom(spot.room);
      setPedroHousePos({ x: spot.x, z: spot.z });
      setPedroHouseY(0);
      setPedroHouseYaw(spot.yaw);

      // If currently isolating a different room that hides the destination room, switch camera there
      if (isHouseRoomView(houseView) && !isHouseRoomVisible(spot.room, 'room', houseView)) {
        setHouseView(spot.room);
        setIsFreeOrbit(false);
        setHouseViewRequestNonce((n) => n + 1);
      }
    },
    [houseView]
  );

  const handleHouseFloorPlace = useCallback((pos: HousePoint2D, room: HouseRoomId) => {
    setPedroHouseVisible(true);
    setPedroHousePos(pos);
    setPedroHouseY(0);
    setPedroHouseRoom(room);
  }, []);

  const handleTogglePedroHouseVisible = useCallback(() => {
    setPedroHouseVisible((prev) => !prev);
  }, []);

  const handleRotatePedroInHouse = useCallback(() => {
    setPedroHouseYaw((prev) => prev + Math.PI / 4);
  }, []);

  const handleToggleHouseCompanionsOpen = useCallback(() => {
    setHouseCompanionsOpen((open) => {
      const next = !open;
      if (next) {
        setPartsOpen(false);
        setGlbDrawerOpen(false);
      }
      return next;
    });
  }, []);

  const handleToggleHouseCompanion = useCallback(
    (id: AnimaCharacterId) => {
      const birdMatch = customBirds.find((b) => b.id === id);
      const combinedCustomIds = [
        ...customCharacters.map((c) => c.id),
        ...customAnimals.map((a) => a.id),
        ...customBirds.map((b) => b.id),
        ...herpCreator.customReptiles.map((r) => r.id),
        ...herpCreator.customAmphibians.map((a) => a.id),
        ...aquaticCreator.customAquatic.map((aq) => aq.id),
        ...arthropodCreator.customArthropods.map((ar) => ar.id),
        ...creatureCreator.customCreatures.map((cr) => cr.id),
      ];
      const customIdx = Math.max(0, combinedCustomIds.indexOf(id));
      setHouseCompanions((prev) => {
        const existing = prev[id];
        if (existing) {
          return {
            ...prev,
            [id]: {
              ...existing,
              visible: !existing.visible,
            },
          };
        }
        if (birdMatch) {
          const sp = findBirdSpecies(birdMatch.species);
          const casaAnchors = getBirdAnchorsForScenario('casa');
          const defaultAnchor =
            (sp.canPerchOnBranch
              ? casaAnchors.find((a) => a.surface === 'rama')
              : casaAnchors.find((a) => a.surface === 'suelo')) ?? casaAnchors[0];
          return {
            ...prev,
            [id]: {
              visible: true,
              room: defaultAnchor.roomOrZone as HouseRoomId,
              x: defaultAnchor.position[0],
              y: defaultAnchor.position[1],
              z: defaultAnchor.position[2],
              yaw: defaultAnchor.yaw,
              action:
                defaultAnchor.surface === 'rama' || defaultAnchor.surface === 'percha'
                  ? 'sit'
                  : 'idle',
              perchAnchorId: defaultAnchor.id,
              perchSurface: defaultAnchor.surface,
            },
          };
        }
        const spot = getDefaultHouseCompanionSpot(id, customIdx);
        return {
          ...prev,
          [id]: {
            visible: true,
            room: spot.room,
            x: spot.x,
            z: spot.z,
            yaw: spot.yaw,
            action: resolveCharacterAction(id, spot.action),
          },
        };
      });
    },
    [
      customCharacters,
      customAnimals,
      customBirds,
      herpCreator.customReptiles,
      herpCreator.customAmphibians,
      aquaticCreator.customAquatic,
      arthropodCreator.customArthropods,
    ]
  );

  const handleSelectHouseBirdAnchor = useCallback(
    (id: AnimaCharacterId, anchorId: string) => {
      const anchor = findBirdScenarioAnchor(anchorId);
      if (!anchor || anchor.scenario !== 'casa') return;
      setHouseCompanions((prev) => {
        const current = prev[id];
        return {
          ...prev,
          [id]: {
            visible: current?.visible ?? true,
            room: anchor.roomOrZone as HouseRoomId,
            x: anchor.position[0],
            y: anchor.position[1],
            z: anchor.position[2],
            yaw: anchor.yaw,
            action:
              anchor.surface === 'rama' || anchor.surface === 'percha'
                ? 'sit'
                : current?.action === 'sit'
                  ? 'idle'
                  : current?.action ?? 'idle',
            perchAnchorId: anchor.id,
            perchSurface: anchor.surface,
          },
        };
      });
    },
    []
  );

  const handleToggleTrainBird = useCallback((birdId: string) => {
    const trainAnchors = getBirdAnchorsForScenario('ultimo_tren');
    setTrainBirds((prev) => {
      const existing = prev[birdId];
      if (existing) {
        return {
          ...prev,
          [birdId]: {
            ...existing,
            visible: !existing.visible,
          },
        };
      }
      return {
        ...prev,
        [birdId]: {
          visible: true,
          anchorId: trainAnchors[0].id,
        },
      };
    });
  }, []);

  const handleSelectTrainBirdAnchor = useCallback((birdId: string, anchorId: string) => {
    setTrainBirds((prev) => ({
      ...prev,
      [birdId]: {
        visible: prev[birdId]?.visible ?? true,
        anchorId,
      },
    }));
  }, []);

  const handleMoveHouseCompanionToRoom = useCallback(
    (id: AnimaCharacterId, room: HouseRoomId) => {
      const builtInIdx = ANIMA_CHARACTER_ORDER.indexOf(id as BuiltInAnimaCharacterId);
      const customIdx = customCharacters.findIndex((c) => c.id === id);
      const idx =
        builtInIdx >= 0
          ? builtInIdx
          : ANIMA_CHARACTER_ORDER.length + Math.max(0, customIdx);
      const total = ANIMA_CHARACTER_ORDER.length + Math.max(1, customCharacters.length);
      const baseSpot = getPedroHouseSpot(room);
      const angle = (idx / Math.max(1, total)) * Math.PI * 2 + 0.55;
      const offsetRadius = 0.62;
      const candidate = {
        x: baseSpot.x + Math.cos(angle) * offsetRadius,
        z: baseSpot.z + Math.sin(angle) * offsetRadius,
      };
      const valid = snapToValidHousePoint(candidate, id === 'gato' || id === 'perro' ? 0.22 : 0.28, {
        x: baseSpot.x,
        z: baseSpot.z,
      });
      setHouseCompanions((prev) => ({
        ...prev,
        [id]: {
          action: prev[id]?.action ?? 'idle',
          visible: true,
          room,
          x: valid.x,
          z: valid.z,
          yaw: baseSpot.yaw,
        },
      }));
    },
    [customCharacters]
  );

  const handleChangeHouseCompanionAction = useCallback(
    (id: AnimaCharacterId, action: AnimaActionId) => {
      const resolved = resolveCharacterAction(id, action);
      setHouseCompanions((prev) => {
        const current = prev[id];
        const fallback = getDefaultHouseCompanionSpot(id, 0);
        return {
          ...prev,
          [id]: {
            visible: current?.visible ?? true,
            room: current?.room ?? fallback.room,
            x: current?.x ?? fallback.x,
            z: current?.z ?? fallback.z,
            yaw: current?.yaw ?? fallback.yaw,
            action: resolved,
          },
        };
      });
    },
    []
  );

  const handleSelectScenario = useCallback((nextScenario: ScenarioId) => {
    setActiveScenario(nextScenario);
    setPartsOpen(false);
    setGlbDrawerOpen(false);
    setHouseCompanionsOpen(false);
    setTrainGroupsDrawerOpen(false);
    setSurfacePickMode(false);
    setSelectedSceneElementId('pedro');
    setIsFreeOrbit(false);
    if (isHistoricalScenarioId(nextScenario)) {
      setActiveSection('historia');
      setHistoricalCameraNonce((n) => n + 1);
    } else if (nextScenario === 'ultimo_tren') {
      setActiveSection('casa');
      setTrainViewRequestNonce((n) => n + 1);
    } else {
      setActiveSection('casa');
      setHouseViewRequestNonce((n) => n + 1);
    }
  }, []);

  const handleSelectTrainView = useCallback((viewId: TrainViewId) => {
    setTrainView(viewId);
    setIsFreeOrbit(false);
    setTrainViewRequestNonce((n) => n + 1);
  }, []);

  const handleRecenterTrain = useCallback(() => {
    setIsFreeOrbit(false);
    setTrainViewRequestNonce((n) => n + 1);
  }, []);

  const handlePlacePedroAtTrainSpot = useCallback(
    (spotId: TrainPedroSpotId) => {
      const spot = getPedroTrainSpot(spotId);
      setPedroTrainVisible(true);
      setPedroTrainSpot(spot.id);
      setPedroTrainPos({ x: spot.x, y: spot.y, z: spot.z });
      setPedroTrainYaw(spot.yaw);
      if (
        (spot.id === 'vagon' && trainView !== 'vagon') ||
        (spot.id === 'cabina' && trainView !== 'cabina') ||
        (spot.id === 'vias' && (trainView === 'cabina' || trainView === 'vagon'))
      ) {
        setTrainView(spot.defaultView);
        setIsFreeOrbit(false);
        setTrainViewRequestNonce((n) => n + 1);
      }
    },
    [trainView]
  );

  const handleTogglePedroTrainVisible = useCallback(() => {
    setPedroTrainVisible((prev) => !prev);
  }, []);

  const handleRotatePedroInTrain = useCallback(() => {
    setPedroTrainYaw((prev) => prev + Math.PI / 4);
  }, []);

  // ── Scene Editor («Editar escena») helpers & handlers ──────────────────
  const buildCurrentSceneSnapshot = useCallback((): SceneUndoSnapshot => {
    const pedro =
      activeScenario === 'ultimo_tren'
        ? {
            visible: pedroTrainVisible,
            x: pedroTrainPos.x,
            y: pedroTrainPos.y,
            z: pedroTrainPos.z,
            yaw: pedroTrainYaw,
          }
        : {
            visible: pedroHouseVisible,
            x: pedroHousePos.x,
            y: pedroHouseY,
            z: pedroHousePos.z,
            yaw: pedroHouseYaw,
          };
    return {
      scenario: activeScenario,
      pedro,
      objects: placedObjects,
      selectedId: selectedSceneElementId,
    };
  }, [
    activeScenario,
    pedroTrainVisible,
    pedroTrainPos,
    pedroTrainYaw,
    pedroHouseVisible,
    pedroHousePos,
    pedroHouseY,
    pedroHouseYaw,
    placedObjects,
    selectedSceneElementId,
  ]);

  const recordUndoSnapshot = useCallback(() => {
    const snap = buildCurrentSceneSnapshot();
    setUndoStack((prev) => pushUndoSnapshot(prev, snap));
  }, [buildCurrentSceneSnapshot]);

  const handleToggleSceneEditMode = useCallback(() => {
    setSceneEditMode((prev) => {
      const next = !prev;
      if (next) {
        setPartsOpen(false);
        setGlbDrawerOpen(false);
        setHouseCompanionsOpen(false);
        setTrainGroupsDrawerOpen(false);
        setMobileToolsOpen(false);
        setSurfacePickMode(false);
        setSceneEditorPanelExpanded(true);
        if (!selectedSceneElementId) {
          setSelectedSceneElementId('pedro');
        }
      } else {
        setSurfacePickMode(false);
      }
      return next;
    });
  }, [selectedSceneElementId]);

  const handleToggleSceneEditorPanelExpanded = useCallback(() => {
    setSceneEditorPanelExpanded((prev) => !prev);
  }, []);

  const handleSelectSceneElement = useCallback((id: SceneSelectionId) => {
    setSelectedSceneElementId(id);
    setSurfacePickMode(false);
  }, []);

  const getActiveFloorY = useCallback((): number => {
    if (activeScenario === 'ultimo_tren') {
      return getPedroTrainSpot(pedroTrainSpot).y;
    }
    return 0;
  }, [activeScenario, pedroTrainSpot]);

  const handleAddSceneObject = useCallback(
    (propId: EditablePropId) => {
      recordUndoSnapshot();
      const target = cameraTargetQueryRef.current();
      const floorY = getActiveFloorY();
      const scenarioObjects = placedObjects.filter((o) => o.scenario === activeScenario);
      const pedroPos =
        activeScenario === 'ultimo_tren'
          ? pedroTrainPos
          : { x: pedroHousePos.x, y: pedroHouseY, z: pedroHousePos.z };
      const spawn = computeSpawnPositionInView(target, floorY, scenarioObjects, pedroPos, propId);
      const newId = `obj-${nextPlacedIdRef.current++}`;
      const result = addSceneObject(placedObjects, propId, activeScenario, spawn, newId, 0);
      setPlacedObjects(result.objects);
      setSelectedSceneElementId(result.created.id);
      setSurfacePickMode(false);
    },
    [
      recordUndoSnapshot,
      getActiveFloorY,
      placedObjects,
      activeScenario,
      pedroTrainPos,
      pedroHousePos,
      pedroHouseY,
    ]
  );

  const handleCommitElementMove = useCallback(
    (id: 'pedro' | string, pos: { x: number; z: number }) => {
      recordUndoSnapshot();
      if (id === 'pedro') {
        if (activeScenario === 'ultimo_tren') {
          setPedroTrainPos((prev) => ({ ...prev, x: pos.x, z: pos.z }));
        } else {
          setPedroHousePos({ x: pos.x, z: pos.z });
          setPedroHouseRoom(
            snapToValidHousePoint({ x: pos.x, z: pos.z }, 0.1)
              ? getPedroHouseSpot(
                  isHouseRoomView(houseView) &&
                    isHouseRoomVisible(houseView, 'room', houseView) &&
                    pos.x > 10.4
                    ? 'patio'
                    : pedroHouseRoom
                ).room
              : pedroHouseRoom
          );
        }
      } else {
        setPlacedObjects((prev) => updateSceneObjectTransform(prev, id, { x: pos.x, z: pos.z }));
      }
    },
    [recordUndoSnapshot, activeScenario, houseView, pedroHouseRoom]
  );

  const handleCommitSurfacePlacement = useCallback(
    (id: 'pedro' | string, pos: { x: number; y: number; z: number }) => {
      recordUndoSnapshot();
      if (id === 'pedro') {
        if (activeScenario === 'ultimo_tren') {
          setPedroTrainVisible(true);
          setPedroTrainPos({ x: pos.x, y: pos.y, z: pos.z });
        } else {
          setPedroHouseVisible(true);
          setPedroHousePos({ x: pos.x, z: pos.z });
          setPedroHouseY(pos.y);
        }
      } else {
        setPlacedObjects((prev) =>
          updateSceneObjectTransform(prev, id, { x: pos.x, y: pos.y, z: pos.z })
        );
      }
      setSurfacePickMode(false);
      setSceneEditorPanelExpanded(true);
    },
    [recordUndoSnapshot, activeScenario]
  );

  const handleRotateSelectedBy = useCallback(
    (deltaDeg: number) => {
      if (!selectedSceneElementId) return;
      recordUndoSnapshot();
      if (selectedSceneElementId === 'pedro') {
        if (activeScenario === 'ultimo_tren') {
          setPedroTrainYaw((prev) => stepYawDegrees(prev, deltaDeg));
        } else {
          setPedroHouseYaw((prev) => stepYawDegrees(prev, deltaDeg));
        }
      } else {
        setPlacedObjects((prev) => {
          const target = prev.find((o) => o.id === selectedSceneElementId);
          if (!target) return prev;
          return updateSceneObjectTransform(prev, target.id, {
            yaw: stepYawDegrees(target.yaw, deltaDeg),
          });
        });
      }
    },
    [selectedSceneElementId, recordUndoSnapshot, activeScenario]
  );

  const handleSetSelectedYawDeg = useCallback(
    (deg: number) => {
      if (!selectedSceneElementId) return;
      const nextRad = yawDegreesToRadians(deg);
      if (selectedSceneElementId === 'pedro') {
        if (activeScenario === 'ultimo_tren') {
          setPedroTrainYaw(nextRad);
        } else {
          setPedroHouseYaw(nextRad);
        }
      } else {
        setPlacedObjects((prev) =>
          updateSceneObjectTransform(prev, selectedSceneElementId, { yaw: nextRad })
        );
      }
    },
    [selectedSceneElementId, activeScenario]
  );

  const handleSnapSelectedToFloor = useCallback(() => {
    if (!selectedSceneElementId) return;
    recordUndoSnapshot();
    const floorY = getActiveFloorY();
    if (selectedSceneElementId === 'pedro') {
      if (activeScenario === 'ultimo_tren') {
        setPedroTrainVisible(true);
        setPedroTrainPos((prev) => ({ ...prev, y: floorY }));
      } else {
        setPedroHouseVisible(true);
        // If user is currently viewing an isolated room where Pedro isn't standing yet, bring Pedro to that room's floor cleanly
        if (isHouseRoomView(houseView)) {
          const currentRoomVisible = isHouseRoomVisible(pedroHouseRoom, 'room', houseView);
          if (!currentRoomVisible) {
            const spot = getPedroHouseSpot(houseView);
            setPedroHousePos({ x: spot.x, z: spot.z });
            setPedroHouseRoom(spot.room);
            setPedroHouseYaw(spot.yaw);
          }
        }
        setPedroHouseY(0);
      }
    } else {
      setPlacedObjects((prev) =>
        updateSceneObjectTransform(prev, selectedSceneElementId, { y: floorY })
      );
    }
    setSurfacePickMode(false);
  }, [
    selectedSceneElementId,
    recordUndoSnapshot,
    getActiveFloorY,
    activeScenario,
    houseView,
    pedroHouseRoom,
  ]);

  const handleToggleSurfacePickMode = useCallback(() => {
    setSurfacePickMode((prev) => {
      const next = !prev;
      if (next) {
        // Collapse the bottom panel so the user has an unobstructed iPhone canvas to tap the surface
        setSceneEditorPanelExpanded(false);
      }
      return next;
    });
  }, []);

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedSceneElementId || selectedSceneElementId === 'pedro') return;
    recordUndoSnapshot();
    const newId = `obj-${nextPlacedIdRef.current++}`;
    const result = duplicateSceneObject(placedObjects, selectedSceneElementId, newId);
    if (result.created) {
      setPlacedObjects(result.objects);
      setSelectedSceneElementId(result.created.id);
    }
    setSurfacePickMode(false);
  }, [selectedSceneElementId, recordUndoSnapshot, placedObjects]);

  const handleDeleteSelected = useCallback(
    (explicitId?: string) => {
      const targetId = explicitId ?? selectedSceneElementId;
      if (!targetId || targetId === 'pedro') return;
      recordUndoSnapshot();
      const next = removeSceneObject(placedObjects, targetId);
      setPlacedObjects(next);
      if (selectedSceneElementId === targetId) {
        const remainingInScenario = next.filter((o) => o.scenario === activeScenario);
        setSelectedSceneElementId(
          remainingInScenario.length > 0
            ? remainingInScenario[remainingInScenario.length - 1].id
            : 'pedro'
        );
      }
      setSurfacePickMode(false);
    },
    [selectedSceneElementId, recordUndoSnapshot, placedObjects, activeScenario]
  );

  const handleUndoSceneEdit = useCallback(() => {
    setUndoStack((prev) => {
      const { stack, snapshot } = popUndoSnapshot(prev);
      if (!snapshot) return prev;
      setPlacedObjects(snapshot.objects);
      setSelectedSceneElementId(snapshot.selectedId);
      setSurfacePickMode(false);
      if (snapshot.scenario === 'ultimo_tren') {
        setPedroTrainVisible(snapshot.pedro.visible);
        setPedroTrainPos({
          x: snapshot.pedro.x,
          y: snapshot.pedro.y,
          z: snapshot.pedro.z,
        });
        setPedroTrainYaw(snapshot.pedro.yaw);
      } else {
        setPedroHouseVisible(snapshot.pedro.visible);
        setPedroHousePos({ x: snapshot.pedro.x, z: snapshot.pedro.z });
        setPedroHouseY(snapshot.pedro.y);
        setPedroHouseYaw(snapshot.pedro.yaw);
      }
      return stack;
    });
  }, []);

  const handleFocusSelectedElement = useCallback(() => {
    if (!selectedSceneElementId) return;
    setIsFreeOrbit(true);
    setFocusSelectionNonce((n) => n + 1);
  }, [selectedSceneElementId]);

  const handleOverviewScenarioCamera = useCallback(() => {
    if (activeScenario === 'ultimo_tren') {
      setTrainView('exterior');
      setIsFreeOrbit(false);
      setTrainViewRequestNonce((n) => n + 1);
    } else {
      setHouseView('full');
      setHouseShowRoof(false);
      setIsFreeOrbit(false);
      setHouseViewRequestNonce((n) => n + 1);
    }
  }, [activeScenario]);

  const handleToggleTrainGroupsDrawer = useCallback(() => {
    setTrainGroupsDrawerOpen((open) => {
      const next = !open;
      if (next) {
        setPartsOpen(false);
        setGlbDrawerOpen(false);
      }
      return next;
    });
  }, []);

  const handleToggleTrainGroup = useCallback((groupId: TrainGroupId) => {
    setTrainGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  }, []);

  const handleShowAllTrainGroups = useCallback(() => {
    setTrainGroups(createDefaultTrainGroupVisibility());
  }, []);

  const handleSelectAnimaCharacter = useCallback((id: AnimaCharacterId) => {
    setActiveAnimaCharacter(id);
    setActiveAnimaAction((prev) => resolveCharacterAction(id, prev));
    setIsFreeOrbit(false);
  }, []);

  const handleSelectAnimaAction = useCallback(
    (action: AnimaActionId) => {
      setActiveAnimaAction(resolveCharacterAction(activeAnimaCharacter, action));
      setAnimaAnimPlaying(true);
    },
    [activeAnimaCharacter]
  );

  const handleToggleAnimaOutline = useCallback(() => {
    setAnimaOutline((prev) => !prev);
  }, []);

  const handleToggleAnimaAnimPlaying = useCallback(() => {
    setAnimaAnimPlaying((prev) => !prev);
  }, []);

  const handleRecenterAnimaCharacter = useCallback(() => {
    setIsFreeOrbit(false);
    setAnimaRecenterNonce((n) => n + 1);
  }, []);

  // ── Character Creator («Creador de personajes — Fase 1») handlers ─────────
  const syncAllCustomRegistry = useCallback(
    (
      humans: readonly CharacterConfig[],
      animals: readonly AnimalConfig[],
      birds: readonly BirdConfig[]
    ) => {
      syncCustomCharactersRegistry([
        ...humans.map(characterConfigToDescriptor),
        ...animals.map(buildAnimalDescriptor),
        ...birds.map(buildBirdDescriptor),
        ...herpCreator.customReptiles.map(buildReptileDescriptor),
        ...herpCreator.customAmphibians.map(buildAmphibianDescriptor),
        ...aquaticCreator.customAquatic.map(buildAquaticDescriptor),
        ...arthropodCreator.customArthropods.map(buildArthropodDescriptor),
        ...creatureCreator.customCreatures.map(buildCreatureDescriptor),
      ]);
    },
    [
      herpCreator.customReptiles,
      herpCreator.customAmphibians,
      aquaticCreator.customAquatic,
      arthropodCreator.customArthropods,
      creatureCreator.customCreatures,
    ]
  );

  const persistCustomList = useCallback(
    (nextList: CharacterConfig[]) => {
      syncAllCustomRegistry(nextList, customAnimals, customBirds);
      saveCustomCharacters(nextList);
      setCustomCharacters(nextList);
      setCustomCharactersRevision((r) => r + 1);
    },
    [customAnimals, customBirds, syncAllCustomRegistry]
  );

  const persistCustomAnimals = useCallback(
    (nextAnimals: AnimalConfig[]) => {
      syncAllCustomRegistry(customCharacters, nextAnimals, customBirds);
      saveCustomAnimals(nextAnimals);
      setCustomAnimals(nextAnimals);
      setCustomCharactersRevision((r) => r + 1);
    },
    [customCharacters, customBirds, syncAllCustomRegistry]
  );

  const persistCustomBirds = useCallback(
    (nextBirds: BirdConfig[]) => {
      const persistRes = saveBirdsToStorage(nextBirds);
      if (!persistRes.ok) {
        return persistRes;
      }
      syncAllCustomRegistry(customCharacters, customAnimals, nextBirds);
      setCustomBirds(nextBirds);
      setCustomCharactersRevision((r) => r + 1);
      return persistRes;
    },
    [customCharacters, customAnimals, syncAllCustomRegistry]
  );

  const handleUpdateCreatorDraft = useCallback(
    (updater: (prev: CharacterConfig) => CharacterConfig) => {
      setCreatorDraft((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setCreatorUndoStack((stack) => [...stack.slice(-39), cloneCharacterConfig(prev)]);
        setCreatorRedoStack([]);
        setCreatorHasUnsaved(true);
        setCreatorStatus(null);
        return {
          ...next,
          updatedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const handleNewCreatorFromScratch = useCallback((template: BodyTemplateId = 'hombre_adulto') => {
    setCreatorDraft((prev) => {
      setCreatorUndoStack((stack) => [...stack.slice(-39), cloneCharacterConfig(prev)]);
      setCreatorRedoStack([]);
      return createCharacterConfigFromTemplate(template);
    });
    setCreatorHasUnsaved(true);
    setCreatorStatus(null);
    setCreatorCameraNonce((n) => n + 1);
  }, []);

  const handleUseBuiltInTemplate = useCallback(
    (builtInId: Extract<BuiltInAnimaCharacterId, 'elena-adult-f' | 'daniel' | 'leo' | 'rosa'>) => {
      setCreatorDraft((prev) => {
        setCreatorUndoStack((stack) => [...stack.slice(-39), cloneCharacterConfig(prev)]);
        setCreatorRedoStack([]);
        return createCharacterConfigFromBuiltIn(builtInId);
      });
      setCreatorHasUnsaved(true);
      setCreatorStatus({
        type: 'success',
        text: 'Plantilla copiada como personaje nuevo. El original permanece intacto.',
      });
      setCreatorCameraNonce((n) => n + 1);
    },
    []
  );

  const handleEditCustomCharacter = useCallback(
    (id: string) => {
      const found = customCharacters.find((c) => c.id === id);
      if (!found) return;
      setCreatorDraft(cloneCharacterConfig(found));
      setCreatorUndoStack([]);
      setCreatorRedoStack([]);
      setCreatorHasUnsaved(false);
      setCreatorStatus(null);
      setActiveSection('creador');
      setCreatorCameraView('frontal');
      setCreatorCameraNonce((n) => n + 1);
    },
    [customCharacters]
  );

  const handleDuplicateCreatorDraft = useCallback(() => {
    setCreatorDraft((prev) => {
      setCreatorUndoStack((stack) => [...stack.slice(-39), cloneCharacterConfig(prev)]);
      setCreatorRedoStack([]);
      return duplicateCharacterConfig(prev);
    });
    setCreatorHasUnsaved(true);
    setCreatorStatus({
      type: 'success',
      text: 'Personaje duplicado como nuevo borrador.',
    });
  }, []);

  const handleDuplicateCustomCharacter = useCallback(
    (id: string) => {
      const found = customCharacters.find((c) => c.id === id);
      if (!found) return;
      const copy = duplicateCharacterConfig(found);
      persistCustomList([...customCharacters, copy]);
      setCreatorDraft(cloneCharacterConfig(copy));
      setCreatorUndoStack([]);
      setCreatorRedoStack([]);
      setCreatorHasUnsaved(false);
      setCreatorStatus({
        type: 'success',
        text: `«${copy.name}» duplicado y guardado en Mis personajes.`,
      });
    },
    [customCharacters, persistCustomList]
  );

  const handleSaveCreatorCharacter = useCallback(() => {
    const cleanName = creatorDraft.name.trim() || 'Personaje sin nombre';
    const now = new Date().toISOString();
    const safeId =
      creatorDraft.id && !isBuiltInAnimaCharacter(creatorDraft.id)
        ? creatorDraft.id
        : generateCustomCharacterId(cleanName);
    const saved: CharacterConfig = {
      ...cloneCharacterConfig(creatorDraft),
      id: safeId,
      name: cleanName,
      shortName: makeShortCharacterName(cleanName),
      isCustom: true,
      updatedAt: now,
    };

    const existsIdx = customCharacters.findIndex((c) => c.id === saved.id);
    const nextList =
      existsIdx >= 0
        ? customCharacters.map((c, i) => (i === existsIdx ? saved : c))
        : [...customCharacters, saved];

    persistCustomList(nextList);
    setCreatorDraft(cloneCharacterConfig(saved));
    setCreatorHasUnsaved(false);
    setCreatorStatus({
      type: 'success',
      text: `«${saved.name}» guardado en Mis personajes y listo para usar en escenarios.`,
    });
  }, [creatorDraft, customCharacters, persistCustomList]);

  const handleDeleteCustomCharacter = useCallback(
    (id: string) => {
      if (isBuiltInAnimaCharacter(id)) return;
      const target = customCharacters.find((c) => c.id === id);
      if (!target) return;
      const nextList = customCharacters.filter((c) => c.id !== id);
      persistCustomList(nextList);

      setHouseCompanions((prev) => {
        if (!prev[id]) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });

      if (activeAnimaCharacter === id) {
        setActiveAnimaCharacter('elena-adult-f');
      }
      if (creatorDraft.id === id) {
        setCreatorDraft(createCharacterConfigFromTemplate('hombre_adulto'));
        setCreatorUndoStack([]);
        setCreatorRedoStack([]);
        setCreatorHasUnsaved(false);
      }
      setCreatorStatus({
        type: 'success',
        text: `«${target.name}» eliminado de Mis personajes.`,
      });
    },
    [customCharacters, persistCustomList, activeAnimaCharacter, creatorDraft.id]
  );

  const handleCreatorUndo = useCallback(() => {
    setCreatorUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setCreatorDraft((current) => {
        setCreatorRedoStack((redo) => [...redo.slice(-39), cloneCharacterConfig(current)]);
        return previous;
      });
      setCreatorHasUnsaved(true);
      setCreatorStatus(null);
      return stack.slice(0, -1);
    });
  }, []);

  const handleCreatorRedo = useCallback(() => {
    setCreatorRedoStack((stack) => {
      if (stack.length === 0) return stack;
      const next = stack[stack.length - 1];
      setCreatorDraft((current) => {
        setCreatorUndoStack((undo) => [...undo.slice(-39), cloneCharacterConfig(current)]);
        return next;
      });
      setCreatorHasUnsaved(true);
      setCreatorStatus(null);
      return stack.slice(0, -1);
    });
  }, []);

  const handleCreatorReset = useCallback(() => {
    const saved = customCharacters.find((c) => c.id === creatorDraft.id);
    const resetTarget = saved
      ? cloneCharacterConfig(saved)
      : createCharacterConfigFromTemplate(creatorDraft.body.template);
    setCreatorUndoStack((stack) => [...stack.slice(-39), cloneCharacterConfig(creatorDraft)]);
    setCreatorRedoStack([]);
    setCreatorDraft(resetTarget);
    setCreatorHasUnsaved(!saved);
    setCreatorStatus({
      type: 'success',
      text: saved ? 'Cambios descartados al último guardado.' : 'Plantilla restablecida.',
    });
  }, [customCharacters, creatorDraft]);

  const handleExportCreatorJson = useCallback(() => {
    const json = serializeCharacterConfig(creatorDraft);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slug = (creatorDraft.name || 'personaje')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${slug || 'personaje'}.anima-character.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    setCreatorStatus({
      type: 'success',
      text: `JSON exportado (${anchor.download}).`,
    });
  }, [creatorDraft]);

  const handleImportCreatorJsonFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const result = parseCharacterConfigJson(text);
        if (!result.ok) {
          setCreatorStatus({
            type: 'error',
            text: `No se pudo importar: ${result.errors[0]}`,
          });
          return;
        }
        const imported = result.config;
        const collision = customCharacters.some((c) => c.id === imported.id);
        const finalConfig: CharacterConfig = collision
          ? { ...imported, id: generateCustomCharacterId(imported.name) }
          : imported;

        persistCustomList([...customCharacters, finalConfig]);
        setCreatorDraft(cloneCharacterConfig(finalConfig));
        setCreatorUndoStack([]);
        setCreatorRedoStack([]);
        setCreatorHasUnsaved(false);
        setCreatorCameraView('frontal');
        setCreatorCameraNonce((n) => n + 1);
        setCreatorStatus({
          type: 'success',
          text: `«${finalConfig.name}» importado y guardado correctamente.`,
        });
      } catch {
        setCreatorStatus({
          type: 'error',
          text: 'No se pudo leer el archivo JSON seleccionado.',
        });
      }
    },
    [customCharacters, persistCustomList]
  );

  const handleSelectCreatorCameraView = useCallback((view: CreatorCameraViewId) => {
    setCreatorCameraView(view);
    setIsFreeOrbit(false);
    setCreatorCameraNonce((n) => n + 1);
  }, []);

  const handleRecenterCreatorCamera = useCallback(() => {
    setIsFreeOrbit(false);
    setCreatorCameraNonce((n) => n + 1);
  }, []);

  const handleSelectCreatorAction = useCallback((action: AnimaActionId) => {
    setCreatorAction(action);
    setCreatorAnimPlaying(true);
  }, []);

  const handleToggleCreatorAnimPlaying = useCallback(() => {
    setCreatorAnimPlaying((p) => !p);
  }, []);

  const handleToggleCreatorOutline = useCallback(() => {
    setCreatorOutline((o) => !o);
  }, []);

  const handleOpenCustomInCast = useCallback((id: string) => {
    setActiveAnimaCharacter(id);
    setActiveAnimaAction('idle');
    setActiveSection('personajes');
    setIsFreeOrbit(false);
  }, []);

  // ── Animal Creator («Creador de animales — Fase 1») handlers ──────────────
  const handleUpdateAnimalDraft = useCallback(
    (updater: (prev: AnimalConfig) => AnimalConfig) => {
      setAnimalDraft((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setAnimalUndoStack((stack) => [...stack.slice(-39), cloneAnimalConfig(prev)]);
        setAnimalRedoStack([]);
        setAnimalHasUnsaved(true);
        setAnimalStatus(null);
        return {
          ...next,
          updatedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const handleSelectAnimalSpecies = useCallback((species: AnimalSpeciesId) => {
    setAnimalDraft((prev) => {
      setAnimalUndoStack((stack) => [...stack.slice(-39), cloneAnimalConfig(prev)]);
      setAnimalRedoStack([]);
      return createAnimalConfigFromSpecies(species, { ageStage: prev.ageStage });
    });
    setAnimalAnimation((cur) => resolveCompatibleAnimalAnimation(species, cur));
    setAnimalHasUnsaved(true);
    setAnimalStatus(null);
    setAnimalCameraNonce((n) => n + 1);
  }, []);

  const handleApplyAnimalBreed = useCallback((breedId: string) => {
    const breed = findBreedPreset(breedId);
    if (!breed) return;
    setAnimalDraft((prev) => {
      setAnimalUndoStack((stack) => [...stack.slice(-39), cloneAnimalConfig(prev)]);
      setAnimalRedoStack([]);
      return createAnimalConfigFromSpecies(breed.species, {
        breedId: breed.id,
        ageStage: prev.ageStage,
      });
    });
    setAnimalAnimation((cur) => resolveCompatibleAnimalAnimation(breed.species, cur));
    setAnimalHasUnsaved(true);
    setAnimalStatus({
      type: 'success',
      text: `Raza aplicada: ${breed.name}.`,
    });
    setAnimalCameraNonce((n) => n + 1);
  }, []);

  const handleSelectAnimalAgeStage = useCallback((stage: AnimalAgeStage) => {
    setAnimalDraft((prev) => {
      if (prev.ageStage === stage) return prev;
      setAnimalUndoStack((stack) => [...stack.slice(-39), cloneAnimalConfig(prev)]);
      setAnimalRedoStack([]);
      return {
        ...prev,
        ageStage: stage,
        updatedAt: new Date().toISOString(),
      };
    });
    setAnimalHasUnsaved(true);
    setAnimalStatus(null);
    setAnimalCameraNonce((n) => n + 1);
  }, []);

  const handleSaveAnimal = useCallback(() => {
    const spec = findSpeciesDefinition(animalDraft.species);
    const cleanName = animalDraft.name.trim() || `${spec.name} personalizado`;
    const now = new Date().toISOString();
    const safeId =
      animalDraft.id && !isBuiltInAnimaCharacter(animalDraft.id)
        ? animalDraft.id
        : generateCustomAnimalId(cleanName);
    const saved: AnimalConfig = {
      ...cloneAnimalConfig(animalDraft),
      id: safeId,
      name: cleanName,
      shortName: makeShortAnimalName(cleanName),
      updatedAt: now,
    };

    const existsIdx = customAnimals.findIndex((a) => a.id === saved.id);
    const nextList =
      existsIdx >= 0
        ? customAnimals.map((a, i) => (i === existsIdx ? saved : a))
        : [...customAnimals, saved];

    persistCustomAnimals(nextList);
    setAnimalDraft(cloneAnimalConfig(saved));
    setAnimalHasUnsaved(false);
    setAnimalStatus({
      type: 'success',
      text: `«${saved.name}» guardado en Mis animales y disponible en Elenco y Escenarios.`,
    });
  }, [animalDraft, customAnimals, persistCustomAnimals]);

  const handleDuplicateAnimalDraft = useCallback(() => {
    setAnimalDraft((prev) => {
      setAnimalUndoStack((stack) => [...stack.slice(-39), cloneAnimalConfig(prev)]);
      setAnimalRedoStack([]);
      return duplicateAnimalConfig(prev);
    });
    setAnimalHasUnsaved(true);
    setAnimalStatus({
      type: 'success',
      text: 'Animal duplicado como nuevo borrador.',
    });
  }, []);

  const handleEditCustomAnimal = useCallback(
    (id: string) => {
      const found = customAnimals.find((a) => a.id === id);
      if (!found) return;
      setAnimalDraft(cloneAnimalConfig(found));
      setAnimalAnimation((cur) => resolveCompatibleAnimalAnimation(found.species, cur));
      setAnimalUndoStack([]);
      setAnimalRedoStack([]);
      setAnimalHasUnsaved(false);
      setAnimalStatus(null);
      setActiveSection('animales');
      setAnimalCameraView('lateral');
      setAnimalCameraNonce((n) => n + 1);
    },
    [customAnimals]
  );

  const handleDuplicateCustomAnimal = useCallback(
    (id: string) => {
      const found = customAnimals.find((a) => a.id === id);
      if (!found) return;
      const copy = duplicateAnimalConfig(found);
      persistCustomAnimals([...customAnimals, copy]);
      setAnimalDraft(cloneAnimalConfig(copy));
      setAnimalUndoStack([]);
      setAnimalRedoStack([]);
      setAnimalHasUnsaved(false);
      setAnimalStatus({
        type: 'success',
        text: `«${copy.name}» duplicado y guardado en Mis animales.`,
      });
    },
    [customAnimals, persistCustomAnimals]
  );

  const handleDeleteCustomAnimal = useCallback(
    (id: string) => {
      if (isBuiltInAnimaCharacter(id)) return;
      const target = customAnimals.find((a) => a.id === id);
      if (!target) return;
      const nextList = customAnimals.filter((a) => a.id !== id);
      persistCustomAnimals(nextList);

      setHouseCompanions((prev) => {
        if (!prev[id]) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });

      if (activeAnimaCharacter === id) {
        setActiveAnimaCharacter('gato');
      }
      if (animalDraft.id === id) {
        setAnimalDraft(createAnimalConfigFromSpecies('gato', { breedId: 'gato_atigrado' }));
        setAnimalAnimation('reposo');
        setAnimalUndoStack([]);
        setAnimalRedoStack([]);
        setAnimalHasUnsaved(false);
      }
      setAnimalStatus({
        type: 'success',
        text: `«${target.name}» eliminado de Mis animales.`,
      });
    },
    [customAnimals, persistCustomAnimals, activeAnimaCharacter, animalDraft.id]
  );

  const handleAnimalUndo = useCallback(() => {
    setAnimalUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setAnimalDraft((current) => {
        setAnimalRedoStack((redo) => [...redo.slice(-39), cloneAnimalConfig(current)]);
        return previous;
      });
      setAnimalAnimation((cur) => resolveCompatibleAnimalAnimation(previous.species, cur));
      setAnimalHasUnsaved(true);
      setAnimalStatus(null);
      return stack.slice(0, -1);
    });
  }, []);

  const handleAnimalRedo = useCallback(() => {
    setAnimalRedoStack((stack) => {
      if (stack.length === 0) return stack;
      const next = stack[stack.length - 1];
      setAnimalDraft((current) => {
        setAnimalUndoStack((undo) => [...undo.slice(-39), cloneAnimalConfig(current)]);
        return next;
      });
      setAnimalAnimation((cur) => resolveCompatibleAnimalAnimation(next.species, cur));
      setAnimalHasUnsaved(true);
      setAnimalStatus(null);
      return stack.slice(0, -1);
    });
  }, []);

  const handleAnimalReset = useCallback(() => {
    const saved = customAnimals.find((a) => a.id === animalDraft.id);
    const resetTarget = saved
      ? cloneAnimalConfig(saved)
      : createAnimalConfigFromSpecies(animalDraft.species, { breedId: animalDraft.breedId });
    setAnimalUndoStack((stack) => [...stack.slice(-39), cloneAnimalConfig(animalDraft)]);
    setAnimalRedoStack([]);
    setAnimalDraft(resetTarget);
    setAnimalAnimation('reposo');
    setAnimalHasUnsaved(!saved);
    setAnimalCameraNonce((n) => n + 1);
    setAnimalStatus({
      type: 'success',
      text: saved ? 'Cambios descartados al último guardado.' : 'Especie restablecida.',
    });
  }, [customAnimals, animalDraft]);

  const handleRandomizeAnimal = useCallback(() => {
    setAnimalDraft((prev) => {
      setAnimalUndoStack((stack) => [...stack.slice(-39), cloneAnimalConfig(prev)]);
      setAnimalRedoStack([]);
      return generateRandomAnimalConfig(prev.species, prev.id);
    });
    setAnimalHasUnsaved(true);
    setAnimalCameraNonce((n) => n + 1);
    setAnimalStatus({
      type: 'success',
      text: 'Variación aleatoria coherente con la especie generada.',
    });
  }, []);

  const handleExportAnimalJson = useCallback(() => {
    const json = serializeAnimalConfig(animalDraft);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slug = (animalDraft.name || animalDraft.species)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${slug || 'animal'}.anima-animal.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    setAnimalStatus({
      type: 'success',
      text: `JSON exportado (${anchor.download}).`,
    });
  }, [animalDraft]);

  const handleImportAnimalJsonFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const result = parseAnimalConfigJson(text);
        if (!result.ok) {
          setAnimalStatus({
            type: 'error',
            text: `No se pudo importar: ${result.error}`,
          });
          return;
        }
        const imported = result.config;
        const collision = customAnimals.some((a) => a.id === imported.id);
        const finalConfig: AnimalConfig = collision
          ? { ...imported, id: generateCustomAnimalId(imported.name) }
          : imported;

        persistCustomAnimals([...customAnimals, finalConfig]);
        setAnimalDraft(cloneAnimalConfig(finalConfig));
        setAnimalAnimation((cur) => resolveCompatibleAnimalAnimation(finalConfig.species, cur));
        setAnimalUndoStack([]);
        setAnimalRedoStack([]);
        setAnimalHasUnsaved(false);
        setAnimalCameraView('lateral');
        setAnimalCameraNonce((n) => n + 1);
        setAnimalStatus({
          type: 'success',
          text: `«${finalConfig.name}» importado y guardado correctamente.`,
        });
      } catch {
        setAnimalStatus({
          type: 'error',
          text: 'No se pudo leer el archivo JSON seleccionado.',
        });
      }
    },
    [customAnimals, persistCustomAnimals]
  );

  const handleSelectAnimalCameraView = useCallback((view: AnimalCameraViewId) => {
    setAnimalCameraView(view);
    setIsFreeOrbit(false);
    setAnimalCameraNonce((n) => n + 1);
  }, []);

  const handleRecenterAnimalCamera = useCallback(() => {
    setIsFreeOrbit(false);
    if (animalCreatorMode === 'birds') {
      setBirdCameraNonce((n) => n + 1);
    } else if (animalCreatorMode === 'herps') {
      herpCreator.recenterCamera();
    } else if (animalCreatorMode === 'aquatic') {
      aquaticCreator.recenterCamera();
    } else if (animalCreatorMode === 'arthropods') {
      arthropodCreator.recenterCamera();
    } else {
      setAnimalCameraNonce((n) => n + 1);
    }
  }, [animalCreatorMode, aquaticCreator, arthropodCreator, herpCreator]);

  const handleSelectAnimalAnimation = useCallback(
    (anim: AnimalAnimationId) => {
      setAnimalAnimation(resolveCompatibleAnimalAnimation(animalDraft.species, anim));
      setAnimalAnimPlaying(true);
    },
    [animalDraft.species]
  );

  const handleSelectAnimalBehavior = useCallback((behavior: AnimalBehaviorId) => {
    setAnimalDraft((prev) => {
      if (prev.behavior === behavior) return prev;
      setAnimalUndoStack((stack) => [...stack.slice(-39), cloneAnimalConfig(prev)]);
      setAnimalRedoStack([]);
      return {
        ...prev,
        behavior,
        updatedAt: new Date().toISOString(),
      };
    });
    setAnimalHasUnsaved(true);
  }, []);

  const handleToggleAnimalAnimPlaying = useCallback(() => {
    setAnimalAnimPlaying((p) => !p);
  }, []);

  const handleToggleAnimalOutline = useCallback(() => {
    setAnimalOutline((o) => !o);
  }, []);

  // ── Bird Creator («Creador de aves — Fase 1») handlers ─────────────────────
  const handleSelectAnimalCreatorMode = useCallback(
    (mode: AnimalCreatorMode) => {
      setAnimalCreatorMode(mode);
      setIsFreeOrbit(false);
      if (mode === 'birds') {
        setBirdCameraNonce((n) => n + 1);
      } else if (mode === 'herps') {
        herpCreator.recenterCamera();
      } else if (mode === 'aquatic') {
        aquaticCreator.recenterCamera();
      } else if (mode === 'arthropods') {
        arthropodCreator.recenterCamera();
      } else {
        setAnimalCameraNonce((n) => n + 1);
      }
    },
    [aquaticCreator, arthropodCreator, herpCreator]
  );

  const handleEditCustomHerp = useCallback(
    (id: string) => {
      setAnimalCreatorMode('herps');
      setActiveSection('animales');
      herpCreator.editSavedHerp(id);
    },
    [herpCreator]
  );

  const handleEditCustomAquatic = useCallback(
    (id: string) => {
      setAnimalCreatorMode('aquatic');
      setActiveSection('animales');
      aquaticCreator.handleEditCustomAquatic(id);
    },
    [aquaticCreator]
  );

  const handleEditCustomArthropod = useCallback(
    (id: string) => {
      setAnimalCreatorMode('arthropods');
      setActiveSection('animales');
      arthropodCreator.handleEditCustomArthropod(id);
    },
    [arthropodCreator]
  );

  const handleEditCustomCreature = useCallback(
    (id: string) => {
      setActiveSection('criaturas');
      creatureCreator.handleEditCustomCreature(id);
    },
    [creatureCreator]
  );

  const handleRecenterCreatureCamera = useCallback(() => {
    setIsFreeOrbit(false);
    creatureCreator.recenterCamera();
  }, [creatureCreator]);

  const handleUpdateBirdDraft = useCallback((updater: (prev: BirdConfig) => BirdConfig) => {
    setBirdDraft((prev) => {
      const next = updater(prev);
      if (next === prev) return prev;
      setBirdUndoStack((stack) => [...stack.slice(-39), cloneBirdConfig(prev)]);
      setBirdRedoStack([]);
      setBirdHasUnsaved(true);
      setBirdStatus(null);
      return {
        ...next,
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const handleSelectBirdSpecies = useCallback((species: BirdSpeciesId) => {
    setBirdDraft((prev) => {
      setBirdUndoStack((stack) => [...stack.slice(-39), cloneBirdConfig(prev)]);
      setBirdRedoStack([]);
      const fresh = createDefaultBirdConfig(species);
      return {
        ...fresh,
        id: prev.id,
      };
    });
    const sp = findBirdSpecies(species);
    setBirdAnimation((cur) => resolveCompatibleBirdAnimation(species, cur));
    setBirdHasUnsaved(true);
    setBirdCameraView('tres_cuartos');
    setBirdCameraNonce((n) => n + 1);
    setBirdStatus({
      type: 'success',
      text: `Especie «${sp.name}» cargada con anatomía propia.`,
    });
  }, []);

  const handleSelectBirdAgeStage = useCallback((ageStage: BirdAgeStage) => {
    setBirdDraft((prev) => {
      const sp = findBirdSpecies(prev.species);
      if (!sp.supportedAges.includes(ageStage) || prev.ageStage === ageStage) return prev;
      setBirdUndoStack((stack) => [...stack.slice(-39), cloneBirdConfig(prev)]);
      setBirdRedoStack([]);
      return {
        ...prev,
        ageStage,
        updatedAt: new Date().toISOString(),
      };
    });
    setBirdHasUnsaved(true);
  }, []);

  const handleSelectBirdWingPose = useCallback((wingPose: BirdWingPoseId) => {
    setBirdDraft((prev) => {
      if (prev.wingPose === wingPose) return prev;
      setBirdUndoStack((stack) => [...stack.slice(-39), cloneBirdConfig(prev)]);
      setBirdRedoStack([]);
      return {
        ...prev,
        wingPose,
        updatedAt: new Date().toISOString(),
      };
    });
    setBirdHasUnsaved(true);
  }, []);

  const handleSelectBirdPerchSurface = useCallback((perchSurface: BirdPerchSurface) => {
    setBirdDraft((prev) => {
      const sp = findBirdSpecies(prev.species);
      if ((perchSurface === 'rama' || perchSurface === 'percha') && !sp.canPerchOnBranch) {
        return prev;
      }
      if (prev.perchSurface === perchSurface) return prev;
      setBirdUndoStack((stack) => [...stack.slice(-39), cloneBirdConfig(prev)]);
      setBirdRedoStack([]);
      return {
        ...prev,
        perchSurface,
        updatedAt: new Date().toISOString(),
      };
    });
    if (perchSurface === 'rama' || perchSurface === 'percha') {
      setBirdAnimation((cur) =>
        cur === 'caminar' || cur === 'correr' || cur === 'escarbar' ? 'posarse_rama' : cur
      );
    }
    setBirdHasUnsaved(true);
  }, []);

  const handleSaveBird = useCallback(() => {
    const sp = findBirdSpecies(birdDraft.species);
    const cleanName = birdDraft.name.trim() || sp.name;
    const saved: BirdConfig = {
      ...cloneBirdConfig(birdDraft),
      name: cleanName,
      defaultAnimation: birdAnimation,
      outlineDefault: birdOutline,
      updatedAt: new Date().toISOString(),
    };
    const existsIdx = customBirds.findIndex((b) => b.id === saved.id);
    const nextList =
      existsIdx >= 0
        ? customBirds.map((b, i) => (i === existsIdx ? saved : b))
        : [...customBirds, saved];
    const result = persistCustomBirds(nextList);
    if (!result.ok) {
      setBirdStatus({
        type: 'error',
        text: `Error al guardar: ${result.error ?? 'no se pudo verificar la escritura.'}`,
      });
      return;
    }
    setBirdDraft(saved);
    setBirdHasUnsaved(false);
    setBirdStatus({
      type: 'success',
      text: `«${saved.name}» guardado y verificado (${result.savedCount} en biblioteca).`,
    });
  }, [birdDraft, birdAnimation, birdOutline, customBirds, persistCustomBirds]);

  const handleDuplicateBirdDraft = useCallback(() => {
    const copy: BirdConfig = {
      ...cloneBirdConfig(birdDraft),
      id: generateBirdId(birdDraft.species),
      name: `${birdDraft.name || findBirdSpecies(birdDraft.species).name} copia`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setBirdDraft(copy);
    setBirdUndoStack([]);
    setBirdRedoStack([]);
    setBirdHasUnsaved(true);
    setBirdStatus({
      type: 'success',
      text: `Duplicado como «${copy.name}». Pulsa Guardar para añadirlo al elenco.`,
    });
  }, [birdDraft]);

  const handleEditCustomBird = useCallback(
    (id: string) => {
      const found = customBirds.find((b) => b.id === id);
      if (!found) return;
      setAnimalCreatorMode('birds');
      setActiveSection('animales');
      setBirdDraft(cloneBirdConfig(found));
      setBirdAnimation(resolveCompatibleBirdAnimation(found.species, found.defaultAnimation));
      setBirdOutline(found.outlineDefault);
      setBirdUndoStack([]);
      setBirdRedoStack([]);
      setBirdHasUnsaved(false);
      setBirdCameraView('tres_cuartos');
      setBirdCameraNonce((n) => n + 1);
      setBirdStatus({
        type: 'success',
        text: `Editando «${found.name}».`,
      });
    },
    [customBirds]
  );

  const handleDuplicateCustomBird = useCallback(
    (id: string) => {
      const found = customBirds.find((b) => b.id === id);
      if (!found) return;
      const copy: BirdConfig = {
        ...cloneBirdConfig(found),
        id: generateBirdId(found.species),
        name: `${found.name} copia`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const result = persistCustomBirds([...customBirds, copy]);
      if (!result.ok) {
        setBirdStatus({
          type: 'error',
          text: `No se pudo duplicar: ${result.error ?? 'error de almacenamiento.'}`,
        });
        return;
      }
      setBirdDraft(cloneBirdConfig(copy));
      setBirdHasUnsaved(false);
      setBirdStatus({
        type: 'success',
        text: `«${copy.name}» duplicado y guardado.`,
      });
    },
    [customBirds, persistCustomBirds]
  );

  const handleDeleteCustomBird = useCallback(
    (id: string) => {
      const target = customBirds.find((b) => b.id === id);
      if (!target) return;
      const nextList = customBirds.filter((b) => b.id !== id);
      const result = persistCustomBirds(nextList);
      if (!result.ok) {
        setBirdStatus({
          type: 'error',
          text: `No se pudo eliminar: ${result.error ?? 'error de almacenamiento.'}`,
        });
        return;
      }
      setHouseCompanions((prev) => {
        if (!prev[id]) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      setTrainBirds((prev) => {
        if (!prev[id]) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      if (activeAnimaCharacter === id) {
        setActiveAnimaCharacter('elena-adult-f');
        setActiveAnimaAction('idle');
      }
      if (birdDraft.id === id) {
        setBirdDraft(createDefaultBirdConfig(target.species));
        setBirdHasUnsaved(false);
      }
      setBirdStatus({
        type: 'success',
        text: `«${target.name}» eliminado de la biblioteca.`,
      });
    },
    [customBirds, persistCustomBirds, activeAnimaCharacter, birdDraft.id]
  );

  const handleBirdUndo = useCallback(() => {
    setBirdUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setBirdDraft((current) => {
        setBirdRedoStack((redo) => [...redo.slice(-39), cloneBirdConfig(current)]);
        return previous;
      });
      setBirdAnimation((cur) => resolveCompatibleBirdAnimation(previous.species, cur));
      setBirdHasUnsaved(true);
      setBirdStatus(null);
      return stack.slice(0, -1);
    });
  }, []);

  const handleBirdRedo = useCallback(() => {
    setBirdRedoStack((stack) => {
      if (stack.length === 0) return stack;
      const next = stack[stack.length - 1];
      setBirdDraft((current) => {
        setBirdUndoStack((undo) => [...undo.slice(-39), cloneBirdConfig(current)]);
        return next;
      });
      setBirdAnimation((cur) => resolveCompatibleBirdAnimation(next.species, cur));
      setBirdHasUnsaved(true);
      setBirdStatus(null);
      return stack.slice(0, -1);
    });
  }, []);

  const handleBirdReset = useCallback(() => {
    const saved = customBirds.find((b) => b.id === birdDraft.id);
    const resetTarget = saved
      ? cloneBirdConfig(saved)
      : createDefaultBirdConfig(birdDraft.species);
    setBirdUndoStack((stack) => [...stack.slice(-39), cloneBirdConfig(birdDraft)]);
    setBirdRedoStack([]);
    setBirdDraft(resetTarget);
    setBirdAnimation('reposo');
    setBirdHasUnsaved(!saved);
    setBirdCameraNonce((n) => n + 1);
    setBirdStatus({
      type: 'success',
      text: saved ? 'Cambios descartados al último guardado.' : 'Especie restablecida.',
    });
  }, [customBirds, birdDraft]);

  const handleRandomizeBird = useCallback(() => {
    setBirdDraft((prev) => {
      setBirdUndoStack((stack) => [...stack.slice(-39), cloneBirdConfig(prev)]);
      setBirdRedoStack([]);
      return randomizeBirdConfig(prev);
    });
    setBirdHasUnsaved(true);
    setBirdCameraNonce((n) => n + 1);
    setBirdStatus({
      type: 'success',
      text: 'Variación aleatoria coherente con la especie generada.',
    });
  }, []);

  const handleExportBirdJson = useCallback(() => {
    const json = serializeBirdConfig(birdDraft);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slug = (birdDraft.name || birdDraft.species)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${slug || 'ave'}.anima-bird.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    setBirdStatus({
      type: 'success',
      text: `JSON de ave exportado (${anchor.download}).`,
    });
  }, [birdDraft]);

  const handleImportBirdJsonFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const result = parseBirdConfigJson(text);
        if (!result.config) {
          setBirdStatus({
            type: 'error',
            text: `No se pudo importar: ${result.error ?? 'JSON inválido.'}`,
          });
          return;
        }
        const imported: BirdConfig = result.config;
        const collision = customBirds.some((b) => b.id === imported.id);
        const finalConfig: BirdConfig = collision
          ? { ...imported, id: generateBirdId(imported.species) }
          : imported;

        const saveRes = persistCustomBirds([...customBirds, finalConfig]);
        if (!saveRes.ok) {
          setBirdStatus({
            type: 'error',
            text: `Importado pero falló el guardado: ${saveRes.error ?? 'error de almacenamiento.'}`,
          });
          return;
        }
        setBirdDraft(cloneBirdConfig(finalConfig));
        setBirdAnimation(resolveCompatibleBirdAnimation(finalConfig.species, finalConfig.defaultAnimation));
        setBirdUndoStack([]);
        setBirdRedoStack([]);
        setBirdHasUnsaved(false);
        setBirdCameraView('tres_cuartos');
        setBirdCameraNonce((n) => n + 1);
        setBirdStatus({
          type: 'success',
          text: `«${finalConfig.name}» importado y guardado correctamente.`,
        });
      } catch {
        setBirdStatus({
          type: 'error',
          text: 'No se pudo leer el archivo JSON de ave.',
        });
      }
    },
    [customBirds, persistCustomBirds]
  );

  const handleSelectBirdCameraView = useCallback((view: BirdCameraViewId) => {
    setBirdCameraView(view);
    setIsFreeOrbit(false);
    setBirdCameraNonce((n) => n + 1);
  }, []);

  const handleSelectBirdAnimation = useCallback(
    (anim: BirdAnimationId) => {
      const resolved = resolveCompatibleBirdAnimation(birdDraft.species, anim);
      setBirdAnimation(resolved);
      setBirdAnimPlaying(true);
      if (resolved === 'posarse_rama' && birdDraft.perchSurface === 'suelo') {
        const sp = findBirdSpecies(birdDraft.species);
        if (sp.canPerchOnBranch) {
          setBirdDraft((prev) => ({ ...prev, perchSurface: 'rama' }));
        }
      }
    },
    [birdDraft.species, birdDraft.perchSurface]
  );

  const handleSelectBirdBehavior = useCallback((behavior: BirdBehaviorId) => {
    setBirdDraft((prev) => {
      if (prev.behavior === behavior) return prev;
      setBirdUndoStack((stack) => [...stack.slice(-39), cloneBirdConfig(prev)]);
      setBirdRedoStack([]);
      return {
        ...prev,
        behavior,
        updatedAt: new Date().toISOString(),
      };
    });
    setBirdHasUnsaved(true);
  }, []);

  const handleToggleBirdAnimPlaying = useCallback(() => {
    setBirdAnimPlaying((p) => !p);
  }, []);

  const handleToggleBirdOutline = useCallback(() => {
    setBirdOutline((o) => !o);
  }, []);

  // ── Vestidor (Phase 3: Professional Wardrobe & Equipment) handlers ─────────
  const isBuiltInVestidorTarget = (
    id: string
  ): id is (typeof BUILT_IN_WARDROBE_IDS)[number] =>
    (BUILT_IN_WARDROBE_IDS as readonly string[]).includes(id);

  const resolvedVestidorTargetId: 'pedro' | string =
    vestidorTargetId === 'pedro' ||
    isBuiltInVestidorTarget(vestidorTargetId) ||
    customCharacters.some((c) => c.id === vestidorTargetId)
      ? vestidorTargetId
      : 'pedro';

  const vestidorCharacterConfig: CharacterConfig | null = useMemo(() => {
    if (resolvedVestidorTargetId === 'pedro') return null;
    if (isBuiltInVestidorTarget(resolvedVestidorTargetId)) {
      const cfg = createCharacterConfigFromBuiltIn(resolvedVestidorTargetId);
      return {
        ...cfg,
        outfit: builtInOutfits[resolvedVestidorTargetId] ?? undefined,
      };
    }
    return customCharacters.find((c) => c.id === resolvedVestidorTargetId) ?? null;
  }, [resolvedVestidorTargetId, builtInOutfits, customCharacters]);

  const activeVestidorOutfit: OutfitConfig | null =
    resolvedVestidorTargetId === 'pedro'
      ? pedroOutfit
      : isBuiltInVestidorTarget(resolvedVestidorTargetId)
        ? builtInOutfits[resolvedVestidorTargetId] ?? null
        : vestidorCharacterConfig?.outfit ?? null;

  const commitVestidorOutfit = useCallback(
    (nextOutfit: OutfitConfig | null) => {
      const cleaned =
        nextOutfit && Object.keys(nextOutfit.slots).length > 0
          ? pruneUnusedCustomLogos({
              ...nextOutfit,
              updatedAt: new Date().toISOString(),
            })
          : null;

      if (resolvedVestidorTargetId === 'pedro') {
        setPedroOutfit(cleaned);
        savePedroOutfit(cleaned);
        return;
      }

      if (isBuiltInVestidorTarget(resolvedVestidorTargetId)) {
        setBuiltInOutfits((prev) => {
          const next = { ...prev, [resolvedVestidorTargetId]: cleaned };
          saveBuiltInOutfits(next);
          return next;
        });
        return;
      }

      const nextList = customCharacters.map((char) =>
        char.id === resolvedVestidorTargetId
          ? {
              ...char,
              outfit: cleaned ?? undefined,
              updatedAt: new Date().toISOString(),
            }
          : char
      );
      persistCustomList(nextList);
      setCreatorDraft((prev) =>
        prev.id === resolvedVestidorTargetId
          ? { ...prev, outfit: cleaned ?? undefined, updatedAt: new Date().toISOString() }
          : prev
      );
    },
    [resolvedVestidorTargetId, customCharacters, persistCustomList]
  );

  const handleSelectVestidorTarget = useCallback((targetId: 'pedro' | string) => {
    setVestidorTargetId(targetId);
    setVestidorStatus(null);
    setVestidorCameraNonce((n) => n + 1);
  }, []);

  const handleSelectVestidorCameraView = useCallback((view: CreatorCameraViewId) => {
    setVestidorCameraView(view);
    setVestidorCameraNonce((n) => n + 1);
  }, []);

  const handleRecenterVestidorCamera = useCallback(() => {
    setIsFreeOrbit(false);
    setVestidorCameraNonce((n) => n + 1);
  }, []);

  const handleSelectVestidorAction = useCallback((action: AnimaActionId) => {
    setVestidorAction(action);
    setVestidorAnimPlaying(true);
  }, []);

  const handleToggleVestidorAnimPlaying = useCallback(() => {
    setVestidorAnimPlaying((p) => !p);
  }, []);

  const handleEquipUniformPreset = useCallback(
    (presetId: string) => {
      const outfit = createOutfitFromUniformPreset(presetId);
      commitVestidorOutfit(outfit);
      setVestidorStatus({ type: 'success', text: `Equipado: ${outfit.name}` });
    },
    [commitVestidorOutfit]
  );

  const handleEquipSlotItem = useCallback(
    (slot: WardrobeSlotId, itemId: string) => {
      const item = findWardrobeItem(itemId);
      if (!item) return;
      const base = activeVestidorOutfit
        ? cloneOutfitConfig(activeVestidorOutfit)
        : createEmptyOutfitConfig('Conjunto personalizado');
      base.professionPresetId = undefined;
      base.slots[slot] = createDefaultSlotEntry(slot, item.id, {
        primaryColor: item.defaultPrimary,
        secondaryColor: item.defaultSecondary,
        material: item.defaultMaterial,
        anchorPoint: item.defaultAnchor,
      });
      commitVestidorOutfit(base);
      setVestidorStatus(null);
    },
    [activeVestidorOutfit, commitVestidorOutfit]
  );

  const handleRemoveSlotItem = useCallback(
    (slot: WardrobeSlotId) => {
      if (!activeVestidorOutfit) return;
      const base = cloneOutfitConfig(activeVestidorOutfit);
      delete base.slots[slot];
      base.professionPresetId = undefined;
      commitVestidorOutfit(Object.keys(base.slots).length > 0 ? base : null);
      setVestidorStatus(null);
    },
    [activeVestidorOutfit, commitVestidorOutfit]
  );

  const handleUpdateSlotEntry = useCallback(
    (slot: WardrobeSlotId, patch: Partial<WardrobeSlotEntry>) => {
      if (!activeVestidorOutfit) return;
      const current = activeVestidorOutfit.slots[slot];
      if (!current) return;
      const base = cloneOutfitConfig(activeVestidorOutfit);
      base.slots[slot] = { ...current, ...patch };
      commitVestidorOutfit(base);
    },
    [activeVestidorOutfit, commitVestidorOutfit]
  );

  const handleClearVestidorOutfit = useCallback(() => {
    commitVestidorOutfit(null);
    setVestidorStatus({
      type: 'success',
      text:
        resolvedVestidorTargetId === 'pedro'
          ? 'Uniforme original de Pedro restaurado.'
          : 'Prendas del vestidor retiradas.',
    });
  }, [commitVestidorOutfit, resolvedVestidorTargetId]);

  const handleRandomizeVestidorOutfit = useCallback(() => {
    const randomOutfit = generateRandomOutfit();
    commitVestidorOutfit(randomOutfit);
    setVestidorStatus({ type: 'success', text: 'Vestuario aleatorio generado.' });
  }, [commitVestidorOutfit]);

  const handleSaveVestidorOutfitAs = useCallback(
    (name: string) => {
      if (!activeVestidorOutfit || Object.keys(activeVestidorOutfit.slots).length === 0) return;
      const now = new Date().toISOString();
      const savedCopy = pruneUnusedCustomLogos({
        ...cloneOutfitConfig(activeVestidorOutfit),
        id: createOutfitId('saved'),
        name: name.trim() || 'Conjunto personalizado',
        createdAt: now,
        updatedAt: now,
      });
      const next = [savedCopy, ...savedOutfits];
      setSavedOutfits(next);
      saveSavedOutfits(next);
      commitVestidorOutfit(savedCopy);
      setVestidorStatus({ type: 'success', text: `Guardado: ${savedCopy.name}` });
    },
    [activeVestidorOutfit, savedOutfits, commitVestidorOutfit]
  );

  const handleApplySavedOutfit = useCallback(
    (outfitId: string) => {
      const found = savedOutfits.find((o) => o.id === outfitId);
      if (!found) return;
      commitVestidorOutfit(cloneOutfitConfig(found));
      setVestidorStatus({ type: 'success', text: `Aplicado: ${found.name}` });
    },
    [savedOutfits, commitVestidorOutfit]
  );

  const handleDeleteSavedOutfit = useCallback(
    (outfitId: string) => {
      const next = savedOutfits.filter((o) => o.id !== outfitId);
      setSavedOutfits(next);
      saveSavedOutfits(next);
      setVestidorStatus({ type: 'success', text: 'Conjunto eliminado.' });
    },
    [savedOutfits]
  );

  const handleExportVestidorOutfitJson = useCallback(() => {
    if (!activeVestidorOutfit) return;
    const json = serializeOutfitConfig(activeVestidorOutfit);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const slug = (activeVestidorOutfit.name || 'conjunto')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '');
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug || 'conjunto'}-anima-outfit.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setVestidorStatus({ type: 'success', text: 'Conjunto exportado (.json).' });
  }, [activeVestidorOutfit]);

  const handleImportVestidorOutfitJsonFile = useCallback(
    async (file: File) => {
      try {
        const raw = await file.text();
        const result = parseOutfitConfigJson(raw);
        if (!result.ok || !result.outfit) {
          setVestidorStatus({
            type: 'error',
            text: result.error || 'Archivo OutfitConfig inválido.',
          });
          return;
        }
        const imported = {
          ...result.outfit,
          id: createOutfitId('import'),
          updatedAt: new Date().toISOString(),
        };
        const nextSaved = [imported, ...savedOutfits];
        setSavedOutfits(nextSaved);
        saveSavedOutfits(nextSaved);
        commitVestidorOutfit(imported);
        setVestidorStatus({ type: 'success', text: `Importado: ${imported.name}` });
      } catch {
        setVestidorStatus({ type: 'error', text: 'No se pudo leer el archivo JSON.' });
      }
    },
    [savedOutfits, commitVestidorOutfit]
  );

  const handleUploadCustomPngLogo = useCallback(
    async (slot: WardrobeSlotId, file: File) => {
      if (!activeVestidorOutfit || !activeVestidorOutfit.slots[slot]) return;
      if (!file.name.toLowerCase().endsWith('.png') && file.type !== 'image/png') {
        setVestidorStatus({
          type: 'error',
          text: 'Selecciona una imagen PNG transparente.',
        });
        return;
      }
      try {
        const dataUrl = await convertPngFileToPortableDataUrl(file);
        const logoId = createOutfitId('logo');
        const cleanName = file.name.replace(/\.png$/i, '').slice(0, 28) || 'Logo PNG';
        const base = cloneOutfitConfig(activeVestidorOutfit);
        base.customLogos[logoId] = {
          id: logoId,
          name: cleanName,
          mimeType: 'image/png',
          dataUrl,
        };
        const currentEntry = base.slots[slot];
        if (currentEntry) {
          base.slots[slot] = {
            ...currentEntry,
            logo: {
              logoId: 'custom',
              customLogoId: logoId,
              placement:
                currentEntry.logo?.placement ??
                (slot === 'cabeza' ? 'gorra_frente' : 'pecho_centro'),
              scale: currentEntry.logo?.scale ?? 1.0,
            },
          };
        }
        commitVestidorOutfit(base);
        setVestidorStatus({ type: 'success', text: `Logotipo aplicado: ${cleanName}` });
      } catch (err) {
        setVestidorStatus({
          type: 'error',
          text: err instanceof Error ? err.message : 'Error al procesar PNG.',
        });
      }
    },
    [activeVestidorOutfit, commitVestidorOutfit]
  );

  // Video Studio real-time timeline playback loop (synced with audio & lip-sync)
  useEffect(() => {
    if (!videoPlaying || activeSection !== 'video' || videoIsExporting) return;

    const totalSec = Math.max(0.5, getTotalTimelineDuration(videoProject.shots));
    const startOffset =
      videoPlayheadRef.current >= totalSec - 0.05 ? 0 : Math.max(0, videoPlayheadRef.current);
    const startedAtMs = performance.now();
    let rafId = 0;
    let lastUiUpdateMs = 0;
    let audioStartedForRun = false;

    const audioEl = audioElementRef.current;
    if (audioEl) {
      audioEl.pause();
      audioEl.volume = Math.max(0, Math.min(1, videoProject.audio.volume));
    }

    const tick = (nowMs: number) => {
      const elapsedSec = (nowMs - startedAtMs) / 1000;
      const curSec = Math.min(totalSec, startOffset + elapsedSec);
      const frame = evaluateTimelineAtTime(videoProject, curSec);

      videoBridgeRef.current?.applyTimelineFrame(frame, videoProject.audio.syncLipSync);

      // Sync audible audio playback during preview
      if (
        videoProject.audio.includeAudio &&
        audioEl &&
        audioTrackRef.current &&
        frame.audioTimeSec !== null
      ) {
        const clipDur = audioTrackRef.current.durationSec;
        if (!audioStartedForRun && frame.audioTimeSec < clipDur - 0.05) {
          audioStartedForRun = true;
          try {
            audioEl.currentTime = frame.audioTimeSec;
            audioEl.volume = Math.max(0, Math.min(1, videoProject.audio.volume));
            void audioEl.play().catch(() => {});
          } catch {
            // Ignore autoplay restriction; lip-sync continues deterministically
          }
        } else if (audioStartedForRun && frame.audioTimeSec >= clipDur) {
          audioEl.pause();
        }
      }

      if (nowMs - lastUiUpdateMs >= 90 || curSec >= totalSec) {
        lastUiUpdateMs = nowMs;
        setVideoPlayheadSec(curSec);
        setVideoFadeAlpha((prev) =>
          Math.abs(prev - frame.fadeToBlackAlpha) < 0.008 ? prev : frame.fadeToBlackAlpha
        );
        setVideoSelectedShotIndex((prev) => (prev === frame.shotIndex ? prev : frame.shotIndex));
      }

      if (curSec >= totalSec) {
        if (audioEl) audioEl.pause();
        setVideoPlaying(false);
        setVideoFadeAlpha(0);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (audioEl) audioEl.pause();
    };
  }, [videoPlaying, activeSection, videoIsExporting, videoProject]);

  const handleSelectVideoShotStage = useCallback(
    (index: number, stage: VideoStageId) => {
      setVideoPlaying(false);
      setVideoStatus(null);
      setVideoExportError(null);
      const pedroHead = videoBridgeRef.current?.getPedroHeadPosition();
      const { startCamera, endCamera } = createDefaultCamerasForStage(stage, pedroHead);
      const nextShots = videoProject.shots.map((shot, i) => {
        if (i !== index) return shot;
        return {
          ...shot,
          stage,
          stageContext: undefined,
          startCamera,
          endCamera,
          overlay: {
            ...shot.overlay,
            showAnatomyLabels: isAnatomyVideoStage(stage),
          },
        };
      });
      const nextProj: VideoProject = {
        ...videoProject,
        stage,
        shots: nextShots,
      };
      setVideoProject(nextProj);
      const range = getShotTimeRange(nextShots, index);
      const prevShot = index > 0 ? nextShots[index - 1] : null;
      const previewTime =
        prevShot && prevShot.transition === 'fundido'
          ? Math.min(range.startSec + 0.55, (range.startSec + range.endSec) * 0.5)
          : range.startSec;
      setVideoSelectedShotIndex(index);
      setVideoPlayheadSec(previewTime);
      setVideoFadeAlpha(0);
      const meta = getVideoStageMeta(stage);
      setVideoStatus({
        type: 'success',
        text: `Toma ${index + 1} cambiada a ${meta.label}.`,
      });
      window.requestAnimationFrame(() => {
        const frame = evaluateTimelineAtTime(nextProj, previewTime);
        videoBridgeRef.current?.applyTimelineFrame(frame, false);
      });
    },
    [videoProject]
  );

  const handleLoadProceduralSoundtrack = useCallback(() => {
    attachProceduralShortSoundtrack();
    setVideoProject((prev) => ({
      ...prev,
      audio: {
        ...prev.audio,
        includeAudio: true,
        syncLipSync: false,
        audioOffsetSec: 0,
        volume: 0.9,
      },
    }));
    setVideoStatus({
      type: 'success',
      text: 'Banda sonora procedural de 15.0 s lista para vista previa y exportación.',
    });
  }, [attachProceduralShortSoundtrack]);

  const handleLoadVideoTemplate = useCallback(
    (templateId: VideoTemplateId) => {
      setVideoPlaying(false);
      setVideoExportError(null);
      const pedroHead = videoBridgeRef.current?.getPedroHeadPosition();
      const freshShots = createTemplateSequence(templateId, pedroHead);
      const firstStage = freshShots[0]?.stage ?? 'pedro';
      const tplMeta = VIDEO_TEMPLATES.find((t) => t.id === templateId);
      const isRomanSoap = templateId === 'imperio_romano_jabon';
      const wantsSoundtrack = tplMeta?.recommendedSoundtrackId === 'archivo_insolito_15s';
      if (isRomanSoap) {
        void attachRomanSoapMasterAudio();
      } else if (wantsSoundtrack) {
        attachProceduralShortSoundtrack();
      }
      const nextProj: VideoProject = {
        ...videoProject,
        stage: firstStage,
        aspectRatio: tplMeta?.defaultAspectRatio ?? videoProject.aspectRatio,
        resolution: isRomanSoap ? '1080p' : videoProject.resolution,
        shots: freshShots,
        audio:
          isRomanSoap || wantsSoundtrack
            ? {
                ...videoProject.audio,
                includeAudio: true,
                syncLipSync: false,
                audioOffsetSec: 0,
                volume: isRomanSoap ? 1.0 : 0.9,
              }
            : videoProject.audio,
      };
      setVideoProject(nextProj);
      setVideoSelectedShotIndex(0);
      setVideoPlayheadSec(0);
      setVideoFadeAlpha(0);
      setVideoStatus({
        type: 'success',
        text: isRomanSoap
          ? `Producción «${tplMeta?.label ?? templateId}» cargada en 1080×1920 con narración maestra y mezcla sincronizada (32.76 s).`
          : wantsSoundtrack
            ? `Corto «${tplMeta?.label ?? templateId}» cargado en 9:16 con banda sonora procedural (15.0 s).`
            : `Plantilla «${tplMeta?.label ?? templateId}» cargada (${freshShots.length} tomas).`,
      });
      window.requestAnimationFrame(() => {
        const frame = evaluateTimelineAtTime(nextProj, 0);
        videoBridgeRef.current?.applyTimelineFrame(frame, false);
      });
    },
    [videoProject, attachProceduralShortSoundtrack, attachRomanSoapMasterAudio]
  );

  const handleScrubVideo = useCallback(
    (timeSec: number) => {
      setVideoPlaying(false);
      if (audioElementRef.current) audioElementRef.current.pause();
      const frame = evaluateTimelineAtTime(videoProject, timeSec);
      setVideoPlayheadSec(frame.timeSec);
      setVideoSelectedShotIndex(frame.shotIndex);
      setVideoFadeAlpha(frame.fadeToBlackAlpha);
      videoBridgeRef.current?.applyTimelineFrame(frame, videoProject.audio.syncLipSync);
    },
    [videoProject]
  );

  const handleToggleVideoPlay = useCallback(() => {
    if (videoIsExporting) return;
    setVideoPlaying((prev) => {
      if (!prev) {
        const total = getTotalTimelineDuration(videoProject.shots);
        if (videoPlayheadRef.current >= total - 0.05) {
          setVideoPlayheadSec(0);
        }
      }
      return !prev;
    });
  }, [videoIsExporting, videoProject.shots]);

  const handleRewindVideo = useCallback(() => {
    handleScrubVideo(0);
  }, [handleScrubVideo]);

  const handleAddVideoShot = useCallback(() => {
    setVideoPlaying(false);
    const refShot =
      videoProject.shots[videoSelectedShotIndex] ??
      videoProject.shots[videoProject.shots.length - 1];
    const currentCam =
      videoBridgeRef.current?.captureCurrentCamera() ??
      cloneCameraKeyframe(refShot.endCamera);
    const nextIdx = videoProject.shots.length + 1;
    const inheritedStage = refShot?.stage ?? videoProject.stage;
    const newShot: VideoShot = {
      id: createShotId(),
      label: `Toma ${nextIdx}`,
      stage: inheritedStage,
      stageContext: refShot?.stageContext ? { ...refShot.stageContext } : undefined,
      overlay: createDefaultShotOverlay({
        showAnatomyLabels: isAnatomyVideoStage(inheritedStage),
      }),
      durationSec: 3.5,
      startCamera: cloneCameraKeyframe(currentCam),
      endCamera: applyCameraMotionPreset(currentCam, 'acercamiento'),
      easing: 'suave',
      transition: 'corte',
      pedroPose: 'relajado',
      pedroExpression: 'neutral',
      companionAction: 'idle',
    };
    const nextShots = [...videoProject.shots, newShot];
    const nextProj: VideoProject = {
      ...videoProject,
      shots: nextShots,
    };
    setVideoProject(nextProj);
    const nextRange = getShotTimeRange(nextShots, nextIdx - 1);
    setVideoSelectedShotIndex(nextIdx - 1);
    setVideoPlayheadSec(nextRange.startSec);
    setVideoStatus({ type: 'success', text: `Toma ${nextIdx} añadida desde la cámara actual.` });
    window.requestAnimationFrame(() => {
      const frame = evaluateTimelineAtTime(nextProj, nextRange.startSec);
      videoBridgeRef.current?.applyTimelineFrame(frame, false);
    });
  }, [videoProject, videoSelectedShotIndex]);

  const handleDuplicateVideoShot = useCallback((index: number) => {
    setVideoPlaying(false);
    setVideoProject((prev) => {
      const target = prev.shots[index];
      if (!target) return prev;
      const copy: VideoShot = {
        ...target,
        id: createShotId(),
        label: `${target.label} (copia)`,
        stageContext: target.stageContext ? { ...target.stageContext } : undefined,
        overlay: { ...target.overlay },
        startCamera: cloneCameraKeyframe(target.startCamera),
        endCamera: cloneCameraKeyframe(target.endCamera),
      };
      const next = [...prev.shots];
      next.splice(index + 1, 0, copy);
      return { ...prev, shots: next };
    });
    setVideoSelectedShotIndex(index + 1);
  }, []);

  const handleMoveVideoShot = useCallback((index: number, delta: -1 | 1) => {
    setVideoPlaying(false);
    const nextIdx = index + delta;
    setVideoProject((prev) => {
      if (nextIdx < 0 || nextIdx >= prev.shots.length) return prev;
      const next = [...prev.shots];
      const [item] = next.splice(index, 1);
      next.splice(nextIdx, 0, item);
      return { ...prev, shots: next };
    });
    setVideoSelectedShotIndex(Math.max(0, nextIdx));
  }, []);

  const handleDeleteVideoShot = useCallback((index: number) => {
    setVideoPlaying(false);
    setVideoProject((prev) => {
      if (prev.shots.length <= 1) return prev;
      const next = prev.shots.filter((_, i) => i !== index);
      return { ...prev, shots: next };
    });
    setVideoSelectedShotIndex((cur) => Math.max(0, Math.min(cur, videoProject.shots.length - 2)));
  }, [videoProject.shots.length]);

  const handleUpdateVideoShot = useCallback(
    (index: number, patch: Partial<VideoShot>) => {
      setVideoProject((prev) => {
        if (!prev.shots[index]) return prev;
        const next = [...prev.shots];
        const merged: VideoShot = {
          ...next[index],
          ...patch,
        };
        if (patch.durationSec !== undefined) {
          merged.durationSec = clampShotDuration(patch.durationSec);
        }
        next[index] = merged;
        const updatedProj: VideoProject = { ...prev, shots: next };
        if (
          !videoPlaying &&
          (patch.stageContext !== undefined ||
            patch.overlay !== undefined ||
            patch.pedroPose !== undefined ||
            patch.pedroExpression !== undefined ||
            patch.companionAction !== undefined)
        ) {
          window.requestAnimationFrame(() => {
            const frame = evaluateTimelineAtTime(updatedProj, videoPlayheadRef.current);
            videoBridgeRef.current?.applyTimelineFrame(frame, false);
          });
        }
        return updatedProj;
      });
    },
    [videoPlaying]
  );

  const handleCaptureShotStart = useCallback((index: number) => {
    const cam = videoBridgeRef.current?.captureCurrentCamera();
    if (!cam) return;
    handleUpdateVideoShot(index, { startCamera: cam });
    setVideoStatus({ type: 'success', text: `Encuadre inicial guardado en la toma ${index + 1}.` });
  }, [handleUpdateVideoShot]);

  const handleCaptureShotEnd = useCallback((index: number) => {
    const cam = videoBridgeRef.current?.captureCurrentCamera();
    if (!cam) return;
    handleUpdateVideoShot(index, { endCamera: cam });
    setVideoStatus({ type: 'success', text: `Encuadre final guardado en la toma ${index + 1}.` });
  }, [handleUpdateVideoShot]);

  const handlePreviewShotStart = useCallback(
    (index: number) => {
      setVideoPlaying(false);
      const shot = videoProject.shots[index];
      if (!shot) return;
      const range = getShotTimeRange(videoProject.shots, index);
      setVideoSelectedShotIndex(index);
      setVideoPlayheadSec(range.startSec);
      setVideoFadeAlpha(0);
      const frame = evaluateTimelineAtTime(videoProject, range.startSec);
      videoBridgeRef.current?.applyTimelineFrame(frame, false);
    },
    [videoProject]
  );

  const handlePreviewShotEnd = useCallback(
    (index: number) => {
      setVideoPlaying(false);
      const shot = videoProject.shots[index];
      if (!shot) return;
      const range = getShotTimeRange(videoProject.shots, index);
      const tEnd = Math.max(range.startSec, range.endSec - 0.05);
      setVideoSelectedShotIndex(index);
      setVideoPlayheadSec(tEnd);
      setVideoFadeAlpha(0);
      const frame = evaluateTimelineAtTime(videoProject, tEnd);
      videoBridgeRef.current?.applyTimelineFrame(frame, false);
    },
    [videoProject]
  );

  const handleApplyVideoMotionPreset = useCallback(
    (index: number, preset: VideoMotionPresetId) => {
      const shot = videoProject.shots[index];
      if (!shot) return;
      const head = videoBridgeRef.current?.getPedroHeadPosition();
      const nextEnd = applyCameraMotionPreset(shot.startCamera, preset, head);
      handleUpdateVideoShot(index, { endCamera: nextEnd });
      videoBridgeRef.current?.applyCameraKeyframe(nextEnd, false);
      setVideoStatus({ type: 'success', text: 'Movimiento rápido aplicado a la toma.' });
    },
    [videoProject.shots, handleUpdateVideoShot]
  );

  const handleUpdateVideoAudioSettings = useCallback(
    (patch: Partial<VideoProject['audio']>) => {
      setVideoProject((prev) => ({
        ...prev,
        audio: {
          ...prev.audio,
          ...patch,
        },
      }));
    },
    []
  );

  const handleSelectVideoAspectRatio = useCallback((aspectRatio: VideoAspectRatioId) => {
    setVideoProject((prev) => ({ ...prev, aspectRatio }));
  }, []);

  const handleSelectVideoResolution = useCallback((resolution: VideoResolutionId) => {
    setVideoProject((prev) => ({ ...prev, resolution }));
  }, []);

  const handleToggleVideoSafeGrid = useCallback(() => {
    setVideoProject((prev) => ({ ...prev, showSafeGrid: !prev.showSafeGrid }));
  }, []);

  const handleExportVideoScriptJson = useCallback(() => {
    const json = serializeVideoProject(videoProject);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `guion-${videoProject.stage}-${videoProject.aspectRatio.replace(':', 'x')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setVideoStatus({ type: 'success', text: 'Guion de tomas guardado en JSON.' });
  }, [videoProject]);

  const handleImportVideoScriptJson = useCallback(async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseVideoProjectJson(text);
      if (!parsed.ok) {
        setVideoStatus({ type: 'error', text: parsed.error });
        return;
      }
      setVideoPlaying(false);
      setVideoProject(parsed.project);
      setVideoSelectedShotIndex(0);
      setVideoPlayheadSec(0);
      setVideoFadeAlpha(0);
      setVideoStatus({
        type: 'success',
        text: `Guion cargado (${parsed.project.shots.length} tomas).`,
      });
      window.requestAnimationFrame(() => {
        const frame = evaluateTimelineAtTime(parsed.project, 0);
        videoBridgeRef.current?.applyTimelineFrame(frame, false);
      });
    } catch {
      setVideoStatus({ type: 'error', text: 'No se pudo leer el archivo JSON del guion.' });
    }
  }, []);

  const handleCancelVideoExport = useCallback(() => {
    videoExportAbortRef.current?.abort();
  }, []);

  const runVideoExport = useCallback(async (allowSilentExport: boolean) => {
    const bridge = videoBridgeRef.current;
    if (!bridge || videoIsExporting) return;

    setVideoPlaying(false);
    stopAudioPlayback(false);
    setVideoExportError(null);
    setVideoExportAudioBlocked(false);
    setVideoStatus(null);
    setVideoIsExporting(true);
    setVideoExportProgress({
      progress: 0,
      elapsedSec: 0,
      totalSec: getTotalTimelineDuration(videoProject.shots),
      shotIndex: 0,
      shotLabel: videoProject.shots[0]?.label ?? 'Toma 1',
    });

    const controller = new AbortController();
    videoExportAbortRef.current = controller;

    try {
      const result = await exportTimelineVideo({
        project: videoProject,
        audioBlob: audioBlobRef.current,
        fps: 30,
        signal: controller.signal,
        beginViewportExport: (w, h) => bridge.beginExport(w, h),
        renderViewportFrame: (frame, ctx, w, h) =>
          bridge.renderExportFrame(frame, videoProject.audio.syncLipSync, ctx, w, h),
        endViewportExport: () => bridge.endExport(),
        onProgress: (prog) => setVideoExportProgress(prog),
        allowSilentExport,
      });

      setVideoExportResult((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return result;
      });
      setVideoStatus({
        type: 'success',
        text: `Video ${result.formatLabel} exportado (${result.width}×${result.height}).`,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'No se pudo exportar el video en este dispositivo.';
      if (
        err instanceof UniversalExportError &&
        (err.info.code === 'AUDIO_REQUIRED' || err.info.code === 'AUDIO_DECODE_FAILED')
      ) {
        // INF3.0 (#3): el audio es obligatorio; se ofrece exportar sin audio solo como elección explícita.
        setVideoExportAudioBlocked(true);
        setVideoExportError(message);
      } else if (!message.toLowerCase().includes('cancelada')) {
        setVideoExportError(message);
      } else {
        setVideoStatus({ type: 'error', text: 'Exportación cancelada.' });
      }
    } finally {
      videoExportAbortRef.current = null;
      setVideoIsExporting(false);
      setVideoExportProgress(null);
    }
  }, [stopAudioPlayback, videoIsExporting, videoProject]);
  const handleStartVideoExport = useCallback(() => void runVideoExport(false), [runVideoExport]);
  const handleExportVideoWithoutAudio = useCallback(() => void runVideoExport(true), [runVideoExport]);

  const handleDownloadExportedVideo = useCallback(
    (res: VideoExportResult) => {
      const a = document.createElement('a');
      a.href = res.url;
      a.download = `pedro-${videoProject.stage}-${videoProject.aspectRatio.replace(':', 'x')}.${res.extension}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    },
    [videoProject.aspectRatio, videoProject.stage]
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === 'h') {
        handleToggleCleanScreen();
        return;
      }
      if (event.key === 'Escape') {
        if (videoIsExporting) {
          handleCancelVideoExport();
          return;
        }
        if (cleanScreen) {
          handleToggleCleanScreen();
          return;
        }
        if (mobileToolsOpen) {
          setMobileToolsOpen(false);
          return;
        }
      }
      if (activeSection === 'pedro') {
        const idx = Number(event.key) - 1;
        if (idx >= 0 && idx < CAMERA_VIEW_ORDER.length) {
          handleSelectView(CAMERA_VIEW_ORDER[idx]);
        } else if (key === 't') {
          handleSelectPose('tpose');
        } else if (key === 'r') {
          handleSelectPose('relajado');
        }
      } else if (activeSection === 'personajes') {
        const idx = Number(event.key) - 1;
        if (idx >= 0 && idx < ANIMA_CHARACTER_ORDER.length) {
          handleSelectAnimaCharacter(ANIMA_CHARACTER_ORDER[idx]);
        } else if (event.code === 'Space') {
          event.preventDefault();
          handleToggleAnimaAnimPlaying();
        }
      } else if (activeSection === 'cara_voz') {
        if (event.code === 'Space' && audioTrackRef.current) {
          event.preventDefault();
          handleToggleAudioPlay();
        }
      } else if (activeSection === 'casa' && activeScenario === 'ultimo_tren') {
        const idx = Number(event.key) - 1;
        if (idx >= 0 && idx < TRAIN_VIEWS.length) {
          handleSelectTrainView(TRAIN_VIEWS[idx].id);
        } else if (key === 't') {
          handleSelectPose('tpose');
        } else if (key === 'r') {
          handleSelectPose('relajado');
        }
      } else if (activeSection === 'casa') {
        const idx = Number(event.key) - 1;
        if (idx >= 0 && idx < HOUSE_VIEWS.length) {
          handleSelectHouseView(HOUSE_VIEWS[idx].id);
        } else if (key === 't') {
          handleSelectPose('tpose');
        } else if (key === 'r') {
          handleSelectPose('relajado');
        } else if (key === 'n') {
          handleToggleHouseNight();
        }
      } else if (activeSection === 'creador') {
        const views: CreatorCameraViewId[] = ['frontal', 'lateral', 'posterior', 'primer_plano'];
        const idx = Number(event.key) - 1;
        if (idx >= 0 && idx < views.length) {
          handleSelectCreatorCameraView(views[idx]);
        } else if (event.code === 'Space') {
          event.preventDefault();
          handleToggleCreatorAnimPlaying();
        }
      } else if (activeSection === 'animales') {
        const views: AnimalCameraViewId[] = ['frontal', 'lateral', 'posterior', 'superior'];
        const idx = Number(event.key) - 1;
        if (idx >= 0 && idx < views.length) {
          handleSelectAnimalCameraView(views[idx]);
        } else if (event.code === 'Space') {
          event.preventDefault();
          handleToggleAnimalAnimPlaying();
        }
      } else if (activeSection === 'laboratorio') {
        if (event.code === 'Space') {
          event.preventDefault();
          facialLab.onTogglePlay();
        }
      } else if (activeSection === 'video') {
        if (event.code === 'Space') {
          event.preventDefault();
          handleToggleVideoPlay();
        }
      } else {
        const order = PROP_CATEGORIES[activePropCategory].propOrder;
        const idx = Number(event.key) - 1;
        if (idx >= 0 && idx < order.length) {
          handleSelectProp(order[idx]);
        } else if (
          event.code === 'Space' &&
          (activeProp === 'trafico_embotellamiento' || activeProp === 'flujo_paquetes')
        ) {
          event.preventDefault();
          handleToggleSimPlaying();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeSection,
    activeScenario,
    activePropCategory,
    activeProp,
    cleanScreen,
    mobileToolsOpen,
    videoIsExporting,
    handleToggleCleanScreen,
    handleCancelVideoExport,
    handleSelectView,
    handleSelectPose,
    handleSelectProp,
    handleToggleSimPlaying,
    handleToggleAudioPlay,
    handleSelectHouseView,
    handleToggleHouseNight,
    handleSelectTrainView,
    handleSelectAnimaCharacter,
    handleToggleAnimaAnimPlaying,
    handleSelectCreatorCameraView,
    handleToggleCreatorAnimPlaying,
    handleSelectAnimalCameraView,
    handleToggleAnimalAnimPlaying,
    handleToggleVideoPlay,
    facialLab,
  ]);

  const handleSelectAnatomyOrgan = useCallback(
    (organId: Parameters<typeof anatomyLab.selectOrgan>[0]) => {
      anatomyLab.selectOrgan(organId, false);
    },
    [anatomyLab.selectOrgan]
  );

  const handleSelectVeterinaryOrgan = useCallback(
    (organId: Parameters<typeof veterinaryLab.selectOrgan>[0]) => {
      veterinaryLab.selectOrgan(organId, false);
    },
    [veterinaryLab.selectOrgan]
  );

  // ── Historical Civilization Studio handlers ────────────────────────────────
  const handleToggleConstantinopleSector = useCallback((sector: ConstantinopleSectorId) => {
    setHistoricalStudioState((prev) => ({
      ...prev,
      constantinople: {
        ...prev.constantinople,
        sectors: {
          ...prev.constantinople.sectors,
          [sector]: !prev.constantinople.sectors[sector],
        },
      },
    }));
  }, []);

  const handleSelectConstantinopleCamera = useCallback((cam: ConstantinopleCameraId) => {
    setHistoricalStudioState((prev) => ({
      ...prev,
      constantinople: { ...prev.constantinople, cameraView: cam },
    }));
    setIsFreeOrbit(false);
    setHistoricalCameraNonce((n) => n + 1);
  }, []);

  const handleToggleConstantinopleWaves = useCallback(() => {
    setHistoricalStudioState((prev) => ({
      ...prev,
      constantinople: {
        ...prev.constantinople,
        seaWaveMotion: !prev.constantinople.seaWaveMotion,
      },
    }));
  }, []);

  const handleSelectForumCamera = useCallback((cam: RomanForumCameraId) => {
    setHistoricalStudioState((prev) => ({ ...prev, forumCamera: cam }));
    setIsFreeOrbit(false);
    setHistoricalCameraNonce((n) => n + 1);
  }, []);

  const handleSelectCampCamera = useCallback((cam: LegionCampCameraId) => {
    setHistoricalStudioState((prev) => ({ ...prev, campCamera: cam }));
    setIsFreeOrbit(false);
    setHistoricalCameraNonce((n) => n + 1);
  }, []);

  const handleSelectConstructionCamera = useCallback((cam: ConstructionCameraId) => {
    setHistoricalStudioState((prev) => ({
      ...prev,
      construction: { ...prev.construction, cameraView: cam },
    }));
    setIsFreeOrbit(false);
    setHistoricalCameraNonce((n) => n + 1);
  }, []);

  const handleSelectConstructionPreset = useCallback((preset: ProgressiveStructurePresetId) => {
    setHistoricalStudioState((prev) => ({
      ...prev,
      construction: { ...prev.construction, presetId: preset },
    }));
  }, []);

  const handleChangeConstructionProgress = useCallback((pct: number) => {
    setHistoricalStudioState((prev) => ({
      ...prev,
      construction: { ...prev.construction, progressPct: Math.max(0, Math.min(100, pct)) },
    }));
  }, []);

  const handleToggleConstructionTimelapse = useCallback(() => {
    setHistoricalStudioState((prev) => ({
      ...prev,
      construction: {
        ...prev.construction,
        timelapsePlaying: !prev.construction.timelapsePlaying,
      },
    }));
  }, []);

  const handleChangeConstructionSpeed = useCallback((speed: number) => {
    setHistoricalStudioState((prev) => ({
      ...prev,
      construction: { ...prev.construction, timelapseSpeed: speed },
    }));
  }, []);

  const handleSelectBathroomCamera = useCallback((cam: BathroomCameraId) => {
    setBathroomCamera(cam);
    setIsFreeOrbit(false);
    setHistoricalCameraNonce((n) => n + 1);
  }, []);

  const handleUpdateBathroomState = useCallback((patch: Partial<BathroomSceneState>) => {
    setHistoricalStudioState((prev) => ({
      ...prev,
      bathroom: { ...prev.bathroom, ...patch },
    }));
    if (patch.activeAction) {
      setActiveHistoricalAction(patch.activeAction);
    }
    if (patch.actorCharacterId) {
      setSelectedHistoricalActorId(patch.actorCharacterId);
    }
  }, []);

  const handleSelectHistoricalArchetype = useCallback((archetypeId: HistoricalCharacterArchetypeId) => {
    setSelectedArchetypeId(archetypeId);
    const meta = HISTORICAL_ARCHETYPES.find((a) => a.id === archetypeId);
    if (meta) {
      setActiveHistoricalAction(meta.defaultAction);
      setHistoricalActionPlaying(true);
    }
  }, []);

  const handleSelectHistoricalActor = useCallback((actorId: string) => {
    setSelectedHistoricalActorId(actorId);
    if (
      actorId === 'daniel' ||
      actorId === 'pedro' ||
      actorId === 'elena-adult-f' ||
      actorId === 'leo' ||
      actorId === 'rosa'
    ) {
      setHistoricalStudioState((prev) => ({
        ...prev,
        bathroom: { ...prev.bathroom, actorCharacterId: actorId },
      }));
    }
  }, []);

  const handleSelectHistoricalAction = useCallback((actionId: HistoricalAnimationId) => {
    setActiveHistoricalAction(actionId);
    setHistoricalActionPlaying(true);
    setHistoricalStudioState((prev) => ({
      ...prev,
      bathroom: { ...prev.bathroom, activeAction: actionId, actionPlaying: true },
    }));
  }, []);

  const handleToggleHistoricalActionPlaying = useCallback(() => {
    setHistoricalActionPlaying((p) => !p);
  }, []);

  const handleEquipArchetypeInVestidor = useCallback(() => {
    const meta = HISTORICAL_ARCHETYPES.find((a) => a.id === selectedArchetypeId);
    const presetId = meta?.uniformPresetId ?? 'legionario_romano';
    const outfit = createOutfitFromHistoricalPreset(presetId);
    const target = selectedHistoricalActorId || 'pedro';
    if (target === 'pedro') {
      setPedroOutfit(outfit);
      savePedroOutfit(outfit);
    } else if (isBuiltInVestidorTarget(target)) {
      setBuiltInOutfits((prev) => {
        const next = { ...prev, [target]: outfit };
        saveBuiltInOutfits(next);
        return next;
      });
    } else if (customCharacters.some((c) => c.id === target)) {
      const nextList = customCharacters.map((c) =>
        c.id === target ? { ...c, outfit, updatedAt: new Date().toISOString() } : c
      );
      persistCustomList(nextList);
    } else {
      setPedroOutfit(outfit);
      savePedroOutfit(outfit);
    }
    setVestidorTargetId(target);
    setVestidorStatus({ type: 'success', text: `Equipado: ${outfit.name}` });
    setActiveSection('vestidor');
    setVestidorCameraNonce((n) => n + 1);
  }, [selectedArchetypeId, selectedHistoricalActorId, customCharacters, persistCustomList]);

  const handleUpdateCrowdConfig = useCallback((patch: Partial<CrowdGeneratorConfig>) => {
    setHistoricalStudioState((prev) => ({
      ...prev,
      crowd: { ...prev.crowd, ...patch },
    }));
  }, []);

  const handleSelectCrowdPreset = useCallback((presetId: CrowdPresetId) => {
    const preset = CROWD_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setHistoricalStudioState((prev) => ({
      ...prev,
      crowd: {
        ...prev.crowd,
        enabled: true,
        presetId,
        archetypeId: preset.archetypeId,
        count: preset.count,
        rows: preset.rows,
        columns: preset.columns,
        spacingMeters: preset.spacingMeters,
        animationId: preset.animationId,
      },
    }));
  }, []);

  const handleUpdateNavalConfig = useCallback((patch: Partial<NavalSceneConfig>) => {
    setHistoricalStudioState((prev) => ({
      ...prev,
      naval: { ...prev.naval, ...patch },
    }));
  }, []);

  const handleDownloadTradeRoutesJson = useCallback(() => {
    const json = serializeTradeRouteNetwork(tradeRouteNetwork);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rutas_comerciales_roma_constantinopla.json';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [tradeRouteNetwork]);

  const handleExportAnimaBundle = useCallback(() => {
    animaExportBridgeRef.current?.();
  }, []);

  const handleToggleHistoricalShadows = useCallback(() => {
    setHistoricalStudioState((prev) => ({
      ...prev,
      shadowsEnabled: !prev.shadowsEnabled,
    }));
  }, []);

  const handleChangeHistoricalRenderDistanceScale = useCallback((scale: number) => {
    setHistoricalStudioState((prev) => ({
      ...prev,
      renderDistanceScale: scale,
    }));
  }, []);

  const handleOpenComedyTemplateVideo = useCallback(() => {
    handleLoadVideoTemplate('imperio_romano_jabon');
    setActiveSection('video');
  }, [handleLoadVideoTemplate]);

  const handleRecenterHistoricalCamera = useCallback(() => {
    setIsFreeOrbit(false);
    setHistoricalCameraNonce((n) => n + 1);
  }, []);

  // =========================================================================
  // UNIFIED STUDIO 1.0 — 5-Area Orchestration, Theme, Projects & Library
  // =========================================================================
  const [studioPrefs, setStudioPrefs] = useState(loadStudioPreferences);
  const [studioProjects, setStudioProjects] = useState<StudioProjectRecord[]>(loadStudioProjects);
  const [isDesktopStudio, setIsDesktopStudio] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  // INF3.0 #22: controlador único de workspaces (src/app/workspaceController.ts) en lugar de 10 booleanos.
  // Un workspace con una exportación en curso queda RETENIDO (montado y oculto) al cerrar o cambiar de área.
  const [workspaceState, setWorkspaceState] = useState<WorkspaceControllerState>(() =>
    workspaceStateFromFlags({
      planetStudio: (() => {
        if (typeof window === 'undefined') return false;
        const params = new URLSearchParams(window.location.search);
        return Boolean(params.get('planetDemo') || params.get('tool') === 'planet_studio');
      })(),
      actionCinema: (() => {
        if (typeof window === 'undefined') return false;
        const params = new URLSearchParams(window.location.search);
        return params.get('production') === 'ultimo_golpe' || params.get('section') === 'cine_accion';
      })(),
      frecuencia404: (() => {
        if (typeof window === 'undefined') return false;
        const prod = new URLSearchParams(window.location.search).get('production');
        return prod === 'frecuencia_404' || prod === 'voz_viva' || prod === 'platica_entrada' || prod === 'carrera_banqueta';
      })(),
      algoAprendiendo: (() => {
        if (typeof window === 'undefined') return false;
        return new URLSearchParams(window.location.search).get('production') === 'algo_aprendiendo';
      })(),
      ultimoTren: (() => {
        if (typeof window === 'undefined') return false;
        return new URLSearchParams(window.location.search).get('production') === 'ultimo_tren';
      })(),
      saltoMirador: (() => {
        if (typeof window === 'undefined') return false;
        return new URLSearchParams(window.location.search).get('production') === 'salto_mirador';
      })(),
      archivoSilla: (() => {
        if (typeof window === 'undefined') return false;
        return new URLSearchParams(window.location.search).get('production') === 'silla_archivo_insolito';
      })(),
      filmoteca: (() => {
        if (typeof window === 'undefined') return false;
        const params = new URLSearchParams(window.location.search);
        return params.get('section') === 'filmoteca' || params.get('studio') === 'filmoteca';
      })(),
      audioStudio: (() => {
        if (typeof window === 'undefined') return false;
        const params = new URLSearchParams(window.location.search);
        return params.get('section') === 'audio_studio' || params.get('tool') === 'audio_studio';
      })(),
      voiceStudio: (() => {
        if (typeof window === 'undefined') return false;
        const params = new URLSearchParams(window.location.search);
        return params.get('section') === 'voice_studio' || params.get('tool') === 'voice_studio';
      })(),
      musicStudio: (() => {
        if (typeof window === 'undefined') return false;
        const params = new URLSearchParams(window.location.search);
        return params.get('section') === 'music_studio' || params.get('tool') === 'music_studio';
      })(),
    })
  );
  const [activeArea, setActiveArea] = useState<StudioAreaId>(() => {
    if (typeof window === 'undefined') return 'inicio';
    const params = new URLSearchParams(window.location.search);
    const areaParam = params.get('area');
    if (
      areaParam === 'inicio' ||
      areaParam === 'recursos' ||
      areaParam === 'taller' ||
      areaParam === 'estudio' ||
      areaParam === 'exportar'
    ) {
      return areaParam;
    }
    // INF3.0: si la URL abrió un workspace, su área «hogar» manda (misma tabla que la navegación normal).
    const workspaceArea = initialAreaForWorkspace(workspaceState, null);
    if (workspaceArea) return workspaceArea;
    if (
      params.get('production') === 'ultimo_golpe' ||
      params.get('section') === 'cine_accion' ||
      params.get('production') === 'frecuencia_404' ||
      params.get('production') === 'voz_viva' ||
      params.get('production') === 'platica_entrada' ||
      params.get('production') === 'carrera_banqueta' ||
      params.get('production') === 'algo_aprendiendo' ||
      params.get('production') === 'ultimo_tren' ||
      params.get('production') === 'salto_mirador' ||
      params.get('production') === 'silla_archivo_insolito'
    ) {
      return 'estudio';
    }
    if (
      params.get('section') === 'audio_studio' ||
      params.get('tool') === 'audio_studio' ||
      params.get('section') === 'voice_studio' ||
      params.get('tool') === 'voice_studio' ||
      params.get('section') === 'music_studio' ||
      params.get('tool') === 'music_studio'
    ) {
      return 'taller';
    }
    if (params.get('planetDemo') || params.get('tool') === 'planet_studio') {
      return 'taller';
    }
    if (
      params.get('section') ||
      params.get('scenario') ||
      params.get('mode') ||
      params.get('prod') ||
      params.get('renderMode') ||
      params.get('capture')
    ) {
      return getAreaForSection(initialLaunch.section);
    }
    return 'inicio';
  });
  const workspaceStateRef = useRef(workspaceState);
  workspaceStateRef.current = workspaceState;
  const isOwnerExporting = useCallback((id: StudioWorkspaceId) => universalExportManager.hasActiveJobFor(id), []);
  const exportJobsSnapshot = useExportJobs();
  useEffect(() => {
    // Al terminar una exportación, el workspace retenido se desmonta y libera su WebGL/memoria.
    setWorkspaceState((st) => releaseFinishedExports(st, isOwnerExporting));
  }, [exportJobsSnapshot, isOwnerExporting]);
  const cinematicProductionActive = workspaceState.active !== null && EXPORTING_WORKSPACES.has(workspaceState.active);
  const planetStudioActive = workspaceState.active === 'planetStudio';
  const setPlanetStudioActive = useCallback(
    (value: boolean) => setWorkspaceState((st) => setWorkspaceActive(st, 'planetStudio', value, isOwnerExporting)),
    [isOwnerExporting]
  );
  const actionCinemaActive = workspaceState.active === 'actionCinema';
  const setActionCinemaActive = useCallback(
    (value: boolean) => setWorkspaceState((st) => setWorkspaceActive(st, 'actionCinema', value, isOwnerExporting)),
    [isOwnerExporting]
  );
  const frecuencia404Active = workspaceState.active === 'frecuencia404';
  const setFrecuencia404Active = useCallback(
    (value: boolean) => setWorkspaceState((st) => setWorkspaceActive(st, 'frecuencia404', value, isOwnerExporting)),
    [isOwnerExporting]
  );
  const algoAprendiendoActive = workspaceState.active === 'algoAprendiendo';
  const setAlgoAprendiendoActive = useCallback(
    (value: boolean) => setWorkspaceState((st) => setWorkspaceActive(st, 'algoAprendiendo', value, isOwnerExporting)),
    [isOwnerExporting]
  );
  const ultimoTrenActive = workspaceState.active === 'ultimoTren';
  const setUltimoTrenActive = useCallback(
    (value: boolean) => setWorkspaceState((st) => setWorkspaceActive(st, 'ultimoTren', value, isOwnerExporting)),
    [isOwnerExporting]
  );
  const archivoSillaActive = workspaceState.active === 'archivoSilla';
  const setArchivoSillaActive = useCallback(
    (value: boolean) => setWorkspaceState((st) => setWorkspaceActive(st, 'archivoSilla', value, isOwnerExporting)),
    [isOwnerExporting]
  );
  const saltoMiradorActive = workspaceState.active === 'saltoMirador';
  const setSaltoMiradorActive = useCallback(
    (value: boolean) => setWorkspaceState((st) => setWorkspaceActive(st, 'saltoMirador', value, isOwnerExporting)),
    [isOwnerExporting]
  );
  const filmotecaActive = workspaceState.active === 'filmoteca';
  const setFilmotecaActive = useCallback(
    (value: boolean) => setWorkspaceState((st) => setWorkspaceActive(st, 'filmoteca', value, isOwnerExporting)),
    [isOwnerExporting]
  );
  const audioStudioActive = workspaceState.active === 'audioStudio';
  const setAudioStudioActive = useCallback(
    (value: boolean) => setWorkspaceState((st) => setWorkspaceActive(st, 'audioStudio', value, isOwnerExporting)),
    [isOwnerExporting]
  );
  const voiceStudioActive = workspaceState.active === 'voiceStudio';
  const setVoiceStudioActive = useCallback(
    (value: boolean) => setWorkspaceState((st) => setWorkspaceActive(st, 'voiceStudio', value, isOwnerExporting)),
    [isOwnerExporting]
  );
  const musicStudioActive = workspaceState.active === 'musicStudio';
  const setMusicStudioActive = useCallback(
    (value: boolean) => setWorkspaceState((st) => setWorkspaceActive(st, 'musicStudio', value, isOwnerExporting)),
    [isOwnerExporting]
  );
  /** Confirmación antes de abrir un workspace pesado mientras otro exporta (nunca cancela en silencio). */
  const confirmWorkspaceSwitch = useCallback(
    (target: StudioWorkspaceId, remountsTarget = false): boolean => {
      const plan = planWorkspaceSwitch(workspaceStateRef.current, target, isOwnerExporting, {
        remountsTarget,
        progressLabel: (id) => {
          const job = universalExportManager.activeJobs().find((j) => j.ownerId === id);
          return job ? ` (${Math.round(job.percent)} %)` : '';
        },
      });
      if (plan.kind === 'proceed') return true;
      if (typeof window === 'undefined' || !window.confirm(plan.message)) return false;
      if (plan.kind === 'confirm_cancel') {
        for (const job of universalExportManager.activeJobs()) {
          if (job.ownerId === plan.exportingId) {
            universalExportManager.cancel(job.id, 'Cancelada al abrir otra versión de la producción (confirmado por el usuario)');
          }
        }
      }
      return true;
    },
    [isOwnerExporting]
  );
  // Voice Engine 2.0: la demo «Voz Viva» reutiliza el workspace del observatorio como variante.
  // Human Presence 2.1: «Plática antes de entrar» también es una variante (exterior cálido, mismo workspace).
  const [frecuencia404Variant, setFrecuencia404Variant] = useState<'frecuencia_404' | 'voz_viva' | 'platica_entrada' | 'carrera_banqueta'>(() => {
    if (typeof window === 'undefined') return 'frecuencia_404';
    const prod = new URLSearchParams(window.location.search).get('production');
    return prod === 'voz_viva' ? 'voz_viva' : prod === 'platica_entrada' ? 'platica_entrada' : prod === 'carrera_banqueta' ? 'carrera_banqueta' : 'frecuencia_404';
  });
  const frecuencia404VariantRef = useRef(frecuencia404Variant);
  frecuencia404VariantRef.current = frecuencia404Variant;
  const [frecuencia404InitialTimeSec, setFrecuencia404InitialTimeSec] = useState<number>(() => {
    if (typeof window === 'undefined') return 26.5;
    const sp = new URLSearchParams(window.location.search);
    const raw = sp.get('time');
    const fallback = sp.get('production') === 'platica_entrada' || sp.get('production') === 'carrera_banqueta' ? 0 : 26.5;
    const parsed = raw !== null ? Number(raw) : fallback;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  });
  const [algoAprendiendoInitialTimeSec, setAlgoAprendiendoInitialTimeSec] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    const raw = new URLSearchParams(window.location.search).get('time');
    const parsed = raw !== null ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  });
  const [ultimoTrenInitialTimeSec, setUltimoTrenInitialTimeSec] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    const raw = new URLSearchParams(window.location.search).get('time');
    const parsed = raw !== null ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  });
  const [saltoMiradorInitialTimeSec, setSaltoMiradorInitialTimeSec] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    const raw = new URLSearchParams(window.location.search).get('time');
    const parsed = raw !== null ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  });
  const [actionCinemaInitialTimeSec, setActionCinemaInitialTimeSec] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    const raw = new URLSearchParams(window.location.search).get('time');
    const parsed = raw !== null ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  });
  const [actionCinemaInitialPaused, setActionCinemaInitialPaused] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const raw = new URLSearchParams(window.location.search).get('paused');
    if (raw === '0' || raw === 'false') return false;
    return true;
  });
  const [actionCinemaInitialRevision, setActionCinemaInitialRevision] =
    useState<ProductionRevisionId>(() => {
      if (typeof window === 'undefined') return 'revision_01';
      const raw = new URLSearchParams(window.location.search).get('revision');
      return raw === 'original' || raw === 'original_v1' || raw === 'v1'
        ? 'original_v1'
        : 'revision_01';
    });
  const [actionCinemaLaunchNonce, setActionCinemaLaunchNonce] = useState<number>(0);
  const [audioStudioInitialTab, setAudioStudioInitialTab] = useState<AudioStudioTabId>(() => {
    if (typeof window === 'undefined') return 'library';
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (
      tab === 'library' ||
      tab === 'voice' ||
      tab === 'music' ||
      tab === 'sfx' ||
      tab === 'mixer' ||
      tab === 'dialogue' ||
      tab === 'subtitles'
    ) {
      return tab;
    }
    return 'library';
  });
  const [audioStudioLaunchNonce, setAudioStudioLaunchNonce] = useState<number>(0);
  const [voiceStudioInitial, setVoiceStudioInitial] = useState<{
    text?: string;
    profileId?: string;
  }>({});
  const [pendingCinemaVoiceLine, setPendingCinemaVoiceLine] =
    useState<ElUltimoGolpeWorkspaceProps['incomingVoiceLine']>(null);
  const [pendingCinemaMusicComposition, setPendingCinemaMusicComposition] =
    useState<ElUltimoGolpeWorkspaceProps['incomingMusicComposition']>(null);
  const [planetInitialBodyId, setPlanetInitialBodyId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('planetBody');
  });
  const [planetInitialDemoId, setPlanetInitialDemoId] = useState<PlanetDemoId | null>(() => {
    if (typeof window === 'undefined') return null;
    const d = new URLSearchParams(window.location.search).get('planetDemo');
    return (d as PlanetDemoId) || null;
  });
  const [customPlanets, setCustomPlanets] = useState<CelestialBodyProfile[]>(() =>
    loadSavedCustomPlanets()
  );
  const [activeEstudioTab, setActiveEstudioTab] = useState<EstudioSubTabId>('proyecto');
  const [tallerKindOverride, setTallerKindOverride] = useState<ResourceKindId | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(false);

  useEffect(() => {
    applyThemeToDocument(studioPrefs.theme);
    saveStudioPreferences(studioPrefs);
  }, [studioPrefs]);

  useEffect(() => {
    saveStudioProjects(studioProjects);
  }, [studioProjects]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setIsDesktopStudio(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Persist last active workspace whenever working inside Taller or Estudio
  useEffect(() => {
    if (activeArea === 'taller' || activeArea === 'estudio') {
      setStudioPrefs((prev) => {
        if (prev.lastWorkspace?.area === activeArea && prev.lastWorkspace?.section === activeSection) {
          return prev;
        }
        return {
          ...prev,
          lastWorkspace: {
            area: activeArea,
            section: activeSection,
            updatedAt: new Date().toISOString(),
          },
        };
      });
    }
  }, [activeArea, activeSection]);

  const activeEngine = getEngineForSection(activeSection);
  const inferredResourceKind = getDefaultResourceKindForSection(activeSection, animalCreatorMode);
  const effectiveResourceKind = tallerKindOverride ?? inferredResourceKind;

  const fullResourceCatalog = useMemo(
    () =>
      buildFullResourceCatalog({
        customCharacters,
        customAnimals,
        customBirds,
        customReptiles: herpCreator.customReptiles,
        customAmphibians: herpCreator.customAmphibians,
        customAquatic: aquaticCreator.customAquatic,
        customArthropods: arthropodCreator.customArthropods,
        customCreatures: creatureCreator.customCreatures,
        customPlanets: customPlanets.map((p) => ({ id: p.id, name: p.name })),
      }),
    [
      customCharacters,
      customAnimals,
      customBirds,
      herpCreator.customReptiles,
      herpCreator.customAmphibians,
      aquaticCreator.customAquatic,
      arthropodCreator.customArthropods,
      creatureCreator.customCreatures,
      customPlanets,
    ]
  );

  const favoriteResources = useMemo(() => {
    const favSet = new Set(studioPrefs.favoriteResourceIds);
    return fullResourceCatalog.filter((item) => favSet.has(item.id));
  }, [fullResourceCatalog, studioPrefs.favoriteResourceIds]);

  const activeProject = useMemo(
    () => studioProjects.find((p) => p.id === studioPrefs.activeProjectId) ?? null,
    [studioProjects, studioPrefs.activeProjectId]
  );

  const handleOpenFilmoteca = useCallback(() => {
    setPlanetStudioActive(false);
    setAudioStudioActive(false);
    setVoiceStudioActive(false);
    setMusicStudioActive(false);
    setActionCinemaActive(false);
    setFrecuencia404Active(false);
    setAlgoAprendiendoActive(false);
    setUltimoTrenActive(false);
    setSaltoMiradorActive(false);
    setFilmotecaActive(true);
    setActiveArea('estudio');
  }, []);

  const handleOpenActionCinema = useCallback(
    (initialTimeSec = 0, revision: ProductionRevisionId = 'revision_01') => {
      if (!confirmWorkspaceSwitch('actionCinema', true)) return;
      setPlanetStudioActive(false);
      setAudioStudioActive(false);
      setVoiceStudioActive(false);
      setMusicStudioActive(false);
      setFilmotecaActive(false);
      setFrecuencia404Active(false);
      setAlgoAprendiendoActive(false);
      setUltimoTrenActive(false);
      setSaltoMiradorActive(false);
      setActionCinemaInitialTimeSec(initialTimeSec);
      setActionCinemaInitialRevision(revision);
      setActionCinemaInitialPaused(true);
      setActionCinemaLaunchNonce((n) => n + 1);
      setActionCinemaActive(true);
      setActiveArea('estudio');
    },
    [confirmWorkspaceSwitch]
  );

  const handleOpenFrecuencia404 = useCallback(
    (initialTimeSec = 26.5, variant: 'frecuencia_404' | 'voz_viva' | 'platica_entrada' | 'carrera_banqueta' = 'frecuencia_404') => {
    if (!confirmWorkspaceSwitch('frecuencia404', variant !== frecuencia404VariantRef.current)) return;
    setFrecuencia404Variant(variant);
    setPlanetStudioActive(false);
    setAudioStudioActive(false);
    setVoiceStudioActive(false);
    setMusicStudioActive(false);
    setFilmotecaActive(false);
    setActionCinemaActive(false);
    setAlgoAprendiendoActive(false);
    setUltimoTrenActive(false);
    setSaltoMiradorActive(false);
    setFrecuencia404InitialTimeSec(initialTimeSec);
    setFrecuencia404Active(true);
    setActiveArea('estudio');
  },
    [confirmWorkspaceSwitch]
  );

  const handleOpenAlgoAprendiendo = useCallback((initialTimeSec = 0) => {
    if (!confirmWorkspaceSwitch('algoAprendiendo')) return;
    setPlanetStudioActive(false);
    setAudioStudioActive(false);
    setVoiceStudioActive(false);
    setMusicStudioActive(false);
    setFilmotecaActive(false);
    setActionCinemaActive(false);
    setFrecuencia404Active(false);
    setUltimoTrenActive(false);
    setSaltoMiradorActive(false);
    setAlgoAprendiendoInitialTimeSec(initialTimeSec);
    setAlgoAprendiendoActive(true);
    setActiveArea('estudio');
  }, [confirmWorkspaceSwitch]);

  const handleOpenUltimoTren = useCallback((initialTimeSec = 0) => {
    if (!confirmWorkspaceSwitch('ultimoTren')) return;
    setPlanetStudioActive(false);
    setAudioStudioActive(false);
    setVoiceStudioActive(false);
    setMusicStudioActive(false);
    setFilmotecaActive(false);
    setActionCinemaActive(false);
    setFrecuencia404Active(false);
    setAlgoAprendiendoActive(false);
    setSaltoMiradorActive(false);
    setUltimoTrenInitialTimeSec(initialTimeSec);
    setUltimoTrenActive(true);
    setActiveArea('estudio');
  }, [confirmWorkspaceSwitch]);

  const handleOpenArchivoSilla = useCallback(() => {
    if (!confirmWorkspaceSwitch('archivoSilla')) return;
    setArchivoSillaActive(true);
    setActiveArea('estudio');
  }, [confirmWorkspaceSwitch, setArchivoSillaActive]);

  const handleOpenSaltoMirador = useCallback((initialTimeSec = 0) => {
    if (!confirmWorkspaceSwitch('saltoMirador')) return;
    setPlanetStudioActive(false);
    setAudioStudioActive(false);
    setVoiceStudioActive(false);
    setMusicStudioActive(false);
    setFilmotecaActive(false);
    setActionCinemaActive(false);
    setFrecuencia404Active(false);
    setAlgoAprendiendoActive(false);
    setUltimoTrenActive(false);
    setSaltoMiradorInitialTimeSec(initialTimeSec);
    setSaltoMiradorActive(true);
    setActiveArea('estudio');
  }, [confirmWorkspaceSwitch]);

  const handleOpenAudioStudio = useCallback((tab: AudioStudioTabId = 'library') => {
    setPlanetStudioActive(false);
    setFilmotecaActive(false);
    setActionCinemaActive(false);
    setFrecuencia404Active(false);
    setAlgoAprendiendoActive(false);
    setVoiceStudioActive(false);
    setMusicStudioActive(false);
    setAudioStudioInitialTab(tab);
    setAudioStudioLaunchNonce((n) => n + 1);
    setAudioStudioActive(true);
    setActiveArea('taller');
  }, []);

  const handleOpenVoiceStudio = useCallback((initial?: { text?: string; profileId?: string }) => {
    setPlanetStudioActive(false);
    setFilmotecaActive(false);
    setActionCinemaActive(false);
    setFrecuencia404Active(false);
    setAlgoAprendiendoActive(false);
    setAudioStudioActive(false);
    setMusicStudioActive(false);
    setVoiceStudioInitial(initial ?? {});
    setVoiceStudioActive(true);
    setTallerKindOverride('human');
    setActiveArea('taller');
  }, []);

  const handleOpenMusicStudio = useCallback(() => {
    setPlanetStudioActive(false);
    setFilmotecaActive(false);
    setActionCinemaActive(false);
    setFrecuencia404Active(false);
    setAlgoAprendiendoActive(false);
    setAudioStudioActive(false);
    setVoiceStudioActive(false);
    setMusicStudioActive(true);
    setTallerKindOverride('human');
    setActiveArea('taller');
  }, []);

  /** INF3.0: «Ver producción» desde el Centro de Exportación / indicador global. */
  const handleOpenExportOwner = useCallback(
    (ownerId: string) => {
      const ownerSection = SECTION_EXPORT_OWNERS[ownerId];
      if (ownerSection) {
        setActiveArea(getAreaForSection(ownerSection));
        handleSelectSection(ownerSection);
        return;
      }
      if ((STUDIO_WORKSPACE_IDS as readonly string[]).includes(ownerId)) {
        // Revelar sin remontar: el workspace retenido pasa a visible en su misma ranura.
        setWorkspaceState((st) => openWorkspace(st, ownerId as StudioWorkspaceId, isOwnerExporting));
        setActiveArea(WORKSPACE_HOME_AREA[ownerId as StudioWorkspaceId]);
      }
    },
    [handleSelectSection, isOwnerExporting]
  );

  const handleSelectArea = useCallback(
    (area: StudioAreaId) => {
      setActiveArea(area);
      setTallerKindOverride(null);
      if (area !== 'taller') {
        setPlanetStudioActive(false);
        setAudioStudioActive(false);
        setVoiceStudioActive(false);
        setMusicStudioActive(false);
      }
      if (area !== 'estudio') {
        setFilmotecaActive(false);
        setActionCinemaActive(false);
        setFrecuencia404Active(false);
        setAlgoAprendiendoActive(false);
        setUltimoTrenActive(false);
        setSaltoMiradorActive(false);
      }
      if (area === 'taller') {
        const currentArea = getAreaForSection(activeSection);
        if (
          currentArea !== 'taller' &&
          !planetStudioActive &&
          !audioStudioActive &&
          !voiceStudioActive &&
          !musicStudioActive
        ) {
          handleSelectSection('pedro');
        }
      } else if (area === 'estudio') {
        const currentArea = getAreaForSection(activeSection);
        if (
          currentArea !== 'estudio' &&
          !filmotecaActive &&
          !cinematicProductionActive
        ) {
          handleSelectSection('video');
          setActiveEstudioTab('proyecto');
        }
      }
    },
    [
      activeSection,
      handleSelectSection,
      planetStudioActive,
      audioStudioActive,
      voiceStudioActive,
      musicStudioActive,
      filmotecaActive,
      actionCinemaActive,
      frecuencia404Active,
      algoAprendiendoActive,
      ultimoTrenActive,
    ]
  );

  const handleToggleTheme = useCallback(() => {
    setStudioPrefs((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const handleToggleExperienceMode = useCallback(() => {
    setStudioPrefs((prev) => ({
      ...prev,
      experienceMode: prev.experienceMode === 'pro' ? 'simple' : 'pro',
    }));
  }, []);

  const handleToggleFavoriteResource = useCallback((resourceId: string) => {
    setStudioPrefs((prev) => toggleFavoriteResource(prev, resourceId));
  }, []);

  const handleOpenResource = useCallback(
    (item: StudioResourceItem) => {
      setStudioPrefs((prev) => pushRecentResource(prev, item.id));
      setTallerKindOverride(null);
      const { launch } = item;

      if (launch.algoAprendiendo) {
        handleOpenAlgoAprendiendo(launch.algoAprendiendoTimeSec ?? 0);
        return;
      }
      if (launch.frecuencia404) {
        handleOpenFrecuencia404(launch.frecuencia404TimeSec ?? 26.5);
        return;
      }
      if (launch.audioStudio) {
        handleOpenAudioStudio(launch.audioStudioTab ?? 'library');
        return;
      }
      if (launch.actionCinema) {
        handleOpenActionCinema(
          launch.actionCinemaTimeSec ?? 0,
          launch.actionCinemaRevision ?? 'revision_01'
        );
        return;
      }
      if (launch.voiceStudio) {
        handleOpenVoiceStudio({ profileId: launch.voiceProfileId });
        return;
      }
      if (launch.musicStudio) {
        handleOpenMusicStudio();
        return;
      }
      if (launch.planetBodyId) {
        setFilmotecaActive(false);
        setActionCinemaActive(false);
        setFrecuencia404Active(false);
        setAlgoAprendiendoActive(false);
        setAudioStudioActive(false);
        setVoiceStudioActive(false);
        setMusicStudioActive(false);
        setPlanetInitialDemoId(null);
        setPlanetInitialBodyId(launch.planetBodyId);
        setPlanetStudioActive(true);
        setTallerKindOverride('planet');
        setActiveArea('taller');
        return;
      }

      setPlanetStudioActive(false);
      setFilmotecaActive(false);
      setActionCinemaActive(false);
      setFrecuencia404Active(false);
      setAlgoAprendiendoActive(false);
      setAudioStudioActive(false);
      setVoiceStudioActive(false);
      setMusicStudioActive(false);
      if (launch.animalMode) {
        handleSelectAnimalCreatorMode(launch.animalMode);
      }
      if (launch.section === 'animales' && launch.speciesId) {
        if (launch.animalMode === 'birds') {
          handleSelectBirdSpecies(launch.speciesId as Parameters<typeof handleSelectBirdSpecies>[0]);
        } else if (launch.animalMode === 'arthropods') {
          arthropodCreator.handleSelectSpecies(
            launch.speciesId as Parameters<typeof arthropodCreator.handleSelectSpecies>[0]
          );
        } else if (launch.animalMode === 'aquatic') {
          aquaticCreator.handleSelectSpecies(
            launch.speciesId as Parameters<typeof aquaticCreator.handleSelectSpecies>[0]
          );
        } else if (launch.animalMode === 'mammals') {
          handleSelectAnimalSpecies(launch.speciesId as Parameters<typeof handleSelectAnimalSpecies>[0]);
        }
      } else if (launch.section === 'criaturas' && launch.speciesId) {
        creatureCreator.handleSelectSpecies(
          launch.speciesId as Parameters<typeof creatureCreator.handleSelectSpecies>[0]
        );
      } else if (launch.section === 'personajes' && launch.characterId) {
        handleSelectAnimaCharacter(launch.characterId as AnimaCharacterId);
      } else if (launch.section === 'objetos' && launch.propId) {
        handleSelectProp(launch.propId as PropId);
      } else if (
        (launch.section === 'casa' || launch.section === 'historia') &&
        launch.scenarioId
      ) {
        handleSelectScenario(launch.scenarioId as ScenarioId);
      } else if (launch.section === 'vestidor' && launch.uniformId) {
        handleEquipUniformPreset(launch.uniformId);
      }

      handleSelectSection(launch.section);
      setActiveArea(getAreaForSection(launch.section));
    },
    [
      handleSelectAnimalCreatorMode,
      handleSelectBirdSpecies,
      arthropodCreator,
      aquaticCreator,
      handleSelectAnimalSpecies,
      creatureCreator,
      handleSelectAnimaCharacter,
      handleSelectProp,
      handleSelectScenario,
      handleEquipUniformPreset,
      handleSelectSection,
      handleOpenActionCinema,
      handleOpenFrecuencia404,
      handleOpenAlgoAprendiendo,
      handleOpenAudioStudio,
      handleOpenVoiceStudio,
      handleOpenMusicStudio,
    ]
  );

  const handleSelectTallerKind = useCallback(
    (kind: ResourceKindId) => {
      setTallerKindOverride(kind);
      setFilmotecaActive(false);
      setAudioStudioActive(false);
      setVoiceStudioActive(false);
      setMusicStudioActive(false);
      setActionCinemaActive(false);
      setFrecuencia404Active(false);
      setAlgoAprendiendoActive(false);
      if (kind === 'planet') {
        setPlanetStudioActive(true);
        return;
      }
      setPlanetStudioActive(false);
      if (kind === 'human') {
        handleSelectSection('pedro');
      } else if (kind === 'animal') {
        handleSelectAnimalCreatorMode('mammals');
        handleSelectSection('animales');
      } else if (kind === 'bird') {
        handleSelectAnimalCreatorMode('birds');
        handleSelectSection('animales');
      } else if (kind === 'herp') {
        handleSelectAnimalCreatorMode('herps');
        handleSelectSection('animales');
      } else if (kind === 'aquatic') {
        handleSelectAnimalCreatorMode('aquatic');
        handleSelectSection('animales');
      } else if (kind === 'arthropod') {
        handleSelectAnimalCreatorMode('arthropods');
        handleSelectSection('animales');
      } else if (kind === 'creature') {
        handleSelectSection('criaturas');
      } else if (kind === 'prop') {
        handleSelectSection('objetos');
      } else if (kind === 'scenario') {
        handleSelectSection('casa');
      }
    },
    [handleSelectAnimalCreatorMode, handleSelectSection]
  );

  const handleSelectTallerTool = useCallback(
    (tool: TallerToolDescriptor) => {
      const resolved = resolveTallerToolNavigation(tool, effectiveResourceKind);
      setFilmotecaActive(false);
      setActionCinemaActive(false);
      setFrecuencia404Active(false);
      setAlgoAprendiendoActive(false);
      if (resolved.openPlanetStudio) {
        setAudioStudioActive(false);
        setVoiceStudioActive(false);
        setMusicStudioActive(false);
        setPlanetStudioActive(true);
        setTallerKindOverride('planet');
        setActiveArea('taller');
        return;
      }
      if (resolved.openAudioStudio) {
        setPlanetStudioActive(false);
        setVoiceStudioActive(false);
        setMusicStudioActive(false);
        setAudioStudioActive(true);
        setActiveArea('taller');
        return;
      }
      if (resolved.openVoiceStudio) {
        setPlanetStudioActive(false);
        setAudioStudioActive(false);
        setMusicStudioActive(false);
        setVoiceStudioActive(true);
        setTallerKindOverride('human');
        setActiveArea('taller');
        return;
      }
      if (resolved.openMusicStudio) {
        setPlanetStudioActive(false);
        setAudioStudioActive(false);
        setVoiceStudioActive(false);
        setMusicStudioActive(true);
        setTallerKindOverride('human');
        setActiveArea('taller');
        return;
      }
      setPlanetStudioActive(false);
      setAudioStudioActive(false);
      setVoiceStudioActive(false);
      setMusicStudioActive(false);
      if (resolved.animalMode) {
        handleSelectAnimalCreatorMode(resolved.animalMode);
      }
      if (resolved.anatomyTab) {
        veterinaryLab.setWorkspaceTab(resolved.anatomyTab);
      }
      handleSelectSection(resolved.targetSection);
      setActiveArea('taller');
    },
    [effectiveResourceKind, handleSelectAnimalCreatorMode, veterinaryLab, handleSelectSection]
  );

  const handleSelectEstudioSubTab = useCallback(
    (tab: EstudioSubTabId) => {
      setFilmotecaActive(false);
      setActionCinemaActive(false);
      setFrecuencia404Active(false);
      setAlgoAprendiendoActive(false);
      setActiveEstudioTab(tab);
      if (tab === 'escenarios' || tab === 'iluminacion') {
        if (activeSection !== 'casa' && activeSection !== 'historia' && activeSection !== 'micro' && activeSection !== 'narrativa') {
          handleSelectSection('casa');
        }
      } else if (tab === 'elenco' || tab === 'animaciones') {
        handleSelectSection('personajes');
      } else if (tab === 'objetos') {
        handleSelectSection('objetos');
      } else if (tab === 'interacciones' || tab === 'efectos') {
        handleSelectSection('micro');
      } else if (tab === 'dialogos') {
        handleSelectSection('narrativa');
      } else if (tab === 'subtitulos') {
        handleSelectSection('subtitulos');
      } else if (tab === 'proyecto' || tab === 'camaras' || tab === 'linea_temporal') {
        if (activeSection !== 'video' && activeSection !== 'narrativa' && activeSection !== 'micro') {
          handleSelectSection('video');
        }
      }
    },
    [activeSection, handleSelectSection]
  );

  const handleCreateStudioProject = useCallback(
    (name: string, type: StudioProjectType) => {
      const proj = createNewStudioProject({ name, type });
      setStudioProjects((prev) => [proj, ...prev]);
      setStudioPrefs((prev) => ({ ...prev, activeProjectId: proj.id }));
      handleSelectSection(proj.targetSection);
      setActiveArea(getAreaForSection(proj.targetSection));
    },
    [handleSelectSection]
  );

  const handleOpenStudioProject = useCallback(
    (project: StudioProjectRecord) => {
      setStudioPrefs((prev) => ({ ...prev, activeProjectId: project.id }));
      handleSelectSection(project.targetSection);
      setActiveArea(getAreaForSection(project.targetSection));
    },
    [handleSelectSection]
  );

  const handleRenameStudioProject = useCallback((projectId: string, newName: string) => {
    setStudioProjects((prev) => renameProjectRecord(prev, projectId, newName));
  }, []);

  const handleDuplicateStudioProject = useCallback((projectId: string) => {
    setStudioProjects((prev) => duplicateProjectRecord(prev, projectId).projects);
  }, []);

  const handleDeleteStudioProject = useCallback((projectId: string) => {
    setStudioProjects((prev) => deleteProjectRecord(prev, projectId));
    setStudioPrefs((prev) =>
      prev.activeProjectId === projectId ? { ...prev, activeProjectId: null } : prev
    );
  }, []);

  const handleExportStudioProjectJson = useCallback((project: StudioProjectRecord) => {
    const json = serializeProjectToJson(project);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/gi, '_')}.project.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  const handleImportStudioProjectFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const imported = parseImportedProjectJson(text);
        setStudioProjects((prev) => [imported, ...prev]);
        setStudioPrefs((prev) => ({ ...prev, activeProjectId: imported.id }));
        handleSelectSection(imported.targetSection);
        setActiveArea(getAreaForSection(imported.targetSection));
      } catch {
        // Invalid JSON ignored safely
      }
    },
    [handleSelectSection]
  );

  const handleOpenCinematicDemo = useCallback(
    (demo: CinematicDemoDefinition) => {
      setFilmotecaActive(false);
      setActionCinemaActive(false);
      setFrecuencia404Active(false);
      setAlgoAprendiendoActive(false);
      if (demo.demoKey === 'hormiga') {
        setLaunchMicroProduction(true);
        handleSelectSection('micro');
        setActiveEstudioTab('escenarios');
      } else if (demo.demoKey === 'ciudad') {
        handleSelectEpisode01();
        handleSelectSection('narrativa');
        setActiveEstudioTab('linea_temporal');
      } else {
        handleOpenComedyTemplateVideo();
        setActiveEstudioTab('linea_temporal');
      }
      setActiveArea('estudio');
    },
    [handleSelectSection, handleSelectEpisode01, handleOpenComedyTemplateVideo]
  );

  const handleLaunchFilmotecaEntry = useCallback(
    (launchKey: FilmotecaLaunchKey) => {
      setFilmotecaActive(false);
      switch (launchKey) {
        case 'salto_mirador':
          handleOpenSaltoMirador(0);
          return;
        case 'silla_archivo_insolito':
          handleOpenArchivoSilla();
          return;
        case 'ultimo_tren':
          handleOpenUltimoTren(0);
          return;
        case 'el_ultimo_golpe_rev01':
          handleOpenActionCinema(0, 'revision_01');
          return;
        case 'el_ultimo_golpe_v1':
          handleOpenActionCinema(0, 'original_v1');
          return;
        case 'frecuencia_404':
          handleOpenFrecuencia404(26.5);
          return;
        case 'voz_viva_demo':
          handleOpenFrecuencia404(0, 'voz_viva');
          return;
        case 'platica_entrada':
          handleOpenFrecuencia404(0, 'platica_entrada');
          return;
        case 'carrera_banqueta':
          handleOpenFrecuencia404(0, 'carrera_banqueta');
          return;
        case 'algo_aprendiendo':
          handleOpenAlgoAprendiendo(0);
          return;
        case 'demo_hormiga':
          setLaunchMicroProduction(true);
          handleSelectSection('micro');
          setActiveEstudioTab('escenarios');
          setActiveArea('estudio');
          return;
        case 'demo_ciudad':
          handleSelectEpisode01();
          handleSelectSection('narrativa');
          setActiveEstudioTab('linea_temporal');
          setActiveArea('estudio');
          return;
        case 'demo_comedia':
          handleOpenComedyTemplateVideo();
          setActiveEstudioTab('linea_temporal');
          setActiveArea('estudio');
          return;
      }
    },
    [
      handleOpenSaltoMirador,
      handleOpenArchivoSilla,
      handleOpenUltimoTren,
      handleOpenActionCinema,
      handleOpenFrecuencia404,
      handleOpenAlgoAprendiendo,
      handleSelectSection,
      handleSelectEpisode01,
      handleOpenComedyTemplateVideo,
    ]
  );

  const activeContextLabel =
    activeArea === 'inicio'
      ? 'Inicio · Proyectos y demostraciones'
      : activeArea === 'recursos'
        ? `Recursos · ${fullResourceCatalog.length} elementos`
        : activeArea === 'exportar'
          ? 'Exportar · Salidas y almacenamiento'
          : filmotecaActive
            ? 'Estudio · Filmoteca'
            : ultimoTrenActive
              ? 'Estudio · Último Tren a las 00:04'
              : actionCinemaActive
                ? 'Estudio · El último golpe'
                : frecuencia404Active
                  ? 'Estudio · Frecuencia 404'
                  : algoAprendiendoActive
                    ? 'Estudio · Algo está aprendiendo'
                    : audioStudioActive
                      ? 'Taller · AUDIO STUDIO 2.0'
                      : planetStudioActive
                        ? 'Taller · Planet Studio'
                        : `${activeArea === 'taller' ? 'Taller' : 'Estudio'} · ${
                            LEGACY_SECTION_MAP[activeSection]?.legacyLabel ?? activeSection
                          }`;

  const activeEntityName =
    activeSection === 'pedro'
      ? glbSummary && pedroDisplayMode === 'glb'
        ? glbSummary.fileName
        : 'Pedro (Base 3D)'
      : activeSection === 'personajes'
        ? activeAnimaCharacter
        : activeSection === 'creador'
          ? creatorDraft.name || 'Personaje en edición'
          : activeSection === 'animales'
            ? animalCreatorMode === 'birds'
              ? birdDraft.name || 'Ave 3D'
              : animalCreatorMode === 'arthropods'
                ? arthropodCreator.draft.name || 'Artrópodo 3D'
                : animalDraft.name || 'Animal 3D'
            : activeSection === 'criaturas'
              ? creatureCreator.draft.name || 'Criatura 3D'
              : LEGACY_SECTION_MAP[activeSection]?.legacyLabel ?? 'Escena activa';

  const isViewportInteractiveArea = activeArea === 'taller' || activeArea === 'estudio';

  return (
    <main
      className="relative w-screen h-dvh overflow-hidden bg-[#f4f6f9] dark:bg-[#090d14]"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {!isNarrativeRenderMode && !isHeadlessCaptureMode && (
        <UnifiedNavShell
          activeArea={activeArea}
          onSelectArea={handleSelectArea}
          activeContextLabel={activeContextLabel}
          activeProjectName={activeProject?.name ?? null}
          theme={studioPrefs.theme}
          onToggleTheme={handleToggleTheme}
          experienceMode={studioPrefs.experienceMode}
          onToggleExperienceMode={handleToggleExperienceMode}
          cleanScreen={cleanScreen}
          onToggleCleanScreen={handleToggleCleanScreen}
          isDesktop={isDesktopStudio}
          inspectorOpen={inspectorOpen}
          onToggleInspector={() => setInspectorOpen((o) => !o)}
          showInspectorToggle={
            isViewportInteractiveArea &&
            activeSection !== 'subtitulos' &&
            workspaceState.active === null
          }
        />
      )}

      {activeArea === 'inicio' && !isNarrativeRenderMode && !isHeadlessCaptureMode && (
        <InicioWorkspace
          isDesktop={isDesktopStudio}
          projects={studioProjects}
          activeProjectId={studioPrefs.activeProjectId}
          lastWorkspace={studioPrefs.lastWorkspace}
          favoriteResources={favoriteResources}
          experienceMode={studioPrefs.experienceMode}
          onContinueLastWorkspace={() => {
            if (studioPrefs.lastWorkspace) {
              handleSelectSection(studioPrefs.lastWorkspace.section);
              setActiveArea(studioPrefs.lastWorkspace.area);
            } else {
              handleSelectArea('taller');
            }
          }}
          onCreateProject={handleCreateStudioProject}
          onOpenProject={handleOpenStudioProject}
          onRenameProject={handleRenameStudioProject}
          onDuplicateProject={handleDuplicateStudioProject}
          onDeleteProject={handleDeleteStudioProject}
          onExportProjectJson={handleExportStudioProjectJson}
          onImportProjectFile={(file) => void handleImportStudioProjectFile(file)}
          onImportGlbFile={(file) => {
            handleUploadGlbFile(file);
            handleSelectSection('pedro');
            setActiveArea('taller');
          }}
          onImportAudioFile={(file) => {
            void handleUploadAudioFile(file);
            handleSelectSection('cara_voz');
            setActiveArea('taller');
          }}
          onOpenDemo={handleOpenCinematicDemo}
          onOpenResource={handleOpenResource}
          onNavigateArea={handleSelectArea}
          onOpenFinishedCatalog={() => setFinishedProductionOpen(true)}
          onOpenPlanetDemo={(demoId) => {
            setSaltoMiradorActive(false);
            setUltimoTrenActive(false);
            setActionCinemaActive(false);
            setFrecuencia404Active(false);
            setAlgoAprendiendoActive(false);
            setAudioStudioActive(false);
            setVoiceStudioActive(false);
            setMusicStudioActive(false);
            setPlanetInitialBodyId(null);
            setPlanetInitialDemoId(demoId);
            setPlanetStudioActive(true);
            setTallerKindOverride('planet');
            setActiveArea('taller');
          }}
          onOpenActionCinema={handleOpenActionCinema}
          onOpenAudioStudio={(tab) => handleOpenAudioStudio(tab)}
          onOpenFrecuencia404={(t) => handleOpenFrecuencia404(t)}
          onOpenAlgoAprendiendo={(t) => handleOpenAlgoAprendiendo(t)}
          onOpenUltimoTren={(t) => handleOpenUltimoTren(t)}
          onOpenSaltoMirador={(t) => handleOpenSaltoMirador(t)}
          onOpenVoiceStudio={() => handleOpenVoiceStudio()}
          onOpenMusicStudio={() => handleOpenMusicStudio()}
        />
      )}

      {activeArea === 'recursos' && !isNarrativeRenderMode && !isHeadlessCaptureMode && (
        <RecursosWorkspace
          isDesktop={isDesktopStudio}
          items={fullResourceCatalog}
          activeEngine={activeEngine}
          favoriteIds={studioPrefs.favoriteResourceIds}
          recentIds={studioPrefs.recentResourceIds}
          onToggleFavorite={handleToggleFavoriteResource}
          onSelectResource={handleOpenResource}
          onOpenHumanStudio={() => {
            setPlanetStudioActive(false);
            setTallerKindOverride('human');
            handleSelectSection('creador');
            setActiveArea('taller');
          }}
          onOpenPlanetStudio={() => {
            setPlanetInitialBodyId(null);
            setPlanetInitialDemoId('demo_05_planeta_personalizado');
            setPlanetStudioActive(true);
            setTallerKindOverride('planet');
            setActiveArea('taller');
          }}
        />
      )}

      {activeArea === 'exportar' && !isNarrativeRenderMode && !isHeadlessCaptureMode && (
        <ExportarWorkspace
          isDesktop={isDesktopStudio}
          activeSection={activeSection}
          activeEngine={activeEngine}
          activeProject={activeProject}
          glbFileName={glbSummary?.fileName ?? null}
          videoIsExporting={videoIsExporting}
          videoExportProgress={videoExportProgress?.progress ?? 0}
          onStartVideoExport={() => void handleStartVideoExport()}
          onCancelVideoExport={handleCancelVideoExport}
          onOpenFinishedCatalog={() => setFinishedProductionOpen(true)}
          onExportActiveProjectJson={() => {
            if (activeProject) {
              handleExportStudioProjectJson(activeProject);
            } else {
              handleExportVideoScriptJson();
            }
          }}
          onExportVideoScriptJson={handleExportVideoScriptJson}
          onExportAnimaBundle={handleExportAnimaBundle}
          onOpenExportOwner={handleOpenExportOwner}
          onOpenSubtitlesExport={() => {
            setPlanetStudioActive(false);
            setFilmotecaActive(false);
            handleSelectSection('subtitulos');
            setActiveEstudioTab('subtitulos');
            setActiveArea('estudio');
          }}
          onOpenVideoStudio={() => {
            setPlanetStudioActive(false);
            setFilmotecaActive(false);
            setActionCinemaActive(false);
            setVoiceStudioActive(false);
            setMusicStudioActive(false);
            handleSelectSection('video');
            setActiveArea('estudio');
          }}
          onOpenActionCinema={() => handleOpenActionCinema(0)}
        />
      )}

      {activeArea === 'taller' && !cleanScreen && !isNarrativeRenderMode && !isHeadlessCaptureMode && (
        <TallerWorkspaceBar
          activeSection={activeSection}
          activeAnimalMode={animalCreatorMode}
          activeAnatomyTab={veterinaryLab.workspaceTab}
          resourceKind={effectiveResourceKind}
          activeEntityName={activeEntityName}
          experienceMode={studioPrefs.experienceMode}
          isPlanetStudioActive={planetStudioActive}
          isAudioStudioActive={audioStudioActive}
          isVoiceStudioActive={voiceStudioActive}
          isMusicStudioActive={musicStudioActive}
          onSelectResourceKind={handleSelectTallerKind}
          onSelectTool={handleSelectTallerTool}
          onOpenPedroBase={() => {
            setPlanetStudioActive(false);
            setAudioStudioActive(false);
            setVoiceStudioActive(false);
            setMusicStudioActive(false);
            setTallerKindOverride('human');
            handleSelectSection('pedro');
          }}
          onOpenPlanetStudio={() => {
            setAudioStudioActive(false);
            setVoiceStudioActive(false);
            setMusicStudioActive(false);
            setPlanetStudioActive(true);
            setTallerKindOverride('planet');
          }}
          onOpenAudioStudio={() => handleOpenAudioStudio('library')}
          onOpenMusicStudio={() => handleOpenMusicStudio()}
        />
      )}

      {activeArea === 'estudio' && !cinematicProductionActive && !cleanScreen && !isNarrativeRenderMode && !isHeadlessCaptureMode && (
        <EstudioWorkspaceBar
          activeSection={activeSection}
          activeEngine={activeEngine}
          activeSubTab={activeEstudioTab}
          experienceMode={studioPrefs.experienceMode}
          audioLabel={audioLabel}
          audioPlaying={audioPlaying}
          onSelectSubTab={handleSelectEstudioSubTab}
          onSelectEngineSection={(sec) => {
            setFilmotecaActive(false);
            setActionCinemaActive(false);
            setFrecuencia404Active(false);
            setAlgoAprendiendoActive(false);
            handleSelectSection(sec);
            if (sec === 'subtitulos') setActiveEstudioTab('subtitulos');
            else if (sec === 'narrativa') setActiveEstudioTab('linea_temporal');
            else if (sec === 'micro' || sec === 'historia') setActiveEstudioTab('escenarios');
            else if (sec === 'video') setActiveEstudioTab('proyecto');
          }}
          onLoadProceduralMusic={handleLoadProceduralSoundtrack}
          onLoadDemoVoice={handleLoadDemoAudio}
          onToggleAudioPlay={() => void handleToggleAudioPlay()}
          onOpenVoiceSync={() => {
            setFilmotecaActive(false);
            setActionCinemaActive(false);
            setFrecuencia404Active(false);
            setAlgoAprendiendoActive(false);
            setAudioStudioActive(false);
            setVoiceStudioActive(false);
            setMusicStudioActive(false);
            handleSelectSection('cara_voz');
            setActiveArea('taller');
          }}
          onOpenSubtitles={() => {
            setFilmotecaActive(false);
            setActionCinemaActive(false);
            setFrecuencia404Active(false);
            setAlgoAprendiendoActive(false);
            handleSelectSection('subtitulos');
            setActiveEstudioTab('subtitulos');
          }}
          isFilmotecaActive={filmotecaActive}
          isActionCinemaActive={actionCinemaActive}
          isFrecuencia404Active={frecuencia404Active}
          isAlgoAprendiendoActive={algoAprendiendoActive}
          isCinemaProductionActive={cinematicProductionActive}
          onOpenFilmoteca={handleOpenFilmoteca}
          onOpenActionCinema={() => handleOpenActionCinema(0)}
          onOpenFrecuencia404={() => handleOpenFrecuencia404(26.5)}
          onOpenAlgoAprendiendo={() => handleOpenAlgoAprendiendo(0)}
          onOpenAudioStudio={() => handleOpenAudioStudio('library')}
          onOpenVoiceStudio={() => handleOpenVoiceStudio()}
          onOpenMusicStudio={() => handleOpenMusicStudio()}
        />
      )}

      {isViewportInteractiveArea && activeSection !== 'subtitulos' && !cleanScreen && !isNarrativeRenderMode && !isHeadlessCaptureMode && (
        <UniversalInspector
          open={inspectorOpen}
          onClose={() => setInspectorOpen(false)}
          isDesktop={isDesktopStudio}
          entityName={activeEntityName}
          entitySubtitle={LEGACY_SECTION_MAP[activeSection]?.summary ?? ''}
          resourceKind={effectiveResourceKind}
          activeEngine={activeEngine}
          experienceMode={studioPrefs.experienceMode}
          dimensionsLabel={`${modelHeight.toFixed(2)} m`}
          isAnimating={
            activeSection === 'personajes'
              ? animaAnimPlaying
              : activeSection === 'creador'
                ? creatorAnimPlaying
                : activeSection === 'animales'
                  ? animalAnimPlaying
                  : undefined
          }
          onToggleAnimate={
            activeSection === 'personajes'
              ? handleToggleAnimaAnimPlaying
              : activeSection === 'creador'
                ? handleToggleCreatorAnimPlaying
                : activeSection === 'animales'
                  ? handleToggleAnimalAnimPlaying
                  : undefined
          }
          onFocusCamera={() => setViewRequestNonce((n) => n + 1)}
          onResetPoseOrCamera={() => {
            handleSelectPose('relajado');
            setViewRequestNonce((n) => n + 1);
          }}
          outlineEnabled={activeSection === 'personajes' ? animaOutline : undefined}
          onToggleOutline={activeSection === 'personajes' ? handleToggleAnimaOutline : undefined}
          onOpenWardrobe={() => {
            handleSelectSection('vestidor');
            setActiveArea('taller');
          }}
          onOpenFacialLab={() => {
            handleSelectSection('laboratorio');
            setActiveArea('taller');
          }}
          onOpenVoiceLab={() => {
            handleSelectSection('cara_voz');
            setActiveArea('taller');
          }}
          onOpenLocomotion={() => {
            handleSelectSection('locomocion');
            setActiveArea('taller');
          }}
          onOpenFlight={() => {
            handleSelectSection('vuelo');
            setActiveArea('taller');
          }}
          onOpenAnatomy={() => {
            veterinaryLab.setWorkspaceTab(
              effectiveResourceKind === 'human' ? 'humana' : 'veterinaria'
            );
            handleSelectSection('anatomia');
            setActiveArea('taller');
          }}
          onOpenDiagnostics={() => setActiveArea('exportar')}
        />
      )}
      {filmotecaActive && activeArea === 'estudio' ? (
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-[#090d14] text-sm font-medium text-amber-200">
              Cargando Filmoteca de Pedro Unified Studio…
            </div>
          }
        >
          <FilmotecaWorkspace
            isDesktop={isDesktopStudio}
            onLaunchFilm={handleLaunchFilmotecaEntry}
            onClose={() => setFilmotecaActive(false)}
            onOpenExportCenter={() => handleSelectArea('exportar')}
          />
        </Suspense>
      ) : archivoSillaActive ? (
        // ranura estable (más abajo): queda retenido mientras exporta
        null
      ) : saltoMiradorActive ? (
        // INF3.0 #22: se renderiza en su ranura estable (más abajo) para poder quedar retenido mientras exporta
        null
      ) : ultimoTrenActive ? (
        // INF3.0 #22: se renderiza en su ranura estable (más abajo) para poder quedar retenido mientras exporta
        null
      ) : algoAprendiendoActive ? (
        // INF3.0 #22: se renderiza en su ranura estable (más abajo) para poder quedar retenido mientras exporta
        null
      ) : frecuencia404Active ? (
        // INF3.0 #22: se renderiza en su ranura estable (más abajo) para poder quedar retenido mientras exporta
        null
      ) : audioStudioActive ? (
        <div
          className={`fixed inset-x-0 top-[calc(6rem+env(safe-area-inset-top))] ${
            isDesktopStudio ? 'bottom-0' : 'bottom-[calc(3.65rem+env(safe-area-inset-bottom))]'
          } z-30 flex flex-col overflow-hidden bg-[#0b0e14]`}
        >
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center bg-[#0b0e14] text-sm font-medium text-violet-200">
                Cargando AUDIO STUDIO 2.0…
              </div>
            }
          >
            <AudioStudioWorkspace
              key={`audio-studio-${audioStudioLaunchNonce}`}
              initialTab={audioStudioInitialTab}
              onOpenDemoShortFilm={() => handleOpenFrecuencia404(26.5)}
              onOpenHorrorShortFilm={() => handleOpenAlgoAprendiendo(0)}
            />
          </Suspense>
        </div>
      ) : actionCinemaActive ? (
        // INF3.0 #22: se renderiza en su ranura estable (más abajo) para poder quedar retenido mientras exporta
        null
      ) : activeSection === 'subtitulos' ? (
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-[#060b16] text-sm font-medium text-slate-200">
              Cargando ANIMA Subtitle Studio…
            </div>
          }
        >
          <AnimaSubtitleStudio initialDemoId={selectedSubtitleDemoId} />
        </Suspense>
      ) : activeSection === 'micro' ? (
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-[#0d111a] text-sm font-medium text-slate-200">
              Cargando Micro Mundo Vol. 01…
            </div>
          }
        >
          <MicroWorldStudio
            initialDemoId={initialMicroDemoId}
            initialProductionMode={launchMicroProduction}
            onOpenMicroSubtitles={() => {
              setSelectedSubtitleDemoId('demo_f_hormiga');
              setActiveEstudioTab('subtitulos');
              setActiveSection('subtitulos');
            }}
          />
        </Suspense>
      ) : activeSection === 'narrativa' ? (
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-[#0e1524] text-sm font-medium text-slate-200">
              Cargando Motor Narrativo Urbano 3D…
            </div>
          }
        >
          <UrbanNarrativeViewport
            ref={narrativeViewportRef}
            project={narrativeProject}
            currentTimeSec={narrativeTimeSec}
            isPlaying={narrativePlaying}
            cameraFollowTimeline={narrativeCameraFollow}
            brainMode={narrativeBrainMode}
            brainSymbolicVisible={narrativeBrainSymbolic}
            brainHeadTransition={narrativeBrainTransition}
            secondaryExpressionMix={narrativeSecondaryExpr}
            renderMode={isNarrativeRenderMode}
            onTimeAdvance={setNarrativeTimeSec}
            onPlaybackEnded={() => setNarrativePlaying(false)}
          />
        </Suspense>
      ) : voiceStudioActive ? (
        <div
          className={`fixed inset-x-0 top-[calc(6rem+env(safe-area-inset-top))] ${
            isDesktopStudio ? 'bottom-0' : 'bottom-[calc(3.65rem+env(safe-area-inset-bottom))]'
          } z-30 flex flex-col overflow-hidden bg-[#0b0e14]`}
        >
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center bg-[#0b0e14] text-sm font-medium text-amber-200">
                Cargando Voice Studio 1.1…
              </div>
            }
          >
            <VoiceStudioWorkspace
              initialText={voiceStudioInitial.text}
              initialProfileId={voiceStudioInitial.profileId}
              onBack={() => {
                setVoiceStudioActive(false);
              }}
              onSendToCinemaTimeline={(payload) => {
                setPendingCinemaVoiceLine({ ...payload, nonce: Date.now() });
                setVoiceStudioActive(false);
                setActionCinemaActive(true);
                setActiveArea('estudio');
              }}
            />
          </Suspense>
        </div>
      ) : musicStudioActive ? (
        <div
          className={`fixed inset-x-0 top-[calc(6rem+env(safe-area-inset-top))] ${
            isDesktopStudio ? 'bottom-0' : 'bottom-[calc(3.65rem+env(safe-area-inset-bottom))]'
          } z-30 flex flex-col overflow-hidden bg-[#0b0e14]`}
        >
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center bg-[#0b0e14] text-sm font-medium text-sky-200">
                Cargando Music Studio 1.1…
              </div>
            }
          >
            <MusicStudioWorkspace
              onBack={() => {
                setMusicStudioActive(false);
              }}
              onSendToCinemaTimeline={(composition) => {
                setPendingCinemaMusicComposition({ composition, nonce: Date.now() });
                setMusicStudioActive(false);
                setActionCinemaActive(true);
                setActiveArea('estudio');
              }}
            />
          </Suspense>
        </div>
      ) : planetStudioActive ? (
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-[#040710] text-sm font-medium text-slate-200">
              Cargando Planet Studio v1.0…
            </div>
          }
        >
          <PlanetStudioWorkspace
            isDesktop={isDesktopStudio}
            initialBodyId={planetInitialBodyId}
            initialDemoId={planetInitialDemoId}
            onCustomPlanetsChanged={(list) => setCustomPlanets(list)}
          />
        </Suspense>
      ) : activeSection === 'creador' ? (
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-[#e6e0da] dark:bg-[#0d1320] text-sm font-medium text-slate-800 dark:text-slate-200">
              Cargando Human Studio v1.0…
            </div>
          }
        >
          <HumanStudioWorkspace
            isDesktop={isDesktopStudio}
            experienceMode={studioPrefs.experienceMode}
            onChangeExperienceMode={(mode) =>
              setStudioPrefs((prev) => ({ ...prev, experienceMode: mode }))
            }
            initialProfileId={activeAnimaCharacter}
            legacyCustomCharacters={customCharacters}
            onSyncLegacyCharacter={(cfg) => {
              const existsIdx = customCharacters.findIndex((c) => c.id === cfg.id);
              const nextList =
                existsIdx >= 0
                  ? customCharacters.map((c, i) => (i === existsIdx ? cfg : c))
                  : [...customCharacters, cfg];
              persistCustomList(nextList);
            }}
            onDeleteLegacyCharacter={handleDeleteCustomCharacter}
          />
        </Suspense>
      ) : (
        <PedroViewport
        activeSection={activeSection}
        activeView={activeView}
        activePose={activePose}
        viewRequestNonce={viewRequestNonce}
        partVisibility={partVisibility}
        activeExpression={activeExpression}
        manualOverrides={manualOverrides}
        blinkNonce={blinkNonce}
        audioPlaying={audioPlaying}
        audioSeekNonce={audioSeekNonce}
        audioLipSyncRef={audioLipSyncRef}
        activeProp={activeProp}
        propRequestNonce={propRequestNonce}
        monitorScreenMode={monitorScreenMode}
        monitorCustomImageUrl={monitorCustomImageUrl}
        routerLeds={routerLeds}
        carColor={carColor}
        pickupColor={pickupColor}
        packetColor={packetColor}
        trafficMode={trafficMode}
        simPlaying={simPlaying}
        simResetNonce={simResetNonce}
        pedroDisplayMode={pedroDisplayMode}
        glbLoadRequest={glbLoadRequest}
        glbClearNonce={glbClearNonce}
        glbYawQuarterTurns={glbYawQuarterTurns}
        activeGlbClipIndex={activeGlbClipIndex}
        glbAnimPlaying={glbAnimPlaying}
        glbLoadedName={glbSummary?.fileName ?? null}
        activeScenario={activeScenario}
        houseView={houseView}
        houseViewRequestNonce={houseViewRequestNonce}
        houseShowRoof={houseShowRoof}
        houseDoors={houseDoors}
        houseNight={houseNight}
        pedroHouseVisible={pedroHouseVisible}
        pedroHousePos={pedroHousePos}
        pedroHouseY={pedroHouseY}
        pedroHouseYaw={pedroHouseYaw}
        houseCompanions={houseCompanions}
        trainView={trainView}
        trainViewRequestNonce={trainViewRequestNonce}
        pedroTrainVisible={pedroTrainVisible}
        pedroTrainSpot={pedroTrainSpot}
        pedroTrainPos={pedroTrainPos}
        pedroTrainYaw={pedroTrainYaw}
        trainGroups={trainGroups}
        trainBirds={trainBirds}
        sceneEditMode={sceneEditMode}
        placedObjects={placedObjects}
        selectedSceneElementId={selectedSceneElementId}
        surfacePickMode={surfacePickMode}
        focusSelectionNonce={focusSelectionNonce}
        undoCount={undoStack.length}
        cameraTargetQueryRef={cameraTargetQueryRef}
        activeAnimaCharacter={activeAnimaCharacter}
        activeAnimaAction={activeAnimaAction}
        animaOutline={animaOutline}
        animaAnimPlaying={animaAnimPlaying}
        animaRecenterNonce={animaRecenterNonce}
        creatorDraft={creatorDraft}
        creatorCameraView={creatorCameraView}
        creatorCameraNonce={creatorCameraNonce}
        creatorAction={creatorAction}
        creatorAnimPlaying={creatorAnimPlaying}
        creatorOutline={creatorOutline}
        customCharactersRevision={customCharactersRevision}
        pedroOutfit={pedroOutfit}
        vestidorTargetId={resolvedVestidorTargetId}
        vestidorCharacterConfig={vestidorCharacterConfig}
        vestidorCameraView={vestidorCameraView}
        vestidorCameraNonce={vestidorCameraNonce}
        vestidorAction={vestidorAction}
        vestidorAnimPlaying={vestidorAnimPlaying}
        animalCreatorMode={animalCreatorMode}
        animalDraft={animalDraft}
        animalCameraView={animalCameraView}
        animalCameraNonce={animalCameraNonce}
        animalAnimation={animalAnimation}
        animalAnimPlaying={animalAnimPlaying}
        animalOutline={animalOutline}
        birdDraft={birdDraft}
        birdCameraView={birdCameraView}
        birdCameraNonce={birdCameraNonce}
        birdAnimation={birdAnimation}
        birdAnimPlaying={birdAnimPlaying}
        birdOutline={birdOutline}
        herpState={herpCreator.viewportState}
        aquaticState={aquaticCreator.viewportState}
        arthropodState={arthropodCreator.viewportState}
        creatureState={creatureCreator.viewportState}
        anatomyState={anatomyLab.viewportState}
        onSelectAnatomyOrgan={handleSelectAnatomyOrgan}
        veterinaryState={veterinaryLab.viewportState}
        onSelectVeterinaryOrgan={handleSelectVeterinaryOrgan}
        videoStage={
          videoProject.shots[videoSelectedShotIndex]?.stage ??
          videoProject.shots[0]?.stage ??
          videoProject.stage
        }
        videoStageContext={
          videoProject.shots[videoSelectedShotIndex]?.stageContext ??
          videoProject.shots[0]?.stageContext
        }
        videoBridgeRef={videoBridgeRef}
        builtInOutfits={builtInOutfits}
        historicalStudioState={historicalStudioState}
        bathroomCamera={bathroomCamera}
        selectedArchetypeId={selectedArchetypeId}
        selectedHistoricalActorId={selectedHistoricalActorId}
        activeHistoricalAction={activeHistoricalAction}
        historicalActionPlaying={historicalActionPlaying}
        historicalCameraNonce={historicalCameraNonce}
        animaExportBridgeRef={animaExportBridgeRef}
        facialLabState={facialLab.viewportState}
        facialLabAudioRef={facialLab.facialLabAudioRef}
        onFacialLabPlayheadSync={facialLab.onPlayheadSync}
        flightConfig={flightLab.config}
        flightBirdConfig={flightLab.birdConfig}
        flightPlaying={flightLab.playing}
        flightSlowMo={flightLab.slowMoScale}
        flightCameraMode={flightLab.cameraMode}
        flightShowTrajectory={flightLab.showTrajectory}
        flightShowJoints={flightLab.showJoints}
        selectedFlightWaypointId={flightLab.selectedWaypointId}
        flightResetNonce={flightLab.resetNonce}
        flightSeekNonce={flightLab.seekNonce}
        flightSeekTime={flightLab.seekTime}
        flightThreatNonce={flightLab.threatNonce}
        flightRecenterNonce={flightLab.recenterNonce}
        onFlightTelemetry={flightLab.onTelemetry}
        locomotionConfig={locomotionLab.config}
        locomotionPlaying={locomotionLab.playing}
        locomotionSlowMo={locomotionLab.slowMoScale}
        locomotionTimeNonce={locomotionLab.timeNonce}
        locomotionForcedTime={locomotionLab.forcedTimeSec}
        locomotionRecenterNonce={locomotionLab.recenterNonce}
        onLocomotionTelemetry={locomotionLab.onTelemetry}
        onUserOrbit={handleUserOrbit}
        onModelMetrics={handleModelMetrics}
        onGlbLoaded={handleGlbLoaded}
        onGlbError={handleGlbError}
        onHouseFloorPlace={handleHouseFloorPlace}
        onSelectSceneElement={handleSelectSceneElement}
        onCommitElementMove={handleCommitElementMove}
        onCommitSurfacePlacement={handleCommitSurfacePlacement}
      />
      )}
      {!isNarrativeRenderMode && !isHeadlessCaptureMode && activeArea !== 'exportar' && (
        <ActiveExportIndicator onOpen={() => handleSelectArea('exportar')} />
      )}
      {/* INF3.0 #22: ranuras estables de las producciones cinematográficas. Visibles cuando están activas; retenidas
          (montadas y ocultas) mientras poseen una exportación en curso, aunque el usuario cambie de área. */}
      {isWorkspaceMounted(workspaceState, 'archivoSilla') && (
        <RetainedWorkspaceSlot slotId="archivoSilla" visible={workspaceState.active === 'archivoSilla'}>
          <div
            className={`fixed inset-x-0 top-[calc(3rem+env(safe-area-inset-top))] ${
              isDesktopStudio ? 'bottom-0' : 'bottom-[calc(3.65rem+env(safe-area-inset-bottom))]'
            } z-30 flex flex-col overflow-hidden bg-slate-950`}
          >
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center bg-slate-950 text-sm font-medium text-amber-200">
                  Cargando «Archivo Insólito 04/07»…
                </div>
              }
            >
              <ArchivoSillaWorkspace
                onBack={() => {
                  setArchivoSillaActive(false);
                  setFilmotecaActive(true);
                  setActiveArea('estudio');
                }}
              />
            </Suspense>
          </div>
        </RetainedWorkspaceSlot>
      )}
      {isWorkspaceMounted(workspaceState, 'saltoMirador') && (
        <RetainedWorkspaceSlot slotId="saltoMirador" visible={workspaceState.active === 'saltoMirador'}>
            <div
              className={`fixed inset-x-0 top-[calc(3rem+env(safe-area-inset-top))] ${
                isDesktopStudio ? 'bottom-0' : 'bottom-[calc(3.65rem+env(safe-area-inset-bottom))]'
              } z-30 flex flex-col overflow-hidden bg-slate-950`}
            >
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center bg-slate-950 text-sm font-medium text-amber-200">
                    Cargando «Salto en el Mirador»…
                  </div>
                }
              >
                <SaltoMiradorWorkspace
                  initialTimeSec={saltoMiradorInitialTimeSec}
                  onBack={() => {
                    setSaltoMiradorActive(false);
                    setFilmotecaActive(true);
                    setActiveArea('estudio');
                  }}
                  onOpenHumanStudio={() => {
                    setSaltoMiradorActive(false);
                    setTallerKindOverride('human');
                    handleSelectSection('creador');
                    setActiveArea('taller');
                  }}
                />
              </Suspense>
            </div>
        </RetainedWorkspaceSlot>
      )}
      {isWorkspaceMounted(workspaceState, 'ultimoTren') && (
        <RetainedWorkspaceSlot slotId="ultimoTren" visible={workspaceState.active === 'ultimoTren'}>
            <div
              className={`fixed inset-x-0 top-[calc(3rem+env(safe-area-inset-top))] ${
                isDesktopStudio ? 'bottom-0' : 'bottom-[calc(3.65rem+env(safe-area-inset-bottom))]'
              } z-30 flex flex-col overflow-hidden bg-[#070b14]`}
            >
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center bg-[#070b14] text-sm font-medium text-amber-200">
                    Cargando «Último Tren a las 00:04»…
                  </div>
                }
              >
                <UltimoTrenWorkspace
                  initialTimeSec={ultimoTrenInitialTimeSec}
                  onBack={() => {
                    setUltimoTrenActive(false);
                    setFilmotecaActive(true);
                    setActiveArea('estudio');
                  }}
                  onOpenHumanStudio={() => {
                    setUltimoTrenActive(false);
                    setTallerKindOverride('human');
                    handleSelectSection('creador');
                    setActiveArea('taller');
                  }}
                />
              </Suspense>
            </div>
        </RetainedWorkspaceSlot>
      )}
      {isWorkspaceMounted(workspaceState, 'algoAprendiendo') && (
        <RetainedWorkspaceSlot slotId="algoAprendiendo" visible={workspaceState.active === 'algoAprendiendo'}>
            <div
              className={`fixed inset-x-0 top-[calc(3rem+env(safe-area-inset-top))] ${
                isDesktopStudio ? 'bottom-0' : 'bottom-[calc(3.65rem+env(safe-area-inset-bottom))]'
              } z-30 flex flex-col overflow-hidden bg-[#07090f]`}
            >
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center bg-[#07090f] text-sm font-medium text-rose-200">
                    Cargando «Algo está aprendiendo a ser humano»…
                  </div>
                }
              >
                <AlgoAprendiendoWorkspace
                  initialTimeSec={algoAprendiendoInitialTimeSec}
                  onBack={() => {
                    setAlgoAprendiendoActive(false);
                    setFilmotecaActive(true);
                    setActiveArea('estudio');
                  }}
                  onOpenAudioStudio={(tab) => handleOpenAudioStudio(tab ?? 'voice')}
                />
              </Suspense>
            </div>
        </RetainedWorkspaceSlot>
      )}
      {isWorkspaceMounted(workspaceState, 'frecuencia404') && (
        <RetainedWorkspaceSlot slotId="frecuencia404" visible={workspaceState.active === 'frecuencia404'}>
            <div
              className={`fixed inset-x-0 top-[calc(3rem+env(safe-area-inset-top))] ${
                isDesktopStudio ? 'bottom-0' : 'bottom-[calc(3.65rem+env(safe-area-inset-bottom))]'
              } z-30 flex flex-col overflow-hidden bg-[#080d17]`}
            >
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center bg-[#080d17] text-sm font-medium text-violet-200">
                    {frecuencia404Variant === 'voz_viva'
                      ? 'Cargando «Voz Viva» · Voice Engine 2.0…'
                      : frecuencia404Variant === 'platica_entrada'
                        ? 'Cargando «Plática antes de entrar» · Human Presence 2.1…'
                        : frecuencia404Variant === 'carrera_banqueta'
                          ? 'Cargando «Carrera en la banqueta» · Human Presence 2.3…'
                        : 'Cargando «Frecuencia 404: El Inventario Nocturno»…'}
                  </div>
                }
              >
                <Frecuencia404Workspace
                  key={frecuencia404Variant}
                  variant={frecuencia404Variant}
                  initialTimeSec={frecuencia404InitialTimeSec}
                  onBack={() => {
                    setFrecuencia404Active(false);
                    setFilmotecaActive(true);
                    setActiveArea('estudio');
                  }}
                  onOpenAudioStudio={(tab) => handleOpenAudioStudio(tab ?? 'library')}
                />
              </Suspense>
            </div>
        </RetainedWorkspaceSlot>
      )}
      {isWorkspaceMounted(workspaceState, 'actionCinema') && (
        <RetainedWorkspaceSlot slotId="actionCinema" visible={workspaceState.active === 'actionCinema'}>
            <div
              className={`fixed inset-x-0 top-[calc(3rem+env(safe-area-inset-top))] ${
                isDesktopStudio ? 'bottom-0' : 'bottom-[calc(3.65rem+env(safe-area-inset-bottom))]'
              } z-30 flex flex-col overflow-hidden bg-[#0a0c10]`}
            >
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center bg-[#0a0c10] text-sm font-medium text-amber-200">
                    Cargando «El último golpe» — Estudio de Acción y Física…
                  </div>
                }
              >
                <ElUltimoGolpeWorkspace
                  key={`cinema-${actionCinemaLaunchNonce}`}
                  initialTimeSec={actionCinemaInitialTimeSec}
                  initialPaused={actionCinemaInitialPaused}
                  initialRevision={actionCinemaInitialRevision}
                  incomingVoiceLine={pendingCinemaVoiceLine}
                  incomingMusicComposition={pendingCinemaMusicComposition}
                  onBack={() => {
                    setActionCinemaActive(false);
                    setFilmotecaActive(true);
                    setActiveArea('estudio');
                  }}
                  onOpenVoiceStudio={(init) => handleOpenVoiceStudio(init)}
                  onOpenMusicStudio={() => handleOpenMusicStudio()}
                />
              </Suspense>
            </div>
        </RetainedWorkspaceSlot>
      )}
      <VideoViewfinderOverlay
        visible={activeSection === 'video'}
        aspectRatio={videoProject.aspectRatio}
        showSafeGrid={videoProject.showSafeGrid}
        playheadSec={videoPlayheadSec}
        totalDurationSec={getTotalTimelineDuration(videoProject.shots)}
        fadeAlpha={videoFadeAlpha}
        activeShotLabel={
          videoProject.shots[videoSelectedShotIndex]?.label ??
          videoProject.shots[0]?.label ??
          'Toma 1'
        }
        activeStageShortLabel={
          getVideoStageMeta(
            videoProject.shots[videoSelectedShotIndex]?.stage ??
              videoProject.shots[0]?.stage ??
              videoProject.stage
          ).shortLabel
        }
        activeShotOverlay={
          videoProject.shots[videoSelectedShotIndex]?.overlay ??
          videoProject.shots[0]?.overlay
        }
        dockExpanded={dockExpanded && !cleanScreen}
        isPlaying={videoPlaying}
        isExporting={videoIsExporting}
        exportProgress={videoExportProgress}
        onCancelExport={handleCancelVideoExport}
      />
      {!isNarrativeRenderMode && isViewportInteractiveArea && !planetStudioActive && !actionCinemaActive && !voiceStudioActive && !musicStudioActive && activeSection !== 'creador' && (
      <ViewerControls
        hideLegacyHeader={true}
        activeSection={activeSection}
        activeView={activeView}
        activePose={activePose}
        isFreeOrbit={isFreeOrbit}
        modelHeight={modelHeight}
        partsOpen={partsOpen}
        partVisibility={partVisibility}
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
        activePropCategory={activePropCategory}
        activeProp={activeProp}
        monitorScreenMode={monitorScreenMode}
        hasCustomMonitorTexture={monitorCustomImageUrl !== null}
        routerLeds={routerLeds}
        carColor={carColor}
        pickupColor={pickupColor}
        packetColor={packetColor}
        trafficMode={trafficMode}
        simPlaying={simPlaying}
        pedroDisplayMode={pedroDisplayMode}
        glbSummary={glbSummary}
        glbLoading={glbLoading}
        glbError={glbError}
        glbDrawerOpen={glbDrawerOpen}
        glbYawQuarterTurns={glbYawQuarterTurns}
        activeGlbClipIndex={activeGlbClipIndex}
        glbAnimPlaying={glbAnimPlaying}
        activeScenario={activeScenario}
        houseView={houseView}
        houseShowRoof={houseShowRoof}
        houseDoors={houseDoors}
        houseNight={houseNight}
        pedroHouseVisible={pedroHouseVisible}
        pedroHouseRoom={pedroHouseRoom}
        houseCompanions={houseCompanions}
        houseCompanionsOpen={houseCompanionsOpen}
        trainView={trainView}
        pedroTrainVisible={pedroTrainVisible}
        pedroTrainSpot={pedroTrainSpot}
        trainGroups={trainGroups}
        trainBirds={trainBirds}
        trainGroupsDrawerOpen={trainGroupsDrawerOpen}
        sceneEditMode={sceneEditMode}
        sceneEditorPanelExpanded={sceneEditorPanelExpanded}
        placedObjects={placedObjects}
        selectedSceneElementId={selectedSceneElementId}
        surfacePickMode={surfacePickMode}
        undoCount={undoStack.length}
        pedroActiveScenarioYaw={activeScenario === 'ultimo_tren' ? pedroTrainYaw : pedroHouseYaw}
        activeAnimaCharacter={activeAnimaCharacter}
        activeAnimaAction={activeAnimaAction}
        animaOutline={animaOutline}
        animaAnimPlaying={animaAnimPlaying}
        customCharacters={customCharacters}
        creatorDraft={creatorDraft}
        creatorCameraView={creatorCameraView}
        creatorAction={creatorAction}
        creatorAnimPlaying={creatorAnimPlaying}
        creatorOutline={creatorOutline}
        creatorCanUndo={creatorUndoStack.length > 0}
        creatorCanRedo={creatorRedoStack.length > 0}
        creatorHasUnsaved={creatorHasUnsaved}
        creatorStatus={creatorStatus}
        cleanScreen={cleanScreen}
        dockExpanded={dockExpanded}
        isCompactViewport={viewportProfile.isCompact}
        isLandscapeCompact={viewportProfile.isLandscapeCompact}
        mobileToolsOpen={mobileToolsOpen}
        onToggleCleanScreen={handleToggleCleanScreen}
        onToggleDockExpanded={handleToggleDockExpanded}
        onToggleMobileToolsOpen={handleToggleMobileToolsOpen}
        onCloseMobileTools={handleCloseMobileTools}
        onSelectSection={handleSelectSection}
        onSelectView={handleSelectView}
        onSelectPose={handleSelectPose}
        onTogglePartsOpen={() => {
          setPartsOpen((o) => {
            const next = !o;
            if (next) {
              setGlbDrawerOpen(false);
              setHouseCompanionsOpen(false);
              setTrainGroupsDrawerOpen(false);
              setMobileToolsOpen(false);
            }
            return next;
          });
        }}
        onTogglePart={handleTogglePart}
        onShowAllParts={handleShowAllParts}
        onUploadGlbFile={handleUploadGlbFile}
        onChangePedroDisplayMode={handleChangePedroDisplayMode}
        onToggleGlbDrawer={handleToggleGlbDrawer}
        onRotateGlb90={handleRotateGlb90}
        onSelectGlbClip={handleSelectGlbClip}
        onToggleGlbAnimPlaying={handleToggleGlbAnimPlaying}
        onStopGlbAnim={handleStopGlbAnim}
        onRemoveGlb={handleRemoveGlb}
        onDismissGlbError={() => setGlbError(null)}
        onSelectExpression={handleSelectExpression}
        onUpdateManualOverrides={handleUpdateManualOverrides}
        onSelectViseme={handleSelectViseme}
        onTriggerBlink={handleTriggerBlink}
        onResetFace={handleResetFace}
        onUploadAudioFile={handleUploadAudioFile}
        onLoadDemoAudio={handleLoadDemoAudio}
        onToggleAudioPlay={handleToggleAudioPlay}
        onRestartAudio={handleRestartAudio}
        onSeekAudio={handleSeekAudio}
        onChangeMouthIntensity={setMouthIntensity}
        onSelectPropCategory={handleSelectPropCategory}
        onSelectProp={handleSelectProp}
        onRecenterProp={handleRecenterProp}
        onChangeMonitorMode={setMonitorScreenMode}
        onUploadMonitorTexture={handleUploadMonitorTexture}
        onResetMonitorTexture={handleResetMonitorTexture}
        onChangeRouterLed={handleChangeRouterLed}
        onChangeCarColor={setCarColor}
        onChangePickupColor={setPickupColor}
        onChangePacketColor={setPacketColor}
        onChangeTrafficMode={handleChangeTrafficMode}
        onToggleSimPlaying={handleToggleSimPlaying}
        onResetSim={handleResetSim}
        onSelectScenario={handleSelectScenario}
        onSelectHouseView={handleSelectHouseView}
        onRecenterHouse={handleRecenterHouse}
        onToggleHouseRoof={handleToggleHouseRoof}
        onToggleHouseDoor={handleToggleHouseDoor}
        onToggleHouseNight={handleToggleHouseNight}
        onPlacePedroInRoom={handlePlacePedroInRoom}
        onTogglePedroHouseVisible={handleTogglePedroHouseVisible}
        onRotatePedroInHouse={handleRotatePedroInHouse}
        onToggleHouseCompanionsOpen={handleToggleHouseCompanionsOpen}
        onToggleHouseCompanion={handleToggleHouseCompanion}
        onMoveHouseCompanionToRoom={handleMoveHouseCompanionToRoom}
        onSelectHouseBirdAnchor={handleSelectHouseBirdAnchor}
        onChangeHouseCompanionAction={handleChangeHouseCompanionAction}
        onSelectTrainView={handleSelectTrainView}
        onRecenterTrain={handleRecenterTrain}
        onPlacePedroAtTrainSpot={handlePlacePedroAtTrainSpot}
        onTogglePedroTrainVisible={handleTogglePedroTrainVisible}
        onRotatePedroInTrain={handleRotatePedroInTrain}
        onToggleTrainGroupsDrawer={handleToggleTrainGroupsDrawer}
        onToggleTrainGroup={handleToggleTrainGroup}
        onToggleTrainBird={handleToggleTrainBird}
        onSelectTrainBirdAnchor={handleSelectTrainBirdAnchor}
        onShowAllTrainGroups={handleShowAllTrainGroups}
        onToggleSceneEditMode={handleToggleSceneEditMode}
        onToggleSceneEditorPanelExpanded={handleToggleSceneEditorPanelExpanded}
        onSelectSceneElement={handleSelectSceneElement}
        onAddSceneObject={handleAddSceneObject}
        onRotateSelectedBy={handleRotateSelectedBy}
        onSetSelectedYawDeg={handleSetSelectedYawDeg}
        onSnapSelectedToFloor={handleSnapSelectedToFloor}
        onToggleSurfacePickMode={handleToggleSurfacePickMode}
        onDuplicateSelected={handleDuplicateSelected}
        onDeleteSelected={handleDeleteSelected}
        onUndoSceneEdit={handleUndoSceneEdit}
        onFocusSelectedElement={handleFocusSelectedElement}
        onOverviewScenarioCamera={handleOverviewScenarioCamera}
        onSelectAnimaCharacter={handleSelectAnimaCharacter}
        onSelectAnimaAction={handleSelectAnimaAction}
        onToggleAnimaOutline={handleToggleAnimaOutline}
        onToggleAnimaAnimPlaying={handleToggleAnimaAnimPlaying}
        onRecenterAnimaCharacter={handleRecenterAnimaCharacter}
        onUpdateCreatorDraft={handleUpdateCreatorDraft}
        onNewCreatorFromScratch={handleNewCreatorFromScratch}
        onUseBuiltInTemplate={handleUseBuiltInTemplate}
        onEditCustomCharacter={handleEditCustomCharacter}
        onDuplicateCreatorDraft={handleDuplicateCreatorDraft}
        onDuplicateCustomCharacter={handleDuplicateCustomCharacter}
        onDeleteCustomCharacter={handleDeleteCustomCharacter}
        onSaveCreatorCharacter={handleSaveCreatorCharacter}
        onCreatorUndo={handleCreatorUndo}
        onCreatorRedo={handleCreatorRedo}
        onCreatorReset={handleCreatorReset}
        onExportCreatorJson={handleExportCreatorJson}
        onImportCreatorJsonFile={handleImportCreatorJsonFile}
        onSelectCreatorCameraView={handleSelectCreatorCameraView}
        onRecenterCreatorCamera={handleRecenterCreatorCamera}
        onSelectCreatorAction={handleSelectCreatorAction}
        onToggleCreatorAnimPlaying={handleToggleCreatorAnimPlaying}
        onToggleCreatorOutline={handleToggleCreatorOutline}
        onOpenCustomInCast={handleOpenCustomInCast}
        videoDockProps={{
          project: videoProject,
          selectedShotIndex: videoSelectedShotIndex,
          playheadSec: videoPlayheadSec,
          isPlaying: videoPlaying,
          isExporting: videoIsExporting,
          exportError: videoExportError,
          exportAudioBlocked: videoExportAudioBlocked,
          onExportWithoutAudio: handleExportVideoWithoutAudio,
          statusMessage: videoStatus,
          audioLabel,
          audioDuration,
          audioLoading,
          onSelectShotStage: handleSelectVideoShotStage,
          onLoadTemplate: handleLoadVideoTemplate,
          onSelectShot: setVideoSelectedShotIndex,
          onAddShot: handleAddVideoShot,
          onDuplicateShot: handleDuplicateVideoShot,
          onMoveShot: handleMoveVideoShot,
          onDeleteShot: handleDeleteVideoShot,
          onUpdateShot: handleUpdateVideoShot,
          onCaptureShotStart: handleCaptureShotStart,
          onCaptureShotEnd: handleCaptureShotEnd,
          onPreviewShotStart: handlePreviewShotStart,
          onPreviewShotEnd: handlePreviewShotEnd,
          onApplyMotionPreset: handleApplyVideoMotionPreset,
          onTogglePlay: handleToggleVideoPlay,
          onRewind: handleRewindVideo,
          onScrub: handleScrubVideo,
          onUploadAudioFile: handleUploadAudioFile,
          onLoadDemoAudio: handleLoadDemoAudio,
          onLoadProceduralSoundtrack: handleLoadProceduralSoundtrack,
          onUpdateAudioSettings: handleUpdateVideoAudioSettings,
          onSelectAspectRatio: handleSelectVideoAspectRatio,
          onSelectResolution: handleSelectVideoResolution,
          onToggleSafeGrid: handleToggleVideoSafeGrid,
          onStartExport: handleStartVideoExport,
          onExportScriptJson: handleExportVideoScriptJson,
          onImportScriptJson: handleImportVideoScriptJson,
        }}
        wardrobeDockProps={{
          targetId: resolvedVestidorTargetId,
          customCharacters,
          activeOutfit: activeVestidorOutfit,
          savedOutfits,
          pedroPose: activePose,
          activeAction: vestidorAction,
          animPlaying: vestidorAnimPlaying,
          cameraView: vestidorCameraView,
          statusMessage: vestidorStatus,
          onSelectTarget: handleSelectVestidorTarget,
          onOpenCreatorNew: () => {
            handleNewCreatorFromScratch();
            handleSelectSection('creador');
          },
          onSelectCameraView: handleSelectVestidorCameraView,
          onSelectPedroPose: handleSelectPose,
          onSelectAction: handleSelectVestidorAction,
          onToggleAnimPlaying: handleToggleVestidorAnimPlaying,
          onEquipUniformPreset: handleEquipUniformPreset,
          onEquipSlotItem: handleEquipSlotItem,
          onRemoveSlotItem: handleRemoveSlotItem,
          onUpdateSlotEntry: handleUpdateSlotEntry,
          onClearOutfit: handleClearVestidorOutfit,
          onRandomizeOutfit: handleRandomizeVestidorOutfit,
          onSaveOutfitAs: handleSaveVestidorOutfitAs,
          onApplySavedOutfit: handleApplySavedOutfit,
          onDeleteSavedOutfit: handleDeleteSavedOutfit,
          onExportOutfitJson: handleExportVestidorOutfitJson,
          onImportOutfitJsonFile: handleImportVestidorOutfitJsonFile,
          onUploadCustomPngLogo: handleUploadCustomPngLogo,
        }}
        onRecenterVestidorCamera={handleRecenterVestidorCamera}
        animalCreatorMode={animalCreatorMode}
        customAnimals={customAnimals}
        customBirds={customBirds}
        customReptiles={herpCreator.customReptiles}
        customAmphibians={herpCreator.customAmphibians}
        customAquatic={aquaticCreator.customAquatic}
        customArthropods={arthropodCreator.customArthropods}
        animalDockProps={{
          animalCreatorMode,
          onSelectAnimalCreatorMode: handleSelectAnimalCreatorMode,
          draft: animalDraft,
          customAnimals,
          activeCameraView: animalCameraView,
          activeAnimation: animalAnimation,
          animPlaying: animalAnimPlaying,
          outlineEnabled: animalOutline,
          canUndo: animalUndoStack.length > 0,
          canRedo: animalRedoStack.length > 0,
          hasUnsavedChanges: animalHasUnsaved,
          statusMessage: animalStatus,
          onUpdateDraft: handleUpdateAnimalDraft,
          onSelectSpecies: handleSelectAnimalSpecies,
          onApplyBreed: handleApplyAnimalBreed,
          onSelectAgeStage: handleSelectAnimalAgeStage,
          onSaveAnimal: handleSaveAnimal,
          onDuplicateDraft: handleDuplicateAnimalDraft,
          onEditCustomAnimal: handleEditCustomAnimal,
          onDuplicateCustomAnimal: handleDuplicateCustomAnimal,
          onDeleteCustomAnimal: handleDeleteCustomAnimal,
          onUndo: handleAnimalUndo,
          onRedo: handleAnimalRedo,
          onResetDraft: handleAnimalReset,
          onRandomizeDraft: handleRandomizeAnimal,
          onExportJson: handleExportAnimalJson,
          onImportJsonFile: handleImportAnimalJsonFile,
          onSelectCameraView: handleSelectAnimalCameraView,
          onSelectAnimation: handleSelectAnimalAnimation,
          onSelectBehavior: handleSelectAnimalBehavior,
          onToggleAnimPlaying: handleToggleAnimalAnimPlaying,
          onToggleOutline: handleToggleAnimalOutline,
          onOpenInCast: handleOpenCustomInCast,
        }}
        birdDockProps={{
          animalCreatorMode,
          onSelectAnimalCreatorMode: handleSelectAnimalCreatorMode,
          draft: birdDraft,
          customBirds,
          activeCameraView: birdCameraView,
          activeAnimation: birdAnimation,
          animPlaying: birdAnimPlaying,
          outlineEnabled: birdOutline,
          canUndo: birdUndoStack.length > 0,
          canRedo: birdRedoStack.length > 0,
          hasUnsavedChanges: birdHasUnsaved,
          statusMessage: birdStatus,
          onUpdateDraft: handleUpdateBirdDraft,
          onSelectSpecies: handleSelectBirdSpecies,
          onSelectAgeStage: handleSelectBirdAgeStage,
          onSelectWingPose: handleSelectBirdWingPose,
          onSelectPerchSurface: handleSelectBirdPerchSurface,
          onSaveBird: handleSaveBird,
          onDuplicateDraft: handleDuplicateBirdDraft,
          onEditCustomBird: handleEditCustomBird,
          onDuplicateCustomBird: handleDuplicateCustomBird,
          onDeleteCustomBird: handleDeleteCustomBird,
          onUndo: handleBirdUndo,
          onRedo: handleBirdRedo,
          onResetDraft: handleBirdReset,
          onRandomizeDraft: handleRandomizeBird,
          onExportJson: handleExportBirdJson,
          onImportJsonFile: handleImportBirdJsonFile,
          onSelectCameraView: handleSelectBirdCameraView,
          onSelectAnimation: handleSelectBirdAnimation,
          onSelectBehavior: handleSelectBirdBehavior,
          onToggleAnimPlaying: handleToggleBirdAnimPlaying,
          onToggleOutline: handleToggleBirdOutline,
          onOpenInCast: handleOpenCustomInCast,
        }}
        herpDockProps={{
          animalCreatorMode,
          onSelectAnimalCreatorMode: handleSelectAnimalCreatorMode,
          activeKind: herpCreator.activeKind,
          reptileDraft: herpCreator.reptileDraft,
          amphibianDraft: herpCreator.amphibianDraft,
          reptileAnimation: herpCreator.reptileAnimation,
          amphibianAnimation: herpCreator.amphibianAnimation,
          customReptiles: herpCreator.customReptiles,
          customAmphibians: herpCreator.customAmphibians,
          cameraView: herpCreator.cameraView,
          animPlaying: herpCreator.animPlaying,
          playbackRate: herpCreator.playbackRate,
          outlineEnabled: herpCreator.outlineEnabled,
          showJoints: herpCreator.showJoints,
          activeDemoId: herpCreator.activeDemoId,
          canUndo: herpCreator.canUndo,
          canRedo: herpCreator.canRedo,
          hasUnsavedChanges: herpCreator.hasUnsavedChanges,
          statusMessage: herpCreator.statusMessage,
          onUpdateReptileDraft: herpCreator.updateReptileDraft,
          onUpdateAmphibianDraft: herpCreator.updateAmphibianDraft,
          onSelectReptileSpecies: herpCreator.selectReptileSpecies,
          onSelectAmphibianSpecies: herpCreator.selectAmphibianSpecies,
          onLaunchDemo: herpCreator.launchDemo,
          onSelectBehavior: herpCreator.selectBehavior,
          onSelectSurface: herpCreator.selectSurface,
          onSelectReptileAnim: herpCreator.selectReptileAnim,
          onSelectAmphibianAnim: herpCreator.selectAmphibianAnim,
          onSaveHerp: herpCreator.saveCurrentHerp,
          onDuplicateDraft: herpCreator.duplicateCurrentDraft,
          onEditSavedHerp: herpCreator.editSavedHerp,
          onDuplicateSavedHerp: herpCreator.duplicateSavedHerp,
          onDeleteSavedHerp: herpCreator.deleteSavedHerp,
          onUndo: herpCreator.undo,
          onRedo: herpCreator.redo,
          onResetDraft: herpCreator.resetDraft,
          onRandomizeDraft: herpCreator.randomizeDraft,
          onExportJson: herpCreator.exportJson,
          onImportJsonFile: herpCreator.importJsonFile,
          onSelectCameraView: herpCreator.selectCameraView,
          onToggleAnimPlaying: herpCreator.toggleAnimPlaying,
          onChangePlaybackRate: herpCreator.setPlaybackRate,
          onToggleOutline: herpCreator.toggleOutline,
          onToggleJoints: herpCreator.toggleJoints,
          onOpenInCast: handleOpenCustomInCast,
        }}
        aquaticDockProps={{
          animalCreatorMode,
          onSelectAnimalCreatorMode: handleSelectAnimalCreatorMode,
          subjectSource: aquaticCreator.subjectSource,
          draft: aquaticCreator.draft,
          crossSpecies: aquaticCreator.crossSpecies,
          sequence: aquaticCreator.sequence,
          customAquatic: aquaticCreator.customAquatic,
          savedSequences: aquaticCreator.savedSequences,
          activeAnimation: aquaticCreator.activeAnimation,
          cameraMode: aquaticCreator.cameraMode,
          playbackRate: aquaticCreator.playbackRate,
          animPlaying: aquaticCreator.animPlaying,
          outlineEnabled: aquaticCreator.outlineEnabled,
          showJoints: aquaticCreator.showJoints,
          activeDemoId: aquaticCreator.activeDemoId,
          canUndo: aquaticCreator.canUndo,
          canRedo: aquaticCreator.canRedo,
          hasUnsavedChanges: aquaticCreator.hasUnsavedChanges,
          statusMessage: aquaticCreator.statusMessage,
          onSelectSpecies: aquaticCreator.handleSelectSpecies,
          onSelectCrossSpecies: aquaticCreator.handleSelectCrossSpecies,
          onUpdateDraft: aquaticCreator.commitDraftChange,
          onSelectEnvironment: aquaticCreator.handleSelectEnvironment,
          onSelectBehavior: aquaticCreator.handleSelectBehavior,
          onSelectAnimation: aquaticCreator.handleSelectAnimation,
          onSelectCameraMode: aquaticCreator.setCameraMode,
          onSelectPlaybackRate: aquaticCreator.setPlaybackRate,
          onToggleAnimPlaying: () => aquaticCreator.setAnimPlaying((p) => !p),
          onToggleOutline: () => aquaticCreator.setOutlineEnabled((o) => !o),
          onToggleShowJoints: () => aquaticCreator.setShowJoints((j) => !j),
          onUpdateSequence: aquaticCreator.handleUpdateSequence,
          onAddWaypoint: aquaticCreator.handleAddWaypoint,
          onRemoveWaypoint: aquaticCreator.handleRemoveWaypoint,
          onUpdateWaypoint: aquaticCreator.handleUpdateWaypoint,
          onRunDemo: aquaticCreator.handleRunDemo,
          onSaveAquatic: () => {
            aquaticCreator.handleSaveAquatic();
          },
          onDuplicateDraft: aquaticCreator.handleDuplicateDraft,
          onEditCustomAquatic: aquaticCreator.handleEditCustomAquatic,
          onDeleteCustomAquatic: aquaticCreator.handleDeleteCustomAquatic,
          onSaveSequence: aquaticCreator.handleSaveSequence,
          onLoadSequence: aquaticCreator.handleLoadSequence,
          onDeleteSequence: aquaticCreator.handleDeleteSequence,
          onExportAquaticJson: aquaticCreator.handleExportAquaticJson,
          onImportAquaticJson: aquaticCreator.handleImportAquaticJson,
          onExportSequenceJson: aquaticCreator.handleExportSequenceJson,
          onImportSequenceJson: aquaticCreator.handleImportSequenceJson,
          onUndo: aquaticCreator.handleUndo,
          onRedo: aquaticCreator.handleRedo,
          onRandomize: aquaticCreator.handleRandomize,
          onResetDraft: aquaticCreator.handleResetDraft,
          onOpenInCast: handleOpenCustomInCast,
        }}
        arthropodDockProps={{
          animalCreatorMode,
          onSelectAnimalCreatorMode: handleSelectAnimalCreatorMode,
          draft: arthropodCreator.draft,
          customArthropods: arthropodCreator.customArthropods,
          activeAnimation: arthropodCreator.activeAnimation,
          activeSurface: arthropodCreator.activeSurface,
          activeProp: arthropodCreator.activeProp,
          macroCamera: arthropodCreator.macroCamera,
          playbackRate: arthropodCreator.playbackRate,
          animPlaying: arthropodCreator.animPlaying,
          outlineEnabled: arthropodCreator.outlineEnabled,
          showJoints: arthropodCreator.showJoints,
          activeDemoId: arthropodCreator.activeDemoId,
          canUndo: arthropodCreator.canUndo,
          canRedo: arthropodCreator.canRedo,
          hasUnsavedChanges: arthropodCreator.hasUnsavedChanges,
          statusMessage: arthropodCreator.statusMessage,
          onSelectSpecies: arthropodCreator.handleSelectSpecies,
          onUpdateDraft: arthropodCreator.commitDraftChange,
          onSelectSurface: arthropodCreator.handleSelectSurface,
          onSelectProp: arthropodCreator.handleSelectProp,
          onSelectAnimation: arthropodCreator.handleSelectAnimation,
          onSelectBehavior: arthropodCreator.handleSelectBehavior,
          onSelectCameraPreset: arthropodCreator.handleSelectCameraPreset,
          onUpdateMacroCamera: arthropodCreator.handleUpdateMacroCamera,
          onSelectPlaybackRate: arthropodCreator.setPlaybackRate,
          onToggleAnimPlaying: () => arthropodCreator.setAnimPlaying((p) => !p),
          onToggleOutline: () => arthropodCreator.setOutlineEnabled((o) => !o),
          onToggleShowJoints: () => arthropodCreator.setShowJoints((j) => !j),
          onRunDemo: arthropodCreator.handleRunDemo,
          onSaveArthropod: () => {
            arthropodCreator.handleSaveArthropod();
          },
          onDuplicateDraft: arthropodCreator.handleDuplicateDraft,
          onEditCustomArthropod: arthropodCreator.handleEditCustomArthropod,
          onDeleteCustomArthropod: arthropodCreator.handleDeleteCustomArthropod,
          onExportJson: arthropodCreator.handleExportJson,
          onImportJson: arthropodCreator.handleImportJson,
          onUndo: arthropodCreator.handleUndo,
          onRedo: arthropodCreator.handleRedo,
          onRandomize: arthropodCreator.handleRandomize,
          onResetDraft: arthropodCreator.handleResetDraft,
          onAddTrajectoryPoint: arthropodCreator.handleAddTrajectoryPoint,
          onRemoveTrajectoryPoint: arthropodCreator.handleRemoveTrajectoryPoint,
          onUpdateTrajectoryPoint: arthropodCreator.handleUpdateTrajectoryPoint,
          onOpenInCast: handleOpenCustomInCast,
        }}
        onEditCustomAnimal={handleEditCustomAnimal}
        onEditCustomBird={handleEditCustomBird}
        onEditCustomHerp={handleEditCustomHerp}
        onEditCustomAquatic={handleEditCustomAquatic}
        onEditCustomArthropod={handleEditCustomArthropod}
        onRecenterAnimalCamera={handleRecenterAnimalCamera}
        facialLabDockProps={facialLab.dockProps}
        onRecenterFacialLabCamera={facialLab.onRecenterCamera}
        flightLabDockProps={flightLab.dockProps}
        onRecenterFlightCamera={flightLab.onRecenterCamera}
        locomotionController={locomotionLab}
        customCreatures={creatureCreator.customCreatures}
        creatureDockProps={{
          draft: creatureCreator.draft,
          customCreatures: creatureCreator.customCreatures,
          zombifiableHumans: creatureCreator.zombifiableHumans,
          cameraPreset: creatureCreator.cameraPreset,
          playbackRate: creatureCreator.playbackRate,
          animPlaying: creatureCreator.animPlaying,
          outlineEnabled: creatureCreator.outlineEnabled,
          companionHumanId: creatureCreator.companionHumanId,
          activeDemoId: creatureCreator.activeDemoId,
          canUndo: creatureCreator.canUndo,
          canRedo: creatureCreator.canRedo,
          hasUnsavedChanges: creatureCreator.hasUnsavedChanges,
          statusMessage: creatureCreator.statusMessage,
          onUpdateDraft: creatureCreator.commitDraftChange,
          onSelectSpecies: creatureCreator.handleSelectSpecies,
          onSelectTemplate: creatureCreator.handleSelectTemplate,
          onSelectStage: creatureCreator.handleSelectStage,
          onSelectCameraPreset: creatureCreator.handleSelectCameraPreset,
          onSelectAnimation: creatureCreator.handleSelectAnimation,
          onSelectBehavior: creatureCreator.handleSelectBehavior,
          onSelectPlaybackRate: creatureCreator.setPlaybackRate,
          onToggleAnimPlaying: () => creatureCreator.setAnimPlaying((p) => !p),
          onToggleOutline: () => creatureCreator.setOutlineEnabled((o) => !o),
          onSetCompanionHuman: creatureCreator.setCompanionHumanId,
          onZombifyHuman: creatureCreator.handleZombifyHuman,
          onAddAttachment: creatureCreator.handleAddAttachment,
          onUpdateAttachment: creatureCreator.handleUpdateAttachment,
          onRemoveAttachment: creatureCreator.handleRemoveAttachment,
          onAddWaypoint: creatureCreator.handleAddWaypoint,
          onUpdateWaypoint: creatureCreator.handleUpdateWaypoint,
          onRemoveWaypoint: creatureCreator.handleRemoveWaypoint,
          onRunDemo: creatureCreator.handleRunDemo,
          onSaveCreature: () => {
            creatureCreator.handleSaveCreature();
          },
          onDuplicateDraft: creatureCreator.handleDuplicateDraft,
          onEditCustomCreature: creatureCreator.handleEditCustomCreature,
          onDeleteCustomCreature: creatureCreator.handleDeleteCustomCreature,
          onExportJson: creatureCreator.handleExportJson,
          onImportJson: creatureCreator.handleImportJson,
          onUndo: creatureCreator.handleUndo,
          onRedo: creatureCreator.handleRedo,
          onRandomize: creatureCreator.handleRandomize,
          onResetDraft: creatureCreator.handleResetDraft,
          onOpenInCast: handleOpenCustomInCast,
        }}
        onEditCustomCreature={handleEditCustomCreature}
        onRecenterCreatureCamera={handleRecenterCreatureCamera}
        anatomyController={anatomyLab}
        veterinaryController={veterinaryLab}
        onRecenterAnatomyCamera={anatomyLab.recenterCamera}
        civilizationDockProps={{
          activeScenario,
          studioState: historicalStudioState,
          selectedArchetypeId,
          selectedActorId: selectedHistoricalActorId,
          activeHistoricalAction,
          actionPlaying: historicalActionPlaying,
          customCharacters,
          onSelectScenario: handleSelectScenario,
          onToggleConstantinopleSector: handleToggleConstantinopleSector,
          onSelectConstantinopleCamera: handleSelectConstantinopleCamera,
          onToggleConstantinopleWaves: handleToggleConstantinopleWaves,
          onSelectForumCamera: handleSelectForumCamera,
          onSelectCampCamera: handleSelectCampCamera,
          onSelectConstructionCamera: handleSelectConstructionCamera,
          onSelectConstructionPreset: handleSelectConstructionPreset,
          onChangeConstructionProgress: handleChangeConstructionProgress,
          onToggleConstructionTimelapse: handleToggleConstructionTimelapse,
          onChangeConstructionSpeed: handleChangeConstructionSpeed,
          onSelectBathroomCamera: handleSelectBathroomCamera,
          onUpdateBathroomState: handleUpdateBathroomState,
          onSelectArchetype: handleSelectHistoricalArchetype,
          onSelectActor: handleSelectHistoricalActor,
          onSelectHistoricalAction: handleSelectHistoricalAction,
          onToggleActionPlaying: handleToggleHistoricalActionPlaying,
          onEquipArchetypeInVestidor: handleEquipArchetypeInVestidor,
          onUpdateCrowdConfig: handleUpdateCrowdConfig,
          onSelectCrowdPreset: handleSelectCrowdPreset,
          onUpdateNavalConfig: handleUpdateNavalConfig,
          onOpenTradeMapModal: () => setTradeMapModalOpen(true),
          onExportAnimaBundle: handleExportAnimaBundle,
          onToggleShadows: handleToggleHistoricalShadows,
          onChangeRenderDistanceScale: handleChangeHistoricalRenderDistanceScale,
          onOpenComedyTemplateVideo: handleOpenComedyTemplateVideo,
        }}
        onRecenterHistoricalCamera={handleRecenterHistoricalCamera}
        onRecenterNarrativeCamera={handleRecenterNarrativeCamera}
        narrativeSummaryTitle={narrativeProject.title}
        tradeRouteMapProps={{
          isOpen: tradeMapModalOpen,
          network: tradeRouteNetwork,
          onChangeNetwork: setTradeRouteNetwork,
          onResetDefault: () => setTradeRouteNetwork(createDefaultTradeRouteNetwork()),
          onDownloadJson: handleDownloadTradeRoutesJson,
          onClose: () => setTradeMapModalOpen(false),
        }}
      />
      )}

      {activeSection === 'narrativa' && isViewportInteractiveArea && !cleanScreen && !isNarrativeRenderMode && (
        <Suspense fallback={null}>
          <UrbanNarrativeDock
            project={narrativeProject}
            currentTimeSec={narrativeTimeSec}
            isPlaying={narrativePlaying}
            cameraFollowTimeline={narrativeCameraFollow}
            brainMode={narrativeBrainMode}
            brainSymbolicVisible={narrativeBrainSymbolic}
            brainHeadTransition={narrativeBrainTransition}
            secondaryExpressionMix={narrativeSecondaryExpr}
            viewportRef={narrativeViewportRef}
            onChangeProject={setNarrativeProject}
            onSeekTime={handleSeekNarrativeTime}
            onTogglePlay={() => setNarrativePlaying((p) => !p)}
            onToggleCameraFollow={() => setNarrativeCameraFollow((f) => !f)}
            onSelectDemo={handleSelectNarrativeDemo}
            onSelectEpisode01={handleSelectEpisode01}
            onOpenFinishedOverlay={() => setFinishedProductionOpen(true)}
            onChangeBrainConfig={handleChangeNarrativeBrainConfig}
            onChangeSecondaryExpression={setNarrativeSecondaryExpr}
          />
        </Suspense>
      )}

      {finishedProductionOpen && !isHeadlessCaptureMode && (
        <Suspense fallback={null}>
          <FinishedProductionOverlay
            onClose={() => setFinishedProductionOpen(false)}
            onOpenMicroProduction={() => {
              setFinishedProductionOpen(false);
              setLaunchMicroProduction(true);
              setActiveSection('micro');
              setActiveArea('estudio');
            }}
            onOpenSubtitleStudio={(demoId) => {
              setFinishedProductionOpen(false);
              if (demoId) setSelectedSubtitleDemoId(demoId);
              setActiveSection('subtitulos');
              setActiveArea('estudio');
            }}
            onOpenEpisode01Timeline={() => {
              setFinishedProductionOpen(false);
              handleSelectEpisode01();
              setActiveSection('narrativa');
              setActiveArea('estudio');
            }}
            onOpenEditableTimeline={() => {
              setFinishedProductionOpen(false);
              if (videoProject.shots[0]?.id !== 'roma-p01') {
                handleLoadVideoTemplate('imperio_romano_jabon');
              } else if (!audioTrackRef.current) {
                void attachRomanSoapMasterAudio();
              }
              setActiveSection('video');
              setActiveArea('estudio');
            }}
          />
        </Suspense>
      )}

      {videoExportResult && (
        <Suspense fallback={null}>
          <VideoExportModal
            result={videoExportResult}
            onClose={() => setVideoExportResult(null)}
            onDownload={handleDownloadExportedVideo}
            onRecordAgain={() => {
              setVideoExportResult(null);
              void handleStartVideoExport();
            }}
          />
        </Suspense>
      )}

      {isDraggingGlb && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-4 z-30 flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-orange-500 bg-white/95 text-center p-6"
        >
          <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 mb-3">
            <Upload className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-base font-bold text-slate-900">
            Suelta tu archivo .GLB de Pedro aquí
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Se calibrará automáticamente a 1.75 m y conectará expresiones, animaciones y voz
          </p>
        </div>
      )}
    </main>
  );
}
