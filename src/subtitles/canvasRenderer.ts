import type {
  SafeZoneConfig,
  SubtitleCaption,
  SubtitleProject,
  SubtitleRenderOptions,
  WordHitBox,
} from './types';
import {
  evaluateCaptionSpatialState,
  evaluateWordTransform,
  layoutCaptionLines,
} from './animationEngine';
import { applyPresetToCaption } from './presets';

function buildCanvasFont(
  fontSizePx: number,
  fontFamily: string,
  fontWeight: number,
  italic: boolean
): string {
  const style = italic ? 'italic ' : '';
  const safeFamily = fontFamily.includes(' ') ? `"${fontFamily}"` : fontFamily;
  return `${style}${fontWeight} ${Math.max(8, Math.round(fontSizePx))}px ${safeFamily}, "Plus Jakarta Sans", system-ui, sans-serif`;
}

function measureTextWithTracking(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacingPx: number
): number {
  const base = ctx.measureText(text).width;
  if (!letterSpacingPx || text.length <= 1) return base;
  return base + letterSpacingPx * (text.length - 1);
}

function drawTextWithTracking(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  letterSpacingPx: number,
  mode: 'fill' | 'stroke'
): void {
  if (!letterSpacingPx || Math.abs(letterSpacingPx) < 0.05 || text.length <= 1) {
    if (mode === 'stroke') ctx.strokeText(text, centerX, centerY);
    else ctx.fillText(text, centerX, centerY);
    return;
  }
  const totalW = measureTextWithTracking(ctx, text, letterSpacingPx);
  let cursor = centerX - totalW / 2;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const chW = ctx.measureText(ch).width;
    if (mode === 'stroke') ctx.strokeText(ch, cursor, centerY);
    else ctx.fillText(ch, cursor, centerY);
    cursor += chW + letterSpacingPx;
  }
  ctx.textAlign = prevAlign;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawSafeZoneOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  safeZone: SafeZoneConfig
): void {
  if (!safeZone.visible || safeZone.platform === 'none') return;

  const topPx = (safeZone.topPct / 100) * height;
  const bottomPx = (safeZone.bottomPct / 100) * height;
  const leftPx = (safeZone.leftPct / 100) * width;
  const rightPx = (safeZone.rightPct / 100) * width;
  const railW = (safeZone.rightRailWidthPct / 100) * width;
  const ctaH = (safeZone.bottomCtaHeightPct / 100) * height;

  ctx.save();
  ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
  ctx.fillRect(0, 0, width, topPx);
  ctx.fillRect(0, height - Math.max(bottomPx, ctaH), width, Math.max(bottomPx, ctaH));
  if (railW > 0) {
    ctx.fillRect(width - railW, topPx, railW, height - topPx - Math.max(bottomPx, ctaH));
  }

  // Safe inner dashed rectangle
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
  ctx.lineWidth = Math.max(1.5, width / 420);
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(
    leftPx,
    topPx,
    width - leftPx - Math.max(rightPx, railW),
    height - topPx - Math.max(bottomPx, ctaH)
  );
  ctx.setLineDash([]);

  // Subtle social rail icon hints for TikTok/Reels/Shorts
  if (railW > 20) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    const iconX = width - railW * 0.5;
    for (let i = 0; i < 4; i += 1) {
      const cy = height - Math.max(bottomPx, ctaH) - 42 - i * Math.max(46, height * 0.055);
      ctx.beginPath();
      ctx.arc(iconX, cy, Math.max(10, railW * 0.22), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Label badge
  ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
  const label = `Zona segura · ${safeZone.platform.replace('_', ' ').toUpperCase()}`;
  ctx.font = `600 ${Math.max(11, Math.round(width * 0.022))}px "Plus Jakarta Sans", sans-serif`;
  const tw = ctx.measureText(label).width;
  drawRoundedRect(ctx, leftPx + 6, topPx + 6, tw + 16, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#7DD3FC';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, leftPx + 14, topPx + 18);
  ctx.restore();
}

function drawCaptionOnContext(
  ctx: CanvasRenderingContext2D,
  caption: SubtitleCaption,
  project: SubtitleProject,
  options: SubtitleRenderOptions,
  hitBoxes: WordHitBox[]
): void {
  const { width, height, timeSec, selectedCaptionId, selectedWordId } = options;
  const spatial = evaluateCaptionSpatialState(caption, timeSec);

  const measureWordWidth = (
    text: string,
    fontSizePx: number,
    fontFamily: string,
    fontWeight: number,
    italic: boolean,
    letterSpacingPx: number
  ) => {
    ctx.font = buildCanvasFont(fontSizePx, fontFamily, fontWeight, italic);
    return measureTextWithTracking(ctx, text, letterSpacingPx);
  };

  const { lines, effectiveFontScale, safeBounds } = layoutCaptionLines(
    caption,
    width,
    height,
    project.safeZone,
    measureWordWidth
  );
  if (lines.length === 0) return;

  const totalBlockHeight = lines.reduce((sum, l) => sum + l.lineHeight, 0);
  const maxBlockWidth = lines.reduce((m, l) => Math.max(m, l.lineWidth), 0);
  const padX = caption.style.backgroundPaddingX * effectiveFontScale;
  const padY = caption.style.backgroundPaddingY * effectiveFontScale;

  // Clamp block center inside safe bounds so captions NEVER leave visible screen area
  const rawCenterX = spatial.posX * width;
  const rawCenterY = spatial.posY * height;
  const halfW = maxBlockWidth / 2 + padX + 8;
  const halfH = totalBlockHeight / 2 + padY + 8;
  const centerX = Math.max(
    safeBounds.minX + Math.min(halfW, (safeBounds.maxX - safeBounds.minX) * 0.48),
    Math.min(
      safeBounds.maxX - Math.min(halfW, (safeBounds.maxX - safeBounds.minX) * 0.48),
      rawCenterX
    )
  );
  const centerY = Math.max(
    safeBounds.minY + Math.min(halfH, (safeBounds.maxY - safeBounds.minY) * 0.48),
    Math.min(
      safeBounds.maxY - Math.min(halfH, (safeBounds.maxY - safeBounds.minY) * 0.48),
      rawCenterY
    )
  );

  ctx.save();
  ctx.translate(centerX, centerY);
  if (spatial.rotationDeg) {
    ctx.rotate((spatial.rotationDeg * Math.PI) / 180);
  }
  if (spatial.scale !== 1) {
    ctx.scale(spatial.scale, spatial.scale);
  }

  // Optional caption-wide background box
  if (caption.style.backgroundOpacity > 0.01) {
    ctx.save();
    ctx.globalAlpha = caption.style.backgroundOpacity * caption.style.opacity;
    ctx.fillStyle = caption.style.backgroundColor;
    drawRoundedRect(
      ctx,
      -maxBlockWidth / 2 - padX,
      -totalBlockHeight / 2 - padY,
      maxBlockWidth + padX * 2,
      totalBlockHeight + padY * 2,
      caption.style.borderRadiusPx * effectiveFontScale
    );
    ctx.fill();
    ctx.restore();
  }

  // Subtle selection outline ONLY in interactive preview mode (never when selectedCaptionId is null in export)
  if (selectedCaptionId && caption.id === selectedCaptionId) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    drawRoundedRect(
      ctx,
      -maxBlockWidth / 2 - padX - 4,
      -totalBlockHeight / 2 - padY - 4,
      maxBlockWidth + (padX + 4) * 2,
      totalBlockHeight + (padY + 4) * 2,
      10
    );
    ctx.stroke();
    ctx.restore();
  }

  const spaceWidth = caption.style.fontSizePx * 0.38 * effectiveFontScale;
  const trackingPx = caption.style.letterSpacingPx * effectiveFontScale;
  let cursorY = -totalBlockHeight / 2;

  for (const line of lines) {
    const lineCenterY = cursorY + line.lineHeight / 2;
    let cursorX =
      caption.style.align === 'left'
        ? -maxBlockWidth / 2
        : caption.style.align === 'right'
          ? maxBlockWidth / 2 - line.lineWidth
          : -line.lineWidth / 2;

    for (const item of line.words) {
      const wordCenterX = cursorX + item.width / 2;
      const tr = evaluateWordTransform(
        caption,
        item.word,
        item.wordIndex,
        caption.words.length,
        timeSec
      );

      if (tr.visible) {
        const displayChars =
          tr.revealCharRatio < 1
            ? item.displayText.slice(0, Math.max(1, Math.ceil(item.displayText.length * tr.revealCharRatio)))
            : item.displayText;

        ctx.save();
        ctx.translate(wordCenterX + tr.offsetX * effectiveFontScale, lineCenterY + tr.offsetY * effectiveFontScale);
        if (tr.rotationDeg) {
          ctx.rotate((tr.rotationDeg * Math.PI) / 180);
        }
        ctx.scale(tr.scaleX, tr.scaleY);
        ctx.globalAlpha = tr.opacity;
        if (tr.blurPx > 0.25 && 'filter' in ctx) {
          ctx.filter = `blur(${tr.blurPx.toFixed(1)}px)`;
        }

        // Per-word highlight pill background
        if (tr.bgColor && tr.bgOpacity > 0.01) {
          const wpX = 10 * effectiveFontScale;
          const wpY = 5 * effectiveFontScale;
          ctx.save();
          ctx.globalAlpha = tr.opacity * tr.bgOpacity;
          ctx.fillStyle = tr.bgColor;
          drawRoundedRect(
            ctx,
            -item.width / 2 - wpX,
            -item.fontSizePx * 0.56 - wpY,
            item.width + wpX * 2,
            item.fontSizePx * 1.12 + wpY * 2,
            Math.max(6, caption.style.borderRadiusPx * 0.7 * effectiveFontScale)
          );
          ctx.fill();
          ctx.restore();
        }

        ctx.font = buildCanvasFont(
          item.fontSizePx,
          item.word.fontFamily ?? caption.style.fontFamily,
          item.word.fontWeight ?? caption.style.fontWeight,
          item.word.italic ?? caption.style.italic
        );
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Glow + Shadow
        if (caption.style.glowBlurPx > 0) {
          ctx.shadowColor = caption.style.glowColor;
          ctx.shadowBlur = caption.style.glowBlurPx * effectiveFontScale;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 0;
        } else if (caption.style.shadowBlurPx > 0 || caption.style.shadowOffsetY !== 0) {
          ctx.shadowColor = caption.style.shadowColor;
          ctx.shadowBlur = caption.style.shadowBlurPx * effectiveFontScale;
          ctx.shadowOffsetX = caption.style.shadowOffsetX * effectiveFontScale;
          ctx.shadowOffsetY = caption.style.shadowOffsetY * effectiveFontScale;
        }

        // Outline stroke
        if (caption.style.strokeWidthPx > 0.1) {
          ctx.lineJoin = 'round';
          ctx.miterLimit = 2;
          ctx.strokeStyle = caption.style.strokeColor;
          ctx.lineWidth = caption.style.strokeWidthPx * effectiveFontScale;
          drawTextWithTracking(ctx, displayChars, 0, 0, trackingPx, 'stroke');
        }

        // Fill (gradient or solid)
        if (caption.style.gradientEnabled && !item.word.color && !tr.isActive) {
          const rad = (caption.style.gradientAngleDeg * Math.PI) / 180;
          const halfHWord = item.fontSizePx * 0.55;
          const grad = ctx.createLinearGradient(
            -Math.cos(rad) * halfHWord,
            -Math.sin(rad) * halfHWord,
            Math.cos(rad) * halfHWord,
            Math.sin(rad) * halfHWord
          );
          grad.addColorStop(0, caption.style.gradientFrom);
          grad.addColorStop(1, caption.style.gradientTo);
          ctx.fillStyle = grad;
        } else {
          ctx.fillStyle = tr.color;
        }

        drawTextWithTracking(ctx, displayChars, 0, 0, trackingPx, 'fill');

        // Stylized disintegration particles on exit
        if (tr.disintegrateRatio > 0.05) {
          ctx.shadowBlur = 0;
          ctx.fillStyle = tr.color;
          for (let p = 0; p < 6; p += 1) {
            const ang = (p / 6) * Math.PI * 2 + item.wordIndex;
            const dist = tr.disintegrateRatio * 34 * effectiveFontScale;
            const px = Math.cos(ang) * dist;
            const py = Math.sin(ang) * dist - tr.disintegrateRatio * 14;
            ctx.globalAlpha = Math.max(0, (1 - tr.disintegrateRatio) * 0.8);
            ctx.fillRect(px, py, 3.5 * effectiveFontScale, 3.5 * effectiveFontScale);
          }
        }

        // Selected word highlight frame in preview
        if (selectedWordId && item.word.id === selectedWordId) {
          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 2;
          ctx.strokeRect(
            -item.width / 2 - 6,
            -item.fontSizePx * 0.58 - 4,
            item.width + 12,
            item.fontSizePx * 1.16 + 8
          );
        }

        ctx.restore();
      }

      // Record screen-space hitbox for direct click-to-select on canvas
      hitBoxes.push({
        captionId: caption.id,
        wordId: item.word.id,
        x: centerX + (wordCenterX - item.width / 2) * spatial.scale - 4,
        y: centerY + (lineCenterY - item.fontSizePx * 0.6) * spatial.scale - 4,
        width: item.width * spatial.scale + 8,
        height: item.fontSizePx * 1.2 * spatial.scale + 8,
        text: item.word.text,
      });

      cursorX += item.width + spaceWidth;
    }

    cursorY += line.lineHeight;
  }

  ctx.restore();
}

/**
 * Shared WYSIWYG Canvas2D renderer used identically for BOTH live preview and video/PNG/chroma export.
 */
export function renderSubtitleFrame(
  ctx: CanvasRenderingContext2D,
  project: SubtitleProject,
  options: SubtitleRenderOptions
): WordHitBox[] {
  const { width, height, timeSec, mediaElement, mode } = options;
  const hitBoxes: WordHitBox[] = [];

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // ── 1. BACKGROUND / VIDEO LAYER ──
  if (mode === 'transparent') {
    // Keep pure alpha = 0 for transparent PNG/video layer export
  } else if (mode === 'chroma_key') {
    ctx.fillStyle = options.chromaKeyColor ?? project.chromaKeyColor ?? '#00FF00';
    ctx.fillRect(0, 0, width, height);
  } else {
    // Composite mode: draw real video frame if ready, else rich dark cinema stage
    const hasVideoFrame =
      mediaElement &&
      mediaElement.readyState >= 2 &&
      mediaElement.videoWidth > 0 &&
      mediaElement.videoHeight > 0;

    if (hasVideoFrame && mediaElement) {
      ctx.fillStyle = '#030712';
      ctx.fillRect(0, 0, width, height);
      const vidAspect = mediaElement.videoWidth / mediaElement.videoHeight;
      const canAspect = width / height;
      let drawW = width;
      let drawH = height;
      let drawX = 0;
      let drawY = 0;
      if (vidAspect > canAspect) {
        drawW = width;
        drawH = width / vidAspect;
        drawY = (height - drawH) / 2;
      } else {
        drawH = height;
        drawW = height * vidAspect;
        drawX = (width - drawW) / 2;
      }
      ctx.drawImage(mediaElement, drawX, drawY, drawW, drawH);
    } else {
      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.35,
        width * 0.08,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.78
      );
      grad.addColorStop(0, '#13203b');
      grad.addColorStop(0.55, '#091122');
      grad.addColorStop(1, '#03060d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Subtle atmospheric film horizon & audio-only indicator
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = width * 0.25; gx < width; gx += width * 0.25) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = height * 0.25; gy < height; gy += height * 0.25) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }
    }
  }

  // ── 2. ACTIVE CAPTIONS AT timeSec ──
  const activeCaptions = project.captions.filter(
    (c) => timeSec >= c.startSec && timeSec <= c.endSec
  );

  if (options.comparePresetId && options.comparePresetId !== project.activePresetId) {
    const splitX = Math.round(width * (options.compareSplitRatio ?? 0.5));
    // Left half: current project styles
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, splitX, height);
    ctx.clip();
    for (const cap of activeCaptions) {
      drawCaptionOnContext(ctx, cap, project, options, hitBoxes);
    }
    ctx.restore();

    // Right half: compared preset preview
    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, 0, width - splitX, height);
    ctx.clip();
    for (const cap of activeCaptions) {
      const compared = applyPresetToCaption(cap, options.comparePresetId, project.speakers);
      drawCaptionOnContext(ctx, compared, project, options, []);
    }
    ctx.restore();

    // Comparison divider line
    ctx.save();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(splitX, 0);
    ctx.lineTo(splitX, height);
    ctx.stroke();
    ctx.restore();
  } else {
    for (const cap of activeCaptions) {
      drawCaptionOnContext(ctx, cap, project, options, hitBoxes);
    }
  }

  // ── 3. SAFE ZONES (PREVIEW ONLY) ──
  if (options.showSafeZones) {
    drawSafeZoneOverlay(ctx, width, height, project.safeZone);
  }

  ctx.restore();
  return hitBoxes;
}
