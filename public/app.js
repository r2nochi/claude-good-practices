import { toCsv } from './csv.js';

const form = document.querySelector('#run-form');
const formTitle = document.querySelector('#form-title');
const submitButton = form.querySelector('[type=submit]');
const cancelButton = document.querySelector('#cancel-edit');
const filter = document.querySelector('#filter');
const exportButton = document.querySelector('#export');
const statusLine = document.querySelector('#status');
const number = new Intl.NumberFormat('es', { maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat('es', { style: 'percent', maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeZone: 'UTC' });

const VERDICTS = {
  'faltan-datos': 'Faltan datos',
  adoptar: 'Adoptar',
  revisar: 'Revisar',
  descartar: 'Descartar',
};
const METRICS = [
  ['Cumplió', 'passed', percent],
  ['Errores', 'errors', number],
  ['Intervenciones', 'interventions', number],
  ['Minutos tuyos', 'minutes', number],
];

let state = { practices: [], runs: [] };
// Mientras se edita: { id, original, draft }. `draft` es lo que había en el formulario antes de empezar.
let editing = null;

// Los textos del usuario entran siempre como texto, nunca como HTML.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function say(message, isError = false) {
  statusLine.textContent = message;
  statusLine.classList.toggle('error', isError);
}

async function api(path, options) {
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error('No hay conexión con la bitácora. Comprueba que siga abierta e inténtalo de nuevo.');
  }
  const body = response.status === 204 ? null : await response.json();
  if (response.ok) return body;
  throw Object.assign(new Error(body.error ?? 'Revisa los campos marcados.'), { fields: body.errors });
}

function today() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function comparison(item, minRuns) {
  const missing = ['sin', 'con']
    .filter((key) => item[key].n < minRuns)
    .map((key) => `${minRuns - item[key].n} ${key}`);
  const cell = (stats, key, format) => el('td', {}, stats.n ? format.format(stats[key]) : '–');
  return el('article', { className: 'comparison' },
    el('div', { className: 'comparison-head' },
      el('h3', {}, item.name),
      el('span', { className: `verdict ${item.verdict}` }, VERDICTS[item.verdict])),
    el('table', {},
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col' }, 'Promedio'),
        el('th', { scope: 'col' }, `Sin (${item.sin.n})`),
        el('th', { scope: 'col', className: 'with' }, `Con (${item.con.n})`))),
      el('tbody', {}, ...METRICS.map(([label, key, format]) => {
        const withCell = cell(item.con, key, format);
        withCell.className = 'with';
        return el('tr', {}, el('th', { scope: 'row' }, label), cell(item.sin, key, format), withCell);
      }))),
    missing.length ? el('p', { className: 'muted' }, `Para decidir faltan pruebas: ${missing.join(' y ')}.`) : '');
}

function historyItem(run, practices) {
  const edit = el('button', { type: 'button', className: 'quiet' }, 'Editar');
  edit.setAttribute('aria-label', `Editar la prueba «${run.task}»`);
  edit.dataset.edit = run.id;
  edit.addEventListener('click', () => startEdit(run));
  const remove = el('button', { type: 'button', className: 'quiet remove' }, 'Eliminar');
  remove.setAttribute('aria-label', `Eliminar la prueba «${run.task}»`);
  remove.addEventListener('click', async () => {
    if (!confirm(`¿Eliminar la prueba «${run.task}»? No se puede deshacer.`)) return;
    try {
      await api(`/api/runs/${run.id}`, { method: 'DELETE' });
      if (editing?.id === run.id) stopEdit();
      await refresh();
      say('Prueba eliminada.');
    } catch (error) {
      say(error.message, true);
    }
  });
  const facts = [
    run.passed ? 'cumplió' : 'no cumplió',
    `${run.errors} ${run.errors === 1 ? 'error' : 'errores'}`,
    `${run.interventions} ${run.interventions === 1 ? 'intervención' : 'intervenciones'}`,
    `${number.format(run.minutes)} min`,
  ].join(', ');
  return el('li', {},
    el('div', {},
      el('p', { className: 'task' }, run.task),
      el('p', {}, el('span', { className: `variant ${run.variant}` }, run.variant === 'con' ? 'Con' : 'Sin'), ` ${facts}`),
      el('p', { className: 'muted' },
        `${practices.find((p) => p.id === run.practice)?.name}, ${dateFormat.format(new Date(run.date))}`),
      run.notes ? el('p', { className: 'notes' }, run.notes) : ''),
    el('div', { className: 'actions' }, edit, remove));
}

async function refresh() {
  state = await api('/api/state');
  const { practices, minRuns, summary } = state;
  if (!form.practice.options.length) {
    for (const select of [form.practice, filter]) {
      select.append(...practices.map((p) => el('option', { value: p.id }, `${p.id}. ${p.name}`)));
    }
  }
  document.querySelector('#summary').replaceChildren(
    ...(summary.length
      ? summary.map((item) => comparison(item, minRuns))
      : [empty('Guarda tu primera prueba para empezar a comparar.')]));
  renderHistory();
}

