import * as THREE from 'three';
import {
  createHouseChairProp,
  createHouseLampProp,
  createHousePhoneProp,
  createHouseTableProp,
} from '../../assets/house';
import {
  createBottleneckRoadProp,
  createCarProp,
  createChairProp,
  createDataPacketProp,
  createDeskProp,
  createKeyboardProp,
  createMonitorProp,
  createMouseProp,
  createPedroToolsProp,
  createPickupProp,
  createRouterProp,
  createStraightRoadProp,
  type MonitorScreenMode,
  type RouterLedMap,
} from '../../assets/props';
import {
  createStandaloneTrainVegetationMaterial,
  createStandaloneTrainVegetationPrototype,
  type StandaloneTrainVegetationMaterialHandle,
  type TrainVegetationKind,
} from '../../assets/train';
import {
  EDITABLE_PROP_CATALOG,
  isAnimatedWindProp,
  type EditablePropId,
} from './sceneEditorState';

export interface PlacedPropRuntime {
  id: string;
  propId: EditablePropId;
  root: THREE.Group;
  footprintRadius: number;
  height: number;
  animatedWind: boolean;
  /** Lightweight instance cleanup (does NOT dispose pooled shared GPU resources). */
  dispose: () => void;
}

export interface CreatePlacedPropOptions {
  maxAnisotropy: number;
  monitorMode: MonitorScreenMode;
  routerLeds: RouterLedMap;
  carColor: string;
  pickupColor: string;
  packetColor: string;
}

interface PooledPropPrototype {
  group: THREE.Group;
  footprintRadius: number;
  height: number;
  baseOffsetY: number;
  isFoliageCanopy: boolean;
  animatedWind: boolean;
  dispose: () => void;
}

export interface SceneAssetPoolHandle {
  spawnInstance: (id: string, propId: EditablePropId) => PlacedPropRuntime;
  stepWind: (dt: number, cameraPos: THREE.Vector3) => void;
  hasInitializedVegetation: () => boolean;
  dispose: () => void;
}

const TRAIN_VEG_PROP_IDS: ReadonlySet<EditablePropId> = new Set<EditablePropId>([
  'pino_ocote',
  'encino',
  'oyamel',
  'arbusto_sierra',
  'pasto_sierra',
]);

function isTrainVegetationPropId(id: EditablePropId): id is TrainVegetationKind {
  return TRAIN_VEG_PROP_IDS.has(id);
}

/**
 * Shared GPU resource pool for the Scene Editor library.
 * Each asset prototype's BufferGeometry, Material, and Texture are created ONCE on first
 * spawn and reused by reference across every independent copy in the scene. All train
 * vegetation items additionally share a single wind ShaderMaterial + procedural texture bundle.
 */
