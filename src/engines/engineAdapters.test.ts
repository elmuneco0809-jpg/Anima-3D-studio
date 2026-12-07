import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_LEGACY_SECTIONS } from '../app/navigation';
import {
  ENGINE_CAPABILITIES,
  checkResourceEngineCompatibility,
  collectRealDiagnostics,
  resolveActiveEngineState,
} from './engineAdapters';

test('Single-active-WebGL policy holds across all 18 sections', () => {
  for (const section of ALL_LEGACY_SECTIONS) {
    const state = resolveActiveEngineState(section);
    assert.ok(
      state.mountedWebGlCount <= 1,
      `Section ${section} must mount at most 1 WebGL context`
    );
    assert.equal(state.pausedEngines.length, 3);
    assert.ok(!state.pausedEngines.includes(state.activeEngine));
  }
  assert.equal(resolveActiveEngineState('subtitulos').mountedWebGlCount, 0);
  assert.equal(resolveActiveEngineState('micro').activeEngine, 'micro');
  assert.equal(resolveActiveEngineState('narrativa').activeEngine, 'urban');
});

test('Cross-engine compatibility check never fakes unsupported resources', () => {
  const native = checkResourceEngineCompatibility(['pedro', 'micro'], 'micro');
  assert.equal(native.compatible, true);
  assert.equal(native.requiresEngineSwitch, false);

  const cross = checkResourceEngineCompatibility(['urban'], 'pedro');
  assert.equal(cross.compatible, false);
  assert.equal(cross.requiresEngineSwitch, true);
  assert.equal(cross.recommendedEngine, 'urban');
  assert.match(cross.message, /Narrativa Urbana/);
});

test('Real diagnostics returns honest nulls in Node environment without fabricating numbers', () => {
  const diag = collectRealDiagnostics('pedro', null);
  assert.equal(diag.activeEngine, 'pedro');
  assert.equal(diag.fpsMeasured, null);
  assert.equal(diag.jsHeapUsedMb, null);
  assert.ok(ENGINE_CAPABILITIES.pedro.supportsAnimaExport);
});
