import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_PHRASE_DURATION_SEC,
  createInitialJawSmootherState,
  encodeMonoPcmToWav,
  extractAudioEnvelope,
  generateDemoSpeechSamples,
  sampleAudioEnvelopeAtTime,
  stepAudioLipSync,
} from './pedroAudioLipSync';

test('demo speech WAV contains clear voiced syllables, silent pauses, and silent ending tail', () => {
  const sampleRate = 22050;
  const samples = generateDemoSpeechSamples(sampleRate);
  const track = extractAudioEnvelope(samples, sampleRate);

  assert.ok(Math.abs(track.durationSec - DEMO_PHRASE_DURATION_SEC) < 0.02);

  // During voiced syllable "frus-TRAN-te" (~1.95 s), amplitude is strongly active
  const voiced = sampleAudioEnvelopeAtTime(track, 1.95);
  assert.ok(voiced.amplitude > 0.65, `Expected voiced amplitude > 0.65, got ${voiced.amplitude}`);

  // During deliberate silent pause #1 (~1.12 s), amplitude is strictly 0
  const pause1 = sampleAudioEnvelopeAtTime(track, 1.12);
  assert.equal(pause1.amplitude, 0);

  // During deliberate silent pause #2 (~2.56 s), amplitude is strictly 0
  const pause2 = sampleAudioEnvelopeAtTime(track, 2.56);
  assert.equal(pause2.amplitude, 0);

  // During ending tail (~4.25 s), amplitude is strictly 0 so mouth closes before clip end
  const tail = sampleAudioEnvelopeAtTime(track, 4.25);
  assert.equal(tail.amplitude, 0);

  // Verify valid RIFF/WAVE header encoding
  const wav = encodeMonoPcmToWav(samples, sampleRate);
  const view = new DataView(wav);
  const riff = String.fromCharCode(
    view.getUint8(0),
    view.getUint8(1),
    view.getUint8(2),
    view.getUint8(3)
  );
  const wave = String.fromCharCode(
    view.getUint8(8),
    view.getUint8(9),
    view.getUint8(10),
    view.getUint8(11)
  );
  assert.equal(riff, 'RIFF');
  assert.equal(wave, 'WAVE');
  assert.equal(wav.byteLength, 44 + samples.length * 2);
});

test('stepAudioLipSync opens smoothly on speech, closes to 0 in pauses and on pause/end, and respects scrub + intensity', () => {
  const sampleRate = 22050;
  const track = extractAudioEnvelope(generateDemoSpeechSamples(sampleRate), sampleRate);

  // 1. Scrub directly to voiced syllable at 1.95 s and run 12 frames (200 ms)
  let smoother = createInitialJawSmootherState();
  let lastSample = { jawOpen: 0, lipStretch: 0, lipRound: 0, active: false };
  for (let i = 0; i < 12; i++) {
    const res = stepAudioLipSync(smoother, track, 1.95, true, 1.0, 1 / 60);
    smoother = res.state;
    lastSample = res.sample;
  }
  assert.ok(lastSample.jawOpen > 0.6, `Expected open jaw during speech, got ${lastSample.jawOpen}`);
  assert.equal(lastSample.active, true);

  // 2. Scrub to silent pause at 1.12 s -> mouth returns smoothly to exact 0
  for (let i = 0; i < 35; i++) {
    const res = stepAudioLipSync(smoother, track, 1.12, true, 1.0, 1 / 60);
    smoother = res.state;
    lastSample = res.sample;
  }
  assert.equal(lastSample.jawOpen, 0, 'Mouth must settle cleanly to 0 during silent pauses');

  // 3. Open mouth again on voiced syllable with intensity 0.5 vs 1.2
  let lowInt = createInitialJawSmootherState();
  let highInt = createInitialJawSmootherState();
  for (let i = 0; i < 18; i++) {
    lowInt = stepAudioLipSync(lowInt, track, 1.95, true, 0.45, 1 / 60).state;
    highInt = stepAudioLipSync(highInt, track, 1.95, true, 1.25, 1 / 60).state;
  }
  assert.ok(highInt.jawOpen > lowInt.jawOpen + 0.3);

  // 4. Pause playback while mouth is open -> returns smoothly to 0 and marks active = false once closed
  let paused = highInt;
  let pausedActive = true;
  for (let i = 0; i < 40; i++) {
    const res = stepAudioLipSync(paused, track, 1.95, false, 1.0, 1 / 60);
    paused = res.state;
    pausedActive = res.sample.active;
  }
  assert.equal(paused.jawOpen, 0);
  assert.equal(pausedActive, false);
});
