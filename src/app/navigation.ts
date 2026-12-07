import type { ViewerSection } from '../components/PedroViewport';

export type StudioAreaId = 'inicio' | 'recursos' | 'taller' | 'estudio' | 'exportar';

export type StudioTheme = 'dark' | 'light';

export type StudioExperienceMode = 'simple' | 'pro';

export type SmartPanelState = 'closed' | 'compact' | 'medium' | 'expanded';

export type StudioEngineId = 'pedro' | 'urban' | 'micro' | 'subtitles';

export type ResourceKindId =
  | 'human'
  | 'animal'
  | 'bird'
  | 'herp'
  | 'aquatic'
  | 'arthropod'
  | 'creature'
  | 'prop'
  | 'scenario'
  | 'planet';

export type TallerToolId =
  | 'creador_humanos'
  | 'creador_animales'
  | 'creador_artropodos'
  | 'creador_criaturas'
  | 'vestidor'
  | 'anatomia'
  | 'veterinaria'
  | 'laboratorio_facial'
  | 'voz_lipsync'
  | 'audio_studio'
  | 'voice_studio'
  | 'music_studio'
  | 'locomocion'
  | 'vuelo'
  | 'comportamiento'
  | 'edicion_objetos'
  | 'escenarios_taller'
  | 'planet_studio';

export type EstudioSubTabId =
  | 'proyecto'
  | 'escenarios'
  | 'elenco'
  | 'objetos'
  | 'animaciones'
  | 'interacciones'
  | 'camaras'
  | 'iluminacion'
  | 'efectos'
  | 'audio'
  | 'dialogos'
  | 'subtitulos'
  | 'linea_temporal';

export type ExportCategoryId =
  | 'video_final'
  | 'grabacion_escena'
  | 'captura_imagen'
  | 'modelo_glb'
  | 'proyecto_editable'
  | 'subtitulos'
  | 'recursos_individuales'
  | 'paquetes_anima';

export type InspectorBlockId =
  | 'transformacion'
  | 'apariencia'
  | 'animacion'
  | 'actuacion'
  | 'comportamiento'
  | 'avanzado';

export interface StudioAreaDescriptor {
  id: StudioAreaId;
  label: string;
  shortLabel: string;
  description: string;
  order: number;
}

export const STUDIO_AREAS: readonly StudioAreaDescriptor[] = [
  {
    id: 'inicio',
    label: 'Inicio',
    shortLabel: 'Inicio',
    description: 'Proyectos recientes, demos cinematográficas, favoritos e importación rápida.',
    order: 1,
  },
  {
    id: 'recursos',
    label: 'Recursos',
    shortLabel: 'Recursos',
    description: 'Biblioteca visual centralizada de personajes, animales, artrópodos, criaturas, escenarios y utilería.',
    order: 2,
  },
  {
    id: 'taller',
    label: 'Taller',
    shortLabel: 'Taller',
    description: 'Herramientas contextuales de creación, vestuario, anatomía, rostro, voz y movimiento.',
    order: 3,
  },
  {
    id: 'estudio',
    label: 'Estudio',
    shortLabel: 'Estudio',
    description: 'Producción cinematográfica, motores 3D, cámaras, audio, diálogos, subtítulos y línea temporal.',
    order: 4,
  },
  {
    id: 'exportar',
    label: 'Exportar',
    shortLabel: 'Exportar',
    description: 'Salidas de video final, grabación, capturas, GLB, proyectos, subtítulos y paquetes ANIMA.',
    order: 5,
  },
] as const;

export interface LegacySectionMapping {
  section: ViewerSection;
  legacyLabel: string;
  area: StudioAreaId;
  engine: StudioEngineId;
  tallerTool?: TallerToolId;
  estudioTab?: EstudioSubTabId;
  defaultResourceKind: ResourceKindId;
  availableInSimpleMode: boolean;
  summary: string;
}

/**
 * Complete 1-to-1 correspondence table covering all 18 original top-level tabs.
 * Zero legacy sections are removed or orphaned.
 */
