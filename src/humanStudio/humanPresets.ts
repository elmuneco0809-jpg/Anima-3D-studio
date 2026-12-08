import { bodyShapeMeasureMuls, resolveBodyShape, resolveBodyShapeBase, shapeComplexion, shapeMuscle } from './humanBodyShape';
import { resolveBodyBase } from './humanBodyBases';
import type { BodyComposition } from './humanBodyComposition';
import { compositionDefinition, compositionMuscleMuls, compositionSubjectFor, computeBodyComposition, estimateBodyVolumeL, muscleMeasureMuls } from './humanBodyComposition';
import type { CharacterConfig } from '../../assets/characters/characterConfig';
import { HEAD_EYE_SOCKET_U } from './humanGeometry';
import { ageAdjustedFace, ageBodyRatios, faceAgeLayout, resolveFacialAge } from './humanFaceAge';
import { applyFaceArchetype } from './humanFaceFeaturePresets';
import { randomizeDistinctFace } from './humanFaceVariety';
import {
  HUMAN_OUTFIT_FORMAT,
  HUMAN_OUTFIT_SCHEMA_VERSION,
  HUMAN_STUDIO_FORMAT,
  HUMAN_STUDIO_SCHEMA_VERSION,
  type HumanAccessoriesConfig,
  type HumanAgeStageId,
  type HumanBaseMeshId,
  type HumanCharacterProfile,
  type HumanComplexionId,
  type HumanComputedProportions,
  type HumanExpressionId,
  type HumanFacialHairStyleId,
  type HumanFingerPose,
  type HumanGenderRigHint,
  type HumanHairStyleId,
  type HumanHandPoseId,
  type HumanInteractableObjectId,
  type HumanInteractionId,
  type HumanInteractionSpec,
  type HumanLocomotionModeId,
  type HumanObjectGraspSpec,
  type HumanOutfitEntry,
  type HumanPersonalityTraitId,
  type HumanPosePresetId,
  type HumanQualityProfileId,
  type HumanReusableOutfitPreset,
  type HumanVisemeId,
} from './humanTypes';

export const HUMAN_BASE_MESHES: readonly {
  id: HumanBaseMeshId;
  label: string;
  shortLabel: string;
  genderHint: HumanGenderRigHint;
  defaultHeight: number;
  visualAge: HumanAgeStageId;
  narrativeAge: number;
}[] = [
  { id: 'hombre_joven', label: 'Hombre joven', shortLabel: 'Hombre jov.', genderHint: 'masculine', defaultHeight: 1.78, visualAge: 'juventud', narrativeAge: 23 },
  { id: 'mujer_joven', label: 'Mujer joven', shortLabel: 'Mujer jov.', genderHint: 'feminine', defaultHeight: 1.7, visualAge: 'juventud', narrativeAge: 24 },
  { id: 'hombre_adulto', label: 'Hombre adulto', shortLabel: 'Hombre', genderHint: 'masculine', defaultHeight: 1.8, visualAge: 'adultez', narrativeAge: 34 },
  { id: 'mujer_adulta', label: 'Mujer adulta', shortLabel: 'Mujer', genderHint: 'feminine', defaultHeight: 1.68, visualAge: 'adultez', narrativeAge: 33 },
  { id: 'adulto_mayor_m', label: 'Adulto mayor (M)', shortLabel: 'Mayor M', genderHint: 'masculine', defaultHeight: 1.72, visualAge: 'vejez', narrativeAge: 68 },
  { id: 'adulto_mayor_f', label: 'Adulto mayor (F)', shortLabel: 'Mayor F', genderHint: 'feminine', defaultHeight: 1.62, visualAge: 'vejez', narrativeAge: 67 },
  { id: 'adolescente_m', label: 'Adolescente (M)', shortLabel: 'Adol. M', genderHint: 'masculine', defaultHeight: 1.64, visualAge: 'adolescencia', narrativeAge: 15 },
  { id: 'adolescente_f', label: 'Adolescente (F)', shortLabel: 'Adol. F', genderHint: 'feminine', defaultHeight: 1.58, visualAge: 'adolescencia', narrativeAge: 15 },
  { id: 'nino', label: 'Niño', shortLabel: 'Niño', genderHint: 'masculine', defaultHeight: 1.22, visualAge: 'infancia', narrativeAge: 8 },
  { id: 'nina', label: 'Niña', shortLabel: 'Niña', genderHint: 'feminine', defaultHeight: 1.19, visualAge: 'infancia', narrativeAge: 8 },
];

export const HUMAN_COMPLEXIONS: readonly { id: HumanComplexionId; label: string }[] = [
  { id: 'delgada', label: 'Delgada' },
  { id: 'promedio', label: 'Promedio' },
  { id: 'atletica', label: 'Atlética' },
  { id: 'musculosa', label: 'Musculosa' },
  { id: 'robusta', label: 'Robusta' },
  { id: 'personalizada', label: 'Personalizada' },
];

export const HUMAN_HAIR_STYLES: readonly {
  id: HumanHairStyleId;
  label: string;
  group: 'corto' | 'medio' | 'largo';
}[] = [
  { id: 'daniel_tousled', label: 'Daniel (Despeinado 3D)', group: 'corto' },
  { id: 'elena_high_ponytail', label: 'Elena (Coleta alta ondulada)', group: 'largo' },
  { id: 'elena_long_wavy', label: 'Elena (Largo suelto ondulado)', group: 'largo' },
  { id: 'pedro_classic', label: 'Pedro (Clásico ordenado)', group: 'corto' },
  { id: 'corto_clasico', label: 'Corto clásico', group: 'corto' },
  { id: 'corto_despeinado', label: 'Corto despeinado', group: 'corto' },
  { id: 'corto_volumen', label: 'Corto con volumen', group: 'corto' },
  { id: 'corto_militar', label: 'Militar', group: 'corto' },
  { id: 'corto_formal', label: 'Formal peinado', group: 'corto' },
  { id: 'rapado', label: 'Rapado', group: 'corto' },
  { id: 'fleco_corto', label: 'Fleco corto', group: 'corto' },
  { id: 'rizado_corto', label: 'Rizado corto', group: 'corto' },
  { id: 'medio_lacio', label: 'Medio lacio', group: 'medio' },
  { id: 'medio_ondulado', label: 'Medio ondulado', group: 'medio' },
  { id: 'medio_rizado', label: 'Medio rizado', group: 'medio' },
  { id: 'medio_despeinado', label: 'Medio despeinado', group: 'medio' },
  { id: 'medio_lateral', label: 'Peinado lateral', group: 'medio' },
  { id: 'medio_juvenil', label: 'Juvenil capas', group: 'medio' },
  { id: 'largo_lacio', label: 'Largo lacio', group: 'largo' },
  { id: 'largo_ondulado', label: 'Largo ondulado', group: 'largo' },
  { id: 'largo_rizado', label: 'Largo rizado', group: 'largo' },
  { id: 'coleta_baja', label: 'Coleta baja', group: 'largo' },
  { id: 'trenza', label: 'Trenza', group: 'largo' },
  { id: 'doble_trenza', label: 'Doble trenza', group: 'largo' },
  { id: 'chongo', label: 'Chongo alto', group: 'largo' },
  { id: 'recogido', label: 'Recogido', group: 'largo' },
  { id: 'fleco_largo', label: 'Fleco largo', group: 'largo' },
  { id: 'afro', label: 'Afro', group: 'medio' },
  { id: 'coletas', label: 'Dos coletas', group: 'largo' },
  { id: 'cola_alta', label: 'Cola alta', group: 'largo' },
  { id: 'calvo', label: 'Sin cabello', group: 'corto' },
];

export const HUMAN_FACIAL_HAIR_STYLES: readonly { id: HumanFacialHairStyleId; label: string }[] = [
  { id: 'ninguna', label: 'Sin barba' },
  { id: 'barba_incipiente', label: 'Barba incipiente' },
  { id: 'bigote', label: 'Bigote' },
  { id: 'perilla', label: 'Perilla' },
  { id: 'barba_corta', label: 'Barba corta' },
  { id: 'barba_completa', label: 'Barba completa' },
  { id: 'barba_larga', label: 'Barba larga' },
  { id: 'patillas', label: 'Patillas' },
  { id: 'combinada', label: 'Combinada' },
];

export const HUMAN_HAND_POSES: readonly {
  id: HumanHandPoseId;
  label: string;
  fingers: HumanFingerPose;
}[] = [
  { id: 'relajada', label: 'Mano relajada', fingers: { thumb: 0.22, index: 0.24, middle: 0.3, ring: 0.36, pinky: 0.42, spread: 0.14 } },
  { id: 'abierta', label: 'Mano abierta', fingers: { thumb: 0.05, index: 0.04, middle: 0.04, ring: 0.06, pinky: 0.08, spread: 0.65 } },
  { id: 'puno', label: 'Puño', fingers: { thumb: 0.82, index: 0.96, middle: 0.98, ring: 0.98, pinky: 0.98, spread: 0.0 } },
  { id: 'senalar', label: 'Señalar', fingers: { thumb: 0.55, index: 0.04, middle: 0.92, ring: 0.95, pinky: 0.95, spread: 0.08 } },
  { id: 'saludar', label: 'Saludar', fingers: { thumb: 0.12, index: 0.08, middle: 0.08, ring: 0.1, pinky: 0.12, spread: 0.35 } },
  { id: 'pulgar_arriba', label: 'Pulgar arriba', fingers: { thumb: 0.0, index: 0.96, middle: 0.98, ring: 0.98, pinky: 0.98, spread: 0.04 } },
  { id: 'agarre_pequeno', label: 'Agarre pequeño', fingers: { thumb: 0.68, index: 0.66, middle: 0.45, ring: 0.52, pinky: 0.58, spread: 0.1 } },
  { id: 'agarre_cilindrico', label: 'Agarre cilíndrico', fingers: { thumb: 0.62, index: 0.72, middle: 0.74, ring: 0.76, pinky: 0.78, spread: 0.08 } },
  { id: 'sujetar_taza', label: 'Sujetar taza', fingers: { thumb: 0.48, index: 0.7, middle: 0.72, ring: 0.68, pinky: 0.52, spread: 0.12 } },
  { id: 'sujetar_telefono', label: 'Sujetar teléfono', fingers: { thumb: 0.36, index: 0.55, middle: 0.62, ring: 0.66, pinky: 0.68, spread: 0.1 } },
  { id: 'sujetar_herramienta', label: 'Sujetar herramienta', fingers: { thumb: 0.76, index: 0.84, middle: 0.86, ring: 0.88, pinky: 0.9, spread: 0.04 } },
  { id: 'apoyar_palma', label: 'Apoyar palma', fingers: { thumb: 0.12, index: 0.05, middle: 0.05, ring: 0.06, pinky: 0.08, spread: 0.25 } },
  { id: 'agarre_dos_manos', label: 'Agarre dos manos', fingers: { thumb: 0.52, index: 0.65, middle: 0.68, ring: 0.7, pinky: 0.72, spread: 0.12 } },
  { id: 'entrelazar_manos', label: 'Entrelazar manos', fingers: { thumb: 0.45, index: 0.58, middle: 0.62, ring: 0.65, pinky: 0.68, spread: 0.28 } },
];

export const HUMAN_EXPRESSIONS: readonly {
  id: HumanExpressionId;
  label: string;
  browLift: number;
  browFurrow: number;
  browTilt: number;
  eyeOpen: number;
  smile: number;
  mouthOpen: number;
  mouthWidth: number;
  cheekSquint: number;
}[] = [
  { id: 'neutral', label: 'Neutral', browLift: 0, browFurrow: 0, browTilt: 0, eyeOpen: 1, smile: 0.12, mouthOpen: 0, mouthWidth: 1, cheekSquint: 0 },
  { id: 'alegria', label: 'Alegría', browLift: 0.35, browFurrow: 0, browTilt: 0.15, eyeOpen: 0.72, smile: 0.92, mouthOpen: 0.32, mouthWidth: 1.18, cheekSquint: 0.78 },
  { id: 'sonrisa', label: 'Sonrisa', browLift: 0.18, browFurrow: 0, browTilt: 0.08, eyeOpen: 0.92, smile: 0.72, mouthOpen: 0.08, mouthWidth: 1.12, cheekSquint: 0.38 },
  { id: 'risa', label: 'Risa', browLift: 0.42, browFurrow: 0, browTilt: 0.18, eyeOpen: 0.48, smile: 1.0, mouthOpen: 0.58, mouthWidth: 1.24, cheekSquint: 0.92 },
  { id: 'curiosidad', label: 'Curiosidad', browLift: 0.45, browFurrow: 0.05, browTilt: 0.28, eyeOpen: 1.08, smile: 0.15, mouthOpen: 0.18, mouthWidth: 0.76, cheekSquint: 0.05 },
  { id: 'asombro', label: 'Asombro', browLift: 0.78, browFurrow: 0, browTilt: 0.15, eyeOpen: 1.25, smile: 0.1, mouthOpen: 0.62, mouthWidth: 0.78, cheekSquint: 0 },
  { id: 'sorpresa', label: 'Sorpresa', browLift: 0.86, browFurrow: 0, browTilt: 0.12, eyeOpen: 1.28, smile: 0, mouthOpen: 0.48, mouthWidth: 0.66, cheekSquint: 0 },
  { id: 'confusion', label: 'Confusión', browLift: 0.15, browFurrow: 0.52, browTilt: 0.42, eyeOpen: 0.92, smile: -0.18, mouthOpen: 0.1, mouthWidth: 0.85, cheekSquint: 0.08 },
  { id: 'sospecha', label: 'Sospecha', browLift: -0.18, browFurrow: 0.48, browTilt: -0.35, eyeOpen: 0.68, smile: -0.12, mouthOpen: 0, mouthWidth: 0.9, cheekSquint: 0.25 },
  { id: 'incredulidad', label: 'Incredulidad', browLift: 0.55, browFurrow: 0.18, browTilt: 0.52, eyeOpen: 1.05, smile: -0.15, mouthOpen: 0.22, mouthWidth: 0.82, cheekSquint: 0 },
  { id: 'preocupacion', label: 'Preocupación', browLift: 0.35, browFurrow: 0.65, browTilt: 0.48, eyeOpen: 0.95, smile: -0.45, mouthOpen: 0.06, mouthWidth: 0.86, cheekSquint: 0.1 },
  { id: 'tristeza', label: 'Tristeza', browLift: 0.28, browFurrow: 0.5, browTilt: 0.62, eyeOpen: 0.76, smile: -0.68, mouthOpen: 0.04, mouthWidth: 0.84, cheekSquint: 0.15 },
  { id: 'llanto', label: 'Llanto', browLift: 0.4, browFurrow: 0.72, browTilt: 0.78, eyeOpen: 0.52, smile: -0.82, mouthOpen: 0.42, mouthWidth: 0.88, cheekSquint: 0.45 },
  { id: 'frustracion', label: 'Frustración', browLift: -0.22, browFurrow: 0.7, browTilt: -0.42, eyeOpen: 0.78, smile: -0.52, mouthOpen: 0.16, mouthWidth: 0.92, cheekSquint: 0.2 },
  { id: 'enojo', label: 'Enojo', browLift: -0.38, browFurrow: 0.92, browTilt: -0.78, eyeOpen: 0.74, smile: -0.72, mouthOpen: 0.26, mouthWidth: 0.95, cheekSquint: 0.3 },
  { id: 'miedo', label: 'Miedo', browLift: 0.72, browFurrow: 0.58, browTilt: 0.52, eyeOpen: 1.24, smile: -0.45, mouthOpen: 0.44, mouthWidth: 1.06, cheekSquint: 0 },
  { id: 'panico', label: 'Pánico', browLift: 0.9, browFurrow: 0.75, browTilt: 0.65, eyeOpen: 1.32, smile: -0.62, mouthOpen: 0.74, mouthWidth: 1.12, cheekSquint: 0 },
  { id: 'verguenza', label: 'Vergüenza', browLift: 0.22, browFurrow: 0.25, browTilt: 0.38, eyeOpen: 0.74, smile: 0.18, mouthOpen: 0.02, mouthWidth: 0.82, cheekSquint: 0.22 },
  { id: 'asco', label: 'Asco', browLift: -0.22, browFurrow: 0.78, browTilt: -0.52, eyeOpen: 0.58, smile: -0.64, mouthOpen: 0.18, mouthWidth: 0.84, cheekSquint: 0.62 },
  { id: 'desprecio', label: 'Desprecio', browLift: -0.1, browFurrow: 0.3, browTilt: -0.25, eyeOpen: 0.72, smile: -0.35, mouthOpen: 0.02, mouthWidth: 0.88, cheekSquint: 0.18 },
  { id: 'concentracion', label: 'Concentración', browLift: -0.14, browFurrow: 0.45, browTilt: -0.22, eyeOpen: 0.82, smile: -0.05, mouthOpen: 0, mouthWidth: 0.92, cheekSquint: 0.14 },
  { id: 'determinacion', label: 'Determinación', browLift: -0.18, browFurrow: 0.52, browTilt: -0.45, eyeOpen: 0.88, smile: 0.34, mouthOpen: 0.02, mouthWidth: 1.02, cheekSquint: 0.15 },
  { id: 'cansancio', label: 'Cansancio', browLift: -0.16, browFurrow: 0.22, browTilt: 0.2, eyeOpen: 0.56, smile: -0.24, mouthOpen: 0.12, mouthWidth: 0.9, cheekSquint: 0.05 },
  { id: 'agotamiento', label: 'Agotamiento', browLift: -0.25, browFurrow: 0.38, browTilt: 0.35, eyeOpen: 0.42, smile: -0.42, mouthOpen: 0.26, mouthWidth: 0.88, cheekSquint: 0.08 },
  { id: 'alivio', label: 'Alivio', browLift: 0.25, browFurrow: 0, browTilt: 0.1, eyeOpen: 0.66, smile: 0.58, mouthOpen: 0.14, mouthWidth: 1.05, cheekSquint: 0.26 },
  { id: 'dolor_estilizado', label: 'Dolor estilizado', browLift: 0.18, browFurrow: 0.85, browTilt: 0.6, eyeOpen: 0.36, smile: -0.65, mouthOpen: 0.34, mouthWidth: 1.1, cheekSquint: 0.65 },
  { id: 'aburrimiento', label: 'Aburrimiento', browLift: -0.15, browFurrow: 0.05, browTilt: 0, eyeOpen: 0.62, smile: -0.18, mouthOpen: 0, mouthWidth: 0.88, cheekSquint: 0 },
  // Human Presence 2.1 — matices conversacionales (ver EXPRESSION_FACE_EXTRAS en humanFaceSolver.ts)
  { id: 'sonrisa_leve', label: 'Sonrisa leve', browLift: 0.08, browFurrow: 0, browTilt: 0.04, eyeOpen: 0.96, smile: 0.36, mouthOpen: 0, mouthWidth: 1.04, cheekSquint: 0.16 },
  { id: 'nerviosismo', label: 'Nerviosismo', browLift: 0.26, browFurrow: 0.24, browTilt: 0.36, eyeOpen: 1.04, smile: 0.2, mouthOpen: 0.02, mouthWidth: 0.96, cheekSquint: 0.06 },
  { id: 'afecto', label: 'Afecto', browLift: 0.14, browFurrow: 0, browTilt: 0.22, eyeOpen: 0.86, smile: 0.5, mouthOpen: 0.02, mouthWidth: 1.06, cheekSquint: 0.34 },
  { id: 'incomodidad', label: 'Incomodidad', browLift: 0.1, browFurrow: 0.3, browTilt: 0.26, eyeOpen: 0.9, smile: 0.1, mouthOpen: 0, mouthWidth: 0.94, cheekSquint: 0.08 },
  { id: 'escucha', label: 'Escucha activa', browLift: 0.12, browFurrow: 0.02, browTilt: 0.06, eyeOpen: 1.02, smile: 0.16, mouthOpen: 0, mouthWidth: 1.0, cheekSquint: 0.05 },
];

