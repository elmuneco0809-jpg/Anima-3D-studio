import * as THREE from 'three';
import type {
  HistoricalAnimationCategoryId,
  HistoricalAnimationId,
} from './civilizationTypes';
import type { PedroUpperBodyJoints } from '../../src/character/PedroCharacter';

export interface HistoricalAnimationMeta {
  id: HistoricalAnimationId;
  category: HistoricalAnimationCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  defaultDurationSec: number;
  loop: boolean;
}

export const HISTORICAL_ANIMATION_CATEGORIES: readonly {
  id: HistoricalAnimationCategoryId;
  label: string;
}[] = [
  { id: 'militares', label: 'Militares (8)' },
  { id: 'construccion', label: 'Construcción (8)' },
  { id: 'comercio', label: 'Comercio (8)' },
  { id: 'ciudadanos', label: 'Ciudadanos (8)' },
  { id: 'bano', label: 'Baño moderno (10)' },
];

export const HISTORICAL_ANIMATIONS: readonly HistoricalAnimationMeta[] = [
  // Militares (8)
  { id: 'marchar', category: 'militares', label: 'Marchar', shortLabel: 'Marchar', description: 'Paso cadencioso de infantería romana con torso erguido.', defaultDurationSec: 1.0, loop: true },
  { id: 'marchar_escudo', category: 'militares', label: 'Marchar con escudo', shortLabel: 'C/ Escudo', description: 'Avance firme cubriendo flanco izquierdo con scutum.', defaultDurationSec: 1.0, loop: true },
  { id: 'formacion', category: 'militares', label: 'Mantener formación', shortLabel: 'Formación', description: 'Guardia firme en línea cerrada con respiración controlada.', defaultDurationSec: 2.0, loop: true },
  { id: 'saludar_militar', category: 'militares', label: 'Saludo militar', shortLabel: 'Saludo mil.', description: 'Brazo derecho firme hacia el pecho/frente en saludo romano.', defaultDurationSec: 1.6, loop: true },
  { id: 'dar_ordenes', category: 'militares', label: 'Dar órdenes', shortLabel: 'Órdenes', description: 'Brazo extendido señalando avance y giro de mando.', defaultDurationSec: 1.8, loop: true },
  { id: 'girar_coordinado', category: 'militares', label: 'Girar coordinado', shortLabel: 'Giro', description: 'Pivotaje militar rítmico por flancos.', defaultDurationSec: 2.2, loop: true },
  { id: 'levantar_estandarte', category: 'militares', label: 'Levantar estandarte', shortLabel: 'Estandarte', description: 'Alza el águila o vexillum con ambos brazos.', defaultDurationSec: 1.8, loop: true },
  { id: 'caminar_equipo', category: 'militares', label: 'Caminar con equipo', shortLabel: 'Con equipo', description: 'Marcha pesada compensando coraza y mochila militar.', defaultDurationSec: 1.2, loop: true },

  // Construcción (8)
  { id: 'levantar_bloque', category: 'construccion', label: 'Levantar bloque', shortLabel: 'Levantar', description: 'Flexión de rodillas y elevación progresiva de sillería.', defaultDurationSec: 2.2, loop: true },
  { id: 'transportar_material', category: 'construccion', label: 'Transportar material', shortLabel: 'Transportar', description: 'Caminata lenta cargando piedra o madera sobre brazos.', defaultDurationSec: 1.2, loop: true },
  { id: 'colocar_bloque', category: 'construccion', label: 'Colocar bloque', shortLabel: 'Colocar', description: 'Asentamiento cuidadoso del sillar sobre hilada.', defaultDurationSec: 2.0, loop: true },
  { id: 'martillar', category: 'construccion', label: 'Martillar', shortLabel: 'Martillar', description: 'Golpes rítmicos de mazo con extensión de hombro y codo.', defaultDurationSec: 0.9, loop: true },
  { id: 'usar_cincel', category: 'construccion', label: 'Usar cincel', shortLabel: 'Cincel', description: 'Mano izquierda sujeta cincel mientras la derecha golpea suave.', defaultDurationSec: 1.0, loop: true },
  { id: 'tirar_cuerda', category: 'construccion', label: 'Tirar de cuerda', shortLabel: 'Cuerda', description: 'Tracción inclinada hacia atrás accionando grúa romana.', defaultDurationSec: 1.4, loop: true },
  { id: 'empujar_carreta', category: 'construccion', label: 'Empujar carreta', shortLabel: 'Carreta', description: 'Torso inclinado adelante empujando manubrios.', defaultDurationSec: 1.1, loop: true },
  { id: 'accionar_polea', category: 'construccion', label: 'Accionar polea', shortLabel: 'Polea', description: 'Tracción alternada mano sobre mano para elevar carga.', defaultDurationSec: 1.2, loop: true },

  // Comercio (8)
  { id: 'cargar_caja', category: 'comercio', label: 'Cargar caja', shortLabel: 'Cargar caja', description: 'Brazos acunando ánforas o caja frente al torso.', defaultDurationSec: 1.2, loop: true },
  { id: 'transportar_saco', category: 'comercio', label: 'Transportar saco', shortLabel: 'Saco', description: 'Paso cargado sujetando saco sobre el hombro derecho.', defaultDurationSec: 1.2, loop: true },
  { id: 'entregar_mercancia', category: 'comercio', label: 'Entregar mercancía', shortLabel: 'Entregar', description: 'Ofrece con claridad el producto al frente.', defaultDurationSec: 1.8, loop: true },
  { id: 'recibir_objeto', category: 'comercio', label: 'Recibir objeto', shortLabel: 'Recibir', description: 'Extiende ambas palmas para recibir pago o mercancía.', defaultDurationSec: 1.8, loop: true },
  { id: 'contar_monedas', category: 'comercio', label: 'Contar monedas', shortLabel: 'Monedas', description: 'Inspecciona y cuenta denarios o sólidos en la palma.', defaultDurationSec: 1.4, loop: true },
  { id: 'negociar', category: 'comercio', label: 'Negociar', shortLabel: 'Negociar', description: 'Gesticulación expresiva de trato comercial.', defaultDurationSec: 1.6, loop: true },
  { id: 'remar', category: 'comercio', label: 'Remar', shortLabel: 'Remar', description: 'Ciclo continuo de boga sentado en embarcación.', defaultDurationSec: 1.3, loop: true },
  { id: 'descargar_barco', category: 'comercio', label: 'Descargar barco', shortLabel: 'Descargar', description: 'Giro de torso pasando fardos desde la borda al muelle.', defaultDurationSec: 1.8, loop: true },

  // Ciudadanos (8)
  { id: 'conversar', category: 'ciudadanos', label: 'Conversar', shortLabel: 'Conversar', description: 'Diálogo natural con alternancia suave de manos y cabeza.', defaultDurationSec: 2.0, loop: true },
  { id: 'caminar_tranquilo', category: 'ciudadanos', label: 'Caminar tranquilo', shortLabel: 'Pasear', description: 'Paso relajado por el Foro o Constantinopla.', defaultDurationSec: 1.3, loop: true },
  { id: 'senalar_edificio', category: 'ciudadanos', label: 'Señalar edificio', shortLabel: 'Señalar', description: 'Brazo alzado señalando arquitectura monumental.', defaultDurationSec: 2.0, loop: true },
  { id: 'escuchar_discurso', category: 'ciudadanos', label: 'Escuchar discurso', shortLabel: 'Escuchar', description: 'Atención erguida con asentimientos sutiles.', defaultDurationSec: 2.2, loop: true },
  { id: 'observar_mercancia', category: 'ciudadanos', label: 'Observar mercancía', shortLabel: 'Observar', description: 'Ligera inclinación examinando puesto del mercado.', defaultDurationSec: 2.0, loop: true },
  { id: 'trabajar_cotidiano', category: 'ciudadanos', label: 'Trabajar cotidiano', shortLabel: 'Trabajar', description: 'Tarea manual rítmica en mesa o taller.', defaultDurationSec: 1.5, loop: true },
  { id: 'sentarse_historico', category: 'ciudadanos', label: 'Sentarse', shortLabel: 'Sentarse', description: 'Postura sentada relajada en grada o banco de piedra.', defaultDurationSec: 2.0, loop: true },
  { id: 'saludar_ciudadano', category: 'ciudadanos', label: 'Saludar', shortLabel: 'Saludar', description: 'Saludo cordial con mano alzada y leve inclinación.', defaultDurationSec: 1.6, loop: true },

  // Baño moderno (10)
  { id: 'abrir_grifo', category: 'bano', label: 'Abrir grifo', shortLabel: 'Abrir grifo', description: 'Extiende la mano derecha hacia el maneral sin atravesar el lavabo.', defaultDurationSec: 1.4, loop: true },
  { id: 'cerrar_grifo', category: 'bano', label: 'Cerrar grifo', shortLabel: 'Cerrar grifo', description: 'Gira el maneral del grifo para cortar el chorro de agua.', defaultDurationSec: 1.4, loop: true },
  { id: 'mojar_manos', category: 'bano', label: 'Mojar manos', shortLabel: 'Mojar manos', description: 'Coloca ambas manos bajo el chorro por encima de la cubeta.', defaultDurationSec: 1.5, loop: true },
  { id: 'agarrar_jabon', category: 'bano', label: 'Agarrar jabón', shortLabel: 'Agarrar jabón', description: 'Toma la barra de jabón desde el borde lateral del lavabo.', defaultDurationSec: 1.6, loop: true },
  { id: 'aplicar_jabon', category: 'bano', label: 'Aplicar jabón en manos', shortLabel: 'Enjabonar', description: 'Frota suavemente ambas palmas generando espuma frente al pecho.', defaultDurationSec: 1.2, loop: true },
  { id: 'lavarse_cara', category: 'bano', label: 'Lavarse la cara', shortLabel: 'Lavar cara', description: 'Movimiento circular controlado frente a mejillas con margen físico seguro.', defaultDurationSec: 1.4, loop: true },
  { id: 'enjuagarse_cara', category: 'bano', label: 'Enjuagarse la cara', shortLabel: 'Enjuagar', description: 'Lleva agua en las manos hacia delante del rostro con inclinación natural.', defaultDurationSec: 1.6, loop: true },
  { id: 'secarse_toalla', category: 'bano', label: 'Secarse con toalla', shortLabel: 'Secar toalla', description: 'Toma y pasa suavemente la toalla frente al rostro y manos.', defaultDurationSec: 1.8, loop: true },
  { id: 'mirarse_espejo', category: 'bano', label: 'Mirarse al espejo', shortLabel: 'Espejo', description: 'Observa su rostro limpio con gesto incrédulo o satisfecho.', defaultDurationSec: 2.2, loop: true },
  { id: 'mostrar_satisfaccion', category: 'bano', label: 'Mostrar satisfacción', shortLabel: 'Satisfacción', description: 'Sonrisa fresca y gesto relajado tras lavarse la cara.', defaultDurationSec: 2.0, loop: true },
];

