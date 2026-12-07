/**
 * AUDIO MIXER 2.0 — Pedro Unified Studio (Audio Studio 2.0)
 *
 * Mezclador multipista cinematográfico independiente con 7 pistas profesionales:
 * - dialogos, musica, efectos, ambiente, respiracion, foley, narracion.
 *
 * Capacidades 2.0:
 * - Recorte (trimStartSec / trimEndSec), desplazamiento, división (`splitMixerClip`) y duplicación (`duplicateMixerClip`).
 * - Fades (fade-in / fade-out) y automatización de volumen por puntos (`automation`).
 * - EQ de 3 bandas (graves, medios, agudos) + calidez heredada, compresor dinámico, paneo estéreo, mute/solo.
 * - Reverberación espacial, auto-ducking de música durante diálogos, limitador de picos y normalización opcional.
 * - Exportación del master estéreo WAV completo y exportación individual por pistas (stems WAV).
 */

import { encodePcmToWavBlob, VOICE_SAMPLE_RATE } from './voiceEngine';

export type AudioTrackId =
  | 'dialogos'
  | 'musica'
  | 'efectos'
  | 'ambiente'
  | 'respiracion'
  | 'foley'
  | 'narracion';

export interface MixerAutomationPoint {
  /** Time in seconds (relative to clip start for clip automation, or timeline global for track automation) */
  timeSec: number;
  /** Gain multiplier (0..1.5) */
  gain: number;
}

export interface AudioTrackSettings {
  id: AudioTrackId;
  label: string;
  volume: number; // 0..1.5
  muted: boolean;
  solo: boolean;
  pan: number; // -1..+1
  reverbSend: number; // 0..0.6
  eqWarmth: number; // -1..+1 (legacy tilt)
  /** 3-band EQ (Audio Mixer 2.0, -1..+1) */
  eqLow?: number;
  eqMid?: number;
  eqHigh?: number;
  /** Per-track soft compressor amount (0..1) */
  compressorAmount?: number;
  /** Optional track-level volume automation points */
  automation?: MixerAutomationPoint[];
  fadeInSec: number;
  fadeOutSec: number;
}

export interface AudioMixerConfig {
  masterVolume: number; // 0..1.5
  autoDuckMusicOnDialogue: boolean;
  duckAmount: number; // 0..0.85
  warehouseReverbWet: number; // 0..0.5
  /** Optional master peak normalization to -0.6 dBFS (0.93) */
  normalizeMaster?: boolean;
  /** Optional master glue compressor (0..1) */
  masterCompressor?: number;
  tracks: Record<AudioTrackId, AudioTrackSettings>;
}

export interface MixerClipPlacement {
  id: string;
  trackId: AudioTrackId;
  label?: string;
  assetId?: string;
  startSec: number;
  /** Optional non-destructive trim offsets into source PCM (seconds) */
  trimStartSec?: number;
  trimEndSec?: number;
  /** Mono or Stereo PCM source at mixer sampleRate */
  mono?: Float32Array;
  left?: Float32Array;
  right?: Float32Array;
  gain?: number; // default 1.0
  pan?: number; // -1..1 (added to track pan)
  fadeInSec?: number;
  fadeOutSec?: number;
  /** Optional per-clip volume automation points */
  automation?: MixerAutomationPoint[];
}

export interface AudioMixerClippedItem {
  clipId: string;
  trackId: AudioTrackId;
  startSec: number;
  clipEndSec: number;
  overflowSec: number;
}

export interface AudioMixerValidationReport {
  requiredDurationSec: number;
  clippedClips: AudioMixerClippedItem[];
  emptyClips: string[];
  invalidStartClips: string[];
  warnings: string[];
}

export interface RenderedMasterMix {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  durationSec: number;
  peakLevel: number;
  wavBlob: Blob;
  requiredDurationSec?: number;
  clippedClipIds?: string[];
  warnings?: string[];
}

