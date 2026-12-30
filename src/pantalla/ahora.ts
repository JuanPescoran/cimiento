/** La fecha y hora de este equipo, con su zona, como la pide el núcleo. */
export function ahora(fecha = new Date()): string {
  const dos = (n: number) => String(Math.trunc(Math.abs(n))).padStart(2, '0');
  const zona = -fecha.getTimezoneOffset();
  const local = new Date(fecha.getTime() + zona * 60_000).toISOString().slice(0, 19);
  return `${local}${zona < 0 ? '-' : '+'}${dos(zona / 60)}:${dos(zona % 60)}`;
}
