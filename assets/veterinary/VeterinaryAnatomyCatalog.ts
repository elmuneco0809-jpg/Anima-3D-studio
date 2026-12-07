/**
 * VeterinaryAnatomyCatalog.ts
 * Scientific Spanish veterinary anatomy taxonomy, documented references per species,
 * 12 layer definitions, 5 sensory magnified models, 8 comparative focuses,
 * 10 functional cinematic demos, and 4 built-in sequences.
 */

import {
  SPECIES_PHYSIOLOGY,
  createDefaultVeterinaryAnimationConfig,
  createDefaultVeterinaryLayerMap,
  type ComparativeAnatomyConfig,
  type ComparativeFocusId,
  type ComparativeSpeciesId,
  type SensoryStructureId,
  type VeterinaryAnatomyConfig,
  type VeterinaryCameraPresetId,
  type VeterinaryDemoId,
  type VeterinaryLayerId,
  type VeterinarySequenceConfig,
  type VeterinarySpeciesId,
  type VeterinarySystemId,
  type VeterinaryViewMode,
} from './VeterinaryAnatomyConfig';

export const VET_EDUCATIONAL_DISCLAIMER =
  'Herramienta educativa y cinematográfica para ANIMA 3D Studio. Representa anatomía veterinaria adulta simplificada: no sustituye atlas veterinarios especializados ni constituye un simulador clínico o biomecánico exacto. La sangre azul/roja y los impulsos nerviosos luminosos son convenciones didácticas.';

export interface VeterinarySpeciesProfile {
  id: VeterinarySpeciesId;
  name: string;
  scientificName: string;
  stanceLabel: string;
  digestiveType: string;
  respiratoryType: string;
  dentitionSummary: string;
  coatLabel: string;
  accentColor: string;
  coatHex: string;
  skinHex: string;
  heightMeters: number;
  bodyLengthMeters: number;
  sources: readonly string[];
  simplifications: string;
}

export const VETERINARY_SPECIES_PROFILES: Record<VeterinarySpeciesId, VeterinarySpeciesProfile> = {
  perro: {
    id: 'perro',
    name: 'Perro',
    scientificName: 'Canis lupus familiaris',
    stanceLabel: 'Cuadrúpedo digitígrado',
    digestiveType: 'Monogástrico carnívoro-omnívoro',
    respiratoryType: 'Pulmonar con diafragma muscular',
    dentitionSummary: '42 dientes permanentes: caninos largos y muelas carnasiales cortantes.',
    coatLabel: 'Pelaje canino',
    accentColor: '#b45309',
    coatHex: '#b68352',
    skinHex: '#d4a88c',
    heightMeters: SPECIES_PHYSIOLOGY.perro.heightMeters,
    bodyLengthMeters: SPECIES_PHYSIOLOGY.perro.bodyLengthMeters,
    sources: [
      'Evans & de Lahunta — Miller’s Anatomy of the Dog (Elsevier).',
      'König & Liebich — Anatomía de los Animales Domésticos (Panamericana).',
    ],
    simplifications:
      'Proporción mesocéfala adulta mediana (~0.62 m al hombro); deformaciones musculares y tránsito digestivo simplificados con fines didácticos.',
  },
  gato: {
    id: 'gato',
    name: 'Gato',
    scientificName: 'Felis catus',
    stanceLabel: 'Cuadrúpedo digitígrado ágil',
    digestiveType: 'Monogástrico carnívoro estricto (intestino corto)',
    respiratoryType: 'Pulmonar con diafragma y tráquea flexible',
    dentitionSummary: '30 dientes permanentes especializados en desgarro (sin molares trituradores planos).',
    coatLabel: 'Pelaje felino',
    accentColor: '#475569',
    coatHex: '#7d8590',
    skinHex: '#d8b4a6',
    heightMeters: SPECIES_PHYSIOLOGY.gato.heightMeters,
    bodyLengthMeters: SPECIES_PHYSIOLOGY.gato.bodyLengthMeters,
    sources: [
      'Hudson & Hamilton — Atlas of Feline Anatomy for Veterinarians (Teton NewMedia).',
      'Dyce, Sack & Wensing — Anatomía Veterinaria (Manual Moderno).',
    ],
    simplifications:
      'Clavícula vestigial y columna altamente flexible esquematizadas; la fase de salto ilustra grupos musculares principales sin simulación dinámica de fuerzas.',
  },
  caballo: {
    id: 'caballo',
    name: 'Caballo',
    scientificName: 'Equus ferus caballus',
    stanceLabel: 'Cuadrúpedo ungulígrado (monodáctilo, dedo III con casco)',
    digestiveType: 'Monogástrico fermentador de intestino posterior (ciego y colon mayor)',
    respiratoryType: 'Pulmonar de gran volumen con diafragma potente',
    dentitionSummary: '36–40 dientes hipsodontos con diastema amplio e incisivos cortadores.',
    coatLabel: 'Pelaje y crin equina',
    accentColor: '#7c2d12',
    coatHex: '#8d5333',
    skinHex: '#b98364',
    heightMeters: SPECIES_PHYSIOLOGY.caballo.heightMeters,
    bodyLengthMeters: SPECIES_PHYSIOLOGY.caballo.bodyLengthMeters,
    sources: [
      'Getty — Sisson y Grossman: Anatomía de los Animales Domésticos (Salvat/Elsevier).',
      'Budras, Sack & Röck — Anatomy of the Horse (Schlütersche).',
    ],
    simplifications:
      'Extremidad distal simplificada a huesos y articulaciones clave (carpo, caña, menudillo, cuartilla, tercera falange y casco); fermentación del intestino posterior representada mediante flujo estilizado.',
  },
  vaca: {
    id: 'vaca',
    name: 'Vaca',
    scientificName: 'Bos taurus',
    stanceLabel: 'Cuadrúpedo ungulígrado artiodáctilo (pezuña hendida, dedos III y IV)',
    digestiveType: 'Poligástrico rumiante (rumen, retículo, omaso y abomaso)',
    respiratoryType: 'Pulmonar con diafragma y bronquio traqueal craneal',
    dentitionSummary: '32 dientes con rodete dentario superior (sin incisivos superiores) y molares selenodontos.',
    coatLabel: 'Pelaje bovino',
    accentColor: '#1e293b',
    coatHex: '#ece9e2',
    skinHex: '#cfa694',
    heightMeters: SPECIES_PHYSIOLOGY.vaca.heightMeters,
    bodyLengthMeters: SPECIES_PHYSIOLOGY.vaca.bodyLengthMeters,
    sources: [
      'Budras & Habel — Bovine Anatomy (Schlütersche).',
      'König & Liebich — Anatomía de los Animales Domésticos (Panamericana).',
    ],
    simplifications:
      'Los cuatro compartimentos gástricos y el ciclo de ingestión-rumia se esquematizan para lectura tridimensional clara desde vista lateral izquierda/derecha.',
  },
  gallina: {
    id: 'gallina',
    name: 'Gallina',
    scientificName: 'Gallus gallus domesticus',
    stanceLabel: 'Bípedo aviar con alas articuladas y quilla esternal',
    digestiveType: 'Aviar sin dientes: pico, buche, proventrículo, molleja, ciegos y cloaca',
    respiratoryType: 'Aviar con pulmones rígidos, siringe y sacos aéreos (flujo unidireccional)',
    dentitionSummary: 'Sin dientes: pico córneo para prensión y molleja muscular para trituración mecánica.',
    coatLabel: 'Plumaje aviar',
    accentColor: '#b91c1c',
    coatHex: '#c97b42',
    skinHex: '#e4be97',
    heightMeters: SPECIES_PHYSIOLOGY.gallina.heightMeters,
    bodyLengthMeters: SPECIES_PHYSIOLOGY.gallina.bodyLengthMeters,
    sources: [
      'Nickel, Schummer & Seiferle — Anatomy of the Domestic Birds (Springer).',
      'King & McLelland — Birds: Their Structure and Function (Baillière Tindall).',
    ],
    simplifications:
      'Sacos aéreos agrupados en conjuntos craneales y caudales para claridad didáctica del flujo unidireccional aviar; sin vejiga urinaria (uréteres hacia cloaca).',
  },
};

