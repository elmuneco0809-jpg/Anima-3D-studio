/** INF3.0 #12 — rutas de `public/` relativas a BASE_URL (GitHub Pages en subruta). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { publicAssetUrl } from './publicAssetUrl';

test('INF3.0 #12 publicAssetUrl respeta la base (raíz, subruta, relativa) y no toca URLs con esquema', () => {
  assert.equal(publicAssetUrl('/renders/a.mp3', '/'), '/renders/a.mp3');
  assert.equal(publicAssetUrl('/renders/a.mp3', '/Anima-3D-studio/'), '/Anima-3D-studio/renders/a.mp3');
  assert.equal(publicAssetUrl('renders/a.mp3', '/Anima-3D-studio'), '/Anima-3D-studio/renders/a.mp3');
  assert.equal(publicAssetUrl('/renders/a.mp3', './'), './renders/a.mp3');
  assert.equal(publicAssetUrl('blob:abc', './'), 'blob:abc');
  assert.equal(publicAssetUrl('https://x.y/z.mp3', './'), 'https://x.y/z.mp3');
  // En Node, sin Vite: base por defecto '/'
  assert.equal(publicAssetUrl('/renders/a.mp3'), '/renders/a.mp3');
});

test('INF3.0 #12 ningún archivo de src usa rutas absolutas de raíz a public/ (/renders, /assets)', () => {
  const out = execSync(`grep -rnoE "['\\"\\\`]/(renders|assets)/[^'\\"\\\`]*" src --include=*.ts --include=*.tsx || true`, {
    encoding: 'utf8',
  });
  const offenders = out
    .split('\n')
    .filter(Boolean)
    .filter((l) => !l.includes('.test.ts') && !l.startsWith('src/utils/publicAssetUrl.ts'))
    .filter((l) => {
      const [file, line] = l.split(':');
      const text = readFileSync(file!, 'utf8').split('\n')[Number(line) - 1] ?? '';
      return !text.includes('publicAssetUrl(');
    });
  assert.deepEqual(offenders, [], `rutas absolutas sin publicAssetUrl:\n${offenders.join('\n')}`);
});
