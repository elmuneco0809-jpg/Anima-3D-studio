/**
 * «PLÁTICA ANTES DE ENTRAR» — producción de HUMAN PRESENCE 2.1 (Elena y Daniel, ~50–60 s).
 *
 * Exterior cálido junto a la entrada de «La Aurora». Daniel espera nervioso (teléfono, ropa, suspiro); Elena
 * llega tranquila y sonriente. Conversación íntima con humor ligero, pausas, miradas, reacciones de escucha,
 * manos y gestos pequeños; al final Daniel abre la puerta y entran juntos.
 *
 * Arquitectura (todo reutilizable, nada pegado a la escena):
 *  - Voz 2.0 + Dialogue Scheduler: duraciones reales, sin solapes; la actuación se ancla a los tiempos REALES
 *    de cada línea (si aún no hay audio compilado se estima la duración por texto).
 *  - Cuerpo: `evaluateConversationBody` (capa conversacional HP2.1) con temperamentos distintos.
 *  - Rostro: mezcla de expresiones por línea + coarticulación de visemas (`blendVisemeCues`) + parpadeo natural
 *    propio de cada personaje + mirada a la cabeza del otro con desvíos y seguimiento de cabeza.
 *  - Cámara: primeros planos, plano medio, reacción, sobre el hombro, plano de manos y plano general final,
 *    calculados con las posiciones reales de los actores; cortes de ≥1.3 s (no se ocultan errores con cortes).
 */
import type { DialogueSceneScript, DialogueTurn, DialogueFacialExpressionId, DialogueBodyAnimationId } from '../../audio/dialogueEngine';
import {
  cleanDialogueDisplayText,
  findActiveScheduledDialogue,
  type ScheduledDialogueEntry,
} from '../../audio/dialogueScheduler';
import type { VoiceEmotionId, VoiceVisemeCue } from '../../audio/voiceEngine';
import type { ActingIntensityLevel } from '../../audio/voiceEngine2/performance';
import {
  createDefaultFrecuencia404Project,
  type EvaluatedFrecuencia404Actor,
  type EvaluatedFrecuencia404Scene,
  type Frecuencia404CameraShot,
  type Frecuencia404Project,
  type Frecuencia404SfxCue,
} from '../audioStudioDemo/frecuencia404Timeline';
import type { HandGraspTarget, PhysicalActorFrame } from '../../humanStudio/humanAnimationEngine';
import type { HumanComputedProportions, HumanExpressionId, HumanJointId } from '../../humanStudio/humanTypes';
import type { HumanFaceChannels } from '../../humanStudio/humanFaceSolver';
import { computeSeatedFurnitureKinematics } from '../../humanStudio/humanIK';
import {
  CONVERSATION_TEMPERAMENTS,
  actionEnvelope,
  armChainFromPose,
  evaluateConversationBody,
  type ConversationBodyAction,
  type ConversationTemperament,
} from '../../humanStudio/humanConversationBody';
import { blendVisemeCues, evaluateNaturalBlink, evaluateSpeechProsody } from '../../humanStudio/humanFacePerformance';
import { plantedGaitSegmentFields } from '../../humanStudio/humanPlantedGait';
import { ENTRADA_DOOR_MAX_RAD, ENTRADA_LAYOUT, entradaDoorHandleWorld } from './entradaCalidaSet';

export const PLATICA_ENTRADA_PROJECT_ID = 'prod_platica_entrada_hp21';
/** Inicio del primer diálogo (antes: llegada de Elena y preparación nerviosa de Daniel). */
export const PLATICA_INTRO_SEC = 8.7;
/** Cola tras la última línea: caminar a la puerta, abrirla, entrar y fundido. */
export const PLATICA_TAIL_SEC = 8.2;

const ELENA = { characterId: 'elena-adult-f', characterName: 'Elena', profileId: 'voice-elena' } as const;
const DANIEL = { characterId: 'daniel', characterName: 'Daniel', profileId: 'voice-daniel' } as const;

type Who = 'E' | 'D';
interface LineSeed {
  key: string;
  who: Who;
  text: string;
  emotion: VoiceEmotionId;
  intensity: ActingIntensityLevel;
  pause: number;
  facial: DialogueFacialExpressionId;
  body: DialogueBodyAnimationId;
}

/** Guion base del usuario (ajuste mínimo: un saludo inicial que motiva la llegada de Elena). */
export const PLATICA_LINES: readonly LineSeed[] = [
  { key: 'hola', who: 'E', text: '¡Hola! ¿Llevas mucho esperando?', emotion: 'alegria', intensity: 'sutil', pause: 0.35, facial: 'alegre', body: 'conversar_pie' },
  { key: 'poquito', who: 'D', text: 'No, no… bueno, un poquito.', emotion: 'nerviosismo', intensity: 'sutil', pause: 0.55, facial: 'tenso', body: 'conversar_pie' },
  { key: 'entrevista', who: 'D', text: '¿Sí nos vemos bien o todavía parece que vine a una entrevista?', emotion: 'nerviosismo', intensity: 'moderada', pause: 1.3, facial: 'tenso', body: 'conversar_pie' },
  { key: 'mejorando', who: 'E', text: 'Un poco… pero ya vas mejorando.', emotion: 'humor', intensity: 'sutil', pause: 0.6, facial: 'alegre', body: 'conversar_pie' },
  { key: 'practicando', who: 'D', text: 'Qué alivio, porque llevo como diez minutos practicando qué decir.', emotion: 'alivio', intensity: 'moderada', pause: 1.0, facial: 'alivio', body: 'conversar_pie' },
  { key: 'senota', who: 'E', text: 'Se nota.', emotion: 'humor', intensity: 'sutil', pause: 1.5, facial: 'alegre', body: 'escuchar_atento' },
  { key: 'oye', who: 'D', text: 'Oye.', emotion: 'afecto', intensity: 'sutil', pause: 0.5, facial: 'neutral', body: 'conversar_pie' },
  { key: 'que', who: 'E', text: '¿Qué?', emotion: 'afecto', intensity: 'sutil', pause: 0.6, facial: 'neutral', body: 'escuchar_atento' },
  { key: 'ridiculo', who: 'D', text: 'Si hago el ridículo… disimula que me conoces.', emotion: 'humor', intensity: 'moderada', pause: 0.35, facial: 'tenso', body: 'conversar_pie' },
  { key: 'prometo', who: 'E', text: '[risa] No prometo nada.', emotion: 'humor', intensity: 'moderada', pause: 2.9, facial: 'alegre', body: 'conversar_pie' },
  { key: 'entramos', who: 'E', text: '¿Entramos?', emotion: 'afecto', intensity: 'sutil', pause: 0.9, facial: 'alegre', body: 'conversar_pie' },
  { key: 'ahorasi', who: 'D', text: 'Sí. Ahora sí.', emotion: 'alivio', intensity: 'sutil', pause: 0.3, facial: 'alegre', body: 'conversar_pie' },
];

const turnId = (i: number, key: string) => `pe_${String(i + 1).padStart(2, '0')}_${key}`;

export function createPlaticaEntradaDialogueScript(): DialogueSceneScript {
  return {
    id: 'dlg_platica_entrada_hp21',
    title: 'Plática antes de entrar · Elena y Daniel',
    description: 'Human Presence 2.1: conversación íntima con humor ligero antes de entrar (Voice Engine 2.0 ES-MX).',
    characterVoiceMap: { [ELENA.characterId]: ELENA.profileId, [DANIEL.characterId]: DANIEL.profileId },
    voiceEngine: 'formant_es_mx_v2',
    createdAt: '2026-12-06T00:00:00.000Z',
    turns: PLATICA_LINES.map((l, i) => {
      const who = l.who === 'E' ? ELENA : DANIEL;
      return {
        id: turnId(i, l.key),
        characterId: who.characterId,
        characterName: who.characterName,
        profileId: who.profileId,
        text: l.text,
        emotion: l.emotion,
        emotionIntensity: l.intensity,
        intensity: 1,
        speed: 1,
        pitchShiftSemitones: 0,
        pauseAfterSec: l.pause,
        facialExpression: l.facial,
        bodyAnimation: l.body,
        gazeTargetId: l.who === 'E' ? DANIEL.characterId : ELENA.characterId,
        voiceEngine: 'formant_es_mx_v2',
      } satisfies DialogueTurn;
    }),
  };
}

