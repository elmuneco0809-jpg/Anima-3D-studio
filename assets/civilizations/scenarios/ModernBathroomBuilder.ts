import * as THREE from 'three';
import { getCivilizationTextures } from '../civilizationTextures';
import type {
  BathroomCameraId,
  BathroomReflectionMode,
  BathroomSceneState,
} from '../civilizationTypes';

export const BATHROOM_CAMERAS: readonly {
  id: BathroomCameraId;
  label: string;
  shortLabel: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}[] = [
  { id: 'general', label: 'Vista general', shortLabel: 'General', position: [1.34, 1.54, 0.08], target: [-0.04, 1.22, 0.14], fov: 44 },
  { id: 'lavabo', label: 'Lavabo y jabón', shortLabel: 'Lavabo', position: [0.88, 1.32, 0.52], target: [0.02, 0.94, -0.22], fov: 38 },
  { id: 'espejo', label: 'Espejo frontal', shortLabel: 'Espejo', position: [0.56, 1.54, 1.08], target: [0, 1.38, -0.58], fov: 40 },
  { id: 'primer_plano', label: 'Primer plano rostro', shortLabel: 'Rostro', position: [0.64, 1.54, -0.14], target: [0, 1.46, 0.42], fov: 36 },
];

/** Exact safe standing spot so actor hands at z~0.16..0.28 reach over basin cleanly with ZERO clipping. */
export const BATHROOM_ACTOR_SPOT = {
  x: 0,
  y: 0,
  z: 0.46,
  yaw: Math.PI,
} as const;

export interface ModernBathroomHandle {
  group: THREE.Group;
  soapBarNode: THREE.Group;
  setReflectionMode: (mode: BathroomReflectionMode) => void;
  renderMirrorIfNeeded: (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    mainCamera: THREE.PerspectiveCamera
  ) => void;
  update: (timeSec: number, state: BathroomSceneState) => void;
  dispose: () => void;
}

/**
 * Cozy Modern Bathroom Scenario (Standalone ScenarioId 'bano_moderno'):
 * Ceramic-tiled walls, warm vanity cabinet, sculpted porcelain sink, chrome faucet & rotating taps,
 * glossy pink/ivory Soap Bar in dish, animated water stream, droplets, soap foam bubbles,
 * comic clean sparkle burst, and selectable 'optimizado' / 'tiempo_real' planar mirror reflection.
 */
