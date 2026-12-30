const FORMATO = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d+)?)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)$/;

/** Dice si el texto es una fecha con hora y zona, como 2026-12-30T23:50:00-05:00. */
export function esFecha(texto: unknown): texto is string {
  if (typeof texto !== 'string') return false;
  const partes = FORMATO.exec(texto);
  if (!partes) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const real = new Date(Date.UTC(anio, mes - 1, dia));
  return real.getUTCMonth() === mes - 1 && real.getUTCDate() === dia;
}

/** Lanza un error que dice cómo escribir la fecha si no es válida. */
export function exigirFecha(fecha: string): void {
  if (!esFecha(fecha)) {
    throw new Error(`Fecha no válida: "${fecha}". Usa año-mes-día, hora y zona, como 2026-12-30T23:50:00-05:00.`);
  }
}

/** Día local de la persona: el que está escrito en la fecha, antes de convertir zonas. */
export function diaDe(fecha: string): string {
  return fecha.slice(0, 10);
}

/** Suma días de calendario a un día escrito como año-mes-día. */
export function sumarDias(dia: string, cantidad: number): string {
  return new Date(Date.parse(`${dia}T00:00:00Z`) + cantidad * 86_400_000).toISOString().slice(0, 10);
}
