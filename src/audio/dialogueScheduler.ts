/**
 * DIALOGUE ENGINE 2.1 — Authoritative Real-Audio Conversation Scheduler
 * Pedro Unified Studio · Production Patch 01.3
 *
 * Regla de oro permanente:
 * 1. Primero se sintetiza o carga el audio real de cada línea.
 * 2. Se mide su duración real exacta en segundos (`pcm.length / sampleRate`).
 *    NUNCA se estima la duración a partir de la longitud del texto.
 * 3. Cada turno consecutivo inicia en:
 *      nextStart = max(requestedStart, prevEnd + prevPause)
 *    salvo que el turno declare explícitamente `allowOverlap: true`.
 * 4. NUNCA se recorta ni se acelera artificialmente una voz para encajarla
 *    en una ventana fija; si la conversación necesita más tiempo, la duración
 *    requerida de la escena se expande limpiamente.
 * 5. Una sola tabla maestra (`DialogueSchedulePlan`) gobierna audio, visemas,
 *    actuación facial/corporal, subtítulos, cámaras y duración final.
 */

import type { AudioSubtitleCueRef } from './audioLibrary';
import type { VoiceEmotionId, VoiceVisemeCue } from './voiceEngine';

export interface DialogueScheduleInputItem {
  id: string;
  characterId: string;
  characterName: string;
  profileId?: string;
  text: string;
  emotion?: VoiceEmotionId;
  /** Real synthesized/loaded PCM samples (mono or stereo left channel) */
  audioPcm?: Float32Array | null;
  /** Sample rate of audioPcm */
  sampleRate: number;
  /** Fallback real duration when pcm is already measured externally */
  measuredDurationSec?: number;
  /** Desired earliest start time in seconds (optional) */
  requestedStartSec?: number;
  /** Natural breathing / dramatic pause after this line finishes */
  pauseAfterSec?: number;
  /** ONLY if explicitly true may this line intentionally overlap the previous line */
  allowOverlap?: boolean;
  /** Optional stereo pan (-1..+1) */
  pan?: number;
  /** Real viseme cues tied to this audio clip (local timestamps 0..realDurationSec) */
  visemes?: readonly VoiceVisemeCue[];
}

export interface ScheduledDialogueEntry {
  id: string;
  characterId: string;
  characterName: string;
  profileId?: string;
  text: string;
  cleanText: string;
  emotion?: VoiceEmotionId;
  requestedStartSec: number;
  startSec: number;
  endSec: number;
  realDurationSec: number;
  pauseAfterSec: number;
  allowOverlap: boolean;
  wasShifted: boolean;
  shiftDeltaSec: number;
  pan: number;
  visemes: readonly VoiceVisemeCue[];
  audioSamples: number;
  sampleRate: number;
  validAudio: boolean;
}

export interface DialogueOverlapIssue {
  firstId: string;
  firstCharacter: string;
  firstStartSec: number;
  firstEndSec: number;
  secondId: string;
  secondCharacter: string;
  secondStartSec: number;
  secondEndSec: number;
  overlapSec: number;
  intentional: boolean;
}

export interface DialogueSchedulePlan {
  entries: ScheduledDialogueEntry[];
  totalOverlapsPrevented: number;
  intentionalOverlaps: number;
  baseDurationSec: number;
  requiredDurationSec: number;
  expandedBySec: number;
  subtitleCues: AudioSubtitleCueRef[];
  visemeMap: Record<string, readonly VoiceVisemeCue[]>;
  overlaps: DialogueOverlapIssue[];
}

