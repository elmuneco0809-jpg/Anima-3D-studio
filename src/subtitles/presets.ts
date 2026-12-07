import type {
  CaptionAnimationConfig,
  CaptionTypographyStyle,
  SafeZoneConfig,
  SafeZonePlatformId,
  SubtitleActiveAnimId,
  SubtitleAspectRatio,
  SubtitleCaption,
  SubtitleEntranceAnimId,
  SubtitleExitAnimId,
  SubtitlePositionPresetId,
  SubtitlePresetId,
  SubtitleProject,
  SubtitleSpeaker,
} from './types';

export interface RedistributableFontOption {
  family: string;
  label: string;
  category: 'sans' | 'display' | 'serif' | 'mono';
  license: string;
}

export const REDISTRIBUTABLE_FONTS: readonly RedistributableFontOption[] = [
  {
    family: 'Plus Jakarta Sans',
    label: 'Plus Jakarta Sans',
    category: 'sans',
    license: 'SIL OFL 1.1',
  },
  {
    family: 'Montserrat',
    label: 'Montserrat',
    category: 'sans',
    license: 'SIL OFL 1.1',
  },
  {
    family: 'Oswald',
    label: 'Oswald',
    category: 'display',
    license: 'SIL OFL 1.1',
  },
  {
    family: 'Bebas Neue',
    label: 'Bebas Neue',
    category: 'display',
    license: 'SIL OFL 1.1',
  },
  {
    family: 'Cinzel',
    label: 'Cinzel (Épico)',
    category: 'serif',
    license: 'SIL OFL 1.1',
  },
  {
    family: 'Space Grotesk',
    label: 'Space Grotesk',
    category: 'sans',
    license: 'SIL OFL 1.1',
  },
  {
    family: 'JetBrains Mono',
    label: 'JetBrains Mono',
    category: 'mono',
    license: 'SIL OFL 1.1',
  },
];

export const ENTRANCE_ANIM_LABELS: Record<SubtitleEntranceAnimId, string> = {
  fade_in: 'Fade in',
  instant: 'Aparición instantánea',
  slide_up: 'Desplazamiento vertical',
  slide_side: 'Desplazamiento lateral',
  pop: 'Pop',
  bounce: 'Rebote',
  zoom: 'Zoom',
  typewriter: 'Máquina de escribir',
  progressive_reveal: 'Revelación progresiva',
  blur_to_focus: 'Desenfoque a enfoque',
  rotate_in: 'Rotación',
  elastic: 'Elasticidad',
};

export const ACTIVE_ANIM_LABELS: Record<SubtitleActiveAnimId, string> = {
  none: 'Ninguna',
  pulse: 'Pulsación',
  progressive_highlight: 'Resaltado progresivo',
  color_shift: 'Cambio de color',
  scale_shift: 'Cambio de escala',
  wave: 'Movimiento ondulatorio',
  shake: 'Vibración',
  float: 'Flotación',
  active_word_follow: 'Seguimiento de palabra activa',
  pill_highlight: 'Resaltado mediante fondo',
  controlled_deform: 'Deformación controlada',
  keyframe_motion: 'Movimiento por fotogramas clave',
};

export const EXIT_ANIM_LABELS: Record<SubtitleExitAnimId, string> = {
  fade_out: 'Fade out',
  scale_down: 'Reducción de escala',
  slide_out: 'Desplazamiento',
  blur_out: 'Desenfoque',
  stylized_disintegrate: 'Desintegración estilizada',
  progressive_vanish: 'Desaparición progresiva',
  instant_cut: 'Corte instantáneo',
};

export const POSITION_PRESET_COORDS: Record<
  Exclude<SubtitlePositionPresetId, 'custom'>,
  { label: string; posX: number; posY: number; maxWidthPct: number; sizeMultiplier: number }
