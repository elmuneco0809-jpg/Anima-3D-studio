import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUILT_IN_VOICE_PROFILES,
  CREATURE_VOICE_EMOTIONS,
  CREATURE_VOICE_PRESET_IDS,
  HUMAN_VOCAL_IDENTITY_DEFAULTS,
  HUMAN_VOICE_EMOTIONS,
  VOICE_EMOTIONS,
  VOICE_SAMPLE_RATE,
  applyVocalEffectsChain,
  getAllVoiceProfiles,
  getVoiceProfileById,
  loadHumanVocalIdentities,
  resetHumanVocalIdentity,
  saveHumanVocalIdentity,
  synthesizeSpanishFormantVoice,
} from './voiceEngine';
import {
  DIALOGUE_CHARACTER_ROSTER,
  createAlgoAprendiendoDialogueScript,
  evaluateDialoguePerformanceAtTime,
  exportDialogueTurnWavBlob,
  synthesizeDialogueScript,
} from './dialogueEngine';
import {
  HORROR_ACTING_PRESETS,
  HORROR_FOLEY_PRESETS,
  HORROR_LIGHTING_PRESETS,
  evaluateAnomalousReflection,
  evaluateFlickerIntensity,
  renderHorrorAmbientBed,
  synthesizeHorrorFoleyCue,
} from '../cinema/horror/horrorLibrary';
import {
  ALGO_APRENDIENDO_ACTS,
  ALGO_APRENDIENDO_DURATION_SEC,
  ALGO_APRENDIENDO_SHOTS,
  buildAlgoAprendiendoSrt,
  cleanHorrorSubtitleText,
  createDefaultAlgoAprendiendoProject,
  evaluateAlgoAprendiendoScene,
  exportAlgoAprendiendoAnimaBundle,
  renderAlgoAprendiendoMasterAudio,
} from '../cinema/algoAprendiendo/algoAprendiendoTimeline';
import { computeStylizedHumanProportions } from '../humanStudio/humanPresets';
import { resolveCastCharacterProfile } from '../cinema/elUltimoGolpe/elUltimoGolpeProduction';
import { buildStaticResourceCatalog } from '../workspaces/resourceCatalogIndex';

function computeRms(pcm: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < pcm.length; i++) {
    const v = pcm[i]!;
    assert.ok(Number.isFinite(v), `Muestra no finita en índice ${i}`);
    sum += v * v;
  }
  return pcm.length > 0 ? Math.sqrt(sum / pcm.length) : 0;
}

test('Human Voice Engine v1.2: identidades vocales permanentes (Elena, Daniel, Pedro, Mateo) y síntesis española', () => {
  assert.equal(HUMAN_VOCAL_IDENTITY_DEFAULTS.length, 4);
  const names = HUMAN_VOCAL_IDENTITY_DEFAULTS.map((i) => i.displayName);
  assert.deepEqual(names, ['Elena', 'Daniel', 'Pedro', 'Mateo']);

  const loaded = loadHumanVocalIdentities();
  assert.equal(loaded.length, 4);

  const elenaId = loaded.find((i) => i.characterId === 'elena-adult-f')!;
  const updated = saveHumanVocalIdentity({
    ...elenaId,
    basePitchHz: 224,
    depth: 0.42,
  });
  const elenaUpdated = updated.find((i) => i.characterId === 'elena-adult-f')!;
  assert.equal(elenaUpdated.basePitchHz, 224);

  const elenaProfile = getVoiceProfileById('voice-elena');
  assert.equal(elenaProfile.voiceSystem, 'human');

  // Restaurar identidad base limpia
  const restored = resetHumanVocalIdentity('elena-adult-f');
  assert.equal(
    restored.find((i) => i.characterId === 'elena-adult-f')?.basePitchHz,
    elenaId.basePitchHz
  );

  // Sintetizar frase en español con Human Voice Engine v1.2 en modo miedo, susurros y gritos
  const normal = synthesizeSpanishFormantVoice(
    {
      id: 't-normal',
      characterId: 'elena-adult-f',
      profileId: elenaProfile.id,
      text: '¿Hola? ¿Hay alguien ahí en el pasillo?',
      engine: 'formant_es_mx',
      emotion: 'miedo',
      speed: 1.0,
      pitchShiftSemitones: 0,
      volume: 1.0,
      intensity: 1.0,
    },
    elenaProfile
  );
  const whisper = synthesizeSpanishFormantVoice(
    {
      id: 't-whisper',
      characterId: 'elena-adult-f',
      profileId: elenaProfile.id,
      text: '[susurro] No está bien... esto no es real.',
      engine: 'formant_es_mx',
      emotion: 'susurros',
      speed: 0.94,
      pitchShiftSemitones: 0,
      volume: 1.0,
      intensity: 0.85,
    },
    elenaProfile
  );
  const shout = synthesizeSpanishFormantVoice(
    {
      id: 't-shout',
      characterId: 'elena-adult-f',
      profileId: elenaProfile.id,
      text: '¡Aléjate de mí ahora mismo!',
      engine: 'formant_es_mx',
      emotion: 'gritos',
      speed: 1.05,
      pitchShiftSemitones: 0.5,
      volume: 1.0,
      intensity: 1.25,
    },
    elenaProfile
  );

  assert.equal(normal.sampleRate, VOICE_SAMPLE_RATE);
  assert.ok(normal.pcm && whisper.pcm && shout.pcm);
  assert.ok(normal.durationSec > 1.0 && normal.pcm.length > VOICE_SAMPLE_RATE);
  assert.ok(computeRms(normal.pcm) > 0.01);
  assert.ok(computeRms(whisper.pcm) > 0.005);
  assert.ok(computeRms(shout.pcm) > 0.015);
  assert.ok(normal.visemeCues.length >= 4);
});

