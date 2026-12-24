import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toCsv } from '../public/csv.js';
import { PRACTICES } from '../src/practices.js';

const run = {
  date: '2026-12-24', practice: 1, variant: 'sin', task: 'Tarea',
  passed: false, errors: 1, interventions: 2, minutes: 2.5, notes: '',
};
const HEADER = '\uFEFFFecha;Práctica;Variante;Tarea;Cumplió;Errores;Intervenciones;Minutos;Notas\r\n';

test('escribe BOM, punto y coma, CRLF y coma decimal', () => {
  assert.equal(toCsv([run], PRACTICES),
    `${HEADER}2026-12-24;Dar una forma de verificar;Sin;Tarea;No;1;2;2,5;\r\n`);
  assert.equal(toCsv([], PRACTICES), HEADER);
});

test('protege comillas, separadores y saltos de línea', () => {
  const csv = toCsv([{ ...run, task: 'a;"b"', notes: 'uno\ndos' }], PRACTICES);
  assert.ok(csv.includes(';"a;""b""";No;'));
  assert.ok(csv.endsWith(';"uno\ndos"\r\n'));
});

test('ningún texto se interpreta como fórmula', () => {
  for (const start of ['=', '+', '-', '@']) {
    assert.ok(toCsv([{ ...run, task: `${start}1` }], PRACTICES).includes(`;'${start}1;`));
    assert.ok(toCsv([{ ...run, notes: `${start}1` }], PRACTICES).endsWith(`;'${start}1\r\n`));
  }
});