export const HUMAN_VISEMES: readonly {
  id: HumanVisemeId;
  label: string;
  jawOpen: number;
  lipWidth: number;
  lipRound: number;
  lipPress: number;
  tongueLift: number;
}[] = [
  { id: 'silencio', label: 'Silencio', jawOpen: 0, lipWidth: 1.0, lipRound: 0, lipPress: 0.2, tongueLift: 0 },
  { id: 'A', label: 'A', jawOpen: 0.78, lipWidth: 1.08, lipRound: 0.1, lipPress: 0, tongueLift: 0.05 },
  { id: 'E', label: 'E', jawOpen: 0.42, lipWidth: 1.26, lipRound: 0, lipPress: 0, tongueLift: 0.25 },
  { id: 'I', label: 'I', jawOpen: 0.24, lipWidth: 1.32, lipRound: 0, lipPress: 0, tongueLift: 0.42 },
  { id: 'O', label: 'O', jawOpen: 0.62, lipWidth: 0.64, lipRound: 0.82, lipPress: 0, tongueLift: 0.1 },
  { id: 'U', label: 'U', jawOpen: 0.34, lipWidth: 0.52, lipRound: 0.96, lipPress: 0, tongueLift: 0.15 },
  { id: 'MBP', label: 'M / B / P', jawOpen: 0.02, lipWidth: 0.94, lipRound: 0.1, lipPress: 0.95, tongueLift: 0 },
  { id: 'FV', label: 'F / V', jawOpen: 0.16, lipWidth: 1.02, lipRound: 0, lipPress: 0.62, tongueLift: 0.1 },
  { id: 'L', label: 'L', jawOpen: 0.35, lipWidth: 1.02, lipRound: 0.1, lipPress: 0, tongueLift: 0.85 },
  { id: 'S', label: 'S', jawOpen: 0.18, lipWidth: 1.18, lipRound: 0, lipPress: 0.2, tongueLift: 0.45 },
  { id: 'TDN', label: 'T / D / N', jawOpen: 0.28, lipWidth: 1.05, lipRound: 0, lipPress: 0.15, tongueLift: 0.72 },
  { id: 'R', label: 'R', jawOpen: 0.36, lipWidth: 0.84, lipRound: 0.42, lipPress: 0, tongueLift: 0.58 },
  { id: 'SH', label: 'SH / CH', jawOpen: 0.26, lipWidth: 0.74, lipRound: 0.65, lipPress: 0.1, tongueLift: 0.4 },
];

export const HUMAN_PERSONALITY_TRAITS: readonly {
  id: HumanPersonalityTraitId;
  label: string;
  postureDelta: number;
  speedDelta: number;
  gestureDelta: number;
  intensityDelta: number;
  eyeContactDelta: number;
}[] = [
  { id: 'curioso', label: 'Curioso', postureDelta: 0.1, speedDelta: 0.05, gestureDelta: 0.25, intensityDelta: 0.2, eyeContactDelta: 0.15 },
  { id: 'alegre', label: 'Alegre', postureDelta: 0.2, speedDelta: 0.08, gestureDelta: 0.3, intensityDelta: 0.25, eyeContactDelta: 0.2 },
  { id: 'serio', label: 'Serio', postureDelta: 0.22, speedDelta: -0.04, gestureDelta: -0.25, intensityDelta: -0.2, eyeContactDelta: 0.15 },
  { id: 'timido', label: 'Tímido', postureDelta: -0.25, speedDelta: -0.1, gestureDelta: -0.35, intensityDelta: -0.15, eyeContactDelta: -0.4 },
  { id: 'nervioso', label: 'Nervioso', postureDelta: -0.12, speedDelta: 0.12, gestureDelta: 0.3, intensityDelta: 0.2, eyeContactDelta: -0.25 },
  { id: 'valiente', label: 'Valiente', postureDelta: 0.35, speedDelta: 0.06, gestureDelta: 0.1, intensityDelta: 0.12, eyeContactDelta: 0.25 },
  { id: 'tranquilo', label: 'Tranquilo', postureDelta: 0.08, speedDelta: -0.1, gestureDelta: -0.15, intensityDelta: -0.15, eyeContactDelta: 0.1 },
  { id: 'energetico', label: 'Energético', postureDelta: 0.25, speedDelta: 0.2, gestureDelta: 0.42, intensityDelta: 0.32, eyeContactDelta: 0.15 },
  { id: 'impulsivo', label: 'Impulsivo', postureDelta: 0.12, speedDelta: 0.18, gestureDelta: 0.35, intensityDelta: 0.35, eyeContactDelta: 0.05 },
  { id: 'elegante', label: 'Elegante', postureDelta: 0.38, speedDelta: -0.05, gestureDelta: 0.12, intensityDelta: -0.08, eyeContactDelta: 0.2 },
  { id: 'torpe', label: 'Torpe', postureDelta: -0.18, speedDelta: -0.02, gestureDelta: 0.22, intensityDelta: 0.18, eyeContactDelta: -0.1 },
  { id: 'reservado', label: 'Reservado', postureDelta: 0.05, speedDelta: -0.06, gestureDelta: -0.3, intensityDelta: -0.25, eyeContactDelta: -0.15 },
  { id: 'expresivo', label: 'Expresivo', postureDelta: 0.15, speedDelta: 0.05, gestureDelta: 0.45, intensityDelta: 0.35, eyeContactDelta: 0.2 },
  { id: 'analitico', label: 'Analítico', postureDelta: 0.18, speedDelta: -0.02, gestureDelta: 0.05, intensityDelta: -0.1, eyeContactDelta: 0.28 },
  { id: 'confiado', label: 'Confiado', postureDelta: 0.34, speedDelta: 0.04, gestureDelta: 0.18, intensityDelta: 0.08, eyeContactDelta: 0.3 },
  { id: 'irritable', label: 'Irritable', postureDelta: 0.05, speedDelta: 0.1, gestureDelta: 0.2, intensityDelta: 0.3, eyeContactDelta: 0.1 },
];

export const HUMAN_LOCOMOTION_MODES: readonly {
  id: HumanLocomotionModeId;
  label: string;
  group: 'basica' | 'avanzada';
  cadenceHz: number;
  strideFactor: number;
  leanRad: number;
}[] = [
  { id: 'reposo', label: 'Reposo vivo', group: 'basica', cadenceHz: 0, strideFactor: 0, leanRad: 0 },
  { id: 'caminar_relajado', label: 'Caminar relajado', group: 'basica', cadenceHz: 1.55, strideFactor: 0.85, leanRad: 0.02 },
  { id: 'caminar_normal', label: 'Caminar normal', group: 'basica', cadenceHz: 1.85, strideFactor: 1.0, leanRad: 0.05 },
  { id: 'caminar_rapido', label: 'Caminar rápido', group: 'basica', cadenceHz: 2.35, strideFactor: 1.18, leanRad: 0.1 },
  { id: 'caminar_lento', label: 'Caminar lentamente', group: 'basica', cadenceHz: 1.2, strideFactor: 0.72, leanRad: 0.01 },
  { id: 'caminar_cansado', label: 'Caminar cansado', group: 'basica', cadenceHz: 1.15, strideFactor: 0.68, leanRad: 0.14 },
  { id: 'caminar_preocupado', label: 'Caminar preocupado', group: 'basica', cadenceHz: 1.65, strideFactor: 0.82, leanRad: 0.11 },
  { id: 'caminar_seguro', label: 'Caminar con seguridad', group: 'basica', cadenceHz: 1.9, strideFactor: 1.08, leanRad: -0.04 },
  { id: 'correr', label: 'Correr', group: 'basica', cadenceHz: 2.95, strideFactor: 1.48, leanRad: 0.18 },
  { id: 'correr_rapido', label: 'Correr rápidamente', group: 'basica', cadenceHz: 3.5, strideFactor: 1.72, leanRad: 0.25 },
  { id: 'trotar', label: 'Trotar', group: 'basica', cadenceHz: 2.55, strideFactor: 1.25, leanRad: 0.12 },
  { id: 'retroceder', label: 'Retroceder', group: 'basica', cadenceHz: 1.5, strideFactor: -0.75, leanRad: -0.06 },
  { id: 'lateral', label: 'Desplazarse lateralmente', group: 'basica', cadenceHz: 1.7, strideFactor: 0.65, leanRad: 0.04 },
  { id: 'girar', label: 'Girar', group: 'basica', cadenceHz: 1.25, strideFactor: 0.35, leanRad: 0.02 },
  { id: 'detenerse', label: 'Detenerse', group: 'basica', cadenceHz: 0.4, strideFactor: 0.15, leanRad: -0.04 },
  { id: 'acelerar', label: 'Acelerar', group: 'basica', cadenceHz: 2.75, strideFactor: 1.35, leanRad: 0.22 },
  { id: 'subir_escaleras', label: 'Subir escaleras', group: 'avanzada', cadenceHz: 1.65, strideFactor: 0.85, leanRad: 0.16 },
  { id: 'bajar_escaleras', label: 'Bajar escaleras', group: 'avanzada', cadenceHz: 1.7, strideFactor: 0.8, leanRad: -0.06 },
  { id: 'pendiente', label: 'Caminar por pendiente', group: 'avanzada', cadenceHz: 1.6, strideFactor: 0.9, leanRad: 0.18 },
  { id: 'esquivar', label: 'Esquivar obstáculos', group: 'avanzada', cadenceHz: 2.2, strideFactor: 1.0, leanRad: 0.12 },
  { id: 'agacharse', label: 'Agacharse', group: 'avanzada', cadenceHz: 1.25, strideFactor: 0.62, leanRad: 0.28 },
  { id: 'arrastrarse', label: 'Arrastrarse', group: 'avanzada', cadenceHz: 1.1, strideFactor: 0.5, leanRad: 0.65 },
  { id: 'trepar', label: 'Trepar', group: 'avanzada', cadenceHz: 1.4, strideFactor: 0.75, leanRad: 0.2 },
  { id: 'saltar', label: 'Saltar', group: 'avanzada', cadenceHz: 1.35, strideFactor: 0.8, leanRad: 0.1 },
  { id: 'aterrizar', label: 'Aterrizar', group: 'avanzada', cadenceHz: 0.9, strideFactor: 0.2, leanRad: 0.22 },
  { id: 'recuperar_equilibrio', label: 'Recuperar equilibrio', group: 'avanzada', cadenceHz: 1.6, strideFactor: 0.4, leanRad: -0.08 },
];

export const HUMAN_POSE_PRESETS: readonly {
  id: HumanPosePresetId;
  label: string;
  joints: Record<string, [number, number, number]>;
}[] = [
  { id: 'neutral', label: 'Neutral', joints: {} },
  { id: 't_pose', label: 'T-Pose', joints: { shoulderL: [0, 0, 1.48], shoulderR: [0, 0, -1.48], elbowL: [0, 0, 0], elbowR: [0, 0, 0] } },
  { id: 'a_pose', label: 'A-Pose', joints: { shoulderL: [0, 0, 0.46], shoulderR: [0, 0, -0.46], elbowL: [0, 0, 0.04], elbowR: [0, 0, -0.04] } },
  // dic-08: resuelto numéricamente (scripts/.tmp/crosssolve.ts): codos a los lados, antebrazos horizontales que se cruzan
  // delante del pecho (izquierdo por delante), cada mano junto al brazo contrario. El anterior dejaba las manos al frente.
  { id: 'brazos_cruzados', label: 'Brazos cruzados', joints: { shoulderL: [-0.13, -1.2, 0.19], elbowL: [-1.81, 0, 0], shoulderR: [0.13, 1.29, -0.4], elbowR: [-1.79, 0, 0] } },
  { id: 'manos_cintura', label: 'Manos en cintura', joints: { shoulderL: [0.05, 0, 0.58], elbowL: [-0.35, 0, -1.25], shoulderR: [0.05, 0, -0.58], elbowR: [-0.35, 0, 1.25] } },
  { id: 'sentado', label: 'Sentado', joints: { hipL: [-1.42, 0, 0], kneeL: [1.42, 0, 0], hipR: [-1.42, 0, 0], kneeR: [1.42, 0, 0], shoulderL: [-0.25, 0, 0.12], elbowL: [-0.45, 0, 0], shoulderR: [-0.25, 0, -0.12], elbowR: [-0.45, 0, 0] } },
  { id: 'pensativo', label: 'Pensativo', joints: { head: [0.12, -0.15, 0.08], shoulderR: [-0.72, -0.2, -0.14], elbowR: [-1.62, 0, 0.25], shoulderL: [-0.2, 0.15, 0.14], elbowL: [-0.9, 0, -0.25] } },
  { id: 'sorprendido', label: 'Sorprendido', joints: { spine: [-0.1, 0, 0], shoulderL: [-0.85, 0, 0.48], elbowL: [-0.95, 0, 0], shoulderR: [-0.85, 0, -0.48], elbowR: [-0.95, 0, 0] } },
  { id: 'profesional', label: 'Profesional', joints: { spine: [-0.03, 0, 0], shoulderR: [-0.52, -0.15, -0.18], elbowR: [-0.82, 0, 0], shoulderL: [-0.12, 0, 0.14], elbowL: [-0.35, 0, 0] } },
  { id: 'explorador', label: 'Explorador', joints: { spine: [0.06, -0.1, 0], head: [-0.05, 0.15, 0], shoulderL: [-0.18, 0, 0.18], shoulderR: [-0.4, 0, -0.22], elbowR: [-0.75, 0, 0] } },
  { id: 'saludar', label: 'Saludar', joints: { head: [-0.04, 0.08, -0.06], shoulderR: [-0.42, 0.12, -2.28], elbowR: [-0.18, 0, -0.36], shoulderL: [0.04, 0, 0.16], elbowL: [-0.14, 0, 0] } },
  { id: 'senalar', label: 'Señalar', joints: { spine: [0.04, -0.14, 0], head: [0, 0.14, 0], shoulderR: [-1.32, -0.12, -0.18], elbowR: [-0.12, 0, 0], shoulderL: [0.06, 0, 0.18], elbowL: [-0.22, 0, 0] } },
  { id: 'hablar', label: 'Hablar / explicar', joints: { spine: [0.02, 0.04, 0], shoulderR: [-0.52, -0.14, -0.22], elbowR: [-1.02, 0.18, 0], shoulderL: [-0.46, 0.16, 0.22], elbowL: [-0.94, -0.18, 0] } },
  { id: 'recoger', label: 'Recoger del suelo', joints: { spine: [0.62, 0, 0], hipL: [-0.65, 0, 0], kneeL: [0.95, 0, 0], hipR: [-0.78, 0, 0], kneeR: [1.08, 0, 0], shoulderR: [-0.72, 0.12, -0.14], elbowR: [-0.22, 0, 0] } },
  { id: 'cargar_caja', label: 'Cargar objeto', joints: { spine: [-0.08, 0, 0], shoulderL: [-0.48, 0.22, 0.22], elbowL: [-1.18, -0.18, 0], shoulderR: [-0.48, -0.22, -0.22], elbowR: [-1.18, 0.18, 0] } },
  { id: 'abrir_puerta', label: 'Abrir puerta', joints: { spine: [0.08, -0.16, 0], shoulderR: [-0.92, -0.18, -0.16], elbowR: [-0.44, 0, 0], shoulderL: [0.06, 0, 0.18], elbowL: [-0.16, 0, 0] } },
  { id: 'usar_telefono', label: 'Usar teléfono', joints: { head: [0.24, -0.06, 0], shoulderR: [-0.54, 0.22, -0.16], elbowR: [-1.42, 0.24, 0], shoulderL: [-0.12, 0, 0.16], elbowL: [-0.32, 0, 0] } },
  { id: 'beber', label: 'Beber / comer', joints: { head: [-0.08, 0, 0], shoulderR: [-0.74, 0.28, -0.2], elbowR: [-1.72, 0.22, 0], shoulderL: [0.04, 0, 0.16], elbowL: [-0.18, 0, 0] } },
];

