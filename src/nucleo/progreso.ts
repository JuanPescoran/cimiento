import { diaDe, esFecha, exigirFecha } from './fecha.ts';
import type { Respuesta } from './repaso.ts';
import type { Pregunta, Ruta, Tema } from './ruta.ts';

export interface Progreso {
  version: 1;
  ruta: string;
  respuestas: Record<string, Respuesta[]>;
  firmes: Record<string, string>;
}

export type Estado = 'CERRADO' | 'ABIERTO' | 'EN_CURSO' | 'FIRME' | 'FLOJO';

export const DIAS_PARA_FIRME = 2;

/** Progreso vacío para una ruta. */
export function nuevoProgreso(ruta: Ruta): Progreso {
  return { version: 1, ruta: ruta.id, respuestas: {}, firmes: {} };
}

/** Lanza un error si el progreso pertenece a otra ruta. */
export function exigirMismaRuta(ruta: Ruta, progreso: Progreso): void {
  if (ruta.id !== progreso.ruta) {
    throw new Error(`El progreso es de la ruta "${progreso.ruta}" y abriste "${ruta.id}". Usa el progreso de esta ruta.`);
  }
}

/** Respuestas guardadas de una pregunta, de la más antigua a la más nueva. */
export function historialDe(progreso: Progreso, temaId: string, preguntaId: string): Respuesta[] {
  return progreso.respuestas[`${temaId}/${preguntaId}`] ?? [];
}

/** Firme si tiene aciertos en 2 días distintos desde su último fallo. */
export function preguntaFirme(historial: readonly Respuesta[]): boolean {
  const desdeElFallo = historial.slice(historial.findLastIndex((r) => !r.acierto) + 1);
  return new Set(desdeElFallo.map((r) => diaDe(r.fecha))).size >= DIAS_PARA_FIRME;
}

function todasFirmes(tema: Tema, progreso: Progreso): boolean {
  return tema.preguntas.every((p) => preguntaFirme(historialDe(progreso, tema.id, p.id)));
}

/** Estado de cada tema de la ruta, por id. */
export function estados(ruta: Ruta, progreso: Progreso): Map<string, Estado> {
  exigirMismaRuta(ruta, progreso);
  const estuvoFirme = new Set(
    ruta.temas.filter((t) => Object.hasOwn(progreso.firmes, t.id) || todasFirmes(t, progreso)).map((t) => t.id),
  );
  return new Map(
    ruta.temas.map((tema): [string, Estado] => {
      if (!tema.requiere.every((id) => estuvoFirme.has(id))) return [tema.id, 'CERRADO'];
      if (todasFirmes(tema, progreso)) return [tema.id, 'FIRME'];
      if (estuvoFirme.has(tema.id)) return [tema.id, 'FLOJO'];
      const empezado = tema.preguntas.some((p) => historialDe(progreso, tema.id, p.id).length > 0);
      return [tema.id, empezado ? 'EN_CURSO' : 'ABIERTO'];
    }),
  );
}

function ultimaDelTema(tema: Tema, progreso: Progreso): string {
  return tema.preguntas
    .flatMap((p) => historialDe(progreso, tema.id, p.id))
    .reduce((ultima, r) => (ultima && Date.parse(ultima) >= Date.parse(r.fecha) ? ultima : r.fecha), '');
}

function normalizar(texto: string): string {
  return texto.normalize('NFC').trim().replace(/\s+/g, ' ');
}

function sinMayusculasNiTildes(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300\u0301\u0308]/g, '').normalize('NFC');
}

/** Dice si la respuesta es correcta: el número de opción (desde 0) o el texto de una respuesta corta. */
export function calificar(pregunta: Pregunta, respuesta: number | string): boolean {
  if (pregunta.opciones) {
    if (typeof respuesta !== 'number' || !Number.isInteger(respuesta) || respuesta < 0 || respuesta >= pregunta.opciones.length) {
      throw new Error(`Respuesta no válida: elige una opción de 0 a ${pregunta.opciones.length - 1}.`);
    }
    return respuesta === pregunta.correcta;
  }
  if (typeof respuesta !== 'string' || respuesta.trim() === '') {
    throw new Error('Respuesta vacía: escribe tu respuesta antes de enviarla.');
  }
  const comparar = pregunta.exacta ? normalizar : (t: string) => sinMayusculasNiTildes(normalizar(t));
  return [pregunta.correcta].flat().some((aceptada) => comparar(String(aceptada)) === comparar(respuesta));
}

export interface Resultado {
  progreso: Progreso;
  acierto: boolean;
  cuenta: boolean;
  aviso?: string;
}

/**
 * Califica y guarda una respuesta. Solo cuenta la primera de cada pregunta en cada día local.
 * Un tema queda marcado como firme si termina así el día: un fallo el mismo día retira la marca.
 */
