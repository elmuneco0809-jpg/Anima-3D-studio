import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FACIAL_EXPRESSION_ORDER,
  FACIAL_EXPRESSION_PRESETS,
  MOUTH_VISEME_ORDER,
  MOUTH_VISEME_PRESETS,
  composeFacialState,
  createDefaultManualOverrides,
  createNeutralFacialState,
  dampFacialState,
  isFacialStateSettled,
} from './pedroFaceRig';

test('all 4 requested expressions and 4 manual mouth visemes are defined with distinct shapes', () => {
  assert.deepEqual(FACIAL_EXPRESSION_ORDER, ['neutral', 'sonrisa', 'duda', 'preocupacion']);
  assert.deepEqual(MOUTH_VISEME_ORDER, ['closed_mpb', 'open_a', 'wide_ei', 'round_ou']);

  // Sonrisa amable smiles higher than neutral; Preocupación turns corners down and tilts inner brows up
  assert.ok(
    FACIAL_EXPRESSION_PRESETS.sonrisa.state.smile > FACIAL_EXPRESSION_PRESETS.neutral.state.smile
  );
  assert.ok(FACIAL_EXPRESSION_PRESETS.preocupacion.state.smile < -0.4);
  assert.ok(FACIAL_EXPRESSION_PRESETS.preocupacion.state.browTiltL < -0.5);

  // Duda has clear asymmetrical brows (one raised, one lowered)
  const duda = FACIAL_EXPRESSION_PRESETS.duda.state;
  assert.ok(duda.browRaiseL > 0.5 && duda.browRaiseR < 0);

  // Visemes have unmistakable distinct mouth parameters
  assert.equal(MOUTH_VISEME_PRESETS.closed_mpb.mouth.jawOpen, 0);
  assert.ok(MOUTH_VISEME_PRESETS.open_a.mouth.jawOpen > 0.8);
  assert.ok(MOUTH_VISEME_PRESETS.wide_ei.mouth.lipStretch > 0.7);
  assert.ok(MOUTH_VISEME_PRESETS.round_ou.mouth.lipRound > 0.8);
  assert.ok(MOUTH_VISEME_PRESETS.round_ou.mouth.lipStretch < -0.6);
});

test('composeFacialState merges expression + live audio jaw while keeping brows & smile editable mid-speech', () => {
  const overrides = createDefaultManualOverrides();

  const speakingWorried = composeFacialState(
    'preocupacion',
    overrides,
    { jawOpen: 0.72, lipStretch: 0.08, lipRound: 0.12, active: true },
    0
  );
  assert.equal(speakingWorried.jawOpen, 0.72);
  assert.ok(speakingWorried.browTiltL < -0.5, 'Worried brows stay active while speaking');
  assert.ok(speakingWorried.smile < -0.4, 'Empathetic mouth corners stay active while speaking');

  // Switching to Sonrisa amable mid-speech keeps audio jaw driving while changing brows & smile
  const speakingSmiling = composeFacialState(
    'sonrisa',
    overrides,
    { jawOpen: 0.72, lipStretch: 0.08, lipRound: 0.12, active: true },
    0
  );
  assert.equal(speakingSmiling.jawOpen, 0.72);
  assert.ok(speakingSmiling.smile > 0.8);

  // During an audio silent pause (jawOpen = 0, active = true), mouth closes cleanly to rest
  const silentPause = composeFacialState(
    'sonrisa',
    overrides,
    { jawOpen: 0, lipStretch: 0, lipRound: 0, active: true },
    0
  );
  assert.equal(silentPause.jawOpen, 0);
});

test('dampFacialState smoothly transitions between expressions without overshooting or snapping', () => {
  let current = createNeutralFacialState();
  const target = FACIAL_EXPRESSION_PRESETS.preocupacion.state;

  const step1 = dampFacialState(current, target, 0.05);
  assert.ok(step1.smile < current.smile && step1.smile > target.smile);
  assert.ok(step1.browTiltL < current.browTiltL && step1.browTiltL > target.browTiltL);

  current = step1;
  for (let i = 0; i < 60; i++) {
    current = dampFacialState(current, target, 1 / 60);
  }
  assert.equal(isFacialStateSettled(current, target), true);
});
