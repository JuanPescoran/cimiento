import { describe, expect, it } from 'vitest';
import { calificar, estados, exportar, importar, nuevoProgreso, responder, type Progreso, type Ruta } from '../src/nucleo/indice.ts';
import { el, pregunta, ruta, tema } from './util.ts';

const dos = ruta(tema('a'), tema('b', ['a']));

function todo(r: Ruta, p: Progreso, temaId: string, fecha: string, respuesta = 0): Progreso {
  return ['p1', 'p2', 'p3'].reduce((actual, id) => responder(r, actual, temaId, id, respuesta, fecha).progreso, p);
}
const estado = (p: Progreso, r = dos) => Object.fromEntries(estados(r, p));

describe('estados', () => {
  it('con A→B, B sigue cerrado si A se acertó un solo día, aunque sea varias veces', () => {
    let p = todo(dos, nuevoProgreso(dos), 'a', el(1));
    p = todo(dos, p, 'a', el(1, '22:00'));
    expect(estado(p)).toEqual({ a: 'EN_CURSO', b: 'CERRADO' });
  });

  it('dos días distintos dejan A firme y abren B', () => {
    const p = todo(dos, todo(dos, nuevoProgreso(dos), 'a', el(1)), 'a', el(2));
    expect(estado(p)).toEqual({ a: 'FIRME', b: 'ABIERTO' });
  });

  it('las 23:50 y las 00:10 son dos días', () => {
    const p = todo(dos, todo(dos, nuevoProgreso(dos), 'a', el(1, '23:50')), 'a', el(2, '00:10'));
    expect(estado(p).a).toBe('FIRME');
  });

  it('fallar un repaso de A lo deja flojo sin cerrar B', () => {
    let p = todo(dos, todo(dos, nuevoProgreso(dos), 'a', el(1)), 'a', el(2));
    p = responder(dos, p, 'a', 'p1', 1, el(9)).progreso;
    expect(estado(p)).toEqual({ a: 'FLOJO', b: 'ABIERTO' });
    p = responder(dos, p, 'a', 'p1', 0, el(10)).progreso;
    expect(estado(p).a).toBe('FLOJO');
    p = responder(dos, p, 'a', 'p1', 0, el(11)).progreso;
    expect(estado(p).a).toBe('FIRME');
  });

  it('el orden de las respuestas del día no decide si un tema llega a firme', () => {
    let p = todo(dos, nuevoProgreso(dos), 'a', el(1));
    p = responder(dos, p, 'a', 'p2', 0, el(2)).progreso;
    p = responder(dos, p, 'a', 'p3', 0, el(2)).progreso;
    const completa = responder(dos, p, 'a', 'p1', 0, el(3)).progreso;
    expect(estado(completa)).toEqual({ a: 'FIRME', b: 'ABIERTO' });
    const falla = responder(dos, completa, 'a', 'p2', 1, el(3, '10:05')).progreso;
    expect(estado(falla)).toEqual({ a: 'FLOJO', b: 'ABIERTO' });
    const alReves = responder(dos, responder(dos, p, 'a', 'p2', 1, el(3)).progreso, 'a', 'p1', 0, el(3, '10:05')).progreso;
    expect(estado(alReves)).toEqual({ a: 'FLOJO', b: 'ABIERTO' });
  });

  it('si al quitar una pregunta el tema queda firme, un fallo después no cierra lo que sostiene', () => {
    const antes = ruta(tema('a', [], 4), tema('b', ['a']));
    let p = todo(antes, todo(antes, nuevoProgreso(antes), 'a', el(1)), 'a', el(2));
    p = responder(dos, p, 'a', 'p1', 1, el(9)).progreso;
    expect(estado(p)).toEqual({ a: 'FLOJO', b: 'ABIERTO' });
  });

  it('una pregunta nueva en un tema firme lo devuelve a en curso hasta afirmarla', () => {
    const p = todo(dos, todo(dos, nuevoProgreso(dos), 'a', el(1)), 'a', el(2));
    const mas = ruta(tema('a', [], 4), tema('b', ['a']));
    expect(estado(p, mas)).toEqual({ a: 'EN_CURSO', b: 'CERRADO' });
    const q = responder(mas, responder(mas, p, 'a', 'p4', 0, el(3)).progreso, 'a', 'p4', 0, el(4)).progreso;
    expect(estado(q, mas)).toEqual({ a: 'FIRME', b: 'ABIERTO' });
  });

  it('un tema en el que ya empezaste no se cierra porque falle su requisito', () => {
    let p = todo(dos, todo(dos, nuevoProgreso(dos), 'a', el(1)), 'a', el(2));
    p = responder(dos, p, 'b', 'p1', 0, el(3)).progreso;
    const conBase = ruta(tema('x'), tema('a', ['x']), tema('b', ['a']), tema('c', ['b']));
    expect(estado(p, conBase)).toEqual({ x: 'ABIERTO', a: 'FIRME', b: 'EN_CURSO', c: 'CERRADO' });
    const otra = ruta(tema('a', [], 4), tema('b', ['a']));
    expect(estado(p, otra)).toEqual({ a: 'EN_CURSO', b: 'EN_CURSO' });
    expect(responder(otra, p, 'b', 'p2', 0, el(4)).cuenta).toBe(true);
  });

  it('una marca de firme escrita a mano no abre nada', () => {
    const adulterado = JSON.stringify({ version: 1, ruta: 'prueba', respuestas: {}, firmes: { a: el(1) } });
    const resultado = importar(adulterado, dos);
    expect(resultado.ok && estado(resultado.progreso)).toEqual({ a: 'ABIERTO', b: 'CERRADO' });
    expect(resultado.ok && exportar(resultado.progreso)).not.toContain('firmes');
  });
});