export function responder(
  ruta: Ruta,
  progreso: Progreso,
  temaId: string,
  preguntaId: string,
  respuesta: number | string,
  fecha: string,
): Resultado {
  exigirFecha(fecha);
  const tema = ruta.temas.find((t) => t.id === temaId);
  const pregunta = tema?.preguntas.find((p) => p.id === preguntaId);
  if (!tema || !pregunta) throw new Error(`La ruta no tiene la pregunta "${temaId}/${preguntaId}".`);
  if (estados(ruta, progreso).get(temaId) === 'CERRADO') {
    throw new Error(`El tema "${tema.titulo}" está cerrado. Primero deja firmes los temas que requiere.`);
  }
  const acierto = calificar(pregunta, respuesta);
  const historial = historialDe(progreso, temaId, preguntaId);
  const ultima = historial.at(-1);
  if (ultima && diaDe(fecha) === diaDe(ultima.fecha)) {
    return { progreso, acierto, cuenta: false, aviso: 'Ya contestaste esta pregunta hoy: solo cuenta la primera respuesta del día.' };
  }
  if (ultima && (diaDe(fecha) < diaDe(ultima.fecha) || Date.parse(fecha) <= Date.parse(ultima.fecha))) {
    return {
      progreso,
      acierto,
      cuenta: false,
      aviso: `No se guardó: hay una respuesta posterior, del ${diaDe(ultima.fecha)}. Revisa la fecha de tu equipo.`,
    };
  }
  const firmeDeAntes = !Object.hasOwn(progreso.firmes, temaId) && todasFirmes(tema, progreso);
  const nuevo: Progreso = {
    ...progreso,
    firmes: firmeDeAntes ? { ...progreso.firmes, [temaId]: ultimaDelTema(tema, progreso) } : progreso.firmes,
    respuestas: { ...progreso.respuestas, [`${temaId}/${preguntaId}`]: [...historial, { fecha, acierto }] },
  };
  const desde = Object.hasOwn(nuevo.firmes, temaId) ? nuevo.firmes[temaId]! : undefined;
  if (desde === undefined && todasFirmes(tema, nuevo)) {
    nuevo.firmes = { ...nuevo.firmes, [temaId]: fecha };
  } else if (desde !== undefined && !acierto && diaDe(desde) === diaDe(fecha)) {
    const { [temaId]: _, ...resto } = nuevo.firmes;
    nuevo.firmes = resto;
  }
  return { progreso: nuevo, acierto, cuenta: true };
}

/** Texto JSON con todo el progreso, para guardarlo en un archivo. */
export function exportar(progreso: Progreso): string {
  return JSON.stringify(progreso, null, 2);
}

export type Importacion =
  | { ok: true; progreso: Progreso; perdidos: string[] }
  | { ok: false; errores: string[] };

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/** Lee un progreso exportado. Conserva lo que la ruta todavía tiene y lista en `perdidos` lo que no. */
export function importar(texto: string, ruta: Ruta): Importacion {
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch {
    return { ok: false, errores: ['El archivo no es JSON válido. Elige el archivo que descargaste al exportar.'] };
  }
  if (!esObjeto(datos) || datos.version !== 1 || !esObjeto(datos.respuestas) || !esObjeto(datos.firmes)) {
    return { ok: false, errores: ['No es un progreso de Cimiento: debe tener "version": 1, "ruta", "respuestas" y "firmes".'] };
  }
  if (datos.ruta !== ruta.id) {
    return { ok: false, errores: [`Este progreso es de la ruta "${String(datos.ruta)}" y abriste "${ruta.id}". Abre la otra ruta.`] };
  }

  const errores: string[] = [];
  const perdidos: string[] = [];
  const progreso = nuevoProgreso(ruta);
  const claves = new Set(ruta.temas.flatMap((t) => t.preguntas.map((p) => `${t.id}/${p.id}`)));

  for (const [clave, lista] of Object.entries(datos.respuestas)) {
    if (!Array.isArray(lista) || !lista.every((r) => esObjeto(r) && esFecha(r.fecha) && typeof r.acierto === 'boolean')) {
      errores.push(`respuestas["${clave}"]: cada respuesta lleva "fecha" (como 2026-12-30T23:50:00-05:00) y "acierto" (true o false).`);
    } else if (!claves.has(clave)) {
      perdidos.push(`Las respuestas de "${clave}": la ruta ya no tiene esa pregunta.`);
    } else {
      const ordenadas = (lista as Respuesta[])
        .map(({ fecha, acierto }) => ({ fecha, acierto }))
        .sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha));
      const porDia: Respuesta[] = [];
      for (const r of ordenadas) {
        const anterior = porDia.at(-1);
        if (!anterior || diaDe(r.fecha) > diaDe(anterior.fecha)) porDia.push(r);
      }
      if (porDia.length > 0) progreso.respuestas[clave] = porDia;
    }
  }
  for (const [temaId, fecha] of Object.entries(datos.firmes)) {
    if (!esFecha(fecha)) errores.push(`firmes["${temaId}"]: debe ser una fecha como 2026-12-30T23:50:00-05:00.`);
    else if (!ruta.temas.some((t) => t.id === temaId)) perdidos.push(`El tema firme "${temaId}": la ruta ya no lo tiene.`);
    else progreso.firmes[temaId] = fecha;
  }
  return errores.length > 0 ? { ok: false, errores } : { ok: true, progreso, perdidos };
}
