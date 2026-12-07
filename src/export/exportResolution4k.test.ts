/**
 * INF3.0 (4K) — 4K UHD real: tamaños, preset y códecs con nivel adecuado a la resolución.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { getExportPresetById, getExportPresetForResolution, resolveExportDimensions } from './universalExportTypes';
import { videoCodecCandidates } from './universalExportEngine';
import { getVideoOutputDimensions } from '../video/videoTimeline';
import { getNarrativeOutputDimensions } from '../video/narrativeExporter';

test('2160p = 3840×2160 / 2160×3840 / 2160×2160; Video Studio y Narrativa usan la misma tabla', () => {
  assert.deepEqual(resolveExportDimensions('2160p', '16:9'), { width: 3840, height: 2160 });
  assert.deepEqual(resolveExportDimensions('2160p', '9:16'), { width: 2160, height: 3840 });
  assert.deepEqual(resolveExportDimensions('2160p', '1:1'), { width: 2160, height: 2160 });
  assert.deepEqual(getVideoOutputDimensions('16:9', '2160p'), { width: 3840, height: 2160 });
  assert.deepEqual(getNarrativeOutputDimensions('9:16', '2160p'), { width: 2160, height: 3840 });
  // 720p y 1080p no cambian
  assert.deepEqual(getVideoOutputDimensions('16:9', '1080p'), { width: 1920, height: 1080 });
  assert.deepEqual(getNarrativeOutputDimensions('16:9', '720p'), { width: 1280, height: 720 });
});

test('Preset 4K: 2160p, no marcado como seguro para iPhone, bitrate acorde', () => {
  const p = getExportPresetById('ultra4k');
  assert.equal(p.resolution, '2160p');
  assert.equal(p.iphoneSafe, false);
  assert.ok(p.videoBitrateBps >= 20_000_000);
  assert.equal(getExportPresetForResolution('2160p').id, 'ultra4k');
});

test('Códecs: ≤720p igual que antes; 4K pide H.264 nivel 5.1 / VP9 nivel 5.x', () => {
  assert.deepEqual(videoCodecCandidates('mp4', true, 1280, 720)[0], 'avc1.42001f');
  assert.deepEqual(videoCodecCandidates('webm', true, 854, 480)[0], 'vp09.00.10.08');
  assert.ok(videoCodecCandidates('mp4', true, 1920, 1080).includes('avc1.4d002a'));
  assert.equal(videoCodecCandidates('mp4', true, 3840, 2160)[0], 'avc1.640033');
  assert.equal(videoCodecCandidates('webm', true, 3840, 2160)[0], 'vp09.00.51.08');
  assert.deepEqual(videoCodecCandidates('webm', false, 3840, 2160), ['vp8']);
});
