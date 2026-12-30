# Cimiento

Estudio por rutas: un tema se abre cuando lo que lo sostiene está firme. Sin cuentas ni red.

Autonomía: 1

## Comandos
- Instalar: `npm ci` (Node 24 o superior)
- Tipos: `npm run tipos`
- Pruebas: `npm run pruebas` (necesita `git` instalado)
- Compilar: `npm run compilar`
- Ver en local: `npm run dev`

## Mapa
- `src/nucleo/` reglas puras; se importa desde `indice.ts`. `src/pantalla/` React.
- `src/rutas/` las rutas incluidas, en JSON. `pruebas/`. `docs/decisiones.md`.

## Reglas
- El núcleo no usa reloj, azar, red ni DOM: la fecha entra como texto con zona.
- No reescribas FSRS; `ts-fsrs` queda fijado en 6.0.1.
- Toda pregunta lleva porqué y enlace a la página donde se comprueba.
- Texto de una ruta nunca se pinta como HTML.
- Español de Perú; identificadores sin ñ ni tildes; sin comentarios salvo documentación pública.
- Un commit cada vez que una prueba nueva pasa. No fusiones a `main`.
