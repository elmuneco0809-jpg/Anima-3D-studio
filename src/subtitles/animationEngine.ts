import type {
  SafeZoneConfig,
  SubtitleCaption,
  SubtitleEasingId,
  SubtitleWord,
} from './types';

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function evaluateEasing(easing: SubtitleEasingId, rawT: number): number {
  const t = clamp01(rawT);
  switch (easing) {
    case 'linear':
      return t;
    case 'ease_out':
      return 1 - Math.pow(1 - t, 3);
    case 'ease_in_out':
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    case 'back_out': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }
    case 'elastic_out': {
      if (t === 0 || t === 1) return t;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    }
    case 'bounce_out': {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (t < 1 / d1) return n1 * t * t;
      if (t < 2 / d1) {
        const u = t - 1.5 / d1;
        return n1 * u * u + 0.75;
      }
      if (t < 2.5 / d1) {
        const u = t - 2.25 / d1;
        return n1 * u * u + 0.9375;
      }
      const u = t - 2.625 / d1;
      return n1 * u * u + 0.984375;
    }
    default:
      return t;
  }
}

export interface EvaluatedCaptionPosition {
  posX: number; // 0..1
  posY: number; // 0..1
  scale: number;
  rotationDeg: number;
}

/**
 * Scrub-safe deterministic evaluation of spatial keyframes and manual tracking reference points.
 */
export function evaluateCaptionSpatialState(
  caption: SubtitleCaption,
  timeSec: number
): EvaluatedCaptionPosition {
  let posX = caption.posX;
  let posY = caption.posY;
  let scale = 1;
  let rotationDeg = caption.style.rotationDeg;

  // Manual tracking reference points override anchor when present
  if (caption.trackingPoints.length > 0) {
    const pts = [...caption.trackingPoints].sort((a, b) => a.timeSec - b.timeSec);
    if (timeSec <= pts[0].timeSec) {
      posX = pts[0].targetX + pts[0].offsetX;
      posY = pts[0].targetY + pts[0].offsetY;
    } else if (timeSec >= pts[pts.length - 1].timeSec) {
      const last = pts[pts.length - 1];
      posX = last.targetX + last.offsetX;
      posY = last.targetY + last.offsetY;
    } else {
      for (let i = 0; i < pts.length - 1; i += 1) {
        const a = pts[i];
        const b = pts[i + 1];
        if (timeSec >= a.timeSec && timeSec <= b.timeSec) {
          const span = Math.max(0.001, b.timeSec - a.timeSec);
          const u = evaluateEasing('ease_in_out', (timeSec - a.timeSec) / span);
          posX = a.targetX + a.offsetX + (b.targetX + b.offsetX - (a.targetX + a.offsetX)) * u;
          posY = a.targetY + a.offsetY + (b.targetY + b.offsetY - (a.targetY + a.offsetY)) * u;
          break;
        }
      }
    }
  }

  // Position keyframes take precedence when defined
  if (caption.keyframes.length > 0) {
    const kfs = [...caption.keyframes].sort((a, b) => a.timeSec - b.timeSec);
    if (timeSec <= kfs[0].timeSec) {
      posX = kfs[0].posX;
      posY = kfs[0].posY;
      scale = kfs[0].scale ?? 1;
      rotationDeg = kfs[0].rotationDeg ?? rotationDeg;
    } else if (timeSec >= kfs[kfs.length - 1].timeSec) {
      const last = kfs[kfs.length - 1];
      posX = last.posX;
      posY = last.posY;
      scale = last.scale ?? 1;
      rotationDeg = last.rotationDeg ?? rotationDeg;
    } else {
      for (let i = 0; i < kfs.length - 1; i += 1) {
        const a = kfs[i];
        const b = kfs[i + 1];
        if (timeSec >= a.timeSec && timeSec <= b.timeSec) {
          const span = Math.max(0.001, b.timeSec - a.timeSec);
          const u = evaluateEasing(b.easing, (timeSec - a.timeSec) / span);
          posX = a.posX + (b.posX - a.posX) * u;
          posY = a.posY + (b.posY - a.posY) * u;
          scale = (a.scale ?? 1) + ((b.scale ?? 1) - (a.scale ?? 1)) * u;
          rotationDeg =
            (a.rotationDeg ?? rotationDeg) +
            ((b.rotationDeg ?? rotationDeg) - (a.rotationDeg ?? rotationDeg)) * u;
          break;
        }
      }
    }
  }

  return {
    posX: Math.max(0.06, Math.min(0.94, posX)),
    posY: Math.max(0.06, Math.min(0.94, posY)),
    scale,
    rotationDeg,
  };
}

