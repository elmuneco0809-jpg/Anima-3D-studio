/**
 * «EL ÚLTIMO GOLPE» — ESTUDIO DE PRODUCCIÓN CINEMATOGRÁFICA 01/01
 * Pedro Unified Studio — Human Evolution 2.0 Action, Physics & Voice Engine
 *
 * Interfaz viewport-first profesional y optimizada para escritorio y Safari iPhone 11 (414×896):
 * - Barra superior limpia con navegación, escenas 01–05, selector de cámara y control maestro.
 * - Viewport 3D a pantalla amplia con subtítulos cinematográficos, letterbox y fundido a negro.
 * - Dock inferior colapsable con línea temporal multipista unificada (Escenas, Diálogos, Combate,
 *   Física, Música y VFX) + inspector compacto por pestañas:
 *   1. Escenas y Guion (editar texto, emoción, velocidad, regenerar voz, importar grabación real)
 *   2. Reparto y Física (intercambiar Mateo/Bruno por Elena/Daniel/Pedro, gravedad, VFX toggle)
 *   3. Mezclador 7 Pistas (Audio Mixer 1.0 + Music Engine 7 fases + auto-ducking)
 *   4. Exportar (Video real con audio sincronizado, WAV master, Proyecto JSON, ANIMA v2, GLB)
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  History,
  Image as ImageIcon,
  Mic,
  Music,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Upload,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AUDIO_TRACK_ORDER,
  type AudioTrackId,
} from '../../audio/audioMixer';
import type { MusicStudioComposition } from '../../audio/musicEngine';
import {
  VOICE_EMOTIONS,
  VOICE_SAMPLE_RATE,
  encodePcmToWavBlob,
  previewWebSpeechVoice,
  type VoiceEmotionId,
  type VoiceEngineProviderId,
} from '../../audio/voiceEngine';
import { COMBAT_ACTION_CATALOG } from '../combatEngine';
import {
  ElUltimoGolpeViewport,
  type ElUltimoGolpeViewportHandle,
} from './ElUltimoGolpeViewport';
import {
  EL_ULTIMO_GOLPE_CAST_OPTIONS,
  EL_ULTIMO_GOLPE_DURATION_SEC,
  EL_ULTIMO_GOLPE_SCENES,
  bakeElUltimoGolpePhysics,
  createDefaultElUltimoGolpeProject,
  createOriginalElUltimoGolpeProject,
  exportElUltimoGolpeAnimaBundle,
  synthesizeProductionAudioBundle,
  type CastCharacterId,
  type CinemaCameraModeId,
  type DialogueCueItem,
  type ElUltimoGolpeProject,
  type EvaluatedProductionFrame,
  type ProductionRevisionId,
} from './elUltimoGolpeProduction';
import { UniversalExportResultPanel } from '../../export/UniversalExportResultPanel';
import { universalExportManager, type ExportJobHandle } from '../../export/universalExportManager';
import { UniversalExportError } from '../../export/universalExportEngine';
import {
  listPersistedExportMetadata,
  loadPersistedExportById,
  revokeExportObjectUrl,
} from '../../export/exportPersistence';
import {
  UNIVERSAL_EXPORT_PRESETS,
  type ExportAspectRatioId,
  type ExportModePresetId,
  type UniversalExportProgressEvent,
  type UniversalExportResult,
} from '../../export/universalExportTypes';

export interface ElUltimoGolpeWorkspaceProps {
  onBack?: () => void;
  onOpenVoiceStudio?: (initial?: { text?: string; profileId?: string }) => void;
  onOpenMusicStudio?: () => void;
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialRevision?: ProductionRevisionId;
  incomingVoiceLine?: {
    characterId: string;
    profileId: string;
    text: string;
    emotion: VoiceEmotionId;
    engine: VoiceEngineProviderId;
    speed: number;
    pitchShiftSemitones: number;
    volume: number;
    reactionEffect: 'none' | 'suspiro' | 'quejido' | 'risa_corta' | 'jadeo';
    importedPcm?: Float32Array | null;
    importedSampleRate?: number;
    nonce: number;
  } | null;
  incomingMusicComposition?: {
    composition: MusicStudioComposition;
    nonce: number;
  } | null;
}

type InspectorTabId = 'timeline' | 'guion' | 'reparto_fisica' | 'mezclador' | 'exportar';

const CAMERA_MODE_OPTIONS: readonly { id: CinemaCameraModeId; label: string }[] = [
  { id: 'director_auto', label: 'Director automático (21 planos)' },
  { id: 'combate_amplio', label: 'Combate plano amplio' },
  { id: 'plano_general', label: 'Plano general almacén' },
  { id: 'primer_plano_a', label: 'Primer plano A' },
  { id: 'primer_plano_b', label: 'Primer plano B' },
  { id: 'angulo_bajo', label: 'Ángulo bajo' },
  { id: 'orbital', label: 'Cámara orbital' },
  { id: 'libre_manual', label: 'Cámara libre (Orbit)' },
];

function formatTimecode(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

function downloadBlobFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 15000);
}

function formatBytesHuman(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ElUltimoGolpeWorkspace: React.FC<ElUltimoGolpeWorkspaceProps> = ({
  onBack,
  onOpenVoiceStudio,
  onOpenMusicStudio,
  initialTimeSec = 0,
  initialPaused = true,
  initialRevision = 'revision_01',
  incomingVoiceLine,
  incomingMusicComposition,
}) => {
  const [project, setProject] = useState<ElUltimoGolpeProject>(() => {
    const p =
      initialRevision === 'original_v1'
        ? createOriginalElUltimoGolpeProject()
        : createDefaultElUltimoGolpeProject();
    // Auto-select mobile-safe quality on narrow iPhone viewports
    if (typeof window !== 'undefined' && window.innerWidth <= 480) {
      p.qualityProfile = 'mobile_iphone11';
    }
    return p;
  });

  const [timeSec, setTimeSec] = useState<number>(() =>
    Math.max(0, Math.min(EL_ULTIMO_GOLPE_DURATION_SEC, initialTimeSec))
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(!initialPaused);
  const [audioMuted, setAudioMuted] = useState<boolean>(false);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true
  );
  const [activeTab, setActiveTab] = useState<InspectorTabId>('timeline');
  const [selectedDialogueId, setSelectedDialogueId] = useState<string>('dlg-01');
  const [liveFrame, setLiveFrame] = useState<EvaluatedProductionFrame | null>(null);
  const [audioVersion, setAudioVersion] = useState<number>(0);

  // Universal Export Engine 2.0 state + IndexedDB persistent result recovery
  const [exportingVideo, setExportingVideo] = useState(false);
  const [exportProgressEvent, setExportProgressEvent] = useState<UniversalExportProgressEvent | null>(null);
  const [exportStatus, setExportStatus] = useState<string>('');
  const [exportRangeMode, setExportRangeMode] = useState<'full' | 'scene'>('scene');
  const [exportMode, setExportMode] = useState<ExportModePresetId>(() =>
    typeof window !== 'undefined' && window.innerWidth <= 480 ? 'rapido' : 'equilibrado'
  );
  const [exportAspectRatio, setExportAspectRatio] = useState<ExportAspectRatioId>('16:9');
  const [exportSegmented, setExportSegmented] = useState<boolean>(false);
  const [exportResult, setExportResult] = useState<UniversalExportResult | null>(null);
  const exportJobRef = useRef<ExportJobHandle | null>(null);

  const viewportRef = useRef<ElUltimoGolpeViewportHandle | null>(null);
  const masterAudioElRef = useRef<HTMLAudioElement | null>(null);
  const projectImportInputRef = useRef<HTMLInputElement | null>(null);
  const dialogueAudioInputRef = useRef<HTMLInputElement | null>(null);
  const lastSpokenWebSpeechIdRef = useRef<string | null>(null);

  // Recover ONLY the single most recent persisted export on demand (zero eager multi-Blob RAM load)
  useEffect(() => {
    let active = true;
    listPersistedExportMetadata(project.id || 'el_ultimo_golpe')
      .then((records) => {
        if (!active || records.length === 0) return null;
        return loadPersistedExportById(records[0]!.id);
      })
      .then((latest) => {
        if (!latest) return;
        if (!active) {
          revokeExportObjectUrl(latest.objectUrl);
          return;
        }
        setExportResult((prev) => {
          if (prev) {
            revokeExportObjectUrl(latest.objectUrl);
            return prev;
          }
          return latest;
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [project.id]);

  // Revoke previous/active export ObjectURL on change or unmount & abort in-flight export
  useEffect(() => {
    const url = exportResult?.objectUrl;
    return () => {
      revokeExportObjectUrl(url);
    };
  }, [exportResult?.objectUrl]);

  useEffect(() => {
    return () => {
      exportJobRef.current?.cancel('Se cerró el espacio de trabajo durante la exportación');
    };
  }, []);

  // Bake World Physics 1.0 deterministically whenever gravity changes
  const bakedPhysics = useMemo(
    () => bakeElUltimoGolpePhysics(project.physicsGravityY),
    [project.physicsGravityY]
  );

  // Synthesize synchronized 7-track stereo WAV master + Dialogue Engine 2.1 schedule + Validator
  const audioBundle = useMemo(
    () => synthesizeProductionAudioBundle(project),
    // Rebuild audio master when dialogues, mixer, music, revision, or custom score changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      project.dialogues,
      project.mixerConfig,
      project.musicPlan,
      project.productionRevision,
      project.customMusicComposition,
      audioVersion,
    ]
  );

  const effectiveDurationSec = audioBundle.effectiveDurationSec || project.durationSec;

  const [masterAudioUrl, setMasterAudioUrl] = useState<string | null>(null);
  useEffect(() => {
    const url = URL.createObjectURL(audioBundle.masterMix.wavBlob);
    setMasterAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [audioBundle]);

  // Apply voice line sent from Voice Studio directly into the selected dialogue slot
  useEffect(() => {
    if (!incomingVoiceLine) return;
    setProject((prev) => ({
      ...prev,
      dialogues: prev.dialogues.map((d) =>
        d.id === selectedDialogueId
          ? {
              ...d,
              text: incomingVoiceLine.text,
              emotion: incomingVoiceLine.emotion,
              engine: incomingVoiceLine.engine,
              profileId: incomingVoiceLine.profileId,
              speed: incomingVoiceLine.speed,
              pitchShiftSemitones: incomingVoiceLine.pitchShiftSemitones,
              volume: incomingVoiceLine.volume,
              reactionEffect: incomingVoiceLine.reactionEffect,
              importedPcm: incomingVoiceLine.importedPcm ?? d.importedPcm,
              importedSampleRate: incomingVoiceLine.importedSampleRate ?? d.importedSampleRate,
            }
          : d
      ),
      updatedAt: new Date().toISOString(),
    }));
    setActiveTab('guion');
    setInspectorOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingVoiceLine?.nonce]);

  // Apply custom music score sent from Music Studio 1.1 directly into «El último golpe»
  useEffect(() => {
    if (!incomingMusicComposition) return;
    setProject((prev) => ({
      ...prev,
      productionRevision: 'revision_01',
      customMusicComposition: incomingMusicComposition.composition,
      updatedAt: new Date().toISOString(),
    }));
    setActiveTab('mezclador');
    setInspectorOpen(true);
    setExportStatus(
      `Partitura «${incomingMusicComposition.composition.name}» de Music Studio aplicada a «El último golpe».`
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingMusicComposition?.nonce]);

  // Keep HTMLAudioElement synced with Play/Pause/Mute/Seek
  useEffect(() => {
    const el = masterAudioElRef.current;
    if (!el || !masterAudioUrl) return;
    el.muted = audioMuted;
    if (isPlaying) {
      if (Math.abs(el.currentTime - timeSec) > 0.35) {
        el.currentTime = Math.min(effectiveDurationSec - 0.05, Math.max(0, timeSec));
      }
      el.play().catch(() => {
        // Mobile Safari may require user tap before audio unlocks
      });
    } else {
      el.pause();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, audioMuted, masterAudioUrl, effectiveDurationSec]);

  // Trigger optional Web Speech preview live if any line explicitly uses web_speech_preview
  useEffect(() => {
    if (!isPlaying || !liveFrame?.activeDialogue) return;
    const dlg = liveFrame.activeDialogue;
    if (dlg.engine === 'web_speech_preview' && lastSpokenWebSpeechIdRef.current !== dlg.id) {
      lastSpokenWebSpeechIdRef.current = dlg.id;
      previewWebSpeechVoice({
        id: dlg.id,
        characterId: dlg.speakerRole === 'A' ? project.castA : project.castB,
        profileId: dlg.profileId,
        text: dlg.text,
        engine: 'web_speech_preview',
        emotion: dlg.emotion,
        speed: dlg.speed,
        pitchShiftSemitones: dlg.pitchShiftSemitones,
        volume: dlg.volume,
        reactionEffect: dlg.reactionEffect,
      });
    }
  }, [isPlaying, liveFrame?.activeDialogue, project.castA, project.castB]);

  const seekTo = useCallback(
    (nextT: number) => {
      const clamped = Math.max(0, Math.min(effectiveDurationSec, nextT));
      setTimeSec(clamped);
      lastSpokenWebSpeechIdRef.current = null;
      const el = masterAudioElRef.current;
      if (el && Number.isFinite(el.duration)) {
        el.currentTime = Math.min(el.duration - 0.05, clamped);
      }
    },
    [effectiveDurationSec]
  );

  const handleAdvanceTime = useCallback(
    (nextT: number, activeTimeScale: number) => {
      const el = masterAudioElRef.current;
      if (el && !el.paused && Number.isFinite(el.playbackRate)) {
        const targetRate = Math.max(0.5, Math.min(1.5, activeTimeScale));
        if (Math.abs(el.playbackRate - targetRate) > 0.08) {
          el.playbackRate = targetRate;
        }
      }
      if (nextT >= effectiveDurationSec) {
        setTimeSec(effectiveDurationSec);
        setIsPlaying(false);
        el?.pause();
      } else {
        setTimeSec(nextT);
      }
    },
    [effectiveDurationSec]
  );

  const activeScene =
    liveFrame?.scene ??
    EL_ULTIMO_GOLPE_SCENES.find((s) => timeSec >= s.startSec && timeSec < s.endSec) ??
    EL_ULTIMO_GOLPE_SCENES[0]!;

  const selectedDialogue = useMemo(
    () => project.dialogues.find((d) => d.id === selectedDialogueId) ?? project.dialogues[0]!,
    [project.dialogues, selectedDialogueId]
  );

  const updateDialogue = (id: string, patch: Partial<DialogueCueItem>) => {
    setProject((prev) => ({
      ...prev,
      dialogues: prev.dialogues.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleImportAudioForDialogue = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedDialogue) return;
    try {
      const buf = await file.arrayBuffer();
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtxCtor();
      let mono: Float32Array;
      try {
        const decoded = await ctx.decodeAudioData(buf.slice(0));
        const ch0 = decoded.getChannelData(0);
        const targetLen = Math.max(1, Math.round(decoded.duration * VOICE_SAMPLE_RATE));
        mono = new Float32Array(targetLen);
        const ratio = ch0.length / targetLen;
        for (let i = 0; i < targetLen; i++) {
          mono[i] = ch0[Math.min(ch0.length - 1, Math.floor(i * ratio))] ?? 0;
        }
      } finally {
        await ctx.close().catch(() => {});
      }
      updateDialogue(selectedDialogue.id, {
        engine: 'imported_audio',
        importedPcm: mono,
        importedSampleRate: VOICE_SAMPLE_RATE,
      });
      setExportStatus(`Audio real «${file.name}» asignado al diálogo.`);
    } catch {
      setExportStatus('No se pudo importar el archivo de audio.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportProjectJson = () => {
    const serializable = {
      ...project,
      dialogues: project.dialogues.map(({ importedPcm: _pcm, ...rest }) => rest),
    };
    const blob = new Blob([JSON.stringify(serializable, null, 2)], {
      type: 'application/json',
    });
    downloadBlobFile(blob, 'el-ultimo-golpe-proyecto.json');
  };

  const handleImportProjectJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<ElUltimoGolpeProject>;
      if (parsed.format === 'pedro-cinematic-production' && Array.isArray(parsed.dialogues)) {
        setProject((prev) => ({
          ...prev,
          ...parsed,
          updatedAt: new Date().toISOString(),
        }));
        setExportStatus('Proyecto «El último golpe» importado correctamente.');
      } else {
        setExportStatus('El archivo JSON no corresponde al formato de producción.');
      }
    } catch {
      setExportStatus('Error al leer el archivo JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportAnimaBundle = () => {
    const bundle = exportElUltimoGolpeAnimaBundle(project);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json',
    });
    downloadBlobFile(blob, 'el-ultimo-golpe-anima-v2-bundle.json');
  };

  const handleExportGlb = async (role: 'A' | 'B') => {
    if (!viewportRef.current) return;
    try {
      setExportStatus(`Exportando personaje ${role} a GLB…`);
      const blob = await viewportRef.current.exportActorGlb(role);
      const charId = role === 'A' ? project.castA : project.castB;
      downloadBlobFile(blob, `${charId}-el-ultimo-golpe.glb`);
      setExportStatus(`Personaje ${charId}.glb descargado.`);
    } catch (err) {
      setExportStatus(`Error exportando GLB: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleSwitchRevision = (target: ProductionRevisionId) => {
    if ((project.productionRevision ?? 'revision_01') === target) return;
    setIsPlaying(false);
    masterAudioElRef.current?.pause();
    setProject((prev) => {
      const base =
        target === 'original_v1'
          ? createOriginalElUltimoGolpeProject()
          : createDefaultElUltimoGolpeProject();
      return {
        ...base,
        castA: prev.castA,
        castB: prev.castB,
        cameraMode: prev.cameraMode,
        qualityProfile: prev.qualityProfile,
        subtitlesEnabled: prev.subtitlesEnabled,
        letterboxEnabled: prev.letterboxEnabled,
        customMusicComposition: target === 'revision_01' ? prev.customMusicComposition ?? null : null,
      };
    });
    setExportStatus(
      target === 'original_v1'
        ? 'Comparación activa: Producción 01 — Original v1.0 (voz, música, animación y cámaras originales).'
        : 'Revisión 01 activa: Voice Engine 1.1, Music Engine 1.1 (9 instrumentos), transiciones suaves y 21 cámaras.'
    );
  };

  const handleCapturePngFallback = () => {
    const dataUrl = viewportRef.current?.capturePngDataUrl();
    if (!dataUrl) {
      setExportStatus('No se pudo capturar el fotograma actual del viewport.');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `el-ultimo-golpe-fotograma-${Math.round(timeSec)}s.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setExportStatus('Captura PNG del fotograma actual solicitada al navegador.');
  };

  const handleExportVideo = async (overrideMode?: ExportModePresetId) => {
    if (!viewportRef.current || exportingVideo) return;
    if (!audioBundle.validation.canExport) {
      setExportStatus(
        `Exportación bloqueada por el validador: ${audioBundle.validation.criticalErrors[0]?.message ?? 'Error crítico de sincronización.'}`
      );
      return;
    }
    setIsPlaying(false);
    masterAudioElRef.current?.pause();

    const activeMode = overrideMode ?? exportMode;
    const preset =
      UNIVERSAL_EXPORT_PRESETS.find((p) => p.id === activeMode) ?? UNIVERSAL_EXPORT_PRESETS[1]!;
    const scaleRatio = effectiveDurationSec / Math.max(1, project.durationSec);
    const startSec = exportRangeMode === 'full' ? 0 : Number((activeScene.startSec * scaleRatio).toFixed(2));
    const endSec =
      exportRangeMode === 'full'
        ? effectiveDurationSec
        : Math.min(effectiveDurationSec, Number((activeScene.endSec * scaleRatio).toFixed(2)));
    setExportingVideo(true);
    setExportProgressEvent(null);
    setExportStatus(`Iniciando Universal Export Engine 2.0 (${preset.label})…`);

    try {
      // INF3.0: trabajo gestionado por el Universal Export Manager (Centro de Exportación, cancelación con motivo,
      // retención del workspace por el controlador de navegación mientras exporta).
      const res = await universalExportManager.run(
        {
          ownerId: 'actionCinema',
          projectId: 'el_ultimo_golpe',
          productionLabel: 'El último golpe',
          revision: project.productionRevision ?? 'revision_01',
          resolution: preset.resolution,
          aspectRatio: exportAspectRatio,
          fps: preset.defaultFps,
          mode: activeMode,
          rangeStartSec: startSec,
          rangeEndSec: endSec,
          segmented: exportSegmented,
        },
        (job) => {
          exportJobRef.current = job;
          const vp = viewportRef.current;
          if (!vp) {
            throw new UniversalExportError({ state: 'cancelled', code: 'CANCELLED', message: 'El visor se cerró antes de exportar.' });
          }
          return vp.exportRealVideo({
            startSec,
            endSec,
            fps: preset.defaultFps,
            mode: activeMode,
            resolution: preset.resolution,
            aspectRatio: exportAspectRatio,
            segmented: exportSegmented,
            masterMix: audioBundle.masterMix,
            onProgress: (ev) => {
              job.progress(ev);
              setExportProgressEvent(ev);
              setExportStatus(ev.message);
            },
            signal: job.signal,
          });
        }
      );

      setExportResult(res);
      setExportStatus(
        `Exportación validada (${formatBytesHuman(res.sizeBytes)}, ${res.width}×${res.height}, .${res.extension}, motor ${res.backendUsed}). Guardada en almacenamiento local para descargar o compartir sin re-renderizar.`
      );
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'No se pudo completar la exportación.');
    } finally {
      setExportingVideo(false);
      exportJobRef.current = null;
    }
  };

  const updateTrack = (trackId: AudioTrackId, patch: Partial<ElUltimoGolpeProject['mixerConfig']['tracks'][AudioTrackId]>) => {
    setProject((prev) => ({
      ...prev,
      mixerConfig: {
        ...prev.mixerConfig,
        tracks: {
          ...prev.mixerConfig.tracks,
          [trackId]: {
            ...prev.mixerConfig.tracks[trackId],
            ...patch,
          },
        },
      },
    }));
  };

  return (
    <div
      className="relative flex h-full w-full flex-col bg-[#0b0e14] text-slate-100 select-none overflow-hidden"
      data-testid="el-ultimo-golpe-workspace"
    >
      <audio ref={masterAudioElRef} src={masterAudioUrl ?? undefined} preload="auto" className="hidden" />
      <input
        ref={projectImportInputRef}
        type="file"
        accept="application/json"
        onChange={handleImportProjectJson}
        className="hidden"
      />
      <input
        ref={dialogueAudioInputRef}
        type="file"
        accept="audio/*"
        onChange={handleImportAudioForDialogue}
        className="hidden"
      />

      {/* Slim Top Cinema Bar */}
      <header className="shrink-0 h-12 border-b border-white/10 bg-[#10151f] px-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Estudio</span>
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Film className="h-4 w-4 text-amber-400 shrink-0" />
              <h1 className="text-xs sm:text-sm font-semibold tracking-tight text-white truncate">
                El último golpe
              </h1>
              <span className="hidden lg:inline text-[11px] text-amber-400/90 font-medium truncate">
                Escena {activeScene.number} · {activeScene.title}
              </span>
            </div>
          </div>
        </div>

        {/* Revision Switcher, Camera Mode & Quick Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Direct A/B Comparison: Revision 01 vs Original v1.0 */}
          <div
            role="group"
            aria-label="Versión de producción"
            className="inline-flex items-center rounded-md border border-white/10 bg-[#0b0e14] p-0.5"
          >
            <button
              type="button"
              data-testid="revision-switch-rev01"
              onClick={() => handleSwitchRevision('revision_01')}
              className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                (project.productionRevision ?? 'revision_01') === 'revision_01'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Rev. 01
            </button>
            <button
              type="button"
              data-testid="revision-switch-v1"
              onClick={() => handleSwitchRevision('original_v1')}
              title="Comparar con Producción 01 — Original v1.0"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                project.productionRevision === 'original_v1'
                  ? 'bg-slate-200 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <History className="h-3 w-3 hidden sm:inline" />
              <span>v1.0</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1 rounded-md border border-white/10 bg-[#0b0e14] px-2 py-1">
            <Camera className="h-3.5 w-3.5 text-slate-400" />
            <select
              aria-label="Modo de cámara"
              value={project.cameraMode}
              onChange={(e) =>
                setProject((prev) => ({
                  ...prev,
                  cameraMode: e.target.value as CinemaCameraModeId,
                }))
              }
              className="bg-transparent text-xs text-slate-100 focus:outline-none"
            >
              {CAMERA_MODE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[#10151f]">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setAudioMuted((m) => !m)}
            aria-label={audioMuted ? 'Activar sonido' : 'Silenciar'}
            className="p-1.5 rounded-md border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
          >
            {audioMuted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {onOpenVoiceStudio && (
            <button
              type="button"
              onClick={() =>
                onOpenVoiceStudio({
                  text: selectedDialogue?.text,
                  profileId: selectedDialogue?.profileId,
                })
              }
              className="hidden md:inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
            >
              <Mic className="h-3.5 w-3.5" />
              Voice Studio
            </button>
          )}

          {onOpenMusicStudio && (
            <button
              type="button"
              data-testid="cinema-open-music-studio-btn"
              onClick={onOpenMusicStudio}
              className="hidden lg:inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/20"
            >
              <Music className="h-3.5 w-3.5" />
              Music Studio
            </button>
          )}

          <button
            type="button"
            onClick={() => setInspectorOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/10"
          >
            <Sliders className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Estudio</span>
            {inspectorOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* Main 3D Viewport Stage */}
      <div className="relative flex-1 min-h-0 w-full bg-[#181b20]">
        <ElUltimoGolpeViewport
          ref={viewportRef}
          project={project}
          timeSec={timeSec}
          isPlaying={isPlaying}
          bakedPhysics={bakedPhysics}
          visemeMap={audioBundle.visemeMap}
          scheduledDialogues={audioBundle.scheduledDialogues}
          effectiveDurationSec={effectiveDurationSec}
          onFrameEvaluated={setLiveFrame}
          onAdvanceTime={handleAdvanceTime}
          className="w-full h-full"
        />

        {/* Cinematic Letterbox Bars (pure dark edges, zero blur over WebGL) */}
        {project.letterboxEnabled && (
          <>
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[6%] bg-[#07090d]" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[6%] bg-[#07090d]" />
          </>
        )}

        {/* Subtle shot label top-left inside safe frame */}
        <div className="pointer-events-none absolute top-[8%] left-3 flex items-center gap-2 text-[11px] font-medium text-slate-200/90 bg-[#0b0e14]/80 px-2.5 py-1 rounded border border-white/10">
          <span>{liveFrame?.camera.shotLabel ?? 'Director automático'}</span>
          {liveFrame?.vfxState.isSlowMotion && (
            <span className="text-amber-300 font-semibold">· CÁMARA LENTA</span>
          )}
        </div>

        {/* Live Subtitles */}
        {project.subtitlesEnabled && liveFrame?.activeDialogue && (
          <div className="pointer-events-none absolute inset-x-4 bottom-[9%] flex justify-center">
            <div className="max-w-2xl rounded-lg bg-[#090c12]/88 border border-white/10 px-4 py-2 text-center shadow-lg">
              <span className="text-xs font-semibold text-amber-400 mr-1.5">
                {liveFrame.activeDialogue.speakerLabel}:
              </span>
              <span className="text-xs sm:text-sm font-medium text-white">
                «{liveFrame.activeDialogue.text}»
              </span>
            </div>
          </div>
        )}

        {/* Final Fade-to-Black Overlay */}
        {liveFrame && liveFrame.fadeToBlackAlpha > 0.01 && (
          <div
            className="pointer-events-none absolute inset-0 bg-black flex items-center justify-center"
            style={{ opacity: liveFrame.fadeToBlackAlpha }}
          >
            {liveFrame.fadeToBlackAlpha > 0.65 && (
              <div className="text-center">
                <div className="text-lg sm:text-2xl font-semibold tracking-widest uppercase text-amber-100">
                  El último golpe
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Pedro Unified Studio ·{' '}
                  {project.productionRevision === 'original_v1'
                    ? 'Producción 01 — Original v1.0'
                    : 'Producción 01 — Revisión 01'}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Compact Transport & Scene Jump Strip (always visible) */}
      <div className="shrink-0 border-t border-white/10 bg-[#10151f] px-3 py-2 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (timeSec >= effectiveDurationSec - 0.1) seekTo(0);
              setIsPlaying((p) => !p);
            }}
            aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              seekTo(0);
            }}
            aria-label="Reiniciar cortometraje"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          {/* Main timeline scrubber */}
          <div className="flex-1 flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-mono text-amber-300 w-12 shrink-0">
              {formatTimecode(timeSec)}
            </span>
            <input
              type="range"
              aria-label="Línea de tiempo del cortometraje"
              min={0}
              max={effectiveDurationSec}
              step={0.1}
              value={timeSec}
              onChange={(e) => {
                setIsPlaying(false);
                seekTo(Number(e.target.value));
              }}
              className="w-full accent-amber-500 cursor-pointer"
            />
            <span className="text-[11px] font-mono text-slate-400 w-12 shrink-0 text-right">
              {formatTimecode(effectiveDurationSec)}
            </span>
          </div>
        </div>

        {/* 5 Scene Jump Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {EL_ULTIMO_GOLPE_SCENES.map((sc) => {
            const isActive = sc.id === activeScene.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => seekTo(sc.startSec + 0.05)}
                className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                  isActive
                    ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {sc.number}. {sc.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Unified Cinema Studio Inspector */}
      {inspectorOpen && (
        <div
          className={`shrink-0 ${
            activeTab === 'exportar' && exportResult
              ? 'h-[315px] sm:h-[340px]'
              : 'h-[238px] sm:h-[260px]'
          } border-t border-white/10 bg-[#0d1118] flex flex-col transition-all`}
        >
          {/* Inspector Tabs */}
          <div className="shrink-0 flex items-center gap-1 border-b border-white/10 px-3 pt-2 overflow-x-auto">
            {(
              [
                { id: 'timeline', label: 'Línea Multipista' },
                { id: 'guion', label: 'Guion y Voces (15)' },
                { id: 'reparto_fisica', label: 'Reparto, Física y VFX' },
                { id: 'mezclador', label: 'Mezclador 7 Pistas' },
                { id: 'exportar', label: 'Exportar' },
              ] as { id: InspectorTabId; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 px-3 py-1.5 text-xs font-medium rounded-t-md border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-amber-400 text-amber-300 bg-white/5'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab Content Area */}
          <div className="flex-1 overflow-y-auto p-3 text-xs">
            {/* TAB 1: UNIFIED MULTI-TRACK TIMELINE */}
            {activeTab === 'timeline' && (
              <div className="space-y-2.5">
                <p className="text-[11px] text-slate-400">
                  Haz clic en cualquier bloque para saltar instantáneamente a ese instante de «El último golpe» ({project.durationSec}s).
                </p>

                {/* Track: Escenas */}
                <div className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-3 sm:col-span-2 text-[11px] font-medium text-slate-300">Escenas</span>
                  <div className="col-span-9 sm:col-span-10 relative h-7 rounded bg-[#151b26] border border-white/10 overflow-hidden">
                    {EL_ULTIMO_GOLPE_SCENES.map((sc) => {
                      const left = (sc.startSec / project.durationSec) * 100;
                      const width = ((sc.endSec - sc.startSec) / project.durationSec) * 100;
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => seekTo(sc.startSec + 0.1)}
                          style={{ left: `${left}%`, width: `${width}%` }}
                          className="absolute inset-y-0.5 border-r border-black/40 bg-amber-500/25 hover:bg-amber-500/40 px-1 text-[10px] text-amber-100 truncate text-left"
                        >
                          {sc.number} {sc.title}
                        </button>
                      );
                    })}
                    <div
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-white"
                      style={{ left: `${(timeSec / project.durationSec) * 100}%` }}
                    />
                  </div>
                </div>

                {/* Track: Diálogos */}
                <div className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-3 sm:col-span-2 text-[11px] font-medium text-slate-300">Diálogos</span>
                  <div className="col-span-9 sm:col-span-10 relative h-7 rounded bg-[#151b26] border border-white/10 overflow-hidden">
                    {project.dialogues.map((d) => {
                      const left = (d.startSec / project.durationSec) * 100;
                      const width = Math.max(1.8, ((d.endSec - d.startSec) / project.durationSec) * 100);
                      return (
                        <button
                          key={d.id}
                          type="button"
                          title={`${d.speakerLabel}: ${d.text}`}
                          onClick={() => {
                            setSelectedDialogueId(d.id);
                            seekTo(d.startSec);
                          }}
                          style={{ left: `${left}%`, width: `${width}%` }}
                          className={`absolute inset-y-1 rounded-sm ${
                            d.speakerRole === 'A'
                              ? 'bg-sky-500/70 hover:bg-sky-400'
                              : 'bg-orange-500/70 hover:bg-orange-400'
                          }`}
                        />
                      );
                    })}
                    <div
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-white"
                      style={{ left: `${(timeSec / project.durationSec) * 100}%` }}
                    />
                  </div>
                </div>

                {/* Track: Música 7 fases */}
                <div className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-3 sm:col-span-2 text-[11px] font-medium text-slate-300">Música</span>
                  <div className="col-span-9 sm:col-span-10 relative h-7 rounded bg-[#151b26] border border-white/10 overflow-hidden">
                    {project.musicPlan.map((m) => {
                      const left = (m.startSec / project.durationSec) * 100;
                      const width = ((m.endSec - m.startSec) / project.durationSec) * 100;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => seekTo(m.startSec + 0.1)}
                          style={{ left: `${left}%`, width: `${width}%` }}
                          className={`absolute inset-y-0.5 border-r border-black/40 px-1 text-[10px] truncate text-left ${
                            m.phase === 'silencio_abrupto'
                              ? 'bg-slate-800/80 text-slate-400'
                              : m.phase === 'cierre_comico_tacos'
                                ? 'bg-emerald-500/35 text-emerald-100'
                                : 'bg-indigo-500/35 text-indigo-100'
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                    <div
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-white"
                      style={{ left: `${(timeSec / project.durationSec) * 100}%` }}
                    />
                  </div>
                </div>

                {/* Track: Física + VFX */}
                <div className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-3 sm:col-span-2 text-[11px] font-medium text-slate-300">Física / VFX</span>
                  <div className="col-span-9 sm:col-span-10 relative h-7 rounded bg-[#151b26] border border-white/10 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => seekTo(50.0)}
                      style={{ left: `${(50.0 / project.durationSec) * 100}%`, width: '6%' }}
                      className="absolute inset-y-1 rounded-sm bg-rose-500/55 text-[10px] text-white px-1 truncate"
                    >
                      Cajas
                    </button>
                    <button
                      type="button"
                      onClick={() => seekTo(55.0)}
                      style={{ left: `${(55.0 / project.durationSec) * 100}%`, width: '4%' }}
                      className="absolute inset-y-1 rounded-sm bg-amber-500/60 text-[10px] text-slate-950 px-1 truncate"
                    >
                      Caída
                    </button>
                    <button
                      type="button"
                      onClick={() => seekTo(77.8)}
                      style={{ left: `${(77.6 / project.durationSec) * 100}%`, width: '3.5%' }}
                      className="absolute inset-y-1 rounded-sm bg-yellow-400/80 text-[10px] text-slate-950 font-semibold px-1 truncate"
                    >
                      SlowMo
                    </button>
                    <div
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-white"
                      style={{ left: `${(timeSec / project.durationSec) * 100}%` }}
                    />
                  </div>
                </div>

                <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>
                    Escena activa: <strong className="text-slate-200">{activeScene.title}</strong> — {activeScene.summary}
                  </span>
                  <span>
                    Colisiones físicas horneadas: <strong className="text-amber-300">{bakedPhysics.collisions.length}</strong> · Acciones reutilizables: <strong className="text-amber-300">{COMBAT_ACTION_CATALOG.length}</strong>
                  </span>
                </div>
              </div>
            )}

            {/* TAB 2: SCRIPT & VOICE EDITOR */}
            {activeTab === 'guion' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-5 space-y-1 max-h-56 overflow-y-auto pr-1">
                  {project.dialogues.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setSelectedDialogueId(d.id);
                        seekTo(d.startSec);
                      }}
                      className={`w-full text-left rounded-md border px-2.5 py-1.5 transition-colors ${
                        d.id === selectedDialogue.id
                          ? 'border-amber-500/60 bg-amber-500/15 text-white'
                          : 'border-white/10 bg-[#141a25] text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span className={d.speakerRole === 'A' ? 'text-sky-300 font-semibold' : 'text-orange-300 font-semibold'}>
                          {d.speakerLabel}
                        </span>
                        <span className="font-mono">{formatTimecode(d.startSec)}</span>
                      </div>
                      <div className="text-xs truncate mt-0.5">{d.text}</div>
                    </button>
                  ))}
                </div>

                <div className="md:col-span-7 rounded-lg border border-white/10 bg-[#141a25] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-300">
                      Editando: {selectedDialogue.speakerLabel} ({formatTimecode(selectedDialogue.startSec)}–{formatTimecode(selectedDialogue.endSec)})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => dialogueAudioInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-slate-200 hover:bg-white/10"
                      >
                        <Upload className="h-3 w-3" />
                        Importar voz
                      </button>
                      <button
                        type="button"
                        onClick={() => setAudioVersion((v) => v + 1)}
                        className="inline-flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-400"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Regenerar audio
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={selectedDialogue.text}
                    onChange={(e) => updateDialogue(selectedDialogue.id, { text: e.target.value })}
                    className="w-full rounded-md border border-white/15 bg-[#0b0e14] p-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">Motor</label>
                      <select
                        value={selectedDialogue.engine}
                        onChange={(e) =>
                          updateDialogue(selectedDialogue.id, {
                            engine: e.target.value as VoiceEngineProviderId,
                          })
                        }
                        className="w-full rounded border border-white/15 bg-[#0b0e14] px-2 py-1 text-[11px] text-slate-100"
                      >
                        <option value="formant_es_mx_v2">Voice Engine 2.0 (Humana ES-MX)</option>
                        <option value="formant_es_mx">Voice Engine 1.1 (ES-LA Klatt)</option>
                        <option value="formant_es_mx_v1">Vocal v1.0 Original (Comp.)</option>
                        <option value="web_speech_preview">Web Speech (prev.)</option>
                        <option value="imported_audio">Audio importado</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">Emoción</label>
                      <select
                        value={selectedDialogue.emotion}
                        onChange={(e) =>
                          updateDialogue(selectedDialogue.id, {
                            emotion: e.target.value as VoiceEmotionId,
                          })
                        }
                        className="w-full rounded border border-white/15 bg-[#0b0e14] px-2 py-1 text-[11px] text-slate-100"
                      >
                        {VOICE_EMOTIONS.map((em) => (
                          <option key={em.id} value={em.id}>
                            {em.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">
                        Velocidad ({selectedDialogue.speed.toFixed(2)}×)
                      </label>
                      <input
                        type="range"
                        min={0.7}
                        max={1.35}
                        step={0.02}
                        value={selectedDialogue.speed}
                        onChange={(e) =>
                          updateDialogue(selectedDialogue.id, { speed: Number(e.target.value) })
                        }
                        className="w-full accent-amber-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">
                        Tono ({selectedDialogue.pitchShiftSemitones} st)
                      </label>
                      <input
                        type="range"
                        min={-5}
                        max={5}
                        step={0.5}
                        value={selectedDialogue.pitchShiftSemitones}
                        onChange={(e) =>
                          updateDialogue(selectedDialogue.id, {
                            pitchShiftSemitones: Number(e.target.value),
                          })
                        }
                        className="w-full accent-amber-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: CAST SWAP, PHYSICS & VFX */}
            {activeTab === 'reparto_fisica' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Universal Cast Swap */}
                <div className="rounded-lg border border-white/10 bg-[#141a25] p-3 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-amber-300 font-semibold">
                    <Users className="h-3.5 w-3.5" />
                    <span>Reparto Human Evolution 2.0</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Intercambia personajes en 1 clic para comprobar reutilización universal de combate y física.
                  </p>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Personaje A (Mateo)</label>
                    <select
                      value={project.castA}
                      onChange={(e) =>
                        setProject((p) => ({ ...p, castA: e.target.value as CastCharacterId }))
                      }
                      className="w-full rounded border border-white/15 bg-[#0b0e14] px-2 py-1.5 text-xs text-white"
                    >
                      {EL_ULTIMO_GOLPE_CAST_OPTIONS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Personaje B (Bruno)</label>
                    <select
                      value={project.castB}
                      onChange={(e) =>
                        setProject((p) => ({ ...p, castB: e.target.value as CastCharacterId }))
                      }
                      className="w-full rounded border border-white/15 bg-[#0b0e14] px-2 py-1.5 text-xs text-white"
                    >
                      {EL_ULTIMO_GOLPE_CAST_OPTIONS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Combat & World Physics 1.0 */}
                <div className="rounded-lg border border-white/10 bg-[#141a25] p-3 space-y-2.5">
                  <div className="font-semibold text-amber-300">Combate y World Physics 1.0</div>
                  <label className="flex items-center justify-between text-xs">
                    <span>Física dinámica de almacén</span>
                    <input
                      type="checkbox"
                      checked={project.physicsEnabled}
                      onChange={(e) => setProject((p) => ({ ...p, physicsEnabled: e.target.checked }))}
                      className="accent-amber-500"
                    />
                  </label>
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Intensidad de combate</span>
                      <span>{Math.round(project.combatIntensity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={1.4}
                      step={0.05}
                      value={project.combatIntensity}
                      onChange={(e) =>
                        setProject((p) => ({ ...p, combatIntensity: Number(e.target.value) }))
                      }
                      className="w-full accent-amber-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Gravedad (m/s²)</span>
                      <span>{project.physicsGravityY.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={-16}
                      max={-3}
                      step={0.5}
                      value={project.physicsGravityY}
                      onChange={(e) =>
                        setProject((p) => ({ ...p, physicsGravityY: Number(e.target.value) }))
                      }
                      className="w-full accent-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Perfil de rendimiento</label>
                    <select
                      value={project.qualityProfile}
                      onChange={(e) =>
                        setProject((p) => ({
                          ...p,
                          qualityProfile: e.target.value as ElUltimoGolpeProject['qualityProfile'],
                        }))
                      }
                      className="w-full rounded border border-white/15 bg-[#0b0e14] px-2 py-1 text-xs text-white"
                    >
                      <option value="mobile_iphone11">iPhone 11 / Móvil fluido</option>
                      <option value="balanced">Equilibrado</option>
                      <option value="cinematic_high">Cinematográfico alto</option>
                    </select>
                  </div>
                </div>

                {/* Toggleable Effects Engine 1.0 */}
                <div className="rounded-lg border border-white/10 bg-[#141a25] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      Effects Engine (VFX)
                    </span>
                    <label className="flex items-center gap-1.5 text-[11px]">
                      <span>Activos</span>
                      <input
                        type="checkbox"
                        checked={project.effectsConfig.enabled}
                        onChange={(e) =>
                          setProject((p) => ({
                            ...p,
                            effectsConfig: { ...p.effectsConfig, enabled: e.target.checked },
                          }))
                        }
                        className="accent-amber-500"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    {(
                      [
                        ['dustEnabled', 'Polvo e impactos'],
                        ['impactParticlesEnabled', 'Partículas / astillas'],
                        ['impactFlashEnabled', 'Destello / onda'],
                        ['cameraShakeEnabled', 'Shake cámara'],
                        ['slowMoEnabled', 'Cámara lenta'],
                        ['atmosphereEnabled', 'Niebla / motas'],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="flex items-center gap-1.5 text-slate-300">
                        <input
                          type="checkbox"
                          disabled={!project.effectsConfig.enabled}
                          checked={project.effectsConfig[key]}
                          onChange={(e) =>
                            setProject((p) => ({
                              ...p,
                              effectsConfig: { ...p.effectsConfig, [key]: e.target.checked },
                            }))
                          }
                          className="accent-amber-500"
                        />
                        <span className="truncate">{label}</span>
                      </label>
                    ))}
                  </div>
                  <div className="pt-1 border-t border-white/10 flex items-center justify-between text-[11px]">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={project.subtitlesEnabled}
                        onChange={(e) =>
                          setProject((p) => ({ ...p, subtitlesEnabled: e.target.checked }))
                        }
                        className="accent-amber-500"
                      />
                      <span>Subtítulos</span>
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={project.letterboxEnabled}
                        onChange={(e) =>
                          setProject((p) => ({ ...p, letterboxEnabled: e.target.checked }))
                        }
                        className="accent-amber-500"
                      />
                      <span>Letterbox cine</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: 7-TRACK AUDIO MIXER */}
            {activeTab === 'mezclador' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-4 text-[11px]">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={project.mixerConfig.autoDuckMusicOnDialogue}
                        onChange={(e) =>
                          setProject((p) => ({
                            ...p,
                            mixerConfig: {
                              ...p.mixerConfig,
                              autoDuckMusicOnDialogue: e.target.checked,
                            },
                          }))
                        }
                        className="accent-amber-500"
                      />
                      <span>Auto-ducking de música en diálogos</span>
                    </label>
                    <span className="text-slate-400">
                      Pico master: <strong className="text-emerald-400">{audioBundle.masterMix.peakLevel}</strong> (limitador activo)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {project.customMusicComposition && (
                      <div className="inline-flex items-center gap-1.5 rounded border border-sky-500/40 bg-sky-500/10 px-2 py-1 text-[11px] text-sky-200">
                        <Music className="h-3 w-3" />
                        <span>Música: {project.customMusicComposition.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setProject((p) => ({
                              ...p,
                              customMusicComposition: null,
                              updatedAt: new Date().toISOString(),
                            }))
                          }
                          className="ml-1 underline text-sky-300 hover:text-white"
                        >
                          Restaurar 7 fases
                        </button>
                      </div>
                    )}
                    {onOpenMusicStudio && (
                      <button
                        type="button"
                        onClick={onOpenMusicStudio}
                        className="inline-flex items-center gap-1 rounded border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 text-[11px] text-sky-200 hover:bg-sky-500/20"
                      >
                        <Music className="h-3 w-3" />
                        Editar en Music Studio
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        downloadBlobFile(
                          audioBundle.masterMix.wavBlob,
                          'el-ultimo-golpe-master-estereo.wav'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-white/10"
                    >
                      <Download className="h-3 w-3" />
                      Descargar mezcla WAV
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {AUDIO_TRACK_ORDER.map((id) => {
                    const tr = project.mixerConfig.tracks[id];
                    return (
                      <div
                        key={id}
                        className="rounded-lg border border-white/10 bg-[#141a25] p-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-100">{tr.label}</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateTrack(id, { muted: !tr.muted })}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                tr.muted
                                  ? 'bg-rose-500 text-white'
                                  : 'bg-white/10 text-slate-300'
                              }`}
                            >
                              M
                            </button>
                            <button
                              type="button"
                              onClick={() => updateTrack(id, { solo: !tr.solo })}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                tr.solo
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-white/10 text-slate-300'
                              }`}
                            >
                              S
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={0}
                            max={1.4}
                            step={0.05}
                            value={tr.volume}
                            onChange={(e) => updateTrack(id, { volume: Number(e.target.value) })}
                            className="w-full accent-amber-500"
                          />
                          <span className="text-[10px] font-mono w-8 text-right text-slate-300">
                            {Math.round(tr.volume * 100)}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 5: UNIVERSAL EXPORT ENGINE 2.0 + VALIDATOR + PERSISTENT RESULT PANEL */}
            {activeTab === 'exportar' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-7 rounded-lg border border-white/10 bg-[#141a25] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-amber-300">
                      Universal Export Engine 2.0 (3D + Subtítulos + Master WAV 7 pistas)
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">
                      {project.productionRevision === 'original_v1' ? 'Original v1.0' : 'Revisión 01'} · {effectiveDurationSec.toFixed(1)}s
                    </span>
                  </div>

                  {/* Pre-export Production Validator Banner */}
                  <div
                    data-testid="ultimo-golpe-validation-banner"
                    className={`rounded-md border px-2.5 py-2 text-[11px] flex items-start gap-2 ${
                      audioBundle.validation.canExport
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                        : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                    }`}
                  >
                    {audioBundle.validation.canExport ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-rose-400" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold">{audioBundle.validation.summary}</div>
                      {audioBundle.schedulePlan.totalOverlapsPrevented > 0 && (
                        <div className="text-[10px] text-emerald-300/90 mt-0.5">
                          Dialogue Engine 2.1 ajustó {audioBundle.schedulePlan.totalOverlapsPrevented} turno(s) según la duración real del audio (0 superposiciones accidentales).
                        </div>
                      )}
                      {audioBundle.validation.criticalErrors.map((err, i) => (
                        <div key={i} className="text-[10px] mt-0.5">
                          • {err.message} — {err.fixHint}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Rango</label>
                      <select
                        aria-label="Rango de exportación"
                        value={exportRangeMode}
                        onChange={(e) => setExportRangeMode(e.target.value as 'full' | 'scene')}
                        className="w-full rounded border border-white/15 bg-[#0b0e14] px-2 py-1.5 text-xs text-white"
                      >
                        <option value="scene">
                          Escena activa ({activeScene.number}: {activeScene.endSec - activeScene.startSec}s)
                        </option>
                        <option value="full">
                          Cortometraje completo ({effectiveDurationSec.toFixed(1)}s)
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Modo de exportación</label>
                      <select
                        aria-label="Modo de exportación"
                        value={exportMode}
                        onChange={(e) => setExportMode(e.target.value as ExportModePresetId)}
                        className="w-full rounded border border-white/15 bg-[#0b0e14] px-2 py-1.5 text-xs text-white"
                      >
                        <option value="rapido">Rápido · 480p 24fps (Móvil / iPhone)</option>
                        <option value="equilibrado">Equilibrado · 720p 24fps (Recomendado)</option>
                        <option value="cinematografico">Cinematográfico · 1080p 30fps</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Relación de aspecto</label>
                      <select
                        aria-label="Relación de aspecto"
                        value={exportAspectRatio}
                        onChange={(e) => setExportAspectRatio(e.target.value as ExportAspectRatioId)}
                        className="w-full rounded border border-white/15 bg-[#0b0e14] px-2 py-1.5 text-xs text-white"
                      >
                        <option value="16:9">16:9 Cine panorámico</option>
                        <option value="9:16">9:16 Vertical (Reels / Shorts)</option>
                        <option value="1:1">1:1 Cuadrado</option>
                      </select>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={exportSegmented}
                      onChange={(e) => setExportSegmented(e.target.checked)}
                      className="accent-amber-500"
                    />
                    <span>Exportación segmentada por bloques (recomendada en móviles para clips largos)</span>
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="export-video-start-btn"
                      disabled={exportingVideo || !audioBundle.validation.canExport}
                      onClick={() => handleExportVideo()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                    >
                      <Film className="h-3.5 w-3.5" />
                      {exportingVideo
                        ? `Renderizando ${exportProgressEvent?.percent ?? 0}%…`
                        : 'Exportar video con audio'}
                    </button>
                    {exportingVideo && (
                      <button
                        type="button"
                        onClick={() => exportJobRef.current?.cancel('Cancelado por el usuario')}
                        className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
                      >
                        Cancelar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        downloadBlobFile(
                          encodePcmToWavBlob(
                            [audioBundle.masterMix.left, audioBundle.masterMix.right],
                            audioBundle.masterMix.sampleRate
                          ),
                          'el-ultimo-golpe-audio-maestro.wav'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-slate-200 hover:bg-white/10"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Solo audio WAV
                    </button>
                    <button
                      type="button"
                      onClick={handleCapturePngFallback}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-slate-200 hover:bg-white/10"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      Capturar PNG
                    </button>
                  </div>

                  {exportingVideo && (
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-amber-400 transition-all"
                          style={{ width: `${exportProgressEvent?.percent ?? 0}%` }}
                        />
                      </div>
                      {exportProgressEvent && (
                        <div className="flex justify-between text-[10px] font-mono text-slate-400">
                          <span>Estado: {exportProgressEvent.stateLabel}</span>
                          <span>
                            {exportProgressEvent.renderedFrames}/{exportProgressEvent.totalFrames} frames
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {exportStatus && (
                    <div
                      role="status"
                      className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/20 rounded px-2.5 py-1.5"
                    >
                      {exportStatus}
                    </div>
                  )}

                  {/* Persistent Export Result Panel (IndexedDB backed, survives reload & iframe restrictions) */}
                  {exportResult && (
                    <UniversalExportResultPanel
                      result={exportResult}
                      onDeleted={() => {
                        setExportResult(null);
                        setExportStatus('Exportación eliminada del almacenamiento local.');
                      }}
                    />
                  )}
                </div>

                <div className="md:col-span-5 rounded-lg border border-white/10 bg-[#141a25] p-3 space-y-2">
                  <div className="font-semibold text-amber-300">Proyecto, ANIMA y Modelos 3D</div>
                  <div className="grid grid-cols-1 gap-1.5">
                    <button
                      type="button"
                      onClick={handleExportProjectJson}
                      className="flex items-center justify-between rounded border border-white/10 bg-white/5 px-2.5 py-1.5 text-left hover:bg-white/10"
                    >
                      <span>Guardar proyecto editable (.json)</span>
                      <Download className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                    <button
                      type="button"
                      onClick={() => projectImportInputRef.current?.click()}
                      className="flex items-center justify-between rounded border border-white/10 bg-white/5 px-2.5 py-1.5 text-left hover:bg-white/10"
                    >
                      <span>Abrir proyecto guardado (.json)</span>
                      <Upload className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                    <button
                      type="button"
                      onClick={handleExportAnimaBundle}
                      className="flex items-center justify-between rounded border border-white/10 bg-white/5 px-2.5 py-1.5 text-left hover:bg-white/10"
                    >
                      <span>Exportar paquete ANIMA 3D Studio v2</span>
                      <Download className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => handleExportGlb('A')}
                        className="rounded border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] hover:bg-white/10"
                      >
                        GLB Personaje A
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportGlb('B')}
                        className="rounded border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] hover:bg-white/10"
                      >
                        GLB Personaje B
                      </button>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    El paquete ANIMA v2 contiene estructura y metadatos portables; la compatibilidad total requiere pruebas reales dentro de ANIMA 3D Studio.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
