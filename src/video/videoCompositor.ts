/**
 * videoCompositor.ts
 * Pure 2D canvas compositor for burning projected anatomical labels,
 * scene titles, documentary subtitles, and fade-to-black transitions
 * into exported MP4/WebM frames with WCAG AA contrast scrims (>= 4.5:1).
 */

export type VideoOverlayStyle = 'documental' | 'cinematico' | 'minimal';

export interface VideoShotOverlay {
  title: string;
  subtitle: string;
  style: VideoOverlayStyle;
  showAnatomyLabels: boolean;
}

export interface ProjectedVideoLabel {
  text: string;
  /** Normalized horizontal coordinate [0..1] in export frame */
  xNorm: number;
  /** Normalized vertical coordinate [0..1] in export frame */
  yNorm: number;
  /** Optional accent fill color when structure is highlighted/selected */
  accentHex?: string;
  isSelected?: boolean;
}

export interface PlacedVideoLabel {
  text: string;
  xPx: number;
  yPx: number;
  boxW: number;
  boxH: number;
  accentHex?: string;
  isSelected: boolean;
}

export const DEFAULT_VIDEO_OVERLAY: VideoShotOverlay = {
  title: '',
  subtitle: '',
  style: 'documental',
  showAnatomyLabels: true,
};

export function createDefaultShotOverlay(
  partial?: Partial<VideoShotOverlay>
): VideoShotOverlay {
  return {
    title: typeof partial?.title === 'string' ? partial.title.slice(0, 80) : '',
    subtitle: typeof partial?.subtitle === 'string' ? partial.subtitle.slice(0, 180) : '',
    style:
      partial?.style === 'cinematico' || partial?.style === 'minimal'
        ? partial.style
        : 'documental',
    showAnatomyLabels: partial?.showAnatomyLabels !== false,
  };
}

/**
 * Pure deterministic line-wrapping helper for subtitles and titles.
 */
export function wrapCaptionText(
  text: string,
  maxCharsPerLine: number,
  maxLines = 2
): string[] {
  const cleaned = text.trim().replace(/\s+/g, ' ');
  if (!cleaned) return [];
  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine || !current) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length >= maxLines - 1) {
        // Pack remaining words into last line with ellipsis if overflowing
        const remaining = words.slice(words.indexOf(word)).join(' ');
        if (remaining.length > maxCharsPerLine) {
          lines.push(`${remaining.slice(0, Math.max(4, maxCharsPerLine - 1)).trimEnd()}…`);
        } else {
          lines.push(remaining);
        }
        return lines;
      }
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

/**
 * Deterministic deconfliction for projected 3D anatomical callout labels
 * so burned-in labels stay inside the safe region (away from top title and
 * bottom subtitle bands) and do not overlap each other.
 */
