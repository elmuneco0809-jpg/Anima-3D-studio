import {
  BOTTLENECK_ROAD_LENGTH,
  ROAD_LANE_WIDTH,
  ROAD_SURFACE_Y,
  STRAIGHT_ROAD_LENGTH,
} from './roadMaterials';
import {
  evaluateBottleneckLaneCenterX,
  type TrafficLaneId,
} from './roadBottleneck';

export type TrafficMode = 'fluido' | 'embotellamiento';
export type VehicleKind = 'car' | 'pickup';

/**
 * Connected road track layout (world Z):
 * - Straight 2-lane road: center z = -0.60, spans [-1.00, -0.20] (length 0.80 m)
 * - Bottleneck 2-to-1 road: center z = +0.30, spans [-0.20, +0.80] (length 1.00 m)
 * Exact flush connection at z = -0.20 m (zero gap).
 */
export const TRACK_STRAIGHT_CENTER_Z = -0.60;
export const TRACK_BOTTLENECK_CENTER_Z = 0.30;
export const TRACK_START_Z = TRACK_STRAIGHT_CENTER_Z - STRAIGHT_ROAD_LENGTH / 2; // -1.00 m
export const TRACK_JOIN_Z = TRACK_STRAIGHT_CENTER_Z + STRAIGHT_ROAD_LENGTH / 2; // -0.20 m
export const TRACK_END_Z = TRACK_BOTTLENECK_CENTER_Z + BOTTLENECK_ROAD_LENGTH / 2; // +0.80 m

export const CAR_LENGTH = 0.228;
export const CAR_WIDTH = 0.144;
export const PICKUP_LENGTH = 0.264;
export const PICKUP_WIDTH = 0.148;

export const MIN_BUMPER_GAP = 0.048;
export const MERGE_CONFLICT_Z = -0.26;
export const MERGE_COMPLETE_Z = 0.52;

export interface SimVehicleSpec {
  id: number;
  kind: VehicleKind;
  color: string;
  lane: TrafficLaneId;
  length: number;
  width: number;
}

export interface SimVehicleState extends SimVehicleSpec {
  z: number;
  x: number;
  y: number;
  yaw: number;
  speed: number;
  braking: boolean;
  waitingToSpawn: boolean;
  spawnCooldown: number;
  wheelAngleDelta: number;
}

export interface TrafficSimState {
  mode: TrafficMode;
  elapsed: number;
  vehicles: SimVehicleState[];
}

export const TRAFFIC_FLEET_SPECS: readonly SimVehicleSpec[] = [
  { id: 0, kind: 'car', color: '#f97316', lane: 'left', length: CAR_LENGTH, width: CAR_WIDTH },
  { id: 1, kind: 'pickup', color: '#0ea5e9', lane: 'right', length: PICKUP_LENGTH, width: PICKUP_WIDTH },
  { id: 2, kind: 'car', color: '#22c55e', lane: 'left', length: CAR_LENGTH, width: CAR_WIDTH },
  { id: 3, kind: 'pickup', color: '#eab308', lane: 'right', length: PICKUP_LENGTH, width: PICKUP_WIDTH },
  { id: 4, kind: 'car', color: '#ef4444', lane: 'left', length: CAR_LENGTH, width: CAR_WIDTH },
  { id: 5, kind: 'pickup', color: '#6366f1', lane: 'right', length: PICKUP_LENGTH, width: PICKUP_WIDTH },
] as const;

/**
 * Evaluates lateral center X and forward heading yaw (+Z = 0) at any world Z on the connected track.
 */
export function evaluateTrackPose(
  lane: TrafficLaneId,
  worldZ: number
): { x: number; yaw: number } {
  const sampleX = (z: number) => {
    if (z <= TRACK_JOIN_Z) {
      return lane === 'left' ? -ROAD_LANE_WIDTH / 2 : ROAD_LANE_WIDTH / 2;
    }
    const localZ = Math.max(-0.5, Math.min(0.5, z - TRACK_BOTTLENECK_CENTER_Z));
    return evaluateBottleneckLaneCenterX(lane, localZ);
  };

  const x = sampleX(worldZ);
  const eps = 0.015;
  const xPrev = sampleX(worldZ - eps);
  const xNext = sampleX(worldZ + eps);
  const dx = xNext - xPrev;
  const dz = eps * 2;
  // In Three.js right-handed coords, +Y rotation turns +Z toward +X: yaw = atan2(dx, dz)
  const yaw = Math.atan2(dx, dz);
  return { x, yaw };
}

