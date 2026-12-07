import type {
  AnimaSubtitleEngineAPI,
  DirectorCommandResult,
  PositionKeyframe,
  SubtitleAspectRatio,
  SubtitleCaption,
  SubtitleExportOptions,
  SubtitleExportResult,
  SubtitleMediaMetadata,
  SubtitlePresetId,
  SubtitleProject,
  SubtitleRenderOptions,
  SubtitleWord,
  WordHitBox,
} from './types';
import { ASPECT_RATIO_DIMENSIONS, applyPresetToProject } from './presets';
import {
  detectAndParseTranscript,
  exportToASS,
  exportToSRT,
  exportToTXT,
  exportToVTT,
  exportToWordJSON,
  nextSubtitleId,
  parseAnimaSubtitleProject,
  serializeAnimaSubtitleProject,
} from './parsers';
import { renderSubtitleFrame } from './canvasRenderer';
import { exportSubtitledVideo } from './exporter';
import { executeSmartDirectorCommand } from './smartDirector';
import { createSubtitleDemoProject } from './demos';

export function inferAspectRatioFromDimensions(width: number, height: number): SubtitleAspectRatio {
  if (!width || !height) return '9:16';
  const r = width / height;
  if (Math.abs(r - 9 / 16) < 0.14) return '9:16';
  if (Math.abs(r - 16 / 9) < 0.2) return '16:9';
  if (Math.abs(r - 4 / 5) < 0.1) return '4:5';
  if (Math.abs(r - 1) < 0.12) return '1:1';
  return r < 1 ? '9:16' : '16:9';
}

export interface EngineHostHooks {
  onProjectChange?: (project: SubtitleProject) => void;
  onTimeChange?: (timeSec: number) => void;
  onPlayStateChange?: (playing: boolean) => void;
  getVideoElement?: () => HTMLVideoElement | null;
  getAudioElement?: () => HTMLAudioElement | null;
}

/**
 * Concrete reusable ANIMA 3D Studio compatible Subtitle Engine API (§18).
 * Every method performs real operations on project state, playback, canvas rendering, and exports.
 */
export class AnimaSubtitleStudioEngine implements AnimaSubtitleEngineAPI {
  private project: SubtitleProject;
  private currentTimeSec = 0;
  private isPlaying = false;
  private undoStack: SubtitleProject[] = [];
  private redoStack: SubtitleProject[] = [];
  private hooks: EngineHostHooks;

  constructor(initialProject?: SubtitleProject, hooks: EngineHostHooks = {}) {
    this.project = initialProject ?? createSubtitleDemoProject('demo_c_ciudad_nunca_duerme');
    this.hooks = hooks;
  }

  public setHooks(hooks: EngineHostHooks): void {
    this.hooks = { ...this.hooks, ...hooks };
  }

  public getProject(): SubtitleProject {
    return this.project;
  }

  public setProject(next: SubtitleProject, pushHistory = true): void {
    if (pushHistory) {
      this.undoStack.push(this.project);
      if (this.undoStack.length > 40) this.undoStack.shift();
      this.redoStack = [];
    }
    this.project = next;
    this.hooks.onProjectChange?.(this.project);
  }

  public canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  public canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  public undo(): SubtitleProject {
    const prev = this.undoStack.pop();
    if (!prev) return this.project;
    this.redoStack.push(this.project);
    this.project = prev;
    this.hooks.onProjectChange?.(this.project);
    return this.project;
  }

  public redo(): SubtitleProject {
    const next = this.redoStack.pop();
    if (!next) return this.project;
    this.undoStack.push(this.project);
    this.project = next;
    this.hooks.onProjectChange?.(this.project);
    return this.project;
  }

