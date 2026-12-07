import type { AudioLipSyncSample } from './pedroFaceRig';

export interface AudioEnvelopeTrack {
  /** Envelope sample rate in Hz (default 60 Hz) */
  frameRate: number;
  /** Duration of the audio clip in seconds */
  durationSec: number;
  /** Normalized speech amplitude [0..1] per frame after noise gating */
  amplitudes: Float32Array;
  /** Normalized spectral brightness (zero-crossing proxy) [0..1] per frame for subtle lip shaping */
  brightness: Float32Array;
}

export interface EnvelopeExtractionOptions {
  frameRate?: number;
  /** Noise floor below which frames snap cleanly to 0 (silence) */
  silenceThreshold?: number;
}

export interface JawEnvelopeSmootherState {
  jawOpen: number;
  lipStretch: number;
  lipRound: number;
}

export function createInitialJawSmootherState(): JawEnvelopeSmootherState {
  return {
    jawOpen: 0,
    lipStretch: 0,
    lipRound: 0,
  };
}

/**
 * Extracts a clean, noise-gated speech amplitude & brightness envelope from mono PCM samples.
 * Runs 100% in the browser (and cleanly in Node unit tests without DOM APIs).
 */
export function extractAudioEnvelope(
  samples: Float32Array,
  sampleRate: number,
  options: EnvelopeExtractionOptions = {}
): AudioEnvelopeTrack {
  const frameRate = options.frameRate ?? 60;
  const silenceThreshold = options.silenceThreshold ?? 0.04;

  if (!samples.length || !Number.isFinite(sampleRate) || sampleRate <= 0) {
    return {
      frameRate,
      durationSec: 0,
      amplitudes: new Float32Array(0),
      brightness: new Float32Array(0),
    };
  }

  const durationSec = samples.length / sampleRate;
  const frameCount = Math.max(1, Math.ceil(durationSec * frameRate));
  const samplesPerFrame = Math.max(1, Math.floor(sampleRate / frameRate));

  const rawRms = new Float32Array(frameCount);
  const rawZcr = new Float32Array(frameCount);
  let maxRms = 0;

  for (let f = 0; f < frameCount; f++) {
    const start = Math.min(samples.length - 1, Math.floor((f / frameRate) * sampleRate));
    const end = Math.min(samples.length, start + samplesPerFrame);
    const count = Math.max(1, end - start);

    let sumSq = 0;
    let zeroCrossings = 0;
    let prev = samples[start];
    for (let i = start; i < end; i++) {
      const s = samples[i];
      sumSq += s * s;
      if ((s >= 0 && prev < 0) || (s < 0 && prev >= 0)) {
        zeroCrossings++;
      }
      prev = s;
    }

    const rms = Math.sqrt(sumSq / count);
    rawRms[f] = rms;
    if (rms > maxRms) maxRms = rms;
    rawZcr[f] = Math.min(1, (zeroCrossings / count) * 4.5);
  }

  const amplitudes = new Float32Array(frameCount);
  const brightness = new Float32Array(frameCount);

  // Guard against completely silent clips
  if (maxRms < 1e-4) {
    return { frameRate, durationSec, amplitudes, brightness };
  }

  // Normalize against active speech level (use 95% of peak so loud spikes don't crush normal words)
  const normRef = Math.max(maxRms * 0.86, 0.02);

  for (let f = 0; f < frameCount; f++) {
    const normalized = rawRms[f] / normRef;
    if (normalized <= silenceThreshold) {
      amplitudes[f] = 0;
      brightness[f] = 0;
    } else {
      const above = (normalized - silenceThreshold) / (1 - silenceThreshold);
      // Soft knee curve for natural cartoon mouth motion
      amplitudes[f] = Math.min(1, Math.pow(Math.max(0, above), 0.72));
      brightness[f] = rawZcr[f];
    }
  }

  return { frameRate, durationSec, amplitudes, brightness };
}

/**
 * Samples the precomputed envelope track at any playback timestamp (seconds)
 * with linear interpolation between frames. Returns 0 outside clip bounds.
 */
