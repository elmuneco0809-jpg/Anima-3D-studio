import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export interface HousePropHandle {
  group: THREE.Group;
  dispose: () => void;
}

type ToonShape = 'box' | 'disk';

interface ToonPartSpec {
  shape?: ToonShape;
  at: [number, number, number];
  size: [number, number, number];
  color: string;
  outline?: boolean;
  name?: string;
}

function createHouseToonContext() {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const gradientMap = new THREE.DataTexture(new Uint8Array([85, 174, 255]), 3, 1, THREE.RedFormat);
  gradientMap.minFilter = THREE.NearestFilter;
  gradientMap.magFilter = THREE.NearestFilter;
  gradientMap.generateMipmaps = false;
  gradientMap.needsUpdate = true;
  textures.push(gradientMap);

  const unitBoxGeo = new RoundedBoxGeometry(1, 1, 1, 2, 0.14);
  const unitDiskGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 20);
  geometries.push(unitBoxGeo, unitDiskGeo);

  const outlineMat = new THREE.MeshBasicMaterial({
    color: '#2b272d',
    side: THREE.BackSide,
  });
  materials.push(outlineMat);

  const matCache = new Map<string, THREE.MeshToonMaterial>();
  const getToonMat = (color: string): THREE.MeshToonMaterial => {
    const existing = matCache.get(color);
    if (existing) return existing;
    const mat = new THREE.MeshToonMaterial({ color, gradientMap });
    matCache.set(color, mat);
    materials.push(mat);
    return mat;
  };

  const makeToonPart = (spec: ToonPartSpec): THREE.Group => {
    const g = new THREE.Group();
    if (spec.name) g.name = spec.name;
    g.position.set(...spec.at);

    const geo = spec.shape === 'disk' ? unitDiskGeo : unitBoxGeo;
    const mesh = new THREE.Mesh(geo, getToonMat(spec.color));
    mesh.scale.set(...spec.size);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);

    if (spec.outline) {
      const pad = 0.015;
      const outlineMesh = new THREE.Mesh(geo, outlineMat);
      outlineMesh.scale.set(
        spec.size[0] + pad * 2,
        spec.size[1] + pad * 2,
        spec.size[2] + pad * 2
      );
      g.add(outlineMesh);
    }
    return g;
  };

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  };

  return { makeToonPart, trackGeo, trackMat, gradientMap, outlineMat, dispose };
}

/**
 * Reusable wooden dining/patio table extracted directly from ANIMA Casa Completa
 * (ConnectedHouseBuilder.ts diningGroup). Tabletop surface rests at y ≈ 0.829 m.
 */
export function createHouseTableProp(): HousePropHandle {
  const ctx = createHouseToonContext();
  const group = new THREE.Group();
  group.name = 'HouseProp_Mesa';

  // Tabletop (1.12 m × 0.098 m × 0.80 m, top surface at y ≈ 0.829 m)
  group.add(
    ctx.makeToonPart({
      name: 'Mesa_Cubierta',
      at: [0, 0.78, 0],
      size: [1.12, 0.098, 0.8],
      color: '#bb8d65',
      outline: true,
    })
  );

  // 4 solid wooden legs grounded at y = 0 (exact ConnectedHouseBuilder.ts dining table geometry)
  for (const tx of [-1, 1]) {
    for (const tz of [-1, 1]) {
      group.add(
        ctx.makeToonPart({
          at: [tx * 0.43, 0.37, tz * 0.3],
          size: [0.085, 0.74, 0.085],
          color: '#866449',
          outline: true,
        })
      );
    }
  }

  return { group, dispose: ctx.dispose };
}

/**
 * Reusable wooden chair extracted directly from ANIMA Casa Completa
 * (ConnectedHouseBuilder.ts diningGroup chair). Seat height = 0.467 m, total height = 0.83 m.
 */
export function createHouseChairProp(): HousePropHandle {
  const ctx = createHouseToonContext();
  const group = new THREE.Group();
  group.name = 'HouseProp_Silla';

  // Seat
  group.add(
    ctx.makeToonPart({
      name: 'Silla_Asiento',
      at: [0, 0.43, 0],
      size: [0.43, 0.075, 0.39],
      color: '#d0a17b',
      outline: true,
    })
  );
  // Backrest facing +Z (back located at -Z)
  group.add(
    ctx.makeToonPart({
      at: [0, 0.62, -0.15],
      size: [0.41, 0.42, 0.08],
      color: '#b78766',
      outline: true,
    })
  );
  // Side frame legs grounded at y = 0
  group.add(
    ctx.makeToonPart({
      at: [-0.16, 0.21, 0],
      size: [0.065, 0.42, 0.29],
      color: '#8b6b51',
    })
  );
  group.add(
    ctx.makeToonPart({
      at: [0.16, 0.21, 0],
      size: [0.065, 0.42, 0.29],
      color: '#8b6b51',
    })
  );

  return { group, dispose: ctx.dispose };
}

