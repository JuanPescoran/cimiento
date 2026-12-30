export interface Pieza {
  id: string;
  requiere: string[];
}

export interface Lugar {
  id: string;
  fila: number;
  centro: number;
}

export interface Plano {
  lugares: Map<string, Lugar>;
  filas: number;
  porFila: number;
}

/**
 * Coloca cada tema encima de todo lo que requiere. La fila 0 es el suelo y `centro` va de 0 a 1.
 * Ningún par de bloques de una fila se pisa: cada uno mide 1/porFila.
 */
export function plano(temas: readonly Pieza[], maximo: number): Plano {
  const porId = new Map(temas.map((t) => [t.id, t]));
  const alturas = new Map<string, number>();
  const altura = (id: string): number => {
    const sabida = alturas.get(id);
    if (sabida !== undefined) return sabida;
    const valor = Math.max(-1, ...porId.get(id)!.requiere.map(altura)) + 1;
    alturas.set(id, valor);
    return valor;
  };
  temas.forEach((t) => altura(t.id));

  const niveles: Pieza[][] = [];
  for (const t of temas) (niveles[alturas.get(t.id)!] ??= []).push(t);
  const porFila = Math.max(1, Math.min(maximo, Math.max(...niveles.map((n) => n.length))));

  const lugares = new Map<string, Lugar>();
  let fila = 0;
  for (const nivel of niveles) {
    const deseado = (t: Pieza) =>
      t.requiere.length === 0 ? 0.5 : t.requiere.reduce((s, id) => s + lugares.get(id)!.centro, 0) / t.requiere.length;
    const enOrden = nivel.map((t) => ({ t, x: deseado(t) })).sort((a, b) => a.x - b.x);
    for (let i = 0; i < enOrden.length; i += porFila) {
      const grupo = enOrden.slice(i, i + porFila);
      const ancho = 1 / porFila;
      const centros = grupo.map((g) => Math.min(1 - ancho / 2, Math.max(ancho / 2, g.x)));
      const juntos = grupo.every((g) => Math.abs(g.x - grupo[0]!.x) < 0.001);
      if (juntos) centros.forEach((_, j) => (centros[j] = grupo[0]!.x + (j - (grupo.length - 1) / 2) * ancho));
      for (let j = 0; j < centros.length; j++) {
        centros[j] = Math.max(centros[j]!, j === 0 ? ancho / 2 : centros[j - 1]! + ancho);
      }
      for (let j = centros.length - 1; j >= 0; j--) {
        centros[j] = Math.min(centros[j]!, j === centros.length - 1 ? 1 - ancho / 2 : centros[j + 1]! - ancho);
      }
      grupo.forEach((g, j) => lugares.set(g.t.id, { id: g.t.id, fila, centro: centros[j]! }));
      fila++;
    }
  }
  return { lugares, filas: fila, porFila };
}
