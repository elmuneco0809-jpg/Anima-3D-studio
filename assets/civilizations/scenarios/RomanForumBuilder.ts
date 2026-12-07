import * as THREE from 'three';
import { getCivilizationTextures } from '../civilizationTextures';
import type { RomanForumCameraId } from '../civilizationTypes';

export const ROMAN_FORUM_CAMERAS: readonly {
  id: RomanForumCameraId;
  label: string;
  shortLabel: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}[] = [
  { id: 'general', label: 'Vista general', shortLabel: 'General', position: [12.8, 7.2, 15.2], target: [0, 2.0, -0.5], fov: 44 },
  { id: 'rostra', label: 'Tribuna Rostra', shortLabel: 'Rostra', position: [3.2, 2.6, 6.4], target: [-0.8, 1.7, 0.2], fov: 40 },
  { id: 'templo', label: 'Templo Clásico', shortLabel: 'Templo', position: [4.8, 3.8, 7.6], target: [0, 2.8, -5.8], fov: 42 },
  { id: 'arco', label: 'Arco de Triunfo', shortLabel: 'Arco', position: [-9.2, 3.6, 5.2], target: [-6.4, 2.4, 0.2], fov: 42 },
  { id: 'formacion', label: 'Plaza de formación', shortLabel: 'Plaza', position: [0.4, 4.4, 11.2], target: [0, 1.3, 1.4], fov: 44 },
];

export interface RomanForumHandle {
  group: THREE.Group;
  update: (timeSec: number) => void;
  dispose: () => void;
}

/**
 * Independent Classical Western Roman Forum Scenario:
 * Cream travertine marble aesthetic with Corinthian Temple, Rostra speaker dais,
 * Triumphal Arch, Curia senate hall, cobblestone plaza, and cypress hills.
 */
