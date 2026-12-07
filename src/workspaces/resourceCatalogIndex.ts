import { ANIMA_CHARACTERS_CATALOG, HUMAN_ANIMATIONS, ANIMA_ACTION_LABELS } from '../../assets/characters';
import { ANIMAL_SPECIES_CATALOG } from '../../assets/animals';
import { BIRD_SPECIES_CATALOG } from '../../assets/birds';
import { REPTILE_SPECIES_CATALOG, AMPHIBIAN_SPECIES_CATALOG } from '../../assets/herps';
import { AQUATIC_SPECIES_CATALOG } from '../../assets/aquatic';
import { ARTHROPOD_SPECIES_CATALOG } from '../../assets/arthropods';
import { CREATURE_CATALOG } from '../../assets/creatures';
import { PROP_CATALOG } from '../../assets/props';
import { WARDROBE_CATALOG, PROFESSION_UNIFORMS } from '../../assets/wardrobe';
import {
  HISTORICAL_ARCHETYPES,
  HISTORICAL_SCENARIO_IDS,
  HISTORICAL_SCENARIO_META,
  HISTORICAL_UNIFORM_PRESETS,
} from '../../assets/civilizations';
import {
  CITY_SECTORS,
  NARRATIVE_INTERIORS,
  URBAN_CHARACTER_ARCHETYPES,
  URBAN_VEHICLES,
} from '../../assets/urban';
import {
  MICRO_SCENARIOS,
  MICRO_SURVIVAL_ACTIONS,
  MICRO_INTERACTIONS,
} from '../../assets/micro';
import { LOCOMOTION_MOTION_CATALOG } from '../locomotion';
import { SOLAR_SYSTEM_CATALOG } from '../planetStudio/solarSystemCatalog';
import { COMBAT_ACTION_CATALOG } from '../cinema/combatEngine';
import { WORLD_PHYSICS_DYNAMIC_PROPS } from '../physics/worldPhysics';
import { BUILT_IN_VOICE_PROFILES } from '../audio/voiceEngine';
import { SOUND_EFFECT_CATALOG } from '../audio/soundEngine';
import {
  DEFAULT_EL_ULTIMO_GOLPE_MUSIC_PLAN,
  MUSIC_INSTRUMENT_CATALOG,
} from '../audio/musicEngine';
import {
  HORROR_ACTING_PRESETS,
  HORROR_FOLEY_PRESETS,
  HORROR_LIGHTING_PRESETS,
} from '../cinema/horror/horrorLibrary';
import type { ViewerSection } from '../components/PedroViewport';
import type { ResourceKindId, StudioEngineId } from '../app/navigation';

export type ResourceCategoryId =
  | 'humanos'
  | 'animales'
  | 'artropodos'
  | 'criaturas'
  | 'escenarios'
  | 'objetos'
  | 'vestuario'
  | 'animaciones_efectos'
  | 'planetas';

export interface ResourceCategoryMeta {
  id: ResourceCategoryId;
  label: string;
  shortLabel: string;
  accent: string;
}

export const RESOURCE_CATEGORIES: readonly ResourceCategoryMeta[] = [
  { id: 'humanos', label: 'Humanos', shortLabel: 'Humanos', accent: '#f97316' },
  { id: 'animales', label: 'Animales', shortLabel: 'Animales', accent: '#10b981' },
  { id: 'artropodos', label: 'Artrópodos', shortLabel: 'Artrópodos', accent: '#eab308' },
  { id: 'criaturas', label: 'Criaturas', shortLabel: 'Criaturas', accent: '#ef4444' },
  { id: 'escenarios', label: 'Escenarios', shortLabel: 'Escenarios', accent: '#38bdf8' },
  { id: 'objetos', label: 'Objetos', shortLabel: 'Objetos', accent: '#a855f7' },
  { id: 'vestuario', label: 'Vestuario', shortLabel: 'Vestuario', accent: '#ec4899' },
  {
    id: 'animaciones_efectos',
    label: 'Animaciones y efectos',
    shortLabel: 'Animaciones',
    accent: '#14b8a6',
  },
  {
    id: 'planetas',
    label: 'Planetas y Espacio',
    shortLabel: 'Planetas',
    accent: '#0ea5e9',
  },
] as const;

export interface ResourceLaunchPayload {
  section: ViewerSection;
  animalMode?: 'mammals' | 'birds' | 'herps' | 'aquatic' | 'arthropods';
  speciesId?: string;
  characterId?: string;
  scenarioId?: string;
  propId?: string;
  uniformId?: string;
  actionId?: string;
  planetBodyId?: string;
  actionCinema?: boolean;
  actionCinemaTimeSec?: number;
  actionCinemaRevision?: 'revision_01' | 'original_v1';
  voiceStudio?: boolean;
  voiceProfileId?: string;
  musicStudio?: boolean;
  audioStudio?: boolean;
  audioStudioTab?: 'library' | 'voice' | 'music' | 'sfx' | 'mixer' | 'dialogue' | 'subtitles';
  frecuencia404?: boolean;
  frecuencia404TimeSec?: number;
  algoAprendiendo?: boolean;
  algoAprendiendoTimeSec?: number;
}

export interface StudioResourceItem {
  id: string;
  name: string;
  category: ResourceCategoryId;
  subcategory: string;
  kind: ResourceKindId;
  expansion: string;
  isCustom?: boolean;
  supportedEngines: readonly StudioEngineId[];
  accentColor: string;
  badgeText: string;
  summary: string;
  launch: ResourceLaunchPayload;
}

export interface CustomResourceSources {
  customCharacters?: readonly { id: string; name: string }[];
  customAnimals?: readonly { id: string; name: string; speciesId?: string }[];
  customBirds?: readonly { id: string; name: string; speciesId?: string }[];
  customReptiles?: readonly { id: string; name: string; speciesId?: string }[];
  customAmphibians?: readonly { id: string; name: string; speciesId?: string }[];
  customAquatic?: readonly { id: string; name: string; speciesId?: string }[];
  customArthropods?: readonly { id: string; name: string; speciesId?: string }[];
  customCreatures?: readonly { id: string; name: string; speciesId?: string }[];
  customPlanets?: readonly { id: string; name: string }[];
}