> = {
  bottom_center: {
    label: 'Inferior centrado',
    posX: 0.5,
    posY: 0.78,
    maxWidthPct: 84,
    sizeMultiplier: 1,
  },
  center_screen: {
    label: 'Centro de pantalla',
    posX: 0.5,
    posY: 0.5,
    maxWidthPct: 84,
    sizeMultiplier: 1.08,
  },
  top_center: {
    label: 'Superior',
    posX: 0.5,
    posY: 0.18,
    maxWidthPct: 84,
    sizeMultiplier: 0.95,
  },
  side_left: {
    label: 'Lateral izquierdo',
    posX: 0.34,
    posY: 0.56,
    maxWidthPct: 58,
    sizeMultiplier: 0.92,
  },
  side_right: {
    label: 'Lateral derecho',
    posX: 0.66,
    posY: 0.56,
    maxWidthPct: 58,
    sizeMultiplier: 0.92,
  },
  near_character: {
    label: 'Junto a un personaje',
    posX: 0.5,
    posY: 0.66,
    maxWidthPct: 72,
    sizeMultiplier: 0.92,
  },
  around_object: {
    label: 'Alrededor de un objeto',
    posX: 0.5,
    posY: 0.34,
    maxWidthPct: 70,
    sizeMultiplier: 0.96,
  },
  cinematic_giant: {
    label: 'Texto cinematográfico gigante',
    posX: 0.5,
    posY: 0.48,
    maxWidthPct: 88,
    sizeMultiplier: 1.48,
  },
};

export const ASPECT_RATIO_DIMENSIONS: Record<
  SubtitleAspectRatio,
  { width: number; height: number; label: string }
> = {
  '9:16': { width: 720, height: 1280, label: '9:16 Vertical (Reels/Shorts/TikTok)' },
  '16:9': { width: 1280, height: 720, label: '16:9 Horizontal (YouTube/Cine)' },
  '1:1': { width: 1080, height: 1080, label: '1:1 Cuadrado' },
  '4:5': { width: 864, height: 1080, label: '4:5 Feed Vertical' },
};

export const SAFE_ZONE_PRESETS: Record<
  SafeZonePlatformId,
  Omit<SafeZoneConfig, 'visible' | 'avoidFaceRegion'> & { label: string }
> = {
  none: {
    platform: 'none',
    label: 'Sin guía',
    topPct: 6,
    bottomPct: 6,
    leftPct: 5,
    rightPct: 5,
    rightRailWidthPct: 0,
    bottomCtaHeightPct: 0,
  },
  tiktok: {
    platform: 'tiktok',
    label: 'TikTok (9:16)',
    topPct: 12,
    bottomPct: 24,
    leftPct: 6,
    rightPct: 18,
    rightRailWidthPct: 14,
    bottomCtaHeightPct: 22,
  },
  youtube_shorts: {
    platform: 'youtube_shorts',
    label: 'YouTube Shorts (9:16)',
    topPct: 11,
    bottomPct: 22,
    leftPct: 6,
    rightPct: 17,
    rightRailWidthPct: 13,
    bottomCtaHeightPct: 20,
  },
  instagram_reels: {
    platform: 'instagram_reels',
    label: 'Instagram Reels (9:16)',
    topPct: 12,
    bottomPct: 23,
    leftPct: 6,
    rightPct: 16,
    rightRailWidthPct: 12,
    bottomCtaHeightPct: 21,
  },
  facebook_reels: {
    platform: 'facebook_reels',
    label: 'Facebook Reels (9:16)',
    topPct: 11,
    bottomPct: 24,
    leftPct: 6,
    rightPct: 17,
    rightRailWidthPct: 13,
    bottomCtaHeightPct: 22,
  },
  horizontal_16_9: {
    platform: 'horizontal_16_9',
    label: 'Video horizontal (16:9)',
    topPct: 8,
    bottomPct: 12,
    leftPct: 8,
    rightPct: 8,
    rightRailWidthPct: 0,
    bottomCtaHeightPct: 10,
  },
};

export interface SubtitlePresetDefinition {
  id: SubtitlePresetId;
  code: string;
  name: string;
  summary: string;
  swatch: string;
  positionPreset: SubtitlePositionPresetId;
  posX: number;
  posY: number;
  maxWidthPct: number;
  style: CaptionTypographyStyle;
  animation: CaptionAnimationConfig;
}

