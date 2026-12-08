import type { AnimaActionId } from '../../assets/characters/animaCharactersData';
import type {
  BeardStyleId,
  BodyBuildId,
  BodyTemplateId,
  CharacterConfig,
  EyebrowShapeId,
  FaceShapeId,
  FootwearStyleId,
  HairStyleId,
  LegsClothingId,
  MustacheStyleId,
  TorsoClothingId,
} from '../../assets/characters/characterConfig';

export const HUMAN_STUDIO_FORMAT = 'pedro-human-character' as const;
export const HUMAN_STUDIO_SCHEMA_VERSION = 2 as const;
export const HUMAN_OUTFIT_FORMAT = 'pedro-human-outfit' as const;
export const HUMAN_OUTFIT_SCHEMA_VERSION = 1 as const;
export const HUMAN_CLIP_FORMAT = 'pedro-human-clip' as const;
export const HUMAN_CLIP_SCHEMA_VERSION = 1 as const;

export type HumanSocketId = 'hand_r' | 'hand_l' | 'head' | 'back' | 'waist' | 'chest';

export type HumanJointId =
  | 'pelvis'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'shoulderL'
  | 'elbowL'
  | 'wristL'
  | 'shoulderR'
  | 'elbowR'
  | 'wristR'
  | 'hipL'
  | 'kneeL'
  | 'ankleL'
  | 'hipR'
  | 'kneeR'
  | 'ankleR';

export type HumanPhysicalInteractionId =
  | 'abrazar'
  | 'estrechar_manos'
  | 'sentarse_muebles'
  | 'acostarse_levantarse'
  | 'recoger_suelo'
  | 'entregar_objeto'
  | 'abrir_cerrar_puerta'
  | 'comer_beber'
  | 'usar_telefono'
  | 'cargar_caja'
  | 'empujar_arrastrar'
  | 'subir_bajar_escaleras';

export type HumanFurnitureVariantId = 'silla' | 'sofa' | 'banco';

export type HumanTransitionCurveId = 'linear' | 'smoothstep' | 'ease_in_out' | 'spring_damped';

export interface HumanTransitionConfig {
  durationSec: number; // 0.05..1.5
  curve: HumanTransitionCurveId;
}

export type HumanGlbBakePresetId =
  | 'reposo_vivo'
  | 'caminar_natural'
  | 'saludar'
  | 'sentarse'
  | 'usar_telefono'
  | 'beber'
  | 'cargar_caja'
  | 'clip_activo';

export type HumanEvolutionShowcaseSceneId =
  | 'oficial'
  | 'vestuarios'
  | 'peinados_expresiones'
  | 'animaciones_objetos';

export type HumanBaseMeshId =
  | 'hombre_joven'
  | 'mujer_joven'
  | 'hombre_adulto'
  | 'mujer_adulta'
  | 'adulto_mayor_m'
  | 'adulto_mayor_f'
  | 'adolescente_m'
  | 'adolescente_f'
  | 'nino'
  | 'nina';

export type HumanComplexionId =
  | 'delgada'
  | 'promedio'
  | 'atletica'
  | 'musculosa'
  | 'robusta'
  | 'personalizada';

export type HumanAgeStageId =
  | 'infancia'
  | 'adolescencia'
  | 'juventud'
  | 'adultez'
  | 'vejez';

export type HumanGenderRigHint = 'masculine' | 'feminine' | 'neutral';

export type HumanHairStyleId =
  | 'daniel_tousled'
  | 'elena_high_ponytail'
  | 'elena_long_wavy'
  | 'pedro_classic'
  | 'corto_clasico'
  | 'corto_despeinado'
  | 'corto_volumen'
  | 'corto_militar'
  | 'corto_formal'
  | 'rapado'
  | 'fleco_corto'
  | 'rizado_corto'
  | 'medio_lacio'
  | 'medio_ondulado'
  | 'medio_rizado'
  | 'medio_despeinado'
  | 'medio_lateral'
  | 'medio_juvenil'
  | 'largo_lacio'
  | 'largo_ondulado'
  | 'largo_rizado'
  | 'coleta_baja'
  | 'trenza'
  | 'doble_trenza'
  | 'chongo'
  | 'recogido'
  | 'fleco_largo'
  | 'afro'
  | 'coletas'
  | 'cola_alta'
  | 'calvo';

export type HumanFacialHairStyleId =
  | 'ninguna'
  | 'barba_incipiente'
  | 'bigote'
  | 'perilla'
  | 'barba_corta'
  | 'barba_completa'
  | 'barba_larga'
  | 'patillas'
  | 'combinada';

