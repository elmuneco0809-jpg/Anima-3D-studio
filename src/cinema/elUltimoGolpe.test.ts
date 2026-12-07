import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORLD_PHYSICS_DYNAMIC_PROPS,
  WorldPhysicsEngine,
  bakeWorldPhysicsTimeline,
  evaluateControlledBodyFall,
  sampleBakedWorldPhysics,
} from '../physics/worldPhysics';
import {
  COMBAT_ACTION_CATALOG,
  blendCombatFrames,
  evaluateCombatAction,
  evaluateSynchronizedCombatExchange,
} from './combatEngine';
import {
  BUILT_IN_VOICE_PROFILES,
  PRONUNCIATION_LAB_CATEGORIES,
  PRONUNCIATION_LAB_PRESETS,
  VOICE_SAMPLE_RATE,
  buildAmplitudeVisemeCues,
  encodePcmToWavBlob,
  formatPhonemesAsIpa,
  sampleVoiceVisemeAt,
  synthesizeSpanishFormantVoice,
  textToSpanishPhonemes,
  tokenizeSpanishSyllables,
} from '../audio/voiceEngine';
import { SOUND_EFFECT_CATALOG, synthesizeSoundEffect } from '../audio/soundEngine';
import {
  DEFAULT_EL_ULTIMO_GOLPE_MUSIC_PLAN,
  MUSIC_INSTRUMENT_CATALOG,
  createDefaultMusicComposition,
  renderCinematicMusicTrack,
  renderCinematicMusicTrackV1,
  renderMusicStudioComposition,
} from '../audio/musicEngine';
import {
  AUDIO_TRACK_ORDER,
  createDefaultAudioMixerConfig,
  renderAudioMasterMix,
} from '../audio/audioMixer';
import { createDefaultEffectsConfig, evaluateEffectsAtTime } from './effectsEngine';
import {
  EL_ULTIMO_GOLPE_DURATION_SEC,
  EL_ULTIMO_GOLPE_SCENES,
  EL_ULTIMO_GOLPE_SLOW_MO_WINDOWS,
  EL_ULTIMO_GOLPE_VFX_EVENTS,
  bakeElUltimoGolpePhysics,
  createBrunoProfile,
  createDefaultElUltimoGolpeProject,
  createMateoProfile,
  createOriginalElUltimoGolpeProject,
  evaluateElUltimoGolpeFrame,
  exportElUltimoGolpeAnimaBundle,
  getCastProportions,
  resolveCastCharacterProfile,
} from './elUltimoGolpe/elUltimoGolpeProduction';
import { buildStaticResourceCatalog } from '../workspaces/resourceCatalogIndex';

function assertFiniteNumber(value: number, label: string) {
  assert.equal(Number.isFinite(value), true, `${label} must be finite, got ${value}`);
}

