import * as THREE from 'three';
import type { CreatureStageId } from './CreatureConfig';

export interface CreatureStageLighting {
  backgroundHex: string;
  fogHex: string;
  fogNear: number;
  fogFar: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  keyHex: string;
  keyIntensity: number;
  rimHex: string;
  rimIntensity: number;
}

export const CREATURE_STAGE_LIGHTING: Record<CreatureStageId, CreatureStageLighting> = {
  estudio: {
    backgroundHex: '#efe9df',
    fogHex: '#efe9df',
    fogNear: 14,
    fogFar: 32,
    hemiSkyHex: '#ffffff',
    hemiGroundHex: '#d6cdc0',
    hemiIntensity: 1.05,
    keyHex: '#fff5e6',
    keyIntensity: 1.15,
    rimHex: '#c7ddf5',
    rimIntensity: 0.55,
  },
  bosque_nocturno: {
    backgroundHex: '#0d1522',
    fogHex: '#0d1522',
    fogNear: 6.5,
    fogFar: 22,
    hemiSkyHex: '#6384b5',
    hemiGroundHex: '#1b2b24',
    hemiIntensity: 0.92,
    keyHex: '#bad6f7',
    keyIntensity: 1.4,
    rimHex: '#38bdf8',
    rimIntensity: 0.9,
  },
  habitacion_abandonada: {
    backgroundHex: '#171514',
    fogHex: '#171514',
    fogNear: 6.8,
    fogFar: 21,
    hemiSkyHex: '#847e77',
    hemiGroundHex: '#2b241f',
    hemiIntensity: 0.9,
    keyHex: '#e8d7b8',
    keyIntensity: 1.4,
    rimHex: '#8fb4d9',
    rimIntensity: 0.85,
  },
  pasillo_laboratorio: {
    backgroundHex: '#121a21',
    fogHex: '#121a21',
    fogNear: 7.0,
    fogFar: 22,
    hemiSkyHex: '#7fa1b8',
    hemiGroundHex: '#24313a',
    hemiIntensity: 0.96,
    keyHex: '#dff6fb',
    keyIntensity: 1.42,
    rimHex: '#22d3ee',
    rimIntensity: 0.88,
  },
};

export interface CreatureEnvironmentStageHandle {
  group: THREE.Group;
  setStage: (stage: CreatureStageId) => void;
  update: (timeSec: number) => void;
  dispose: () => void;
}

/**
 * Builds the 3 lightweight horror/mystery demonstration stages (Bosque nocturno,
 * Habitación abandonada, Pasillo de laboratorio) plus the clean Studio floor,
 * reusing shared low-poly geometries and InstancedMesh for Safari iPhone 11 speed.
 */