export type HumanHandPoseId =
  | 'relajada'
  | 'abierta'
  | 'puno'
  | 'senalar'
  | 'saludar'
  | 'pulgar_arriba'
  | 'agarre_pequeno'
  | 'agarre_cilindrico'
  | 'sujetar_taza'
  | 'sujetar_telefono'
  | 'sujetar_herramienta'
  | 'apoyar_palma'
  | 'agarre_dos_manos'
  | 'entrelazar_manos';

export type HumanExpressionId =
  | 'neutral'
  | 'alegria'
  | 'sonrisa'
  | 'risa'
  | 'curiosidad'
  | 'asombro'
  | 'sorpresa'
  | 'confusion'
  | 'sospecha'
  | 'incredulidad'
  | 'preocupacion'
  | 'tristeza'
  | 'llanto'
  | 'frustracion'
  | 'enojo'
  | 'miedo'
  | 'panico'
  | 'verguenza'
  | 'asco'
  | 'desprecio'
  | 'concentracion'
  | 'determinacion'
  | 'cansancio'
  | 'agotamiento'
  | 'alivio'
  | 'dolor_estilizado'
  | 'aburrimiento'
  | 'sonrisa_leve'
  | 'nerviosismo'
  | 'afecto'
  | 'incomodidad'
  | 'escucha';

export type HumanVisemeId =
  | 'silencio'
  | 'A'
  | 'E'
  | 'I'
  | 'O'
  | 'U'
  | 'MBP'
  | 'FV'
  | 'L'
  | 'S'
  | 'TDN'
  | 'R'
  | 'SH';

export type HumanPersonalityTraitId =
  | 'curioso'
  | 'alegre'
  | 'serio'
  | 'timido'
  | 'nervioso'
  | 'valiente'
  | 'tranquilo'
  | 'energetico'
  | 'impulsivo'
  | 'elegante'
  | 'torpe'
  | 'reservado'
  | 'expresivo'
  | 'analitico'
  | 'confiado'
  | 'irritable';

export type HumanGazeBehaviorId =
  | 'contacto_visual'
  | 'mirar_y_apartar'
  | 'observar_discretamente'
  | 'seguir_objeto'
  | 'buscar_visualmente'
  | 'mirar_alrededor'
  | 'mirar_al_suelo'
  | 'reaccionar_movimiento';

export type HumanGazeTargetId =
  | 'entorno'
  | 'otro_personaje'
  | 'objeto'
  | 'puerta'
  | 'ventana'
  | 'camara'
  | 'pantalla'
  | 'punto_espacial';

export type HumanLocomotionModeId =
  | 'reposo'
  | 'caminar_relajado'
  | 'caminar_normal'
  | 'caminar_rapido'
  | 'caminar_lento'
  | 'caminar_cansado'
  | 'caminar_preocupado'
  | 'caminar_seguro'
  | 'correr'
  | 'correr_rapido'
  | 'trotar'
  | 'retroceder'
  | 'lateral'
  | 'girar'
  | 'detenerse'
  | 'acelerar'
  | 'subir_escaleras'
  | 'bajar_escaleras'
  | 'pendiente'
  | 'esquivar'
  | 'agacharse'
  | 'arrastrarse'
  | 'trepar'
  | 'saltar'
  | 'aterrizar'
  | 'recuperar_equilibrio';

export type HumanActionCategoryId = 'cotidianas' | 'sociales' | 'cinematograficas';

export type HumanPosePresetId =
  | 'neutral'
  | 't_pose'
  | 'a_pose'
  | 'brazos_cruzados'
  | 'manos_cintura'
  | 'sentado'
  | 'pensativo'
  | 'sorprendido'
  | 'profesional'
  | 'explorador'
  | 'saludar'
  | 'senalar'
  | 'hablar'
  | 'recoger'
  | 'cargar_caja'
  | 'abrir_puerta'
  | 'usar_telefono'
  | 'beber';

export type HumanInteractionId =
  | 'saludo'
  | 'estrechar_manos'
  | 'abrazo'
  | 'conversacion_pie'
  | 'conversacion_sentados'
  | 'caminar_juntos'
  | 'entregar_objeto'
  | 'recibir_objeto'
  | 'ayudar_levantarse'
  | 'consolar'
  | 'sujetar_mano'
  | 'mano_hombro'
  | 'discutir'
  | 'alejarse_discusion'
  | 'reaccionar_sonido'
  | 'observar_objeto';

export type HumanInteractableObjectId =
  | 'telefono'
  | 'taza'
  | 'botella'
  | 'libro'
  | 'computadora'
  | 'teclado'
  | 'silla'
  | 'sofa'
  | 'cama'
  | 'puerta'
  | 'ventana'
  | 'cortina'
  | 'lavabo'
  | 'herramientas'
  | 'caja'
  | 'mochila'
  | 'vehiculo';

