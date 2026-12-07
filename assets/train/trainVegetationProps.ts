import * as THREE from 'three';
import {
  buildStandaloneTrainVegetationGeometry,
  type TrainVegetationKind,
} from './trainForestBuilder';
import { createTrainWindState, stepTrainWind, type TrainWindState } from './trainLayout';
import { TRAIN_FILL_DIR, TRAIN_SUN_DIR, TRAIN_WORLD_FS, TRAIN_WORLD_VS } from './trainShaders';
import { createTrainTextureBundle, type TrainTextureBundle } from './trainTextures';

export type { TrainVegetationKind };

/**
 * Calibrated scale factors so each standalone vegetation specimen from El Último Tren
 * preserves authentic botanical proportions relative to Pedro (1.75 m tall) when placed
 * inside the Casa patio or alongside the train tracks:
 *  - Pino ocote: ~4.25 m tall (~2.4× Pedro)
 *  - Encino:     ~3.55 m tall (~2.0× Pedro)
 *  - Oyamel:     ~4.35 m tall (~2.5× Pedro)
 *  - Arbusto:    ~0.96 m tall (~waist-high next to Pedro)
 *  - Pasto:      ~0.55 m tall (~knee-high wild Sierra grass & ferns)
 */
export const TRAIN_VEGETATION_WORLD_SCALE: Record<TrainVegetationKind, number> = {
  pino_ocote: 0.44,
  encino: 0.58,
  oyamel: 0.42,
  arbusto_sierra: 0.68,
  pasto_sierra: 0.66,
};

export interface StandaloneTrainVegetationMaterialHandle {
  material: THREE.ShaderMaterial;
  textures: TrainTextureBundle;
  wind: TrainWindState;
  stepWind: (dt: number, cameraPos: THREE.Vector3) => void;
  dispose: () => void;
}

const _sunVec = new THREE.Vector3(...TRAIN_SUN_DIR).normalize();
const _fillVec = new THREE.Vector3(...TRAIN_FILL_DIR).normalize();

/**
 * Creates a single shared ShaderMaterial + procedural texture bundle used across ALL
 * standalone vegetation instances placed in the Scene Editor. Uses uFogMode = 3.0 so
 * trees keep El Último Tren's exact bark/needle textures, backlit translucency, ACES
 * filmic grading, and 4-species wind sway without train shadow boxes or Sierra fog.
 */
export function createStandaloneTrainVegetationMaterial(): StandaloneTrainVegetationMaterialHandle {
  const textures = createTrainTextureBundle();
  const wind = createTrainWindState();
  const halfVec = new THREE.Vector3()
    .copy(_sunVec)
    .add(new THREE.Vector3(0.4, 0.35, 0.85))
    .normalize();

  const uWindTime = { value: wind.time };
  const uWindVec = { value: new THREE.Vector3(wind.dirX, wind.dirZ, wind.intensity) };
  const uFogCenter = { value: new THREE.Vector2(0, 0) };
  const uAtmosParams = { value: new THREE.Vector3(0.0, 0.12, 0.0) };

  const material = new THREE.ShaderMaterial({
    vertexShader: TRAIN_WORLD_VS,
    fragmentShader: TRAIN_WORLD_FS,
    uniforms: {
      uLight: { value: _sunVec.clone() },
      uFillLight: { value: _fillVec.clone() },
      uHalfVec: { value: halfVec },
      uInteriorMode: { value: 0.0 },
      uWindTime,
      uWindAmp: { value: 1.0 },
      uWindVec,
      uCanopyLight: { value: 0.92 },
      uMaterialRange: { value: new THREE.Vector2(44.0, 0.88) },
      uFogCenter,
      // Matches standalone prop scale so wind sway amplitude matches native El Último Tren motion
      uSceneScale: { value: 0.6 },
      uHighlightTint: { value: new THREE.Vector3(0, 0, 0) },
      // Mode 3.0: standalone exterior vegetation (no train contact shadow, no Sierra distance fog)
      uFogMode: { value: 3.0 },
      uFogStart: { value: 60.0 },
      uFogEnd: { value: 180.0 },
      uAtmosParams,
      uSurfaceMap: { value: textures.surfaceMap },
      uFoliageMap: { value: textures.foliageMap },
    },
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  let elapsedSec = 0;
  const stepWind = (dt: number, cameraPos: THREE.Vector3) => {
    const safeDt = Math.max(0, Math.min(dt, 0.08));
    elapsedSec += safeDt;
    if (safeDt > 0) {
      stepTrainWind(wind, safeDt);
    }
    uWindTime.value = wind.time;
    uWindVec.value.set(wind.dirX, wind.dirZ, Math.max(0.28, wind.intensity));
    uFogCenter.value.set(cameraPos.x / 0.6, cameraPos.z / 0.6);
    uAtmosParams.value.z = elapsedSec;
  };

  return {
    material,
    textures,
    wind,
    stepWind,
    dispose: () => {
      material.dispose();
      textures.dispose();
    },
  };
}

export function createStandaloneTrainVegetationPrototype(
  kind: TrainVegetationKind,
  sharedMaterial: THREE.ShaderMaterial
): { group: THREE.Group; geometry: THREE.BufferGeometry } {
  const geometry = buildStandaloneTrainVegetationGeometry(kind);
  const scale = TRAIN_VEGETATION_WORLD_SCALE[kind];
  const mesh = new THREE.Mesh(geometry, sharedMaterial);
  mesh.name = `TrainVegetation_${kind}`;
  mesh.scale.setScalar(scale);
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  const group = new THREE.Group();
  group.name = `TrainVegetationGroup_${kind}`;
  group.add(mesh);
  return { group, geometry };
}