/** Sonido del exterior: brisa, aves lejanas, autos que pasan, pasos, ropa, suspiro y la puerta. */
export const PLATICA_SFX_CUES: readonly (Frecuencia404SfxCue & { anchor?: 'after_last_dialogue' })[] = [
  { id: 'pe_brisa_1', sfxId: 'brisa_bosque', startSec: 0, durationSec: 30, volume: 0.2, pan: 0, trackId: 'ambiente', label: 'Brisa de la tarde I' },
  { id: 'pe_brisa_2', sfxId: 'brisa_bosque', startSec: 29, durationSec: 34, volume: 0.18, pan: 0, trackId: 'ambiente', label: 'Brisa de la tarde II' },
  { id: 'pe_aves', sfxId: 'canto_aves', startSec: 0.5, durationSec: 12, volume: 0.1, pan: -0.4, distanceMeters: 14, trackId: 'ambiente', label: 'Aves lejanas' },
  { id: 'pe_auto_1', sfxId: 'paso_vehiculo_doppler', startSec: 1.6, durationSec: 4, volume: 0.16, pan: 0.5, distanceMeters: 12, trackId: 'ambiente', label: 'Auto que pasa' },
  { id: 'pe_auto_2', sfxId: 'paso_vehiculo_doppler', startSec: 31, durationSec: 4, volume: 0.1, pan: -0.5, distanceMeters: 18, trackId: 'ambiente', label: 'Auto lejano' },
  { id: 'pe_ropa_banca', sfxId: 'ropa_chamarra', startSec: 3.6, durationSec: 0.8, volume: 0.22, pan: -0.35, trackId: 'foley', label: 'Daniel se levanta' },
  ...[4.9, 5.45, 6.0].map((s, i) => ({ id: `pe_paso_d${i}`, sfxId: 'paso_concreto' as const, startSec: s, volume: 0.22, pan: -0.3, trackId: 'foley' as const, label: `Paso Daniel ${i + 1}` })),
  ...[4.6, 5.15, 5.7, 6.25, 6.8, 7.35].map((s, i) => ({ id: `pe_paso_e${i}`, sfxId: 'paso_concreto' as const, startSec: s, volume: 0.18 + i * 0.012, pan: 0.6 - i * 0.08, pitch: 1.12, trackId: 'foley' as const, label: `Paso Elena ${i + 1}` })),
  { id: 'pe_ropa_ajuste', sfxId: 'ropa_chamarra', startSec: 6.5, durationSec: 0.9, volume: 0.2, pan: -0.2, trackId: 'foley', label: 'Daniel se acomoda la camisa' },
  { id: 'pe_suspiro', sfxId: 'suspiro_hondo', startSec: 7.25, durationSec: 1.3, volume: 0.2, pan: -0.15, trackId: 'foley', label: 'Suspiro de Daniel' },
  ...[0.9, 1.45, 2.0].map((s, i) => ({ id: `pe_paso_f${i}`, sfxId: 'paso_concreto' as const, startSec: s, volume: 0.17, pan: 0, trackId: 'foley' as const, label: `Pasos a la puerta ${i + 1}`, anchor: 'after_last_dialogue' as const })),
  { id: 'pe_puerta', sfxId: 'puerta_almacen', startSec: 2.7, durationSec: 1.4, volume: 0.16, pan: -0.1, pitch: 1.35, trackId: 'foley', label: 'Puerta de La Aurora', anchor: 'after_last_dialogue' },
  ...[4.3, 4.85, 5.4, 5.95].map((s, i) => ({ id: `pe_paso_g${i}`, sfxId: 'paso_concreto' as const, startSec: s, volume: 0.15 - i * 0.02, pan: 0, trackId: 'foley' as const, label: `Entran ${i + 1}`, anchor: 'after_last_dialogue' as const })),
];

export function createPlaticaEntradaProject(): Frecuencia404Project {
  const base = createDefaultFrecuencia404Project();
  const mixerConfig = structuredClone(base.mixerConfig);
  mixerConfig.tracks.dialogos.label = 'Diálogos Voice Engine 2.0 (Elena y Daniel)';
  mixerConfig.tracks.dialogos.volume = 1.15;
  mixerConfig.tracks.musica.volume = 0.24;
  mixerConfig.tracks.ambiente.volume = 0.5;
  mixerConfig.duckAmount = 0.66;
  return {
    ...base,
    id: PLATICA_ENTRADA_PROJECT_ID,
    // INF3.0 (#11): título limpio (la revisión/motores viven en PRODUCTION_DESCRIPTORS.platica_entrada); el id del
    // proyecto NO cambia (las exportaciones guardadas se buscan por él).
    title: 'Plática antes de entrar',
    subtitle: 'Elena y Daniel · exterior cálido · ES-MX',
    durationSec: 45,
    dialogueScript: createPlaticaEntradaDialogueScript(),
    musicConfig: {
      ...base.musicConfig,
      id: 'music_platica_entrada',
      name: 'Tema cálido acústico · Plática',
      genre: 'comedia_tacos',
      key: 'G',
      scale: 'mayor',
      progression: 'nostalgica',
      rhythmStyle: 'pulso_suave',
      intensity: 0.34,
      reverbWet: 0.24,
      variantSeed: 2121,
      phases: (base.musicConfig.phases ?? []).map((p) => ({ ...p, intensityMul: Math.min(0.6, p.intensityMul) })),
      instruments: {
        ...base.musicConfig.instruments,
        drums: 0.12,
        cinematic_perc: 0.05,
        brass: 0.05,
        synth: 0.18,
        bells: 0.3,
        guitar: 0.72,
        piano: 0.55,
      },
    },
    mixerConfig,
    initialCursorSec: PLATICA_INTRO_SEC,
    tailPaddingSec: PLATICA_TAIL_SEC,
    sfxCueIds: [],
    customSfxCues: PLATICA_SFX_CUES,
  };
}

// ── Tiempos de línea (reales del scheduler o estimados) ─────────────────────
interface LineTime {
  key: string;
  who: Who;
  start: number;
  end: number;
}
type Lines = Record<string, LineTime>;

const linesCache = new WeakMap<object, Lines>();
let estimatedLines: Lines | null = null;

export function resolvePlaticaLineTimes(entries?: readonly ScheduledDialogueEntry[]): Lines {
  if (entries && entries.length > 0) {
    const cached = linesCache.get(entries);
    if (cached) return cached;
    const out: Lines = {};
    for (const e of entries) {
      const key = e.id.replace(/^pe_\d+_/, '');
      const seed = PLATICA_LINES.find((l) => l.key === key);
      if (seed) out[key] = { key, who: seed.who, start: e.startSec, end: e.endSec };
    }
    if (Object.keys(out).length === PLATICA_LINES.length) {
      linesCache.set(entries, out);
      return out;
    }
  }
  if (estimatedLines) return estimatedLines;
  // Estimación sin audio (vista previa antes de compilar): ~0.072 s por carácter.
  const out: Lines = {};
  let cursor = PLATICA_INTRO_SEC;
  for (const l of PLATICA_LINES) {
    const clean = cleanDialogueDisplayText(l.text);
    const dur = Math.max(0.55, clean.length * 0.072 + (l.text.includes('[risa]') ? 0.6 : 0));
    out[l.key] = { key: l.key, who: l.who, start: cursor, end: cursor + dur };
    cursor += dur + Math.max(0.32, l.pause);
  }
  estimatedLines = out;
  return out;
}

export function platicaTotalDurationSec(lines: Lines): number {
  return lines.ahorasi!.end + PLATICA_TAIL_SEC;
}

// ── Utilidades ───────────────────────────────────────────────────────────────
type V3 = [number, number, number];
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const lerpAngle = (a: number, b: number, u: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * u;
};
const faceYaw = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, to.z - from.z);
function env(t: number, a: number, b: number, att = 0.35, rel = 0.45): number {
  if (t <= a || t >= b) return 0;
  return Math.min(smooth((t - a) / Math.min(att, (b - a) * 0.5)), smooth((b - t) / Math.min(rel, (b - a) * 0.5)));
}
function worldToLocal(root: { x: number; z: number }, yaw: number, p: V3) {
  const dx = p[0] - root.x;
  const dz = p[2] - root.z;
  return { x: Math.cos(yaw) * dx - Math.sin(yaw) * dz, y: p[1], z: Math.sin(yaw) * dx + Math.cos(yaw) * dz };
}
function dirToLocal(yaw: number, d: V3) {
  return { x: Math.cos(yaw) * d[0] - Math.sin(yaw) * d[2], y: d[1], z: Math.sin(yaw) * d[0] + Math.cos(yaw) * d[2] };
}
function localToWorld(root: { x: number; z: number }, yaw: number, l: V3): V3 {
  return [root.x + Math.cos(yaw) * l[0] + Math.sin(yaw) * l[2], l[1], root.z - Math.sin(yaw) * l[0] + Math.cos(yaw) * l[2]];
}

// ── Bloqueo: trayectorias con caminar / girar ────────────────────────────────
interface Key {
  t: number;
  x: number;
  z: number;
  yaw: number;
  /** Cómo se llega a esta clave desde la anterior. */
  mode: 'hold' | 'walk' | 'turn';
}
interface PathSample {
  x: number;
  z: number;
  yaw: number;
  walking: boolean;
  /** HP2.2: tramo de marcha en curso — distancia recorrida, longitud y velocidad de crucero (fase por distancia). */
  walkSeg?: { s: number; len: number; vCruise: number };
}
function samplePath(keys: readonly Key[], t: number): PathSample {
  if (t <= keys[0]!.t) return { x: keys[0]!.x, z: keys[0]!.z, yaw: keys[0]!.yaw, walking: false };
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!;
    const b = keys[i]!;
    if (t > b.t) continue;
    const u = (t - a.t) / Math.max(1e-3, b.t - a.t);
    if (b.mode === 'walk') {
      // Aceleración y frenado suaves; orientación hacia el avance (con giro de entrada y salida).
      const uu = u < 0.15 ? (u * u) / 0.3 : u > 0.85 ? 1 - ((1 - u) * (1 - u)) / 0.3 : (u - 0.075) / 0.85;
      const travel = Math.atan2(b.x - a.x, b.z - a.z);
      const yaw = u < 0.2 ? lerpAngle(a.yaw, travel, smooth(u / 0.2)) : u > 0.82 ? lerpAngle(travel, b.yaw, smooth((u - 0.82) / 0.18)) : travel;
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const walkSeg = { s: len * uu, len, vCruise: len / Math.max(0.2, 0.85 * (b.t - a.t)) };
      return { x: lerp(a.x, b.x, uu), z: lerp(a.z, b.z, uu), yaw, walking: u > 0.04 && u < 0.97, walkSeg };
    }
    if (b.mode === 'turn') return { x: a.x, z: a.z, yaw: lerpAngle(a.yaw, b.yaw, smooth(u)), walking: false };
    return { x: a.x, z: a.z, yaw: a.yaw, walking: false };
  }
  const k = keys[keys.length - 1]!;
  return { x: k.x, z: k.z, yaw: k.yaw, walking: false };
}