export function createRomanForumScene(castShadow = true): RomanForumHandle {
  const tex = getCivilizationTextures();
  const group = new THREE.Group();
  group.name = 'RomanForumStage';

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

  const marbleMat = tMat(new THREE.MeshStandardMaterial({ color: '#efe7d6', map: tex.travertineMarble, roughness: 0.62, metalness: 0.06 }));
  const warmStoneMat = tMat(new THREE.MeshStandardMaterial({ color: '#ddd1bc', roughness: 0.78, metalness: 0.04 }));
  const cobbleMat = tMat(new THREE.MeshStandardMaterial({ color: '#aca292', map: tex.cobblestone, roughness: 0.86, metalness: 0.03 }));
  const terracottaMat = tMat(new THREE.MeshStandardMaterial({ color: '#b45339', roughness: 0.72, metalness: 0.04 }));
  const bronzeMat = tMat(new THREE.MeshStandardMaterial({ color: '#c4983c', roughness: 0.34, metalness: 0.78 }));
  const spqrRedMat = tMat(new THREE.MeshStandardMaterial({ color: '#9c2020', roughness: 0.78, metalness: 0.05 }));
  const hillMat = tMat(new THREE.MeshStandardMaterial({ color: '#849664', roughness: 0.92, metalness: 0.02 }));
  const cypressMat = tMat(new THREE.MeshStandardMaterial({ color: '#2f4e2d', roughness: 0.86, metalness: 0.02 }));
  const waterMat = tMat(new THREE.MeshStandardMaterial({ color: '#33849c', roughness: 0.25, metalness: 0.14 }));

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

  // Cobblestone Forum Plaza + Palatine Hills horizon
  const ground = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(28, 28, 0.24, 32)), hillMat);
  ground.position.set(0, -0.14, 0);
  ground.receiveShadow = true;
  group.add(ground);

  const plaza = new THREE.Mesh(tGeo(new THREE.BoxGeometry(20, 0.08, 19)), cobbleMat);
  plaza.position.set(0, 0.02, 0.2);
  plaza.receiveShadow = true;
  group.add(plaza);

  for (const [hx, hz, r, h] of [
    [-19, -15, 8.5, 4.2],
    [18, -16, 9.2, 4.6],
    [0, -22, 11.5, 5.0],
  ]) {
    const hill = new THREE.Mesh(tGeo(new THREE.ConeGeometry(r, h, 9)), hillMat);
    hill.position.set(hx, h * 0.44 - 0.2, hz);
    hill.receiveShadow = true;
    group.add(hill);
  }

  // ── 1. Temple of Saturn / Capitoline Temple (North / -Z) ──────────────────
  const temple = new THREE.Group();
  temple.position.set(0, 0, -6.2);
  group.add(temple);

  addBox(temple, 9.2, 0.95, 7.6, 0, 0.48, 0, marbleMat);
  // Front marble steps
  for (let s = 0; s < 4; s++) {
    addBox(temple, 7.2, 0.24, 0.52, 0, 0.12 + s * 0.24, 4.05 + (3 - s) * 0.42, warmStoneMat);
  }
  // Cella sanctuary
  addBox(temple, 6.2, 3.7, 4.4, 0, 2.8, -1.2, marbleMat);
  // 6 Pronaos Corinthian Columns
  for (const cx of [-3.5, -2.1, -0.7, 0.7, 2.1, 3.5]) {
    const base = addBox(temple, 0.64, 0.22, 0.64, cx, 1.06, 2.9, warmStoneMat);
    void base;
    const shaft = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.22, 0.26, 3.2, 12)), marbleMat);
    shaft.position.set(cx, 2.75, 2.9);
    shaft.castShadow = castShadow;
    temple.add(shaft);
    addBox(temple, 0.68, 0.28, 0.68, cx, 4.48, 2.9, bronzeMat);
  }
  // Architrave, Cornice & Triangular Pediment
  addBox(temple, 8.4, 0.56, 7.2, 0, 4.86, 0.1, marbleMat);
  const pediment = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.1, 4.7, 1.65, 3)), terracottaMat);
  pediment.rotation.y = Math.PI / 6;
  pediment.scale.set(1.55, 1, 1.82);
  pediment.position.set(0, 5.9, 0.1);
  pediment.castShadow = castShadow;
  temple.add(pediment);
  addBox(temple, 7.8, 0.16, 0.28, 0, 5.18, 3.65, bronzeMat);

  // ── 2. Rostra Speaker Platform (Center-West) ──────────────────────────────
  const rostra = new THREE.Group();
  rostra.position.set(-1.8, 0, -0.4);
  group.add(rostra);
  addBox(rostra, 4.2, 1.15, 2.5, 0, 0.58, 0, marbleMat);
  addBox(rostra, 4.4, 0.18, 2.7, 0, 1.22, 0, warmStoneMat);
  // Brass ship prows (Rostra) on front facade
  for (const rx of [-1.2, 0, 1.2]) {
    const prow = new THREE.Mesh(tGeo(new THREE.ConeGeometry(0.18, 0.48, 6)), bronzeMat);
    prow.rotation.x = Math.PI / 2;
    prow.position.set(rx, 0.68, 1.44);
    prow.castShadow = castShadow;
    rostra.add(prow);
  }
  // SPQR twin standards flanking Rostra with sculpted golden Aquila eagle finials
  const banners: THREE.Mesh[] = [];
  for (const sx of [-1.75, 1.75]) {
    const pole = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.04, 0.04, 2.85, 8)), bronzeMat);
    pole.position.set(sx, 2.55, -0.9);
    rostra.add(pole);
    addBox(rostra, 0.64, 0.06, 0.06, sx, 3.52, -0.9, bronzeMat);
    const cloth = addBox(rostra, 0.56, 0.85, 0.05, sx, 3.05, -0.9, spqrRedMat);
    addBox(rostra, 0.32, 0.14, 0.06, sx, 3.12, -0.89, bronzeMat);
    // Sculpted golden Aquila wings on top of pole
    addBox(rostra, 0.34, 0.12, 0.08, sx, 3.98, -0.9, bronzeMat);
    addBox(rostra, 0.12, 0.22, 0.1, sx, 3.94, -0.9, bronzeMat);
    banners.push(cloth);
  }

  // Twin Glowing Bronze Tripod Braziers flanking the front corners of the Rostra
  const flameMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#ffb742',
      emissive: '#ff6e00',
      emissiveIntensity: 1.5,
      roughness: 0.3,
    })
  );
  const brazierFlames: THREE.Mesh[] = [];
  for (const [bx, bz] of [
    [-4.1, 1.3],
    [0.6, 1.3],
    [-4.6, 6.2],
    [4.4, 6.2],
  ]) {
    const ped = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.14, 0.22, 1.05, 8)), bronzeMat);
    ped.position.set(bx, 0.52, bz);
    ped.castShadow = castShadow;
    group.add(ped);
    const bowl = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.32, 0.16, 0.24, 10)), bronzeMat);
    bowl.position.set(bx, 1.12, bz);
    group.add(bowl);
    const flame = new THREE.Mesh(tGeo(new THREE.ConeGeometry(0.18, 0.36, 7)), flameMat);
    flame.position.set(bx, 1.36, bz);
    group.add(flame);
    brazierFlames.push(flame);
  }

  // ── 3. Triumphal Arch (West Side) ─────────────────────────────────────────
  const arch = new THREE.Group();
  arch.position.set(-6.6, 0, 0.2);
  arch.rotation.y = Math.PI / 2;
  group.add(arch);
  addBox(arch, 1.25, 3.4, 1.35, -1.65, 1.7, 0, marbleMat);
  addBox(arch, 1.25, 3.4, 1.35, 1.65, 1.7, 0, marbleMat);
  addBox(arch, 4.9, 1.35, 1.42, 0, 4.05, 0, marbleMat);
  addBox(arch, 4.2, 0.34, 1.48, 0, 3.52, 0, bronzeMat);
  addBox(arch, 1.6, 0.55, 0.8, 0, 5.0, 0, bronzeMat);

  // ── 4. Curia Senate Portico & Colonnade (East Side) ───────────────────────
  const curia = new THREE.Group();
  curia.position.set(6.8, 0, -0.6);
  group.add(curia);
  addBox(curia, 3.4, 3.8, 9.6, 0.9, 1.9, 0, warmStoneMat);
  addBox(curia, 4.2, 0.4, 10.2, 0.4, 4.0, 0, terracottaMat);
  for (let cz = -4.2; cz <= 4.2; cz += 2.1) {
    const col = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.18, 0.21, 3.4, 10)), marbleMat);
    col.position.set(-1.1, 1.7, cz);
    col.castShadow = castShadow;
    curia.add(col);
  }

  // Foreground South Portico Framing Columns & Terracotta Amphorae for Aerial/Establishing Depth
  for (const fx of [-6.2, -3.4, 5.4, 8.2]) {
    addBox(group, 0.72, 0.28, 0.72, fx, 0.14, 9.2, warmStoneMat);
    const col = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.22, 0.26, 3.8, 12)), marbleMat);
    col.position.set(fx, 2.18, 9.2);
    col.castShadow = castShadow;
    group.add(col);
    addBox(group, 0.74, 0.24, 0.74, fx, 4.18, 9.2, bronzeMat);
  }
  for (const [ax, az] of [
    [4.8, 2.2],
    [5.2, 2.6],
    [-4.8, 4.2],
  ]) {
    const amph = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.14, 0.22, 0.72, 10)), terracottaMat);
    amph.position.set(ax, 0.36, az);
    amph.castShadow = castShadow;
    group.add(amph);
  }

  // Decorative Roman plaza fountain + Cypress trees
  const basin = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(1.1, 1.2, 0.42, 12)), marbleMat);
  basin.position.set(3.2, 0.22, 3.8);
  group.add(basin);
  const fWater = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.88, 0.88, 0.44, 12)), waterMat);
  fWater.position.set(3.2, 0.24, 3.8);
  group.add(fWater);

  for (const [tx, tz] of [
    [-7.8, -5.8],
    [7.4, -6.2],
    [-8.2, 6.2],
    [7.6, 6.4],
    [-5.4, -8.5],
    [5.6, -8.5],
  ]) {
    const trunk = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.12, 0.15, 0.9, 6)), warmStoneMat);
    trunk.position.set(tx, 0.45, tz);
    group.add(trunk);
    const crown = new THREE.Mesh(tGeo(new THREE.ConeGeometry(0.58, 2.75, 7)), cypressMat);
    crown.position.set(tx, 2.05, tz);
    crown.castShadow = castShadow;
    group.add(crown);
  }

  // Subtle sunlit atmospheric dust motes drifting across the Forum plaza
  const dustMat = tMat(
    new THREE.MeshBasicMaterial({
      color: '#fff1c8',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  const dustGeo = tGeo(new THREE.OctahedronGeometry(0.032, 0));
  const dustMotes: { mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number }[] = [];
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(dustGeo, dustMat);
    const bx = ((i * 7.3) % 13) - 6.5;
    const by = 0.8 + ((i * 2.9) % 4.2);
    const bz = ((i * 5.7) % 12) - 5.5;
    m.position.set(bx, by, bz);
    group.add(m);
    dustMotes.push({ mesh: m, baseX: bx, baseY: by, baseZ: bz, phase: i * 0.77 });
  }

  return {
    group,
    update: (timeSec) => {
      banners.forEach((b, i) => {
        b.rotation.y = Math.sin(timeSec * 2.1 + i * 0.9) * 0.12;
        b.rotation.z = Math.cos(timeSec * 1.7 + i * 1.1) * 0.04;
      });
      brazierFlames.forEach((f, i) => {
        f.scale.set(
          1 + Math.sin(timeSec * 9.5 + i * 1.7) * 0.12,
          1 + Math.cos(timeSec * 12.2 + i * 2.1) * 0.18,
          1 + Math.sin(timeSec * 9.5 + i * 1.7) * 0.12
        );
      });
      for (const d of dustMotes) {
        d.mesh.position.x = d.baseX + Math.sin(timeSec * 0.45 + d.phase) * 0.28;
        d.mesh.position.y = d.baseY + Math.cos(timeSec * 0.38 + d.phase * 1.3) * 0.18;
      }
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      group.parent?.remove(group);
    },
  };
}
