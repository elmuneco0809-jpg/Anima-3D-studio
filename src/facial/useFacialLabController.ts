import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CharacterConfig } from '../../assets/characters';
import { mixAudioBufferToMono } from '../character/pedroAudioLipSync';
import type { FacialLabCharacterOption, FacialLabDockProps } from '../components/FacialLabDock';
import type {
  FacialLabAudioBridgeEntry,
  FacialLabViewportState,
} from '../components/PedroViewport';
import {
  addFacialKeyframe,
  analyzeSpeechAudioPcm,
  arrayBufferToBase64,
  base64ToArrayBuffer,
  buildDemoPerformance,
  cloneFacialAnimationConfig,
  createEmptyFacialAnimationConfig,
  deleteFacialKeyframe,
  duplicateFacialKeyframe,
  generateSpanishTranscriptVisemes,
  generateSyntheticDemoSpeechWav,
  loadFacialAnimationsList,
  parseFacialAnimationConfigJson,
  saveFacialAnimationsList,
  serializeFacialAnimationConfig,
  UNIVERSAL_VISEME_CATALOG,
  updateFacialKeyframe,
  type FacialAnimationConfig,
  type FacialGestureId,
  type FacialKeyframe,
  type FacialLabCameraViewId,
  type FacialLabDemoId,
  type FacialTrackId,
  type RichAudioAnalysisTrack,
  type UniversalVisemeId,
} from './index';

interface ActorAudioRuntime {
  audioEl: HTMLAudioElement;
  objectUrl: string;
  rawBuffer: ArrayBuffer;
  mimeType: string;
  track: RichAudioAnalysisTrack;
  peaks: number[];
}

function duplicateFacialAnimationConfig(config: FacialAnimationConfig): FacialAnimationConfig {
  const copy = cloneFacialAnimationConfig(config);
  const now = new Date().toISOString();
  copy.id = `face-anim-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`;
  copy.name = `${config.name} (copia)`;
  copy.createdAt = now;
  copy.updatedAt = now;
  return copy;
}

function createDefaultSecondActor(): FacialAnimationConfig {
  const cfg = createEmptyFacialAnimationConfig('elena-adult-f', 'Elena — Diálogo');
  cfg.primaryExpression = 'sonrisa_leve';
  cfg.expressionIntensity = 0.75;
  cfg.gazeTarget = {
    kind: 'personaje',
    targetCharacterId: 'daniel',
    headFollow: 0.45,
    microMovements: true,
    autoBlink: true,
  };
  return cfg;
}

