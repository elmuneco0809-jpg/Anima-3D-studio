/**
 * «Voz Viva» — demo audiovisual de VOICE ENGINE 2.0 (Elena y Daniel, ~35-40 s).
 *
 * Reutiliza el set del observatorio, los rigs de Elena y Daniel, el Dialogue Engine/Scheduler,
 * el Audio Mixer y el Universal Export Engine de «Frecuencia 404», con:
 *  - guion propio en Voice Engine 2.0 (humor, sorpresa, nerviosismo, afecto, tranquilidad);
 *  - cámara dirigida por quién habla (planos derivados del set existente);
 *  - consola en reposo (sin ENTIDAD-01) y mezcla que prioriza la voz.
 * La duración real del audio sigue siendo la autoridad (scheduler sin solapes).
 */
import type { DialogueSceneScript, DialogueTurn } from '../../audio/dialogueEngine';
import { cleanDialogueDisplayText } from '../../audio/dialogueScheduler';
import {
  FRECUENCIA_404_SHOTS,
  createDefaultFrecuencia404Project,
  evaluateFrecuencia404Scene,
  type EvaluatedFrecuencia404Scene,
  type Frecuencia404CameraShot,
  type Frecuencia404Project,
} from '../audioStudioDemo/frecuencia404Timeline';

export const VOZ_VIVA_PROJECT_ID = 'prod_voz_viva_v2';
export const VOZ_VIVA_NOMINAL_DURATION_SEC = 38;

type TurnSeed = Pick<
  DialogueTurn,
  'characterId' | 'text' | 'emotion' | 'emotionIntensity' | 'pauseAfterSec' | 'facialExpression' | 'bodyAnimation'
> & { speed?: number };

const ELENA = { characterId: 'elena-adult-f', characterName: 'Elena', profileId: 'voice-elena' } as const;
const DANIEL = { characterId: 'daniel', characterName: 'Daniel', profileId: 'voice-daniel' } as const;

const SEEDS: readonly TurnSeed[] = [
  { characterId: ELENA.characterId, text: 'Okey… la señal sigue igual. [respiro] No pasa nada, no pasa nada.', emotion: 'nerviosismo', emotionIntensity: 'sutil', pauseAfterSec: 0.9, facialExpression: 'tenso', bodyAnimation: 'senalizar_consola' },
  { characterId: DANIEL.characterId, text: '¿Todavía aquí? Te traje café… y unas donas.', emotion: 'humor', emotionIntensity: 'moderada', pauseAfterSec: 0.35, facialExpression: 'alegre', bodyAnimation: 'caminar_conversando' },
  { characterId: ELENA.characterId, text: '¡No manches, Daniel! ¡Me espantaste!', emotion: 'sorpresa', emotionIntensity: 'intensa', pauseAfterSec: 0.3, facialExpression: 'sorpresa', bodyAnimation: 'reaccion_sorpresa' },
  { characterId: ELENA.characterId, text: 'No sabía que ibas a venir.', emotion: 'sorpresa', emotionIntensity: 'sutil', pauseAfterSec: 0.4, facialExpression: 'alivio', bodyAnimation: 'conversar_pie' },
  { characterId: DANIEL.characterId, text: 'Pues alguien tiene que cuidarte… y comerse las donas. [risa]', emotion: 'humor', emotionIntensity: 'moderada', pauseAfterSec: 0.45, facialExpression: 'alegre', bodyAnimation: 'conversar_pie' },
  { characterId: ELENA.characterId, text: 'Es que quería que todo saliera perfecto… y nada cuadra.', emotion: 'nerviosismo', emotionIntensity: 'moderada', pauseAfterSec: 0.55, facialExpression: 'tenso', bodyAnimation: 'senalizar_consola' },
  { characterId: DANIEL.characterId, text: 'Oye… tranquila. Todo va a estar bien.', emotion: 'afecto', emotionIntensity: 'moderada', pauseAfterSec: 0.5, facialExpression: 'neutral', bodyAnimation: 'escuchar_atento' },
  { characterId: ELENA.characterId, text: '[suspiro] Gracias. De verdad lo necesitaba.', emotion: 'alivio', emotionIntensity: 'moderada', pauseAfterSec: 0.45, facialExpression: 'alivio', bodyAnimation: 'conversar_pie' },
  { characterId: DANIEL.characterId, text: '¿Y si mejor vamos por unos tacos?', emotion: 'alegria', emotionIntensity: 'moderada', pauseAfterSec: 0.4, facialExpression: 'alegre', bodyAnimation: 'conversar_pie' },
  { characterId: ELENA.characterId, text: '[risa] ¿A esta hora? ¡Va, pero tú invitas!', emotion: 'alegria', emotionIntensity: 'moderada', pauseAfterSec: 0.4, facialExpression: 'alegre', bodyAnimation: 'conversar_pie' },
];

