import { encodeMonoPcmToWav } from '../character/pedroAudioLipSync';
import {
  clampFacial,
  type AudioLipSyncSettings,
  type UniversalVisemeId,
  type VisemeMouthShape,
} from './facialTypes';
import { UNIVERSAL_VISEME_CATALOG } from './facialCatalog';

/**
 * Rich acoustic envelope extracted from mono PCM (MP3/WAV) for Mode A automatic lip-sync
 * and timeline waveform rendering.
 *
 * NOTE: Mode A is an acoustic energy/spectral approximation (NOT exact phonetic recognition).
 */
export interface RichAudioAnalysisTrack {
  frameRate: number;
  durationSec: number;
  /** Raw normalized RMS energy [0..1] before user noise gate */
  rawEnergy: Float32Array;
  /** Low-frequency formant/vowel energy proxy [0..1] (stronger for O/U/A) */
  lowEnergy: Float32Array;
  /** Mid-frequency energy proxy [0..1] (stronger for A/E) */
  midEnergy: Float32Array;
  /** High-frequency/sibilant proxy via zero-crossing rate [0..1] (stronger for S/Z/I/F) */
  highEnergy: Float32Array;
  /** Downsampled peak bins [0..1] for crisp timeline waveform drawing */
  waveformPeaks: Float32Array;
}

/**
 * Extracts multi-band acoustic features (RMS, low/mid/high spectral proxies, and waveform peaks)
 * purely in JS so it runs identically in browsers and Node unit tests.
 */
export function analyzeSpeechAudioPcm(
  samples: Float32Array,
  sampleRate: number,
  frameRate = 60,
  waveformBins = 240
): RichAudioAnalysisTrack {
  if (!samples.length || !Number.isFinite(sampleRate) || sampleRate <= 0) {
    return {
      frameRate,
      durationSec: 0,
      rawEnergy: new Float32Array(0),
      lowEnergy: new Float32Array(0),
      midEnergy: new Float32Array(0),
      highEnergy: new Float32Array(0),
      waveformPeaks: new Float32Array(0),
    };
  }

  const durationSec = samples.length / sampleRate;
  const frameCount = Math.max(1, Math.ceil(durationSec * frameRate));
  const samplesPerFrame = Math.max(1, Math.floor(sampleRate / frameRate));

  const rmsBuf = new Float32Array(frameCount);
  const lowBuf = new Float32Array(frameCount);
  const midBuf = new Float32Array(frameCount);
  const highBuf = new Float32Array(frameCount);

  let maxRms = 0;

  // Simple 1-pole low-pass filter (~650 Hz) to split low-vowel body vs mid/high articulation
  const rcLow = 1 / (2 * Math.PI * 650);
  const dt = 1 / sampleRate;
  const lpAlpha = dt / (rcLow + dt);
  // Second low-pass (~2200 Hz) to isolate mid-band formants vs high fricatives
  const rcMid = 1 / (2 * Math.PI * 2200);
  const midAlpha = dt / (rcMid + dt);

  let lpState = 0;
  let midState = 0;

  for (let f = 0; f < frameCount; f++) {
    const start = Math.min(samples.length - 1, Math.floor((f / frameRate) * sampleRate));
    const end = Math.min(samples.length, start + samplesPerFrame);
    const count = Math.max(1, end - start);

    let sumSq = 0;
    let sumLowSq = 0;
    let sumMidSq = 0;
    let zcr = 0;
    let prev = samples[start];

    for (let i = start; i < end; i++) {
      const s = samples[i];
      sumSq += s * s;
      lpState += lpAlpha * (s - lpState);
      midState += midAlpha * (s - midState);
      const midBand = midState - lpState;
      sumLowSq += lpState * lpState;
      sumMidSq += midBand * midBand;
      if ((s >= 0 && prev < 0) || (s < 0 && prev >= 0)) {
        zcr++;
      }
      prev = s;
    }

    const rms = Math.sqrt(sumSq / count);
    rmsBuf[f] = rms;
    if (rms > maxRms) maxRms = rms;

    const lowRms = Math.sqrt(sumLowSq / count);
    const midRms = Math.sqrt(sumMidSq / count);
    const denom = Math.max(rms, 1e-5);
    lowBuf[f] = clampFacial(lowRms / denom, 0, 1);
    midBuf[f] = clampFacial((midRms / denom) * 1.45, 0, 1);
    highBuf[f] = clampFacial((zcr / count) * 4.4, 0, 1);
  }

  const rawEnergy = new Float32Array(frameCount);
  if (maxRms >= 1e-4) {
    const normRef = Math.max(maxRms * 0.86, 0.015);
    for (let f = 0; f < frameCount; f++) {
      rawEnergy[f] = clampFacial(rmsBuf[f] / normRef, 0, 1);
    }
  }

  // Downsampled waveform peaks for UI timeline rendering
  const binCount = Math.max(24, Math.min(480, waveformBins));
  const waveformPeaks = new Float32Array(binCount);
  const samplesPerBin = Math.max(1, Math.floor(samples.length / binCount));
  let peakMax = 0.001;
  for (let b = 0; b < binCount; b++) {
    const s0 = b * samplesPerBin;
    const s1 = Math.min(samples.length, s0 + samplesPerBin);
    let localPeak = 0;
    for (let i = s0; i < s1; i++) {
      const a = Math.abs(samples[i]);
      if (a > localPeak) localPeak = a;
    }
    waveformPeaks[b] = localPeak;
    if (localPeak > peakMax) peakMax = localPeak;
  }
  for (let b = 0; b < binCount; b++) {
    waveformPeaks[b] = clampFacial(waveformPeaks[b] / peakMax, 0, 1);
  }

  return {
    frameRate,
    durationSec,
    rawEnergy,
    lowEnergy: lowBuf,
    midEnergy: midBuf,
    highEnergy: highBuf,
    waveformPeaks,
  };
}

