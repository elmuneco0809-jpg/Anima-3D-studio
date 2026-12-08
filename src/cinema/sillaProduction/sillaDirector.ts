/**
 * Director de «La ciencia de sentarse»: lee la línea de tiempo editable y devuelve, para cada instante, el estado
 * completo de la escena (poses, rostros, miradas, cámara, gráficos, subtítulo, transición). Puro y determinista:
 * la vista previa y la exportación llaman a la misma función → lo que se ve es lo que se exporta.
 */
import { FURNITURE_LIBRARY, furnitureToWorld, type FurnitureSpec } from '../../humanStudio/furnitureLibrary';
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
import {
  SILLA_CLAP,
  SILLA_PLACEMENT,
  SILLA_SCIENTISTS,
  SILLA_SCIENTISTS_FINAL,
  type CameraShotPayload,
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
}

export interface SillaPerformancePlan {
  spec: FurnitureSpec;
  sit: SitPlan;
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
  return { spec, sit, rigs, standPose, comPath, seatedLoad, gestureCache: new Map() };
}

function actorRoot(plan: SillaPerformancePlan, actor: SillaActorId, s: SitSample, t: number): { rootPos: V3; rootYaw: number } {
  if (actor === 'daniel') return sitSampleToWorld(s, SILLA_PLACEMENT);
  const sc = t >= SILLA_SCIENTISTS_FINAL.fromSec ? SILLA_SCIENTISTS_FINAL[actor] : SILLA_SCIENTISTS[actor];
  return { rootPos: sc.pos, rootYaw: sc.yaw };
}

function toLocal(root: { rootPos: V3; rootYaw: number }, w: V3): V3 {
  const dx = w[0] - root.rootPos[0];
  const dz = w[2] - root.rootPos[2];
  const c = Math.cos(root.rootYaw);
  const s = Math.sin(root.rootYaw);
  return [dx * c - dz * s, w[1] - root.rootPos[1], dx * s + dz * c];
}

function keyPose(plan: SillaPerformancePlan, actor: SillaActorId, gesture: HumanGestureId, ctx: 'de_pie' | 'sentado' | 'cruzado', base: BodyPose, targetLocal?: V3): GestureKeyPose {
  const k = `${actor}|${gesture}|${ctx}|${targetLocal ? targetLocal.map((v) => v.toFixed(2)).join(',') : ''}`;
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
  const actionClip = clipsOfTrack(project, 'accion')[0];
  const tl = actionClip ? sitTimelineFromClip(actionClip) : { startSec: 1e9 };
  const sit = sampleSitAction(plan.sit, tl, t);
  const seatedCtx: 'de_pie' | 'sentado' | 'cruzado' = ['cruzado', 'cruzar'].includes(sit.phase) ? 'cruzado' : ['sentado', 'acomodo', 'descruzar'].includes(sit.phase) ? 'sentado' : 'de_pie';
  const danielHead: V3 = (() => {
    const r = sitSampleToWorld(sit, SILLA_PLACEMENT);
    return [r.rootPos[0], r.rootPos[1] + sit.pose.pelvisPos[1] + 0.62, r.rootPos[2]];
  })();

  const gestures = clipsAt(project, t, 'animacion').filter((c) => (c.payload as { kind?: string }).kind === 'gesto');
  const moods = clipsAt(project, t, 'animacion').filter((c) => (c.payload as { kind?: string }).kind === 'rostro');
  const actors = {} as Record<SillaActorId, SillaActorState>;
  for (const actor of SILLA_ACTORS) {
    const root = actorRoot(plan, actor, sit, t);
    let pose: BodyPose = actor === 'daniel' ? sit.pose : plan.standPose[actor];
    let handL: HumanHandPoseId = actor === 'daniel' ? sit.handPose : 'relajada';
    let handR: HumanHandPoseId = handL;
    const ctx = actor === 'daniel' ? seatedCtx : 'de_pie';
    // gestos solo cuando el cuerpo está quieto (de pie antes del giro, o sentado): nunca durante giro/bajada
    const still = actor !== 'daniel' || ['llegada', 'sentado', 'cruzado'].includes(sit.phase);
    if (still)
      for (const c of gestures) {
        const g = c.payload as unknown as GesturePayload;
        if (g.actor !== actor) continue;
        const local = t - c.startSec;
        const w = gestureEnvelope(local, c.durationSec);
        if (w <= 0) continue;
        const base = actor === 'daniel' ? (ctx === 'de_pie' ? plan.sit.standPose : ctx === 'cruzado' ? plan.sit.crossedPose : plan.sit.seatedPose) : plan.standPose[actor];
        const kp = keyPose(plan, actor, g.gesture, ctx, base, g.target ? toLocal(root, g.target) : undefined);
        const rateHz = g.gesture === 'aplaudir' ? (actor === 'cientifico' ? SILLA_CLAP.rateB : SILLA_CLAP.rateA) : undefined;
        const r = applyGesture(pose, g.gesture, kp, w, local, { rateHz });
        pose = r.pose;
        if (r.handL) handL = r.handL;
        if (r.handR) handR = r.handR;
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
    if (lookCam) gaze = null;
    else if (actor === 'daniel') gaze = sit.lookAtLocal ? furnitureToWorld(SILLA_PLACEMENT, sit.lookAtLocal) : ['sentado', 'cruzado', 'acomodo'].includes(sit.phase) ? [0, 1.1, 3] : SEAT_LOOK;
    else gaze = scene === 'D' || scene === 'E' ? danielHead : SEAT_LOOK;
    actors[actor] = {
      rootPos: root.rootPos,
      rootYaw: root.rootYaw,
      pose,
      handL,
      handR,
      expressionBlend: mood.blend,
      face: { ...mood.face, blink: Math.max(blink, (mood.face as { blink?: number }).blink ?? 0), jaw: 0 },
      gaze,
      headFollow: lookCam ? 0.55 : 0.4,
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
  return { t, scene, sitPhase: sit.phase, sitContacts: sit.contacts, actors, camera, graphics, subtitle, transition };
}
