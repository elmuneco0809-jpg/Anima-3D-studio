import * as THREE from 'three';
import {
  MICRO_PERFORMANCE_PROFILES,
  type AnthillConfig,
  type GardenProceduralConfig,
  type MicroPerformanceProfileId,
  type MicroScenarioId,
} from './microAnimationsAndDemos';

// ============================================================================
// §6–§8 & §15. MACRO ENVIRONMENTS + CONTINUOUS TERRAIN NAVIGATION HEIGHTFIELD
// ============================================================================

export interface MicroEnvironmentHandle {
  scenarioId: MicroScenarioId;
  group: THREE.Group;
  /** Exact surface height Y in canonical render units at world (x, z) — guarantees zero floating/clipping */
  getTerrainHeight: (x: number, z: number) => number;
  /** Unit surface normal at (x, z) for slope adaptation */
  getSurfaceNormal: (x: number, z: number) => THREE.Vector3;
  /** Suggested anchor for hero water droplet in this scenario */
  waterAnchor: THREE.Vector3;
  /** Suggested anchor for silk cobweb in this scenario */
  webAnchor: THREE.Vector3;
  /** Suggested Daniel start & target points */
  waypoints: readonly THREE.Vector3[];
  update: (timeSec: number, windIntensity: number) => void;
  dispose: () => void;
}

// Deterministic pseudo-random helper so procedural layouts are 100% reproducible
function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ============================================================================
// PROCEDURAL CANVAS TEXTURES (Zero external URLs, 0 404s, Node-test safe)
// ============================================================================

interface ProceduralTexturePair {
  map: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
}

function createProceduralTexturePair(
  kind: 'fabric' | 'wood' | 'soil' | 'tile' | 'counter' | 'carpet',
  repeatX = 6,
  repeatY = 6
): ProceduralTexturePair {
  if (typeof document === 'undefined') {
    return { map: null, bumpMap: null };
  }

  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  if (!cCtx || !bCtx) return { map: null, bumpMap: null };

  const rand = seededRand(kind.length * 9187 + 1337);

  if (kind === 'fabric') {
    cCtx.fillStyle = '#ddd6cc';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#707070';
    bCtx.fillRect(0, 0, size, size);
    const step = 16;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const warp = ((x / step) + (y / step)) % 2 === 0;
        cCtx.fillStyle = warp ? '#eae4dc' : '#cfc6b8';
        cCtx.fillRect(x + 1, y + 1, step - 2, step - 2);
        bCtx.fillStyle = warp ? '#d8d8d8' : '#4a4a4a';
        bCtx.fillRect(x + 2, y + 2, step - 4, step - 4);
      }
    }
  } else if (kind === 'wood') {
    cCtx.fillStyle = '#7f5433';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 64; i++) {
      const y = (i / 64) * size;
      const shade = Math.floor(105 + Math.sin(i * 0.45) * 18 + rand() * 14);
      cCtx.fillStyle = `rgb(${shade + 22}, ${Math.floor(shade * 0.72)}, ${Math.floor(shade * 0.44)})`;
      cCtx.fillRect(0, y, size, 5);
      const bVal = Math.floor(110 + Math.sin(i * 0.45) * 30);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(0, y, size, 4);
    }
    // Plank seam
    cCtx.fillStyle = '#3b2414';
    cCtx.fillRect(0, size * 0.5 - 2, size, 4);
    bCtx.fillStyle = '#181818';
    bCtx.fillRect(0, size * 0.5 - 2, size, 4);
  } else if (kind === 'soil') {
    cCtx.fillStyle = '#4a3525';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#787878';
    bCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 520; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 2 + rand() * 6;
      const v = Math.floor(45 + rand() * 55);
      cCtx.fillStyle = `rgb(${v + 24}, ${v + 8}, ${Math.max(15, v - 8)})`;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      const bv = Math.floor(60 + rand() * 155);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else if (kind === 'tile') {
    cCtx.fillStyle = '#cbd5e1';
    cCtx.fillRect(0, 0, size, size);
    cCtx.fillStyle = '#e8eef5';
    cCtx.fillRect(6, 6, size - 12, size - 12);
    bCtx.fillStyle = '#252525';
    bCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#e4e4e4';
    bCtx.fillRect(7, 7, size - 14, size - 14);
  } else if (kind === 'counter') {
    cCtx.fillStyle = '#334155';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 360; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1 + rand() * 3.5;
      const tone = rand() > 0.5 ? '#64748b' : '#1e293b';
      cCtx.fillStyle = tone;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();
    }
  } else {
    // Carpet base
    cCtx.fillStyle = '#3b2b44';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#606060';
    bCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 320; i++) {
      const x = rand() * size;
      const y = rand() * size;
      cCtx.fillStyle = rand() > 0.5 ? '#523d5e' : '#2a1d31';
      cCtx.fillRect(x, y, 5, 5);
      bCtx.fillStyle = rand() > 0.5 ? '#c4c4c4' : '#3a3a3a';
      bCtx.fillRect(x, y, 5, 5);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  // Bump map remains linear (never SRGB!)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);

  return { map, bumpMap };
}

function createDeformedGround(
  width: number,
  depth: number,
  segX: number,
  segZ: number,
  heightFn: (x: number, z: number) => number,
  material: THREE.Material
): { mesh: THREE.Mesh; geo: THREE.PlaneGeometry } {
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, heightFn(x, z));
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return { mesh, geo };
}

function makeNormalEstimator(heightFn: (x: number, z: number) => number) {
  return (x: number, z: number): THREE.Vector3 => {
    const eps = 0.12;
    const hL = heightFn(x - eps, z);
    const hR = heightFn(x + eps, z);
    const hD = heightFn(x, z - eps);
    const hU = heightFn(x, z + eps);
    return new THREE.Vector3(hL - hR, 2 * eps, hD - hU).normalize();
  };
}

