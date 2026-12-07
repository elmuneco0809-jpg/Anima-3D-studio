import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHARACTER_INTERACTIONS,
  DIRECTOR_CAMERA_PRESETS,
  FATIGUE_PRESETS,
  LIP_SYNC_MODE_LABELS,
  NARRATIVE_AUDIO_CHANNELS,
  NARRATIVE_EXPRESSIONS,
  NARRATIVE_GAZE_MODES,
  NARRATIVE_PROJECT_FORMAT,
  NARRATIVE_TRACKS,
  LA_CIUDAD_EP01_DURATION_SEC,
  LA_CIUDAD_EP01_ID,
  URBAN_ANIMATIONS,
  URBAN_ANIMATION_CATEGORIES,
  URBAN_NARRATIVE_DEMOS,
  appendSceneToProject,
  buildLaCiudadEp01Srt,
  buildSpanishVisemeCuesFromText,
  createDefaultAlteredPerception,
  createFatigueProfileFromPercent,
  createFatigueProfileFromPreset,
  createLaCiudadEp01Project,
  createUrbanNarrativeDemoProject,
  duplicateTimelineClip,
  evaluateAlteredPerception,
  evaluateCharacterInteraction,
  evaluateDialogueForCharacterAtTime,
  evaluateNarrativeFacialState,
  evaluateNarrativeGaze,
  evaluateNarrativeTimelineAtTime,
  evaluateUrbanAnimationPose,
  extractAmplitudeEnvelope20Hz,
  getDirectorCameraPreset,
  getNarrativeProjectDuration,
  parseNarrativeProjectJson,
  serializeNarrativeProject,
  solveArmContactIK,
  synthesizeDemoDialogueWav,
  updateTimelineClipTiming,
} from './index';
import {
  buildFfmpegConversionHint,
  clearExportCheckpoint,
  getNarrativeOutputDimensions,
  loadExportCheckpoint,
  saveExportCheckpoint,
} from '../video/narrativeExporter';

