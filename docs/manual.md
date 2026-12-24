# Manual de buenas prácticas con Claude Code

Guía práctica basada en [cómo usa Claude Code su creador, Boris Cherny](boris-cherny-claude-code-tips.md), contrastada con la [documentación oficial](https://code.claude.com/docs/llms.txt) el 24 de diciembre de 2026.

Los consejos de Boris son su experiencia personal, no mediciones. Por eso cada práctica incluye una prueba para comprobar si te sirve a ti.

## Por dónde empezar

El orden no es el del hilo: va de lo que da más seguridad a lo que da más autonomía. Conviene que Claude sepa comprobar su trabajo antes de dejarlo trabajar solo.

| Paso | Práctica | Consejo de Boris |
|---|---|---|
| 1 | [Dar una forma de verificar](#1-dar-una-forma-de-verificar) | 4 |
| 2 | [Dar contexto en el repo](#2-dar-contexto-en-el-repo) | 8 |
| 3 | [Pedir objetivos, no pasos](#3-pedir-objetivos-no-pasos) | 6, 10, 12 |
| 4 | [Conectar tus herramientas](#4-conectar-tus-herramientas) | 7 |
| 5 | [Usar el modo automático](#5-usar-el-modo-automático) | 3 |
| 6 | [Revisar el código con Claude](#6-revisar-el-código-con-claude) | 9 |
| 7 | [Trabajar en la nube](#7-trabajar-en-la-nube) | 2 |
| 8 | [Programar el mantenimiento](#8-programar-el-mantenimiento) | 5 |
| 9 | [Coordinar trabajo en paralelo](#9-coordinar-trabajo-en-paralelo) | 1 |
| 10 | [Pedir explicaciones visuales](#10-pedir-explicaciones-visuales) | 11 |

---

## 1. Dar una forma de verificar

**Por qué:** si Claude puede ejecutar la app y ver el resultado, encuentra sus propios errores antes que tú.

**Cómo:** crea un skill `verify` en `.claude/skills/verify/SKILL.md` y súbelo al repo. Adapta los comandos a tu proyecto:

```markdown
---
description: Verifica de punta a punta que la app funciona. Úsalo después de cambiar código y antes de dar una tarea por terminada.
---

1. Instala las dependencias con `npm ci` si faltan.
2. Ejecuta `npm test`.
3. Arranca la app con `npm run dev` y espera a que responda en http://localhost:3000.
4. Prueba en el navegador el flujo que cambió, con un caso normal y uno de error.
5. Informa qué probaste, qué viste y qué no pudiste comprobar.
```

Claude lo usa cuando la tarea coincide con `description`. También puedes llamarlo con `/verify`.

**Ten en cuenta:**

- En la raíz del repo, tu skill reemplaza al `/verify` que trae Claude Code.
- "Anidar" significa tener skills por carpeta, por ejemplo `apps/web/.claude/skills/verify/`. No significa meter un skill dentro de otro. Los de subcarpetas se cargan cuando Claude lee o edita un archivo de esa carpeta.

**Prueba:** pide la misma tarea con y sin el skill, en sesiones nuevas. Compara cuántos errores encuentras tú al final.

Fuente: [Skills](https://code.claude.com/docs/en/skills)

## 2. Dar contexto en el repo

**Por qué:** sin tus criterios escritos, Claude supone cómo debería ser el producto.

**Cómo:** usa `CLAUDE.md` para lo que hace falta en cada sesión y documentos aparte para los principios.

| Archivo | Qué contiene |
|---|---|
| `CLAUDE.md` | Comandos, convenciones y dónde está cada cosa |
| `docs/PRODUCT.md` | Para quién es, qué resuelve y qué no hará |
| `docs/DESIGN.md` | Criterios visuales y de interacción |
| `docs/SECURITY.md` | Qué proteger, de quién y qué riesgos aceptas |

`/init` genera un primer `CLAUDE.md`. Desde ahí, indica cuándo leer cada documento:

```markdown
- Antes de cambiar una función del producto, lee docs/PRODUCT.md.
- Antes de cambiar la interfaz, lee docs/DESIGN.md.
- Antes de tocar autenticación, permisos o datos, lee docs/SECURITY.md.
```

En `SECURITY.md`, escribe también lo que **no** te preocupa. Según Boris, sin un modelo de amenazas Claude puede ponerse en lo peor y ser demasiado conservador.

**Ten en cuenta:**

- La documentación recomienda menos de 200 líneas por `CLAUDE.md`; los archivos largos se siguen peor.
- Escribir `@docs/PRODUCT.md` importa el archivo completo al contexto. No ahorra espacio.
- Con `/context all` puedes ver qué archivos de memoria se cargaron.

**Prueba:** pide una función ambigua con y sin estos documentos. Compara cuántas decisiones tienes que corregir.

Fuente: [Memoria](https://code.claude.com/docs/en/memory)

## 3. Pedir objetivos, no pasos

**Por qué:** una lista rígida de pasos limita a Claude a tu primera idea de solución.

**Cómo:** di qué resultado quieres, qué límites hay y cómo se sabrá que está listo.

| En vez de | Prueba con |
|---|---|
| "Abre `cart.js`, busca la función del total, agrega un `if`…" | "El total sale mal cuando hay cupones. Corrige la causa y demuestra que funciona con varios cupones." |
| "Haz más rápida la página" | "Haz que la página cargue en menos de 500 ms. Mide, mejora y repite hasta lograrlo." |
| "Arregla este test" | "Corrige la causa de todos los tests inestables. Usa los datos de CI para encontrarlos." |

No ser prescriptivo no es ser vago. Mantén los límites reales, como "no cambies la API pública".

Cuando algo salga bien, pide una versión más ambiciosa. Si no sale, vuelve a intentarlo con un modelo posterior.

**Prueba:** da la misma tarea con un prompt detallado y con uno de objetivo. Compara el resultado y las correcciones que hiciste.

## 4. Conectar tus herramientas

**Por qué:** cuando Claude decide mal, a menudo le falta información que tú sí tenías. Pregúntate: *¿qué habría necesitado saber?*

**Cómo:** conecta por MCP los servicios donde está esa información.

```bash
claude mcp add --transport http --scope project notion https://mcp.notion.com/mcp
```

```bash
claude mcp list
```

`--scope project` guarda la configuración en `.mcp.json` para compartirla en el repo. Dentro de una sesión, `/mcp` muestra los servidores.

**Ten en cuenta:**

- No subas tokens en `.mcp.json`.
- Conecta solo servicios de confianza y con los permisos mínimos.
- Los servidores de `.mcp.json` piden aprobación la primera vez en sesiones interactivas.
- Los hilos en la nube de Projects no leen el `.mcp.json` del repo.

**Prueba:** elige una tarea que dependa de información externa. Compara el resultado pegando tú el contexto y con el servicio conectado.

Fuente: [MCP](https://code.claude.com/docs/en/mcp)

## 5. Usar el modo automático

**Por qué:** reduce las interrupciones. Un clasificador decide si cada acción puede ejecutarse sin preguntarte.

**Cómo:**

```bash
claude --permission-mode auto
```

En la terminal también puedes cambiar de modo con **Shift+Tab**. En claude.ai/code está en **+** → **Permission mode**.

Para dejarlo fijo, ponlo en `~/.claude/settings.json`. En la configuración del proyecto no tiene efecto:

```json
{
  "permissions": {
    "defaultMode": "auto"
  }
}
```

**Lo que el hilo simplifica:**

| El hilo dice | La documentación matiza |
|---|---|
| Viene por defecto en todos los planes | Es el modo inicial en la terminal y VS Code desde la v2.1.283. `claude -p` y el Agent SDK empiezan en manual, y un administrador puede desactivarlo. |
| Es gratis | En Enterprise y en cuentas de API, las consultas del clasificador cuentan como uso de tokens. No encontramos una confirmación explícita para Pro o Max. |
| `/permissions` permite lo bloqueado una vez o siempre | En **Recently blocked**, la tecla `r` aprueba solo un reintento. Para algo permanente, usa la pestaña **Auto mode** de la terminal o `autoMode.allow`. |

Ejemplo de permiso permanente, también en `~/.claude/settings.json`. Conserva `"$defaults"` para no perder las reglas de fábrica:

```json
{
  "autoMode": {
    "allow": [
      "$defaults",
      "Desplegar en staging está permitido: se reinicia cada noche"
    ]
  }
}
```

**Ten en cuenta:** el modo automático reduce el riesgo, no lo elimina. Limita las credenciales a las que Claude tiene acceso, sobre todo las de producción.

**Prueba:** haz una misma tarea en modo manual y en automático. Cuenta las interrupciones y anota los bloqueos innecesarios.

Fuentes: [Modos de permisos](https://code.claude.com/docs/en/permission-modes) · [Configurar el modo automático](https://code.claude.com/docs/en/auto-mode-config)

## 6. Revisar el código con Claude

**Por qué:** una revisión aparte encuentra errores que se escaparon al escribir el código.

**Cómo:** `/code-review` funciona dentro de tu sesión en cualquier plan:

```text
/code-review low         revisión rápida, solo lo más seguro
/code-review medium      cobertura más amplia
/code-review --fix       aplica las correcciones
/code-review --comment   publica comentarios en el PR
```

Para automatizarla en GitHub hay dos caminos:

| Opción | Disponible en | Costo |
|---|---|---|
| Code Review administrado | Team y Enterprise | Por uso de tokens, aparte del plan |
| GitHub Actions (`/install-github-app`) | Cuenta de API o suscripción | Minutos de Actions, más tokens de API o uso de la suscripción |

**Ten en cuenta:** Code Review administrado comenta, pero no aprueba ni bloquea un PR por sí solo. Aunque Boris automatiza también las aprobaciones, empieza dejando la decisión de fusionar a una persona.

**Prueba:** introduce a propósito tres errores conocidos en una rama. Compara cuántos encuentra cada nivel y cuántos avisos son falsos.

Fuentes: [Code Review](https://code.claude.com/docs/en/code-review) · [Revisión local](https://code.claude.com/docs/en/code-review-local) · [GitHub Actions](https://code.claude.com/docs/en/github-actions)

## 7. Trabajar en la nube

**Por qué:** el trabajo continúa aunque cierres la computadora, y cada sesión tiene su propia copia del repo.

**Cómo:** conecta GitHub, sube tu rama y abre una sesión en [claude.ai/code](https://claude.ai/code) o desde la terminal:

```bash
claude --cloud "Corrige el error de inicio de sesión y verifica el resultado"
```

En el entorno puedes configurar la red, las variables y un script de preparación.

**Ten en cuenta:**

- La sesión clona lo que está en GitHub. Lo que no hayas subido no estará ahí.
- El contenedor es temporal: sube lo que quieras conservar.
- Las variables de entorno las puede leer cualquiera que use ese entorno. Guarda las claves como secretos de red.
- Un script de preparación que falla impide que arranque la sesión.
- Usa una sesión local para lo que dependa de tu equipo.

**Prueba:** en un repo recién configurado, pide a una sesión en la nube que instale, ejecute y verifique la app. Si necesita ayuda, falta algo en el entorno o en la documentación.

Fuentes: [Claude Code en la web](https://code.claude.com/docs/en/claude-code-on-the-web) · [Entornos en la nube](https://code.claude.com/docs/en/cloud-environments)

## 8. Programar el mantenimiento

**Por qué:** hay tareas útiles que nadie hace porque nunca son urgentes.

**Cómo:** usa `/schedule` o [claude.ai/code/routines](https://claude.ai/code/routines).

```text
/schedule cada lunes a las 9:10, busca código muerto, elimínalo, verifica la app y abre un PR
```

Buenas candidatas: código muerto, tests inestables, documentación desactualizada, velocidad de CI y tamaño del paquete.

**Ten en cuenta:**

- La frecuencia máxima es una vez por hora.
- La función está en *research preview* y puede cambiar.
- Las ejecuciones empiezan en modo automático, sin elegir otro.
- Cada ejecución consume uso. Empieza con una tarea semanal que termine en un PR revisable.

**Prueba:** mantén una sola rutina durante cuatro semanas. Consérvala solo si la mayoría de sus PR merece fusionarse.

Fuente: [Rutinas](https://code.claude.com/docs/en/routines)

## 9. Coordinar trabajo en paralelo

**Por qué:** ir saltando entre sesiones fragmenta tu atención. Un coordinador reparte el trabajo y te busca cuando te necesita.

| Herramienta | Qué es | Disponibilidad |
|---|---|---|
| **Projects** | Una conversación continua que reparte tareas en hilos en la nube | Beta pública. Despliegue gradual en Pro, Max y Ultra; en Team y Enterprise lo activa un Owner |
| **Claude Tag** | `@Claude` en canales de Slack | Solo Team y Enterprise |

**Cómo:** en claude.ai/code o en la pestaña Code de la app de escritorio, ve a **Projects** → **New project**. Agrega el repo y deja activado **Project coordinator**.

**Ten en cuenta:**

- Los hilos en la nube no leen del repo `.mcp.json` ni los hooks, permisos o `env` de `.claude/settings.json`.
- Más paralelismo significa más consumo y más PR por revisar.
- Si no tienes acceso, las sesiones en la nube cubren parte de esta necesidad.

**Prueba:** da un objetivo con tres partes independientes. Compara el tiempo que te exige a ti con el de llevar tres sesiones a mano.

Fuentes: [Projects](https://code.claude.com/docs/en/claude-projects) · [Claude Tag](https://claude.com/docs/claude-tag/overview)

## 10. Pedir explicaciones visuales

**Por qué:** cuando Claude construye algo grande, necesitas entenderlo para poder dirigirlo.

**Cómo:** pide un artefacto interactivo o un video y continúa con preguntas.

```text
Crea un artefacto interactivo que explique cómo viaja una petición por este
sistema. Incluye las decisiones clave, sus alternativas y los puntos frágiles.
Enlaza cada parte con su archivo.
```

**Ten en cuenta:** una explicación clara también puede estar equivocada. Contrasta con el código las afirmaciones importantes. Revisa que no incluya datos privados antes de compartirla.

**Prueba:** después de verla, explica el sistema con tus palabras y pide a Claude que te corrija usando el código.

---

## Cómo registrar las pruebas

Cambia una sola cosa a la vez, usa sesiones nuevas y parte del mismo commit. Repite cada variante al menos tres veces, porque los resultados varían entre ejecuciones.

| Fecha | Práctica | Variante | ¿Cumplió? | Errores que encontraste | Intervenciones | Minutos tuyos | Decisión |
|---|---|---|---|---|---|---|---|
| | | Sin la práctica | | | | | |
| | | Con la práctica | | | | | |

Adopta la práctica si reduce errores o intervenciones de forma repetida. Si no, descártala, aunque le funcione a Boris.

## Lista para un repo nuevo

- [ ] `CLAUDE.md` breve, con los comandos para instalar, ejecutar y probar
- [ ] Skill `verify` que ejercite la app real
- [ ] `docs/PRODUCT.md`, `docs/DESIGN.md` y `docs/SECURITY.md`, aunque sean de media página
- [ ] Ninguna clave guardada en el repo
- [ ] Revisión con `/code-review` antes de fusionar
- [ ] Una sesión en la nube puede instalar y verificar la app sin ayuda
- [ ] Una sola rutina de mantenimiento, cuando todo lo anterior funcione
