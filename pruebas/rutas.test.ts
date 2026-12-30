import { describe, expect, it } from 'vitest';
import cicd from '../src/rutas/cicd-github-actions.json';
import git from '../src/rutas/git-por-dentro.json';
import { calificar, hoy, nuevoProgreso, validarRuta, type Ruta } from '../src/nucleo/indice.ts';

describe.each([
  ['Git por dentro', git as Ruta, /^https:\/\/git-scm\.com\/book\/en\/v2\//],
  ['CI/CD con GitHub Actions', cicd as Ruta, /^https:\/\/docs\.github\.com\/en\/actions\//],
])('ruta incluida «%s»', (titulo, ruta, fuente) => {
  const preguntas = ruta.temas.flatMap((t) => t.preguntas);

  it('pasa el validador', () => {
    expect(validarRuta(JSON.stringify(ruta))).toMatchObject({ ok: true });
    expect(ruta.titulo).toBe(titulo);
  });

  it('tiene de 10 a 12 temas con 3 preguntas, cada una con su fuente', () => {
    expect(ruta.temas.length).toBeGreaterThanOrEqual(10);
    expect(ruta.temas.length).toBeLessThanOrEqual(12);
    for (const t of ruta.temas) expect(t.preguntas).toHaveLength(3);
    for (const x of [...ruta.temas, ...preguntas]) expect(x.enlace).toMatch(fuente);
  });

  it('su respuesta correcta se califica como correcta y no está siempre en el mismo sitio', () => {
    for (const p of preguntas) expect(calificar(p, p.opciones ? (p.correcta as number) : [p.correcta].flat()[0]!)).toBe(true);
    const posiciones = preguntas.filter((p) => p.opciones).map((p) => p.correcta);
    for (const i of [0, 1, 2]) expect(posiciones.filter((c) => c === i).length).toBeGreaterThan(posiciones.length / 5);
  });

  it.each([
    ['larga', Math.max],
    ['corta', Math.min],
  ])('la respuesta correcta no se adivina por %s', (_, extremo) => {
    const conOpciones = preguntas.filter((p) => p.opciones);
    const delatadas = conOpciones.filter((p) => p.opciones![p.correcta as number]!.length === extremo(...p.opciones!.map((o) => o.length)));
    expect(delatadas.length / conOpciones.length).toBeLessThanOrEqual(0.4);
    expect(delatadas.length / conOpciones.length).toBeGreaterThanOrEqual(0.15);
  });

  it('la pregunta de los deltas no enseña que siempre queda entera la versión nueva', () => {
    const delta = preguntas.find((p) => p.id === 'delta');
    if (delta) expect(delta.opciones![delta.correcta as number]).toContain('más grande');
  });

  it('acepta el comando completo donde se pide una opción', () => {
    const tipo = preguntas.find((p) => p.id === 'tipo' && p.exacta);
    if (tipo) for (const r of ['-t', 'git cat-file -t', 'cat-file -t']) expect(calificar(tipo, r)).toBe(true);
  });

  it('el primer día tiene algo que hacer', () => {
    expect(hoy(ruta, nuevoProgreso(ruta), '2026-12-30T10:00:00-05:00', 10).toca.length).toBeGreaterThan(0);
  });
});
