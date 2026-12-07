import * as THREE from 'three';

// ============================================================================
// §12. WATER & SURFACE TENSION ENGINE (Procedural Deformable Droplets & Films)
// ============================================================================

export type MicroWaterMode = 'none' | 'droplet_leaf' | 'surface_tension_edu' | 'stream';

export interface MicroWaterConfig {
  mode: MicroWaterMode;
  dropletRadiusUnits: number;
  surfaceTensionIntensity: number; // 0.3..1.5
  contactIndentation: number; // 0..1 (e.g. Daniel's hand touching droplet)
  showEducationalVectors: boolean;
  isSoftwareGl: boolean;
}

export interface MicroWaterSystemHandle {
  group: THREE.Group;
  /** World-local position of the main hero droplet center */
  dropletLocalPosition: THREE.Vector3;
  update: (timeSec: number, contactAmount: number, showVectors: boolean) => void;
  dispose: () => void;
}

export function createMicroWaterSystem(config: MicroWaterConfig): MicroWaterSystemHandle {
  const group = new THREE.Group();
  group.name = 'micro_water_system';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const dropletLocalPosition = new THREE.Vector3(1.55, 0.86, 0.45);

  if (config.mode === 'none') {
    return {
      group,
      dropletLocalPosition,
      update: () => {},
      dispose: () => {},
    };
  }

  // Glossy water material: MeshPhysicalMaterial with real IOR 1.33 and clearcoat.
  // On software WebGL (headless verification / low-end iPhone preview), avoid expensive
  // transmission pass while preserving crisp Fresnel-like translucent gloss.
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#a8e6ff'),
    emissive: new THREE.Color('#0c4a6e'),
    emissiveIntensity: config.isSoftwareGl ? 0.16 : 0.08,
    roughness: 0.06,
    metalness: 0.02,
    ior: 1.333,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.95,
    transparent: true,
    opacity: config.isSoftwareGl ? 0.74 : 0.92,
    transmission: config.isSoftwareGl ? 0.0 : 0.84,
    thickness: 1.4,
    attenuationColor: new THREE.Color('#38bdf8'),
    attenuationDistance: 2.8,
  });
  materials.push(waterMat);

  const meniscusMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e0f7ff'),
    roughness: 0.12,
    metalness: 0.0,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.52,
  });
  materials.push(meniscusMat);

  // Deformable Hero Droplet (icosahedron / high-segment sphere flattened slightly at base like a sessile drop)
  const heroRadius = Math.max(0.45, config.dropletRadiusUnits);
  const heroGeo = new THREE.SphereGeometry(heroRadius, 28, 22);
  geometries.push(heroGeo);

  const posAttr = heroGeo.attributes.position as THREE.BufferAttribute;
  const basePositions = new Float32Array(posAttr.array.length);

  // Bake natural sessile droplet silhouette (slightly flattened bottom, rounded dome top)
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const yn = y / heroRadius; // -1..1
    let newY = y;
    let radialScale = 1.0;
    if (yn < -0.45) {
      newY = -heroRadius * 0.54 + (yn + 0.45) * heroRadius * 0.16;
      radialScale = 1.08 - Math.abs(yn + 0.45) * 0.14;
    } else if (yn < 0.1) {
      radialScale = 1.0 + (0.1 - yn) * 0.16;
    } else {
      newY = y * 0.92;
      radialScale = 1.0 - yn * 0.06;
    }
    posAttr.setXYZ(i, x * radialScale, newY + heroRadius * 0.56, z * radialScale);
  }
  heroGeo.computeVertexNormals();
  basePositions.set(posAttr.array as Float32Array);

  const heroDroplet = new THREE.Mesh(heroGeo, waterMat);
  heroDroplet.name = 'hero_water_droplet';
  heroDroplet.position.copy(dropletLocalPosition);
  heroDroplet.position.y = 0.02;
  heroDroplet.castShadow = true;
  heroDroplet.receiveShadow = true;
  group.add(heroDroplet);

  // Specular internal caustic highlight ring under droplet
  const causticGeo = new THREE.RingGeometry(heroRadius * 0.2, heroRadius * 0.98, 28);
  geometries.push(causticGeo);
  const causticMat = new THREE.MeshBasicMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
  });
  materials.push(causticMat);
  const causticDisc = new THREE.Mesh(causticGeo, causticMat);
  causticDisc.rotation.x = -Math.PI / 2;
  causticDisc.position.set(dropletLocalPosition.x, 0.03, dropletLocalPosition.z);
  group.add(causticDisc);

  // Contact meniscus rim where droplet clings to surface
  const meniscusGeo = new THREE.TorusGeometry(heroRadius * 0.94, heroRadius * 0.08, 12, 32);
  geometries.push(meniscusGeo);
  const meniscusMesh = new THREE.Mesh(meniscusGeo, meniscusMat);
  meniscusMesh.rotation.x = Math.PI / 2;
  meniscusMesh.position.set(dropletLocalPosition.x, 0.07, dropletLocalPosition.z);
  group.add(meniscusMesh);

  // Secondary micro-droplets scattered around for authentic scale contrast
  const satelliteOffsets: [number, number, number, number][] = [
    [-0.95, 0.02, 1.35, heroRadius * 0.36],
    [2.85, 0.02, -0.85, heroRadius * 0.44],
    [2.15, 0.02, 1.85, heroRadius * 0.25],
    [-1.4, 0.02, -1.1, heroRadius * 0.3],
  ];
  const satellites: { mesh: THREE.Mesh; phase: number; baseY: number }[] = [];
  const satGeo = new THREE.SphereGeometry(1, 16, 12);
  geometries.push(satGeo);

  satelliteOffsets.forEach(([sx, sy, sz, rad], idx) => {
    const m = new THREE.Mesh(satGeo, waterMat);
    m.scale.set(rad * 1.08, rad * 0.72, rad * 1.08);
    m.position.set(sx, sy + rad * 0.56, sz);
    m.castShadow = true;
    group.add(m);
    satellites.push({ mesh: m, phase: idx * 1.4, baseY: sy + rad * 0.56 });
  });

  // Optional stream & foam ribbon (for Kitchen / Bathroom / Post-Rain modes)
  let streamMesh: THREE.Mesh | null = null;
  let foamInstanced: THREE.InstancedMesh | null = null;
  if (config.mode === 'stream') {
    const streamGeo = new THREE.PlaneGeometry(18, 3.6, 28, 6);
    geometries.push(streamGeo);
    streamMesh = new THREE.Mesh(streamGeo, waterMat);
    streamMesh.rotation.x = -Math.PI / 2;
    streamMesh.position.set(0, 0.06, -3.4);
    streamMesh.receiveShadow = true;
    group.add(streamMesh);

    const bubbleGeo = new THREE.SphereGeometry(0.14, 10, 8);
    geometries.push(bubbleGeo);
    const bubbleMat = new THREE.MeshStandardMaterial({
      color: '#f0f9ff',
      roughness: 0.18,
      metalness: 0.0,
      transparent: true,
      opacity: 0.85,
    });
    materials.push(bubbleMat);
    foamInstanced = new THREE.InstancedMesh(bubbleGeo, bubbleMat, 48);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 48; i++) {
      const fx = -7.5 + (i / 48) * 15;
      const fz = -2.0 + Math.sin(i * 1.7) * 0.85;
      const sc = 0.55 + (i % 5) * 0.24;
      dummy.position.set(fx, 0.11, fz);
      dummy.scale.set(sc, sc * 0.75, sc);
      dummy.updateMatrix();
      foamInstanced.setMatrixAt(i, dummy.matrix);
    }
    foamInstanced.instanceMatrix.needsUpdate = true;
    foamInstanced.computeBoundingSphere();
    group.add(foamInstanced);
  }

  // Educational surface-tension & adhesion vector overlay (clearly illustrative, toggleable!)
  const eduOverlay = new THREE.Group();
  eduOverlay.name = 'surface_tension_educational_overlay';
  eduOverlay.position.set(dropletLocalPosition.x, 0.04, dropletLocalPosition.z);

  const tensionRingGeo = new THREE.TorusGeometry(heroRadius * 1.07, 0.022, 8, 40);
  geometries.push(tensionRingGeo);
  const tensionMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
  const cohesionMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
  materials.push(tensionMat, cohesionMat);

  const equatorRing = new THREE.Mesh(tensionRingGeo, tensionMat);
  equatorRing.rotation.x = Math.PI / 2;
  equatorRing.position.y = heroRadius * 0.55;
  eduOverlay.add(equatorRing);

  // Tangent surface-tension force arrows around the droplet dome
  const shaftGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6);
  const tipGeo = new THREE.ConeGeometry(0.052, 0.14, 8);
  geometries.push(shaftGeo, tipGeo);

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const arrow = new THREE.Group();
    const shaft = new THREE.Mesh(shaftGeo, i % 2 === 0 ? tensionMat : cohesionMat);
    const tip = new THREE.Mesh(tipGeo, i % 2 === 0 ? tensionMat : cohesionMat);
    tip.position.y = 0.22;
    arrow.add(shaft, tip);

    const r = heroRadius * 1.08;
    arrow.position.set(Math.cos(angle) * r, heroRadius * 0.62, Math.sin(angle) * r);
    // Point tangentially inward along the droplet membrane to illustrate cohesion/tension
    arrow.lookAt(0, heroRadius * 1.15, 0);
    arrow.rotateX(Math.PI / 2);
    eduOverlay.add(arrow);
  }

  eduOverlay.visible = config.showEducationalVectors || config.mode === 'surface_tension_edu';
  group.add(eduOverlay);

  const update = (timeSec: number, contactAmount: number, showVectors: boolean) => {
    const clampedContact = Math.max(0, Math.min(1, contactAmount));
    const tensionAmp = 0.045 * config.surfaceTensionIntensity;
    const wobbleFreq = 3.2;

    // Deform droplet surface smoothly (oscillation + local indentation on -X face where Daniel touches)
    for (let i = 0; i < posAttr.count; i++) {
      const bx = basePositions[i * 3];
      const by = basePositions[i * 3 + 1];
      const bz = basePositions[i * 3 + 2];

      const wave =
        Math.sin(timeSec * wobbleFreq + bx * 3.1 + by * 2.4) * tensionAmp +
        Math.cos(timeSec * (wobbleFreq * 1.35) + bz * 2.8) * (tensionAmp * 0.6);

      // Local indentation on the -X face (facing Daniel) when contactAmount > 0
      const contactDx = bx + heroRadius * 0.92;
      const contactDy = by - heroRadius * 0.65;
      const contactDz = bz;
      const distSq = contactDx * contactDx + contactDy * contactDy + contactDz * contactDz;
      const indent = clampedContact * Math.exp(-distSq / (heroRadius * heroRadius * 0.28)) * (heroRadius * 0.28);

      const scaleRipple = 1 + wave * (1 + clampedContact * 1.4);
      posAttr.setXYZ(i, bx * scaleRipple + indent, by * (1 - wave * 0.5), bz * scaleRipple);
    }
    posAttr.needsUpdate = true;
    heroGeo.computeVertexNormals();

    // Subtle secondary droplet shimmer
    for (const sat of satellites) {
      const pulse = 1 + Math.sin(timeSec * 2.4 + sat.phase) * 0.03;
      sat.mesh.scale.y = sat.mesh.scale.x * 0.68 * pulse;
    }

    // Stream ripple
    if (streamMesh) {
      streamMesh.position.x = Math.sin(timeSec * 0.8) * 0.25;
    }

    // Educational vector overlay rotation & visibility
    eduOverlay.visible = showVectors;
    if (showVectors) {
      eduOverlay.rotation.y = timeSec * 0.35;
    }
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return { group, dropletLocalPosition, update, dispose };
}