const empty = (text) => el('p', { className: 'muted' }, text);
const hiddenByFilter = (practice) => filter.value !== '' && Number(filter.value) !== practice;

function visibleRuns() {
  // Lo último registrado primero, también entre pruebas del mismo día.
  return state.runs
    .filter((run) => !hiddenByFilter(run.practice))
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date));
}

function renderHistory() {
  const visible = visibleRuns();
  exportButton.disabled = !visible.length;
  document.querySelector('#history').replaceChildren(
    visible.length
      ? el('ul', { className: 'history' }, ...visible.map((run) => historyItem(run, state.practices)))
      : empty(state.runs.length
        ? 'No hay pruebas de esta práctica. Elige «Todas» para ver las demás.'
        : 'Todavía no hay pruebas.'));
}

const readForm = () => Object.fromEntries(new FormData(form));

function fillForm(values) {
  for (const [name, value] of Object.entries(values)) form.elements[name].value = String(value);
}

function confirmDiscard() {
  const changed = editing && JSON.stringify(readForm()) !== editing.original;
  return !changed || confirm('¿Descartar los cambios que hiciste en esta prueba?');
}

function startEdit({ id, ...run }) {
  if (submitButton.disabled) return; // Hay un guardado en curso.
  if (editing?.id !== id) {
    if (!confirmDiscard()) return;
    const draft = editing?.draft ?? readForm();
    showErrors();
    fillForm(run);
    editing = { id, original: JSON.stringify(readForm()), draft };
    formTitle.textContent = 'Editar prueba';
    submitButton.textContent = 'Guardar cambios';
    cancelButton.hidden = false;
    say('');
  }
  formTitle.scrollIntoView();
  form.task.focus({ preventScroll: true });
}

/** Sale de la edición y devuelve al formulario lo que había antes de empezarla. */
function stopEdit() {
  showErrors();
  fillForm(editing.draft);
  editing = null;
  formTitle.textContent = 'Registrar una prueba';
  submitButton.textContent = 'Guardar prueba';
  cancelButton.hidden = true;
}

/** Vuelve a la prueba en el historial o, si el filtro la oculta, al mensaje de estado. */
function focusRun(id) {
  (document.querySelector(`[data-edit="${CSS.escape(id)}"]`) ?? statusLine).focus();
}

function showErrors(fields = {}) {
  form.querySelectorAll('.field-error').forEach((node) => node.remove());
  form.querySelectorAll('[aria-invalid]').forEach((node) => {
    node.removeAttribute('aria-invalid');
    node.removeAttribute('aria-describedby');
  });
  for (const [name, message] of Object.entries(fields)) {
    const input = form.querySelector(`#${name}`);
    if (!input) continue;
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', `${name}-error`);
    input.after(el('p', { id: `${name}-error`, className: 'field-error' }, message));
  }
  form.querySelector('[aria-invalid]')?.focus();
}

const toNumber = (value) => (value.trim() === '' ? null : Number(value));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = readForm();
  const id = editing?.id;
  submitButton.disabled = cancelButton.disabled = true;
  try {
    const saved = await api(id ? `/api/runs/${id}` : '/api/runs', {
      method: id ? 'PUT' : 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ...data,
        practice: Number(data.practice),
        passed: data.passed === 'true',
        errors: toNumber(data.errors),
        interventions: toNumber(data.interventions),
        minutes: toNumber(data.minutes),
      }),
    });
    if (id) {
      if (editing) stopEdit();
    } else {
      showErrors();
      // Se conservan práctica, tarea y fecha: lo normal es registrar enseguida la otra variante.
      fillForm({ errors: 0, interventions: 0, minutes: 0, notes: '' });
    }
    await refresh();
    say((id ? 'Cambios guardados.' : 'Prueba guardada.')
      + (hiddenByFilter(saved.practice) ? ' No aparece en el historial porque el filtro muestra otra práctica.' : ''));
    if (id) focusRun(id);
  } catch (error) {
    say(error.message, true);
    showErrors(error.fields);
  } finally {
    submitButton.disabled = cancelButton.disabled = false;
  }
});

cancelButton.addEventListener('click', () => {
  if (!confirmDiscard()) return;
  const { id } = editing;
  stopEdit();
  say('Edición cancelada. La prueba queda como estaba.');
  focusRun(id);
});

filter.addEventListener('change', renderHistory);

exportButton.addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([toCsv(visibleRuns(), state.practices)], { type: 'text/csv;charset=utf-8' }));
  const scope = filter.value ? `-practica-${filter.value}` : '';
  el('a', { href: url, download: `bitacora${scope}-${today()}.csv` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
});

form.date.value = today();
refresh().catch((error) => say(error.message, true));