export type HumanRelationTypeId =
  | 'familia'
  | 'amigos'
  | 'companeros'
  | 'pareja'
  | 'desconocidos'
  | 'trabajo'
  | 'secundarios'
  | 'personalizado';

export type HumanTopStyleId =
  | 'camiseta'
  | 'camisa_abierta_playera'
  | 'playera'
  | 'camisa'
  | 'sudadera'
  | 'chamarra'
  | 'abrigo'
  | 'chaleco'
  | 'vestido'
  | 'ropa_interior'
  | 'uniforme_intechnology'
  | 'polo'
  | 'blusa'
  /** HP2.3: ropa atlética */
  | 'tirantes'
  | 'top_deportivo';

export type HumanBottomStyleId =
  | 'pantalon_recto'
  | 'pantalon_cargo'
  | 'jeans'
  | 'shorts'
  | 'falda'
  | 'vestido'
  | 'ropa_interior'
  | 'deportivo'
  | 'trabajo'
  /** HP2.3: ropa atlética */
  | 'shorts_deportivo'
  | 'leggings';

export type HumanFootwearStyleId = 'zapatos' | 'botas' | 'tenis' | 'sandalias' | 'descalzo';

export type HumanOutfitThemeId =
  | 'casual'
  | 'formal'
  | 'deportivo'
  | 'profesional'
  | 'medico'
  | 'cientifico'
  | 'militar'
  | 'historico'
  | 'exploracion'
  | 'vestido'
  | 'ropa_interior'
  | 'pijama'
  | 'invierno'
  | 'verano';

export type HumanQualityProfileId =
  | 'mobile_preview'
  | 'balanced'
  | 'cinematic_high'
  | 'crowd_optimized';

export type HumanLodLevel = 0 | 1 | 2;

export type HumanLightingPresetId =
  | 'estudio_neutro'
  | 'luz_calida'
  | 'luz_natural'
  | 'cinematografica'
  | 'contraluz'
  | 'luz_nocturna';

export type HumanPreviewCameraId =
  | 'frontal'
  | 'tres_cuartos'
  | 'lateral'
  | 'posterior'
  | 'rostro'
  | 'manos'
  | 'cabello'
  | 'cuerpo_completo';

export type HumanDisplayRenderMode = 'materiales' | 'malla' | 'esqueleto';

export type HumanBodyRegionId =
  | 'hair'
  | 'eyes'
  | 'nose'
  | 'mouth'
  | 'ears'
  | 'face'
  | 'torso'
  | 'hands'
  | 'legs'
  | 'footwear'
  | 'accessories';

export interface HumanIdentityConfig {
  id: string;
  name: string;
  shortName: string;
  narrativeAge: number;
  visualAge: HumanAgeStageId;
  heightMeters: number;
  description: string;
  profession: string;
  voiceProfile: string;
  accentColor: string;
  group: string;
  castRole: string;
  relations: {
    targetId: string;
    relation: HumanRelationTypeId;
    familiarity: number; // 0..1
    preferredDistanceMeters: number;
    greetingStyle: 'formal' | 'cercano' | 'discreto';
  }[];
  productionNotes: string;
}

export interface HumanBodySculptConfig {
  baseMesh: HumanBaseMeshId;
  complexion: HumanComplexionId;
  heightMeters: number;
  headScale: number;
  neckLength: number;
  neckWidth: number;
  shoulderWidth: number;
  chestWidth: number;
  backWidth: number;
  torsoLength: number;
  waistWidth: number;
  hipWidth: number;
  armLength: number;
  armThickness: number;
  forearmThickness: number;
  handSize: number;
  legLength: number;
  thighThickness: number;
  calfThickness: number;
  footSize: number;
  basePosture: number; // -1 slouched .. 0 neutral .. +1 upright/confident
  /**
   * HP2.3 — forma corporal realista (grasa y su distribución, torso↔piernas, busto, glúteos, física de tejido
   * blando). Opcional: sin ella se deriva de la complexión, el género y la edad (`resolveBodyShape`).
   */
  shape?: HumanBodyShapeConfig;
}

/** HP2.3: dónde se acumula la grasa (manzana = abdomen, pera = caderas/muslos). */
export type HumanFatDistributionId = 'uniforme' | 'manzana' | 'pera';

