/**
 * FILMOTECA CATALOG — Scalable Short-Film & Editable Demo Registry
 * Pedro Unified Studio · Production Patch 01.4
 *
 * Centraliza todos los cortometrajes existentes y producciones editables del estudio
 * para que la barra superior de Estudio no se sature a medida que crece el catálogo.
 */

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

export const FILMOTECA_CATALOG: readonly FilmotecaEntry[] = [
  {
    id: 'film-salto-mirador',
    launchKey: 'salto_mirador',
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
    title: 'Frecuencia 404: El Inventario Nocturno',
    subtitle: 'Producción oficial de AUDIO STUDIO 2.0',
    category: 'ciencia_ficcion',
    categoryLabel: 'Ciencia ficción',
    durationLabel: '~106 s',
    castLabel: 'Elena · Daniel · ENTIDAD-01',
    engineBadge: 'AUDIO STUDIO 2.0 · Dialogue Engine 2.1',
    revisionLabel: 'V2.1',
    description:
      'Elena y Daniel investigan una transmisión anómala en el observatorio cuando ENTIDAD-01 responde desde la consola holográfica. 11 diálogos sincronizados sin solapamientos.',
    accentColor: 'violet',
    featured: true,
  },
  {
    id: 'film-voz-viva-v2',
    launchKey: 'voz_viva_demo',
    title: 'Voz Viva · Voice Engine 2.0',
    subtitle: 'Demo audiovisual de voz humana ES-MX',
    category: 'demos_editables',
    categoryLabel: 'Demo de voz',
    durationLabel: '~42 s',
    castLabel: 'Elena · Daniel',
    engineBadge: 'Voice Engine 2.0 · Dialogue Engine 2.1',
    revisionLabel: 'V2.0',
    description:
      'Elena y Daniel en el observatorio: humor, sorpresa, nerviosismo, afecto y tranquilidad con la nueva voz humana (fuente glotal LF, prosodia ES-MX y actuación emocional). Lip sync, subtítulos, mezcla y exportación de video con audio.',
    accentColor: 'emerald',
    featured: true,
  },
  {
    id: 'film-platica-entrada-hp21',
    launchKey: 'platica_entrada',
    title: 'Plática antes de entrar',
    subtitle: 'Human Presence 2.2 · actuación humana semirrealista',
    category: 'demos_editables',
    categoryLabel: 'Human Presence 2.2',
    durationLabel: '~55 s',
    castLabel: 'Elena · Daniel',
    engineBadge: 'Human Presence 2.2 · Voice Engine 2.0',
    revisionLabel: 'HP2.2 r2',
    description:
      'Daniel espera nervioso junto a la entrada de La Aurora; Elena llega tranquila y sonriente. Rostro con boca integrada, miradas y parpadeo natural, manos y gestos pequeños, humor ligero, pausas y entrada final juntos. Lip sync, subtítulos, mezcla y exportación de video.',
    accentColor: 'orange',
    featured: true,
  },
  {
    id: 'film-algo-aprendiendo',
    launchKey: 'algo_aprendiendo',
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
