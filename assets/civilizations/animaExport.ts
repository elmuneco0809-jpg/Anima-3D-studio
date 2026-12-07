import * as THREE from 'three';
import { CIVILIZATION_SYSTEM_VERSION } from './civilizationTypes';

export const ANIMA_BUNDLE_FORMAT = 'anima-3d-asset-bundle' as const;

export interface SerializedBufferAttribute {
  itemSize: number;
  array: number[];
}

export interface SerializedBufferGeometryData {
  position: SerializedBufferAttribute;
  normal?: SerializedBufferAttribute;
  uv?: SerializedBufferAttribute;
  index?: number[];
}

export interface SerializedAnimaMaterial {
  id: string;
  type: 'MeshStandardMaterial' | 'MeshToonMaterial' | 'MeshBasicMaterial';
  color: string;
  roughness: number;
  metalness: number;
  opacity: number;
  transparent: boolean;
  emissive?: string;
}

export interface SerializedAnimaMeshNode {
  name: string;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  materialId?: string;
  geometry?: SerializedBufferGeometryData;
  children: SerializedAnimaMeshNode[];
}

export interface AnimaAssetExportBundle {
  format: typeof ANIMA_BUNDLE_FORMAT;
  version: string;
  exportedAt: string;
  id: string;
  name: string;
  category:
    | 'personaje_historico'
    | 'vestuario_historico'
    | 'objeto_historico'
    | 'escenario_historico'
    | 'bano_moderno'
    | 'ruta_comercial';
  compatibleAnimations: string[];
  dependencies: string[];
  configs: Record<string, unknown>;
  materials: SerializedAnimaMaterial[];
  root: SerializedAnimaMeshNode;
  stats: {
    meshCount: number;
    vertexCount: number;
    triangleCount: number;
  };
}

function serializeAttr(attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined): SerializedBufferAttribute | undefined {
  if (!attr) return undefined;
  const array: number[] = [];
  for (let i = 0; i < attr.count; i++) {
    array.push(Number(attr.getX(i).toFixed(5)));
    if (attr.itemSize >= 2) array.push(Number(attr.getY(i).toFixed(5)));
    if (attr.itemSize >= 3) array.push(Number(attr.getZ(i).toFixed(5)));
    if (attr.itemSize >= 4) array.push(Number(attr.getW(i).toFixed(5)));
  }
  return { itemSize: attr.itemSize, array };
}

function serializeGeometry(geo: THREE.BufferGeometry): SerializedBufferGeometryData {
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  const uv = geo.getAttribute('uv');
  const idx = geo.getIndex();
  return {
    position: serializeAttr(pos) ?? { itemSize: 3, array: [] },
    normal: serializeAttr(norm),
    uv: serializeAttr(uv),
    index: idx ? Array.from(idx.array as ArrayLike<number>) : undefined,
  };
}

/**
 * Serializes any live Three.js Object3D hierarchy (geometry vertex/normal/UV/index buffers,
 * PBR materials, child transforms, compatible animations, dependencies, and config JSON)
 * into a self-contained reconstructible ANIMA 3D Studio bundle.
 */