export const LEGACY_SECTION_MAP: Readonly<Record<ViewerSection, LegacySectionMapping>> = {
  pedro: {
    section: 'pedro',
    legacyLabel: 'Pedro',
    area: 'taller',
    engine: 'pedro',
    tallerTool: 'creador_humanos',
    defaultResourceKind: 'human',
    availableInSimpleMode: true,
    summary: 'Visor base de Pedro, piezas editables, poses y carga/comparación GLB.',
  },
  personajes: {
    section: 'personajes',
    legacyLabel: 'Elenco',
    area: 'estudio',
    engine: 'pedro',
    estudioTab: 'elenco',
    defaultResourceKind: 'human',
    availableInSimpleMode: true,
    summary: 'Elenco ANIMA (Pedro, Daniel, Elena, Leo, Rosa, mascotas y personalizados).',
  },
  creador: {
    section: 'creador',
    legacyLabel: 'Creador',
    area: 'taller',
    engine: 'pedro',
    tallerTool: 'creador_humanos',
    defaultResourceKind: 'human',
    availableInSimpleMode: true,
    summary: 'Creador paramétrico de personajes humanos con plantillas y guardado.',
  },
  animales: {
    section: 'animales',
    legacyLabel: 'Animales',
    area: 'taller',
    engine: 'pedro',
    tallerTool: 'creador_animales',
    defaultResourceKind: 'animal',
    availableInSimpleMode: true,
    summary: 'Creador de mamíferos, aves, reptiles, anfibios, vida acuática y artrópodos.',
  },
  criaturas: {
    section: 'criaturas',
    legacyLabel: 'Criaturas',
    area: 'taller',
    engine: 'pedro',
    tallerTool: 'creador_criaturas',
    defaultResourceKind: 'creature',
    availableInSimpleMode: true,
    summary: 'Motor de criaturas, zombis, esqueletos y entidades con transformaciones.',
  },
  anatomia: {
    section: 'anatomia',
    legacyLabel: 'Anatomía',
    area: 'taller',
    engine: 'pedro',
    tallerTool: 'anatomia',
    defaultResourceKind: 'human',
    availableInSimpleMode: false,
    summary: 'Laboratorio anatómico humano, veterinario y comparativo interactivo.',
  },
  vuelo: {
    section: 'vuelo',
    legacyLabel: 'Vuelo',
    area: 'taller',
    engine: 'pedro',
    tallerTool: 'vuelo',
    defaultResourceKind: 'bird',
    availableInSimpleMode: false,
    summary: 'Motor de vuelo aviar con aerodinámica, trayectorias y modos de cámara.',
  },
  locomocion: {
    section: 'locomocion',
    legacyLabel: 'Locomoción',
    area: 'taller',
    engine: 'pedro',
    tallerTool: 'locomocion',
    defaultResourceKind: 'human',
    availableInSimpleMode: false,
    summary: 'Laboratorio de locomoción humana con IK de piernas, pistas y velocidad.',
  },
  vestidor: {
    section: 'vestidor',
    legacyLabel: 'Vestidor',
    area: 'taller',
    engine: 'pedro',
    tallerTool: 'vestidor',
    defaultResourceKind: 'human',
    availableInSimpleMode: true,
    summary: 'Vestidor de prendas, uniformes, ropa histórica, accesorios y logotipos PNG.',
  },
  cara_voz: {
    section: 'cara_voz',
    legacyLabel: 'Voz',
    area: 'taller',
    engine: 'pedro',
    tallerTool: 'voz_lipsync',
    defaultResourceKind: 'human',
    availableInSimpleMode: true,
    summary: 'Expresiones rápidas de Pedro, visemas manuales y sincronización labial con audio.',
  },
  laboratorio: {
    section: 'laboratorio',
    legacyLabel: 'Laboratorio facial',
    area: 'taller',
    engine: 'pedro',
    tallerTool: 'laboratorio_facial',
    defaultResourceKind: 'human',
    availableInSimpleMode: false,
    summary: 'Laboratorio facial avanzado con microexpresiones, gestos y pista de voz.',
  },
  casa: {
    section: 'casa',
    legacyLabel: 'Escenarios',
    area: 'estudio',
    engine: 'pedro',
    estudioTab: 'escenarios',
    defaultResourceKind: 'scenario',
    availableInSimpleMode: true,
    summary: 'Escenarios interactivos (Casa conectada, El Último Tren) y editor de escena.',
  },
  historia: {
    section: 'historia',
    legacyLabel: 'Historia',
    area: 'estudio',
    engine: 'pedro',
    estudioTab: 'escenarios',
    defaultResourceKind: 'scenario',
    availableInSimpleMode: true,
    summary: 'Civilizaciones históricas (Constantinopla, Foro Romano, Campamento, Baño Moderno).',
  },
  narrativa: {
    section: 'narrativa',
    legacyLabel: 'Narrativa',
    area: 'estudio',
    engine: 'urban',
    estudioTab: 'linea_temporal',
    defaultResourceKind: 'scenario',
    availableInSimpleMode: true,
    summary: 'Motor Narrativo Urbano 3D con ciudad modular, interiores, ciencia del sueño y guion.',
  },
  subtitulos: {
    section: 'subtitulos',
    legacyLabel: 'Subtítulos',
    area: 'estudio',
    engine: 'subtitles',
    estudioTab: 'subtitulos',
    defaultResourceKind: 'scenario',
    availableInSimpleMode: true,
    summary: 'ANIMA Subtitle Studio para subtítulos dinámicos, estilos, tiempo y exportación SRT/ASS.',
  },
  micro: {
    section: 'micro',
    legacyLabel: 'Micro Mundo',
    area: 'estudio',
    engine: 'micro',
    estudioTab: 'escenarios',
    defaultResourceKind: 'arthropod',
    availableInSimpleMode: true,
    summary: 'Motor Micro Mundo Vol. 01: escala 5 mm, jardín gigante, hormiguero y cámara macro.',
  },
  video: {
    section: 'video',
    legacyLabel: 'Video',
    area: 'estudio',
    engine: 'pedro',
    estudioTab: 'linea_temporal',
    defaultResourceKind: 'scenario',
    availableInSimpleMode: true,
    summary: 'Estudio de Video 3D por tomas con cámaras clave, audio, encuadre y grabación.',
  },
  objetos: {
    section: 'objetos',
    legacyLabel: 'Objetos',
    area: 'taller',
    engine: 'pedro',
    tallerTool: 'edicion_objetos',
    defaultResourceKind: 'prop',
    availableInSimpleMode: true,
    summary: 'Inspector y edición de objetos 3D (escritorio, tecnología, tráfico, vehículos e historia).',
  },
};

