import type {
  DirectorCommandResult,
  KeywordHighlightRule,
  SubtitlePresetId,
  SubtitleProject,
} from './types';
import { applyPresetToCaption, applyPresetToProject } from './presets';
import { applyKeywordRulesToCaptions } from './keywordDetector';
import { nextSubtitleId } from './parsers';

const COLOR_MAP: Record<string, string> = {
  amarillo: '#FDE047',
  amarillas: '#FDE047',
  dorado: '#FBBF24',
  oro: '#FBBF24',
  rojo: '#F87171',
  rojas: '#F87171',
  verde: '#4ADE80',
  azul: '#38BDF8',
  celeste: '#7DD3FC',
  cian: '#22D3EE',
  morado: '#C084FC',
  violeta: '#A855F7',
  naranja: '#FB923C',
  blanco: '#FFFFFF',
  rosa: '#F472B6',
};

const SPANISH_NUMBERS: Record<string, number> = {
  uno: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  quince: 15,
  veinte: 20,
};

function stripAccents(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function detectColor(norm: string, fallback: string): string {
  for (const [name, hex] of Object.entries(COLOR_MAP)) {
    if (norm.includes(name)) return hex;
  }
  const hexMatch = norm.match(/#[0-9a-f]{6}/i);
  if (hexMatch) return hexMatch[0].toUpperCase();
  return fallback;
}

function detectSeconds(norm: string, fallback: number): number {
  const numMatch = norm.match(/(\d+(?:\.\d+)?)\s*(?:segundos|segundo|seg|s\b)/);
  if (numMatch) return Number(numMatch[1]);
  for (const [word, val] of Object.entries(SPANISH_NUMBERS)) {
    if (norm.includes(`${word} seg`)) return val;
  }
  return fallback;
}

export const DIRECTOR_EXAMPLE_COMMANDS: readonly string[] = [
  'Resalta las palabras científicas en amarillo',
  'Haz que las groserías aparezcan con un pequeño impacto',
  'Durante los diálogos utiliza subtítulos discretos',
  'Cuando el narrador diga Constantinopla, muestra esa palabra con estilo épico',
  'En los últimos cinco segundos utiliza una tipografía inquietante',
  'Alterna subtítulos cinematográficos y virales dependiendo de la escena',
];

/**
 * Deterministic Smart Subtitle Director (§9).
 * Interprets structured Spanish creative instructions, mutates real project properties,
 * and returns a previewable/undoable result without inventing changes when unrecognized.
 */
export function executeSmartDirectorCommand(
  project: SubtitleProject,
  rawInstruction: string
): DirectorCommandResult {
  const instruction = rawInstruction.trim();
  if (!instruction) {
    return {
      understood: false,
      summary: 'Escribe una instrucción para el Director Inteligente.',
      changesCount: 0,
      affectedCaptionIds: [],
      affectedWordIds: [],
      nextProject: project,
      suggestions: [...DIRECTOR_EXAMPLE_COMMANDS],
    };
  }

  const norm = stripAccents(instruction);

  // 1. Scientific words highlight ("Resalta las palabras científicas en amarillo")
  if (norm.includes('cientific')) {
    const color = detectColor(norm, '#FDE047');
    const updatedRules = project.keywordRules.map((r) =>
      r.category === 'scientific'
        ? { ...r, enabled: true, color, sizeScale: Math.max(r.sizeScale, 1.15) }
        : r
    );
    const sciIds = updatedRules.filter((r) => r.category === 'scientific').map((r) => r.id);
    const applied = applyKeywordRulesToCaptions(project.captions, updatedRules, sciIds);
    return {
      understood: true,
      summary: `Palabras científicas resaltadas en ${color} (${applied.matchedWordIds.length} palabras actualizadas).`,
      changesCount: applied.matchedWordIds.length,
      affectedCaptionIds: applied.matchedCaptionIds,
      affectedWordIds: applied.matchedWordIds,
      nextProject: {
        ...project,
        keywordRules: updatedRules,
        captions: applied.captions,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  // 2. Profanity with impact ("Haz que las groserías aparezcan con un pequeño impacto")
  if (norm.includes('groseria') || norm.includes('insulto') || norm.includes('malas palabras')) {
    const color = detectColor(norm, '#F87171');
    const updatedRules = project.keywordRules.map((r) =>
      r.category === 'profanity'
        ? {
            ...r,
            enabled: true,
            color,
            sizeScale: 1.26,
            entranceAnim: 'bounce' as const,
            activeAnim: 'shake' as const,
            emphasis: 3,
            uppercase: true,
          }
        : r
    );
    const profIds = updatedRules.filter((r) => r.category === 'profanity').map((r) => r.id);
    const applied = applyKeywordRulesToCaptions(project.captions, updatedRules, profIds);
    return {
      understood: true,
      summary: `Groserías configuradas con impacto (rebote + vibración en ${color}, sin censura; ${applied.matchedWordIds.length} coincidencias).`,
      changesCount: applied.matchedWordIds.length,
      affectedCaptionIds: applied.matchedCaptionIds,
      affectedWordIds: applied.matchedWordIds,
      nextProject: {
        ...project,
        keywordRules: updatedRules,
        captions: applied.captions,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  // 3. Discreet dialogue captions ("Durante los diálogos utiliza subtítulos discretos")
  if (norm.includes('dialogo') && (norm.includes('discret') || norm.includes('sutil') || norm.includes('cinematograf'))) {
    const affectedCaptionIds: string[] = [];
    const nextCaptions = project.captions.map((cap) => {
      const sp = project.speakers.find((s) => s.id === cap.speakerId);
      const isDialogue = cap.emotionTag === 'dialogue' || (sp && sp.role !== 'narrator');
      if (!isDialogue) return cap;
      affectedCaptionIds.push(cap.id);
      const styled = applyPresetToCaption(cap, 'dialogos_cinematograficos', project.speakers);
      return {
        ...styled,
        style: {
          ...styled.style,
          fontSizePx: Math.min(styled.style.fontSizePx, 36),
          opacity: 0.92,
        },
        animation: {
          ...styled.animation,
          entrance: 'fade_in' as const,
          active: 'none' as const,
          exit: 'fade_out' as const,
          intensity: 0.35,
        },
      };
    });
    return {
      understood: true,
      summary: `Subtítulos discretos aplicados a ${affectedCaptionIds.length} fragmentos de diálogo.`,
      changesCount: affectedCaptionIds.length,
      affectedCaptionIds,
      affectedWordIds: [],
      nextProject: {
        ...project,
        captions: nextCaptions,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  // 4. Specific word / speaker trigger ("Cuando el narrador diga Constantinopla, muestra esa palabra con estilo épico")
  const whenSayMatch = instruction.match(
    /(?:cuando|si)\s+(?:el\s+|la\s+)?([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)?\s*(?:diga|mencione|aparezca)\s+[«"']?([A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 ]{2,32})[»"']?(?:,|\s+muestra|\s+pon|\s+usa|\s+aplica|$)/i
  );
  if (whenSayMatch) {
    const speakerHint = stripAccents(whenSayMatch[1] ?? '');
    const targetPhrase = whenSayMatch[2].trim();
    const matchedSpeaker = project.speakers.find(
      (s) =>
        speakerHint &&
        (stripAccents(s.name).includes(speakerHint) || stripAccents(s.id).includes(speakerHint))
    );
    const isEpic = norm.includes('epico') || norm.includes('epic');
    const isTerror = norm.includes('inquiet') || norm.includes('terror') || norm.includes('suspenso');
    const color = detectColor(norm, isEpic ? '#FBBF24' : isTerror ? '#94A3B8' : '#FDE047');

    const newRule: KeywordHighlightRule = {
      id: nextSubtitleId('dir_rule'),
      name: `Director: "${targetPhrase}"`,
      category: 'custom',
      enabled: true,
      matchMode: targetPhrase.includes(' ') ? 'phrase' : 'word',
      patterns: [targetPhrase],
      speakerFilter: matchedSpeaker?.id,
      color,
      sizeScale: isEpic ? 1.38 : 1.22,
      entranceAnim: isEpic ? 'zoom' : isTerror ? 'blur_to_focus' : 'pop',
      activeAnim: isEpic ? 'pulse' : isTerror ? 'float' : 'scale_shift',
      emphasis: 3,
      uppercase: isEpic,
      presetOverride: isEpic ? 'epico' : isTerror ? 'terror_psicologico' : undefined,
    };

    const nextRules = [...project.keywordRules, newRule];
    const applied = applyKeywordRulesToCaptions(project.captions, nextRules, [newRule.id]);
    return {
      understood: true,
      summary: `Regla creada para "${targetPhrase}"${matchedSpeaker ? ` (${matchedSpeaker.name})` : ''} con estilo ${isEpic ? 'épico dorado' : isTerror ? 'inquietante' : `resaltado (${color})`} (${applied.matchedWordIds.length} coincidencias).`,
      changesCount: applied.matchedWordIds.length,
      affectedCaptionIds: applied.matchedCaptionIds,
      affectedWordIds: applied.matchedWordIds,
      nextProject: {
        ...project,
        keywordRules: nextRules,
        captions: applied.captions,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  // 5. Last N seconds / First N seconds styling ("En los últimos cinco segundos utiliza una tipografía inquietante")
  if (norm.includes('ultimos') || norm.includes('primeros')) {
    const isLast = norm.includes('ultimos');
    const secWindow = detectSeconds(norm, 5);
    const totalDur = Math.max(
      project.media.durationSec,
      project.captions.reduce((m, c) => Math.max(m, c.endSec), 0)
    );
    const thresholdStart = isLast ? Math.max(0, totalDur - secWindow) : 0;
    const thresholdEnd = isLast ? totalDur + 1 : secWindow;

    let presetId: SubtitlePresetId = 'terror_psicologico';
    if (norm.includes('epico')) presetId = 'epico';
    else if (norm.includes('viral')) presetId = 'viral_shorts';
    else if (norm.includes('documental')) presetId = 'documental_cinematografico';
    else if (norm.includes('karaoke')) presetId = 'karaoke_dinamico';

    const affectedCaptionIds: string[] = [];
    const nextCaptions = project.captions.map((cap) => {
      const overlaps = cap.endSec >= thresholdStart && cap.startSec <= thresholdEnd;
      if (!overlaps) return cap;
      affectedCaptionIds.push(cap.id);
      return applyPresetToCaption(cap, presetId, project.speakers);
    });

    return {
      understood: true,
      summary: `Preset "${presetId}" aplicado en los ${isLast ? 'últimos' : 'primeros'} ${secWindow} s (${affectedCaptionIds.length} fragmentos afectados).`,
      changesCount: affectedCaptionIds.length,
      affectedCaptionIds,
      affectedWordIds: [],
      nextProject: {
        ...project,
        captions: nextCaptions,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  // 6. Alternate cinematic & viral / adaptive narrative ("Alterna subtítulos cinematográficos y virales dependiendo de la escena")
  if (norm.includes('alterna') || norm.includes('adaptat') || (norm.includes('cinematograf') && norm.includes('viral'))) {
    const affectedCaptionIds: string[] = [];
    const nextCaptions = project.captions.map((cap, idx) => {
      affectedCaptionIds.push(cap.id);
      if (norm.includes('viral') && norm.includes('cinematograf')) {
        const useViral =
          cap.emotionTag === 'comedy' ||
          cap.emotionTag === 'epic' ||
          (cap.emotionTag === 'neutral' && idx % 2 === 1);
        return applyPresetToCaption(
          cap,
          useViral ? 'viral_shorts' : 'documental_cinematografico',
          project.speakers
        );
      }
      return applyPresetToCaption(cap, 'adaptative_narrative', project.speakers);
    });
    return {
      understood: true,
      summary: `Alternancia narrativa aplicada en ${affectedCaptionIds.length} fragmentos según escena y emoción.`,
      changesCount: affectedCaptionIds.length,
      affectedCaptionIds,
      affectedWordIds: [],
      nextProject: {
        ...project,
        activePresetId: 'adaptative_narrative',
        captions: nextCaptions,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  // 7. Direct preset request ("Aplica estilo épico / karaoke / terror / documental / viral")
  const presetKeywords: [string, SubtitlePresetId, string][] = [
    ['karaoke', 'karaoke_dinamico', 'Karaoke Dinámico'],
    ['terror', 'terror_psicologico', 'Terror Psicológico'],
    ['inquietante', 'terror_psicologico', 'Terror Psicológico'],
    ['epico', 'epico', 'Épico'],
    ['viral', 'viral_shorts', 'Viral Shorts'],
    ['sin filtros', 'ciencia_sin_filtros', 'Ciencia sin Filtros'],
    ['documental', 'documental_cinematografico', 'Documental Cinematográfico'],
  ];
  for (const [kw, presetId, label] of presetKeywords) {
    if (norm.includes(kw)) {
      const next = applyPresetToProject(project, presetId);
      return {
        understood: true,
        summary: `Preset "${label}" aplicado a todos los subtítulos (${next.captions.length} fragmentos).`,
        changesCount: next.captions.length,
        affectedCaptionIds: next.captions.map((c) => c.id),
        affectedWordIds: [],
        nextProject: next,
      };
    }
  }

  // Unrecognized instruction — honest response!
  return {
    understood: false,
    summary:
      'No pude interpretar esa instrucción automáticamente con las reglas locales del Director. Prueba una frase más específica o aplica los cambios manualmente en el inspector.',
    changesCount: 0,
    affectedCaptionIds: [],
    affectedWordIds: [],
    nextProject: project,
    suggestions: [...DIRECTOR_EXAMPLE_COMMANDS],
  };
}
