import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { estados, exportar, hoy, importar, nuevoProgreso, responder, sumarDias, type Progreso, type Ruta } from '../src/nucleo/indice.ts';
import { ruta, tema } from './util.ts';

const rutas = fc
  .array(fc.array(fc.nat(5), { maxLength: 2 }), { minLength: 1, maxLength: 6 })
  .map((grafo) => ruta(...grafo.map((previos, i) => tema(`t${i}`, i === 0 ? [] : [...new Set(previos.map((n) => `t${n % i}`))]))));

const acierta = fc.integer({ min: 0, max: 7 }).map((n) => n > 0);
const pasos = fc.array(fc.record({ tema: fc.nat(), aciertos: fc.tuple(acierta, acierta, acierta), salto: fc.nat(2) }), {
  maxLength: 40,
  size: 'max',
});

interface Paso {
  tema: number;
  aciertos: boolean[];
  salto: number;
}

function estudiar(r: Ruta, lista: Paso[]) {
  let progreso: Progreso = nuevoProgreso(r);
  let dia = '2026-01-01';
  const vistos: Progreso[] = [progreso];
  for (const paso of lista) {
    dia = sumarDias(dia, paso.salto);
    const disponibles = r.temas.filter((t) => estados(r, progreso).get(t.id) !== 'CERRADO');
    const elegido = disponibles[paso.tema % disponibles.length]!;
    paso.aciertos.forEach((acierto, i) => {
      progreso = responder(r, progreso, elegido.id, `p${i + 1}`, acierto ? 0 : 1, `${dia}T10:00:00-05:00`).progreso;
    });
    vistos.push(progreso);
  }
  return { progreso, vistos, fecha: `${sumarDias(dia, 1)}T10:00:00-05:00` };
}

function llegoAFirme(progreso: Progreso, temaId: string): boolean {
  const preguntas = [1, 2, 3].map((i) => progreso.respuestas[`${temaId}/p${i}`] ?? []);
  const dias = preguntas.flat().map((r) => r.fecha.slice(0, 10));
  const aciertos = (lista: { fecha: string; acierto: boolean }[], antesDe: (d: string) => boolean) =>
    lista.filter((r) => antesDe(r.fecha.slice(0, 10))).reduce((n, r) => (r.acierto ? n + 1 : 0), 0);
  return dias.some((dia) => preguntas.every((h) => aciertos(h, (d) => d < dia) >= 2 || aciertos(h, (d) => d <= dia) >= 2));
}

describe('propiedades', () => {
  it('ningún tema abierto tiene un requisito que nunca estuvo firme', async () => {
    let abiertosConRequisito = 0;
    await fc.assert(
      fc.property(rutas, pasos, (r, lista) => {
        for (const progreso of estudiar(r, lista).vistos) {
          const actual = estados(r, progreso);
          const firmesAlgunaVez = new Set(r.temas.filter((t) => llegoAFirme(progreso, t.id)).map((t) => t.id));
          for (const t of r.temas) {
            if (actual.get(t.id) === 'CERRADO') continue;
            expect(t.requiere.every((id) => firmesAlgunaVez.has(id))).toBe(true);
            abiertosConRequisito += t.requiere.length;
          }
        }
      }),
      { numRuns: 60 },
    );
    expect(abiertosConRequisito).toBeGreaterThan(0);
  });

  it('la cola nunca pasa del tiempo ni incluye temas cerrados', async () => {
    await fc.assert(
      fc.property(rutas, pasos, fc.double({ min: 0, max: 40, noNaN: true }), (r, lista, minutos) => {
        const { progreso, fecha } = estudiar(r, lista);
        const cola = hoy(r, progreso, fecha, minutos);
        expect(cola.toca.reduce((suma, t) => suma + t.minutos, 0)).toBe(cola.minutos);
        expect(cola.minutos).toBeLessThanOrEqual(minutos);
        for (const t of cola.toca) expect(estados(r, progreso).get(t.temaId)).not.toBe('CERRADO');
      }),
      { numRuns: 100 },
    );
  });

  it('exportar e importar deja todo igual', async () => {
    await fc.assert(
      fc.property(rutas, pasos, (r, lista) => {
        const { progreso } = estudiar(r, lista);
        expect(importar(exportar(progreso), r)).toEqual({ ok: true, progreso, perdidos: [] });
      }),
      { numRuns: 60 },
    );
  });
});