export function createModernBathroomScene(castShadow = true): ModernBathroomHandle {
  const tex = getCivilizationTextures();
  const group = new THREE.Group();
  group.name = 'ModernBathroomStage';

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

  // Cozy residential bathroom palette
  const floorTileMat = tMat(new THREE.MeshStandardMaterial({ color: '#e5eef2', map: tex.bathroomTile, roughness: 0.42, metalness: 0.04 }));
  const wallLowerMat = tMat(new THREE.MeshStandardMaterial({ color: '#edf4f7', map: tex.bathroomTile, roughness: 0.36, metalness: 0.03 }));
  const wallUpperMat = tMat(new THREE.MeshStandardMaterial({ color: '#f7f3eb', roughness: 0.85, metalness: 0.02 }));
  const woodVanityMat = tMat(new THREE.MeshStandardMaterial({ color: '#9c714d', map: tex.woodPlank, roughness: 0.65, metalness: 0.04 }));
  const stoneTopMat = tMat(new THREE.MeshStandardMaterial({ color: '#f3f1ed', roughness: 0.28, metalness: 0.05 }));
  const porcelainMat = tMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.18, metalness: 0.05 }));
  const drainMat = tMat(new THREE.MeshStandardMaterial({ color: '#2b343b', roughness: 0.35, metalness: 0.72 }));
  const chromeMat = tMat(new THREE.MeshStandardMaterial({ color: '#dde5ea', roughness: 0.16, metalness: 0.9 }));
  const towelSageMat = tMat(new THREE.MeshStandardMaterial({ color: '#5f8f82', roughness: 0.88, metalness: 0.02 }));
  const towelCreamMat = tMat(new THREE.MeshStandardMaterial({ color: '#f4eee2', roughness: 0.88, metalness: 0.02 }));
  const soapBarMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#f5bdd3',
      map: tex.soapSheenMap,
      roughness: 0.24,
      metalness: 0.04,
    })
  );
  const waterStreamMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#bfefff',
      emissive: '#3887a8',
      emissiveIntensity: 0.25,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.78,
    })
  );
  const foamMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.22,
      metalness: 0.04,
      transparent: true,
      opacity: 0.88,
    })
  );
  const sparkleMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#fff4a8',
      emissive: '#ffd24d',
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );
  const sconceGlowMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#fff4dc',
      emissive: '#ffdf9e',
      emissiveIntensity: 1.25,
      roughness: 0.3,
    })
  );

  // ── 1. Room Envelope (Floor + Back/Side Tiled Walls) ───────────────────────
  const floor = new THREE.Mesh(tGeo(new THREE.BoxGeometry(3.8, 0.12, 3.6)), floorTileMat);
  floor.position.set(0, -0.06, 0.85);
  floor.receiveShadow = true;
  group.add(floor);

  const addBox = (
    parent: THREE.Object3D,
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
    parent.add(m);
    return m;
  };

  // Back wall (-Z = -0.68) + wainscot band + left & right walls
  addBox(group, 3.8, 1.3, 0.12, 0, 0.65, -0.68, wallLowerMat);
  addBox(group, 3.8, 1.35, 0.12, 0, 1.97, -0.68, wallUpperMat);
  addBox(group, 3.8, 0.06, 0.14, 0, 1.31, -0.67, stoneTopMat);

  addBox(group, 0.12, 2.65, 3.6, -1.88, 1.32, 0.85, wallLowerMat);
  addBox(group, 0.12, 2.65, 3.6, 1.88, 1.32, 0.85, wallLowerMat);

  // Warm overhead bathroom light & vanity sconce bar
  const vanityLight = new THREE.PointLight('#fff1d6', 1.45, 7, 1.5);
  vanityLight.position.set(0, 2.25, 0.1);
  group.add(vanityLight);
  addBox(group, 0.72, 0.08, 0.09, 0, 1.98, -0.58, sconceGlowMat);

  // ── 2. Vanity Cabinet + Porcelain Sink + Chrome Mixer Faucet ───────────────
  const vanity = new THREE.Group();
  vanity.position.set(0, 0, -0.31);
  group.add(vanity);

  addBox(vanity, 1.12, 0.78, 0.58, 0, 0.39, 0, woodVanityMat);
  // Two drawer panels with chrome pulls
  addBox(vanity, 0.5, 0.28, 0.03, -0.27, 0.58, 0.295, woodVanityMat);
  addBox(vanity, 0.5, 0.28, 0.03, 0.27, 0.58, 0.295, woodVanityMat);
  addBox(vanity, 0.14, 0.025, 0.03, -0.27, 0.61, 0.315, chromeMat);
  addBox(vanity, 0.14, 0.025, 0.03, 0.27, 0.61, 0.315, chromeMat);

  // Countertop framing recessed sink basin cleanly
  addBox(vanity, 1.18, 0.06, 0.62, 0, 0.81, 0, stoneTopMat);

  // Sculpted Porcelain Basin sitting cleanly on countertop (z_world ~ -0.28)
  const basinOuter = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.28, 0.22, 0.15, 20)), porcelainMat);
  basinOuter.position.set(0, 0.89, 0.04);
  basinOuter.scale.set(1.22, 1, 0.88);
  basinOuter.castShadow = castShadow;
  vanity.add(basinOuter);

  const drainHole = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12)), drainMat);
  drainHole.position.set(0, 0.96, 0.04);
  vanity.add(drainHole);

  const basinWaterDisk = new THREE.Mesh(tGeo(new THREE.CircleGeometry(0.23, 20)), waterStreamMat);
  basinWaterDisk.rotation.x = -Math.PI / 2;
  basinWaterDisk.scale.set(1.14, 0.82, 1);
  basinWaterDisk.position.set(0, 0.966, 0.04);
  vanity.add(basinWaterDisk);

  // Chrome Mixer Faucet
  const spoutBase = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.024, 0.03, 0.16, 12)), chromeMat);
  spoutBase.position.set(0, 0.92, -0.17);
  vanity.add(spoutBase);
  const spoutNeck = addBox(vanity, 0.036, 0.032, 0.15, 0, 1.0, -0.1, chromeMat, [-0.14, 0, 0]);
  void spoutNeck;
  const spoutNozzle = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.036, 10)), chromeMat);
  spoutNozzle.position.set(0, 0.985, -0.025);
  vanity.add(spoutNozzle);

  // Hot & Cold Handle Pivots
  const faucetHandleL = new THREE.Group();
  faucetHandleL.position.set(-0.085, 0.86, -0.17);
  vanity.add(faucetHandleL);
  addBox(faucetHandleL, 0.022, 0.05, 0.022, 0, 0.025, 0, chromeMat);
  addBox(faucetHandleL, 0.018, 0.016, 0.05, 0, 0.052, 0.02, chromeMat);

  const faucetHandleR = new THREE.Group();
  faucetHandleR.position.set(0.085, 0.86, -0.17);
  vanity.add(faucetHandleR);
  addBox(faucetHandleR, 0.022, 0.05, 0.022, 0, 0.025, 0, chromeMat);
  addBox(faucetHandleR, 0.018, 0.016, 0.05, 0, 0.052, 0.02, chromeMat);

  // ── 3. Hero Soap Dish & Glossy Soap Bar + Dispenser + Towels + Cozy Props ──
  addBox(vanity, 0.17, 0.02, 0.12, 0.37, 0.85, 0.1, porcelainMat);
  const soapBarNode = new THREE.Group();
  soapBarNode.name = 'SoapBarHeroProp';
  soapBarNode.position.set(0.37, 0.88, 0.1);
  vanity.add(soapBarNode);
  addBox(soapBarNode, 0.105, 0.04, 0.068, 0, 0, 0, soapBarMat, [0, 0.22, 0]);
  addBox(soapBarNode, 0.082, 0.01, 0.046, 0, 0.022, 0, soapBarMat, [0, 0.22, 0]);

  // Ceramic toothbrush cup + two colorful toothbrushes on back-right vanity corner
  const cupMat = tMat(new THREE.MeshStandardMaterial({ color: '#d7e6e3', roughness: 0.32, metalness: 0.06 }));
  const cup = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.036, 0.032, 0.095, 12)), cupMat);
  cup.position.set(0.46, 0.89, -0.14);
  cup.castShadow = castShadow;
  vanity.add(cup);
  addBox(vanity, 0.01, 0.13, 0.01, 0.45, 0.94, -0.14, tMat(new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.4 })), [0.08, 0, 0.16]);
  addBox(vanity, 0.01, 0.125, 0.01, 0.475, 0.935, -0.145, tMat(new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.4 })), [-0.06, 0, -0.14]);

  // Small potted bathroom eucalyptus plant on back-left vanity corner for natural organic foreground/midground color
  const potMat = tMat(new THREE.MeshStandardMaterial({ color: '#c4835b', roughness: 0.78, metalness: 0.03 }));
  const leafMat = tMat(new THREE.MeshStandardMaterial({ color: '#4c7e5a', roughness: 0.82, metalness: 0.02 }));
  const pot = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.055, 0.044, 0.095, 10)), potMat);
  pot.position.set(-0.46, 0.89, -0.19);
  pot.castShadow = castShadow;
  vanity.add(pot);
  for (const [lx, ly, lz, r] of [
    [-0.46, 0.99, -0.19, 0.058],
    [-0.42, 0.96, -0.17, 0.044],
    [-0.50, 0.97, -0.21, 0.046],
    [-0.46, 1.03, -0.20, 0.042],
  ]) {
    const foliage = new THREE.Mesh(tGeo(new THREE.DodecahedronGeometry(r, 0)), leafMat);
    foliage.position.set(lx, ly, lz);
    vanity.add(foliage);
  }

  // Liquid Soap Dispenser on left side of sink
  const dispenserBody = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.04, 0.044, 0.14, 12)), porcelainMat);
  dispenserBody.position.set(-0.37, 0.91, 0.06);
  vanity.add(dispenserBody);
  const dispenserPump = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.01, 0.012, 0.05, 8)), chromeMat);
  dispenserPump.position.set(-0.37, 1.0, 0.06);
  vanity.add(dispenserPump);

  // Hanging Towel Rack on Right + Floating Wooden Shelf & Folded Stack on Left
  addBox(group, 0.42, 0.022, 0.03, 0.94, 1.06, -0.6, chromeMat);
  addBox(group, 0.28, 0.56, 0.035, 0.94, 0.8, -0.58, towelSageMat);
  addBox(group, 0.64, 0.035, 0.18, -1.04, 1.54, -0.54, woodVanityMat);
  addBox(group, 0.22, 0.07, 0.14, -1.16, 1.59, -0.54, towelCreamMat);
  addBox(group, 0.2, 0.065, 0.14, -1.16, 1.655, -0.54, towelSageMat);
  const candleJar = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 10)), potMat);
  candleJar.position.set(-0.86, 1.6, -0.54);
  group.add(candleJar);

  addBox(vanity, 0.26, 0.05, 0.2, -0.42, 0.865, -0.08, towelCreamMat);
  addBox(vanity, 0.24, 0.045, 0.18, -0.42, 0.91, -0.08, towelSageMat);

  // Background bathroom fixture (porcelain toilet + frosted shower partition on sides for spatial depth)
  addBox(group, 0.44, 0.38, 0.52, -1.25, 0.19, -0.34, porcelainMat);
  addBox(group, 0.44, 0.44, 0.22, -1.25, 0.58, -0.49, porcelainMat);
  const glassMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#d4edf5',
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.36,
    })
  );
  addBox(group, 0.04, 2.1, 1.15, 1.12, 1.05, -0.1, glassMat);

  // ── 4. Wall Mirror (Dual Mode: 'optimizado' vs 'tiempo_real') ──────────────
  addBox(group, 0.94, 0.88, 0.04, 0, 1.48, -0.61, woodVanityMat);
  const optimizedMirrorMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#cbe2ec',
      roughness: 0.08,
      metalness: 0.88,
    })
  );
  const mirrorPlane: THREE.Mesh<THREE.PlaneGeometry, THREE.Material> = new THREE.Mesh(
    tGeo(new THREE.PlaneGeometry(0.84, 0.78)),
    optimizedMirrorMat
  );
  mirrorPlane.position.set(0, 1.48, -0.585);
  group.add(mirrorPlane);

  let reflectionMode: BathroomReflectionMode = 'optimizado';
  let mirrorRt: THREE.WebGLRenderTarget | null = null;
  let realtimeMirrorMat: THREE.MeshBasicMaterial | null = null;
  const mirrorCam = new THREE.PerspectiveCamera(42, 1, 0.1, 20);

  const ensureRealtimeTarget = () => {
    if (!mirrorRt) {
      mirrorRt = new THREE.WebGLRenderTarget(256, 256, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
      });
    }
    if (!realtimeMirrorMat) {
      realtimeMirrorMat = new THREE.MeshBasicMaterial({ map: mirrorRt.texture });
    }
  };

  const releaseRealtimeTarget = () => {
    if (realtimeMirrorMat) {
      realtimeMirrorMat.dispose();
      realtimeMirrorMat = null;
    }
    if (mirrorRt) {
      mirrorRt.dispose();
      mirrorRt = null;
    }
  };

  // ── 5. Animated Water Stream, Droplets, Soap Foam & Comic Sparkles ─────────
  const waterStream = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.011, 0.015, 0.24, 10)), waterStreamMat);
  waterStream.position.set(0, 0.88, -0.025);
  vanity.add(waterStream);

  const dropletNodes: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const drop = new THREE.Mesh(tGeo(new THREE.SphereGeometry(0.012, 6, 6)), waterStreamMat);
    vanity.add(drop);
    dropletNodes.push(drop);
  }

  const foamNodes: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const bubble = new THREE.Mesh(tGeo(new THREE.SphereGeometry(0.022 + (i % 3) * 0.008, 8, 8)), foamMat);
    vanity.add(bubble);
    foamNodes.push(bubble);
  }

  const sparkleNodes: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const star = new THREE.Mesh(tGeo(new THREE.OctahedronGeometry(0.028, 0)), sparkleMat);
    group.add(star);
    sparkleNodes.push(star);
  }

  return {
    group,
    soapBarNode,
    setReflectionMode: (mode) => {
      reflectionMode = mode;
      if (mode === 'tiempo_real') {
        ensureRealtimeTarget();
        mirrorPlane.material = realtimeMirrorMat!;
      } else {
        mirrorPlane.material = optimizedMirrorMat;
        releaseRealtimeTarget();
      }
    },
    renderMirrorIfNeeded: (renderer, scene, mainCamera) => {
      if (reflectionMode !== 'tiempo_real' || !mirrorRt || !realtimeMirrorMat) return;
      const prevTarget = renderer.getRenderTarget();
      const prevShadowAuto = renderer.shadowMap.autoUpdate;
      mirrorPlane.visible = false;
      renderer.shadowMap.autoUpdate = false;

      // Mirror camera placed just behind glass facing out toward Pedro/actor
      mirrorCam.fov = 44;
      mirrorCam.aspect = 1;
      mirrorCam.position.set(0, 1.46, -0.56);
      mirrorCam.lookAt(
        THREE.MathUtils.clamp(mainCamera.position.x * 0.12, -0.35, 0.35),
        1.42,
        0.52
      );
      mirrorCam.updateProjectionMatrix();

      renderer.setRenderTarget(mirrorRt);
      renderer.clear();
      renderer.render(scene, mirrorCam);

      renderer.setRenderTarget(prevTarget);
      renderer.shadowMap.autoUpdate = prevShadowAuto;
      mirrorPlane.visible = true;
    },
    update: (timeSec, state) => {
      const faucetFactor = state.faucetOpen ? 1 : 0;
      faucetHandleL.rotation.z = THREE.MathUtils.lerp(0, 0.52, faucetFactor);
      faucetHandleR.rotation.z = THREE.MathUtils.lerp(0, -0.52, faucetFactor);

      waterStream.visible = state.faucetOpen;
      if (state.faucetOpen) {
        const pulse = 0.92 + Math.sin(timeSec * 22) * 0.1;
        waterStream.scale.set(pulse, 1, pulse);
        basinWaterDisk.visible = true;
        basinWaterDisk.position.y = 0.966 + Math.sin(timeSec * 9) * 0.002;
      } else {
        basinWaterDisk.visible = state.waterSplashActive;
      }

      // Splash droplets around basin
      dropletNodes.forEach((drop, i) => {
        const active = state.faucetOpen || state.waterSplashActive;
        drop.visible = active;
        if (!active) return;
        const p = (timeSec * 2.2 + i * 0.13) % 1;
        const angle = (i / dropletNodes.length) * Math.PI * 2 + timeSec * 1.4;
        const r = 0.02 + p * 0.15;
        drop.position.set(Math.cos(angle) * r, 0.97 + Math.sin(p * Math.PI) * 0.11, 0.02 + Math.sin(angle) * r);
        const s = Math.sin(p * Math.PI);
        drop.scale.setScalar(Math.max(0.01, s));
      });

      // Rising soap foam bubbles around hands/sink
      foamNodes.forEach((b, i) => {
        const show = state.soapFoamLevel > 0.05;
        b.visible = show;
        if (!show) return;
        const p = (timeSec * 0.75 + i * 0.17) % 1;
        const side = i % 2 === 0 ? 1 : -1;
        b.position.set(
          side * (0.04 + ((i * 37) % 10) * 0.016),
          0.98 + p * 0.36 * state.soapFoamLevel,
          0.08 + Math.sin(timeSec * 2 + i) * 0.05
        );
        b.scale.setScalar(Math.max(0.01, Math.sin(p * Math.PI) * state.soapFoamLevel));
      });

      // Comic cleanliness sparkles around actor face / soap
      sparkleNodes.forEach((star, i) => {
        star.visible = state.comicSparkleEnabled;
        if (!state.comicSparkleEnabled) return;
        const angle = (i / sparkleNodes.length) * Math.PI * 2 + timeSec * 1.2;
        star.position.set(Math.cos(angle) * 0.28, 1.48 + Math.sin(timeSec * 3.1 + i) * 0.14, 0.42);
        const twinkle = 0.45 + 0.65 * Math.abs(Math.sin(timeSec * 4.5 + i * 1.1));
        star.scale.setScalar(twinkle);
        star.rotation.y = timeSec * 2.5 + i;
      });
    },
    dispose: () => {
      releaseRealtimeTarget();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      group.parent?.remove(group);
    },
  };
}
