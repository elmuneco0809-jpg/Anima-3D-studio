import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  BEDROOM_BED_SPEC,
  DEFAULT_HOUSE_BOWL_POSITION,
  HOUSE_DOORS,
  HOUSE_DOORWAYS,
  type HouseDoorOpenStates,
  type HouseRoomId,
  type HouseViewId,
  isHouseRoomView,
  isHouseRoomVisible,
  isHouseWallVisible,
} from './houseLayout';

export interface HouseStageState {
  viewId: HouseViewId;
  showRoof: boolean;
  doors: HouseDoorOpenStates;
  isNight: boolean;
}

export interface ConnectedHouseHandle {
  group: THREE.Group;
  floorPickTargets: THREE.Object3D[];
  applyState: (state: HouseStageState, instant?: boolean) => void;
  step: (dt: number, isSoftwareGl: boolean) => boolean;
  dispose: () => void;
}

type ToonShape = 'round' | 'box' | 'plank' | 'disk' | 'cone' | 'leafy' | 'ring';

interface ToonSpec {
  shape?: ToonShape;
  at?: [number, number, number];
  size: [number, number, number];
  color: string;
  rotate?: [number, number, number];
  outline?: boolean;
  name?: string;
}

interface FadingSectionEntry {
  group: THREE.Group;
  materials: THREE.Material[];
  currentOpacity: number;
  targetOpacity: number;
}

const WALL_WARM = '#edcda3';
const WALL_KITCHEN = '#f0dcc2';
const WALL_BEDROOM = '#ead4ba';
const WALL_EXTERIOR = '#f3dfc3';
const TRIM = '#fbecce';
const ROOF_MAIN = '#c76949';
const ROOF_DARK = '#b2593b';
const WOOD_PLANK = ['#bc8b60', '#c89769', '#c28f62', '#cfa071', '#b58259'];
const TILE_COLORS = ['#dcc7aa', '#d2ba9b'];
const PAVER_COLORS = ['#c4b69f', '#b8a991', '#cfc1aa', '#b1a28b'];