interface ExprCue {
  a: number;
  b: number;
  blend: Partial<Record<HumanExpressionId, number>>;
  att?: number;
  rel?: number;
}
interface GazeCue {
  a: number;
  b: number;
  target: (ctx: SceneCtx) => V3;
}
interface ActorPlan {
  keys: Key[];
  actions: ConversationBodyAction[];
  expr: ExprCue[];
  gaze: GazeCue[];
  base: (t: number) => Partial<Record<HumanExpressionId, number>>;
}
interface ShotPlan {
  kind: ShotKind;
  start: number;
  end: number;
}
type ShotKind =
  | 'establishing'
  | 'hands_phone'
  | 'medium_daniel'
  | 'arrival_two'
  | 'ots_on_elena'
  | 'ots_on_daniel'
  | 'cu_elena'
  | 'cu_daniel'
  | 'cu_daniel_low'
  | 'reaction_elena'
  | 'reaction_daniel'
  | 'two_medium'
  | 'two_close'
  | 'hands_touch'
  | 'door_two'
  | 'wide_exit';

const SHOT_LABEL: Record<ShotKind, string> = {
  establishing: 'Plano general · Entrada de La Aurora al atardecer',
  hands_phone: 'Plano de manos · Daniel guarda el teléfono',
  medium_daniel: 'Plano medio · Daniel se levanta',
  arrival_two: 'Plano a dos · Llega Elena',
  ots_on_elena: 'Sobre el hombro · Elena',
  ots_on_daniel: 'Sobre el hombro · Daniel',
  cu_elena: 'Primer plano · Elena',
  cu_daniel: 'Primer plano · Daniel',
  cu_daniel_low: 'Primer plano · Daniel (ahora sí)',
  reaction_elena: 'Reacción · Elena sonríe',
  reaction_daniel: 'Reacción · Daniel',
  two_medium: 'Plano medio a dos',
  two_close: 'Plano cerrado a dos',
  hands_touch: 'Plano de manos · Elena toca su brazo',
  door_two: 'Plano medio general · Daniel abre la puerta',
  wide_exit: 'Plano general · Entran juntos',
};

interface Plan {
  lines: Lines;
  total: number;
  E: ActorPlan;
  D: ActorPlan;
  shots: ShotPlan[];
  /** Inicio del empuje de la puerta. */
  doorT0: number;
  fade: [number, number];
}

const F = ENTRADA_LAYOUT.facadeZ;
const D0 = { x: -0.42, z: -1.05 };
const E0 = { x: 0.4, z: -0.95 };
const E1 = { x: 0.04, z: -0.93 }; // paso hacia Daniel al reír: el toque en el brazo se hace con el codo flexionado
const DA = { x: -0.7, z: F + 0.38 }; // a la izquierda de la puerta, con la manija al alcance de la mano derecha
const D_DOOR = { x: -0.05, z: F + 0.12 };
const EA = { x: 0.42, z: F + 0.85 };
const E_DOOR = { x: 0.08, z: F + 0.15 };
const E_IN = { x: 3.9, z: -0.42 };
const DOOR_HANDLE: V3 = entradaDoorHandleWorld(0);
/** Duración de la apertura: empuje con la mano (aceleración) y giro libre que se frena. */
const DOOR_OPEN_SEC = 2.4;
const DOOR_PUSH_FRACTION = 0.14;

/**
 * Apertura de la puerta u∈[0,1]: primero la mano empuja (u crece cuadráticamente hasta 0.14) y después la hoja
 * sigue sola y se frena (cuadrática de salida) con la MISMA velocidad en la unión (sin tirones).
 */
export function platicaDoorOpenAt(t0: number, t: number): number {
  if (t <= t0) return 0;
  const s = clamp01((t - t0) / DOOR_OPEN_SEC);
  const pu = DOOR_PUSH_FRACTION;
  const a = pu; // velocidad continua en la unión: 2pu/a = 2(1-pu)/(1-a)  ⇔  a = pu
  if (s < a) return pu * (s / a) * (s / a);
  const q = (s - a) / (1 - a);
  return pu + (1 - pu) * (1 - (1 - q) * (1 - q));
}

const planCache = new WeakMap<Lines, { plan: Plan; seatZ: number }>();

