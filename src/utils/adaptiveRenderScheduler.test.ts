import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AdaptiveDprController,
  buildRenderDeviceProfile,
  sectionUsesStudioShadows,
} from './adaptiveRenderScheduler';

describe('AdaptiveRenderScheduler', () => {
  it('configures crisp 1.5x mobile baseline with 768px PCF shadows and idle pacing', () => {
    const mobile = buildRenderDeviceProfile(false, true, 3);
    assert.equal(mobile.basePixelRatio, 1.5);
    assert.equal(mobile.minPixelRatio, 1.15);
    assert.equal(mobile.shadowMapSize, 768);
    assert.equal(mobile.useSoftShadows, false);
    assert.ok(mobile.idlePacingMs >= 35);

    const desktop = buildRenderDeviceProfile(false, false, 2);
    assert.equal(desktop.basePixelRatio, 2);
    assert.equal(desktop.shadowMapSize, 1024);
    assert.equal(desktop.useSoftShadows, true);
    assert.equal(desktop.idlePacingMs, 0);

    const software = buildRenderDeviceProfile(true, true, 2);
    assert.equal(software.basePixelRatio, 1);
    assert.equal(software.isSoftwareGl, true);
  });

  it('steps down mobile DPR after sustained slow frames and restores cleanly on calm or rest', () => {
    const profile = buildRenderDeviceProfile(false, true, 2);
    const ctrl = new AdaptiveDprController(profile);
    assert.equal(ctrl.getPixelRatio(), 1.5);

    // 3 slow frames shouldn't thrash yet
    for (let i = 0; i < 3; i++) {
      const r = ctrl.recordFrame(28, 1000 + i * 30, true);
      assert.equal(r.changed, false);
    }

    // 4th consecutive slow frame steps smoothly down to 1.15
    const down = ctrl.recordFrame(28, 1120, true);
    assert.equal(down.changed, true);
    assert.equal(down.currentPixelRatio, 1.15);
    assert.equal(down.isDowngraded, true);

    // Immediately restoring on rest brings crisp 1.5x back
    const restored = ctrl.restoreBaseline(1500);
    assert.equal(restored.changed, true);
    assert.equal(restored.currentPixelRatio, 1.5);
    assert.equal(restored.isDowngraded, false);
  });

  it('enables studio shadow passes only in sections that actually use shadow-casting lights', () => {
    assert.equal(sectionUsesStudioShadows('pedro'), true);
    assert.equal(sectionUsesStudioShadows('locomocion'), true);
    assert.equal(sectionUsesStudioShadows('laboratorio'), true);
    assert.equal(sectionUsesStudioShadows('casa'), false);
    assert.equal(sectionUsesStudioShadows('personajes'), false);
    assert.equal(sectionUsesStudioShadows('animales'), false);
    assert.equal(sectionUsesStudioShadows('anatomia'), false);
    assert.equal(sectionUsesStudioShadows('criaturas'), false);
    assert.equal(sectionUsesStudioShadows('vuelo'), false);
    assert.equal(sectionUsesStudioShadows('video', 'pedro'), true);
    assert.equal(sectionUsesStudioShadows('video', 'ultimo_tren'), false);
  });
});
