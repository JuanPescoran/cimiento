import { useEffect, useRef, useState } from 'react';
import { corregirFechas, diaDe, estados as calcularEstados, hoy, responder, validarRuta, type Progreso, type Ruta } from '../nucleo/indice.ts';
import cicd from '../rutas/cicd-github-actions.json';
import git from '../rutas/git-por-dentro.json';
import { ahora } from './ahora.ts';
import { guardarProgreso, guardarTexto, leerProgreso, leerTexto, PREFIJO } from './almacen.ts';
import { Obra } from './Obra.tsx';
import { Sesion, type Contestada, type Paso } from './Sesion.tsx';
import { Taller } from './Taller.tsx';
import { corto, NOMBRE_DE_ESTADO } from './textos.ts';

const INCLUIDAS = [git as Ruta, cicd as Ruta];
const abrir = () => window.localStorage;

interface Estudio {
  ruta: Ruta;
  clave: string;
  progreso: Progreso;
  minutos: number;
  plan: Paso[];
  indice: number;
  contestada?: Contestada;
  aviso?: string;
}

function armar(ruta: Ruta, progreso: Progreso, minutos: number): Paso[] {
  return hoy(ruta, progreso, ahora(), minutos).toca.flatMap((t) =>
    t.preguntas.map((preguntaId) => ({ temaId: t.temaId, preguntaId, motivo: t.motivo, nuevo: t.tipo === 'nuevo' })),
  );
}

function rutaPropia(): { ruta?: Ruta; aviso?: string } {
  const { texto } = leerTexto(abrir, 'propia');
  if (texto === null) return {};
  const validacion = validarRuta(texto);
  return validacion.ok ? { ruta: validacion.ruta } : { aviso: 'Tu ruta guardada ya no pasa la revisión. Pégala otra vez en «Estudiar tu propia ruta» para ver los errores.' };
}

const claveDe = (ruta: Ruta) => (INCLUIDAS.includes(ruta) ? ruta.id : `propia:${ruta.id}`);

function abrirEstudio(ruta: Ruta, minutos: number): Estudio {
  const clave = claveDe(ruta);
  const { progreso, aviso } = leerProgreso(abrir, clave, ruta);
  return { ruta, clave, progreso, minutos, plan: armar(ruta, progreso, minutos), indice: 0, aviso };
}

