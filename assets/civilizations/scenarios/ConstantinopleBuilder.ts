import * as THREE from 'three';
import { getCivilizationTextures } from '../civilizationTextures';
import { createHarborInfrastructure, type HarborInfrastructureHandle } from '../navalBuilder';
import type {
  ConstantinopleCameraId,
  ConstantinopleSectorId,
  ConstantinopleState,
} from '../civilizationTypes';

export const CONSTANTINOPLE_CAMERAS: readonly {
  id: ConstantinopleCameraId;
  label: string;
  shortLabel: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}[] = [
  { id: 'aerea', label: 'Panorámica aérea', shortLabel: 'Aérea', position: [20, 14.5, 22], target: [0, 2.0, -1], fov: 44 },
  { id: 'general', label: 'Vista general', shortLabel: 'General', position: [14.5, 8.0, 17.5], target: [0, 1.8, 0], fov: 45 },
  { id: 'terrestre', label: 'Puerta y murallas', shortLabel: 'Murallas', position: [-6.8, 3.6, 13.5], target: [-4.2, 2.4, 2.5], fov: 42 },
  { id: 'puerto', label: 'Puerto comercial', shortLabel: 'Puerto', position: [13.5, 5.2, 13.0], target: [8.2, 1.2, 2.5], fov: 44 },
  { id: 'monumental', label: 'Basílica imperial', shortLabel: 'Basílica', position: [4.2, 5.6, 9.8], target: [-0.8, 3.2, -5.8], fov: 44 },
];

export interface ConstantinopleHandle {
  group: THREE.Group;
  setSectors: (sectors: Record<ConstantinopleSectorId, boolean>) => void;
  update: (
    timeSec: number,
    state: ConstantinopleState,
    naval?: import('../civilizationTypes').NavalSceneConfig
  ) => void;
  dispose: () => void;
}

/**
 * Modular Constantinople Scenario (Vol. 01):
 * 4 connectable, toggleable architectural sectors (Theodosian Walls, Interior Mese Street,
 * Golden Horn Commercial Harbor, and Imperial Basilica + Hippodrome) over natural Anatolian coastline.
 */
