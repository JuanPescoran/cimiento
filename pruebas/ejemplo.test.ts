import { describe, expect, it } from 'vitest';
import git from '../src/rutas/git-por-dentro.json';
import { estados, hoy, nuevoProgreso, responder, type Progreso, type Ruta } from '../src/nucleo/indice.ts';
import { el } from './util.ts';

const ruta = git as Ruta;
const blobs = ruta.temas[0]!;

function contestar(progreso: Progreso, fecha: string, fallar = 0): Progreso {
  return blobs.preguntas.reduce((actual, p, i) => {
    const buena = p.opciones ? (p.correcta as number) : [p.correcta].flat()[0]!;
    const mala = p.opciones ? (Number(p.correcta) + 1) % p.opciones.length : 'no sé';
    return responder(ruta, actual, 'blobs', p.id, i < fallar ? mala : buena, fecha).progreso;
  }, progreso);
}
const par = (p: Progreso) => [estados(ruta, p).get('blobs'), estados(ruta, p).get('arboles')];

describe('el ejemplo del README', () => {
  it('da la tabla paso a paso', () => {
    let p = nuevoProgreso(ruta);
    expect(hoy(ruta, p, el(1), 10)).toMatchObject({ minutos: 6, toca: [{ temaId: 'blobs' }] });
    p = contestar(p, el(1));
    expect(par(p)).toEqual(['EN_CURSO', 'CERRADO']);
    p = contestar(p, el(1, '18:00'));
    expect(par(p)).toEqual(['EN_CURSO', 'CERRADO']);
    p = contestar(p, el(2));
    expect(par(p)).toEqual(['FIRME', 'ABIERTO']);
    const deBlobs = (dia: number) => hoy(ruta, p, el(dia), 60).toca.filter((t) => t.temaId === 'blobs');
    expect(deBlobs(8)).toEqual([]);
    expect(deBlobs(9)).toMatchObject([{ tipo: 'repaso' }]);
    p = contestar(p, el(9), 1);
    expect(par(p)).toEqual(['FLOJO', 'ABIERTO']);
    expect(hoy(ruta, p, el(10), 60).toca[0]).toMatchObject({ temaId: 'blobs', tipo: 'flojo' });
    p = contestar(p, el(10));
    expect(par(p)).toEqual(['FLOJO', 'ABIERTO']);
    p = contestar(p, el(11));
    expect(par(p)).toEqual(['FIRME', 'ABIERTO']);
  });
});
