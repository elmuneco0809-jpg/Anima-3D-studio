import type {
  KeywordHighlightRule,
  SubtitleCaption,
  SubtitleProject,
  SubtitleWord,
} from './types';

function normalizeToken(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[¿?¡!.,;:…"'"()[\]{}]/g, '')
    .trim();
}

export function createDefaultKeywordRules(): KeywordHighlightRule[] {
  return [
    {
      id: 'rule_scientific',
      name: 'Términos científicos',
      category: 'scientific',
      enabled: true,
      matchMode: 'word',
      patterns: [
        'cerebro',
        'neuronas',
        'sinapsis',
        'biologica',
        'biologico',
        'recuerdos',
        'hipocampo',
        'adenosina',
        'cortisol',
        'sueño',
        'sueno',
        'gravedad',
        'atomos',
        'celulas',
        'adn',
        'moleculas',
        'oxigeno',
        'procesos',
        'milimetros',
        'micrometros',
        'supervivencia',
        'cohesion',
        'adhesion',
        'escala',
        'volumen',
        'superficie',
      ],
      color: '#FDE047',
      sizeScale: 1.14,
      entranceAnim: 'pop',
      emphasis: 2,
    },
    {
      id: 'rule_micro_science_phrases',
      name: 'Micro Ciencia y Física de Escala',
      category: 'scientific',
      enabled: true,
      matchMode: 'phrase',
      patterns: [
        '5 milimetros',
        'cinco milimetros',
        'tension superficial',
        'resistencia del aire',
        'ley cuadrado cubo',
        'ley cuadrado-cubo',
        'supervivencia',
      ],
      color: '#FDE047',
      highlightBgColor: '#1E293B',
      sizeScale: 1.18,
      entranceAnim: 'pop',
      activeAnim: 'scale_shift',
      emphasis: 2,
      uppercase: true,
    },
    {
      id: 'rule_profanity',
      name: 'Groserías e impacto (sin censura)',
      category: 'profanity',
      enabled: true,
      matchMode: 'word',
      patterns: [
        'puta',
        'puto',
        'pinche',
        'jeta',
        'mierda',
        'cabron',
        'pendejo',
        'carajo',
        'chingada',
        'verga',
      ],
      color: '#F87171',
      highlightBgColor: '#450A0A',
      sizeScale: 1.24,
      entranceAnim: 'bounce',
      activeAnim: 'shake',
      emphasis: 3,
      uppercase: true,
    },
    {
      id: 'rule_epic_history',
      name: 'Imperio Romano y términos épicos',
      category: 'narrative',
      enabled: true,
      matchMode: 'phrase',
      patterns: [
        'imperio romano',
        'constantinopla',
        'legiones',
        'murallas',
        'mediterraneo',
        'imperio',
      ],
      color: '#FBBF24',
      sizeScale: 1.26,
      entranceAnim: 'zoom',
      activeAnim: 'pulse',
      emphasis: 3,
      uppercase: true,
    },
    {
      id: 'rule_proper_nouns',
      name: 'Nombres propios (Daniel, Elena, Pedro)',
      category: 'proper_noun',
      enabled: true,
      matchMode: 'word',
      patterns: ['daniel', 'elena', 'pedro', 'roma'],
      color: '#7DD3FC',
      sizeScale: 1.08,
      emphasis: 1,
    },
    {
      id: 'rule_numbers_times',
      name: 'Números, horas y fechas',
      category: 'number',
      enabled: true,
      matchMode: 'regex',
      patterns: ['^\\d+([:.,]\\d+)?%?$', '^(tres|diecisiete|martes|lunes|miercoles|jueves|viernes|sabado|domingo|decadas|tercio)$'],
      color: '#38BDF8',
      sizeScale: 1.12,
      emphasis: 2,
    },
    {
      id: 'rule_questions_exclamations',
      name: 'Preguntas y exclamaciones',
      category: 'question',
      enabled: true,
      matchMode: 'regex',
      patterns: ['[¿?¡!]'],
      color: '#FDE68A',
      sizeScale: 1.08,
      emphasis: 1,
    },
    {
      id: 'rule_emotions',
      name: 'Palabras emocionales y misterio',
      category: 'emotion',
      enabled: false,
      matchMode: 'word',
      patterns: ['miedo', 'raro', 'cansada', 'nadie', 'nunca', 'oscuro', 'silencio', 'despierto'],
      color: '#C084FC',
      sizeScale: 1.12,
      entranceAnim: 'blur_to_focus',
      emphasis: 2,
    },
  ];
}

