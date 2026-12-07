import {
  ANIMA_SUBTITLE_SCHEMA_VERSION,
  type SubtitleCaption,
  type SubtitleProject,
  type SubtitleWord,
} from './types';
import {
  ASPECT_RATIO_DIMENSIONS,
  applyPresetToCaption,
  createDefaultSpeakers,
  createSafeZoneConfig,
} from './presets';
import { createCaptionFromText, nextSubtitleId } from './parsers';
import { applyKeywordRulesToProject, createDefaultKeywordRules } from './keywordDetector';
import { buildHormigaSubtitleProject } from '../../assets/micro/hormigaProduction01';
import { publicAssetUrl } from '../utils/publicAssetUrl';

export type SubtitleDemoId =
  | 'demo_a_ciencia'
  | 'demo_b_sin_filtros'
  | 'demo_c_ciudad_nunca_duerme'
  | 'demo_d_imperio_romano'
  | 'demo_e_karaoke'
  | 'demo_f_hormiga';

export interface SubtitleDemoMeta {
  id: SubtitleDemoId;
  code: string;
  title: string;
  summary: string;
  badgeColor: string;
}

export const SUBTITLE_DEMOS: readonly SubtitleDemoMeta[] = [
  {
    id: 'demo_a_ciencia',
    code: 'DEMO A',
    title: 'Ciencia y curiosidades',
    summary: 'Subtítulos documentales blancos con palabras científicas resaltadas en amarillo.',
    badgeColor: '#FDE047',
  },
  {
    id: 'demo_b_sin_filtros',
    code: 'DEMO B',
    title: 'Ciencia sin filtros',
    summary: 'Tipografía gruesa con groserías destacadas mediante impacto y vibración sin censura.',
    badgeColor: '#F87171',
  },
  {
    id: 'demo_c_ciudad_nunca_duerme',
    code: 'DEMO C',
    title: 'La ciudad que nunca duerme',
    summary: 'Video real del Ep. 01 con transición de documental científico a diálogos y terror psicológico.',
    badgeColor: '#38BDF8',
  },
  {
    id: 'demo_d_imperio_romano',
    code: 'DEMO D',
    title: 'El Imperio romano y la barra de jabón',
    summary: 'Alternancia entre texto cotidiano, palabras épicas doradas y remates absurdos.',
    badgeColor: '#FBBF24',
  },
  {
    id: 'demo_e_karaoke',
    code: 'DEMO E',
    title: 'Karaoke dinámico',
    summary: 'Resaltado progresivo palabra por palabra con marcas temporales individuales explícitas.',
    badgeColor: '#4ADE80',
  },
  {
    id: 'demo_f_hormiga',
    code: 'PROD 01',
    title: '¿Del tamaño de una hormiga?',
    summary: 'Producción 01 Micro Mundo (111.23 s) con estilos evolutivos de ciencia, exploración y suspenso.',
    badgeColor: '#FACC15',
  },
];

function makeRealTimedWords(entries: [string, number, number][]): SubtitleWord[] {
  return entries.map(([text, startSec, endSec]) => ({
    id: nextSubtitleId('w'),
    text,
    startSec,
    endSec,
    timingSource: 'real_word',
    emphasis: 0,
  }));
}

function buildBaseProject(params: {
  id: string;
  title: string;
  description: string;
  activePresetId: SubtitleProject['activePresetId'];
  media: SubtitleProject['media'];
  captions: SubtitleCaption[];
  markers: SubtitleProject['markers'];
}): SubtitleProject {
  const now = new Date().toISOString();
  const dims = ASPECT_RATIO_DIMENSIONS[params.media.aspectRatio];
  return {
    schemaVersion: ANIMA_SUBTITLE_SCHEMA_VERSION,
    id: params.id,
    title: params.title,
    description: params.description,
    createdAt: now,
    updatedAt: now,
    media: params.media,
    aspectRatio: params.media.aspectRatio,
    resolutionWidth: params.media.width || dims.width,
    resolutionHeight: params.media.height || dims.height,
    fps: params.media.fps || 30,
    activePresetId: params.activePresetId,
    safeZone: createSafeZoneConfig('tiktok', true),
    speakers: createDefaultSpeakers(),
    captions: params.captions,
    keywordRules: createDefaultKeywordRules(),
    markers: params.markers,
    customFonts: [],
    chromaKeyColor: '#00FF00',
    mobileLowResPreview: false,
  };
}