export interface HumanBodyShapeConfig {
  /** 0 muy delgado · 0.3 promedio · 0.6 sobrepeso · 0.85–1 obesidad. */
  bodyFat: number;
  fatDistribution: HumanFatDistributionId;
  /** −1 piernas largas y torso corto … 0 … +1 torso largo y piernas cortas. */
  torsoLegBalance: number;
  /** 0 plano … 1 muy grande (busto). */
  bust: number;
  /** 0 suelto … 1 firme (forma más alta y menos rebote). */
  bustFirmness: number;
  /** 0 planos … 1 muy grandes. */
  glutes: number;
  /** 0 redondos y suaves … 1 atléticos (levantados, firmes). */
  gluteTone: number;
  /** Física secundaria del tejido blando (busto, vientre, glúteos) al moverse. */
  softPhysics: boolean;
  /**
   * HP2.3: composición corporal real. Con `weightKg` definido, el peso y el % de grasa (con la estatura, el sexo y la
   * edad) deciden músculo y grasa (humanBodyComposition) y `bodyFat` se deriva de ellos.
   */
  weightKg?: number;
  /** % de grasa corporal (3–60). Sin él se usa el de referencia para el sexo y la edad. */
  bodyFatPercent?: number;
  /**
   * HBD 4.1 — Composición (sin peso): masa muscular relativa (0.7 delgado … 1 promedio … 1.5 muy musculoso). Con ella
   * la complexión deja de decidir anchos y tono. Con `weightKg` manda la masa magra.
   */
  muscle?: number;
  /** −1..1: sesgo de definición muscular sobre la que da el % de grasa. */
  definitionBias?: number;
  /** 0..1: suavidad de las transiciones (cuerpos más redondeados/orgánicos). Sin ella se deriva del sexo y la grasa. */
  softness?: number;
  /** −1..1: robustez de la estructura ósea (hombros, tórax, pelvis, cuello, muñecas, manos y pies). */
  robustness?: number;
  /** Forma local −1..1: amplitud de la caja torácica (independiente de la grasa). */
  ribcage?: number;
  /** Forma local −1..1: más o menos volumen en el abdomen (sobre lo que da la grasa). */
  abdomen?: number;
  /** Forma local −1..1: abdomen bajo (bajo el ombligo). */
  lowerAbdomen?: number;
}

export interface HumanFaceSculptConfig {
  faceShape: FaceShapeId;
  headHeight: number;
  headWidth: number;
  headDepth: number;
  foreheadHeight: number;
  /**
   * dic-08: tipo de cráneo (índice cefálico real ≈ 70–85): largo de la bóveda 0.85 corto/ancho (braquicéfalo) … 1.2
   * largo/estrecho (dolicocéfalo); occipucio 0 plano … 2 prominente; altura de la bóveda; frente −1 abombada … 1
   * inclinada. La cara no se mueve: solo la caja craneal.
   */
  skullLength?: number;
  occiput?: number;
  vaultHeight?: number;
  foreheadSlope?: number;
  /** dic-08: arco superciliar (hueso de la ceja), 1 = el que da sexo/edad; 0.4 liso … 1.8 muy marcado. */
  browRidge?: number;
  /**
   * HBD 4.1 r6: grasa facial por composición corporal (−0.3 muy magro … 1.2 obesidad), puesta por `faceWithBodyFat`:
   * bolsa de Bichat, carrillos y papada con grasa; mejillas hundidas bajo el pómulo si es muy magro. Opcional.
   */
  bodyFat?: number;
  cheekVolume: number;
  cheekboneHeight: number;
  jawWidth: number;
  jawLength: number;
  jawRoundness: number;
  chinLength: number;
  chinWidth: number;
  chinProjection: number;
  noseLength: number;
  noseWidth: number;
  noseBridge: number;
  noseTip: number;
  noseHeight: number;
  noseTilt: number;
  mouthWidth: number;
  lipThickness: number;
  mouthHeight: number;
  mouthCorners: number; // -1 downturned .. +1 upturned
  neutralOpenness: number; // 0..0.35
  earSize: number;
  earHeight: number;
  earProtrusion: number;
  /** HP2.3: morfo de edad infantil 0..1 (si falta, se deriva de la edad narrativa; ver humanFaceAge.ts). */
  childness?: number;
  /** HP2.3: morfo de vejez 0..1 (si falta, se deriva de la edad narrativa). */
  seniority?: number;
}

export interface HumanEyeBrowConfig {
  eyeSize: number;
  eyeSpacing: number;
  eyeHeight: number;
  eyeTilt: number;
  irisColor: string;
  pupilDiameter: number;
  eyelidOpenness: number;
  upperLashLength: number;
  lowerLashLength: number;
  lashThickness: number;
  browShape: EyebrowShapeId;
  browThickness: number;
  /** dic-08: altura de la ceja sobre el ojo (1 = normal; 0.8 baja, «mirada de cazador»; 1.25 alta). */
  browHeight?: number;
  browColor: string;
}

