/**
 * AnimalAnatomyBuilder.ts
 * Orchestrates any of the 5 veterinary species rigs + lazy-built 5 magnified sensory models
 * with O(1) non-rebuilding visibility/opacity toggles across all 12 layers, X-Ray, cutaway,
 * exploded view + exact reset, organ isolation, highlight, raycast picking, and GPU disposal.
 */

import * as THREE from 'three';
import type { AnatomyQualityLevel } from '../anatomy/AnatomyConfig';
import {
  VETERINARY_ORGAN_CATALOG,
  VETERINARY_SPECIES_PROFILES,
  VETERINARY_SYSTEMS,
} from './VeterinaryAnatomyCatalog';
import {
  VETERINARY_LAYER_IDS,
  getVetParticleBudgetForQuality,
  type SensoryStructureId,
  type VeterinaryAnatomyConfig,
  type VeterinaryLayerId,
  type VeterinarySpeciesId,
} from './VeterinaryAnatomyConfig';
import { createVeterinaryMaterialBank, type VeterinaryMaterialBank } from './VeterinaryMaterials';
import {
  buildCanineAnatomy,
  buildCanineEarSensoryModel,
  buildCanineNoseSensoryModel,
} from './CanineAnatomy';
import { buildFelineAnatomy, buildFelineEyeSensoryModel } from './FelineAnatomy';
import { buildEquineAnatomy, buildEquineEyeSensoryModel } from './EquineAnatomy';
import { buildRuminantAnatomy } from './RuminantAnatomy';
import { buildAvianAnatomy, buildAvianEyeSensoryModel } from './AvianAnatomy';
import {
  evaluateSensoryAt,
  evaluateVeterinaryRigAt,
  type EvaluatedVetSequenceFrame,
  type SensoryAnimBundle,
} from './VeterinaryAnimations';
import type { VeterinarySpeciesBuild } from './VeterinaryTypes';

interface OrganRecord {
  id: string;
  layer: VeterinaryLayerId;
  groups: THREE.Group[];
  basePositions: THREE.Vector3[];
  explodeOffset: THREE.Vector3;
}

export interface VeterinaryRigHandle {
  species: VeterinarySpeciesId;
  root: THREE.Group;
  bodyRoot: THREE.Group;
  sensoryRoot: THREE.Group;
  build: VeterinarySpeciesBuild;
  materials: VeterinaryMaterialBank;
  applyConfig: (
    config: VeterinaryAnatomyConfig,
    sequenceOverride?: EvaluatedVetSequenceFrame | null,
  ) => void;
  evaluateAt: (timeSec: number, config: VeterinaryAnatomyConfig) => void;
  getPickableMeshes: () => THREE.Object3D[];
  getOrganWorldAnchor: (organId: string, out: THREE.Vector3) => boolean;
  getActiveClippingPlane: () => THREE.Plane | null;
  dispose: () => void;
}

function buildSpeciesById(
  species: VeterinarySpeciesId,
  materials: VeterinaryMaterialBank,
  particleBudget: number,
): VeterinarySpeciesBuild {
  switch (species) {
    case 'gato':
      return buildFelineAnatomy(materials, particleBudget);
    case 'caballo':
      return buildEquineAnatomy(materials, particleBudget);
    case 'vaca':
      return buildRuminantAnatomy(materials, particleBudget);
    case 'gallina':
      return buildAvianAnatomy(materials, particleBudget);
    case 'perro':
    default:
      return buildCanineAnatomy(materials, particleBudget);
  }
}