export function createSubtitleDemoProject(demoId: SubtitleDemoId): SubtitleProject {
  if (demoId === 'demo_f_hormiga') {
    return buildHormigaSubtitleProject();
  }
  const speakers = createDefaultSpeakers();

  if (demoId === 'demo_a_ciencia') {
    const captions: SubtitleCaption[] = [
      createCaptionFromText({
        text: 'Tu cerebro consume cerca del 20% de toda la energía del cuerpo.',
        startSec: 0.2,
        endSec: 4.4,
        presetId: 'ciencia_curiosidades',
        speakerId: 'narrador',
        emotionTag: 'scientific',
        speakers,
        sceneTag: 'Introducción',
      }),
      createCaptionFromText({
        text: 'Mientras duermes, millones de neuronas reorganizan tus recuerdos.',
        startSec: 4.6,
        endSec: 9.0,
        presetId: 'ciencia_curiosidades',
        speakerId: 'narrador',
        emotionTag: 'scientific',
        speakers,
        sceneTag: 'Neuronas',
      }),
      createCaptionFromText({
        text: 'Cada sinapsis limpia toxinas metabólicas acumuladas durante el día.',
        startSec: 9.2,
        endSec: 13.6,
        presetId: 'ciencia_curiosidades',
        speakerId: 'narrador',
        emotionTag: 'scientific',
        speakers,
        sceneTag: 'Sinapsis',
      }),
      createCaptionFromText({
        text: 'Sin este proceso biológico, la memoria falla en menos de 48 horas.',
        startSec: 13.8,
        endSec: 18.0,
        presetId: 'ciencia_curiosidades',
        speakerId: 'narrador',
        emotionTag: 'scientific',
        speakers,
        sceneTag: 'Conclusión',
      }),
    ];

    const base = buildBaseProject({
      id: 'demo_a_ciencia',
      title: 'DEMO A — Ciencia y curiosidades',
      description: 'Subtítulos blancos con palabras científicas resaltadas en amarillo.',
      activePresetId: 'ciencia_curiosidades',
      media: {
        kind: 'audio',
        name: 'la_ciudad_ep01_audio.mp3 (Referencia documental)',
        srcUrl: publicAssetUrl('/renders/la_ciudad_ep01_audio.mp3'),
        origin: 'pedro_3d',
        width: 720,
        height: 1280,
        aspectRatio: '9:16',
        durationSec: 18.5,
        fps: 30,
        hasAudio: true,
      },
      captions,
      markers: [
        { id: 'm_a1', timeSec: 0.2, label: 'Dato cerebro', color: '#FDE047' },
        { id: 'm_a2', timeSec: 9.2, label: 'Sinapsis', color: '#38BDF8' },
      ],
    });
    return applyKeywordRulesToProject(base, ['rule_scientific', 'rule_numbers_times']).project;
  }

  if (demoId === 'demo_b_sin_filtros') {
    const captions: SubtitleCaption[] = [
      createCaptionFromText({
        text: '¿Sabías que puedes lavarte la puta cara con agua y jabón?',
        startSec: 0.0,
        endSec: 3.8,
        presetId: 'ciencia_sin_filtros',
        speakerId: 'pedro',
        emotionTag: 'comedy',
        speakers,
        sceneTag: 'Gancho',
      }),
      createCaptionFromText({
        text: 'Sin necesidad de reconstruir el Imperio romano para una pinche barra de jabón.',
        startSec: 4.0,
        endSec: 9.2,
        presetId: 'ciencia_sin_filtros',
        speakerId: 'pedro',
        emotionTag: 'comedy',
        speakers,
        sceneTag: 'Contraste',
      }),
      createCaptionFromText({
        text: 'Los expertos recomiendan abrir la llave y lavarte la puta jeta.',
        startSec: 9.5,
        endSec: 14.5,
        presetId: 'ciencia_sin_filtros',
        speakerId: 'pedro',
        emotionTag: 'comedy',
        speakers,
        sceneTag: 'Remate',
      }),
    ];

    const base = buildBaseProject({
      id: 'demo_b_sin_filtros',
      title: 'DEMO B — Ciencia sin filtros',
      description: 'Groserías destacadas sin censura con rebote, vibración y color rojo de impacto.',
      activePresetId: 'ciencia_sin_filtros',
      media: {
        kind: 'audio',
        name: 'imperio_romano_jabon_audio.mp3',
        srcUrl: publicAssetUrl('/renders/imperio_romano_jabon_audio.mp3'),
        origin: 'pedro_3d',
        width: 720,
        height: 1280,
        aspectRatio: '9:16',
        durationSec: 32.76,
        fps: 30,
        hasAudio: true,
      },
      captions,
      markers: [
        { id: 'm_b1', timeSec: 0.0, label: 'Impacto inicial', color: '#F87171' },
        { id: 'm_b2', timeSec: 9.5, label: 'Remate sin filtros', color: '#FB923C' },
      ],
    });
    return applyKeywordRulesToProject(base, ['rule_profanity', 'rule_epic_history']).project;
  }

  if (demoId === 'demo_c_ciudad_nunca_duerme') {
    const rawCaptions: SubtitleCaption[] = [
      createCaptionFromText({
        text: 'Pasamos aproximadamente un tercio de nuestra vida durmiendo.',
        startSec: 0.0,
        endSec: 3.6,
        presetId: 'documental_cinematografico',
        speakerId: 'narrador',
        emotionTag: 'neutral',
        speakers,
        sceneTag: 'Escena 01 · Documental',
      }),
      createCaptionFromText({
        text: 'Durante ese tiempo, nuestro cerebro consolida recuerdos,',
        startSec: 4.74,
        endSec: 9.1,
        presetId: 'ciencia_curiosidades',
        speakerId: 'narrador',
        emotionTag: 'scientific',
        speakers,
        sceneTag: 'Escena 01 · Ciencia',
      }),
      createCaptionFromText({
        text: 'regula procesos esenciales y recupera parte de su capacidad para funcionar correctamente.',
        startSec: 9.15,
        endSec: 13.67,
        presetId: 'ciencia_curiosidades',
        speakerId: 'narrador',
        emotionTag: 'scientific',
        speakers,
        sceneTag: 'Escena 01 · Neuronas',
      }),
      createCaptionFromText({
        text: 'Dormir no es una elección. Es una necesidad biológica.',
        startSec: 15.01,
        endSec: 19.08,
        presetId: 'documental_cinematografico',
        speakerId: 'narrador',
        emotionTag: 'scientific',
        speakers,
        sceneTag: 'Escena 02 · Premisa',
      }),
      {
        ...createCaptionFromText({
          text: 'Pero… ¿qué pasaría si repentinamente perdiéramos la capacidad de hacerlo?',
          startSec: 19.73,
          endSec: 24.78,
          presetId: 'terror_psicologico',
          speakerId: 'narrador',
          emotionTag: 'mystery',
          speakers,
          sceneTag: 'Escena 02 · Pregunta clave',
        }),
        positionPreset: 'center_screen',
        posY: 0.54,
      },
      createCaptionFromText({
        text: 'Nuestra historia comienza un martes cualquiera… a las tres de la madrugada.',
        startSec: 25.35,
        endSec: 29.51,
        presetId: 'terror_psicologico',
        speakerId: 'narrador',
        emotionTag: 'suspense',
        speakers,
        sceneTag: 'Escena 03 · 03:00 AM',
      }),
      createCaptionFromText({
        text: 'Daniel llevaba horas intentando dormir.',
        startSec: 30.1,
        endSec: 32.58,
        presetId: 'documental_cinematografico',
        speakerId: 'narrador',
        emotionTag: 'suspense',
        speakers,
        sceneTag: 'Escena 03 · Insomnio',
      }),
      createCaptionFromText({
        text: 'Lo que todavía no sabía era que, aquella noche, nadie en toda la ciudad había conseguido conciliar el sueño.',
        startSec: 34.69,
        endSec: 41.51,
        presetId: 'terror_psicologico',
        speakerId: 'narrador',
        emotionTag: 'mystery',
        speakers,
        sceneTag: 'Escena 04 · La ciudad despierta',
      }),
      createCaptionFromText({
        text: '¿Todavía no te duermes?',
        startSec: 42.1,
        endSec: 43.1,
        presetId: 'dialogos_cinematograficos',
        speakerId: 'daniel',
        emotionTag: 'dialogue',
        speakers,
        sceneTag: 'Escena 05 · Diálogo',
      }),
      createCaptionFromText({
        text: 'No… ¿qué hora es?',
        startSec: 43.9,
        endSec: 45.75,
        presetId: 'dialogos_cinematograficos',
        speakerId: 'elena',
        emotionTag: 'dialogue',
        speakers,
        sceneTag: 'Escena 05 · Diálogo',
      }),
      createCaptionFromText({
        text: 'Las tres y diecisiete.',
        startSec: 46.55,
        endSec: 47.65,
        presetId: 'dialogos_cinematograficos',
        speakerId: 'daniel',
        emotionTag: 'dialogue',
        speakers,
        sceneTag: 'Escena 05 · Teléfono 03:17',
      }),
      createCaptionFromText({
        text: '¿En serio?',
        startSec: 48.15,
        endSec: 48.75,
        presetId: 'dialogos_cinematograficos',
        speakerId: 'elena',
        emotionTag: 'dialogue',
        speakers,
        sceneTag: 'Escena 05 · Diálogo',
      }),
      createCaptionFromText({
        text: 'Estoy cansada, pero siento como si mi cerebro no quisiera apagarse.',
        startSec: 52.7,
        endSec: 56.3,
        presetId: 'dialogos_cinematograficos',
        speakerId: 'elena',
        emotionTag: 'dialogue',
        speakers,
        sceneTag: 'Escena 05 · Diálogo',
      }),
      createCaptionFromText({
        text: 'Sí… a mí me está pasando lo mismo.',
        startSec: 57.3,
        endSec: 58.85,
        presetId: 'dialogos_cinematograficos',
        speakerId: 'daniel',
        emotionTag: 'dialogue',
        speakers,
        sceneTag: 'Escena 05 · Diálogo',
      }),
      createCaptionFromText({
        text: 'Qué raro…',
        startSec: 59.25,
        endSec: 60.1,
        presetId: 'dialogos_cinematograficos',
        speakerId: 'elena',
        isInternalThought: true,
        emotionTag: 'thought',
        speakers,
        sceneTag: 'Escena 05 · Pensamiento',
      }),
      createCaptionFromText({
        text: '¿Escuchaste eso? ¿Qué hacen jugando a estas horas?',
        startSec: 63.85,
        endSec: 65.4,
        presetId: 'dialogos_cinematograficos',
        speakerId: 'daniel',
        emotionTag: 'tension',
        speakers,
        sceneTag: 'Escena 06 · Risas afuera',
      }),
      createCaptionFromText({
        text: 'Daniel…',
        startSec: 66.55,
        endSec: 67.4,
        presetId: 'terror_psicologico',
        speakerId: 'elena',
        emotionTag: 'suspense',
        speakers,
        sceneTag: 'Escena 06 · Suspenso',
      }),
    ];

    const base = buildBaseProject({
      id: 'demo_c_ciudad_nunca_duerme',
      title: 'DEMO C — La ciudad que nunca duerme (Ep. 01)',
      description:
        'Video real del Ep. 01: transición de subtítulos documentales a ciencia en amarillo, diálogos de Daniel/Elena y suspenso.',
      activePresetId: 'adaptative_narrative',
      media: {
        kind: 'audio',
        name: 'la_ciudad_ep01_audio.mp3',
        srcUrl: publicAssetUrl('/renders/la_ciudad_ep01_audio.mp3'),
        origin: 'pedro_3d',
        width: 720,
        height: 1280,
        aspectRatio: '9:16',
        durationSec: 78.0,
        fps: 30,
        hasAudio: true,
      },
      captions: rawCaptions,
      markers: [
        { id: 'm_c1', timeSec: 0.0, label: 'Documental', color: '#E2E8F0', presetSwitch: 'documental_cinematografico' },
        { id: 'm_c2', timeSec: 4.74, label: 'Ciencia', color: '#FDE047', presetSwitch: 'ciencia_curiosidades' },
        { id: 'm_c3', timeSec: 19.73, label: 'Pregunta', color: '#C084FC', presetSwitch: 'terror_psicologico' },
        { id: 'm_c4', timeSec: 42.1, label: 'Diálogo', color: '#38BDF8', presetSwitch: 'dialogos_cinematograficos' },
        { id: 'm_c5', timeSec: 66.55, label: 'Suspenso', color: '#94A3B8', presetSwitch: 'terror_psicologico' },
      ],
    });
    return applyKeywordRulesToProject(base, ['rule_scientific', 'rule_numbers_times']).project;
  }

  if (demoId === 'demo_d_imperio_romano') {
    const captions: SubtitleCaption[] = [
      createCaptionFromText({
        text: '¿Sabías que puedes lavarte la puta cara con agua y jabón',
        startSec: 0.0,
        endSec: 4.1,
        presetId: 'datos_cientificos_absurdos',
        speakerId: 'narrador',
        emotionTag: 'comedy',
        speakers,
        sceneTag: 'Cotidiano',
      }),
      applyPresetToCaption(
        createCaptionFromText({
          text: 'sin necesidad de reconstruir el Imperio romano, reorganizar sus legiones,',
          startSec: 4.2,
          endSec: 9.2,
          presetId: 'epico',
          speakerId: 'narrador',
          emotionTag: 'epic',
          speakers,
          sceneTag: 'Épico · Roma',
        }),
        'epico',
        speakers
      ),
      applyPresetToCaption(
        createCaptionFromText({
          text: 'levantar las murallas de Constantinopla y establecer nuevas rutas comerciales',
          startSec: 9.3,
          endSec: 14.5,
          presetId: 'epico',
          speakerId: 'narrador',
          emotionTag: 'epic',
          speakers,
          sceneTag: 'Épico · Constantinopla',
        }),
        'epico',
        speakers
      ),
      createCaptionFromText({
        text: 'a través del mar Mediterráneo para conseguir una pinche barra de jabón?',
        startSec: 14.6,
        endSec: 19.3,
        presetId: 'ciencia_sin_filtros',
        speakerId: 'narrador',
        emotionTag: 'comedy',
        speakers,
        sceneTag: 'Remate absurdo',
      }),
      createCaptionFromText({
        text: 'Esto no es recomendable, ya que reconstruir un imperio podría tomarte varias décadas',
        startSec: 19.6,
        endSec: 24.4,
        presetId: 'documental_cinematografico',
        speakerId: 'narrador',
        emotionTag: 'neutral',
        speakers,
        sceneTag: 'Advertencia seria',
      }),
      createCaptionFromText({
        text: 'y ocasionarte conflictos diplomáticos innecesarios.',
        startSec: 24.5,
        endSec: 27.5,
        presetId: 'documental_cinematografico',
        speakerId: 'narrador',
        emotionTag: 'neutral',
        speakers,
        sceneTag: 'Diplomacia',
      }),
      createCaptionFromText({
        text: 'En su lugar, los expertos recomiendan abrir la llave, aplicar jabón facial y lavarte la puta jeta.',
        startSec: 27.6,
        endSec: 32.7,
        presetId: 'ciencia_sin_filtros',
        speakerId: 'narrador',
        emotionTag: 'comedy',
        speakers,
        sceneTag: 'Conclusión',
      }),
    ];

    const base = buildBaseProject({
      id: 'demo_d_imperio_romano',
      title: 'DEMO D — El Imperio romano y la barra de jabón',
      description: 'Alternancia entre tono documental, palabras épicas doradas y remates sin filtros.',
      activePresetId: 'adaptative_narrative',
      media: {
        kind: 'audio',
        name: 'imperio_romano_jabon_audio.mp3',
        srcUrl: publicAssetUrl('/renders/imperio_romano_jabon_audio.mp3'),
        origin: 'pedro_3d',
        width: 720,
        height: 1280,
        aspectRatio: '9:16',
        durationSec: 32.76,
        fps: 30,
        hasAudio: true,
      },
      captions,
      markers: [
        { id: 'm_d1', timeSec: 0.0, label: 'Problema simple', color: '#FB923C' },
        { id: 'm_d2', timeSec: 4.2, label: 'Bloque épico', color: '#FBBF24', presetSwitch: 'epico' },
        { id: 'm_d3', timeSec: 14.6, label: 'Remate jabón', color: '#F87171', presetSwitch: 'ciencia_sin_filtros' },
        { id: 'm_d4', timeSec: 27.6, label: 'Remate final', color: '#EF4444' },
      ],
    });
    return applyKeywordRulesToProject(base, ['rule_epic_history', 'rule_profanity']).project;
  }

  // DEMO E — Karaoke dinámico con marcas temporales individuales explícitas (real_word de demostración)
  const karaokeCaptions: SubtitleCaption[] = [
    createCaptionFromText({
      text: 'Pasamos un tercio de nuestra vida durmiendo',
      startSec: 0.0,
      endSec: 3.6,
      presetId: 'karaoke_dinamico',
      speakerId: 'narrador',
      emotionTag: 'neutral',
      timingSource: 'real_word',
      words: makeRealTimedWords([
        ['Pasamos', 0.0, 0.58],
        ['un', 0.59, 0.82],
        ['tercio', 0.83, 1.38],
        ['de', 1.39, 1.62],
        ['nuestra', 1.63, 2.22],
        ['vida', 2.23, 2.75],
        ['durmiendo.', 2.76, 3.6],
      ]),
      speakers,
      sceneTag: 'Karaoke 01 (tiempos palabra)',
    }),
    createCaptionFromText({
      text: 'Durante ese tiempo nuestro cerebro consolida recuerdos',
      startSec: 4.74,
      endSec: 9.1,
      presetId: 'karaoke_dinamico',
      speakerId: 'narrador',
      emotionTag: 'scientific',
      timingSource: 'real_word',
      words: makeRealTimedWords([
        ['Durante', 4.74, 5.26],
        ['ese', 5.27, 5.62],
        ['tiempo,', 5.63, 6.24],
        ['nuestro', 6.25, 6.82],
        ['cerebro', 6.83, 7.55],
        ['consolida', 7.56, 8.32],
        ['recuerdos.', 8.33, 9.1],
      ]),
      speakers,
      sceneTag: 'Karaoke 02 (tiempos palabra)',
    }),
    createCaptionFromText({
      text: 'Dormir no es una elección',
      startSec: 15.01,
      endSec: 16.82,
      presetId: 'karaoke_dinamico',
      speakerId: 'narrador',
      emotionTag: 'scientific',
      timingSource: 'real_word',
      words: makeRealTimedWords([
        ['Dormir', 15.01, 15.48],
        ['no', 15.49, 15.72],
        ['es', 15.73, 15.96],
        ['una', 15.97, 16.26],
        ['elección.', 16.27, 16.82],
      ]),
      speakers,
      sceneTag: 'Karaoke 03 (tiempos palabra)',
    }),
  ];

  return buildBaseProject({
    id: 'demo_e_karaoke',
    title: 'DEMO E — Karaoke dinámico (marcas por palabra)',
    description:
      'Resaltado palabra por palabra usando marcas temporales individuales explícitamente etiquetadas (sincronizadas con la voz del Ep. 01).',
    activePresetId: 'karaoke_dinamico',
    media: {
      kind: 'audio',
      name: 'la_ciudad_ep01_audio.mp3',
      srcUrl: publicAssetUrl('/renders/la_ciudad_ep01_audio.mp3'),
      origin: 'pedro_3d',
      width: 720,
      height: 1280,
      aspectRatio: '9:16',
      durationSec: 20.0,
      fps: 30,
      hasAudio: true,
    },
    captions: karaokeCaptions,
    markers: [
      { id: 'm_e1', timeSec: 0.0, label: 'Frase 1 (word-timed)', color: '#4ADE80' },
      { id: 'm_e2', timeSec: 4.74, label: 'Frase 2 (word-timed)', color: '#4ADE80' },
      { id: 'm_e3', timeSec: 15.01, label: 'Frase 3 (word-timed)', color: '#22C55E' },
    ],
  });
}