export interface HumanSkinConfig {
  skinColor: string;
  undertone: 'calido' | 'neutro' | 'frio' | 'oliva';
  freckles: number; // 0..1
  moles: number; // 0..1
  blush: number; // 0..1
  darkCircles: number; // 0..1
  wrinkles: number; // 0..1
  dirt: number; // 0..1
  sweat: number; // 0..1
  stubble: number; // 0..1
}

export interface HumanHairSecondaryMotion {
  enabled: boolean;
  stiffness: number; // 0.2..1
  damping: number; // 0.2..1
  gravity: number; // 0.2..1.5
  motionInfluence: number; // 0..1.5
  windInfluence: number; // 0..1.5
}

export interface HumanHairConfig {
  style: HumanHairStyleId;
  color: string;
  highlightColor: string;
  tieColor: string;
  length: number; // 0.6..1.4
  topVolume: number; // 0.6..1.4
  sideVolume: number; // 0.6..1.4
  backLength: number; // 0.6..1.4
  strandSeparation: number; // 0..1
  curvature: number; // 0..1
  wave: number; // 0..1
  curl: number; // 0..1
  orientation: number; // -1..1
  gloss: number; // 0..1
  roughness: number; // 0.2..0.9
  positionOffsetY?: number; // -0.06..0.06 m
  positionOffsetZ?: number; // -0.06..0.06 m
  scale?: number; // 0.82..1.22
  secondaryMotion: HumanHairSecondaryMotion;
}

export interface HumanFacialHairConfig {
  style: HumanFacialHairStyleId;
  color: string;
  length: number; // 0.5..1.5
  density: number; // 0.2..1
}

export interface HumanFingerPose {
  thumb: number; // 0 open .. 1 curled
  index: number;
  middle: number;
  ring: number;
  pinky: number;
  spread: number; // 0 closed .. 1 splayed
}

export interface HumanHandConfig {
  leftPose: HumanHandPoseId;
  rightPose: HumanHandPoseId;
  leftOverride?: Partial<HumanFingerPose>;
  rightOverride?: Partial<HumanFingerPose>;
}

export interface HumanAccessoriesConfig {
  glasses: boolean;
  glassesColor: string;
  cap: boolean;
  capColor: string;
  hat: boolean;
  hatColor: string;
  backpack: boolean;
  backpackColor: string;
  watch: boolean;
  watchColor: string;
  bracelet: boolean;
  braceletColor: string;
  earrings: boolean;
  earringsColor: string;
  necklace: boolean;
  necklaceColor: string;
  headphones: boolean;
  headphonesColor: string;
  helmet: boolean;
  helmetColor: string;
  belt: boolean;
  beltColor: string;
  beltBuckleColor: string;
  mask: boolean;
  maskColor: string;
  scarf: boolean;
  scarfColor: string;
}

export interface HumanOutfitEntry {
  id: string;
  name: string;
  theme: HumanOutfitThemeId;
  topStyle: HumanTopStyleId;
  topColor: string;
  innerShirtColor: string;
  topRoughness: number;
  topFit: number; // 0.85..1.18
  bottomStyle: HumanBottomStyleId;
  bottomColor: string;
  bottomCuffed: boolean;
  bottomRoughness: number;
  footwearStyle: HumanFootwearStyleId;
  footwearColor: string;
  soleColor: string;
  accessories: HumanAccessoriesConfig;
}

/**
 * Standalone reusable outfit preset transferable across ANY human (Elena, Daniel, Pedro, custom)
 * without ever altering facial identity, skin, hair, or body build.
 */
export interface HumanReusableOutfitPreset {
  format: typeof HUMAN_OUTFIT_FORMAT;
  schemaVersion: typeof HUMAN_OUTFIT_SCHEMA_VERSION;
  id: string;
  name: string;
  category: HumanOutfitThemeId;
  description: string;
  builtIn?: boolean;
  outfit: HumanOutfitEntry;
  createdAt: string;
  updatedAt: string;
}

export interface HumanPersonalityConfig {
  enabled: boolean;
  traits: HumanPersonalityTraitId[];
  postureBias: number; // -1..1
  walkSpeedBias: number; // 0.7..1.35
  gestureFrequency: number; // 0..1.5
  emotionalIntensity: number; // 0.3..1.5
  eyeContactBias: number; // 0..1
  handExpressiveness: number; // 0..1.5
  headTiltBias: number; // -1..1
  breathingRate: number; // 0.6..1.6
}