function createToonGradientTexture(): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([85, 174, 255]), 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createSoftContactTexture(): THREE.DataTexture {
  const data = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const i = (y * 32 + x) * 4;
      const radius = Math.hypot((x - 15.5) / 15.5, (y - 15.5) / 15.5);
      data.set([45, 29, 26, Math.round(112 * Math.max(0, 1 - radius) ** 1.45)], i);
    }
  }
  const tex = new THREE.DataTexture(data, 32, 32, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPlankFloorGeometry(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const plankW = 1.15;
  const plankD = 0.28;
  const rows = Math.ceil((maxZ - minZ) / plankD);
  const cols = Math.ceil((maxX - minX) / plankW) + 1;
  const scratchColor = new THREE.Color();

  for (let r = 0; r < rows; r++) {
    const z0 = minZ + r * plankD;
    const z1 = Math.min(maxZ, z0 + plankD - 0.008);
    if (z1 <= z0) continue;
    const stagger = (r % 3) * 0.36;
    for (let c = -1; c < cols; c++) {
      const rawX0 = minX + c * plankW + stagger;
      const rawX1 = rawX0 + plankW - 0.01;
      const x0 = Math.max(minX, rawX0);
      const x1 = Math.min(maxX, rawX1);
      if (x1 <= x0 + 0.01) continue;
      positions.push(
        x0, 0.004, z1,
        x1, 0.004, z1,
        x1, 0.004, z0,
        x0, 0.004, z1,
        x1, 0.004, z0,
        x0, 0.004, z0
      );
      scratchColor.set(WOOD_PLANK[(r * 7 + (c + 3) * 3) % WOOD_PLANK.length]);
      for (let v = 0; v < 6; v++) colors.push(scratchColor.r, scratchColor.g, scratchColor.b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
  geo.computeVertexNormals();
  return geo;
}

function createKitchenTileFloorGeometry(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const step = 0.54;
  const rows = Math.ceil((maxZ - minZ) / step);
  const cols = Math.ceil((maxX - minX) / step);
  const scratchColor = new THREE.Color();

  for (let r = 0; r < rows; r++) {
    const z0 = minZ + r * step;
    const z1 = Math.min(maxZ, z0 + step - 0.01);
    for (let c = 0; c < cols; c++) {
      const x0 = minX + c * step;
      const x1 = Math.min(maxX, x0 + step - 0.01);
      if (x1 <= x0 || z1 <= z0) continue;
      positions.push(
        x0, 0.004, z1,
        x1, 0.004, z1,
        x1, 0.004, z0,
        x0, 0.004, z1,
        x1, 0.004, z0,
        x0, 0.004, z0
      );
      scratchColor.set(TILE_COLORS[(r + c) % 2]);
      for (let v = 0; v < 6; v++) colors.push(scratchColor.r, scratchColor.g, scratchColor.b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
  geo.computeVertexNormals();
  return geo;
}

function createPatioPaverFloorGeometry(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const stepX = 0.66;
  const stepZ = 0.62;
  const rows = Math.ceil((maxZ - minZ) / stepZ);
  const cols = Math.ceil((maxX - minX) / stepX) + 1;
  const scratchColor = new THREE.Color();

  for (let r = 0; r < rows; r++) {
    const z0 = minZ + r * stepZ;
    const z1 = Math.min(maxZ, z0 + stepZ - 0.025);
    const stagger = (r % 2) * 0.31;
    for (let c = -1; c < cols; c++) {
      const rawX0 = minX + c * stepX + stagger;
      const x0 = Math.max(minX, rawX0);
      const x1 = Math.min(maxX, rawX0 + stepX - 0.025);
      if (x1 <= x0 + 0.02 || z1 <= z0 + 0.02) continue;
      positions.push(
        x0, 0.005, z1,
        x1, 0.005, z1,
        x1, 0.005, z0,
        x0, 0.005, z1,
        x1, 0.005, z0,
        x0, 0.005, z0
      );
      scratchColor.set(PAVER_COLORS[(r * 5 + (c + 2) * 3) % PAVER_COLORS.length]);
      for (let v = 0; v < 6; v++) colors.push(scratchColor.r, scratchColor.g, scratchColor.b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
  geo.computeVertexNormals();
  return geo;
}

function createGableGeometry(halfSpan: number, ridgeHeight: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-halfSpan, 0);
  shape.lineTo(halfSpan, 0);
  shape.lineTo(0, ridgeHeight);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
  geo.translate(0, 0, -0.06);
  geo.computeVertexNormals();
  return geo;
}

export function createConnectedHouseScene(): ConnectedHouseHandle {
  const root = new THREE.Group();
  root.name = 'ANIMA_Casa_Completa';

  const ownedGeometries: THREE.BufferGeometry[] = [];
  const ownedMaterials: THREE.Material[] = [];
  const ownedTextures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    ownedGeometries.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    ownedMaterials.push(mat);
    return mat;
  };

  const toonGradient = createToonGradientTexture();
  ownedTextures.push(toonGradient);

  const shadowMap = createSoftContactTexture();
  ownedTextures.push(shadowMap);

  const sharedGeometry: Record<ToonShape, THREE.BufferGeometry> = {
    round: trackGeo(new THREE.SphereGeometry(0.5, 16, 11)),
    box: trackGeo(new RoundedBoxGeometry(1, 1, 1, 1, 0.09)),
    plank: trackGeo(new THREE.BoxGeometry(1, 1, 1)),
    disk: trackGeo(new THREE.CylinderGeometry(0.5, 0.5, 1, 32)),
    cone: trackGeo(new THREE.ConeGeometry(0.5, 1, 3)),
    leafy: trackGeo(new THREE.IcosahedronGeometry(0.5, 1)),
    ring: trackGeo(new THREE.TorusGeometry(0.36, 0.07, 8, 28)),
  };

  const contactPlaneGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  const inkMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#302622',
      side: THREE.BackSide,
      toneMapped: false,
    })
  );
  const contactMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      toneMapped: false,
    })
  );
  const vertexColorFloorMat = trackMat(
    new THREE.MeshToonMaterial({
      vertexColors: true,
      gradientMap: toonGradient,
      toneMapped: false,
    })
  );

  const palette = new Map<string, THREE.MeshToonMaterial>();
  const getToonMaterial = (color: string): THREE.MeshToonMaterial => {
    let mat = palette.get(color);
    if (!mat) {
      mat = trackMat(
        new THREE.MeshToonMaterial({
          color,
          gradientMap: toonGradient,
          toneMapped: false,
        })
      );
      palette.set(color, mat);
    }
    return mat;
  };

  const makeToon = ({
    shape = 'round',
    at = [0, 0, 0],
    size,
    color,
    rotate,
    outline = false,
    name,
  }: ToonSpec): THREE.Group => {
    const g = new THREE.Group();
    if (name) g.name = name;
    g.position.set(at[0], at[1], at[2]);
    if (rotate) g.rotation.set(rotate[0], rotate[1], rotate[2]);

    const geo = sharedGeometry[shape];
    const main = new THREE.Mesh(geo, getToonMaterial(color));
    main.scale.set(size[0], size[1], size[2]);
    g.add(main);

    if (outline) {
      const shell = new THREE.Mesh(geo, inkMat);
      shell.scale.set(
        size[0] + Math.min(0.01, size[0] * 0.11),
        size[1] + Math.min(0.01, size[1] * 0.11),
        size[2] + Math.min(0.01, size[2] * 0.11)
      );
      g.add(shell);
    }
    return g;
  };

  const makeBox = (
    at: [number, number, number],
    size: [number, number, number],
    color: string,
    outline = false,
    rotate?: [number, number, number]
  ) => makeToon({ shape: 'box', at, size, color, outline, rotate });

  const makeSoftContact = (
    at: [number, number, number],
    width: number,
    depth: number
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(contactPlaneGeo, contactMat);
    mesh.position.set(at[0], at[1], at[2]);
    mesh.scale.set(width, depth, 1);
    mesh.rotation.set(-Math.PI / 2, 0, 0);
    return mesh;
  };

  const makePlant = (
    at: [number, number, number],
    scale = 1,
    flowers = false
  ): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(at[0], at[1], at[2]);
    g.scale.setScalar(scale);
    g.add(makeToon({ shape: 'disk', at: [0, 0.125, 0], size: [0.28, 0.25, 0.28], color: '#c16f52', outline: true }));
    g.add(makeToon({ shape: 'disk', at: [0, 0.255, 0], size: [0.32, 0.06, 0.32], color: '#dc865d', outline: true }));
    const leafPositions: [number, number, number][] = [
      [-0.095, 0.41, 0.03],
      [0.1, 0.45, -0.03],
      [0, 0.54, 0],
    ];
    const leafColors = ['#618d66', '#83a570', '#a4b879'];
    leafPositions.forEach((p, i) => {
      g.add(
        makeToon({
          shape: 'leafy',
          at: p,
          rotate: [0, 0, (i - 1) * 0.4],
          size: [0.19, 0.31, 0.16],
          color: leafColors[i],
          outline: true,
        })
      );
    });
    if (flowers) {
      g.add(makeToon({ at: [-0.08, 0.55, 0.06], size: [0.08, 0.08, 0.08], color: '#f4c76b' }));
      g.add(makeToon({ at: [0.09, 0.59, -0.02], size: [0.075, 0.075, 0.075], color: '#e6846a' }));
    }
    return g;
  };

  // Dynamic day/night materials tracked for instant switching
  const exteriorGrassMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#90a66b', gradientMap: toonGradient, toneMapped: false })
  );
  const exteriorWalkwayMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#cfc1a9', gradientMap: toonGradient, toneMapped: false })
  );
  const patioGrassMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#73985b', gradientMap: toonGradient, toneMapped: false })
  );
  const pergolaShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#1f2937',
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    })
  );
  const kitchenPatioGlassMat = trackMat(
    new THREE.MeshToonMaterial({
      color: '#c6e8ef',
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const patioDoorGlassMat = trackMat(
    new THREE.MeshToonMaterial({
      color: '#c6e8ef',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const bedroomWindowGlassMat = trackMat(
    new THREE.MeshToonMaterial({
      color: '#a7cad2',
      emissive: '#000000',
      emissiveIntensity: 0,
      transparent: true,
      opacity: 0.42,
      gradientMap: toonGradient,
      toneMapped: false,
    })
  );
  const bedroomLampShadeMat = trackMat(
    new THREE.MeshToonMaterial({
      color: '#cfc2b0',
      emissive: '#000000',
      emissiveIntensity: 0,
      gradientMap: toonGradient,
      toneMapped: false,
    })
  );
  const patioLanternMat = trackMat(
    new THREE.MeshToonMaterial({
      color: '#f7edd4',
      emissive: '#000000',
      emissiveIntensity: 0,
      gradientMap: toonGradient,
      toneMapped: false,
    })
  );

  const windowDynamicEntries: Array<{
    glassMat: THREE.MeshToonMaterial;
    dayStrip: THREE.Object3D;
    litAtNight: boolean;
  }> = [];

  const makeHouseWindow = (x: number, z: number, litAtNight = false): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, 1.58, z);
    g.add(makeBox([0, 0, 0], [1.56, 1.15, 0.09], '#8c6850', true));

    const glassMat = trackMat(
      new THREE.MeshToonMaterial({
        color: '#a7cad2',
        emissive: '#000000',
        emissiveIntensity: 0,
        gradientMap: toonGradient,
        toneMapped: false,
      })
    );
    const glassMesh = new THREE.Mesh(sharedGeometry.plank, glassMat);
    glassMesh.position.set(0, 0, 0.055);
    glassMesh.scale.set(1.44, 1.02, 0.045);
    g.add(glassMesh);

    const dayStrip = makeBox([0, -0.32, 0.082], [1.4, 0.32, 0.014], '#c9dcce', false);
    g.add(dayStrip);

    g.add(makeBox([0, 0, 0.1], [0.06, 1.04, 0.085], TRIM, true));
    g.add(makeBox([0, -0.09, 0.1], [1.45, 0.05, 0.08], TRIM, false));
    g.add(makeBox([0, -0.57, 0.1], [1.7, 0.1, 0.2], TRIM, true));

    windowDynamicEntries.push({ glassMat, dayStrip, litAtNight });
    return g;
  };

  // Floor pick targets for click-to-place Pedro
  const floorPickTargets: THREE.Object3D[] = [];

  // ── 1. Terreno exterior ──────────────────────────────────────────────
  const exteriorTerrainGroup = new THREE.Group();
  exteriorTerrainGroup.name = 'Terreno exterior';
  const grassMesh = new THREE.Mesh(sharedGeometry.plank, exteriorGrassMat);
  grassMesh.position.set(6.4, -0.145, -1.3);
  grassMesh.scale.set(25, 0.08, 14.5);
  exteriorTerrainGroup.add(grassMesh);

  const walkwayMesh = new THREE.Mesh(sharedGeometry.plank, exteriorWalkwayMat);
  walkwayMesh.position.set(3.9, -0.1, 3.3);
  walkwayMesh.scale.set(1.45, 0.03, 2.7);
  exteriorTerrainGroup.add(walkwayMesh);
  root.add(exteriorTerrainGroup);

  // ── 2. Habitación: Sala ──────────────────────────────────────────────
  const salaGroup = new THREE.Group();
  salaGroup.name = 'Habitación: Sala';
  salaGroup.add(makeToon({ shape: 'plank', at: [0, -0.055, 0], size: [5.54, 0.11, 4.74], color: '#b78760' }));
  const salaFloorMesh = new THREE.Mesh(
    trackGeo(createPlankFloorGeometry(-2.7, 2.7, -2.3, 2.3)),
    vertexColorFloorMat
  );
  salaFloorMesh.name = 'Floor_Sala';
  salaGroup.add(salaFloorMesh);
  floorPickTargets.push(salaFloorMesh);

  const salaWestWall = new THREE.Group();
  salaWestWall.name = 'Pared oeste Sala';
  salaWestWall.add(makeToon({ shape: 'plank', at: [-2.74, 1.475, 0], size: [0.14, 2.95, 4.74], color: WALL_WARM }));
  salaWestWall.add(makeBox([-2.64, 0.075, 0], [0.06, 0.13, 4.6], TRIM));
  salaGroup.add(salaWestWall);

  const salaNorthWall = new THREE.Group();
  salaNorthWall.name = 'Pared norte Sala';
  salaNorthWall.add(makeToon({ shape: 'plank', at: [0, 1.475, -2.35], size: [5.54, 2.95, 0.14], color: WALL_WARM }));
  salaNorthWall.add(makeBox([0, 0.075, -2.26], [5.42, 0.13, 0.06], TRIM));
  salaNorthWall.add(makeHouseWindow(0.48, -2.25, false));
  salaGroup.add(salaNorthWall);

  // Rug
  salaGroup.add(makeToon({ shape: 'disk', at: [-0.08, 0.015, 0.25], size: [2.3, 0.022, 1.88], color: '#b86155', outline: true }));
  salaGroup.add(makeToon({ shape: 'disk', at: [-0.08, 0.028, 0.25], size: [2.02, 0.009, 1.64], color: '#e2a578' }));
  salaGroup.add(makeToon({ shape: 'disk', at: [-0.08, 0.034, 0.25], size: [1.86, 0.005, 1.48], color: '#eab98a' }));

  // Sofa
  salaGroup.add(makeSoftContact([-1.45, 0.009, -1.62], 2.1, 1.05));
  const sofaGroup = new THREE.Group();
  sofaGroup.position.set(-1.45, 0, -1.62);
  sofaGroup.add(makeBox([0, 0.23, 0], [1.73, 0.36, 0.79], '#4c716f', true));
  sofaGroup.add(makeBox([0, 0.55, -0.31], [1.72, 0.71, 0.22], '#608d85', true));
  for (const side of [-1, 1]) {
    sofaGroup.add(makeBox([side * 0.81, 0.43, 0], [0.23, 0.35, 0.83], '#6d9689', true));
    sofaGroup.add(makeBox([side * 0.33, 0.43, 0.014], [0.66, 0.15, 0.61], '#89aa96', true));
    sofaGroup.add(
      makeBox(
        [side * 0.43, 0.64, -0.16],
        [0.35, 0.35, 0.2],
        side < 0 ? '#e8bb63' : '#cf7c61',
        true,
        [0.18, 0, side * 0.23]
      )
    );
  }
  salaGroup.add(sofaGroup);

  // Coffee table
  const coffeeTableGroup = new THREE.Group();
  coffeeTableGroup.position.set(-1.48, 0, -0.45);
  coffeeTableGroup.add(makeSoftContact([0, 0.008, 0], 0.78, 0.68));
  coffeeTableGroup.add(makeToon({ shape: 'disk', at: [0, 0.42, 0], size: [0.66, 0.078, 0.57], color: '#b77f5d', outline: true }));
  for (const side of [-1, 1]) {
    coffeeTableGroup.add(makeBox([side * 0.19, 0.207, side * 0.05], [0.08, 0.4, 0.09], '#785745', true));
  }
  coffeeTableGroup.add(makeBox([0.02, 0.48, 0], [0.25, 0.045, 0.18], '#e3b867', true));
  salaGroup.add(coffeeTableGroup);

  // Credenza
  const credenzaGroup = new THREE.Group();
  credenzaGroup.position.set(1.4, 0, -1.72);
  credenzaGroup.add(makeSoftContact([0, 0.008, 0], 1.2, 0.74));
  credenzaGroup.add(makeBox([0, 0.37, 0], [1, 0.68, 0.59], '#af7759', true));
  credenzaGroup.add(makeBox([0, 0.73, 0], [1.06, 0.085, 0.63], '#c28c68', true));
  for (const side of [-1, 1]) {
    credenzaGroup.add(makeBox([side * 0.245, 0.39, 0.3], [0.45, 0.53, 0.04], '#bd876a', true));
  }
  credenzaGroup.add(makePlant([0.27, 0.78, -0.05], 1, false));
  credenzaGroup.add(makeBox([-0.25, 0.825, 0.05], [0.27, 0.07, 0.23], '#e3b867', true));
  salaGroup.add(credenzaGroup);
  root.add(salaGroup);

  // Helper for X-axis partitions with open doorway (sala-pasillo, pasillo-cocina)
  const buildPartitionX = (
    x: number,
    minZ: number,
    maxZ: number,
    doorZ: number,
    doorHalfWidth: number,
    doorHeight: number,
    wallColor: string
  ) => {
    const group = new THREE.Group();
    group.name = `Tabique-${x.toFixed(1)}`;
    const wallH = 2.95;
    const wallT = 0.14;
    const jambDepth = 0.09;
    const northEdge = doorZ - doorHalfWidth;
    const southEdge = doorZ + doorHalfWidth;
    const cutawayMaxZ = Math.min(maxZ, southEdge + 0.36);
    const northWallEnd = northEdge - jambDepth;
    const southWallStart = southEdge + jambDepth;
    const northLen = Math.max(0, northWallEnd - minZ);
    const southLen = Math.max(0, cutawayMaxZ - southWallStart);
    const lintelBottom = doorHeight + 0.11;
    const lintelH = Math.max(0.1, wallH - lintelBottom);

    const wallGroup = new THREE.Group();
    if (northLen > 0.05) {
      wallGroup.add(makeToon({ shape: 'plank', at: [x, wallH / 2, minZ + northLen / 2], size: [wallT, wallH, northLen], color: wallColor }));
      wallGroup.add(makeBox([x, 0.075, minZ + northLen / 2], [wallT + 0.04, 0.13, northLen], TRIM));
    }
    if (southLen > 0.05) {
      wallGroup.add(makeToon({ shape: 'plank', at: [x, wallH / 2, southWallStart + southLen / 2], size: [wallT, wallH, southLen], color: wallColor }));
      wallGroup.add(makeBox([x, 0.075, southWallStart + southLen / 2], [wallT + 0.04, 0.13, southLen], TRIM));
    }
    wallGroup.add(
      makeToon({
        shape: 'plank',
        at: [x, lintelBottom + lintelH / 2, doorZ],
        size: [wallT, lintelH, doorHalfWidth * 2 + jambDepth * 2],
        color: wallColor,
      })
    );
    group.add(wallGroup);

    const frameGroup = new THREE.Group();
    frameGroup.name = 'Marco de puerta';
    frameGroup.add(makeBox([x, doorHeight / 2, northEdge - jambDepth / 2], [wallT + 0.07, doorHeight, jambDepth], TRIM, true));
    frameGroup.add(makeBox([x, doorHeight / 2, southEdge + jambDepth / 2], [wallT + 0.07, doorHeight, jambDepth], TRIM, true));
    frameGroup.add(makeBox([x, doorHeight + 0.055, doorZ], [wallT + 0.08, 0.11, doorHalfWidth * 2 + jambDepth * 2], TRIM, true));
    frameGroup.add(makeToon({ shape: 'plank', at: [x, 0.008, doorZ], size: [0.18, 0.012, doorHalfWidth * 2], color: '#a77451' }));
    group.add(frameGroup);

    return { group, wallGroup };
  };

  const door1 = HOUSE_DOORWAYS[0];
  const divSalaPasillo = buildPartitionX(
    door1.x,
    -2.35,
    2.35,
    door1.zCenter,
    door1.halfWidth,
    door1.height,
    WALL_WARM
  );
  root.add(divSalaPasillo.group);

  // ── 3. Habitación: Pasillo ───────────────────────────────────────────
  const pasilloGroup = new THREE.Group();
  pasilloGroup.name = 'Habitación: Pasillo';
  pasilloGroup.add(makeToon({ shape: 'plank', at: [3.9, -0.055, 0.1], size: [2.54, 0.11, 3.54], color: '#b78760' }));
  const pasilloFloorMesh = new THREE.Mesh(
    trackGeo(createPlankFloorGeometry(2.7, 5.1, -1.6, 1.8)),
    vertexColorFloorMat
  );
  pasilloFloorMesh.name = 'Floor_Pasillo';
  pasilloGroup.add(pasilloFloorMesh);
  floorPickTargets.push(pasilloFloorMesh);

  pasilloGroup.add(makeToon({ shape: 'plank', at: [3.9, 0.014, 0.25], size: [1.95, 0.016, 0.78], color: '#c77b5e', outline: true }));
  pasilloGroup.add(makeToon({ shape: 'plank', at: [3.9, 0.023, 0.25], size: [1.76, 0.008, 0.62], color: '#e7bc8e' }));

  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(3.15, 0, -1.32);
  consoleGroup.add(makeSoftContact([0, 0.008, 0], 0.56, 0.42));
  consoleGroup.add(makeBox([0, 0.68, 0], [0.5, 0.06, 0.34], '#b77f5d', true));
  for (const lx of [-0.19, 0.19]) {
    consoleGroup.add(makeBox([lx, 0.34, 0], [0.06, 0.68, 0.28], '#856149', true));
  }
  consoleGroup.add(makePlant([0, 0.71, 0], 0.72, false));
  pasilloGroup.add(consoleGroup);
  root.add(pasilloGroup);

  // ── 4. Tabique Pasillo–Dormitorio + Puerta dormitorio (bisagra) ──────
  const door3 = HOUSE_DOORWAYS[2];
  const bedroomDoorSpec = HOUSE_DOORS.bedroom;
  const pasilloDormGroup = new THREE.Group();
  pasilloDormGroup.name = 'Tabique Pasillo-Dormitorio';

  const pasilloNorthWallGroup = new THREE.Group();
  const wallH = 2.95;
  const wallT = 0.14;
  const jambW = 0.085;
  const westEdge = door3.x - door3.halfWidth;
  const eastEdge = door3.x + door3.halfWidth;
  const westLen = Math.max(0, westEdge - jambW - 1.7);
  const eastStart = eastEdge + jambW;
  const eastLen = Math.max(0, 5.9 - eastStart);
  const lintelBottom3 = door3.height + 0.11;
  const lintelH3 = Math.max(0.1, wallH - lintelBottom3);

  pasilloNorthWallGroup.add(makeToon({ shape: 'plank', at: [1.7 + westLen / 2, wallH / 2, door3.zCenter], size: [westLen, wallH, wallT], color: WALL_WARM }));
  pasilloNorthWallGroup.add(makeBox([1.7 + westLen / 2, 0.075, door3.zCenter], [westLen, 0.13, wallT + 0.04], TRIM));
  pasilloNorthWallGroup.add(makeToon({ shape: 'plank', at: [eastStart + eastLen / 2, wallH / 2, door3.zCenter], size: [eastLen, wallH, wallT], color: WALL_WARM }));
  pasilloNorthWallGroup.add(makeBox([eastStart + eastLen / 2, 0.075, door3.zCenter], [eastLen, 0.13, wallT + 0.04], TRIM));
  pasilloNorthWallGroup.add(
    makeToon({
      shape: 'plank',
      at: [door3.x, lintelBottom3 + lintelH3 / 2, door3.zCenter],
      size: [door3.halfWidth * 2 + jambW * 2, lintelH3, wallT],
      color: WALL_WARM,
    })
  );

  // Framed hallway leaf art
  const hallArtGroup = new THREE.Group();
  hallArtGroup.position.set(3.14, 1.56, door3.zCenter + 0.1);
  hallArtGroup.add(makeBox([0, 0, 0], [0.52, 0.64, 0.04], '#8d644b', true));
  hallArtGroup.add(makeBox([0, 0, 0.024], [0.42, 0.54, 0.015], '#f5ead4'));
  hallArtGroup.add(makeToon({ shape: 'leafy', at: [0, 0.02, 0.04], size: [0.16, 0.25, 0.04], color: '#769d6d' }));
  pasilloNorthWallGroup.add(hallArtGroup);

  // Hallway sconce
  const sconceGroup = new THREE.Group();
  sconceGroup.position.set(4.86, 1.72, door3.zCenter + 0.1);
  sconceGroup.add(makeBox([0, 0, 0], [0.12, 0.16, 0.06], '#9b7252', true));
  sconceGroup.add(makeToon({ at: [0, 0.08, 0.08], size: [0.16, 0.18, 0.14], color: '#fff1c2', outline: true }));
  pasilloNorthWallGroup.add(sconceGroup);
  pasilloDormGroup.add(pasilloNorthWallGroup);

  // Bedroom door frame
  const bedroomFrameGroup = new THREE.Group();
  bedroomFrameGroup.name = 'Marco puerta dormitorio';
  bedroomFrameGroup.add(makeBox([westEdge - jambW / 2, door3.height / 2, door3.zCenter], [jambW, door3.height, wallT + 0.07], TRIM, true));
  bedroomFrameGroup.add(makeBox([eastEdge + jambW / 2, door3.height / 2, door3.zCenter], [jambW, door3.height, wallT + 0.07], TRIM, true));
  bedroomFrameGroup.add(makeBox([door3.x, door3.height + 0.055, door3.zCenter], [door3.halfWidth * 2 + jambW * 2, 0.11, wallT + 0.08], TRIM, true));
  bedroomFrameGroup.add(makeToon({ shape: 'plank', at: [door3.x, 0.008, door3.zCenter], size: [door3.halfWidth * 2, 0.012, 0.18], color: '#a77451' }));
  pasilloDormGroup.add(bedroomFrameGroup);

  // Bedroom hinged door leaf
  const bedroomDoorHinge = new THREE.Group();
  bedroomDoorHinge.name = 'Puerta dormitorio (bisagra)';
  bedroomDoorHinge.position.set(...bedroomDoorSpec.hinge);
  bedroomDoorHinge.add(
    makeBox(
      [bedroomDoorSpec.leafWidth / 2, bedroomDoorSpec.leafHeight / 2, 0],
      [bedroomDoorSpec.leafWidth, bedroomDoorSpec.leafHeight, bedroomDoorSpec.leafThickness],
      '#ab7255',
      true
    )
  );
  bedroomDoorHinge.add(makeBox([bedroomDoorSpec.leafWidth / 2, 1.44, 0.036], [0.64, 0.64, 0.016], '#996146'));
  bedroomDoorHinge.add(makeBox([bedroomDoorSpec.leafWidth / 2, 0.62, 0.036], [0.64, 0.62, 0.016], '#996146'));
  bedroomDoorHinge.add(makeBox([bedroomDoorSpec.leafWidth / 2, 1.44, -0.036], [0.64, 0.64, 0.016], '#996146'));
  bedroomDoorHinge.add(makeBox([bedroomDoorSpec.leafWidth / 2, 0.62, -0.036], [0.64, 0.62, 0.016], '#996146'));
  bedroomDoorHinge.add(makeToon({ at: [bedroomDoorSpec.leafWidth - 0.12, 0.98, 0.068], size: [0.075, 0.075, 0.065], color: '#e4b662', outline: true }));
  bedroomDoorHinge.add(makeToon({ at: [bedroomDoorSpec.leafWidth - 0.12, 0.98, -0.068], size: [0.075, 0.075, 0.065], color: '#e4b662', outline: true }));
  pasilloDormGroup.add(bedroomDoorHinge);
  root.add(pasilloDormGroup);

  // ── 5. Habitación: Dormitorio ────────────────────────────────────────
  const dormitorioGroup = new THREE.Group();
  dormitorioGroup.name = 'Habitación: Dormitorio';
  dormitorioGroup.add(makeToon({ shape: 'plank', at: [3.8, -0.055, -3.6], size: [4.34, 0.11, 4.14], color: '#b4855e' }));
  const dormFloorMesh = new THREE.Mesh(
    trackGeo(createPlankFloorGeometry(1.7, 5.9, -5.6, -1.6)),
    vertexColorFloorMat
  );
  dormFloorMesh.name = 'Floor_Dormitorio';
  dormitorioGroup.add(dormFloorMesh);
  floorPickTargets.push(dormFloorMesh);

  // Bedside rug
  dormitorioGroup.add(makeToon({ shape: 'plank', at: [4.05, 0.013, -3.95], size: [1.15, 0.014, 1.65], color: '#829d8d', outline: true }));
  dormitorioGroup.add(makeToon({ shape: 'plank', at: [4.05, 0.022, -3.95], size: [0.96, 0.008, 1.46], color: '#dfcdb0' }));

  // West & North walls
  const dormWestWall = new THREE.Group();
  dormWestWall.add(makeToon({ shape: 'plank', at: [1.7, 1.475, -3.6], size: [0.14, 2.95, 4.14], color: WALL_BEDROOM }));
  dormWestWall.add(makeBox([1.8, 0.075, -3.6], [0.06, 0.13, 3.96], TRIM));
  dormitorioGroup.add(dormWestWall);

  const dormNorthWall = new THREE.Group();
  dormNorthWall.add(makeToon({ shape: 'plank', at: [3.8, 1.475, -5.6], size: [4.34, 2.95, 0.14], color: WALL_BEDROOM }));
  dormNorthWall.add(makeBox([3.8, 0.075, -5.5], [4.16, 0.13, 0.06], TRIM));
  const dormPicture = new THREE.Group();
  dormPicture.position.set(2.78, 1.72, -5.49);
  dormPicture.add(makeBox([0, 0, 0], [0.88, 0.54, 0.04], '#8d644b', true));
  dormPicture.add(makeBox([0, 0, 0.022], [0.78, 0.44, 0.015], '#3b4d6b'));
  dormPicture.add(makeToon({ at: [-0.18, 0.06, 0.036], size: [0.14, 0.14, 0.02], color: '#f6d887' }));
  dormPicture.add(makeToon({ shape: 'plank', at: [0.08, -0.1, 0.034], size: [0.45, 0.14, 0.018], color: '#6b8378' }));
  dormNorthWall.add(dormPicture);
  dormitorioGroup.add(dormNorthWall);

  // East wall with window & curtains
  const dormEastWall = new THREE.Group();
  dormEastWall.name = 'Pared este Dormitorio';
  dormEastWall.add(makeToon({ shape: 'plank', at: [5.9, 1.475, -5.125], size: [0.14, 2.95, 0.95], color: WALL_BEDROOM }));
  dormEastWall.add(makeToon({ shape: 'plank', at: [5.9, 0.475, -3.9], size: [0.14, 0.95, 1.5], color: WALL_BEDROOM }));
  dormEastWall.add(makeToon({ shape: 'plank', at: [5.9, 2.515, -3.9], size: [0.14, 0.87, 1.5], color: WALL_BEDROOM }));
  dormEastWall.add(makeToon({ shape: 'plank', at: [5.9, 1.475, -2.375], size: [0.14, 2.95, 1.55], color: WALL_BEDROOM }));
  dormEastWall.add(makeBox([5.8, 0.075, -3.6], [0.06, 0.13, 3.96], TRIM));

  const dormWindowGroup = new THREE.Group();
  dormWindowGroup.position.set(5.9, 1.52, -3.9);
  dormWindowGroup.add(makeBox([0, -0.58, 0], [0.24, 0.09, 1.62], TRIM, true));
  dormWindowGroup.add(makeBox([0, 0.56, 0], [0.2, 0.09, 1.56], TRIM, true));
  dormWindowGroup.add(makeBox([0, 0, -0.74], [0.2, 1.14, 0.08], TRIM, true));
  dormWindowGroup.add(makeBox([0, 0, 0.74], [0.2, 1.14, 0.08], TRIM, true));
  dormWindowGroup.add(makeBox([0, 0, 0], [0.07, 1.1, 0.05], TRIM));
  dormWindowGroup.add(makeBox([0, -0.05, 0], [0.07, 0.05, 1.44], TRIM));
  const dormWindowGlass = new THREE.Mesh(sharedGeometry.plank, bedroomWindowGlassMat);
  dormWindowGlass.scale.set(0.036, 1.06, 1.4);
  dormWindowGroup.add(dormWindowGlass);
  dormWindowGroup.add(makeBox([-0.14, 0.66, 0], [0.045, 0.045, 1.88], '#7a5743', true));
  for (const cz of [-0.68, 0.68]) {
    const curtain = new THREE.Group();
    curtain.position.set(-0.14, -0.06, cz);
    curtain.add(makeBox([0, 0, 0], [0.07, 1.44, 0.32], '#c97d63', true));
    curtain.add(makeBox([-0.02, -0.05, cz < 0 ? 0.08 : -0.08], [0.05, 1.4, 0.14], '#d89278'));
    dormWindowGroup.add(curtain);
  }
  dormEastWall.add(dormWindowGroup);
  dormitorioGroup.add(dormEastWall);

  // Bed
  const bedGroup = new THREE.Group();
  bedGroup.name = 'Cama del dormitorio';
  bedGroup.position.set(BEDROOM_BED_SPEC.center.x, 0, BEDROOM_BED_SPEC.center.z);
  bedGroup.add(makeSoftContact([0, 0.008, 0], 1.72, 2.08));
  for (const lx of [-0.68, 0.68]) {
    for (const lz of [-0.86, 0.86]) {
      bedGroup.add(makeBox([lx, BEDROOM_BED_SPEC.underClearanceY / 2, lz], [0.1, BEDROOM_BED_SPEC.underClearanceY, 0.1], '#7c563f', true));
    }
  }
  bedGroup.add(makeBox([0, 0.47, 0], [1.54, 0.065, 1.92], '#9d6d50', true));
  bedGroup.add(makeBox([0, 0.78, -0.92], [1.58, 0.74, 0.11], '#8b5e44', true));
  bedGroup.add(makeBox([0, 0.82, -0.86], [1.38, 0.5, 0.03], '#a37255'));
  bedGroup.add(makeBox([0, 0.56, 0.93], [1.56, 0.24, 0.08], '#8b5e44', true));
  bedGroup.add(makeBox([0, 0.55, 0], [1.44, 0.1, 1.78], '#f4ead7', true));
  bedGroup.add(makeBox([0, 0.565, 0.28], [1.47, 0.082, 1.18], '#c9775a', true));
  bedGroup.add(makeBox([0, 0.578, -0.26], [1.48, 0.068, 0.22], '#e6ba82', true));
  bedGroup.add(makeToon({ at: [-0.36, 0.66, -0.62], size: [0.56, 0.16, 0.36], color: '#fbf5e8', outline: true }));
  bedGroup.add(makeToon({ at: [0.36, 0.66, -0.62], size: [0.56, 0.16, 0.36], color: '#f3e6cf', outline: true }));
  dormitorioGroup.add(bedGroup);

  // Nightstand + Lamp + PointLight
  const nightstandGroup = new THREE.Group();
  nightstandGroup.name = 'Buró y lámpara';
  nightstandGroup.position.set(4.18, 0, -5.08);
  nightstandGroup.add(makeSoftContact([0, 0.008, 0], 0.72, 0.62));
  nightstandGroup.add(makeBox([0, 0.27, 0], [0.58, 0.52, 0.48], '#a87454', true));
  nightstandGroup.add(makeBox([0, 0.54, 0], [0.64, 0.055, 0.54], '#be8966', true));
  for (const dy of [0.16, 0.38]) {
    nightstandGroup.add(makeBox([0, dy, 0.245], [0.48, 0.16, 0.03], '#bc8563', true));
    nightstandGroup.add(makeToon({ at: [0, dy, 0.275], size: [0.055, 0.055, 0.04], color: '#e4b764' }));
  }
  const lampGroup = new THREE.Group();
  lampGroup.position.set(0, 0.565, -0.02);
  lampGroup.add(makeToon({ shape: 'disk', at: [0, 0.075, 0], size: [0.16, 0.15, 0.16], color: '#6f8d88', outline: true }));
  lampGroup.add(makeToon({ shape: 'disk', at: [0, 0.19, 0], size: [0.035, 0.12, 0.035], color: '#d8ae63' }));
  const lampShadeMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.18, 0.22, 18)),
    bedroomLampShadeMat
  );
  lampShadeMesh.position.set(0, 0.34, 0);
  lampGroup.add(lampShadeMesh);

  const bedroomLampLight = new THREE.PointLight('#ffc978', 0, 6.8, 1.55);
  bedroomLampLight.position.set(0, 0.38, 0.08);
  lampGroup.add(bedroomLampLight);
  nightstandGroup.add(lampGroup);
  dormitorioGroup.add(nightstandGroup);

  // Dresser
  const dresserGroup = new THREE.Group();
  dresserGroup.position.set(5.32, 0, -2.55);
  dresserGroup.add(makeSoftContact([0, 0.008, 0], 0.68, 0.95));
  dresserGroup.add(makeBox([0, 0.42, 0], [0.54, 0.84, 0.86], '#ad7859', true));
  dresserGroup.add(makeBox([0, 0.86, 0], [0.58, 0.06, 0.9], '#c48d6b', true));
  dresserGroup.add(makePlant([0, 0.89, 0.18], 0.68, false));
  dormitorioGroup.add(dresserGroup);
  root.add(dormitorioGroup);

  // ── 6. Tabique Pasillo–Cocina ────────────────────────────────────────
  const door2 = HOUSE_DOORWAYS[1];
  const divPasilloCocina = buildPartitionX(
    door2.x,
    -2.35,
    2.35,
    door2.zCenter,
    door2.halfWidth,
    door2.height,
    WALL_KITCHEN
  );
  root.add(divPasilloCocina.group);

  // ── 7. Habitación: Cocina ────────────────────────────────────────────
  const cocinaGroup = new THREE.Group();
  cocinaGroup.name = 'Habitación: Cocina';
  cocinaGroup.add(makeToon({ shape: 'plank', at: [7.8, -0.055, 0], size: [5.54, 0.11, 4.74], color: '#d2ba9b' }));
  const cocinaFloorMesh = new THREE.Mesh(
    trackGeo(createKitchenTileFloorGeometry(5.1, 10.5, -2.3, 2.3)),
    vertexColorFloorMat
  );
  cocinaFloorMesh.name = 'Floor_Cocina';
  cocinaGroup.add(cocinaFloorMesh);
  floorPickTargets.push(cocinaFloorMesh);

  // Kitchen north wall + window + upper cabinets + spice shelf
  const cocinaNorthWall = new THREE.Group();
  cocinaNorthWall.add(makeToon({ shape: 'plank', at: [7.8, 1.475, -2.35], size: [5.54, 2.95, 0.14], color: WALL_KITCHEN }));
  cocinaNorthWall.add(makeBox([7.8, 0.075, -2.26], [5.42, 0.13, 0.06], TRIM));
  cocinaNorthWall.add(makeHouseWindow(6.75, -2.25, false));

  const upperCabinet = new THREE.Group();
  upperCabinet.position.set(8.55, 1.86, -2.06);
  upperCabinet.add(makeBox([0, 0, 0], [1.45, 0.74, 0.36], '#9ab29e', true));
  for (const dx of [-0.35, 0.35]) {
    upperCabinet.add(makeBox([dx, 0, 0.19], [0.64, 0.64, 0.035], '#aec2ae', true));
    upperCabinet.add(makeBox([dx + (dx < 0 ? 0.22 : -0.22), -0.14, 0.22], [0.04, 0.14, 0.03], '#6a786c'));
  }
  cocinaNorthWall.add(upperCabinet);

  const spiceShelf = new THREE.Group();
  spiceShelf.position.set(5.62, 1.56, -2.14);
  spiceShelf.add(makeBox([0, 0, 0], [0.62, 0.06, 0.22], '#c28c68', true));
  spiceShelf.add(makeToon({ shape: 'disk', at: [-0.16, 0.11, 0], size: [0.11, 0.16, 0.11], color: '#e3a962', outline: true }));
  spiceShelf.add(makeToon({ shape: 'disk', at: [0.02, 0.12, 0], size: [0.12, 0.18, 0.12], color: '#c9725d', outline: true }));
  spiceShelf.add(makeToon({ shape: 'disk', at: [0.19, 0.09, 0], size: [0.1, 0.13, 0.1], color: '#7ea387', outline: true }));
  cocinaNorthWall.add(spiceShelf);
  cocinaGroup.add(cocinaNorthWall);

  // Kitchen counter + sink + stove
  const counterGroup = new THREE.Group();
  counterGroup.position.set(7.45, 0, -1.78);
  counterGroup.add(makeSoftContact([0, 0.008, 0.06], 4, 0.95));
  counterGroup.add(makeBox([0, 0.42, 0], [3.72, 0.79, 0.74], '#8eaa96', true));
  counterGroup.add(makeBox([0, 0.85, 0], [3.78, 0.1, 0.8], '#eedcc5', true));
  for (const cx of [-1.4, -0.68, 0.04, 1.44]) {
    counterGroup.add(makeBox([cx, 0.46, 0.375], [0.64, 0.58, 0.04], '#a8b9a3', true));
    counterGroup.add(makeBox([cx, 0.64, 0.41], [0.14, 0.032, 0.033], '#6a786c'));
  }

  const sinkGroup = new THREE.Group();
  sinkGroup.position.set(-0.7, 0, 0);
  sinkGroup.add(makeBox([0, 0.912, 0], [0.76, 0.026, 0.5], '#657d80', true));
  sinkGroup.add(makeBox([0, 0.92, 0], [0.6, 0.016, 0.36], '#a3b9ba'));
  sinkGroup.add(makeBox([0, 1.03, -0.19], [0.055, 0.24, 0.055], '#8ba0a4', true));
  sinkGroup.add(makeBox([0, 1.13, -0.11], [0.06, 0.055, 0.19], '#8ba0a4', true));
  counterGroup.add(sinkGroup);

  const stoveGroup = new THREE.Group();
  stoveGroup.position.set(0.74, 0, 0);
  stoveGroup.add(makeBox([0, 0.918, 0], [0.88, 0.048, 0.6], '#47505a', true));
  for (const bx of [-1, 1]) {
    for (const bz of [-1, 1]) {
      stoveGroup.add(
        makeToon({
          shape: 'ring',
          at: [bx * 0.2, 0.952, bz * 0.135],
          rotate: [-Math.PI / 2, 0, 0],
          size: [0.22, 0.22, 0.11],
          color: '#a4a6a1',
        })
      );
    }
  }
  stoveGroup.add(makeBox([0, 0.42, 0.38], [0.74, 0.52, 0.045], '#5c6670', true));
  stoveGroup.add(makeBox([0, 0.43, 0.41], [0.56, 0.32, 0.015], '#39414a'));
  stoveGroup.add(makeBox([0, 0.64, 0.425], [0.52, 0.036, 0.04], '#d4dce0'));
  stoveGroup.add(makeToon({ at: [-0.2, 1.03, -0.13], size: [0.2, 0.16, 0.2], color: '#d97553', outline: true }));
  stoveGroup.add(makeToon({ shape: 'ring', at: [-0.2, 1.12, -0.13], size: [0.16, 0.14, 0.06], color: '#47505a' }));
  counterGroup.add(stoveGroup);
  cocinaGroup.add(counterGroup);

  // Fridge
  const fridgeGroup = new THREE.Group();
  fridgeGroup.position.set(9.85, 0, -1.75);
  fridgeGroup.add(makeSoftContact([0, 0.008, 0.04], 1.02, 0.96));
  fridgeGroup.add(makeBox([0, 0.88, 0], [0.84, 1.76, 0.8], '#c8dce0', true));
  fridgeGroup.add(makeBox([0, 1.36, 0.41], [0.8, 0.66, 0.065], '#dce8e4', true));
  fridgeGroup.add(makeBox([0, 0.52, 0.41], [0.8, 0.9, 0.065], '#d5e4e2', true));
  fridgeGroup.add(makeBox([-0.29, 1.24, 0.46], [0.05, 0.2, 0.055], '#7c9494'));
  fridgeGroup.add(makeBox([-0.29, 0.78, 0.46], [0.05, 0.28, 0.055], '#7c9494'));
  cocinaGroup.add(fridgeGroup);

  // Dining table & 2 chairs
  const diningGroup = new THREE.Group();
  diningGroup.position.set(9.25, 0, 1.05);
  diningGroup.add(makeSoftContact([0, 0.008, 0], 1.45, 1.6));
  diningGroup.add(makeBox([0, 0.78, 0], [1.12, 0.098, 0.8], '#bb8d65', true));
  for (const tx of [-1, 1]) {
    for (const tz of [-1, 1]) {
      diningGroup.add(makeBox([tx * 0.43, 0.37, tz * 0.3], [0.085, 0.74, 0.085], '#866449', true));
    }
  }
  diningGroup.add(makeToon({ shape: 'disk', at: [0, 0.86, 0], size: [0.28, 0.08, 0.28], color: '#f0d9b8', outline: true }));
  diningGroup.add(makeToon({ at: [-0.04, 0.91, 0.02], size: [0.09, 0.085, 0.09], color: '#df7558' }));
  diningGroup.add(makeToon({ at: [0.05, 0.905, -0.03], size: [0.085, 0.085, 0.085], color: '#9cb66b' }));
  for (const cz of [-1, 1]) {
    const chair = new THREE.Group();
    chair.position.set(0, 0, cz * 0.59);
    chair.add(makeBox([0, 0.43, 0], [0.43, 0.075, 0.39], '#d0a17b', true));
    chair.add(makeBox([0, 0.62, cz * 0.15], [0.41, 0.42, 0.08], '#b78766', true));
    chair.add(makeBox([-0.16, 0.21, 0], [0.065, 0.42, 0.29], '#8b6b51'));
    chair.add(makeBox([0.16, 0.21, 0], [0.065, 0.42, 0.29], '#8b6b51'));
    diningGroup.add(chair);
  }
  cocinaGroup.add(diningGroup);

  // Pet bowl zone in Cocina
  const petBowlGroup = new THREE.Group();
  petBowlGroup.name = 'Plato de mascotas';
  petBowlGroup.position.set(DEFAULT_HOUSE_BOWL_POSITION.x, 0, DEFAULT_HOUSE_BOWL_POSITION.z);
  petBowlGroup.add(makeToon({ shape: 'disk', at: [0, 0.011, 0], size: [0.68, 0.012, 0.5], color: '#d7b48a', outline: true }));
  petBowlGroup.add(makeToon({ shape: 'disk', at: [0, 0.018, 0], size: [0.58, 0.006, 0.42], color: '#e6caa3' }));
  petBowlGroup.add(makeSoftContact([0, 0.006, 0], 0.76, 0.58));
  const foodBowl = new THREE.Group();
  foodBowl.position.set(-0.1, 0.02, 0);
  foodBowl.add(makeToon({ shape: 'disk', at: [0, 0.055, 0], size: [0.32, 0.11, 0.32], color: '#d97553', outline: true }));
  foodBowl.add(makeToon({ shape: 'disk', at: [0, 0.105, 0], size: [0.27, 0.028, 0.27], color: '#f6e7d4' }));
  foodBowl.add(makeToon({ at: [0, 0.115, 0], size: [0.21, 0.068, 0.21], color: '#8c5838', outline: true }));
  foodBowl.add(makeToon({ at: [-0.04, 0.135, 0.03], size: [0.05, 0.04, 0.05], color: '#a56c44' }));
  foodBowl.add(makeToon({ at: [0.045, 0.132, -0.02], size: [0.05, 0.04, 0.05], color: '#78492d' }));
  petBowlGroup.add(foodBowl);
  const waterBowl = new THREE.Group();
  waterBowl.position.set(0.17, 0.02, 0.04);
  waterBowl.add(makeToon({ shape: 'disk', at: [0, 0.045, 0], size: [0.23, 0.09, 0.23], color: '#689fa8', outline: true }));
  waterBowl.add(makeToon({ shape: 'disk', at: [0, 0.088, 0], size: [0.185, 0.018, 0.185], color: '#9fd5e3' }));
  petBowlGroup.add(waterBowl);
  cocinaGroup.add(petBowlGroup);
  root.add(cocinaGroup);

  // ── 8. Muro Cocina–Patio + Puerta patio de vidrio (bisagra) ──────────
  const patioDoorSpec = HOUSE_DOORS.patio;
  const cocinaPatioGroup = new THREE.Group();
  cocinaPatioGroup.name = 'Muro Cocina-Patio';

  const cocinaEastWallGroup = new THREE.Group();
  const xPatio = 10.5;
  cocinaEastWallGroup.add(makeToon({ shape: 'plank', at: [xPatio, wallH / 2, -1.54], size: [wallT, wallH, 1.62], color: WALL_KITCHEN }));
  cocinaEastWallGroup.add(makeBox([xPatio - 0.05, 0.075, -1.54], [0.06, 0.13, 1.56], TRIM));
  cocinaEastWallGroup.add(makeToon({ shape: 'plank', at: [xPatio, 2.585, -0.15], size: [wallT, 0.73, 1.16], color: WALL_KITCHEN }));
  cocinaEastWallGroup.add(makeToon({ shape: 'plank', at: [xPatio, wallH / 2, 0.555], size: [wallT, wallH, 0.25], color: WALL_KITCHEN }));
  cocinaEastWallGroup.add(makeToon({ shape: 'plank', at: [xPatio, 0.49, 1.28], size: [wallT, 0.98, 1.2], color: WALL_KITCHEN }));
  cocinaEastWallGroup.add(makeBox([xPatio - 0.05, 0.075, 1.28], [0.06, 0.13, 1.2], TRIM));
  cocinaEastWallGroup.add(makeToon({ shape: 'plank', at: [xPatio, 2.525, 1.28], size: [wallT, 0.85, 1.2], color: WALL_KITCHEN }));
  cocinaEastWallGroup.add(makeToon({ shape: 'plank', at: [xPatio, wallH / 2, 2.115], size: [wallT, wallH, 0.47], color: WALL_KITCHEN }));

  const kitchenPatioWindow = new THREE.Group();
  kitchenPatioWindow.position.set(xPatio, 1.54, 1.28);
  kitchenPatioWindow.add(makeBox([0, -0.56, 0], [0.22, 0.08, 1.28], TRIM, true));
  kitchenPatioWindow.add(makeBox([0, 0.56, 0], [0.2, 0.08, 1.26], TRIM, true));
  kitchenPatioWindow.add(makeBox([0, 0, -0.58], [0.18, 1.12, 0.07], TRIM, true));
  kitchenPatioWindow.add(makeBox([0, 0, 0.58], [0.18, 1.12, 0.07], TRIM, true));
  kitchenPatioWindow.add(makeBox([0, 0, 0], [0.06, 1.08, 0.045], TRIM));
  const kpGlass = new THREE.Mesh(sharedGeometry.plank, kitchenPatioGlassMat);
  kpGlass.scale.set(0.024, 1.04, 1.1);
  kitchenPatioWindow.add(kpGlass);
  cocinaEastWallGroup.add(kitchenPatioWindow);
  cocinaPatioGroup.add(cocinaEastWallGroup);

  const patioFrameGroup = new THREE.Group();
  patioFrameGroup.name = 'Marco puerta patio';
  patioFrameGroup.add(makeBox([xPatio, 1.07, -0.71], [wallT + 0.07, 2.14, 0.085], TRIM, true));
  patioFrameGroup.add(makeBox([xPatio, 1.07, 0.41], [wallT + 0.07, 2.14, 0.085], TRIM, true));
  patioFrameGroup.add(makeBox([xPatio, 2.195, -0.15], [wallT + 0.08, 0.11, 1.2], TRIM, true));
  patioFrameGroup.add(makeToon({ shape: 'plank', at: [xPatio, 0.008, -0.15], size: [0.18, 0.012, 1.04], color: '#9d7356' }));
  cocinaPatioGroup.add(patioFrameGroup);

  const patioDoorHinge = new THREE.Group();
  patioDoorHinge.name = 'Puerta patio (bisagra)';
  patioDoorHinge.position.set(...patioDoorSpec.hinge);
  patioDoorHinge.add(makeBox([0, patioDoorSpec.leafHeight / 2, 0.05], [0.065, patioDoorSpec.leafHeight, 0.095], TRIM, true));
  patioDoorHinge.add(makeBox([0, patioDoorSpec.leafHeight / 2, patioDoorSpec.leafWidth - 0.05], [0.065, patioDoorSpec.leafHeight, 0.095], TRIM, true));
  patioDoorHinge.add(makeBox([0, patioDoorSpec.leafHeight - 0.05, patioDoorSpec.leafWidth / 2], [0.065, 0.1, patioDoorSpec.leafWidth], TRIM, true));
  patioDoorHinge.add(makeBox([0, 0.16, patioDoorSpec.leafWidth / 2], [0.065, 0.32, patioDoorSpec.leafWidth], '#e7d6ba', true));
  patioDoorHinge.add(makeBox([0, 1.18, patioDoorSpec.leafWidth / 2], [0.045, 0.045, patioDoorSpec.leafWidth - 0.12], TRIM));
  const patioDoorGlass = new THREE.Mesh(sharedGeometry.plank, patioDoorGlassMat);
  patioDoorGlass.position.set(0, 1.16, patioDoorSpec.leafWidth / 2);
  patioDoorGlass.scale.set(0.022, 1.66, patioDoorSpec.leafWidth - 0.16);
  patioDoorHinge.add(patioDoorGlass);
  patioDoorHinge.add(makeToon({ at: [-0.06, 0.98, patioDoorSpec.leafWidth - 0.12], size: [0.055, 0.14, 0.045], color: '#e3b35c', outline: true }));
  patioDoorHinge.add(makeToon({ at: [0.06, 0.98, patioDoorSpec.leafWidth - 0.12], size: [0.055, 0.14, 0.045], color: '#e3b35c', outline: true }));
  cocinaPatioGroup.add(patioDoorHinge);
  root.add(cocinaPatioGroup);

  // ── 9. Habitación: Patio ─────────────────────────────────────────────
  const patioGroup = new THREE.Group();
  patioGroup.name = 'Habitación: Patio';
  patioGroup.add(makeToon({ shape: 'plank', at: [13.15, -0.055, 0], size: [5.42, 0.11, 5.14], color: '#a99c85' }));
  const patioFloorMesh = new THREE.Mesh(
    trackGeo(createPatioPaverFloorGeometry(10.55, 15.68, -2.42, 2.42)),
    vertexColorFloorMat
  );
  patioFloorMesh.name = 'Floor_Patio';
  patioGroup.add(patioFloorMesh);
  floorPickTargets.push(patioFloorMesh);

  // Grass strips
  const patioGrassEast = new THREE.Mesh(sharedGeometry.plank, patioGrassMat);
  patioGrassEast.position.set(15.22, 0.03, 0);
  patioGrassEast.scale.set(0.72, 0.06, 4.75);
  patioGroup.add(patioGrassEast);

  const patioGrassNorth = new THREE.Mesh(sharedGeometry.plank, patioGrassMat);
  patioGrassNorth.position.set(13.15, 0.03, -2.18);
  patioGrassNorth.scale.set(4.9, 0.06, 0.56);
  patioGroup.add(patioGrassNorth);

  // Perimeter barda
  const patioBardaGroup = new THREE.Group();
  patioBardaGroup.name = 'Barda del patio';
  patioBardaGroup.add(makeToon({ shape: 'plank', at: [15.78, 0.975, 0], size: [0.24, 1.95, 5.18], color: '#e5d1b4' }));
  patioBardaGroup.add(makeBox([15.78, 1.99, 0], [0.32, 0.11, 5.26], '#b86b4c', true));
  patioBardaGroup.add(makeToon({ shape: 'plank', at: [13.15, 0.975, -2.5], size: [5.44, 1.95, 0.24], color: '#e5d1b4' }));
  patioBardaGroup.add(makeBox([13.15, 1.99, -2.5], [5.52, 0.11, 0.32], '#b86b4c', true));
  patioBardaGroup.add(makeToon({ shape: 'plank', at: [13.15, 0.54, 2.5], size: [5.44, 1.08, 0.22], color: '#e5d1b4' }));
  patioBardaGroup.add(makeBox([13.15, 1.11, 2.5], [5.5, 0.09, 0.28], '#b86b4c', true));
  patioBardaGroup.add(makeBox([15.78, 0.68, 2.5], [0.34, 1.36, 0.34], '#dec6a5', true));
  patioBardaGroup.add(makeBox([15.78, 1.39, 2.5], [0.42, 0.1, 0.42], '#b86b4c', true));
  patioGroup.add(patioBardaGroup);

  // Pergola & bench
  const pergolaGroup = new THREE.Group();
  pergolaGroup.name = 'Pérgola y zona con sombra';
  const pergolaShadowMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.15, 1.95)),
    pergolaShadowMat
  );
  pergolaShadowMesh.position.set(13.8, 0.012, -1.28);
  pergolaShadowMesh.rotation.set(-Math.PI / 2, 0, 0);
  pergolaGroup.add(pergolaShadowMesh);

  for (const [px, pz] of [
    [12.35, -2.18],
    [15.22, -2.18],
    [12.35, -0.45],
    [15.22, -0.45],
  ] as [number, number][]) {
    pergolaGroup.add(makeBox([px, 1.19, pz], [0.14, 2.38, 0.14], '#8c6244', true));
  }
  pergolaGroup.add(makeBox([13.78, 2.38, -2.18], [3.18, 0.14, 0.16], '#9d6f4e', true));
  pergolaGroup.add(makeBox([13.78, 2.38, -0.45], [3.18, 0.14, 0.16], '#9d6f4e', true));
  for (const ox of [-1.35, -0.82, -0.28, 0.26, 0.8, 1.34]) {
    pergolaGroup.add(makeBox([13.78 + ox, 2.48, -1.32], [0.1, 0.08, 2.06], '#ad7e5a', true));
  }

  const benchGroup = new THREE.Group();
  benchGroup.position.set(13.45, 0, -1.85);
  benchGroup.add(makeSoftContact([0, 0.01, 0], 1.5, 0.62));
  benchGroup.add(makeBox([0, 0.42, 0], [1.38, 0.08, 0.46], '#b4835c', true));
  benchGroup.add(makeBox([0, 0.72, -0.2], [1.36, 0.34, 0.07], '#a3724d', true));
  benchGroup.add(makeBox([-0.56, 0.21, 0], [0.09, 0.42, 0.4], '#7a573e', true));
  benchGroup.add(makeBox([0.56, 0.21, 0], [0.09, 0.42, 0.4], '#7a573e', true));
  pergolaGroup.add(benchGroup);
  patioGroup.add(pergolaGroup);

  // Bird perch & birdhouse
  const birdPerchGroup = new THREE.Group();
  birdPerchGroup.name = 'Percha alta para pájaro';
  birdPerchGroup.position.set(15.36, 0, -0.88);
  birdPerchGroup.add(makeBox([0, 1.05, 0], [0.1, 2.1, 0.1], '#7e583e', true));
  birdPerchGroup.add(makeBox([-0.22, 2.12, 0], [0.56, 0.055, 0.055], '#b5835a', true));
  const birdhouse = new THREE.Group();
  birdhouse.position.set(0.08, 2.28, 0);
  birdhouse.add(makeBox([0, 0, 0], [0.32, 0.3, 0.28], '#d79b65', true));
  birdhouse.add(makeToon({ shape: 'cone', at: [0, 0.24, 0], size: [0.48, 0.22, 0.44], color: '#b65d41', outline: true }));
  birdhouse.add(makeToon({ shape: 'disk', at: [-0.165, 0.02, 0], rotate: [0, 0, Math.PI / 2], size: [0.1, 0.03, 0.1], color: '#3a2921' }));
  birdPerchGroup.add(birdhouse);
  patioGroup.add(birdPerchGroup);

  // Patio potted plants
  patioGroup.add(makePlant([15.16, 0.04, -1.9], 1.25, true));
  patioGroup.add(makePlant([15.14, 0.04, 1.68], 1.32, true));
  patioGroup.add(makePlant([11.18, 0.04, -2.06], 1.08, false));
  patioGroup.add(makePlant([11.22, 0.04, 1.98], 1.14, true));

  // Patio wall lantern
  const patioLantern = new THREE.Group();
  patioLantern.position.set(10.66, 1.88, -0.92);
  patioLantern.add(makeBox([0, 0, 0], [0.08, 0.16, 0.12], '#5d4c42', true));
  const patioLanternGlass = new THREE.Mesh(sharedGeometry.plank, patioLanternMat);
  patioLanternGlass.position.set(0.09, -0.02, 0);
  patioLanternGlass.scale.set(0.13, 0.18, 0.13);
  patioLantern.add(patioLanternGlass);
  patioGroup.add(patioLantern);
  root.add(patioGroup);

  // Helper to wrap a group with cloned owned materials for smooth opacity fading
  const makeFadingSection = (group: THREE.Group, initialOpacity: number): FadingSectionEntry => {
    const clonedMats: THREE.Material[] = [];
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (Array.isArray(mesh.material)) {
          const next = mesh.material.map((m) => trackMat(m.clone()));
          mesh.material = next;
          clonedMats.push(...next);
        } else if (mesh.material) {
          const next = trackMat(mesh.material.clone());
          mesh.material = next;
          clonedMats.push(next);
        }
      }
    });
    group.visible = initialOpacity > 0.025;
    return {
      group,
      materials: clonedMats,
      currentOpacity: initialOpacity,
      targetOpacity: initialOpacity,
    };
  };

  // ── 10. Fachada exterior frontal (fading) ────────────────────────────
  const southFacadeRaw = new THREE.Group();
  southFacadeRaw.name = 'Fachada exterior frontal';
  southFacadeRaw.add(makeToon({ shape: 'plank', at: [0, 1.475, 2.35], size: [5.54, 2.95, 0.16], color: WALL_EXTERIOR }));
  southFacadeRaw.add(makeToon({ shape: 'plank', at: [0, 0.16, 2.37], size: [5.58, 0.32, 0.18], color: '#b9a58d' }));

  const salaFrontWin = new THREE.Group();
  salaFrontWin.position.set(-0.35, 0, 2.43);
  salaFrontWin.add(makeHouseWindow(0, 0, true));
  salaFrontWin.add(makeBox([-0.95, 1.58, 0.06], [0.3, 1.12, 0.05], '#6b8e78', true));
  salaFrontWin.add(makeBox([0.95, 1.58, 0.06], [0.3, 1.12, 0.05], '#6b8e78', true));
  southFacadeRaw.add(salaFrontWin);

  southFacadeRaw.add(makeToon({ shape: 'plank', at: [3.9, 1.475, 1.85], size: [2.54, 2.95, 0.16], color: WALL_EXTERIOR }));
  southFacadeRaw.add(makeToon({ shape: 'plank', at: [3.9, 0.16, 1.87], size: [2.58, 0.32, 0.18], color: '#b9a58d' }));

  const frontDoor = new THREE.Group();
  frontDoor.name = 'Puerta principal';
  frontDoor.position.set(3.9, 1.05, 1.94);
  frontDoor.add(makeBox([0, 0, 0], [1.1, 2.12, 0.12], TRIM, true));
  frontDoor.add(makeBox([0, -0.02, 0.05], [0.94, 2, 0.08], '#9d5d45', true));
  frontDoor.add(makeBox([0, 0.42, 0.095], [0.64, 0.56, 0.02], '#b06b50', true));
  frontDoor.add(makeBox([0, -0.42, 0.095], [0.64, 0.66, 0.02], '#b06b50', true));
  frontDoor.add(makeToon({ at: [0.32, -0.04, 0.13], size: [0.08, 0.08, 0.07], color: '#e6ba62', outline: true }));
  southFacadeRaw.add(frontDoor);

  southFacadeRaw.add(makeBox([3.9, 0.06, 2.38], [1.82, 0.16, 0.92], '#c4b39b', true));
  const porchAwning = new THREE.Mesh(sharedGeometry.plank, getToonMaterial(ROOF_MAIN));
  porchAwning.position.set(3.9, 2.38, 2.32);
  porchAwning.rotation.set(0.32, 0, 0);
  porchAwning.scale.set(1.95, 0.1, 0.96);
  southFacadeRaw.add(porchAwning);

  const porchLantern = new THREE.Group();
  porchLantern.position.set(4.66, 1.82, 2);
  porchLantern.add(makeBox([0, 0, 0], [0.1, 0.16, 0.08], '#4e4038', true));
  const porchLanternGlass = new THREE.Mesh(
    sharedGeometry.plank,
    trackMat(
      new THREE.MeshToonMaterial({
        color: '#faf0d8',
        emissive: '#000000',
        emissiveIntensity: 0,
        gradientMap: toonGradient,
        toneMapped: false,
      })
    )
  );
  porchLanternGlass.position.set(0, -0.03, 0.08);
  porchLanternGlass.scale.set(0.14, 0.2, 0.14);
  porchLantern.add(porchLanternGlass);
  southFacadeRaw.add(porchLantern);

  southFacadeRaw.add(makeToon({ shape: 'plank', at: [7.8, 1.475, 2.35], size: [5.54, 2.95, 0.16], color: WALL_EXTERIOR }));
  southFacadeRaw.add(makeToon({ shape: 'plank', at: [7.8, 0.16, 2.37], size: [5.58, 0.32, 0.18], color: '#b9a58d' }));
  const cocinaFrontWin = new THREE.Group();
  cocinaFrontWin.position.set(7.75, 0, 2.43);
  cocinaFrontWin.add(makeHouseWindow(0, 0, true));
  cocinaFrontWin.add(makeBox([0, 0.86, 0.16], [1.56, 0.22, 0.26], '#b86b4c', true));
  for (const fx of [-0.45, 0, 0.45]) {
    cocinaFrontWin.add(makeToon({ shape: 'leafy', at: [fx, 1.02, 0.18], size: [0.26, 0.2, 0.2], color: '#6f9768' }));
  }
  southFacadeRaw.add(cocinaFrontWin);

  // Grab the cloned facade window & lantern materials after makeFadingSection clones them
  const facadeWindowGlassMeshes: Array<{ mesh: THREE.Mesh; dayStrip: THREE.Object3D }> = [];
  // Record index of front windows before cloning (last 2 entries of windowDynamicEntries)
  const frontWinEntries = windowDynamicEntries.splice(windowDynamicEntries.length - 2, 2);
  const southFacadeFader = makeFadingSection(southFacadeRaw, 0);
  // After cloning, find the cloned glass & porch lantern materials directly from the meshes
  const porchLanternClonedMat = porchLanternGlass.material as THREE.MeshToonMaterial;
  // Locate the 2 front windows' cloned glass materials
  for (const winParent of [salaFrontWin, cocinaFrontWin]) {
    const winGroup = winParent.children[0] as THREE.Group;
    const glassMesh = winGroup.children[1] as THREE.Mesh;
    const dayStrip = winGroup.children[2];
    facadeWindowGlassMeshes.push({ mesh: glassMesh, dayStrip });
  }
  // Keep unused frontWinEntries reference clean
  void frontWinEntries;
  root.add(southFacadeRaw);

  // ── 11. Techos por habitación (fading) ───────────────────────────────
  const buildPitchedRoof = (opts: {
    centerX: number;
    centerZ: number;
    width: number;
    depth: number;
    eaveY: number;
    ridgeHeight: number;
    ridgeAlong: 'x' | 'z';
    chimney?: boolean;
  }): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(opts.centerX, 0, opts.centerZ);
    const halfSpan = (opts.ridgeAlong === 'x' ? opts.depth : opts.width) / 2;
    const slopeAngle = Math.atan2(opts.ridgeHeight, halfSpan);
    const slopeLen = Math.hypot(halfSpan, opts.ridgeHeight) + 0.16;
    const midY = opts.eaveY + opts.ridgeHeight / 2;
    const gableGeo = trackGeo(createGableGeometry(halfSpan, opts.ridgeHeight));

    if (opts.ridgeAlong === 'x') {
      const slopeSouth = new THREE.Mesh(sharedGeometry.plank, getToonMaterial(ROOF_MAIN));
      slopeSouth.position.set(0, midY, halfSpan / 2);
      slopeSouth.rotation.set(slopeAngle, 0, 0);
      slopeSouth.scale.set(opts.width + 0.2, 0.11, slopeLen);
      g.add(slopeSouth);

      const slopeNorth = new THREE.Mesh(sharedGeometry.plank, getToonMaterial(ROOF_DARK));
      slopeNorth.position.set(0, midY, -halfSpan / 2);
      slopeNorth.rotation.set(-slopeAngle, 0, 0);
      slopeNorth.scale.set(opts.width + 0.2, 0.11, slopeLen);
      g.add(slopeNorth);

      g.add(makeBox([0, opts.eaveY + opts.ridgeHeight + 0.04, 0], [opts.width + 0.26, 0.12, 0.16], '#9d4c33', true));
      g.add(makeBox([0, opts.eaveY - 0.02, halfSpan + 0.04], [opts.width + 0.22, 0.12, 0.1], TRIM));
      g.add(makeBox([0, opts.eaveY - 0.02, -halfSpan - 0.04], [opts.width + 0.22, 0.12, 0.1], TRIM));

      const gableW = new THREE.Mesh(gableGeo, getToonMaterial(WALL_EXTERIOR));
      gableW.position.set(-opts.width / 2 + 0.06, opts.eaveY, 0);
      gableW.rotation.set(0, Math.PI / 2, 0);
      g.add(gableW);

      const gableE = new THREE.Mesh(gableGeo, getToonMaterial(WALL_EXTERIOR));
      gableE.position.set(opts.width / 2 - 0.06, opts.eaveY, 0);
      gableE.rotation.set(0, Math.PI / 2, 0);
      g.add(gableE);
    } else {
      const slopeEast = new THREE.Mesh(sharedGeometry.plank, getToonMaterial(ROOF_MAIN));
      slopeEast.position.set(halfSpan / 2, midY, 0);
      slopeEast.rotation.set(0, 0, -slopeAngle);
      slopeEast.scale.set(slopeLen, 0.11, opts.depth + 0.2);
      g.add(slopeEast);

      const slopeWest = new THREE.Mesh(sharedGeometry.plank, getToonMaterial(ROOF_DARK));
      slopeWest.position.set(-halfSpan / 2, midY, 0);
      slopeWest.rotation.set(0, 0, slopeAngle);
      slopeWest.scale.set(slopeLen, 0.11, opts.depth + 0.2);
      g.add(slopeWest);

      g.add(makeBox([0, opts.eaveY + opts.ridgeHeight + 0.04, 0], [0.16, 0.12, opts.depth + 0.26], '#9d4c33', true));
      g.add(makeBox([halfSpan + 0.04, opts.eaveY - 0.02, 0], [0.1, 0.12, opts.depth + 0.22], TRIM));
      g.add(makeBox([-halfSpan - 0.04, opts.eaveY - 0.02, 0], [0.1, 0.12, opts.depth + 0.22], TRIM));

      const gableN = new THREE.Mesh(gableGeo, getToonMaterial(WALL_EXTERIOR));
      gableN.position.set(0, opts.eaveY, -opts.depth / 2 + 0.06);
      g.add(gableN);

      const gableS = new THREE.Mesh(gableGeo, getToonMaterial(WALL_EXTERIOR));
      gableS.position.set(0, opts.eaveY, opts.depth / 2 - 0.06);
      g.add(gableS);
    }

    if (opts.chimney) {
      const chimneyGroup = new THREE.Group();
      chimneyGroup.position.set(1.15, opts.eaveY + 0.85, -0.65);
      chimneyGroup.add(makeBox([0, 0, 0], [0.48, 0.92, 0.48], '#b96d51', true));
      chimneyGroup.add(makeBox([0, 0.48, 0], [0.58, 0.1, 0.58], '#99523b', true));
      g.add(chimneyGroup);
    }

    return g;
  };

  const roofsContainer = new THREE.Group();
  roofsContainer.name = 'Techos por habitación';

  const roofSalaGroup = buildPitchedRoof({
    centerX: 0,
    centerZ: 0,
    width: 5.46,
    depth: 4.86,
    eaveY: 2.86,
    ridgeHeight: 1.06,
    ridgeAlong: 'x',
  });
  const roofPasilloGroup = buildPitchedRoof({
    centerX: 3.9,
    centerZ: 0.1,
    width: 2.48,
    depth: 3.62,
    eaveY: 2.86,
    ridgeHeight: 0.86,
    ridgeAlong: 'x',
  });
  const roofCocinaGroup = buildPitchedRoof({
    centerX: 7.8,
    centerZ: 0,
    width: 5.46,
    depth: 4.86,
    eaveY: 2.86,
    ridgeHeight: 1.06,
    ridgeAlong: 'x',
    chimney: true,
  });
  const roofDormitorioGroup = buildPitchedRoof({
    centerX: 3.8,
    centerZ: -3.6,
    width: 4.32,
    depth: 4.16,
    eaveY: 2.86,
    ridgeHeight: 1.06,
    ridgeAlong: 'z',
  });

  const roofFaders: Record<Exclude<HouseRoomId, 'patio'>, FadingSectionEntry> = {
    sala: makeFadingSection(roofSalaGroup, 0),
    pasillo: makeFadingSection(roofPasilloGroup, 0),
    cocina: makeFadingSection(roofCocinaGroup, 0),
    dormitorio: makeFadingSection(roofDormitorioGroup, 0),
  };

  roofsContainer.add(roofSalaGroup, roofPasilloGroup, roofCocinaGroup, roofDormitorioGroup);
  root.add(roofsContainer);

  const allFaders: FadingSectionEntry[] = [
    southFacadeFader,
    roofFaders.sala,
    roofFaders.pasillo,
    roofFaders.cocina,
    roofFaders.dormitorio,
  ];

  // Runtime animation state
  let bedroomDoorCurrent = 1;
  let bedroomDoorTarget = 1;
  let patioDoorCurrent = 1;
  let patioDoorTarget = 1;

  const applyFaderOpacity = (entry: FadingSectionEntry, next: number) => {
    entry.currentOpacity = next;
    const visible = next > 0.025;
    entry.group.visible = visible;
    if (visible) {
      const transparent = next < 0.985;
      for (const mat of entry.materials) {
        if ('opacity' in mat) {
          const m = mat as THREE.Material & { opacity: number };
          if (m.transparent !== transparent) {
            m.transparent = transparent;
            m.depthWrite = !transparent;
            m.needsUpdate = true;
          }
          m.opacity = next;
        }
      }
    }
  };

  const applyDoorAngles = () => {
    bedroomDoorHinge.rotation.y = THREE.MathUtils.lerp(
      bedroomDoorSpec.closedAngleY,
      bedroomDoorSpec.openAngleY,
      bedroomDoorCurrent
    );
    patioDoorHinge.rotation.y = THREE.MathUtils.lerp(
      patioDoorSpec.closedAngleY,
      patioDoorSpec.openAngleY,
      patioDoorCurrent
    );
  };

  const applyTimeOfDay = (isNight: boolean) => {
    exteriorGrassMat.color.set(isNight ? '#3a4a3f' : '#90a66b');
    exteriorWalkwayMat.color.set(isNight ? '#6d6962' : '#cfc1a9');
    patioGrassMat.color.set(isNight ? '#3d5540' : '#73985b');
    pergolaShadowMat.opacity = isNight ? 0.32 : 0.16;

    const kpColor = isNight ? '#7aa4c4' : '#c6e8ef';
    kitchenPatioGlassMat.color.set(kpColor);
    patioDoorGlassMat.color.set(kpColor);

    // Interior north windows (unlit at night)
    for (const entry of windowDynamicEntries) {
      const lit = isNight && entry.litAtNight;
      entry.glassMat.color.set(isNight ? (lit ? '#f6d48a' : '#314563') : '#a7cad2');
      entry.glassMat.emissive.set(lit ? '#f0b862' : '#000000');
      entry.glassMat.emissiveIntensity = lit ? 0.55 : 0;
      entry.dayStrip.visible = !isNight;
    }

    // Exterior south facade windows (warm lit at night)
    for (const entry of facadeWindowGlassMeshes) {
      const mat = entry.mesh.material as THREE.MeshToonMaterial;
      mat.color.set(isNight ? '#f6d48a' : '#a7cad2');
      mat.emissive.set(isNight ? '#f0b862' : '#000000');
      mat.emissiveIntensity = isNight ? 0.55 : 0;
      entry.dayStrip.visible = !isNight;
    }

    // Bedroom east window & warm night lamp
    bedroomWindowGlassMat.color.set(isNight ? '#f7cf7a' : '#a7cad2');
    bedroomWindowGlassMat.emissive.set(isNight ? '#f2b150' : '#000000');
    bedroomWindowGlassMat.emissiveIntensity = isNight ? 0.88 : 0;
    bedroomWindowGlassMat.transparent = !isNight;
    bedroomWindowGlassMat.opacity = isNight ? 0.88 : 0.42;
    bedroomWindowGlassMat.needsUpdate = true;

    bedroomLampShadeMat.color.set(isNight ? '#fff2c4' : '#cfc2b0');
    bedroomLampShadeMat.emissive.set(isNight ? '#ffbe5c' : '#000000');
    bedroomLampShadeMat.emissiveIntensity = isNight ? 1.2 : 0;
    bedroomLampLight.intensity = isNight ? 4.4 : 0;

    // Patio & porch lanterns
    patioLanternMat.color.set(isNight ? '#ffdfa0' : '#f7edd4');
    patioLanternMat.emissive.set(isNight ? '#f0b65c' : '#000000');
    patioLanternMat.emissiveIntensity = isNight ? 0.9 : 0;

    porchLanternClonedMat.color.set(isNight ? '#ffe19e' : '#faf0d8');
    porchLanternClonedMat.emissive.set(isNight ? '#f4b550' : '#000000');
    porchLanternClonedMat.emissiveIntensity = isNight ? 1.15 : 0;
  };

  const applyState = (state: HouseStageState, instant = false) => {
    const viewMode: 'exterior' | 'full' | 'room' = isHouseRoomView(state.viewId)
      ? 'room'
      : state.viewId;
    const activeRoom: HouseRoomId = isHouseRoomView(state.viewId) ? state.viewId : 'sala';
    const isolated = viewMode === 'room';

    const showSala = isHouseRoomVisible('sala', viewMode, activeRoom);
    const showPasillo = isHouseRoomVisible('pasillo', viewMode, activeRoom);
    const showDormitorio = isHouseRoomVisible('dormitorio', viewMode, activeRoom);
    const showCocina = isHouseRoomVisible('cocina', viewMode, activeRoom);
    const showPatio = isHouseRoomVisible('patio', viewMode, activeRoom);

    exteriorTerrainGroup.visible = !isolated;
    salaGroup.visible = showSala;
    pasilloGroup.visible = showPasillo;
    dormitorioGroup.visible = showDormitorio;
    cocinaGroup.visible = showCocina;
    patioGroup.visible = showPatio;

    salaWestWall.visible = isHouseWallVisible('sala-west', viewMode, activeRoom);
    salaNorthWall.visible = isHouseWallVisible('sala-north', viewMode, activeRoom);
    divSalaPasillo.group.visible = showSala || showPasillo;
    divSalaPasillo.wallGroup.visible = isHouseWallVisible(
      'divider-sala-pasillo',
      viewMode,
      activeRoom
    );

    pasilloDormGroup.visible = showPasillo || showDormitorio;
    pasilloNorthWallGroup.visible = isHouseWallVisible('pasillo-north', viewMode, activeRoom);
    dormWestWall.visible = isHouseWallVisible('dormitorio-west', viewMode, activeRoom);
    dormNorthWall.visible = isHouseWallVisible('dormitorio-north', viewMode, activeRoom);
    dormEastWall.visible = isHouseWallVisible('dormitorio-east', viewMode, activeRoom);

    divPasilloCocina.group.visible = showPasillo || showCocina;
    divPasilloCocina.wallGroup.visible = isHouseWallVisible(
      'divider-pasillo-cocina',
      viewMode,
      activeRoom
    );

    cocinaNorthWall.visible = isHouseWallVisible('cocina-north', viewMode, activeRoom);
    cocinaPatioGroup.visible = showCocina || showPatio;
    cocinaEastWallGroup.visible = isHouseWallVisible('cocina-east', viewMode, activeRoom);
    patioBardaGroup.visible = isHouseWallVisible('patio-barda', viewMode, activeRoom);

    // Roofs & South Facade targets
    if (!isolated) {
      const target = state.showRoof ? 1 : 0;
      southFacadeFader.targetOpacity = target;
      roofFaders.sala.targetOpacity = target;
      roofFaders.pasillo.targetOpacity = target;
      roofFaders.cocina.targetOpacity = target;
      roofFaders.dormitorio.targetOpacity = target;
    } else {
      // Keep south facade open in individual room views; toggle active room's roof cleanly
      southFacadeFader.targetOpacity = 0;
      roofFaders.sala.targetOpacity = state.showRoof && activeRoom === 'sala' ? 1 : 0;
      roofFaders.pasillo.targetOpacity = state.showRoof && activeRoom === 'pasillo' ? 1 : 0;
      roofFaders.cocina.targetOpacity =
        state.showRoof && (activeRoom === 'cocina' || activeRoom === 'patio') ? 1 : 0;
      roofFaders.dormitorio.targetOpacity = state.showRoof && activeRoom === 'dormitorio' ? 1 : 0;
    }

    bedroomDoorTarget = state.doors.bedroom ? 1 : 0;
    patioDoorTarget = state.doors.patio ? 1 : 0;

    applyTimeOfDay(state.isNight);

    if (instant) {
      bedroomDoorCurrent = bedroomDoorTarget;
      patioDoorCurrent = patioDoorTarget;
      applyDoorAngles();
      for (const fader of allFaders) {
        applyFaderOpacity(fader, fader.targetOpacity);
      }
    }
  };

  const step = (dt: number, isSoftwareGl: boolean): boolean => {
    let animating = false;
    const clampedDt = Math.min(dt, 0.1);
    const doorLambda = isSoftwareGl ? 24 : 11;
    const fadeLambda = isSoftwareGl ? 24 : 10;

    if (Math.abs(bedroomDoorTarget - bedroomDoorCurrent) > 0.005) {
      bedroomDoorCurrent = isSoftwareGl
        ? bedroomDoorTarget
        : THREE.MathUtils.damp(bedroomDoorCurrent, bedroomDoorTarget, doorLambda, clampedDt);
      if (Math.abs(bedroomDoorTarget - bedroomDoorCurrent) <= 0.005) {
        bedroomDoorCurrent = bedroomDoorTarget;
      } else {
        animating = true;
      }
    }

    if (Math.abs(patioDoorTarget - patioDoorCurrent) > 0.005) {
      patioDoorCurrent = isSoftwareGl
        ? patioDoorTarget
        : THREE.MathUtils.damp(patioDoorCurrent, patioDoorTarget, doorLambda, clampedDt);
      if (Math.abs(patioDoorTarget - patioDoorCurrent) <= 0.005) {
        patioDoorCurrent = patioDoorTarget;
      } else {
        animating = true;
      }
    }
    applyDoorAngles();

    for (const fader of allFaders) {
      if (Math.abs(fader.targetOpacity - fader.currentOpacity) > 0.015) {
        const next = isSoftwareGl
          ? fader.targetOpacity
          : THREE.MathUtils.damp(fader.currentOpacity, fader.targetOpacity, fadeLambda, clampedDt);
        const settled = Math.abs(fader.targetOpacity - next) <= 0.015;
        applyFaderOpacity(fader, settled ? fader.targetOpacity : next);
        if (!settled) animating = true;
      }
    }

    return animating;
  };

  // Initialize default open state
  applyState(
    {
      viewId: 'full',
      showRoof: false,
      doors: { bedroom: true, patio: true },
      isNight: false,
    },
    true
  );

  const dispose = () => {
    for (const geo of ownedGeometries) geo.dispose();
    for (const mat of ownedMaterials) mat.dispose();
    for (const tex of ownedTextures) tex.dispose();
    ownedGeometries.length = 0;
    ownedMaterials.length = 0;
    ownedTextures.length = 0;
    palette.clear();
  };

  return {
    group: root,
    floorPickTargets,
    applyState,
    step,
    dispose,
  };
}
