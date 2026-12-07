import { useState } from 'react';
import {
  Captions,
  Clapperboard,
  Film,
  Landmark,
  Library,
  Microscope,
  Music,
  Volume2,
  X,
} from 'lucide-react';
import {
  getEstudioTabsForMode,
  type EstudioSubTabId,
  type StudioEngineId,
  type StudioExperienceMode,
} from '../app/navigation';
import type { ViewerSection } from '../components/PedroViewport';
import { ENGINE_CAPABILITIES } from '../engines/engineAdapters';

export interface EstudioWorkspaceBarProps {
  activeSection: ViewerSection;
  activeEngine: StudioEngineId;
  activeSubTab: EstudioSubTabId;
  experienceMode: StudioExperienceMode;
  audioLabel: string | null;
  audioPlaying: boolean;
  onSelectSubTab: (tab: EstudioSubTabId) => void;
  onSelectEngineSection: (section: ViewerSection) => void;
  onLoadProceduralMusic: () => void;
  onLoadDemoVoice: () => void;
  onToggleAudioPlay: () => void;
  onOpenVoiceSync: () => void;
  onOpenSubtitles: () => void;
  isFilmotecaActive?: boolean;
  isActionCinemaActive?: boolean;
  isFrecuencia404Active?: boolean;
  isAlgoAprendiendoActive?: boolean;
  /** INF3.0 #9: cualquier producción cinematográfica activa (incluye Último Tren y Salto al Mirador). */
  isCinemaProductionActive?: boolean;
  onOpenFilmoteca?: () => void;
  onOpenActionCinema?: () => void;
  onOpenFrecuencia404?: () => void;
  onOpenAlgoAprendiendo?: () => void;
  onOpenAudioStudio?: () => void;
  onOpenVoiceStudio?: () => void;
  onOpenMusicStudio?: () => void;
}

const ENGINE_SWITCHERS: {
  id: StudioEngineId;
  section: ViewerSection;
  label: string;
  shortLabel: string;
  icon: typeof Film;
}[] = [
  { id: 'pedro', section: 'video', label: 'Video Studio', shortLabel: 'Video', icon: Film },
  { id: 'urban', section: 'narrativa', label: 'Narrativa Urbana', shortLabel: 'Urbano', icon: Clapperboard },
  { id: 'micro', section: 'micro', label: 'Micro Mundo', shortLabel: 'Micro', icon: Microscope },
  { id: 'subtitles', section: 'subtitulos', label: 'Subtítulos ANIMA', shortLabel: 'Subtítulos', icon: Captions },
];

