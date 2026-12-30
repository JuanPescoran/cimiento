import { describe, expect, it } from 'vitest';
import { corregirFechas, hoy, nuevoProgreso, responder, type Progreso } from '../src/nucleo/indice.ts';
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

  it('con respuestas fechadas en el futuro lo avisa y deja corregirlas', () => {
    const p = todo(nuevoProgreso(r), 'a', '2030-01-01T10:00:00-05:00');
    const cola = hoy(r, p, el(30), 60);
    expect(cola.futuras).toBe(3);
    expect(cola.aviso).toContain('posterior a hoy');
    const arreglo = corregirFechas(p, el(30));
    expect(arreglo.corregidas).toBe(3);
    expect(arreglo.progreso.respuestas['a/p1']).toEqual([{ fecha: el(30), acierto: true }]);
    expect(hoy(r, arreglo.progreso, el(31), 60).toca[0]).toMatchObject({ temaId: 'a', tipo: 'repaso' });
  });

  it('corregir no suma días: varias fechas futuras quedan en una', () => {
    let p = responder(r, nuevoProgreso(r), 'a', 'p1', 0, el(1)).progreso;
    p = responder(r, p, 'a', 'p2', 0, '2030-01-01T10:00:00-05:00').progreso;
    p = responder(r, p, 'a', 'p2', 0, '2030-01-02T10:00:00-05:00').progreso;
    expect(corregirFechas(p, el(3)).progreso.respuestas).toEqual({
      'a/p1': [{ fecha: el(1), acierto: true }],
      'a/p2': [{ fecha: el(3), acierto: true }],
    });
  });

  it('una cola vacía siempre dice por qué', () => {
    expect(hoy(r, nuevoProgreso(r), el(1), 3).aviso).toContain('3 minutos');
    const p = todo(todo(nuevoProgreso(r), 'a', el(1)), 'c', el(1));
    expect(hoy(r, p, el(1, '12:00'), 60)).toMatchObject({ toca: [], aviso: expect.stringContaining('nada pendiente') });
    expect(hoy(r, nuevoProgreso(r), el(1), 60).aviso).toBeUndefined();
  });

  it('en un tema flojo no repite lo contestado hoy', () => {
    let p = todo(todo(nuevoProgreso(r), 'a', el(1)), 'a', el(2));
    p = responder(r, p, 'a', 'p1', 1, el(10)).progreso;
    expect(hoy(r, p, el(10, '12:00'), 60).toca.find((t) => t.temaId === 'a')?.preguntas).toEqual(['p2', 'p3']);
  });

  it('pone primero el repaso más atrasado, aunque su tema vaya después en la ruta', () => {
    const p = todo(todo(nuevoProgreso(r), 'c', el(1)), 'a', el(3));
    expect(hoy(r, p, el(9), 60).toca.map((t) => t.temaId)).toEqual(['c', 'a']);
  });

  it('rechaza minutos o fecha sin sentido', () => {
    for (const minutos of [-1, Number.NaN, Infinity]) expect(() => hoy(r, nuevoProgreso(r), el(1), minutos)).toThrow('Minutos');
    expect(() => hoy(r, nuevoProgreso(r), 'hoy', 10)).toThrow('Fecha');
  });
});