export function createDefaultAudioMixerConfig(): AudioMixerConfig {
  return {
    masterVolume: 1.0,
    autoDuckMusicOnDialogue: true,
    duckAmount: 0.62,
    warehouseReverbWet: 0.22,
    normalizeMaster: false,
    masterCompressor: 0.18,
    tracks: {
      dialogos: {
        id: 'dialogos',
        label: 'Diálogos',
        volume: 1.18,
        muted: false,
        solo: false,
        pan: 0,
        reverbSend: 0.1,
        eqWarmth: 0.08,
        eqLow: 0,
        eqMid: 0.12,
        eqHigh: 0.06,
        compressorAmount: 0.28,
        fadeInSec: 0.015,
        fadeOutSec: 0.02,
      },
      musica: {
        id: 'musica',
        label: 'Música',
        volume: 0.76,
        muted: false,
        solo: false,
        pan: 0,
        reverbSend: 0.05,
        eqWarmth: 0.08,
        eqLow: 0.05,
        eqMid: 0,
        eqHigh: 0.04,
        compressorAmount: 0.15,
        fadeInSec: 0.18,
        fadeOutSec: 0.8,
      },
      efectos: {
        id: 'efectos',
        label: 'Efectos / Física',
        volume: 0.96,
        muted: false,
        solo: false,
        pan: 0,
        reverbSend: 0.28,
        eqWarmth: 0.2,
        eqLow: 0.1,
        eqMid: 0.05,
        eqHigh: 0.08,
        compressorAmount: 0.2,
        fadeInSec: 0.01,
        fadeOutSec: 0.05,
      },
      ambiente: {
        id: 'ambiente',
        label: 'Ambiente',
        volume: 0.52,
        muted: false,
        solo: false,
        pan: 0,
        reverbSend: 0.32,
        eqWarmth: 0.25,
        eqLow: 0.08,
        eqMid: -0.05,
        eqHigh: 0,
        compressorAmount: 0.1,
        fadeInSec: 0.6,
        fadeOutSec: 1.2,
      },
      respiracion: {
        id: 'respiracion',
        label: 'Respiración',
        volume: 0.88,
        muted: false,
        solo: false,
        pan: 0,
        reverbSend: 0.14,
        eqWarmth: 0.05,
        eqLow: 0,
        eqMid: 0,
        eqHigh: 0,
        compressorAmount: 0.15,
        fadeInSec: 0.02,
        fadeOutSec: 0.04,
      },
      foley: {
        id: 'foley',
        label: 'Foley / Pasos',
        volume: 0.84,
        muted: false,
        solo: false,
        pan: 0,
        reverbSend: 0.24,
        eqWarmth: 0.1,
        eqLow: 0.06,
        eqMid: 0.04,
        eqHigh: 0.05,
        compressorAmount: 0.15,
        fadeInSec: 0.01,
        fadeOutSec: 0.03,
      },
      narracion: {
        id: 'narracion',
        label: 'Narración',
        volume: 0.96,
        muted: false,
        solo: false,
        pan: 0,
        reverbSend: 0.05,
        eqWarmth: 0.1,
        eqLow: 0.04,
        eqMid: 0.14,
        eqHigh: 0.08,
        compressorAmount: 0.3,
        fadeInSec: 0.02,
        fadeOutSec: 0.04,
      },
    },
  };
}

export const AUDIO_TRACK_ORDER: readonly AudioTrackId[] = [
  'dialogos',
  'musica',
  'efectos',
  'ambiente',
  'respiracion',
  'foley',
  'narracion',
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function getClipRawDurationSec(clip: MixerClipPlacement, sampleRate = VOICE_SAMPLE_RATE): number {
  const src = clip.left ?? clip.mono;
  if (!src) return 0;
  return src.length / sampleRate;
}

export function getClipEffectiveDurationSec(
  clip: MixerClipPlacement,
  sampleRate = VOICE_SAMPLE_RATE
): number {
  const raw = getClipRawDurationSec(clip, sampleRate);
  const tStart = Math.max(0, clip.trimStartSec ?? 0);
  const tEnd = Math.min(raw, clip.trimEndSec ?? raw);
  return Math.max(0, tEnd - tStart);
}

/** Evaluates linearly interpolated gain from automation points at `timeSec`. */
export function sampleAutomationGain(
  points: readonly MixerAutomationPoint[] | undefined,
  timeSec: number
): number {
  if (!points || points.length === 0) return 1.0;
  if (points.length === 1) return clamp(points[0]!.gain, 0, 1.8);
  const sorted = [...points].sort((a, b) => a.timeSec - b.timeSec);
  if (timeSec <= sorted[0]!.timeSec) return clamp(sorted[0]!.gain, 0, 1.8);
  const last = sorted[sorted.length - 1]!;
  if (timeSec >= last.timeSec) return clamp(last.gain, 0, 1.8);
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i]!;
    const b = sorted[i + 1]!;
    if (timeSec >= a.timeSec && timeSec <= b.timeSec) {
      const span = Math.max(0.0001, b.timeSec - a.timeSec);
      const u = (timeSec - a.timeSec) / span;
      return clamp(a.gain + (b.gain - a.gain) * u, 0, 1.8);
    }
  }
  return 1.0;
}