test('World Physics 1.0: gravity drop, floor contact, restitution, impulse and deterministic baking', () => {
  assert.ok(WORLD_PHYSICS_DYNAMIC_PROPS.length >= 6, 'Expected at least 6 dynamic physics props');

  const engine = new WorldPhysicsEngine({ gravityY: -9.81 });
  engine.addBody({
    id: 'crate_drop',
    label: 'Caja prueba',
    propType: 'crate_wood',
    shape: 'box',
    halfExtents: [0.3, 0.3, 0.3],
    mass: 10,
    materialId: 'wood_crate',
    initialPosition: [0, 2.0, 0],
    initialRotation: [0, 0, 0],
  });
  engine.addBody({
    id: 'crate_target',
    label: 'Caja objetivo',
    propType: 'crate_wood',
    shape: 'box',
    halfExtents: [0.3, 0.3, 0.3],
    mass: 8,
    materialId: 'wood_crate',
    initialPosition: [0.75, 0.3, 0],
    initialRotation: [0, 0, 0],
  });

  // Step 1.5s so crate_drop lands on floor (y = halfHeight = 0.3)
  for (let i = 0; i < 90; i++) engine.step(1 / 60);
  const snapAfterDrop = engine.getSnapshot();
  const landed = snapAfterDrop.bodies.crate_drop;
  assert.ok(landed, 'crate_drop state should exist');
  assert.ok(
    landed.position[1] >= 0.28 && landed.position[1] <= 0.36,
    `crate should settle on floor, y=${landed.position[1]}`
  );

  // Apply horizontal impulse towards crate_target and verify knock collision
  engine.applyImpulse('crate_drop', [48, 4, 0], [0, 0.12, 0]);
  for (let i = 0; i < 60; i++) engine.step(1 / 60);
  const targetAfter = engine.getSnapshot().bodies.crate_target;
  assert.ok(targetAfter, 'crate_target state should exist');
  assert.ok(
    targetAfter.position[0] > 0.88,
    `crate_target should be pushed by collision, x=${targetAfter.position[0]}`
  );

  // Deterministic timeline baking + scrubbing interpolation
  const baked = bakeWorldPhysicsTimeline({
    bodies: [
      {
        id: 'box_a',
        label: 'Caja A',
        propType: 'crate_small',
        shape: 'box',
        halfExtents: [0.25, 0.25, 0.25],
        mass: 6,
        materialId: 'wood_crate',
        initialPosition: [0, 1.5, 0],
        initialRotation: [0, 0, 0],
      },
    ],
    impulses: [{ id: 'imp-1', timeSec: 1.0, bodyId: 'box_a', impulse: [26, 8, 0] }],
    durationSec: 2.5,
    sampleRateHz: 30,
  });
  const s0 = sampleBakedWorldPhysics(baked, 0);
  const sMid = sampleBakedWorldPhysics(baked, 1.35);
  assert.ok(s0.box_a.position[1] > 1.4);
  assert.ok(
    sMid.box_a.position[0] > 0.3,
    `impulse should displace baked body, x=${sMid.box_a.position[0]}`
  );

  // Controlled body fall stays grounded and smooth
  const fallMid = evaluateControlledBodyFall({ progress: 0.35, standingHipY: 0.92, floorPelvisY: 0.22 });
  const fallEnd = evaluateControlledBodyFall({ progress: 1.0, standingHipY: 0.92, floorPelvisY: 0.22 });
  assertFiniteNumber(fallMid.pelvisY, 'fallMid.pelvisY');
  assert.ok(fallEnd.pelvisY < fallMid.pelvisY, 'body should descend to floor by end of fall');
});

test('Combat Engine 1.0: all 16 clips work cleanly across Mateo, Bruno, Elena, Daniel and Pedro', () => {
  assert.equal(COMBAT_ACTION_CATALOG.length, 16, 'Expected 16 reusable combat/acting clips');

  const castIds = ['mateo', 'bruno', 'elena-adult-f', 'daniel', 'pedro'] as const;
  for (const castId of castIds) {
    const props = getCastProportions(castId);
    for (const clip of COMBAT_ACTION_CATALOG) {
      const f = evaluateCombatAction(clip.id, 0.5, 3.2, props, {
        mirrored: castId === 'bruno',
        fatigue: 0.25,
      });
      assertFiniteNumber(f.pelvisPos[1], `${castId}/${clip.id} pelvisY`);
      assertFiniteNumber(f.rootOffsetLocal[2], `${castId}/${clip.id} rootOffsetZ`);
      const kneeL = f.jointOverrides.kneeL?.[0] ?? 0;
      const kneeR = f.jointOverrides.kneeR?.[0] ?? 0;
      assertFiniteNumber(kneeL, `${castId}/${clip.id} kneeL`);
      assertFiniteNumber(kneeR, `${castId}/${clip.id} kneeR`);
      assert.ok(kneeL >= -0.05 && kneeR >= -0.05, 'knees must not hyper-extend backward');
    }
  }

  // Synchronized multi-actor combat exchange & blending
  const mateoProps = getCastProportions('mateo');
  const brunoProps = getCastProportions('bruno');
  const exchange = evaluateSynchronizedCombatExchange(
    {
      id: 'ex-1',
      label: 'Jab vs Esquiva',
      attackerAction: 'jab_rapido',
      defenderAction: 'esquiva_lateral',
      contactDistanceMeters: 1.15,
      defenderReactionLag: 0.1,
      anchorXZ: [0, 0],
      axisYawRad: 0,
    },
    0.55,
    30.0,
    mateoProps,
    brunoProps
  );
  assertFiniteNumber(exchange.contactWeight, 'exchange.contactWeight');
  assert.ok(exchange.attackerFrame && exchange.defenderFrame);

  const blended = blendCombatFrames(exchange.attackerFrame, exchange.defenderFrame, 0.5);
  assertFiniteNumber(blended.pelvisPos[1], 'blended.pelvisPos[1]');
});