/**
 * Creates a clean deterministic initial state for either Fluido or Embotellamiento mode.
 */
export function createTrafficSimState(mode: TrafficMode): TrafficSimState {
  const vehicles: SimVehicleState[] = TRAFFIC_FLEET_SPECS.map((spec, idx) => {
    if (mode === 'fluido') {
      // Widely spaced staggered entry so cars glide through bottleneck without queuing
      const activeInitially = idx < 3;
      const startZ = idx === 0 ? 0.36 : idx === 1 ? -0.18 : idx === 2 ? -0.72 : TRACK_START_Z - 0.14;
      const pose = evaluateTrackPose(spec.lane, Math.max(TRACK_START_Z, startZ));
      return {
        ...spec,
        z: startZ,
        x: pose.x,
        y: ROAD_SURFACE_Y,
        yaw: pose.yaw,
        speed: activeInitially ? 0.36 : 0,
        braking: false,
        waitingToSpawn: !activeInitially,
        spawnCooldown: activeInitially ? 0 : (idx - 2) * 0.95,
        wheelAngleDelta: 0,
      };
    }

    // Embotellamiento: higher inflow density so a visible smooth-braking queue forms immediately before the merge
    const zInitByIdx = [0.24, -0.16, -0.46, -0.52, -0.82, -0.88];
    const zInit = zInitByIdx[idx];
    const pose = evaluateTrackPose(spec.lane, zInit);
    const initialSpeed = idx === 0 ? 0.14 : idx === 1 ? 0.09 : 0.16;

    return {
      ...spec,
      z: zInit,
      x: pose.x,
      y: ROAD_SURFACE_Y,
      yaw: pose.yaw,
      speed: initialSpeed,
      braking: idx > 0,
      waitingToSpawn: false,
      spawnCooldown: 0,
      wheelAngleDelta: 0,
    };
  });

  return {
    mode,
    elapsed: 0,
    vehicles,
  };
}

/**
 * Returns true if two active vehicles are in conflict (either same lane, or both near/inside the single-lane merge).
 */
function isBlockingPair(follower: SimVehicleState, leader: SimVehicleState): boolean {
  if (follower.lane === leader.lane) {
    return leader.z > follower.z;
  }
  // Cross-lane conflict activates as soon as the follower approaches the bottleneck merge entry
  const followerNearMerge = follower.z + follower.length * 0.5 > MERGE_CONFLICT_Z;
  const leaderNearMerge = leader.z + leader.length * 0.5 > MERGE_CONFLICT_Z;
  if (!followerNearMerge || !leaderNearMerge) return false;

  // Determine zipper-merge priority: whoever's front bumper is further ahead goes first (tie-break by id)
  const leaderFront = leader.z + leader.length * 0.5;
  const followerFront = follower.z + follower.length * 0.5;
  if (Math.abs(leaderFront - followerFront) > 0.004) {
    return leaderFront > followerFront;
  }
  return leader.id < follower.id;
}

/**
 * Advances the traffic simulation by dtSec using smooth IDM-like acceleration/braking
 * and strict bumper-gap enforcement so vehicles NEVER overlap or pass through each other.
 */