function buildPlan(lines: Lines, danielProps: HumanComputedProportions): { plan: Plan; seatZ: number } {
  const cached = planCache.get(lines);
  if (cached) return cached;
  const L = (k: string) => lines[k]!;
  const tEnd = L('ahorasi').end;
  const total = tEnd + PLATICA_TAIL_SEC;
  const seat = computeSeatedFurnitureKinematics({
    seatHeightMeters: ENTRADA_LAYOUT.bench.height,
    seatBackOffsetZ: -0.08,
    reclineRad: 0.04,
    thighLength: danielProps.thighLength,
    shinLength: danielProps.shinLength,
    footHeight: danielProps.footHeight,
    pelvisHalfDepth: danielProps.pelvisD * 0.5,
  });
  const seatZ = ENTRADA_LAYOUT.bench.z + 0.02 - seat.pelvisZ;
  const B = { x: ENTRADA_LAYOUT.bench.x, z: seatZ };
  const yawDtoE = faceYaw(D0, E0) - 0.24; // abiertos hacia cámara
  const yawEtoD = faceYaw(E0, D0) + 0.24;
  // Durante el toque se encaran casi de frente (menos apertura a cámara): el brazo de Elena no se estira de más
  const yawE1toD = faceYaw(E1, D0) + 0.1;
  const yawDtoE1 = faceYaw(D0, E1) - 0.1;

  const D: ActorPlan = {
    keys: [
      { t: 0, x: B.x, z: B.z, yaw: 0.12, mode: 'hold' },
      { t: 4.55, x: B.x, z: B.z, yaw: 0.12, mode: 'hold' },
      { t: 6.3, x: D0.x, z: D0.z, yaw: 0.9, mode: 'walk' },
      { t: 6.9, x: D0.x, z: D0.z, yaw: 1.05, mode: 'turn' },
      { t: 8.0, x: D0.x, z: D0.z, yaw: yawDtoE, mode: 'turn' },
      { t: L('prometo').start + 0.4, x: D0.x, z: D0.z, yaw: yawDtoE, mode: 'hold' },
      { t: L('prometo').start + 1.0, x: D0.x, z: D0.z, yaw: yawDtoE1, mode: 'turn' },
      { t: tEnd + 0.55, x: D0.x, z: D0.z, yaw: yawDtoE1, mode: 'hold' },
      { t: tEnd + 1.0, x: D0.x, z: D0.z, yaw: faceYaw(D0, DA), mode: 'turn' },
      { t: tEnd + 2.15, x: DA.x, z: DA.z, yaw: Math.PI, mode: 'walk' },
      { t: tEnd + 3.3, x: DA.x, z: DA.z, yaw: Math.PI, mode: 'hold' },
      // Se abre hacia Elena para cederle el paso
      { t: tEnd + 3.75, x: DA.x, z: DA.z, yaw: 2.05, mode: 'turn' },
      { t: tEnd + 4.95, x: DA.x, z: DA.z, yaw: 2.05, mode: 'hold' },
      { t: tEnd + 5.3, x: DA.x, z: DA.z, yaw: faceYaw(DA, D_DOOR), mode: 'turn' },
      { t: tEnd + 6.1, x: D_DOOR.x, z: D_DOOR.z, yaw: Math.PI, mode: 'walk' },
      { t: tEnd + 7.3, x: 0.0, z: F - 1.0, yaw: Math.PI, mode: 'walk' },
    ],
    actions: [
      { id: 'sentado', startSec: -3, endSec: 4.5 },
      { id: 'mirar_telefono', startSec: -3, endSec: 2.95 },
      { id: 'guardar_telefono', startSec: 2.8, endSec: 4.05 },
      { id: 'ajustar_ropa', startSec: 6.45, endSec: 7.75 },
      { id: 'suspiro', startSec: 7.2, endSec: 8.55 },
      { id: 'manos_nerviosas', startSec: L('hola').start - 0.15, endSec: L('poquito').start + 0.3 },
      // Mano lejana a cámara: el brazo no tapa la cara en el primer plano
      { id: 'nuca', startSec: L('poquito').start + 0.3, endSec: L('poquito').end + 0.55, hand: 'L' },
      { id: 'ajustar_ropa', startSec: L('entrevista').start + 0.05, endSec: L('entrevista').start + 1.55, intensity: 0.85 },
      { id: 'suspiro', startSec: L('practicando').start - 0.2, endSec: L('practicando').start + 1.3, intensity: 0.8 },
      { id: 'risa', startSec: L('senota').end + 0.05, endSec: L('senota').end + 1.25, intensity: 0.5 },
      { id: 'manos_nerviosas', startSec: L('ridiculo').start - 0.1, endSec: lerp(L('ridiculo').start, L('ridiculo').end, 0.55) },
      { id: 'risa', startSec: L('prometo').start + 0.35, endSec: L('prometo').end + 0.65, intensity: 0.8 },
      { id: 'suspiro', startSec: L('prometo').end + 0.55, endSec: L('prometo').end + 1.6, intensity: 0.45 },
      // Toma la manija y empuja la puerta (objetivo dinámico: la manija real mientras gira), luego cede el paso
      { id: 'tomar_manija', startSec: tEnd + 2.1, endSec: tEnd + 3.25, hand: 'R', targetLocal: { x: 0, y: 0, z: 0 } },
      { id: 'senalar', startSec: tEnd + 3.45, endSec: tEnd + 4.9, hand: 'R', targetLocal: { x: 0, y: 0, z: 0 }, intensity: 0.75 },
    ],
    expr: [
      { a: 0, b: 3.0, blend: { nerviosismo: 0.35 } },
      { a: 7.2, b: 8.6, blend: { alivio: 0.25 } },
      { a: L('hola').start + 0.15, b: L('hola').end + 0.35, blend: { sonrisa: 0.45 } },
      { a: L('poquito').start, b: L('poquito').end + 0.45, blend: { verguenza: 0.55, sonrisa: 0.3 } },
      { a: L('entrevista').start, b: L('entrevista').end + 0.2, blend: { nerviosismo: 0.45, sonrisa: 0.25 } },
      { a: L('mejorando').start, b: lerp(L('mejorando').start, L('mejorando').end, 0.55), blend: { verguenza: 0.35 } },
      { a: lerp(L('mejorando').start, L('mejorando').end, 0.5), b: L('mejorando').end + 0.5, blend: { sonrisa: 0.55 } },
      { a: L('practicando').start, b: L('practicando').end + 0.3, blend: { alivio: 0.5, sonrisa: 0.35 } },
      { a: L('senota').end, b: L('senota').end + 1.35, blend: { verguenza: 0.4, risa: 0.35 } },
      { a: L('oye').start - 0.2, b: L('oye').end + 0.3, blend: { afecto: 0.3, sonrisa_leve: 0.4 } },
      { a: L('que').start, b: L('que').end + 0.3, blend: { escucha: 0.4 } },
      { a: L('ridiculo').start, b: L('ridiculo').end + 0.2, blend: { nerviosismo: 0.35, sonrisa: 0.4 } },
      { a: L('prometo').start + 0.3, b: L('prometo').end + 0.7, blend: { risa: 0.7 } },
      { a: L('prometo').end + 0.5, b: L('entramos').start, blend: { alegria: 0.5, afecto: 0.2 } },
      { a: L('entramos').start, b: L('entramos').end + 0.3, blend: { sonrisa: 0.5, escucha: 0.3 } },
      { a: L('ahorasi').start - 0.1, b: L('ahorasi').end + 0.6, blend: { alegria: 0.55, alivio: 0.25 } },
      { a: tEnd + 0.5, b: total, blend: { sonrisa: 0.45 } },
    ],
    gaze: [
      { a: 6.15, b: 7.2, target: (c) => [c.E.eye[0], c.E.eye[1], c.E.eye[2]] },
      { a: L('prometo').start + 0.9, b: L('prometo').end + 0.9, target: (c) => c.touchPoint },
      { a: tEnd + 0.9, b: tEnd + 3.3, target: () => [DOOR_HANDLE[0], 1.2, DOOR_HANDLE[2]] },
      { a: tEnd + 5.05, b: total, target: () => [0, 1.45, F - 2.2] },
    ],
    // Nervios iniciales que se disuelven conforme avanza la plática
    base: (t) => {
      const calm = smooth((t - PLATICA_INTRO_SEC) / Math.max(1, tEnd - PLATICA_INTRO_SEC));
      return { nerviosismo: 0.26 * (1 - calm), sonrisa_leve: 0.12 + 0.18 * calm };
    },
  };

  const E: ActorPlan = {
    keys: [
      { t: 0, x: E_IN.x, z: E_IN.z, yaw: -Math.PI / 2, mode: 'hold' },
      { t: 4.3, x: E_IN.x, z: E_IN.z, yaw: -Math.PI / 2, mode: 'hold' },
      { t: 7.95, x: E0.x, z: E0.z, yaw: -1.55, mode: 'walk' },
      { t: 8.5, x: E0.x, z: E0.z, yaw: yawEtoD, mode: 'turn' },
      { t: L('prometo').start + 0.35, x: E0.x, z: E0.z, yaw: yawEtoD, mode: 'hold' },
      { t: L('prometo').start + 1.05, x: E1.x, z: E1.z, yaw: yawE1toD, mode: 'walk' },
      { t: tEnd + 0.7, x: E1.x, z: E1.z, yaw: yawE1toD, mode: 'hold' },
      { t: tEnd + 1.1, x: E1.x, z: E1.z, yaw: faceYaw(E1, EA), mode: 'turn' },
      { t: tEnd + 2.3, x: EA.x, z: EA.z, yaw: faceYaw(EA, { x: -0.2, z: F }), mode: 'walk' },
      { t: tEnd + 3.95, x: EA.x, z: EA.z, yaw: faceYaw(EA, { x: -0.2, z: F }), mode: 'hold' },
      { t: tEnd + 4.9, x: E_DOOR.x, z: E_DOOR.z, yaw: Math.PI, mode: 'walk' },
      { t: tEnd + 6.1, x: 0.02, z: F - 1.4, yaw: Math.PI, mode: 'walk' },
    ],
    actions: [
      { id: 'saludar', startSec: 7.6, endSec: 9.45, hand: 'L' },
      { id: 'manos_juntas', startSec: L('poquito').start - 0.1, endSec: L('entrevista').end + 0.25, intensity: 0.9 },
      { id: 'manos_juntas', startSec: L('practicando').start, endSec: L('practicando').end + 0.3, intensity: 0.8 },
      { id: 'risa', startSec: L('prometo').start - 0.15, endSec: L('prometo').start + 1.8 },
      {
        id: 'tocar_brazo',
        startSec: L('prometo').start + 0.85,
        endSec: L('prometo').end + 1.6,
        hand: 'L',
        targetLocal: { x: 0, y: 0, z: 0 }, // se resuelve por cuadro (brazo real de Daniel)
      },
      { id: 'senalar', startSec: L('entramos').start - 0.15, endSec: L('entramos').end + 0.45, hand: 'R', targetLocal: { x: 0, y: 0, z: 0 }, intensity: 0.7 },
      { id: 'manos_juntas', startSec: L('ahorasi').start - 0.2, endSec: tEnd + 1.0, intensity: 0.85 },
      // Risita cuando Daniel le cede el paso con gesto de caballero
      { id: 'risa', startSec: tEnd + 3.7, endSec: tEnd + 4.6, intensity: 0.35 },
    ],
    expr: [
      { a: 5.4, b: 8.7, blend: { alegria: 0.45 } },
      { a: L('hola').start, b: L('hola').end + 0.3, blend: { alegria: 0.55 } },
      { a: L('poquito').start, b: L('poquito').end + 0.4, blend: { sonrisa: 0.45, afecto: 0.2 } },
      { a: L('entrevista').start, b: L('entrevista').end + 0.9, blend: { curiosidad: 0.35 } },
      { a: L('entrevista').end + 0.55, b: L('mejorando').start + 0.6, blend: { sonrisa: 0.45, sospecha: 0.12 } },
      { a: L('mejorando').start, b: L('mejorando').end + 0.4, blend: { sonrisa: 0.55, alegria: 0.2 } },
      { a: L('practicando').start, b: L('practicando').end + 0.2, blend: { sonrisa: 0.45 } },
      { a: L('practicando').end - 0.6, b: L('senota').end + 0.5, blend: { sonrisa: 0.35, alegria: 0.3 } },
      { a: L('senota').start, b: L('senota').end + 0.4, blend: { afecto: 0.25 } },
      { a: L('oye').start, b: L('oye').end + 0.2, blend: { curiosidad: 0.35 } },
      { a: L('que').start, b: L('que').end + 0.3, blend: { curiosidad: 0.5, sonrisa_leve: 0.3 } },
      { a: L('ridiculo').start, b: L('ridiculo').end, blend: { sonrisa: 0.5 } },
      { a: L('ridiculo').end - 0.6, b: L('ridiculo').end + 0.2, blend: { risa: 0.3 } },
      { a: L('prometo').start - 0.1, b: L('prometo').end + 0.4, blend: { risa: 0.85 } },
      { a: L('prometo').end + 0.2, b: L('entramos').start, blend: { alegria: 0.45, afecto: 0.35 } },
      { a: L('entramos').start, b: L('entramos').end + 0.3, blend: { afecto: 0.4, sonrisa: 0.45 } },
      { a: L('ahorasi').start, b: L('ahorasi').end + 0.6, blend: { alegria: 0.55, afecto: 0.3 } },
      { a: tEnd + 0.5, b: total, blend: { alegria: 0.4 } },
    ],
    gaze: [
      // Lo «evalúa» de arriba abajo antes de contestar (humor): la mirada baja por la ropa y vuelve a los ojos
      {
        a: L('entrevista').end - 0.2,
        b: L('entrevista').end + 1.15,
        target: (c) => {
          const u = clamp01((c.t - (L('entrevista').end - 0.2)) / 1.35);
          return [c.D.root.x, 1.22 - 0.62 * Math.sin(u * Math.PI), c.D.root.z];
        },
      },
      { a: L('prometo').start + 0.9, b: L('prometo').end + 0.2, target: (c) => c.touchPoint },
      { a: L('entramos').start - 0.25, b: L('entramos').start + 0.55, target: () => [0, 1.3, F] },
      { a: tEnd + 1.0, b: tEnd + 3.45, target: () => [DOOR_HANDLE[0] + 0.15, 1.2, DOOR_HANDLE[2]] },
      { a: tEnd + 4.3, b: total, target: () => [0, 1.45, F - 2.2] },
    ],
    base: () => ({ sonrisa_leve: 0.34, afecto: 0.08 }),
  };

  // Lista de planos dirigida por el diálogo (sin cortes < 1.3 s)
  const pre = 0.15;
  const raw: ShotPlan[] = [
    { kind: 'establishing', start: 0, end: 2.75 },
    { kind: 'hands_phone', start: 2.75, end: 4.15 },
    { kind: 'medium_daniel', start: 4.15, end: 6.35 },
    { kind: 'arrival_two', start: 6.35, end: L('hola').start - pre },
    { kind: 'ots_on_elena', start: L('hola').start - pre, end: L('poquito').start - pre },
    { kind: 'cu_daniel', start: L('poquito').start - pre, end: L('entrevista').start - pre },
    { kind: 'two_medium', start: L('entrevista').start - pre, end: L('mejorando').start - pre },
    { kind: 'cu_elena', start: L('mejorando').start - pre, end: L('practicando').start - pre },
    { kind: 'ots_on_daniel', start: L('practicando').start - pre, end: L('practicando').end - 0.45 },
    { kind: 'reaction_elena', start: L('practicando').end - 0.45, end: L('senota').end - 0.25 },
    { kind: 'reaction_daniel', start: L('senota').end - 0.25, end: L('oye').start - pre },
    { kind: 'two_close', start: L('oye').start - pre, end: L('ridiculo').start - pre },
    { kind: 'cu_daniel', start: L('ridiculo').start - pre, end: L('prometo').start - pre },
    { kind: 'cu_elena', start: L('prometo').start - pre, end: L('prometo').end - 0.1 },
    { kind: 'hands_touch', start: L('prometo').end - 0.1, end: L('prometo').end + 1.35 },
    { kind: 'two_medium', start: L('prometo').end + 1.35, end: L('entramos').start - pre },
    { kind: 'ots_on_elena', start: L('entramos').start - pre, end: L('ahorasi').start - pre },
    { kind: 'cu_daniel_low', start: L('ahorasi').start - pre, end: tEnd + 0.5 },
    { kind: 'door_two', start: tEnd + 0.5, end: tEnd + 4.55 },
    { kind: 'wide_exit', start: tEnd + 4.55, end: total + 1 },
  ];
  const shots: ShotPlan[] = [];
  for (const s of raw) {
    const prev = shots[shots.length - 1];
    if (prev && s.end - s.start < 1.3 && s.kind !== 'wide_exit') {
      prev.end = s.end; // se fusiona con el plano anterior en lugar de cortar rápido
      continue;
    }
    if (prev) prev.end = s.start;
    shots.push({ ...s });
  }

  const plan: Plan = {
    lines,
    total,
    E,
    D,
    shots,
    doorT0: tEnd + 2.62,
    fade: [tEnd + 6.6, tEnd + 7.9],
  };
  const res = { plan, seatZ };
  planCache.set(lines, res);
  return res;
}

