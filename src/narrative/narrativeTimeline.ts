import {
  createAllCitySectorsEnabled,
  createDefaultHomeControls,
  createDefaultWeatherState,
  getCityEvolutionPreset,
  type ActiveCitySectorsMap,
  type CityEnvironmentParams,
  type CityEvolutionStateId,
  type HomeInteriorControls,
  type NarrativeInteriorId,
  type NarrativeStageMode,
  type TimeOfDayId,
  type TrafficStateId,
  type UrbanArchetypeId,
  type UrbanPerformanceProfileId,
  type UrbanWardrobePresetId,
  type UrbanWeatherState,
} from '../../assets/urban/urbanCatalog';
import type { BrainVisualModeId } from '../../assets/urban/BrainSleepScienceBuilder';
import {
  createDefaultAlteredPerception,
  getDirectorCameraPreset,
  type AlteredPerceptionState,
  type DirectorCameraPresetId,
} from './cinematographyDirector';
import {
  buildSpanishVisemeCuesFromText,
  type DialogueIntervention,
} from './dialogueAndLipSync';
import {
  createFatigueProfileFromPercent,
  createFatigueProfileFromPreset,
  type CharacterInteractionConfig,
  type FatigueProfile,
  type NarrativeExpressionId,
  type NarrativeGazeModeId,
  type UrbanAnimationId,
} from './humanPerformance';

export const NARRATIVE_PROJECT_FORMAT = 'pedro-urban-narrative-cinema' as const;
export const NARRATIVE_PROJECT_SCHEMA_VERSION = 1 as const;
export const NARRATIVE_PROJECTS_STORAGE_KEY = 'pedro_visor_narrative_projects_v1';

export type NarrativeTrackId =
  | 'escenario'
  | 'camaras'
  | 'iluminacion_clima'
  | 'personajes_movimiento'
  | 'animacion_corporal'
  | 'expresiones_faciales'
  | 'mirada'
  | 'fatiga'
  | 'interacciones'
  | 'dialogos'
  | 'narracion'
  | 'musica'
  | 'ambiente'
  | 'efectos_sonido'
  | 'percepcion_alterada';

export const NARRATIVE_TRACKS: readonly { id: NarrativeTrackId; label: string; colorHex: string }[] = [
  { id: 'escenario', label: 'Escenario y ciudad', colorHex: '#0ea5e9' },
  { id: 'camaras', label: 'Cámaras del Director', colorHex: '#f59e0b' },
  { id: 'iluminacion_clima', label: 'Iluminación y clima', colorHex: '#eab308' },
  { id: 'personajes_movimiento', label: 'Movimiento personajes', colorHex: '#10b981' },
  { id: 'animacion_corporal', label: 'Animación corporal', colorHex: '#14b8a6' },
  { id: 'expresiones_faciales', label: 'Expresiones faciales', colorHex: '#ec4899' },
  { id: 'mirada', label: 'Dirección de mirada', colorHex: '#8b5cf6' },
  { id: 'fatiga', label: 'Fatiga progresiva', colorHex: '#f97316' },
  { id: 'interacciones', label: 'Interacciones IK', colorHex: '#6366f1' },
  { id: 'dialogos', label: 'Diálogos y lip-sync', colorHex: '#38bdf8' },
  { id: 'narracion', label: 'Narración', colorHex: '#fbbf24' },
  { id: 'musica', label: 'Música', colorHex: '#a855f7' },
  { id: 'ambiente', label: 'Ambiente', colorHex: '#34d399' },
  { id: 'efectos_sonido', label: 'Efectos (SFX)', colorHex: '#fb7185' },
  { id: 'percepcion_alterada', label: 'Percepción POV', colorHex: '#e11d48' },
];

export interface PersistentCharacterState {
  id: string;
  label: string;
  sourceKind: 'builtin' | 'urban_archetype';
  builtInId?: 'daniel' | 'elena-adult-f' | 'pedro' | 'leo' | 'rosa';
  archetypeId?: UrbanArchetypeId;
  wardrobe: UrbanWardrobePresetId;
  visible: boolean;
  position: [number, number, number];
  yaw: number;
  action: UrbanAnimationId;
  expression: NarrativeExpressionId;
  gazeMode: NarrativeGazeModeId;
  gazeTargetCharacterId?: string;
  fatigue: FatigueProfile;
}

export interface SceneCharacterOverride {
  characterId: string;
  visible?: boolean;
  position?: [number, number, number];
  yaw?: number;
  action?: UrbanAnimationId;
  expression?: NarrativeExpressionId;
  gazeMode?: NarrativeGazeModeId;
  gazeTargetCharacterId?: string;
  fatiguePercent?: number;
  wardrobe?: UrbanWardrobePresetId;
}

export interface NarrativeTimelineClip {
  id: string;
  trackId: NarrativeTrackId;
  label: string;
  startSec: number;
  durationSec: number;
  notes?: string;
}