export function stepTrafficSim(state: TrafficSimState, dtSec: number): void {
  const dt = Math.max(0, Math.min(0.05, dtSec));
  if (dt <= 0) return;
  state.elapsed += dt;

  const isJam = state.mode === 'embotellamiento';
  const cruiseSpeed = isJam ? 0.34 : 0.42;
  const bottleneckCapSpeed = isJam ? 0.15 : 0.38;
  const desiredGap = isJam ? 0.062 : 0.14;
  const maxAccel = 0.55;
  const comfortBrake = 0.95;

  // Periodic mild metering wave at the pinch point during Embotellamiento so vehicles visibly brake,
  // hold a clean stopped queue before the narrowing, and then filter smoothly into the single lane
  const jamCycle = state.elapsed % 4.6;
  const meteringHold = isJam && jamCycle >= 1.4 && jamCycle <= 2.6;

  // 1. Handle respawning of exited vehicles with strict entry clearance
  for (const v of state.vehicles) {
    v.wheelAngleDelta = 0;
    if (!v.waitingToSpawn) continue;

    v.spawnCooldown = Math.max(0, v.spawnCooldown - dt);
    if (v.spawnCooldown > 0) continue;

    const entryZ = TRACK_START_Z + 0.04;
    const minEntrySpacing = isJam ? 0.075 : 0.24;

    let entryClear = true;
    for (const other of state.vehicles) {
      if (other.id === v.id || other.waitingToSpawn) continue;
      if (other.lane === v.lane) {
        const rearOfOther = other.z - other.length * 0.5;
        const frontOfNew = entryZ + v.length * 0.5;
        if (rearOfOther < frontOfNew + minEntrySpacing) {
          entryClear = false;
          break;
        }
      } else if (!isJam) {
        // In Fluido mode, keep opposite lane gently staggered too so merging stays effortless
        if (Math.abs(other.z - entryZ) < 0.22) {
          entryClear = false;
          break;
        }
      }
    }

    if (entryClear) {
      v.waitingToSpawn = false;
      v.z = entryZ;
      v.speed = isJam ? 0.26 : 0.38;
      v.braking = false;
      const pose = evaluateTrackPose(v.lane, v.z);
      v.x = pose.x;
      v.yaw = pose.yaw;
    }
  }

  // 2. Compute smooth target acceleration for each active vehicle (order front-to-back)
  const active = state.vehicles
    .filter((v) => !v.waitingToSpawn)
    .sort((a, b) => b.z - a.z);

  const nextSpeeds = new Map<number, { speed: number; braking: boolean }>();

  for (const v of active) {
    const inBottleneck = v.z > TRACK_JOIN_Z - 0.05;
    let targetSpeed = inBottleneck ? bottleneckCapSpeed : cruiseSpeed;

    // Gentle bottleneck metering slowdown right before entering the 1-lane throat in Embotellamiento
    if (meteringHold && v.z > -0.22 && v.z < 0.08) {
      targetSpeed = 0.0;
    }

    // Find nearest blocking leader (same lane OR cross-lane merge priority vehicle)
    let minGap = Infinity;
    let leaderSpeed = targetSpeed;

    for (const other of active) {
      if (other.id === v.id) continue;
      if (!isBlockingPair(v, other)) continue;

      const gap = other.z - other.length * 0.5 - (v.z + v.length * 0.5);
      if (gap < minGap) {
        minGap = gap;
        leaderSpeed = other.speed;
      }
    }

    let accel = ((targetSpeed - v.speed) / 0.45);
    accel = Math.max(-comfortBrake, Math.min(maxAccel, accel));

    if (Number.isFinite(minGap)) {
      const safeDist = desiredGap + v.speed * 0.48;
      if (minGap <= MIN_BUMPER_GAP * 1.08) {
        // Firm smooth stop before minimum bumper clearance
        accel = -comfortBrake * 2.2;
      } else if (minGap < safeDist) {
        const ratio = (safeDist - minGap) / Math.max(0.01, safeDist - MIN_BUMPER_GAP);
        const approachDelta = Math.max(0, v.speed - leaderSpeed);
        const brakeDecel = ratio * comfortBrake * 1.45 + approachDelta * 2.4;
        accel = Math.min(accel, -brakeDecel);
      }
    }

    let newSpeed = Math.max(0, Math.min(cruiseSpeed, v.speed + accel * dt));
    if (newSpeed < 0.008 && accel < 0) {
      newSpeed = 0;
    }
    nextSpeeds.set(v.id, { speed: newSpeed, braking: accel < -0.15 || newSpeed < 0.03 });
  }

  // 3. Integrate positions front-to-back with strict physical non-overlap bumper clamp
  for (const v of active) {
    const info = nextSpeeds.get(v.id)!;
    const prevZ = v.z;
    let proposedZ = prevZ + info.speed * dt;

    // Hard safety guard: never encroach closer than MIN_BUMPER_GAP behind any blocking vehicle
    for (const other of active) {
      if (other.id === v.id) continue;
      if (!isBlockingPair(v, other)) continue;

      const maxAllowedZ = other.z - other.length * 0.5 - v.length * 0.5 - MIN_BUMPER_GAP;
      if (proposedZ > maxAllowedZ) {
        proposedZ = Math.min(proposedZ, Math.max(prevZ, maxAllowedZ));
        info.speed = Math.min(info.speed, Math.max(0, (proposedZ - prevZ) / dt));
        info.braking = true;
      }
    }

    v.z = proposedZ;
    v.speed = info.speed;
    v.braking = info.braking;

    const movedDist = Math.max(0, v.z - prevZ);
    const wheelRadius = v.kind === 'pickup' ? 0.028 : 0.025;
    v.wheelAngleDelta = movedDist / wheelRadius;

    // Recycle smoothly once fully past exit
    if (v.z - v.length * 0.5 > TRACK_END_Z + 0.05) {
      v.waitingToSpawn = true;
      v.spawnCooldown = isJam ? 0.18 : 0.55;
      v.speed = 0;
      v.braking = false;
      continue;
    }

    const pose = evaluateTrackPose(v.lane, v.z);
    v.x = pose.x;
    v.yaw = pose.yaw;
  }
}