export function createSceneAssetPool(options: CreatePlacedPropOptions): SceneAssetPoolHandle {
  const prototypes = new Map<EditablePropId, PooledPropPrototype>();
  let sharedVegMatHandle: StandaloneTrainVegetationMaterialHandle | null = null;

  const ensureVegetationMaterial = (): StandaloneTrainVegetationMaterialHandle => {
    if (!sharedVegMatHandle) {
      sharedVegMatHandle = createStandaloneTrainVegetationMaterial();
    }
    return sharedVegMatHandle;
  };

  const getOrCreatePrototype = (propId: EditablePropId): PooledPropPrototype => {
    const existing = prototypes.get(propId);
    if (existing) return existing;

    let group: THREE.Group;
    let disposeProto: () => void;
    let isFoliageCanopy = false;

    if (isTrainVegetationPropId(propId)) {
      const vegHandle = ensureVegetationMaterial();
      const vegProto = createStandaloneTrainVegetationPrototype(propId, vegHandle.material);
      group = vegProto.group;
      isFoliageCanopy = true;
      disposeProto = () => {
        vegProto.geometry.dispose();
      };
    } else {
      let handle: { group: THREE.Group; dispose: () => void };
      switch (propId) {
        case 'mesa_casa':
          handle = createHouseTableProp();
          break;
        case 'silla_casa':
          handle = createHouseChairProp();
          break;
        case 'lampara_casa':
          handle = createHouseLampProp();
          break;
        case 'celular':
          handle = createHousePhoneProp();
          break;
        case 'herramientas':
          handle = createPedroToolsProp();
          break;
        case 'escritorio':
          handle = createDeskProp({ maxAnisotropy: options.maxAnisotropy });
          break;
        case 'silla':
          handle = createChairProp({ maxAnisotropy: options.maxAnisotropy });
          break;
        case 'monitor':
          handle = createMonitorProp({
            maxAnisotropy: options.maxAnisotropy,
            initialMode: options.monitorMode,
          });
          break;
        case 'teclado':
          handle = createKeyboardProp();
          break;
        case 'raton':
          handle = createMouseProp();
          break;
        case 'router':
          handle = createRouterProp({
            maxAnisotropy: options.maxAnisotropy,
            initialLeds: options.routerLeds,
          });
          break;
        case 'tramo_recto':
          handle = createStraightRoadProp();
          break;
        case 'estrechamiento':
          handle = createBottleneckRoadProp();
          break;
        case 'auto':
          handle = createCarProp({ color: options.carColor });
          break;
        case 'camioneta':
          handle = createPickupProp({ color: options.pickupColor });
          break;
        case 'paquete_datos':
          handle = createDataPacketProp({ color: options.packetColor });
          break;
      }
      group = handle.group;
      disposeProto = handle.dispose;
    }

    // Measure exact bounding box once so every spawned copy rests flush at local y = 0
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    const catalogMeta = EDITABLE_PROP_CATALOG[propId];
    let footprintRadius = catalogMeta.footprintRadius;
    let height = catalogMeta.approxHeight;
    let baseOffsetY = 0;

    if (!box.isEmpty()) {
      const size = new THREE.Vector3();
      box.getSize(size);
      baseOffsetY = -box.min.y;
      height = Math.max(0.025, size.y);
      // For trees, keep gizmo ring anchored sensibly around the trunk/lower crown
      if (isFoliageCanopy) {
        footprintRadius = catalogMeta.footprintRadius;
      } else {
        footprintRadius = Math.max(0.11, Math.hypot(size.x * 0.5, size.z * 0.5));
      }
    }

    const proto: PooledPropPrototype = {
      group,
      footprintRadius,
      height,
      baseOffsetY,
      isFoliageCanopy,
      animatedWind: isAnimatedWindProp(propId),
      dispose: disposeProto,
    };
    prototypes.set(propId, proto);
    return proto;
  };

  const spawnInstance = (id: string, propId: EditablePropId): PlacedPropRuntime => {
    const proto = getOrCreatePrototype(propId);
    // THREE.Object3D.clone(true) duplicates lightweight transform nodes while sharing
    // BufferGeometry, Material, and Texture instances by reference across all copies!
    const instanceGroup = proto.group.clone(true);
    instanceGroup.position.y += proto.baseOffsetY;

    const root = new THREE.Group();
    root.name = `ScenePlaced_${propId}_${id}`;
    root.userData.sceneElementId = id;
    root.userData.isFoliageCanopy = proto.isFoliageCanopy;
    root.add(instanceGroup);

    root.traverse((obj) => {
      obj.userData.sceneElementId = id;
      if (proto.isFoliageCanopy) {
        obj.userData.isFoliageCanopy = true;
      }
    });

    return {
      id,
      propId,
      root,
      footprintRadius: proto.footprintRadius,
      height: proto.height,
      animatedWind: proto.animatedWind,
      dispose: () => {
        // Shared geometries/materials stay alive in the pool for remaining & future instances.
        root.clear();
      },
    };
  };

  return {
    spawnInstance,
    stepWind: (dt, cameraPos) => {
      sharedVegMatHandle?.stepWind(dt, cameraPos);
    },
    hasInitializedVegetation: () => sharedVegMatHandle !== null,
    dispose: () => {
      for (const proto of prototypes.values()) {
        proto.dispose();
      }
      prototypes.clear();
      if (sharedVegMatHandle) {
        sharedVegMatHandle.dispose();
        sharedVegMatHandle = null;
      }
    },
  };
}

