import * as THREE from 'three';
import {
  TRAFFIC_STATES,
  URBAN_VEHICLES,
  type TrafficStateId,
  type UrbanVehicleTypeId,
} from './urbanCatalog';

export interface UrbanVehicleInstance {
  id: string;
  type: UrbanVehicleTypeId;
  group: THREE.Group;
  wheels: THREE.Mesh[];
  frontDoorPivot: THREE.Group | null;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  blinkerMat: THREE.MeshStandardMaterial;
  sirenRedMat?: THREE.MeshStandardMaterial;
  sirenBlueMat?: THREE.MeshStandardMaterial;
  routeIndex: number;
  routeOffset: number;
  baseSpeed: number;
  parked: boolean;
  abandoned: boolean;
}

export interface UrbanTrafficControllerHandle {
  group: THREE.Group;
  vehicles: UrbanVehicleInstance[];
  setTrafficConfig: (params: {
    trafficDensity: number;
    trafficState: TrafficStateId;
    abandonedVehicles: number;
    emergencyPresence: number;
    headlightsOn: boolean;
    maxActiveCount: number;
  }) => void;
  setVehicleDoorOpen: (vehicleId: string, openRatio: number) => void;
  update: (timeSec: number) => void;
  dispose: () => void;
}

const ROUTES: readonly [number, number, number, number][] = [
  [-36, 3.2, 36, 3.2],
  [36, -3.2, -36, -3.2],
  [3.2, -36, 3.2, 36],
  [-3.2, 36, -3.2, -36],
];