/**
 * Deterministic (scrub-safe!) evaluation of Mode A automatic audio lip-sync at ANY timestamp `timeSec`.
 * Uses a short local temporal smoothing window around `timeSec` controlled by `settings.responseSpeed`
 * so scrubbing manually to any instant renders the exact same smooth mouth shape as live playback!
 */
export function evaluateAcousticLipSyncAtTime(
  track: RichAudioAnalysisTrack | null,
  timeSec: number,
  settings: AudioLipSyncSettings
): { active: boolean; level: number; visemeHint: UniversalVisemeId; shape: VisemeMouthShape } {
  const silentShape = UNIVERSAL_VISEME_CATALOG.silencio.shape;
  if (!track || track.rawEnergy.length === 0 || !Number.isFinite(timeSec)) {
    return { active: false, level: 0, visemeHint: 'silencio', shape: { ...silentShape } };
  }
  if (timeSec < 0 || timeSec > track.durationSec) {
    return { active: false, level: 0, visemeHint: 'silencio', shape: { ...silentShape } };
  }

  const gate = clampFacial(settings.noiseGate, 0.005, 0.45);
  const sensitivity = clampFacial(settings.sensitivity, 0.25, 2.5);
  const intensity = clampFacial(settings.intensity, 0.1, 1.8);
  const speed = clampFacial(settings.responseSpeed, 0.25, 2.4);

  // Temporal smoothing radius in frames (faster responseSpeed = narrower window)
  const radiusFrames = Math.max(1, Math.round((4.5 / speed) * (track.frameRate / 60)));
  const centerIdx = Math.floor(timeSec * track.frameRate);

  let wSum = 0;
  let energySum = 0;
  let lowSum = 0;
  let midSum = 0;
  let highSum = 0;

  for (let d = -radiusFrames; d <= radiusFrames; d++) {
    const idx = centerIdx + d;
    if (idx < 0 || idx >= track.rawEnergy.length) continue;
    // Asymmetric kernel: slightly heavier on recent past for natural attack/release
    const normDist = d / (radiusFrames + 0.5);
    const w = Math.exp(-normDist * normDist * 2.2) * (d <= 0 ? 1.15 : 0.85);
    wSum += w;
    energySum += track.rawEnergy[idx] * w;
    lowSum += track.lowEnergy[idx] * w;
    midSum += track.midEnergy[idx] * w;
    highSum += track.highEnergy[idx] * w;
  }

  if (wSum <= 0) {
    return { active: false, level: 0, visemeHint: 'silencio', shape: { ...silentShape } };
  }

  const rawE = energySum / wSum;
  if (rawE <= gate) {
    return { active: false, level: 0, visemeHint: 'silencio', shape: { ...silentShape } };
  }

  const above = (rawE - gate) / Math.max(0.05, 1 - gate);
  const shapedEnergy = clampFacial(Math.pow(above * sensitivity, 0.78), 0, 1);
  const low = lowSum / wSum;
  const mid = midSum / wSum;
  const high = highSum / wSum;

  // Approximate acoustic shape from spectral bands (clearly heuristic, not exact phonemes)
  let visemeHint: UniversalVisemeId = 'A';
  let jawOpen = shapedEnergy * 0.86 * intensity;
  let mouthWidth = 0;
  let lipRound = 0;
  let upperLipLift = shapedEnergy * 0.28 * intensity;
  let lowerLipDrop = shapedEnergy * 0.24 * intensity;
  let tongueHeight = 0.12 * shapedEnergy;
  let tongueOut = 0;
  let lipPress = 0;

  if (high > 0.56 && (shapedEnergy < 0.72 || high > 0.74)) {
    // High zero-crossing + fricative/sibilant energy -> sibilant / fricative (S/Z/F)
    visemeHint = high > 0.72 ? 'SZ' : 'F';
    jawOpen = Math.min(0.28, jawOpen * 0.52);
    mouthWidth = 0.48 * shapedEnergy * intensity;
    upperLipLift = 0.3 * shapedEnergy;
    tongueHeight = 0.45 * shapedEnergy;
  } else if (low > 0.76 && mid < 0.45) {
    // Low formant heavy -> rounded O/U cadence
    visemeHint = shapedEnergy > 0.45 ? 'O' : 'U';
    jawOpen = Math.min(0.68, jawOpen * 0.74);
    mouthWidth = -0.58 * shapedEnergy * intensity;
    lipRound = clampFacial(0.78 * shapedEnergy * intensity, 0, 1);
  } else if (mid > 0.52 && high > 0.34) {
    // Bright mid-high formant -> wide E/I cadence
    visemeHint = shapedEnergy > 0.5 ? 'E' : 'I';
    jawOpen = Math.min(0.54, jawOpen * 0.65);
    mouthWidth = clampFacial(0.58 * shapedEnergy * intensity, -1, 1);
    tongueHeight = 0.36 * shapedEnergy;
  } else {
    // Full open vowel cadence (A)
    visemeHint = 'A';
    mouthWidth = 0.14 * shapedEnergy;
    lipRound = 0.1 * shapedEnergy;
  }

  return {
    active: true,
    level: shapedEnergy,
    visemeHint,
    shape: {
      jawOpen: clampFacial(jawOpen, 0, 1),
      mouthWidth: clampFacial(mouthWidth, -1, 1),
      lipRound: clampFacial(lipRound, 0, 1),
      upperLipLift: clampFacial(upperLipLift, -0.35, 1),
      lowerLipDrop: clampFacial(lowerLipDrop, -0.35, 1),
      tongueHeight: clampFacial(tongueHeight, 0, 1),
      tongueOut: clampFacial(tongueOut, 0, 1),
      lipPress: clampFacial(lipPress, 0, 1),
    },
  };
}