/**
 * Pure collision checker used by unit tests to guarantee zero visible vehicle overlaps.
 * Checks 2D center-to-center overlap using conservative footprints on both X and Z.
 */
export function hasAnyVehicleOverlap(vehicles: readonly SimVehicleState[]): boolean {
  const active = vehicles.filter((v) => !v.waitingToSpawn);
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      const dx = Math.abs(a.x - b.x);
      const dz = Math.abs(a.z - b.z);
      const minX = (a.width + b.width) * 0.48;
      const minZ = (a.length + b.length) * 0.49;
      if (dx < minX && dz < minZ) {
        return true;
      }
    }
  }
  return false;
}

// ============================================================================
// DATA PACKET FLOW SIMULATION (Queue pause + Lost packet disappearance)
// ============================================================================

export type PacketInstanceStatus = 'moving' | 'queued' | 'dropping' | 'lost';

export interface PacketInstanceState {
  id: number;
  color: string;
  x: number;
  y: number;
  z: number;
  scale: number;
  visible: boolean;
  status: PacketInstanceStatus;
}

export const PACKET_FLOW_COLORS: readonly string[] = [
  '#f97316',
  '#06b6d4',
  '#22c55e',
  '#8b5cf6',
  '#f43f5e', // Packet #4 (index 4) visually pauses at queue tail & disappears (lost packet)
  '#f59e0b',
] as const;

export const PACKET_FLOW_CYCLE_SEC = 6.4;
export const PACKET_TRACK_Y = 0.018;

function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
}

