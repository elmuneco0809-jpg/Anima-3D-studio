import * as THREE from 'three';

/**
 * Procedural CanvasTexture & PBR material factory for Historical Civilization Expansion Vol. 01.
 * Zero external image dependencies (zero 404s). Cached globally and sized cleanly for iPhone 11 GPU budgets.
 */

export interface CivilizationTextureSet {
  travertineMarble: THREE.CanvasTexture;
  byzantineBrickBand: THREE.CanvasTexture;
  cobblestone: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  goldMosaic: THREE.CanvasTexture;
  bathroomTile: THREE.CanvasTexture;
  waterRippleBump: THREE.CanvasTexture;
  soapSheenMap: THREE.CanvasTexture;
}

let cachedTextures: CivilizationTextureSet | null = null;

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  srgb = true,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function buildTravertineTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#e7dcc8';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle warm mineral bands
  for (let y = 0; y < 256; y += 8) {
    const shade = 224 + Math.round(Math.sin(y * 0.17) * 10);
    ctx.fillStyle = `rgb(${shade}, ${shade - 12}, ${shade - 30})`;
    ctx.fillRect(0, y, 256, 5);
  }
  // Ashlar joint lines
  ctx.strokeStyle = 'rgba(138, 121, 98, 0.35)';
  ctx.lineWidth = 2;
  for (let r = 0; r < 4; r++) {
    const y = r * 64;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    const offset = (r % 2) * 64;
    for (let col = 0; col < 2; col++) {
      const x = (col * 128 + offset) % 256;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 64);
      ctx.stroke();
    }
  }
  return configureTexture(c, 2, 2, true, anisotropy);
}

function buildByzantineBrickBandTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#d9c7ab';
  ctx.fillRect(0, 0, 256, 256);
  // Alternating pale limestone & terracotta-red Byzantine opus mixtum courses
  for (let row = 0; row < 8; row++) {
    const isBrick = row % 3 === 1;
    const y = row * 32;
    ctx.fillStyle = isBrick ? '#b35c43' : row % 2 === 0 ? '#dfd0b8' : '#d1bfa2';
    ctx.fillRect(0, y + 1, 256, 30);
    ctx.strokeStyle = 'rgba(92, 74, 58, 0.32)';
    ctx.lineWidth = 2;
    const step = isBrick ? 42 : 64;
    const off = (row % 2) * (step * 0.5);
    for (let x = off; x < 256; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 32);
      ctx.stroke();
    }
  }
  return configureTexture(c, 3, 2, true, anisotropy);
}

function buildCobblestoneTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#8b8378';
  ctx.fillRect(0, 0, 256, 256);
  const tones = ['#a89e8f', '#9a9082', '#b3a99a', '#8e8579'];
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * 16;
    for (let col = 0; col < 8; col++) {
      const x = (col * 32 + off) % 256;
      const y = row * 32;
      ctx.fillStyle = tones[(row * 5 + col * 3) % tones.length];
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, 27, 27, 6);
      ctx.fill();
    }
  }
  return configureTexture(c, 6, 6, true, anisotropy);
}

function buildWoodPlankTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#8f623d';
  ctx.fillRect(0, 0, 256, 256);
  const planks = ['#9c6c45', '#875b38', '#a5764e', '#7e5332'];
  for (let i = 0; i < 6; i++) {
    const y = Math.floor((i * 256) / 6);
    ctx.fillStyle = planks[i % planks.length];
    ctx.fillRect(0, y + 1, 256, 40);
    ctx.strokeStyle = 'rgba(54, 33, 18, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, y + 14);
    ctx.bezierCurveTo(85, y + 10, 170, y + 22, 256, y + 14);
    ctx.stroke();
  }
  return configureTexture(c, 2, 2, true, anisotropy);
}

function buildGoldMosaicTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#c89b3b';
  ctx.fillRect(0, 0, 256, 256);
  const tiles = ['#e0b74f', '#c99733', '#f2cf6c', '#b78228', '#2c598a'];
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      const borderBand = y < 32 || y >= 224;
      ctx.fillStyle = borderBand
        ? (x / 16) % 2 === 0
          ? '#295384'
          : '#e8c15a'
        : tiles[((x >> 4) * 7 + (y >> 4) * 3) % 4];
      ctx.fillRect(x + 1, y + 1, 14, 14);
    }
  }
  return configureTexture(c, 2, 1, true, anisotropy);
}

function buildBathroomTileTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#dde7ec';
  ctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    for (let col = 0; col < 8; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#f6fafc' : '#eaf2f6';
      ctx.fillRect(col * 32 + 1, r * 32 + 1, 30, 30);
    }
  }
  return configureTexture(c, 4, 4, true, anisotropy);
}

function buildWaterRippleBumpTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const wave =
        Math.sin((x / 256) * Math.PI * 6 + Math.cos((y / 256) * Math.PI * 4)) * 0.5 +
        Math.cos((y / 256) * Math.PI * 8) * 0.5;
      const g = Math.max(40, Math.min(220, Math.round(128 + wave * 55)));
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(x, y, 4, 4);
    }
  }
  return configureTexture(c, 4, 4, false, anisotropy);
}

function buildSoapSheenTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128);
  const grad = ctx.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, '#fff7fb');
  grad.addColorStop(0.5, '#f5c7da');
  grad.addColorStop(1, '#fbe6ef');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 24, 100, 80);
  return configureTexture(c, 1, 1, true, anisotropy);
}

function makeHeadlessFallbackTexture(hex = 0xd8cab4): THREE.CanvasTexture {
  const data = new Uint8Array([
    (hex >> 16) & 255,
    (hex >> 8) & 255,
    hex & 255,
    255,
  ]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex as unknown as THREE.CanvasTexture;
}

export function getCivilizationTextures(maxAnisotropy = 4): CivilizationTextureSet {
  if (cachedTextures) return cachedTextures;
  if (typeof document === 'undefined') {
    cachedTextures = {
      travertineMarble: makeHeadlessFallbackTexture(0xe7dcc8),
      byzantineBrickBand: makeHeadlessFallbackTexture(0xd9c7ab),
      cobblestone: makeHeadlessFallbackTexture(0x8b8378),
      woodPlank: makeHeadlessFallbackTexture(0x8f623d),
      goldMosaic: makeHeadlessFallbackTexture(0xc89b3b),
      bathroomTile: makeHeadlessFallbackTexture(0xdde7ec),
      waterRippleBump: makeHeadlessFallbackTexture(0x808080),
      soapSheenMap: makeHeadlessFallbackTexture(0xf5c7da),
    };
    return cachedTextures;
  }
  const aniso = Math.max(1, Math.min(4, maxAnisotropy));
  cachedTextures = {
    travertineMarble: buildTravertineTexture(aniso),
    byzantineBrickBand: buildByzantineBrickBandTexture(aniso),
    cobblestone: buildCobblestoneTexture(aniso),
    woodPlank: buildWoodPlankTexture(aniso),
    goldMosaic: buildGoldMosaicTexture(aniso),
    bathroomTile: buildBathroomTileTexture(aniso),
    waterRippleBump: buildWaterRippleBumpTexture(aniso),
    soapSheenMap: buildSoapSheenTexture(aniso),
  };
  return cachedTextures;
}

export function disposeCivilizationTextures(): void {
  if (!cachedTextures) return;
  Object.values(cachedTextures).forEach((tex) => tex.dispose());
  cachedTextures = null;
}