/**
 * Generates clean synthetic test speech PCM + WAV matching a character's viseme timeline
 * (explicitly tagged as "Audio sintético de prueba" in the UI).
 * Uses distinct fundamental pitch per character (e.g. deeper for Daniel/Pedro, brighter for Elena/Leo).
 */
export function generateSyntheticDemoSpeechWav(
  visemes: readonly { timeSec: number; durationSec: number; viseme: UniversalVisemeId }[],
  durationSec: number,
  options: { basePitchHz?: number; sampleRate?: number } = {}
): { samples: Float32Array; sampleRate: number; wavBuffer: ArrayBuffer; analysis: RichAudioAnalysisTrack } {
  const sampleRate = options.sampleRate ?? 22050;
  const basePitch = options.basePitchHz ?? 148;
  const totalSamples = Math.max(1, Math.floor(Math.max(0.5, durationSec) * sampleRate));
  const samples = new Float32Array(totalSamples);

  const formantMap: Record<UniversalVisemeId, { f1: number; f2: number; gain: number; noise: number }> = {
    silencio: { f1: 0, f2: 0, gain: 0, noise: 0 },
    A: { f1: 740, f2: 1220, gain: 0.92, noise: 0.02 },
    E: { f1: 520, f2: 1850, gain: 0.86, noise: 0.03 },
    I: { f1: 320, f2: 2250, gain: 0.78, noise: 0.05 },
    O: { f1: 480, f2: 880, gain: 0.88, noise: 0.02 },
    U: { f1: 340, f2: 720, gain: 0.76, noise: 0.02 },
    MPB: { f1: 280, f2: 700, gain: 0.25, noise: 0.02 },
    F: { f1: 420, f2: 2600, gain: 0.34, noise: 0.24 },
    L: { f1: 380, f2: 1350, gain: 0.62, noise: 0.03 },
    TDN: { f1: 360, f2: 1650, gain: 0.48, noise: 0.08 },
    SZ: { f1: 480, f2: 3100, gain: 0.42, noise: 0.32 },
    CH: { f1: 450, f2: 2400, gain: 0.54, noise: 0.22 },
    KGJ: { f1: 520, f2: 1400, gain: 0.58, noise: 0.1 },
    RR: { f1: 440, f2: 1550, gain: 0.64, noise: 0.08 },
    NY: { f1: 360, f2: 1900, gain: 0.6, noise: 0.04 },
  };

  let noiseSeed = 1337;
  const nextNoise = () => {
    noiseSeed = (noiseSeed * 16807) % 2147483647;
    return (noiseSeed / 2147483647) * 2 - 1;
  };

  for (let idx = 0; idx < visemes.length; idx++) {
    const seg = visemes[idx];
    const spec = formantMap[seg.viseme];
    if (!spec || spec.gain <= 0) continue;

    const s0 = Math.max(0, Math.floor(seg.timeSec * sampleRate));
    const s1 = Math.min(totalSamples, Math.floor((seg.timeSec + seg.durationSec) * sampleRate));
    const len = Math.max(1, s1 - s0);
    const contourPitch = basePitch * (0.94 + 0.14 * Math.sin((idx / Math.max(1, visemes.length)) * Math.PI));

    for (let i = s0; i < s1; i++) {
      const u = (i - s0) / len;
      const t = i / sampleRate;
      const env = Math.pow(Math.sin(u * Math.PI), 0.55) * spec.gain;
      const f0 = contourPitch * (1 + 0.025 * Math.sin(u * Math.PI));
      const voice =
        0.48 * Math.sin(2 * Math.PI * f0 * t) +
        0.26 * Math.sin(2 * Math.PI * spec.f1 * t) +
        0.16 * Math.sin(2 * Math.PI * spec.f2 * t) +
        spec.noise * nextNoise();
      samples[i] = clampFacial(samples[i] + voice * env * 0.62, -0.92, 0.92);
    }
  }

  const wavBuffer = encodeMonoPcmToWav(samples, sampleRate);
  const analysis = analyzeSpeechAudioPcm(samples, sampleRate);
  return { samples, sampleRate, wavBuffer, analysis };
}

/**
 * Helper to encode an ArrayBuffer to base64 cleanly in both Browser and Node.
 */
export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToArrayBuffer(b64: string): ArrayBuffer {
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(b64, 'base64');
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}