export const ALL_LEGACY_SECTIONS: readonly ViewerSection[] = Object.keys(
  LEGACY_SECTION_MAP
) as ViewerSection[];

export interface TallerToolDescriptor {
  id: TallerToolId;
  label: string;
  shortLabel: string;
  targetSection: ViewerSection;
  animalMode?: 'mammals' | 'birds' | 'herps' | 'aquatic' | 'arthropods';
  anatomyTab?: 'humana' | 'veterinaria' | 'comparada';
  compatibleKinds: readonly ResourceKindId[];
  availableInSimpleMode: boolean;
  description: string;
}

export const TALLER_TOOLS: readonly TallerToolDescriptor[] = [
  {
    id: 'creador_humanos',
    label: 'Creador de humanos',
    shortLabel: 'Humanos',
    targetSection: 'creador',
    compatibleKinds: ['human'],
    availableInSimpleMode: true,
    description: 'Proporciones, rostro, cabello, piel y plantillas de personajes humanos.',
  },
  {
    id: 'vestidor',
    label: 'Vestidor',
    shortLabel: 'Vestidor',
    targetSection: 'vestidor',
    compatibleKinds: ['human'],
    availableInSimpleMode: true,
    description: 'Ropa cotidiana, uniformes, trajes históricos, accesorios y logotipos PNG.',
  },
  {
    id: 'voz_lipsync',
    label: 'Voz y sincronización labial',
    shortLabel: 'Voz y Lip-Sync',
    targetSection: 'cara_voz',
    compatibleKinds: ['human'],
    availableInSimpleMode: true,
    description: 'Expresiones rápidas, visemas y sincronización labial 3D a partir de audio.',
  },
  {
    id: 'audio_studio',
    label: 'AUDIO STUDIO 2.0',
    shortLabel: 'AUDIO STUDIO',
    targetSection: 'cara_voz',
    compatibleKinds: ['human', 'animal', 'bird', 'herp', 'aquatic', 'arthropod', 'creature', 'prop', 'scenario', 'planet'],
    availableInSimpleMode: true,
    description: 'Ecosistema unificado de producción sonora: Voice Studio, Music Studio, Sound FX Studio, Audio Mixer, Dialogue Studio, Subtitle Studio y Biblioteca Universal.',
  },
  {
    id: 'laboratorio_facial',
    label: 'Laboratorio facial',
    shortLabel: 'Lab facial',
    targetSection: 'laboratorio',
    compatibleKinds: ['human'],
    availableInSimpleMode: false,
    description: 'Mezcla avanzada de emociones, mirada, parpadeo y actuación facial.',
  },
  {
    id: 'locomocion',
    label: 'Locomoción',
    shortLabel: 'Locomoción',
    targetSection: 'locomocion',
    compatibleKinds: ['human', 'arthropod'],
    availableInSimpleMode: false,
    description: 'Ciclos de caminata, carrera, terrenos de prueba y cinemática inversa.',
  },
  {
    id: 'anatomia',
    label: 'Anatomía humana',
    shortLabel: 'Anatomía',
    targetSection: 'anatomia',
    anatomyTab: 'humana',
    compatibleKinds: ['human'],
    availableInSimpleMode: false,
    description: 'Capas anatómicas humanas, órganos interactivos y cortes didácticos.',
  },
  {
    id: 'creador_animales',
    label: 'Creador de animales',
    shortLabel: 'Animales',
    targetSection: 'animales',
    compatibleKinds: ['animal', 'bird', 'herp', 'aquatic'],
    availableInSimpleMode: true,
    description: 'Personalización de mamíferos, aves, reptiles, anfibios y vida acuática manteniendo la categoría activa.',
  },
  {
    id: 'veterinaria',
    label: 'Laboratorio veterinario',
    shortLabel: 'Veterinaria',
    targetSection: 'anatomia',
    anatomyTab: 'veterinaria',
    compatibleKinds: ['animal', 'bird', 'herp', 'aquatic'],
    availableInSimpleMode: false,
    description: 'Anatomía veterinaria por especie y comparación anatómica lado a lado.',
  },
  {
    id: 'vuelo',
    label: 'Vuelo',
    shortLabel: 'Vuelo',
    targetSection: 'vuelo',
    compatibleKinds: ['bird', 'arthropod'],
    availableInSimpleMode: false,
    description: 'Aerodinámica, planeo, aleteo, rutas por puntos y cámara de seguimiento.',
  },
  {
    id: 'creador_artropodos',
    label: 'Creador de artrópodos',
    shortLabel: 'Artrópodos',
    targetSection: 'animales',
    animalMode: 'arthropods',
    compatibleKinds: ['arthropod'],
    availableInSimpleMode: true,
    description: 'Morfología de insectos, arácnidos y miriápodos, cámara macro y superficies.',
  },
  {
    id: 'creador_criaturas',
    label: 'Creador de criaturas',
    shortLabel: 'Criaturas',
    targetSection: 'criaturas',
    compatibleKinds: ['creature'],
    availableInSimpleMode: true,
    description: 'Zombis, esqueletos, entidades de terror, accesorios y etapas de transformación.',
  },
  {
    id: 'comportamiento',
    label: 'Comportamiento',
    shortLabel: 'Conducta',
    targetSection: 'animales',
    compatibleKinds: ['animal', 'bird', 'herp', 'aquatic', 'arthropod', 'creature'],
    availableInSimpleMode: false,
    description: 'Estados de conducta autónoma, alertas, rutas y reacciones en el editor compatible.',
  },
  {
    id: 'escenarios_taller',
    label: 'Editor de escenarios',
    shortLabel: 'Escenarios',
    targetSection: 'casa',
    compatibleKinds: ['scenario'],
    availableInSimpleMode: true,
    description: 'Escenarios interactivos, iluminación y montaje espacial.',
  },
  {
    id: 'edicion_objetos',
    label: 'Edición de objetos',
    shortLabel: 'Objetos',
    targetSection: 'objetos',
    compatibleKinds: ['prop', 'scenario'],
    availableInSimpleMode: true,
    description: 'Pantallas, LEDs, colores de vehículos, utilería y colocación precisa.',
  },
  {
    id: 'planet_studio',
    label: 'Planet Studio v1.0',
    shortLabel: 'Planet Studio',
    targetSection: 'casa',
    compatibleKinds: ['planet'],
    availableInSimpleMode: true,
    description: 'Creación planetaria, Sistema Solar NASA/JPL, Earth Studio, mecánica orbital, gravedad e inercia.',
  },
] as const;

