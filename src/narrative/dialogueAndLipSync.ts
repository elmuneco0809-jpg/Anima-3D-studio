import {
  clampFacial,
  type UniversalFacialState,
  type UniversalVisemeId,
} from '../facial/facialTypes';
import type { NarrativeExpressionId } from './humanPerformance';

// ─────────────────────────────────────────────────────────────────────────────
// 6 INDEPENDENT NARRATIVE AUDIO CHANNELS
// ─────────────────────────────────────────────────────────────────────────────
export type NarrativeAudioChannelId =
  | 'narracion'
  | 'dialogo_1'
  | 'dialogo_2'
  | 'ambiente'
  | 'musica'
  | 'efectos';

export interface NarrativeAudioChannelMeta {
  id: NarrativeAudioChannelId;
  label: string;
  shortLabel: string;
  defaultVolume: number;
  colorHex: string;
}

export const NARRATIVE_AUDIO_CHANNELS: readonly NarrativeAudioChannelMeta[] = [
  { id: 'narracion', label: 'Narración principal', shortLabel: 'Narración', defaultVolume: 1.0, colorHex: '#f59e0b' },
  { id: 'dialogo_1', label: 'Diálogo pista 1', shortLabel: 'Diálogo 1', defaultVolume: 1.0, colorHex: '#38bdf8' },
  { id: 'dialogo_2', label: 'Diálogo pista 2', shortLabel: 'Diálogo 2', defaultVolume: 1.0, colorHex: '#818cf8' },
  { id: 'ambiente', label: 'Sonido ambiental', shortLabel: 'Ambiente', defaultVolume: 0.45, colorHex: '#34d399' },
  { id: 'musica', label: 'Música original', shortLabel: 'Música', defaultVolume: 0.38, colorHex: '#c084fc' },
  { id: 'efectos', label: 'Efectos de sonido (SFX)', shortLabel: 'Efectos', defaultVolume: 0.72, colorHex: '#fb7185' },
];

/**
 * Strictly separates genuine phoneme/viseme cue-driven lip-sync from
 * amplitude-envelope approximation so the engine never misrepresents volume-only jaw motion.
 */
export type NarrativeLipSyncMode = 'visemas_fonemas' | 'amplitud_aproximada';

export const LIP_SYNC_MODE_LABELS: Record<
  NarrativeLipSyncMode,
  { label: string; badge: string; accuracyNotice: string }
> = {
  visemas_fonemas: {
    label: 'Visemas / Fonemas (pista importada o cues)',
    badge: 'Visemas / Fonemas',
    accuracyNotice:
      'Sincronización basada en tiempos explícitos de fonemas/visemas con apertura mandibular, redondeo labial y pausas.',
  },
  amplitud_aproximada: {
    label: 'Sincronización aproximada (amplitud de audio)',
    badge: 'Aproximada (amplitud)',
    accuracyNotice:
      'Modalidad de sincronización aproximada derivada de la envolvente de volumen del audio. No equivale a alineación fonética exacta.',
  },
};

export interface VisemeCuePoint {
  timeSec: number;
  durationSec: number;
  viseme: UniversalVisemeId;
  intensity: number;
}

export interface DialogueIntervention {
  id: string;
  channel: NarrativeAudioChannelId;
  characterId: string;
  interlocutorId?: string;
  startSec: number;
  durationSec: number;
  text: string;
  emotion: NarrativeExpressionId;
  lipSyncMode: NarrativeLipSyncMode;
  visemeCues: VisemeCuePoint[];
  amplitudeEnvelope20Hz?: number[];
  audioFileName?: string;
  intensity: number;
}

const VISEME_SHAPES: Record<UniversalVisemeId, Partial<UniversalFacialState>> = {
  silencio: { jawOpen: 0, mouthWidth: 0, lipRound: 0, lipPress: 0.1 },
  A: { jawOpen: 0.72, mouthWidth: 0.2, lipRound: 0.05, lowerLipDrop: 0.35 },
  E: { jawOpen: 0.44, mouthWidth: 0.56, lipRound: 0, upperLipLift: 0.14 },
  I: { jawOpen: 0.24, mouthWidth: 0.68, lipRound: 0, upperLipLift: 0.16 },
  O: { jawOpen: 0.52, mouthWidth: -0.22, lipRound: 0.78 },
  U: { jawOpen: 0.28, mouthWidth: -0.35, lipRound: 0.92 },
  MPB: { jawOpen: 0.02, mouthWidth: 0, lipRound: 0, lipPress: 0.85 },
  F: { jawOpen: 0.12, mouthWidth: 0.1, lipRound: 0, upperLipLift: 0.25 },
  L: { jawOpen: 0.34, mouthWidth: 0.18, tongueHeight: 0.72 },
  TDN: { jawOpen: 0.26, mouthWidth: 0.24, tongueHeight: 0.62 },
  SZ: { jawOpen: 0.16, mouthWidth: 0.42, lipPress: 0.15 },
  CH: { jawOpen: 0.24, mouthWidth: -0.1, lipRound: 0.45 },
  KGJ: { jawOpen: 0.38, mouthWidth: 0.08, tongueHeight: 0.28 },
  RR: { jawOpen: 0.32, mouthWidth: 0.12, tongueHeight: 0.55 },
  NY: { jawOpen: 0.28, mouthWidth: 0.32, tongueHeight: 0.68 },
};

