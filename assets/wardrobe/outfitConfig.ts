import type { CharacterConfig } from '../characters/characterConfig';

/**
 * Versioned JSON schema for modular ANIMA 3D Studio outfits & equipment.
 * Portable across Pedro Visualizador 3D and future ANIMA 3D Studio releases:
 * custom PNG logos are embedded as validated Data URLs inside `customLogos`.
 */
export const OUTFIT_CONFIG_FORMAT = 'anima-outfit-config' as const;
export const OUTFIT_CONFIG_SCHEMA_VERSION = 1 as const;

export const SAVED_OUTFITS_STORAGE_KEY = 'pedro_visor_saved_outfits_v1';
export const PEDRO_OUTFIT_STORAGE_KEY = 'pedro_visor_pedro_outfit_v1';

export type WardrobeSlotId =
  | 'cabeza'
  | 'rostro'
  | 'cuello'
  | 'torso_interior'
  | 'torso_exterior'
  | 'manos'
  | 'cintura'
  | 'piernas'
  | 'pies'
  | 'espalda';

export const WARDROBE_SLOTS: readonly {
  id: WardrobeSlotId;
  label: string;
  shortLabel: string;
  defaultAnchor: WardrobeAnchorId;
}[] = [
  { id: 'cabeza', label: 'Cabeza', shortLabel: 'Cabeza', defaultAnchor: 'cabeza' },
  { id: 'rostro', label: 'Rostro', shortLabel: 'Rostro', defaultAnchor: 'rostro' },
  { id: 'cuello', label: 'Cuello', shortLabel: 'Cuello', defaultAnchor: 'cuello' },
  {
    id: 'torso_interior',
    label: 'Torso interior',
    shortLabel: 'Torso int.',
    defaultAnchor: 'pecho',
  },
  {
    id: 'torso_exterior',
    label: 'Torso exterior',
    shortLabel: 'Torso ext.',
    defaultAnchor: 'pecho',
  },
  { id: 'manos', label: 'Manos', shortLabel: 'Manos', defaultAnchor: 'mano_der' },
  { id: 'cintura', label: 'Cintura', shortLabel: 'Cintura', defaultAnchor: 'cintura' },
  { id: 'piernas', label: 'Piernas', shortLabel: 'Piernas', defaultAnchor: 'piernas' },
  { id: 'pies', label: 'Pies', shortLabel: 'Pies', defaultAnchor: 'pies' },
  { id: 'espalda', label: 'Espalda', shortLabel: 'Espalda', defaultAnchor: 'espalda' },
];

export type WardrobeAnchorId =
  | 'cabeza'
  | 'rostro'
  | 'cuello'
  | 'pecho'
  | 'espalda'
  | 'cintura'
  | 'mano_der'
  | 'mano_izq'
  | 'ambas_manos'
  | 'piernas'
  | 'pies';

export const WARDROBE_ANCHOR_LABELS: Record<WardrobeAnchorId, string> = {
  cabeza: 'Cabeza',
  rostro: 'Rostro',
  cuello: 'Cuello',
  pecho: 'Pecho / Torso',
  espalda: 'Espalda',
  cintura: 'Cintura',
  mano_der: 'Mano derecha',
  mano_izq: 'Mano izquierda',
  ambas_manos: 'Ambas manos',
  piernas: 'Piernas',
  pies: 'Pies',
};

export type GarmentMaterialId =
  | 'algodon'
  | 'mezclilla'
  | 'cuero'
  | 'poliester'
  | 'impermeable'
  | 'reflectante'
  | 'metalico';

export const GARMENT_MATERIALS: readonly {
  id: GarmentMaterialId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'algodon', label: 'Algodón mate', shortLabel: 'Algodón' },
  { id: 'mezclilla', label: 'Mezclilla', shortLabel: 'Mezclilla' },
  { id: 'cuero', label: 'Cuero', shortLabel: 'Cuero' },
  { id: 'poliester', label: 'Poliéster técnico', shortLabel: 'Poliéster' },
  { id: 'impermeable', label: 'Impermeable', shortLabel: 'Impermeable' },
  { id: 'reflectante', label: 'Reflectante', shortLabel: 'Reflectante' },
  { id: 'metalico', label: 'Metálico / Rígido', shortLabel: 'Metálico' },
];

