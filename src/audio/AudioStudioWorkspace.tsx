/**
 * AUDIO STUDIO 2.0 — UNIFIED AUDIO ECOSYSTEM (FER STUDIOS / Pedro Unified Studio)
 *
 * Espacio unificado dentro de Taller que integra de manera independiente y reutilizable
 * los 6 estudios de producción sonora + Biblioteca Universal + Intercambio ANIMA 3D Studio
 * + acceso directo al Cortometraje Demostrativo Original («Frecuencia 404»).
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Film,
  FolderOpen,
  MessageSquare,
  Mic,
  Music,
  Package,
  Play,
  Search,
  Sliders,
  Square,
  Star,
  Subtitles,
  Trash2,
  Zap,
} from 'lucide-react';
import { VoiceStudioWorkspace } from './VoiceStudioWorkspace';
import { MusicStudioWorkspace } from './MusicStudioWorkspace';
import { SoundFxStudioWorkspace } from './SoundFxStudioWorkspace';
import { AudioMixerWorkspace } from './AudioMixerWorkspace';
import { DialogueStudioWorkspace } from './DialogueStudioWorkspace';
import AnimaSubtitleStudio from '../components/subtitles/AnimaSubtitleStudio';
import {
  AUDIO_LIBRARY_CATEGORIES,
  consumeAudioStudioHandoff,
  deleteAudioLibraryAsset,
  downloadAudioBlob,
  downloadJsonFile,
  ensureAssetWavBlob,
  exportAudioAssetForAnima,
  exportAudioProductionBundleForAnima,
  setAudioStudioHandoff,
  toggleAudioLibraryFavorite,
  useAudioLibrary,
  type AudioLibraryAsset,
  type AudioLibraryCategory,
  type AudioSubtitleCueRef,
} from './audioLibrary';
import { getAllVoiceProfiles } from './voiceEngine';

export type AudioStudioTabId =
  | 'library'
  | 'voice'
  | 'music'
  | 'sfx'
  | 'mixer'
  | 'dialogue'
  | 'subtitles';

export interface AudioStudioWorkspaceProps {
  initialTab?: AudioStudioTabId;
  onBack?: () => void;
  onOpenDemoShortFilm?: () => void;
  onOpenHorrorShortFilm?: () => void;
}

const AUDIO_STUDIO_TABS: readonly {
  id: AudioStudioTabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  description: string;
}[] = [
  {
    id: 'library',
    label: 'Inicio y Biblioteca',
    shortLabel: 'Biblioteca',
    icon: FolderOpen,
    accent: 'text-amber-300',
    description: 'Recursos compartidos, buscador, favoritos y exportación ANIMA.',
  },
  {
    id: 'voice',
    label: 'Voice Studio',
    shortLabel: 'Voice',
    icon: Mic,
    accent: 'text-amber-400',
    description: '8 categorías vocales, ENTIDAD-01, efectos DSP y Laboratorio A/B.',
  },
  {
    id: 'music',
    label: 'Music Studio',
    shortLabel: 'Music',
    icon: Music,
    accent: 'text-sky-400',
    description: '10 presets cinematográficos, 10 instrumentos, escalas y fases.',
  },
  {
    id: 'sfx',
    label: 'Sound FX Studio',
    shortLabel: 'Sound FX',
    icon: Zap,
    accent: 'text-emerald-400',
    description: '17 categorías SFX, variantes orgánicas y capas compuestas.',
  },
  {
    id: 'mixer',
    label: 'Audio Mixer',
    shortLabel: 'Mixer',
    icon: Sliders,
    accent: 'text-violet-400',
    description: 'Multipista independiente, importación WAV/MP3 (ElevenLabs/Lyria), EQ y stems.',
  },
  {
    id: 'dialogue',
    label: 'Dialogue Studio',
    shortLabel: 'Dialogue',
    icon: MessageSquare,
    accent: 'text-rose-400',
    description: 'Conversaciones multipersonaje con rostro y cuerpo sincronizados.',
  },
  {
    id: 'subtitles',
    label: 'Subtitle Studio',
    shortLabel: 'Subtítulos',
    icon: Subtitles,
    accent: 'text-cyan-400',
    description: 'Edición de tiempos, 16:9 / 9:16, estilos cinematográficos y SRT/VTT/ASS.',
  },
];

export const AudioStudioWorkspace: React.FC<AudioStudioWorkspaceProps> = ({
  initialTab = 'library',
  onBack,
  onOpenDemoShortFilm,
  onOpenHorrorShortFilm,
}) => {
  const [activeTab, setActiveTab] = useState<AudioStudioTabId>(initialTab);
  const [libCategory, setLibCategory] = useState<AudioLibraryCategory | 'todos'>('todos');
  const [libSearch, setLibSearch] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [playingAssetId, setPlayingAssetId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [subtitleExternalImport, setSubtitleExternalImport] = useState<{
    title: string;
    cues: AudioSubtitleCueRef[];
    importedAt: number;
  } | null>(null);
  const [libNotice, setLibNotice] = useState<string>(
    'Biblioteca Universal compartida entre los 6 estudios y lista para intercambio con ANIMA 3D Studio.'
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const allAssets = useAudioLibrary();
  const filteredAssets = useAudioLibrary({
    category: libCategory,
    search: libSearch,
    favoritesOnly,
  });

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Whenever switching to Subtitle Studio, consume any pending handoff from Voice / Dialogue Studio
  useEffect(() => {
    if (activeTab !== 'subtitles') return;
    const handoff = consumeAudioStudioHandoff('subtitle_studio');
    if (handoff && handoff.subtitleCues && handoff.subtitleCues.length > 0) {
      setSubtitleExternalImport({
        title: handoff.title || 'Subtítulos desde Audio Studio 2.0',
        cues: handoff.subtitleCues,
        importedAt: handoff.createdAt,
      });
    }
  }, [activeTab]);

  const countsByCategory = useMemo(() => {
    const map: Record<string, number> = { todos: allAssets.length };
    for (const asset of allAssets) {
      map[asset.category] = (map[asset.category] ?? 0) + 1;
    }
    return map;
  }, [allAssets]);

  const handlePlayAsset = (asset: AudioLibraryAsset) => {
    if (playingAssetId === asset.id && audioRef.current) {
      audioRef.current.pause();
      setPlayingAssetId(null);
      return;
    }
    const blob = ensureAssetWavBlob(asset.id);
    if (!blob) {
      setLibNotice(
        `«${asset.name}» conserva sus parámetros guardados; ábrelo en su estudio para regenerar el WAV en esta sesión.`
      );
      return;
    }
    const nextUrl = URL.createObjectURL(blob);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextUrl;
    });
    if (audioRef.current) {
      audioRef.current.src = nextUrl;
      audioRef.current
        .play()
        .then(() => setPlayingAssetId(asset.id))
        .catch(() => {});
    }
  };

  const handleExportFullAnimaBundle = () => {
    const totalDur = allAssets.reduce((sum, a) => sum + a.durationSec, 0);
    const bundle = exportAudioProductionBundleForAnima({
      projectTitle: 'Paquete Sonoro — Audio Studio 2.0',
      projectSummary:
        'Recursos de voz, música, SFX, ambientes, mezclas, diálogos y subtítulos exportados de forma desacoplada para ANIMA 3D Studio.',
      durationSec: totalDur,
      assets: allAssets,
      voicePresets: getAllVoiceProfiles(),
      subtitleCues: allAssets.flatMap((a) => a.subtitleCues ?? []),
    });
    downloadJsonFile(bundle, 'anima_3d_studio_audio_bundle_v2.json');
    setLibNotice(
      `Paquete completo ANIMA 3D Studio exportado (${allAssets.length} activos · formato versionado 2.0.0).`
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#090d14] text-slate-100">
      <audio
        ref={audioRef}
        onEnded={() => setPlayingAssetId(null)}
        onPause={() => setPlayingAssetId(null)}
        className="hidden"
      />

      {/* Top Audio Studio 2.0 Navigation Bar */}
      <div className="border-b border-white/10 bg-[#0f1522] px-3 sm:px-4 py-2 space-y-2 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Taller
              </button>
            )}
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-white truncate">
                AUDIO STUDIO 2.0
              </h1>
              <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                Ecosistema unificado e independiente · 6 estudios · Biblioteca Universal · ANIMA 3D Studio
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
            {onOpenHorrorShortFilm && (
              <button
                type="button"
                onClick={onOpenHorrorShortFilm}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 whitespace-nowrap shrink-0"
              >
                <Film className="h-3.5 w-3.5" />
                Corto: Algo está aprendiendo
              </button>
            )}
            {onOpenDemoShortFilm && (
              <button
                type="button"
                onClick={onOpenDemoShortFilm}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
              >
                <Film className="h-3.5 w-3.5" />
                Frecuencia 404
              </button>
            )}
            <button
              type="button"
              onClick={handleExportFullAnimaBundle}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              <Package className="h-3.5 w-3.5 text-amber-300" />
              Paquete ANIMA
            </button>
          </div>
        </div>

        {/* 6 Independent Workspaces + Shared Library Tabs */}
        <nav
          aria-label="Espacios de trabajo de Audio Studio 2.0"
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar"
        >
          {AUDIO_STUDIO_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition ${
                  active
                    ? 'bg-white text-slate-950 font-semibold'
                    : 'border border-white/10 bg-[#151d2e] text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-slate-950' : tab.accent}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Active Workspace Area */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === 'voice' && (
          <VoiceStudioWorkspace
            embedded
            onNavigateAudioTab={(t) => setActiveTab(t)}
          />
        )}
        {activeTab === 'music' && (
          <MusicStudioWorkspace
            embedded
            onNavigateAudioTab={(t) => setActiveTab(t)}
          />
        )}
        {activeTab === 'sfx' && (
          <SoundFxStudioWorkspace
            embedded
            onNavigateAudioTab={(t) => setActiveTab(t)}
          />
        )}
        {activeTab === 'mixer' && (
          <AudioMixerWorkspace
            embedded
            onNavigateAudioTab={(t) => setActiveTab(t)}
          />
        )}
        {activeTab === 'dialogue' && (
          <DialogueStudioWorkspace
            embedded
            onNavigateAudioTab={(t) => setActiveTab(t)}
          />
        )}
        {activeTab === 'subtitles' && (
          <div className="h-full min-h-0 overflow-y-auto">
            <AnimaSubtitleStudio externalAudioImport={subtitleExternalImport} />
          </div>
        )}

        {activeTab === 'library' && (
          <div className="h-full overflow-y-auto p-4 pb-24 md:pb-6">
            <div className="mx-auto max-w-6xl space-y-5">
              {/* 6 Independent Studios Launch Grid */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-white">
                    Seis Estudios Independientes de Producción Sonora
                  </h2>
                  <span className="text-xs text-slate-400">
                    Usables por separado o conectados mediante la Biblioteca Universal
                  </span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {AUDIO_STUDIO_TABS.filter((t) => t.id !== 'library').map((studio) => {
                    const Icon = studio.icon;
                    return (
                      <button
                        key={studio.id}
                        type="button"
                        onClick={() => setActiveTab(studio.id)}
                        className="group rounded-xl border border-white/10 bg-[#111723] p-3.5 text-left transition hover:border-white/25 hover:bg-[#161e2e]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                            <Icon className={`h-4 w-4 ${studio.accent}`} />
                            {studio.label}
                          </span>
                          <span className="text-[11px] text-slate-400 group-hover:text-white">
                            Abrir →
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                          {studio.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Universal Audio Library */}
              <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Biblioteca Universal de Audio ({allAssets.length} recursos)
                    </h2>
                    <p className="text-xs text-slate-400">{libNotice}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={libSearch}
                        onChange={(e) => setLibSearch(e.target.value)}
                        placeholder="Buscar por nombre, etiqueta..."
                        className="rounded-lg border border-white/10 bg-[#0b0f17] pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 w-52"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setFavoritesOnly((prev) => !prev)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                        favoritesOnly
                          ? 'bg-amber-500 text-slate-950'
                          : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <Star className="h-3.5 w-3.5" />
                      Favoritos
                    </button>
                  </div>
                </div>

                {/* Category Filter */}
                <div className="flex flex-wrap gap-1.5">
                  {AUDIO_LIBRARY_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setLibCategory(cat.id)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                        libCategory === cat.id
                          ? 'bg-white text-slate-950'
                          : 'border border-white/10 bg-[#0b0f17] text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {cat.label} ({countsByCategory[cat.id] ?? 0})
                    </button>
                  ))}
                </div>

                {/* Assets List */}
                {filteredAssets.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-white/15 bg-[#0b0f17] p-6 text-center space-y-2">
                    <p className="text-xs text-slate-300">
                      Todavía no hay recursos guardados en esta categoría.
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Genera una voz en Voice Studio, una pista en Music Studio, un efecto en Sound FX Studio o importa un WAV/MP3 en Audio Mixer y guárdalo en la Biblioteca Universal.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-white/10 rounded-lg border border-white/10 bg-[#0b0f17]">
                    {filteredAssets.map((asset) => {
                      const isPlay = playingAssetId === asset.id;
                      return (
                        <div
                          key={asset.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                aria-label={`Marcar favorito ${asset.name}`}
                                onClick={() => toggleAudioLibraryFavorite(asset.id)}
                                className={
                                  asset.favorite
                                    ? 'text-amber-400'
                                    : 'text-slate-600 hover:text-slate-300'
                                }
                              >
                                <Star className="h-3.5 w-3.5 fill-current" />
                              </button>
                              <span className="text-xs font-semibold text-white truncate">
                                {asset.name}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
                              {asset.category} · {asset.subcategory} · {asset.durationSec.toFixed(2)}s ·{' '}
                              {asset.channels === 2 ? 'estéreo' : 'mono'} · v{asset.version}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handlePlayAsset(asset)}
                              className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-white hover:bg-white/15"
                            >
                              {isPlay ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                              {isPlay ? 'Parar' : 'Oír'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAudioStudioHandoff({
                                  target: 'audio_mixer',
                                  assetIds: [asset.id],
                                  title: asset.name,
                                });
                                setActiveTab('mixer');
                              }}
                              className="rounded border border-violet-400/35 bg-violet-500/10 px-2 py-1 text-[11px] text-violet-200 hover:bg-violet-500/20"
                            >
                              Mixer
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const blob = ensureAssetWavBlob(asset.id);
                                if (blob) {
                                  downloadAudioBlob(blob, `${asset.id}.wav`);
                                }
                                downloadJsonFile(
                                  exportAudioAssetForAnima(asset),
                                  `anima_${asset.id}.json`
                                );
                              }}
                              className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-200 hover:bg-white/15"
                            >
                              <Download className="h-3 w-3" />
                              WAV/ANIMA
                            </button>
                            <button
                              type="button"
                              aria-label={`Eliminar ${asset.name}`}
                              onClick={() => deleteAudioLibraryAsset(asset.id)}
                              className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Honest Capabilities & External Workflow Note */}
              <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-1.5 text-xs text-slate-400 leading-relaxed">
                <div className="font-semibold text-slate-200">
                  Transparencia técnica e integración con producción externa
                </div>
                <p>
                  Voice Studio 2.0, Music Studio 2.0 y Sound FX Studio 2.0 sintetizan audio real 100% local en el navegador (24 kHz WAV) sin claves ni APIs externas. La síntesis local por formantes y composición procedural es útil para prototipado, personajes fantásticos/robots/ENTIDAD-01 y producción autónoma, pero no sustituye modelos neuronales en la nube como ElevenLabs o Lyria. Por ello Audio Mixer 2.0 y Voice Studio 2.0 permiten importar archivos WAV/MP3 reales externos para mezclarlos, sincronizar subtítulos y exportar paquetes completos compatibles con ANIMA 3D Studio.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AudioStudioWorkspace;
