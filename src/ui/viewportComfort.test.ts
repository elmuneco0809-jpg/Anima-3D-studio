import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyCleanScreenTransition,
  applyDockCollapseTransition,
  getViewportComfortProfile,
  isCompactViewportSize,
  isLandscapeCompactViewport,
  resolveInitialDockExpanded,
  shouldAutoCollapseOnViewportChange,
  type OverlayDrawersState,
} from './viewportComfort';

test('detects iPhone portrait and landscape as compact viewports and desktop as wide', () => {
  assert.equal(isCompactViewportSize(390, 844), true);
  assert.equal(isCompactViewportSize(375, 667), true);
  assert.equal(isCompactViewportSize(844, 390), true);
  assert.equal(isLandscapeCompactViewport(844, 390), true);
  assert.equal(isLandscapeCompactViewport(390, 844), false);

  assert.equal(isCompactViewportSize(1280, 800), false);
  assert.equal(isLandscapeCompactViewport(1280, 800), false);
});

test('starts collapsed on compact mobile viewports and expanded on desktop', () => {
  assert.equal(resolveInitialDockExpanded(true), false);
  assert.equal(resolveInitialDockExpanded(false), true);
});

test('auto-collapses when entering compact or landscape-compact viewports', () => {
  const desktop = getViewportComfortProfile(1280, 800);
  const iphonePortrait = getViewportComfortProfile(390, 844);
  const iphoneLandscape = getViewportComfortProfile(844, 390);

  assert.equal(shouldAutoCollapseOnViewportChange(desktop, iphonePortrait), true);
  assert.equal(shouldAutoCollapseOnViewportChange(iphonePortrait, iphoneLandscape), true);
  assert.equal(shouldAutoCollapseOnViewportChange(iphonePortrait, iphonePortrait), false);
  assert.equal(shouldAutoCollapseOnViewportChange(iphoneLandscape, iphonePortrait), false);
});

test('closes all overlay drawers when entering Clean Screen and preserves state when exiting', () => {
  const openDrawers: OverlayDrawersState = {
    partsOpen: true,
    glbDrawerOpen: true,
    houseCompanionsOpen: true,
    trainGroupsDrawerOpen: true,
    mobileToolsOpen: true,
  };

  const entered = applyCleanScreenTransition(true, openDrawers);
  assert.equal(entered.cleanScreen, true);
  assert.deepEqual(entered.drawers, {
    partsOpen: false,
    glbDrawerOpen: false,
    houseCompanionsOpen: false,
    trainGroupsDrawerOpen: false,
    mobileToolsOpen: false,
  });

  const exited = applyCleanScreenTransition(false, entered.drawers);
  assert.equal(exited.cleanScreen, false);
});

test('closes scenario drawers and tools menu when collapsing the bottom dock', () => {
  const openDrawers: OverlayDrawersState = {
    partsOpen: true,
    glbDrawerOpen: false,
    houseCompanionsOpen: true,
    trainGroupsDrawerOpen: true,
    mobileToolsOpen: true,
  };

  const collapsed = applyDockCollapseTransition(false, openDrawers);
  assert.equal(collapsed.dockExpanded, false);
  assert.equal(collapsed.drawers.houseCompanionsOpen, false);
  assert.equal(collapsed.drawers.trainGroupsDrawerOpen, false);
  assert.equal(collapsed.drawers.mobileToolsOpen, false);
  assert.equal(collapsed.drawers.partsOpen, true);

  const expanded = applyDockCollapseTransition(true, openDrawers);
  assert.equal(expanded.dockExpanded, true);
  assert.equal(expanded.drawers.mobileToolsOpen, false);
});
