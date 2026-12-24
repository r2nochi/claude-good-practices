import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** Guarda los registros en un archivo JSON. Si el archivo está dañado, falla en vez de pisarlo. */
export function createStore(file) {
  let runs = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
  if (!Array.isArray(runs)) throw new Error(`${file} no contiene una lista de registros`);

  const save = (next) => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(`${file}.tmp`, JSON.stringify(next, null, 2));
    renameSync(`${file}.tmp`, file);
    runs = next;
  };

  return {
    list: () => runs,
    add(run) {
      const saved = { id: randomUUID(), ...run };
      save([...runs, saved]);
      return saved;
    },
    remove(id) {
      const next = runs.filter((run) => run.id !== id);
      if (next.length === runs.length) return false;
      save(next);
      return true;
    },
  };
}
