// Recorre la app real en un navegador, con datos temporales. Deja capturas en .verify/.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from '../src/server.js';
import { createStore } from '../src/store.js';

const dir = mkdtempSync(join(tmpdir(), 'bitacora-e2e-'));
const server = createServer(createStore(join(dir, 'runs.json')));
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
mkdirSync('.verify', { recursive: true });

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, locale: 'es' });
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.getByText('Todavía no hay pruebas.').waitFor();

  await page.getByRole('button', { name: 'Guardar prueba' }).click();
  await page.getByText('Describe la tarea').waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'task');

  const save = async (variant, errors, task) => {
    await page.getByLabel(variant).check();
    await page.getByLabel('Tarea', { exact: true }).fill(task);
    await page.getByLabel('Errores').fill(String(errors));
    const saved = page.waitForResponse((r) => r.request().method() === 'POST' && r.status() === 201);
    const reloaded = page.waitForResponse((r) => r.url().endsWith('/api/state'));
    await page.getByRole('button', { name: 'Guardar prueba' }).click();
    await saved;
    await reloaded;
  };
  const hostile = '<img src=x onerror=alert(1)>';
  for (const errors of [4, 3, 5]) await save('Sin la práctica', errors, hostile);
  for (const errors of [1, 0, 2]) await save('Con la práctica', errors, 'Corregir el total con cupones');
  await page.getByText('Adoptar', { exact: true }).waitFor();

  await page.reload();
  await page.getByText('Adoptar', { exact: true }).waitFor();
  assert.equal(await page.locator('.history li').count(), 6);
  assert.equal(await page.locator('.history img').count(), 0);
  await page.screenshot({ path: '.verify/escritorio.png', fullPage: true });

  await page.getByRole('button', { name: 'Eliminar' }).first().click();
  await page.getByText('Prueba eliminada.').waitFor();
  await page.getByText('Faltan datos', { exact: true }).waitFor();
  assert.equal(await page.locator('.history li').count(), 5);

  await page.setViewportSize({ width: 360, height: 740 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'desborda en móvil');
  const tops = await page.locator('.numbers input').evaluateAll((all) => all.map((i) => i.getBoundingClientRect().top));
  assert.equal(new Set(tops).size, 1, 'las casillas numéricas no están alineadas');
  await page.screenshot({ path: '.verify/movil.png', fullPage: true });
  assert.deepEqual(problems, []);
  console.log('E2E correcto. Capturas en .verify/');
} finally {
  await browser.close();
  server.close();
  rmSync(dir, { recursive: true, force: true });
}