const BASE_STYLE: CaptionTypographyStyle = {
  fontFamily: 'Montserrat',
  fontSizePx: 44,
  fontWeight: 800,
  italic: false,
  uppercase: false,
  letterSpacingPx: 0.4,
  lineHeight: 1.24,
  align: 'center',
  color: '#FFFFFF',
  gradientEnabled: false,
  gradientFrom: '#FFFFFF',
  gradientTo: '#38BDF8',
  gradientAngleDeg: 180,
  strokeColor: '#050814',
  strokeWidthPx: 5,
  shadowColor: 'rgba(0, 0, 0, 0.78)',
  shadowBlurPx: 14,
  shadowOffsetX: 0,
  shadowOffsetY: 4,
  glowColor: '#38BDF8',
  glowBlurPx: 0,
  opacity: 1,
  backgroundColor: '#0B1120',
  backgroundOpacity: 0,
  backgroundPaddingX: 16,
  backgroundPaddingY: 8,
  borderRadiusPx: 12,
  rotationDeg: 0,
  activeWordColor: '#FACC15',
  activeWordBgColor: '#0EA5E9',
  activeWordBgOpacity: 0,
  activeWordScale: 1.12,
};

const BASE_ANIM: CaptionAnimationConfig = {
  entrance: 'fade_in',
  active: 'progressive_highlight',
  exit: 'fade_out',
  entranceDurationSec: 0.22,
  exitDurationSec: 0.18,
  speed: 1,
  intensity: 0.65,
  amplitude: 10,
  smoothing: 0.7,
  direction: 'up',
  easing: 'ease_out',
};