/** Planos y tiempos clave de la producción (pruebas, diagnóstico y UI). */
export function describePlaticaPlan(
  entries: readonly ScheduledDialogueEntry[] | undefined,
  danielProps: HumanComputedProportions
): {
  lines: Lines;
  total: number;
  shots: { kind: string; label: string; start: number; end: number }[];
  doorT0: number;
  fade: [number, number];
} {
  const lines = resolvePlaticaLineTimes(entries);
  const { plan } = buildPlan(lines, danielProps);
  return {
    lines,
    total: plan.total,
    shots: plan.shots.map((s) => ({ kind: s.kind, label: SHOT_LABEL[s.kind], start: s.start, end: s.end })),
    doorT0: plan.doorT0,
    fade: plan.fade,
  };
}

// ── Contexto por cuadro ──────────────────────────────────────────────────────
interface ActorCtx {
  root: PathSample;
  eye: V3;
  props: HumanComputedProportions;
}
interface SceneCtx {
  t: number;
  E: ActorCtx;
  D: ActorCtx;
  touchPoint: V3;
  /** HP2.2: normal de la superficie del brazo de Daniel en el punto de contacto (hacia Elena). */
  touchNormal?: V3;
  /** HP2.2: brazo derecho REAL de Daniel (FK de su pose en este instante): cápsula hombro→codo con manga. */
  danielArmR?: { a: V3; b: V3; radius: number };
  /** Apertura actual de la puerta (0..1). */
  doorU: number;
  /** Palma derecha de Daniel en el mundo (si una acción la usa): planos de manos. */
  danielHandR?: V3 | null;
}

function eyeOf(p: PathSample, props: HumanComputedProportions, dropY = 0): V3 {
  // HP2.2 r2: altura real de los ojos del esqueleto (props.eyeY); antes headY − 0.025 (≈5 cm bajo los ojos reales:
  // los primeros planos cortaban la cabeza y las miradas apuntaban a la boca del otro).
  const fwd = props.headD * 0.45;
  return [p.x + Math.sin(p.yaw) * fwd, props.eyeY - dropY, p.z + Math.cos(p.yaw) * fwd];
}

/**
 * HP2.2: teléfono de Daniel en el socket `hand_r` (misma caja que dibuja el viewport): los dedos lo rodean por
 * contacto real (agarre por dedo).
 */
export const PLATICA_PHONE_BOX = {
  // Socket hand_r (≈ centro de la palma, mismos ejes que la mano: palma +X, dedos −Y, índice +Z).
  // Agarre real de una mano: dorso del teléfono contra la palma, pantalla (+Z local) hacia +X (a los ojos con la
  // muñeca en supinación), ancho a lo largo de los dedos (que rodean el borde lejano) y largo hacia el índice.
  center: { x: 0.0055, y: -0.0272, z: 0.0074 },
  // Permutación de ejes (pantalla→+X, largo→+Z, ancho→+Y) + 13° en el plano de la pantalla: el borde lejano sigue la
  // línea de las articulaciones medias (índice→meñique), así cada dedo lo rodea a su altura.
  quaternion: [0.553, 0.4407, 0.553, 0.4407] as [number, number, number, number],
  halfExtents: { x: 0.034, y: 0.069, z: 0.0045 },
} as const;

/**
 * HP2.2: marcha con pie plantado — la fase avanza con la DISTANCIA del tramo (sin patinar). La zancada se ajusta para
 * que el tramo empiece y termine con un pie pasando junto al otro (fase 0.8 / 0.3): arranque y frenado sin saltos.
 */
function plantedGaitFields(self: ActorCtx): { locomotionPhase?: number; locomotionSpeed?: number; locomotionBlend?: number } {
  const seg = self.root.walkSeg;
  if (!seg || !self.root.walking) return {};
  // Helper COMPARTIDO (humanPlantedGait): el mismo que usan la fábrica de humanos y las demás producciones
  return plantedGaitSegmentFields(self.props, seg);
}

/** Medias dimensiones de la manija del set (caja 0.04 × 0.2 × 0.05 en el marco de la hoja). */
const DOOR_HANDLE_HALF = { x: 0.02, y: 0.1, z: 0.025 } as const;

/**
 * HP2.2: brazo derecho real de Daniel (FK de su pose evaluada, mismo modelo que la IK exacta) → cápsula con manga,
 * punto de contacto en la cara que mira a Elena y su normal.
 */
function danielArmContact(d: ActorCtx, frame: PhysicalActorFrame, towards: { x: number; z: number }): { arm: { a: V3; b: V3; radius: number }; point: V3; normal: V3 } | null {
  const J = frame.jointOverrides;
  if (!J.spine || !J.shoulderR || !J.elbowR) return null;
  const ch = armChainFromPose({ side: -1, pelvisPos: frame.pelvisPos, spineRot: J.spine, shoulderRot: J.shoulderR, elbowRot: J.elbowR, props: d.props });
  const W = (v: { x: number; y: number; z: number }) => localToWorld(d.root, d.root.yaw, [v.x, v.y, v.z]);
  const sh = W(ch.shoulder);
  const el = W(ch.elbow);
  const L = (k: number): V3 => [sh[0] + (el[0] - sh[0]) * k, sh[1] + (el[1] - sh[1]) * k, sh[2] + (el[2] - sh[2]) * k];
  const radius = d.props.upperArmR * 1.14; // manga (loft 1.08–1.15 × radio del brazo)
  const P = L(0.55);
  const ax = [el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]];
  const al = Math.hypot(ax[0]!, ax[1]!, ax[2]!) || 1;
  const u = ax.map((x) => x / al);
  const to = [towards.x - P[0], 0, towards.z - P[2]];
  const dp = to[0]! * u[0]! + to[2]! * u[2]!;
  const n = [to[0]! - u[0]! * dp, -u[1]! * dp, to[2]! - u[2]! * dp];
  const nl = Math.hypot(n[0]!, n[1]!, n[2]!) || 1;
  const normal: V3 = [n[0]! / nl, n[1]! / nl, n[2]! / nl];
  return { arm: { a: L(0.1), b: el, radius }, point: [P[0] + normal[0] * radius, P[1] + normal[1] * radius, P[2] + normal[2] * radius], normal };
}