export interface EstudioTabDescriptor {
  id: EstudioSubTabId;
  label: string;
  shortLabel: string;
  defaultSection: ViewerSection;
  availableInSimpleMode: boolean;
}

export const ESTUDIO_SUBTABS: readonly EstudioTabDescriptor[] = [
  { id: 'proyecto', label: 'Proyecto', shortLabel: 'Proyecto', defaultSection: 'video', availableInSimpleMode: true },
  { id: 'escenarios', label: 'Escenarios', shortLabel: 'Escenarios', defaultSection: 'casa', availableInSimpleMode: true },
  { id: 'elenco', label: 'Elenco', shortLabel: 'Elenco', defaultSection: 'personajes', availableInSimpleMode: true },
  { id: 'objetos', label: 'Objetos', shortLabel: 'Objetos', defaultSection: 'objetos', availableInSimpleMode: true },
  { id: 'animaciones', label: 'Animaciones', shortLabel: 'Animaciones', defaultSection: 'personajes', availableInSimpleMode: true },
  { id: 'interacciones', label: 'Interacciones', shortLabel: 'Interacción', defaultSection: 'micro', availableInSimpleMode: false },
  { id: 'camaras', label: 'Cámaras', shortLabel: 'Cámaras', defaultSection: 'video', availableInSimpleMode: true },
  { id: 'iluminacion', label: 'Iluminación', shortLabel: 'Luz', defaultSection: 'casa', availableInSimpleMode: false },
  { id: 'efectos', label: 'Efectos', shortLabel: 'Efectos', defaultSection: 'micro', availableInSimpleMode: false },
  { id: 'audio', label: 'Audio', shortLabel: 'Audio', defaultSection: 'cara_voz', availableInSimpleMode: true },
  { id: 'dialogos', label: 'Diálogos', shortLabel: 'Diálogos', defaultSection: 'narrativa', availableInSimpleMode: false },
  { id: 'subtitulos', label: 'Subtítulos', shortLabel: 'Subtítulos', defaultSection: 'subtitulos', availableInSimpleMode: true },
  { id: 'linea_temporal', label: 'Línea temporal', shortLabel: 'Timeline', defaultSection: 'video', availableInSimpleMode: true },
] as const;