export function createConstantinopleScene(castShadow = true): ConstantinopleHandle {
  const tex = getCivilizationTextures();
  const group = new THREE.Group();
  group.name = 'ConstantinopleStage';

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

  // Shared PBR Materials (no black ink outlines)
  const limestoneMat = tMat(new THREE.MeshStandardMaterial({ color: '#e5dac4', map: tex.travertineMarble, roughness: 0.78, metalness: 0.04 }));
  const brickBandMat = tMat(new THREE.MeshStandardMaterial({ color: '#d8b798', map: tex.byzantineBrickBand, roughness: 0.82, metalness: 0.03 }));
  const cobbleMat = tMat(new THREE.MeshStandardMaterial({ color: '#9c9284', map: tex.cobblestone, roughness: 0.88, metalness: 0.03 }));
  const terracottaMat = tMat(new THREE.MeshStandardMaterial({ color: '#b8563c', roughness: 0.72, metalness: 0.05 }));
  const woodMat = tMat(new THREE.MeshStandardMaterial({ color: '#875b37', map: tex.woodPlank, roughness: 0.76, metalness: 0.04 }));
  const goldMat = tMat(new THREE.MeshStandardMaterial({ color: '#dfb147', roughness: 0.28, metalness: 0.82 }));
  const mosaicMat = tMat(new THREE.MeshStandardMaterial({ color: '#dbb765', map: tex.goldMosaic, roughness: 0.42, metalness: 0.35 }));
  const domeCopperMat = tMat(new THREE.MeshStandardMaterial({ color: '#a88c6c', roughness: 0.56, metalness: 0.26 }));
  const bronzeMat = tMat(new THREE.MeshStandardMaterial({ color: '#7b6238', roughness: 0.44, metalness: 0.7 }));
  const hillsideMat = tMat(new THREE.MeshStandardMaterial({ color: '#8ea06d', roughness: 0.92, metalness: 0.02 }));
  const cypressMat = tMat(new THREE.MeshStandardMaterial({ color: '#395a38', roughness: 0.86, metalness: 0.02 }));
  const bannerRedMat = tMat(new THREE.MeshStandardMaterial({ color: '#8e1f27', roughness: 0.8, metalness: 0.05 }));
  const waterMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#1e6e84',
      roughness: 0.24,
      metalness: 0.16,
      bumpMap: tex.waterRippleBump,
      bumpScale: 0.06,
      transparent: true,
      opacity: 0.93,
    })
  );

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

  // ── Ground Terrace, Coastline Horizon & Sea Water (always present) ───────────
  const landBase = new THREE.Mesh(tGeo(new THREE.BoxGeometry(22, 0.24, 24)), cobbleMat);
  landBase.position.set(-4.0, -0.12, 0);
  landBase.receiveShadow = true;
  group.add(landBase);

  const plazaSlab = new THREE.Mesh(tGeo(new THREE.BoxGeometry(16, 0.06, 17)), limestoneMat);
  plazaSlab.position.set(-2.4, 0.03, -0.8);
  plazaSlab.receiveShadow = true;
  group.add(plazaSlab);

  // Distant Anatolian / Thracian hills framing horizon naturally (prevents floating box feel)
  const hillConfigs: [number, number, number, number][] = [
    [-24, -18, 9.5, 4.2],
    [-12, -23, 12, 5.2],
    [4, -24, 10, 3.8],
    [-25, 4, 8.5, 3.4],
  ];
  for (const [hx, hz, hr, hh] of hillConfigs) {
    const hill = new THREE.Mesh(tGeo(new THREE.ConeGeometry(hr, hh, 10)), hillsideMat);
    hill.position.set(hx, hh * 0.45 - 0.3, hz);
    hill.receiveShadow = true;
    group.add(hill);
  }

  // Bosporus Sea Water Plane on eastern shoreline (+X)
  const seaMesh = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(54, 56, 1, 1)), waterMat);
  seaMesh.rotation.x = -Math.PI / 2;
  seaMesh.position.set(22, -0.18, 0);
  seaMesh.receiveShadow = true;
  group.add(seaMesh);

  // ── Sector 1: Murallas Teodosianas (Fortress Walls + Double Gate + Towers) ─
  const wallsGroup = new THREE.Group();
  wallsGroup.name = 'Sector_Murallas';
  group.add(wallsGroup);

  const buildWatchtower = (x: number, z: number, height: number, width: number) => {
    addBox(wallsGroup, width, height, width, x, height * 0.5, z, brickBandMat);
    // Upper stone parapet collar
    addBox(wallsGroup, width + 0.24, 0.34, width + 0.24, x, height + 0.17, z, limestoneMat);
    // Merlons on 4 sides
    for (const sx of [-1, 0, 1]) {
      addBox(wallsGroup, 0.32, 0.36, 0.2, x + sx * (width * 0.36), height + 0.52, z + width * 0.52, limestoneMat);
      addBox(wallsGroup, 0.32, 0.36, 0.2, x + sx * (width * 0.36), height + 0.52, z - width * 0.52, limestoneMat);
    }
    const roof = new THREE.Mesh(tGeo(new THREE.ConeGeometry(width * 0.82, 1.35, 4)), terracottaMat);
    roof.position.set(x, height + 0.98, z);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = castShadow;
    wallsGroup.add(roof);
  };

  // Western land wall stretch (-X) + Southern wall with Golden Gate
  addBox(wallsGroup, 1.35, 3.8, 17.5, -11.2, 1.9, -0.6, brickBandMat);
  for (let bz = -8.5; bz <= 7.5; bz += 1.45) {
    addBox(wallsGroup, 0.32, 0.42, 0.56, -11.75, 4.01, bz, limestoneMat);
  }
  buildWatchtower(-11.2, 8.2, 5.3, 2.25);
  buildWatchtower(-11.2, 0.0, 5.5, 2.25);
  buildWatchtower(-11.2, -8.8, 5.4, 2.35);

  // Southern gatehouse flanking walls (Golden Gate portal at x = -4.2, z = 8.2)
  addBox(wallsGroup, 4.6, 3.7, 1.3, -8.0, 1.85, 8.2, brickBandMat);
  addBox(wallsGroup, 4.4, 3.7, 1.3, -0.2, 1.85, 8.2, brickBandMat);
  buildWatchtower(-5.8, 8.2, 5.1, 1.9);
  buildWatchtower(-2.6, 8.2, 5.1, 1.9);
  // Gate lintel + golden arch crest
  addBox(wallsGroup, 3.0, 1.25, 1.4, -4.2, 3.25, 8.2, limestoneMat);
  addBox(wallsGroup, 2.8, 0.24, 1.48, -4.2, 3.98, 8.2, goldMat);
  // Open bronze-studded oak gate wings
  addBox(wallsGroup, 0.14, 2.55, 1.05, -5.05, 1.28, 7.65, bronzeMat, [0, -0.35, 0]);
  addBox(wallsGroup, 0.14, 2.55, 1.05, -3.35, 1.28, 7.65, bronzeMat, [0, 0.35, 0]);
  // Outer Moat / Lower Wall (Peribolos)
  addBox(wallsGroup, 8.6, 1.85, 0.85, -7.2, 0.92, 10.1, brickBandMat);
  addBox(wallsGroup, 4.8, 1.85, 0.85, 1.8, 0.92, 10.1, brickBandMat);

  // ── Sector 2: Ciudad Interior (Mese Colonnade, Townhouses, Fountain, Market) ─
  const cityGroup = new THREE.Group();
  cityGroup.name = 'Sector_CiudadInterior';
  group.add(cityGroup);

  const buildByzantineHouse = (x: number, z: number, yaw: number, w: number, h: number, d: number) => {
    const hGroup = new THREE.Group();
    hGroup.position.set(x, 0, z);
    hGroup.rotation.y = yaw;
    addBox(hGroup, w, h, d, 0, h * 0.5, 0, limestoneMat);
    addBox(hGroup, w + 0.16, 0.22, d + 0.16, 0, h * 0.54, 0, woodMat);
    addBox(hGroup, w * 0.94, h * 0.44, d * 1.05, 0, h * 0.78, 0.04, brickBandMat);
    // Pitched tiled roof
    const roof = new THREE.Mesh(tGeo(new THREE.ConeGeometry(Math.max(w, d) * 0.82, 0.95, 4)), terracottaMat);
    roof.position.set(0, h + 0.46, 0);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = castShadow;
    hGroup.add(roof);
    // Arched ground portico columns
    for (const cx of [-w * 0.36, 0, w * 0.36]) {
      const col = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.11, 0.13, h * 0.48, 8)), limestoneMat);
      col.position.set(cx, h * 0.24, d * 0.62);
      col.castShadow = castShadow;
      hGroup.add(col);
    }
    cityGroup.add(hGroup);
  };

  buildByzantineHouse(-8.4, 3.6, Math.PI / 2, 2.7, 2.8, 2.2);
  buildByzantineHouse(-8.4, -0.4, Math.PI / 2, 2.9, 3.1, 2.3);
  buildByzantineHouse(-8.4, -4.6, Math.PI / 2, 2.6, 2.7, 2.2);
  buildByzantineHouse(3.8, 3.4, -Math.PI / 2, 2.6, 2.8, 2.1);

  // Market stalls with colorful awnings along Mese avenue
  const buildMarketStall = (x: number, z: number, awningColor: string) => {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    const awnMat = tMat(new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.82, metalness: 0.02 }));
    for (const px of [-0.68, 0.68]) {
      for (const pz of [-0.42, 0.42]) {
        addBox(sg, 0.08, 1.55, 0.08, px, 0.78, pz, woodMat);
      }
    }
    addBox(sg, 1.55, 0.1, 1.05, 0, 1.58, 0, awnMat, [0.16, 0, 0]);
    addBox(sg, 1.38, 0.72, 0.65, 0, 0.36, 0, woodMat);
    // Amphorae & spice bowls
    for (const ax of [-0.36, 0.05, 0.4]) {
      const jar = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.11, 0.08, 0.36, 8)), terracottaMat);
      jar.position.set(ax, 0.9, 0.04);
      jar.castShadow = castShadow;
      sg.add(jar);
    }
    cityGroup.add(sg);
  };

  buildMarketStall(-1.6, 3.6, '#a52e2b');
  buildMarketStall(1.1, 3.6, '#235c74');
  buildMarketStall(-1.6, 0.3, '#c78c2e');

  // Public Octagonal Marble Fountain
  const fountainPool = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(1.15, 1.25, 0.46, 8)), limestoneMat);
  fountainPool.position.set(-4.2, 0.25, 2.2);
  fountainPool.receiveShadow = true;
  cityGroup.add(fountainPool);
  const fountainWater = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.92, 0.92, 0.48, 8)), waterMat);
  fountainWater.position.set(-4.2, 0.27, 2.2);
  cityGroup.add(fountainWater);
  const fountainSpire = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.14, 0.22, 1.35, 8)), bronzeMat);
  fountainSpire.position.set(-4.2, 0.72, 2.2);
  cityGroup.add(fountainSpire);

  // Mediterranean cypress trees framing plaza
  for (const [tx, tz] of [
    [-6.6, 6.2],
    [2.6, 6.4],
    [-6.8, -3.6],
  ]) {
    const trunk = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.85, 6)), woodMat);
    trunk.position.set(tx, 0.42, tz);
    cityGroup.add(trunk);
    const crown = new THREE.Mesh(tGeo(new THREE.ConeGeometry(0.55, 2.45, 7)), cypressMat);
    crown.position.set(tx, 1.95, tz);
    crown.castShadow = castShadow;
    cityGroup.add(crown);
  }

  // ── Sector 3: Puerto Comercial (Golden Horn Harbor + 3 Naval Vessels + Crane) ─
  const harborGroup = new THREE.Group();
  harborGroup.name = 'Sector_PuertoComercial';
  group.add(harborGroup);

  const harbor: HarborInfrastructureHandle = createHarborInfrastructure({ castShadow });
  harbor.group.position.set(7.4, 0, 0.4);
  harborGroup.add(harbor.group);

  // Connecting cobblestone seawall ramp & harbor lighthouse tower
  addBox(harborGroup, 2.4, 0.56, 15.6, 6.2, 0.28, 0.4, limestoneMat);
  const lighthouse = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.68, 0.85, 4.6, 8)), brickBandMat);
  lighthouse.position.set(6.2, 2.58, -6.4);
  lighthouse.castShadow = castShadow;
  harborGroup.add(lighthouse);
  const beacon = new THREE.Mesh(tGeo(new THREE.OctahedronGeometry(0.42, 0)), goldMat);
  beacon.position.set(6.2, 5.18, -6.4);
  harborGroup.add(beacon);

  // ── Sector 4: Zona Monumental (Imperial Hagia-Sophia Basilica + Hippodrome) ─
  const monumentalGroup = new THREE.Group();
  monumentalGroup.name = 'Sector_Monumental';
  group.add(monumentalGroup);

  const basilica = new THREE.Group();
  basilica.position.set(-1.2, 0, -6.4);
  monumentalGroup.add(basilica);

  // Stepped marble stylobate
  addBox(basilica, 9.6, 0.42, 7.6, 0, 0.21, 0, limestoneMat);
  addBox(basilica, 8.8, 3.0, 6.8, 0, 1.9, 0, brickBandMat);
  // Corner buttress piers
  for (const bx of [-4.2, 4.2]) {
    for (const bz of [-3.1, 3.1]) {
      addBox(basilica, 0.95, 3.6, 0.95, bx, 2.2, bz, limestoneMat);
    }
  }
  // Golden mosaic drum & grand ribbed central dome
  const drum = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(2.35, 2.45, 0.95, 16)), mosaicMat);
  drum.position.set(0, 3.85, 0);
  drum.castShadow = castShadow;
  basilica.add(drum);
  const mainDome = new THREE.Mesh(
    tGeo(new THREE.SphereGeometry(2.35, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    domeCopperMat
  );
  mainDome.position.set(0, 4.3, 0);
  mainDome.castShadow = castShadow;
  basilica.add(mainDome);
  // Imperial bronze finial
  const finial = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.05, 0.08, 0.85, 6)), goldMat);
  finial.position.set(0, 6.95, 0);
  basilica.add(finial);

  // Flanking Byzantine half-domes (front & rear)
  for (const dz of [-2.45, 2.45]) {
    const halfDome = new THREE.Mesh(
      tGeo(new THREE.SphereGeometry(1.48, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      domeCopperMat
    );
    halfDome.position.set(0, 3.25, dz);
    halfDome.castShadow = castShadow;
    basilica.add(halfDome);
  }
  // Entrance colonnade portico + purple/gold imperial banners
  for (const px of [-2.8, -1.4, 0, 1.4, 2.8]) {
    const col = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.17, 0.2, 2.75, 10)), limestoneMat);
    col.position.set(px, 1.8, 3.85);
    col.castShadow = castShadow;
    basilica.add(col);
  }
  addBox(basilica, 6.4, 0.36, 1.1, 0, 3.32, 3.7, limestoneMat);
  for (const bx of [-2.2, 2.2]) {
    addBox(basilica, 0.55, 1.35, 0.06, bx, 2.3, 3.46, bannerRedMat);
  }

  // Hippodrome Obelisk & Spina Monument on right side of monumental plaza
  const obeliskPlinth = addBox(monumentalGroup, 1.35, 0.72, 1.35, 4.2, 0.36, -5.2, limestoneMat);
  void obeliskPlinth;
  const obeliskShaft = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.24, 0.42, 4.1, 4)), mosaicMat);
  obeliskShaft.position.set(4.2, 2.75, -5.2);
  obeliskShaft.rotation.y = Math.PI / 4;
  obeliskShaft.castShadow = castShadow;
  monumentalGroup.add(obeliskShaft);

  const sectorGroups: Record<ConstantinopleSectorId, THREE.Group> = {
    murallas: wallsGroup,
    ciudad_interior: cityGroup,
    puerto_comercial: harborGroup,
    monumental: monumentalGroup,
  };

  return {
    group,
    setSectors: (sectors) => {
      (Object.keys(sectorGroups) as ConstantinopleSectorId[]).forEach((key) => {
        sectorGroups[key].visible = Boolean(sectors[key]);
      });
    },
    update: (timeSec, state, naval) => {
      (Object.keys(sectorGroups) as ConstantinopleSectorId[]).forEach((key) => {
        sectorGroups[key].visible = Boolean(state.sectors[key]);
      });
      if (state.seaWaveMotion) {
        tex.waterRippleBump.offset.x = (timeSec * 0.04) % 1;
        tex.waterRippleBump.offset.y = (timeSec * 0.025) % 1;
        seaMesh.position.y = -0.18 + Math.sin(timeSec * 1.4) * 0.025;
      }
      if (state.sectors.puerto_comercial) {
        harbor.update(
          timeSec,
          naval
            ? {
                ...naval,
                playing: state.seaWaveMotion && naval.playing,
                waveIntensity: state.seaWaveMotion ? naval.waveIntensity : 0,
              }
            : {
                playing: state.seaWaveMotion,
                waveIntensity: state.seaWaveMotion ? 0.62 : 0,
                windStrength: 0.6,
                rowSpeed: 1.0,
                shipProgress: Math.sin(timeSec * 0.2) * 0.5 + 0.5,
                cargoTransferActive: true,
              }
        );
      }
      beacon.rotation.y = timeSec * 0.8;
    },
    dispose: () => {
      harbor.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      group.parent?.remove(group);
    },
  };
}
