/**
 * Voice Engine 2.0 — contenido del Laboratorio A/B/C (frases obligatorias, coloquialismos ES-MX,
 * variantes emocionales y conversación de prueba). Compartido por la UI y las pruebas.
 */
import type { DialogueSceneScript } from '../dialogueEngine';
import type { VoiceEmotionId, VoiceEngineProviderId } from '../voiceEngine';
import type { ActingIntensityLevel } from './performance';

export interface VoiceLabPhrase {
  id: string;
  text: string;
  /** Emoción sugerida para la comparación */
  emotion: VoiceEmotionId;
  level: ActingIntensityLevel;
  /** Perfil sugerido */
  profileId: string;
  tag: 'obligatoria' | 'pregunta' | 'coloquial' | 'emocion' | 'conversacion';
}

/** Las 9 frases obligatorias del brief, con identidad y emoción sugeridas. */
export const VOICE_LAB_MANDATORY_PHRASES: readonly VoiceLabPhrase[] = [
  { id: 'hola', text: 'Hola, ¿cómo estás?', emotion: 'neutralidad', level: 'moderada', profileId: 'voice-elena', tag: 'obligatoria' },
  { id: 'nosabia', text: 'No sabía que ibas a venir.', emotion: 'sorpresa', level: 'moderada', profileId: 'voice-daniel', tag: 'obligatoria' },
  { id: 'nomanches', text: '¡No manches! ¿En serio?', emotion: 'sorpresa', level: 'intensa', profileId: 'voice-daniel', tag: 'obligatoria' },
  { id: 'pense', text: 'Pensé que ya no volverías.', emotion: 'tristeza', level: 'moderada', profileId: 'voice-elena', tag: 'obligatoria' },
  { id: 'tranquilo', text: 'Tranquilo, todo va a estar bien.', emotion: 'afecto', level: 'moderada', profileId: 'voice-elena', tag: 'obligatoria' },
  { id: 'tacos', text: '¿Y si mejor vamos por unos tacos?', emotion: 'alegria', level: 'moderada', profileId: 'voice-pedro', tag: 'obligatoria' },
  { id: 'tedije', text: 'Te dije que no hicieras eso.', emotion: 'enojo', level: 'moderada', profileId: 'voice-mateo', tag: 'obligatoria' },
  { id: 'perdon', text: 'Perdón… no quería lastimarte.', emotion: 'verguenza', level: 'moderada', profileId: 'voice-daniel', tag: 'obligatoria' },
  { id: 'esque', text: 'Es que quería que todo saliera perfecto.', emotion: 'nerviosismo', level: 'moderada', profileId: 'voice-bruno', tag: 'obligatoria' },
];

/** Preguntas, coloquialismos mexicanos y frases conversacionales adicionales. */
export const VOICE_LAB_EXTRA_PHRASES: readonly VoiceLabPhrase[] = [
  { id: 'quehaces', text: '¿Qué haces aquí tan temprano?', emotion: 'sorpresa', level: 'sutil', profileId: 'voice-elena', tag: 'pregunta' },
  { id: 'vienes', text: '¿Vienes con nosotros o te quedas?', emotion: 'neutralidad', level: 'moderada', profileId: 'voice-daniel', tag: 'pregunta' },
  { id: 'quepadre', text: '¡Qué padre! Ahorita te alcanzo, ¿va?', emotion: 'alegria', level: 'moderada', profileId: 'voice-daniel', tag: 'coloquial' },
  { id: 'nohaybronca', text: 'No hay bronca, güey, al rato lo arreglamos.', emotion: 'humor', level: 'moderada', profileId: 'voice-bruno', tag: 'coloquial' },
  { id: 'nimodo', text: 'Pues ni modo… ya qué le hacemos.', emotion: 'cansancio', level: 'moderada', profileId: 'voice-mateo', tag: 'coloquial' },
  { id: 'claro', text: 'Ah, claro, *seguro* que fue mi culpa.', emotion: 'sarcasmo', level: 'moderada', profileId: 'voice-elena', tag: 'emocion' },
  { id: 'menos', text: 'Uf… menos mal que llegaste.', emotion: 'alivio', level: 'moderada', profileId: 'voice-pedro', tag: 'emocion' },
  { id: 'oye', text: 'Oye, no hagas ruido… creo que alguien viene.', emotion: 'susurros', level: 'moderada', profileId: 'voice-daniel', tag: 'emocion' },
  { id: 'cuidado', text: '¡Cuidado! ¡Quítate de ahí!', emotion: 'gritos', level: 'intensa', profileId: 'voice-mateo', tag: 'emocion' },
  { id: 'miedo', text: 'Ehh… ¿escuchaste eso? No me gusta nada.', emotion: 'miedo', level: 'moderada', profileId: 'voice-elena', tag: 'emocion' },
];

