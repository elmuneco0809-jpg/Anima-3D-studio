/**
 * MUSIC ENGINE 1.1 — Pedro Unified Studio
 *
 * Motor procedural de música cinematográfica y composición multipista con 9 instrumentos virtuales:
 * - Piano expresivo (ataque de martillo + armónicos con decaimiento diferencial)
 * - Bajo cálido (subgrave + saturación armónica filtrada)
 * - Batería (bombo, tarola con bordonera, hi-hat con groove)
 * - Percusión cinematográfica (Taikos, toms épicos y acentos metálicos)
 * - Cuerdas ensamble (voces desafinadas estéreo con filtro resonante y spiccato/legato)
 * - Metales cinematográficos (brass con apertura de filtro y cuerpo estéreo)
 * - Guitarra acústica Karplus-Strong (síntesis física de cuerda pulsada real)
 * - Sintetizadores analógicos (arpegios y texturas filtradas)
 * - Ambiente / Pad evolutivo (drones armónicos estéreo)
 *
 * Incluye:
 * - Reverberación estéreo Schroeder (4 peines + 2 pasa-todo) y paneo por instrumento.
 * - Motor legado `renderCinematicMusicTrackV1` conservado intacto para Producción 01 — Original.
 * - Motor completo `renderMusicStudioComposition` para Music Studio permanente.
 */

export type MusicPhaseId =
  | 'tension_inicial'
  | 'entrada_progresiva'
  | 'accion_ritmica'
  | 'intensidad_almacen'
  | 'climax_final'
  | 'silencio_abrupto'
  | 'cierre_comico_tacos';

export type MusicInstrumentId =
  | 'piano'
  | 'bass'
  | 'drums'
  | 'cinematic_perc'
  | 'strings'
  | 'brass'
  | 'guitar'
  | 'synth'
  | 'ambient'
  | 'bells';

export type MusicGenreId =
  | 'accion_cinematografica'
  | 'suspenso_almacen'
  | 'comedia_tacos'
  | 'drama_emotivo'
  | 'aventura_epica'
  | 'ambiente_espacial'
  | 'terror_psicologico'
  | 'ciencia_ficcion'
  | 'documentales_cientificos'
  | 'naturaleza'
  | 'tristeza'
  | 'humor_absurdo'
  | 'recreaciones_historicas';

export type MusicKeyId = 'Dm' | 'Cm' | 'Am' | 'Em' | 'D' | 'G' | 'C' | 'F';

export type MusicScaleId =
  | 'mayor'
  | 'menor_natural'
  | 'menor_armonica'
  | 'dorica'
  | 'frigia'
  | 'pentatonica'
  | 'tension_cromatica';

export type MusicProgressionId =
  | 'clasica'
  | 'epica'
  | 'suspenso'
  | 'nostalgica'
  | 'misterio_scifi'
  | 'comica';

export type MusicRhythmStyleId =
  | 'pulso_suave'
  | 'ostinato_accion'
  | 'sincopa_comedia'
  | 'marcha_historica'
  | 'ambiental_libre';

export type MusicTimelinePhaseKind =
  | 'intro_tranquila'
  | 'tension_creciente'
  | 'climax'
  | 'silencio'
  | 'resolucion';

export interface MusicTimelinePhase {
  id: string;
  kind: MusicTimelinePhaseKind;
  label: string;
  /** Normalized start 0..1 */
  startRatio: number;
  /** Normalized end 0..1 */
  endRatio: number;
  /** Intensity multiplier for this phase (0 = silence, 1.35 = climax) */
  intensityMul: number;
  /** Optional per-instrument level multipliers inside this phase */
  instrumentMul?: Partial<Record<MusicInstrumentId, number>>;
}

export interface MusicSectionCue {
  id: string;
  phase: MusicPhaseId;
  label: string;
  startSec: number;
  endSec: number;
  intensity: number; // 0..1.4
  tempoBpm: number;
  enabled: boolean;
}

export interface MusicInstrumentSpec {
  id: MusicInstrumentId;
  label: string;
  shortLabel: string;
  pan: number; // -1..+1
  description: string;
}

export const MUSIC_INSTRUMENT_CATALOG: readonly MusicInstrumentSpec[] = [
  { id: 'piano', label: 'Piano acústico / eléctrico', shortLabel: 'Piano', pan: -0.22, description: 'Acordes y arpegios expresivos con transiente de martillo.' },
  { id: 'bass', label: 'Bajo cálido / subgrave', shortLabel: 'Bajo', pan: 0.0, description: 'Base rítmica profunda con cuerpo armónico filtrado.' },
  { id: 'drums', label: 'Batería acústica / moderna', shortLabel: 'Batería', pan: 0.04, description: 'Bombo, tarola y hi-hats con micro-variación rítmica.' },
  { id: 'cinematic_perc', label: 'Percusión cinematográfica (Taiko)', shortLabel: 'Taiko / Perc.', pan: -0.06, description: 'Tambores épicos, toms graves y acentos de acción.' },
  { id: 'strings', label: 'Ensamble de cuerdas', shortLabel: 'Cuerdas', pan: 0.0, description: 'Sección estéreo de cuerdas en spiccato y legato coral.' },
  { id: 'brass', label: 'Metales cinematográficos', shortLabel: 'Metales', pan: 0.12, description: 'Trompas y trombones con apertura dinámica de filtro.' },
  { id: 'guitar', label: 'Guitarra acústica (Karplus-Strong)', shortLabel: 'Guitarra', pan: 0.26, description: 'Cuerda pulsada física para melodías cálidas y rasgueos.' },
  { id: 'synth', label: 'Sintetizador melódico', shortLabel: 'Sintetizador', pan: -0.18, description: 'Secuencias y contramelodías con filtro resonante.' },
  { id: 'ambient', label: 'Pad / Ambiente atmosférico', shortLabel: 'Ambiente', pan: 0.0, description: 'Colchón armónico estéreo de evolución lenta.' },
  { id: 'bells', label: 'Campanas / Celesta cinematográfica', shortLabel: 'Campanas', pan: 0.2, description: 'Armónicos metálicos y celesta para misterio, terror y ciencia ficción.' },
];

export const MUSIC_SCALES: readonly {
  id: MusicScaleId;
  label: string;
  intervals: readonly number[];
}[] = [
  { id: 'mayor', label: 'Mayor', intervals: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'menor_natural', label: 'Menor natural', intervals: [0, 2, 3, 5, 7, 8, 10] },
  { id: 'menor_armonica', label: 'Menor armónica', intervals: [0, 2, 3, 5, 7, 8, 11] },
  { id: 'dorica', label: 'Dórica (documental / sci-fi)', intervals: [0, 2, 3, 5, 7, 9, 10] },
  { id: 'frigia', label: 'Frigia (tensión / histórico)', intervals: [0, 1, 3, 5, 7, 8, 10] },
  { id: 'pentatonica', label: 'Pentatónica (naturaleza / aventura)', intervals: [0, 2, 4, 7, 9] },
  { id: 'tension_cromatica', label: 'Tensión cromática / Terror', intervals: [0, 1, 3, 6, 7, 8, 11] },
];

export const MUSIC_PROGRESSIONS: readonly {
  id: MusicProgressionId;
  label: string;
  chords: readonly (readonly number[])[];
}[] = [
  {
    id: 'clasica',
    label: 'Clásica equilibrada (I–IV–V–I)',
    chords: [
      [0, 4, 7, 12],
      [5, 9, 12, 16],
      [7, 11, 14, 19],
      [0, 4, 7, 14],
    ],
  },
  {
    id: 'epica',
    label: 'Épica cinematográfica (i–VI–III–VII)',
    chords: [
      [0, 3, 7, 12],
      [-4, 0, 3, 8],
      [3, 7, 10, 15],
      [-2, 2, 5, 10],
    ],
  },
  {
    id: 'suspenso',
    label: 'Suspenso / Tensión (i–bII–iv–V7)',
    chords: [
      [0, 3, 7, 11],
      [1, 4, 7, 12],
      [5, 8, 12, 15],
      [-5, -1, 2, 6],
    ],
  },
  {
    id: 'nostalgica',
    label: 'Nostálgica / Emotiva (i–VI–iv–V)',
    chords: [
      [0, 3, 7, 14],
      [-4, 0, 3, 7],
      [5, 8, 12, 14],
      [-5, -1, 2, 7],
    ],
  },
  {
    id: 'misterio_scifi',
    label: 'Misterio Sci-Fi / Dórico (i–IV–bVII–i9)',
    chords: [
      [0, 3, 7, 14],
      [5, 9, 12, 16],
      [-2, 2, 5, 10],
      [0, 3, 7, 10],
    ],
  },
  {
    id: 'comica',
    label: 'Cómica / Humor absurdo (I–II7–V–I)',
    chords: [
      [0, 4, 7, 12],
      [2, 6, 9, 12],
      [7, 11, 14, 17],
      [0, 4, 9, 12],
    ],
  },
];

export const MUSIC_RHYTHM_STYLES: readonly {
  id: MusicRhythmStyleId;
  label: string;
}[] = [
  { id: 'pulso_suave', label: 'Pulso suave / Documental' },
  { id: 'ostinato_accion', label: 'Ostinato dinámico / Acción' },
  { id: 'sincopa_comedia', label: 'Síncopa ligera / Comedia' },
  { id: 'marcha_historica', label: 'Marcha solemne / Histórica' },
  { id: 'ambiental_libre', label: 'Atmósfera abierta / Terror' },
];

export interface MusicGenreSpec {
  id: MusicGenreId;
  label: string;
  defaultTempoBpm: number;
  defaultKey: MusicKeyId;
  defaultScale?: MusicScaleId;
  defaultProgression?: MusicProgressionId;
  defaultRhythm?: MusicRhythmStyleId;
  defaultReverbWet?: number;
  defaultInstruments: Record<MusicInstrumentId, number>; // 0 = off, >0 = mix level
  description: string;
  featuredPreset?: boolean;
}

