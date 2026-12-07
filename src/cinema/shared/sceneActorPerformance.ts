/**
 * HUMAN PRESENCE 2.3 — Actuación de actores en escena (compartida por las producciones de diálogo).
 *
 * Reúne la cadena que antes vivía copiada dentro de cada producción: voz real del scheduler → visemas coarticulados →
 * capa corporal conversacional → prosodia visible (cejas/cabeza) → parpadeo propio → mirada → locomoción con pie
 * plantado (caminar/trotar/correr por velocidad real) → `PhysicalActorFrame`. Una producción nueva solo describe
 * su plan (trayectoria, acciones, expresiones, miradas, cámaras); el acting es el mismo para todas.
 *
 * También: guion desde semillas de línea, tiempos reales/estimados de línea y encuadres de conversación.
 */
import type { DialogueBodyAnimationId, DialogueFacialExpressionId, DialogueSceneScript, DialogueTurn } from '../../audio/dialogueEngine';
import { cleanDialogueDisplayText, findActiveScheduledDialogue, type ScheduledDialogueEntry } from '../../audio/dialogueScheduler';
import type { VoiceEmotionId, VoiceVisemeCue } from '../../audio/voiceEngine';
import type { ActingIntensityLevel } from '../../audio/voiceEngine2/performance';
import type { EvaluatedFrecuencia404Actor } from '../audioStudioDemo/frecuencia404Timeline';
import type { PhysicalActorFrame } from '../../humanStudio/humanAnimationEngine';
import type { HumanComputedProportions, HumanExpressionId, HumanJointId, HumanLocomotionModeId } from '../../humanStudio/humanTypes';
import type { HumanFaceChannels } from '../../humanStudio/humanFaceSolver';
import { evaluateConversationBody, type ConversationBodyAction, type ConversationTemperament } from '../../humanStudio/humanConversationBody';
import { blendVisemeCues, evaluateNaturalBlink, evaluateSpeechProsody } from '../../humanStudio/humanFacePerformance';
import { gaitRunness, type PlantedGaitFields } from '../../humanStudio/humanPlantedGait';
import type { Vec3Tuple } from '../../humanStudio/humanIK';

export type V3 = [number, number, number];
export interface SceneRoot {
  x: number;
  z: number;
  yaw: number;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smoothUnit = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
export const lerpNum = (a: number, b: number, u: number) => a + (b - a) * u;
export function lerpAngle(a: number, b: number, u: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * u;
}
export const yawTowards = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, to.z - from.z);

/** Envolvente 0..1 dentro de [a, b] con ataque y relajación (misma forma que la de «Plática antes de entrar»). */
export function cueEnvelope(t: number, a: number, b: number, att = 0.35, rel = 0.45): number {
  if (t <= a || t >= b) return 0;
  return Math.min(smoothUnit((t - a) / Math.min(att, (b - a) * 0.5)), smoothUnit((b - t) / Math.min(rel, (b - a) * 0.5)));
}

/** Punto del mundo al marco raíz del personaje ({x,y,z}: el formato de la capa corporal). */
export function worldToLocal(root: { x: number; z: number }, yaw: number, p: V3): Vec3Tuple {
  const dx = p[0] - root.x;
  const dz = p[2] - root.z;
  return { x: Math.cos(yaw) * dx - Math.sin(yaw) * dz, y: p[1], z: Math.sin(yaw) * dx + Math.cos(yaw) * dz };
}
export function localToWorld(root: { x: number; z: number }, yaw: number, l: V3): V3 {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [root.x + l[0] * c + l[2] * s, l[1], root.z - l[0] * s + l[2] * c];
}
/** Ojos reales del esqueleto (props.eyeY), un poco al frente del centro de la cabeza. */
export function actorEyeWorld(root: SceneRoot, props: HumanComputedProportions, dropY = 0): V3 {
  const fwd = props.headD * 0.45;
  return [root.x + Math.sin(root.yaw) * fwd, props.eyeY - dropY, root.z + Math.cos(root.yaw) * fwd];
}