/** Punto del brazo derecho de Daniel (lado de cámara) donde Elena apoya la mano. */
function danielArmPoint(d: ActorCtx): V3 {
  return localToWorld(d.root, d.root.yaw, [-(d.props.shoulderHalfW * 0.94 + 0.045), d.props.shoulderY - 0.17, 0.07]);
}

function sumBlend(
  t: number,
  plan: ActorPlan,
  hints: Partial<Record<HumanExpressionId, number>>
): Partial<Record<HumanExpressionId, number>> {
  const out: Partial<Record<HumanExpressionId, number>> = { ...plan.base(t) };
  for (const c of plan.expr) {
    const w = env(t, c.a, c.b, c.att ?? 0.3, c.rel ?? 0.45);
    if (w <= 0) continue;
    for (const [k, v] of Object.entries(c.blend) as [HumanExpressionId, number][]) out[k] = (out[k] ?? 0) + v * w;
  }
  for (const [k, v] of Object.entries(hints) as [HumanExpressionId, number][]) out[k] = Math.max(out[k] ?? 0, v);
  // Normaliza para que la suma no pase de ~1.15 (las expresiones se combinan, no se apilan sin límite)
  const sum = Object.values(out).reduce((a, v) => a + (v ?? 0), 0);
  if (sum > 1.15) for (const k of Object.keys(out) as HumanExpressionId[]) out[k] = (out[k] ?? 0) * (1.15 / sum);
  return out;
}

function gazeTargetFor(t: number, plan: ActorPlan, ctx: SceneCtx, partnerEye: V3, partnerGaze: number, self: ActorCtx, off: { yaw: number; pitch: number }): V3 {
  let target: V3 = [partnerEye[0], partnerEye[1], partnerEye[2]];
  for (const g of plan.gaze) {
    const w = env(t, g.a, g.b, 0.22, 0.3);
    if (w <= 0) continue;
    const p = g.target(ctx);
    target = [lerp(target[0], p[0], w), lerp(target[1], p[1], w), lerp(target[2], p[2], w)];
  }
  // Mirada hacia las manos/teléfono cuando la capa corporal lo pide
  if (partnerGaze < 1) {
    const down = localToWorld(self.root, self.root.yaw, [0, self.eye[1] - 0.42, 0.32]);
    target = [lerp(down[0], target[0], partnerGaze), lerp(down[1], target[1], partnerGaze), lerp(down[2], target[2], partnerGaze)];
  }
  // Desvío al pensar (grados → desplazamiento del punto de mirada)
  if (off.yaw !== 0 || off.pitch !== 0) {
    const dx = target[0] - self.eye[0];
    const dz = target[2] - self.eye[2];
    const dist = Math.max(0.4, Math.hypot(dx, dz));
    const rx = -dz / dist;
    const rz = dx / dist;
    const sy = Math.tan((off.yaw * Math.PI) / 180) * dist;
    const sp = Math.tan((off.pitch * Math.PI) / 180) * dist;
    target = [target[0] + rx * sy, target[1] + sp, target[2] + rz * sy];
  }
  return target;
}

interface ActorEvalInput {
  who: Who;
  t: number;
  plan: ActorPlan;
  ctx: SceneCtx;
  self: ActorCtx;
  partner: ActorCtx;
  temperament: ConversationTemperament;
  seed: number;
  entries: readonly ScheduledDialogueEntry[];
  visemeMap: Record<string, VoiceVisemeCue[]>;
  characterId: string;
  partnerId: string;
  blinkSlot: number;
  lines: Lines;
}

