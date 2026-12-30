import { describe, expect, it } from 'vitest';
import { EJEMPLO_DE_RUTA, erroresParaPegar, pedidoDeRuta, validarRuta } from '../src/nucleo/indice.ts';

describe('pedir una ruta a una IA', () => {
  it('el ejemplo que se le muestra pasa el validador', () => {
    expect(validarRuta(JSON.stringify(EJEMPLO_DE_RUTA)).ok).toBe(true);
  });

  it('incluye el tema y el formato', () => {
    const texto = pedidoDeRuta('  redes TCP ');
    expect(texto).toContain('sobre: redes TCP\n');
    expect(texto).toContain('"requiere": []');
    expect(() => pedidoDeRuta(' ')).toThrow('Falta el tema');
  });

  it('arma los errores para pegarlos de vuelta', () => {
    const resultado = validarRuta('{"version":1}');
    expect(!resultado.ok && erroresParaPegar(resultado.errores)).toContain('- temas: ');
  });
});
