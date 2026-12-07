/**
 * NervousSystem.ts
 * Educational 3D human nervous system: cerebral hemispheres with individually selectable
 * regions (frontal, parietal, temporal, occipital), cerebellum, brainstem, spinal cord,
 * major peripheral nerves, stylized neural signal pulses, PLUS a magnified Neuron model.
 */

import * as THREE from 'three';
import type { AnatomyMaterialBank } from './AnatomyMaterials';

export interface NervousSystemBuild {
  group: THREE.Group;
  organGroups: Record<string, THREE.Group[]>;
  signalParticles: THREE.InstancedMesh;
  motorPaths: THREE.CatmullRomCurve3[];
  sensoryPaths: THREE.CatmullRomCurve3[];
  reflexPaths: THREE.CatmullRomCurve3[];
  magnifiedNeuronGroup: THREE.Group;
  neuronPulseInstanced: THREE.InstancedMesh;
  neuronAxonPath: THREE.CatmullRomCurve3;
  disposables: THREE.BufferGeometry[];
}

export function buildNervousSystem(
  materials: AnatomyMaterialBank,
  particleCount = 26,
): NervousSystemBuild {
  const disposables: THREE.BufferGeometry[] = [];
  const organGroups: Record<string, THREE.Group[]> = {};

  const root = new THREE.Group();
  root.name = 'system_nervous';

  function register(organId: string, parent: THREE.Object3D = root): THREE.Group {
    const g = new THREE.Group();
    g.name = `organ_${organId}`;
    g.userData.organId = organId;
    g.userData.layerId = 'sistema_nervioso';
    parent.add(g);
    if (!organGroups[organId]) organGroups[organId] = [];
    organGroups[organId].push(g);
    return g;
  }

  function tag(g: THREE.Object3D, organId: string) {
    g.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.userData.organId = organId;
        c.userData.layerId = 'sistema_nervioso';
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
  }

  // ---------------- BRAIN (HEMISPHERES + SELECTABLE LOBES) ----------------
  const brainRoot = register('cerebro');
  const lobeGeo = new THREE.SphereGeometry(0.038, 14, 12);
  disposables.push(lobeGeo);

  // Frontal lobe
  const frontalGroup = register('lobulo_frontal', brainRoot);
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(lobeGeo, materials.get('brain_frontal'));
    m.scale.set(0.86, 0.96, 1.05);
    m.position.set(side * 0.032, 1.652, 0.038);
    frontalGroup.add(m);
  }
  tag(frontalGroup, 'lobulo_frontal');

  // Parietal lobe
  const parietalGroup = register('lobulo_parietal', brainRoot);
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(lobeGeo, materials.get('brain_parietal'));
    m.scale.set(0.92, 0.92, 1.02);
    m.position.set(side * 0.034, 1.672, -0.015);
    parietalGroup.add(m);
  }
  tag(parietalGroup, 'lobulo_parietal');

  // Temporal lobe
  const temporalGroup = register('lobulo_temporal', brainRoot);
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(lobeGeo, materials.get('brain_temporal'));
    m.scale.set(0.68, 0.62, 1.15);
    m.position.set(side * 0.056, 1.622, 0.002);
    temporalGroup.add(m);
  }
  tag(temporalGroup, 'lobulo_temporal');

  // Occipital lobe
  const occipitalGroup = register('lobulo_occipital', brainRoot);
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(lobeGeo, materials.get('brain_occipital'));
    m.scale.set(0.82, 0.82, 0.86);
    m.position.set(side * 0.028, 1.635, -0.058);
    occipitalGroup.add(m);
  }
  tag(occipitalGroup, 'lobulo_occipital');

  // ---------------- CEREBELLUM ----------------
  const cerebGroup = register('cerebelo');
  const cerebGeo = new THREE.SphereGeometry(0.028, 12, 10);
  disposables.push(cerebGeo);
  for (const side of [-1, 1]) {
    const c = new THREE.Mesh(cerebGeo, materials.get('cerebellum'));
    c.scale.set(1.05, 0.78, 0.9);
    c.position.set(side * 0.024, 1.584, -0.056);
    cerebGroup.add(c);
  }
  tag(cerebGroup, 'cerebelo');

  // ---------------- BRAINSTEM ----------------
  const stemGroup = register('tronco_encefalico');
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.608, -0.014),
    new THREE.Vector3(0, 1.568, -0.02),
    new THREE.Vector3(0, 1.518, -0.024),
  ]);
  const stemGeo = new THREE.TubeGeometry(stemCurve, 10, 0.0135, 8, false);
  disposables.push(stemGeo);
  stemGroup.add(new THREE.Mesh(stemGeo, materials.get('brainstem')));
  tag(stemGroup, 'tronco_encefalico');

  // ---------------- SPINAL CORD ----------------
  const spinalGroup = register('medula_espinal');
  const spinalCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.518, -0.024),
    new THREE.Vector3(0, 1.4, -0.022),
    new THREE.Vector3(0, 1.24, -0.052),
    new THREE.Vector3(0, 1.05, -0.028),
    new THREE.Vector3(0, 0.93, -0.036),
  ]);
  const spinalGeo = new THREE.TubeGeometry(spinalCurve, 26, 0.0085, 8, false);
  disposables.push(spinalGeo);
  spinalGroup.add(new THREE.Mesh(spinalGeo, materials.get('spinal_cord')));
  tag(spinalGroup, 'medula_espinal');

  // ---------------- MAJOR PERIPHERAL NERVES ----------------
  const nervesGroup = register('nervios_perifericos');
  const nerveMat = materials.get('nerve');

  const motorPaths: THREE.CatmullRomCurve3[] = [spinalCurve];
  const sensoryPaths: THREE.CatmullRomCurve3[] = [];
  const reflexPaths: THREE.CatmullRomCurve3[] = [];

  for (const side of [-1, 1]) {
    // Brachial plexus -> arm
    const armNerve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.41, -0.024),
      new THREE.Vector3(side * 0.11, 1.39, -0.004),
      new THREE.Vector3(side * 0.205, 1.35, 0.018),
      new THREE.Vector3(side * 0.222, 1.12, 0.006),
      new THREE.Vector3(side * 0.242, 0.86, 0.008),
    ]);
    // Intercostal thoracic branches
    const intercostal = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.26, -0.048),
      new THREE.Vector3(side * 0.095, 1.255, -0.024),
      new THREE.Vector3(side * 0.115, 1.25, 0.045),
    ]);
    // Sciatic / femoral nerve -> leg
    const legNerve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.96, -0.034),
      new THREE.Vector3(side * 0.088, 0.88, -0.034),
      new THREE.Vector3(side * 0.096, 0.56, -0.018),
      new THREE.Vector3(side * 0.096, 0.16, -0.014),
    ]);

    for (const [curve, r] of [
      [armNerve, 0.0036],
      [intercostal, 0.0024],
      [legNerve, 0.0044],
    ] as const) {
      const geo = new THREE.TubeGeometry(curve, 14, r, 6, false);
      disposables.push(geo);
      nervesGroup.add(new THREE.Mesh(geo, nerveMat));
    }

    // Motor descends brain -> arm/leg
    motorPaths.push(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.03, 1.66, 0.02),
        new THREE.Vector3(0, 1.54, -0.02),
        new THREE.Vector3(0, 1.41, -0.024),
        new THREE.Vector3(side * 0.205, 1.35, 0.018),
        new THREE.Vector3(side * 0.242, 0.86, 0.008),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.025, 1.66, 0.01),
        new THREE.Vector3(0, 1.4, -0.022),
        new THREE.Vector3(0, 0.96, -0.034),
        new THREE.Vector3(side * 0.096, 0.56, -0.018),
        new THREE.Vector3(side * 0.096, 0.16, -0.014),
      ]),
    );
    // Sensory ascends hand/foot -> spinal cord -> parietal cortex
    sensoryPaths.push(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.242, 0.86, 0.008),
        new THREE.Vector3(side * 0.205, 1.35, 0.018),
        new THREE.Vector3(0, 1.41, -0.024),
        new THREE.Vector3(0, 1.55, -0.02),
        new THREE.Vector3(side * 0.032, 1.67, -0.015),
      ]),
    );
    // Spinal reflex arc (fast knee/arm -> spinal cord -> back out)
    reflexPaths.push(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.096, 0.48, 0.01),
        new THREE.Vector3(side * 0.092, 0.72, -0.018),
        new THREE.Vector3(0, 0.98, -0.034),
        new THREE.Vector3(side * 0.092, 0.74, 0.016),
        new THREE.Vector3(side * 0.096, 0.54, 0.025),
      ]),
    );
  }
  tag(nervesGroup, 'nervios_perifericos');

  // ---------------- STYLIZED NEURAL SIGNAL PULSES ----------------
  const pulseGeo = new THREE.SphereGeometry(0.0088, 8, 6);
  disposables.push(pulseGeo);
  const pCount = Math.max(10, Math.min(40, particleCount));
  const signalParticles = new THREE.InstancedMesh(pulseGeo, materials.get('neural_pulse'), pCount);
  signalParticles.name = 'nervous_signal_pulses';
  signalParticles.userData.layerId = 'sistema_nervioso';
  signalParticles.frustumCulled = false;
  root.add(signalParticles);

  // ---------------- MAGNIFIED NEURON MODEL (FOR VISTA AMPLIADA) ----------------
  const magnifiedNeuronGroup = new THREE.Group();
  magnifiedNeuronGroup.name = 'magnified_neuron';
  magnifiedNeuronGroup.visible = false;

  // Soma (cell body) + nucleus
  const somaGeo = new THREE.SphereGeometry(0.24, 18, 14);
  disposables.push(somaGeo);
  const soma = new THREE.Mesh(somaGeo, materials.get('spinal_cord'));
  soma.position.set(-0.78, 0.04, 0);
  magnifiedNeuronGroup.add(soma);

  const nucGeo = new THREE.SphereGeometry(0.09, 12, 10);
  disposables.push(nucGeo);
  const nucleus = new THREE.Mesh(nucGeo, materials.get('brain_frontal'));
  nucleus.position.set(-0.78, 0.04, 0.14);
  magnifiedNeuronGroup.add(nucleus);

  // Dendrites branching from soma
  const dendriteEnds: [number, number, number][] = [
    [-1.28, 0.44, 0.18],
    [-1.34, 0.12, -0.22],
    [-1.22, -0.38, 0.16],
    [-0.95, 0.52, -0.18],
    [-0.92, -0.46, -0.15],
    [-1.16, 0.28, 0.34],
  ];
  for (const [dx, dy, dz] of dendriteEnds) {
    const dCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.78, 0.04, 0),
      new THREE.Vector3((-0.78 + dx) * 0.52, (0.04 + dy) * 0.55, dz * 0.6),
      new THREE.Vector3(dx, dy, dz),
    ]);
    const dGeo = new THREE.TubeGeometry(dCurve, 10, 0.024, 6, false);
    disposables.push(dGeo);
    magnifiedNeuronGroup.add(new THREE.Mesh(dGeo, materials.get('nerve')));
  }

  // Axon + Myelin sheaths
  const neuronAxonPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.56, 0.04, 0),
    new THREE.Vector3(-0.15, 0.08, 0.04),
    new THREE.Vector3(0.32, -0.03, -0.02),
    new THREE.Vector3(0.76, 0.02, 0.0),
  ]);
  const axonGeo = new THREE.TubeGeometry(neuronAxonPath, 24, 0.032, 8, false);
  disposables.push(axonGeo);
  magnifiedNeuronGroup.add(new THREE.Mesh(axonGeo, materials.get('nerve')));

  const myelinGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.21, 12);
  disposables.push(myelinGeo);
  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 4; i++) {
    const t = 0.16 + i * 0.22;
    neuronAxonPath.getPointAt(t, tmpPos);
    neuronAxonPath.getTangentAt(t, tmpTan);
    const sheath = new THREE.Mesh(myelinGeo, materials.get('myelin'));
    sheath.position.copy(tmpPos);
    sheath.quaternion.setFromUnitVectors(upAxis, tmpTan.normalize());
    magnifiedNeuronGroup.add(sheath);
  }

  // Axon terminals & Synapse gap + postsynaptic receptor hint
  const termEnds: [number, number, number][] = [
    [1.12, 0.28, 0.12],
    [1.18, 0.02, -0.14],
    [1.1, -0.26, 0.1],
  ];
  const knobGeo = new THREE.SphereGeometry(0.052, 10, 8);
  disposables.push(knobGeo);
  for (const [tx, ty, tz] of termEnds) {
    const tCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.76, 0.02, 0),
      new THREE.Vector3(0.95, ty * 0.55, tz * 0.55),
      new THREE.Vector3(tx, ty, tz),
    ]);
    const tGeo = new THREE.TubeGeometry(tCurve, 8, 0.02, 6, false);
    disposables.push(tGeo);
    magnifiedNeuronGroup.add(new THREE.Mesh(tGeo, materials.get('nerve')));
    const knob = new THREE.Mesh(knobGeo, materials.get('spinal_cord'));
    knob.position.set(tx, ty, tz);
    magnifiedNeuronGroup.add(knob);
  }

  // Magnified neuron impulse spheres (saltatory conduction visual)
  const nPulseGeo = new THREE.SphereGeometry(0.062, 10, 8);
  disposables.push(nPulseGeo);
  const neuronPulseInstanced = new THREE.InstancedMesh(nPulseGeo, materials.get('neural_pulse'), 8);
  neuronPulseInstanced.name = 'magnified_neuron_pulses';
  neuronPulseInstanced.frustumCulled = false;
  magnifiedNeuronGroup.add(neuronPulseInstanced);

  return {
    group: root,
    organGroups,
    signalParticles,
    motorPaths,
    sensoryPaths,
    reflexPaths,
    magnifiedNeuronGroup,
    neuronPulseInstanced,
    neuronAxonPath,
    disposables,
  };
}