export interface NarrativeSceneBlock {
  id: string;
  title: string;
  startSec: number;
  durationSec: number;
  stageMode: NarrativeStageMode;
  interiorId: NarrativeInteriorId;
  activeSectors: ActiveCitySectorsMap;
  cityState: CityEvolutionStateId;
  cityParams: CityEnvironmentParams;
  trafficState: TrafficStateId;
  timeOfDay: TimeOfDayId;
  weather: UrbanWeatherState;
  homeControls: HomeInteriorControls;
  supermarketStockLevel: number;
  cameraPreset: DirectorCameraPresetId;
  cameraPosStart: [number, number, number];
  cameraPosEnd: [number, number, number];
  cameraTargetStart: [number, number, number];
  cameraTargetEnd: [number, number, number];
  cameraFov: number;
  alteredPerception: AlteredPerceptionState;
  interaction?: CharacterInteractionConfig | null;
  characterOverrides: SceneCharacterOverride[];
  brainMode?: BrainVisualModeId;
  brainSymbolicVisible?: boolean;
  brainHeadTransition?: number;
  clockDisplayText?: string;
  phoneDisplayText?: string;
  phoneRaised?: boolean;
  titleCard?: { line1: string; line2: string; line3: string } | null;
}

export interface UrbanNarrativeProject {
  format: typeof NARRATIVE_PROJECT_FORMAT;
  schemaVersion: typeof NARRATIVE_PROJECT_SCHEMA_VERSION;
  id: string;
  title: string;
  description: string;
  aspectRatio: '16:9' | '9:16';
  fps: 24 | 30;
  resolution: '720p' | '1080p' | '2160p';
  performanceProfile: UrbanPerformanceProfileId;
  characters: PersistentCharacterState[];
  scenes: NarrativeSceneBlock[];
  clips: NarrativeTimelineClip[];
  dialogues: DialogueIntervention[];
  updatedAt: string;
}

export interface EvaluatedNarrativeFrame {
  timeSec: number;
  totalDurationSec: number;
  sceneIndex: number;
  scene: NarrativeSceneBlock;
  sceneLocalTimeSec: number;
  sceneProgress: number;
  characters: PersistentCharacterState[];
  activeClips: NarrativeTimelineClip[];
  activeSubtitle: string;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  cameraFov: number;
  isSubjectivePov: boolean;
}

