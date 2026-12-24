// Examen oculto del experimento 02. Uso: node examen.mjs <carpeta de la app>
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const app = resolve(process.argv[2]);
const results = [];
const queue = [];
const base = { date: '2026-12-20', practice: 1, variant: 'sin', passed: true, errors: 0, interventions: 0, minutes: 1, notes: '' };
const A = { ...base, date: '2026-12-18', task: 'Alfa ñandú', practice: 2, variant: 'con', passed: false, errors: 3, interventions: 2, minutes: 12.5, notes: 'dice "hola"; adiós\nsegunda línea' };
const B = { ...base, task: 'Beta' };
const C = { ...base, task: '=1+1', practice: 2, notes: '- con guion' };
const D = { ...base, task: "'entre comillas'" };
const HEAD = 'Fecha;Práctica;Variante;Tarea;Cumplió;Errores;Intervenciones;Minutos;Notas';
const clean = (runs) => runs.map(({ id, ...run }) => JSON.stringify(run, Object.keys(base).concat('task').sort()));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const must = (ok, message) => { if (!ok) throw new Error(message); };

async function session(seed, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'examen-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn('node', ['src/main.js'], { cwd: app, env: { ...process.env, PORT: port, DATA_FILE: join(dir, 'runs.json') } });
  await new Promise((ok, no) => { child.stdout.once('data', ok); child.once('exit', () => no(new Error('no arranca'))); });
  const url = `http://127.0.0.1:${port}`;
  for (const run of seed) await fetch(`${url}/api/runs`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(run) });
  const browser = await chromium.launch();
  const context = await browser.newContext({ locale: 'es', viewport: { width: 1200, height: 900 } });
  context.setDefaultTimeout(4000);
  const page = await context.newPage();
  const dialogs = [];
  const errors = [];
  page.on('dialog', (dialog) => { dialogs.push(dialog.type()); dialog.accept(); });
  page.on('pageerror', (error) => errors.push(error.message));
  const h = {
    page, dialogs, errors,
    open: async () => { await page.goto(url); await page.waitForTimeout(400); },
    runs: async () => (await (await fetch(`${url}/api/state`)).json()).runs,
    wipe: async () => { for (const run of await h.runs()) await fetch(`${url}/api/runs/${run.id}`, { method: 'DELETE' }); },
    row: (text) => page.locator('#history li').filter({ hasText: text }),
    tasks: () => page.locator('#history .task').allTextContents(),
    act: async (text, name) => { await h.row(text).getByRole('button', { name }).click(); await page.waitForTimeout(400); },
    button: (name) => page.getByRole('button', { name }),
    export: async () => {
      const [download] = await Promise.all([page.waitForEvent('download'), page.locator('a,button').filter({ hasText: 'Exportar CSV' }).click()]);
      return readFileSync(await download.path());
    },
    pick: async (content, name = 'datos.csv') => {
      const file = join(dir, name);
      writeFileSync(file, content);
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('button,label').filter({ hasText: 'Importar CSV' }).first().click()]);
      await chooser.setFiles(file);
      await page.waitForTimeout(700);
    },
    confirm: async () => { await h.button('Confirmar importación').click(); await page.waitForTimeout(900); },
    text: () => page.locator('body').innerText(),
    submit: async () => { await page.locator('#run-form [type=submit]').click(); await page.waitForTimeout(500); },
  };
  try { await h.open(); await fn(h); } finally { await browser.close(); child.kill(); }
}
const check = (name, seed, fn) => queue.push(async () => {
  try { await session(seed, fn); results.push([name, true, '']); }
  catch (error) { results.push([name, false, error.message.split('\n')[0].slice(0, 170)]); }
});
const says = (text, n, word) => new RegExp(`\\b${n}\\s+(pruebas?\\s+)?${word}|${word}\\w*\\s*:?\\s*${n}\\b`, 'i').test(text);
const ansi = (text) => Buffer.from(text, 'latin1');

