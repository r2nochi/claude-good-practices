import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { PRACTICES } from './practices.js';
import { MIN_RUNS, parseRun, summarize } from './runs.js';

const MAX_BODY = 16 * 1024;
const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/csv.js': ['csv.js', 'text/javascript; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
};
const LOCAL_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const json = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
};

async function readJson(req) {
  // Exigir JSON impide que un formulario de otra web escriba en la bitácora.
  if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) {
    throw new HttpError(415, 'Envía los datos como JSON.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new HttpError(413, 'Los datos son demasiado grandes.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'El JSON no es válido.');
  }
}

async function handle(req, res, store) {
  // Comprobar Host evita que otra web llegue aquí mediante DNS rebinding.
  if (!LOCAL_HOST.test(req.headers.host ?? '')) throw new HttpError(403, 'Host no permitido.');
  const { pathname } = new URL(req.url, 'http://localhost');
  const route = `${req.method} ${pathname}`;

  if (req.method === 'GET' && Object.hasOwn(STATIC, pathname)) {
    const [name, type] = STATIC[pathname];
    const body = await readFile(new URL(`../public/${name}`, import.meta.url));
    res.writeHead(200, { 'content-type': type });
    return res.end(body);
  }
  if (route === 'GET /api/state') {
    const runs = store.list();
    return json(res, 200, { practices: PRACTICES, minRuns: MIN_RUNS, runs, summary: summarize(runs) });
  }
  if (route === 'POST /api/runs') {
    const { run, errors } = parseRun(await readJson(req));
    return errors ? json(res, 422, { errors }) : json(res, 201, store.add(run));
  }
  const match = pathname.match(/^\/api\/runs\/([\w-]+)$/);
  if (req.method === 'PUT' && match) {
    const { run, errors } = parseRun(await readJson(req));
    if (errors) return json(res, 422, { errors });
    const saved = store.update(match[1], run);
    if (!saved) throw new HttpError(404, 'Esa prueba ya no existe. Copia lo que necesites y cancela la edición.');
    return json(res, 200, saved);
  }
  if (req.method === 'DELETE' && match) {
    if (!store.remove(match[1])) throw new HttpError(404, 'Ese registro ya no existe.');
    res.writeHead(204);
    return res.end();
  }
  throw new HttpError(404, 'No encontrado.');
}

export function createServer(store) {
  return http.createServer((req, res) => {
    res.setHeader('content-security-policy', "default-src 'self'; frame-ancestors 'none'");
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('cache-control', 'no-store');
    handle(req, res, store).catch((error) => {
      if (!error.status) console.error(error);
      json(res, error.status ?? 500, { error: error.status ? error.message : 'Error interno.' });
    });
  });
}
