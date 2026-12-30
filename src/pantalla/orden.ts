function huella(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Posiciones originales de las opciones en el orden en que se muestran: igual para la misma clave y día. */
export function ordenDeOpciones(clave: string, dia: string, cuantas: number): number[] {
  return Array.from({ length: cuantas }, (_, i) => i).sort((a, b) => huella(`${clave}|${dia}|${a}`) - huella(`${clave}|${dia}|${b}`));
}