// ============================================================================
// SCENARIO BUILDER — Loads 1 Active Heavy Scenario On-Demand (iPhone 11 Friendly)
// ============================================================================

export function buildMicroEnvironment(
  scenarioId: MicroScenarioId,
  profileId: MicroPerformanceProfileId,
  gardenConfig: GardenProceduralConfig,
  anthillConfig: AnthillConfig
): MicroEnvironmentHandle {
  const profile = MICRO_PERFORMANCE_PROFILES[profileId] ?? MICRO_PERFORMANCE_PROFILES.balanced;
  const group = new THREE.Group();
  group.name = `micro_env_${scenarioId}`;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = (pair: ProceduralTexturePair) => {
    if (pair.map) textures.push(pair.map);
    if (pair.bumpMap) textures.push(pair.bumpMap);
    return pair;
  };

  let heightFn: (x: number, z: number) => number = () => 0;
  let waterAnchor = new THREE.Vector3(1.6, 0.0, 0.5);
  let webAnchor = new THREE.Vector3(1.8, 2.2, -1.6);
  let waypoints: THREE.Vector3[] = [
    new THREE.Vector3(-1.2, 0, 0.6),
    new THREE.Vector3(0.0, 0, 0.0),
    new THREE.Vector3(1.8, 0, -0.8),
  ];

  // Swayable instanced elements (grass / fibers)
  const animatedObjects: { obj: THREE.Object3D; baseRotZ: number; phase: number; amp: number }[] = [];

  // --------------------------------------------------------------------------
  // SCENARIO A: CAMA GIGANTESCA (Textile Landscape, Seams, Loose Fibers, Hairs)
  // --------------------------------------------------------------------------
  if (scenarioId === 'cama_gigante') {
    heightFn = (x: number, z: number) => {
      const sheetFold = Math.sin(x * 0.24 + 0.5) * 0.42 + Math.cos(z * 0.2 - 0.3) * 0.34;
      const microWeave = Math.sin(x * 2.2) * Math.cos(z * 2.2) * 0.035;
      const pillowRise = z < -5.5 ? Math.pow((-5.5 - z) * 0.34, 1.55) : 0;
      return sheetFold + microWeave + pillowRise;
    };

    const tex = trackTex(createProceduralTexturePair('fabric', 12, 12));
    const sheetMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#dfd8ce',
        map: tex.map,
        bumpMap: tex.bumpMap,
        bumpScale: 0.14,
        roughness: 0.92,
        metalness: 0.0,
      })
    );
    const { mesh: sheetMesh, geo: sheetGeo } = createDeformedGround(34, 34, 48, 48, heightFn, sheetMat);
    trackGeo(sheetGeo);
    group.add(sheetMesh);

    // Giant stitched seam ridge cutting across the bedsheet like a mountain trail
    const seamPoints: THREE.Vector3[] = [];
    for (let i = -14; i <= 14; i++) {
      const sx = i * 0.95;
      const sz = -2.2 + Math.sin(i * 0.28) * 1.1;
      seamPoints.push(new THREE.Vector3(sx, heightFn(sx, sz) + 0.16, sz));
    }
    const seamCurve = new THREE.CatmullRomCurve3(seamPoints);
    const seamGeo = trackGeo(new THREE.TubeGeometry(seamCurve, 44, 0.2, 8, false));
    const seamMat = trackMat(new THREE.MeshStandardMaterial({ color: '#c4b8a6', roughness: 0.95 }));
    const seamMesh = new THREE.Mesh(seamGeo, seamMat);
    seamMesh.castShadow = true;
    seamMesh.receiveShadow = true;
    group.add(seamMesh);

    // Soft curved textile thread loops rising from the fabric (curved TubeGeometry, never stiff sticks!)
    const fiberCount = Math.min(profile.fiberInstanceCount, 340);
    const threadCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.06, 0.34, 0.03),
      new THREE.Vector3(0.18, 0.62, 0.06),
      new THREE.Vector3(0.32, 0.72, 0.02),
    ]);
    const fiberGeo = trackGeo(new THREE.TubeGeometry(threadCurve, 6, 0.022, 5, false));
    const fiberMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e5ddd0',
        roughness: 0.92,
        metalness: 0.0,
      })
    );
    const fibers = new THREE.InstancedMesh(fiberGeo, fiberMat, fiberCount);
    const rand = seededRand(101);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < fiberCount; i++) {
      let fx = (rand() - 0.5) * 20;
      let fz = (rand() - 0.5) * 18;
      // Keep central stage & foreground camera sightline completely unobstructed!
      if (Math.hypot(fx, fz) < 2.6 || (fz > 0.4 && Math.abs(fx) < 4.5)) {
        fz = -2.2 - rand() * 8.0;
      }
      const fy = heightFn(fx, fz);
      const hScale = 0.55 + rand() * 0.95;
      dummy.position.set(fx, fy - 0.03, fz);
      dummy.rotation.set((rand() - 0.5) * 0.4, rand() * Math.PI * 2, (rand() - 0.5) * 0.4);
      dummy.scale.set(0.75 + rand() * 0.55, hScale, 0.75 + rand() * 0.55);
      dummy.updateMatrix();
      fibers.setMatrixAt(i, dummy.matrix);
    }
    fibers.instanceMatrix.needsUpdate = true;
    fibers.computeBoundingSphere();
    fibers.castShadow = false;
    fibers.receiveShadow = true;
    group.add(fibers);

    // Towering curved human hair strands (glossy contrast against matte cotton!)
    const hairMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#34251c',
        roughness: 0.32,
        metalness: 0.08,
      })
    );
    for (let h = 0; h < 3; h++) {
      const hx = -4.2 + h * 4.2;
      const hz = -3.4 - h * 1.5;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(hx - 2.4, heightFn(hx - 2.4, hz) + 0.08, hz),
        new THREE.Vector3(hx, heightFn(hx, hz - 1.1) + 1.15 + h * 0.25, hz - 1.1),
        new THREE.Vector3(hx + 3.0, heightFn(hx + 3.0, hz - 2.0) + 0.14, hz - 2.0),
      ]);
      const hGeo = trackGeo(new THREE.TubeGeometry(curve, 24, 0.075, 7, false));
      const hMesh = new THREE.Mesh(hGeo, hairMat);
      hMesh.castShadow = true;
      group.add(hMesh);
    }

    // Colossal soft duvet/pillow silhouette rising on the horizon
    const pillowGeo = trackGeo(new THREE.BoxGeometry(26, 7.2, 8.5, 6, 4, 4));
    const pillowMat = trackMat(new THREE.MeshStandardMaterial({ color: '#9bb1c9', roughness: 0.94 }));
    const pillow = new THREE.Mesh(pillowGeo, pillowMat);
    pillow.position.set(0, 3.2, -11.5);
    pillow.rotation.x = 0.14;
    pillow.receiveShadow = true;
    group.add(pillow);

    // Monumental distant bedroom furniture silhouettes (nightstand monolith + brass knob + sunlit window!)
    const furnitureWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#5c402c', roughness: 0.78 }));
    const brassKnobMat = trackMat(new THREE.MeshStandardMaterial({ color: '#d4a24c', roughness: 0.3, metalness: 0.8 }));
    const nightstand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.5, 17, 8)), furnitureWoodMat);
    nightstand.position.set(-7.6, 5.2, -16.8);
    nightstand.rotation.y = 0.24;
    group.add(nightstand);
    const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.52, 10, 8)), brassKnobMat);
    knob.position.set(-6.4, 8.2, -12.6);
    group.add(knob);

    // Tall sunlit bedroom window panel & volumetric warm sunbeam shaft on right horizon
    const windowGlowMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#fff4d2', transparent: true, opacity: 0.88 })
    );
    const windowFrame = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(11.5, 20)), windowGlowMat);
    windowFrame.position.set(7.2, 11.8, -19.2);
    windowFrame.rotation.y = -0.26;
    group.add(windowFrame);

    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#ffe7b3',
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const sunBeam = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(6.2, 24, 12, 1, true)), beamMat);
    sunBeam.position.set(3.4, 6.4, -9.2);
    sunBeam.rotation.set(0.32, 0, 0.52);
    group.add(sunBeam);

    // Bed cliff edge & hanging cotton climbing fiber on +X side (for Scene 02 cliff edge & Scene 03 descent!)
    const cliffMat = trackMat(new THREE.MeshStandardMaterial({ color: '#cfc5b5', roughness: 0.94 }));
    const cliffWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4, 14, 18)), cliffMat);
    cliffWall.position.set(8.8, -6.9, 0);
    group.add(cliffWall);

    const floorBelowMat = trackMat(new THREE.MeshStandardMaterial({ color: '#6b462a', roughness: 0.72 }));
    const floorBelow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(24, 28)), floorBelowMat);
    floorBelow.rotation.x = -Math.PI / 2;
    floorBelow.position.set(15, -13.2, 0);
    group.add(floorBelow);

    const hangingFiberCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(6.6, heightFn(6.6, 0.4) + 0.12, 0.4),
      new THREE.Vector3(7.15, -1.8, 0.48),
      new THREE.Vector3(7.05, -5.2, 0.34),
      new THREE.Vector3(7.25, -9.2, 0.44),
    ]);
    const hangingFiber = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(hangingFiberCurve, 26, 0.095, 7, false)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#efe7da', roughness: 0.9 }))
    );
    hangingFiber.castShadow = true;
    group.add(hangingFiber);

    waterAnchor = new THREE.Vector3(1.6, heightFn(1.6, 0.4), 0.4);
  }

  // --------------------------------------------------------------------------
  // SCENARIO B: SUELO DE DORMITORIO (Wood Planks, Ravine Crack, Coin, Button, Shoe)
  // --------------------------------------------------------------------------
  else if (scenarioId === 'suelo_dormitorio') {
    heightFn = (x: number, z: number) => {
      // Dramatic plank floor crack running diagonally like a canyon!
      const crackDist = Math.abs(z - (x * 0.16 - 2.4));
      const crackDepth = crackDist < 0.72 ? -Math.cos((crackDist / 0.72) * (Math.PI / 2)) * 1.35 : 0;
      const woodGrain = Math.sin(x * 0.55) * 0.04;
      return crackDepth + woodGrain;
    };

    const tex = trackTex(createProceduralTexturePair('wood', 8, 8));
    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#8f603c',
        map: tex.map,
        bumpMap: tex.bumpMap,
        bumpScale: 0.12,
        roughness: 0.68,
        metalness: 0.04,
      })
    );
    const { mesh: floorMesh, geo: floorGeo } = createDeformedGround(36, 36, 56, 56, heightFn, floorMat);
    trackGeo(floorGeo);
    group.add(floorMesh);

    // Monumental brass coin (24 mm -> ~8.4 render units at 5 mm scale!) leaning partially on floor
    const coinGeo = trackGeo(new THREE.CylinderGeometry(3.8, 3.8, 0.44, 36));
    const coinMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#d9a441',
        roughness: 0.28,
        metalness: 0.85,
      })
    );
    const coin = new THREE.Mesh(coinGeo, coinMat);
    coin.position.set(-4.8, 1.85, -6.2);
    coin.rotation.set(0.85, 0.45, 0.18);
    coin.castShadow = true;
    coin.receiveShadow = true;
    group.add(coin);

    // Giant 4-hole resin button on the right
    const btnGroup = new THREE.Group();
    const btnMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#385673',
        roughness: 0.34,
        metalness: 0.08,
      })
    );
    const btnDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.75, 1.85, 0.36, 24)), btnMat);
    btnDisc.position.y = 0.18;
    btnDisc.castShadow = true;
    btnDisc.receiveShadow = true;
    btnGroup.add(btnDisc);

    const holeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1b2633', roughness: 0.9 }));
    const holeGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.39, 10));
    [
      [-0.4, -0.4],
      [0.4, -0.4],
      [-0.4, 0.4],
      [0.4, 0.4],
    ].forEach(([hx, hz]) => {
      const h = new THREE.Mesh(holeGeo, holeMat);
      h.position.set(hx, 0.19, hz);
      btnGroup.add(h);
    });
    btnGroup.position.set(4.1, heightFn(4.1, -0.6), -0.6);
    group.add(btnGroup);

    // Colossal human sneaker silhouette looming in the background
    const shoeGroup = new THREE.Group();
    const soleMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.84 }));
    const upperMat = trackMat(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.88 }));
    const sole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 1.8, 6.2)), soleMat);
    sole.position.y = 0.9;
    sole.castShadow = true;
    const upper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.5, 4.4, 5.6)), upperMat);
    upper.position.set(-1.2, 3.8, 0);
    upper.castShadow = true;
    shoeGroup.add(sole, upper);
    shoeGroup.position.set(3.5, 0, -13.5);
    shoeGroup.rotation.y = -0.32;
    group.add(shoeGroup);

    // Scattered crumbs (instanced irregular low-poly chunks)
    const crumbGeo = trackGeo(new THREE.DodecahedronGeometry(0.28, 0));
    const crumbMat = trackMat(new THREE.MeshStandardMaterial({ color: '#c89b5d', roughness: 0.92 }));
    const crumbs = new THREE.InstancedMesh(crumbGeo, crumbMat, 36);
    const rand = seededRand(202);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 36; i++) {
      const cx = (rand() - 0.5) * 14;
      const cz = (rand() - 0.5) * 12;
      const cy = heightFn(cx, cz);
      const s = 0.45 + rand() * 1.1;
      dummy.position.set(cx, cy + 0.14 * s, cz);
      dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      dummy.scale.set(s * 1.1, s * 0.72, s);
      dummy.updateMatrix();
      crumbs.setMatrixAt(i, dummy.matrix);
    }
    crumbs.instanceMatrix.needsUpdate = true;
    crumbs.computeBoundingSphere();
    group.add(crumbs);

    waterAnchor = new THREE.Vector3(1.6, heightFn(1.6, 0.8), 0.8);
  }

  // --------------------------------------------------------------------------
  // SCENARIO C: BOSQUE DE ALFOMBRA (Towering Curved Fibers & Carved Corridors)
  // --------------------------------------------------------------------------
  else if (scenarioId === 'bosque_alfombra') {
    heightFn = (x: number, z: number) =>
      Math.sin(x * 0.35) * 0.18 + Math.cos(z * 0.35) * 0.15;

    const tex = trackTex(createProceduralTexturePair('carpet', 10, 10));
    const baseMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#3f2e4c',
        map: tex.map,
        bumpMap: tex.bumpMap,
        bumpScale: 0.18,
        roughness: 0.96,
      })
    );
    const { mesh: baseMesh, geo: baseGeo } = createDeformedGround(32, 32, 28, 28, heightFn, baseMat);
    trackGeo(baseGeo);
    group.add(baseMesh);

    // Tall curved fiber trunks forming a surreal textile forest!
    const fiberCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.08, 1.4, 0.04),
      new THREE.Vector3(0.28, 2.8, 0.12),
      new THREE.Vector3(0.54, 3.85, 0.08),
    ]);
    const strandGeo = trackGeo(new THREE.TubeGeometry(fiberCurve, 7, 0.13, 5, false));
    const strandMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#6b4f82',
        roughness: 0.9,
        metalness: 0.0,
      })
    );

    const fiberCount = profile.fiberInstanceCount;
    const strands = new THREE.InstancedMesh(strandGeo, strandMat, fiberCount);
    const rand = seededRand(303);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < fiberCount; i++) {
      let fx = (rand() - 0.5) * 20;
      let fz = (rand() - 0.5) * 20;
      // Carve a wide cinematic clearing corridor + foreground camera amphitheater!
      const distTrail = Math.abs(fx - Math.sin(fz * 0.32) * 1.1);
      if ((distTrail < 2.8 && fz > -3.5) || (fz > 0.2 && Math.abs(fx) < 5.2)) {
        fx += fx >= 0 ? 4.8 : -4.8;
      }
      const fy = heightFn(fx, fz);
      const scaleH = 0.72 + rand() * 0.85;
      const scaleR = 0.75 + rand() * 0.65;
      dummy.position.set(fx, fy - 0.05, fz);
      dummy.rotation.set((rand() - 0.5) * 0.24, rand() * Math.PI * 2, (rand() - 0.5) * 0.24);
      dummy.scale.set(scaleR, scaleH, scaleR);
      dummy.updateMatrix();
      strands.setMatrixAt(i, dummy.matrix);

      // Subtle color variation across tufted carpet yarns
      color.setHSL(0.76 + (rand() - 0.5) * 0.06, 0.24 + rand() * 0.1, 0.34 + rand() * 0.16);
      strands.setColorAt(i, color);
    }
    strands.instanceMatrix.needsUpdate = true;
    if (strands.instanceColor) strands.instanceColor.needsUpdate = true;
    strands.computeBoundingSphere();
    strands.castShadow = true;
    strands.receiveShadow = true;
    group.add(strands);

    // Fallen giant metallic paperclip arch in background
    const clipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.5, 0.18, -5.2),
      new THREE.Vector3(-2.0, 0.18, -5.6),
      new THREE.Vector3(-1.4, 0.22, -4.6),
      new THREE.Vector3(-4.8, 0.22, -4.1),
    ]);
    const clipMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(clipCurve, 24, 0.14, 8, false)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.22, metalness: 0.92 }))
    );
    clipMesh.castShadow = true;
    group.add(clipMesh);

    webAnchor = new THREE.Vector3(1.8, 2.1, -1.6);
    waterAnchor = new THREE.Vector3(1.5, heightFn(1.5, 0.5), 0.5);
  }

  // --------------------------------------------------------------------------
  // SCENARIO D: COCINA GIGANTESCA (Wet Countertop, Sugar Crystals, Metallic Cutlery)
  // --------------------------------------------------------------------------
  else if (scenarioId === 'cocina_gigante') {
    heightFn = () => 0;

    const tex = trackTex(createProceduralTexturePair('counter', 8, 8));
    const counterMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#3f4d5e',
        map: tex.map,
        roughness: 0.34,
        metalness: 0.12,
      })
    );
    const { mesh: counterMesh, geo: counterGeo } = createDeformedGround(34, 34, 12, 12, heightFn, counterMat);
    trackGeo(counterGeo);
    group.add(counterMesh);

    // Giant crystalline sugar grains (translucent glossy cubes contrasting with matte crumbs)
    const sugarGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.42, 0.48));
    const sugarMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#f8fafc',
        roughness: 0.12,
        metalness: 0.0,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.88,
      })
    );
    const sugarCount = 72;
    const sugars = new THREE.InstancedMesh(sugarGeo, sugarMat, sugarCount);
    const rand = seededRand(404);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < sugarCount; i++) {
      let sx = (rand() - 0.5) * 14;
      let sz = (rand() - 0.5) * 12;
      if (Math.hypot(sx, sz) < 1.8) sx += sx >= 0 ? 2.2 : -2.2;
      const sc = 0.55 + rand() * 1.15;
      dummy.position.set(sx, 0.21 * sc, sz);
      dummy.rotation.set(rand() * 0.4, rand() * Math.PI, rand() * 0.4);
      dummy.scale.set(sc, sc * 0.9, sc);
      dummy.updateMatrix();
      sugars.setMatrixAt(i, dummy.matrix);
    }
    sugars.instanceMatrix.needsUpdate = true;
    sugars.computeBoundingSphere();
    sugars.castShadow = true;
    sugars.receiveShadow = true;
    group.add(sugars);

    // Colossal stainless steel kitchen spoon handle & bowl curving in the background
    const steelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        roughness: 0.16,
        metalness: 0.94,
      })
    );
    const spoonBowl = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(4.2, 24, 16)), steelMat);
    spoonBowl.scale.set(1.4, 0.36, 0.88);
    spoonBowl.position.set(-4.8, 0.95, -7.2);
    spoonBowl.rotation.y = 0.35;
    spoonBowl.castShadow = true;
    group.add(spoonBowl);

    const spoonHandle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14, 0.45, 1.8)), steelMat);
    spoonHandle.position.set(5.2, 1.35, -8.5);
    spoonHandle.rotation.set(0.08, 0.12, 0.11);
    spoonHandle.castShadow = true;
    group.add(spoonHandle);

    waterAnchor = new THREE.Vector3(1.6, 0.0, 0.35);
  }

  // --------------------------------------------------------------------------
  // SCENARIO E: BAÑO GIGANTESCO (Ceramic Tiles, Deep Grout Canyons, Soap Monolith)
  // --------------------------------------------------------------------------
  else if (scenarioId === 'bano_gigante') {
    heightFn = (x: number, z: number) => {
      // Deep tiled grout channels every 6 render units
      const gx = Math.abs(((x + 30) % 6) - 3);
      const gz = Math.abs(((z + 30) % 6) - 3);
      const inGroutX = gx > 2.68 ? -0.32 : 0;
      const inGroutZ = gz > 2.68 ? -0.32 : 0;
      return Math.min(inGroutX, inGroutZ);
    };

    const tex = trackTex(createProceduralTexturePair('tile', 6, 6));
    const tileMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#dce6f0',
        map: tex.map,
        bumpMap: tex.bumpMap,
        bumpScale: 0.16,
        roughness: 0.24,
        metalness: 0.06,
      })
    );
    const { mesh: tileMesh, geo: tileGeo } = createDeformedGround(36, 36, 54, 54, heightFn, tileMat);
    trackGeo(tileGeo);
    group.add(tileMesh);

    // Giant beveled soap bar monolith
    const soapMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#f3ede2',
        roughness: 0.42,
        metalness: 0.0,
      })
    );
    const soap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 3.2, 4.4)), soapMat);
    soap.position.set(-4.8, 1.55, -5.8);
    soap.rotation.y = 0.28;
    soap.castShadow = true;
    soap.receiveShadow = true;
    group.add(soap);

    // Metallic drain grate ring on the right
    const drainMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        roughness: 0.26,
        metalness: 0.88,
      })
    );
    const drainRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.8, 0.26, 12, 32)), drainMat);
    drainRim.rotation.x = Math.PI / 2;
    drainRim.position.set(5.4, 0.08, -4.4);
    group.add(drainRim);

    const drainHole = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(2.6, 24)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.95 }))
    );
    drainHole.rotation.x = -Math.PI / 2;
    drainHole.position.set(5.4, 0.03, -4.4);
    group.add(drainHole);

    waterAnchor = new THREE.Vector3(1.55, heightFn(1.55, 0.4), 0.4);
  }

  // --------------------------------------------------------------------------
  // SCENARIO F: JARDÍN MACROSCÓPICO PROCEDURAL (3 Connectable Sectors, 10 Sliders)
  // --------------------------------------------------------------------------
  else if (scenarioId === 'jardin_macro') {
    const rough = gardenConfig.terrainRoughness;
    const sectorBias =
      gardenConfig.sector === 'sector_roca_musgo'
        ? 1.35
        : gardenConfig.sector === 'sector_charco_hojas'
          ? 0.65
          : 1.0;

    heightFn = (x: number, z: number) => {
      const hills =
        (Math.sin(x * 0.26 + 0.4) * 0.45 + Math.cos(z * 0.24 - 0.5) * 0.42) * rough * sectorBias;
      const microClods = Math.sin(x * 1.1) * Math.cos(z * 1.1) * 0.08 * rough;
      // Gentle puddle basin in sector_charco_hojas
      const basin =
        gardenConfig.sector === 'sector_charco_hojas'
          ? -Math.exp(-((x - 1.5) * (x - 1.5) + (z + 2.5) * (z + 2.5)) / 14) * 0.42
          : 0;
      return hills + microClods + basin;
    };

    const tex = trackTex(createProceduralTexturePair('soil', 10, 10));
    const soilColor = gardenConfig.moisture > 0.6 ? '#3a2a1d' : '#563e2b';
    const soilMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: soilColor,
        map: tex.map,
        bumpMap: tex.bumpMap,
        bumpScale: 0.22,
        roughness: Math.max(0.55, 0.95 - gardenConfig.moisture * 0.35),
        metalness: 0.0,
      })
    );
    const { mesh: soilMesh, geo: soilGeo } = createDeformedGround(38, 38, 52, 52, heightFn, soilMat);
    trackGeo(soilGeo);
    group.add(soilMesh);

    // Instanced sculpted grass blades towering like emerald skyscrapers around Daniel!
    const grassCount = Math.max(
      80,
      Math.min(
        profile.grassInstanceCount,
        Math.round(profile.grassInstanceCount * gardenConfig.vegetationDensity)
      )
    );
    // Curved tapering grass blade geometry (bottom-center pivot at y=0)
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.12, 0);
    bladeShape.quadraticCurveTo(-0.09, 2.2, 0.02, 4.4);
    bladeShape.quadraticCurveTo(0.11, 2.2, 0.12, 0);
    bladeShape.closePath();

    const bladeGeo = trackGeo(new THREE.ShapeGeometry(bladeShape, 5));
    // Bend blade slightly forward for organic silhouette
    const bPos = bladeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bPos.count; i++) {
      const by = bPos.getY(i);
      bPos.setZ(i, Math.pow(by / 4.4, 1.9) * 0.85);
    }
    bladeGeo.computeVertexNormals();

    const bladeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#4f8f34',
        roughness: Math.max(0.32, 0.65 - gardenConfig.moisture * 0.25),
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    );

    const grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
    const rand = seededRand(606 + gardenConfig.sector.length * 17);
    const dummy = new THREE.Object3D();
    const gColor = new THREE.Color();

    for (let i = 0; i < grassCount; i++) {
      let gx = (rand() - 0.5) * 24;
      let gz = (rand() - 0.5) * 24;
      // Keep hero clearing AND foreground camera wedge (+Z) completely open so grass frames BEHIND & BESIDE subjects!
      if (Math.hypot(gx - 0.6, gz - 0.2) < 3.6 || (gz > 0.8 && Math.abs(gx - 0.4) < 6.2)) {
        const side = rand() > 0.5 ? 1 : -1;
        if (rand() > 0.45) {
          gx = (rand() - 0.5) * 20;
          gz = -2.8 - rand() * 9.5;
        } else {
          gx = side * (4.6 + rand() * 7.5);
          gz = -6.0 + rand() * 12.0;
        }
      }
      const gy = heightFn(gx, gz);
      const hScale = (0.55 + rand() * 0.95) * gardenConfig.grassHeight;
      const wScale = 0.75 + rand() * 0.75;
      dummy.position.set(gx, gy - 0.06, gz);
      dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.22);
      dummy.scale.set(wScale, hScale, wScale);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(i, dummy.matrix);

      gColor.setHSL(0.25 + (rand() - 0.5) * 0.06, 0.46 + rand() * 0.16, 0.28 + rand() * 0.16);
      grassMesh.setColorAt(i, gColor);
    }
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    grassMesh.computeBoundingSphere();
    grassMesh.castShadow = true;
    grassMesh.receiveShadow = true;
    group.add(grassMesh);
    animatedObjects.push({ obj: grassMesh, baseRotZ: 0, phase: 0.4, amp: 0.025 });

    // Giant Hero Leaf Platform (where Demo C droplet clings & Daniel can inspect!)
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, -2.8);
    leafShape.bezierCurveTo(2.4, -1.6, 2.7, 1.4, 0, 3.3);
    leafShape.bezierCurveTo(-2.7, 1.4, -2.4, -1.6, 0, -2.8);
    const leafGeo = trackGeo(new THREE.ExtrudeGeometry(leafShape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.04, bevelSegments: 2 }));
    leafGeo.rotateX(-Math.PI / 2);
    const leafMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#3f7d2c',
        roughness: Math.max(0.28, 0.55 - gardenConfig.moisture * 0.22),
        metalness: 0.02,
      })
    );
    const heroLeaf = new THREE.Mesh(leafGeo, leafMat);
    const lx = 2.65;
    const lz = -2.35;
    heroLeaf.position.set(lx, heightFn(lx, lz) + 0.09, lz);
    heroLeaf.rotation.y = 0.42;
    heroLeaf.castShadow = true;
    heroLeaf.receiveShadow = true;
    group.add(heroLeaf);

    // Additional fallen giant leaves
    const extraLeaves = Math.max(2, Math.round(5 * gardenConfig.leafDistribution));
    for (let l = 0; l < extraLeaves; l++) {
      const ex = -6.5 + l * 3.1;
      const ez = -4.2 - (l % 2) * 2.6;
      const lm = new THREE.Mesh(leafGeo, leafMat);
      lm.position.set(ex, heightFn(ex, ez) + 0.14, ez);
      lm.rotation.set(0.06 * (l % 3 - 1), l * 1.15, 0.05);
      lm.scale.setScalar(0.75 + (l % 3) * 0.28);
      lm.castShadow = true;
      lm.receiveShadow = true;
      group.add(lm);
    }

    // Moss-covered macro stones & fallen twigs
    const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: '#646a73', roughness: 0.88 }));
    const mossMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4d7c2f', roughness: 0.96 }));
    const stoneGeo = trackGeo(new THREE.DodecahedronGeometry(1.0, 1));
    const mossGeo = trackGeo(new THREE.SphereGeometry(0.88, 10, 8));

    const stoneCount = Math.max(4, Math.min(24, Math.round(gardenConfig.stoneCount)));
    for (let s = 0; s < stoneCount; s++) {
      const ang = (s / stoneCount) * Math.PI * 2 + 0.35;
      const rad = 3.8 + (s % 4) * 2.3;
      let sx = Math.cos(ang) * rad;
      let sz = Math.sin(ang) * rad;
      // Keep foreground camera cone clear of boulders so macro close-ups stay crisp
      if (sz > 1.1 && Math.abs(sx) < 4.2) {
        sz = -Math.abs(sz) - 2.2;
      }
      const sy = heightFn(sx, sz);
      const scale = 0.55 + ((s * 37) % 10) * 0.14;
      const stone = new THREE.Mesh(stoneGeo, stoneMat);
      stone.position.set(sx, sy + scale * 0.42, sz);
      stone.scale.set(scale * 1.25, scale * 0.72, scale);
      stone.rotation.set(s * 0.4, s * 0.8, s * 0.2);
      stone.castShadow = true;
      stone.receiveShadow = true;
      group.add(stone);

      if (s % 2 === 0 || gardenConfig.sector === 'sector_roca_musgo') {
        const moss = new THREE.Mesh(mossGeo, mossMat);
        moss.position.set(sx, sy + scale * 0.75, sz);
        moss.scale.set(scale * 0.95, scale * 0.32, scale * 0.82);
        group.add(moss);
      }
    }

    // Monumental exposed plant roots & fallen branch bridge for jungle depth
    const rootMat = trackMat(new THREE.MeshStandardMaterial({ color: '#543822', roughness: 0.94 }));
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-7.5, heightFn(-7.5, -2.2) - 0.1, -2.2),
      new THREE.Vector3(-4.8, heightFn(-4.8, -3.4) + 1.45, -3.4),
      new THREE.Vector3(-1.8, heightFn(-1.8, -4.6) + 0.35, -4.6),
    ]);
    const rootArch = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(rootCurve, 20, 0.46, 8, false)), rootMat);
    rootArch.castShadow = true;
    rootArch.receiveShadow = true;
    group.add(rootArch);

    const twigCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-6.2, heightFn(-6.2, -2.4) + 0.32, -2.4),
      new THREE.Vector3(-2.4, heightFn(-2.4, -3.2) + 0.52, -3.2),
      new THREE.Vector3(2.8, heightFn(2.8, -4.4) + 0.38, -4.4),
    ]);
    const twig = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(twigCurve, 18, 0.32, 7, false)),
      rootMat
    );
    twig.castShadow = true;
    twig.receiveShadow = true;
    group.add(twig);

    // Domestic wooden doorway sill on far -X for interior-to-garden threshold shot
    const sillMat = trackMat(new THREE.MeshStandardMaterial({ color: '#7a5234', roughness: 0.72 }));
    const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.5, 1.4, 16)), sillMat);
    sill.position.set(-9.6, 0.45, 0);
    sill.receiveShadow = true;
    group.add(sill);

    waterAnchor = new THREE.Vector3(lx, heightFn(lx, lz) + 0.14, lz);
  }

  // --------------------------------------------------------------------------
  // SCENARIO G: HORMIGUERO MODULAR (Cinematic vs Scientific Cutaway, Brood & Queen)
  // --------------------------------------------------------------------------
  else if (scenarioId === 'hormiguero') {
    heightFn = (x: number, z: number) => {
      // Main walkable floor gallery at y = 0 with gentle organic soil undulation
      return Math.sin(x * 0.4) * 0.08 + Math.cos(z * 0.4) * 0.06;
    };

    const tex = trackTex(createProceduralTexturePair('soil', 8, 6));
    const earthWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#6b4226',
        map: tex.map,
        bumpMap: tex.bumpMap,
        bumpScale: 0.25,
        roughness: 0.94,
      })
    );
    const tunnelInnerMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#3a2212',
        roughness: 0.96,
        side: THREE.DoubleSide,
      })
    );
    const grassTopMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#4e7a2b',
        roughness: 0.88,
      })
    );

    // Main floor walkway
    const { mesh: galleryFloor, geo: galleryGeo } = createDeformedGround(26, 16, 24, 16, heightFn, earthWallMat);
    trackGeo(galleryGeo);
    group.add(galleryFloor);

    // Vertical cutaway earthen cross-section wall behind Daniel & tunnels
    const wallHeight = 4.2 + anthillConfig.depthLevels * 1.4;
    const cutWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22, wallHeight, 3.6)), earthWallMat);
    cutWall.position.set(0, wallHeight * 0.5 - 0.5, -3.4);
    cutWall.receiveShadow = true;
    group.add(cutWall);

    // Surface grass crust & anthill crater entrance at top
    const surfaceCrust = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22.4, 0.55, 4.2)), grassTopMat);
    surfaceCrust.position.set(0, wallHeight - 0.3, -3.4);
    group.add(surfaceCrust);

    const craterGeo = trackGeo(new THREE.ConeGeometry(2.1, 1.35, 16, 1, true));
    const crater = new THREE.Mesh(craterGeo, earthWallMat);
    crater.position.set(0, wallHeight + 0.45, -3.2);
    group.add(crater);

    // Carved tunnels connecting surface crater -> chambers (clearly visible in cutaway!)
    const chamberScale = anthillConfig.chamberSize;
    const chambers: { pos: [number, number, number]; radius: number; role: 'brood' | 'food' | 'queen' }[] = [
      { pos: [-4.6, 2.2, -1.65], radius: 1.55 * chamberScale, role: 'brood' },
      { pos: [4.4, 2.5, -1.65], radius: 1.45 * chamberScale, role: 'food' },
      { pos: [0.0, 0.95, -1.65], radius: 1.75 * chamberScale, role: 'queen' },
    ];

    const tunnelCount = Math.max(3, Math.min(8, anthillConfig.tunnelCount));
    for (let t = 0; t < tunnelCount; t++) {
      const target = chambers[t % chambers.length];
      const startX = (t - (tunnelCount - 1) / 2) * 1.6;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(startX * 0.4, wallHeight - 0.2, -1.62),
        new THREE.Vector3((startX + target.pos[0]) * 0.5, (wallHeight + target.pos[1]) * 0.5, -1.6),
        new THREE.Vector3(target.pos[0], target.pos[1], -1.62),
      ]);
      const tMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 16, 0.46, 8, false)), tunnelInnerMat);
      group.add(tMesh);
    }

    // Recessed chamber domes + contents (eggs, larvae, pupae, seeds)
    const eggMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f8f4e8', roughness: 0.36 }));
    const seedMat = trackMat(new THREE.MeshStandardMaterial({ color: '#d4a14c', roughness: 0.78 }));

    for (const ch of chambers) {
      const dome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(ch.radius, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.65)),
        tunnelInnerMat
      );
      dome.position.set(ch.pos[0], ch.pos[1], ch.pos[2]);
      dome.scale.set(1.25, 0.85, 0.65);
      group.add(dome);

      if (ch.role === 'brood') {
        // Eggs, larvae & pupae clusters
        const eggGeo = trackGeo(new THREE.CapsuleGeometry(0.11, 0.22, 4, 8));
        const broodInst = new THREE.InstancedMesh(eggGeo, eggMat, 22);
        const dummy = new THREE.Object3D();
        for (let b = 0; b < 22; b++) {
          const bx = ch.pos[0] + ((b % 6) - 2.5) * 0.34;
          const by = ch.pos[1] - 0.38 + Math.floor(b / 6) * 0.14;
          const bz = ch.pos[2] + 0.35 + (b % 3) * 0.14;
          dummy.position.set(bx, by, bz);
          dummy.rotation.set(0.4, b * 0.7, Math.PI * 0.48);
          dummy.scale.setScalar(b < 8 ? 0.65 : b < 15 ? 1.0 : 1.25); // eggs -> larvae -> pupae
          dummy.updateMatrix();
          broodInst.setMatrixAt(b, dummy.matrix);
        }
        broodInst.instanceMatrix.needsUpdate = true;
        broodInst.computeBoundingSphere();
        group.add(broodInst);
      } else if (ch.role === 'food') {
        // Stored grain/seeds in food chamber
        const seedGeo = trackGeo(new THREE.SphereGeometry(0.18, 8, 6));
        const foodInst = new THREE.InstancedMesh(seedGeo, seedMat, 18);
        const dummy = new THREE.Object3D();
        for (let f = 0; f < 18; f++) {
          dummy.position.set(
            ch.pos[0] + ((f % 5) - 2) * 0.34,
            ch.pos[1] - 0.35 + Math.floor(f / 5) * 0.16,
            ch.pos[2] + 0.35 + (f % 2) * 0.16
          );
          dummy.scale.set(1.2, 0.75, 0.9);
          dummy.updateMatrix();
          foodInst.setMatrixAt(f, dummy.matrix);
        }
        foodInst.instanceMatrix.needsUpdate = true;
        foodInst.computeBoundingSphere();
        group.add(foodInst);
      } else if (ch.role === 'queen' && anthillConfig.includeQueen) {
        // Stylized larger queen silhouette resting inside the royal chamber
        const queenMat = trackMat(new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.32 }));
        const queenGroup = new THREE.Group();
        const gaster = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.48, 14, 10)), queenMat);
        gaster.scale.set(1.5, 0.95, 0.95);
        gaster.position.set(-0.55, 0, 0);
        const thorax = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 12, 10)), queenMat);
        thorax.position.set(0.2, 0.08, 0);
        const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 10, 8)), queenMat);
        head.position.set(0.58, 0.05, 0);
        queenGroup.add(gaster, thorax, head);
        queenGroup.position.set(ch.pos[0], ch.pos[1] - 0.25, ch.pos[2] + 0.55);
        group.add(queenGroup);
      }
    }

    // In 'cinematic' subterranean mode, add framing cavern arch pillars in foreground for tunnel depth
    if (anthillConfig.viewMode === 'cinematic') {
      const archGeo = trackGeo(new THREE.TorusGeometry(4.8, 1.05, 10, 22, Math.PI));
      const arch1 = new THREE.Mesh(archGeo, earthWallMat);
      arch1.position.set(0, 0, 2.4);
      const arch2 = new THREE.Mesh(archGeo, earthWallMat);
      arch2.position.set(0, 0, -0.6);
      group.add(arch1, arch2);
    }

    waterAnchor = new THREE.Vector3(2.1, heightFn(2.1, 0.8), 0.8);
  }

  waypoints = [
    new THREE.Vector3(-2.0, heightFn(-2.0, 0.6), 0.6),
    new THREE.Vector3(0.0, heightFn(0.0, 0.0), 0.0),
    new THREE.Vector3(2.2, heightFn(2.2, -0.6), -0.6),
  ];

  const getSurfaceNormal = makeNormalEstimator(heightFn);

  const update = (timeSec: number, windIntensity: number) => {
    const w = Math.max(0, Math.min(2, windIntensity));
    for (const item of animatedObjects) {
      item.obj.rotation.z = item.baseRotZ + Math.sin(timeSec * 1.9 + item.phase) * item.amp * w;
    }
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  };

  return {
    scenarioId,
    group,
    getTerrainHeight: heightFn,
    getSurfaceNormal,
    waterAnchor,
    webAnchor,
    waypoints,
    update,
    dispose,
  };
}
