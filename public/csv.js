const COLUMNS = ['Fecha', 'Práctica', 'Variante', 'Tarea', 'Cumplió', 'Errores', 'Intervenciones', 'Minutos', 'Notas'];

// Excel ejecuta como fórmula el texto que empieza así; el apóstrofo hace que lo trate como texto.
const safeText = (text) => (/^\s*[=+\-@＝＋－＠]/.test(text) ? `'${text}` : text);
const quote = (text) => (/[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);
// Coma decimal, como en el resto de la app: con punto, Excel en español puede leer 2.5 como una fecha.
const decimal = (value) => String(value).replace('.', ',');

/** CSV para Excel en español: punto y coma, CRLF y BOM para que reconozca los acentos. */
export function toCsv(runs, practices) {
  const rows = runs.map((run) => [
    run.date,
    practices.find((p) => p.id === run.practice)?.name ?? '',
    run.variant === 'con' ? 'Con' : 'Sin',
    safeText(run.task),
    run.passed ? 'Sí' : 'No',
    String(run.errors),
    String(run.interventions),
    decimal(run.minutes),
    safeText(run.notes ?? ''),
  ]);
  return `\uFEFF${[COLUMNS, ...rows].map((row) => `${row.map(quote).join(';')}\r\n`).join('')}`;
}