describe('responder', () => {
  it('solo cuenta la primera respuesta del día', () => {
    const primera = responder(dos, nuevoProgreso(dos), 'a', 'p1', 1, el(1));
    const segunda = responder(dos, primera.progreso, 'a', 'p1', 0, el(1, '11:00'));
    expect(segunda).toMatchObject({ acierto: true, cuenta: false });
    expect(segunda.progreso).toBe(primera.progreso);
  });

  it('al viajar al este cuenta el día local aunque el instante sea anterior', () => {
    const p = responder(dos, nuevoProgreso(dos), 'a', 'p1', 0, '2026-12-01T23:50:00-05:00').progreso;
    expect(responder(dos, p, 'a', 'p1', 0, '2026-12-02T00:10:00+09:00').cuenta).toBe(true);
  });

  it('no guarda una respuesta con fecha anterior a la última', () => {
    const p = responder(dos, nuevoProgreso(dos), 'a', 'p1', 0, el(5)).progreso;
    expect(responder(dos, p, 'a', 'p1', 0, el(4))).toMatchObject({ cuenta: false, aviso: expect.stringContaining('fecha') });
  });

  it('dice qué está mal en vez de guardar basura', () => {
    const p = nuevoProgreso(dos);
    expect(() => responder(dos, p, 'b', 'p1', 0, el(1))).toThrow('cerrado');
    expect(() => responder(dos, p, 'a', 'p9', 0, el(1))).toThrow('no tiene la pregunta');
    expect(() => responder(dos, p, 'a', 'p1', 7, el(1))).toThrow('de 0 a 1');
    expect(() => responder(dos, p, 'a', 'p1', 0, '2026-02-30T10:00:00-05:00')).toThrow('Fecha no válida');
    expect(() => responder(dos, p, 'a', 'p1', 0, '2026-12-01')).toThrow('Fecha no válida');
    expect(() => responder(ruta(tema('a')), { ...p, ruta: 'otra' }, 'a', 'p1', 0, el(1))).toThrow('otra');
  });

  it('un tema llamado "constructor" empieza sin estar firme', () => {
    const r = ruta(tema('constructor'), tema('b', ['constructor']));
    expect(estados(r, nuevoProgreso(r)).get('b')).toBe('CERRADO');
  });
});

describe('calificar una respuesta corta', () => {
  const corta = { ...pregunta('c'), opciones: undefined, correcta: ['índice', 'staging area'] };

  it('ignora mayúsculas, tildes y espacios de más', () => {
    expect(calificar(corta, '  Indice ')).toBe(true);
    expect(calificar(corta, 'STAGING   AREA')).toBe(true);
    expect(calificar(corta, 'commit')).toBe(false);
    expect(() => calificar(corta, '  ')).toThrow('vacía');
  });

  it('no confunde ñ con n', () => {
    expect(calificar({ ...corta, correcta: 'año' }, 'ano')).toBe(false);
  });

  it('con exacta distingue -d de -D', () => {
    const exacta = { ...corta, correcta: '-d', exacta: true };
    expect(calificar(exacta, '-d')).toBe(true);
    expect(calificar(exacta, '-D')).toBe(false);
  });
});

describe('exportar e importar', () => {
  const p = todo(dos, todo(dos, nuevoProgreso(dos), 'a', el(1)), 'a', el(2));

  it('deja todo igual', () => {
    expect(importar(exportar(p), dos)).toEqual({ ok: true, progreso: p, perdidos: [] });
  });

  it('conserva lo que sigue en la ruta y avisa lo perdido', () => {
    const q = todo(dos, p, 'b', el(3));
    const resultado = importar(exportar(q), ruta(tema('b')));
    expect(resultado.ok && Object.keys(resultado.progreso.respuestas)).toEqual(['b/p1', 'b/p2', 'b/p3']);
    expect(resultado.ok && resultado.perdidos).toHaveLength(3);
  });

  it('rechaza otra ruta, basura y fechas malas', () => {
    expect(importar(exportar({ ...p, ruta: 'otra' }), dos)).toMatchObject({ ok: false });
    expect(importar('nada', dos)).toMatchObject({ ok: false });
    expect(importar('{"version":1}', dos)).toMatchObject({ ok: false });
    const malo = { ...p, respuestas: { 'a/p1': [{ fecha: 'ayer', acierto: true }] } };
    expect(importar(JSON.stringify(malo), dos)).toMatchObject({ ok: false, errores: [expect.stringContaining('a/p1')] });
  });

  it('acepta su propio archivo guardado con BOM', () => {
    expect(importar('\uFEFF' + exportar(p), dos)).toMatchObject({ ok: true });
  });

  it('rechaza sin reventar un "ruta" que no es texto', () => {
    expect(importar('{"version":1,"ruta":{"toString":1},"respuestas":{}}', dos)).toMatchObject({ ok: false });
  });

  it('en un archivo editado a mano deja una respuesta por día', () => {
    const editado = { ...p, respuestas: { 'a/p1': [{ fecha: el(2), acierto: true }, { fecha: el(1), acierto: false }, { fecha: el(1, '11:00'), acierto: true }] } };
    const resultado = importar(JSON.stringify(editado), dos);
    expect(resultado.ok && resultado.progreso.respuestas['a/p1']).toEqual([{ fecha: el(1), acierto: false }, { fecha: el(2), acierto: true }]);
  });
});