export function computeDeconflictedLabelLayout(
  labels: readonly ProjectedVideoLabel[],
  width: number,
  height: number,
  hasTitle: boolean,
  hasSubtitle: boolean
): PlacedVideoLabel[] {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const scale = Math.min(safeW, safeH) / 720;
  const charW = Math.max(7.2, 8.2 * scale);
  const padX = Math.round(12 * scale);
  const boxH = Math.round(28 * scale);

  const minY = Math.round(safeH * (hasTitle ? 0.17 : 0.08));
  const maxY = Math.round(safeH * (hasSubtitle ? 0.77 : 0.90));
  const minXPad = Math.round(safeW * 0.04);

  const placed: PlacedVideoLabel[] = [];

  for (const item of labels) {
    if (!item.text.trim()) continue;
    if (
      !Number.isFinite(item.xNorm) ||
      !Number.isFinite(item.yNorm) ||
      item.xNorm < 0.02 ||
      item.xNorm > 0.98 ||
      item.yNorm < 0.02 ||
      item.yNorm > 0.98
    ) {
      continue;
    }

    const boxW = Math.min(
      Math.round(safeW * 0.42),
      Math.round(item.text.length * charW + padX * 2)
    );
    let xPx = Math.max(
      minXPad + boxW * 0.5,
      Math.min(safeW - minXPad - boxW * 0.5, item.xNorm * safeW)
    );
    let yPx = Math.max(minY, Math.min(maxY, item.yNorm * safeH));

    // Simple deterministic push-apart pass
    for (let attempt = 0; attempt < 4; attempt++) {
      let collided = false;
      for (const prev of placed) {
        const overlapX = Math.abs(prev.xPx - xPx) < (prev.boxW + boxW) * 0.52;
        const overlapY = Math.abs(prev.yPx - yPx) < (prev.boxH + boxH) * 0.62;
        if (overlapX && overlapY) {
          collided = true;
          yPx += boxH * 1.18;
          if (yPx > maxY) {
            yPx = Math.max(minY, prev.yPx - boxH * 1.18);
          }
          const shiftX = xPx >= safeW * 0.5 ? 18 * scale : -18 * scale;
          xPx = Math.max(
            minXPad + boxW * 0.5,
            Math.min(safeW - minXPad - boxW * 0.5, xPx + shiftX)
          );
        }
      }
      if (!collided) break;
    }

    placed.push({
      text: item.text,
      xPx: Math.round(xPx),
      yPx: Math.round(yPx),
      boxW,
      boxH,
      accentHex: item.accentHex,
      isSelected: Boolean(item.isSelected),
    });
  }

  return placed;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draws projected anatomical callout labels, scene title, narrative subtitle,
 * and outgoing/incoming fade-to-black onto the 2D export capture canvas.
 */
export function drawVideoOverlaysOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  overlay: VideoShotOverlay,
  anatomyLabels: readonly ProjectedVideoLabel[],
  fadeToBlackAlpha: number
): void {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const unit = Math.min(safeW, safeH) / 720;
  const isVertical = safeH > safeW;
  const titleText = overlay.title.trim();
  const subtitleText = overlay.subtitle.trim();

  ctx.save();
  ctx.textBaseline = 'middle';

  // 1. Burned-in anatomical labels (projected to exact export camera)
  if (overlay.showAnatomyLabels && anatomyLabels.length > 0) {
    const placed = computeDeconflictedLabelLayout(
      anatomyLabels,
      safeW,
      safeH,
      Boolean(titleText),
      Boolean(subtitleText)
    );
    const fontSize = Math.max(13, Math.round(15 * unit));
    ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "DM Sans", system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';

    for (const lbl of placed) {
      const x = lbl.xPx - lbl.boxW * 0.5;
      const y = lbl.yPx - lbl.boxH * 0.5;
      drawRoundedRectPath(ctx, x, y, lbl.boxW, lbl.boxH, Math.round(7 * unit));
      ctx.fillStyle = lbl.isSelected
        ? lbl.accentHex || '#0f766e'
        : 'rgba(255, 255, 255, 0.94)';
      ctx.fill();

      ctx.lineWidth = Math.max(1, Math.round(1.5 * unit));
      ctx.strokeStyle = lbl.isSelected
        ? lbl.accentHex || '#0d9488'
        : 'rgba(15, 23, 42, 0.24)';
      ctx.stroke();

      ctx.fillStyle = lbl.isSelected ? '#ffffff' : '#0f172a';
      ctx.fillText(lbl.text, lbl.xPx, lbl.yPx + Math.round(0.5 * unit), lbl.boxW - Math.round(14 * unit));
    }
  }

  // 2. Scene Title (top-left documentary/minimal or centered top cinematic)
  if (titleText) {
    const marginX = Math.round(safeW * (isVertical ? 0.06 : 0.045));
    const marginY = Math.round(safeH * (isVertical ? 0.055 : 0.055));
    const titleFontPx = Math.max(
      18,
      Math.round((overlay.style === 'cinematico' ? 30 : 24) * unit)
    );
    const maxChars = isVertical ? 28 : 44;
    const lines = wrapCaptionText(titleText, maxChars, 2);

    if (overlay.style === 'cinematico') {
      // Measured top gradient scrim for dramatic legibility
      const gradH = Math.round(safeH * 0.22);
      const grad = ctx.createLinearGradient(0, 0, 0, gradH);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
      grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.28)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, safeW, gradH);

      ctx.font = `600 ${titleFontPx}px "Plus Jakarta Sans", "DM Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      const lineH = Math.round(titleFontPx * 1.24);
      lines.forEach((line, idx) => {
        ctx.fillText(
          line,
          safeW * 0.5,
          marginY + titleFontPx * 0.6 + idx * lineH,
          safeW - marginX * 2
        );
      });
    } else if (overlay.style === 'minimal') {
      ctx.font = `600 ${titleFontPx}px "Plus Jakarta Sans", "DM Sans", system-ui, sans-serif`;
      ctx.textAlign = 'left';
      const lineH = Math.round(titleFontPx * 1.25);
      const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width));
      const padX = Math.round(14 * unit);
      const padY = Math.round(9 * unit);
      const boxW = Math.min(safeW - marginX * 2, Math.round(maxLineW + padX * 2));
      const boxH = Math.round(lines.length * lineH + padY * 1.6);

      drawRoundedRectPath(ctx, marginX, marginY, boxW, boxH, Math.round(8 * unit));
      ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
      ctx.fill();
      ctx.lineWidth = Math.max(1, Math.round(1.2 * unit));
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      lines.forEach((line, idx) => {
        ctx.fillText(
          line,
          marginX + padX,
          marginY + padY + lineH * (idx + 0.45),
          boxW - padX * 2
        );
      });
    } else {
      // 'documental' — crisp dark slate editorial card with subtle hairline border
      ctx.font = `700 ${titleFontPx}px "Plus Jakarta Sans", "DM Sans", system-ui, sans-serif`;
      ctx.textAlign = 'left';
      const lineH = Math.round(titleFontPx * 1.25);
      const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width));
      const padX = Math.round(18 * unit);
      const padY = Math.round(11 * unit);
      const boxW = Math.min(safeW - marginX * 2, Math.round(maxLineW + padX * 2));
      const boxH = Math.round(lines.length * lineH + padY * 1.8);

      drawRoundedRectPath(ctx, marginX, marginY, boxW, boxH, Math.round(10 * unit));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
      ctx.fill();
      ctx.lineWidth = Math.max(1, Math.round(1.2 * unit));
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      lines.forEach((line, idx) => {
        ctx.fillText(
          line,
          marginX + padX,
          marginY + padY + lineH * (idx + 0.46),
          boxW - padX * 2
        );
      });
    }
  }

  // 3. Narrative Subtitle (bottom safe area with >= 4.5:1 dark scrim)
  if (subtitleText) {
    const subFontPx = Math.max(16, Math.round((isVertical ? 20 : 21) * unit));
    const maxChars = isVertical ? 36 : 64;
    const lines = wrapCaptionText(subtitleText, maxChars, 2);
    const lineH = Math.round(subFontPx * 1.32);

    ctx.font = `500 ${subFontPx}px "Plus Jakarta Sans", "DM Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';

    const maxTextW = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const padX = Math.round(22 * unit);
    const padY = Math.round(12 * unit);
    const maxBoxW = Math.round(safeW * (isVertical ? 0.9 : 0.82));
    const boxW = Math.min(maxBoxW, Math.round(maxTextW + padX * 2));
    const boxH = Math.round(lines.length * lineH + padY * 1.6);
    const bottomMargin = Math.round(safeH * (isVertical ? 0.065 : 0.055));
    const boxX = Math.round((safeW - boxW) * 0.5);
    const boxY = safeH - bottomMargin - boxH;

    drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, Math.round(10 * unit));
    ctx.fillStyle =
      overlay.style === 'cinematico'
        ? 'rgba(0, 0, 0, 0.80)'
        : 'rgba(15, 23, 42, 0.86)';
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    lines.forEach((line, idx) => {
      ctx.fillText(
        line,
        safeW * 0.5,
        boxY + padY + lineH * (idx + 0.44),
        boxW - padX * 2
      );
    });
  }

  // 4. Transition Fade-to-Black (applies over both 3D frame and overlays)
  if (fadeToBlackAlpha > 0.002) {
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, Math.max(0, fadeToBlackAlpha))})`;
    ctx.fillRect(0, 0, safeW, safeH);
  }

  ctx.restore();
}