export interface SelectionGizmoHandle {
  group: THREE.Group;
  hitTargets: THREE.Object3D[];
  updateTarget: (
    pos: { x: number; y: number; z: number },
    footprintRadius: number,
    dragging: boolean
  ) => void;
  dispose: () => void;
}

export function createSelectionGizmo(): SelectionGizmoHandle {
  const group = new THREE.Group();
  group.name = 'SceneEditor_SelectionGizmo';
  group.visible = false;
  group.userData.isSceneEditorGizmo = true;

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

  // Translucent center move pad (gives obvious finger target on iPhone)
  const padGeo = trackGeo(new THREE.CircleGeometry(1, 40));
  padGeo.rotateX(-Math.PI / 2);
  const padMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#f97316',
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      side: THREE.DoubleSide,
    })
  );
  const padMesh = new THREE.Mesh(padGeo, padMat);
  padMesh.position.y = 0.015;
  padMesh.renderOrder = 10;
  group.add(padMesh);

  // Crisp outer white halo ring for contrast against both dark wood and bright patio stone
  const haloGeo = trackGeo(new THREE.RingGeometry(0.95, 1.09, 48));
  haloGeo.rotateX(-Math.PI / 2);
  const haloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      side: THREE.DoubleSide,
    })
  );
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.position.y = 0.017;
  haloMesh.renderOrder = 11;
  group.add(haloMesh);

  // Primary signature orange selection ring
  const ringGeo = trackGeo(new THREE.RingGeometry(0.97, 1.07, 48));
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ea580c',
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      side: THREE.DoubleSide,
    })
  );
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.y = 0.02;
  ringMesh.renderOrder = 12;
  group.add(ringMesh);

  // 4 cardinal horizontal move arrow tabs around the ring
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0.2);
  arrowShape.lineTo(0.14, 0);
  arrowShape.lineTo(-0.14, 0);
  arrowShape.closePath();

  const arrowGeo = trackGeo(new THREE.ShapeGeometry(arrowShape));
  arrowGeo.rotateX(-Math.PI / 2);
  const arrowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ea580c',
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -7,
    })
  );

  const arrowGroup = new THREE.Group();
  const cardinalAngles = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  for (const angle of cardinalAngles) {
    const holder = new THREE.Group();
    holder.rotation.y = angle;
    const arrow = new THREE.Mesh(arrowGeo, arrowMat);
    arrow.position.set(0, 0.024, 1.12);
    arrow.rotation.y = Math.PI;
    arrow.renderOrder = 13;
    holder.add(arrow);
    arrowGroup.add(holder);
  }
  group.add(arrowGroup);

  // Touch-friendly invisible hit-proxy cylinder aligned closely with the orange ring + arrows
  const hitGeo = trackGeo(new THREE.CylinderGeometry(1.18, 1.18, 0.24, 24));
  const hitMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ea580c',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  const hitProxy = new THREE.Mesh(hitGeo, hitMat);
  hitProxy.position.y = 0.11;
  hitProxy.userData.isMoveGizmo = true;
  hitProxy.userData.isSceneEditorGizmo = true;
  group.add(hitProxy);

  group.traverse((obj) => {
    obj.userData.isSceneEditorGizmo = true;
    obj.userData.isMoveGizmo = true;
  });

  const updateTarget = (
    pos: { x: number; y: number; z: number },
    footprintRadius: number,
    dragging: boolean
  ) => {
    const ringRadius = Math.max(0.26, Math.min(1.18, footprintRadius * 1.05));
    group.position.set(pos.x, pos.y, pos.z);
    group.scale.set(ringRadius, 1, ringRadius);

    padMat.opacity = dragging ? 0.34 : 0.16;
    ringMat.color.set(dragging ? '#f97316' : '#ea580c');
    arrowMat.color.set(dragging ? '#f97316' : '#ea580c');
  };

  return {
    group,
    hitTargets: [hitProxy, ringMesh, padMesh, arrowGroup],
    updateTarget,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}