export function createVozVivaDialogueScript(): DialogueSceneScript {
  return {
    id: 'dlg_voz_viva_v2',
    title: 'Voz Viva · Elena y Daniel',
    description: 'Demo de Voice Engine 2.0: humor, sorpresa, nerviosismo, afecto y tranquilidad en ES-MX.',
    characterVoiceMap: { [ELENA.characterId]: ELENA.profileId, [DANIEL.characterId]: DANIEL.profileId },
    voiceEngine: 'formant_es_mx_v2',
    createdAt: '2026-12-05T00:00:00.000Z',
    turns: SEEDS.map((seed, i) => {
      const who = seed.characterId === ELENA.characterId ? ELENA : DANIEL;
      return {
        id: `vv_${String(i + 1).padStart(2, '0')}`,
        characterId: who.characterId,
        characterName: who.characterName,
        profileId: who.profileId,
        text: seed.text,
        emotion: seed.emotion,
        emotionIntensity: seed.emotionIntensity,
        intensity: 1,
        speed: seed.speed ?? 1,
        pitchShiftSemitones: 0,
        pauseAfterSec: seed.pauseAfterSec,
        facialExpression: seed.facialExpression,
        bodyAnimation: seed.bodyAnimation,
        voiceEngine: 'formant_es_mx_v2',
      } satisfies DialogueTurn;
    }),
  };
}

/** Efectos del set que encajan con la demo (sin truenos, chispas ni ENTIDAD-01). */
export const VOZ_VIVA_SFX_CUE_IDS: readonly string[] = [
  'sfx_amb_obs_1',
  'sfx_lluvia_1',
  'sfx_consola_1',
  'sfx_paso_1',
  'sfx_paso_2',
  'sfx_paso_3',
  'sfx_ropa_1',
];

export function createVozVivaProject(): Frecuencia404Project {
  const base = createDefaultFrecuencia404Project();
  const mixerConfig = structuredClone(base.mixerConfig);
  mixerConfig.tracks.dialogos.label = 'Diálogos Voice Engine 2.0 (Elena y Daniel)';
  mixerConfig.tracks.dialogos.volume = 1.12;
  mixerConfig.tracks.musica.volume = 0.3;
  mixerConfig.tracks.ambiente.volume = 0.4;
  mixerConfig.duckAmount = 0.62;
  return {
    ...base,
    id: VOZ_VIVA_PROJECT_ID,
    title: 'Voz Viva · Voice Engine 2.0',
    subtitle: 'Demo audiovisual · Elena y Daniel · ES-MX',
    durationSec: VOZ_VIVA_NOMINAL_DURATION_SEC,
    dialogueScript: createVozVivaDialogueScript(),
    musicConfig: {
      ...base.musicConfig,
      id: 'music_voz_viva',
      name: 'Tema cálido · Voz Viva',
      genre: 'comedia_tacos',
      key: 'C',
      scale: 'mayor',
      progression: 'nostalgica',
      rhythmStyle: 'pulso_suave',
      intensity: 0.42,
      reverbWet: 0.22,
      variantSeed: 2020,
      phases: (base.musicConfig.phases ?? []).map((p) => ({ ...p, intensityMul: Math.min(0.7, p.intensityMul) })),
      instruments: {
        ...base.musicConfig.instruments,
        drums: 0.22,
        cinematic_perc: 0.1,
        brass: 0.12,
        synth: 0.3,
        bells: 0.35,
        guitar: 0.55,
        piano: 0.7,
      },
    },
    mixerConfig,
    initialCursorSec: 2.2,
    sfxCueIds: VOZ_VIVA_SFX_CUE_IDS,
  };
}

function shotById(id: string): Frecuencia404CameraShot {
  return FRECUENCIA_404_SHOTS.find((s) => s.id === id) ?? FRECUENCIA_404_SHOTS[0]!;
}

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

function lerp3(a: [number, number, number], b: [number, number, number], u: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}

type VozVivaShotKind = 'wide_intro' | 'single_elena' | 'single_daniel' | 'two' | 'final';

const SHOT_LABEL: Record<VozVivaShotKind, string> = {
  wide_intro: 'Plano general · Observatorio nocturno',
  single_elena: 'Plano medio · Elena',
  single_daniel: 'Plano medio · Daniel',
  two: 'Plano a dos · Elena y Daniel',
  final: 'Plano final · Observatorio bajo estrellas',
};

/** Plano de cada turno según quién habla (determinista). */
function shotKindForTurn(index: number, characterId: string): VozVivaShotKind {
  if (index === 1 || index === 3 || index === 8) return 'two'; // entrada de Daniel, reacción, invitación
  return characterId === DANIEL.characterId ? 'single_daniel' : 'single_elena';
}

type V3 = [number, number, number];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
function normXZ(v: V3): V3 {
  const l = Math.hypot(v[0], v[2]) || 1;
  return [v[0] / l, 0, v[2] / l];
}

/** Posición final de Daniel junto a la consola: ancla estable para orientar los planos. */
const DANIEL_ANCHOR: V3 = [0.86, 0, 0.28];
const ELENA_HEAD_Y = 1.42;
const DANIEL_HEAD_Y = 1.48;