export function buildSpanishVisemeCuesFromText(
  text: string,
  startOffsetSec: number,
  totalDurationSec: number
): VisemeCuePoint[] {
  const clean = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const tokens: UniversalVisemeId[] = [];
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === ' ' || ch === ',' || ch === '.' || ch === '?' || ch === '¿' || ch === '!' || ch === '¡') {
      if (tokens[tokens.length - 1] !== 'silencio') tokens.push('silencio');
      continue;
    }
    if (ch === 'a') tokens.push('A');
    else if (ch === 'e') tokens.push('E');
    else if (ch === 'i' || ch === 'y') tokens.push('I');
    else if (ch === 'o') tokens.push('O');
    else if (ch === 'u') tokens.push('U');
    else if (ch === 'm' || ch === 'p' || ch === 'b' || ch === 'v') tokens.push('MPB');
    else if (ch === 'f') tokens.push('F');
    else if (ch === 'l') tokens.push('L');
    else if (ch === 't' || ch === 'd' || ch === 'n') tokens.push('TDN');
    else if (ch === 's' || ch === 'z' || ch === 'c') tokens.push('SZ');
    else if (ch === 'r') tokens.push('RR');
    else if (ch === 'k' || ch === 'g' || ch === 'j' || ch === 'q') tokens.push('KGJ');
  }
  if (tokens.length === 0) return [{ timeSec: startOffsetSec, durationSec: totalDurationSec, viseme: 'silencio', intensity: 0 }];
  const step = Math.max(0.05, totalDurationSec / tokens.length);
  return tokens.map((viseme, idx) => ({
    timeSec: Number((startOffsetSec + idx * step).toFixed(3)),
    durationSec: Number(step.toFixed(3)),
    viseme,
    intensity: viseme === 'silencio' ? 0 : 0.85,
  }));
}

export function extractAmplitudeEnvelope20Hz(samples: Float32Array, sampleRate: number): number[] {
  const windowSize = Math.max(1, Math.floor(sampleRate / 20));
  const out: number[] = [];
  for (let i = 0; i < samples.length; i += windowSize) {
    let sumSq = 0;
    const end = Math.min(samples.length, i + windowSize);
    for (let j = i; j < end; j++) {
      sumSq += samples[j] * samples[j];
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - i));
    out.push(Number(clampFacial(rms * 3.2, 0, 1).toFixed(3)));
  }
  return out;
}

export interface EvaluatedDialoguePerformance {
  activeCue: DialogueIntervention | null;
  isSpeaking: boolean;
  isListening: boolean;
  activeViseme: UniversalVisemeId;
  lipSyncMode: NarrativeLipSyncMode | null;
  visemeOverlay: Partial<UniversalFacialState> | null;
  listenerReactionExpression: NarrativeExpressionId | null;
  listenerNodOffset: number;
}

