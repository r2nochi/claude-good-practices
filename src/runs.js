import { PRACTICES } from './practices.js';

export const MIN_RUNS = 3;

const isDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};
const isCount = (value) => Number.isInteger(value) && value >= 0 && value <= 999;

/** Devuelve { run } con los campos limpios o { errors } con un mensaje por campo. */
export function parseRun(input) {
  const body = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const errors = {};
  const task = typeof body.task === 'string' ? body.task.trim() : '';
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';

  if (!isDate(body.date)) errors.date = 'Escribe una fecha válida.';
  if (!PRACTICES.some((p) => p.id === body.practice)) errors.practice = 'Elige una práctica.';
  if (!['sin', 'con'].includes(body.variant)) errors.variant = 'Elige si fue sin o con la práctica.';
  if (!task || task.length > 200) errors.task = 'Describe la tarea en 200 caracteres o menos.';
  if (typeof body.passed !== 'boolean') errors.passed = 'Indica si cumplió.';
  if (!isCount(body.errors)) errors.errors = 'Escribe un número entero de 0 a 999.';
  if (!isCount(body.interventions)) errors.interventions = 'Escribe un número entero de 0 a 999.';
  if (typeof body.minutes !== 'number' || !(body.minutes >= 0 && body.minutes <= 1440)) {
    errors.minutes = 'Escribe los minutos, de 0 a 1440.';
  }
  if (notes.length > 1000) errors.notes = 'Usa 1000 caracteres o menos.';
  if (Object.keys(errors).length) return { errors };

  const { date, practice, variant, passed, interventions, minutes } = body;
  return { run: { date, practice, variant, task, passed, errors: body.errors, interventions, minutes, notes } };
}

function stats(runs) {
  const n = runs.length;
  if (!n) return { n };
  const mean = (key) => runs.reduce((sum, run) => sum + Number(run[key]), 0) / n;
  return {
    n,
    passed: mean('passed'),
    errors: mean('errors'),
    interventions: mean('interventions'),
    minutes: mean('minutes'),
  };
}

/** Regla del manual: adoptar si baja errores o intervenciones sin empeorar lo demás. */
export function verdict(without, withPractice) {
  if (without.n < MIN_RUNS || withPractice.n < MIN_RUNS) return 'faltan-datos';
  const keys = ['errors', 'interventions'];
  const better = keys.some((key) => withPractice[key] < without[key]);
  const worse =
    keys.some((key) => withPractice[key] > without[key]) || withPractice.passed < without.passed;
  if (!better) return 'descartar';
  return worse ? 'revisar' : 'adoptar';
}

export function summarize(runs) {
  return PRACTICES.flatMap(({ id, name }) => {
    const own = runs.filter((run) => run.practice === id);
    if (!own.length) return [];
    const sin = stats(own.filter((run) => run.variant === 'sin'));
    const con = stats(own.filter((run) => run.variant === 'con'));
    return [{ practice: id, name, sin, con, verdict: verdict(sin, con) }];
  });
}