export interface VeterinaryLayerMeta {
  id: VeterinaryLayerId;
  label: string;
  shortLabel: string;
  swatch: string;
}

export const VETERINARY_LAYERS_CATALOG: readonly VeterinaryLayerMeta[] = [
  { id: 'piel', label: 'Piel', shortLabel: 'Piel', swatch: '#d4a88c' },
  { id: 'pelaje_plumaje', label: 'Pelaje / Plumaje', shortLabel: 'Pelaje/Plumaje', swatch: '#9c6c46' },
  { id: 'tejido_adiposo', label: 'Tejido adiposo', shortLabel: 'Adiposo', swatch: '#e8c768' },
  { id: 'musculatura_superficial', label: 'Musculatura superficial', shortLabel: 'Músc. superf.', swatch: '#b84042' },
  { id: 'musculatura_profunda', label: 'Musculatura profunda', shortLabel: 'Músc. prof.', swatch: '#8a2b30' },
  { id: 'esqueleto', label: 'Esqueleto', shortLabel: 'Esqueleto', swatch: '#ece3d0' },
  { id: 'organos_internos', label: 'Órganos internos (maestro)', shortLabel: 'Órganos', swatch: '#c96f6b' },
  { id: 'sistema_digestivo', label: 'Sistema digestivo', shortLabel: 'Digestivo', swatch: '#d68262' },
  { id: 'sistema_respiratorio', label: 'Sistema respiratorio', shortLabel: 'Respiratorio', swatch: '#de90a0' },
  { id: 'sistema_circulatorio', label: 'Sistema circulatorio', shortLabel: 'Circulatorio', swatch: '#c92b37' },
  { id: 'sistema_nervioso', label: 'Sistema nervioso', shortLabel: 'Nervioso', swatch: '#f0cf5b' },
  { id: 'sistema_urinario', label: 'Sistema urinario', shortLabel: 'Urinario', swatch: '#9c4e40' },
];

export interface VeterinarySystemMeta {
  id: VeterinarySystemId;
  label: string;
  shortLabel: string;
  accent: string;
  layerIds: readonly VeterinaryLayerId[];
}

export const VETERINARY_SYSTEMS: readonly VeterinarySystemMeta[] = [
  {
    id: 'todos',
    label: 'Todos los sistemas',
    shortLabel: 'Todos',
    accent: '#0f766e',
    layerIds: ['esqueleto', 'organos_internos', 'sistema_digestivo', 'sistema_respiratorio', 'sistema_circulatorio', 'sistema_nervioso', 'sistema_urinario'],
  },
  { id: 'esqueletico', label: 'Sistema esquelético', shortLabel: 'Esqueleto', accent: '#a89a82', layerIds: ['esqueleto'] },
  { id: 'muscular', label: 'Sistema muscular', shortLabel: 'Músculos', accent: '#b84042', layerIds: ['musculatura_superficial', 'musculatura_profunda', 'esqueleto'] },
  { id: 'digestivo', label: 'Sistema digestivo', shortLabel: 'Digestivo', accent: '#c9714b', layerIds: ['organos_internos', 'sistema_digestivo'] },
  { id: 'respiratorio', label: 'Sistema respiratorio', shortLabel: 'Respiratorio', accent: '#d67488', layerIds: ['organos_internos', 'sistema_respiratorio'] },
  { id: 'circulatorio', label: 'Sistema circulatorio', shortLabel: 'Circulatorio', accent: '#c92b37', layerIds: ['organos_internos', 'sistema_circulatorio'] },
  { id: 'nervioso', label: 'Sistema nervioso', shortLabel: 'Nervioso', accent: '#ca8a04', layerIds: ['organos_internos', 'sistema_nervioso'] },
  { id: 'urinario', label: 'Sistema urinario', shortLabel: 'Urinario', accent: '#8c4438', layerIds: ['organos_internos', 'sistema_urinario'] },
];

export const VETERINARY_VIEW_MODES: readonly { id: VeterinaryViewMode; label: string; shortLabel: string }[] = [
  { id: 'animal_completo', label: 'Animal completo', shortLabel: 'Completo' },
  { id: 'transparencia_corporal', label: 'Transparencia corporal', shortLabel: 'Transparencia' },
  { id: 'rayos_x', label: 'Rayos X estilizados', shortLabel: 'Rayos X' },
  { id: 'organo_aislado', label: 'Órgano aislado', shortLabel: 'Aislado' },
  { id: 'por_sistemas', label: 'Vista por sistemas', shortLabel: 'Sistemas' },
  { id: 'vista_explosionada', label: 'Vista explosionada', shortLabel: 'Explosionada' },
  { id: 'corte_anatomico', label: 'Corte anatómico', shortLabel: 'Corte' },
  { id: 'camara_macro', label: 'Cámara macro sensorial', shortLabel: 'Macro sensorial' },
];

export const VETERINARY_CAMERA_PRESETS: readonly { id: VeterinaryCameraPresetId; label: string }[] = [
  { id: 'lateral', label: 'Lateral' },
  { id: 'frontal', label: 'Frontal' },
  { id: 'posterior', label: 'Posterior' },
  { id: 'dorsal', label: 'Dorsal' },
  { id: 'macro', label: 'Macro' },
];

export interface SensoryStructureMeta {
  id: SensoryStructureId;
  species: VeterinarySpeciesId;
  name: string;
  shortLabel: string;
  summary: string;
  internalParts: readonly string[];
  educationalNote: string;
}

export const SENSORY_STRUCTURES_CATALOG: readonly SensoryStructureMeta[] = [
  {
    id: 'ojo_felino',
    species: 'gato',
    name: 'Ojo felino',
    shortLabel: 'Ojo felino',
    summary:
      'Globo ocular adaptado a variaciones amplias de luz: pupila vertical elíptica, córnea prominente, cristalino amplio y tapetum lucidum reflectante detrás de la retina.',
    internalParts: ['Córnea', 'Iris con pupila vertical', 'Cristalino', 'Retina', 'Tapetum lucidum', 'Nervio óptico'],
    educationalNote:
      'Modelo educativo en corte transversal. No atribuye cifras absolutas de agudeza nocturna sin referencia experimental.',
  },
  {
    id: 'oido_canino',
    species: 'perro',
    name: 'Oído canino',
    shortLabel: 'Oído canino',
    summary:
      'Conducto auditivo externo en forma de L (porción vertical y horizontal) que conduce ondas sonoras hacia el tímpano, cadena de huesecillos y cóclea interna.',
    internalParts: ['Pabellón auricular', 'Conducto auditivo en L', 'Membrana timpánica', 'Huesecillos', 'Cóclea y canales semicirculares'],
    educationalNote:
      'Ilustra la geometría del conducto en L y la transmisión mecánica hacia el oído interno.',
  },
  {
    id: 'nariz_canina',
    species: 'perro',
    name: 'Nariz canina',
    shortLabel: 'Nariz canina',
    summary:
      'Cavidad nasal alargada con cornetes etmoidales plegados que incrementan la superficie del epitelio olfatorio conectado al bulbo olfatorio.',
    internalParts: ['Trufa y narinas', 'Cornetes nasales', 'Cornetes etmoidales', 'Epitelio olfatorio', 'Bulbo olfatorio'],
    educationalNote:
      'Representación esquemática del flujo aéreo y de los pliegues turbinales; evita comparaciones numéricas no verificadas.',
  },
  {
    id: 'ojo_equino',
    species: 'caballo',
    name: 'Ojo equino',
    shortLabel: 'Ojo equino',
    summary:
      'Ojo lateral de gran tamaño con pupila horizontal ovalada y cuerpos negros (corpora nigra) en el borde pupilar superior que modulan la entrada de luz solar.',
    internalParts: ['Córnea', 'Iris y pupila horizontal', 'Corpora nigra', 'Cristalino', 'Retina y tapetum', 'Nervio óptico'],
    educationalNote:
      'Destaca la disposición horizontal de la pupila característica de herbívoros de pastoreo.',
  },
  {
    id: 'ojo_aviar',
    species: 'gallina',
    name: 'Ojo aviar',
    shortLabel: 'Ojo aviar',
    summary:
      'Ojo proporcionalmente grande sostenido por un anillo de osículos esclerales y provisto de pecten oculi vascularizado que nutre la retina.',
    internalParts: ['Córnea', 'Anillo de osículos esclerales', 'Iris y cristalino', 'Pecten oculi', 'Retina', 'Nervio óptico'],
    educationalNote:
      'Muestra estructuras exclusivas o distintivas de aves como los osículos esclerales y el pecten oculi.',
  },
];