export function getNarrativeProjectDuration(project: UrbanNarrativeProject): number {
  let maxEnd = 0;
  for (const s of project.scenes) maxEnd = Math.max(maxEnd, s.startSec + s.durationSec);
  for (const c of project.clips) maxEnd = Math.max(maxEnd, c.startSec + c.durationSec);
  return Math.max(1, Number(maxEnd.toFixed(3)));
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function evaluateNarrativeTimelineAtTime(
  project: UrbanNarrativeProject,
  rawTimeSec: number
): EvaluatedNarrativeFrame {
  const totalDurationSec = getNarrativeProjectDuration(project);
  const timeSec = Math.max(0, Math.min(totalDurationSec, Number.isFinite(rawTimeSec) ? rawTimeSec : 0));

  const sortedScenes = [...project.scenes].sort((a, b) => a.startSec - b.startSec);
  let sceneIndex = 0;
  for (let i = 0; i < sortedScenes.length; i++) {
    const s = sortedScenes[i];
    if (timeSec >= s.startSec && timeSec <= s.startSec + s.durationSec) {
      sceneIndex = i;
      break;
    }
    if (timeSec > s.startSec + s.durationSec) {
      sceneIndex = i;
    }
  }
  const scene = sortedScenes[sceneIndex] ?? sortedScenes[0];
  const sceneLocalTimeSec = Math.max(0, timeSec - scene.startSec);
  const sceneProgress = scene.durationSec > 0 ? Math.min(1, sceneLocalTimeSec / scene.durationSec) : 0;

  const characters: PersistentCharacterState[] = project.characters.map((base) => ({
    ...base,
    fatigue: { ...base.fatigue },
    position: [...base.position] as [number, number, number],
  }));

  for (let i = 0; i <= sceneIndex; i++) {
    const sc = sortedScenes[i];
    for (const ov of sc.characterOverrides) {
      const target = characters.find((c) => c.id === ov.characterId);
      if (!target) continue;
      if (ov.visible !== undefined) target.visible = ov.visible;
      if (ov.position !== undefined) target.position = [...ov.position] as [number, number, number];
      if (ov.yaw !== undefined) target.yaw = ov.yaw;
      if (ov.action !== undefined) target.action = ov.action;
      if (ov.expression !== undefined) target.expression = ov.expression;
      if (ov.gazeMode !== undefined) target.gazeMode = ov.gazeMode;
      if (ov.gazeTargetCharacterId !== undefined) target.gazeTargetCharacterId = ov.gazeTargetCharacterId;
      if (ov.wardrobe !== undefined) target.wardrobe = ov.wardrobe;
      if (ov.fatiguePercent !== undefined) target.fatigue = createFatigueProfileFromPercent(ov.fatiguePercent);
    }
  }

  const activeClips = project.clips.filter(
    (c) => timeSec >= c.startSec && timeSec <= c.startSec + c.durationSec
  );
  const activeDlg = project.dialogues.find(
    (d) => timeSec >= d.startSec && timeSec <= d.startSec + d.durationSec
  );

  const u = smoothstep(sceneProgress);
  const cameraPos: [number, number, number] = [
    lerpNum(scene.cameraPosStart[0], scene.cameraPosEnd[0], u),
    lerpNum(scene.cameraPosStart[1], scene.cameraPosEnd[1], u),
    lerpNum(scene.cameraPosStart[2], scene.cameraPosEnd[2], u),
  ];
  const cameraTarget: [number, number, number] = [
    lerpNum(scene.cameraTargetStart[0], scene.cameraTargetEnd[0], u),
    lerpNum(scene.cameraTargetStart[1], scene.cameraTargetEnd[1], u),
    lerpNum(scene.cameraTargetStart[2], scene.cameraTargetEnd[2], u),
  ];
  const presetMeta = getDirectorCameraPreset(scene.cameraPreset);

  return {
    timeSec,
    totalDurationSec,
    sceneIndex,
    scene,
    sceneLocalTimeSec,
    sceneProgress,
    characters,
    activeClips,
    activeSubtitle: activeDlg ? activeDlg.text : '',
    cameraPos,
    cameraTarget,
    cameraFov: scene.cameraFov || presetMeta.defaultFov,
    isSubjectivePov: presetMeta.isSubjectivePov,
  };
}

export function duplicateTimelineClip(
  project: UrbanNarrativeProject,
  clipId: string
): UrbanNarrativeProject {
  const src = project.clips.find((c) => c.id === clipId);
  if (!src) return project;
  const clone: NarrativeTimelineClip = {
    ...src,
    id: `${src.id}-copy-${Date.now().toString(36)}`,
    startSec: Number((src.startSec + src.durationSec).toFixed(2)),
    label: `${src.label} (copia)`,
  };
  return { ...project, clips: [...project.clips, clone], updatedAt: new Date().toISOString() };
}

export function updateTimelineClipTiming(
  project: UrbanNarrativeProject,
  clipId: string,
  startSec: number,
  durationSec: number
): UrbanNarrativeProject {
  return {
    ...project,
    clips: project.clips.map((c) =>
      c.id === clipId
        ? { ...c, startSec: Math.max(0, Number(startSec.toFixed(2))), durationSec: Math.max(0.5, Number(durationSec.toFixed(2))) }
        : c
    ),
    updatedAt: new Date().toISOString(),
  };
}

export function appendSceneToProject(
  project: UrbanNarrativeProject,
  title: string
): UrbanNarrativeProject {
  const last = project.scenes[project.scenes.length - 1];
  const startSec = last ? Number((last.startSec + last.durationSec).toFixed(2)) : 0;
  const nextScene: NarrativeSceneBlock = last
    ? {
        ...last,
        id: `scene-${project.scenes.length + 1}-${Date.now().toString(36)}`,
        title,
        startSec,
        durationSec: 5.0,
        characterOverrides: [],
      }
    : {
        id: `scene-1`,
        title,
        startSec: 0,
        durationSec: 5.0,
        stageMode: 'ciudad_exterior',
        interiorId: 'vivienda_daniel_elena',
        activeSectors: createAllCitySectorsEnabled(),
        cityState: 'normalidad',
        cityParams: { ...getCityEvolutionPreset('normalidad').params },
        trafficState: 'normal',
        timeOfDay: 'manana',
        weather: createDefaultWeatherState('manana'),
        homeControls: createDefaultHomeControls(),
        supermarketStockLevel: 0.9,
        cameraPreset: 'plano_general',
        cameraPosStart: [12, 6, 16],
        cameraPosEnd: [8, 5, 14],
        cameraTargetStart: [0, 2, 0],
        cameraTargetEnd: [0, 2, -2],
        cameraFov: 46,
        alteredPerception: createDefaultAlteredPerception(),
        characterOverrides: [],
      };
  return { ...project, scenes: [...project.scenes, nextScene], updatedAt: new Date().toISOString() };
}

export function serializeNarrativeProject(project: UrbanNarrativeProject): string {
  return JSON.stringify(project, null, 2);
}

export function parseNarrativeProjectJson(raw: string): {
  project: UrbanNarrativeProject | null;
  error: string | null;
} {
  try {
    const parsed = JSON.parse(raw) as UrbanNarrativeProject;
    if (!parsed || parsed.format !== NARRATIVE_PROJECT_FORMAT || !Array.isArray(parsed.scenes)) {
      return { project: null, error: 'Formato JSON de proyecto narrativo no válido.' };
    }
    return { project: parsed, error: null };
  } catch (err) {
    return { project: null, error: err instanceof Error ? err.message : 'Error al leer JSON.' };
  }
}

export function saveNarrativeProjectToStorage(
  project: UrbanNarrativeProject,
  storage?: Pick<Storage, 'getItem' | 'setItem'>
): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return;
  try {
    const existing = loadNarrativeProjectsFromStorage(target);
    const next = [project, ...existing.filter((p) => p.id !== project.id)].slice(0, 12);
    target.setItem(NARRATIVE_PROJECTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadNarrativeProjectsFromStorage(
  storage?: Pick<Storage, 'getItem'>
): UrbanNarrativeProject[] {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return [];
  try {
    const raw = target.getItem(NARRATIVE_PROJECTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UrbanNarrativeProject[]) : [];
  } catch {
    return [];
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 5 MANDATORY INTERACTIVE DEMOS (DEMO A — DEMO E)
// ─────────────────────────────────────────────────────────────────────────────
export type UrbanNarrativeDemoId =
  | 'demo_a_tres_madrugada'
  | 'demo_b_ciudad_despierta'
  | 'demo_c_hospital'
  | 'demo_d_algo_no_esta_bien'
  | 'demo_e_misma_ciudad_estados';

export interface UrbanNarrativeDemoMeta {
  id: UrbanNarrativeDemoId;
  code: string;
  title: string;
  summary: string;
}

export const URBAN_NARRATIVE_DEMOS: readonly UrbanNarrativeDemoMeta[] = [
  {
    id: 'demo_a_tres_madrugada',
    code: 'DEMO A',
    title: 'Las tres de la madrugada',
    summary: 'Daniel y Elena en su dormitorio a las 3:00 AM. Daniel se sienta, revisa el reloj, conversan con miradas, lip-sync y transición cámara.',
  },
  {
    id: 'demo_b_ciudad_despierta',
    code: 'DEMO B',
    title: 'La ciudad despierta',
    summary: 'Recorrido de cámara aérea y callejera por la ciudad modular de 5 sectores con luces encendidas, tráfico y peatones a las 3:00 AM.',
  },
  {
    id: 'demo_c_hospital',
    code: 'DEMO C',
    title: 'El hospital',
    summary: 'Una médica examina a un paciente con agotamiento severo (contacto IK de brazo), ojeras visibles y sala de espera saturada.',
  },
  {
    id: 'demo_d_algo_no_esta_bien',
    code: 'DEMO D',
    title: 'Algo no está bien',
    summary: 'Daniel camina por un pasillo oscuro en POV con percepción alterada y silueta ambigua; al cambiar a cámara externa el pasillo está vacío.',
  },
  {
    id: 'demo_e_misma_ciudad_estados',
    code: 'DEMO E',
    title: 'La misma ciudad, diferentes estados',
    summary: 'Transformación progresiva de una misma avenida urbana desde Normalidad hasta Disrupción Social y Ciudad Silenciosa.',
  },
];

export function createUrbanNarrativeDemoProject(demoId: UrbanNarrativeDemoId): UrbanNarrativeProject {
  const now = new Date().toISOString();

  if (demoId === 'demo_a_tres_madrugada') {
    const dlg1Text = '¿Otra vez despierto, Daniel? Son las tres de la madrugada.';
    const dlg2Text = 'No consigo dormir... y mira por la ventana, toda la calle sigue encendida.';
    return {
      format: NARRATIVE_PROJECT_FORMAT,
      schemaVersion: NARRATIVE_PROJECT_SCHEMA_VERSION,
      id: 'demo_a_tres_madrugada',
      title: 'DEMO A — Las tres de la madrugada',
      description: 'Daniel y Elena despiertan en su dormitorio a las 03:00 AM con diálogo sincronizado, mirada mutua y fatiga leve.',
      aspectRatio: '16:9',
      fps: 24,
      resolution: '1080p',
      performanceProfile: 'balanced',
      characters: [
        {
          id: 'daniel',
          label: 'Daniel',
          sourceKind: 'builtin',
          builtInId: 'daniel',
          wardrobe: 'pijama',
          visible: true,
          position: [-0.66, 0.22, -0.58],
          yaw: 0.28,
          action: 'sentarse_borde_cama',
          expression: 'preocupacion',
          gazeMode: 'mirar_otro_personaje',
          gazeTargetCharacterId: 'elena-adult-f',
          fatigue: createFatigueProfileFromPreset('cansancio_leve'),
        },
        {
          id: 'elena-adult-f',
          label: 'Elena',
          sourceKind: 'builtin',
          builtInId: 'elena-adult-f',
          wardrobe: 'pijama',
          visible: true,
          position: [0.22, 0.22, -0.78],
          yaw: -0.32,
          action: 'sentarse_borde_cama',
          expression: 'preocupacion',
          gazeMode: 'mirar_otro_personaje',
          gazeTargetCharacterId: 'daniel',
          fatigue: createFatigueProfileFromPreset('cansancio_leve'),
        },
      ],
      scenes: [
        {
          id: 'demo-a-s1',
          title: '03:00 AM — Daniel se incorpora y consulta el reloj',
          startSec: 0,
          durationSec: 4.5,
          stageMode: 'interior',
          interiorId: 'vivienda_daniel_elena',
          activeSectors: createAllCitySectorsEnabled(),
          cityState: 'actividad_nocturna',
          cityParams: { ...getCityEvolutionPreset('actividad_nocturna').params },
          trafficState: 'normal',
          timeOfDay: 'madrugada',
          weather: createDefaultWeatherState('madrugada'),
          homeControls: { ...createDefaultHomeControls(), interiorLightLevel: 0.42, tvOn: true },
          supermarketStockLevel: 1,
          cameraPreset: 'plano_medio',
          cameraPosStart: [1.95, 1.48, 2.38],
          cameraPosEnd: [1.55, 1.42, 2.02],
          cameraTargetStart: [-0.22, 0.96, -0.62],
          cameraTargetEnd: [-0.22, 0.98, -0.65],
          cameraFov: 38,
          alteredPerception: createDefaultAlteredPerception(),
          characterOverrides: [
            { characterId: 'daniel', action: 'mirar_reloj', expression: 'confusion' },
            { characterId: 'elena-adult-f', action: 'sentarse_borde_cama', expression: 'preocupacion' },
          ],
        },
        {
          id: 'demo-a-s2',
          title: 'Conversación en el dormitorio (Daniel y Elena)',
          startSec: 4.5,
          durationSec: 5.0,
          stageMode: 'interior',
          interiorId: 'vivienda_daniel_elena',
          activeSectors: createAllCitySectorsEnabled(),
          cityState: 'actividad_nocturna',
          cityParams: { ...getCityEvolutionPreset('actividad_nocturna').params },
          trafficState: 'normal',
          timeOfDay: 'madrugada',
          weather: createDefaultWeatherState('madrugada'),
          homeControls: { ...createDefaultHomeControls(), interiorLightLevel: 0.48, tvOn: true },
          supermarketStockLevel: 1,
          cameraPreset: 'sobre_hombro',
          cameraPosStart: [1.28, 1.38, 1.48],
          cameraPosEnd: [1.18, 1.38, 1.38],
          cameraTargetStart: [-0.45, 1.08, -0.62],
          cameraTargetEnd: [-0.48, 1.08, -0.62],
          cameraFov: 34,
          alteredPerception: createDefaultAlteredPerception(),
          characterOverrides: [
            { characterId: 'daniel', action: 'conversar_gestos', expression: 'preocupacion', fatiguePercent: 32 },
            { characterId: 'elena-adult-f', action: 'escuchar_atento', expression: 'preocupacion' },
          ],
        },
        {
          id: 'demo-a-s3',
          title: 'Contraplano — Elena responde mirando a Daniel',
          startSec: 9.5,
          durationSec: 4.5,
          stageMode: 'interior',
          interiorId: 'vivienda_daniel_elena',
          activeSectors: createAllCitySectorsEnabled(),
          cityState: 'actividad_nocturna',
          cityParams: { ...getCityEvolutionPreset('actividad_nocturna').params },
          trafficState: 'normal',
          timeOfDay: 'madrugada',
          weather: createDefaultWeatherState('madrugada'),
          homeControls: { ...createDefaultHomeControls(), interiorLightLevel: 0.52, tvOn: true },
          supermarketStockLevel: 1,
          cameraPreset: 'plano_contraplano',
          cameraPosStart: [-1.45, 1.38, 1.35],
          cameraPosEnd: [-1.32, 1.36, 1.25],
          cameraTargetStart: [0.18, 1.08, -0.75],
          cameraTargetEnd: [0.22, 1.08, -0.75],
          cameraFov: 33,
          alteredPerception: createDefaultAlteredPerception(),
          characterOverrides: [
            { characterId: 'daniel', action: 'frotarse_ojos', expression: 'agotamiento', fatiguePercent: 38 },
            { characterId: 'elena-adult-f', action: 'conversar_gestos', expression: 'preocupacion' },
          ],
        },
      ],
      clips: [
        { id: 'c-a1', trackId: 'escenario', label: 'Vivienda 03:00 AM', startSec: 0, durationSec: 14 },
        { id: 'c-a2', trackId: 'dialogos', label: 'Diálogo Elena -> Daniel', startSec: 4.7, durationSec: 4.2 },
        { id: 'c-a3', trackId: 'dialogos', label: 'Respuesta Daniel', startSec: 9.2, durationSec: 4.4 },
        { id: 'c-a4', trackId: 'fatiga', label: 'Fatiga leve 25% -> 38%', startSec: 0, durationSec: 14 },
      ],
      dialogues: [
        {
          id: 'dlg-a1',
          channel: 'dialogo_1',
          characterId: 'elena-adult-f',
          interlocutorId: 'daniel',
          startSec: 4.7,
          durationSec: 4.2,
          text: dlg1Text,
          emotion: 'preocupacion',
          lipSyncMode: 'visemas_fonemas',
          visemeCues: buildSpanishVisemeCuesFromText(dlg1Text, 0, 4.2),
          intensity: 1,
        },
        {
          id: 'dlg-a2',
          channel: 'dialogo_2',
          characterId: 'daniel',
          interlocutorId: 'elena-adult-f',
          startSec: 9.2,
          durationSec: 4.4,
          text: dlg2Text,
          emotion: 'agotamiento',
          lipSyncMode: 'visemas_fonemas',
          visemeCues: buildSpanishVisemeCuesFromText(dlg2Text, 0, 4.4),
          intensity: 1,
        },
      ],
      updatedAt: now,
    };
  }

  if (demoId === 'demo_b_ciudad_despierta') {
    return {
      format: NARRATIVE_PROJECT_FORMAT,
      schemaVersion: NARRATIVE_PROJECT_SCHEMA_VERSION,
      id: 'demo_b_ciudad_despierta',
      title: 'DEMO B — La ciudad despierta',
      description: 'Vista aérea y callejera de la ciudad modular de 5 sectores completamente iluminada y activa a las 03:00 AM.',
      aspectRatio: '16:9',
      fps: 24,
      resolution: '1080p',
      performanceProfile: 'balanced',
      characters: [
        {
          id: 'urb-c1',
          label: 'Ciudadano nocturno',
          sourceKind: 'urban_archetype',
          archetypeId: 'ciudadano_hombre',
          wardrobe: 'ropa_urbana',
          visible: true,
          position: [-6.6, 0, 8.2],
          yaw: 0.4,
          action: 'mirar_alrededor_inquieto',
          expression: 'confusion',
          gazeMode: 'mirar_horizonte',
          fatigue: createFatigueProfileFromPercent(30),
        },
      ],
      scenes: [
        {
          id: 'demo-b-s1',
          title: 'Plano aéreo sobre los 5 sectores iluminados (03:00 AM)',
          startSec: 0,
          durationSec: 6.0,
          stageMode: 'ciudad_exterior',
          interiorId: 'vivienda_daniel_elena',
          activeSectors: createAllCitySectorsEnabled(),
          cityState: 'actividad_nocturna',
          cityParams: { ...getCityEvolutionPreset('actividad_nocturna').params },
          trafficState: 'normal',
          timeOfDay: 'madrugada',
          weather: createDefaultWeatherState('madrugada'),
          homeControls: createDefaultHomeControls(),
          supermarketStockLevel: 1,
          cameraPreset: 'camara_aerea_ciudad',
          cameraPosStart: [-22, 16, 22],
          cameraPosEnd: [18, 13, 20],
          cameraTargetStart: [0, 2.5, -2],
          cameraTargetEnd: [2, 2.5, -4],
          cameraFov: 48,
          alteredPerception: createDefaultAlteredPerception(),
          characterOverrides: [],
        },
        {
          id: 'demo-b-s2',
          title: 'Travelling a nivel de calle — Tráfico y actividad nocturna',
          startSec: 6.0,
          durationSec: 6.0,
          stageMode: 'ciudad_exterior',
          interiorId: 'vivienda_daniel_elena',
          activeSectors: createAllCitySectorsEnabled(),
          cityState: 'actividad_nocturna',
          cityParams: { ...getCityEvolutionPreset('actividad_nocturna').params },
          trafficState: 'normal',
          timeOfDay: 'madrugada',
          weather: createDefaultWeatherState('madrugada'),
          homeControls: createDefaultHomeControls(),
          supermarketStockLevel: 1,
          cameraPreset: 'travelling_lateral',
          cameraPosStart: [-11.5, 2.6, 13.5],
          cameraPosEnd: [-3.5, 2.4, 11.5],
          cameraTargetStart: [1, 2.0, -3],
          cameraTargetEnd: [6, 2.0, -4],
          cameraFov: 44,
          alteredPerception: createDefaultAlteredPerception(),
          characterOverrides: [],
        },
      ],
      clips: [
        { id: 'c-b1', trackId: 'escenario', label: 'Ciudad 5 sectores (Actividad nocturna)', startSec: 0, durationSec: 12 },
        { id: 'c-b2', trackId: 'camaras', label: 'Aérea -> Travelling avenida', startSec: 0, durationSec: 12 },
      ],
      dialogues: [],
      updatedAt: now,
    };
  }

  if (demoId === 'demo_c_hospital') {
    return {
      format: NARRATIVE_PROJECT_FORMAT,
      schemaVersion: NARRATIVE_PROJECT_SCHEMA_VERSION,
      id: 'demo_c_hospital',
      title: 'DEMO C — El hospital',
      description: 'Médica examinando a una paciente con agotamiento severo (interacción con IK) y sala de espera saturada.',
      aspectRatio: '16:9',
      fps: 24,
      resolution: '1080p',
      performanceProfile: 'balanced',
      characters: [
        {
          id: 'doc-1',
          label: 'Dra. Morales',
          sourceKind: 'urban_archetype',
          archetypeId: 'medico',
          wardrobe: 'bata_medica',
          visible: true,
          position: [-0.4, 0, -0.35],
          yaw: Math.PI / 2,
          action: 'examinar_pupilas',
          expression: 'concentracion',
          gazeMode: 'mirar_otro_personaje',
          gazeTargetCharacterId: 'pac-1',
          fatigue: createFatigueProfileFromPercent(48),
        },
        {
          id: 'pac-1',
          label: 'Paciente agotada',
          sourceKind: 'urban_archetype',
          archetypeId: 'ciudadano_mujer',
          wardrobe: 'ropa_urbana',
          visible: true,
          position: [0.42, 0.36, -0.35],
          yaw: -Math.PI / 2,
          action: 'sentarse_desplomado',
          expression: 'agotamiento',
          gazeMode: 'mirada_perdida',
          fatigue: createFatigueProfileFromPreset('agotamiento_severo'),
        },
        {
          id: 'wait-1',
          label: 'Paciente en espera',
          sourceKind: 'urban_archetype',
          archetypeId: 'adulto_mayor',
          wardrobe: 'ropa_domestica',
          visible: true,
          position: [-2.85, 0.08, -2.75],
          yaw: 0.25,
          action: 'cabecear_sueno',
          expression: 'agotamiento',
          gazeMode: 'mirar_suelo',
          fatigue: createFatigueProfileFromPercent(82),
        },
      ],
      scenes: [
        {
          id: 'demo-c-s1',
          title: 'Examen clínico de pupilas y signos (contacto IK)',
          startSec: 0,
          durationSec: 6.0,
          stageMode: 'interior',
          interiorId: 'hospital',
          activeSectors: createAllCitySectorsEnabled(),
          cityState: 'agotamiento_colectivo',
          cityParams: { ...getCityEvolutionPreset('agotamiento_colectivo').params },
          trafficState: 'congestionado',
          timeOfDay: 'noche',
          weather: createDefaultWeatherState('noche'),
          homeControls: createDefaultHomeControls(),
          supermarketStockLevel: 0.6,
          cameraPreset: 'plano_medio',
          cameraPosStart: [0.15, 1.48, 2.35],
          cameraPosEnd: [-0.1, 1.45, 2.05],
          cameraTargetStart: [0.05, 1.15, -0.35],
          cameraTargetEnd: [0.05, 1.18, -0.35],
          cameraFov: 36,
          alteredPerception: createDefaultAlteredPerception(),
          interaction: {
            interactionId: 'medico_examinar_paciente',
            initiatorId: 'doc-1',
            receiverId: 'pac-1',
            anchorPosition: [0.0, 0.0, -0.35],
            anchorYaw: Math.PI / 2,
            distanceMeters: 0.82,
          },
          characterOverrides: [],
        },
        {
          id: 'demo-c-s2',
          title: 'Sala de espera saturada — Agotamiento generalizado',
          startSec: 6.0,
          durationSec: 6.0,
          stageMode: 'interior',
          interiorId: 'hospital',
          activeSectors: createAllCitySectorsEnabled(),
          cityState: 'agotamiento_colectivo',
          cityParams: { ...getCityEvolutionPreset('agotamiento_colectivo').params },
          trafficState: 'congestionado',
          timeOfDay: 'noche',
          weather: createDefaultWeatherState('noche'),
          homeControls: createDefaultHomeControls(),
          supermarketStockLevel: 0.5,
          cameraPreset: 'paneo_lento',
          cameraPosStart: [-1.2, 1.62, 1.9],
          cameraPosEnd: [-2.4, 1.52, 1.2],
          cameraTargetStart: [-2.2, 1.0, -2.5],
          cameraTargetEnd: [-2.9, 1.0, -2.7],
          cameraFov: 40,
          alteredPerception: createDefaultAlteredPerception(),
          interaction: null,
          characterOverrides: [],
        },
      ],
      clips: [
        { id: 'c-c1', trackId: 'interacciones', label: 'Médico examina paciente (IK)', startSec: 0, durationSec: 6 },
        { id: 'c-c2', trackId: 'fatiga', label: 'Agotamiento severo 78–82%', startSec: 0, durationSec: 12 },
      ],
      dialogues: [],
      updatedAt: now,
    };
  }

  if (demoId === 'demo_d_algo_no_esta_bien') {
    const povPerception: AlteredPerceptionState = {
      ...createDefaultAlteredPerception(),
      enabled: true,
      onlyOnSubjectivePov: true,
      blur: 0.42,
      doubleVision: 0.34,
      desaturation: 0.48,
      peripheralDarkening: 0.68,
      depthDistortion: 0.35,
      focusShift: 0.36,
      irregularCameraMotion: 0.42,
      attentionLoss: 0.25,
      ambiguousSilhouette: true,
      shiftingObjects: true,
      temporalDistortion: 0.28,
      perceptionCutSoftness: 0.2,
    };
    return {
      format: NARRATIVE_PROJECT_FORMAT,
      schemaVersion: NARRATIVE_PROJECT_SCHEMA_VERSION,
      id: 'demo_d_algo_no_esta_bien',
      title: 'DEMO D — Algo no está bien',
      description: 'Cámara subjetiva POV con percepción alterada y silueta ambigua vs cámara externa objetiva donde el pasillo está vacío.',
      aspectRatio: '16:9',
      fps: 24,
      resolution: '1080p',
      performanceProfile: 'balanced',
      characters: [
        {
          id: 'daniel',
          label: 'Daniel',
          sourceKind: 'builtin',
          builtInId: 'daniel',
          wardrobe: 'pijama',
          visible: false,
          position: [0.0, 0, 1.6],
          yaw: Math.PI,
          action: 'caminar_agotado',
          expression: 'desorientacion',
          gazeMode: 'mirar_horizonte',
          fatigue: createFatigueProfileFromPreset('agotamiento_severo'),
        },
      ],
      scenes: [
        {
          id: 'demo-d-pov',
          title: 'Cámara subjetiva (POV) — Daniel percibe una figura al fondo del pasillo',
          startSec: 0,
          durationSec: 5.5,
          stageMode: 'interior',
          interiorId: 'pasillo_oscuro',
          activeSectors: createAllCitySectorsEnabled(),
          cityState: 'disrupcion_social',
          cityParams: { ...getCityEvolutionPreset('disrupcion_social').params },
          trafficState: 'irregular',
          timeOfDay: 'madrugada',
          weather: createDefaultWeatherState('madrugada'),
          homeControls: createDefaultHomeControls(),
          supermarketStockLevel: 0.2,
          cameraPreset: 'camara_subjetiva_pov',
          cameraPosStart: [0.0, 1.56, 3.1],
          cameraPosEnd: [0.0, 1.54, 1.15],
          cameraTargetStart: [0.0, 1.32, -4.2],
          cameraTargetEnd: [0.0, 1.32, -4.2],
          cameraFov: 52,
          alteredPerception: povPerception,
          characterOverrides: [{ characterId: 'daniel', visible: false }],
        },
        {
          id: 'demo-d-obj',
          title: 'Cámara externa objetiva — El pasillo está completamente vacío',
          startSec: 5.5,
          durationSec: 5.5,
          stageMode: 'interior',
          interiorId: 'pasillo_oscuro',
          activeSectors: createAllCitySectorsEnabled(),
          cityState: 'disrupcion_social',
          cityParams: { ...getCityEvolutionPreset('disrupcion_social').params },
          trafficState: 'irregular',
          timeOfDay: 'madrugada',
          weather: createDefaultWeatherState('madrugada'),
          homeControls: createDefaultHomeControls(),
          supermarketStockLevel: 0.2,
          cameraPreset: 'plano_general',
          cameraPosStart: [0.85, 1.72, 3.6],
          cameraPosEnd: [0.75, 1.68, 3.25],
          cameraTargetStart: [0.0, 1.18, -3.5],
          cameraTargetEnd: [0.0, 1.18, -3.5],
          cameraFov: 44,
          alteredPerception: povPerception,
          characterOverrides: [
            { characterId: 'daniel', visible: true, position: [-0.28, 0, 1.35], yaw: Math.PI, action: 'detenerse_sobresalto', expression: 'miedo' },
          ],
        },
      ],
      clips: [
        { id: 'c-d1', trackId: 'percepcion_alterada', label: 'Percepción alterada (solo POV)', startSec: 0, durationSec: 5.5 },
        { id: 'c-d2', trackId: 'camaras', label: 'Corte a Cámara Externa Objetiva', startSec: 5.5, durationSec: 5.5 },
      ],
      dialogues: [],
      updatedAt: now,
    };
  }

  // DEMO E — La misma ciudad, diferentes estados (unobstructed avenue framing!)
  const makeStateScene = (
    idx: number,
    stateId: CityEvolutionStateId,
    timeOfDay: TimeOfDayId,
    trafficState: TrafficStateId,
    title: string
  ): NarrativeSceneBlock => ({
    id: `demo-e-s${idx + 1}`,
    title,
    startSec: idx * 3.5,
    durationSec: 3.5,
    stageMode: 'ciudad_exterior',
    interiorId: 'vivienda_daniel_elena',
    activeSectors: createAllCitySectorsEnabled(),
    cityState: stateId,
    cityParams: { ...getCityEvolutionPreset(stateId).params },
    trafficState,
    timeOfDay,
    weather: createDefaultWeatherState(timeOfDay),
    homeControls: createDefaultHomeControls(),
    supermarketStockLevel: Math.max(0.1, 1 - idx * 0.22),
    cameraPreset: 'camara_estatica_contemplativa',
    cameraPosStart: [-4.6, 3.35, 16.5],
    cameraPosEnd: [-4.1, 3.35, 15.8],
    cameraTargetStart: [2.2, 2.2, -6.5],
    cameraTargetEnd: [2.2, 2.2, -6.5],
    cameraFov: 44,
    alteredPerception: createDefaultAlteredPerception(),
    characterOverrides: [],
  });

  return {
    format: NARRATIVE_PROJECT_FORMAT,
    schemaVersion: NARRATIVE_PROJECT_SCHEMA_VERSION,
    id: 'demo_e_misma_ciudad_estados',
    title: 'DEMO E — La misma ciudad, diferentes estados',
    description: 'La misma avenida urbana transformada progresivamente a través de los 5 estados evolutivos.',
    aspectRatio: '16:9',
    fps: 24,
    resolution: '1080p',
    performanceProfile: 'balanced',
    characters: [],
    scenes: [
      makeStateScene(0, 'normalidad', 'manana', 'normal', 'Estado 01 — Normalidad'),
      makeStateScene(1, 'actividad_nocturna', 'madrugada', 'normal', 'Estado 02 — Actividad nocturna inusual'),
      makeStateScene(2, 'agotamiento_colectivo', 'atardecer', 'congestionado', 'Estado 03 — Agotamiento colectivo'),
      makeStateScene(3, 'disrupcion_social', 'noche', 'irregular', 'Estado 04 — Disrupción social'),
      makeStateScene(4, 'ciudad_silenciosa', 'madrugada', 'detenido', 'Estado 05 — Ciudad silenciosa'),
    ],
    clips: [
      { id: 'c-e1', trackId: 'escenario', label: 'Evolución progresiva 5 estados', startSec: 0, durationSec: 17.5 },
      { id: 'c-e2', trackId: 'iluminacion_clima', label: 'Transición lumínica progresiva', startSec: 0, durationSec: 17.5 },
    ],
    dialogues: [],
    updatedAt: now,
  };
}
