import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  VIDEO_STAGES,
  VIDEO_MOTION_PRESETS,
  applyCameraMotionPreset,
  computeSafeFrameRect,
  createDefaultVideoProject,
  createStarterSequence,
  evaluateTimelineAtTime,
  formatTimecode,
  getShotTimeRange,
  getTotalTimelineDuration,
  getVideoOutputDimensions,
  loadVideoProject,
  parseVideoProjectJson,
  saveVideoProject,
  serializeVideoProject,
  type VideoStorageLike,
} from './videoTimeline';
import { selectSupportedVideoMimeType } from './videoRecorder';

function createMemoryStorage(): VideoStorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe('Estudio de Video — Línea de tiempo y exportación', () => {
  it('computes exact 16:9 and 9:16 output dimensions and safe-frame rects across mobile & desktop', () => {
    assert.deepEqual(getVideoOutputDimensions('16:9', '720p'), { width: 1280, height: 720 });
    assert.deepEqual(getVideoOutputDimensions('16:9', '1080p'), { width: 1920, height: 1080 });
    assert.deepEqual(getVideoOutputDimensions('9:16', '720p'), { width: 720, height: 1280 });
    assert.deepEqual(getVideoOutputDimensions('9:16', '1080p'), { width: 1080, height: 1920 });

    // iPhone portrait (390x844) framing 16:9 horizontal -> full width, centered vertically
    const iphoneLandscapeGuide = computeSafeFrameRect(390, 844, '16:9');
    assert.equal(iphoneLandscapeGuide.x, 0);
    assert.equal(iphoneLandscapeGuide.width, 390);
    assert.ok(Math.abs(iphoneLandscapeGuide.width / iphoneLandscapeGuide.height - 16 / 9) < 0.02);

    // Desktop widescreen (1440x900) framing 9:16 vertical -> full height, centered horizontally
    const desktopPortraitGuide = computeSafeFrameRect(1440, 900, '9:16');
    assert.equal(desktopPortraitGuide.y, 0);
    assert.equal(desktopPortraitGuide.height, 900);
    assert.ok(Math.abs(desktopPortraitGuide.width / desktopPortraitGuide.height - 9 / 16) < 0.02);
  });

  it('evaluates multi-shot timeline camera interpolation, black fade transitions, and synced audio offset', () => {
    const project = createDefaultVideoProject('casa');
    project.audio.audioOffsetSec = 1.5;
    const total = getTotalTimelineDuration(project.shots);
    assert.ok(total > 8, 'Starter Casa sequence should span multiple shots');

    const t0 = evaluateTimelineAtTime(project, 0);
    assert.equal(t0.shotIndex, 0);
    assert.equal(t0.fadeToBlackAlpha, 0);
    assert.equal(t0.audioTimeSec, null, 'Audio must remain silent before audioOffsetSec');

    // Shot 1 in Casa uses 'fundido': right before boundary should fade toward black
    const shot0Range = getShotTimeRange(project.shots, 0);
    const nearFade = evaluateTimelineAtTime(project, shot0Range.endSec - 0.05);
    assert.ok(nearFade.fadeToBlackAlpha > 0.7, `Expected fade alpha > 0.7, got ${nearFade.fadeToBlackAlpha}`);
    assert.ok(nearFade.audioTimeSec !== null && nearFade.audioTimeSec > 0);

    // Midpoint of shot 2 should interpolate camera cleanly between start & end
    const shot1Range = getShotTimeRange(project.shots, 1);
    const midShot1 = evaluateTimelineAtTime(project, (shot1Range.startSec + shot1Range.endSec) / 2);
    assert.equal(midShot1.shotIndex, 1);
    assert.equal(midShot1.pedroExpression, project.shots[1].pedroExpression);
    assert.equal(midShot1.companionAction, project.shots[1].companionAction);
    assert.equal(midShot1.fadeToBlackAlpha, 0);
  });

  it('generates valid starter sequences for all 4 stages and applies all 6 camera motion presets', () => {
    for (const stage of VIDEO_STAGES) {
      const shots = createStarterSequence(stage.id, [1.2, 1.54, -0.4]);
      assert.ok(shots.length >= 2, `Stage ${stage.id} should have at least 2 starter shots`);
      for (const shot of shots) {
        assert.ok(shot.durationSec >= 1 && shot.durationSec <= 12);
        for (const preset of VIDEO_MOTION_PRESETS) {
          const endCam = applyCameraMotionPreset(shot.startCamera, preset.id, [1.2, 1.54, -0.4]);
          for (const n of [...endCam.position, ...endCam.target, endCam.fov]) {
            assert.ok(Number.isFinite(n), `Non-finite camera value for preset ${preset.id}`);
          }
        }
      }
    }
  });

  it('persists video projects via localStorage and validates JSON script import/export', () => {
    const storage = createMemoryStorage();
    const proj = createDefaultVideoProject('ultimo_tren');
    proj.aspectRatio = '9:16';
    proj.resolution = '1080p';
    proj.audio.audioOffsetSec = 0.8;

    assert.equal(saveVideoProject(proj, storage), true);
    const loaded = loadVideoProject(storage);
    assert.deepEqual(loaded, proj);

    const json = serializeVideoProject(proj);
    const reparsed = parseVideoProjectJson(json);
    assert.equal(reparsed.ok, true);
    if (reparsed.ok) {
      assert.deepEqual(reparsed.project, proj);
    }

    assert.equal(parseVideoProjectJson('{bad json').ok, false);
    assert.equal(parseVideoProjectJson(JSON.stringify({ format: 'wrong', schemaVersion: 1 })).ok, false);
    assert.equal(formatTimecode(65.4), '01:05.4');
  });

  it('selects native MP4 when supported and falls back cleanly to WebM', () => {
    const safariCodec = selectSupportedVideoMimeType((mime) => mime.startsWith('video/mp4'));
    assert.equal(safariCodec?.extension, 'mp4');

    const chromeWebm = selectSupportedVideoMimeType((mime) => mime.includes('vp9'));
    assert.equal(chromeWebm?.extension, 'webm');
  });
});