function evaluateActor(inp: ActorEvalInput): { actor: EvaluatedFrecuencia404Actor; handR: V3 | null } {
  const { t, plan, ctx, self, partner } = inp;
  // Habla (tiempos reales) y coarticulación
  const entry = inp.entries.length ? findActiveScheduledDialogue(inp.entries, t, inp.characterId) : undefined;
  let speaking = false;
  let speechTime = -1;
  let energy = 0;
  let visemeBlend: { id: PhysicalActorFrame['viseme'] & string; weight: number }[] = [];
  // HP2.2: línea que alimenta los gestos — la activa o, hasta 0.9 s después de terminar, la última (retracción suave)
  let gestureEntry = entry;
  if (!gestureEntry) {
    for (const e of inp.entries) {
      if (e.characterId !== inp.characterId || t < e.endSec || t > e.endSec + 0.9) continue;
      if (!gestureEntry || e.endSec > gestureEntry.endSec) gestureEntry = e;
    }
  }
  const gestureCues = gestureEntry
    ? gestureEntry.visemes && gestureEntry.visemes.length > 0
      ? gestureEntry.visemes
      : inp.visemeMap[gestureEntry.id] ?? []
    : undefined;
  if (entry) {
    const cues = entry.visemes && entry.visemes.length > 0 ? entry.visemes : inp.visemeMap[entry.id] ?? [];
    speechTime = t - entry.startSec;
    speaking = true;
    visemeBlend = blendVisemeCues(cues, speechTime).map((c) => ({ id: c.id, weight: c.weight * 0.95 }));
    energy = Math.min(1, visemeBlend.reduce((a, c) => a + c.weight, 0) * 0.9);
  } else if (!inp.entries.length) {
    // Sin audio compilado: aproximación por línea estimada (solo vista previa)
    for (const l of Object.values(inp.lines)) {
      if (l.who === inp.who && t >= l.start && t <= l.end) {
        speaking = true;
        speechTime = t - l.start;
        const syl = Math.abs(Math.sin(speechTime * 11));
        visemeBlend = [{ id: syl > 0.6 ? 'A' : syl > 0.3 ? 'E' : 'MBP', weight: 0.7 }];
        energy = 0.5 + syl * 0.3;
      }
    }
  }
  const partnerSpeaking = inp.entries.length
    ? Boolean(findActiveScheduledDialogue(inp.entries, t, inp.partnerId))
    : Object.values(inp.lines).some((l) => l.who !== inp.who && t >= l.start && t <= l.end);

  // Acciones con objetivos dinámicos (tocar el brazo real de Daniel, señalar la puerta)
  const actions = plan.actions.map((a) => {
    if (inp.who === 'E' && a.id === 'tocar_brazo') {
      // HP2.2: la SUPERFICIE de la palma cae sobre la superficie del brazo real y la palma lo mira (giro del antebrazo)
      const sd = (a.hand ?? 'L') === 'L' ? 1 : -1;
      const hs = self.props.handScale;
      const n = ctx.touchNormal;
      return {
        ...a,
        targetLocal: worldToLocal(self.root, self.root.yaw, ctx.touchPoint),
        grip: { x: -sd * (0.0175 * hs + 0.002), y: -0.066 * hs, z: 0.004 * hs },
        palmFacing: n ? dirToLocal(self.root.yaw, [-n[0], -n[1], -n[2]]) : undefined,
        surface: ctx.danielArmR
          ? {
              a: worldToLocal(self.root, self.root.yaw, ctx.danielArmR.a),
              b: worldToLocal(self.root, self.root.yaw, ctx.danielArmR.b),
              radius: ctx.danielArmR.radius + 0.004,
              k: 0.36, // a media manga (lejos del dobladillo, que es más ancho)
            }
          : undefined,
        // Codo hacia fuera y algo elevado: la mano llega de lado y los dedos rodean el brazo (sin torcer la muñeca)
        pole: [1, 0.2, -0.2] as [number, number, number],
      };
    }
    if (inp.who === 'E' && a.id === 'senalar') return { ...a, targetLocal: worldToLocal(self.root, self.root.yaw, [0, 1.15, F - 0.4]) };
    // La palma sigue a la manija REAL mientras la hoja gira (misma función que la geometría del set)
    // HP2.2: agarre de barra vertical — la barra queda frente a la palma a la altura de las falanges proximales
    // (punto de agarre), la palma la mira de lado (pulgar arriba) y los dedos la rodean por detrás.
    if (inp.who === 'D' && a.id === 'tomar_manija') {
      const sd = (a.hand ?? 'R') === 'L' ? 1 : -1;
      const hs = self.props.handScale;
      const th = -Math.max(0, Math.min(1, ctx.doorU)) * ENTRADA_DOOR_MAX_RAD;
      return {
        ...a,
        targetLocal: worldToLocal(self.root, self.root.yaw, entradaDoorHandleWorld(ctx.doorU)),
        grip: { x: -sd * (0.0166 * hs + DOOR_HANDLE_HALF.x + 0.0025), y: -0.096 * hs, z: 0 },
        palmFacing: dirToLocal(self.root.yaw, [-Math.cos(th), 0, Math.sin(th)]),
      };
    }
    if (inp.who === 'D' && a.id === 'senalar') return { ...a, targetLocal: worldToLocal(self.root, self.root.yaw, [0.05, 1.1, F - 0.9]) };
    return a;
  });

  const body = evaluateConversationBody({
    t,
    seed: inp.seed,
    props: self.props,
    temperament: inp.temperament,
    speaking,
    speechEnergy: energy,
    speechTime: gestureEntry ? t - gestureEntry.startSec : speechTime,
    speechCues: gestureCues,
    speechQuestion: gestureEntry ? /\?\s*$/.test(gestureEntry.cleanText || gestureEntry.text) : false,
    listening: partnerSpeaking,
    partnerHeadLocal: worldToLocal(self.root, self.root.yaw, partner.eye),
    actions,
    seatHeight: ENTRADA_LAYOUT.bench.height,
  });

  const joints: Partial<Record<HumanJointId, [number, number, number]>> = { ...body.joints };
  let locomotionArmsWeight = 0;
  let jointOverrideWeights: PhysicalActorFrame['jointOverrideWeights'];
  if (self.root.walking) {
    delete joints.hipL;
    delete joints.hipR;
    delete joints.kneeL;
    delete joints.kneeR;
    delete joints.ankleL;
    delete joints.ankleR;
    // HP2.2: el brazo pasa del balanceo de la marcha a la pose del cuerpo de forma CONTINUA (antes: umbral que
    // borraba las articulaciones y producía un salto cuando un gesto o una acción entraba caminando)
    const wL = smooth(body.armActive.L / 0.35);
    const wR = smooth(body.armActive.R / 0.35);
    jointOverrideWeights = { shoulderL: wL, elbowL: wL, shoulderR: wR, elbowR: wR };
    locomotionArmsWeight = 0.8;
  }

  const blend = sumBlend(t, plan, body.expressionHints);
  let main: HumanExpressionId = 'neutral';
  let mainW = 0;
  for (const [k, v] of Object.entries(blend) as [HumanExpressionId, number][]) {
    if (v > mainW) {
      main = k;
      mainW = v;
    }
  }
  const face: HumanFaceChannels = { ...body.face };
  face.blink = evaluateNaturalBlink(t, inp.seed * 3.1, { slotSec: inp.blinkSlot, doubleChance: inp.who === 'D' ? 0.26 : 0.14 });
  // HP2.2: prosodia visible — cejas y cabeza marcan las tónicas; las preguntas cierran con cejas arriba
  if (entry && speaking) {
    const cues = entry.visemes && entry.visemes.length > 0 ? entry.visemes : inp.visemeMap[entry.id] ?? [];
    const dur = Math.max(0.2, entry.endSec - entry.startSec);
    const win = smooth(speechTime / 0.15) * smooth((dur - speechTime) / 0.3);
    const pr = evaluateSpeechProsody(cues, speechTime, {
      question: /\?\s*$/.test(entry.cleanText || entry.text),
      expressiveness: inp.who === 'E' ? 1 : 0.9,
      seed: inp.seed,
    });
    face.browLift = (face.browLift ?? 0) + pr.browLift * win;
    const h = joints.head ?? [0, 0, 0];
    joints.head = [h[0] + pr.headNod * win, h[1], h[2] + pr.headTilt * win];
  }
  const gaze = gazeTargetFor(t, plan, ctx, partner.eye, body.partnerGaze, self, body.gazeOffsetDeg);

  const frame: PhysicalActorFrame = {
    rootPos: [0, 0, 0],
    rootRotY: 0,
    pelvisPos: body.pelvisPos,
    jointOverrides: joints,
    leftArmIK: null,
    rightArmIK: null,
    leftHandPose: body.leftHandPose,
    rightHandPose: body.rightHandPose,
    leftHandFingers: body.leftHandFingers,
    rightHandFingers: body.rightHandFingers,
    expression: main,
    expressionWeight: Math.max(0.3, mainW),
    expressionBlend: blend,
    viseme: visemeBlend[0]?.id ?? 'silencio',
    visemeStrength: visemeBlend[0]?.weight ?? 0,
    visemeBlend,
    face,
    gazeTargetWorld: { x: gaze[0], y: gaze[1], z: gaze[2] },
    headFollowTarget: body.headFollow * (self.root.walking ? 0.6 : 1),
    locomotionOverride: self.root.walking ? 'caminar_relajado' : undefined,
    ...plantedGaitFields(self),
    locomotionArmsWeight,
    jointOverrideWeights,
  };
  // HP2.2: agarres por dedo con objetos reales (los dedos se cierran hasta tocar).
  const graspFor = (hand: 'L' | 'R'): HandGraspTarget | null => {
    if (inp.who === 'D' && hand === 'R' && body.holdingPhone) {
      return { space: 'socket', socket: 'hand_r', shape: { kind: 'box', center: { ...PLATICA_PHONE_BOX.center }, quaternion: [...PLATICA_PHONE_BOX.quaternion], halfExtents: { ...PLATICA_PHONE_BOX.halfExtents } }, restPose: 'sujetar_telefono' };
    }
    for (const a of actions) {
      if ((a.hand ?? 'R') !== hand) continue;
      const w = actionEnvelope(t, a.startSec, a.endSec);
      if (w <= 0.02) continue;
      if (inp.who === 'D' && a.id === 'tomar_manija') {
        // Misma caja que la manija del set (0.04 × 0.2 × 0.05), girando con la hoja
        const [hx, hy, hz] = entradaDoorHandleWorld(ctx.doorU);
        const th = -Math.max(0, Math.min(1, ctx.doorU)) * ENTRADA_DOOR_MAX_RAD;
        const q: [number, number, number, number] = [0, Math.sin(th / 2), 0, Math.cos(th / 2)];
        return { space: 'world', shape: { kind: 'box', center: { x: hx, y: hy, z: hz }, quaternion: q, halfExtents: { ...DOOR_HANDLE_HALF } }, weight: w };
      }
      if (inp.who === 'E' && a.id === 'tocar_brazo' && ctx.danielArmR) {
        // Brazo REAL de Daniel en este instante (FK de su pose), no una estimación fija
        const arm = ctx.danielArmR;
        const P = (v: V3) => ({ x: v[0], y: v[1], z: v[2] });
        return { space: 'world', shape: { kind: 'capsule', a: P(arm.a), b: P(arm.b), radius: arm.radius }, weight: w * 0.9 };
      }
    }
    return null;
  };
  frame.leftGrasp = graspFor('L');
  frame.rightGrasp = graspFor('R');
  const hr = body.handTargets.R;
  return {
    actor: {
      worldPos: [self.root.x, 0, self.root.z],
      worldYaw: self.root.yaw,
      frame,
      speaking,
      holdingMug: false,
      holdingPhone: body.holdingPhone,
    },
    handR: hr && body.armActive.R > 0.05 ? localToWorld(self.root, self.root.yaw, [hr.x, hr.y, hr.z]) : null,
  };
}

// ── Cámara ───────────────────────────────────────────────────────────────────
function norm2(x: number, z: number): [number, number] {
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
}
function closeUp(subject: V3, other: V3, dist: number, push: number, low = 0): { pos: V3; target: V3 } {
  const [ox, oz] = norm2(other[0] - subject[0], other[2] - subject[2]);
  const [dx, dz] = norm2(ox * 0.55, oz * 0.55 + 0.8);
  const d = dist - push;
  return {
    pos: [subject[0] + dx * d, subject[1] + 0.025 - low, subject[2] + dz * d],
    target: [subject[0] + ox * 0.03, subject[1] - 0.06 + low * 0.3, subject[2] + oz * 0.03],
  };
}
function overShoulder(subject: V3, fg: V3, push: number, side = 0.55): { pos: V3; target: V3 } {
  const [bx, bz] = norm2(fg[0] - subject[0], fg[2] - subject[2]);
  // Lateral hacia el lado de cámara (+z). Con 0.55 m de desplazamiento la línea de visión pasa a ~0.3 m de la
  // cabeza del personaje en primer término: su hombro/cabeza enmarca un lado y el sujeto queda limpio en el otro.
  let [lx, lz] = [-bz, bx];
  if (lz < 0) [lx, lz] = [-lx, -lz];
  const back = 0.78 - push;
  return {
    pos: [fg[0] + bx * back + lx * side, fg[1] + 0.06, fg[2] + bz * back + lz * side],
    // Apunta un poco hacia el primer término: el sujeto cae en el tercio opuesto al hombro
    target: [subject[0] + bx * 0.12, subject[1] - 0.06, subject[2] + bz * 0.12],
  };
}

