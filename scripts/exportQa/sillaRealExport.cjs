// QA: exportación REAL de «Archivo Insólito 04/07» desde la app (servidor de desarrollo en 127.0.0.1:5174).
// Uso: node scripts/exportQa/sillaRealExport.cjs [1080p|720p] [carpetaSalida]
// Exportación REAL desde la app (motor ANIMA en el navegador): abre el workspace, espera música+mezcla, exporta y descarga.
const { chromium } = require('playwright');
const path = require('path');
const res = process.argv[2] || '1080p';
const outDir = process.argv[3] || path.resolve(process.cwd(), 'docs/productions/silla_0407');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
  await p.goto('http://127.0.0.1:5174/?production=silla_archivo_insolito', { waitUntil: 'load' });
  await p.evaluate(() => localStorage.removeItem('anima.archivoSilla.project.v1'));
  const btn = p.getByTestId('archivo-silla-export');
  await btn.waitFor({ timeout: 120000 });
  const t0 = Date.now();
  while (await btn.isDisabled()) {
    if (Date.now() - t0 > 240000) throw new Error('el botón de exportar no se habilitó (música/mezcla)');
    await p.waitForTimeout(1000);
  }
  console.log('listo para exportar en', ((Date.now() - t0) / 1000).toFixed(1), 's');
  await p.locator('select').filter({ has: p.locator('option[value="720p"]') }).selectOption(res);
  const t1 = Date.now();
  await btn.click();
  let last = '';
  for (;;) {
    await p.waitForTimeout(5000);
    const link = p.locator('a[download]').filter({ hasText: 'descargar' });
    if (await link.count()) {
      const info = await p.locator('p.text-emerald-300').first().innerText();
      console.log('OK', info, 'en', ((Date.now() - t1) / 1000).toFixed(0), 's');
      const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), link.first().click()]);
      const file = path.resolve(outDir, dl.suggestedFilename());
      await dl.saveAs(file);
      console.log('GUARDADO', file);
      break;
    }
    const err = p.locator('p.text-rose-300');
    if (await err.count()) { console.log('ERROR', await err.first().innerText()); break; }
    const prog = p.locator('p.text-sky-300');
    const txt = (await prog.count()) ? await prog.first().innerText() : '(sin progreso)';
    if (txt !== last) { console.log(((Date.now() - t1) / 1000).toFixed(0) + 's', txt); last = txt; }
    if (Date.now() - t1 > 110 * 60000) { console.log('TIMEOUT'); break; }
  }
  console.log('errores de página:', JSON.stringify(errs.slice(0, 6)));
  await b.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });
