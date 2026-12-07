import type { SubtitleCaption, SubtitlePresetId, SubtitleSpeaker } from './types';
import { createCaptionFromText } from './parsers';

export interface LocalModelOption {
  id: string;
  name: string;
  approxDownloadMb: number;
  mobileSafe: boolean;
  notes: string;
}

/**
 * On-demand local speech model catalog.
 * ZERO model weights are bundled in the app or ZIP — users download only if they opt in.
 */
export const ON_DEMAND_LOCAL_MODELS: readonly LocalModelOption[] = [
  {
    id: 'web_speech_native',
    name: 'Dictado nativo del navegador (Web Speech API)',
    approxDownloadMb: 0,
    mobileSafe: true,
    notes: 'Sin descarga extra. Captura voz en vivo y genera subtítulos en tiempo real.',
  },
  {
    id: 'whisper_tiny_q4',
    name: 'Whisper Tiny Multilingüe (cuantizado ~42 MB)',
    approxDownloadMb: 42,
    mobileSafe: true,
    notes: 'Descarga bajo demanda vía WebAssembly/ONNX; apto para móviles modernos con ≥3 GB RAM.',
  },
  {
    id: 'whisper_base_q4',
    name: 'Whisper Base Español/Multilingüe (~78 MB)',
    approxDownloadMb: 78,
    mobileSafe: false,
    notes: 'Mayor precisión; recomendado en escritorio o dispositivos con ≥4 GB RAM (puede resultar pesado en iPhone 11).',
  },
];

export interface SpeechRecognitionSupport {
  hasWebSpeechApi: boolean;
  hasWebGpu: boolean;
  hasWasmSimd: boolean;
  deviceMemoryGb: number | null;
  recommendedMode: 'web_speech_native' | 'import_or_manual';
}

export function detectTranscriptionCapabilities(): SpeechRecognitionSupport {
  if (typeof window === 'undefined') {
    return {
      hasWebSpeechApi: false,
      hasWebGpu: false,
      hasWasmSimd: false,
      deviceMemoryGb: null,
      recommendedMode: 'import_or_manual',
    };
  }
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  const hasWebSpeechApi = Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  const hasWebGpu = typeof (navigator as unknown as { gpu?: unknown }).gpu !== 'undefined';
  const hasWasmSimd = typeof WebAssembly !== 'undefined';
  const deviceMemoryGb =
    typeof (navigator as unknown as { deviceMemory?: number }).deviceMemory === 'number'
      ? (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? null
      : null;

  return {
    hasWebSpeechApi,
    hasWebGpu,
    hasWasmSimd,
    deviceMemoryGb,
    recommendedMode: hasWebSpeechApi ? 'web_speech_native' : 'import_or_manual',
  };
}

export interface LiveDictationController {
  stop: () => void;
}

/**
 * Starts real local browser Web Speech API dictation, creating timed subtitle captions
 * aligned to the current playback time cursor.
 */
export function startLocalWebSpeechDictation(params: {
  lang?: string;
  getCurrentTimeSec: () => number;
  speakerId: string;
  speakers: readonly SubtitleSpeaker[];
  presetId: SubtitlePresetId;
  onCaptionCaptured: (caption: SubtitleCaption) => void;
  onInterimText?: (text: string) => void;
  onError?: (message: string) => void;
  onEnded?: () => void;
}): LiveDictationController | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) {
    params.onError?.(
      'Este navegador no incluye Web Speech API local. Usa importación SRT/VTT/JSON o subtítulos manuales.'
    );
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = params.lang ?? 'es-MX';
  recognition.continuous = true;
  recognition.interimResults = true;

  let phraseStartSec = params.getCurrentTimeSec();

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const res = event.results[i];
      const transcript = res[0]?.transcript?.trim() ?? '';
      if (!transcript) continue;
      if (res.isFinal) {
        const endSec = Math.max(phraseStartSec + 0.8, params.getCurrentTimeSec());
        const caption = createCaptionFromText({
          text: transcript,
          startSec: phraseStartSec,
          endSec,
          speakerId: params.speakerId,
          presetId: params.presetId,
          timingSource: 'estimated_from_phrase',
          speakers: params.speakers,
        });
        params.onCaptionCaptured(caption);
        phraseStartSec = endSec + 0.1;
      } else {
        interim += `${transcript} `;
      }
    }
    params.onInterimText?.(interim.trim());
  };

  recognition.onerror = (ev) => {
    params.onError?.(`Dictado local detenido (${ev.error ?? 'sin permiso de micrófono'}).`);
  };

  recognition.onend = () => {
    params.onEnded?.();
  };

  try {
    recognition.start();
  } catch (err) {
    params.onError?.(err instanceof Error ? err.message : 'No se pudo iniciar el micrófono.');
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    },
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0?: { transcript?: string } }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

/**
 * Decodes real audio peaks from any imported video/audio URL or File for the timeline waveform.
 */
export async function extractAudioWaveform(
  srcUrl: string,
  bucketCount = 240
): Promise<number[]> {
  if (typeof window === 'undefined' || !srcUrl) {
    return buildFallbackSilentWaveform(bucketCount);
  }
  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return buildFallbackSilentWaveform(bucketCount);

  const ctx = new AudioCtx();
  try {
    const resp = await fetch(srcUrl);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const arrayBuf = await resp.arrayBuffer();
    const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
    const channelData = audioBuf.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(channelData.length / bucketCount));
    const peaks: number[] = [];
    let maxPeak = 0.001;

    for (let i = 0; i < bucketCount; i += 1) {
      const start = i * blockSize;
      const end = Math.min(channelData.length, start + blockSize);
      let peak = 0;
      const step = Math.max(1, Math.floor((end - start) / 64));
      for (let j = start; j < end; j += step) {
        const v = Math.abs(channelData[j]);
        if (v > peak) peak = v;
      }
      peaks.push(peak);
      if (peak > maxPeak) maxPeak = peak;
    }

    return peaks.map((p) => Number(Math.min(1, p / maxPeak).toFixed(3)));
  } catch {
    return buildFallbackSilentWaveform(bucketCount);
  } finally {
    void ctx.close();
  }
}

export function buildFallbackSilentWaveform(bucketCount = 240): number[] {
  return Array.from({ length: bucketCount }, () => 0.08);
}
