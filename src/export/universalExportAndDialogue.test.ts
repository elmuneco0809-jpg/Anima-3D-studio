import test from 'node:test';
import assert from 'node:assert/strict';

import {
  IsoMp4Muxer,
  ensureAvccFormat,
} from './isoMp4Muxer';
import { EbmlWebmMuxer } from './ebmlWebmMuxer';
import {
  inspectVideoContainerBytes,
  validateExportedVideoBlob,
} from './videoValidator';
import {
  UNIVERSAL_EXPORT_PRESETS,
  resolveExportDimensions,
  type ExportAspectRatioId,
  type ExportResolutionId,
} from './universalExportTypes';
import { buildAutoExportSegments, resolveExportRange } from './universalExportEngine';
import {
  detectDialogueOverlaps,
  scheduleDialogueConversation,
} from '../audio/dialogueScheduler';
import {
  createDefaultAudioMixerConfig,
  renderAudioMasterMix,
  validateAudioMixerClips,
} from '../audio/audioMixer';
import { validateProductionBeforeExport } from '../cinema/productionValidator';
import {
  createDefaultFrecuencia404Project,
  renderFrecuencia404MasterAudio,
} from '../cinema/audioStudioDemo/frecuencia404Timeline';
import {
  createDefaultElUltimoGolpeProject,
  synthesizeProductionAudioBundle,
} from '../cinema/elUltimoGolpe/elUltimoGolpeProduction';
import {
  createDefaultAlgoAprendiendoProject,
  renderAlgoAprendiendoMasterAudio,
} from '../cinema/algoAprendiendo/algoAprendiendoTimeline';

test('Universal Export presets & even dimensions across all resolutions and aspect ratios', () => {
  // INF3.0: 4K UHD añadido a petición del usuario (dic 2026)
  assert.equal(UNIVERSAL_EXPORT_PRESETS.length, 4);
  assert.deepEqual(
    UNIVERSAL_EXPORT_PRESETS.map((p) => p.id),
    ['rapido', 'equilibrado', 'cinematografico', 'ultra4k']
  );

  const resolutions: ExportResolutionId[] = ['480p', '720p', '1080p', '2160p'];
  const aspects: ExportAspectRatioId[] = ['16:9', '9:16', '1:1'];

  for (const res of resolutions) {
    for (const ar of aspects) {
      const dims = resolveExportDimensions(res, ar);
      assert.equal(dims.width % 2, 0, `${res} ${ar} width must be even`);
      assert.equal(dims.height % 2, 0, `${res} ${ar} height must be even`);
      assert.ok(dims.width >= 480 && dims.height >= 480);
    }
  }

  const segsShort = buildAutoExportSegments(15, 22);
  assert.equal(segsShort.length, 1);
  assert.equal(segsShort[0]!.startSec, 0);
  assert.equal(segsShort[0]!.endSec, 15);

  const segsLong = buildAutoExportSegments(90, 22);
  assert.ok(segsLong.length >= 4);
  assert.equal(segsLong[0]!.startSec, 0);
  assert.equal(segsLong[segsLong.length - 1]!.endSec, 90);
  for (let i = 1; i < segsLong.length; i++) {
    assert.equal(segsLong[i]!.startSec, segsLong[i - 1]!.endSec);
  }

  // Sub-scene range with slice duration must NEVER clamp endSec down to durationSec
  const subRange = resolveExportRange(12, { startSec: 76, endSec: 88 });
  assert.equal(subRange.rangeStart, 76);
  assert.equal(subRange.rangeEnd, 88);
  const fullRange = resolveExportRange(106.4);
  assert.equal(fullRange.rangeStart, 0);
  assert.equal(fullRange.rangeEnd, 106.4);
});