// ── Guion y tiempos de línea ────────────────────────────────────────────────
export interface SceneCastMember {
  characterId: string;
  characterName: string;
  profileId: string;
}
export interface SceneLineSeed<W extends string = string> {
  key: string;
  who: W;
  text: string;
  emotion: VoiceEmotionId;
  intensity: ActingIntensityLevel;
  pause: number;
  facial: DialogueFacialExpressionId;
  body: DialogueBodyAnimationId;
}
export interface SceneLineTime<W extends string = string> {
  key: string;
  who: W;
  start: number;
  end: number;
}

/** Guion Voice Engine 2.0 desde semillas (ids `${prefix}_NN_key`, la mirada va al otro personaje). */
export function createDialogueScriptFromSeeds<W extends string>(opts: {
  id: string;
  title: string;
  description: string;
  idPrefix: string;
  cast: Record<W, SceneCastMember>;
  lines: readonly SceneLineSeed<W>[];
  createdAt: string;
}): DialogueSceneScript {
  const members = Object.values(opts.cast) as SceneCastMember[];
  return {
    id: opts.id,
    title: opts.title,
    description: opts.description,
    characterVoiceMap: Object.fromEntries(members.map((m) => [m.characterId, m.profileId])),
    voiceEngine: 'formant_es_mx_v2',
    createdAt: opts.createdAt,
    turns: opts.lines.map((l, i) => {
      const who = opts.cast[l.who];
      const other = members.find((m) => m.characterId !== who.characterId) ?? who;
      return {
        id: `${opts.idPrefix}_${String(i + 1).padStart(2, '0')}_${l.key}`,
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
        gazeTargetId: other.characterId,
        voiceEngine: 'formant_es_mx_v2',
      } satisfies DialogueTurn;
    }),
  };
}

/**
 * Tiempos de cada línea: los REALES del scheduler si están todas; si no (vista previa sin audio compilado), una
 * estimación por texto (~0.072 s por carácter) desde `introSec`.
 */
export function createLineTimeResolver<W extends string>(opts: { idPrefix: string; lines: readonly SceneLineSeed<W>[]; introSec: number }) {
  const cache = new WeakMap<object, Record<string, SceneLineTime<W>>>();
  let estimated: Record<string, SceneLineTime<W>> | null = null;
  const re = new RegExp(`^${opts.idPrefix}_\\d+_`);
  return (entries?: readonly ScheduledDialogueEntry[]): Record<string, SceneLineTime<W>> => {
    if (entries && entries.length > 0) {
      const hit = cache.get(entries);
      if (hit) return hit;
      const out: Record<string, SceneLineTime<W>> = {};
      for (const e of entries) {
        const key = e.id.replace(re, '');
        const seed = opts.lines.find((l) => l.key === key);
        if (seed) out[key] = { key, who: seed.who, start: e.startSec, end: e.endSec };
      }
      if (Object.keys(out).length === opts.lines.length) {
        cache.set(entries, out);
        return out;
      }
    }
    if (estimated) return estimated;
    const out: Record<string, SceneLineTime<W>> = {};
    let cursor = opts.introSec;
    for (const l of opts.lines) {
      const clean = cleanDialogueDisplayText(l.text);
      const dur = Math.max(0.55, clean.length * 0.072 + (l.text.includes('[risa]') ? 0.6 : 0));
      out[l.key] = { key: l.key, who: l.who, start: cursor, end: cursor + dur };
      cursor += dur + Math.max(0.32, l.pause);
    }
    estimated = out;
    return out;
  };
}

// ── Expresiones y mirada ────────────────────────────────────────────────────
export interface ExpressionCue {
  a: number;
  b: number;
  blend: Partial<Record<HumanExpressionId, number>>;
  att?: number;
  rel?: number;
}
/** Mezcla de expresiones: base + señales con envolvente + pistas del cuerpo, normalizada (suma ≤ 1.15). */
export function blendExpressionCues(
  t: number,
  base: Partial<Record<HumanExpressionId, number>>,
  cues: readonly ExpressionCue[],
  hints: Partial<Record<HumanExpressionId, number>> = {}
): Partial<Record<HumanExpressionId, number>> {
  const out: Partial<Record<HumanExpressionId, number>> = { ...base };
  for (const c of cues) {
    const w = cueEnvelope(t, c.a, c.b, c.att ?? 0.3, c.rel ?? 0.45);
    if (w <= 0) continue;
    for (const [k, v] of Object.entries(c.blend) as [HumanExpressionId, number][]) out[k] = (out[k] ?? 0) + v * w;
  }
  for (const [k, v] of Object.entries(hints) as [HumanExpressionId, number][]) out[k] = Math.max(out[k] ?? 0, v);
  const sum = Object.values(out).reduce((a, v) => a + (v ?? 0), 0);
  if (sum > 1.15) for (const k of Object.keys(out) as HumanExpressionId[]) out[k] = (out[k] ?? 0) * (1.15 / sum);
  return out;
}

