import * as THREE from 'three';

export type Vec3 = [number, number, number];
export type ColorInput = string | Vec3;

export const TRAIN_PALETTE: Record<string, string> = {
  grass: '#9db29d', grass2: '#a6b99f', grass3: '#92aa91', grass4: '#8ba391',
  meadow: '#aabca0', moss: '#89a189', earth: '#97a38c', earthDark: '#858f7c',
  shade: '#738976', railShade: '#6c6247',
  rock: '#8b9288', rockLight: '#a1a79d', rockDark: '#6f7770', rockMoss: '#7e8d7c',
  ballast: '#646566', ballastSide: '#51514b', ballastStone: '#898985', ballastDark: '#494b50',
  dirt: '#766b5a', oilTrack: '#5e5b53',
  sleeper: '#745b4a', sleeperLight: '#866b57', sleeperDark: '#5c473a', sleeperWarm: '#7e614c', sleeperAged: '#6a574b',
  rail: '#c4d0cf', railSide: '#435459', railFoot: '#594e47', tiePlate: '#3a4347',
  dark: '#22353d', dark2: '#334850', darkRecess: '#17262d',
  steel: '#566d73', steelLight: '#8ca0a5', steelDark: '#3c5056', wornSteel: '#a0a59a',
  blue: '#16788e', blueLight: '#2c9cb0', blueDark: '#14586c', blueRoof: '#316e7e', blueEdge: '#1b4e5d',
  window: '#163a52', windowGlint: '#6ea3b1', cream: '#f3d89a', stripe: '#e6c889', gold: '#dda95c', brass: '#e8be72',
  couple: '#394446', hose: '#232b2e',
  orange: '#935a3b', orangeLight: '#aa7457', orangeDark: '#72432f', orangeWarm: '#9c6141',
  roof: '#3d5a62', roofLight: '#69848c', roofDark: '#2d444b',
  wheel: '#293b42', rim: '#889c9e',
  trunk: '#6d5b49', trunkDark: '#584839',
  pine: '#2f685a', pineLight: '#3f7d69', pineDark: '#25554b',
  tree: '#3e7964', treeLight: '#579072', treeDark: '#316658', treeWarm: '#69986d',
  bush: '#5b7e5c', bushLight: '#709168', bushDark: '#45674e', tuft: '#6c8256', tuftLight: '#859862',
  sierraBase: '#6c6247', sierraHill: '#737350', sierraHollow: '#46523d',
  ocoxal: '#7f5b37', ocoxalLight: '#9a7144', ocoxalCopper: '#8e5d36', hojarasca: '#73563a', leafDry: '#8f6a42', tierraFria: '#65523b',
  mossRich: '#455f34', mossLog: '#4c6638', mossVelvet: '#38512c', stumpTop: '#9c7e58', stumpHeart: '#b3946c',
  pineFloor: '#5d6a45', dampSoil: '#4e5842', clover: '#607443', dryGrass: '#7c7e4b', pebble: '#6d7371',
  basalt: '#5a6061', basaltDark: '#3d4244', basaltLight: '#7c8280', basaltMoss: '#49643d',
  deadWood: '#6e5c4c', deadWoodDark: '#4c3f34', dryTwig: '#765d42', pineCone: '#5c3e2b',
  ocoteBark: '#70523b', ocoteBarkDark: '#493529', ocoteBarkPlate: '#977458', ocoteDark: '#253925', ocoteMid: '#3c5434', ocoteLight: '#68764a',
  encinoBark: '#5c3d28', encinoBarkDark: '#392519', encinoBarkLight: '#7a5337', encinoDark: '#233b25', encinoOlive: '#466734', encinoGreyGreen: '#5d7d40', encinoOchre: '#869c46',
  oyamelBark: '#483528', oyamelDark: '#1b3126', oyamelMid: '#2b4735', oyamelLight: '#4c6d45',
  aileBark: '#68523d', aileBarkDark: '#493829', aileLeaf: '#4c6e38', aileLeafLight: '#759247', aileShade: '#2c462e',
  zacatonStraw: '#b3a059', zacatonDry: '#91854a', zacatonTan: '#797043',
  maguey: '#517363', magueyLight: '#688a78',
  shrubDark: '#1e3523', shrubOlive: '#36552f', shrubSage: '#59783e',
  spruceDark: '#1b3126', spruce: '#2b4735', spruceLight: '#4c6d45',
  oliveLeaf: '#496935', oliveLight: '#6a8742', amberLeaf: '#958247',
  fern: '#324e2d', fernLight: '#567045', fernDark: '#233b24',
  postWood: '#695c4e', rustMetal: '#6d4c3e', milestoneStone: '#969891',
  woodFloor1: '#8a6346', woodFloor2: '#7b573d', woodFloor3: '#966f4f', woodFloorDark: '#664731', woodGap: '#291c14',
  wallIntLower: '#8e593e', wallIntLowerAlt: '#7c4d36', wallIntUpper: '#4e5e64', wallIntUpperAlt: '#44545a',
  wallBeam: '#314148', wallRivet: '#7a8f94', ceilPanel: '#4c6068', ceilPanelAlt: '#42555d', ceilBeam: '#26363e',
  crateWood: '#a87d52', crateWoodLight: '#bd9263', crateWoodDark: '#7f5b3a', crateTrim: '#694a2f',
  shelfMetal: '#4c5f66', shelfDeck: '#60737a', barrelTeal: '#2e626d', barrelRust: '#8e533c', barrelRim: '#687b80',
  lampGlow: '#ffe4a8', lampShade: '#233b43', panelGreen: '#58c28c', panelAmber: '#ebb45a', panelRed: '#d06552',
  tarpOlive: '#556d57', metalCan: '#9da8a4',
  gangwayFloor: '#3b4a50', gangwayRubber: '#243036', cabWallLower: '#1d5869', cabWallUpper: '#51666e',
  cabDeck: '#33434a', cabConsole: '#293940', cabConsoleTop: '#3a4e57', seatLeather: '#754d3b',
  burlap: '#8f7858', burlapDark: '#6d593f', burlapLight: '#a68f6c', twine: '#c8ae7d', charcoal: '#1e2224',
  ironRust: '#59453c', ironDark: '#2b363b', weldSeam: '#727f82', emberGlow: '#d96b27',
  bone: '#d8ccb6', boneShade: '#a89c86', workCloth: '#344954', workClothDust: '#57656b', bootDark: '#2e241d',
  bookCover: '#5c3b28', bookPage: '#dfd2b6',
};