function isObjectBranchVisible(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

function hasExcludedAncestor(obj: THREE.Object3D, excludeId: string | null): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur.userData?.isSceneEditorGizmo) return true;
    if (excludeId && cur.userData?.sceneElementId === excludeId) return true;
    if (excludeId === 'pedro' && cur.userData?.isPedroSelectable) return true;
    cur = cur.parent;
  }
  return false;
}

function isSolidFrontSurfaceMesh(mesh: THREE.Mesh): boolean {
  if (!mesh.visible) return false;
  if (mesh.userData?.isFoliageCanopy) return false;
  const mat = mesh.material;
  const mats = Array.isArray(mat) ? mat : [mat];
  if (mats.length === 0) return false;

  // Skip BackSide toon outline shells and pure transparent shadow/glass decals
  return mats.some((m) => {
    if (!m) return false;
    if (m.side === THREE.BackSide) return false;
    if (m.transparent && m.opacity < 0.42) return false;
    if (m.depthWrite === false && m.transparent) return false;
    return true;
  });
}

const _normalMatrix = new THREE.Matrix3();
const _worldNormal = new THREE.Vector3();

export interface SurfacePickHit {
  point: THREE.Vector3;
  normal: THREE.Vector3;
  objectName: string;
}

export function findUpwardSurfaceHit(
  raycaster: THREE.Raycaster,
  candidateRoots: THREE.Object3D[],
  excludeElementId: string | null
): SurfacePickHit | null {
  const meshes: THREE.Mesh[] = [];
  for (const root of candidateRoots) {
    if (!root || !isObjectBranchVisible(root)) continue;
    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      if (!isObjectBranchVisible(mesh)) return;
      if (hasExcludedAncestor(mesh, excludeElementId)) return;
      if (!isSolidFrontSurfaceMesh(mesh)) return;
      // Skip giant sky domes or terrain backdrop spheres
      const lowerName = (mesh.name || '').toLowerCase();
      if (lowerName.includes('sky') || lowerName.includes('shadow') || lowerName.includes('fog')) {
        return;
      }
      meshes.push(mesh);
    });
  }

  if (meshes.length === 0) return null;

  const hits = raycaster.intersectObjects(meshes, false);
  for (const hit of hits) {
    if (!hit.face) continue;
    _normalMatrix.getNormalMatrix(hit.object.matrixWorld);
    _worldNormal.copy(hit.face.normal).applyMatrix3(_normalMatrix).normalize();

    // Accept upward-facing surfaces (table tops, desks, benches, counters, crates, floors)
    if (_worldNormal.y >= 0.65) {
      return {
        point: hit.point.clone(),
        normal: _worldNormal.clone(),
        objectName: hit.object.name || 'Superficie',
      };
    }
  }
  return null;
}

export function findSelectableElementHit(
  raycaster: THREE.Raycaster,
  pedroRoots: THREE.Object3D[],
  placedRuntimes: Iterable<PlacedPropRuntime>
): 'pedro' | string | null {
  const targets: THREE.Object3D[] = [];

  for (const root of pedroRoots) {
    if (root && isObjectBranchVisible(root)) {
      targets.push(root);
    }
  }
  for (const runtime of placedRuntimes) {
    if (isObjectBranchVisible(runtime.root)) {
      targets.push(runtime.root);
    }
  }

  if (targets.length === 0) return null;

  const hits = raycaster.intersectObjects(targets, true);
  for (const hit of hits) {
    let cur: THREE.Object3D | null = hit.object;
    while (cur) {
      if (cur.userData?.isSceneEditorGizmo) break;
      if (typeof cur.userData?.sceneElementId === 'string') {
        return cur.userData.sceneElementId;
      }
      if (cur.userData?.isPedroSelectable) {
        return 'pedro';
      }
      cur = cur.parent;
    }
  }

  return null;
}