export function sampleAudioEnvelopeAtTime(
  track: AudioEnvelopeTrack | null,
  timeSec: number
): { amplitude: number; brightness: number } {
  if (!track || track.amplitudes.length === 0 || !Number.isFinite(timeSec)) {
    return { amplitude: 0, brightness: 0 };
  }
  if (timeSec < 0 || timeSec >= track.durationSec) {
    return { amplitude: 0, brightness: 0 };
  }

  const exactFrame = timeSec * track.frameRate;
  const idx0 = Math.floor(exactFrame);
  const idx1 = Math.min(track.amplitudes.length - 1, idx0 + 1);
  const frac = Math.max(0, Math.min(1, exactFrame - idx0));

  const amplitude =
    track.amplitudes[idx0] * (1 - frac) + track.amplitudes[idx1] * frac;
  const brightness =
    track.brightness[idx0] * (1 - frac) + track.brightness[idx1] * frac;

  return { amplitude, brightness };
}

/**
 * Advances the smoothed jaw/lip state for audio lip-sync.
 * Uses faster attack when opening on speech and clean smooth release during pauses,
 * when paused, or when the audio finishes — eliminating jitter/chatter completely.
 */
export function stepAudioLipSync(
  prev: JawEnvelopeSmootherState,
  track: AudioEnvelopeTrack | null,
  timeSec: number,
  isPlaying: boolean,
  mouthIntensity: number,
  dtSec: number
): { state: JawEnvelopeSmootherState; sample: AudioLipSyncSample } {
  const safeDt = Math.max(0, Math.min(0.2, dtSec));
  const safeIntensity = Math.max(0, Math.min(1.5, mouthIntensity));

  let targetJaw = 0;
  let targetStretch = 0;
  let targetRound = 0;

  if (isPlaying && track) {
    const raw = sampleAudioEnvelopeAtTime(track, timeSec);
    if (raw.amplitude > 0.01) {
      targetJaw = Math.min(1, raw.amplitude * safeIntensity);
      // Subtle speech vowel nuance: brighter consonants/vowels stretch slightly, warmer vowels round slightly
      const vowelBalance = (raw.brightness - 0.38) * 1.1;
      targetStretch = Math.max(-0.32, Math.min(0.32, vowelBalance * 0.45 * targetJaw));
      targetRound = Math.max(0, Math.min(0.42, (0.42 - raw.brightness) * 0.85 * targetJaw));
    }
  }

  // Asymmetric smoothing: responsive opening on speech, crisp smooth release on pauses/stop
  const jawLambda = targetJaw > prev.jawOpen ? 28 : isPlaying ? 18 : 24;
  const shapeLambda = 14;

  const jawAlpha = 1 - Math.exp(-jawLambda * safeDt);
  const shapeAlpha = 1 - Math.exp(-shapeLambda * safeDt);

  let nextJaw = prev.jawOpen + (targetJaw - prev.jawOpen) * jawAlpha;
  let nextStretch = prev.lipStretch + (targetStretch - prev.lipStretch) * shapeAlpha;
  let nextRound = prev.lipRound + (targetRound - prev.lipRound) * shapeAlpha;

  // Snap cleanly to exact zero at rest so mouth closes completely
  if (targetJaw === 0 && nextJaw < 0.008) nextJaw = 0;
  if (Math.abs(targetStretch - nextStretch) < 0.004 && targetStretch === 0) nextStretch = 0;
  if (targetRound === 0 && nextRound < 0.006) nextRound = 0;

  const nextState: JawEnvelopeSmootherState = {
    jawOpen: nextJaw,
    lipStretch: nextStretch,
    lipRound: nextRound,
  };

  return {
    state: nextState,
    sample: {
      jawOpen: nextJaw,
      lipStretch: nextStretch,
      lipRound: nextRound,
      // Keep audio sample active while playing OR while smoothly settling back down to rest
      active: isPlaying || nextJaw > 0,
    },
  };
}

/**
 * Mixes multi-channel AudioBuffer into a single mono Float32Array for envelope extraction.
 */
export function mixAudioBufferToMono(audioBuffer: AudioBuffer): Float32Array {
  const channels = audioBuffer.numberOfChannels;
  const length = audioBuffer.length;
  const mono = new Float32Array(length);
  if (channels <= 0 || length === 0) return mono;

  for (let c = 0; c < channels; c++) {
    const data = audioBuffer.getChannelData(c);
    for (let i = 0; i < length; i++) {
      mono[i] += data[i] / channels;
    }
  }
  return mono;
}

export interface DemoSpeechSegment {
  startSec: number;
  endSec: number;
  /** Fundamental pitch (Hz) */
  pitchHz: number;
  /** Primary vowel formant (Hz) */
  formantHz: number;
  /** Peak amplitude [0..1] */
  gain: number;
}

