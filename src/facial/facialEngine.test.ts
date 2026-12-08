import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  FACIAL_GESTURE_ORDER,
  FACIAL_LAB_DEMOS,
  FACIAL_TRACK_META,
  UNIVERSAL_EXPRESSION_ORDER,
  UNIVERSAL_VISEME_CATALOG,
  UNIVERSAL_VISEME_ORDER,
  addFacialKeyframe,
  analyzeSpeechAudioPcm,
  applyUniversalFacialStateToPedro,
  arrayBufferToBase64,
  base64ToArrayBuffer,
  buildDemoPerformance,
  cloneFacialAnimationConfig,
  composeExpressionBlend,
  computeGazeToWorldTarget,
  createEmptyFacialAnimationConfig,
  createNeutralUniversalFacialState,
  deleteFacialKeyframe,
  duplicateFacialKeyframe,
  evaluateAcousticLipSyncAtTime,
  evaluateFacialGestureDelta,
  evaluateFacialPerformanceAtTime,
  generateSpanishTranscriptVisemes,
  generateSyntheticDemoSpeechWav,
  parseFacialAnimationConfigJson,
  serializeFacialAnimationConfig,
  updateFacialKeyframe,
} from './index';
import type { PedroFacialJoints } from '../character/pedroFaceRig';
import {
  createAnimaCharacter,
  createCharacterConfigFromTemplate,
  createCharacterFromConfig,
} from '../../assets/characters';

test('all 15 Spanish visemes exist with distinct articulatory shapes', () => {
  assert.equal(UNIVERSAL_VISEME_ORDER.length, 15);
  const silence = UNIVERSAL_VISEME_CATALOG.silencio.shape;
  const openA = UNIVERSAL_VISEME_CATALOG.A.shape;
  const roundO = UNIVERSAL_VISEME_CATALOG.O.shape;
  const closedMPB = UNIVERSAL_VISEME_CATALOG.MPB.shape;
  const dentalF = UNIVERSAL_VISEME_CATALOG.F.shape;
  const lingualL = UNIVERSAL_VISEME_CATALOG.L.shape;

  assert.equal(silence.jawOpen, 0);
  assert.ok(openA.jawOpen > 0.7, 'A should have wide jaw opening');
  assert.ok(roundO.lipRound > 0.7, 'O should have rounded lips');
  assert.ok(closedMPB.lipPress > 0.7 && closedMPB.jawOpen < 0.1, 'MPB should press lips closed');
  assert.ok(dentalF.upperLipLift > 0.2 && dentalF.lipPress > 0.4, 'F should tuck lower lip');
  assert.ok(lingualL.tongueHeight > 0.65, 'L should raise tongue tip');
});

test('all 20 emotional expressions scale smoothly, blend cleanly, and coexist with speech', () => {
  assert.equal(UNIVERSAL_EXPRESSION_ORDER.length, 20);
  const neutral = composeExpressionBlend('neutral', 1, 'neutral', 0);
  assert.equal(neutral.jawOpen, 0);

  const fullJoy = composeExpressionBlend('felicidad', 1, 'neutral', 0);
  const halfJoy = composeExpressionBlend('felicidad', 0.5, 'neutral', 0);
  assert.ok(fullJoy.smileL > 0.7 && fullJoy.smileR > 0.7);
  assert.ok(halfJoy.smileL < fullJoy.smileL && halfJoy.smileL > 0.25);

  // Dual blend: miedo + sorpresa should combine wide eyes and brow raise
  const fearSurprise = composeExpressionBlend('miedo', 1.0, 'sorpresa', 0.45);
  assert.ok(fearSurprise.eyeOpenL > 1.15);
  assert.ok(fearSurprise.browRaiseL > 0.6);

  // Coexistence: expression + viseme speech keeps anger brows while jaw/lips speak O
  const cfg = createEmptyFacialAnimationConfig('pedro', 'Coexist test');
  cfg.primaryExpression = 'enojo';
  cfg.expressionIntensity = 0.85;
  cfg.lipSyncMode = 'manual';
  cfg.keyframes = [
    {
      id: 'v1',
      track: 'visemas',
      timeSec: 0,
      durationSec: 0.6,
      curve: 'suave',
      viseme: 'O',
      weight: 1,
    },
  ];
  const evalRes = evaluateFacialPerformanceAtTime(cfg, 0.25);
  assert.ok(evalRes.state.browTiltL > 0.45 && evalRes.state.browRaiseL < -0.35, 'Anger furrowed brows should remain active during speech');
  assert.ok(evalRes.state.lipRound > 0.55, 'Viseme O lip rounding should remain active under anger');
  assert.ok(evalRes.state.jawOpen > 0.3, 'Viseme O jaw opening should remain active under anger');
});

