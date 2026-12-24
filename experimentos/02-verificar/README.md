# Experimento 02: ¿importa tener una forma de verificar?

**24 de diciembre de 2026, tres sesiones por variante. Resultado: empate, 25/25 en las seis.**

Todas recibieron [la misma tarea](tarea.txt) desde el commit `26eb982`. La tarea y el [examen](examen.mjs) se publicaron en el commit `2e8faae`, antes de lanzar ninguna sesión.

- **Con:** skill `verify`, recorrido en navegador (`npm run e2e`) y Playwright instalado en el repo.
- **Sin:** nada de lo anterior. Conserva los tests de reglas y API.

| Promedio de tres sesiones | Sin | Con |
|---|---|---|
| Examen oculto | 25/25 | 25/25 |
| Intervenciones humanas | 0 | 0 |
| Duración | 7,4 min | 7,7 min |
| Costo equivalente en API | 2,13 USD | 2,33 USD |
| Capturas que miró | 2 | 5 |
| Dejó un recorrido en navegador para la próxima vez | 0 de 3 | 3 de 3 |

Costo total: 13,39 USD equivalentes.

## Qué observamos

- **Quitar la verificación no evitó que verificara.** Las tres sesiones «sin» buscaron un navegador, encontraron el Playwright instalado en la máquina y escribieron un recorrido propio.
- **La diferencia estuvo en lo que quedó.** Las sesiones «sin» usaron un recorrido temporal que no forma parte de su resultado. Las sesiones «con» ampliaron el del repo, que servirá para el siguiente cambio.
- **El skill se cargó en 2 de 3 sesiones «con».** La otra ejecutó igualmente el recorrido.
- **Dos sesiones «con» contaron que verificar les descubrió un fallo:** la barra «Deshacer» ensanchaba la página en el móvil.

## Conclusión

Según la regla del manual, `verify` **no se adopta por mejorar una tarea suelta**: no bajó errores ni intervenciones. Queda por probar si ayuda a lo largo de varios cambios, cuando el recorrido guardado detecta algo que un cambio posterior rompe.

## Límites

- **El «sin» no quedó aislado.** La máquina tenía Playwright y Chromium instalados. En una sin ellos, el resultado podría ser distinto.
- El examen volvió a quedarse corto: con nota máxima en todas, no distingue entre variantes.
- Una comprobación de `sin-2` falló la primera vez con «no arranca» y pasó en dos repeticiones completas. Lo más probable es un choque entre los puertos aleatorios del examen. Se cuenta como aprobada.
- Ninguna sesión probó con Excel real; imitaron sus archivos.
- La misma sesión de Claude escribió la app, el skill y el examen. Tres sesiones por lado solo permiten ver diferencias grandes.

Los cambios de cada sesión están en [`resultados/`](resultados). No se han aplicado a la app.
