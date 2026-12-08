import { ageAdjustedEyes, ageAdjustedFace, faceAgeLayout, isAdultBody, resolveFacialAge } from './humanFaceAge';
import {
  forearmRings,
  hugRings,
  limbToneFor,
  shinRings,
  sliceLoftRings,
  thighRings,
  upperArmRings,
  type LimbAnatomyParams,
} from './humanLimbAnatomy';
import * as THREE from 'three';
import { gaitRunness } from './humanPlantedGait';
import { resolveBodyDefinition, resolveBodyShape, resolveBodyTone } from './humanBodyShape';
import { applyLimbRelief, applyLimbReliefChain, type LimbKind, type LimbReliefSegment } from './humanMuscleRelief';
import { chainWeightsAt, extendRingsTo, joinChainRings, LimbSkinBinder, skinLimbGeometry, type LimbSkinChain } from './humanLimbSkin';
import { averageJunctionNormals, buildBifurcatedLegGeometry, junctionFromLoft, type CrotchJunction } from './humanCrotchJunction';
import { buildNippleDecal, nippleSpecFor } from './humanNipples';
import { filletAgainst, loftRingsSdf, unionSdf } from './humanSkinFillet';
import { bareFootSockRings, capSockSole, shapeBareFootSock } from './humanFootAnatomy';
import { applyBeardGrazingDensity, beardMaterialParams, buildBeardShellGeometry, createBeardStubbleTexture } from './humanBeardShell';
import { attachEarToHead, createHeadSideSurface, earProportions } from './humanEarAnatomy';
import { clearedArmRoll, computeArmClearance, type ArmClearance } from './humanArmClearance';
import { faceWithBodyFat, regionalFat } from './humanFatDistribution';
import {
  buildTorsoAnatomy,
  densifyRings,
  displaceLegSoftTissue,
  displaceSoftTissue,
  averageCoincidentNormals,
  dressRings,
  overlapRings,
  ringSurfacePoint,
  ringThetaForX,
  softDisplacementAt,
  torsoSlice,
  type SoftLayerOptions,
  type TorsoAnatomy,
} from './humanTorsoAnatomy';
import { lowerGarmentLayer, upperGarmentLayer } from './humanGarmentLayers';
import { createSoftTissueRig, softTissueParams, type SoftTissueRig } from './humanSoftTissue';
import {
  actionAt,
  ease,
  evaluatePocketCheckWeight,
  type AnimaActionCue,
} from '../../assets/characters/animaCharactersData';
import type { CharacterConfig } from '../../assets/characters/characterConfig';
import {
  createWardrobeRigController,
  type OutfitConfig,
  type WardrobeRigController,
} from '../../assets/wardrobe';
import {
  applyHistoricalPoseToHumanRig,
  evaluateHistoricalAnimationPose,
  type HistoricalAnimationId,
} from '../../assets/civilizations';
import {
  applyUrbanPoseToHumanRig,
  type UrbanPerformanceInput,
} from '../narrative/urbanRigAdapter';
import type { UniversalFacialState } from '../facial';
import {
  computeCharacterSeedOffset,
  evaluateQuickStudioLocomotion,
  type HumanLocomotionFrame,
  type HumanProportions,
} from '../locomotion';
import {
  buildStylizedFootwearGroup,
  createIntechNologyPoloTexture,
  createLoftedMeshGeometry,
  createRibbonGeometry,
  createOpenJacketLoftGeometry,
  subdivideLoftRings,
  createProceduralFabricTexture,
  createRealisticIrisTexture,
  createStylizedEarGeometry,
  createStylizedFaceSkinTexture,
  HEAD_EYE_SOCKET_U,
  HEAD_FACE_LAYOUT,
  headNeckColumn,
  eyeSocketUnitFor,
  createNaturalBrowGeometry,
  createBrowHairTexture,
  type LoftRing,
} from './humanGeometry';
import {
  buildStylizedFacialHair,
  buildStylizedHairRig,
  type StylizedHairRig,
} from './humanHairBuilder';
import { buildArticulatedHumanHand, handPalmRings, type ArticulatedHandRig, type GraspShape } from './humanHandBuilder';
import {
  createIntegratedHeadGeometry,
  createMouthInteriorMeshes,
  FACE_JAW_MAX_RAD,
  FACE_MORPH_INDEX,
  FACE_MORPH_NAMES,
} from './humanFaceMesh';
import { solveFaceRig, type HumanFaceChannels } from './humanFaceSolver';
import { evaluateNaturalBlink, evaluateSaccades } from './humanFacePerformance';
import {
  computeGroundedPelvisY,
  computeWardrobeBodyMask,
  HUMAN_SOCKET_SPECS,
  solveTwoBoneArmIK,
  type Vec3Tuple,
} from './humanIK';
import {
  computeStylizedHumanProportions,
  HUMAN_EXPRESSIONS,
  HUMAN_LOCOMOTION_MODES,
  HUMAN_POSE_PRESETS,
  HUMAN_VISEMES,
} from './humanPresets';
import {
  blendHumanPoseSnapshots,
  clonePoseSnapshot,
  createNeutralPoseSnapshot,
  evaluateBiomechanicalLocomotion,
  type HandGraspTarget,
  type HumanRigPoseSnapshot,
  type PhysicalActorFrame,
} from './humanAnimationEngine';
import type { HumanFingerPose, HumanHandPoseId } from './humanTypes';
import {
  humanProfileToLegacyCharacterConfig,
  type HumanCharacterProfile,
  type HumanComputedProportions,
  type HumanDisplayRenderMode,
  type HumanExpressionId,
  type HumanJointId,
  type HumanLodLevel,
  type HumanPerformanceConfig,
  type HumanSocketId,
  type HumanVisemeId,
} from './humanTypes';

const _ovQa = new THREE.Quaternion();
const _ovQb = new THREE.Quaternion();
const _ovE = new THREE.Euler();

export interface StylizedHumanRig {
  root: THREE.Group;
  profile: HumanCharacterProfile;
  proportions: HumanComputedProportions;
  /** HBD 4.1: apertura mínima (rad) de cada brazo colgando para no atravesar cadera/vientre/muslos (humanArmClearance). */
  readonly armClearance: ArmClearance;
  joints: {
    pelvis: THREE.Group;
    spine: THREE.Group;
    chest: THREE.Group;
    neck: THREE.Group;
    head: THREE.Group;
    shoulderL: THREE.Group;
    elbowL: THREE.Group;
    wristL: THREE.Group;
    shoulderR: THREE.Group;
    elbowR: THREE.Group;
    wristR: THREE.Group;
    hipL: THREE.Group;
    kneeL: THREE.Group;
    ankleL: THREE.Group;
    hipR: THREE.Group;
    kneeR: THREE.Group;
    ankleR: THREE.Group;
  };
  hands: {
    left: ArticulatedHandRig;
    right: ArticulatedHandRig;
  };
  sockets: Record<HumanSocketId, THREE.Group>;
  hairRig: StylizedHairRig;
  skeletonOverlay: THREE.Group;
  /** Anatomía del tronco con la que se construyó (volúmenes blandos, anillos): sondas, pruebas y herramientas. */
  torsoAnatomy: TorsoAnatomy;
  triangleCount: number;
  /** HP2.3: física de tejido blando (busto/vientre/glúteos); null si el cuerpo no tiene volúmenes blandos. */
  softTissue: SoftTissueRig | null;
  wardrobe: WardrobeRigController;
  setDisplayMode: (mode: HumanDisplayRenderMode) => void;
  setOutline: (enabled: boolean) => void;
  setPerformance: (perf: HumanPerformanceConfig, options?: { snapImmediate?: boolean }) => void;
  setArmIKTarget: (side: 'left' | 'right', targetLocal: Vec3Tuple | null) => void;
  capturePoseSnapshot: () => HumanRigPoseSnapshot;
  resetTransition: () => void;
  applyPoseSnapshotOverride: (
    snapshot: HumanRigPoseSnapshot,
    timeSec: number,
    windStrength?: number
  ) => void;
  applyPhysicalActorFrame: (
    frame: PhysicalActorFrame,
    timeSec: number,
    windStrength?: number
  ) => void;
  updatePerformance: (timeSec: number, windStrength?: number) => void;
  updateAnimaCues: (cues: readonly AnimaActionCue[], timeSec: number) => void;
  setHistoricalAction: (actionId: HistoricalAnimationId | null, timeSec: number) => void;
  setUrbanPerformance: (input: UrbanPerformanceInput | null, timeSec: number) => void;
  setFacialState: (state: UniversalFacialState | null) => void;
  getHeadWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  applyLocomotionFrame: (
    frame: HumanLocomotionFrame,
    options?: { applyRootTransform?: boolean; applyFacialLayer?: boolean }
  ) => void;
  getLocomotionProportions: () => HumanProportions;
  dispose: () => void;
}

function darkenColor(hex: string, factor = 0.78): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

function tagRegion(obj: THREE.Object3D, region: string): void {
  obj.userData.humanRegion = region;
  obj.traverse((child) => {
    if (!child.userData.humanRegion) {
      child.userData.humanRegion = region;
    }
  });
}

/**
 * Builds a complete Cinematic Stylized Low Poly 3D Human with:
 * - Sculpted non-spherical head, recessed glossy eyes with eyelids & lashes, sculpted nose/ears/lips/cavity
 * - Anatomical lofted torso, limbs, rolled sleeves, cargo pockets, lace-up boots/shoes
 * - Articulated 5-finger hands (14 poses + individual finger control)
 * - Voluminous multi-lock 3D hair with dynamic secondary motion (Daniel tousled, Elena wavy high ponytail, etc.)
 * - 10-layer performance evaluator (26 expressions, 12 visemes, microexpressions, gaze, 25 locomotion gaits, poses)
 */
/**
 * HP2.1 — Ángulos de párpado abierto, recalibrados para los esferoides (y = z): el borde queda a la misma
 * altura que con la calibración anterior (reposo ≈0.62·r arriba, ≈-0.64·r abajo; cerrado ≈-0.19·r).
 */
export const UPPER_LID_OPEN_RAD = -1.19;
export const LOWER_LID_OPEN_RAD = 0.92;

