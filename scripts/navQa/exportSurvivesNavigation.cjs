/**
 * INF3.0 #22 — Prueba de navegador: una exportación sobrevive al cambio de área.
 * Uso: vite preview en :4173 → `node scripts/navQa/exportSurvivesNavigation.cjs [production] [area]`
 * Pasos: abre la producción, inicia exportación (Rápido, escena clave), cambia de área a mitad de render,
 * comprueba que el workspace queda retenido (montado y oculto) y que el trabajo termina «completed»; al volver,
 * comprueba que la ranura se liberó tras terminar.
 */
const { chromium } = require('playwright');
const production = process.argv[2] || 'platica_entrada';
const area = process.argv[3] || 'inicio';
const jobs = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('pedro_export_jobs_v1') || '{"jobs":[]}').jobs);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(`http://localhost:4173/?production=${production}&time=0`, { waitUntil: 'load' });
  await p.evaluate(() => localStorage.removeItem('pedro_export_jobs_v1'));
  await p.waitForTimeout(3000);
  await p.getByRole('button', { name: 'Exportar', exact: true }).last().click();
  await p.waitForTimeout(400);
  const sels = p.locator('aside select');
  for (let i = 0; i < (await sels.count()); i++) {
    const vals = await sels.nth(i).locator('option').evaluateAll((os) => os.map((o) => o.value));
    if (vals.includes('rapido')) await sels.nth(i).selectOption('rapido');
  }
  const t0 = Date.now();
  await p.getByTestId('f404-export-video-btn').click();
  // Esperar a que el render avance (estado «running» persistido)
  let js = [];
  for (let k = 0; k < 60; k++) { await p.waitForTimeout(500); js = await jobs(p); if (js[0]?.state === 'running') break; }
  console.log('job inicial:', js[0]?.state, js[0]?.productionLabel);
  await p.waitForTimeout(2500);
  // Cambio de área a mitad de exportación
  await p.getByTestId(`nav-area-${area}`).click();
  await p.waitForTimeout(800);
  const slot = await p.evaluate(() => {
    const el = document.querySelector('[data-workspace-slot="frecuencia404"]');
    return el ? { retained: el.getAttribute('data-retained'), hidden: getComputedStyle(el).visibility } : null;
  });
  console.log(`tras ir a «${area}»: ranura`, JSON.stringify(slot));
  let last = null;
  for (let k = 0; k < 600; k++) {
    await p.waitForTimeout(1000);
    js = await jobs(p);
    last = js[0];
    if (last && !['running', 'queued'].includes(last.state)) break;
  }
  console.log('estado final:', last?.state, '|', last?.message, '| cancelReason:', last?.cancelReason, '| archivo:', last?.fileName, last?.sizeBytes, 'B', last?.formatLabel, 'audio:', last?.hasAudio);
  console.log('tiempo total s', ((Date.now() - t0) / 1000).toFixed(1));
  await p.waitForTimeout(800);
  const after = await p.evaluate(() => !!document.querySelector('[data-workspace-slot="frecuencia404"]'));
  console.log('ranura tras terminar (debe liberarse):', after ? 'MONTADA' : 'liberada');
  console.log(errs.slice(0, 5).join('\n') || 'sin errores de página');
  await b.close();
  process.exit(last?.state === 'completed' && slot?.retained === 'true' && !after ? 0 : 1);
})();
