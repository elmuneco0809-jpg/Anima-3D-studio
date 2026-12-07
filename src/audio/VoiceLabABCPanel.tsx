/**
 * Voice Engine 2.0 — Laboratorio A/B/C
 * A = Voice Engine 1.0 original · B = Voice Engine 1.1 actual · C = Voice Engine 2.0 nuevo.
 * Mismos textos, personajes y emociones; reproducción y descarga WAV individual de cada versión.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, FlaskConical, MessagesSquare, Play, Square, Users, Wand2 } from 'lucide-react';
import {
  ACTING_VOICE_EMOTIONS_V2,
  encodePcmToWavBlob,
  getVoiceProfileById,
  synthesizeSpanishFormantVoice,
  type VoiceEmotionId,
  type VoiceEngineProviderId,
} from './voiceEngine';
import { synthesizeDialogueScript } from './dialogueEngine';
import { ACTING_INTENSITY_LEVELS, type ActingIntensityLevel } from './voiceEngine2/performance';
import {
  VOICE_LAB_ALL_PHRASES,
  VOICE_LAB_EMOTION_SWEEP,
  VOICE_LAB_ENGINES,
  VOICE_LAB_IDENTITIES,
  VOICE_LAB_MANDATORY_PHRASES,
  createVoiceLabConversationScript,
} from './voiceEngine2/labContent';

interface LabClip {
  key: string;
  label: string;
  detail: string;
  engine: VoiceEngineProviderId | 'mix';
  channels: Float32Array[];
  sampleRate: number;
  durationSec: number;
  peak: number;
  renderMs: number;
  fileName: string;
}

const ENGINE_COLOR: Record<string, string> = {
  formant_es_mx_v1: 'text-slate-300 border-slate-400/30',
  formant_es_mx: 'text-amber-300 border-amber-400/30',
  formant_es_mx_v2: 'text-emerald-300 border-emerald-400/40',
  mix: 'text-sky-300 border-sky-400/30',
};

function slug(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40)
    .toLowerCase();
}

function peakOf(chs: Float32Array[]): number {
  let p = 0;
  for (const ch of chs) for (let i = 0; i < ch.length; i++) p = Math.max(p, Math.abs(ch[i]!));
  return p;
}

function synthClip(
  text: string,
  profileId: string,
  emotion: VoiceEmotionId,
  level: ActingIntensityLevel,
  engine: VoiceEngineProviderId,
  label: string
): LabClip {
  const profile = getVoiceProfileById(profileId);
  const t0 = performance.now();
  const asset = synthesizeSpanishFormantVoice(
    {
      id: `lab-${engine}-${Date.now()}`,
      characterId: profile.characterId,
      profileId: profile.id,
      text,
      engine,
      emotion,
      speed: 1,
      pitchShiftSemitones: 0,
      volume: 1,
      intensity: level === 'sutil' ? 0.75 : level === 'intensa' ? 1.3 : 1,
      emotionIntensity: level,
    },
    profile
  );
  const ms = performance.now() - t0;
  const pcm = asset.pcm ?? new Float32Array(0);
  const slot = VOICE_LAB_ENGINES.find((e) => e.engine === engine)?.slot ?? 'X';
  return {
    key: `${engine}-${profileId}-${emotion}-${level}-${text}`,
    label,
    detail: `${profile.name} · ${emotion} · ${level}`,
    engine,
    channels: [pcm],
    sampleRate: asset.sampleRate,
    durationSec: asset.durationSec,
    peak: peakOf([pcm]),
    renderMs: ms,
    fileName: `${slot}_${slug(profile.name)}_${emotion}_${level}_${slug(text)}.wav`,
  };
}

function Waveform({ data }: { data: Float32Array }) {
  const W = 160;
  const H = 28;
  const step = Math.max(1, Math.floor(data.length / W));
  let d = '';
  for (let x = 0; x < W; x++) {
    let m = 0;
    const s0 = x * step;
    for (let i = s0; i < Math.min(data.length, s0 + step); i++) m = Math.max(m, Math.abs(data[i]!));
    const h = Math.max(0.5, m * H * 0.95);
    d += `M${x} ${(H - h) / 2}V${(H + h) / 2}`;
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-7 w-full" preserveAspectRatio="none" aria-hidden>
      <path d={d} stroke="currentColor" strokeWidth={1} opacity={0.75} />
    </svg>
  );
}

export function VoiceLabABCPanel({ onStatus }: { onStatus?: (msg: string) => void }) {
  const [phraseId, setPhraseId] = useState<string>(VOICE_LAB_MANDATORY_PHRASES[0]!.id);
  const [text, setText] = useState<string>(VOICE_LAB_MANDATORY_PHRASES[0]!.text);
  const [profileId, setProfileId] = useState<string>(VOICE_LAB_MANDATORY_PHRASES[0]!.profileId);
  const [emotion, setEmotion] = useState<VoiceEmotionId>(VOICE_LAB_MANDATORY_PHRASES[0]!.emotion);
  const [level, setLevel] = useState<ActingIntensityLevel>('moderada');
  const [abc, setAbc] = useState<LabClip[]>([]);
  const [batch, setBatch] = useState<LabClip[]>([]);
  const [batchTitle, setBatchTitle] = useState<string>('');
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      audioRef.current?.pause();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    []
  );

  const choosePhrase = useCallback((id: string) => {
    setPhraseId(id);
    const ph = VOICE_LAB_ALL_PHRASES.find((p) => p.id === id);
    if (!ph) return;
    setText(ph.text);
    setProfileId(ph.profileId);
    setEmotion(ph.emotion);
    setLevel(ph.level);
  }, []);

  const stop = useCallback(() => {
    audioRef.current?.pause();
    setPlayingKey(null);
  }, []);

  const play = useCallback(
    (clip: LabClip) => {
      if (playingKey === clip.key) {
        stop();
        return;
      }
      if (!audioRef.current) audioRef.current = new Audio();
      const el = audioRef.current;
      el.pause();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      const url = URL.createObjectURL(encodePcmToWavBlob(clip.channels, clip.sampleRate));
      urlRef.current = url;
      el.src = url;
      el.onended = () => setPlayingKey(null);
      el.play()
        .then(() => setPlayingKey(clip.key))
        .catch(() => setPlayingKey(null));
    },
    [playingKey, stop]
  );

  const download = useCallback((clip: LabClip) => {
    const url = URL.createObjectURL(encodePcmToWavBlob(clip.channels, clip.sampleRate));
    const a = document.createElement('a');
    a.href = url;
    a.download = clip.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, []);

  const generateAbc = useCallback(() => {
    if (!text.trim()) return;
    stop();
    const clips = VOICE_LAB_ENGINES.map((e) => synthClip(text, profileId, emotion, level, e.engine, e.label));
    setAbc(clips);
    onStatus?.(
      `A/B/C generado · ${clips.map((c) => `${c.label.split(' ')[0]} ${c.durationSec.toFixed(2)}s`).join(' · ')}`
    );
  }, [emotion, level, onStatus, profileId, stop, text]);

  const runBatch = useCallback(
    (kind: 'mandatory' | 'emotions' | 'identities' | 'conversation') => {
      stop();
      let clips: LabClip[] = [];
      let title = '';
      if (kind === 'mandatory') {
        title = 'Frases obligatorias · A/B/C';
        for (const ph of VOICE_LAB_MANDATORY_PHRASES) {
          for (const e of VOICE_LAB_ENGINES) {
            clips.push(synthClip(ph.text, ph.profileId, ph.emotion, ph.level, e.engine, `${e.slot} · “${ph.text}”`));
          }
        }
      } else if (kind === 'emotions') {
        title = `Misma frase y misma identidad, distintas emociones (Voz 2.0)`;
        for (const sw of VOICE_LAB_EMOTION_SWEEP) {
          const label = ACTING_VOICE_EMOTIONS_V2.find((m) => m.id === sw.emotion)?.label ?? sw.emotion;
          clips.push(synthClip(text, profileId, sw.emotion, sw.level, 'formant_es_mx_v2', `C · ${label} (${sw.level})`));
        }
      } else if (kind === 'identities') {
        title = 'Misma frase, identidades distintas (B vs C)';
        for (const id of VOICE_LAB_IDENTITIES) {
          clips.push(synthClip(text, id.profileId, emotion, level, 'formant_es_mx', `B · ${id.label}`));
          clips.push(synthClip(text, id.profileId, emotion, level, 'formant_es_mx_v2', `C · ${id.label}`));
        }
      } else {
        title = 'Conversación Elena ↔ Daniel en cada motor (Dialogue Engine + Scheduler)';
        clips = VOICE_LAB_ENGINES.map((e) => {
          const t0 = performance.now();
          const conv = synthesizeDialogueScript(createVoiceLabConversationScript(e.engine));
          const ms = performance.now() - t0;
          let overlaps = 0;
          for (let i = 1; i < conv.turns.length; i++) {
            if (conv.turns[i]!.startSec < conv.turns[i - 1]!.endSec - 1e-3) overlaps++;
          }
          return {
            key: `conv-${e.engine}`,
            label: `${e.slot} · Conversación`,
            detail: `${conv.turns.length} turnos · solapes: ${overlaps} · ${conv.subtitleCues.length} subtítulos`,
            engine: e.engine,
            channels: [conv.left, conv.right],
            sampleRate: conv.sampleRate,
            durationSec: conv.durationSec,
            peak: peakOf([conv.left, conv.right]),
            renderMs: ms,
            fileName: `${e.slot}_conversacion_elena_daniel.wav`,
          } satisfies LabClip;
        });
      }
      setBatch(clips);
      setBatchTitle(title);
      onStatus?.(`${title}: ${clips.length} clips generados localmente.`);
    },
    [emotion, level, onStatus, profileId, stop, text]
  );

  const clipCard = (c: LabClip) => (
    <div key={c.key} className={`rounded-lg border bg-[#0b0f17] p-2.5 space-y-1.5 ${ENGINE_COLOR[c.engine] ?? ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold truncate">{c.label}</div>
          <div className="text-[10px] text-slate-400 truncate">{c.detail}</div>
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            onClick={() => play(c)}
            className="rounded-md border border-white/10 bg-white/5 p-1.5 text-white hover:bg-white/10"
            aria-label={playingKey === c.key ? 'Detener' : 'Reproducir'}
          >
            {playingKey === c.key ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => download(c)}
            className="rounded-md border border-white/10 bg-white/5 p-1.5 text-white hover:bg-white/10"
            aria-label="Descargar WAV"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <Waveform data={c.channels[0]!} />
      <div className="font-mono text-[10px] text-slate-400 tabular-nums">
        {c.durationSec.toFixed(2)} s · pico {c.peak.toFixed(2)} · {c.renderMs.toFixed(0)} ms ·{' '}
        {c.channels.length === 2 ? 'estéreo' : 'mono'} {c.sampleRate / 1000} kHz
      </div>
    </div>
  );

  const selectCls = 'w-full rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 py-1.5 text-xs text-white';

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
            <FlaskConical className="h-4 w-4 text-emerald-300" /> Laboratorio A/B/C
          </h3>
          <span className="text-[10px] text-slate-400">A 1.0 · B 1.1 · C 2.0</span>
        </div>
        <label className="block space-y-1">
          <span className="text-[11px] text-slate-400">Frase de prueba</span>
          <select value={phraseId} onChange={(e) => choosePhrase(e.target.value)} className={selectCls}>
            <optgroup label="Obligatorias">
              {VOICE_LAB_MANDATORY_PHRASES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.text}
                </option>
              ))}
            </optgroup>
            <optgroup label="Preguntas · coloquial · emociones">
              {VOICE_LAB_ALL_PHRASES.filter((p) => p.tag !== 'obligatoria').map((p) => (
                <option key={p.id} value={p.id}>
                  {p.text}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] text-slate-400">
            Texto (editable · *énfasis* · [risa] [suspiro] [duda] [pausa] [respiro])
          </span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 py-1.5 text-xs text-white"
          />
        </label>
        <div className="grid grid-cols-3 gap-2">
          <label className="block space-y-1">
            <span className="text-[11px] text-slate-400">Identidad</span>
            <select value={profileId} onChange={(e) => setProfileId(e.target.value)} className={selectCls}>
              {VOICE_LAB_IDENTITIES.map((id) => (
                <option key={id.profileId} value={id.profileId}>
                  {id.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] text-slate-400">Emoción</span>
            <select value={emotion} onChange={(e) => setEmotion(e.target.value as VoiceEmotionId)} className={selectCls}>
              {ACTING_VOICE_EMOTIONS_V2.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] text-slate-400">Nivel</span>
            <select value={level} onChange={(e) => setLevel(e.target.value as ActingIntensityLevel)} className={selectCls}>
              {ACTING_INTENSITY_LEVELS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          onClick={generateAbc}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300"
        >
          <Wand2 className="h-3.5 w-3.5" /> Generar A · B · C
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => runBatch('mandatory')} className="rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] text-slate-200 hover:bg-white/10">
            9 frases obligatorias (A/B/C)
          </button>
          <button type="button" onClick={() => runBatch('emotions')} className="rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] text-slate-200 hover:bg-white/10">
            Barrido de emociones (C)
          </button>
          <button type="button" onClick={() => runBatch('identities')} className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] text-slate-200 hover:bg-white/10">
            <Users className="h-3 w-3" /> Identidades (B vs C)
          </button>
          <button type="button" onClick={() => runBatch('conversation')} className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] text-slate-200 hover:bg-white/10">
            <MessagesSquare className="h-3 w-3" /> Conversación A/B/C
          </button>
        </div>
        <p className="text-[10px] leading-relaxed text-slate-500">
          Todo se sintetiza localmente (24 kHz, sin red). Voz 2.0 usa fuente glotal LF, coarticulación continua,
          entonación ES-MX y actuación multiparámetro. Criaturas y robots conservan intencionalmente el motor 1.1.
        </p>
      </div>

      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-2">
          <h4 className="text-xs font-semibold text-white">Comparación directa</h4>
          {abc.length === 0 ? (
            <p className="text-[11px] text-slate-500">Elige una frase y pulsa “Generar A · B · C”.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-3">{abc.map(clipCard)}</div>
          )}
        </div>
        {batch.length > 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-2">
            <h4 className="text-xs font-semibold text-white">{batchTitle}</h4>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{batch.map(clipCard)}</div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
