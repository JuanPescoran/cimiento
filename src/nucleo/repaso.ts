import { DefaultScheduler, Rating } from 'ts-fsrs';
import { diaDe, sumarDias } from './fecha.ts';

export interface Respuesta {
  fecha: string;
  acierto: boolean;
}

/** FSRS-6 de ts-fsrs con sus parámetros publicados y sin azar. */
export const planificador = await DefaultScheduler({
  version: 'FSRS-6',
  desiredRetention: 0.9,
  learningSteps: ['1m', '10m'],
  relearningSteps: ['10m'],
  maximumInterval: 36_500,
  enableFuzz: false,
});

/** Primer día en que una pregunta ya contestada vuelve a tocar: nunca el mismo día de la última respuesta. */
export function venceEl(historial: readonly [Respuesta, ...Respuesta[]]): string {
  let tarjeta = planificador.newCard({ now: new Date(historial[0].fecha) });
  for (const { fecha, acierto } of historial) {
    tarjeta = planificador.review({ card: tarjeta, grade: acierto ? Rating.Good : Rating.Again, now: new Date(fecha) }).card;
  }
  const ultima = historial[historial.length - 1]!;
  return sumarDias(diaDe(ultima.fecha), Math.max(1, tarjeta.scheduledDays));
}