export interface VeterinaryOrganEntry {
  id: string;
  name: string;
  system: Exclude<VeterinarySystemId, 'todos'>;
  layer: VeterinaryLayerId;
  species: readonly VeterinarySpeciesId[];
  functionSummary: string;
  educationalNote?: string;
  explodeOffset: [number, number, number];
  defaultLabel?: boolean;
}

const ALL_MAMMALS: readonly VeterinarySpeciesId[] = ['perro', 'gato', 'caballo', 'vaca'];
const ALL_SPECIES: readonly VeterinarySpeciesId[] = ['perro', 'gato', 'caballo', 'vaca', 'gallina'];

export const VETERINARY_ORGAN_CATALOG: readonly VeterinaryOrganEntry[] = [
  // Skeletal
  {
    id: 'craneo',
    name: 'Cráneo',
    system: 'esqueletico',
    layer: 'esqueleto',
    species: ALL_SPECIES,
    functionSummary: 'Protege el encéfalo y órganos sensoriales; su forma refleja la dieta y la postura de cada especie.',
    explodeOffset: [0, 0.22, 0.24],
    defaultLabel: true,
  },
  {
    id: 'mandibula',
    name: 'Mandíbula y dentición',
    system: 'esqueletico',
    layer: 'esqueleto',
    species: ALL_MAMMALS,
    functionSummary: 'Articula la masticación y aloja las piezas dentales especializadas (carnasiales en carnívoros, molares hipsodontos/selenodontos en herbívoros).',
    explodeOffset: [0, -0.08, 0.26],
  },
  {
    id: 'pico_oseo',
    name: 'Pico córneo y maxilar',
    system: 'esqueletico',
    layer: 'esqueleto',
    species: ['gallina'],
    functionSummary: 'Estructura ligera sin dientes adaptada a la prensión de granos, semillas e insectos.',
    explodeOffset: [0, 0.08, 0.28],
    defaultLabel: true,
  },
  {
    id: 'columna_vertebral',
    name: 'Columna vertebral',
    system: 'esqueletico',
    layer: 'esqueleto',
    species: ALL_SPECIES,
    functionSummary: 'Eje axial articulado que protege la médula espinal y transmite el empuje locomotor (con sinsacro fusionado en aves).',
    explodeOffset: [0, 0.24, -0.04],
  },
  {
    id: 'vertebras_caudales',
    name: 'Vértebras caudales',
    system: 'esqueletico',
    layer: 'esqueleto',
    species: ALL_SPECIES,
    functionSummary: 'Prolongación caudal para equilibrio y comunicación en mamíferos; pigostilo corto soporte de timoneras en aves.',
    explodeOffset: [0, 0.14, -0.32],
  },
  {
    id: 'costillas_esternon',
    name: 'Costillas y esternón',
    system: 'esqueletico',
    layer: 'esqueleto',
    species: ALL_MAMMALS,
    functionSummary: 'Caja torácica que resguarda corazón y pulmones y participa en la mecánica respiratoria.',
    explodeOffset: [0.22, 0.04, 0.06],
  },
  {
    id: 'esternon_quilla',
    name: 'Esternón con quilla (carina)',
    system: 'esqueletico',
    layer: 'esqueleto',
    species: ['gallina'],
    functionSummary: 'Gran cresta esternal que proporciona superficie de inserción a los músculos pectorales del vuelo.',
    explodeOffset: [0, -0.22, 0.12],
    defaultLabel: true,
  },
  {
    id: 'cintura_escapular',
    name: 'Escápulas / Cintura escapular',
    system: 'esqueletico',
    layer: 'esqueleto',
    species: ALL_SPECIES,
    functionSummary: 'Conecta el tronco con extremidades anteriores o alas (en aves incluye escápula, coracoides y fúrcula).',
    explodeOffset: [0.24, 0.12, 0.12],
  },
  {
    id: 'pelvis',
    name: 'Pelvis',
    system: 'esqueletico',
    layer: 'esqueleto',
    species: ALL_SPECIES,
    functionSummary: 'Cintura pélvica que transfiere la propulsión de las extremidades posteriores a la columna vertebral.',
    explodeOffset: [0, 0.08, -0.24],
  },
  {
    id: 'extremidades_anteriores',
    name: 'Extremidades anteriores',
    system: 'esqueletico',
    layer: 'esqueleto',
    species: ALL_MAMMALS,
    functionSummary: 'Húmero, radio, cúbito, carpo, metacarpos y falanges (apoyo digitígrado en perro/gato; ungulígrado en caballo/vaca).',
    explodeOffset: [0.26, -0.1, 0.14],
    defaultLabel: true,
  },
  {
    id: 'alas_oseas',
    name: 'Esqueleto de las alas',
    system: 'esqueletico',
    layer: 'esqueleto',
    species: ['gallina'],
    functionSummary: 'Húmero, radio, ulna, carpometacarpo y dedos alares adaptados al plegado y batido del ala.',
    explodeOffset: [0.34, 0.14, 0.04],
    defaultLabel: true,
  },
  {
    id: 'extremidades_posteriores',
    name: 'Extremidades posteriores',
    system: 'esqueletico',
    layer: 'esqueleto',
    species: ALL_SPECIES,
    functionSummary: 'Fémur, rótula, tibia/fíbula (o tibiotarso y tarsometatarso en aves), tarso y falanges encargados de la propulsión.',
    explodeOffset: [0.24, -0.14, -0.18],
  },
  {
    id: 'casco_falanges',
    name: 'Casco y falanges distales',
    system: 'esqueletico',
    layer: 'esqueleto',
    species: ['caballo'],
    functionSummary: 'Dedo único (III): menudillo, cuartilla, tercera falange (hueso tejuelo) y cápsula córnea del casco que absorbe impactos.',
    explodeOffset: [0.18, -0.26, 0.12],
    defaultLabel: true,
  },
  {
    id: 'pezunas_hendidas',
    name: 'Pezuñas hendidas (dedos III y IV)',
    system: 'esqueletico',
    layer: 'esqueleto',
    species: ['vaca'],
    functionSummary: 'Extremidad artiodáctila con dos dedos funcionales (III y IV) recubiertos por pezuñas córneas pareadas.',
    explodeOffset: [0.18, -0.24, 0.1],
  },

  // Muscular
  {
    id: 'musculos_cuello_mandibula',
    name: 'Musculatura de cuello y mandíbula',
    system: 'muscular',
    layer: 'musculatura_superficial',
    species: ALL_SPECIES,
    functionSummary: 'Músculos maseteros, braquiocefálicos y esplenio que sostienen la cabeza y ejecutan la masticación o rumia.',
    explodeOffset: [0.16, 0.16, 0.22],
  },
  {
    id: 'musculos_espalda_torax',
    name: 'Musculatura de espalda y tórax',
    system: 'muscular',
    layer: 'musculatura_superficial',
    species: ALL_SPECIES,
    functionSummary: 'Trapecio, dorsal ancho y pectorales; en aves, el pectoral mayor y supracoracoideo impulsan el movimiento alar.',
    explodeOffset: [0.3, 0.14, 0.06],
  },
  {
    id: 'musculos_abdomen',
    name: 'Musculatura abdominal',
    system: 'muscular',
    layer: 'musculatura_profunda',
    species: ALL_SPECIES,
    functionSummary: 'Oblicuos, transverso y recto abdominal que sostienen las vísceras y colaboran en la espiración y flexión lumbar.',
    explodeOffset: [0.24, -0.14, 0.0],
  },
  {
    id: 'musculos_extremidades',
    name: 'Musculatura de extremidades y cola',
    system: 'muscular',
    layer: 'musculatura_superficial',
    species: ALL_SPECIES,
    functionSummary: 'Tríceps, bíceps, glúteos, cuádriceps, isquiotibiales y gastrocnemios responsables del caminar, trotar, correr o saltar.',
    educationalNote: 'Deformación muscular educativa simplificada durante la locomoción; no es un modelo biomecánico clínico.',
    explodeOffset: [0.32, -0.1, -0.14],
  },
  {
    id: 'musculos_profundos',
    name: 'Musculatura epaxial profunda',
    system: 'muscular',
    layer: 'musculatura_profunda',
    species: ALL_SPECIES,
    functionSummary: 'Músculos paravertebrales e intercostales profundos que estabilizan la columna y asisten la ventilación.',
    explodeOffset: [0.18, 0.22, -0.06],
  },

  // Digestive
  {
    id: 'esofago',
    name: 'Esófago',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ALL_SPECIES,
    functionSummary: 'Conducto muscular que transporta el alimento desde la faringe hacia el estómago (o hacia el buche en aves; bidireccional durante la rumia bovina).',
    explodeOffset: [0, 0.08, 0.24],
  },
  {
    id: 'estomago',
    name: 'Estómago',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ['perro', 'gato', 'caballo'],
    functionSummary: 'Cámara gástrica ácida y enzimática (proporcionalmente pequeña en el caballo y muy distensible en carnívoros).',
    explodeOffset: [-0.22, -0.04, 0.06],
    defaultLabel: true,
  },
  {
    id: 'rumen',
    name: 'Rumen (panza)',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ['vaca'],
    functionSummary: 'Gran cámara izquierda de fermentación microbiana de fibras vegetales; ocupa la mayor parte del abdomen izquierdo bovino.',
    explodeOffset: [-0.34, 0.04, -0.04],
    defaultLabel: true,
  },
  {
    id: 'reticulo',
    name: 'Retículo (redecilla)',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ['vaca'],
    functionSummary: 'Compartimento craneal unido al rumen que selecciona partículas y coordina la regurgitación del bolo en la rumia.',
    explodeOffset: [-0.24, -0.08, 0.18],
    defaultLabel: true,
  },
  {
    id: 'omaso',
    name: 'Omaso (librillo)',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ['vaca'],
    functionSummary: 'Cámara esférica con láminas internas encargada de absorber agua y ácidos grasos antes del paso al abomaso.',
    explodeOffset: [0.22, -0.06, 0.12],
    defaultLabel: true,
  },
  {
    id: 'abomaso',
    name: 'Abomaso (cuajar)',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ['vaca'],
    functionSummary: 'Estómago glandular verdadero del rumiante donde actúan el ácido clorhídrico y las enzimas digestivas.',
    explodeOffset: [0.24, -0.2, 0.06],
    defaultLabel: true,
  },
  {
    id: 'buche',
    name: 'Buche (ingluvio)',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ['gallina'],
    functionSummary: 'Dilatación esofágica en la base del cuello que almacena y humedece el alimento antes de pasar al proventrículo.',
    explodeOffset: [0, 0.02, 0.3],
    defaultLabel: true,
  },
  {
    id: 'proventriculo',
    name: 'Proventrículo',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ['gallina'],
    functionSummary: 'Estómago glandular aviar que secreta ácido y enzimas digestivas sobre el alimento humedecido.',
    explodeOffset: [-0.18, 0.0, 0.12],
  },
  {
    id: 'molleja',
    name: 'Molleja (ventrículo muscular)',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ['gallina'],
    functionSummary: 'Órgano de paredes musculares gruesas que tritura mecánicamente semillas y granos, supliendo la ausencia de dientes.',
    explodeOffset: [-0.26, -0.14, 0.04],
    defaultLabel: true,
  },
  {
    id: 'higado',
    name: 'Hígado',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ALL_SPECIES,
    functionSummary: 'Glándula metabólica clave que produce bilis, almacena glucógeno y depura sustancias absorbidas.',
    explodeOffset: [0.24, -0.02, 0.14],
  },
  {
    id: 'pancreas',
    name: 'Páncreas',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ALL_SPECIES,
    functionSummary: 'Glándula mixta que vierte enzimas digestivas al duodeno y regula la glucemia mediante hormonas.',
    explodeOffset: [0.16, -0.1, 0.04],
  },
  {
    id: 'intestino_delgado',
    name: 'Intestino delgado',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ALL_SPECIES,
    functionSummary: 'Duodeno, yeyuno e íleon encargados de la digestión enzimática y la absorción principal de nutrientes.',
    explodeOffset: [0.22, -0.16, -0.06],
  },
  {
    id: 'ciego_desarrollado',
    name: 'Ciego desarrollado',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ['caballo'],
    functionSummary: 'Gran cámara fermentativa en coma situada a la derecha del abdomen equino donde bacterias digieren celulosa.',
    explodeOffset: [0.34, -0.08, -0.12],
    defaultLabel: true,
  },
  {
    id: 'colon_mayor',
    name: 'Colon mayor',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ['caballo'],
    functionSummary: 'Asa plegada en herradura de gran capacidad que continúa la fermentación microbiana y absorbe agua y ácidos grasos volátiles.',
    explodeOffset: [-0.3, -0.2, 0.04],
    defaultLabel: true,
  },
  {
    id: 'colon_menor',
    name: 'Colon menor y recto',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ['caballo'],
    functionSummary: 'Absorbe agua residual y forma las bolas fecales antes de su eliminación por el recto.',
    explodeOffset: [-0.18, -0.06, -0.28],
  },
  {
    id: 'intestino_grueso',
    name: 'Intestino grueso y recto',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ['perro', 'gato', 'vaca'],
    functionSummary: 'Ciego, colon y recto encargados de absorber agua, electrolitos y conducir los residuos fecales.',
    explodeOffset: [-0.22, -0.14, -0.24],
  },
  {
    id: 'ciegos_cloaca',
    name: 'Ciegos pareados y cloaca',
    system: 'digestivo',
    layer: 'sistema_digestivo',
    species: ['gallina'],
    functionSummary: 'Dos sacos ciegos para fermentación limitada y absorción de agua que desembocan junto con el tracto urinario en la cloaca.',
    explodeOffset: [0, -0.12, -0.28],
  },

  // Respiratory
  {
    id: 'traquea',
    name: 'Tráquea y bronquios',
    system: 'respiratorio',
    layer: 'sistema_respiratorio',
    species: ALL_SPECIES,
    functionSummary: 'Conducto reforzado por anillos cartilaginosos que lleva el aire hacia los bronquios y pulmones.',
    explodeOffset: [0, 0.14, 0.22],
  },
  {
    id: 'siringe',
    name: 'Siringe',
    system: 'respiratorio',
    layer: 'sistema_respiratorio',
    species: ['gallina'],
    functionSummary: 'Órgano vocal exclusivo de las aves ubicado en la bifurcación traqueal.',
    explodeOffset: [0, 0.08, 0.24],
  },
  {
    id: 'pulmones',
    name: 'Pulmones',
    system: 'respiratorio',
    layer: 'sistema_respiratorio',
    species: ALL_SPECIES,
    functionSummary: 'Órganos de intercambio gaseoso O₂/CO₂ (expansibles en mamíferos; compactos y casi rígidos en aves).',
    explodeOffset: [0.24, 0.12, 0.12],
    defaultLabel: true,
  },
  {
    id: 'diafragma',
    name: 'Diafragma',
    system: 'respiratorio',
    layer: 'sistema_respiratorio',
    species: ALL_MAMMALS,
    functionSummary: 'Tabique musculotendinoso que separa tórax y abdomen e impulsa la inspiración al contraerse.',
    explodeOffset: [0, -0.14, 0.1],
  },
  {
    id: 'sacos_aereos',
    name: 'Sacos aéreos aviares',
    system: 'respiratorio',
    layer: 'sistema_respiratorio',
    species: ['gallina'],
    functionSummary: 'Reservorios de paredes finas (craneales y caudales) que actúan como fuelles para generar un flujo aéreo continuo a través de los pulmones.',
    educationalNote: 'A diferencia de los mamíferos, las aves carecen de diafragma muscular y ventilan sus pulmones mediante sacos aéreos.',
    explodeOffset: [0.28, -0.02, -0.14],
    defaultLabel: true,
  },

  // Circulatory
  {
    id: 'corazon',
    name: 'Corazón',
    system: 'circulatorio',
    layer: 'sistema_circulatorio',
    species: ALL_SPECIES,
    functionSummary: 'Bomba muscular de cuatro cámaras (dos aurículas y dos ventrículos) que impulsa la circulación pulmonar y sistémica.',
    educationalNote: 'Frecuencia cardíaca calibrada al rango normal de cada especie. Rojo/azul indica oxigenación con fines didácticos.',
    explodeOffset: [-0.2, -0.06, 0.22],
    defaultLabel: true,
  },
  {
    id: 'vasos_sanguineos',
    name: 'Aorta, venas cavas y circulación',
    system: 'circulatorio',
    layer: 'sistema_circulatorio',
    species: ALL_SPECIES,
    functionSummary: 'Red arterial sistémica y retorno venoso que distribuyen oxígeno y nutrientes hacia todos los tejidos.',
    educationalNote: 'La sangre real siempre es roja; el azul se usa como convención visual para sangre venosa poco oxigenada.',
    explodeOffset: [0, 0.14, -0.14],
  },

  // Nervous
  {
    id: 'cerebro',
    name: 'Cerebro y cerebelo',
    system: 'nervioso',
    layer: 'sistema_nervioso',
    species: ALL_SPECIES,
    functionSummary: 'Centro integrador de funciones sensoriales, memoria, movimiento voluntario y coordinación motora (cerebelo).',
    explodeOffset: [0, 0.28, 0.2],
    defaultLabel: true,
  },
  {
    id: 'medula_nervios',
    name: 'Médula espinal y nervios periféricos',
    system: 'nervioso',
    layer: 'sistema_nervioso',
    species: ALL_SPECIES,
    functionSummary: 'Conduce señales motoras, sensitivas y arcos reflejos entre el encéfalo, los órganos y la musculatura.',
    educationalNote: 'Los pulsos luminosos son una convención educativa estilizada para seguir la dirección de la señal nerviosa.',
    explodeOffset: [0, 0.22, -0.14],
  },

  // Urinary
  {
    id: 'rinones',
    name: 'Riñones',
    system: 'urinario',
    layer: 'sistema_urinario',
    species: ALL_SPECIES,
    functionSummary: 'Filtran la sangre para regular agua, sales y desechos nitrogenados (lobulados en vaca; trilobulados en el sinsacro en gallina).',
    explodeOffset: [0.22, 0.1, -0.18],
  },
  {
    id: 'vejiga_ureteres',
    name: 'Uréteres, vejiga urinaria y uretra',
    system: 'urinario',
    layer: 'sistema_urinario',
    species: ALL_MAMMALS,
    functionSummary: 'Los uréteres conducen la orina desde los riñones hacia la vejiga urinaria para su almacenamiento y eliminación por la uretra.',
    explodeOffset: [0, -0.18, -0.26],
  },
  {
    id: 'ureteres_cloaca_aviar',
    name: 'Uréteres y cloaca (sin vejiga)',
    system: 'urinario',
    layer: 'sistema_urinario',
    species: ['gallina'],
    functionSummary: 'En las gallinas no existe vejiga urinaria: los uréteres descargan ácido úrico semisólido directamente en la cloaca.',
    explodeOffset: [0, -0.14, -0.26],
  },
];

