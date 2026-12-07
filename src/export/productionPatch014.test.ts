/**
 * PRODUCTION PATCH 01.4 — MANDATORY REGRESSION TEST SUITE
 *
 * Covers every requirement in Section 12:
 *  1. Structurally invalid MP4 (stray 'moov'/'mdat' ASCII, truncated boxes)
 *  2. Video with wrong duration (coherence rejection)
 *  3. Video missing mandatory audio (never inferred from MIME)
 *  4. Valid muxed MP4 & WebM structural verification (video + audio)
 *  5. Cancelled export (pre-aborted & mid-flight AbortSignal)
 *  6. Stalled encoder timeout + full multi-backend fallback chain
 *  7. Post-render storage failure handling & transparent metadata helpers
 *  8. Navigation across all animal categories, creatures, scenarios & unified Audio Studio
 *  9. Silence intervals between dialogues in Frecuencia 404 + full-sample NaN/Infinity audio check
 * 10. Filmoteca catalog completeness & filtering
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { IsoMp4Muxer } from './isoMp4Muxer';
import { EbmlWebmMuxer } from './ebmlWebmMuxer';
import {
  inspectVideoContainerBytes,
  validateExportedVideoBlob,
} from './videoValidator';
import {
  UniversalExportError,
  buildFallbackBackendChain,
  withTimeoutAndAbort,
} from './universalExportEngine';
import {
  formatBytesHuman,
  formatExportDateHuman,
  getExportStorageSummary,
  saveExportToPersistentStoreDetailed,
} from './exportPersistence';
import {
  TALLER_TOOLS,
  getCompatibleTallerTools,
  resolveAnimalCreatorModeForKind,
  resolveTallerToolNavigation,
  type ResourceKindId,
} from '../app/navigation';
import { TALLER_RESOURCE_KIND_OPTIONS } from '../workspaces/TallerWorkspace';
import {
  FILMOTECA_CATALOG,
  filterFilmotecaCatalog,
} from '../cinema/filmotecaCatalog';
import { measureRealAudioDurationSec } from '../audio/dialogueScheduler';
import {
  createDefaultFrecuencia404Project,
  evaluateFrecuencia404Scene,
  renderFrecuencia404MasterAudio,
} from '../cinema/audioStudioDemo/frecuencia404Timeline';
import {
  computeStylizedHumanProportions,
  createDanielProfile,
  createElenaProfile,
} from '../humanStudio/humanPresets';

function buildMinimalMp4Blob(opts: {
  durationSec: number;
  withAudio: boolean;
  width?: number;
  height?: number;
}): Blob {
  const width = opts.width ?? 640;
  const height = opts.height ?? 360;
  const fps = 24;
  const totalFrames = Math.max(2, Math.round(opts.durationSec * fps));
  const avccDesc = new Uint8Array([
    1, 0x42, 0x00, 0x1f, 0xff, 0xe1, 0x00, 0x04, 0x67, 0x42, 0x00, 0x1f, 0x01, 0x00, 0x02, 0x68,
    0xce,
  ]);
  const muxer = new IsoMp4Muxer({
    width,
    height,
    fps,
    avcDescription: avccDesc,
    audio: opts.withAudio ? { sampleRate: 48_000, numberOfChannels: 2 } : undefined,
  });

  const frameDurationUs = Math.round(1_000_000 / fps);
  for (let i = 0; i < totalFrames; i++) {
    muxer.addVideoPacket({
      data: new Uint8Array([0, 0, 0, 4, 0x65, 0x88, i & 0xff, 0x01]),
      timestampUs: i * frameDurationUs,
      durationUs: frameDurationUs,
      isKey: i === 0 || i % fps === 0,
    });
  }

  if (opts.withAudio) {
    const aacPacketDurationUs = Math.round((1024 / 48_000) * 1_000_000);
    const audioPackets = Math.max(2, Math.round((opts.durationSec * 1_000_000) / aacPacketDurationUs));
    for (let i = 0; i < audioPackets; i++) {
      muxer.addAudioPacket({
        data: new Uint8Array([0x21, 0x10, 0x04, 0x60, 0x8c, 0x1c]),
        timestampUs: i * aacPacketDurationUs,
        durationUs: aacPacketDurationUs,
      });
    }
  }

  return muxer.finalize();
}

function buildMinimalWebmBlob(opts: { durationSec: number; withAudio: boolean }): Blob {
  const fps = 24;
  const totalFrames = Math.max(2, Math.round(opts.durationSec * fps));
  const muxer = new EbmlWebmMuxer({
    width: 640,
    height: 360,
    fps,
    videoCodec: 'V_VP8',
    audio: opts.withAudio ? { sampleRate: 48_000, numberOfChannels: 2 } : undefined,
  });
  const frameUs = Math.round(1_000_000 / fps);
  for (let i = 0; i < totalFrames; i++) {
    muxer.addVideoPacket({
      data: new Uint8Array([0x10, 0x00, 0x00, 0x9d, 0x01, 0x2a, i & 0xff]),
      timestampUs: i * frameUs,
      durationUs: frameUs,
      isKey: i === 0 || i % fps === 0,
    });
  }
  if (opts.withAudio) {
    const opusUs = 20_000;
    const count = Math.max(2, Math.round((opts.durationSec * 1_000_000) / opusUs));
    for (let i = 0; i < count; i++) {
      muxer.addAudioPacket({
        data: new Uint8Array([0xf8, 0xff, 0xfe, i & 0xff]),
        timestampUs: i * opusUs,
        durationUs: opusUs,
      });
    }
  }
  return muxer.finalize();
}

// 1. Structurally invalid MP4 (stray ASCII tokens / truncated boxes)
test('Patch 01.4 [1]: rejects forged/corrupt MP4 containing stray ftyp/moov/mdat ASCII', async () => {
  const forged = new TextEncoder().encode(
    'XXXXftypisomYYYYmoovZZZZmdat____this_is_not_a_real_mp4_container_at_all____' +
      'A'.repeat(2048)
  );
  const struct = inspectVideoContainerBytes(forged, 'mp4');
  assert.equal(struct.containerValid, false, 'Stray ASCII must never pass MP4 box walker');
  assert.equal(struct.hasStructuralVideoTrack, false);
  assert.equal(struct.hasStructuralAudioTrack, false);

  const blob = new Blob([forged], { type: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2' });
  const validation = await validateExportedVideoBlob({
    blob,
    expectedExtension: 'mp4',
    expectedDurationSec: 5,
    expectedWidth: 640,
    expectedHeight: 360,
    expectedHasAudio: true,
  });

  assert.equal(validation.validationStatus, 'invalid');
  assert.equal(validation.isValid, false);
  assert.equal(validation.audioTrackVerified, false);
  assert.ok(validation.issues.length > 0);
});

// 2. Video with wrong duration
test('Patch 01.4 [2]: rejects MP4 whose real container duration disagrees with expectedDurationSec', async () => {
  const mp4Blob = buildMinimalMp4Blob({ durationSec: 2.0, withAudio: true });
  const validation = await validateExportedVideoBlob({
    blob: mp4Blob,
    expectedExtension: 'mp4',
    expectedDurationSec: 12.0,
    expectedWidth: 640,
    expectedHeight: 360,
    expectedHasAudio: true,
    audioPacketsEncoded: 80,
  });

  assert.equal(validation.durationCoherent, false);
  assert.equal(validation.validationStatus, 'invalid');
  assert.equal(validation.isValid, false);
  assert.ok(
    validation.issues.some((e) => e.toLowerCase().includes('duración')),
    `Expected duration mismatch error, got: ${validation.issues.join(' | ')}`
  );
});

// 3. Video missing mandatory audio (never trusted from MIME!)
test('Patch 01.4 [3]: rejects video-only MP4 when audio is mandatory even if MIME claims mp4a', async () => {
  const videoOnlyMp4 = buildMinimalMp4Blob({ durationSec: 4.0, withAudio: false });
  const forgedMimeBlob = new Blob([await videoOnlyMp4.arrayBuffer()], {
    type: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  });
  const validation = await validateExportedVideoBlob({
    blob: forgedMimeBlob,
    expectedExtension: 'mp4',
    expectedDurationSec: 4.0,
    expectedWidth: 640,
    expectedHeight: 360,
    expectedHasAudio: true,
    audioPacketsEncoded: 0,
  });

  assert.equal(validation.audioTrackVerified, false);
  assert.equal(validation.hasAudioTrack, false);
  assert.equal(validation.validationStatus, 'invalid');
  assert.equal(validation.isValid, false);
  assert.ok(
    validation.issues.some((e) => e.toLowerCase().includes('audio')),
    `Expected missing audio error, got: ${validation.issues.join(' | ')}`
  );
});

// 4. Valid muxed MP4 and WebM pass structural + duration + audio checks
test('Patch 01.4 [4]: validates complete muxed MP4 and WebM with verified video + audio tracks', async () => {
  const mp4Blob = buildMinimalMp4Blob({ durationSec: 3.0, withAudio: true, width: 640, height: 360 });
  const mp4Val = await validateExportedVideoBlob({
    blob: mp4Blob,
    expectedExtension: 'mp4',
    expectedDurationSec: 3.0,
    expectedWidth: 640,
    expectedHeight: 360,
    expectedHasAudio: true,
    audioPacketsEncoded: 140,
  });

  assert.equal(mp4Val.validationStatus, 'valid');
  assert.equal(mp4Val.isValid, true);
  assert.equal(mp4Val.audioTrackVerified, true);
  assert.equal(mp4Val.hasAudioTrack, true);
  assert.equal(mp4Val.durationCoherent, true);
  assert.equal(mp4Val.resolutionCoherent, true);

  const webmBlob = buildMinimalWebmBlob({ durationSec: 3.0, withAudio: true });
  const webmVal = await validateExportedVideoBlob({
    blob: webmBlob,
    expectedExtension: 'webm',
    expectedDurationSec: 3.0,
    expectedWidth: 640,
    expectedHeight: 360,
    expectedHasAudio: true,
    audioPacketsEncoded: 150,
  });

  assert.equal(webmVal.validationStatus, 'valid');
  assert.equal(webmVal.isValid, true);
  assert.equal(webmVal.audioTrackVerified, true);
  assert.equal(webmVal.hasAudioTrack, true);
  assert.equal(webmVal.durationCoherent, true);
});

// 5. Cancelled export (pre-aborted and aborted mid-flight)
test('Patch 01.4 [5]: cancels cleanly via AbortSignal before and during async operations', async () => {
  const preAborted = new AbortController();
  preAborted.abort();

  await assert.rejects(
    () =>
      withTimeoutAndAbort(
        new Promise((resolve) => setTimeout(() => resolve('ok'), 200)),
        2000,
        preAborted.signal,
        () =>
          new UniversalExportError({
            state: 'recoverable_error',
            code: 'STALL_TIMEOUT',
            message: 'Timeout pre-abort',
          })
      ),
    (err: unknown) => err instanceof UniversalExportError && err.info.code === 'CANCELLED'
  );

  const midAbort = new AbortController();
  setTimeout(() => midAbort.abort(), 20);
  await assert.rejects(
    () =>
      withTimeoutAndAbort(
        new Promise((resolve) => setTimeout(() => resolve('ok'), 500)),
        2000,
        midAbort.signal,
        () =>
          new UniversalExportError({
            state: 'recoverable_error',
            code: 'STALL_TIMEOUT',
            message: 'Timeout mid-abort',
          })
      ),
    (err: unknown) => err instanceof UniversalExportError && err.info.code === 'CANCELLED'
  );
});

// 6. Stalled encoder timeout + full multi-backend fallback chain
test('Patch 01.4 [6]: enforces timeout on stalled encoder step and builds complete fallback chain', async () => {
  await assert.rejects(
    () =>
      withTimeoutAndAbort(
        new Promise(() => {
          // intentionally never resolves
        }),
        35,
        undefined,
        () =>
          new UniversalExportError({
            state: 'recoverable_error',
            code: 'STALL_TIMEOUT',
            message: 'Tiempo de espera agotado en encoder.',
          })
      ),
    (err: unknown) => err instanceof UniversalExportError && err.info.code === 'STALL_TIMEOUT'
  );

  const fullChain = buildFallbackBackendChain(
    {
      isBrowser: true,
      isIosSafari: false,
      isInIframe: false,
      hasWebCodecsVideo: true,
      hasWebCodecsAudio: true,
      webCodecsH264Supported: true,
      webCodecsVp9Supported: true,
      webCodecsVp8Supported: true,
      webCodecsAacSupported: true,
      webCodecsOpusSupported: true,
      hasMediaRecorder: true,
      mediaRecorderMp4Mime: 'video/mp4',
      mediaRecorderWebmMime: 'video/webm;codecs=vp8,opus',
      hasIndexedDb: true,
      hasWebShareFiles: false,
      recommendedBackend: 'webcodecs_mp4',
      preferredContainer: 'mp4',
      summary: 'WebCodecs MP4 + WebM + MediaRecorder',
    },
    'auto',
    true
  );
  assert.deepEqual(fullChain, ['webcodecs_mp4', 'webcodecs_webm', 'mediarecorder']);

  const webmFallbackChain = buildFallbackBackendChain(
    {
      isBrowser: true,
      isIosSafari: false,
      isInIframe: false,
      hasWebCodecsVideo: true,
      hasWebCodecsAudio: true,
      webCodecsH264Supported: true,
      webCodecsVp9Supported: true,
      webCodecsVp8Supported: true,
      webCodecsAacSupported: false,
      webCodecsOpusSupported: true,
      hasMediaRecorder: true,
      mediaRecorderMp4Mime: null,
      mediaRecorderWebmMime: 'video/webm;codecs=vp8,opus',
      hasIndexedDb: true,
      hasWebShareFiles: false,
      recommendedBackend: 'webcodecs_webm',
      preferredContainer: 'webm',
      summary: 'WebCodecs WebM + MediaRecorder',
    },
    'auto',
    true
  );
  assert.deepEqual(webmFallbackChain, ['webcodecs_webm', 'mediarecorder']);
});

// 7. Post-render storage failure handling & transparent storage helpers
test('Patch 01.4 [7]: handles storage unavailability without throwing and formats storage metadata cleanly', async () => {
  const outcome = await saveExportToPersistentStoreDetailed({
    id: 'test-export-1',
    projectId: 'proj-test',
    projectTitle: 'Test Clip',
    productionKind: 'frecuencia_404',
    fileName: 'test.mp4',
    mimeType: 'video/mp4',
    extension: 'mp4',
    formatLabel: 'MP4 (H.264 + AAC)',
    backendUsed: 'webcodecs_mp4',
    deterministic: true,
    width: 640,
    height: 360,
    fps: 24,
    aspectRatio: '16:9',
    resolution: '480p',
    durationSec: 3,
    sizeBytes: 123456,
    framesRendered: 72,
    hasAudio: true,
    audioWarning: null,
    createdAt: '2026-12-04T10:00:00.000Z',
    blob: new Blob([new Uint8Array(128)], { type: 'video/mp4' }),
    objectUrl: '',
    persistedInIndexedDb: false,
    storageWarning: null,
    ffmpegConvertHint: null,
    segmentsCount: 1,
    validation: {
      isValid: true,
      validationStatus: 'valid',
      containerValid: true,
      containerDetected: 'mp4',
      nonEmpty: true,
      sizeBytes: 123456,
      metadataReadable: true,
      playable: true,
      hasVideoTrack: true,
      hasAudioTrack: true,
      audioTrackVerified: true,
      expectedDurationSec: 3,
      measuredDurationSec: 3,
      durationCoherent: true,
      resolutionCoherent: true,
      width: 640,
      height: 360,
      issues: [],
      warnings: [],
    },
  });

  // In Node (no IndexedDB), must return saved:false cleanly with honest reason instead of throwing
  assert.equal(outcome.saved, false);
  assert.equal(outcome.reason, 'unsupported');
  assert.ok(outcome.message && outcome.message.length > 10);

  const summary = await getExportStorageSummary();
  assert.equal(summary.savedCount, 0);
  assert.equal(summary.savedTotalBytes, 0);

  assert.equal(formatBytesHuman(1024 * 1024 * 2.5), '2.50 MB');
  assert.ok(formatExportDateHuman('2026-12-04T10:00:00.000Z').length > 0);
});

// 8. Navigation across ALL animal categories, creatures, scenarios & unified Audio Studio
test('Patch 01.4 [8]: preserves animal categories, keeps creatures in criaturas, exposes scenarios & unifies Audio Studio', () => {
  const expectedAnimalModes: ReadonlyArray<[ResourceKindId, string]> = [
    ['animal', 'mammals'],
    ['bird', 'birds'],
    ['herp', 'herps'],
    ['aquatic', 'aquatic'],
    ['arthropod', 'arthropods'],
  ];

  const creatorTool = TALLER_TOOLS.find((t) => t.id === 'creador_animales');
  const behaviorTool = TALLER_TOOLS.find((t) => t.id === 'comportamiento');
  assert.ok(creatorTool, 'creador_animales tool must exist');
  assert.ok(behaviorTool, 'comportamiento tool must exist');

  for (const [kind, expectedMode] of expectedAnimalModes) {
    assert.equal(resolveAnimalCreatorModeForKind(kind), expectedMode);
    const navCreator = resolveTallerToolNavigation(creatorTool, kind);
    assert.equal(navCreator.targetSection, 'animales');
    assert.equal(navCreator.animalMode, expectedMode, `Kind ${kind} must keep mode ${expectedMode}`);

    const navBehavior = resolveTallerToolNavigation(behaviorTool, kind);
    assert.equal(navBehavior.targetSection, 'animales');
    assert.equal(navBehavior.animalMode, expectedMode);
  }

  // CRITICAL: Creature clicking 'comportamiento' MUST stay in 'criaturas' (NEVER 'animales')
  const creatureBehaviorNav = resolveTallerToolNavigation(behaviorTool, 'creature');
  assert.equal(creatureBehaviorNav.targetSection, 'criaturas');
  assert.equal(creatureBehaviorNav.animalMode, undefined);

  // Scenarios are selectable in Taller and resolve to 'casa'
  assert.ok(
    TALLER_RESOURCE_KIND_OPTIONS.some((o) => o.id === 'scenario'),
    'TALLER_RESOURCE_KIND_OPTIONS must include scenario'
  );
  const scenarioTools = getCompatibleTallerTools('scenario', 'pro');
  const scenarioPrimary = scenarioTools.find((t) => t.id === 'escenarios_taller');
  assert.ok(scenarioPrimary, 'escenarios_taller must be available for scenario kind');
  assert.equal(resolveTallerToolNavigation(scenarioPrimary, 'scenario').targetSection, 'casa');

  // Audio Studio is unified in Taller (no duplicate standalone voice_studio / music_studio entries)
  assert.ok(TALLER_TOOLS.some((t) => t.id === 'audio_studio'));
  assert.equal(TALLER_TOOLS.some((t) => t.id === 'voice_studio'), false);
  assert.equal(TALLER_TOOLS.some((t) => t.id === 'music_studio'), false);
});

// 9. Frecuencia 404 silence gaps + full-sample NaN/Infinity audio check
test('Patch 01.4 [9]: Frecuencia 404 keeps silence gaps silent (no legacy fallback) and detects off-stride NaN PCM', () => {
  const corrupted = new Float32Array(10_000);
  corrupted[137] = Number.NaN;
  assert.equal(measureRealAudioDurationSec(corrupted, 22_050).validAudio, false);

  const infCorrupted = new Float32Array(10_000);
  infCorrupted[9991] = Number.POSITIVE_INFINITY;
  assert.equal(measureRealAudioDurationSec(infCorrupted, 22_050).validAudio, false);

  const project = createDefaultFrecuencia404Project();
  const rendered = renderFrecuencia404MasterAudio(project);
  const scheduled = rendered.schedulePlan.entries;
  assert.ok(scheduled.length >= 10, 'Expected full Frecuencia 404 scheduled dialogues');

  const elenaProps = computeStylizedHumanProportions(createElenaProfile());
  const danielProps = computeStylizedHumanProportions(createDanielProfile());

  let gapsChecked = 0;
  for (let i = 0; i < scheduled.length - 1; i++) {
    const a = scheduled[i]!;
    const b = scheduled[i + 1]!;
    const gap = b.startSec - a.endSec;
    if (gap > 0.15) {
      const midT = (a.endSec + b.startSec) / 2;
      const scene = evaluateFrecuencia404Scene({
        timeSec: midT,
        project,
        elenaProps,
        danielProps,
        visemeMap: rendered.visemeMap,
        scheduledDialogues: scheduled,
        effectiveDurationSec: rendered.effectiveDurationSec,
      });
      assert.equal(
        scene.activeSubtitle,
        null,
        `Silence gap at t=${midT.toFixed(2)}s between ${a.id} and ${b.id} must NOT leak legacy subtitle "${scene.activeSubtitle?.text}"`
      );
      assert.equal(scene.elena.speaking, false);
      assert.equal(scene.daniel.speaking, false);
      assert.equal(scene.entityCore.speaking, false);
      gapsChecked++;
    }
  }
  assert.ok(gapsChecked >= 5, `Expected at least 5 silence gaps verified, checked ${gapsChecked}`);
});

// 10. Filmoteca catalog completeness & filtering
test('Patch 01.4 [10]: Filmoteca catalog includes all productions and filters accurately', () => {
  const keys = new Set(FILMOTECA_CATALOG.map((e) => e.launchKey));
  assert.ok(keys.has('el_ultimo_golpe_rev01'));
  assert.ok(keys.has('el_ultimo_golpe_v1'));
  assert.ok(keys.has('frecuencia_404'));
  assert.ok(keys.has('algo_aprendiendo'));
  assert.ok(keys.has('demo_hormiga'));

  const horrorOnly = filterFilmotecaCatalog('terror', '');
  assert.ok(horrorOnly.some((e) => e.launchKey === 'algo_aprendiendo'));
  assert.equal(horrorOnly.some((e) => e.launchKey === 'el_ultimo_golpe_rev01'), false);

  const searchEntity = filterFilmotecaCatalog('todos', 'frecuencia');
  assert.equal(searchEntity.length, 1);
  assert.equal(searchEntity[0]?.launchKey, 'frecuencia_404');
});
