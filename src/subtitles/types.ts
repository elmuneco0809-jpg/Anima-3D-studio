export const ANIMA_SUBTITLE_SCHEMA_VERSION = 'anima-subtitle/0.1.0' as const;

export type SubtitleAspectRatio = '9:16' | '16:9' | '1:1' | '4:5';

export type SubtitleTimingSource =
  | 'real_word'
  | 'estimated_from_phrase'
  | 'manual';

export type SubtitleMediaKind = 'video' | 'audio' | 'none';

export type SubtitleMediaOrigin =
  | 'pedro_3d'
  | 'anima_3d'
  | 'google_flow'
  | 'veo'
  | 'runway'
  | 'camera'
  | 'other';

export type SubtitleEntranceAnimId =
  | 'fade_in'
  | 'instant'
  | 'slide_up'
  | 'slide_side'
  | 'pop'
  | 'bounce'
  | 'zoom'
  | 'typewriter'
  | 'progressive_reveal'
  | 'blur_to_focus'
  | 'rotate_in'
  | 'elastic';

export type SubtitleActiveAnimId =
  | 'none'
  | 'pulse'
  | 'progressive_highlight'
  | 'color_shift'
  | 'scale_shift'
  | 'wave'
  | 'shake'
  | 'float'
  | 'active_word_follow'
  | 'pill_highlight'
  | 'controlled_deform'
  | 'keyframe_motion';

export type SubtitleExitAnimId =
  | 'fade_out'
  | 'scale_down'
  | 'slide_out'
  | 'blur_out'
  | 'stylized_disintegrate'
  | 'progressive_vanish'
  | 'instant_cut';

export type SubtitleEasingId =
  | 'linear'
  | 'ease_out'
  | 'ease_in_out'
  | 'back_out'
  | 'elastic_out'
  | 'bounce_out';

export type SubtitleDirectionId = 'up' | 'down' | 'left' | 'right';

export type SubtitleAlignId = 'left' | 'center' | 'right';

export type SubtitlePositionPresetId =
  | 'bottom_center'
  | 'center_screen'
  | 'top_center'
  | 'side_left'
  | 'side_right'
  | 'near_character'
  | 'around_object'
  | 'cinematic_giant'
  | 'custom';

export type SubtitlePresetId =
  | 'viral_shorts'
  | 'ciencia_curiosidades'
  | 'ciencia_sin_filtros'
  | 'terror_psicologico'
  | 'documental_cinematografico'
  | 'dialogos_cinematograficos'
  | 'datos_cientificos_absurdos'
  | 'karaoke_dinamico'
  | 'epico'
  | 'adaptative_narrative'
  | 'micro_science';

export type SafeZonePlatformId =
  | 'none'
  | 'tiktok'
  | 'youtube_shorts'
  | 'instagram_reels'
  | 'facebook_reels'
  | 'horizontal_16_9';

export type KeywordCategoryId =
  | 'proper_noun'
  | 'scientific'
  | 'question'
  | 'number'
  | 'date'
  | 'profanity'
  | 'exclamation'
  | 'emotion'
  | 'narrative'
  | 'important_phrase'
  | 'custom';

export type CaptionEmotionTag =
  | 'neutral'
  | 'scientific'
  | 'dialogue'
  | 'mystery'
  | 'suspense'
  | 'comedy'
  | 'epic'
  | 'tension'
  | 'thought';

export interface SafeZoneConfig {
  platform: SafeZonePlatformId;
  visible: boolean;
  topPct: number;
  bottomPct: number;
  leftPct: number;
  rightPct: number;
  rightRailWidthPct: number;
  bottomCtaHeightPct: number;
  avoidFaceRegion: boolean;
}

export interface CaptionTypographyStyle {
  fontFamily: string;
  fontSizePx: number;
  fontWeight: number;
  italic: boolean;
  uppercase: boolean;
  letterSpacingPx: number;
  lineHeight: number;
  align: SubtitleAlignId;
  color: string;
  gradientEnabled: boolean;
  gradientFrom: string;
  gradientTo: string;
  gradientAngleDeg: number;
  strokeColor: string;
  strokeWidthPx: number;
  shadowColor: string;
  shadowBlurPx: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  glowColor: string;
  glowBlurPx: number;
  opacity: number;
  backgroundColor: string;
  backgroundOpacity: number;
  backgroundPaddingX: number;
  backgroundPaddingY: number;
  borderRadiusPx: number;
  rotationDeg: number;
  activeWordColor: string;
  activeWordBgColor: string;
  activeWordBgOpacity: number;
  activeWordScale: number;
}