export function getVeterinaryOrgansForSpecies(species: VeterinarySpeciesId): VeterinaryOrganEntry[] {
  return VETERINARY_ORGAN_CATALOG.filter((o) => o.species.includes(species));
}

export function getVeterinaryOrganEntry(
  organId: string | null | undefined,
): VeterinaryOrganEntry | null {
  if (!organId) return null;
  return VETERINARY_ORGAN_CATALOG.find((o) => o.id === organId) ?? null;
}

export interface ComparativeFocusMeta {
  id: ComparativeFocusId;
  label: string;
  shortLabel: string;
  description: string;
}

export const COMPARATIVE_FOCUSES: readonly ComparativeFocusMeta[] = [
  {
    id: 'esqueletos',
    label: 'Esqueletos completos',
    shortLabel: 'Esqueletos',
    description: 'Postura axial, caja torácica, columna vertebral y proporciones óseas globales.',
  },
  {
    id: 'extremidades',
    label: 'Extremidades y apoyo',
    shortLabel: 'Extremidades',
    description: 'Plantígrado (humano), digitígrado (perro/gato), ungulígrado (caballo/vaca) y ala/pata aviar.',
  },
  {
    id: 'craneos',
    label: 'Cráneos',
    shortLabel: 'Cráneos',
    description: 'Relación entre caja craneal, órbitas oculares, hocico o pico córneo.',
  },
  {
    id: 'denticion',
    label: 'Dentición y mandíbula',
    shortLabel: 'Dentición',
    description: 'Omnívora humana, carnasial carnívora, hipsodonta equina, rodete bovino y pico sin dientes aviar.',
  },
  {
    id: 'digestivo',
    label: 'Sistemas digestivos',
    shortLabel: 'Digestivo',
    description: 'Monogástrico carnívoro/omnívoro vs fermentador posterior equino vs rumiante tetracameral vs buche y molleja aviar.',
  },
  {
    id: 'respiratorio',
    label: 'Sistemas respiratorios',
    shortLabel: 'Respiratorio',
    description: 'Pulmones expansibles con diafragma en mamíferos frente a pulmones rígidos y sacos aéreos en aves.',
  },
  {
    id: 'corazones',
    label: 'Corazones',
    shortLabel: 'Corazones',
    description: 'Tamaño relativo, orientación torácica y frecuencia cardíaca fisiológica según especie.',
  },
  {
    id: 'cerebros',
    label: 'Cerebros',
    shortLabel: 'Cerebros',
    description: 'Proporción del neocórtex, bulbos olfatorios, lóbulos ópticos y desarrollo cerebeloso.',
  },
];