export function serializeObject3DToAnimaBundle(params: {
  object3D: THREE.Object3D;
  id: string;
  name: string;
  category: AnimaAssetExportBundle['category'];
  compatibleAnimations: readonly string[];
  dependencies?: readonly string[];
  configs?: Record<string, unknown>;
  maxMeshes?: number;
}): AnimaAssetExportBundle {
  const materialIndex = new Map<string, SerializedAnimaMaterial>();
  let meshCount = 0;
  let vertexCount = 0;
  let triangleCount = 0;
  const maxMeshes = params.maxMeshes ?? 400;

  const registerMaterial = (mat: THREE.Material): string => {
    const key = mat.uuid;
    if (materialIndex.has(key)) return key;
    const std = mat as THREE.MeshStandardMaterial;
    const colHex = std.color ? `#${std.color.getHexString()}` : '#cccccc';
    const emissiveHex = std.emissive && std.emissive.getHex() !== 0 ? `#${std.emissive.getHexString()}` : undefined;
    materialIndex.set(key, {
      id: key,
      type: mat.type === 'MeshToonMaterial' ? 'MeshToonMaterial' : mat.type === 'MeshBasicMaterial' ? 'MeshBasicMaterial' : 'MeshStandardMaterial',
      color: colHex,
      roughness: typeof std.roughness === 'number' ? Number(std.roughness.toFixed(3)) : 0.75,
      metalness: typeof std.metalness === 'number' ? Number(std.metalness.toFixed(3)) : 0.05,
      opacity: Number((mat.opacity ?? 1).toFixed(3)),
      transparent: Boolean(mat.transparent),
      emissive: emissiveHex,
    });
    return key;
  };

  const visit = (obj: THREE.Object3D): SerializedAnimaMeshNode => {
    const node: SerializedAnimaMeshNode = {
      name: obj.name || 'Node',
      position: [
        Number(obj.position.x.toFixed(4)),
        Number(obj.position.y.toFixed(4)),
        Number(obj.position.z.toFixed(4)),
      ],
      rotation: [
        Number(obj.rotation.x.toFixed(4)),
        Number(obj.rotation.y.toFixed(4)),
        Number(obj.rotation.z.toFixed(4)),
      ],
      scale: [
        Number(obj.scale.x.toFixed(4)),
        Number(obj.scale.y.toFixed(4)),
        Number(obj.scale.z.toFixed(4)),
      ],
      children: [],
    };

    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && meshCount < maxMeshes) {
      meshCount += 1;
      const geoData = serializeGeometry(mesh.geometry);
      node.geometry = geoData;
      const vCount = mesh.geometry.getAttribute('position')?.count ?? 0;
      vertexCount += vCount;
      triangleCount += geoData.index ? Math.floor(geoData.index.length / 3) : Math.floor(vCount / 3);
      const firstMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (firstMat) {
        node.materialId = registerMaterial(firstMat);
      }
    }

    for (const child of obj.children) {
      node.children.push(visit(child));
    }
    return node;
  };

  const root = visit(params.object3D);

  return {
    format: ANIMA_BUNDLE_FORMAT,
    version: CIVILIZATION_SYSTEM_VERSION,
    exportedAt: new Date().toISOString(),
    id: params.id,
    name: params.name,
    category: params.category,
    compatibleAnimations: [...params.compatibleAnimations],
    dependencies: [...(params.dependencies ?? [])],
    configs: params.configs ?? {},
    materials: Array.from(materialIndex.values()),
    root,
    stats: {
      meshCount,
      vertexCount,
      triangleCount,
    },
  };
}

/** Reconstructs a live Three.js Object3D tree from an exported AnimaAssetExportBundle (used in verification tests & import). */
export function reconstructObject3DFromAnimaBundle(bundle: AnimaAssetExportBundle): THREE.Group {
  const mats = new Map<string, THREE.Material>();
  for (const m of bundle.materials) {
    mats.set(
      m.id,
      new THREE.MeshStandardMaterial({
        color: m.color,
        roughness: m.roughness,
        metalness: m.metalness,
        transparent: m.transparent,
        opacity: m.opacity,
        emissive: m.emissive ? new THREE.Color(m.emissive) : new THREE.Color(0x000000),
      })
    );
  }

  const buildNode = (n: SerializedAnimaMeshNode): THREE.Object3D => {
    let obj: THREE.Object3D;
    if (n.geometry) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(n.geometry.position.array, n.geometry.position.itemSize)
      );
      if (n.geometry.normal) {
        geo.setAttribute(
          'normal',
          new THREE.Float32BufferAttribute(n.geometry.normal.array, n.geometry.normal.itemSize)
        );
      } else {
        geo.computeVertexNormals();
      }
      if (n.geometry.uv) {
        geo.setAttribute(
          'uv',
          new THREE.Float32BufferAttribute(n.geometry.uv.array, n.geometry.uv.itemSize)
        );
      }
      if (n.geometry.index) {
        geo.setIndex(n.geometry.index);
      }
      const mat = (n.materialId && mats.get(n.materialId)) || new THREE.MeshStandardMaterial({ color: '#cccccc' });
      obj = new THREE.Mesh(geo, mat);
    } else {
      obj = new THREE.Group();
    }
    obj.name = n.name;
    obj.position.set(n.position[0], n.position[1], n.position[2]);
    obj.rotation.set(n.rotation[0], n.rotation[1], n.rotation[2]);
    obj.scale.set(n.scale[0], n.scale[1], n.scale[2]);
    for (const c of n.children) {
      obj.add(buildNode(c));
    }
    return obj;
  };

  const wrapper = new THREE.Group();
  wrapper.name = bundle.name;
  wrapper.add(buildNode(bundle.root));
  return wrapper;
}
