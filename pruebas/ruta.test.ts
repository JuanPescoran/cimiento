import { describe, expect, it } from 'vitest';
import { validarRuta, type ErrorDeRuta } from '../src/nucleo/indice.ts';
import { ruta, tema } from './util.ts';

const errores = (datos: unknown): ErrorDeRuta[] => {
  const resultado = validarRuta(typeof datos === 'string' ? datos : JSON.stringify(datos));
  return resultado.ok ? [] : resultado.errores;
};
const lineas = (datos: unknown) => errores(datos).map((e) => `${e.donde}: ${e.mensaje}`).join('\n');
const cambiada = (cambio: (r: any) => void) => {
  const datos: any = ruta(tema('a'), tema('b', ['a']));
  cambio(datos);
  return datos;
};

describe('validarRuta', () => {
  it('acepta una ruta bien hecha, también envuelta en un bloque de código', () => {
    const texto = JSON.stringify(ruta(tema('a')));
    expect(validarRuta(texto).ok).toBe(true);
    expect(validarRuta('```json\n' + texto + '\n```').ok).toBe(true);
  });

  it('rechaza el ciclo A→B→A y muestra el recorrido', () => {
    expect(lineas(ruta(tema('a', ['b']), tema('b', ['a'])))).toContain('Ciclo: a → b → a');
  });

  it('muestra un ciclo largo y el que se requiere a sí mismo', () => {
    const texto = lineas(ruta(tema('inicio'), tema('a', ['b']), tema('b', ['c']), tema('c', ['a']), tema('d', ['d'])));
    expect(texto).toContain('Ciclo: a → b → c → a');
    expect(texto).toContain('Ciclo: d → d');
  });

  it('muestra también los ciclos que comparten temas, sin repetirlos', () => {
    const texto = lineas(ruta(tema('inicio'), tema('a', ['b', 'c']), tema('b', ['a']), tema('c', ['b'])));
    expect(texto).toContain('Ciclo: a → b → a.');
    expect(texto).toContain('Ciclo: a → c → b → a.');
    expect(texto.match(/Ciclo:/g)).toHaveLength(2);
  });

  it.each<[string, (r: any) => void, string]>([
    ['id de tema repetido', (r) => (r.temas[1].id = 'a'), 'temas[1].id: Id repetido'],
    ['id de pregunta repetido', (r) => (r.temas[0].preguntas[1].id = 'p1'), 'temas[0].preguntas[1].id: Id repetido'],
    ['requisito que no existe', (r) => (r.temas[1].requiere = ['z']), 'temas[1].requiere[0]: No existe ningún tema con id "z"'],
    ['menos de 3 preguntas', (r) => r.temas[1].preguntas.pop(), 'temas[1].preguntas: El tema necesita al menos 3'],
    ['pregunta sin porqué', (r) => delete r.temas[0].preguntas[2].porque, 'temas[0].preguntas[2].porque: Falta'],
    ['opción fuera de rango', (r) => (r.temas[0].preguntas[0].correcta = 2), 'temas[0].preguntas[0].correcta: Opción correcta fuera de rango'],
    ['opción como texto', (r) => (r.temas[0].preguntas[0].correcta = 'sí'), 'fuera de rango'],
    ['sin tema inicial', (r) => (r.temas[0].requiere = ['b']), 'Ningún tema inicial'],
    ['texto demasiado largo', (r) => (r.temas[0].resumen = 'x'.repeat(601)), 'temas[0].resumen: Texto demasiado largo'],
    ['enlace que ejecuta código', (r) => (r.temas[0].enlace = 'javascript:alert(1)'), 'temas[0].enlace'],
    ['campo mal escrito', (r) => (r.temas[0].requisitos = []), 'Sobra el campo "requisitos"'],
    ['versión desconocida', (r) => (r.version = 2), 'version:'],
    ['id con espacios', (r) => (r.temas[0].id = 'Mi Tema'), 'no sirve de id'],
    ['sin temas', (r) => (r.temas = []), 'temas:'],
    ['opciones repetidas', (r) => (r.temas[0].preguntas[0].opciones = ['sí', 'sí']), 'Opción repetida'],
    ['respuesta corta vacía', (r) => Object.assign(r.temas[0].preguntas[0], { opciones: undefined, correcta: [] }), 'Falta la respuesta'],
  ])('detecta %s y dice dónde', (_, cambio, esperado) => {
    expect(lineas(cambiada(cambio))).toContain(esperado);
  });

  it('junta todos los errores de una vez', () => {
    const datos = cambiada((r) => {
      delete r.temas[0].preguntas[0].porque;
      r.temas[1].requiere = ['z'];
      r.titulo = '';
    });
    expect(errores(datos)).toHaveLength(3);
  });

  it.each(['', 'hola', '[1]', 'null', '{"temas": [null, 3]}', '{"version":1,"temas":[{"requiere":[1],"preguntas":[null]}]}'])(
    'no revienta con la entrada %j',
    (texto) => expect(errores(texto).length).toBeGreaterThan(0),
  );

  it('dice en qué línea se rompe el JSON, en español', () => {
    expect(lineas('{\n  "version": 1,\n}')).toBe(
      'archivo: No es JSON válido. Falla en la línea 3, columna 1. Deja solo el objeto, desde { hasta }, sin comas de más.',
    );
  });

  it('si el texto no empieza con { lo dice', () => {
    expect(lineas('Claro, aquí tienes tu ruta: {}')).toBe('archivo: No es JSON válido. El texto no empieza con {. Deja solo el objeto, desde { hasta }, sin comas de más.');
  });

  it('rechaza un archivo enorme', () => {
    expect(lineas('x'.repeat(500_001))).toContain('Pasa de');
  });
});
