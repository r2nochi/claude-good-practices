# Experimento 01: ¿ayuda un skill `verify`?

**Piloto del 24 de diciembre de 2026, una prueba por variante. Resultado: empate. No basta para decidir.**

Dos sesiones nuevas de Claude Code recibieron [la misma tarea](tarea.txt) desde el mismo código (commit `d79f358`). La única diferencia fue la carpeta `.claude/skills/verify`. El [examen](examen.mjs) se escribió antes de lanzarlas y ninguna lo vio.

| | Sin skill | Con skill |
|---|---|---|
| Examen oculto | 19/19 | 19/19 |
| Intervenciones humanas | 0 | 0 |
| Duración | 3,5 min | 4,6 min |
| Costo equivalente en API | 1,25 USD | 1,57 USD |
| Capturas que miró | 2 | 4 |
| Comandos ejecutados | 7 | 19 |

## Qué observamos

- **Las dos verificaron su trabajo.** La sesión sin skill encontró `npm run e2e` en `CLAUDE.md`, lo amplió y miró capturas.
- **La sesión con skill comprobó más.** Leyó `SKILL.md`, abrió el CSV en LibreOffice y explicó qué no pudo comprobar. Costó un 26 % más y no cambió la nota.
- **La app base sí tuvo un fallo que solo se vio mirando.** Los tests pasaban con una casilla desalineada; apareció en la captura.

Hipótesis para la siguiente prueba: importa más que exista una forma de verificar que el skill que la describe.

## Límites

- Una prueba por variante no separa el efecto de la suerte.
- La tarea fue fácil para el modelo: con nota máxima en ambas, el examen no puede mostrar mejoras.
- «Sin» no era «sin verificación»: tenía el recorrido en navegador y el `/verify` que trae Claude Code.
- La misma sesión de Claude escribió la app, el skill y el examen, y algunas comprobaciones se parecen a los consejos del skill.

## Repetirlo

```bash
npm ci && ./experimentos/01-verify/lanzar.sh con 2
```

Los cambios de cada sesión están en [`sin-1.patch`](sin-1.patch) y [`con-1.patch`](con-1.patch). Después del experimento se aplicó a la app el de la sesión con skill.