export interface HumanPerformanceConfig {
  expressions: Partial<Record<HumanExpressionId, number>>;
  facialOverrides?: {
    browAsymmetry: number; // -1..1
    mouthAsymmetry: number; // -1..1
    eyelidUpper: number; // -0.5..0.5
    eyelidLower: number; // 0..1
    cheekPuff: number; // 0..1
    jawOpenManual: number; // 0..1
  };
  microexpressionsEnabled: boolean;
  microexpressionFrequency: number; // 0.3..1.8
  microexpressionIntensity: number; // 0.2..1.5
  viseme: HumanVisemeId;
  visemeStrength: number; // 0..1
  lipSyncSource: 'none' | 'phoneme_cues' | 'audio_amplitude_approx';
  gazeTarget: HumanGazeTargetId;
  gazeBehavior: HumanGazeBehaviorId;
  gazeYawDeg: number;
  gazePitchDeg: number;
  locomotion: HumanLocomotionModeId;
  locomotionSpeed: number; // 0.4..1.8
  strideScale: number; // 0.7..1.4
  armSwing: number; // 0.4..1.5
  bodyLean: number; // -0.5..0.5
  fatigue: number; // 0..1
  posePreset: HumanPosePresetId;
  jointOffsets: Partial<Record<string, [number, number, number]>>;
  transition?: HumanTransitionConfig;
  layerWeights: {
    locomotion: number;
    torso: number;
    arms: number;
    hands: number;
    head: number;
    gaze: number;
    expression: number;
    viseme: number;
    breathing: number;
    hair: number;
  };
}

export type HumanKeyframeEasingId = 'linear' | 'ease_in_out' | 'ease_in' | 'ease_out' | 'smoothstep' | 'spring';

export interface HumanAnimationKeyframe {
  id?: string;
  timeSec: number;
  posePreset: HumanPosePresetId;
  locomotion?: HumanLocomotionModeId;
  rootPosition?: [number, number, number];
  rootRotationY?: number;
  expression: HumanExpressionId;
  expressionWeight: number;
  viseme?: HumanVisemeId;
  visemeStrength?: number;
  gazeYawDeg?: number;
  gazePitchDeg?: number;
  handPose: HumanHandPoseId;
  leftHandPose?: HumanHandPoseId;
  rightHandPose?: HumanHandPoseId;
  leftArmIK?: [number, number, number] | null;
  rightArmIK?: [number, number, number] | null;
  jointOffsets?: Partial<Record<string, [number, number, number]>>;
  easing: HumanKeyframeEasingId;
}

export interface HumanCustomAnimationClip {
  id: string;
  name: string;
  description?: string;
  durationSec: number;
  speed: number;
  loop: boolean;
  reversed: boolean;
  transitionInSec?: number;
  keyframes: HumanAnimationKeyframe[];
}

export interface HumanReusableClipPackage {
  format: typeof HUMAN_CLIP_FORMAT;
  schemaVersion: typeof HUMAN_CLIP_SCHEMA_VERSION;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  compatibleSkeleton: 'pedro-universal-human-v2';
  clip: HumanCustomAnimationClip;
}

export interface HumanCharacterProfile {
  format: typeof HUMAN_STUDIO_FORMAT;
  schemaVersion: typeof HUMAN_STUDIO_SCHEMA_VERSION;
  isBuiltInProtagonist?: boolean;
  builtInId?: 'daniel' | 'elena-adult-f' | 'pedro' | 'leo' | 'rosa';
  createdAt: string;
  updatedAt: string;
  identity: HumanIdentityConfig;
  body: HumanBodySculptConfig;
  face: HumanFaceSculptConfig;
  eyes: HumanEyeBrowConfig;
  skin: HumanSkinConfig;
  hair: HumanHairConfig;
  facialHair: HumanFacialHairConfig;
  hands: HumanHandConfig;
  activeOutfitId: string;
  outfits: HumanOutfitEntry[];
  personality: HumanPersonalityConfig;
  performance: HumanPerformanceConfig;
  customClips: HumanCustomAnimationClip[];
  outlineDefault: boolean;
}

export interface HumanComputedProportions {
  genderHint: HumanGenderRigHint;
  totalHeight: number;
  footHeight: number;
  legLength: number;
  thighLength: number;
  shinLength: number;
  hipY: number;
  pelvisW: number;
  pelvisD: number;
  waistW: number;
  waistD: number;
  chestW: number;
  chestD: number;
  torsoH: number;
  shoulderHalfW: number;
  shoulderY: number;
  neckH: number;
  neckR: number;
  headY: number;
  /** HP2.2 r2: centro real de la cabeza en reposo (mismo esqueleto que el constructor), m sobre el suelo. */
  headCenterY: number;
  /** HP2.2 r2: altura real de los ojos en reposo (encuadres de cámara, objetivos de mirada). */
  eyeY: number;
  headW: number;
  headH: number;
  headD: number;
  legColX: number;
  thighR: number;
  calfR: number;
  upperArmLen: number;
  forearmLen: number;
  upperArmR: number;
  forearmR: number;
  handScale: number;
  footLength: number;
  footWidth: number;
  isChildScale: boolean;
  isOlderPosture: boolean;
}