export function buildVeterinaryAnatomyRig(
  species: VeterinarySpeciesId,
  quality: AnatomyQualityLevel = 'movil',
  includeSensoryStage = true,
): VeterinaryRigHandle {
  const materials = createVeterinaryMaterialBank();
  const profile = VETERINARY_SPECIES_PROFILES[species];
  materials.setSpeciesColors(
    profile.skinHex,
    profile.coatHex,
    species === 'vaca' ? '#1e293b' : species === 'caballo' ? '#2c1b12' : '#4a3525',
  );

  const particleBudget = getVetParticleBudgetForQuality(quality);
  const build = buildSpeciesById(species, materials, particleBudget);

  const root = new THREE.Group();
  root.name = `vet_anatomy_root_${species}`;
  root.add(build.bodyRoot);

  // Lazy-populated magnified sensory stage (keeps iPhone 11 memory lean until Macro Sensory mode is opened)
  const sensoryRoot = new THREE.Group();
  sensoryRoot.name = 'vet_sensory_stage';
  sensoryRoot.position.set(0, 0.85, 0);
  sensoryRoot.visible = false;
  root.add(sensoryRoot);

  const sensoryDisposables: THREE.BufferGeometry[] = [];
  const sensoryGroups: Partial<Record<SensoryStructureId, THREE.Group>> = {};
  const sensoryAnimBundle: SensoryAnimBundle = {};
  let sensoryBuilt = false;

  function ensureSensoryBuilt() {
    if (sensoryBuilt || !includeSensoryStage) return;
    sensoryBuilt = true;

    const fEye = buildFelineEyeSensoryModel(materials, sensoryDisposables);
    fEye.group.visible = false;
    sensoryRoot.add(fEye.group);
    sensoryGroups.ojo_felino = fEye.group;
    sensoryAnimBundle.felinePupil = fEye.animTargets.pupil;

    const cEar = buildCanineEarSensoryModel(materials, sensoryDisposables);
    cEar.group.visible = false;
    sensoryRoot.add(cEar.group);
    sensoryGroups.oido_canino = cEar.group;
    sensoryAnimBundle.canineEardrum = cEar.animTargets.eardrum;
    sensoryAnimBundle.canineOssicles = cEar.animTargets.ossicles;

    const cNose = buildCanineNoseSensoryModel(materials, sensoryDisposables);
    cNose.group.visible = false;
    sensoryRoot.add(cNose.group);
    sensoryGroups.nariz_canina = cNose.group;
    sensoryAnimBundle.canineNoseFlow = cNose.animTargets.airflow;

    const eEye = buildEquineEyeSensoryModel(materials, sensoryDisposables);
    eEye.group.visible = false;
    sensoryRoot.add(eEye.group);
    sensoryGroups.ojo_equino = eEye.group;
    sensoryAnimBundle.equinePupil = eEye.animTargets.pupil;

    const aEye = buildAvianEyeSensoryModel(materials, sensoryDisposables);
    aEye.group.visible = false;
    sensoryRoot.add(aEye.group);
    sensoryGroups.ojo_aviar = aEye.group;
    sensoryAnimBundle.avianPupil = aEye.animTargets.pupil;
  }

  // Index all organs for O(1) visibility, isolation, highlight & exploded view + exact reset
  const organRecords = new Map<string, OrganRecord>();
  const catalogById = new Map(VETERINARY_ORGAN_CATALOG.map((e) => [e.id, e]));
  const scaleFactor = Math.max(0.32, build.heightMeters);

  for (const [organId, groups] of Object.entries(build.organGroups)) {
    const meta = catalogById.get(organId);
    const layer: VeterinaryLayerId = meta?.layer ?? 'organos_internos';
    const rawOff = meta?.explodeOffset ?? [0, 0, 0];
    organRecords.set(organId, {
      id: organId,
      layer,
      groups,
      basePositions: groups.map((g) => g.position.clone()),
      explodeOffset: new THREE.Vector3(
        rawOff[0] * scaleFactor,
        rawOff[1] * scaleFactor,
        rawOff[2] * scaleFactor,
      ),
    });
  }

  const skinBasePositions = build.skinGroups.map((g) => g.position.clone());
  const coatBasePositions = build.coatGroups.map((g) => g.position.clone());
  const adiposeBasePositions = build.adiposeGroups.map((g) => g.position.clone());

  // Highlight material tracking
  const originalMeshMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  let currentHighlightedId: string | null = null;

  const bodyClipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
  const sensoryClipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.14);
  let bodyClipActive = false;

  function setHighlightedOrgan(organId: string | null) {
    if (currentHighlightedId === organId) return;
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
    config: VeterinaryAnatomyConfig,
    sequenceOverride?: EvaluatedVetSequenceFrame | null,
  ) {
    const effectiveViewMode = sequenceOverride ? sequenceOverride.viewMode : config.viewMode;
    const effectiveExplode =
      effectiveViewMode === 'vista_explosionada'
        ? (sequenceOverride ? sequenceOverride.explodeAmount : Math.max(0.01, config.explodeAmount))
        : (sequenceOverride ? sequenceOverride.explodeAmount : config.explodeAmount);

    const isMacroSensory = effectiveViewMode === 'camara_macro' && includeSensoryStage;
    build.bodyRoot.visible = !isMacroSensory;
    sensoryRoot.visible = isMacroSensory;

    if (isMacroSensory) {
      ensureSensoryBuilt();
      for (const sid of Object.keys(sensoryGroups) as SensoryStructureId[]) {
        const g = sensoryGroups[sid];
        if (g) g.visible = sid === config.sensoryStructure;
      }
      materials.setSensoryOuterTransparency(config.sensoryTransparency);
      if (config.sensoryCutaway) {
        sensoryClipPlane.normal.set(-0.82, 0.12, -0.56).normalize();
        sensoryClipPlane.constant = 0.24;
        materials.applyClippingPlanes([sensoryClipPlane], true);
      } else {
        materials.applyClippingPlanes([], true);
      }
      materials.applyXRayMode(false);
      setHighlightedOrgan(null);
      bodyClipActive = false;
      return;
    }

    // X-Ray mode
    materials.applyXRayMode(effectiveViewMode === 'rayos_x');

    // Cutaway clipping plane for body
    const useCut = effectiveViewMode === 'corte_anatomico' || config.cutPlane.enabled;
    bodyClipActive = useCut;
    if (useCut) {
      const depth = sequenceOverride ? sequenceOverride.cutPlaneDepth : config.cutPlane.depth;
      const sign = config.cutPlane.inverted ? -1 : 1;
      if (config.cutPlane.axis === 'sagital') {
        bodyClipPlane.normal.set(-1 * sign, 0, 0);
        bodyClipPlane.constant = depth * (build.bodyWidthMeters * 0.6) * sign;
      } else if (config.cutPlane.axis === 'coronal') {
        bodyClipPlane.normal.set(0, 0, -1 * sign);
        bodyClipPlane.constant = depth * (build.bodyLengthMeters * 0.55) * sign;
      } else {
        const worldY = (0.5 + depth * 0.45) * build.heightMeters;
        bodyClipPlane.normal.set(0, -1 * sign, 0);
        bodyClipPlane.constant = worldY * sign;
      }
      materials.applyClippingPlanes([bodyClipPlane], false);
    } else {
      materials.applyClippingPlanes([], false);
    }

    // Effective layer visibility & opacity across all 12 layers
    const organsMaster = config.layers.organos_internos;
    const systemInfo = VETERINARY_SYSTEMS.find((s) => s.id === config.activeSystem);
    const hiddenSet = new Set(config.hiddenOrganIds);
    const isolatedId =
      effectiveViewMode === 'organo_aislado' ? (config.isolatedOrganId ?? config.selectedOrganId) : null;

    const effectiveVis = {} as Record<VeterinaryLayerId, boolean>;
    for (const layerId of VETERINARY_LAYER_IDS) {
      const cfg = config.layers[layerId];
      let vis = cfg.visible;
      let op = sequenceOverride?.layerOpacities[layerId] ?? cfg.opacity;

      if (effectiveViewMode === 'animal_completo' && (layerId === 'pelaje_plumaje' || layerId === 'piel')) {
        vis = true;
        op = sequenceOverride?.layerOpacities[layerId] ?? (layerId === 'pelaje_plumaje' ? 1.0 : 0.92);
      } else if (
        effectiveViewMode === 'transparencia_corporal' &&
        (layerId === 'pelaje_plumaje' || layerId === 'piel')
      ) {
        vis = cfg.visible;
        op = sequenceOverride?.layerOpacities[layerId] ?? Math.min(0.32, Math.max(0.08, op));
      } else if (effectiveViewMode === 'por_sistemas' && systemInfo && config.activeSystem !== 'todos') {
        const included = systemInfo.layerIds.includes(layerId);
        if (!included && layerId !== 'pelaje_plumaje' && layerId !== 'piel') {
          vis = false;
        }
      }

      const isVisceral =
        layerId === 'sistema_digestivo' ||
        layerId === 'sistema_respiratorio' ||
        layerId === 'sistema_circulatorio' ||
        layerId === 'sistema_nervioso' ||
        layerId === 'sistema_urinario';
      if (isVisceral) {
        if (!organsMaster.visible) vis = false;
        op *= organsMaster.opacity;
      }

      effectiveVis[layerId] = vis && op > 0.01;
      materials.applyLayerOpacity(layerId, op);
    }

    // Outer articulated shells (Skin, Coat/Plumage, Adipose)
    const coatVis = !isolatedId && effectiveVis.pelaje_plumaje;
    for (let i = 0; i < build.coatGroups.length; i++) {
      const g = build.coatGroups[i];
      g.visible = coatVis;
      const bp = coatBasePositions[i];
      g.position.set(
        bp.x + (effectiveExplode > 0.0001 ? scaleFactor * 0.45 * effectiveExplode : 0),
        bp.y,
        bp.z,
      );
    }
    const skinVis = !isolatedId && effectiveVis.piel;
    for (let i = 0; i < build.skinGroups.length; i++) {
      const g = build.skinGroups[i];
      g.visible = skinVis;
      const bp = skinBasePositions[i];
      g.position.set(
        bp.x + (effectiveExplode > 0.0001 ? scaleFactor * 0.32 * effectiveExplode : 0),
        bp.y,
        bp.z,
      );
    }
    const adipVis = !isolatedId && effectiveVis.tejido_adiposo;
    for (let i = 0; i < build.adiposeGroups.length; i++) {
      const g = build.adiposeGroups[i];
      g.visible = adipVis;
      const bp = adiposeBasePositions[i];
      g.position.set(
        bp.x + (effectiveExplode > 0.0001 ? scaleFactor * 0.22 * effectiveExplode : 0),
        bp.y,
        bp.z,
      );
    }

    // Flow particle tracks visibility
    build.digestiveFlow.instanced.visible = !isolatedId && effectiveVis.sistema_digestivo;
    if (build.fermentationFlow) {
      build.fermentationFlow.instanced.visible = !isolatedId && effectiveVis.sistema_digestivo;
    }
    if (build.ruminationFlow) {
      build.ruminationFlow.instanced.visible = !isolatedId && effectiveVis.sistema_digestivo;
    }
    if (build.respiratoryFlow) {
      build.respiratoryFlow.instanced.visible = !isolatedId && effectiveVis.sistema_respiratorio;
    }
    build.arterialFlow.instanced.visible = !isolatedId && effectiveVis.sistema_circulatorio;
    build.venousFlow.instanced.visible = !isolatedId && effectiveVis.sistema_circulatorio;
    build.nervousFlow.instanced.visible = !isolatedId && effectiveVis.sistema_nervioso;
    build.urinaryFlow.instanced.visible = !isolatedId && effectiveVis.sistema_urinario;

    // Per-organ visibility, isolation & exploded offset (exact reset when explodeAmount === 0)
    for (const [organId, rec] of organRecords.entries()) {
      const vis = isolatedId
        ? organId === isolatedId
        : effectiveVis[rec.layer] && !hiddenSet.has(organId);
      for (let i = 0; i < rec.groups.length; i++) {
        const g = rec.groups[i];
        const bp = rec.basePositions[i];
        g.visible = vis;
        if (effectiveExplode <= 0.0001 || isolatedId) {
          g.position.copy(bp);
        } else {
          g.position.set(
            bp.x + rec.explodeOffset.x * effectiveExplode,
            bp.y + rec.explodeOffset.y * effectiveExplode,
            bp.z + rec.explodeOffset.z * effectiveExplode,
          );
        }
      }
    }

    const activeHighlight = sequenceOverride ? sequenceOverride.highlightOrganId : config.selectedOrganId;
    setHighlightedOrgan(activeHighlight);
  }

  function evaluateAt(timeSec: number, config: VeterinaryAnatomyConfig) {
    if (sensoryRoot.visible) {
      evaluateSensoryAt(sensoryAnimBundle, config.sensoryStructure, timeSec);
    } else {
      evaluateVeterinaryRigAt(build, materials, config.animation, timeSec);
    }
  }

  function getPickableMeshes(): THREE.Object3D[] {
    if (!build.bodyRoot.visible) return [];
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
    const firstVis = rec.groups.find((g) => g.visible);
    if (!firstVis) return false;
    _box.setFromObject(firstVis);
    if (_box.isEmpty()) return false;
    _box.getCenter(out);
    return true;
  }

  function dispose() {
    setHighlightedOrgan(null);
    for (const g of build.disposables) g.dispose();
    for (const g of sensoryDisposables) g.dispose();
    materials.dispose();
  }

  return {
    species,
    root,
    bodyRoot: build.bodyRoot,
    sensoryRoot,
    build,
    materials,
    applyConfig,
    evaluateAt,
    getPickableMeshes,
    getOrganWorldAnchor,
    getActiveClippingPlane: () => (bodyClipActive ? bodyClipPlane : sensoryRoot.visible ? sensoryClipPlane : null),
    dispose,
  };
}
