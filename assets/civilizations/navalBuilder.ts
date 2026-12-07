import * as THREE from 'three';
import { getCivilizationTextures } from './civilizationTextures';
import type { NavalSceneConfig } from './civilizationTypes';

export type NavalVesselKind = 'barco_mercante' | 'barca_remos' | 'barco_vela_comercial';

export interface NavalVesselHandle {
  kind: NavalVesselKind;
  group: THREE.Group;
  sails: THREE.Mesh[];
  oarsLeft: THREE.Object3D[];
  oarsRight: THREE.Object3D[];
  basePosition: THREE.Vector3;
  baseYaw: number;
  update: (timeSec: number, config: NavalSceneConfig) => void;
  dispose: () => void;
}

export interface HarborInfrastructureHandle {
  group: THREE.Group;
  craneArm: THREE.Object3D;
  hangingCargo: THREE.Object3D;
  vessels: NavalVesselHandle[];
  update: (timeSec: number, config: NavalSceneConfig) => void;
  dispose: () => void;
}

/**
 * Builds stylized Mediterranean Roman & Byzantine vessels (merchant ship, rowboat, lateen-sail commercial ship)
 * with articulated sails, oars, anchors, ropes, and cargo stacks.
 */
export function createNavalVessel(
  kind: NavalVesselKind,
  options?: { castShadow?: boolean }
): NavalVesselHandle {
  const castShadow = options?.castShadow ?? true;
  const tex = getCivilizationTextures();
  const group = new THREE.Group();
  group.name = `NavalVessel_${kind}`;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const hullMat = tMat(
    new THREE.MeshStandardMaterial({
      color: kind === 'barco_vela_comercial' ? '#7a5233' : '#6b462a',
      map: tex.woodPlank,
      roughness: 0.72,
      metalness: 0.05,
    })
  );
  const trimMat = tMat(
    new THREE.MeshStandardMaterial({
      color: kind === 'barco_vela_comercial' ? '#c9983c' : '#9c2d27',
      roughness: 0.56,
      metalness: 0.16,
    })
  );
  const sailMat = tMat(
    new THREE.MeshStandardMaterial({
      color: kind === 'barco_vela_comercial' ? '#f5ebd6' : '#eee0c4',
      roughness: 0.85,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  const sailStripeMat = tMat(
    new THREE.MeshStandardMaterial({
      color: kind === 'barco_vela_comercial' ? '#1d5668' : '#a42323',
      roughness: 0.82,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const ironMat = tMat(new THREE.MeshStandardMaterial({ color: '#454c54', roughness: 0.4, metalness: 0.78 }));
  const cargoMat = tMat(new THREE.MeshStandardMaterial({ color: '#c48653', roughness: 0.75, metalness: 0.04 }));

  const sails: THREE.Mesh[] = [];
  const oarsLeft: THREE.Object3D[] = [];
  const oarsRight: THREE.Object3D[] = [];

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rot?: [number, number, number]
  ) => {
    const m = new THREE.Mesh(tGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  if (kind === 'barca_remos') {
    // Nimble harbor rowboat
    addBox(1.15, 0.42, 2.75, 0, 0.2, 0, hullMat);
    addBox(0.9, 0.34, 0.65, 0, 0.25, 1.45, hullMat, [0.18, 0, 0]);
    addBox(0.9, 0.34, 0.55, 0, 0.25, -1.42, hullMat, [-0.15, 0, 0]);
    addBox(1.22, 0.08, 2.8, 0, 0.42, 0, trimMat);
    for (const z of [-0.65, 0, 0.65]) {
      addBox(1.06, 0.06, 0.22, 0, 0.32, z, trimMat);
    }
    addBox(0.45, 0.28, 0.42, 0, 0.44, -0.45, cargoMat);

    for (const z of [-0.4, 0.45]) {
      for (const side of [-1, 1]) {
        const oarPivot = new THREE.Group();
        oarPivot.position.set(side * 0.58, 0.42, z);
        const shaft = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.025, 0.022, 1.55, 8)), hullMat);
        shaft.position.set(side * 0.65, -0.18, 0);
        shaft.rotation.z = side * 1.24;
        oarPivot.add(shaft);
        group.add(oarPivot);
        if (side < 0) oarsLeft.push(oarPivot);
        else oarsRight.push(oarPivot);
      }
    }
  } else {
    const isByzantine = kind === 'barco_vela_comercial';
    const len = isByzantine ? 6.8 : 7.8;
    const beam = isByzantine ? 2.25 : 2.55;

    // Hull + raised forecastle/sterncastle + bow stempost
    addBox(beam, 0.92, len, 0, 0.36, 0, hullMat);
    addBox(beam * 0.72, 0.74, 1.35, 0, 0.52, len * 0.5 + 0.45, hullMat, [0.24, 0, 0]);
    addBox(beam * 0.88, 1.15, 1.45, 0, 0.76, -len * 0.44, hullMat);
    addBox(beam * 1.06, 0.14, len * 1.02, 0, 0.86, 0, trimMat);
    // Anchor at bow
    addBox(0.28, 0.42, 0.08, beam * 0.48, 0.48, len * 0.46, ironMat);

    // Deck cargo (crates, barrels, amphorae)
    addBox(0.75, 0.52, 0.75, -0.42, 1.08, -0.8, cargoMat);
    addBox(0.68, 0.48, 0.68, 0.46, 1.06, -0.55, cargoMat);
    const barrel = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.64, 12)), hullMat);
    barrel.position.set(0.32, 1.14, 0.85);
    barrel.castShadow = castShadow;
    group.add(barrel);

    // Main mast & yard
    const mastH = isByzantine ? 4.8 : 5.2;
    const mast = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.11, 0.14, mastH, 10)), hullMat);
    mast.position.set(0, 0.82 + mastH * 0.5, 0.25);
    mast.castShadow = castShadow;
    group.add(mast);

    const yard = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.06, 0.06, isByzantine ? 4.4 : 3.8, 8)), hullMat);
    yard.position.set(0, isByzantine ? 3.8 : 4.65, 0.38);
    yard.rotation.z = isByzantine ? 0.34 : Math.PI / 2;
    yard.rotation.x = isByzantine ? Math.PI / 2 : 0;
    group.add(yard);

    // Main billowed sail + cross/emblem stripe
    const sailMesh = new THREE.Mesh(
      tGeo(new THREE.PlaneGeometry(isByzantine ? 3.6 : 3.2, isByzantine ? 2.5 : 2.8, 6, 4)),
      sailMat
    );
    sailMesh.position.set(0, 3.15, 0.56);
    sailMesh.castShadow = castShadow;
    group.add(sailMesh);
    sails.push(sailMesh);

    const stripe = new THREE.Mesh(
      tGeo(new THREE.PlaneGeometry(isByzantine ? 3.2 : 0.75, isByzantine ? 0.45 : 2.4)),
      sailStripeMat
    );
    stripe.position.set(0, 3.15, 0.58);
    group.add(stripe);
    sails.push(stripe);

    // Rowing oars on merchant galleys
    for (let i = 0; i < 4; i++) {
      const z = -1.3 + i * 0.9;
      for (const side of [-1, 1]) {
        const oarPivot = new THREE.Group();
        oarPivot.position.set(side * beam * 0.52, 0.62, z);
        const shaft = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.032, 0.028, 2.2, 8)), hullMat);
        shaft.position.set(side * 0.92, -0.28, 0);
        shaft.rotation.z = side * 1.2;
        oarPivot.add(shaft);
        group.add(oarPivot);
        if (side < 0) oarsLeft.push(oarPivot);
        else oarsRight.push(oarPivot);
      }
    }
  }

  const basePosition = new THREE.Vector3();

  return {
    kind,
    group,
    sails,
    oarsLeft,
    oarsRight,
    basePosition,
    baseYaw: 0,
    update: (timeSec, cfg) => {
      const waveAmp = cfg.waveIntensity * (kind === 'barca_remos' ? 0.14 : 0.09);
      const t = cfg.playing ? timeSec : 0;
      const phase = t * 1.65 + basePosition.x * 0.35 + basePosition.z * 0.25;
      group.position.y = basePosition.y + Math.sin(phase) * waveAmp;
      group.rotation.z = Math.sin(phase * 0.9) * waveAmp * 0.48;
      group.rotation.x = Math.cos(phase * 0.8) * waveAmp * 0.32;
      group.rotation.y = basePosition.z ? group.rotation.y : group.rotation.y;

      // Wind sail puff
      const windBulge = 1 + cfg.windStrength * (0.14 + 0.06 * Math.sin(t * 2.4));
      for (const sail of sails) {
        sail.scale.z = windBulge;
        sail.rotation.x = -cfg.windStrength * 0.11;
      }
      // Oar cycle
      const oarSwing = Math.sin(t * (1.8 + cfg.rowSpeed * 1.8));
      const oarDip = Math.cos(t * (1.8 + cfg.rowSpeed * 1.8));
      for (const oar of oarsLeft) {
        oar.rotation.y = oarSwing * 0.28;
        oar.rotation.z = Math.max(-0.18, oarDip * 0.16);
      }
      for (const oar of oarsRight) {
        oar.rotation.y = -oarSwing * 0.28;
        oar.rotation.z = -Math.max(-0.18, oarDip * 0.16);
      }
    },
    dispose: () => {
      group.parent?.remove(group);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

/**
 * Builds the Commercial Harbor infrastructure (stone quay, timber piers, ropes, bollards, crane,
 * cargo stacks, and animated Roman/Byzantine fleet).
 */
export function createHarborInfrastructure(options?: { castShadow?: boolean }): HarborInfrastructureHandle {
  const castShadow = options?.castShadow ?? true;
  const tex = getCivilizationTextures();
  const group = new THREE.Group();
  group.name = 'Constantinople_Harbor_Complex';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const quayMat = tMat(new THREE.MeshStandardMaterial({ color: '#d8ceb8', map: tex.cobblestone, roughness: 0.84, metalness: 0.04 }));
  const woodMat = tMat(new THREE.MeshStandardMaterial({ color: '#8f633d', map: tex.woodPlank, roughness: 0.76, metalness: 0.05 }));
  const stoneMat = tMat(new THREE.MeshStandardMaterial({ color: '#c4b8a2', map: tex.travertineMarble, roughness: 0.8, metalness: 0.04 }));
  const ropeMat = tMat(new THREE.MeshStandardMaterial({ color: '#bfa67a', roughness: 0.9, metalness: 0.02 }));
  const crateMat = tMat(new THREE.MeshStandardMaterial({ color: '#ad7d4c', map: tex.woodPlank, roughness: 0.75, metalness: 0.05 }));

  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(tGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // Stone sea quay along Z = 5..9
  addBox(30, 1.35, 5.2, 0, 0.55, 6.4, quayMat);
  // Two projecting timber piers over water (+Z)
  for (const px of [-7.5, 6.2]) {
    addBox(3.4, 0.24, 9.6, px, 0.86, 13.4, woodMat);
    for (let pz = 9.5; pz <= 17.5; pz += 2.6) {
      for (const side of [-1.45, 1.45]) {
        const pile = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 8)), woodMat);
        pile.position.set(px + side, 0.1, pz);
        pile.castShadow = castShadow;
        group.add(pile);
      }
      // Bollard + coiled rope
      const bollard = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.45, 8)), stoneMat);
      bollard.position.set(px + 1.32, 1.15, pz);
      group.add(bollard);
    }
  }

  // Harbor cargo stacks (crates, sacks, amphorae)
  for (const [cx, cz] of [
    [-7.6, 11.2],
    [-6.9, 13.5],
    [5.8, 10.6],
    [6.6, 12.9],
    [-1.5, 6.2],
    [2.4, 6.4],
  ]) {
    addBox(0.76, 0.58, 0.64, cx, 1.25, cz, crateMat);
    addBox(0.54, 0.44, 0.52, cx + 0.12, 1.76, cz - 0.06, crateMat);
  }

  // Harbor loading crane on right pier
  const cranePivot = new THREE.Group();
  cranePivot.position.set(6.2, 0.98, 15.2);
  const mast = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.12, 0.15, 3.6, 8)), woodMat);
  mast.position.set(0, 1.8, 0);
  mast.castShadow = castShadow;
  cranePivot.add(mast);

  const craneArm = new THREE.Group();
  craneArm.position.set(0, 3.25, 0);
  const boom = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.16, 0.16, 3.4)), woodMat);
  boom.position.set(0, 0.35, 1.15);
  boom.rotation.x = -0.22;
  craneArm.add(boom);

  const hangingCargo = new THREE.Group();
  hangingCargo.position.set(0, 0.72, 2.55);
  const rope = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6)), ropeMat);
  rope.position.set(0, -0.75, 0);
  hangingCargo.add(rope);
  const suspendedCrate = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.65, 0.52, 0.65)), crateMat);
  suspendedCrate.position.set(0, -1.65, 0);
  suspendedCrate.castShadow = castShadow;
  hangingCargo.add(suspendedCrate);
  craneArm.add(hangingCargo);

  cranePivot.add(craneArm);
  group.add(cranePivot);

  // Fleet of 3 animated vessels
  const merchantShip = createNavalVessel('barco_mercante', { castShadow });
  merchantShip.basePosition.set(-11.2, 0.0, 15.8);
  merchantShip.group.position.copy(merchantShip.basePosition);
  merchantShip.group.rotation.y = Math.PI * 0.12;
  group.add(merchantShip.group);

  const lateenShip = createNavalVessel('barco_vela_comercial', { castShadow });
  lateenShip.basePosition.set(10.8, 0.0, 18.2);
  lateenShip.group.position.copy(lateenShip.basePosition);
  lateenShip.group.rotation.y = -Math.PI * 0.32;
  group.add(lateenShip.group);

  const rowBoat = createNavalVessel('barca_remos', { castShadow });
  rowBoat.basePosition.set(-1.4, 0.0, 13.6);
  rowBoat.group.position.copy(rowBoat.basePosition);
  rowBoat.group.rotation.y = Math.PI * 0.45;
  group.add(rowBoat.group);

  const vessels = [merchantShip, lateenShip, rowBoat];

  return {
    group,
    craneArm,
    hangingCargo,
    vessels,
    update: (timeSec, cfg) => {
      const t = cfg.playing ? timeSec : 0;
      for (const v of vessels) {
        v.update(t, cfg);
      }
      // Point-to-point gentle sea transit along Constantinople harbor for the commercial ship
      const sailCycle = ((t * 0.045 + cfg.shipProgress) % 1 + 1) % 1;
      const arcX = THREE.MathUtils.lerp(13.5, -1.2, Math.sin(sailCycle * Math.PI));
      const arcZ = 18.8 + Math.cos(sailCycle * Math.PI * 2) * 2.4;
      lateenShip.basePosition.set(arcX, 0, arcZ);
      lateenShip.group.position.x = arcX;
      lateenShip.group.position.z = arcZ;
      lateenShip.group.rotation.y = sailCycle < 0.5 ? -Math.PI * 0.45 : Math.PI * 0.45;

      // Harbor crane loading cycle
      if (cfg.cargoTransferActive) {
        craneArm.rotation.y = Math.sin(t * 0.85) * 0.55 - 0.45;
        hangingCargo.position.y = 0.68 + Math.sin(t * 1.7) * 0.35;
      }
    },
    dispose: () => {
      vessels.forEach((v) => v.dispose());
      group.parent?.remove(group);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