export type GarmentConditionId =
  | 'nueva'
  | 'desgastada'
  | 'sucia'
  | 'mojada'
  | 'polvorienta'
  | 'rota'
  | 'manchada';

export const GARMENT_CONDITIONS: readonly {
  id: GarmentConditionId;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  { id: 'nueva', label: 'Nueva', shortLabel: 'Nueva', description: 'Tela limpia y sin desgaste' },
  {
    id: 'desgastada',
    label: 'Desgastada',
    shortLabel: 'Desgastada',
    description: 'Color lavado y bordes rozados',
  },
  {
    id: 'sucia',
    label: 'Sucia',
    shortLabel: 'Sucia',
    description: 'Salpicaduras de lodo, grasa o tierra',
  },
  {
    id: 'mojada',
    label: 'Mojada',
    shortLabel: 'Mojada',
    description: 'Tono oscurecido con brillo húmedo',
  },
  {
    id: 'polvorienta',
    label: 'Polvorienta',
    shortLabel: 'Polvo',
    description: 'Capa pálida de polvo y ceniza',
  },
  {
    id: 'rota',
    label: 'Rota',
    shortLabel: 'Rota',
    description: 'Rasgaduras visibles y tiras sueltas 3D',
  },
  {
    id: 'manchada',
    label: 'Manchada',
    shortLabel: 'Manchada',
    description: 'Manchas marcadas de pintura, óxido o líquido',
  },
];

export type BuiltInLogoId =
  | 'ninguno'
  | 'intechnology'
  | 'pedro_telecom'
  | 'cruz_medica'
  | 'estrella_policia'
  | 'escudo_bombero'
  | 'rayo_electrico'
  | 'hoja_eco'
  | 'ciencia_atomo'
  | 'custom';

export const BUILT_IN_LOGOS: readonly {
  id: Exclude<BuiltInLogoId, 'custom'>;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'ninguno', label: 'Sin logotipo', shortLabel: 'Ninguno' },
  { id: 'intechnology', label: 'IntechNology (Pedro)', shortLabel: 'IntechNology' },
  { id: 'pedro_telecom', label: 'Pedro Telecom', shortLabel: 'Pedro' },
  { id: 'cruz_medica', label: 'Cruz médica', shortLabel: 'Médico' },
  { id: 'estrella_policia', label: 'Estrella seguridad', shortLabel: 'Seguridad' },
  { id: 'escudo_bombero', label: 'Escudo bombero', shortLabel: 'Bombero' },
  { id: 'rayo_electrico', label: 'Energía / Técnico', shortLabel: 'Técnico' },
  { id: 'hoja_eco', label: 'Explorador / Campo', shortLabel: 'Campo' },
  { id: 'ciencia_atomo', label: 'Laboratorio / Ciencia', shortLabel: 'Ciencia' },
];

export type LogoPlacementId = 'pecho_izq' | 'pecho_centro' | 'espalda' | 'gorra_frente';

export interface GarmentLogoConfig {
  logoId: BuiltInLogoId;
  customLogoId?: string;
  placement: LogoPlacementId;
  scale: number; // 0.6 - 1.5
}

export interface PortableLogoAsset {
  id: string;
  name: string;
  mimeType: 'image/png';
  dataUrl: string;
}

export interface WardrobeSlotEntry {
  itemId: string;
  primaryColor: string;
  secondaryColor: string;
  material: GarmentMaterialId;
  /** Multiplicador de volumen/holgura (0.85 - 1.25). */
  size: number;
  /** Multiplicador de longitud de prenda (0.75 - 1.30). */
  length: number;
  visible: boolean;
  anchorPoint: WardrobeAnchorId;
  condition: GarmentConditionId;
  /** Intensidad del estado visual (0 - 1). */
  conditionIntensity: number;
  logo?: GarmentLogoConfig;
}

export type WardrobeSlotsMap = Partial<Record<WardrobeSlotId, WardrobeSlotEntry>>;