test('Creature Voice Engine: 8 presets oficiales y ENTIDAD-01 con núcleo inquietante original preservado', () => {
  assert.equal(CREATURE_VOICE_PRESET_IDS.length, 8);
  const allProfiles = getAllVoiceProfiles();

  for (const id of CREATURE_VOICE_PRESET_IDS) {
    const profile = allProfiles.find((p) => p.id === id);
    assert.ok(profile, `Falta preset de criatura: ${id}`);
    assert.equal(profile.voiceSystem, 'creature');
  }

  const entidad01 = BUILT_IN_VOICE_PROFILES.find((p) => p.id === 'voice-entidad-01');
  assert.ok(entidad01);
  assert.equal(entidad01.preserveOriginalEerieCore, true);
  assert.ok(entidad01.name.startsWith('ENTIDAD-01'));

  // Verificar que ENTIDAD-01 puede hablar texto libre en español con sus efectos
  const synth = synthesizeSpanishFormantVoice(
    {
      id: 't-entidad01',
      characterId: 'entidad-01',
      profileId: entidad01.id,
      text: 'Hola, Elena. [pausa] ¿Así se respira cuando tienes miedo? Gracias, Elena.',
      engine: 'formant_es_mx',
      emotion: 'imitacion_humana',
      speed: 0.9,
      pitchShiftSemitones: 0,
      volume: 1.0,
      intensity: 1.0,
    },
    entidad01
  );
  assert.ok(synth.pcm);
  assert.ok(synth.durationSec > 2.0);
  assert.ok(computeRms(synth.pcm) > 0.01);

  // Verificar cadena DSP de Creature Voice Engine (11+ controles)
  const dspOut = applyVocalEffectsChain(synth.pcm, synth.sampleRate, {
    depth: 0.72,
    resonance: 0.68,
    distortion: 0.35,
    reverbWet: 0.45,
    echoWet: 0.32,
    echoDelayMs: 145,
    whisperMix: 0.25,
    pitchModDepth: 0.35,
    voiceLayers: 3,
    interference: 0.28,
    breathLayers: 0.24,
    progressiveDistortion: 0.55,
  });
  assert.ok(dspOut.length >= synth.pcm.length);
  assert.ok(computeRms(dspOut) > 0.008);
});

test('Motor Emocional Dual: 9 emociones humanas + 7 intenciones de criatura + emociones legadas intactas', () => {
  assert.equal(HUMAN_VOICE_EMOTIONS.length, 9);
  assert.equal(CREATURE_VOICE_EMOTIONS.length, 7);
  assert.ok(VOICE_EMOTIONS.length >= 25);

  const humanIds = new Set(HUMAN_VOICE_EMOTIONS.map((e) => e.id));
  for (const expected of [
    'neutralidad',
    'alegria',
    'tristeza',
    'miedo',
    'enojo',
    'confusion',
    'nerviosismo',
    'susurros',
    'gritos',
  ]) {
    assert.ok(humanIds.has(expected as never), `Falta emoción humana: ${expected}`);
  }

  const creatureIds = new Set(CREATURE_VOICE_EMOTIONS.map((e) => e.id));
  for (const expected of [
    'amenaza',
    'curiosidad',
    'imitacion_humana',
    'confusion_criatura',
    'calma_inquietante',
    'agresividad',
    'distorsion_progresiva',
  ]) {
    assert.ok(creatureIds.has(expected as never), `Falta intención de criatura: ${expected}`);
  }
});