export default function EstudioWorkspaceBar({
  activeSection,
  activeEngine,
  activeSubTab,
  experienceMode,
  audioLabel,
  audioPlaying,
  onSelectSubTab,
  onSelectEngineSection,
  onLoadProceduralMusic,
  onLoadDemoVoice,
  onToggleAudioPlay,
  onOpenVoiceSync,
  onOpenSubtitles,
  isFilmotecaActive = false,
  isActionCinemaActive = false,
  isFrecuencia404Active = false,
  isAlgoAprendiendoActive = false,
  isCinemaProductionActive = false,
  onOpenFilmoteca,
  onOpenAudioStudio,
}: EstudioWorkspaceBarProps) {
  const [audioHubOpen, setAudioHubOpen] = useState(false);
  const tabs = getEstudioTabsForMode(experienceMode);
  const engineMeta = ENGINE_CAPABILITIES[activeEngine];

  const isOverlayCinemaOrLibrary =
    isFilmotecaActive ||
    isCinemaProductionActive ||
    isActionCinemaActive ||
    isFrecuencia404Active ||
    isAlgoAprendiendoActive;

  return (
    <>
      <div
        data-testid="estudio-context-bar"
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="pointer-events-auto fixed inset-x-0 top-[calc(3rem+env(safe-area-inset-top))] z-30 border-b border-slate-200/80 dark:border-slate-800/90 bg-white/90 dark:bg-[#111827]/92 backdrop-blur-md px-3 py-1.5"
      >
        <div className="mx-auto max-w-6xl flex items-center gap-2 overflow-x-auto touch-pan-x no-scrollbar">
          {/* Active Engine Switcher + Scalable Filmoteca Entry */}
          <div className="inline-flex items-center gap-1 pr-2 border-r border-slate-200 dark:border-slate-800 shrink-0">
            {/* Filmoteca PRIMERO: en móvil la barra se desliza de lado y lo que queda a la derecha no se ve (en iPhone
                el botón quedaba fuera de pantalla y las producciones —Plática, Voz Viva…— parecían no existir). */}
            {onOpenFilmoteca && (
              <button
                type="button"
                data-testid="estudio-open-filmoteca-btn"
                aria-pressed={isFilmotecaActive}
                onClick={onOpenFilmoteca}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                  isFilmotecaActive
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-amber-500/15 border border-amber-500/45 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-slate-950'
                }`}
              >
                <Library className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Filmoteca</span>
              </button>
            )}
            {ENGINE_SWITCHERS.map((eng) => {
              const Icon = eng.icon;
              // CRITICAL: Never highlight Video/Historia when Filmoteca or a short film overlay is active
              const isCurrent =
                !isOverlayCinemaOrLibrary &&
                activeEngine === eng.id &&
                (eng.id !== 'pedro' ||
                  activeSection === 'video' ||
                  activeSection === 'casa' ||
                  activeSection === 'personajes');
              return (
                <button
                  key={eng.id}
                  type="button"
                  data-testid={`estudio-engine-${eng.id}`}
                  aria-pressed={isCurrent}
                  onClick={() => onSelectEngineSection(eng.section)}
                  className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    isCurrent
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{eng.shortLabel}</span>
                </button>
              );
            })}
            <button
              type="button"
              data-testid="estudio-engine-historia"
              aria-pressed={!isOverlayCinemaOrLibrary && activeSection === 'historia'}
              onClick={() => onSelectEngineSection('historia')}
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                !isOverlayCinemaOrLibrary && activeSection === 'historia'
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Landmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Historia</span>
            </button>
          </div>

          {/* Production Sub-tabs */}
          <div className="inline-flex items-center gap-1 shrink-0">
            {tabs.map((tab) => {
              const active = !isOverlayCinemaOrLibrary && activeSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`estudio-tab-${tab.id}`}
                  aria-pressed={active}
                  onClick={() => {
                    if (tab.id === 'audio') {
                      setAudioHubOpen((v) => !v);
                    }
                    onSelectSubTab(tab.id);
                  }}
                  className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Contextual Audio & Post-production Hub */}
      {audioHubOpen && (
        <aside
          data-testid="estudio-audio-hub"
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed right-3 top-[6.5rem] z-40 w-[min(340px,92vw)] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/[0.97] dark:bg-[#111827]/[0.97] text-slate-900 dark:text-slate-100 shadow-2xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-orange-500" aria-hidden="true" />
              <h3 className="text-xs font-bold uppercase tracking-wider">Centro de Audio</h3>
            </div>
            <button
              type="button"
              onClick={() => setAudioHubOpen(false)}
              aria-label="Cerrar centro de audio"
              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="rounded-xl bg-slate-100/80 dark:bg-slate-900 p-2.5 text-xs space-y-1">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Pista activa</p>
            <p className="font-semibold truncate">{audioLabel || 'Sin pista de audio cargada'}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Línea temporal: {engineMeta.timelineFormatLabel}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onLoadProceduralMusic}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-orange-500 text-xs font-semibold"
            >
              <Music className="w-3.5 h-3.5 text-orange-500" aria-hidden="true" />
              <span>Música 15 s</span>
            </button>
            <button
              type="button"
              onClick={onLoadDemoVoice}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-sky-500 text-xs font-semibold"
            >
              <Volume2 className="w-3.5 h-3.5 text-sky-500" aria-hidden="true" />
              <span>Voz demo</span>
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            {audioLabel && (
              <button
                type="button"
                onClick={onToggleAudioPlay}
                className="w-full min-h-[40px] rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold"
              >
                {audioPlaying ? 'Pausar reproducción de audio' : 'Reproducir pista activa'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setAudioHubOpen(false);
                onOpenVoiceSync();
              }}
              className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-orange-500"
            >
              Sincronización labial con Pedro
            </button>
            {onOpenAudioStudio && (
              <button
                type="button"
                onClick={() => {
                  setAudioHubOpen(false);
                  onOpenAudioStudio();
                }}
                className="w-full min-h-[40px] rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition-colors"
              >
                Abrir AUDIO STUDIO 2.0 (6 estudios)
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setAudioHubOpen(false);
                onOpenSubtitles();
              }}
              className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-sky-500"
            >
              Pasar a ANIMA Subtitle Studio
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