export const MUSIC_STUDIO_GENRES: readonly MusicGenreSpec[] = [
  {
    id: 'terror_psicologico',
    label: 'Terror psicológico',
    defaultTempoBpm: 66,
    defaultKey: 'Cm',
    defaultScale: 'tension_cromatica',
    defaultProgression: 'suspenso',
    defaultRhythm: 'ambiental_libre',
    defaultReverbWet: 0.56,
    defaultInstruments: {
      piano: 0.45,
      bass: 0.68,
      drums: 0,
      cinematic_perc: 0.42,
      strings: 0.85,
      brass: 0.28,
      guitar: 0,
      synth: 0.48,
      ambient: 0.96,
      bells: 0.78,
    },
    description: 'Campanas inquietantes, drones oscuros, cuerdas disonantes y silencios tensos.',
    featuredPreset: true,
  },
  {
    id: 'ciencia_ficcion',
    label: 'Ciencia ficción',
    defaultTempoBpm: 102,
    defaultKey: 'Em',
    defaultScale: 'dorica',
    defaultProgression: 'misterio_scifi',
    defaultRhythm: 'pulso_suave',
    defaultReverbWet: 0.46,
    defaultInstruments: {
      piano: 0.42,
      bass: 0.78,
      drums: 0.45,
      cinematic_perc: 0.36,
      strings: 0.66,
      brass: 0.22,
      guitar: 0,
      synth: 0.92,
      ambient: 0.9,
      bells: 0.58,
    },
    description: 'Arpegios analógicos, pads estelares, bajo pulsante y destellos de celesta.',
    featuredPreset: true,
  },
  {
    id: 'accion_cinematografica',
    label: 'Acción',
    defaultTempoBpm: 124,
    defaultKey: 'Dm',
    defaultScale: 'menor_natural',
    defaultProgression: 'epica',
    defaultRhythm: 'ostinato_accion',
    defaultReverbWet: 0.32,
    defaultInstruments: {
      piano: 0.35,
      bass: 0.9,
      drums: 0.78,
      cinematic_perc: 0.92,
      strings: 0.88,
      brass: 0.75,
      guitar: 0,
      synth: 0.45,
      ambient: 0.35,
      bells: 0.14,
    },
    description: 'Ostinato tenso de cuerdas, taikos de impacto, metales y bajo dinámico.',
    featuredPreset: true,
  },
  {
    id: 'documentales_cientificos',
    label: 'Documentales científicos',
    defaultTempoBpm: 86,
    defaultKey: 'Am',
    defaultScale: 'dorica',
    defaultProgression: 'misterio_scifi',
    defaultRhythm: 'pulso_suave',
    defaultReverbWet: 0.42,
    defaultInstruments: {
      piano: 0.78,
      bass: 0.56,
      drums: 0.18,
      cinematic_perc: 0.25,
      strings: 0.76,
      brass: 0.15,
      guitar: 0.24,
      synth: 0.62,
      ambient: 0.84,
      bells: 0.48,
    },
    description: 'Piano cristalino, pulso sobrio, cuerdas curiosas y sintetizador sutil para divulgación.',
    featuredPreset: true,
  },
  {
    id: 'naturaleza',
    label: 'Naturaleza',
    defaultTempoBpm: 82,
    defaultKey: 'G',
    defaultScale: 'pentatonica',
    defaultProgression: 'clasica',
    defaultRhythm: 'pulso_suave',
    defaultReverbWet: 0.44,
    defaultInstruments: {
      piano: 0.72,
      bass: 0.42,
      drums: 0.12,
      cinematic_perc: 0.16,
      strings: 0.82,
      brass: 0.18,
      guitar: 0.88,
      synth: 0.12,
      ambient: 0.72,
      bells: 0.52,
    },
    description: 'Guitarra acústica orgánica, cuerdas luminosas, celesta suave y armonía pentatónica.',
    featuredPreset: true,
  },
  {
    id: 'tristeza',
    label: 'Tristeza',
    defaultTempoBpm: 68,
    defaultKey: 'Am',
    defaultScale: 'menor_natural',
    defaultProgression: 'nostalgica',
    defaultRhythm: 'ambiental_libre',
    defaultReverbWet: 0.5,
    defaultInstruments: {
      piano: 0.94,
      bass: 0.36,
      drums: 0,
      cinematic_perc: 0.1,
      strings: 0.88,
      brass: 0,
      guitar: 0.38,
      synth: 0,
      ambient: 0.62,
      bells: 0.3,
    },
    description: 'Piano íntimo y pausado sobre cuerdas melancólicas en tonalidad menor.',
    featuredPreset: true,
  },
  {
    id: 'suspenso_almacen',
    label: 'Suspenso',
    defaultTempoBpm: 88,
    defaultKey: 'Cm',
    defaultScale: 'menor_armonica',
    defaultProgression: 'suspenso',
    defaultRhythm: 'pulso_suave',
    defaultReverbWet: 0.4,
    defaultInstruments: {
      piano: 0.62,
      bass: 0.7,
      drums: 0.2,
      cinematic_perc: 0.65,
      strings: 0.78,
      brass: 0.35,
      guitar: 0,
      synth: 0.55,
      ambient: 0.85,
      bells: 0.42,
    },
    description: 'Atmósfera densa con pulsos graves, piano minimalista, campanas y cuerdas sostenidas.',
    featuredPreset: true,
  },
  {
    id: 'humor_absurdo',
    label: 'Humor absurdo',
    defaultTempoBpm: 118,
    defaultKey: 'C',
    defaultScale: 'mayor',
    defaultProgression: 'comica',
    defaultRhythm: 'sincopa_comedia',
    defaultReverbWet: 0.22,
    defaultInstruments: {
      piano: 0.76,
      bass: 0.82,
      drums: 0.62,
      cinematic_perc: 0.12,
      strings: 0.38,
      brass: 0.48,
      guitar: 0.86,
      synth: 0.34,
      ambient: 0.1,
      bells: 0.64,
    },
    description: 'Melodías juguetonas con campanas, guitarra saltarina, metales burlones y síncopa cómica.',
    featuredPreset: true,
  },
  {
    id: 'aventura_epica',
    label: 'Aventuras',
    defaultTempoBpm: 118,
    defaultKey: 'G',
    defaultScale: 'mayor',
    defaultProgression: 'epica',
    defaultRhythm: 'ostinato_accion',
    defaultReverbWet: 0.38,
    defaultInstruments: {
      piano: 0.48,
      bass: 0.8,
      drums: 0.72,
      cinematic_perc: 0.82,
      strings: 0.9,
      brass: 0.86,
      guitar: 0.42,
      synth: 0.25,
      ambient: 0.35,
      bells: 0.36,
    },
    description: 'Tema brillante de metales y cuerdas con ritmo galopante y armonía expansiva.',
    featuredPreset: true,
  },
  {
    id: 'recreaciones_historicas',
    label: 'Recreaciones históricas',
    defaultTempoBpm: 94,
    defaultKey: 'Dm',
    defaultScale: 'frigia',
    defaultProgression: 'epica',
    defaultRhythm: 'marcha_historica',
    defaultReverbWet: 0.46,
    defaultInstruments: {
      piano: 0.28,
      bass: 0.66,
      drums: 0.26,
      cinematic_perc: 0.94,
      strings: 0.92,
      brass: 0.88,
      guitar: 0.32,
      synth: 0,
      ambient: 0.48,
      bells: 0.54,
    },
    description: 'Tambores de marcha solemne, metales imperiales, cuerdas frigias y campanas ceremoniales.',
    featuredPreset: true,
  },
  // Presets clásicos preservados para compatibilidad
  {
    id: 'comedia_tacos',
    label: 'Comedia cálida / Cierre ligero (Tacos)',
    defaultTempoBpm: 112,
    defaultKey: 'D',
    defaultScale: 'mayor',
    defaultProgression: 'clasica',
    defaultRhythm: 'sincopa_comedia',
    defaultReverbWet: 0.24,
    defaultInstruments: {
      piano: 0.58,
      bass: 0.78,
      drums: 0.55,
      cinematic_perc: 0,
      strings: 0.32,
      brass: 0.25,
      guitar: 0.95,
      synth: 0,
      ambient: 0.18,
      bells: 0.2,
    },
    description: 'Guitarra acústica alegre, bajo saltarino, piano rítmico y percusión suave.',
  },
  {
    id: 'drama_emotivo',
    label: 'Drama emotivo / Piano y Cuerdas',
    defaultTempoBpm: 76,
    defaultKey: 'Am',
    defaultScale: 'menor_natural',
    defaultProgression: 'nostalgica',
    defaultRhythm: 'pulso_suave',
    defaultReverbWet: 0.45,
    defaultInstruments: {
      piano: 0.92,
      bass: 0.45,
      drums: 0,
      cinematic_perc: 0.22,
      strings: 0.88,
      brass: 0.2,
      guitar: 0.48,
      synth: 0,
      ambient: 0.52,
      bells: 0.24,
    },
    description: 'Progresión lírica centrada en piano expresivo, cuerdas amplias y guitarra suave.',
  },
  {
    id: 'ambiente_espacial',
    label: 'Ambiente espacial / Planet Studio',
    defaultTempoBpm: 70,
    defaultKey: 'Em',
    defaultScale: 'dorica',
    defaultProgression: 'misterio_scifi',
    defaultRhythm: 'ambiental_libre',
    defaultReverbWet: 0.52,
    defaultInstruments: {
      piano: 0.52,
      bass: 0.48,
      drums: 0,
      cinematic_perc: 0.18,
      strings: 0.65,
      brass: 0,
      guitar: 0,
      synth: 0.78,
      ambient: 0.95,
      bells: 0.46,
    },
    description: 'Pads flotantes, arpegios suaves y campanas espaciadas para Planet Studio o ciencia.',
  },
];

