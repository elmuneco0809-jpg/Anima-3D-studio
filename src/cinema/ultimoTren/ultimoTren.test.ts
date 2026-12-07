import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStylizedHumanProportions,
  createDanielProfile,
  createElenaProfile,
} from '../../humanStudio/humanPresets';
import {
  createRealisticLipGeometry,
  createStylizedHeadGeometry,
} from '../../humanStudio/humanGeometry';
import { evaluateBiomechanicalLocomotion } from '../../humanStudio/humanAnimationEngine';
import { buildStylizedHumanRig } from '../../humanStudio/StylizedHumanBuilder';
import {
  ULTIMO_TREN_ACTS,
  ULTIMO_TREN_DURATION_SEC,
  ULTIMO_TREN_HANDOFF_SEC,
  ULTIMO_TREN_SIGNAL_GREEN_SEC,
  buildUltimoTrenSrt,
  createDefaultUltimoTrenProject,
  evaluateUltimoTrenScene,
  renderUltimoTrenMasterAudio,
} from './ultimoTrenTimeline';

test('Realistic Low-Poly Humans: adult proportions (~7.4 heads), sculpted head/lips, and biomechanical wrist follow-through', () => {
  const elena = createElenaProfile();
  const daniel = createDanielProfile();

  const elenaProps = computeStylizedHumanProportions(elena);
  const danielProps = computeStylizedHumanProportions(daniel);

  const elenaHeadRatio = elenaProps.totalHeight / elenaProps.headH;
  const danielHeadRatio = danielProps.totalHeight / danielProps.headH;

  assert.ok(
    // HP2.2 (decisión del usuario): semirrealista ≈6.7 cabezas (antes caricatura ≈5.6).
    elenaHeadRatio >= 6.2 && elenaHeadRatio <= 7.4,
    `Elena head-to-height ratio should match semirealistic proportions (~6.7), got ${elenaHeadRatio.toFixed(2)}`
  );
  assert.ok(
    danielHeadRatio >= 6.2 && danielHeadRatio <= 7.4,
    `Daniel head-to-height ratio should match semirealistic proportions (~6.7), got ${danielHeadRatio.toFixed(2)}`
  );
  assert.ok(
    danielProps.shoulderHalfW > danielProps.headW * 0.72,
    'Daniel shoulders should be cleanly proportioned vs stylized head width'
  );
  assert.ok(
    elenaProps.shoulderHalfW > elenaProps.headW * 0.65,
    'Elena shoulders should be cleanly proportioned vs stylized head width'
  );

  // Sculpted low-poly craniofacial & lip geometry sanity (all vertices finite, non-empty)
  const headGeo = createStylizedHeadGeometry(
    elenaProps.headW * 0.5,
    elenaProps.headH * 0.5,
    elenaProps.headD * 0.5,
    elena.face,
    true,
    1
  );
  const headPos = headGeo.getAttribute('position');
  assert.ok(headPos && headPos.count > 120, 'Head geometry must have sculpted craniofacial vertices');
  for (let i = 0; i < headPos.count; i++) {
    assert.ok(
      Number.isFinite(headPos.getX(i)) &&
        Number.isFinite(headPos.getY(i)) &&
        Number.isFinite(headPos.getZ(i)),
      'Head vertex coordinates must be finite'
    );
  }
  headGeo.dispose();

  const upperLipGeo = createRealisticLipGeometry(0.036, 0.011, true);
  assert.ok(upperLipGeo.getAttribute('position').count > 20, 'Realistic lip geometry must be non-empty');
  upperLipGeo.dispose();

  // Biomechanical gait wrist follow-through + thoracic-pelvic phase lag
  const gait = evaluateBiomechanicalLocomotion({
    mode: 'caminar_normal',
    timeSec: 0.42,
    props: danielProps,
    speedMul: 1.0,
    strideScale: 1.0,
    armSwing: 1.0,
    fatigue: 0,
    locomotionWeight: 1.0,
    armsWeight: 1.0,
    torsoWeight: 1.0,
    seedOffset: 0,
  });
  assert.ok(Array.isArray(gait.wristL) && gait.wristL.length === 3, 'Gait should emit wristL follow-through');
  assert.ok(Array.isArray(gait.wristR) && gait.wristR.length === 3, 'Gait should emit wristR follow-through');
  assert.ok(
    Number.isFinite(gait.wristL![0]) && Number.isFinite(gait.chestRot[1]),
    'Biomechanical gait angles must be finite'
  );

  // Full rig builds cleanly and attaches Socket_HandR
  const rig = buildStylizedHumanRig(daniel, { lod: 1, castShadow: false, outline: false });
  assert.ok(rig.sockets.hand_r, 'Human rig must expose hand_r socket');
  assert.equal(rig.sockets.hand_r.name, 'Socket_HandR');
  rig.dispose();
});

