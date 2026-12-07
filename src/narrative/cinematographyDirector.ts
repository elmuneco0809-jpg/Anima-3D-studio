// ─────────────────────────────────────────────────────────────────────────────
// 17 CINEMATOGRAPHIC DIRECTOR CAMERAS + SAFE POV-ONLY ALTERED PERCEPTION
// ─────────────────────────────────────────────────────────────────────────────
export type DirectorCameraPresetId =
  | 'plano_general'
  | 'plano_entero'
  | 'plano_americano'
  | 'plano_medio'
  | 'primer_plano'
  | 'primerisimo_primer_plano'
  | 'plano_detalle'
  | 'sobre_hombro'
  | 'plano_contraplano'
  | 'camara_subjetiva_pov'
  | 'travelling_lateral'
  | 'dolly_in'
  | 'dolly_out'
  | 'paneo_lento'
  | 'camara_aerea_ciudad'
  | 'camara_en_mano_sutil'
  | 'camara_estatica_contemplativa';

export interface DirectorCameraPresetMeta {
  id: DirectorCameraPresetId;
  label: string;
  shortLabel: string;
  defaultFov: number;
  isSubjectivePov: boolean;
  description: string;
}

export const DIRECTOR_CAMERA_PRESETS: readonly DirectorCameraPresetMeta[] = [
  { id: 'plano_general', label: 'Plano general', shortLabel: 'General', defaultFov: 46, isSubjectivePov: false, description: 'Ubica personajes y entorno con amplitud arquitectónica.' },
  { id: 'plano_entero', label: 'Plano entero', shortLabel: 'Entero', defaultFov: 42, isSubjectivePov: false, description: 'Cuerpo completo con lectura clara de postura y fatiga.' },
  { id: 'plano_americano', label: 'Plano americano', shortLabel: 'Americano', defaultFov: 38, isSubjectivePov: false, description: 'Desde rodillas hacia arriba para acciones urbanas.' },
  { id: 'plano_medio', label: 'Plano medio', shortLabel: 'Medio', defaultFov: 36, isSubjectivePov: false, description: 'Encuadre clásico de conversación y gestos.' },
  { id: 'primer_plano', label: 'Primer plano', shortLabel: 'Primer plano', defaultFov: 30, isSubjectivePov: false, description: 'Rostro, ojeras, microexpresiones y mirada.' },
  { id: 'primerisimo_primer_plano', label: 'Primerísimo primer plano', shortLabel: 'PPP', defaultFov: 24, isSubjectivePov: false, description: 'Ojos y tensión facial íntima.' },
  { id: 'plano_detalle', label: 'Plano detalle', shortLabel: 'Detalle', defaultFov: 28, isSubjectivePov: false, description: 'Reloj 03:00, taza, pantalla TV o manos.' },
  { id: 'sobre_hombro', label: 'Plano sobre el hombro', shortLabel: 'Sobre hombro', defaultFov: 34, isSubjectivePov: false, description: 'Diálogo inmersivo desde detrás del interlocutor.' },
  { id: 'plano_contraplano', label: 'Plano / Contraplano', shortLabel: 'Contraplano', defaultFov: 34, isSubjectivePov: false, description: 'Respuesta emocional y reacción del oyente.' },
  { id: 'camara_subjetiva_pov', label: 'Cámara subjetiva (POV)', shortLabel: 'POV Subjetiva', defaultFov: 52, isSubjectivePov: true, description: 'Punto de vista en primera persona (habilita percepción alterada).' },
  { id: 'travelling_lateral', label: 'Travelling lateral', shortLabel: 'Travelling', defaultFov: 42, isSubjectivePov: false, description: 'Desplazamiento lateral continuo por calle o pasillo.' },
  { id: 'dolly_in', label: 'Dolly In (acercamiento)', shortLabel: 'Dolly In', defaultFov: 38, isSubjectivePov: false, description: 'Acercamiento progresivo que intensifica el drama.' },
  { id: 'dolly_out', label: 'Dolly Out (alejamiento)', shortLabel: 'Dolly Out', defaultFov: 44, isSubjectivePov: false, description: 'Alejamiento que revela soledad o escala urbana.' },
  { id: 'paneo_lento', label: 'Paneo lento', shortLabel: 'Paneo', defaultFov: 44, isSubjectivePov: false, description: 'Barrido horizontal controlado sobre la ciudad o sala.' },
  { id: 'camara_aerea_ciudad', label: 'Cámara aérea sobre ciudad', shortLabel: 'Aérea', defaultFov: 48, isSubjectivePov: false, description: 'Vista panorámica elevada sobre los 5 sectores.' },
  { id: 'camara_en_mano_sutil', label: 'Cámara en mano sutil', shortLabel: 'En mano', defaultFov: 40, isSubjectivePov: false, description: 'Respiración orgánica sin sacudidas bruscas.' },
  { id: 'camara_estatica_contemplativa', label: 'Cámara estática contemplativa', shortLabel: 'Estática', defaultFov: 40, isSubjectivePov: false, description: 'Encuadre fijo documental que deja respirar la escena.' },
];