export function getAreaForSection(section: ViewerSection): StudioAreaId {
  return LEGACY_SECTION_MAP[section].area;
}

export function getEngineForSection(section: ViewerSection): StudioEngineId {
  return LEGACY_SECTION_MAP[section].engine;
}

export function getDefaultResourceKindForSection(
  section: ViewerSection,
  animalCreatorMode?: 'mammals' | 'birds' | 'herps' | 'aquatic' | 'arthropods'
): ResourceKindId {
  if (section === 'animales') {
    if (animalCreatorMode === 'birds') return 'bird';
    if (animalCreatorMode === 'herps') return 'herp';
    if (animalCreatorMode === 'aquatic') return 'aquatic';
    if (animalCreatorMode === 'arthropods') return 'arthropod';
    return 'animal';
  }
  return LEGACY_SECTION_MAP[section].defaultResourceKind;
}

/**
 * Returns ONLY workshop tools genuinely compatible with the currently selected resource kind.
 * Respects Simple vs Pro visibility without hiding the primary tool for that resource.
 */
export function getCompatibleTallerTools(
  kind: ResourceKindId,
  mode: StudioExperienceMode = 'pro'
): TallerToolDescriptor[] {
  const matching = TALLER_TOOLS.filter((tool) => tool.compatibleKinds.includes(kind));
  if (mode === 'pro') return matching;
  const simple = matching.filter((tool) => tool.availableInSimpleMode);
  return simple.length > 0 ? simple : matching.slice(0, 1);
}

export type AnimalCreatorModeId = 'mammals' | 'birds' | 'herps' | 'aquatic' | 'arthropods';

/**
 * Maps any Taller animal resource category to its exact Animal Creator mode,
 * preventing birds, herps, aquatic species, and arthropods from snapping back to 'mammals'.
 */
