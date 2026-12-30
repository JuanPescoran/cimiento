export interface Pregunta {
  id: string;
  enunciado: string;
  opciones?: string[];
  correcta: number | string | string[];
  exacta?: boolean;
  porque: string;
  enlace: string;
}

export interface Tema {
  id: string;
  titulo: string;
  resumen: string;
  enlace: string;
  requiere: string[];
  preguntas: Pregunta[];
}

export interface Ruta {
  version: 1;
  id: string;
  titulo: string;
  temas: Tema[];
}

export interface ErrorDeRuta {
  donde: string;
  mensaje: string;
}

export type Validacion = { ok: true; ruta: Ruta } | { ok: false; errores: ErrorDeRuta[] };

export const LIMITES = {
  archivo: 500_000,
  id: 60,
  titulo: 80,
  resumen: 600,
  enunciado: 300,
  opcion: 200,
  respuesta: 80,
  porque: 600,
  enlace: 300,
  temas: 100,
  preguntasMin: 3,
  preguntasMax: 20,
  opcionesMin: 2,
  opcionesMax: 6,
} as const;

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

type Objeto = Record<string, unknown>;

function esObjeto(valor: unknown): valor is Objeto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/** Valida el texto de una ruta y devuelve todos los errores encontrados, cada uno con su lugar. */
export function validarRuta(texto: string): Validacion {
  const fallo = (donde: string, mensaje: string): Validacion => ({ ok: false, errores: [{ donde, mensaje }] });
  if (texto.length > LIMITES.archivo) {
    return fallo('archivo', `Pasa de ${LIMITES.archivo} caracteres. Parte la ruta en dos.`);
  }
  const limpio = texto.trim().replace(/^```[a-z]*\s*\n([\s\S]*?)\n\s*```$/i, '$1');
  let datos: unknown;
  try {
    datos = JSON.parse(limpio);
  } catch (error) {
    const lugar = /line (\d+) column (\d+)/.exec((error as Error).message);
    const donde = !limpio.startsWith('{') ? ' El texto no empieza con {.' : lugar ? ` Falla en la línea ${lugar[1]}, columna ${lugar[2]}.` : '';
    return fallo('archivo', `No es JSON válido.${donde} Deja solo el objeto, desde { hasta }, sin comas de más.`);
  }

  const errores: ErrorDeRuta[] = [];
  const anotar = (donde: string, mensaje: string) => errores.push({ donde, mensaje });

  const revisarCampos = (objeto: Objeto, donde: string, permitidos: string[]) => {
    for (const campo of Object.keys(objeto)) {
      if (!permitidos.includes(campo)) {
        anotar(donde, `Sobra el campo "${campo}". Los campos aquí son: ${permitidos.join(', ')}.`);
      }
    }
  };
  const revisarTexto = (valor: unknown, donde: string, maximo: number): valor is string => {
    if (typeof valor !== 'string' || valor.trim() === '') {
      anotar(donde, 'Falta: escribe un texto que no esté vacío.');
      return false;
    }
    if (valor.length > maximo) anotar(donde, `Texto demasiado largo: tiene ${valor.length} caracteres y el máximo es ${maximo}.`);
    return true;
  };
  const revisarId = (valor: unknown, donde: string): valor is string => {
    if (!revisarTexto(valor, donde, LIMITES.id)) return false;
    if (!ID.test(valor)) anotar(donde, `"${valor}" no sirve de id: usa minúsculas sin tildes, números y guiones, como "ramas-git".`);
    return true;
  };
  const revisarEnlace = (valor: unknown, donde: string) => {
    if (!revisarTexto(valor, donde, LIMITES.enlace)) return;
    if (!/^https?:\/\/[^\s/]+\.[^\s]+$/.test(valor)) anotar(donde, `"${valor}" no es un enlace: empieza con https:// y sin espacios.`);
  };

  const revisarPregunta = (pregunta: unknown, donde: string, vistas: Set<string>) => {
    if (!esObjeto(pregunta)) return anotar(donde, 'Cada pregunta debe ser un objeto entre llaves.');
    revisarCampos(pregunta, donde, ['id', 'enunciado', 'opciones', 'correcta', 'exacta', 'porque', 'enlace']);
    const { id, enunciado, opciones, correcta, exacta, porque, enlace } = pregunta;
    if (revisarId(id, `${donde}.id`)) {
      if (vistas.has(id)) anotar(`${donde}.id`, `Id repetido en el tema: "${id}". Cambia uno.`);
      vistas.add(id);
    }
    revisarTexto(enunciado, `${donde}.enunciado`, LIMITES.enunciado);
    revisarTexto(porque, `${donde}.porque`, LIMITES.porque);
    revisarEnlace(enlace, `${donde}.enlace`);
    if (exacta !== undefined && (typeof exacta !== 'boolean' || opciones !== undefined)) {
      anotar(`${donde}.exacta`, 'Va solo en respuestas cortas, con true o false.');
    }
    if (opciones === undefined) {
      const aceptadas: unknown[] = Array.isArray(correcta) ? correcta : [correcta];
      if (aceptadas.length === 0) anotar(`${donde}.correcta`, 'Falta la respuesta: escribe un texto o una lista de textos.');
      for (const respuesta of aceptadas) revisarTexto(respuesta, `${donde}.correcta`, LIMITES.respuesta);
      return;
    }
    if (!Array.isArray(opciones) || opciones.length < LIMITES.opcionesMin || opciones.length > LIMITES.opcionesMax) {
      return anotar(`${donde}.opciones`, `Pon de ${LIMITES.opcionesMin} a ${LIMITES.opcionesMax} opciones en una lista.`);
    }
    const textos = new Set<string>();
    opciones.forEach((opcion, i) => {
      if (!revisarTexto(opcion, `${donde}.opciones[${i}]`, LIMITES.opcion)) return;
      if (textos.has(opcion.trim())) anotar(`${donde}.opciones[${i}]`, `Opción repetida: "${opcion}".`);
      textos.add(opcion.trim());
    });
    if (typeof correcta !== 'number' || !Number.isInteger(correcta) || correcta < 0 || correcta >= opciones.length) {
      anotar(`${donde}.correcta`, `Opción correcta fuera de rango: pon un número de 0 a ${opciones.length - 1} (0 es la primera).`);
    }
  };

  if (!esObjeto(datos)) return fallo('archivo', 'La ruta debe ser un objeto entre llaves.');
  revisarCampos(datos, 'ruta', ['version', 'id', 'titulo', 'temas']);
  if (datos.version !== 1) anotar('version', 'Pon "version": 1, que es la única que existe.');
  revisarId(datos.id, 'id');
  revisarTexto(datos.titulo, 'titulo', LIMITES.titulo);
  const temas = datos.temas;
  if (!Array.isArray(temas) || temas.length === 0 || temas.length > LIMITES.temas) {
    anotar('temas', `Pon de 1 a ${LIMITES.temas} temas en una lista.`);
    return { ok: false, errores };
  }

  const requisitos = new Map<string, string[]>();
  const repetidos = new Set<string>();
  temas.forEach((tema: unknown, i) => {
    const donde = `temas[${i}]`;
    if (!esObjeto(tema)) return anotar(donde, 'Cada tema debe ser un objeto entre llaves.');
    revisarCampos(tema, donde, ['id', 'titulo', 'resumen', 'enlace', 'requiere', 'preguntas']);
    const { id, titulo, resumen, enlace, requiere, preguntas } = tema;
    const conId = revisarId(id, `${donde}.id`);
    revisarTexto(titulo, `${donde}.titulo`, LIMITES.titulo);
    revisarTexto(resumen, `${donde}.resumen`, LIMITES.resumen);
    revisarEnlace(enlace, `${donde}.enlace`);
    const lista: string[] = [];
    if (!Array.isArray(requiere)) {
      anotar(`${donde}.requiere`, 'Pon una lista de ids de temas; si no requiere nada, [].');
    } else {
      requiere.forEach((requisito, j) => {
        if (typeof requisito !== 'string') anotar(`${donde}.requiere[${j}]`, 'Cada requisito es el id de un tema, entre comillas.');
        else if (lista.includes(requisito)) anotar(`${donde}.requiere[${j}]`, `Requisito repetido: "${requisito}".`);
        else lista.push(requisito);
      });
    }
    if (conId) {
      if (requisitos.has(id)) {
        repetidos.add(id);
        anotar(`${donde}.id`, `Id repetido: "${id}" ya lo usa otro tema.`);
      } else requisitos.set(id, lista);
    }
    if (!Array.isArray(preguntas) || preguntas.length < LIMITES.preguntasMin) {
      anotar(`${donde}.preguntas`, `El tema necesita al menos ${LIMITES.preguntasMin} preguntas.`);
    } else if (preguntas.length > LIMITES.preguntasMax) {
      anotar(`${donde}.preguntas`, `El tema tiene ${preguntas.length} preguntas y el máximo es ${LIMITES.preguntasMax}.`);
    }
    if (Array.isArray(preguntas)) {
      const vistas = new Set<string>();
      preguntas.forEach((pregunta, j) => revisarPregunta(pregunta, `${donde}.preguntas[${j}]`, vistas));
    }
  });

  temas.forEach((tema: unknown, i) => {
    if (!esObjeto(tema) || !Array.isArray(tema.requiere)) return;
    tema.requiere.forEach((requisito, j) => {
      if (typeof requisito === 'string' && !requisitos.has(requisito)) {
        anotar(`temas[${i}].requiere[${j}]`, `No existe ningún tema con id "${requisito}".`);
      }
    });
  });

  for (const ciclo of ciclos(requisitos)) {
    anotar('temas', `Ciclo: ${ciclo.join(' → ')}. Cada tema requiere al siguiente; quita uno de esos requisitos.`);
  }
  if (temas.every((tema: unknown) => esObjeto(tema) && Array.isArray(tema.requiere) && tema.requiere.length > 0)) {
    anotar('temas', 'Ningún tema inicial: al menos uno debe tener "requiere": [].');
  }

  return errores.length > 0 ? { ok: false, errores } : { ok: true, ruta: datos as unknown as Ruta };
}

