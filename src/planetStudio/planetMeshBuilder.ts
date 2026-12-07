/**
 * Composite 3D Planetary Mesh Builder — Planet Studio v1.0
 *
 * Style: CINEMATIC STYLIZED LOW POLY SPACE (no black outlines by default).
 * Builds a complete disposable Three.js assembly for any CelestialBodyProfile:
 * - Surface PBR mesh (with optional cutaway wedge / hemisphere for Planetary Interior Studio)
 * - Night-hemisphere city-lights overlay (glows ONLY on the dark side relative to uSunDirection!)
 * - Independent rotating cloud sphere
 * - Custom Rayleigh-inspired Fresnel atmosphere ShaderMaterial responding to live uSunDirection
 * - Procedural multi-band planetary rings + instanced ice/rock ring dust particles
 * - Concentric interior layers (Corteza, Manto sólido convectivo, Núcleo externo, Núcleo interno)
 * - 3D Overlays: axial tilt pole rod, radial gravity vector arrows, and latitude inertia velocity arrows
 *   + conceptual momentum drift particles for Demo 08 ("La Tierra deja de girar").
 */

import * as THREE from 'three';
import { computeSurfaceGravityMs2, computeTangentialVelocityAtLatitude } from '../physics';
import { generatePlanetTextures, type PlanetTextureBundle } from './planetTextureGenerator';
import type {
  CelestialBodyProfile,
  OverlayVisibilityConfig,
  PlanetQualityProfileId,
} from './planetTypes';

export interface BuiltPlanetRig {
  root: THREE.Group;
  tiltGroup: THREE.Group;
  spinGroup: THREE.Group;
  surfaceMesh: THREE.Mesh;
  nightOverlayMesh: THREE.Mesh | null;
  cloudMesh: THREE.Mesh | null;
  atmosphereMesh: THREE.Mesh | null;
  ringGroup: THREE.Group | null;
  interiorGroup: THREE.Group | null;
  axisOverlay: THREE.Group;
  gravityOverlay: THREE.Group;
  inertiaOverlay: THREE.Group;
  inertiaParticles: THREE.Points | null;
  sceneRadius: number;
  textures: PlanetTextureBundle;
  updateSunDirection: (worldSunDir: THREE.Vector3) => void;
  updateAtmosphereScale: (densityMultiplier: number) => void;
  updateInertiaAnimation: (
    dtSec: number,
    activeMomentumRatio: number,
    crustStoppedRatio: number
  ) => void;
  setOverlays: (overlays: OverlayVisibilityConfig) => void;
  dispose: () => void;
}

const ATMOSPHERE_VERTEX_SHADER = `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const ATMOSPHERE_FRAGMENT_SHADER = `
  uniform vec3 uColorPrimary;
  uniform vec3 uColorSecondary;
  uniform vec3 uSunDirection;
  uniform float uIntensity;
  uniform float uDensity;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDirection);

    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float rim = pow(1.0 - ndotv, 2.75);

    float ndotl = dot(N, L);
    float dayMask = smoothstep(-0.28, 0.45, ndotl);
    float terminatorWarmth = smoothstep(-0.18, 0.08, ndotl) * (1.0 - smoothstep(0.08, 0.36, ndotl));

    vec3 scatterCol = mix(uColorPrimary, uColorSecondary, rim * 0.65);
    scatterCol = mix(scatterCol, vec3(1.0, 0.56, 0.30), terminatorWarmth * 0.28);

    float alpha = rim * dayMask * uIntensity * (0.35 + 0.65 * uDensity);
    alpha = clamp(alpha, 0.0, 0.78);
    gl_FragColor = vec4(scatterCol, alpha);
  }