export function resolveAnimalCreatorModeForKind(
  kind: ResourceKindId
): AnimalCreatorModeId | null {
  switch (kind) {
    case 'animal':
      return 'mammals';
    case 'bird':
      return 'birds';
    case 'herp':
      return 'herps';
    case 'aquatic':
      return 'aquatic';
    case 'arthropod':
      return 'arthropods';
    default:
      return null;
  }
}

/**
 * Pure deterministic navigation resolver for Taller tools across all resource kinds.
 * Guarantees:
 * - Animal categories preserve their active species mode ('mammals'/'birds'/'herps'/'aquatic'/'arthropods').
 * - Creatures clicking 'comportamiento' stay in 'criaturas' (NEVER routed to incompatible 'animales').
 * - Scenarios resolve cleanly to 'casa' or 'objetos'.
 */
export function resolveTallerToolNavigation(
  tool: TallerToolDescriptor,
  resourceKind: ResourceKindId
): {
  targetSection: ViewerSection;
  animalMode?: AnimalCreatorModeId;
  anatomyTab?: 'humana' | 'veterinaria' | 'comparada';
  openAudioStudio?: boolean;
  openPlanetStudio?: boolean;
  openVoiceStudio?: boolean;
  openMusicStudio?: boolean;
} {
  if (tool.id === 'planet_studio') {
    return { targetSection: 'casa', openPlanetStudio: true };
  }
  if (tool.id === 'audio_studio') {
    return { targetSection: tool.targetSection, openAudioStudio: true };
  }
  if (tool.id === 'voice_studio') {
    return { targetSection: tool.targetSection, openVoiceStudio: true };
  }
  if (tool.id === 'music_studio') {
    return { targetSection: tool.targetSection, openMusicStudio: true };
  }

  // CRITICAL: Never send a creature to the incompatible animal editor!
  if (tool.id === 'comportamiento' && resourceKind === 'creature') {
    return { targetSection: 'criaturas' };
  }

  if (tool.id === 'creador_animales' || tool.id === 'comportamiento') {
    const mode = resolveAnimalCreatorModeForKind(resourceKind) ?? tool.animalMode;
    return {
      targetSection: 'animales',
      ...(mode ? { animalMode: mode } : {}),
    };
  }

  if (tool.id === 'anatomia' || tool.id === 'veterinaria') {
    return {
      targetSection: 'anatomia',
      anatomyTab: tool.anatomyTab ?? (resourceKind === 'human' ? 'humana' : 'veterinaria'),
    };
  }

  return {
    targetSection: tool.targetSection,
    ...(tool.animalMode ? { animalMode: tool.animalMode } : {}),
    ...(tool.anatomyTab ? { anatomyTab: tool.anatomyTab } : {}),
  };
}

/**
 * Returns ONLY Universal Inspector blocks supported by the active resource kind & experience mode.
 */
export function getCompatibleInspectorBlocks(
  kind: ResourceKindId,
  mode: StudioExperienceMode = 'pro'
): InspectorBlockId[] {
  const blocks: InspectorBlockId[] = ['transformacion', 'apariencia'];
  if (kind !== 'prop') {
    blocks.push('animacion');
  }
  if (kind === 'human') {
    blocks.push('actuacion');
  }
  if (
    kind === 'animal' ||
    kind === 'bird' ||
    kind === 'herp' ||
    kind === 'aquatic' ||
    kind === 'arthropod' ||
    kind === 'creature'
  ) {
    blocks.push('comportamiento');
  }
  if (mode === 'pro') {
    blocks.push('avanzado');
  }
  return blocks;
}

export function getEstudioTabsForMode(mode: StudioExperienceMode): EstudioTabDescriptor[] {
  if (mode === 'pro') return [...ESTUDIO_SUBTABS];
  return ESTUDIO_SUBTABS.filter((t) => t.availableInSimpleMode);
}

export function getNextPanelState(current: SmartPanelState): SmartPanelState {
  if (current === 'closed') return 'compact';
  if (current === 'compact') return 'medium';
  if (current === 'medium') return 'expanded';
  return 'closed';
}

export function getSmartPanelLabel(state: SmartPanelState): string {
  switch (state) {
    case 'closed':
      return 'Cerrado';
    case 'compact':
      return 'Compacto';
    case 'medium':
      return 'Intermedio';
    case 'expanded':
      return 'Expandido';
  }
}
