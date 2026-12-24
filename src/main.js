import { fileURLToPath } from 'node:url';
import { createServer } from './server.js';
import { createStore } from './store.js';

const port = Number(process.env.PORT ?? 3000);
const file = process.env.DATA_FILE ?? fileURLToPath(new URL('../data/runs.json', import.meta.url));

const server = createServer(createStore(file));
server.listen(port, '127.0.0.1', () => {
  console.log(`Bitácora lista en http://localhost:${server.address().port}`);
});