test('IsoMp4Muxer produces valid faststart MP4 (ftyp + moov + mdat) and converts Annex-B to AVCC', async () => {
  // Minimal valid AVCDecoderConfigurationRecord bytes
  const fakeAvcC = new Uint8Array([1, 0x42, 0xe0, 0x1e, 0xff, 0xe1, 0, 4, 0x67, 0x42, 0xe0, 0x1e, 1, 0, 2, 0x68, 0xce]);
  const annexBFrame = new Uint8Array([0, 0, 0, 1, 0x65, 0x88, 0x84, 0x21, 0xaa, 0xbb]);
  const avcc = ensureAvccFormat(annexBFrame);
  // First 4 bytes must now be big-endian length = 6
  assert.equal(avcc[0], 0);
  assert.equal(avcc[1], 0);
  assert.equal(avcc[2], 0);
  assert.equal(avcc[3], 6);

  const muxer = new IsoMp4Muxer({
    width: 854,
    height: 480,
    fps: 24,
    avcDescription: fakeAvcC,
    audio: { sampleRate: 48_000, numberOfChannels: 2 },
  });

  // Simulate 2 segments reassembled monotonically (48 frames = 2.0s)
  for (let i = 0; i < 48; i++) {
    muxer.addVideoPacket({
      data: i % 24 === 0 ? annexBFrame : new Uint8Array([0, 0, 0, 4, 0x41, 0x9a, 0x11, 0x22]),
      timestampUs: Math.round((i * 1_000_000) / 24),
      durationUs: Math.round(1_000_000 / 24),
      isKey: i % 24 === 0,
    });
  }
  for (let a = 0; a < 90; a++) {
    muxer.addAudioPacket({
      data: new Uint8Array([0x21, 0x10, 0x04, 0x60, 0x8c, 0x1c]),
      timestampUs: Math.round(a * 21_333.33),
      durationUs: 21_333,
    });
  }

  const blob = muxer.finalize();
  assert.ok(blob.type.startsWith('video/mp4'));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const container = inspectVideoContainerBytes(bytes, 'mp4');
  assert.equal(container.containerDetected, 'mp4');
  assert.equal(container.containerValid, true);
  assert.equal(container.issues.length, 0);

  // Confirm faststart: 'moov' must appear BEFORE 'mdat'
  const ascii = new TextDecoder('latin1').decode(bytes);
  const ftypIdx = ascii.indexOf('ftyp');
  const moovIdx = ascii.indexOf('moov');
  const mdatIdx = ascii.indexOf('mdat');
  assert.ok(ftypIdx >= 0 && moovIdx > ftypIdx && mdatIdx > moovIdx, 'MP4 must be faststart (ftyp -> moov -> mdat)');

  const report = await validateExportedVideoBlob({
    blob,
    expectedExtension: 'mp4',
    expectedDurationSec: 2,
    expectedWidth: 854,
    expectedHeight: 480,
    expectedHasAudio: true,
    audioPacketsEncoded: 90,
  });
  assert.equal(report.isValid, true);
  assert.equal(report.hasAudioTrack, true);
});

test('EbmlWebmMuxer produces valid EBML/Segment/Cluster WebM and validator rejects mislabelled WebM as MP4', async () => {
  const muxer = new EbmlWebmMuxer({
    width: 1280,
    height: 720,
    fps: 24,
    videoCodec: 'V_VP9',
    audio: { sampleRate: 48_000, numberOfChannels: 2 },
  });

  for (let i = 0; i < 24; i++) {
    muxer.addVideoPacket({
      data: new Uint8Array([0x82, 0x49, 0x83, 0x42, 0x00, i]),
      timestampUs: Math.round((i * 1_000_000) / 24),
      durationUs: Math.round(1_000_000 / 24),
      isKey: i === 0,
    });
  }
  for (let a = 0; a < 50; a++) {
    muxer.addAudioPacket({
      data: new Uint8Array([0xf8, 0xff, 0xfe, 0x01, 0x02]),
      timestampUs: a * 20_000,
      durationUs: 20_000,
    });
  }

  const blob = muxer.finalize();
  assert.ok(blob.type.startsWith('video/webm'));
  const bytes = new Uint8Array(await blob.arrayBuffer());

  const validWebm = inspectVideoContainerBytes(bytes, 'webm');
  assert.equal(validWebm.containerDetected, 'webm');
  assert.equal(validWebm.containerValid, true);

  // CRITICAL: Never allow silently calling a WebM file ".mp4"
  const mislabelledMp4 = inspectVideoContainerBytes(bytes, 'mp4');
  assert.equal(mislabelledMp4.containerDetected, 'webm');
  assert.equal(mislabelledMp4.containerValid, false);
  assert.ok(mislabelledMp4.issues.some((m) => /WebM, no MP4/i.test(m)));

  // Corrupted/truncated file rejected
  const corrupt = inspectVideoContainerBytes(new Uint8Array([1, 2, 3, 4, 5]), 'mp4');
  assert.equal(corrupt.containerValid, false);
});