function cameraFor(kind: ShotKind, u: number, c: SceneCtx): { pos: V3; target: V3; fov: number } {
  const e = c.E.eye;
  const d = c.D.eye;
  switch (kind) {
    case 'establishing':
      return {
        pos: [lerp(2.7, 2.15, u), lerp(1.75, 1.58, u), lerp(3.5, 3.0, u)],
        target: [lerp(-0.85, -1.15, u), lerp(1.05, 0.95, u), lerp(-1.8, -1.65, u)],
        fov: 40,
      };
    case 'hands_phone': {
      // Sigue la palma REAL (objetivo de la capa corporal): del pecho al bolsillo, con la cadera en cuadro
      const r = c.D.root;
      const hand = c.danielHandR ?? localToWorld(r, r.yaw, [-0.16, 0.62, 0.12]);
      const hip = localToWorld(r, r.yaw, [-0.17, 0.5, 0.0]);
      const aim: V3 = [lerp(hand[0], hip[0], 0.3), lerp(hand[1], hip[1], 0.3), lerp(hand[2], hip[2], 0.3)];
      return {
        pos: [aim[0] - 0.38, aim[1] + 0.2, aim[2] + 0.82],
        target: aim,
        fov: 36,
      };
    }
    case 'medium_daniel': {
      const r = c.D.root;
      return { pos: [r.x + 0.75, 1.5, r.z + 2.45], target: [r.x + 0.15, lerp(1.05, 1.3, smooth(u * 1.4)), r.z], fov: 38 };
    }
    case 'arrival_two':
      return { pos: [lerp(0.6, 0.45, u), 1.5, lerp(2.35, 2.05, u)], target: [-0.02, 1.18, -1.05], fov: 40 };
    case 'ots_on_elena': {
      const s = overShoulder(e, d, 0.08 * u);
      return { ...s, fov: 34 };
    }
    case 'ots_on_daniel': {
      // La coleta de Elena cuelga hacia cámara: más desplazamiento lateral para dejar limpio a Daniel
      const s = overShoulder(d, e, 0.08 * u, 0.74);
      return { ...s, fov: 34 };
    }
    case 'cu_elena':
    case 'reaction_elena': {
      const s = closeUp(e, d, kind === 'reaction_elena' ? 1.15 : 1.05, 0.12 * u);
      return { ...s, fov: 30 };
    }
    case 'cu_daniel':
    case 'reaction_daniel': {
      const s = closeUp(d, e, kind === 'reaction_daniel' ? 1.15 : 1.12, 0.12 * u);
      return { ...s, fov: 30 };
    }
    case 'cu_daniel_low': {
      const s = closeUp(d, e, 1.1, 0.1 * u, 0.08);
      return { ...s, fov: 31 };
    }
    case 'two_medium':
    case 'two_close': {
      const mid: V3 = [(e[0] + d[0]) / 2, (e[1] + d[1]) / 2, (e[2] + d[2]) / 2];
      const sep = Math.hypot(e[0] - d[0], e[2] - d[2]);
      const dist = (kind === 'two_close' ? 1.25 : 1.75) + sep * 0.55 - 0.2 * u;
      return {
        pos: [mid[0] + 0.08, mid[1] + (kind === 'two_close' ? 0.03 : 0.1), mid[2] + dist],
        target: [mid[0], mid[1] - (kind === 'two_close' ? 0.1 : 0.2), mid[2]],
        fov: kind === 'two_close' ? 34 : 38,
      };
    }
    case 'hands_touch': {
      const p = c.touchPoint;
      return { pos: [p[0] + 0.1, p[1] + 0.16, p[2] + 0.95 - 0.08 * u], target: [p[0] + 0.12, p[1] + 0.02, p[2]], fov: 32 };
    }
    case 'door_two':
      // Frontal desde la banqueta, separando a ambos ~19°: Daniel (izq.) con la mano en la manija, Elena (der.)
      // esperando; ninguno tapa al otro ni a la manija (lado izquierdo de la hoja)
      return {
        pos: [lerp(0.35, 0.2, u), lerp(1.62, 1.56, u), lerp(1.3, 1.05, u)],
        target: [lerp(-0.12, -0.2, u), lerp(1.14, 1.1, u), -1.9],
        fov: 36,
      };
    case 'wide_exit':
    default:
      // Desde la izquierda: la hoja abierta queda junto a la jamba derecha y no tapa a quien entra
      return {
        pos: [lerp(-0.85, -0.6, u), lerp(1.5, 2.0, u), lerp(1.15, 2.8, u)],
        target: [lerp(0.08, 0.05, u), lerp(1.2, 1.3, u), lerp(F - 0.15, F + 0.1, u)],
        fov: 40,
      };
  }
}

/**
 * Evaluador determinista de «Plática antes de entrar» (misma firma que el de «Frecuencia 404»).
 */
export function evaluatePlaticaEntradaScene(params: {
  timeSec: number;
  project: Frecuencia404Project;
  elenaProps: HumanComputedProportions;
  danielProps: HumanComputedProportions;
  visemeMap?: Record<string, VoiceVisemeCue[]>;
  scheduledDialogues?: readonly ScheduledDialogueEntry[];
  effectiveDurationSec?: number;
}): EvaluatedFrecuencia404Scene {
  const entries = params.scheduledDialogues ?? [];
  const lines = resolvePlaticaLineTimes(entries);
  const { plan } = buildPlan(lines, params.danielProps);
  const total = Math.max(params.effectiveDurationSec ?? 0, plan.total);
  const t = Math.max(0, Math.min(total, params.timeSec));

  // Raíces y ojos (incluye la bajada de cabeza de Daniel sentado)
  const dRoot = samplePath(plan.D.keys, t);
  const eRoot = samplePath(plan.E.keys, t);
  const sitW = (() => {
    const a = plan.D.actions.find((x) => x.id === 'sentado')!;
    return t >= a.endSec ? 0 : t <= a.endSec - 1.0 ? 1 : smooth((a.endSec - t) / 1.0);
  })();
  const D: ActorCtx = { root: dRoot, eye: eyeOf(dRoot, params.danielProps, sitW * 0.36), props: params.danielProps };
  const E: ActorCtx = { root: eRoot, eye: eyeOf(eRoot, params.elenaProps), props: params.elenaProps };
  const doorU = platicaDoorOpenAt(plan.doorT0, t);
  const ctx: SceneCtx = { t, E, D, touchPoint: danielArmPoint(D), doorU };

  const danielEval = evaluateActor({
    who: 'D',
    t,
    plan: plan.D,
    ctx,
    self: D,
    partner: E,
    temperament: CONVERSATION_TEMPERAMENTS.daniel_nervioso,
    seed: 23,
    entries,
    visemeMap: params.visemeMap ?? {},
    characterId: DANIEL.characterId,
    partnerId: ELENA.characterId,
    blinkSlot: 2.6,
    lines,
  });
  // HP2.2: el brazo REAL de Daniel en este instante (FK de su pose) define dónde se apoya la palma de Elena
  const contact = danielArmContact(D, danielEval.actor.frame, eRoot);
  if (contact) {
    ctx.touchPoint = contact.point;
    ctx.touchNormal = contact.normal;
    ctx.danielArmR = contact.arm;
  }
  const elenaEval = evaluateActor({
    who: 'E',
    t,
    plan: plan.E,
    ctx,
    self: E,
    partner: D,
    temperament: CONVERSATION_TEMPERAMENTS.elena_tranquila,
    seed: 11,
    entries,
    visemeMap: params.visemeMap ?? {},
    characterId: ELENA.characterId,
    partnerId: DANIEL.characterId,
    blinkSlot: 3.9,
    lines,
  });
  const elena = elenaEval.actor;
  const daniel = danielEval.actor;
  ctx.danielHandR = danielEval.handR;

  // Plano activo
  let shot = plan.shots[0]!;
  for (const s of plan.shots) if (t >= s.start) shot = s;
  const u = smooth((t - shot.start) / Math.max(0.5, shot.end - shot.start));
  const cam = cameraFor(shot.kind, u, ctx);
  const camShot: Frecuencia404CameraShot = {
    id: `pe_${shot.kind}`,
    label: SHOT_LABEL[shot.kind],
    startSec: shot.start,
    endSec: shot.end,
    fromPos: cam.pos,
    toPos: cam.pos,
    fromTarget: cam.target,
    toTarget: cam.target,
    fov: cam.fov,
  };

  // Subtítulos (sin etiquetas de dirección vocal)
  let activeSubtitle: EvaluatedFrecuencia404Scene['activeSubtitle'] = null;
  if (params.project.subtitlesEnabled) {
    if (entries.length) {
      const live = entries.find((en) => t >= en.startSec && t <= en.endSec + 0.25);
      if (live) activeSubtitle = { speaker: live.characterName, text: cleanDialogueDisplayText(live.text), characterId: live.characterId };
    } else {
      const l = Object.values(lines).find((x) => t >= x.start && t <= x.end + 0.25);
      const seed = l ? PLATICA_LINES.find((s) => s.key === l.key) : undefined;
      if (l && seed) {
        const who = l.who === 'E' ? ELENA : DANIEL;
        activeSubtitle = { speaker: who.characterName, text: cleanDialogueDisplayText(seed.text), characterId: who.characterId };
      }
    }
  }
  const fadeIn = 1 - smooth(t / 0.8);
  const fadeOut = smooth((t - plan.fade[0]) / (plan.fade[1] - plan.fade[0]));
  const speakingName = elena.speaking ? 'Elena' : daniel.speaking ? 'Daniel' : null;

  return {
    timeSec: t,
    act: { id: 'platica_entrada', label: 'Plática antes de entrar', startSec: 0, endSec: total, musicPhaseLabel: 'Tema cálido acústico' },
    shot: camShot,
    camera:
      params.project.cameraMode === 'libre_manual'
        ? { position: [0.4, 1.6, 2.6], target: [0, 1.15, -1.1], fov: 40, isManual: true }
        : { position: cam.pos, target: cam.target, fov: cam.fov, isManual: false },
    elena,
    daniel,
    entityCore: { active: false, speaking: false, energy: 0, colorHex: '#f59e0b', bars: [0, 0, 0, 0, 0, 0, 0, 0], ringRotationRad: 0 },
    activeSubtitle,
    activeEngines: {
      voice: Boolean(speakingName),
      musicPhase: 'Tema cálido acústico',
      sfxActive: 'Exterior: brisa, calle, pasos',
      dialogueActor: speakingName,
      subtitles: params.project.subtitlesEnabled,
    },
    fadeToBlackAlpha: Math.max(fadeIn, fadeOut),
    setState: { doorOpen: doorU },
  };
}