export interface GazeCue {
  a: number;
  b: number;
  target: V3 | (() => V3);
}

// ── Encuadres de conversación (reutilizables) ───────────────────────────────
function norm2(x: number, z: number): [number, number] {
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
}
/** Primer plano de `subject` (ojos) ligeramente girado hacia `other`; `push` acerca, `low` baja la cámara. */
export function closeUpCamera(subject: V3, other: V3, dist: number, push: number, low = 0): { pos: V3; target: V3 } {
  const [ox, oz] = norm2(other[0] - subject[0], other[2] - subject[2]);
  const [dx, dz] = norm2(ox * 0.55, oz * 0.55 + 0.8);
  const d = dist - push;
  return {
    pos: [subject[0] + dx * d, subject[1] + 0.025 - low, subject[2] + dz * d],
    target: [subject[0] + ox * 0.03, subject[1] - 0.06 + low * 0.3, subject[2] + oz * 0.03],
  };
}
/** Sobre el hombro de `fg` mirando a `subject` (lateral hacia +z, el lado de cámara). */
export function overShoulderCamera(subject: V3, fg: V3, push: number, side = 0.55): { pos: V3; target: V3 } {
  const [bx, bz] = norm2(fg[0] - subject[0], fg[2] - subject[2]);
  let [lx, lz] = [-bz, bx];
  if (lz < 0) [lx, lz] = [-lx, -lz];
  const back = 0.78 - push;
  return {
    pos: [fg[0] + bx * back + lx * side, fg[1] + 0.06, fg[2] + bz * back + lz * side],
    target: [subject[0] + bx * 0.12, subject[1] - 0.06, subject[2] + bz * 0.12],
  };
}

// ── Evaluación del actor ────────────────────────────────────────────────────
export interface SceneActorLocomotion {
  /** Modo del motor (el régimen caminar/trotar/correr sale de la velocidad real; 'trotar' da una inclinación continua). */
  mode: HumanLocomotionModeId;
  fields: PlantedGaitFields;
}

export interface SceneActorInput {
  t: number;
  seed: number;
  props: HumanComputedProportions;
  temperament: ConversationTemperament;
  characterId: string;
  partnerId: string;
  root: SceneRoot;
  /** Ojos del otro personaje (mundo): mirada por defecto y orientación de la capa corporal. */
  partnerEye: V3;
  entries: readonly ScheduledDialogueEntry[];
  visemeMap: Record<string, VoiceVisemeCue[]>;
  /** Tiempos estimados por personaje cuando aún no hay audio compilado (solo vista previa). */
  estimatedLines: readonly { characterId: string; start: number; end: number }[];
  actions: readonly ConversationBodyAction[];
  expressionBase: Partial<Record<HumanExpressionId, number>>;
  expressionCues: readonly ExpressionCue[];
  gazeCues?: readonly GazeCue[];
  blinkSlot: number;
  doubleBlinkChance?: number;
  expressiveness?: number;
  /** Locomoción con pie plantado (o null/indefinido quieto). */
  locomotion?: SceneActorLocomotion | null;
  /** 0..1 agitación tras el ejercicio: respiración por la boca, pecho y hombros (decae sola en la producción). */
  exertion?: number;
  seatHeight?: number;
}

export interface SceneActorResult {
  actor: EvaluatedFrecuencia404Actor;
  eye: V3;
  /** Peso 0..1 del régimen de carrera aplicado (para cámara/sonido). */
  runWeight: number;
}

const LEG_JOINTS: HumanJointId[] = ['hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR'];