export interface EvaluatedWordTransform {
  visible: boolean;
  isActive: boolean;
  hasPassed: boolean;
  opacity: number;
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  rotationDeg: number;
  blurPx: number;
  color: string;
  bgColor: string | null;
  bgOpacity: number;
  revealCharRatio: number; // 0..1 for typewriter / progressive_reveal
  disintegrateRatio: number; // 0..1 for stylized_disintegrate
}

/**
 * Pure, scrub-safe time-based evaluator for every word across all 12 entrance,
 * 11 active, and 7 exit typography animations.
 */
export function evaluateWordTransform(
  caption: SubtitleCaption,
  word: SubtitleWord,
  wordIndex: number,
  totalWords: number,
  timeSec: number
): EvaluatedWordTransform {
  const { style, animation } = caption;
  const speed = Math.max(0.25, animation.speed);
  const intensity = word.animIntensity ?? animation.intensity;
  const amp = animation.amplitude * intensity;

  const isActive = timeSec >= word.startSec && timeSec <= word.endSec;
  const hasPassed = timeSec > word.endSec;

  const entrance = word.entranceAnim ?? animation.entrance;
  const active = word.activeAnim ?? animation.active;
  const exit = word.exitAnim ?? animation.exit;

  const entDur = Math.max(0.04, animation.entranceDurationSec / speed);
  const exitDur = Math.max(0.04, animation.exitDurationSec / speed);

  // Caption-level entrance/exit progress (words stagger slightly on progressive_reveal/typewriter)
  const stagger =
    entrance === 'progressive_reveal' || entrance === 'pop'
      ? Math.min(0.045 * wordIndex, Math.max(0, (caption.endSec - caption.startSec) * 0.3))
      : 0;
  const entStart =
    entrance === 'progressive_reveal' ? word.startSec - entDur * 0.45 : caption.startSec + stagger;
  const entRaw = clamp01((timeSec - entStart) / entDur);
  const entEased = evaluateEasing(animation.easing, entRaw);

  const exitStart = Math.max(caption.startSec, caption.endSec - exitDur);
  const exitRaw = timeSec > exitStart ? clamp01((timeSec - exitStart) / exitDur) : 0;
  const exitEased = evaluateEasing(animation.easing, exitRaw);

  let opacity = style.opacity;
  let offsetX = word.offsetX ?? 0;
  let offsetY = word.offsetY ?? 0;
  let scaleX = word.sizeScale ?? 1;
  let scaleY = word.sizeScale ?? 1;
  let rotationDeg = word.rotationDeg ?? 0;
  let blurPx = 0;
  let revealCharRatio = 1;
  let disintegrateRatio = 0;

  // ── 1. ENTRANCE ANIMATIONS (12 types) ──
  if (entRaw < 1) {
    const dirSignX = animation.direction === 'left' ? 1 : animation.direction === 'right' ? -1 : 0;
    const dirSignY = animation.direction === 'down' ? -1 : 1;

    switch (entrance) {
      case 'instant':
        break;
      case 'fade_in':
        opacity *= entEased;
        break;
      case 'slide_up':
        opacity *= clamp01(entRaw * 1.4);
        offsetY += (1 - entEased) * (24 + amp * 2.2) * dirSignY;
        break;
      case 'slide_side':
        opacity *= clamp01(entRaw * 1.4);
        offsetX += (1 - entEased) * (36 + amp * 3) * (dirSignX || 1);
        break;
      case 'pop': {
        const popScale = 0.45 + 0.55 * evaluateEasing('back_out', entRaw);
        scaleX *= popScale;
        scaleY *= popScale;
        opacity *= clamp01(entRaw * 2.2);
        break;
      }
      case 'bounce': {
        const b = evaluateEasing('bounce_out', entRaw);
        offsetY -= (1 - b) * (34 + amp * 2);
        scaleX *= 0.78 + 0.22 * b;
        scaleY *= 0.78 + 0.22 * b;
        opacity *= clamp01(entRaw * 2.5);
        break;
      }
      case 'zoom': {
        const z = 1.65 - 0.65 * entEased;
        scaleX *= z;
        scaleY *= z;
        opacity *= entEased;
        break;
      }
      case 'typewriter': {
        const span = Math.max(0.08, caption.endSec - caption.startSec - exitDur);
        const globalRatio = clamp01((timeSec - caption.startSec) / Math.max(0.15, span * 0.85));
        const wordSlotStart = wordIndex / Math.max(1, totalWords);
        const wordSlotEnd = (wordIndex + 1) / Math.max(1, totalWords);
        revealCharRatio = clamp01((globalRatio - wordSlotStart) / Math.max(0.001, wordSlotEnd - wordSlotStart));
        if (revealCharRatio <= 0) opacity = 0;
        break;
      }
      case 'progressive_reveal': {
        if (timeSec < entStart) {
          opacity = 0;
        } else {
          opacity *= entEased;
          offsetY += (1 - entEased) * 14;
        }
        break;
      }
      case 'blur_to_focus':
        opacity *= entEased;
        blurPx += (1 - entEased) * (10 + intensity * 12);
        break;
      case 'rotate_in':
        opacity *= entEased;
        rotationDeg += (1 - entEased) * (14 + intensity * 18) * (wordIndex % 2 === 0 ? -1 : 1);
        scaleX *= 0.72 + 0.28 * entEased;
        scaleY *= 0.72 + 0.28 * entEased;
        break;
      case 'elastic': {
        const el = evaluateEasing('elastic_out', entRaw);
        scaleX *= 0.4 + 0.6 * el;
        scaleY *= 0.4 + 0.6 * el;
        opacity *= clamp01(entRaw * 2.4);
        break;
      }
    }
  } else if (entrance === 'typewriter') {
    const span = Math.max(0.15, caption.endSec - caption.startSec - exitDur);
    const globalRatio = clamp01((timeSec - caption.startSec) / Math.max(0.15, span * 0.85));
    const wordSlotStart = wordIndex / Math.max(1, totalWords);
    const wordSlotEnd = (wordIndex + 1) / Math.max(1, totalWords);
    revealCharRatio = clamp01(
      (globalRatio - wordSlotStart) / Math.max(0.001, wordSlotEnd - wordSlotStart)
    );
    if (revealCharRatio <= 0) opacity = 0;
  }

  // ── 2. ACTIVE / DURING PLAYBACK ANIMATIONS (11 types) ──
  let color = word.color ?? style.color;
  let bgColor: string | null = word.highlightBgColor ?? null;
  let bgOpacity = word.highlightBgColor ? 0.88 : 0;

  const phase = (timeSec - caption.startSec) * speed * Math.PI * 2;
  const wordLocalProgress = isActive
    ? clamp01((timeSec - word.startSec) / Math.max(0.04, word.endSec - word.startSec))
    : 0;

  switch (active) {
    case 'none':
      break;
    case 'pulse': {
      const p = 1 + Math.sin(phase * 1.4 + wordIndex * 0.4) * 0.055 * intensity;
      scaleX *= p;
      scaleY *= p;
      break;
    }
    case 'progressive_highlight': {
      if (isActive || hasPassed) {
        color = word.color ?? style.activeWordColor;
      }
      if (isActive) {
        const bump = 1 + (style.activeWordScale - 1) * Math.sin(wordLocalProgress * Math.PI);
        scaleX *= bump;
        scaleY *= bump;
        if (style.activeWordBgOpacity > 0) {
          bgColor = bgColor ?? style.activeWordBgColor;
          bgOpacity = Math.max(bgOpacity, style.activeWordBgOpacity);
        }
      }
      break;
    }
    case 'color_shift': {
      if (isActive) {
        color = word.color ?? style.activeWordColor;
      }
      break;
    }
    case 'scale_shift': {
      if (isActive) {
        const s = 1 + (style.activeWordScale - 1) * Math.sin(wordLocalProgress * Math.PI);
        scaleX *= s;
        scaleY *= s;
        color = word.color ?? style.activeWordColor;
      }
      break;
    }
    case 'wave': {
      offsetY += Math.sin(phase * 1.3 + wordIndex * 0.75) * (amp * 0.75);
      break;
    }
    case 'shake': {
      // Deterministic pseudo-random shake so scrubbing forward/backward is identical
      const activeFactor = isActive || word.emphasis >= 2 ? 1 : 0.25;
      const sx = Math.sin(timeSec * 47 * speed + wordIndex * 11.3) * amp * 0.42 * activeFactor;
      const sy = Math.cos(timeSec * 53 * speed + wordIndex * 7.1) * amp * 0.34 * activeFactor;
      offsetX += sx;
      offsetY += sy;
      rotationDeg += Math.sin(timeSec * 39 * speed + wordIndex) * 2.2 * intensity * activeFactor;
      break;
    }
    case 'float': {
      offsetY += Math.sin(phase * 0.45 + wordIndex * 0.5) * (amp * 0.65);
      offsetX += Math.cos(phase * 0.32 + wordIndex * 0.35) * (amp * 0.25);
      break;
    }
    case 'active_word_follow': {
      if (isActive) {
        color = word.color ?? style.activeWordColor;
        offsetY -= 4 * intensity;
        scaleX *= 1 + (style.activeWordScale - 1) * 0.75;
        scaleY *= 1 + (style.activeWordScale - 1) * 0.75;
      }
      break;
    }
    case 'pill_highlight': {
      if (isActive) {
        color = word.color ?? style.activeWordColor;
        bgColor = bgColor ?? style.activeWordBgColor;
        bgOpacity = Math.max(bgOpacity, style.activeWordBgOpacity || 0.9);
        scaleX *= style.activeWordScale;
        scaleY *= style.activeWordScale;
      }
      break;
    }
    case 'controlled_deform': {
      const wave = Math.sin(phase * 1.6 + wordIndex * 0.6) * 0.08 * intensity;
      scaleX *= 1 + wave;
      scaleY *= 1 - wave * 0.85;
      break;
    }
    case 'keyframe_motion': {
      if (isActive) {
        color = word.color ?? style.activeWordColor;
      }
      break;
    }
  }

  // ── 3. EXIT ANIMATIONS (7 types) ──
  if (exitRaw > 0) {
    switch (exit) {
      case 'instant_cut':
        if (exitRaw >= 0.99) opacity = 0;
        break;
      case 'fade_out':
        opacity *= 1 - exitEased;
        break;
      case 'scale_down':
        opacity *= 1 - exitEased;
        scaleX *= 1 - 0.38 * exitEased;
        scaleY *= 1 - 0.38 * exitEased;
        break;
      case 'slide_out':
        opacity *= 1 - exitEased;
        offsetY += exitEased * (26 + amp * 1.8);
        break;
      case 'blur_out':
        opacity *= 1 - exitEased;
        blurPx += exitEased * (12 + intensity * 10);
        break;
      case 'stylized_disintegrate':
        disintegrateRatio = exitEased;
        opacity *= 1 - exitEased;
        offsetY -= exitEased * (14 + (wordIndex % 3) * 8);
        offsetX += exitEased * (wordIndex % 2 === 0 ? -12 : 12);
        blurPx += exitEased * 4;
        break;
      case 'progressive_vanish': {
        const slot = wordIndex / Math.max(1, totalWords);
        const localVanish = clamp01((exitRaw - slot * 0.55) / 0.45);
        opacity *= 1 - localVanish;
        break;
      }
    }
  }

  return {
    visible: opacity > 0.01 && revealCharRatio > 0,
    isActive,
    hasPassed,
    opacity: clamp01(opacity),
    offsetX,
    offsetY,
    scaleX: Math.max(0.05, scaleX),
    scaleY: Math.max(0.05, scaleY),
    rotationDeg,
    blurPx,
    color,
    bgColor,
    bgOpacity,
    revealCharRatio,
    disintegrateRatio,
  };
}