/** Por cada requisito que está en un ciclo, el recorrido más corto que lo contiene; sin repetidos. */
function ciclos(requisitos: Map<string, string[]>): string[][] {
  const orden = [...requisitos.keys()];
  const hallados = new Map<string, string[]>();
  for (const [desde, lista] of requisitos) {
    for (const hacia of lista) {
      const vuelta = camino(requisitos, hacia, desde);
      if (!vuelta) continue;
      const ciclo = [desde, ...vuelta.slice(0, -1)];
      const primero = ciclo.reduce((menor, id, i) => (orden.indexOf(id) < orden.indexOf(ciclo[menor]!) ? i : menor), 0);
      const girado = [...ciclo.slice(primero), ...ciclo.slice(0, primero)];
      hallados.set(girado.join(' '), [...girado, girado[0]!]);
    }
  }
  return [...hallados.values()];
}

function camino(requisitos: Map<string, string[]>, origen: string, destino: string): string[] | undefined {
  const cola = [[origen]];
  const vistos = new Set([origen]);
  for (const recorrido of cola) {
    const actual = recorrido.at(-1)!;
    if (actual === destino) return recorrido;
    for (const siguiente of requisitos.get(actual) ?? []) {
      if (vistos.has(siguiente)) continue;
      vistos.add(siguiente);
      cola.push([...recorrido, siguiente]);
    }
  }
  return undefined;
}
