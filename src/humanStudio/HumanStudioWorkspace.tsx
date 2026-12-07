import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Columns2,
  Copy,
  Download,
  Eye,
  FolderOpen,
  Hand,
  Layers,
  MousePointerClick,
  Palette,
  Pause,
  Play,
  Plus,
  Redo2,
  Save,
  Scissors,
  Shirt,
  Shuffle,
  Sliders,
  Smile,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  User,
  Users,
  Volume2,
  Wind,
} from 'lucide-react';
import type { CharacterConfig } from '../../assets/characters/characterConfig';
import type { StudioExperienceMode } from '../app/navigation';
import HumanStudioViewport, {
  type HumanStudioViewportHandle,
  type HumanViewportInteractionMode,
} from './HumanStudioViewport';
import HumanTimelineEditorPanel from './HumanTimelineEditorPanel';
import HumanFaceFeatureEditor from './HumanFaceFeatureEditor';
import {
  applyBodyShapePreset,
  BODY_SHAPE_PRESETS,
  disableBodyComposition,
  enableBodyComposition,
  resolveBodyShape,
  resolveBodyShapeBase,
} from './humanBodyShape';
import { BODY_FAT_PERCENT_RANGE, BODY_WEIGHT_RANGE_KG } from './humanBodyComposition';
import type { HumanBodyShapeConfig, HumanFatDistributionId } from './humanTypes';
import {
  COMPLEX_ACTION_CATALOG,
  createStarterReusableClips,
  HUMAN_PHYSICAL_INTERACTIONS,
  type ComplexActionId,
} from './humanAnimationEngine';
import {
  EVERYDAY_CINEMATIC_CHAPTERS,
  EVERYDAY_CINEMATIC_DURATION_SEC,
} from './humanCinematicDemo';
import {
  GLB_ANIMATION_CAPABILITY_MATRIX,
  GLB_BAKE_PRESETS,
} from './humanGlbAnimationBaker';
import {
  applyOutfitPresetPreservingIdentity,
  buildEvolutionShowcaseActors,
  createAgeVariationProfile,
  createDanielProfile,
  createElenaProfile,
  createFamilyResemblanceProfile,
  createHumanProfileFromBaseMesh,
  createHumanProfileFromLegacyCharacterConfig,
  createPedroProfile,
  createReusableOutfitPresetFromEntry,
  generateRandomHumanProfile,
  HUMAN_BASE_MESHES,
  HUMAN_COMPLEXIONS,
  HUMAN_EVOLUTION_SHOWCASE_SCENES,
  HUMAN_EXPRESSIONS,
  HUMAN_FACIAL_HAIR_STYLES,
  HUMAN_GENERATOR_ARCHETYPES,
  HUMAN_HAIR_STYLES,
  HUMAN_HAND_POSES,
  HUMAN_INTERACTIONS_CATALOG,
  HUMAN_LOCOMOTION_MODES,
  HUMAN_OBJECT_GRASP_CATALOG,
  HUMAN_PERSONALITY_TRAITS,
  HUMAN_POSE_PRESETS,
  HUMAN_QUALITY_PROFILES,
  HUMAN_VISEMES,
  UNIVERSAL_OUTFIT_PRESETS,
  type HumanGeneratorArchetypeId,
  type RandomizeLocks,
  solveBodyCompositionCalibration,
  type BodyCompositionCalibration,
} from './humanPresets';
import { HUMAN_SOCKET_SPECS } from './humanIK';
import {
  buildAnimaHumanSidecarPackage,
  duplicateHumanProfile,
  loadHumanStudioCharacters,
  loadSavedOutfitPresets,
  loadSavedReusableClips,
  parseOutfitPresetJson,
  parsePedroCharacterJson,
  saveHumanStudioCharacters,
  saveOutfitPresets,
  saveReusableClips,
  serializeOutfitPresetJson,
  serializePedroCharacterJson,
} from './humanStorage';
import {
  humanProfileToLegacyCharacterConfig,
  type HumanAgeStageId,
  type HumanBaseMeshId,
  type HumanBodyRegionId,
  type HumanBottomStyleId,
  type HumanCharacterProfile,
  type HumanConversationTurn,
  type HumanCustomAnimationClip,
  type HumanDisplayRenderMode,
  type HumanEvolutionShowcaseSceneId,
  type HumanExpressionId,
  type HumanFootwearStyleId,
  type HumanFurnitureVariantId,
  type HumanGlbBakePresetId,
  type HumanInteractableObjectId,
  type HumanInteractionId,
  type HumanLightingPresetId,
  type HumanLodLevel,
  type HumanOutfitEntry,
  type HumanOutfitThemeId,
  type HumanPersonalityTraitId,
  type HumanPhysicalInteractionId,
  type HumanPreviewCameraId,
  type HumanQualityProfileId,
  type HumanReusableOutfitPreset,
  type HumanTopStyleId,
  type HumanTransitionCurveId,
  type HumanVisemeId,
} from './humanTypes';

export interface HumanStudioWorkspaceProps {
  isDesktop: boolean;
  experienceMode: StudioExperienceMode;
  onChangeExperienceMode?: (mode: StudioExperienceMode) => void;
  initialProfileId?: string | null;
  legacyCustomCharacters: readonly CharacterConfig[];
  onSyncLegacyCharacter: (config: CharacterConfig) => void;
  onDeleteLegacyCharacter?: (id: string) => void;
}

type StudioTabId =
  | 'identidad'
  | 'cuerpo'
  | 'rostro'
  | 'ojos_piel'
  | 'cabello'
  | 'manos'
  | 'vestuario'
  | 'expresiones'
  | 'voz'
  | 'personalidad'
  | 'locomocion'
  | 'poses'
  | 'animacion'
  | 'escena'
  | 'variantes'
  | 'exportar';

type SheetState = 'cerrado' | 'compacto' | 'medio' | 'expandido';

const PRO_TABS: readonly { id: StudioTabId; label: string }[] = [
  { id: 'identidad', label: 'Identidad' },
  { id: 'cuerpo', label: 'Cuerpo' },
  { id: 'rostro', label: 'Rostro' },
  { id: 'ojos_piel', label: 'Ojos/Piel' },
  { id: 'cabello', label: 'Cabello' },
  { id: 'manos', label: 'Manos' },
  { id: 'vestuario', label: 'Vestuario' },
  { id: 'expresiones', label: 'Expresiones' },
  { id: 'voz', label: 'Voz' },
  { id: 'personalidad', label: 'Carácter' },
  { id: 'locomocion', label: 'Locomoción' },
  { id: 'poses', label: 'Poses' },
  { id: 'animacion', label: 'Timeline' },
  { id: 'escena', label: 'Interacción' },
  { id: 'variantes', label: 'Variantes' },
  { id: 'exportar', label: 'Exportar' },
];

const SIMPLE_TABS: readonly { id: StudioTabId; label: string }[] = [
  { id: 'identidad', label: 'Base' },
  { id: 'cuerpo', label: 'Cuerpo' },
  { id: 'rostro', label: 'Rostro' },
  { id: 'cabello', label: 'Cabello' },
  { id: 'vestuario', label: 'Ropa' },
  { id: 'expresiones', label: 'Gestos' },
  { id: 'variantes', label: 'Generar' },
  { id: 'escena', label: 'Acciones' },
  { id: 'exportar', label: 'Exportar' },
];

const SKIN_SWATCHES = [
  '#f6d7be',
  '#ecc19c',
  '#e8b08a',
  '#dfa074',
  '#c98c63',
  '#a66c49',
  '#7c4d32',
  '#563423',
];

const HAIR_SWATCHES = [
  '#231a16',
  '#3b2820',
  '#4c3227',
  '#5c3d2e',
  '#7d5438',
  '#b58956',
  '#d7b579',
  '#9c3c28',
  '#bab6b0',
  '#4f46e5',
];

const CLOTH_SWATCHES = [
  '#7b3e8f',
  '#5e7e53',
  '#363d54',
  '#867557',
  '#f2ede9',
  '#2b3648',
  '#b45309',
  '#0f766e',
  '#991b1b',
  '#334155',
];

const TOP_STYLES: readonly { id: HumanTopStyleId; label: string }[] = [
  { id: 'camiseta', label: 'Camiseta (Daniel)' },
  { id: 'camisa_abierta_playera', label: 'Camisa abierta + playera (Elena)' },
  { id: 'uniforme_intechnology', label: 'Polo IntechNology (Pedro)' },
  { id: 'playera', label: 'Playera básica' },
  { id: 'camisa', label: 'Camisa cerrada' },
  { id: 'polo', label: 'Polo clásico' },
  { id: 'blusa', label: 'Blusa' },
  { id: 'vestido', label: 'Vestido (pieza completa)' },
  { id: 'sudadera', label: 'Sudadera' },
  { id: 'chamarra', label: 'Chamarra' },
  { id: 'abrigo', label: 'Abrigo / Bata' },
  { id: 'chaleco', label: 'Chaleco' },
  { id: 'ropa_interior', label: 'Capa base / interior' },
  { id: 'tirantes', label: 'Camiseta de tirantes (deportiva)' },
  { id: 'top_deportivo', label: 'Top deportivo (abdomen al aire)' },
];

const BOTTOM_STYLES: readonly { id: HumanBottomStyleId; label: string }[] = [
  { id: 'pantalon_recto', label: 'Pantalón recto (Daniel)' },
  { id: 'pantalon_cargo', label: 'Pantalón cargo (Elena)' },
  { id: 'jeans', label: 'Jeans' },
  { id: 'shorts', label: 'Shorts' },
  { id: 'falda', label: 'Falda' },
  { id: 'vestido', label: 'Falda de vestido' },
  { id: 'deportivo', label: 'Deportivo' },
  { id: 'trabajo', label: 'Trabajo' },
  { id: 'ropa_interior', label: 'Base interior' },
  { id: 'shorts_deportivo', label: 'Short de correr' },
  { id: 'leggings', label: 'Leggings / mallas' },
];

const FOOTWEAR_STYLES: readonly { id: HumanFootwearStyleId; label: string }[] = [
  { id: 'zapatos', label: 'Zapatos' },
  { id: 'botas', label: 'Botas' },
  { id: 'tenis', label: 'Tenis' },
  { id: 'sandalias', label: 'Sandalias' },
  { id: 'descalzo', label: 'Descalzo' },
];

const CAMERA_BUTTONS: readonly { id: HumanPreviewCameraId; label: string }[] = [
  { id: 'frontal', label: 'Frontal' },
  { id: 'tres_cuartos', label: '3/4' },
  { id: 'lateral', label: 'Perfil' },
  { id: 'posterior', label: 'Espalda' },
  { id: 'rostro', label: 'Rostro' },
  { id: 'manos', label: 'Manos' },
  { id: 'cabello', label: 'Cabello' },
  { id: 'cuerpo_completo', label: 'Completo' },
];

const LIGHTING_OPTIONS: readonly { id: HumanLightingPresetId; label: string }[] = [
  { id: 'estudio_neutro', label: 'Estudio neutro' },
  { id: 'luz_calida', label: 'Luz cálida' },
  { id: 'luz_natural', label: 'Luz natural' },
  { id: 'cinematografica', label: 'Cinematográfica' },
  { id: 'contraluz', label: 'Contraluz' },
  { id: 'luz_nocturna', label: 'Nocturna' },
];

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * HP2.3 #33 — Forma del cuerpo (fábrica de humanos): grasa y su distribución, torso↔piernas, busto, glúteos y física
 * de tejido blando. Todo vive en `profile.body.shape` (humanBodyShape) y lo consumen proporciones, anatomía y ropa.
 */