export const MUSIC_STUDIO_KEYS: readonly {
  id: MusicKeyId;
  label: string;
  rootMidi: number;
  minor: boolean;
}[] = [
  { id: 'Dm', label: 'Re menor (Dm)', rootMidi: 38, minor: true },
  { id: 'Cm', label: 'Do menor (Cm)', rootMidi: 36, minor: true },
  { id: 'Am', label: 'La menor (Am)', rootMidi: 33, minor: true },
  { id: 'Em', label: 'Mi menor (Em)', rootMidi: 40, minor: true },
  { id: 'D', label: 'Re mayor (D)', rootMidi: 38, minor: false },
  { id: 'G', label: 'Sol mayor (G)', rootMidi: 43, minor: false },
  { id: 'C', label: 'Do mayor (C)', rootMidi: 36, minor: false },
  { id: 'F', label: 'Fa mayor (F)', rootMidi: 41, minor: false },
];

export interface MusicStudioComposition {
  id: string;
  name: string;
  genre: MusicGenreId;
  tempoBpm: number;
  key: MusicKeyId;
  scale?: MusicScaleId;
  progression?: MusicProgressionId;
  rhythmStyle?: MusicRhythmStyleId;
  durationSec: number;
  intensity: number; // 0.3..1.3
  reverbWet: number; // 0..0.6
  variantSeed?: number;
  phases?: MusicTimelinePhase[];
  instruments: Record<MusicInstrumentId, number>;
  createdAt: string;
}

export function createDefaultMusicPhases(): MusicTimelinePhase[] {
  return [
    {
      id: 'ph-intro',
      kind: 'intro_tranquila',
      label: 'Introducción tranquila',
      startRatio: 0,
      endRatio: 0.22,
      intensityMul: 0.62,
      instrumentMul: { drums: 0.25, cinematic_perc: 0.25, brass: 0.3, ambient: 1.15, bells: 1.1 },
    },
    {
      id: 'ph-tension',
      kind: 'tension_creciente',
      label: 'Tensión creciente',
      startRatio: 0.22,
      endRatio: 0.54,
      intensityMul: 0.92,
      instrumentMul: { drums: 0.85, strings: 1.05, synth: 1.05 },
    },
    {
      id: 'ph-climax',
      kind: 'climax',
      label: 'Clímax',
      startRatio: 0.54,
      endRatio: 0.78,
      intensityMul: 1.24,
      instrumentMul: { drums: 1.15, cinematic_perc: 1.2, brass: 1.2, strings: 1.15, bells: 1.15 },
    },
    {
      id: 'ph-silencio',
      kind: 'silencio',
      label: 'Silencio / Pausa dramática',
      startRatio: 0.78,
      endRatio: 0.85,
      intensityMul: 0.08,
      instrumentMul: { drums: 0, cinematic_perc: 0, bass: 0.1, brass: 0, ambient: 0.4 },
    },
    {
      id: 'ph-resolucion',
      kind: 'resolucion',
      label: 'Resolución',
      startRatio: 0.85,
      endRatio: 1.0,
      intensityMul: 0.74,
      instrumentMul: { drums: 0.4, piano: 1.1, guitar: 1.1, bells: 1.05, ambient: 0.95 },
    },
  ];
}

export const DEFAULT_EL_ULTIMO_GOLPE_MUSIC_PLAN: readonly MusicSectionCue[] = [
  { id: 'mus-1', phase: 'tension_inicial', label: '1. Silencio tenso', startSec: 0, endSec: 14.5, intensity: 0.28, tempoBpm: 72, enabled: true },
  { id: 'mus-2', phase: 'entrada_progresiva', label: '2. Entrada progresiva', startSec: 14.5, endSec: 24.0, intensity: 0.68, tempoBpm: 98, enabled: true },
  { id: 'mus-3', phase: 'accion_ritmica', label: '3. Combate dinámico', startSec: 24.0, endSec: 48.0, intensity: 0.94, tempoBpm: 122, enabled: true },
  { id: 'mus-4', phase: 'intensidad_almacen', label: '4. Intensidad almacén', startSec: 48.0, endSec: 70.0, intensity: 1.05, tempoBpm: 128, enabled: true },
  { id: 'mus-5', phase: 'climax_final', label: '5. Clímax último golpe', startSec: 70.0, endSec: 81.2, intensity: 1.18, tempoBpm: 132, enabled: true },
  { id: 'mus-6', phase: 'silencio_abrupto', label: '6. Corte dramático a silencio', startSec: 81.2, endSec: 94.5, intensity: 0.0, tempoBpm: 80, enabled: true },
  { id: 'mus-7', phase: 'cierre_comico_tacos', label: '7. Cierre ligero (¡tacos!)', startSec: 94.5, endSec: 102.0, intensity: 0.92, tempoBpm: 112, enabled: true },
];

export interface RenderedStereoAudio {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  durationSec: number;
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function makeRng(seed: number): () => number {
  let s = (seed | 0) || 918273;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) / 4294967296) * 2 - 1;
  };
}

function panGains(pan: number): [number, number] {
  const p = Math.max(-1, Math.min(1, pan));
  return [Math.cos(((p + 1) * Math.PI) / 4), Math.sin(((p + 1) * Math.PI) / 4)];
}

// ============================================================================
// VIRTUAL INSTRUMENT EVENT RENDERERS (MUSIC ENGINE 1.1)
// ============================================================================

/** Expressive acoustic/rhodes piano note with hammer transient and harmonic decay */
function addPianoNote(
  left: Float32Array,
  right: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  midi: number,
  velocity: number,
  pan = -0.2
): void {
  const i0 = Math.max(0, Math.floor(startSec * sr));
  const i1 = Math.min(left.length, Math.floor((startSec + durSec + 0.35) * sr));
  if (i1 <= i0) return;
  const f = midiToHz(midi);
  const [pL, pR] = panGains(pan);
  const w = (2 * Math.PI * f) / sr;
  const decayBase = Math.max(1.3, 4.2 - (midi - 48) * 0.045);

  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / sr;
    const attack = Math.min(1, t / 0.006);
    const rel = t > durSec ? Math.exp(-(t - durSec) * 9.5) : 1;
    const e1 = Math.exp(-t * decayBase);
    const e2 = Math.exp(-t * decayBase * 1.9);
    const e3 = Math.exp(-t * decayBase * 3.4);
    const hammer = Math.exp(-t * 95) * Math.sin(w * 6.1 * (i - i0)) * 0.16;
    const k = i - i0;
    const sig =
      (Math.sin(w * k) * 0.62 * e1 +
        Math.sin(w * 2.001 * k) * 0.28 * e2 +
        Math.sin(w * 3.004 * k) * 0.13 * e3 +
        Math.sin(w * 4.009 * k) * 0.06 * e3 +
        hammer) *
      attack *
      rel *
      velocity *
      0.34;
    left[i] += sig * pL;
    right[i] += sig * pR;
  }
}

/** Karplus-Strong physical plucked acoustic/nylon guitar note */
function addGuitarPluck(
  left: Float32Array,
  right: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  midi: number,
  velocity: number,
  pan = 0.24,
  seed = 1
): void {
  const i0 = Math.max(0, Math.floor(startSec * sr));
  const len = Math.min(left.length - i0, Math.floor((durSec + 0.28) * sr));
  if (len <= 8) return;
  const f = midiToHz(midi);
  const delayLen = Math.max(12, Math.round(sr / f));
  const ring = new Float32Array(delayLen);
  const rng = makeRng(seed * 733 + midi * 97);

  // Warm filtered pluck excitation (nylon/acoustic pick impulse)
  let lp = 0;
  for (let d = 0; d < delayLen; d++) {
    const raw = rng();
    lp = lp * 0.58 + raw * 0.42;
    ring[d] = lp;
  }

  const [pL, pR] = panGains(pan);
  const damp = 0.993 - Math.max(0, (midi - 60) * 0.00025);
  let idx = 0;
  let bodyLp = 0;

  for (let k = 0; k < len; k++) {
    const nextIdx = (idx + 1) % delayLen;
    const cur = ring[idx]!;
    const nxt = ring[nextIdx]!;
    const avg = (cur * 0.52 + nxt * 0.48) * damp;
    ring[idx] = avg;
    idx = nextIdx;

    const t = k / sr;
    const rel = t > durSec ? Math.exp(-(t - durSec) * 11) : 1;
    // Warm guitar soundboard resonance
    bodyLp = bodyLp * 0.85 + cur * 0.15;
    const out = (cur * 0.72 + bodyLp * 0.48) * rel * velocity * 0.46;
    left[i0 + k] += out * pL;
    right[i0 + k] += out * pR;
  }
}

/** Stereo detuned string ensemble (supports both spiccato staccato & lush legato) */
function addStringVoice(
  left: Float32Array,
  right: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  midi: number,
  velocity: number,
  articulation: 'legato' | 'spiccato'
): void {
  const i0 = Math.max(0, Math.floor(startSec * sr));
  const tail = articulation === 'legato' ? 0.32 : 0.08;
  const i1 = Math.min(left.length, Math.floor((startSec + durSec + tail) * sr));
  if (i1 <= i0) return;

  const f = midiToHz(midi);
  const fL1 = f * 0.9965;
  const fL2 = f * 1.0032;
  const fR1 = f * 0.9978;
  const fR2 = f * 1.0046;
  const attSec = articulation === 'legato' ? Math.min(0.26, durSec * 0.35) : 0.014;
  let lpL = 0;
  let lpR = 0;
  let pL1 = 0;
  let pL2 = 0;
  let pR1 = 0;
  let pR2 = 0;

  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / sr;
    const vib = 1 + (articulation === 'legato' ? Math.sin(t * 5.2 * 2 * Math.PI) * 0.0035 * Math.min(1, t * 2) : 0);
    pL1 = (pL1 + (fL1 * vib) / sr) % 1;
    pL2 = (pL2 + (fL2 * vib) / sr) % 1;
    pR1 = (pR1 + (fR1 * vib) / sr) % 1;
    pR2 = (pR2 + (fR2 * vib) / sr) % 1;

    // Band-limited sawtooth pair
    const rawL = (pL1 * 2 - 1) * 0.55 + (pL2 * 2 - 1) * 0.45;
    const rawR = (pR1 * 2 - 1) * 0.55 + (pR2 * 2 - 1) * 0.45;

    const envAtt = Math.min(1, t / Math.max(0.005, attSec));
    const envRel =
      articulation === 'spiccato'
        ? Math.exp(-t * 10.5)
        : t > durSec
          ? Math.exp(-(t - durSec) * 6.5)
          : 1;
    const env = envAtt * envRel;

    const alpha = articulation === 'spiccato' ? 0.16 + 0.18 * env : 0.1 + 0.12 * env;
    lpL += (rawL - lpL) * alpha;
    lpR += (rawR - lpR) * alpha;

    const gain = velocity * (articulation === 'spiccato' ? 0.24 : 0.17);
    left[i] += lpL * env * gain;
    right[i] += lpR * env * gain;
  }
}

