import type { Estado, Tema } from '../nucleo/indice.ts';

export const NOMBRE_DE_ESTADO: Record<Estado, string> = {
  CERRADO: 'Cerrado',
  ABIERTO: 'Abierto',
  EN_CURSO: 'En curso',
  FIRME: 'Firme',
  FLOJO: 'Flojo',
};

export function corto(tema: Tema): string {
  return tema.titulo.split(':')[0]!;
}
