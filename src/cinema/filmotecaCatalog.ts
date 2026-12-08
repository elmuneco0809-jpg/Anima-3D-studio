/**
 * FILMOTECA CATALOG — Scalable Short-Film & Editable Demo Registry
 * Pedro Unified Studio · Production Patch 01.4
 *
 * Centraliza todos los cortometrajes existentes y producciones editables del estudio
 * para que la barra superior de Estudio no se sature a medida que crece el catálogo.
 */

import { getProductionDescriptor } from './productionDescriptors';

export type FilmotecaCategoryId =
  | 'todos'
  | 'accion'
  | 'ciencia_ficcion'
  | 'terror'
  | 'demos_editables';

export type FilmotecaLaunchKey =
  | 'salto_mirador'
  | 'ultimo_tren'
  | 'el_ultimo_golpe_rev01'
  | 'el_ultimo_golpe_v1'
  | 'frecuencia_404'
  | 'voz_viva_demo'
  | 'platica_entrada'
  | 'carrera_banqueta'
  | 'silla_archivo_insolito'
  | 'algo_aprendiendo'
  | 'demo_hormiga'
  | 'demo_ciudad'
  | 'demo_comedia';

export interface FilmotecaEntry {
  id: string;
  launchKey: FilmotecaLaunchKey;
  title: string;
  subtitle: string;
  category: Exclude<FilmotecaCategoryId, 'todos'>;
  categoryLabel: string;
  durationLabel: string;
  castLabel: string;
  engineBadge: string;
  revisionLabel: string;
  description: string;
  accentColor: 'amber' | 'violet' | 'rose' | 'emerald' | 'sky' | 'orange';
  featured?: boolean;
  /**
   * Filmoteca 2.0 (INF3.0): id del descriptor de producción. Si existe, título, revisión, motores y reparto salen
   * del descriptor (fuente única compartida con el workspace, el paquete ANIMA y los trabajos de exportación).
   */
  productionId?: string;
  /** `projectId` con el que la producción registra sus trabajos en el Universal Export Manager. */
  exportProjectId?: string;
}

/** Entrada tal como se declara: las que tienen descriptor no repiten título/revisión/motores/reparto. */
type FilmotecaEntrySource = Omit<FilmotecaEntry, 'title' | 'revisionLabel' | 'engineBadge' | 'castLabel'> &
  Partial<Pick<FilmotecaEntry, 'title' | 'revisionLabel' | 'engineBadge' | 'castLabel'>>;

export function resolveFilmotecaEntry(src: FilmotecaEntrySource): FilmotecaEntry {
  const d = src.productionId ? getProductionDescriptor(src.productionId) : undefined;
  const title = d?.title ?? src.title;
  const revisionLabel = d?.revisionLabel ?? src.revisionLabel;
  const engineBadge = d?.engineBadge ?? src.engineBadge;
  const castLabel = d ? d.cast.map((c) => c.name).join(' · ') : src.castLabel;
  if (!title || !revisionLabel || !engineBadge || !castLabel) {
    throw new Error(`Filmoteca: la entrada ${src.id} no tiene descriptor ni título/revisión/motores/reparto propios.`);
  }
  return { ...src, title, revisionLabel, engineBadge, castLabel };
}

export const FILMOTECA_CATEGORY_OPTIONS: readonly {
  id: FilmotecaCategoryId;
  label: string;
}[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'accion', label: 'Acción y comedia' },
  { id: 'ciencia_ficcion', label: 'Ciencia ficción' },
  { id: 'terror', label: 'Terror psicológico' },
  { id: 'demos_editables', label: 'Demos editables' },
];