/**
 * Reusable table lamp extracted directly from ANIMA Casa Completa
 * (ConnectedHouseBuilder.ts bedroom lampGroup). Base rests cleanly at y = 0, total height ≈ 0.45 m.
 */
export function createHouseLampProp(): HousePropHandle {
  const ctx = createHouseToonContext();
  const group = new THREE.Group();
  group.name = 'HouseProp_Lampara';

  // Ceramic teal base grounded at y = 0 (height 0.15 m)
  group.add(
    ctx.makeToonPart({
      shape: 'disk',
      at: [0, 0.075, 0],
      size: [0.16, 0.15, 0.16],
      color: '#6f8d88',
      outline: true,
    })
  );
  // Brass neck
  group.add(
    ctx.makeToonPart({
      shape: 'disk',
      at: [0, 0.19, 0],
      size: [0.035, 0.12, 0.035],
      color: '#d8ae63',
    })
  );
  // Tapered warm fabric shade
  const shadeGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.11, 0.18, 0.22, 18));
  const shadeMat = ctx.trackMat(
    new THREE.MeshToonMaterial({
      color: '#f7e9cb',
      emissive: '#ffbe5c',
      emissiveIntensity: 0.34,
      gradientMap: ctx.gradientMap,
    })
  );
  const shadeMesh = new THREE.Mesh(shadeGeo, shadeMat);
  shadeMesh.position.set(0, 0.34, 0);
  shadeMesh.castShadow = true;
  shadeMesh.receiveShadow = true;
  group.add(shadeMesh);

  // Subtle toon outline around lampshade
  const shadeOutlineGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.122, 0.192, 0.238, 18));
  const shadeOutline = new THREE.Mesh(shadeOutlineGeo, ctx.outlineMat);
  shadeOutline.position.set(0, 0.34, 0);
  group.add(shadeOutline);

  return { group, dispose: ctx.dispose };
}

/**
 * Reusable smartphone extracted directly from ANIMA Casa Completa HTML source
 * (PhoneProp in ANIMA_Casa_Completa_con_Patio_para_Gemini.html).
 * Rests flat by its back casing at y = 0 so it places cleanly on tables via "Sobre superficie".
 */
export function createHousePhoneProp(color = '#429784'): HousePropHandle {
  const ctx = createHouseToonContext();
  const group = new THREE.Group();
  group.name = 'HouseProp_Celular';

  // Exact proportions from PhoneProp scaled gently by 1.15× so it stays realistic next to
  // 1.75 m Pedro while remaining crisp and tappable on iPhone screens (~9.4 cm × 18.2 cm).
  const s = 1.15;
  group.add(
    ctx.makeToonPart({
      name: 'Celular_Cuerpo',
      at: [0, 0.0085 * s, 0],
      size: [0.082 * s, 0.017 * s, 0.158 * s],
      color,
      outline: true,
    })
  );
  // Dark glass bezel
  group.add(
    ctx.makeToonPart({
      at: [0, 0.018 * s, 0],
      size: [0.074 * s, 0.006 * s, 0.15 * s],
      color: '#161c24',
    })
  );
  // Lit slate-blue display
  group.add(
    ctx.makeToonPart({
      at: [0, 0.0216 * s, 0.001 * s],
      size: [0.066 * s, 0.0024 * s, 0.137 * s],
      color: '#2e4459',
    })
  );
  // Earpiece speaker bar
  group.add(
    ctx.makeToonPart({
      at: [0, 0.023 * s, -0.062 * s],
      size: [0.021 * s, 0.0012 * s, 0.0032 * s],
      color: '#151c25',
    })
  );
  // Side power button
  group.add(
    ctx.makeToonPart({
      at: [0.041 * s, 0.01 * s, -0.039 * s],
      size: [0.004 * s, 0.005 * s, 0.021 * s],
      color,
    })
  );

  return { group, dispose: ctx.dispose };
}
