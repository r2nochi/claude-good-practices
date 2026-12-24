import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseRun, summarize } from '../src/runs.js';

export const valid = {
  date: '2026-12-24', practice: 1, variant: 'con', task: ' Arreglar total ',
  passed: true, errors: 1, interventions: 0, minutes: 2.5, notes: '',
};
const runs = (variant, n, extra = {}) => Array.from({ length: n }, () => ({ ...valid, variant, ...extra }));
const verdictOf = (sin, con) => summarize([...runs('sin', 3, sin), ...runs('con', 3, con)])[0].verdict;

test('limpia un registro válido y descarta campos desconocidos', () => {
  const { run } = parseRun({ ...valid, id: 'x', extra: 1 });
  assert.equal(run.task, 'Arreglar total');
  assert.deepEqual(Object.keys(run).filter((key) => ['id', 'extra'].includes(key)), []);
});

test('rechaza valores inválidos campo por campo', () => {
  const cases = {
    date: '2026-02-30', practice: 99, variant: 'otra', task: '  ', passed: 'true',
    errors: 1.5, interventions: -1, minutes: null, notes: 'x'.repeat(1001),
  };
  for (const [field, value] of Object.entries(cases)) {
    assert.deepEqual(Object.keys(parseRun({ ...valid, [field]: value }).errors), [field]);
  }
  assert.ok(parseRun(null).errors);
});

test('no decide con menos de tres pruebas por variante', () => {
  const [item] = summarize([...runs('sin', 3, { errors: 9 }), ...runs('con', 2)]);
  assert.equal(item.verdict, 'faltan-datos');
});

test('aplica la regla del manual', () => {
  assert.equal(verdictOf({ errors: 4 }, { errors: 1 }), 'adoptar');
  assert.equal(verdictOf({ errors: 1 }, { errors: 1 }), 'descartar');
  assert.equal(verdictOf({ errors: 4 }, { errors: 1, interventions: 2 }), 'revisar');
  assert.equal(verdictOf({ errors: 4 }, { errors: 1, passed: false }), 'revisar');
});
