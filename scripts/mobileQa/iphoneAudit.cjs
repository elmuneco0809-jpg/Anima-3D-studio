/**
 * Auditoría móvil de TODA la app (emulación iPhone 11 en Chromium: 414×896, táctil, DPR 2; NO es Safari real).
 * Uso: node scripts/mobileQa/iphoneAudit.cjs <baseUrl> <carpetaSalida> [filtro]
 * Mide por página: desbordamiento horizontal del documento, elementos que salen del ancho (fuera de contenedores con
 * scroll horizontal), objetivos táctiles < 32 px, texto < 11 px, errores de página. Captura PNG (DPR 1) por página.
 */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const BASE = process.argv[2] || 'http://127.0.0.1:5174/';
const OUT = process.argv[3] || '.';
const FILTER = process.argv[4] || '';
const AREAS = ['inicio', 'recursos', 'taller', 'estudio', 'exportar'].map((a) => ['area_' + a, `?area=${a}`]);
const SECTIONS = ['anatomia', 'animales', 'audio_studio', 'cine', 'civilizaciones', 'comparada', 'creador', 'creatures', 'filmoteca', 'human_studio', 'laboratorio', 'locomotion', 'micro_mundo', 'music_studio', 'narrativa', 'subtitulos', 'urban', 'veterinaria', 'video', 'voice_studio', 'vuelo'].map((s) => ['sec_' + s, `?section=${s}`]);
const PRODS = ['algo_aprendiendo', 'carrera_banqueta', 'cine_accion', 'platica_entrada', 'salto_mirador', 'silla_archivo_insolito', 'ultimo_golpe', 'ultimo_tren', 'voz_viva', 'frecuencia_404'].map((p) => ['prod_' + p, `?production=${p}`]);
const PAGES = [...AREAS, ...SECTIONS, ...PRODS].filter(([id]) => id.includes(FILTER));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 11'], deviceScaleFactor: 1 });
  const report = [];
  for (const [id, q] of PAGES) {
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
    try {
      await p.goto(BASE + q, { waitUntil: 'load', timeout: 60000 });
      await p.waitForTimeout(5000);
      const m = await p.evaluate(() => {
        const W = window.innerWidth;
        const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; };
        const inHScroll = (el) => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const ox = getComputedStyle(a).overflowX; if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') return true; } return false; };
        const sel = (el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).trim().split(/\s+/).slice(0, 3).join('.')}`.slice(0, 90);
        const wide = []; const small = []; const tiny = [];
        for (const el of document.querySelectorAll('body *')) {
          if (!vis(el)) continue;
          const r = el.getBoundingClientRect();
          if ((r.right > W + 1 || r.left < -1) && !inHScroll(el) && getComputedStyle(el).position !== 'fixed') wide.push(sel(el) + ` [${Math.round(r.left)}..${Math.round(r.right)}]`);
          const tag = el.tagName;
          if ((tag === 'BUTTON' || tag === 'SELECT' || (tag === 'INPUT' && !['hidden'].includes(el.type)) || el.getAttribute('role') === 'button') && (r.height < 32 || r.width < 32) && r.bottom > 0 && r.top < window.innerHeight * 3) small.push(sel(el) + ` ${Math.round(r.width)}×${Math.round(r.height)} «${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24)}»`);
          if (el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)) { const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 11) tiny.push(`${fs}px «${el.textContent.trim().slice(0, 24)}»`); }
        }
        return { overflowX: Math.max(0, document.documentElement.scrollWidth - W), docH: document.documentElement.scrollHeight, wide: wide.length, wideS: wide.slice(0, 5), small: small.length, smallS: small.slice(0, 6), tiny: tiny.length, tinyS: tiny.slice(0, 4), inputsFont: [...document.querySelectorAll('input,select,textarea')].filter((e) => vis(e) && parseFloat(getComputedStyle(e).fontSize) < 16).length };
      });
      await p.screenshot({ path: path.join(OUT, id + '.png') });
      report.push({ id, ...m, errs });
      console.log(id, JSON.stringify({ ox: m.overflowX, wide: m.wide, small: m.small, tiny: m.tiny, inputs16: m.inputsFont, errs: errs.length }));
    } catch (e) { report.push({ id, fail: String(e).slice(0, 160) }); console.log(id, 'FALLO', String(e).slice(0, 120)); }
    await p.close();
  }
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
  await b.close();
})();
