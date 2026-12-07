/**
 * CINEMATIC EFFECTS ENGINE 1.0 — Pedro Unified Studio
 *
 * Sistema modular, parametrizable y desactivable de efectos visuales (VFX) cinematográficos:
 * - Polvo ambiental y nubes de impacto sobre concreto / cajas.
 * - Partículas de impacto estilizadas y escombros ligeros (astillas).
 * - Destello estilizado y anillo de onda expansiva en golpes clave.
 * - Estelas de movimiento ligero en puños/patadas rápidas.
 * - Vibración cinematográfica de cámara (trauma camera shake).
 * - Curva de cámara lenta selectiva (slow-motion) en el clímax.
 * - Variación sutil de exposición en impactos decisivos.
 * - Polvo en suspensión en haces de luz industrial.
 *
 * Diseñado con pool fijo de geometrías (cero asignaciones por frame) para fluidez en Safari iPhone 11,
 * y con interruptor maestro (`enabled`) para comprobar que la animación y puesta en escena funcionan sin VFX.
 */

import * as THREE from 'three';

export type VfxEventType =
  | 'impact_hit'
  | 'impact_block'
  | 'dust_burst'
  | 'crate_debris'
  | 'body_fall_dust'
  | 'motion_slash';

export interface VfxTriggerEvent {
  id: string;
  timeSec: number;
  durationSec: number;
  type: VfxEventType;
  position: [number, number, number];
  direction?: [number, number, number];
  intensity: number; // 0.3..1.5
  cameraShakeTrauma?: number; // 0..1
  exposurePulse?: number; // 0..0.35
  colorHex?: string;
}

export interface SlowMotionWindow {
  id: string;
  startSec: number;
  endSec: number;
  timeScale: number; // e.g. 0.34 for dramatic slow-mo
  label: string;
}

export interface EffectsEngineConfig {
  enabled: boolean; // master toggle
  dustEnabled: boolean;
  impactParticlesEnabled: boolean;
  impactFlashEnabled: boolean;
  motionTrailsEnabled: boolean;
  cameraShakeEnabled: boolean;
  slowMoEnabled: boolean;
  exposurePulseEnabled: boolean;
  atmosphereEnabled: boolean;
  intensityScale: number; // 0.3..1.5
}

export function createDefaultEffectsConfig(): EffectsEngineConfig {
  return {
    enabled: true,
    dustEnabled: true,
    impactParticlesEnabled: true,
    impactFlashEnabled: true,
    motionTrailsEnabled: true,
    cameraShakeEnabled: true,
    slowMoEnabled: true,
    exposurePulseEnabled: true,
    atmosphereEnabled: true,
    intensityScale: 1.0,
  };
}

export interface EvaluatedVfxState {
  cameraShakeOffset: [number, number, number];
  cameraShakeRollRad: number;
  exposureDelta: number;
  activeTimeScale: number;
  isSlowMotion: boolean;
  activeEventCount: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Pure deterministic evaluator for camera shake, exposure pulse, and slow-motion scale at `timeSec`.
 */
export function evaluateEffectsAtTime(params: {
  timeSec: number;
  config: EffectsEngineConfig;
  events: readonly VfxTriggerEvent[];
  slowMoWindows: readonly SlowMotionWindow[];
}): EvaluatedVfxState {
  const { timeSec, config, events, slowMoWindows } = params;
  if (!config.enabled) {
    return {
      cameraShakeOffset: [0, 0, 0],
      cameraShakeRollRad: 0,
      exposureDelta: 0,
      activeTimeScale: 1.0,
      isSlowMotion: false,
      activeEventCount: 0,
    };
  }

  let trauma = 0;
  let exposureDelta = 0;
  let activeEventCount = 0;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i]!;
    if (timeSec < ev.timeSec || timeSec > ev.timeSec + ev.durationSec) continue;
    activeEventCount++;
    const u = (timeSec - ev.timeSec) / Math.max(0.02, ev.durationSec);
    const decay = Math.pow(1 - u, 2.2);

