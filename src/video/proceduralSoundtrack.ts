import {
  encodeMonoPcmToWav,
  extractAudioEnvelope,
  type AudioEnvelopeTrack,
} from '../character/pedroAudioLipSync';

export const ARCHIVO_INSOLITO_SOUNDTRACK_DURATION_SEC = 15.0;
export const ARCHIVO_INSOLITO_SOUNDTRACK_LABEL =
  'Banda sonora · Archivo Insólito (15 s)';

export interface ProceduralSoundtrackBundle {
  samples: Float32Array;
  sampleRate: number;
  durationSec: number;
  wavBuffer: ArrayBuffer;
  envelope: AudioEnvelopeTrack;
  label: string;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function envWindow(t: number, start: number, attack: number, releaseStart: number, end: number): number {
  if (t <= start || t >= end) return 0;
  const fadeIn = smoothstep(start, start + Math.max(0.001, attack), t);
  const fadeOut = 1 - smoothstep(releaseStart, end, t);
  return fadeIn * fadeOut;
}

/**
 * Generates deterministic 15.0-second cinematic horror/mystery mono PCM audio
 * synchronized with the 5 shots of «Archivo Insólito: Misterio en El Último Tren»:
 *   0.0s –  3.0s · Toma 1: El Último Tren (deep F# drone, cold wind, distant steam whistle)
 *   3.0s –  6.2s · Toma 2: El Testigo (62 BPM heartbeat pulse, rail creak, tense shimmer)
 *   6.2s –  9.2s · Toma 3: La Aparición (sub-bass drop at 6.2s, spectral whisper & haunted bell)
 *   9.2s – 12.2s · Toma 4: El Estruendo (horror sting at 9.2s, procedural creature roar & riser)
 *  12.2s – 15.0s · Toma 5: Desaparición (haunting minor bell echoes, distant horn, smooth fade-out)
 */
export function generateArchivoInsolitoSamples(sampleRate = 22050): Float32Array {
  const sr = Math.max(8000, Math.round(sampleRate));
  const totalSamples = Math.round(ARCHIVO_INSOLITO_SOUNDTRACK_DURATION_SEC * sr);
  const samples = new Float32Array(totalSamples);

  // Deterministic xorshift32 noise generator for reproducible wind, steam, and roar grit
  let seed = 0x51a7c39d;
  const nextNoise = (): number => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return ((seed >>> 0) / 0xffffffff) * 2 - 1;
  };

  // One-pole low-pass and band-pass state variables
  let windLp = 0;
  let windLp2 = 0;
  let steamLp = 0;
  let steamHpPrev = 0;
  let roarLp = 0;
  let whisperLp1 = 0;
  let whisperLp2 = 0;

  // Running phases for pitch-gliding synths (keeps phase continuous with zero clicks)
  let dropPhase = 0;
  let roarPhase = 0;
  let riserPhase = 0;
  let creakPhase = 0;

  const twoPi = Math.PI * 2;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sr;
    const rawNoise = nextNoise();

    // Filtered wind bed (soft nocturnal breeze)
    windLp += 0.032 * (rawNoise - windLp);
    windLp2 += 0.015 * (windLp - windLp2);
    const windBed = windLp2 * (0.28 + 0.14 * Math.sin(twoPi * 0.17 * t));

    // Filtered steam / hiss band
    steamLp += 0.18 * (rawNoise - steamLp);
    const steamBand = steamLp - steamHpPrev * 0.92;
    steamHpPrev = steamLp;

    // ── Continuous atmospheric F# minor sub-drone (0.0s – 15.0s) ────────────
    const droneBreath = 0.78 + 0.22 * Math.sin(twoPi * 0.23 * t);
    const droneEnv = envWindow(t, 0.0, 0.55, 13.6, 15.0);
    const drone =
      (0.32 * Math.sin(twoPi * 46.25 * t) +
        0.18 * Math.sin(twoPi * 69.3 * t + 0.4) +
        0.11 * Math.sin(twoPi * 92.5 * t) +
        0.07 * Math.sin(twoPi * 138.59 * t) +
        0.06 * Math.sin(twoPi * 139.25 * t)) *
      droneBreath *
      droneEnv;

    let mix = drone + windBed * droneEnv;

    // ── TOMA 1 (0.0s – 3.0s): Distant minor steam whistle & train halt hiss ─
    if (t < 3.4) {
      const whistleEnv = envWindow(t, 0.42, 0.52, 1.95, 2.85);
      if (whistleEnv > 0) {
        const droop = 1 - 0.028 * smoothstep(1.3, 2.75, t);
        const vibrato = 1 + 0.004 * Math.sin(twoPi * 5.2 * t);
        const fBase = 369.99 * droop * vibrato; // F#4
        const whistleTone =
          0.42 * Math.sin(twoPi * fBase * t) +
          0.34 * Math.sin(twoPi * fBase * 1.1892 * t) + // A4 (minor 3rd)
          0.24 * Math.sin(twoPi * fBase * 1.4983 * t) + // C#5 (5th)
          0.09 * Math.sin(twoPi * fBase * 2.0 * t);
        mix += (whistleTone * 0.24 + steamBand * 0.09) * whistleEnv;
      }

      // Metallic steam brake release near the end of Shot 1
      const hissEnv = envWindow(t, 2.05, 0.14, 2.55, 3.05);
      if (hissEnv > 0) {
        mix += steamBand * 0.22 * hissEnv;
      }
    }