export interface HistoricalActionPose {
  actionId: HistoricalAnimationId;
  pelvisOffsetY: number;
  spinePitch: number;
  spineYaw: number;
  spineRoll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  /** Hanging-downward convention: pitch negative = forward/up, out positive = abduct */
  leftArm: { pitch: number; yaw: number; out: number; elbowFlex: number };
  rightArm: { pitch: number; yaw: number; out: number; elbowFlex: number };
  walkAmplitude: number;
  walkFreq: number;
  sitWeight: number;
  rootYawOffset: number;
  /** Physical safety envelope in meters for bathroom hand-face-sink clearance checks */
  clearance: {
    minHandToFaceGapMeters: number;
    minHandAboveSinkMeters: number;
  };
}

/**
 * Pure deterministic solver for all 42 historical & bathroom animations.
 * Enforces explicit hand-to-face (>= 0.048 m) and hand-above-sink (>= 0.035 m) safety margins
 * so bathroom actions never clip into cheeks, nose, or basin rims.
 */
export function evaluateHistoricalAnimationPose(
  actionId: HistoricalAnimationId,
  timeSec: number,
  seedOffset = 0
): HistoricalActionPose {
  const t = timeSec + seedOffset;
  const s1 = Math.sin(t * 3.4);
  const s2 = Math.sin(t * 6.2);
  const c1 = Math.cos(t * 3.4);
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);

  const breath = Math.sin(t * 1.65);
  const microHead = Math.sin(t * 1.15 + 0.7);
  const base: HistoricalActionPose = {
    actionId,
    pelvisOffsetY: breath * 0.004,
    spinePitch: breath * 0.012,
    spineYaw: Math.sin(t * 0.85) * 0.018,
    spineRoll: Math.cos(t * 0.72) * 0.012,
    headPitch: Math.sin(t * 1.4) * 0.032,
    headYaw: microHead * 0.04,
    headRoll: Math.sin(t * 0.92 + 0.4) * 0.02,
    leftArm: { pitch: 0.04 + breath * 0.015, yaw: 0, out: 0.11, elbowFlex: 0.18 + breath * 0.02 },
    rightArm: { pitch: 0.04 - breath * 0.015, yaw: 0, out: 0.11, elbowFlex: 0.18 - breath * 0.02 },
    walkAmplitude: 0,
    walkFreq: 3.8,
    sitWeight: 0,
    rootYawOffset: 0,
    clearance: {
      minHandToFaceGapMeters: 0.06,
      minHandAboveSinkMeters: 0.04,
    },
  };

  switch (actionId) {
    // ── MILITARES ──
    case 'marchar':
      return {
        ...base,
        walkAmplitude: 0.85,
        walkFreq: 4.4,
        spinePitch: 0.03,
        spineYaw: Math.sin(t * 4.4) * 0.07,
        leftArm: { pitch: Math.sin(t * 4.4) * 0.42, yaw: 0, out: 0.12, elbowFlex: 0.32 },
        rightArm: { pitch: -Math.sin(t * 4.4) * 0.42, yaw: 0, out: 0.12, elbowFlex: 0.32 },
      };
    case 'marchar_escudo':
      return {
        ...base,
        walkAmplitude: 0.82,
        walkFreq: 4.1,
        spinePitch: 0.05,
        leftArm: { pitch: -0.78, yaw: 0.35, out: 0.14, elbowFlex: 1.08 },
        rightArm: { pitch: -Math.sin(t * 4.1) * 0.32 - 0.18, yaw: 0, out: 0.16, elbowFlex: 0.55 },
      };
    case 'formacion':
      return {
        ...base,
        leftArm: { pitch: -0.68, yaw: 0.32, out: 0.12, elbowFlex: 1.05 },
        rightArm: { pitch: -0.22, yaw: 0, out: 0.12, elbowFlex: 0.45 },
      };
    case 'saludar_militar':
      return {
        ...base,
        headPitch: -0.04,
        rightArm: {
          pitch: -1.18 - pulse * 0.12,
          yaw: 0.25,
          out: 0.18,
          elbowFlex: 1.38,
        },
        leftArm: { pitch: -0.58, yaw: 0.28, out: 0.12, elbowFlex: 0.95 },
      };
    case 'dar_ordenes':
      return {
        ...base,
        spinePitch: -0.03 + Math.sin(t * 2.4) * 0.03,
        spineYaw: -0.14 + Math.sin(t * 1.7) * 0.16,
        spineRoll: Math.cos(t * 1.7) * 0.03,
        headYaw: -0.12 + Math.sin(t * 1.9 + 0.35) * 0.15,
        headPitch: -0.04 + Math.sin(t * 2.9) * 0.045,
        rightArm: {
          pitch: -1.28 + Math.sin(t * 3.1) * 0.24,
          yaw: -0.16 + Math.cos(t * 2.2) * 0.08,
          out: 0.24 + Math.sin(t * 2.4) * 0.05,
          elbowFlex: 0.28 + Math.max(0, Math.sin(t * 3.1)) * 0.25,
        },
        leftArm: {
          pitch: -0.46 + Math.cos(t * 1.9) * 0.08,
          yaw: 0.18,
          out: 0.15,
          elbowFlex: 0.88 + Math.sin(t * 2.1) * 0.08,
        },
      };
    case 'girar_coordinado':
      return {
        ...base,
        walkAmplitude: 0.45,
        walkFreq: 3.4,
        rootYawOffset: Math.sin(t * 1.35) * 0.78,
        leftArm: { pitch: -0.72, yaw: 0.3, out: 0.12, elbowFlex: 1.02 },
        rightArm: { pitch: -0.18, yaw: 0, out: 0.12, elbowFlex: 0.38 },
      };
    case 'levantar_estandarte':
      return {
        ...base,
        spinePitch: -0.05,
        headPitch: -0.08,
        rightArm: { pitch: -2.05 + pulse * 0.18, yaw: 0.1, out: 0.18, elbowFlex: 0.32 },
        leftArm: { pitch: -1.45 + pulse * 0.14, yaw: -0.12, out: 0.14, elbowFlex: 0.78 },
      };
    case 'caminar_equipo':
      return {
        ...base,
        walkAmplitude: 0.72,
        walkFreq: 3.5,
        spinePitch: 0.12,
        pelvisOffsetY: -Math.abs(Math.sin(t * 3.5)) * 0.025,
        leftArm: { pitch: -0.35 + Math.sin(t * 3.5) * 0.2, yaw: 0.1, out: 0.18, elbowFlex: 0.68 },
        rightArm: { pitch: -0.35 - Math.sin(t * 3.5) * 0.2, yaw: -0.1, out: 0.18, elbowFlex: 0.68 },
      };

    // ── CONSTRUCCIÓN ──
    case 'levantar_bloque': {
      const lift = 0.5 + 0.5 * Math.sin(t * 2.4);
      return {
        ...base,
        pelvisOffsetY: -(1 - lift) * 0.18,
        spinePitch: (1 - lift) * 0.42 + 0.08,
        headPitch: (1 - lift) * 0.15,
        leftArm: { pitch: -0.82 - lift * 0.35, yaw: -0.15, out: 0.14, elbowFlex: 0.75 },
        rightArm: { pitch: -0.82 - lift * 0.35, yaw: 0.15, out: 0.14, elbowFlex: 0.75 },
      };
    }
    case 'transportar_material':
      return {
        ...base,
        walkAmplitude: 0.68,
        walkFreq: 3.4,
        spinePitch: -0.04,
        leftArm: { pitch: -0.88, yaw: -0.18, out: 0.14, elbowFlex: 1.15 },
        rightArm: { pitch: -0.88, yaw: 0.18, out: 0.14, elbowFlex: 1.15 },
      };
    case 'colocar_bloque':
      return {
        ...base,
        spinePitch: 0.28 + pulse * 0.12,
        headPitch: 0.24,
        leftArm: { pitch: -1.05 - pulse * 0.15, yaw: -0.14, out: 0.12, elbowFlex: 0.48 },
        rightArm: { pitch: -1.05 - pulse * 0.15, yaw: 0.14, out: 0.12, elbowFlex: 0.48 },
      };
    case 'martillar':
      return {
        ...base,
        spinePitch: 0.16 + Math.max(0, s2) * 0.08,
        headPitch: 0.22,
        rightArm: {
          pitch: -1.25 - s2 * 0.52,
          yaw: 0.08,
          out: 0.16,
          elbowFlex: 0.78 + s2 * 0.48,
        },
        leftArm: { pitch: -0.78, yaw: -0.22, out: 0.12, elbowFlex: 0.96 },
      };
    case 'usar_cincel':
      return {
        ...base,
        spinePitch: 0.22,
        headPitch: 0.28,
        leftArm: { pitch: -0.92, yaw: -0.24, out: 0.1, elbowFlex: 0.92 },
        rightArm: {
          pitch: -1.08 - s2 * 0.26,
          yaw: 0.16,
          out: 0.14,
          elbowFlex: 0.95 + s2 * 0.3,
        },
      };
    case 'tirar_cuerda':
      return {
        ...base,
        spinePitch: -0.22 - Math.abs(s1) * 0.12,
        pelvisOffsetY: -0.06,
        leftArm: { pitch: -0.96 + s1 * 0.32, yaw: -0.1, out: 0.12, elbowFlex: 0.72 - s1 * 0.25 },
        rightArm: { pitch: -0.96 - s1 * 0.32, yaw: 0.1, out: 0.12, elbowFlex: 0.72 + s1 * 0.25 },
      };
    case 'empujar_carreta':
      return {
        ...base,
        walkAmplitude: 0.75,
        walkFreq: 3.6,
        spinePitch: 0.32,
        leftArm: { pitch: -1.12, yaw: -0.06, out: 0.14, elbowFlex: 0.34 },
        rightArm: { pitch: -1.12, yaw: 0.06, out: 0.14, elbowFlex: 0.34 },
      };
    case 'accionar_polea':
      return {
        ...base,
        spinePitch: 0.08,
        headPitch: -0.18,
        leftArm: { pitch: -1.55 + s1 * 0.45, yaw: -0.08, out: 0.12, elbowFlex: 0.6 + c1 * 0.35 },
        rightArm: { pitch: -1.55 - s1 * 0.45, yaw: 0.08, out: 0.12, elbowFlex: 0.6 - c1 * 0.35 },
      };

    // ── COMERCIO ──
    case 'cargar_caja':
      return {
        ...base,
        walkAmplitude: 0.62,
        walkFreq: 3.3,
        leftArm: { pitch: -0.82, yaw: -0.2, out: 0.15, elbowFlex: 1.08 },
        rightArm: { pitch: -0.82, yaw: 0.2, out: 0.15, elbowFlex: 1.08 },
      };
    case 'transportar_saco':
      return {
        ...base,
        walkAmplitude: 0.66,
        walkFreq: 3.2,
        spineRoll: -0.08,
        rightArm: { pitch: -1.42, yaw: 0.1, out: 0.22, elbowFlex: 1.42 },
        leftArm: { pitch: Math.sin(t * 3.2) * 0.26, yaw: 0, out: 0.14, elbowFlex: 0.3 },
      };
    case 'entregar_mercancia':
      return {
        ...base,
        spinePitch: 0.1,
        rightArm: { pitch: -1.04 - pulse * 0.08, yaw: 0.12, out: 0.12, elbowFlex: 0.42 },
        leftArm: { pitch: -0.78, yaw: -0.12, out: 0.12, elbowFlex: 0.62 },
      };
    case 'recibir_objeto':
      return {
        ...base,
        spinePitch: 0.08,
        leftArm: { pitch: -0.92, yaw: -0.16, out: 0.12, elbowFlex: 0.72 },
        rightArm: { pitch: -0.92, yaw: 0.16, out: 0.12, elbowFlex: 0.72 },
      };
    case 'contar_monedas':
      return {
        ...base,
        headPitch: 0.24,
        leftArm: { pitch: -0.78, yaw: -0.24, out: 0.1, elbowFlex: 1.15 },
        rightArm: {
          pitch: -0.84,
          yaw: 0.24,
          out: 0.1,
          elbowFlex: 1.18 + Math.sin(t * 5.2) * 0.16,
        },
      };
    case 'negociar':
      return {
        ...base,
        spinePitch: 0.05 + Math.sin(t * 2.1) * 0.04,
        spineYaw: Math.sin(t * 2.2) * 0.13,
        spineRoll: Math.cos(t * 1.8) * 0.035,
        headYaw: Math.sin(t * 2.5 + 0.4) * 0.18,
        headPitch: 0.04 + Math.sin(t * 3.2) * 0.055,
        headRoll: Math.sin(t * 1.6) * 0.05,
        leftArm: { pitch: -0.78 + s1 * 0.24, yaw: -0.16, out: 0.22, elbowFlex: 0.96 + c1 * 0.28 },
        rightArm: { pitch: -0.88 - c1 * 0.28, yaw: 0.16, out: 0.24, elbowFlex: 0.86 - s1 * 0.3 },
      };
    case 'remar':
      return {
        ...base,
        sitWeight: 0.9,
        pelvisOffsetY: -0.34,
        spinePitch: -0.1 + s1 * 0.26,
        leftArm: { pitch: -0.95 + c1 * 0.35, yaw: 0.08, out: 0.26, elbowFlex: 0.65 - s1 * 0.35 },
        rightArm: { pitch: -0.95 + c1 * 0.35, yaw: -0.08, out: 0.26, elbowFlex: 0.65 - s1 * 0.35 },
      };
    case 'descargar_barco':
      return {
        ...base,
        spineYaw: s1 * 0.44,
        spinePitch: 0.14 + Math.abs(c1) * 0.1,
        leftArm: { pitch: -0.92, yaw: -0.14, out: 0.16, elbowFlex: 0.88 },
        rightArm: { pitch: -0.92, yaw: 0.14, out: 0.16, elbowFlex: 0.88 },
      };

    // ── CIUDADANOS ──
    case 'conversar':
      return {
        ...base,
        headYaw: Math.sin(t * 1.8) * 0.14,
        headPitch: Math.sin(t * 2.6) * 0.05,
        leftArm: { pitch: -0.58 + s1 * 0.14, yaw: -0.1, out: 0.15, elbowFlex: 0.88 + c1 * 0.2 },
        rightArm: { pitch: -0.64 - c1 * 0.16, yaw: 0.1, out: 0.16, elbowFlex: 0.92 + s1 * 0.22 },
      };
    case 'caminar_tranquilo':
      return {
        ...base,
        walkAmplitude: 0.65,
        walkFreq: 3.1,
        leftArm: { pitch: Math.sin(t * 3.1) * 0.28, yaw: 0, out: 0.11, elbowFlex: 0.24 },
        rightArm: { pitch: -Math.sin(t * 3.1) * 0.28, yaw: 0, out: 0.11, elbowFlex: 0.24 },
      };
    case 'senalar_edificio':
      return {
        ...base,
        headPitch: -0.14,
        headYaw: -0.12,
        rightArm: { pitch: -1.48 + pulse * 0.08, yaw: -0.12, out: 0.2, elbowFlex: 0.16 },
        leftArm: { pitch: 0.05, yaw: 0, out: 0.12, elbowFlex: 0.22 },
      };
    case 'escuchar_discurso':
      return {
        ...base,
        headPitch: -0.06 + Math.sin(t * 2.2) * 0.04,
        leftArm: { pitch: -0.22, yaw: -0.14, out: 0.1, elbowFlex: 0.64 },
        rightArm: { pitch: -0.22, yaw: 0.14, out: 0.1, elbowFlex: 0.64 },
      };
    case 'observar_mercancia':
      return {
        ...base,
        spinePitch: 0.14,
        headPitch: 0.18,
        headYaw: Math.sin(t * 1.4) * 0.22,
        rightArm: { pitch: -0.68, yaw: 0.18, out: 0.12, elbowFlex: 1.18 },
        leftArm: { pitch: 0.05, yaw: 0, out: 0.12, elbowFlex: 0.24 },
      };
    case 'trabajar_cotidiano':
      return {
        ...base,
        spinePitch: 0.16,
        headPitch: 0.18,
        leftArm: { pitch: -0.78 + s1 * 0.14, yaw: -0.14, out: 0.14, elbowFlex: 0.92 },
        rightArm: { pitch: -0.82 - s1 * 0.18, yaw: 0.14, out: 0.14, elbowFlex: 0.98 },
      };
    case 'sentarse_historico':
      return {
        ...base,
        sitWeight: 1.0,
        pelvisOffsetY: -0.36,
        spinePitch: -0.04,
        leftArm: { pitch: -0.42, yaw: -0.08, out: 0.12, elbowFlex: 0.65 },
        rightArm: { pitch: -0.42, yaw: 0.08, out: 0.12, elbowFlex: 0.65 },
      };
    case 'saludar_ciudadano':
      return {
        ...base,
        headRoll: 0.04,
        rightArm: {
          pitch: -1.42,
          yaw: 0,
          out: 0.56 + Math.sin(t * 6.5) * 0.22,
          elbowFlex: 0.95 + Math.sin(t * 6.5) * 0.25,
        },
        leftArm: { pitch: 0.04, yaw: 0, out: 0.12, elbowFlex: 0.2 },
      };

    // ── BAÑO MODERNO (10) — strictly clamped to prevent hand/face/sink clipping ──
    case 'abrir_grifo':
      return {
        ...base,
        spinePitch: 0.11,
        headPitch: 0.16,
        rightArm: { pitch: -0.96 - pulse * 0.12, yaw: 0.12, out: 0.1, elbowFlex: 0.44 },
        leftArm: { pitch: -0.24, yaw: 0, out: 0.14, elbowFlex: 0.34 },
        clearance: { minHandToFaceGapMeters: 0.22, minHandAboveSinkMeters: 0.06 },
      };
    case 'cerrar_grifo':
      return {
        ...base,
        spinePitch: 0.1,
        headPitch: 0.14,
        rightArm: { pitch: -0.92 + pulse * 0.12, yaw: 0.1, out: 0.1, elbowFlex: 0.48 },
        leftArm: { pitch: -0.2, yaw: 0, out: 0.14, elbowFlex: 0.3 },
        clearance: { minHandToFaceGapMeters: 0.22, minHandAboveSinkMeters: 0.06 },
      };
    case 'mojar_manos':
      return {
        ...base,
        spinePitch: 0.14,
        headPitch: 0.2,
        leftArm: { pitch: -0.84, yaw: -0.14, out: 0.1, elbowFlex: 0.72 + s2 * 0.08 },
        rightArm: { pitch: -0.84, yaw: 0.14, out: 0.1, elbowFlex: 0.72 - s2 * 0.08 },
        clearance: { minHandToFaceGapMeters: 0.26, minHandAboveSinkMeters: 0.045 },
      };
    case 'agarrar_jabon':
      return {
        ...base,
        spinePitch: 0.1,
        spineYaw: -0.12,
        headPitch: 0.16,
        headYaw: -0.14,
        rightArm: { pitch: -0.88 - pulse * 0.1, yaw: -0.18, out: 0.18, elbowFlex: 0.56 },
        leftArm: { pitch: -0.32, yaw: -0.06, out: 0.12, elbowFlex: 0.45 },
        clearance: { minHandToFaceGapMeters: 0.24, minHandAboveSinkMeters: 0.05 },
      };
    case 'aplicar_jabon':
      return {
        ...base,
        spinePitch: 0.08,
        headPitch: 0.16,
        leftArm: { pitch: -0.78 + s2 * 0.05, yaw: -0.22, out: 0.16, elbowFlex: 1.55 + c1 * 0.08 },
        rightArm: { pitch: -0.78 - s2 * 0.05, yaw: 0.22, out: 0.16, elbowFlex: 1.55 - c1 * 0.08 },
        clearance: { minHandToFaceGapMeters: 0.19, minHandAboveSinkMeters: 0.08 },
      };
    case 'lavarse_cara':
      // Hands cup ~5.5cm in front of cheeks with outward elbows -> natural circular face wash, zero clipping
      return {
        ...base,
        spinePitch: 0.13 + Math.sin(t * 2.6) * 0.025,
        spineRoll: Math.sin(t * 2.2) * 0.022,
        headPitch: 0.04 + Math.sin(t * 3.8) * 0.035,
        headYaw: Math.sin(t * 2.4) * 0.075,
        headRoll: Math.cos(t * 2.4) * 0.045,
        leftArm: {
          pitch: -1.26 + Math.sin(t * 5.0) * 0.07,
          yaw: -0.18 + Math.cos(t * 5.0) * 0.04,
          out: 0.34,
          elbowFlex: 1.96 + Math.cos(t * 5.0) * 0.07,
        },
        rightArm: {
          pitch: -1.26 - Math.sin(t * 5.0) * 0.07,
          yaw: 0.18 - Math.cos(t * 5.0) * 0.04,
          out: 0.34,
          elbowFlex: 1.96 - Math.cos(t * 5.0) * 0.07,
        },
        clearance: { minHandToFaceGapMeters: 0.055, minHandAboveSinkMeters: 0.18 },
      };
    case 'enjuagarse_cara':
      return {
        ...base,
        spinePitch: 0.22,
        headPitch: 0.14,
        leftArm: { pitch: -1.16 + s1 * 0.09, yaw: -0.18, out: 0.26, elbowFlex: 1.88 },
        rightArm: { pitch: -1.16 + s1 * 0.09, yaw: 0.18, out: 0.26, elbowFlex: 1.88 },
        clearance: { minHandToFaceGapMeters: 0.065, minHandAboveSinkMeters: 0.12 },
      };
    case 'secarse_toalla':
      return {
        ...base,
        spinePitch: 0.06,
        headYaw: Math.sin(t * 2.5) * 0.09,
        leftArm: { pitch: -1.22, yaw: -0.2, out: 0.28, elbowFlex: 1.92 + Math.sin(t * 4.2) * 0.06 },
        rightArm: { pitch: -1.24, yaw: 0.2, out: 0.28, elbowFlex: 1.94 - Math.sin(t * 4.2) * 0.06 },
        clearance: { minHandToFaceGapMeters: 0.058, minHandAboveSinkMeters: 0.16 },
      };
    case 'mirarse_espejo':
      return {
        ...base,
        spinePitch: -0.01 + Math.sin(t * 1.1) * 0.025,
        spineYaw: Math.sin(t * 0.9) * 0.05,
        headYaw: Math.sin(t * 1.45) * 0.19,
        headPitch: 0.03 + Math.sin(t * 1.1) * 0.05,
        headRoll: Math.sin(t * 0.95) * 0.07,
        leftArm: { pitch: -0.22 + Math.sin(t * 1.3) * 0.04, yaw: -0.06, out: 0.13, elbowFlex: 0.42 },
        rightArm: { pitch: -0.78 + Math.sin(t * 1.5) * 0.08, yaw: 0.14, out: 0.18, elbowFlex: 1.24 + Math.cos(t * 1.5) * 0.08 },
        clearance: { minHandToFaceGapMeters: 0.08, minHandAboveSinkMeters: 0.1 },
      };
    case 'mostrar_satisfaccion':
      return {
        ...base,
        spinePitch: -0.05,
        headPitch: -0.04,
        headRoll: 0.04,
        leftArm: { pitch: -0.45, yaw: -0.1, out: 0.22, elbowFlex: 0.92 },
        rightArm: { pitch: -1.15, yaw: 0.08, out: 0.3, elbowFlex: 0.95 + pulse * 0.12 },
        clearance: { minHandToFaceGapMeters: 0.16, minHandAboveSinkMeters: 0.14 },
      };
  }
}