export const SURFACE = {
  ground: 1,
  bark: 2,
  stone: 3,
  ballast: 4,
  wood: 5,
  sleeper: 6,
  steel: 7,
  paint: 8,
  leaf: 9,
  cloth: 10,
  ocoteBark: 11,
  needle: 12,
  ocoxal: 13,
  moss: 14,
  stumpRing: 15,
  frondOak: 16,
  frondPine: 17,
  frondOyamel: 18,
  frondShrub: 19,
  frondGrass: 20,
  frondFlower: 21,
  frondFern: 22,
  frondCrown: 23,
  wagonPlank: 24,
  railHead: 25,
} as const;

export const SURFACE_BY_COLOR: Record<string, number> = (() => {
  const map: Record<string, number> = Object.create(null);
  const groups: [keyof typeof SURFACE, string][] = [
    ['bark', 'trunk trunkDark encinoBark encinoBarkDark encinoBarkLight oyamelBark aileBark aileBarkDark deadWood deadWoodDark dryTwig postWood pineCone'],
    ['ocoteBark', 'ocoteBark ocoteBarkDark ocoteBarkPlate'],
    ['stone', 'rock rockLight rockDark rockMoss pebble basalt basaltDark basaltLight milestoneStone'],
    ['ground', 'railShade'],
    ['ballast', 'ballast ballastSide ballastStone ballastDark dirt oilTrack'],
    ['wagonPlank', 'orange orangeLight orangeDark orangeWarm'],
    ['railHead', 'rail'],
    ['wood', 'woodFloor1 woodFloor2 woodFloor3 woodFloorDark wallIntLower wallIntLowerAlt crateWood crateWoodLight crateWoodDark crateTrim'],
    ['stumpRing', 'stumpTop stumpHeart'],
    ['sleeper', 'sleeper sleeperLight sleeperDark sleeperWarm sleeperAged'],
    ['steel', 'dark dark2 darkRecess steel steelLight steelDark wornSteel railSide railFoot tiePlate couple wheel rim wallBeam wallRivet ceilBeam shelfMetal shelfDeck barrelRim gangwayFloor cabDeck cabConsole cabConsoleTop metalCan ironRust ironDark weldSeam rustMetal'],
    ['paint', 'blue blueLight blueDark blueRoof blueEdge roof roofLight roofDark wallIntUpper wallIntUpperAlt ceilPanel ceilPanelAlt barrelTeal barrelRust cabWallLower cabWallUpper'],
    ['leaf', 'tree treeLight treeDark treeWarm bush bushLight bushDark encinoDark encinoOlive encinoGreyGreen encinoOchre aileLeaf aileLeafLight aileShade shrubDark shrubOlive shrubSage oliveLeaf oliveLight amberLeaf fern fernLight fernDark'],
    ['needle', 'pine pineLight pineDark ocoteDark ocoteMid ocoteLight oyamelDark oyamelMid oyamelLight spruceDark spruce spruceLight'],
    ['ocoxal', 'ocoxal ocoxalLight ocoxalCopper hojarasca leafDry'],
    ['moss', 'mossRich mossLog mossVelvet basaltMoss'],
    ['cloth', 'burlap burlapDark burlapLight tarpOlive'],
  ];
  for (const [material, colors] of groups) {
    const id = SURFACE[material];
    for (const name of colors.split(' ')) {
      map[name] = id;
    }
  }
  return map;
})();