    // ── TOMA 2 (3.0s – 6.2s): Heartbeat pulse, rail creak & tense strings ───
    if (t >= 2.95 && t <= 6.35) {
      // 3 tense double heartbeats ("lub-dub")
      const beatStarts = [3.22, 4.18, 5.14];
      for (let b = 0; b < beatStarts.length; b++) {
        const bt = t - beatStarts[b];
        if (bt >= 0 && bt < 0.55) {
          // Lub
          if (bt < 0.22) {
            const e1 = Math.sin((bt / 0.22) * Math.PI) * Math.exp(-bt * 12);
            mix += 0.58 * e1 * Math.sin(twoPi * (68 - bt * 90) * bt);
          }
          // Dub
          const dt2 = bt - 0.2;
          if (dt2 >= 0 && dt2 < 0.26) {
            const e2 = Math.sin((dt2 / 0.26) * Math.PI) * Math.exp(-dt2 * 13);
            mix += 0.44 * e2 * Math.sin(twoPi * (56 - dt2 * 70) * dt2);
          }
        }
      }

      // Metallic rail creak around 4.35s – 5.45s
      const creakEnv = envWindow(t, 4.35, 0.18, 5.05, 5.48);
      if (creakEnv > 0) {
        const creakFreq = 490 + 185 * Math.sin(twoPi * 1.35 * (t - 4.35));
        creakPhase += (twoPi * creakFreq) / sr;
        const grit = 0.65 + 0.35 * Math.sin(twoPi * 31 * t);
        mix += Math.sin(creakPhase) * grit * 0.085 * creakEnv;
      }

      // Dissonant bowed shimmer swelling into Shot 3 cut
      const tensionEnv = envWindow(t, 3.3, 1.4, 6.05, 6.28);
      if (tensionEnv > 0) {
        const shimmer =
          0.52 * Math.sin(twoPi * 554.37 * t) + // C#5
          0.48 * Math.sin(twoPi * 587.33 * t); // D5 minor 2nd tension
        mix += shimmer * 0.11 * tensionEnv;
      }
    }

    // ── TOMA 3 (6.2s – 9.2s): Sub-bass drop impact, whisper & eerie bell ────
    if (t >= 6.18 && t <= 9.35) {
      const local3 = t - 6.2;
      if (local3 >= 0 && local3 < 1.55) {
        const dropFreq = 36 + 98 * Math.exp(-local3 * 5.4);
        dropPhase += (twoPi * dropFreq) / sr;
        const dropEnv =
          smoothstep(0, 0.018, local3) * Math.exp(-local3 * 2.15);
        mix += Math.sin(dropPhase) * 0.68 * dropEnv;
        // Subtle metallic impact transient
        if (local3 < 0.28) {
          mix += steamBand * 0.34 * Math.exp(-local3 * 16);
        }
      }

      // Spectral airy whisper sweep (6.5s – 8.95s)
      const whisperEnv = envWindow(t, 6.45, 0.55, 8.35, 9.1);
      if (whisperEnv > 0) {
        const cutoff = 0.12 + 0.14 * Math.sin(twoPi * 0.85 * (t - 6.45));
        whisperLp1 += cutoff * (rawNoise - whisperLp1);
        whisperLp2 += (cutoff * 0.5) * (whisperLp1 - whisperLp2);
        const whisperBand = whisperLp1 - whisperLp2;
        const mod = 0.55 + 0.45 * Math.sin(twoPi * 3.4 * t);
        mix += whisperBand * 0.48 * mod * whisperEnv;
      }

      // Hollow haunted chime harmonic at 7.15s
      const chimeT = t - 7.15;
      if (chimeT >= 0 && chimeT < 2.05) {
        const chimeEnv = smoothstep(0, 0.015, chimeT) * Math.exp(-chimeT * 1.9);
        const bell =
          0.55 * Math.sin(twoPi * 739.99 * chimeT) +
          0.3 * Math.sin(twoPi * 1108.73 * chimeT) +
          0.15 * Math.sin(twoPi * 1567.98 * chimeT);
        mix += bell * 0.16 * chimeEnv;
      }
    }