export interface OutfitConfig {
  format: typeof OUTFIT_CONFIG_FORMAT;
  schemaVersion: typeof OUTFIT_CONFIG_SCHEMA_VERSION;
  id: string;
  name: string;
  professionPresetId?: string;
  createdAt: string;
  updatedAt: string;
  slots: WardrobeSlotsMap;
  /** Recursos PNG transparentes portables incrustados por ID. */
  customLogos: Record<string, PortableLogoAsset>;
}

export interface OutfitValidationResult {
  ok: boolean;
  outfit?: OutfitConfig;
  error?: string;
}

export interface WardrobeStorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
}

const VALID_SLOTS = new Set<string>(WARDROBE_SLOTS.map((s) => s.id));
const VALID_ANCHORS = new Set<string>(Object.keys(WARDROBE_ANCHOR_LABELS));
const VALID_MATERIALS = new Set<string>(GARMENT_MATERIALS.map((m) => m.id));
const VALID_CONDITIONS = new Set<string>(GARMENT_CONDITIONS.map((c) => c.id));
const VALID_LOGOS = new Set<string>([...BUILT_IN_LOGOS.map((l) => l.id), 'custom']);
const VALID_PLACEMENTS = new Set<string>([
  'pecho_izq',
  'pecho_centro',
  'espalda',
  'gorra_frente',
]);

export function clampWardrobeNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function sanitizeWardrobeHex(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  return fallback;
}