export const HUMAN_INTERACTIONS_CATALOG: readonly HumanInteractionSpec[] = [
  { id: 'saludo', label: 'Saludo', participants: 2, relativeDistanceMeters: 1.45, approachTimeSec: 0.7, durationSec: 2.5, contactPoint: 'visual', primaryAction: 'saludar', responseAction: 'saludar', primaryExpression: 'alegria', responseExpression: 'sonrisa', primaryHandPose: 'saludar', responseHandPose: 'saludar', endState: 'idle_friendly' },
  { id: 'estrechar_manos', label: 'Estrechar manos', participants: 2, relativeDistanceMeters: 0.92, approachTimeSec: 0.9, durationSec: 2.8, contactPoint: 'mano_derecha', primaryAction: 'estrechar', responseAction: 'estrechar', primaryExpression: 'sonrisa', responseExpression: 'sonrisa', primaryHandPose: 'agarre_cilindrico', responseHandPose: 'agarre_cilindrico', endState: 'idle_professional' },
  { id: 'abrazo', label: 'Abrazo', participants: 2, relativeDistanceMeters: 0.44, approachTimeSec: 0.85, durationSec: 3.2, contactPoint: 'torso_hombros', primaryAction: 'abrazar', responseAction: 'abrazar', primaryExpression: 'alivio', responseExpression: 'alegria', primaryHandPose: 'apoyar_palma', responseHandPose: 'apoyar_palma', endState: 'idle_warm' },
  { id: 'conversacion_pie', label: 'Conversación de pie', participants: 2, relativeDistanceMeters: 1.15, approachTimeSec: 0.6, durationSec: 6.0, contactPoint: 'mirada', primaryAction: 'explicar', responseAction: 'escuchar', primaryExpression: 'curiosidad', responseExpression: 'sonrisa', primaryHandPose: 'abierta', responseHandPose: 'relajada', endState: 'conversing' },
  { id: 'conversacion_sentados', label: 'Conversación sentados', participants: 2, relativeDistanceMeters: 1.1, approachTimeSec: 0.8, durationSec: 6.0, contactPoint: 'mirada', primaryAction: 'conversar', responseAction: 'asentir', primaryExpression: 'sonrisa', responseExpression: 'concentracion', primaryHandPose: 'abierta', responseHandPose: 'entrelazar_manos', endState: 'seated_idle' },
  { id: 'caminar_juntos', label: 'Caminar juntos', participants: 2, relativeDistanceMeters: 0.85, approachTimeSec: 0.5, durationSec: 5.0, contactPoint: 'hombro_lateral', primaryAction: 'caminar', responseAction: 'caminar', primaryExpression: 'sonrisa', responseExpression: 'curiosidad', primaryHandPose: 'relajada', responseHandPose: 'relajada', endState: 'walking' },
  { id: 'entregar_objeto', label: 'Entregar objeto', participants: 2, relativeDistanceMeters: 0.95, approachTimeSec: 0.75, durationSec: 2.6, contactPoint: 'mano_objeto', primaryAction: 'entregar', responseAction: 'recibir', primaryExpression: 'sonrisa', responseExpression: 'curiosidad', primaryHandPose: 'sujetar_taza', responseHandPose: 'agarre_cilindrico', endState: 'object_transferred' },
  { id: 'recibir_objeto', label: 'Recibir objeto', participants: 2, relativeDistanceMeters: 0.95, approachTimeSec: 0.75, durationSec: 2.6, contactPoint: 'mano_objeto', primaryAction: 'recibir', responseAction: 'entregar', primaryExpression: 'alegria', responseExpression: 'sonrisa', primaryHandPose: 'agarre_cilindrico', responseHandPose: 'sujetar_taza', endState: 'holding_object' },
  { id: 'ayudar_levantarse', label: 'Ayudar a levantarse', participants: 2, relativeDistanceMeters: 0.72, approachTimeSec: 0.8, durationSec: 3.0, contactPoint: 'antebrazo_mano', primaryAction: 'levantar', responseAction: 'levantarse', primaryExpression: 'determinacion', responseExpression: 'alivio', primaryHandPose: 'agarre_cilindrico', responseHandPose: 'agarre_cilindrico', endState: 'standing' },
  { id: 'consolar', label: 'Consolar', participants: 2, relativeDistanceMeters: 0.68, approachTimeSec: 0.7, durationSec: 3.8, contactPoint: 'hombro', primaryAction: 'consolar', responseAction: 'tristeza', primaryExpression: 'preocupacion', responseExpression: 'tristeza', primaryHandPose: 'apoyar_palma', responseHandPose: 'relajada', endState: 'calming' },
  { id: 'sujetar_mano', label: 'Sujetar la mano', participants: 2, relativeDistanceMeters: 0.64, approachTimeSec: 0.6, durationSec: 3.5, contactPoint: 'palma', primaryAction: 'sujetar_mano', responseAction: 'sujetar_mano', primaryExpression: 'sonrisa', responseExpression: 'alivio', primaryHandPose: 'entrelazar_manos', responseHandPose: 'entrelazar_manos', endState: 'holding_hands' },
  { id: 'mano_hombro', label: 'Apoyar mano sobre hombro', participants: 2, relativeDistanceMeters: 0.76, approachTimeSec: 0.65, durationSec: 2.8, contactPoint: 'hombro_izq', primaryAction: 'apoyar_hombro', responseAction: 'mirar', primaryExpression: 'determinacion', responseExpression: 'curiosidad', primaryHandPose: 'apoyar_palma', responseHandPose: 'relajada', endState: 'reassured' },
  { id: 'discutir', label: 'Discutir', participants: 2, relativeDistanceMeters: 1.05, approachTimeSec: 0.45, durationSec: 4.0, contactPoint: 'mirada_tensa', primaryAction: 'discutir', responseAction: 'negar', primaryExpression: 'frustracion', responseExpression: 'enojo', primaryHandPose: 'senalar', responseHandPose: 'abierta', endState: 'tense' },
  { id: 'alejarse_discusion', label: 'Alejarse tras discusión', participants: 2, relativeDistanceMeters: 1.35, approachTimeSec: 0.5, durationSec: 3.2, contactPoint: 'ninguno', primaryAction: 'retroceder', responseAction: 'frustracion', primaryExpression: 'tristeza', responseExpression: 'frustracion', primaryHandPose: 'puno', responseHandPose: 'relajada', endState: 'separated' },
  { id: 'reaccionar_sonido', label: 'Reaccionar ante un sonido', participants: 2, relativeDistanceMeters: 1.2, approachTimeSec: 0.2, durationSec: 2.4, contactPoint: 'atencion_compartida', primaryAction: 'asustarse', responseAction: 'buscar', primaryExpression: 'sorpresa', responseExpression: 'preocupacion', primaryHandPose: 'abierta', responseHandPose: 'relajada', endState: 'alert' },
  { id: 'observar_objeto', label: 'Observar juntos un objeto', participants: 2, relativeDistanceMeters: 0.9, approachTimeSec: 0.5, durationSec: 4.0, contactPoint: 'objetivo_comun', primaryAction: 'senalar', responseAction: 'observar', primaryExpression: 'curiosidad', responseExpression: 'asombro', primaryHandPose: 'senalar', responseHandPose: 'relajada', endState: 'inspecting' },
];

export const HUMAN_OBJECT_GRASP_CATALOG: readonly HumanObjectGraspSpec[] = [
  { id: 'telefono', label: 'Teléfono', position: [0.22, 1.24, 0.28], rotation: [-0.35, -0.2, 0.1], compatibleHand: 'right', fingerPose: 'sujetar_telefono', approachDistance: 0.45, interactionType: 'grasp', states: ['en_mano', 'leyendo', 'llamada'], compatibleActions: ['consultar_telefono', 'caminar'] },
  { id: 'taza', label: 'Taza', position: [0.24, 1.18, 0.3], rotation: [0, 0, 0], compatibleHand: 'right', fingerPose: 'sujetar_taza', approachDistance: 0.5, interactionType: 'grasp', states: ['en_mesa', 'sujeta', 'bebiendo'], compatibleActions: ['beber', 'sentarse'] },
  { id: 'botella', label: 'Botella', position: [0.24, 1.16, 0.32], rotation: [0, 0, 0], compatibleHand: 'right', fingerPose: 'agarre_cilindrico', approachDistance: 0.52, interactionType: 'grasp', states: ['cerrada', 'abierta', 'bebiendo'], compatibleActions: ['beber', 'entregar'] },
  { id: 'libro', label: 'Libro', position: [0, 1.16, 0.34], rotation: [-0.55, 0, 0], compatibleHand: 'both', fingerPose: 'agarre_dos_manos', approachDistance: 0.55, interactionType: 'grasp', states: ['cerrado', 'abierto', 'leyendo'], compatibleActions: ['leer', 'sentarse'] },
  { id: 'computadora', label: 'Computadora', position: [0, 0.92, 0.42], rotation: [0, 0, 0], compatibleHand: 'both', fingerPose: 'apoyar_palma', approachDistance: 0.62, interactionType: 'operate', states: ['apagada', 'activa', 'escribiendo'], compatibleActions: ['usar_computadora', 'sentarse'] },
  { id: 'teclado', label: 'Teclado', position: [0, 0.88, 0.38], rotation: [0, 0, 0], compatibleHand: 'both', fingerPose: 'apoyar_palma', approachDistance: 0.58, interactionType: 'operate', states: ['reposo', 'tecleando'], compatibleActions: ['escribir', 'usar_computadora'] },
  { id: 'silla', label: 'Silla', position: [0, 0.48, -0.18], rotation: [0, 0, 0], compatibleHand: 'both', fingerPose: 'relajada', approachDistance: 0.7, interactionType: 'sit', states: ['libre', 'ocupada'], compatibleActions: ['sentarse', 'levantarse'] },
  { id: 'sofa', label: 'Sofá', position: [0, 0.44, -0.22], rotation: [0, 0, 0], compatibleHand: 'both', fingerPose: 'relajada', approachDistance: 0.78, interactionType: 'sit', states: ['libre', 'sentado', 'recostado'], compatibleActions: ['sentarse', 'conversar'] },
  { id: 'cama', label: 'Cama', position: [0, 0.52, 0], rotation: [0, 0, 0], compatibleHand: 'both', fingerPose: 'relajada', approachDistance: 0.85, interactionType: 'sit', states: ['despierto', 'acostado', 'durmiendo'], compatibleActions: ['acostarse', 'despertar', 'dormir'] },
  { id: 'puerta', label: 'Puerta (manija)', position: [0.28, 1.02, 0.46], rotation: [0, 0, 0], compatibleHand: 'right', fingerPose: 'agarre_cilindrico', approachDistance: 0.65, interactionType: 'operate', states: ['cerrada', 'en_movimiento', 'abierta'], compatibleActions: ['abrir_puerta', 'cerrar_puerta'] },
  { id: 'ventana', label: 'Ventana', position: [0, 1.32, 0.45], rotation: [0, 0, 0], compatibleHand: 'both', fingerPose: 'agarre_dos_manos', approachDistance: 0.62, interactionType: 'operate', states: ['cerrada', 'abierta'], compatibleActions: ['abrir_ventana'] },
  { id: 'cortina', label: 'Cortina', position: [0.3, 1.38, 0.4], rotation: [0, 0, 0], compatibleHand: 'right', fingerPose: 'agarre_pequeno', approachDistance: 0.6, interactionType: 'operate', states: ['abierta', 'cerrada'], compatibleActions: ['cerrar_cortina'] },
  { id: 'lavabo', label: 'Lavabo', position: [0, 0.88, 0.42], rotation: [0, 0, 0], compatibleHand: 'both', fingerPose: 'abierta', approachDistance: 0.58, interactionType: 'operate', states: ['seco', 'agua_corriendo'], compatibleActions: ['lavar_manos', 'lavar_cara'] },
  { id: 'herramientas', label: 'Herramientas', position: [0.26, 1.08, 0.34], rotation: [0.2, 0, -0.1], compatibleHand: 'right', fingerPose: 'sujetar_herramienta', approachDistance: 0.55, interactionType: 'grasp', states: ['guardada', 'en_uso'], compatibleActions: ['usar_herramientas'] },
  { id: 'caja', label: 'Caja (2 manos)', position: [0, 1.04, 0.34], rotation: [0, 0, 0], compatibleHand: 'both', fingerPose: 'agarre_dos_manos', approachDistance: 0.52, interactionType: 'grasp', states: ['en_suelo', 'cargando'], compatibleActions: ['cargar_caja', 'caminar'] },
  { id: 'mochila', label: 'Mochila (espalda)', position: [0, 1.14, -0.22], rotation: [0, 0, 0], compatibleHand: 'both', fingerPose: 'agarre_cilindrico', approachDistance: 0.65, interactionType: 'support', states: ['en_suelo', 'equipada'], compatibleActions: ['cargar', 'caminar'] },
  { id: 'vehiculo', label: 'Vehículo (volante)', position: [0, 1.05, 0.44], rotation: [-0.4, 0, 0], compatibleHand: 'both', fingerPose: 'agarre_cilindrico', approachDistance: 0.8, interactionType: 'operate', states: ['estacionado', 'conduciendo'], compatibleActions: ['sentarse', 'conducir'] },
];

export const HUMAN_QUALITY_PROFILES: readonly {
  id: HumanQualityProfileId;
  label: string;
  lod: 0 | 1 | 2;
  shadows: boolean;
  secondaryHair: boolean;
  microexpressions: boolean;
  description: string;
}[] = [
  { id: 'mobile_preview', label: 'Mobile Preview', lod: 1, shadows: false, secondaryHair: false, microexpressions: true, description: 'Optimizado para edición fluida en iPhone 11.' },
  { id: 'balanced', label: 'Balanced', lod: 0, shadows: true, secondaryHair: true, microexpressions: true, description: 'Equilibrio entre fidelidad facial, cabello y fluidez.' },
  { id: 'cinematic_high', label: 'Cinematic High', lod: 0, shadows: true, secondaryHair: true, microexpressions: true, description: 'Máximo detalle de rostro, pestañas, cabello y sombras.' },
  { id: 'crowd_optimized', label: 'Crowd Optimized', lod: 2, shadows: false, secondaryHair: false, microexpressions: false, description: 'Geometría ligera para multitudes y tomas lejanas.' },
];

export function createDefaultAccessories(overrides?: Partial<HumanAccessoriesConfig>): HumanAccessoriesConfig {
  return {
    glasses: false,
    glassesColor: '#1f2937',
    cap: false,
    capColor: '#2563eb',
    hat: false,
    hatColor: '#5c4033',
    backpack: false,
    backpackColor: '#4b5563',
    watch: false,
    watchColor: '#374151',
    bracelet: false,
    braceletColor: '#b45309',
    earrings: false,
    earringsColor: '#f59e0b',
    necklace: false,
    necklaceColor: '#d97706',
    headphones: false,
    headphonesColor: '#1e293b',
    helmet: false,
    helmetColor: '#eab308',
    belt: false,
    beltColor: '#4a3529',
    beltBuckleColor: '#9ca3af',
    mask: false,
    maskColor: '#e2e8f0',
    scarf: false,
    scarfColor: '#7f1d1d',
    ...overrides,
  };
}

function createDefaultPerformance(): HumanCharacterProfile['performance'] {
  return {
    expressions: { sonrisa: 0.25 },
    microexpressionsEnabled: true,
    microexpressionFrequency: 1.0,
    microexpressionIntensity: 0.85,
    viseme: 'silencio',
    visemeStrength: 0,
    lipSyncSource: 'none',
    gazeTarget: 'entorno',
    gazeBehavior: 'contacto_visual',
    gazeYawDeg: 0,
    gazePitchDeg: 0,
    locomotion: 'reposo',
    locomotionSpeed: 1.0,
    strideScale: 1.0,
    armSwing: 1.0,
    bodyLean: 0,
    fatigue: 0,
    posePreset: 'neutral',
    jointOffsets: {},
    layerWeights: {
      locomotion: 1,
      torso: 1,
      arms: 1,
      hands: 1,
      head: 1,
      gaze: 1,
      expression: 1,
      viseme: 1,
      breathing: 1,
      hair: 1,
    },
  };
}

/**
 * DANIEL — Redesigned Cinematic Stylized Low Poly Male Standard
 * Faithful to Daniel reference sheet: warm medium tan skin, tousled multi-lock dark brown hair,
 * olive-green cuffed tee, dark navy low-poly pants, sturdy brown shoes, expressive friendly face.
 */