const rgbCache: Record<string, Vec3> = {};

export function rgb(c: ColorInput): Vec3 {
  if (Array.isArray(c)) return c;
  if (rgbCache[c]) return rgbCache[c];
  const hex = (TRAIN_PALETTE[c] || c || '#ffffff').replace('#', '');
  const out: Vec3 = [
    parseInt(hex.slice(0, 2), 16) / 255,
    parseInt(hex.slice(2, 4), 16) / 255,
    parseInt(hex.slice(4, 6), 16) / 255,
  ];
  rgbCache[c] = out;
  return out;
}

export function scaleRgb(c: ColorInput, f: number): Vec3 {
  const q = rgb(c);
  return [Math.min(1, q[0] * f), Math.min(1, q[1] * f), Math.min(1, q[2] * f)];
}

export function lerpColRgb(cA: ColorInput, cB: ColorInput, t: number): Vec3 {
  const a = rgb(cA);
  const b = rgb(cB);
  const u = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}

export function clampNum(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function smoothstepJs(e0: number, e1: number, x: number): number {
  const t = clampNum((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function cross3(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function norm3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

export function seededRand(seed: number, index: number): number {
  const v = Math.sin((seed + 1) * 83.791 + (index + 1) * 173.113) * 43758.5453123;
  return v - Math.floor(v);
}

/**
 * Accumulator that writes the exact 10-float vertex layout of El Último Tren
 * (position[3], normal[3], color[3], spec[1]) and converts it cleanly to a Three.js BufferGeometry.
 */
export class TrainMeshBuilder {
  readonly data: number[] = [];

  pushVert(p: Vec3, n: Vec3, c: Vec3, spec: number): void {
    this.data.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], spec);
  }

  tri(a: Vec3, b: Vec3, c: Vec3, color: ColorInput, spec = 0): void {
    const n = norm3(cross3(sub3(b, a), sub3(c, a)));
    const q = rgb(color);
    let s = spec;
    if (typeof color === 'string') {
      s += (SURFACE_BY_COLOR[color] || 0) * 4;
    }
    this.data.push(
      a[0], a[1], a[2], n[0], n[1], n[2], q[0], q[1], q[2], s,
      b[0], b[1], b[2], n[0], n[1], n[2], q[0], q[1], q[2], s,
      c[0], c[1], c[2], n[0], n[1], n[2], q[0], q[1], q[2], s
    );
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: ColorInput, spec = 0): void {
    this.tri(a, b, c, color, spec);
    this.tri(a, c, d, color, spec);
  }

  triVC(a: Vec3, b: Vec3, c: Vec3, colA: ColorInput, colB: ColorInput, colC: ColorInput, spec = 0.025, material = 0): void {
    const s = spec + material * 4;
    const n = norm3(cross3(sub3(b, a), sub3(c, a)));
    const qa = rgb(colA);
    const qb = rgb(colB);
    const qc = rgb(colC);
    this.data.push(
      a[0], a[1], a[2], n[0], n[1], n[2], qa[0], qa[1], qa[2], s,
      b[0], b[1], b[2], n[0], n[1], n[2], qb[0], qb[1], qb[2], s,
      c[0], c[1], c[2], n[0], n[1], n[2], qc[0], qc[1], qc[2], s
    );
  }

  quadVC(
    a: Vec3,
    b: Vec3,
    c: Vec3,
    d: Vec3,
    cA: ColorInput,
    cB: ColorInput,
    cC: ColorInput,
    cD: ColorInput,
    spec = 0.025,
    material = 0
  ): void {
    this.triVC(a, b, c, cA, cB, cC, spec, material);
    this.triVC(a, c, d, cA, cC, cD, spec, material);
  }

  triVCN(
    a: Vec3,
    b: Vec3,
    c: Vec3,
    nA: Vec3,
    nB: Vec3,
    nC: Vec3,
    colA: ColorInput,
    colB: ColorInput,
    colC: ColorInput,
    spec = 0.025,
    material = 0
  ): void {
    const s = spec + material * 4;
    const qa = rgb(colA);
    const qb = rgb(colB);
    const qc = rgb(colC);
    this.data.push(
      a[0], a[1], a[2], nA[0], nA[1], nA[2], qa[0], qa[1], qa[2], s,
      b[0], b[1], b[2], nB[0], nB[1], nB[2], qb[0], qb[1], qb[2], s,
      c[0], c[1], c[2], nC[0], nC[1], nC[2], qc[0], qc[1], qc[2], s
    );
  }

  quadVCN(
    a: Vec3,
    b: Vec3,
    c: Vec3,
    d: Vec3,
    nA: Vec3,
    nB: Vec3,
    nC: Vec3,
    nD: Vec3,
    cA: ColorInput,
    cB: ColorInput,
    cC: ColorInput,
    cD: ColorInput,
    spec = 0.025,
    material = 0
  ): void {
    this.triVCN(a, b, c, nA, nB, nC, cA, cB, cC, spec, material);
    this.triVCN(a, c, d, nA, nC, nD, cA, cC, cD, spec, material);
  }

  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: ColorInput,
    top: ColorInput | null = null,
    front: ColorInput | null = null,
    spec = 0,
    skipBottom = false
  ): void {
    const x0 = x - w / 2;
    const x1 = x + w / 2;
    const y0 = y - h / 2;
    const y1 = y + h / 2;
    const z0 = z - d / 2;
    const z1 = z + d / 2;
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top || color, spec);
    if (!skipBottom) {
      this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], color, spec * 0.5);
    }
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], front || color, spec);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], color, spec);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], color, spec);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], color, spec);
  }

  trapStripX(
    x: number,
    yBottom: number,
    yTop: number,
    len: number,
    wBottom: number,
    wTop: number,
    topCol: ColorInput,
    sideCol: ColorInput,
    spec = 0
  ): void {
    const x0 = x - len / 2;
    const x1 = x + len / 2;
    const zb0 = -wBottom / 2;
    const zb1 = wBottom / 2;
    const zt0 = -wTop / 2;
    const zt1 = wTop / 2;
    this.quad([x0, yTop, zt1], [x1, yTop, zt1], [x1, yTop, zt0], [x0, yTop, zt0], topCol, spec);
    this.quad([x0, yBottom, zb1], [x1, yBottom, zb1], [x1, yTop, zt1], [x0, yTop, zt1], sideCol, spec * 0.5);
    this.quad([x1, yBottom, zb0], [x0, yBottom, zb0], [x0, yTop, zt0], [x1, yTop, zt0], sideCol, spec * 0.5);
  }

  prism(profile: [number, number][], z0: number, z1: number, color: ColorInput, spec = 0): void {
    for (let i = 1; i < profile.length - 1; i++) {
      this.tri([profile[0][0], profile[0][1], z1], [profile[i][0], profile[i][1], z1], [profile[i + 1][0], profile[i + 1][1], z1], color, spec);
      this.tri([profile[0][0], profile[0][1], z0], [profile[i + 1][0], profile[i + 1][1], z0], [profile[i][0], profile[i][1], z0], color, spec);
    }
    for (let i = 0; i < profile.length; i++) {
      const p = profile[i];
      const q = profile[(i + 1) % profile.length];
      this.quad([p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1], i % 3 === 0 ? 'blueDark' : color, spec);
    }
  }

  cylinder(
    x: number,
    y: number,
    z: number,
    r: number,
    len: number,
    axis: 'x' | 'y' | 'z',
    color: ColorInput,
    n = 10,
    spec = 0,
    rTop: number | null = null,
    skipCapA = false,
    skipCapB = false
  ): void {
    const rt = rTop === null ? r : rTop;
    const p1: Vec3[] = [];
    const p2: Vec3[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n;
      const c = Math.cos(a);
      const s = Math.sin(a);
      if (axis === 'y') {
        p1.push([x + c * r, y - len / 2, z + s * r]);
        p2.push([x + c * rt, y + len / 2, z + s * rt]);
      } else if (axis === 'z') {
        p1.push([x + c * r, y + s * r, z - len / 2]);
        p2.push([x + c * rt, y + s * rt, z + len / 2]);
      } else {
        p1.push([x - len / 2, y + c * r, z + s * r]);
        p2.push([x + len / 2, y + c * rt, z + s * rt]);
      }
    }
    const aa: Vec3 = axis === 'y' ? [x, y - len / 2, z] : axis === 'z' ? [x, y, z - len / 2] : [x - len / 2, y, z];
    const bb: Vec3 = axis === 'y' ? [x, y + len / 2, z] : axis === 'z' ? [x, y, z + len / 2] : [x + len / 2, y, z];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.quad(p1[i], p1[j], p2[j], p2[i], color, spec);
      if (!skipCapA && r > 0.001) this.tri(aa, p1[j], p1[i], color, spec * 0.6);
      if (!skipCapB && rt > 0.001) this.tri(bb, p2[i], p2[j], color, spec);
    }
  }

  sphere(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    color: ColorInput,
    rings = 4,
    segs = 7,
    spec = 0
  ): void {
    const pt = (q: number, v: number): Vec3 => [
      x + rx * Math.cos(q) * Math.cos(v),
      y + ry * Math.sin(q),
      z + rz * Math.cos(q) * Math.sin(v),
    ];
    for (let i = 0; i < rings; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / rings;
      const b = -Math.PI / 2 + ((i + 1) * Math.PI) / rings;
      for (let j = 0; j < segs; j++) {
        const t = (j * 2 * Math.PI) / segs;
        const u = ((j + 1) * 2 * Math.PI) / segs;
        this.quad(pt(a, t), pt(a, u), pt(b, u), pt(b, t), color, spec);
      }
    }
  }

  ferLoft(
    rings: number[][],
    sides: number,
    material: ColorInput | ((row: number, side: number) => ColorInput)
  ): void {
    const loop: Vec3[][] = rings.map(([y, front, width, x = 0, back = front]) =>
      Array.from({ length: sides }, (_, i) => {
        const a = (i * Math.PI * 2) / sides;
        const c = Math.cos(a);
        return [x + c * (c >= 0 ? front : back), y, Math.sin(a) * width] as Vec3;
      })
    );
    const pick = typeof material === 'function' ? material : () => material;
    const top = loop.length - 1;
    const bottomCenter: Vec3 = [rings[0][3] || 0, rings[0][0], 0];
    const topCenter: Vec3 = [rings[top][3] || 0, rings[top][0], 0];
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      this.tri(bottomCenter, loop[0][i], loop[0][next], pick(0, i));
      for (let row = 0; row < top; row++) {
        this.quad(loop[row][i], loop[row + 1][i], loop[row + 1][next], loop[row][next], pick(row, i));
      }
      this.tri(topCenter, loop[top][next], loop[top][i], pick(top - 1, i));
    }
  }

  toBufferGeometry(): THREE.BufferGeometry {
    const count = this.data.length / 10;
    const positions = new Float32Array(count * 3);
    const normals = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const specs = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const o = i * 10;
      const o3 = i * 3;
      positions[o3] = this.data[o];
      positions[o3 + 1] = this.data[o + 1];
      positions[o3 + 2] = this.data[o + 2];
      normals[o3] = this.data[o + 3];
      normals[o3 + 1] = this.data[o + 4];
      normals[o3 + 2] = this.data[o + 5];
      colors[o3] = this.data[o + 6];
      colors[o3 + 1] = this.data[o + 7];
      colors[o3 + 2] = this.data[o + 8];
      specs[i] = this.data[o + 9];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSpec', new THREE.BufferAttribute(specs, 1));
    geo.computeBoundingSphere();
    return geo;
  }
}