export interface MeasuredWordItem {
  word: SubtitleWord;
  wordIndex: number;
  displayText: string;
  width: number;
  height: number;
  fontSizePx: number;
}

export interface LayoutCaptionLine {
  words: MeasuredWordItem[];
  lineWidth: number;
  lineHeight: number;
}

/**
 * Automatically wraps caption words to stay inside canvas + configured safe zones
 * and scales down font size gracefully if a single giant word exceeds safe width.
 */
export function layoutCaptionLines(
  caption: SubtitleCaption,
  canvasWidth: number,
  canvasHeight: number,
  safeZone: SafeZoneConfig,
  measureWordWidth: (text: string, fontSizePx: number, fontFamily: string, fontWeight: number, italic: boolean, letterSpacingPx: number) => number
): {
  lines: LayoutCaptionLine[];
  effectiveFontScale: number;
  safeBounds: { minX: number; maxX: number; minY: number; maxY: number };
} {
  const minX = canvasWidth * (safeZone.leftPct / 100);
  const rightMarginPct = Math.max(safeZone.rightPct, safeZone.rightRailWidthPct);
  const maxX = canvasWidth * (1 - rightMarginPct / 100);
  const minY = canvasHeight * (safeZone.topPct / 100);
  const bottomMarginPct = Math.max(safeZone.bottomPct, safeZone.bottomCtaHeightPct);
  const maxY = canvasHeight * (1 - bottomMarginPct / 100);

  const safeWidth = Math.max(120, maxX - minX);
  const requestedWidth = canvasWidth * (caption.maxWidthPct / 100);
  const maxLineWidth = Math.min(safeWidth, requestedWidth);

  const baseResolutionScale = Math.min(canvasWidth, canvasHeight) / 720;
  let effectiveFontScale = baseResolutionScale;

  // Ensure the longest individual word fits inside maxLineWidth
  const longestWordRatio = caption.words.reduce((maxRatio, w) => {
    const text = w.uppercase || caption.style.uppercase ? w.text.toUpperCase() : w.text;
    const fSize = caption.style.fontSizePx * (w.sizeScale ?? 1) * baseResolutionScale;
    const measured = measureWordWidth(
      text,
      fSize,
      w.fontFamily ?? caption.style.fontFamily,
      w.fontWeight ?? caption.style.fontWeight,
      w.italic ?? caption.style.italic,
      caption.style.letterSpacingPx * baseResolutionScale
    );
    return Math.max(maxRatio, measured / Math.max(60, maxLineWidth - 24));
  }, 0);

  if (longestWordRatio > 1) {
    effectiveFontScale /= longestWordRatio * 1.04;
  }

  const spaceWidth = caption.style.fontSizePx * 0.38 * effectiveFontScale;
  const lines: LayoutCaptionLine[] = [];
  let currentLine: MeasuredWordItem[] = [];
  let currentWidth = 0;

  caption.words.forEach((word, wordIndex) => {
    const displayText =
      word.uppercase || caption.style.uppercase ? word.text.toUpperCase() : word.text;
    const fontSizePx = caption.style.fontSizePx * (word.sizeScale ?? 1) * effectiveFontScale;
    const rawWidth = measureWordWidth(
      displayText,
      fontSizePx,
      word.fontFamily ?? caption.style.fontFamily,
      word.fontWeight ?? caption.style.fontWeight,
      word.italic ?? caption.style.italic,
      caption.style.letterSpacingPx * effectiveFontScale
    );
    const emphasisReserve =
      word.emphasis >= 0.7 ? 1.15 : word.emphasis >= 0.35 ? 1.08 : 1.02;
    const strokePad = caption.style.strokeWidthPx * effectiveFontScale * 1.4;
    const width = rawWidth * emphasisReserve + strokePad;
    const height = fontSizePx * caption.style.lineHeight;
    const addedWidth = currentLine.length > 0 ? spaceWidth + width : width;

    if (currentLine.length > 0 && currentWidth + addedWidth > maxLineWidth) {
      lines.push({
        words: currentLine,
        lineWidth: currentWidth,
        lineHeight: currentLine.reduce((m, item) => Math.max(m, item.height), height),
      });
      currentLine = [{ word, wordIndex, displayText, width, height, fontSizePx }];
      currentWidth = width;
    } else {
      currentLine.push({ word, wordIndex, displayText, width, height, fontSizePx });
      currentWidth += addedWidth;
    }
  });

  if (currentLine.length > 0) {
    lines.push({
      words: currentLine,
      lineWidth: currentWidth,
      lineHeight: currentLine.reduce(
        (m, item) => Math.max(m, item.height),
        caption.style.fontSizePx * caption.style.lineHeight * effectiveFontScale
      ),
    });
  }

  return {
    lines,
    effectiveFontScale,
    safeBounds: { minX, maxX, minY, maxY },
  };
}