/** Splits a clip non-destructively at `splitAtGlobalSec` into two independent clips. */
export function splitMixerClip(
  clip: MixerClipPlacement,
  splitAtGlobalSec: number,
  sampleRate = VOICE_SAMPLE_RATE
): [MixerClipPlacement, MixerClipPlacement] | null {
  const rawDur = getClipRawDurationSec(clip, sampleRate);
  const tStart = Math.max(0, clip.trimStartSec ?? 0);
  const tEnd = Math.min(rawDur, clip.trimEndSec ?? rawDur);
  const effDur = tEnd - tStart;
  const localCut = splitAtGlobalSec - clip.startSec;
  if (localCut <= 0.05 || localCut >= effDur - 0.05) return null;

  const cutInSource = tStart + localCut;
  const partA: MixerClipPlacement = {
    ...clip,
    id: `${clip.id}-a`,
    label: clip.label ? `${clip.label} (A)` : undefined,
    trimStartSec: tStart,
    trimEndSec: Number(cutInSource.toFixed(3)),
    fadeOutSec: Math.min(clip.fadeOutSec ?? 0.02, 0.04),
  };
  const partB: MixerClipPlacement = {
    ...clip,
    id: `${clip.id}-b`,
    label: clip.label ? `${clip.label} (B)` : undefined,
    startSec: Number(splitAtGlobalSec.toFixed(3)),
    trimStartSec: Number(cutInSource.toFixed(3)),
    trimEndSec: tEnd,
    fadeInSec: Math.min(clip.fadeInSec ?? 0.02, 0.04),
  };
  return [partA, partB];
}

/** Duplicates a clip right after its current end (or with explicit offset). */
export function duplicateMixerClip(
  clip: MixerClipPlacement,
  sampleRate = VOICE_SAMPLE_RATE,
  gapSec = 0.15
): MixerClipPlacement {
  const effDur = getClipEffectiveDurationSec(clip, sampleRate);
  return {
    ...clip,
    id: `${clip.id}-dup-${Math.random().toString(36).slice(2, 6)}`,
    label: clip.label ? `${clip.label} (copia)` : undefined,
    startSec: Number((clip.startSec + effDur + gapSec).toFixed(3)),
  };
}

function applySoftCompressor(sample: number, amount: number): number {
  if (amount <= 0.01) return sample;
  const threshold = 0.42 - amount * 0.18;
  const ratio = 1 + amount * 3.2;
  const a = Math.abs(sample);
  if (a <= threshold) return sample * (1 + amount * 0.18);
  const excess = a - threshold;
  const compressed = threshold + excess / ratio;
  const makeup = 1 + amount * 0.22;
  return (sample >= 0 ? compressed : -compressed) * makeup;
}

/**
 * Validates every clip placement against target duration so unfinished dialogues
 * are NEVER silently truncated.
 */
export function validateAudioMixerClips(
  clips: readonly MixerClipPlacement[],
  durationSec: number,
  sampleRate = VOICE_SAMPLE_RATE
): AudioMixerValidationReport {
  const clippedClips: AudioMixerClippedItem[] = [];
  const emptyClips: string[] = [];
  const invalidStartClips: string[] = [];
  const warnings: string[] = [];
  let requiredDurationSec = Math.max(0, durationSec);

  for (const clip of clips) {
    const effDur = getClipEffectiveDurationSec(clip, sampleRate);
    if (effDur <= 0) {
      emptyClips.push(clip.id);
      warnings.push(`Clip «${clip.id}» (${clip.trackId}) está vacío (0s).`);
      continue;
    }
    if (!Number.isFinite(clip.startSec) || clip.startSec < 0) {
      invalidStartClips.push(clip.id);
      warnings.push(`Clip «${clip.id}» tiene startSec inválido (${clip.startSec}).`);
      continue;
    }
    const endSec = clip.startSec + effDur;
    if (endSec > requiredDurationSec) {
      requiredDurationSec = Number(endSec.toFixed(3));
    }
    if (endSec > durationSec + 0.05) {
      const overflowSec = Number((endSec - durationSec).toFixed(3));
      clippedClips.push({
        clipId: clip.id,
        trackId: clip.trackId,
        startSec: Number(clip.startSec.toFixed(3)),
        clipEndSec: Number(endSec.toFixed(3)),
        overflowSec,
      });
      warnings.push(
        `Clip «${clip.id}» (${clip.trackId}) termina en ${endSec.toFixed(2)}s y excede ${durationSec.toFixed(2)}s por ${overflowSec.toFixed(2)}s.`
      );
    }
  }

  return {
    requiredDurationSec,
    clippedClips,
    emptyClips,
    invalidStartClips,
    warnings,
  };
}