export function createOutfitId(prefix = 'outfit'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function createEmptyOutfitConfig(name = 'Conjunto nuevo'): OutfitConfig {
  const now = new Date().toISOString();
  return {
    format: OUTFIT_CONFIG_FORMAT,
    schemaVersion: OUTFIT_CONFIG_SCHEMA_VERSION,
    id: createOutfitId(),
    name,
    createdAt: now,
    updatedAt: now,
    slots: {},
    customLogos: {},
  };
}

export function createDefaultSlotEntry(
  slot: WardrobeSlotId,
  itemId: string,
  overrides?: Partial<WardrobeSlotEntry>
): WardrobeSlotEntry {
  const slotMeta = WARDROBE_SLOTS.find((s) => s.id === slot);
  return {
    itemId,
    primaryColor: '#3b6894',
    secondaryColor: '#253548',
    material: 'algodon',
    size: 1.0,
    length: 1.0,
    visible: true,
    anchorPoint: slotMeta?.defaultAnchor ?? 'pecho',
    condition: 'nueva',
    conditionIntensity: 0,
    ...overrides,
  };
}

export function cloneOutfitConfig(outfit: OutfitConfig): OutfitConfig {
  const slots: WardrobeSlotsMap = {};
  for (const s of WARDROBE_SLOTS) {
    const entry = outfit.slots[s.id];
    if (entry) {
      slots[s.id] = {
        ...entry,
        logo: entry.logo ? { ...entry.logo } : undefined,
      };
    }
  }
  const customLogos: Record<string, PortableLogoAsset> = {};
  for (const [key, asset] of Object.entries(outfit.customLogos ?? {})) {
    customLogos[key] = { ...asset };
  }
  return {
    ...outfit,
    slots,
    customLogos,
  };
}

/**
 * Strips any customLogos that are no longer referenced by any slot,
 * keeping exported JSON compact and clean.
 */
export function pruneUnusedCustomLogos(outfit: OutfitConfig): OutfitConfig {
  const used = new Set<string>();
  for (const s of WARDROBE_SLOTS) {
    const logo = outfit.slots[s.id]?.logo;
    if (logo?.logoId === 'custom' && logo.customLogoId) {
      used.add(logo.customLogoId);
    }
  }
  const nextLogos: Record<string, PortableLogoAsset> = {};
  for (const [id, asset] of Object.entries(outfit.customLogos ?? {})) {
    if (used.has(id)) {
      nextLogos[id] = { ...asset };
    }
  }
  return {
    ...outfit,
    customLogos: nextLogos,
  };
}

/**
 * Backward-compatibility adapter: derives a valid OutfitConfig from a legacy
 * Phase 1 CharacterConfig (which only stored basic clothing + accessories)
 * without altering the character's original appearance.
 */
export function characterConfigToOutfitConfig(config: CharacterConfig): OutfitConfig {
  if (config.outfit) {
    return cloneOutfitConfig(config.outfit);
  }

  const now = config.updatedAt || new Date().toISOString();
  const slots: WardrobeSlotsMap = {};

  const torsoMap: Record<CharacterConfig['clothing']['torsoStyle'], { slot: WardrobeSlotId; itemId: string }> = {
    camiseta: { slot: 'torso_interior', itemId: 'camiseta_basica' },
    manga_larga: { slot: 'torso_interior', itemId: 'camisa_cuadros' },
    polo: { slot: 'torso_interior', itemId: 'polo_tecnico' },
    camisa: { slot: 'torso_interior', itemId: 'camisa_formal' },
    sudadera: { slot: 'torso_exterior', itemId: 'sudadera_deportiva' },
    chaqueta: { slot: 'torso_exterior', itemId: 'chamarra_cuero' },
    blusa: { slot: 'torso_interior', itemId: 'blusa_casual' },
  };
  const mappedTorso = torsoMap[config.clothing.torsoStyle] ?? {
    slot: 'torso_interior',
    itemId: 'camiseta_basica',
  };
  if (mappedTorso.slot === 'torso_exterior') {
    slots.torso_interior = createDefaultSlotEntry('torso_interior', 'camiseta_basica', {
      primaryColor: config.clothing.torsoAccentColor,
      secondaryColor: config.clothing.torsoColor,
    });
    slots.torso_exterior = createDefaultSlotEntry('torso_exterior', mappedTorso.itemId, {
      primaryColor: config.clothing.torsoColor,
      secondaryColor: config.clothing.torsoAccentColor,
    });
  } else {
    slots.torso_interior = createDefaultSlotEntry('torso_interior', mappedTorso.itemId, {
      primaryColor: config.clothing.torsoColor,
      secondaryColor: config.clothing.torsoAccentColor,
    });
  }

  const legsMap: Record<CharacterConfig['clothing']['legsStyle'], string> = {
    pantalon_casual: 'pantalon_casual',
    mezclilla: 'pantalon_mezclilla',
    pantalon_corto: 'pantalon_corto',
    falda: 'falda_casual',
  };
  slots.piernas = createDefaultSlotEntry('piernas', legsMap[config.clothing.legsStyle] ?? 'pantalon_casual', {
    primaryColor: config.clothing.legsColor,
    secondaryColor: config.clothing.legsColor,
    material: config.clothing.legsStyle === 'mezclilla' ? 'mezclilla' : 'algodon',
  });

  const footMap: Record<CharacterConfig['clothing']['footwearStyle'], string> = {
    tenis: 'tenis_deportivos',
    botas: 'botas_trabajo',
    zapatos: 'zapatos_formales',
    sandalias: 'pantuflas_pijama',
  };
  slots.pies = createDefaultSlotEntry('pies', footMap[config.clothing.footwearStyle] ?? 'tenis_deportivos', {
    primaryColor: config.clothing.footwearColor,
    secondaryColor: '#ece7df',
    material: config.clothing.footwearStyle === 'botas' ? 'cuero' : 'poliester',
  });

  if (config.accessories.cap) {
    slots.cabeza = createDefaultSlotEntry('cabeza', 'gorra', {
      primaryColor: config.accessories.capColor,
      secondaryColor: config.accessories.capColor,
    });
  } else if (config.accessories.hat) {
    slots.cabeza = createDefaultSlotEntry('cabeza', 'sombrero_explorador', {
      primaryColor: config.accessories.hatColor,
      secondaryColor: '#4c3828',
    });
  }

  if (config.accessories.glasses) {
    slots.rostro = createDefaultSlotEntry('rostro', 'lentes_clasicos', {
      primaryColor: config.accessories.glassesColor,
      secondaryColor: '#c8e0f0',
      material: 'metalico',
    });
  }

  if (config.accessories.scarf) {
    slots.cuello = createDefaultSlotEntry('cuello', 'bufanda', {
      primaryColor: config.accessories.scarfColor,
      secondaryColor: config.accessories.scarfColor,
    });
  }

  if (config.accessories.watch) {
    slots.manos = createDefaultSlotEntry('manos', 'reloj_pulsera', {
      primaryColor: config.accessories.watchColor,
      secondaryColor: '#d7dfe8',
      material: 'metalico',
      anchorPoint: 'mano_izq',
    });
  }

  return {
    format: OUTFIT_CONFIG_FORMAT,
    schemaVersion: OUTFIT_CONFIG_SCHEMA_VERSION,
    id: `outfit-from-${config.id}`,
    name: `Vestuario de ${config.shortName || config.name}`,
    createdAt: config.createdAt || now,
    updatedAt: now,
    slots,
    customLogos: {},
  };
}

function isValidPngDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value.length > 750_000) return false;
  return /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(value);
}