export const SUBTITLE_PRESETS: readonly SubtitlePresetDefinition[] = [
  {
    id: 'viral_shorts',
    code: 'PRESET 01',
    name: 'Viral Shorts',
    summary: 'Tipografía gruesa, palabras activas resaltadas, pop rápido y pequeños impactos.',
    swatch: '#FACC15',
    positionPreset: 'center_screen',
    posX: 0.5,
    posY: 0.68,
    maxWidthPct: 82,
    style: {
      ...BASE_STYLE,
      fontFamily: 'Montserrat',
      fontSizePx: 50,
      fontWeight: 900,
      uppercase: true,
      strokeWidthPx: 7,
      shadowBlurPx: 16,
      activeWordColor: '#FACC15',
      activeWordBgColor: '#2563EB',
      activeWordBgOpacity: 0.92,
      activeWordScale: 1.18,
    },
    animation: {
      ...BASE_ANIM,
      entrance: 'pop',
      active: 'pill_highlight',
      exit: 'scale_down',
      entranceDurationSec: 0.16,
      exitDurationSec: 0.14,
      speed: 1.3,
      intensity: 0.85,
      amplitude: 14,
      easing: 'back_out',
    },
  },
  {
    id: 'ciencia_curiosidades',
    code: 'PRESET 02',
    name: 'Ciencia y Curiosidades',
    summary: 'Texto blanco limpio, términos científicos en amarillo y transiciones suaves.',
    swatch: '#FDE047',
    positionPreset: 'bottom_center',
    posX: 0.5,
    posY: 0.74,
    maxWidthPct: 82,
    style: {
      ...BASE_STYLE,
      fontFamily: 'Space Grotesk',
      fontSizePx: 42,
      fontWeight: 700,
      strokeWidthPx: 4,
      shadowBlurPx: 14,
      backgroundColor: '#020617',
      backgroundOpacity: 0.42,
      borderRadiusPx: 14,
      activeWordColor: '#FDE047',
      activeWordScale: 1.07,
    },
    animation: {
      ...BASE_ANIM,
      entrance: 'slide_up',
      active: 'progressive_highlight',
      exit: 'fade_out',
      entranceDurationSec: 0.24,
      exitDurationSec: 0.2,
      speed: 0.95,
      intensity: 0.5,
      amplitude: 8,
      easing: 'ease_out',
    },
  },
  {
    id: 'ciencia_sin_filtros',
    code: 'PRESET 03',
    name: 'Ciencia sin Filtros',
    summary: 'Tipografía gruesa, palabras enfáticas destacadas sin censura, zoom y vibración controlada.',
    swatch: '#EF4444',
    positionPreset: 'center_screen',
    posX: 0.5,
    posY: 0.66,
    maxWidthPct: 84,
    style: {
      ...BASE_STYLE,
      fontFamily: 'Oswald',
      fontSizePx: 54,
      fontWeight: 700,
      uppercase: true,
      letterSpacingPx: 1.0,
      strokeWidthPx: 7,
      shadowBlurPx: 18,
      activeWordColor: '#FB923C',
      activeWordScale: 1.2,
    },
    animation: {
      ...BASE_ANIM,
      entrance: 'zoom',
      active: 'scale_shift',
      exit: 'scale_down',
      entranceDurationSec: 0.16,
      exitDurationSec: 0.14,
      speed: 1.25,
      intensity: 0.9,
      amplitude: 14,
      easing: 'back_out',
    },
  },
  {
    id: 'terror_psicologico',
    code: 'PRESET 04',
    name: 'Terror Psicológico',
    summary: 'Blanco frío, aparición lenta, sombras profundas y deriva discreta sin destellos intensos.',
    swatch: '#94A3B8',
    positionPreset: 'center_screen',
    posX: 0.5,
    posY: 0.62,
    maxWidthPct: 78,
    style: {
      ...BASE_STYLE,
      fontFamily: 'Plus Jakarta Sans',
      fontSizePx: 38,
      fontWeight: 500,
      letterSpacingPx: 2.6,
      color: '#E2E8F0',
      strokeColor: '#020617',
      strokeWidthPx: 2,
      shadowColor: 'rgba(2, 6, 23, 0.96)',
      shadowBlurPx: 24,
      shadowOffsetY: 6,
      glowColor: '#94A3B8',
      glowBlurPx: 6,
      opacity: 0.94,
      activeWordColor: '#F8FAFC',
      activeWordScale: 1.03,
    },
    animation: {
      ...BASE_ANIM,
      entrance: 'blur_to_focus',
      active: 'float',
      exit: 'blur_out',
      entranceDurationSec: 0.45,
      exitDurationSec: 0.45,
      speed: 0.55,
      intensity: 0.45,
      amplitude: 5,
      smoothing: 0.92,
      easing: 'ease_in_out',
    },
  },
  {
    id: 'documental_cinematografico',
    code: 'PRESET 05',
    name: 'Documental Cinematográfico',
    summary: 'Tipografía elegante, transiciones suaves, composición minimalista y máxima legibilidad.',
    swatch: '#E2E8F0',
    positionPreset: 'bottom_center',
    posX: 0.5,
    posY: 0.76,
    maxWidthPct: 80,
    style: {
      ...BASE_STYLE,
      fontFamily: 'Plus Jakarta Sans',
      fontSizePx: 38,
      fontWeight: 600,
      letterSpacingPx: 0.6,
      lineHeight: 1.3,
      color: '#F8FAFC',
      strokeWidthPx: 2.5,
      shadowBlurPx: 16,
      backgroundColor: '#020617',
      backgroundOpacity: 0.36,
      backgroundPaddingX: 18,
      backgroundPaddingY: 9,
      borderRadiusPx: 10,
      activeWordColor: '#FFFFFF',
      activeWordScale: 1.02,
    },
    animation: {
      ...BASE_ANIM,
      entrance: 'fade_in',
      active: 'none',
      exit: 'fade_out',
      entranceDurationSec: 0.28,
      exitDurationSec: 0.26,
      speed: 0.85,
      intensity: 0.35,
      amplitude: 5,
      easing: 'ease_in_out',
    },
  },
  {
    id: 'dialogos_cinematograficos',
    code: 'PRESET 06',
    name: 'Diálogos Cinematográficos',
    summary: 'Estilos diferenciados por personaje (narrador, protagonistas y secundarios) con animación discreta.',
    swatch: '#38BDF8',
    positionPreset: 'bottom_center',
    posX: 0.5,
    posY: 0.77,
    maxWidthPct: 80,
    style: {
      ...BASE_STYLE,
      fontFamily: 'Plus Jakarta Sans',
      fontSizePx: 37,
      fontWeight: 600,
      color: '#F1F5F9',
      strokeWidthPx: 3,
      shadowBlurPx: 15,
      backgroundColor: '#020617',
      backgroundOpacity: 0.45,
      borderRadiusPx: 12,
      activeWordColor: '#7DD3FC',
      activeWordScale: 1.04,
    },
    animation: {
      ...BASE_ANIM,
      entrance: 'fade_in',
      active: 'active_word_follow',
      exit: 'fade_out',
      entranceDurationSec: 0.2,
      exitDurationSec: 0.2,
      speed: 0.9,
      intensity: 0.4,
      amplitude: 6,
      easing: 'ease_out',
    },
  },
  {
    id: 'datos_cientificos_absurdos',
    code: 'PRESET 07',
    name: 'Datos Innecesariamente Científicos',
    summary: 'Estética documental seria combinada con remates absurdos y palabras clave sobredimensionadas.',
    swatch: '#FB923C',
    positionPreset: 'bottom_center',
    posX: 0.5,
    posY: 0.72,
    maxWidthPct: 82,
    style: {
      ...BASE_STYLE,
      fontFamily: 'Space Grotesk',
      fontSizePx: 43,
      fontWeight: 700,
      strokeWidthPx: 5,
      shadowBlurPx: 15,
      backgroundColor: '#0F172A',
      backgroundOpacity: 0.32,
      activeWordColor: '#FDBA74',
      activeWordScale: 1.14,
    },
    animation: {
      ...BASE_ANIM,
      entrance: 'slide_up',
      active: 'color_shift',
      exit: 'fade_out',
      entranceDurationSec: 0.2,
      exitDurationSec: 0.18,
      speed: 1.1,
      intensity: 0.7,
      amplitude: 10,
      easing: 'back_out',
    },
  },
  {
    id: 'karaoke_dinamico',
    code: 'PRESET 08',
    name: 'Karaoke Dinámico',
    summary: 'Resaltado progresivo palabra por palabra sincronizado con la voz y fondo activo.',
    swatch: '#22C55E',
    positionPreset: 'bottom_center',
    posX: 0.5,
    posY: 0.72,
    maxWidthPct: 84,
    style: {
      ...BASE_STYLE,
      fontFamily: 'Montserrat',
      fontSizePx: 46,
      fontWeight: 800,
      color: '#CBD5E1',
      strokeWidthPx: 6,
      shadowBlurPx: 14,
      activeWordColor: '#4ADE80',
      activeWordBgColor: '#064E3B',
      activeWordBgOpacity: 0.88,
      activeWordScale: 1.14,
    },
    animation: {
      ...BASE_ANIM,
      entrance: 'fade_in',
      active: 'progressive_highlight',
      exit: 'fade_out',
      entranceDurationSec: 0.15,
      exitDurationSec: 0.15,
      speed: 1.15,
      intensity: 0.8,
      amplitude: 10,
      easing: 'ease_out',
    },
  },
  {
    id: 'epico',
    code: 'PRESET 09',
    name: 'Épico',
    summary: 'Palabras monumentales en dorado, desplazamientos dramáticos, sombras profundas e impacto.',
    swatch: '#D97706',
    positionPreset: 'center_screen',
    posX: 0.5,
    posY: 0.56,
    maxWidthPct: 86,
    style: {
      ...BASE_STYLE,
      fontFamily: 'Cinzel',
      fontSizePx: 54,
      fontWeight: 800,
      uppercase: true,
      letterSpacingPx: 3.2,
      color: '#FEF3C7',
      gradientEnabled: true,
      gradientFrom: '#FEF08A',
      gradientTo: '#D97706',
      gradientAngleDeg: 180,
      strokeColor: '#1C1917',
      strokeWidthPx: 6,
      shadowColor: 'rgba(0, 0, 0, 0.92)',
      shadowBlurPx: 26,
      shadowOffsetY: 8,
      glowColor: '#F59E0B',
      glowBlurPx: 14,
      activeWordColor: '#FDE047',
      activeWordScale: 1.16,
    },
    animation: {
      ...BASE_ANIM,
      entrance: 'zoom',
      active: 'pulse',
      exit: 'stylized_disintegrate',
      entranceDurationSec: 0.34,
      exitDurationSec: 0.3,
      speed: 0.8,
      intensity: 0.85,
      amplitude: 12,
      easing: 'ease_out',
    },
  },
  {
    id: 'adaptative_narrative',
    code: 'PRESET 10',
    name: 'Adaptative Narrative',
    summary: 'Alterna automáticamente entre documental, ciencia, diálogo, comedia, misterio y épica según escena y emoción.',
    swatch: '#A855F7',
    positionPreset: 'bottom_center',
    posX: 0.5,
    posY: 0.74,
    maxWidthPct: 82,
    style: {
      ...BASE_STYLE,
      fontFamily: 'Plus Jakarta Sans',
      fontSizePx: 42,
      fontWeight: 700,
      strokeWidthPx: 4,
      shadowBlurPx: 16,
      activeWordColor: '#C084FC',
      activeWordScale: 1.08,
    },
    animation: {
      ...BASE_ANIM,
      entrance: 'slide_up',
      active: 'active_word_follow',
      exit: 'fade_out',
      entranceDurationSec: 0.22,
      exitDurationSec: 0.2,
      speed: 1.0,
      intensity: 0.6,
      amplitude: 9,
      easing: 'ease_out',
    },
  },
  {
    id: 'micro_science',
    code: 'PRESET 11',
    name: 'MICRO SCIENCE',
    summary: 'Tipografía científica limpia en blanco con énfasis amarillo en magnitudes y leyes físicas, escala controlada y fade cinematográfico.',
    swatch: '#FACC15',
    positionPreset: 'bottom_center',
    posX: 0.5,
    posY: 0.76,
    maxWidthPct: 82,
    style: {
      ...BASE_STYLE,
      fontFamily: 'Space Grotesk',
      fontSizePx: 43,
      fontWeight: 700,
      letterSpacingPx: 0.6,
      color: '#F8FAFC',
      strokeColor: '#020617',
      strokeWidthPx: 4,
      shadowColor: 'rgba(2, 6, 23, 0.85)',
      shadowBlurPx: 14,
      shadowOffsetY: 3,
      activeWordColor: '#FACC15',
      activeWordScale: 1.07,
    },
    animation: {
      ...BASE_ANIM,
      entrance: 'fade_in',
      active: 'progressive_highlight',
      exit: 'fade_out',
      entranceDurationSec: 0.22,
      exitDurationSec: 0.24,
      speed: 0.95,
      intensity: 0.52,
      amplitude: 7,
      easing: 'ease_out',
    },
  },
];