export function evaluateDialogueForCharacterAtTime(
  interventions: readonly DialogueIntervention[],
  characterId: string,
  timeSec: number
): EvaluatedDialoguePerformance {
  for (const cue of interventions) {
    if (timeSec >= cue.startSec && timeSec <= cue.startSec + cue.durationSec) {
      const localT = timeSec - cue.startSec;
      if (cue.characterId === characterId) {
        if (cue.lipSyncMode === 'visemas_fonemas' && cue.visemeCues.length > 0) {
          let active = cue.visemeCues[0];
          for (const vc of cue.visemeCues) {
            if (localT >= vc.timeSec && localT <= vc.timeSec + vc.durationSec) {
              active = vc;
              break;
            }
          }
          const phase = clampFacial((localT - active.timeSec) / Math.max(0.03, active.durationSec), 0, 1);
          const env = Math.sin(phase * Math.PI);
          const scale = clampFacial(active.intensity * (0.35 + 0.65 * env) * cue.intensity, 0, 1.1);
          const shape = VISEME_SHAPES[active.viseme] ?? VISEME_SHAPES.silencio;
          return {
            activeCue: cue,
            isSpeaking: active.viseme !== 'silencio',
            isListening: false,
            activeViseme: active.viseme,
            lipSyncMode: 'visemas_fonemas',
            visemeOverlay: {
              jawOpen: (shape.jawOpen ?? 0) * scale,
              mouthWidth: (shape.mouthWidth ?? 0) * scale,
              lipRound: (shape.lipRound ?? 0) * scale,
              upperLipLift: (shape.upperLipLift ?? 0) * scale,
              lowerLipDrop: (shape.lowerLipDrop ?? 0) * scale,
              tongueHeight: (shape.tongueHeight ?? 0) * scale,
              lipPress: (shape.lipPress ?? 0) * scale,
            },
            listenerReactionExpression: null,
            listenerNodOffset: 0,
          };
        }

        const idx = Math.floor(localT * 20);
        const amp =
          cue.amplitudeEnvelope20Hz && cue.amplitudeEnvelope20Hz.length > 0
            ? cue.amplitudeEnvelope20Hz[Math.min(cue.amplitudeEnvelope20Hz.length - 1, Math.max(0, idx))]
            : Math.max(0, Math.sin(localT * 11) * 0.55 + 0.35);
        return {
          activeCue: cue,
          isSpeaking: amp > 0.08,
          isListening: false,
          activeViseme: amp > 0.45 ? 'A' : amp > 0.14 ? 'E' : 'silencio',
          lipSyncMode: 'amplitud_aproximada',
          visemeOverlay: {
            jawOpen: clampFacial(amp * 0.72 * cue.intensity, 0, 0.85),
            mouthWidth: amp * 0.14,
            lipRound: amp * 0.12,
          },
          listenerReactionExpression: null,
          listenerNodOffset: 0,
        };
      }

      if (cue.interlocutorId === characterId) {
        return {
          activeCue: cue,
          isSpeaking: false,
          isListening: true,
          activeViseme: 'silencio',
          lipSyncMode: null,
          visemeOverlay: null,
          listenerReactionExpression: cue.emotion === 'enojo' ? 'preocupacion' : 'preocupacion',
          listenerNodOffset: Math.sin(localT * 2.4) * 0.06,
        };
      }
    }
  }

  return {
    activeCue: null,
    isSpeaking: false,
    isListening: false,
    activeViseme: 'silencio',
    lipSyncMode: null,
    visemeOverlay: null,
    listenerReactionExpression: null,
    listenerNodOffset: 0,
  };
}

export function synthesizeDemoDialogueWav(params: {
  visemeCues: readonly VisemeCuePoint[];
  durationSec: number;
  basePitchHz: number;
  sampleRate?: number;
}): Uint8Array {
  const sampleRate = params.sampleRate ?? 22050;
  const numSamples = Math.max(1, Math.floor(params.durationSec * sampleRate));
  const pcm = new Int16Array(numSamples);

  const formantMap: Record<UniversalVisemeId, [number, number]> = {
    silencio: [0, 0],
    A: [730, 1090],
    E: [530, 1840],
    I: [300, 2290],
    O: [570, 840],
    U: [320, 870],
    MPB: [280, 700],
    F: [420, 1500],
    L: [380, 1250],
    TDN: [350, 1650],
    SZ: [480, 2400],
    CH: [440, 2100],
    KGJ: [360, 1300],
    RR: [400, 1380],
    NY: [340, 1950],
  };

  for (const cue of params.visemeCues) {
    if (cue.viseme === 'silencio') continue;
    const [f1, f2] = formantMap[cue.viseme] ?? [500, 1200];
    const startIdx = Math.max(0, Math.floor(cue.timeSec * sampleRate));
    const endIdx = Math.min(numSamples, Math.floor((cue.timeSec + cue.durationSec) * sampleRate));
    const span = Math.max(1, endIdx - startIdx);
    for (let i = startIdx; i < endIdx; i++) {
      const local = (i - startIdx) / span;
      const env = Math.sin(local * Math.PI);
      const t = i / sampleRate;
      const pitch = params.basePitchHz * (1 + 0.04 * Math.sin(t * 5));
      const sig =
        0.48 * Math.sin(2 * Math.PI * pitch * t) +
        0.32 * Math.sin(2 * Math.PI * f1 * t) +
        0.18 * Math.sin(2 * Math.PI * f2 * t);
      pcm[i] = Math.max(-32767, Math.min(32767, Math.round(sig * env * cue.intensity * 12000)));
    }
  }

  const dataByteLen = pcm.length * 2;
  const buf = new ArrayBuffer(44 + dataByteLen);
  const view = new DataView(buf);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLen, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataByteLen, true);
  for (let i = 0; i < pcm.length; i++) {
    view.setInt16(44 + i * 2, pcm[i], true);
  }
  return new Uint8Array(buf);
}
