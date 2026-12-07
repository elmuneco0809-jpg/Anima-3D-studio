import type {
  CreatureConfig,
  CreatureTemplateId,
  CreatureTransformationPresetId,
} from './CreatureConfig';

export interface TransformationCompatibilityReport {
  directInterpolation: boolean;
  transitionMode: 'continua' | 'velo_espectral';
  limitationNote: string | null;
}

export interface TransformationSample {
  active: boolean;
  preset: CreatureTransformationPresetId;
  /** Smoothly eased 0..1 progress at the queried timestamp. */
  t: number;
  skinBlendHex: string;
  skinBlendWeight: number;
  eyeColorHex: string;
  eyeGlowBoost: number;
  emissionBoost: number;
  opacityMultiplier: number;
  hunchDelta: number;
  asymmetryDelta: number;
  shiverAmount: number;
  levitationOffset: number;
  attachmentScaleFactor: number;
  veilSmokeBoost: number;
  clothingWearBoost: number;
  headTiltRad: number;
  limitationNote: string | null;
}

export const TRANSFORMATION_PRESET_META: readonly {
  id: CreatureTransformationPresetId;
  label: string;
  description: string;
}[] = [
  {
    id: 'ninguna',
    label: 'Sin transformación',
    description: 'Mantiene la configuración base sin interpolación.',
  },
  {
    id: 'humano_a_infectado',
    label: 'Humano → Infectado',
    description: 'Interpola piel, postura encorvada, ojeras, ropa deteriorada y mirada.',
  },
  {
    id: 'humanoide_a_sombras',
    label: 'Humanoide → Entidad de sombras',
    description: 'Oscurece materiales, enciende ojos luminosos y eleva humo oscuro.',
  },
  {
    id: 'aparicion_fantasma',
    label: 'Aparición gradual de fantasma',
    description: 'Materializa transparencia espectral, levitación y aura luminosa.',
  },
  {
    id: 'ojos_luminosos',
    label: 'Activación de ojos luminosos',
    description: 'Enciende progresivamente la luminiscencia ocular y el foco de mirada.',
  },
  {
    id: 'cambio_postura',
    label: 'Cambio progresivo de postura',
    description: 'Curva la columna, inclina la cabeza y tensa extremidades gradualmente.',
  },
];

function smoothstep01(v: number): number {
  const x = Math.max(0, Math.min(1, v));
  return x * x * (3 - 2 * x);
}

/**
 * Checks whether a transformation between two anatomical templates can interpolate
 * bone-for-bone or requires a stylized mist/dissolve veil transition.
 */
export function checkTransformationCompatibility(
  fromTemplate: CreatureTemplateId,
  toTemplate: CreatureTemplateId
): TransformationCompatibilityReport {
  if (fromTemplate === toTemplate) {
    return {
      directInterpolation: true,
      transitionMode: 'continua',
      limitationNote: null,
    };
  }
  const humanoidLike = new Set<CreatureTemplateId>(['bipedo_humanoide', 'alado', 'flotante']);
  if (humanoidLike.has(fromTemplate) && humanoidLike.has(toTemplate)) {
    return {
      directInterpolation: true,
      transitionMode: 'continua',
      limitationNote:
        'Interpolación continua de torso y extremidades compatibles; las alas o sudario aparecen con escala suave.',
    };
  }
  return {
    directInterpolation: false,
    transitionMode: 'velo_espectral',
    limitationNote:
      'Topologías distintas (ej. bípedo ↔ cuadrúpedo/hexápodo) usan transición visual con velo de humo y escala progresiva en lugar de morphing de vértices.',
  };
}

/**
 * Deterministic frame-rate-independent transformation evaluator for ANIMA 3D Studio.
 */