test('all 14 procedural gestures evaluate with bounded values and ease-in/out', () => {
  assert.equal(FACIAL_GESTURE_ORDER.length, 14);
  for (const gestureId of FACIAL_GESTURE_ORDER) {
    const start = evaluateFacialGestureDelta(gestureId, 0, 1);
    const mid = evaluateFacialGestureDelta(gestureId, 0.5, 1);
    const end = evaluateFacialGestureDelta(gestureId, 1, 1);
    for (const sample of [start, mid, end]) {
      for (const value of Object.values(sample)) {
        if (typeof value === 'number') {
          assert.ok(Number.isFinite(value), `${gestureId} produced non-finite value`);
        }
      }
    }
    const midMagnitude = Object.values(mid).reduce(
      (acc, v) => acc + (typeof v === 'number' ? Math.abs(v) : 0),
      0
    );
    assert.ok(midMagnitude > 0.05, `Gesture ${gestureId} should animate visibly at midpoint`);
  }
});

test('Mode A acoustic analyzer separates silence, vowels, and sibilants deterministically', () => {
  const sampleRate = 16000;
  const durationSec = 1.5;
  const samples = new Float32Array(Math.floor(sampleRate * durationSec));

  // 0.0-0.5s: silence
  // 0.5-1.0s: vowel tone (350 Hz + 700 Hz)
  for (let i = Math.floor(0.5 * sampleRate); i < Math.floor(1.0 * sampleRate); i++) {
    const t = i / sampleRate;
    samples[i] = 0.55 * Math.sin(2 * Math.PI * 350 * t) + 0.3 * Math.sin(2 * Math.PI * 700 * t);
  }
  // 1.0-1.5s: high-frequency sibilant-like alternating noise (seeded deterministic)
  let seed = 1337;
  for (let i = Math.floor(1.0 * sampleRate); i < samples.length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const raw = (seed / 0xffffffff) * 2 - 1;
    const prev = i > 0 ? samples[i - 1] : 0;
    samples[i] = Math.max(-0.9, Math.min(0.9, (raw - prev * 0.65) * 0.5));
  }

  const track = analyzeSpeechAudioPcm(samples, sampleRate, 60, 64);
  assert.ok(track.rawEnergy.length > 50);
  assert.equal(track.waveformPeaks.length, 64);
  assert.ok(track.waveformPeaks[5] < 0.05, 'Silent section peaks should be near zero');
  assert.ok(track.waveformPeaks[32] > 0.3, 'Voiced section peaks should be strong');

  const silentEval = evaluateAcousticLipSyncAtTime(track, 0.2, {
    noiseGate: 0.08,
    sensitivity: 1.1,
    intensity: 1,
    responseSpeed: 1,
  });
  assert.equal(silentEval.active, false);
  assert.equal(silentEval.visemeHint, 'silencio');
  assert.equal(silentEval.shape.jawOpen, 0);

  const vowelEval = evaluateAcousticLipSyncAtTime(track, 0.75, {
    noiseGate: 0.06,
    sensitivity: 1.2,
    intensity: 1,
    responseSpeed: 1,
  });
  assert.equal(vowelEval.active, true);
  assert.ok(vowelEval.shape.jawOpen > 0.18, 'Vowel segment should open jaw');

  const sibilantEval = evaluateAcousticLipSyncAtTime(track, 1.25, {
    noiseGate: 0.06,
    sensitivity: 1.2,
    intensity: 1,
    responseSpeed: 1,
  });
  assert.equal(sibilantEval.active, true);
  assert.ok(
    sibilantEval.visemeHint === 'SZ' ||
      sibilantEval.visemeHint === 'F' ||
      sibilantEval.visemeHint === 'CH' ||
      sibilantEval.visemeHint === 'I',
    `Expected sibilant/high-freq viseme, got ${sibilantEval.visemeHint}`
  );
});