/** Cinematic brass horn/trombone swell with filter opening */
function addBrassNote(
  left: Float32Array,
  right: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  midi: number,
  velocity: number,
  pan = 0.1
): void {
  const i0 = Math.max(0, Math.floor(startSec * sr));
  const i1 = Math.min(left.length, Math.floor((startSec + durSec + 0.22) * sr));
  if (i1 <= i0) return;

  const f = midiToHz(midi);
  const [pL, pR] = panGains(pan);
  let ph1 = 0;
  let ph2 = 0;
  let lp = 0;

  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / sr;
    const att = Math.min(1, t / Math.min(0.14, durSec * 0.28));
    const rel = t > durSec ? Math.exp(-(t - durSec) * 8) : 1;
    const env = att * rel;
    const pitchGlide = t < 0.035 ? 0.985 + (t / 0.035) * 0.015 : 1;
    ph1 = (ph1 + (f * pitchGlide) / sr) % 1;
    ph2 = (ph2 + (f * 1.003 * pitchGlide) / sr) % 1;
    const saw = (ph1 * 2 - 1) * 0.6 + (ph2 * 2 - 1) * 0.4;
    const br = Math.tanh(saw * (1.2 + env * 1.4));
    const cutoff = 0.07 + 0.24 * Math.pow(env, 1.2);
    lp += (br - lp) * cutoff;
    const sig = lp * env * velocity * 0.26;
    left[i] += sig * pL;
    right[i] += sig * pR;
  }
}

/** Warm sub + filtered harmonic bass note */
function addBassNote(
  left: Float32Array,
  right: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  midi: number,
  velocity: number
): void {
  const i0 = Math.max(0, Math.floor(startSec * sr));
  const i1 = Math.min(left.length, Math.floor((startSec + durSec + 0.12) * sr));
  if (i1 <= i0) return;
  const f = midiToHz(midi);
  let ph = 0;
  let lp = 0;

  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / sr;
    const att = Math.min(1, t / 0.01);
    const rel = t > durSec ? Math.exp(-(t - durSec) * 14) : Math.exp(-t * 1.4);
    ph = (ph + f / sr) % 1;
    const sub = Math.sin(ph * 2 * Math.PI);
    const grit = (ph * 2 - 1) * 0.45;
    lp += (grit - lp) * (0.06 + 0.12 * Math.exp(-t * 6));
    const sig = Math.tanh((sub * 0.72 + lp * 0.65) * 1.35) * att * rel * velocity * 0.34;
    left[i] += sig;
    right[i] += sig;
  }
}

/** Expressive analog synth arpeggio/lead note with filter envelope */
function addSynthNote(
  left: Float32Array,
  right: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  midi: number,
  velocity: number,
  pan = -0.18
): void {
  const i0 = Math.max(0, Math.floor(startSec * sr));
  const i1 = Math.min(left.length, Math.floor((startSec + durSec + 0.18) * sr));
  if (i1 <= i0) return;
  const f = midiToHz(midi);
  const [pL, pR] = panGains(pan);
  let ph1 = 0;
  let ph2 = 0;
  let lp = 0;

  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / sr;
    const att = Math.min(1, t / 0.012);
    const rel = t > durSec ? Math.exp(-(t - durSec) * 9) : Math.exp(-t * 2.8);
    ph1 = (ph1 + f / sr) % 1;
    ph2 = (ph2 + (f * 1.005) / sr) % 1;
    const pulse = (ph1 < 0.35 ? 1 : -1) * 0.5 + (ph2 * 2 - 1) * 0.5;
    const cutoff = 0.06 + 0.28 * Math.exp(-t * 7);
    lp += (pulse - lp) * cutoff;
    const sig = lp * att * rel * velocity * 0.22;
    left[i] += sig * pL;
    right[i] += sig * pR;
  }
}

/** Evolving ambient pad chord */
function addAmbientPad(
  left: Float32Array,
  right: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  midis: readonly number[],
  velocity: number
): void {
  const i0 = Math.max(0, Math.floor(startSec * sr));
  const i1 = Math.min(left.length, Math.floor((startSec + durSec + 0.6) * sr));
  if (i1 <= i0) return;
  const freqs = midis.map(midiToHz);
  const att = Math.min(0.9, durSec * 0.35);

  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / sr;
    const envIn = Math.min(1, t / Math.max(0.05, att));
    const envOut = t > durSec ? Math.exp(-(t - durSec) * 3.2) : 1;
    const shimmer = 0.72 + 0.28 * Math.sin(t * 1.3);
    let l = 0;
    let r = 0;
    for (let m = 0; m < freqs.length; m++) {
      const f = freqs[m]!;
      l += Math.sin(2 * Math.PI * f * t) * 0.55 + Math.sin(2 * Math.PI * f * 2.002 * t) * 0.16;
      r += Math.sin(2 * Math.PI * f * 1.003 * t) * 0.55 + Math.sin(2 * Math.PI * f * 1.998 * t) * 0.16;
    }
    const g = (envIn * envOut * shimmer * velocity * 0.14) / Math.max(1, freqs.length * 0.55);
    left[i] += l * g;
    right[i] += r * g;
  }
}

/** Acoustic/Modern Drums + Cinematic Taiko Percussive Hits */
function addDrumHit(
  left: Float32Array,
  right: Float32Array,
  sr: number,
  startSec: number,
  type: 'kick' | 'snare' | 'hihat' | 'shaker' | 'taiko' | 'rim',
  velocity: number,
  seed: number
): void {
  const durMap = { kick: 0.24, snare: 0.2, hihat: 0.08, shaker: 0.07, taiko: 0.44, rim: 0.11 };
  const i0 = Math.max(0, Math.floor(startSec * sr));
  const len = Math.min(left.length - i0, Math.floor(durMap[type] * sr));
  if (len <= 0) return;

  const rng = makeRng(seed * 971 + type.charCodeAt(0) * 31);
  let lp = 0;
  const pan = type === 'hihat' ? 0.22 : type === 'shaker' ? -0.25 : type === 'rim' ? 0.18 : 0;
  const [pL, pR] = panGains(pan);

  for (let k = 0; k < len; k++) {
    const t = k / sr;
    const n = rng();
    let s = 0;
    if (type === 'kick') {
      const pitch = 132 * Math.exp(-t * 26) + 46;
      const body = Math.sin(2 * Math.PI * pitch * t) * Math.exp(-t * 14);
      const click = n * Math.exp(-t * 110) * 0.25;
      s = Math.tanh((body * 1.15 + click) * 1.25) * 0.52;
    } else if (type === 'snare') {
      lp = lp * 0.58 + n * 0.42;
      const wire = (n - lp) * Math.exp(-t * 22) * 0.62;
      const tone = Math.sin(2 * Math.PI * (195 * Math.exp(-t * 14) + 135) * t) * Math.exp(-t * 20) * 0.48;
      s = (wire + tone) * 0.44;
    } else if (type === 'hihat') {
      lp = lp * 0.35 + n * 0.65;
      s = (n - lp) * Math.exp(-t * 48) * 0.22;
    } else if (type === 'shaker') {
      lp = lp * 0.48 + n * 0.52;
      s = (n - lp) * Math.sin((k / len) * Math.PI) * 0.16;
    } else if (type === 'taiko') {
      const pitch = 94 * Math.exp(-t * 12) + 42;
      const skin = Math.sin(2 * Math.PI * pitch * t) * Math.exp(-t * 7.5);
      const slap = n * Math.exp(-t * 42) * 0.38;
      s = Math.tanh((skin * 1.25 + slap) * 1.3) * 0.56;
    } else {
      // rim / cinematic metallic accent
      const ping = Math.sin(2 * Math.PI * 820 * t) * 0.5 + Math.sin(2 * Math.PI * 1490 * t) * 0.3;
      s = (ping * Math.exp(-t * 36) + n * Math.exp(-t * 65) * 0.35) * 0.34;
    }

    const out = s * velocity;
    left[i0 + k] += out * pL;
    right[i0 + k] += out * pR;
  }
}

/**
 * Stereo Schroeder Reverb (4 parallel feedback combs + 2 allpass diffusers per channel)
 * Adds cohesive studio/cinematic space without muddying transient punch.
 */
function applyStereoSchroederReverb(
  left: Float32Array,
  right: Float32Array,
  sr: number,
  wetAmount: number
): void {
  const wet = Math.max(0, Math.min(0.65, wetAmount));
  if (wet < 0.005 || left.length === 0) return;

  const scale = sr / 24000;
  const combDelaysL = [713, 829, 967, 1103].map((d) => Math.max(32, Math.round(d * scale)));
  const combDelaysR = [739, 853, 991, 1129].map((d) => Math.max(32, Math.round(d * scale)));
  const combsL = combDelaysL.map((d) => ({ buf: new Float32Array(d), idx: 0, lp: 0, g: 0.72 }));
  const combsR = combDelaysR.map((d) => ({ buf: new Float32Array(d), idx: 0, lp: 0, g: 0.72 }));

  const n = left.length;
  for (let i = 0; i < n; i++) {
    const inL = left[i]!;
    const inR = right[i]!;
    const monoSend = (inL + inR) * 0.5;
    let sumL = 0;
    let sumR = 0;

    for (let c = 0; c < 4; c++) {
      const cl = combsL[c]!;
      const yL = cl.buf[cl.idx]!;
      cl.lp = cl.lp * 0.35 + yL * 0.65;
      cl.buf[cl.idx] = monoSend + cl.lp * cl.g;
      cl.idx = (cl.idx + 1) % cl.buf.length;
      sumL += yL;

      const cr = combsR[c]!;
      const yR = cr.buf[cr.idx]!;
      cr.lp = cr.lp * 0.35 + yR * 0.65;
      cr.buf[cr.idx] = monoSend + cr.lp * cr.g;
      cr.idx = (cr.idx + 1) % cr.buf.length;
      sumR += yR;
    }

    left[i] = Math.tanh((inL + sumL * 0.24 * wet) * 1.02);
    right[i] = Math.tanh((inR + sumR * 0.24 * wet) * 1.02);
  }
}

