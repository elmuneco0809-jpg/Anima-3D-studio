import * as THREE from 'three';

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates a warm light-oak stylized cartoon wood grain texture (soft matte aesthetic matching Pedro).
 */
export function createLightWoodTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = createCanvas(512, 512);
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(401);

  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#dfc096');
  grad.addColorStop(0.5, '#e7cba3');
  grad.addColorStop(1, '#dcba8e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal plank tone bands
  const plankCount = 5;
  const plankH = 512 / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const shade = (rand() - 0.5) * 14;
    ctx.fillStyle =
      shade > 0 ? `rgba(255,244,225,${Math.abs(shade) / 140})` : `rgba(145,98,52,${Math.abs(shade) / 150})`;
    ctx.fillRect(0, p * plankH, 512, plankH);

    // Subtle plank join seam
    ctx.fillStyle = 'rgba(138,94,52,0.14)';
    ctx.fillRect(0, p * plankH, 512, 1.5);
  }

  // Smooth organic wood grain waves
  for (let i = 0; i < 95; i++) {
    const yBase = rand() * 512;
    const amp = 2 + rand() * 5;
    const freq = 0.008 + rand() * 0.012;
    const phase = rand() * Math.PI * 2;
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(155,105,58,0.12)' : 'rgba(255,242,218,0.14)';
    ctx.lineWidth = 1.2 + rand() * 2.2;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const y = yBase + Math.sin(x * freq + phase) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a subtle matte wood grain bump texture.
 */
export function createLightWoodBumpTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = createCanvas(256, 256);
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(402);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 80; i++) {
    const y = rand() * 256;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(205,205,205,0.22)' : 'rgba(65,65,65,0.20)';
    ctx.lineWidth = 1 + rand() * 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + (rand() - 0.5) * 6, 170, y + (rand() - 0.5) * 6, 256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp 16:9 (1024x576) stylized video-call test image for the monitor screen.
 * Designed with upright Spanish text, circular avatars, and clean call bar so it is immediately
 * obvious that the texture maps upright and without horizontal/vertical distortion.
 */
export function createVideoCallTestTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const W = 1024;
  const H = 576;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d')!;

  // Clean modern soft-slate video call backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#172033');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Top call status bar
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, W, 62);
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.roundRect(24, 17, 14, 28, 5);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('intechNology · Videollamada de prueba', 52, 32);

  // Live duration pill (right side of header)
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(W - 186, 14, 160, 34, 17);
  ctx.fill();
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(W - 162, 31, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('HD · 04:18', W - 144, 32);

  // Helper to draw a crisp cartoon participant tile
  const drawParticipantCard = (
    x: number,
    y: number,
    w: number,
    h: number,
    bgTop: string,
    bgBot: string,
    shirtColor: string,
    skinColor: string,
    hairColor: string,
    name: string,
    role: string,
    hasMustache: boolean,
    activeSpeaker: boolean
  ) => {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 22);
    ctx.clip();

    const cardGrad = ctx.createLinearGradient(x, y, x, y + h);
    cardGrad.addColorStop(0, bgTop);
    cardGrad.addColorStop(1, bgBot);
    ctx.fillStyle = cardGrad;
    ctx.fillRect(x, y, w, h);

    // Subtle soft window light circle in background
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(x + w * 0.78, y + h * 0.24, w * 0.22, 0, Math.PI * 2);
    ctx.fill();

    const cx = x + w * 0.5;
    const shoulderY = y + h * 0.84;

    // Shoulders / polo shirt
    ctx.fillStyle = shirtColor;
    ctx.beginPath();
    ctx.ellipse(cx, shoulderY + 34, w * 0.34, h * 0.28, 0, Math.PI, 0, false);
    ctx.fill();

    // Polo black collar accent
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(cx - 28, shoulderY - 38);
    ctx.lineTo(cx, shoulderY - 12);
    ctx.lineTo(cx + 28, shoulderY - 38);
    ctx.closePath();
    ctx.fill();

    // Neck
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.roundRect(cx - 22, shoulderY - 68, 44, 44, 14);
    ctx.fill();

    // Rounded cartoon head (true circle/oval verifies 1:1 aspect ratio!)
    const headY = y + h * 0.43;
    const headR = Math.min(w, h) * 0.21;
    // Ears
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(cx - headR * 0.94, headY + 4, headR * 0.22, 0, Math.PI * 2);
    ctx.arc(cx + headR * 0.94, headY + 4, headR * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Face
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.ellipse(cx, headY, headR * 0.92, headR * 1.06, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rounded swept hair cap
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.ellipse(cx, headY - headR * 0.44, headR * 0.96, headR * 0.72, 0, Math.PI, 0, false);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, headY - headR * 0.68, headR * 0.78, headR * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx - headR * 0.33, headY - 2, headR * 0.16, headR * 0.18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + headR * 0.33, headY - 2, headR * 0.16, headR * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3b2416';
    ctx.beginPath();
    ctx.arc(cx - headR * 0.32, headY - 1, headR * 0.09, 0, Math.PI * 2);
    ctx.arc(cx + headR * 0.32, headY - 1, headR * 0.09, 0, Math.PI * 2);
    ctx.fill();

    // Thick eyebrows
    ctx.strokeStyle = hairColor;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - headR * 0.5, headY - headR * 0.28);
    ctx.lineTo(cx - headR * 0.16, headY - headR * 0.29);
    ctx.moveTo(cx + headR * 0.16, headY - headR * 0.29);
    ctx.lineTo(cx + headR * 0.5, headY - headR * 0.28);
    ctx.stroke();

    // Mustache (for Pedro)
    if (hasMustache) {
      ctx.fillStyle = hairColor;
      ctx.beginPath();
      ctx.ellipse(cx, headY + headR * 0.34, headR * 0.34, headR * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Friendly smile
    ctx.strokeStyle = '#7c3f2c';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx, headY + headR * 0.36, headR * 0.24, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();

    // Lower nameplate bar inside tile
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.beginPath();
    ctx.roundRect(x + 16, y + h - 54, w - 32, 40, 12);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(name, x + 30, y + h - 34);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(role, x + w - 30, y + h - 34);
    ctx.textAlign = 'left';

    ctx.restore();

    // Active speaker highlight border
    ctx.strokeStyle = activeSpeaker ? '#f97316' : 'rgba(148,163,184,0.32)';
    ctx.lineWidth = activeSpeaker ? 5 : 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 22);
    ctx.stroke();
  };

  // Main speaker tile (left — Pedro)
  drawParticipantCard(
    28,
    82,
    566,
    396,
    '#dbeafe',
    '#bfdbfe',
    '#b8bec8',
    '#dfa274',
    '#18191d',
    'Pedro · Soporte Técnico',
    'Fibra Óptica',
    true,
    true
  );

  // Right stacked participant tiles (2 callers)
  drawParticipantCard(
    616,
    82,
    380,
    188,
    '#ffedd5',
    '#fed7aa',
    '#334155',
    '#e4ad82',
    '#3a2417',
    'Ana · Central',
    'En línea',
    false,
    false
  );

  drawParticipantCard(
    616,
    290,
    380,
    188,
    '#dcfce7',
    '#bbf7d0',
    '#1e40af',
    '#d6986c',
    '#1f2937',
    'Carlos · Redes',
    'En línea',
    false,
    false
  );

  // Bottom call controls dock inside the monitor screen
  const barY = 502;
  const barH = 54;
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 210, barY, 420, barH, 27);
  ctx.fill();

  const btnColors = ['#334155', '#334155', '#334155', '#ef4444'];
  const btnSymbols = ['MIC', 'CAM', 'RED', 'FIN'];
  btnColors.forEach((col, idx) => {
    const bx = W / 2 - 148 + idx * 98;
    const by = barY + barH / 2;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(bx - 34, by - 18, 68, 36, 18);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(btnSymbols[idx], bx, by + 1);
  });
  ctx.textAlign = 'left';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.flipY = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates crisp front silkscreen icons & labels for the Router fascia
 * aligned directly beneath the three independent status LEDs: Power, Internet, Wi-Fi.
 */
export function createRouterFrontLabelTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const W = 512;
  const H = 128;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#252b36';
  ctx.fillRect(0, 0, W, H);

  // Subtle top highlight groove
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(0, 0, W, 6);

  // Subtle IntechNology brand mark on left side of fascia
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.roundRect(24, 44, 10, 38, 4);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('intech', 42, 56);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText('AX-3000', 42, 78);

  // Three LED labels positioned at u = 0.50, 0.68, 0.86 (matching LED X offsets on front panel)
  const labels = [
    { u: 0.50, text: 'PWR' },
    { u: 0.68, text: 'NET' },
    { u: 0.86, text: 'WIFI' },
  ];

  ctx.textAlign = 'center';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillStyle = '#cbd5e1';
  for (const item of labels) {
    ctx.fillText(item.text, item.u * W, 98);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft matte woven fabric texture for the chair cushion.
 */
export function createCushionFabricTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = createCanvas(256, 256);
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(409);

  ctx.fillStyle = '#3b5169';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(15,23,42,0.08)';
    ctx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.06)';
    ctx.fillRect(x, 0, 2, 256);
  }
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a rounded rectangle THREE.Shape centered at (0, 0).
 */
export function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const r = Math.min(radius, width * 0.49, height * 0.49);
  const hw = width / 2;
  const hh = height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

/**
 * Shifts a group vertically so its bounding box bottom rests strictly at y = 0
 * and horizontally centers X and Z at (0, 0) when requested.
 */
export function groundGroupToOrigin(group: THREE.Group, centerXZ = true): THREE.Vector3 {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // Shift every direct child so root group stays at (0,0,0) with bottom-center origin
  const dx = centerXZ ? -center.x : 0;
  const dy = -box.min.y;
  const dz = centerXZ ? -center.z : 0;
  for (const child of group.children) {
    child.position.x += dx;
    child.position.y += dy;
    child.position.z += dz;
  }
  group.updateMatrixWorld(true);
  return size;
}