export function getSubtitlePreset(presetId: SubtitlePresetId): SubtitlePresetDefinition {
  return SUBTITLE_PRESETS.find((p) => p.id === presetId) ?? SUBTITLE_PRESETS[0];
}

export function createDefaultSpeakers(): SubtitleSpeaker[] {
  return [
    {
      id: 'narrador',
      name: 'Narrador',
      role: 'narrator',
      color: '#F8FAFC',
      fontFamily: 'Plus Jakarta Sans',
      sizeScale: 1.0,
      posX: 0.5,
      posY: 0.76,
      thoughtPosY: 0.6,
      defaultPresetId: 'documental_cinematografico',
      defaultEntrance: 'fade_in',
      defaultActive: 'progressive_highlight',
      thoughtItalic: true,
      thoughtColor: '#CBD5E1',
    },
    {
      id: 'daniel',
      name: 'Daniel',
      role: 'protagonist',
      color: '#BAE6FD',
      fontFamily: 'Plus Jakarta Sans',
      sizeScale: 0.96,
      posX: 0.5,
      posY: 0.78,
      thoughtPosY: 0.62,
      defaultPresetId: 'dialogos_cinematograficos',
      defaultEntrance: 'fade_in',
      defaultActive: 'active_word_follow',
      thoughtItalic: true,
      thoughtColor: '#93C5FD',
    },
    {
      id: 'elena',
      name: 'Elena',
      role: 'protagonist',
      color: '#FDE68A',
      fontFamily: 'Plus Jakarta Sans',
      sizeScale: 0.96,
      posX: 0.5,
      posY: 0.78,
      thoughtPosY: 0.62,
      defaultPresetId: 'dialogos_cinematograficos',
      defaultEntrance: 'fade_in',
      defaultActive: 'active_word_follow',
      thoughtItalic: true,
      thoughtColor: '#FCD34D',
    },
    {
      id: 'pedro',
      name: 'Pedro',
      role: 'protagonist',
      color: '#FDBA74',
      fontFamily: 'Montserrat',
      sizeScale: 1.02,
      posX: 0.5,
      posY: 0.74,
      thoughtPosY: 0.58,
      defaultPresetId: 'ciencia_sin_filtros',
      defaultEntrance: 'pop',
      defaultActive: 'pill_highlight',
      thoughtItalic: true,
      thoughtColor: '#FED7AA',
    },
    {
      id: 'secundario',
      name: 'Personaje secundario',
      role: 'secondary',
      color: '#D8B4FE',
      fontFamily: 'Space Grotesk',
      sizeScale: 0.92,
      posX: 0.5,
      posY: 0.78,
      thoughtPosY: 0.62,
      defaultPresetId: 'dialogos_cinematograficos',
      defaultEntrance: 'slide_up',
      defaultActive: 'none',
      thoughtItalic: true,
      thoughtColor: '#E9D5FF',
    },
  ];
}