export interface VeterinaryDemoSpec {
  id: VeterinaryDemoId;
  number: number;
  title: string;
  shortTitle: string;
  subtitle: string;
  opensComparative?: boolean;
  applyVet?: (prev: VeterinaryAnatomyConfig) => VeterinaryAnatomyConfig;
  applyComparative?: (prev: ComparativeAnatomyConfig) => ComparativeAnatomyConfig;
}

function makeLayersForFocus(overrides: Partial<Record<VeterinaryLayerId, { visible: boolean; opacity: number }>>) {
  const base = createDefaultVeterinaryLayerMap();
  for (const k of Object.keys(base) as VeterinaryLayerId[]) {
    base[k] = { visible: false, opacity: 0 };
  }
  for (const [k, v] of Object.entries(overrides)) {
    if (v) base[k as VeterinaryLayerId] = v;
  }
  return base;
}

export const VETERINARY_CINEMATIC_SEQUENCES: readonly VeterinarySequenceConfig[] = [
  {
    version: '1.0.0',
    id: 'vet_seq_canino_capas',
    name: 'Transición completa: Perro → Órganos',
    species: 'perro',
    description: 'Barrido cinematográfico desde el animal completo hasta el esqueleto y sus órganos internos activos.',
    durationSec: 12,
    loop: true,
    keyframes: [
      {
        timeSec: 0,
        label: 'Animal completo',
        cameraAzimuthDeg: 78,
        cameraElevationDeg: 10,
        cameraDistanceFactor: 1.08,
        targetYNormalized: 0.48,
        viewMode: 'animal_completo',
        explodeAmount: 0,
        cutPlaneDepth: 0,
        layerOpacities: {
          pelaje_plumaje: 1,
          piel: 0.95,
          esqueleto: 0.9,
          organos_internos: 1,
          sistema_circulatorio: 1,
          sistema_respiratorio: 0.92,
          sistema_digestivo: 0.95,
        },
        highlightOrganId: null,
      },
      {
        timeSec: 4,
        label: 'Transparencia y musculatura',
        cameraAzimuthDeg: 62,
        cameraElevationDeg: 8,
        cameraDistanceFactor: 0.96,
        targetYNormalized: 0.5,
        viewMode: 'transparencia_corporal',
        explodeAmount: 0,
        cutPlaneDepth: 0,
        layerOpacities: {
          pelaje_plumaje: 0.14,
          piel: 0.16,
          musculatura_superficial: 0.62,
          esqueleto: 0.92,
          organos_internos: 1,
          sistema_circulatorio: 1,
          sistema_respiratorio: 0.9,
          sistema_digestivo: 0.94,
        },
        highlightOrganId: 'musculos_extremidades',
      },
      {
        timeSec: 8,
        label: 'Órganos internos y corazón',
        cameraAzimuthDeg: 86,
        cameraElevationDeg: 6,
        cameraDistanceFactor: 0.72,
        targetYNormalized: 0.52,
        viewMode: 'transparencia_corporal',
        explodeAmount: 0.12,
        cutPlaneDepth: 0,
        layerOpacities: {
          pelaje_plumaje: 0.05,
          piel: 0.08,
          musculatura_superficial: 0,
          esqueleto: 0.42,
          organos_internos: 1,
          sistema_circulatorio: 1,
          sistema_respiratorio: 0.85,
          sistema_digestivo: 0.96,
          sistema_nervioso: 0.88,
          sistema_urinario: 0.9,
        },
        highlightOrganId: 'corazon',
      },
      {
        timeSec: 12,
        label: 'Cierre anatómico',
        cameraAzimuthDeg: 78,
        cameraElevationDeg: 10,
        cameraDistanceFactor: 1.08,
        targetYNormalized: 0.48,
        viewMode: 'animal_completo',
        explodeAmount: 0,
        cutPlaneDepth: 0,
        layerOpacities: {
          pelaje_plumaje: 1,
          piel: 0.95,
          esqueleto: 0.9,
          organos_internos: 1,
          sistema_circulatorio: 1,
        },
        highlightOrganId: null,
      },
    ],
  },
  {
    version: '1.0.0',
    id: 'vet_seq_vaca_rumia',
    name: 'Documental bovino: Ciclo de rumia',
    species: 'vaca',
    description: 'Recorrido cámara lateral izquierda sobre rumen, retículo, omaso y abomaso durante la rumia.',
    durationSec: 10,
    loop: true,
    keyframes: [
      {
        timeSec: 0,
        label: 'Silueta bovina',
        cameraAzimuthDeg: -84,
        cameraElevationDeg: 8,
        cameraDistanceFactor: 1.06,
        targetYNormalized: 0.48,
        viewMode: 'transparencia_corporal',
        explodeAmount: 0,
        cutPlaneDepth: 0,
        layerOpacities: { pelaje_plumaje: 0.25, piel: 0.16, esqueleto: 0.65, organos_internos: 1, sistema_digestivo: 1 },
        highlightOrganId: 'rumen',
      },
      {
        timeSec: 5,
        label: 'Cuatro compartimentos',
        cameraAzimuthDeg: -72,
        cameraElevationDeg: 4,
        cameraDistanceFactor: 0.78,
        targetYNormalized: 0.46,
        viewMode: 'transparencia_corporal',
        explodeAmount: 0.16,
        cutPlaneDepth: 0,
        layerOpacities: { pelaje_plumaje: 0.06, piel: 0.06, esqueleto: 0.35, organos_internos: 1, sistema_digestivo: 1 },
        highlightOrganId: 'reticulo',
      },
      {
        timeSec: 10,
        label: 'Retorno general',
        cameraAzimuthDeg: -84,
        cameraElevationDeg: 8,
        cameraDistanceFactor: 1.06,
        targetYNormalized: 0.48,
        viewMode: 'transparencia_corporal',
        explodeAmount: 0,
        cutPlaneDepth: 0,
        layerOpacities: { pelaje_plumaje: 0.25, piel: 0.16, esqueleto: 0.65, organos_internos: 1, sistema_digestivo: 1 },
        highlightOrganId: 'abomaso',
      },
    ],
  },
  {
    version: '1.0.0',
    id: 'vet_seq_gallina_respiracion',
    name: 'Flujo respiratorio aviar',
    species: 'gallina',
    description: 'Enfoque lateral en siringe, pulmones rígidos y sacos aéreos craneales y caudales.',
    durationSec: 9,
    loop: true,
    keyframes: [
      {
        timeSec: 0,
        label: 'Gallina en transparencia',
        cameraAzimuthDeg: 80,
        cameraElevationDeg: 10,
        cameraDistanceFactor: 1.0,
        targetYNormalized: 0.52,
        viewMode: 'transparencia_corporal',
        explodeAmount: 0,
        cutPlaneDepth: 0,
        layerOpacities: { pelaje_plumaje: 0.18, piel: 0.12, esqueleto: 0.52, organos_internos: 1, sistema_respiratorio: 1 },
        highlightOrganId: 'sacos_aereos',
      },
      {
        timeSec: 4.5,
        label: 'Acercamiento a pulmones y sacos',
        cameraAzimuthDeg: 68,
        cameraElevationDeg: 6,
        cameraDistanceFactor: 0.68,
        targetYNormalized: 0.54,
        viewMode: 'transparencia_corporal',
        explodeAmount: 0.08,
        cutPlaneDepth: 0,
        layerOpacities: { pelaje_plumaje: 0.04, piel: 0.05, esqueleto: 0.34, organos_internos: 1, sistema_respiratorio: 1 },
        highlightOrganId: 'pulmones',
      },
      {
        timeSec: 9,
        label: 'Vista lateral',
        cameraAzimuthDeg: 80,
        cameraElevationDeg: 10,
        cameraDistanceFactor: 1.0,
        targetYNormalized: 0.52,
        viewMode: 'transparencia_corporal',
        explodeAmount: 0,
        cutPlaneDepth: 0,
        layerOpacities: { pelaje_plumaje: 0.18, piel: 0.12, esqueleto: 0.52, organos_internos: 1, sistema_respiratorio: 1 },
        highlightOrganId: 'sacos_aereos',
      },
    ],
  },
];

