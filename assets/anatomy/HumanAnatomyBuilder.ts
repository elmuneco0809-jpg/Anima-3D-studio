/**
 * HumanAnatomyBuilder.ts
 * Assembles the complete articulated 3D human anatomy laboratory rig:
 * - Articulated skin & subcutaneous adipose layers
 * - All 7 biological systems (Skeletal, Muscular, Digestive, Respiratory, Circulatory, Nervous, Urinary)
 * - Magnified showcase stage (Alveoli, Neuron, Nephron)
 * - Non-rebuilding layer/organ visibility, opacity, X-Ray, cutaway clipping plane, exploded view + reset,
 *   organ isolation, highlight emissive, raycast pickables, and full GPU disposal.
 */

import * as THREE from 'three';
import {
  ANATOMY_CATALOG_BY_ID,
  BIOLOGICAL_SYSTEMS,
} from './AnatomyCatalog';
import {
  ANATOMY_LAYER_IDS,
  type AnatomyCharacterOption,
  type AnatomyConfig,
  type AnatomyLayerId,
  getParticleBudgetForQuality,
} from './AnatomyConfig';
import { createAnatomyMaterialBank, type AnatomyMaterialBank } from './AnatomyMaterials';
import { buildSkeletalSystem, type SkeletalSystemBuild } from './SkeletalSystem';
import { buildMuscularSystem, type MuscularSystemBuild } from './MuscularSystem';
import { buildDigestiveSystem, type DigestiveSystemBuild } from './DigestiveSystem';
import { buildRespiratorySystem, type RespiratorySystemBuild } from './RespiratorySystem';
import { buildCirculatorySystem, type CirculatorySystemBuild } from './CirculatorySystem';
import { buildNervousSystem, type NervousSystemBuild } from './NervousSystem';
import { buildUrinarySystem, type UrinarySystemBuild } from './UrinarySystem';
import { evaluateAnatomyRigAt, type EvaluatedAnatomySequenceFrame } from './AnatomyAnimations';

export interface AnatomyRigHandle {
  root: THREE.Group;
  bodyRoot: THREE.Group;
  magnifiedRoot: THREE.Group;
  materials: AnatomyMaterialBank;
  skeletal: SkeletalSystemBuild;
  muscular: MuscularSystemBuild;
  digestive: DigestiveSystemBuild;
  respiratory: RespiratorySystemBuild;
  circulatory: CirculatorySystemBuild;
  nervous: NervousSystemBuild;
  urinary: UrinarySystemBuild;
  applyConfig: (
    config: AnatomyConfig,
    character: AnatomyCharacterOption,
    sequenceOverride?: EvaluatedAnatomySequenceFrame | null,
  ) => void;
  evaluateAt: (timeSec: number, config: AnatomyConfig) => void;
  getPickableMeshes: () => THREE.Object3D[];
  getOrganWorldAnchor: (organId: string, out: THREE.Vector3) => boolean;
  getActiveClippingPlane: () => THREE.Plane | null;
  dispose: () => void;
}

interface OrganRecord {
  id: string;
  layer: AnatomyLayerId;
  groups: THREE.Group[];
  basePositions: THREE.Vector3[];
  explodeOffset: THREE.Vector3;
}

