import { useState, type ChangeEvent } from 'react';
import { erroresParaPegar, exportar, importar, LIMITES, pedidoDeRuta, validarRuta, diaDe, type ErrorDeRuta, type Progreso, type Ruta } from '../nucleo/indice.ts';

interface Props {
  ruta: Ruta;
  progreso: Progreso;
  fecha: string;
  reemplazar: (progreso: Progreso) => void;
  usarRuta: (texto: string, ruta: Ruta) => void;
}

async function leerArchivo(e: ChangeEvent<HTMLInputElement>): Promise<string> {
  const archivo = e.target.files?.[0];
  e.target.value = '';
  if (!archivo) throw new Error('No elegiste ningún archivo.');
  if (archivo.size > LIMITES.archivo * 4) throw new Error('El archivo es demasiado grande. Elige una ruta o un progreso de Cimiento.');
  return archivo.text();
}

function Copiable({ texto, etiqueta }: { texto: string; etiqueta: string }) {
  const [aviso, setAviso] = useState('');
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setAviso('Copiado.');
    } catch {
      setAviso('No se pudo copiar solo: selecciona el texto y cópialo.');
    }
  };
  return (
    <>
      <textarea readOnly value={texto} rows={6} aria-label={etiqueta} onFocus={(e) => e.target.select()} />
      <button className="losa chica" onClick={copiar}>Copiar</button> <span role="status">{aviso}</span>
    </>
  );
}

export function Taller({ ruta, progreso, fecha, reemplazar, usarRuta }: Props) {
  const [propuesto, setPropuesto] = useState<{ progreso: Progreso; perdidos: string[] }>();
  const [erroresDeProgreso, setErroresDeProgreso] = useState<string[]>([]);
  const [hecho, setHecho] = useState('');
  const [texto, setTexto] = useState('');
  const [errores, setErrores] = useState<ErrorDeRuta[]>([]);
  const [tema, setTema] = useState('');
  const [pedido, setPedido] = useState('');
  const [falta, setFalta] = useState('');

  const descargar = () => {
    const url = URL.createObjectURL(new Blob([exportar(progreso)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `cimiento-${ruta.id}-${diaDe(fecha)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const traerProgreso = async (e: ChangeEvent<HTMLInputElement>) => {
    setHecho('');
    setPropuesto(undefined);
    try {
      const leido = importar(await leerArchivo(e), ruta);
      setErroresDeProgreso(leido.ok ? [] : leido.errores);
      if (leido.ok) setPropuesto(leido);
    } catch (error) {
      setErroresDeProgreso([(error as Error).message]);
    }
  };

  const revisar = (contenido: string) => {
    const validacion = validarRuta(contenido);
    setErrores(validacion.ok ? [] : validacion.errores);
    if (validacion.ok) usarRuta(contenido, validacion.ruta);
  };

  const traerRuta = async (e: ChangeEvent<HTMLInputElement>) => {
    try {
      const contenido = await leerArchivo(e);
      setTexto(contenido);
      revisar(contenido);
    } catch (error) {
      setErrores([{ donde: 'archivo', mensaje: (error as Error).message }]);
    }
  };

  const pedir = () => {
    try {
      setPedido(pedidoDeRuta(tema));
      setFalta('');
    } catch (error) {
      setPedido('');
      setFalta((error as Error).message);
    }
  };

  return (
    <section className="taller" id="taller" aria-labelledby="titulo-taller">
      <h2 id="titulo-taller">Tu avance y tus rutas</h2>
      <p>Todo se guarda solo en este navegador. No hay cuentas ni servidor.</p>

      <details>
        <summary>Guardar o recuperar tu avance</summary>
        <button className="losa chica" onClick={descargar}>Descargar mi avance</button>
        <label className="archivo">Traer un avance guardado<input type="file" accept=".json,application/json" onChange={traerProgreso} /></label>
        {erroresDeProgreso.map((e) => <p key={e} role="alert" className="aviso">{e}</p>)}
        {propuesto && (
          <div className="aviso" role="status">
            <p>El archivo trae respuestas de {Object.keys(propuesto.progreso.respuestas).length} preguntas. Reemplaza tu avance actual de esta ruta.</p>
            {propuesto.perdidos.length > 0 && <ul>{propuesto.perdidos.map((p) => <li key={p}>{p}</li>)}</ul>}
            <button className="losa chica" onClick={() => { reemplazar(propuesto.progreso); setPropuesto(undefined); setHecho('Avance reemplazado.'); }}>
              Reemplazar mi avance
            </button>{' '}
            <button className="enlace" onClick={() => setPropuesto(undefined)}>No, dejarlo como está</button>
          </div>
        )}
        <p role="status">{hecho}</p>
      </details>

      <details>
        <summary>Estudiar tu propia ruta</summary>
        <label htmlFor="pegar">Pega aquí la ruta en JSON</label>
        <textarea id="pegar" rows={7} value={texto} spellCheck={false} onChange={(e) => setTexto(e.target.value)} />
        <button className="losa chica" onClick={() => revisar(texto)}>Revisar y levantar la obra</button>
        <label className="archivo">O elige el archivo<input type="file" accept=".json,application/json" onChange={traerRuta} /></label>
        {errores.length > 0 && (
          <div className="aviso" role="alert">
            <p>La ruta no se sostiene. Errores encontrados: {errores.length}.</p>
            <ul>{errores.slice(0, 40).map((e, i) => <li key={i}><code>{e.donde}</code>: {e.mensaje}</li>)}</ul>
            <p>Para que la IA los corrija, copia esto y pégaselo:</p>
            <Copiable texto={erroresParaPegar(errores)} etiqueta="Errores para la IA" />
          </div>
        )}
      </details>

      <details>
        <summary>Pedir una ruta a una IA</summary>
        <label htmlFor="tema">¿Qué quieres estudiar?</label>
        <input id="tema" value={tema} onChange={(e) => setTema(e.target.value)} />
        <button className="losa chica" onClick={pedir}>Armar el pedido</button>
        {falta && <p role="alert" className="aviso">{falta}</p>}
        {pedido && (
          <>
            <p>Cópialo en la IA que uses y pega su respuesta en «Estudiar tu propia ruta». El validador revisa la forma, no la verdad.</p>
            <Copiable texto={pedido} etiqueta="Pedido para la IA" />
          </>
        )}
      </details>
    </section>
  );
}