export const VETERINARY_DEMOS: readonly VeterinaryDemoSpec[] = [
  {
    id: 'perro_esqueleto_caminando',
    number: 1,
    title: '1. Esqueleto de perro caminando',
    shortTitle: '1. Esqueleto perro',
    subtitle: 'Marcha digitígrada con articulaciones conectadas',
    applyVet: (prev) => ({
      ...prev,
      species: 'perro',
      activeSystem: 'esqueletico',
      viewMode: 'transparencia_corporal',
      selectedOrganId: 'extremidades_anteriores',
      isolatedOrganId: null,
      explodeAmount: 0,
      cutPlane: { ...prev.cutPlane, enabled: false },
      cameraPreset: 'lateral',
      activeDemoId: 'perro_esqueleto_caminando',
      activeSequenceId: null,
      layers: makeLayersForFocus({
        pelaje_plumaje: { visible: true, opacity: 0.12 },
        piel: { visible: true, opacity: 0.1 },
        esqueleto: { visible: true, opacity: 1.0 },
      }),
      animation: {
        ...createDefaultVeterinaryAnimationConfig('perro'),
        playing: true,
        locomotion: 'caminar',
      },
    }),
  },
  {
    id: 'gato_musculatura_salto',
    number: 2,
    title: '2. Musculatura felina durante un salto',
    shortTitle: '2. Salto felino',
    subtitle: 'Músculos activos de impulso posterior y lomo',
    applyVet: (prev) => ({
      ...prev,
      species: 'gato',
      activeSystem: 'muscular',
      viewMode: 'transparencia_corporal',
      selectedOrganId: 'musculos_extremidades',
      isolatedOrganId: null,
      explodeAmount: 0,
      cutPlane: { ...prev.cutPlane, enabled: false },
      cameraPreset: 'lateral',
      activeDemoId: 'gato_musculatura_salto',
      activeSequenceId: null,
      layers: makeLayersForFocus({
        pelaje_plumaje: { visible: true, opacity: 0.1 },
        musculatura_superficial: { visible: true, opacity: 0.94 },
        musculatura_profunda: { visible: true, opacity: 0.72 },
        esqueleto: { visible: true, opacity: 0.85 },
      }),
      animation: {
        ...createDefaultVeterinaryAnimationConfig('gato'),
        playing: true,
        locomotion: 'saltar',
        highlightActiveMuscles: true,
      },
    }),
  },
  {
    id: 'caballo_extremidades_trote',
    number: 3,
    title: '3. Extremidades de un caballo durante el trote',
    shortTitle: '3. Trote equino',
    subtitle: 'Articulaciones ungulígradas, caña, menudillo y casco',
    applyVet: (prev) => ({
      ...prev,
      species: 'caballo',
      activeSystem: 'esqueletico',
      viewMode: 'transparencia_corporal',
      selectedOrganId: 'casco_falanges',
      isolatedOrganId: null,
      explodeAmount: 0,
      cutPlane: { ...prev.cutPlane, enabled: false },
      cameraPreset: 'lateral',
      activeDemoId: 'caballo_extremidades_trote',
      activeSequenceId: null,
      layers: makeLayersForFocus({
        pelaje_plumaje: { visible: true, opacity: 0.12 },
        musculatura_superficial: { visible: true, opacity: 0.34 },
        esqueleto: { visible: true, opacity: 1.0 },
      }),
      animation: {
        ...createDefaultVeterinaryAnimationConfig('caballo'),
        playing: true,
        locomotion: 'trotar',
        highlightActiveMuscles: true,
      },
    }),
  },
  {
    id: 'vaca_recorrido_digestivo',
    number: 4,
    title: '4. Recorrido digestivo de una vaca',
    shortTitle: '4. Digestivo vaca',
    subtitle: 'Rumen, retículo, omaso, abomaso e intestinos',
    applyVet: (prev) => ({
      ...prev,
      species: 'vaca',
      activeSystem: 'digestivo',
      viewMode: 'transparencia_corporal',
      selectedOrganId: 'rumen',
      isolatedOrganId: null,
      explodeAmount: 0,
      cutPlane: { ...prev.cutPlane, enabled: false },
      cameraPreset: 'lateral',
      activeDemoId: 'vaca_recorrido_digestivo',
      activeSequenceId: null,
      layers: makeLayersForFocus({
        pelaje_plumaje: { visible: true, opacity: 0.12 },
        esqueleto: { visible: true, opacity: 0.36 },
        organos_internos: { visible: true, opacity: 1.0 },
        sistema_digestivo: { visible: true, opacity: 1.0 },
      }),
      animation: {
        ...createDefaultVeterinaryAnimationConfig('vaca'),
        playing: true,
        locomotion: 'respiracion',
        digestiveMode: 'ingestion_rumia',
      },
    }),
  },
  {
    id: 'vaca_proceso_rumia',
    number: 5,
    title: '5. Proceso de rumia',
    shortTitle: '5. Proceso rumia',
    subtitle: 'Regurgitación, remasticación lateral y redeglución',
    applyVet: (prev) => ({
      ...prev,
      species: 'vaca',
      activeSystem: 'digestivo',
      viewMode: 'transparencia_corporal',
      selectedOrganId: 'reticulo',
      isolatedOrganId: null,
      explodeAmount: 0,
      cutPlane: { ...prev.cutPlane, enabled: false },
      cameraPreset: 'lateral',
      activeDemoId: 'vaca_proceso_rumia',
      activeSequenceId: 'vet_seq_vaca_rumia',
      layers: makeLayersForFocus({
        pelaje_plumaje: { visible: true, opacity: 0.14 },
        esqueleto: { visible: true, opacity: 0.42 },
        organos_internos: { visible: true, opacity: 1.0 },
        sistema_digestivo: { visible: true, opacity: 1.0 },
      }),
      animation: {
        ...createDefaultVeterinaryAnimationConfig('vaca'),
        playing: true,
        locomotion: 'rumia',
        digestiveMode: 'ingestion_rumia',
      },
    }),
  },
  {
    id: 'gallina_molleja',
    number: 6,
    title: '6. Funcionamiento de la molleja de una gallina',
    shortTitle: '6. Molleja gallina',
    subtitle: 'Pico, buche, proventrículo y trituración en molleja',
    applyVet: (prev) => ({
      ...prev,
      species: 'gallina',
      activeSystem: 'digestivo',
      viewMode: 'transparencia_corporal',
      selectedOrganId: 'molleja',
      isolatedOrganId: null,
      explodeAmount: 0,
      cutPlane: { ...prev.cutPlane, enabled: false },
      cameraPreset: 'lateral',
      activeDemoId: 'gallina_molleja',
      activeSequenceId: null,
      layers: makeLayersForFocus({
        pelaje_plumaje: { visible: true, opacity: 0.14 },
        esqueleto: { visible: true, opacity: 0.36 },
        organos_internos: { visible: true, opacity: 1.0 },
        sistema_digestivo: { visible: true, opacity: 1.0 },
      }),
      animation: {
        ...createDefaultVeterinaryAnimationConfig('gallina'),
        playing: true,
        locomotion: 'respiracion',
        digestiveMode: 'trituracion_molleja',
      },
    }),
  },
  {
    id: 'gallina_respiracion_sacos',
    number: 7,
    title: '7. Respiración aviar y sacos aéreos',
    shortTitle: '7. Sacos aéreos',
    subtitle: 'Siringe, pulmones rígidos y flujo unidireccional',
    applyVet: (prev) => ({
      ...prev,
      species: 'gallina',
      activeSystem: 'respiratorio',
      viewMode: 'transparencia_corporal',
      selectedOrganId: 'sacos_aereos',
      isolatedOrganId: null,
      explodeAmount: 0,
      cutPlane: { ...prev.cutPlane, enabled: false },
      cameraPreset: 'lateral',
      activeDemoId: 'gallina_respiracion_sacos',
      activeSequenceId: 'vet_seq_gallina_respiracion',
      layers: makeLayersForFocus({
        pelaje_plumaje: { visible: true, opacity: 0.14 },
        esqueleto: { visible: true, opacity: 0.4 },
        organos_internos: { visible: true, opacity: 1.0 },
        sistema_respiratorio: { visible: true, opacity: 1.0 },
      }),
      animation: {
        ...createDefaultVeterinaryAnimationConfig('gallina'),
        playing: true,
        locomotion: 'mover_alas',
        respiratoryFlowActive: true,
      },
    }),
  },
  {
    id: 'perro_corazon_latiendo',
    number: 8,
    title: '8. Corazón canino latiendo',
    shortTitle: '8. Corazón perro',
    subtitle: 'Latido a ~88 lpm y circulación pulmonar y sistémica',
    applyVet: (prev) => ({
      ...prev,
      species: 'perro',
      activeSystem: 'circulatorio',
      viewMode: 'rayos_x',
      selectedOrganId: 'corazon',
      isolatedOrganId: null,
      explodeAmount: 0,
      cutPlane: { ...prev.cutPlane, enabled: false },
      cameraPreset: 'macro',
      activeDemoId: 'perro_corazon_latiendo',
      activeSequenceId: null,
      layers: makeLayersForFocus({
        piel: { visible: true, opacity: 0.12 },
        esqueleto: { visible: true, opacity: 0.36 },
        organos_internos: { visible: true, opacity: 1.0 },
        sistema_circulatorio: { visible: true, opacity: 1.0 },
      }),
      animation: {
        ...createDefaultVeterinaryAnimationConfig('perro'),
        playing: true,
        locomotion: 'respiracion',
        heartRateBpm: 88,
        circulationFlowActive: true,
      },
    }),
  },
  {
    id: 'comparacion_humano_felino',
    number: 9,
    title: '9. Comparación entre anatomía humana y felina',
    shortTitle: '9. Humano vs Gato',
    subtitle: 'Esqueleto bípedo plantígrado vs cuadrúpedo digitígrado',
    opensComparative: true,
    applyComparative: (prev) => ({
      ...prev,
      name: 'Comparación Humano vs Gato',
      leftSpecies: 'humano',
      rightSpecies: 'gato',
      focus: 'esqueletos',
      scaleMode: 'normalizada',
      viewStyle: 'transparencia',
      showLabels: true,
      playing: true,
    }),
  },
  {
    id: 'transicion_cinematografica_animal',
    number: 10,
    title: '10. Transición cinematográfica: animal → órganos',
    shortTitle: '10. Cine animal',
    subtitle: 'De pelaje completo a musculatura, esqueleto y vísceras',
    applyVet: (prev) => ({
      ...prev,
      species: 'perro',
      activeSystem: 'todos',
      viewMode: 'animal_completo',
      selectedOrganId: 'corazon',
      isolatedOrganId: null,
      explodeAmount: 0,
      cutPlane: { ...prev.cutPlane, enabled: false },
      cameraPreset: 'lateral',
      activeDemoId: 'transicion_cinematografica_animal',
      activeSequenceId: 'vet_seq_canino_capas',
      layers: createDefaultVeterinaryLayerMap(),
      animation: {
        ...createDefaultVeterinaryAnimationConfig('perro'),
        playing: true,
        locomotion: 'respiracion',
      },
    }),
  },
];