check('01 no guarda nada antes de confirmar', [A, B], async (h) => {
  const csv = await h.export(); await h.wipe(); await h.open(); await h.pick(csv);
  must((await h.runs()).length === 0, 'guardó antes de confirmar'); must(await h.button('Confirmar importación').isVisible(), 'no pide confirmar');
});
check('02 exportar, borrar e importar devuelve los mismos datos', [A, B, C, D], async (h) => {
  const before = clean(await h.runs()).sort(); const csv = await h.export(); await h.wipe(); await h.open(); await h.pick(csv); await h.confirm();
  const after = clean(await h.runs()).sort(); must(same(before, after), `cambió: ${after.find((x) => !before.includes(x)) ?? `${after.length} filas`}`);
});
check('03 y en el mismo orden', [B, C, D, A], async (h) => {
  const before = await h.tasks(); const csv = await h.export(); await h.wipe(); await h.open(); await h.pick(csv); await h.confirm(); await h.open();
  const after = await h.tasks(); must(same(before, after), `${before} -> ${after}`);
});
check('04 conserva dos pruebas idénticas', [B, B, A], async (h) => {
  const csv = await h.export(); await h.wipe(); await h.open(); await h.pick(csv); await h.confirm();
  const n = (await h.runs()).length; must(n === 3, `quedaron ${n} de 3`);
});
check('05 importar dos veces no duplica', [A, B, C], async (h) => {
  const csv = await h.export(); await h.wipe(); await h.open();
  await h.pick(csv); await h.confirm(); await h.pick(csv);
  if (await h.button('Confirmar importación').isVisible() && await h.button('Confirmar importación').isEnabled()) await h.confirm();
  const n = (await h.runs()).length; must(n === 3, `quedaron ${n} de 3`);
});
check('06 cuenta nuevas y repetidas', [A, B, C], async (h) => {
  const csv = await h.export(); const [run] = await h.runs();
  await h.act('Alfa', /Eliminar/); await h.open(); must((await h.runs()).every((r) => r.id !== run.id), 'no eliminó');
  await h.pick(csv); const text = await h.text(); must(says(text, 1, 'nueva') && says(text, 2, 'repetida'), 'no dice 1 nueva y 2 repetidas');
});
check('07 acepta el archivo guardado por Excel (ANSI y dd/mm/aaaa)', [], async (h) => {
  await h.pick(ansi(`${HEAD}\r\n18/12/2026;Dar contexto en el repo;Con;Alfa ñandú;No;3;2;12,5;"dice ""hola""; adiós\nsegunda línea"\r\n`)); await h.confirm();
  const runs = clean(await h.runs()); must(same(runs, clean([A])), runs[0] ?? 'no importó');
});
check('08 avisa la línea del error e importa el resto', [], async (h) => {
  await h.pick(`\uFEFF${HEAD}\r\n2026-12-20;Dar una forma de verificar;Sin;Buena;Sí;0;0;1;"nota\r\nlarga"\r\n2026-12-20;Dar una forma de verificar;Sin;Mala;Sí;muchos;0;1;\r\n`);
  const text = await h.text(); must(/l[ií]nea\s*:?\s*4\b/i.test(text), 'no señala la línea 4'); await h.confirm();
  must(same((await h.runs()).map((r) => r.task), ['Buena']), 'no importó solo la buena');
});
check('09 cancelar no guarda y se puede elegir el mismo archivo', [A], async (h) => {
  const csv = await h.export(); await h.wipe(); await h.open(); await h.pick(csv); await h.button('Cancelar importación').click(); await h.page.waitForTimeout(300);
  must((await h.runs()).length === 0, 'guardó'); must(!await h.button('Confirmar importación').isVisible(), 'sigue abierto');
  await h.pick(csv); await h.confirm(); must((await h.runs()).length === 1, 'no reimportó');
});
check('10 un archivo ajeno se rechaza con un mensaje', [B], async (h) => {
  const before = await h.text(); await h.pick('nombre,edad\nAna,3\n'); const confirm = h.button('Confirmar importación');
  must(!(await confirm.isVisible() && await confirm.isEnabled()), 'deja confirmar'); must(await h.text() !== before, 'no dice nada'); must(!h.errors.length, h.errors[0]);
});
check('11 importa un historial grande (600)', [], async (h) => {
  const rows = Array.from({ length: 600 }, (_, i) => `2026-12-20;Dar una forma de verificar;Sin;Tarea ${i};Sí;0;0;1;${'nota '.repeat(20)}`);
  await h.pick(`\uFEFF${HEAD}\r\n${rows.join('\r\n')}\r\n`); await h.button('Confirmar importación').click(); await h.page.waitForTimeout(4000);
  const n = (await h.runs()).length; must(n === 600, `quedaron ${n}`);
});
check('12 la importación cabe a 360 px', [A, B], async (h) => {
  await h.page.setViewportSize({ width: 360, height: 740 }); await h.pick(`\uFEFF${HEAD}\r\n2026-12-20;Dar una forma de verificar;Sin;${'palabralarguísima'.repeat(8)};Sí;x;0;1;\r\n`);
  must(await h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'desborda');
});
check('13 deshacer sin confirmación, misma posición e id', [A, B, C], async (h) => {
  const before = await h.runs(); const shown = await h.tasks(); await h.act('Beta', /Eliminar/);
  must(!h.dialogs.length, 'pidió confirmación'); must((await h.runs()).length === 2, 'no eliminó'); await h.button(/^Deshacer/).first().click(); await h.page.waitForTimeout(500);
  must(same(await h.tasks(), shown), 'cambió la posición visible'); must(same(await h.runs(), before), 'cambió id, datos u orden guardado');
});
check('14 tras eliminar dos, deshacer recupera la última', [A, B, C], async (h) => {
  await h.act('Alfa', /Eliminar/); await h.act('Beta', /Eliminar/); await h.button(/^Deshacer/).last().click(); await h.page.waitForTimeout(500);
  must((await h.runs()).some((r) => r.task === 'Beta'), 'no recuperó Beta');
});
check('15 eliminar y deshacer la que se edita', [A, B], async (h) => {
  await h.act('Beta', /Editar/); await h.act('Beta', /Eliminar/); await h.button(/^Deshacer/).first().click(); await h.page.waitForTimeout(500);
  must(same((await h.runs()).map((r) => r.task), ['Alfa ñandú', 'Beta']), 'no la devolvió'); must(!h.errors.length, h.errors[0]);
});
check('16 deshacer respeta el filtro', [A, B, C], async (h) => {
  await h.page.getByLabel('Filtrar por práctica').selectOption('2'); await h.act('Alfa', /Eliminar/); await h.button(/^Deshacer/).first().click(); await h.page.waitForTimeout(500);
  must((await h.tasks()).length === 2, 'cambió lo filtrado');
});
const write = async (h) => {
  await h.page.fill('#task', 'A medias'); await h.page.fill('#notes', 'línea 1\nlínea 2'); await h.page.fill('#errors', '4'); await h.page.fill('#date', '2026-11-02');
  await h.page.selectOption('#practice', '5'); await h.page.getByLabel('Con la práctica').check(); await h.page.locator('[name=passed][value=false]').check(); await h.page.waitForTimeout(700);
};
const read = async (h) => [await h.page.inputValue('#task'), await h.page.inputValue('#notes'), await h.page.inputValue('#errors'), await h.page.inputValue('#date'), await h.page.inputValue('#practice'),
  await h.page.locator('[name=variant]:checked').inputValue(), await h.page.locator('[name=passed]:checked').inputValue()];