  public async loadVideo(
    source: string | File,
    meta: Partial<SubtitleMediaMetadata> = {}
  ): Promise<SubtitleMediaMetadata> {
    const srcUrl =
      typeof source === 'string'
        ? source
        : typeof URL !== 'undefined'
          ? URL.createObjectURL(source)
          : '';
    const name = typeof source === 'string' ? meta.name ?? source.split('/').pop() ?? 'video.mp4' : source.name;

    let width = meta.width ?? 720;
    let height = meta.height ?? 1280;
    let durationSec = meta.durationSec ?? 10;

    if (typeof document !== 'undefined' && srcUrl) {
      const probed = await new Promise<{ w: number; h: number; d: number } | null>((resolve) => {
        const v = document.createElement('video');
        v.preload = 'metadata';
        v.muted = true;
        v.onloadedmetadata = () => {
          resolve({
            w: v.videoWidth || width,
            h: v.videoHeight || height,
            d: Number.isFinite(v.duration) && v.duration > 0 ? v.duration : durationSec,
          });
        };
        v.onerror = () => resolve(null);
        v.src = srcUrl;
      });
      if (probed) {
        width = probed.w;
        height = probed.h;
        durationSec = Number(probed.d.toFixed(3));
      }
    }

    const aspectRatio = meta.aspectRatio ?? inferAspectRatioFromDimensions(width, height);
    const nextMedia: SubtitleMediaMetadata = {
      kind: 'video',
      name,
      srcUrl,
      origin: meta.origin ?? 'other',
      width,
      height,
      aspectRatio,
      durationSec,
      fps: meta.fps ?? 30,
      hasAudio: meta.hasAudio ?? true,
    };

    this.setProject({
      ...this.project,
      media: nextMedia,
      aspectRatio,
      resolutionWidth: width,
      resolutionHeight: height,
      fps: nextMedia.fps,
      updatedAt: new Date().toISOString(),
    });
    return nextMedia;
  }

  public async loadAudio(
    source: string | File,
    meta: Partial<SubtitleMediaMetadata> = {}
  ): Promise<SubtitleMediaMetadata> {
    const srcUrl =
      typeof source === 'string'
        ? source
        : typeof URL !== 'undefined'
          ? URL.createObjectURL(source)
          : '';
    const name = typeof source === 'string' ? meta.name ?? source.split('/').pop() ?? 'audio.mp3' : source.name;
    let durationSec = meta.durationSec ?? 15;

    if (typeof document !== 'undefined' && srcUrl) {
      const probed = await new Promise<number | null>((resolve) => {
        const a = document.createElement('audio');
        a.preload = 'metadata';
        a.onloadedmetadata = () =>
          resolve(Number.isFinite(a.duration) && a.duration > 0 ? Number(a.duration.toFixed(3)) : null);
        a.onerror = () => resolve(null);
        a.src = srcUrl;
      });
      if (probed) durationSec = probed;
    }

    const aspectRatio = meta.aspectRatio ?? this.project.aspectRatio;
    const dims = ASPECT_RATIO_DIMENSIONS[aspectRatio];
    const nextMedia: SubtitleMediaMetadata = {
      kind: 'audio',
      name,
      srcUrl,
      origin: meta.origin ?? 'other',
      width: meta.width ?? dims.width,
      height: meta.height ?? dims.height,
      aspectRatio,
      durationSec,
      fps: meta.fps ?? 30,
      hasAudio: true,
    };

    this.setProject({
      ...this.project,
      media: nextMedia,
      aspectRatio,
      resolutionWidth: nextMedia.width,
      resolutionHeight: nextMedia.height,
      updatedAt: new Date().toISOString(),
    });
    return nextMedia;
  }

  public loadTranscript(content: string, fileName = 'transcript.srt'): SubtitleCaption[] {
    const { captions } = detectAndParseTranscript(
      content,
      fileName,
      this.project.speakers,
      this.project.activePresetId
    );
    const maxEnd = captions.reduce((m, c) => Math.max(m, c.endSec), this.project.media.durationSec);
    this.setProject({
      ...this.project,
      media: {
        ...this.project.media,
        durationSec: Math.max(this.project.media.durationSec, Number(maxEnd.toFixed(2))),
      },
      captions,
      updatedAt: new Date().toISOString(),
    });
    return captions;
  }

  public getCaptions(): SubtitleCaption[] {
    return this.project.captions;
  }