test('Dialogue Engine 2.1 schedules strictly from real PCM duration, prevents accidental overlaps, and honors explicit allowOverlap', () => {
  const sr = 24_000;
  const makeTone = (sec: number) => new Float32Array(Math.round(sec * sr)).fill(0.15);

  const plan = scheduleDialogueConversation(
    [
      {
        id: 't1',
        characterId: 'entidad-01',
        characterName: 'ENTIDAD-01',
        text: 'Línea larga de entidad.',
        audioPcm: makeTone(10.81),
        sampleRate: sr,
        requestedStartSec: 60.8,
        pauseAfterSec: 0.4,
      },
      {
        id: 't2',
        characterId: 'daniel',
        characterName: 'Daniel',
        text: 'Respuesta de Daniel.',
        audioPcm: makeTone(2.5),
        sampleRate: sr,
        requestedStartSec: 66.4, // Would overlap by 5.21s in legacy timeline!
        pauseAfterSec: 0.35,
      },
      {
        id: 't3',
        characterId: 'elena',
        characterName: 'Elena',
        text: 'Interrupción intencional.',
        audioPcm: makeTone(1.2),
        sampleRate: sr,
        requestedStartSec: 73.0,
        allowOverlap: true,
      },
    ],
    { baseDurationSec: 70, tailPaddingSec: 2 }
  );

  assert.equal(plan.totalOverlapsPrevented, 1);
  assert.equal(plan.intentionalOverlaps, 1);

  const [e1, e2, e3] = plan.entries;
  assert.equal(e1!.startSec, 60.8);
  assert.equal(e1!.realDurationSec, 10.81);
  assert.equal(e1!.endSec, 71.61);

  // Daniel must start at >= 71.61 + 0.40 = 72.01s (ZERO overlap with ENTIDAD-01!)
  assert.equal(e2!.wasShifted, true);
  assert.ok(e2!.startSec >= e1!.endSec + 0.39, `Expected Daniel >= ${e1!.endSec + 0.4}, got ${e2!.startSec}`);
  assert.equal(e2!.realDurationSec, 2.5); // Never truncated or sped up!

  // Elena explicitly opted into overlap
  assert.equal(e3!.allowOverlap, true);
  assert.equal(e3!.startSec, 73.0);

  // Duration auto-expanded cleanly beyond baseDurationSec=70
  assert.ok(plan.requiredDurationSec >= e2!.endSec + 2 - 0.05);
  assert.ok(plan.expandedBySec > 0);

  // Only intentional overlap exists; zero accidental overlaps!
  const accidental = plan.overlaps.filter((o) => !o.intentional);
  assert.equal(accidental.length, 0);
});

