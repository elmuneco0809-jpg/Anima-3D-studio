import * as THREE from 'three';
import {
  LOCO_AXLE_POSITIONS,
  SMOKE_STACKS,
  WAGON_AXLE_POSITIONS,
  buildLocomotiveExteriorGeometry,
  buildLocoExtGlassGeometry,
  buildLocoInteriorGeometry,
  buildRearDoorLeafGeometry,
  buildSeatedMechanicGeometry,
  buildWagonExteriorGeometry,
  buildWagonExtGlassGeometry,
  buildWagonInteriorGeometry,
  buildWheelSetGeometry,
} from './trainConvoyBuilder';
import {
  buildRailChunkGeometry,
  buildSceneryTileGeometry,
  getTerrainVariant,
} from './trainForestBuilder';
import {
  TRAIN_REAR_EXIT,
  TRAIN_SCENE_SCALE,
  TRAIN_TILE_SIZE,
  createTrainWindState,
  isTrainViewInterior,
  stepTrainWind,
  type TrainGroupId,
  type TrainViewId,
  type TrainWindState,
} from './trainLayout';
import {
  TRAIN_FILL_DIR,
  TRAIN_SKY_FS,
  TRAIN_SKY_VS,
  TRAIN_SUN_DIR,
  TRAIN_WORLD_FS,
  TRAIN_WORLD_VS,
} from './trainShaders';
import { createTrainTextureBundle } from './trainTextures';

export interface TrainSceneOptions {
  isSoftwareGl?: boolean;
}

export interface TrainSceneState {
  viewId: TrainViewId;
  groupVisibility: Record<TrainGroupId, boolean>;
}

export interface TrainSceneHandle {
  root: THREE.Group;
  worldGroup: THREE.Group;
  groups: Record<TrainGroupId, THREE.Group>;
  applyState: (state: TrainSceneState) => void;
  update: (dt: number, cameraPos: THREE.Vector3) => void;
  dispose: () => void;
}

interface SmokePuff {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  stackIndex: number;
  phase: number;
  speed: number;
  baseScale: number;
  driftSeed: number;
}

const _sunVec = new THREE.Vector3(...TRAIN_SUN_DIR).normalize();
const _fillVec = new THREE.Vector3(...TRAIN_FILL_DIR).normalize();
const _toCam = new THREE.Vector3();
const _convoyCenterLocal = new THREE.Vector3(-1.2, 2.0, 0.0);

function createWorldShaderMaterial(
  shared: {
    uLight: { value: THREE.Vector3 };
    uFillLight: { value: THREE.Vector3 };
    uHalfVec: { value: THREE.Vector3 };
    uWindTime: { value: number };
    uWindVec: { value: THREE.Vector3 };
    uFogCenter: { value: THREE.Vector2 };
    uAtmosParams: { value: THREE.Vector3 };
    uSurfaceMap: { value: THREE.DataTexture };
    uFoliageMap: { value: THREE.DataTexture };
  },
  config: {
    interiorMode: number;
    windAmp: number;
    fogMode: number;
    side: THREE.Side;
  }
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: TRAIN_WORLD_VS,
    fragmentShader: TRAIN_WORLD_FS,
    uniforms: {
      uLight: shared.uLight,
      uFillLight: shared.uFillLight,
      uHalfVec: shared.uHalfVec,
      uInteriorMode: { value: config.interiorMode },
      uWindTime: shared.uWindTime,
      uWindAmp: { value: config.windAmp },
      uWindVec: shared.uWindVec,
      uCanopyLight: { value: 0.85 },
      uMaterialRange: { value: new THREE.Vector2(44.0, 0.88) },
      uFogCenter: shared.uFogCenter,
      uSceneScale: { value: TRAIN_SCENE_SCALE },
      uHighlightTint: { value: new THREE.Vector3(0, 0, 0) },
      uFogMode: { value: config.fogMode },
      uFogStart: { value: 24.0 },
      uFogEnd: { value: 118.0 },
      uAtmosParams: shared.uAtmosParams,
      uSurfaceMap: shared.uSurfaceMap,
      uFoliageMap: shared.uFoliageMap,
    },
    side: config.side,
    toneMapped: false,
  });
}

