/**
 * VOICE STUDIO 2.0 — Estudio independiente de voces, criaturas, ENTIDAD-01 y Laboratorio de Pronunciación
 * Pedro Unified Studio — Audio Studio 2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Film,
  FlaskConical,
  FolderPlus,
  Mic,
  Play,
  Plus,
  RefreshCw,
  Save,
  Sliders,
  Square,
  Subtitles,
  Trash2,
  Upload,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  ACTING_VOICE_EMOTIONS_V2,
  CREATURE_VOICE_EMOTIONS,
  CREATURE_VOICE_PRESET_IDS,
  DEFAULT_VOCAL_EFFECTS,
  HUMAN_VOICE_EMOTIONS,
  PRONUNCIATION_LAB_CATEGORIES,
  PRONUNCIATION_LAB_PRESETS,
  VOICE_CATEGORIES,
  VOICE_EMOTIONS,
  VOICE_ENGINE_CAPABILITIES,
  VOICE_SAMPLE_RATE,
  buildAmplitudeVisemeCues,
  deleteCustomVoiceProfile,
  deleteSavedVoiceClip,
  encodePcmToWavBlob,
  formatPhonemesAsIpa,
  getAllVoiceProfiles,
  loadHumanVocalIdentities,
  loadSavedVoiceClips,
  previewWebSpeechVoice,
  resetHumanVocalIdentity,
  saveCustomVoiceProfile,
  saveHumanVocalIdentity,
  saveVoiceClipRecord,
  synthesizeSpanishFormantVoice,
  textToSpanishPhonemes,
  type GeneratedVoiceAsset,
  type HumanVocalIdentity,
  type PronunciationLabCategoryId,
  type SavedVoiceClipRecord,
  type VocalEffectsConfig,
  type VoiceCategoryId,
  type VoiceCharacterProfile,
  type VoiceEmotionId,
  type VoiceEngineProviderId,
  type VoiceSystemMode,
} from './voiceEngine';
import {
  saveAudioLibraryAsset,
  setAudioStudioHandoff,
} from './audioLibrary';
import { VoiceLabABCPanel } from './VoiceLabABCPanel';
import { ACTING_INTENSITY_LEVELS, type ActingIntensityLevel } from './voiceEngine2/performance';

export interface VoiceStudioWorkspaceProps {
  onBack?: () => void;
  embedded?: boolean;
  onNavigateAudioTab?: (tab: 'mixer' | 'dialogue' | 'subtitles' | 'library') => void;
  onSendToCinemaTimeline?: (payload: {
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
  }) => void;
  initialText?: string;
  initialProfileId?: string;
}

const SAMPLE_LINES: readonly {
  label: string;
  category: VoiceCategoryId;
  mode: VoiceSystemMode;
  profileId: string;
  emotion: VoiceEmotionId;
  text: string;
}[] = [
  {
    label: 'Elena — ¿Quién está ahí? (Miedo)',
    category: 'humanas',
    mode: 'human',
    profileId: 'voice-elena',
    emotion: 'miedo',
    text: '[respiro] ¿Quién está ahí? [pausa] ¿Daniel? ¿Eres tú?',
  },
  {
    label: 'ENTIDAD-01 — Aprendiendo a ser humano',
    category: 'entidades_sobrenaturales',
    mode: 'creature',
    profileId: 'voice-entidad-01',
    emotion: 'imitacion_humana',
    text: 'Elena. [pausa] Estoy aprendiendo a ser humano.',
  },
  {
    label: 'ENTIDAD-01 — ¿Cuántos huesos?',
    category: 'entidades_sobrenaturales',
    mode: 'creature',
    profileId: 'voice-entidad-01',
    emotion: 'calma_inquietante',
    text: 'Tengo una pregunta. [pausa] ¿Cuántos huesos necesito?',
  },
  {
    label: 'IMITADOR — Reflejo',
    category: 'criaturas',
    mode: 'creature',
    profileId: 'voice-imitador',
    emotion: 'distorsion_progresiva',
    text: 'Creo que ya aprendí [pausa] a mover tu cara.',
  },
  {
    label: 'TRANSMISIÓN-09 — Señal',
    category: 'extraterrestres',
    mode: 'creature',
    profileId: 'voice-transmision-09',
    emotion: 'curiosidad',
    text: 'Frecuencia abierta. [pausa] Escuchamos latidos humanos en el pasillo.',
  },
  {
    label: 'Daniel — Natural / Alegría',
    category: 'humanas',
    mode: 'human',
    profileId: 'voice-daniel',
    emotion: 'alegria',
    text: 'Perfecto, Elena. Ya tenemos el sistema de voces listo para grabar.',
  },
];

export const VoiceStudioWorkspace: React.FC<VoiceStudioWorkspaceProps> = ({
  onBack,
  embedded = false,
  onNavigateAudioTab,
  onSendToCinemaTimeline,
  initialText,
  initialProfileId,
}) => {
  const [studioTab, setStudioTab] = useState<'studio' | 'fx' | 'lab' | 'abc'>('studio');
  const [engineMode, setEngineMode] = useState<'human' | 'creature' | 'all'>(() =>
    initialProfileId && CREATURE_VOICE_PRESET_IDS.includes(initialProfileId) ? 'creature' : 'human'
  );
  const [labCategory, setLabCategory] = useState<PronunciationLabCategoryId>('oraciones');
  const [activeCategory, setActiveCategory] = useState<VoiceCategoryId | 'todas'>('todas');

  const [profiles, setProfiles] = useState<VoiceCharacterProfile[]>(() => getAllVoiceProfiles());
  const [humanIdentities, setHumanIdentities] = useState<HumanVocalIdentity[]>(() =>
    loadHumanVocalIdentities()
  );
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    initialProfileId || 'voice-elena'
  );
  const [engine, setEngine] = useState<VoiceEngineProviderId>('formant_es_mx_v2');
  const [actingLevel, setActingLevel] = useState<ActingIntensityLevel>('moderada');
  const [text, setText] = useState<string>(
    initialText || '[respiro] ¿Quién está ahí? [pausa] Estoy escuchando algo en el pasillo.'
  );
  const [emotion, setEmotion] = useState<VoiceEmotionId>('miedo');
  const [speed, setSpeed] = useState<number>(0.96);
  const [pitchShift, setPitchShift] = useState<number>(0);
  const [volume, setVolume] = useState<number>(1.0);
  const [intensity, setIntensity] = useState<number>(1.0);
  const [expressiveness, setExpressiveness] = useState<number>(4.8);
  const [reactionEffect, setReactionEffect] = useState<
    'none' | 'suspiro' | 'quejido' | 'risa_corta' | 'jadeo'
  >('none');
  const [effects, setEffects] = useState<VocalEffectsConfig>(() => {
    const initial = getAllVoiceProfiles().find((p) => p.id === (initialProfileId || 'voice-elena'));
    return { ...DEFAULT_VOCAL_EFFECTS, ...(initial?.defaultEffects ?? {}) };
  });

  const [customPresetName, setCustomPresetName] = useState<string>('');
  const [generatedAsset, setGeneratedAsset] = useState<GeneratedVoiceAsset | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Voice Studio V1.0 — Human Voice Engine (identidades permanentes) + Creature Voice Engine (ENTIDAD-01 preservada y 8 presets).'
  );
  const [savedClips, setSavedClips] = useState<SavedVoiceClipRecord[]>(() =>
    loadSavedVoiceClips()
  );
  const [importedName, setImportedName] = useState<string | null>(null);
  const [importedPcm, setImportedPcm] = useState<Float32Array | null>(null);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === selectedProfileId) ?? profiles[0]!,
    [profiles, selectedProfileId]
  );

  const activeHumanIdentity = useMemo(
    () =>
      humanIdentities.find(
        (h) => h.profileId === activeProfile.id || h.characterId === activeProfile.characterId
      ) ?? null,
    [humanIdentities, activeProfile]
  );

  const filteredProfiles = useMemo(() => {
    if (engineMode === 'human') {
      return profiles.filter(
        (p) => (p.category ?? 'humanas') === 'humanas' || (p.category ?? 'humanas') === 'narradores'
      );
    }
    if (engineMode === 'creature') {
      const official = CREATURE_VOICE_PRESET_IDS.map((id) => profiles.find((p) => p.id === id)).filter(
        (p): p is VoiceCharacterProfile => Boolean(p)
      );
      const userCustom = profiles.filter(
        (p) =>
          p.id.startsWith('voice-custom-') &&
          !CREATURE_VOICE_PRESET_IDS.includes(p.id) &&
          p.voiceSystem === 'creature'
      );
      return [...official, ...userCustom];
    }
    if (activeCategory === 'todas') return profiles;
    return profiles.filter((p) => (p.category ?? 'humanas') === activeCategory);
  }, [activeCategory, engineMode, profiles]);

  const legacyEmotions = useMemo(
    () => VOICE_EMOTIONS.filter((e) => e.domain === 'legacy'),
    []
  );

  const caps = VOICE_ENGINE_CAPABILITIES[engine];
  const livePhonemes = useMemo(() => textToSpanishPhonemes(text), [text]);
  const liveIpa = useMemo(() => formatPhonemesAsIpa(livePhonemes), [livePhonemes]);
  const filteredLabItems = useMemo(
    () => PRONUNCIATION_LAB_PRESETS.filter((item) => item.category === labCategory),
    [labCategory]
  );

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const selectProfile = useCallback(
    (profileId: string) => {
      const nextProf = profiles.find((p) => p.id === profileId);
      setSelectedProfileId(profileId);
      if (nextProf) {
        setEmotion(nextProf.defaultEmotion);
        setSpeed(nextProf.baseSpeed);
        setExpressiveness(nextProf.expressiveness);
        setEffects({ ...DEFAULT_VOCAL_EFFECTS, ...(nextProf.defaultEffects ?? {}) });
      }
    },
    [profiles]
  );

  const updateHumanIdentityField = useCallback(
    <K extends keyof HumanVocalIdentity>(characterId: string, key: K, value: HumanVocalIdentity[K]) => {
      setHumanIdentities((prev) => {
        const next = prev.map((h) =>
          h.characterId === characterId ? { ...h, [key]: value, updatedAt: new Date().toISOString() } : h
        );
        const updated = next.find((h) => h.characterId === characterId);
        if (updated) {
          saveHumanVocalIdentity(updated);
          setProfiles(getAllVoiceProfiles());
          if (key === 'baseSpeed') setSpeed(Number(value));
          if (key === 'expressiveness') setExpressiveness(Number(value));
        }
        return next;
      });
    },
    []
  );

  const handleResetHumanIdentity = useCallback((characterId: string) => {
    const next = resetHumanVocalIdentity(characterId);
    setHumanIdentities(next);
    const refreshed = getAllVoiceProfiles();
    setProfiles(refreshed);
    const idn = next.find((h) => h.characterId === characterId);
    if (idn) {
      setSpeed(idn.baseSpeed);
      setExpressiveness(idn.expressiveness);
      setStatusMessage(`Identidad vocal permanente de ${idn.displayName} restaurada a valores base.`);
    }
  }, []);

  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0c1017';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.5);
    ctx.lineTo(w, h * 0.5);
    ctx.stroke();

    const pcm = generatedAsset?.pcm;
    if (!pcm || pcm.length === 0) {
      ctx.fillStyle = 'rgba(148,163,184,0.65)';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(
        engine === 'web_speech_preview'
          ? 'Web Speech API reproduce en vivo sin exponer forma de onda PCM capturable.'
          : 'Sin forma de onda generada todavía.',
        14,
        h * 0.5 + 4
      );
      return;
    }

    const step = Math.max(1, Math.floor(pcm.length / w));
    ctx.strokeStyle = generatedAsset.engine === 'formant_es_mx_v1' ? '#94a3b8' : '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      let min = 1;
      let max = -1;
      const start = x * step;
      const end = Math.min(pcm.length, start + step);
      for (let i = start; i < end; i++) {
        const v = pcm[i]!;
        if (v < min) min = v;
        if (v > max) max = v;
      }
      const y1 = h * 0.5 - max * (h * 0.42);
      const y2 = h * 0.5 - min * (h * 0.42);
      ctx.moveTo(x, y1);
      ctx.lineTo(x, Math.max(y1 + 1, y2));
    }
    ctx.stroke();
  }, [generatedAsset, engine]);

  const synthesizeWithOverrides = useCallback(
    (
      autoPlay: boolean,
      overrides?: {
        text?: string;
        profileId?: string;
        emotion?: VoiceEmotionId;
        engine?: VoiceEngineProviderId;
        effects?: VocalEffectsConfig;
      }
    ) => {
      const targetText = (overrides?.text ?? text).trim();
      const targetEngine = overrides?.engine ?? engine;
      const targetProfileId = overrides?.profileId ?? selectedProfileId;
      const targetProfile = profiles.find((p) => p.id === targetProfileId) ?? activeProfile;
      const targetEmotion = overrides?.emotion ?? emotion;
      const targetEffects = overrides?.effects ?? effects;

      if (!targetText && targetEngine !== 'imported_audio') {
        setStatusMessage('Escribe al menos una frase para generar voz.');
        return null;
      }

      if (targetEngine === 'web_speech_preview') {
        const ok = previewWebSpeechVoice(
          {
            id: `ws-${Date.now()}`,
            characterId: targetProfile.characterId,
            profileId: targetProfile.id,
            text: targetText,
            engine: 'web_speech_preview',
            emotion: targetEmotion,
            speed,
            pitchShiftSemitones: pitchShift,
            volume,
            reactionEffect,
          },
          targetProfile
        );
        const wsAsset: GeneratedVoiceAsset = {
          requestId: `ws-${Date.now()}`,
          characterId: targetProfile.characterId,
          profileId: targetProfile.id,
          text: targetText,
          engine: 'web_speech_preview',
          sampleRate: VOICE_SAMPLE_RATE,
          durationSec: Math.max(1, targetText.length * 0.065),
          pcm: null,
          visemeCues: [],
          lipSyncMethod: 'estimated_text',
          exportableToVideo: false,
          honestNotice:
            'Vista previa en vivo vía Web Speech API del navegador. No exportable a WAV ni video.',
          createdAt: new Date().toISOString(),
        };
        setGeneratedAsset(wsAsset);
        setStatusMessage(
          ok
            ? 'Reproduciendo vista previa con voz del sistema (no exportable a WAV).'
            : 'Este navegador no soporta Web Speech API. Usa Voice Engine 2.0 o importa audio.'
        );
        return wsAsset;
      }

      if (targetEngine === 'imported_audio') {
        if (!importedPcm || importedPcm.length === 0) {
          setStatusMessage('Primero importa un archivo WAV/MP3/M4A real (por ejemplo de ElevenLabs o grabación).');
          return null;
        }
        const cues = buildAmplitudeVisemeCues(importedPcm, VOICE_SAMPLE_RATE);
        const wavBlob = encodePcmToWavBlob([importedPcm], VOICE_SAMPLE_RATE);
        const nextUrl = URL.createObjectURL(wavBlob);
        setAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return nextUrl;
        });
        const impAsset: GeneratedVoiceAsset = {
          requestId: `imp-${Date.now()}`,
          characterId: targetProfile.characterId,
          profileId: targetProfile.id,
          text: targetText || importedName || 'Grabación importada',
          engine: 'imported_audio',
          sampleRate: VOICE_SAMPLE_RATE,
          durationSec: Number((importedPcm.length / VOICE_SAMPLE_RATE).toFixed(2)),
          pcm: importedPcm,
          visemeCues: cues,
          lipSyncMethod: 'audio_amplitude_approx',
          exportableToVideo: true,
          honestNotice:
            'Audio real importado. Lip-sync estimado por envolvente de amplitud y listo para mezcla y ANIMA.',
          createdAt: new Date().toISOString(),
        };
        setGeneratedAsset(impAsset);
        setStatusMessage(`Audio importado listo (${impAsset.durationSec.toFixed(2)}s).`);
        if (autoPlay && audioElRef.current) {
          audioElRef.current.src = nextUrl;
          audioElRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
        }
        return impAsset;
      }

      const asset = synthesizeSpanishFormantVoice(
        {
          id: `vox-${Date.now()}`,
          characterId: targetProfile.characterId,
          profileId: targetProfile.id,
          text: targetText,
          engine: targetEngine,
          emotion: targetEmotion,
          speed,
          pitchShiftSemitones: pitchShift,
          volume,
          intensity,
          emotionIntensity: targetEngine === 'formant_es_mx_v2' ? actingLevel : undefined,
          expressivenessOverride: expressiveness,
          effects: targetEffects,
          reactionEffect,
        },
        targetProfile
      );
      setGeneratedAsset(asset);
      if (asset.pcm) {
        const wavBlob = encodePcmToWavBlob([asset.pcm], asset.sampleRate);
        const nextUrl = URL.createObjectURL(wavBlob);
        setAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return nextUrl;
        });
        const engineTag =
          asset.engine === 'formant_es_mx_v1'
            ? 'Voice 1.0 Legado'
            : asset.engine === 'formant_es_mx_v2'
              ? 'Voice Engine 2.0 Humana'
              : 'Voice Engine 1.1 ES-LA';
        setStatusMessage(
          `${engineTag} · ${targetProfile.name} (${asset.durationSec.toFixed(2)}s · ${asset.visemeCues.length} visemas).`
        );
        if (autoPlay && audioElRef.current) {
          audioElRef.current.src = nextUrl;
          audioElRef.current
            .play()
            .then(() => setIsPlaying(true))
            .catch(() => {});
        }
      }
      return asset;
    },
    [
      activeProfile,
      effects,
      emotion,
      engine,
      expressiveness,
      importedName,
      importedPcm,
      intensity,
      actingLevel,
      pitchShift,
      profiles,
      reactionEffect,
      selectedProfileId,
      speed,
      text,
      volume,
    ]
  );

  useEffect(() => {
    synthesizeWithOverrides(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePlayToggle = () => {
    if (engine === 'web_speech_preview') {
      synthesizeWithOverrides(true);
      return;
    }
    const el = audioElRef.current;
    if (!el || !audioUrl) {
      synthesizeWithOverrides(true);
      return;
    }
    if (isPlaying) {
      el.pause();
      el.currentTime = 0;
      setIsPlaying(false);
    } else {
      el.src = audioUrl;
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => setStatusMessage('Toca de nuevo para habilitar audio en el navegador.'));
    }
  };

  const handleImportAudioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const arrayBuf = await file.arrayBuffer();
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtxCtor();
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
      const ch0 = decoded.getChannelData(0);
      const targetLen = Math.max(1, Math.round((decoded.duration || 0.5) * VOICE_SAMPLE_RATE));
      const resampled = new Float32Array(targetLen);
      const ratio = ch0.length / targetLen;
      for (let i = 0; i < targetLen; i++) {
        resampled[i] = ch0[Math.min(ch0.length - 1, Math.floor(i * ratio))] ?? 0;
      }
      await ctx.close();
      setImportedPcm(resampled);
      setImportedName(file.name);
      setEngine('imported_audio');
      const cues = buildAmplitudeVisemeCues(resampled, VOICE_SAMPLE_RATE);
      const wavBlob = encodePcmToWavBlob([resampled], VOICE_SAMPLE_RATE);
      const nextUrl = URL.createObjectURL(wavBlob);
      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      setGeneratedAsset({
        requestId: `imp-${Date.now()}`,
        characterId: activeProfile.characterId,
        profileId: activeProfile.id,
        text: text.trim() || file.name,
        engine: 'imported_audio',
        sampleRate: VOICE_SAMPLE_RATE,
        durationSec: Number((resampled.length / VOICE_SAMPLE_RATE).toFixed(2)),
        pcm: resampled,
        visemeCues: cues,
        lipSyncMethod: 'audio_amplitude_approx',
        exportableToVideo: true,
        honestNotice: `Audio externo «${file.name}» cargado (${(resampled.length / VOICE_SAMPLE_RATE).toFixed(2)}s).`,
        createdAt: new Date().toISOString(),
      });
      setStatusMessage(`Audio «${file.name}» importado (compatible con ElevenLabs/actor real).`);
    } catch {
      setStatusMessage('No se pudo decodificar el archivo. Usa WAV, MP3 o M4A válido.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveToUniversalLibrary = useCallback(
    (thenNavigate?: 'mixer' | 'subtitles' | 'dialogue') => {
      const asset = generatedAsset?.pcm ? generatedAsset : synthesizeWithOverrides(false);
      if (!asset?.pcm) {
        setStatusMessage('Genera primero un audio WAV exportable (no Web Speech preview).');
        return;
      }
      const saved = saveAudioLibraryAsset({
        name: `${activeProfile.name.split('(')[0]!.trim()} — ${text.trim().slice(0, 34) || 'Línea vocal'}`,
        category: 'voz',
        subcategory: VOICE_CATEGORIES.find((c) => c.id === (activeProfile.category ?? 'humanas'))?.label ?? 'Humanas',
        tags: [
          activeProfile.category ?? 'humanas',
          activeProfile.characterId,
          emotion,
          engine === 'imported_audio' ? 'importado' : 'voice-engine-2',
        ],
        durationSec: asset.durationSec,
        sampleRate: asset.sampleRate,
        channels: 1,
        format: 'wav',
        provenance: 'voice_studio',
        characterId: activeProfile.characterId,
        profileId: activeProfile.id,
        text: text.trim(),
        visemeCues: asset.visemeCues,
        subtitleCues: [
          {
            id: `sub-${Date.now()}`,
            speaker: activeProfile.name.split('(')[0]!.trim(),
            text: text.replace(/\[pausa\]|\[respiro\]/gi, '').trim(),
            startSec: 0,
            endSec: Math.max(0.8, asset.durationSec),
          },
        ],
        generationConfig: {
          profileId: activeProfile.id,
          engine,
          emotion,
          speed,
          pitchShiftSemitones: pitchShift,
          volume,
          intensity,
          expressiveness,
          effects,
          reactionEffect,
        },
        honestNotice: asset.honestNotice,
        payload: {
          mono: asset.pcm,
          wavBlob: encodePcmToWavBlob([asset.pcm], asset.sampleRate),
        },
      });

      const clipRecord: SavedVoiceClipRecord = {
        id: saved.id,
        name: saved.name,
        characterId: activeProfile.characterId,
        profileId: activeProfile.id,
        text: text.trim(),
        engine,
        emotion,
        speed,
        pitchShiftSemitones: pitchShift,
        volume,
        reactionEffect,
        durationSec: asset.durationSec,
        createdAt: saved.createdAt,
      };
      setSavedClips(saveVoiceClipRecord(clipRecord));

      if (thenNavigate === 'mixer') {
        setAudioStudioHandoff({
          target: 'audio_mixer',
          assetIds: [saved.id],
          title: saved.name,
        });
        onNavigateAudioTab?.('mixer');
        setStatusMessage(`«${saved.name}» guardado en Biblioteca y enviado a Audio Mixer.`);
      } else if (thenNavigate === 'subtitles') {
        setAudioStudioHandoff({
          target: 'subtitle_studio',
          assetIds: [saved.id],
          subtitleCues: saved.subtitleCues,
          title: saved.name,
        });
        onNavigateAudioTab?.('subtitles');
        setStatusMessage(`«${saved.name}» enviado a Subtitle Studio con tiempos sincronizados.`);
      } else if (thenNavigate === 'dialogue') {
        setAudioStudioHandoff({
          target: 'dialogue_studio',
          assetIds: [saved.id],
          title: saved.name,
        });
        onNavigateAudioTab?.('dialogue');
        setStatusMessage(`«${saved.name}» guardado y enviado a Dialogue Studio.`);
      } else {
        setStatusMessage(`«${saved.name}» guardado en la Biblioteca Universal de Audio Studio 2.0.`);
      }
    },
    [
      activeProfile,
      effects,
      emotion,
      engine,
      expressiveness,
      generatedAsset,
      intensity,
      onNavigateAudioTab,
      pitchShift,
      reactionEffect,
      speed,
      synthesizeWithOverrides,
      text,
      volume,
    ]
  );

  const handleSaveCustomPreset = () => {
    const label = customPresetName.trim();
    if (!label) {
      setStatusMessage('Escribe un nombre para guardar tu preset vocal personalizado.');
      return;
    }
    const newProfile: VoiceCharacterProfile = {
      ...activeProfile,
      id: `voice-custom-${Date.now()}`,
      characterId: label.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
      name: label,
      expressiveness,
      defaultEmotion: emotion,
      defaultEffects: { ...effects },
      builtIn: false,
    };
    saveCustomVoiceProfile(newProfile);
    setProfiles(getAllVoiceProfiles());
    setSelectedProfileId(newProfile.id);
    setCustomPresetName('');
    setStatusMessage(`Preset vocal «${label}» guardado permanentemente.`);
  };

  const handleDeleteCustomPreset = (profileId: string) => {
    deleteCustomVoiceProfile(profileId);
    const next = getAllVoiceProfiles();
    setProfiles(next);
    if (selectedProfileId === profileId) {
      setSelectedProfileId(next[0]!.id);
    }
    setStatusMessage('Preset vocal personalizado eliminado.');
  };

  const handleDownloadWav = () => {
    if (!generatedAsset?.pcm) return;
    const blob = encodePcmToWavBlob([generatedAsset.pcm], generatedAsset.sampleRate);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `voz_${activeProfile.characterId}_${emotion}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 45_000);
    setStatusMessage('Archivo WAV descargado (24 kHz 16-bit).');
  };

  const updateActiveProfileField = <K extends keyof VoiceCharacterProfile>(
    key: K,
    value: VoiceCharacterProfile[K]
  ) => {
    setProfiles((prev) =>
      prev.map((p) => (p.id === activeProfile.id ? { ...p, [key]: value } : p))
    );
  };

  return (
    <div
      className={`flex flex-col bg-[#0b0f17] text-slate-100 ${
        embedded ? 'h-full min-h-0' : 'min-h-full'
      }`}
    >
      <audio
        ref={audioElRef}
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
        className="hidden"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/wav,audio/mpeg,audio/mp3,audio/mp4,audio/m4a,audio/ogg,audio/webm"
        onChange={handleImportAudioFile}
        className="hidden"
      />

      {/* Sub-header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#111723] px-4 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          {!embedded && onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-sm font-semibold tracking-tight text-white flex items-center gap-2">
              <Mic className="h-4 w-4 text-amber-400 shrink-0" />
              <span>Voice Studio — Human & Creature V1.0</span>
              <span className="text-xs font-normal text-slate-400 hidden sm:inline">
                · Human Voice Engine · Creature Engine (ENTIDAD-01) · DSP · A/B
              </span>
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setStudioTab('studio')}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition ${
              studioTab === 'studio'
                ? 'bg-amber-500 text-slate-950'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            Estudio Vocal
          </button>
          <button
            type="button"
            onClick={() => setStudioTab('fx')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition ${
              studioTab === 'fx'
                ? 'bg-amber-500 text-slate-950'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            Efectos DSP
          </button>
          <button
            type="button"
            onClick={() => setStudioTab('lab')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition ${
              studioTab === 'lab'
                ? 'bg-amber-500 text-slate-950'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Pronunciación A/B
          </button>
          <button
            type="button"
            onClick={() => setStudioTab('abc')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition ${
              studioTab === 'abc'
                ? 'bg-emerald-400 text-slate-950'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Laboratorio A/B/C · Voz 2.0
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5 text-sky-400" />
            Importar WAV/MP3
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-6xl space-y-4">
          {/* Status bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#111723] px-3.5 py-2 text-xs text-slate-300">
            <span className="min-w-0">{statusMessage}</span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
              {generatedAsset
                ? `${generatedAsset.durationSec.toFixed(2)}s · ${generatedAsset.sampleRate / 1000} kHz · ${generatedAsset.visemeCues.length} visemas`
                : '24 kHz mono'}
            </span>
          </div>

          {studioTab === 'abc' ? (
            <VoiceLabABCPanel onStatus={setStatusMessage} />
          ) : studioTab === 'lab' ? (
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">Laboratorio de Pronunciación y A/B</h3>
                  <span className="text-[11px] text-slate-400">Human v1.2 vs v1.0 · ENTIDAD-01</span>
                </div>
                <div className="rounded-lg border border-amber-400/25 bg-amber-500/5 p-3 space-y-2">
                  <div className="text-xs font-semibold text-amber-200">
                    Comparación directa: Human Voice Engine vs ENTIDAD-01 preservada
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProfileId('voice-elena');
                        setEmotion('miedo');
                        setText('[respiro] ¿Quién está ahí? No te acerques.');
                        setEngine('formant_es_mx');
                        synthesizeWithOverrides(true, {
                          text: '[respiro] ¿Quién está ahí? No te acerques.',
                          profileId: 'voice-elena',
                          emotion: 'miedo',
                          engine: 'formant_es_mx',
                          effects: DEFAULT_VOCAL_EFFECTS,
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-400"
                    >
                      <Play className="h-3 w-3" />
                      Elena v1.2 (Mejorada)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProfileId('voice-elena');
                        setEmotion('miedo');
                        setText('¿Quién está ahí? No te acerques.');
                        setEngine('formant_es_mx_v1');
                        synthesizeWithOverrides(true, {
                          text: '¿Quién está ahí? No te acerques.',
                          profileId: 'voice-elena',
                          emotion: 'miedo',
                          engine: 'formant_es_mx_v1',
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10"
                    >
                      <Play className="h-3 w-3" />
                      Elena v1.0 (Legado)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const ent = profiles.find((p) => p.id === 'voice-entidad-01');
                        setSelectedProfileId('voice-entidad-01');
                        setEmotion('imitacion_humana');
                        setText('Elena. [pausa] Estoy aprendiendo a ser humano.');
                        setEngine('formant_es_mx');
                        synthesizeWithOverrides(true, {
                          text: 'Elena. [pausa] Estoy aprendiendo a ser humano.',
                          profileId: 'voice-entidad-01',
                          emotion: 'imitacion_humana',
                          engine: 'formant_es_mx',
                          effects: { ...DEFAULT_VOCAL_EFFECTS, ...(ent?.defaultEffects ?? {}) },
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-rose-400/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/25"
                    >
                      <Play className="h-3 w-3" />
                      ENTIDAD-01 (Original preservada)
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PRONUNCIATION_LAB_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setLabCategory(cat.id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                        labCategory === cat.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
                <div className="space-y-2">
                  {filteredLabItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-white/10 bg-[#0b0f17] p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{item.label}</span>
                        <span className="text-[11px] text-slate-400">{item.emotion}</span>
                      </div>
                      <p className="text-xs text-amber-200/90">«{item.text}»</p>
                      <p className="text-[11px] text-slate-400">{item.notes}</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProfileId(item.profileId);
                            setEmotion(item.emotion);
                            setText(item.text);
                            setEngine('formant_es_mx');
                            synthesizeWithOverrides(true, {
                              text: item.text,
                              profileId: item.profileId,
                              emotion: item.emotion,
                              engine: 'formant_es_mx',
                              effects: DEFAULT_VOCAL_EFFECTS,
                            });
                          }}
                          className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-400"
                        >
                          <Play className="h-3 w-3" />
                          Probar v2.0
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProfileId(item.profileId);
                            setEmotion(item.emotion);
                            setText(item.text);
                            setEngine('formant_es_mx_v1');
                            synthesizeWithOverrides(true, {
                              text: item.text,
                              profileId: item.profileId,
                              emotion: item.emotion,
                              engine: 'formant_es_mx_v1',
                            });
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10"
                        >
                          <Play className="h-3 w-3" />
                          Legado v1.0
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3">
                <h3 className="text-sm font-semibold text-white">Inspección Fonémica IPA y Forma de Onda</h3>
                <div className="rounded-lg border border-white/10 bg-[#0b0f17] p-3">
                  <div className="text-[11px] text-slate-400 mb-1">Transcripción fonémica ES-LA</div>
                  <div className="font-mono text-sm text-amber-300 break-words">{liveIpa || '—'}</div>
                </div>
                <canvas
                  ref={waveCanvasRef}
                  width={760}
                  height={130}
                  className="w-full h-[130px] rounded-lg border border-white/10"
                />
                <p className="text-xs text-slate-400 leading-relaxed">
                  Nota técnica honesta: Voice Engine 2.0 sintetiza voces localmente mediante formantes acústicos Klatt en cascada + cadena DSP para operar sin claves ni APIs externas. Para voces con realismo neuronal humano (p. ej. ElevenLabs o locución real), importa WAV/MP3 desde el botón superior o en Audio Mixer 2.0.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-12">
              {/* Left Column: Dual Voice Engine Switcher + Profiles + Permanent Human Identities */}
              <div className="lg:col-span-4 space-y-3">
                <div className="rounded-xl border border-white/10 bg-[#111723] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Sistema Vocal Dual
                    </h3>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {filteredProfiles.length} perfiles
                    </span>
                  </div>

                  {/* Dual Engine Switcher */}
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0b0f17] p-1 border border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        setEngineMode('human');
                        if (!['voice-elena', 'voice-daniel', 'voice-pedro', 'voice-mateo', 'voice-bruno'].includes(selectedProfileId)) {
                          selectProfile('voice-elena');
                        }
                      }}
                      className={`rounded-md px-2 py-1.5 text-[11px] font-semibold transition ${
                        engineMode === 'human'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      Human Voice
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEngineMode('creature');
                        if (!CREATURE_VOICE_PRESET_IDS.includes(selectedProfileId)) {
                          selectProfile('voice-entidad-01');
                        }
                      }}
                      className={`rounded-md px-2 py-1.5 text-[11px] font-semibold transition ${
                        engineMode === 'creature'
                          ? 'bg-rose-500 text-white'
                          : 'text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      Creature (8)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEngineMode('all')}
                      className={`rounded-md px-2 py-1.5 text-[11px] font-semibold transition ${
                        engineMode === 'all'
                          ? 'bg-sky-500 text-slate-950'
                          : 'text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      Todas (8 cat.)
                    </button>
                  </div>

                  {engineMode === 'all' && (
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveCategory('todas')}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                          activeCategory === 'todas'
                            ? 'bg-amber-500 text-slate-950'
                            : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        Todas
                      </button>
                      {VOICE_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setActiveCategory(cat.id)}
                          className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                            activeCategory === cat.id
                              ? 'bg-amber-500 text-slate-950'
                              : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {engineMode === 'creature' && (
                    <div className="rounded-lg border border-rose-500/25 bg-rose-950/20 px-2.5 py-2 text-[11px] text-rose-200/90 leading-snug">
                      Creature Voice Engine preserva el timbre inquietante original de <strong>ENTIDAD-01</strong> junto a 7 entidades y criaturas adicionales. Todas aceptan texto libre en español.
                    </div>
                  )}

                  <div className="max-h-[300px] overflow-y-auto space-y-1.5 pr-1">
                    {filteredProfiles.map((prof) => {
                      const isSel = prof.id === activeProfile.id;
                      const catLabel =
                        prof.creaturePresetCode ??
                        VOICE_CATEGORIES.find((c) => c.id === (prof.category ?? 'humanas'))?.label ??
                        'Humanas';
                      return (
                        <div
                          key={prof.id}
                          className={`rounded-lg border p-2.5 transition ${
                            isSel
                              ? prof.voiceSystem === 'creature'
                                ? 'border-rose-400/70 bg-rose-500/10'
                                : 'border-amber-400/70 bg-amber-500/10'
                              : 'border-white/10 bg-[#0b0f17] hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => selectProfile(prof.id)}
                              className="text-left flex-1 min-w-0"
                            >
                              <div className="text-xs font-semibold text-white truncate">
                                {prof.name}
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                                <span className={prof.preserveOriginalEerieCore ? 'text-rose-300 font-medium' : ''}>
                                  {catLabel}
                                </span>
                                <span>· {prof.basePitchHz} Hz</span>
                                {prof.preserveOriginalEerieCore && (
                                  <span className="text-[10px] text-rose-300">· Núcleo original</span>
                                )}
                              </div>
                            </button>
                            {!prof.builtIn && (
                              <button
                                type="button"
                                aria-label={`Eliminar preset ${prof.name}`}
                                onClick={() => handleDeleteCustomPreset(prof.id)}
                                className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Permanent Human Vocal Identity Card (Elena, Daniel, Pedro, Mateo) */}
                {activeHumanIdentity && (
                  <div className="rounded-xl border border-amber-400/25 bg-[#111723] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-semibold text-amber-200">
                          Identidad Vocal Permanente: {activeHumanIdentity.displayName}
                        </h4>
                        <p className="text-[11px] text-slate-400">
                          Se mantiene consistente entre producciones y Dialogue Studio.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleResetHumanIdentity(activeHumanIdentity.characterId)}
                        className="rounded border border-white/10 bg-white/5 px-2 py-1 text-[10px] text-slate-300 hover:bg-white/10 whitespace-nowrap"
                      >
                        Restaurar
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <label className="block">
                        <div className="flex justify-between text-slate-400">
                          <span>Tono</span>
                          <span className="font-mono text-amber-300">{activeHumanIdentity.basePitchHz} Hz</span>
                        </div>
                        <input
                          type="range"
                          min={85}
                          max={260}
                          step={2}
                          value={activeHumanIdentity.basePitchHz}
                          onChange={(e) =>
                            updateHumanIdentityField(
                              activeHumanIdentity.characterId,
                              'basePitchHz',
                              Number(e.target.value)
                            )
                          }
                          className="w-full accent-amber-400"
                        />
                      </label>
                      <label className="block">
                        <div className="flex justify-between text-slate-400">
                          <span>Velocidad</span>
                          <span className="font-mono text-amber-300">{activeHumanIdentity.baseSpeed.toFixed(2)}x</span>
                        </div>
                        <input
                          type="range"
                          min={0.78}
                          max={1.22}
                          step={0.02}
                          value={activeHumanIdentity.baseSpeed}
                          onChange={(e) =>
                            updateHumanIdentityField(
                              activeHumanIdentity.characterId,
                              'baseSpeed',
                              Number(e.target.value)
                            )
                          }
                          className="w-full accent-amber-400"
                        />
                      </label>
                      <label className="block">
                        <div className="flex justify-between text-slate-400">
                          <span>Timbre</span>
                          <span className="font-mono text-amber-300">{activeHumanIdentity.tractScale.toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={0.84}
                          max={1.28}
                          step={0.02}
                          value={activeHumanIdentity.tractScale}
                          onChange={(e) =>
                            updateHumanIdentityField(
                              activeHumanIdentity.characterId,
                              'tractScale',
                              Number(e.target.value)
                            )
                          }
                          className="w-full accent-amber-400"
                        />
                      </label>
                      <label className="block">
                        <div className="flex justify-between text-slate-400">
                          <span>Profundidad</span>
                          <span className="font-mono text-amber-300">{Math.round(activeHumanIdentity.depth * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={0.85}
                          step={0.05}
                          value={activeHumanIdentity.depth}
                          onChange={(e) =>
                            updateHumanIdentityField(
                              activeHumanIdentity.characterId,
                              'depth',
                              Number(e.target.value)
                            )
                          }
                          className="w-full accent-amber-400"
                        />
                      </label>
                      <label className="block">
                        <div className="flex justify-between text-slate-400">
                          <span>Energía</span>
                          <span className="font-mono text-amber-300">{Math.round(activeHumanIdentity.energy * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.75}
                          max={1.25}
                          step={0.05}
                          value={activeHumanIdentity.energy}
                          onChange={(e) =>
                            updateHumanIdentityField(
                              activeHumanIdentity.characterId,
                              'energy',
                              Number(e.target.value)
                            )
                          }
                          className="w-full accent-amber-400"
                        />
                      </label>
                      <label className="block">
                        <div className="flex justify-between text-slate-400">
                          <span>Expresividad</span>
                          <span className="font-mono text-amber-300">{activeHumanIdentity.expressiveness.toFixed(1)} st</span>
                        </div>
                        <input
                          type="range"
                          min={1.5}
                          max={7.5}
                          step={0.2}
                          value={activeHumanIdentity.expressiveness}
                          onChange={(e) =>
                            updateHumanIdentityField(
                              activeHumanIdentity.characterId,
                              'expressiveness',
                              Number(e.target.value)
                            )
                          }
                          className="w-full accent-amber-400"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Save Custom Preset */}
                <div className="rounded-xl border border-white/10 bg-[#111723] p-3.5 space-y-2">
                  <label className="text-xs font-semibold text-slate-200 block">
                    Guardar perfil actual como preset
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={customPresetName}
                      onChange={(e) => setCustomPresetName(e.target.value)}
                      placeholder="Ej. ENTIDAD-03 Pasillo"
                      className="flex-1 min-w-0 rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={handleSaveCustomPreset}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25 whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Preset
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: Editor + Controls or FX Rack */}
              <div className="lg:col-span-8 space-y-4">
                {studioTab === 'fx' ? (
                  <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-white">
                          Rack DSP — Creature & Human Vocal Processing
                        </h3>
                        <p className="text-xs text-slate-400">
                          Profundidad, resonancia, distorsión, reverberación, ecos, susurros, variaciones de tono, superposición de voces, interferencias y respiraciones.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEffects({ ...DEFAULT_VOCAL_EFFECTS })}
                        className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/10"
                      >
                        Limpiar FX
                      </button>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {(
                        [
                          ['depth', 'Profundidad (sub-armónico)', 0, 1, 0.02],
                          ['resonance', 'Resonancia de cavidad', 0, 1, 0.02],
                          ['distortion', 'Distorsión / Saturación', 0, 1, 0.02],
                          ['reverbWet', 'Reverberación espacial', 0, 0.85, 0.02],
                          ['echoWet', 'Ecos / Delay', 0, 0.75, 0.02],
                          ['echoDelayMs', 'Tiempo de eco (ms)', 80, 450, 10],
                          ['whisperMix', 'Susurros (aire turbulento)', 0, 1, 0.02],
                          ['pitchModDepth', 'Variaciones de tono', 0, 1, 0.02],
                          ['voiceLayers', 'Superposición de voces', 0, 1, 0.02],
                          ['interference', 'Interferencias / Estática', 0, 1, 0.02],
                          ['breathLayers', 'Respiraciones / Aliento', 0, 1, 0.02],
                          ['progressiveDistortion', 'Distorsión progresiva', 0, 1, 0.02],
                          ['roboticMod', 'Modulación robótica', 0, 1, 0.02],
                          ['darkChorus', 'Coro oscuro / Entidad', 0, 1, 0.02],
                        ] as const
                      ).map(([key, label, min, max, step]) => {
                        const val = Number(effects[key] ?? 0);
                        return (
                          <label key={key} className="block space-y-1 rounded-lg border border-white/10 bg-[#0b0f17] p-2.5">
                            <div className="flex justify-between text-xs">
                              <span className="text-slate-300 truncate pr-1">{label}</span>
                              <span className="font-mono text-amber-300 tabular-nums shrink-0">
                                {key === 'echoDelayMs'
                                  ? `${val} ms`
                                  : `${Math.round(val * 100)}%`}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={min}
                              max={max}
                              step={step}
                              value={val}
                              onChange={(e) =>
                                setEffects((prev) => ({
                                  ...prev,
                                  [key]: Number(e.target.value),
                                }))
                              }
                              className="w-full accent-amber-400"
                            />
                          </label>
                        );
                      })}

                      <label className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0b0f17] p-3 text-xs text-slate-200 cursor-pointer">
                        <span>Filtro de Radio / Altavoz</span>
                        <input
                          type="checkbox"
                          checked={effects.radioFilter}
                          onChange={(e) =>
                            setEffects((prev) => ({ ...prev, radioFilter: e.target.checked }))
                          }
                          className="h-4 w-4 accent-amber-400"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => synthesizeWithOverrides(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                      >
                        <Wand2 className="h-3.5 w-3.5" />
                        Aplicar FX y Escuchar
                      </button>
                      {(['voice-entidad-01', 'voice-entidad-02', 'voice-imitador', 'voice-parasito', 'voice-transmision-09'] as const).map(
                        (presetId) => {
                          const p = profiles.find((x) => x.id === presetId);
                          if (!p) return null;
                          return (
                            <button
                              key={presetId}
                              type="button"
                              onClick={() => {
                                const fx = { ...DEFAULT_VOCAL_EFFECTS, ...(p.defaultEffects ?? {}) };
                                setEffects(fx);
                                setSelectedProfileId(p.id);
                                setEmotion(p.defaultEmotion);
                                synthesizeWithOverrides(true, {
                                  profileId: p.id,
                                  emotion: p.defaultEmotion,
                                  effects: fx,
                                });
                              }}
                              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-xs text-slate-200 hover:bg-white/10"
                            >
                              {p.creaturePresetCode ?? p.name}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3.5">
                    {/* Quick presets */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-medium text-slate-400 mr-1">
                        Ejemplos rápidos:
                      </span>
                      {SAMPLE_LINES.map((sample) => (
                        <button
                          key={sample.label}
                          type="button"
                          onClick={() => {
                            const prof = profiles.find((p) => p.id === sample.profileId);
                            setSelectedProfileId(sample.profileId);
                            setEmotion(sample.emotion);
                            setText(sample.text);
                            const nextFx = {
                              ...DEFAULT_VOCAL_EFFECTS,
                              ...(prof?.defaultEffects ?? {}),
                            };
                            setEffects(nextFx);
                            synthesizeWithOverrides(true, {
                              text: sample.text,
                              profileId: sample.profileId,
                              emotion: sample.emotion,
                              effects: nextFx,
                            });
                          }}
                          className="rounded-md border border-white/10 bg-[#0b0f17] px-2 py-1 text-[11px] text-slate-300 hover:border-amber-400/50 hover:text-white"
                        >
                          {sample.label}
                        </button>
                      ))}
                    </div>

                    {/* Text input + pause/breath helpers */}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label htmlFor="voice-text-input" className="text-xs font-semibold text-slate-200">
                          Guion / Texto a sintetizar ({activeProfile.name})
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setText((prev) => `${prev.trim()} [pausa] `)}
                            className="rounded border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-white/10"
                          >
                            + [pausa]
                          </button>
                          <button
                            type="button"
                            onClick={() => setText((prev) => `[respiro] ${prev.trim()}`)}
                            className="rounded border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-white/10"
                          >
                            + [respiro]
                          </button>
                        </div>
                      </div>
                      <textarea
                        id="voice-text-input"
                        rows={2}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        className="w-full rounded-lg border border-white/10 bg-[#0b0f17] p-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/60 focus:outline-none"
                        placeholder="Escribe el diálogo en español..."
                      />
                    </div>

                    {/* Core Voice Parameters */}
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <label className="block space-y-1">
                        <span className="text-[11px] text-slate-400">Motor vocal</span>
                        <select
                          value={engine}
                          onChange={(e) => setEngine(e.target.value as VoiceEngineProviderId)}
                          className="w-full rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 py-1.5 text-xs text-white"
                        >
                          {(Object.keys(VOICE_ENGINE_CAPABILITIES) as VoiceEngineProviderId[]).map(
                            (engId) => (
                              <option key={engId} value={engId}>
                                {VOICE_ENGINE_CAPABILITIES[engId].shortLabel}
                              </option>
                            )
                          )}
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[11px] text-slate-400">Emoción / Intención</span>
                        <select
                          value={emotion}
                          onChange={(e) => setEmotion(e.target.value as VoiceEmotionId)}
                          className="w-full rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 py-1.5 text-xs text-white"
                        >
                          <optgroup label="Actuación Voz 2.0 (15)">
                            {ACTING_VOICE_EMOTIONS_V2.map((em) => (
                              <option key={`act-${em.id}`} value={em.id}>
                                {em.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Emociones Humanas (9)">
                            {HUMAN_VOICE_EMOTIONS.map((em) => (
                              <option key={em.id} value={em.id}>
                                {em.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Intenciones de Criatura (7)">
                            {CREATURE_VOICE_EMOTIONS.map((em) => (
                              <option key={em.id} value={em.id}>
                                {em.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Cinematográficas (legado)">
                            {legacyEmotions.map((em) => (
                              <option key={em.id} value={em.id}>
                                {em.label}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </label>

                      {engine === 'formant_es_mx_v2' ? (
                        <label className="block space-y-1">
                          <span className="text-[11px] text-slate-400">Nivel de actuación (Voz 2.0)</span>
                          <select
                            value={actingLevel}
                            onChange={(e) => setActingLevel(e.target.value as ActingIntensityLevel)}
                            className="w-full rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 py-1.5 text-xs text-white"
                          >
                            {ACTING_INTENSITY_LEVELS.map((lv) => (
                              <option key={lv.id} value={lv.id}>
                                {lv.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : null}

                      <label className="block space-y-1">
                        <span className="text-[11px] text-slate-400">Respiración / Reacción</span>
                        <select
                          value={reactionEffect}
                          onChange={(e) =>
                            setReactionEffect(
                              e.target.value as 'none' | 'suspiro' | 'quejido' | 'risa_corta' | 'jadeo'
                            )
                          }
                          className="w-full rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 py-1.5 text-xs text-white"
                        >
                          <option value="none">Sin reacción extra</option>
                          <option value="suspiro">Suspiro inicial</option>
                          <option value="jadeo">Jadeo / agitación</option>
                          <option value="quejido">Esfuerzo / quejido</option>
                          <option value="risa_corta">Risa breve al cierre</option>
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-400">Velocidad</span>
                          <span className="font-mono text-amber-300 tabular-nums">
                            {speed.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.65}
                          max={1.4}
                          step={0.02}
                          value={speed}
                          onChange={(e) => setSpeed(Number(e.target.value))}
                          className="w-full accent-amber-400"
                        />
                      </label>

                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-400">Tono (semitonos)</span>
                          <span className="font-mono text-amber-300 tabular-nums">
                            {pitchShift > 0 ? `+${pitchShift}` : pitchShift} st
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-10}
                          max={10}
                          step={0.5}
                          value={pitchShift}
                          onChange={(e) => setPitchShift(Number(e.target.value))}
                          className="w-full accent-amber-400"
                        />
                      </label>

                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-400">Expresividad</span>
                          <span className="font-mono text-amber-300 tabular-nums">
                            {expressiveness.toFixed(1)} st
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={9}
                          step={0.2}
                          value={expressiveness}
                          onChange={(e) => setExpressiveness(Number(e.target.value))}
                          className="w-full accent-amber-400"
                        />
                      </label>

                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-400">Intensidad</span>
                          <span className="font-mono text-amber-300 tabular-nums">
                            {Math.round(intensity * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={1.4}
                          step={0.05}
                          value={intensity}
                          onChange={(e) => setIntensity(Number(e.target.value))}
                          className="w-full accent-amber-400"
                        />
                      </label>

                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-400">Tono base perfil (Hz)</span>
                          <span className="font-mono text-slate-300 tabular-nums">
                            {activeProfile.basePitchHz} Hz
                          </span>
                        </div>
                        <input
                          type="range"
                          min={60}
                          max={320}
                          step={2}
                          value={activeProfile.basePitchHz}
                          onChange={(e) =>
                            updateActiveProfileField('basePitchHz', Number(e.target.value))
                          }
                          className="w-full accent-sky-400"
                        />
                      </label>

                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-400">Volumen salida</span>
                          <span className="font-mono text-slate-300 tabular-nums">
                            {Math.round(volume * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.3}
                          max={1.4}
                          step={0.05}
                          value={volume}
                          onChange={(e) => setVolume(Number(e.target.value))}
                          className="w-full accent-sky-400"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Waveform + Primary Actions */}
                <div className="rounded-xl border border-white/10 bg-[#111723] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-slate-300 font-medium flex items-center gap-2">
                      <Volume2 className="h-4 w-4 text-amber-400" />
                      <span>Forma de onda y acciones de producción</span>
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono truncate max-w-[320px]">
                      IPA: {liveIpa || '—'}
                    </div>
                  </div>

                  <canvas
                    ref={waveCanvasRef}
                    width={760}
                    height={68}
                    className="w-full h-[68px] rounded-lg border border-white/10"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => synthesizeWithOverrides(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Generar y Reproducir
                    </button>
                    <button
                      type="button"
                      onClick={handlePlayToggle}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap shrink-0"
                    >
                      {isPlaying ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      {isPlaying ? 'Detener' : 'Escuchar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveToUniversalLibrary()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap shrink-0"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Guardar en Biblioteca
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadWav}
                      disabled={!generatedAsset?.pcm || !caps.supportsWavExport}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Exportar WAV
                    </button>

                    {onNavigateAudioTab && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSaveToUniversalLibrary('mixer')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/10 px-3 py-2 text-xs font-medium text-sky-200 hover:bg-sky-500/20 whitespace-nowrap shrink-0"
                        >
                          <FolderPlus className="h-3.5 w-3.5" />
                          Enviar a Mixer
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveToUniversalLibrary('subtitles')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/35 bg-violet-500/10 px-3 py-2 text-xs font-medium text-violet-200 hover:bg-violet-500/20 whitespace-nowrap shrink-0"
                        >
                          <Subtitles className="h-3.5 w-3.5" />
                          Enviar a Subtítulos
                        </button>
                      </>
                    )}

                    {onSendToCinemaTimeline && (
                      <button
                        type="button"
                        onClick={() =>
                          onSendToCinemaTimeline({
                            characterId: activeProfile.characterId,
                            profileId: activeProfile.id,
                            text: text.trim(),
                            emotion,
                            engine,
                            speed,
                            pitchShiftSemitones: pitchShift,
                            volume,
                            reactionEffect,
                            importedPcm,
                            importedSampleRate: VOICE_SAMPLE_RATE,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/25 whitespace-nowrap shrink-0"
                      >
                        <Film className="h-3.5 w-3.5" />
                        Usar en Cine
                      </button>
                    )}
                  </div>

                  {generatedAsset?.honestNotice && (
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {generatedAsset.honestNotice}
                    </p>
                  )}
                </div>

                {/* Recent Saved Clips */}
                {savedClips.length > 0 && (
                  <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                        Clips Vocales Recientes ({savedClips.length})
                      </h3>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {savedClips.slice(0, 6).map((clip) => (
                        <div
                          key={clip.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0b0f17] px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProfileId(clip.profileId);
                              setEmotion(clip.emotion);
                              setText(clip.text);
                              setSpeed(clip.speed);
                              setPitchShift(clip.pitchShiftSemitones);
                              synthesizeWithOverrides(true, {
                                text: clip.text,
                                profileId: clip.profileId,
                                emotion: clip.emotion,
                                engine: clip.engine,
                              });
                            }}
                            className="text-left min-w-0 flex-1"
                          >
                            <div className="text-xs font-medium text-white truncate">{clip.name}</div>
                            <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                              {clip.durationSec.toFixed(2)}s · {clip.emotion}
                            </div>
                          </button>
                          <button
                            type="button"
                            aria-label={`Eliminar clip ${clip.name}`}
                            onClick={() => setSavedClips(deleteSavedVoiceClip(clip.id))}
                            className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VoiceStudioWorkspace;
