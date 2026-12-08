/**
 * Biblioteca de estilos del Music Engine 2.0 (dic-08). Cada estilo define tempo, compás, tonalidades y modos,
 * progresiones por tipo de sección, orquestación por sección (qué instrumento cumple qué papel) y células rítmicas
 * del motivo. El compositor (`musicComposer.ts`) elige con la semilla y desarrolla el material: no son secuencias
 * aleatorias de notas sino una estructura con identidad (motivo, armonía funcional, dinámica por sección).
 */
import type { MusicStyleId, MusicStyleSpec, StyleChord, StyleOrchestration } from './musicScore';

const c = (degree: number, quality: StyleChord['quality'] = 'd'): StyleChord => ({ degree, quality });

// Orquestaciones reutilizables
const DOC_APERTURA: StyleOrchestration = {
  cuerdas: { role: 'colchon', level: 0.55 },
  contrabajos: { role: 'bajo_largo', level: 0.6 },
  piano: { role: 'ostinato', level: 0.5 },
  celesta: { role: 'brillo', level: 0.5 },
  timbales: { role: 'pulso_timbal', level: 0.35 },
};
const DOC_DESARROLLO: StyleOrchestration = {
  cuerdas: { role: 'colchon', level: 0.62 },
  violines: { role: 'melodia', level: 0.62 },
  piano: { role: 'ostinato', level: 0.58 },
  pizzicato: { role: 'staccato_humor', level: 0.62 },
  contrabajos: { role: 'bajo_pizz', level: 0.6 },
  fagot: { role: 'contramelodia', level: 0.42 },
  celesta: { role: 'brillo', level: 0.4 },
  timbales: { role: 'pulso_timbal', level: 0.4 },
};
const DOC_CLIMAX: StyleOrchestration = {
  cuerdas: { role: 'colchon', level: 0.85 },
  violines: { role: 'melodia', level: 0.85, octave: 1 },
  cellos: { role: 'contramelodia', level: 0.7 },
  contrabajos: { role: 'bajo_largo', level: 0.8 },
  trompas: { role: 'fanfarria', level: 0.75 },
  trombones: { role: 'colchon', level: 0.5 },
  trompetas: { role: 'fanfarria', level: 0.45 },
  piano: { role: 'arpegio', level: 0.5 },
  timbales: { role: 'pulso_timbal', level: 0.7 },
  gran_cassa: { role: 'golpes_climax', level: 0.6 },
  platillo: { role: 'golpes_climax', level: 0.5 },
  caja: { role: 'redoble', level: 0.5 },
  arpa: { role: 'arpegio', level: 0.45 },
};
const DOC_CIERRE: StyleOrchestration = {
  cuerdas: { role: 'colchon', level: 0.5 },
  piano: { role: 'arpegio', level: 0.45 },
  pizzicato: { role: 'staccato_humor', level: 0.5 },
  celesta: { role: 'brillo', level: 0.55 },
  contrabajos: { role: 'bajo_largo', level: 0.5 },
};

