import {
  HUMAN_CLIP_FORMAT,
  HUMAN_CLIP_SCHEMA_VERSION,
  HUMAN_OUTFIT_FORMAT,
  HUMAN_OUTFIT_SCHEMA_VERSION,
  HUMAN_STUDIO_FORMAT,
  HUMAN_STUDIO_SCHEMA_VERSION,
  type HumanCharacterProfile,
  type HumanCustomAnimationClip,
  type HumanReusableClipPackage,
  type HumanReusableOutfitPreset,
} from './humanTypes';
import {
  createDanielProfile,
  createElenaProfile,
  createHumanProfileFromLegacyCharacterConfig,
  createPedroProfile,
  HUMAN_EXPRESSIONS,
  HUMAN_INTERACTIONS_CATALOG,
  HUMAN_OBJECT_GRASP_CATALOG,
  HUMAN_VISEMES,
} from './humanPresets';
import { HUMAN_SOCKET_SPECS } from './humanIK';
import { GLB_ANIMATION_CAPABILITY_MATRIX } from './humanGlbAnimationBaker';
import { parseCharacterConfigJson } from '../../assets/characters/characterConfig';

export const HUMAN_STUDIO_STORAGE_KEY = 'pedro_human_studio:characters:v1';
export const HUMAN_OUTFIT_STORAGE_KEY = 'pedro_human_studio:outfits:v1';
export const HUMAN_CLIPS_STORAGE_KEY = 'pedro_human_studio:clips:v2';

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function getStorage(custom?: StorageLike): StorageLike | null {
  if (custom) return custom;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function loadHumanStudioCharacters(storage?: StorageLike): HumanCharacterProfile[] {
  const s = getStorage(storage);
  if (!s) return [];
  try {
    const raw = s.getItem(HUMAN_STUDIO_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is HumanCharacterProfile =>
        Boolean(item) &&
        typeof item === 'object' &&
        item.format === HUMAN_STUDIO_FORMAT &&
        typeof item.identity?.id === 'string'
    );
  } catch {
    return [];
  }
}

export function saveHumanStudioCharacters(
  list: readonly HumanCharacterProfile[],
  storage?: StorageLike
): boolean {
  const s = getStorage(storage);
  if (!s) return false;
  try {
    s.setItem(HUMAN_STUDIO_STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function loadSavedOutfitPresets(storage?: StorageLike): HumanReusableOutfitPreset[] {
  const s = getStorage(storage);
  if (!s) return [];
  try {
    const raw = s.getItem(HUMAN_OUTFIT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is HumanReusableOutfitPreset =>
        Boolean(item) &&
        typeof item === 'object' &&
        item.format === HUMAN_OUTFIT_FORMAT &&
        typeof item.id === 'string' &&
        Boolean(item.outfit)
    );
  } catch {
    return [];
  }
}

export function saveOutfitPresets(
  list: readonly HumanReusableOutfitPreset[],
  storage?: StorageLike
): boolean {
  const s = getStorage(storage);
  if (!s) return false;
  try {
    s.setItem(HUMAN_OUTFIT_STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function serializeOutfitPresetJson(preset: HumanReusableOutfitPreset): string {
  return JSON.stringify(
    {
      ...preset,
      format: HUMAN_OUTFIT_FORMAT,
      schemaVersion: HUMAN_OUTFIT_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    },
    null,
    2
  );
}

export function parseOutfitPresetJson(
  rawJson: string
): { ok: true; preset: HumanReusableOutfitPreset } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (
      parsed &&
      parsed.format === HUMAN_OUTFIT_FORMAT &&
      typeof parsed.id === 'string' &&
      typeof parsed.name === 'string' &&
      parsed.outfit &&
      typeof parsed.outfit === 'object'
    ) {
      return { ok: true, preset: parsed as unknown as HumanReusableOutfitPreset };
    }
    return {
      ok: false,
      error: 'Archivo JSON no reconocido como conjunto reutilizable .pedroOutfit.json.',
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'JSON inválido' };
  }
}

export function loadSavedReusableClips(storage?: StorageLike): HumanCustomAnimationClip[] {
  const s = getStorage(storage);
  if (!s) return [];
  try {
    const raw = s.getItem(HUMAN_CLIPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is HumanCustomAnimationClip =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        Array.isArray(item.keyframes)
    );
  } catch {
    return [];
  }
}

export function saveReusableClips(
  clips: readonly HumanCustomAnimationClip[],
  storage?: StorageLike
): boolean {
  const s = getStorage(storage);
  if (!s) return false;
  try {
    s.setItem(HUMAN_CLIPS_STORAGE_KEY, JSON.stringify(clips));
    return true;
  } catch {
    return false;
  }
}

export function serializeReusableClipJson(clip: HumanCustomAnimationClip): string {
  const now = new Date().toISOString();
  const pkg: HumanReusableClipPackage = {
    format: HUMAN_CLIP_FORMAT,
    schemaVersion: HUMAN_CLIP_SCHEMA_VERSION,
    id: clip.id,
    name: clip.name,
    createdAt: now,
    updatedAt: now,
    compatibleSkeleton: 'pedro-universal-human-v2',
    clip,
  };
  return JSON.stringify(pkg, null, 2);
}

export function parseReusableClipJson(
  rawJson: string
): { ok: true; clip: HumanCustomAnimationClip } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (
      parsed &&
      parsed.format === HUMAN_CLIP_FORMAT &&
      parsed.clip &&
      typeof parsed.clip === 'object' &&
      Array.isArray((parsed.clip as HumanCustomAnimationClip).keyframes)
    ) {
      return { ok: true, clip: parsed.clip as HumanCustomAnimationClip };
    }
    return {
      ok: false,
      error: 'Archivo JSON no reconocido como clip de animación .pedroClip.json.',
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'JSON inválido' };
  }
}

export function serializePedroCharacterJson(profile: HumanCharacterProfile): string {
  return JSON.stringify(
    {
      ...profile,
      format: HUMAN_STUDIO_FORMAT,
      schemaVersion: HUMAN_STUDIO_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    },
    null,
    2
  );
}

export function parsePedroCharacterJson(
  rawJson: string
): { ok: true; profile: HumanCharacterProfile; migratedFromLegacy: boolean } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (
      parsed &&
      parsed.format === HUMAN_STUDIO_FORMAT &&
      parsed.schemaVersion === HUMAN_STUDIO_SCHEMA_VERSION &&
      parsed.identity &&
      parsed.body &&
      parsed.face &&
      parsed.hair
    ) {
      return {
        ok: true,
        profile: parsed as unknown as HumanCharacterProfile,
        migratedFromLegacy: false,
      };
    }

    // Automatic backward-compatible adapter for legacy v1 anima-character-config JSON!
    const legacy = parseCharacterConfigJson(rawJson);
    if (legacy.ok) {
      return {
        ok: true,
        profile: createHumanProfileFromLegacyCharacterConfig(legacy.config),
        migratedFromLegacy: true,
      };
    }

    return {
      ok: false,
      error: 'Archivo JSON no reconocido como personaje .pedroCharacter.json ni anima-character-config v1.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'JSON inválido',
    };
  }
}

export function duplicateHumanProfile(source: HumanCharacterProfile): HumanCharacterProfile {
  const copy = structuredClone(source);
  const now = new Date().toISOString();
  const baseName = source.identity.name.replace(/\s*\(Copia(?:\s+\d+)?\)\s*$/i, '').trim() || 'Personaje';
  copy.isBuiltInProtagonist = false;
  copy.builtInId = undefined;
  copy.identity.id = `human-copy-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  copy.identity.name = `${baseName} (Copia)`;
  copy.identity.shortName = copy.identity.name.slice(0, 14);
  copy.createdAt = now;
  copy.updatedAt = now;
  return copy;
}

export function getBuiltInProtagonistProfiles(): readonly HumanCharacterProfile[] {
  return [createDanielProfile(), createElenaProfile(), createPedroProfile()];
}

/**
 * Generates the complementary ANIMA 3D Studio sidecar metadata package for a Human Studio character
 * (units, orientation, canonical bone map, reusable sockets, modular wardrobe/hair, facial rig, IK & dependencies).
 */
export function buildAnimaHumanSidecarPackage(profile: HumanCharacterProfile): Record<string, unknown> {
  const activeOutfit =
    profile.outfits.find((o) => o.id === profile.activeOutfitId) ?? profile.outfits[0];
  return {
    format: 'anima-3d-human-package',
    schemaVersion: 2,
    evolutionVersion: '2.0',
    exportedAt: new Date().toISOString(),
    animaImportVerificationStatus: 'pending_real_anima_import_test',
    animaImportVerificationNote:
      'Convenciones de jerarquía, sockets y pistas GLB alineadas con ANIMA 3D Studio; la compatibilidad completa debe confirmarse mediante una importación real en ANIMA.',
    conventions: {
      units: 'meters',
      upAxis: '+Y',
      forwardAxis: '+Z',
      handedness: 'right-handed',
      origin: 'bottom-center-feet-y0',
      heightMeters: profile.body.heightMeters,
      multiScaleCompatible: true,
      microWorldScaleRange: [0.0028, 1.0],
    },
    stableCharacterId: profile.identity.id,
    boneHierarchy: [
      'Root',
      'Pelvis',
      'Spine',
      'Chest',
      'Neck',
      'Head',
      'Shoulder_L',
      'Elbow_L',
      'Wrist_L',
      'Hand_L',
      'Shoulder_R',
      'Elbow_R',
      'Wrist_R',
      'Hand_R',
      'Hip_L',
      'Knee_L',
      'Ankle_L',
      'Hip_R',
      'Knee_R',
      'Ankle_R',
      'Ponytail_DynamicPivot',
    ],
    sockets: HUMAN_SOCKET_SPECS.map((s) => ({
      id: s.id,
      nodeName: s.nodeName,
      parentJoint: s.parentJoint,
      localOffset: s.localOffset,
      localRotation: s.localRotation,
      typicalUses: s.typicalUses,
    })),
    modularWardrobe: {
      identityDecoupled: true,
      activeOutfitId: profile.activeOutfitId,
      outfitCount: profile.outfits.length,
      activeSlots: activeOutfit
        ? {
            topStyle: activeOutfit.topStyle,
            bottomStyle: activeOutfit.bottomStyle,
            footwearStyle: activeOutfit.footwearStyle,
            accessories: activeOutfit.accessories,
          }
        : null,
    },
    modularHair: {
      style: profile.hair.style,
      color: profile.hair.color,
      positionOffsetY: profile.hair.positionOffsetY ?? 0,
      positionOffsetZ: profile.hair.positionOffsetZ ?? 0,
      scale: profile.hair.scale ?? 1.0,
      secondaryMotion: profile.hair.secondaryMotion,
    },
    characterDefinition: profile,
    customAnimationClips: profile.customClips,
    glbAnimationTransferMatrix: GLB_ANIMATION_CAPABILITY_MATRIX,
    personalityProfile: profile.personality,
    facialRigConfig: {
      combinableExpressionsSupported: HUMAN_EXPRESSIONS.length,
      asymmetricControlsSupported: true,
      independentEyelidsSupported: true,
      microexpressionsEnabled: profile.performance.microexpressionsEnabled,
      visemes: HUMAN_VISEMES,
      lipSyncSource: profile.performance.lipSyncSource,
    },
    rigCapabilities: {
      universalHumanSkeleton: true,
      twoBoneArmIK: true,
      twoBoneLegIK: true,
      footGroundingClamp: true,
      fiveFingerArticulation: true,
      simultaneousRegionalLayers: 10,
      bakedGlbAnimationClipsSupported: true,
      configurablePoseTransitions: true,
    },
    supportedInteractions: HUMAN_INTERACTIONS_CATALOG,
    supportedObjectGraspPoints: HUMAN_OBJECT_GRASP_CATALOG,
    proceduralControllers: {
      secondaryHairMotion: profile.hair.secondaryMotion,
      locomotionMode: profile.performance.locomotion,
      layerWeights: profile.performance.layerWeights,
      transition: profile.performance.transition ?? { durationSec: 0.32, curve: 'ease_in_out' },
    },
    dependencies: {
      externalTexturesRequired: false,
      proceduralMaterials: true,
      targetRuntime: ['Three.js r170+', 'GLB Animated Clips + ANIMA Sidecar (verificación pendiente en ANIMA)'],
    },
  };
}