function easeInOut(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/**
 * Evaluates 6 identical data-packet instances along a miniature fiber/network lane (+Z)
 * for any elapsed time `tSec`:
 * - Packets enter smoothly, pause neatly spaced in a waiting queue, and continue flowing out.
 * - Packet index 4 ("paquete perdido") arrives at the back of the full queue, pauses, shrinks,
 *   and disappears (`visible = false`), clearly illustrating packet loss in a congested buffer.
 */
export function evaluatePacketFlow(tSec: number): PacketInstanceState[] {
  const cycleT = ((tSec % PACKET_FLOW_CYCLE_SEC) + PACKET_FLOW_CYCLE_SEC) % PACKET_FLOW_CYCLE_SEC;
  const u = cycleT / PACKET_FLOW_CYCLE_SEC; // [0..1]

  const zStart = -0.58;
  const zEnd = 0.58;
  const queueSlotsZ = [0.06, -0.09, -0.24, -0.39];

  const packets: PacketInstanceState[] = [];

  // Packets 0..3: enter smoothly, pause together in a clean spaced queue, then stream out one by one
  for (let i = 0; i < 4; i++) {
    const enterStart = i * 0.06;
    const arriveQueue = 0.16 + i * 0.07;
    const departQueue = 0.50 + i * 0.075;
    const exitDone = Math.min(0.98, departQueue + 0.24);
    const slotZ = queueSlotsZ[i];

    let z = zStart;
    let scale = 1.0;
    let visible = true;
    let status: PacketInstanceStatus = 'moving';

    if (u < enterStart) {
      z = zStart;
      scale = 0.01;
      visible = false;
      status = 'moving';
    } else if (u < arriveQueue) {
      const k = easeInOut((u - enterStart) / (arriveQueue - enterStart));
      z = zStart + (slotZ - zStart) * k;
      scale = Math.min(1, k * 4.5);
      status = 'moving';
    } else if (u < departQueue) {
      // Clean pause in queue line with subtle vertical breathing/anticipation
      z = slotZ;
      scale = 1.0;
      status = 'queued';
    } else if (u < exitDone) {
      const k = easeInOut((u - departQueue) / (exitDone - departQueue));
      z = slotZ + (zEnd - slotZ) * k;
      scale = k > 0.85 ? Math.max(0.05, (1 - k) / 0.15) : 1.0;
      status = 'moving';
    } else {
      z = zEnd;
      scale = 0.01;
      visible = false;
      status = 'moving';
    }

    const bob = status === 'moving' && visible ? Math.sin(tSec * 6 + i * 1.4) * 0.003 : 0;
    packets.push({
      id: i,
      color: PACKET_FLOW_COLORS[i],
      x: 0,
      y: PACKET_TRACK_Y + bob,
      z,
      scale,
      visible,
      status,
    });
  }

  // Packet 4: LOST PACKET ("paquete perdido") — approaches full queue, pauses, shrinks & vanishes!
  {
    const enterStart = 0.22;
    const arriveTail = 0.36;
    const dropStart = 0.44;
    const dropEnd = 0.56;
    const tailZ = -0.52;

    let z = zStart;
    let y = PACKET_TRACK_Y;
    let scale = 1.0;
    let visible = true;
    let status: PacketInstanceStatus = 'moving';

    if (u < enterStart) {
      visible = false;
      scale = 0.01;
      status = 'moving';
    } else if (u < arriveTail) {
      const k = easeInOut((u - enterStart) / (arriveTail - enterStart));
      z = zStart + (tailZ - zStart) * k;
      scale = Math.min(1, k * 4.0);
      status = 'moving';
    } else if (u < dropStart) {
      // Blocked behind full queue
      z = tailZ;
      scale = 1.0;
      status = 'queued';
    } else if (u < dropEnd) {
      // Smooth shrink + slight upward pop as packet drops
      const k = easeInOut((u - dropStart) / (dropEnd - dropStart));
      z = tailZ;
      y = PACKET_TRACK_Y + Math.sin(k * Math.PI) * 0.035;
      scale = Math.max(0.04, 1 - k);
      status = 'dropping';
    } else {
      // Disappeared completely -> lost packet!
      z = tailZ;
      scale = 0.01;
      visible = false;
      status = 'lost';
    }

    packets.push({
      id: 4,
      color: PACKET_FLOW_COLORS[4],
      x: 0,
      y,
      z,
      scale,
      visible,
      status,
    });
  }

  // Packet 5: arrives after queue clears and sails straight through unobstructed
  {
    const enterStart = 0.62;
    const exitDone = 0.96;
    let z = zStart;
    let scale = 1.0;
    let visible = true;
    if (u < enterStart || u >= exitDone) {
      visible = false;
      scale = 0.01;
    } else {
      const k = easeInOut((u - enterStart) / (exitDone - enterStart));
      z = zStart + (zEnd - zStart) * k;
      scale = k < 0.1 ? k / 0.1 : k > 0.9 ? (1 - k) / 0.1 : 1.0;
    }
    packets.push({
      id: 5,
      color: PACKET_FLOW_COLORS[5],
      x: 0,
      y: PACKET_TRACK_Y + (visible ? Math.sin(tSec * 6 + 4) * 0.003 : 0),
      z,
      scale,
      visible,
      status: 'moving',
    });
  }

  return packets;
}