export function createDanielProfile(): HumanCharacterProfile {
  const now = '2026-12-02T00:00:00.000Z';
  const casualOutfit: HumanOutfitEntry = {
    id: 'daniel-casual',
    name: 'Casual (Oficial)',
    theme: 'casual',
    topStyle: 'camiseta',
    topColor: '#5e7e53',
    innerShirtColor: '#e7e2da',
    topRoughness: 0.82,
    topFit: 1.0,
    bottomStyle: 'pantalon_recto',
    bottomColor: '#363d54',
    bottomCuffed: false,
    bottomRoughness: 0.84,
    footwearStyle: 'zapatos',
    footwearColor: '#5d4236',
    soleColor: '#34241e',
    accessories: createDefaultAccessories(),
  };

  return {
    format: HUMAN_STUDIO_FORMAT,
    schemaVersion: HUMAN_STUDIO_SCHEMA_VERSION,
    isBuiltInProtagonist: true,
    builtInId: 'daniel',
    createdAt: now,
    updatedAt: now,
    identity: {
      id: 'daniel',
      name: 'Daniel',
      shortName: 'Daniel',
      narrativeAge: 23,
      visualAge: 'juventud',
      heightMeters: 1.78,
      description: 'Protagonista recurrente de Archivo Insólito. Estándar masculino Stylized Low Poly.',
      profession: 'Explorador y divulgador',
      voiceProfile: 'Voz juvenil cálida (masculina)',
      accentColor: '#5e7e53',
      group: 'Archivo Insólito',
      castRole: 'Protagonista',
      relations: [
        { targetId: 'elena-adult-f', relation: 'amigos', familiarity: 0.9, preferredDistanceMeters: 1.05, greetingStyle: 'cercano' },
        { targetId: 'pedro', relation: 'companeros', familiarity: 0.75, preferredDistanceMeters: 1.25, greetingStyle: 'cercano' },
      ],
      productionNotes: 'Referencia oficial masculina de Human Studio v1.0.',
    },
    body: {
      baseMesh: 'hombre_joven',
      complexion: 'atletica',
      heightMeters: 1.78,
      headScale: 1.0,
      neckLength: 1.0,
      neckWidth: 1.0,
      shoulderWidth: 1.04,
      chestWidth: 1.02,
      backWidth: 1.02,
      torsoLength: 1.0,
      waistWidth: 0.92,
      hipWidth: 0.96,
      armLength: 1.0,
      armThickness: 1.02,
      forearmThickness: 1.0,
      handSize: 1.0,
      legLength: 1.02,
      thighThickness: 1.0,
      calfThickness: 0.98,
      footSize: 1.0,
      basePosture: 0.16,
    },
    face: {
      faceShape: 'ovalado',
      headHeight: 1.0,
      headWidth: 1.0,
      headDepth: 1.0,
      foreheadHeight: 1.0,
      cheekVolume: 0.92,
      cheekboneHeight: 1.04,
      jawWidth: 1.06,
      jawLength: 1.0,
      jawRoundness: 0.42,
      chinLength: 1.0,
      chinWidth: 1.0,
      chinProjection: 1.05,
      noseLength: 0.95,
      noseWidth: 0.96,
      noseBridge: 1.02,
      noseTip: 1.0,
      noseHeight: 1.0,
      noseTilt: 0.04,
      mouthWidth: 1.0,
      lipThickness: 1.04,
      mouthHeight: 1.0,
      mouthCorners: 0.18,
      neutralOpenness: 0,
      earSize: 0.96,
      earHeight: 1.0,
      earProtrusion: 0.94,
    },
    eyes: {
      eyeSize: 1.0,
      eyeSpacing: 1.0,
      eyeHeight: 1.0,
      eyeTilt: 0.01,
      irisColor: '#4a3122',
      pupilDiameter: 0.48,
      eyelidOpenness: 1.0,
      upperLashLength: 0.25,
      lowerLashLength: 0.08,
      lashThickness: 0.44,
      browShape: 'gruesa',
      browThickness: 1.18,
      browColor: '#372318',
    },
    skin: {
      skinColor: '#e4a373',
      undertone: 'calido',
      freckles: 0,
      moles: 0,
      blush: 0.16,
      darkCircles: 0,
      wrinkles: 0,
      dirt: 0,
      sweat: 0,
      stubble: 0,
    },
    hair: {
      style: 'daniel_tousled',
      color: '#4d3427',
      highlightColor: '#694735',
      tieColor: '#353d54',
      length: 1.04,
      topVolume: 1.18,
      sideVolume: 1.06,
      backLength: 1.04,
      strandSeparation: 0.78,
      curvature: 0.58,
      wave: 0.32,
      curl: 0.12,
      orientation: 0.25,
      gloss: 0.32,
      roughness: 0.46,
      secondaryMotion: {
        enabled: true,
        stiffness: 0.78,
        damping: 0.72,
        gravity: 0.7,
        motionInfluence: 0.45,
        windInfluence: 0.5,
      },
    },
    facialHair: {
      style: 'ninguna',
      color: '#3c2920',
      length: 1.0,
      density: 0.6,
    },
    hands: {
      leftPose: 'relajada',
      rightPose: 'relajada',
    },
    activeOutfitId: casualOutfit.id,
    outfits: [
      casualOutfit,
      {
        ...casualOutfit,
        id: 'daniel-dormitorio',
        name: 'Dormitorio',
        theme: 'pijama',
        topColor: '#64748b',
        bottomColor: '#1e293b',
        footwearStyle: 'sandalias',
        footwearColor: '#475569',
      },
      {
        ...casualOutfit,
        id: 'daniel-cientifico',
        name: 'Científico',
        theme: 'cientifico',
        topStyle: 'abrigo',
        topColor: '#f1f5f9',
        innerShirtColor: '#3b82f6',
        bottomColor: '#334155',
        accessories: createDefaultAccessories({ glasses: true, watch: true }),
      },
      {
        ...casualOutfit,
        id: 'daniel-explorador',
        name: 'Explorador',
        theme: 'exploracion',
        topStyle: 'chaleco',
        topColor: '#7c5d41',
        innerShirtColor: '#5e7e53',
        bottomStyle: 'pantalon_cargo',
        bottomColor: '#6d624c',
        bottomCuffed: true,
        footwearStyle: 'botas',
        footwearColor: '#6d4734',
        accessories: createDefaultAccessories({ backpack: true, belt: true, watch: true }),
      },
      {
        ...casualOutfit,
        id: 'daniel-formal',
        name: 'Formal',
        theme: 'formal',
        topStyle: 'chamarra',
        topColor: '#1f2937',
        innerShirtColor: '#f8fafc',
        bottomColor: '#1e293b',
        footwearColor: '#29201b',
        accessories: createDefaultAccessories({ belt: true, watch: true }),
      },
    ],
    personality: {
      enabled: true,
      traits: ['curioso', 'expresivo', 'valiente', 'nervioso'],
      postureBias: 0.14,
      walkSpeedBias: 1.05,
      gestureFrequency: 1.15,
      emotionalIntensity: 1.15,
      eyeContactBias: 0.78,
      handExpressiveness: 1.1,
      headTiltBias: 0.15,
      breathingRate: 1.02,
    },
    performance: {
      ...createDefaultPerformance(),
      expressions: { sonrisa: 0.32 },
    },
    customClips: [],
    outlineDefault: false,
  };
}

/**
 * ELENA — Redesigned Cinematic Stylized Low Poly Female Standard
 * Faithful to Elena reference sheet: warm medium skin with subtle freckles, high voluminous
 * wavy dark-brown ponytail with purple hair tie, expressive brown eyes with eyelashes,
 * rolled-sleeve purple button shirt over white tee, belt, olive cargo cuffed pants, watch,
 * sturdy brown lace-up boots.
 */
export function createElenaProfile(): HumanCharacterProfile {
  const now = '2026-12-02T00:00:00.000Z';
  const signatureOutfit: HumanOutfitEntry = {
    id: 'elena-exploracion',
    name: 'Aventura / Oficial',
    theme: 'exploracion',
    topStyle: 'camisa_abierta_playera',
    topColor: '#75378c',
    innerShirtColor: '#f4f0ec',
    topRoughness: 0.8,
    topFit: 0.96,
    bottomStyle: 'pantalon_cargo',
    bottomColor: '#867355',
    bottomCuffed: true,
    bottomRoughness: 0.84,
    footwearStyle: 'botas',
    footwearColor: '#7c523c',
    soleColor: '#29201c',
    accessories: createDefaultAccessories({
      belt: true,
      beltColor: '#4c3629',
      beltBuckleColor: '#aeb8c6',
      watch: true,
      watchColor: '#3d4350',
    }),
  };

  return {
    format: HUMAN_STUDIO_FORMAT,
    schemaVersion: HUMAN_STUDIO_SCHEMA_VERSION,
    isBuiltInProtagonist: true,
    builtInId: 'elena-adult-f',
    createdAt: now,
    updatedAt: now,
    identity: {
      id: 'elena-adult-f',
      name: 'Elena',
      shortName: 'Elena',
      narrativeAge: 24,
      visualAge: 'juventud',
      heightMeters: 1.7,
      description: 'Co-protagonista de Archivo Insólito. Estándar femenino Stylized Low Poly.',
      profession: 'Investigadora y estratega',
      voiceProfile: 'Voz femenina clara y expresiva',
      accentColor: '#7b3e8f',
      group: 'Archivo Insólito',
      castRole: 'Protagonista',
      relations: [
        { targetId: 'daniel', relation: 'amigos', familiarity: 0.9, preferredDistanceMeters: 1.05, greetingStyle: 'cercano' },
        { targetId: 'pedro', relation: 'companeros', familiarity: 0.8, preferredDistanceMeters: 1.2, greetingStyle: 'cercano' },
      ],
      productionNotes: 'Referencia oficial femenina de Human Studio v2.0.',
    },
    body: {
      baseMesh: 'mujer_joven',
      complexion: 'promedio',
      heightMeters: 1.7,
      headScale: 1.02,
      neckLength: 0.98,
      neckWidth: 0.9,
      shoulderWidth: 0.96,
      chestWidth: 0.96,
      backWidth: 0.95,
      torsoLength: 0.98,
      waistWidth: 0.82,
      hipWidth: 1.05,
      armLength: 0.99,
      armThickness: 0.93,
      forearmThickness: 0.91,
      handSize: 0.98,
      legLength: 1.04,
      thighThickness: 0.98,
      calfThickness: 0.94,
      footSize: 0.98,
      basePosture: 0.22,
    },
    face: {
      faceShape: 'ovalado',
      headHeight: 1.0,
      headWidth: 1.0,
      headDepth: 1.0,
      foreheadHeight: 1.0,
      cheekVolume: 0.98,
      cheekboneHeight: 1.1,
      jawWidth: 0.88,
      jawLength: 0.96,
      jawRoundness: 0.64,
      chinLength: 0.94,
      chinWidth: 0.9,
      chinProjection: 0.98,
      noseLength: 0.9,
      noseWidth: 0.86,
      noseBridge: 0.94,
      noseTip: 0.9,
      noseHeight: 1.0,
      noseTilt: 0.12,
      mouthWidth: 1.0,
      lipThickness: 1.2,
      mouthHeight: 1.0,
      mouthCorners: 0.26,
      neutralOpenness: 0,
      earSize: 0.92,
      earHeight: 1.0,
      earProtrusion: 0.9,
    },
    eyes: {
      eyeSize: 1.08,
      eyeSpacing: 1.0,
      eyeHeight: 1.0,
      eyeTilt: 0.06,
      irisColor: '#4c2c1a',
      pupilDiameter: 0.52,
      eyelidOpenness: 1.04,
      upperLashLength: 0.84,
      lowerLashLength: 0.3,
      lashThickness: 0.78,
      browShape: 'arqueada',
      browThickness: 0.94,
      browColor: '#3f261b',
    },
    skin: {
      skinColor: '#e8ac82',
      undertone: 'calido',
      freckles: 0.56,
      moles: 0.04,
      blush: 0.34,
      darkCircles: 0,
      wrinkles: 0,
      dirt: 0,
      sweat: 0,
      stubble: 0,
    },
    hair: {
      style: 'elena_high_ponytail',
      color: '#492d22',
      highlightColor: '#6d4534',
      tieColor: '#8d4fb0',
      length: 1.2,
      topVolume: 1.18,
      sideVolume: 1.14,
      backLength: 1.22,
      strandSeparation: 0.82,
      curvature: 0.74,
      wave: 0.78,
      curl: 0.42,
      orientation: -0.2,
      gloss: 0.38,
      roughness: 0.44,
      secondaryMotion: {
        enabled: true,
        stiffness: 0.62,
        damping: 0.64,
        gravity: 1.0,
        motionInfluence: 0.85,
        windInfluence: 0.72,
      },
    },
    facialHair: {
      style: 'ninguna',
      color: '#4c3227',
      length: 1.0,
      density: 0,
    },
    hands: {
      leftPose: 'relajada',
      rightPose: 'relajada',
    },
    activeOutfitId: signatureOutfit.id,
    outfits: [
      signatureOutfit,
      {
        ...signatureOutfit,
        id: 'elena-casual',
        name: 'Casual',
        theme: 'casual',
        topStyle: 'blusa',
        topColor: '#4f7a96',
        bottomStyle: 'jeans',
        bottomColor: '#344156',
        bottomCuffed: false,
        footwearStyle: 'tenis',
        footwearColor: '#e2e8f0',
      },
      {
        ...signatureOutfit,
        id: 'elena-cientifica',
        name: 'Científica',
        theme: 'cientifico',
        topStyle: 'abrigo',
        topColor: '#f8fafc',
        innerShirtColor: '#7b3e8f',
        bottomStyle: 'pantalon_recto',
        bottomColor: '#334155',
        bottomCuffed: false,
        footwearStyle: 'zapatos',
        footwearColor: '#47362e',
        accessories: createDefaultAccessories({ glasses: true, watch: true }),
      },
      {
        ...signatureOutfit,
        id: 'elena-pijama',
        name: 'Pijama',
        theme: 'pijama',
        topStyle: 'playera',
        topColor: '#a855f7',
        bottomStyle: 'deportivo',
        bottomColor: '#312e81',
        bottomCuffed: false,
        footwearStyle: 'sandalias',
        footwearColor: '#6d28d9',
        accessories: createDefaultAccessories(),
      },
      {
        ...signatureOutfit,
        id: 'elena-formal',
        name: 'Formal',
        theme: 'formal',
        topStyle: 'chamarra',
        topColor: '#3b1f4c',
        innerShirtColor: '#faf5ff',
        bottomStyle: 'falda',
        bottomColor: '#1f2937',
        bottomCuffed: false,
        footwearStyle: 'zapatos',
        footwearColor: '#29201c',
        accessories: createDefaultAccessories({ earrings: true, necklace: true }),
      },
    ],
    personality: {
      enabled: true,
      traits: ['analitico', 'confiado', 'valiente', 'alegre'],
      postureBias: 0.24,
      walkSpeedBias: 1.0,
      gestureFrequency: 0.92,
      emotionalIntensity: 0.95,
      eyeContactBias: 0.9,
      handExpressiveness: 0.95,
      headTiltBias: -0.06,
      breathingRate: 0.96,
    },
    performance: {
      ...createDefaultPerformance(),
      expressions: { sonrisa: 0.36 },
    },
    customClips: [],
    outlineDefault: false,
  };
}

/**
 * PEDRO — Upgraded Visual Standard preserving IntechNology identity, colors, uniform, mustache & 1.75 m height.
 */
export function createPedroProfile(): HumanCharacterProfile {
  const now = '2026-12-02T00:00:00.000Z';
  const intechOutfit: HumanOutfitEntry = {
    id: 'pedro-intechnology',
    name: 'Uniforme IntechNology (Original)',
    theme: 'profesional',
    topStyle: 'uniforme_intechnology',
    topColor: '#eceff3',
    innerShirtColor: '#f97316',
    topRoughness: 0.78,
    topFit: 1.0,
    bottomStyle: 'jeans',
    bottomColor: '#2c4a75',
    bottomCuffed: false,
    bottomRoughness: 0.84,
    footwearStyle: 'botas',
    footwearColor: '#6e4732',
    soleColor: '#2d211b',
    accessories: createDefaultAccessories({
      belt: true,
      beltColor: '#5c3c28',
      beltBuckleColor: '#cbd5e1',
      watch: true,
      watchColor: '#1f2937',
    }),
  };

  return {
    format: HUMAN_STUDIO_FORMAT,
    schemaVersion: HUMAN_STUDIO_SCHEMA_VERSION,
    isBuiltInProtagonist: true,
    builtInId: 'pedro',
    createdAt: now,
    updatedAt: now,
    identity: {
      id: 'pedro',
      name: 'Pedro (IntechNology)',
      shortName: 'Pedro',
      narrativeAge: 32,
      visualAge: 'adultez',
      heightMeters: 1.75,
      description: 'Técnico protagonista de IntechNology adaptado al estándar Human Studio v1.0.',
      profession: 'Especialista técnico · IntechNology',
      voiceProfile: 'Voz masculina profesional y amable',
      accentColor: '#f97316',
      group: 'IntechNology',
      castRole: 'Protagonista corporativo',
      relations: [],
      productionNotes: 'Conserva uniforme IntechNology, bigote y estatura oficial de 1.75 m.',
    },
    body: {
      baseMesh: 'hombre_adulto',
      complexion: 'promedio',
      heightMeters: 1.75,
      headScale: 1.02,
      neckLength: 0.98,
      neckWidth: 1.02,
      shoulderWidth: 1.06,
      chestWidth: 1.04,
      backWidth: 1.04,
      torsoLength: 1.0,
      waistWidth: 0.98,
      hipWidth: 1.0,
      armLength: 1.0,
      armThickness: 1.02,
      forearmThickness: 1.0,
      handSize: 1.02,
      legLength: 1.0,
      thighThickness: 1.02,
      calfThickness: 1.0,
      footSize: 1.02,
      basePosture: 0.25,
    },
    face: {
      faceShape: 'cuadrado',
      headHeight: 1.0,
      headWidth: 1.02,
      headDepth: 1.0,
      foreheadHeight: 0.98,
      cheekVolume: 1.0,
      cheekboneHeight: 1.0,
      jawWidth: 1.04,
      jawLength: 1.0,
      jawRoundness: 0.45,
      chinLength: 1.0,
      chinWidth: 0.98,
      chinProjection: 1.02,
      noseLength: 1.0,
      noseWidth: 1.0,
      noseBridge: 1.02,
      noseTip: 1.0,
      noseHeight: 1.0,
      noseTilt: 0.02,
      mouthWidth: 1.0,
      lipThickness: 0.94,
      mouthHeight: 1.0,
      mouthCorners: 0.2,
      neutralOpenness: 0,
      earSize: 1.0,
      earHeight: 1.0,
      earProtrusion: 0.98,
    },
    eyes: {
      eyeSize: 1.06,
      eyeSpacing: 1.0,
      eyeHeight: 1.0,
      eyeTilt: 0,
      irisColor: '#452b1c',
      pupilDiameter: 0.5,
      eyelidOpenness: 1.0,
      upperLashLength: 0.3,
      lowerLashLength: 0.1,
      lashThickness: 0.4,
      browShape: 'gruesa',
      browThickness: 1.12,
      browColor: '#231f20',
    },
    skin: {
      skinColor: '#e2ab82',
      undertone: 'calido',
      freckles: 0,
      moles: 0,
      blush: 0.1,
      darkCircles: 0,
      wrinkles: 0.08,
      dirt: 0,
      sweat: 0,
      stubble: 0.1,
    },
    hair: {
      style: 'pedro_classic',
      color: '#202226',
      highlightColor: '#373b42',
      tieColor: '#f97316',
      length: 0.92,
      topVolume: 1.04,
      sideVolume: 0.95,
      backLength: 0.95,
      strandSeparation: 0.6,
      curvature: 0.4,
      wave: 0.25,
      curl: 0.15,
      orientation: 0.1,
      gloss: 0.24,
      roughness: 0.55,
      secondaryMotion: {
        enabled: false,
        stiffness: 0.9,
        damping: 0.85,
        gravity: 0.5,
        motionInfluence: 0.2,
        windInfluence: 0.2,
      },
    },
    facialHair: {
      style: 'bigote',
      color: '#1f2023',
      length: 1.0,
      density: 0.95,
    },
    hands: {
      leftPose: 'relajada',
      rightPose: 'relajada',
    },
    activeOutfitId: intechOutfit.id,
    outfits: [
      intechOutfit,
      {
        ...intechOutfit,
        id: 'pedro-alternativo',
        name: 'Uniforme alternativo',
        theme: 'profesional',
        topStyle: 'polo',
        topColor: '#1e293b',
        innerShirtColor: '#f97316',
        bottomColor: '#334155',
      },
      {
        ...intechOutfit,
        id: 'pedro-casual',
        name: 'Ropa casual',
        theme: 'casual',
        topStyle: 'camiseta',
        topColor: '#ea580c',
        bottomColor: '#334155',
        footwearStyle: 'tenis',
        footwearColor: '#475569',
      },
    ],
    personality: {
      enabled: true,
      traits: ['confiado', 'tranquilo', 'alegre', 'serio'],
      postureBias: 0.28,
      walkSpeedBias: 0.98,
      gestureFrequency: 0.95,
      emotionalIntensity: 0.85,
      eyeContactBias: 0.88,
      handExpressiveness: 1.0,
      headTiltBias: 0,
      breathingRate: 0.92,
    },
    performance: {
      ...createDefaultPerformance(),
      expressions: { sonrisa: 0.28 },
    },
    customClips: [],
    outlineDefault: false,
  };
}