export function validateOutfitConfig(input: unknown): OutfitValidationResult {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'El archivo no contiene un conjunto de vestuario válido.' };
  }
  const obj = input as Record<string, unknown>;
  if (obj.format !== OUTFIT_CONFIG_FORMAT) {
    return { ok: false, error: 'El JSON no corresponde al formato OutfitConfig de ANIMA.' };
  }
  if (obj.schemaVersion !== OUTFIT_CONFIG_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Versión de esquema OutfitConfig no compatible (${String(obj.schemaVersion)}).`,
    };
  }

  const rawName = typeof obj.name === 'string' ? obj.name.trim() : '';
  const name = (rawName || 'Conjunto importado').slice(0, 48);
  const now = new Date().toISOString();

  // Validate embedded portable PNG logos
  const customLogos: Record<string, PortableLogoAsset> = {};
  if (obj.customLogos && typeof obj.customLogos === 'object') {
    for (const [key, rawLogo] of Object.entries(obj.customLogos as Record<string, unknown>)) {
      if (!rawLogo || typeof rawLogo !== 'object') continue;
      const logoObj = rawLogo as Record<string, unknown>;
      if (!isValidPngDataUrl(logoObj.dataUrl)) continue;
      const logoId = typeof logoObj.id === 'string' && logoObj.id.trim() ? logoObj.id.trim() : key;
      customLogos[logoId] = {
        id: logoId,
        name:
          typeof logoObj.name === 'string' && logoObj.name.trim()
            ? logoObj.name.trim().slice(0, 40)
            : 'Logotipo PNG',
        mimeType: 'image/png',
        dataUrl: logoObj.dataUrl,
      };
    }
  }

  const rawSlots = obj.slots;
  if (!rawSlots || typeof rawSlots !== 'object') {
    return { ok: false, error: 'El archivo OutfitConfig no contiene espacios de vestuario.' };
  }

  const slots: WardrobeSlotsMap = {};
  for (const [slotKey, rawEntry] of Object.entries(rawSlots as Record<string, unknown>)) {
    if (!VALID_SLOTS.has(slotKey) || !rawEntry || typeof rawEntry !== 'object') continue;
    const slotId = slotKey as WardrobeSlotId;
    const e = rawEntry as Record<string, unknown>;
    if (typeof e.itemId !== 'string' || !e.itemId.trim()) continue;
    const defaultAnchor =
      WARDROBE_SLOTS.find((s) => s.id === slotId)?.defaultAnchor ?? 'pecho';

    let logo: GarmentLogoConfig | undefined;
    if (e.logo && typeof e.logo === 'object') {
      const l = e.logo as Record<string, unknown>;
      const logoId =
        typeof l.logoId === 'string' && VALID_LOGOS.has(l.logoId)
          ? (l.logoId as BuiltInLogoId)
          : 'ninguno';
      const customLogoId =
        logoId === 'custom' && typeof l.customLogoId === 'string' && customLogos[l.customLogoId]
          ? l.customLogoId
          : undefined;
      if (logoId !== 'ninguno' && (logoId !== 'custom' || customLogoId)) {
        logo = {
          logoId,
          customLogoId,
          placement:
            typeof l.placement === 'string' && VALID_PLACEMENTS.has(l.placement)
              ? (l.placement as LogoPlacementId)
              : slotId === 'cabeza'
                ? 'gorra_frente'
                : 'pecho_izq',
          scale: clampWardrobeNumber(typeof l.scale === 'number' ? l.scale : 1, 0.6, 1.5),
        };
      }
    }

    slots[slotId] = {
      itemId: e.itemId.trim(),
      primaryColor: sanitizeWardrobeHex(e.primaryColor, '#3b6894'),
      secondaryColor: sanitizeWardrobeHex(e.secondaryColor, '#253548'),
      material:
        typeof e.material === 'string' && VALID_MATERIALS.has(e.material)
          ? (e.material as GarmentMaterialId)
          : 'algodon',
      size: clampWardrobeNumber(typeof e.size === 'number' ? e.size : 1, 0.85, 1.25),
      length: clampWardrobeNumber(typeof e.length === 'number' ? e.length : 1, 0.75, 1.3),
      visible: e.visible !== false,
      anchorPoint:
        typeof e.anchorPoint === 'string' && VALID_ANCHORS.has(e.anchorPoint)
          ? (e.anchorPoint as WardrobeAnchorId)
          : defaultAnchor,
      condition:
        typeof e.condition === 'string' && VALID_CONDITIONS.has(e.condition)
          ? (e.condition as GarmentConditionId)
          : 'nueva',
      conditionIntensity: clampWardrobeNumber(
        typeof e.conditionIntensity === 'number' ? e.conditionIntensity : 0,
        0,
        1
      ),
      logo,
    };
  }

  return {
    ok: true,
    outfit: pruneUnusedCustomLogos({
      format: OUTFIT_CONFIG_FORMAT,
      schemaVersion: OUTFIT_CONFIG_SCHEMA_VERSION,
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : createOutfitId(),
      name,
      professionPresetId:
        typeof obj.professionPresetId === 'string' && obj.professionPresetId.trim()
          ? obj.professionPresetId.trim()
          : undefined,
      createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : now,
      updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : now,
      slots,
      customLogos,
    }),
  };
}

export function serializeOutfitConfig(outfit: OutfitConfig): string {
  return JSON.stringify(pruneUnusedCustomLogos(outfit), null, 2);
}

export function parseOutfitConfigJson(raw: string): OutfitValidationResult {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return validateOutfitConfig(parsed);
  } catch {
    return { ok: false, error: 'El archivo JSON está dañado o no se pudo leer.' };
  }
}

export function loadSavedOutfits(storage?: WardrobeStorageLike): OutfitConfig[] {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return [];
  try {
    const raw = target.getItem(SAVED_OUTFITS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const results: OutfitConfig[] = [];
    for (const item of parsed) {
      const checked = validateOutfitConfig(item);
      if (checked.ok && checked.outfit) {
        results.push(checked.outfit);
      }
    }
    return results;
  } catch {
    return [];
  }
}

export function saveSavedOutfits(
  outfits: readonly OutfitConfig[],
  storage?: WardrobeStorageLike
): boolean {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return false;
  try {
    const cleaned = outfits.map((o) => pruneUnusedCustomLogos(o));
    target.setItem(SAVED_OUTFITS_STORAGE_KEY, JSON.stringify(cleaned));
    return true;
  } catch {
    return false;
  }
}

export function loadPedroOutfit(storage?: WardrobeStorageLike): OutfitConfig | null {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return null;
  try {
    const raw = target.getItem(PEDRO_OUTFIT_STORAGE_KEY);
    if (!raw) return null;
    const res = parseOutfitConfigJson(raw);
    return res.ok && res.outfit ? res.outfit : null;
  } catch {
    return null;
  }
}

export function savePedroOutfit(
  outfit: OutfitConfig | null,
  storage?: WardrobeStorageLike
): boolean {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return false;
  try {
    if (!outfit) {
      if (target.removeItem) {
        target.removeItem(PEDRO_OUTFIT_STORAGE_KEY);
      } else {
        target.setItem(PEDRO_OUTFIT_STORAGE_KEY, '');
      }
      return true;
    }
    target.setItem(PEDRO_OUTFIT_STORAGE_KEY, JSON.stringify(pruneUnusedCustomLogos(outfit)));
    return true;
  } catch {
    return false;
  }
}

export function countEquippedSlots(outfit: OutfitConfig | null | undefined): number {
  if (!outfit) return 0;
  let count = 0;
  for (const s of WARDROBE_SLOTS) {
    const entry = outfit.slots[s.id];
    if (entry && entry.visible) count++;
  }
  return count;
}
