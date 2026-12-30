import type { Pregunta, Ruta, Tema } from '../src/nucleo/indice.ts';

export function pregunta(id: string): Pregunta {
  return { id, enunciado: `¿${id}?`, opciones: ['sí', 'no'], correcta: 0, porque: 'Porque sí.', enlace: 'https://ejemplo.pe/x' };
}

export function tema(id: string, requiere: string[] = [], cuantas = 3): Tema {
  return {
    id,
    titulo: id.toUpperCase(),
    resumen: 'Resumen.',
    enlace: 'https://ejemplo.pe/x',
    requiere,
    preguntas: Array.from({ length: cuantas }, (_, i) => pregunta(`p${i + 1}`)),
  };
}

export function ruta(...temas: Tema[]): Ruta {
  return { version: 1, id: 'prueba', titulo: 'Prueba', temas };
}

export const el = (dia: number, hora = '10:00') => `2026-12-${String(dia).padStart(2, '0')}T${hora}:00-05:00`;