export function createHumanProfileFromBaseMesh(
  baseMesh: HumanBaseMeshId,
  nameOverride?: string
): HumanCharacterProfile {
  const meta = HUMAN_BASE_MESHES.find((b) => b.id === baseMesh) ?? HUMAN_BASE_MESHES[0];
  const seedBase = meta.genderHint === 'feminine' ? createElenaProfile() : createDanielProfile();
  const now = new Date().toISOString();
  const id = `human-${baseMesh}-${Math.random().toString(36).slice(2, 7)}`;
  const isChild = baseMesh === 'nino' || baseMesh === 'nina';
  const isTeen = baseMesh === 'adolescente_m' || baseMesh === 'adolescente_f';
  const isSenior = baseMesh === 'adulto_mayor_m' || baseMesh === 'adulto_mayor_f';

  const profile: HumanCharacterProfile = structuredClone(seedBase);
  profile.isBuiltInProtagonist = false;
  profile.builtInId = undefined;
  profile.createdAt = now;
  profile.updatedAt = now;
  profile.identity.id = id;
  profile.identity.name = nameOverride ?? meta.label;
  profile.identity.shortName = (nameOverride ?? meta.shortLabel).slice(0, 14);
  profile.identity.narrativeAge = meta.narrativeAge;
  profile.identity.visualAge = meta.visualAge;
  profile.identity.heightMeters = meta.defaultHeight;
  profile.identity.castRole = `Personaje · ${meta.label}`;
  profile.body.baseMesh = baseMesh;
  profile.body.heightMeters = meta.defaultHeight;
  profile.body.complexion = isChild ? 'delgada' : 'promedio';
  // HP2.3: la edad facial ya da la cabeza infantil (ageBodyRatios); agrandarla además la volvía de adulto.
  profile.body.headScale = 1.0;
  void isTeen;
  profile.body.basePosture = isSenior ? -0.18 : 0.14;
  profile.skin.wrinkles = isSenior ? 0.65 : 0;
  profile.skin.freckles = isChild ? 0.28 : meta.genderHint === 'feminine' ? 0.15 : 0;
  applyBaseMeshLook(profile, baseMesh);
  return profile;
}

/**
 * HP2.3 — Aspecto por defecto de cada malla base: arquetipo de rostro, piel, ojos, peinado y ropa PROPIOS. Antes toda
 * malla base clonaba la cara, el peinado y la ropa de Elena o Daniel (el elenco eran gemelos con distinta estatura).
 */
export const BASE_MESH_LOOKS: Readonly<
  Record<
    HumanBaseMeshId,
    {
      archetype: string;
      skin: string;
      iris: string;
      hair: { style: HumanHairStyleId; color: string; highlight: string };
      outfit: Pick<HumanOutfitEntry, 'theme' | 'topStyle' | 'topColor' | 'innerShirtColor' | 'bottomStyle' | 'bottomColor' | 'bottomCuffed' | 'footwearStyle' | 'footwearColor' | 'soleColor'>;
    }
  >
> = {
  nino: { archetype: 'redondo_dulce', skin: '#e2b48f', iris: '#5a3b22', hair: { style: 'corto_clasico', color: '#4a3020', highlight: '#7a5434' }, outfit: { theme: 'casual', topStyle: 'playera', topColor: '#e8892f', innerShirtColor: '#f4f1ea', bottomStyle: 'jeans', bottomColor: '#3c5a8a', bottomCuffed: false, footwearStyle: 'tenis', footwearColor: '#d9443a', soleColor: '#f2f2f2' } },
  nina: { archetype: 'corazon_vivo', skin: '#c99772', iris: '#3d2a1a', hair: { style: 'doble_trenza', color: '#2b1c14', highlight: '#5a3d2b' }, outfit: { theme: 'casual', topStyle: 'playera', topColor: '#f2c94c', innerShirtColor: '#ffffff', bottomStyle: 'falda', bottomColor: '#4f7fbf', bottomCuffed: false, footwearStyle: 'tenis', footwearColor: '#ffffff', soleColor: '#e7e2da' } },
  adolescente_m: { archetype: 'diamante_marcado', skin: '#a8754f', iris: '#2f2117', hair: { style: 'medio_despeinado', color: '#1d1511', highlight: '#3e2c22' }, outfit: { theme: 'casual', topStyle: 'sudadera', topColor: '#3b4252', innerShirtColor: '#e5e7eb', bottomStyle: 'jeans', bottomColor: '#2e3f5e', bottomCuffed: false, footwearStyle: 'tenis', footwearColor: '#f4f4f4', soleColor: '#ffffff' } },
  adolescente_f: { archetype: 'ovalado_suave', skin: '#efc6a6', iris: '#4f6b3a', hair: { style: 'largo_lacio', color: '#8a5a33', highlight: '#b9834f' }, outfit: { theme: 'casual', topStyle: 'camiseta', topColor: '#6c9bd2', innerShirtColor: '#ffffff', bottomStyle: 'jeans', bottomColor: '#30405e', bottomCuffed: true, footwearStyle: 'tenis', footwearColor: '#ffffff', soleColor: '#f0ede8' } },
  hombre_joven: { archetype: 'cuadrado_firme', skin: '#b98260', iris: '#3a2618', hair: { style: 'corto_volumen', color: '#231812', highlight: '#4a3426' }, outfit: { theme: 'casual', topStyle: 'polo', topColor: '#24585e', innerShirtColor: '#ffffff', bottomStyle: 'pantalon_recto', bottomColor: '#bfae8e', bottomCuffed: false, footwearStyle: 'tenis', footwearColor: '#2c2f36', soleColor: '#f2f2f2' } },
  mujer_joven: { archetype: 'fino_elegante', skin: '#d7a47e', iris: '#3b2618', hair: { style: 'medio_ondulado', color: '#3a2417', highlight: '#6d4630' }, outfit: { theme: 'casual', topStyle: 'blusa', topColor: '#c0504d', innerShirtColor: '#ffffff', bottomStyle: 'jeans', bottomColor: '#28354f', bottomCuffed: false, footwearStyle: 'zapatos', footwearColor: '#4a3428', soleColor: '#2b221d' } },
  hombre_adulto: { archetype: 'alargado_sereno', skin: '#8d5a3c', iris: '#24170f', hair: { style: 'corto_formal', color: '#17110e', highlight: '#33261f' }, outfit: { theme: 'profesional', topStyle: 'camisa', topColor: '#dfe7ef', innerShirtColor: '#ffffff', bottomStyle: 'pantalon_recto', bottomColor: '#2f3540', bottomCuffed: false, footwearStyle: 'zapatos', footwearColor: '#2a1d16', soleColor: '#1b1411' } },
  mujer_adulta: { archetype: 'ovalado_suave', skin: '#a26b48', iris: '#2b1b12', hair: { style: 'rizado_corto', color: '#1a120e', highlight: '#3b2a20' }, outfit: { theme: 'profesional', topStyle: 'blusa', topColor: '#2f6f6a', innerShirtColor: '#ffffff', bottomStyle: 'pantalon_recto', bottomColor: '#25282e', bottomCuffed: false, footwearStyle: 'zapatos', footwearColor: '#1f1a17', soleColor: '#151210' } },
  adulto_mayor_m: { archetype: 'chato_amable', skin: '#c89474', iris: '#4a5a66', hair: { style: 'corto_clasico', color: '#b8b4ae', highlight: '#dcd9d3' }, outfit: { theme: 'casual', topStyle: 'chaleco', topColor: '#6b5a45', innerShirtColor: '#e9e4d8', bottomStyle: 'pantalon_recto', bottomColor: '#4a4f57', bottomCuffed: false, footwearStyle: 'zapatos', footwearColor: '#3a2a20', soleColor: '#221a15' } },
  adulto_mayor_f: { archetype: 'redondo_dulce', skin: '#e6c0a2', iris: '#5b4636', hair: { style: 'chongo', color: '#c9c6c1', highlight: '#e8e6e2' }, outfit: { theme: 'casual', topStyle: 'blusa', topColor: '#8e6ba8', innerShirtColor: '#f5f0f7', bottomStyle: 'falda', bottomColor: '#3f3a4a', bottomCuffed: false, footwearStyle: 'zapatos', footwearColor: '#2f2622', soleColor: '#1d1815' } },
};

export function applyBaseMeshLook(profile: HumanCharacterProfile, baseMesh: HumanBaseMeshId): void {
  const look = BASE_MESH_LOOKS[baseMesh];
  if (!look) return;
  applyFaceArchetype(profile, look.archetype);
  profile.skin.skinColor = look.skin;
  profile.eyes.irisColor = look.iris;
  profile.hair.style = look.hair.style;
  profile.hair.color = look.hair.color;
  profile.hair.highlightColor = look.hair.highlight;
  profile.eyes.browColor = look.hair.color;
  const o = profile.outfits[0];
  if (o) {
    Object.assign(o, look.outfit);
    o.id = `outfit-${baseMesh}`;
    o.name = 'Ropa por defecto';
    o.accessories = createDefaultAccessories();
  }
  profile.outfits = o ? [o] : profile.outfits;
  profile.activeOutfitId = o?.id ?? profile.activeOutfitId;
  // Sin barba de Daniel en niños, adolescentes y mujeres.
  if (profile.facialHair && baseMesh !== 'hombre_adulto' && baseMesh !== 'adulto_mayor_m' && baseMesh !== 'hombre_joven') {
    profile.facialHair.style = 'ninguna';
  }
}

export function createHumanProfileFromLegacyCharacterConfig(
  cfg: CharacterConfig
): HumanCharacterProfile {
  if (cfg.sourceTemplateId === 'elena-adult-f' && !cfg.isCustom) return createElenaProfile();
  if (cfg.sourceTemplateId === 'daniel' && !cfg.isCustom) return createDanielProfile();

  const baseMesh: HumanBaseMeshId =
    cfg.body.template === 'mujer_adulta'
      ? 'mujer_joven'
      : cfg.body.template === 'nino'
        ? 'nino'
        : cfg.body.template === 'nina'
          ? 'nina'
          : cfg.body.template === 'adulto_mayor'
            ? 'adulto_mayor_f'
            : 'hombre_joven';

  const profile = createHumanProfileFromBaseMesh(baseMesh, cfg.name);
  profile.identity.id = cfg.id;
  profile.identity.name = cfg.name;
  profile.identity.shortName = cfg.shortName;
  profile.identity.castRole = cfg.role;
  profile.identity.heightMeters = cfg.body.heightMeters;
  profile.body.heightMeters = cfg.body.heightMeters;
  profile.body.complexion =
    cfg.body.build === 'media' ? 'promedio' : cfg.body.build;
  profile.body.shoulderWidth = cfg.body.shoulderWidth;
  profile.body.hipWidth = cfg.body.hipWidth;
  profile.body.headScale = cfg.body.headScale;
  profile.body.armLength = cfg.body.armLength;
  profile.body.legLength = cfg.body.legLength;
  profile.body.chestWidth = cfg.body.torsoWidth;
  profile.skin.skinColor = cfg.body.skinColor;
  profile.face.faceShape = cfg.face.faceShape;
  profile.eyes.eyeSize = cfg.face.eyeSize;
  profile.eyes.eyeSpacing = cfg.face.eyeSpacing;
  profile.eyes.irisColor = cfg.face.eyeColor;
  profile.eyes.browShape = cfg.face.eyebrowShape;
  profile.face.noseLength = cfg.face.noseSize;
  profile.face.jawWidth = cfg.face.jawWidth;
  profile.face.mouthWidth = cfg.face.mouthSize;

  const hairMap: Record<string, HumanHairStyleId> = {
    calvo: 'calvo',
    corto: 'daniel_tousled',
    lateral: 'medio_lateral',
    medio: 'medio_ondulado',
    largo_lacio: 'largo_lacio',
    largo_ondulado: 'elena_long_wavy',
    rizado: 'rizado_corto',
    coleta: 'elena_high_ponytail',
    mono: 'chongo',
  };
  profile.hair.style = hairMap[cfg.hair.style] ?? 'daniel_tousled';
  profile.hair.color = cfg.hair.color;
  profile.facialHair.color = cfg.face.facialHairColor;
  profile.facialHair.style =
    cfg.face.beardStyle === 'completa'
      ? 'barba_completa'
      : cfg.face.beardStyle === 'corta'
        ? 'barba_corta'
        : cfg.face.beardStyle === 'candado'
          ? 'perilla'
          : cfg.face.mustacheStyle !== 'ninguno'
            ? 'bigote'
            : 'ninguna';

  const outfit = profile.outfits[0];
  outfit.topColor = cfg.clothing.torsoColor;
  outfit.innerShirtColor = cfg.clothing.torsoAccentColor;
  outfit.topStyle =
    cfg.clothing.torsoStyle === 'chaqueta'
      ? 'chamarra'
      : cfg.clothing.torsoStyle === 'manga_larga'
        ? 'camisa'
        : cfg.clothing.torsoStyle;
  outfit.bottomColor = cfg.clothing.legsColor;
  outfit.bottomStyle =
    cfg.clothing.legsStyle === 'mezclilla'
      ? 'jeans'
      : cfg.clothing.legsStyle === 'pantalon_corto'
        ? 'shorts'
        : cfg.clothing.legsStyle === 'falda'
          ? 'falda'
          : 'pantalon_recto';
  outfit.footwearStyle = cfg.clothing.footwearStyle;
  outfit.footwearColor = cfg.clothing.footwearColor;
  outfit.accessories.glasses = cfg.accessories.glasses;
  outfit.accessories.glassesColor = cfg.accessories.glassesColor;
  outfit.accessories.cap = cfg.accessories.cap;
  outfit.accessories.capColor = cfg.accessories.capColor;
  outfit.accessories.hat = cfg.accessories.hat;
  outfit.accessories.hatColor = cfg.accessories.hatColor;
  outfit.accessories.scarf = cfg.accessories.scarf;
  outfit.accessories.scarfColor = cfg.accessories.scarfColor;
  outfit.accessories.watch = cfg.accessories.watch;
  outfit.accessories.watchColor = cfg.accessories.watchColor;
  profile.outlineDefault = false;
  return profile;
}

/**
 * Pure parametric proportion solver for Stylized Low Poly Humans.
 * Guarantees grounded feet at y = 0, child-accurate head/limb ratios, and feminine/masculine silhouettes.
 */
export function computeStylizedHumanProportions(profile: HumanCharacterProfile): HumanComputedProportions {
  const cal = solveBodyCompositionCalibration(profile);
  if (!cal) return solveStylizedHumanProportions(profile, null, 1);
  return solveStylizedHumanProportions(profile, cal.comp, cal.girthK);
}

/** Resultado de calibrar la geometría al volumen real (modo peso + % de grasa). */
export interface BodyCompositionCalibration {
  comp: BodyComposition;
  /** Factor de contorno aplicado (anchos/profundidades del tronco y radios de extremidades). */
  girthK: number;
  /** Volumen real / volumen real de la referencia (misma estatura, sexo y edad). */
  targetVolumeRatio: number;
  /** Mismo cociente medido en la geometría generada, antes y después de calibrar. */
  modelVolumeRatioRaw: number;
  modelVolumeRatio: number;
}

const withComposition = (profile: HumanCharacterProfile, weightKg: number, bodyFatPercent: number): HumanCharacterProfile => ({
  ...profile,
  body: { ...profile.body, shape: { ...resolveBodyShapeBase(profile), weightKg, bodyFatPercent } },
});

/**
 * HP2.3: con peso + % de grasa, ajusta los contornos para que el volumen de la geometría respecto a la persona de
 * referencia de la MISMA estatura sea el real (V = peso / densidad de Siri). El modelo de forma decide DÓNDE va la
 * grasa y el músculo; esta calibración garantiza CUÁNTO (acotada 0.8–1.25 para no deformar).
 */
