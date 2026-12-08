/**
 * DIALOGUE STUDIO 2.0 — Estudio independiente de actuación hablada, conversaciones multipersonaje
 * y sincronización facial + corporal (mandíbula, labios, cejas, mirada, parpadeo, respiración y gestos).
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  FolderPlus,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  Save,
  Square,
  Subtitles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  DIALOGUE_BODY_ANIMATIONS,
  DIALOGUE_CHARACTER_ROSTER,
  DIALOGUE_FACIAL_EXPRESSIONS,
  createAlgoAprendiendoDialogueScript,
  createObservatoryDemoDialogueScript,
  evaluateDialoguePerformanceAtTime,
  exportDialogueTurnWavBlob,
  saveCharacterVoiceBinding,
  synthesizeDialogueScript,
  type DialogueBodyAnimationId,
  type DialogueFacialExpressionId,
  type DialogueSceneScript,
  type DialogueTurn,
  type RenderedDialogueConversation,
} from './dialogueEngine';
import {
  CREATURE_VOICE_EMOTIONS,
  HUMAN_VOICE_EMOTIONS,
  VOICE_EMOTIONS,
  VOICE_SAMPLE_RATE,
  encodePcmToWavBlob,
  getAllVoiceProfiles,
  getVoiceProfileById,
  synthesizeSpanishVoiceCached,
  type VoiceEmotionId,
  type VoiceEngineProviderId,
} from './voiceEngine';
import {
  downloadAudioBlob,
  downloadJsonFile,
  saveAudioLibraryAsset,
  setAudioStudioHandoff,
} from './audioLibrary';

export interface DialogueStudioWorkspaceProps {
  onBack?: () => void;
  embedded?: boolean;
  onNavigateAudioTab?: (tab: 'mixer' | 'subtitles' | 'library') => void;
}

export const DialogueStudioWorkspace: React.FC<DialogueStudioWorkspaceProps> = ({
  onBack,
  embedded = false,
  onNavigateAudioTab,
}) => {
  const [script, setScript] = useState<DialogueSceneScript>(() =>
    createAlgoAprendiendoDialogueScript()
  );
  const [selectedTurnId, setSelectedTurnId] = useState<string>(
    () => createAlgoAprendiendoDialogueScript().turns[0]?.id ?? ''
  );
  const [rendered, setRendered] = useState<RenderedDialogueConversation | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Dialogue Studio listo: edita conversaciones Humano + Criatura, tiempo de inicio, emoción, paneo y exporta WAV individual o escena completa.'
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const turnAudioRef = useRef<HTMLAudioElement | null>(null);
  const voiceProfiles = useMemo(() => getAllVoiceProfiles(), []);
  const legacyEmotions = useMemo(
    () => VOICE_EMOTIONS.filter((e) => e.domain === 'legacy'),
    []
  );

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const synthesizeAll = useCallback(
    (autoPlay = false, targetScript?: DialogueSceneScript) => {
      const target = targetScript ?? script;
      const out = synthesizeDialogueScript(target);
      setRendered(out);
      const url = URL.createObjectURL(out.wavBlob);
      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setStatusMessage(
        `Conversación «${target.title}» sintetizada (${out.turns.length} líneas · ${out.durationSec.toFixed(1)}s · caché activa).`
      );
      if (autoPlay && audioRef.current) {
        audioRef.current.src = url;
        audioRef.current.currentTime = 0;
        setPlayheadSec(0);
        audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      }
      return out;
    },
    [script]
  );

  useEffect(() => {
    synthesizeAll(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll audio playback time for smooth facial + body acting monitor
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    const tick = () => {
      if (audioRef.current) {
        setPlayheadSec(audioRef.current.currentTime);
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [isPlaying]);

  const performanceFrames = useMemo(() => {
    if (!rendered) return [];
    return evaluateDialoguePerformanceAtTime(rendered, playheadSec);
  }, [rendered, playheadSec]);

  const selectedTurn = useMemo(
    () => script.turns.find((t) => t.id === selectedTurnId) ?? script.turns[0] ?? null,
    [script.turns, selectedTurnId]
  );

  const handleBindPermanentVoice = (characterId: string, profileId: string) => {
    const nextMap = saveCharacterVoiceBinding(characterId, profileId);
    setScript((prev) => ({
      ...prev,
      characterVoiceMap: nextMap,
      turns: prev.turns.map((t) =>
        t.characterId === characterId ? { ...t, profileId } : t
      ),
    }));
    const charName =
      DIALOGUE_CHARACTER_ROSTER.find((c) => c.characterId === characterId)?.name ?? characterId;
    setStatusMessage(`Identidad vocal permanente actualizada para ${charName}.`);
  };

  const updateTurn = (turnId: string, patch: Partial<DialogueTurn>) => {
    setScript((prev) => ({
      ...prev,
      turns: prev.turns.map((t) => (t.id === turnId ? { ...t, ...patch } : t)),
    }));
  };

  const handleAddTurn = () => {
    const nextChar = DIALOGUE_CHARACTER_ROSTER[script.turns.length % 3]!;
    const newTurn: DialogueTurn = {
      id: `t-${Date.now()}`,
      characterId: nextChar.characterId,
      characterName: nextChar.name,
      profileId: script.characterVoiceMap[nextChar.characterId] ?? nextChar.defaultProfileId,
      text: 'Nueva línea de diálogo sincronizada.',
      emotion: 'calma',
      intensity: 1.0,
      speed: 0.98,
      pitchShiftSemitones: 0,
      pauseAfterSec: 0.45,
      facialExpression: 'neutral',
      bodyAnimation: 'conversar_pie',
    };
    setScript((prev) => ({ ...prev, turns: [...prev.turns, newTurn] }));
    setSelectedTurnId(newTurn.id);
  };

  const handlePlayToggle = () => {
    const el = audioRef.current;
    if (!el || !audioUrl) {
      synthesizeAll(true);
      return;
    }
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      el.src = audioUrl;
      el.currentTime = playheadSec < (rendered?.durationSec ?? 0) - 0.1 ? playheadSec : 0;
      el.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleLoadScriptPreset = (preset: 'algo_aprendiendo' | 'frecuencia_404') => {
    const nextScript =
      preset === 'algo_aprendiendo'
        ? createAlgoAprendiendoDialogueScript()
        : createObservatoryDemoDialogueScript();
    setScript(nextScript);
    setSelectedTurnId(nextScript.turns[0]?.id ?? '');
    setPlayheadSec(0);
    synthesizeAll(false, nextScript);
  };

  const renderSingleTurnAudio = (turn: DialogueTurn) => {
    const profile = getVoiceProfileById(turn.profileId);
    const asset = synthesizeSpanishVoiceCached(
      {
        id: `dlg-single-${script.id}-${turn.id}`,
        characterId: turn.characterId,
        profileId: profile.id,
        text: turn.text,
        engine: turn.voiceEngine ?? script.voiceEngine ?? 'formant_es_mx',
        emotion: turn.emotion,
        speed: turn.speed,
        pitchShiftSemitones: turn.pitchShiftSemitones,
        volume: 1.0,
        intensity: turn.intensity,
        emotionIntensity: turn.emotionIntensity,
      },
      profile
    );
    const wavBlob = asset.pcm ? encodePcmToWavBlob([asset.pcm], VOICE_SAMPLE_RATE) : null;
    return { wavBlob, asset };
  };

  const handlePreviewSingleTurn = (turn: DialogueTurn) => {
    const { wavBlob, asset } = renderSingleTurnAudio(turn);
    if (!wavBlob) {
      setStatusMessage('No se pudo generar el audio para esta línea.');
      return;
    }
    const url = URL.createObjectURL(wavBlob);
    if (turnAudioRef.current) {
      turnAudioRef.current.src = url;
      turnAudioRef.current.play().catch(() => {});
      turnAudioRef.current.onended = () => URL.revokeObjectURL(url);
    }
    setStatusMessage(
      `Línea individual «${turn.characterName}» reproducida (${asset.durationSec.toFixed(2)}s · ${turn.emotion}).`
    );
  };

  const handleExportSingleTurnWav = (turn: DialogueTurn, index: number) => {
    const { wavBlob } = renderSingleTurnAudio(turn);
    if (!wavBlob) return;
    downloadAudioBlob(wavBlob, `linea_${String(index + 1).padStart(2, '0')}_${turn.characterId}.wav`);
    setStatusMessage(`WAV individual exportado para ${turn.characterName} (línea #${index + 1}).`);
  };

  const handleSaveAndRoute = (target?: 'mixer' | 'subtitles') => {
    const out = rendered ?? synthesizeAll(false);
    const saved = saveAudioLibraryAsset({
      name: script.title,
      category: 'dialogo',
      subcategory: `${out.turns.length} intervenciones`,
      tags: ['dialogo', 'lip-sync', ...Array.from(new Set(out.turns.map((t) => t.turn.characterId)))],
      durationSec: out.durationSec,
      sampleRate: out.sampleRate,
      channels: 2,
      format: 'wav',
      provenance: 'dialogue_studio',
      subtitleCues: out.subtitleCues,
      generationConfig: {
        scriptId: script.id,
        turnCount: out.turns.length,
        characterVoiceMap: script.characterVoiceMap,
      },
      payload: {
        left: out.left,
        right: out.right,
        wavBlob: out.wavBlob,
      },
    });

    if (target === 'mixer') {
      setAudioStudioHandoff({
        target: 'audio_mixer',
        assetIds: [saved.id],
        title: saved.name,
      });
      onNavigateAudioTab?.('mixer');
      setStatusMessage(`Conversación «${saved.name}» enviada a Audio Mixer 2.0.`);
    } else if (target === 'subtitles') {
      setAudioStudioHandoff({
        target: 'subtitle_studio',
        assetIds: [saved.id],
        subtitleCues: out.subtitleCues,
        title: saved.name,
      });
      onNavigateAudioTab?.('subtitles');
      setStatusMessage(`Conversación «${saved.name}» enviada a Subtitle Studio con ${out.subtitleCues.length} subtítulos sincronizados.`);
    } else {
      setStatusMessage(`«${saved.name}» guardado en la Biblioteca Universal de Audio Studio 2.0.`);
    }
  };

  return (
    <div
      className={`flex flex-col bg-[#0b0f17] text-slate-100 ${
        embedded ? 'h-full min-h-0' : 'min-h-full'
      }`}
    >
      <audio
        ref={audioRef}
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
        className="hidden"
      />
      <audio ref={turnAudioRef} className="hidden" />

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
          <h2 className="text-sm font-semibold tracking-tight text-white flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-rose-400 shrink-0" />
            <span>Dialogue Studio</span>
            <span className="text-xs font-normal text-slate-400 hidden sm:inline">
              · Conversaciones Humano + Criatura · Caché por línea · WAV individual
            </span>
          </h2>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <label className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-200 whitespace-nowrap shrink-0">
            Motor de voz
            <select
              value={script.voiceEngine ?? 'formant_es_mx'}
              onChange={(e) => {
                const next = { ...script, voiceEngine: e.target.value as VoiceEngineProviderId };
                setScript(next);
                synthesizeAll(false, next);
              }}
              className="rounded border border-white/10 bg-[#0b0f17] px-1.5 py-0.5 text-[11px] text-white"
            >
              <option value="formant_es_mx_v2">Voz 2.0 Humana</option>
              <option value="formant_es_mx">Voz 1.1 (histórico)</option>
              <option value="formant_es_mx_v1">Voz 1.0 (original)</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => handleLoadScriptPreset('algo_aprendiendo')}
            className="rounded-lg border border-rose-400/35 bg-rose-500/15 px-2.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25 whitespace-nowrap shrink-0"
          >
            Guion: Algo está aprendiendo
          </button>
          <button
            type="button"
            onClick={() => handleLoadScriptPreset('frecuencia_404')}
            className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            Guion: Frecuencia 404
          </button>
          <button
            type="button"
            onClick={handleAddTurn}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Nueva intervención
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#111723] px-3.5 py-2 text-xs text-slate-300">
            <span>{statusMessage}</span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
              {playheadSec.toFixed(2)}s / {(rendered?.durationSec ?? 0).toFixed(2)}s
            </span>
          </div>

          {/* Live Facial + Body Acting Sync Stage Monitor */}
          <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Monitor de Actuación Sincronizada (Rostro + Cuerpo)
                </h3>
                <p className="text-[11px] text-slate-400">
                  Mandíbula, labios (visemas), cejas, mirada, parpadeo, respiración, cabeza y acción corporal en tiempo real.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  aria-label="Línea temporal del diálogo"
                  type="range"
                  min={0}
                  max={Math.max(1, rendered?.durationSec ?? 1)}
                  step={0.05}
                  value={playheadSec}
                  onChange={(e) => {
                    const nextT = Number(e.target.value);
                    setPlayheadSec(nextT);
                    if (audioRef.current && isPlaying) {
                      audioRef.current.currentTime = nextT;
                    }
                  }}
                  className="w-40 sm:w-56 accent-rose-400"
                />
                <span className="font-mono text-xs text-rose-300 tabular-nums w-12 text-right">
                  {playheadSec.toFixed(1)}s
                </span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {performanceFrames.map((frame) => {
                const bodyLabel =
                  DIALOGUE_BODY_ANIMATIONS.find((b) => b.id === frame.bodyAnimation)?.label ??
                  frame.bodyAnimation;
                return (
                  <div
                    key={frame.characterId}
                    className={`rounded-lg border p-3 space-y-2 transition ${
                      frame.speaking
                        ? 'border-rose-400/70 bg-rose-500/10'
                        : 'border-white/10 bg-[#0b0f17]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">
                        {frame.characterName}
                      </span>
                      <span className="font-mono text-[11px] text-rose-300 tabular-nums">
                        {frame.speaking ? `Hablando · Visema ${frame.viseme}` : 'Escuchando'}
                      </span>
                    </div>

                    {/* Visual stylized facial rig telemetry */}
                    <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono tabular-nums">
                      <div className="rounded bg-black/30 px-2 py-1">
                        <div className="text-slate-400">Mandíbula</div>
                        <div className="text-white">{Math.round(frame.jawOpen * 100)}%</div>
                      </div>
                      <div className="rounded bg-black/30 px-2 py-1">
                        <div className="text-slate-400">Labios R/E</div>
                        <div className="text-white">
                          {Math.round(frame.lipRound * 100)}/{Math.round(frame.lipSpread * 100)}
                        </div>
                      </div>
                      <div className="rounded bg-black/30 px-2 py-1">
                        <div className="text-slate-400">Cejas / Parp.</div>
                        <div className="text-white">
                          {frame.browRaise >= 0 ? '+' : ''}
                          {frame.browRaise.toFixed(1)} · {frame.blink > 0.4 ? 'Cierra' : 'Ab.'}
                        </div>
                      </div>
                      <div className="rounded bg-black/30 px-2 py-1">
                        <div className="text-slate-400">Mirada</div>
                        <div className="text-white">{frame.gazeYaw.toFixed(2)} rad</div>
                      </div>
                      <div className="rounded bg-black/30 px-2 py-1">
                        <div className="text-slate-400">Respiración</div>
                        <div className="text-white">{Math.round(frame.breathPhase * 100)}%</div>
                      </div>
                      <div className="rounded bg-black/30 px-2 py-1">
                        <div className="text-slate-400">Gestos</div>
                        <div className="text-white">{Math.round(frame.gestureEnergy * 100)}%</div>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-300 truncate">
                      Cuerpo: <span className="text-slate-200">{bodyLabel}</span>
                    </div>
                    {frame.activeText && (
                      <p className="text-xs text-rose-100/90 italic line-clamp-2">
                        «{frame.activeText}»
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            {/* Script Turn Timeline */}
            <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={script.title}
                  onChange={(e) => setScript((prev) => ({ ...prev, title: e.target.value }))}
                  className="flex-1 min-w-[200px] rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 py-1.5 text-xs font-semibold text-white"
                />
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {script.turns.length} líneas
                </span>
              </div>

              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {script.turns.map((turn, idx) => {
                  const renderedTurn = rendered?.turns[idx];
                  const isSel = turn.id === selectedTurn?.id;
                  return (
                    <div
                      key={turn.id}
                      className={`rounded-lg border p-3 transition ${
                        isSel
                          ? 'border-rose-400/70 bg-rose-500/10'
                          : 'border-white/10 bg-[#0b0f17] hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTurnId(turn.id);
                            if (renderedTurn) setPlayheadSec(renderedTurn.startSec + 0.15);
                          }}
                          className="text-left flex-1 min-w-0 space-y-1"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-white">
                              #{idx + 1} · {turn.characterName}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                              {renderedTurn
                                ? `${renderedTurn.startSec.toFixed(1)}s – ${renderedTurn.endSec.toFixed(1)}s`
                                : 'Sin render'}
                            </span>
                            <span className="text-[11px] text-rose-300">
                              {turn.emotion} · {turn.facialExpression}
                            </span>
                          </div>
                          <p className="text-xs text-slate-200 line-clamp-2">«{turn.text}»</p>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={`Escuchar línea ${idx + 1}`}
                            onClick={() => handlePreviewSingleTurn(turn)}
                            className="inline-flex items-center justify-center rounded p-1 pointer-coarse:min-w-9 text-slate-300 hover:bg-amber-500/20 hover:text-amber-300"
                            title="Escuchar solo esta línea"
                          >
                            <Play className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Exportar WAV línea ${idx + 1}`}
                            onClick={() => handleExportSingleTurnWav(turn, idx)}
                            className="inline-flex items-center justify-center rounded p-1 pointer-coarse:min-w-9 text-slate-300 hover:bg-sky-500/20 hover:text-sky-300"
                            title="Exportar WAV individual"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Eliminar línea ${idx + 1}`}
                            onClick={() =>
                              setScript((prev) => ({
                                ...prev,
                                turns: prev.turns.filter((t) => t.id !== turn.id),
                              }))
                            }
                            className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Selected Line Inspector + Permanent Character Voice Bindings */}
            <div className="lg:col-span-5 space-y-4">
              {selectedTurn && (
                <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Inspector de Intervención
                  </h3>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Personaje</span>
                      <select
                        value={selectedTurn.characterId}
                        onChange={(e) => {
                          const char = DIALOGUE_CHARACTER_ROSTER.find(
                            (c) => c.characterId === e.target.value
                          );
                          if (char) {
                            updateTurn(selectedTurn.id, {
                              characterId: char.characterId,
                              characterName: char.name,
                              profileId:
                                script.characterVoiceMap[char.characterId] ?? char.defaultProfileId,
                            });
                          }
                        }}
                        className="w-full rounded border border-white/10 bg-[#0b0f17] px-2 py-1.5 text-xs text-white"
                      >
                        {DIALOGUE_CHARACTER_ROSTER.map((c) => (
                          <option key={c.characterId} value={c.characterId}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Perfil vocal</span>
                      <select
                        value={selectedTurn.profileId}
                        onChange={(e) =>
                          updateTurn(selectedTurn.id, { profileId: e.target.value })
                        }
                        className="w-full rounded border border-white/10 bg-[#0b0f17] px-2 py-1.5 text-xs text-white"
                      >
                        {voiceProfiles.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Texto del personaje</span>
                    <textarea
                      rows={2}
                      value={selectedTurn.text}
                      onChange={(e) => updateTurn(selectedTurn.id, { text: e.target.value })}
                      className="w-full rounded border border-white/10 bg-[#0b0f17] p-2 text-xs text-white"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Emoción / Intención</span>
                      <select
                        value={selectedTurn.emotion}
                        onChange={(e) =>
                          updateTurn(selectedTurn.id, {
                            emotion: e.target.value as VoiceEmotionId,
                          })
                        }
                        className="w-full rounded border border-white/10 bg-[#0b0f17] px-2 py-1.5 text-xs text-white"
                      >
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

                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Expresión facial</span>
                      <select
                        value={selectedTurn.facialExpression}
                        onChange={(e) =>
                          updateTurn(selectedTurn.id, {
                            facialExpression: e.target.value as DialogueFacialExpressionId,
                          })
                        }
                        className="w-full rounded border border-white/10 bg-[#0b0f17] px-2 py-1.5 text-xs text-white"
                      >
                        {DIALOGUE_FACIAL_EXPRESSIONS.map((ex) => (
                          <option key={ex.id} value={ex.id}>
                            {ex.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Animación corporal simultánea</span>
                    <select
                      value={selectedTurn.bodyAnimation}
                      onChange={(e) =>
                        updateTurn(selectedTurn.id, {
                          bodyAnimation: e.target.value as DialogueBodyAnimationId,
                        })
                      }
                      className="w-full rounded border border-white/10 bg-[#0b0f17] px-2 py-1.5 text-xs text-white"
                    >
                      {DIALOGUE_BODY_ANIMATIONS.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <label className="block">
                      <span className="text-slate-400">Vel. {selectedTurn.speed.toFixed(2)}x</span>
                      <input
                        type="range"
                        min={0.72}
                        max={1.3}
                        step={0.02}
                        value={selectedTurn.speed}
                        onChange={(e) =>
                          updateTurn(selectedTurn.id, { speed: Number(e.target.value) })
                        }
                        className="w-full accent-rose-400"
                      />
                    </label>
                    <label className="block">
                      <span className="text-slate-400">Int. {Math.round(selectedTurn.intensity * 100)}%</span>
                      <input
                        type="range"
                        min={0.6}
                        max={1.35}
                        step={0.05}
                        value={selectedTurn.intensity}
                        onChange={(e) =>
                          updateTurn(selectedTurn.id, { intensity: Number(e.target.value) })
                        }
                        className="w-full accent-rose-400"
                      />
                    </label>
                    <label className="block">
                      <span className="text-slate-400">Pausa {selectedTurn.pauseAfterSec.toFixed(2)}s</span>
                      <input
                        type="range"
                        min={0.1}
                        max={4.5}
                        step={0.1}
                        value={selectedTurn.pauseAfterSec}
                        onChange={(e) =>
                          updateTurn(selectedTurn.id, { pauseAfterSec: Number(e.target.value) })
                        }
                        className="w-full accent-rose-400"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <label className="block">
                      <span className="text-slate-400">
                        Inicio (s) {selectedTurn.startSecOverride !== undefined ? `${selectedTurn.startSecOverride.toFixed(1)}s` : 'Auto'}
                      </span>
                      <input
                        type="number"
                        step={0.2}
                        min={0}
                        placeholder="Auto"
                        value={selectedTurn.startSecOverride ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          updateTurn(selectedTurn.id, {
                            startSecOverride: raw === '' ? undefined : Math.max(0, Number(raw)),
                          });
                        }}
                        className="mt-0.5 w-full rounded border border-white/10 bg-[#0b0f17] px-2 py-1 text-xs text-white"
                      />
                    </label>
                    <label className="block">
                      <span className="text-slate-400">
                        Paneo espacial ({(selectedTurn.spatialPanOverride ?? 0) > 0 ? '+' : ''}
                        {((selectedTurn.spatialPanOverride ?? 0) * 100).toFixed(0)}%)
                      </span>
                      <input
                        type="range"
                        min={-0.9}
                        max={0.9}
                        step={0.05}
                        value={selectedTurn.spatialPanOverride ?? 0}
                        onChange={(e) =>
                          updateTurn(selectedTurn.id, {
                            spatialPanOverride: Number(e.target.value),
                          })
                        }
                        className="mt-1.5 w-full accent-sky-400"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handlePreviewSingleTurn(selectedTurn)}
                      className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-amber-400"
                    >
                      <Play className="h-3 w-3" />
                      Escuchar línea
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleExportSingleTurnWav(
                          selectedTurn,
                          Math.max(0, script.turns.findIndex((t) => t.id === selectedTurn.id))
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/10"
                    >
                      <Download className="h-3 w-3" />
                      WAV individual
                    </button>
                  </div>
                </div>
              )}

              {/* Permanent Character Voice Identity Map */}
              <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5 text-rose-400" />
                  Identidad Vocal Permanente por Personaje
                </h3>
                <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                  {DIALOGUE_CHARACTER_ROSTER.slice(0, 6).map((c) => (
                    <div key={c.characterId} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-200 font-medium w-24 truncate">{c.name}</span>
                      <select
                        aria-label={`Voz permanente de ${c.name}`}
                        value={script.characterVoiceMap[c.characterId] ?? c.defaultProfileId}
                        onChange={(e) => handleBindPermanentVoice(c.characterId, e.target.value)}
                        className="flex-1 min-w-0 rounded border border-white/10 bg-[#0b0f17] px-2 py-1 text-[11px] text-slate-200"
                      >
                        {voiceProfiles.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Primary Conversation Actions */}
          <div className="rounded-xl border border-white/10 bg-[#111723] p-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => synthesizeAll(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-400 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sintetizar y Escuchar Escena
            </button>
            <button
              type="button"
              onClick={handlePlayToggle}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              {isPlaying ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isPlaying ? 'Pausar' : 'Reproducir'}
            </button>
            <button
              type="button"
              onClick={() => handleSaveAndRoute()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5" />
              Guardar en Biblioteca
            </button>
            {onNavigateAudioTab && (
              <>
                <button
                  type="button"
                  onClick={() => handleSaveAndRoute('mixer')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/10 px-3 py-2 text-xs font-medium text-sky-200 hover:bg-sky-500/20 whitespace-nowrap shrink-0"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  Enviar a Mixer
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveAndRoute('subtitles')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/35 bg-violet-500/10 px-3 py-2 text-xs font-medium text-violet-200 hover:bg-violet-500/20 whitespace-nowrap shrink-0"
                >
                  <Subtitles className="h-3.5 w-3.5" />
                  Enviar a Subtítulos
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                const out = rendered ?? synthesizeAll(false);
                downloadAudioBlob(out.wavBlob, `dialogo_${script.id}.wav`);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar WAV
            </button>
            <button
              type="button"
              onClick={() => {
                const out = rendered ?? synthesizeAll(false);
                downloadJsonFile(
                  {
                    format: 'anima-3d-studio-dialogue-performance',
                    schemaVersion: '2.0.0',
                    script,
                    durationSec: out.durationSec,
                    subtitleCues: out.subtitleCues,
                    turns: out.turns.map((t) => ({
                      turnId: t.turn.id,
                      characterId: t.turn.characterId,
                      startSec: t.startSec,
                      endSec: t.endSec,
                      visemeCues: t.asset.visemeCues,
                    })),
                  },
                  `dialogo_anima_${script.id}.json`
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar ANIMA JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DialogueStudioWorkspace;
