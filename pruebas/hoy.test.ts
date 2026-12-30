import { describe, expect, it } from 'vitest';
import { hoy, nuevoProgreso, responder, type Progreso } from '../src/nucleo/indice.ts';
import { el, ruta, tema } from './util.ts';

const r = ruta(tema('a'), tema('b', ['a']), tema('c'));

function todo(p: Progreso, temaId: string, fecha: string, respuesta = 0): Progreso {
  return ['p1', 'p2', 'p3'].reduce((actual, id) => responder(r, actual, temaId, id, respuesta, fecha).progreso, p);
}
const resumen = (p: Progreso, fecha: string, minutos = 60) =>
  hoy(r, p, fecha, minutos).toca.map((t) => `${t.tipo}:${t.temaId}:${t.preguntas.length}`);

describe('hoy', () => {
  it('al empezar ofrece solo los temas abiertos, con su motivo', () => {
    const cola = hoy(r, nuevoProgreso(r), el(1), 60);
    expect(cola.toca.map((t) => t.temaId)).toEqual(['a', 'c']);
    expect(cola.toca[0]!.motivo).toBe('Nuevo: no requiere otro tema.');
    expect(cola.minutos).toBe(12);
  });

  it('ordena flojos, repasos vencidos y nuevos', () => {
    let p = todo(todo(nuevoProgreso(r), 'a', el(1)), 'a', el(2));
    p = todo(p, 'c', el(3));
    p = responder(r, p, 'a', 'p1', 1, el(10)).progreso;
    expect(resumen(p, el(11))).toEqual(['flojo:a:3', 'repaso:c:3', 'nuevo:b:3']);
    expect(hoy(r, p, el(11), 60).toca[1]!.motivo).toBe('Repaso vencido: tocaba el 2026-12-04.');
  });

  it('no repite lo contestado hoy', () => {
    const p = todo(nuevoProgreso(r), 'a', el(1));
    expect(resumen(p, el(1, '12:00'))).toEqual(['nuevo:c:3']);
    expect(resumen(p, el(2))).toEqual(['repaso:a:3', 'nuevo:c:3']);
    expect(hoy(r, p, el(2), 60).toca[0]!.motivo).toBe('Repaso: toca hoy.');
  });

  it('las preguntas que faltan de un tema empezado van antes que un tema sin empezar', () => {
    const p = responder(r, nuevoProgreso(r), 'c', 'p1', 0, el(1)).progreso;
    expect(resumen(p, el(1))).toEqual(['nuevo:c:2', 'nuevo:a:3']);
  });

  it('no pasa del tiempo y dice cuántas preguntas quedaron fuera', () => {
    expect(hoy(r, nuevoProgreso(r), el(1), 5)).toMatchObject({ minutos: 5, fuera: 4, toca: [{ temaId: 'a', preguntas: ['p1', 'p2'] }] });
    expect(hoy(r, nuevoProgreso(r), el(1), 3)).toMatchObject({ minutos: 0, fuera: 6, toca: [] });
  });

  it('rechaza minutos o fecha sin sentido', () => {
    for (const minutos of [-1, Number.NaN, Infinity]) expect(() => hoy(r, nuevoProgreso(r), el(1), minutos)).toThrow('Minutos');
    expect(() => hoy(r, nuevoProgreso(r), 'hoy', 10)).toThrow('Fecha');
  });
});
