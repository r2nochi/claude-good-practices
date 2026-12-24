# Buenas prácticas con Claude Code

Qué podemos aprender de cómo trabaja Boris Cherny, creador de Claude Code, comprobándolo en vez de copiarlo.

- [Manual](docs/manual.md): diez prácticas, cada una con su prueba.
- [Hilo original](docs/boris-cherny-claude-code-tips.md): la fuente.
- [Experimento 01](experimentos/01-verify/README.md): la misma tarea con y sin un skill `verify`.
- [Experimento 02](experimentos/02-verificar/README.md): una tarea más difícil, tres sesiones por lado.
- **Bitácora**: la app de este repo, para registrar las pruebas y compararlas.

## Usar la bitácora

Necesitas [Node.js](https://nodejs.org) 20 o posterior.

```bash
npm start
```

Abre http://localhost:3000. Tus datos quedan en `data/runs.json` y no se suben a Git.