    if (config.cameraShakeEnabled && ev.cameraShakeTrauma) {
      trauma = Math.max(trauma, ev.cameraShakeTrauma * decay * config.intensityScale);
    }
    if (config.exposurePulseEnabled && ev.exposurePulse) {
      const flashCurve = Math.exp(-u * 10);
      exposureDelta = Math.max(exposureDelta, ev.exposurePulse * flashCurve * config.intensityScale);
    }
  }

  const shakeAmp = trauma * trauma * 0.14;
  const cameraShakeOffset: [number, number, number] =
    shakeAmp > 0.0004
      ? [
          Math.sin(timeSec * 57.3) * shakeAmp,
          Math.cos(timeSec * 64.1 + 1.1) * shakeAmp * 0.85,
          Math.sin(timeSec * 49.7 + 2.3) * shakeAmp * 0.45,
        ]
      : [0, 0, 0];
  const cameraShakeRollRad = shakeAmp > 0.0004 ? Math.sin(timeSec * 43.2) * trauma * 0.026 : 0;

  // Selective slow-motion curve with smooth ramp in/out
  let activeTimeScale = 1.0;
  let isSlowMotion = false;
  if (config.slowMoEnabled) {
    for (const win of slowMoWindows) {
      if (timeSec >= win.startSec && timeSec <= win.endSec) {
        const span = Math.max(0.1, win.endSec - win.startSec);
        const u = (timeSec - win.startSec) / span;
        const ramp = Math.min(1, u / 0.18) * Math.min(1, (1 - u) / 0.22);
        const target = 1 + (clamp(win.timeScale, 0.2, 1.0) - 1) * ramp;
        activeTimeScale = Math.min(activeTimeScale, target);
        if (target < 0.85) isSlowMotion = true;
      }
    }
  }

  return {
    cameraShakeOffset,
    cameraShakeRollRad,
    exposureDelta,
    activeTimeScale,
    isSlowMotion,
    activeEventCount,
  };
}

/**
 * Pooled Three.js VFX renderer — allocates all particle, dust, shockwave, slash, and mote meshes
 * once at creation so runtime frames allocate zero geometries/materials.
 */
export class WarehouseVfxRenderer {
  readonly group = new THREE.Group();
  private dustPool: THREE.Mesh[] = [];
  private sparkPool: THREE.Mesh[] = [];
  private debrisPool: THREE.Mesh[] = [];
  private ringPool: THREE.Mesh[] = [];
  private slashPool: THREE.Mesh[] = [];
  private motesPoints: THREE.Points;
  private moteBasePositions: Float32Array;
  private disposables: { dispose: () => void }[] = [];

