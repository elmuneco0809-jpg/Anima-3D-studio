import * as THREE from 'three';
import type { StylizedHumanRig } from './StylizedHumanBuilder';
import {
  evaluateCustomClipAtTime,
  evaluatePhysicalInteractionAtTime,
} from './humanAnimationEngine';
import type {
  HumanCustomAnimationClip,
  HumanGlbBakePresetId,
  HumanPerformanceConfig,
} from './humanTypes';

export interface GlbBakePresetSpec {
  id: HumanGlbBakePresetId;
  label: string;
  clipName: string;
  durationSec: number;
  description: string;
}

export const GLB_BAKE_PRESETS: readonly GlbBakePresetSpec[] = [
  { id: 'reposo_vivo', label: 'Reposo vivo', clipName: 'Pedro_ReposoVivo', durationSec: 2.8, description: 'Respiración natural y microbalanceo de cabeza.' },
  { id: 'caminar_natural', label: 'Caminar natural', clipName: 'Pedro_CaminarNatural', durationSec: 2.2, description: 'Marcha biomecánica con transferencia de peso y contragiro.' },
  { id: 'saludar', label: 'Saludar', clipName: 'Pedro_Saludar', durationSec: 2.4, description: 'Saludo alegre con brazo derecho y gesto facial.' },
  { id: 'sentarse', label: 'Sentarse y levantarse', clipName: 'Pedro_Sentarse', durationSec: 3.6, description: 'Transición de pie → sentado → pie con pies apoyados.' },
  { id: 'usar_telefono', label: 'Usar teléfono', clipName: 'Pedro_UsarTelefono', durationSec: 3.4, description: 'Consulta de pantalla y llamada con brazo derecho IK.' },
  { id: 'beber', label: 'Beber', clipName: 'Pedro_Beber', durationSec: 3.2, description: 'Elevación curva de taza y sorbo.' },
  { id: 'cargar_caja', label: 'Cargar caja (2 manos)', clipName: 'Pedro_CargarCaja', durationSec: 2.6, description: 'Sujeción bilateral con locomoción compensada.' },
  { id: 'clip_activo', label: 'Clip personalizado activo', clipName: 'Pedro_ClipPersonalizado', durationSec: 2.5, description: 'Hornea el clip de la línea temporal actualmente seleccionado.' },
];

export interface GlbCapabilityRow {
  feature: string;
  transfersViaGlb: 'si' | 'parcial' | 'solo_procedural';
  details: string;
}

/**
 * Honest engineering matrix documenting what exports natively into GLB animation tracks
 * vs. what requires Pedro/ANIMA procedural controllers.
 */
export const GLB_ANIMATION_CAPABILITY_MATRIX: readonly GlbCapabilityRow[] = [
  {
    feature: 'Jerarquía de 17 articulaciones corporales (TRS horneado)',
    transfersViaGlb: 'si',
    details: 'Pelvis (posición + rotación) y 16 nodos de columna, cabeza, brazos y piernas en pistas Vector/QuaternionKeyframeTrack.',
  },
  {
    feature: '6 Sockets de anclaje (Socket_HandR/L, Head, Back, Waist, Chest)',
    transfersViaGlb: 'si',
    details: 'Exportados como nodos vacíos nombrados heredando las transformaciones horneadas.',
  },
  {
    feature: 'Poses de manos y clips personalizados de línea temporal',
    transfersViaGlb: 'si',
    details: 'Se muestrean de forma determinista a 24 fps y se optimizan con THREE.AnimationClip.optimize().',
  },
  {
    feature: 'Expresiones faciales (cejas, párpados, labios, mirada)',
    transfersViaGlb: 'parcial',
    details: 'Las rotaciones/posiciones de nodos nombrados se hornean en GLB; la mezcla interactiva por sliders y microexpresiones requiere el motor procedural.',
  },
  {
    feature: 'Cinemática inversa en tiempo real (IK 2 huesos) y adaptación a muebles',
    transfersViaGlb: 'parcial',
    details: 'El resultado horneado queda guardado por fotograma en GLB; el reajuste dinámico ante nuevos objetos en escena requiere el solver procedural.',
  },
  {
    feature: 'Física secundaria de cabello con viento y lip-sync de audio en vivo',
    transfersViaGlb: 'solo_procedural',
    details: 'Se transfieren como configuración en .pedroCharacter.json y el paquete sidecar (.anima3d-package.json).',
  },
];

interface TrackAccumulator {
  nodeName: string;
  includePosition: boolean;
  posValues: number[];
  quatValues: number[];
}

