import { computeSeatedFurnitureKinematics, type Vec3Tuple } from './humanIK';
import { evaluateEasingCurve } from './humanAnimationEngine';
import type {
  HumanComputedProportions,
  HumanExpressionId,
  HumanHandPoseId,
  HumanJointId,
  HumanLocomotionModeId,
  HumanPosePresetId,
  HumanVisemeId,
} from './humanTypes';

export const EVERYDAY_CINEMATIC_DURATION_SEC = 18.0;

export interface EverydayDemoChapter {
  id: 'entrada' | 'saludo_charla' | 'taza_asiento' | 'telefono_reaccion';
  label: string;
  startSec: number;
  endSec: number;
  summary: string;
}

export const EVERYDAY_CINEMATIC_CHAPTERS: readonly EverydayDemoChapter[] = [
  {
    id: 'entrada',
    label: '1. Entrada y encuentro',
    startSec: 0,
    endSec: 4.5,
    summary: 'Elena abre la puerta y camina con transferencia de peso; Daniel se levanta de la silla a recibirla.',
  },
  {
    id: 'saludo_charla',
    label: '2. Saludo y charla',
    startSec: 4.5,
    endSec: 9.5,
    summary: 'Estrechón de manos IK, miradas cruzadas, conversación con visemas y reacciones emocionales.',
  },
  {
    id: 'taza_asiento',
    label: '3. Sentarse y taza',
    startSec: 9.5,
    endSec: 14.0,
    summary: 'Elena se sienta con pies apoyados en el suelo; Pedro le entrega una taza y ella bebe.',
  },
  {
    id: 'telefono_reaccion',
    label: '4. Teléfono y reacción',
    startSec: 14.0,
    endSec: 18.0,
    summary: 'Daniel revisa un mensaje, se sorprende y comparte la pantalla con Elena y Pedro.',
  },
];

export interface EverydayActorKeyframeState {
  actorId: 'elena' | 'daniel' | 'pedro';
  rootPos: [number, number, number];
  rootRotY: number;
  pelvisOffsetPos: [number, number, number];
  locomotion: HumanLocomotionModeId;
  locomotionWeight: number;
  posePreset: HumanPosePresetId;
  jointOverrides: Partial<Record<HumanJointId, [number, number, number]>>;
  leftArmIK: Vec3Tuple | null;
  rightArmIK: Vec3Tuple | null;
  leftHandPose: HumanHandPoseId;
  rightHandPose: HumanHandPoseId;
  expressions: Partial<Record<HumanExpressionId, number>>;
  viseme: HumanVisemeId;
  visemeStrength: number;
  gazeYawDeg: number;
  gazePitchDeg: number;
  statusTag: string;
}