export const MUSIC_STYLE_LIBRARY: Record<MusicStyleId, MusicStyleSpec> = {
  documental_cientifico: {
    id: 'documental_cientifico',
    label: 'Documental científico',
    description: 'Ostinato de piano de «descubrimiento», cuerdas cálidas, celesta y timbal; clímax orquestal épico.',
    bpm: [92, 100],
    meter: [4, 4],
    tonicMidi: [57, 62, 55], // La, Re, Sol
    modes: ['dorico', 'menor'],
    progressions: {
      apertura: [
        [c(0), c(5), c(2), c(6)],
        [c(0), c(3), c(5), c(4)],
      ],
      desarrollo: [
        [c(5), c(6), c(0), c(0)],
        [c(0), c(6), c(5), c(6)],
        [c(3, 'm7'), c(6), c(2, 'maj7'), c(5)],
      ],
      puente: [[c(5), c(6), c(4, 'sus4'), c(4, '7')]],
      climax: [
        [c(5), c(6), c(0), c(0)],
        [c(5), c(6), c(2), c(4, 'sus4')],
      ],
      cierre: [[c(5), c(6), c(0, 'M'), c(0, 'M')]],
    },
    orchestration: {
      apertura: DOC_APERTURA,
      desarrollo: DOC_DESARROLLO,
      puente: { ...DOC_DESARROLLO, caja: { role: 'redoble', level: 0.4 }, trompas: { role: 'colchon', level: 0.45 } },
      climax: DOC_CLIMAX,
      cierre: DOC_CIERRE,
    },
    motifRhythms: [
      [1, 0.5, 0.5, 2],
      [1.5, 0.5, 1, 1],
      [0.5, 0.5, 1, 2],
    ],
    reverb: { wet: 0.32, rt60: 2.3, predelayMs: 24 },
  },
  cinematografico_epico: {
    id: 'cinematografico_epico',
    label: 'Cinematográfico épico',
    description: 'Ostinato de cuerdas, metales heroicos, timbales y platillos; progresiones de tráiler.',
    bpm: [96, 112],
    meter: [4, 4],
    tonicMidi: [50, 52, 48],
    modes: ['menor', 'dorico'],
    progressions: {
      apertura: [[c(0), c(5), c(2), c(6)]],
      desarrollo: [[c(0), c(5), c(6), c(6)], [c(5), c(2), c(6), c(0)]],
      climax: [[c(5), c(6), c(0), c(0)], [c(5), c(2), c(6), c(4, 'sus4')]],
      cierre: [[c(5), c(6), c(0, 'M'), c(0, 'M')]],
    },
    orchestration: {
      apertura: { cuerdas: { role: 'ostinato', level: 0.6 }, contrabajos: { role: 'bajo_largo', level: 0.7 }, timbales: { role: 'pulso_timbal', level: 0.5 }, trompas: { role: 'colchon', level: 0.45 } },
      desarrollo: { ...DOC_CLIMAX, trompetas: undefined, platillo: undefined },
      climax: DOC_CLIMAX,
      cierre: { cuerdas: { role: 'colchon', level: 0.6 }, trompas: { role: 'melodia', level: 0.6 }, timbales: { role: 'pulso_timbal', level: 0.4 } },
    },
    motifRhythms: [[1.5, 0.5, 2], [1, 1, 2]],
    reverb: { wet: 0.34, rt60: 2.6, predelayMs: 28 },
  },
  comedia: {
    id: 'comedia',
    label: 'Comedia',
    description: 'Pizzicato saltarín, fagot y clarinete en staccato, bajo con brincos; remates de orquesta.',
    bpm: [112, 126],
    meter: [4, 4],
    tonicMidi: [60, 65, 62],
    modes: ['mayor'],
    progressions: {
      apertura: [[c(0), c(5), c(3), c(4, '7')]],
      desarrollo: [[c(0), c(3), c(4, '7'), c(0)], [c(0), c(1, 'm7'), c(4, '7'), c(0)]],
      climax: [[c(3), c(4, '7'), c(0), c(5)]],
      cierre: [[c(3), c(4, '7'), c(0), c(0)]],
    },
    orchestration: {
      apertura: { pizzicato: { role: 'staccato_humor', level: 0.7 }, contrabajos: { role: 'bajo_pizz', level: 0.6 }, clarinete: { role: 'melodia', level: 0.5 } },
      desarrollo: { pizzicato: { role: 'staccato_humor', level: 0.7 }, fagot: { role: 'melodia', level: 0.6 }, contrabajos: { role: 'bajo_pizz', level: 0.6 }, celesta: { role: 'brillo', level: 0.4 }, clarinete: { role: 'contramelodia', level: 0.4 } },
      climax: { cuerdas: { role: 'colchon', level: 0.6 }, violines: { role: 'melodia', level: 0.7 }, trompas: { role: 'fanfarria', level: 0.6 }, timbales: { role: 'pulso_timbal', level: 0.5 }, contrabajos: { role: 'bajo_pizz', level: 0.6 } },
      cierre: { pizzicato: { role: 'staccato_humor', level: 0.6 }, contrabajos: { role: 'bajo_pizz', level: 0.5 } },
    },
    motifRhythms: [[0.5, 0.5, 0.5, 0.5, 1, 1], [0.5, 0.5, 1, 0.5, 0.5, 1]],
    reverb: { wet: 0.2, rt60: 1.4, predelayMs: 12 },
  },
  suspenso: {
    id: 'suspenso',
    label: 'Suspenso',
    description: 'Ostinato grave, cuerdas en trémolo, golpes de timbal y crescendos.',
    bpm: [84, 96],
    meter: [4, 4],
    tonicMidi: [52, 50],
    modes: ['frigio'], // el bII (napolitano) del suspenso es diatónico en frigio
    progressions: {
      apertura: [[c(0), c(0), c(1), c(0)]],
      desarrollo: [[c(0), c(5), c(1), c(4, '7')]],
      climax: [[c(5), c(1), c(4, '7'), c(0)]],
      cierre: [[c(0), c(1), c(0), c(0)]],
    },
    orchestration: {
      apertura: { contrabajos: { role: 'ostinato', level: 0.6 }, cuerdas: { role: 'colchon', level: 0.4 }, timbales: { role: 'pulso_timbal', level: 0.4 } },
      desarrollo: { contrabajos: { role: 'ostinato', level: 0.7 }, cuerdas: { role: 'colchon', level: 0.55 }, piano: { role: 'brillo', level: 0.4 }, caja: { role: 'redoble', level: 0.35 } },
      climax: { ...DOC_CLIMAX, piano: { role: 'ostinato', level: 0.5 } },
      cierre: { cuerdas: { role: 'colchon', level: 0.4 }, piano: { role: 'brillo', level: 0.35 } },
    },
    motifRhythms: [[2, 1, 1], [1, 1, 2]],
    reverb: { wet: 0.3, rt60: 2.2, predelayMs: 20 },
  },
  terror_psicologico: {
    id: 'terror_psicologico',
    label: 'Terror psicológico',
    description: 'Clusters de cuerdas, pad oscuro, celesta desafinada y golpes graves; mucho espacio.',
    bpm: [62, 72],
    meter: [4, 4],
    tonicMidi: [50, 49],
    modes: ['frigio'],
    progressions: {
      apertura: [[c(0), c(1), c(0), c(4, 'dim')]],
      desarrollo: [[c(0), c(1), c(6, 'dim'), c(0)]],
      climax: [[c(1), c(4, 'dim'), c(0), c(1)]],
      cierre: [[c(0), c(0), c(1), c(0)]],
    },
    orchestration: {
      apertura: { pad: { role: 'colchon', level: 0.6 }, celesta: { role: 'brillo', level: 0.35 }, contrabajos: { role: 'bajo_largo', level: 0.5 } },
      desarrollo: { pad: { role: 'colchon', level: 0.6 }, cuerdas: { role: 'colchon', level: 0.45 }, piano: { role: 'brillo', level: 0.4 }, gran_cassa: { role: 'pulso_timbal', level: 0.4 } },
      climax: { cuerdas: { role: 'colchon', level: 0.8 }, trombones: { role: 'colchon', level: 0.55 }, gran_cassa: { role: 'golpes_climax', level: 0.7 }, platillo: { role: 'golpes_climax', level: 0.4 } },
      cierre: { pad: { role: 'colchon', level: 0.45 }, celesta: { role: 'brillo', level: 0.3 } },
    },
    motifRhythms: [[3, 1], [2, 2]],
    reverb: { wet: 0.42, rt60: 3.2, predelayMs: 40 },
  },
  misterio: {
    id: 'misterio',
    label: 'Misterio',
    description: 'Arpa y celesta, flauta en registro grave, cuerdas suaves en dórico.',
    bpm: [76, 88],
    meter: [4, 4],
    tonicMidi: [57, 55],
    modes: ['dorico', 'menor'],
    progressions: {
      apertura: [[c(0), c(3), c(0), c(6)]],
      desarrollo: [[c(0), c(3), c(5), c(6)]],
      climax: [[c(5), c(6), c(0), c(3)]],
      cierre: [[c(3), c(6), c(0), c(0)]],
    },
    orchestration: {
      apertura: { arpa: { role: 'arpegio', level: 0.55 }, cuerdas: { role: 'colchon', level: 0.4 }, celesta: { role: 'brillo', level: 0.4 } },
      desarrollo: { arpa: { role: 'arpegio', level: 0.5 }, flauta: { role: 'melodia', level: 0.55 }, cuerdas: { role: 'colchon', level: 0.5 }, contrabajos: { role: 'bajo_largo', level: 0.5 } },
      climax: { ...DOC_CLIMAX, trompetas: undefined },
      cierre: { arpa: { role: 'arpegio', level: 0.45 }, celesta: { role: 'brillo', level: 0.4 } },
    },
    motifRhythms: [[1, 1, 2], [1.5, 0.5, 2]],
    reverb: { wet: 0.38, rt60: 2.6, predelayMs: 30 },
  },
  naturaleza: {
    id: 'naturaleza',
    label: 'Naturaleza',
    description: 'Mayor/lidio, arpa, flauta y cuerdas abiertas; amplitud y calma.',
    bpm: [72, 84],
    meter: [3, 4],
    tonicMidi: [62, 65, 60],
    modes: ['lidio', 'mayor'],
    progressions: {
      apertura: [[c(0, 'add9'), c(1), c(0, 'add9'), c(4)]],
      desarrollo: [[c(0), c(3), c(5), c(4)]],
      climax: [[c(3), c(4), c(5), c(0)]],
      cierre: [[c(3), c(0, 'add9'), c(4, 'sus4'), c(0)]],
    },
    orchestration: {
      apertura: { arpa: { role: 'arpegio', level: 0.55 }, cuerdas: { role: 'colchon', level: 0.45 }, flauta: { role: 'melodia', level: 0.45 } },
      desarrollo: { arpa: { role: 'arpegio', level: 0.5 }, violines: { role: 'melodia', level: 0.55 }, cuerdas: { role: 'colchon', level: 0.55 }, trompas: { role: 'colchon', level: 0.35 }, contrabajos: { role: 'bajo_largo', level: 0.5 } },
      climax: { cuerdas: { role: 'colchon', level: 0.75 }, violines: { role: 'melodia', level: 0.75, octave: 1 }, trompas: { role: 'fanfarria', level: 0.55 }, timbales: { role: 'pulso_timbal', level: 0.45 }, arpa: { role: 'arpegio', level: 0.45 } },
      cierre: { arpa: { role: 'arpegio', level: 0.45 }, flauta: { role: 'melodia', level: 0.35 }, cuerdas: { role: 'colchon', level: 0.4 } },
    },
    motifRhythms: [[1, 1, 1], [2, 1], [1.5, 0.5, 1]],
    reverb: { wet: 0.36, rt60: 2.4, predelayMs: 26 },
  },
  ciencia_ficcion: {
    id: 'ciencia_ficcion',
    label: 'Ciencia ficción',
    description: 'Pad y sintetizador analógico con ostinato, cuerdas y metales graves; lidio para el asombro.',
    bpm: [88, 104],
    meter: [4, 4],
    tonicMidi: [52, 50],
    modes: ['lidio', 'dorico'],
    progressions: {
      apertura: [[c(0), c(1), c(0), c(1)]],
      desarrollo: [[c(0), c(1), c(5), c(4)]],
      climax: [[c(5), c(4), c(1), c(0)]],
      cierre: [[c(0), c(1), c(0), c(0)]],
    },
    orchestration: {
      apertura: { pad: { role: 'colchon', level: 0.6 }, sinte: { role: 'ostinato', level: 0.45 }, contrabajos: { role: 'bajo_largo', level: 0.5 } },
      desarrollo: { pad: { role: 'colchon', level: 0.55 }, sinte: { role: 'ostinato', level: 0.5 }, cuerdas: { role: 'colchon', level: 0.5 }, violines: { role: 'melodia', level: 0.5 }, timbales: { role: 'pulso_timbal', level: 0.35 } },
      climax: { ...DOC_CLIMAX, sinte: { role: 'ostinato', level: 0.45 } },
      cierre: { pad: { role: 'colchon', level: 0.5 }, celesta: { role: 'brillo', level: 0.4 } },
    },
    motifRhythms: [[1, 1, 2], [0.5, 0.5, 1, 2]],
    reverb: { wet: 0.4, rt60: 2.8, predelayMs: 32 },
  },
  ambiente_emocional: {
    id: 'ambiente_emocional',
    label: 'Ambiente emocional',
    description: 'Piano íntimo, cuerdas que crecen, chelo como voz; progresiones nostálgicas.',
    bpm: [66, 78],
    meter: [4, 4],
    tonicMidi: [60, 62, 55],
    modes: ['mayor', 'menor'],
    progressions: {
      apertura: [[c(0), c(4), c(5), c(3)]],
      desarrollo: [[c(5), c(3), c(0), c(4)]],
      climax: [[c(3), c(4), c(5), c(0)]],
      cierre: [[c(3), c(4, 'sus4'), c(0), c(0)]],
    },
    orchestration: {
      apertura: { piano: { role: 'arpegio', level: 0.6 }, cuerdas: { role: 'colchon', level: 0.35 } },
      desarrollo: { piano: { role: 'arpegio', level: 0.55 }, cellos: { role: 'melodia', level: 0.6 }, cuerdas: { role: 'colchon', level: 0.5 }, contrabajos: { role: 'bajo_largo', level: 0.45 } },
      climax: { piano: { role: 'arpegio', level: 0.55 }, violines: { role: 'melodia', level: 0.7, octave: 1 }, cuerdas: { role: 'colchon', level: 0.75 }, trompas: { role: 'colchon', level: 0.4 }, contrabajos: { role: 'bajo_largo', level: 0.6 } },
      cierre: { piano: { role: 'arpegio', level: 0.5 }, cuerdas: { role: 'colchon', level: 0.35 } },
    },
    motifRhythms: [[1, 1, 2], [2, 1, 1]],
    reverb: { wet: 0.36, rt60: 2.5, predelayMs: 26 },
  },
};

export const MUSIC_STYLE_IDS = Object.keys(MUSIC_STYLE_LIBRARY) as MusicStyleId[];