/** Cámara calculada con las posiciones reales de los actores (el hablante siempre queda en cuadro). */
function cameraForShot(
  kind: Exclude<VozVivaShotKind, 'wide_intro' | 'final'>,
  elenaPos: V3,
  danielPos: V3,
  u: number
): { position: V3; target: V3; fov: number } {
  const eHead: V3 = [elenaPos[0], ELENA_HEAD_Y, elenaPos[2]];
  const dHead: V3 = [danielPos[0], DANIEL_HEAD_Y, danielPos[2]];
  if (kind === 'two') {
    const mid = scale(add(eHead, dHead), 0.5);
    const sep = Math.hypot(eHead[0] - dHead[0], eHead[2] - dHead[2]);
    const dist = sep * 1.05 + 1.65 - 0.25 * u;
    return { position: add(mid, [0, 0.22, dist]), target: add(mid, [0, -0.14, 0]), fov: 44 };
  }
  const speakerHead = kind === 'single_elena' ? eHead : dHead;
  const listener: V3 = kind === 'single_elena' ? DANIEL_ANCHOR : elenaPos;
  const toListener = normXZ([listener[0] - speakerHead[0], 0, listener[2] - speakerHead[2]]);
  const camDir = normXZ(add([0, 0, 1], scale(toListener, 0.55)));
  const dist = 2.3 - 0.25 * u; // empuje lento hacia el hablante
  return {
    position: add(add(speakerHead, scale(camDir, dist)), [0, 0.04, 0]),
    target: add(speakerHead, [toListener[0] * 0.06, -0.17, toListener[2] * 0.06]),
    fov: 38,
  };
}

/**
 * Evaluador de «Voz Viva»: usa el evaluador del set (rigs, lip sync, gestos, subtítulos) y
 * sustituye cámara, acto, consola y textos para la demo de voz.
 */
export function evaluateVozVivaScene(
  params: Parameters<typeof evaluateFrecuencia404Scene>[0]
): EvaluatedFrecuencia404Scene {
  const base = evaluateFrecuencia404Scene(params);
  const t = base.timeSec;
  const total = Math.max(params.project.durationSec, params.effectiveDurationSec ?? params.project.durationSec);
  const entries = params.scheduledDialogues ?? [];

  // Lista de cortes: general → un plano por turno → plano final
  let kind: VozVivaShotKind = 'wide_intro';
  let cutStart = 0;
  let cutEnd = entries[0]?.startSec ?? total;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]!;
    const start = Math.max(0, e.startSec - 0.18);
    const next = entries[i + 1];
    const end = next ? Math.max(start + 0.5, next.startSec - 0.18) : e.endSec + 0.6;
    if (t >= start) {
      kind = shotKindForTurn(i, e.characterId);
      cutStart = start;
      cutEnd = end;
    }
  }
  const last = entries[entries.length - 1];
  if (last && t >= last.endSec + 0.6) {
    kind = 'final';
    cutStart = last.endSec + 0.6;
    cutEnd = total;
  }
  const u = smooth((t - cutStart) / Math.max(0.5, cutEnd - cutStart));
  let camPos: V3;
  let camTarget: V3;
  let fov: number;
  let baseShot: Frecuencia404CameraShot;
  if (kind === 'wide_intro' || kind === 'final') {
    baseShot = shotById(kind === 'wide_intro' ? 'shot_01' : 'shot_14');
    camPos = lerp3(baseShot.fromPos, baseShot.toPos, u);
    camTarget = lerp3(baseShot.fromTarget, baseShot.toTarget, u);
    fov = baseShot.fov;
  } else {
    const cam = cameraForShot(kind, base.elena.worldPos, base.daniel.worldPos, u);
    camPos = cam.position;
    camTarget = cam.target;
    fov = cam.fov;
    baseShot = {
      id: `vv_${kind}`,
      label: SHOT_LABEL[kind],
      startSec: cutStart,
      endSec: cutEnd,
      fromPos: camPos,
      toPos: camPos,
      fromTarget: camTarget,
      toTarget: camTarget,
      fov,
    };
  }
  const shot: Frecuencia404CameraShot = { ...baseShot, label: SHOT_LABEL[kind], startSec: cutStart, endSec: cutEnd };

  // Los subtítulos nunca muestran etiquetas de dirección vocal ([risa], [suspiro]…) ni *énfasis*.
  const subtitle = base.activeSubtitle
    ? { ...base.activeSubtitle, text: cleanDialogueDisplayText(base.activeSubtitle.text) }
    : null;

  return {
    ...base,
    act: {
      id: 'voz_viva',
      label: 'Voz Viva · Voice Engine 2.0',
      startSec: 0,
      endSec: total,
      musicPhaseLabel: 'Tema cálido',
    },
    shot,
    camera:
      params.project.cameraMode === 'libre_manual'
        ? base.camera
        : { position: camPos, target: camTarget, fov, isManual: false },
    entityCore: {
      active: false,
      speaking: false,
      energy: 0.06,
      colorHex: '#38bdf8',
      bars: base.entityCore.bars.map((b) => Math.min(0.18, b * 0.25)),
      ringRotationRad: t * 0.35,
    },
    activeSubtitle: subtitle,
    activeEngines: {
      ...base.activeEngines,
      musicPhase: 'Tema cálido',
      sfxActive: 'Ambiente observatorio + lluvia',
    },
  };
}