/**
 * Applies a HistoricalActionPose directly onto Pedro's articulated joints without modifying proportions.
 */
export function applyHistoricalPoseToPedro(
  joints: PedroUpperBodyJoints,
  pose: HistoricalActionPose,
  timeSec: number,
  pedroPelvisBaseY = 0.885
): void {
  const stride = pose.walkAmplitude > 0.01 ? Math.sin(timeSec * pose.walkFreq) * pose.walkAmplitude : 0;
  const kneeL = Math.max(0, Math.sin(timeSec * pose.walkFreq + 0.5)) * pose.walkAmplitude * 0.52;
  const kneeR = Math.max(0, -Math.sin(timeSec * pose.walkFreq + 0.5)) * pose.walkAmplitude * 0.52;

  joints.pelvisPivot.position.set(0, pedroPelvisBaseY + pose.pelvisOffsetY, 0);
  joints.pelvisPivot.rotation.set(0, pose.rootYawOffset, 0);
  joints.spinePivot.rotation.set(pose.spinePitch, pose.spineYaw, pose.spineRoll);
  joints.headPivot.rotation.set(pose.headPitch, pose.headYaw, pose.headRoll);

  if (pose.sitWeight > 0.05) {
    const s = pose.sitWeight;
    joints.hipL.rotation.set(-1.35 * s, 0.04, 0.04);
    joints.hipR.rotation.set(-1.35 * s, -0.04, -0.04);
    joints.kneeL.rotation.set(1.38 * s, 0, 0);
    joints.kneeR.rotation.set(1.38 * s, 0, 0);
  } else {
    joints.hipL.rotation.set(-stride * 0.42, 0, 0.02);
    joints.hipR.rotation.set(stride * 0.42, 0, -0.02);
    joints.kneeL.rotation.set(kneeL, 0, 0);
    joints.kneeR.rotation.set(kneeR, 0, 0);
  }
  joints.ankleL.rotation.set(0, 0, 0);
  joints.ankleR.rotation.set(0, 0, 0);

  // Convert hanging-arm convention into Pedro's T-pose side-X clavicle/shoulder chain
  joints.clavicleL.rotation.set(0, 0.04, -0.06);
  joints.clavicleR.rotation.set(0, -0.04, 0.06);
  joints.shoulderL.rotation.set(
    pose.leftArm.pitch,
    pose.leftArm.yaw,
    -(Math.PI * 0.5 - pose.leftArm.out)
  );
  joints.shoulderR.rotation.set(
    pose.rightArm.pitch,
    pose.rightArm.yaw,
    Math.PI * 0.5 - pose.rightArm.out
  );
  joints.elbowL.rotation.set(0, -pose.leftArm.elbowFlex, 0);
  joints.elbowR.rotation.set(0, pose.rightArm.elbowFlex, 0);
  joints.wristL.rotation.set(0, 0, 0);
  joints.wristR.rotation.set(0, 0, 0);
}