export function evaluateSceneActor(inp: SceneActorInput): SceneActorResult {
  const { t, root, props } = inp;
  const eye = actorEyeWorld(root, props);
  // Habla real (scheduler) + línea de gestos (la activa o, 0.9 s después, la última: retracción suave)
  const entry = inp.entries.length ? findActiveScheduledDialogue(inp.entries, t, inp.characterId) : undefined;
  let gestureEntry = entry;
  if (!gestureEntry) {
    for (const e of inp.entries) {
      if (e.characterId !== inp.characterId || t < e.endSec || t > e.endSec + 0.9) continue;
      if (!gestureEntry || e.endSec > gestureEntry.endSec) gestureEntry = e;
    }
  }
  const cuesOf = (e: ScheduledDialogueEntry) => (e.visemes && e.visemes.length > 0 ? e.visemes : inp.visemeMap[e.id] ?? []);
  let speaking = false;
  let speechTime = -1;
  let energy = 0;
  let visemeBlend: { id: PhysicalActorFrame['viseme'] & string; weight: number }[] = [];
  if (entry) {
    speechTime = t - entry.startSec;
    speaking = true;
    visemeBlend = blendVisemeCues(cuesOf(entry), speechTime).map((c) => ({ id: c.id, weight: c.weight * 0.95 }));
    energy = Math.min(1, visemeBlend.reduce((a, c) => a + c.weight, 0) * 0.9);
  } else if (!inp.entries.length) {
    for (const l of inp.estimatedLines) {
      if (l.characterId === inp.characterId && t >= l.start && t <= l.end) {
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
    : inp.estimatedLines.some((l) => l.characterId === inp.partnerId && t >= l.start && t <= l.end);

  const body = evaluateConversationBody({
    t,
    seed: inp.seed,
    props,
    temperament: inp.temperament,
    speaking,
    speechEnergy: energy,
    speechTime: gestureEntry ? t - gestureEntry.startSec : speechTime,
    speechCues: gestureEntry ? cuesOf(gestureEntry) : undefined,
    speechQuestion: gestureEntry ? /\?\s*$/.test(gestureEntry.cleanText || gestureEntry.text) : false,
    listening: partnerSpeaking,
    partnerHeadLocal: worldToLocal(root, root.yaw, inp.partnerEye),
    actions: inp.actions,
    seatHeight: inp.seatHeight,
  });

  // Locomoción: piernas y pelvis del motor de marcha; brazos y tronco se mezclan de forma CONTINUA con la capa
  // corporal según el régimen (caminando un gesto puede tomar el brazo; corriendo mandan el braceo y la inclinación).
  const joints: Partial<Record<HumanJointId, [number, number, number]>> = { ...body.joints };
  const loco = inp.locomotion;
  const moving = Boolean(loco && (loco.fields.locomotionBlend ?? 0) > 0.01);
  let jointOverrideWeights: PhysicalActorFrame['jointOverrideWeights'];
  let locomotionArmsWeight = 0;
  let runWeight = 0;
  if (loco && moving) {
    for (const j of LEG_JOINTS) delete joints[j];
    const blend = loco.fields.locomotionBlend ?? 1;
    runWeight = gaitRunness(loco.fields.locomotionSpeed ?? 0, props.legLength) * blend;
    const wL = smoothUnit(body.armActive.L / 0.35) * (1 - runWeight);
    const wR = smoothUnit(body.armActive.R / 0.35) * (1 - runWeight);
    const trunk = 1 - runWeight;
    jointOverrideWeights = { shoulderL: wL, elbowL: wL, shoulderR: wR, elbowR: wR, spine: trunk, chest: trunk };
    locomotionArmsWeight = 0.8 + 0.2 * runWeight;
  }

  const blend = blendExpressionCues(t, inp.expressionBase, inp.expressionCues, body.expressionHints);
  let main: HumanExpressionId = 'neutral';
  let mainW = 0;
  for (const [k, v] of Object.entries(blend) as [HumanExpressionId, number][]) {
    if (v > mainW) {
      main = k;
      mainW = v;
    }
  }
  const face: HumanFaceChannels = { ...body.face };
  face.blink = evaluateNaturalBlink(t, inp.seed * 3.1, { slotSec: inp.blinkSlot, doubleChance: inp.doubleBlinkChance ?? 0.16 });
  if (entry && speaking) {
    const cues = cuesOf(entry);
    const dur = Math.max(0.2, entry.endSec - entry.startSec);
    const win = smoothUnit(speechTime / 0.15) * smoothUnit((dur - speechTime) / 0.3);
    const pr = evaluateSpeechProsody(cues, speechTime, {
      question: /\?\s*$/.test(entry.cleanText || entry.text),
      expressiveness: inp.expressiveness ?? 1,
      seed: inp.seed,
    });
    face.browLift = (face.browLift ?? 0) + pr.browLift * win;
    const h = joints.head ?? [0, 0, 0];
    joints.head = [h[0] + pr.headNod * win, h[1], h[2] + pr.headTilt * win];
  }
  // Agitación tras correr: respiración rápida por la boca (≈1.1 Hz), pecho y hombros que suben y bajan.
  const ex = clamp01(inp.exertion ?? 0);
  if (ex > 0.01) {
    const br = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * (0.8 + 0.4 * ex) + inp.seed);
    const silent = speaking ? 0.35 : 1;
    face.jaw = Math.max(face.jaw ?? 0, (0.1 + 0.16 * br) * ex * silent);
    const c = joints.chest ?? [0, 0, 0];
    joints.chest = [c[0] - 0.035 * br * ex, c[1], c[2]];
    for (const k of ['shoulderL', 'shoulderR'] as const) {
      const s = joints[k];
      if (s) joints[k] = [s[0], s[1], s[2] + (k === 'shoulderL' ? 1 : -1) * 0.025 * br * ex];
    }
  }

  // Mirada: al otro por defecto; señales con envolvente; manos/teléfono cuando el cuerpo lo pide; desvíos al pensar
  let gaze: V3 = [inp.partnerEye[0], inp.partnerEye[1], inp.partnerEye[2]];
  for (const g of inp.gazeCues ?? []) {
    const w = cueEnvelope(t, g.a, g.b, 0.22, 0.3);
    if (w <= 0) continue;
    const p = typeof g.target === 'function' ? g.target() : g.target;
    gaze = [lerpNum(gaze[0], p[0], w), lerpNum(gaze[1], p[1], w), lerpNum(gaze[2], p[2], w)];
  }
  if (body.partnerGaze < 1) {
    const down = localToWorld(root, root.yaw, [0, eye[1] - 0.42, 0.32]);
    const k = body.partnerGaze;
    gaze = [lerpNum(down[0], gaze[0], k), lerpNum(down[1], gaze[1], k), lerpNum(down[2], gaze[2], k)];
  }
  const off = body.gazeOffsetDeg;
  if (off.yaw !== 0 || off.pitch !== 0) {
    const dx = gaze[0] - eye[0];
    const dz = gaze[2] - eye[2];
    const dist = Math.max(0.4, Math.hypot(dx, dz));
    const sy = Math.tan((off.yaw * Math.PI) / 180) * dist;
    const sp = Math.tan((off.pitch * Math.PI) / 180) * dist;
    gaze = [gaze[0] + (-dz / dist) * sy, gaze[1] + sp, gaze[2] + (dx / dist) * sy];
  }

  // Manos: puño suelto al correr (sin dedos rígidos), la pose del cuerpo al caminar o quieto
  const fist = runWeight > 0.45;
  const frame: PhysicalActorFrame = {
    rootPos: [0, 0, 0],
    rootRotY: 0,
    pelvisPos: body.pelvisPos,
    jointOverrides: joints,
    leftArmIK: null,
    rightArmIK: null,
    leftHandPose: fist ? 'puno' : body.leftHandPose,
    rightHandPose: fist ? 'puno' : body.rightHandPose,
    leftHandFingers: fist ? {} : body.leftHandFingers,
    rightHandFingers: fist ? {} : body.rightHandFingers,
    expression: main,
    expressionWeight: Math.max(0.3, mainW),
    expressionBlend: blend,
    viseme: visemeBlend[0]?.id ?? 'silencio',
    visemeStrength: visemeBlend[0]?.weight ?? 0,
    visemeBlend,
    face,
    gazeTargetWorld: { x: gaze[0], y: gaze[1], z: gaze[2] },
    headFollowTarget: body.headFollow * (moving ? lerpNum(0.6, 0.25, runWeight) : 1),
    locomotionOverride: moving ? loco!.mode : undefined,
    ...(moving ? loco!.fields : {}),
    locomotionArmsWeight,
    jointOverrideWeights,
  };
  return {
    actor: { worldPos: [root.x, 0, root.z], worldYaw: root.yaw, frame, speaking, holdingMug: false, holdingPhone: body.holdingPhone },
    eye,
    runWeight,
  };
}
