import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_LEGACY_SECTIONS,
  LEGACY_SECTION_MAP,
  STUDIO_AREAS,
  getAreaForSection,
  getCompatibleInspectorBlocks,
  getCompatibleTallerTools,
  getEstudioTabsForMode,
  getNextPanelState,
} from './navigation';
import {
  createDefaultStudioPreferences,
  parseStudioPreferences,
  pushRecentResource,
  setWorkspacePanelState,
  toggleFavoriteResource,
} from './studioStore';

test('Unified Studio defines exactly 5 primary navigation areas in order', () => {
  assert.equal(STUDIO_AREAS.length, 5);
  assert.deepEqual(
    STUDIO_AREAS.map((a) => a.id),
    ['inicio', 'recursos', 'taller', 'estudio', 'exportar']
  );
});

test('All 18 original legacy sections map cleanly without loss', () => {
  assert.equal(ALL_LEGACY_SECTIONS.length, 18);
  for (const section of ALL_LEGACY_SECTIONS) {
    const entry = LEGACY_SECTION_MAP[section];
    assert.ok(entry, `Missing mapping for ${section}`);
    assert.ok(['taller', 'estudio'].includes(getAreaForSection(section)));
  }
});

test('Taller shows only compatible tools per resource kind (e.g. ant vs human)', () => {
  const antTools = getCompatibleTallerTools('arthropod', 'pro').map((t) => t.id);
  assert.ok(antTools.includes('creador_artropodos'));
  assert.ok(antTools.includes('locomocion'));
  assert.ok(antTools.includes('comportamiento'));
  assert.ok(!antTools.includes('vestidor'), 'Ant must not show human wardrobe');
  assert.ok(!antTools.includes('laboratorio_facial'), 'Ant must not show human facial lab');

  const humanTools = getCompatibleTallerTools('human', 'pro').map((t) => t.id);
  assert.ok(humanTools.includes('creador_humanos'));
  assert.ok(humanTools.includes('vestidor'));
  assert.ok(humanTools.includes('voz_lipsync'));
  assert.ok(humanTools.includes('laboratorio_facial'));
  assert.ok(!humanTools.includes('creador_artropodos'));
  assert.ok(!humanTools.includes('creador_criaturas'));
});

test('Simple vs Pro mode simplifies advanced labs while keeping core tools', () => {
  const humanSimple = getCompatibleTallerTools('human', 'simple').map((t) => t.id);
  const humanPro = getCompatibleTallerTools('human', 'pro').map((t) => t.id);
  assert.ok(humanSimple.length < humanPro.length);
  assert.ok(humanSimple.includes('vestidor'));
  assert.ok(!humanSimple.includes('anatomia'));

  const estudioSimple = getEstudioTabsForMode('simple');
  const estudioPro = getEstudioTabsForMode('pro');
  assert.ok(estudioSimple.length < estudioPro.length);
  assert.ok(estudioSimple.some((t) => t.id === 'subtitulos'));
});

test('Universal Inspector shows contextual blocks matching resource kind', () => {
  const humanBlocks = getCompatibleInspectorBlocks('human', 'pro');
  assert.ok(humanBlocks.includes('actuacion'));
  assert.ok(humanBlocks.includes('avanzado'));
  assert.ok(!humanBlocks.includes('comportamiento'));

  const propBlocks = getCompatibleInspectorBlocks('prop', 'simple');
  assert.deepEqual(propBlocks, ['transformacion', 'apariencia']);
});

test('SmartPanel cycles through all 4 states and preferences persist safely', () => {
  assert.equal(getNextPanelState('closed'), 'compact');
  assert.equal(getNextPanelState('compact'), 'medium');
  assert.equal(getNextPanelState('medium'), 'expanded');
  assert.equal(getNextPanelState('expanded'), 'closed');

  let prefs = createDefaultStudioPreferences();
  assert.equal(prefs.theme, 'dark');
  prefs = toggleFavoriteResource(prefs, 'prop:monitor');
  assert.ok(prefs.favoriteResourceIds.includes('prop:monitor'));
  prefs = pushRecentResource(prefs, 'animal:bird_eagle');
  assert.equal(prefs.recentResourceIds[0], 'animal:bird_eagle');
  prefs = setWorkspacePanelState(prefs, 'taller', 'expanded');

  const roundTrip = parseStudioPreferences(JSON.stringify(prefs));
  assert.equal(roundTrip.panelStateByWorkspace.taller, 'expanded');
  assert.equal(roundTrip.recentResourceIds[0], 'animal:bird_eagle');
});