test('Voice Engine 1.0: ES-MX syllabic synthesis, 5 permanent profiles, WAV encoding and visemes', async () => {
  assert.ok(BUILT_IN_VOICE_PROFILES.length >= 5, 'Expected at least 5 built-in Spanish voice profiles');
  const tokens = tokenizeSpanishSyllables('¿Y si mejor vamos por unos tacos?');
  assert.ok(tokens.length >= 8, `Expected >= 8 syllabic tokens, got ${tokens.length}`);

  const synth = synthesizeSpanishFormantVoice({
    id: 'test-dlg-1',
    characterId: 'mateo',
    profileId: 'voice-mateo',
    text: 'Todavía estás a tiempo de irte.',
    engine: 'formant_es_mx',
    emotion: 'calma',
    speed: 1.0,
    pitchShiftSemitones: 0,
    volume: 1.0,
  });
  assert.equal(synth.sampleRate, VOICE_SAMPLE_RATE);
  assert.ok(synth.pcm !== null, 'Synthesized PCM must be non-null');
  assert.ok(synth.pcm.length > VOICE_SAMPLE_RATE * 0.5, 'Synthesized PCM should be > 0.5s');
  assert.ok(
    synth.lipSyncMethod === 'phoneme_alignment' || synth.lipSyncMethod === 'syllable_alignment',
    `Expected phoneme or syllable alignment, got ${synth.lipSyncMethod}`
  );
  assert.ok(synth.visemeCues.length > 0, 'Viseme timeline should be populated');

  let maxAbs = 0;
  for (let i = 0; i < synth.pcm.length; i++) {
    const a = Math.abs(synth.pcm[i]);
    if (a > maxAbs) maxAbs = a;
  }
  assert.ok(
    maxAbs > 0.05 && maxAbs <= 1.05,
    `Synthesized voice peak should be audible & bounded, got ${maxAbs}`
  );

  const sampledViseme = sampleVoiceVisemeAt(synth.visemeCues, synth.durationSec * 0.4);
  assertFiniteNumber(sampledViseme.strength, 'sampledViseme.strength');

  // Imported-audio amplitude envelope viseme fallback
  const ampVisemes = buildAmplitudeVisemeCues(synth.pcm, synth.sampleRate);
  assert.ok(ampVisemes.length > 0, 'Amplitude visemes should extract non-empty cues');

  // Valid RIFF/WAVE header
  const wavBlob = encodePcmToWavBlob([synth.pcm], synth.sampleRate);
  const headerBuf = new Uint8Array(await wavBlob.arrayBuffer());
  const riff = String.fromCharCode(headerBuf[0], headerBuf[1], headerBuf[2], headerBuf[3]);
  const wave = String.fromCharCode(headerBuf[8], headerBuf[9], headerBuf[10], headerBuf[11]);
  assert.equal(riff, 'RIFF');
  assert.equal(wave, 'WAVE');
});