export function solveBodyCompositionCalibration(profile: HumanCharacterProfile): BodyCompositionCalibration | null {
  const comp = computeBodyComposition(profile);
  if (!comp) return null;
  const subj = compositionSubjectFor(profile);
  const refProfile = withComposition(profile, comp.reference.weightKg, comp.reference.bodyFatPercent);
  const refComp = computeBodyComposition(refProfile) as BodyComposition;
  const opts = (c: BodyComposition) => ({
    feminine: subj.feminine,
    childness: subj.childness,
    seniority: subj.seniority,
    tone: c.tone,
    def: compositionDefinition(c, subj),
  });
  const shape = resolveBodyShape(profile);
  const vRef = estimateBodyVolumeL(solveStylizedHumanProportions(refProfile, refComp, 1), resolveBodyShape(refProfile), opts(refComp));
  const ratio = (k: number) => estimateBodyVolumeL(solveStylizedHumanProportions(profile, comp, k), shape, opts(comp)) / vRef;
  const want = comp.volumeL / comp.reference.volumeL;
  const raw = ratio(1);
  // Dos pasos (la cabeza y los lóbulos no escalan exactamente con k²)
  let k = Math.min(1.25, Math.max(0.8, Math.sqrt(want / raw)));
  let got = ratio(k);
  k = Math.min(1.25, Math.max(0.8, k * Math.sqrt(want / got)));
  got = ratio(k);
  return { comp, girthK: k, targetVolumeRatio: want, modelVolumeRatioRaw: raw, modelVolumeRatio: got };
}

function solveStylizedHumanProportions(
  profile: HumanCharacterProfile,
  comp: BodyComposition | null,
  girthK: number
): HumanComputedProportions {
  const b = profile.body;
  const baseMeta = HUMAN_BASE_MESHES.find((m) => m.id === b.baseMesh) ?? HUMAN_BASE_MESHES[0];
  const genderHint = baseMeta.genderHint;
  const totalHeight = Math.min(2.15, Math.max(0.85, b.heightMeters));
  const isChildScale = b.baseMesh === 'nino' || b.baseMesh === 'nina' || totalHeight < 1.34;
  const isOlderPosture = b.baseMesh === 'adulto_mayor_m' || b.baseMesh === 'adulto_mayor_f';

  let wMul = 1.0;
  let dMul = 1.0;
  let limbMul = 1.0;
  let pelvisMul: number | null = null;
  // HP2.3: con composición (peso + % de grasa) el músculo sustituye a la complexión.
  // HBD 4.1: sin peso, una masa muscular explícita (`shape.muscle`) también sustituye a la complexión.
  const muscleMuls = comp
    ? compositionMuscleMuls(comp)
    : Number.isFinite(b.shape?.muscle)
      ? muscleMeasureMuls(shapeMuscle(profile))
      : null;
  if (muscleMuls) {
    wMul = muscleMuls.wMul;
    dMul = muscleMuls.dMul;
    limbMul = muscleMuls.limbMul;
    pelvisMul = muscleMuls.pelvisMul;
  } else switch (b.complexion) {
    case 'delgada':
      wMul = 0.94;
      dMul = 0.93;
      limbMul = 0.92;
      break;
    case 'atletica':
      wMul = 1.07;
      dMul = 1.05;
      limbMul = 1.05;
      break;
    case 'musculosa':
      wMul = 1.18;
      dMul = 1.15;
      limbMul = 1.18;
      break;
    case 'robusta':
      wMul = 1.24;
      dMul = 1.26;
      limbMul = 1.16;
      break;
    default:
      break;
  }

  const activeOutfit =
    profile.outfits.find((o) => o.id === profile.activeOutfitId) ?? profile.outfits[0];
  const footwearFactor =
    activeOutfit?.footwearStyle === 'botas'
      ? 1.12
      : activeOutfit?.footwearStyle === 'sandalias'
        ? 0.72
        : 1.0;

  const scaleRef = totalHeight / 1.74;
  const footHeight = Math.min(0.132, Math.max(0.058, 0.094 * Math.pow(scaleRef, 0.75) * footwearFactor));

  // HP2.2 semirrealista: ~6.8 cabezas de alto en adultos (real 7–7.5; caricatura previa 5.7), ~6.2 en
  // adolescentes y ~5.1 en niños. Cabeza con ancho humano (≈0.75·alto; antes 0.85–0.88 → «globo») y cuello
  // proporcionado a la nueva cabeza (Elena Ø≈10.5 cm, Daniel Ø≈13.5 cm).
  // HP2.3: proporciones por EDAD continua (humanFaceAge): un niño de 8 años mide ~5.7 cabezas, cabeza más redonda y
  // cuello corto. Antes: 0.192 × headScale 1.14 → cabeza de adulto (27 cm) sobre un cuerpo de 1.22 m y cuello largo.
  const facialAge = resolveFacialAge(profile);
  const ageR = ageBodyRatios(facialAge);
  const headH = Math.min(0.34, Math.max(0.16, totalHeight * ageR.headRatio * b.headScale * profile.face.headHeight));
  const headW = headH * ((genderHint === 'feminine' ? 0.74 : 0.76) + (ageR.headWidthRatio - 0.75)) * profile.face.headWidth;
  const headD = headH * ageR.headDepthRatio * profile.face.headDepth;

  const neckH = headH * 0.27 * b.neckLength * ageR.neckLenMul;
  // HP2.3: forma corporal (grasa y distribución, torso↔piernas). Sin `body.shape` se deriva de la complexión; con
  // composición la grasa se mide desde la referencia («promedio») y `girthK` calibra el volumen al peso real.
  // HBD 4.1: bases anatómicas v3 (dimorfismo estructural + edad, humanBodyBases) y grasa REGIONAL por sexo/edad.
  const feminine = genderHint === 'feminine';
  const base = resolveBodyBase(feminine, facialAge.childness, facialAge.seniority);
  const shapeMul = bodyShapeMeasureMuls(resolveBodyShape(profile), comp ? 'promedio' : shapeComplexion(profile), {
    feminine,
    childness: facialAge.childness,
    seniority: facialAge.seniority,
  });
  const gk = Math.min(1.25, Math.max(0.8, girthK || 1));
  const neckR = headW * base.neckR * b.neckWidth * ageR.neckRMul * shapeMul.neckR * Math.sqrt(gk);
  const remaining = Math.max(0.42, totalHeight - headH * 0.92 - neckH * 0.68 - footHeight);
  const baseLegFrac = isChildScale ? Math.min(base.legFrac, 0.5) : base.legFrac;
  const legFrac = Math.min(0.62, Math.max(0.42, baseLegFrac * (0.76 + 0.24 * b.legLength) * shapeMul.legFrac));
  const legLength = remaining * legFrac;
  const torsoH = (remaining - legLength) * (0.86 + 0.14 * b.torsoLength);

  const hipY = footHeight + legLength;
  const thighLength = legLength * 0.515;
  const shinLength = legLength * 0.485;

  // HP2.2 semirrealista: anchos anatómicos (antes torso masculino ≈42 cm y cintura femenina de avispa ≈15 cm).
  const baseTorsoW = totalHeight * base.torsoW;
  const chestW0 = baseTorsoW * wMul * b.chestWidth * base.chestWMul;
  const chestD0 = totalHeight * base.chestD * dMul * b.backWidth;
  const chestW = chestW0 * shapeMul.chestW * gk;
  const chestD = chestD0 * shapeMul.chestD * gk;
  // Con músculo real (composición) la cintura crece menos que el tórax (forma en V); las complexiones clásicas ya
  // incluyen su grasa en wMul y conservan su cintura.
  const waistW = (muscleMuls ? chestW0 / Math.sqrt(wMul) : chestW0) * base.waistW * b.waistWidth * shapeMul.waistW * gk;
  const waistD = chestD0 * base.waistD * shapeMul.waistD * gk;
  const pelvisW = baseTorsoW * base.pelvisW * (pelvisMul ?? wMul) * b.hipWidth * shapeMul.pelvisW * gk;
  const pelvisD = chestD0 * base.pelvisD * shapeMul.pelvisD * gk;

  const shoulderHalfW = Math.max(
    chestW * 0.60,
    totalHeight * base.shoulder * wMul * b.shoulderWidth * shapeMul.shoulder
  );
  const shoulderY = hipY + torsoH * 0.88;
  const headY = hipY + torsoH + neckH * 0.68 + headH * 0.44;
  // HP2.2 r2: alturas REALES del esqueleto del constructor (pelvis → columna pelvisH·0.45 → cuello torsoH·0.94 →
  // cabeza neckH·0.88 + headH·0.44; ojos en la cuenca). `headY` es una estimación histórica (≈4–5 cm baja) que
  // conservan los objetivos de gesto ya calibrados; encuadres de cámara y miradas deben usar estas.
  const headCenterY = hipY + Math.max(0.11, torsoH * 0.28) * 0.45 + torsoH * 0.94 + neckH * 0.88 + headH * 0.44;
  const eyeY = headCenterY + headH * 0.5 * (HEAD_EYE_SOCKET_U.y + faceAgeLayout(ageAdjustedFace(profile.face, facialAge)).eyeLineU) + ((profile.eyes.eyeHeight ?? 1) - 1) * 0.02;

  // r2: las articulaciones de la cadera son ÓSEAS: la grasa de caderas/muslos crece hacia fuera Y hacia dentro (con
  // sobrepeso los muslos se tocan). Antes la columna salía del ancho con grasa y las piernas se separaban al engordar.
  const pelvisBoneW = baseTorsoW * base.pelvisW * (pelvisMul ?? wMul) * b.hipWidth * shapeMul.pelvisBone;
  const legColX = Math.min(0.145, Math.max(0.052, pelvisBoneW * 0.27));
  const thighR = Math.min(0.16, Math.max(0.038, totalHeight * base.thighR * limbMul * b.thighThickness * shapeMul.thighR * gk));
  const calfR = Math.min(0.1, Math.max(0.03, thighR * 0.76 * b.calfThickness * (shapeMul.calfR / Math.max(1e-3, shapeMul.thighR))));

  const totalArmLen = Math.min(0.92, Math.max(0.28, (torsoH * 0.92 + legLength * 0.18) * b.armLength));
  const upperArmLen = totalArmLen * 0.495;
  const forearmLen = totalArmLen * 0.475;
  const upperArmR = Math.min(0.1, Math.max(0.025, totalHeight * base.upperArmR * limbMul * b.armThickness * shapeMul.upperArmR * gk));
  const forearmR = Math.min(0.07, Math.max(0.021, upperArmR * 0.85 * b.forearmThickness * (shapeMul.forearmR / Math.max(1e-3, shapeMul.upperArmR))));
  const handScale = Math.min(1.45, Math.max(0.58, (totalHeight / 1.74) * 1.06 * b.handSize * shapeMul.hand));

  const footLength = Math.min(0.33, Math.max(0.14, totalHeight * 0.150 * b.footSize * shapeMul.foot));
  const footWidth = Math.min(0.15, Math.max(0.065, footLength * 0.44));

  return {
    genderHint,
    totalHeight,
    footHeight,
    legLength,
    thighLength,
    shinLength,
    hipY,
    pelvisW,
    pelvisD,
    waistW,
    waistD,
    chestW,
    chestD,
    torsoH,
    shoulderHalfW,
    shoulderY,
    neckH,
    neckR,
    headY,
    headCenterY,
    eyeY,
    headW,
    headH,
    headD,
    legColX,
    thighR,
    calfR,
    upperArmLen,
    forearmLen,
    upperArmR,
    forearmR,
    handScale,
    footLength,
    footWidth,
    isChildScale,
    isOlderPosture,
  };
}

/** Deterministic PRNG (Mulberry32) for reproducible random characters */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// dic-08: variedad real — tonos de piel de muy claro a muy oscuro y colores de pelo naturales (negro, castaños, rubios,
// pelirrojos; canas en mayores)
const RANDOM_SKIN_PALETTE = [
  '#efc6a8', '#ebbd9b', '#eab894', '#e8ac82', '#e4a373', '#d49a6a', '#ce8d62',
  '#b97a53', '#ad6f4b', '#8f5a3c', '#805036', '#6a3f2a', '#523021', '#3e2418',
];
const RANDOM_HAIR_PALETTE = [
  { base: '#141010', hi: '#2a2220' },
  { base: '#241b17', hi: '#3e3028' },
  { base: '#492d22', hi: '#6d4534' },
  { base: '#5d3b27', hi: '#83573b' },
  { base: '#7f502d', hi: '#a77246' },
  { base: '#a87d44', hi: '#caa062' },
  { base: '#c9a46a', hi: '#e0c48e' },
  { base: '#8c3b27', hi: '#b5563c' },
  { base: '#a5482a', hi: '#cf6d45' },
];
const RANDOM_HAIR_PALETTE_SENIOR = [
  { base: '#a9a59e', hi: '#ccc8c0' },
  { base: '#d6d3cd', hi: '#efede8' },
  { base: '#77736d', hi: '#9d9993' },
];
/** Peinados del generador con peso por sexo [mujer, hombre]: cortos, medios, largos, recogidos, rizados y afro. */
const GENERATOR_HAIR_POOL: readonly [HumanHairStyleId, number, number][] = [
  ['corto_clasico', 0.3, 1], ['corto_despeinado', 0.4, 1], ['corto_volumen', 0.3, 0.9], ['corto_militar', 0.1, 0.6],
  ['corto_formal', 0.15, 0.8], ['rapado', 0.15, 0.6], ['fleco_corto', 0.6, 0.5], ['rizado_corto', 0.5, 1],
  ['medio_lacio', 1, 0.4], ['medio_ondulado', 1, 0.5], ['medio_rizado', 1, 0.6], ['medio_despeinado', 0.6, 0.6],
  ['medio_lateral', 0.7, 0.4], ['medio_juvenil', 0.6, 0.6],
  ['largo_lacio', 1, 0.15], ['largo_ondulado', 1, 0.12], ['largo_rizado', 1, 0.12], ['fleco_largo', 0.8, 0.1],
  ['coleta_baja', 0.8, 0.1], ['trenza', 0.7, 0.05], ['doble_trenza', 0.5, 0], ['chongo', 0.8, 0.05],
  ['recogido', 0.7, 0.05], ['cola_alta', 0.7, 0.05], ['coletas', 0.3, 0],
  ['afro', 0.9, 0.8],
];
const RANDOM_HARMONIOUS_OUTFITS = [
  { top: '#75378c', inner: '#f4f0ec', bottom: '#867355', shoe: '#7c523c', tie: '#8d4fb0' },
  { top: '#5d7d52', inner: '#f1ece4', bottom: '#353d54', shoe: '#5d4236', tie: '#4a6b41' },
  { top: '#2f6a96', inner: '#f8fafc', bottom: '#2f394a', shoe: '#4e382b', tie: '#38bdf8' },
  { top: '#b84b44', inner: '#faf5f0', bottom: '#3a4252', shoe: '#382a24', tie: '#d97706' },
  { top: '#c4793c', inner: '#f6f2eb', bottom: '#3d4a44', shoe: '#5a3d2e', tie: '#b45309' },
  { top: '#2b736f', inner: '#f4f7f6', bottom: '#374151', shoe: '#4a3529', tie: '#14b8a6' },
  { top: '#475569', inner: '#f1f5f9', bottom: '#27303f', shoe: '#2c221d', tie: '#64748b' },
  { top: '#8c5a3c', inner: '#f5efe6', bottom: '#2e3a4c', shoe: '#523828', tie: '#a16207' },
] as const;
const RANDOM_NAMES_M = ['Mateo', 'Lucas', 'Diego', 'Tomás', 'Julián', 'Andrés', 'Bruno', 'Gabriel', 'Leo', 'Emilio'];
const RANDOM_NAMES_F = ['Sofía', 'Camila', 'Valeria', 'Lucía', 'Marina', 'Clara', 'Nora', 'Paula', 'Maya', 'Renata'];

export type HumanGeneratorArchetypeId =
  | 'explorador'
  | 'urbano'
  | 'deportista'
  | 'cientifico'
  | 'artista'
  | 'aventurero';

export interface HumanGeneratorArchetypeMeta {
  id: HumanGeneratorArchetypeId;
  label: string;
  tagline: string;
  accentColor: string;
  defaultExpression: HumanExpressionId;
  preferredTopsF: readonly HumanOutfitEntry['topStyle'][];
  preferredTopsM: readonly HumanOutfitEntry['topStyle'][];
  preferredBottomsF: readonly HumanOutfitEntry['bottomStyle'][];
  preferredBottomsM: readonly HumanOutfitEntry['bottomStyle'][];
  footwear: readonly HumanOutfitEntry['footwearStyle'][];
  paletteIndices: readonly number[];
  accessoriesHint: Partial<HumanAccessoriesConfig>;
}

export const HUMAN_GENERATOR_ARCHETYPES: readonly HumanGeneratorArchetypeMeta[] = [
  {
    id: 'explorador',
    label: 'Explorador/a',
    tagline: 'Estilo Elena: camisa abierta, cargo con dobladillo, reloj y botas.',
    accentColor: '#8b4fb0',
    defaultExpression: 'alegria',
    preferredTopsF: ['camisa_abierta_playera', 'chaleco'],
    preferredTopsM: ['chaleco', 'camisa_abierta_playera'],
    preferredBottomsF: ['pantalon_cargo'],
    preferredBottomsM: ['pantalon_cargo'],
    footwear: ['botas'],
    paletteIndices: [0, 4, 7],
    accessoriesHint: { belt: true, watch: true, backpack: false },
  },
  {
    id: 'urbano',
    label: 'Urbano/a',
    tagline: 'Estilo Daniel: camiseta limpia, pantalón recto/jeans y calzado práctico.',
    accentColor: '#5d7d52',
    defaultExpression: 'sonrisa',
    preferredTopsF: ['camiseta', 'blusa', 'chamarra'],
    preferredTopsM: ['camiseta', 'sudadera', 'chamarra'],
    preferredBottomsF: ['jeans', 'pantalon_recto'],
    preferredBottomsM: ['pantalon_recto', 'jeans'],
    footwear: ['zapatos', 'tenis'],
    paletteIndices: [1, 2, 6],
    accessoriesHint: { watch: true, belt: false },
  },
  {
    id: 'deportista',
    label: 'Deportista',
    tagline: 'Complexión atlética, sudadera/playera ágil y tenis listos para acción.',
    accentColor: '#ea580c',
    defaultExpression: 'determinacion',
    preferredTopsF: ['sudadera', 'playera', 'camiseta'],
    preferredTopsM: ['sudadera', 'camiseta', 'playera'],
    preferredBottomsF: ['deportivo', 'shorts'],
    preferredBottomsM: ['deportivo', 'shorts'],
    footwear: ['tenis'],
    paletteIndices: [3, 4, 5],
    accessoriesHint: { watch: true, cap: false },
  },
  {
    id: 'cientifico',
    label: 'Científico/a',
    tagline: 'Bata o camisa técnica, lentes expresivos y actitud analítica.',
    accentColor: '#0ea5e9',
    defaultExpression: 'curiosidad',
    preferredTopsF: ['abrigo', 'camisa'],
    preferredTopsM: ['abrigo', 'camisa'],
    preferredBottomsF: ['pantalon_recto'],
    preferredBottomsM: ['pantalon_recto'],
    footwear: ['zapatos'],
    paletteIndices: [2, 5, 6],
    accessoriesHint: { glasses: true, watch: true, belt: true },
  },
  {
    id: 'artista',
    label: 'Creativo/a',
    tagline: 'Vestuario expresivo, peinados con volumen y accesorios distintivos.',
    accentColor: '#d946ef',
    defaultExpression: 'alegria',
    preferredTopsF: ['camisa_abierta_playera', 'vestido', 'blusa'],
    preferredTopsM: ['chamarra', 'camisa_abierta_playera', 'sudadera'],
    preferredBottomsF: ['falda', 'jeans', 'pantalon_cargo'],
    preferredBottomsM: ['jeans', 'pantalon_cargo'],
    footwear: ['botas', 'tenis'],
    paletteIndices: [0, 3, 5],
    accessoriesHint: { scarf: false, earrings: true, necklace: true, watch: true },
  },
  {
    id: 'aventurero',
    label: 'Aventurero/a',
    tagline: 'Listo para parkour y exteriores con mochila, botas y mirada decidida.',
    accentColor: '#16a34a',
    defaultExpression: 'determinacion',
    preferredTopsF: ['camisa_abierta_playera', 'chamarra'],
    preferredTopsM: ['chamarra', 'camiseta'],
    preferredBottomsF: ['pantalon_cargo'],
    preferredBottomsM: ['pantalon_cargo'],
    footwear: ['botas'],
    paletteIndices: [1, 4, 7],
    accessoriesHint: { backpack: true, belt: true, watch: true },
  },
];

