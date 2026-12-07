import * as THREE from 'three';
import { findArthropodSpecies } from './ArthropodCatalog';
import {
  resolveCompatibleArthropodAnimation,
  resolveCompatibleArthropodSurface,
  type ArthropodAnimationId,
  type ArthropodConfig,
} from './ArthropodConfig';
import {
  evaluateArthropodBehavior,
  evaluateArthropodTrajectoryAtTime,
} from './ArthropodBehavior';
import { evaluateInsectFlightAtTime } from './InsectFlightEngine';
import {
  evaluateArthropodSurfaceContact,
  evaluateMultiLegGait,
  type MultiLegActionMode,
} from './MultiLegLocomotion';
import type {
  ArthropodEvaluationOptions,
  ArthropodRigStructure,
} from './ArthropodRig';

function smoothstep01(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

const FLIGHT_ANIMS = new Set<ArthropodAnimationId>([
  'despegar',
  'volar',
  'vuelo_estacionario',
  'aterrizar_vuelo',
  'posarse_flor',
  'abrir_cerrar_alas',
  'abrir_elitros',
]);

function mapAnimationToGaitMode(anim: ArthropodAnimationId): MultiLegActionMode {
  switch (anim) {
    case 'caminar':
    case 'explorar':
    case 'transportar_objeto':
    case 'desplazarse_telarana':
    case 'desplazarse_oruga':
    case 'caminar_ondas':
      return 'walk';
    case 'correr':
      return 'run';
    case 'girar':
      return 'turn';
    case 'retroceder':
      return 'reverse';
    case 'trepar':
      return 'climb';
    default:
      return 'idle';
  }
}

/**
 * Deterministically evaluates the complete articulated pose of any of the 21 arthropod rigs
 * at any timestamp `timeSec`, making every animation directly seekable for ANIMA 3D Studio.
 */
export function evaluateArthropodRigAtTime(
  config: ArthropodConfig,
  structure: ArthropodRigStructure,
  timeSec: number,
  opts?: ArthropodEvaluationOptions
): void {
  const sp = findArthropodSpecies(config.species);
  const anim = resolveCompatibleArthropodAnimation(
    config.species,
    opts?.animation ?? config.defaultAnimation
  );
  const surface = resolveCompatibleArthropodSurface(
    config.species,
    opts?.surface ?? config.surface
  );
  const behaviorId = opts?.behavior ?? config.behavior;
  const applySurface = opts?.applySurfaceTransform !== false;
  const beh = evaluateArthropodBehavior(behaviorId, timeSec, Boolean(opts?.cinematicOverride));
  const traj = evaluateArthropodTrajectoryAtTime(config.trajectory, timeSec);

  const isFlightAnim = FLIGHT_ANIMS.has(anim);
  const flight = isFlightAnim
    ? evaluateInsectFlightAtTime(config.species, anim, timeSec)
    : null;

  // 1. Multi-leg locomotion evaluation
  const legDescriptors = structure.legs.map((leg, i) => ({
    side: leg.side,
    pairIndex: leg.segmentIndex ?? Math.floor(i / 2),
  }));

  const gaitMode: MultiLegActionMode =
    flight?.isAirborne
      ? 'idle'
      : traj.active
        ? 'walk'
        : mapAnimationToGaitMode(anim);

  const gait = evaluateMultiLegGait({
    gait: sp.gaitPattern,
    legCount: structure.legs.length,
    legDescriptors,
    timeSec,
    mode: gaitMode,
    speedMultiplier: beh.cadenceMultiplier,
    surfaceInclinationRad: surface === 'inclinada' ? 0.45 : surface === 'pared' ? 1.57 : 0,
  });

  // 2. Reset body transforms cleanly before layering animation
  const standY = structure.standingHeight;
  let bodyOffsetX = 0;
  let bodyOffsetY = standY + gait.bodyBobY;
  let bodyOffsetZ = 0;
  let bodyPitch = gait.bodyPitchRad;
  let bodyRoll = gait.bodyRollRad;
  let bodyYaw = gait.bodyYawSwayRad;

  // Toggle carried leaf prop (Ant demo / animation) & spider silk thread
  if (structure.carriedLeafProp) {
    structure.carriedLeafProp.visible = anim === 'transportar_objeto';
    if (structure.carriedLeafProp.visible) {
      structure.carriedLeafProp.rotation.z = Math.sin(timeSec * 5.2) * 0.08;
      structure.carriedLeafProp.rotation.x = Math.cos(timeSec * 4.1) * 0.05;
    }
  }
  if (structure.silkThreadMesh) {
    structure.silkThreadMesh.visible = anim === 'suspenderse_hilo';
  }

  // 3. Apply legs from MultiLegLocomotion first (will be refined by species specials below)
  const legTuck = flight?.legTuck ?? 0;
  for (let i = 0; i < structure.legs.length; i++) {
    const leg = structure.legs[i];
    const step = gait.legs[i];
    if (!step) continue;

    leg.coxaPivot.rotation.set(
      0,
      leg.restCoxaYaw + step.coxaSwingRad * (1 - legTuck),
      0
    );
    leg.femurPivot.rotation.set(
      0,
      0,
      leg.side * (leg.restFemurPitch + step.femurLiftRad * (1 - legTuck) - legTuck * 0.48)
    );
    leg.tibiaPivot.rotation.set(
      0,
      0,
      leg.side * (leg.restTibiaPitch + step.tibiaAdjustRad * (1 - legTuck) - legTuck * 0.55)
    );
  }

  // 4. Head, antennae, mandibles & abdomen base breathing
  let headYaw = beh.headYawRad;
  let headPitch = beh.headPitchRad;
  let headRoll = 0;
  let abdomenPitch = Math.sin(timeSec * 2.5) * beh.abdomenBreathAmp;
  const abdomenScalePulse = 1 + Math.sin(timeSec * 2.6) * beh.abdomenBreathAmp * 0.45;
  structure.abdomenPivot.scale.set(1, abdomenScalePulse, 1);

  if (structure.leftAntenna && structure.rightAntenna) {
    const antFreq = anim === 'mover_antenas' ? 8.2 : beh.antennaWaveSpeed;
    const antAmp = anim === 'mover_antenas' ? 0.52 : beh.antennaWaveAmp;
    structure.leftAntenna.rotation.x = Math.sin(timeSec * antFreq) * antAmp;
    structure.leftAntenna.rotation.y = 0.24 + Math.cos(timeSec * antFreq * 0.7) * antAmp * 0.55;
    structure.rightAntenna.rotation.x = Math.sin(timeSec * antFreq + 1.4) * antAmp;
    structure.rightAntenna.rotation.y = -0.24 - Math.cos(timeSec * antFreq * 0.7 + 1.1) * antAmp * 0.55;
  }

  if (structure.leftMandible && structure.rightMandible) {
    const chewRate =
      anim === 'alimentarse'
        ? 11.5
        : anim === 'transportar_objeto'
          ? 0
          : beh.mandibleChewSpeed;
    const jawOpen =
      anim === 'transportar_objeto'
        ? 0.24
        : chewRate > 0
          ? 0.08 + Math.abs(Math.sin(timeSec * chewRate)) * 0.28
          : 0.05;
    structure.leftMandible.rotation.y = jawOpen;
    structure.rightMandible.rotation.y = -jawOpen;
  }

  // 5. Species-specific specialized animations!
  // --- Praying Mantis ---
  if (sp.hasRaptorialForelegs) {
    const foreLegs = structure.legs.filter((l) => l.isForeleg);
    if (anim === 'postura_espera') {
      // Iconic gentle leaf-sway camouflage rocking
      bodyRoll += Math.sin(timeSec * 1.4) * 0.09;
      headYaw += Math.sin(timeSec * 0.9) * 0.45;
      for (const fl of foreLegs) {
        fl.coxaPivot.rotation.y = fl.side * 0.15;
        fl.femurPivot.rotation.set(-0.65, 0, fl.side * 0.25);
        fl.tibiaPivot.rotation.set(1.42, 0, 0);
      }
    } else if (anim === 'girar_cabeza') {
      headYaw = Math.sin(timeSec * 1.7) * 0.92;
      headRoll = Math.sin(timeSec * 1.7) * 0.22;
      headPitch = -0.08 + Math.cos(timeSec * 2.2) * 0.14;
      for (const fl of foreLegs) {
        fl.femurPivot.rotation.set(-0.62, 0, fl.side * 0.2);
        fl.tibiaPivot.rotation.set(1.38, 0, 0);
      }
    } else if (anim === 'extender_patas_delanteras' || anim === 'postura_defensiva') {
      const threat = 0.5 - 0.5 * Math.cos(timeSec * 2.4);
      bodyPitch -= 0.22 * threat;
      for (const fl of foreLegs) {
        fl.coxaPivot.rotation.y = fl.side * (0.2 + threat * 0.65);
        fl.femurPivot.rotation.set(-0.95 - threat * 0.35, 0, fl.side * (0.45 + threat * 0.5));
        fl.tibiaPivot.rotation.set(0.35 + (1 - threat) * 0.95, 0, 0);
      }
    } else if (anim === 'capturar_presa') {
      // Authentic ambush -> coil -> lightning strike -> grasp & eat loop (3.4s)
      const cycle = (timeSec % 3.4) / 3.4;
      let strike = 0;
      let coil = 0;
      let hold = 0;
      if (cycle < 0.38) {
        // Focused stalking sway
        coil = smoothstep01(cycle / 0.38);
        headYaw = Math.sin(timeSec * 2.5) * 0.12;
        headPitch = -0.14 * coil;
        bodyOffsetZ -= coil * 0.04;
      } else if (cycle < 0.48) {
        // Lightning foreleg strike forward!
        strike = smoothstep01((cycle - 0.38) / 0.1);
        bodyOffsetZ += strike * 0.11;
        bodyPitch -= strike * 0.18;
      } else if (cycle < 0.8) {
        // Grasping & consuming captured prey
        hold = 1;
        bodyOffsetZ += 0.05;
        headPitch = 0.18 + Math.sin(timeSec * 14) * 0.07;
      } else {
        // Recover back to ambush stance
        const rec = smoothstep01((cycle - 0.8) / 0.2);
        hold = 1 - rec;
      }

      for (const fl of foreLegs) {
        if (strike > 0) {
          fl.coxaPivot.rotation.y = fl.side * (0.12 - strike * 0.08);
          fl.femurPivot.rotation.set(-0.6 - strike * 0.95, 0, fl.side * 0.15);
          fl.tibiaPivot.rotation.set(1.35 - strike * 1.15, 0, 0);
        } else if (hold > 0) {
          fl.coxaPivot.rotation.y = fl.side * 0.06;
          fl.femurPivot.rotation.set(-0.85, 0, fl.side * 0.12);
          fl.tibiaPivot.rotation.set(1.25 + Math.sin(timeSec * 10) * 0.08, 0, 0);
        } else {
          fl.coxaPivot.rotation.y = fl.side * 0.18;
          fl.femurPivot.rotation.set(-0.55 - coil * 0.25, 0, fl.side * 0.22);
          fl.tibiaPivot.rotation.set(1.45, 0, 0);
        }
      }
    } else {
      // Folded raptorial forelegs during regular walking/idle
      for (const fl of foreLegs) {
        fl.femurPivot.rotation.set(-0.58, 0, fl.side * 0.22);
        fl.tibiaPivot.rotation.set(1.38, 0, 0);
      }
    }
  }

  // --- Grasshopper & Cricket Jump & Stridulation ---
  if (sp.hasJumpingHindLegs) {
    const hindLegs = structure.legs.filter((l) => l.isHindJumping);
    if (anim === 'preparar_salto') {
      const crouch = 0.5 - 0.5 * Math.cos(timeSec * 2.2);
      bodyOffsetY -= crouch * 0.055;
      bodyPitch -= 0.18 * crouch;
      for (const hl of hindLegs) {
        hl.femurPivot.rotation.z = hl.side * (hl.restFemurPitch + 0.55 * crouch);
        hl.tibiaPivot.rotation.z = hl.side * (hl.restTibiaPitch - 0.65 * crouch);
      }
    } else if (anim === 'saltar' || anim === 'aterrizar_salto') {
      const cycle = (timeSec % 2.4) / 2.4;
      let jumpY = 0;
      let jumpZ = 0;
      let ext = 0;
      if (cycle < 0.24) {
        const c = smoothstep01(cycle / 0.24);
        bodyOffsetY -= c * 0.05;
        bodyPitch -= c * 0.16;
      } else if (cycle < 0.72) {
        const airU = (cycle - 0.24) / 0.48;
        jumpY = 4 * airU * (1 - airU) * 0.34;
        jumpZ = (airU - 0.5) * 0.32;
        ext = Math.sin(airU * Math.PI);
        bodyPitch = -0.35 + airU * 0.62;
      } else {
        const land = 1 - smoothstep01((cycle - 0.72) / 0.28);
        bodyOffsetY -= land * 0.035;
        bodyPitch = 0.08 * land;
      }
      bodyOffsetY += jumpY;
      bodyOffsetZ += jumpZ;
      for (const hl of hindLegs) {
        hl.femurPivot.rotation.z = hl.side * (hl.restFemurPitch - ext * 0.85);
        hl.tibiaPivot.rotation.z = hl.side * (hl.restTibiaPitch + ext * 1.05);
      }
    } else if (anim === 'estridular') {
      // Rhythmic hind-femur / wing stridulation chirp bursts
      const burst = Math.sin(timeSec * 2.2) > -0.15 ? 1 : 0;
      const rub = burst * Math.sin(timeSec * 28) * 0.28;
      for (const hl of hindLegs) {
        hl.femurPivot.rotation.z = hl.side * (hl.restFemurPitch + 0.24 + rub);
        hl.tibiaPivot.rotation.z = hl.side * (hl.restTibiaPitch - 0.22);
      }
      abdomenPitch += rub * 0.22;
    }
  }

  // --- Spiders: Silk Suspension & Defensive Rear-Up ---
  if (sp.group === 'arachnid') {
    if (anim === 'suspenderse_hilo') {
      const drop = 0.5 - 0.5 * Math.cos(timeSec * 1.45);
      const hangY = 0.42 - drop * 0.28;
      bodyOffsetY = hangY;
      bodyPitch = 0.48; // Facing downward along silk thread
      bodyYaw = Math.sin(timeSec * 1.1) * 0.42;
      for (let i = 0; i < structure.legs.length; i++) {
        const leg = structure.legs[i];
        const wave = Math.sin(timeSec * 3.8 + i * 0.7) * 0.14;
        leg.femurPivot.rotation.z = leg.side * (leg.restFemurPitch + 0.22 + wave);
        leg.tibiaPivot.rotation.z = leg.side * (leg.restTibiaPitch - 0.18 + wave * 0.5);
      }
      if (structure.silkThreadMesh) {
        const threadLen = Math.max(0.08, 0.78 - hangY);
        structure.silkThreadMesh.scale.set(1, threadLen, 1);
        structure.silkThreadMesh.position.set(0, hangY + threadLen * 0.5, 0);
      }
    } else if (anim === 'postura_defensiva' || beh.defensiveAlertWeight > 0.6) {
      const w = anim === 'postura_defensiva' ? 1 : beh.defensiveAlertWeight;
      const pulse = 0.8 + Math.sin(timeSec * 5.2) * 0.2;
      bodyPitch -= 0.46 * w * pulse;
      bodyOffsetY += 0.04 * w;
      for (const leg of structure.legs) {
        if (leg.index < 2) {
          // Raise front pair of legs menacingly!
          leg.femurPivot.rotation.z = leg.side * (leg.restFemurPitch + 0.95 * w * pulse);
          leg.tibiaPivot.rotation.z = leg.side * (leg.restTibiaPitch + 0.55 * w);
        }
      }
    }
  }

  // --- Scorpions: Articulated Pincers & Metasoma Stinger ---
  if (sp.group === 'scorpion') {
    const snap =
      anim === 'abrir_cerrar_pinzas'
        ? 0.5 + 0.5 * Math.sin(timeSec * 4.4)
        : anim === 'postura_defensiva'
          ? 0.75 + 0.25 * Math.sin(timeSec * 6.0)
          : 0.25 + 0.15 * Math.sin(timeSec * 1.8);

    for (const pincer of structure.pincers) {
      const sway =
        anim === 'abrir_cerrar_pinzas'
          ? Math.sin(timeSec * 2.2 + pincer.side) * 0.22
          : anim === 'postura_defensiva'
            ? 0.28
            : Math.sin(timeSec * 1.4) * 0.08;
      pincer.armPivot.rotation.y = pincer.side * (0.22 + sway);
      pincer.armPivot.rotation.x = anim === 'postura_defensiva' ? -0.34 : -0.12 * snap;
      pincer.clawUpper.rotation.y = -pincer.side * (0.08 + snap * 0.42);
      pincer.clawLower.rotation.y = pincer.side * (0.08 + snap * 0.42);
    }

    const tailRaise =
      anim === 'elevar_metasoma'
        ? 0.65 + 0.35 * Math.sin(timeSec * 2.1)
        : anim === 'postura_defensiva'
          ? 1.0
          : 0.45 + Math.sin(timeSec * 1.5) * 0.08;

    for (let i = 0; i < structure.metasomaSegments.length; i++) {
      const seg = structure.metasomaSegments[i];
      // Curving over the scorpion's back smoothly without clipping the torso
      const baseCurve = 0.34 + i * 0.06;
      const dynamicCurl = baseCurve + tailRaise * (0.14 + i * 0.05);
      seg.rotation.x = dynamicCurl;
      seg.rotation.y = Math.sin(timeSec * 2.6 - i * 0.45) * 0.06 * tailRaise;
    }
  }

  // --- Centipedes, Millipedes & Caterpillars: Multi-segment Articulation ---
  if (structure.bodySegments.length > 0) {
    if (sp.id === 'milpies' && anim === 'enrollarse') {
      // Iconic millipede defensive tight spiral curl!
      const curl = 0.5 - 0.5 * Math.cos(timeSec * 1.4);
      const curlWeight = smoothstep01(curl * 1.15);
      bodyPitch = curlWeight * 0.4;
      bodyOffsetY = standY + curlWeight * 0.08;
      for (let i = 0; i < structure.bodySegments.length; i++) {
        const seg = structure.bodySegments[i];
        seg.pivot.rotation.set(-curlWeight * 0.58, 0, 0);
      }
      // Tuck ventral legs neatly inside the spiral
      for (const leg of structure.legs) {
        leg.femurPivot.rotation.z = leg.side * (leg.restFemurPitch - curlWeight * 0.65);
      }
    } else if (sp.group === 'caterpillar') {
      // Authentic inchworm contraction & extension peristaltic wave!
      const moving =
        anim === 'desplazarse_oruga' ||
        anim === 'trepar' ||
        anim === 'caminar' ||
        anim === 'explorar';
      const curlDef = anim === 'enrollarse' ? 0.5 - 0.5 * Math.cos(timeSec * 1.5) : 0;
      const wavePhase = timeSec * 4.2;
      for (let i = 0; i < structure.bodySegments.length; i++) {
        const seg = structure.bodySegments[i];
        if (curlDef > 0.02) {
          seg.pivot.rotation.set(0, curlDef * 0.56, 0);
          seg.pivot.position.y = seg.restPos.y;
        } else if (moving) {
          const u = i / Math.max(1, structure.bodySegments.length - 1);
          // Arching hump propagates from rear to front!
          const hump = Math.max(0, Math.sin(wavePhase - (1 - u) * Math.PI * 1.65));
          seg.pivot.position.y = seg.restPos.y + hump * 0.048;
          seg.pivot.rotation.x = Math.cos(wavePhase - (1 - u) * Math.PI * 1.65) * 0.22;
          seg.pivot.rotation.y = Math.sin(wavePhase * 0.5 + i * 0.4) * 0.06;
        } else {
          seg.pivot.position.y = seg.restPos.y;
          seg.pivot.rotation.set(
            anim === 'alimentarse' && i < 2 ? 0.14 + Math.sin(timeSec * 7) * 0.06 : 0,
            Math.sin(timeSec * 1.6 + i * 0.4) * 0.05,
            0
          );
        }
      }
    } else {
      // Centipede & Millipede traveling sinuous body wave
      const moving = gaitMode !== 'idle';
      const waveAmp = sp.id === 'ciempies' ? 0.18 : 0.07;
      for (let i = 0; i < structure.bodySegments.length; i++) {
        const seg = structure.bodySegments[i];
        seg.pivot.rotation.set(
          0,
          moving ? Math.sin(timeSec * 6.2 - i * 0.65) * waveAmp : Math.sin(timeSec * 1.4 - i * 0.4) * 0.03,
          0
        );
      }
    }
  }

  // 6. Wings & Elytra (Flying insects + Beetles/Ladybugs)
  if (structure.elytra.length > 0) {
    const open = flight?.elytraOpen ?? 0;
    for (const el of structure.elytra) {
      el.pivot.rotation.y = el.restYaw + el.side * open * 0.72;
      el.pivot.rotation.x = el.restPitch - open * 0.68;
      el.pivot.rotation.z = -el.side * open * 0.32;
    }
  }

  if (structure.wings.length > 0) {
    for (const w of structure.wings) {
      const flap = flight
        ? w.pair === 'fore'
          ? flight.foreWingFlapRad
          : flight.hindWingFlapRad
        : sp.wingKind === 'butterfly_4'
          ? 0.48 + Math.sin(timeSec * 1.8) * 0.18
          : sp.wingKind === 'dragonfly_4'
            ? 0.06 + Math.sin(timeSec * 2.2) * 0.04
            : 0.1;
      const pitch = flight?.wingPitchRad ?? 0;
      const beetleUnfold =
        sp.wingKind === 'elytra_beetle' ? (flight?.elytraOpen ?? 0) : 1;

      w.pivot.visible = sp.wingKind !== 'elytra_beetle' || beetleUnfold > 0.15;
      w.pivot.scale.setScalar(
        sp.wingKind === 'elytra_beetle' ? Math.max(0.05, beetleUnfold) : 1
      );
      w.pivot.rotation.z = w.side * (w.restRoll + flap);
      w.pivot.rotation.y = w.side * w.restYaw;
      w.pivot.rotation.x = pitch;

      if (w.blurMesh) {
        const blurMat = w.blurMesh.material as THREE.MeshBasicMaterial;
        const op = flight?.wingBlurOpacity ?? 0;
        blurMat.opacity = op;
        w.blurMesh.visible = op > 0.02;
      }
    }
  }

  // 7. Apply flight offsets if airborne
  if (flight && flight.isAirborne) {
    bodyOffsetX += flight.offsetX;
    bodyOffsetY += flight.offsetY;
    bodyOffsetZ += flight.offsetZ;
    bodyYaw += flight.yawRad;
    bodyPitch += flight.pitchRad;
    bodyRoll += flight.rollRad;
  }

  // 8. Commit head, abdomen & bodyRoot poses
  structure.headPivot.rotation.set(headPitch, headYaw, headRoll);
  structure.abdomenPivot.rotation.x = abdomenPitch;
  structure.bodyRoot.position.set(bodyOffsetX, bodyOffsetY, bodyOffsetZ);
  structure.bodyRoot.rotation.set(bodyPitch, bodyYaw, bodyRoll, 'YXZ');

  // 9. Surface alignment (reusing AnimalSurfaceLocomotion + extended surfaces) or manual trajectory
  if (applySurface) {
    if (traj.active) {
      structure.surfaceAnchor.position.copy(traj.position);
      structure.surfaceAnchor.rotation.set(traj.pitchRad, traj.yawRad, 0, 'YXZ');
    } else {
      const along = flight?.isAirborne ? 0 : gait.alongDelta;
      const lat = flight?.isAirborne ? 0 : gait.lateralDelta;
      const surfPose = evaluateArthropodSurfaceContact(surface, along, lat);
      structure.surfaceAnchor.position.copy(surfPose.contactPoint);
      structure.surfaceAnchor.quaternion.copy(surfPose.orientation);
      if (gait.headingYawRad !== 0 && !flight?.isAirborne) {
        const localHeading = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 1, 0),
          gait.headingYawRad
        );
        structure.surfaceAnchor.quaternion.multiply(localHeading);
      }
    }
  } else {
    structure.surfaceAnchor.position.set(0, 0, 0);
    structure.surfaceAnchor.quaternion.identity();
  }
}