  constructor(maxParticlesScale: 'mobile' | 'desktop' = 'desktop') {
    this.group.name = 'WarehouseVfxGroup';
    const mult = maxParticlesScale === 'mobile' ? 0.65 : 1.0;

    // 1. Dust puffs (low-poly icosahedra with soft warm warehouse dust shading)
    const dustGeo = new THREE.IcosahedronGeometry(0.18, 1);
    this.disposables.push(dustGeo);
    const dustCount = Math.round(32 * mult);
    for (let i = 0; i < dustCount; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#c9b89e',
        roughness: 0.98,
        metalness: 0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(dustGeo, mat);
      mesh.visible = false;
      this.dustPool.push(mesh);
      this.group.add(mesh);
    }

    // 2. Stylized impact sparks
    const sparkGeo = new THREE.OctahedronGeometry(0.055, 0);
    this.disposables.push(sparkGeo);
    const sparkCount = Math.round(28 * mult);
    for (let i = 0; i < sparkCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#ffd68a',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      this.sparkPool.push(mesh);
      this.group.add(mesh);
    }

    // 3. Light wood splinters / debris
    const debrisGeo = new THREE.BoxGeometry(0.09, 0.025, 0.03);
    this.disposables.push(debrisGeo);
    const debrisCount = Math.round(18 * mult);
    for (let i = 0; i < debrisCount; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#9b744d',
        roughness: 0.85,
        metalness: 0,
        transparent: true,
        opacity: 0,
      });
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(debrisGeo, mat);
      mesh.visible = false;
      this.debrisPool.push(mesh);
      this.group.add(mesh);
    }

    // 4. Stylized shockwave / impact flash rings
    const ringGeo = new THREE.RingGeometry(0.14, 0.24, 24);
    this.disposables.push(ringGeo);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#ffdf9e',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.ringPool.push(mesh);
      this.group.add(mesh);
    }

    // 5. Stylized motion trail arcs
    const slashGeo = new THREE.TorusGeometry(0.36, 0.022, 6, 18, Math.PI * 0.72);
    this.disposables.push(slashGeo);
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#f8fafc',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(slashGeo, mat);
      mesh.visible = false;
      this.slashPool.push(mesh);
      this.group.add(mesh);
    }

    // 6. Floating industrial golden dust motes in warehouse light shafts
    const moteCount = Math.round(110 * mult);
    this.moteBasePositions = new Float32Array(moteCount * 3);
    const posArr = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      // Deterministic distribution inside warehouse volume
      const h1 = Math.sin(i * 12.9898) * 43758.5453;
      const h2 = Math.sin(i * 78.233) * 43758.5453;
      const h3 = Math.sin(i * 39.425) * 43758.5453;
      const fx = h1 - Math.floor(h1);
      const fy = h2 - Math.floor(h2);
      const fz = h3 - Math.floor(h3);
      const x = (fx - 0.5) * 11.5;
      const y = 0.4 + fy * 4.8;
      const z = (fz - 0.5) * 10.5;
      this.moteBasePositions[i * 3] = x;
      this.moteBasePositions[i * 3 + 1] = y;
      this.moteBasePositions[i * 3 + 2] = z;
      posArr[i * 3] = x;
      posArr[i * 3 + 1] = y;
      posArr[i * 3 + 2] = z;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const moteMat = new THREE.PointsMaterial({
      color: '#f7dca4',
      size: 0.045,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    this.disposables.push(moteGeo, moteMat);
    this.motesPoints = new THREE.Points(moteGeo, moteMat);
    this.group.add(this.motesPoints);
  }

  update(
    timeSec: number,
    config: EffectsEngineConfig,
    events: readonly VfxTriggerEvent[],
    cameraPos: THREE.Vector3
  ): void {
    // Reset pools
    for (const m of this.dustPool) m.visible = false;
    for (const m of this.sparkPool) m.visible = false;
    for (const m of this.debrisPool) m.visible = false;
    for (const m of this.ringPool) m.visible = false;
    for (const m of this.slashPool) m.visible = false;

    this.motesPoints.visible = config.enabled && config.atmosphereEnabled;
    if (this.motesPoints.visible) {
      const attr = this.motesPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const idx = i / 3;
        arr[i] = this.moteBasePositions[i]! + Math.sin(timeSec * 0.35 + idx * 0.7) * 0.25;
        arr[i + 1] = this.moteBasePositions[i + 1]! + Math.cos(timeSec * 0.28 + idx * 1.1) * 0.18;
        arr[i + 2] = this.moteBasePositions[i + 2]! + Math.sin(timeSec * 0.22 + idx * 1.7) * 0.22;
      }
      attr.needsUpdate = true;
    }

    if (!config.enabled) return;

    let dustCursor = 0;
    let sparkCursor = 0;
    let debrisCursor = 0;
    let ringCursor = 0;
    let slashCursor = 0;

    for (let eIdx = 0; eIdx < events.length; eIdx++) {
      const ev = events[eIdx]!;
      if (timeSec < ev.timeSec || timeSec > ev.timeSec + ev.durationSec) continue;
      const u = clamp((timeSec - ev.timeSec) / Math.max(0.02, ev.durationSec), 0, 1);
      const scale = ev.intensity * config.intensityScale;
      const [px, py, pz] = ev.position;

      // Dust clouds (body falls, crate crashes, foot scuffs)
      if (
        config.dustEnabled &&
        (ev.type === 'dust_burst' ||
          ev.type === 'body_fall_dust' ||
          ev.type === 'crate_debris' ||
          ev.type === 'impact_hit')
      ) {
        const count = ev.type === 'body_fall_dust' || ev.type === 'crate_debris' ? 8 : 4;
        for (let k = 0; k < count && dustCursor < this.dustPool.length; k++) {
          const mesh = this.dustPool[dustCursor++]!;
          const ang = (k / count) * Math.PI * 2 + eIdx * 0.7;
          const rad = (0.18 + u * (ev.type === 'body_fall_dust' ? 1.05 : 0.72)) * scale;
          const rise = u * (ev.type === 'impact_hit' ? 0.25 : 0.62) * scale + 0.08;
          mesh.visible = true;
          mesh.position.set(
            px + Math.cos(ang) * rad,
            Math.max(0.08, py + rise * (0.65 + (k % 3) * 0.2)),
            pz + Math.sin(ang) * rad
          );
          const puffScale = (0.55 + u * 2.1) * scale * (0.75 + (k % 3) * 0.2);
          mesh.scale.setScalar(puffScale);
          mesh.rotation.set(u * 1.4 + k, u * 0.9, k);
          const mat = mesh.material as THREE.MeshStandardMaterial;
          mat.opacity = Math.sin(u * Math.PI) * (1 - u * 0.45) * 0.36;
        }
      }

      // Stylized impact sparks (hits & firm blocks)
      if (
        config.impactParticlesEnabled &&
        (ev.type === 'impact_hit' || ev.type === 'impact_block')
      ) {
        const count = ev.type === 'impact_hit' ? 7 : 5;
        for (let k = 0; k < count && sparkCursor < this.sparkPool.length; k++) {
          const mesh = this.sparkPool[sparkCursor++]!;
          const theta = (k / count) * Math.PI * 2 + eIdx * 1.3;
          const phi = ((k % 3) - 1) * 0.55;
          const dist = (0.08 + u * 0.85) * scale;
          mesh.visible = true;
          mesh.position.set(
            px + Math.cos(theta) * Math.cos(phi) * dist,
            py + Math.sin(phi) * dist - u * u * 0.22,
            pz + Math.sin(theta) * Math.cos(phi) * dist
          );
          const s = (1 - u) * 1.15 * scale;
          mesh.scale.set(s * 1.6, s * 0.65, s * 0.65);
          mesh.rotation.set(theta, phi, u * 4);
          const mat = mesh.material as THREE.MeshBasicMaterial;
          mat.color.set(ev.colorHex ?? (ev.type === 'impact_hit' ? '#ffcf7d' : '#a8d5ff'));
          mat.opacity = (1 - u) * 0.82;
        }
      }

      // Wood splinters / light debris on crate impacts
      if (config.impactParticlesEnabled && ev.type === 'crate_debris') {
        const count = 6;
        for (let k = 0; k < count && debrisCursor < this.debrisPool.length; k++) {
          const mesh = this.debrisPool[debrisCursor++]!;
          const ang = (k / count) * Math.PI * 2 + eIdx;
          const speed = (0.7 + (k % 3) * 0.45) * scale;
          const t = u * ev.durationSec;
          const y = Math.max(0.03, py + (1.4 + (k % 2) * 0.6) * t - 4.8 * t * t);
          mesh.visible = true;
          mesh.position.set(px + Math.cos(ang) * speed * t, y, pz + Math.sin(ang) * speed * t);
          mesh.rotation.set(t * 7 + k, t * 5, t * 9);
          const mat = mesh.material as THREE.MeshStandardMaterial;
          mat.opacity = Math.min(1, (1 - u) * 1.6);
        }
      }

      // Shockwave / flash ring facing camera
      if (
        config.impactFlashEnabled &&
        (ev.type === 'impact_hit' || ev.type === 'impact_block') &&
        ringCursor < this.ringPool.length
      ) {
        const ring = this.ringPool[ringCursor++]!;
        ring.visible = true;
        ring.position.set(px, py, pz);
        ring.lookAt(cameraPos);
        const rScale = (0.45 + u * 2.4) * scale;
        ring.scale.setScalar(rScale);
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.color.set(ev.colorHex ?? (ev.type === 'impact_hit' ? '#ffe099' : '#b4dcff'));
        mat.opacity = Math.pow(1 - u, 1.8) * 0.68;
      }

      // Stylized subtle motion trail arc
      if (
        config.motionTrailsEnabled &&
        ev.type === 'motion_slash' &&
        slashCursor < this.slashPool.length
      ) {
        const slash = this.slashPool[slashCursor++]!;
        slash.visible = true;
        slash.position.set(px, py, pz);
        const dir = ev.direction ?? [1, 0, 0];
        slash.rotation.set(dir[1] * 0.6, Math.atan2(dir[0], dir[2]), u * 0.9);
        slash.scale.setScalar((0.85 + u * 0.55) * scale);
        const mat = slash.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(u * Math.PI) * 0.44;
      }
    }
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
  }
}