  public setCaptions(captions: SubtitleCaption[]): void {
    this.setProject({
      ...this.project,
      captions: [...captions].sort((a, b) => a.startSec - b.startSec),
      updatedAt: new Date().toISOString(),
    });
  }

  public applyPreset(presetId: SubtitlePresetId, targetCaptionIds?: string[]): SubtitleProject {
    const next = applyPresetToProject(this.project, presetId, targetCaptionIds);
    this.setProject(next);
    return next;
  }

  public setWordStyle(
    captionId: string,
    wordId: string,
    patch: Partial<Omit<SubtitleWord, 'id'>>
  ): SubtitleProject {
    const nextCaptions = this.project.captions.map((cap) => {
      if (cap.id !== captionId) return cap;
      const nextWords = cap.words.map((w) => {
        if (w.id !== wordId) return w;
        const editedTiming = patch.startSec !== undefined || patch.endSec !== undefined;
        return {
          ...w,
          ...patch,
          timingSource: editedTiming ? ('manual' as const) : (patch.timingSource ?? w.timingSource),
        };
      });
      const minStart = nextWords.reduce((m, w) => Math.min(m, w.startSec), cap.startSec);
      const maxEnd = nextWords.reduce((m, w) => Math.max(m, w.endSec), cap.endSec);
      return {
        ...cap,
        startSec: Number(minStart.toFixed(3)),
        endSec: Number(maxEnd.toFixed(3)),
        text: nextWords.map((w) => w.text).join(' '),
        words: nextWords,
      };
    });

    const next: SubtitleProject = {
      ...this.project,
      captions: nextCaptions,
      updatedAt: new Date().toISOString(),
    };
    this.setProject(next);
    return next;
  }

  public addKeyframe(captionId: string, keyframe: Omit<PositionKeyframe, 'id'>): SubtitleProject {
    const kf: PositionKeyframe = {
      ...keyframe,
      id: nextSubtitleId('kf'),
    };
    const nextCaptions = this.project.captions.map((cap) => {
      if (cap.id !== captionId) return cap;
      const filtered = cap.keyframes.filter((k) => Math.abs(k.timeSec - kf.timeSec) > 0.04);
      return {
        ...cap,
        keyframes: [...filtered, kf].sort((a, b) => a.timeSec - b.timeSec),
      };
    });
    const next: SubtitleProject = {
      ...this.project,
      captions: nextCaptions,
      updatedAt: new Date().toISOString(),
    };
    this.setProject(next);
    return next;
  }

  public splitCaption(captionId: string, splitWordIndex?: number): SubtitleProject {
    const idx = this.project.captions.findIndex((c) => c.id === captionId);
    if (idx < 0) return this.project;
    const cap = this.project.captions[idx];
    if (cap.words.length < 2) return this.project;
    const cut = Math.max(
      1,
      Math.min(cap.words.length - 1, splitWordIndex ?? Math.ceil(cap.words.length / 2))
    );
    const leftWords = cap.words.slice(0, cut);
    const rightWords = cap.words.slice(cut);

    const first: SubtitleCaption = {
      ...cap,
      endSec: leftWords[leftWords.length - 1].endSec,
      text: leftWords.map((w) => w.text).join(' '),
      words: leftWords,
    };
    const second: SubtitleCaption = {
      ...cap,
      id: nextSubtitleId('cap'),
      startSec: rightWords[0].startSec,
      endSec: rightWords[rightWords.length - 1].endSec,
      text: rightWords.map((w) => w.text).join(' '),
      words: rightWords,
      keyframes: [],
      trackingPoints: [],
    };
    const nextCaptions = [...this.project.captions];
    nextCaptions.splice(idx, 1, first, second);
    const next: SubtitleProject = {
      ...this.project,
      captions: nextCaptions,
      updatedAt: new Date().toISOString(),
    };
    this.setProject(next);
    return next;
  }