test('Último Tren a las 00:04: 60s master audio compiles with 8 dialogues, ZERO overlaps, and valid WAV', () => {
  const project = createDefaultUltimoTrenProject();
  assert.equal(project.durationSec, ULTIMO_TREN_DURATION_SEC);
  assert.equal(project.dialogueScript.turns.length, 8);
  assert.equal(ULTIMO_TREN_ACTS.length, 4);

  const rendered = renderUltimoTrenMasterAudio(project);
  assert.equal(rendered.turns.length, 8);
  const accidentalOverlaps = rendered.schedulePlan.overlaps.filter((o) => !o.intentional);
  assert.equal(
    accidentalOverlaps.length,
    0,
    'Dialogue Engine 2.1 must guarantee ZERO accidental overlaps'
  );
  assert.ok(
    rendered.validation.canExport,
    `Production validation must pass: ${rendered.validation.summary}`
  );
  assert.ok(
    Math.abs(rendered.effectiveDurationSec - ULTIMO_TREN_DURATION_SEC) <= 2.5,
    `Episode should remain ~60s, got ${rendered.effectiveDurationSec.toFixed(2)}s`
  );

  // Verify finite non-clipping stereo audio
  const { left, right, wavBlob } = rendered.masterMix;
  assert.ok(left.length > 0 && left.length === right.length);
  assert.ok(wavBlob.size > 44_000, 'Master WAV must contain real stereo PCM');
  let maxPeak = 0;
  for (let i = 0; i < left.length; i += 64) {
    assert.ok(Number.isFinite(left[i]) && Number.isFinite(right[i]));
    maxPeak = Math.max(maxPeak, Math.abs(left[i]!), Math.abs(right[i]!));
  }
  assert.ok(maxPeak > 0.05 && maxPeak <= 1.0, `Audio must be audible and not clip, peak=${maxPeak.toFixed(3)}`);

  // SRT export sanity
  const srt = buildUltimoTrenSrt(rendered.subtitleCues);
  assert.ok(srt.includes('Elena:') && srt.includes('Daniel:'), 'SRT should contain both speakers');
});

test('Último Tren a las 00:04: deterministic 60s choreography, IK briefcase transfer, signal & Express Train arrival', () => {
  const project = createDefaultUltimoTrenProject();
  const elenaProps = computeStylizedHumanProportions(createElenaProfile());
  const danielProps = computeStylizedHumanProportions(createDanielProfile());

  // Act I (t=6.0s): Daniel walking toward Elena with briefcase in right hand
  const fAct1 = evaluateUltimoTrenScene({ timeSec: 6.0, project, elenaProps, danielProps });
  assert.equal(fAct1.daniel.isWalking, true);
  assert.equal(fAct1.briefcaseAttachment, 'daniel_hand_r');
  assert.equal(fAct1.signalGreen, false);

  // Act II Handoff (t=31.5s -> 32.5s): 2-bone IK active on BOTH arms & briefcase transfers ownership
  const fBeforeHandoff = evaluateUltimoTrenScene({
    timeSec: ULTIMO_TREN_HANDOFF_SEC - 0.4,
    project,
    elenaProps,
    danielProps,
  });
  const fAfterHandoff = evaluateUltimoTrenScene({
    timeSec: ULTIMO_TREN_HANDOFF_SEC + 0.4,
    project,
    elenaProps,
    danielProps,
  });
  assert.ok(fBeforeHandoff.elena.frame.rightArmIK !== null, 'Elena rightArmIK active during handoff');
  assert.ok(fBeforeHandoff.daniel.frame.rightArmIK !== null, 'Daniel rightArmIK active during handoff');
  assert.equal(fBeforeHandoff.briefcaseAttachment, 'daniel_hand_r');
  assert.equal(fAfterHandoff.briefcaseAttachment, 'elena_hand_r');

  // Act III Signal (t=39.0s): Railway signal flips to green
  const fSignal = evaluateUltimoTrenScene({
    timeSec: ULTIMO_TREN_SIGNAL_GREEN_SEC + 1.0,
    project,
    elenaProps,
    danielProps,
  });
  assert.equal(fSignal.signalGreen, true);

  // Act IV Express Train Arrival (t=51.0s & 58.8s): train sweeps into station, doors open, Elena walks to board, title card fades in
  const fArrival = evaluateUltimoTrenScene({ timeSec: 51.0, project, elenaProps, danielProps });
  const fEnding = evaluateUltimoTrenScene({ timeSec: 58.8, project, elenaProps, danielProps });
  assert.ok(fArrival.train.xPos > -45 && fArrival.train.headlightIntensity > 0.5, 'Express Train arrives with bright headlights');
  assert.ok(fEnding.train.xPos > fArrival.train.xPos, 'Train advances into station stop');
  assert.ok(fEnding.train.doorsOpenWeight > 0.8, 'Carriage doors open at station stop');
  assert.equal(fEnding.elena.isWalking, true, 'Elena walks toward boarding carriage');
  assert.ok(fEnding.titleCardAlpha > 0.3, 'End title card appears cleanly');

  // Sample every 1.0s across full 60s for finite transforms & grounded y=0
  for (let s = 0; s <= ULTIMO_TREN_DURATION_SEC; s += 1.0) {
    const f = evaluateUltimoTrenScene({ timeSec: s, project, elenaProps, danielProps });
    assert.equal(f.elena.worldPos[1], 0);
    assert.equal(f.daniel.worldPos[1], 0);
    assert.ok(f.camera.position.every(Number.isFinite));
    assert.ok(f.camera.target.every(Number.isFinite));
  }
});
