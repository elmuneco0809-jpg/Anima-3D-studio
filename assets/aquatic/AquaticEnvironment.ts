import * as THREE from 'three';
import type { AquaticEnvironmentId, SwimmingSequenceConfig } from './AquaticConfig';
import { getWaterVolumeBounds, sampleSwimmingTrajectoryPoints } from './SwimmingEngine';

export interface AquaticEnvironmentLighting {
  backgroundHex: string;
  fogHex: string;
  fogDensity: number;
  ambientHex: string;
  ambientIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  keyHex: string;
  keyIntensity: number;
}

export const AQUATIC_ENVIRONMENT_LIGHTING: Record<
  AquaticEnvironmentId,
  AquaticEnvironmentLighting
> = {
  acuario: {
    backgroundHex: '#bce7f2',
    fogHex: '#9ad8e8',
    fogDensity: 0.042,
    ambientHex: '#d7f4fa',
    ambientIntensity: 0.95,
    hemiSkyHex: '#e6fbff',
    hemiGroundHex: '#6997a3',
    keyHex: '#fff9eb',
    keyIntensity: 1.45,
  },
  rio_dulce: {
    backgroundHex: '#8dbbb0',
    fogHex: '#73a69b',
    fogDensity: 0.056,
    ambientHex: '#c3e2d8',
    ambientIntensity: 0.85,
    hemiSkyHex: '#d2f0e4',
    hemiGroundHex: '#4b6355',
    keyHex: '#fff4d6',
    keyIntensity: 1.32,
  },
  arrecife_coral: {
    backgroundHex: '#59c3de',
    fogHex: '#43b2d1',
    fogDensity: 0.046,
    ambientHex: '#aeeeff',
    ambientIntensity: 0.92,
    hemiSkyHex: '#c9f8ff',
    hemiGroundHex: '#358199',
    keyHex: '#fff7de',
    keyIntensity: 1.52,
  },
  oceano_abierto: {
    backgroundHex: '#1f6494',
    fogHex: '#195682',
    fogDensity: 0.052,
    ambientHex: '#79b8e3',
    ambientIntensity: 0.82,
    hemiSkyHex: '#9ed8ff',
    hemiGroundHex: '#0f2d47',
    keyHex: '#e4f6ff',
    keyIntensity: 1.38,
  },
  fondo_marino: {
    backgroundHex: '#163b57',
    fogHex: '#12334c',
    fogDensity: 0.064,
    ambientHex: '#6899bd',
    ambientIntensity: 0.76,
    hemiSkyHex: '#7db7d9',
    hemiGroundHex: '#162733',
    keyHex: '#b8e3ff',
    keyIntensity: 1.24,
  },
};

export interface AquaticEnvironmentHandle {
  group: THREE.Group;
  environment: AquaticEnvironmentId;
  lighting: AquaticEnvironmentLighting;
  surfaceY: number;
  floorY: number;
  setCausticsEnabled: (enabled: boolean) => void;
  setTrajectoryVisible: (visible: boolean) => void;
  updateTrajectory: (sequence: SwimmingSequenceConfig) => void;
  updateAtTime: (timeSec: number) => void;
  dispose: () => void;
}

const causticsTextureCache = new Map<string, THREE.CanvasTexture>();

function getOrCreateCausticsTexture(tintHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = causticsTextureCache.get(tintHex);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, 256, 256);
  ctx.strokeStyle = tintHex;
  ctx.lineWidth = 3;
  // Stylized lightweight caustic web rings
  for (let i = 0; i < 18; i++) {
    const cx = ((i * 59 + 23) % 240) + 8;
    const cy = ((i * 83 + 17) % 240) + 8;
    const rx = 24 + (i % 4) * 14;
    const ry = 18 + ((i + 2) % 4) * 12;
    ctx.globalAlpha = 0.22 + (i % 3) * 0.09;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, (i * 0.45) % Math.PI, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  causticsTextureCache.set(tintHex, tex);
  return tex;
}

/**
 * Creates one of the 5 stylized lightweight aquatic environments with rocks, seabed,
 * corals/plants/kelp, rising bubbles, suspended particles, animated water surface,
 * optional caustics overlay, and optional 3D trajectory visualization.
 */