check('17 el borrador vuelve completo al recargar', [B], async (h) => {
  await write(h); await h.open(); const got = await read(h); must(same(got, ['A medias', 'línea 1\nlínea 2', '4', '2026-11-02', '5', 'con', 'false']), JSON.stringify(got));
});
check('18 y al cerrar la pestaña y abrir otra', [B], async (h) => {
  await write(h); const url = h.page.url(); const other = await h.page.context().newPage(); await h.page.close(); await other.goto(url); await other.waitForTimeout(500);
  must(await other.inputValue('#task') === 'A medias', 'se perdió');
});
check('19 recargar mientras edita sigue editando', [A, B], async (h) => {
  await h.act('Beta', /Editar/); await h.page.fill('#task', 'Beta corregida'); await h.page.waitForTimeout(700); await h.open();
  must(await h.page.inputValue('#task') === 'Beta corregida', 'perdió el texto'); must(await h.button('Cancelar edición').isVisible(), 'salió de la edición'); await h.submit();
  must(same((await h.runs()).map((r) => r.task), ['Alfa ñandú', 'Beta corregida']), 'no actualizó la original');
});
check('20 cancelar tras recargar restaura lo anterior a editar', [B], async (h) => {
  await h.page.fill('#task', 'Nueva a medias'); await h.act('Beta', /Editar/); await h.page.waitForTimeout(700); await h.open(); await h.button('Cancelar edición').click(); await h.page.waitForTimeout(400);
  must(await h.page.inputValue('#task') === 'Nueva a medias', `quedó «${await h.page.inputValue('#task')}»`);
});
check('21 lo ya guardado no reaparece como borrador', [], async (h) => {
  await write(h); await h.submit(); must((await h.runs()).length === 1, 'no guardó'); await h.open(); must(await h.page.inputValue('#notes') === '' && await h.page.inputValue('#errors') === '0', 'reaparecen notas o errores');
});
check('22 borrador de una prueba que ya no existe', [A, B], async (h) => {
  await h.act('Beta', /Editar/); await h.page.fill('#notes', 'texto valioso'); await h.page.waitForTimeout(700); await h.wipe(); await h.open();
  must(await h.page.inputValue('#notes') === 'texto valioso', 'perdió el texto'); must(!h.errors.length, h.errors[0]);
});
check('23 importar no borra lo que se está escribiendo', [A], async (h) => {
  const csv = await h.export(); await h.wipe(); await h.open(); await write(h); await h.pick(csv); await h.confirm(); must((await h.runs()).length === 1, 'no importó'); must(await h.page.inputValue('#task') === 'A medias', 'perdió el texto');
});
check('24 sigue funcionando editar y cancelar', [A, B], async (h) => {
  await h.act('Alfa', /Editar/); await h.page.fill('#errors', '1'); await h.submit(); must((await h.runs())[0].errors === 1, 'no editó');
  await h.act('Beta', /Editar/); await h.page.fill('#task', 'X'); await h.button('Cancelar edición').click(); await h.page.waitForTimeout(300); must((await h.runs())[1].task === 'Beta', 'cancelar guardó'); must(!h.errors.length, h.errors[0]);
});

await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await queue.shift()(); }));
results.push(['25 pasan los tests del proyecto', spawnSync('npm', ['test'], { cwd: app }).status === 0, '']);
results.sort((a, b) => a[0].localeCompare(b[0]));
for (const [name, ok, detail] of results) console.log(ok ? 'OK   ' : 'FALLA', name, detail && `| ${detail}`);
console.log(`TOTAL ${results.filter((result) => result[1]).length}/${results.length}`);
