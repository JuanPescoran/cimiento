import { LIMITES, type ErrorDeRuta } from './ruta.ts';

export const EJEMPLO_DE_RUTA = {
  version: 1,
  id: 'ejemplo',
  titulo: 'Ejemplo',
  temas: [
    {
      id: 'sumas',
      titulo: 'Sumas',
      resumen: 'Sumar es juntar cantidades.',
      enlace: 'https://es.wikipedia.org/wiki/Suma',
      requiere: [],
      preguntas: [
        { id: 'dos-mas-dos', enunciado: '¿Cuánto es 2 + 2?', opciones: ['3', '4', '5'], correcta: 1, porque: 'Dos y dos hacen cuatro.', enlace: 'https://es.wikipedia.org/wiki/Suma' },
        { id: 'con-cero', enunciado: '¿Cuánto es 7 + 0?', opciones: ['7', '0'], correcta: 0, porque: 'El cero no cambia la suma.', enlace: 'https://es.wikipedia.org/wiki/Suma' },
        { id: 'nombre', enunciado: '¿Cómo se llama cada número que se suma?', correcta: ['sumando', 'sumandos'], porque: 'Los sumandos forman la suma.', enlace: 'https://es.wikipedia.org/wiki/Suma' },
      ],
    },
  ],
};

/** Texto para copiar y pegar en una IA y pedirle una ruta sobre `tema`. */
export function pedidoDeRuta(tema: string): string {
  const pedido = tema.trim();
  if (!pedido) throw new Error('Falta el tema: escribe qué quieres estudiar.');
  return `Escribe una ruta de estudio en español sobre: ${pedido}

Responde solo con un objeto JSON, sin texto antes ni después, con este formato exacto:

${JSON.stringify(EJEMPLO_DE_RUTA, null, 2)}

Reglas:
- "version" es 1. No agregues campos que no estén en el formato.
- Cada "id" usa solo minúsculas sin tildes, números y guiones. No repitas ids de tema, ni ids de pregunta dentro de un tema. Máximo ${LIMITES.id} caracteres.
- De 8 a 12 temas. "requiere" lista los ids de los temas que hay que dominar antes. Sin ciclos, y al menos un tema con "requiere": [].
- Al menos ${LIMITES.preguntasMin} preguntas por tema (máximo ${LIMITES.preguntasMax}).
- Pregunta de opciones: de ${LIMITES.opcionesMin} a ${LIMITES.opcionesMax} "opciones" distintas y "correcta" es la posición de la buena, contando desde 0.
- Pregunta de respuesta corta: sin "opciones"; "correcta" es un texto o una lista de textos aceptados. Agrega "exacta": true solo si importan las mayúsculas y las tildes.
- Toda pregunta lleva "porque" y "enlace" a la página donde se comprueba. Usa solo enlaces que sepas que existen; prefiere la documentación oficial.
- Máximos en caracteres: título ${LIMITES.titulo}, resumen ${LIMITES.resumen}, enunciado ${LIMITES.enunciado}, opción ${LIMITES.opcion}, respuesta ${LIMITES.respuesta}, porque ${LIMITES.porque}, enlace ${LIMITES.enlace}.
- Texto plano: sin HTML ni Markdown.`;
}

/** Errores del validador, listos para pegar de vuelta a la IA. */
export function erroresParaPegar(errores: readonly ErrorDeRuta[]): string {
  return `La ruta que escribiste tiene estos errores. Corrígelos y devuelve el JSON completo, sin texto antes ni después:\n\n${errores
    .map((e) => `- ${e.donde}: ${e.mensaje}`)
    .join('\n')}`;
}
