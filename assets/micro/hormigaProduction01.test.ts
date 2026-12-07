import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HORMIGA_PROD_DANIEL_HEIGHT_M,
  HORMIGA_PROD_DURATION_SEC,
  HORMIGA_PROD_FPS,
  HORMIGA_PROD_NARRATION_CUES,
  HORMIGA_PROD_SHOTS,
  HORMIGA_PROD_TOTAL_FRAMES,
  buildHormigaProductionProjectJson,
  buildHormigaSubtitleAss,
  buildHormigaSubtitleProject,
  buildHormigaSubtitleSrt,
  evaluateHormigaProductionFrame,
} from './hormigaProduction01';
import { ANIMA_SUBTITLE_SCHEMA_VERSION } from '../../src/subtitles/types';

test('Hormiga Production 01 defines 10 scenes and 44 contiguous shots covering exact master audio duration', () => {
  assert.equal(HORMIGA_PROD_DANIEL_HEIGHT_M, 0.005);
  assert.equal(HORMIGA_PROD_FPS, 30);
  assert.equal(HORMIGA_PROD_TOTAL_FRAMES, 3337);
  assert.ok(HORMIGA_PROD_SHOTS.length >= 36 && HORMIGA_PROD_SHOTS.length <= 45);
  assert.equal(HORMIGA_PROD_SHOTS.length, 44);

  const scenes = new Set(HORMIGA_PROD_SHOTS.map((s) => s.sceneNumber));
  assert.equal(scenes.size, 10);
  for (let sc = 1; sc <= 10; sc += 1) {
    assert.ok(scenes.has(sc), `Scene ${sc} must be present`);
  }

  assert.equal(HORMIGA_PROD_SHOTS[0].startSec, 0);
  for (let i = 0; i < HORMIGA_PROD_SHOTS.length; i += 1) {
    const shot = HORMIGA_PROD_SHOTS[i];
    assert.equal(shot.shotNumber, i + 1);
    assert.ok(shot.endSec > shot.startSec, `Shot ${shot.shotNumber} must have positive duration`);
    if (i > 0) {
      const prev = HORMIGA_PROD_SHOTS[i - 1];
      assert.ok(
        Math.abs(shot.startSec - prev.endSec) < 0.002,
        `Shot ${shot.shotNumber} start (${shot.startSec}) must be contiguous with prev end (${prev.endSec})`
      );
    }
  }
  const last = HORMIGA_PROD_SHOTS[HORMIGA_PROD_SHOTS.length - 1];
  assert.ok(Math.abs(last.endSec - HORMIGA_PROD_DURATION_SEC) < 0.01);
});

test('Evaluator produces finite coordinates, constant 5 mm scale, realistic arthropod lengths, and clean cut to black', () => {
  for (let i = 0; i <= 150; i += 1) {
    const t = (i / 150) * HORMIGA_PROD_DURATION_SEC;
    const ev = evaluateHormigaProductionFrame(t);
    for (const v of [...ev.cameraPos, ...ev.cameraTarget, ...ev.danielPos, ...ev.arthropodPos]) {
      assert.ok(Number.isFinite(v), `Non-finite vector value at t=${t}`);
    }
    assert.ok(Number.isFinite(ev.cameraFov) && ev.cameraFov >= 20 && ev.cameraFov <= 72);
    if (ev.danielEyeOpen !== null) {
      assert.ok(ev.danielEyeOpen >= 0 && ev.danielEyeOpen <= 1);
    }
    if (ev.shot.arthropod.visible) {
      const len = ev.shot.arthropod.physicalLengthMeters;
      if (ev.shot.arthropod.species === 'hormiga') {
        assert.ok(len >= 0.006 && len <= 0.011);
      }
      if (ev.shot.arthropod.species === 'arana_domestica') {
        assert.ok(len >= 0.012 && len <= 0.02);
      }
    }
  }

  // Shot 01 eyelid opening progression
  const startEv = evaluateHormigaProductionFrame(0.05);
  const openEv = evaluateHormigaProductionFrame(1.6);
  assert.ok(startEv.danielEyeOpen !== null && openEv.danielEyeOpen !== null);
  assert.ok(startEv.danielEyeOpen < openEv.danielEyeOpen);

  // Scene 08 spider hidden while silk traps hand; Scene 10 spider visible and hard blackout at 111.15s
  const trapEv = evaluateHormigaProductionFrame(84.5);
  assert.equal(trapEv.shot.daniel.handStuckToSilk, true);
  assert.equal(trapEv.shot.arthropod.visible, false);

  const finaleEv = evaluateHormigaProductionFrame(109.5);
  assert.equal(finaleEv.shot.arthropod.visible, true);
  assert.equal(finaleEv.shot.arthropod.species, 'arana_domestica');
  assert.equal(finaleEv.blackoutOpacity, 0);

  const endCutEv = evaluateHormigaProductionFrame(111.15);
  assert.equal(endCutEv.blackoutOpacity, 1);
});

test('Subtitles (SRT, ASS, ANIMA Project JSON) and production project JSON validate cleanly', () => {
  assert.equal(HORMIGA_PROD_NARRATION_CUES.length, 26);

  const srt = buildHormigaSubtitleSrt();
  const srtNorm = srt.toLowerCase().replace(/\s+/g, ' ');
  assert.ok(srt.includes('00:00:00,') && srt.includes(' --> '));
  assert.ok(srtNorm.includes('cinco milímetros'));
  assert.ok(srtNorm.includes('tensión superficial'));

  const ass = buildHormigaSubtitleAss();
  assert.ok(ass.includes('PlayResX: 720'));
  assert.ok(ass.includes('PlayResY: 1280'));
  assert.ok(ass.includes('Style: Intro'));
  assert.ok(ass.includes('Style: Science'));
  assert.ok(ass.includes('Style: SpiderTrap'));
  assert.ok(ass.toLowerCase().includes('cinco milímetros'));
  assert.ok(ass.toLowerCase().includes('resistencia del aire'));
  assert.ok(ass.toLowerCase().includes('adhesión'));

  const subProj = buildHormigaSubtitleProject();
  assert.equal(subProj.schemaVersion, ANIMA_SUBTITLE_SCHEMA_VERSION);
  assert.equal(subProj.captions.length, 26);
  assert.equal(subProj.aspectRatio, '9:16');
  assert.equal(subProj.resolutionWidth, 720);
  assert.equal(subProj.resolutionHeight, 1280);

  const prodJson = buildHormigaProductionProjectJson();
  assert.equal(prodJson.sceneCount, 10);
  assert.equal(prodJson.shotCount, 44);
  assert.equal(prodJson.continuity.heightMeters, 0.005);
  assert.equal(prodJson.masterAudio.danielSpokenDialogue, false);
});
