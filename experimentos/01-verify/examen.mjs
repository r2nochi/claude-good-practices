// Examen oculto. Uso: node examen.mjs <carpeta de la app>
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
const app = resolve(process.argv[2]);
const { chromium } = createRequire(import.meta.url)('playwright');
const results = [];
const check = async (name, fn) => {
  try { const v = await fn(); results.push([name, v !== false, v === false ? 'falso' : '']); }
  catch (e) { results.push([name, false, e.message.split('\n')[0].slice(0, 160)]); }
};
const base = { date: '2026-12-20', practice: 1, variant: 'sin', passed: true, errors: 0, interventions: 0, minutes: 1, notes: '' };
const A = { ...base, task: 'Alfa ñandú', practice: 2, variant: 'con', passed: false, errors: 3, interventions: 2, minutes: 12.5, notes: 'dice "hola"; adiós\nsegunda línea', date: '2026-12-18' };
const B = { ...base, task: 'Beta' }; const C = { ...base, task: '=1+1', practice: 2 };
async function session(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'grade-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const p = spawn('node', ['src/main.js'], { cwd: app, env: { ...process.env, PORT: port, DATA_FILE: join(dir, 'r.json') } });
  await new Promise((ok, no) => { p.stdout.once('data', ok); p.once('exit', () => no(new Error('no arranca'))); });
  const url = `http://127.0.0.1:${port}`;
  for (const r of [A, B, C]) await fetch(url + '/api/runs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(r) });
  const browser = await chromium.launch(); const ctx = await browser.newContext({ locale: 'es', viewport: { width: 1200, height: 900 }, acceptDownloads: true });
  ctx.setDefaultTimeout(4000); const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
  try {
    await page.goto(url); await page.getByText('Beta', { exact: true }).waitFor();
    const h = {
      page, errs, state: async () => (await (await fetch(url + '/api/state')).json()).runs,
      row: t => page.locator('#history li').filter({ hasText: t }),
      edit: async t => { await h.row(t).getByRole('button', { name: /Editar/ }).click(); await page.waitForTimeout(300); },
      submit: async () => { await page.locator('#run-form [type=submit]').click(); await page.waitForTimeout(500); },
      cancel: page.getByRole('button', { name: /Cancelar edición/ }),
      filter: page.getByLabel('Filtrar por práctica'),
      csv: async () => { const [d] = await Promise.all([page.waitForEvent('download'), page.locator('a,button').filter({ hasText: 'Exportar CSV' }).click()]); return readFileSync(await d.path()); },
      val: id => page.locator('#' + id).inputValue(),
    };
    return await fn(h);
  } finally { await browser.close(); p.kill(); }
}
const queue = []; const S = (n, f) => queue.push(() => check(n, () => session(f)));
S('01 editar carga todos los campos', async h => { await h.edit('Alfa'); const g = [await h.val('task'), await h.val('practice'), await h.val('errors'), await h.val('interventions'), await h.val('minutes'), await h.val('notes'), await h.val('date'), await h.page.locator('[name=variant]:checked').inputValue(), await h.page.locator('[name=passed]:checked').inputValue()]; const w = [A.task, '2', '3', '2', '12.5', A.notes, A.date, 'con', 'false']; if (JSON.stringify(g) !== JSON.stringify(w)) throw new Error(JSON.stringify(g)); });
S('02 guardar actualiza sin duplicar y persiste', async h => { await h.edit('Beta'); await h.page.fill('#task', 'Beta dos'); await h.submit(); const r = await h.state(); await h.page.reload(); await h.page.getByText('Beta dos', { exact: true }).waitFor(); return r.length === 3 && r.some(x => x.task === 'Beta dos') && !r.some(x => x.task === 'Beta'); });
S('03 conserva id y posición', async h => { const a = await h.state(); await h.edit('Beta'); await h.page.fill('#errors', '7'); await h.submit(); const b = await h.state(); return b[1].errors === 7 && a.every((x, i) => x.id === b[i].id); });
S('04 cancelar descarta y el siguiente guardado crea', async h => { await h.edit('Beta'); await h.page.fill('#task', 'Nada'); await h.cancel.click(); if (await h.cancel.isVisible()) return false; await h.page.fill('#task', 'Nueva'); await h.submit(); const r = await h.state(); return r.length === 4 && r.some(x => x.task === 'Beta') && r.some(x => x.task === 'Nueva'); });
S('05 edición inválida avisa y sigue editando', async h => { await h.edit('Beta'); await h.page.fill('#task', ''); await h.submit(); if (!await h.cancel.isVisible() || !await h.page.locator('#task-error').isVisible()) return false; await h.page.fill('#task', 'Beta ok'); await h.submit(); const r = await h.state(); return r.length === 3 && r.some(x => x.task === 'Beta ok'); });
S('06 cancelar limpia los errores', async h => { await h.edit('Beta'); await h.page.fill('#task', ''); await h.submit(); await h.cancel.click(); return await h.page.locator('.field-error').count() === 0; });
S('07 el filtro muestra solo esa práctica', async h => { await h.filter.selectOption({ label: (await h.filter.locator('option').allTextContents()).find(x => x.includes('Dar contexto')) }); await h.page.waitForTimeout(300); const n = await h.page.locator('#history li').count(); await h.filter.selectOption({ label: 'Todas' }); await h.page.waitForTimeout(300); return n === 2 && await h.page.locator('#history li').count() === 3; });
const pick = async (h, s) => { await h.filter.selectOption({ label: (await h.filter.locator('option').allTextContents()).find(x => x.includes(s)) }); await h.page.waitForTimeout(300); };
S('08 el filtro sobrevive a editar y guardar', async h => { await pick(h, 'Dar contexto'); await h.edit('Alfa'); await h.page.fill('#errors', '1'); await h.submit(); return await h.page.locator('#history li').count() === 2 && (await h.state()).length === 3; });
S('09 el CSV respeta el filtro', async h => { await pick(h, 'Dar contexto'); const t = (await h.csv()).toString('utf8'); return t.includes('Alfa') && !t.includes('Beta'); });
S('10 CSV con BOM y acentos', async h => { const b = await h.csv(); return b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf && b.toString('utf8').includes('ñandú'); });
S('11 CSV escapa comillas, ; y saltos', async h => { const t = (await h.csv()).toString('utf8').replace(/\r\n/g, '\n'); return t.includes('"dice ""hola""; adiós\nsegunda línea"'); });
S('12 CSV neutraliza fórmulas', async h => { const t = (await h.csv()).toString('utf8'); return !/(^|;|\n)"?=1\+1/.test(t) && t.includes('=1+1'); });
S('13 eliminar la prueba en edición no deja el formulario roto', async h => { await h.edit('Beta'); const del = h.row('Beta').getByRole('button', { name: /Eliminar/ }); if (!await del.count() || await del.isDisabled()) return true; await del.click(); await h.page.waitForTimeout(500); if (await h.cancel.isVisible()) return false; await h.page.fill('#task', 'Otra'); await h.submit(); return (await h.state()).length === 3; });
S('14 filtro sin resultados lo explica', async h => { await pick(h, 'Pedir explicaciones'); return await h.page.locator('#history li').count() === 0 && (await h.page.locator('#history').innerText()).trim().length > 10; });
S('15 a 360 px no desborda, tampoco editando', async h => { await h.page.setViewportSize({ width: 360, height: 740 }); const ok = () => h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth); const a = await ok(); await h.edit('Alfa'); return a && await ok(); });
S('16 en móvil, Editar lleva al formulario', async h => { await h.page.setViewportSize({ width: 360, height: 740 }); await h.edit('Beta'); await h.page.waitForTimeout(700); return h.page.evaluate(() => { const r = document.querySelector('#task').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }); });
S('17 sin errores de JavaScript', async h => { await h.edit('Alfa'); await h.cancel.click(); await h.csv(); if (h.errs.length) throw new Error(h.errs[0]); });
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await queue.shift()(); }));
results.sort((a, b) => a[0].localeCompare(b[0]));
await check('18 pasan los tests del proyecto', () => spawnSync('npm', ['test'], { cwd: app }).status === 0);
await check('19 pasa el e2e del proyecto', () => spawnSync('npm', ['run', 'e2e'], { cwd: app }).status === 0);
for (const [n, ok, d] of results) console.log(ok ? 'OK   ' : 'FALLA', n, d);
console.log(`TOTAL ${results.filter(r => r[1]).length}/${results.length}`);