test('Mode B Spanish transcript maps ñ, ch, f, m/p/b, l, and vowels into ordered keyframes', () => {
  const kfs = generateSpanishTranscriptVisemes('Mañana choco feliz con luz', 4.0, 0.1);
  assert.ok(kfs.length >= 12);
  const visemes = new Set(kfs.map((k) => k.viseme));
  assert.ok(visemes.has('MPB'), 'Should map M');
  assert.ok(visemes.has('NY'), 'Should map Ñ');
  assert.ok(visemes.has('CH'), 'Should map CH');
  assert.ok(visemes.has('F'), 'Should map F');
  assert.ok(visemes.has('L'), 'Should map L');
  assert.ok(visemes.has('A') && visemes.has('O') && visemes.has('U'));
  for (let i = 1; i < kfs.length; i++) {
    assert.ok(kfs[i].timeSec >= kfs[i - 1].timeSec);
  }
  assert.equal(kfs[kfs.length - 1].viseme, 'silencio');
});

test('synthetic demo speech WAV encodes valid RIFF header and round-trips base64', () => {
  const segs = generateSpanishTranscriptVisemes('Hola mundo', 2.2, 0.1).map((k) => ({
    timeSec: k.timeSec,
    durationSec: k.durationSec,
    viseme: k.viseme,
  }));
  const demo = generateSyntheticDemoSpeechWav(segs, 2.4, { basePitchHz: 145 });
  const bytes = new Uint8Array(demo.wavBuffer);
  assert.ok(bytes.byteLength > 44);
  const header = String.fromCharCode(...bytes.slice(0, 4));
  const format = String.fromCharCode(...bytes.slice(8, 12));
  assert.equal(header, 'RIFF');
  assert.equal(format, 'WAVE');
  assert.ok(demo.analysis.waveformPeaks.length > 0);
  assert.ok(demo.analysis.durationSec >= 2.3);

  const b64 = arrayBufferToBase64(demo.wavBuffer);
  const decoded = new Uint8Array(base64ToArrayBuffer(b64));
  assert.equal(decoded.byteLength, bytes.byteLength);
  assert.equal(decoded[0], bytes[0]);
  assert.equal(decoded[decoded.length - 1], bytes[bytes.length - 1]);
});

test('11-track timeline CRUD, curve interpolation, and gaze target math work deterministically', () => {
  assert.equal(FACIAL_TRACK_META.length, 11);
  let cfg = createEmptyFacialAnimationConfig('pedro', 'Timeline test');
  cfg = addFacialKeyframe(cfg, {
    id: 'j1',
    track: 'mandibula',
    timeSec: 0,
    durationSec: 0.2,
    jawOpen: 0,
    curve: 'lineal',
  });
  cfg = addFacialKeyframe(cfg, {
    id: 'j2',
    track: 'mandibula',
    timeSec: 2,
    durationSec: 0.2,
    jawOpen: 1,
    curve: 'lineal',
  });
  const mid = evaluateFacialPerformanceAtTime(cfg, 1);
  assert.ok(Math.abs(mid.state.jawOpen - 0.5) < 0.08, `Expected ~0.5 jawOpen, got ${mid.state.jawOpen}`);

  cfg = updateFacialKeyframe(cfg, 'j2', { jawOpen: 0.6 });
  const midUpdated = evaluateFacialPerformanceAtTime(cfg, 1);
  assert.ok(Math.abs(midUpdated.state.jawOpen - 0.3) < 0.08);

  cfg = duplicateFacialKeyframe(cfg, 'j2').config;
  assert.equal(cfg.keyframes.length, 3);
  cfg = deleteFacialKeyframe(cfg, 'j2');
  assert.equal(cfg.keyframes.length, 2);

  // Gaze target math: target to character's left (+X when facing +Z) produces positive gazeX
  const gaze = computeGazeToWorldTarget([0, 1.5, 0], 0, [0.8, 1.7, 1.4], 0.5);
  assert.ok(gaze.gazeX > 0.25, 'Target to character left should steer gazeX positive');
  assert.ok(gaze.gazeY > 0.05, 'Higher target should steer gazeY positive');
  assert.ok(gaze.headYaw > 0.05, 'Head follow should rotate toward target');
});