const FILMOTECA_SOURCES: readonly FilmotecaEntrySource[] = [
  {
    id: 'film-salto-mirador',
    launchKey: 'salto_mirador',
    exportProjectId: 'salto_mirador',
    title: 'Salto en el Mirador',
    subtitle: 'Episodio de 1 minuto · Humanos Estilizados & Animaciones Complejas',
    category: 'accion',
    categoryLabel: 'Acción y aventura',
    durationLabel: '60 s',
    castLabel: 'Elena · Daniel',
    engineBadge: 'Humanos Rediseñados · Parkour · Escalada · IK · Expresiones',
    revisionLabel: 'Nuevo',
    description:
      'Atardecer dorado en la terraza del Mirador: salto parkour sobre barrera, escalada de plataforma, inspección de rodilla, empuje cooperativo, lanzamiento y atrapada aérea con IK y celebración choca esos cinco (^ ^).',
    accentColor: 'orange',
    featured: true,
  },
  {
    id: 'film-ultimo-tren-0004',
    launchKey: 'ultimo_tren',
    exportProjectId: 'ultimo_tren',
    title: 'Último Tren a las 00:04',
    subtitle: 'Episodio de 1 minuto · Humanos Low-Poly Realistas',
    category: 'accion',
    categoryLabel: 'Cine realista',
    durationLabel: '60 s',
    castLabel: 'Elena · Daniel',
    engineBadge: 'Humanos Low-Poly Realistas · IK · Dialogue 2.1',
    revisionLabel: 'Nuevo',
    description:
      'Encuentro nocturno bajo lluvia en el Andén 04 con humanos low-poly realistas de 7.4 cabezas, marcha biomecánica con péndulo de muñeca, entrega IK de maletín y llegada del Expreso Norte.',
    accentColor: 'sky',
    featured: true,
  },
  {
    id: 'film-el-ultimo-golpe-rev01',
    launchKey: 'el_ultimo_golpe_rev01',
    exportProjectId: 'el_ultimo_golpe',
    title: 'El último golpe',
    subtitle: 'Revisión 01 · Edición definitiva',
    category: 'accion',
    categoryLabel: 'Acción y comedia',
    durationLabel: '~110 s',
    castLabel: 'Mateo · Marcos',
    engineBadge: 'Human Evolution 2.0 · Física · Voice 1.1',
    revisionLabel: 'Rev 01',
    description:
      'Cortometraje de acción y humor físico en almacén nocturno con coreografía de combate, expresiones faciales, música cinematográfica y diálogos sin solapamientos.',
    accentColor: 'amber',
    featured: true,
  },
  {
    id: 'film-frecuencia-404',
    launchKey: 'frecuencia_404',
    productionId: 'frecuencia_404',
    exportProjectId: 'frecuencia_404',
    subtitle: 'Producción oficial de AUDIO STUDIO 2.0',
    category: 'ciencia_ficcion',
    categoryLabel: 'Ciencia ficción',
    durationLabel: '~106 s',
    description:
      'Elena y Daniel investigan una transmisión anómala en el observatorio cuando ENTIDAD-01 responde desde la consola holográfica. 11 diálogos sincronizados sin solapamientos.',
    accentColor: 'violet',
    featured: true,
  },
  {
    id: 'film-voz-viva-v2',
    launchKey: 'voz_viva_demo',
    productionId: 'voz_viva',
    exportProjectId: 'voz_viva',
    subtitle: 'Demo audiovisual de voz humana ES-MX',
    category: 'demos_editables',
    categoryLabel: 'Demo de voz',
    durationLabel: '~42 s',
    description:
      'Elena y Daniel en el observatorio: humor, sorpresa, nerviosismo, afecto y tranquilidad con la nueva voz humana (fuente glotal LF, prosodia ES-MX y actuación emocional). Lip sync, subtítulos, mezcla y exportación de video con audio.',
    accentColor: 'emerald',
    featured: true,
  },
  {
    id: 'film-platica-entrada-hp21',
    launchKey: 'platica_entrada',
    productionId: 'platica_entrada',
    exportProjectId: 'platica_entrada',
    subtitle: 'Human Presence 2.2 · actuación humana semirrealista',
    category: 'demos_editables',
    categoryLabel: 'Human Presence 2.2',
    durationLabel: '~55 s',
    description:
      'Daniel espera nervioso junto a la entrada de La Aurora; Elena llega tranquila y sonriente. Rostro con boca integrada, miradas y parpadeo natural, manos y gestos pequeños, humor ligero, pausas y entrada final juntos. Lip sync, subtítulos, mezcla y exportación de video.',
    accentColor: 'orange',
    featured: true,
  },
  {
    id: 'film-archivo-insolito-0407-silla',
    launchKey: 'silla_archivo_insolito',
    productionId: 'silla_archivo_insolito',
    exportProjectId: 'silla_archivo_insolito',
    subtitle: 'Archivo Insólito · Weekly Production 04/07 · 9:16',
    category: 'demos_editables',
    categoryLabel: 'Archivo Insólito',
    durationLabel: '36 s',
    description:
      'Documental científico absurdo y vertical: Daniel investiga una silla como si fuera tecnología revolucionaria. Narración maestra intacta, música propia (Music Engine 2.0), efectos propios, sentarse medido sin atravesar la silla, gráficos de biomecánica, subtítulos editables y línea de tiempo multipista.',
    accentColor: 'amber',
    featured: true,
  },
  {
    id: 'film-carrera-banqueta-hp23',
    launchKey: 'carrera_banqueta',
    productionId: 'carrera_banqueta',
    exportProjectId: 'carrera_banqueta',
    subtitle: 'Human Presence 2.3 · ropa atlética y carrera',
    category: 'demos_editables',
    categoryLabel: 'Human Presence 2.3',
    durationLabel: '~25 s',
    description:
      'Elena, con ropa atlética, llega corriendo por la banqueta y frena junto a Daniel (correr → trotar → caminar con pie plantado). Plática corta con humor, respiración agitada, y se va corriendo otra vez. Música, pasos sincronizados con los pies, lip sync, subtítulos y exportación de video.',
    accentColor: 'violet',
    featured: true,
  },
  {
    id: 'film-algo-aprendiendo',
    launchKey: 'algo_aprendiendo',
    exportProjectId: 'algo_aprendiendo',
    title: 'Algo está aprendiendo a ser humano',
    subtitle: 'Cortometraje experimental de terror psicológico',
    category: 'terror',
    categoryLabel: 'Terror psicológico',
    durationLabel: '~78 s',
    castLabel: 'Elena · ENTIDAD-01',
    engineBadge: 'Voice Studio Human & Creature V1.0',
    revisionLabel: 'V1.0',
    description:
      'Historia nocturna en el departamento de Elena con iluminación de parpadeo, espejo inquietante, interpretación vocal humana/entidad y cero narrador externo.',
    accentColor: 'rose',
    featured: true,
  },
  {
    id: 'film-el-ultimo-golpe-v1',
    launchKey: 'el_ultimo_golpe_v1',
    title: 'El último golpe (Original v1.0)',
    subtitle: 'Archivo histórico preservado',
    category: 'accion',
    categoryLabel: 'Acción y comedia',
    durationLabel: '~104 s',
    castLabel: 'Mateo · Marcos',
    engineBadge: 'Versión histórica v1.0',
    revisionLabel: 'v1.0',
    description:
      'Primera edición histórica de «El último golpe» conservada para comparación técnica frente a la Revisión 01.',
    accentColor: 'orange',
  },
  {
    id: 'demo-hormiga-micro',
    launchKey: 'demo_hormiga',
    title: 'Un día de hormiga',
    subtitle: 'Escena macro editable en Micro Mundo Vol. 01',
    category: 'demos_editables',
    categoryLabel: 'Demo editable',
    durationLabel: 'Interactiva',
    castLabel: 'Pedro miniatura · Escala 1:87',
    engineBadge: 'Motor Micro Mundo',
    revisionLabel: 'Editable',
    description:
      'Producción interactiva a escala miniatura con física de escala, iluminación macro y cámaras ajustables en tiempo real.',
    accentColor: 'emerald',
  },
  {
    id: 'demo-narrativa-urbana',
    launchKey: 'demo_ciudad',
    title: 'Episodio 01 — Narrativa Urbana',
    subtitle: 'Escena de calle y laboratorio cerebral 3D',
    category: 'demos_editables',
    categoryLabel: 'Demo editable',
    durationLabel: 'Interactiva',
    castLabel: 'Elenco urbano',
    engineBadge: 'Motor Narrativo Urbano',
    revisionLabel: 'Editable',
    description:
      'Secuencia narrativa urbana editable con línea temporal de cámaras, diálogos y vista anatómica cerebral integrada.',
    accentColor: 'sky',
  },
  {
    id: 'demo-comedia-video',
    launchKey: 'demo_comedia',
    title: 'Plantilla de Comedia (Video Studio)',
    subtitle: 'Secuencia multiperspectiva lista para editar',
    category: 'demos_editables',
    categoryLabel: 'Demo editable',
    durationLabel: 'Editable',
    castLabel: 'Elenco ANIMA',
    engineBadge: 'Video Studio',
    revisionLabel: 'Plantilla',
    description:
      'Proyecto base en Video Studio con planos preconfigurados y exportación unificada en 16:9 o 9:16.',
    accentColor: 'orange',
  },
];

