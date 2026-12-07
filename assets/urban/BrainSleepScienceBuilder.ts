import * as THREE from 'three';

export type BrainVisualModeId =
  | 'anatomia_pura'
  | 'ciclo_circadiano'
  | 'melatonina_conceptual'
  | 'adenosina_conceptual'
  | 'redes_sinapsis'
  | 'fases_sueno_eeg'
  | 'microsuenos';

export interface BrainVisualModeMeta {
  id: BrainVisualModeId;
  label: string;
  shortLabel: string;
  kind: 'anatomico' | 'simbolico_conceptual';
  badge: string;
  disclaimer: string;
}

export const BRAIN_VISUAL_MODES: readonly BrainVisualModeMeta[] = [
  {
    id: 'anatomia_pura',
    label: 'Modelo anatómico (Corteza, Hipotálamo, NSQ, Glándula pineal)',
    shortLabel: 'Anatomía',
    kind: 'anatomico',
    badge: 'Modelo anatómico',
    disclaimer: 'Representación anatómica estilizada de estructuras cerebrales clave sin capas simbólicas.',
  },
  {
    id: 'ciclo_circadiano',
    label: 'Ciclo circadiano (Núcleo supraquiasmático)',
    shortLabel: 'Circadiano',
    kind: 'simbolico_conceptual',
    badge: 'Visualización simbólica',
    disclaimer: 'Representación conceptual del ritmo circadiano (no es una observación biológica literal).',
  },
  {
    id: 'melatonina_conceptual',
    label: 'Melatonina conceptual (Glándula pineal)',
    shortLabel: 'Melatonina',
    kind: 'simbolico_conceptual',
    badge: 'Visualización simbólica',
    disclaimer: 'Partículas conceptuales que ilustran la señalización de melatonina (no es microscopía real).',
  },
  {
    id: 'adenosina_conceptual',
    label: 'Adenosina conceptual (Presión de sueño)',
    shortLabel: 'Adenosina',
    kind: 'simbolico_conceptual',
    badge: 'Visualización simbólica',
    disclaimer: 'Visualización simbólica de acumulación de adenosina durante la vigilia prolongada.',
  },
  {
    id: 'redes_sinapsis',
    label: 'Neuronas, redes neuronales y sinapsis',
    shortLabel: 'Sinapsis',
    kind: 'simbolico_conceptual',
    badge: 'Visualización simbólica',
    disclaimer: 'Redes neuronales ramificadas con pulsos eléctricos ilustrativos de sinapsis (esquema conceptual).',
  },
  {
    id: 'fases_sueno_eeg',
    label: 'Consolidación de recuerdos y ondas EEG ilustrativas',
    shortLabel: 'Recuerdos / EEG',
    kind: 'simbolico_conceptual',
    badge: 'Visualización simbólica',
    disclaimer: 'Esquema ilustrativo de consolidación hipocampo-corteza y ondas EEG (Vigilia, N1-N3, REM).',
  },
  {
    id: 'microsuenos',
    label: 'Microsueños y caídas breves de actividad',
    shortLabel: 'Microsueños',
    kind: 'simbolico_conceptual',
    badge: 'Visualización simbólica',
    disclaimer: 'Esquema conceptual de episodios breves de inestabilidad vigilia-sueño.',
  },
];

export interface BrainSleepScienceHandle {
  group: THREE.Group;
  setMode: (mode: BrainVisualModeId) => void;
  setSymbolicLayerVisible: (visible: boolean) => void;
  setHeadTransition: (t: number) => void;
  update: (timeSec: number) => void;
  dispose: () => void;
}