export function createTrainScene(options: TrainSceneOptions = {}): TrainSceneHandle {
  const isSoftwareGl = options.isSoftwareGl ?? false;

  const root = new THREE.Group();
  root.name = 'UltimoTren_Scenario';

  const textures = createTrainTextureBundle();
  const wind: TrainWindState = createTrainWindState();

  const halfVec = new THREE.Vector3().copy(_sunVec).add(new THREE.Vector3(0.4, 0.35, 0.85)).normalize();
  const sharedUniforms = {
    uLight: { value: _sunVec.clone() },
    uFillLight: { value: _fillVec.clone() },
    uHalfVec: { value: halfVec },
    uWindTime: { value: wind.time },
    uWindVec: { value: new THREE.Vector3(wind.dirX, wind.dirZ, wind.intensity) },
    uFogCenter: { value: new THREE.Vector2(0, 0) },
    uAtmosParams: { value: new THREE.Vector3(0.72, 0.45, 0) },
    uSurfaceMap: { value: textures.surfaceMap },
    uFoliageMap: { value: textures.foliageMap },
  };

  const forestMat = createWorldShaderMaterial(sharedUniforms, {
    interiorMode: 0.0,
    windAmp: 1.0,
    fogMode: 0.0,
    side: THREE.DoubleSide,
  });
  const railMat = createWorldShaderMaterial(sharedUniforms, {
    interiorMode: 0.0,
    windAmp: 0.0,
    fogMode: 1.0,
    side: THREE.FrontSide,
  });
  const trainExtMat = createWorldShaderMaterial(sharedUniforms, {
    interiorMode: 0.0,
    windAmp: 0.0,
    fogMode: 2.0,
    side: THREE.FrontSide,
  });
  const trainIntMat = createWorldShaderMaterial(sharedUniforms, {
    interiorMode: 1.0,
    windAmp: 0.0,
    fogMode: 2.0,
    side: THREE.FrontSide,
  });

  // Procedural Sierra morning sky dome centered on active camera in unscaled world space
  const skyGeo = new THREE.SphereGeometry(260, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: TRAIN_SKY_VS,
    fragmentShader: TRAIN_SKY_FS,
    uniforms: {
      uSun: { value: _sunVec.clone() },
      uSkyAtlas: { value: textures.skyAtlas },
    },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'Train_SkyDome';
  skyDome.renderOrder = -100;
  skyDome.frustumCulled = false;
  root.add(skyDome);

  // Uniformly scaled world container preserving 100% of El Último Tren relative proportions
  const worldGroup = new THREE.Group();
  worldGroup.name = 'Train_World';
  worldGroup.scale.setScalar(TRAIN_SCENE_SCALE);
  root.add(worldGroup);

  const locomotoraGroup = new THREE.Group();
  locomotoraGroup.name = 'Train_Locomotora';
  const vagonGroup = new THREE.Group();
  vagonGroup.name = 'Train_Vagon';
  const viasGroup = new THREE.Group();
  viasGroup.name = 'Train_Vias';
  const vegetacionGroup = new THREE.Group();
  vegetacionGroup.name = 'Train_Vegetacion';
  const esqueletoGroup = new THREE.Group();
  esqueletoGroup.name = 'Train_Esqueleto';

  worldGroup.add(viasGroup, vegetacionGroup, vagonGroup, locomotoraGroup, esqueletoGroup);

  const geometriesToDispose: THREE.BufferGeometry[] = [skyGeo];
  const materialsToDispose: THREE.Material[] = [
    skyMat,
    forestMat,
    railMat,
    trainExtMat,
    trainIntMat,
  ];

  // Shared wheelset geometry (8 axles across 4 bogies)
  const wheelGeo = buildWheelSetGeometry();
  geometriesToDispose.push(wheelGeo);

  // 1. Blue Diesel Locomotive + Gasifier + Hollow Cab Interior + Gangway
  const locoExtGeo = buildLocomotiveExteriorGeometry();
  const locoExtGlassGeo = buildLocoExtGlassGeometry();
  const locoIntGeo = buildLocoInteriorGeometry();
  geometriesToDispose.push(locoExtGeo, locoExtGlassGeo, locoIntGeo);

  const locoExtMesh = new THREE.Mesh(locoExtGeo, trainExtMat);
  locoExtMesh.name = 'Locomotora_Exterior';
  const locoExtGlassMesh = new THREE.Mesh(locoExtGlassGeo, trainExtMat);
  locoExtGlassMesh.name = 'Locomotora_Vidrios_Exteriores';
  const locoIntMesh = new THREE.Mesh(locoIntGeo, trainIntMat);
  locoIntMesh.name = 'Locomotora_Interior_Cabina';
  locomotoraGroup.add(locoExtMesh, locoExtGlassMesh, locoIntMesh);

  LOCO_AXLE_POSITIONS.forEach(([ax, ay], idx) => {
    const axle = new THREE.Mesh(wheelGeo, trainExtMat);
    axle.name = `Locomotora_Eje_${idx + 1}`;
    axle.position.set(ax, ay, 0);
    locomotoraGroup.add(axle);
  });

  // Subtle gasifier & main exhaust smoke puffs
  const smokeGroup = new THREE.Group();
  smokeGroup.name = 'Locomotora_Humo';
  locomotoraGroup.add(smokeGroup);
  const smokePuffs: SmokePuff[] = [];
  for (let stackIdx = 0; stackIdx < SMOKE_STACKS.length; stackIdx++) {
    const puffsPerStack = 4;
    for (let i = 0; i < puffsPerStack; i++) {
      const mat = new THREE.SpriteMaterial({
        map: textures.smokeMap,
        color: stackIdx === 0 ? 0xe5eaef : 0xdde3e8,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      });
      materialsToDispose.push(mat);
      const sprite = new THREE.Sprite(mat);
      sprite.renderOrder = 4;
      smokeGroup.add(sprite);
      smokePuffs.push({
        sprite,
        material: mat,
        stackIndex: stackIdx,
        phase: i / puffsPerStack,
        speed: stackIdx === 0 ? 0.22 : 0.26,
        baseScale: stackIdx === 0 ? 0.34 : 0.28,
        driftSeed: stackIdx * 3.1 + i * 1.7,
      });
    }
  }

  // 2. Brown Wooden Cargo Wagon + Platform + Stairs + Rear Door + Interior Props
  const wagonExtGeo = buildWagonExteriorGeometry();
  const rearDoorGeo = buildRearDoorLeafGeometry();
  const wagonExtGlassGeo = buildWagonExtGlassGeometry();
  const wagonIntGeo = buildWagonInteriorGeometry();
  geometriesToDispose.push(wagonExtGeo, rearDoorGeo, wagonExtGlassGeo, wagonIntGeo);

  const wagonExtMesh = new THREE.Mesh(wagonExtGeo, trainExtMat);
  wagonExtMesh.name = 'Vagon_Exterior';
  const rearDoorLeafMesh = new THREE.Mesh(rearDoorGeo, trainExtMat);
  rearDoorLeafMesh.name = 'Vagon_Puerta_Trasera';
  rearDoorLeafMesh.position.set(
    TRAIN_REAR_EXIT.hingeX,
    TRAIN_REAR_EXIT.hingeY,
    TRAIN_REAR_EXIT.hingeZ
  );
  const wagonExtGlassMesh = new THREE.Mesh(wagonExtGlassGeo, trainExtMat);
  wagonExtGlassMesh.name = 'Vagon_Vidrios_Exteriores';
  const wagonIntMesh = new THREE.Mesh(wagonIntGeo, trainIntMat);
  wagonIntMesh.name = 'Vagon_Interior';
  vagonGroup.add(wagonExtMesh, rearDoorLeafMesh, wagonExtGlassMesh, wagonIntMesh);

  WAGON_AXLE_POSITIONS.forEach(([ax, ay], idx) => {
    const axle = new THREE.Mesh(wheelGeo, trainExtMat);
    axle.name = `Vagon_Eje_${idx + 1}`;
    axle.position.set(ax, ay, 0);
    vagonGroup.add(axle);
  });

  // 3. Fixed Rail Track & Ballast Embankment Corridor (3 seamless chunks: -48, 0, +48 m)
  const railDetailedGeo = buildRailChunkGeometry(true);
  const railSimpleGeo = buildRailChunkGeometry(false);
  geometriesToDispose.push(railDetailedGeo, railSimpleGeo);

  for (const tx of [-1, 0, 1]) {
    const railMesh = new THREE.Mesh(tx === 0 ? railDetailedGeo : railSimpleGeo, railMat);
    railMesh.name = `Vias_Tramo_${tx + 2}`;
    railMesh.position.set(tx * TRAIN_TILE_SIZE, 0, 0);
    viasGroup.add(railMesh);
  }

  // 4. Fixed Sierra Forest Corridor (continuous relief, 7 native tree archetypes, undergrowth, rocks)
  const forestTileSpecs: Array<{
    tx: number;
    tz: number;
    nearTrack: boolean;
    lod: 0 | 1 | 2;
  }> = [
    { tx: 0, tz: 0, nearTrack: true, lod: 2 },
    { tx: -1, tz: 0, nearTrack: true, lod: 1 },
    { tx: 1, tz: 0, nearTrack: true, lod: 1 },
    { tx: 0, tz: -1, nearTrack: false, lod: isSoftwareGl ? 0 : 1 },
    { tx: -1, tz: -1, nearTrack: false, lod: 0 },
    { tx: 1, tz: -1, nearTrack: false, lod: 0 },
    { tx: 0, tz: 1, nearTrack: false, lod: 0 },
  ];

  for (const spec of forestTileSpecs) {
    const seed = getTerrainVariant(spec.tx, spec.tz);
    const tileGeo = buildSceneryTileGeometry(seed, spec.nearTrack, spec.lod);
    geometriesToDispose.push(tileGeo);
    const tileMesh = new THREE.Mesh(tileGeo, forestMat);
    tileMesh.name = `Bosque_Parcela_${spec.tx}_${spec.tz}`;
    tileMesh.position.set(spec.tx * TRAIN_TILE_SIZE, 0, spec.tz * TRAIN_TILE_SIZE);
    vegetacionGroup.add(tileMesh);
  }

  // 5. Articulated Seated Mechanic Skeleton inside the Locomotive Cab
  const mechanicGeo = buildSeatedMechanicGeometry();
  geometriesToDispose.push(mechanicGeo);
  const mechanicMesh = new THREE.Mesh(mechanicGeo, trainIntMat);
  mechanicMesh.name = 'Esqueleto_Cabina';
  esqueletoGroup.add(mechanicMesh);

  const groups: Record<TrainGroupId, THREE.Group> = {
    locomotora: locomotoraGroup,
    vagon: vagonGroup,
    vias: viasGroup,
    vegetacion: vegetacionGroup,
    esqueleto: esqueletoGroup,
  };

  const updateSmokeSprites = () => {
    const t = wind.time;
    const driftX = wind.dirX * (0.45 + wind.intensity * 0.9);
    const driftZ = wind.dirZ * (0.45 + wind.intensity * 0.9);
    for (const puff of smokePuffs) {
      const origin = SMOKE_STACKS[puff.stackIndex];
      const u = (puff.phase + t * puff.speed) % 1;
      const rise = u * 2.15;
      const sway = Math.sin(t * 1.4 + puff.driftSeed + u * 3.2) * 0.14 * u;
      puff.sprite.position.set(
        origin[0] + driftX * u * 1.65 + sway,
        origin[1] + rise,
        origin[2] + driftZ * u * 1.65 + sway * 0.5
      );
      const scale = puff.baseScale * (0.65 + u * 2.45);
      puff.sprite.scale.set(scale, scale, 1);
      const fadeIn = Math.min(1, u * 5.5);
      const fadeOut = 1 - Math.pow(u, 1.35);
      puff.material.opacity = fadeIn * fadeOut * 0.22;
    }
  };

  updateSmokeSprites();

  const applyState = (state: TrainSceneState) => {
    locomotoraGroup.visible = state.groupVisibility.locomotora;
    vagonGroup.visible = state.groupVisibility.vagon;
    viasGroup.visible = state.groupVisibility.vias;
    vegetacionGroup.visible = state.groupVisibility.vegetacion;
    esqueletoGroup.visible = state.groupVisibility.esqueleto;

    const interior = isTrainViewInterior(state.viewId);
    locoExtGlassMesh.visible = !interior;
    wagonExtGlassMesh.visible = !interior;
    smokeGroup.visible = !interior && state.groupVisibility.locomotora;
  };

  const update = (dt: number, cameraPos: THREE.Vector3) => {
    stepTrainWind(wind, dt);
    sharedUniforms.uWindTime.value = wind.time;
    sharedUniforms.uWindVec.value.set(wind.dirX, wind.dirZ, wind.intensity);
    sharedUniforms.uAtmosParams.value.z = wind.time;

    const camLocalX = cameraPos.x / TRAIN_SCENE_SCALE;
    const camLocalY = cameraPos.y / TRAIN_SCENE_SCALE;
    const camLocalZ = cameraPos.z / TRAIN_SCENE_SCALE;
    sharedUniforms.uFogCenter.value.set(camLocalX, camLocalZ);

    _toCam
      .set(
        camLocalX - _convoyCenterLocal.x,
        camLocalY - _convoyCenterLocal.y,
        camLocalZ - _convoyCenterLocal.z
      )
      .normalize();
    sharedUniforms.uHalfVec.value.copy(_sunVec).add(_toCam).normalize();

    skyDome.position.copy(cameraPos);
    if (smokeGroup.visible) {
      updateSmokeSprites();
    }
  };

  const dispose = () => {
    for (const geo of geometriesToDispose) {
      geo.dispose();
    }
    for (const mat of materialsToDispose) {
      mat.dispose();
    }
    textures.dispose();
  };

  return {
    root,
    worldGroup,
    groups,
    applyState,
    update,
    dispose,
  };
}
