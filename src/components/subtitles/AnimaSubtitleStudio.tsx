import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  SlidersHorizontal,
  Smartphone,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ASPECT_RATIO_DIMENSIONS,
  AnimaSubtitleStudioEngine,
  SUBTITLE_DEMOS,
  applyKeywordRulesToProject,
  applyPresetToProject,
  buildFallbackSilentWaveform,
  createCaptionFromText,
  createSubtitleDemoProject,
  extractAudioWaveform,
  loadSubtitleProjectFromLocalStorage,
  nextSubtitleId,
  renderSubtitleFrame,
  renderTransparentPngBlob,
  saveSubtitleProjectToLocalStorage,
  startLocalWebSpeechDictation,
  type CaptionAnimationConfig,
  type CaptionTypographyStyle,
  type DirectorCommandResult,
  type KeywordHighlightRule,
  type LiveDictationController,
  type SubtitleAspectRatio,
  type SubtitleCaption,
  type SubtitleDemoId,
  type SubtitleExportProgress,
  type SubtitleExportResult,
  type SubtitlePresetId,
  type SubtitleProject,
  type SubtitleSpeaker,
  type SubtitleWord,
  type WordHitBox,
} from '../../subtitles';
import SubtitleInspector, { type InspectorTabId } from './SubtitleInspector';
import { UniversalExportError } from '../../export/universalExportEngine';
import SubtitleTimeline from './SubtitleTimeline';

declare global {
  interface Window {
    __ANIMA_SUBTITLE_ENGINE__?: AnimaSubtitleStudioEngine;
    __ANIMA_SUBTITLE_RENDER__?: {
      renderAt: (timeSec: number, width?: number, height?: number) => string;
      renderAtAsync: (timeSec: number, width?: number, height?: number) => Promise<string>;
      getDuration: () => number;
      selectDemo: (demoId: SubtitleDemoId) => void;
    };
  }
}

function downloadBlobFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 45_000);
}

function downloadTextFile(text: string, fileName: string, mime = 'text/plain;charset=utf-8'): void {
  downloadBlobFile(new Blob([text], { type: mime }), fileName);
}

export interface AnimaSubtitleStudioProps {
  initialDemoId?: SubtitleDemoId;
  externalAudioImport?: {
    title: string;
    cues: {
      id: string;
      speaker: string;
      text: string;
      startSec: number;
      endSec: number;
    }[];
    importedAt: number;
  } | null;
}