export const FILMOTECA_CATALOG: readonly FilmotecaEntry[] = FILMOTECA_SOURCES.map(resolveFilmotecaEntry);

/** Filmoteca 2.0: trabajos del gestor que pertenecen a una ficha (activo en curso y último completado). */
export function filmotecaExportStatus<J extends { projectId: string; state: string; createdAtMs: number }>(
  entry: Pick<FilmotecaEntry, 'exportProjectId'>,
  jobs: readonly J[]
): { active: J | null; lastCompleted: J | null } {
  if (!entry.exportProjectId) return { active: null, lastCompleted: null };
  const mine = jobs.filter((j) => j.projectId === entry.exportProjectId).sort((a, b) => b.createdAtMs - a.createdAtMs);
  return {
    active: mine.find((j) => j.state === 'running' || j.state === 'queued') ?? null,
    lastCompleted: mine.find((j) => j.state === 'completed') ?? null,
  };
}

export function filterFilmotecaCatalog(
  category: FilmotecaCategoryId,
  query: string
): FilmotecaEntry[] {
  const normalized = query.trim().toLowerCase();
  return FILMOTECA_CATALOG.filter((entry) => {
    if (category !== 'todos' && entry.category !== category) return false;
    if (!normalized) return true;
    const haystack = [
      entry.title,
      entry.subtitle,
      entry.categoryLabel,
      entry.castLabel,
      entry.engineBadge,
      entry.description,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalized);
  });
}
