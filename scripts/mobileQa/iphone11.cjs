/**
 * INF3.0 #24 — Comprobación móvil (emulación iPhone 11 en Chromium; NO es Safari real).
 * Uso (vite preview en :4173): node scripts/mobileQa/iphone11.cjs <carpetaCapturas>
 * Para vertical/horizontal × Simple/Pro revisa: Inicio, Exportar (Centro de Exportación), Filmoteca y la producción
 * Voz Viva con su panel de exportación. Mide desbordamiento horizontal, si el botón de exportar se puede pulsar
 * (no tapado por barras fijas) y errores de página. Guarda capturas PNG (escala 2, la del iPhone 11).
 */
const { chromium, devices } = require('playwright');
const path = require('path');
const outDir = process.argv[2] || '.';
const BASE = 'http://localhost:4173/';

async function metrics(p) {
  return p.evaluate(() => ({
    overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    viewport: `${window.innerWidth}x${window.innerHeight}`,
  }));
}

/** ¿El centro del elemento recibe el toque (no lo tapa una barra fija u otro panel)? */
async function tappable(p, locator) {
  if (!(await locator.count())) return { present: false };
  const el = locator.first();
  await el.scrollIntoViewIfNeeded().catch(() => {});
  const box = await el.boundingBox();
  if (!box) return { present: true, visible: false };
  const hit = await el.evaluate((node) => {
    const r = node.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const top = document.elementFromPoint(x, y);
    return {
      hit: !!top && (top === node || node.contains(top)),
      inViewport: r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth,
      coveredBy: top && top !== node && !node.contains(top) ? `${top.tagName.toLowerCase()}.${String(top.className).slice(0, 60)}` : null,
      h: Math.round(r.height),
    };
  });
  return { present: true, visible: true, ...hit };
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const report = [];
  for (const orient of ['vertical', 'horizontal']) {
    const dev = orient === 'vertical' ? devices['iPhone 11'] : devices['iPhone 11 landscape'];
    for (const mode of ['pro', 'simple']) {
      const ctx = await b.newContext({ ...dev });
      const p = await ctx.newPage();
      const errs = [];
      p.on('pageerror', (e) => errs.push(e.message));
      const shot = async (name) => p.screenshot({ path: path.join(outDir, `iphone11_${orient}_${mode}_${name}.png`) });
      const setMode = async () => {
        const t = p.getByTestId('toggle-experience-mode').first();
        if (!(await t.count())) return 'sin selector';
        const label = (await t.getAttribute('aria-label')) || '';
        const isPro = /Profesional/.test(label);
        if ((mode === 'pro') !== isPro) await t.click();
        await p.waitForTimeout(400);
        return (await t.getAttribute('aria-label')) || '';
      };
      const row = { orient, mode, screens: {} };

      await p.goto(`${BASE}?area=inicio`, { waitUntil: 'load' });
      await p.waitForTimeout(2500);
      row.modeLabel = await setMode();
      row.screens.inicio = await metrics(p);
      await shot('inicio');

      await p.goto(`${BASE}?area=exportar`, { waitUntil: 'load' });
      await p.waitForTimeout(2000);
      row.screens.exportar = { ...(await metrics(p)), jobsPanel: (await p.getByTestId('export-jobs-panel').count()) > 0 };
      await shot('exportar');

      await p.goto(`${BASE}?section=filmoteca`, { waitUntil: 'load' });
      await p.waitForTimeout(2500);
      row.screens.filmoteca = {
        ...(await metrics(p)),
        launchVozViva: await tappable(p, p.getByTestId('filmoteca-launch-voz_viva_demo')),
      };
      await shot('filmoteca');

      await p.goto(`${BASE}?production=voz_viva&time=0`, { waitUntil: 'load' });
      await p.waitForTimeout(3500);
      const exportTab = p.getByRole('button', { name: 'Exportar', exact: true }).last();
      if (await exportTab.count()) await exportTab.click().catch(() => {});
      await p.waitForTimeout(600);
      row.screens.vozVivaExport = {
        ...(await metrics(p)),
        exportButton: await tappable(p, p.getByTestId('f404-export-video-btn')),
      };
      await shot('vozviva_exportar');
      row.pageErrors = errs.slice(0, 3);
      report.push(row);
      await ctx.close();
    }
  }
  console.log(JSON.stringify(report, null, 1));
  await b.close();
})();
