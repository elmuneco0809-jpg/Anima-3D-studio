/**
 * Director de «La ciencia de sentarse»: lee la línea de tiempo editable y devuelve, para cada instante, el estado
 * completo de la escena (poses, rostros, miradas, cámara, gráficos, subtítulo, transición). Puro y determinista:
 * la vista previa y la exportación llaman a la misma función → lo que se ve es lo que se exporta.
 */
import { FLOOR_SEAT_SPEC, FURNITURE_LIBRARY, furnitureToWorld, type FurniturePlacement, type FurnitureSpec } from '../../humanStudio/furnitureLibrary';
import {
  estimateCenterOfMass,
  applyBodyPose,
  planSit,
  sampleSitAction,
  sitSampleToWorld,
  sitTimes,
  type BodyPose,
  type SeatRig,
  type SitPlan,
  type SitSample,
  type SitTimeline,
} from '../../humanStudio/humanSeatInteraction';
import {
  applyGesture,
  blendMoods,
  gestureEnvelope,
  planGestureKeyPoses,
  type GestureKeyPose,
  type HumanGestureId,
} from '../../humanStudio/humanGestureLibrary';
import { evaluateNaturalBlink } from '../../humanStudio/humanFacePerformance';
import type { HumanExpressionId, HumanHandPoseId } from '../../humanStudio/humanTypes';
import type { HumanFaceChannels } from '../../humanStudio/humanFaceSolver';
import { clipsAt, clipsOfTrack, type CinematicTimelineProject, type TimelineClip } from '../../editor/cinematicTimeline';
import { assemblySchedule } from '../shared/storyProps';
import {
  SILLA_ARM,
  SILLA_CLAP,
  SILLA_DAM,
  SILLA_HAMMER,
  SILLA_NEW_CHAIR,
  SILLA_PLACEMENT,
  SILLA_SCIENTISTS,
  type CameraShotPayload,
  type MarkPayload,
  type PropPayload,
  type SillaPropId,
  type GesturePayload,
  type GraphicPayload,
  type MoodPayload,
  type ScenePayload,
  type SillaSceneId,
  type SitActionPayload,
  type SubtitlePayload,
  type TransitionPayload,
  type V3,
} from './sillaProject';

export type SillaActorId = 'daniel' | 'cientifica' | 'cientifico';
export const SILLA_ACTORS: readonly SillaActorId[] = ['daniel', 'cientifica', 'cientifico'];

export interface SillaActorState {
  rootPos: V3;
  rootYaw: number;
  pose: BodyPose;
  handL: HumanHandPoseId;
  handR: HumanHandPoseId;
  expressionBlend: Partial<Record<HumanExpressionId, number>>;
  face: Partial<HumanFaceChannels>;
  /** Punto del mundo al que mira; null = a la cámara (lo resuelve el renderizador). */
  gaze: V3 | null;
  headFollow: number;
}

export interface SillaCameraState {
  shot: string;
  pos: V3;
  target: V3;
  fov: number;
  follow?: CameraShotPayload['follow'];
  roll: number;
  shake: V3;
  focus: number;
}

export interface SillaFrameState {
  t: number;
  scene: SillaSceneId;
  sitPhase: SitSample['phase'];
  sitContacts: SitSample['contacts'];
  actors: Record<SillaActorId, SillaActorState>;
  camera: SillaCameraState | null;
  graphics: { clip: TimelineClip; payload: GraphicPayload; local: number; u: number }[];
  subtitle: { payload: SubtitlePayload; local: number; u: number; clip: TimelineClip } | null;
  transition: { payload: TransitionPayload; u: number } | null;
  props: SillaPropsState;
}

/** Estado de la utilería en un instante (lo dibuja el set; puro y determinista). */
export interface SillaPropsState {
  /** Silla original: escala (1 = normal, 0 = esfumada) y «puf» 0..1 (fuera de (0,1) no se ve). */
  chairScale: number;
  poof: number;
  confetti: { local: number; fade: number };
  dam: { rise: number; flow: number; turbineAngle: number; power: number };
  cable: { power: number };
  arm: { appear: number; tip: V3; weld: number };
  /** Piezas de la silla nueva (asiento, patas, respaldo…) con su crecimiento 0..1, en el orden de montaje. */
  newChair: { parts: number[] };
  money: { local: number; fade: number };
  hardHat: boolean;
  hammer: boolean;
}

