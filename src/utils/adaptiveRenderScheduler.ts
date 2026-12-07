/**
 * Adaptive Render Scheduler & Mobile GPU Quality Controller
 *
 * Designed specifically for smooth 60 FPS interaction on iPhone / iOS Safari
 * (tile-based Apple GPUs & tight unified memory) without sacrificing visual quality:
 *
 *  1. Smart DPR baseline: crisp 1.5x on Retina mobile (saves ~44% pixel fill rate
 *     versus 2.0x while remaining virtually indistinguishable at 326+ PPI).
 *     Steps smoothly down to 1.15x only if consecutive frames exceed 22 ms during
 *     intense animation or drag, then restores automatically to 1.5x once settled.
 *  2. Idle micro-motion pacer: runs active interactions (orbit, transitions,
 *     locomotion, speech, video) at native 60 FPS, while pacing subtle ambient
 *     idle breathing/micro-blinks at ~24 FPS on mobile GPUs to eliminate constant
 *     idle thermal/battery drain.
 *  3. On-demand shadow scheduler: enables shadow maps only when the active section
 *     has a visible shadow-casting light, and triggers shadow redraws only when a
 *     shadow-casting subject moves/changes (zero redraws during pure camera orbit).
 */

export interface RenderDeviceProfile {
  isSoftwareGl: boolean;
  isMobileGpu: boolean;
  devicePixelRatio: number;
  basePixelRatio: number;
  minPixelRatio: number;
  shadowMapSize: number;
  useSoftShadows: boolean;
  idlePacingMs: number;
}

/**
 * Detects touch/mobile GPUs (iPhone, iPad, Android) cleanly without touching scene content.
 */
export function detectMobileGpuDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent || '';
  const isIosUa =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1);
  const isAndroidMobile = /Android/i.test(ua);
  const hasCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches &&
    Math.min(window.innerWidth || 1024, window.innerHeight || 1024) <= 920;

  return isIosUa || isAndroidMobile || hasCoarsePointer;
}

export function buildRenderDeviceProfile(
  isSoftwareGl: boolean,
  isMobileGpu: boolean,
  devicePixelRatio: number
): RenderDeviceProfile {
  const safeDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;

  if (isSoftwareGl) {
    return {
      isSoftwareGl: true,
      isMobileGpu: false,
      devicePixelRatio: safeDpr,
      basePixelRatio: 1,
      minPixelRatio: 1,
      shadowMapSize: 512,
      useSoftShadows: false,
      idlePacingMs: 80,
    };
  }

  if (isMobileGpu) {
    const basePixelRatio = Math.min(safeDpr, 1.5);
    const minPixelRatio = Math.min(basePixelRatio, 1.15);
    return {
      isSoftwareGl: false,
      isMobileGpu: true,
      devicePixelRatio: safeDpr,
      basePixelRatio,
      minPixelRatio,
      shadowMapSize: 768,
      useSoftShadows: false, // PCFShadowMap is 2.5x cheaper on Apple TBDR GPUs than 25-tap PCFSoft
      idlePacingMs: 42, // ~24 fps for passive subtle breathing / auto-blink when user is idle
    };
  }

  const basePixelRatio = Math.min(safeDpr, 2);
  const minPixelRatio = Math.min(basePixelRatio, 1.5);
  return {
    isSoftwareGl: false,
    isMobileGpu: false,
    devicePixelRatio: safeDpr,
    basePixelRatio,
    minPixelRatio,
    shadowMapSize: 1024,
    useSoftShadows: true,
    idlePacingMs: 0,
  };
}

export interface AdaptiveDprSnapshot {
  currentPixelRatio: number;
  changed: boolean;
  isDowngraded: boolean;
}

/**
 * Hysteresis-guarded adaptive pixel ratio controller.
 * Avoids thrashing by requiring multiple slow frames before stepping down,
 * and a calm cooldown window before restoring full crisp baseline DPR.
 */
export class AdaptiveDprController {
  private readonly profile: RenderDeviceProfile;
  private currentPixelRatio: number;
  private slowStreak = 0;
  private fastDurationMs = 0;
  private lastChangeMs = -Infinity;

