import * as THREE from 'three';
import type { PropDimensions } from './propConfig';
import { createRoundedRectShape } from './propMaterials';

export interface DataPacketOptions {
  color?: string;
  scale?: number;
  visible?: boolean;
}

export interface DataPacketPropHandle {
  group: THREE.Group;
  bodyMaterial: THREE.MeshStandardMaterial;
  dimensions: PropDimensions;
  /** Changes ONLY this cube instance's color */
  setColor: (color: string) => void;
  /** Sets instance position (meters) */
  setInstancePosition: (x: number, y: number, z: number) => void;
  /** Sets uniform scale cleanly around bottom-center origin */
  setInstanceScale: (scale: number) => void;
  /** Shows or hides this specific packet instance (e.g. for packet loss) */
  setInstanceVisible: (visible: boolean) => void;
  dispose: () => void;
}

interface SharedPacketResources {
  cubeGeo: THREE.ExtrudeGeometry;
  bandGeo: THREE.BoxGeometry;
  topCapGeo: THREE.BoxGeometry;
  stripeGeo: THREE.BoxGeometry;
  accentMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
}

let cachedPacketRes: SharedPacketResources | null = null;

function getSharedPacketResources(): SharedPacketResources {
  if (cachedPacketRes) return cachedPacketRes;

  const size = 0.088;
  const bevel = 0.009;
  const shape = createRoundedRectShape(size - bevel * 2, size - bevel * 2, 0.012);
  const cubeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: size - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 10,
  });
  cubeGeo.rotateX(-Math.PI / 2);
  cubeGeo.computeBoundingBox();
  if (cubeGeo.boundingBox) {
    cubeGeo.translate(0, -cubeGeo.boundingBox.min.y, 0);
  }

  const bandGeo = new THREE.BoxGeometry(size + 0.002, 0.011, size + 0.002);
  const topCapGeo = new THREE.BoxGeometry(0.044, 0.004, 0.044);
  const stripeGeo = new THREE.BoxGeometry(0.036, 0.007, 0.004);

  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.25,
    roughness: 0.35,
    metalness: 0.05,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.62,
    metalness: 0.1,
  });

  cachedPacketRes = {
    cubeGeo,
    bandGeo,
    topCapGeo,
    stripeGeo,
    accentMat,
    trimMat,
  };
  return cachedPacketRes;
}

/**
 * Standalone stylized 3D data packet cube (0.088 m edge) with soft beveled edges.
 * - Origin: bottom-center (0, 0, 0)
 * - Shares geometry & trim materials across copies while giving every instance independent color,
 *   position, scale, and visibility controls.
 */
export function createDataPacketProp(options: DataPacketOptions = {}): DataPacketPropHandle {
  const res = getSharedPacketResources();

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(options.color ?? '#f97316'),
    roughness: 0.42,
    metalness: 0.06,
  });

  const group = new THREE.Group();
  group.name = 'prop_paquete_datos';

  const cubeMesh = new THREE.Mesh(res.cubeGeo, bodyMaterial);
  cubeMesh.name = 'packet_cube_body';
  cubeMesh.castShadow = true;
  cubeMesh.receiveShadow = true;
  group.add(cubeMesh);

  const bandMesh = new THREE.Mesh(res.bandGeo, res.trimMat);
  bandMesh.position.set(0, 0.044, 0);
  group.add(bandMesh);

  const topCap = new THREE.Mesh(res.topCapGeo, res.accentMat);
  topCap.position.set(0, 0.0885, 0);
  group.add(topCap);

  for (const sz of [-1, 1]) {
    const bar = new THREE.Mesh(res.stripeGeo, res.accentMat);
    bar.position.set(0, 0.062, sz * 0.0442);
    group.add(bar);
  }

  if (options.scale !== undefined) {
    group.scale.setScalar(options.scale);
  }
  if (options.visible !== undefined) {
    group.visible = options.visible;
  }

  group.userData = {
    forwardAxis: '+Z',
    origin: 'bottom-center',
  };

  return {
    group,
    bodyMaterial,
    dimensions: { width: 0.088, depth: 0.088, height: 0.089 },
    setColor: (color: string) => {
      bodyMaterial.color.set(color);
    },
    setInstancePosition: (x: number, y: number, z: number) => {
      group.position.set(x, y, z);
    },
    setInstanceScale: (scale: number) => {
      const s = Math.max(0.001, scale);
      group.scale.setScalar(s);
    },
    setInstanceVisible: (visible: boolean) => {
      group.visible = visible;
    },
    dispose: () => {
      bodyMaterial.dispose();
    },
  };
}
