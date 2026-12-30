import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import git from '../src/rutas/git-por-dentro.json';
import cicd from '../src/rutas/cicd-github-actions.json';
import { nuevoProgreso, responder, type Ruta } from '../src/nucleo/indice.ts';
import { ordenDeOpciones } from '../src/pantalla/orden.ts';
import { AVISO_SIN_GUARDAR, guardarProgreso, leerProgreso, type Almacen } from '../src/pantalla/almacen.ts';
import { plano } from '../src/pantalla/plano.ts';
import { el } from './util.ts';

describe('orden de las opciones', () => {
  it('es una permutación estable por pregunta y día', () => {
    fc.assert(
      fc.property(fc.string(), fc.integer({ min: 2, max: 6 }), (clave, n) => {
        const a = ordenDeOpciones(clave, '2026-12-30', n);
        expect(ordenDeOpciones(clave, '2026-12-30', n)).toEqual(a);
        expect([...a].sort()).toEqual(Array.from({ length: n }, (_, i) => i));
      }),
    );
  });
  it('cambia entre días: la opción 0 pasa por todas las posiciones', () => {
    const posiciones = Array.from({ length: 30 }, (_, d) => ordenDeOpciones('blobs/nombre', `2027-01-${d + 1}`, 3).indexOf(0));
    expect(new Set(posiciones).size).toBe(3);
  });
});

function memoria(): Almacen & { datos: Map<string, string> } {
  const datos = new Map<string, string>();
  return { datos, getItem: (c) => datos.get(c) ?? null, setItem: (c, v) => void datos.set(c, v) };
}

describe('guardado en el navegador', () => {
  const ruta = git as Ruta;
  it('recupera lo guardado', () => {
    const m = memoria();
    const { progreso } = responder(ruta, nuevoProgreso(ruta), 'blobs', 'nombre', 1, el(1));
    expect(guardarProgreso(() => m, ruta.id, progreso)).toBeUndefined();
    expect(leerProgreso(() => m, ruta.id, ruta)).toEqual({ progreso, aviso: undefined });
  });
  it('sigue si el almacenamiento falla y lo dice', () => {
    const roto = () => {
      throw new Error('SecurityError');
    };
    expect(leerProgreso(roto, ruta.id, ruta)).toEqual({ progreso: nuevoProgreso(ruta), aviso: AVISO_SIN_GUARDAR });
    expect(guardarProgreso(roto, ruta.id, nuevoProgreso(ruta))).toBe(AVISO_SIN_GUARDAR);
  });
  it('aparta lo que no puede leer', () => {
    const m = memoria();
    m.setItem('cimiento:v1:git', 'basura');
    const leido = leerProgreso(() => m, 'git', ruta);
    expect(leido.aviso).toMatch(/empiezas de cero/);
    expect(m.datos.get('cimiento:v1:git:apartado')).toBe('basura');
  });
});

describe('plano de la obra', () => {
  it.each([git, cicd] as Ruta[])('cada tema va encima de lo que requiere y nada se pisa: $titulo', (ruta) => {
    for (const maximo of [3, 5]) {
      const { lugares, porFila } = plano(ruta.temas, maximo);
      expect(porFila).toBeLessThanOrEqual(maximo);
      for (const t of ruta.temas) {
        const yo = lugares.get(t.id)!;
        for (const r of t.requiere) expect(yo.fila).toBeGreaterThan(lugares.get(r)!.fila);
        for (const otro of lugares.values()) {
          if (otro.id !== t.id && otro.fila === yo.fila) expect(Math.abs(otro.centro - yo.centro)).toBeGreaterThan(1 / porFila - 1e-9);
        }
        expect(yo.centro).toBeGreaterThanOrEqual(1 / porFila / 2 - 1e-9);
        expect(yo.centro).toBeLessThanOrEqual(1 - 1 / porFila / 2 + 1e-9);
      }
    }
  });
});
