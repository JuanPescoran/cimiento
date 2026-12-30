import { Rating } from 'ts-fsrs';
import { describe, expect, it } from 'vitest';
import { planificador, venceEl } from '../src/nucleo/indice.ts';

const inicio = new Date('2022-11-29T12:30:00Z');
const { Again: A, Good: G } = Rating;

describe('pruebas de referencia de FSRS-6 (py-fsrs)', () => {
  it('usa los parámetros publicados y no usa azar', () => {
    expect(planificador.config.weights).toEqual([
      0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483,
      0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
    ]);
    expect(planificador.config.enableFuzz).toBe(false);
  });

  it('6 Good, 2 Again y 5 Good dan los intervalos publicados', () => {
    let ahora = inicio;
    let tarjeta = planificador.newCard({ now: ahora });
    const intervalos: number[] = [];
    for (const nota of [G, G, G, G, G, G, A, A, G, G, G, G, G]) {
      tarjeta = planificador.review({ card: tarjeta, grade: nota, now: ahora }).card;
      intervalos.push(Math.floor((tarjeta.dueAt.getTime() - ahora.getTime()) / 86_400_000));
      ahora = tarjeta.dueAt;
    }
    expect(intervalos).toEqual([0, 2, 11, 46, 163, 498, 0, 0, 2, 4, 7, 12, 21]);
  });

  it('Again y 5 Good dan la estabilidad y dificultad publicadas', () => {
    let ahora = inicio.getTime();
    let tarjeta = planificador.newCard({ now: inicio });
    [0, 0, 1, 3, 8, 21].forEach((dias, i) => {
      ahora += dias * 86_400_000;
      tarjeta = planificador.review({ card: tarjeta, grade: i === 0 ? A : G, now: new Date(ahora) }).card;
    });
    expect(tarjeta.stability).toBeCloseTo(53.62691, 4);
    expect(tarjeta.difficulty).toBeCloseTo(6.3574867, 4);
  });
});

describe('venceEl', () => {
  const r = (fecha: string, acierto = true) => ({ fecha, acierto });

  it('nunca vence el mismo día de la última respuesta', () => {
    expect(venceEl([r('2026-12-01T10:00:00-05:00')])).toBe('2026-12-02');
    expect(venceEl([r('2026-12-01T10:00:00-05:00', false)])).toBe('2026-12-02');
  });

  it.each([
    ['2027-03-01T20:00:00-05:00', '2027-03-02T18:00:00-05:00'],
    ['2027-03-01T18:00:00-05:00', '2027-03-02T20:00:00-05:00'],
    ['2027-03-01T23:50:00-05:00', '2027-03-02T00:10:00-05:00'],
    ['2027-03-01T23:50:00-05:00', '2027-03-02T00:10:00+09:00'],
    ['2027-03-01T01:00:00+09:00', '2027-03-02T23:00:00-05:00'],
  ])('cuenta días locales: %s y %s', (primera, segunda) => {
    const sinHora = venceEl([r(`${primera.slice(0, 10)}T12:00:00Z`), r(`${segunda.slice(0, 10)}T12:00:00Z`)]);
    expect(venceEl([r(primera), r(segunda)])).toBe(sinHora);
  });

  it('cada acierto a tiempo espacia más el repaso', () => {
    const dias = ['2027-01-01', '2027-01-02', '2027-01-09', '2027-02-20'].map((d) => r(`${d}T10:00:00-05:00`));
    expect(venceEl(dias.slice(0, 3) as [ReturnType<typeof r>]) > '2027-02-01').toBe(true);
    expect(venceEl(dias as [ReturnType<typeof r>]) > '2027-07-01').toBe(true);
  });

  it('tras dos aciertos en días seguidos espera 7 días, igual que py-fsrs 6.3.5', () => {
    expect(venceEl([r('2026-12-01T10:00:00-05:00'), r('2026-12-02T10:00:00-05:00')])).toBe('2026-12-09');
  });
});