export const VOICE_LAB_ALL_PHRASES: readonly VoiceLabPhrase[] = [
  ...VOICE_LAB_MANDATORY_PHRASES,
  ...VOICE_LAB_EXTRA_PHRASES,
];

/** Identidades humanas comparables en el laboratorio. */
export const VOICE_LAB_IDENTITIES: readonly { profileId: string; label: string }[] = [
  { profileId: 'voice-pedro', label: 'Pedro' },
  { profileId: 'voice-elena', label: 'Elena' },
  { profileId: 'voice-daniel', label: 'Daniel' },
  { profileId: 'voice-mateo', label: 'Mateo' },
  { profileId: 'voice-bruno', label: 'Bruno' },
  { profileId: 'voice-narrador-documental', label: 'Narrador' },
  { profileId: 'voice-narradora-cine', label: 'Narradora' },
];

/** Motores comparados: A = 1.0 original, B = 1.1 actual, C = 2.0 nuevo. */
export const VOICE_LAB_ENGINES: readonly { slot: 'A' | 'B' | 'C'; engine: VoiceEngineProviderId; label: string }[] = [
  { slot: 'A', engine: 'formant_es_mx_v1', label: 'A · Voz 1.0 (original)' },
  { slot: 'B', engine: 'formant_es_mx', label: 'B · Voz 1.1 (actual)' },
  { slot: 'C', engine: 'formant_es_mx_v2', label: 'C · Voz 2.0 (nueva)' },
];

/** Misma frase y misma identidad con distintas emociones (prueba de actuación). */
export const VOICE_LAB_EMOTION_SWEEP: readonly { emotion: VoiceEmotionId; level: ActingIntensityLevel }[] = [
  { emotion: 'neutralidad', level: 'moderada' },
  { emotion: 'alegria', level: 'moderada' },
  { emotion: 'tristeza', level: 'moderada' },
  { emotion: 'enojo', level: 'intensa' },
  { emotion: 'miedo', level: 'moderada' },
  { emotion: 'sarcasmo', level: 'moderada' },
  { emotion: 'cansancio', level: 'moderada' },
  { emotion: 'susurros', level: 'moderada' },
];

/** Conversación breve Elena ↔ Daniel para comparar los tres motores dentro de la cadena de diálogo. */
export function createVoiceLabConversationScript(engine: VoiceEngineProviderId): DialogueSceneScript {
  const base = {
    speed: 1,
    pitchShiftSemitones: 0,
    bodyAnimation: 'conversar_pie' as const,
  };
  return {
    id: `voice-lab-conv-${engine}`,
    title: 'Laboratorio A/B/C · Conversación',
    description: 'Elena y Daniel: pregunta, sorpresa, humor y afecto con el mismo texto en cada motor.',
    characterVoiceMap: { 'elena-adult-f': 'voice-elena', daniel: 'voice-daniel' },
    voiceEngine: engine,
    createdAt: '2026-12-05T00:00:00.000Z',
    turns: [
      { ...base, id: 't1', characterId: 'daniel', characterName: 'Daniel', profileId: 'voice-daniel', text: 'Hola, ¿cómo estás?', emotion: 'neutralidad', intensity: 1, emotionIntensity: 'moderada', pauseAfterSec: 0.25, facialExpression: 'neutral' },
      { ...base, id: 't2', characterId: 'elena-adult-f', characterName: 'Elena', profileId: 'voice-elena', text: 'No sabía que ibas a venir.', emotion: 'sorpresa', intensity: 1, emotionIntensity: 'moderada', pauseAfterSec: 0.3, facialExpression: 'sorpresa' },
      { ...base, id: 't3', characterId: 'daniel', characterName: 'Daniel', profileId: 'voice-daniel', text: '¿Y si mejor vamos por unos tacos?', emotion: 'humor', intensity: 1, emotionIntensity: 'moderada', pauseAfterSec: 0.3, facialExpression: 'alegre' },
      { ...base, id: 't4', characterId: 'elena-adult-f', characterName: 'Elena', profileId: 'voice-elena', text: '¡No manches! ¿En serio?', emotion: 'alegria', intensity: 1, emotionIntensity: 'intensa', pauseAfterSec: 0.3, facialExpression: 'alegre' },
      { ...base, id: 't5', characterId: 'daniel', characterName: 'Daniel', profileId: 'voice-daniel', text: 'Tranquilo… todo va a estar bien.', emotion: 'afecto', intensity: 1, emotionIntensity: 'sutil', pauseAfterSec: 0.2, facialExpression: 'alivio' },
    ],
  };
}
