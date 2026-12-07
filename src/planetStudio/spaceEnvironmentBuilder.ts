/**
 * Deep Space Environment & Keplerian Orbit Line Builder — Planet Studio v1.0
 *
 * Procedurally creates starfields, stylized Milky Way galactic band, subtle deep-space nebulae,
 * distant solar disc glow, and 3D Keplerian orbit overlays with periapsis/apoapsis markers.
 */

import * as THREE from 'three';
import { createSeededRng } from './solarSystemCatalog';
import type { PlanetQualityProfileId, SpaceEnvironmentPresetId } from './planetTypes';
import type { Vec3Tuple } from '../physics';

export interface SpaceEnvironmentRig {
  group: THREE.Group;
  dispose: () => void;
}

export function buildSpaceEnvironment(
  preset: SpaceEnvironmentPresetId,
  quality: PlanetQualityProfileId = 'balanced'
): SpaceEnvironmentRig {
  const group = new THREE.Group();
  group.name = `space-env-${preset}`;
  const rng = createSeededRng(preset.length * 733 + 42);

  const starBaseCount =
    quality === 'mobile' ? 750 : quality === 'cinematic' ? 2400 : 1400;
  const starCount =
    preset === 'campo_estelar' || preset === 'banda_galactica'
      ? Math.round(starBaseCount * 1.45)
      : starBaseCount;

  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const starPalette = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#dbeafe'),
    new THREE.Color('#fde68a'),
    new THREE.Color('#fed7aa'),
    new THREE.Color('#bae6fd'),
  ];

  for (let i = 0; i < starCount; i++) {
    const inBand =
      (preset === 'banda_galactica' || preset === 'nebulosa_cinematografica') &&
      i < starCount * 0.42;

    const u = rng();
    const v = rng();
    const theta = u * Math.PI * 2;
    let phi = Math.acos(2 * v - 1);

    if (inBand) {
      // Concentrate stars along a tilted galactic equator band
      const bandOffset = (rng() - 0.5) * 0.28 + (rng() - 0.5) * 0.14;
      phi = Math.PI * 0.5 + bandOffset;
    }

    const r = 130 + rng() * 90;
    let x = r * Math.sin(phi) * Math.cos(theta);
    let y = r * Math.cos(phi);
    let z = r * Math.sin(phi) * Math.sin(theta);

    if (inBand) {
      // Tilt galactic plane by ~32 deg
      const tilt = 0.56;
      const ny = y * Math.cos(tilt) - z * Math.sin(tilt);
      const nz = y * Math.sin(tilt) + z * Math.cos(tilt);
      y = ny;
      z = nz;
    }

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    const c = starPalette[Math.floor(rng() * starPalette.length)];
    const brightness = 0.48 + rng() * 0.52;
    colors[i * 3] = c.r * brightness;
    colors[i * 3 + 1] = c.g * brightness;
    colors[i * 3 + 2] = c.b * brightness;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const starMat = new THREE.PointsMaterial({
    size: quality === 'mobile' ? 1.15 : 1.0,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.name = 'deep-space-stars';
  group.add(stars);

  // Subtle stylized galactic band or cinematic nebula dome backdrop
  if (
    preset === 'banda_galactica' ||
    preset === 'nebulosa_cinematografica' ||
    preset === 'sistema_personalizado'
  ) {
    const nebulaGeo = new THREE.SphereGeometry(185, 28, 18);
    const primaryCol =
      preset === 'nebulosa_cinematografica'
        ? new THREE.Color('#233a6e')
        : preset === 'sistema_personalizado'
          ? new THREE.Color('#2c2459')
          : new THREE.Color('#192847');
    const accentCol =
      preset === 'nebulosa_cinematografica'
        ? new THREE.Color('#6b325c')
        : preset === 'sistema_personalizado'
          ? new THREE.Color('#1c566e')
          : new THREE.Color('#2c4470');

    const nebulaMat = new THREE.ShaderMaterial({
      uniforms: {
        uColorA: { value: primaryCol },
        uColorB: { value: accentCol },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec3 vDir;
        void main() {
          // Tilted galactic band gradient
          float plane = abs(vDir.y * 0.84 - vDir.z * 0.54);
          float band = exp(-plane * 5.2);
          float swirl = 0.5 + 0.5 * sin(vDir.x * 4.0 + vDir.z * 3.0);
          vec3 col = mix(uColorA, uColorB, swirl) * band * 0.58;
          gl_FragColor = vec4(col, band * 0.42);
        }
      `,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const nebula = new THREE.Mesh(nebulaGeo, nebulaMat);
    nebula.name = 'galactic-nebula-shell';
    group.add(nebula);
  }

  const dispose = () => {
    group.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
        else m.material.dispose();
      }
    });
  };

  return { group, dispose };
}

/**
 * Builds a 3D Keplerian orbital ellipse line + optional periapsis (cyan) & apoapsis (amber) markers.
 */
export function buildOrbitLineOverlay(
  normalizedPoints: readonly Vec3Tuple[],
  visualOrbitRadius: number,
  colorHex: string,
  periapsisNormalized?: Vec3Tuple,
  apoapsisNormalized?: Vec3Tuple,
  showApsides = false
): THREE.Group {
  const group = new THREE.Group();
  const pts = normalizedPoints.map(
    (p) =>
      new THREE.Vector3(
        p.x * visualOrbitRadius,
        p.y * visualOrbitRadius,
        p.z * visualOrbitRadius
      )
  );
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity: 0.42,
  });
  group.add(new THREE.Line(geo, mat));

  if (showApsides && periapsisNormalized && apoapsisNormalized) {
    const markerGeo = new THREE.SphereGeometry(Math.max(0.08, visualOrbitRadius * 0.012), 10, 10);
    const periMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const periMesh = new THREE.Mesh(markerGeo, periMat);
    periMesh.position.set(
      periapsisNormalized.x * visualOrbitRadius,
      periapsisNormalized.y * visualOrbitRadius,
      periapsisNormalized.z * visualOrbitRadius
    );
    group.add(periMesh);

    const apoMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const apoMesh = new THREE.Mesh(markerGeo.clone(), apoMat);
    apoMesh.position.set(
      apoapsisNormalized.x * visualOrbitRadius,
      apoapsisNormalized.y * visualOrbitRadius,
      apoapsisNormalized.z * visualOrbitRadius
    );
    group.add(apoMesh);
  }

  return group;
}
