import * as THREE from 'three';

export interface TvBroadcastConfig {
  enabled: boolean;
  channelName: string;
  headline: string;
  ticker: string;
  alertBanner: string;
  accentColor: string;
  showAnchorGraphic: boolean;
  customMediaType: 'procedural' | 'image' | 'video';
  customImageElement?: HTMLImageElement | null;
  customVideoElement?: HTMLVideoElement | null;
}

export function createDefaultTvBroadcastConfig(): TvBroadcastConfig {
  return {
    enabled: true,
    channelName: 'CANAL 7 · FICTICIO',
    headline: 'MADRUGADA INUSUAL: MILES REPORTAN NO PODER DORMIR',
    ticker: 'EMISIÓN FICTICIA · ARCHIVO INSÓLITO · HOSPITALES Y COMERCIOS REGISTRAN ACTIVIDAD SIN PRECEDENTES ·',
    alertBanner: 'EMISIÓN FICTICIA · EN VIVO',
    accentColor: '#c93434',
    showAnchorGraphic: true,
    customMediaType: 'procedural',
  };
}

export interface TvBroadcastScreenHandle {
  texture: THREE.CanvasTexture | THREE.VideoTexture;
  material: THREE.MeshStandardMaterial;
  setConfig: (next: Partial<TvBroadcastConfig>) => void;
  update: (timeSec: number) => void;
  dispose: () => void;
}

export function createTvBroadcastScreen(
  initialConfig?: Partial<TvBroadcastConfig>
): TvBroadcastScreenHandle {
  const cfg: TvBroadcastConfig = { ...createDefaultTvBroadcastConfig(), ...initialConfig };
  const hasDom = typeof document !== 'undefined';
  const canvas = hasDom ? document.createElement('canvas') : null;
  if (canvas) {
    canvas.width = 512;
    canvas.height = 288;
  }
  const ctx = canvas ? canvas.getContext('2d') : null;

  const texture = canvas
    ? new THREE.CanvasTexture(canvas)
    : new THREE.CanvasTexture({ width: 2, height: 2 } as unknown as HTMLCanvasElement);
  texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: texture,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: texture,
    emissiveIntensity: 0.92,
    roughness: 0.25,
    metalness: 0.08,
  });

  let lastDrawSec = -999;

  const drawFrame = (timeSec: number) => {
    if (!ctx || !canvas) return;
    const w = canvas.width;
    const h = canvas.height;
    if (!cfg.enabled) {
      ctx.fillStyle = '#090d14';
      ctx.fillRect(0, 0, w, h);
      material.emissiveIntensity = 0.06;
      texture.needsUpdate = true;
      return;
    }
    material.emissiveIntensity = 0.95;

    if (cfg.customMediaType === 'image' && cfg.customImageElement) {
      ctx.drawImage(cfg.customImageElement, 0, 0, w, h);
      texture.needsUpdate = true;
      return;
    }
    if (cfg.customMediaType === 'video' && cfg.customVideoElement) {
      ctx.drawImage(cfg.customVideoElement, 0, 0, w, h);
      texture.needsUpdate = true;
      return;
    }

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0f2240');
    grad.addColorStop(1, '#1a355b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle studio grid
    ctx.strokeStyle = 'rgba(148, 197, 255, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 24; x < w; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Stylized presenter bust + live bars
    if (cfg.showAnchorGraphic) {
      ctx.fillStyle = '#243c60';
      ctx.fillRect(28, 52, 168, 140);
      ctx.fillStyle = '#d9b092';
      ctx.beginPath();
      ctx.arc(112, 102, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(112, 166, 46, 36, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d1f18';
      ctx.beginPath();
      ctx.arc(112, 95, 22, Math.PI * 1.05, Math.PI * 1.95);
      ctx.fill();
    }

    // Animated telemetry chart box
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(216, 54, 268, 138);
    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('ACTIVIDAD URBANA NOCTURNA (FICCIÓN)', 228, 76);
    for (let i = 0; i < 8; i++) {
      const barH = 26 + Math.round((Math.sin(timeSec * 1.4 + i * 0.75) * 0.5 + 0.5) * 62);
      ctx.fillStyle = i >= 6 ? cfg.accentColor : '#38bdf8';
      ctx.fillRect(232 + i * 30, 178 - barH, 18, barH);
    }

    // Top-left fictional badge + channel tag
    ctx.fillStyle = cfg.accentColor;
    ctx.fillRect(18, 14, 212, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(cfg.alertBanner, 28, 31);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(w - 170, 14, 152, 26);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(cfg.channelName, w - 158, 31);

    // Lower-third headline
    ctx.fillStyle = 'rgba(12, 18, 30, 0.94)';
    ctx.fillRect(0, 206, w, 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(cfg.headline.slice(0, 48), 18, 234);

    // Scrolling ticker bar
    ctx.fillStyle = cfg.accentColor;
    ctx.fillRect(0, 252, w, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    const scrollPx = Math.floor((timeSec * 55) % (w + 480));
    ctx.fillText(cfg.ticker + '   ' + cfg.ticker, w - scrollPx, 275);

    texture.needsUpdate = true;
  };

  drawFrame(0);

  return {
    texture,
    material,
    setConfig: (next) => {
      Object.assign(cfg, next);
      drawFrame(Math.max(0, lastDrawSec));
    },
    update: (timeSec) => {
      if (Math.abs(timeSec - lastDrawSec) < 0.09) return;
      lastDrawSec = timeSec;
      drawFrame(timeSec);
    },
    dispose: () => {
      texture.dispose();
      material.dispose();
    },
  };
}

export function playFictionalTvSpeakerAudioCue(durationSec = 2.6): void {
  if (typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1350;
    filter.Q.value = 2.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    filter.connect(gain);
    gain.connect(ctx.destination);

    const notes = [440, 523.25, 659.25, 587.33];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 0.24);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, Math.ceil((durationSec + 0.3) * 1000));
  } catch {
    // Ignore autoplay blocks
  }
}