export interface ResourceFilterOptions {
  query?: string;
  category?: ResourceCategoryId | 'all';
  subcategory?: string | 'all';
  expansion?: string | 'all';
  onlyFavorites?: boolean;
  onlyRecent?: boolean;
  onlyCustom?: boolean;
  sortBy?: 'name_asc' | 'name_desc' | 'category';
  favoriteIds?: readonly string[];
  recentIds?: readonly string[];
}

const thumbnailCache = new Map<string, string>();

/**
 * Generates deterministic, crisp SVG data-URL preview cards on demand and caches them.
 * Zero extra WebGL contexts are created for library cards.
 */
export function getResourceThumbnailSvgUrl(item: Pick<StudioResourceItem, 'id' | 'name' | 'category' | 'subcategory' | 'accentColor' | 'badgeText'>): string {
  const cached = thumbnailCache.get(item.id);
  if (cached) return cached;

  const initials = item.name
    .split(/\s+/)
    .map((w) => w.replace(/^[^A-Za-z0-9ÁÉÍÓÚÑáéíóúñ]+/, ''))
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  const safeColor = /^#[0-9a-f]{3,8}$/i.test(item.accentColor) ? item.accentColor : '#f97316';
  const safeBadge = escapeXml(item.badgeText.slice(0, 18));
  const safeSub = escapeXml(item.subcategory.slice(0, 22));
  const safeInitials = escapeXml(initials || '3D');

  const motif = getCategorySvgMotif(item.category, safeColor);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 135" width="240" height="135">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </linearGradient>
    <radialGradient id="glow" cx="72%" cy="28%" r="60%">
      <stop offset="0%" stop-color="${safeColor}" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="${safeColor}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="240" height="135" rx="12" fill="url(#bg)"/>
  <rect width="240" height="135" rx="12" fill="url(#glow)"/>
  <path d="M0 105 L240 105" stroke="${safeColor}" stroke-opacity="0.18" stroke-width="1"/>
  <path d="M36 0 L36 135 M120 0 L120 135 M204 0 L204 135" stroke="#ffffff" stroke-opacity="0.04" stroke-width="1"/>
  ${motif}
  <text x="16" y="28" fill="#cbd5e1" font-family="system-ui, sans-serif" font-size="10" font-weight="600" letter-spacing="0.08em">${safeSub.toUpperCase()}</text>
  <text x="16" y="123" fill="${safeColor}" font-family="ui-monospace, monospace" font-size="10" font-weight="700">${safeBadge}</text>
  <text x="222" y="123" text-anchor="end" fill="#64748b" font-family="ui-monospace, monospace" font-size="11" font-weight="700">${safeInitials}</text>
</svg>`;

  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  thumbnailCache.set(item.id, url);
  return url;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getCategorySvgMotif(category: ResourceCategoryId, accent: string): string {
  switch (category) {
    case 'humanos':
      return `<circle cx="170" cy="46" r="14" fill="none" stroke="${accent}" stroke-width="2.4"/><path d="M148 92 C148 70, 192 70, 192 92" fill="none" stroke="${accent}" stroke-width="2.4" stroke-linecap="round"/>`;
    case 'animales':
      return `<ellipse cx="166" cy="70" rx="26" ry="15" fill="none" stroke="${accent}" stroke-width="2.2"/><circle cx="192" cy="56" r="9" fill="none" stroke="${accent}" stroke-width="2.2"/><path d="M148 82 L144 96 M162 84 L160 96 M178 82 L182 96" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>`;
    case 'artropodos':
      return `<ellipse cx="152" cy="68" rx="13" ry="9" fill="none" stroke="${accent}" stroke-width="2.2"/><ellipse cx="172" cy="66" rx="10" ry="7" fill="none" stroke="${accent}" stroke-width="2.2"/><circle cx="188" cy="64" r="6" fill="none" stroke="${accent}" stroke-width="2.2"/><path d="M164 58 L156 44 M172 58 L174 44 M164 74 L156 90 M174 74 L178 90 M193 60 L205 50" stroke="${accent}" stroke-width="1.8" stroke-linecap="round"/>`;
    case 'criaturas':
      return `<polygon points="172,38 194,70 172,96 150,70" fill="none" stroke="${accent}" stroke-width="2.2"/><circle cx="165" cy="64" r="3" fill="${accent}"/><circle cx="179" cy="64" r="3" fill="${accent}"/><path d="M163 78 L181 78" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>`;
    case 'escenarios':
      return `<polygon points="134,92 162,48 186,92" fill="none" stroke="${accent}" stroke-width="2.2"/><polygon points="168,92 192,58 214,92" fill="none" stroke="${accent}" stroke-opacity="0.7" stroke-width="2"/>`;
    case 'objetos':
      return `<polygon points="172,40 202,56 172,72 142,56" fill="none" stroke="${accent}" stroke-width="2.2"/><path d="M142 56 L142 84 L172 98 L202 84 L202 56 M172 72 L172 98" fill="none" stroke="${accent}" stroke-width="2"/>`;
    case 'vestuario':
      return `<path d="M154 44 L164 40 L172 48 L180 40 L190 44 L200 58 L188 64 L186 94 L158 94 L156 64 L144 58 Z" fill="none" stroke="${accent}" stroke-width="2.1" stroke-linejoin="round"/>`;
    case 'animaciones_efectos':
      return `<path d="M134 74 Q152 44 170 68 T208 56" fill="none" stroke="${accent}" stroke-width="2.4" stroke-linecap="round"/><circle cx="170" cy="68" r="5" fill="${accent}"/>`;
    case 'planetas':
      return `<circle cx="172" cy="66" r="22" fill="none" stroke="${accent}" stroke-width="2.3"/><ellipse cx="172" cy="66" rx="38" ry="11" transform="rotate(-18 172 66)" fill="none" stroke="${accent}" stroke-opacity="0.72" stroke-width="2"/><circle cx="164" cy="59" r="3.5" fill="${accent}" fill-opacity="0.55"/>`;
  }
}

let cachedStaticCatalog: StudioResourceItem[] | null = null;

/**
 * Indexes all existing catalogs across assets/ and src/ without duplicating models or geometries.
 */
export function buildStaticResourceCatalog(): readonly StudioResourceItem[] {
  if (cachedStaticCatalog) return cachedStaticCatalog;

  const items: StudioResourceItem[] = [];

  // 1. HUMANOS
  items.push({
    id: 'human:pedro',
    name: 'Pedro (IntechNology)',
    category: 'humanos',
    subcategory: 'Protagonista',
    kind: 'human',
    expansion: 'Núcleo Pedro 3D',
    supportedEngines: ['pedro'],
    accentColor: '#f97316',
    badgeText: '1.78 m · GLB/Base',
    summary: 'Modelo principal de Pedro con piezas editables, vestidor, voz y soporte GLB.',
    launch: { section: 'pedro', characterId: 'pedro' },
  });

  for (const ch of ANIMA_CHARACTERS_CATALOG) {
    if (ch.kind !== 'human') continue;
    items.push({
      id: `human:${ch.id}`,
      name: ch.name,
      category: 'humanos',
      subcategory: ch.id === 'daniel' || ch.id === 'elena-adult-f' ? 'Elenco principal' : 'Personajes secundarios',
      kind: 'human',
      expansion: 'Elenco ANIMA',
      supportedEngines: ['pedro', 'urban'],
      accentColor: '#fb923c',
      badgeText: `${ch.heightMeters.toFixed(2)} m · ANIMA`,
      summary: ch.role || 'Personaje humano articulado del elenco ANIMA.',
      launch: { section: 'personajes', characterId: ch.id },
    });
  }

  for (const arch of HISTORICAL_ARCHETYPES) {
    items.push({
      id: `human:hist_${arch.id}`,
      name: arch.name,
      category: 'humanos',
      subcategory: 'Personajes históricos',
      kind: 'human',
      expansion: 'Civilizaciones Históricas',
      supportedEngines: ['pedro'],
      accentColor: '#d97706',
      badgeText: 'Histórico',
      summary: arch.summary || 'Arquetipo histórico con vestuario y poses de época.',
      launch: { section: 'historia', characterId: arch.id },
    });
  }

  for (const urb of URBAN_CHARACTER_ARCHETYPES) {
    items.push({
      id: `human:urban_${urb.id}`,
      name: urb.label,
      category: 'humanos',
      subcategory: 'Personajes urbanos',
      kind: 'human',
      expansion: 'Narrativa Urbana 3D',
      supportedEngines: ['urban'],
      accentColor: '#38bdf8',
      badgeText: 'Urbano',
      summary: urb.role || 'Personaje arquetípico del motor narrativo urbano.',
      launch: { section: 'narrativa', characterId: urb.id },
    });
  }

  // 2. ANIMALES (Mamíferos, Aves, Reptiles, Anfibios, Peces y Acuáticos)
  for (const sp of ANIMAL_SPECIES_CATALOG) {
    items.push({
      id: `animal:mammal_${sp.id}`,
      name: sp.name,
      category: 'animales',
      subcategory: 'Mamíferos',
      kind: 'animal',
      expansion: 'Animal Engine',
      supportedEngines: ['pedro'],
      accentColor: '#10b981',
      badgeText: sp.category || 'Mamífero',
      summary: `${sp.name} · especie mamífera procedural articulada.`,
      launch: { section: 'animales', animalMode: 'mammals', speciesId: sp.id },
    });
  }

  for (const bird of BIRD_SPECIES_CATALOG) {
    items.push({
      id: `animal:bird_${bird.id}`,
      name: bird.name,
      category: 'animales',
      subcategory: 'Aves',
      kind: 'bird',
      expansion: 'Avian & Flight Engine',
      supportedEngines: ['pedro'],
      accentColor: '#0ea5e9',
      badgeText: 'Ave · Vuelo',
      summary: `${bird.name} · ave 3D con alas articuladas y soporte de Laboratorio de Vuelo.`,
      launch: { section: 'animales', animalMode: 'birds', speciesId: bird.id },
    });
  }

  for (const rep of REPTILE_SPECIES_CATALOG) {
    items.push({
      id: `animal:reptile_${rep.id}`,
      name: rep.name,
      category: 'animales',
      subcategory: 'Reptiles',
      kind: 'herp',
      expansion: 'Reptile & Amphibian Engine',
      supportedEngines: ['pedro'],
      accentColor: '#22c55e',
      badgeText: 'Reptil',
      summary: `${rep.name} · reptil 3D con locomoción serpentina o cuadrúpeda.`,
      launch: { section: 'animales', animalMode: 'herps', speciesId: rep.id },
    });
  }

  for (const amp of AMPHIBIAN_SPECIES_CATALOG) {
    items.push({
      id: `animal:amphibian_${amp.id}`,
      name: amp.name,
      category: 'animales',
      subcategory: 'Anfibios',
      kind: 'herp',
      expansion: 'Reptile & Amphibian Engine',
      supportedEngines: ['pedro'],
      accentColor: '#14b8a6',
      badgeText: 'Anfibio',
      summary: `${amp.name} · anfibio 3D con hábitat húmedo y salto/nado.`,
      launch: { section: 'animales', animalMode: 'herps', speciesId: amp.id },
    });
  }

  for (const aq of AQUATIC_SPECIES_CATALOG) {
    const isFish =
      aq.category === 'agua_dulce' ||
      aq.category === 'marinos' ||
      aq.category === 'cartilaginosos';
    items.push({
      id: `animal:aquatic_${aq.id}`,
      name: aq.name,
      category: 'animales',
      subcategory: isFish ? 'Peces' : 'Animales acuáticos',
      kind: 'aquatic',
      expansion: 'Aquatic Life Engine',
      supportedEngines: ['pedro'],
      accentColor: '#06b6d4',
      badgeText: isFish ? 'Pez' : 'Acuático',
      summary: `${aq.name} · especie acuática con motor de nado hidrodinámico.`,
      launch: { section: 'animales', animalMode: 'aquatic', speciesId: aq.id },
    });
  }

  // 3. ARTRÓPODOS
  for (const art of ARTHROPOD_SPECIES_CATALOG) {
    const subLabel =
      art.category === 'aracnidos'
        ? 'Arácnidos'
        : art.category === 'otros_artropodos'
          ? art.id.includes('ciem') || art.id.includes('mil')
            ? 'Miriápodos'
            : 'Otros grupos'
          : 'Insectos';
    items.push({
      id: `arthropod:${art.id}`,
      name: art.name,
      category: 'artropodos',
      subcategory: subLabel,
      kind: 'arthropod',
      expansion: 'Arthropod & Micro World',
      supportedEngines: ['pedro', 'micro'],
      accentColor: '#eab308',
      badgeText: subLabel,
      summary: `${art.name} · artrópodo con locomoción multipata y soporte macro.`,
      launch: { section: 'animales', animalMode: 'arthropods', speciesId: art.id },
    });
  }

  // 4. CRIATURAS
  for (const cr of CREATURE_CATALOG) {
    const sub =
      cr.category === 'zombis'
        ? 'Zombis'
        : cr.category === 'esqueletos'
          ? 'Esqueletos'
          : cr.category === 'sobrenaturales'
            ? 'Recursos de terror'
            : cr.category === 'bestias' || cr.category === 'extraterrestres'
              ? 'Criaturas ficticias'
              : 'Entidades';
    items.push({
      id: `creature:${cr.id}`,
      name: cr.name,
      category: 'criaturas',
      subcategory: sub,
      kind: 'creature',
      expansion: 'Creature Engine 1.0',
      supportedEngines: ['pedro'],
      accentColor: '#ef4444',
      badgeText: sub,
      summary: cr.description || 'Criatura 3D con accesorios y estados de transformación.',
      launch: { section: 'criaturas', speciesId: cr.id },
    });
  }

  // 5. ESCENARIOS
  items.push(
    {
      id: 'scenario:casa',
      name: 'Casa conectada de Pedro',
      category: 'escenarios',
      subcategory: 'Domésticos',
      kind: 'scenario',
      expansion: 'Escenarios Base',
      supportedEngines: ['pedro'],
      accentColor: '#38bdf8',
      badgeText: 'Doméstico',
      summary: 'Casa completa con habitaciones, puertas interactivas, modo día/noche y editor de escena.',
      launch: { section: 'casa', scenarioId: 'casa' },
    },
    {
      id: 'scenario:ultimo_tren',
      name: 'El Último Tren',
      category: 'escenarios',
      subcategory: 'Naturales',
      kind: 'scenario',
      expansion: 'Escenarios Base',
      supportedEngines: ['pedro'],
      accentColor: '#0ea5e9',
      badgeText: 'Exterior',
      summary: 'Bosque matinal, vía férrea, tren completo, aves y grupos con visibilidad controlable.',
      launch: { section: 'casa', scenarioId: 'ultimo_tren' },
    }
  );

  for (const hId of HISTORICAL_SCENARIO_IDS) {
    const meta = HISTORICAL_SCENARIO_META[hId];
    items.push({
      id: `scenario:hist_${hId}`,
      name: meta.label,
      category: 'escenarios',
      subcategory: hId === 'bano_moderno' ? 'Domésticos' : 'Históricos',
      kind: 'scenario',
      expansion: 'Civilizaciones Históricas',
      supportedEngines: ['pedro'],
      accentColor: '#d97706',
      badgeText: 'Histórico',
      summary: `${meta.label} (${meta.civilization}) · escenario histórico cinematográfico.`,
      launch: { section: 'historia', scenarioId: hId },
    });
  }

  for (const sector of CITY_SECTORS) {
    items.push({
      id: `scenario:urban_sector_${sector.id}`,
      name: sector.label,
      category: 'escenarios',
      subcategory: 'Urbanos',
      kind: 'scenario',
      expansion: 'Narrativa Urbana 3D',
      supportedEngines: ['urban'],
      accentColor: '#6366f1',
      badgeText: 'Urbano 3D',
      summary: sector.description || 'Sector modular del motor narrativo urbano.',
      launch: { section: 'narrativa', scenarioId: sector.id },
    });
  }

  for (const interior of NARRATIVE_INTERIORS) {
    items.push({
      id: `scenario:urban_int_${interior.id}`,
      name: interior.label,
      category: 'escenarios',
      subcategory: 'Urbanos',
      kind: 'scenario',
      expansion: 'Narrativa Urbana 3D',
      supportedEngines: ['urban'],
      accentColor: '#818cf8',
      badgeText: 'Interior',
      summary: interior.description || 'Interior narrativo preparado para escenas de diálogo.',
      launch: { section: 'narrativa', scenarioId: interior.id },
    });
  }

  for (const ms of MICRO_SCENARIOS) {
    items.push({
      id: `scenario:micro_${ms.id}`,
      name: ms.label,
      category: 'escenarios',
      subcategory: ms.id === 'hormiguero' ? 'Subterráneos' : 'Microscópicos',
      kind: 'scenario',
      expansion: 'Micro Mundo Vol. 01',
      supportedEngines: ['micro'],
      accentColor: '#f59e0b',
      badgeText: 'Escala 5 mm',
      summary: ms.summary || 'Escenario microscópico con física visual de tensión superficial y macro.',
      launch: { section: 'micro', scenarioId: ms.id },
    });
  }

  // 6. OBJETOS
  for (const [propId, prop] of Object.entries(PROP_CATALOG)) {
    const sub =
      prop.category === 'carretera_red'
        ? 'Vehículos'
        : prop.category === 'arquitectura_historica'
          ? 'Arquitectura'
          : prop.category === 'construccion_historica'
            ? 'Herramientas'
            : prop.category === 'escritorio_router' &&
                (propId.includes('monitor') ||
                  propId.includes('router') ||
                  propId.includes('keyboard') ||
                  propId.includes('mouse'))
              ? 'Tecnología'
              : 'Mobiliario';
    items.push({
      id: `prop:${propId}`,
      name: prop.label,
      category: 'objetos',
      subcategory: sub,
      kind: 'prop',
      expansion: 'Catálogo de Objetos 3D',
      supportedEngines: ['pedro'],
      accentColor: '#a855f7',
      badgeText: prop.dimensionLabel || sub,
      summary: `${prop.label} (${prop.dimensionLabel}) · objeto 3D listo para inspección y escena.`,
      launch: { section: 'objetos', propId },
    });
  }

  for (const veh of URBAN_VEHICLES) {
    items.push({
      id: `prop:urban_veh_${veh.id}`,
      name: veh.label,
      category: 'objetos',
      subcategory: 'Vehículos',
      kind: 'prop',
      expansion: 'Narrativa Urbana 3D',
      supportedEngines: ['urban'],
      accentColor: '#38bdf8',
      badgeText: 'Vehículo urbano',
      summary: 'Vehículo del sistema de tráfico nocturno de Narrativa Urbana.',
      launch: { section: 'narrativa', propId: veh.id },
    });
  }

  // 7. VESTUARIO (Uniformes + muestra ordenada de prendas del catálogo real)
  for (const uni of PROFESSION_UNIFORMS) {
    items.push({
      id: `wardrobe:uni_${uni.id}`,
      name: uni.name,
      category: 'vestuario',
      subcategory: 'Uniformes',
      kind: 'human',
      expansion: 'Vestidor ANIMA',
      supportedEngines: ['pedro'],
      accentColor: '#ec4899',
      badgeText: 'Uniforme',
      summary: `${uni.name} · conjunto profesional completo aplicable en Vestidor.`,
      launch: { section: 'vestidor', uniformId: uni.id },
    });
  }

  for (const hUni of HISTORICAL_UNIFORM_PRESETS) {
    items.push({
      id: `wardrobe:huni_${hUni.id}`,
      name: hUni.name,
      category: 'vestuario',
      subcategory: 'Ropa histórica',
      kind: 'human',
      expansion: 'Civilizaciones Históricas',
      supportedEngines: ['pedro'],
      accentColor: '#f59e0b',
      badgeText: 'Época',
      summary: `${hUni.name} · indumentaria histórica lista para equipar.`,
      launch: { section: 'vestidor', uniformId: hUni.id },
    });
  }

  for (const wItem of WARDROBE_CATALOG.slice(0, 28)) {
    const sub =
      wItem.slot === 'cabeza' || wItem.slot === 'rostro' || wItem.slot === 'cuello'
        ? 'Accesorios'
        : wItem.slot === 'torso_exterior' || wItem.slot === 'manos'
          ? 'Equipamiento'
          : 'Ropa cotidiana';
    items.push({
      id: `wardrobe:item_${wItem.id}`,
      name: wItem.label,
      category: 'vestuario',
      subcategory: sub,
      kind: 'human',
      expansion: 'Vestidor ANIMA',
      supportedEngines: ['pedro'],
      accentColor: '#f472b6',
      badgeText: wItem.slot,
      summary: `Prenda modular (${wItem.shortLabel}) compatible con personajes humanos.`,
      launch: { section: 'vestidor' },
    });
  }

  // 8. ANIMACIONES Y EFECTOS
  for (const mot of LOCOMOTION_MOTION_CATALOG) {
    items.push({
      id: `anim:loco_${mot.id}`,
      name: mot.label,
      category: 'animaciones_efectos',
      subcategory: 'Locomoción',
      kind: 'human',
      expansion: 'Locomotion Engine',
      supportedEngines: ['pedro'],
      accentColor: '#14b8a6',
      badgeText: mot.category || 'Locomoción',
      summary: `Ciclo procedural de locomoción (${mot.shortLabel}) con soporte IK.`,
      launch: { section: 'locomocion', actionId: mot.id },
    });
  }

  for (const act of HUMAN_ANIMATIONS) {
    items.push({
      id: `anim:human_${act}`,
      name: ANIMA_ACTION_LABELS[act] || act,
      category: 'animaciones_efectos',
      subcategory: 'Actuaciones',
      kind: 'human',
      expansion: 'Elenco ANIMA',
      supportedEngines: ['pedro'],
      accentColor: '#2dd4bf',
      badgeText: 'Actuación',
      summary: 'Animación de actuación humana aplicable al elenco principal y personalizado.',
      launch: { section: 'personajes', actionId: act },
    });
  }

  for (const mAct of MICRO_SURVIVAL_ACTIONS) {
    items.push({
      id: `anim:micro_${mAct.id}`,
      name: mAct.label,
      category: 'animaciones_efectos',
      subcategory: 'Interacciones',
      kind: 'arthropod',
      expansion: 'Micro Mundo Vol. 01',
      supportedEngines: ['micro'],
      accentColor: '#f59e0b',
      badgeText: 'Micro acción',
      summary: 'Acción de supervivencia a escala 5 mm dentro de Micro Mundo.',
      launch: { section: 'micro', actionId: mAct.id },
    });
  }

  for (const mInt of MICRO_INTERACTIONS) {
    items.push({
      id: `anim:micro_int_${mInt.id}`,
      name: mInt.label,
      category: 'animaciones_efectos',
      subcategory: 'Efectos ambientales',
      kind: 'scenario',
      expansion: 'Micro Mundo Vol. 01',
      supportedEngines: ['micro'],
      accentColor: '#38bdf8',
      badgeText: 'Interacción',
      summary: `${mInt.label} · interacción física y ambiental a escala microscópica.`,
      launch: { section: 'micro', actionId: mInt.id },
    });
  }

  // 9. PLANETAS Y ESPACIO (Planet Studio v1.0 — 12 Cuerpos principales + 9 Satélites naturales)
  for (const body of SOLAR_SYSTEM_CATALOG) {
    const subcat =
      body.category === 'estrella'
        ? 'Estrellas'
        : body.category === 'planeta_enano'
          ? 'Planetas enanos'
          : body.category === 'satelite'
            ? 'Satélites naturales'
            : 'Planetas del Sistema Solar';
    items.push({
      id: `planet:${body.id}`,
      name: body.name,
      category: 'planetas',
      subcategory: subcat,
      kind: 'planet',
      expansion: 'Planet Studio v1.0',
      supportedEngines: ['pedro'],
      accentColor: body.primaryColorHex,
      badgeText: subcat,
      summary: `${body.summary} (${body.scientificSource})`,
      launch: { section: 'casa', planetBodyId: body.id },
    });
  }

  // 10. PRODUCCIÓN 01/01 — «EL ÚLTIMO GOLPE» (Recursos permanentes reutilizables)
  items.push(
    {
      id: 'human:mateo_ultimo_golpe',
      name: 'Mateo (El último golpe)',
      category: 'humanos',
      subcategory: 'Personajes principales',
      kind: 'human',
      expansion: 'El último golpe · Prod. 01/01',
      supportedEngines: ['pedro'],
      accentColor: '#d97706',
      badgeText: 'Human Evolution 2.0',
      summary: 'Protagonista A adulto: chamarra removible, humor seco, rig de combate y perfil vocal ES-MX.',
      launch: { section: 'video', actionCinema: true, actionCinemaTimeSec: 6 },
    },
    {
      id: 'human:bruno_ultimo_golpe',
      name: 'Bruno (El último golpe)',
      category: 'humanos',
      subcategory: 'Personajes principales',
      kind: 'human',
      expansion: 'El último golpe · Prod. 01/01',
      supportedEngines: ['pedro'],
      accentColor: '#e11d48',
      badgeText: 'Human Evolution 2.0',
      summary: 'Protagonista B adulto: ágil y provocador, rig de combate 2.0 y perfil vocal ES-MX.',
      launch: { section: 'video', actionCinema: true, actionCinemaTimeSec: 28 },
    },
    {
      id: 'scenario:almacen_industrial_ultimo_golpe',
      name: 'Almacén industrial abandonado',
      category: 'escenarios',
      subcategory: 'Escenarios cinematográficos',
      kind: 'scenario',
      expansion: 'El último golpe · Prod. 01/01',
      supportedEngines: ['pedro'],
      accentColor: '#f59e0b',
      badgeText: 'Escenario 3D + Física',
      summary: 'Nave industrial con luz solar en tragaluces, lámparas colgantes, cajas físicas y salida iluminada.',
      launch: { section: 'video', actionCinema: true, actionCinemaTimeSec: 50 },
    }
  );

  for (const prop of WORLD_PHYSICS_DYNAMIC_PROPS) {
    items.push({
      id: `prop:physics_${prop.id}`,
      name: prop.name,
      category: 'objetos',
      subcategory: 'Objetos físicos dinámicos',
      kind: 'prop',
      expansion: 'World Physics 1.0',
      supportedEngines: ['pedro'],
      accentColor: '#a855f7',
      badgeText: `${prop.mass} kg`,
      summary: `Cuerpo rígido interactivo (${(prop.halfExtents[0] * 2).toFixed(2)}×${(prop.halfExtents[1] * 2).toFixed(2)}×${(prop.halfExtents[2] * 2).toFixed(2)} m) con gravedad, fricción y colisión real.`,
      launch: { section: 'video', actionCinema: true, actionCinemaTimeSec: 51 },
    });
  }

  for (const clip of COMBAT_ACTION_CATALOG) {
    items.push({
      id: `anim:combat_${clip.id}`,
      name: clip.label,
      category: 'animaciones_efectos',
      subcategory: 'Combate y acción',
      kind: 'human',
      expansion: 'Combat Engine 1.0',
      supportedEngines: ['pedro'],
      accentColor: '#ef4444',
      badgeText: `${clip.defaultDurationSec.toFixed(1)} s`,
      summary: `${clip.description} Compatible con cualquier humano de Human Studio.`,
      launch: { section: 'video', actionCinema: true, actionCinemaTimeSec: 28, actionId: clip.id },
    });
  }

  for (const vp of BUILT_IN_VOICE_PROFILES) {
    items.push({
      id: `voice:profile_${vp.id}`,
      name: `Voz · ${vp.name}`,
      category: 'animaciones_efectos',
      subcategory: 'Voces y perfiles vocales',
      kind: 'human',
      expansion: 'Voice Engine 1.1',
      supportedEngines: ['pedro'],
      accentColor: '#f59e0b',
      badgeText: `${vp.locale} · Klatt 1.1`,
      summary: `${vp.description} Motor G2P ES-LA + cascada 4 formantes 24 kHz WAV con Laboratorio de Pronunciación.`,
      launch: { section: 'cara_voz', voiceStudio: true, voiceProfileId: vp.id },
    });
  }

  items.push(
    {
      id: 'voice:pronunciation_lab_1_1',
      name: 'Laboratorio de Pronunciación (ES-LA)',
      category: 'animaciones_efectos',
      subcategory: 'Voces y perfiles vocales',
      kind: 'human',
      expansion: 'Voice Engine 1.1',
      supportedEngines: ['pedro'],
      accentColor: '#f59e0b',
      badgeText: 'AFI · v1.1 vs v1.0',
      summary: 'Banco permanente de vocales, consonantes, sílabas, palabras, oraciones y diálogos con comparación directa.',
      launch: { section: 'cara_voz', voiceStudio: true },
    },
    {
      id: 'cinema:ultimo_golpe_rev01',
      name: 'El último golpe — Revisión 01',
      category: 'escenarios',
      subcategory: 'Producciones cinematográficas',
      kind: 'scenario',
      expansion: 'Producción 01 · Rev. 01',
      supportedEngines: ['pedro'],
      accentColor: '#f59e0b',
      badgeText: 'Rev. 01 · 102 s',
      summary: 'Versión mejorada con Voice Engine 1.1, Music Engine 1.1, transiciones suaves, 21 cámaras y descarga resiliente.',
      launch: { section: 'video', actionCinema: true, actionCinemaTimeSec: 0, actionCinemaRevision: 'revision_01' },
    },
    {
      id: 'cinema:ultimo_golpe_original_v1',
      name: 'El último golpe — Original v1.0',
      category: 'escenarios',
      subcategory: 'Producciones cinematográficas',
      kind: 'scenario',
      expansion: 'Producción 01 · Original',
      supportedEngines: ['pedro'],
      accentColor: '#94a3b8',
      badgeText: 'Original v1.0',
      summary: 'Versión histórica conservada íntegra para comparación directa A/B frente a la Revisión 01.',
      launch: { section: 'video', actionCinema: true, actionCinemaTimeSec: 0, actionCinemaRevision: 'original_v1' },
    }
  );

  for (const sfx of SOUND_EFFECT_CATALOG) {
    items.push({
      id: `sfx:${sfx.id}`,
      name: sfx.label,
      category: 'animaciones_efectos',
      subcategory: 'Efectos de sonido (SFX)',
      kind: 'scenario',
      expansion: 'Sound FX Studio 2.0',
      supportedEngines: ['pedro'],
      accentColor: '#14b8a6',
      badgeText: sfx.fxCategory,
      summary: `${sfx.description} con control acústico, variantes y motor de capas (${sfx.defaultDurationSec.toFixed(2)} s).`,
      launch: { section: 'cara_voz', audioStudio: true, audioStudioTab: 'sfx' },
    });
  }

  items.push(
    {
      id: 'audio:studio_2_0_hub',
      name: 'AUDIO STUDIO 2.0 — Ecosistema Sonoro',
      category: 'animaciones_efectos',
      subcategory: 'AUDIO STUDIO 2.0',
      kind: 'scenario',
      expansion: 'Audio Studio 2.0',
      supportedEngines: ['pedro', 'urban', 'micro', 'subtitles'],
      accentColor: '#8b5cf6',
      badgeText: '6 estudios + ANIMA',
      summary: 'Hub independiente de Voice, Music, Sound FX, Audio Mixer, Dialogue, Subtitle Studio y Biblioteca Universal.',
      launch: { section: 'cara_voz', audioStudio: true, audioStudioTab: 'library' },
    },
    {
      id: 'cinema:frecuencia_404_demo',
      name: 'Frecuencia 404: El Inventario Nocturno',
      category: 'escenarios',
      subcategory: 'Producciones cinematográficas',
      kind: 'scenario',
      expansion: 'Audio Studio 2.0 · Demo',
      supportedEngines: ['pedro'],
      accentColor: '#8b5cf6',
      badgeText: 'Demo · 82 s',
      summary: 'Cortometraje original en el Observatorio Nocturno con Elena, Daniel y ENTIDAD-01 integrando los 6 motores de Audio Studio 2.0.',
      launch: { section: 'video', frecuencia404: true, frecuencia404TimeSec: 26.5 },
    },
    {
      id: 'cinema:algo_aprendiendo_horror',
      name: 'Algo está aprendiendo a ser humano',
      category: 'escenarios',
      subcategory: 'Producciones cinematográficas',
      kind: 'scenario',
      expansion: 'Voice Studio V1.0 · Terror',
      supportedEngines: ['pedro'],
      accentColor: '#e11d48',
      badgeText: 'Terror · 78 s',
      summary:
        'Cortometraje de terror psicológico / sci-fi (sin narrador) con Elena (Human Voice Engine), ENTIDAD-01 (núcleo original preservado) y reflejo anómalo 3D.',
      launch: { section: 'video', algoAprendiendo: true, algoAprendiendoTimeSec: 0 },
    },
    {
      id: 'effect:anomalous_mirror_reflection',
      name: 'Reflejo Anómalo en Espejo 3D',
      category: 'animaciones_efectos',
      subcategory: 'Recursos de terror',
      kind: 'scenario',
      expansion: 'Voice Studio V1.0 · Terror',
      supportedEngines: ['pedro'],
      accentColor: '#e11d48',
      badgeText: 'Espejo 3D',
      summary:
        'Controlador reutilizable de reflejo desacoplado: mantiene inmóvil el reflejo frente al cristal y activa una sonrisa independiente mientras el personaje retrocede.',
      launch: { section: 'video', algoAprendiendo: true, algoAprendiendoTimeSec: 62.4 },
    }
  );

  for (const preset of HORROR_LIGHTING_PRESETS) {
    items.push({
      id: `horror:light_${preset.id}`,
      name: `Iluminación · ${preset.label}`,
      category: 'escenarios',
      subcategory: 'Iluminación de terror',
      kind: 'scenario',
      expansion: 'Voice Studio V1.0 · Terror',
      supportedEngines: ['pedro'],
      accentColor: '#f43f5e',
      badgeText: 'Iluminación',
      summary: preset.description,
      launch: { section: 'video', algoAprendiendo: true, algoAprendiendoTimeSec: 40 },
    });
  }

  for (const actPreset of HORROR_ACTING_PRESETS) {
    items.push({
      id: `horror:acting_${actPreset.id}`,
      name: `Actuación · ${actPreset.label}`,
      category: 'animaciones_efectos',
      subcategory: 'Actuación de miedo y suspenso',
      kind: 'human',
      expansion: 'Voice Studio V1.0 · Terror',
      supportedEngines: ['pedro'],
      accentColor: '#fb7185',
      badgeText: actPreset.expression,
      summary: actPreset.description,
      launch: { section: 'video', algoAprendiendo: true, algoAprendiendoTimeSec: 56 },
    });
  }

  for (const foley of HORROR_FOLEY_PRESETS) {
    items.push({
      id: `horror:sfx_${foley.id}`,
      name: `Sonido · ${foley.label}`,
      category: 'animaciones_efectos',
      subcategory: 'Sonidos ambientales de terror',
      kind: 'scenario',
      expansion: 'Voice Studio V1.0 · Terror',
      supportedEngines: ['pedro'],
      accentColor: '#f43f5e',
      badgeText: `${foley.defaultDurationSec.toFixed(1)} s`,
      summary: foley.description,
      launch: { section: 'video', algoAprendiendo: true, algoAprendiendoTimeSec: 3.4 },
    });
  }

  for (const inst of MUSIC_INSTRUMENT_CATALOG) {
    items.push({
      id: `music:instrument_${inst.id}`,
      name: `Instrumento · ${inst.label}`,
      category: 'animaciones_efectos',
      subcategory: 'Music Studio 1.1',
      kind: 'scenario',
      expansion: 'Music Engine 1.1',
      supportedEngines: ['pedro'],
      accentColor: '#38bdf8',
      badgeText: inst.shortLabel,
      summary: `${inst.description} Disponible en Music Studio 1.1 con exportación estéreo WAV.`,
      launch: { section: 'cara_voz', musicStudio: true },
    });
  }

  for (const cue of DEFAULT_EL_ULTIMO_GOLPE_MUSIC_PLAN) {
    items.push({
      id: `music:${cue.id}`,
      name: `Música · ${cue.label}`,
      category: 'animaciones_efectos',
      subcategory: 'Música cinematográfica',
      kind: 'scenario',
      expansion: 'Music Engine 1.1',
      supportedEngines: ['pedro'],
      accentColor: '#38bdf8',
      badgeText: `${cue.startSec}–${cue.endSec} s`,
      summary: `Fase musical orquestada (${cue.phase}) con 9 instrumentos y reverb estéreo.`,
      launch: { section: 'video', actionCinema: true, actionCinemaTimeSec: cue.startSec },
    });
  }

  cachedStaticCatalog = items;
  return items;
}

export function buildFullResourceCatalog(custom?: CustomResourceSources): StudioResourceItem[] {
  const base = [...buildStaticResourceCatalog()];
  if (!custom) return base;

  const pushCustom = (
    list: readonly { id: string; name: string; speciesId?: string }[] | undefined,
    category: ResourceCategoryId,
    subcategory: string,
    kind: ResourceKindId,
    section: ViewerSection,
    animalMode?: ResourceLaunchPayload['animalMode']
  ) => {
    if (!list) return;
    for (const c of list) {
      base.unshift({
        id: `custom:${kind}:${c.id}`,
        name: c.name || 'Recurso personalizado',
        category,
        subcategory,
        kind,
        expansion: 'Personalizado',
        isCustom: true,
        supportedEngines: ['pedro'],
        accentColor: '#fb923c',
        badgeText: 'Personalizado',
        summary: `Recurso creado por el usuario en ${subcategory}.`,
        launch: { section, animalMode, characterId: c.id, speciesId: c.speciesId },
      });
    }
  };

  pushCustom(custom.customCharacters, 'humanos', 'Personajes personalizados', 'human', 'creador');
  pushCustom(custom.customAnimals, 'animales', 'Mamíferos', 'animal', 'animales', 'mammals');
  pushCustom(custom.customBirds, 'animales', 'Aves', 'bird', 'animales', 'birds');
  pushCustom(custom.customReptiles, 'animales', 'Reptiles', 'herp', 'animales', 'herps');
  pushCustom(custom.customAmphibians, 'animales', 'Anfibios', 'herp', 'animales', 'herps');
  pushCustom(custom.customAquatic, 'animales', 'Animales acuáticos', 'aquatic', 'animales', 'aquatic');
  pushCustom(custom.customArthropods, 'artropodos', 'Insectos', 'arthropod', 'animales', 'arthropods');
  pushCustom(custom.customCreatures, 'criaturas', 'Entidades', 'creature', 'criaturas');

  if (custom.customPlanets) {
    for (const p of custom.customPlanets) {
      base.unshift({
        id: `custom:planet:${p.id}`,
        name: p.name || 'Planeta personalizado',
        category: 'planetas',
        subcategory: 'Planetas personalizados',
        kind: 'planet',
        expansion: 'Planet Studio v1.0',
        isCustom: true,
        supportedEngines: ['pedro'],
        accentColor: '#38bdf8',
        badgeText: 'Personalizado',
        summary: 'Cuerpo celeste creado en Planet Studio.',
        launch: { section: 'casa', planetBodyId: p.id },
      });
    }
  }

  return base;
}

export function filterResources(
  items: readonly StudioResourceItem[],
  opts: ResourceFilterOptions
): StudioResourceItem[] {
  const q = (opts.query ?? '').trim().toLowerCase();
  const favSet = new Set(opts.favoriteIds ?? []);
  const recentOrder = new Map((opts.recentIds ?? []).map((id, idx) => [id, idx]));

  let filtered = items.filter((item) => {
    if (opts.category && opts.category !== 'all' && item.category !== opts.category) {
      return false;
    }
    if (opts.subcategory && opts.subcategory !== 'all' && item.subcategory !== opts.subcategory) {
      return false;
    }
    if (opts.expansion && opts.expansion !== 'all' && item.expansion !== opts.expansion) {
      return false;
    }
    if (opts.onlyFavorites && !favSet.has(item.id)) {
      return false;
    }
    if (opts.onlyRecent && !recentOrder.has(item.id)) {
      return false;
    }
    if (opts.onlyCustom && !item.isCustom) {
      return false;
    }
    if (q) {
      const hay = `${item.name} ${item.subcategory} ${item.expansion} ${item.summary} ${item.badgeText}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (opts.onlyRecent) {
    filtered = [...filtered].sort(
      (a, b) => (recentOrder.get(a.id) ?? 999) - (recentOrder.get(b.id) ?? 999)
    );
  } else if (opts.sortBy === 'name_asc') {
    filtered = [...filtered].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  } else if (opts.sortBy === 'name_desc') {
    filtered = [...filtered].sort((a, b) => b.name.localeCompare(a.name, 'es'));
  }

  return filtered;
}

export function listResourceExpansions(items: readonly StudioResourceItem[]): string[] {
  const set = new Set<string>();
  for (const it of items) set.add(it.expansion);
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
}

export function listSubcategoriesForCategory(
  items: readonly StudioResourceItem[],
  category: ResourceCategoryId | 'all'
): string[] {
  const set = new Set<string>();
  for (const it of items) {
    if (category === 'all' || it.category === category) {
      set.add(it.subcategory);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
}