export function buildStylizedHumanRig(
  profile: HumanCharacterProfile,
  options?: {
    lod?: HumanLodLevel;
    castShadow?: boolean;
    outline?: boolean;
    /**
     * HBD 4.1 r2: MANIQUÍ de forma (pedido del usuario: «desnudos sin añadir detalles íntimos, solo para darles mejor
     * forma»): sin ropa ni ropa interior, superficies lisas tipo maniquí de arte (sin pezones ni genitales). Solo
     * adultos (los niños conservan su ropa base). Para esculpir y revisar siluetas; las producciones van vestidas.
     */
    mannequin?: boolean;
  }
): StylizedHumanRig {
  const lod: HumanLodLevel = options?.lod ?? 0;
  const castShadow = options?.castShadow ?? true;
  const props = computeStylizedHumanProportions(profile);
  const isFem = props.genderHint === 'feminine';
  const outfit0 = profile.outfits.find((o) => o.id === profile.activeOutfitId) ?? profile.outfits[0]!;
  // Solo adultos (isAdultBody): niños y adolescentes conservan su ropa tal cual.
  const mannequinReq = options?.mannequin === true && isAdultBody(profile);
  // Maniquí: se construye sobre la capa base (ropa interior) y luego esa capa pasa a ser la propia piel.
  const activeOutfit = mannequinReq
    ? { ...outfit0, topStyle: 'ropa_interior' as const, bottomStyle: 'ropa_interior' as const, accessories: { ...outfit0.accessories, belt: false } }
    : outfit0;
  const segs = lod === 0 ? 14 : lod === 1 ? 10 : 8;
  // HP2.2: calidad de loft por LOD → más segmentos radiales y subdivisión vertical cúbica (siluetas curvas, sin
  // facetas). LOD2 (iPhone/plano lejano) conserva la malla ligera.
  const loftRadialMul = lod === 0 ? 1.7 : lod === 1 ? 1.3 : 1;
  const loftSubdiv = lod === 0 ? 2 : lod === 1 ? 1 : 0;
  const loft = (rings: readonly LoftRing[], radial = 14, capBottom = true, capTop = true) =>
    createLoftedMeshGeometry(rings, Math.round(radial * loftRadialMul), capBottom, capTop, loftSubdiv);
  // HBD 4.1: extremidades con más segmentos radiales en LOD 0/1 (relieve de bíceps, tríceps, cuádriceps, femorales)
  const limbRadial = lod === 2 ? 12 : 16;
  const legRadial = lod === 2 ? 8 : 17;

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];
  const allPbrMaterials: THREE.MeshStandardMaterial[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const makeMat = (params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial(params);
    disposableMats.push(m);
    allPbrMaterials.push(m);
    return m;
  };

  // ── SHARED PBR MATERIALS (Realistic Low-Poly Matte Skin, Woven Fabrics, Leather & Metal) ──
  const skinRough = Math.max(0.36, 0.64 - profile.skin.sweat * 0.22);
  // HP2.2: piel semirrealista en PC (LOD 0–1): material físico con «sheen» cálido (vello fino/dispersión
  // superficial aproximada) y especular bajo; en móvil (LOD 2) material estándar barato.
  const makeSkinMat = (params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => {
    if (lod >= 2) return makeMat(params);
    const m = new THREE.MeshPhysicalMaterial({
      ...params,
      roughness: Math.min(0.62, (params.roughness ?? 0.55) - 0.04),
      sheen: 0.4,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(profile.skin.skinColor).lerp(new THREE.Color('#ff9f8a'), 0.45),
      specularIntensity: 0.38,
    });
    disposableMats.push(m);
    allPbrMaterials.push(m);
    return m;
  };
  const skinMat = makeSkinMat({
    color: profile.skin.skinColor,
    roughness: skinRough,
    metalness: 0.02,
  });

  const faceTex = createStylizedFaceSkinTexture(profile.skin);
  if (faceTex) disposableTexs.push(faceTex);
  const faceSkinMat = makeSkinMat({
    color: faceTex ? '#ffffff' : profile.skin.skinColor,
    ...(faceTex ? { map: faceTex } : {}),
    roughness: skinRough,
    metalness: 0.02,
  });

  const isPedroPolo = activeOutfit.topStyle === 'uniforme_intechnology';
  const pedroPoloTex = isPedroPolo ? createIntechNologyPoloTexture() : null;
  if (pedroPoloTex) disposableTexs.push(pedroPoloTex);

  const topMat = makeMat({
    color: pedroPoloTex ? '#ffffff' : activeOutfit.topColor,
    ...(pedroPoloTex ? { map: pedroPoloTex } : {}),
    roughness: Math.max(0.82, activeOutfit.topRoughness),
    metalness: 0.01,
    flatShading: false,
  });
  const topDarkMat = makeMat({
    color: darkenColor(activeOutfit.topColor, 0.82),
    roughness: Math.min(0.94, Math.max(0.84, activeOutfit.topRoughness + 0.04)),
    metalness: 0.01,
    flatShading: false,
  });
  const innerShirtMat = makeMat({
    color: activeOutfit.innerShirtColor || '#f4f0ec',
    roughness: 0.88,
    metalness: 0.01,
    flatShading: false,
  });

  const bottomMat = makeMat({
    color: activeOutfit.bottomColor,
    roughness: Math.max(0.84, activeOutfit.bottomRoughness),
    metalness: 0.01,
    flatShading: false,
  });
  const bottomDarkMat = makeMat({
    color: darkenColor(activeOutfit.bottomColor, 0.78),
    roughness: 0.86,
    metalness: 0.02,
    flatShading: false,
  });

  const shoeTex = createProceduralFabricTexture(
    activeOutfit.footwearColor,
    activeOutfit.footwearStyle === 'tenis' ? 'cotton' : 'leather'
  );
  if (shoeTex) disposableTexs.push(shoeTex);
  const shoeMat = makeMat({
    color: shoeTex ? '#ffffff' : activeOutfit.footwearColor,
    ...(shoeTex ? { map: shoeTex } : {}),
    roughness: activeOutfit.footwearStyle === 'botas' ? 0.44 : 0.48,
    metalness: 0.05,
  });
  const soleMat = makeMat({
    color: activeOutfit.soleColor || '#2e221d',
    roughness: 0.9,
    metalness: 0.02,
    flatShading: false,
  });
  const shoeAccentMat = makeMat({
    color: darkenColor(activeOutfit.footwearColor, 0.70),
    roughness: 0.56,
    metalness: 0.04,
    flatShading: false,
  });

  const root = new THREE.Group();
  root.name = `HumanStudio_${profile.identity.name}`;

  // ── 1. PELVIS & LOWER WAIST ────────────────────────────────────────────────
  const pelvis = new THREE.Group();
  pelvis.name = 'Pelvis';
  pelvis.position.set(0, props.hipY, 0);
  root.add(pelvis);

  const wardrobeMask0 = computeWardrobeBodyMask(activeOutfit, profile.body);
  const mannequin = mannequinReq;
  const wardrobeMask = mannequin
    ? { ...wardrobeMask0, thighCover: 0, torsoBareBelow: 0, necklineBareAbove: 1, straps: false, bareTorso: true }
    : wardrobeMask0;
  const pelvisH = Math.max(0.11, props.torsoH * 0.28);
  // ── HP2.3: CUERPO BASE ANATÓMICO + CAPAS DE ROPA ──────────────────────────
  // El tronco (entrepierna → cuello) es UNA anatomía (humanTorsoAnatomy) con la forma del perfil (grasa y su
  // distribución, busto, glúteos, vientre). La piel visible y TODAS las prendas del tronco se generan desde ella con
  // su holgura (humanGarmentLayers); lo que una prenda tapa no se genera (máscara de vestuario → rendimiento móvil).
  const facialAge = resolveFacialAge(profile);
  // Con peso + % de grasa (humanBodyComposition) o músculo explícito el tono sale del músculo y la grasa, no de la
  // complexión (resolveBodyTone). HBD 4.1: relieve muscular (abdominales, pectorales, bíceps, cuádriceps…) según
  // músculo y % de grasa: fuente única para tronco y extremidades.
  const limbTone = resolveBodyTone(profile);
  const bodyDef = resolveBodyDefinition(profile);
  // Relieve de extremidad: masa (músculo/grasa) en todas las capas; surcos (separaciones) solo en piel y LOD 0/1.
  const limbRelief = (geo: THREE.BufferGeometry, kind: LimbKind, side: number, len: number, R: number, mode: 'skin' | 'cloth', scale = 1) =>
    applyLimbRelief(geo, kind, side, len, R, bodyDef, mode === 'skin' && lod < 2 ? 'skin' : 'cloth', scale);
  const limbReliefChain = (geo: THREE.BufferGeometry, side: number, segs: LimbReliefSegment[]) =>
    applyLimbReliefChain(geo, side, bodyDef, lod < 2 ? segs : segs.map((sg) => ({ ...sg, mode: 'cloth' as const })));
  // Piel continua de extremidades (humanLimbSkin): brazo y pierna como una sola malla deformada por los huesos.
  const skinBinder = new LimbSkinBinder();
  const bodyShape = resolveBodyShape(profile);
  const anat = buildTorsoAnatomy({
    props,
    shape: bodyShape,
    feminine: isFem,
    childness: facialAge.childness,
    seniority: facialAge.seniority,
    tone: Math.min(1.3, limbTone.tone),
    pelvisH,
    body: bodyDef,
  });
  const spineY = anat.spineY;
  const torsoAnat = anat;
  // HBD 4.1: algo más de densidad en LOD 0/1 para resolver caja torácica, abdominales y transiciones (sigue siendo
  // low poly facetado); LOD 2 (multitudes/móvil) intacto.
  const bodyStep = lod === 0 ? 0.0105 : lod === 1 ? 0.015 : 0.032;
  const bodyRadial = lod === 0 ? 56 : lod === 1 ? 40 : 18;
  const bodyLoft = (rings: readonly LoftRing[], capBottom = true, capTop = true) =>
    createLoftedMeshGeometry(densifyRings(rings, bodyStep), bodyRadial, capBottom, capTop, 0);
  /** Mallas con pesos de tejido blando (reciben la física al final). */
  const softMeshes: THREE.Mesh[] = [];
  /** z de la superficie (delante/detrás) de una capa en (x, y) — y en el espacio de `yOffset` — con su volumen blando. */
  const layerSurfaceZ = (rings: readonly LoftRing[], x: number, y: number, front: boolean, soft: SoftLayerOptions, yOffset: number) => {
    const r = sliceLoftRings(rings, y, y + 1e-4)[0]!;
    const [sx, sz] = ringSurfacePoint(r, ringThetaForX(r, x, front));
    return sz + softDisplacementAt(anat, sx, y + yOffset, sz, soft).d[2];
  };
  // Maniquí: la «prenda» de la pelvis es la piel exacta (sin holgura, sin suavizar, mismos volúmenes) y no hay prenda
  // superior.
  const lowerLayer = mannequin
    ? { ease: 1, loose: 0, smooth: 0, soft: { bridge: 0, drape: 0, gluteBridge: 0.3, grooves: lod < 2 }, support: 0 }
    : lowerGarmentLayer(activeOutfit.bottomStyle, wardrobeMask.underwearKind);
  const upperLayer = mannequin ? null : upperGarmentLayer(activeOutfit.topStyle, wardrobeMask.underwearKind, activeOutfit.topFit);
  const underSkirt = wardrobeMask.hideThighsWithSkirt;
  const lowerSoft: SoftLayerOptions = underSkirt ? { bridge: 1, drape: 0, gluteBridge: 1, scale: 0.6 } : lowerLayer.soft;
  const pelvisLayerRings = dressRings(torsoSlice(anat, anat.crotchY, anat.pelvisTopY), underSkirt ? 0.97 : lowerLayer.ease, {
    smooth: lowerLayer.smooth,
  });
  // Maniquí: la pelvis forma parte de la piel continua del tronco (más abajo); sin pieza aparte ni costura.
  if (!mannequin) {
    const pelvisGeo = trackGeo(bodyLoft(pelvisLayerRings));
    displaceSoftTissue(pelvisGeo, anat, 0, lowerSoft);
    const pelvisMesh = new THREE.Mesh(pelvisGeo, bottomMat);
    pelvisMesh.castShadow = castShadow;
    pelvisMesh.receiveShadow = true;
    tagRegion(pelvisMesh, 'legs');
    pelvis.add(pelvisMesh);
    softMeshes.push(pelvisMesh);
  }
  if (activeOutfit.bottomStyle === 'ropa_interior' && !mannequin) {
    // Pretina elástica de la ropa interior / short (algo más gruesa que la tela).
    const bandRings = dressRings(torsoSlice(anat, anat.pelvisTopY - pelvisH * 0.15, anat.pelvisTopY + 0.002), lowerLayer.ease * 1.03, {
      smooth: 0.85,
    });
    const bandGeo = trackGeo(bodyLoft(bandRings, false, true));
    displaceSoftTissue(bandGeo, anat, 0, lowerSoft);
    const band = new THREE.Mesh(bandGeo, bottomDarkMat);
    band.castShadow = castShadow;
    band.receiveShadow = true;
    tagRegion(band, 'legs');
    pelvis.add(band);
    softMeshes.push(band);
  }

  // Skirt or A-line dress lower skirt if selected (smooth hip wrap — zero hip-triangle clipping!)
  if (activeOutfit.bottomStyle === 'falda' || wardrobeMask.isDress) {
    const skirtLen = wardrobeMask.isDress
      ? Math.min(props.legLength * 0.62, props.torsoH * 0.96)
      : Math.min(props.legLength * 0.54, props.torsoH * 0.84);
    const skirtMat = wardrobeMask.isDress ? topMat : bottomMat;
    // HP2.3: la falda nunca queda dentro del cuerpo (cadera, glúteos y vientre de cualquier forma corporal).
    const skirtFromBody = (r: LoftRing, ease: number): LoftRing => {
      const b = sliceLoftRings(anat.rings, r.y, r.y + 1e-4)[0]!;
      return { ...r, rx: Math.max(r.rx, b.rx * ease), rz: Math.max(r.rz, b.rz * ease) };
    };
    const skirtGeo = trackGeo(
      loft(
        [
          { y: -skirtLen, rx: props.pelvisW * (wardrobeMask.isDress ? 0.78 : 0.72), rz: props.pelvisD * (wardrobeMask.isDress ? 0.76 : 0.7) },
          { y: -skirtLen * 0.46, rx: props.pelvisW * 0.66, rz: props.pelvisD * 0.64 },
          skirtFromBody({ y: -pelvisH * 0.04, rx: props.pelvisW * 0.58, rz: props.pelvisD * 0.57 }, 1.08),
          skirtFromBody({ y: pelvisH * 0.26, rx: Math.max(props.waistW * 0.53, props.pelvisW * 0.52), rz: Math.max(props.waistD * 0.53, props.pelvisD * 0.52) }, 1.05),
          // Pretina por fuera y por encima de la blusa metida (que se estrecha desde pelvisTopY hacia abajo).
          skirtFromBody(
            { y: anat.pelvisTopY + 0.006, rx: props.waistW * 0.52 * wardrobeMask.waistClearanceScale, rz: props.waistD * 0.52 * wardrobeMask.waistClearanceScale },
            Math.max(1.05, (upperLayer?.ease ?? 1) * 1.03)
          ),
        ],
        segs
      )
    );
    displaceSoftTissue(skirtGeo, anat, 0, { bridge: 1, drape: 0, gluteBridge: 1 });
    const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
    skirtMesh.castShadow = castShadow;
    skirtMesh.receiveShadow = true;
    tagRegion(skirtMesh, 'legs');
    pelvis.add(skirtMesh);
    softMeshes.push(skirtMesh);
  }

  // Belt with metallic buckle (wraps cleanly outside pants waistband — Elena & Pedro signature!)
  if (activeOutfit.accessories.belt && !wardrobeMask.isDress) {
    const beltMat = makeMat({
      color: activeOutfit.accessories.beltColor,
      roughness: 0.48,
      metalness: 0.08,
    });
    const buckleMat = makeMat({
      color: activeOutfit.accessories.beltBuckleColor,
      roughness: 0.28,
      metalness: 0.72,
    });
    // HP2.3: el cinturón ciñe el cuerpo real por fuera del pantalón y de la camisa metida (vientre incluido).
    const beltEase = Math.max(lowerLayer.ease, upperLayer?.ease ?? 1) * 1.035;
    const beltSoft: SoftLayerOptions = { bridge: 1, drape: 0, gluteBridge: 1 };
    const beltRings = dressRings(torsoSlice(anat, pelvisH * 0.3, pelvisH * 0.56), beltEase, { smooth: 1, loose: 0.6 });
    const beltGeo = trackGeo(bodyLoft(beltRings));
    displaceSoftTissue(beltGeo, anat, 0, beltSoft);
    const beltRz = layerSurfaceZ(beltRings, 0, pelvisH * 0.43, true, beltSoft, 0);
    const beltMesh = new THREE.Mesh(beltGeo, beltMat);
    beltMesh.castShadow = castShadow;
    tagRegion(beltMesh, 'accessories');
    pelvis.add(beltMesh);
    softMeshes.push(beltMesh);

    // Sculpted hollow silver rectangular belt buckle + prong (Elena reference detail!)
    const bW = props.waistW * 0.18;
    const bH = pelvisH * 0.30;
    const bT = 0.008;
    const buckleGroup = new THREE.Group();
    buckleGroup.position.set(0, pelvisH * 0.43, beltRz + 0.009);
    const barTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bW, bT, 0.014)), buckleMat);
    barTop.position.y = bH * 0.5 - bT * 0.5;
    const barBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bW, bT, 0.014)), buckleMat);
    barBot.position.y = -bH * 0.5 + bT * 0.5;
    const barL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bT, bH, 0.014)), buckleMat);
    barL.position.x = bW * 0.5 - bT * 0.5;
    const barR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bT, bH, 0.014)), buckleMat);
    barR.position.x = -bW * 0.5 + bT * 0.5;
    const prong = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bT * 0.85, bH * 0.72, 0.012)), buckleMat);
    buckleGroup.add(barTop, barBot, barL, barR, prong);
    tagRegion(buckleGroup, 'accessories');
    pelvis.add(buckleGroup);

    // Front trouser belt loops framing the buckle
    if (lod < 2) {
      for (const ls of [-1, 1]) {
        const loop = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.014, pelvisH * 0.34, 0.018)),
          bottomDarkMat
        );
        loop.position.set(ls * props.waistW * 0.25, pelvisH * 0.43, layerSurfaceZ(beltRings, ls * props.waistW * 0.25, pelvisH * 0.43, true, beltSoft, 0) - 0.001);
        tagRegion(loop, 'legs');
        pelvis.add(loop);
      }
    }

    // Pedro authentic brown utility tool pouch on right hip
    if (isPedroPolo) {
      const pouch = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.062, 0.125, 0.085)),
        beltMat
      );
      pouch.position.set(-props.pelvisW * 0.54, pelvisH * 0.1, 0.02);
      pouch.castShadow = castShadow;
      tagRegion(pouch, 'accessories');
      pelvis.add(pouch);
      const toolHandle = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6)),
        makeMat({ color: '#eab308', roughness: 0.4, metalness: 0.2 })
      );
      toolHandle.position.set(-props.pelvisW * 0.54, pelvisH * 0.74, 0.03);
      pelvis.add(toolHandle);
    }
  }

  // ── 2. SPINE, ANATOMICAL TORSO & LAYERED TOP WARDROBE ──────────────────────
  const spine = new THREE.Group();
  spine.name = 'Spine';
  spine.position.set(0, pelvisH * 0.45, 0);
  pelvis.add(spine);

  const chest = new THREE.Group();
  chest.name = 'Chest';
  chest.position.set(0, props.torsoH * 0.42, 0);
  spine.add(chest);

  const isOpenShirt = wardrobeMask.isOpenOuterLayer;
  const torsoMainMat = isOpenShirt ? innerShirtMat : topMat;
  // Blusa/playera con falda: va metida en la falda (su pretina la cubre).
  const untuckedHem =
    !isOpenShirt && !wardrobeMask.isDress && !wardrobeMask.isUnderwear && !activeOutfit.accessories.belt && activeOutfit.bottomStyle !== 'falda';
  // HP2.3: capa superior generada desde el cuerpo (holgura, caída, puente sobre el busto) — humanGarmentLayers.
  // La piel bajo una prenda con sujeción (sostén, top) está recogida igual que la prenda: si no, asoma por la tela.
  const skinSoft: SoftLayerOptions = { bridge: 0, drape: 0, gluteBridge: 0.3, support: upperLayer?.soft.support ?? 0, grooves: lod < 2 };
  // Prenda suelta por fuera: cae sobre la panza (no se mete en el pliegue del vientre); metida o ceñida, lo sigue.
  const upperSoft: SoftLayerOptions = upperLayer
    ? untuckedHem
      ? { ...upperLayer.soft, crease: 1 - upperLayer.soft.drape }
      : upperLayer.soft
    : skinSoft;
  const neckTopY = anat.rings[anat.rings.length - 1]!.y; // espacio de pelvis
  // HBD 4.1 r6 — UNIÓN SUAVE entre piezas de piel (humanSkinFillet; pedido del usuario: «los hombros parecen piezas
  // independientes… cuello-hombros-clavículas artificial»): tronco↔deltoides y tronco↔cuello se redondean uno contra
  // otro en vez de cortarse en arista. Solo con la piel del tronco a la vista (con ropa la costura de la prenda manda).
  const torsoSkinVisible = mannequin || wardrobeMask.bareTorso || !upperLayer;
  const neckRings: LoftRing[] = [
    { y: -0.02, rx: props.neckR * 1.15, rz: props.neckR * 1.08 },
    { y: props.neckH * 0.55, rx: props.neckR * 0.96, rz: props.neckR * 0.94 },
    { y: props.neckH * 1.12, rx: props.neckR * 1.02, rz: props.neckR * 0.98 },
    // HP2.2 r2: el cuello sube DENTRO del cráneo (la cabeza se ajusta a su columna: nuca y garganta). Sin hueco al
    // asentir o mirar arriba.
    { y: props.neckH * 0.88 + props.headH * 0.2, rx: props.neckR * 0.9, rz: props.neckR * 0.86 },
  ];
  const neckBaseY = props.torsoH * 0.94; // espacio de la columna
  const shoulderPos = (side: number): [number, number, number] => [side * props.shoulderHalfW * 0.88, props.torsoH * 0.852, 0];
  const armRingsAt = (side: 1 | -1) => upperArmRings({ side, ...limbTone }, props.upperArmR, props.forearmR, props.upperArmLen);
  const shouldersSdf = unionSdf(loftRingsSdf(armRingsAt(1), ...shoulderPos(1)), loftRingsSdf(armRingsAt(-1), ...shoulderPos(-1)));
  const neckSdf = loftRingsSdf(neckRings, 0, neckBaseY, 0);
  const torsoSdf = loftRingsSdf(anat.rings, 0, -spineY, 0); // consultas en espacio de la columna
  const filletK = Math.max(0.022, props.upperArmR * 0.6);
  const filletTorsoSkin = (geo: THREE.BufferGeometry) => {
    if (!torsoSkinVisible || lod >= 2) return;
    // Solo sobre la axila (en la pose de enlace el brazo cuelga recto y roza el costado: ahí no se redondea)
    filletAgainst(geo, shouldersSdf, { k: filletK, mask: (_x, y) => THREE.MathUtils.smoothstep(y / props.torsoH, 0.8, 0.86) });
    filletAgainst(geo, neckSdf, { k: filletK * 0.9, mask: (_x, y) => THREE.MathUtils.smoothstep(y / props.torsoH, 0.86, 0.92) });
    averageCoincidentNormals(geo);
  };
  // Maniquí: unión tronco↔piernas (borde inferior del tronco sin deformar) para que las piernas nazcan de él
  let mannequinJunction: CrotchJunction | null = null;
  let mannequinSoft: SoftLayerOptions | null = null;
  let mannequinTorsoGeo: THREE.BufferGeometry | null = null;
  const torsoY0 = untuckedHem ? -0.05 : -0.022; // espacio de la columna
  const torsoY1 = neckTopY - spineY;
  const bodyTorso = torsoSlice(anat, spineY + torsoY0, neckTopY, spineY);
  // Traslape con la prenda inferior (robusto al giro de la columna): la piel y la prenda metida se estrechan bajo la
  // pretina; la prenda suelta (fuera del pantalón) gana holgura sobre él.
  const waistEdgeY = anat.pelvisTopY;
  // El estrechamiento empieza justo en el borde de la pretina y es firme (12 % en 1,4 cm): con poses de reposo que
  // giran la columna unos grados la piel ya no asoma (medido con varias fases de pose, prueba humanBodyLayers).
  const skinTorso = overlapRings(bodyTorso, waistEdgeY + 0.001, 0.014, -0.12, spineY);
  const outsideLower = untuckedHem;
  const torsoRings: LoftRing[] = upperLayer
    ? overlapRings(
        dressRings(bodyTorso, upperLayer.ease, { smooth: upperLayer.smooth, loose: upperLayer.loose }),
        outsideLower ? waistEdgeY + 0.012 : waistEdgeY + 0.001,
        outsideLower ? 0.035 : 0.014,
        outsideLower ? Math.max(0, (lowerLayer.ease * 1.04) / upperLayer.ease - 1) : -0.12,
        spineY
      )
    : skinTorso;
  // El torso se parte en tramos por material (abdomen al aire del top, escote/hombros de los tirantes, torso al aire
  // del hombre en ropa interior). La piel es el cuerpo exacto (holgura 1); la tela, su capa.
  let bareBelowY = !isOpenShirt && wardrobeMask.torsoBareBelow > 0 ? props.torsoH * wardrobeMask.torsoBareBelow : null;
  const bust = anat.soft.bust;
  if (bareBelowY !== null && bust) {
    // La banda del top/sostén queda SIEMPRE bajo el busto real (busto grande o caído → banda más baja).
    bareBelowY = Math.max(props.torsoH * 0.36, Math.min(bareBelowY, bust.cy - bust.down - spineY - props.torsoH * 0.025));
  }
  const bareAboveY = !isOpenShirt && wardrobeMask.necklineBareAbove < 1 ? props.torsoH * wardrobeMask.necklineBareAbove : null;
  const fabricY0 = bareBelowY ?? torsoY0;
  const fabricY1 = bareAboveY ?? torsoY1;
  const armholeBand = props.torsoH * 0.13;
  if (upperLayer) {
    const fabricRings =
      bareBelowY !== null || bareAboveY !== null ? sliceLoftRings(torsoRings, fabricY0, fabricY1) : torsoRings;
    // Sin tapas donde la prenda termina sobre piel (la tapa plana se deformaba en picos al recortar el escote).
    const torsoGeo = trackGeo(bodyLoft(fabricRings, bareBelowY === null, bareAboveY === null));
    // Sisas y escote (tirantes, top, sostén): el borde superior baja a los lados (sisa) y al centro (escote).
    if (bareAboveY !== null) {
      const topRing = sliceLoftRings(torsoRings, fabricY1 - 1e-4, fabricY1)[1]!;
      const pa = torsoGeo.attributes.position as THREE.BufferAttribute;
      const scoop = wardrobeMask.underwearKind === 'mujer' && activeOutfit.topStyle === 'ropa_interior' ? 0.07 : 0.05;
      // El vértice que baja se coloca SOBRE la superficie de la prenda a su nueva altura (misma columna de la malla):
      // antes conservaba el radio de más arriba y, donde el tronco es más grueso abajo (pectoral, dorsal), la piel
      // asomaba por la sisa hasta 2 cm en cuerpos musculosos.
      const orig = Float32Array.from(pa.array as ArrayLike<number>);
      const stride = bodyRadial + 1;
      const sideCount = pa.count - (bareBelowY === null ? stride + 1 : 0);
      const nRings = Math.floor(sideCount / stride);
      const ringY = (r: number) => orig[r * stride * 3 + 1]!;
      for (let i = 0; i < pa.count; i++) {
        const y = pa.getY(i);
        if (y < fabricY1 - armholeBand) continue;
        const t = (y - (fabricY1 - armholeBand)) / armholeBand;
        const ax = Math.min(1, Math.abs(pa.getX(i)) / topRing.rx);
        const sideK = THREE.MathUtils.smoothstep(ax, 0.5, 0.95);
        const scoopK = THREE.MathUtils.smoothstep(0.55 - ax, 0, 0.55) * (pa.getZ(i) > 0 ? 1 : 0.35);
        const ny = y - t * (props.torsoH * 0.11 * sideK + props.torsoH * scoop * scoopK);
        pa.setY(i, ny);
        if (i >= nRings * stride || ny === y) continue;
        const s = i % stride;
        let r = Math.floor(i / stride);
        while (r > 0 && ringY(r) > ny) r--;
        const r1 = Math.min(nRings - 1, r + 1);
        const k = r1 === r ? 0 : THREE.MathUtils.clamp((ny - ringY(r)) / (ringY(r1) - ringY(r) || 1), 0, 1);
        const a = (r * stride + s) * 3;
        const b = (r1 * stride + s) * 3;
        pa.setX(i, orig[a]! + (orig[b]! - orig[a]!) * k);
        pa.setZ(i, orig[a + 2]! + (orig[b + 2]! - orig[a + 2]!) * k);
      }
      pa.needsUpdate = true;
    }
    displaceSoftTissue(torsoGeo, anat, spineY, upperSoft);
    const torsoMesh = new THREE.Mesh(torsoGeo, torsoMainMat);
    torsoMesh.castShadow = castShadow;
    torsoMesh.receiveShadow = true;
    tagRegion(torsoMesh, 'torso');
    spine.add(torsoMesh);
    softMeshes.push(torsoMesh);
    // Banda elástica bajo el busto (sostén / top deportivo)
    if (bareBelowY !== null && (activeOutfit.topStyle === 'top_deportivo' || activeOutfit.topStyle === 'ropa_interior')) {
      const bandRings = dressRings(sliceLoftRings(bodyTorso, bareBelowY - 0.002, bareBelowY + props.torsoH * 0.045), upperLayer.ease * 1.014, {
        smooth: 0.9,
      });
      const bandGeo = trackGeo(bodyLoft(bandRings, false, false));
      displaceSoftTissue(bandGeo, anat, spineY, upperSoft);
      const band = new THREE.Mesh(bandGeo, topDarkMat);
      band.castShadow = castShadow;
      tagRegion(band, 'torso');
      spine.add(band);
      softMeshes.push(band);
    }
  }
  // [y0, y1, tapa abajo, tapa arriba]: sin tapa donde la piel termina bajo la tela (la tapa asomaba como «parche»).
  const skinSpans: [number, number, boolean, boolean][] =
    wardrobeMask.bareTorso || !upperLayer
      ? [[torsoY0, torsoY1, true, true]]
      : ([
          bareBelowY === null ? null : [torsoY0, bareBelowY + 0.006, true, false],
          bareAboveY === null ? null : [bareAboveY - armholeBand, torsoY1, false, true],
        ].filter((sp) => sp !== null) as [number, number, boolean, boolean][]);
  if (mannequin) {
    // HBD 4.1 r2 — maniquí: UNA piel de la entrepierna al cuello, deformada por pelvis y columna (skinning, como las
    // extremidades): sin la costura de la cintura entre la pieza de la pelvis y la del tronco. Sin pretina, el vientre
    // no se pliega en una línea artificial: solo un pliegue suave del delantal. Abierta abajo: las piernas nacen de su
    // borde inferior (humanCrotchJunction).
    const geo = trackGeo(bodyLoft(torsoSlice(anat, anat.crotchY, neckTopY, spineY), false, true));
    mannequinJunction = junctionFromLoft(geo, bodyRadial, spineY);
    mannequinSoft = { ...skinSoft, crease: 0.3, waistband: false };
    mannequinTorsoGeo = geo;
    displaceSoftTissue(geo, anat, spineY, mannequinSoft);
    filletTorsoSkin(geo);
    const torsoChain: LimbSkinChain = {
      root: spine,
      joints: [{ bone: pelvis, y: anat.pelvisTopY - spineY - 0.01, blend: props.torsoH * 0.09 }],
    };
    skinLimbGeometry(geo, torsoChain);
    const m = skinBinder.mesh(geo, skinMat, torsoChain);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    tagRegion(m, 'torso');
    softMeshes.push(m);
  }
  const bareTorsoGeos: THREE.BufferGeometry[] = mannequinTorsoGeo ? [mannequinTorsoGeo] : [];
  for (const [a, b, capA, capB] of mannequin ? [] : skinSpans) {
    const skinGeo = trackGeo(bodyLoft(sliceLoftRings(skinTorso, a, b), capA, capB));
    displaceSoftTissue(skinGeo, anat, spineY, skinSoft);
    if (b >= torsoY1 - 1e-6) filletTorsoSkin(skinGeo);
    bareTorsoGeos.push(skinGeo);
    const bare = new THREE.Mesh(skinGeo, skinMat);
    bare.castShadow = castShadow;
    bare.receiveShadow = true;
    tagRegion(bare, 'torso');
    spine.add(bare);
    softMeshes.push(bare);
  }
  // HBD 4.1 r3 — pezones (pedido del usuario): SOLO adultos con el pecho al aire (maniquí o torso descubierto); niños
  // y adolescentes nunca (isAdultBody). Calcomanía conformada a la piel real que hereda su física (humanNipples).
  if (lod < 2 && isAdultBody(profile) && (mannequin || wardrobeMask.bareTorso || !upperLayer)) {
    const bustL = anat.soft.bust;
    const spec = nippleSpecFor(isFem, bustL ? anat.amounts.bust : 0);
    const nipSoft = mannequin && mannequinSoft ? mannequinSoft : skinSoft;
    const nipMat = skinMat.clone();
    nipMat.color.set(0xffffff);
    nipMat.vertexColors = true;
    nipMat.polygonOffset = true;
    nipMat.polygonOffsetFactor = -1;
    nipMat.polygonOffsetUnits = -1;
    disposableMats.push(nipMat);
    allPbrMaterials.push(nipMat);
    const skinCol = new THREE.Color(profile.skin.skinColor);
    for (const side of [1, -1] as const) {
      // Mujer: vértice del pecho; hombre: borde inferior-externo del pectoral (4.º espacio intercostal)
      const bx = bustL ? bustL.cx : props.chestW * 0.53 * 0.62;
      const by = bustL ? bustL.cy : spineY + props.torsoH * 0.6;
      const r = sliceLoftRings(anat.rings, by, by + 1e-4)[0]!;
      const [sx, sz] = ringSurfacePoint(r, ringThetaForX(r, bx, true));
      const d = softDisplacementAt(anat, sx * side, by, sz, nipSoft).d;
      const center = new THREE.Vector3(sx * side + d[0], by + d[1] - spineY, sz + d[2]);
      const len = Math.hypot(sx, sz) || 1;
      const hint = new THREE.Vector3((0.5 * sx * side) / len, 0, 0.5 + (0.5 * sz) / len);
      const geoT = bareTorsoGeos.find((g) => {
        g.computeBoundingBox();
        return g.boundingBox!.min.y <= center.y && g.boundingBox!.max.y >= center.y;
      });
      const ng = geoT ? buildNippleDecal(geoT, center, hint, spec, skinCol) : null;
      if (!ng) continue;
      trackGeo(ng);
      const nm = new THREE.Mesh(ng, nipMat);
      nm.name = side > 0 ? 'NippleL' : 'NippleR';
      nm.castShadow = false;
      nm.receiveShadow = true;
      tagRegion(nm, 'torso');
      spine.add(nm);
      if (ng.attributes.softW) softMeshes.push(nm);
    }
  }
  // Tirantes que pasan por encima del hombro, pegados a la superficie real (busto incluido): delante → arriba → atrás.
  if (wardrobeMask.straps && bareAboveY !== null && !isOpenShirt && upperLayer) {
    const ringAt = (y: number) => sliceLoftRings(torsoRings, y, y + 1e-4)[0]!;
    const strapX = props.shoulderHalfW * 0.44;
    const surfZ = (y: number, front: boolean) => layerSurfaceZ(torsoRings, strapX, y, front, upperSoft, spineY);
    // Altura donde el torso se estrecha hasta el tirante (cima del hombro en ese x).
    let yTop = bareAboveY;
    for (let y = bareAboveY; y <= torsoY1; y += props.torsoH * 0.005) {
      if (ringAt(y).rx > strapX * 1.02) yTop = y;
    }
    const pts: THREE.Vector3[] = [];
    const N = 9;
    const yStart = bareAboveY - props.torsoH * 0.03;
    for (let i = 0; i <= N; i++) {
      const y = yStart + (yTop - yStart) * (i / N);
      pts.push(new THREE.Vector3(0, y, surfZ(y, true) + 0.003));
    }
    pts.push(new THREE.Vector3(0, yTop + 0.006, 0));
    for (let i = N; i >= 0; i--) {
      const y = yStart + (yTop - yStart) * (i / N);
      pts.push(new THREE.Vector3(0, y, surfZ(y, false) - 0.003));
    }
    for (const sx of [-1, 1]) {
      const strapGeo = trackGeo(createRibbonGeometry(pts, props.torsoH * (activeOutfit.topStyle === 'ropa_interior' ? 0.035 : 0.06), 0.004, new THREE.Vector3(1, 0, 0), lod === 0 ? 40 : 20));
      const strap = new THREE.Mesh(strapGeo, torsoMainMat);
      strap.position.x = sx * strapX;
      strap.castShadow = castShadow;
      tagRegion(strap, 'torso');
      spine.add(strap);
    }
  }

  // T-shirt / Dress crew collar neckline
  if (
    activeOutfit.topStyle === 'camiseta' ||
    activeOutfit.topStyle === 'playera' ||
    (activeOutfit.topStyle === 'ropa_interior' && wardrobeMask.underwearKind === 'nino') ||
    activeOutfit.topStyle === 'vestido'
  ) {
    const collarRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(props.neckR * 1.24, 0.011, 6, segs)),
      topDarkMat
    );
    collarRing.position.set(0, props.torsoH * 0.95, 0.008);
    collarRing.rotation.x = Math.PI * 0.52;
    tagRegion(collarRing, 'torso');
    spine.add(collarRing);
  }

  // True open-front sculpted button-up shirt / jacket / coat / vest (ELENA SIGNATURE — ZERO front bulge, ZERO Z-fighting!)
  if (isOpenShirt) {
    const jacketBottom = activeOutfit.topStyle === 'abrigo' ? -pelvisH * 1.15 : -0.012;
    const clear = Math.max(1.10, wardrobeMask.outerClearanceScale * 1.04);
    const openAngle =
      activeOutfit.topStyle === 'camisa_abierta_playera'
        ? 0.36
        : activeOutfit.topStyle === 'chaleco'
          ? 0.42
          : 0.38;
    // HP2.3: la prenda abierta se genera desde el cuerpo (cubre busto, vientre y glúteos de cualquier forma) con
    // holgura de abrigo y caída recta (no entra en la cintura).
    const shellBottomY = spineY + jacketBottom; // espacio de pelvis
    const shellBody = torsoSlice(anat, Math.max(anat.crotchY + 0.004, shellBottomY), neckTopY, spineY);
    const outerShellRings = dressRings(shellBody, clear, { smooth: 0.85, loose: 0.85 });
    if (shellBottomY < anat.crotchY) {
      // Abrigo largo: baja recto por debajo de la entrepierna con el ancho de la cadera.
      const widest = outerShellRings.reduce((m, r) => (r.rx > m.rx ? r : m), outerShellRings[0]!);
      outerShellRings.unshift({ ...widest, y: jacketBottom, rx: widest.rx * 1.04, rz: widest.rz * 1.06, torsoContour: 0 });
    }
    const jacketSoft: SoftLayerOptions = { bridge: 1, drape: 0.9, gluteBridge: 1, scale: 0.95, crease: 0 };
    const openJacketGeo = trackGeo(
      createOpenJacketLoftGeometry(densifyRings(outerShellRings, bodyStep * 1.3), openAngle, lod === 2 ? 16 : lod === 1 ? 28 : 40, 0.012)
    );
    displaceSoftTissue(openJacketGeo, anat, spineY, jacketSoft, false);
    const jacketZ = (x: number, y: number) => layerSurfaceZ(outerShellRings, x, y, true, jacketSoft, spineY);
    const openJacketMesh = new THREE.Mesh(openJacketGeo, topMat);
    openJacketMesh.castShadow = castShadow;
    openJacketMesh.receiveShadow = true;
    tagRegion(openJacketMesh, 'torso');
    spine.add(openJacketMesh);
    softMeshes.push(openJacketMesh);

    // Subtle inner white tee neckline rim cleanly visible inside the open shirt
    const innerCollar = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(props.neckR * 1.18, 0.0085, 6, 12)),
      innerShirtMat
    );
    innerCollar.position.set(0, props.torsoH * 0.945, 0.012);
    innerCollar.rotation.x = Math.PI * 0.54;
    tagRegion(innerCollar, 'torso');
    spine.add(innerCollar);

    // Folded shirt collar lapels + chest pockets with flaps (Elena's purple button shirt details!)
    for (const s of [-1, 1]) {
      const collar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(props.neckR * 1.08, 0.036, 0.042)),
        topDarkMat
      );
      collar.position.set(s * props.neckR * 1.08, props.torsoH * 0.94, props.chestD * 0.25);
      collar.rotation.set(0.24, s * 0.36, -s * 0.34);
      collar.castShadow = castShadow;
      tagRegion(collar, 'torso');
      spine.add(collar);

      if (activeOutfit.topStyle === 'camisa_abierta_playera' && lod < 2) {
        const pocketX = s * props.chestW * 0.31;
        const pocketY = props.torsoH * 0.6;
        const pocketZ = jacketZ(pocketX, pocketY) + 0.004;
        const pocket = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(props.chestW * 0.22, props.torsoH * 0.165, 0.015)),
          topDarkMat
        );
        pocket.position.set(pocketX, pocketY, pocketZ);
        pocket.rotation.y = s * 0.34;
        tagRegion(pocket, 'torso');
        spine.add(pocket);

        // Pocket top flap + crisp button (matching Elena's closeup!)
        const flap = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(props.chestW * 0.23, props.torsoH * 0.048, 0.019)),
          topMat
        );
        flap.position.set(pocketX, pocketY + props.torsoH * 0.068, pocketZ + 0.003);
        flap.rotation.y = s * 0.34;
        tagRegion(flap, 'torso');
        spine.add(flap);

        const pktBtn = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.0065, 0.0065, 0.005, 8)),
          topDarkMat
        );
        pktBtn.rotation.x = Math.PI * 0.5;
        pktBtn.position.set(pocketX, pocketY + props.torsoH * 0.058, pocketZ + 0.014);
        tagRegion(pktBtn, 'torso');
        spine.add(pktBtn);

        // Front open-shirt placket buttons along edge
        for (let b = 0; b < 3; b++) {
          const btn = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.0045, 8)),
            topDarkMat
          );
          btn.rotation.x = Math.PI * 0.5;
          const by = props.torsoH * (0.2 + b * 0.2);
          btn.position.set(s * props.chestW * 0.2, by, jacketZ(s * props.chestW * 0.2, by) + 0.003);
          tagRegion(btn, 'torso');
          spine.add(btn);
        }
      }
    }
  }

  // Necklace accessory
  if (activeOutfit.accessories.necklace) {
    const neckAccMat = makeMat({
      color: activeOutfit.accessories.necklaceColor,
      roughness: 0.25,
      metalness: 0.75,
    });
    const chain = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(props.neckR * 1.32, 0.0045, 6, 16)),
      neckAccMat
    );
    chain.position.set(0, props.torsoH * 0.93, 0.014);
    chain.rotation.x = Math.PI * 0.58;
    tagRegion(chain, 'accessories');
    spine.add(chain);
  }

  // Backpack accessory
  if (activeOutfit.accessories.backpack) {
    const bpMat = makeMat({ color: activeOutfit.accessories.backpackColor, roughness: 0.78 });
    const bp = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(props.chestW * 0.82, props.torsoH * 0.76, props.chestD * 0.72)),
      bpMat
    );
    bp.position.set(0, props.torsoH * 0.52, -props.chestD * 0.86);
    bp.castShadow = castShadow;
    tagRegion(bp, 'accessories');
    spine.add(bp);
  }

  // Scarf accessory
  if (activeOutfit.accessories.scarf) {
    const scarfMat = makeMat({ color: activeOutfit.accessories.scarfColor, roughness: 0.86 });
    const scarfRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(props.neckR * 1.48, props.neckR * 0.42, 7, 14)),
      scarfMat
    );
    scarfRing.position.set(0, props.torsoH * 0.98, 0.008);
    scarfRing.rotation.x = Math.PI * 0.5;
    tagRegion(scarfRing, 'accessories');
    spine.add(scarfRing);
  }

  // ── 3. NECK & SCULPTED STYLIZED HEAD ───────────────────────────────────────
  const neck = new THREE.Group();
  neck.name = 'Neck';
  neck.position.set(0, neckBaseY, 0);
  spine.add(neck);

  const neckGeo = trackGeo(loft(neckRings, torsoSkinVisible && lod < 2 ? 16 : 10));
  if (torsoSkinVisible && lod < 2) {
    // El cuello se abre hacia el trapecio y las clavículas (unión suave con el tronco)
    filletAgainst(neckGeo, torsoSdf, { k: filletK * 0.9, offset: [0, neckBaseY, 0], mask: (_x, y) => 1 - THREE.MathUtils.smoothstep(y, 0.2 * props.neckH, 0.6 * props.neckH) });
    averageCoincidentNormals(neckGeo);
  }
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.castShadow = castShadow;
  tagRegion(neckMesh, 'face');
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, props.neckH * 0.88 + props.headH * 0.44, props.headD * HEAD_FACE_LAYOUT.forwardOfNeck);
  neck.add(head);

  // HP2.3: edad facial (niño/adulto/mayor) aplicada UNA vez (calculada con la anatomía del tronco); escultor, boca,
  // ojos y orejas leen los mismos rasgos.
  // HBD 4.1: la grasa facial regional (sexo, edad, patrón) rellena mejillas, mandíbula y mentón.
  const faceCfg = faceWithBodyFat(
    ageAdjustedFace(profile.face, facialAge),
    regionalFat(bodyShape, isFem, facialAge.childness, facialAge.seniority).face
  );
  const eyesCfg = ageAdjustedEyes(profile.eyes, facialAge);
  const ageLayout = faceAgeLayout(faceCfg);

  // HUMAN PRESENCE 2.1: cabeza integrada (boca real, labios esculpidos en la piel, saco bucal y morphs).
  const lipColor = isFem
    ? '#c47566'
    : `#${new THREE.Color(darkenColor(profile.skin.skinColor, 0.8)).lerp(new THREE.Color('#b0655a'), 0.28).getHexString()}`;
  const faceBuild = createIntegratedHeadGeometry({
    headW: props.headW,
    headH: props.headH,
    headD: props.headD,
    face: faceCfg,
    isFeminine: isFem,
    lod,
    skinColor: profile.skin.skinColor,
    lipColor,
    eyeSocket: eyeSocketUnitFor(eyesCfg, props.headH, faceCfg),
    neck: headNeckColumn(props.neckR, props.headD),
  });
  const headGeo = trackGeo(faceBuild.geometry);
  const faceMouth = faceBuild.mouth;
  faceSkinMat.vertexColors = true;
  if (faceTex) faceTex.wrapS = THREE.RepeatWrapping;
  const headMesh = new THREE.Mesh(headGeo, faceSkinMat);
  headMesh.name = 'HeadFaceMesh';
  headMesh.castShadow = castShadow;
  headMesh.receiveShadow = true;
  tagRegion(headMesh, 'face');
  head.add(headMesh);

  // HP2.2: la nariz se esculpe en la propia malla facial (makeHeadSculptor: puente, dorso, punta, alas y fosas).
  // Ya no es una pieza aparte pegada sobre la cara.

  // Sculpted 3D Ears
  // dic-08: la oreja nace de la piel REAL de la cabeza (humanEarAnatomy): ancla sobre la superficie esculpida y cara
  // interna pegada delante, separándose hacia el borde trasero según `earProtrusion` (antes: disco a headW·0.5 fijo).
  // Medidas reales (earProportions): largo ≈ 0.285 de la altura de la cabeza (0.33 a los 75 años), borde superior a la
  // altura de la ceja (los ojos están a media altura de la cabeza), eje inclinado ~15° hacia atrás.
  const earProp = earProportions(faceCfg.childness ?? 0, faceCfg.seniority ?? 0);
  const earSize = props.headH * earProp.lengthToHeadH * faceCfg.earSize;
  const earLocal = createStylizedEarGeometry(earSize, lod, { widthToLength: earProp.widthToLength });
  const earTop = props.headH * 0.5 * (ageLayout.eyeLineU + 0.13);
  const earY = earTop - earSize * 0.5 + (profile.face.earHeight - 1) * 0.03;
  const earZ = props.headD * HEAD_FACE_LAYOUT.earZ;
  const earProtrusion = profile.face.earProtrusion ?? 1;
  for (const s of [-1, 1] as const) {
    const surface = createHeadSideSurface(headGeo, s, {
      yMin: earY - earSize * 0.85,
      yMax: earY + earSize * 0.85,
      zMin: earZ - earSize * 0.7,
      zMax: earZ + earSize * 0.7,
    });
    const surfX = surface(earY, earZ) ?? props.headW * 0.5;
    const ear = new THREE.Mesh(undefined, skinMat);
    ear.position.set(s * (surfX + earSize * 0.04), earY, earZ);
    ear.rotation.set(-0.14, s * 0.22, -s * 0.14);
    ear.scale.x = s; // HP2.2: la cara externa (concha/hélix) mira hacia fuera en ambos lados
    ear.updateMatrix();
    ear.geometry = trackGeo(attachEarToHead(earLocal, ear.matrix, s, surface, earSize, earProtrusion));
    ear.castShadow = castShadow;
    tagRegion(ear, 'ears');
    head.add(ear);

    if (activeOutfit.accessories.earrings) {
      const earring = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(earSize * 0.16, earSize * 0.04, 6, 10)),
        makeMat({ color: activeOutfit.accessories.earringsColor, roughness: 0.25, metalness: 0.78 })
      );
      earring.position.set(ear.position.x * 1.03, ear.position.y - earSize * 0.45, ear.position.z + 0.004);
      tagRegion(earring, 'accessories');
      head.add(earring);
    }
  }
  earLocal.dispose();

  // ── EXPRESSIVE PIXAR-STYLIZED BIG EYES, WINGED LASHES, SMOOTH BROWS & HAPPY ARCS ──
  const irisTex = createRealisticIrisTexture(profile.eyes.irisColor, eyesCfg.pupilDiameter);
  if (irisTex) disposableTexs.push(irisTex);
  const scleraMat = makeMat({
    color: '#eee7df',
    roughness: 0.32,
    metalness: 0.0,
    envMapIntensity: 0.35,
  });
  const irisMat = makeMat({
    color: irisTex ? '#ffffff' : profile.eyes.irisColor,
    ...(irisTex ? { map: irisTex } : {}),
    roughness: 0.72,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });
  const pupilMat = makeMat({ color: '#0d0908', roughness: 0.45, metalness: 0.0, envMapIntensity: 0.2 });
  const lashMat = makeMat({ color: '#1a110e', roughness: 0.55, flatShading: false });
  // HP2.2: cejas con vellos (textura alfa de trazos) en lugar de un sólido de color plano.
  const browTex = createBrowHairTexture(profile.eyes.browColor, isFem ? 11 : 5);
  if (browTex) disposableTexs.push(browTex);
  const browMat = makeMat({
    color: browTex ? '#ffffff' : profile.eyes.browColor,
    ...(browTex ? { map: browTex, transparent: true, alphaTest: 0.03, depthWrite: false } : {}),
    roughness: 0.82,
    flatShading: false,
  });

  // HP2.2 semirrealista: globo de tamaño humano (radio ≈0.082·ancho de cabeza; antes 0.132 → ojos de anime),
  // iris ≈0.52·R y asentado DENTRO de la cuenca esculpida: su frente queda ~2 mm sobre el fondo de la cuenca y los
  // párpados cubren el resto (la piel de la cara oculta lo demás por profundidad real).
  const clampedEyeScale = THREE.MathUtils.clamp(profile.eyes.eyeSize, 0.9, 1.15);
  const eyeRadius = props.headW * 0.088 * clampedEyeScale * ageLayout.eyeScale;
  // Misma cuenca que la esculpida en la cabeza (eyeSocketUnitFor): ojos y cuencas se mueven juntos en el editor
  const eyeSock = eyeSocketUnitFor(eyesCfg, props.headH, faceCfg);
  const eyeX = props.headW * 0.5 * eyeSock.x;
  const eyeY = props.headH * 0.5 * eyeSock.y;
  const eyeZ = faceBuild.frontSurfaceZ(eyeX, eyeY) - eyeRadius * 0.3;

  const eyeRig: {
    gazePivots: THREE.Group[];
    upperLids: THREE.Mesh[];
    lowerLids: THREE.Mesh[];
    lashArcs: THREE.Object3D[];
    brows: THREE.Group[];
  } = { gazePivots: [], upperLids: [], lowerLids: [], lashArcs: [], brows: [] };

  const scleraGeo = trackGeo(new THREE.SphereGeometry(eyeRadius, lod === 2 ? 12 : 18, lod === 2 ? 10 : 14));
  // Large luminous gently convex iris dome sitting cleanly proud of anterior sclera (zero mirror glare!)
  const irisDiscGeo = trackGeo(new THREE.CircleGeometry(eyeRadius * 0.52, lod === 2 ? 14 : 24));
  {
    const iPos = irisDiscGeo.attributes.position as THREE.BufferAttribute;
    const maxR = eyeRadius * 0.52;
    for (let k = 0; k < iPos.count; k++) {
      const ix = iPos.getX(k);
      const iy = iPos.getY(k);
      const rNorm = Math.min(1, Math.hypot(ix, iy) / maxR);
      // Gentle convex corneal bulge curving away toward edges so it hugs the eyeball smoothly
      iPos.setZ(k, (1 - rNorm * rNorm) * eyeRadius * 0.12);
    }
    irisDiscGeo.computeVertexNormals();
  }
  const pupilFallbackGeo = trackGeo(new THREE.CircleGeometry(eyeRadius * 0.22, 12));
  const upperLidGeo = trackGeo(new THREE.SphereGeometry(eyeRadius * 1.07, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.54));
  const lowerLidGeo = trackGeo(new THREE.SphereGeometry(eyeRadius * 1.05, 14, 6, 0, Math.PI * 2, Math.PI * 0.54, Math.PI * 0.46));

  const browRestY: number[] = [];
  const browSurfaceOffset: number[] = [];
  for (const s of [-1, 1]) {
    const socket = new THREE.Group();
    socket.position.set(s * eyeX, eyeY, eyeZ);
    socket.rotation.y = s * 0.12;
    socket.rotation.z = s * profile.eyes.eyeTilt;
    head.add(socket);

    const gazePivot = new THREE.Group();
    // Yaw en el marco del párpado y luego pitch propio (mirada exacta hacia un objetivo 3D).
    gazePivot.rotation.order = 'YXZ';
    socket.add(gazePivot);
    eyeRig.gazePivots.push(gazePivot);

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    // HP2.1: alto de la esclerótica ≤ radio YZ de los párpados (antes 0.98 → asomaba al entrecerrar).
    sclera.scale.set(1.06, 0.84, 0.74);
    sclera.name = 'EyeSclera';
    gazePivot.add(sclera);

    const iris = new THREE.Mesh(irisDiscGeo, irisMat);
    iris.position.set(0, 0, eyeRadius * 0.665);
    iris.renderOrder = 2;
    gazePivot.add(iris);

    if (!irisTex) {
      const pupil = new THREE.Mesh(pupilFallbackGeo, pupilMat);
      pupil.position.set(0, 0, eyeRadius * 0.85);
      gazePivot.add(pupil);
    }

    // Smooth contoured upper & lower eyelids
    const upperLid = new THREE.Mesh(upperLidGeo, skinMat);
    // HP2.1: párpado = esferoide simétrico respecto al eje X de giro (y = z). Antes (1.0, 0.8) giraba como
    // elipsoide rígido: su eje corto dejaba de coincidir con el del globo y la esclerótica lo atravesaba al
    // sonreír/entrecerrar. Ahora girar solo desliza el borde sobre una superficie fija que envuelve al ojo.
    upperLid.scale.set(1.10, 0.86, 0.86);
    upperLid.name = 'EyeUpperLid';
    upperLid.rotation.x = UPPER_LID_OPEN_RAD;
    socket.add(upperLid);
    eyeRig.upperLids.push(upperLid);

    const lowerLid = new THREE.Mesh(lowerLidGeo, skinMat);
    lowerLid.scale.set(1.08, 0.9, 0.9);
    lowerLid.name = 'EyeLowerLid';
    lowerLid.rotation.x = LOWER_LID_OPEN_RAD;
    socket.add(lowerLid);
    eyeRig.lowerLids.push(lowerLid);


    // Sleek sculpted upper lash line (graceful winged eyeliner for Elena, clean dark rim for Daniel!)
    const lashHolder = new THREE.Group();
    if (profile.eyes.upperLashLength > 0.10 && lod < 2) {
      // HP2.2: línea de pestañas fina (antes torus grueso + «ala» de delineado en cono).
      const lashThickness = eyeRadius * (isFem ? 0.062 : 0.04) * (0.7 + profile.eyes.lashThickness * 0.5);
      // La línea de pestañas sigue EXACTAMENTE el borde del párpado superior: arco frontal del círculo de borde
      // de la esfera del párpado (θ = 0.54π), con la misma escala; el contenedor gira igual que el párpado.
      const lidR = eyeRadius * 1.07;
      const edgeR = lidR * Math.sin(Math.PI * 0.54) * 1.015;
      const edgeY = lidR * Math.cos(Math.PI * 0.54);
      const lashPts: THREE.Vector3[] = [];
      for (let k = 0; k <= 12; k++) {
        const ph = (-0.42 + (0.84 * k) / 12) * Math.PI;
        lashPts.push(new THREE.Vector3(Math.sin(ph) * edgeR * 1.1, edgeY * 0.86, Math.cos(ph) * edgeR * 0.86));
      }
      const lashArc = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lashPts), 16, lashThickness, 5, false)),
        lashMat
      );
      lashHolder.add(lashArc);

    }
    lashHolder.rotation.x = UPPER_LID_OPEN_RAD;
    socket.add(lashHolder);
    eyeRig.lashArcs.push(lashHolder);

    tagRegion(socket, 'eyes');

    // Expressive smooth sculpted eyebrows (graceful arched taper for Elena, bold thick bars for Daniel!)
    const browGroup = new THREE.Group();
    // HP2.2: ceja natural = tira cónica (cabeza medial gruesa → arco a 2/3 → cola fina) con relieve de 1–2 mm,
    // proyectada sobre la frente esculpida. Antes: barra lofteada gruesa («ceja-bloque»).
    const browW = eyeRadius * 2.75;
    const browH = eyeRadius * (0.36 + eyesCfg.browThickness * 0.2);
    const isArched = profile.eyes.browShape === 'arqueada';
    browGroup.position.y = eyeY + eyeRadius * 1.42 * (profile.eyes.browHeight ?? 1);
    browGroup.position.x = s * (eyeX + eyeRadius * 0.12);
    const browGeo = trackGeo(
      createNaturalBrowGeometry({
        length: browW,
        thickness: browH,
        arch: browH * (isArched ? 0.62 : 0.32),
        relief: Math.max(0.0008, browH * 0.2),
        side: s as 1 | -1,
        segments: lod === 0 ? 18 : lod === 1 ? 12 : 8,
      })
    );
    {
      const bx = browGroup.position.x;
      const by = browGroup.position.y;
      const z0 = faceBuild.frontSurfaceZ(bx, by);
      const bp = browGeo.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < bp.count; k++) {
        const vx = bp.getX(k);
        const vy = bp.getY(k);
        bp.setZ(k, bp.getZ(k) + faceBuild.frontSurfaceZ(bx + vx, by + vy) - z0);
      }
      browGeo.computeVertexNormals();
      browGroup.position.z = z0 + 0.0006;
      browRestY.push(by);
      browSurfaceOffset.push(0.0006);
    }
    const browMesh = new THREE.Mesh(browGeo, browMat);
    browMesh.name = 'FaceBrow';
    browMesh.renderOrder = 3;
    browGroup.add(browMesh);
    tagRegion(browGroup, 'eyes');
    head.add(browGroup);
    eyeRig.brows.push(browGroup);
  }

  // ── HUMAN PRESENCE 2.1: BOCA INTEGRADA ─────────────────────────────────────
  // Labios, hendidura y saco bucal forman parte de headMesh (humanFaceMesh.ts). Aquí solo viven los dientes
  // y la lengua, DENTRO del saco: los labios los ocultan por profundidad real (sin conmutar visibilidad).
  const mouthGroup = new THREE.Group();
  mouthGroup.name = 'MouthRig';
  mouthGroup.position.copy(faceMouth.center);
  head.add(mouthGroup);

  const teethMat = makeMat({ color: '#f3eee6', roughness: 0.34, metalness: 0.0 });
  const tongueMat = makeMat({ color: '#c25d66', roughness: 0.62 });
  const gumMat = makeMat({ color: '#b25660', roughness: 0.62 });
  const mouthInterior = createMouthInteriorMeshes(
    faceMouth,
    { teeth: teethMat, tongue: tongueMat, gum: gumMat },
    lod
  );
  for (const g of mouthInterior.geometries) trackGeo(g);
  head.add(mouthInterior.upperTeeth);

  // Pivote mandibular en la articulación temporomandibular: misma bisagra y ángulo que el morph jawOpen.
  const jawPivot = new THREE.Group();
  jawPivot.name = 'jaw_pivot';
  jawPivot.position.copy(faceMouth.hinge);
  head.add(jawPivot);
  mouthInterior.lowerTeeth.position.sub(faceMouth.hinge);
  mouthInterior.tongue.position.sub(faceMouth.hinge);
  // Grupo con el nombre histórico (Hotfix 01.4.1 / exportadores): arco inferior + lengua giran con la mandíbula.
  const lowerArchGroup = new THREE.Group();
  lowerArchGroup.name = 'lower_teeth_and_tongue';
  lowerArchGroup.add(mouthInterior.lowerTeeth, mouthInterior.tongue);
  jawPivot.add(lowerArchGroup);
  const tongueMesh = mouthInterior.tongue;
  const tongueRestPos = tongueMesh.position.clone();
  tagRegion(mouthGroup, 'mouth');
  tagRegion(mouthInterior.upperTeeth, 'mouth');
  tagRegion(jawPivot, 'mouth');

  // ── 4. VOLUMINOUS 3D HAIR & FACIAL HAIR ────────────────────────────────────
  const hairRig = buildStylizedHairRig({
    hair: profile.hair,
    headW: props.headW,
    headH: props.headH,
    headD: props.headD,
    castShadow,
    lod,
    headSculpt: faceBuild.sculpt,
    // HP2.3: cuerpo en el espacio de la cabeza (cabeza en cuello (0, neckH·0.88+headH·0.44, headD·0.07); cuello en
    // columna (0, torsoH·0.94, 0); hombros en (±shoulderHalfW·0.88, torsoH·0.852, 0)) → melena/trenzas sobre hombros.
    body: (() => {
      const headY = props.torsoH * 0.94 + props.neckH * 0.88 + props.headH * 0.44;
      const neckZ = -props.headD * 0.07;
      return {
        shoulderTopY: props.torsoH * 0.852 - headY + props.upperArmR * 0.95,
        shoulderHalfW: props.shoulderHalfW * 0.88 + props.upperArmR,
        neckZ,
        neckR: props.neckR,
        chestFrontZ: neckZ + props.chestD * 0.56,
        backZ: neckZ - props.chestD * 0.56,
      };
    })(),
  });
  head.add(hairRig.group);

  const mustacheAnchor = new THREE.Group();
  mustacheAnchor.name = 'mustache_anchor';
  mustacheAnchor.position.set(0, -mouthGroup.position.y, -mouthGroup.position.z);
  mouthGroup.add(mustacheAnchor);

  const beardAnchor = new THREE.Group();
  beardAnchor.name = 'beard_anchor';
  // Origen en el centro de la cabeza, pero colgado del pivote mandibular (la barba sigue a la mandíbula).
  beardAnchor.position.copy(faceMouth.hinge).multiplyScalar(-1);
  jawPivot.add(beardAnchor);

  // Barba como capa de la piel (humanBeardShell): sigue la cara esculpida y sus morphs. El constructor antiguo solo
  // añade el volumen colgante de la barba larga.
  const fhStyle = profile.facialHair.style;
  if (fhStyle !== 'ninguna') {
    const shellGeo = buildBeardShellGeometry(
      headGeo,
      fhStyle,
      {
        rx: props.headW / 2,
        ry: props.headH / 2,
        rz: props.headD / 2,
        mouthCenter: faceMouth.center,
        mouthHalfWidth: faceMouth.halfWidth,
        lipThickness: faceMouth.lipThickness,
      },
      { length: profile.facialHair.length, density: profile.facialHair.density },
    );
    if (shellGeo) {
      const stubbleTex = createBeardStubbleTexture(profile.facialHair.length, fhStyle);
      if (stubbleTex) disposableTexs.push(stubbleTex);
      const beardMat = makeMat(beardMaterialParams(profile.facialHair.color, stubbleTex));
      applyBeardGrazingDensity(beardMat);
      const beardShell = new THREE.Mesh(trackGeo(shellGeo), beardMat);
      beardShell.name = 'BeardShell';
      beardShell.receiveShadow = true;
      beardShell.morphTargetInfluences = headMesh.morphTargetInfluences;
      beardShell.morphTargetDictionary = headMesh.morphTargetDictionary;
      tagRegion(beardShell, 'face');
      head.add(beardShell);
    }
  }
  const facialHairGroup = buildStylizedFacialHair({
    facialHair: fhStyle === 'barba_larga' ? profile.facialHair : { ...profile.facialHair, style: 'ninguna' },
    headW: props.headW,
    headH: props.headH,
    headD: props.headD,
    castShadow,
    mustacheAnchor,
    beardAnchor,
  });
  head.add(facialHairGroup);

  // Head accessories (glasses, cap, hat, headphones, mask)
  if (activeOutfit.accessories.glasses) {
    const gMat = makeMat({ color: activeOutfit.accessories.glassesColor, roughness: 0.3, metalness: 0.4 });
    const gGroup = new THREE.Group();
    for (const s of [-1, 1]) {
      const frame = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(eyeRadius * 1.35, 0.004, 6, 14)), gMat);
      frame.position.set(s * eyeX, eyeY, eyeZ + eyeRadius * 0.85);
      gGroup.add(frame);
    }
    const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(eyeX * 0.8, 0.005, 0.005)), gMat);
    bridge.position.set(0, eyeY + eyeRadius * 0.1, eyeZ + eyeRadius * 0.85);
    gGroup.add(bridge);
    tagRegion(gGroup, 'accessories');
    head.add(gGroup);
  }
  if (activeOutfit.accessories.cap || activeOutfit.accessories.hat) {
    const hMat = makeMat({
      color: activeOutfit.accessories.cap ? activeOutfit.accessories.capColor : activeOutfit.accessories.hatColor,
      roughness: 0.72,
    });
    const dome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(props.headW * 0.56, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52)),
      hMat
    );
    dome.position.set(0, props.headH * 0.12, 0);
    head.add(dome);
    const brim = new THREE.Mesh(
      trackGeo(
        activeOutfit.accessories.cap
          ? new THREE.BoxGeometry(props.headW * 0.86, 0.014, props.headD * 0.65)
          : new THREE.CylinderGeometry(props.headW * 0.86, props.headW * 0.86, 0.015, 16)
      ),
      hMat
    );
    brim.position.set(0, props.headH * 0.22, activeOutfit.accessories.cap ? props.headD * 0.42 : 0);
    tagRegion(brim, 'accessories');
    head.add(brim);
  }

  if (activeOutfit.accessories.headphones) {
    const hpMat = makeMat({ color: activeOutfit.accessories.headphonesColor, roughness: 0.35, metalness: 0.3 });
    const band = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(props.headW * 0.56, 0.011, 6, 16, Math.PI)),
      hpMat
    );
    band.position.set(0, props.headH * 0.04, 0);
    tagRegion(band, 'accessories');
    head.add(band);
    for (const s of [-1, 1]) {
      const cup = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(props.headH * 0.13, props.headH * 0.13, 0.032, 10)),
        hpMat
      );
      cup.rotation.z = Math.PI * 0.5;
      cup.position.set(s * props.headW * 0.54, -props.headH * 0.01, -props.headD * 0.01);
      tagRegion(cup, 'accessories');
      head.add(cup);
    }
  }
  if (activeOutfit.accessories.mask) {
    const maskMat = makeMat({ color: activeOutfit.accessories.maskColor, roughness: 0.82 });
    const maskMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(props.headW * 0.58, props.headH * 0.28, props.headD * 0.22)),
      maskMat
    );
    maskMesh.position.set(0, -props.headH * 0.2, props.headD * 0.42);
    tagRegion(maskMesh, 'accessories');
    head.add(maskMesh);
  }

  // ── 5. ARMS, ROLLED SLEEVES, WRISTWATCH & 5-FINGER ARTICULATED HANDS ──────
  const sleeveLength = wardrobeMask.sleeveMode;
  // HP2.3: tono muscular único para brazos y piernas (complexión, edad y género).
  const buildArmSide = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.name = side > 0 ? 'Shoulder_L' : 'Shoulder_R';
    shoulder.position.set(side * props.shoulderHalfW * 0.88, props.torsoH * 0.852, 0);
    spine.add(shoulder);

    // Articulaciones de la cadena (se crean antes: la piel continua del brazo se enlaza a hombro, codo y muñeca).
    const uLen = props.upperArmLen;
    const fLen = props.forearmLen;
    const elbow = new THREE.Group();
    elbow.name = side > 0 ? 'Elbow_L' : 'Elbow_R';
    elbow.position.set(0, -uLen, 0);
    shoulder.add(elbow);
    const wrist = new THREE.Group();
    wrist.name = side > 0 ? 'Wrist_L' : 'Wrist_R';
    wrist.position.set(0, -fLen, 0);
    elbow.add(wrist);
    // Cadena del brazo: franja ancha en el codo (pliegue suave), corta en la muñeca (la mano gira sin torcer el
    // antebrazo) y el deltoides conserva parte del tronco (el hombro no se despega al levantar el brazo).
    const armChain: LimbSkinChain = {
      root: shoulder,
      parent: { bone: spine, y: 0.012, blend: props.upperArmR * 1.3, max: 0.35 },
      joints: [
        // r6: franja de flexión más ancha (el pliegue del codo se reparte; antes se marcaba como bisagra)
        { bone: elbow, y: -uLen, blend: props.forearmR * 1.7 },
        { bone: wrist, y: -uLen - fLen, blend: props.forearmR * 0.55 },
      ],
    };
    const armPart = (geo: THREE.BufferGeometry, mat: THREE.Material, region: string, yOffset = 0) => {
      skinLimbGeometry(geo, armChain, yOffset);
      const m = skinBinder.mesh(geo, mat, armChain);
      m.castShadow = castShadow;
      tagRegion(m, region);
      return m;
    };

    const upperMat =
      sleeveLength === 'none'
        ? skinMat
        : sleeveLength === 'inner_short'
          ? innerShirtMat
          : topMat;
    const shortRatio =
      sleeveLength === 'none'
        ? 0.0
        : sleeveLength === 'long'
          ? 1.0
          : sleeveLength === 'rolled'
            ? 0.94
            : 0.62;
    const anat: LimbAnatomyParams = { side, ...limbTone };
    const armRings = upperArmRings(anat, props.upperArmR, props.forearmR, uLen);
    const foreRings = forearmRings(anat, props.forearmR, fLen);
    const armSegs = (mode: 'skin' | 'cloth', foreScale = 1): LimbReliefSegment[] => [
      { kind: 'upperArm', yTop: 0, len: uLen, R: props.upperArmR, mode },
      { kind: 'forearm', yTop: -uLen, len: fLen, R: props.forearmR, mode, scale: foreScale },
    ];
    // Deltoides y manga (forma propia de la prenda)
    const sleeveRings: LoftRing[] = [
      { y: -uLen * shortRatio, rx: props.upperArmR * 1.08, rz: props.upperArmR * 1.06, planarity: 0.88 },
      { y: -uLen * 0.48, rx: props.upperArmR * 1.12, rz: props.upperArmR * 1.1, planarity: 0.86 },
      { y: -uLen * 0.16, rx: props.upperArmR * 1.15, rz: props.upperArmR * 1.12, planarity: 0.86 },
      // r6: misma cúpula que la piel del deltoides (arco lateral, tope bajo y metido bajo el hombro del tronco) + holgura
      { y: -0.012, rx: props.upperArmR * 1.1, rz: props.upperArmR * 1.06, offsetX: side * props.upperArmR * 0.02, planarity: 0.88 },
      { y: 0.009, rx: props.upperArmR * 0.99, rz: props.upperArmR * 0.98, offsetX: -side * props.upperArmR * 0.08, planarity: 0.9 },
      { y: 0.02, rx: props.upperArmR * 0.83, rz: props.upperArmR * 0.83, offsetX: -side * props.upperArmR * 0.2, planarity: 0.93 },
      { y: 0.028, rx: props.upperArmR * 0.56, rz: props.upperArmR * 0.56, offsetX: -side * props.upperArmR * 0.32, planarity: 0.96 },
      { y: 0.033, rx: props.upperArmR * 0.18, rz: props.upperArmR * 0.18, offsetX: -side * props.upperArmR * 0.38, planarity: 1 },
    ];

    if (sleeveLength === 'long') {
      // Manga larga continua del hombro a la muñeca (antes: manga + antebrazo + esfera de codo).
      const longRings = joinChainRings(sleeveRings, hugRings(foreRings, 1.12, 0.85), -uLen, fLen * 0.1);
      const g = trackGeo(loft(longRings, limbRadial));
      limbReliefChain(g, side, armSegs('cloth', 0.6));
      armPart(g, topMat, 'torso');
    } else {
      if (shortRatio > 0.05) {
        const sleeveGeo = trackGeo(loft(sleeveRings, 10));
        // La manga sigue al deltoides/bíceps (misma masa que la piel → la holgura se conserva y el brazo no la atraviesa)
        limbRelief(sleeveGeo, 'upperArm', side, uLen, props.upperArmR, upperMat === skinMat ? 'skin' : 'cloth');
        armPart(sleeveGeo, upperMat, 'torso');
      }
      // Rolled sleeve cuff (Elena's purple rolled cuffs & Daniel's cuffed green tee!)
      if (sleeveLength === 'rolled' || sleeveLength === 'short') {
        const cuffGeo = trackGeo(
          loft(
            [
              { y: -uLen * shortRatio - 0.018, rx: props.upperArmR * 1.24, rz: props.upperArmR * 1.21, planarity: 0.86 },
              { y: -uLen * shortRatio + 0.02, rx: props.upperArmR * 1.22, rz: props.upperArmR * 1.19, planarity: 0.86 },
            ],
            10
          )
        );
        armPart(cuffGeo, topDarkMat, 'torso');
      }
      // Brazo descubierto CONTINUO (deltoides/bíceps/tríceps → codo → antebrazo → muñeca), que entra en la palma:
      // sin tapas ni esferas en codo y muñeca. Bajo la manga, solo la parte descubierta (solape oculto bajo el puño).
      // La palma es la continuación de la misma piel (muñeca anatómica = mezcla del antebrazo y la palma): sin
      // «pulsera» ni la línea dentada de dos superficies que se cruzaban casi tangentes.
      const hs = props.handScale;
      const palm = handPalmRings(side, hs);
      const palmTop = palm[palm.length - 1]!;
      const foreToWrist = foreRings.map((r, i) =>
        i === 0 ? { ...r, rx: r.rx + (palmTop.rx * 1.02 - r.rx) * 0.7, rz: r.rz + (palmTop.rz * 1.02 - r.rz) * 0.7 } : r
      );
      const armSkin = joinChainRings(joinChainRings(armRings, foreToWrist, -uLen, fLen * 0.1), palm, -uLen - fLen);
      const bareTop = shortRatio <= 0.05 ? armSkin[armSkin.length - 1]!.y : -uLen * shortRatio + 0.02;
      const g = trackGeo(loft(sliceLoftRings(armSkin, armSkin[0]!.y, bareTop), limbRadial));
      limbReliefChain(g, side, armSegs('skin'));
      if (torsoSkinVisible && lod < 2 && shortRatio <= 0.05) {
        // El deltoides se funde con el hombro del tronco (unión suave), solo en su cúpula
        filletAgainst(g, torsoSdf, { k: filletK, offset: shoulderPos(side), mask: (_x, y) => THREE.MathUtils.smoothstep(y, -0.06, -0.015) });
        averageCoincidentNormals(g);
      }
      armPart(g, skinMat, 'hands');
    }

    // Wristwatch on Left wrist with distinct rectangular bezel face (Elena reference callout!)
    if (side > 0 && activeOutfit.accessories.watch) {
      const wMat = makeMat({ color: activeOutfit.accessories.watchColor, roughness: 0.38, metalness: 0.34 });
      const watchBand = new THREE.Mesh(
        trackGeo(
          loft(
            [
              { y: -fLen * 0.90, rx: props.forearmR * 0.96, rz: props.forearmR * 0.92 },
              { y: -fLen * 0.76, rx: props.forearmR * 0.96, rz: props.forearmR * 0.92 },
            ],
            10
          )
        ),
        wMat
      );
      tagRegion(watchBand, 'accessories');
      elbow.add(watchBand);

      const watchFace = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(props.forearmR * 0.44, fLen * 0.16, props.forearmR * 0.88)),
        makeMat({ color: '#222731', roughness: 0.22, metalness: 0.55 })
      );
      watchFace.position.set(props.forearmR * 0.84, -fLen * 0.83, 0);
      tagRegion(watchFace, 'accessories');
      elbow.add(watchFace);
    }

    const hand = buildArticulatedHumanHand({
      side,
      handScale: props.handScale,
      // Brazo descubierto: la palma va en la piel continua; con manga larga la mano conserva su palma
      palm: sleeveLength === 'long',
      skinMat,
      castShadow,
      lod,
    });
    wrist.add(hand.root);

    return { shoulder, elbow, wrist, hand };
  };

  const leftArm = buildArmSide(1);
  const rightArm = buildArmSide(-1);

  // ── 6. LEGS, CARGO POCKETS, ROLLED CUFFS & GROUNDED FOOTWEAR ──────────────
  // HP2.3: cobertura de la prenda inferior desde la máscara de vestuario (short de correr, bermuda, falda, leggings).
  const isShorts = wardrobeMask.thighCover < 0.999;
  const hugLegs = wardrobeMask.hugLegs && !isShorts;
  const isCargo = activeOutfit.bottomStyle === 'pantalon_cargo' && !wardrobeMask.isDress;

  // HBD 4.1 r6: pies descalzos con la opción «Descalzo» y en el modo maniquí (sin ropa: tampoco calzado).
  const barefoot = mannequin || activeOutfit.footwearStyle === 'descalzo';
  const footFatF = regionalFat(bodyShape, isFem, facialAge.childness, facialAge.seniority).calves;
  const footFatK = Math.max(0, Math.min(1, 0.3 + 0.55 * footFatF));
  const buildLegSide = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.name = side > 0 ? 'Hip_L' : 'Hip_R';
    hip.position.set(side * props.legColX, 0, 0);
    pelvis.add(hip);

    const tLen = props.thighLength;
    const thighMat = wardrobeMask.hideThighsWithSkirt ? skinMat : bottomMat;
    const thighRadiusScale = isCargo ? 1.14 : 1.06;
    const anat: LimbAnatomyParams = { side, ...limbTone };
    // HBD 4.1 r2: el polo inferior del glúteo lo pone `displaceLegSoftTissue` en cada malla del muslo (addLegPart).
    const tRings = thighRings(anat, props.thighR, props.calfR, tLen, isFem);
    const sLen = props.shinLength;
    const sRings = shinRings(anat, props.calfR, sLen);
    // Articulaciones de la cadena (antes de las mallas: la piel continua de la pierna se enlaza a cadera, rodilla y
    // tobillo).
    const knee = new THREE.Group();
    knee.name = side > 0 ? 'Knee_L' : 'Knee_R';
    knee.position.set(0, -tLen, 0);
    hip.add(knee);
    const ankle = new THREE.Group();
    ankle.name = side > 0 ? 'Ankle_L' : 'Ankle_R';
    ankle.position.set(0, -sLen, 0);
    knee.add(ankle);
    // Cadena de la pierna: rodilla con franja ancha (pliegue suave al sentarse/correr), tobillo corto, y la ingle /
    // cadera conserva algo de la pelvis (la parte alta del muslo no se despega del tronco al flexionar la cadera).
    const legChain: LimbSkinChain = {
      root: hip,
      parent: { bone: pelvis, y: torsoAnat.crotchY + pelvisH * 0.05, blend: pelvisH * 0.3, max: 0.3 },
      joints: [
        { bone: knee, y: -tLen, blend: props.calfR * 1.2 },
        { bone: ankle, y: -tLen - sLen, blend: props.calfR * 0.55 },
      ],
    };
    const legSegs = (mode: 'skin' | 'cloth', thighScale = 1, shinScale = 1): LimbReliefSegment[] => [
      { kind: 'thigh', yTop: 0, len: tLen, R: props.thighR, mode, scale: thighScale },
      { kind: 'shin', yTop: -tLen, len: sLen, R: props.calfR, mode, scale: shinScale },
    ];
    const addLegPart = (
      rings: LoftRing[],
      mat: THREE.Material,
      segsR: LimbReliefSegment[],
      radial = legRadial,
      post?: (geo: THREE.BufferGeometry) => void
    ) => {
      const geo = trackGeo(loft(rings, radial));
      limbReliefChain(geo, side, segsR);
      // Glúteo continuo tronco→muslo: misma deformación que el tronco y la prenda inferior (sin escalón ni «bola»)
      displaceLegSoftTissue(geo, torsoAnat, side * props.legColX, mat === skinMat ? skinSoft : lowerSoft);
      post?.(geo);
      skinLimbGeometry(geo, legChain);
      const m = skinBinder.mesh(geo, mat, legChain);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      tagRegion(m, 'legs');
      return m;
    };
    const thighTop = tRings[tRings.length - 1]!.y;
    // HP2.3: la parte alta de la pernera se ensancha (hacia fuera, sin tocar la entrepierna) hasta el contorno de la
    // cadera en la entrepierna: la prenda pasa de la cadera al muslo sin escalón ni «borde de pañal».
    const crotchRing = torsoAnat.rings[0]!;
    const pelvisEase = wardrobeMask.hideThighsWithSkirt ? 0.97 : lowerLayer.ease;
    const meetPelvis = (rings0: LoftRing[]): LoftRing[] => {
      // Anillos densos en la zona de unión (los del muslo están espaciados ≈8 cm: la unión caía entre dos anillos)
      const z0 = torsoAnat.crotchY - pelvisH * 0.5;
      const yTop = rings0[rings0.length - 1]!.y;
      const rings =
        yTop > z0 + 0.01
          ? [...rings0.filter((r) => r.y < z0 - 1e-4), ...densifyRings(sliceLoftRings(rings0, Math.max(z0, rings0[0]!.y), yTop), pelvisH * 0.1)]
          : rings0;
      return rings.map((r) => {
        const t = THREE.MathUtils.smoothstep(r.y, torsoAnat.crotchY - pelvisH * 0.4, torsoAnat.crotchY);
        if (t <= 0) return r;
        const out = { ...r };
        const outer = props.legColX + side * (r.offsetX ?? 0) + r.rx;
        const dx = crotchRing.rx * pelvisEase * 0.995 - outer;
        if (dx > 0) {
          out.rx = r.rx + dx * t * 0.5;
          out.offsetX = (r.offsetX ?? 0) + side * dx * t * 0.5;
        }
        // Por delante también.
        const zf = crotchRing.rz * (crotchRing.frontScale ?? 1) * pelvisEase * 0.995;
        const curF = r.rz * (r.frontScale ?? 1);
        if (zf > curF) out.frontScale = (curF + (zf - curF) * t) / r.rz;
        // HBD 4.1 r2: y por detrás: el polo inferior del glúteo sigue en el muslo (displaceLegSoftTissue), así que la
        // pernera continúa la parte trasera de la pelvis a la altura del muslo (antes un escalón de ≈1 cm marcaba una
        // raya horizontal bajo los glúteos).
        // Bajo la entrepierna la pernera queda 1 % por FUERA (el borde de la prenda de la pelvis se mete en ella: sin
        // arista ni raya) y por encima 1.5 % por dentro (queda oculta bajo la prenda de la pelvis).
        const zb = -ringSurfacePoint(crotchRing, ringThetaForX(crotchRing, props.legColX, false))[1] * pelvisEase * (r.y > torsoAnat.crotchY ? 0.985 : 1.01);
        const curB = r.rz * (r.backScale ?? 1) - (r.offsetZ ?? 0);
        if (zb > curB) out.backScale = (curB + (zb - curB) * t + (r.offsetZ ?? 0)) / r.rz;
        return out;
      });
    };
    // Pierna desnuda: la piel entra en el pie. Con sandalias se abre hasta el empeine (sin tapa ni «calcetín» en el
    // tobillo); dentro de un zapato solo baja un poco (sin asomar por el cuello del calzado).
    const ankleY = -tLen - sLen;
    const sandal = activeOutfit.footwearStyle === 'sandalias';
    // HBD 4.1 r6: pie descalzo anatómico (opción «Descalzo» y modo maniquí): la piel de la pierna termina DENTRO del
    // tobillo del pie (humanFootAnatomy) y el pie se funde con ella.
    const ankleRing = sRings.reduce((a, r) => (r.y < a.y ? r : a), sRings[0]!);
    const ankleFs = ankleRing.frontScale ?? 1;
    const ankleBs = ankleRing.backScale ?? 1;
    const ankleSection = {
      rx: ankleRing.rx,
      rz: (ankleRing.rz * (ankleFs + ankleBs)) / 2,
      offsetX: ankleRing.offsetX ?? 0,
      offsetZ: (ankleRing.offsetZ ?? 0) + (ankleRing.rz * (ankleFs - ankleBs)) / 2,
    };
    const bareFootParams = {
      footLength: props.footLength,
      footWidth: props.footWidth,
      footHeight: props.footHeight,
      side,
      lod,
      fat: footFatK,
      ankle: ankleSection,
    } as const;
    // r6: el pie descalzo es la continuación de la piel de la pierna (humanFootAnatomy): anillos bajo el tobillo y
    // forma de pie (huella, arco, maléolos, Aquiles) en la misma malla — sin cruce de mallas en el tobillo.
    const sockRings = barefoot ? bareFootSockRings(bareFootParams).map((r) => ({ ...r, y: r.y + ankleY })) : [];
    const shapeFoot = barefoot ? (geo: THREE.BufferGeometry) => shapeBareFootSock(geo, bareFootParams, ankleY) : undefined;
    const intoFoot = (rings: LoftRing[]) =>
      barefoot
        ? [...sockRings, ...rings.filter((r) => r.y > ankleY - 1e-4)]
        : sandal
        ? extendRingsTo(rings, ankleY - props.footHeight * 0.12, {
            rx: props.footWidth * 0.36,
            rz: props.footLength * 0.3,
            offsetZ: props.footLength * 0.04,
            planarity: 0.88,
          })
        : extendRingsTo(rings, ankleY - props.footHeight * 0.3, { rx: props.calfR * 0.56, rz: props.calfR * 0.58, planarity: 0.88 });
    const shinPantEnd = isShorts ? 0 : hugLegs ? sLen * wardrobeMask.shinCover : activeOutfit.bottomCuffed ? sLen * 0.8 : sLen * 0.96;
    const bareShin = shinPantEnd < sLen * 0.92;
    // Los anillos de la pierna a menos de este tramo bajo la rodilla se descartan al unir: la subdivisión interpola
    // la rodilla (un anillo más estrecho 2 cm debajo marcaba una línea, como una costura).
    const kneeGap = sLen * 0.12;
    const shinTop = sRings[sRings.length - 1]!.y;

    if (!isShorts && !hugLegs) {
      // Pantalón: la tela no marca músculos (silueta recta de siempre), continua de la cadera al bajo (sin esfera en
      // la rodilla).
      const pantRings: LoftRing[] = [
        { y: -tLen, rx: props.calfR * 1.12 * thighRadiusScale, rz: props.calfR * 1.12 * thighRadiusScale },
        { y: -tLen * 0.45, rx: props.thighR * thighRadiusScale, rz: props.thighR * thighRadiusScale },
        { y: torsoAnat.crotchY - pelvisH * 0.4, rx: props.thighR * 0.99 * thighRadiusScale, rz: props.thighR * 0.99 * thighRadiusScale },
        { y: 0.012, rx: props.thighR * 0.98 * thighRadiusScale, rz: props.thighR * 0.98 * thighRadiusScale },
      ];
      const shinPantRings: LoftRing[] = [
        { y: -shinPantEnd, rx: props.calfR * (isCargo ? 1.04 : 0.92), rz: props.calfR * (isCargo ? 1.04 : 0.92) },
        { y: -shinPantEnd * 0.45, rx: props.calfR * (isCargo ? 1.15 : 1.04), rz: props.calfR * (isCargo ? 1.15 : 1.04) },
        { y: 0.015, rx: props.calfR * 1.14 * thighRadiusScale, rz: props.calfR * 1.14 * thighRadiusScale },
      ];
      // HBD 4.1: el pantalón suelto insinúa algo del volumen muscular (sin marcar surcos)
      if (thighMat === bottomMat) {
        addLegPart(joinChainRings(meetPelvis(pantRings), shinPantRings, -tLen, kneeGap), bottomMat, legSegs('cloth', 0.35, 0));
      } else {
        // Falda larga: muslo de piel bajo la falda y tramo inferior de tela (materiales distintos → dos mallas).
        addLegPart(pantRings, thighMat, legSegs('skin', 0.35, 0));
        addLegPart(shinPantRings.map((r) => ({ ...r, y: r.y - tLen })), bottomMat, []);
      }
      if (activeOutfit.bottomCuffed) {
        addLegPart(
          [
            { y: -tLen - shinPantEnd - 0.025, rx: props.calfR * 1.16, rz: props.calfR * 1.16 },
            { y: -tLen - shinPantEnd + 0.025, rx: props.calfR * 1.14, rz: props.calfR * 1.14 },
          ],
          bottomDarkMat,
          [],
          segs
        );
      }
    } else if (hugLegs) {
      // Leggings: la licra sigue cuádriceps, vasto medial, isquiotibiales y gemelos, continua hasta su bajo.
      const shinHug = hugRings(sliceLoftRings(sRings, -shinPantEnd, shinTop), 1.03, 0.3);
      addLegPart(joinChainRings(meetPelvis(hugRings(tRings, 1.025, 0.3)), shinHug, -tLen, kneeGap), bottomMat, legSegs('cloth'));
    } else {
      // HP2.3: pierna descubierta anatómica + pernera del short solo en la parte cubierta.
      const cover = wardrobeMask.thighCover;
      // La pernera siempre termina por debajo de la entrepierna (si no, el muslo atravesaba el fondo de la prenda).
      const coverY = cover > 0.01 ? Math.min(-tLen * cover, torsoAnat.crotchY - pelvisH * 0.12) : -tLen * cover;
      if (cover > 0.01) {
        // Ropa interior (salvo el short de los niños): pernera ceñida, sin vuelo.
        const snug = activeOutfit.bottomStyle === 'ropa_interior' && wardrobeMask.underwearKind !== 'nino';
        // La pernera ceñida termina dentro de la cadera (por encima de la entrepierna asomaba por los costados).
        const coverTop = snug ? Math.min(thighTop, torsoAnat.crotchY + pelvisH * 0.1) : thighTop;
        const leg = meetPelvis(hugRings(sliceLoftRings(tRings, coverY, coverTop), snug ? 1.045 : cover < 0.5 ? 1.13 : 1.1, snug ? 0.15 : 0.9));
        // Dobladillo con algo de vuelo (la tela no se pega a la pierna).
        if (!snug) leg[0] = { ...leg[0]!, rx: leg[0]!.rx * 1.05, rz: leg[0]!.rz * 1.05 };
        addLegPart(leg, bottomMat, legSegs('cloth'));
      }
    }

    // Maniquí: la pierna nace del borde inferior del tronco (topología de pantalón): sin cruce de mallas en la cadera
    // ni tapa en la entrepierna.
    if (mannequin && mannequinJunction && mannequinTorsoGeo && mannequinSoft) {
      const J = mannequinJunction;
      const soft = mannequinSoft;
      const transition = pelvisH * 0.45;
      const { geo } = buildBifurcatedLegGeometry({
        junction: J,
        side,
        hipX: side * props.legColX,
        legRings: intoFoot(joinChainRings(tRings, sRings, -tLen, kneeGap)),
        transition,
        rowStep: lod === 0 ? 0.011 : lod === 1 ? 0.016 : 0.03,
        innerCount: Math.round(bodyRadial * 0.25),
        displace: (x, y, z, out) => softDisplacementAt(torsoAnat, x, y, z, soft, out),
      });
      trackGeo(geo);
      // r6: la pierna bifurcada queda abierta abajo: con pie descalzo se cierra la planta.
      if (barefoot) capSockSole(geo);
      // Relieve muscular de la pierna, desvanecido hacia la unión (el borde coincide exacto con el tronco)
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const before = Float32Array.from(pos.array as Float32Array);
      limbReliefChain(geo, side, legSegs('skin'));
      for (let i = 0; i < pos.count; i++) {
        const k = 1 - THREE.MathUtils.smoothstep(J.y - pos.getY(i), 0, transition);
        if (k > 0) pos.setXYZ(i, pos.getX(i) + (before[i * 3]! - pos.getX(i)) * k, pos.getY(i) + (before[i * 3 + 1]! - pos.getY(i)) * k, pos.getZ(i) + (before[i * 3 + 2]! - pos.getZ(i)) * k);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      shapeFoot?.(geo);
      averageJunctionNormals(mannequinTorsoGeo, geo, J.segs, side);
      // Pesos: la cadena de la pierna, con el borde de la unión fijo a la pelvis (como el tronco) y soltándose al bajar
      const lockLen = pelvisH * 0.6;
      const sIdx = new Uint16Array(pos.count * 4);
      const sW = new Float32Array(pos.count * 4);
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const lock = 1 - THREE.MathUtils.smoothstep(J.y - y, 0, lockLen);
        const acc = new Map<number, number>();
        for (const [b, w] of chainWeightsAt(legChain, y)) acc.set(b, (acc.get(b) ?? 0) + w * (1 - lock));
        acc.set(0, (acc.get(0) ?? 0) + lock);
        [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4).forEach(([b, w], k) => {
          sIdx[i * 4 + k] = b;
          sW[i * 4 + k] = w;
        });
      }
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sIdx, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sW, 4));
      const m = skinBinder.mesh(geo, skinMat, legChain);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      tagRegion(m, 'legs');
    }
    // Piel desnuda continua: muslo descubierto (short/falda) → rodilla → pierna → pie, sin tapas ni esferas.
    if (!mannequin) {
      const thighBare = isShorts;
      const legSkin = thighBare
        ? joinChainRings(mannequin ? meetPelvis(tRings) : tRings, sRings, -tLen, kneeGap)
        : sRings.map((r) => ({ ...r, y: r.y - tLen }));
      if (thighBare || bareShin || barefoot) {
        const cover = wardrobeMask.thighCover;
        const coverY = cover > 0.01 ? Math.min(-tLen * cover, torsoAnat.crotchY - pelvisH * 0.12) : -tLen * cover;
        const top = thighBare
          ? cover > 0.01
            ? coverY + 0.006
            : thighTop
          : shinPantEnd > 0.01
            ? -tLen - shinPantEnd + 0.02
            : -tLen + shinTop;
        const rings = intoFoot(legSkin);
        addLegPart(sliceLoftRings(rings, rings[0]!.y, top), skinMat, legSegs('skin'), lod === 2 ? 12 : legRadial, shapeFoot);
      }
    }

    // Prominent 3D Cargo Side Pockets + Top Flap (ELENA SIGNATURE!)
    if (isCargo && lod < 2) {
      const pocket = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.032, tLen * 0.38, props.thighR * 1.24)),
        bottomDarkMat
      );
      pocket.position.set(side * props.thighR * 1.18, -tLen * 0.56, 0.006);
      pocket.castShadow = castShadow;
      tagRegion(pocket, 'legs');
      hip.add(pocket);

      const pocketFlap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.036, tLen * 0.095, props.thighR * 1.28)),
        bottomMat
      );
      pocketFlap.position.set(side * props.thighR * 1.20, -tLen * 0.39, 0.006);
      pocketFlap.castShadow = castShadow;
      tagRegion(pocketFlap, 'legs');
      hip.add(pocketFlap);
    }


    // Footwear sits with sole bottom at y = -props.footHeight in ankle space => y = 0 in world space!
    const footwear = buildStylizedFootwearGroup({
      style: barefoot ? 'descalzo' : activeOutfit.footwearStyle,
      footWidth: props.footWidth,
      footLength: props.footLength,
      footHeight: props.footHeight,
      upperMat: shoeMat,
      soleMat,
      accentMat: shoeAccentMat,
      skinMat,
      castShadow,
      lod,
      side,
      footFat: footFatK,
    });
    footwear.position.set(0, -props.footHeight, 0);
    tagRegion(footwear, 'footwear');
    ankle.add(footwear);

    return { hip, knee, ankle };
  };

  const leftLeg = buildLegSide(1);
  const rightLeg = buildLegSide(-1);

  // ── 6B. REUSABLE ANCHOR SOCKETS (hand_r, hand_l, head, back, waist, chest) ──
  const socketParentMap: Record<string, THREE.Object3D> = {
    wristR: rightArm.hand.graspAnchor,
    wristL: leftArm.hand.graspAnchor,
    head,
    spine,
    pelvis,
    chest,
  };
  const sockets = {} as Record<HumanSocketId, THREE.Group>;
  for (const spec of HUMAN_SOCKET_SPECS) {
    const sg = new THREE.Group();
    sg.name = spec.nodeName;
    if (spec.id === 'hand_r' || spec.id === 'hand_l') {
      sg.position.set(0, 0, 0);
    } else if (spec.id === 'back') {
      sg.position.set(0, props.torsoH * 0.56, -props.chestD * 0.62);
    } else if (spec.id === 'waist') {
      sg.position.set(-props.pelvisW * 0.52, pelvisH * 0.34, 0.02);
    } else if (spec.id === 'chest') {
      sg.position.set(0, props.torsoH * 0.14, props.chestD * 0.56);
    } else if (spec.id === 'head') {
      sg.position.set(0, props.headH * 0.48, 0);
    }
    sg.rotation.set(spec.localRotation[0], spec.localRotation[1], spec.localRotation[2]);
    const parent = socketParentMap[spec.parentJoint] ?? spine;
    parent.add(sg);
    sockets[spec.id] = sg;
  }

  // ── 7. SKELETON VISUALIZATION OVERLAY (Preview Studio Skeleton Mode) ──────
  const skeletonOverlay = new THREE.Group();
  skeletonOverlay.name = 'SkeletonOverlay';
  skeletonOverlay.visible = false;
  const boneMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', depthTest: false });
  const jointMat = new THREE.MeshBasicMaterial({ color: '#f97316', depthTest: false });
  disposableMats.push(boneMat, jointMat);
  const jointGeo = trackGeo(new THREE.SphereGeometry(0.02, 8, 6));
  const addBoneMarker = (parent: THREE.Object3D, endOffset?: [number, number, number]) => {
    const j = new THREE.Mesh(jointGeo, jointMat);
    j.renderOrder = 20;
    parent.add(j);
    if (endOffset) {
      const len = Math.hypot(endOffset[0], endOffset[1], endOffset[2]);
      if (len > 0.01) {
        const b = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.007, 0.007, len, 6)), boneMat);
        b.position.set(endOffset[0] * 0.5, endOffset[1] * 0.5, endOffset[2] * 0.5);
        b.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          new THREE.Vector3(endOffset[0], endOffset[1], endOffset[2]).normalize()
        );
        b.renderOrder = 19;
        parent.add(b);
      }
    }
  };
  const skelContainer = new THREE.Group();
  skelContainer.visible = false;
  pelvis.add(skelContainer);
  addBoneMarker(skelContainer, [0, props.torsoH * 0.9, 0]);
  root.add(skeletonOverlay);

  // ── HP2.3: FÍSICA DE TEJIDO BLANDO ─────────────────────────────────────────
  // Resortes por región excitados por el movimiento del pecho/pelvis; las mallas con pesos `softW` usan clones de su
  // material parcheados (los originales siguen sin parche: las mallas sin `softW` no leen el atributo).
  const softParams = softTissueParams(bodyShape, anat.amounts, upperLayer?.support ?? 0);
  // r6: los pliegues por postura (`softFold`) también necesitan el parche aunque no haya resortes (cuerpos sin física).
  const hasPostureFolds = softMeshes.some((m) => {
    const a = m.geometry.attributes.softFold as THREE.BufferAttribute | undefined;
    if (!a) return false;
    for (let i = 0; i < a.array.length; i++) if (Math.abs(a.array[i]!) > 1e-5) return true;
    return false;
  });
  const softTissue: SoftTissueRig | null =
    softParams.bust || softParams.belly || softParams.glute || hasPostureFolds ? createSoftTissueRig(softParams, { upper: chest, lower: pelvis }) : null;
  if (softTissue) {
    // Mallas con `softW` sin `softFold` (pierna bifurcada del maniquí): atributo a cero, no el valor genérico del GPU
    for (const m of softMeshes) {
      if (!m.geometry.attributes.softFold) m.geometry.setAttribute('softFold', new THREE.BufferAttribute(new Float32Array(m.geometry.attributes.position!.count * 3), 3));
    }
    const clones = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    const step = () => softTissue.update(lastEvalTimeSec);
    for (const m of softMeshes) {
      const src = m.material as THREE.MeshStandardMaterial;
      let c = clones.get(src);
      if (!c) {
        c = src.clone();
        softTissue.patchMaterial(c);
        disposableMats.push(c);
        allPbrMaterials.push(c);
        clones.set(src, c);
      }
      m.material = c;
      m.onBeforeRender = step;
    }
  }

  // Count real triangles for diagnostics / model card
  let triangleCount = 0;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      const idx = mesh.geometry.index;
      triangleCount += idx
        ? Math.floor(idx.count / 3)
        : Math.floor((mesh.geometry.attributes.position?.count ?? 0) / 3);
    }
  });

  // ── 8. MODULAR WARDROBE CONTROLLER (Compat with Vestidor & Historical/Urban) ──
  const legacyConfig: CharacterConfig = humanProfileToLegacyCharacterConfig(profile);
  const wardrobe = createWardrobeRigController({
    rigKind: 'custom',
    proportions: {
      totalHeight: props.totalHeight,
      footHeight: props.footHeight,
      footHalfH: props.footHeight * 0.5,
      legLength: props.legLength,
      hipY: props.hipY,
      torsoH: props.torsoH,
      torsoW: props.chestW,
      torsoD: props.chestD,
      chestW: props.chestW,
      chestD: props.chestD,
      waistW: props.waistW,
      pelvisW: props.pelvisW,
      pelvisD: props.pelvisD,
      shoulderHalfW: props.shoulderHalfW,
      shoulderY: props.shoulderY,
      neckH: props.neckH,
      headY: props.headY,
      headW: props.headW,
      headH: props.headH,
      headD: props.headD,
      legColX: props.legColX,
      thighW: props.thighR * 2,
      shinW: props.calfR * 2,
      upperArmLen: props.upperArmLen,
      forearmLen: props.forearmLen,
      armThickness: props.upperArmR * 2,
      handRadius: 0.044 * props.handScale,
      strideLength: props.legLength * 0.48,
      stepLift: props.legLength * 0.12,
      gaitFreq: 2.0,
      postureTilt: 0,
      sitDrop: props.legLength * 0.44,
      isChildScale: props.isChildScale,
      isOlderPosture: props.isOlderPosture,
    },
    anchors: {
      head,
      torso: spine,
      pelvis,
      armL: leftArm.shoulder,
      armR: rightArm.shoulder,
      forearmL: leftArm.elbow,
      forearmR: rightArm.elbow,
      upperLegL: leftLeg.hip,
      upperLegR: rightLeg.hip,
      lowerLegL: leftLeg.knee,
      lowerLegR: rightLeg.knee,
      footL: leftLeg.ankle,
      footR: rightLeg.ankle,
      handL: leftArm.wrist,
      handR: rightArm.wrist,
    },
    initialOutline: options?.outline ?? false,
    castShadow,
  });

  const locoProps: HumanProportions = {
    heightMeters: props.totalHeight,
    hipY: props.hipY,
    hipHalfWidth: props.legColX,
    thighLength: props.thighLength,
    shinLength: props.shinLength,
    footHeight: props.footHeight * 0.5,
    footLength: props.footLength,
    shoulderHalfWidth: props.shoulderHalfW,
    armLength: props.upperArmLen + props.forearmLen,
    ageGroup: props.isChildScale ? 'child' : props.isOlderPosture ? 'elder' : 'adult',
    seedOffset: computeCharacterSeedOffset(profile.identity.id || profile.identity.name || 'human'),
  };

  // ── 9. 10-LAYER PERFORMANCE, BIOMECHANICAL GAIT, TRANSITIONS, IK & EXPRESSIONS ──
  let activePerf: HumanPerformanceConfig = structuredClone(profile.performance);
  let activeHistoricalAction: HistoricalAnimationId | null = null;
  let historicalStartSec = 0;
  let activeUrbanPerf: UrbanPerformanceInput | null = null;
  let activeUniversalFace: UniversalFacialState | null = null;
  let leftArmIKTarget: Vec3Tuple | null = null;
  let rightArmIKTarget: Vec3Tuple | null = null;
  const charSeed = computeCharacterSeedOffset(profile.identity.id);

  // Smooth transition state (automatically bypassed on deterministic scrub / snapImmediate)
  let transitionFromSnap: HumanRigPoseSnapshot | null = null;
  let transitionStartTimeSec: number | null = null;
  let lastEvalTimeSec = 0;

  const jointMap: Record<HumanJointId, THREE.Group> = {
    pelvis,
    spine,
    chest,
    neck,
    head,
    shoulderL: leftArm.shoulder,
    elbowL: leftArm.elbow,
    wristL: leftArm.wrist,
    shoulderR: rightArm.shoulder,
    elbowR: rightArm.elbow,
    wristR: rightArm.wrist,
    hipL: leftLeg.hip,
    kneeL: leftLeg.knee,
    ankleL: leftLeg.ankle,
    hipR: rightLeg.hip,
    kneeR: rightLeg.knee,
    ankleR: rightLeg.ankle,
  };

  const capturePoseSnapshot = (): HumanRigPoseSnapshot => {
    const snap = createNeutralPoseSnapshot(props.hipY);
    snap.pelvisPos = [pelvis.position.x, pelvis.position.y, pelvis.position.z];
    for (const key of Object.keys(jointMap) as HumanJointId[]) {
      const g = jointMap[key];
      snap.joints[key] = [g.rotation.x, g.rotation.y, g.rotation.z];
    }
    return snap;
  };

  const writePoseSnapshotToRig = (snap: HumanRigPoseSnapshot) => {
    pelvis.position.set(snap.pelvisPos[0], snap.pelvisPos[1], snap.pelvisPos[2]);
    for (const key of Object.keys(jointMap) as HumanJointId[]) {
      const r = snap.joints[key];
      jointMap[key].rotation.set(r[0], r[1], r[2]);
    }
  };

  // ── HP2.1: estado facial por cuadro (canales de actuación, mezclas y objetivo de mirada) ──
  let activeFaceChannels: HumanFaceChannels | null = null;
  let activeExpressionBlend: Partial<Record<HumanExpressionId, number>> | null = null;
  let activeVisemeBlend: readonly { id: HumanVisemeId; weight: number }[] | null = null;
  const activeGazeTarget = new THREE.Vector3();
  let hasGazeTarget = false;
  const headMorphs = headMesh.morphTargetInfluences ?? [];
  const eyeTargetLocal = new THREE.Vector3();

  const clearFrameFacialState = () => {
    activeExpressionBlend = null;
    activeVisemeBlend = null;
    activeFaceChannels = null;
    hasGazeTarget = false;
  };

  const applyExpressionsAndVisemes = (timeSec: number) => {
    const lw = activePerf.layerWeights;
    const persIntensity = profile.personality.enabled ? profile.personality.emotionalIntensity : 1.0;
    const microOn = activePerf.microexpressionsEnabled;
    const microT = timeSec * Math.max(0.25, activePerf.microexpressionFrequency);
    const channels: HumanFaceChannels = { ...(activeFaceChannels ?? {}) };
    if (microOn && channels.blink === undefined) {
      channels.blink = evaluateNaturalBlink(microT, charSeed);
    }
    const solved = solveFaceRig({
      expressions: activeExpressionBlend ?? activePerf.expressions,
      expressionScale: lw.expression * persIntensity,
      viseme: { id: activePerf.viseme, strength: activePerf.visemeStrength },
      visemeBlend: activeVisemeBlend,
      visemeScale: lw.viseme,
      universal: activeUniversalFace,
      overrides: activePerf.facialOverrides,
      channels,
      restSmile: faceCfg.mouthCorners,
      neutralOpenness: profile.face.neutralOpenness,
    });

    // Morphs de la malla facial integrada + pivote mandibular (dientes inferiores y lengua).
    for (let i = 0; i < FACE_MORPH_NAMES.length; i++) {
      headMorphs[FACE_MORPH_INDEX[FACE_MORPH_NAMES[i]!]] = solved.morph[FACE_MORPH_NAMES[i]!];
    }
    jawPivot.rotation.x = solved.jaw * FACE_JAW_MAX_RAD;
    tongueMesh.position.set(
      tongueRestPos.x,
      tongueRestPos.y + solved.tongueLift * faceMouth.lipThickness * 0.95,
      tongueRestPos.z + solved.tongueOut * faceMouth.lipThickness * 1.8
    );
    tongueMesh.rotation.x = -solved.tongueLift * 0.32;

    // Mirada: actuación + sacadas naturales; con objetivo 3D cada ojo converge sobre el mismo punto.
    const sacc = microOn
      ? evaluateSaccades(microT, charSeed, 0.5 + 1.2 * activePerf.microexpressionIntensity)
      : { yawDeg: 0, pitchDeg: 0 };
    const baseYaw = THREE.MathUtils.degToRad(activePerf.gazeYawDeg * lw.gaze + sacc.yawDeg);
    const basePitch = THREE.MathUtils.degToRad(activePerf.gazePitchDeg * lw.gaze + sacc.pitchDeg);
    if (hasGazeTarget) root.updateMatrixWorld(true);
    const curiousAsym = (activePerf.expressions.curiosidad ?? 0) * 0.42;

    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1; // 0 = ojo derecho del personaje (-X), 1 = izquierdo (+X)
      const gp = eyeRig.gazePivots[i]!;
      let yaw = baseYaw * 0.65;
      let pitch = basePitch * 0.55;
      if (hasGazeTarget && gp.parent) {
        eyeTargetLocal.copy(activeGazeTarget);
        gp.parent.worldToLocal(eyeTargetLocal);
        yaw = Math.atan2(eyeTargetLocal.x, eyeTargetLocal.z) + THREE.MathUtils.degToRad(sacc.yawDeg) * 0.65;
        pitch =
          Math.atan2(-eyeTargetLocal.y, Math.hypot(eyeTargetLocal.x, eyeTargetLocal.z)) +
          THREE.MathUtils.degToRad(sacc.pitchDeg) * 0.55;
      }
      yaw = THREE.MathUtils.clamp(yaw, -0.42, 0.42);
      pitch = THREE.MathUtils.clamp(pitch, -0.3, 0.3);
      gp.rotation.y = yaw;
      gp.rotation.x = pitch;

      // Párpados acoplados a la mirada vertical (al mirar abajo el párpado superior acompaña al ojo).
      const pitchCouple = THREE.MathUtils.clamp(pitch / 0.3, -1, 1);
      const eyeOpen = i === 0 ? solved.eyeOpenR : solved.eyeOpenL;
      const lowerLid = i === 0 ? solved.lowerLidR : solved.lowerLidL;
      // Apertura 1 (reposo) → el borde del párpado roza el iris (≈0.74 del recorrido); >1 → ojos muy abiertos.
      const lidOpen = Math.max(0, eyeOpen * eyesCfg.eyelidOpenness - pitchCouple * 0.2);
      const openVal = THREE.MathUtils.clamp(
        lidOpen <= 1 ? lidOpen * 0.74 : 0.74 + (lidOpen - 1) * 0.87,
        0,
        1.05
      );
      const uLid = eyeRig.upperLids[i]!;
      const lLid = eyeRig.lowerLids[i]!;
      uLid.rotation.x = 0.08 + (UPPER_LID_OPEN_RAD - 0.08) * openVal;
      // La línea de pestañas viaja con el borde del párpado (define la forma del ojo al entrecerrar/parpadear).
      eyeRig.lashArcs[i]!.rotation.x = uLid.rotation.x;
      const lowerOpen = Math.min(1, 0.66 + Math.max(0, openVal - 0.74) * 1.2 + pitchCouple * 0.08);
      lLid.rotation.x = THREE.MathUtils.lerp(0.04, LOWER_LID_OPEN_RAD, lowerOpen * (1 - lowerLid * 0.62));

      // Cejas pegadas a la frente: suben/bajan siguiendo la superficie.
      const brow = eyeRig.brows[i]!;
      const lift = (i === 0 ? solved.browLiftR : solved.browLiftL) + s * curiousAsym * 0.35;
      const tilt = (i === 0 ? solved.browTiltR : solved.browTiltL) + s * curiousAsym * 0.22;
      const by = browRestY[i]! + eyeRadius * (lift * 0.4 - solved.browFurrow * 0.22);
      brow.position.y = by;
      brow.position.z = faceBuild.frontSurfaceZ(brow.position.x, by) + browSurfaceOffset[i]!;
      brow.rotation.z = s * (tilt * 0.34 - solved.browFurrow * 0.24);
    }
  };

  const resetJointsToNeutral = () => {
    pelvis.position.set(0, props.hipY, 0);
    pelvis.rotation.set(0, 0, 0);
    spine.rotation.set(0, 0, 0);
    chest.rotation.set(0, 0, 0);
    neck.rotation.set(0, 0, 0);
    head.rotation.set(0, 0, 0);
    // Arms point along -Y: +Z rotates Left (+X) arm OUTWARD, -Z rotates Right (-X) arm OUTWARD!
    leftArm.shoulder.rotation.set(0.02, 0, 0.16);
    rightArm.shoulder.rotation.set(0.02, 0, -0.16);
    leftArm.elbow.rotation.set(-0.08, 0, -0.04);
    rightArm.elbow.rotation.set(-0.08, 0, 0.04);
    leftArm.wrist.rotation.set(0, 0, 0);
    rightArm.wrist.rotation.set(0, 0, 0);
    leftLeg.hip.rotation.set(0, 0, 0);
    rightLeg.hip.rotation.set(0, 0, 0);
    leftLeg.knee.rotation.set(0, 0, 0);
    rightLeg.knee.rotation.set(0, 0, 0);
    leftLeg.ankle.rotation.set(0, 0, 0);
    rightLeg.ankle.rotation.set(0, 0, 0);
  };

  // HBD 4.1: holgura de los brazos respecto al cuerpo vestido (se mide al final de la construcción, en pose neutra).
  let armClear: ArmClearance = { left: 0, right: 0 };
  const enforceArmClearance = () => {
    for (const [arm, side, min] of [
      [leftArm, 1, armClear.left],
      [rightArm, -1, armClear.right],
    ] as const) {
      if (min <= 0) continue;
      const r = arm.shoulder.rotation;
      const out = side * r.z;
      const v = clearedArmRoll(out, min, r.x, arm.elbow.rotation.x);
      if (v !== out) r.z = side * v;
    }
  };

  const applyArmIKLayer = () => {
    applyArmIKTargets();
    enforceArmClearance();
  };

  const applyArmIKTargets = () => {
    const lw = activePerf.layerWeights;
    if (lw.arms < 0.02) return;
    if (leftArmIKTarget) {
      const sol = solveTwoBoneArmIK({
        side: 1,
        shoulderPos: { x: props.shoulderHalfW * 0.94, y: props.shoulderY, z: 0 },
        targetPos: leftArmIKTarget,
        upperLen: props.upperArmLen,
        lowerLen: props.forearmLen,
      });
      leftArm.shoulder.rotation.set(sol.shoulderPitchX, sol.shoulderYawY, sol.shoulderRollZ);
      leftArm.elbow.rotation.set(sol.elbowFlexX, 0, 0);
    }
    if (rightArmIKTarget) {
      const sol = solveTwoBoneArmIK({
        side: -1,
        shoulderPos: { x: -props.shoulderHalfW * 0.94, y: props.shoulderY, z: 0 },
        targetPos: rightArmIKTarget,
        upperLen: props.upperArmLen,
        lowerLen: props.forearmLen,
      });
      rightArm.shoulder.rotation.set(sol.shoulderPitchX, sol.shoulderYawY, sol.shoulderRollZ);
      rightArm.elbow.rotation.set(sol.elbowFlexX, 0, 0);
    }
  };

  const applyPoseAndOffsets = (skipLegs = false): { upperL: boolean; upperR: boolean } => {
    const preset = HUMAN_POSE_PRESETS.find((p) => p.id === activePerf.posePreset);
    let upperL = false;
    let upperR = false;

    if (preset) {
      for (const [k, rot] of Object.entries(preset.joints)) {
        const key = k as HumanJointId;
        if (skipLegs && (key === 'hipL' || key === 'kneeL' || key === 'ankleL' || key === 'hipR' || key === 'kneeR' || key === 'ankleR')) {
          continue;
        }
        const j = jointMap[key];
        if (j) {
          j.rotation.set(rot[0], rot[1], rot[2]);
          if (key === 'shoulderL' || key === 'elbowL') upperL = true;
          if (key === 'shoulderR' || key === 'elbowR') upperR = true;
        }
      }
      if (!skipLegs && preset.id === 'sentado') {
        pelvis.position.y = props.hipY - props.thighLength * 0.72;
      }
    }

    for (const [k, rot] of Object.entries(activePerf.jointOffsets)) {
      const key = k as HumanJointId;
      const j = jointMap[key];
      if (j && rot) {
        j.rotation.x += rot[0];
        j.rotation.y += rot[1];
        j.rotation.z += rot[2];
        if (key === 'shoulderL' || key === 'elbowL') upperL = true;
        if (key === 'shoulderR' || key === 'elbowR') upperR = true;
      }
    }
    return { upperL, upperR };
  };

  const finalizeSmoothTransitionIfActive = (timeSec: number) => {
    const dur = activePerf.transition?.durationSec ?? 0.32;
    if (!transitionFromSnap || transitionStartTimeSec === null || dur <= 0.01) {
      transitionFromSnap = null;
      transitionStartTimeSec = null;
      return;
    }
    const elapsed = timeSec - transitionStartTimeSec;
    if (elapsed < 0 || elapsed >= dur) {
      transitionFromSnap = null;
      transitionStartTimeSec = null;
      return;
    }
    const targetSnap = capturePoseSnapshot();
    const blended = blendHumanPoseSnapshots(
      transitionFromSnap,
      targetSnap,
      elapsed / dur,
      activePerf.transition?.curve ?? 'ease_in_out'
    );
    writePoseSnapshotToRig(blended);
  };

  const updatePerformance = (timeSec: number, windStrength = 0.25) => {
    clearFrameFacialState();
    lastEvalTimeSec = timeSec;
    resetJointsToNeutral();
    const lw = activePerf.layerWeights;
    const pers = profile.personality;
    const postureBias = profile.body.basePosture + (pers.enabled ? pers.postureBias : 0);

    // Base upright / senior posture
    spine.rotation.x = ((props.isOlderPosture ? 0.14 : 0) - postureBias * 0.08 + activePerf.bodyLean) * lw.torso;

    // Layer 9: Breathing + subtle alive shoulder lift
    const breathRate = pers.enabled ? pers.breathingRate : 1.0;
    const breath = Math.sin(timeSec * 2.1 * breathRate + charSeed) * 0.018 * lw.breathing;
    spine.rotation.x += breath;
    chest.rotation.x += breath * 0.7;
    leftArm.shoulder.rotation.z += breath * 1.4;
    rightArm.shoulder.rotation.z -= breath * 1.4;

    const locoMeta =
      HUMAN_LOCOMOTION_MODES.find((m) => m.id === activePerf.locomotion) ?? HUMAN_LOCOMOTION_MODES[0]!;
    const isMoving = locoMeta.id !== 'reposo' && lw.locomotion > 0.01;

    // Apply upper-body pose & joint offsets cleanly (preserving legs for locomotion when walking!)
    const poseMask = applyPoseAndOffsets(isMoving);

    // Layer 1: Biomechanical Locomotion 2.0 (weight shift, counter-twist, grounded soles, non-destructive arms!)
    let velocityMag = 0;
    if (isMoving) {
      const speedMul = activePerf.locomotionSpeed * (pers.enabled ? pers.walkSpeedBias : 1);
      const gait = evaluateBiomechanicalLocomotion({
        mode: locoMeta.id,
        timeSec,
        props,
        speedMul,
        strideScale: activePerf.strideScale,
        armSwing: activePerf.armSwing,
        fatigue: activePerf.fatigue,
        locomotionWeight: lw.locomotion,
        armsWeight: lw.arms,
        torsoWeight: lw.torso,
        seedOffset: charSeed,
      });
      velocityMag = gait.velocityMag;

      pelvis.position.set(gait.pelvisPos[0], gait.pelvisPos[1], gait.pelvisPos[2]);
      pelvis.rotation.set(gait.pelvisRot[0], gait.pelvisRot[1], gait.pelvisRot[2]);
      spine.rotation.x += gait.spineRot[0];
      spine.rotation.y += gait.spineRot[1];
      spine.rotation.z += gait.spineRot[2];
      chest.rotation.x += gait.chestRot[0];
      chest.rotation.y += gait.chestRot[1];
      head.rotation.x += gait.headRot[0];
      head.rotation.y += gait.headRot[1];
      head.rotation.z += gait.headRot[2];

      leftLeg.hip.rotation.set(gait.hipL[0], gait.hipL[1], gait.hipL[2]);
      leftLeg.knee.rotation.set(gait.kneeL[0], gait.kneeL[1], gait.kneeL[2]);
      leftLeg.ankle.rotation.set(gait.ankleL[0], gait.ankleL[1], gait.ankleL[2]);
      rightLeg.hip.rotation.set(gait.hipR[0], gait.hipR[1], gait.hipR[2]);
      rightLeg.knee.rotation.set(gait.kneeR[0], gait.kneeR[1], gait.kneeR[2]);
      rightLeg.ankle.rotation.set(gait.ankleR[0], gait.ankleR[1], gait.ankleR[2]);

      // Non-destructive arm layer: only drive arm swing & wrist follow-through on free arms!
      if (!leftArmIKTarget && !poseMask.upperL) {
        leftArm.shoulder.rotation.set(gait.shoulderL[0], gait.shoulderL[1], gait.shoulderL[2]);
        leftArm.elbow.rotation.set(gait.elbowL[0], gait.elbowL[1], gait.elbowL[2]);
        if (gait.wristL) {
          leftArm.wrist.rotation.set(gait.wristL[0], gait.wristL[1], gait.wristL[2]);
        }
      }
      if (!rightArmIKTarget && !poseMask.upperR) {
        rightArm.shoulder.rotation.set(gait.shoulderR[0], gait.shoulderR[1], gait.shoulderR[2]);
        rightArm.elbow.rotation.set(gait.elbowR[0], gait.elbowR[1], gait.elbowR[2]);
        if (gait.wristR) {
          rightArm.wrist.rotation.set(gait.wristR[0], gait.wristR[1], gait.wristR[2]);
        }
      }
    } else if (activePerf.posePreset === 'neutral') {
      // Realistic contrapposto standing weight shift, thoracic counter-balance & living micro-motion
      const sway = Math.sin(timeSec * 0.62 + charSeed) * 0.012 * lw.torso;
      const weightSide = Math.sin(timeSec * 0.31 + charSeed); // slow organic shift left <-> right
      pelvis.position.x += sway + weightSide * 0.008 * lw.torso;
      pelvis.rotation.z -= (sway * 1.5 + weightSide * 0.022) * lw.torso;
      spine.rotation.z += (sway * 1.2 + weightSide * 0.020) * lw.torso;
      // Subtle knee unlock on unloaded leg keeps stance organic & grounded
      const relaxR = Math.max(0, weightSide) * 0.055 * lw.torso;
      const relaxL = Math.max(0, -weightSide) * 0.055 * lw.torso;
      rightLeg.knee.rotation.x += relaxR;
      rightLeg.hip.rotation.x -= relaxR * 0.5;
      leftLeg.knee.rotation.x += relaxL;
      leftLeg.hip.rotation.x -= relaxL * 0.5;
      // Organic breathing wrist relaxation & natural gaze micro-saccades
      const wristBreath = Math.sin(timeSec * 1.9 + charSeed - 0.5) * 0.04;
      leftArm.wrist.rotation.x += wristBreath;
      rightArm.wrist.rotation.x += wristBreath;
      const tiltBias = pers.enabled ? pers.headTiltBias * 0.14 : 0;
      head.rotation.z += tiltBias + Math.sin(timeSec * 0.85 + charSeed) * 0.032 * lw.head;
      head.rotation.y += Math.sin(timeSec * 0.52 + charSeed * 1.7) * 0.06 * lw.head;
      neck.rotation.y += Math.sin(timeSec * 0.52 + charSeed * 1.7 - 0.25) * 0.028 * lw.head;
    }

    // Living secondary motion for expressive everyday action poses (respects active IK targets!)
    if (activePerf.posePreset === 'saludar' && !rightArmIKTarget) {
      rightArm.elbow.rotation.z += Math.sin(timeSec * 6.8 + charSeed) * 0.32 * lw.arms;
      rightArm.wrist.rotation.z += Math.sin(timeSec * 6.8 + charSeed - 0.4) * 0.16 * lw.arms;
      head.rotation.z += Math.sin(timeSec * 3.4) * 0.045 * lw.head;
    } else if (activePerf.posePreset === 'hablar') {
      const gFreq = pers.enabled ? pers.gestureFrequency : 1.0;
      const emphasis = 0.65 + 0.35 * Math.sin(timeSec * 1.35 + charSeed);
      if (!rightArmIKTarget) {
        rightArm.shoulder.rotation.x += Math.sin(timeSec * 2.4 * gFreq) * 0.11 * emphasis * lw.arms;
        rightArm.elbow.rotation.x += Math.sin(timeSec * 3.8 * gFreq - 0.35) * 0.18 * emphasis * lw.arms;
        rightArm.wrist.rotation.x += Math.cos(timeSec * 3.8 * gFreq - 0.7) * 0.16 * emphasis * lw.arms;
        rightArm.wrist.rotation.y += Math.sin(timeSec * 2.1 * gFreq) * 0.18 * lw.arms;
      }
      if (!leftArmIKTarget) {
        leftArm.shoulder.rotation.x += Math.cos(timeSec * 2.1 * gFreq + 0.9) * 0.09 * emphasis * lw.arms;
        leftArm.elbow.rotation.x += Math.cos(timeSec * 3.2 * gFreq + 0.5) * 0.15 * emphasis * lw.arms;
        leftArm.wrist.rotation.x += Math.sin(timeSec * 3.2 * gFreq + 0.2) * 0.14 * emphasis * lw.arms;
      }
      spine.rotation.y += Math.sin(timeSec * 1.45 + charSeed) * 0.045 * lw.torso;
      head.rotation.x += Math.sin(timeSec * 2.9 + charSeed) * 0.045 * lw.head;
      head.rotation.y += Math.sin(timeSec * 1.6 + charSeed) * 0.032 * lw.head;
    } else if (activePerf.posePreset === 'beber' && !rightArmIKTarget) {
      const sip = (Math.sin(timeSec * 1.8) + 1) * 0.5;
      rightArm.shoulder.rotation.x -= sip * 0.22 * lw.arms;
      rightArm.elbow.rotation.x -= sip * 0.24 * lw.arms;
      head.rotation.x -= sip * 0.12 * lw.head;
    } else if (activePerf.posePreset === 'usar_telefono' && !rightArmIKTarget) {
      rightArm.wrist.rotation.x = -0.25 + Math.sin(timeSec * 2.4) * 0.04;
      head.rotation.x += Math.sin(timeSec * 1.5) * 0.03 * lw.head;
    } else if (activePerf.posePreset === 'abrir_puerta' && !rightArmIKTarget) {
      const turn = Math.sin(timeSec * 2.6) * 0.18;
      rightArm.shoulder.rotation.y += turn;
      rightArm.wrist.rotation.z = turn * 1.4;
    } else if (activePerf.posePreset === 'recoger' && !isMoving) {
      pelvis.position.y = computeGroundedPelvisY({
        thighLength: props.thighLength,
        shinLength: props.shinLength,
        footHeight: props.footHeight,
        footLength: props.footLength,
        leftHipRx: leftLeg.hip.rotation.x,
        leftKneeRx: leftLeg.knee.rotation.x,
        leftAnkleRx: leftLeg.ankle.rotation.x,
        rightHipRx: rightLeg.hip.rotation.x,
        rightKneeRx: rightLeg.knee.rotation.x,
        rightAnkleRx: rightLeg.ankle.rotation.x,
        desiredPelvisY: props.hipY - props.thighLength * 0.42,
      });
    }

    // Analytical 2-Bone Arm IK layer (never overwritten by locomotion!)
    applyArmIKLayer();

    // Layer 6: Gaze head/neck follow
    const gazeYawRad = THREE.MathUtils.degToRad(activePerf.gazeYawDeg) * lw.gaze;
    const gazePitchRad = THREE.MathUtils.degToRad(activePerf.gazePitchDeg) * lw.gaze;
    neck.rotation.y += gazeYawRad * 0.34;
    head.rotation.y += gazeYawRad * 0.46;
    head.rotation.x += gazePitchRad * 0.46;

    // Smooth configurable pose transition blend
    finalizeSmoothTransitionIfActive(timeSec);
    enforceArmClearance();

    // Layer 5: Articulated 5-finger hands with living micro-articulation during speech/idle
    if (lw.hands > 0.01) {
      const talkingMotion =
        activePerf.posePreset === 'hablar' || activePerf.visemeStrength > 0.15
          ? (Math.sin(timeSec * 3.9 + charSeed) * 0.5 + 0.5) * 0.16
          : Math.sin(timeSec * 1.7 + charSeed) * 0.03;
      const liveLeftOverride = profile.hands.leftOverride
        ? profile.hands.leftOverride
        : Math.abs(talkingMotion) > 0.01
          ? { index: Math.max(0.05, 0.24 - talkingMotion), middle: Math.max(0.08, 0.30 - talkingMotion * 0.8) }
          : undefined;
      const liveRightOverride = profile.hands.rightOverride
        ? profile.hands.rightOverride
        : Math.abs(talkingMotion) > 0.01
          ? { index: Math.max(0.05, 0.22 - talkingMotion), middle: Math.max(0.08, 0.28 - talkingMotion * 0.8) }
          : undefined;
      leftArm.hand.applyPose(profile.hands.leftPose, liveLeftOverride);
      rightArm.hand.applyPose(profile.hands.rightPose, liveRightOverride);
    }

    // Layer 7-9: Expressions, microexpressions & visemes
    applyExpressionsAndVisemes(timeSec);

    // Layer 10: Hair secondary motion (ponytail, bangs, long waves)
    if (lw.hair > 0.01) {
      hairRig.updateSecondaryMotion(timeSec, velocityMag, spine.rotation.y, windStrength);
    }
  };

  /**
   * Applies an exact deterministic keyframe pose snapshot (from custom timeline clip playback
   * or GLB baking), layered cleanly with breathing, IK, hands, gaze, expressions, and hair.
   */
  const applyPoseSnapshotOverride = (
    snapshot: HumanRigPoseSnapshot,
    timeSec: number,
    windStrength = 0.25
  ) => {
    lastEvalTimeSec = timeSec;
    writePoseSnapshotToRig(snapshot);
    const lw = activePerf.layerWeights;

    // Add gentle breathing even on static keyframes so characters feel alive
    const breath = Math.sin(timeSec * 2.0 + charSeed) * 0.014 * lw.breathing;
    spine.rotation.x += breath;

    // Layer optional locomotion legs if keyframe specifies walking
    let velocityMag = 0;
    if (activePerf.locomotion !== 'reposo' && lw.locomotion > 0.01) {
      const gait = evaluateBiomechanicalLocomotion({
        mode: activePerf.locomotion,
        timeSec,
        props,
        speedMul: activePerf.locomotionSpeed,
        strideScale: activePerf.strideScale,
        armSwing: activePerf.armSwing,
        fatigue: activePerf.fatigue,
        locomotionWeight: lw.locomotion,
        armsWeight: 0,
        torsoWeight: 0.45,
        seedOffset: charSeed,
      });
      velocityMag = gait.velocityMag;
      pelvis.position.set(gait.pelvisPos[0], gait.pelvisPos[1], gait.pelvisPos[2]);
      leftLeg.hip.rotation.set(gait.hipL[0], gait.hipL[1], gait.hipL[2]);
      leftLeg.knee.rotation.set(gait.kneeL[0], gait.kneeL[1], gait.kneeL[2]);
      leftLeg.ankle.rotation.set(gait.ankleL[0], gait.ankleL[1], gait.ankleL[2]);
      rightLeg.hip.rotation.set(gait.hipR[0], gait.hipR[1], gait.hipR[2]);
      rightLeg.knee.rotation.set(gait.kneeR[0], gait.kneeR[1], gait.kneeR[2]);
      rightLeg.ankle.rotation.set(gait.ankleR[0], gait.ankleR[1], gait.ankleR[2]);
    }

    applyArmIKLayer();

    const gazeYawRad = THREE.MathUtils.degToRad(activePerf.gazeYawDeg) * lw.gaze;
    const gazePitchRad = THREE.MathUtils.degToRad(activePerf.gazePitchDeg) * lw.gaze;
    neck.rotation.y += gazeYawRad * 0.28;
    head.rotation.y += gazeYawRad * 0.42;
    head.rotation.x += gazePitchRad * 0.42;

    leftArm.hand.applyPose(profile.hands.leftPose, profile.hands.leftOverride);
    rightArm.hand.applyPose(profile.hands.rightPose, profile.hands.rightOverride);
    applyExpressionsAndVisemes(timeSec);
    if (lw.hair > 0.01) {
      hairRig.updateSecondaryMotion(timeSec, velocityMag, spine.rotation.y, windStrength);
    }
  };

  /**
   * Applies a deterministic physical interaction frame (12 interactions + cinematic demo)
   * with coherent contact IK, layered walking when needed, hand poses, gaze & expressions.
   */
  const applyPhysicalActorFrame = (
    frame: PhysicalActorFrame,
    timeSec: number,
    windStrength = 0.2
  ) => {
    lastEvalTimeSec = timeSec;
    resetJointsToNeutral();
    pelvis.position.set(frame.pelvisPos[0], frame.pelvisPos[1], frame.pelvisPos[2]);

    let velocityMag = 0;
    if (frame.locomotionOverride && frame.locomotionOverride !== 'reposo') {
      const gait = evaluateBiomechanicalLocomotion({
        mode: frame.locomotionOverride,
        timeSec,
        props,
        speedMul: 0.95,
        strideScale: 0.92,
        armSwing: 0.85,
        fatigue: 0,
        locomotionWeight: 1,
        armsWeight: frame.locomotionArmsWeight ?? 0,
        // HP2.3: al correr el tronco se inclina de verdad (peso completo); caminando se conserva el 0.55 de HP2.2
        torsoWeight: 0.55 + 0.45 * gaitRunness(frame.locomotionSpeed ?? 0, props.legLength),
        seedOffset: charSeed,
        phaseCycles: frame.locomotionPhase,
        groundSpeed: frame.locomotionSpeed,
        gaitBlend: frame.locomotionBlend,
      });
      velocityMag = gait.velocityMag;
      pelvis.position.set(gait.pelvisPos[0], gait.pelvisPos[1], gait.pelvisPos[2]);
      // HP2.1: balanceo de brazos en fase con las piernas (las jointOverrides pueden sustituirlo).
      const aw = frame.locomotionArmsWeight ?? 0;
      if (aw > 0) {
        leftArm.shoulder.rotation.set(gait.shoulderL[0] * aw, gait.shoulderL[1] * aw, gait.shoulderL[2]);
        leftArm.elbow.rotation.set(gait.elbowL[0] * aw, gait.elbowL[1], gait.elbowL[2]);
        rightArm.shoulder.rotation.set(gait.shoulderR[0] * aw, gait.shoulderR[1] * aw, gait.shoulderR[2]);
        rightArm.elbow.rotation.set(gait.elbowR[0] * aw, gait.elbowR[1], gait.elbowR[2]);
      }
      pelvis.rotation.set(gait.pelvisRot[0], gait.pelvisRot[1], gait.pelvisRot[2]);
      // HP2.3: tronco de la marcha/carrera (inclinación, contrarrotación) también por esta ruta (antes solo la del
      // Human Studio): las producciones heredan la carrera completa. Los overrides del cuerpo lo sustituyen o, con
      // `jointOverrideWeights` < 1, se mezclan desde él.
      spine.rotation.x += gait.spineRot[0];
      spine.rotation.y += gait.spineRot[1];
      spine.rotation.z += gait.spineRot[2];
      chest.rotation.x += gait.chestRot[0];
      chest.rotation.y += gait.chestRot[1];
      head.rotation.x += gait.headRot[0];
      head.rotation.y += gait.headRot[1];
      head.rotation.z += gait.headRot[2];
      leftLeg.hip.rotation.set(gait.hipL[0], gait.hipL[1], gait.hipL[2]);
      leftLeg.knee.rotation.set(gait.kneeL[0], gait.kneeL[1], gait.kneeL[2]);
      leftLeg.ankle.rotation.set(gait.ankleL[0], gait.ankleL[1], gait.ankleL[2]);
      rightLeg.hip.rotation.set(gait.hipR[0], gait.hipR[1], gait.hipR[2]);
      rightLeg.knee.rotation.set(gait.kneeR[0], gait.kneeR[1], gait.kneeR[2]);
      rightLeg.ankle.rotation.set(gait.ankleR[0], gait.ankleR[1], gait.ankleR[2]);
    }

    for (const [k, rot] of Object.entries(frame.jointOverrides)) {
      const key = k as HumanJointId;
      if (jointMap[key] && rot) {
        const wo = frame.jointOverrideWeights?.[key];
        if (wo !== undefined && wo < 0.999) {
          // Mezcla continua desde la rotación vigente (marcha) hacia el override
          const j = jointMap[key];
          _ovQa.setFromEuler(j.rotation);
          _ovQb.setFromEuler(_ovE.set(rot[0], rot[1], rot[2], 'XYZ'));
          _ovQa.slerp(_ovQb, Math.max(0, wo));
          j.quaternion.copy(_ovQa);
        } else {
          jointMap[key].rotation.set(rot[0], rot[1], rot[2]);
        }
      }
    }

    // Gentle living breath
    spine.rotation.x += Math.sin(timeSec * 2.0 + charSeed) * 0.013;

    // Set IK targets & solve arms
    leftArmIKTarget = frame.leftArmIK;
    rightArmIKTarget = frame.rightArmIK;
    applyArmIKLayer();

    // Update facial / gaze / hands
    activePerf.expressions = { [frame.expression]: frame.expressionWeight };
    if (frame.viseme !== undefined) {
      activePerf.viseme = frame.viseme;
      activePerf.visemeStrength = frame.visemeStrength ?? 0;
    } else {
      activePerf.viseme = 'silencio';
      activePerf.visemeStrength = 0;
    }
    activePerf.gazeYawDeg = frame.gazeYawDeg ?? 0;
    activePerf.gazePitchDeg = frame.gazePitchDeg ?? 0;
    // HP2.1: canales enriquecidos (opcionales; las producciones antiguas no los usan).
    activeExpressionBlend = frame.expressionBlend ?? null;
    activeVisemeBlend = frame.visemeBlend ?? null;
    activeFaceChannels = frame.face ?? null;
    hasGazeTarget = Boolean(frame.gazeTargetWorld);
    if (frame.gazeTargetWorld) {
      activeGazeTarget.set(frame.gazeTargetWorld.x, frame.gazeTargetWorld.y, frame.gazeTargetWorld.z);
    }

    const gazeYawRad = THREE.MathUtils.degToRad(activePerf.gazeYawDeg);
    const gazePitchRad = THREE.MathUtils.degToRad(activePerf.gazePitchDeg);
    neck.rotation.y += gazeYawRad * 0.25;
    head.rotation.y += gazeYawRad * 0.42;
    head.rotation.x += gazePitchRad * 0.42;

    // HP2.1: la cabeza acompaña parcialmente a los ojos hacia el objetivo (los ojos completan el resto).
    const follow = frame.gazeTargetWorld ? THREE.MathUtils.clamp(frame.headFollowTarget ?? 0, 0, 1) : 0;
    if (follow > 0) {
      root.updateMatrixWorld(true);
      eyeTargetLocal.copy(activeGazeTarget);
      neck.worldToLocal(eyeTargetLocal);
      eyeTargetLocal.sub(head.position);
      const yawT = Math.atan2(eyeTargetLocal.x, eyeTargetLocal.z);
      const pitchT = Math.atan2(-eyeTargetLocal.y, Math.hypot(eyeTargetLocal.x, eyeTargetLocal.z));
      neck.rotation.y += THREE.MathUtils.clamp(yawT, -1.1, 1.1) * 0.32 * follow;
      head.rotation.y += THREE.MathUtils.clamp(yawT, -1.1, 1.1) * 0.46 * follow;
      head.rotation.x += THREE.MathUtils.clamp(pitchT, -0.6, 0.6) * 0.5 * follow;
    }

    leftArm.hand.applyPose(frame.leftHandPose, frame.leftHandFingers);
    rightArm.hand.applyPose(frame.rightHandPose, frame.rightHandFingers);
    // HP2.2: agarre por dedo (tras IK y pose): cada dedo se cierra hasta tocar el objeto real.
    if (frame.leftGrasp || frame.rightGrasp) {
      root.updateMatrixWorld(true);
      if (frame.leftGrasp) applyHandGrasp(leftArm.hand, frame.leftGrasp, frame.leftHandPose, frame.leftHandFingers);
      if (frame.rightGrasp) applyHandGrasp(rightArm.hand, frame.rightGrasp, frame.rightHandPose, frame.rightHandFingers);
    }
    applyExpressionsAndVisemes(timeSec);
    hairRig.updateSecondaryMotion(timeSec, velocityMag, spine.rotation.y, windStrength);
  };

  // HP2.2: convierte el objeto (mundo o socket) al espacio de la mano y resuelve el agarre dedo a dedo.
  const graspM = new THREE.Matrix4();
  const graspQ = new THREE.Quaternion();
  const graspTmpP = new THREE.Vector3();
  const graspTmpS = new THREE.Vector3();
  const applyHandGrasp = (
    hand: ArticulatedHandRig,
    g: HandGraspTarget,
    pose: HumanHandPoseId,
    fingers?: Partial<HumanFingerPose>
  ) => {
    graspM.copy(hand.root.matrixWorld).invert();
    if (g.space === 'socket' && g.socket && sockets[g.socket]) graspM.multiply(sockets[g.socket]!.matrixWorld);
    graspM.decompose(graspTmpP, graspQ, graspTmpS);
    const P = (v: { x: number; y: number; z: number }) => new THREE.Vector3(v.x, v.y, v.z).applyMatrix4(graspM);
    const D = (v: { x: number; y: number; z: number }) => new THREE.Vector3(v.x, v.y, v.z).applyQuaternion(graspQ).normalize();
    const sh = g.shape;
    const shape: GraspShape =
      sh.kind === 'sphere'
        ? { kind: 'sphere', center: P(sh.center), radius: sh.radius }
        : sh.kind === 'cylinder'
          ? { kind: 'cylinder', center: P(sh.center), axis: D(sh.axis), radius: sh.radius, halfLength: sh.halfLength }
          : sh.kind === 'capsule'
            ? { kind: 'capsule', a: P(sh.a), b: P(sh.b), radius: sh.radius }
            : {
                kind: 'box',
                center: P(sh.center),
                quaternion: graspQ.clone().multiply(new THREE.Quaternion(...(sh.quaternion ?? [0, 0, 0, 1]))),
                halfExtents: new THREE.Vector3(sh.halfExtents.x, sh.halfExtents.y, sh.halfExtents.z),
              };
    hand.applyGrasp(shape, g.restPose ?? pose, fingers, g.weight ?? 1);
  };

  const makeCompatSegmentRig = () => {
    const noopPoint = () => {};
    return {
      rigGroup: root,
      pelvis,
      spine,
      head,
      arms: [rightArm.shoulder, leftArm.shoulder] as [THREE.Group, THREE.Group],
      forearms: [rightArm.elbow, leftArm.elbow] as [THREE.Group, THREE.Group],
      upperLegs: [rightLeg.hip, leftLeg.hip] as [THREE.Group, THREE.Group],
      lowerLegs: [rightLeg.knee, leftLeg.knee] as [THREE.Group, THREE.Group],
      feet: [rightLeg.ankle, leftLeg.ankle] as [THREE.Group, THREE.Group],
      hipY: props.hipY,
      legLength: props.legLength,
      footHalfH: props.footHeight * 0.5,
      legColX: props.legColX,
      footZOffset: 0,
      pointSegment3D: noopPoint,
    };
  };

  // Compatibility bridge for AnimaCharacterHandle cues (idle/walk/run/sit/stand/look/wave/point/pocket-check)
  const updateAnimaCues = (cues: readonly AnimaActionCue[], timeSec: number) => {
    clearFrameFacialState();
    if (activeHistoricalAction) {
      const histPose = evaluateHistoricalAnimationPose(
        activeHistoricalAction,
        Math.max(0, timeSec - historicalStartSec),
        locoProps.seedOffset
      );
      applyHistoricalPoseToHumanRig(makeCompatSegmentRig(), histPose, timeSec);
      applyExpressionsAndVisemes(timeSec);
      hairRig.updateSecondaryMotion(timeSec, 0.35, 0, 0.25);
      return;
    }

    if (activeUrbanPerf) {
      applyUrbanPoseToHumanRig(makeCompatSegmentRig(), activeUrbanPerf, timeSec);
      applyExpressionsAndVisemes(timeSec);
      hairRig.updateSecondaryMotion(timeSec, 0.4, 0, 0.25);
      return;
    }

    const sample = actionAt(cues, timeSec);
    const act = sample.action;
    resetJointsToNeutral();

    // Map legacy ANIMA action onto our StylizedHumanRig cleanly
    let vel = 0;
    if (act === 'walk' || act === 'run') {
      const quickFrame = evaluateQuickStudioLocomotion(
        act === 'run' ? 'run' : 'walk',
        locoProps,
        timeSec
      );
      applyLocomotionFrame(quickFrame, { applyRootTransform: false, applyFacialLayer: false });
      vel = act === 'run' ? 1.4 : 0.7;
    } else if (act === 'sit') {
      pelvis.position.y = props.hipY - props.thighLength * 0.72;
      leftLeg.hip.rotation.x = -1.42;
      rightLeg.hip.rotation.x = -1.42;
      leftLeg.knee.rotation.x = 1.42;
      rightLeg.knee.rotation.x = 1.42;
      leftArm.shoulder.rotation.x = -0.25;
      rightArm.shoulder.rotation.x = -0.25;
      leftArm.elbow.rotation.x = -0.5;
      rightArm.elbow.rotation.x = -0.5;
    } else if (act === 'wave') {
      rightArm.shoulder.rotation.set(-0.35, 0, -2.35);
      rightArm.elbow.rotation.set(0, 0, -0.35 + Math.sin(timeSec * 7.5) * 0.38);
      rightArm.hand.applyPose('saludar');
      head.rotation.z = -0.08;
    } else if (act === 'point') {
      rightArm.shoulder.rotation.set(-1.35, -0.15, 0.12);
      rightArm.elbow.rotation.set(-0.12, 0, 0);
      rightArm.hand.applyPose('senalar');
    } else if (act === 'look') {
      head.rotation.y = Math.sin(timeSec * 1.4) * 0.55;
      neck.rotation.y = Math.sin(timeSec * 1.4) * 0.2;
    } else if (act === 'pocket-check') {
      const w = evaluatePocketCheckWeight(sample.elapsed);
      rightArm.shoulder.rotation.set(-0.25 * w, 0, 0.25 * w);
      rightArm.elbow.rotation.set(-0.65 * w, 0, 0);
      head.rotation.set(0.28 * w, -0.18 * w, 0);
    } else {
      // Alive idle breathing
      const b = Math.sin(timeSec * 2.0 + charSeed) * 0.015;
      spine.rotation.x = b;
      head.rotation.y = Math.sin(timeSec * 0.6 + charSeed) * 0.05;
      leftArm.hand.applyPose('relajada');
      rightArm.hand.applyPose('relajada');
    }

    // Smooth blend weight safety
    void ease(sample.blend);
    enforceArmClearance();
    applyExpressionsAndVisemes(timeSec);
    hairRig.updateSecondaryMotion(timeSec, vel, 0, 0.22);
  };

  const applyLocomotionFrame = (
    frame: HumanLocomotionFrame,
    opts?: { applyRootTransform?: boolean; applyFacialLayer?: boolean }
  ) => {
    if (opts?.applyRootTransform !== false) {
      root.position.set(frame.rootPos.x, frame.rootPos.y, frame.rootPos.z);
      root.rotation.y = frame.rootYaw;
    }
    const safeHipY = Math.max(props.hipY * 0.72, frame.pelvisLocalPos.y);
    pelvis.position.set(frame.pelvisLocalPos.x, safeHipY, frame.pelvisLocalPos.z);
    pelvis.rotation.set(frame.pelvisRot.x, frame.pelvisRot.y, frame.pelvisRot.z);
    spine.rotation.set(frame.spineRot.x, frame.spineRot.y, frame.spineRot.z);
    head.rotation.set(frame.headRot.x, frame.headRot.y, frame.headRot.z);

    const solveLegJoints = (
      legState: HumanLocomotionFrame['leftLeg'],
      hipJoint: THREE.Group,
      kneeJoint: THREE.Group,
      ankleJoint: THREE.Group
    ): number => {
      const tx = legState.kneeLocal.x - legState.hipLocal.x;
      const ty = legState.kneeLocal.y - legState.hipLocal.y;
      const tz = legState.kneeLocal.z - legState.hipLocal.z;
      const sx = legState.ankleLocal.x - legState.kneeLocal.x;
      const sy = legState.ankleLocal.y - legState.kneeLocal.y;
      const sz = legState.ankleLocal.z - legState.kneeLocal.z;
      const hipRx = -Math.atan2(tz, Math.max(0.05, -ty));
      const shinWorldRx = -Math.atan2(sz, Math.max(0.05, -sy));
      const kneeRx = Math.max(0, Math.min(2.1, shinWorldRx - hipRx));
      const hipRz = THREE.MathUtils.clamp(Math.atan2(tx, Math.max(0.1, -ty)) * 0.4, -0.25, 0.25);
      hipJoint.rotation.set(hipRx, 0, hipRz);
      kneeJoint.rotation.set(kneeRx, 0, 0);
      const ankleRx = THREE.MathUtils.clamp(legState.anklePitch - (hipRx + kneeRx) * 0.55, -0.45, 0.45);
      ankleJoint.rotation.set(
        ankleRx,
        legState.ankleYaw * 0.4,
        Math.atan2(sx, Math.max(0.1, -sy)) * 0.2
      );
      const reach =
        props.thighLength * Math.cos(hipRx) +
        props.shinLength * Math.cos(hipRx + kneeRx) +
        props.footHeight +
        Math.abs(Math.sin(ankleRx)) * props.footLength * 0.48;
      return reach;
    };

    const leftReach = solveLegJoints(frame.leftLeg, leftLeg.hip, leftLeg.knee, leftLeg.ankle);
    const rightReach = solveLegJoints(frame.rightLeg, rightLeg.hip, rightLeg.knee, rightLeg.ankle);
    const minPelvisForFloor = Math.max(leftReach, rightReach) + 0.008;
    if (pelvis.position.y < minPelvisForFloor) {
      pelvis.position.y = minPelvisForFloor;
    }

    leftArm.shoulder.rotation.set(
      frame.leftArm.shoulderPitch,
      frame.leftArm.shoulderYaw,
      Math.max(0.1, Math.abs(frame.leftArm.shoulderOut))
    );
    leftArm.elbow.rotation.set(-Math.abs(frame.leftArm.elbowFlex), 0, frame.leftArm.wristRoll * 0.4);
    rightArm.shoulder.rotation.set(
      frame.rightArm.shoulderPitch,
      frame.rightArm.shoulderYaw,
      -Math.max(0.1, Math.abs(frame.rightArm.shoulderOut))
    );
    rightArm.elbow.rotation.set(-Math.abs(frame.rightArm.elbowFlex), 0, frame.rightArm.wristRoll * 0.4);
    enforceArmClearance();
  };

  const setDisplayMode = (mode: HumanDisplayRenderMode) => {
    const wireframe = mode === 'malla';
    const isSkel = mode === 'esqueleto';
    for (const m of allPbrMaterials) {
      m.wireframe = wireframe;
      m.transparent = isSkel;
      m.opacity = isSkel ? 0.25 : 1;
      m.needsUpdate = true;
    }
    skelContainer.visible = isSkel;
    skeletonOverlay.visible = isSkel;
  };

  // Piel continua de extremidades: se enlaza en la pose de CONSTRUCCIÓN (extremidades rectas, articulaciones sin
  // rotar), antes de la primera pose.
  for (const j of [leftArm.elbow, rightArm.elbow, leftArm.wrist, rightArm.wrist, leftLeg.knee, rightLeg.knee, leftLeg.ankle, rightLeg.ankle]) {
    j.rotation.set(0, 0, 0);
  }
  root.updateMatrixWorld(true);
  skinBinder.bindAll();

  // Initialize neutral performance pose
  updatePerformance(0, 0.2);

  // Silence unused warning for legacyConfig reference kept for diagnostics
  void legacyConfig;

  // HBD 4.1: mide el contorno lateral del cuerpo vestido (pelvis, tronco, muslos, accesorios; sin brazos ni cabeza)
  // y calcula la apertura mínima de cada brazo colgando.
  {
    // Se mide en pose neutra y se RESTAURA la pose con la que se construyó el rig (fase de reposo por personaje).
    const saved: [THREE.Object3D, THREE.Vector3, THREE.Euler][] = [];
    root.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) saved.push([o, o.position.clone(), o.rotation.clone()]);
    });
    resetJointsToNeutral();
    root.updateMatrixWorld(true);
    const shoulderAt = (g: THREE.Object3D) => pelvis.worldToLocal(g.getWorldPosition(new THREE.Vector3()));
    armClear = computeArmClearance({
      bodyRoot: pelvis,
      exclude: [leftArm.shoulder, rightArm.shoulder, neck],
      shoulderL: shoulderAt(leftArm.shoulder),
      shoulderR: shoulderAt(rightArm.shoulder),
      upperLen: props.upperArmLen,
      lowerLen: props.forearmLen,
      handLen: 0.175 * props.handScale,
      upperR: props.upperArmR * 1.12,
      foreR: props.forearmR * 1.06,
      handR: 0.02 * props.handScale,
      restRoll: 0.16,
      isSkin: (m) => m.material === skinMat,
    });
    for (const [o, pos, rot] of saved) {
      o.position.copy(pos);
      o.rotation.copy(rot);
    }
    root.updateMatrixWorld(true);
  }

  return {
    root,
    profile,
    proportions: props,
    get armClearance() {
      return armClear;
    },
    joints: {
      pelvis,
      spine,
      chest,
      neck,
      head,
      shoulderL: leftArm.shoulder,
      elbowL: leftArm.elbow,
      wristL: leftArm.wrist,
      shoulderR: rightArm.shoulder,
      elbowR: rightArm.elbow,
      wristR: rightArm.wrist,
      hipL: leftLeg.hip,
      kneeL: leftLeg.knee,
      ankleL: leftLeg.ankle,
      hipR: rightLeg.hip,
      kneeR: rightLeg.knee,
      ankleR: rightLeg.ankle,
    },
    hands: {
      left: leftArm.hand,
      right: rightArm.hand,
    },
    sockets,
    hairRig,
    skeletonOverlay,
    torsoAnatomy: anat,
    triangleCount,
    softTissue,
    wardrobe,
    setDisplayMode,
    setOutline: (enabled: boolean) => {
      wardrobe.setOutline(enabled);
    },
    setPerformance: (perf: HumanPerformanceConfig, opts?: { snapImmediate?: boolean }) => {
      const postureChanged =
        perf.posePreset !== activePerf.posePreset || perf.locomotion !== activePerf.locomotion;
      if (!opts?.snapImmediate && postureChanged && (perf.transition?.durationSec ?? 0.32) > 0.02) {
        transitionFromSnap = clonePoseSnapshot(capturePoseSnapshot());
        transitionStartTimeSec = lastEvalTimeSec;
      } else if (opts?.snapImmediate) {
        transitionFromSnap = null;
        transitionStartTimeSec = null;
      }
      activePerf = perf;
    },
    setArmIKTarget: (side, targetLocal) => {
      if (side === 'left') leftArmIKTarget = targetLocal;
      else rightArmIKTarget = targetLocal;
    },
    capturePoseSnapshot,
    resetTransition: () => {
      transitionFromSnap = null;
      transitionStartTimeSec = null;
    },
    applyPoseSnapshotOverride,
    applyPhysicalActorFrame,
    updatePerformance,
    updateAnimaCues,
    setHistoricalAction: (actionId, timeSec) => {
      activeHistoricalAction = actionId;
      historicalStartSec = timeSec;
    },
    setUrbanPerformance: (input) => {
      activeUrbanPerf = input;
    },
    setFacialState: (state) => {
      activeUniversalFace = state;
      applyExpressionsAndVisemes(0);
    },
    getHeadWorldPosition: (out: THREE.Vector3) => {
      head.updateWorldMatrix(true, false);
      return head.getWorldPosition(out);
    },
    applyLocomotionFrame,
    getLocomotionProportions: () => ({ ...locoProps }),
    dispose: () => {
      wardrobe.dispose();
      hairRig.dispose?.();
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
      for (const t of disposableTexs) t.dispose();
      skinBinder.dispose();
      leftArm.hand.dispose();
      rightArm.hand.dispose();
      root.parent?.remove(root);
    },
  };
}