export interface RandomizeLocks {
  keepFace?: boolean;
  keepBody?: boolean;
  keepHair?: boolean;
  keepSkin?: boolean;
  keepOutfit?: boolean;
}

export function generateRandomHumanProfile(
  seed: number,
  options?: {
    baseMesh?: HumanBaseMeshId;
    sourceProfile?: HumanCharacterProfile;
    locks?: RandomizeLocks;
    archetype?: HumanGeneratorArchetypeId;
    /** Rostros de los que el nuevo debe diferenciarse (el personaje actual, el elenco). */
    avoid?: readonly HumanCharacterProfile[];
  }
): HumanCharacterProfile {
  const rng = mulberry32(seed);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)]!;

  const archetypeMeta = options?.archetype
    ? HUMAN_GENERATOR_ARCHETYPES.find((a) => a.id === options.archetype)
    : undefined;

  const chosenBase =
    options?.baseMesh ??
    options?.sourceProfile?.body.baseMesh ??
    pick(HUMAN_BASE_MESHES).id;
  const meta = HUMAN_BASE_MESHES.find((m) => m.id === chosenBase) ?? HUMAN_BASE_MESHES[0];

  const base = options?.sourceProfile
    ? structuredClone(options.sourceProfile)
    : createHumanProfileFromBaseMesh(chosenBase);

  const locks = options?.locks ?? {};
  const isFem = meta.genderHint === 'feminine';

  base.isBuiltInProtagonist = false;
  base.builtInId = undefined;
  base.identity.id = `human-seed-${seed}`;
  if (!options?.sourceProfile) {
    const nm = pick(isFem ? RANDOM_NAMES_F : RANDOM_NAMES_M);
    base.identity.name = archetypeMeta ? `${nm} · ${archetypeMeta.label}` : `${nm} #${seed % 100}`;
    base.identity.shortName = nm;
    if (archetypeMeta) {
      base.identity.profession = archetypeMeta.label;
      base.identity.description = `Personaje estilizado generado con arquetipo ${archetypeMeta.label}.`;
      base.identity.accentColor = archetypeMeta.accentColor;
    }
  }

  if (!locks.keepBody) {
    base.body.baseMesh = chosenBase;
    base.body.complexion =
      archetypeMeta?.id === 'deportista' || archetypeMeta?.id === 'aventurero'
        ? 'atletica'
        : pick(['delgada', 'promedio', 'atletica', 'robusta']);
    base.body.heightMeters = Number((meta.defaultHeight + (rng() - 0.5) * 0.14).toFixed(2));
    base.identity.heightMeters = base.body.heightMeters;
    base.body.shoulderWidth = Number((0.94 + rng() * 0.16).toFixed(2));
    base.body.hipWidth = Number((0.94 + rng() * 0.16).toFixed(2));
    base.body.waistWidth = Number((0.84 + rng() * 0.18).toFixed(2));
  }

  // Tono de piel (índice en la paleta, claro → oscuro): orienta el color de pelo y de ojos como en la población real
  let skinIdx = Math.max(0, RANDOM_SKIN_PALETTE.indexOf(base.skin.skinColor));
  if (!locks.keepSkin) {
    skinIdx = Math.floor(rng() * RANDOM_SKIN_PALETTE.length);
    base.skin.skinColor = RANDOM_SKIN_PALETTE[skinIdx]!;
    base.skin.freckles = rng() > 0.55 ? Number((0.28 + rng() * 0.36).toFixed(2)) : 0;
    base.skin.blush = Number((0.18 + rng() * 0.2).toFixed(2));
  }

  if (!locks.keepFace) {
    // dic-08: un tipo por rasgo + variación amplia (humanFaceVariety); distinto de los rostros que se piden evitar
    randomizeDistinctFace(base, rng, { feminine: isFem, avoid: options?.avoid });
    // Ojos claros (verdes, azules, grises) casi solo con pieles claras
    if (skinIdx / (RANDOM_SKIN_PALETTE.length - 1) > 0.4 && /#(5f6b3a|2f5d50|355c8c|4f6f8f|6b7280)/.test(base.eyes.irisColor) && rng() < 0.9) {
      base.eyes.irisColor = pick(['#3b2416', '#4c2c1a', '#3d281c', '#5a3a22']);
    }
    base.eyes.upperLashLength = isFem ? Number((0.72 + rng() * 0.18).toFixed(2)) : 0.34;
    base.eyes.lashThickness = isFem ? 0.74 : 0.44;
  }

  const paletteIdx = archetypeMeta
    ? pick(archetypeMeta.paletteIndices)
    : Math.floor(rng() * RANDOM_HARMONIOUS_OUTFITS.length);
  const outfitPalette = RANDOM_HARMONIOUS_OUTFITS[paletteIdx % RANDOM_HARMONIOUS_OUTFITS.length]!;

  if (!locks.keepHair) {
    // dic-08: toda la biblioteca (corto, medio, largo, recogido, rizado, afro), con peso por sexo y edad
    const senior = meta.visualAge === 'vejez';
    const pool = GENERATOR_HAIR_POOL.map(([id, wf, wm]) => {
      let w = isFem ? wf : wm;
      if (senior && /coletas|doble_trenza|cola_alta/.test(id)) w *= 0.2;
      return [id, w] as const;
    });
    if (!isFem && senior) pool.push(['calvo', 1.2]);
    const totalW = pool.reduce((a, [, w]) => a + w, 0);
    let r = rng() * totalW;
    base.hair.style = pool.find(([, w]) => (r -= w) <= 0)?.[0] ?? pool[0]![0];
    // Pieles oscuras: casi siempre pelo negro o castaño oscuro; pieles claras: toda la gama (rubios, pelirrojos)
    const dark = skinIdx / (RANDOM_SKIN_PALETTE.length - 1);
    const hairPool = dark > 0.55 && rng() < 0.92 ? RANDOM_HAIR_PALETTE.slice(0, 3) : dark > 0.3 && rng() < 0.7 ? RANDOM_HAIR_PALETTE.slice(0, 5) : RANDOM_HAIR_PALETTE;
    const hairSwatch = senior && rng() < 0.7 ? pick(RANDOM_HAIR_PALETTE_SENIOR) : pick(hairPool);
    base.hair.color = hairSwatch.base;
    base.hair.highlightColor = hairSwatch.hi;
    base.hair.tieColor = outfitPalette.tie;
    base.hair.topVolume = Number((1.08 + rng() * 0.16).toFixed(2));
    base.hair.sideVolume = Number((1.02 + rng() * 0.14).toFixed(2));
    base.eyes.browColor = hairSwatch.base;
    base.facialHair.color = hairSwatch.base;
    base.facialHair.style = !isFem && meta.visualAge !== 'infancia' && meta.visualAge !== 'adolescencia' && rng() > 0.6
      ? pick(['barba_incipiente', 'barba_corta', 'barba_completa', 'bigote', 'perilla', 'patillas', 'combinada'])
      : 'ninguna';
  }

  if (!locks.keepOutfit && base.outfits[0]) {
    const out = base.outfits[0];
    out.topStyle = archetypeMeta
      ? pick(isFem ? archetypeMeta.preferredTopsF : archetypeMeta.preferredTopsM)
      : pick(isFem ? ['camisa_abierta_playera', 'blusa', 'camiseta', 'sudadera', 'chamarra'] : ['camiseta', 'camisa', 'sudadera', 'chamarra', 'polo']);
    out.topColor = archetypeMeta?.id === 'cientifico' ? '#f1f5f9' : outfitPalette.top;
    out.innerShirtColor = archetypeMeta?.id === 'cientifico' ? outfitPalette.top : outfitPalette.inner;
    out.bottomStyle = archetypeMeta
      ? pick(isFem ? archetypeMeta.preferredBottomsF : archetypeMeta.preferredBottomsM)
      : pick(isFem ? ['pantalon_cargo', 'jeans', 'pantalon_recto', 'falda'] : ['pantalon_recto', 'jeans', 'pantalon_cargo', 'shorts']);
    out.bottomColor = outfitPalette.bottom;
    out.bottomCuffed = out.bottomStyle === 'pantalon_cargo' || rng() > 0.65;
    out.footwearStyle = archetypeMeta
      ? pick(archetypeMeta.footwear)
      : pick(['zapatos', 'botas', 'tenis']);
    out.footwearColor = outfitPalette.shoe;
    out.accessories = createDefaultAccessories({
      belt: archetypeMeta?.accessoriesHint.belt ?? rng() > 0.45,
      beltColor: '#4c3629',
      beltBuckleColor: '#aeb8c6',
      watch: archetypeMeta?.accessoriesHint.watch ?? rng() > 0.45,
      watchColor: '#3d4350',
      glasses: archetypeMeta?.accessoriesHint.glasses ?? rng() > 0.82,
      backpack: archetypeMeta?.accessoriesHint.backpack ?? false,
      earrings: isFem && (archetypeMeta?.accessoriesHint.earrings ?? rng() > 0.72),
      necklace: isFem && (archetypeMeta?.accessoriesHint.necklace ?? rng() > 0.78),
    });
  }

  // Give newly generated humans an appealing default expression so they immediately feel alive!
  base.performance.expressions = {
    [archetypeMeta?.defaultExpression ?? 'sonrisa']: archetypeMeta ? 0.72 : 0.42,
  };

  return base;
}

/**
 * Artistic family-resemblance blender (visual styling tool only, not a genetic simulation).
 */
export function createFamilyResemblanceProfile(
  parentA: HumanCharacterProfile,
  parentB: HumanCharacterProfile,
  options: { name: string; baseMesh: HumanBaseMeshId; blendWeight?: number }
): HumanCharacterProfile {
  const w = Math.min(0.85, Math.max(0.15, options.blendWeight ?? 0.5));
  const lerp = (a: number, b: number) => Number((a * (1 - w) + b * w).toFixed(2));
  const profile = createHumanProfileFromBaseMesh(options.baseMesh, options.name);

  profile.face.jawWidth = lerp(parentA.face.jawWidth, parentB.face.jawWidth);
  profile.face.noseLength = lerp(parentA.face.noseLength, parentB.face.noseLength);
  profile.face.noseWidth = lerp(parentA.face.noseWidth, parentB.face.noseWidth);
  profile.face.cheekVolume = lerp(parentA.face.cheekVolume, parentB.face.cheekVolume);
  profile.face.mouthWidth = lerp(parentA.face.mouthWidth, parentB.face.mouthWidth);
  profile.eyes.eyeSize = lerp(parentA.eyes.eyeSize, parentB.eyes.eyeSize);
  profile.eyes.eyeSpacing = lerp(parentA.eyes.eyeSpacing, parentB.eyes.eyeSpacing);
  profile.eyes.irisColor = w < 0.5 ? parentA.eyes.irisColor : parentB.eyes.irisColor;
  profile.hair.color = w < 0.55 ? parentA.hair.color : parentB.hair.color;
  profile.eyes.browColor = profile.hair.color;
  profile.skin.skinColor = w < 0.5 ? parentA.skin.skinColor : parentB.skin.skinColor;
  profile.skin.freckles = lerp(parentA.skin.freckles, parentB.skin.freckles);
  profile.identity.description = `Variante de semejanza visual inspirada en ${parentA.identity.shortName} y ${parentB.identity.shortName}.`;
  return profile;
}

/**
 * Non-destructive age variation generator: produces a new copy adapted to the target life stage.
 */
export function createAgeVariationProfile(
  source: HumanCharacterProfile,
  targetStage: HumanAgeStageId
): HumanCharacterProfile {
  const copy = structuredClone(source);
  const isFem =
    HUMAN_BASE_MESHES.find((m) => m.id === source.body.baseMesh)?.genderHint === 'feminine';
  const stageMap: Record<
    HumanAgeStageId,
    {
      baseM: HumanBaseMeshId;
      baseF: HumanBaseMeshId;
      age: number;
      heightScale: number;
      headScale: number;
      wrinkles: number;
      posture: number;
      suffix: string;
    }
  > = {
    infancia: { baseM: 'nino', baseF: 'nina', age: 8, heightScale: 0.7, headScale: 1.16, wrinkles: 0, posture: 0.1, suffix: 'Infancia' },
    adolescencia: { baseM: 'adolescente_m', baseF: 'adolescente_f', age: 15, heightScale: 0.92, headScale: 1.07, wrinkles: 0, posture: 0.08, suffix: 'Adolescencia' },
    juventud: { baseM: 'hombre_joven', baseF: 'mujer_joven', age: 23, heightScale: 1.0, headScale: 1.04, wrinkles: 0, posture: 0.18, suffix: 'Juventud' },
    adultez: { baseM: 'hombre_adulto', baseF: 'mujer_adulta', age: 38, heightScale: 1.01, headScale: 1.0, wrinkles: 0.18, posture: 0.15, suffix: 'Adultez' },
    vejez: { baseM: 'adulto_mayor_m', baseF: 'adulto_mayor_f', age: 70, heightScale: 0.95, headScale: 1.0, wrinkles: 0.72, posture: -0.22, suffix: 'Vejez' },
  };

  const st = stageMap[targetStage];
  copy.isBuiltInProtagonist = false;
  copy.builtInId = undefined;
  copy.identity.id = `${source.identity.id}-${targetStage}-${Math.random().toString(36).slice(2, 6)}`;
  copy.identity.name = `${source.identity.shortName} (${st.suffix})`;
  copy.identity.visualAge = targetStage;
  copy.identity.narrativeAge = st.age;
  copy.body.baseMesh = isFem ? st.baseF : st.baseM;
  copy.body.heightMeters = Number(
    Math.min(2.05, Math.max(0.95, source.body.heightMeters * st.heightScale)).toFixed(2)
  );
  copy.identity.heightMeters = copy.body.heightMeters;
  copy.body.headScale = st.headScale;
  copy.body.basePosture = st.posture;
  copy.skin.wrinkles = st.wrinkles;
  if (targetStage === 'vejez') {
    copy.hair.color = '#bab6b0';
    copy.hair.highlightColor = '#d8d4ce';
    copy.eyes.browColor = '#8d8983';
  }
  if (targetStage === 'infancia') {
    copy.facialHair.style = 'ninguna';
    copy.skin.stubble = 0;
  }
  return copy;
}

const PRESET_STAMP = '2026-12-03T00:00:00.000Z';

/**
 * 8 Universal Reusable Outfit Presets transferable to ANY human (Elena, Daniel, Pedro, custom)
 * while 100% preserving facial identity, skin, hair, and body proportions.
 */
