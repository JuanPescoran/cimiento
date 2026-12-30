import { useEffect, useRef, useState, type FormEvent } from 'react';
import { diaDe, type Cola, type Estado, type Pregunta, type Ruta } from '../nucleo/indice.ts';
import { ordenDeOpciones } from './orden.ts';
import { corto } from './textos.ts';

export interface Paso {
  temaId: string;
  preguntaId: string;
  motivo: string;
  nuevo: boolean;
}

export interface Contestada {
  acierto: boolean;
  elegida: number | string;
  aviso?: string;
  firme?: string;
  flojo?: boolean;
  abre: string[];
}

interface Props {
  ruta: Ruta;
  estados: Map<string, Estado>;
  cola: Cola;
  plan: Paso[];
  indice: number;
  contestada?: Contestada;
  fecha: string;
  minutos: number;
  cambiarMinutos: (m: number) => void;
  contestar: (respuesta: number | string) => string | undefined;
  siguiente: () => void;
  otraTanda: () => void;
  corregir: () => void;
  verObra: () => void;
}

export const textoCorrecto = (p: Pregunta) =>
  p.opciones ? p.opciones[p.correcta as number]! : String([p.correcta].flat()[0]);

export function Sesion(props: Props) {
  const { ruta, cola, plan, indice, contestada, fecha, minutos } = props;
  const paso = plan[indice];
  const tema = ruta.temas.find((t) => t.id === paso?.temaId);
  const pregunta = tema?.preguntas.find((p) => p.id === paso?.preguntaId);
  const titulo = useRef<HTMLHeadingElement>(null);
  const veredicto = useRef<HTMLParagraphElement>(null);
  const primera = useRef(true);

  useEffect(() => {
    if (primera.current) primera.current = false;
    else if (contestada) veredicto.current?.focus({ preventScroll: true });
    else titulo.current?.focus();
  }, [indice, contestada]);

  return (
    <section className="sesion" aria-label="Lo de hoy">
      <div className="franja">
        <p className="rotulo">
          {tema ? <>Hoy pones <strong>{corto(tema)}</strong> · {indice + 1} de {plan.length}</> : 'Lo de hoy'}
        </p>
        <label className="tiempo">
          <span>Tengo</span>
          <select value={minutos} onChange={(e) => props.cambiarMinutos(Number(e.target.value))}>
            {[5, 10, 20, 40, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
          </select>
        </label>
      </div>

      {cola.aviso && (plan.length === 0 || !paso || cola.futuras > 0) && (
        <div className="aviso" role="status">
          <p>{cola.aviso}</p>
          {cola.futuras > 0 && <button className="losa chica" onClick={props.corregir}>Corregir esas fechas</button>}
        </div>
      )}

      {tema && pregunta && paso ? (
        <div key={`${tema.id}/${pregunta.id}`}>
          <h1 ref={titulo} tabIndex={-1} className="enunciado">{pregunta.enunciado}</h1>
          <Respuestas {...props} pregunta={pregunta} clave={`${tema.id}/${pregunta.id}`} dia={diaDe(fecha)} />
          {contestada && (
            <div className="porque">
              <p ref={veredicto} tabIndex={-1} className={contestada.acierto ? 'veredicto bien' : 'veredicto mal'}>
                {contestada.acierto ? 'Acertaste.' : <>No era esa. Es: <strong>{textoCorrecto(pregunta)}</strong></>}
              </p>
              <p>{pregunta.porque}</p>
              <p><a href={pregunta.enlace} target="_blank" rel="noreferrer">Compruébalo en la fuente</a></p>
              {contestada.aviso && <p className="aviso" role="status">{contestada.aviso}</p>}
              {contestada.firme && (
                <p className="logro" role="status">
                  <strong>{contestada.firme} quedó firme.</strong>
                  {contestada.abre.length > 0 && ` Ahora se abre: ${contestada.abre.join(', ')}.`}{' '}
                  <button className="enlace" onClick={props.verObra}>Verlo en la obra</button>
                </p>
              )}
              {contestada.flojo && <p className="logro" role="status">El bloque quedó flojo: va primero en la cola. Lo que sostiene no se cierra.</p>}
              <button className="losa principal" onClick={props.siguiente}>
                {indice + 1 < plan.length ? 'Siguiente pregunta' : 'Terminar'}
              </button>
            </div>
          )}
          <details className="lectura">
            <summary>{paso.nuevo ? 'Leer antes: el tema en corto' : 'Repasar el tema en corto'}</summary>
            <p>{paso.motivo}</p>
            <p><strong>{tema.titulo}.</strong> {tema.resumen} <a href={tema.enlace} target="_blank" rel="noreferrer">Leer la fuente</a></p>
          </details>
        </div>
      ) : (
        <div className="fin">
          <h1 ref={titulo} tabIndex={-1}>{plan.length > 0 ? 'Tanda terminada' : 'Nada por poner ahora'}</h1>
          {plan.length > 0 && <p>Contestaste {plan.length}. Un bloque queda firme cuando aciertas todas sus preguntas en 2 días distintos.</p>}
          {cola.toca.length > 0 && (
            <button className="losa principal" onClick={props.otraTanda}>Seguir con otra tanda ({cola.minutos} min)</button>
          )}
          {cola.fuera > 0 && <p>Quedan {cola.fuera} preguntas fuera de tus {minutos} minutos.</p>}
          {cola.toca.length === 0 && plan.length > 0 && !cola.aviso && <p>Hoy no queda nada pendiente.</p>}
          <button className="losa" onClick={props.verObra}>Ver la obra</button>
        </div>
      )}
    </section>
  );
}

function Respuestas({ pregunta, clave, dia, contestada, contestar }: Props & { pregunta: Pregunta; clave: string; dia: string }) {
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string>();

  if (!pregunta.opciones) {
    const enviar = (e: FormEvent) => {
      e.preventDefault();
      if (!contestada) setError(contestar(texto));
    };
    return (
      <form className="corta" onSubmit={enviar} noValidate>
        <label htmlFor="respuesta">Tu respuesta</label>
        <div>
          <input
            id="respuesta" value={texto} readOnly={!!contestada} autoComplete="off" autoCapitalize="off" spellCheck={false}
            aria-describedby={error ? 'falta' : undefined} aria-invalid={!!error}
            onChange={(e) => setTexto(e.target.value)}
          />
          {!contestada && <button className="losa principal">Contestar</button>}
        </div>
        {error && <p id="falta" role="alert" className="aviso">{error}</p>}
      </form>
    );
  }
  const opciones = pregunta.opciones;
  return (
    <>
      <ul className="opciones">
        {ordenDeOpciones(clave, dia, opciones.length).map((i) => {
          const marca = !contestada ? '' : i === pregunta.correcta ? ' buena' : i === contestada.elegida ? ' mala' : ' apagada';
          return (
            <li key={i}>
              <button className={`losa${marca}`} aria-disabled={!!contestada} onClick={() => !contestada && setError(contestar(i))}>
                <span>{opciones[i]}</span>
                {marca === ' buena' && <b>Correcta</b>}
                {marca === ' mala' && <b>Tu elección</b>}
              </button>
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="aviso">{error}</p>}
    </>
  );
}