// ============================================================================
// MUSIC ENGINE 1.1 — CINEMATIC SCORE RENDERER (EL ÚLTIMO GOLPE REVISION 01)
// ============================================================================

export function renderCinematicMusicTrackV2(params: {
  durationSec: number;
  sampleRate: number;
  sections: readonly MusicSectionCue[];
  masterGain?: number;
}): RenderedStereoAudio {
  const sr = params.sampleRate;
  const n = Math.ceil(params.durationSec * sr);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const masterGain = params.masterGain ?? 0.68;

  // Dm -> Bbmaj7 -> Csus4/C -> A7b9 cinematic progression
  const actionChords = [
    { root: 38, notes: [50, 53, 57, 62], melody: [62, 65, 69, 67, 65, 64, 62, 60] }, // Dm
    { root: 34, notes: [46, 50, 53, 58], melody: [62, 65, 69, 70, 69, 65, 62, 65] }, // Bb
    { root: 36, notes: [48, 52, 55, 60], melody: [64, 67, 72, 70, 67, 64, 62, 64] }, // C
    { root: 33, notes: [45, 49, 52, 57], melody: [61, 64, 69, 67, 64, 61, 57, 61] }, // A7
  ];

  // Lighthearted Mexican acoustic D major comedy progression: D -> G -> A7 -> D
  const tacosChords = [
    { root: 38, fifth: 45, triad: [50, 54, 57, 62], mel: [62, 66, 69, 71, 69, 66, 67, 66] },
    { root: 43, fifth: 38, triad: [55, 59, 62, 67], mel: [67, 71, 74, 71, 69, 67, 66, 64] },
    { root: 45, fifth: 40, triad: [52, 55, 57, 61], mel: [64, 67, 69, 73, 71, 69, 67, 64] },
    { root: 38, fifth: 45, triad: [50, 54, 57, 62], mel: [66, 69, 74, 71, 69, 66, 62, 62] },
  ];

  for (const sec of params.sections) {
    if (!sec.enabled || sec.intensity <= 0.001 || sec.phase === 'silencio_abrupto') continue;

    const secDur = Math.max(0.1, sec.endSec - sec.startSec);
    const beat = 60 / Math.max(55, Math.min(180, sec.tempoBpm));
    const eighth = beat * 0.5;
    const bar = beat * 4;
    const gain = sec.intensity * masterGain;
    const rng = makeRng(Math.round(sec.startSec * 100) + sec.phase.length * 41);

    if (sec.phase === 'tension_inicial') {
      // Sparse industrial atmosphere + low cello/pad swells + distant piano pulse
      addAmbientPad(left, right, sr, sec.startSec, secDur, [38, 45, 53], 0.55 * gain);
      for (let t = sec.startSec + 1.2; t < sec.endSec - 0.8; t += bar) {
        addPianoNote(left, right, sr, t, 1.8, 50, 0.34 * gain, -0.25);
        addPianoNote(left, right, sr, t + beat * 2.5, 1.5, 53, 0.28 * gain, 0.22);
        addDrumHit(left, right, sr, t, 'taiko', 0.25 * gain, Math.round(t * 10));
      }
    } else if (sec.phase === 'entrada_progresiva') {
      // Rising tension: spiccato strings enter + deep heartbeat taikos + bass pedal
      const totalBars = Math.ceil(secDur / bar);
      for (let b = 0; b < totalBars; b++) {
        const bStart = sec.startSec + b * bar;
        if (bStart >= sec.endSec) break;
        const build = 0.42 + 0.58 * (b / Math.max(1, totalBars - 1));
        const chord = actionChords[b % actionChords.length]!;

        addAmbientPad(left, right, sr, bStart, Math.min(bar, sec.endSec - bStart), [chord.root, chord.root + 7], 0.48 * gain * build);
        addBassNote(left, right, sr, bStart, beat * 3.5, chord.root, 0.72 * gain * build);

        for (let step = 0; step < 8; step++) {
          const st = bStart + step * eighth;
          if (st >= sec.endSec) break;
          const human = 0.88 + rng() * 0.12;
          if (step === 0 || step === 4) {
            addDrumHit(left, right, sr, st, 'taiko', 0.65 * gain * build * human, b * 16 + step);
          }
          addStringVoice(left, right, sr, st, eighth * 0.85, chord.notes[step % 4]!, 0.62 * gain * build * human, 'spiccato');
          if (step === 0 || step === 3 || step === 6) {
            addPianoNote(left, right, sr, st, beat * 0.9, chord.notes[step % 4]! + 12, 0.38 * gain * build, step % 2 === 0 ? -0.22 : 0.22);
          }
        }
      }
    } else if (
      sec.phase === 'accion_ritmica' ||
      sec.phase === 'intensidad_almacen' ||
      sec.phase === 'climax_final'
    ) {
      const isHigh = sec.phase === 'intensidad_almacen' || sec.phase === 'climax_final';
      const isClimax = sec.phase === 'climax_final';
      const totalBars = Math.ceil(secDur / bar);

      for (let b = 0; b < totalBars; b++) {
        const bStart = sec.startSec + b * bar;
        if (bStart >= sec.endSec) break;
        const chord = actionChords[b % actionChords.length]!;
        const swell = isClimax ? 0.92 + 0.24 * (b / Math.max(1, totalBars - 1)) : 1.0;

        // Legato high string pad for harmonic depth
        addStringVoice(
          left,
          right,
          sr,
          bStart,
          Math.min(bar * 0.96, sec.endSec - bStart),
          chord.notes[2]! + 12,
          (isHigh ? 0.56 : 0.38) * gain * swell,
          'legato'
        );

        // Bold brass chords in warehouse & climax phases
        if (isHigh) {
          addBrassNote(left, right, sr, bStart, Math.min(beat * 2.2, sec.endSec - bStart), chord.root + 12, 0.65 * gain * swell, -0.14);
          addBrassNote(left, right, sr, bStart, Math.min(beat * 2.2, sec.endSec - bStart), chord.root + 19, 0.58 * gain * swell, 0.16);
          if (bStart + beat * 2.5 < sec.endSec) {
            addBrassNote(left, right, sr, bStart + beat * 2.5, Math.min(beat * 1.4, sec.endSec - (bStart + beat * 2.5)), chord.notes[3]!, 0.68 * gain * swell, 0.06);
          }
        }

        for (let step = 0; step < 8; step++) {
          const st = bStart + step * eighth;
          if (st >= sec.endSec - 0.02) break;
          const velVar = 0.88 + rng() * 0.14;
          const microT = st + rng() * 0.004;

          // Driving action percussion (Kick + Taiko + Snare + Hi-Hat)
          if (step === 0 || step === 3 || step === 4 || (isClimax && step === 6)) {
            addDrumHit(left, right, sr, microT, 'kick', 0.82 * gain * swell * velVar, b * 31 + step);
          }
          if (step === 0 || (isHigh && step === 5) || (isClimax && step === 7)) {
            addDrumHit(left, right, sr, microT, 'taiko', 0.72 * gain * swell * velVar, b * 37 + step);
          }
          if (step === 2 || step === 6) {
            addDrumHit(left, right, sr, microT, 'snare', 0.72 * gain * swell * velVar, b * 43 + step);
          }
          addDrumHit(left, right, sr, microT, 'hihat', (step % 2 === 0 ? 0.56 : 0.34) * gain * velVar, b * 53 + step);
          if (isHigh && (step === 3 || step === 7)) {
            addDrumHit(left, right, sr, microT, 'rim', 0.42 * gain * velVar, b * 61 + step);
          }

          // Syncopated driving bass
          if (step === 0 || step === 2 || step === 3 || step === 5 || step === 6) {
            addBassNote(left, right, sr, st, eighth * 0.9, chord.root + (step === 5 ? 7 : 0), 0.78 * gain * swell);
          }

          // Spiccato string ostinato
          addStringVoice(
            left,
            right,
            sr,
            st,
            eighth * 0.78,
            chord.notes[step % 4]!,
            (step % 2 === 0 ? 0.76 : 0.56) * gain * swell,
            'spiccato'
          );

          // Action melody & countermelody (piano/synth lead)
          const melNote = chord.melody[step]!;
          if (step === 0 || step === 2 || step === 4 || step === 5 || step === 7) {
            addSynthNote(
              left,
              right,
              sr,
              st,
              eighth * 1.15,
              melNote,
              (isClimax ? 0.62 : 0.44) * gain * swell,
              step % 2 === 0 ? -0.22 : 0.22
            );
          }
          if (step === 0 || step === 4) {
            addPianoNote(left, right, sr, st, beat * 0.85, chord.notes[1]! + 12, 0.38 * gain * swell, -0.2);
          }
        }
      }

      // Abrupt dramatic stop right at 81.2s before silencio_abrupto (clean 35ms cut so silence hits hard!)
      if (isClimax) {
        const cutStart = Math.max(0, Math.floor((sec.endSec - 0.04) * sr));
        const cutEnd = Math.min(n, Math.floor((sec.endSec + 0.06) * sr));
        for (let i = cutStart; i < cutEnd; i++) {
          const w = Math.max(0, 1 - (i - cutStart) / Math.max(1, Math.floor(0.035 * sr)));
          left[i] *= w;
          right[i] *= w;
        }
      }
    } else if (sec.phase === 'cierre_comico_tacos') {
      // Warm, bouncy, joyful Mexican acoustic finale: Karplus-Strong nylon guitar + upright bass + piano + brushed groove
      const totalBars = Math.ceil(secDur / bar);
      for (let b = 0; b < totalBars; b++) {
        const bStart = sec.startSec + b * bar;
        if (bStart >= sec.endSec) break;
        const ch = tacosChords[b % tacosChords.length]!;

        for (let step = 0; step < 8; step++) {
          const st = bStart + step * eighth;
          if (st >= sec.endSec) break;
          const vel = 0.88 + rng() * 0.14;

          // Nylon acoustic guitar lead melody (Karplus-Strong!)
          const melMidi = ch.mel[step]!;
          addGuitarPluck(left, right, sr, st, eighth * 1.45, melMidi, 0.88 * gain * vel, 0.24, b * 17 + step);

          // Upbeat guitar chord strum on off-beats (steps 1, 3, 5, 7)
          if (step % 2 === 1) {
            ch.triad.slice(0, 3).forEach((note, ni) => {
              addGuitarPluck(
                left,
                right,
                sr,
                st + ni * 0.011,
                eighth * 0.9,
                note,
                0.42 * gain * vel,
                -0.28 + ni * 0.06,
                b * 91 + step * 7 + ni
              );
            });
          }

          // Cheerful bouncy bass (root -> fifth)
          if (step === 0 || step === 4) {
            addBassNote(left, right, sr, st, beat * 0.85, step === 0 ? ch.root : ch.fifth, 0.74 * gain);
          }

          // Warm piano comping on beats 1 and 3
          if (step === 0 || step === 4) {
            addPianoNote(left, right, sr, st, beat * 0.8, ch.triad[1]!, 0.44 * gain, -0.2);
            addPianoNote(left, right, sr, st, beat * 0.8, ch.triad[2]!, 0.38 * gain, -0.1);
          }

          // Light playful shaker + soft kick
          addDrumHit(left, right, sr, st, 'shaker', (step % 2 === 0 ? 0.55 : 0.36) * gain, b * 23 + step);
          if (step === 0 || step === 4) {
            addDrumHit(left, right, sr, st, 'kick', 0.42 * gain, b * 29 + step);
          }
        }
      }
    }
  }

  // Apply lush stereo Schroeder reverb (respecting the abrupt silence gap cleanly!)
  applyStereoSchroederReverb(left, right, sr, 0.32);

  // Enforce true dead silence during silencio_abrupto section so dramatic pause is razor sharp
  for (const sec of params.sections) {
    if (sec.phase === 'silencio_abrupto' && sec.enabled) {
      const i0 = Math.max(0, Math.floor((sec.startSec + 0.08) * sr));
      const i1 = Math.min(n, Math.floor(sec.endSec * sr));
      const fadeLen = Math.min(Math.floor(0.18 * sr), Math.max(1, i1 - i0));
      for (let i = i0; i < i1; i++) {
        const w = i - i0 < fadeLen ? 1 - (i - i0) / fadeLen : 0;
        left[i] *= w * 0.15;
        right[i] *= w * 0.15;
      }
    }
  }

  // Gentle master tail fade-out at end of score
  const tailFade = Math.min(n, Math.floor(1.3 * sr));
  for (let i = n - tailFade; i < n; i++) {
    const u = (n - i) / Math.max(1, tailFade);
    left[i] *= u;
    right[i] *= u;
  }

  return { left, right, sampleRate: sr, durationSec: params.durationSec };
}