export function getComparativeSpeciesName(id: ComparativeSpeciesId): string {
  if (id === 'humano') return 'Humano';
  return VETERINARY_SPECIES_PROFILES[id].name;
}

export function getComparativeSpeciesHeight(id: ComparativeSpeciesId): number {
  if (id === 'humano') return 1.75;
  return SPECIES_PHYSIOLOGY[id].heightMeters;
}

export function getComparativeEducationalSummary(
  left: ComparativeSpeciesId,
  right: ComparativeSpeciesId,
  focus: ComparativeFocusId,
): string {
  const ln = getComparativeSpeciesName(left);
  const rn = getComparativeSpeciesName(right);
  const hasBird = left === 'gallina' || right === 'gallina';
  const hasCow = left === 'vaca' || right === 'vaca';
  const hasHorse = left === 'caballo' || right === 'caballo';
  const hasHuman = left === 'humano' || right === 'humano';

  switch (focus) {
    case 'respiratorio':
      if (hasBird) {
        return `${ln} vs ${rn}: las aves carecen de diafragma muscular y utilizan sacos aéreos como fuelles para mantener un flujo aéreo continuo por pulmones compactos rígidos; los mamíferos expanden sus pulmones mediante el diafragma y la caja torácica.`;
      }
      return `${ln} vs ${rn}: ambos mamíferos emplean pulmones alveolares y diafragma, pero difieren en volumen torácico y frecuencia respiratoria en reposo.`;
    case 'digestivo':
      if (hasCow && hasHorse) {
        return 'Vaca vs Caballo: dos estrategias herbívoras distintas — la vaca fermenta celulosa antes del estómago glandular (rumen-retículo), mientras el caballo fermenta en el intestino posterior (ciego y colon mayor).';
      }
      if (hasBird) {
        return `${ln} vs ${rn}: el ave carece de dientes y sustituye la masticación por buche de almacenamiento, proventrículo glandular y molleja muscular trituradora, terminando en cloaca.`;
      }
      if (hasCow) {
        return `${ln} vs ${rn}: el rumiante bovino posee cuatro compartimentos gástricos (rumen, retículo, omaso y abomaso) con rumia activa, frente al estómago simple monogástrico.`;
      }
      return `${ln} vs ${rn}: compara longitud intestinal, tamaño gástrico y especialización trófica entre ambas especies.`;
    case 'extremidades':
      if (hasHuman && (left === 'gato' || right === 'gato' || left === 'perro' || right === 'perro')) {
        return `${ln} vs ${rn}: el humano es bípedo plantígrado (apoya toda la planta), mientras el carnívoro es cuadrúpedo digitígrado (apoya las falanges con talón elevado).`;
      }
      if (hasHorse) {
        return `${ln} vs ${rn}: el caballo apoya su peso sobre un único dedo (III) protegido por casco córneo y caña alargada, optimizado para carrera eficiente.`;
      }
      return `${ln} vs ${rn}: compara el apoyo esquelético distal (plantígrado, digitígrado, ungulígrado o bípedo con alas).`;
    case 'denticion':
      return `${ln} vs ${rn}: refleja directamente la dieta — sin dientes en aves (pico), muelas carnasiales en perro/gato, diastema e hipsodoncia en caballo y rodete dentario superior en vaca.`;
    case 'corazones':
      return `${ln} vs ${rn}: ambos poseen corazón tetracameral con circulación doble completa, pero la frecuencia cardíaca normal varía ampliamente según talla y metabolismo.`;
    case 'cerebros':
      return `${ln} vs ${rn}: compara el volumen relativo del córtex cerebral, bulbos olfatorios (desarrollados en perro), lóbulos ópticos (prominentes en gallina) y cerebelo.`;
    case 'craneos':
      return `${ln} vs ${rn}: compara bóveda craneal, orientación orbitaria (frontal en depredadores/humanos vs lateral en herbívoros/aves) y longitud facial.`;
    case 'esqueletos':
    default:
      return `${ln} vs ${rn}: contraste directo de arquitectura axial, curvatura espinal, cintura escapular y proporciones de extremidades.`;
  }
}
