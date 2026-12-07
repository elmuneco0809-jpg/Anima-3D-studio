import { useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowRight,
  Clapperboard,
  Copy,
  Download,
  Film,
  FolderOpen,
  FolderPlus,
  Layers,
  Play,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Wrench,
  Edit3,
  Check,
  X,
} from 'lucide-react';
import {
  LEGACY_SECTION_MAP,
  type StudioAreaId,
  type StudioExperienceMode,
} from '../app/navigation';
import { STUDIO_VERSION, type LastWorkspaceSnapshot } from '../app/studioStore';
import {
  CINEMATIC_DEMOS,
  formatProjectDuration,
  type CinematicDemoDefinition,
  type StudioProjectRecord,
  type StudioProjectType,
} from '../projects/projectManager';
import {
  getResourceThumbnailSvgUrl,
  type StudioResourceItem,
} from './resourceCatalogIndex';
import type { PlanetDemoId } from '../planetStudio/planetTypes';

export interface InicioWorkspaceProps {
  isDesktop: boolean;
  projects: readonly StudioProjectRecord[];
  activeProjectId: string | null;
  lastWorkspace: LastWorkspaceSnapshot | null;
  favoriteResources: readonly StudioResourceItem[];
  experienceMode: StudioExperienceMode;
  onContinueLastWorkspace: () => void;
  onCreateProject: (name: string, type: StudioProjectType) => void;
  onOpenProject: (project: StudioProjectRecord) => void;
  onRenameProject: (projectId: string, newName: string) => void;
  onDuplicateProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onExportProjectJson: (project: StudioProjectRecord) => void;
  onImportProjectFile: (file: File) => void;
  onImportGlbFile: (file: File) => void;
  onImportAudioFile: (file: File) => void;
  onOpenDemo: (demo: CinematicDemoDefinition) => void;
  onOpenResource: (resource: StudioResourceItem) => void;
  onNavigateArea: (area: StudioAreaId) => void;
  onOpenFinishedCatalog: () => void;
  onOpenPlanetDemo?: (demoId: PlanetDemoId) => void;
  onOpenActionCinema?: (initialTimeSec?: number, revision?: 'revision_01' | 'original_v1') => void;
  onOpenAudioStudio?: (tab?: 'library' | 'voice' | 'music' | 'sfx' | 'mixer' | 'dialogue' | 'subtitles') => void;
  onOpenFrecuencia404?: (initialTimeSec?: number) => void;
  onOpenAlgoAprendiendo?: (initialTimeSec?: number) => void;
  onOpenUltimoTren?: (initialTimeSec?: number) => void;
  onOpenSaltoMirador?: (initialTimeSec?: number) => void;
  onOpenVoiceStudio?: () => void;
  onOpenMusicStudio?: () => void;
}

const PROJECT_TYPE_OPTIONS: { id: StudioProjectType; label: string; hint: string }[] = [
  { id: 'escena_3d', label: 'Escena 3D (Casa / Tren / Historia)', hint: 'Motor Pedro 3D' },
  { id: 'video_studio', label: 'Video Studio por tomas', hint: 'Cámara clave + Audio' },
  { id: 'narrativa_urbana', label: 'Narrativa Urbana 3D', hint: 'Ciudad + Diálogos' },
  { id: 'micro_mundo', label: 'Micro Mundo (escala 5 mm)', hint: 'Jardín / Hormiguero' },
  { id: 'subtitulos', label: 'Subtítulos dinámicos ANIMA', hint: 'SRT / ASS / Video' },
  { id: 'personaje', label: 'Personaje personalizado', hint: 'Creador humano' },
];

