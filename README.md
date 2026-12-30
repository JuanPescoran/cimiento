# Cimiento

[![CI](https://github.com/JuanPescoran/cimiento/actions/workflows/ci.yml/badge.svg)](https://github.com/JuanPescoran/cimiento/actions/workflows/ci.yml)

Para quien estudia solo un tema técnico: dice qué toca hoy y no abre un tema hasta que los que lo sostienen están firmes, sin cuenta ni conexión.

Nació de un proyecto universitario en grupo. Esta versión está escrita desde cero.

Trae dos rutas de 12 temas: «Git por dentro» y «CI/CD con GitHub Actions». También rechaza una ruta mal hecha (un ciclo, un requisito que no existe, una pregunta sin porqué), la escriba una persona o una IA, y entrega un texto para pedirle una ruta a una IA.

La pantalla muestra la ruta como una obra: cada tema es un bloque encima de los que requiere, los cerrados cuelgan de una soga, el que toca ahora brilla, el firme queda asentado y el flojo se mece. Arriba se contesta; al contestar se ve el porqué y el enlace a la fuente.

![La obra con tres bloques firmes y uno flojo](docs/captura.png)

[Demo](https://juanpescoran.github.io/cimiento/) · **In English:** a study tool where a topic opens only when the ones below it hold, proven by answering on two different days. Reviews are scheduled with FSRS. It validates any learning path, including one written by an AI, and lists every cycle, broken reference or missing answer. TypeScript; ships with two paths, Git internals and GitHub Actions.

## Cómo probarlo

Necesitas Node 24 o superior y git.

```
npm ci
npm run pruebas
npm run dev
```

Para recorrer la versión compilada en 360×640 y 1280×800 (no corre en CI porque instala un navegador):

```
pip install playwright
playwright install chromium
npm run compilar
python scripts/recorrido.py
```

## El cálculo, con un ejemplo

La ruta dice que «Árboles» requiere «Blobs», y «Blobs» tiene 3 preguntas.

| Día | Qué pasa | «Blobs» | «Árboles» |
|---|---|---|---|
| 1 dic | Aciertas las 3 | En curso | Cerrado |
| 1 dic | Las aciertas otra vez | En curso (el mismo día no cuenta) | Cerrado |
| 2 dic | Aciertas las 3 | Firme | Abierto |
| 9 dic | Toca repasar y fallas 1 | Flojo, va primero | Sigue abierto |
| 10 dic | La aciertas | Flojo (1 día desde el fallo) | Abierto |
| 11 dic | La aciertas | Firme | Abierto |

Fallar un repaso nunca cierra lo que ya estaba abierto, y un tema en el que ya empezaste no se cierra aunque la ruta cambie.

Los 7 días entre el 2 y el 9 salen de FSRS-6: tras acertar dos días seguidos, la estabilidad es 7.3 días y con una retención buscada de 0.9 el intervalo es de 7 días.

El primer día de la ruta de git, aunque pidas 10 minutos, la cola ofrece solo «Blobs», 6 minutos (3 de lectura y 3 preguntas): los demás temas están cerrados.

`pruebas/ejemplo.test.ts` ejecuta esta tabla.

## Formato de una ruta

`src/rutas/git-por-dentro.json` sirve de ejemplo. Cada tema lleva `id`, `titulo`, `resumen`, `enlace`, `requiere` y de 3 a 20 preguntas. Cada pregunta lleva `id`, `enunciado`, `porque`, `enlace` y, o bien `opciones` con `correcta` (posición desde 0), o bien `correcta` como texto o lista de textos.

## Cómo se comprobó

- Repaso: los casos de [py-fsrs](https://github.com/open-spaced-repetition/py-fsrs) 6.3.5 sobre `ts-fsrs` 6.0.1, en `pruebas/repaso.test.ts`.
- Reglas: que al contestar no se abra un tema cuyo requisito nunca estuvo firme, que la cola no pase del tiempo y que exportar e importar deje todo igual, con casos generados (`pruebas/propiedades.test.ts`).
- Ruta de git: sus páginas de [Pro Git](https://git-scm.com/book) se consultaron el 30 de diciembre de 2026 y `pruebas/git.test.ts` ejecuta git para comprobar lo que afirma.
- Ruta de GitHub Actions: sus páginas de [la documentación](https://docs.github.com/actions) se consultaron el 30 de diciembre de 2026. No se ejecutó ningún workflow para comprobarla.

## Límites

- El avance se guarda solo en este navegador (`localStorage`). Si borras sus datos se pierde: descárgalo antes. Si el navegador no deja guardar, la página lo avisa y sigue.
- Solo se recuerda una ruta propia a la vez; pegar otra la reemplaza.
- El tiempo elegido vale para cada tanda, no para todo el día.
- El orden de las opciones cambia según la pregunta y el día; algunos días puede repetirse.
- Abrir `dist/index.html` con doble clic no funciona: hay que servirlo (`npm run vista`).
- No se probó en un teléfono real, ni con un lector de pantalla, ni en Safari o Firefox.
- La página no se instala para usarla sin internet: hay que cargarla (o correrla en local). Ya cargada, no llama a nadie.
- La regla de los 2 días es una decisión de diseño, no un resultado medido.
- Las pruebas de FSRS comprueban el cálculo, no que se aprenda más.
- El día es el día local de la persona: contestar a las 23:50 y a las 00:10 cuenta como dos días.
- Si el reloj estuvo adelantado, la cola lo avisa y `corregirFechas` pasa esas respuestas a hoy, sin sumar días. Lo mismo puede pasar unas horas al viajar hacia el oeste.
- Los minutos son estimados: 1 por pregunta y 3 para leer un tema nuevo.
- Las respuestas están en el archivo de la ruta: no sirve para examinar a otra persona.
- El validador revisa la forma, no la verdad. Una ruta escrita por una IA puede traer respuestas o enlaces falsos: compruébalos.
- Si la ruta agrega una pregunta a un tema firme, ese tema vuelve a en curso y lo que no habías empezado encima se cierra hasta acertarla en 2 días.
- Si una pregunta cambia de contenido y conserva su `id`, el progreso anterior se le sigue aplicando.
- Las rutas resumen documentación que cambia; si una respuesta no coincide con la fuente, vale la fuente.

## Licencia

[MIT](LICENSE). La letra es [Bricolage Grotesque](https://github.com/ateliertriay/bricolage), con licencia SIL Open Font License 1.1 (paquete `@fontsource-variable/bricolage-grotesque`, que trae su texto).
