# Decisiones

Cada una dice qué, por qué y qué se descartó.

## Dependencias
- **`ts-fsrs` 6.0.1, fijado.** El cálculo del repaso ya existe y tiene casos de referencia. Descartado: reescribir FSRS. Pide Node 24.
- **`react` y `react-dom`.** Solo la pantalla.
- **`vite`, `vitest`, `typescript`, `fast-check`, `@types/*`.** Compilar, probar y comprobar tipos.

## Repaso
- **FSRS-6, no FSRS-7** (el que `ts-fsrs` usa si no se dice nada). Las pruebas publicadas de py-fsrs 6.3.5 son de FSRS-6. Descartado: FSRS-7 sin casos contra qué compararlo.
- **Parámetros y pasos publicados (1 y 10 minutos), sin azar.** Con ellos los casos de referencia dan igual: intervalos exactos, y estabilidad 53.62690465 frente a 53.626902917 de Python (`ts-fsrs` redondea a 8 decimales). Descartado: quitar los pasos; ahí las dos librerías ya no coinciden (3, 14, 57 días frente a 2, 11, 46 en los primeros repasos).
- **A FSRS le llega la fecha local como si fuera UTC**, así los intervalos cuentan los mismos días que la persona. En 3000 historiales al azar, 7 difieren por 1 día de `fsrs` 6.3.5 (con las respuestas puestas a las 12:00). Contra py-fsrs con la hora local difieren muchos más (1287), porque cuenta bloques de 24 horas y no días.
- **Se guarda el historial de respuestas, no la tarjeta.** El estado de FSRS se recalcula. Descartado: guardar ambos y que se contradigan.
- **Nada vence el mismo día en que se contestó.** Los pasos de minutos no aplican a una app que se usa por días.

## Estados
- **Solo cuenta la primera respuesta de cada pregunta por día.** Repetir tras ver la solución no demuestra nada.
- **Una pregunta es firme con aciertos en 2 días distintos desde su último fallo.** Descartado: sumar aciertos anteriores al fallo.
- **Estar firme alguna vez se calcula desde las respuestas**, no se guarda: un archivo editado no puede declarar firme lo que no tiene respuestas. Cuenta el día en que todas las preguntas quedaron firmes, aunque otra se falle ese mismo día, en cualquier orden; el tema queda flojo.
- **Si la ruta agrega una pregunta a un tema, vuelve a en curso** hasta acertarla en 2 días. Descartado: guardar la marca, que no se puede comprobar.
- **Un tema empezado no se cierra.** Aunque la ruta cambie y su requisito deje de cumplirse, sigue disponible. Cerrado es solo para lo que nunca empezaste.

## Fechas
- **La fecha es un texto con zona** (`2026-12-30T23:50:00-05:00`) y el día es el que ahí está escrito. Así el núcleo no depende del reloj ni de la zona del equipo. Descartado: pasar un `Date`.

## Cola
- **1 minuto por pregunta y 3 de lectura para un tema sin empezar.** Son estimaciones de diseño, no mediciones.
- **Orden:** flojos, repasos (el más atrasado primero), temas empezados y temas sin empezar.

## Formato de ruta
- **Las preguntas van dentro de su tema y tienen `id`.** El `id` permite conservar el progreso cuando la ruta cambia. Descartado: identificar por el enunciado, que se pierde al corregir una letra.
- **Ciclos:** por cada requisito metido en un ciclo se muestra el recorrido más corto que lo contiene. Descartado: listar todos los ciclos posibles, que en una ruta muy enredada son millones.
- **Campos desconocidos son error.** Un `requisitos` mal escrito abriría el tema sin aviso.
- **Respuesta corta:** ignora mayúsculas, tildes (no la ñ) y espacios de más; con `"exacta": true` respeta mayúsculas y tildes.

## Pantalla (propuesta de Claude)
- **La ruta es una obra bajo cielo abierto.** Contestar va arriba y la torre debajo, entera en la primera pantalla de un celular de 360×640 con las rutas incluidas. Descartado: capas de terreno (no dejan ver requisitos cruzados) y plano técnico (se ve plano).
- **Bloques en HTML con textura calculada en canvas**, sin Blender ni motor 3D: la torre cambia con la ruta y cada bloque es un botón con teclado y lector de pantalla. Descartado: fotos de tamaño fijo.
- **Animaciones con Web Animations y CSS**, apagadas con `prefers-reduced-motion`.
- **`@fontsource-variable/bricolage-grotesque`.** La letra va dentro de la compilación, sin internet. Descartado: CDN.
- **Política de contenido solo en la compilada**, con `connect-src 'none'`: el servidor de desarrollo necesita estilos en línea.
- **La tanda se arma al empezar** con lo que dice `hoy`; no se recalcula a mitad para que los minutos no crezcan al contestar.
- **Un avance guardado que no se puede leer se aparta**, no se borra.

## Ideas medidas y descartadas

- **IDI: señalar a un agente las líneas que ninguna prueba defiende para que las explique o las pruebe.** Se midió antes de construirla, con la regla escrita antes: seguía solo si atrapaba 1,5 veces lo que atrapa pedir «revisa las pruebas y agrega las que falten». En tres repositorios y 157 errores plantados atrapó 28; el pedido simple, 68. También encontró menos errores reales: 6 contra 14. Fue más rápida, 20 minutos contra 66, y no alcanza. Límite de la medida: tres repositorios, una corrida de cada uno y un solo modelo.