export function App() {
  const [guardada] = useState(rutaPropia);
  const [propia, setPropia] = useState(guardada.ruta);
  const rutas = propia ? [...INCLUIDAS, propia] : INCLUIDAS;
  const [estudio, setEstudio] = useState<Estudio>(() => {
    const ultima = leerTexto(abrir, 'ultima').texto;
    const ruta = rutas.find((r) => claveDe(r) === ultima) ?? INCLUIDAS[0]!;
    const minutos = Number(leerTexto(abrir, 'minutos').texto) || 10;
    const abierto = abrirEstudio(ruta, minutos);
    return { ...abierto, aviso: guardada.aviso ?? abierto.aviso };
  });
  const [fecha, setFecha] = useState(() => ahora());
  const [elegido, setElegido] = useState<string>();
  const obra = useRef<HTMLDivElement>(null);
  const ficha = useRef<HTMLDivElement>(null);
  const { ruta, progreso, plan, indice, contestada, minutos } = estudio;
  const estados = useCalculo(ruta, progreso);
  const cola = hoy(ruta, progreso, fecha, minutos);

  useEffect(() => {
    const alVolver = () => {
      const nueva = ahora();
      if (diaDe(nueva) === diaDe(fecha)) return;
      setFecha(nueva);
      setEstudio((e) => ({ ...e, plan: armar(e.ruta, e.progreso, e.minutos), indice: 0, contestada: undefined }));
    };
    const alCambiar = (e: StorageEvent) => {
      if (e.key !== PREFIJO + estudio.clave) return;
      setEstudio((a) => abrirEstudio(a.ruta, a.minutos));
    };
    const reloj = setInterval(alVolver, 30_000);
    document.addEventListener('visibilitychange', alVolver);
    addEventListener('storage', alCambiar);
    return () => {
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', alVolver);
      removeEventListener('storage', alCambiar);
    };
  }, [fecha, estudio.clave]);

  useEffect(() => {
    if (elegido) ficha.current?.focus();
  }, [elegido]);

  const guardar = (nuevo: Progreso) => guardarProgreso(abrir, estudio.clave, nuevo);

  const cambiarRuta = (nueva: Ruta) => {
    setElegido(undefined);
    guardarTexto(abrir, 'ultima', claveDe(nueva));
    setFecha(ahora());
    setEstudio(abrirEstudio(nueva, minutos));
  };

  const contestar = (respuesta: number | string): string | undefined => {
    const paso = plan[indice]!;
    const momento = ahora();
    try {
      const r = responder(ruta, progreso, paso.temaId, paso.preguntaId, respuesta, momento);
      const antes = calcularEstados(ruta, progreso);
      const despues = calcularEstados(ruta, r.progreso);
      const tema = ruta.temas.find((t) => t.id === paso.temaId)!;
      const paso_a = (estado: string) => antes.get(tema.id) !== estado && despues.get(tema.id) === estado;
      const abre = ruta.temas.filter((t) => antes.get(t.id) === 'CERRADO' && despues.get(t.id) !== 'CERRADO').map(corto);
      const falla = r.cuenta ? guardar(r.progreso) : undefined;
      setFecha(momento);
      setEstudio({
        ...estudio,
        progreso: r.progreso,
        aviso: falla,
        contestada: { acierto: r.acierto, elegida: respuesta, aviso: r.aviso, firme: paso_a('FIRME') ? corto(tema) : undefined, flojo: paso_a('FLOJO'), abre },
      });
      return undefined;
    } catch (error) {
      return (error as Error).message;
    }
  };

  const tanda = (cambios: Partial<Estudio>) => {
    const base = { ...estudio, ...cambios };
    setFecha(ahora());
    setEstudio({ ...base, plan: armar(base.ruta, base.progreso, base.minutos), indice: 0, contestada: undefined });
  };

  const verObra = () => obra.current?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

  const temaElegido = ruta.temas.find((t) => t.id === elegido);
  const cuenta = [...estados.values()].filter((e) => e === 'FIRME').length;
  const practicable = temaElegido && estados.get(temaElegido.id) !== 'CERRADO'
    ? temaElegido.preguntas.filter((p) => !(progreso.respuestas[`${temaElegido.id}/${p.id}`] ?? []).some((r) => diaDe(r.fecha) >= diaDe(fecha)))
    : [];

  return (
    <>
      <header>
        <p className="marca">
          <Logo /> Cimiento
        </p>
        <label className="ruta">
          <span className="oculto">Ruta de estudio</span>
          <select value={claveDe(ruta)} onChange={(e) => cambiarRuta(rutas.find((r) => claveDe(r) === e.target.value)!)}>
            {rutas.map((r) => <option key={claveDe(r)} value={claveDe(r)}>{r.titulo}</option>)}
          </select>
        </label>
        <a className="a-taller" href="#taller">Rutas y avance</a>
      </header>
      <main>
        <div className="hoy">
          {estudio.aviso && <p className="aviso" role="alert">{estudio.aviso}</p>}
          <Sesion
            ruta={ruta} estados={estados} cola={cola} plan={plan} indice={indice} contestada={contestada} fecha={fecha} minutos={minutos}
            cambiarMinutos={(m) => { guardarTexto(abrir, 'minutos', String(m)); tanda({ minutos: m }); }}
            contestar={contestar}
            siguiente={() => setEstudio({ ...estudio, indice: indice + 1, contestada: undefined })}
            otraTanda={() => tanda({})}
            corregir={() => {
              const nuevo = corregirFechas(progreso, ahora()).progreso;
              tanda({ progreso: nuevo, aviso: guardar(nuevo) });
            }}
            verObra={verObra}
          />
        </div>
        <div className="sitio" ref={obra}>
          <Obra ruta={ruta} estados={estados} actual={contestada ? undefined : plan[indice]?.temaId} elegido={elegido} elegir={(id) => setElegido(id === elegido ? undefined : id)} />
          <h2 className="cuenta">
            Tu obra: {cuenta} de {ruta.temas.length} bloques firmes
          </h2>
          {temaElegido ? (
            <div className="ficha" ref={ficha} tabIndex={-1} role="region" aria-label="Bloque elegido">
              <h3>{temaElegido.titulo} <span>{NOMBRE_DE_ESTADO[estados.get(temaElegido.id)!]}</span></h3>
              <p>{temaElegido.resumen} <a href={temaElegido.enlace} target="_blank" rel="noreferrer">Leer la fuente</a></p>
              {temaElegido.requiere.length > 0 && (
                <p>Descansa sobre: {temaElegido.requiere.map((id) => `${corto(ruta.temas.find((t) => t.id === id)!)} (${NOMBRE_DE_ESTADO[estados.get(id)!].toLowerCase()})`).join(', ')}.</p>
              )}
              {estados.get(temaElegido.id) === 'CERRADO' && <p>Se abre cuando todo eso haya quedado firme.</p>}
              {practicable.length > 0 && (
                <button
                  className="losa chica"
                  onClick={() => {
                    setEstudio({ ...estudio, indice: 0, contestada: undefined, plan: practicable.map((p) => ({ temaId: temaElegido.id, preguntaId: p.id, motivo: 'Elegiste este bloque.', nuevo: estados.get(temaElegido.id) === 'ABIERTO' })) });
                    setElegido(undefined);
                    scrollTo({ top: 0 });
                  }}
                >
                  Contestar este bloque
                </button>
              )}{' '}
              <button className="enlace" onClick={() => setElegido(undefined)}>Cerrar</button>
            </div>
          ) : (
            <p className="leyenda">Los que cuelgan de una soga están cerrados. El que flota con luz es el de ahora. El que se mece está flojo. Toca un bloque para verlo.</p>
          )}
        </div>
      </main>
      <Taller
        key={estudio.clave} ruta={ruta} progreso={progreso} fecha={fecha}
        reemplazar={(nuevo) => tanda({ progreso: nuevo, aviso: guardar(nuevo) })}
        usarRuta={(texto, nueva) => {
          const falla = guardarTexto(abrir, 'propia', texto);
          setPropia(nueva);
          cambiarRuta(nueva);
          if (falla) setEstudio((e) => ({ ...e, aviso: falla }));
          scrollTo({ top: 0 });
        }}
      />
    </>
  );
}

function useCalculo(ruta: Ruta, progreso: Progreso) {
  const [memoria, setMemoria] = useState(() => ({ ruta, progreso, estados: calcularEstados(ruta, progreso) }));
  if (memoria.ruta === ruta && memoria.progreso === progreso) return memoria.estados;
  const nuevos = calcularEstados(ruta, progreso);
  setMemoria({ ruta, progreso, estados: nuevos });
  return nuevos;
}

function Logo() {
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
      <path fill="#e2855c" d="M5 10h10v8H5z" />
      <path fill="#e9c583" d="M17 4h10v14H17z" />
      <path fill="#ffd45a" fillRule="evenodd" d="M2 20h28v10H2zM16 21.5 19.500 25 16 28.500 12.500 25z" />
    </svg>
  );
}