/** Orden de montaje de la silla nueva (nombres de las piezas de `buildFurnitureMesh`). */
export const SILLA_NEW_CHAIR_PARTS = ['pata_0', 'pata_1', 'pata_2', 'pata_3', 'asiento', 'respaldo'] as const;

/** Una acción de sentarse ya planificada: plan del cuerpo, colocación en el mundo y su línea de tiempo. */
export interface PlannedSitAction {
  clipId: string;
  plan: SitPlan;
  placement: FurniturePlacement;
  tl: SitTimeline;
  startSec: number;
}

export interface SillaPerformancePlan {
  spec: FurnitureSpec;
  /** Plan de la silla (la primera acción): referencia para gráficos y medidas. */
  sit: SitPlan;
  /** Todas las acciones de la pista «accion», en orden. */
  actions: PlannedSitAction[];
  rigs: Record<SillaActorId, SeatRig>;
  standPose: Record<SillaActorId, BodyPose>;
  /** Trayectoria del centro de masa de Daniel durante la bajada (mundo) — para el gráfico científico. */
  comPath: V3[];
  /** Reparto estático del peso sentado (modelo de dos apoyos: isquiones y pies). */
  seatedLoad: { seatFrac: number; feetFrac: number; comWorld: V3; seatPoint: V3; feetPoint: V3 };
  gestureCache: Map<string, GestureKeyPose>;
}

const smooth = (x: number) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};
const ease = (u: number, e: CameraShotPayload['ease']) =>
  e === 'lineal' ? u : e === 'entrada' ? u * u : e === 'salida' ? 1 - (1 - u) * (1 - u) : smooth(u);
const lerp3 = (a: V3, b: V3, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];

export function sitTimelineFromClip(clip: TimelineClip): SitTimeline {
  const a = clip.payload as unknown as SitActionPayload;
  const tl: SitTimeline = { startSec: clip.startSec, turnSec: a.turnSec, prepSec: a.prepSec, descentSec: a.descentSec, settleSec: a.settleSec };
  if (a.crossAtSec !== undefined) tl.cross = { startSec: clip.startSec + a.crossAtSec, endSec: clip.startSec + clip.durationSec + 60, durSec: 0.75 };
  if (a.standAtSec !== undefined) tl.standSec = clip.startSec + a.standAtSec;
  return tl;
}

