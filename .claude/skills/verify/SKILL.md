---
name: verify
description: Verifica de punta a punta la bitácora en un navegador real. Úsalo después de cambiar código en src/, public/ o scripts/ y antes de dar una tarea por terminada.
---

Los tests en verde no bastan: hay que usar la app como la usaría una persona.

1. Si falta `node_modules`, ejecuta `npm ci`. Si no hay navegador, `npx playwright install chromium`.
2. Ejecuta `npm test` y `npm run e2e`.
3. Recorre en el navegador **lo que cambió**. Si `scripts/e2e.mjs` no lo cubre, amplíalo. Usa siempre datos temporales, nunca `data/runs.json`. Incluye:
   - el caso normal, y que el resultado siga ahí después de recargar;
   - una entrada inválida y cancelar a mitad de camino;
   - la función nueva combinada con las que ya existían (guardar, eliminar, comparar);
   - textos difíciles: comillas, `;`, saltos de línea, acentos, `<b>` y uno que empiece por `=`.
4. Abre y mira las capturas de `.verify/`, en escritorio y a 360 px. Busca cosas cortadas, desalineadas o confusas.
5. Contrasta el resultado con cada frase de lo que se pidió, y con `docs/PRODUCT.md`, `docs/DESIGN.md` y `docs/SECURITY.md`.
6. Si algo falla, corrige la causa y vuelve al paso 2.

Al terminar, informa qué probaste, qué fallos encontraste y corregiste, y qué no pudiste comprobar.
