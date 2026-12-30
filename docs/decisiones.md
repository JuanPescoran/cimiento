# Decisiones

Cada una dice qué, por qué y qué se descartó.

## Dependencias
- **`ts-fsrs` 6.0.1, fijado.** El cálculo del repaso ya existe y tiene casos de referencia. Descartado: reescribir FSRS. Pide Node 24.
- **`react` y `react-dom`.** Solo la pantalla.
- **`vite`, `vitest`, `typescript`, `fast-check`, `@types/*`.** Compilar, probar y comprobar tipos.

## Repaso
- **FSRS-6, no FSRS-7** (el que `ts-fsrs` usa si no se dice nada). Las pruebas publicadas de py-fsrs 6.3.5 son de FSRS-6. Descartado: FSRS-7 sin casos contra qué compararlo.
- **Parámetros y pasos publicados (1 y 10 minutos), sin azar.** Con ellos los casos de referencia dan igual: intervalos exactos, y estabilidad 53.62690465 frente a 53.626902917 de Python (`ts-fsrs` redondea a 8 decimales). Descartado: quitar los pasos; ahí las dos librerías ya no coinciden (3, 14, 57 días frente a 2, 11, 46 en los primeros repasos).
- **Se guarda el historial de respuestas, no la tarjeta.** El estado de FSRS se recalcula. Descartado: guardar ambos y que se contradigan.
- **Nada vence el mismo día en que se contestó.** Los pasos de minutos no aplican a una app que se usa por días.

## Estados
- **Solo cuenta la primera respuesta de cada pregunta por día.** Repetir tras ver la solución no demuestra nada.
- **Una pregunta es firme con aciertos en 2 días distintos desde su último fallo.** Descartado: sumar aciertos anteriores al fallo.
- **Un tema queda marcado como firme si termina el día así.** Un fallo el mismo día retira la marca, para que el orden de las preguntas no decida.
- **La marca no se quita después.** Si luego falla un repaso, el tema es flojo y lo que sostiene sigue abierto.
- **Cerrado gana.** Si una ruta cambia y un tema recibe un requisito nuevo sin firmar, se cierra y conserva su historial.

## Fechas
- **La fecha es un texto con zona** (`2026-12-30T23:50:00-05:00`) y el día es el que ahí está escrito. Así el núcleo no depende del reloj ni de la zona del equipo. Descartado: pasar un `Date`.

## Cola
- **1 minuto por pregunta y 3 de lectura para un tema sin empezar.** Son estimaciones de diseño, no mediciones.
- **Orden:** flojos, repasos (el más atrasado primero), temas empezados y temas sin empezar.

## Formato de ruta
- **Las preguntas van dentro de su tema y tienen `id`.** El `id` permite conservar el progreso cuando la ruta cambia. Descartado: identificar por el enunciado, que se pierde al corregir una letra.
- **Campos desconocidos son error.** Un `requisitos` mal escrito abriría el tema sin aviso.
- **Respuesta corta:** ignora mayúsculas, tildes (no la ñ) y espacios de más; con `"exacta": true` respeta mayúsculas y tildes.
