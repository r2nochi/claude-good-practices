# Bitácora de prácticas

App local para registrar tareas hechas con y sin una práctica de Claude Code y compararlas.
Node 20 o posterior, sin dependencias en producción ni paso de compilación.

- `npm start`: abre la app en http://localhost:3000. Acepta `PORT` y `DATA_FILE`.
- `npm test`: reglas y API.
- `npm run e2e`: recorrido en navegador con datos temporales.

## Dónde está cada cosa

- `src/runs.js`: validación, promedios y veredicto. `src/server.js`: rutas. `src/store.js`: archivo JSON.
- `public/`: interfaz en HTML, CSS y JavaScript sin framework.
- `docs/manual.md`: las prácticas. Su numeración coincide con `src/practices.js`.

## Antes de cambiar

- Una función del producto: lee `docs/PRODUCT.md`.
- La interfaz: lee `docs/DESIGN.md`.
- Rutas, datos o textos escritos por el usuario: lee `docs/SECURITY.md`.

Interfaz y documentación en español; nombres del código en inglés.