/**
 * Mixes all 7 tracks into a single synchronized stereo master mix + downloadable WAV Blob.
 * Supports clip trimming, fades, volume automation, 3-band EQ, track & master compression,
 * auto-ducking of music during speech, spatial reverb, soft peak limiter, optional normalization,
 * and automatic bounds protection so unfinished dialogues are NEVER silently truncated.
 */
export function renderAudioMasterMix(params: {
  durationSec: number;
  sampleRate?: number;
  config: AudioMixerConfig;
  clips: readonly MixerClipPlacement[];
  /** When true (default), auto-expands duration if any dialogue/narration clip would be clipped */
  autoExpandForDialogues?: boolean;
}): RenderedMasterMix {
  const sr = params.sampleRate ?? VOICE_SAMPLE_RATE;
  const { config, clips } = params;
  const autoExpandForDialogues = params.autoExpandForDialogues !== false;

  const preCheck = validateAudioMixerClips(clips, params.durationSec, sr);
  let effectiveDurationSec = params.durationSec;

  if (autoExpandForDialogues) {
    for (const c of preCheck.clippedClips) {
      if (c.trackId === 'dialogos' || c.trackId === 'narracion') {
        effectiveDurationSec = Math.max(effectiveDurationSec, c.clipEndSec + 0.35);
      }
    }
  }

  const finalCheck = validateAudioMixerClips(clips, effectiveDurationSec, sr);
  const n = Math.max(1, Math.ceil(effectiveDurationSec * sr));

  const anySolo = AUDIO_TRACK_ORDER.some((id) => config.tracks[id].solo);
  const trackIsActive = (id: AudioTrackId) => {
    const t = config.tracks[id];
    if (anySolo) return t.solo && !t.muted;
    return !t.muted;
  };

  const masterL = new Float32Array(n);
  const masterR = new Float32Array(n);
  const musicL = new Float32Array(n);
  const musicR = new Float32Array(n);
  const reverbSendBuf = new Float32Array(n);
  const dialogueEnv = new Float32Array(n);

  // First pass: sum clips into their target buses with trim, automation, 3-band EQ, compression
  for (const clip of clips) {
    const track = config.tracks[clip.trackId];
    if (!track || !trackIsActive(clip.trackId)) continue;

    const srcL = clip.left ?? clip.mono;
    const srcR = clip.right ?? clip.mono;
    if (!srcL || !srcR) continue;

    const trimStartIdx = Math.max(0, Math.min(srcL.length, Math.floor((clip.trimStartSec ?? 0) * sr)));
    const trimEndIdx =
      typeof clip.trimEndSec === 'number'
        ? Math.max(trimStartIdx, Math.min(srcL.length, Math.floor(clip.trimEndSec * sr)))
        : srcL.length;
    const trimmedLen = trimEndIdx - trimStartIdx;
    if (trimmedLen <= 0) continue;

    const startIdx = Math.max(0, Math.floor(clip.startSec * sr));
    const len = Math.min(trimmedLen, n - startIdx);
    if (len <= 0) continue;

    const clipGain = (clip.gain ?? 1.0) * track.volume;
    const pan = clamp((clip.pan ?? 0) + track.pan, -1, 1);
    const panL = Math.cos(((pan + 1) * Math.PI) / 4);
    const panR = Math.sin(((pan + 1) * Math.PI) / 4);

    const fadeInN = Math.max(1, Math.floor((clip.fadeInSec ?? 0.008) * sr));
    const fadeOutN = Math.max(1, Math.floor((clip.fadeOutSec ?? 0.012) * sr));
    const sendAmt = track.reverbSend * config.warehouseReverbWet;

    const isMusic = clip.trackId === 'musica';
    const isDialogue = clip.trackId === 'dialogos' || clip.trackId === 'narracion';

    let lpL = 0;
    let lpR = 0;
    let hiLpL = 0;
    let hiLpR = 0;
    const warmth = clamp(track.eqWarmth, -1, 1);
    const eqLow = clamp(track.eqLow ?? 0, -1, 1);
    const eqMid = clamp(track.eqMid ?? 0, -1, 1);
    const eqHigh = clamp(track.eqHigh ?? 0, -1, 1);
    const compAmt = clamp(track.compressorAmount ?? 0, 0, 1);
    const hasClipAuto = Boolean(clip.automation && clip.automation.length > 0);
    const hasTrackAuto = Boolean(track.automation && track.automation.length > 0);

    for (let i = 0; i < len; i++) {
      let env = 1;
      if (i < fadeInN) env *= i / fadeInN;
      if (i > len - fadeOutN) env *= (len - i) / fadeOutN;

      if (hasClipAuto) {
        env *= sampleAutomationGain(clip.automation, i / sr);
      }
      if (hasTrackAuto) {
        env *= sampleAutomationGain(track.automation, (startIdx + i) / sr);
      }

      let sL = srcL[trimStartIdx + i]! * env * clipGain;
      let sR = srcR[trimStartIdx + i]! * env * clipGain;

      // 3-band EQ + warmth tilt
      if (
        Math.abs(warmth) > 0.02 ||
        Math.abs(eqLow) > 0.02 ||
        Math.abs(eqMid) > 0.02 ||
        Math.abs(eqHigh) > 0.02
      ) {
        lpL = lpL * 0.92 + sL * 0.08;
        lpR = lpR * 0.92 + sR * 0.08;
        hiLpL = hiLpL * 0.52 + sL * 0.48;
        hiLpR = hiLpR * 0.52 + sR * 0.48;
        const lowL = lpL;
        const lowR = lpR;
        const highL = sL - hiLpL;
        const highR = sR - hiLpR;
        const midL = sL - lowL - highL;
        const midR = sR - lowR - highR;
        sL =
          sL +
          lowL * (warmth * 0.45 + eqLow * 0.55) +
          midL * (eqMid * 0.45) +
          highL * (eqHigh * 0.55);
        sR =
          sR +
          lowR * (warmth * 0.45 + eqLow * 0.55) +
          midR * (eqMid * 0.45) +
          highR * (eqHigh * 0.55);
      }

      if (compAmt > 0.01) {
        sL = applySoftCompressor(sL, compAmt);
        sR = applySoftCompressor(sR, compAmt);
      }

      const outIdx = startIdx + i;
      const pL = sL * panL;
      const pR = sR * panR;

      if (isMusic) {
        musicL[outIdx] += pL;
        musicR[outIdx] += pR;
      } else {
        masterL[outIdx] += pL;
        masterR[outIdx] += pR;
      }

      if (sendAmt > 0.001) {
        reverbSendBuf[outIdx] += (pL + pR) * 0.5 * sendAmt;
      }
      if (isDialogue) {
        const mag = Math.max(Math.abs(pL), Math.abs(pR));
        if (mag > dialogueEnv[outIdx]!) dialogueEnv[outIdx] = mag;
      }
    }
  }

  // Smooth dialogue envelope to duck music naturally
  const smoothDuck = new Float32Array(n);
  if (config.autoDuckMusicOnDialogue && config.duckAmount > 0.01) {
    let env = 0;
    const attack = 1 - Math.exp(-1 / (0.025 * sr));
    const release = 1 - Math.exp(-1 / (0.28 * sr));
    for (let i = 0; i < n; i++) {
      const target = dialogueEnv[i]! > 0.028 ? 1 : 0;
      env += (target - env) * (target > env ? attack : release);
      smoothDuck[i] = env * clamp(config.duckAmount, 0, 0.85);
    }
  }

  // Multi-tap room reverb reflections
  const taps = [
    { delaySamples: Math.floor(0.031 * sr), gainL: 0.34, gainR: 0.24 },
    { delaySamples: Math.floor(0.059 * sr), gainL: 0.22, gainR: 0.32 },
    { delaySamples: Math.floor(0.097 * sr), gainL: 0.24, gainR: 0.18 },
    { delaySamples: Math.floor(0.148 * sr), gainL: 0.14, gainR: 0.19 },
    { delaySamples: Math.floor(0.215 * sr), gainL: 0.09, gainR: 0.11 },
  ];

  let peakLevel = 0;
  const masterGain = clamp(config.masterVolume, 0, 1.5);
  const masterComp = clamp(config.masterCompressor ?? 0, 0, 1);
  const fadeOutTailN = Math.floor(0.25 * sr);

  for (let i = 0; i < n; i++) {
    const duckMul = 1 - smoothDuck[i]!;
    let revL = 0;
    let revR = 0;
    if (config.warehouseReverbWet > 0.005) {
      for (let t = 0; t < taps.length; t++) {
        const tap = taps[t]!;
        const idx = i - tap.delaySamples;
        if (idx >= 0) {
          const rs = reverbSendBuf[idx]!;
          revL += rs * tap.gainL;
          revR += rs * tap.gainR;
        }
      }
    }

    const tailFade = i > n - fadeOutTailN ? (n - i) / Math.max(1, fadeOutTailN) : 1;
    let rawL = (masterL[i]! + musicL[i]! * duckMul + revL) * masterGain * tailFade;
    let rawR = (masterR[i]! + musicR[i]! * duckMul + revR) * masterGain * tailFade;

    if (masterComp > 0.01) {
      rawL = applySoftCompressor(rawL, masterComp * 0.6);
      rawR = applySoftCompressor(rawR, masterComp * 0.6);
    }

    const lim = (x: number) => {
      const a = Math.abs(x);
      if (a <= 0.86) return x;
      const excess = a - 0.86;
      const comp = 0.86 + 0.11 * Math.tanh(excess / 0.16);
      return x >= 0 ? comp : -comp;
    };

    const fL = lim(rawL);
    const fR = lim(rawR);
    masterL[i] = fL;
    masterR[i] = fR;
    const p = Math.max(Math.abs(fL), Math.abs(fR));
    if (p > peakLevel) peakLevel = p;
  }

  // Optional Peak Normalization (-0.6 dBFS ≈ 0.93)
  if (config.normalizeMaster && peakLevel > 0.002) {
    const normGain = Math.min(4.5, 0.93 / peakLevel);
    let newPeak = 0;
    for (let i = 0; i < n; i++) {
      masterL[i] = clamp(masterL[i]! * normGain, -0.98, 0.98);
      masterR[i] = clamp(masterR[i]! * normGain, -0.98, 0.98);
      const p = Math.max(Math.abs(masterL[i]!), Math.abs(masterR[i]!));
      if (p > newPeak) newPeak = p;
    }
    peakLevel = newPeak;
  }

  const wavBlob = encodePcmToWavBlob([masterL, masterR], sr);

  return {
    left: masterL,
    right: masterR,
    sampleRate: sr,
    durationSec: Number(effectiveDurationSec.toFixed(3)),
    peakLevel: Number(peakLevel.toFixed(3)),
    wavBlob,
    requiredDurationSec: finalCheck.requiredDurationSec,
    clippedClipIds: finalCheck.clippedClips.map((c) => c.clipId),
    warnings: finalCheck.warnings,
  };
}

/**
 * Renders an individual track stem as a stereo WAV (for professional DAW/ANIMA stem delivery).
 */
export function renderIndividualTrackStem(params: {
  trackId: AudioTrackId;
  durationSec: number;
  sampleRate?: number;
  config: AudioMixerConfig;
  clips: readonly MixerClipPlacement[];
}): RenderedMasterMix {
  const stemTracks = { ...params.config.tracks };
  for (const id of AUDIO_TRACK_ORDER) {
    stemTracks[id] = {
      ...params.config.tracks[id],
      muted: id !== params.trackId,
      solo: id === params.trackId,
    };
  }
  return renderAudioMasterMix({
    durationSec: params.durationSec,
    sampleRate: params.sampleRate,
    config: {
      ...params.config,
      autoDuckMusicOnDialogue: false,
      tracks: stemTracks,
    },
    clips: params.clips.filter((c) => c.trackId === params.trackId),
  });
}
