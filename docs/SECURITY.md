# Seguridad

La app corre en el equipo de una sola persona y escucha solo en `127.0.0.1`.

## Qué protegemos

| Riesgo | Defensa |
|---|---|
| Otra web abierta en el navegador lee o escribe la bitácora | Se comprueba `Host`, y las escrituras exigen JSON |
| Un texto registrado se ejecuta como código | Se inserta como texto, nunca con `innerHTML`; hay CSP |
| Un texto registrado sale de la app y se interpreta en otro programa | Se adapta al formato de destino al exportarlo |
| Un archivo dañado se sobrescribe | La app se niega a arrancar y no toca el archivo |
| Las notas acaban en un repo público | `data/` está en `.gitignore` |

## Qué no nos preocupa

- Otra persona con acceso al mismo equipo: ya puede leer el archivo.
- Muchas peticiones seguidas: solo hay un usuario.
- Autenticación y HTTPS: no hacen falta mientras escuche solo en `127.0.0.1`. **Si eso cambia, este documento deja de valer.**
