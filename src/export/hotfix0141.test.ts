/**
 * PEDRO UNIFIED STUDIO — HOTFIX 01.4.1 REGRESSION SUITE
 *
 * Covers all 5 mandatory technical corrections:
 * 1. Mandatory `wantsAudio` validation across all backends (never accepted on last fallback).
 * 2. Effective timeouts + AbortSignal guards on all MediaRecorder `renderFrame` calls.
 * 3. Tight frame-and-audio-packet duration tolerances (multi-second drift never valid).
 * 4. Real articulated jaw rig (`jaw_pivot`, `tongue`, `lower_teeth_and_tongue`, facial hair anchors)
 *    and immediate `setFacialState` evaluation on Elena and all Human Studio rigs.
 * 5. Independent IndexedDB metadata store (`exported_video_metadata`) with lossless v1 -> v2 migration.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { IsoMp4Muxer } from './isoMp4Muxer';
import {
  computeDurationToleranceSec,
  validateExportedVideoBlob,
} from './videoValidator';
import { withTimeoutAndAbort, UniversalExportError } from './universalExportEngine';
import {
  EXPORT_BLOB_STORE_NAME,
  EXPORT_DB_NAME,
  EXPORT_DB_VERSION,
  EXPORT_META_STORE_NAME,
  deletePersistedExport,
  listPersistedExportMetadata,
  loadPersistedExportById,
  saveExportToPersistentStoreDetailed,
} from './exportPersistence';
import type { UniversalExportResult } from './universalExportTypes';
import { createAnimaCharacter } from '../../assets/characters';
import { createNeutralUniversalFacialState } from '../facial';

function buildMuxedMp4Blob(opts: {
  durationSec: number;
  fps?: number;
  width?: number;
  height?: number;
  withAudio?: boolean;
}): Blob {
  const fps = opts.fps ?? 24;
  const width = opts.width ?? 640;
  const height = opts.height ?? 360;
  const withAudio = opts.withAudio ?? true;
  const avcC = new Uint8Array([
    0x01, 0x42, 0x00, 0x1e, 0xff, 0xe1, 0x00, 0x04, 0x67, 0x42, 0x00, 0x1e, 0x01, 0x00, 0x02, 0x68,
    0xce,
  ]);
  const muxer = new IsoMp4Muxer({
    width,
    height,
    fps,
    avcDescription: avcC,
    audio: withAudio ? { sampleRate: 48_000, numberOfChannels: 2 } : undefined,
  });

  const frameDurUs = Math.round(1_000_000 / fps);
  const frameCount = Math.max(1, Math.round(opts.durationSec * fps));
  for (let i = 0; i < frameCount; i++) {
    const payload = new Uint8Array(64);
    payload[3] = 60;
    payload[4] = i === 0 ? 0x65 : 0x41;
    muxer.addVideoPacket({
      data: payload,
      timestampUs: i * frameDurUs,
      durationUs: frameDurUs,
      isKey: i === 0,
    });
  }

  if (withAudio) {
    const pktDurUs = Math.round((1024 / 48_000) * 1_000_000);
    const audioPackets = Math.max(1, Math.round((opts.durationSec * 1_000_000) / pktDurUs));
    for (let i = 0; i < audioPackets; i++) {
      muxer.addAudioPacket({
        data: new Uint8Array(32).fill(0x21),
        timestampUs: i * pktDurUs,
        durationUs: pktDurUs,
      });
    }
  }

  return muxer.finalize();
}

test('Hotfix 01.4.1 [1]: universalExportEngine enforces wantsAudio even on the last fallback backend', async () => {
  const src = fs.readFileSync(
    path.resolve(process.cwd(), 'src/export/universalExportEngine.ts'),
    'utf8'
  );

  // Must pass original wantsAudio directly to validateExportedVideoBlob
  assert.match(src, /expectedHasAudio:\s*wantsAudio\b/);
  assert.doesNotMatch(src, /expectedHasAudio:\s*wantsAudio\s*&&\s*candidateOutput\.hasAudio/);

  // Must NEVER skip mandatory audio check when attemptIdx + 1 === backendChain.length
  assert.doesNotMatch(
    src,
    /if\s*\(\s*wantsAudio\s*&&\s*!candidateOutput\.hasAudio\s*&&\s*attemptIdx\s*\+\s*1\s*<\s*backendChain\.length\s*\)/
  );
  assert.match(
    src,
    /if\s*\(\s*wantsAudio\s*&&\s*\(!candidateOutput\.hasAudio\s*\|\|\s*!candidateValidation\.audioTrackVerified\)\s*\)/
  );

  // Even on non-deterministic fallback (MediaRecorder), video-only output MUST be 'invalid' when audio is mandatory
  const videoOnlyMp4 = buildMuxedMp4Blob({ durationSec: 2.0, fps: 24, withAudio: false });
  const report = await validateExportedVideoBlob({
    blob: videoOnlyMp4,
    expectedExtension: 'mp4',
    expectedDurationSec: 2.0,
    expectedFps: 24,
    expectedWidth: 640,
    expectedHeight: 360,
    expectedHasAudio: true,
    deterministic: false,
  });
  assert.equal(report.validationStatus, 'invalid');
  assert.equal(report.isValid, false);
  assert.equal(report.audioTrackVerified, false);
});

test('Hotfix 01.4.1 [2]: MediaRecorder fallback guards all renderFrame calls with timeout and AbortSignal', async () => {
  const src = fs.readFileSync(
    path.resolve(process.cwd(), 'src/export/universalExportEngine.ts'),
    'utf8'
  );
  const mrStart = src.indexOf('async function runMediaRecorderExport');
  const mrEnd = src.indexOf('export async function exportUniversalVideo', mrStart);
  assert.ok(mrStart > 0 && mrEnd > mrStart, 'runMediaRecorderExport section must exist');
  const mrBody = src.slice(mrStart, mrEnd);

  // Every request.renderFrame call inside runMediaRecorderExport must be wrapped in withTimeoutAndAbort
  const renderCalls = mrBody.match(/request\.renderFrame\s*\(/g) ?? [];
  const wrappedCalls = mrBody.match(/withTimeoutAndAbort\s*\(\s*Promise\.resolve\(\s*request\.renderFrame\s*\(/g) ?? [];
  assert.equal(renderCalls.length, 2, 'Expected initial frame 0 + loop frame renderFrame calls');
  assert.equal(
    wrappedCalls.length,
    renderCalls.length,
    'Every MediaRecorder renderFrame call must be wrapped in withTimeoutAndAbort'
  );

  // Verify stalled promise rejects cleanly on timeout
  await assert.rejects(
    () =>
      withTimeoutAndAbort(
        new Promise<void>(() => {
          // intentionally stalled renderFrame
        }),
        40,
        undefined,
        () =>
          new UniversalExportError({
            state: 'recoverable_error',
            code: 'STALL_TIMEOUT',
            message: 'Stalled frame',
          })
      ),
    (err: unknown) => err instanceof UniversalExportError && err.info.code === 'STALL_TIMEOUT'
  );

  // Verify mid-flight abort cancels immediately
  const ac = new AbortController();
  const p = withTimeoutAndAbort(
    new Promise<void>(() => {
      // intentionally pending
    }),
    5000,
    ac.signal,
    () =>
      new UniversalExportError({
        state: 'recoverable_error',
        code: 'STALL_TIMEOUT',
        message: 'Should not time out before abort',
      })
  );
  setTimeout(() => ac.abort(), 20);
  await assert.rejects(
    () => p,
    (err: unknown) => err instanceof UniversalExportError && err.info.code === 'CANCELLED'
  );
});

test('Hotfix 01.4.1 [3]: strict frame-and-audio-packet duration tolerances reject multi-second drift', async () => {
  const det78_24 = computeDurationToleranceSec({
    expectedDurationSec: 78,
    expectedFps: 24,
    deterministic: true,
  });
  const det78_30 = computeDurationToleranceSec({
    expectedDurationSec: 78,
    expectedFps: 30,
    deterministic: true,
  });
  const mr78 = computeDurationToleranceSec({
    expectedDurationSec: 78,
    expectedFps: 24,
    deterministic: false,
  });

  // Deterministic tolerances must remain tight regardless of film length (never several seconds!)
  assert.ok(det78_24.validToleranceSec <= 0.25, `Expected <= 0.25s, got ${det78_24.validToleranceSec}`);
  assert.ok(det78_24.warningToleranceSec <= 0.6, `Expected <= 0.60s, got ${det78_24.warningToleranceSec}`);
  assert.ok(det78_30.validToleranceSec < det78_24.validToleranceSec);
  // MediaRecorder tolerances must also stay capped well below multi-second drift for 'valid'
  assert.ok(mr78.validToleranceSec <= 0.6, `Expected <= 0.60s, got ${mr78.validToleranceSec}`);
  assert.ok(mr78.warningToleranceSec <= 1.5, `Expected <= 1.50s, got ${mr78.warningToleranceSec}`);

  // 1. Exact deterministic 2.0s MP4 -> strictly 'valid'
  const mp4TwoSec = buildMuxedMp4Blob({ durationSec: 2.0, fps: 24, withAudio: true });
  const exactReport = await validateExportedVideoBlob({
    blob: mp4TwoSec,
    expectedExtension: 'mp4',
    expectedDurationSec: 2.0,
    expectedFps: 24,
    expectedWidth: 640,
    expectedHeight: 360,
    expectedHasAudio: true,
    deterministic: true,
  });
  assert.equal(exactReport.validationStatus, 'valid');
  assert.equal(exactReport.durationCoherent, true);

  // 2. Slight drift (0.30s off at 24 fps: > validToleranceSec 0.189s, <= warningToleranceSec 0.473s) -> 'recoverable_warning'
  const slightDriftReport = await validateExportedVideoBlob({
    blob: mp4TwoSec,
    expectedExtension: 'mp4',
    expectedDurationSec: 2.3,
    expectedFps: 24,
    expectedWidth: 640,
    expectedHeight: 360,
    expectedHasAudio: true,
    deterministic: true,
  });
  assert.equal(slightDriftReport.validationStatus, 'recoverable_warning');
  assert.equal(slightDriftReport.isValid, false);
  assert.ok(slightDriftReport.warnings.length > 0);

  // 3. Multi-second drift (e.g. 2.5s discrepancy on a deterministic export) -> strictly 'invalid'
  const multiSecDriftReport = await validateExportedVideoBlob({
    blob: mp4TwoSec,
    expectedExtension: 'mp4',
    expectedDurationSec: 4.5,
    expectedFps: 24,
    expectedWidth: 640,
    expectedHeight: 360,
    expectedHasAudio: true,
    deterministic: true,
  });
  assert.equal(multiSecDriftReport.validationStatus, 'invalid');
  assert.equal(multiSecDriftReport.isValid, false);
  assert.ok(multiSecDriftReport.issues.some((i) => /duración/i.test(i)));
});

test('Hotfix 01.4.1 [4]: Elena Human Studio rig exposes and immediately articulates jaw_pivot, tongue, and lower teeth', () => {
  const elena = createAnimaCharacter('elena-adult-f');
  try {
    const jaw = elena.group.getObjectByName('jaw_pivot');
    const tongue = elena.group.getObjectByName('tongue');
    const lowerArch = elena.group.getObjectByName('lower_teeth_and_tongue');
    assert.ok(jaw, 'Elena must have articulated jaw_pivot');
    assert.ok(tongue, 'Elena must have named tongue');
    assert.ok(lowerArch, 'Elena must have lower_teeth_and_tongue group');

    const speaking = createNeutralUniversalFacialState();
    speaking.jawOpen = 0.8;
    speaking.tongueHeight = 0.6;
    speaking.tongueOut = 0.35;
    elena.setFacialState?.(speaking);
    assert.ok(jaw.rotation.x > 0.2, `Expected Elena jaw rotation > 0.2, got ${jaw.rotation.x}`);
    assert.ok(Number.isFinite(tongue.position.y) && Number.isFinite(tongue.position.z));

    elena.setFacialState?.(createNeutralUniversalFacialState());
    assert.ok(Math.abs(jaw.rotation.x) < 0.01, `Expected Elena neutral jaw near 0, got ${jaw.rotation.x}`);
  } finally {
    elena.dispose();
  }
});

test('Hotfix 01.4.1 [5]: independent metadata store migrates v1 exports losslessly and lists without touching video Blobs', async () => {
  // Minimal in-memory IDBFactory supporting v1->v2 onupgradeneeded, indexes, cursors, getAll, get, put, delete
  const storesByDb = new Map<
    string,
    { version: number; stores: Map<string, { indexes: Set<string>; data: Map<string, unknown> }> }
  >();
  let blobStoreReadCount = 0;

  function makeReq<T>(fn: () => T) {
    const req: {
      result?: T;
      error?: Error | null;
      onsuccess: ((ev?: unknown) => void) | null;
      onerror: ((ev?: unknown) => void) | null;
    } = { onsuccess: null, onerror: null };
    queueMicrotask(() => {
      try {
        req.result = fn();
        req.onsuccess?.({});
      } catch (err) {
        req.error = err instanceof Error ? err : new Error(String(err));
        req.onerror?.({});
      }
    });
    return req;
  }

  function makeStoreProxy(
    storeName: string,
    storeObj: { indexes: Set<string>; data: Map<string, unknown> },
    trackReads: boolean
  ) {
    const indexNames = {
      contains: (name: string) => storeObj.indexes.has(name),
    };
    const proxy = {
      indexNames,
      createIndex: (name: string) => {
        storeObj.indexes.add(name);
      },
      put: (val: Record<string, unknown>) =>
        makeReq(() => {
          storeObj.data.set(String(val.id), val);
          return val.id;
        }),
      get: (key: string) =>
        makeReq(() => {
          if (trackReads && storeName === EXPORT_BLOB_STORE_NAME) blobStoreReadCount++;
          return storeObj.data.get(key);
        }),
      delete: (key: string) =>
        makeReq(() => {
          storeObj.data.delete(key);
          return undefined;
        }),
      getAll: (filter?: unknown) =>
        makeReq(() => {
          if (trackReads && storeName === EXPORT_BLOB_STORE_NAME) blobStoreReadCount++;
          const all = Array.from(storeObj.data.values());
          return filter === undefined ? all : all;
        }),
      index: (idxName: string) => ({
        getAll: (keyVal?: unknown) =>
          makeReq(() => {
            if (trackReads && storeName === EXPORT_BLOB_STORE_NAME) blobStoreReadCount++;
            const all = Array.from(storeObj.data.values()) as Record<string, unknown>[];
            return keyVal === undefined ? all : all.filter((r) => r[idxName] === keyVal);
          }),
      }),
      openCursor: () => {
        const entries = Array.from(storeObj.data.entries());
        let idx = 0;
        const req: {
          result: unknown;
          onsuccess: ((ev?: unknown) => void) | null;
          onerror: ((ev?: unknown) => void) | null;
        } = { result: null, onsuccess: null, onerror: null };
        const emitNext = () => {
          queueMicrotask(() => {
            if (idx >= entries.length) {
              req.result = null;
              req.onsuccess?.({});
              return;
            }
            const [k, v] = entries[idx++]!;
            req.result = {
              key: k,
              value: v,
              update: (newVal: unknown) => {
                storeObj.data.set(k, newVal);
              },
              continue: () => emitNext(),
            };
            req.onsuccess?.({});
          });
        };
        emitNext();
        return req;
      },
    };
    return proxy;
  }

  const fakeIndexedDB = {
    open: (name: string, version = 1) => {
      const openReq: {
        result: unknown;
        transaction: unknown;
        error: Error | null;
        onupgradeneeded: ((ev: { oldVersion: number; newVersion: number }) => void) | null;
        onsuccess: ((ev?: unknown) => void) | null;
        onerror: ((ev?: unknown) => void) | null;
        onblocked: ((ev?: unknown) => void) | null;
      } = {
        result: null,
        transaction: null,
        error: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
        onblocked: null,
      };

      let dbEntry = storesByDb.get(name);
      const oldVersion = dbEntry ? dbEntry.version : 0;
      if (!dbEntry) {
        dbEntry = { version: 0, stores: new Map() };
        storesByDb.set(name, dbEntry);
      }

      const dbObj = {
        objectStoreNames: {
          contains: (s: string) => dbEntry!.stores.has(s),
        },
        createObjectStore: (s: string) => {
          const st = { indexes: new Set<string>(), data: new Map<string, unknown>() };
          dbEntry!.stores.set(s, st);
          return makeStoreProxy(s, st, false);
        },
        transaction: (storeNames: string | string[]) => {
          const names = Array.isArray(storeNames) ? storeNames : [storeNames];
          const tx: {
            oncomplete: (() => void) | null;
            onerror: (() => void) | null;
            onabort: (() => void) | null;
            error: Error | null;
            objectStore: (s: string) => ReturnType<typeof makeStoreProxy>;
          } = {
            oncomplete: null,
            onerror: null,
            onabort: null,
            error: null,
            objectStore: (s: string) => {
              if (!names.includes(s)) throw new Error(`Store ${s} not in transaction`);
              const st = dbEntry!.stores.get(s);
              if (!st) throw new Error(`Store ${s} does not exist`);
              return makeStoreProxy(s, st, true);
            },
          };
          // Fire oncomplete after pending microtasks drain
          setTimeout(() => tx.oncomplete?.(), 5);
          return tx;
        },
        close: () => {
          // noop
        },
      };

      openReq.result = dbObj;

      queueMicrotask(() => {
        if (version > oldVersion) {
          dbEntry!.version = version;
          const upgradeTx = {
            objectStore: (s: string) => makeStoreProxy(s, dbEntry!.stores.get(s)!, false),
          };
          openReq.transaction = upgradeTx;
          openReq.onupgradeneeded?.({ oldVersion, newVersion: version });
          setTimeout(() => openReq.onsuccess?.({}), 15);
        } else {
          openReq.onsuccess?.({});
        }
      });

      return openReq;
    },
  };

  // Seed legacy v1 DB with 2 full records containing Blobs
  const legacyBlobA = new Blob([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])], { type: 'video/mp4' });
  const legacyBlobB = new Blob([new Uint8Array([9, 10, 11, 12, 13, 14])], { type: 'video/webm' });
  storesByDb.set(EXPORT_DB_NAME, {
    version: 1,
    stores: new Map([
      [
        EXPORT_BLOB_STORE_NAME,
        {
          indexes: new Set(['createdAt']),
          data: new Map<string, unknown>([
            [
              'legacy_1',
              {
                id: 'legacy_1',
                projectId: 'proj_alpha',
                projectTitle: 'Alpha Legacy',
                productionKind: 'algo_aprendiendo',
                createdAt: '2026-12-01T10:00:00.000Z',
                fileName: 'alpha.mp4',
                mimeType: 'video/mp4',
                extension: 'mp4',
                formatLabel: 'MP4',
                backendUsed: 'webcodecs_mp4',
                deterministic: true,
                width: 854,
                height: 480,
                fps: 24,
                aspectRatio: '16:9',
                resolution: '480p',
                durationSec: 12,
                sizeBytes: legacyBlobA.size,
                framesRendered: 288,
                hasAudio: true,
                audioWarning: null,
                validation: { isValid: true },
                ffmpegConvertHint: null,
                segmentsCount: 1,
                blob: legacyBlobA,
              },
            ],
            [
              'legacy_2',
              {
                id: 'legacy_2',
                projectId: 'proj_beta',
                projectTitle: 'Beta Legacy',
                productionKind: 'frecuencia_404',
                createdAt: '2026-12-02T10:00:00.000Z',
                fileName: 'beta.webm',
                mimeType: 'video/webm',
                extension: 'webm',
                formatLabel: 'WebM',
                backendUsed: 'webcodecs_webm',
                deterministic: true,
                width: 854,
                height: 480,
                fps: 24,
                aspectRatio: '16:9',
                resolution: '480p',
                durationSec: 20,
                sizeBytes: legacyBlobB.size,
                framesRendered: 480,
                hasAudio: true,
                audioWarning: null,
                validation: { isValid: true },
                ffmpegConvertHint: null,
                segmentsCount: 1,
                blob: legacyBlobB,
              },
            ],
          ]),
        },
      ],
    ]),
  });

  const prevIndexedDb = (globalThis as { indexedDB?: unknown }).indexedDB;
  (globalThis as { indexedDB?: unknown }).indexedDB = fakeIndexedDB;

  try {
    assert.equal(EXPORT_DB_VERSION, 2);

    // 1. Opening v2 triggers lossless v1->v2 migration; listing reads ONLY metadata store (0 blob reads!)
    blobStoreReadCount = 0;
    const metas = await listPersistedExportMetadata();
    assert.equal(metas.length, 2, 'Both legacy v1 exports must survive migration');
    assert.equal(metas[0]!.id, 'legacy_2', 'Sorted newest-first');
    assert.equal(metas[1]!.id, 'legacy_1');
    assert.equal(blobStoreReadCount, 0, 'Listing metadata MUST NOT touch exported_videos blob store');

    // Verify projectId filtered lookup also avoids blob store
    const alphaOnly = await listPersistedExportMetadata('proj_alpha');
    assert.equal(alphaOnly.length, 1);
    assert.equal(alphaOnly[0]!.id, 'legacy_1');
    assert.equal(blobStoreReadCount, 0);

    // 2. Hydrating a migrated v1 export restores exact original Blob bytes
    const loadedA = await loadPersistedExportById('legacy_1');
    assert.ok(loadedA, 'Migrated legacy_1 must hydrate cleanly');
    assert.equal(loadedA.fileName, 'alpha.mp4');
    assert.deepEqual(
      Array.from(new Uint8Array(await loadedA.blob.arrayBuffer())),
      [1, 2, 3, 4, 5, 6, 7, 8]
    );
    assert.equal(blobStoreReadCount, 1, 'Exactly one blob store read for single hydration');

    // 3. Saving a new v2 export stores metadata & blob in separate stores without duplicating metadata in blob store
    const freshBlob = new Blob([new Uint8Array([42, 43, 44, 45])], { type: 'video/webm' });
    const newExport: UniversalExportResult = {
      ...loadedA,
      id: 'v2_new_1',
      projectId: 'proj_gamma',
      projectTitle: 'Gamma V2',
      createdAt: '2026-12-05T12:00:00.000Z',
      fileName: 'gamma.webm',
      sizeBytes: freshBlob.size,
      blob: freshBlob,
      objectUrl: '',
    };
    const saveOutcome = await saveExportToPersistentStoreDetailed(newExport);
    assert.equal(saveOutcome.saved, true);

    const dbState = storesByDb.get(EXPORT_DB_NAME)!;
    const storedBlobRec = dbState.stores.get(EXPORT_BLOB_STORE_NAME)!.data.get('v2_new_1') as Record<
      string,
      unknown
    >;
    const storedMetaRec = dbState.stores.get(EXPORT_META_STORE_NAME)!.data.get('v2_new_1') as Record<
      string,
      unknown
    >;
    assert.deepEqual(Object.keys(storedBlobRec).sort(), ['blob', 'id']);
    assert.equal('blob' in storedMetaRec, false, 'Metadata store must never contain binary Blob');

    // 4. Deleting removes atomically from BOTH stores
    const deleted = await deletePersistedExport('legacy_2');
    assert.equal(deleted, true);
    assert.equal(dbState.stores.get(EXPORT_META_STORE_NAME)!.data.has('legacy_2'), false);
    assert.equal(dbState.stores.get(EXPORT_BLOB_STORE_NAME)!.data.has('legacy_2'), false);
    const remaining = await listPersistedExportMetadata();
    assert.equal(remaining.length, 2);
  } finally {
    (globalThis as { indexedDB?: unknown }).indexedDB = prevIndexedDb;
  }
});