    // ── TOMA 4 (9.2s – 12.2s): Horror sting, creature roar & tension riser ──
    if (t >= 9.18 && t <= 12.35) {
      const local4 = t - 9.2;

      // Tritone horror sting right at cut (9.20s)
      if (local4 >= 0 && local4 < 1.15) {
        const stingEnv = smoothstep(0, 0.016, local4) * Math.exp(-local4 * 2.9);
        const sting =
          0.38 * Math.sin(twoPi * 185.0 * local4) + // F#3
          0.34 * Math.sin(twoPi * 261.63 * local4) + // C4 (tritone)
          0.24 * Math.sin(twoPi * 523.25 * local4) + // C5
          0.22 * Math.sin(twoPi * 554.37 * local4); // C#5 clash
        mix += sting * 0.36 * stingEnv;
      }

      // Guttural procedural creature roar (9.35s – 11.75s)
      const roarEnv = envWindow(t, 9.35, 0.24, 10.95, 11.75);
      if (roarEnv > 0) {
        const roarProg = (t - 9.35) / 2.4;
        const roarFreq = 104 - 46 * smoothstep(0, 1, roarProg);
        roarPhase += (twoPi * roarFreq) / sr;
        const growlMod = 0.62 + 0.38 * Math.sin(twoPi * (27 - 8 * roarProg) * t);
        roarLp += 0.22 * (rawNoise - roarLp);
        const vocal =
          Math.tanh(
            (Math.sin(roarPhase) +
              0.62 * Math.sin(roarPhase * 2.01) +
              0.45 * Math.sin(roarPhase * 3.03)) *
              1.65
          ) * growlMod;
        mix += (vocal * 0.36 + roarLp * 0.28) * roarEnv;
      }

      // High-tension riser building toward fade-to-black at 12.2s
      const riserEnv = envWindow(t, 10.65, 1.15, 12.02, 12.22);
      if (riserEnv > 0) {
        const rProg = Math.max(0, Math.min(1, (t - 10.65) / 1.55));
        const riserFreq = 185 + rProg * rProg * 680;
        riserPhase += (twoPi * riserFreq) / sr;
        mix += (Math.sin(riserPhase) * 0.16 + steamBand * 0.12) * riserEnv;
      }
    }

    // ── TOMA 5 (12.2s – 15.0s): Haunting minor bell echoes & distant horn ───
    if (t >= 12.15) {
      // Sparse F# minor reverberant bell notes
      const notes: readonly [number, number][] = [
        [12.32, 369.99], // F#4
        [13.02, 440.0], // A4
        [13.72, 277.18], // C#4
      ];
      for (let n = 0; n < notes.length; n++) {
        const [start, freq] = notes[n];
        const nt = t - start;
        if (nt >= 0 && nt < 2.4) {
          const nEnv = smoothstep(0, 0.018, nt) * Math.exp(-nt * 1.45);
          const noteWave =
            0.66 * Math.sin(twoPi * freq * nt) +
            0.22 * Math.sin(twoPi * freq * 2.0 * nt) +
            0.12 * Math.sin(twoPi * freq * 3.01 * nt);
          mix += noteWave * 0.21 * nEnv;
        }
      }

      // Faint ghostly distant locomotive horn fading into mist
      const ghostHornEnv = envWindow(t, 12.55, 0.55, 13.7, 14.65);
      if (ghostHornEnv > 0) {
        const horn =
          0.55 * Math.sin(twoPi * 185.0 * t) +
          0.45 * Math.sin(twoPi * 220.0 * t);
        mix += horn * 0.11 * ghostHornEnv;
      }
    }

    // Smooth global fade-in (0.0–0.18s) and clean fade-out to exact silence (14.15–15.0s)
    const masterFadeIn = smoothstep(0.0, 0.18, t);
    const masterFadeOut = 1 - smoothstep(14.15, ARCHIVO_INSOLITO_SOUNDTRACK_DURATION_SEC, t);
    const shaped = Math.tanh(mix * 1.08) * 0.88 * masterFadeIn * masterFadeOut;
    samples[i] = Number.isFinite(shaped) ? shaped : 0;
  }

  // Peak normalize defensively if peak exceeds 0.90
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > peak) peak = a;
  }
  if (peak > 0.9) {
    const scale = 0.9 / peak;
    for (let i = 0; i < samples.length; i++) {
      samples[i] *= scale;
    }
  }

  // Guarantee exact zero on final samples for click-free end
  const tailZero = Math.min(samples.length, 32);
  for (let i = samples.length - tailZero; i < samples.length; i++) {
    samples[i] = 0;
  }

  return samples;
}

/**
 * Generates the complete 15.0s procedural WAV + envelope bundle ready for live preview
 * and synchronized MP4/WebM export in Video Studio.
 */
export function generateArchivoInsolitoSoundtrack(
  sampleRate = 22050
): ProceduralSoundtrackBundle {
  const samples = generateArchivoInsolitoSamples(sampleRate);
  const wavBuffer = encodeMonoPcmToWav(samples, sampleRate);
  const envelope = extractAudioEnvelope(samples, sampleRate);
  return {
    samples,
    sampleRate,
    durationSec: samples.length / sampleRate,
    wavBuffer,
    envelope,
    label: ARCHIVO_INSOLITO_SOUNDTRACK_LABEL,
  };
}