function BodyShapeControls({
  shape,
  effective,
  calibration,
  onPreset,
  onChange,
  onWeightMode,
}: {
  /** Forma BASE (lo que editan los deslizadores). */
  shape: HumanBodyShapeConfig;
  /** Forma efectiva (con el efecto del peso). */
  effective: HumanBodyShapeConfig;
  calibration: BodyCompositionCalibration | null;
  onPreset: (id: string) => void;
  onChange: (patch: Partial<HumanBodyShapeConfig>) => void;
  onWeightMode: (on: boolean) => void;
}) {
  const dists: { id: HumanFatDistributionId; label: string }[] = [
    { id: 'uniforme', label: 'Uniforme' },
    { id: 'manzana', label: 'Abdomen' },
    { id: 'pera', label: 'Cadera' },
  ];
  const chip = (active: boolean) =>
    `min-h-[30px] rounded-lg border px-1 text-[10px] font-semibold ${
      active ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300' : 'border-slate-300 dark:border-slate-700'
    }`;
  const comp = calibration?.comp ?? null;
  const delta = (a: number, b: number) => {
    const d = a - b;
    return Math.abs(d) < 0.005 ? '' : ` (${d > 0 ? '+' : ''}${d.toFixed(2)} por peso)`;
  };
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 p-2 dark:border-slate-700">
      <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Forma del cuerpo</div>
      <div className="grid grid-cols-3 gap-1">
        {BODY_SHAPE_PRESETS.map((p) => (
          <button key={p.id} type="button" onClick={() => onPreset(p.id)} className={chip(false)}>
            {p.label}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
        <input type="checkbox" checked={comp !== null} onChange={(e) => onWeightMode(e.target.checked)} />
        Peso y % de grasa reales (con la estatura)
      </label>
      {comp ? (
        <div className="space-y-2 rounded-lg bg-slate-50 p-2 dark:bg-slate-900/60">
          <SliderRow
            label="Peso"
            value={comp.weightKg}
            min={BODY_WEIGHT_RANGE_KG.min}
            max={BODY_WEIGHT_RANGE_KG.max}
            step={0.5}
            unit=" kg"
            onChange={(v) => onChange({ weightKg: v })}
          />
          <SliderRow
            label="% de grasa corporal"
            value={comp.bodyFatPercent}
            min={BODY_FAT_PERCENT_RANGE.min}
            max={BODY_FAT_PERCENT_RANGE.max}
            step={0.5}
            unit=" %"
            onChange={(v) => onChange({ bodyFatPercent: v })}
          />
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[10px] text-slate-600 dark:text-slate-400">
            <span>IMC {comp.bmi.toFixed(1)}</span>
            <span>Volumen {comp.volumeL.toFixed(0)} L</span>
            <span>Masa grasa {comp.fatMassKg.toFixed(1)} kg</span>
            <span>Masa magra {comp.leanMassKg.toFixed(1)} kg</span>
            <span>Músculo ×{comp.muscle.toFixed(2)} (FFMI {comp.ffmi.toFixed(1)})</span>
            <span>Grasa ×{comp.fatRatio.toFixed(2)} (FMI {comp.fmi.toFixed(1)})</span>
            <span className="col-span-2">
              Referencia a esta estatura: {comp.reference.weightKg.toFixed(0)} kg · {comp.reference.bodyFatPercent.toFixed(0)} % · contorno ×
              {calibration!.girthK.toFixed(2)}
            </span>
          </div>
          <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
            La masa magra da el músculo (anchura y tono) y la grasa se reparte según la distribución. La complexión no se
            usa en este modo (al activarlo, una complexión distinta de «Promedio» puede cambiar un poco: la cintura ya no
            se ensancha con el músculo). Modelo visual aproximado, no clínico.
          </p>
        </div>
      ) : (
        <SliderRow label="Grasa corporal" value={shape.bodyFat} min={0} max={1} onChange={(v) => onChange({ bodyFat: v })} />
      )}
      <div className="grid grid-cols-3 gap-1">
        {dists.map((d) => (
          <button key={d.id} type="button" onClick={() => onChange({ fatDistribution: d.id })} className={chip(shape.fatDistribution === d.id)}>
            {d.label}
          </button>
        ))}
      </div>
      <SliderRow label="Piernas largas ↔ torso largo" value={shape.torsoLegBalance} min={-1} max={1} onChange={(v) => onChange({ torsoLegBalance: v })} />
      <SliderRow label={`Busto${delta(effective.bust, shape.bust)}`} value={shape.bust} min={0} max={1} onChange={(v) => onChange({ bust: v })} />
      <SliderRow label="Firmeza del busto" value={shape.bustFirmness} min={0} max={1} onChange={(v) => onChange({ bustFirmness: v })} />
      <SliderRow label={`Glúteos${delta(effective.glutes, shape.glutes)}`} value={shape.glutes} min={0} max={1} onChange={(v) => onChange({ glutes: v })} />
      <SliderRow label={`Tono de glúteos${delta(effective.gluteTone, shape.gluteTone)}`} value={shape.gluteTone} min={0} max={1} onChange={(v) => onChange({ gluteTone: v })} />
      <label className="flex items-center gap-2 text-[11px] text-slate-700 dark:text-slate-300">
        <input type="checkbox" checked={shape.softPhysics} onChange={(e) => onChange({ softPhysics: e.target.checked })} />
        Física de tejido blando (rebote al moverse)
      </label>
      <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
        El cuerpo base siempre lleva ropa interior; la ropa se genera desde esta forma. Para revisarlo usa el conjunto
        «Base Anatómica (Interior)» en Vestuario.
      </p>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step = 0.01,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between text-[11px] font-medium text-slate-700 dark:text-slate-300">
        <span>{label}</span>
        <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
          {Number(value).toFixed(step >= 1 ? 0 : 2)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-orange-500 h-2 rounded-lg cursor-pointer"
      />
    </label>
  );
}

function SwatchRow({
  label,
  value,
  swatches,
  onChange,
}: {
  label: string;
  value: string;
  swatches: readonly string[];
  onChange: (hex: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-medium text-slate-700 dark:text-slate-300">
        <span>{label}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
          className="h-6 w-8 rounded border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {swatches.map((hex) => (
          <button
            key={hex}
            type="button"
            onClick={() => onChange(hex)}
            aria-label={`${label} ${hex}`}
            style={{ backgroundColor: hex }}
            className={`h-6 w-6 rounded-full border-2 transition-transform ${
              value.toLowerCase() === hex.toLowerCase()
                ? 'border-orange-500 scale-110'
                : 'border-slate-300 dark:border-slate-600'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export default function HumanStudioWorkspace({
  isDesktop,
  experienceMode,
  onChangeExperienceMode,
  initialProfileId,
  legacyCustomCharacters,
  onSyncLegacyCharacter,
  onDeleteLegacyCharacter,
}: HumanStudioWorkspaceProps) {
  const viewportRef = useRef<HumanStudioViewportHandle | null>(null);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);
  const outfitFileInputRef = useRef<HTMLInputElement | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);

  const initialQuery = useMemo(() => {
    if (typeof window === 'undefined') return {};
    const params = new URLSearchParams(window.location.search);
    const validCams: readonly HumanPreviewCameraId[] = [
      'frontal',
      'tres_cuartos',
      'lateral',
      'posterior',
      'rostro',
      'manos',
      'cabello',
      'cuerpo_completo',
    ];
    const validScenes: readonly HumanEvolutionShowcaseSceneId[] = [
      'oficial',
      'vestuarios',
      'peinados_expresiones',
      'animaciones_objetos',
    ];
    const rawCam = params.get('humanCam') as HumanPreviewCameraId | null;
    const rawScene = params.get('humanScene') as HumanEvolutionShowcaseSceneId | null;
    const rawDemo = params.get('humanDemo');
    const rawPreset = params.get('humanPreset');
    const rawExpr = params.get('humanExpr') as HumanExpressionId | null;
    const rawObj = params.get('humanObj') as HumanInteractableObjectId | null;
    const rawPhys = params.get('humanPhys') as HumanPhysicalInteractionId | null;
    const rawComplex = params.get('humanAction') as ComplexActionId | null;
    const rawComplexU = params.get('actionProgress');
    const rawTab = params.get('humanTab') as StudioTabId | null;
    const rawDemoTime = params.get('demoTime');
    const rawPhysTime = params.get('physTime');
    const rawPaused = params.get('paused');
    const parsedDemoTime = rawDemoTime !== null ? Number(rawDemoTime) : null;
    const parsedPhysTime = rawPhysTime !== null ? Number(rawPhysTime) : null;
    const parsedComplexU = rawComplexU !== null ? Number(rawComplexU) : null;
    return {
      preset: rawPreset === 'elena' || rawPreset === 'daniel' || rawPreset === 'pedro' ? rawPreset : null,
      cam: rawCam && validCams.includes(rawCam) ? rawCam : null,
      showcase:
        rawDemo === 'evolution'
          ? rawScene && validScenes.includes(rawScene)
            ? rawScene
            : ('oficial' as HumanEvolutionShowcaseSceneId)
          : null,
      everydayDemo: rawDemo === 'cotidiana',
      demoTime: parsedDemoTime !== null && Number.isFinite(parsedDemoTime) ? parsedDemoTime : 0,
      demoPaused: rawPaused === '1',
      phys: rawPhys && HUMAN_PHYSICAL_INTERACTIONS.some((p) => p.id === rawPhys) ? rawPhys : null,
      complexAction:
        rawComplex && COMPLEX_ACTION_CATALOG.some((a) => a.id === rawComplex) ? rawComplex : null,
      complexProgress:
        parsedComplexU !== null && Number.isFinite(parsedComplexU)
          ? Math.max(0, Math.min(1, parsedComplexU))
          : null,
      physTime: parsedPhysTime !== null && Number.isFinite(parsedPhysTime) ? parsedPhysTime : null,
      tab: rawTab && PRO_TABS.some((t) => t.id === rawTab) ? rawTab : null,
      expr: rawExpr && HUMAN_EXPRESSIONS.some((e) => e.id === rawExpr) ? rawExpr : null,
      obj: rawObj && HUMAN_OBJECT_GRASP_CATALOG.some((o) => o.id === rawObj) ? rawObj : null,
    };
  }, []);

  const [savedProfiles, setSavedProfiles] = useState<HumanCharacterProfile[]>(() => {
    const stored = loadHumanStudioCharacters();
    // Merge any legacy custom characters that haven't been saved to Human Studio storage yet
    const byId = new Map<string, HumanCharacterProfile>();
    for (const p of stored) byId.set(p.identity.id, p);
    for (const leg of legacyCustomCharacters) {
      if (!byId.has(leg.id)) {
        byId.set(leg.id, createHumanProfileFromLegacyCharacterConfig(leg));
      }
    }
    return Array.from(byId.values());
  });

  const [savedOutfitPresets, setSavedOutfitPresets] = useState<HumanReusableOutfitPreset[]>(() =>
    loadSavedOutfitPresets()
  );
  const [newOutfitName, setNewOutfitName] = useState('');

  // Evolution 2.0: Reusable Custom Clips Library (shared across Elena, Daniel, Pedro & custom characters)
  const [reusableClips, setReusableClips] = useState<HumanCustomAnimationClip[]>(() => {
    const stored = loadSavedReusableClips();
    return stored.length > 0 ? stored : createStarterReusableClips();
  });
  const [activeClipId, setActiveClipId] = useState<string | null>(() => {
    if (initialQuery.tab === 'animacion') {
      const stored = loadSavedReusableClips();
      const list = stored.length > 0 ? stored : createStarterReusableClips();
      return list[0]?.id ?? null;
    }
    return null;
  });
  const [clipPlaying, setClipPlaying] = useState(true);
  const [clipTimeSec, setClipTimeSec] = useState(0);
  const [clipScrubNonce, setClipScrubNonce] = useState(0);

  // Evolution 2.0: 12 Physical Interactions with IK & grounded props + 8 Complex Biomechanical Actions
  const [activePhysicalInteractionId, setActivePhysicalInteractionId] =
    useState<HumanPhysicalInteractionId | null>(initialQuery.phys ?? null);
  const [activeComplexActionId, setActiveComplexActionId] = useState<ComplexActionId | null>(
    initialQuery.complexAction ?? null
  );
  const [furnitureVariant, setFurnitureVariant] = useState<HumanFurnitureVariantId>('silla');
  const [stairDirection, setStairDirection] = useState<'up' | 'down'>('up');
  const [physicalPhaseLabel, setPhysicalPhaseLabel] = useState<string>('');

  // Evolution 2.0: Everyday Cinematic Demo 2.0 (18s 3-actor deterministic scene)
  const [everydayCinematicActive, setEverydayCinematicActive] = useState<boolean>(
    Boolean(initialQuery.everydayDemo)
  );
  const [everydayDemoPlaying, setEverydayDemoPlaying] = useState<boolean>(
    !initialQuery.demoPaused
  );
  const [everydayDemoTimeSec, setEverydayDemoTimeSec] = useState<number>(
    initialQuery.demoTime ?? 0
  );
  const [everydayScrubNonce, setEverydayScrubNonce] = useState<number>(0);
  const [everydayReadout, setEverydayReadout] = useState<{
    chapterId: string;
    chapterLabel: string;
    chapterSummary: string;
    elenaTag: string;
    danielTag: string;
    pedroTag: string;
  }>({
    chapterId: EVERYDAY_CINEMATIC_CHAPTERS[0]!.id,
    chapterLabel: EVERYDAY_CINEMATIC_CHAPTERS[0]!.label,
    chapterSummary: EVERYDAY_CINEMATIC_CHAPTERS[0]!.summary,
    elenaTag: 'Entrando al estudio',
    danielTag: 'Sentado en la silla',
    pedroTag: 'Preparando café',
  });

  // Evolution 2.0: Selected GLB Animation Bake Presets
  const [selectedGlbBakePresets, setSelectedGlbBakePresets] = useState<HumanGlbBakePresetId[]>([
    'reposo_vivo',
    'caminar_natural',
    'saludar',
    'sentarse',
  ]);
  const [glbExporting, setGlbExporting] = useState(false);

  const [profile, setProfile] = useState<HumanCharacterProfile>(() => {
    let base: HumanCharacterProfile;
    if (initialQuery.preset === 'daniel') base = createDanielProfile();
    else if (initialQuery.preset === 'pedro') base = createPedroProfile();
    else if (initialQuery.preset === 'elena') base = createElenaProfile();
    else if (initialProfileId === 'elena-adult-f') base = createElenaProfile();
    else if (initialProfileId === 'pedro') base = createPedroProfile();
    else if (initialProfileId === 'daniel') base = createDanielProfile();
    else if (initialProfileId) {
      const existing = loadHumanStudioCharacters().find((p) => p.identity.id === initialProfileId);
      if (existing) base = structuredClone(existing);
      else {
        const leg = legacyCustomCharacters.find((c) => c.id === initialProfileId);
        base = leg ? createHumanProfileFromLegacyCharacterConfig(leg) : createElenaProfile();
      }
    } else {
      base = createElenaProfile();
    }
    if (initialQuery.expr) {
      base.performance.expressions = { [initialQuery.expr]: 0.92 };
    }
    return base;
  });

  // HP2.3: composición corporal (peso + % de grasa) para las lecturas del panel Cuerpo.
  const bodyCalibration = useMemo(() => solveBodyCompositionCalibration(profile), [profile]);
  const [undoStack, setUndoStack] = useState<HumanCharacterProfile[]>([]);
  const [redoStack, setRedoStack] = useState<HumanCharacterProfile[]>([]);
  const [activeTab, setActiveTab] = useState<StudioTabId>(
    initialQuery.tab ?? (initialQuery.phys ? 'escena' : 'identidad')
  );
  const [desktopPanelOpen, setDesktopPanelOpen] = useState(true);
  const [mobileSheet, setMobileSheet] = useState<SheetState>(
    initialQuery.everydayDemo || initialQuery.phys ? 'cerrado' : 'compacto'
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Viewport controls
  const [cameraPreset, setCameraPreset] = useState<HumanPreviewCameraId>(
    initialQuery.cam ?? (initialQuery.showcase ? 'frontal' : 'tres_cuartos')
  );
  const [cameraNonce, setCameraNonce] = useState(0);
  const [lightingPreset, setLightingPreset] = useState<HumanLightingPresetId>('estudio_neutro');
  const [displayMode, setDisplayMode] = useState<HumanDisplayRenderMode>('materiales');
  const [qualityProfile, setQualityProfile] = useState<HumanQualityProfileId>(
    isDesktop ? 'balanced' : 'mobile_preview'
  );
  const [lodLevel, setLodLevel] = useState<HumanLodLevel>(0);
  const [outlineEnabled, setOutlineEnabled] = useState(false);
  // HBD 4.1 r2: maniquí de forma (sin ropa ni detalles íntimos; adultos) para revisar y esculpir siluetas
  const [mannequinPreview, setMannequinPreview] = useState(false);
  const [animPlaying, setAnimPlaying] = useState(true);
  const [windStrength, setWindStrength] = useState(0.25);
  const [compareClassic, setCompareClassic] = useState(false);
  const [evolutionShowcaseScene, setEvolutionShowcaseScene] =
    useState<HumanEvolutionShowcaseSceneId | null>(initialQuery.showcase ?? null);
  const [interactionMode, setInteractionMode] = useState<HumanViewportInteractionMode>('seleccionar');
  const [selectedRegion, setSelectedRegion] = useState<HumanBodyRegionId | null>(null);
  const [rigStats, setRigStats] = useState<{ triangles: number; heightMeters: number; lod: HumanLodLevel }>({
    triangles: 2200,
    heightMeters: 1.7,
    lod: 0,
  });

  // Scene interactions, objects & conversation director
  const [activeInteractionId, setActiveInteractionId] = useState<HumanInteractionId | null>(null);
  const [activeObjectId, setActiveObjectId] = useState<HumanInteractableObjectId | null>(
    initialQuery.obj ?? null
  );
  const [conversationTurns, setConversationTurns] = useState<HumanConversationTurn[]>([
    {
      id: 't1',
      speakerId: 'primary',
      text: '¡Hola! ¿Listo para grabar la nueva escena en el estudio?',
      durationSec: 2.6,
      emotion: 'alegria',
      gesture: 'saludar',
      lookAtId: 'partner',
    },
    {
      id: 't2',
      speakerId: 'partner',
      text: 'Claro, revisemos la iluminación y la cámara tres cuartos.',
      durationSec: 2.8,
      emotion: 'curiosidad',
      gesture: 'senalar',
      lookAtId: 'primary',
    },
    {
      id: 't3',
      speakerId: 'primary',
      text: 'Perfecto, las expresiones y el cabello dinámico se ven geniales.',
      durationSec: 2.6,
      emotion: 'determinacion',
      gesture: 'pulgar_arriba',
      lookAtId: 'partner',
    },
  ]);
  const [activeConvIndex, setActiveConvIndex] = useState<number | null>(null);
  const [convPlaying, setConvPlaying] = useState(false);

  // Randomizer, Archetype Generator & Family state
  const [randomSeed, setRandomSeed] = useState(2026);
  const [randomLocks, setRandomLocks] = useState<RandomizeLocks>({});
  const [generatorBaseMesh, setGeneratorBaseMesh] = useState<HumanBaseMeshId | 'auto'>('auto');
  const [selectedArchetype, setSelectedArchetype] = useState<HumanGeneratorArchetypeId | null>(null);
  const [familyBlendWeight, setFamilyBlendWeight] = useState(0.5);
  const [familyTargetBase, setFamilyTargetBase] = useState<HumanBaseMeshId>('adolescente_f');

  // Audio amplitude lip-sync (honestly labeled as amplitude approximation)
  const [audioFileLabel, setAudioFileLabel] = useState<string | null>(null);
  const [audioLipSyncActive, setAudioLipSyncActive] = useState(false);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioRafRef = useRef<number>(0);

  const tabs = experienceMode === 'pro' ? PRO_TABS : SIMPLE_TABS;

  const activeOutfit: HumanOutfitEntry = useMemo(
    () => profile.outfits.find((o) => o.id === profile.activeOutfitId) ?? profile.outfits[0],
    [profile.outfits, profile.activeOutfitId]
  );

  const commitProfile = useCallback((mutator: (draft: HumanCharacterProfile) => void) => {
    setProfile((prev) => {
      setUndoStack((s) => [...s.slice(-24), structuredClone(prev)]);
      setRedoStack([]);
      const next = structuredClone(prev);
      mutator(next);
      next.updatedAt = new Date().toISOString();
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setProfile((curr) => {
        setRedoStack((r) => [...r.slice(-24), structuredClone(curr)]);
        return previous;
      });
      return stack.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((stack) => {
      if (stack.length === 0) return stack;
      const next = stack[stack.length - 1];
      setProfile((curr) => {
        setUndoStack((u) => [...u.slice(-24), structuredClone(curr)]);
        return next;
      });
      return stack.slice(0, -1);
    });
  }, []);

  const handleLoadProtagonist = useCallback((who: 'daniel' | 'elena' | 'pedro') => {
    const next =
      who === 'daniel'
        ? createDanielProfile()
        : who === 'elena'
          ? createElenaProfile()
          : createPedroProfile();
    setEvolutionShowcaseScene(null);
    setEverydayCinematicActive(false);
    setProfile(next);
    setUndoStack([]);
    setRedoStack([]);
    setActiveInteractionId(null);
    setActiveConvIndex(null);
    setStatusMessage(`Protagonista «${next.identity.name}» cargado.`);
  }, []);

  const activeCustomClip = useMemo(
    () => reusableClips.find((c) => c.id === activeClipId) ?? null,
    [reusableClips, activeClipId]
  );

  const handleUpdateReusableClip = useCallback((updated: HumanCustomAnimationClip) => {
    setReusableClips((prev) => {
      const next = prev.map((c) => (c.id === updated.id ? updated : c));
      saveReusableClips(next);
      return next;
    });
  }, []);

  const handleAddReusableClip = useCallback((created: HumanCustomAnimationClip) => {
    setReusableClips((prev) => {
      const next = [created, ...prev.filter((c) => c.id !== created.id)];
      saveReusableClips(next);
      return next;
    });
  }, []);

  const handleDeleteReusableClip = useCallback(
    (clipId: string) => {
      setReusableClips((prev) => {
        const next = prev.filter((c) => c.id !== clipId);
        saveReusableClips(next);
        return next;
      });
      if (activeClipId === clipId) setActiveClipId(null);
    },
    [activeClipId]
  );

  const handleApplyUniversalOutfit = useCallback(
    (preset: HumanReusableOutfitPreset) => {
      setProfile((prev) => {
        setUndoStack((s) => [...s.slice(-24), structuredClone(prev)]);
        setRedoStack([]);
        return applyOutfitPresetPreservingIdentity(prev, preset);
      });
      setStatusMessage(`Conjunto «${preset.name}» aplicado conservando la identidad facial.`);
    },
    []
  );

  const handleSaveCurrentOutfitPreset = useCallback(() => {
    const label = newOutfitName.trim() || `${activeOutfit.name} (${profile.identity.shortName})`;
    const created = createReusableOutfitPresetFromEntry(activeOutfit, label);
    const next = [created, ...savedOutfitPresets];
    setSavedOutfitPresets(next);
    saveOutfitPresets(next);
    setNewOutfitName('');
    setStatusMessage(`Conjunto reutilizable «${created.name}» guardado para cualquier humano.`);
  }, [activeOutfit, newOutfitName, profile.identity.shortName, savedOutfitPresets]);

  const handleDeleteOutfitPreset = useCallback(
    (id: string) => {
      const next = savedOutfitPresets.filter((p) => p.id !== id);
      setSavedOutfitPresets(next);
      saveOutfitPresets(next);
      setStatusMessage('Conjunto eliminado de la biblioteca universal.');
    },
    [savedOutfitPresets]
  );

  const handleExportCurrentOutfitJson = useCallback(() => {
    const preset = createReusableOutfitPresetFromEntry(activeOutfit, activeOutfit.name);
    const json = serializeOutfitPresetJson(preset);
    const safe = (preset.name || 'conjunto').toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
    downloadBlob(new Blob([json], { type: 'application/json' }), `${safe}.pedroOutfit.json`);
    setStatusMessage('Conjunto modular .pedroOutfit.json descargado.');
  }, [activeOutfit]);

  const handleImportOutfitJsonFile = useCallback(
    async (file: File) => {
      const text = await file.text();
      const parsed = parseOutfitPresetJson(text);
      if (!parsed.ok) {
        setStatusMessage(`Error al importar conjunto: ${parsed.error}`);
        return;
      }
      const next = [parsed.preset, ...savedOutfitPresets.filter((p) => p.id !== parsed.preset.id)];
      setSavedOutfitPresets(next);
      saveOutfitPresets(next);
      handleApplyUniversalOutfit(parsed.preset);
    },
    [savedOutfitPresets, handleApplyUniversalOutfit]
  );

  const handleSaveToLibrary = useCallback(() => {
    const toSave = structuredClone(profile);
    if (toSave.isBuiltInProtagonist || !toSave.identity.id || toSave.builtInId) {
      // Save custom variant so built-in protagonists stay intact
      toSave.isBuiltInProtagonist = false;
      toSave.builtInId = undefined;
      toSave.identity.id = `human-${Date.now().toString(36)}`;
      if (['Daniel', 'Elena', 'Pedro'].includes(toSave.identity.name.trim())) {
        toSave.identity.name = `${toSave.identity.name} (Personalizado)`;
      }
      toSave.identity.shortName = toSave.identity.name.slice(0, 14);
    }
    toSave.updatedAt = new Date().toISOString();

    const idx = savedProfiles.findIndex((p) => p.identity.id === toSave.identity.id);
    const nextList =
      idx >= 0
        ? savedProfiles.map((p, i) => (i === idx ? toSave : p))
        : [toSave, ...savedProfiles];
    setSavedProfiles(nextList);
    saveHumanStudioCharacters(nextList);
    setProfile(toSave);

    // Sync into Unified Studio's custom character registry (Elenco, Casa, Urbano, Video Studio, Recursos)
    onSyncLegacyCharacter(humanProfileToLegacyCharacterConfig(toSave));
    setStatusMessage(`«${toSave.identity.name}» guardado en tu biblioteca y disponible en todo el estudio.`);
  }, [profile, savedProfiles, onSyncLegacyCharacter]);

  const handleDeleteSaved = useCallback(
    (id: string) => {
      const nextList = savedProfiles.filter((p) => p.identity.id !== id);
      setSavedProfiles(nextList);
      saveHumanStudioCharacters(nextList);
      onDeleteLegacyCharacter?.(id);
      setStatusMessage('Personaje eliminado de la biblioteca.');
    },
    [savedProfiles, onDeleteLegacyCharacter]
  );

  // Direct click-to-select body region mapping
  const handleSelectRegion = useCallback((region: HumanBodyRegionId) => {
    setSelectedRegion(region);
    if (!isDesktop && mobileSheet === 'cerrado') {
      setMobileSheet('medio');
    }
    const map: Record<HumanBodyRegionId, { tab: StudioTabId; cam?: HumanPreviewCameraId; msg: string }> = {
      hair: { tab: 'cabello', cam: 'cabello', msg: 'Región seleccionada: Cabello' },
      eyes: { tab: 'ojos_piel', cam: 'rostro', msg: 'Región seleccionada: Ojos y cejas' },
      nose: { tab: 'rostro', cam: 'rostro', msg: 'Región seleccionada: Nariz' },
      mouth: { tab: 'expresiones', cam: 'rostro', msg: 'Región seleccionada: Boca y expresiones' },
      ears: { tab: 'rostro', cam: 'rostro', msg: 'Región seleccionada: Orejas' },
      face: { tab: 'rostro', cam: 'rostro', msg: 'Región seleccionada: Rostro' },
      hands: { tab: 'manos', cam: 'manos', msg: 'Región seleccionada: Manos articuladas' },
      torso: { tab: 'vestuario', msg: 'Región seleccionada: Prenda superior y torso' },
      legs: { tab: 'vestuario', msg: 'Región seleccionada: Pantalón y piernas' },
      footwear: { tab: 'vestuario', msg: 'Región seleccionada: Calzado' },
      accessories: { tab: 'vestuario', msg: 'Región seleccionada: Accesorios' },
    };
    const info = map[region];
    if (info) {
      setActiveTab(info.tab);
      setStatusMessage(info.msg);
    }
  }, [isDesktop, mobileSheet]);

  // Conversation Director autoplay timer
  useEffect(() => {
    if (!convPlaying || activeConvIndex === null) return;
    const turn = conversationTurns[activeConvIndex];
    if (!turn) {
      setConvPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const nextIdx = activeConvIndex + 1;
      if (nextIdx >= conversationTurns.length) {
        setConvPlaying(false);
        setActiveConvIndex(0);
      } else {
        setActiveConvIndex(nextIdx);
      }
    }, Math.max(1200, turn.durationSec * 1000));
    return () => clearTimeout(timer);
  }, [convPlaying, activeConvIndex, conversationTurns]);

  // Cleanup audio analyzer on unmount
  useEffect(() => {
    return () => {
      cancelAnimationFrame(audioRafRef.current);
      audioElRef.current?.pause();
      void audioCtxRef.current?.close();
    };
  }, []);

  const handleUploadAudioForAmplitudeSync = useCallback(
    (file: File) => {
      cancelAnimationFrame(audioRafRef.current);
      audioElRef.current?.pause();
      const url = URL.createObjectURL(file);
      const audio = new Audio(url);
      audioElRef.current = audio;
      setAudioFileLabel(file.name);

      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = audioCtxRef.current ?? new Ctx();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      analyser.connect(ctx.destination);
      const bins = new Uint8Array(analyser.frequencyBinCount);

      void ctx.resume();
      void audio.play();
      setAudioLipSyncActive(true);

      const sampleLoop = () => {
        if (audio.paused || audio.ended) {
          setAudioLipSyncActive(false);
          setProfile((prev) => {
            const copy = structuredClone(prev);
            copy.performance.viseme = 'silencio';
            copy.performance.visemeStrength = 0;
            return copy;
          });
          return;
        }
        analyser.getByteTimeDomainData(bins);
        let sum = 0;
        for (let i = 0; i < bins.length; i++) {
          const norm = (bins[i] - 128) / 128;
          sum += norm * norm;
        }
        const rms = Math.min(1, Math.sqrt(sum / bins.length) * 4.5);
        const viseme: HumanVisemeId =
          rms < 0.08 ? 'silencio' : rms < 0.28 ? 'E' : rms < 0.56 ? 'O' : 'A';
        setProfile((prev) => {
          if (
            prev.performance.viseme === viseme &&
            Math.abs(prev.performance.visemeStrength - rms) < 0.08
          ) {
            return prev;
          }
          const copy = structuredClone(prev);
          copy.performance.viseme = viseme;
          copy.performance.visemeStrength = Number(rms.toFixed(2));
          copy.performance.lipSyncSource = 'audio_amplitude_approx';
          return copy;
        });
        audioRafRef.current = requestAnimationFrame(sampleLoop);
      };
      audioRafRef.current = requestAnimationFrame(sampleLoop);
      setStatusMessage(`Audio «${file.name}» en reproducción (sincronización aproximada por amplitud).`);
    },
    []
  );

  const handleImportJsonFile = useCallback(
    async (file: File) => {
      const text = await file.text();
      const parsed = parsePedroCharacterJson(text);
      if (!parsed.ok) {
        setStatusMessage(`Error al importar: ${parsed.error}`);
        return;
      }
      setProfile(parsed.profile);
      setStatusMessage(
        parsed.migratedFromLegacy
          ? `Personaje legacy v1 «${parsed.profile.identity.name}» migrado a Human Studio v2.`
          : `Personaje «${parsed.profile.identity.name}» importado correctamente.`
      );
    },
    []
  );

  const handleExportJson = useCallback(() => {
    const json = serializePedroCharacterJson(profile);
    const safe = (profile.identity.shortName || 'personaje').toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
    downloadBlob(new Blob([json], { type: 'application/json' }), `${safe}.pedroCharacter.json`);
    setStatusMessage('Archivo .pedroCharacter.json descargado.');
  }, [profile]);

  const handleExportAnimaSidecar = useCallback(() => {
    const pkg = buildAnimaHumanSidecarPackage(profile);
    const safe = (profile.identity.shortName || 'personaje').toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
    downloadBlob(
      new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' }),
      `${safe}.anima3d-package.json`
    );
    setStatusMessage('Paquete ANIMA 3D Studio (sidecar v2) descargado.');
  }, [profile]);

  const handleExportGlb = useCallback(async () => {
    try {
      setGlbExporting(true);
      const res = await viewportRef.current?.exportGlb({
        presetIds: selectedGlbBakePresets,
        activeCustomClip,
        fps: 24,
      });
      if (!res) return;
      const safe = (profile.identity.shortName || 'personaje').toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
      downloadBlob(res.blob, `${safe}.glb`);
      setStatusMessage(
        res.clipNames.length > 0
          ? `Modelo .glb exportado con ${res.clipNames.length} animaciones horneadas (${res.clipNames.join(', ')}).`
          : 'Modelo 3D .glb exportado correctamente.'
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'No se pudo exportar el GLB.');
    } finally {
      setGlbExporting(false);
    }
  }, [profile.identity.shortName, selectedGlbBakePresets, activeCustomClip]);

  const handleCapturePng = useCallback(() => {
    const dataUrl = viewportRef.current?.capturePng();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${(profile.identity.shortName || 'personaje').toLowerCase()}-render.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setStatusMessage('Captura PNG del estudio guardada.');
  }, [profile.identity.shortName]);

  const activeConvTurn = activeConvIndex !== null ? conversationTurns[activeConvIndex] ?? null : null;

  // Height classes for Mobile 4-state bottom sheet
  const mobileSheetHeightClass =
    mobileSheet === 'cerrado'
      ? 'h-[48px]'
      : mobileSheet === 'compacto'
        ? 'h-[22vh]'
        : mobileSheet === 'medio'
          ? 'h-[42vh]'
          : 'h-[70vh]';

  const renderTabContent = () => {
    switch (activeTab) {
      case 'identidad':
        return (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Protagonistas rediseñados
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['daniel', 'elena', 'pedro'] as const).map((who) => {
                  const active =
                    (who === 'daniel' && profile.builtInId === 'daniel') ||
                    (who === 'elena' && profile.builtInId === 'elena-adult-f') ||
                    (who === 'pedro' && profile.builtInId === 'pedro');
                  return (
                    <button
                      key={who}
                      type="button"
                      data-testid={`human-protagonist-${who}`}
                      onClick={() => handleLoadProtagonist(who)}
                      className={`min-h-[40px] rounded-xl border text-xs font-bold capitalize transition-colors ${
                        active
                          ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                          : 'border-slate-300 dark:border-slate-700 hover:border-orange-500/60'
                      }`}
                    >
                      {who}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Nombre del personaje</span>
                <input
                  type="text"
                  value={profile.identity.name}
                  onChange={(e) =>
                    commitProfile((d) => {
                      d.identity.name = e.target.value;
                      d.identity.shortName = e.target.value.slice(0, 14) || 'Humano';
                    })
                  }
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Profesión / Rol</span>
                  <input
                    type="text"
                    value={profile.identity.profession}
                    onChange={(e) => commitProfile((d) => { d.identity.profession = e.target.value; })}
                    className="w-full min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Edad narrativa</span>
                  <input
                    type="number"
                    min={4}
                    max={95}
                    value={profile.identity.narrativeAge}
                    onChange={(e) =>
                      commitProfile((d) => {
                        d.identity.narrativeAge = Math.max(4, Math.min(95, Number(e.target.value) || 24));
                      })
                    }
                    className="w-full min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                10 Bases humanas
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {HUMAN_BASE_MESHES.map((base) => (
                  <button
                    key={base.id}
                    type="button"
                    onClick={() => {
                      const fresh = createHumanProfileFromBaseMesh(base.id);
                      setProfile(fresh);
                      setStatusMessage(`Base «${base.label}» aplicada.`);
                    }}
                    className={`min-h-[36px] rounded-lg border px-2 text-left text-[11px] font-semibold transition-colors ${
                      profile.body.baseMesh === base.id
                        ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                        : 'border-slate-300 dark:border-slate-700 hover:border-slate-400'
                    }`}
                  >
                    {base.label} ({base.defaultHeight} m)
                  </button>
                ))}
              </div>
            </div>

            {savedProfiles.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Mis personajes guardados ({savedProfiles.length})
                </div>
                <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                  {savedProfiles.map((item) => (
                    <div
                      key={item.identity.id}
                      className="flex items-center justify-between gap-1 rounded-lg border border-slate-200 dark:border-slate-800 px-2 py-1.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setProfile(structuredClone(item));
                          setStatusMessage(`Cargado «${item.identity.name}».`);
                        }}
                        className="flex-1 text-left truncate font-semibold hover:text-orange-500"
                      >
                        {item.identity.name} · {item.body.heightMeters.toFixed(2)}m
                      </button>
                      <button
                        type="button"
                        aria-label="Duplicar"
                        onClick={() => {
                          const dup = duplicateHumanProfile(item);
                          const next = [dup, ...savedProfiles];
                          setSavedProfiles(next);
                          saveHumanStudioCharacters(next);
                          onSyncLegacyCharacter(humanProfileToLegacyCharacterConfig(dup));
                          setProfile(dup);
                        }}
                        className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Eliminar"
                        onClick={() => handleDeleteSaved(item.identity.id)}
                        className="p-1.5 rounded text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );

      case 'cuerpo':
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-1.5">
              {HUMAN_COMPLEXIONS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => commitProfile((d) => { d.body.complexion = c.id; })}
                  className={`min-h-[34px] rounded-lg border text-[11px] font-semibold ${
                    profile.body.complexion === c.id
                      ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <SliderRow
              label="Estatura real"
              value={profile.body.heightMeters}
              min={0.95}
              max={2.08}
              step={0.01}
              unit=" m"
              onChange={(v) =>
                commitProfile((d) => {
                  d.body.heightMeters = v;
                  d.identity.heightMeters = v;
                })
              }
            />
            <SliderRow label="Escala cabeza" value={profile.body.headScale} min={0.82} max={1.25} onChange={(v) => commitProfile((d) => { d.body.headScale = v; })} />
            <SliderRow label="Ancho hombros" value={profile.body.shoulderWidth} min={0.78} max={1.32} onChange={(v) => commitProfile((d) => { d.body.shoulderWidth = v; })} />
            <SliderRow label="Ancho cintura" value={profile.body.waistWidth} min={0.74} max={1.32} onChange={(v) => commitProfile((d) => { d.body.waistWidth = v; })} />
            <SliderRow label="Ancho caderas" value={profile.body.hipWidth} min={0.78} max={1.32} onChange={(v) => commitProfile((d) => { d.body.hipWidth = v; })} />
            <BodyShapeControls
              shape={resolveBodyShapeBase(profile)}
              effective={resolveBodyShape(profile)}
              calibration={bodyCalibration}
              onPreset={(id) => commitProfile((d) => { d.body.shape = applyBodyShapePreset(d, id); })}
              onChange={(patch) => commitProfile((d) => { d.body.shape = { ...resolveBodyShapeBase(d), ...patch }; })}
              onWeightMode={(on) => commitProfile((d) => { d.body.shape = on ? enableBodyComposition(d) : disableBodyComposition(d); })}
            />
            {experienceMode === 'pro' && (
              <>
                <SliderRow label="Ancho pecho" value={profile.body.chestWidth} min={0.78} max={1.32} onChange={(v) => commitProfile((d) => { d.body.chestWidth = v; })} />
                <SliderRow label="Largo torso" value={profile.body.torsoLength} min={0.84} max={1.18} onChange={(v) => commitProfile((d) => { d.body.torsoLength = v; })} />
                <SliderRow label="Largo cuello" value={profile.body.neckLength} min={0.78} max={1.26} onChange={(v) => commitProfile((d) => { d.body.neckLength = v; })} />
                <SliderRow label="Grosor cuello" value={profile.body.neckWidth} min={0.8} max={1.25} onChange={(v) => commitProfile((d) => { d.body.neckWidth = v; })} />
                <SliderRow label="Largo brazos" value={profile.body.armLength} min={0.82} max={1.22} onChange={(v) => commitProfile((d) => { d.body.armLength = v; })} />
                <SliderRow label="Grosor brazos" value={profile.body.armThickness} min={0.76} max={1.32} onChange={(v) => commitProfile((d) => { d.body.armThickness = v; })} />
                <SliderRow label="Tamaño manos" value={profile.body.handSize} min={0.8} max={1.25} onChange={(v) => commitProfile((d) => { d.body.handSize = v; })} />
                <SliderRow label="Largo piernas" value={profile.body.legLength} min={0.82} max={1.22} onChange={(v) => commitProfile((d) => { d.body.legLength = v; })} />
                <SliderRow label="Grosor muslos" value={profile.body.thighThickness} min={0.78} max={1.32} onChange={(v) => commitProfile((d) => { d.body.thighThickness = v; })} />
                <SliderRow label="Grosor pantorrillas" value={profile.body.calfThickness} min={0.78} max={1.32} onChange={(v) => commitProfile((d) => { d.body.calfThickness = v; })} />
                <SliderRow label="Tamaño pies" value={profile.body.footSize} min={0.82} max={1.25} onChange={(v) => commitProfile((d) => { d.body.footSize = v; })} />
                <SliderRow label="Postura base (encorvada ↔ erguida)" value={profile.body.basePosture} min={-1} max={1} onChange={(v) => commitProfile((d) => { d.body.basePosture = v; })} />
              </>
            )}
          </div>
        );

      case 'rostro':
        return (
          <div className="space-y-3">
            {/* HP2.2: editor por rasgos (tipos de nariz, ojos, cejas, boca, mandíbula, orejas… + sliders finos) */}
            <HumanFaceFeatureEditor profile={profile} experienceMode={experienceMode} commitProfile={commitProfile} />
            {experienceMode === 'simple' && (
              <SwatchRow label="Tono de piel" value={profile.skin.skinColor} swatches={SKIN_SWATCHES} onChange={(hex) => commitProfile((d) => { d.skin.skinColor = hex; })} />
            )}
          </div>
        );

      case 'ojos_piel':
        return (
          <div className="space-y-3">
            <SwatchRow label="Color de piel" value={profile.skin.skinColor} swatches={SKIN_SWATCHES} onChange={(hex) => commitProfile((d) => { d.skin.skinColor = hex; })} />
            <div className="grid grid-cols-2 gap-2">
              <SliderRow label="Pecas" value={profile.skin.freckles} min={0} max={1} onChange={(v) => commitProfile((d) => { d.skin.freckles = v; })} />
              <SliderRow label="Rubor" value={profile.skin.blush} min={0} max={1} onChange={(v) => commitProfile((d) => { d.skin.blush = v; })} />
              <SliderRow label="Arrugas" value={profile.skin.wrinkles} min={0} max={1} onChange={(v) => commitProfile((d) => { d.skin.wrinkles = v; })} />
              <SliderRow label="Ojeras" value={profile.skin.darkCircles} min={0} max={1} onChange={(v) => commitProfile((d) => { d.skin.darkCircles = v; })} />
              <SliderRow label="Lunares" value={profile.skin.moles} min={0} max={1} onChange={(v) => commitProfile((d) => { d.skin.moles = v; })} />
              <SliderRow label="Suciedad / escena" value={profile.skin.dirt} min={0} max={1} onChange={(v) => commitProfile((d) => { d.skin.dirt = v; })} />
            </div>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <SwatchRow
                label="Color del iris"
                value={profile.eyes.irisColor}
                swatches={['#3d2518', '#5c3a21', '#2f5d50', '#2d5a8c', '#6b7280', '#7c4a1d']}
                onChange={(hex) => commitProfile((d) => { d.eyes.irisColor = hex; })}
              />
              <SliderRow label="Tamaño de ojos" value={profile.eyes.eyeSize} min={0.78} max={1.35} onChange={(v) => commitProfile((d) => { d.eyes.eyeSize = v; })} />
              <SliderRow label="Separación ocular" value={profile.eyes.eyeSpacing} min={0.82} max={1.22} onChange={(v) => commitProfile((d) => { d.eyes.eyeSpacing = v; })} />
              <SliderRow label="Pestañas superiores" value={profile.eyes.upperLashLength} min={0} max={1.2} onChange={(v) => commitProfile((d) => { d.eyes.upperLashLength = v; })} />
              <SliderRow label="Grosor de cejas" value={profile.eyes.browThickness} min={0.65} max={1.45} onChange={(v) => commitProfile((d) => { d.eyes.browThickness = v; })} />
              <div className="grid grid-cols-4 gap-1.5">
                {(['recta', 'arqueada', 'gruesa', 'suave'] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => commitProfile((d) => { d.eyes.browShape = b; })}
                    className={`min-h-[32px] rounded-lg border text-[11px] font-semibold capitalize ${
                      profile.eyes.browShape === b
                        ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
          </div>
        );

      case 'cabello':
        return (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Peinado 3D ({HUMAN_HAIR_STYLES.length} estilos)
              </span>
              <select
                value={profile.hair.style}
                onChange={(e) =>
                  commitProfile((d) => {
                    d.hair.style = e.target.value as HumanCharacterProfile['hair']['style'];
                  })
                }
                className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs font-medium"
              >
                {HUMAN_HAIR_STYLES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label} ({st.group})
                  </option>
                ))}
              </select>
            </label>

            <SwatchRow
              label="Color de cabello"
              value={profile.hair.color}
              swatches={HAIR_SWATCHES}
              onChange={(hex) =>
                commitProfile((d) => {
                  d.hair.color = hex;
                  d.eyes.browColor = hex;
                  d.facialHair.color = hex;
                })
              }
            />
            <SwatchRow
              label="Color liga / accesorio coleta"
              value={profile.hair.tieColor}
              swatches={['#8d53ad', '#e11d48', '#0284c7', '#15803d', '#d97706', '#1e293b']}
              onChange={(hex) => commitProfile((d) => { d.hair.tieColor = hex; })}
            />
            <SliderRow label="Volumen superior" value={profile.hair.topVolume} min={0.65} max={1.38} onChange={(v) => commitProfile((d) => { d.hair.topVolume = v; })} />
            <SliderRow label="Largo / caída" value={profile.hair.length} min={0.65} max={1.38} onChange={(v) => commitProfile((d) => { d.hair.length = v; })} />

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Ajuste modular (posición y escala)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    commitProfile((d) => {
                      d.hair.positionOffsetY = 0;
                      d.hair.positionOffsetZ = 0;
                      d.hair.scale = 1;
                    })
                  }
                  className="text-[10px] font-semibold text-orange-500 hover:underline"
                >
                  Centrar
                </button>
              </div>
              <SliderRow
                label="Posición vertical (Y)"
                value={profile.hair.positionOffsetY ?? 0}
                min={-0.05}
                max={0.06}
                step={0.005}
                unit=" m"
                onChange={(v) => commitProfile((d) => { d.hair.positionOffsetY = v; })}
              />
              <SliderRow
                label="Posición frontal / trasera (Z)"
                value={profile.hair.positionOffsetZ ?? 0}
                min={-0.05}
                max={0.05}
                step={0.005}
                unit=" m"
                onChange={(v) => commitProfile((d) => { d.hair.positionOffsetZ = v; })}
              />
              <SliderRow
                label="Escala universal del peinado"
                value={profile.hair.scale ?? 1}
                min={0.85}
                max={1.18}
                step={0.01}
                onChange={(v) => commitProfile((d) => { d.hair.scale = v; })}
              />
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Movimiento secundario del cabello
                </span>
                <button
                  type="button"
                  onClick={() =>
                    commitProfile((d) => {
                      d.hair.secondaryMotion.enabled = !d.hair.secondaryMotion.enabled;
                    })
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                    profile.hair.secondaryMotion.enabled
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                >
                  {profile.hair.secondaryMotion.enabled ? 'Activo' : 'Fijo'}
                </button>
              </div>
              <SliderRow label="Viento en estudio" value={windStrength} min={0} max={1.5} onChange={setWindStrength} />
              {experienceMode === 'pro' && (
                <>
                  <SliderRow label="Rigidez" value={profile.hair.secondaryMotion.stiffness} min={0.2} max={1} onChange={(v) => commitProfile((d) => { d.hair.secondaryMotion.stiffness = v; })} />
                  <SliderRow label="Influencia del movimiento" value={profile.hair.secondaryMotion.motionInfluence} min={0} max={1.5} onChange={(v) => commitProfile((d) => { d.hair.secondaryMotion.motionInfluence = v; })} />
                </>
              )}
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Vello facial / barba
                </span>
                <select
                  value={profile.facialHair.style}
                  onChange={(e) =>
                    commitProfile((d) => {
                      d.facialHair.style = e.target.value as HumanCharacterProfile['facialHair']['style'];
                    })
                  }
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs"
                >
                  {HUMAN_FACIAL_HAIR_STYLES.map((fh) => (
                    <option key={fh.id} value={fh.id}>
                      {fh.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        );

      case 'manos':
        return (
          <div className="space-y-3">
            <div className="text-[11px] text-slate-600 dark:text-slate-400">
              Manos 3D articuladas con 5 dedos individuales y punto de agarre IK para objetos.
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">Pose mano derecha</span>
              <select
                value={profile.hands.rightPose}
                onChange={(e) =>
                  commitProfile((d) => {
                    d.hands.rightPose = e.target.value as HumanCharacterProfile['hands']['rightPose'];
                    d.hands.rightOverride = undefined;
                  })
                }
                className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs"
              >
                {HUMAN_HAND_POSES.map((hp) => (
                  <option key={hp.id} value={hp.id}>
                    {hp.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">Pose mano izquierda</span>
              <select
                value={profile.hands.leftPose}
                onChange={(e) =>
                  commitProfile((d) => {
                    d.hands.leftPose = e.target.value as HumanCharacterProfile['hands']['leftPose'];
                    d.hands.leftOverride = undefined;
                  })
                }
                className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs"
              >
                {HUMAN_HAND_POSES.map((hp) => (
                  <option key={hp.id} value={hp.id}>
                    {hp.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Control individual de dedos (Derecha)
              </div>
              {(['thumb', 'index', 'middle', 'ring', 'pinky', 'spread'] as const).map((finger) => {
                const basePose =
                  HUMAN_HAND_POSES.find((p) => p.id === profile.hands.rightPose)?.fingers ??
                  HUMAN_HAND_POSES[0].fingers;
                const val = profile.hands.rightOverride?.[finger] ?? basePose[finger];
                const labels: Record<typeof finger, string> = {
                  thumb: 'Pulgar',
                  index: 'Índice',
                  middle: 'Medio',
                  ring: 'Anular',
                  pinky: 'Meñique',
                  spread: 'Separación dedos',
                };
                return (
                  <SliderRow
                    key={finger}
                    label={labels[finger]}
                    value={val}
                    min={0}
                    max={1}
                    onChange={(v) =>
                      commitProfile((d) => {
                        d.hands.rightOverride = { ...(d.hands.rightOverride ?? {}), [finger]: v };
                      })
                    }
                  />
                );
              })}
            </div>
          </div>
        );

      case 'vestuario':
        return (
          <div className="space-y-3">
            {/* Universal Reusable Outfit Presets (preserves character identity) */}
            <div className="rounded-xl border border-orange-500/30 bg-orange-500/5 p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-300">
                  Conjuntos universales (conservan identidad)
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {UNIVERSAL_OUTFIT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`hs-outfit-preset-${preset.id}`}
                    onClick={() => handleApplyUniversalOutfit(preset)}
                    className={`min-h-[34px] rounded-lg border px-2 text-left text-[11px] font-semibold truncate transition-colors ${
                      activeOutfit.name === preset.name
                        ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                        : 'border-slate-300 dark:border-slate-700 hover:border-orange-500/60'
                    }`}
                    title={preset.description}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>

              {savedOutfitPresets.length > 0 && (
                <div className="space-y-1 pt-1.5 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Mis conjuntos guardados ({savedOutfitPresets.length})
                  </div>
                  <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                    {savedOutfitPresets.map((preset) => (
                      <div
                        key={preset.id}
                        className="flex items-center justify-between gap-1 rounded-lg border border-slate-200 dark:border-slate-800 px-2 py-1 text-[11px]"
                      >
                        <button
                          type="button"
                          onClick={() => handleApplyUniversalOutfit(preset)}
                          className="flex-1 text-left font-semibold truncate hover:text-orange-500"
                        >
                          {preset.name}
                        </button>
                        <button
                          type="button"
                          aria-label={`Eliminar conjunto ${preset.name}`}
                          onClick={() => handleDeleteOutfitPreset(preset.id)}
                          className="p-1 rounded text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-1.5 pt-1">
                <input
                  type="text"
                  value={newOutfitName}
                  onChange={(e) => setNewOutfitName(e.target.value)}
                  placeholder="Nombre del conjunto..."
                  className="flex-1 min-h-[32px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-[11px]"
                />
                <button
                  type="button"
                  onClick={handleSaveCurrentOutfitPreset}
                  className="min-h-[32px] px-2.5 rounded-lg bg-orange-600 text-white text-[11px] font-bold"
                >
                  Guardar
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleExportCurrentOutfitJson}
                  className="flex-1 min-h-[30px] rounded-lg border border-slate-300 dark:border-slate-700 text-[10px] font-semibold hover:border-orange-500"
                >
                  Exportar .pedroOutfit.json
                </button>
                <input
                  ref={outfitFileInputRef}
                  type="file"
                  accept=".json,.pedroOutfit.json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleImportOutfitJsonFile(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => outfitFileInputRef.current?.click()}
                  className="flex-1 min-h-[30px] rounded-lg border border-dashed border-slate-400 dark:border-slate-600 text-[10px] font-semibold hover:border-orange-500"
                >
                  Importar conjunto
                </button>
              </div>
            </div>

            {/* Character Outfit Slot manager */}
            <div className="flex items-center justify-between gap-1.5">
              <select
                value={profile.activeOutfitId}
                onChange={(e) => commitProfile((d) => { d.activeOutfitId = e.target.value; })}
                className="flex-1 min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs font-semibold"
              >
                {profile.outfits.map((o) => (
                  <option key={o.id} value={o.id}>
                    Conjunto: {o.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  commitProfile((d) => {
                    const copy = structuredClone(activeOutfit);
                    copy.id = `outfit-${Date.now().toString(36)}`;
                    copy.name = `Conjunto ${d.outfits.length + 1}`;
                    copy.theme = 'casual' as HumanOutfitThemeId;
                    d.outfits.push(copy);
                    d.activeOutfitId = copy.id;
                  })
                }
                className="min-h-[36px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-orange-500"
              >
                + Nuevo
              </button>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">Prenda superior</span>
              <select
                value={activeOutfit.topStyle}
                onChange={(e) =>
                  commitProfile((d) => {
                    const out = d.outfits.find((o) => o.id === d.activeOutfitId) ?? d.outfits[0];
                    out.topStyle = e.target.value as HumanTopStyleId;
                  })
                }
                className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs"
              >
                {TOP_STYLES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <SwatchRow
              label="Color prenda superior"
              value={activeOutfit.topColor}
              swatches={CLOTH_SWATCHES}
              onChange={(hex) =>
                commitProfile((d) => {
                  const out = d.outfits.find((o) => o.id === d.activeOutfitId) ?? d.outfits[0];
                  out.topColor = hex;
                })
              }
            />

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">Prenda inferior</span>
              <select
                value={activeOutfit.bottomStyle}
                onChange={(e) =>
                  commitProfile((d) => {
                    const out = d.outfits.find((o) => o.id === d.activeOutfitId) ?? d.outfits[0];
                    out.bottomStyle = e.target.value as HumanBottomStyleId;
                  })
                }
                className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs"
              >
                {BOTTOM_STYLES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </label>
            <SwatchRow
              label="Color pantalón / falda"
              value={activeOutfit.bottomColor}
              swatches={CLOTH_SWATCHES}
              onChange={(hex) =>
                commitProfile((d) => {
                  const out = d.outfits.find((o) => o.id === d.activeOutfitId) ?? d.outfits[0];
                  out.bottomColor = hex;
                })
              }
            />

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">Calzado</span>
              <select
                value={activeOutfit.footwearStyle}
                onChange={(e) =>
                  commitProfile((d) => {
                    const out = d.outfits.find((o) => o.id === d.activeOutfitId) ?? d.outfits[0];
                    out.footwearStyle = e.target.value as HumanFootwearStyleId;
                  })
                }
                className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs"
              >
                {FOOTWEAR_STYLES.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
            <SwatchRow
              label="Color calzado"
              value={activeOutfit.footwearColor}
              swatches={['#7a523c', '#5d4236', '#29201c', '#334155', '#e2e8f0', '#991b1b']}
              onChange={(hex) =>
                commitProfile((d) => {
                  const out = d.outfits.find((o) => o.id === d.activeOutfitId) ?? d.outfits[0];
                  out.footwearColor = hex;
                })
              }
            />

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Accesorios
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['belt', 'Cinturón'],
                    ['watch', 'Reloj'],
                    ['glasses', 'Lentes'],
                    ['backpack', 'Mochila'],
                    ['cap', 'Gorra'],
                    ['hat', 'Sombrero'],
                    ['scarf', 'Bufanda'],
                    ['headphones', 'Audífonos'],
                    ['earrings', 'Aretes'],
                    ['necklace', 'Collar'],
                    ['helmet', 'Casco'],
                    ['mask', 'Cubrebocas'],
                  ] as const
                ).map(([key, label]) => {
                  const enabled = Boolean(activeOutfit.accessories[key]);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        commitProfile((d) => {
                          const out = d.outfits.find((o) => o.id === d.activeOutfitId) ?? d.outfits[0];
                          out.accessories[key] = !out.accessories[key];
                        })
                      }
                      className={`min-h-[34px] rounded-lg border px-2 text-[11px] font-semibold ${
                        enabled
                          ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );

      case 'expresiones':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {HUMAN_EXPRESSIONS.length} Expresiones combinables
              </span>
              <button
                type="button"
                onClick={() =>
                  commitProfile((d) => {
                    d.performance.expressions = { neutral: 0.2 };
                    d.performance.facialOverrides = {
                      browAsymmetry: 0,
                      mouthAsymmetry: 0,
                      eyelidUpper: 0,
                      eyelidLower: 0,
                      cheekPuff: 0,
                      jawOpenManual: 0,
                    };
                  })
                }
                className="text-[11px] font-semibold text-orange-500 hover:underline"
              >
                Reiniciar rostro
              </button>
            </div>

            {/* Quick hero expression presets matching character redesign sheets */}
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['alegria', 'Alegre (^ ^)'],
                  ['sorpresa', 'Sorpresa (O)'],
                  ['determinacion', 'Decidida'],
                  ['curiosidad', 'Curioso'],
                  ['sonrisa', 'Sonrisa'],
                  ['confianza', 'Confianza'],
                ] as [HumanExpressionId, string][]
              ).map(([exprId, label]) => (
                <button
                  key={exprId}
                  type="button"
                  data-testid={`hs-hero-expr-${exprId}`}
                  onClick={() =>
                    commitProfile((d) => {
                      d.performance.expressions = { [exprId]: 0.94 };
                      d.performance.facialOverrides = {
                        ...(d.performance.facialOverrides ?? {
                          browAsymmetry: 0,
                          mouthAsymmetry: 0,
                          eyelidUpper: 0,
                          eyelidLower: 0,
                          cheekPuff: 0,
                          jawOpenManual: 0,
                        }),
                        browAsymmetry:
                          exprId === 'determinacion'
                            ? 0.34
                            : exprId === 'curiosidad'
                              ? -0.28
                              : 0,
                        mouthAsymmetry: exprId === 'determinacion' ? 0.35 : 0,
                      };
                    })
                  }
                  className={`min-h-[34px] rounded-lg border text-[11px] font-bold transition-colors ${
                    (profile.performance.expressions[exprId] ?? 0) > 0.5
                      ? 'border-orange-500 bg-orange-500 text-white'
                      : 'border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300 hover:bg-orange-500/20'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {HUMAN_EXPRESSIONS.map((expr) => {
                const weight = profile.performance.expressions[expr.id] ?? 0;
                return (
                  <button
                    key={expr.id}
                    type="button"
                    onClick={() =>
                      commitProfile((d) => {
                        if (experienceMode === 'simple') {
                          d.performance.expressions = { [expr.id]: 0.9 };
                        } else {
                          d.performance.expressions = {
                            ...d.performance.expressions,
                            [expr.id]: weight > 0.2 ? 0 : 0.85,
                          };
                        }
                      })
                    }
                    className={`min-h-[34px] rounded-lg border px-1.5 text-[11px] font-semibold truncate ${
                      weight > 0.1
                        ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {expr.label}
                  </button>
                );
              })}
            </div>

            {experienceMode === 'pro' && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Asimetría facial, párpados y mirada
                </div>
                {Object.entries(profile.performance.expressions)
                  .filter(([, w]) => (w ?? 0) > 0.01)
                  .map(([id, w]) => {
                    const meta = HUMAN_EXPRESSIONS.find((e) => e.id === id);
                    return (
                      <SliderRow
                        key={id}
                        label={meta?.label ?? id}
                        value={w ?? 0}
                        min={0}
                        max={1}
                        onChange={(v) =>
                          commitProfile((d) => {
                            d.performance.expressions = {
                              ...d.performance.expressions,
                              [id as HumanExpressionId]: v,
                            };
                          })
                        }
                      />
                    );
                  })}
                <SliderRow
                  label="Asimetría de cejas (izq ↔ der)"
                  value={profile.performance.facialOverrides?.browAsymmetry ?? 0}
                  min={-1}
                  max={1}
                  onChange={(v) =>
                    commitProfile((d) => {
                      d.performance.facialOverrides = {
                        browAsymmetry: v,
                        mouthAsymmetry: d.performance.facialOverrides?.mouthAsymmetry ?? 0,
                        eyelidUpper: d.performance.facialOverrides?.eyelidUpper ?? 0,
                        eyelidLower: d.performance.facialOverrides?.eyelidLower ?? 0,
                        cheekPuff: d.performance.facialOverrides?.cheekPuff ?? 0,
                        jawOpenManual: d.performance.facialOverrides?.jawOpenManual ?? 0,
                      };
                    })
                  }
                />
                <SliderRow
                  label="Asimetría de boca (sonrisa ladeada)"
                  value={profile.performance.facialOverrides?.mouthAsymmetry ?? 0}
                  min={-1}
                  max={1}
                  onChange={(v) =>
                    commitProfile((d) => {
                      d.performance.facialOverrides = {
                        browAsymmetry: d.performance.facialOverrides?.browAsymmetry ?? 0,
                        mouthAsymmetry: v,
                        eyelidUpper: d.performance.facialOverrides?.eyelidUpper ?? 0,
                        eyelidLower: d.performance.facialOverrides?.eyelidLower ?? 0,
                        cheekPuff: d.performance.facialOverrides?.cheekPuff ?? 0,
                        jawOpenManual: d.performance.facialOverrides?.jawOpenManual ?? 0,
                      };
                    })
                  }
                />
                <SliderRow
                  label="Párpado superior"
                  value={profile.performance.facialOverrides?.eyelidUpper ?? 0}
                  min={-1}
                  max={1}
                  onChange={(v) =>
                    commitProfile((d) => {
                      d.performance.facialOverrides = {
                        browAsymmetry: d.performance.facialOverrides?.browAsymmetry ?? 0,
                        mouthAsymmetry: d.performance.facialOverrides?.mouthAsymmetry ?? 0,
                        eyelidUpper: v,
                        eyelidLower: d.performance.facialOverrides?.eyelidLower ?? 0,
                        cheekPuff: d.performance.facialOverrides?.cheekPuff ?? 0,
                        jawOpenManual: d.performance.facialOverrides?.jawOpenManual ?? 0,
                      };
                    })
                  }
                />
                <SliderRow
                  label="Párpado inferior"
                  value={profile.performance.facialOverrides?.eyelidLower ?? 0}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    commitProfile((d) => {
                      d.performance.facialOverrides = {
                        browAsymmetry: d.performance.facialOverrides?.browAsymmetry ?? 0,
                        mouthAsymmetry: d.performance.facialOverrides?.mouthAsymmetry ?? 0,
                        eyelidUpper: d.performance.facialOverrides?.eyelidUpper ?? 0,
                        eyelidLower: v,
                        cheekPuff: d.performance.facialOverrides?.cheekPuff ?? 0,
                        jawOpenManual: d.performance.facialOverrides?.jawOpenManual ?? 0,
                      };
                    })
                  }
                />
                <SliderRow
                  label="Apertura manual mandíbula"
                  value={profile.performance.facialOverrides?.jawOpenManual ?? 0}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    commitProfile((d) => {
                      d.performance.facialOverrides = {
                        browAsymmetry: d.performance.facialOverrides?.browAsymmetry ?? 0,
                        mouthAsymmetry: d.performance.facialOverrides?.mouthAsymmetry ?? 0,
                        eyelidUpper: d.performance.facialOverrides?.eyelidUpper ?? 0,
                        eyelidLower: d.performance.facialOverrides?.eyelidLower ?? 0,
                        cheekPuff: d.performance.facialOverrides?.cheekPuff ?? 0,
                        jawOpenManual: v,
                      };
                    })
                  }
                />
                <SliderRow label="Mirada horizontal" value={profile.performance.gazeYawDeg} min={-35} max={35} step={1} unit="°" onChange={(v) => commitProfile((d) => { d.performance.gazeYawDeg = v; })} />
                <SliderRow label="Mirada vertical" value={profile.performance.gazePitchDeg} min={-25} max={25} step={1} unit="°" onChange={(v) => commitProfile((d) => { d.performance.gazePitchDeg = v; })} />
              </div>
            )}
          </div>
        );

      case 'voz':
        return (
          <div className="space-y-3">
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-[11px] text-amber-800 dark:text-amber-200">
              Nota técnica: la carga de audio WAV/MP3 aplica <strong>sincronización aproximada por amplitud</strong> en tiempo real; para fonemas exactos usa los 12 visemas clave o líneas de diálogo.
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {HUMAN_VISEMES.map((vis) => (
                <button
                  key={vis.id}
                  type="button"
                  onClick={() =>
                    commitProfile((d) => {
                      d.performance.viseme = vis.id;
                      d.performance.visemeStrength = vis.id === 'silencio' ? 0 : 0.85;
                      d.performance.lipSyncSource = 'phoneme_cues';
                    })
                  }
                  className={`min-h-[34px] rounded-lg border text-[11px] font-bold ${
                    profile.performance.viseme === vis.id
                      ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {vis.label}
                </button>
              ))}
            </div>
            <SliderRow
              label="Intensidad del visema"
              value={profile.performance.visemeStrength}
              min={0}
              max={1}
              onChange={(v) => commitProfile((d) => { d.performance.visemeStrength = v; })}
            />
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <input
                ref={audioFileInputRef}
                type="file"
                accept="audio/wav,audio/mpeg,audio/mp3,audio/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleUploadAudioForAmplitudeSync(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => audioFileInputRef.current?.click()}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-orange-500"
              >
                <Volume2 className="w-4 h-4 text-orange-500" />
                <span>Cargar audio WAV / MP3 (amplitud)</span>
              </button>
              {audioFileLabel && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Archivo: {audioFileLabel} · {audioLipSyncActive ? 'Reproduciendo' : 'Detenido'}
                </div>
              )}
            </div>
          </div>
        );

      case 'personalidad':
        return (
          <div className="space-y-3">
            <div className="text-[11px] text-slate-600 dark:text-slate-400">
              Los rasgos modulan postura, velocidad de caminata, gestos e intensidad expresiva.
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {HUMAN_PERSONALITY_TRAITS.map((trait) => {
                const active = profile.personality.traits.includes(trait.id);
                return (
                  <button
                    key={trait.id}
                    type="button"
                    onClick={() =>
                      commitProfile((d) => {
                        const set = new Set<HumanPersonalityTraitId>(d.personality.traits);
                        if (set.has(trait.id)) set.delete(trait.id);
                        else set.add(trait.id);
                        d.personality.traits = Array.from(set);
                      })
                    }
                    className={`min-h-[34px] rounded-lg border text-[11px] font-semibold ${
                      active
                        ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {trait.label}
                  </button>
                );
              })}
            </div>
            <SliderRow label="Frecuencia de gestos" value={profile.personality.gestureFrequency} min={0} max={1.5} onChange={(v) => commitProfile((d) => { d.personality.gestureFrequency = v; })} />
            <SliderRow label="Intensidad emocional" value={profile.personality.emotionalIntensity} min={0.3} max={1.5} onChange={(v) => commitProfile((d) => { d.personality.emotionalIntensity = v; })} />
            <SliderRow label="Ritmo respiratorio" value={profile.personality.breathingRate} min={0.6} max={1.6} onChange={(v) => commitProfile((d) => { d.personality.breathingRate = v; })} />
          </div>
        );

      case 'locomocion':
        return (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Locomoción Biomecánica 2.0 ({HUMAN_LOCOMOTION_MODES.length} modos)
              </span>
              <select
                value={profile.performance.locomotion}
                onChange={(e) => {
                  setActivePhysicalInteractionId(null);
                  setActiveClipId(null);
                  commitProfile((d) => {
                    d.performance.locomotion = e.target.value as HumanCharacterProfile['performance']['locomotion'];
                  });
                }}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs font-medium"
              >
                {HUMAN_LOCOMOTION_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <SliderRow label="Velocidad" value={profile.performance.locomotionSpeed} min={0.4} max={1.8} onChange={(v) => commitProfile((d) => { d.performance.locomotionSpeed = v; })} />
            <SliderRow label="Amplitud de zancada" value={profile.performance.strideScale} min={0.7} max={1.4} onChange={(v) => commitProfile((d) => { d.performance.strideScale = v; })} />
            <SliderRow label="Balanceo de brazos" value={profile.performance.armSwing} min={0.4} max={1.5} onChange={(v) => commitProfile((d) => { d.performance.armSwing = v; })} />
            <SliderRow label="Inclinación corporal" value={profile.performance.bodyLean} min={-0.4} max={0.4} onChange={(v) => commitProfile((d) => { d.performance.bodyLean = v; })} />
            <SliderRow label="Fatiga" value={profile.performance.fatigue} min={0} max={1} onChange={(v) => commitProfile((d) => { d.performance.fatigue = v; })} />

            {/* Simultaneous Performance Layers + Smooth Transitions */}
            <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Capas simultáneas y transiciones
                </span>
                <button
                  type="button"
                  data-testid="hs-combo-layered-act"
                  onClick={() => {
                    setActivePhysicalInteractionId(null);
                    setActiveClipId(null);
                    setActiveObjectId('taza');
                    commitProfile((d) => {
                      d.performance.locomotion = 'caminar_normal';
                      d.performance.posePreset = 'hablar';
                      d.performance.expressions = { alegria: 0.85 };
                      d.performance.viseme = 'A';
                      d.performance.visemeStrength = 0.62;
                      d.performance.gazeYawDeg = 12;
                      d.hands.rightPose = 'sujetar_taza';
                      d.hands.leftPose = 'abierta';
                    });
                    setStatusMessage(
                      'Combo multicapa activo: caminar + sostener taza IK + hablar + alegría + mirada.'
                    );
                  }}
                  className="px-2 py-1 rounded-lg bg-orange-600 text-white text-[10px] font-bold"
                >
                  Combo: Caminar + Taza + Hablar
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <SliderRow
                  label="Transición (s)"
                  value={profile.performance.transition?.durationSec ?? 0.32}
                  min={0.05}
                  max={1.2}
                  step={0.05}
                  unit="s"
                  onChange={(v) =>
                    commitProfile((d) => {
                      d.performance.transition = {
                        durationSec: v,
                        curve: d.performance.transition?.curve ?? 'ease_in_out',
                      };
                    })
                  }
                />
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                    Curva de mezcla
                  </span>
                  <select
                    value={profile.performance.transition?.curve ?? 'ease_in_out'}
                    onChange={(e) =>
                      commitProfile((d) => {
                        d.performance.transition = {
                          durationSec: d.performance.transition?.durationSec ?? 0.32,
                          curve: e.target.value as HumanTransitionCurveId,
                        };
                      })
                    }
                    className="w-full min-h-[32px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 text-[11px]"
                  >
                    <option value="ease_in_out">Suave (Ease In/Out)</option>
                    <option value="smoothstep">Smoothstep</option>
                    <option value="spring_damped">Elástica amortiguada</option>
                    <option value="linear">Lineal</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <SliderRow label="Capa locomoción" value={profile.performance.layerWeights.locomotion} min={0} max={1} onChange={(v) => commitProfile((d) => { d.performance.layerWeights.locomotion = v; })} />
                <SliderRow label="Capa brazos/gestos" value={profile.performance.layerWeights.arms} min={0} max={1} onChange={(v) => commitProfile((d) => { d.performance.layerWeights.arms = v; })} />
                <SliderRow label="Capa expresión" value={profile.performance.layerWeights.expression} min={0} max={1} onChange={(v) => commitProfile((d) => { d.performance.layerWeights.expression = v; })} />
                <SliderRow label="Capa cabello" value={profile.performance.layerWeights.hair} min={0} max={1} onChange={(v) => commitProfile((d) => { d.performance.layerWeights.hair = v; })} />
              </div>
            </div>
          </div>
        );

      case 'poses':
        return (
          <div className="space-y-3">
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              Las poses de torso/brazos pueden combinarse simultáneamente con locomoción, manos, mirada y expresiones.
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {HUMAN_POSE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setActivePhysicalInteractionId(null);
                    setActiveClipId(null);
                    commitProfile((d) => {
                      d.performance.posePreset = p.id;
                      if (p.id === 'sentado' || p.id === 'recoger') {
                        d.performance.locomotion = 'reposo';
                      }
                    });
                  }}
                  className={`min-h-[36px] rounded-lg border text-[11px] font-semibold ${
                    profile.performance.posePreset === p.id
                      ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('animacion')}
              className="w-full min-h-[38px] rounded-xl border border-orange-500/50 bg-orange-500/10 text-orange-600 dark:text-orange-300 text-xs font-bold"
            >
              Abrir Editor de Línea Temporal (Clips reales) →
            </button>
          </div>
        );

      case 'animacion':
        return (
          <HumanTimelineEditorPanel
            clips={reusableClips}
            activeClipId={activeClipId}
            clipTimeSec={clipTimeSec}
            clipPlaying={clipPlaying}
            activeCharacterName={profile.identity.shortName}
            onSelectClip={(id) => {
              setActiveClipId(id);
              if (id) {
                setActivePhysicalInteractionId(null);
                setEverydayCinematicActive(false);
                setEvolutionShowcaseScene(null);
              }
            }}
            onUpdateClip={handleUpdateReusableClip}
            onAddClip={handleAddReusableClip}
            onDeleteClip={handleDeleteReusableClip}
            onTogglePlay={() => setClipPlaying((p) => !p)}
            onScrubTime={(t) => {
              setClipTimeSec(t);
              setClipScrubNonce((n) => n + 1);
            }}
            onSwitchProtagonistForPreview={(who) => {
              const next =
                who === 'elena'
                  ? createElenaProfile()
                  : who === 'daniel'
                    ? createDanielProfile()
                    : createPedroProfile();
              setProfile(next);
              setStatusMessage(`Clip retargeteado en tiempo real sobre ${next.identity.name}.`);
            }}
            onNotify={setStatusMessage}
          />
        );

      case 'escena':
        return (
          <div className="space-y-3">
            {/* 8 Complex Biomechanical Action Animations (Parkour, Climb, Kneel, Push, Throw/Catch, Celebration) */}
            <div className="space-y-2 pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                  8 Acciones Complejas (Parkour · IK)
                </span>
                {activeComplexActionId && (
                  <button
                    type="button"
                    onClick={() => setActiveComplexActionId(null)}
                    className="text-[11px] font-semibold text-violet-500 hover:underline"
                  >
                    Detener
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {COMPLEX_ACTION_CATALOG.map((act) => {
                  const active = activeComplexActionId === act.id;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      data-testid={`hs-complex-${act.id}`}
                      onClick={() => {
                        setEverydayCinematicActive(false);
                        setEvolutionShowcaseScene(null);
                        setCompareClassic(false);
                        setActiveClipId(null);
                        setActiveInteractionId(null);
                        setActiveObjectId(null);
                        setActivePhysicalInteractionId(null);
                        setActiveComplexActionId((cur) => (cur === act.id ? null : act.id));
                        setStatusMessage(`Acción compleja: ${act.label}`);
                      }}
                      className={`min-h-[36px] rounded-lg border px-2 py-1 text-left text-[10px] font-semibold transition-colors ${
                        active
                          ? 'border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-300'
                          : 'border-slate-300 dark:border-slate-700 hover:border-violet-400'
                      }`}
                    >
                      {act.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Evolution 2.0: 12 Physical Interactions with real contact IK & grounded props */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                  12 Interacciones Físicas 2.0 (IK + Contacto)
                </span>
                {activePhysicalInteractionId && (
                  <button
                    type="button"
                    onClick={() => {
                      setActivePhysicalInteractionId(null);
                      setPhysicalPhaseLabel('');
                    }}
                    className="text-[11px] font-semibold text-orange-500 hover:underline"
                  >
                    Detener
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {HUMAN_PHYSICAL_INTERACTIONS.map((inter) => {
                  const active = activePhysicalInteractionId === inter.id;
                  return (
                    <button
                      key={inter.id}
                      type="button"
                      data-testid={`hs-phys-${inter.id}`}
                      onClick={() => {
                        setEverydayCinematicActive(false);
                        setEvolutionShowcaseScene(null);
                        setCompareClassic(false);
                        setActiveClipId(null);
                        setActiveInteractionId(null);
                        setActiveObjectId(null);
                        setActiveComplexActionId(null);
                        setActivePhysicalInteractionId((cur) => (cur === inter.id ? null : inter.id));
                      }}
                      className={`min-h-[34px] rounded-lg border px-2 text-left text-[10px] font-semibold transition-colors ${
                        active
                          ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                          : 'border-slate-300 dark:border-slate-700 hover:border-orange-500/60'
                      }`}
                    >
                      {inter.label}
                    </button>
                  );
                })}
              </div>

              {activePhysicalInteractionId === 'sentarse_muebles' && (
                <div className="flex items-center gap-1.5">
                  {(['silla', 'sofa', 'banco'] as const).map((fv) => (
                    <button
                      key={fv}
                      type="button"
                      onClick={() => setFurnitureVariant(fv)}
                      className={`flex-1 min-h-[32px] rounded-lg border text-[11px] font-bold capitalize ${
                        furnitureVariant === fv
                          ? 'border-orange-500 bg-orange-600 text-white'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {fv === 'sofa' ? 'Sofá' : fv}
                    </button>
                  ))}
                </div>
              )}

              {activePhysicalInteractionId === 'subir_bajar_escaleras' && (
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      ['up', 'Subir escaleras'],
                      ['down', 'Bajar escaleras'],
                    ] as const
                  ).map(([dir, lbl]) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => setStairDirection(dir)}
                      className={`flex-1 min-h-[32px] rounded-lg border text-[11px] font-bold ${
                        stairDirection === dir
                          ? 'border-orange-500 bg-orange-600 text-white'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              )}

              {activePhysicalInteractionId && physicalPhaseLabel && (
                <div className="rounded-lg border border-orange-500/30 bg-orange-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-orange-700 dark:text-orange-200">
                  Fase activa: {physicalPhaseLabel}
                </div>
              )}
            </div>

            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Interacciones sociales ({HUMAN_INTERACTIONS_CATALOG.length})
                </span>
                {activeInteractionId && (
                  <button
                    type="button"
                    onClick={() => setActiveInteractionId(null)}
                    className="text-[11px] font-semibold text-orange-500 hover:underline"
                  >
                    Solo actor
                  </button>
                )}
              </div>
              <select
                value={activeInteractionId ?? ''}
                onChange={(e) => {
                  const val = e.target.value as HumanInteractionId | '';
                  setActivePhysicalInteractionId(null);
                  setActiveInteractionId(val || null);
                  if (val) setCompareClassic(false);
                }}
                className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs"
              >
                <option value="">Sin pareja en escena</option>
                {HUMAN_INTERACTIONS_CATALOG.map((inter) => (
                  <option key={inter.id} value={inter.id}>
                    {inter.label} ({inter.relativeDistanceMeters} m)
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Objetos interactuables con Sockets e IK ({HUMAN_OBJECT_GRASP_CATALOG.length})
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['telefono', 'Teléfono IK'],
                    ['taza', 'Taza IK'],
                    ['caja', 'Caja 2 manos'],
                    ['mochila', 'Mochila Back'],
                    ['puerta', 'Puerta IK'],
                    ['herramientas', 'Herramienta'],
                  ] as [HumanInteractableObjectId, string][]
                ).map(([oid, lbl]) => (
                  <button
                    key={oid}
                    type="button"
                    onClick={() => {
                      setActivePhysicalInteractionId(null);
                      setActiveObjectId((cur) => (cur === oid ? null : oid));
                    }}
                    className={`min-h-[32px] rounded-lg border px-1.5 text-[10px] font-semibold ${
                      activeObjectId === oid
                        ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <select
                value={activeObjectId ?? ''}
                onChange={(e) => {
                  setActivePhysicalInteractionId(null);
                  setActiveObjectId((e.target.value as HumanInteractableObjectId) || null);
                }}
                className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs"
              >
                <option value="">Sin objeto</option>
                {HUMAN_OBJECT_GRASP_CATALOG.map((obj) => (
                  <option key={obj.id} value={obj.id}>
                    {obj.label} ({obj.interactionType})
                  </option>
                ))}
              </select>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-2 text-[10px] text-slate-600 dark:text-slate-400">
                Sockets activos ({HUMAN_SOCKET_SPECS.length}):{' '}
                {HUMAN_SOCKET_SPECS.map((s) => s.nodeName).join(', ')}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Director de Conversaciones
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (convPlaying) {
                      setConvPlaying(false);
                    } else {
                      setActivePhysicalInteractionId(null);
                      setCompareClassic(false);
                      setActiveConvIndex((prev) => (prev === null ? 0 : prev));
                      setConvPlaying(true);
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-orange-600 text-white text-[11px] font-semibold"
                >
                  {convPlaying ? 'Pausar diálogo' : 'Reproducir escena'}
                </button>
              </div>
              <div className="space-y-1.5">
                {conversationTurns.map((turn, idx) => (
                  <button
                    key={turn.id}
                    type="button"
                    onClick={() => {
                      setActivePhysicalInteractionId(null);
                      setCompareClassic(false);
                      setActiveConvIndex(idx);
                    }}
                    className={`w-full rounded-lg border p-2 text-left text-[11px] transition-colors ${
                      activeConvIndex === idx
                        ? 'border-orange-500 bg-orange-500/10'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="font-bold">
                      {turn.speakerId === 'primary' ? profile.identity.shortName : 'Compañero/a'} · {turn.emotion}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300">{turn.text}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        );

      case 'variantes':
        return (
          <div className="space-y-3">
            {/* Upgraded Stylized New Human Archetype Generator */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                  Generador de humanos estilizados
                </span>
                <select
                  aria-label="Base para nuevos humanos"
                  value={generatorBaseMesh}
                  onChange={(e) => setGeneratorBaseMesh(e.target.value as HumanBaseMeshId | 'auto')}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-[10px] font-semibold"
                >
                  <option value="auto">Base automática</option>
                  {HUMAN_BASE_MESHES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {HUMAN_GENERATOR_ARCHETYPES.map((arch) => {
                  const isSel = selectedArchetype === arch.id;
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      data-testid={`hs-archetype-${arch.id}`}
                      onClick={() => {
                        const nextSeed = randomSeed + 1;
                        setRandomSeed(nextSeed);
                        setSelectedArchetype(arch.id);
                        setEvolutionShowcaseScene(null);
                        setEverydayCinematicActive(false);
                        setActivePhysicalInteractionId(null);
                        setActiveComplexActionId(null);
                        const generated = generateRandomHumanProfile(nextSeed, {
                          baseMesh: generatorBaseMesh === 'auto' ? undefined : generatorBaseMesh,
                          archetype: arch.id,
                          locks: randomLocks,
                        });
                        setProfile(generated);
                        setStatusMessage(
                          `Nuevo humano «${generated.identity.name}» generado (${arch.label}, #${nextSeed}).`
                        );
                      }}
                      className={`rounded-xl border p-2 text-left transition-all ${
                        isSel
                          ? 'border-orange-500 bg-orange-500/15'
                          : 'border-slate-300 dark:border-slate-700 hover:border-orange-500/70'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: arch.accentColor }}
                        />
                        <span className="text-[11px] font-bold truncate">{arch.label}</span>
                      </div>
                      <p className="mt-0.5 text-[9.5px] leading-snug text-slate-500 dark:text-slate-400 line-clamp-2">
                        {arch.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Quick Expression Test Strip for newly generated characters */}
              <div className="space-y-1 pt-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Probar expresiones en el personaje actual
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      ['alegria', 'Alegre ^ ^'],
                      ['sorpresa', 'Sorpresa O'],
                      ['determinacion', 'Decidido'],
                      ['curiosidad', 'Curioso'],
                    ] as [HumanExpressionId, string][]
                  ).map(([exprId, lbl]) => (
                    <button
                      key={exprId}
                      type="button"
                      onClick={() =>
                        commitProfile((d) => {
                          d.performance.expressions = { [exprId]: 0.94 };
                        })
                      }
                      className={`min-h-[30px] rounded-lg border text-[10px] font-bold transition-colors ${
                        (profile.performance.expressions[exprId] ?? 0) > 0.5
                          ? 'border-orange-500 bg-orange-500 text-white'
                          : 'border-slate-300 dark:border-slate-700 hover:border-orange-400'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Seeded randomizer with locks */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Mezcla controlada por semilla
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  aria-label="Semilla aleatoria"
                  value={randomSeed}
                  onChange={(e) => setRandomSeed(Number(e.target.value) || 1)}
                  className="w-24 min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs font-mono"
                />
                <button
                  type="button"
                  data-testid="hs-generate-random"
                  onClick={() => {
                    const nextSeed = randomSeed + 1;
                    setRandomSeed(nextSeed);
                    setEvolutionShowcaseScene(null);
                    setEverydayCinematicActive(false);
                    const generated = generateRandomHumanProfile(nextSeed, {
                      baseMesh: generatorBaseMesh === 'auto' ? undefined : generatorBaseMesh,
                      archetype: selectedArchetype ?? undefined,
                      sourceProfile: Object.values(randomLocks).some(Boolean) ? profile : undefined,
                      locks: randomLocks,
                    });
                    setProfile(generated);
                    setStatusMessage(`Nuevo humano «${generated.identity.name}» generado (semilla #${nextSeed}).`);
                  }}
                  className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-orange-600 text-white text-xs font-bold hover:bg-orange-500"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Generar nuevo humano</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['keepFace', 'Bloquear rostro'],
                    ['keepBody', 'Bloquear cuerpo'],
                    ['keepHair', 'Bloquear cabello'],
                    ['keepSkin', 'Bloquear piel'],
                    ['keepOutfit', 'Bloquear ropa'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setRandomLocks((prev) => ({ ...prev, [k]: !prev[k] }))}
                    className={`px-2 py-1 rounded-lg border text-[10px] font-semibold ${
                      randomLocks[k]
                        ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {/* 5 Age stages */}
            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Variaciones de edad (no destructivo)
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['infancia', 'Infancia'],
                    ['adolescencia', 'Adolesc.'],
                    ['juventud', 'Juventud'],
                    ['adultez', 'Adultez'],
                    ['vejez', 'Vejez'],
                  ] as [HumanAgeStageId, string][]
                ).map(([stage, label]) => (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => {
                      const aged = createAgeVariationProfile(profile, stage);
                      setProfile(aged);
                      setStatusMessage(`Copia de edad «${label}» generada sin alterar el original.`);
                    }}
                    className="min-h-[34px] rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold hover:border-orange-500"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Family resemblance artistic tool */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Semejanza familiar (herramienta artística visual)
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Mezcla estilística visual entre Daniel y Elena para crear familiares compatibles (no es simulación genética).
              </p>
              <SliderRow label="Balance visual (Daniel ↔ Elena)" value={familyBlendWeight} min={0.15} max={0.85} onChange={setFamilyBlendWeight} />
              <select
                value={familyTargetBase}
                onChange={(e) => setFamilyTargetBase(e.target.value as HumanBaseMeshId)}
                className="w-full min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs"
              >
                {HUMAN_BASE_MESHES.map((m) => (
                  <option key={m.id} value={m.id}>
                    Base destino: {m.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const blended = createFamilyResemblanceProfile(createDanielProfile(), createElenaProfile(), {
                    name: 'Familiar Artístico',
                    baseMesh: familyTargetBase,
                    blendWeight: familyBlendWeight,
                  });
                  setProfile(blended);
                  setStatusMessage('Variante familiar artística generada.');
                }}
                className="w-full min-h-[36px] rounded-lg border border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300 text-xs font-bold"
              >
                Crear variante con semejanza visual
              </button>
            </div>
          </div>
        );

      case 'exportar':
      default:
        return (
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-2.5 text-[11px] space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Geometría activa</span>
                <span className="font-mono font-bold">{rigStats.triangles.toLocaleString()} tris</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Estatura real</span>
                <span className="font-mono font-bold">{rigStats.heightMeters.toFixed(2)} m (+Y, +Z frente)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Nivel LOD activo</span>
                <span className="font-mono font-bold">LOD{lodLevel}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Perfil de calidad y LOD
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {HUMAN_QUALITY_PROFILES.map((qp) => (
                  <button
                    key={qp.id}
                    type="button"
                    onClick={() => {
                      setQualityProfile(qp.id);
                      setLodLevel(qp.lod);
                    }}
                    className={`min-h-[36px] rounded-lg border px-2 text-left text-[11px] font-semibold ${
                      qualityProfile === qp.id
                        ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {qp.label} (LOD{qp.lod})
                  </button>
                ))}
              </div>
            </div>

            {/* GLB Real Animation Baking Selector */}
            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Animaciones a hornear en .glb (24 fps)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {GLB_BAKE_PRESETS.map((preset) => {
                  const disabled = preset.id === 'clip_activo' && !activeCustomClip;
                  const checked = selectedGlbBakePresets.includes(preset.id);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        setSelectedGlbBakePresets((prev) =>
                          prev.includes(preset.id)
                            ? prev.filter((id) => id !== preset.id)
                            : [...prev, preset.id]
                        )
                      }
                      className={`min-h-[32px] rounded-lg border px-2 text-left text-[10px] font-semibold disabled:opacity-40 ${
                        checked
                          ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {checked ? '✓ ' : ''}
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                data-testid="hs-export-glb-btn"
                disabled={glbExporting}
                onClick={handleExportGlb}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>
                  {glbExporting
                    ? 'Horneando pistas GLB...'
                    : `Exportar .glb (${selectedGlbBakePresets.length} clips horneados)`}
                </span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-orange-500"
              >
                <Save className="w-4 h-4 text-orange-500" />
                <span>Exportar editable (.pedroCharacter.json)</span>
              </button>
              <button
                type="button"
                onClick={handleExportAnimaSidecar}
                className="min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-orange-500"
              >
                <Layers className="w-4 h-4 text-sky-500" />
                <span>Exportar paquete sidecar ANIMA v2</span>
              </button>
              <button
                type="button"
                onClick={handleCapturePng}
                className="min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-orange-500"
              >
                <Camera className="w-4 h-4 text-emerald-500" />
                <span>Capturar imagen PNG de estudio</span>
              </button>

              <input
                ref={jsonFileInputRef}
                type="file"
                accept=".json,.pedroCharacter.json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleImportJsonFile(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => jsonFileInputRef.current?.click()}
                className="min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-400 dark:border-slate-600 text-xs font-semibold hover:border-orange-500"
              >
                <Upload className="w-4 h-4" />
                <span>Importar .pedroCharacter.json / legacy v1</span>
              </button>
            </div>

            {/* Honest GLB vs Procedural Capability Table & ANIMA Disclaimer */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Transferencia GLB vs Control Procedural
              </div>
              <div className="space-y-1">
                {GLB_ANIMATION_CAPABILITY_MATRIX.map((row) => (
                  <div
                    key={row.feature}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-2 text-[10px]"
                  >
                    <div className="flex items-center justify-between gap-2 font-bold">
                      <span>{row.feature}</span>
                      <span
                        className={
                          row.transfersViaGlb === 'si'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : row.transfersViaGlb === 'parcial'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-sky-600 dark:text-sky-400'
                        }
                      >
                        {row.transfersViaGlb === 'si'
                          ? 'GLB nativo'
                          : row.transfersViaGlb === 'parcial'
                            ? 'Parcial'
                            : 'Procedural'}
                      </span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-400 mt-0.5">{row.details}</div>
                  </div>
                ))}
              </div>
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-[10px] text-amber-800 dark:text-amber-200">
                Nota de validación: el GLB exporta animaciones reales con pistas estándar TRS; la compatibilidad total con ANIMA 3D Studio quedará confirmada únicamente tras pruebas de importación directa dentro de ANIMA.
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div
      data-testid="human-studio-workspace"
      className="fixed inset-0 z-10 overflow-hidden bg-[#e6e0da] dark:bg-[#0d1320]"
    >
      {/* Full-bleed 3D Studio Viewport */}
      <HumanStudioViewport
        ref={viewportRef}
        profile={profile}
        cameraPreset={cameraPreset}
        cameraNonce={cameraNonce}
        lightingPreset={lightingPreset}
        displayMode={displayMode}
        qualityProfile={qualityProfile}
        lodLevel={lodLevel}
        outlineEnabled={outlineEnabled}
        mannequin={mannequinPreview}
        animPlaying={animPlaying}
        windStrength={windStrength}
        compareClassic={compareClassic}
        interactionMode={interactionMode}
        activeInteractionId={activeInteractionId}
        activeObjectId={activeObjectId}
        activeConversationTurn={activeConvTurn}
        conversationSpeakerIsPrimary={activeConvTurn?.speakerId === 'primary'}
        evolutionShowcaseScene={evolutionShowcaseScene}
        activePhysicalInteractionId={activePhysicalInteractionId}
        activeComplexActionId={activeComplexActionId}
        complexActionProgressOverride={initialQuery.complexProgress}
        furnitureVariant={furnitureVariant}
        stairDirection={stairDirection}
        physicalTimeOverrideSec={initialQuery.physTime}
        onPhysicalPhaseLabel={setPhysicalPhaseLabel}
        activeCustomClip={activeCustomClip}
        clipPlaying={clipPlaying}
        clipTimeSec={clipTimeSec}
        clipScrubNonce={clipScrubNonce}
        onClipTimeUpdate={setClipTimeSec}
        everydayCinematicActive={everydayCinematicActive}
        everydayDemoPlaying={everydayDemoPlaying}
        everydayDemoTimeSec={everydayDemoTimeSec}
        everydayScrubNonce={everydayScrubNonce}
        onEverydayDemoTick={(info) => {
          setEverydayDemoTimeSec(info.timeSec);
          setEverydayReadout({
            chapterId: info.chapterId,
            chapterLabel: info.chapterLabel,
            chapterSummary: info.chapterSummary,
            elenaTag: info.elenaTag,
            danielTag: info.danielTag,
            pedroTag: info.pedroTag,
          });
        }}
        selectedRegion={selectedRegion}
        onSelectRegion={handleSelectRegion}
        onRigStats={setRigStats}
      />

      {/* Top Studio Quick Bar (positioned cleanly below TallerWorkspaceBar) */}
      <div
        className={`fixed z-20 right-3 ${
          isDesktop ? (desktopPanelOpen ? 'left-[368px]' : 'left-3') : 'left-3'
        } top-[calc(5.85rem+env(safe-area-inset-top))] pointer-events-none flex items-center justify-between gap-2`}
      >
        <div
          className={`pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-slate-300/80 dark:border-slate-700/90 bg-white/95 dark:bg-[#0f1623]/95 px-2.5 py-1.5 shadow-sm text-slate-900 dark:text-slate-100 ${
            isDesktop ? 'flex-wrap' : 'flex-nowrap overflow-x-auto no-scrollbar max-w-full whitespace-nowrap'
          }`}
        >
          <button
            type="button"
            data-testid="hs-quick-daniel"
            onClick={() => handleLoadProtagonist('daniel')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
              !evolutionShowcaseScene && !everydayCinematicActive && profile.builtInId === 'daniel'
                ? 'bg-orange-600 text-white'
                : 'hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            Daniel
          </button>
          <button
            type="button"
            data-testid="hs-quick-elena"
            onClick={() => handleLoadProtagonist('elena')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
              !evolutionShowcaseScene && !everydayCinematicActive && profile.builtInId === 'elena-adult-f'
                ? 'bg-orange-600 text-white'
                : 'hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            Elena
          </button>
          <button
            type="button"
            data-testid="hs-quick-pedro"
            onClick={() => handleLoadProtagonist('pedro')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
              !evolutionShowcaseScene && !everydayCinematicActive && profile.builtInId === 'pedro'
                ? 'bg-orange-600 text-white'
                : 'hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            Pedro
          </button>

          <span className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />

          <button
            type="button"
            data-testid="hs-demo-everyday"
            aria-pressed={everydayCinematicActive}
            onClick={() => {
              setEverydayCinematicActive((cur) => {
                const next = !cur;
                if (next) {
                  setEvolutionShowcaseScene(null);
                  setCompareClassic(false);
                  setActiveInteractionId(null);
                  setActivePhysicalInteractionId(null);
                  setActiveConvIndex(null);
                  setEverydayDemoTimeSec(0);
                  setEverydayScrubNonce((n) => n + 1);
                  setEverydayDemoPlaying(true);
                  if (!isDesktop) setMobileSheet('cerrado');
                }
                return next;
              });
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
              everydayCinematicActive
                ? 'bg-orange-600 text-white'
                : 'hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isDesktop ? 'Escena Cotidiana 2.0' : 'Cotidiana'}</span>
          </button>

          <button
            type="button"
            data-testid="hs-demo-evolution"
            aria-pressed={Boolean(evolutionShowcaseScene)}
            onClick={() => {
              setEverydayCinematicActive(false);
              setEvolutionShowcaseScene((cur) => {
                const next = cur ? null : 'oficial';
                if (next) {
                  setCompareClassic(false);
                  setActiveInteractionId(null);
                  setActivePhysicalInteractionId(null);
                  setActiveConvIndex(null);
                  setCameraPreset('frontal');
                  setCameraNonce((n) => n + 1);
                }
                return next;
              });
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
              evolutionShowcaseScene
                ? 'bg-emerald-600 text-white'
                : 'hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{isDesktop ? 'Demo Evolución (3)' : 'Demo (3)'}</span>
          </button>

          <button
            type="button"
            data-testid="hs-compare-classic"
            aria-pressed={compareClassic}
            onClick={() => {
              setEverydayCinematicActive(false);
              setEvolutionShowcaseScene(null);
              setActivePhysicalInteractionId(null);
              setCompareClassic((v) => !v);
              setActiveInteractionId(null);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
              compareClassic
                ? 'bg-violet-600 text-white'
                : 'hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>{isDesktop ? 'Clásico vs Nuevo' : 'Comparar'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setDisplayMode((m) =>
                m === 'materiales' ? 'malla' : m === 'malla' ? 'esqueleto' : 'materiales'
              )
            }
            className="px-2 py-1 rounded-lg text-[11px] font-semibold hover:bg-slate-200 dark:hover:bg-slate-800 capitalize"
          >
            {displayMode}
          </button>

          <button
            type="button"
            onClick={() => setMannequinPreview((v) => !v)}
            aria-pressed={mannequinPreview}
            title="Maniquí liso para ver la forma del cuerpo (sin ropa ni detalles íntimos; los niños conservan su ropa)"
            className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
              mannequinPreview ? 'bg-violet-600 text-white' : 'hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {isDesktop ? 'Maniquí (forma)' : 'Maniquí'}
          </button>

          <button
            type="button"
            onClick={() => setAnimPlaying((p) => !p)}
            aria-label={animPlaying ? 'Pausar' : 'Reproducir'}
            className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800"
          >
            {animPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>

          {isDesktop && (
            <>
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                aria-label="Deshacer"
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-35"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                aria-label="Rehacer"
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-35"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setInteractionMode((m) => (m === 'observar' ? 'seleccionar' : 'observar'))
                }
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold ${
                  interactionMode === 'seleccionar'
                    ? 'bg-sky-600 text-white'
                    : 'hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <MousePointerClick className="w-3.5 h-3.5" />
                <span>{interactionMode === 'seleccionar' ? 'Clic directo' : 'Observar'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Camera & Light Controls (Desktop bottom-right floating bar — keeps upper studio unobstructed!) */}
      {isDesktop && (
        <div className="fixed bottom-4 right-4 z-20 flex items-center gap-1 rounded-2xl border border-slate-300/80 dark:border-slate-700/90 bg-white/95 dark:bg-[#0f1623]/95 px-2.5 py-1.5 shadow-md text-slate-900 dark:text-slate-100">
          {CAMERA_BUTTONS.slice(0, 6).map((cam) => (
            <button
              key={cam.id}
              type="button"
              data-testid={`hs-cam-${cam.id}`}
              onClick={() => {
                setCameraPreset(cam.id);
                setCameraNonce((n) => n + 1);
              }}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
                cameraPreset === cam.id
                  ? 'bg-orange-600 text-white'
                  : 'hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {cam.label}
            </button>
          ))}
          <select
            aria-label="Iluminación del estudio"
            value={lightingPreset}
            onChange={(e) => setLightingPreset(e.target.value as HumanLightingPresetId)}
            className="ml-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-1.5 py-1 text-[11px] font-medium"
          >
            {LIGHTING_OPTIONS.map((l) => (
              <option key={l.id} value={l.id} className="bg-white dark:bg-slate-900">
                {l.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Compare mode badge */}
      {compareClassic && (
        <div className="fixed bottom-20 md:bottom-16 left-1/2 -translate-x-1/2 z-20 pointer-events-none rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#0f1623]/95 px-3 py-1.5 text-xs font-bold text-slate-900 dark:text-slate-100 shadow-sm">
          Izquierda: Versión Clásica · Derecha: Estándar Human Evolution V1.0
        </div>
      )}

      {/* Everyday Cinematic Demo 2.0 Control Bar */}
      {everydayCinematicActive && (
        <div
          data-testid="hs-everyday-demo-bar"
          className={`fixed z-20 ${
            isDesktop
              ? `${desktopPanelOpen ? 'left-[368px]' : 'left-4'} bottom-16 right-4`
              : 'inset-x-3 bottom-[calc(7.3rem+env(safe-area-inset-bottom))]'
          } rounded-2xl border border-orange-500/40 bg-white/95 dark:bg-[#0f1623]/95 p-2.5 shadow-lg text-slate-900 dark:text-slate-100 space-y-2`}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="hs-everyday-play"
              aria-label={everydayDemoPlaying ? 'Pausar escena cotidiana' : 'Reproducir escena cotidiana'}
              onClick={() => setEverydayDemoPlaying((p) => !p)}
              className="shrink-0 inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg bg-orange-600 text-white text-[11px] font-bold"
            >
              {everydayDemoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isDesktop && <span>{everydayDemoPlaying ? 'Pausar' : 'Reproducir'}</span>}
            </button>
            <div className="flex flex-wrap items-center gap-1 flex-1 min-w-0">
              {EVERYDAY_CINEMATIC_CHAPTERS.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  data-testid={`hs-everyday-ch-${ch.id}`}
                  onClick={() => {
                    setEverydayDemoTimeSec(ch.startSec + 0.6);
                    setEverydayScrubNonce((n) => n + 1);
                  }}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                    everydayReadout.chapterId === ch.id
                      ? 'bg-orange-600 text-white'
                      : 'border border-slate-300 dark:border-slate-700 hover:border-orange-500'
                  }`}
                >
                  {isDesktop ? ch.label : ch.label.split('.')[0]}
                </button>
              ))}
            </div>
            <span className="shrink-0 font-mono text-[10px] sm:text-[11px] font-bold">
              {everydayDemoTimeSec.toFixed(1)}s/{EVERYDAY_CINEMATIC_DURATION_SEC.toFixed(0)}s
            </span>
            <button
              type="button"
              onClick={() => setEverydayCinematicActive(false)}
              className="shrink-0 px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              Salir
            </button>
          </div>

          <input
            type="range"
            aria-label="Línea de tiempo escena cotidiana"
            min={0}
            max={EVERYDAY_CINEMATIC_DURATION_SEC}
            step={0.1}
            value={everydayDemoTimeSec}
            onChange={(e) => {
              setEverydayDemoTimeSec(parseFloat(e.target.value));
              setEverydayScrubNonce((n) => n + 1);
            }}
            className="w-full accent-orange-500 h-1.5 rounded-lg cursor-pointer"
          />

          <div className="grid grid-cols-3 gap-1.5 text-[10px]">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-2 py-1">
              <div className="font-bold text-purple-600 dark:text-purple-400">Elena</div>
              <div className="text-slate-600 dark:text-slate-300 truncate">{everydayReadout.elenaTag}</div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-2 py-1">
              <div className="font-bold text-emerald-600 dark:text-emerald-400">Daniel</div>
              <div className="text-slate-600 dark:text-slate-300 truncate">{everydayReadout.danielTag}</div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-2 py-1">
              <div className="font-bold text-sky-600 dark:text-sky-400">Pedro</div>
              <div className="text-slate-600 dark:text-slate-300 truncate">{everydayReadout.pedroTag}</div>
            </div>
          </div>
        </div>
      )}

      {/* Human Evolution 3-Actor Showcase Bar */}
      {evolutionShowcaseScene && (
        <div
          data-testid="hs-evolution-showcase-bar"
          className={`fixed z-20 ${
            isDesktop
              ? `${desktopPanelOpen ? 'left-[368px]' : 'left-4'} bottom-16 right-4`
              : 'inset-x-3 bottom-[calc(24vh+4rem+env(safe-area-inset-bottom))]'
          } rounded-2xl border border-emerald-500/40 bg-white/95 dark:bg-[#0f1623]/95 p-2.5 shadow-lg text-slate-900 dark:text-slate-100 space-y-2`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              {HUMAN_EVOLUTION_SHOWCASE_SCENES.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  data-testid={`hs-showcase-scene-${sc.id}`}
                  onClick={() => setEvolutionShowcaseScene(sc.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    evolutionShowcaseScene === sc.id
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-300 dark:border-slate-700 hover:border-emerald-500'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setEvolutionShowcaseScene(null)}
              className="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              Volver a editor
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-[10px]">
            {buildEvolutionShowcaseActors(evolutionShowcaseScene).map((act) => (
              <div
                key={act.id}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-2 py-1"
              >
                <div className="font-bold text-slate-900 dark:text-white">{act.label}</div>
                <div className="text-slate-600 dark:text-slate-400 truncate">{act.subtitle}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Status Toast */}
      {statusMessage && (
        <div className="fixed bottom-[calc(4.4rem+env(safe-area-inset-bottom))] md:bottom-16 right-4 z-30 rounded-xl border border-orange-500/40 bg-white/95 dark:bg-[#111827]/95 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 shadow-md max-w-xs flex items-center gap-2">
          <span className="flex-1">{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white font-bold"
          >
            ×
          </button>
        </div>
      )}

      {/* Desktop Left Dock OR Mobile 4-State Collapsible Sheet */}
      {isDesktop ? (
        desktopPanelOpen ? (
          <aside
            data-testid="human-studio-dock"
            className="fixed left-3 top-[calc(5.85rem+env(safe-area-inset-top))] bottom-3 w-[344px] z-20 flex flex-col rounded-2xl border border-slate-300/90 dark:border-slate-800 bg-white/95 dark:bg-[#0f1623]/95 text-slate-900 dark:text-slate-100 shadow-xl overflow-hidden"
          >
            {/* Header */}
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2.5 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">
                  Human Studio · {profile.identity.name}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  {rigStats.heightMeters.toFixed(2)} m · {rigStats.triangles.toLocaleString()} tris
                </div>
              </div>
              <div className="flex items-center gap-1">
                {onChangeExperienceMode && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeExperienceMode(experienceMode === 'pro' ? 'simple' : 'pro')
                    }
                    className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[10px] font-bold"
                  >
                    {experienceMode === 'pro' ? 'Pro' : 'Simple'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveToLibrary}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-bold"
                >
                  <Save className="w-3 h-3" />
                  <span>Guardar</span>
                </button>
                <button
                  type="button"
                  aria-label="Ocultar panel"
                  onClick={() => setDesktopPanelOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Category Tabs */}
            <div className="shrink-0 flex flex-wrap gap-1 px-2.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`hs-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                    activeTab === tab.id
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-3">{renderTabContent()}</div>
          </aside>
        ) : (
          <button
            type="button"
            onClick={() => setDesktopPanelOpen(true)}
            className="fixed left-3 bottom-4 z-20 inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-orange-600 text-white text-xs font-bold shadow-lg"
          >
            <Sliders className="w-4 h-4" />
            <span>Abrir Human Studio</span>
          </button>
        )
      ) : (
        /* Mobile 4-state bottom sheet above Unified Studio bottom nav */
        <section
          data-testid="human-studio-mobile-sheet"
          className={`fixed inset-x-0 bottom-[calc(3.65rem+env(safe-area-inset-bottom))] z-20 flex flex-col rounded-t-2xl border-t border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#0f1623]/95 text-slate-900 dark:text-slate-100 shadow-2xl transition-all duration-200 ${mobileSheetHeightClass}`}
        >
          <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() =>
                setMobileSheet((s) =>
                  s === 'cerrado'
                    ? 'medio'
                    : s === 'compacto'
                      ? 'medio'
                      : s === 'medio'
                        ? 'expandido'
                        : 'cerrado'
                )
              }
              className="flex items-center gap-2 min-h-[34px] text-left"
            >
              {mobileSheet === 'cerrado' ? (
                <ChevronUp className="w-4 h-4 text-orange-500" />
              ) : (
                <ChevronDown className="w-4 h-4 text-orange-500" />
              )}
              <span className="text-xs font-bold truncate">
                {profile.identity.shortName} · Human Studio
              </span>
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const idx = CAMERA_BUTTONS.findIndex((c) => c.id === cameraPreset);
                  const next = CAMERA_BUTTONS[(idx + 1) % CAMERA_BUTTONS.length];
                  setCameraPreset(next.id);
                  setCameraNonce((n) => n + 1);
                }}
                className="min-h-[34px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold"
              >
                Cám: {CAMERA_BUTTONS.find((c) => c.id === cameraPreset)?.label}
              </button>
              <button
                type="button"
                onClick={handleSaveToLibrary}
                className="min-h-[34px] px-2.5 rounded-lg bg-orange-600 text-white text-[11px] font-bold"
              >
                Guardar
              </button>
            </div>
          </div>

          {mobileSheet !== 'cerrado' && (
            <>
              <div className="shrink-0 flex items-center gap-1 overflow-x-auto no-scrollbar px-2.5 py-1.5 border-b border-slate-200 dark:border-slate-800">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                      activeTab === tab.id
                        ? 'bg-orange-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="flex-1 overflow-y-auto p-3">{renderTabContent()}</div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