function buildArticulatedShell(
  joints: SkeletalSystemBuild['joints'],
  material: THREE.Material,
  layerId: AnatomyLayerId,
  radiusBias: number,
  disposables: THREE.BufferGeometry[],
): THREE.Group[] {
  const shellGroups: THREE.Group[] = [];

  function attachPart(parent: THREE.Object3D, mesh: THREE.Mesh) {
    const g = new THREE.Group();
    g.name = `shell_${layerId}`;
    g.userData.layerId = layerId;
    mesh.userData.layerId = layerId;
    mesh.castShadow = layerId === 'piel';
    mesh.receiveShadow = true;
    g.add(mesh);
    parent.add(g);
    shellGroups.push(g);
  }

  // Head shell
  const headGeo = new THREE.SphereGeometry(0.106 + radiusBias, 18, 14);
  disposables.push(headGeo);
  const head = new THREE.Mesh(headGeo, material);
  head.scale.set(0.92, 1.14, 1.04);
  head.position.set(0, 0.06, 0.014);
  attachPart(joints.headPivot, head);

  // Neck cylinder
  const neckGeo = new THREE.CylinderGeometry(0.052 + radiusBias, 0.058 + radiusBias, 0.14, 14);
  disposables.push(neckGeo);
  const neck = new THREE.Mesh(neckGeo, material);
  neck.position.set(0, 0.065, 0.018);
  attachPart(joints.neckPivot, neck);

  // Upper torso / chest
  const chestGeo = new THREE.CapsuleGeometry(0.132 + radiusBias, 0.15, 8, 16);
  disposables.push(chestGeo);
  const chest = new THREE.Mesh(chestGeo, material);
  chest.scale.set(1.26, 1.0, 0.84);
  chest.position.set(0, 0.145, 0.036);
  attachPart(joints.thoraxPivot, chest);

  // Abdomen / waist
  const abdGeo = new THREE.CylinderGeometry(0.134 + radiusBias, 0.128 + radiusBias, 0.21, 16);
  disposables.push(abdGeo);
  const abd = new THREE.Mesh(abdGeo, material);
  abd.scale.set(1.16, 1.0, 0.82);
  abd.position.set(0, 0.085, 0.042);
  attachPart(joints.lumbarPivot, abd);

  // Pelvis / hips
  const pelvGeo = new THREE.SphereGeometry(0.145 + radiusBias, 16, 12);
  disposables.push(pelvGeo);
  const pelv = new THREE.Mesh(pelvGeo, material);
  pelv.scale.set(1.18, 0.88, 0.84);
  pelv.position.set(0, -0.01, 0.0);
  attachPart(joints.pelvisPivot, pelv);

  // Limbs (arms & legs)
  const upperArmGeo = new THREE.CapsuleGeometry(0.042 + radiusBias * 0.7, 0.21, 6, 12);
  const forearmGeo = new THREE.CapsuleGeometry(0.034 + radiusBias * 0.6, 0.2, 6, 12);
  const handGeo = new THREE.SphereGeometry(0.036 + radiusBias * 0.4, 10, 8);
  const thighGeo = new THREE.CapsuleGeometry(0.068 + radiusBias * 0.9, 0.29, 8, 14);
  const shinGeo = new THREE.CapsuleGeometry(0.048 + radiusBias * 0.7, 0.3, 8, 14);
  const footGeo = new THREE.SphereGeometry(0.042 + radiusBias * 0.4, 10, 8);
  disposables.push(upperArmGeo, forearmGeo, handGeo, thighGeo, shinGeo, footGeo);

  for (const [side, sh, el, wr, hip, kn, an] of [
    [1, joints.leftShoulder, joints.leftElbow, joints.leftWrist, joints.leftHip, joints.leftKnee, joints.leftAnkle],
    [-1, joints.rightShoulder, joints.rightElbow, joints.rightWrist, joints.rightHip, joints.rightKnee, joints.rightAnkle],
  ] as const) {
    const ua = new THREE.Mesh(upperArmGeo, material);
    ua.position.set(side * 0.012, -0.14, 0);
    attachPart(sh, ua);

    const fa = new THREE.Mesh(forearmGeo, material);
    fa.position.set(0, -0.128, 0);
    attachPart(el, fa);

    const ha = new THREE.Mesh(handGeo, material);
    ha.scale.set(0.95, 1.38, 0.56);
    ha.position.set(0, -0.058, 0.004);
    attachPart(wr, ha);

    const th = new THREE.Mesh(thighGeo, material);
    th.position.set(side * 0.008, -0.2, 0.0);
    attachPart(hip, th);

    const sn = new THREE.Mesh(shinGeo, material);
    sn.position.set(0, -0.2, -0.004);
    attachPart(kn, sn);

    const ft = new THREE.Mesh(footGeo, material);
    ft.scale.set(0.88, 0.58, 1.92);
    ft.position.set(0, -0.056, 0.048);
    attachPart(an, ft);
  }

  return shellGroups;
}

