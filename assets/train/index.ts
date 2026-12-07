export * from './trainLayout';
export { TRAIN_SUN_DIR, TRAIN_FILL_DIR, TRAIN_MORNING_HAZE } from './trainShaders';
export { createTrainScene, type TrainSceneHandle, type TrainSceneOptions, type TrainSceneState } from './trainScene';
export {
  TRAIN_VEGETATION_WORLD_SCALE,
  createStandaloneTrainVegetationMaterial,
  createStandaloneTrainVegetationPrototype,
  type StandaloneTrainVegetationMaterialHandle,
  type TrainVegetationKind,
} from './trainVegetationProps';
export { buildStandaloneTrainVegetationGeometry } from './trainForestBuilder';