/** Planifica todo lo que depende de los cuerpos (una vez por elenco; ~1 s en escritorio). */
export function planSillaPerformance(rigs: Record<SillaActorId, SeatRig>, project: CinematicTimelineProject): SillaPerformancePlan {
  const spec = FURNITURE_LIBRARY[SILLA_PLACEMENT.id];
  const sit = planSit(rigs.daniel, spec);
  // acciones: cada una con su mueble y colocación; «actor» = donde quedó parado tras la acción anterior
  const actions: PlannedSitAction[] = [];
  let lastStand: { pos: V3; yaw: number } | null = null;
  for (const clip of clipsOfTrack(project, 'accion')) {
    const a = clip.payload as unknown as SitActionPayload;
    const floor = a.furniture === 'suelo';
    const plan = floor ? planSit(rigs.daniel, FLOOR_SEAT_SPEC) : sit;
    let placement: FurniturePlacement;
    if (a.placement === 'actor' && lastStand) {
      // la raíz de pie de este plan (de espaldas al asiento, giro local 0) coincide con donde está el actor
      const c = Math.cos(lastStand.yaw);
      const sn = Math.sin(lastStand.yaw);
      const r = plan.rootLocal;
      placement = { id: floor ? 'suelo' : SILLA_PLACEMENT.id, rotY: lastStand.yaw, position: [lastStand.pos[0] - (r[0] * c + r[2] * sn), lastStand.pos[1], lastStand.pos[2] - (-r[0] * sn + r[2] * c)] };
    } else if (a.placement && a.placement !== 'actor') placement = { id: floor ? 'suelo' : SILLA_PLACEMENT.id, position: a.placement.position, rotY: a.placement.rotY };
    else placement = { ...SILLA_PLACEMENT, id: floor ? 'suelo' : SILLA_PLACEMENT.id };
    const tl = sitTimelineFromClip(clip);
    actions.push({ clipId: clip.id, plan, placement, tl, startSec: clip.startSec });
    const end = sitTimes(tl).tUp !== undefined ? plan.exit : null;
    if (end) lastStand = { pos: furnitureToWorld(placement, end.rootLocal), yaw: placement.rotY + end.yaw };
  }
  const standPose = Object.fromEntries(
    SILLA_ACTORS.map((id) => [id, id === 'daniel' ? sit.standPose : { pelvisPos: [0, (rigs[id].proportions as unknown as { hipY: number }).hipY, 0] as V3, joints: {} }])
  ) as Record<SillaActorId, BodyPose>;
  // trayectoria del CM durante la bajada (medida con Winter 2009 sobre la pose real)
  const actionClip = clipsOfTrack(project, 'accion')[0];
  const comPath: V3[] = [];
  if (actionClip) {
    const tl = sitTimelineFromClip(actionClip);
    const T = sitTimes(tl);
    for (let i = 0; i <= 24; i++) {
      const t = T.tTurn + ((T.tSeat - T.tTurn) * i) / 24;
      const s = sampleSitAction(sit, tl, t);
      applyBodyPose(rigs.daniel, s.pose);
      const c = estimateCenterOfMass(rigs.daniel);
      const w = sitSampleToWorld(s, SILLA_PLACEMENT);
      const cy = Math.cos(w.rootYaw);
      const sy = Math.sin(w.rootYaw);
      comPath.push([w.rootPos[0] + c.x * cy + c.z * sy, w.rootPos[1] + c.y, w.rootPos[2] - c.x * sy + c.z * cy]);
    }
  }
  // reparto del peso sentado: equilibrio de momentos en el plano sagital entre isquiones (asiento) y pies
  applyBodyPose(rigs.daniel, sit.seatedPose);
  const com = estimateCenterOfMass(rigs.daniel);
  const toW = (x: number, y: number, z: number): V3 => furnitureToWorld(SILLA_PLACEMENT, [sit.rootLocal[0] + x, sit.rootLocal[1] + y, sit.rootLocal[2] + z]);
  const seatZ = sit.metrics.seatedPelvis[2] - 0.02;
  const feetZ = (sit.contact.ankles.L[2] + sit.contact.ankles.R[2]) / 2 + 0.05;
  const comZ = com.z + sit.rootLocal[2];
  const feetFrac = Math.min(1, Math.max(0, (comZ - seatZ) / Math.max(1e-3, feetZ - seatZ)));
  const seatedLoad = {
    seatFrac: 1 - feetFrac,
    feetFrac,
    comWorld: toW(com.x, com.y, com.z),
    seatPoint: furnitureToWorld(SILLA_PLACEMENT, [0, spec.seat!.pos[1], seatZ]),
    feetPoint: furnitureToWorld(SILLA_PLACEMENT, [0, 0, feetZ]),
  };
  applyBodyPose(rigs.daniel, sit.standPose);
  return { spec, sit, actions, rigs, standPose, comPath, seatedLoad, gestureCache: new Map() };
}

/** Acción vigente en `t`: la última que ya empezó (o la primera, antes de todas). */
export function activeSitAction(plan: SillaPerformancePlan, t: number): PlannedSitAction | null {
  let cur: PlannedSitAction | null = plan.actions[0] ?? null;
  for (const a of plan.actions) if (a.startSec <= t) cur = a;
  return cur;
}