export function useFacialLabController(
  customCharacters: readonly CharacterConfig[],
  isActiveSection: boolean
) {
  const initialDemo = useMemo(() => buildDemoPerformance('conversacion_cotidiana', 'pedro'), []);
  const [actors, setActors] = useState<FacialAnimationConfig[]>(() => initialDemo.actors);
  const [activeActorIndex, setActiveActorIndex] = useState(0);
  const [multiActorMode, setMultiActorMode] = useState(false);
  const [savedAnimations, setSavedAnimations] = useState<FacialAnimationConfig[]>(() =>
    loadFacialAnimationsList()
  );

  const [playheadSec, setPlayheadSec] = useState(0);
  const [seekNonce, setSeekNonce] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [loopRange, setLoopRange] = useState<[number, number] | null>(null);

  const [cameraView, setCameraView] = useState<FacialLabCameraViewId>('primer_plano');
  const [cameraZoom, setCameraZoom] = useState(1.0);
  const [cameraNonce, setCameraNonce] = useState(0);
  const [compareNeutral, setCompareNeutral] = useState(false);

  const [manualBlinkTrigger, setManualBlinkTrigger] = useState<{
    nonce: number;
    side: 'ambos' | 'izq' | 'der';
  }>({ nonce: 0, side: 'ambos' });

  const [activeGesturePreview, setActiveGesturePreview] = useState<{
    nonce: number;
    gesture: FacialGestureId;
    durationSec: number;
    intensity: number;
    loop: boolean;
  } | null>(null);

  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioRevision, setAudioRevision] = useState(0);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const audioRuntimeMapRef = useRef<Map<string, ActorAudioRuntime>>(new Map());
  const facialLabAudioRef = useRef<Record<string, FacialLabAudioBridgeEntry>>({});
  const statusTimerRef = useRef<number | null>(null);

  const flashStatus = useCallback((type: 'success' | 'error', text: string) => {
    setStatusMessage({ type, text });
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => {
      setStatusMessage(null);
      statusTimerRef.current = null;
    }, 3200);
  }, []);

  const safeActiveIdx = Math.min(activeActorIndex, Math.max(0, actors.length - 1));
  const activeConfig = actors[safeActiveIdx] ?? initialDemo.actors[0];

  const characterOptions = useMemo<FacialLabCharacterOption[]>(() => {
    const builtIns: FacialLabCharacterOption[] = [
      { id: 'pedro', label: 'Pedro', subtitle: 'Principal · 1.75 m' },
      { id: 'elena-adult-f', label: 'Elena', subtitle: 'ANIMA · 1.65 m' },
      { id: 'daniel', label: 'Daniel', subtitle: 'ANIMA · 1.72 m' },
      { id: 'leo', label: 'Leo', subtitle: 'Infantil · 1.15 m' },
      { id: 'rosa', label: 'Rosa', subtitle: 'Adulto mayor · 1.56 m' },
    ];
    const customs: FacialLabCharacterOption[] = customCharacters.map((c) => ({
      id: c.id,
      label: c.name || 'Personalizado',
      subtitle: `${
        c.body.template === 'nino' || c.body.template === 'nina'
          ? 'Infantil'
          : c.body.template === 'adulto_mayor'
            ? 'Mayor'
            : 'Personalizado'
      } · ${c.body.heightMeters.toFixed(2)} m`,
    }));
    return [...builtIns, ...customs];
  }, [customCharacters]);

  const disposeActorAudio = useCallback((actorId: string) => {
    const prev = audioRuntimeMapRef.current.get(actorId);
    if (prev) {
      prev.audioEl.pause();
      prev.audioEl.src = '';
      URL.revokeObjectURL(prev.objectUrl);
      audioRuntimeMapRef.current.delete(actorId);
    }
    delete facialLabAudioRef.current[actorId];
  }, []);

  const attachAudioBufferForActor = useCallback(
    (
      actorId: string,
      wavOrAudioBuffer: ArrayBuffer,
      mimeType: string,
      monoPcm: Float32Array,
      sampleRate: number
    ) => {
      disposeActorAudio(actorId);
      const blob = new Blob([wavOrAudioBuffer], { type: mimeType });
      const objectUrl = URL.createObjectURL(blob);
      const audioEl = new Audio(objectUrl);
      audioEl.preload = 'auto';

      const track = analyzeSpeechAudioPcm(monoPcm, sampleRate, 60, 160);
      const peaks = Array.from(track.waveformPeaks);

      audioRuntimeMapRef.current.set(actorId, {
        audioEl,
        objectUrl,
        rawBuffer: wavOrAudioBuffer,
        mimeType,
        track,
        peaks,
      });

      facialLabAudioRef.current[actorId] = {
        track,
        getTime: () => audioEl.currentTime,
        isPlaying: false,
      };
      setAudioRevision((r) => r + 1);
      return { durationSec: track.durationSec, track, peaks };
    },
    [disposeActorAudio]
  );

  const attachSyntheticDemoForActor = useCallback(
    (actor: FacialAnimationConfig, seedOffset = 0) => {
      const dur = Math.max(2.0, actor.audioRef?.durationSec ?? actor.durationSec);
      const visSegs = actor.keyframes
        .filter((kf): kf is Extract<FacialKeyframe, { track: 'visemas' }> => kf.track === 'visemas')
        .map((kf) => ({
          timeSec: kf.timeSec,
          durationSec: Math.max(0.08, kf.durationSec),
          viseme: kf.viseme,
        }));
      const fallbackSegs =
        visSegs.length > 0
          ? visSegs
          : generateSpanishTranscriptVisemes(
              actor.transcript || 'Hola, qué gusto verte hoy en ANIMA Studio.',
              dur,
              0.2
            ).map((kf) => ({
              timeSec: kf.timeSec,
              durationSec: Math.max(0.08, kf.durationSec),
              viseme: kf.viseme,
            }));
      const pitchByChar: Record<string, number> = {
        pedro: 138,
        daniel: 128,
        'elena-adult-f': 210,
        leo: 245,
        rosa: 185,
      };
      const basePitchHz = pitchByChar[actor.characterId] ?? 152 + seedOffset * 28;
      const synth = generateSyntheticDemoSpeechWav(fallbackSegs, dur, { basePitchHz });
      attachAudioBufferForActor(
        actor.id,
        synth.wavBuffer,
        'audio/wav',
        synth.samples,
        synth.sampleRate
      );
    },
    [attachAudioBufferForActor]
  );

  // Attach synthetic demo audio for initial actor on mount
  useEffect(() => {
    const first = initialDemo.actors[0];
    if (first?.audioRef?.isSyntheticDemo) {
      attachSyntheticDemoForActor(first, 0);
    }
    return () => {
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
      for (const actorId of Array.from(audioRuntimeMapRef.current.keys())) {
        disposeActorAudio(actorId);
      }
    };
  }, [initialDemo, attachSyntheticDemoForActor, disposeActorAudio]);

  const pauseAllActorAudio = useCallback(() => {
    for (const [actorId, rt] of audioRuntimeMapRef.current.entries()) {
      rt.audioEl.pause();
      if (facialLabAudioRef.current[actorId]) {
        facialLabAudioRef.current[actorId].isPlaying = false;
      }
    }
  }, []);

  // Pause audio if leaving the Facial Lab section
  useEffect(() => {
    if (!isActiveSection && isPlaying) {
      setIsPlaying(false);
      pauseAllActorAudio();
    }
  }, [isActiveSection, isPlaying, pauseAllActorAudio]);

  const syncAudioElementsToPlayhead = useCallback(
    (timeSec: number, shouldPlay: boolean) => {
      const visibleActors = multiActorMode ? actors.slice(0, 2) : [activeConfig];
      for (const [actorId, rt] of audioRuntimeMapRef.current.entries()) {
        const actor = visibleActors.find((a) => a.id === actorId);
        if (!actor || !shouldPlay) {
          rt.audioEl.pause();
          if (facialLabAudioRef.current[actorId]) {
            facialLabAudioRef.current[actorId].isPlaying = false;
          }
          continue;
        }
        const offset = actor.audioRef?.offsetSec ?? 0;
        const localT = timeSec - offset;
        const audioDur = rt.track.durationSec;
        if (localT >= 0 && localT < audioDur - 0.04) {
          if (Math.abs(rt.audioEl.currentTime - localT) > 0.14) {
            try {
              rt.audioEl.currentTime = Math.max(0, Math.min(audioDur, localT));
            } catch {
              // Ignore seek errors before metadata loads
            }
          }
          if (rt.audioEl.paused) {
            rt.audioEl.play().catch(() => {
              // Ignore autoplay restrictions in headless/muted environments
            });
          }
          if (facialLabAudioRef.current[actorId]) {
            facialLabAudioRef.current[actorId].isPlaying = true;
          }
        } else {
          if (!rt.audioEl.paused) {
            rt.audioEl.pause();
          }
          if (facialLabAudioRef.current[actorId]) {
            facialLabAudioRef.current[actorId].isPlaying = false;
          }
        }
      }
    },
    [actors, activeConfig, multiActorMode]
  );

  const handleUpdateConfig = useCallback(
    (updater: (prev: FacialAnimationConfig) => FacialAnimationConfig) => {
      setActors((prev) =>
        prev.map((actor, idx) => {
          if (idx !== safeActiveIdx) return actor;
          const next = updater(actor);
          return { ...next, updatedAt: new Date().toISOString() };
        })
      );
    },
    [safeActiveIdx]
  );

  const handleSelectCharacter = useCallback(
    (characterId: string) => {
      handleUpdateConfig((prev) => ({ ...prev, characterId }));
      setCameraNonce((n) => n + 1);
    },
    [handleUpdateConfig]
  );

  const handleToggleMultiActorMode = useCallback(() => {
    setMultiActorMode((prev) => {
      const next = !prev;
      if (next && actors.length < 2) {
        setActors((curr) => [...curr, createDefaultSecondActor()]);
      }
      setCameraNonce((n) => n + 1);
      return next;
    });
  }, [actors.length]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      if (next) {
        const dur = Math.max(0.5, activeConfig.durationSec);
        const startT = playheadSec >= dur - 0.05 ? (loopRange ? loopRange[0] : 0) : playheadSec;
        if (startT !== playheadSec) {
          setPlayheadSec(startT);
          setSeekNonce((n) => n + 1);
        }
        syncAudioElementsToPlayhead(startT, true);
      } else {
        pauseAllActorAudio();
      }
      return next;
    });
  }, [activeConfig.durationSec, playheadSec, loopRange, syncAudioElementsToPlayhead, pauseAllActorAudio]);

  const handleStopPlayback = useCallback(() => {
    setIsPlaying(false);
    pauseAllActorAudio();
    const start = loopRange ? loopRange[0] : 0;
    setPlayheadSec(start);
    setSeekNonce((n) => n + 1);
  }, [loopRange, pauseAllActorAudio]);

  const handleScrubTo = useCallback(
    (timeSec: number) => {
      const clamped = Math.max(0, Math.min(activeConfig.durationSec, timeSec));
      setPlayheadSec(clamped);
      setSeekNonce((n) => n + 1);
      syncAudioElementsToPlayhead(clamped, isPlaying);
    },
    [activeConfig.durationSec, isPlaying, syncAudioElementsToPlayhead]
  );

  const handlePlayheadSync = useCallback(
    (timeSec: number, ended: boolean) => {
      setPlayheadSec(timeSec);
      if (ended) {
        setIsPlaying(false);
        pauseAllActorAudio();
      } else {
        syncAudioElementsToPlayhead(timeSec, true);
      }
    },
    [pauseAllActorAudio, syncAudioElementsToPlayhead]
  );

  const handleLoadDemo = useCallback(
    (demoId: FacialLabDemoId) => {
      pauseAllActorAudio();
      setIsPlaying(false);
      setActiveGesturePreview(null);
      setCompareNeutral(false);
      setLoopRange(null);

      const demo = buildDemoPerformance(demoId, activeConfig.characterId || 'pedro');
      setActors(demo.actors);
      setActiveActorIndex(0);
      setMultiActorMode(demo.actors.length > 1);
      setPlayheadSec(0);
      setSeekNonce((n) => n + 1);
      setCameraView(demo.actors.length > 1 ? 'frontal' : 'primer_plano');
      setCameraZoom(1.0);
      setCameraNonce((n) => n + 1);

      demo.actors.forEach((actor, idx) => {
        if (actor.audioRef?.isSyntheticDemo) {
          attachSyntheticDemoForActor(actor, idx);
        }
      });

      flashStatus('success', `Demo cargada: ${demo.name}`);
    },
    [activeConfig.characterId, pauseAllActorAudio, attachSyntheticDemoForActor, flashStatus]
  );

  const handlePreviewViseme = useCallback(
    (viseme: UniversalVisemeId) => {
      const shape = UNIVERSAL_VISEME_CATALOG[viseme].shape;
      handleUpdateConfig((prev) => ({
        ...prev,
        manualOffsets: {
          ...prev.manualOffsets,
          jawOpen: shape.jawOpen,
          mouthWidth: shape.mouthWidth,
          lipRound: shape.lipRound,
          upperLipLift: shape.upperLipLift,
          lowerLipDrop: shape.lowerLipDrop,
          tongueHeight: shape.tongueHeight,
          tongueOut: shape.tongueOut,
          lipPress: shape.lipPress,
        },
      }));
    },
    [handleUpdateConfig]
  );

  const handleTriggerManualBlink = useCallback((side: 'ambos' | 'izq' | 'der') => {
    setManualBlinkTrigger((prev) => ({ nonce: prev.nonce + 1, side }));
  }, []);

  const handleStartGesturePreview = useCallback(
    (gesture: FacialGestureId, durationSec: number, intensity: number, loop: boolean) => {
      setActiveGesturePreview((prev) => ({
        nonce: (prev?.nonce ?? 0) + 1,
        gesture,
        durationSec,
        intensity,
        loop,
      }));
    },
    []
  );

  const handleStopGesturePreview = useCallback(() => {
    setActiveGesturePreview(null);
  }, []);

  const handleUploadAudio = useCallback(
    async (file: File) => {
      setAudioLoading(true);
      setAudioError(null);
      try {
        const buffer = await file.arrayBuffer();
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) {
          throw new Error('Web Audio API no disponible en este navegador.');
        }
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(buffer.slice(0));
        const mono = mixAudioBufferToMono(decoded);
        await ctx.close();

        const mime = file.type || (file.name.toLowerCase().endsWith('.mp3') ? 'audio/mpeg' : 'audio/wav');
        const { durationSec } = attachAudioBufferForActor(
          activeConfig.id,
          buffer,
          mime,
          mono,
          decoded.sampleRate
        );

        handleUpdateConfig((prev) => ({
          ...prev,
          durationSec: Math.max(prev.durationSec, Number(durationSec.toFixed(2))),
          audioRef: {
            label: file.name,
            durationSec: Number(durationSec.toFixed(2)),
            offsetSec: 0,
            isSyntheticDemo: false,
            mimeType: mime,
          },
        }));
        flashStatus('success', `Audio analizado: ${file.name}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'No se pudo decodificar el archivo de audio.';
        setAudioError(msg);
      } finally {
        setAudioLoading(false);
      }
    },
    [activeConfig.id, attachAudioBufferForActor, handleUpdateConfig, flashStatus]
  );

  const handleGenerateDemoAudio = useCallback(() => {
    setAudioError(null);
    const dur = Math.max(2.5, Math.min(10, activeConfig.durationSec));
    attachSyntheticDemoForActor(activeConfig, safeActiveIdx);
    handleUpdateConfig((prev) => ({
      ...prev,
      audioRef: {
        label: 'Audio sintético de prueba (ES)',
        durationSec: Number(dur.toFixed(2)),
        offsetSec: 0,
        isSyntheticDemo: true,
        mimeType: 'audio/wav',
      },
    }));
    flashStatus('success', 'Audio sintético de prueba generado.');
  }, [activeConfig, safeActiveIdx, attachSyntheticDemoForActor, handleUpdateConfig, flashStatus]);

  const handleClearAudio = useCallback(() => {
    disposeActorAudio(activeConfig.id);
    setAudioRevision((r) => r + 1);
    handleUpdateConfig((prev) => ({ ...prev, audioRef: null }));
    flashStatus('success', 'Pista de audio eliminada.');
  }, [activeConfig.id, disposeActorAudio, handleUpdateConfig, flashStatus]);

  const handleGenerateTranscriptVisemes = useCallback(() => {
    const text = activeConfig.transcript.trim();
    if (!text) {
      flashStatus('error', 'Escribe primero un texto en español para generar visemas.');
      return;
    }
    const startSec = activeConfig.audioRef?.offsetSec ?? 0.2;
    const dur = Math.max(1.2, activeConfig.audioRef?.durationSec ?? activeConfig.durationSec);
    const generated = generateSpanishTranscriptVisemes(text, dur, startSec);
    handleUpdateConfig((prev) => ({
      ...prev,
      lipSyncMode: 'audio_texto',
      keyframes: [
        ...prev.keyframes.filter((kf) => kf.track !== 'visemas'),
        ...generated,
      ].sort((a, b) => a.timeSec - b.timeSec),
    }));
    flashStatus('success', `${generated.length} claves de visema generadas (editables).`);
  }, [activeConfig.transcript, activeConfig.audioRef, activeConfig.durationSec, handleUpdateConfig, flashStatus]);

  const handleAddKeyframeAtPlayhead = useCallback(
    (track: FacialTrackId, payload?: Partial<FacialKeyframe>) => {
      const id = `kf_${track}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      const t = Number(playheadSec.toFixed(2));
      let newKf: FacialKeyframe;
      switch (track) {
        case 'visemas':
          newKf = {
            id,
            track: 'visemas',
            timeSec: t,
            durationSec: 0.22,
            curve: 'suave',
            viseme: 'A',
            weight: 0.95,
            label: 'A',
            ...(payload as Partial<Extract<FacialKeyframe, { track: 'visemas' }>>),
          };
          break;
        case 'mandibula':
          newKf = {
            id,
            track: 'mandibula',
            timeSec: t,
            durationSec: 0.45,
            curve: 'suave',
            jawOpen: activeConfig.manualOffsets.jawOpen ?? 0.65,
            label: 'Mandíbula',
            ...(payload as Partial<Extract<FacialKeyframe, { track: 'mandibula' }>>),
          };
          break;
        case 'expresiones':
          newKf = {
            id,
            track: 'expresiones',
            timeSec: t,
            durationSec: 1.2,
            curve: 'suave',
            expression: activeConfig.primaryExpression,
            secondaryExpression: activeConfig.secondaryExpression,
            secondaryWeight: activeConfig.secondaryWeight,
            label: activeConfig.primaryExpression,
            ...(payload as Partial<Extract<FacialKeyframe, { track: 'expresiones' }>>),
          };
          break;
        case 'intensidad':
          newKf = {
            id,
            track: 'intensidad',
            timeSec: t,
            durationSec: 0.9,
            curve: 'suave',
            intensity: activeConfig.expressionIntensity,
            label: `${Math.round(activeConfig.expressionIntensity * 100)}%`,
            ...(payload as Partial<Extract<FacialKeyframe, { track: 'intensidad' }>>),
          };
          break;
        case 'ojos':
          newKf = {
            id,
            track: 'ojos',
            timeSec: t,
            durationSec: 0.8,
            curve: 'suave',
            eyeOpenL: 1 + (activeConfig.manualOffsets.eyeOpenL ?? 0),
            eyeOpenR: 1 + (activeConfig.manualOffsets.eyeOpenR ?? 0),
            eyeSquintL: activeConfig.manualOffsets.eyeSquintL ?? 0,
            eyeSquintR: activeConfig.manualOffsets.eyeSquintR ?? 0,
            label: 'Ojos',
            ...(payload as Partial<Extract<FacialKeyframe, { track: 'ojos' }>>),
          };
          break;
        case 'cejas':
          newKf = {
            id,
            track: 'cejas',
            timeSec: t,
            durationSec: 0.9,
            curve: 'suave',
            browRaiseL: activeConfig.manualOffsets.browRaiseL ?? 0.4,
            browRaiseR: activeConfig.manualOffsets.browRaiseR ?? 0.4,
            browTiltL: activeConfig.manualOffsets.browTiltL ?? 0,
            browTiltR: activeConfig.manualOffsets.browTiltR ?? 0,
            label: 'Cejas',
            ...(payload as Partial<Extract<FacialKeyframe, { track: 'cejas' }>>),
          };
          break;
        case 'parpadeos':
          newKf = {
            id,
            track: 'parpadeos',
            timeSec: t,
            durationSec: 0.18,
            curve: 'suave',
            side: 'ambos',
            label: 'Parpadeo',
            ...(payload as Partial<Extract<FacialKeyframe, { track: 'parpadeos' }>>),
          };
          break;
        case 'mirada':
          newKf = {
            id,
            track: 'mirada',
            timeSec: t,
            durationSec: 0.9,
            curve: 'suave',
            gazeX: activeConfig.manualOffsets.gazeX ?? 0,
            gazeY: activeConfig.manualOffsets.gazeY ?? 0,
            label: 'Mirada',
            ...(payload as Partial<Extract<FacialKeyframe, { track: 'mirada' }>>),
          };
          break;
        case 'cabeza':
          newKf = {
            id,
            track: 'cabeza',
            timeSec: t,
            durationSec: 1.0,
            curve: 'suave',
            headYaw: activeConfig.manualOffsets.headYaw ?? 0.15,
            headPitch: activeConfig.manualOffsets.headPitch ?? 0,
            headRoll: activeConfig.manualOffsets.headRoll ?? 0,
            label: 'Cabeza',
            ...(payload as Partial<Extract<FacialKeyframe, { track: 'cabeza' }>>),
          };
          break;
        case 'gestos':
          newKf = {
            id,
            track: 'gestos',
            timeSec: t,
            durationSec: 1.4,
            curve: 'suave',
            gesture: 'suspirar',
            intensity: 0.9,
            label: 'Gesto',
            ...(payload as Partial<Extract<FacialKeyframe, { track: 'gestos' }>>),
          };
          break;
        case 'audio':
        default:
          newKf = {
            id,
            track: 'audio',
            timeSec: t,
            durationSec: Math.min(2, activeConfig.durationSec - t),
            curve: 'lineal',
            clipName: activeConfig.audioRef?.label ?? 'Marca de audio',
            offsetSec: 0,
            label: 'Audio',
            ...(payload as Partial<Extract<FacialKeyframe, { track: 'audio' }>>),
          };
          break;
      }

      handleUpdateConfig((prev) => addFacialKeyframe(prev, newKf));
      flashStatus('success', `Clave añadida en pista «${track}» (${t.toFixed(2)}s).`);
    },
    [playheadSec, activeConfig, handleUpdateConfig, flashStatus]
  );

  const handleUpdateKeyframe = useCallback(
    (id: string, patch: Partial<FacialKeyframe>) => {
      handleUpdateConfig((prev) => updateFacialKeyframe(prev, id, patch));
    },
    [handleUpdateConfig]
  );

  const handleDuplicateKeyframe = useCallback(
    (id: string) => {
      handleUpdateConfig((prev) => duplicateFacialKeyframe(prev, id).config);
    },
    [handleUpdateConfig]
  );

  const handleDeleteKeyframe = useCallback(
    (id: string) => {
      handleUpdateConfig((prev) => deleteFacialKeyframe(prev, id));
    },
    [handleUpdateConfig]
  );

  const handleResetRegion = useCallback(
    (region: 'all' | 'boca' | 'ojos' | 'cejas') => {
      if (region === 'all') {
        setActiveGesturePreview(null);
        handleUpdateConfig((prev) => ({
          ...prev,
          primaryExpression: 'neutral',
          expressionIntensity: 1,
          secondaryExpression: 'neutral',
          secondaryWeight: 0,
          manualOffsets: {},
        }));
        flashStatus('success', 'Rostro restablecido a Neutral.');
      } else if (region === 'boca') {
        handleUpdateConfig((prev) => {
          const next = { ...prev.manualOffsets };
          delete next.jawOpen;
          delete next.mouthWidth;
          delete next.lipRound;
          delete next.upperLipLift;
          delete next.lowerLipDrop;
          delete next.smileL;
          delete next.smileR;
          delete next.cheekL;
          delete next.cheekR;
          delete next.tongueHeight;
          delete next.tongueOut;
          delete next.lipPress;
          delete next.cheekPuff;
          delete next.teethClench;
          return { ...prev, manualOffsets: next };
        });
      } else if (region === 'ojos') {
        handleUpdateConfig((prev) => {
          const next = { ...prev.manualOffsets };
          delete next.eyeOpenL;
          delete next.eyeOpenR;
          delete next.eyeSquintL;
          delete next.eyeSquintR;
          delete next.gazeX;
          delete next.gazeY;
          return {
            ...prev,
            gazeTarget: { ...prev.gazeTarget, kind: 'manual' },
            manualOffsets: next,
          };
        });
      } else if (region === 'cejas') {
        handleUpdateConfig((prev) => {
          const next = { ...prev.manualOffsets };
          delete next.browRaiseL;
          delete next.browRaiseR;
          delete next.browTiltL;
          delete next.browTiltR;
          delete next.tension;
          delete next.headYaw;
          delete next.headPitch;
          delete next.headRoll;
          return { ...prev, manualOffsets: next };
        });
      }
    },
    [handleUpdateConfig, flashStatus]
  );

  const handleSavePerformance = useCallback(() => {
    const cleanCopy = cloneFacialAnimationConfig(activeConfig);
    cleanCopy.updatedAt = new Date().toISOString();
    setSavedAnimations((prev) => {
      const exists = prev.some((item) => item.id === cleanCopy.id);
      const next = exists
        ? prev.map((item) => (item.id === cleanCopy.id ? cleanCopy : item))
        : [cleanCopy, ...prev];
      saveFacialAnimationsList(next);
      return next;
    });
    flashStatus('success', `Animación «${cleanCopy.name}» guardada.`);
  }, [activeConfig, flashStatus]);

  const handleDuplicatePerformance = useCallback(() => {
    const dup = duplicateFacialAnimationConfig(activeConfig);
    handleUpdateConfig(() => dup);
    setSavedAnimations((prev) => {
      const next = [dup, ...prev];
      saveFacialAnimationsList(next);
      return next;
    });
    flashStatus('success', `Duplicada como «${dup.name}».`);
  }, [activeConfig, handleUpdateConfig, flashStatus]);

  const handleLoadSavedPerformance = useCallback(
    (id: string) => {
      const found = savedAnimations.find((a) => a.id === id);
      if (!found) return;
      const cloned = cloneFacialAnimationConfig(found);
      handleUpdateConfig(() => cloned);
      setPlayheadSec(0);
      setSeekNonce((n) => n + 1);
      if (cloned.audioRef?.isSyntheticDemo) {
        attachSyntheticDemoForActor(cloned, safeActiveIdx);
      }
      flashStatus('success', `Cargada: ${cloned.name}`);
    },
    [savedAnimations, handleUpdateConfig, attachSyntheticDemoForActor, safeActiveIdx, flashStatus]
  );

  const handleDeleteSavedPerformance = useCallback(
    (id: string) => {
      setSavedAnimations((prev) => {
        const next = prev.filter((a) => a.id !== id);
        saveFacialAnimationsList(next);
        return next;
      });
      flashStatus('success', 'Animación guardada eliminada.');
    },
    [flashStatus]
  );

  const handleExportJson = useCallback(
    (portableBundle: boolean) => {
      const rt = audioRuntimeMapRef.current.get(activeConfig.id);
      let payloadConfig = activeConfig;
      if (portableBundle && rt) {
        payloadConfig = cloneFacialAnimationConfig(activeConfig);
        payloadConfig.audioRef = {
          label: activeConfig.audioRef?.label ?? 'Audio embebido',
          durationSec: rt.track.durationSec,
          offsetSec: activeConfig.audioRef?.offsetSec ?? 0,
          isSyntheticDemo: activeConfig.audioRef?.isSyntheticDemo ?? false,
          mimeType: rt.mimeType,
          embeddedBase64: arrayBufferToBase64(rt.rawBuffer),
        };
      }
      const json = serializeFacialAnimationConfig(payloadConfig, {
        includeEmbeddedAudio: Boolean(portableBundle && rt),
      });

      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeSlug = activeConfig.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36) || 'facial';
      a.download = portableBundle ? `${safeSlug}-portable.json` : `${safeSlug}.json`;
      a.click();
      URL.revokeObjectURL(url);
      flashStatus(
        'success',
        portableBundle && rt
          ? 'Paquete portable JSON con audio exportado.'
          : 'Configuración facial JSON exportada.'
      );
    },
    [activeConfig, flashStatus]
  );

  const handleImportJsonFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = parseFacialAnimationConfigJson(text);
        if (!parsed.ok) {
          flashStatus('error', parsed.error);
          return;
        }
        const imported = parsed.config;
        const embeddedB64 = imported.audioRef?.embeddedBase64;
        const embeddedMime = imported.audioRef?.mimeType ?? 'audio/wav';

        if (embeddedB64) {
          try {
            const rawBuf = base64ToArrayBuffer(embeddedB64);
            const AudioCtx =
              window.AudioContext ||
              (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (AudioCtx) {
              const ctx = new AudioCtx();
              const decoded = await ctx.decodeAudioData(rawBuf.slice(0));
              const mono = mixAudioBufferToMono(decoded);
              await ctx.close();
              attachAudioBufferForActor(imported.id, rawBuf, embeddedMime, mono, decoded.sampleRate);
            }
          } catch {
            // Keep imported keyframes even if embedded audio fails to decode
          }
          if (imported.audioRef) {
            delete imported.audioRef.embeddedBase64;
          }
        } else if (imported.audioRef?.isSyntheticDemo) {
          attachSyntheticDemoForActor(imported, safeActiveIdx);
        }

        handleUpdateConfig(() => imported);
        setPlayheadSec(0);
        setSeekNonce((n) => n + 1);
        flashStatus('success', `Importada: ${imported.name}`);
      } catch {
        flashStatus('error', 'No se pudo leer el archivo JSON facial.');
      }
    },
    [attachAudioBufferForActor, attachSyntheticDemoForActor, handleUpdateConfig, safeActiveIdx, flashStatus]
  );

  const handleRecenterCamera = useCallback(() => {
    setCameraZoom(1.0);
    setCameraNonce((n) => n + 1);
  }, []);

  const activeWaveformPeaks = useMemo(() => {
    void audioRevision;
    return audioRuntimeMapRef.current.get(activeConfig.id)?.peaks ?? [];
  }, [activeConfig.id, audioRevision]);

  const viewportState = useMemo<FacialLabViewportState>(
    () => ({
      actors,
      activeActorIndex: safeActiveIdx,
      multiActorMode,
      compareNeutral,
      cameraView,
      cameraZoom,
      cameraNonce,
      isPlaying,
      playheadSec,
      seekNonce,
      loopEnabled,
      loopRange,
      manualBlinkTrigger,
      activeGesturePreview,
      customCharacters,
    }),
    [
      actors,
      safeActiveIdx,
      multiActorMode,
      compareNeutral,
      cameraView,
      cameraZoom,
      cameraNonce,
      isPlaying,
      playheadSec,
      seekNonce,
      loopEnabled,
      loopRange,
      manualBlinkTrigger,
      activeGesturePreview,
      customCharacters,
    ]
  );

  const dockProps: Omit<
    FacialLabDockProps,
    'dockExpanded' | 'isCompactViewport' | 'isLandscapeCompact' | 'onToggleDockExpanded'
  > = {
    activeConfig,
    characterOptions,
    customCharacters,
    multiActorMode,
    actors,
    activeActorIndex: safeActiveIdx,
    playheadSec,
    isPlaying,
    loopEnabled,
    loopRange,
    waveformPeaks: activeWaveformPeaks,
    audioLoading,
    audioError,
    cameraView,
    cameraZoom,
    compareNeutral,
    activeGesturePreview: activeGesturePreview
      ? {
          gesture: activeGesturePreview.gesture,
          durationSec: activeGesturePreview.durationSec,
          intensity: activeGesturePreview.intensity,
          loop: activeGesturePreview.loop,
        }
      : null,
    savedAnimations,
    statusMessage,
    onSelectCharacter: handleSelectCharacter,
    onToggleMultiActorMode: handleToggleMultiActorMode,
    onSelectActorIndex: (idx) => {
      setActiveActorIndex(idx);
      setCameraNonce((n) => n + 1);
    },
    onSelectCameraView: (view) => {
      setCameraView(view);
      setCameraNonce((n) => n + 1);
    },
    onChangeCameraZoom: setCameraZoom,
    onRecenterCamera: handleRecenterCamera,
    onToggleCompareNeutral: () => setCompareNeutral((v) => !v),
    onTogglePlay: handleTogglePlay,
    onStopPlayback: handleStopPlayback,
    onScrubTo: handleScrubTo,
    onToggleLoop: () => setLoopEnabled((v) => !v),
    onChangeLoopRange: setLoopRange,
    onUpdateConfig: handleUpdateConfig,
    onLoadDemo: handleLoadDemo,
    onPreviewViseme: handlePreviewViseme,
    onTriggerManualBlink: handleTriggerManualBlink,
    onStartGesturePreview: handleStartGesturePreview,
    onStopGesturePreview: handleStopGesturePreview,
    onUploadAudio: (file) => void handleUploadAudio(file),
    onGenerateDemoAudio: handleGenerateDemoAudio,
    onClearAudio: handleClearAudio,
    onGenerateTranscriptVisemes: handleGenerateTranscriptVisemes,
    onAddKeyframeAtPlayhead: handleAddKeyframeAtPlayhead,
    onUpdateKeyframe: handleUpdateKeyframe,
    onDuplicateKeyframe: handleDuplicateKeyframe,
    onDeleteKeyframe: handleDeleteKeyframe,
    onResetRegion: handleResetRegion,
    onSavePerformance: handleSavePerformance,
    onDuplicatePerformance: handleDuplicatePerformance,
    onLoadSavedPerformance: handleLoadSavedPerformance,
    onDeleteSavedPerformance: handleDeleteSavedPerformance,
    onExportJson: handleExportJson,
    onImportJsonFile: (file) => void handleImportJsonFile(file),
  };

  return {
    viewportState,
    facialLabAudioRef,
    dockProps,
    onPlayheadSync: handlePlayheadSync,
    onRecenterCamera: handleRecenterCamera,
    onTogglePlay: handleTogglePlay,
    pauseAllActorAudio,
  };
}