function wordMatchesRule(wordText: string, rule: KeywordHighlightRule): boolean {
  const norm = normalizeToken(wordText);
  if (!norm) return false;

  if (rule.matchMode === 'regex') {
    return rule.patterns.some((pat) => {
      try {
        const re = new RegExp(pat, 'i');
        return re.test(wordText) || re.test(norm);
      } catch {
        return false;
      }
    });
  }

  return rule.patterns.some((pat) => {
    const pNorm = normalizeToken(pat);
    return pNorm.length > 0 && !pNorm.includes(' ') && norm === pNorm;
  });
}

function findPhraseWordIndices(words: readonly SubtitleWord[], phrase: string): number[] {
  const pTokens = phrase
    .split(/\s+/)
    .map(normalizeToken)
    .filter(Boolean);
  if (pTokens.length === 0) return [];

  const wNorms = words.map((w) => normalizeToken(w.text));
  const matched: number[] = [];

  for (let i = 0; i <= wNorms.length - pTokens.length; i += 1) {
    let ok = true;
    for (let j = 0; j < pTokens.length; j += 1) {
      if (wNorms[i + j] !== pTokens[j]) {
        ok = false;
        break;
      }
    }
    if (ok) {
      for (let j = 0; j < pTokens.length; j += 1) {
        matched.push(i + j);
      }
    }
  }
  return matched;
}

export interface KeywordApplySummary {
  project: SubtitleProject;
  matchedWordIds: string[];
  matchedCaptionIds: string[];
}

export function applyKeywordRulesToCaptions(
  captions: readonly SubtitleCaption[],
  rules: readonly KeywordHighlightRule[],
  onlyRuleIds?: string[]
): { captions: SubtitleCaption[]; matchedWordIds: string[]; matchedCaptionIds: string[] } {
  const filterSet = onlyRuleIds ? new Set(onlyRuleIds) : null;
  const activeRules = rules.filter((r) => r.enabled && (!filterSet || filterSet.has(r.id)));
  const matchedWordIds: string[] = [];
  const matchedCaptionIds = new Set<string>();

  const nextCaptions = captions.map((caption) => {
    const wordRuleHits = new Map<number, KeywordHighlightRule>();

    for (const rule of activeRules) {
      if (rule.speakerFilter && rule.speakerFilter !== caption.speakerId) continue;

      if (rule.matchMode === 'phrase') {
        for (const pat of rule.patterns) {
          const indices = findPhraseWordIndices(caption.words, pat);
          for (const idx of indices) {
            wordRuleHits.set(idx, rule);
          }
        }
      } else {
        caption.words.forEach((word, idx) => {
          if (wordMatchesRule(word.text, rule)) {
            wordRuleHits.set(idx, rule);
          }
        });
      }
    }

    if (wordRuleHits.size === 0) return caption;

    matchedCaptionIds.add(caption.id);
    const nextWords = caption.words.map((word, idx) => {
      const hit = wordRuleHits.get(idx);
      if (!hit) return word;
      matchedWordIds.push(word.id);
      return {
        ...word,
        color: hit.color,
        highlightBgColor: hit.highlightBgColor ?? word.highlightBgColor,
        sizeScale: hit.sizeScale,
        entranceAnim: hit.entranceAnim ?? word.entranceAnim,
        activeAnim: hit.activeAnim ?? word.activeAnim,
        emphasis: Math.max(word.emphasis, hit.emphasis),
        uppercase: hit.uppercase ?? word.uppercase,
        matchedRuleId: hit.id,
      };
    });

    return {
      ...caption,
      words: nextWords,
    };
  });

  return {
    captions: nextCaptions,
    matchedWordIds,
    matchedCaptionIds: [...matchedCaptionIds],
  };
}

export function applyKeywordRulesToProject(
  project: SubtitleProject,
  onlyRuleIds?: string[]
): KeywordApplySummary {
  const res = applyKeywordRulesToCaptions(project.captions, project.keywordRules, onlyRuleIds);
  return {
    project: {
      ...project,
      updatedAt: new Date().toISOString(),
      captions: res.captions,
    },
    matchedWordIds: res.matchedWordIds,
    matchedCaptionIds: res.matchedCaptionIds,
  };
}