test('Dialogue Studio: guion de «Algo está aprendiendo a ser humano», WAV por turno y actuación', () => {
  assert.ok(DIALOGUE_CHARACTER_ROSTER.some((c) => c.characterId === 'entidad-01'));
  const script = createAlgoAprendiendoDialogueScript();
  assert.equal(script.turns.length, 10);

  // Verificar que NO existe ningún narrador externo
  for (const turn of script.turns) {
    assert.ok(
      turn.characterId === 'elena-adult-f' || turn.characterId === 'entidad-01',
      `Personaje inesperado (no se permite narrador): ${turn.characterId}`
    );
  }

  const rendered = synthesizeDialogueScript(script);
  assert.equal(rendered.turns.length, 10);
  assert.ok(rendered.durationSec >= 60);
  assert.ok(computeRms(rendered.left) > 0.005);
  assert.ok(computeRms(rendered.right) > 0.005);

  // Exportación de WAV individual por turno
  const firstWav = exportDialogueTurnWavBlob(rendered.turns[0]!);
  assert.ok(firstWav && firstWav.size > 44);

  // Evaluación de actuación facial/corporal en el punto medio de la primera intervención
  const firstTurn = rendered.turns[0]!;
  const perfFrames = evaluateDialoguePerformanceAtTime(
    rendered,
    firstTurn.startSec + firstTurn.durationSec * 0.5
  );
  const speakerFrame = perfFrames.find((f) => f.characterId === firstTurn.turn.characterId);
  assert.ok(speakerFrame);
  assert.equal(speakerFrame.speaking, true);
});

test('Horror Library reutilizable: iluminación, parpadeo, actuación, foley, ambiente y Espejo Anómalo 3D', () => {
  assert.equal(HORROR_LIGHTING_PRESETS.length, 4);
  assert.equal(HORROR_ACTING_PRESETS.length, 5);
  assert.equal(HORROR_FOLEY_PRESETS.length, 7);

  const f1 = evaluateFlickerIntensity(41.2, 0.75, 404);
  const f2 = evaluateFlickerIntensity(41.2, 0.75, 404);
  assert.equal(f1, f2, 'El parpadeo debe ser determinista');
  assert.ok(f1 >= 0 && f1 <= 1.25);

  // Foley y cama ambiental nocturna con bolsillos de silencio
  const foley = synthesizeHorrorFoleyCue('kitchen_metallic_clink', VOICE_SAMPLE_RATE, 0.65);
  assert.ok(foley.left.length > 0 && computeRms(foley.right) > 0.005);

  const bed = renderHorrorAmbientBed({
    durationSec: 4,
    sampleRate: VOICE_SAMPLE_RATE,
    silencePockets: [[1.5, 2.5]],
  });
  assert.equal(bed.left.length, 4 * VOICE_SAMPLE_RATE);
  assert.ok(computeRms(bed.left) > 0.0005);

  // Verificar Espejo Anómalo 3D: acoplado (decoupleWeight=0) vs desacoplado e inmóvil sonriendo (decoupleWeight=1)
  const baseRealFrame = {
    rootPos: [0, 0, 0] as [number, number, number],
    rootRotY: 0,
    pelvisPos: [0, 0.92, 0] as [number, number, number],
    jointOverrides: {},
    leftArmIK: null,
    rightArmIK: null,
    leftHandPose: 'abierta' as const,
    rightHandPose: 'abierta' as const,
    expression: 'miedo' as const,
    expressionWeight: 0.9,
    viseme: 'silencio' as const,
    visemeStrength: 0,
    gazeYawDeg: 0,
    gazePitchDeg: 0,
  };

  const coupled = evaluateAnomalousReflection({
    realPos: [-0.35, 0, -1.36],
    realYaw: Math.PI,
    realFrame: baseRealFrame,
    mirrorPlaneZ: -2.18,
    mirrorCenterX: -0.35,
    decoupleWeight: 0,
    frozenRealPos: [-0.35, 0, -1.36],
    frozenRealYaw: Math.PI,
    anomalousSmileWeight: 0,
    timeSec: 52.0,
  });
  assert.equal(coupled.decoupleWeight, 0);
  assert.equal(coupled.anomalousSmileWeight, 0);
  assert.equal(coupled.distanceDeltaMeters, 0);

  const anomalous = evaluateAnomalousReflection({
    realPos: [-0.35, 0, -0.52], // Elena retrocede 0.84 m
    realYaw: Math.PI,
    realFrame: baseRealFrame,
    mirrorPlaneZ: -2.18,
    mirrorCenterX: -0.35,
    decoupleWeight: 1,
    frozenRealPos: [-0.35, 0, -1.36],
    frozenRealYaw: Math.PI,
    anomalousSmileWeight: 0.85,
    timeSec: 63.2,
  });
  assert.equal(anomalous.decoupleWeight, 1);
  assert.equal(anomalous.anomalousSmileWeight, 0.85);
  assert.ok(anomalous.distanceDeltaMeters > 0.7);
  assert.equal(anomalous.frame.expression, 'sonrisa');
});