  public mergeWithNextCaption(captionId: string): SubtitleProject {
    const idx = this.project.captions.findIndex((c) => c.id === captionId);
    if (idx < 0 || idx >= this.project.captions.length - 1) return this.project;
    const a = this.project.captions[idx];
    const b = this.project.captions[idx + 1];
    const mergedWords = [...a.words, ...b.words];
    const merged: SubtitleCaption = {
      ...a,
      startSec: Math.min(a.startSec, b.startSec),
      endSec: Math.max(a.endSec, b.endSec),
      text: mergedWords.map((w) => w.text).join(' '),
      words: mergedWords,
    };
    const nextCaptions = [...this.project.captions];
    nextCaptions.splice(idx, 2, merged);
    const next: SubtitleProject = {
      ...this.project,
      captions: nextCaptions,
      updatedAt: new Date().toISOString(),
    };
    this.setProject(next);
    return next;
  }

  public runDirectorCommand(instruction: string): DirectorCommandResult {
    const result = executeSmartDirectorCommand(this.project, instruction);
    if (result.understood) {
      this.setProject(result.nextProject);
    }
    return result;
  }

  public seek(timeSec: number): void {
    const clamped = Math.max(0, Math.min(this.project.media.durationSec || 9999, timeSec));
    this.currentTimeSec = clamped;
    const v = this.hooks.getVideoElement?.();
    if (v && Number.isFinite(clamped)) v.currentTime = clamped;
    const a = this.hooks.getAudioElement?.();
    if (a && Number.isFinite(clamped)) a.currentTime = clamped;
    this.hooks.onTimeChange?.(clamped);
  }

  public getCurrentTime(): number {
    return this.currentTimeSec;
  }

  public play(): void {
    this.isPlaying = true;
    const v = this.hooks.getVideoElement?.();
    if (v) void v.play().catch(() => {});
    const a = this.hooks.getAudioElement?.();
    if (a) void a.play().catch(() => {});
    this.hooks.onPlayStateChange?.(true);
  }

  public pause(): void {
    this.isPlaying = false;
    const v = this.hooks.getVideoElement?.();
    if (v) v.pause();
    const a = this.hooks.getAudioElement?.();
    if (a) a.pause();
    this.hooks.onPlayStateChange?.(false);
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public renderFrame(
    ctx: CanvasRenderingContext2D,
    options: Partial<SubtitleRenderOptions> = {}
  ): WordHitBox[] {
    return renderSubtitleFrame(ctx, this.project, {
      width: options.width ?? this.project.resolutionWidth,
      height: options.height ?? this.project.resolutionHeight,
      timeSec: options.timeSec ?? this.currentTimeSec,
      mediaElement: options.mediaElement ?? this.hooks.getVideoElement?.() ?? null,
      mode: options.mode ?? 'composite',
      chromaKeyColor: options.chromaKeyColor ?? this.project.chromaKeyColor,
      showSafeZones: options.showSafeZones ?? false,
      selectedCaptionId: options.selectedCaptionId ?? null,
      selectedWordId: options.selectedWordId ?? null,
      comparePresetId: options.comparePresetId ?? null,
      compareSplitRatio: options.compareSplitRatio ?? 0.5,
    });
  }

  public async exportVideo(options?: SubtitleExportOptions): Promise<SubtitleExportResult> {
    return exportSubtitledVideo({
      project: this.project,
      videoElement: this.hooks.getVideoElement?.() ?? null,
      audioElement: this.hooks.getAudioElement?.() ?? null,
      options,
    });
  }

  public exportSRT(): string {
    return exportToSRT(this.project.captions);
  }

  public exportVTT(): string {
    return exportToVTT(this.project.captions);
  }

  public exportASS(): string {
    return exportToASS(this.project);
  }

  public exportTXT(): string {
    return exportToTXT(this.project.captions);
  }

  public exportWordJSON(): string {
    return exportToWordJSON(this.project);
  }

  public exportProject(): string {
    return serializeAnimaSubtitleProject(this.project);
  }

  public importProject(jsonText: string): SubtitleProject {
    const parsed = parseAnimaSubtitleProject(jsonText);
    this.setProject(parsed);
    return parsed;
  }
}
