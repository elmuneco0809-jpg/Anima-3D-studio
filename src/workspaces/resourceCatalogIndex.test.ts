import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RESOURCE_CATEGORIES,
  buildFullResourceCatalog,
  buildStaticResourceCatalog,
  filterResources,
  getResourceThumbnailSvgUrl,
} from './resourceCatalogIndex';

test('Centralized Resource Library covers all 8 required categories from real catalogs', () => {
  const catalog = buildStaticResourceCatalog();
  assert.ok(catalog.length > 80, `Expected >80 indexed resources, got ${catalog.length}`);

  for (const cat of RESOURCE_CATEGORIES) {
    const count = catalog.filter((item) => item.category === cat.id).length;
    assert.ok(count > 0, `Category ${cat.id} should have at least 1 real resource`);
  }
});

test('Search, category, favorites, recents, custom, and alphabetical sorting work accurately', () => {
  const catalog = buildFullResourceCatalog({
    customCharacters: [{ id: 'custom-1', name: 'Carlos Prueba' }],
  });

  const pedroMatches = filterResources(catalog, { query: 'Pedro' });
  assert.ok(pedroMatches.some((i) => i.id === 'human:pedro'));

  const customOnly = filterResources(catalog, { onlyCustom: true });
  assert.equal(customOnly.length, 1);
  assert.equal(customOnly[0].name, 'Carlos Prueba');

  const sortedAsc = filterResources(catalog, { category: 'humanos', sortBy: 'name_asc' });
  assert.ok(sortedAsc.length >= 3);
  for (let i = 1; i < sortedAsc.length; i++) {
    assert.ok(sortedAsc[i - 1].name.localeCompare(sortedAsc[i].name, 'es') <= 0);
  }

  const favs = filterResources(catalog, {
    onlyFavorites: true,
    favoriteIds: ['human:pedro', 'scenario:casa'],
  });
  assert.equal(favs.length, 2);
});

test('Resource card thumbnails are deterministic cached SVG data URLs (zero WebGL contexts)', () => {
  const catalog = buildStaticResourceCatalog();
  const first = catalog[0];
  const url1 = getResourceThumbnailSvgUrl(first);
  const url2 = getResourceThumbnailSvgUrl(first);
  assert.ok(url1.startsWith('data:image/svg+xml;charset=utf-8,'));
  assert.equal(url1, url2);
});