// ============================================================================
// LEGACY MUSIC ENGINE 1.0 (PRESERVED FOR PRODUCTION 01 — ORIGINAL)
// ============================================================================

export function renderCinematicMusicTrackV1(params: {
  durationSec: number;
  sampleRate: number;
  sections: readonly MusicSectionCue[];
  masterGain?: number;
}): RenderedStereoAudio {
  const sr = params.sampleRate;
  const n = Math.ceil(params.durationSec * sr);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const masterGain = params.masterGain ?? 0.62;

  const actionRoots = [38, 34, 36, 33];
  const actionArp = [
    [50, 53, 57, 62, 57, 53, 60, 57],
    [46, 50, 53, 58, 53, 50, 57, 53],
    [48, 52, 55, 60, 55, 52, 58, 55],
    [45, 49, 52, 57, 52, 49, 55, 52],
  ];
  const comedyBass = [38, 43, 45, 38];
  const comedyMelody = [62, 66, 69, 71, 69, 66, 67, 64, 66, 62, 69, 74, 71, 69, 66, 62];

  for (const sec of params.sections) {
    if (!sec.enabled || sec.intensity <= 0.001 || sec.phase === 'silencio_abrupto') continue;
    const i0 = Math.max(0, Math.floor(sec.startSec * sr));
    const i1 = Math.min(n, Math.floor(sec.endSec * sr));
    const secLen = Math.max(1, i1 - i0);
    const beatDur = 60 / Math.max(50, Math.min(180, sec.tempoBpm));
    const eighthDur = beatDur * 0.5;
    const barDur = beatDur * 4;
    const fadeInSec = sec.phase === 'cierre_comico_tacos' ? 0.18 : 0.65;
    const fadeOutSec = sec.phase === 'climax_final' ? 0.06 : sec.phase === 'cierre_comico_tacos' ? 1.4 : 0.35;
    const nextNoise = makeRng(918273 + Math.round(sec.startSec * 100));

    for (let i = i0; i < i1; i++) {
      const localT = (i - i0) / sr;
      const remainT = (i1 - i) / sr;
      const uSec = (i - i0) / secLen;
      const env =
        Math.min(1, localT / Math.max(0.02, fadeInSec)) *
        Math.min(1, remainT / Math.max(0.02, fadeOutSec)) *
        sec.intensity *
        masterGain;

      let lSig = 0;
      let rSig = 0;
      if (sec.phase === 'tension_inicial') {
        const drone = Math.sin(2 * Math.PI * 55 * localT) * 0.32 + Math.sin(2 * Math.PI * 110.3 * localT) * 0.12;
        const breath = 0.55 + 0.45 * Math.sin(localT * 0.9);
        lSig = drone * breath * 0.45;
        rSig = drone * breath * 0.42;
      } else if (sec.phase === 'entrada_progresiva') {
        const build = 0.25 + 0.75 * uSec;
        const beatPos = localT % beatDur;
        const tom = Math.sin(2 * Math.PI * (84 * Math.exp(-beatPos * 12) + 42) * beatPos) * Math.exp(-beatPos * 10) * 0.58;
        const padL = Math.sin(2 * Math.PI * midiToHz(38) * localT) * 0.35 + Math.sin(2 * Math.PI * midiToHz(45) * localT) * 0.22;
        const padR = Math.sin(2 * Math.PI * midiToHz(38) * 1.002 * localT) * 0.35 + Math.sin(2 * Math.PI * midiToHz(50) * localT) * 0.18;
        lSig = (tom + padL) * build;
        rSig = (tom + padR) * build;
      } else if (
        sec.phase === 'accion_ritmica' ||
        sec.phase === 'intensidad_almacen' ||
        sec.phase === 'climax_final'
      ) {
        const barIdx = Math.floor(localT / barDur) % 4;
        const eighthIdx = Math.floor(localT / eighthDur);
        const stepPos = localT % eighthDur;
        const beatPos = localT % beatDur;
        const rootMidi = actionRoots[barIdx]!;
        const arpNotes = actionArp[barIdx]!;
        const stepInBar = eighthIdx % 8;
        const isKick = stepInBar === 0 || stepInBar === 3 || stepInBar === 4 || (sec.phase === 'climax_final' && stepInBar === 6);
        const kick = isKick ? Math.sin(2 * Math.PI * (118 * Math.exp(-stepPos * 22) + 46) * stepPos) * Math.exp(-stepPos * 15) * 0.68 : 0;
        const isSnare = stepInBar === 2 || stepInBar === 6;
        const snare = isSnare ? (nextNoise() * 0.45 + Math.sin(2 * Math.PI * 195 * stepPos) * 0.35) * Math.exp(-stepPos * 24) * 0.52 : 0;
        const ostFreq = midiToHz(arpNotes[stepInBar]!);
        const ostEnv = Math.exp(-stepPos * 11) * (stepInBar % 2 === 0 ? 1 : 0.72);
        const ostWave = (Math.sin(2 * Math.PI * ostFreq * localT) * 0.65 + Math.sin(2 * Math.PI * ostFreq * 2 * localT) * 0.25 + Math.sin(2 * Math.PI * ostFreq * 3 * localT) * 0.1) * ostEnv * 0.34;
        const bass = Math.tanh(Math.sin(2 * Math.PI * midiToHz(rootMidi) * localT) * 1.6) * Math.exp(-beatPos * 3.8) * 0.34;
        let brass = 0;
        if (sec.phase === 'intensidad_almacen' || sec.phase === 'climax_final') {
          const lf = midiToHz(rootMidi + (sec.phase === 'climax_final' ? 24 : 19) + (stepInBar >= 4 ? 3 : 0));
          brass = (Math.sin(2 * Math.PI * lf * localT) * 0.55 + Math.sin(2 * Math.PI * lf * 2 * localT) * 0.3) * (sec.phase === 'climax_final' ? 0.32 : 0.2);
        }
        const swell = sec.phase === 'climax_final' ? 0.85 + 0.35 * uSec : 1.0;
        lSig = (kick + snare * 0.92 + bass + ostWave * 1.08 + brass * 0.9) * swell;
        rSig = (kick + snare * 1.05 + bass + ostWave * 0.88 + brass * 1.08) * swell;
      } else if (sec.phase === 'cierre_comico_tacos') {
        const barIdx = Math.floor(localT / barDur) % 4;
        const eighthIdx = Math.floor(localT / eighthDur);
        const stepPos = localT % eighthDur;
        const beatPos = localT % beatDur;
        const mf = midiToHz(comedyMelody[eighthIdx % comedyMelody.length]!);
        const pluck = (Math.sin(2 * Math.PI * mf * localT) * 0.68 + Math.sin(2 * Math.PI * mf * 2 * localT) * 0.24) * Math.exp(-stepPos * 9.5) * 0.42;
        const bf = midiToHz(comedyBass[barIdx]! + (Math.floor(localT / beatDur) % 2 === 1 ? 7 : 0));
        const bass = Math.sin(2 * Math.PI * bf * localT) * Math.exp(-beatPos * 4.5) * 0.44;
        const chordEnv = eighthIdx % 2 === 1 ? Math.exp(-stepPos * 14) * 0.2 : 0;
        const chord = (Math.sin(2 * Math.PI * midiToHz(50) * localT) + Math.sin(2 * Math.PI * midiToHz(54) * localT) + Math.sin(2 * Math.PI * midiToHz(57) * localT)) * 0.16 * chordEnv;
        const shaker = nextNoise() * Math.exp(-stepPos * 28) * 0.09;
        lSig = bass + pluck * 1.1 + chord * 0.85 + shaker * 0.7;
        rSig = bass + pluck * 0.85 + chord * 1.1 + shaker * 1.1;
      }
      left[i] += lSig * env;
      right[i] += rSig * env;
    }
  }
  return { left, right, sampleRate: sr, durationSec: params.durationSec };
}