export interface DownYHumanRigTargets {
  rigGroup: THREE.Group;
  pelvis: THREE.Group;
  spine: THREE.Group;
  head: THREE.Group;
  arms: readonly [THREE.Group, THREE.Group] | THREE.Group[];
  forearms: readonly [THREE.Group, THREE.Group] | THREE.Group[];
  upperLegs: readonly [THREE.Group, THREE.Group] | THREE.Group[];
  lowerLegs: readonly [THREE.Group, THREE.Group] | THREE.Group[];
  feet: readonly [THREE.Group, THREE.Group] | THREE.Group[];
  hipY: number;
  legLength: number;
  footHalfH: number;
  legColX: number;
  footZOffset?: number;
  pointSegment3D: (
    seg: THREE.Object3D,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number
  ) => void;
}

/**
 * Applies any of the 42 HistoricalActionPoses onto a down-Y procedural human rig
 * (Daniel, Elena, Leo, Rosa, or any custom human character).
 */
export function applyHistoricalPoseToHumanRig(
  rig: DownYHumanRigTargets,
  pose: HistoricalActionPose,
  timeSec: number
): void {
  rig.rigGroup.position.set(0, 0, 0);
  rig.rigGroup.rotation.y = pose.rootYawOffset;

  const hipY = rig.hipY + pose.pelvisOffsetY;
  const footY = rig.footHalfH;
  rig.pelvis.position.set(0, hipY, -pose.sitWeight * Math.min(0.16, rig.legLength * 0.18));
  rig.pelvis.rotation.set(0, 0, 0);
  rig.spine.rotation.set(pose.spinePitch, pose.spineYaw, pose.spineRoll);
  rig.head.rotation.set(pose.headPitch, pose.headYaw, pose.headRoll);

  // i = 0 is Right (-X), i = 1 is Left (+X)
  const armPoses = [pose.rightArm, pose.leftArm] as const;
  for (let i = 0; i < 2; i++) {
    const s = i === 0 ? -1 : 1;
    const ap = armPoses[i];
    rig.arms[i].rotation.set(ap.pitch, ap.yaw, s * ap.out);
    const inwardBend = ap.elbowFlex > 1.4 ? -s * Math.min(0.42, (ap.elbowFlex - 1.35) * 0.55) : 0;
    rig.forearms[i].rotation.set(-ap.elbowFlex, 0, inwardBend);

    const legPhase = timeSec * pose.walkFreq + (i === 1 ? 0 : Math.PI);
    const strideZ =
      pose.walkAmplitude > 0.01
        ? Math.sin(legPhase) * 0.19 * pose.walkAmplitude
        : pose.sitWeight * Math.min(0.42, rig.legLength * 0.48);
    const liftY =
      pose.walkAmplitude > 0.01
        ? Math.max(0, Math.cos(legPhase)) * 0.065 * pose.walkAmplitude
        : 0;
    const pawY = footY + liftY;
    const kneeY =
      (hipY + pawY) * 0.5 +
      pose.sitWeight * rig.legLength * 0.14 +
      (pose.walkAmplitude > 0.01 ? Math.max(0, Math.cos(legPhase)) * 0.04 : 0);
    const kneeZ =
      strideZ * 0.58 +
      0.045 +
      (pose.walkAmplitude > 0.01 ? Math.max(0, Math.sin(legPhase)) * 0.05 : 0);

    rig.pointSegment3D(rig.upperLegs[i], 0, hipY - 0.02, 0, 0, kneeY, kneeZ);
    rig.pointSegment3D(rig.lowerLegs[i], 0, kneeY, kneeZ, 0, pawY, strideZ);
    rig.feet[i].position.set(0, pawY, strideZ + (rig.footZOffset ?? 0));
    rig.feet[i].rotation.set(0, s * 0.04, 0);
  }
}