export interface CaptionAnimationConfig {
  entrance: SubtitleEntranceAnimId;
  active: SubtitleActiveAnimId;
  exit: SubtitleExitAnimId;
  entranceDurationSec: number;
  exitDurationSec: number;
  speed: number;
  intensity: number;
  amplitude: number;
  smoothing: number;
  direction: SubtitleDirectionId;
  easing: SubtitleEasingId;
}

export interface SubtitleWord {
  id: string;
  text: string;
  startSec: number;
  endSec: number;
  timingSource: SubtitleTimingSource;
  color?: string;
  sizeScale?: number;
  offsetX?: number;
  offsetY?: number;
  rotationDeg?: number;
  entranceAnim?: SubtitleEntranceAnimId;
  activeAnim?: SubtitleActiveAnimId;
  exitAnim?: SubtitleExitAnimId;
  animIntensity?: number;
  emphasis: number; // 0..3
  highlightBgColor?: string;
  fontFamily?: string;
  fontWeight?: number;
  italic?: boolean;
  uppercase?: boolean;
  matchedRuleId?: string;
}

export interface PositionKeyframe {
  id: string;
  timeSec: number;
  posX: number; // normalized 0..1
  posY: number; // normalized 0..1
  scale?: number;
  rotationDeg?: number;
  easing: SubtitleEasingId;
}

export interface TrackingReferencePoint {
  id: string;
  timeSec: number;
  targetX: number; // normalized 0..1 (e.g., face/object center)
  targetY: number;
  offsetX: number; // normalized offset from tracked point
  offsetY: number;
  label?: string;
}

export interface SubtitleCaption {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  words: SubtitleWord[];
  timingSource: SubtitleTimingSource;
  speakerId: string;
  isInternalThought: boolean;
  presetId: SubtitlePresetId;
  positionPreset: SubtitlePositionPresetId;
  posX: number; // 0..1
  posY: number; // 0..1
  maxWidthPct: number; // 30..96
  style: CaptionTypographyStyle;
  animation: CaptionAnimationConfig;
  keyframes: PositionKeyframe[];
  trackingPoints: TrackingReferencePoint[];
  sceneTag?: string;
  emotionTag: CaptionEmotionTag;
}

export interface SubtitleSpeaker {
  id: string;
  name: string;
  role: 'narrator' | 'protagonist' | 'secondary' | 'other';
  color: string;
  fontFamily: string;
  sizeScale: number;
  posX: number;
  posY: number;
  thoughtPosY: number;
  defaultPresetId: SubtitlePresetId;
  defaultEntrance: SubtitleEntranceAnimId;
  defaultActive: SubtitleActiveAnimId;
  thoughtItalic: boolean;
  thoughtColor: string;
}

export interface KeywordHighlightRule {
  id: string;
  name: string;
  category: KeywordCategoryId;
  enabled: boolean;
  patterns: string[]; // words, phrases, or simple tokens
  matchMode: 'word' | 'phrase' | 'regex';
  speakerFilter?: string;
  color: string;
  highlightBgColor?: string;
  sizeScale: number;
  entranceAnim?: SubtitleEntranceAnimId;
  activeAnim?: SubtitleActiveAnimId;
  emphasis: number;
  uppercase?: boolean;
  presetOverride?: SubtitlePresetId;
}

export interface TimelineMarker {
  id: string;
  timeSec: number;
  label: string;
  color: string;
  presetSwitch?: SubtitlePresetId;
}

export interface CustomFontAsset {
  id: string;
  familyName: string;
  fileName: string;
  format: string;
  loaded: boolean;
}