test('Sound Engine 1.0, Music Engine 1.0 (7 phases + abrupt silence) and Audio Mixer 1.0 (7 tracks)', () => {
  assert.ok(SOUND_EFFECT_CATALOG.length >= 17, 'Expected at least 17 reusable SFX generators');
  for (const sfx of SOUND_EFFECT_CATALOG) {
    const pcm = synthesizeSoundEffect({ id: sfx.id, sampleRate: 24000, intensity: 0.9, variantSeed: 42 });
    assert.ok(pcm.length > 100, `SFX ${sfx.id} must produce PCM samples`);
    let peak = 0;
    for (let i = 0; i < pcm.length; i++) {
      assertFiniteNumber(pcm[i], `SFX ${sfx.id}[${i}]`);
      peak = Math.max(peak, Math.abs(pcm[i]));
    }
    assert.ok(peak > 0.01, `SFX ${sfx.id} peak should be > 0.01, got ${peak}`);
  }

  // Music Engine 7 phases: verify abrupt silence between 81.2s and 94.5s, and comedic tacos finale 94.5-102s
  assert.equal(DEFAULT_EL_ULTIMO_GOLPE_MUSIC_PLAN.length, 7);
  const sampleRate = 12000;
  const music = renderCinematicMusicTrack({
    durationSec: EL_ULTIMO_GOLPE_DURATION_SEC,
    sampleRate,
    sections: DEFAULT_EL_ULTIMO_GOLPE_MUSIC_PLAN,
  });
  let silencePeak = 0;
  for (let i = Math.floor(82.5 * sampleRate); i < Math.floor(93.5 * sampleRate); i++) {
    silencePeak = Math.max(silencePeak, Math.abs(music.left[i]), Math.abs(music.right[i]));
  }
  assert.ok(silencePeak < 0.005, `Dramatic silence 82.5-93.5s should be silent, got ${silencePeak}`);

  let tacosPeak = 0;
  for (let i = Math.floor(95.5 * sampleRate); i < Math.floor(101.0 * sampleRate); i++) {
    tacosPeak = Math.max(tacosPeak, Math.abs(music.left[i]), Math.abs(music.right[i]));
  }
  assert.ok(tacosPeak > 0.05, `Lighthearted tacos finale music should be audible, got ${tacosPeak}`);

  // Audio Mixer 1.0: 7 tracks + auto-ducking + peak limiter
  assert.equal(AUDIO_TRACK_ORDER.length, 7);
  const mixerConfig = createDefaultAudioMixerConfig();
  const tone = new Float32Array(sampleRate * 2);
  const voice = new Float32Array(sampleRate * 1);
  for (let i = 0; i < tone.length; i++) tone[i] = Math.sin((2 * Math.PI * 220 * i) / sampleRate) * 0.6;
  for (let i = 0; i < voice.length; i++) voice[i] = Math.sin((2 * Math.PI * 160 * i) / sampleRate) * 0.8;

  const mixed = renderAudioMasterMix({
    durationSec: 2,
    sampleRate,
    config: mixerConfig,
    clips: [
      { id: 'm1', trackId: 'musica', startSec: 0, left: tone, right: tone, gain: 1 },
      { id: 'v1', trackId: 'dialogos', startSec: 0.5, mono: voice, gain: 1 },
    ],
  });
  assert.ok(
    mixed.peakLevel > 0.1 && mixed.peakLevel <= 0.99,
    `Limiter should cap master peak <= 0.99, got ${mixed.peakLevel}`
  );
  assert.ok(mixed.wavBlob.size > 44);
});