/**
 * Rhythmic syllable timings modeled on the empathetic Spanish phrase:
 * «Sabemos... lo frustrante... que puede ser.»
 * Includes clear deliberate silent pauses (0.45 s - 0.55 s) and a 0.70 s silent tail
 * so speech vs silence and end-of-phrase mouth closure are unmistakably visible.
 */
export const DEMO_PHRASE_LABEL = 'Sabemos lo frustrante que puede ser';
export const DEMO_PHRASE_DURATION_SEC = 4.6;

export const DEMO_SPEECH_SEGMENTS: readonly DemoSpeechSegment[] = [
  // "Sa - be - mos"
  { startSec: 0.22, endSec: 0.40, pitchHz: 136, formantHz: 720, gain: 0.82 },
  { startSec: 0.44, endSec: 0.64, pitchHz: 144, formantHz: 540, gain: 0.90 },
  { startSec: 0.68, endSec: 0.88, pitchHz: 132, formantHz: 460, gain: 0.72 },
  // --- Clear silent pause #1: 0.88 s .. 1.38 s (0.50 s silence) ---
  // "lo frus - tran - te"
  { startSec: 1.38, endSec: 1.54, pitchHz: 134, formantHz: 480, gain: 0.68 },
  { startSec: 1.58, endSec: 1.78, pitchHz: 146, formantHz: 410, gain: 0.84 },
  { startSec: 1.82, endSec: 2.08, pitchHz: 152, formantHz: 760, gain: 0.98 },
  { startSec: 2.12, endSec: 2.30, pitchHz: 138, formantHz: 560, gain: 0.74 },
  // --- Clear silent pause #2: 2.30 s .. 2.84 s (0.54 s silence) ---
  // "que pue - de ser"
  { startSec: 2.84, endSec: 3.00, pitchHz: 140, formantHz: 580, gain: 0.72 },
  { startSec: 3.04, endSec: 3.26, pitchHz: 148, formantHz: 520, gain: 0.92 },
  { startSec: 3.30, endSec: 3.48, pitchHz: 136, formantHz: 540, gain: 0.78 },
  { startSec: 3.54, endSec: 3.84, pitchHz: 126, formantHz: 620, gain: 0.86 },
  // --- Clean silent ending tail: 3.84 s .. 4.60 s (0.76 s silence so mouth closes smoothly) ---
];

/**
 * Generates clean 16-bit mono PCM samples for the built-in pause-rich speech test phrase.
 * Pure JS, zero external files or network calls.
 */
export function generateDemoSpeechSamples(sampleRate = 22050): Float32Array {
  const totalSamples = Math.floor(DEMO_PHRASE_DURATION_SEC * sampleRate);
  const samples = new Float32Array(totalSamples);

  for (const seg of DEMO_SPEECH_SEGMENTS) {
    const startIdx = Math.max(0, Math.floor(seg.startSec * sampleRate));
    const endIdx = Math.min(totalSamples, Math.floor(seg.endSec * sampleRate));
    const len = Math.max(1, endIdx - startIdx);

    for (let i = startIdx; i < endIdx; i++) {
      const localT = (i - startIdx) / len;
      const t = i / sampleRate;
      // Smooth raised-cosine syllable envelope with natural vocal sustain (zero clicks)
      const env = Math.sin(localT * Math.PI);
      const shapedEnv = Math.pow(env, 0.52) * seg.gain;

      // Warm stylized voice harmonics (fundamental + formant resonance)
      const f0 = seg.pitchHz * (1 + 0.03 * Math.sin(localT * Math.PI));
      const baseWave =
        0.52 * Math.sin(2 * Math.PI * f0 * t) +
        0.28 * Math.sin(2 * Math.PI * f0 * 2 * t) +
        0.20 * Math.sin(2 * Math.PI * seg.formantHz * t);

      samples[i] = Math.max(-0.95, Math.min(0.95, baseWave * shapedEnv * 0.75));
    }
  }

  return samples;
}

/**
 * Encodes mono Float32 PCM samples into a standard PCM 16-bit WAV ArrayBuffer
 * so HTMLAudioElement can play, pause, scrub, and end identically to an uploaded WAV/MP3.
 */
export function encodeMonoPcmToWav(samples: Float32Array, sampleRate = 22050): ArrayBuffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return buffer;
}