export default function InicioWorkspace({
  isDesktop,
  projects,
  activeProjectId,
  lastWorkspace,
  favoriteResources,
  experienceMode,
  onContinueLastWorkspace,
  onCreateProject,
  onOpenProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onExportProjectJson,
  onImportProjectFile,
  onImportGlbFile,
  onImportAudioFile,
  onOpenDemo,
  onOpenResource,
  onNavigateArea,
  onOpenFinishedCatalog,
  onOpenPlanetDemo,
  onOpenActionCinema,
  onOpenAudioStudio,
  onOpenFrecuencia404,
  onOpenAlgoAprendiendo,
  onOpenUltimoTren,
  onOpenSaltoMirador,
  onOpenVoiceStudio,
  onOpenMusicStudio,
}: InicioWorkspaceProps) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<StudioProjectType>('video_studio');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const projectInputRef = useRef<HTMLInputElement | null>(null);
  const glbInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const handleProjectFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onImportProjectFile(file);
  };

  const handleGlbFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onImportGlbFile(file);
  };

  const handleAudioFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onImportAudioFile(file);
  };

  const submitCreate = () => {
    onCreateProject(newName.trim() || 'Nuevo proyecto 3D', newType);
    setNewName('');
    setCreating(false);
  };

  return (
    <div
      data-testid="workspace-inicio"
      className={`fixed inset-x-0 top-[calc(3rem+env(safe-area-inset-top))] ${
        isDesktop ? 'bottom-0' : 'bottom-[calc(3.65rem+env(safe-area-inset-bottom))]'
      } z-30 overflow-y-auto overscroll-contain bg-[#f4f6f9] dark:bg-[#090d14] text-slate-900 dark:text-slate-100`}
    >
      <input
        ref={projectInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleProjectFileChange}
        className="sr-only"
      />
      <input
        ref={glbInputRef}
        type="file"
        accept=".glb,.gltf"
        onChange={handleGlbFileChange}
        className="sr-only"
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        onChange={handleAudioFileChange}
        className="sr-only"
      />

      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7 space-y-7">
        {/* Hero & Primary Actions */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-orange-600 dark:text-orange-400">
                Visualizador 3D de Pedro · Unified Studio
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                Estudio unificado de personajes, escenarios y producción cinematográfica
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Todas tus herramientas —elenco, animales, artrópodos, criaturas, anatomía, Narrativa Urbana, Micro Mundo, Video Studio y Subtítulos— organizadas en cinco áreas coherentes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {lastWorkspace && (
                <button
                  type="button"
                  data-testid="inicio-continue-btn"
                  onClick={onContinueLastWorkspace}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors"
                >
                  <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Continuar ({LEGACY_SECTION_MAP[lastWorkspace.section]?.legacyLabel ?? 'Último'})
                  </span>
                </button>
              )}
              <button
                type="button"
                data-testid="inicio-create-project-btn"
                onClick={() => setCreating((v) => !v)}
                className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                  lastWorkspace
                    ? 'border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-orange-500/70'
                    : 'bg-orange-600 hover:bg-orange-500 text-white'
                }`}
              >
                <FolderPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Crear proyecto</span>
              </button>
              <button
                type="button"
                onClick={() => projectInputRef.current?.click()}
                className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-sky-500/70 text-xs sm:text-sm font-semibold transition-colors"
              >
                <FolderOpen className="w-4 h-4 text-sky-500 shrink-0" aria-hidden="true" />
                <span>Abrir JSON</span>
              </button>
            </div>
          </div>

          {creating && (
            <div
              data-testid="create-project-form"
              className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
            >
              <div className="md:col-span-5">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nombre del proyecto
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ej. Escena nocturna con Pedro"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm focus:outline-none focus:border-orange-500"
                />
              </div>
              <div className="md:col-span-5">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Plantilla / Motor inicial
                </label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as StudioProjectType)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm focus:outline-none focus:border-orange-500"
                >
                  {PROJECT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label} — {opt.hint}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2 flex gap-2">
                <button
                  type="button"
                  data-testid="confirm-create-project-btn"
                  onClick={submitCreate}
                  className="flex-1 min-h-[44px] rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold px-3"
                >
                  Crear
                </button>
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  aria-label="Cancelar"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Quick Access Grid */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => onNavigateArea('recursos')}
            className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 text-left hover:border-orange-500/70 transition-colors"
          >
            <Layers className="w-5 h-5 text-orange-500" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold">Biblioteca de Recursos</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Humanos, animales, insectos, criaturas y escenarios
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigateArea('taller')}
            className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 text-left hover:border-orange-500/70 transition-colors"
          >
            <Wrench className="w-5 h-5 text-emerald-500" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold">Taller de Creación</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Personalización contextual, vestidor, voz y anatomía
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigateArea('estudio')}
            className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 text-left hover:border-orange-500/70 transition-colors"
          >
            <Clapperboard className="w-5 h-5 text-sky-500" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold">Estudio Cinematográfico</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Video Studio, Narrativa Urbana, Micro Mundo y Subtítulos
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigateArea('exportar')}
            className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 text-left hover:border-orange-500/70 transition-colors"
          >
            <Download className="w-5 h-5 text-amber-500" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold">Centro de Exportación</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Video 9:16, capturas PNG, GLB, subtítulos y ANIMA
              </p>
            </div>
          </button>
        </section>

        {/* Cinematic Demos */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold">Demostraciones cinematográficas</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Proyectos editables de Archivo Insólito organizados en sus motores nativos.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenFinishedCatalog}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-sky-500 transition-colors"
            >
              <Film className="w-3.5 h-3.5 text-sky-500" aria-hidden="true" />
              <span>Descargas MP4 / ZIP</span>
            </button>
          </div>

          {onOpenSaltoMirador && (
            <div
              data-testid="inicio-salto-mirador-card"
              className="rounded-2xl border-2 border-orange-500/55 bg-white dark:bg-[#14101c] p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-orange-600 dark:text-orange-400">
                    ESTRENO · Humanos Estilizados Rediseñados + 8 Animaciones Complejas · Episodio 60 s
                  </p>
                  <h3 className="text-base font-bold tracking-tight">
                    «Salto en el Mirador» (60 s) · Elena & Daniel
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                    Nuevos rostros expresivos con ojos de doble brillo, gestos Alegre (^ ^) y Sorpresa (O), cabello esculpido y animaciones complejas: salto parkour, escalada de plataforma, inspección de rodilla, empuje cooperativo, lanzamiento y atrapada en el aire con IK y celebración choca esos cinco.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="inicio-open-salto-mirador-btn"
                    onClick={() => onOpenSaltoMirador(0)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ver episodio (60 s)</span>
                  </button>
                  <button
                    type="button"
                    data-testid="inicio-open-salto-mirador-vault-btn"
                    onClick={() => onOpenSaltoMirador(6.9)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-violet-500/50 bg-violet-500/15 hover:bg-violet-500 hover:text-white text-violet-700 dark:text-violet-200 text-xs font-bold transition-colors"
                  >
                    <span>Salto Parkour (6.9 s)</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {onOpenUltimoTren && (
            <div
              data-testid="inicio-ultimo-tren-card"
              className="rounded-2xl border border-amber-500/45 bg-white dark:bg-[#0d1422] p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-600 dark:text-amber-400">
                    NUEVO · Humanos Low-Poly Realistas + Animación Biomecánica · Episodio 60 s
                  </p>
                  <h3 className="text-base font-bold tracking-tight">
                    «Último Tren a las 00:04» (60 s) · Elena & Daniel
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                    Nuevas proporciones realistas de 7.4 cabezas, facetas craneofaciales, ojos con iris procedural, telas tejidas, marcha biomecánica con péndulo de muñeca, entrega IK del maletín y llegada del Expreso Norte bajo lluvia nocturna.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="inicio-open-ultimo-tren-btn"
                    onClick={() => onOpenUltimoTren(0)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ver episodio (60 s)</span>
                  </button>
                  <button
                    type="button"
                    data-testid="inicio-open-ultimo-tren-train-btn"
                    onClick={() => onOpenUltimoTren(50.5)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500 hover:text-slate-950 text-sky-700 dark:text-sky-200 text-xs font-bold transition-colors"
                  >
                    <span>Llegada del tren (50 s)</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {onOpenAlgoAprendiendo && (
            <div
              data-testid="inicio-algo-aprendiendo-card"
              className="rounded-2xl border border-rose-500/45 bg-white dark:bg-[#140d13] p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-rose-600 dark:text-rose-400">
                    VOICE STUDIO V1.0 · Human & Creature Performance + Corto de Terror Psicológico
                  </p>
                  <h3 className="text-base font-bold tracking-tight">
                    «Algo está aprendiendo a ser humano» (78 s) · Elena & ENTIDAD-01
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                    Motor vocal dual: Human Voice Engine con identidades permanentes (Elena, Daniel, Pedro, Mateo) + Creature Voice Engine (ENTIDAD-01 preservada y 8 presets con 11 controles DSP). Sin narrador externo y con reflejo anómalo 3D en el espejo.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="inicio-open-algo-aprendiendo-btn"
                    onClick={() => onOpenAlgoAprendiendo(0)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ver corto (78 s)</span>
                  </button>
                  <button
                    type="button"
                    data-testid="inicio-open-algo-mirror-btn"
                    onClick={() => onOpenAlgoAprendiendo(62.4)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-rose-500/50 bg-rose-500/15 hover:bg-rose-600 hover:text-white text-rose-700 dark:text-rose-200 text-xs font-bold transition-colors"
                  >
                    <span>Espejo anómalo (62 s)</span>
                  </button>
                  {onOpenAudioStudio && (
                    <button
                      type="button"
                      onClick={() => onOpenAudioStudio('voice')}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-amber-500/45 bg-amber-500/10 hover:bg-amber-500 hover:text-slate-950 text-amber-700 dark:text-amber-200 text-xs font-bold transition-colors"
                    >
                      <span>Voice Studio Dual</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {(onOpenAudioStudio || onOpenFrecuencia404) && (
            <div
              data-testid="inicio-audio-studio-card"
              className="rounded-2xl border border-violet-500/45 bg-white dark:bg-[#10121e] p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-violet-600 dark:text-violet-400">
                    AUDIO STUDIO 2.0 · Ecosistema de Producción Sonora + Corto Demostrativo
                  </p>
                  <h3 className="text-base font-bold tracking-tight">
                    AUDIO STUDIO 2.0 & «Frecuencia 404: El Inventario Nocturno» (82 s)
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                    Seis estudios independientes con Biblioteca Universal e intercambio ANIMA 3D Studio: Voice Studio (8 categorías + DSP), Music Studio (10 géneros + 5 fases), Sound FX Studio (17 categorías + capas), Audio Mixer multipista, Dialogue Studio y Subtitle Studio.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onOpenAudioStudio && (
                    <button
                      type="button"
                      data-testid="inicio-open-audio-studio-btn"
                      onClick={() => onOpenAudioStudio('library')}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition-colors"
                    >
                      <span>Abrir AUDIO STUDIO 2.0</span>
                    </button>
                  )}
                  {onOpenFrecuencia404 && (
                    <button
                      type="button"
                      data-testid="inicio-open-frecuencia-404-btn"
                      onClick={() => onOpenFrecuencia404(26.5)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl border border-violet-500/50 bg-violet-500/15 hover:bg-violet-600 hover:text-white text-violet-700 dark:text-violet-200 text-xs font-bold transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ver corto «Frecuencia 404»</span>
                    </button>
                  )}
                </div>
              </div>
              {onOpenAudioStudio && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {(
                    [
                      ['voice', 'Voice Studio', '8 categorías + DSP'],
                      ['music', 'Music Studio', '10 géneros · 5 fases'],
                      ['sfx', 'Sound FX Studio', '17 categorías · capas'],
                      ['mixer', 'Audio Mixer', 'Multipista + WAV/MP3'],
                      ['dialogue', 'Dialogue Studio', 'Rostro + cuerpo 3D'],
                      ['subtitles', 'Subtitle Studio', 'SRT / VTT / ASS'],
                    ] as const
                  ).map(([tabId, title, sub]) => (
                    <button
                      key={tabId}
                      type="button"
                      data-testid={`inicio-audio-tab-${tabId}`}
                      onClick={() => onOpenAudioStudio(tabId)}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 hover:border-violet-500 p-2.5 text-left transition-colors"
                    >
                      <p className="text-xs font-bold truncate">{title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{sub}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {onOpenActionCinema && (
            <div
              data-testid="inicio-ultimo-golpe-card"
              className="rounded-2xl border border-amber-500/45 bg-white dark:bg-[#12100d] p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-600 dark:text-amber-400">
                    Producción 01 — Revisión 01 · Audio, Animación y Exportación
                  </p>
                  <h3 className="text-base font-bold tracking-tight">
                    «El último golpe» — Revisión 01 (102 s) + Comparación v1.0
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                    Voice Engine 1.1 con pronunciación ES-LA y laboratorio AFI, Music Engine 1.1 de 9 instrumentos virtuales, transiciones suaves, 21 cámaras auditadas y panel persistente de descarga de video.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="inicio-open-ultimo-golpe-btn"
                    onClick={() => onOpenActionCinema(0, 'revision_01')}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Abrir Revisión 01</span>
                  </button>
                  <button
                    type="button"
                    data-testid="inicio-open-ultimo-golpe-v1-btn"
                    onClick={() => onOpenActionCinema(0, 'original_v1')}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-slate-500 text-xs font-semibold transition-colors"
                  >
                    <span>Original v1.0</span>
                  </button>
                  {onOpenVoiceStudio && (
                    <button
                      type="button"
                      data-testid="inicio-open-voice-studio-btn"
                      onClick={onOpenVoiceStudio}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-amber-500 text-xs font-semibold transition-colors"
                    >
                      <span>Voice Studio 1.1</span>
                    </button>
                  )}
                  {onOpenMusicStudio && (
                    <button
                      type="button"
                      data-testid="inicio-open-music-studio-btn"
                      onClick={onOpenMusicStudio}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500 hover:text-slate-950 text-xs font-semibold transition-colors"
                    >
                      <span>Music Studio 1.1</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                {(
                  [
                    [0, 'Escena 01 · Confrontación', 'Chamarra en caja · 0–24 s'],
                    [26, 'Escena 02 · Combate', 'Coreografía cuerpo completo · 24–48 s'],
                    [50, 'Escena 03 · Física', 'Derribo de cajas y caída · 48–70 s'],
                    [88, 'Escena 05 · Tacos', 'Giro cómico y salida · 84–102 s'],
                  ] as const
                ).map(([sec, title, sub]) => (
                  <button
                    key={sec}
                    type="button"
                    data-testid={`inicio-ultimo-golpe-scene-${sec}`}
                    onClick={() => onOpenActionCinema(sec)}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 hover:border-amber-500 p-2.5 text-left transition-colors"
                  >
                    <p className="text-xs font-bold truncate">{title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{sub}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {CINEMATIC_DEMOS.map((demo) => (
              <article
                key={demo.id}
                data-testid={`demo-card-${demo.demoKey}`}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                    <span>{demo.aspectRatio} · {formatProjectDuration(demo.durationSec)}</span>
                    <span style={{ color: demo.accentColor }} className="font-semibold uppercase">
                      {demo.engine}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold leading-snug">{demo.title}</h3>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {demo.subtitle}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {demo.summary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenDemo(demo)}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-orange-600 dark:hover:bg-orange-600 text-white text-xs font-semibold transition-colors"
                >
                  <span>Abrir proyecto editable</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>

          {onOpenPlanetDemo && (
            <div className="rounded-2xl border border-sky-500/35 bg-white dark:bg-[#0d1424] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                    Expansión 01/08 · Physics & World Simulation
                  </p>
                  <h3 className="text-sm font-bold">
                    Planet Studio v1.0 — Planetas, Órbitas, Gravedad e Inercia
                  </h3>
                </div>
                <button
                  type="button"
                  data-testid="inicio-open-planet-studio-btn"
                  onClick={() => onOpenPlanetDemo('demo_01_tierra_cinematografica')}
                  className="self-start sm:self-auto min-h-[36px] px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
                >
                  Abrir Planet Studio
                </button>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                {(
                  [
                    ['demo_01_tierra_cinematografica', 'DEMO 01 · Tierra 3D', 'Earth Studio por capas'],
                    ['demo_03_sistema_solar', 'DEMO 03 · Sistema Solar', 'Órbitas keplerianas'],
                    ['demo_06_saturno_anillos', 'DEMO 06 · Saturno', 'Anillos y lunas'],
                    ['demo_08_tierra_deja_de_girar', 'DEMO 08 · Tierra sin giro', 'Prioritario Archivo Insólito'],
                  ] as const
                ).map(([id, title, sub]) => (
                  <button
                    key={id}
                    type="button"
                    data-testid={`inicio-planet-demo-${id}`}
                    onClick={() => onOpenPlanetDemo(id)}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 hover:border-sky-500 p-2.5 text-left transition-colors"
                  >
                    <p className="text-xs font-bold truncate">{title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{sub}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Recent Projects & File Import */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-bold">
                Proyectos recientes ({projects.length})
              </h2>
            </div>

            {projects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2">
                <p className="text-sm font-semibold">Aún no tienes proyectos guardados aquí</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Crea un proyecto nuevo, abre una demostración cinematográfica o importa un archivo JSON existente.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {projects.map((proj) => {
                  const isActive = proj.id === activeProjectId;
                  const isRenaming = renamingId === proj.id;
                  const isDeleting = confirmDeleteId === proj.id;
                  return (
                    <div
                      key={proj.id}
                      data-testid={`project-row-${proj.id}`}
                      className={`rounded-xl border p-3.5 bg-white dark:bg-[#111827] flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isActive
                          ? 'border-orange-500/70'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        {isRenaming ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={renameText}
                              onChange={(e) => setRenameText(e.target.value)}
                              className="flex-1 min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs"
                            />
                            <button
                              type="button"
                              aria-label="Guardar nombre"
                              onClick={() => {
                                onRenameProject(proj.id, renameText);
                                setRenamingId(null);
                              }}
                              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-emerald-600 text-white"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label="Cancelar renombrado"
                              onClick={() => setRenamingId(null)}
                              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-bold truncate">{proj.name}</p>
                              <span className="text-[10px] font-mono-tabular uppercase text-slate-500 dark:text-slate-400 shrink-0">
                                {proj.engine}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {proj.description} · {formatProjectDuration(proj.durationSec)}
                            </p>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onOpenProject(proj)}
                          className="min-h-[38px] px-3 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold"
                        >
                          Abrir
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(proj.id);
                            setRenameText(proj.name);
                          }}
                          aria-label="Renombrar proyecto"
                          title="Renombrar"
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateProject(proj.id)}
                          aria-label="Duplicar proyecto"
                          title="Duplicar"
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onExportProjectJson(proj)}
                          aria-label="Exportar proyecto JSON"
                          title="Exportar JSON"
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        {isDeleting ? (
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteProject(proj.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[38px] px-2.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                          >
                            Confirmar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(proj.id)}
                            aria-label="Eliminar proyecto"
                            title="Eliminar"
                            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-red-500 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Import Files & Version Info */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2.5">
              <h2 className="text-sm font-bold">Importar archivos</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Carga recursos externos directamente en el módulo compatible.
              </p>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => glbInputRef.current?.click()}
                  className="w-full flex items-center justify-between min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-orange-500/70 text-xs font-semibold"
                >
                  <span className="inline-flex items-center gap-2">
                    <Upload className="w-4 h-4 text-orange-500" aria-hidden="true" />
                    Modelo 3D (.glb / .gltf)
                  </span>
                  <span className="font-mono-tabular text-[10px] text-slate-500">Visor Pedro</span>
                </button>
                <button
                  type="button"
                  onClick={() => projectInputRef.current?.click()}
                  className="w-full flex items-center justify-between min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-sky-500/70 text-xs font-semibold"
                >
                  <span className="inline-flex items-center gap-2">
                    <FolderOpen className="w-4 h-4 text-sky-500" aria-hidden="true" />
                    Proyecto o guion (.json)
                  </span>
                  <span className="font-mono-tabular text-[10px] text-slate-500">Estudio</span>
                </button>
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="w-full flex items-center justify-between min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-500/70 text-xs font-semibold"
                >
                  <span className="inline-flex items-center gap-2">
                    <Upload className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                    Audio de voz o música (.mp3 / .wav)
                  </span>
                  <span className="font-mono-tabular text-[10px] text-slate-500">Voz / Video</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5 text-orange-500" aria-hidden="true" />
                <span>Información de versión</span>
              </div>
              <p className="font-mono-tabular text-xs text-slate-600 dark:text-slate-300">
                {STUDIO_VERSION}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Modo activo: <strong className="text-slate-800 dark:text-slate-200">{experienceMode === 'pro' ? 'Profesional' : 'Simple'}</strong>. Todas las 18 secciones históricas y proyectos previos se conservan íntegros y compatibles con ANIMA 3D Studio.
              </p>
            </div>
          </div>
        </section>

        {/* Favorite Resources */}
        {favoriteResources.length > 0 && (
          <section className="space-y-3 pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Star className="w-4 h-4 text-amber-500 fill-amber-500" aria-hidden="true" />
                <h2 className="text-sm sm:text-base font-bold">Recursos favoritos</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateArea('recursos')}
                className="text-xs font-semibold text-orange-600 dark:text-orange-400 hover:underline"
              >
                Ver biblioteca completa
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {favoriteResources.slice(0, 5).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenResource(item)}
                  className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden text-left hover:border-orange-500/70 transition-colors"
                >
                  <img
                    src={getResourceThumbnailSvgUrl(item)}
                    alt={item.name}
                    loading="lazy"
                    className="w-full aspect-video object-cover"
                  />
                  <div className="p-2.5">
                    <p className="text-xs font-bold truncate group-hover:text-orange-500 transition-colors">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.subcategory}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