test('Frecuencia 404 real synthesized audio has ZERO accidental overlaps (fixes audited ENTIDAD-01 60.8s vs Daniel 66.4s)', () => {
  const project = createDefaultFrecuencia404Project();
  const compiled = renderFrecuencia404MasterAudio(project);

  assert.equal(compiled.schedulePlan.entries.length, 11);
  assert.ok(
    compiled.schedulePlan.totalOverlapsPrevented >= 1,
    `Expected scheduler to prevent legacy overlaps, got ${compiled.schedulePlan.totalOverlapsPrevented}`
  );

  // Zero accidental overlaps across all 11 turns
  const accidental = detectDialogueOverlaps(compiled.schedulePlan.entries).filter((o) => !o.intentional);
  assert.equal(
    accidental.length,
    0,
    `Found accidental overlaps in Frecuencia 404: ${JSON.stringify(accidental)}`
  );

  // Specifically verify ENTIDAD-01 (turn 9, f404_l09) vs Daniel (turn 10, f404_l10)
  const entidadTurn = compiled.schedulePlan.entries[8]!;
  const danielTurn = compiled.schedulePlan.entries[9]!;
  assert.equal(entidadTurn.characterId, 'entidad-01');
  assert.equal(danielTurn.characterId, 'daniel');
  assert.ok(
    danielTurn.startSec >= entidadTurn.endSec + 0.15,
    `ENTIDAD-01 ends at ${entidadTurn.endSec}s; Daniel must start after, got ${danielTurn.startSec}s`
  );

  // Validation must pass cleanly
  assert.equal(
    compiled.validation.canExport,
    true,
    `Frecuencia 404 validation failed: ${JSON.stringify(compiled.validation.criticalErrors)}`
  );
  assert.equal(compiled.validation.stats.accidentalOverlaps, 0);

  // Master audio duration must contain every single dialogue without clipping
  assert.ok(
    compiled.masterMix.durationSec >= compiled.schedulePlan.requiredDurationSec - 0.15,
    `Master mix (${compiled.masterMix.durationSec}s) shorter than required (${compiled.schedulePlan.requiredDurationSec}s)`
  );
  assert.equal(compiled.subtitleCues.length, compiled.schedulePlan.entries.length);
  for (let i = 0; i < compiled.subtitleCues.length; i++) {
    assert.equal(compiled.subtitleCues[i]!.startSec, compiled.schedulePlan.entries[i]!.startSec);
    assert.equal(compiled.subtitleCues[i]!.endSec, compiled.schedulePlan.entries[i]!.endSec);
  }
});

test('El último golpe real synthesized audio has ZERO accidental overlaps and passes pre-export validation', () => {
  const project = createDefaultElUltimoGolpeProject();
  const bundle = synthesizeProductionAudioBundle(project);

  assert.equal(bundle.scheduledDialogues.length, 15);
  const accidental = detectDialogueOverlaps(bundle.scheduledDialogues).filter((o) => !o.intentional);
  assert.equal(
    accidental.length,
    0,
    `Found accidental overlaps in El último golpe: ${JSON.stringify(accidental)}`
  );
  assert.equal(
    bundle.validation.canExport,
    true,
    `El último golpe validation failed: ${JSON.stringify(bundle.validation.criticalErrors)}`
  );
  assert.ok(bundle.masterMix.durationSec >= bundle.effectiveDurationSec - 0.2);
});

test('Algo está aprendiendo a ser humano real synthesized audio has ZERO accidental overlaps and zero external narrator', () => {
  const project = createDefaultAlgoAprendiendoProject();
  const compiled = renderAlgoAprendiendoMasterAudio(project);

  assert.equal(compiled.schedulePlan.entries.length, 10);
  const accidental = detectDialogueOverlaps(compiled.schedulePlan.entries).filter((o) => !o.intentional);
  assert.equal(
    accidental.length,
    0,
    `Found accidental overlaps in Algo está aprendiendo: ${JSON.stringify(accidental)}`
  );
  assert.equal(
    compiled.validation.canExport,
    true,
    `Algo está aprendiendo validation failed: ${JSON.stringify(compiled.validation.criticalErrors)}`
  );
  // Zero external narrator preserved
  assert.ok(
    compiled.schedulePlan.entries.every(
      (e) => e.characterId === 'elena-adult-f' || e.characterId === 'entidad-01'
    )
  );
});