export interface HumanConversationTurn {
  id: string;
  speakerId: string;
  text: string;
  durationSec: number;
  emotion: HumanExpressionId;
  gesture: HumanHandPoseId;
  lookAtId: string;
}

export interface HumanObjectGraspSpec {
  id: HumanInteractableObjectId;
  label: string;
  position: [number, number, number];
  rotation: [number, number, number];
  compatibleHand: 'right' | 'left' | 'both';
  fingerPose: HumanHandPoseId;
  approachDistance: number;
  interactionType: 'grasp' | 'sit' | 'support' | 'operate';
  states: string[];
  compatibleActions: string[];
}

export interface HumanInteractionSpec {
  id: HumanInteractionId;
  label: string;
  participants: number;
  relativeDistanceMeters: number;
  approachTimeSec: number;
  durationSec: number;
  contactPoint: string;
  primaryAction: string;
  responseAction: string;
  primaryExpression: HumanExpressionId;
  responseExpression: HumanExpressionId;
  primaryHandPose: HumanHandPoseId;
  responseHandPose: HumanHandPoseId;
  endState: string;
}

/**
 * Maps a Human Studio profile back to legacy CharacterConfig for seamless compatibility
 * with ANIMA Cast, House, Civilizations, Urban Narrative, Micro World, and Video Studio.
 */