export function createSafeZoneConfig(platform: SafeZonePlatformId, visible = true): SafeZoneConfig {
  const base = SAFE_ZONE_PRESETS[platform] ?? SAFE_ZONE_PRESETS.tiktok;
  return {
    platform: base.platform,
    visible,
    topPct: base.topPct,
    bottomPct: base.bottomPct,
    leftPct: base.leftPct,
    rightPct: base.rightPct,
    rightRailWidthPct: base.rightRailWidthPct,
    bottomCtaHeightPct: base.bottomCtaHeightPct,
    avoidFaceRegion: true,
  };
}

export function resolveAdaptivePresetForCaption(
  caption: SubtitleCaption,
  speakers: readonly SubtitleSpeaker[]
): SubtitlePresetId {
  const speaker = speakers.find((s) => s.id === caption.speakerId);
  if (caption.emotionTag === 'epic') return 'epico';
  if (caption.emotionTag === 'suspense' || caption.emotionTag === 'mystery') {
    return 'terror_psicologico';
  }
  if (caption.emotionTag === 'comedy') return 'ciencia_sin_filtros';
  if (caption.emotionTag === 'scientific') return 'ciencia_curiosidades';
  if (caption.emotionTag === 'dialogue' || (speaker && speaker.role !== 'narrator')) {
    return 'dialogos_cinematograficos';
  }
  if (caption.emotionTag === 'tension') return 'terror_psicologico';
  return 'documental_cinematografico';
}

