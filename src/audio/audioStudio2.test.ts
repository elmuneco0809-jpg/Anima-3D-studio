/**
 * AUDIO STUDIO 2.0 — Comprehensive Unit Tests (node:test)
 *
 * Covers:
 * - Universal Audio Library & ANIMA 3D Studio Bundle interchange
 * - Voice Engine 2.0 (8 categories, ENTIDAD-01, DSP vocal effects chain, pauses, cached synth)
 * - Music Engine 2.0 (10 featured presets, 10 instruments incl. bells, scales, 5 phases, variants, prompt translator)
 * - Sound FX Engine 2.0 (17 categories, 41 SFX, stereo DSP, 4-variant generator, Sound Layering Engine)
 * - Audio Mixer 2.0 (trim, split, duplicate, automation curves, 3-band EQ, compressor, normalization, individual stems)
 * - Dialogue Engine 2.0 (character roster, permanent voice bindings, conversation synthesis, facial/body acting evaluation)
 * - Demo Short Film «Frecuencia 404: El Inventario Nocturno» (82 s, 14 shots, 4 acts, Elena/Daniel/ENTIDAD-01, master render)
 * - Unified Studio navigation & Recursos catalog integration
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  clearAudioLibraryForTests,
  consumeAudioStudioHandoff,
  exportAudioAssetForAnima,
  exportAudioProductionBundleForAnima,
  listAudioLibraryAssets,
  peekAudioStudioHandoff,
  saveAudioLibraryAsset,
  setAudioStudioHandoff,
  toggleAudioLibraryFavorite,
} from './audioLibrary';
import {
  BUILT_IN_VOICE_PROFILES,
  DEFAULT_VOCAL_EFFECTS,
  VOICE_CATEGORIES,
  VOICE_SAMPLE_RATE,
  applyVocalEffectsChain,
  synthesizeSpanishVoiceCached,
  synthesizeSpanishVoiceV11,
} from './voiceEngine';
import {
  MUSIC_INSTRUMENT_CATALOG,
  MUSIC_PROGRESSIONS,
  MUSIC_RHYTHM_STYLES,
  MUSIC_SCALES,
  MUSIC_STUDIO_GENRES,
  createDefaultMusicPhases,
  interpretMusicPromptToParams,
  renderMusicStudioComposition,
} from './musicEngine';
import {
  SOUND_EFFECT_CATALOG,
  SOUND_FX_CATEGORIES,
  generateSoundEffectVariants,
  renderLayeredSoundEffect,
  synthesizeSoundEffectStereo,
} from './soundEngine';
import {
  createDefaultAudioMixerConfig,
  duplicateMixerClip,
  getClipEffectiveDurationSec,
  renderAudioMasterMix,
  renderIndividualTrackStem,
  sampleAutomationGain,
  splitMixerClip,
  type MixerClipPlacement,
} from './audioMixer';
import {
  DIALOGUE_BODY_ANIMATIONS,
  DIALOGUE_CHARACTER_ROSTER,
  DIALOGUE_FACIAL_EXPRESSIONS,
  createObservatoryDemoDialogueScript,
  evaluateDialoguePerformanceAtTime,
  synthesizeDialogueScript,
} from './dialogueEngine';
import {
  FRECUENCIA_404_ACTS,
  FRECUENCIA_404_DURATION_SEC,
  FRECUENCIA_404_SHOTS,
  createDefaultFrecuencia404Project,
  evaluateFrecuencia404Scene,
  exportFrecuencia404AnimaBundle,
  renderFrecuencia404MasterAudio,
} from '../cinema/audioStudioDemo/frecuencia404Timeline';
import { computeStylizedHumanProportions } from '../humanStudio/humanPresets';
import { resolveCastCharacterProfile } from '../cinema/elUltimoGolpe/elUltimoGolpeProduction';
import { TALLER_TOOLS } from '../app/navigation';
import { buildFullResourceCatalog } from '../workspaces/resourceCatalogIndex';

test('Voice Engine 2.0 covers all 8 required categories, ENTIDAD-01, DSP effects, and inline pauses', () => {
  assert.equal(VOICE_CATEGORIES.length, 8);
  const categoryIds = new Set(VOICE_CATEGORIES.map((c) => c.id));
  for (const required of [
    'humanas',
    'narradores',
    'criaturas',
    'entidades_sobrenaturales',
    'extraterrestres',
    'robots',
    'objetos_conscientes',
    'voces_experimentales',
  ]) {
    assert.ok(categoryIds.has(required as never), `Missing voice category ${required}`);
    assert.ok(
      BUILT_IN_VOICE_PROFILES.some((p) => p.category === required),
      `No built-in voice profile for category ${required}`
    );
  }

  const entidad = BUILT_IN_VOICE_PROFILES.find((p) => p.id === 'voice-entidad-01');
  assert.ok(entidad, 'ENTIDAD-01 voice profile must exist');

  const res = synthesizeSpanishVoiceCached({
    id: 'test-entidad-1',
    characterId: 'entidad-01',
    text: 'Buenas noches. [pausa] Contacto confirmado.',
    profileId: 'voice-entidad-01',
    engine: 'formant_es_mx',
    emotion: 'calma',
    speed: 0.92,
    pitchShiftSemitones: -1,
    volume: 1.0,
    intensity: 1.1,
  });
  assert.ok(res.pcm && res.pcm.length > VOICE_SAMPLE_RATE * 1.2);
  assert.ok(res.visemeCues.length >= 4);

  // Cache hit returns identical PCM reference
  const cachedRes = synthesizeSpanishVoiceCached({
    id: 'test-entidad-1',
    characterId: 'entidad-01',
    text: 'Buenas noches. [pausa] Contacto confirmado.',
    profileId: 'voice-entidad-01',
    engine: 'formant_es_mx',
    emotion: 'calma',
    speed: 0.92,
    pitchShiftSemitones: -1,
    volume: 1.0,
    intensity: 1.1,
  });
  assert.equal(cachedRes.pcm, res.pcm);

  // Direct DSP vocal effects chain alters waveform safely without NaN/Inf
  const dryAsset = synthesizeSpanishVoiceV11({
    id: 'test-dry',
    characterId: 'elena-adult-f',
    text: 'Prueba vocal',
    profileId: 'voice-elena',
    engine: 'formant_es_mx',
    emotion: 'calma',
    speed: 1.0,
    pitchShiftSemitones: 0,
    volume: 1.0,
  });
  assert.ok(dryAsset.pcm);
  const wet = applyVocalEffectsChain(dryAsset.pcm, VOICE_SAMPLE_RATE, {
    ...DEFAULT_VOCAL_EFFECTS,
    reverbWet: 0.45,
    echoWet: 0.35,
    roboticMod: 0.4,
    radioFilter: true,
    darkChorus: 0.35,
  });
  assert.ok(wet.length >= dryAsset.pcm.length, 'DSP reverb/echo tail should preserve or extend buffer length');
  let maxAbs = 0;
  for (let i = 0; i < wet.length; i++) {
    assert.ok(Number.isFinite(wet[i]));
    const a = Math.abs(wet[i]);
    if (a > maxAbs) maxAbs = a;
  }
  assert.ok(maxAbs > 0.05 && maxAbs <= 1.0);
});

test('Music Engine 2.0 supports 10 instruments incl. bells, 10 featured presets, 5 phases, variants & prompt parser', () => {
  assert.equal(MUSIC_INSTRUMENT_CATALOG.length, 10);
  assert.ok(MUSIC_INSTRUMENT_CATALOG.some((i) => i.id === 'bells'));

  const featured = MUSIC_STUDIO_GENRES.filter((p) => p.featuredPreset);
  assert.equal(featured.length, 10);
  assert.ok(MUSIC_SCALES.length >= 7);
  assert.ok(MUSIC_PROGRESSIONS.length >= 6);
  assert.ok(MUSIC_RHYTHM_STYLES.length >= 5);

  const phases = createDefaultMusicPhases();
  assert.equal(phases.length, 5);

  const parsed = interpretMusicPromptToParams(
    'música de ciencia ficción misteriosa con campanas y sintetizador lento'
  );
  assert.equal(parsed.composition.genre, 'ciencia_ficcion');
  assert.ok(parsed.composition.instruments.bells > 0);

  const baseComp = {
    ...parsed.composition,
    durationSec: 4,
    phases,
  };
  const renderA = renderMusicStudioComposition({ ...baseComp, variantSeed: 11 }, 12000);
  const renderB = renderMusicStudioComposition({ ...baseComp, variantSeed: 99 }, 12000);
  assert.equal(renderA.left.length, 48000);
  assert.equal(renderA.right.length, 48000);
  let diffSum = 0;
  for (let i = 0; i < renderA.left.length; i += 50) {
    diffSum += Math.abs(renderA.left[i] - renderB.left[i]);
  }
  assert.ok(diffSum > 0.01, 'Different variantSeed must produce distinct composition');
});

test('Sound FX Engine 2.0 covers all 17 categories, 4-variant generator, and Sound Layering Engine', () => {
  assert.equal(SOUND_FX_CATEGORIES.length, 17);
  for (const cat of SOUND_FX_CATEGORIES) {
    assert.ok(
      SOUND_EFFECT_CATALOG.some((s) => s.fxCategory === cat.id),
      `Missing SFX for category ${cat.id}`
    );
  }

  const stereo = synthesizeSoundEffectStereo({
    id: 'senal_scifi_radar',
    sampleRate: 16000,
    durationSec: 0.9,
    pitch: 1.08,
    intensity: 1.0,
    depthSub: 0.4,
    resonance: 0.5,
    reverbWet: 0.25,
    distortion: 0.15,
    distanceMeters: 4,
    stereoPan: -0.3,
    variantSeed: 7,
  });
  assert.ok(stereo.left.length > 0 && stereo.left.length === stereo.right.length);

  const variants = generateSoundEffectVariants(
    { id: 'chispa_electrica', sampleRate: 16000, durationSec: 0.35 },
    4
  );
  assert.equal(variants.length, 4);

  const layered = renderLayeredSoundEffect(
    [
      {
        id: 'l1',
        effectId: 'trueno_lejano',
        offsetSec: 0,
        gain: 0.8,
        pan: -0.25,
        pitch: 0.95,
        muted: false,
      },
      {
        id: 'l2',
        effectId: 'chispa_electrica',
        offsetSec: 0.2,
        gain: 0.9,
        pan: 0.25,
        pitch: 1.1,
        muted: false,
      },
    ],
    16000
  );
  assert.ok(layered.durationSec >= 0.5);
  assert.ok(layered.left.length === layered.right.length && layered.left.length > 8000);
});

test('Audio Mixer 2.0 supports trim, split, duplicate, automation curves, 3-band EQ, stems, and master mix', () => {
  const sr = 12000;
  const tone = new Float32Array(sr * 2);
  for (let i = 0; i < tone.length; i++) tone[i] = Math.sin((2 * Math.PI * 330 * i) / sr) * 0.4;

  const clip: MixerClipPlacement = {
    id: 'clip_1',
    trackId: 'musica',
    label: 'Clip prueba',
    startSec: 0.5,
    mono: tone,
    gain: 1,
    pan: 0,
    trimStartSec: 0.2,
    trimEndSec: 1.8,
    automation: [
      { timeSec: 0, gain: 0.2 },
      { timeSec: 0.8, gain: 1.0 },
      { timeSec: 1.6, gain: 0.4 },
    ],
  };

  assert.ok(Math.abs(getClipEffectiveDurationSec(clip, sr) - 1.6) < 0.02);
  assert.ok(Math.abs(sampleAutomationGain(clip.automation, 0.8) - 1.0) < 0.001);
  assert.ok(Math.abs(sampleAutomationGain(clip.automation, 0.4) - 0.6) < 0.001);

  const split = splitMixerClip(clip, 1.3, sr);
  assert.ok(split, 'splitMixerClip should split valid interior point');
  assert.equal(split.length, 2);

  const dup = duplicateMixerClip(clip, sr);
  assert.notEqual(dup.id, clip.id);
  assert.ok(dup.startSec > clip.startSec);

  const config = createDefaultAudioMixerConfig();
  config.tracks.musica.eqLow = 0.4;
  config.tracks.musica.eqHigh = -0.2;
  config.tracks.musica.compressorAmount = 0.4;
  config.normalizeMaster = true;

  const mix = renderAudioMasterMix({
    durationSec: 3.0,
    sampleRate: sr,
    clips: [clip],
    config,
  });
  assert.equal(mix.left.length, sr * 3);
  assert.ok(mix.peakLevel > 0.2 && mix.peakLevel <= 1.0);

  const stem = renderIndividualTrackStem({
    trackId: 'musica',
    durationSec: 3.0,
    sampleRate: sr,
    clips: [clip],
    config,
  });
  assert.equal(stem.left.length, sr * 3);
  assert.ok(stem.peakLevel > 0.1);
});

test('Dialogue Engine 2.0 synthesizes multi-actor conversation and evaluates synchronized facial/body acting', () => {
  assert.ok(DIALOGUE_CHARACTER_ROSTER.length >= 6);
  assert.ok(DIALOGUE_FACIAL_EXPRESSIONS.length >= 6);
  assert.ok(DIALOGUE_BODY_ANIMATIONS.length >= 6);

  const script = createObservatoryDemoDialogueScript();
  assert.ok(script.turns.length >= 4);

  const rendered = synthesizeDialogueScript(script);
  assert.ok(rendered.durationSec > 5);
  assert.equal(rendered.subtitleCues.length, script.turns.length);
  assert.equal(rendered.turns.length, script.turns.length);

  const first = rendered.turns[0]!;
  const frames = evaluateDialoguePerformanceAtTime(rendered, first.startSec + 0.5);
  const speakerFrame = frames.find((f) => f.characterId === first.turn.characterId);
  assert.ok(speakerFrame);
  assert.equal(speakerFrame.speaking, true);
  assert.ok(speakerFrame.jawOpen >= 0 && speakerFrame.jawOpen <= 1);
  assert.ok(Number.isFinite(speakerFrame.gazeYaw) && Number.isFinite(speakerFrame.breathPhase));
});

test('Universal Audio Library deduplicates, toggles favorites, hands off, and exports ANIMA 3D Studio bundles', () => {
  clearAudioLibraryForTests();
  const pcm = new Float32Array(2400).fill(0.15);

  const saved1 = saveAudioLibraryAsset({
    name: 'Voz Elena Demo',
    category: 'voz',
    provenance: 'voice_studio',
    durationSec: 0.1,
    sampleRate: 24000,
    channels: 1,
    tags: ['elena', 'demo'],
    payload: { mono: pcm },
  });
  // Exact same metadata & binary content updates/deduplicates cleanly
  const saved2 = saveAudioLibraryAsset({
    name: 'Voz Elena Demo',
    category: 'voz',
    provenance: 'voice_studio',
    durationSec: 0.1,
    sampleRate: 24000,
    channels: 1,
    tags: ['elena', 'demo'],
    payload: { mono: pcm },
  });
  assert.equal(saved1.id, saved2.id);
  assert.equal(listAudioLibraryAssets().length, 1);

  toggleAudioLibraryFavorite(saved1.id);
  assert.equal(listAudioLibraryAssets()[0].favorite, true);

  setAudioStudioHandoff({
    target: 'audio_mixer',
    assetIds: [saved1.id],
    title: saved1.name,
  });
  assert.deepEqual(peekAudioStudioHandoff('audio_mixer')?.assetIds, [saved1.id]);
  const consumed = consumeAudioStudioHandoff('audio_mixer');
  assert.deepEqual(consumed?.assetIds, [saved1.id]);
  assert.equal(peekAudioStudioHandoff('audio_mixer'), null);

  const animaAsset = exportAudioAssetForAnima(saved1);
  assert.equal(animaAsset.format, 'anima-3d-studio-audio-asset');
  assert.equal(animaAsset.honestCapabilities.requiresVisualizerRuntime, false);

  const bundle = exportAudioProductionBundleForAnima({
    projectTitle: 'Test Production',
    projectSummary: 'Test Audio Studio 2.0 bundle',
    durationSec: 12,
    assets: listAudioLibraryAssets(),
    subtitleCues: [{ id: 's1', speaker: 'Elena', text: 'Hola', startSec: 0, endSec: 2 }],
  });
  assert.equal(bundle.format, 'anima-3d-studio-audio-bundle');
  assert.equal(bundle.schemaVersion, '2.0.0');
  assert.equal(bundle.requiresVisualizerRuntime, false);
});

test('Demo Short Film «Frecuencia 404» evaluates 82s timeline, 14 shots, Elena/Daniel/ENTIDAD-01, and renders full master mix', () => {
  const project = createDefaultFrecuencia404Project();
  assert.equal(project.durationSec, FRECUENCIA_404_DURATION_SEC);
  assert.equal(FRECUENCIA_404_ACTS.length, 4);
  assert.equal(FRECUENCIA_404_SHOTS.length, 14);
  assert.ok(project.dialogueScript.turns.length >= 10);

  const elenaProps = computeStylizedHumanProportions(resolveCastCharacterProfile('elena-adult-f'));
  const danielProps = computeStylizedHumanProportions(resolveCastCharacterProfile('daniel'));

  // Evaluate across all 4 acts
  for (const t of [2, 14.5, 27.5, 48, 62, 74]) {
    const frame = evaluateFrecuencia404Scene({
      timeSec: t,
      project,
      elenaProps,
      danielProps,
    });
    assert.ok(frame.act.label.length > 0);
    assert.ok(frame.shot.label.length > 0);
    assert.equal(frame.entityCore.bars.length, 9);
    assert.ok(Number.isFinite(frame.elena.worldPos[0]));
    assert.ok(Number.isFinite(frame.daniel.worldPos[0]));
  }

  // ENTIDAD-01 activates in Act 2
  const f1 = evaluateFrecuencia404Scene({ timeSec: 5, project, elenaProps, danielProps });
  const f2 = evaluateFrecuencia404Scene({ timeSec: 28, project, elenaProps, danielProps });
  assert.equal(f1.entityCore.active, false);
  assert.equal(f2.entityCore.active, true);
  assert.equal(f2.daniel.holdingMug, true);

  // Full 4-engine audio render (fast 8 kHz test sample rate)
  // Dialogue Engine 2.1 expands duration cleanly beyond 82s so zero dialogues overlap or clip!
  const rendered = renderFrecuencia404MasterAudio(project, 8000);
  assert.ok(rendered.effectiveDurationSec >= FRECUENCIA_404_DURATION_SEC);
  assert.equal(rendered.masterMix.left.length, Math.round(8000 * rendered.effectiveDurationSec));
  assert.equal(rendered.validation.stats.accidentalOverlaps, 0);
  assert.ok(rendered.masterMix.peakLevel > 0.25 && rendered.masterMix.peakLevel <= 1.0);
  assert.equal(rendered.subtitleCues.length, project.dialogueScript.turns.length);

  const bundle = exportFrecuencia404AnimaBundle(project, rendered.subtitleCues);
  assert.equal(bundle.format, 'anima-3d-studio-audio-bundle');
  assert.equal(bundle.requiresVisualizerRuntime, false);
});

test('Unified Studio Taller & Recursos catalog register AUDIO STUDIO 2.0 and Frecuencia 404 without regressions', () => {
  assert.ok(TALLER_TOOLS.some((t) => t.id === 'audio_studio'));
  const catalog = buildFullResourceCatalog();
  assert.ok(catalog.some((i) => i.id === 'audio:studio_2_0_hub'));
  assert.ok(catalog.some((i) => i.id === 'cinema:frecuencia_404_demo'));
  // Legacy productions remain intact
  assert.ok(catalog.some((i) => i.id === 'cinema:ultimo_golpe_rev01'));
  assert.ok(catalog.some((i) => i.id === 'cinema:ultimo_golpe_original_v1'));
});
