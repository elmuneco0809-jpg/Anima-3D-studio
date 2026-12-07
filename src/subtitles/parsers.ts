import {
  ANIMA_SUBTITLE_SCHEMA_VERSION,
  type CaptionEmotionTag,
  type SubtitleCaption,
  type SubtitlePresetId,
  type SubtitleProject,
  type SubtitleSpeaker,
  type SubtitleTimingSource,
  type SubtitleWord,
} from './types';
import { applyPresetToCaption, createDefaultSpeakers, getSubtitlePreset } from './presets';

let idCounter = 1;
export function nextSubtitleId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`;
}

/**
 * Estimates per-word timings from a phrase interval using weighted character lengths.
 * Always flags timingSource = 'estimated_from_phrase' so estimated alignment is NEVER
 * misrepresented as true word-level speech recognition.
 */
export function buildWordsFromPhrase(
  text: string,
  startSec: number,
  endSec: number,
  timingSource: SubtitleTimingSource = 'estimated_from_phrase'
): SubtitleWord[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const tokens = cleaned.split(' ');
  const safeStart = Math.max(0, startSec);
  const safeEnd = Math.max(safeStart + 0.12, endSec);
  const totalDur = safeEnd - safeStart;

  const weights = tokens.map((tok) => {
    const core = tok.replace(/[¿?¡!.,;:…"'()]/g, '');
    const pauseBonus = /[.,;:…?!]$/.test(tok) ? 1.8 : 0;
    return Math.max(1.2, core.length + pauseBonus);
  });
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || tokens.length;

  let cursor = safeStart;
  return tokens.map((tok, i) => {
    const share = (weights[i] / totalWeight) * totalDur;
    const wStart = Number(cursor.toFixed(3));
    const wEnd =
      i === tokens.length - 1
        ? Number(safeEnd.toFixed(3))
        : Number(Math.min(safeEnd, cursor + share).toFixed(3));
    cursor += share;
    return {
      id: nextSubtitleId('w'),
      text: tok,
      startSec: wStart,
      endSec: Math.max(wStart + 0.04, wEnd),
      timingSource,
      emphasis: 0,
    };
  });
}

export function detectSpeakerPrefix(
  rawText: string,
  speakers: readonly SubtitleSpeaker[]
): { speakerId: string; text: string; isThought: boolean } {
  const trimmed = rawText.trim();
  const stripThoughtWrap = (s: string): { text: string; isThought: boolean } => {
    const t = s.trim();
    const wrapped =
      (t.startsWith('(') && t.endsWith(')')) ||
      (t.startsWith('[') && t.endsWith(']'));
    return {
      text: wrapped ? t.slice(1, -1).trim() : t,
      isThought: wrapped,
    };
  };

  const outer = stripThoughtWrap(trimmed);
  const match = outer.text.match(/^([A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 _-]{2,22}):\s*(.+)$/);
  if (match) {
    const label = match[1].trim().toLowerCase();
    const inner = stripThoughtWrap(match[2]);
    const found = speakers.find(
      (s) => s.name.toLowerCase() === label || s.id.toLowerCase() === label
    );
    if (found) {
      return {
        speakerId: found.id,
        text: inner.text,
        isThought: outer.isThought || inner.isThought,
      };
    }
  }
  return {
    speakerId: speakers[0]?.id ?? 'narrador',
    text: outer.text,
    isThought: outer.isThought,
  };
}

export function createCaptionFromText(params: {
  text: string;
  startSec: number;
  endSec: number;
  presetId?: SubtitlePresetId;
  speakerId?: string;
  isInternalThought?: boolean;
  emotionTag?: CaptionEmotionTag;
  timingSource?: SubtitleTimingSource;
  words?: SubtitleWord[];
  speakers?: readonly SubtitleSpeaker[];
  sceneTag?: string;
}): SubtitleCaption {
  const speakers = params.speakers ?? createDefaultSpeakers();
  const presetId = params.presetId ?? 'documental_cinematografico';
  const preset = getSubtitlePreset(presetId);
  const timingSource: SubtitleTimingSource =
    params.timingSource ??
    (params.words && params.words.length > 0 ? params.words[0].timingSource : 'estimated_from_phrase');

  const words =
    params.words && params.words.length > 0
      ? params.words
      : buildWordsFromPhrase(params.text, params.startSec, params.endSec, timingSource);

  const base: SubtitleCaption = {
    id: nextSubtitleId('cap'),
    startSec: Number(Math.max(0, params.startSec).toFixed(3)),
    endSec: Number(Math.max(params.startSec + 0.15, params.endSec).toFixed(3)),
    text: words.map((w) => w.text).join(' '),
    words,
    timingSource,
    speakerId: params.speakerId ?? speakers[0]?.id ?? 'narrador',
    isInternalThought: Boolean(params.isInternalThought),
    presetId,
    positionPreset: preset.positionPreset,
    posX: preset.posX,
    posY: preset.posY,
    maxWidthPct: preset.maxWidthPct,
    style: { ...preset.style },
    animation: { ...preset.animation },
    keyframes: [],
    trackingPoints: [],
    sceneTag: params.sceneTag,
    emotionTag: params.emotionTag ?? 'neutral',
  };

  return applyPresetToCaption(base, presetId, speakers);
}

function parseTimestampSec(raw: string): number {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return parts[0] ?? 0;
}

export function formatSrtTime(sec: number): string {
  const clamped = Math.max(0, sec);
  const totalMs = Math.round(clamped * 1000);
  const h = Math.floor(totalMs / 3_600_000);
  const m = Math.floor((totalMs % 3_600_000) / 60_000);
  const s = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function formatVttTime(sec: number): string {
  return formatSrtTime(sec).replace(',', '.');
}

function formatAssTime(sec: number): string {
  const clamped = Math.max(0, sec);
  const totalCs = Math.round(clamped * 100);
  const h = Math.floor(totalCs / 360_000);
  const m = Math.floor((totalCs % 360_000) / 6_000);
  const s = Math.floor((totalCs % 6_000) / 100);
  const cs = totalCs % 100;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function hexToAssColor(hex: string, alpha = 1): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean.padEnd(6, 'F').slice(0, 6);
  const r = full.slice(0, 2).toUpperCase();
  const g = full.slice(2, 4).toUpperCase();
  const b = full.slice(4, 6).toUpperCase();
  const aByte = Math.round((1 - Math.max(0, Math.min(1, alpha))) * 255)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
  return `&H${aByte}${b}${g}${r}`;
}

export function parseSRT(
  content: string,
  speakers: readonly SubtitleSpeaker[] = createDefaultSpeakers(),
  presetId: SubtitlePresetId = 'documental_cinematografico'
): SubtitleCaption[] {
  const normalized = content.replace(/\r\n/g, '\n').replace(/^\uFEFF/, '').trim();
  if (!normalized) return [];
  const blocks = normalized.split(/\n{2,}/);
  const captions: SubtitleCaption[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) continue;

    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx < 0) continue;

    const [startRaw, endRaw] = lines[timeLineIdx].split('-->').map((s) => s.trim().split(/\s+/)[0]);
    const startSec = parseTimestampSec(startRaw);
    const endSec = parseTimestampSec(endRaw);
    const rawText = lines
      .slice(timeLineIdx + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .trim();
    if (!rawText) continue;

    const detected = detectSpeakerPrefix(rawText, speakers);
    captions.push(
      createCaptionFromText({
        text: detected.text,
        startSec,
        endSec,
        speakerId: detected.speakerId,
        isInternalThought: detected.isThought,
        presetId,
        timingSource: 'estimated_from_phrase',
        speakers,
      })
    );
  }
  return captions;
}

export function parseVTT(
  content: string,
  speakers: readonly SubtitleSpeaker[] = createDefaultSpeakers(),
  presetId: SubtitlePresetId = 'documental_cinematografico'
): SubtitleCaption[] {
  const cleaned = content
    .replace(/\r\n/g, '\n')
    .replace(/^\uFEFF/, '')
    .replace(/^WEBVTT[^\n]*\n*/i, '')
    .trim();
  return parseSRT(cleaned, speakers, presetId);
}

export function parseASS(
  content: string,
  speakers: readonly SubtitleSpeaker[] = createDefaultSpeakers(),
  presetId: SubtitlePresetId = 'documental_cinematografico'
): SubtitleCaption[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const captions: SubtitleCaption[] = [];

  for (const line of lines) {
    if (!line.startsWith('Dialogue:')) continue;
    const payload = line.slice('Dialogue:'.length).trim();
    const fields: string[] = [];
    let current = '';
    for (let i = 0; i < payload.length; i += 1) {
      if (payload[i] === ',' && fields.length < 9) {
        fields.push(current);
        current = '';
      } else {
        current += payload[i];
      }
    }
    fields.push(current);
    if (fields.length < 10) continue;

    const startSec = parseTimestampSec(fields[1]);
    const endSec = parseTimestampSec(fields[2]);
    const actorField = fields[4]?.trim() ?? '';
    const rawText = fields[9]
      .replace(/\{[^}]*\}/g, '')
      .replace(/\\N/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!rawText) continue;

    const actorSpeaker = speakers.find(
      (s) => s.name.toLowerCase() === actorField.toLowerCase() || s.id === actorField.toLowerCase()
    );
    const detected = detectSpeakerPrefix(rawText, speakers);
    captions.push(
      createCaptionFromText({
        text: detected.text,
        startSec,
        endSec,
        speakerId: actorSpeaker?.id ?? detected.speakerId,
        isInternalThought: detected.isThought,
        presetId,
        timingSource: 'estimated_from_phrase',
        speakers,
      })
    );
  }
  return captions;
}

export function parseTXT(
  content: string,
  speakers: readonly SubtitleSpeaker[] = createDefaultSpeakers(),
  presetId: SubtitlePresetId = 'documental_cinematografico',
  defaultDurationPerLineSec = 3.0
): SubtitleCaption[] {
  const lines = content
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  let cursor = 0;
  return lines.map((line) => {
    const detected = detectSpeakerPrefix(line, speakers);
    const wordCount = Math.max(1, detected.text.split(/\s+/).length);
    const dur = Math.max(1.4, Math.min(5.5, (wordCount / 3.1) * 1.15 || defaultDurationPerLineSec));
    const startSec = cursor;
    const endSec = cursor + dur;
    cursor = endSec + 0.15;
    return createCaptionFromText({
      text: detected.text,
      startSec,
      endSec,
      speakerId: detected.speakerId,
      isInternalThought: detected.isThought,
      presetId,
      timingSource: 'estimated_from_phrase',
      speakers,
    });
  });
}

interface RawWordToken {
  word?: string;
  text?: string;
  start?: number;
  end?: number;
  startSec?: number;
  endSec?: number;
}

interface RawSegmentToken {
  text?: string;
  start?: number;
  end?: number;
  startSec?: number;
  endSec?: number;
  speaker?: string;
  speakerId?: string;
  words?: RawWordToken[];
}

/**
 * Parses Gemini, Whisper verbose_json, word-array JSON, or AnimaSubtitle project captions.
 * Preserves true word-level timestamps as timingSource = 'real_word'.
 */
export function parseTranscriptJSON(
  jsonText: string,
  speakers: readonly SubtitleSpeaker[] = createDefaultSpeakers(),
  presetId: SubtitlePresetId = 'documental_cinematografico'
): SubtitleCaption[] {
  const parsed = JSON.parse(jsonText) as unknown;
  if (!parsed || typeof parsed !== 'object') return [];

  const obj = parsed as Record<string, unknown>;

  // Full .animaSubtitle.json project
  if (obj.schemaVersion === ANIMA_SUBTITLE_SCHEMA_VERSION && Array.isArray(obj.captions)) {
    return obj.captions as SubtitleCaption[];
  }

  // Segments / captions / items array (Whisper verbose_json, Gemini, custom JSON)
  const rawSegments = Array.isArray(parsed)
    ? (parsed as RawSegmentToken[])
    : Array.isArray(obj.segments)
      ? (obj.segments as RawSegmentToken[])
      : Array.isArray(obj.captions)
        ? (obj.captions as RawSegmentToken[])
        : null;

  if (rawSegments) {
    // Check if top-level array is actually word tokens (no nested words and short 1-word items)
    const looksLikeFlatWordList =
      rawSegments.length > 0 &&
      rawSegments.every(
        (item) =>
          typeof (item as RawWordToken).word === 'string' &&
          !Array.isArray(item.words)
      );

    if (looksLikeFlatWordList) {
      return groupWordTokensIntoCaptions(rawSegments as RawWordToken[], speakers, presetId);
    }

    const result: SubtitleCaption[] = [];
    for (const seg of rawSegments) {
      const startSec = Number(seg.startSec ?? seg.start ?? 0);
      const endSec = Number(seg.endSec ?? seg.end ?? startSec + 2.5);

      if (Array.isArray(seg.words) && seg.words.length > 0) {
        const realWords: SubtitleWord[] = seg.words
          .map((w) => {
            const wText = String(w.word ?? w.text ?? '').trim();
            const wStart = Number(w.startSec ?? w.start ?? startSec);
            const wEnd = Number(w.endSec ?? w.end ?? wStart + 0.2);
            return {
              id: nextSubtitleId('w'),
              text: wText,
              startSec: Number(Math.max(0, wStart).toFixed(3)),
              endSec: Number(Math.max(wStart + 0.04, wEnd).toFixed(3)),
              timingSource: 'real_word' as const,
              emphasis: 0,
            };
          })
          .filter((w) => w.text.length > 0);

        if (realWords.length > 0) {
          const joined = realWords.map((w) => w.text).join(' ');
          const detected = detectSpeakerPrefix(joined, speakers);
          const matchedSpeaker =
            speakers.find(
              (s) =>
                s.id === seg.speakerId ||
                s.name.toLowerCase() === String(seg.speaker ?? '').toLowerCase()
            )?.id ?? detected.speakerId;

          result.push(
            createCaptionFromText({
              text: joined,
              startSec: realWords[0].startSec,
              endSec: realWords[realWords.length - 1].endSec,
              speakerId: matchedSpeaker,
              isInternalThought: detected.isThought,
              presetId,
              timingSource: 'real_word',
              words: realWords,
              speakers,
            })
          );
          continue;
        }
      }

      const rawText = String(seg.text ?? '').trim();
      if (!rawText) continue;
      const detected = detectSpeakerPrefix(rawText, speakers);
      const matchedSpeaker =
        speakers.find(
          (s) =>
            s.id === seg.speakerId ||
            s.name.toLowerCase() === String(seg.speaker ?? '').toLowerCase()
        )?.id ?? detected.speakerId;

      result.push(
        createCaptionFromText({
          text: detected.text,
          startSec,
          endSec,
          speakerId: matchedSpeaker,
          isInternalThought: detected.isThought,
          presetId,
          timingSource: 'estimated_from_phrase',
          speakers,
        })
      );
    }
    return result;
  }

  // Whisper/Gemini top-level { words: [...] }
  if (Array.isArray(obj.words)) {
    return groupWordTokensIntoCaptions(obj.words as RawWordToken[], speakers, presetId);
  }

  return [];
}

function groupWordTokensIntoCaptions(
  tokens: RawWordToken[],
  speakers: readonly SubtitleSpeaker[],
  presetId: SubtitlePresetId,
  maxWordsPerCaption = 6
): SubtitleCaption[] {
  const words: SubtitleWord[] = tokens
    .map((w) => {
      const text = String(w.word ?? w.text ?? '').trim();
      const startSec = Number(w.startSec ?? w.start ?? 0);
      const endSec = Number(w.endSec ?? w.end ?? startSec + 0.25);
      return {
        id: nextSubtitleId('w'),
        text,
        startSec: Number(Math.max(0, startSec).toFixed(3)),
        endSec: Number(Math.max(startSec + 0.04, endSec).toFixed(3)),
        timingSource: 'real_word' as const,
        emphasis: 0,
      };
    })
    .filter((w) => w.text.length > 0);

  const captions: SubtitleCaption[] = [];
  let bucket: SubtitleWord[] = [];

  const flush = () => {
    if (bucket.length === 0) return;
    captions.push(
      createCaptionFromText({
        text: bucket.map((w) => w.text).join(' '),
        startSec: bucket[0].startSec,
        endSec: bucket[bucket.length - 1].endSec,
        presetId,
        timingSource: 'real_word',
        words: bucket,
        speakers,
      })
    );
    bucket = [];
  };

  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    const prev = bucket[bucket.length - 1];
    const bigGap = prev && w.startSec - prev.endSec > 0.65;
    if (bigGap) flush();
    bucket.push(w);
    const endsSentence = /[.?!…]$/.test(w.text);
    if (bucket.length >= maxWordsPerCaption || endsSentence) {
      flush();
    }
  }
  flush();
  return captions;
}

export function detectAndParseTranscript(
  content: string,
  fileName = 'transcript.srt',
  speakers: readonly SubtitleSpeaker[] = createDefaultSpeakers(),
  presetId: SubtitlePresetId = 'documental_cinematografico'
): { format: 'srt' | 'vtt' | 'ass' | 'json' | 'txt'; captions: SubtitleCaption[] } {
  const lower = fileName.toLowerCase();
  const trimmed = content.trim();

  if (
    lower.endsWith('.ass') ||
    lower.endsWith('.ssa') ||
    trimmed.includes('[Events]') ||
    trimmed.startsWith('[Script Info]')
  ) {
    return { format: 'ass', captions: parseASS(trimmed, speakers, presetId) };
  }
  if (lower.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return { format: 'json', captions: parseTranscriptJSON(trimmed, speakers, presetId) };
  }
  if (lower.endsWith('.vtt') || /^WEBVTT/i.test(trimmed)) {
    return { format: 'vtt', captions: parseVTT(trimmed, speakers, presetId) };
  }
  if (lower.endsWith('.srt') || /\d{2}:\d{2}:\d{2},\d{3}\s*-->/.test(trimmed)) {
    return { format: 'srt', captions: parseSRT(trimmed, speakers, presetId) };
  }
  return { format: 'txt', captions: parseTXT(trimmed, speakers, presetId) };
}

export function exportToSRT(captions: readonly SubtitleCaption[]): string {
  const sorted = [...captions].sort((a, b) => a.startSec - b.startSec);
  return sorted
    .map((cap, idx) => {
      const text = cap.words.map((w) => w.text).join(' ').trim() || cap.text;
      return `${idx + 1}\n${formatSrtTime(cap.startSec)} --> ${formatSrtTime(cap.endSec)}\n${text}`;
    })
    .join('\n\n')
    .concat('\n');
}

export function exportToVTT(captions: readonly SubtitleCaption[]): string {
  const sorted = [...captions].sort((a, b) => a.startSec - b.startSec);
  const body = sorted
    .map((cap, idx) => {
      const text = cap.words.map((w) => w.text).join(' ').trim() || cap.text;
      return `${idx + 1}\n${formatVttTime(cap.startSec)} --> ${formatVttTime(cap.endSec)}\n${text}`;
    })
    .join('\n\n');
  return `WEBVTT\n\n${body}\n`;
}

export function exportToASS(project: SubtitleProject): string {
  const w = project.resolutionWidth;
  const h = project.resolutionHeight;
  const header = [
    '[Script Info]',
    `Title: ${project.title}`,
    'ScriptType: v4.00+',
    `PlayResX: ${w}`,
    `PlayResY: ${h}`,
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    ...project.speakers.map((sp) => {
      const preset = getSubtitlePreset(sp.defaultPresetId);
      const size = Math.round(preset.style.fontSizePx * sp.sizeScale);
      return `Style: ${sp.name},${sp.fontFamily},${size},${hexToAssColor(sp.color)},${hexToAssColor(preset.style.activeWordColor)},${hexToAssColor(preset.style.strokeColor)},${hexToAssColor(preset.style.backgroundColor, 0.55)},-1,0,0,0,100,100,0,0,1,3,2,2,36,36,80,1`;
    }),
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  const sorted = [...project.captions].sort((a, b) => a.startSec - b.startSec);
  const events = sorted.map((cap) => {
    const sp = project.speakers.find((s) => s.id === cap.speakerId);
    const styleName = sp?.name ?? project.speakers[0]?.name ?? 'Narrador';
    const px = Math.round(cap.posX * w);
    const py = Math.round(cap.posY * h);
    const fadeInMs = Math.round(cap.animation.entranceDurationSec * 1000);
    const fadeOutMs = Math.round(cap.animation.exitDurationSec * 1000);
    const wordText = cap.words
      .map((word) => {
        const display = word.uppercase || cap.style.uppercase ? word.text.toUpperCase() : word.text;
        const durCs = Math.max(4, Math.round((word.endSec - word.startSec) * 100));
        const colorTag = word.color ? `\\c${hexToAssColor(word.color)}` : '';
        const scaleTag =
          word.sizeScale && word.sizeScale !== 1
            ? `\\fscx${Math.round(word.sizeScale * 100)}\\fscy${Math.round(word.sizeScale * 100)}`
            : '';
        return `{\\kf${durCs}${colorTag}${scaleTag}}${display}{\\r}`;
      })
      .join(' ');
    const override = `{\\an5\\pos(${px},${py})\\fad(${fadeInMs},${fadeOutMs})}`;
    return `Dialogue: 0,${formatAssTime(cap.startSec)},${formatAssTime(cap.endSec)},${styleName},${styleName},0,0,0,,${override}${wordText}`;
  });

  return [...header, ...events, ''].join('\n');
}

export function exportToTXT(captions: readonly SubtitleCaption[]): string {
  const sorted = [...captions].sort((a, b) => a.startSec - b.startSec);
  return sorted
    .map((cap) => cap.words.map((w) => w.text).join(' ').trim() || cap.text)
    .join('\n')
    .concat('\n');
}

export function exportToWordJSON(project: SubtitleProject): string {
  const payload = {
    schemaVersion: ANIMA_SUBTITLE_SCHEMA_VERSION,
    title: project.title,
    durationSec: project.media.durationSec,
    exportedAt: new Date().toISOString(),
    note: 'Each word explicitly reports timingSource: real_word, estimated_from_phrase, or manual.',
    captions: project.captions.map((c) => ({
      id: c.id,
      speakerId: c.speakerId,
      isInternalThought: c.isInternalThought,
      presetId: c.presetId,
      startSec: c.startSec,
      endSec: c.endSec,
      timingSource: c.timingSource,
      text: c.words.map((w) => w.text).join(' '),
      words: c.words.map((w) => ({
        id: w.id,
        text: w.text,
        startSec: w.startSec,
        endSec: w.endSec,
        durationSec: Number((w.endSec - w.startSec).toFixed(3)),
        timingSource: w.timingSource,
        emphasis: w.emphasis,
        color: w.color ?? null,
        sizeScale: w.sizeScale ?? 1,
      })),
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function serializeAnimaSubtitleProject(project: SubtitleProject): string {
  return JSON.stringify(
    {
      ...project,
      schemaVersion: ANIMA_SUBTITLE_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    },
    null,
    2
  );
}

export function parseAnimaSubtitleProject(jsonText: string): SubtitleProject {
  const parsed = JSON.parse(jsonText) as Partial<SubtitleProject>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Archivo .animaSubtitle.json inválido.');
  }
  if (!Array.isArray(parsed.captions) || !Array.isArray(parsed.speakers)) {
    throw new Error('El proyecto .animaSubtitle.json no contiene subtítulos o personajes válidos.');
  }
  return {
    ...(parsed as SubtitleProject),
    schemaVersion: ANIMA_SUBTITLE_SCHEMA_VERSION,
  };
}