export interface SubtitleMediaMetadata {
  kind: SubtitleMediaKind;
  name: string;
  srcUrl: string;
  origin: SubtitleMediaOrigin;
  width: number;
  height: number;
  aspectRatio: SubtitleAspectRatio;
  durationSec: number;
  fps: number;
  hasAudio: boolean;
  audioSrcUrl?: string;
}

export interface SubtitleProject {
  schemaVersion: typeof ANIMA_SUBTITLE_SCHEMA_VERSION;
  id: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  media: SubtitleMediaMetadata;
  aspectRatio: SubtitleAspectRatio;
  resolutionWidth: number;
  resolutionHeight: number;
  fps: number;
  activePresetId: SubtitlePresetId;
  safeZone: SafeZoneConfig;
  speakers: SubtitleSpeaker[];
  captions: SubtitleCaption[];
  keywordRules: KeywordHighlightRule[];
  markers: TimelineMarker[];
  customFonts: CustomFontAsset[];
  chromaKeyColor: string;
  mobileLowResPreview: boolean;
}

export interface WordHitBox {
  captionId: string;
  wordId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
}

export interface SubtitleRenderOptions {
  width: number;
  height: number;
  timeSec: number;
  mediaElement?: HTMLVideoElement | null;
  mode: 'composite' | 'transparent' | 'chroma_key';
  chromaKeyColor?: string;
  showSafeZones?: boolean;
  selectedCaptionId?: string | null;
  selectedWordId?: string | null;
  comparePresetId?: SubtitlePresetId | null;
  compareSplitRatio?: number; // 0..1 when comparing styles
  fallbackBackdrop?: 'dark_cinema' | 'slate_grid';
}

export interface SubtitleExportOptions {
  mode: 'composite' | 'chroma_key';
  chromaKeyColor?: string;
  startSec?: number;
  endSec?: number;
  width?: number;
  height?: number;
  fps?: number;
  includeAudio?: boolean;
  /** INF3.0 (A-03): exportar aunque el audio del medio no se pueda conectar (elección explícita del usuario). */
  allowSilentExport?: boolean;
  signal?: AbortSignal;
  onProgress?: (progress: SubtitleExportProgress) => void;
}

export interface SubtitleExportProgress {
  phase: 'preparing' | 'recording' | 'finalizing';
  ratio: number; // 0..1
  currentTimeSec: number;
  totalDurationSec: number;
  message: string;
}

export interface SubtitleExportResult {
  blob: Blob;
  url: string;
  fileName: string;
  mimeType: string;
  containerExt: 'mp4' | 'webm';
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  preservedAudio: boolean;
  ffmpegConvertHint: string | null;
  /** INF3.0: aviso honesto cuando el video salió sin sonido por elección explícita. */
  audioWarning?: string | null;
}

export interface DirectorCommandResult {
  understood: boolean;
  summary: string;
  changesCount: number;
  affectedCaptionIds: string[];
  affectedWordIds: string[];
  nextProject: SubtitleProject;
  suggestions?: string[];
}

export interface AnimaSubtitleEngineAPI {
  loadVideo(source: string | File, meta?: Partial<SubtitleMediaMetadata>): Promise<SubtitleMediaMetadata>;
  loadAudio(source: string | File, meta?: Partial<SubtitleMediaMetadata>): Promise<SubtitleMediaMetadata>;
  loadTranscript(content: string, fileName?: string): SubtitleCaption[];
  getCaptions(): SubtitleCaption[];
  setCaptions(captions: SubtitleCaption[]): void;
  applyPreset(presetId: SubtitlePresetId, targetCaptionIds?: string[]): SubtitleProject;
  setWordStyle(
    captionId: string,
    wordId: string,
    patch: Partial<Omit<SubtitleWord, 'id'>>
  ): SubtitleProject;
  addKeyframe(captionId: string, keyframe: Omit<PositionKeyframe, 'id'>): SubtitleProject;
  seek(timeSec: number): void;
  play(): void;
  pause(): void;
  renderFrame(
    ctx: CanvasRenderingContext2D,
    options?: Partial<SubtitleRenderOptions>
  ): WordHitBox[];
  exportVideo(options?: SubtitleExportOptions): Promise<SubtitleExportResult>;
  exportSRT(): string;
  exportProject(): string;
  importProject(jsonText: string): SubtitleProject;
}