/**
 * Primary dispatcher for cinematic multi-phase soundtracks.
 * Defaults to Music Engine 1.1 (`v1_1`), preserving `v1` for Production 01 — Original.
 */
export function renderCinematicMusicTrack(params: {
  durationSec: number;
  sampleRate: number;
  sections: readonly MusicSectionCue[];
  masterGain?: number;
  engineVersion?: 'v1' | 'v1_1';
}): RenderedStereoAudio {
  if (params.engineVersion === 'v1') {
    return renderCinematicMusicTrackV1(params);
  }
  return renderCinematicMusicTrackV2(params);
}

// ============================================================================
// BELLS / CELESTA INSTRUMENT (MUSIC ENGINE 2.0)
// ============================================================================

function addBellNote(
  left: Float32Array,
  right: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  midi: number,
  velocity: number,
  pan = 0.2
): void {
  const i0 = Math.max(0, Math.floor(startSec * sr));
  const len = Math.min(left.length - i0, Math.ceil(durSec * sr));
  if (len <= 0) return;
  const f0 = midiToHz(midi);
  const [gL, gR] = panGains(pan);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const attack = Math.min(1, t / 0.005);
    const partial1 = Math.sin(2 * Math.PI * f0 * t) * Math.exp(-t * 2.1);
    const partial2 = Math.sin(2 * Math.PI * f0 * 2.756 * t) * Math.exp(-t * 4.2) * 0.34;
    const partial3 = Math.sin(2 * Math.PI * f0 * 5.404 * t) * Math.exp(-t * 7.8) * 0.14;
    const chime = Math.sin(2 * Math.PI * f0 * 2.0 * t) * Math.exp(-t * 3.1) * 0.25;
    const sig = (partial1 + partial2 + partial3 + chime) * attack * velocity * 0.28;
    left[i0 + i] += sig * gL;
    right[i0 + i] += sig * gR;
  }
}

// ============================================================================
// MUSIC STUDIO 2.0 — CUSTOM COMPOSITION GENERATOR (PHASES, SCALES, BELLS, VARIANTS)
// ============================================================================

function sampleTimelinePhase(
  phases: readonly MusicTimelinePhase[] | undefined,
  normTime: number
): MusicTimelinePhase | null {
  if (!phases || phases.length === 0) return null;
  const u = Math.max(0, Math.min(1, normTime));
  return phases.find((p) => u >= p.startRatio && u <= p.endRatio) ?? phases[phases.length - 1]!;
}

export function renderMusicStudioComposition(
  comp: MusicStudioComposition,
  sampleRate = 24000
): RenderedStereoAudio {
  const sr = sampleRate;
  const dur = Math.max(4, Math.min(180, comp.durationSec));
  const n = Math.ceil(dur * sr);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  const keyInfo = MUSIC_STUDIO_KEYS.find((k) => k.id === comp.key) ?? MUSIC_STUDIO_KEYS[0]!;
  const root = keyInfo.rootMidi;
  const minor = keyInfo.minor;
  const scaleSpec =
    MUSIC_SCALES.find((s) => s.id === comp.scale) ??
    MUSIC_SCALES.find((s) => s.id === (minor ? 'menor_natural' : 'mayor')) ??
    MUSIC_SCALES[0]!;
  const progSpec = MUSIC_PROGRESSIONS.find((p) => p.id === comp.progression);

  const prog: readonly (readonly number[])[] = progSpec
    ? progSpec.chords
    : minor
      ? [
          [0, 3, 7, 12],
          [-4, 0, 3, 8],
          [-2, 2, 5, 10],
          [-5, -1, 2, 7],
        ]
      : [
          [0, 4, 7, 12],
          [5, 9, 12, 16],
          [7, 11, 14, 19],
          [0, 4, 7, 14],
        ];

  const beat = 60 / Math.max(52, Math.min(175, comp.tempoBpm));
  const eighth = beat * 0.5;
  const bar = beat * 4;
  const totalBars = Math.ceil(dur / bar);
  const baseMaster = Math.max(0.2, Math.min(1.4, comp.intensity)) * 0.66;
  const inst = comp.instruments;
  const seedOffset = (comp.variantSeed ?? 1) * 101;
  const rng = makeRng(comp.tempoBpm * 31 + root * 17 + comp.genre.length * 13 + seedOffset);

  const rhythm = comp.rhythmStyle ?? (
    comp.genre === 'comedia_tacos' || comp.genre === 'humor_absurdo'
      ? 'sincopa_comedia'
      : comp.genre === 'accion_cinematografica' || comp.genre === 'aventura_epica'
        ? 'ostinato_accion'
        : comp.genre === 'recreaciones_historicas'
          ? 'marcha_historica'
          : comp.genre === 'terror_psicologico' || comp.genre === 'tristeza' || comp.genre === 'ambiente_espacial'
            ? 'ambiental_libre'
            : 'pulso_suave'
  );
  const isUpbeat = rhythm === 'sincopa_comedia' || rhythm === 'ostinato_accion';
  const isSlow = rhythm === 'ambiental_libre' || rhythm === 'pulso_suave';

  for (let b = 0; b < totalBars; b++) {
    const bStart = b * bar;
    if (bStart >= dur) break;
    const phase = sampleTimelinePhase(comp.phases, (bStart + bar * 0.5) / dur);
    const phaseMul = phase ? phase.intensityMul : 1.0;
    const master = baseMaster * phaseMul;
    const instLevel = (id: MusicInstrumentId) => {
      const base = inst[id] ?? 0;
      const mul = phase?.instrumentMul?.[id] ?? 1.0;
      return base * mul;
    };

    const ch = prog[(b + ((comp.variantSeed ?? 1) > 1 ? 1 : 0)) % prog.length]!;
    const bassMidi = root + ch[0]!;
    const chordMidis = ch.map((iv) => root + 12 + iv);

    if (phase?.kind === 'silencio' && phaseMul <= 0.05) {
      continue;
    }

    // Ambient pad across full bar
    const ambientLvl = instLevel('ambient');
    if (ambientLvl > 0.01) {
      addAmbientPad(left, right, sr, bStart, Math.min(bar, dur - bStart), chordMidis, ambientLvl * master);
    }

    // Legato strings chord
    const stringsLvl = instLevel('strings');
    if (stringsLvl > 0.01) {
      addStringVoice(left, right, sr, bStart, Math.min(bar * 0.95, dur - bStart), chordMidis[2]!, stringsLvl * 0.65 * master, 'legato');
      if (!isSlow) {
        addStringVoice(left, right, sr, bStart, Math.min(bar * 0.95, dur - bStart), chordMidis[0]!, stringsLvl * 0.48 * master, 'legato');
      }
    }

    // Brass accent on bar downbeat
    const brassLvl = instLevel('brass');
    if (brassLvl > 0.01) {
      addBrassNote(left, right, sr, bStart, Math.min(beat * 2.1, dur - bStart), chordMidis[0]!, brassLvl * 0.72 * master, -0.14);
      addBrassNote(left, right, sr, bStart, Math.min(beat * 2.1, dur - bStart), chordMidis[2]!, brassLvl * 0.62 * master, 0.16);
    }

    // 8th-note rhythmic/melodic grid
    for (let step = 0; step < 8; step++) {
      const st = bStart + step * eighth;
      if (st >= dur - 0.04) break;
      const vel = 0.86 + rng() * 0.16;
      const scaleNote =
        root +
        24 +
        scaleSpec.intervals[(step + b * 2 + (comp.variantSeed ?? 1)) % scaleSpec.intervals.length]!;

      const bassLvl = instLevel('bass');
      if (bassLvl > 0.01) {
        if ((!isSlow && (step === 0 || step === 3 || step === 4 || step === 6)) || (isSlow && (step === 0 || step === 4))) {
          const note = step === 4 ? bassMidi + 7 : bassMidi;
          addBassNote(left, right, sr, st, isSlow ? beat * 1.8 : eighth * 1.0, note, bassLvl * 0.82 * master);
        }
      }

      const pianoLvl = instLevel('piano');
      if (pianoLvl > 0.01) {
        if (step === 0 || step === 2 || step === 4 || step === 6) {
          const pMidi =
            step === 6
              ? scaleNote
              : chordMidis[step % chordMidis.length]! + (step === 4 ? 12 : 0);
          addPianoNote(left, right, sr, st, isSlow ? beat * 1.6 : beat * 0.9, pMidi, pianoLvl * 0.68 * master * vel, -0.2);
        }
        if (step === 0) {
          addPianoNote(left, right, sr, st, beat * 1.4, chordMidis[1]!, pianoLvl * 0.45 * master, 0.12);
        }
      }

      const guitarLvl = instLevel('guitar');
      if (guitarLvl > 0.01) {
        const melNote = step % 3 === 0 ? scaleNote : chordMidis[(step + b) % chordMidis.length]! + 12;
        if (isUpbeat || step % 2 === 0) {
          addGuitarPluck(left, right, sr, st, eighth * 1.5, melNote, guitarLvl * 0.85 * master * vel, 0.24, b * 19 + step + seedOffset);
        }
        if (rhythm === 'sincopa_comedia' && step % 2 === 1) {
          addGuitarPluck(left, right, sr, st, eighth * 0.85, chordMidis[0]!, guitarLvl * 0.45 * master, -0.24, b * 29 + step);
        }
      }

      if (stringsLvl > 0.01 && !isSlow) {
        addStringVoice(left, right, sr, st, eighth * 0.78, chordMidis[step % chordMidis.length]!, stringsLvl * 0.62 * master * vel, 'spiccato');
      }

      const synthLvl = instLevel('synth');
      if (synthLvl > 0.01) {
        const arpMidi = step % 2 === 0 ? scaleNote : chordMidis[(step * 2 + b) % chordMidis.length]! + 12;
        if (!isSlow || step % 2 === 0) {
          addSynthNote(left, right, sr, st, eighth * 1.1, arpMidi, synthLvl * 0.56 * master * vel, step % 2 === 0 ? -0.22 : 0.22);
        }
      }

      const bellsLvl = instLevel('bells');
      if (bellsLvl > 0.01) {
        const bellTrigger =
          rhythm === 'ambiental_libre'
            ? step === 0 || (b % 2 === 1 && step === 5)
            : step === 0 || step === 4 || (rhythm === 'sincopa_comedia' && step === 6);
        if (bellTrigger) {
          const bellMidi = scaleNote + (comp.genre === 'terror_psicologico' ? 0 : 12);
          addBellNote(
            left,
            right,
            sr,
            st,
            Math.min(beat * 2.6, dur - st),
            bellMidi,
            bellsLvl * 0.85 * master * vel,
            step % 4 === 0 ? -0.26 : 0.26
          );
        }
      }

      const drumsLvl = instLevel('drums');
      if (drumsLvl > 0.01) {
        if (step === 0 || (!isSlow && (step === 3 || step === 4))) {
          addDrumHit(left, right, sr, st, 'kick', drumsLvl * 0.8 * master * vel, b * 11 + step);
        }
        if (!isSlow && (step === 2 || step === 6)) {
          addDrumHit(left, right, sr, st, 'snare', drumsLvl * 0.68 * master * vel, b * 13 + step);
        }
        addDrumHit(left, right, sr, st, rhythm === 'sincopa_comedia' ? 'shaker' : 'hihat', drumsLvl * 0.52 * master * vel, b * 17 + step);
      }

      const percLvl = instLevel('cinematic_perc');
      if (percLvl > 0.01) {
        const taikoHit =
          rhythm === 'marcha_historica'
            ? step === 0 || step === 2 || step === 4 || step === 6
            : step === 0 || (!isSlow && step === 5);
        if (taikoHit) {
          addDrumHit(left, right, sr, st, 'taiko', percLvl * 0.78 * master * vel, b * 23 + step);
        }
        if (!isSlow && step === 7) {
          addDrumHit(left, right, sr, st, 'rim', percLvl * 0.45 * master * vel, b * 37 + step);
        }
      }
    }
  }

  applyStereoSchroederReverb(left, right, sr, comp.reverbWet);

  // Smooth fade-in and fade-out
  const fIn = Math.min(n, Math.floor(0.25 * sr));
  const fOut = Math.min(n, Math.floor(1.1 * sr));
  for (let i = 0; i < fIn; i++) {
    const w = i / Math.max(1, fIn);
    left[i] *= w;
    right[i] *= w;
  }
  for (let i = n - fOut; i < n; i++) {
    const w = (n - i) / Math.max(1, fOut);
    left[i] *= w;
    right[i] *= w;
  }

  return { left, right, sampleRate: sr, durationSec: dur };
}