export function cleanDialogueDisplayText(text: string): string {
  // Elimina TODAS las etiquetas de dirección vocal ([pausa], [respiro], [risa], [suspiro], [duda]…)
  // y los asteriscos de énfasis de Voice Engine 2.0 (*palabra*), que nunca deben verse en subtítulos.
  return text
    .replace(/\[[^\]]{1,24}\]/g, '')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\*/g, '')
    .replace(/\s+([,.;:!?…])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function measureRealAudioDurationSec(
  audioPcm: Float32Array | null | undefined,
  sampleRate: number,
  fallbackDurationSec?: number
): { durationSec: number; validAudio: boolean; sampleCount: number } {
  if (audioPcm && audioPcm.length > 0 && sampleRate > 0) {
    // Full-sample finite check (tight typed-array loop catches every NaN/Infinity without spot-check blindspots)
    let valid = true;
    for (let i = 0; i < audioPcm.length; i++) {
      if (!Number.isFinite(audioPcm[i])) {
        valid = false;
        break;
      }
    }
    return {
      durationSec: Number((audioPcm.length / sampleRate).toFixed(3)),
      validAudio: valid,
      sampleCount: audioPcm.length,
    };
  }
  if (typeof fallbackDurationSec === 'number' && Number.isFinite(fallbackDurationSec) && fallbackDurationSec > 0) {
    return {
      durationSec: Number(fallbackDurationSec.toFixed(3)),
      validAudio: true,
      sampleCount: Math.round(fallbackDurationSec * Math.max(1, sampleRate)),
    };
  }
  return { durationSec: 0, validAudio: false, sampleCount: 0 };
}

/**
 * Detects ALL overlapping pairs in any dialogue timeline (distinguishing accidental vs intentional).
 */
export function detectDialogueOverlaps(
  entries: readonly Pick<
    ScheduledDialogueEntry,
    'id' | 'characterName' | 'startSec' | 'endSec' | 'allowOverlap'
  >[],
  toleranceSec = 0.015
): DialogueOverlapIssue[] {
  const issues: DialogueOverlapIssue[] = [];
  const ordered = [...entries].sort((a, b) => a.startSec - b.startSec);

  for (let i = 0; i < ordered.length; i++) {
    const a = ordered[i]!;
    for (let j = i + 1; j < ordered.length; j++) {
      const b = ordered[j]!;
      if (b.startSec >= a.endSec - toleranceSec) break;
      const overlap = Math.min(a.endSec, b.endSec) - b.startSec;
      if (overlap > toleranceSec) {
        issues.push({
          firstId: a.id,
          firstCharacter: a.characterName,
          firstStartSec: a.startSec,
          firstEndSec: a.endSec,
          secondId: b.id,
          secondCharacter: b.characterName,
          secondStartSec: b.startSec,
          secondEndSec: b.endSec,
          overlapSec: Number(overlap.toFixed(3)),
          intentional: Boolean(b.allowOverlap),
        });
      }
    }
  }

  return issues;
}

/**
 * Authoritative Dialogue Engine 2.1 conversation scheduler.
 * Guarantees zero accidental overlaps by basing every start/end strictly on real audio duration.
 */
export function scheduleDialogueConversation(
  items: readonly DialogueScheduleInputItem[],
  options?: {
    baseDurationSec?: number;
    defaultPauseSec?: number;
    minGapSec?: number;
    tailPaddingSec?: number;
    initialCursorSec?: number;
  }
): DialogueSchedulePlan {
  const baseDurationSec = Math.max(0, options?.baseDurationSec ?? 0);
  const defaultPauseSec = Math.max(0.12, options?.defaultPauseSec ?? 0.38);
  const minGapSec = Math.max(0.08, options?.minGapSec ?? 0.18);
  const tailPaddingSec = Math.max(0.4, options?.tailPaddingSec ?? 1.5);

  const entries: ScheduledDialogueEntry[] = [];
  const visemeMap: Record<string, readonly VoiceVisemeCue[]> = {};
  let cursorSec = Math.max(0, options?.initialCursorSec ?? 0);
  let totalOverlapsPrevented = 0;
  let intentionalOverlaps = 0;

  for (const item of items) {
    const measured = measureRealAudioDurationSec(
      item.audioPcm,
      item.sampleRate,
      item.measuredDurationSec
    );
    const realDurationSec = measured.durationSec;
    const pauseAfterSec =
      typeof item.pauseAfterSec === 'number' && Number.isFinite(item.pauseAfterSec)
        ? Math.max(minGapSec, item.pauseAfterSec)
        : defaultPauseSec;
    const allowOverlap = Boolean(item.allowOverlap);
    const requestedStartSec =
      typeof item.requestedStartSec === 'number' && Number.isFinite(item.requestedStartSec)
        ? Math.max(0, item.requestedStartSec)
        : cursorSec;

    let startSec: number;
    let wasShifted = false;
    let shiftDeltaSec = 0;

    if (allowOverlap) {
      startSec = requestedStartSec;
      if (requestedStartSec < cursorSec - 0.015) {
        intentionalOverlaps++;
      }
    } else if (requestedStartSec < cursorSec) {
      startSec = cursorSec;
      wasShifted = true;
      shiftDeltaSec = Number((startSec - requestedStartSec).toFixed(3));
      totalOverlapsPrevented++;
    } else {
      startSec = requestedStartSec;
    }

    const endSec = Number((startSec + realDurationSec).toFixed(3));
    const roundedStart = Number(startSec.toFixed(3));

    // Advance conversation cursor strictly from real end + natural pause
    const nextMinStart = Number((endSec + pauseAfterSec).toFixed(3));
    if (nextMinStart > cursorSec) {
      cursorSec = nextMinStart;
    }

    const entry: ScheduledDialogueEntry = {
      id: item.id,
      characterId: item.characterId,
      characterName: item.characterName,
      profileId: item.profileId,
      text: item.text,
      cleanText: cleanDialogueDisplayText(item.text),
      emotion: item.emotion,
      requestedStartSec: Number(requestedStartSec.toFixed(3)),
      startSec: roundedStart,
      endSec,
      realDurationSec,
      pauseAfterSec: Number(pauseAfterSec.toFixed(3)),
      allowOverlap,
      wasShifted,
      shiftDeltaSec,
      pan: typeof item.pan === 'number' ? Math.max(-1, Math.min(1, item.pan)) : 0,
      visemes: item.visemes ?? [],
      audioSamples: measured.sampleCount,
      sampleRate: item.sampleRate,
      validAudio: measured.validAudio,
    };

    entries.push(entry);
    visemeMap[item.id] = entry.visemes;
  }

  const maxSpeechEnd = entries.reduce((max, e) => Math.max(max, e.endSec), 0);
  const requiredDurationSec = Number(
    Math.max(baseDurationSec, maxSpeechEnd > 0 ? maxSpeechEnd + tailPaddingSec : baseDurationSec).toFixed(2)
  );
  const expandedBySec = Number(Math.max(0, requiredDurationSec - baseDurationSec).toFixed(2));

  const subtitleCues: AudioSubtitleCueRef[] = entries.map((e) => ({
    id: `sub-${e.id}`,
    speaker: e.characterName,
    text: e.cleanText,
    startSec: e.startSec,
    endSec: e.endSec,
  }));

  const overlaps = detectDialogueOverlaps(entries);

  return {
    entries,
    totalOverlapsPrevented,
    intentionalOverlaps,
    baseDurationSec,
    requiredDurationSec,
    expandedBySec,
    subtitleCues,
    visemeMap,
    overlaps,
  };
}

/**
 * Finds the active scheduled dialogue entry at `timeSec` (optionally filtered by characterId).
 */
export function findActiveScheduledDialogue(
  entries: readonly ScheduledDialogueEntry[],
  timeSec: number,
  characterId?: string
): ScheduledDialogueEntry | undefined {
  for (const e of entries) {
    if (characterId && e.characterId !== characterId) continue;
    if (timeSec >= e.startSec && timeSec <= e.endSec) return e;
  }
  return undefined;
}

/**
 * Cleanly maps a live playback time inside an expanded production `[0..effectiveDuration]`
 * onto the canonical visual staging timeline `[0..baseDuration]` so shots, lighting,
 * and music preserve pacing while dialogues play at 100% natural speed.
 */
export function mapExpandedTimeToBaseTimeline(
  timeSec: number,
  baseDurationSec: number,
  effectiveDurationSec: number
): number {
  if (effectiveDurationSec <= 0 || baseDurationSec <= 0) return Math.max(0, timeSec);
  if (Math.abs(effectiveDurationSec - baseDurationSec) < 0.05) {
    return Math.max(0, Math.min(baseDurationSec, timeSec));
  }
  const u = Math.max(0, Math.min(1, timeSec / effectiveDurationSec));
  return u * baseDurationSec;
}