export function buildBrainSleepScienceStage(): BrainSleepScienceHandle {
  const group = new THREE.Group();
  group.name = 'BrainSleepScienceStage';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Translucent stylized human head + neck silhouette for head-to-brain cutaway transitions
  const headGroup = new THREE.Group();
  headGroup.name = 'HeadTransitionShell';
  headGroup.position.set(0, 1.15, 0);
  const headMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7ea5cf,
      emissive: 0x16304f,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.12,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
  );
  const craniumGeo = trackGeo(new THREE.SphereGeometry(0.92, 22, 16));
  craniumGeo.scale(0.84, 1.04, 0.96);
  const cranium = new THREE.Mesh(craniumGeo, headMat);
  const jawGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.38, 0.56, 16));
  const jaw = new THREE.Mesh(jawGeo, headMat);
  jaw.position.set(0, -0.58, 0.12);
  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 0.52, 14));
  const neck = new THREE.Mesh(neckGeo, headMat);
  neck.position.set(0, -1.04, -0.06);
  headGroup.add(cranium, jaw, neck);
  group.add(headGroup);

  // ── 1. ANATOMICAL MODEL GROUP (Strictly separated from symbolic overlays) ──
  const brainRoot = new THREE.Group();
  brainRoot.name = 'AnatomicalBrainModel';
  brainRoot.position.set(0, 1.22, 0);
  group.add(brainRoot);

  const cortexMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeeb0be,
      emissive: 0x5c263e,
      emissiveIntensity: 0.42,
      roughness: 0.44,
      metalness: 0.08,
      transparent: true,
      opacity: 0.88,
    })
  );

  // Dedicated subtle documentary studio lighting for sculpted brain folds
  const brainKeyLight = new THREE.PointLight(0xffe4ec, 2.2, 8);
  brainKeyLight.position.set(1.8, 1.5, 2.4);
  const brainRimLight = new THREE.PointLight(0x60a5fa, 1.9, 8);
  brainRimLight.position.set(-2.0, 1.2, -1.5);
  brainRoot.add(brainKeyLight, brainRimLight);
  const sulcusMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb87a8c,
      roughness: 0.65,
      transparent: true,
      opacity: 0.86,
    })
  );

  // Sculpted hemisphere lobes with organic gyri ridges
  const buildHemisphere = (side: -1 | 1, name: string) => {
    const hemi = new THREE.Group();
    hemi.name = name;
    const mainGeo = trackGeo(new THREE.IcosahedronGeometry(0.39, 3));
    const pos = mainGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ridge =
        1 +
        0.055 * Math.sin(x * 18 + y * 14) * Math.cos(z * 16) +
        0.03 * Math.sin(z * 24 + y * 12);
      pos.setXYZ(i, x * 0.74 * ridge, y * 0.92 * ridge, z * 1.24 * ridge);
    }
    mainGeo.computeVertexNormals();
    const lobeMain = new THREE.Mesh(mainGeo, cortexMat);
    lobeMain.position.set(side * 0.24, 0.1, 0);

    // Temporal lobe protrusion
    const tempGeo = trackGeo(new THREE.SphereGeometry(0.21, 14, 10));
    tempGeo.scale(0.75, 0.68, 1.38);
    const temporal = new THREE.Mesh(tempGeo, sulcusMat);
    temporal.position.set(side * 0.36, -0.08, 0.06);
    temporal.rotation.y = side * 0.14;

    // Frontal pole & occipital contour
    const frontal = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 14, 10)), cortexMat);
    frontal.scale.set(0.82, 0.88, 1.05);
    frontal.position.set(side * 0.2, 0.08, 0.32);

    hemi.add(lobeMain, temporal, frontal);
    return hemi;
  };

  brainRoot.add(buildHemisphere(-1, 'Cortex_LeftHemisphere'));
  brainRoot.add(buildHemisphere(1, 'Cortex_RightHemisphere'));

  // Corpus callosum bridge
  const callosum = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.12, 0.44)),
    sulcusMat
  );
  callosum.name = 'CorpusCallosum';
  callosum.position.set(0, 0.06, 0.02);
  brainRoot.add(callosum);

  // Hippocampus arches (memory consolidation center)
  const hippoMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.62,
      roughness: 0.35,
    })
  );
  for (const side of [-1, 1]) {
    const hCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.11, -0.02, -0.14),
      new THREE.Vector3(side * 0.18, 0.04, 0.0),
      new THREE.Vector3(side * 0.16, -0.07, 0.15),
    ]);
    const hMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(hCurve, 14, 0.032, 8, false)), hippoMat);
    hMesh.name = side < 0 ? 'Hippocampus_Left' : 'Hippocampus_Right';
    brainRoot.add(hMesh);
  }

  const cerebellumMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb88695, roughness: 0.65 }));
  const cereGeo = trackGeo(new THREE.SphereGeometry(0.24, 14, 10));
  cereGeo.scale(1.32, 0.72, 0.88);
  const cerebellum = new THREE.Mesh(cereGeo, cerebellumMat);
  cerebellum.name = 'Cerebellum';
  cerebellum.position.set(0, -0.22, -0.32);
  brainRoot.add(cerebellum);

  const stemGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.09, 0.46, 10));
  const stem = new THREE.Mesh(stemGeo, cerebellumMat);
  stem.name = 'Brainstem';
  stem.position.set(0, -0.4, -0.08);
  stem.rotation.x = 0.2;
  brainRoot.add(stem);

  const hypoMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f, emissiveIntensity: 0.52, roughness: 0.38 })
  );
  const hypothalamus = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.095, 12, 10)), hypoMat);
  hypothalamus.name = 'Hypothalamus';
  hypothalamus.position.set(0, -0.05, 0.14);
  brainRoot.add(hypothalamus);

  const scnMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.85, roughness: 0.28 })
  );
  const scn = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.052, 10, 8)), scnMat);
  scn.name = 'SuprachiasmaticNucleus_NSQ';
  scn.position.set(0, -0.09, 0.24);
  brainRoot.add(scn);

  const pinealMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 0.85, roughness: 0.28 })
  );
  const pineal = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.05, 10, 8)), pinealMat);
  pineal.name = 'PinealGland';
  pineal.position.set(0, 0.01, -0.14);
  brainRoot.add(pineal);

  // ── 2. SYMBOLIC CONCEPTUAL OVERLAY GROUP (Branched 3D Neural Networks + Traveling Pulses) ──
  const symbolicGroup = new THREE.Group();
  symbolicGroup.name = 'SymbolicConceptualOverlay';
  symbolicGroup.position.set(0, 1.22, 0);
  group.add(symbolicGroup);

  const ringMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.65,
    })
  );
  const circadianRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.76, 0.012, 8, 44)), ringMat);
  circadianRing.rotation.x = Math.PI * 0.42;
  symbolicGroup.add(circadianRing);

  // Deep 3D branched neural network (16 branching axon/dendrite pathways with soma nodes)
  const dendriteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.72,
      roughness: 0.25,
      transparent: true,
      opacity: 0.78,
    })
  );
  const somaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    })
  );

  const neuralCurves: THREE.CatmullRomCurve3[] = [];
  const branchAnchors: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
    // Hippocampus -> Frontal cortex memory consolidation pathways
    [new THREE.Vector3(-0.14, -0.02, 0.04), new THREE.Vector3(-0.28, 0.24, 0.18), new THREE.Vector3(-0.18, 0.28, 0.44)],
    [new THREE.Vector3(0.14, -0.02, 0.04), new THREE.Vector3(0.28, 0.24, 0.18), new THREE.Vector3(0.18, 0.28, 0.44)],
    [new THREE.Vector3(-0.16, 0.02, -0.08), new THREE.Vector3(-0.38, 0.22, -0.14), new THREE.Vector3(-0.24, 0.34, -0.34)],
    [new THREE.Vector3(0.16, 0.02, -0.08), new THREE.Vector3(0.38, 0.22, -0.14), new THREE.Vector3(0.24, 0.34, -0.34)],
    // Cross-hemisphere callosal fibers
    [new THREE.Vector3(-0.34, 0.16, 0.24), new THREE.Vector3(0.0, 0.34, 0.2), new THREE.Vector3(0.34, 0.16, 0.24)],
    [new THREE.Vector3(-0.36, 0.2, -0.06), new THREE.Vector3(0.0, 0.4, -0.04), new THREE.Vector3(0.36, 0.2, -0.06)],
    [new THREE.Vector3(-0.28, 0.12, -0.34), new THREE.Vector3(0.0, 0.28, -0.38), new THREE.Vector3(0.28, 0.12, -0.34)],
    // Temporal-Parietal dendritic arborizations
    [new THREE.Vector3(-0.38, -0.06, 0.1), new THREE.Vector3(-0.46, 0.12, 0.02), new THREE.Vector3(-0.32, 0.36, 0.08)],
    [new THREE.Vector3(0.38, -0.06, 0.1), new THREE.Vector3(0.46, 0.12, 0.02), new THREE.Vector3(0.32, 0.36, 0.08)],
    // SCN / Hypothalamus -> Pineal -> Brainstem sleep regulation tract
    [new THREE.Vector3(0.0, -0.09, 0.24), new THREE.Vector3(-0.08, 0.04, 0.04), new THREE.Vector3(0.0, 0.01, -0.14)],
    [new THREE.Vector3(0.0, 0.01, -0.14), new THREE.Vector3(0.1, -0.14, -0.18), new THREE.Vector3(0.0, -0.36, -0.08)],
    // Extended outer dendritic branches with realistic synaptic forks
    [new THREE.Vector3(-0.24, 0.28, 0.36), new THREE.Vector3(-0.42, 0.34, 0.26), new THREE.Vector3(-0.54, 0.22, 0.14)],
    [new THREE.Vector3(0.24, 0.28, 0.36), new THREE.Vector3(0.42, 0.34, 0.26), new THREE.Vector3(0.54, 0.22, 0.14)],
    [new THREE.Vector3(-0.24, 0.3, -0.28), new THREE.Vector3(-0.44, 0.32, -0.22), new THREE.Vector3(-0.52, 0.14, -0.28)],
    [new THREE.Vector3(0.24, 0.3, -0.28), new THREE.Vector3(0.44, 0.32, -0.22), new THREE.Vector3(0.52, 0.14, -0.28)],
    [new THREE.Vector3(-0.18, 0.38, 0.04), new THREE.Vector3(0.0, 0.48, 0.08), new THREE.Vector3(0.18, 0.38, 0.04)],
  ];

  const somaGeo = trackGeo(new THREE.OctahedronGeometry(0.028, 1));
  const neuralNetGroup = new THREE.Group();
  neuralNetGroup.name = 'BranchedNeuralNetwork';
  for (const [p0, p1, p2] of branchAnchors) {
    const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
    neuralCurves.push(curve);
    const tube = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 14, 0.0085, 6, false)), dendriteMat);
    neuralNetGroup.add(tube);

    // Secondary dendritic fork off midpoint
    const forkEnd = p1.clone().add(new THREE.Vector3(p1.x * 0.26, 0.1, p1.z * 0.22));
    const forkCurve = new THREE.CatmullRomCurve3([p1, forkEnd]);
    const forkTube = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(forkCurve, 6, 0.0055, 5, false)), dendriteMat);
    neuralNetGroup.add(forkTube);

    const soma = new THREE.Mesh(somaGeo, somaMat);
    soma.position.copy(p2);
    neuralNetGroup.add(soma);
  }
  symbolicGroup.add(neuralNetGroup);

  // Action-potential synaptic pulses traveling strictly along the 3D branched neural curves
  const particleCount = 48;
  const particleGeo = trackGeo(new THREE.SphereGeometry(0.02, 8, 8));
  const particleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );
  const pulseInst = new THREE.InstancedMesh(particleGeo, particleMat, particleCount);
  pulseInst.name = 'ConceptualSignalParticles';
  symbolicGroup.add(pulseInst);

  // Illustrative EEG wave canvas panel (sleek, positioned cleanly below brain)
  const hasDom = typeof document !== 'undefined';
  const eegCanvas = hasDom ? document.createElement('canvas') : null;
  if (eegCanvas) {
    eegCanvas.width = 512;
    eegCanvas.height = 148;
  }
  const eegCtx = eegCanvas ? eegCanvas.getContext('2d') : null;
  const eegTex = eegCanvas
    ? new THREE.CanvasTexture(eegCanvas)
    : new THREE.CanvasTexture({ width: 2, height: 2 } as unknown as HTMLCanvasElement);
  eegTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(eegTex);

  const eegMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: eegTex,
      emissive: 0xffffff,
      emissiveMap: eegTex,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.92,
    })
  );
  const eegBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.48, 0.44)), eegMat);
  eegBoard.name = 'IllustrativeEEGBoard';
  eegBoard.position.set(0, -0.92, 0.22);
  symbolicGroup.add(eegBoard);

  let activeMode: BrainVisualModeId = 'ciclo_circadiano';
  let symbolicVisible = true;
  let headTransition = 0.72;
  const dummy = new THREE.Object3D();
  const samplePt = new THREE.Vector3();

  const drawEeg = (timeSec: number) => {
    if (!eegCtx || !eegCanvas) return;
    const w = eegCanvas.width;
    const h = eegCanvas.height;
    eegCtx.fillStyle = '#07101f';
    eegCtx.fillRect(0, 0, w, h);
    eegCtx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    eegCtx.lineWidth = 1;
    for (let x = 32; x < w; x += 48) {
      eegCtx.beginPath();
      eegCtx.moveTo(x, 0);
      eegCtx.lineTo(x, h);
      eegCtx.stroke();
    }
    const modeMeta = BRAIN_VISUAL_MODES.find((m) => m.id === activeMode) ?? BRAIN_VISUAL_MODES[0];
    eegCtx.fillStyle = '#cbd5e1';
    eegCtx.font = 'bold 12px sans-serif';
    eegCtx.fillText(`ESQUEMA ILUSTRATIVO · ${modeMeta.shortLabel.toUpperCase()}`, 14, 22);

    const freq =
      activeMode === 'fases_sueno_eeg' ? 4.8 : activeMode === 'microsuenos' ? 3.0 : 7.8;
    const amp = activeMode === 'microsuenos' ? 30 : 24;
    eegCtx.strokeStyle =
      activeMode === 'melatonina_conceptual'
        ? '#c084fc'
        : activeMode === 'adenosina_conceptual'
          ? '#fbbf24'
          : activeMode === 'fases_sueno_eeg'
            ? '#34d399'
            : '#38bdf8';
    eegCtx.lineWidth = 2.6;
    eegCtx.beginPath();
    for (let x = 14; x < w - 14; x += 3) {
      const nx = (x - 14) / (w - 28);
      const dip = activeMode === 'microsuenos' && Math.sin(nx * 6 + timeSec * 0.9) > 0.55 ? 0.22 : 1.0;
      const y =
        86 +
        Math.sin(nx * freq * Math.PI * 2 + timeSec * 3.6) * amp * dip +
        Math.cos(nx * 17 + timeSec * 5.2) * 5 * dip;
      if (x === 14) eegCtx.moveTo(x, y);
      else eegCtx.lineTo(x, y);
    }
    eegCtx.stroke();
    eegTex.needsUpdate = true;
  };

  const applyVisibility = () => {
    const showSym = symbolicVisible && activeMode !== 'anatomia_pura';
    symbolicGroup.visible = showSym;
    headMat.opacity = Math.max(0.04, (1 - headTransition) * 0.44);
    cortexMat.opacity = activeMode === 'redes_sinapsis' ? 0.62 : 0.66 + (1 - headTransition * 0.22) * 0.3;
    const colorHex =
      activeMode === 'melatonina_conceptual'
        ? 0xc084fc
        : activeMode === 'adenosina_conceptual'
          ? 0xf59e0b
          : activeMode === 'fases_sueno_eeg'
            ? 0x34d399
            : activeMode === 'microsuenos'
              ? 0xf43f5e
              : 0x38bdf8;
    particleMat.emissive.setHex(colorHex);
    dendriteMat.emissive.setHex(colorHex);
    somaMat.emissive.setHex(colorHex);
    ringMat.color.setHex(colorHex);
    ringMat.emissive.setHex(colorHex);
    circadianRing.visible = activeMode === 'ciclo_circadiano' || activeMode === 'melatonina_conceptual';
    eegBoard.visible = activeMode === 'fases_sueno_eeg' || activeMode === 'microsuenos';
  };

  applyVisibility();
  drawEeg(0);

  return {
    group,
    setMode: (mode) => {
      activeMode = mode;
      applyVisibility();
    },
    setSymbolicLayerVisible: (visible) => {
      symbolicVisible = visible;
      applyVisibility();
    },
    setHeadTransition: (t) => {
      headTransition = Math.max(0, Math.min(1, t));
      applyVisibility();
    },
    update: (timeSec) => {
      brainRoot.rotation.y = Math.sin(timeSec * 0.42) * 0.32;
      symbolicGroup.rotation.y = brainRoot.rotation.y;
      headGroup.rotation.y = brainRoot.rotation.y * 0.5;
      circadianRing.rotation.z = timeSec * 0.38;
      hippoMat.emissiveIntensity = 0.5 + 0.45 * Math.sin(timeSec * 2.4);

      for (let i = 0; i < particleCount; i++) {
        const curve = neuralCurves[i % neuralCurves.length];
        const speed = 0.28 + (i % 5) * 0.08;
        const u = ((timeSec * speed + i * 0.173) % 1 + 1) % 1;
        curve.getPointAt(u, samplePt);
        dummy.position.copy(samplePt);
        const pulse = 0.65 + 0.65 * Math.sin(u * Math.PI);
        dummy.scale.setScalar(pulse);
        dummy.updateMatrix();
        pulseInst.setMatrixAt(i, dummy.matrix);
      }
      pulseInst.instanceMatrix.needsUpdate = true;
      drawEeg(timeSec);
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      group.parent?.remove(group);
    },
  };
}