test('all 5 built-in demos build cleanly and Demo 5 isolates Daniel & Elena tracks', () => {
  assert.equal(FACIAL_LAB_DEMOS.length, 5);
  for (const meta of FACIAL_LAB_DEMOS) {
    const built = buildDemoPerformance(meta.id, 'pedro');
    assert.ok(built.actors.length >= 1);
    for (const actor of built.actors) {
      const s = evaluateFacialPerformanceAtTime(actor, 1.0);
      assert.ok(Number.isFinite(s.state.jawOpen) && Number.isFinite(s.state.eyeOpenL));
    }
  }

  const duo = buildDemoPerformance('conversacion_dos_personajes', 'daniel');
  assert.equal(duo.actors.length, 2);
  assert.equal(duo.actors[0].characterId, 'daniel');
  assert.equal(duo.actors[1].characterId, 'elena-adult-f');
  assert.equal(duo.actors[0].gazeTarget.kind, 'personaje');
  assert.equal(duo.actors[0].gazeTarget.targetCharacterId, 'elena-adult-f');
  assert.equal(duo.actors[1].gazeTarget.kind, 'personaje');
  assert.equal(duo.actors[1].gazeTarget.targetCharacterId, 'daniel');
});

test('JSON persistence and portable base64 audio bundle round-trip with validation', () => {
  const cfg = cloneFacialAnimationConfig(buildDemoPerformance('conversacion_cotidiana', 'pedro').actors[0]);
  const sampleAudio = new Uint8Array([82, 73, 70, 70, 36, 0, 0, 0, 87, 65, 86, 69]);
  cfg.audioRef = {
    label: 'test.wav',
    durationSec: 2.0,
    offsetSec: 0,
    isSyntheticDemo: false,
    mimeType: 'audio/wav',
    embeddedBase64: arrayBufferToBase64(sampleAudio.buffer),
  };
  const json = serializeFacialAnimationConfig(cfg, { includeEmbeddedAudio: true });
  const parsed = parseFacialAnimationConfigJson(json);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.config.format, 'anima-facial-animation-config');
  assert.equal(parsed.config.schemaVersion, 1);
  assert.equal(parsed.config.characterId, cfg.characterId);
  assert.equal(parsed.config.keyframes.length, cfg.keyframes.length);
  assert.ok(parsed.config.audioRef?.embeddedBase64);
  const restored = new Uint8Array(base64ToArrayBuffer(parsed.config.audioRef.embeddedBase64));
  assert.deepEqual(Array.from(restored), Array.from(sampleAudio));
});