describe('Human Performance, Dialogue, Cinematography & Narrative Timeline Engine', () => {
  it('supports 17 blendable expressions, micro-expressions, 8 gaze modes, and 0-100% fatigue (5 non-hour-bound presets, 12+ params)', () => {
    assert.equal(NARRATIVE_EXPRESSIONS.length, 17);
    assert.equal(NARRATIVE_GAZE_MODES.length, 8);
    assert.equal(FATIGUE_PRESETS.length, 5);

    for (const preset of FATIGUE_PRESETS) {
      // Non-hour-bound check: labels should be physiological states, not "48h/72h"
      assert.doesNotMatch(preset.label, /\b\d+\s*h\b/i);
      const profile = createFatigueProfileFromPreset(preset.id);
      assert.ok(Object.keys(profile).length >= 13, 'Fatigue profile must expose level + 12 granular params');
    }

    const rested = createFatigueProfileFromPercent(0);
    const exhausted = createFatigueProfileFromPercent(95);
    assert.ok(exhausted.eyelidDroop > rested.eyelidDroop);
    assert.ok(exhausted.darkCircles > rested.darkCircles);
    assert.ok(exhausted.postureSlump > rested.postureSlump);
    assert.ok(exhausted.blinkRate > rested.blinkRate);
    assert.ok(exhausted.movementSpeed < rested.movementSpeed);

    const gaze = evaluateNarrativeGaze({
      mode: 'mirar_otro_personaje',
      actorPos: [0, 0, 0],
      actorYaw: 0,
      targetWorldPos: [1.2, 1.5, 1.5],
      timeSec: 1.2,
      attentionDrift: exhausted.attentionDrift,
    });
    assert.ok(Math.abs(gaze.headYaw) > 0.05);
    assert.ok(Math.abs(gaze.eyeX) > 0.02);

    const facial = evaluateNarrativeFacialState({
      expressions: [
        { expression: 'preocupacion', weight: 0.85 },
        { expression: 'agotamiento', weight: 0.5 },
      ],
      fatigue: exhausted,
      gaze,
      timeSec: 2.3,
    });
    assert.ok(facial.eyeOpenL < 0.75, `Expected droopy eyelids under severe fatigue, got eyeOpenL=${facial.eyeOpenL}`);
    assert.ok(Number.isFinite(facial.browRaiseL));
  });

  it('evaluates all 45 urban animations across 4 categories without NaNs', () => {
    assert.equal(URBAN_ANIMATION_CATEGORIES.length, 4);
    assert.equal(URBAN_ANIMATIONS.length, 45);
    const byCategory = new Map<string, number>();
    for (const anim of URBAN_ANIMATIONS) {
      byCategory.set(anim.category, (byCategory.get(anim.category) ?? 0) + 1);
      const pose = evaluateUrbanAnimationPose({
        actionId: anim.id,
        timeSec: 1.35,
        fatigue: createFatigueProfileFromPercent(55),
      });
      assert.ok(Number.isFinite(pose.spinePitch), `${anim.id} spinePitch finite`);
      assert.ok(Number.isFinite(pose.headPitch), `${anim.id} headPitch finite`);
      assert.ok(Number.isFinite(pose.rightArm.pitch), `${anim.id} rightArm.pitch finite`);
      assert.ok(Number.isFinite(pose.leftArm.elbowFlex), `${anim.id} leftArm.elbowFlex finite`);
    }
    assert.equal(byCategory.get('domesticas'), 14);
    assert.equal(byCategory.get('agotamiento'), 12);
    assert.equal(byCategory.get('emocionales'), 11);
    assert.equal(byCategory.get('medicas'), 8);
  });

  it('evaluates all 16 synchronized 2-character interactions and achieves physical hand contact via 2-bone arm IK', () => {
    assert.equal(CHARACTER_INTERACTIONS.length, 16);

    const ik = solveArmContactIK({
      shoulderWorld: [0, 1.35, 0],
      targetWorld: [0.12, 1.28, 0.42],
      actorYaw: 0,
      side: 'right',
      upperArmLen: 0.3,
      forearmLen: 0.28,
    });
    assert.ok(Number.isFinite(ik.angles.pitch));
    assert.ok(Number.isFinite(ik.angles.elbowFlex));
    assert.ok(ik.distanceErrorMeters < 0.03, `Expected hand within 3cm of target, got ${ik.distanceErrorMeters}`);

    const fatigueA = createFatigueProfileFromPercent(60);
    const fatigueB = createFatigueProfileFromPercent(70);
    for (const interaction of CHARACTER_INTERACTIONS) {
      const res = evaluateCharacterInteraction({
        config: {
          interactionId: interaction.id,
          initiatorId: 'daniel',
          receiverId: 'elena-adult-f',
          anchorPosition: [0, 0, 0],
          anchorYaw: 0,
        },
        timeSec: 1.2,
        initiatorFatigue: fatigueA,
        receiverFatigue: fatigueB,
      });
      assert.ok(Number.isFinite(res.initiatorPose.rightArm.pitch));
      assert.ok(Number.isFinite(res.receiverPose.spinePitch));
      assert.ok(Number.isFinite(res.ikErrorMeters));
    }
  });

  it('handles 6 audio tracks, explicit visemas_fonemas vs amplitud_aproximada lip-sync, and synthesizes valid RIFF WAV', () => {
    assert.equal(NARRATIVE_AUDIO_CHANNELS.length, 6);
    assert.ok(LIP_SYNC_MODE_LABELS.visemas_fonemas.label.toLowerCase().includes('visema'));
    assert.ok(LIP_SYNC_MODE_LABELS.amplitud_aproximada.label.toLowerCase().includes('amplitud'));
    assert.ok(LIP_SYNC_MODE_LABELS.amplitud_aproximada.accuracyNotice.includes('No equivale'));

    const cues = buildSpanishVisemeCuesFromText('¿Otra vez despierto, Daniel?', 0, 2.5);
    assert.ok(cues.length >= 6);

    const wavBytes = synthesizeDemoDialogueWav({
      visemeCues: cues,
      durationSec: 2.5,
      basePitchHz: 142,
    });
    assert.ok(wavBytes.length > 44);
    assert.equal(String.fromCharCode(...wavBytes.slice(0, 4)), 'RIFF');
    assert.equal(String.fromCharCode(...wavBytes.slice(8, 12)), 'WAVE');

    const envelope = extractAmplitudeEnvelope20Hz(new Float32Array([0, 0.5, -0.5, 0.25]), 40);
    assert.ok(envelope.length >= 1);

    const evalViseme = evaluateDialogueForCharacterAtTime(
      [
        {
          id: 'clip-1',
          channel: 'dialogo_1',
          characterId: 'elena-adult-f',
          interlocutorId: 'daniel',
          startSec: 0,
          durationSec: 2.5,
          text: '¿Otra vez despierto?',
          emotion: 'preocupacion',
          lipSyncMode: 'visemas_fonemas',
          visemeCues: cues,
          amplitudeEnvelope20Hz: envelope,
          intensity: 1,
        },
      ],
      'elena-adult-f',
      0.8
    );
    assert.equal(evalViseme.isSpeaking, true);
    assert.equal(evalViseme.lipSyncMode, 'visemas_fonemas');

    const evalListener = evaluateDialogueForCharacterAtTime(
      [
        {
          id: 'clip-1',
          channel: 'dialogo_1',
          characterId: 'elena-adult-f',
          interlocutorId: 'daniel',
          startSec: 0,
          durationSec: 2.5,
          text: '¿Otra vez despierto?',
          emotion: 'preocupacion',
          lipSyncMode: 'amplitud_aproximada',
          visemeCues: [],
          amplitudeEnvelope20Hz: envelope,
          intensity: 1,
        },
      ],
      'daniel',
      0.8
    );
    assert.equal(evalListener.isListening, true);
    assert.equal(evalListener.isSpeaking, false);
    assert.equal(evalListener.listenerReactionExpression, 'preocupacion');
  });

  it('defines 17 director cameras and strictly scopes altered perception to subjective POV cameras', () => {
    assert.equal(DIRECTOR_CAMERA_PRESETS.length, 17);
    assert.equal(getDirectorCameraPreset('camara_subjetiva_pov').isSubjectivePov, true);
    assert.equal(getDirectorCameraPreset('plano_general').isSubjectivePov, false);

    const perception = {
      ...createDefaultAlteredPerception(),
      enabled: true,
      onlyOnSubjectivePov: true,
      blur: 0.7,
      doubleVision: 0.6,
      ambiguousSilhouette: true,
      shiftingObjects: true,
    };

    const objectiveEval = evaluateAlteredPerception(perception, false, 3.0);
    assert.equal(objectiveEval.active, false);
    assert.equal(objectiveEval.blurPx, 0);
    assert.equal(objectiveEval.showAmbiguousSilhouette, false);
    assert.equal(objectiveEval.objectShiftMeters, 0);

    const povEval = evaluateAlteredPerception(perception, true, 3.0);
    assert.equal(povEval.active, true);
    assert.ok(povEval.blurPx > 0);
    assert.equal(povEval.showAmbiguousSilhouette, true);
    assert.ok(Math.abs(povEval.objectShiftMeters) > 0);
  });

  it('builds all 5 mandatory demos (A-E), evaluates 15-track timeline deterministically, and supports CRUD + JSON round-trip', () => {
    assert.equal(NARRATIVE_TRACKS.length, 15);
    assert.equal(URBAN_NARRATIVE_DEMOS.length, 5);

    for (const demoMeta of URBAN_NARRATIVE_DEMOS) {
      const proj = createUrbanNarrativeDemoProject(demoMeta.id);
      assert.equal(proj.format, NARRATIVE_PROJECT_FORMAT);
      const totalDur = getNarrativeProjectDuration(proj);
      assert.ok(totalDur > 0);

      // Deterministic forward & backward seeking
      const sampleTime = totalDur * 0.45;
      const frameA = evaluateNarrativeTimelineAtTime(proj, sampleTime);
      const frameEnd = evaluateNarrativeTimelineAtTime(proj, totalDur * 0.95);
      const frameB = evaluateNarrativeTimelineAtTime(proj, sampleTime);
      assert.equal(frameA.scene.id, frameB.scene.id);
      assert.equal(frameA.cameraPos[0], frameB.cameraPos[0]);
      assert.equal(frameA.cameraTarget[1], frameB.cameraTarget[1]);
      assert.ok(frameEnd.scene.id.length > 0);
    }

    // Verify Demo D switches cleanly from POV (active illusion) to Objective External (zero illusion)
    const demoD = createUrbanNarrativeDemoProject('demo_d_algo_no_esta_bien');
    const povFrame = evaluateNarrativeTimelineAtTime(demoD, 2.0);
    const objFrame = evaluateNarrativeTimelineAtTime(demoD, 8.0);
    assert.equal(povFrame.isSubjectivePov, true);
    const povPerception = evaluateAlteredPerception(povFrame.scene.alteredPerception, povFrame.isSubjectivePov, 2.0);
    assert.equal(povPerception.active, true);
    assert.equal(povPerception.showAmbiguousSilhouette, true);

    assert.equal(objFrame.isSubjectivePov, false);
    const objPerception = evaluateAlteredPerception(objFrame.scene.alteredPerception, objFrame.isSubjectivePov, 8.0);
    assert.equal(objPerception.active, false);
    assert.equal(objPerception.showAmbiguousSilhouette, false);

    // Verify CRUD + JSON save/restore
    let edited = createUrbanNarrativeDemoProject('demo_a_tres_madrugada');
    const initialSceneCount = edited.scenes.length;
    const initialClipCount = edited.clips.length;
    edited = appendSceneToProject(edited, 'Nueva escena de prueba');
    assert.equal(edited.scenes.length, initialSceneCount + 1);

    const firstClip = edited.clips[0];
    if (firstClip) {
      edited = duplicateTimelineClip(edited, firstClip.id);
      assert.equal(edited.clips.length, initialClipCount + 1);
      edited = updateTimelineClipTiming(edited, firstClip.id, 0.5, 3.0);
      const updated = edited.clips.find((c) => c.id === firstClip.id);
      assert.equal(updated?.startSec, 0.5);
      assert.equal(updated?.durationSec, 3.0);
    }

    const json = serializeNarrativeProject(edited);
    const parsed = parseNarrativeProjectJson(json);
    assert.equal(parsed.project?.title, edited.title);
    assert.equal(parsed.project?.scenes.length, edited.scenes.length);
  });

  it('computes honest segmented video export dimensions, FFmpeg hint, and checkpoint persistence', () => {
    assert.deepEqual(getNarrativeOutputDimensions('16:9', '1080p'), { width: 1920, height: 1080 });
    assert.deepEqual(getNarrativeOutputDimensions('9:16', '1080p'), { width: 1080, height: 1920 });
    assert.deepEqual(getNarrativeOutputDimensions('16:9', '720p'), { width: 1280, height: 720 });
    assert.deepEqual(getNarrativeOutputDimensions('9:16', '720p'), { width: 720, height: 1280 });
    assert.ok(buildFfmpegConversionHint('escena_01.webm', 'webm', 24)?.includes('libx264'));
    assert.equal(buildFfmpegConversionHint('escena_01.mp4', 'mp4', 24), null);

    const mem = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
      removeItem: (k: string) => {
        mem.delete(k);
      },
    };
    saveExportCheckpoint(
      {
        projectId: 'p1',
        projectTitle: 'Prueba Narrativa',
        totalScenes: 2,
        completedSceneIndices: [0],
        updatedAt: '2026-11-30T00:00:00Z',
        aspectRatio: '16:9',
        resolution: '720p',
        fps: 24,
      },
      mockStorage
    );
    const loaded = loadExportCheckpoint(mockStorage);
    assert.equal(loaded?.projectId, 'p1');
    assert.deepEqual(loaded?.completedSceneIndices, [0]);
    clearExportCheckpoint(mockStorage);
    assert.equal(loadExportCheckpoint(mockStorage), null);
  });

  it('builds Episode 01 (La Ciudad Que Nunca Duerme) with 35 shots, 78.0s duration, exclusive lip-sync, and valid SRT', () => {
    const ep01 = createLaCiudadEp01Project();
    assert.equal(ep01.id, LA_CIUDAD_EP01_ID);
    assert.equal(ep01.aspectRatio, '9:16');
    assert.equal(ep01.fps, 30);
    assert.equal(ep01.scenes.length, 35);
    assert.equal(getNarrativeProjectDuration(ep01), LA_CIUDAD_EP01_DURATION_SEC);

    // Strictly contiguous timeline from 0.0 to 78.0s
    for (let i = 1; i < ep01.scenes.length; i++) {
      const prevEnd = Number((ep01.scenes[i - 1].startSec + ep01.scenes[i - 1].durationSec).toFixed(3));
      assert.ok(Math.abs(prevEnd - ep01.scenes[i].startSec) < 0.01, `Gap at scene ${i}`);
    }

    // Strict exclusive lip-sync check: when Daniel speaks (42.5s), Elena must NOT speak (and listens)
    const dAt425 = evaluateDialogueForCharacterAtTime(ep01.dialogues, 'daniel', 42.5);
    const eAt425 = evaluateDialogueForCharacterAtTime(ep01.dialogues, 'elena-adult-f', 42.5);
    assert.equal(dAt425.isSpeaking, true);
    assert.equal(eAt425.isSpeaking, false);
    assert.equal(eAt425.isListening, true);

    // When Elena speaks (54.0s), Daniel must NOT speak (and listens)
    const dAt540 = evaluateDialogueForCharacterAtTime(ep01.dialogues, 'daniel', 54.0);
    const eAt540 = evaluateDialogueForCharacterAtTime(ep01.dialogues, 'elena-adult-f', 54.0);
    assert.equal(eAt540.isSpeaking, true);
    assert.equal(dAt540.isSpeaking, false);
    assert.equal(dAt540.isListening, true);

    // Verify smartphone 03:17 detail shot and closing title card exist
    const phoneFrame = evaluateNarrativeTimelineAtTime(ep01, 47.4);
    assert.equal(phoneFrame.scene.phoneRaised, true);
    assert.equal(phoneFrame.scene.phoneDisplayText, '03:17');

    const titleFrame = evaluateNarrativeTimelineAtTime(ep01, 76.8);
    assert.equal(titleFrame.scene.titleCard?.line1, 'LA CIUDAD QUE NUNCA DUERME');

    // Valid SRT + JSON round-trip
    const srt = buildLaCiudadEp01Srt();
    assert.ok(srt.includes('00:00:00,000 --> 00:00:03,600'));
    assert.ok(srt.includes('Las tres y diecisiete.'));
    const parsed = parseNarrativeProjectJson(serializeNarrativeProject(ep01));
    assert.equal(parsed.project?.scenes.length, 35);
  });
});
