import * as THREE from 'three';
import type { StandalonePropHandle } from './desk';

/**
 * Builds Pedro's standalone ergonomic rounded cartoon 3D mouse (0.11 m long × 0.064 m wide × 0.039 m tall)
 * with tactile grooved scroll wheel, crisp button seams, and flat glide skates grounded at y = 0.000.
 */
export function createMouseProp(): StandalonePropHandle {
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

  const shellMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe4e8f0,
      roughness: 0.46,
      metalness: 0.04,
    })
  );

  const lowerSkirtMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x303846,
      roughness: 0.65,
      metalness: 0.06,
    })
  );

  const wheelTireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e242e,
      roughness: 0.8,
      metalness: 0.04,
    })
  );

  const wheelAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.42,
      metalness: 0.12,
    })
  );

  const seamMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x525d70,
      roughness: 0.72,
    })
  );

  const group = new THREE.Group();
  group.name = 'prop_raton';

  const mouseW = 0.064;
  const mouseL = 0.110;
  const mouseH = 0.0385;

  // 1. Sculpted ergonomic dome shell (fuller palm arch toward +Z rear, sleek tapered click nose toward -Z front)
  const domeGeo = trackGeo(new THREE.SphereGeometry(1, 36, 26));
  const pos = domeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i);
    const ny = pos.getY(i);
    const nz = pos.getZ(i);

    // Flatten bottom cleanly so it sits flush on the desk skirt
    const clampedY = Math.max(-0.08, ny);

    // Slight waist taper near middle & gently fuller palm back (+Z)
    const widthProfile = 1 - 0.08 * Math.exp(-Math.pow(nz + 0.1, 2) / 0.18);
    let x = nx * (mouseW / 2) * widthProfile;
    let z = nz * (mouseL / 2);

    // Ergonomic arch: highest slightly behind center (+Z ~ 0.15), tapering smoothly down to front click nose (-Z)
    let y = (clampedY + 0.08) * (mouseH / 1.08);
    if (ny > 0) {
      const palmArch = 1 + 0.10 * nz - 0.14 * Math.pow(Math.max(0, -nz), 1.4);
      y *= Math.max(0.45, palmArch);
      // Subtle center ridge softening
      y += 0.002 * Math.cos(nx * Math.PI * 0.5) * Math.max(0, ny);
    }

    // Subtle soft tuck on lower perimeter
    if (ny < 0.05) {
      x *= 0.94;
      z *= 0.96;
    }

    pos.setXYZ(i, x, y, z);
  }
  domeGeo.computeBoundingBox();
  if (domeGeo.boundingBox) {
    domeGeo.translate(0, 0.002 - domeGeo.boundingBox.min.y, 0);
  }
  domeGeo.computeVertexNormals();

  const shellMesh = new THREE.Mesh(domeGeo, shellMat);
  shellMesh.name = 'mouse_top_shell';
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  group.add(shellMesh);

  // 2. Dark matte lower base skirt grounded at y = 0.000
  const skirtGeo = trackGeo(new THREE.CylinderGeometry(0.029, 0.028, 0.0045, 28));
  skirtGeo.scale(1.0, 1.0, (mouseL * 0.46) / 0.029);
  const skirtMesh = new THREE.Mesh(skirtGeo, lowerSkirtMat);
  skirtMesh.name = 'mouse_base_skirt';
  skirtMesh.position.set(0, 0.00225, 0);
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  // 3. Crisp Left / Right click divider & transversal seam (clearly visible in close-up)
  const centerSeamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.011, -0.052),
    new THREE.Vector3(0, 0.025, -0.036),
    new THREE.Vector3(0, 0.0335, -0.010),
  ]);
  const centerSeamGeo = trackGeo(new THREE.TubeGeometry(centerSeamCurve, 14, 0.001, 6, false));
  const centerSeam = new THREE.Mesh(centerSeamGeo, seamMat);
  group.add(centerSeam);

  const crossSeamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.029, 0.020, -0.011),
    new THREE.Vector3(-0.015, 0.0315, -0.010),
    new THREE.Vector3(0, 0.0335, -0.010),
    new THREE.Vector3(0.015, 0.0315, -0.010),
    new THREE.Vector3(0.029, 0.020, -0.011),
  ]);
  const crossSeamGeo = trackGeo(new THREE.TubeGeometry(crossSeamCurve, 16, 0.0009, 6, false));
  const crossSeam = new THREE.Mesh(crossSeamGeo, seamMat);
  group.add(crossSeam);

  // 4. Recessed scroll-wheel housing + tactile grooved rubber scroll wheel
  const wheelWellGeo = trackGeo(new THREE.CapsuleGeometry(0.0052, 0.014, 6, 12));
  wheelWellGeo.rotateX(Math.PI / 2);
  const wheelWell = new THREE.Mesh(wheelWellGeo, lowerSkirtMat);
  wheelWell.position.set(0, 0.0265, -0.028);
  group.add(wheelWell);

  const wheelGroup = new THREE.Group();
  wheelGroup.name = 'mouse_scroll_wheel';
  wheelGroup.position.set(0, 0.0285, -0.028);

  const wheelRadius = 0.0095;
  const wheelWidth = 0.0074;
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 24));
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMesh = new THREE.Mesh(wheelGeo, wheelTireMat);
  wheelMesh.castShadow = true;
  wheelGroup.add(wheelMesh);

  // Subtle orange center accent rings on wheel flanks (matches IntechNology identity)
  const rimGeo = trackGeo(new THREE.TorusGeometry(wheelRadius * 0.72, 0.0012, 8, 20));
  rimGeo.rotateY(Math.PI / 2);
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(rimGeo, wheelAccentMat);
    rim.position.x = s * (wheelWidth * 0.46);
    wheelGroup.add(rim);
  }

  // Sculpted tactile tread notches around scroll wheel
  const notchGeo = trackGeo(new THREE.BoxGeometry(wheelWidth * 0.86, 0.0014, 0.0018));
  const notchCount = 12;
  for (let i = 0; i < notchCount; i++) {
    const angle = (i / notchCount) * Math.PI * 2;
    const notch = new THREE.Mesh(notchGeo, lowerSkirtMat);
    notch.position.set(0, Math.cos(angle) * wheelRadius, Math.sin(angle) * wheelRadius);
    notch.rotation.x = angle;
    wheelGroup.add(notch);
  }
  group.add(wheelGroup);

  // Subtle DPI button behind scroll wheel
  const dpiGeo = trackGeo(new THREE.CapsuleGeometry(0.0022, 0.005, 4, 8));
  dpiGeo.rotateX(Math.PI / 2);
  const dpiMesh = new THREE.Mesh(dpiGeo, lowerSkirtMat);
  dpiMesh.position.set(0, 0.0342, -0.002);
  group.add(dpiMesh);

  // Normalize strictly to y = 0.000
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  for (const child of group.children) {
    child.position.y -= box.min.y;
  }
  group.updateMatrixWorld(true);
  const finalBox = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  finalBox.getSize(size);

  return {
    group,
    dimensions: {
      width: Number(size.x.toFixed(3)),
      depth: Number(size.z.toFixed(3)),
      height: Number(size.y.toFixed(3)),
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