test('universal 3D facial rig articulates Pedro, Elena, Daniel, Leo, Rosa, and custom humans without NaN', () => {
  const openSurprise = createNeutralUniversalFacialState();
  openSurprise.jawOpen = 0.85;
  openSurprise.lipRound = 0.6;
  openSurprise.smileL = 0.5;
  openSurprise.smileR = -0.2;
  openSurprise.browRaiseL = 0.8;
  openSurprise.eyeOpenR = 0.1; // wink right
  openSurprise.gazeX = 0.6;
  openSurprise.tongueHeight = 0.7;
  openSurprise.tongueOut = 0.4;

  // 1. Pedro (headless PedroFacialJoints verification)
  const makeNode = (x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    return g;
  };
  const makeMesh = (x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), new THREE.MeshBasicMaterial());
    m.position.set(x, y, z);
    return m;
  };
  const pedroJoints: PedroFacialJoints = {
    eyeBallL: makeNode(0.036, 0.02, 0.088),
    eyeBallR: makeNode(-0.036, 0.02, 0.088),
    upperLidL: makeNode(0.036, 0.03, 0.092),
    lowerLidL: makeNode(0.036, 0.01, 0.092),
    upperLidR: makeNode(-0.036, 0.03, 0.092),
    lowerLidR: makeNode(-0.036, 0.01, 0.092),
    browL: makeNode(0.036, 0.05, 0.09),
    browR: makeNode(-0.036, 0.05, 0.09),
    upperLipRig: makeNode(0, -0.045, 0.095),
    mustacheAnchor: makeNode(0, -0.042, 0.097),
    jawPivot: makeNode(0, -0.055, 0.055),
    lowerLipRig: makeNode(0, -0.009, 0.039),
    mouthCornerL: makeNode(0.028, -0.055, 0.09),
    mouthCornerR: makeNode(-0.028, -0.055, 0.09),
    upperTeeth: makeNode(0, -0.048, 0.089),
    lowerTeeth: makeNode(0, -0.005, 0.034),
    tongueMesh: makeMesh(0, -0.008, 0.026),
    cheekL: makeMesh(0.05, -0.02, 0.08),
    cheekR: makeMesh(-0.05, -0.02, 0.08),
    mouthCavity: makeMesh(0, -0.055, 0.082),
    smileLine: makeMesh(0, -0.055, 0.096),
    baseTransforms: {
      browLPos: [0.036, 0.05, 0.09],
      browRPos: [-0.036, 0.05, 0.09],
      upperLipPos: [0, -0.045, 0.095],
      lowerLipPos: [0, -0.009, 0.039],
      cornerLPos: [0.028, -0.055, 0.09],
      cornerRPos: [-0.028, -0.055, 0.09],
      upperTeethPos: [0, -0.048, 0.089],
      cavityPos: [0, -0.055, 0.082],
      cheekLPos: [0.05, -0.02, 0.08],
      cheekRPos: [-0.05, -0.02, 0.08],
    },
  };
  applyUniversalFacialStateToPedro(pedroJoints, openSurprise);
  assert.ok(pedroJoints.jawPivot.rotation.x > 0.05, 'Pedro jaw must articulate when jawOpen > 0');
  assert.ok(pedroJoints.eyeBallL.rotation.y !== 0, 'Pedro eyeballs must track gazeX');
  applyUniversalFacialStateToPedro(pedroJoints, createNeutralUniversalFacialState());
  assert.ok(Math.abs(pedroJoints.jawPivot.rotation.x) < 0.02, 'Pedro jaw must return to neutral');

  // 2. Built-in ANIMA humans (Elena, Daniel, Leo, Rosa)
  for (const charId of ['elena-adult-f', 'daniel', 'leo', 'rosa'] as const) {
    const handle = createAnimaCharacter(charId);
    assert.ok(handle.setFacialState, `${charId} should expose setFacialState`);
    assert.ok(handle.getHeadWorldPosition, `${charId} should expose getHeadWorldPosition`);
    const jawObj = handle.group.getObjectByName('jaw_pivot');
    const tongueObj = handle.group.getObjectByName('tongue');
    const teethLower = handle.group.getObjectByName('lower_teeth_and_tongue');
    assert.ok(jawObj, `${charId} must have articulated jaw pivot`);
    assert.ok(tongueObj, `${charId} must have articulated tongue`);
    assert.ok(teethLower, `${charId} must have lower teeth arch`);

    handle.setFacialState(openSurprise);
    assert.ok(jawObj.rotation.x > 0.05, `${charId} jaw should rotate open`);
    assert.ok(Number.isFinite(tongueObj.position.z));
    handle.setFacialState(createNeutralUniversalFacialState());
    assert.ok(Math.abs(jawObj.rotation.x) < 0.05, `${charId} jaw should return near neutral`);
    handle.dispose();
  }

  // 3. Custom humans across templates (adult with beard/mustache, child, senior)
  for (const template of ['hombre_adulto', 'nino', 'adulto_mayor'] as const) {
    const config = createCharacterConfigFromTemplate(template);
    if (template === 'hombre_adulto') {
      config.face.beardStyle = 'completa';
      config.face.mustacheStyle = 'clasico';
    }
    const handle = createCharacterFromConfig(config);
    assert.ok(handle.setFacialState, `${template} custom human must expose setFacialState`);
    const jawObj = handle.group.getObjectByName('jaw_pivot');
    const mustacheAnchor = handle.group.getObjectByName('mustache_anchor');
    const beardAnchor = handle.group.getObjectByName('beard_anchor');
    assert.ok(jawObj && mustacheAnchor && beardAnchor);
    if (template === 'hombre_adulto') {
      // dic-08: la barba (con bigote) es una capa de la piel de la cara (humanBeardShell) que comparte los morphs de la
      // cara (jawOpen, visemas, sonrisa): sigue a la mandíbula y a la boca sin colgar de los anclajes.
      const beardShell = handle.group.getObjectByName('BeardShell') as THREE.Mesh | undefined;
      const faceMesh = handle.group.getObjectByName('HeadFaceMesh') as THREE.Mesh | undefined;
      assert.ok(beardShell && faceMesh, 'Full beard should build a skin-layer beard shell');
      assert.equal(beardShell.morphTargetInfluences, faceMesh.morphTargetInfluences, 'beard follows jaw/mouth morphs');
      assert.ok(beardShell.morphTargetDictionary && 'jawOpen' in beardShell.morphTargetDictionary);
    }
    handle.setFacialState(openSurprise);
    assert.ok(jawObj.rotation.x > 0.05, `${template} custom human jaw must open`);
    handle.setFacialState(createNeutralUniversalFacialState());
    handle.dispose();
  }
});