export function applyPresetToCaption(
  caption: SubtitleCaption,
  presetId: SubtitlePresetId,
  speakers: readonly SubtitleSpeaker[]
): SubtitleCaption {
  const effectivePresetId =
    presetId === 'adaptative_narrative'
      ? resolveAdaptivePresetForCaption(caption, speakers)
      : presetId;
  const preset = getSubtitlePreset(effectivePresetId);
  const speaker = speakers.find((s) => s.id === caption.speakerId);

  const nextStyle: CaptionTypographyStyle = { ...preset.style };
  let nextPosY = preset.posY;
  let nextPosX = preset.posX;

  if (effectivePresetId === 'dialogos_cinematograficos' && speaker) {
    nextStyle.color = caption.isInternalThought ? speaker.thoughtColor : speaker.color;
    nextStyle.fontFamily = speaker.fontFamily;
    nextStyle.fontSizePx = Math.round(preset.style.fontSizePx * speaker.sizeScale);
    nextStyle.italic = caption.isInternalThought ? speaker.thoughtItalic : preset.style.italic;
    nextPosX = speaker.posX;
    nextPosY = caption.isInternalThought ? speaker.thoughtPosY : speaker.posY;
  } else if (caption.isInternalThought && speaker) {
    nextStyle.italic = true;
    nextStyle.opacity = Math.min(nextStyle.opacity, 0.88);
    nextPosY = Math.min(nextPosY, speaker.thoughtPosY);
  }

  return {
    ...caption,
    presetId: effectivePresetId,
    positionPreset: caption.isInternalThought ? 'custom' : preset.positionPreset,
    posX: nextPosX,
    posY: nextPosY,
    maxWidthPct: preset.maxWidthPct,
    style: nextStyle,
    animation: { ...preset.animation },
  };
}

export function applyPresetToProject(
  project: SubtitleProject,
  presetId: SubtitlePresetId,
  targetCaptionIds?: string[]
): SubtitleProject {
  const targetSet = targetCaptionIds ? new Set(targetCaptionIds) : null;
  const nextCaptions = project.captions.map((caption) => {
    if (targetSet && !targetSet.has(caption.id)) return caption;
    return applyPresetToCaption(caption, presetId, project.speakers);
  });

  return {
    ...project,
    activePresetId: presetId,
    updatedAt: new Date().toISOString(),
    captions: nextCaptions,
  };
}