  constructor(profile: RenderDeviceProfile) {
    this.profile = profile;
    this.currentPixelRatio = profile.basePixelRatio;
  }

  getPixelRatio(): number {
    return this.currentPixelRatio;
  }

  isDowngraded(): boolean {
    return this.currentPixelRatio < this.profile.basePixelRatio - 0.01;
  }

  /**
   * Records a rendered frame's wall-clock work duration (in ms) and returns
   * whether the renderer should adjust pixelRatio.
   */
  recordFrame(frameWorkMs: number, nowMs: number, isActiveMotion: boolean): AdaptiveDprSnapshot {
    if (this.profile.isSoftwareGl || !this.profile.isMobileGpu) {
      return {
        currentPixelRatio: this.currentPixelRatio,
        changed: false,
        isDowngraded: false,
      };
    }

    const cooldownOk = nowMs - this.lastChangeMs >= 450;

    if (isActiveMotion && frameWorkMs > 22) {
      this.slowStreak += 1;
      this.fastDurationMs = 0;
      if (this.slowStreak >= 4 && cooldownOk && this.currentPixelRatio > this.profile.minPixelRatio + 0.01) {
        this.currentPixelRatio = this.profile.minPixelRatio;
        this.slowStreak = 0;
        this.lastChangeMs = nowMs;
        return {
          currentPixelRatio: this.currentPixelRatio,
          changed: true,
          isDowngraded: true,
        };
      }
    } else if (frameWorkMs < 14) {
      this.slowStreak = 0;
      this.fastDurationMs += Math.max(8, Math.min(50, frameWorkMs || 16));
      if (
        this.isDowngraded() &&
        this.fastDurationMs >= 360 &&
        cooldownOk
      ) {
        this.currentPixelRatio = this.profile.basePixelRatio;
        this.fastDurationMs = 0;
        this.lastChangeMs = nowMs;
        return {
          currentPixelRatio: this.currentPixelRatio,
          changed: true,
          isDowngraded: false,
        };
      }
    } else {
      this.slowStreak = Math.max(0, this.slowStreak - 1);
    }

    return {
      currentPixelRatio: this.currentPixelRatio,
      changed: false,
      isDowngraded: this.isDowngraded(),
    };
  }

  /**
   * Immediately restores crisp baseline DPR when the scene settles to rest
   * (so static views and close-ups are always razor sharp).
   */
  restoreBaseline(nowMs: number): AdaptiveDprSnapshot {
    this.slowStreak = 0;
    this.fastDurationMs = 0;
    if (Math.abs(this.currentPixelRatio - this.profile.basePixelRatio) > 0.01) {
      this.currentPixelRatio = this.profile.basePixelRatio;
      this.lastChangeMs = nowMs;
      return {
        currentPixelRatio: this.currentPixelRatio,
        changed: true,
        isDowngraded: false,
      };
    }
    return {
      currentPixelRatio: this.currentPixelRatio,
      changed: false,
      isDowngraded: false,
    };
  }
}

/**
 * Sections whose active studio lighting rig contains the shadow-casting keyLight.
 * All other sections use non-shadow lighting rigs (or custom toon/underwater rigs),
 * so disabling the renderer shadow pass there saves an entire extra render pass.
 */
export function sectionUsesStudioShadows(
  section: string,
  videoStage?: string
): boolean {
  if (
    section === 'pedro' ||
    section === 'cara_voz' ||
    section === 'objetos' ||
    section === 'vestidor' ||
    section === 'laboratorio' ||
    section === 'locomocion'
  ) {
    return true;
  }
  if (section === 'video') {
    return (
      videoStage === 'pedro' ||
      videoStage === 'cara_voz' ||
      videoStage === 'objetos' ||
      videoStage === 'vestidor' ||
      videoStage === 'laboratorio' ||
      videoStage === 'locomocion'
    );
  }
  return false;
}

/**
 * Writes a `data-*` attribute ONLY when the formatted string actually changed,
 * preventing unnecessary DOM attribute mutation work inside 60 FPS loops.
 */
export function setDatasetIfChanged(
  el: HTMLElement | null,
  key: string,
  value: string
): void {
  if (!el) return;
  if (el.dataset[key] !== value) {
    el.dataset[key] = value;
  }
}