export function evaluateTransformationAtTime(
  config: CreatureConfig,
  timeSec: number
): TransformationSample {
  const tr = config.transformation;
  if (tr.preset === 'ninguna') {
    return {
      active: false,
      preset: 'ninguna',
      t: 0,
      skinBlendHex: config.material.primaryColor,
      skinBlendWeight: 0,
      eyeColorHex: config.material.eyeColor,
      eyeGlowBoost: 0,
      emissionBoost: 0,
      opacityMultiplier: 1,
      hunchDelta: 0,
      asymmetryDelta: 0,
      shiverAmount: 0,
      levitationOffset: 0,
      attachmentScaleFactor: 1,
      veilSmokeBoost: 0,
      clothingWearBoost: 0,
      headTiltRad: 0,
      limitationNote: null,
    };
  }

  let rawProgress = tr.progress;
  if (tr.autoPlay) {
    const dur = Math.max(1, tr.durationSec);
    if (tr.pingPong) {
      const cycle = (((timeSec % (dur * 2)) + dur * 2) % (dur * 2)) / dur;
      rawProgress = cycle <= 1 ? cycle : 2 - cycle;
    } else {
      rawProgress = Math.min(1, Math.max(0, (timeSec % dur) / dur));
    }
  }

  const t = smoothstep01(rawProgress);
  const midPulse = Math.sin(t * Math.PI);

  if (tr.preset === 'humano_a_infectado') {
    const baseHex = config.zombification.sourceSnapshot?.baseSkinColor ?? '#dfa77e';
    const targetHex = tr.targetColor || '#7d8c74';
    return {
      active: true,
      preset: tr.preset,
      t,
      skinBlendHex: t > 0.01 ? targetHex : baseHex,
      skinBlendWeight: t,
      eyeColorHex: tr.targetEyeColor || '#d9f99d',
      eyeGlowBoost: t * 0.48,
      emissionBoost: t * 0.06,
      opacityMultiplier: 1,
      hunchDelta: t * Math.max(0.28, tr.targetHunch),
      asymmetryDelta: t * 0.42,
      shiverAmount: midPulse * 0.55 + t * 0.25,
      levitationOffset: 0,
      attachmentScaleFactor: 0.25 + t * 0.75,
      veilSmokeBoost: midPulse * 0.18,
      clothingWearBoost: t * 0.78,
      headTiltRad: t * 0.24,
      limitationNote:
        config.template !== 'bipedo_humanoide'
          ? 'La plantilla actual no es bípeda estándar; se aplica transición gradual de pigmento, postura y detalle.'
          : null,
    };
  }

  if (tr.preset === 'humanoide_a_sombras') {
    return {
      active: true,
      preset: tr.preset,
      t,
      skinBlendHex: '#12141b',
      skinBlendWeight: t,
      eyeColorHex: tr.targetEyeColor || '#f8fafc',
      eyeGlowBoost: t * 1.15,
      emissionBoost: t * 0.22,
      opacityMultiplier: 1 - t * 0.22,
      hunchDelta: t * 0.24,
      asymmetryDelta: t * 0.14,
      shiverAmount: midPulse * 0.35,
      levitationOffset: t * 0.24,
      attachmentScaleFactor: 0.4 + t * 0.6,
      veilSmokeBoost: t * 0.85,
      clothingWearBoost: t * 0.4,
      headTiltRad: t * 0.12,
      limitationNote: null,
    };
  }

  if (tr.preset === 'aparicion_fantasma') {
    return {
      active: true,
      preset: tr.preset,
      t,
      skinBlendHex: '#cfe6f5',
      skinBlendWeight: t * 0.65,
      eyeColorHex: '#e0f2fe',
      eyeGlowBoost: t * 0.9,
      emissionBoost: t * 0.65,
      opacityMultiplier: 0.06 + t * 0.78,
      hunchDelta: 0,
      asymmetryDelta: 0,
      shiverAmount: midPulse * 0.2,
      levitationOffset: 0.04 + t * 0.28,
      attachmentScaleFactor: 0.3 + t * 0.7,
      veilSmokeBoost: (1 - t * 0.4) * 0.65,
      clothingWearBoost: 0,
      headTiltRad: Math.sin(t * Math.PI) * 0.1,
      limitationNote: null,
    };
  }

  if (tr.preset === 'ojos_luminosos') {
    return {
      active: true,
      preset: tr.preset,
      t,
      skinBlendHex: config.material.primaryColor,
      skinBlendWeight: 0,
      eyeColorHex: tr.targetEyeColor || '#f59e0b',
      eyeGlowBoost: t * 1.25,
      emissionBoost: t * 0.15,
      opacityMultiplier: 1,
      hunchDelta: t * 0.08,
      asymmetryDelta: 0,
      shiverAmount: midPulse * 0.12,
      levitationOffset: 0,
      attachmentScaleFactor: 1,
      veilSmokeBoost: 0,
      clothingWearBoost: 0,
      headTiltRad: t * 0.06,
      limitationNote: null,
    };
  }

  // cambio_postura
  return {
    active: true,
    preset: tr.preset,
    t,
    skinBlendHex: config.material.primaryColor,
    skinBlendWeight: 0,
    eyeColorHex: config.material.eyeColor,
    eyeGlowBoost: t * 0.15,
    emissionBoost: 0,
    opacityMultiplier: 1,
    hunchDelta: t * Math.max(0.35, tr.targetHunch),
    asymmetryDelta: t * 0.3,
    shiverAmount: midPulse * 0.18,
    levitationOffset: 0,
    attachmentScaleFactor: 1,
    veilSmokeBoost: 0,
    clothingWearBoost: 0,
    headTiltRad: t * 0.28,
    limitationNote: null,
  };
}