test('Audio Mixer detects clipping and auto-expands duration so dialogues are NEVER silently truncated', () => {
  const sr = 24_000;
  const voicePcm = new Float32Array(sr * 4).fill(0.2); // 4.0s clip starting at 8.0s -> ends at 12.0s

  const clipCheck = validateAudioMixerClips(
    [{ id: 'dlg_tail', trackId: 'dialogos', startSec: 8.0, mono: voicePcm }],
    10.0,
    sr
  );
  assert.equal(clipCheck.clippedClips.length, 1);
  assert.equal(clipCheck.clippedClips[0]!.clipId, 'dlg_tail');
  assert.ok(clipCheck.requiredDurationSec >= 12.0);

  const mix = renderAudioMasterMix({
    clips: [{ id: 'dlg_tail', trackId: 'dialogos', startSec: 8.0, mono: voicePcm }],
    durationSec: 10.0,
    config: createDefaultAudioMixerConfig(),
    sampleRate: sr,
  });
  // autoExpandForDialogues defaults to true -> master mix expanded cleanly to >= 12.0s
  assert.ok(mix.durationSec >= 12.0, `Expected expanded duration >= 12s, got ${mix.durationSec}s`);
  assert.equal(mix.clippedClipIds?.length ?? 0, 0);
});

test('Universal Production Validator blocks export on critical overlap, corrupt audio, desynced subtitles, and clipping', () => {
  const badReport = validateProductionBeforeExport({
    projectId: 'broken-demo',
    projectTitle: 'Demo roto',
    durationSec: 10,
    dialogues: [
      {
        id: 'd1',
        characterId: 'a',
        characterName: 'Actor A',
        text: 'Hola',
        cleanText: 'Hola',
        requestedStartSec: 1,
        startSec: 1,
        endSec: 6,
        realDurationSec: 5,
        pauseAfterSec: 0.3,
        allowOverlap: false,
        wasShifted: false,
        shiftDeltaSec: 0,
        pan: 0,
        visemes: [],
        audioSamples: 24_000 * 5,
        sampleRate: 24_000,
        validAudio: true,
      },
      {
        id: 'd2',
        characterId: 'b',
        characterName: 'Actor B',
        text: 'Encimado',
        cleanText: 'Encimado',
        requestedStartSec: 3,
        startSec: 3, // Overlaps d1 by 3.0s!
        endSec: 12, // Exceeds durationSec=10!
        realDurationSec: 9,
        pauseAfterSec: 0.3,
        allowOverlap: false,
        wasShifted: false,
        shiftDeltaSec: 0,
        pan: 0,
        visemes: [],
        audioSamples: 0, // Empty audio!
        sampleRate: 24_000,
        validAudio: false,
      },
    ],
    subtitles: [
      { id: 's1', speaker: 'Actor A', text: 'Hola', startSec: 4.0, endSec: 6.0 }, // Desynced!
      { id: 's2', speaker: 'Actor B', text: 'Encimado', startSec: 3.0, endSec: 12.0 },
    ],
    requiredResourceIds: [{ id: 'voice-missing', label: 'Perfil faltante', present: false }],
    exportConfig: {
      resolution: '720p',
      aspectRatio: '16:9',
      fps: 24,
      range: { startSec: 8, endSec: 5 }, // Invalid range!
    },
  });

  assert.equal(badReport.canExport, false);
  const codes = new Set(badReport.criticalErrors.map((e) => e.code));
  assert.ok(codes.has('ACCIDENTAL_DIALOGUE_OVERLAP'));
  assert.ok(codes.has('INCOMPLETE_AUDIO'));
  assert.ok(codes.has('DIALOGUE_OUT_OF_BOUNDS'));
  assert.ok(codes.has('DESYNCED_SUBTITLES'));
  assert.ok(codes.has('MISSING_RESOURCE'));
  assert.ok(codes.has('INCOMPATIBLE_EXPORT_CONFIG'));
});