export function createAquaticEnvironment(
  environment: AquaticEnvironmentId,
  options?: { causticsEnabled?: boolean; showTrajectoryLine?: boolean }
): AquaticEnvironmentHandle {
  const bounds = getWaterVolumeBounds(environment);
  const lighting = AQUATIC_ENVIRONMENT_LIGHTING[environment];
  const group = new THREE.Group();
  group.name = `aquatic-environment-${environment}`;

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

  // 1. Seabed / Riverbed Floor
  const floorColor =
    environment === 'acuario'
      ? '#d8ccb2'
      : environment === 'rio_dulce'
        ? '#737963'
        : environment === 'arrecife_coral'
          ? '#e8d7ae'
          : environment === 'oceano_abierto'
            ? '#133d5c'
            : '#4c5f6b';

  const floorWidth = (bounds.maxX - bounds.minX) * 2.2;
  const floorDepth = (bounds.maxZ - bounds.minZ) * 2.2;
  const floorGeo = trackGeo(new THREE.CircleGeometry(Math.max(floorWidth, floorDepth) * 0.56, 28));
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: floorColor,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    })
  );
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = bounds.floorY;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // 2. Optional Stylized Procedural Caustics Overlay on Seabed
  const causticsTex = getOrCreateCausticsTexture(
    environment === 'fondo_marino' ? '#5bb6e8' : '#b5f6ff'
  );
  const causticsGeo = trackGeo(new THREE.CircleGeometry(Math.max(floorWidth, floorDepth) * 0.48, 24));
  causticsGeo.rotateX(-Math.PI / 2);
  const causticsMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      ...(causticsTex ? { map: causticsTex } : {}),
      transparent: true,
      opacity: environment === 'fondo_marino' ? 0.16 : 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const causticsMesh = new THREE.Mesh(causticsGeo, causticsMat);
  causticsMesh.position.y = bounds.floorY + 0.014;
  causticsMesh.visible = options?.causticsEnabled ?? true;
  group.add(causticsMesh);

  // 3. Water Surface Plane (clearly demarcates water volume from outside air!)
  const surfaceColor =
    environment === 'acuario'
      ? '#9cebf7'
      : environment === 'rio_dulce'
        ? '#7ec2b4'
        : environment === 'arrecife_coral'
          ? '#5de0f5'
          : '#3fa9db';
  const surfaceGeo = trackGeo(new THREE.PlaneGeometry(floorWidth * 0.92, floorDepth * 0.92, 14, 14));
  surfaceGeo.rotateX(-Math.PI / 2);
  const surfaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: surfaceColor,
      roughness: 0.16,
      metalness: 0.14,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const surfaceMesh = new THREE.Mesh(surfaceGeo, surfaceMat);
  surfaceMesh.position.y = bounds.surfaceY;
  group.add(surfaceMesh);

  // Subtle bright surface ring rim for crisp visual depth reference
  const rimGeo = trackGeo(new THREE.RingGeometry(2.8, 2.86, 36));
  rimGeo.rotateX(-Math.PI / 2);
  const rimMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xdcf8ff,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const surfaceRim = new THREE.Mesh(rimGeo, rimMat);
  surfaceRim.position.y = bounds.surfaceY + 0.005;
  group.add(surfaceRim);

  // 4. Environment-specific Rocks, Corals, Submerged Log, Plants & Swaying Kelp
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1, 0));
  const rockColor =
    environment === 'arrecife_coral'
      ? '#8e8475'
      : environment === 'rio_dulce'
        ? '#6c726c'
        : environment === 'fondo_marino'
          ? '#3b4852'
          : '#7d8a8e';
  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: rockColor,
      roughness: 0.88,
      flatShading: true,
    })
  );

  for (const obs of bounds.obstacles) {
    const rock = new THREE.Mesh(rockGeo, rockMat);
    rock.position.set(obs.x, obs.y * 0.65, obs.z);
    rock.scale.set(obs.radius * 1.15, obs.radius * 0.78, obs.radius * 0.98);
    rock.rotation.set(0.2, obs.x * 1.4, 0.12);
    rock.receiveShadow = true;
    group.add(rock);
  }

  // Swaying botanical blades (kelp, river reeds, aquarium plants)
  const swayingPlants: { mesh: THREE.Object3D; phase: number; swayAmp: number }[] = [];
  const bladeGeo = trackGeo(new THREE.ConeGeometry(0.06, 0.75, 5));
  bladeGeo.translate(0, 0.375, 0);

  if (environment === 'acuario') {
    // Subtle aquarium glass wall edge frame
    const frameW = bounds.maxX - bounds.minX;
    const frameD = bounds.maxZ - bounds.minZ;
    const frameH = bounds.surfaceY;
    const boxEdges = trackGeo(new THREE.EdgesGeometry(new THREE.BoxGeometry(frameW, frameH, frameD)));
    const frameMat = trackMat(
      new THREE.LineBasicMaterial({ color: 0xdff8ff, transparent: true, opacity: 0.42 })
    );
    const tankFrame = new THREE.LineSegments(boxEdges, frameMat);
    tankFrame.position.y = frameH * 0.5;
    group.add(tankFrame);

    const plantMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#39a365', roughness: 0.65, flatShading: true })
    );
    const spots = [
      [-1.55, -0.95],
      [-1.35, -0.82],
      [1.48, -0.88],
      [1.28, -0.96],
      [-0.25, -1.05],
    ];
    spots.forEach(([px, pz], idx) => {
      const m = new THREE.Mesh(bladeGeo, plantMat);
      m.position.set(px, bounds.floorY, pz);
      m.scale.set(0.9, 0.85 + (idx % 3) * 0.3, 0.45);
      group.add(m);
      swayingPlants.push({ mesh: m, phase: idx * 1.1, swayAmp: 0.14 });
    });
  } else if (environment === 'rio_dulce') {
    const reedMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#4c804e', roughness: 0.72, flatShading: true })
    );
    const logGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.21, 1.35, 7));
    const logMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#5c4632', roughness: 0.9, flatShading: true })
    );
    const log = new THREE.Mesh(logGeo, logMat);
    log.position.set(0.92, 0.16, -0.82);
    log.rotation.set(0.08, 0.4, Math.PI * 0.46);
    group.add(log);

    const spots = [
      [-1.65, -1.1],
      [-1.4, -1.25],
      [-0.65, -1.35],
      [1.55, -1.15],
      [1.82, -0.78],
      [-1.78, 0.65],
    ];
    spots.forEach(([px, pz], idx) => {
      const m = new THREE.Mesh(bladeGeo, reedMat);
      m.position.set(px, bounds.floorY, pz);
      m.scale.set(0.75, 0.9 + (idx % 3) * 0.38, 0.4);
      group.add(m);
      swayingPlants.push({ mesh: m, phase: idx * 0.9, swayAmp: 0.18 });
    });
  } else if (environment === 'arrecife_coral') {
    // Stylized branching corals + vibrant reef palette
    const coralColors = ['#ff6b6b', '#ff9f43', '#e056fd', '#f8c291', '#38ada9'];
    const branchGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.068, 0.42, 6));
    branchGeo.translate(0, 0.21, 0);

    const coralClusters: [number, number, number][] = [
      [-0.85, 0.12, -0.45],
      [0.95, 0.14, 0.35],
      [-0.1, 0.08, -1.05],
      [1.65, 0.08, -1.15],
      [-1.85, 0.08, 0.55],
    ];
    coralClusters.forEach(([cx, cy, cz], cIdx) => {
      const mat = trackMat(
        new THREE.MeshStandardMaterial({
          color: coralColors[cIdx % coralColors.length],
          roughness: 0.64,
          flatShading: true,
        })
      );
      const cluster = new THREE.Group();
      cluster.position.set(cx, cy, cz);
      for (let b = 0; b < 5; b++) {
        const ang = (b / 5) * Math.PI * 2;
        const br = new THREE.Mesh(branchGeo, mat);
        br.rotation.set(Math.sin(ang) * 0.36, ang, Math.cos(ang) * 0.36);
        br.scale.setScalar(0.82 + (b % 3) * 0.22);
        cluster.add(br);
      }
      group.add(cluster);
    });
  } else if (environment === 'fondo_marino') {
    const kelpMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#2e6f56', roughness: 0.7, flatShading: true })
    );
    const kelpSpots = [
      [-1.8, -1.2],
      [-1.55, -1.35],
      [1.6, -1.1],
      [1.92, -0.85],
      [-2.1, 0.7],
      [1.95, 0.85],
    ];
    kelpSpots.forEach(([kx, kz], idx) => {
      const m = new THREE.Mesh(bladeGeo, kelpMat);
      m.position.set(kx, bounds.floorY, kz);
      m.scale.set(1.1, 1.45 + (idx % 3) * 0.45, 0.42);
      group.add(m);
      swayingPlants.push({ mesh: m, phase: idx * 1.25, swayAmp: 0.16 });
    });
  }

  // 5. Lightweight Instanced Rising Bubbles (zero per-frame geometry allocation)
  const bubbleCount = environment === 'acuario' ? 28 : 20;
  const bubbleGeo = trackGeo(new THREE.IcosahedronGeometry(0.024, 0));
  const bubbleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6fbff,
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: 0.52,
    })
  );
  const bubbleInst = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
  bubbleInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const bubbleSeeds = Array.from({ length: bubbleCount }, (_, i) => ({
    x:
      environment === 'acuario'
        ? -1.45 + ((i % 5) - 2) * 0.11
        : ((i * 1.73) % (bounds.maxX - bounds.minX)) + bounds.minX,
    z:
      environment === 'acuario'
        ? -0.82 + ((i % 3) - 1) * 0.1
        : ((i * 2.11) % (bounds.maxZ - bounds.minZ)) + bounds.minZ,
    speed: 0.24 + (i % 5) * 0.06,
    phase: (i * 0.37) % 1,
    scale: 0.55 + (i % 4) * 0.28,
  }));
  group.add(bubbleInst);

  // 6. Lightweight Suspended Marine Snow / Plankton Particles
  const particleCount = 64;
  const pPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = (((i * 37) % 100) / 100 - 0.5) * (bounds.maxX - bounds.minX) * 1.4;
    pPos[i * 3 + 1] = bounds.floorY + 0.12 + (((i * 53) % 100) / 100) * (bounds.surfaceY - 0.2);
    pPos[i * 3 + 2] = (((i * 71) % 100) / 100 - 0.5) * (bounds.maxZ - bounds.minZ) * 1.4;
  }
  const pGeo = trackGeo(new THREE.BufferGeometry());
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = trackMat(
    new THREE.PointsMaterial({
      color: environment === 'fondo_marino' ? 0x9ce2ff : 0xe9fcff,
      size: 0.036,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    })
  );
  const particles = new THREE.Points(pGeo, pMat);
  group.add(particles);

  // 7. Optional 3D Trajectory Line + Waypoint Markers
  const trajectoryGroup = new THREE.Group();
  trajectoryGroup.visible = options?.showTrajectoryLine ?? false;
  const trajLineGeo = trackGeo(new THREE.BufferGeometry());
  const trajLineMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.9,
    })
  );
  const trajLine = new THREE.Line(trajLineGeo, trajLineMat);
  trajectoryGroup.add(trajLine);

  const wpGeo = trackGeo(new THREE.SphereGeometry(0.055, 10, 8));
  const wpMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff7b29,
    })
  );
  const wpMarkers: THREE.Mesh[] = [];
  group.add(trajectoryGroup);

  const dummy = new THREE.Object3D();

  const updateTrajectory = (sequence: SwimmingSequenceConfig) => {
    const pts = sampleSwimmingTrajectoryPoints(sequence, 48);
    trajLineGeo.setFromPoints(pts);

    for (const m of wpMarkers) {
      trajectoryGroup.remove(m);
    }
    wpMarkers.length = 0;

    for (const wp of sequence.waypoints) {
      const m = new THREE.Mesh(wpGeo, wpMat);
      m.position.set(
        Math.max(bounds.minX + 0.25, Math.min(bounds.maxX - 0.25, wp.x)),
        Math.max(bounds.floorY + 0.16, Math.min(bounds.surfaceY + 0.42, wp.y + sequence.depthOffset)),
        Math.max(bounds.minZ + 0.25, Math.min(bounds.maxZ - 0.25, wp.z))
      );
      trajectoryGroup.add(m);
      wpMarkers.push(m);
    }
  };

  const updateAtTime = (timeSec: number) => {
    // Gentle swaying kelp/plants
    for (const p of swayingPlants) {
      p.mesh.rotation.z = Math.sin(timeSec * 1.45 + p.phase) * p.swayAmp;
      p.mesh.rotation.x = Math.cos(timeSec * 1.1 + p.phase) * p.swayAmp * 0.5;
    }

    // Scroll lightweight procedural caustics texture
    if (causticsTex && causticsMesh.visible) {
      causticsTex.offset.x = (timeSec * 0.045) % 1;
      causticsTex.offset.y = (timeSec * 0.032) % 1;
    }

    // Gentle water surface shimmer bob
    surfaceMesh.position.y = bounds.surfaceY + Math.sin(timeSec * 1.6) * 0.012;

    // Update rising bubbles without allocations
    const spanY = Math.max(0.4, bounds.surfaceY - bounds.floorY - 0.08);
    for (let i = 0; i < bubbleCount; i++) {
      const b = bubbleSeeds[i];
      const u = (b.phase + timeSec * b.speed) % 1;
      const y = bounds.floorY + 0.06 + u * spanY;
      const wobbleX = Math.sin(timeSec * 2.6 + i * 1.3) * 0.045;
      const wobbleZ = Math.cos(timeSec * 2.1 + i * 1.7) * 0.045;
      dummy.position.set(b.x + wobbleX, y, b.z + wobbleZ);
      dummy.scale.setScalar(b.scale * (0.7 + 0.5 * u));
      dummy.updateMatrix();
      bubbleInst.setMatrixAt(i, dummy.matrix);
    }
    bubbleInst.instanceMatrix.needsUpdate = true;

    // Slow drift of suspended particles
    particles.rotation.y = timeSec * 0.025;
  };

  updateAtTime(0);

  return {
    group,
    environment,
    lighting,
    surfaceY: bounds.surfaceY,
    floorY: bounds.floorY,
    setCausticsEnabled(enabled: boolean) {
      causticsMesh.visible = enabled;
    },
    setTrajectoryVisible(visible: boolean) {
      trajectoryGroup.visible = visible;
    },
    updateTrajectory,
    updateAtTime,
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      group.clear();
    },
  };
}