/**
 * Bakes deterministic procedural or custom timeline animations from a StylizedHumanRig into
 * genuine GLTFExporter-compatible THREE.AnimationClip instances (with optimized TRS KeyframeTracks).
 * Restores the rig's original performance state after baking so the live viewport is never corrupted.
 */
export function bakeHumanRigAnimationClips(params: {
  rig: StylizedHumanRig;
  presetIds: readonly HumanGlbBakePresetId[];
  activeCustomClip?: HumanCustomAnimationClip | null;
  fps?: number;
}): THREE.AnimationClip[] {
  const { rig, presetIds, activeCustomClip = null, fps = 24 } = params;
  const clampedFps = Math.max(12, Math.min(30, Math.round(fps)));

  // Snapshot original rig state so we restore cleanly after sampling
  const savedPerf: HumanPerformanceConfig = structuredClone(rig.profile.performance);
  const savedHands = structuredClone(rig.profile.hands);
  const savedRootPos = rig.root.position.clone();
  const savedRootRot = rig.root.rotation.clone();

  // Canonical animated nodes with stable unique names for GLTFExporter node binding
  const trackedNodes: { node: THREE.Object3D; includePosition: boolean }[] = [
    { node: rig.joints.pelvis, includePosition: true },
    { node: rig.joints.spine, includePosition: false },
    { node: rig.joints.chest, includePosition: false },
    { node: rig.joints.neck, includePosition: false },
    { node: rig.joints.head, includePosition: false },
    { node: rig.joints.shoulderL, includePosition: false },
    { node: rig.joints.elbowL, includePosition: false },
    { node: rig.joints.wristL, includePosition: false },
    { node: rig.joints.shoulderR, includePosition: false },
    { node: rig.joints.elbowR, includePosition: false },
    { node: rig.joints.wristR, includePosition: false },
    { node: rig.joints.hipL, includePosition: false },
    { node: rig.joints.kneeL, includePosition: false },
    { node: rig.joints.ankleL, includePosition: false },
    { node: rig.joints.hipR, includePosition: false },
    { node: rig.joints.kneeR, includePosition: false },
    { node: rig.joints.ankleR, includePosition: false },
  ];

  // Ensure every tracked node has an explicit unique name matching ANIMA bone conventions
  const canonicalNames = [
    'Pelvis',
    'Spine',
    'Chest',
    'Neck',
    'Head',
    'Shoulder_L',
    'Elbow_L',
    'Wrist_L',
    'Shoulder_R',
    'Elbow_R',
    'Wrist_R',
    'Hip_L',
    'Knee_L',
    'Ankle_L',
    'Hip_R',
    'Knee_R',
    'Ankle_R',
  ];
  trackedNodes.forEach((entry, idx) => {
    if (!entry.node.name) {
      entry.node.name = canonicalNames[idx] ?? `Joint_${idx}`;
    }
  });

  const clips: THREE.AnimationClip[] = [];

  try {
    for (const presetId of presetIds) {
      if (presetId === 'clip_activo' && !activeCustomClip) continue;

      const meta = GLB_BAKE_PRESETS.find((p) => p.id === presetId);
      const duration =
        presetId === 'clip_activo' && activeCustomClip
          ? Math.max(0.4, activeCustomClip.durationSec)
          : meta?.durationSec ?? 2.4;
      const clipName =
        presetId === 'clip_activo' && activeCustomClip
          ? `Pedro_${activeCustomClip.name.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32)}`
          : meta?.clipName ?? `Pedro_${presetId}`;

      const frameCount = Math.max(2, Math.round(duration * clampedFps));
      const times: number[] = [];
      const accumulators: TrackAccumulator[] = trackedNodes.map((t) => ({
        nodeName: t.node.name,
        includePosition: t.includePosition,
        posValues: [],
        quatValues: [],
      }));

      for (let i = 0; i <= frameCount; i++) {
        const tSec = (i / frameCount) * duration;
        times.push(Number(tSec.toFixed(4)));

        // Reset temporary overrides each sample frame
        rig.setArmIKTarget('left', null);
        rig.setArmIKTarget('right', null);

        const samplePerf: HumanPerformanceConfig = structuredClone(savedPerf);
        samplePerf.jointOffsets = {};
        samplePerf.locomotion = 'reposo';
        samplePerf.posePreset = 'neutral';

        if (presetId === 'clip_activo' && activeCustomClip) {
          const ev = evaluateCustomClipAtTime(activeCustomClip, tSec, rig.proportions);
          samplePerf.locomotion = ev.locomotion;
          samplePerf.expressions = ev.expressions;
          samplePerf.viseme = ev.viseme;
          samplePerf.visemeStrength = ev.visemeStrength;
          samplePerf.gazeYawDeg = ev.gazeYawDeg;
          samplePerf.gazePitchDeg = ev.gazePitchDeg;
          rig.profile.hands.leftPose = ev.leftHandPose;
          rig.profile.hands.rightPose = ev.rightHandPose;
          rig.setPerformance(samplePerf);
          rig.setArmIKTarget('left', ev.leftArmIK);
          rig.setArmIKTarget('right', ev.rightArmIK);
          rig.applyPoseSnapshotOverride?.(ev.poseSnapshot, tSec, 0.15);
        } else if (presetId === 'caminar_natural') {
          samplePerf.locomotion = 'caminar_normal';
          rig.setPerformance(samplePerf);
          rig.updatePerformance(tSec, 0.15);
        } else if (presetId === 'saludar') {
          samplePerf.posePreset = 'saludar';
          samplePerf.expressions = { alegria: 0.9 };
          rig.profile.hands.rightPose = 'saludar';
          rig.setPerformance(samplePerf);
          rig.updatePerformance(tSec, 0.15);
        } else if (presetId === 'sentarse') {
          const phys = evaluatePhysicalInteractionAtTime({
            id: 'sentarse_muebles',
            timeSec: tSec,
            primaryProps: rig.proportions,
            furnitureVariant: 'silla',
          });
          samplePerf.expressions = { [phys.primary.expression]: phys.primary.expressionWeight };
          rig.setPerformance(samplePerf);
          rig.applyPhysicalActorFrame?.(phys.primary, tSec, 0.1);
        } else if (presetId === 'usar_telefono') {
          const phys = evaluatePhysicalInteractionAtTime({
            id: 'usar_telefono',
            timeSec: tSec,
            primaryProps: rig.proportions,
          });
          samplePerf.expressions = { [phys.primary.expression]: phys.primary.expressionWeight };
          rig.setPerformance(samplePerf);
          rig.applyPhysicalActorFrame?.(phys.primary, tSec, 0.1);
        } else if (presetId === 'beber') {
          const phys = evaluatePhysicalInteractionAtTime({
            id: 'comer_beber',
            timeSec: tSec,
            primaryProps: rig.proportions,
          });
          samplePerf.expressions = { [phys.primary.expression]: phys.primary.expressionWeight };
          rig.setPerformance(samplePerf);
          rig.applyPhysicalActorFrame?.(phys.primary, tSec, 0.1);
        } else if (presetId === 'cargar_caja') {
          const phys = evaluatePhysicalInteractionAtTime({
            id: 'cargar_caja',
            timeSec: tSec,
            primaryProps: rig.proportions,
          });
          samplePerf.expressions = { [phys.primary.expression]: phys.primary.expressionWeight };
          rig.setPerformance(samplePerf);
          rig.applyPhysicalActorFrame?.(phys.primary, tSec, 0.1);
        } else {
          // reposo_vivo
          samplePerf.locomotion = 'reposo';
          samplePerf.posePreset = 'neutral';
          rig.setPerformance(samplePerf);
          rig.updatePerformance(tSec, 0.15);
        }

        // Record local TRS of every tracked node into keyframe arrays
        for (let j = 0; j < trackedNodes.length; j++) {
          const node = trackedNodes[j]!.node;
          const acc = accumulators[j]!;
          node.updateMatrix();
          if (acc.includePosition) {
            acc.posValues.push(node.position.x, node.position.y, node.position.z);
          }
          acc.quatValues.push(
            node.quaternion.x,
            node.quaternion.y,
            node.quaternion.z,
            node.quaternion.w
          );
        }
      }

      const tracks: THREE.KeyframeTrack[] = [];
      for (const acc of accumulators) {
        if (acc.includePosition) {
          tracks.push(
            new THREE.VectorKeyframeTrack(`${acc.nodeName}.position`, times, acc.posValues)
          );
        }
        tracks.push(
          new THREE.QuaternionKeyframeTrack(`${acc.nodeName}.quaternion`, times, acc.quatValues)
        );
      }

      const clip = new THREE.AnimationClip(clipName, duration, tracks);
      clip.optimize();
      clips.push(clip);
    }
  } finally {
    // Restore live rig state cleanly
    rig.setArmIKTarget('left', null);
    rig.setArmIKTarget('right', null);
    rig.profile.hands = savedHands;
    rig.setPerformance(savedPerf);
    rig.root.position.copy(savedRootPos);
    rig.root.rotation.copy(savedRootRot);
    rig.updatePerformance(0, 0.2);
  }

  return clips;
}
