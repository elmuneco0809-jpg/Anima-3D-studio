import * as THREE from 'three';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for procedural textures');
  }
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeat?: [number, number]
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeat?: [number, number]
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic pseudo-random generator so procedural grain is identical every run */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Draws subtle heather-gray polo cotton pique base */
function drawPoloBaseFabric(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#B2B6BE');
  grad.addColorStop(0.5, '#A9AEB7');
  grad.addColorStop(1, '#9EA3AD');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine cotton heather weave noise
  const rand = mulberry32(seed);
  ctx.save();
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(20,24,32,0.055)';
    ctx.fillRect(0, y, w, 1);
  }
  for (let i = 0; i < 7000; i++) {
    const px = rand() * w;
    const py = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(35,40,52,0.10)';
    ctx.fillRect(px, py, 2, 2);
  }
  // Subtle lateral cloth shading to enhance 3D torso roundness
  const sideGrad = ctx.createLinearGradient(0, 0, w, 0);
  sideGrad.addColorStop(0, 'rgba(28,32,42,0.12)');
  sideGrad.addColorStop(0.14, 'rgba(28,32,42,0.0)');
  sideGrad.addColorStop(0.86, 'rgba(28,32,42,0.0)');
  sideGrad.addColorStop(1, 'rgba(28,32,42,0.12)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  fill: string,
  strokeWidth: number,
  strokeColor = '#111317'
) {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = strokeWidth;
  ctx.strokeStyle = strokeColor;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  rotation = 0
) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const angle = rotation + (i * Math.PI * 2) / sides;
    const px = cx + Math.cos(angle) * radius;
    const py = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawCircuitTrace(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  width = 3.2,
  endDotRadius = 0
) {
  if (pts.length < 2) return;
  ctx.save();
  ctx.strokeStyle = '#14171D';
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.stroke();

  if (endDotRadius > 0) {
    const [lx, ly] = pts[pts.length - 1];
    ctx.fillStyle = '#14171D';
    ctx.beginPath();
    ctx.arc(lx, ly, endDotRadius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTriangle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  rotation: number,
  filled: boolean
) {
  ctx.save();
  drawPolygon(ctx, cx, cy, size, 3, rotation);
  if (filled) {
    ctx.fillStyle = '#14171D';
    ctx.fill();
  } else {
    ctx.strokeStyle = '#14171D';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawMicrochip(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  ctx.save();
  ctx.fillStyle = '#14171D';
  ctx.strokeStyle = '#14171D';
  ctx.lineWidth = 3;
  const half = size / 2;
  ctx.fillRect(cx - half, cy - half, size, size);
  const pins = 5;
  const step = size / (pins + 1);
  for (let i = 1; i <= pins; i++) {
    const offset = -half + i * step;
    // Top & bottom pins
    ctx.beginPath();
    ctx.moveTo(cx + offset, cy - half);
    ctx.lineTo(cx + offset, cy - half - 12);
    ctx.moveTo(cx + offset, cy + half);
    ctx.lineTo(cx + offset, cy + half + 12);
    // Left & right pins
    ctx.moveTo(cx - half, cy + offset);
    ctx.lineTo(cx - half - 12, cy + offset);
    ctx.moveTo(cx + half, cy + offset);
    ctx.lineTo(cx + half + 12, cy + offset);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws stylized orange mascot character from the right-chest IntechNology badge */
function drawMascotBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  // Double hexagon backdrop
  ctx.strokeStyle = '#14171D';
  ctx.lineWidth = 4;
  drawPolygon(ctx, cx + 14, cy + 16, 76, 6, 0);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  drawPolygon(ctx, cx + 14, cy + 16, 62, 6, 0);
  ctx.stroke();

  // Stylized orange squirrel / tech mascot peeking above badge
  ctx.fillStyle = '#F57C00';
  ctx.strokeStyle = '#14171D';
  ctx.lineWidth = 3.5;

  // Curved bushy tail on left
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy - 16);
  ctx.bezierCurveTo(cx - 64, cy - 26, cx - 72, cy - 82, cx - 32, cy - 86);
  ctx.bezierCurveTo(cx - 46, cy - 64, cx - 32, cy - 42, cx - 4, cy - 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Body + Head
  ctx.beginPath();
  ctx.ellipse(cx + 8, cy - 30, 26, 20, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx + 12, cy - 58, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ears
  ctx.beginPath();
  ctx.ellipse(cx - 2, cy - 78, 7, 11, -0.35, 0, Math.PI * 2);
  ctx.ellipse(cx + 22, cy - 77, 7, 10, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Light cream face muzzle
  ctx.fillStyle = '#FFE0B2';
  ctx.beginPath();
  ctx.ellipse(cx + 16, cy - 54, 13, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes & smile
  ctx.fillStyle = '#14171D';
  ctx.beginPath();
  ctx.arc(cx + 9, cy - 62, 3.2, 0, Math.PI * 2);
  ctx.arc(cx + 21, cy - 61, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Text banner across hexagon
  drawOutlinedText(
    ctx,
    'intechNology',
    cx + 2,
    cy + 14,
    '900 38px "Plus Jakarta Sans", Arial, sans-serif',
    '#FFFFFF',
    8
  );
  drawOutlinedText(
    ctx,
    'internet y tecnología',
    cx + 2,
    cy + 46,
    '800 22px "Plus Jakarta Sans", Arial, sans-serif',
    '#F57C00',
    6
  );

  // Accent dots & triangle under badge (matching reference Image 4)
  ctx.fillStyle = '#14171D';
  ctx.beginPath();
  ctx.arc(cx + 4, cy + 126, 12, 0, Math.PI * 2);
  ctx.arc(cx + 48, cy + 126, 12, 0, Math.PI * 2);
  ctx.fill();
  drawTriangle(ctx, cx + 114, cy + 88, 16, Math.PI / 2, true);
  ctx.restore();
}

/** Draws the glossy orange/white globe with black fiber-optic cable and rainbow fiber bundle */
function drawFrontGlobeAndFiber(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();

  // Subtle shadow under globe
  ctx.beginPath();
  ctx.arc(cx + 4, cy + 8, r + 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20, 24, 32, 0.14)';
  ctx.fill();

  // Clip globe sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Base metallic-white / orange-lit globe gradient
  const sphereGrad = ctx.createRadialGradient(
    cx + r * 0.25,
    cy - r * 0.35,
    r * 0.08,
    cx - r * 0.15,
    cy + r * 0.15,
    r * 1.15
  );
  sphereGrad.addColorStop(0, '#FFFFFF');
  sphereGrad.addColorStop(0.38, '#E7E9EF');
  sphereGrad.addColorStop(0.72, '#D7A376');
  sphereGrad.addColorStop(1, '#D86304');
  ctx.fillStyle = sphereGrad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Stylized orange continents matching Image 4
  const landGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  landGrad.addColorStop(0, '#F57F17');
  landGrad.addColorStop(0.55, '#E65C00');
  landGrad.addColorStop(1, '#B84300');
  ctx.fillStyle = landGrad;

  // Upper-left / northern landmass
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.9, cy - r * 0.55);
  ctx.bezierCurveTo(cx - r * 0.5, cy - r * 0.92, cx + r * 0.35, cy - r * 0.95, cx + r * 0.6, cy - r * 0.55);
  ctx.bezierCurveTo(cx + r * 0.3, cy - r * 0.45, cx + r * 0.05, cy - r * 0.65, cx - r * 0.1, cy - r * 0.38);
  ctx.bezierCurveTo(cx - r * 0.38, cy - r * 0.22, cx - r * 0.72, cy - r * 0.35, cx - r * 0.9, cy - r * 0.55);
  ctx.fill();

  // Western/lower-left sweeping landmass
  ctx.beginPath();
  ctx.moveTo(cx - r * 1.05, cy - r * 0.1);
  ctx.bezierCurveTo(cx - r * 0.55, cy - r * 0.05, cx - r * 0.42, cy + r * 0.32, cx - r * 0.22, cy + r * 0.52);
  ctx.bezierCurveTo(cx - r * 0.42, cy + r * 0.85, cx - r * 0.85, cy + r * 0.88, cx - r * 1.05, cy + r * 0.3);
  ctx.fill();

  // Lower-right sweeping landmass
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.12, cy + r * 0.15);
  ctx.bezierCurveTo(cx + r * 0.58, cy + r * 0.08, cx + r * 0.95, cy + r * 0.28, cx + r * 0.82, cy + r * 0.75);
  ctx.bezierCurveTo(cx + r * 0.48, cy + r * 1.02, cx - r * 0.15, cy + r * 1.05, cx - r * 0.22, cy + r * 0.75);
  ctx.bezierCurveTo(cx + r * 0.08, cy + r * 0.62, cx + r * 0.02, cy + r * 0.35, cx + r * 0.12, cy + r * 0.15);
  ctx.fill();

  // Crisp glossy specular crescent on top-right
  const specGrad = ctx.createRadialGradient(
    cx + r * 0.28,
    cy - r * 0.42,
    4,
    cx + r * 0.28,
    cy - r * 0.42,
    r * 0.52
  );
  specGrad.addColorStop(0, 'rgba(255,255,255,0.68)');
  specGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = specGrad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Subtle limb darkening rim
  const rimGrad = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r);
  rimGrad.addColorStop(0, 'rgba(0,0,0,0)');
  rimGrad.addColorStop(1, 'rgba(30,22,18,0.28)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  // Black wrapped ribbed fiber cable looping around globe and trailing out bottom-right
  const drawCableBand = (yOff: number, width: number, isHighlight: boolean) => {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.97, cy - r * 0.42 + yOff);
    ctx.bezierCurveTo(
      cx - r * 0.52,
      cy + r * 0.02 + yOff,
      cx + r * 0.38,
      cy + r * 0.2 + yOff,
      cx + r * 1.04,
      cy + r * 0.12 + yOff
    );
    ctx.lineCap = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = isHighlight ? 'rgba(255,255,255,0.26)' : '#14171D';
    ctx.stroke();
  };

  // Shadow underneath wrapped cable
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 66;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.95, cy - r * 0.18);
  ctx.bezierCurveTo(cx - r * 0.45, cy + r * 0.24, cx + r * 0.4, cy + r * 0.38, cx + r * 1.02, cy + r * 0.32);
  ctx.stroke();
  ctx.restore();

  // 4 parallel glossy black cable wraps
  [-22, -6, 10, 26].forEach((offset) => {
    drawCableBand(offset, 16, false);
    drawCableBand(offset - 3.5, 4, true);
  });

  // Cable tail curving down-right and looping left toward bottom center
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.94, cy + r * 0.25);
  ctx.bezierCurveTo(cx + r * 1.65, cy + r * 0.55, cx + r * 1.85, cy + r * 1.08, cx + r * 1.18, cy + r * 1.24);
  ctx.lineWidth = 26;
  ctx.strokeStyle = '#15181F';
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.stroke();

  // Metallic stripped braided sleeve at end of loop
  const fx = cx + r * 1.18;
  const fy = cy + r * 1.24;
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(-0.34);
  const metalGrad = ctx.createLinearGradient(0, -18, 0, 18);
  metalGrad.addColorStop(0, '#E8ECF2');
  metalGrad.addColorStop(0.45, '#9BA3B0');
  metalGrad.addColorStop(1, '#4C535F');
  ctx.fillStyle = metalGrad;
  ctx.beginPath();
  ctx.roundRect(-42, -16, 48, 32, 6);
  ctx.fill();
  ctx.strokeStyle = '#1D2129';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Vivid multi-colored fiber-optic buffer tubes emerging leftward
  const fiberColors = [
    '#F59E0B',
    '#EF4444',
    '#EC4899',
    '#8B5CF6',
    '#2563EB',
    '#06B6D4',
    '#10B981',
    '#FACC15',
    '#3B82F6',
  ];
  fiberColors.forEach((col, idx) => {
    const ty = -18 + idx * 4.5;
    const len = 56 + ((idx * 17) % 24);
    ctx.strokeStyle = '#111317';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(-40, ty);
    ctx.lineTo(-40 - len, ty + (idx - 4) * 2.2);
    ctx.stroke();

    ctx.strokeStyle = col;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-40, ty);
    ctx.lineTo(-40 - len, ty + (idx - 4) * 2.2);
    ctx.stroke();

    // Fine glowing amber/white optical core strand tips
    ctx.strokeStyle = '#FF9F1C';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-40 - len, ty + (idx - 4) * 2.2);
    ctx.lineTo(-40 - len - 38, ty + (idx - 4) * 4.5);
    ctx.stroke();

    ctx.fillStyle = '#FFF3C4';
    ctx.beginPath();
    ctx.arc(-40 - len - 38, ty + (idx - 4) * 4.5, 2.3, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
  ctx.restore();
  ctx.restore();
}

/** Draws one rising fiber-optic cable bundle for the back of Pedro's polo */
function drawBackFiberBundle(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  topX: number,
  topY: number,
  sheathWidth: number,
  twinSplit: boolean,
  seed: number
) {
  const rand = mulberry32(seed);
  ctx.save();

  // Outer orange glow contour around black sheath (matches Image 2 & 3)
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(baseX, baseY);
  ctx.quadraticCurveTo((baseX + topX) * 0.5 - 10, (baseY + topY) * 0.5, topX, topY);
  ctx.strokeStyle = '#F57C00';
  ctx.lineWidth = sheathWidth + 10;
  ctx.stroke();

  // Glossy black outer jacket
  ctx.beginPath();
  ctx.moveTo(baseX, baseY);
  ctx.quadraticCurveTo((baseX + topX) * 0.5 - 10, (baseY + topY) * 0.5, topX, topY);
  ctx.strokeStyle = '#15171C';
  ctx.lineWidth = sheathWidth;
  ctx.stroke();

  // Specular glossy highlight ribbon down black cable jacket
  ctx.beginPath();
  ctx.moveTo(baseX - sheathWidth * 0.14, baseY);
  ctx.quadraticCurveTo(
    (baseX + topX) * 0.5 - 10 - sheathWidth * 0.14,
    (baseY + topY) * 0.5,
    topX - sheathWidth * 0.14,
    topY + 12
  );
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = sheathWidth * 0.18;
  ctx.stroke();

  const tubes = twinSplit
    ? [
        { cx: topX - sheathWidth * 0.34, cy: topY - 12, w: sheathWidth * 0.52, h: 78 },
        { cx: topX + sheathWidth * 0.34, cy: topY - 16, w: sheathWidth * 0.52, h: 82 },
      ]
    : [{ cx: topX, cy: topY - 20, w: sheathWidth * 0.78, h: 96 }];

  const strandPalette = [
    '#FACC15',
    '#06B6D4',
    '#2563EB',
    '#EC4899',
    '#EF4444',
    '#F97316',
    '#22C55E',
    '#1F2937',
    '#38BDF8',
    '#FB7185',
  ];

  // Draw dense colorful fiber-optic strands first behind tube lip
  for (const tube of tubes) {
    const strandCount = twinSplit ? 16 : 26;
    for (let i = 0; i < strandCount; i++) {
      const t = (i / (strandCount - 1)) * 2 - 1;
      const sx = tube.cx + t * (tube.w * 0.44);
      const sy = tube.cy - tube.h * 0.42;
      const spreadX = sx + t * (twinSplit ? 18 : 26) + (rand() - 0.5) * 8;
      const strandLen = (twinSplit ? 105 : 155) + rand() * 35;
      const ey = sy - strandLen;

      // Subtle orange outer edge halo on outer strands
      if (i === 0 || i === strandCount - 1) {
        ctx.strokeStyle = '#F57C00';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(spreadX, ey);
        ctx.stroke();
      }

      // Dark outline for crispness
      ctx.strokeStyle = '#111317';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(spreadX, ey);
      ctx.stroke();

      // Colorful inner wire
      ctx.strokeStyle = strandPalette[(i * 3 + Math.floor(rand() * 3)) % strandPalette.length];
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(spreadX, ey);
      ctx.stroke();

      // Bright tip highlight
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(spreadX, ey, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Draw orange inner jackets cleanly wrapping base of fiber strands
  for (const tube of tubes) {
    const grad = ctx.createLinearGradient(tube.cx - tube.w / 2, 0, tube.cx + tube.w / 2, 0);
    grad.addColorStop(0, '#C2410C');
    grad.addColorStop(0.32, '#FB923C');
    grad.addColorStop(0.65, '#EA580C');
    grad.addColorStop(1, '#9A3412');

    ctx.fillStyle = grad;
    ctx.strokeStyle = '#14171D';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(tube.cx - tube.w / 2, tube.cy - tube.h / 2, tube.w, tube.h, 12);
    ctx.fill();
    ctx.stroke();

    // Inner dark rim ellipse
    ctx.fillStyle = '#14171D';
    ctx.beginPath();
    ctx.ellipse(tube.cx, tube.cy - tube.h / 2 + 4, tube.w * 0.44, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * High-res Front Polo Texture (1024x1024)
 * Left = Pedro's right side (-X), Right = Pedro's left side (+X)
 */
export function createPoloFrontTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 1024);
  drawPoloBaseFabric(ctx, 1024, 1024, 101);

  // --- Black circuit board patterns (Front) ---
  drawMicrochip(ctx, 185, 86, 52);

  // Upper-left circuits
  drawCircuitTrace(ctx, [[22, 130], [110, 130], [160, 185], [160, 265], [105, 320], [105, 480]], 3.2, 6);
  drawCircuitTrace(ctx, [[110, 80], [150, 120], [235, 120], [275, 165], [355, 165]], 3.0, 5.5);
  drawCircuitTrace(ctx, [[48, 225], [105, 225], [140, 260], [140, 560], [85, 625], [85, 920]], 3.0, 5.5);
  drawCircuitTrace(ctx, [[190, 355], [190, 485]], 3.0, 6);
  drawCircuitTrace(ctx, [[45, 380], [92, 430], [92, 540]], 2.8, 5);
  drawCircuitTrace(ctx, [[32, 680], [98, 745], [98, 945]], 2.8, 5);
  drawTriangle(ctx, 76, 445, 22, -Math.PI / 2, false);
  drawTriangle(ctx, 178, 536, 20, Math.PI / 2, false);

  // Upper-right circuits (around placket and left chest)
  drawCircuitTrace(ctx, [[540, 172], [690, 172], [735, 215]], 3.0, 6);
  drawCircuitTrace(ctx, [[545, 205], [635, 205], [675, 245]], 3.0, 6);
  drawCircuitTrace(ctx, [[910, 120], [860, 170], [860, 320], [915, 385], [915, 680]], 3.0, 5.5);
  drawCircuitTrace(ctx, [[950, 220], [895, 285], [895, 515]], 2.8, 5);
  drawTriangle(ctx, 770, 182, 24, 0, false);
  drawTriangle(ctx, 845, 166, 28, 0, false);
  drawTriangle(ctx, 785, 58, 12, 0, true);
  drawTriangle(ctx, 822, 58, 12, 0, true);

  // Placket accent dots
  ctx.fillStyle = '#14171D';
  ctx.beginPath();
  ctx.arc(572, 130, 8, 0, Math.PI * 2);
  ctx.arc(602, 130, 10, 0, Math.PI * 2);
  ctx.arc(542, 315, 11, 0, Math.PI * 2);
  ctx.fill();

  // --- Right Chest Logo (Viewer's left): Mascot + intechNology / internet y tecnología ---
  drawMascotBadge(ctx, 295, 318);

  // --- Left Chest Logo (Viewer's right): Ciber / intechNology ---
  drawOutlinedText(
    ctx,
    'Ciber',
    718,
    272,
    '900 44px "Plus Jakarta Sans", Arial, sans-serif',
    '#F57C00',
    9
  );
  // Orange divider line
  ctx.save();
  ctx.fillStyle = '#F57C00';
  ctx.strokeStyle = '#14171D';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(610, 294, 216, 10, 5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  drawOutlinedText(
    ctx,
    'intechNology',
    718,
    334,
    '900 42px "Plus Jakarta Sans", Arial, sans-serif',
    '#FFFFFF',
    9
  );

  // --- Lower-Left Front: Orange & White Globe + Black Wrapped Cable + Colorful Fiber ---
  drawFrontGlobeAndFiber(ctx, 305, 695, 160);

  // --- Lower-Right Front: Vertical intechNology + internet y tecnología ---
  ctx.save();
  ctx.translate(715, 700);
  ctx.rotate(-Math.PI / 2);
  drawOutlinedText(
    ctx,
    'intechNology',
    0,
    0,
    '900 74px "Plus Jakarta Sans", Arial, sans-serif',
    '#FFFFFF',
    13
  );
  ctx.restore();

  ctx.save();
  ctx.translate(794, 700);
  ctx.rotate(-Math.PI / 2);
  drawOutlinedText(
    ctx,
    'internet y tecnología',
    0,
    0,
    '800 44px "Plus Jakarta Sans", Arial, sans-serif',
    '#F57C00',
    10
  );
  ctx.restore();

  // Subtle waist hem stitch
  ctx.strokeStyle = 'rgba(30,35,44,0.22)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.moveTo(0, 998);
  ctx.lineTo(1024, 998);
  ctx.stroke();

  return finalizeColorTexture(canvas, maxAnisotropy);
}

/**
 * High-res Back Polo Texture (1024x1024)
 * Left = Pedro's left side (+X, viewer's left in back view), Right = Pedro's right side (-X)
 */
export function createPoloBackTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 1024);
  drawPoloBaseFabric(ctx, 1024, 1024, 202);

  // --- Back Circuit Board Artwork ---
  // Large concentric circuit rings on upper-left back
  ctx.save();
  ctx.strokeStyle = '#14171D';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(215, 195, 138, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(215, 195, 98, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#14171D';
  ctx.beginPath();
  ctx.arc(215, 195, 36, 0, Math.PI * 2);
  ctx.fill();

  // Small double rings at top center under collar
  [412, 488].forEach((rx) => {
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(rx, 46, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#14171D';
    ctx.beginPath();
    ctx.arc(rx, 46, 7, 0, Math.PI * 2);
    ctx.fill();
  });

  // Circuit traces across upper back & down left flank
  drawCircuitTrace(ctx, [[215, 195], [405, 195]], 3.2);
  drawCircuitTrace(ctx, [[540, 26], [645, 26], [695, 76], [855, 76]], 3.0, 5);
  drawCircuitTrace(ctx, [[120, 290], [120, 480], [175, 535], [175, 675]], 3.2, 6);
  drawCircuitTrace(ctx, [[185, 315], [185, 595], [125, 655]], 3.2, 6);
  drawCircuitTrace(ctx, [[250, 355], [250, 560]], 3.0, 6);
  drawCircuitTrace(ctx, [[85, 540], [140, 595], [140, 880]], 3.0, 5);

  // Lower-left concentric node & triangles
  ctx.strokeStyle = '#14171D';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(178, 765, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#14171D';
  ctx.beginPath();
  ctx.arc(178, 765, 18, 0, Math.PI * 2);
  ctx.fill();

  drawTriangle(ctx, 264, 678, 30, Math.PI / 2, false);
  drawTriangle(ctx, 182, 922, 22, Math.PI / 2, false);
  drawTriangle(ctx, 840, 86, 13, 0, true);
  drawTriangle(ctx, 880, 86, 13, 0, true);

  // Mid-left double hexagon with solid black core (prominent in Image 2 & 3)
  ctx.strokeStyle = '#14171D';
  ctx.lineWidth = 4;
  drawPolygon(ctx, 378, 488, 74, 6, 0);
  ctx.stroke();
  ctx.lineWidth = 3;
  drawPolygon(ctx, 378, 488, 56, 6, 0);
  ctx.stroke();
  ctx.fillStyle = '#14171D';
  drawPolygon(ctx, 378, 488, 36, 6, 0);
  ctx.fill();

  // Dots and small triangle under hexagon
  ctx.beginPath();
  ctx.arc(360, 586, 11, 0, Math.PI * 2);
  ctx.arc(400, 586, 11, 0, Math.PI * 2);
  ctx.fill();
  drawTriangle(ctx, 472, 548, 15, Math.PI / 2, true);
  ctx.restore();

  // --- Upper Back Main Brand Graphics: Ciber (Orange) over intechNology (White) ---
  drawOutlinedText(
    ctx,
    'Ciber',
    512,
    182,
    '900 144px "Plus Jakarta Sans", Arial, sans-serif',
    '#F57C00',
    22
  );

  // Horizontal orange bar with black outline & end circles
  ctx.save();
  ctx.fillStyle = '#F57C00';
  ctx.strokeStyle = '#14171D';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(156, 240, 712, 20, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  drawOutlinedText(
    ctx,
    'intechNology',
    512,
    344,
    '900 120px "Plus Jakarta Sans", Arial, sans-serif',
    '#FFFFFF',
    20
  );

  // --- Lower Back Twin Rising Fiber-Optic Cable Graphics ---
  // Left shorter twin-split fiber cable
  drawBackFiberBundle(ctx, 438, 1030, 444, 818, 128, true, 303);
  // Right taller fiber cable
  drawBackFiberBundle(ctx, 648, 1030, 732, 652, 124, false, 404);

  // Subtle waist hem stitch
  ctx.strokeStyle = 'rgba(30,35,44,0.22)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.moveTo(0, 998);
  ctx.lineTo(1024, 998);
  ctx.stroke();

  return finalizeColorTexture(canvas, maxAnisotropy);
}

/** Short-sleeve heather gray circuit artwork texture */
export function createPoloSleeveTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  drawPoloBaseFabric(ctx, 512, 512, 505);

  ctx.save();
  ctx.strokeStyle = '#14171D';
  ctx.fillStyle = '#14171D';

  // Prominent concentric circuit circles matching Images 1-4 sleeves
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(165, 240, 94, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(165, 240, 32, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(385, 280, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(385, 280, 24, 0, Math.PI * 2);
  ctx.fill();

  drawCircuitTrace(ctx, [[0, 120], [115, 120], [165, 170], [285, 170], [340, 225], [512, 225]], 3.5);
  drawCircuitTrace(ctx, [[40, 370], [150, 370], [220, 440], [360, 440]], 3.2, 9);
  drawCircuitTrace(ctx, [[260, 60], [330, 130], [450, 130]], 3.2, 8);
  drawTriangle(ctx, 275, 315, 18, 0, true);
  drawTriangle(ctx, 75, 170, 16, Math.PI / 2, false);
  ctx.restore();

  return finalizeColorTexture(canvas, maxAnisotropy);
}

/** Fine cotton pique bump map */
export function createFabricBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  const rand = mulberry32(606);
  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      const weave = ((x + y) % 4 === 0 ? 18 : -14) + (rand() - 0.5) * 14;
      const v = Math.max(0, Math.min(255, Math.round(128 + weave)));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  return finalizeDataTexture(canvas, maxAnisotropy, [6, 6]);
}

/** Dark indigo denim twill texture + subtle thigh fade */
export function createDenimColorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#1B2D47');
  grad.addColorStop(0.32, '#243C5E');
  grad.addColorStop(0.5, '#2A456A');
  grad.addColorStop(0.68, '#243C5E');
  grad.addColorStop(1, '#1B2D47');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Diagonal denim twill threads
  ctx.save();
  ctx.strokeStyle = 'rgba(200, 218, 245, 0.065)';
  ctx.lineWidth = 1.2;
  for (let i = -512; i < 1024; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 512, 512);
    ctx.stroke();
  }
  const rand = mulberry32(707);
  for (let i = 0; i < 4500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(8,14,26,0.09)';
    ctx.fillRect(x, y, 2, 4);
  }
  ctx.restore();

  return finalizeColorTexture(canvas, maxAnisotropy, [2, 3]);
}

export function createDenimBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#9C9C9C';
  ctx.lineWidth = 1.5;
  for (let i = -256; i < 512; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }
  return finalizeDataTexture(canvas, maxAnisotropy, [5, 7]);
}

/** Pebbled saddle-brown leather for belt, tool pouch & boots */
export function createLeatherColorTexture(
  baseHex: string,
  darkHex: string,
  maxAnisotropy: number,
  seed: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const rand = mulberry32(seed);
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 1 + rand() * 2.4;
    ctx.fillStyle = rand() > 0.45 ? darkHex : 'rgba(255,220,185,0.08)';
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return finalizeColorTexture(canvas, maxAnisotropy, [2, 2]);
}

export function createLeatherBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  const rand = mulberry32(808);
  for (let i = 0; i < 2600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const v = Math.round(105 + rand() * 48);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + rand() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeDataTexture(canvas, maxAnisotropy, [3, 3]);
}

/** Hair combed-back parallel ridge bump map */
export function createHairBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 3) {
    const wave = Math.sin((x / 256) * Math.PI * 42) * 34;
    const v = Math.max(0, Math.min(255, Math.round(128 + wave)));
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, 0, 2, 256);
  }
  return finalizeDataTexture(canvas, maxAnisotropy, [2, 2]);
}

/** Expressive cartoon brown iris texture */
export function createEyeIrisTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const cx = 128;
  const cy = 128;

  // Outer limbal ring
  const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 126);
  grad.addColorStop(0, '#120A05');
  grad.addColorStop(0.36, '#140B06');
  grad.addColorStop(0.41, '#7D451C');
  grad.addColorStop(0.68, '#5C2E0E');
  grad.addColorStop(0.88, '#2C1507');
  grad.addColorStop(1, '#1A0D05');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle iris radial fibers
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 48; i++) {
    ctx.rotate((Math.PI * 2) / 48);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(210, 145, 78, 0.22)' : 'rgba(30, 12, 4, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(52, 0);
    ctx.lineTo(110, 0);
    ctx.stroke();
  }
  ctx.restore();

  // Warm lower crescent highlight inside iris
  const crescent = ctx.createRadialGradient(cx, cy + 44, 6, cx, cy + 44, 64);
  crescent.addColorStop(0, 'rgba(235, 168, 92, 0.48)');
  crescent.addColorStop(1, 'rgba(235, 168, 92, 0)');
  ctx.fillStyle = crescent;
  ctx.fillRect(0, 0, 256, 256);

  // Deep pupil
  ctx.fillStyle = '#0D0908';
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.fill();

  // Crisp studio catchlights
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(cx - 28, cy - 30, 16, 13, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + 26, cy + 26, 6.5, 0, Math.PI * 2);
  ctx.fill();

  return finalizeColorTexture(canvas, maxAnisotropy);
}

/** Soft radial floor contact shadow under boots */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  // Two soft boot footprints + wide subtle ambient floor occlusion
  const drawRadial = (x: number, y: number, rx: number, ry: number, alpha: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(18, 24, 38, ${alpha})`);
    g.addColorStop(0.55, `rgba(18, 24, 38, ${alpha * 0.45})`);
    g.addColorStop(1, 'rgba(18, 24, 38, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Broad soft studio grounding halo
  drawRadial(128, 128, 122, 62, 0.22);
  // Left & right boot anchor shadows
  drawRadial(88, 128, 38, 52, 0.44);
  drawRadial(168, 128, 38, 52, 0.44);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