export function createCreatureEnvironmentStage(): CreatureEnvironmentStageHandle {
  const group = new THREE.Group();
  group.name = 'CreatureEnvironmentStages';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // ── 0. STUDIO FLOOR ────────────────────────────────────────────────────────
  const studioGroup = new THREE.Group();
  const studioDisk = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(6.5, 6.5, 0.04, 32)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#e5ddd0', roughness: 0.92, metalness: 0.02 }))
  );
  studioDisk.position.y = -0.02;
  studioDisk.receiveShadow = true;
  studioGroup.add(studioDisk);
  group.add(studioGroup);

  // ── 1. BOSQUE NOCTURNO (Natural tree grove perimeter + mossy ground + fog) ─
  const forestGroup = new THREE.Group();
  const forestGround = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(18, 28)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#1b2620', roughness: 0.96, metalness: 0.02 }))
  );
  forestGround.rotation.x = -Math.PI / 2;
  forestGround.position.y = -0.005;
  forestGround.receiveShadow = true;
  forestGroup.add(forestGround);

  // Natural clearing path
  const trail = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.4, 14)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#272924', roughness: 0.98, polygonOffset: true, polygonOffsetFactor: -1 }))
  );
  trail.rotation.x = -Math.PI / 2;
  trail.position.y = 0.006;
  forestGroup.add(trail);

  // Instanced pine/dead trees surrounding the clearing (natural outdoor perimeter!)
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2c241f', roughness: 0.94, flatShading: true }));
  const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: '#192b24', roughness: 0.92, flatShading: true }));
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.19, 3.6, 6));
  const foliageGeo = trackGeo(new THREE.ConeGeometry(0.95, 2.5, 6));
  const treeCount = 24;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const foliageInst = new THREE.InstancedMesh(foliageGeo, pineMat, treeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i++) {
    const ring = i < 12 ? 3.2 + (i % 3) * 0.75 : 5.8 + (i % 4) * 0.9;
    const angle = (i / (i < 12 ? 12 : 12)) * Math.PI * 2 + (i < 12 ? 0.22 : 0.6);
    // Keep front camera sightline clear
    const x = Math.cos(angle) * ring;
    const z = Math.sin(angle) * ring;
    if (z > 2.2 && Math.abs(x) < 1.9) {
      dummy.position.set(x + (x >= 0 ? 2.4 : -2.4), 1.8, z);
    } else {
      dummy.position.set(x, 1.8, z);
    }
    const sc = 0.85 + (i % 4) * 0.16;
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.set(0, i * 1.1, (i % 2 === 0 ? 1 : -1) * 0.03);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.y = 3.2 * sc;
    dummy.updateMatrix();
    foliageInst.setMatrixAt(i, dummy.matrix);
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  foliageInst.instanceMatrix.needsUpdate = true;
  forestGroup.add(trunkInst, foliageInst);

  // Low ground mist ring
  const forestMistMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#5b7c99',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const forestMist = new THREE.Mesh(trackGeo(new THREE.RingGeometry(1.1, 6.2, 24)), forestMistMat);
  forestMist.rotation.x = -Math.PI / 2;
  forestMist.position.y = 0.08;
  forestGroup.add(forestMist);
  group.add(forestGroup);

  // ── 2. HABITACIÓN ABANDONADA ───────────────────────────────────────────────
  const roomGroup = new THREE.Group();
  const woodFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.2, 0.08, 6.4)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#382f28', roughness: 0.94, flatShading: true }))
  );
  woodFloor.position.set(0, -0.04, -0.4);
  woodFloor.receiveShadow = true;
  const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: '#47433c', roughness: 0.92, flatShading: true }));
  const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 3.6, 0.18)), wallMat);
  backWall.position.set(0, 1.8, -3.5);
  const leftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 3.6, 6.4)), wallMat);
  leftWall.position.set(-3.5, 1.8, -0.4);
  const rightWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 3.6, 6.4)), wallMat);
  rightWall.position.set(3.5, 1.8, -0.4);

  // Boarded window frame with faint moonlight glow
  const moonPane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.4, 1.5)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#6b8cad', transparent: true, opacity: 0.42 }))
  );
  moonPane.position.set(-1.35, 2.05, -3.39);
  const plankMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4b3b2c', roughness: 0.94 }));
  for (let i = 0; i < 3; i++) {
    const plank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.65, 0.14, 0.06)), plankMat);
    plank.position.set(-1.35, 1.65 + i * 0.4, -3.35);
    plank.rotation.z = (i - 1) * 0.08;
    roomGroup.add(plank);
  }
  // Overturned crate in corner
  const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.65, 0.75)), plankMat);
  crate.position.set(2.35, 0.32, -2.45);
  crate.rotation.set(0.05, 0.4, 0.12);
  roomGroup.add(woodFloor, backWall, leftWall, rightWall, moonPane, crate);
  group.add(roomGroup);

  // ── 3. PASILLO DE LABORATORIO ──────────────────────────────────────────────
  const labGroup = new THREE.Group();
  const labFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.8, 0.08, 12.6)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#2b353e', roughness: 0.56, metalness: 0.14 }))
  );
  labFloor.position.set(0, -0.04, -1.2);
  labFloor.receiveShadow = true;

  const stripe = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.28, 12.0)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.72, polygonOffset: true, polygonOffsetFactor: -1 }))
  );
  stripe.rotation.x = -Math.PI / 2;
  stripe.position.set(0, 0.008, -1.2);

  const labWallMat = trackMat(new THREE.MeshStandardMaterial({ color: '#3b4a56', roughness: 0.68, metalness: 0.18 }));
  const labPillarMat = trackMat(new THREE.MeshStandardMaterial({ color: '#242f38', roughness: 0.48, metalness: 0.35 }));
  const leftLabWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 3.8, 12.6)), labWallMat);
  leftLabWall.position.set(-3.4, 1.9, -1.2);
  const rightLabWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 3.8, 12.6)), labWallMat);
  rightLabWall.position.set(3.4, 1.9, -1.2);
  const backDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 3.8, 0.2)), labPillarMat);
  backDoor.position.set(0, 1.9, -7.4);

  const lightBarMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#bae6fd' })
  );
  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.26, 3.8, 0.28));
  const barGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.08, 0.18));
  for (let i = 0; i < 4; i++) {
    const z = -5.6 + i * 2.7;
    const pL = new THREE.Mesh(pillarGeo, labPillarMat);
    pL.position.set(-3.2, 1.9, z);
    const pR = new THREE.Mesh(pillarGeo, labPillarMat);
    pR.position.set(3.2, 1.9, z);
    const bar = new THREE.Mesh(barGeo, lightBarMat);
    bar.position.set(0, 3.65, z);
    labGroup.add(pL, pR, bar);
  }
  labGroup.add(labFloor, stripe, leftLabWall, rightLabWall, backDoor);
  group.add(labGroup);

  let activeStage: CreatureStageId = 'estudio';

  const setStage = (stage: CreatureStageId) => {
    activeStage = stage;
    studioGroup.visible = stage === 'estudio';
    forestGroup.visible = stage === 'bosque_nocturno';
    roomGroup.visible = stage === 'habitacion_abandonada';
    labGroup.visible = stage === 'pasillo_laboratorio';
  };

  setStage('estudio');

  const update = (timeSec: number) => {
    if (activeStage === 'bosque_nocturno') {
      forestMist.rotation.z = timeSec * 0.08;
      forestMistMat.opacity = 0.12 + Math.sin(timeSec * 0.7) * 0.035;
    } else if (activeStage === 'pasillo_laboratorio') {
      // Subtle eerie fluorescent flicker
      const flicker = Math.sin(timeSec * 19) * Math.sin(timeSec * 7.3) > 0.88 ? 0.45 : 1.0;
      lightBarMat.color.setRGB(0.73 * flicker, 0.9 * flicker, 0.99 * flicker);
    }
  };

  const dispose = () => {
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  };

  return { group, setStage, update, dispose };
}