test('Production 01/01 «El último golpe»: 5 scenes, jacket continuity, cast swap, VFX, and ANIMA v2 export', () => {
  const project = createDefaultElUltimoGolpeProject();
  assert.equal(EL_ULTIMO_GOLPE_DURATION_SEC, 102);
  assert.equal(EL_ULTIMO_GOLPE_SCENES.length, 5);
  assert.equal(project.dialogues.length, 15, 'All 15 scripted dialogue lines should be present');

  const physics = bakeElUltimoGolpePhysics(project.physicsGravityY);
  const propsA = getCastProportions(project.castA);
  const propsB = getCastProportions(project.castB);

  const keyTimes = [2, 13.0, 14.0, 28, 51, 56, 78.8, 86, 92, 99.6, 101.8];
  for (const t of keyTimes) {
    const frame = evaluateElUltimoGolpeFrame({
      project,
      timeSec: t,
      propsA,
      propsB,
      bakedPhysics: physics,
      visemeMap: {},
    });
    assertFiniteNumber(frame.camera.position[0], `t=${t} camera.position[0]`);
    assertFiniteNumber(frame.camera.position[1], `t=${t} camera.position[1]`);
    assertFiniteNumber(frame.actorA.worldPos[0], `t=${t} actorA.worldPos[0]`);
    assertFiniteNumber(frame.actorB.worldPos[0], `t=${t} actorB.worldPos[0]`);
    assert.ok(frame.fadeToBlackAlpha >= 0 && frame.fadeToBlackAlpha <= 1);
  }

  // Jacket continuity: worn before 13.4s, folded on crate between 13.4s and 99.1s, picked up after 99.1s
  const beforeJacket = evaluateElUltimoGolpeFrame({
    project,
    timeSec: 6.0,
    propsA,
    propsB,
    bakedPhysics: physics,
    visemeMap: {},
  });
  const jacketOnCrate = evaluateElUltimoGolpeFrame({
    project,
    timeSec: 28.0,
    propsA,
    propsB,
    bakedPhysics: physics,
    visemeMap: {},
  });
  const jacketPickedUp = evaluateElUltimoGolpeFrame({
    project,
    timeSec: 99.8,
    propsA,
    propsB,
    bakedPhysics: physics,
    visemeMap: {},
  });
  assert.equal(beforeJacket.foldedJacketOnCrateVisible, false);
  assert.equal(jacketOnCrate.foldedJacketOnCrateVisible, true);
  assert.equal(jacketPickedUp.foldedJacketOnCrateVisible, false);

  // Slow-motion window active at t=78.8s
  const fxState = evaluateEffectsAtTime({
    timeSec: 78.8,
    config: createDefaultEffectsConfig(),
    events: EL_ULTIMO_GOLPE_VFX_EVENTS,
    slowMoWindows: EL_ULTIMO_GOLPE_SLOW_MO_WINDOWS,
  });
  assert.ok(
    fxState.activeTimeScale < 0.6 && fxState.isSlowMotion,
    `Expected selective slow-motion at 78.8s, got activeTimeScale=${fxState.activeTimeScale}`
  );

  // Cast swap compatibility (Mateo, Bruno, Elena, Daniel, Pedro)
  const mateo = createMateoProfile(false);
  const bruno = createBrunoProfile();
  const elena = resolveCastCharacterProfile('elena-adult-f', { jacketRemoved: false });
  const daniel = resolveCastCharacterProfile('daniel', { jacketRemoved: false });
  assert.equal(mateo.identity.name, 'Mateo');
  assert.equal(bruno.identity.name, 'Bruno');
  assert.ok(elena.identity.id && daniel.identity.id);

  // ANIMA v2 portable bundle includes honest disclaimer
  const animaBundle = exportElUltimoGolpeAnimaBundle(project);
  assert.equal(animaBundle.format, 'anima-3d-studio-production-bundle');
  assert.equal(typeof animaBundle.compatibilityNotice, 'string');

  // Resource catalog includes permanent «El último golpe» items + Revision 01 / Original v1.0 / Music Studio
  const catalog = buildStaticResourceCatalog();
  assert.ok(catalog.some((i) => i.id === 'human:mateo_ultimo_golpe'));
  assert.ok(catalog.some((i) => i.id === 'human:bruno_ultimo_golpe'));
  assert.ok(catalog.some((i) => i.id === 'scenario:almacen_industrial_ultimo_golpe'));
  assert.ok(catalog.some((i) => i.id === 'anim:combat_jab_rapido'));
  assert.ok(catalog.some((i) => i.id === 'voice:profile_voice-mateo'));
  assert.ok(catalog.some((i) => i.id === 'voice:pronunciation_lab_1_1'));
  assert.ok(catalog.some((i) => i.id === 'cinema:ultimo_golpe_rev01'));
  assert.ok(catalog.some((i) => i.id === 'cinema:ultimo_golpe_original_v1'));
  assert.ok(catalog.some((i) => i.id === 'music:instrument_piano'));
});