test('Cortometraje «Algo está aprendiendo a ser humano» (78 s): timeline, audio maestro, SRT, espejo y catálogo', () => {
  assert.equal(ALGO_APRENDIENDO_DURATION_SEC, 78);
  assert.equal(ALGO_APRENDIENDO_ACTS.length, 4);
  assert.ok(ALGO_APRENDIENDO_SHOTS.length >= 12);

  assert.equal(
    cleanHorrorSubtitleText('[susurro] ¿Hola? [pausa] [respiro] ¿Hay alguien ahí?'),
    '¿Hola? ¿Hay alguien ahí?'
  );

  const project = createDefaultAlgoAprendiendoProject();
  assert.equal(project.durationSec, 78);
  assert.equal(project.dialogueScript.turns.length, 10);

  const compiled = renderAlgoAprendiendoMasterAudio(project);
  assert.equal(compiled.turns.length, 10);
  assert.equal(compiled.subtitleCues.length, 10);
  assert.ok(compiled.masterMix.wavBlob.size > 10000);
  assert.ok(computeRms(compiled.masterMix.left) > 0.005);
  assert.ok(computeRms(compiled.masterMix.right) > 0.005);

  const srt = buildAlgoAprendiendoSrt(compiled.subtitleCues);
  assert.ok(srt.includes('00:00:'));
  assert.ok(srt.includes('ENTIDAD-01: Gracias, Elena.'));

  const elenaProfile = resolveCastCharacterProfile('elena-adult-f');
  const elenaProps = computeStylizedHumanProportions(elenaProfile);

  // Acto 1 (t=6.2s): lámpara encendida, sin blackout
  const s1 = evaluateAlgoAprendiendoScene({
    timeSec: 6.2,
    project,
    elenaProps,
    visemeMap: compiled.visemeMap,
  });
  assert.equal(s1.act.id, 'acto_1');
  assert.equal(s1.lighting.isBlackout, false);
  assert.equal(s1.lighting.lampOn, true);

  // Acto 3 (t=63s): espejo anómalo desacoplado sonriendo mientras Elena retrocede
  const sMirror = evaluateAlgoAprendiendoScene({
    timeSec: 63.0,
    project,
    elenaProps,
    visemeMap: compiled.visemeMap,
  });
  assert.equal(sMirror.act.id, 'acto_3');
  assert.equal(sMirror.lighting.isBlackout, false);
  assert.ok(sMirror.reflection.decoupleWeight > 0.9);
  assert.ok(sMirror.reflection.anomalousSmileWeight > 0.5);
  assert.ok(sMirror.elena.fearLevel > 0.85);

  // Acto 4 (t=70s): corte súbito a negro total y última frase "Gracias, Elena."
  const sBlack = evaluateAlgoAprendiendoScene({
    timeSec: 70.0,
    project,
    elenaProps,
    visemeMap: compiled.visemeMap,
  });
  assert.equal(sBlack.act.id, 'acto_4');
  assert.equal(sBlack.lighting.isBlackout, true);

  // Paquete ANIMA 3D Studio
  const bundle = exportAlgoAprendiendoAnimaBundle(project, compiled);
  assert.equal(bundle.format, 'anima-3d-studio-horror-production-v1');
  assert.equal(bundle.hasExternalNarrator, false);

  // Registro permanente en Biblioteca de Recursos de Unified Studio
  const catalog = buildStaticResourceCatalog();
  assert.ok(catalog.some((i) => i.id === 'cinema:algo_aprendiendo_horror'));
  assert.ok(catalog.some((i) => i.id === 'effect:anomalous_mirror_reflection'));
  assert.ok(catalog.some((i) => i.id.startsWith('horror:light_')));
  assert.ok(catalog.some((i) => i.id.startsWith('horror:acting_')));
  assert.ok(catalog.some((i) => i.id.startsWith('horror:sfx_')));
});