// ============================================================================
// §13. SILK & COBWEB ENGINE (Orb-Weaver Radial+Spiral vs Irregular Domestic Web)
// ============================================================================

export type SilkWebMode = 'none' | 'orb_weaver' | 'domestic_cobweb';

export interface MicroSilkWebHandle {
  group: THREE.Group;
  /** Scientific note clarifying spider silk diversity */
  speciesNote: string;
  update: (timeSec: number, vibrationIntensity: number) => void;
  dispose: () => void;
}

export function createMicroSilkWebSystem(mode: SilkWebMode): MicroSilkWebHandle {
  const group = new THREE.Group();
  group.name = 'micro_silk_web_system';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const speciesNote =
    mode === 'orb_weaver'
      ? 'Telaraña orbital (radial + espiral). Nota biológica: no todas las arañas construyen telarañas de captura; muchas especies cazan activamente.'
      : mode === 'domestic_cobweb'
        ? 'Telaraña doméstica irregular en red tridimensional. Nota biológica: la geometría depende de la familia de araña.'
        : 'Sin telaraña activa (especies cazadoras o escenario despejado).';

  if (mode === 'none') {
    return { group, speciesNote, update: () => {}, dispose: () => {} };
  }

  const silkMat = new THREE.LineBasicMaterial({
    color: '#e2f1ff',
    transparent: true,
    opacity: 0.78,
  });
  const anchorSilkMat = new THREE.LineBasicMaterial({
    color: '#cbd5e1',
    transparent: true,
    opacity: 0.58,
  });
  const dewMat = new THREE.MeshPhysicalMaterial({
    color: '#bae6fd',
    roughness: 0.05,
    metalness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88,
  });
  materials.push(silkMat, anchorSilkMat, dewMat);

  const webCenter = new THREE.Vector3(1.8, 2.2, -1.6);
  const webRadius = 3.1;
  const lineEntries: {
    geo: THREE.BufferGeometry;
    baseCoords: Float32Array;
    phase: number;
  }[] = [];

  const dewPositions: THREE.Vector3[] = [];

  const addStrand = (points: THREE.Vector3[], mat: THREE.LineBasicMaterial, phase: number) => {
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    geometries.push(geo);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const baseCoords = new Float32Array(pos.array.length);
    baseCoords.set(pos.array as Float32Array);
    const line = new THREE.Line(geo, mat);
    group.add(line);
    lineEntries.push({ geo, baseCoords, phase });
  };

  if (mode === 'orb_weaver') {
    const spokeCount = 14;
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      const steps = 10;
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const r = f * webRadius;
        pts.push(
          new THREE.Vector3(
            webCenter.x + Math.cos(a) * r,
            webCenter.y + Math.sin(a) * r * 0.88,
            webCenter.z + Math.sin(f * Math.PI) * 0.14
          )
        );
      }
      addStrand(pts, anchorSilkMat, i * 0.55);
    }

    // Concentric sticky capture spiral rings
    const ringCount = 8;
    for (let ring = 1; ring <= ringCount; ring++) {
      const r = (ring / ringCount) * (webRadius * 0.92);
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= spokeCount; i++) {
        const a = (i / spokeCount) * Math.PI * 2;
        const sag = 0.045 * (ring / ringCount);
        const p = new THREE.Vector3(
          webCenter.x + Math.cos(a) * r,
          webCenter.y + Math.sin(a) * r * 0.88 - sag,
          webCenter.z + Math.sin((ring / ringCount) * Math.PI) * 0.14
        );
        pts.push(p);
        if (i < spokeCount && (i + ring) % 2 === 0 && ring >= 2) {
          dewPositions.push(p.clone());
        }
      }
      addStrand(pts, silkMat, ring * 0.9);
    }
  } else {
    // Irregular 3D domestic cobweb tangle
    const anchorCount = 26;
    for (let i = 0; i < anchorCount; i++) {
      const a1 = (i * 2.399) % (Math.PI * 2);
      const a2 = ((i + 5) * 1.713) % (Math.PI * 2);
      const r1 = 0.4 + ((i * 37) % 100) / 100 * webRadius;
      const r2 = 0.6 + ((i * 61) % 100) / 100 * webRadius;
      const p0 = new THREE.Vector3(
        webCenter.x + Math.cos(a1) * r1,
        webCenter.y + Math.sin(a1) * r1 * 0.75,
        webCenter.z + Math.sin(i * 1.3) * 0.85
      );
      const p2 = new THREE.Vector3(
        webCenter.x + Math.cos(a2) * r2,
        webCenter.y + Math.sin(a2) * r2 * 0.75,
        webCenter.z + Math.cos(i * 1.1) * 0.85
      );
      const p1 = p0.clone().lerp(p2, 0.5);
      p1.y -= 0.18;
      const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
      const pts = curve.getPoints(8);
      addStrand(pts, i % 3 === 0 ? anchorSilkMat : silkMat, i * 0.4);
      if (i % 2 === 0) dewPositions.push(pts[4].clone());
    }
  }

  // Instanced dew droplets clinging to silk threads
  const dewGeo = new THREE.SphereGeometry(0.042, 10, 8);
  geometries.push(dewGeo);
  const dewInstanced = new THREE.InstancedMesh(dewGeo, dewMat, Math.max(1, dewPositions.length));
  const dummy = new THREE.Object3D();
  dewPositions.forEach((p, idx) => {
    const s = 0.75 + (idx % 4) * 0.28;
    dummy.position.copy(p);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    dewInstanced.setMatrixAt(idx, dummy.matrix);
  });
  dewInstanced.instanceMatrix.needsUpdate = true;
  dewInstanced.computeBoundingSphere();
  if (dewPositions.length > 0) {
    group.add(dewInstanced);
  }

  const update = (timeSec: number, vibrationIntensity: number) => {
    const vib = Math.max(0.05, Math.min(1.6, vibrationIntensity));
    for (const entry of lineEntries) {
      const pos = entry.geo.attributes.position as THREE.BufferAttribute;
      const base = entry.baseCoords;
      const count = pos.count;
      for (let i = 0; i < count; i++) {
        // Keep endpoints anchored (0 and count-1 have zero amplitude)
        const edgeFade = Math.sin((i / Math.max(1, count - 1)) * Math.PI);
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const bz = base[i * 3 + 2];
        const waveZ = Math.sin(timeSec * 14.0 + entry.phase + i * 0.75) * 0.048 * vib * edgeFade;
        const waveY = Math.cos(timeSec * 9.5 + entry.phase + i * 0.5) * 0.022 * vib * edgeFade;
        pos.setXYZ(i, bx, by + waveY, bz + waveZ);
      }
      pos.needsUpdate = true;
    }
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return { group, speciesNote, update, dispose };
}
