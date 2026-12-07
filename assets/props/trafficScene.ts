import * as THREE from 'three';
import { createCarProp, type VehiclePropHandle } from './car';
import { createPickupProp } from './pickup';
import type { PropDimensions } from './propConfig';
import { createBottleneckRoadProp } from './roadBottleneck';
import { createStraightRoadProp } from './roadStraight';
import {
  TRACK_BOTTLENECK_CENTER_Z,
  TRACK_STRAIGHT_CENTER_Z,
  TRAFFIC_FLEET_SPECS,
  createTrafficSimState,
  stepTrafficSim,
  type TrafficMode,
  type TrafficSimState,
} from './trafficSim';

export interface TrafficTestSceneOptions {
  initialMode?: TrafficMode;
}

export interface TrafficTestSceneHandle {
  group: THREE.Group;
  dimensions: PropDimensions;
  getMode: () => TrafficMode;
  setMode: (mode: TrafficMode) => void;
  reset: (mode?: TrafficMode) => void;
  step: (dtSec: number) => void;
  dispose: () => void;
}

/**
 * Standalone animated traffic test scene combining:
 * - 1 × Tramo recto (0.80 m, 2 lanes)
 * - 1 × Estrechamiento (1.00 m, 2-to-1 gradual merge) connected flush with zero gap
 * - 6 × vehicle instances (3 compact cars + 3 pickup trucks in varied colors)
 *
 * Centered around (0, 0, 0) for studio orbiting while preserving exact 1:1 meter coordinates.
 */
export function createTrafficTestScene(
  options: TrafficTestSceneOptions = {}
): TrafficTestSceneHandle {
  const group = new THREE.Group();
  group.name = 'scene_trafico_embotellamiento';

  // Inner track container shifted +0.10 m in Z so the 1.80 m road spans [-0.90, +0.90]
  const trackContainer = new THREE.Group();
  trackContainer.name = 'traffic_track_root';
  trackContainer.position.set(0, 0, 0.10);
  group.add(trackContainer);

  const straightRoad = createStraightRoadProp();
  straightRoad.group.position.set(0, 0, TRACK_STRAIGHT_CENTER_Z);
  trackContainer.add(straightRoad.group);

  const bottleneckRoad = createBottleneckRoadProp();
  bottleneckRoad.group.position.set(0, 0, TRACK_BOTTLENECK_CENTER_Z);
  trackContainer.add(bottleneckRoad.group);

  // Instantiate 6 independent vehicles sharing geometries/base mats with distinct body colors
  const vehicleHandles: VehiclePropHandle[] = TRAFFIC_FLEET_SPECS.map((spec) => {
    const handle =
      spec.kind === 'car'
        ? createCarProp({ color: spec.color })
        : createPickupProp({ color: spec.color });
    handle.group.name = `traffic_vehicle_${spec.id}_${spec.kind}`;
    trackContainer.add(handle.group);
    return handle;
  });

  let simState: TrafficSimState = createTrafficSimState(options.initialMode ?? 'fluido');

  const syncMeshesFromState = () => {
    for (let i = 0; i < simState.vehicles.length; i++) {
      const v = simState.vehicles[i];
      const handle = vehicleHandles[i];
      handle.group.visible = !v.waitingToSpawn;
      if (!v.waitingToSpawn) {
        handle.group.position.set(v.x, v.y, v.z);
        handle.group.rotation.set(0, v.yaw, 0);
        if (v.wheelAngleDelta > 0) {
          handle.spinWheels(v.wheelAngleDelta);
        }
      }
    }
  };

  // Run one tiny zero-delta sync so initial vehicles sit cleanly on the road immediately
  syncMeshesFromState();

  const reset = (nextMode?: TrafficMode) => {
    const targetMode = nextMode ?? simState.mode;
    simState = createTrafficSimState(targetMode);
    syncMeshesFromState();
  };

  const setMode = (mode: TrafficMode) => {
    if (simState.mode === mode) return;
    reset(mode);
  };

  const step = (dtSec: number) => {
    // Substep slightly if dt is large (e.g. software WebGL pacing) to keep braking rock-solid
    const clampedTotal = Math.max(0, Math.min(0.25, dtSec));
    if (clampedTotal <= 0) return;
    const maxSub = 0.04;
    let remaining = clampedTotal;
    while (remaining > 1e-5) {
      const sub = Math.min(maxSub, remaining);
      stepTrafficSim(simState, sub);
      remaining -= sub;
    }
    syncMeshesFromState();
  };

  return {
    group,
    dimensions: { width: 0.472, depth: 1.80, height: 0.16 },
    getMode: () => simState.mode,
    setMode,
    reset,
    step,
    dispose: () => {
      straightRoad.dispose();
      bottleneckRoad.dispose();
      for (const vh of vehicleHandles) {
        vh.dispose();
      }
    },
  };
}