`;

const NIGHT_LIGHTS_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  void main() {
    vUv = uv;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const NIGHT_LIGHTS_FRAGMENT_SHADER = `
  uniform sampler2D uNightMap;
  uniform vec3 uSunDirection;
  uniform float uStrength;
  varying vec2 vUv;
  varying vec3 vWorldNormal;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(uSunDirection);
    float ndotl = dot(N, L);
    // Glows ONLY inside night hemisphere and fades smoothly across terminator
    float nightMask = smoothstep(0.08, -0.22, ndotl);
    vec3 lights = texture2D(uNightMap, vUv).rgb;
    float lum = max(lights.r, max(lights.g, lights.b));
    if (lum < 0.02 || nightMask < 0.01) discard;
    gl_FragColor = vec4(lights * uStrength * 1.45, clamp(lum * nightMask * uStrength, 0.0, 0.95));
  }
`;

function createRadialRingGeometry(innerR: number, outerR: number, segments = 96): THREE.RingGeometry {
  const geo = new THREE.RingGeometry(innerR, outerR, segments, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const v3 = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v3.fromBufferAttribute(pos, i);
    const r = v3.length();
    const u = Math.max(0, Math.min(1, (r - innerR) / Math.max(0.001, outerR - innerR)));
    uv.setXY(i, u, 0.5);
  }
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function buildAxisOverlay(radius: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'overlay-axis';
  const poleLen = radius * 1.52;
  const rodGeo = new THREE.CylinderGeometry(radius * 0.012, radius * 0.012, poleLen * 2, 10);
  const rodMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
  const rod = new THREE.Mesh(rodGeo, rodMat);
  group.add(rod);

  const coneGeo = new THREE.ConeGeometry(radius * 0.055, radius * 0.16, 12);
  const coneMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  const northArrow = new THREE.Mesh(coneGeo, coneMat);
  northArrow.position.y = poleLen;
  group.add(northArrow);

  // Equator subtle reference ring
  const eqPoints: THREE.Vector3[] = [];
  const eqR = radius * 1.14;
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    eqPoints.push(new THREE.Vector3(Math.cos(a) * eqR, 0, Math.sin(a) * eqR));
  }
  const eqGeo = new THREE.BufferGeometry().setFromPoints(eqPoints);
  const eqMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 });
  group.add(new THREE.Line(eqGeo, eqMat));

  return group;
}

function buildGravityVectorOverlay(radius: number, surfaceGravityMs2: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'overlay-gravity-vectors';
  const gNorm = Math.max(0.55, Math.min(1.45, Math.sqrt(surfaceGravityMs2 / 9.81)));
  const arrowLen = radius * 0.34 * gNorm;
  const shellR = radius * 1.48;

  const latitudes = [-45, 0, 45];
  for (const lat of latitudes) {
    const latRad = (lat * Math.PI) / 180;
    const count = lat === 0 ? 8 : 6;
    for (let i = 0; i < count; i++) {
      const lon = (i / count) * Math.PI * 2;
      const outDir = new THREE.Vector3(
        Math.cos(latRad) * Math.cos(lon),
        Math.sin(latRad),
        Math.cos(latRad) * Math.sin(lon)
      ).normalize();
      const origin = outDir.clone().multiplyScalar(shellR);
      const inwardDir = outDir.clone().negate();
      const arrow = new THREE.ArrowHelper(
        inwardDir,
        origin,
        arrowLen,
        0x34d399,
        arrowLen * 0.24,
        arrowLen * 0.11
      );
      group.add(arrow);
    }
  }
  return group;
}

function buildInertiaVectorOverlay(
  radius: number,
  profile: CelestialBodyProfile
): { group: THREE.Group; particles: THREE.Points } {
  const group = new THREE.Group();
  group.name = 'overlay-inertia-vectors';
  const eqSpeed = computeTangentialVelocityAtLatitude(
    profile.rotationPeriodHours,
    profile.equatorialRadiusMeters,
    0,
    false
  ).speedMs;
  const speedScale = Math.max(0.45, Math.min(1.25, eqSpeed / 465));

  // Latitude rings at 0° (equator), ±30°, ±60° showing v(phi) = omega * R * cos(phi)
  const latitudes = [60, 30, 0, -30, -60];
  for (const lat of latitudes) {
    const latRad = (lat * Math.PI) / 180;
    const cosLat = Math.cos(latRad);
    const sinLat = Math.sin(latRad);
    const arrowLen = radius * 0.44 * cosLat * speedScale;
    const color = lat === 0 ? 0xf59e0b : Math.abs(lat) === 30 ? 0xfbbf24 : 0xfde68a;
    const count = lat === 0 ? 8 : 6;
    const ringR = radius * 1.1;

    for (let i = 0; i < count; i++) {
      const lon = (i / count) * Math.PI * 2;
      const pos = new THREE.Vector3(
        ringR * cosLat * Math.cos(lon),
        ringR * sinLat,
        ringR * cosLat * Math.sin(lon)
      );
      const dirSign = profile.retrogradeRotation ? -1 : 1;
      const tangent = new THREE.Vector3(
        -Math.sin(lon) * dirSign,
        0,
        -Math.cos(lon) * dirSign
      ).normalize();
      if (arrowLen > 0.06) {
        const arrow = new THREE.ArrowHelper(
          tangent,
          pos,
          arrowLen,
          color,
          Math.max(0.06, arrowLen * 0.22),
          Math.max(0.035, arrowLen * 0.1)
        );
        group.add(arrow);
      }
    }
  }

  // Conceptual atmospheric / oceanic tangential inertia streak particles
  const particleCount = 160;
  const positions = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 3);
  const cAtm = new THREE.Color(0x38bdf8);
  const cOcean = new THREE.Color(0xf59e0b);

  for (let i = 0; i < particleCount; i++) {
    const lat = ((i / particleCount) - 0.5) * Math.PI * 0.85;
    const lon = (i * 2.39996) % (Math.PI * 2);
    const r = radius * (1.07 + (i % 5) * 0.025);
    positions[i * 3] = r * Math.cos(lat) * Math.cos(lon);
    positions[i * 3 + 1] = r * Math.sin(lat);
    positions[i * 3 + 2] = r * Math.cos(lat) * Math.sin(lon);
    const c = i % 2 === 0 ? cAtm : cOcean;
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const pMat = new THREE.PointsMaterial({
    size: radius * 0.045,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  particles.name = 'inertia-momentum-particles';
  group.add(particles);

  return { group, particles };
}

function buildInteriorStructureGroup(
  profile: CelestialBodyProfile,
  sceneRadius: number,
  segments: number
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'planetary-interior-group';
  const mode = profile.interior.mode;
  const sep = profile.interior.separationAmount;
  const layers = [...profile.interior.layers].sort((a, b) => b.radiusFraction - a.radiusFraction);

  const cutRad =
    mode === 'hemisferio'
      ? Math.PI
      : mode === 'corte_cuna'
        ? (Math.max(45, Math.min(180, profile.interior.cutAngleDeg)) * Math.PI) / 180
        : 0;

  // Center cutaway opening toward (+X, +Z) so default cutaway camera looks straight into concentric layers
  const phiCenter = Math.PI * 0.75;

  // Inner concentric layers (skip outermost crust layer index 0 since outer surfaceMesh represents it)
  layers.forEach((layer, idx) => {
    const r = sceneRadius * Math.max(0.08, Math.min(0.992, layer.radiusFraction));
    const isInnermost = idx === layers.length - 1;
    const isExploded = mode === 'separado';

    const layerCut = cutRad * (idx === 0 ? 1 : Math.max(0.45, 0.98 - idx * 0.08));
    const phiStart = isExploded || isInnermost ? 0 : phiCenter + layerCut * 0.5;
    const phiLength = isExploded || isInnermost ? Math.PI * 2 : Math.PI * 2 - layerCut;

    if (idx === 0 && !isExploded) {
      return;
    }

    const geo = new THREE.SphereGeometry(r, segments, Math.round(segments * 0.65), phiStart, Math.max(Math.PI * 0.5, phiLength));
    const isHotCore = layer.id.includes('nucleo') || layer.id.includes('fusion');
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(layer.colorHex),
      emissive: isHotCore ? new THREE.Color(layer.secondaryColorHex) : new THREE.Color(0x000000),
      emissiveIntensity: isHotCore ? (layer.id === 'nucleo_interno' || layer.id === 'nucleo_fusion' ? 0.65 : 0.3) : 0,
      roughness: isHotCore ? 0.35 : 0.72,
      metalness: isHotCore ? 0.35 : 0.05,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `interior-layer-${layer.id}`;
    if (isExploded) {
      const offset = (layers.length - 1 - idx) * sceneRadius * 0.72 * Math.max(0.25, sep);
      mesh.position.x = offset;
    }
    group.add(mesh);
  });

  // Add crisp radial cross-section cap rings aligned exactly with SphereGeometry cut meridians
  if (mode === 'corte_cuna' || mode === 'hemisferio') {
    const cutAngles = [phiCenter + cutRad * 0.5, phiCenter - cutRad * 0.5];
    for (const phi of cutAngles) {
      const capGroup = new THREE.Group();
      for (let i = 0; i < layers.length; i++) {
        const outerR = sceneRadius * layers[i].radiusFraction;
        const innerR = i + 1 < layers.length ? sceneRadius * layers[i + 1].radiusFraction : 0.001;
        const ringGeo = new THREE.RingGeometry(innerR, outerR, 44, 1, -Math.PI / 2, Math.PI);
        const isCore = layers[i].id.includes('nucleo') || layers[i].id.includes('fusion');
        const ringMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(layers[i].colorHex),
          emissive: isCore ? new THREE.Color(layers[i].secondaryColorHex) : new THREE.Color(0x000000),
          emissiveIntensity: isCore ? 0.38 : 0.06,
          roughness: 0.65,
          metalness: isCore ? 0.25 : 0.05,
          side: THREE.DoubleSide,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        // Exact Three.js meridian alignment: SphereGeometry meridian at phi matches RingGeometry(+X) rotated by PI + phi
        ringMesh.rotation.y = Math.PI + phi;
        capGroup.add(ringMesh);
      }
      group.add(capGroup);
    }
  }

  return group;
}

/**
 * Builds the complete composite 3D planetary assembly for a CelestialBodyProfile.
 */
export function buildPlanetRig(
  profile: CelestialBodyProfile,
  sceneRadius: number,
  quality: PlanetQualityProfileId = 'balanced',
  initialSunDir = new THREE.Vector3(1, 0.25, 0.5).normalize()
): BuiltPlanetRig {
  const root = new THREE.Group();
  root.name = `planet-root-${profile.id}`;

  const tiltGroup = new THREE.Group();
  tiltGroup.name = `planet-tilt-${profile.id}`;
  tiltGroup.rotation.z = -(profile.axialTiltDeg * Math.PI) / 180;
  root.add(tiltGroup);

  const spinGroup = new THREE.Group();
  spinGroup.name = `planet-spin-${profile.id}`;
  spinGroup.rotation.y = (profile.initialRotationDeg * Math.PI) / 180;
  tiltGroup.add(spinGroup);

  const segments = quality === 'cinematic' ? 64 : quality === 'mobile' ? 32 : 48;
  const textures = generatePlanetTextures(profile, quality);

  // Determine outer surface sphere cutaway angles (opening centered toward (+X, +Z))
  const interiorActive =
    profile.interior.mode !== 'cerrado' &&
    (!profile.isEarthModel || profile.earthLayers.capasInternas);
  const cutRad =
    interiorActive && profile.interior.mode === 'hemisferio'
      ? Math.PI
      : interiorActive && profile.interior.mode === 'corte_cuna'
        ? (Math.max(45, Math.min(180, profile.interior.cutAngleDeg)) * Math.PI) / 180
        : 0;

  const phiCenter = Math.PI * 0.75;
  const surfaceGeo = new THREE.SphereGeometry(
    sceneRadius,
    segments,
    Math.round(segments * 0.68),
    cutRad > 0 ? phiCenter + cutRad * 0.5 : 0,
    Math.PI * 2 - cutRad
  );

  const isStar = profile.category === 'estrella';
  const outerOpacity = interiorActive
    ? Math.max(0.15, 1 - profile.interior.outerTransparency)
    : 1;

  const surfaceMat = isStar
    ? new THREE.MeshBasicMaterial({
        map: textures.albedoMap,
        color: textures.albedoMap ? 0xffffff : new THREE.Color(profile.primaryColorHex),
      })
    : new THREE.MeshStandardMaterial({
        map: textures.albedoMap,
        color: textures.albedoMap ? 0xffffff : new THREE.Color(profile.primaryColorHex),
        bumpMap:
          profile.isEarthModel && !profile.earthLayers.relieve ? null : textures.bumpMap,
        bumpScale:
          sceneRadius * (0.014 + profile.procedural.reliefIntensity * 0.022),
        roughnessMap: textures.roughnessMap,
        roughness: textures.roughnessMap ? 1.0 : profile.surfaceRoughness,
        metalness: 0.04,
        emissive:
          profile.emissiveIntensity > 0
            ? new THREE.Color(profile.tertiaryColorHex)
            : new THREE.Color(0x000000),
        emissiveIntensity: profile.emissiveIntensity,
        transparent: outerOpacity < 0.99,
        opacity: outerOpacity,
        side: interiorActive ? THREE.DoubleSide : THREE.FrontSide,
      });

  const surfaceMesh = new THREE.Mesh(surfaceGeo, surfaceMat);
  surfaceMesh.name = `planet-surface-${profile.id}`;
  surfaceMesh.castShadow = !isStar;
  surfaceMesh.receiveShadow = !isStar;
  spinGroup.add(surfaceMesh);

  // Night-hemisphere city lights / lava glow overlay (ONLY visible in darkness!)
  let nightOverlayMesh: THREE.Mesh | null = null;
  let nightShaderMat: THREE.ShaderMaterial | null = null;
  if (textures.nightLightsMap && !isStar && !interiorActive) {
    const nightGeo = new THREE.SphereGeometry(sceneRadius * 1.0025, segments, Math.round(segments * 0.65));
    nightShaderMat = new THREE.ShaderMaterial({
      uniforms: {
        uNightMap: { value: textures.nightLightsMap },
        uSunDirection: { value: initialSunDir.clone() },
        uStrength: { value: profile.isEarthModel ? 1.15 : 0.9 },
      },
      vertexShader: NIGHT_LIGHTS_VERTEX_SHADER,
      fragmentShader: NIGHT_LIGHTS_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    nightOverlayMesh = new THREE.Mesh(nightGeo, nightShaderMat);
    nightOverlayMesh.name = `planet-night-lights-${profile.id}`;
    spinGroup.add(nightOverlayMesh);
  }

  // Independent rotating Cloud Sphere
  let cloudMesh: THREE.Mesh | null = null;
  const cloudsEnabled =
    profile.clouds.enabled &&
    (!profile.isEarthModel || profile.earthLayers.nubes) &&
    !interiorActive;
  if (cloudsEnabled) {
    const cloudR = sceneRadius * (1.015 + profile.clouds.altitude * 0.026);
    const cloudGeo = new THREE.SphereGeometry(cloudR, segments, Math.round(segments * 0.65));
    const cloudMat = new THREE.MeshStandardMaterial({
      map: textures.cloudMap,
      color: textures.cloudMap ? 0xffffff : new THREE.Color(profile.clouds.colorHex),
      transparent: true,
      opacity: textures.cloudMap ? profile.clouds.opacity : profile.clouds.opacity * 0.3,
      roughness: 0.92,
      metalness: 0.0,
      depthWrite: false,
    });
    cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    cloudMesh.name = `planet-clouds-${profile.id}`;
    tiltGroup.add(cloudMesh);
  }

  // Custom Fresnel Atmospheric Glow Shell
  let atmosphereMesh: THREE.Mesh | null = null;
  let atmShaderMat: THREE.ShaderMaterial | null = null;
  const atmEnabled =
    profile.atmosphere.enabled &&
    (!profile.isEarthModel || profile.earthLayers.atmosfera) &&
    !interiorActive;
  if (atmEnabled) {
    const atmRadius = sceneRadius * (1 + Math.max(0.025, Math.min(0.16, profile.atmosphere.thickness)));
    const atmGeo = new THREE.SphereGeometry(atmRadius, segments, Math.round(segments * 0.65));
    atmShaderMat = new THREE.ShaderMaterial({
      uniforms: {
        uColorPrimary: { value: new THREE.Color(profile.atmosphere.colorHex) },
        uColorSecondary: { value: new THREE.Color(profile.atmosphere.secondaryColorHex) },
        uSunDirection: { value: initialSunDir.clone() },
        uIntensity: { value: profile.atmosphere.glowIntensity },
        uDensity: { value: profile.atmosphere.density },
      },
      vertexShader: ATMOSPHERE_VERTEX_SHADER,
      fragmentShader: ATMOSPHERE_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    atmosphereMesh = new THREE.Mesh(atmGeo, atmShaderMat);
    atmosphereMesh.name = `planet-atmosphere-${profile.id}`;
    tiltGroup.add(atmosphereMesh);
  }

  // Procedural Ring System + Instanced Ring Dust Pebbles
  let ringGroup: THREE.Group | null = null;
  if (profile.rings.enabled) {
    ringGroup = new THREE.Group();
    ringGroup.name = `planet-rings-${profile.id}`;
    ringGroup.rotation.x = (profile.rings.tiltDeg * Math.PI) / 180;

    const innerR = sceneRadius * Math.max(1.12, profile.rings.innerRadiusMultiple);
    const outerR = sceneRadius * Math.max(innerR / sceneRadius + 0.15, profile.rings.outerRadiusMultiple);
    const ringGeo = createRadialRingGeometry(innerR, outerR, quality === 'mobile' ? 64 : 112);
    const ringMat = new THREE.MeshStandardMaterial({
      map: textures.ringMap,
      color: textures.ringMap ? 0xffffff : new THREE.Color(profile.rings.colorPrimaryHex),
      transparent: true,
      opacity: profile.rings.opacity,
      roughness: 0.78,
      metalness: 0.06,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.receiveShadow = true;
    ringGroup.add(ringMesh);

    // Lightweight instanced ice/rock ring particles for 3D depth
    const dustCount =
      quality === 'mobile'
        ? Math.round(90 * profile.rings.particleDensity)
        : Math.round(240 * profile.rings.particleDensity);
    if (dustCount > 8) {
      const rockGeo = new THREE.IcosahedronGeometry(sceneRadius * 0.015, 0);
      const rockMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(profile.rings.colorPrimaryHex),
        roughness: 0.82,
        metalness: 0.05,
      });
      const inst = new THREE.InstancedMesh(rockGeo, rockMat, dustCount);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < dustCount; i++) {
        const angle = (i * 2.399963) % (Math.PI * 2);
        const t = ((i * 0.6180339) % 1);
        const rr = innerR + t * (outerR - innerR);
        dummy.position.set(
          Math.cos(angle) * rr,
          (((i % 7) - 3) / 3) * sceneRadius * 0.018,
          Math.sin(angle) * rr
        );
        const s = 0.45 + ((i * 17) % 10) * 0.11;
        dummy.scale.setScalar(s);
        dummy.rotation.set(i * 0.4, i * 0.9, i * 0.2);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      ringGroup.add(inst);
    }

    tiltGroup.add(ringGroup);
  }

  // Planetary Interior Concentric Layers
  let interiorGroup: THREE.Group | null = null;
  if (interiorActive) {
    interiorGroup = buildInteriorStructureGroup(profile, sceneRadius, Math.max(24, Math.round(segments * 0.75)));
    spinGroup.add(interiorGroup);
  }

  // Scientific 3D Overlays
  const axisOverlay = buildAxisOverlay(sceneRadius);
  axisOverlay.visible = false;
  tiltGroup.add(axisOverlay);

  const surfaceG =
    profile.cinematicGravityOverrideMs2 ??
    computeSurfaceGravityMs2(profile.massKg, profile.radiusMeters);
  const gravityOverlay = buildGravityVectorOverlay(sceneRadius, surfaceG);
  gravityOverlay.visible = false;
  tiltGroup.add(gravityOverlay);

  const inertiaBuilt = buildInertiaVectorOverlay(sceneRadius, profile);
  const inertiaOverlay = inertiaBuilt.group;
  const inertiaParticles = inertiaBuilt.particles;
  inertiaOverlay.visible = false;
  tiltGroup.add(inertiaOverlay);

  const updateSunDirection = (worldSunDir: THREE.Vector3) => {
    if (atmShaderMat) {
      atmShaderMat.uniforms.uSunDirection.value.copy(worldSunDir).normalize();
    }
    if (nightShaderMat) {
      nightShaderMat.uniforms.uSunDirection.value.copy(worldSunDir).normalize();
    }
  };

  const updateAtmosphereScale = (densityMultiplier: number) => {
    if (atmShaderMat) {
      const m = Math.max(0, Math.min(2, densityMultiplier));
      atmShaderMat.uniforms.uDensity.value = profile.atmosphere.density * m;
      atmShaderMat.uniforms.uIntensity.value = profile.atmosphere.glowIntensity * m;
    }
    if (atmosphereMesh) {
      atmosphereMesh.visible = densityMultiplier > 0.02;
    }
    if (cloudMesh) {
      const mat = cloudMesh.material as THREE.MeshStandardMaterial;
      mat.opacity = profile.clouds.opacity * Math.max(0, Math.min(1, densityMultiplier));
    }
  };

  const updateInertiaAnimation = (
    dtSec: number,
    activeMomentumRatio: number,
    crustStoppedRatio: number
  ) => {
    if (!inertiaParticles || !inertiaOverlay.visible) return;
    // Rotate inertia particles faster when crust stops to visibly illustrate conserved tangential momentum
    const spinDir = profile.retrogradeRotation ? -1 : 1;
    const angularSpeed = (0.35 + crustStoppedRatio * 1.15) * Math.max(0.15, activeMomentumRatio);
    inertiaParticles.rotation.y += spinDir * angularSpeed * dtSec;
  };

  const setOverlays = (overlays: OverlayVisibilityConfig) => {
    axisOverlay.visible = overlays.showAxis;
    gravityOverlay.visible = overlays.showGravityVectors;
    inertiaOverlay.visible = overlays.showInertiaVectors;
  };

  const dispose = () => {
    textures.dispose();
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) {
        mesh.geometry.dispose();
      }
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    });
  };

  return {
    root,
    tiltGroup,
    spinGroup,
    surfaceMesh,
    nightOverlayMesh,
    cloudMesh,
    atmosphereMesh,
    ringGroup,
    interiorGroup,
    axisOverlay,
    gravityOverlay,
    inertiaOverlay,
    inertiaParticles,
    sceneRadius,
    textures,
    updateSunDirection,
    updateAtmosphereScale,
    updateInertiaAnimation,
    setOverlays,
    dispose,
  };
}