export function getDirectorCameraPreset(id: DirectorCameraPresetId): DirectorCameraPresetMeta {
  return DIRECTOR_CAMERA_PRESETS.find((c) => c.id === id) ?? DIRECTOR_CAMERA_PRESETS[0];
}

export interface AlteredPerceptionState {
  enabled: boolean;
  /** Enforces strictly POV-only activation so objective external cameras remain 100% unaltered */
  onlyOnSubjectivePov: boolean;
  blur: number;
  doubleVision: number;
  desaturation: number;
  peripheralDarkening: number;
  depthDistortion: number;
  focusShift: number;
  irregularCameraMotion: number;
  attentionLoss: number;
  ambiguousSilhouette: boolean;
  shiftingObjects: boolean;
  temporalDistortion: number;
  perceptionCutSoftness: number;
}

export function createDefaultAlteredPerception(): AlteredPerceptionState {
  return {
    enabled: false,
    onlyOnSubjectivePov: true,
    blur: 0.32,
    doubleVision: 0.25,
    desaturation: 0.35,
    peripheralDarkening: 0.56,
    depthDistortion: 0.28,
    focusShift: 0.3,
    irregularCameraMotion: 0.36,
    attentionLoss: 0.24,
    ambiguousSilhouette: true,
    shiftingObjects: true,
    temporalDistortion: 0.25,
    perceptionCutSoftness: 0.18,
  };
}

export interface EvaluatedPerceptionOutput {
  active: boolean;
  blurPx: number;
  doubleVisionPx: number;
  saturateRatio: number;
  vignetteOpacity: number;
  attentionDimOpacity: number;
  fovDeltaDeg: number;
  cameraSwayX: number;
  cameraSwayY: number;
  cameraRollRad: number;
  showAmbiguousSilhouette: boolean;
  objectShiftMeters: number;
}

/**
 * Evaluates safe, smooth (strictly low-frequency < 0.4 Hz, zero-strobe) altered perception parameters.
 * When `onlyOnSubjectivePov` is true and `isSubjectivePov` is false, all distortions cleanly evaluate to neutral/off.
 */
export function evaluateAlteredPerception(
  state: AlteredPerceptionState,
  isSubjectivePov: boolean,
  timeSec: number
): EvaluatedPerceptionOutput {
  const active = state.enabled && (!state.onlyOnSubjectivePov || isSubjectivePov);
  if (!active) {
    return {
      active: false,
      blurPx: 0,
      doubleVisionPx: 0,
      saturateRatio: 1,
      vignetteOpacity: 0,
      attentionDimOpacity: 0,
      fovDeltaDeg: 0,
      cameraSwayX: 0,
      cameraSwayY: 0,
      cameraRollRad: 0,
      showAmbiguousSilhouette: false,
      objectShiftMeters: 0,
    };
  }

  const slowFocus = 0.5 + 0.5 * Math.sin(timeSec * 0.9);
  const slowAttention = Math.pow(Math.max(0, Math.sin(timeSec * 0.55)), 3);
  const blurPx = Number((state.blur * 3.4 + state.focusShift * slowFocus * 1.8).toFixed(2));
  const doubleVisionPx = Number((state.doubleVision * 6.5 * (0.65 + 0.35 * Math.sin(timeSec * 0.8))).toFixed(2));
  const saturateRatio = Number(Math.max(0.18, 1 - state.desaturation * 0.72).toFixed(3));
  const vignetteOpacity = Number(Math.min(0.84, state.peripheralDarkening * 0.78).toFixed(3));
  const attentionDimOpacity = Number(
    Math.min(0.55, state.attentionLoss * slowAttention * 0.45 + state.perceptionCutSoftness * 0.12).toFixed(3)
  );
  const fovDeltaDeg = Number((state.depthDistortion * Math.sin(timeSec * 0.65) * 4.5).toFixed(2));
  const swayAmp = state.irregularCameraMotion;
  const cameraSwayX = Number((Math.sin(timeSec * 0.85) * 0.055 * swayAmp).toFixed(4));
  const cameraSwayY = Number((Math.cos(timeSec * 1.1) * 0.035 * swayAmp).toFixed(4));
  const cameraRollRad = Number((Math.sin(timeSec * 0.7) * 0.042 * swayAmp).toFixed(4));
  const objectShiftMeters = state.shiftingObjects
    ? Number((Math.sin(timeSec * 0.5) * 0.14).toFixed(4))
    : 0;

  return {
    active: true,
    blurPx,
    doubleVisionPx,
    saturateRatio,
    vignetteOpacity,
    attentionDimOpacity,
    fovDeltaDeg,
    cameraSwayX,
    cameraSwayY,
    cameraRollRad,
    showAmbiguousSilhouette: state.ambiguousSilhouette,
    objectShiftMeters,
  };
}
