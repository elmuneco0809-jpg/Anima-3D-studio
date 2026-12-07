import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CINEMATIC_DEMOS,
  createNewStudioProject,
  deleteProjectRecord,
  discoverLegacyProjects,
  duplicateProjectRecord,
  parseImportedProjectJson,
  renameProjectRecord,
  serializeProjectToJson,
} from './projectManager';

test('Cinematic demos include Imperio Romano, La Ciudad Que Nunca Duerme, and Del Tamano de una Hormiga', () => {
  const keys = CINEMATIC_DEMOS.map((d) => d.demoKey);
  assert.ok(keys.includes('hormiga'));
  assert.ok(keys.includes('ciudad'));
  assert.ok(keys.includes('roma'));
});

test('Project CRUD: create, rename, duplicate, delete, and JSON round-trip', () => {
  const created = createNewStudioProject({
    name: 'Episodio Piloto',
    type: 'video_studio',
    durationSec: 45,
  });
  assert.equal(created.engine, 'pedro');
  assert.equal(created.targetSection, 'video');

  const renamed = renameProjectRecord([created], created.id, 'Episodio Piloto v2');
  assert.equal(renamed[0].name, 'Episodio Piloto v2');

  const dup = duplicateProjectRecord(renamed, created.id);
  assert.equal(dup.projects.length, 2);
  assert.ok(dup.duplicated);
  assert.match(dup.duplicated.name, /copia/i);

  const json = serializeProjectToJson(renamed[0]);
  const imported = parseImportedProjectJson(json);
  assert.equal(imported.name, 'Episodio Piloto v2');
  assert.equal(imported.type, 'video_studio');

  const afterDelete = deleteProjectRecord(dup.projects, created.id);
  assert.equal(afterDelete.length, 1);
});

test('Legacy project discovery non-destructively detects prior localStorage keys', () => {
  const fakeStorage = {
    getItem(key: string) {
      if (key === 'pedro3d:video-project:v1') return '{"shots":[{"id":"s1"}]}';
      if (key === 'anima_subtitle_project_v1') return '{"cues":[]}';
      return null;
    },
  };
  const found = discoverLegacyProjects(fakeStorage);
  assert.equal(found.length, 2);
  assert.ok(found.some((p) => p.type === 'video_studio'));
  assert.ok(found.some((p) => p.type === 'subtitulos'));
});