/** Marca de bloqueo vigente de un actor (si hay). */
export function activeMark(project: CinematicTimelineProject, actor: SillaActorId, t: number): MarkPayload | null {
  for (const c of clipsAt(project, t, 'utileria')) {
    const m = c.payload as unknown as MarkPayload;
    if (m.kind === 'marca' && m.actor === actor) return m;
  }
  return null;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Estado de la utilería según los clips de la pista «utileria» (tiempo local de cada clip). */
export function evaluateSillaProps(project: CinematicTimelineProject, t: number): SillaPropsState {
  const clip = (id: SillaPropId) => clipsOfTrack(project, 'utileria').find((c) => (c.payload as unknown as PropPayload).prop === id);
  const local = (id: SillaPropId) => {
    const c = clip(id);
    return c ? { l: t - c.startSec, d: c.durationSec, on: t >= c.startSec && t < c.startSec + c.durationSec } : { l: -1, d: 0, on: false };
  };
  const vanish = local('silla_desaparece');
  const chairScale = vanish.l < 0 ? 1 : 1 - smooth(vanish.l / 0.22);
  const poof = vanish.l >= 0 && vanish.l < 0.75 ? vanish.l / 0.75 : 0;
  const conf = local('confeti');
  const presa = local('presa');
  const rise = presa.l < 0 ? 0 : clamp01(presa.l / 1.2);
  const flow = presa.l < 0 ? 0 : smooth((presa.l - 1.1) / 0.6);
  const el = local('electricidad');
  const power = el.l < 0 ? 0 : smooth(el.l / 0.5);
  // turbina: rampa lineal de velocidad (0 → 9 rad/s en 0,8 s) integrada analíticamente
  const tt = Math.max(0, el.l);
  const turbineAngle = tt < 0.8 ? (9 * tt * tt) / (2 * 0.8) : 9 * (0.4 + (tt - 0.8));
  const arm = local('brazo_robot');
  const appear = arm.l < 0 ? 0 : clamp01(arm.l / 0.6);
  // montaje de la silla nueva: de 0,6 s a 2,35 s del clip (6 piezas), luego la punta se retira a reposo
  const parts = SILLA_NEW_CHAIR_PARTS.map(() => 0);
  const toArm = (w: V3): V3 => [w[0] - SILLA_ARM.position[0], w[1] - SILLA_ARM.position[1], w[2] - SILLA_ARM.position[2]];
  const rest = toArm([SILLA_ARM.position[0] + 0.25, 0.95, SILLA_ARM.position[2] + 0.35]);
  let tip: V3 = rest;
  let weld = 0;
  const bu = arm.l < 0.6 ? -1 : (arm.l - 0.6) / 1.75;
  if (bu >= 0) {
    const sch = assemblySchedule(SILLA_NEW_CHAIR_PARTS.length, bu);
    for (let i = 0; i < parts.length; i++) parts[i] = i < sch.index ? 1 : i === sch.index ? sch.build : 0;
    if (bu >= 1) parts.fill(1);
    const target = (i: number): V3 => {
      const p = SILLA_NEW_CHAIR_TARGETS[i]!;
      return toArm([SILLA_NEW_CHAIR.position[0] + p[0], SILLA_NEW_CHAIR.position[1] + p[1], SILLA_NEW_CHAIR.position[2] + p[2]]);
    };
    if (bu < 1) {
      const from = sch.index === 0 ? rest : target(sch.index - 1);
      const to = target(sch.index);
      tip = [from[0] + (to[0] - from[0]) * sch.move, from[1] + (to[1] - from[1]) * sch.move + 0.12 * Math.sin(Math.PI * sch.move), from[2] + (to[2] - from[2]) * sch.move];
      weld = sch.build > 0 && sch.build < 1 ? 1 : 0;
    } else {
      const k = smooth((arm.l - 2.35) / 0.6);
      const last = target(parts.length - 1);
      tip = [last[0] + (rest[0] - last[0]) * k, last[1] + (rest[1] - last[1]) * k, last[2] + (rest[2] - last[2]) * k];
    }
  }
  const money = local('dinero');
  const hat = local('casco_martillo');
  return {
    chairScale,
    poof,
    confetti: { local: conf.on ? conf.l : -1, fade: conf.on ? smooth((conf.d - conf.l) / 0.5) : 0 },
    dam: { rise, flow, turbineAngle, power },
    cable: { power: el.on ? power : 0 },
    arm: { appear, tip, weld },
    newChair: { parts: appear > 0 ? parts : parts.map(() => 0) },
    money: { local: money.on ? money.l : -1, fade: money.on ? smooth((money.d - money.l) / 0.25) : 0 },
    hardHat: hat.on,
    hammer: hat.on,
  };
}

/** Puntos de trabajo (local de la silla nueva) donde la herramienta construye cada pieza (encima de la pieza). */
const SILLA_NEW_CHAIR_TARGETS: readonly V3[] = (() => {
  const f = FURNITURE_LIBRARY[SILLA_NEW_CHAIR.id];
  return SILLA_NEW_CHAIR_PARTS.map((id) => {
    const b = f.colliders.find((c) => c.id === id)!;
    return [b.center[0], b.center[1] + b.half[1] + 0.03, b.center[2]] as V3;
  });
})();

function actorRoot(project: CinematicTimelineProject, actor: SillaActorId, s: SitSample, placement: FurniturePlacement, t: number): { rootPos: V3; rootYaw: number } {
  const m = activeMark(project, actor, t);
  if (m) return { rootPos: m.pos, rootYaw: m.yaw };
  if (actor === 'daniel') return sitSampleToWorld(s, placement);
  return { rootPos: SILLA_SCIENTISTS[actor].pos, rootYaw: SILLA_SCIENTISTS[actor].yaw };
}

/** Hacia dónde mira cada quien según el tramo de la historia (punto de interés del mundo). */
function storyGaze(scene: SillaSceneId, t: number, danielHead: V3, props: SillaPropsState): V3 | null {
  switch (scene) {
    case 'F':
      return [SILLA_DAM.position[0], 0.75, SILLA_DAM.position[2]];
    case 'G':
      return t < 21.9 ? [-0.5, 0.35, -1.6] : [SILLA_ARM.position[0] + props.arm.tip[0], SILLA_ARM.position[1] + props.arm.tip[1], SILLA_ARM.position[2] + props.arm.tip[2]];
    case 'H':
      return [-0.25, 1.9, -0.3];
    default:
      return null;
  }
}

function toLocal(root: { rootPos: V3; rootYaw: number }, w: V3): V3 {
  const dx = w[0] - root.rootPos[0];
  const dz = w[2] - root.rootPos[2];
  const c = Math.cos(root.rootYaw);
  const s = Math.sin(root.rootYaw);
  return [dx * c - dz * s, w[1] - root.rootPos[1], dx * s + dz * c];
}

function keyPose(plan: SillaPerformancePlan, actor: SillaActorId, gesture: HumanGestureId, ctx: 'de_pie' | 'sentado' | 'cruzado', base: BodyPose, targetLocal?: V3, seatId?: string): GestureKeyPose {
  const k = `${actor}|${gesture}|${ctx}|${seatId ?? ''}|${targetLocal ? targetLocal.map((v) => v.toFixed(2)).join(',') : ''}`;
  let kp = plan.gestureCache.get(k);
  if (!kp) {
    kp = planGestureKeyPoses(plan.rigs[actor], base, { pointTargetLocal: targetLocal, seated: ctx !== 'de_pie' })[gesture];
    plan.gestureCache.set(k, kp);
  }
  return kp;
}

const SEAT_LOOK: V3 = [SILLA_PLACEMENT.position[0], SILLA_PLACEMENT.position[1] + 0.5, SILLA_PLACEMENT.position[2]];

export function evaluateSillaFrame(project: CinematicTimelineProject, plan: SillaPerformancePlan, t: number): SillaFrameState {
  const sceneClip = clipsAt(project, t, 'escena')[0] ?? clipsOfTrack(project, 'escenas').slice(-1)[0];
  const scene = ((sceneClip?.payload as unknown as ScenePayload | undefined)?.scene ?? 'A') as SillaSceneId;
  const act = activeSitAction(plan, t);
  const placement: FurniturePlacement = act?.placement ?? SILLA_PLACEMENT;
  const sitPlan = act?.plan ?? plan.sit;
  const danielMark = activeMark(project, 'daniel', t);
  const sampled = sampleSitAction(sitPlan, act?.tl ?? { startSec: 1e9 }, t);
  // con una marca de bloqueo, Daniel está de pie en ella (fuera de cualquier acción)
  const sit: SitSample = danielMark ? { ...sampled, phase: 'erguido', pose: plan.sit.standPose, handPose: 'relajada', lookAtLocal: null, contacts: { seat: false, back: false, feet: true, hands: false } } : sampled;
  const seatedCtx: 'de_pie' | 'sentado' | 'cruzado' = ['cruzado', 'cruzar'].includes(sit.phase) ? 'cruzado' : ['sentado', 'acomodo', 'descruzar'].includes(sit.phase) ? 'sentado' : 'de_pie';
  const props = evaluateSillaProps(project, t);
  const danielRoot = actorRoot(project, 'daniel', sit, placement, t);
  const danielHead: V3 = [danielRoot.rootPos[0], danielRoot.rootPos[1] + sit.pose.pelvisPos[1] + 0.62, danielRoot.rootPos[2]];
  const interest = storyGaze(scene, t, danielHead, props);

  const gestures = clipsAt(project, t, 'animacion').filter((c) => (c.payload as { kind?: string }).kind === 'gesto');
  const moods = clipsAt(project, t, 'animacion').filter((c) => (c.payload as { kind?: string }).kind === 'rostro');
  const actors = {} as Record<SillaActorId, SillaActorState>;
  for (const actor of SILLA_ACTORS) {
    const root = actor === 'daniel' ? danielRoot : actorRoot(project, actor, sit, placement, t);
    let pose: BodyPose = actor === 'daniel' ? sit.pose : plan.standPose[actor];
    let handL: HumanHandPoseId = actor === 'daniel' ? sit.handPose : 'relajada';
    let handR: HumanHandPoseId = handL;
    const ctx = actor === 'daniel' ? seatedCtx : 'de_pie';
    // gestos solo cuando el cuerpo está quieto (de pie, sentado o en una marca): nunca durante giro/bajada/subida
    const still = actor !== 'daniel' || ['llegada', 'sentado', 'cruzado', 'erguido'].includes(sit.phase);
    let searchYaw: number | null = null;
    if (still)
      for (const c of gestures) {
        const g = c.payload as unknown as GesturePayload;
        if (g.actor !== actor) continue;
        const local = t - c.startSec;
        const w = gestureEnvelope(local, c.durationSec);
        if (w <= 0) continue;
        const base = actor === 'daniel' ? (ctx === 'de_pie' ? plan.sit.standPose : ctx === 'cruzado' ? plan.sit.crossedPose : sit.pose) : plan.standPose[actor];
        const kp = keyPose(plan, actor, g.gesture, ctx, base, g.target ? toLocal(root, g.target) : undefined, actor === 'daniel' && ctx !== 'de_pie' ? sitPlan.furnitureId : undefined);
        const rateHz = g.gesture === 'aplaudir' ? (actor === 'cientifico' ? SILLA_CLAP.rateB : SILLA_CLAP.rateA) : g.gesture === 'martillar' ? SILLA_HAMMER.rate : undefined;
        const r = applyGesture(pose, g.gesture, kp, w, local, { rateHz });
        pose = r.pose;
        if (r.handL) handL = r.handL;
        if (r.handR) handR = r.handR;
        if (g.gesture === 'buscar') searchYaw = Math.sin(local * Math.PI * 0.9) * 0.55 * w;
      }
    // rostro: mezcla de estados con fundidos de 0.3 s; parpadeo natural; mirada
    const list: { mood: MoodPayload['mood']; w: number }[] = [];
    let lookCam = false;
    for (const c of moods) {
      const m = c.payload as unknown as MoodPayload;
      if (m.actor !== actor) continue;
      const local = t - c.startSec;
      const w = smooth(local / 0.3) * smooth((c.durationSec - local) / 0.3) * (m.intensity ?? 1);
      list.push({ mood: m.mood, w });
      if (m.lookAtCamera && w > 0.5) lookCam = true;
    }
    const mood = blendMoods(list.length ? list : [{ mood: 'neutral', w: 1 }]);
    const concentrating = list.some((m) => m.mood === 'concentracion' && m.w > 0.5);
    const blink = evaluateNaturalBlink(t, actor === 'daniel' ? 11 : actor === 'cientifica' ? 23 : 37, { slotSec: concentrating ? 5.2 : 3.6 });
    let gaze: V3 | null;
    const fwd = (d: number, y: number): V3 => [root.rootPos[0] + Math.sin(root.rootYaw) * d, y, root.rootPos[2] + Math.cos(root.rootYaw) * d];
    if (searchYaw !== null) {
      // la mirada barre con la cabeza (buscar)
      const yaw = root.rootYaw + searchYaw * 1.6;
      gaze = [root.rootPos[0] + Math.sin(yaw) * 2, 1.2, root.rootPos[2] + Math.cos(yaw) * 2];
    } else if (lookCam) gaze = null;
    else if (actor === 'daniel') {
      if (danielMark && scene === 'J') gaze = fwd(0.65, 0.95); // la corona de la presa que martilla
      else if (interest && sit.phase === 'erguido') gaze = interest;
      else if (sit.lookAtLocal) gaze = furnitureToWorld(placement, sit.lookAtLocal);
      else if (['sentado', 'cruzado', 'acomodo'].includes(sit.phase)) gaze = fwd(3, 1.1);
      else gaze = SEAT_LOOK;
    } else gaze = interest ?? (['D', 'E', 'I', 'J'].includes(scene) ? danielHead : SEAT_LOOK);
    actors[actor] = {
      rootPos: root.rootPos,
      rootYaw: root.rootYaw,
      pose,
      handL,
      handR,
      expressionBlend: mood.blend,
      face: { ...mood.face, blink: Math.max(blink, (mood.face as { blink?: number }).blink ?? 0), jaw: 0 },
      gaze,
      headFollow: lookCam ? 0.55 : searchYaw !== null ? 0.7 : 0.4,
    };
  }

  // cámara
  const camClip = clipsAt(project, t, 'camara')[0];
  let camera: SillaCameraState | null = null;
  if (camClip) {
    const c = camClip.payload as unknown as CameraShotPayload;
    const u = ease(Math.min(1, Math.max(0, (t - camClip.startSec) / camClip.durationSec)), c.ease);
    let pos = lerp3(c.from.pos, c.to.pos, u);
    const target = lerp3(c.from.target, c.to.target, u);
    if (c.orbitRad) {
      const a = c.orbitRad * u;
      const dx = pos[0] - target[0];
      const dz = pos[2] - target[2];
      pos = [target[0] + dx * Math.cos(a) - dz * Math.sin(a), pos[1], target[2] + dx * Math.sin(a) + dz * Math.cos(a)];
    }
    const local = t - camClip.startSec;
    const amp = (c.shake ?? 0) * 0.012 * Math.exp(-local * 3);
    const shake: V3 = [Math.sin(local * 53.1) * amp, Math.sin(local * 61.7 + 1) * amp, 0];
    camera = { shot: c.shot, pos, target, fov: c.from.fov + (c.to.fov - c.from.fov) * u, follow: c.follow, roll: c.roll ?? 0, shake, focus: c.focus ?? 0 };
  }

  const graphics = clipsAt(project, t, 'graficos').map((clip) => ({ clip, payload: clip.payload as unknown as GraphicPayload, local: t - clip.startSec, u: (t - clip.startSec) / clip.durationSec }));
  const subClip = clipsAt(project, t, 'subtitulos')[0];
  const subtitle = subClip && (subClip.payload as unknown as SubtitlePayload).text ? { payload: subClip.payload as unknown as SubtitlePayload, local: t - subClip.startSec, u: (t - subClip.startSec) / subClip.durationSec, clip: subClip } : null;
  const trClip = clipsAt(project, t, 'transicion')[0];
  const transition = trClip ? { payload: trClip.payload as unknown as TransitionPayload, u: (t - trClip.startSec) / trClip.durationSec } : null;
  return { t, scene, sitPhase: sit.phase, sitContacts: sit.contacts, actors, camera, graphics, subtitle, transition, props };
}