export function createDefaultMusicComposition(genreId: MusicGenreId = 'accion_cinematografica'): MusicStudioComposition {
  const spec = MUSIC_STUDIO_GENRES.find((g) => g.id === genreId) ?? MUSIC_STUDIO_GENRES[0]!;
  return {
    id: `mus-comp-${Date.now()}`,
    name: `${spec.label} #1`,
    genre: spec.id,
    tempoBpm: spec.defaultTempoBpm,
    key: spec.defaultKey,
    scale: spec.defaultScale ?? (spec.defaultKey.endsWith('m') ? 'menor_natural' : 'mayor'),
    progression: spec.defaultProgression ?? 'epica',
    rhythmStyle: spec.defaultRhythm ?? 'ostinato_accion',
    durationSec: 24,
    intensity: 0.92,
    reverbWet: spec.defaultReverbWet ?? 0.34,
    variantSeed: 1,
    phases: createDefaultMusicPhases(),
    instruments: { ...spec.defaultInstruments },
    createdAt: new Date().toISOString(),
  };
}

/**
 * Honest Text-to-Musical-Parameters Translator (Music Studio 2.0):
 * Maps natural Spanish/English descriptive cues into real procedural parameters
 * (genre, BPM, key, scale, instruments, reverb, phases). Explicitly documents
 * that it does NOT invoke a neural audio generation model like Lyria.
 */
export function interpretMusicPromptToParams(prompt: string): {
  composition: MusicStudioComposition;
  matchedHints: string[];
  honestNotice: string;
} {
  const q = prompt.trim().toLowerCase();
  const matchedHints: string[] = [];

  let genre: MusicGenreId = 'ciencia_ficcion';
  if (/terror|miedo|horror|oscuro|entidad|pesadilla|fantasma/.test(q)) {
    genre = 'terror_psicologico';
    matchedHints.push('Preset: Terror psicológico');
  } else if (/ciencia|ficci[oó]n|espacio|futur|nave|sci-?fi|planeta|observatorio/.test(q)) {
    genre = 'ciencia_ficcion';
    matchedHints.push('Preset: Ciencia ficción');
  } else if (/acci[oó]n|pelea|persecuci[oó]n|combate|batalla|adrenalina/.test(q)) {
    genre = 'accion_cinematografica';
    matchedHints.push('Preset: Acción');
  } else if (/documental|cient[ií]fic|laboratorio|descubrimiento|estudio/.test(q)) {
    genre = 'documentales_cientificos';
    matchedHints.push('Preset: Documentales científicos');
  } else if (/naturaleza|bosque|selva|mar|amanecer|animales|org[aá]nic/.test(q)) {
    genre = 'naturaleza';
    matchedHints.push('Preset: Naturaleza');
  } else if (/triste|melanc|llorar|despedida|nostalg|drama/.test(q)) {
    genre = 'tristeza';
    matchedHints.push('Preset: Tristeza');
  } else if (/suspenso|tensi[oó]n|misterio|investig|sigilo/.test(q)) {
    genre = 'suspenso_almacen';
    matchedHints.push('Preset: Suspenso');
  } else if (/humor|absurd|c[oó]mic|comedia|gracioso|divertid|tacos/.test(q)) {
    genre = 'humor_absurdo';
    matchedHints.push('Preset: Humor absurdo');
  } else if (/aventura|viaje|heroic|exploraci[oó]n|[eé]pic/.test(q)) {
    genre = 'aventura_epica';
    matchedHints.push('Preset: Aventuras');
  } else if (/hist[oó]ric|roma|imperio|medieval|antigu|guerra|leg[ií][oó]n/.test(q)) {
    genre = 'recreaciones_historicas';
    matchedHints.push('Preset: Recreaciones históricas');
  }

  const comp = createDefaultMusicComposition(genre);
  comp.name = prompt.trim() ? prompt.trim().slice(0, 44) : comp.name;

  if (/lento|calma|suave|pausad/.test(q)) {
    comp.tempoBpm = Math.max(60, comp.tempoBpm - 18);
    matchedHints.push(`Tempo lento (${comp.tempoBpm} BPM)`);
  } else if (/r[aá]pido|veloz|intenso|fren[eé]tic/.test(q)) {
    comp.tempoBpm = Math.min(152, comp.tempoBpm + 18);
    comp.intensity = Math.min(1.25, comp.intensity + 0.14);
    matchedHints.push(`Tempo rápido (${comp.tempoBpm} BPM)`);
  }

  if (/campana|celesta|bell/.test(q)) {
    comp.instruments.bells = Math.max(0.75, comp.instruments.bells);
    matchedHints.push('Campanas reforzadas');
  }
  if (/piano/.test(q)) {
    comp.instruments.piano = Math.max(0.85, comp.instruments.piano);
    matchedHints.push('Piano protagonista');
  }
  if (/guitarra/.test(q)) {
    comp.instruments.guitar = Math.max(0.88, comp.instruments.guitar);
    matchedHints.push('Guitarra protagonista');
  }
  if (/cuerdas|viol[ií]n|orquesta/.test(q)) {
    comp.instruments.strings = Math.max(0.9, comp.instruments.strings);
    matchedHints.push('Cuerdas orquestales');
  }
  if (/sinte|synth|electr[oó]nic/.test(q)) {
    comp.instruments.synth = Math.max(0.88, comp.instruments.synth);
    matchedHints.push('Sintetizador destacado');
  }
  if (/tambor|taiko|percusi[oó]n/.test(q)) {
    comp.instruments.cinematic_perc = Math.max(0.9, comp.instruments.cinematic_perc);
    matchedHints.push('Percusión cinematográfica');
  }

  return {
    composition: comp,
    matchedHints: matchedHints.length > 0 ? matchedHints : ['Configuración base Ciencia ficción'],
    honestNotice:
      'Traductor honesto de texto a parámetros musicales: interpreta palabras clave en BPM, escala, progresión, fases e instrumentos del motor procedural local (Music Engine 2.0). No equivale a modelos neuronales en la nube como Lyria; para pistas externas de Lyria, impórtalas directamente en Audio Mixer 2.0.',
  };
}

const MUSIC_STUDIO_STORAGE_KEY = 'pedro_unified_music_studio_compositions_v1';

export function loadSavedMusicCompositions(): MusicStudioComposition[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MUSIC_STUDIO_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMusicComposition(comp: MusicStudioComposition): MusicStudioComposition[] {
  const existing = loadSavedMusicCompositions().filter((c) => c.id !== comp.id);
  const next = [comp, ...existing].slice(0, 40);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MUSIC_STUDIO_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
  }
  return next;
}

export function deleteSavedMusicComposition(id: string): MusicStudioComposition[] {
  const next = loadSavedMusicCompositions().filter((c) => c.id !== id);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MUSIC_STUDIO_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }
  return next;
}
