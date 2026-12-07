import * as THREE from 'three';

export const ROAD_SURFACE_Y = 0.024;
export const ROAD_LANE_WIDTH = 0.20;
export const ROAD_CURB_WIDTH = 0.036;
export const ROAD_CURB_HEIGHT = 0.011;
export const STRAIGHT_ROAD_LENGTH = 0.80;
export const BOTTLENECK_ROAD_LENGTH = 1.00;

export interface ColorSwatchOption {
  id: string;
  label: string;
  hex: string;
}

export const VEHICLE_COLOR_PALETTE: readonly ColorSwatchOption[] = [
  { id: 'orange', label: 'Naranja', hex: '#f97316' },
  { id: 'blue', label: 'Azul', hex: '#0ea5e9' },
  { id: 'green', label: 'Verde', hex: '#22c55e' },
  { id: 'yellow', label: 'Amarillo', hex: '#eab308' },
  { id: 'red', label: 'Rojo', hex: '#ef4444' },
  { id: 'indigo', label: 'Morado', hex: '#6366f1' },
] as const;

export const PACKET_COLOR_PALETTE: readonly ColorSwatchOption[] = [
  { id: 'orange', label: 'Naranja', hex: '#f97316' },
  { id: 'cyan', label: 'Cian', hex: '#06b6d4' },
  { id: 'green', label: 'Verde', hex: '#22c55e' },
  { id: 'violet', label: 'Violeta', hex: '#8b5cf6' },
  { id: 'rose', label: 'Rojo', hex: '#f43f5e' },
  { id: 'amber', label: 'Ámbar', hex: '#f59e0b' },
] as const;

/**
 * Shared lightweight material & geometry pool for road props, vehicles, and data packets.
 * Allows instantiating many vehicles or data packets while reusing common GPU resources,
 * while each vehicle/packet clones ONLY its own body material for independent per-instance colors.
 */
export interface SharedVehicleResources {
  windowMat: THREE.MeshStandardMaterial;
  tireMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  bumperMat: THREE.MeshStandardMaterial;
  bedlinerMat: THREE.MeshStandardMaterial;
  carWheelGeo: THREE.CylinderGeometry;
  carRimGeo: THREE.CylinderGeometry;
  pickupWheelGeo: THREE.CylinderGeometry;
  pickupRimGeo: THREE.CylinderGeometry;
}

let cachedVehicleResources: SharedVehicleResources | null = null;

export function getSharedVehicleResources(): SharedVehicleResources {
  if (cachedVehicleResources) return cachedVehicleResources;

  const carWheelGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.018, 18);
  carWheelGeo.rotateZ(Math.PI / 2);
  const carRimGeo = new THREE.CylinderGeometry(0.0135, 0.0135, 0.0195, 14);
  carRimGeo.rotateZ(Math.PI / 2);

  const pickupWheelGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.021, 18);
  pickupWheelGeo.rotateZ(Math.PI / 2);
  const pickupRimGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.0225, 14);
  pickupRimGeo.rotateZ(Math.PI / 2);

  cachedVehicleResources = {
    windowMat: new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.24,
      metalness: 0.14,
    }),
    tireMat: new THREE.MeshStandardMaterial({
      color: 0x1e242d,
      roughness: 0.86,
      metalness: 0.02,
    }),
    rimMat: new THREE.MeshStandardMaterial({
      color: 0xd8dee8,
      roughness: 0.42,
      metalness: 0.28,
    }),
    headlightMat: new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: new THREE.Color(0xfef3c7),
      emissiveIntensity: 0.55,
      roughness: 0.22,
    }),
    taillightMat: new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: new THREE.Color(0xdc2626),
      emissiveIntensity: 0.42,
      roughness: 0.3,
    }),
    bumperMat: new THREE.MeshStandardMaterial({
      color: 0x2b323e,
      roughness: 0.7,
      metalness: 0.08,
    }),
    bedlinerMat: new THREE.MeshStandardMaterial({
      color: 0x272d37,
      roughness: 0.84,
      metalness: 0.04,
    }),
    carWheelGeo,
    carRimGeo,
    pickupWheelGeo,
    pickupRimGeo,
  };

  return cachedVehicleResources;
}

export function createRoadPaletteMaterials() {
  const asphalt = new THREE.MeshStandardMaterial({
    color: 0x454d59,
    roughness: 0.86,
    metalness: 0.02,
  });
  const baseSide = new THREE.MeshStandardMaterial({
    color: 0x9aa3b2,
    roughness: 0.82,
    metalness: 0.02,
  });
  const curb = new THREE.MeshStandardMaterial({
    color: 0xdce1e9,
    roughness: 0.72,
    metalness: 0.02,
  });
  const stripeWhite = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.65,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const stripeAmber = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.58,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  return {
    asphalt,
    baseSide,
    curb,
    stripeWhite,
    stripeAmber,
    dispose: () => {
      asphalt.dispose();
      baseSide.dispose();
      curb.dispose();
      stripeWhite.dispose();
      stripeAmber.dispose();
    },
  };
}

/**
 * Helper to create a clean flat painted arrow pointing strictly along +Z.
 */
export function createForwardArrowGeometry(length = 0.11, width = 0.056): THREE.ShapeGeometry {
  const shaftW = width * 0.34;
  const shaftLen = length * 0.55;
  const headLen = length * 0.45;
  const halfLen = length / 2;

  const shape = new THREE.Shape();
  // Shape in XY where +Y maps to -Z after rotateX(-PI/2), so build pointing +Y then rotateX(+PI/2)
  shape.moveTo(-shaftW / 2, -halfLen);
  shape.lineTo(shaftW / 2, -halfLen);
  shape.lineTo(shaftW / 2, -halfLen + shaftLen);
  shape.lineTo(width / 2, -halfLen + shaftLen);
  shape.lineTo(0, -halfLen + shaftLen + headLen);
  shape.lineTo(-width / 2, -halfLen + shaftLen);
  shape.lineTo(-shaftW / 2, -halfLen + shaftLen);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape);
  // Rotate so shape +Y points along +Z and normal faces +Y
  geo.rotateX(Math.PI / 2);
  // Flip triangle winding so top face (+Y) is front-facing
  const idx = geo.index;
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      const b = idx.getX(i + 1);
      const c = idx.getX(i + 2);
      idx.setX(i + 1, c);
      idx.setX(i + 2, b);
    }
    idx.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}