export function buildUrbanTrafficSystem(): UrbanTrafficControllerHandle {
  const group = new THREE.Group();
  group.name = 'UrbanTrafficSystem';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10));
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.88 }));
  const glassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x223346, roughness: 0.2, metalness: 0.35 }));

  const fleetSpec: { type: UrbanVehicleTypeId; color: string; route: number; offset: number; speed: number }[] = [
    { type: 'automovil', color: '#4b6584', route: 0, offset: 0.08, speed: 6.2 },
    { type: 'ambulancia', color: '#eef2f6', route: 0, offset: 0.34, speed: 7.4 },
    { type: 'camioneta', color: '#596275', route: 0, offset: 0.62, speed: 5.8 },
    { type: 'policia', color: '#1e2c40', route: 1, offset: 0.14, speed: 7.0 },
    { type: 'autobus', color: '#3b6978', route: 1, offset: 0.48, speed: 4.5 },
    { type: 'automovil', color: '#7a4d4d', route: 1, offset: 0.8, speed: 6.0 },
    { type: 'motocicleta', color: '#8d3b3b', route: 2, offset: 0.18, speed: 7.8 },
    { type: 'camion_mercancias', color: '#7f8c8d', route: 2, offset: 0.56, speed: 4.3 },
    { type: 'automovil', color: '#536d5a', route: 2, offset: 0.84, speed: 5.9 },
    { type: 'ambulancia', color: '#eef2f6', route: 3, offset: 0.22, speed: 7.1 },
    { type: 'camioneta', color: '#3b4a5e', route: 3, offset: 0.54, speed: 5.5 },
    { type: 'policia', color: '#1e2c40', route: 3, offset: 0.78, speed: 6.9 },
    { type: 'automovil', color: '#6b7280', route: 0, offset: 0.88, speed: 5.6 },
    { type: 'motocicleta', color: '#374151', route: 1, offset: 0.32, speed: 7.4 },
  ];

  const vehicles: UrbanVehicleInstance[] = fleetSpec.map((spec, idx) => {
    const meta = URBAN_VEHICLES.find((v) => v.id === spec.type) ?? URBAN_VEHICLES[0];
    const vGroup = new THREE.Group();
    vGroup.name = `Vehicle_${spec.type}_${idx}`;

    const bodyMat = trackMat(
      new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.45, metalness: 0.2 })
    );
    const headlightMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffe8a3, emissiveIntensity: 1.1 })
    );
    const taillightMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0xdc2626, emissiveIntensity: 0.7 })
    );
    const blinkerMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.2 })
    );

    const w = meta.widthMeters;
    const h = meta.heightMeters;
    const l = meta.lengthMeters;

    const lowerH = spec.type === 'autobus' || spec.type === 'ambulancia' || spec.type === 'camion_mercancias' ? h * 0.72 : h * 0.46;
    const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, lowerH, l)), bodyMat);
    chassis.position.y = 0.32 + lowerH * 0.5;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    vGroup.add(chassis);

    if (spec.type !== 'motocicleta') {
      const cabinL = spec.type === 'autobus' ? l * 0.92 : spec.type === 'camion_mercancias' ? l * 0.34 : l * 0.54;
      const cabinH = h * 0.42;
      const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.9, cabinH, cabinL)), glassMat);
      cabin.position.set(0, 0.32 + lowerH + cabinH * 0.45, spec.type === 'camion_mercancias' ? l * 0.28 : -l * 0.04);
      vGroup.add(cabin);
    }

    // Articulated front door pivot
    let frontDoorPivot: THREE.Group | null = null;
    if (spec.type !== 'motocicleta') {
      frontDoorPivot = new THREE.Group();
      frontDoorPivot.position.set(w * 0.505, 0.32 + lowerH * 0.5, l * 0.14);
      const doorMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, lowerH * 0.85, l * 0.24)), bodyMat);
      doorMesh.position.z = -l * 0.12;
      frontDoorPivot.add(doorMesh);
      vGroup.add(frontDoorPivot);
    }

    // Headlights & taillights
    const lightGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.14, 0.06));
    const hlL = new THREE.Mesh(lightGeo, headlightMat);
    hlL.position.set(-w * 0.32, 0.56, l * 0.5 + 0.02);
    const hlR = hlL.clone();
    hlR.position.x = w * 0.32;
    const tlL = new THREE.Mesh(lightGeo, taillightMat);
    tlL.position.set(-w * 0.32, 0.56, -l * 0.5 - 0.02);
    const tlR = tlL.clone();
    tlR.position.x = w * 0.32;
    const bl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.1, 0.06)), blinkerMat);
    bl.position.set(w * 0.44, 0.56, l * 0.5 + 0.02);
    vGroup.add(hlL, hlR, tlL, tlR, bl);

    let sirenRedMat: THREE.MeshStandardMaterial | undefined;
    let sirenBlueMat: THREE.MeshStandardMaterial | undefined;
    if (meta.hasEmergencySiren) {
      sirenRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9 }));
      sirenBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.9 }));
      const barGeo = trackGeo(new THREE.BoxGeometry(w * 0.28, 0.12, 0.22));
      const sR = new THREE.Mesh(barGeo, sirenRedMat);
      sR.position.set(-w * 0.18, 0.36 + h, l * 0.15);
      const sB = new THREE.Mesh(barGeo, sirenBlueMat);
      sB.position.set(w * 0.18, 0.36 + h, l * 0.15);
      vGroup.add(sR, sB);

      if (spec.type === 'ambulancia') {
        const crossMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }));
        const c1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.48, 0.14)), crossMat);
        c1.position.set(w * 0.51, 1.35, -0.4);
        const c2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.14, 0.48)), crossMat);
        c2.position.set(w * 0.51, 1.35, -0.4);
        vGroup.add(c1, c2);
      }
    }

    const wheels: THREE.Mesh[] = [];
    const wx = spec.type === 'motocicleta' ? 0 : w * 0.48;
    const wzPositions = [l * 0.32, -l * 0.32];
    for (const wz of wzPositions) {
      if (spec.type === 'motocicleta') {
        const wh = new THREE.Mesh(wheelGeo, wheelMat);
        wh.position.set(0, 0.34, wz);
        vGroup.add(wh);
        wheels.push(wh);
      } else {
        const wL = new THREE.Mesh(wheelGeo, wheelMat);
        wL.position.set(-wx, 0.34, wz);
        const wR = new THREE.Mesh(wheelGeo, wheelMat);
        wR.position.set(wx, 0.34, wz);
        vGroup.add(wL, wR);
        wheels.push(wL, wR);
      }
    }

    group.add(vGroup);
    return {
      id: vGroup.name,
      type: spec.type,
      group: vGroup,
      wheels,
      frontDoorPivot,
      headlightMat,
      taillightMat,
      blinkerMat,
      sirenRedMat,
      sirenBlueMat,
      routeIndex: spec.route,
      routeOffset: spec.offset,
      baseSpeed: spec.speed,
      parked: false,
      abandoned: false,
    };
  });

  let activeState: TrafficStateId = 'normal';
  let activeDensity = 0.72;
  let activeAbandoned = 0;
  let activeEmergency = 0.35;
  let headlightsEnabled = true;
  let maxActive = 14;

  const applyVisibility = () => {
    const targetCount = Math.min(maxActive, Math.max(2, Math.round(vehicles.length * (0.25 + activeDensity * 0.75))));
    vehicles.forEach((v, idx) => {
      const isEmergency = v.type === 'ambulancia' || v.type === 'policia';
      const showEmergency = isEmergency ? activeEmergency > 0.12 : true;
      v.group.visible = idx < targetCount && showEmergency;
      v.abandoned = idx / vehicles.length < activeAbandoned;
      v.headlightMat.emissiveIntensity = headlightsEnabled && !v.abandoned ? 1.25 : 0.08;
      if (v.frontDoorPivot) {
        v.frontDoorPivot.rotation.y = v.abandoned && idx % 2 === 0 ? -0.68 : 0;
      }
    });
  };

  applyVisibility();

  return {
    group,
    vehicles,
    setTrafficConfig: (params) => {
      activeDensity = params.trafficDensity;
      activeState = params.trafficState;
      activeAbandoned = params.abandonedVehicles;
      activeEmergency = params.emergencyPresence;
      headlightsEnabled = params.headlightsOn;
      maxActive = params.maxActiveCount;
      applyVisibility();
    },
    setVehicleDoorOpen: (vehicleId, openRatio) => {
      const found = vehicles.find((v) => v.id === vehicleId);
      if (found?.frontDoorPivot) {
        found.frontDoorPivot.rotation.y = -Math.max(0, Math.min(1, openRatio)) * 1.05;
      }
    },
    update: (timeSec) => {
      const stateMeta = TRAFFIC_STATES.find((s) => s.id === activeState) ?? TRAFFIC_STATES[0];
      vehicles.forEach((v, idx) => {
        if (!v.group.visible) return;
        const [sx, sz, ex, ez] = ROUTES[v.routeIndex % ROUTES.length];
        const len = Math.hypot(ex - sx, ez - sz);
        const effSpeed = v.abandoned ? 0 : v.baseSpeed * stateMeta.speedMultiplier;
        const rawDist = (v.routeOffset * len + timeSec * effSpeed) % len;
        const frac = rawDist / len;
        const px = sx + (ex - sx) * frac;
        const pz = sz + (ez - sz) * frac;
        const lateralWobble = v.abandoned ? ((idx % 2 === 0 ? 1 : -1) * 0.85) : 0;
        const yaw = Math.atan2(ex - sx, ez - sz) + (v.abandoned ? (idx % 2 === 0 ? 0.24 : -0.18) : 0);
        v.group.position.set(px + (v.routeIndex >= 2 ? lateralWobble : 0), 0, pz + (v.routeIndex < 2 ? lateralWobble : 0));
        v.group.rotation.y = yaw;

        const wheelRot = effSpeed > 0.05 ? timeSec * effSpeed * 2.1 : 0;
        for (const wh of v.wheels) wh.rotation.x = wheelRot;

        // Hazard blinkers on abandoned/stopped vehicles (gentle slow 1 Hz pulse, never rapid strobe)
        const slowBlink = 0.5 + 0.5 * Math.sin(timeSec * 3.1 + idx);
        v.blinkerMat.emissiveIntensity = v.abandoned || activeState === 'detenido' ? slowBlink * 1.15 : 0.05;
        v.taillightMat.emissiveIntensity = v.abandoned ? 0.15 : stateMeta.stopGoFactor > 0.4 ? 1.25 : 0.55;

        if (v.sirenRedMat && v.sirenBlueMat) {
          const alt = 0.5 + 0.5 * Math.sin(timeSec * 2.6 + idx);
          v.sirenRedMat.emissiveIntensity = 0.25 + alt * 1.25;
          v.sirenBlueMat.emissiveIntensity = 0.25 + (1 - alt) * 1.25;
        }
      });
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      group.parent?.remove(group);
    },
  };
}
