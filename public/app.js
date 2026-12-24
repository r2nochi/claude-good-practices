const form = document.querySelector('#run-form');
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
  const remove = el('button', { type: 'button', className: 'quiet' }, 'Eliminar');
  remove.setAttribute('aria-label', `Eliminar la prueba «${run.task}»`);
  remove.addEventListener('click', async () => {
    if (!confirm(`¿Eliminar la prueba «${run.task}»? No se puede deshacer.`)) return;
    try {
      await api(`/api/runs/${run.id}`, { method: 'DELETE' });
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
    remove);
}

async function refresh() {
  const { practices, minRuns, runs, summary } = await api('/api/state');
  if (!form.practice.options.length) {
    form.practice.append(...practices.map((p) => el('option', { value: p.id }, `${p.id}. ${p.name}`)));
  }
  const empty = (text) => el('p', { className: 'muted' }, text);
  document.querySelector('#summary').replaceChildren(
    ...(summary.length
      ? summary.map((item) => comparison(item, minRuns))
      : [empty('Guarda tu primera prueba para empezar a comparar.')]));
  // Lo último registrado primero, también entre pruebas del mismo día.
  const ordered = [...runs].reverse().sort((a, b) => b.date.localeCompare(a.date));
  document.querySelector('#history').replaceChildren(
    ordered.length
      ? el('ul', { className: 'history' }, ...ordered.map((run) => historyItem(run, practices)))
      : empty('Todavía no hay pruebas.'));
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
  const data = Object.fromEntries(new FormData(form));
  const button = form.querySelector('[type=submit]');
  button.disabled = true;
  try {
    await api('/api/runs', {
      method: 'POST',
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
    showErrors();
    // Se conservan práctica, tarea y fecha: lo normal es registrar enseguida la otra variante.
    for (const name of ['errors', 'interventions', 'minutes']) form.elements[name].value = '0';
    form.notes.value = '';
    await refresh();
    say('Prueba guardada.');
  } catch (error) {
    say(error.message, true);
    showErrors(error.fields);
  } finally {
    button.disabled = false;
  }
});

form.date.value = today();
refresh().catch((error) => say(error.message, true));
