import { exportar, importar, nuevoProgreso, type Progreso, type Ruta } from '../nucleo/indice.ts';

export interface Almacen {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
}

export type Abrir = () => Almacen;

export const PREFIJO = 'cimiento:v1:';

export const AVISO_SIN_GUARDAR =
  'Este navegador no deja guardar. Puedes seguir, pero descarga tu progreso antes de cerrar la página.';

/** Lee un texto guardado; si el almacenamiento falla, lo dice en `falla`. */
export function leerTexto(abrir: Abrir, clave: string): { texto: string | null; falla?: string } {
  try {
    return { texto: abrir().getItem(PREFIJO + clave) };
  } catch {
    return { texto: null, falla: AVISO_SIN_GUARDAR };
  }
}

/** Guarda un texto y devuelve el aviso si no se pudo. */
export function guardarTexto(abrir: Abrir, clave: string, texto: string): string | undefined {
  try {
    abrir().setItem(PREFIJO + clave, texto);
    return undefined;
  } catch {
    return AVISO_SIN_GUARDAR;
  }
}

/** Progreso guardado de una ruta. Lo que no se puede leer se aparta, no se borra. */
export function leerProgreso(abrir: Abrir, clave: string, ruta: Ruta): { progreso: Progreso; aviso?: string } {
  const { texto, falla } = leerTexto(abrir, clave);
  if (texto === null) return { progreso: nuevoProgreso(ruta), aviso: falla };
  const leido = importar(texto, ruta);
  if (leido.ok) {
    const aviso = leido.perdidos.length > 0 ? `La ruta cambió y esto ya no existe. ${leido.perdidos.join(' ')}` : undefined;
    return { progreso: leido.progreso, aviso };
  }
  const apartado = guardarTexto(abrir, `${clave}:apartado`, texto);
  return {
    progreso: nuevoProgreso(ruta),
    aviso: `No se pudo leer el progreso guardado y empiezas de cero. ${leido.errores[0]}${apartado ? '' : ' El texto anterior quedó apartado en este navegador.'}`,
  };
}

export function guardarProgreso(abrir: Abrir, clave: string, progreso: Progreso): string | undefined {
  return guardarTexto(abrir, clave, exportar(progreso));
}