export function humanProfileToLegacyCharacterConfig(
  profile: HumanCharacterProfile
): CharacterConfig {
  const activeOutfit =
    profile.outfits.find((o) => o.id === profile.activeOutfitId) ?? profile.outfits[0];
  const tplMap: Record<HumanBaseMeshId, BodyTemplateId> = {
    hombre_joven: 'hombre_adulto',
    mujer_joven: 'mujer_adulta',
    hombre_adulto: 'hombre_adulto',
    mujer_adulta: 'mujer_adulta',
    adulto_mayor_m: 'adulto_mayor',
    adulto_mayor_f: 'adulto_mayor',
    adolescente_m: 'hombre_adulto',
    adolescente_f: 'mujer_adulta',
    nino: 'nino',
    nina: 'nina',
  };
  const buildMap: Record<HumanComplexionId, BodyBuildId> = {
    delgada: 'delgada',
    promedio: 'media',
    atletica: 'musculosa',
    musculosa: 'musculosa',
    robusta: 'robusta',
    personalizada: 'media',
  };
  const hairMap: Record<HumanHairStyleId, HairStyleId> = {
    daniel_tousled: 'corto',
    elena_high_ponytail: 'coleta',
    elena_long_wavy: 'largo_ondulado',
    pedro_classic: 'corto',
    corto_clasico: 'corto',
    corto_despeinado: 'corto',
    corto_volumen: 'corto',
    corto_militar: 'corto',
    corto_formal: 'lateral',
    rapado: 'corto',
    fleco_corto: 'corto',
    rizado_corto: 'rizado',
    medio_lacio: 'medio',
    medio_ondulado: 'medio',
    medio_rizado: 'rizado',
    medio_despeinado: 'medio',
    medio_lateral: 'lateral',
    medio_juvenil: 'medio',
    largo_lacio: 'largo_lacio',
    largo_ondulado: 'largo_ondulado',
    largo_rizado: 'rizado',
    coleta_baja: 'coleta',
    trenza: 'largo_lacio',
    doble_trenza: 'largo_lacio',
    chongo: 'mono',
    recogido: 'mono',
    fleco_largo: 'largo_lacio',
    afro: 'rizado',
    coletas: 'coleta',
    cola_alta: 'coleta',
    calvo: 'calvo',
  };
  const topMap: Record<HumanTopStyleId, TorsoClothingId> = {
    camiseta: 'camiseta',
    camisa_abierta_playera: 'camisa',
    playera: 'camiseta',
    camisa: 'camisa',
    sudadera: 'sudadera',
    chamarra: 'chaqueta',
    abrigo: 'chaqueta',
    chaleco: 'chaqueta',
    uniforme_intechnology: 'polo',
    polo: 'polo',
    blusa: 'blusa',
    vestido: 'blusa',
    ropa_interior: 'camiseta',
    tirantes: 'camiseta',
    top_deportivo: 'camiseta',
  };
  const bottomMap: Record<HumanBottomStyleId, LegsClothingId> = {
    pantalon_recto: 'pantalon_casual',
    pantalon_cargo: 'pantalon_casual',
    jeans: 'mezclilla',
    shorts: 'pantalon_corto',
    falda: 'falda',
    vestido: 'falda',
    deportivo: 'pantalon_casual',
    trabajo: 'mezclilla',
    ropa_interior: 'pantalon_corto',
    shorts_deportivo: 'pantalon_corto',
    leggings: 'pantalon_casual',
  };
  const footwearMap: Record<HumanFootwearStyleId, FootwearStyleId> = {
    zapatos: 'zapatos',
    botas: 'botas',
    tenis: 'tenis',
    sandalias: 'sandalias',
    descalzo: 'sandalias', // el configurador clásico no tiene pie descalzo: lo más cercano
  };
  const beardMap: Record<HumanFacialHairStyleId, BeardStyleId> = {
    ninguna: 'ninguna',
    barba_incipiente: 'corta',
    bigote: 'ninguna',
    perilla: 'candado',
    barba_corta: 'corta',
    barba_completa: 'completa',
    barba_larga: 'completa',
    patillas: 'ninguna',
    combinada: 'completa',
  };
  const mustacheMap: Record<HumanFacialHairStyleId, MustacheStyleId> = {
    ninguna: 'ninguno',
    barba_incipiente: 'ninguno',
    bigote: 'clasico',
    perilla: 'fino',
    barba_corta: 'fino',
    barba_completa: 'clasico',
    barba_larga: 'clasico',
    patillas: 'ninguno',
    combinada: 'clasico',
  };

  return {
    format: 'anima-character-config',
    schemaVersion: 1,
    id: profile.identity.id,
    name: profile.identity.name,
    shortName: profile.identity.shortName,
    role: profile.identity.castRole || profile.identity.profession || 'Personaje Human Studio',
    isCustom: !profile.isBuiltInProtagonist,
    sourceTemplateId: profile.builtInId ?? profile.body.baseMesh,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
    body: {
      template: tplMap[profile.body.baseMesh],
      heightMeters: profile.body.heightMeters,
      build: buildMap[profile.body.complexion],
      shoulderWidth: Math.min(1.35, Math.max(0.75, profile.body.shoulderWidth)),
      hipWidth: Math.min(1.35, Math.max(0.75, profile.body.hipWidth)),
      headScale: Math.min(1.25, Math.max(0.8, profile.body.headScale)),
      armLength: Math.min(1.25, Math.max(0.8, profile.body.armLength)),
      legLength: Math.min(1.25, Math.max(0.8, profile.body.legLength)),
      torsoWidth: Math.min(1.35, Math.max(0.75, profile.body.chestWidth)),
      skinColor: profile.skin.skinColor,
    },
    face: {
      faceShape: profile.face.faceShape,
      eyeSize: Math.min(1.35, Math.max(0.75, profile.eyes.eyeSize)),
      eyeSpacing: Math.min(1.25, Math.max(0.8, profile.eyes.eyeSpacing)),
      eyeColor: profile.eyes.irisColor,
      eyebrowShape: profile.eyes.browShape,
      noseSize: Math.min(1.4, Math.max(0.7, profile.face.noseLength)),
      jawWidth: Math.min(1.25, Math.max(0.8, profile.face.jawWidth)),
      mouthSize: Math.min(1.35, Math.max(0.75, profile.face.mouthWidth)),
      beardStyle: beardMap[profile.facialHair.style],
      mustacheStyle: mustacheMap[profile.facialHair.style],
      facialHairColor: profile.facialHair.color,
    },
    hair: {
      style: hairMap[profile.hair.style],
      color: profile.hair.color,
    },
    clothing: {
      torsoStyle: topMap[activeOutfit.topStyle],
      torsoColor: activeOutfit.topColor,
      torsoAccentColor: activeOutfit.innerShirtColor,
      legsStyle: bottomMap[activeOutfit.bottomStyle],
      legsColor: activeOutfit.bottomColor,
      footwearStyle: footwearMap[activeOutfit.footwearStyle],
      footwearColor: activeOutfit.footwearColor,
    },
    accessories: {
      glasses: activeOutfit.accessories.glasses,
      glassesColor: activeOutfit.accessories.glassesColor,
      cap: activeOutfit.accessories.cap,
      capColor: activeOutfit.accessories.capColor,
      hat: activeOutfit.accessories.hat,
      hatColor: activeOutfit.accessories.hatColor,
      scarf: activeOutfit.accessories.scarf,
      scarfColor: activeOutfit.accessories.scarfColor,
      watch: activeOutfit.accessories.watch,
      watchColor: activeOutfit.accessories.watchColor,
    },
    defaultAction: 'idle' as AnimaActionId,
    materials: {
      shadingModel: 'anima-toon-3band',
      outlineDefault: profile.outlineDefault,
      outlineColor: '#2d221d',
    },
  };
}