export default function AnimaSubtitleStudio({
  initialDemoId = 'demo_c_ciudad_nunca_duerme',
  externalAudioImport = null,
}: AnimaSubtitleStudioProps) {
  const engineRef = useRef<AnimaSubtitleStudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new AnimaSubtitleStudioEngine(createSubtitleDemoProject(initialDemoId));
  }

  const [project, setProject] = useState<SubtitleProject>(() => engineRef.current!.getProject());
  const [activeDemoId, setActiveDemoId] = useState<SubtitleDemoId | 'custom'>(initialDemoId);
  const [currentTimeSec, setCurrentTimeSec] = useState(0.5);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [selectedCaptionId, setSelectedCaptionId] = useState<string | null>(
    () => engineRef.current!.getProject().captions[0]?.id ?? null
  );
  const [selectedWordId, setSelectedWordId] = useState<string | null>(
    () => engineRef.current!.getProject().captions[0]?.words[0]?.id ?? null
  );
  const [inspectorTab, setInspectorTab] = useState<InspectorTabId>('estilo');
  const [mobilePanelMode, setMobilePanelMode] = useState<'timeline' | 'inspector'>('inspector');
  const [comparePresetId, setComparePresetId] = useState<SubtitlePresetId | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [waveform, setWaveform] = useState<number[]>(() => buildFallbackSilentWaveform(200));
  const [copiedStyle, setCopiedStyle] = useState<{
    style: CaptionTypographyStyle;
    animation: CaptionAnimationConfig;
    presetId: SubtitlePresetId;
  } | null>(null);
  const [segmentLoop, setSegmentLoop] = useState<{ startSec: number; endSec: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Dictation & Export states
  const [isDictating, setIsDictating] = useState(false);
  const [interimDictation, setInterimDictation] = useState('');
  const dictationRef = useRef<LiveDictationController | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<SubtitleExportProgress | null>(null);
  const [exportResult, setExportResult] = useState<SubtitleExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  // INF3.0 (A-03): el audio del medio no se pudo conectar → se ofrece «Exportar sin audio» explícito.
  const [exportAudioBlocked, setExportAudioBlocked] = useState<{ mode: 'composite' | 'chroma_key'; segmented: boolean } | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const [hasAutosave, setHasAutosave] = useState<boolean>(() =>
    Boolean(loadSubtitleProjectFromLocalStorage())
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const hitBoxesRef = useRef<WordHitBox[]>([]);
  const draggingCaptionRef = useRef<{
    captionId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const timeRef = useRef(currentTimeSec);
  timeRef.current = currentTimeSec;
  const projectRef = useRef(project);
  projectRef.current = project;

  const commitProject = useCallback((next: SubtitleProject, pushHistory = true) => {
    const eng = engineRef.current!;
    eng.setProject(next, pushHistory);
    setProject(eng.getProject());
    saveSubtitleProjectToLocalStorage(eng.getProject());
    setHasAutosave(true);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  // Ingest synchronized cues from Voice Studio / Dialogue Studio / Audio Mixer inside Audio Studio 2.0
  const lastExternalImportRef = useRef<number>(0);
  useEffect(() => {
    if (
      !externalAudioImport ||
      externalAudioImport.cues.length === 0 ||
      externalAudioImport.importedAt === lastExternalImportRef.current
    ) {
      return;
    }
    lastExternalImportRef.current = externalAudioImport.importedAt;
    const palette = ['#f59e0b', '#38bdf8', '#f43f5e', '#34d399', '#a78bfa'];
    const speakerNames = Array.from(new Set(externalAudioImport.cues.map((c) => c.speaker || 'Voz')));
    const activePreset = projectRef.current.activePresetId;
    const speakers: SubtitleSpeaker[] = speakerNames.map((name, idx) => ({
      id: `spk-aud-${idx}`,
      name,
      role: idx === 0 ? 'protagonist' : 'secondary',
      color: palette[idx % palette.length]!,
      fontFamily: 'Space Grotesk',
      sizeScale: 1,
      posX: 0.5,
      posY: 0.84,
      thoughtPosY: 0.24,
      defaultPresetId: activePreset,
      defaultEntrance: 'pop',
      defaultActive: 'progressive_highlight',
      thoughtItalic: true,
      thoughtColor: '#cbd5e1',
    }));
    const speakerByName = new Map(speakers.map((s) => [s.name, s.id]));
    const captions: SubtitleCaption[] = externalAudioImport.cues.map((cue) =>
      createCaptionFromText({
        text: cue.text,
        startSec: cue.startSec,
        endSec: Math.max(cue.startSec + 0.5, cue.endSec),
        speakerId: speakerByName.get(cue.speaker || 'Voz'),
        speakers,
        presetId: activePreset,
        timingSource: 'manual',
      })
    );
    const maxEnd = Math.max(4, ...captions.map((c) => c.endSec + 0.6));
    const nextProject: SubtitleProject = {
      ...projectRef.current,
      title: externalAudioImport.title || 'Subtítulos desde Audio Studio 2.0',
      media: {
        ...projectRef.current.media,
        durationSec: Number(maxEnd.toFixed(2)),
      },
      speakers,
      captions,
      updatedAt: new Date().toISOString(),
    };
    commitProject(nextProject, true);
    setActiveDemoId('custom');
    setSelectedCaptionId(captions[0]?.id ?? null);
    setSelectedWordId(captions[0]?.words[0]?.id ?? null);
    setCurrentTimeSec(captions[0]?.startSec ?? 0);
    showToast(`Importados ${captions.length} subtítulos sincronizados desde Audio Studio 2.0.`);
  }, [commitProject, externalAudioImport, showToast]);

  const selectedCaption = useMemo(
    () => project.captions.find((c) => c.id === selectedCaptionId) ?? null,
    [project.captions, selectedCaptionId]
  );

  const selectedWord = useMemo(
    () => selectedCaption?.words.find((w) => w.id === selectedWordId) ?? null,
    [selectedCaption, selectedWordId]
  );

  // Sync engine hooks and expose public API globally for ANIMA 3D Studio interoperability
  useEffect(() => {
    const eng = engineRef.current!;
    eng.setHooks({
      onProjectChange: (p) => setProject(p),
      onTimeChange: (t) => setCurrentTimeSec(t),
      onPlayStateChange: (pl) => setIsPlaying(pl),
      getVideoElement: () => videoRef.current,
      getAudioElement: () => audioRef.current,
    });
    window.__ANIMA_SUBTITLE_ENGINE__ = eng;
    window.__ANIMA_SUBTITLE_RENDER__ = {
      renderAt: (timeSec: number, width?: number, height?: number) => {
        const curProj = projectRef.current;
        const w = width ?? curProj.resolutionWidth;
        const h = height ?? curProj.resolutionHeight;
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const ctx = off.getContext('2d')!;
        renderSubtitleFrame(ctx, curProj, {
          width: w,
          height: h,
          timeSec,
          mediaElement: videoRef.current,
          mode: 'composite',
          showSafeZones: false,
        });
        return off.toDataURL('image/jpeg', 0.92);
      },
      renderAtAsync: async (timeSec: number, width?: number, height?: number) => {
        const curProj = projectRef.current;
        const w = width ?? curProj.resolutionWidth;
        const h = height ?? curProj.resolutionHeight;
        const v = videoRef.current;
        if (v && curProj.media.kind === 'video') {
          if (v.readyState < 2) {
            await new Promise<void>((resolve) => {
              const done = () => resolve();
              v.addEventListener('loadeddata', done, { once: true });
              v.addEventListener('canplay', done, { once: true });
              window.setTimeout(done, 3000);
              v.load();
            });
          }
          const clampedT = Math.max(
            0,
            Math.min(Number.isFinite(v.duration) && v.duration > 0 ? v.duration - 0.02 : timeSec, timeSec)
          );
          if (Math.abs(v.currentTime - clampedT) > 0.008) {
            await new Promise<void>((resolve) => {
              const done = () => resolve();
              v.addEventListener('seeked', done, { once: true });
              window.setTimeout(done, 1200);
              v.currentTime = clampedT;
            });
          }
        }
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const ctx = off.getContext('2d')!;
        renderSubtitleFrame(ctx, curProj, {
          width: w,
          height: h,
          timeSec,
          mediaElement: curProj.media.kind === 'video' ? videoRef.current : null,
          mode: 'composite',
          showSafeZones: false,
        });
        return off.toDataURL('image/jpeg', 0.92);
      },
      getDuration: () => projectRef.current.media.durationSec,
      selectDemo: (demoId: SubtitleDemoId) => {
        const next = createSubtitleDemoProject(demoId);
        eng.setProject(next, false);
        setProject(next);
        setActiveDemoId(demoId);
        setSelectedCaptionId(next.captions[0]?.id ?? null);
        setSelectedWordId(next.captions[0]?.words[0]?.id ?? null);
      },
    };
    return () => {
      delete window.__ANIMA_SUBTITLE_RENDER__;
    };
  }, []);

  // Decode real audio waveform whenever media source changes
  useEffect(() => {
    let alive = true;
    if (!project.media.srcUrl) {
      setWaveform(buildFallbackSilentWaveform(200));
      return;
    }
    void extractAudioWaveform(project.media.srcUrl, 200).then((peaks) => {
      if (alive) setWaveform(peaks);
    });
    return () => {
      alive = false;
    };
  }, [project.media.srcUrl]);

  // Synchronize playback loop & live WYSIWYG Canvas renderer
  const drawNow = useCallback(
    (tSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const scaleFactor = project.mobileLowResPreview ? 0.65 : 1;
      const targetW = Math.max(240, Math.round(project.resolutionWidth * scaleFactor));
      const targetH = Math.max(240, Math.round(project.resolutionHeight * scaleFactor));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      hitBoxesRef.current = renderSubtitleFrame(ctx, project, {
        width: targetW,
        height: targetH,
        timeSec: tSec,
        mediaElement: project.media.kind === 'video' ? videoRef.current : null,
        mode: 'composite',
        showSafeZones: project.safeZone.visible,
        selectedCaptionId,
        selectedWordId,
        comparePresetId,
        compareSplitRatio: 0.5,
      });
    },
    [comparePresetId, project, selectedCaptionId, selectedWordId]
  );

  useEffect(() => {
    drawNow(currentTimeSec);
  }, [currentTimeSec, drawNow]);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastPerf = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.1, (now - lastPerf) / 1000);
      lastPerf = now;
      const mediaEl = project.media.kind === 'video' ? videoRef.current : audioRef.current;

      let nextT = timeRef.current + dt;
      if (mediaEl && !mediaEl.paused && Number.isFinite(mediaEl.currentTime)) {
        nextT = mediaEl.currentTime;
      }

      const maxDur = Math.max(
        project.media.durationSec || 0,
        project.captions.reduce((m, c) => Math.max(m, c.endSec), 5)
      );

      if (segmentLoop && nextT >= segmentLoop.endSec) {
        nextT = segmentLoop.startSec;
        if (mediaEl) mediaEl.currentTime = nextT;
      } else if (nextT >= maxDur) {
        nextT = 0;
        if (mediaEl) {
          mediaEl.pause();
          mediaEl.currentTime = 0;
        }
        setIsPlaying(false);
        setCurrentTimeSec(0);
        return;
      }

      setCurrentTimeSec(nextT);
      drawNow(nextT);
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [drawNow, isPlaying, project.captions, project.media.durationSec, project.media.kind, segmentLoop]);

  const handleSeek = useCallback(
    (sec: number) => {
      const maxDur = Math.max(
        project.media.durationSec || 0,
        project.captions.reduce((m, c) => Math.max(m, c.endSec), 5)
      );
      const clamped = Math.max(0, Math.min(maxDur, sec));
      setCurrentTimeSec(clamped);
      const mediaEl = project.media.kind === 'video' ? videoRef.current : audioRef.current;
      if (mediaEl && Number.isFinite(clamped)) {
        try {
          mediaEl.currentTime = clamped;
        } catch {
          // ignore before metadata loaded
        }
      }
      engineRef.current?.seek(clamped);
    },
    [project.captions, project.media.durationSec, project.media.kind]
  );

  const handleTogglePlay = useCallback(() => {
    const mediaEl = project.media.kind === 'video' ? videoRef.current : audioRef.current;
    if (isPlaying) {
      if (mediaEl) mediaEl.pause();
      setIsPlaying(false);
    } else {
      if (mediaEl) {
        mediaEl.muted = muted;
        mediaEl.currentTime = timeRef.current;
        void mediaEl.play().catch(() => {});
      }
      setIsPlaying(true);
    }
  }, [isPlaying, muted, project.media.kind]);

  const handleStepFrame = useCallback(
    (deltaFrames: number) => {
      const fps = project.fps || 30;
      handleSeek(timeRef.current + deltaFrames / fps);
    },
    [handleSeek, project.fps]
  );

  const handleSelectDemo = useCallback(
    (demoId: SubtitleDemoId) => {
      const mediaEl = project.media.kind === 'video' ? videoRef.current : audioRef.current;
      if (mediaEl) mediaEl.pause();
      setIsPlaying(false);
      setSegmentLoop(null);
      const demoProj = createSubtitleDemoProject(demoId);
      commitProject(demoProj, true);
      setActiveDemoId(demoId);
      const firstCap = demoProj.captions[0] ?? null;
      setSelectedCaptionId(firstCap?.id ?? null);
      setSelectedWordId(firstCap?.words[0]?.id ?? null);
      setCurrentTimeSec(firstCap ? firstCap.startSec + 0.35 : 0);
      showToast(`Demostración cargada: ${demoProj.title}`);
    },
    [commitProject, project.media.kind, showToast]
  );

  const handleImportMediaFile = useCallback(
    async (file: File) => {
      const lower = file.name.toLowerCase();
      if (/\.(srt|vtt|ass|ssa|txt|json)$/i.test(lower)) {
        const text = await file.text();
        if (lower.endsWith('.animasubtitle.json')) {
          try {
            const loaded = engineRef.current!.importProject(text);
            setProject(loaded);
            setSelectedCaptionId(loaded.captions[0]?.id ?? null);
            showToast(`Proyecto cargado: ${loaded.title}`);
            return;
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Error al abrir el proyecto.');
            return;
          }
        }
        const caps = engineRef.current!.loadTranscript(text, file.name);
        setProject(engineRef.current!.getProject());
        setSelectedCaptionId(caps[0]?.id ?? null);
        setSelectedWordId(caps[0]?.words[0]?.id ?? null);
        showToast(`Importados ${caps.length} subtítulos desde ${file.name}`);
        return;
      }

      if (file.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg)$/i.test(lower)) {
        const meta = await engineRef.current!.loadAudio(file);
        setProject(engineRef.current!.getProject());
        setActiveDemoId('custom');
        showToast(`Audio cargado: ${meta.name} (${meta.durationSec.toFixed(1)}s)`);
        return;
      }

      const meta = await engineRef.current!.loadVideo(file);
      setProject(engineRef.current!.getProject());
      setActiveDemoId('custom');
      showToast(
        `Video importado: ${meta.width}×${meta.height} (${meta.aspectRatio}, ${meta.durationSec.toFixed(1)}s)`
      );
    },
    [showToast]
  );

  const handleMediaInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleImportMediaFile(file);
    e.target.value = '';
  };

  // Direct Canvas Click-to-Select Word + Drag-to-Reposition Caption
  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top) * scaleY;

    const hit = hitBoxesRef.current.find(
      (b) => cx >= b.x && cx <= b.x + b.width && cy >= b.y && cy <= b.y + b.height
    );
    if (hit) {
      setSelectedCaptionId(hit.captionId);
      setSelectedWordId(hit.wordId);
      const cap = project.captions.find((c) => c.id === hit.captionId);
      if (cap) {
        draggingCaptionRef.current = {
          captionId: cap.id,
          startClientX: e.clientX,
          startClientY: e.clientY,
          origX: cap.posX,
          origY: cap.posY,
        };
      }
    }
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = draggingCaptionRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dx = (e.clientX - drag.startClientX) / Math.max(1, rect.width);
    const dy = (e.clientY - drag.startClientY) / Math.max(1, rect.height);
    if (Math.abs(dx) < 0.004 && Math.abs(dy) < 0.004) return;
    const nx = Math.max(0.1, Math.min(0.9, Number((drag.origX + dx).toFixed(3))));
    const ny = Math.max(0.1, Math.min(0.9, Number((drag.origY + dy).toFixed(3))));
    setProject((prev) => ({
      ...prev,
      captions: prev.captions.map((c) =>
        c.id === drag.captionId ? { ...c, positionPreset: 'custom', posX: nx, posY: ny } : c
      ),
    }));
  };

  const handleCanvasPointerUp = () => {
    if (draggingCaptionRef.current) {
      commitProject(projectRef.current, true);
      draggingCaptionRef.current = null;
    }
  };

  // Mutation handlers wired to AnimaSubtitleStudioEngine
  const handleUpdateWord = useCallback(
    (captionId: string, wordId: string, patch: Partial<Omit<SubtitleWord, 'id'>>) => {
      const next = engineRef.current!.setWordStyle(captionId, wordId, patch);
      setProject(next);
      saveSubtitleProjectToLocalStorage(next);
    },
    []
  );

  const handleUpdateCaption = useCallback(
    (captionId: string, updater: (cap: SubtitleCaption) => SubtitleCaption) => {
      const next: SubtitleProject = {
        ...projectRef.current,
        updatedAt: new Date().toISOString(),
        captions: projectRef.current.captions.map((c) => (c.id === captionId ? updater(c) : c)),
      };
      commitProject(next, true);
    },
    [commitProject]
  );

  const handleUpdateCaptionTiming = useCallback(
    (captionId: string, startSec: number, endSec: number) => {
      const next: SubtitleProject = {
        ...projectRef.current,
        updatedAt: new Date().toISOString(),
        captions: projectRef.current.captions.map((c) => {
          if (c.id !== captionId) return c;
          const oldDur = Math.max(0.1, c.endSec - c.startSec);
          const newDur = Math.max(0.2, endSec - startSec);
          const nextWords = c.words.map((w) => {
            const relS = (w.startSec - c.startSec) / oldDur;
            const relE = (w.endSec - c.startSec) / oldDur;
            return {
              ...w,
              startSec: Number((startSec + relS * newDur).toFixed(3)),
              endSec: Number((startSec + relE * newDur).toFixed(3)),
            };
          });
          return { ...c, startSec, endSec, words: nextWords };
        }),
      };
      commitProject(next, false);
    },
    [commitProject]
  );

  const handleApplyPreset = useCallback(
    (presetId: SubtitlePresetId, scope: 'selected' | 'all') => {
      const targetIds = scope === 'selected' && selectedCaptionId ? [selectedCaptionId] : undefined;
      const next = applyPresetToProject(projectRef.current, presetId, targetIds);
      commitProject(next, true);
      showToast(
        scope === 'selected'
          ? 'Preset aplicado al fragmento seleccionado.'
          : 'Preset aplicado a todo el proyecto.'
      );
    },
    [commitProject, selectedCaptionId, showToast]
  );

  const handleUploadCustomFont = useCallback(
    async (file: File) => {
      try {
        const baseName = file.name.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[^A-Za-z0-9 _-]/g, '');
        const familyName = baseName || `Fuente_${Date.now()}`;
        const buf = await file.arrayBuffer();
        const face = new FontFace(familyName, buf);
        await face.load();
        document.fonts.add(face);
        const next: SubtitleProject = {
          ...projectRef.current,
          customFonts: [
            ...projectRef.current.customFonts,
            {
              id: nextSubtitleId('font'),
              familyName,
              fileName: file.name,
              format: file.name.split('.').pop() ?? 'ttf',
              loaded: true,
            },
          ],
          captions: projectRef.current.captions.map((c) =>
            c.id === selectedCaptionId ? { ...c, style: { ...c.style, fontFamily: familyName } } : c
          ),
        };
        commitProject(next, true);
        showToast(`Fuente cargada y aplicada: ${familyName}`);
      } catch {
        showToast('No se pudo cargar esa fuente en este navegador.');
      }
    },
    [commitProject, selectedCaptionId, showToast]
  );

  const handleToggleDictation = useCallback(() => {
    if (isDictating) {
      dictationRef.current?.stop();
      dictationRef.current = null;
      setIsDictating(false);
      setInterimDictation('');
      return;
    }
    const ctrl = startLocalWebSpeechDictation({
      lang: 'es-MX',
      getCurrentTimeSec: () => timeRef.current,
      speakerId: selectedCaption?.speakerId ?? projectRef.current.speakers[0]?.id ?? 'narrador',
      speakers: projectRef.current.speakers,
      presetId: projectRef.current.activePresetId,
      onCaptionCaptured: (cap) => {
        const next: SubtitleProject = {
          ...projectRef.current,
          captions: [...projectRef.current.captions, cap].sort((a, b) => a.startSec - b.startSec),
        };
        commitProject(next, true);
        setSelectedCaptionId(cap.id);
      },
      onInterimText: setInterimDictation,
      onError: (msg) => {
        setIsDictating(false);
        showToast(msg);
      },
      onEnded: () => {
        setIsDictating(false);
        setInterimDictation('');
      },
    });
    if (ctrl) {
      dictationRef.current = ctrl;
      setIsDictating(true);
    }
  }, [commitProject, isDictating, selectedCaption?.speakerId, showToast]);

  const handleExportVideo = useCallback(
    async (mode: 'composite' | 'chroma_key', segmented = false, allowSilentExport = false) => {
      if (exporting) return;
      setExporting(true);
      setExportError(null);
      setExportAudioBlocked(null);
      setExportResult(null);
      const ctrl = new AbortController();
      exportAbortRef.current = ctrl;

      try {
        const startSec = segmented && selectedCaption ? Math.max(0, selectedCaption.startSec - 0.5) : 0;
        const endSec =
          segmented && selectedCaption
            ? Math.min(project.media.durationSec || selectedCaption.endSec + 1, selectedCaption.endSec + 4)
            : undefined;
        const result = await engineRef.current!.exportVideo({
          mode,
          chromaKeyColor: project.chromaKeyColor,
          startSec,
          endSec,
          signal: ctrl.signal,
          allowSilentExport,
          onProgress: setExportProgress,
        });
        setExportResult(result);
        showToast(`Video exportado (${result.fileName})${result.audioWarning ? ' · sin audio' : ''}`);
      } catch (err) {
        setExportError(err instanceof Error ? err.message : 'No se pudo exportar el video.');
        if (err instanceof UniversalExportError && err.info.code === 'AUDIO_REQUIRED') {
          setExportAudioBlocked({ mode, segmented });
        }
      } finally {
        setExporting(false);
      }
    },
    [exporting, project.chromaKeyColor, project.media.durationSec, selectedCaption, showToast]
  );

  const handleExportTransparentPng = useCallback(async () => {
    try {
      const blob = await renderTransparentPngBlob(projectRef.current, timeRef.current);
      downloadBlobFile(
        blob,
        `ANIMA_Subtitle_t${timeRef.current.toFixed(2).replace('.', '_')}s.png`
      );
      showToast('PNG transparente exportado con canal alfa.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al exportar PNG.');
    }
  }, [showToast]);

  const handleExportSubtitleFormat = useCallback(
    (fmt: 'srt' | 'vtt' | 'ass' | 'txt' | 'json' | 'project') => {
      const eng = engineRef.current!;
      const base =
        projectRef.current.title
          .replace(/[^A-Za-z0-9ÁÉÍÓÚáéíóúÑñ_-]+/g, '_')
          .slice(0, 44) || 'ANIMA_Subtitles';
      if (fmt === 'srt') downloadTextFile(eng.exportSRT(), `${base}.srt`);
      else if (fmt === 'vtt') downloadTextFile(eng.exportVTT(), `${base}.vtt`);
      else if (fmt === 'ass') downloadTextFile(eng.exportASS(), `${base}.ass`);
      else if (fmt === 'txt') downloadTextFile(eng.exportTXT(), `${base}.txt`);
      else if (fmt === 'json')
        downloadTextFile(eng.exportWordJSON(), `${base}.words.json`, 'application/json');
      else
        downloadTextFile(
          eng.exportProject(),
          `${base}.animaSubtitle.json`,
          'application/json'
        );
      showToast(`Exportado archivo .${fmt === 'project' ? 'animaSubtitle.json' : fmt}`);
    },
    [showToast]
  );

  const handleChangeAspectRatio = (ar: SubtitleAspectRatio) => {
    const dims = ASPECT_RATIO_DIMENSIONS[ar];
    commitProject(
      {
        ...project,
        aspectRatio: ar,
        resolutionWidth: dims.width,
        resolutionHeight: dims.height,
        updatedAt: new Date().toISOString(),
      },
      true
    );
  };

  const toggleFullscreen = () => {
    if (!stageBoxRef.current) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      setIsFullscreen(false);
    } else if (stageBoxRef.current.requestFullscreen) {
      void stageBoxRef.current.requestFullscreen();
      setIsFullscreen(true);
    }
  };

  return (
    <div
      data-testid="anima-subtitle-studio"
      className="flex h-full w-full flex-col bg-[#060b16] pt-[92px] pb-[calc(3.8rem+env(safe-area-inset-bottom))] lg:pb-0 text-slate-100 overflow-hidden"
    >
      {/* Offscreen Real Media Elements (kept rendered off-screen instead of display:none so frames decode immediately) */}
      {project.media.kind === 'video' && project.media.srcUrl && (
        <video
          ref={videoRef}
          src={project.media.srcUrl}
          playsInline
          preload="auto"
          muted={muted}
          crossOrigin="anonymous"
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            if (v.videoWidth > 0 && v.videoHeight > 0 && Number.isFinite(v.duration)) {
              try {
                v.currentTime = Math.min(Math.max(0.05, timeRef.current), Math.max(0.05, v.duration - 0.05));
              } catch {
                // ignore seek before ready
              }
              drawNow(timeRef.current);
            }
          }}
          onLoadedData={() => drawNow(timeRef.current)}
          onCanPlay={() => drawNow(timeRef.current)}
          onSeeked={() => drawNow(timeRef.current)}
          className="pointer-events-none fixed -left-[9999px] top-0 h-[160px] w-[90px] opacity-0"
        />
      )}
      {project.media.kind === 'audio' && project.media.srcUrl && (
        <audio
          ref={audioRef}
          src={project.media.srcUrl}
          preload="auto"
          muted={muted}
          crossOrigin="anonymous"
          className="hidden"
        />
      )}

      {/* Top Studio Bar: Demos, Media Import, Aspect Ratio, Safe Zones, Low-Res Mobile, Export */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 border-b border-white/10 bg-slate-950/95 px-2.5 py-1.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="hidden lg:inline-flex shrink-0 items-center rounded-md bg-sky-500/20 border border-sky-400/40 px-2 py-0.5 text-[10px] font-bold tracking-wider text-sky-200 uppercase">
            ANIMA Subtitle Studio v0.1
          </span>
          {SUBTITLE_DEMOS.map((demo) => (
            <button
              key={demo.id}
              type="button"
              data-testid={`subtitle-demo-${demo.id}`}
              onClick={() => handleSelectDemo(demo.id)}
              className={`min-h-[30px] shrink-0 rounded-lg border px-2 py-1 text-[11px] font-semibold transition touch-manipulation ${
                activeDemoId === demo.id
                  ? 'border-sky-400 bg-sky-400 text-slate-950'
                  : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
              title={demo.summary}
            >
              {demo.code}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            data-testid="subtitle-import-media-btn"
            onClick={() => mediaInputRef.current?.click()}
            className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25 touch-manipulation"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Importar</span>
            <span className="hidden sm:inline">Video/SRT</span>
          </button>
          <input
            ref={mediaInputRef}
            type="file"
            accept="video/*,audio/*,.mp4,.mov,.webm,.mp3,.wav,.srt,.vtt,.ass,.txt,.json"
            className="hidden"
            onChange={handleMediaInputChange}
          />

          <select
            aria-label="Relación de aspecto"
            value={project.aspectRatio}
            onChange={(e) => handleChangeAspectRatio(e.target.value as SubtitleAspectRatio)}
            className="min-h-[30px] rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white"
          >
            <option value="9:16">9:16</option>
            <option value="16:9">16:9</option>
            <option value="1:1">1:1</option>
            <option value="4:5">4:5</option>
          </select>

          <button
            type="button"
            onClick={() =>
              commitProject(
                {
                  ...project,
                  safeZone: { ...project.safeZone, visible: !project.safeZone.visible },
                },
                false
              )
            }
            title="Mostrar/ocultar guías de zonas seguras"
            className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold touch-manipulation ${
              project.safeZone.visible
                ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                : 'border-white/10 bg-white/5 text-slate-300'
            }`}
          >
            {project.safeZone.visible ? (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">Zonas</span>
          </button>

          <button
            type="button"
            onClick={() =>
              commitProject(
                { ...project, mobileLowResPreview: !project.mobileLowResPreview },
                false
              )
            }
            title="Modo baja resolución para móviles (iPhone 11)"
            className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold touch-manipulation ${
              project.mobileLowResPreview
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                : 'border-white/10 bg-white/5 text-slate-300'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Ligero</span>
          </button>

          <button
            type="button"
            data-testid="subtitle-open-export-tab"
            onClick={() => {
              setInspectorTab('exportar');
              setMobilePanelMode('inspector');
            }}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300 touch-manipulation"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exportar</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="border-b border-sky-400/30 bg-sky-950/90 px-3 py-1.5 text-center text-xs font-medium text-sky-100"
        >
          {toast}
        </div>
      )}

      {/* Main Responsive Workspace: Center Preview + Right Inspector (Desktop) / Stacked Drawer (Mobile) */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row overflow-hidden">
        {/* Left/Center: Live WYSIWYG Preview Stage + Transport Bar */}
        <div
          ref={stageBoxRef}
          className="flex min-h-0 flex-1 flex-col items-center justify-between bg-[#050914] p-2 sm:p-3 overflow-hidden"
        >
          <div className="relative flex min-h-0 flex-1 w-full items-center justify-center overflow-hidden">
            <canvas
              ref={canvasRef}
              data-testid="subtitle-preview-canvas"
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerLeave={handleCanvasPointerUp}
              style={{
                aspectRatio: `${project.resolutionWidth} / ${project.resolutionHeight}`,
              }}
              className="max-h-full max-w-full cursor-pointer rounded-2xl border border-white/15 bg-black shadow-2xl touch-none"
            />
          </div>

          {/* Transport Controls */}
          <div className="mt-2 flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/90 px-3 py-1.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleTogglePlay}
                data-testid="subtitle-play-btn"
                aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-400 text-slate-950 hover:bg-sky-300 touch-manipulation"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleStepFrame(-1)}
                title="Retroceder 1 fotograma"
                aria-label="Fotograma anterior"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 touch-manipulation"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleStepFrame(1)}
                title="Avanzar 1 fotograma"
                aria-label="Fotograma siguiente"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 touch-manipulation"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  if (videoRef.current) videoRef.current.muted = next;
                  if (audioRef.current) audioRef.current.muted = next;
                }}
                aria-label={muted ? 'Activar sonido' : 'Silenciar'}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 touch-manipulation"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-rose-300" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4 text-sky-300" aria-hidden="true" />
                )}
              </button>
              <span className="ml-1 font-mono text-[11px] font-semibold text-slate-200">
                {currentTimeSec.toFixed(2)}s / {(project.media.durationSec || 0).toFixed(1)}s
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="hidden sm:inline text-[10px] text-slate-400">
                {project.resolutionWidth}×{project.resolutionHeight} · {project.fps} FPS ·{' '}
                {project.captions.length} subtítulos
              </span>
              {/* Mobile switch between Inspector & Timeline */}
              <div className="flex lg:hidden items-center gap-1 rounded-lg bg-slate-950 p-0.5">
                <button
                  type="button"
                  onClick={() => setMobilePanelMode('inspector')}
                  className={`rounded-md px-2 py-1 text-[10px] font-bold ${
                    mobilePanelMode === 'inspector'
                      ? 'bg-sky-400 text-slate-950'
                      : 'text-slate-300'
                  }`}
                >
                  <SlidersHorizontal className="mr-1 inline h-3 w-3" aria-hidden="true" />
                  Editor
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePanelMode('timeline')}
                  className={`rounded-md px-2 py-1 text-[10px] font-bold ${
                    mobilePanelMode === 'timeline'
                      ? 'bg-sky-400 text-slate-950'
                      : 'text-slate-300'
                  }`}
                >
                  Timeline
                </button>
              </div>
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label="Pantalla completa"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel (Desktop always visible; Mobile visible when mobilePanelMode === 'inspector') */}
        <div
          className={`w-full lg:w-[375px] xl:w-[400px] shrink-0 overflow-hidden ${
            mobilePanelMode === 'inspector' ? 'h-[42vh] lg:h-auto block' : 'hidden lg:block'
          }`}
        >
          <SubtitleInspector
            activeTab={inspectorTab}
            onChangeTab={setInspectorTab}
            project={project}
            currentTimeSec={currentTimeSec}
            selectedCaption={selectedCaption}
            selectedWord={selectedWord}
            comparePresetId={comparePresetId}
            isDictating={isDictating}
            interimDictation={interimDictation}
            exporting={exporting}
            exportProgress={exportProgress}
            exportResult={exportResult}
            exportError={exportError}
            onExportWithoutAudio={
              exportAudioBlocked
                ? () => void handleExportVideo(exportAudioBlocked.mode, exportAudioBlocked.segmented, true)
                : undefined
            }
            hasAutosave={hasAutosave}
            onUpdateWord={handleUpdateWord}
            onUpdateCaption={handleUpdateCaption}
            onApplyPreset={handleApplyPreset}
            onSetComparePreset={setComparePresetId}
            onUpdateSafeZone={(sz) => commitProject({ ...project, safeZone: sz }, true)}
            onAddKeyframeAtPlayhead={(capId) => {
              const cap = project.captions.find((c) => c.id === capId);
              if (!cap) return;
              const next = engineRef.current!.addKeyframe(capId, {
                timeSec: Number(currentTimeSec.toFixed(2)),
                posX: cap.posX,
                posY: cap.posY,
                scale: 1,
                rotationDeg: cap.style.rotationDeg,
                easing: 'ease_in_out',
              });
              setProject(next);
              showToast(`Keyframe de posición guardado en ${currentTimeSec.toFixed(2)}s`);
            }}
            onAddTrackingPointAtPlayhead={(capId) => {
              handleUpdateCaption(capId, (c) => ({
                ...c,
                trackingPoints: [
                  ...c.trackingPoints,
                  {
                    id: nextSubtitleId('trk'),
                    timeSec: Number(currentTimeSec.toFixed(2)),
                    targetX: c.posX,
                    targetY: Math.max(0.15, c.posY - 0.14),
                    offsetX: 0,
                    offsetY: 0.14,
                    label: `Ref ${c.trackingPoints.length + 1}`,
                  },
                ],
              }));
              showToast('Punto de seguimiento manual añadido en el cabezal.');
            }}
            onUploadCustomFont={handleUploadCustomFont}
            onUpdateSpeaker={(speakerId, patch) => {
              commitProject(
                {
                  ...project,
                  speakers: project.speakers.map((s) => (s.id === speakerId ? { ...s, ...patch } : s)),
                },
                true
              );
            }}
            onAddKeywordRule={(rule) => {
              const fullRule: KeywordHighlightRule = { ...rule, id: nextSubtitleId('kw') };
              const updatedProj = {
                ...project,
                keywordRules: [...project.keywordRules, fullRule],
              };
              const res = applyKeywordRulesToProject(updatedProj, [fullRule.id]);
              commitProject(res.project, true);
              showToast(`Regla creada (${res.matchedWordIds.length} palabras resaltadas).`);
            }}
            onToggleKeywordRule={(ruleId) => {
              commitProject(
                {
                  ...project,
                  keywordRules: project.keywordRules.map((r) =>
                    r.id === ruleId ? { ...r, enabled: !r.enabled } : r
                  ),
                },
                true
              );
            }}
            onApplyKeywordRules={() => {
              const res = applyKeywordRulesToProject(project);
              commitProject(res.project, true);
              showToast(`Reglas aplicadas: ${res.matchedWordIds.length} palabras destacadas.`);
            }}
            onPreviewDirectorCommand={(instruction) => {
              const copyEngine = new AnimaSubtitleStudioEngine(projectRef.current);
              return copyEngine.runDirectorCommand(instruction);
            }}
            onApplyDirectorResult={(res: DirectorCommandResult) => {
              commitProject(res.nextProject, true);
              showToast(res.summary);
            }}
            onUndo={() => {
              const prev = engineRef.current!.undo();
              setProject(prev);
            }}
            onToggleDictation={handleToggleDictation}
            onImportTranscriptText={(content, fileName) => {
              try {
                const caps = engineRef.current!.loadTranscript(content, fileName);
                setProject(engineRef.current!.getProject());
                setSelectedCaptionId(caps[0]?.id ?? null);
                setSelectedWordId(caps[0]?.words[0]?.id ?? null);
                showToast(`Transcripción importada (${caps.length} fragmentos).`);
              } catch (err) {
                showToast(err instanceof Error ? err.message : 'Formato no válido.');
              }
            }}
            onAddManualCaption={(text) => {
              const cap = createCaptionFromText({
                text,
                startSec: Number(currentTimeSec.toFixed(2)),
                endSec: Number((currentTimeSec + 2.6).toFixed(2)),
                presetId: project.activePresetId,
                speakerId: selectedCaption?.speakerId ?? project.speakers[0]?.id ?? 'narrador',
                timingSource: 'manual',
                speakers: project.speakers,
              });
              commitProject(
                {
                  ...project,
                  captions: [...project.captions, cap].sort((a, b) => a.startSec - b.startSec),
                },
                true
              );
              setSelectedCaptionId(cap.id);
              setSelectedWordId(cap.words[0]?.id ?? null);
              showToast('Subtítulo manual añadido.');
            }}
            onMarkWordBoundaryNow={() => {
              if (!selectedCaption || !selectedWord) return;
              handleUpdateWord(selectedCaption.id, selectedWord.id, {
                startSec: Number(currentTimeSec.toFixed(2)),
                endSec: Number(Math.max(currentTimeSec + 0.35, selectedWord.endSec).toFixed(2)),
              });
              showToast(`Palabra «${selectedWord.text}» sincronizada a ${currentTimeSec.toFixed(2)}s`);
            }}
            onExportVideo={handleExportVideo}
            onCancelExport={() => exportAbortRef.current?.abort()}
            onExportTransparentPng={handleExportTransparentPng}
            onExportSubtitleFormat={handleExportSubtitleFormat}
            onImportProjectFile={async (file) => {
              try {
                const txt = await file.text();
                const loaded = engineRef.current!.importProject(txt);
                setProject(loaded);
                setSelectedCaptionId(loaded.captions[0]?.id ?? null);
                showToast(`Proyecto cargado: ${loaded.title}`);
              } catch (err) {
                showToast(err instanceof Error ? err.message : 'No se pudo abrir el proyecto.');
              }
            }}
            onRestoreAutosave={() => {
              const saved = loadSubtitleProjectFromLocalStorage();
              if (!saved) return;
              commitProject(saved, true);
              setSelectedCaptionId(saved.captions[0]?.id ?? null);
              showToast(`Proyecto recuperado: ${saved.title}`);
            }}
            onChangeChromaKeyColor={(hex) =>
              commitProject({ ...project, chromaKeyColor: hex }, false)
            }
          />
        </div>
      </div>

      {/* Bottom Interactive Multi-Track Timeline (Desktop always visible; Mobile when timeline tab selected) */}
      <div className={mobilePanelMode === 'timeline' ? 'block' : 'hidden lg:block'}>
        <SubtitleTimeline
          project={project}
          currentTimeSec={currentTimeSec}
          selectedCaptionId={selectedCaptionId}
          selectedWordId={selectedWordId}
          waveform={waveform}
          canUndo={engineRef.current!.canUndo()}
          canRedo={engineRef.current!.canRedo()}
          hasCopiedStyle={Boolean(copiedStyle)}
          segmentLoop={segmentLoop}
          onSeek={handleSeek}
          onSelectCaption={(capId) => {
            setSelectedCaptionId(capId);
            const cap = project.captions.find((c) => c.id === capId);
            setSelectedWordId(cap?.words[0]?.id ?? null);
          }}
          onSelectWord={(capId, wordId) => {
            setSelectedCaptionId(capId);
            setSelectedWordId(wordId);
            setInspectorTab('palabra');
          }}
          onUpdateCaptionTiming={handleUpdateCaptionTiming}
          onAddCaptionAtPlayhead={() => {
            const cap = createCaptionFromText({
              text: 'Nuevo subtítulo cinematográfico',
              startSec: Number(currentTimeSec.toFixed(2)),
              endSec: Number((currentTimeSec + 2.5).toFixed(2)),
              presetId: project.activePresetId,
              speakerId: selectedCaption?.speakerId ?? project.speakers[0]?.id ?? 'narrador',
              timingSource: 'manual',
              speakers: project.speakers,
            });
            commitProject(
              {
                ...project,
                captions: [...project.captions, cap].sort((a, b) => a.startSec - b.startSec),
              },
              true
            );
            setSelectedCaptionId(cap.id);
            setSelectedWordId(cap.words[0]?.id ?? null);
          }}
          onSplitSelected={() => {
            if (!selectedCaptionId) return;
            const next = engineRef.current!.splitCaption(selectedCaptionId);
            setProject(next);
            showToast('Subtítulo dividido en dos fragmentos.');
          }}
          onMergeSelected={() => {
            if (!selectedCaptionId) return;
            const next = engineRef.current!.mergeWithNextCaption(selectedCaptionId);
            setProject(next);
            showToast('Fragmentos unidos.');
          }}
          onDeleteSelected={() => {
            if (!selectedCaptionId) return;
            const remaining = project.captions.filter((c) => c.id !== selectedCaptionId);
            commitProject({ ...project, captions: remaining }, true);
            setSelectedCaptionId(remaining[0]?.id ?? null);
          }}
          onCopyStyle={() => {
            if (!selectedCaption) return;
            setCopiedStyle({
              style: { ...selectedCaption.style },
              animation: { ...selectedCaption.animation },
              presetId: selectedCaption.presetId,
            });
            showToast('Estilo copiado.');
          }}
          onPasteStyle={() => {
            if (!selectedCaptionId || !copiedStyle) return;
            handleUpdateCaption(selectedCaptionId, (c) => ({
              ...c,
              presetId: copiedStyle.presetId,
              style: { ...copiedStyle.style },
              animation: { ...copiedStyle.animation },
            }));
            showToast('Estilo pegado.');
          }}
          onDuplicateStyleToAll={() => {
            if (!selectedCaption) return;
            commitProject(
              {
                ...project,
                captions: project.captions.map((c) => ({
                  ...c,
                  presetId: selectedCaption.presetId,
                  style: { ...selectedCaption.style },
                  animation: { ...selectedCaption.animation },
                })),
              },
              true
            );
            showToast('Estilo aplicado a todos los fragmentos.');
          }}
          onAddMarkerAtPlayhead={() => {
            commitProject(
              {
                ...project,
                markers: [
                  ...project.markers,
                  {
                    id: nextSubtitleId('mk'),
                    timeSec: Number(currentTimeSec.toFixed(2)),
                    label: `M${project.markers.length + 1}`,
                    color: '#FACC15',
                  },
                ],
              },
              true
            );
          }}
          onToggleSegmentLoop={() => {
            if (segmentLoop) {
              setSegmentLoop(null);
            } else if (selectedCaption) {
              setSegmentLoop({ startSec: selectedCaption.startSec, endSec: selectedCaption.endSec });
              handleSeek(selectedCaption.startSec);
            }
          }}
          onUndo={() => setProject(engineRef.current!.undo())}
          onRedo={() => setProject(engineRef.current!.redo())}
        />
      </div>
    </div>
  );
}