test('Voice Engine 1.1: ES-LA G2P rules, Pronunciation Lab 6 categories, 5 test sentences, and v1.1 vs v1.0 A/B', () => {
  assert.equal(PRONUNCIATION_LAB_CATEGORIES.length, 6, 'Pronunciation Lab must have 6 categories');

  const requiredSentences = [
    'Hola, ¿cómo estás?',
    'El perro corre por la calle',
    'Mañana vamos a comer',
    'Todavía estás a tiempo de irte',
    '¿Y si mejor vamos por unos tacos?',
  ];

  for (const sentence of requiredSentences) {
    assert.ok(
      PRONUNCIATION_LAB_PRESETS.some((p) => p.text === sentence),
      `Pronunciation Lab presets must include exact test sentence: ${sentence}`
    );

    const g2p = textToSpanishPhonemes(sentence);
    assert.ok(g2p.length >= 6, `G2P must extract Spanish phonemes for "${sentence}"`);
    const ipa = formatPhonemesAsIpa(g2p);
    assert.ok(ipa.startsWith('/') && ipa.endsWith('/'), `IPA should be wrapped in slashes, got ${ipa}`);

    const v11 = synthesizeSpanishFormantVoice({
      id: `v11-${sentence.slice(0, 8)}`,
      characterId: 'mateo',
      profileId: 'voice-mateo',
      text: sentence,
      engine: 'formant_es_mx',
      emotion: 'calma',
      speed: 1.0,
      pitchShiftSemitones: 0,
      volume: 1.0,
    });
    const v10 = synthesizeSpanishFormantVoice({
      id: `v10-${sentence.slice(0, 8)}`,
      characterId: 'mateo',
      profileId: 'voice-mateo',
      text: sentence,
      engine: 'formant_es_mx_v1',
      emotion: 'calma',
      speed: 1.0,
      pitchShiftSemitones: 0,
      volume: 1.0,
    });
    assert.ok(v11.pcm && v11.pcm.length > 4000, 'v1.1 PCM should be audible');
    assert.ok(v10.pcm && v10.pcm.length > 4000, 'legacy v1.0 PCM should be preserved for comparison');
    assert.ok(v11.visemeCues.length > 0);
    for (let i = 0; i < Math.min(2000, v11.pcm.length); i += 17) {
      assertFiniteNumber(v11.pcm[i], `v11.pcm[${i}]`);
    }
  }

  // Specific ES-LA G2P checks: palatal /ʝ/ in "calle", trill /r/ in "perro corre", nasal palatal /ɲ/ in "mañana"
  const calle = textToSpanishPhonemes('El perro corre por la calle');
  assert.ok(calle.some((p) => p.symbol === 'ʝ'), 'Spanish "ll" in "calle" should map to palatal /ʝ/');
  assert.ok(calle.some((p) => p.symbol === 'r'), 'Spanish "rr" in "perro/corre" should map to trill /r/');
  const manana = textToSpanishPhonemes('Mañana vamos a comer');
  assert.ok(manana.some((p) => p.symbol === 'ɲ'), 'Spanish "ñ" in "mañana" should map to nasal palatal /ɲ/');
});