export interface EverydayCinematicFrame {
  timeSec: number;
  chapter: EverydayDemoChapter;
  elena: EverydayActorKeyframeState;
  daniel: EverydayActorKeyframeState;
  pedro: EverydayActorKeyframeState;
  props: {
    doorOpenRad: number;
    mugAttachment: 'pedro_hand_r' | 'elena_hand_r' | 'table';
    phoneAttachment: 'daniel_hand_r' | 'hidden';
    tablePos: [number, number, number];
    chairPos: [number, number, number];
    doorPos: [number, number, number];
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothWindow(t: number, start: number, end: number): number {
  if (t <= start) return 0;
  if (t >= end) return 1;
  return evaluateEasingCurve((t - start) / (end - start), 'ease_in_out');
}

function yawToFace(fromX: number, fromZ: number, toX: number, toZ: number): number {
  return Math.atan2(toX - fromX, toZ - fromZ);
}

function gazeYawRelativeDeg(
  actorX: number,
  actorZ: number,
  actorYaw: number,
  targetX: number,
  targetZ: number
): number {
  const worldYaw = yawToFace(actorX, actorZ, targetX, targetZ);
  let diff = ((worldYaw - actorYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return Math.max(-34, Math.min(34, (diff * 180) / Math.PI));
}

function speechVisemeAt(t: number, seed: number): { viseme: HumanVisemeId; strength: number } {
  const s = Math.sin(t * 9.2 + seed) * 0.5 + 0.5;
  const s2 = Math.cos(t * 5.7 + seed * 1.4) * 0.5 + 0.5;
  if (s < 0.22) return { viseme: 'silencio', strength: 0.05 };
  if (s < 0.48) return { viseme: s2 > 0.5 ? 'E' : 'I', strength: 0.52 };
  if (s < 0.74) return { viseme: 'O', strength: 0.62 };
  return { viseme: 'A', strength: 0.7 };
}

/**
 * Deterministic 18-second everyday cinematic scene starring Elena, Daniel, and Pedro.
 * Every frame can be evaluated cleanly for real-time playback, scrubbing, or chapter jump.
 */
export function evaluateEverydayCinematicDemo(
  rawTimeSec: number,
  actorProps: {
    elena: HumanComputedProportions;
    daniel: HumanComputedProportions;
    pedro: HumanComputedProportions;
  }
): EverydayCinematicFrame {
  const t = ((rawTimeSec % EVERYDAY_CINEMATIC_DURATION_SEC) + EVERYDAY_CINEMATIC_DURATION_SEC) % EVERYDAY_CINEMATIC_DURATION_SEC;
  const chapter =
    EVERYDAY_CINEMATIC_CHAPTERS.find((c) => t >= c.startSec && t < c.endSec) ??
    EVERYDAY_CINEMATIC_CHAPTERS[0]!;

  // Set layout coordinates (all grounded at y = 0)
  const doorPos: [number, number, number] = [-1.95, 0, -0.42];
  const chairPos: [number, number, number] = [-0.45, 0, -0.35];
  const tablePos: [number, number, number] = [1.05, 0, -0.32];
  const chairSeatHeight = 0.45;

  const elenaSeat = computeSeatedFurnitureKinematics({
    seatHeightMeters: chairSeatHeight,
    seatBackOffsetZ: -0.05,
    reclineRad: -0.06,
    thighLength: actorProps.elena.thighLength,
    shinLength: actorProps.elena.shinLength,
    footHeight: actorProps.elena.footHeight,
    pelvisHalfDepth: actorProps.elena.pelvisD * 0.5,
  });

  const danielSeat = computeSeatedFurnitureKinematics({
    seatHeightMeters: chairSeatHeight,
    seatBackOffsetZ: -0.05,
    reclineRad: -0.05,
    thighLength: actorProps.daniel.thighLength,
    shinLength: actorProps.daniel.shinLength,
    footHeight: actorProps.daniel.footHeight,
    pelvisHalfDepth: actorProps.daniel.pelvisD * 0.5,
  });

  // Door swings open as Elena enters (0..1.7s) then closes smoothly (2.2..3.6s)
  const doorOpenAlpha =
    t < 1.6
      ? smoothWindow(t, 0.15, 1.35)
      : t < 2.2
        ? 1
        : 1 - smoothWindow(t, 2.2, 3.6);
  const doorOpenRad = 0.08 + doorOpenAlpha * 1.05;

  // ── ELENA CHOREOGRAPHY ───────────────────────────────────────────────────
  let elenaX = -1.75;
  let elenaZ = 0.18;
  let elenaYaw = Math.PI * 0.48;
  let elenaLoco: HumanLocomotionModeId = 'reposo';
  let elenaLocoW = 0;
  let elenaPose: HumanPosePresetId = 'neutral';
  let elenaPelvisOffset: [number, number, number] = [0, 0, 0];
  let elenaJoints: Partial<Record<HumanJointId, [number, number, number]>> = {};
  let elenaLeftIK: Vec3Tuple | null = null;
  let elenaRightIK: Vec3Tuple | null = null;
  let elenaLeftHand: HumanHandPoseId = 'relajada';
  let elenaRightHand: HumanHandPoseId = 'relajada';
  let elenaExpr: Partial<Record<HumanExpressionId, number>> = { sonrisa: 0.65 };
  let elenaViseme: HumanVisemeId = 'silencio';
  let elenaVisStr = 0;
  let elenaTag = 'Entrando al estudio';

  // ── DANIEL CHOREOGRAPHY ──────────────────────────────────────────────────
  let danielX = chairPos[0];
  let danielZ = chairPos[2] + 0.04;
  let danielYaw = 0.15;
  let danielLoco: HumanLocomotionModeId = 'reposo';
  let danielLocoW = 0;
  let danielPose: HumanPosePresetId = 'neutral';
  let danielPelvisOffset: [number, number, number] = [0, 0, 0];
  let danielJoints: Partial<Record<HumanJointId, [number, number, number]>> = {};
  let danielLeftIK: Vec3Tuple | null = null;
  let danielRightIK: Vec3Tuple | null = null;
  let danielLeftHand: HumanHandPoseId = 'relajada';
  let danielRightHand: HumanHandPoseId = 'relajada';
  let danielExpr: Partial<Record<HumanExpressionId, number>> = { curiosidad: 0.55 };
  let danielViseme: HumanVisemeId = 'silencio';
  let danielVisStr = 0;
  let danielTag = 'Sentado esperando';

  // ── PEDRO CHOREOGRAPHY ───────────────────────────────────────────────────
  let pedroX = 0.92;
  let pedroZ = 0.25;
  let pedroYaw = -0.78;
  let pedroLoco: HumanLocomotionModeId = 'reposo';
  let pedroLocoW = 0;
  let pedroPose: HumanPosePresetId = 'neutral';
  let pedroPelvisOffset: [number, number, number] = [0, 0, 0];
  let pedroJoints: Partial<Record<HumanJointId, [number, number, number]>> = {};
  let pedroLeftIK: Vec3Tuple | null = null;
  let pedroRightIK: Vec3Tuple | null = null;
  let pedroLeftHand: HumanHandPoseId = 'relajada';
  let pedroRightHand: HumanHandPoseId = 'sujetar_taza';
  let pedroExpr: Partial<Record<HumanExpressionId, number>> = { sonrisa: 0.5 };
  let pedroViseme: HumanVisemeId = 'silencio';
  let pedroVisStr = 0;
  let pedroTag = 'Preparando café';

  let mugAttachment: 'pedro_hand_r' | 'elena_hand_r' | 'table' = 'pedro_hand_r';
  let phoneAttachment: 'daniel_hand_r' | 'hidden' = 'hidden';

  // ── ACTO 1 (0..4.5s): Elena opens door & walks in; Daniel stands from chair & approaches ──
  if (t < 4.5) {
    const enterWalk = smoothWindow(t, 1.15, 4.35);
    elenaX = lerp(-1.72, -0.52, enterWalk);
    elenaZ = lerp(0.15, 0.34, enterWalk);
    elenaYaw = lerp(0.85, Math.PI * 0.48, enterWalk);
    if (t < 1.25) {
      elenaTag = 'Abriendo la puerta';
      elenaRightIK = { x: -0.18, y: 0.98, z: 0.36 };
      elenaRightHand = 'agarre_cilindrico';
      elenaExpr = { sonrisa: 0.72 };
    } else {
      elenaLoco = 'caminar_normal';
      elenaLocoW = Math.sin(enterWalk * Math.PI) > 0.12 ? 1 : smoothWindow(enterWalk, 0, 0.15) * (1 - smoothWindow(enterWalk, 0.88, 1));
      elenaTag = 'Caminando hacia Daniel';
      elenaExpr = { alegria: 0.68 };
    }

    // Daniel starts seated on chair, stands up smoothly (1.2..2.4s), then walks to meet Elena (2.4..4.35s)
    const standUp = smoothWindow(t, 1.2, 2.35);
    const sitWeight = 1 - standUp;
    const approach = smoothWindow(t, 2.35, 4.35);
    danielX = lerp(chairPos[0], 0.38, approach);
    danielZ = lerp(chairPos[2] + 0.04, 0.34, approach);
    danielYaw = lerp(0.1, -Math.PI * 0.48, smoothWindow(t, 2.1, 3.6));
    if (sitWeight > 0.02) {
      danielPelvisOffset = [
        0,
        (danielSeat.pelvisY - actorProps.daniel.hipY) * sitWeight,
        danielSeat.pelvisZ * sitWeight,
      ];
      danielJoints = {
        spine: [danielSeat.spineRx * sitWeight + Math.sin(sitWeight * Math.PI) * 0.22, 0, 0],
        hipL: [danielSeat.hipRx * sitWeight, 0, 0],
        kneeL: [danielSeat.kneeRx * sitWeight, 0, 0],
        ankleL: [danielSeat.ankleRx * sitWeight, 0, 0],
        hipR: [danielSeat.hipRx * sitWeight, 0, 0],
        kneeR: [danielSeat.kneeRx * sitWeight, 0, 0],
        ankleR: [danielSeat.ankleRx * sitWeight, 0, 0],
      };
      danielTag = standUp > 0.1 ? 'Levantándose de la silla' : 'Sentado en la silla';
    } else {
      danielLoco = 'caminar_seguro';
      danielLocoW = approach < 0.9 ? 1 : 1 - smoothWindow(approach, 0.85, 1);
      danielTag = 'Acercándose a saludar';
    }
    danielExpr = { alegria: 0.78 };

    // Pedro stands near table holding mug warmly
    pedroRightIK = { x: -0.16, y: actorProps.pedro.hipY + 0.22, z: 0.29 };
    pedroRightHand = 'sujetar_taza';
    pedroExpr = { sonrisa: 0.65 };
  }
  // ── ACTO 2 (4.5..9.5s): Handshake IK + Animated Conversation + Eye Contact ──
  else if (t < 9.5) {
    elenaX = -0.48;
    elenaZ = 0.34;
    elenaYaw = Math.PI * 0.48;
    danielX = 0.42;
    danielZ = 0.34;
    danielYaw = -Math.PI * 0.48;

    // 4.5..6.4 Handshake via shared IK midpoint
    if (t < 6.4) {
      const reach =
        t < 5.0
          ? smoothWindow(t, 4.5, 5.0)
          : t < 5.9
            ? 1
            : 1 - smoothWindow(t, 5.9, 6.4);
      const pump = t >= 5.0 && t <= 5.9 ? Math.sin((t - 5.0) * Math.PI * 3.2) * 0.05 : 0;
      const shakeY = Math.min(actorProps.elena.hipY, actorProps.daniel.hipY) + 0.18 + pump;
      elenaRightIK = { x: -0.04, y: lerp(actorProps.elena.hipY + 0.06, shakeY, reach), z: lerp(0.18, 0.44, reach) };
      danielRightIK = { x: -0.04, y: lerp(actorProps.daniel.hipY + 0.06, shakeY, reach), z: lerp(0.18, 0.44, reach) };
      elenaRightHand = 'agarre_cilindrico';
      danielRightHand = 'agarre_cilindrico';
      elenaExpr = { alegria: 0.9 };
      danielExpr = { alegria: 0.88 };
      elenaTag = 'Estrechando manos con Daniel';
      danielTag = 'Saludando a Elena';
    } else {
      // 6.4..9.5 Natural conversational turns with hand gestures, visemes & head nods
      const elenaSpeaks = t < 8.0;
      if (elenaSpeaks) {
        const sp = speechVisemeAt(t, 1.1);
        elenaPose = 'hablar';
        elenaViseme = sp.viseme;
        elenaVisStr = sp.strength;
        elenaExpr = { alegria: 0.72, curiosidad: 0.25 };
        elenaRightHand = 'abierta';
        elenaLeftHand = 'abierta';
        elenaTag = 'Conversando con gestos';

        danielPose = 'explorador';
        danielJoints = { head: [Math.sin(t * 3.8) * 0.08, 0, 0.05] };
        danielExpr = { sonrisa: 0.75, curiosidad: 0.45 };
        danielTag = 'Escuchando y asintiendo';
      } else {
        const sp = speechVisemeAt(t, 2.7);
        danielPose = 'hablar';
        danielViseme = sp.viseme;
        danielVisStr = sp.strength;
        danielExpr = { sonrisa: 0.82 };
        danielRightHand = 'senalar';
        danielTag = 'Explicando el plan';

        elenaPose = 'profesional';
        elenaJoints = { head: [Math.sin(t * 3.4) * 0.07, 0, -0.05] };
        elenaExpr = { curiosidad: 0.62, sonrisa: 0.55 };
        elenaTag = 'Escuchando a Daniel';
      }
    }

    // Pedro watches warmly holding mug, starting to step closer near end of Acto 2
    const pedroStep = smoothWindow(t, 8.2, 9.5);
    pedroX = lerp(1.04, 0.72, pedroStep);
    pedroZ = lerp(0.16, 0.05, pedroStep);
    pedroYaw = lerp(-0.48, yawToFace(pedroX, pedroZ, elenaX, elenaZ), pedroStep);
    pedroLoco = pedroStep > 0.05 ? 'caminar_relajado' : 'reposo';
    pedroLocoW = pedroStep > 0.05 ? 0.85 : 0;
    pedroRightIK = { x: -0.14, y: actorProps.pedro.hipY + 0.22, z: 0.21 };
    pedroRightHand = 'sujetar_taza';
    pedroExpr = { sonrisa: 0.7 };
    pedroTag = pedroStep > 0.1 ? 'Llevando taza a Elena' : 'Observando con café';
  }
  // ── ACTO 3 (9.5..14.0s): Elena sits on chair; Pedro delivers mug (handoff); Elena drinks ──
  else if (t < 14.0) {
    // Elena walks back to chair (9.5..10.6), sits down smoothly (10.6..11.6), receives mug (12.1), sips (12.5..13.8)
    const walkChair = smoothWindow(t, 9.5, 10.65);
    const sitA = smoothWindow(t, 10.65, 11.6);
    elenaX = lerp(-0.48, chairPos[0], walkChair);
    elenaZ = lerp(0.34, chairPos[2] + 0.04, walkChair);
    elenaYaw = lerp(Math.PI * 0.48, 0.14, smoothWindow(t, 9.8, 10.9));

    if (walkChair < 0.96) {
      elenaLoco = 'caminar_relajado';
      elenaLocoW = 1 - smoothWindow(walkChair, 0.8, 1);
      elenaTag = 'Caminando hacia la silla';
    } else {
      elenaPelvisOffset = [
        0,
        (elenaSeat.pelvisY - actorProps.elena.hipY) * sitA,
        elenaSeat.pelvisZ * sitA,
      ];
      elenaJoints = {
        spine: [elenaSeat.spineRx * sitA + Math.sin(sitA * Math.PI) * 0.2, 0, 0],
        hipL: [elenaSeat.hipRx * sitA, 0, 0.04 * sitA],
        kneeL: [elenaSeat.kneeRx * sitA, 0, 0],
        ankleL: [elenaSeat.ankleRx * sitA, 0, 0],
        hipR: [elenaSeat.hipRx * sitA, 0, -0.04 * sitA],
        kneeR: [elenaSeat.kneeRx * sitA, 0, 0],
        ankleR: [elenaSeat.ankleRx * sitA, 0, 0],
      };
      elenaTag = t < 12.1 ? 'Sentándose en la silla' : t < 13.7 ? 'Bebiendo café con alegría' : 'Sentada cómoda';
    }

    // Pedro approaches chair (9.5..11.2), extends mug (11.2..12.1), hands off at t=12.1, steps back cleanly to right
    const pedroApproach = smoothWindow(t, 9.5, 11.2);
    const pedroBack = smoothWindow(t, 12.2, 13.5);
    pedroX = lerp(lerp(0.72, chairPos[0] + 0.56, pedroApproach), 1.04, pedroBack);
    pedroZ = lerp(lerp(0.05, chairPos[2] + 0.34, pedroApproach), 0.12, pedroBack);
    pedroYaw = yawToFace(pedroX, pedroZ, elenaX, elenaZ);
    pedroLoco = (pedroApproach > 0.04 && pedroApproach < 0.94) || (pedroBack > 0.04 && pedroBack < 0.94) ? 'caminar_relajado' : 'reposo';
    pedroLocoW = pedroLoco === 'reposo' ? 0 : 0.9;

    const handoffTime = 12.1;
    if (t < handoffTime) {
      mugAttachment = 'pedro_hand_r';
      const ext = smoothWindow(t, 11.15, 12.05);
      pedroRightIK = {
        x: -0.1,
        y: lerp(actorProps.pedro.hipY + 0.22, elenaSeat.pelvisY + 0.36, ext),
        z: lerp(0.28, 0.44, ext),
      };
      pedroRightHand = 'sujetar_taza';
      if (t > 11.45) {
        const reachE = smoothWindow(t, 11.45, 12.05);
        elenaRightIK = {
          x: lerp(-0.18, -0.1, reachE),
          y: elenaSeat.pelvisY + 0.34,
          z: lerp(0.22, 0.38, reachE),
        };
        elenaRightHand = 'abierta';
      }
      pedroExpr = { sonrisa: 0.85 };
      pedroTag = 'Entregando taza a Elena';
    } else {
      mugAttachment = 'elena_hand_r';
      const sip =
        t < 12.75
          ? smoothWindow(t, 12.1, 12.75)
          : t < 13.35
            ? 1
            : 1 - smoothWindow(t, 13.35, 13.9);
      elenaRightIK = {
        x: lerp(-0.14, -0.05, sip),
        y: lerp(elenaSeat.pelvisY + 0.32, elenaSeat.pelvisY + actorProps.elena.torsoH + 0.12, sip),
        z: lerp(0.32, 0.21, sip),
      };
      elenaRightHand = 'sujetar_taza';
      elenaExpr = sip > 0.65 ? { alivio: 0.85, sonrisa: 0.5 } : { alegria: 0.82 };
      elenaViseme = sip > 0.7 ? 'O' : 'silencio';
      elenaVisStr = sip > 0.7 ? 0.35 : 0;

      pedroRightIK = null;
      pedroRightHand = 'relajada';
      pedroExpr = { sonrisa: 0.75 };
      pedroTag = 'Regresando junto a la mesa';
    }

    // Daniel stands in open 3/4 profile between Elena and Pedro (never occluding Pedro)
    const danielMove = smoothWindow(t, 9.8, 11.5);
    danielX = lerp(0.42, 0.32, danielMove);
    danielZ = lerp(0.34, 0.26, danielMove);
    danielYaw = lerp(-Math.PI * 0.48, -1.05, danielMove);
    danielLoco = danielMove > 0.05 && danielMove < 0.92 ? 'caminar_relajado' : 'reposo';
    danielLocoW = danielLoco === 'reposo' ? 0 : 0.8;
    danielExpr = { sonrisa: 0.65 };
    danielTag = 'Acompañando la conversación';
  }
  // ── ACTO 4 (14.0..18.0s): Daniel checks phone -> Surprise -> Shared glance & group reaction ──
  else {
    mugAttachment = 'elena_hand_r';
    phoneAttachment = 'daniel_hand_r';

    // Elena stays seated holding mug, looks curiously & smiles at Daniel's phone
    elenaX = chairPos[0];
    elenaZ = chairPos[2] + 0.04;
    elenaYaw = 0.32;
    elenaPelvisOffset = [0, elenaSeat.pelvisY - actorProps.elena.hipY, elenaSeat.pelvisZ];
    elenaJoints = {
      spine: [elenaSeat.spineRx + 0.06, -0.12, 0],
      hipL: [elenaSeat.hipRx, 0, 0.04],
      kneeL: [elenaSeat.kneeRx, 0, 0],
      ankleL: [elenaSeat.ankleRx, 0, 0],
      hipR: [elenaSeat.hipRx, 0, -0.04],
      kneeR: [elenaSeat.kneeRx, 0, 0],
      ankleR: [elenaSeat.ankleRx, 0, 0],
    };
    elenaRightIK = { x: -0.15, y: elenaSeat.pelvisY + 0.3, z: 0.3 };
    elenaRightHand = 'sujetar_taza';
    elenaExpr = t < 15.6 ? { curiosidad: 0.8 } : { alegria: 0.92 };
    elenaTag = t < 15.6 ? 'Mirando el mensaje de Daniel' : 'Reaccionando con alegría';

    // Daniel checks phone at comfortable chest height, turns to show screen clearly between actors
    danielX = 0.32;
    danielZ = 0.26;
    danielYaw = lerp(-0.98, -0.58, smoothWindow(t, 15.2, 16.5));
    const showScreen = smoothWindow(t, 15.2, 16.3);
    danielRightIK = {
      x: lerp(-0.12, -0.15, showScreen),
      y: lerp(actorProps.daniel.shoulderY - 0.25, actorProps.daniel.shoulderY - 0.19, showScreen),
      z: lerp(0.28, 0.33, showScreen),
    };
    danielRightHand = 'sujetar_telefono';
    if (t < 15.6) {
      danielExpr = { sorpresa: 0.9, curiosidad: 0.3 };
      danielTag = 'Sorprendido con un mensaje';
    } else {
      const sp = speechVisemeAt(t, 4.2);
      danielExpr = { alegria: 0.85 };
      danielViseme = sp.viseme;
      danielVisStr = sp.strength;
      danielTag = 'Mostrando pantalla al equipo';
    }

    // Pedro leans in curiously from the right side, completely visible in the 3-actor triangle
    pedroX = 1.04;
    pedroZ = 0.12;
    pedroYaw = yawToFace(pedroX, pedroZ, danielX, danielZ);
    pedroJoints = { spine: [0.08, 0, 0] };
    pedroExpr = t < 15.8 ? { asombro: 0.65, curiosidad: 0.45 } : { alegria: 0.85 };
    pedroTag = 'Reaccionando en grupo';
  }

  // Dynamic mutual eye-contact gaze calculation across all 3 actors!
  const elenaGazeYaw =
    t >= 11.0 && t < 13.5
      ? gazeYawRelativeDeg(elenaX, elenaZ, elenaYaw, pedroX, pedroZ)
      : gazeYawRelativeDeg(elenaX, elenaZ, elenaYaw, danielX, danielZ);
  const danielGazeYaw =
    t >= 14.0 && t < 15.5
      ? -6
      : gazeYawRelativeDeg(danielX, danielZ, danielYaw, elenaX, elenaZ);
  const danielGazePitch = t >= 14.0 && t < 15.5 ? -18 : 0;
  const pedroGazeYaw =
    t >= 14.0
      ? gazeYawRelativeDeg(pedroX, pedroZ, pedroYaw, danielX, danielZ)
      : gazeYawRelativeDeg(pedroX, pedroZ, pedroYaw, elenaX, elenaZ);

  return {
    timeSec: t,
    chapter,
    elena: {
      actorId: 'elena',
      rootPos: [elenaX, 0, elenaZ],
      rootRotY: elenaYaw,
      pelvisOffsetPos: elenaPelvisOffset,
      locomotion: elenaLoco,
      locomotionWeight: elenaLocoW,
      posePreset: elenaPose,
      jointOverrides: elenaJoints,
      leftArmIK: elenaLeftIK,
      rightArmIK: elenaRightIK,
      leftHandPose: elenaLeftHand,
      rightHandPose: elenaRightHand,
      expressions: elenaExpr,
      viseme: elenaViseme,
      visemeStrength: elenaVisStr,
      gazeYawDeg: elenaGazeYaw,
      gazePitchDeg: 0,
      statusTag: elenaTag,
    },
    daniel: {
      actorId: 'daniel',
      rootPos: [danielX, 0, danielZ],
      rootRotY: danielYaw,
      pelvisOffsetPos: danielPelvisOffset,
      locomotion: danielLoco,
      locomotionWeight: danielLocoW,
      posePreset: danielPose,
      jointOverrides: danielJoints,
      leftArmIK: danielLeftIK,
      rightArmIK: danielRightIK,
      leftHandPose: danielLeftHand,
      rightHandPose: danielRightHand,
      expressions: danielExpr,
      viseme: danielViseme,
      visemeStrength: danielVisStr,
      gazeYawDeg: danielGazeYaw,
      gazePitchDeg: danielGazePitch,
      statusTag: danielTag,
    },
    pedro: {
      actorId: 'pedro',
      rootPos: [pedroX, 0, pedroZ],
      rootRotY: pedroYaw,
      pelvisOffsetPos: pedroPelvisOffset,
      locomotion: pedroLoco,
      locomotionWeight: pedroLocoW,
      posePreset: pedroPose,
      jointOverrides: pedroJoints,
      leftArmIK: pedroLeftIK,
      rightArmIK: pedroRightIK,
      leftHandPose: pedroLeftHand,
      rightHandPose: pedroRightHand,
      expressions: pedroExpr,
      viseme: pedroViseme,
      visemeStrength: pedroVisStr,
      gazeYawDeg: pedroGazeYaw,
      gazePitchDeg: 0,
      statusTag: pedroTag,
    },
    props: {
      doorOpenRad,
      mugAttachment,
      phoneAttachment,
      tablePos,
      chairPos,
      doorPos,
    },
  };
}
