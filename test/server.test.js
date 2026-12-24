import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { createServer } from '../src/server.js';
import { createStore } from '../src/store.js';

const dir = mkdtempSync(join(tmpdir(), 'bitacora-'));
const file = join(dir, 'runs.json');
const run = {
  date: '2026-12-24', practice: 1, variant: 'sin', task: 'Tarea',
  passed: true, errors: 0, interventions: 0, minutes: 1, notes: '',
};
let server;
let base;

before(async () => {
  server = createServer(createStore(file));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
  server.close();
  rmSync(dir, { recursive: true });
});

const post = (body, type = 'application/json') =>
  fetch(`${base}/api/runs`, { method: 'POST', headers: { 'content-type': type }, body });

test('guarda en disco, resume y elimina', async () => {
  const created = await post(JSON.stringify(run));
  assert.equal(created.status, 201);
  const { id } = await created.json();
  assert.equal(createStore(file).list()[0].id, id);
  const state = await (await fetch(`${base}/api/state`)).json();
  assert.equal(state.summary[0].sin.n, 1);
  assert.equal((await fetch(`${base}/api/runs/${id}`, { method: 'DELETE' })).status, 204);
  assert.equal((await fetch(`${base}/api/runs/${id}`, { method: 'DELETE' })).status, 404);
  assert.deepEqual(createStore(file).list(), []);
});

test('actualiza una prueba sin crear otra ni cambiar su lugar', async () => {
  const put = (id, body, type = 'application/json') =>
    fetch(`${base}/api/runs/${id}`, { method: 'PUT', headers: { 'content-type': type }, body });
  const { id } = await (await post(JSON.stringify(run))).json();
  const other = await (await post(JSON.stringify(run))).json();
  const updated = await put(id, JSON.stringify({ ...run, id: 'otro', task: 'Corregida', errors: 2 }));
  assert.equal(updated.status, 200);
  const expected = [{ id, ...run, task: 'Corregida', errors: 2 }, other];
  assert.deepEqual(createStore(file).list(), expected);

  const invalid = await put(id, JSON.stringify({ ...run, task: '' }));
  assert.equal(invalid.status, 422);
  assert.deepEqual(Object.keys((await invalid.json()).errors), ['task']);
  assert.equal((await put(id, JSON.stringify(run), 'text/plain')).status, 415);
  assert.equal((await put('no-existe', JSON.stringify(run))).status, 404);
  assert.deepEqual(createStore(file).list(), expected);
  for (const item of expected) await fetch(`${base}/api/runs/${item.id}`, { method: 'DELETE' });
});

test('rechaza peticiones inválidas', async () => {
  assert.equal((await post('{}')).status, 422);
  assert.equal((await post('{')).status, 400);
  assert.equal((await post(JSON.stringify(run), 'text/plain')).status, 415);
  assert.equal((await post(JSON.stringify({ notes: 'x'.repeat(20_000) }))).status, 413);
  assert.equal((await fetch(`${base}/package.json`)).status, 404);
});

test('rechaza un Host ajeno', async () => {
  const status = await new Promise((resolve, reject) => {
    http.get(`${base}/api/state`, { headers: { host: 'malo.example' } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    }).on('error', reject);
  });
  assert.equal(status, 403);
});

test('no pisa un archivo dañado', () => {
  const broken = join(dir, 'broken.json');
  writeFileSync(broken, '{roto');
  assert.throws(() => createStore(broken));
  assert.equal(readFileSync(broken, 'utf8'), '{roto');
});