test('Music Engine 1.1 (9 instruments + Music Studio + v1.0 legacy) and Sound Engine 1.1 organic variations', () => {
  assert.ok(MUSIC_INSTRUMENT_CATALOG.length >= 9, 'Music Engine 1.1+ must expose at least 9 virtual instruments');

  const comp = createDefaultMusicComposition('accion_cinematografica');
  comp.durationSec = 4;
  const renderedStudio = renderMusicStudioComposition(comp, 12000);
  assert.equal(renderedStudio.left.length, renderedStudio.right.length);
  assert.ok(renderedStudio.left.length === 48000);
  let peakL = 0;
  let stereoDiff = 0;
  for (let i = 0; i < renderedStudio.left.length; i += 4) {
    assertFiniteNumber(renderedStudio.left[i], 'studio.left');
    assertFiniteNumber(renderedStudio.right[i], 'studio.right');
    peakL = Math.max(peakL, Math.abs(renderedStudio.left[i]));
    stereoDiff = Math.max(stereoDiff, Math.abs(renderedStudio.left[i] - renderedStudio.right[i]));
  }
  assert.ok(peakL > 0.05, `Music Studio render should be audible, got peak ${peakL}`);
  assert.ok(stereoDiff > 0.002, 'Stereo reverb & panning should create genuine L/R separation');

  // Legacy v1.0 score preserved
  const v1Score = renderCinematicMusicTrackV1({
    durationSec: 6,
    sampleRate: 8000,
    sections: DEFAULT_EL_ULTIMO_GOLPE_MUSIC_PLAN.slice(0, 1),
  });
  assert.equal(v1Score.left.length, 48000);

  // Sound Engine 1.1 seeded organic micro-variation produces distinct buffers
  const hitA = synthesizeSoundEffect({ id: 'impacto_estilizado', sampleRate: 16000, variantSeed: 11 });
  const hitB = synthesizeSoundEffect({ id: 'impacto_estilizado', sampleRate: 16000, variantSeed: 97 });
  let maxDiff = 0;
  for (let i = 0; i < Math.min(hitA.length, hitB.length); i++) {
    maxDiff = Math.max(maxDiff, Math.abs(hitA[i] - hitB[i]));
  }
  assert.ok(maxDiff > 0.01, `Seeded organic variations should differ, got maxDiff=${maxDiff}`);
});

test('Production 01 Revision 01 vs Original v1.0 historical preservation and smooth beat cross-fades', () => {
  const rev01 = createDefaultElUltimoGolpeProject();
  const origV1 = createOriginalElUltimoGolpeProject();
  assert.equal(rev01.productionRevision, 'revision_01');
  assert.equal(origV1.productionRevision, 'original_v1');
  assert.equal(origV1.dialogues[0]?.engine, 'formant_es_mx_v1');
  assert.equal(rev01.dialogues[0]?.engine, 'formant_es_mx');

  const physics = bakeElUltimoGolpePhysics(rev01.physicsGravityY);
  const propsA = getCastProportions(rev01.castA);
  const propsB = getCastProportions(rev01.castB);

  // Check smooth beat cross-fade continuity across major scene boundaries (24s, 48s, 84s)
  for (const boundary of [24.0, 48.0, 84.0]) {
    const before = evaluateElUltimoGolpeFrame({
      project: rev01,
      timeSec: boundary - 0.02,
      propsA,
      propsB,
      bakedPhysics: physics,
      visemeMap: {},
    });
    const after = evaluateElUltimoGolpeFrame({
      project: rev01,
      timeSec: boundary + 0.02,
      propsA,
      propsB,
      bakedPhysics: physics,
      visemeMap: {},
    });
    const dx = Math.abs(after.actorA.worldPos[0] - before.actorA.worldPos[0]);
    const dy = Math.abs(after.actorA.frame.pelvisPos[1] - before.actorA.frame.pelvisPos[1]);
    assert.ok(dx < 0.18, `Actor A X should blend smoothly across t=${boundary}s, got dx=${dx}`);
    assert.ok(dy < 0.14, `Actor A pelvisY should blend smoothly across t=${boundary}s, got dy=${dy}`);
  }
});