export function buildHumanAnatomyRig(quality: AnatomyConfig['quality'] = 'movil'): AnatomyRigHandle {
  const disposables: THREE.BufferGeometry[] = [];
  const materials = createAnatomyMaterialBank();
  const particleBudget = getParticleBudgetForQuality(quality);

  const root = new THREE.Group();
  root.name = 'human_anatomy_lab_root';

  const bodyRoot = new THREE.Group();
  bodyRoot.name = 'human_anatomy_body';
  root.add(bodyRoot);

  const magnifiedRoot = new THREE.Group();
  magnifiedRoot.name = 'human_anatomy_magnified_stage';
  magnifiedRoot.position.set(0, 0.95, 0);
  magnifiedRoot.visible = false;
  root.add(magnifiedRoot);

  // Build all 7 systems
  const skeletal = buildSkeletalSystem(materials);
  bodyRoot.add(skeletal.group);

  const muscular = buildMuscularSystem(skeletal.joints, materials);

  // Internal organs mount inside pelvisPivot so when the skeleton squats/walks subtly,
  // torso viscera stay anchored to the trunk!
  const visceraAnchor = new THREE.Group();
  visceraAnchor.name = 'viscera_trunk_anchor';
  visceraAnchor.position.set(0, -0.91, 0); // counteracts pelvisPivot y=0.91 so world-space coords align
  skeletal.joints.pelvisPivot.add(visceraAnchor);

  const digestive = buildDigestiveSystem(materials, Math.floor(particleBudget * 0.55));
  const respiratory = buildRespiratorySystem(materials, Math.floor(particleBudget * 0.75));
  const circulatory = buildCirculatorySystem(materials, particleBudget);
  const nervous = buildNervousSystem(materials, Math.floor(particleBudget * 0.8));
  const urinary = buildUrinarySystem(materials, Math.floor(particleBudget * 0.5));

  visceraAnchor.add(digestive.group);
  visceraAnchor.add(respiratory.group);
  visceraAnchor.add(circulatory.group);
  visceraAnchor.add(nervous.group);
  visceraAnchor.add(urinary.group);

  // Attach magnified models to magnified stage
  magnifiedRoot.add(respiratory.magnifiedAlveoliGroup);
  magnifiedRoot.add(nervous.magnifiedNeuronGroup);
  magnifiedRoot.add(urinary.magnifiedNephronGroup);

  // Build articulated Skin & Adipose layers
  const skinShellGroups = buildArticulatedShell(
    skeletal.joints,
    materials.get('skin'),
    'piel',
    0.012,
    disposables,
  );
  const adiposeShellGroups = buildArticulatedShell(
    skeletal.joints,
    materials.get('adipose'),
    'tejido_adiposo',
    0.004,
    disposables,
  );

  // Index all organs for instant O(1) visibility, exploded offsets, isolation, and highlight
  const organRecords = new Map<string, OrganRecord>();
  const allOrganSources: Record<string, THREE.Group[]>[] = [
    skeletal.organGroups,
    muscular.organGroups,
    digestive.organGroups,
    respiratory.organGroups,
    circulatory.organGroups,
    nervous.organGroups,
    urinary.organGroups,
  ];
  for (const source of allOrganSources) {
    for (const [organId, groups] of Object.entries(source)) {
      const cat = ANATOMY_CATALOG_BY_ID[organId];
      const layer: AnatomyLayerId = cat?.layer ?? 'organos_internos';
      const explodeArr = cat?.explodeOffset ?? [0, 0, 0];
      organRecords.set(organId, {
        id: organId,
        layer,
        groups,
        basePositions: groups.map((g) => g.position.clone()),
        explodeOffset: new THREE.Vector3(explodeArr[0], explodeArr[1], explodeArr[2]),
      });
    }
  }

  // Highlight material tracking (restore original materials cleanly when selection changes)
  const originalMeshMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  let currentHighlightedId: string | null = null;
  const clippingPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
  let clippingEnabled = false;

  function setHighlightedOrgan(organId: string | null) {
    if (currentHighlightedId === organId) return;
    // Restore previous
    for (const [mesh, mat] of originalMeshMaterials.entries()) {
      mesh.material = mat;
    }
    originalMeshMaterials.clear();
    currentHighlightedId = organId;

    if (!organId) return;
    const rec = organRecords.get(organId);
    if (!rec) return;
    const hiMat = materials.get('highlight_organ');
    for (const g of rec.groups) {
      g.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && !(mesh as THREE.InstancedMesh).isInstancedMesh) {
          originalMeshMaterials.set(mesh, mesh.material);
          mesh.material = hiMat;
        }
      });
    }
  }

  function applyConfig(
    config: AnatomyConfig,
    character: AnatomyCharacterOption,
    sequenceOverride?: EvaluatedAnatomySequenceFrame | null,
  ) {
    const effectiveViewMode = sequenceOverride ? sequenceOverride.viewMode : config.viewMode;
    const effectiveExplode =
      effectiveViewMode === 'vista_explosionada'
        ? (sequenceOverride ? sequenceOverride.explodeAmount : Math.max(0.01, config.explodeAmount))
        : (sequenceOverride ? sequenceOverride.explodeAmount : config.explodeAmount);

    // 1. Apply character proportions safely (never distort incompatible characters!)
    const props = character.compatible
      ? character.proportions
      : {
          heightMeters: 1.75,
          shoulderWidthScale: 1,
          hipWidthScale: 1,
          torsoDepthScale: 1,
          headScale: 1,
          limbThicknessScale: 1,
          skinHex: '#d9b194',
        };
    const heightScale = props.heightMeters / 1.75;
    bodyRoot.scale.set(
      heightScale * ((props.shoulderWidthScale + props.hipWidthScale) * 0.5),
      heightScale,
      heightScale * props.torsoDepthScale,
    );
    skeletal.joints.headPivot.scale.setScalar(props.headScale);
    materials.setSkinColor(props.skinHex);

    // 2. Magnified stage vs full human body
    const isMagnified = effectiveViewMode === 'vista_ampliada';
    bodyRoot.visible = !isMagnified;
    magnifiedRoot.visible = isMagnified;
    respiratory.magnifiedAlveoliGroup.visible = isMagnified && config.magnifiedStructure === 'alveolos';
    nervous.magnifiedNeuronGroup.visible = isMagnified && config.magnifiedStructure === 'neurona';
    urinary.magnifiedNephronGroup.visible = isMagnified && config.magnifiedStructure === 'nefrona';

    // 3. X-Ray mode
    materials.applyXRayMode(effectiveViewMode === 'rayos_x');

    // 4. Cutaway clipping plane
    const useCut = effectiveViewMode === 'corte_anatomico' || config.cutPlane.enabled;
    clippingEnabled = useCut && !isMagnified;
    if (clippingEnabled) {
      const depth = sequenceOverride ? sequenceOverride.cutPlaneDepth : config.cutPlane.depth;
      const sign = config.cutPlane.inverted ? -1 : 1;
      if (config.cutPlane.axis === 'sagital') {
        clippingPlane.normal.set(-1 * sign, 0, 0);
        clippingPlane.constant = depth * 0.34 * sign;
      } else if (config.cutPlane.axis === 'coronal') {
        clippingPlane.normal.set(0, 0, -1 * sign);
        clippingPlane.constant = depth * 0.22 * sign;
      } else {
        // Transversal across body height [0..1.75]
        const worldY = (0.5 + depth * 0.45) * props.heightMeters;
        clippingPlane.normal.set(0, -1 * sign, 0);
        clippingPlane.constant = worldY * sign;
      }
      materials.applyClippingPlanes([clippingPlane]);
    } else {
      materials.applyClippingPlanes([]);
    }

    // 5. Effective layer visibility & opacity
    const organsMaster = config.layers.organos_internos;
    const systemInfo = BIOLOGICAL_SYSTEMS.find((s) => s.id === config.activeSystem);
    const hiddenSet = new Set(config.hiddenOrganIds);
    const isolatedId = effectiveViewMode === 'organo_aislado' ? (config.isolatedOrganId ?? config.selectedOrganId) : null;

    const effectiveLayerVisible = {} as Record<AnatomyLayerId, boolean>;
    const effectiveLayerOpacity = {} as Record<AnatomyLayerId, number>;

    for (const layerId of ANATOMY_LAYER_IDS) {
      const cfg = config.layers[layerId];
      let vis = cfg.visible;
      let op = sequenceOverride?.layerOpacities[layerId] ?? cfg.opacity;

      if (effectiveViewMode === 'cuerpo_completo' && layerId === 'piel') {
        vis = true;
        op = sequenceOverride?.layerOpacities.piel ?? Math.max(0.88, op);
      } else if (effectiveViewMode === 'piel_transparente' && layerId === 'piel') {
        vis = cfg.visible;
        op = sequenceOverride?.layerOpacities.piel ?? Math.min(0.32, Math.max(0.14, op));
      } else if (effectiveViewMode === 'por_sistemas' && systemInfo && config.activeSystem !== 'todos') {
        const inSystem = systemInfo.layerIds.includes(layerId);
        if (!inSystem && layerId !== 'piel') {
          vis = false;
        }
      }

      // Visceral sub-layers respect master organos_internos layer
      const isVisceralSub =
        layerId === 'sistema_digestivo' ||
        layerId === 'sistema_respiratorio' ||
        layerId === 'sistema_circulatorio' ||
        layerId === 'sistema_nervioso' ||
        layerId === 'sistema_urinario';
      if (isVisceralSub) {
        if (!organsMaster.visible) vis = false;
        op *= organsMaster.opacity;
      }

      effectiveLayerVisible[layerId] = vis && op > 0.01;
      effectiveLayerOpacity[layerId] = op;
      materials.applyLayerOpacity(layerId, op);
    }

    // Magnified micro-structures must always be fully opaque and vibrant regardless of prior demo layer fades
    if (isMagnified) {
      materials.applyLayerOpacity('sistema_respiratorio', 1);
      materials.applyLayerOpacity('sistema_circulatorio', 1);
      materials.applyLayerOpacity('sistema_nervioso', 1);
      materials.applyLayerOpacity('sistema_urinario', 1);
      materials.applyLayerOpacity('organos_internos', 1);
    }

    // Apply skin & adipose shell visibility + exploded offset (skin parts separate slightly outward)
    const skinVis = !isolatedId && effectiveLayerVisible.piel;
    for (const g of skinShellGroups) {
      g.visible = skinVis;
      g.position.set(0, 0, effectiveExplode * 0.42);
    }
    const adiposeVis = !isolatedId && effectiveLayerVisible.tejido_adiposo;
    for (const g of adiposeShellGroups) {
      g.visible = adiposeVis;
      g.position.set(0, 0, effectiveExplode * 0.34);
    }

    // Apply system-level particle visibility
    digestive.bolusInstanced.visible = !isolatedId && effectiveLayerVisible.sistema_digestivo;
    digestive.bileInstanced.visible = !isolatedId && effectiveLayerVisible.sistema_digestivo;
    circulatory.arterialParticles.visible = !isolatedId && effectiveLayerVisible.sistema_circulatorio;
    circulatory.venousParticles.visible = !isolatedId && effectiveLayerVisible.sistema_circulatorio;
    nervous.signalParticles.visible = !isolatedId && effectiveLayerVisible.sistema_nervioso;
    urinary.urineParticles.visible = !isolatedId && effectiveLayerVisible.sistema_urinario;

    // Apply per-organ visibility, isolation, and exploded view offset (exact reset when explodeAmount === 0)
    for (const [organId, rec] of organRecords.entries()) {
      const matchesIsolated = !isolatedId || organId === isolatedId || (isolatedId === 'cerebro' && organId.startsWith('lobulo_'));
      const vis = isolatedId
        ? matchesIsolated
        : effectiveLayerVisible[rec.layer] && !hiddenSet.has(organId);

      for (let i = 0; i < rec.groups.length; i++) {
        const g = rec.groups[i];
        const base = rec.basePositions[i];
        g.visible = vis;
        if (effectiveExplode <= 0.0001 || isolatedId) {
          g.position.copy(base);
        } else {
          g.position.set(
            base.x + rec.explodeOffset.x * effectiveExplode,
            base.y + rec.explodeOffset.y * effectiveExplode,
            base.z + rec.explodeOffset.z * effectiveExplode,
          );
        }
      }
    }

    // 6. Highlight selected organ
    const activeHighlight = sequenceOverride ? sequenceOverride.highlightOrganId : config.selectedOrganId;
    setHighlightedOrgan(isMagnified ? null : activeHighlight);
  }

  function evaluateAt(timeSec: number, config: AnatomyConfig) {
    evaluateAnatomyRigAt(
      {
        joints: skeletal.joints,
        muscles: muscular.deformTargets,
        digestive,
        respiratory,
        circulatory,
        nervous,
        urinary,
      },
      config.animation,
      timeSec,
      magnifiedRoot.visible,
    );
  }

  function getPickableMeshes(): THREE.Object3D[] {
    if (!bodyRoot.visible) return [];
    const list: THREE.Object3D[] = [];
    for (const rec of organRecords.values()) {
      for (const g of rec.groups) {
        if (!g.visible) continue;
        g.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh && mesh.visible && !(mesh as THREE.InstancedMesh).isInstancedMesh && mesh.userData.organId) {
            list.push(mesh);
          }
        });
      }
    }
    return list;
  }

  const _box = new THREE.Box3();
  function getOrganWorldAnchor(organId: string, out: THREE.Vector3): boolean {
    const rec = organRecords.get(organId);
    if (!rec || rec.groups.length === 0) return false;
    const firstVisible = rec.groups.find((g) => g.visible);
    if (!firstVisible) return false;
    _box.setFromObject(firstVisible);
    if (_box.isEmpty()) return false;
    _box.getCenter(out);
    return true;
  }

  function dispose() {
    setHighlightedOrgan(null);
    const allGeos: THREE.BufferGeometry[] = [
      ...disposables,
      ...skeletal.disposables,
      ...muscular.disposables,
      ...digestive.disposables,
      ...respiratory.disposables,
      ...circulatory.disposables,
      ...nervous.disposables,
      ...urinary.disposables,
    ];
    for (const g of allGeos) g.dispose();
    materials.dispose();
  }

  return {
    root,
    bodyRoot,
    magnifiedRoot,
    materials,
    skeletal,
    muscular,
    digestive,
    respiratory,
    circulatory,
    nervous,
    urinary,
    applyConfig,
    evaluateAt,
    getPickableMeshes,
    getOrganWorldAnchor,
    getActiveClippingPlane: () => (clippingEnabled ? clippingPlane : null),
    dispose,
  };
}
