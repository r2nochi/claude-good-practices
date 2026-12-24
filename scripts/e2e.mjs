// Recorre la app real en un navegador, con datos temporales. Deja capturas en .verify/.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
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
  page.setDefaultTimeout(5_000); // Todo es local: si algo tarda más, es un fallo.
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  let acceptDialogs = true;
  const dialogs = [];
  page.on('dialog', (dialog) => {
    dialogs.push(dialog.message());
    return acceptDialogs ? dialog.accept() : dialog.dismiss();
  });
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

  // Editar: el borrador a medio escribir vuelve al terminar y no se crea otra prueba.
  const items = page.locator('.history li');
  const task = page.getByLabel('Tarea', { exact: true });
  const practice = page.getByLabel('Práctica', { exact: true });
  const title = page.locator('#form-title');
  const cancel = page.getByRole('button', { name: 'Cancelar edición' });
  const saveEdit = page.getByRole('button', { name: 'Guardar cambios' });
  const edit = (index) => items.nth(index).getByRole('button', { name: 'Editar' }).click();
  assert.equal(await cancel.isVisible(), false);
  await task.fill('Borrador');
  await edit(0);
  assert.equal(await title.textContent(), 'Editar prueba');
  assert.equal(await task.inputValue(), 'Corregir el total con cupones');
  assert.equal(await page.getByLabel('Con la práctica').isChecked(), true);
  assert.equal(await page.getByLabel('Errores').inputValue(), '0');

  // Descartar cambios avisa; si se rechaza el aviso, no se pierde nada.
  await task.fill('Sin guardar');
  acceptDialogs = false;
  await cancel.click();
  assert.match(dialogs.at(-1), /Descartar los cambios/);
  await edit(1);
  assert.equal(await task.inputValue(), 'Sin guardar');
  acceptDialogs = true;
  await cancel.click();
  assert.equal(await task.inputValue(), 'Borrador');
  assert.equal(await title.textContent(), 'Registrar una prueba');
  assert.equal(await page.getByText('Sin guardar').count(), 0);
  const asked = dialogs.length;
  await edit(0);
  await cancel.click();
  assert.equal(dialogs.length, asked, 'cancelar sin cambios no debe preguntar');

  // Una edición inválida no guarda ni sale de la edición.
  await edit(0);
  await task.fill('');
  await saveEdit.click();
  await page.getByText('Describe la tarea').waitFor();
  const hard = '=1+1; "días" <b>ñ</b>';
  await task.fill(hard);
  await page.getByLabel('Notas').fill('Línea uno; "cita"\nLínea dos: acción');
  await page.getByLabel('Minutos', { exact: true }).fill('2.5');
  await practice.selectOption('3');
  // Sin fullPage: mueve el scroll después de capturar y el clic siguiente cae fuera del botón.
  await page.screenshot({ path: '.verify/edicion.png' });
  await saveEdit.click();
  await page.getByText('Cambios guardados.').waitFor();
  assert.equal(await task.inputValue(), 'Borrador');
  await page.reload();
  await items.first().waitFor();
  assert.equal(await items.count(), 5);
  assert.equal(await items.filter({ hasText: hard }).count(), 1);
  assert.equal(await page.locator('.history b').count(), 0);

  // Exportar descarga solo lo filtrado.
  const filter = page.getByLabel('Filtrar por práctica');
  const exportButton = page.getByRole('button', { name: 'Exportar CSV' });
  const exportCsv = async () => {
    const download = page.waitForEvent('download');
    await exportButton.click();
    const file = await download;
    return { name: file.suggestedFilename(), text: readFileSync(await file.path(), 'utf8') };
  };
  assert.equal(await filter.locator('option:checked').textContent(), 'Todas');
  assert.equal((await exportCsv()).text.split('\r\n').length, 7);
  await filter.selectOption('3');
  assert.equal(await items.count(), 1);
  const csv = await exportCsv();
  assert.match(csv.name, /^bitacora-practica-3-\d{4}-\d\d-\d\d\.csv$/);
  assert.equal(csv.text.split('\r\n').length, 3);
  assert.ok(csv.text.startsWith('\uFEFFFecha;Práctica;'));
  assert.ok(csv.text.endsWith(
    ';Pedir objetivos, no pasos;Con;"\'=1+1; ""días"" <b>ñ</b>";Sí;0;0;2,5;"Línea uno; ""cita""\nLínea dos: acción"\r\n',
  ), csv.text);
  await page.screenshot({ path: '.verify/filtro.png', fullPage: true });

  // Al guardar otra práctica con el filtro puesto, se explica por qué no aparece.
  await save('Sin la práctica', 1, 'Otra práctica');
  await page.getByText('No aparece en el historial').waitFor();
  assert.equal(await items.count(), 1);

  // Mover la prueba a otra práctica la saca del filtro, y la lista vacía se explica.
  await edit(0);
  await practice.selectOption('4');
  await saveEdit.click();
  await page.getByText('No hay pruebas de esta práctica').waitFor();
  assert.equal(await exportButton.isDisabled(), true);

  // Eliminar la prueba que se está editando cierra la edición.
  await filter.selectOption('4');
  await edit(0);
  await items.first().getByRole('button', { name: 'Eliminar' }).click();
  await page.getByText('Prueba eliminada.').waitFor();
  assert.equal(await title.textContent(), 'Registrar una prueba');
  assert.equal(await cancel.isVisible(), false);
  await filter.selectOption('');
  assert.equal(await items.count(), 5);

  await page.setViewportSize({ width: 360, height: 740 });
  await edit(0);
  const box = await title.boundingBox();
  assert.ok(box.y >= 0 && box.y < 740, 'en móvil no se ve el formulario al editar');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'desborda en móvil');
  const tops = await page.locator('.numbers input').evaluateAll((all) => all.map((i) => i.getBoundingClientRect().top));
  assert.equal(new Set(tops).size, 1, 'las casillas numéricas no están alineadas');
  await page.screenshot({ path: '.verify/movil.png', fullPage: true });
  assert.deepEqual(problems, []);
  console.log('E2E correcto. Capturas en .verify/');
} catch (error) {
  const page = browser.contexts()[0]?.pages()[0];
  await page?.screenshot({ path: '.verify/fallo.png', fullPage: true });
  console.error('Estado al fallar:', await page?.locator('#status').textContent());
  throw error;
} finally {
  await browser.close();
  server.close();
  rmSync(dir, { recursive: true, force: true });
}
