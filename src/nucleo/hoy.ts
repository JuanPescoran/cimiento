import { diaDe, exigirFecha } from './fecha.ts';
import { estados, historialDe, preguntaFirme, type Progreso } from './progreso.ts';
import { venceEl, type Respuesta } from './repaso.ts';
import type { Ruta, Tema } from './ruta.ts';

export const MINUTOS_POR_PREGUNTA = 1;
export const MINUTOS_DE_LECTURA = 3;

export interface Toca {
  temaId: string;
  tipo: 'flojo' | 'repaso' | 'nuevo';
  preguntas: string[];
  minutos: number;
  motivo: string;
}

export interface Cola {
  toca: Toca[];
  minutos: number;
  fuera: number;
  /** Respuestas guardadas con un día posterior al de hoy; se arreglan con `corregirFechas`. */
  futuras: number;
  /** Presente si hay fechas futuras o si no hay nada que hacer, con el motivo. */
  aviso?: string;
}

interface Candidato extends Omit<Toca, 'minutos'> {
  lectura: number;
}

/** Lo que toca en el día de `fecha`: flojos, repasos vencidos y temas nuevos, sin pasar de `minutos`. */
export function hoy(ruta: Ruta, progreso: Progreso, fecha: string, minutos: number): Cola {
  exigirFecha(fecha);
  if (!Number.isFinite(minutos) || minutos < 0) {
    throw new Error(`Minutos no válidos: ${minutos}. Pon un número de 0 en adelante.`);
  }
  const dia = diaDe(fecha);
  const estado = estados(ruta, progreso);
  const titulo = (id: string) => ruta.temas.find((t) => t.id === id)!.titulo;
  const flojos: Candidato[] = [];
  const repasos: (Candidato & { vence: string })[] = [];
  const empezados: Candidato[] = [];
  const abiertos: Candidato[] = [];

  for (const tema of ruta.temas) {
    const actual = estado.get(tema.id);
    if (actual === 'CERRADO') continue;
    const { nuevas, vencidas, sinAfirmar, vence } = revisar(tema, progreso, dia);
    const base = { temaId: tema.id, lectura: 0 };
    if (actual === 'FLOJO') {
      const preguntas = tema.preguntas.map((p) => p.id).filter((id) => sinAfirmar.includes(id) || vencidas.includes(id));
      if (preguntas.length > 0) {
        flojos.push({ ...base, tipo: 'flojo', preguntas, motivo: 'Flojo: ya estuvo firme y ahora tiene preguntas sin afirmar.' });
      }
      continue;
    }
    if (vencidas.length > 0) {
      const motivo = vence === dia ? 'Repaso: toca hoy.' : `Repaso vencido: tocaba el ${vence}.`;
      repasos.push({ ...base, tipo: 'repaso', preguntas: vencidas, motivo, vence });
    }
    if (nuevas.length === 0) continue;
    if (actual === 'ABIERTO') {
      const porque = tema.requiere.length === 0
        ? 'no requiere otro tema'
        : `ya estuvo firme lo que requiere (${tema.requiere.map(titulo).join(', ')})`;
      abiertos.push({ ...base, tipo: 'nuevo', preguntas: nuevas, lectura: MINUTOS_DE_LECTURA, motivo: `Nuevo: ${porque}.` });
    } else {
      empezados.push({ ...base, tipo: 'nuevo', preguntas: nuevas, motivo: 'Nuevo: empezaste el tema y faltan preguntas.' });
    }
  }

  repasos.sort((a, b) => a.vence.localeCompare(b.vence));
  const posteriores = Object.values(progreso.respuestas).flat().map((r) => diaDe(r.fecha)).filter((d) => d > dia).sort();
  const cola: Cola = { toca: [], minutos: 0, fuera: 0, futuras: posteriores.length };
  let minimo = Infinity;
  for (const { lectura, temaId, tipo, preguntas, motivo } of [...flojos, ...repasos, ...empezados, ...abiertos]) {
    const caben = Math.max(0, Math.floor((minutos - cola.minutos - lectura) / MINUTOS_POR_PREGUNTA));
    const elegidas = preguntas.slice(0, caben);
    cola.fuera += preguntas.length - elegidas.length;
    minimo = Math.min(minimo, lectura + MINUTOS_POR_PREGUNTA);
    if (elegidas.length === 0) continue;
    const costo = lectura + elegidas.length * MINUTOS_POR_PREGUNTA;
    cola.toca.push({ temaId, tipo, preguntas: elegidas, minutos: costo, motivo });
    cola.minutos += costo;
  }
  if (posteriores.length > 0) {
    cola.aviso = `Hay ${posteriores.length} respuestas con fecha posterior a hoy (hasta el ${posteriores.at(-1)}). Si el reloj estuvo adelantado, corrige esas fechas.`;
  } else if (cola.toca.length === 0) {
    cola.aviso = cola.fuera > 0
      ? `No entra nada en ${minutos} minutos: lo más corto que toca pide ${minimo}.`
      : 'Hoy no queda nada pendiente: lo siguiente toca otro día.';
  }
  return cola;
}

function revisar(tema: Tema, progreso: Progreso, dia: string) {
  const nuevas: string[] = [];
  const vencidas: string[] = [];
  const sinAfirmar: string[] = [];
  let vence = dia;
  for (const { id } of tema.preguntas) {
    const historial = historialDe(progreso, tema.id, id);
    const ultima = historial.at(-1);
    if (ultima && diaDe(ultima.fecha) >= dia) continue;
    if (!preguntaFirme(historial)) sinAfirmar.push(id);
    if (!ultima) {
      nuevas.push(id);
      continue;
    }
    const suDia = venceEl(historial as [Respuesta, ...Respuesta[]]);
    if (suDia > dia) continue;
    vencidas.push(id);
    if (suDia < vence) vence = suDia;
  }
  return { nuevas, vencidas, sinAfirmar, vence };
}