export const UNIVERSAL_OUTFIT_PRESETS: readonly HumanReusableOutfitPreset[] = [
  {
    format: HUMAN_OUTFIT_FORMAT,
    schemaVersion: HUMAN_OUTFIT_SCHEMA_VERSION,
    id: 'outfit-preset-exploradora',
    name: 'Aventura / Exploración',
    category: 'exploracion',
    description: 'Camisa abierta remangada sobre playera blanca, pantalón cargo con dobladillo, cinturón, reloj y botas.',
    builtIn: true,
    createdAt: PRESET_STAMP,
    updatedAt: PRESET_STAMP,
    outfit: {
      id: 'preset-exploradora',
      name: 'Aventura / Exploración',
      theme: 'exploracion',
      topStyle: 'camisa_abierta_playera',
      topColor: '#662f7a',
      innerShirtColor: '#f2ede9',
      topRoughness: 0.8,
      topFit: 0.98,
      bottomStyle: 'pantalon_cargo',
      bottomColor: '#867557',
      bottomCuffed: true,
      bottomRoughness: 0.84,
      footwearStyle: 'botas',
      footwearColor: '#7a523c',
      soleColor: '#2d231e',
      accessories: createDefaultAccessories({
        belt: true,
        beltColor: '#4c382c',
        beltBuckleColor: '#9aa4b2',
        watch: true,
        watchColor: '#3f4552',
      }),
    },
  },
  {
    format: HUMAN_OUTFIT_FORMAT,
    schemaVersion: HUMAN_OUTFIT_SCHEMA_VERSION,
    id: 'outfit-preset-casual-urbano',
    name: 'Casual Urbano',
    category: 'casual',
    description: 'Camiseta verde oliva con manga doblada, pantalón recto azul marino y zapatos marrones.',
    builtIn: true,
    createdAt: PRESET_STAMP,
    updatedAt: PRESET_STAMP,
    outfit: {
      id: 'preset-casual-urbano',
      name: 'Casual Urbano',
      theme: 'casual',
      topStyle: 'camiseta',
      topColor: '#5e7e53',
      innerShirtColor: '#e7e2da',
      topRoughness: 0.82,
      topFit: 1.0,
      bottomStyle: 'pantalon_recto',
      bottomColor: '#363d54',
      bottomCuffed: false,
      bottomRoughness: 0.84,
      footwearStyle: 'zapatos',
      footwearColor: '#5d4236',
      soleColor: '#34241e',
      accessories: createDefaultAccessories(),
    },
  },
  {
    format: HUMAN_OUTFIT_FORMAT,
    schemaVersion: HUMAN_OUTFIT_SCHEMA_VERSION,
    id: 'outfit-preset-intechnology',
    name: 'Uniforme IntechNology',
    category: 'profesional',
    description: 'Polo técnico IntechNology con cinturón, portaherramientas lateral y botas de trabajo.',
    builtIn: true,
    createdAt: PRESET_STAMP,
    updatedAt: PRESET_STAMP,
    outfit: {
      id: 'preset-intechnology',
      name: 'Uniforme IntechNology',
      theme: 'profesional',
      topStyle: 'uniforme_intechnology',
      topColor: '#2b3648',
      innerShirtColor: '#e2e8f0',
      topRoughness: 0.78,
      topFit: 1.0,
      bottomStyle: 'trabajo',
      bottomColor: '#374151',
      bottomCuffed: false,
      bottomRoughness: 0.86,
      footwearStyle: 'botas',
      footwearColor: '#4b3629',
      soleColor: '#1f1916',
      accessories: createDefaultAccessories({
        belt: true,
        beltColor: '#4c382c',
        beltBuckleColor: '#9aa4b2',
        watch: true,
        watchColor: '#1f2937',
      }),
    },
  },
  {
    format: HUMAN_OUTFIT_FORMAT,
    schemaVersion: HUMAN_OUTFIT_SCHEMA_VERSION,
    id: 'outfit-preset-formal',
    name: 'Ejecutivo Formal',
    category: 'formal',
    description: 'Chamarra/saco oscuro sobre camisa blanca, pantalón de vestir, cinturón, reloj y calzado oscuro.',
    builtIn: true,
    createdAt: PRESET_STAMP,
    updatedAt: PRESET_STAMP,
    outfit: {
      id: 'preset-formal',
      name: 'Ejecutivo Formal',
      theme: 'formal',
      topStyle: 'chamarra',
      topColor: '#1e293b',
      innerShirtColor: '#f8fafc',
      topRoughness: 0.72,
      topFit: 1.0,
      bottomStyle: 'pantalon_recto',
      bottomColor: '#1f2937',
      bottomCuffed: false,
      bottomRoughness: 0.76,
      footwearStyle: 'zapatos',
      footwearColor: '#231b18',
      soleColor: '#141110',
      accessories: createDefaultAccessories({
        belt: true,
        beltColor: '#1f1815',
        beltBuckleColor: '#cbd5e1',
        watch: true,
        watchColor: '#475569',
      }),
    },
  },
  {
    format: HUMAN_OUTFIT_FORMAT,
    schemaVersion: HUMAN_OUTFIT_SCHEMA_VERSION,
    id: 'outfit-preset-vestido',
    name: 'Vestido Casual',
    category: 'vestido',
    description: 'Vestido estilizado de corte A adaptable a cualquier complexión con collar y sandalias/calzado ligero.',
    builtIn: true,
    createdAt: PRESET_STAMP,
    updatedAt: PRESET_STAMP,
    outfit: {
      id: 'preset-vestido',
      name: 'Vestido Casual',
      theme: 'vestido',
      topStyle: 'vestido',
      topColor: '#0f766e',
      innerShirtColor: '#f8fafc',
      topRoughness: 0.76,
      topFit: 0.98,
      bottomStyle: 'vestido',
      bottomColor: '#0f766e',
      bottomCuffed: false,
      bottomRoughness: 0.76,
      footwearStyle: 'sandalias',
      footwearColor: '#7c523c',
      soleColor: '#3b261c',
      accessories: createDefaultAccessories({
        necklace: true,
        necklaceColor: '#eab308',
        earrings: true,
        earringsColor: '#eab308',
      }),
    },
  },
  {
    format: HUMAN_OUTFIT_FORMAT,
    schemaVersion: HUMAN_OUTFIT_SCHEMA_VERSION,
    id: 'outfit-preset-deportivo',
    name: 'Deportivo Activo',
    category: 'deportivo',
    description: 'Sudadera deportiva, pantalón jogger y tenis modernos para escenas dinámicas.',
    builtIn: true,
    createdAt: PRESET_STAMP,
    updatedAt: PRESET_STAMP,
    outfit: {
      id: 'preset-deportivo',
      name: 'Deportivo Activo',
      theme: 'deportivo',
      topStyle: 'sudadera',
      topColor: '#b45309',
      innerShirtColor: '#f8fafc',
      topRoughness: 0.86,
      topFit: 1.04,
      bottomStyle: 'deportivo',
      bottomColor: '#27303f',
      bottomCuffed: true,
      bottomRoughness: 0.85,
      footwearStyle: 'tenis',
      footwearColor: '#e2e8f0',
      soleColor: '#1e293b',
      accessories: createDefaultAccessories({ watch: true, watchColor: '#ea580c' }),
    },
  },
  {
    format: HUMAN_OUTFIT_FORMAT,
    schemaVersion: HUMAN_OUTFIT_SCHEMA_VERSION,
    id: 'outfit-preset-correr',
    name: 'Atlético · Correr',
    category: 'deportivo',
    description: 'HP2.3: camiseta de tirantes, short de correr y tenis (brazos y piernas anatómicos a la vista).',
    builtIn: true,
    createdAt: PRESET_STAMP,
    updatedAt: PRESET_STAMP,
    outfit: {
      id: 'preset-correr',
      name: 'Atlético · Correr',
      theme: 'deportivo',
      topStyle: 'tirantes',
      topColor: '#8b5cf6',
      innerShirtColor: '#f8fafc',
      topRoughness: 0.7,
      topFit: 0.98,
      bottomStyle: 'shorts_deportivo',
      bottomColor: '#1f2937',
      bottomCuffed: false,
      bottomRoughness: 0.62,
      footwearStyle: 'tenis',
      footwearColor: '#f1f5f9',
      soleColor: '#7c3aed',
      accessories: createDefaultAccessories({ watch: true, watchColor: '#111827' }),
    },
  },
  {
    format: HUMAN_OUTFIT_FORMAT,
    schemaVersion: HUMAN_OUTFIT_SCHEMA_VERSION,
    id: 'outfit-preset-gimnasio',
    name: 'Atlético · Gimnasio',
    category: 'deportivo',
    description: 'HP2.3: top deportivo (abdomen al aire), leggings ceñidos y tenis.',
    builtIn: true,
    createdAt: PRESET_STAMP,
    updatedAt: PRESET_STAMP,
    outfit: {
      id: 'preset-gimnasio',
      name: 'Atlético · Gimnasio',
      theme: 'deportivo',
      topStyle: 'top_deportivo',
      topColor: '#0f766e',
      innerShirtColor: '#f8fafc',
      topRoughness: 0.6,
      topFit: 0.96,
      bottomStyle: 'leggings',
      bottomColor: '#111827',
      bottomCuffed: false,
      bottomRoughness: 0.5,
      footwearStyle: 'tenis',
      footwearColor: '#e2e8f0',
      soleColor: '#0f766e',
      accessories: createDefaultAccessories({}),
    },
  },
  {
    format: HUMAN_OUTFIT_FORMAT,
    schemaVersion: HUMAN_OUTFIT_SCHEMA_VERSION,
    id: 'outfit-preset-cientifico',
    name: 'Científico / Laboratorio',
    category: 'cientifico',
    description: 'Bata larga abierta sobre camiseta interior, pantalón sobrio y lentes.',
    builtIn: true,
    createdAt: PRESET_STAMP,
    updatedAt: PRESET_STAMP,
    outfit: {
      id: 'preset-cientifico',
      name: 'Científico / Laboratorio',
      theme: 'cientifico',
      topStyle: 'abrigo',
      topColor: '#f1f5f9',
      innerShirtColor: '#2563eb',
      topRoughness: 0.74,
      topFit: 1.02,
      bottomStyle: 'pantalon_recto',
      bottomColor: '#334155',
      bottomCuffed: false,
      bottomRoughness: 0.82,
      footwearStyle: 'zapatos',
      footwearColor: '#374151',
      soleColor: '#1f2937',
      accessories: createDefaultAccessories({ glasses: true, glassesColor: '#1e293b', watch: true }),
    },
  },
  {
    format: HUMAN_OUTFIT_FORMAT,
    schemaVersion: HUMAN_OUTFIT_SCHEMA_VERSION,
    id: 'outfit-preset-base-anatomica',
    name: 'Base Anatómica (Interior)',
    category: 'ropa_interior',
    description: 'Prenda base limpia para revisar proporciones anatómicas sin interferencia de capas.',
    builtIn: true,
    createdAt: PRESET_STAMP,
    updatedAt: PRESET_STAMP,
    outfit: {
      id: 'preset-base-anatomica',
      name: 'Base Anatómica (Interior)',
      theme: 'ropa_interior',
      topStyle: 'ropa_interior',
      topColor: '#64748b',
      innerShirtColor: '#64748b',
      topRoughness: 0.82,
      topFit: 0.96,
      bottomStyle: 'ropa_interior',
      bottomColor: '#475569',
      bottomCuffed: false,
      bottomRoughness: 0.82,
      footwearStyle: 'sandalias',
      footwearColor: '#64748b',
      soleColor: '#334155',
      accessories: createDefaultAccessories(),
    },
  },
];

export function createReusableOutfitPresetFromEntry(
  outfit: HumanOutfitEntry,
  name: string,
  description = 'Conjunto reutilizable guardado en Human Studio.'
): HumanReusableOutfitPreset {
  const now = new Date().toISOString();
  const cleanName = name.trim() || outfit.name || 'Conjunto personalizado';
  return {
    format: HUMAN_OUTFIT_FORMAT,
    schemaVersion: HUMAN_OUTFIT_SCHEMA_VERSION,
    id: `outfit-user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    name: cleanName,
    category: outfit.theme,
    description,
    builtIn: false,
    outfit: {
      ...structuredClone(outfit),
      name: cleanName,
    },
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Applies a standalone reusable outfit preset to ANY human character while strictly preserving
 * facial identity, body anatomy, skin, eyes, hair, facial hair, and personality!
 */
export function applyOutfitPresetPreservingIdentity(
  profile: HumanCharacterProfile,
  preset: HumanReusableOutfitPreset
): HumanCharacterProfile {
  const next = structuredClone(profile);
  const clonedOutfit: HumanOutfitEntry = {
    ...structuredClone(preset.outfit),
    id: `applied-${preset.id}-${Date.now().toString(36).slice(-4)}`,
    name: preset.name,
  };
  const existingIdx = next.outfits.findIndex((o) => o.name === preset.name);
  if (existingIdx >= 0) {
    clonedOutfit.id = next.outfits[existingIdx]!.id;
    next.outfits[existingIdx] = clonedOutfit;
  } else {
    next.outfits.push(clonedOutfit);
  }
  next.activeOutfitId = clonedOutfit.id;
  next.updatedAt = new Date().toISOString();
  return next;
}

export interface EvolutionShowcaseActorSpec {
  id: string;
  label: string;
  subtitle: string;
  profile: HumanCharacterProfile;
  position: [number, number, number];
  rotationY: number;
  objectId: HumanInteractableObjectId | null;
}

export const HUMAN_EVOLUTION_SHOWCASE_SCENES: readonly {
  id: 'oficial' | 'vestuarios' | 'peinados_expresiones' | 'animaciones_objetos';
  label: string;
  summary: string;
}[] = [
  {
    id: 'oficial',
    label: '1. Identidad Oficial',
    summary: 'Elena, Daniel y Pedro con su diseño estilizado low-poly oficial, expresiones vivas y proporciones coherentes.',
  },
  {
    id: 'vestuarios',
    label: '2. Cambio de Vestuario',
    summary: 'Misma identidad facial intacta con conjuntos intercambiables: Formal, Exploración y Científico.',
  },
  {
    id: 'peinados_expresiones',
    label: '3. Peinados y Expresiones',
    summary: 'Cabello modular universal y expresiones asimétricas (Sorpresa, Determinación asimétrica y Alegría).',
  },
  {
    id: 'animaciones_objetos',
    label: '4. Animaciones y Sockets IK',
    summary: 'Uso de teléfono con IK de brazo, caminata con mochila en Socket_Back y saludo con herramienta en mano.',
  },
];

/**
 * Generates the 3-actor Human Evolution Showcase (Elena, Daniel, Pedro) demonstrating
 * modular outfits, hairstyles, expressions, animations, and reusable prop sockets.
 */
export function buildEvolutionShowcaseActors(
  sceneId: 'oficial' | 'vestuarios' | 'peinados_expresiones' | 'animaciones_objetos'
): EvolutionShowcaseActorSpec[] {
  const findPreset = (id: string) =>
    UNIVERSAL_OUTFIT_PRESETS.find((p) => p.id === id) ?? UNIVERSAL_OUTFIT_PRESETS[0]!;

  let elena = createElenaProfile();
  let daniel = createDanielProfile();
  let pedro = createPedroProfile();

  let elenaObj: HumanInteractableObjectId | null = null;
  let danielObj: HumanInteractableObjectId | null = null;
  let pedroObj: HumanInteractableObjectId | null = null;

  if (sceneId === 'oficial') {
    elena.performance.expressions = { alegria: 0.92 };
    elena.performance.posePreset = 'manos_cintura';
    daniel.performance.expressions = { curiosidad: 0.72, sonrisa: 0.45 };
    daniel.performance.posePreset = 'explorador';
    pedro.performance.expressions = { sonrisa: 0.75 };
    pedro.performance.posePreset = 'profesional';
  } else if (sceneId === 'vestuarios') {
    elena = applyOutfitPresetPreservingIdentity(elena, findPreset('outfit-preset-vestido'));
    elena.performance.expressions = { sonrisa: 0.85 };
    elena.performance.posePreset = 'profesional';

    daniel = applyOutfitPresetPreservingIdentity(daniel, findPreset('outfit-preset-formal'));
    daniel.performance.expressions = { determinacion: 0.8 };
    daniel.performance.posePreset = 'brazos_cruzados';

    pedro = applyOutfitPresetPreservingIdentity(pedro, findPreset('outfit-preset-cientifico'));
    pedro.performance.expressions = { concentracion: 0.75 };
    pedro.performance.posePreset = 'pensativo';
  } else if (sceneId === 'peinados_expresiones') {
    elena.hair.style = 'elena_long_wavy';
    elena.hair.color = '#6b3a24';
    elena.performance.expressions = { sorpresa: 0.92 };
    elena.performance.posePreset = 'sorprendido';

    daniel.hair.style = 'corto_formal';
    daniel.performance.expressions = { determinacion: 0.88 };
    daniel.performance.facialOverrides = {
      browAsymmetry: 0.65,
      mouthAsymmetry: 0.55,
      eyelidUpper: -0.05,
      eyelidLower: 0.18,
      cheekPuff: 0,
      jawOpenManual: 0,
    };
    daniel.performance.posePreset = 'brazos_cruzados';

    pedro.hair.style = 'corto_volumen';
    pedro.performance.expressions = { risa: 0.9 };
    pedro.performance.posePreset = 'saludar';
    pedro.hands.rightPose = 'saludar';
  } else if (sceneId === 'animaciones_objetos') {
    elena.performance.posePreset = 'usar_telefono';
    elena.performance.expressions = { sonrisa: 0.65, curiosidad: 0.3 };
    elena.hands.rightPose = 'sujetar_telefono';
    elenaObj = 'telefono';

    daniel = applyOutfitPresetPreservingIdentity(daniel, findPreset('outfit-preset-exploradora'));
    daniel.performance.locomotion = 'caminar_normal';
    daniel.performance.expressions = { alegria: 0.65 };
    danielObj = 'mochila';

    pedro.performance.posePreset = 'beber';
    pedro.performance.expressions = { alivio: 0.72 };
    pedro.hands.rightPose = 'sujetar_taza';
    pedroObj = 'taza';
  }

  return [
    {
      id: 'showcase-elena',
      label: 'Elena',
      subtitle:
        sceneId === 'oficial'
          ? 'Aventura · Alegre'
          : sceneId === 'vestuarios'
            ? 'Vestido · Misma identidad'
            : sceneId === 'peinados_expresiones'
              ? 'Largo ondulado · Sorpresa'
              : 'Teléfono IK (Socket_HandR)',
      profile: elena,
      position: [-1.15, 0, 0.08],
      rotationY: 0.24,
      objectId: elenaObj,
    },
    {
      id: 'showcase-daniel',
      label: 'Daniel',
      subtitle:
        sceneId === 'oficial'
          ? 'Casual · Curioso'
          : sceneId === 'vestuarios'
            ? 'Ejecutivo · Misma identidad'
            : sceneId === 'peinados_expresiones'
              ? 'Formal · Ceja asimétrica'
              : 'Caminata + Mochila (Socket_Back)',
      profile: daniel,
      position: [0, 0, -0.04],
      rotationY: 0,
      objectId: danielObj,
    },
    {
      id: 'showcase-pedro',
      label: 'Pedro',
      subtitle:
        sceneId === 'oficial'
          ? 'IntechNology · Profesional'
          : sceneId === 'vestuarios'
            ? 'Científico · Misma identidad'
            : sceneId === 'peinados_expresiones'
              ? 'Volumen · Risa'
              : 'Taza IK (Socket_HandR)',
      profile: pedro,
      position: [1.15, 0, 0.08],
      rotationY: -0.24,
      objectId: pedroObj,
    },
  ];
}

