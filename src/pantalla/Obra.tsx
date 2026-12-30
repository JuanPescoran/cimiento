import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Estado, Ruta } from '../nucleo/indice.ts';
import { plano } from './plano.ts';
import { corto, NOMBRE_DE_ESTADO } from './textos.ts';

interface Props {
  ruta: Ruta;
  estados: Map<string, Estado>;
  actual?: string;
  elegido?: string;
  elegir: (id: string) => void;
}

const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Obra({ ruta, estados, actual, elegido, elegir }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const [medida, setMedida] = useState({ ancho: 360, alto: 360 });
  const [aLaVista, setALaVista] = useState(false);
  const [vistos, setVistos] = useState({ ruta: ruta.id, estados });
  const bloques = useRef(new Map<string, HTMLButtonElement>());
  const previos = useRef(new Map<string, { y: number; estado: Estado }>());

  useLayoutEffect(() => {
    const nodo = caja.current!;
    const medir = () => {
      const ancho = nodo.clientWidth;
      const alto = innerWidth >= 900 ? Math.max(420, innerHeight - 190) : 250;
      setMedida({ ancho, alto });
    };
    medir();
    const ojo = new ResizeObserver(medir);
    ojo.observe(nodo);
    return () => ojo.disconnect();
  }, []);

  useEffect(() => {
    const ojo = new IntersectionObserver(([e]) => setALaVista(e!.intersectionRatio >= 0.45), { threshold: [0, 0.45, 0.8] });
    ojo.observe(caja.current!);
    return () => ojo.disconnect();
  }, []);

  if (vistos.ruta !== ruta.id || (aLaVista && vistos.estados !== estados)) setVistos({ ruta: ruta.id, estados });
  const mostrados = vistos.ruta === ruta.id ? vistos.estados : estados;

  const { lugares, filas, porFila } = plano(ruta.temas, medida.ancho < 620 ? 3 : 5);
  const util = Math.min(medida.ancho - 28, porFila * 176);
  const margen = (medida.ancho - util) / 2 - 3;
  const angosto = medida.ancho < 620;
  const suelo = angosto ? 20 : 44;
  const cielo = angosto ? 20 : 40;
  const paso = Math.min(angosto ? 46 : 70, Math.max(angosto ? 32 : 40, (medida.alto - suelo - cielo) / filas));
  const alto = Math.max(medida.alto, filas * paso + suelo + cielo);
  const anchoBloque = util / porFila - 6;

  const piezas = ruta.temas.map((tema, i) => {
    const lugar = lugares.get(tema.id)!;
    const estado = mostrados.get(tema.id) ?? 'CERRADO';
    const alzado = estado === 'CERRADO' ? 11 : tema.id === actual ? 7 : 0;
    const x = margen + lugar.centro * util - anchoBloque / 2;
    const y = alto - suelo - (lugar.fila + 1) * paso - alzado;
    return { tema, i, estado, x, y, fila: lugar.fila };
  });
  const porId = new Map(piezas.map((p) => [p.tema.id, p]));
  const altoBloque = paso - (angosto ? 6 : 8);

  useLayoutEffect(() => {
    let demora = 0;
    for (const p of [...piezas].sort((a, b) => a.fila - b.fila)) {
      const { tema, estado, y } = p;
      const antes = previos.current.get(tema.id);
      previos.current.set(tema.id, { y, estado });
      const nodo = bloques.current.get(tema.id);
      if (!antes || !nodo || antes.estado === estado || quieto()) continue;
      const seAsienta = estado === 'FIRME';
      if (!seAsienta && antes.estado !== 'CERRADO') continue;
      const golpe = 'cubic-bezier(.55,0,1,.45)';
      const desde = seAsienta ? 'translateY(-46px) scale(1.55) rotate(-7deg)' : `translateY(${antes.y - y - 22}px) rotate(4deg)`;
      nodo.animate(
        [
          { transform: desde, easing: golpe },
          { transform: 'translateY(0) scale(1.1,.82)', offset: 0.62, easing: 'ease-out' },
          { transform: `translateY(-9px) scale(.98,1.03)`, offset: 0.78, easing: 'ease-in' },
          { transform: 'translateY(0) scale(1)' },
        ],
        { duration: 1100, delay: demora, fill: 'backwards' },
      );
      nodo.parentElement!.animate([{ zIndex: 90 - p.fila }, { zIndex: 90 - p.fila }], { duration: demora + 1100 });
      nodo.querySelector('.polvo')?.animate(
        [
          { opacity: 0, transform: 'scale(.4,.6)' },
          { opacity: 0.95, transform: 'scale(1,1)', offset: 0.15 },
          { opacity: 0, transform: 'scale(1.7,1.5)' },
        ],
        { duration: 800, delay: demora + 680, fill: 'backwards' },
      );
      if (seAsienta) {
        caja.current?.querySelector('.torre')?.animate(
          [0, 5, -3, 2, 0].map((v) => ({ transform: `translateY(${v}px)` })),
          { duration: 360, delay: demora + 680 },
        );
      }
      demora += 340;
    }
  });

  return (
    <div ref={caja} className="obra" style={{ height: alto }}>
      <div className="sol" aria-hidden="true" />
      <div className="nubes" aria-hidden="true" />
      <div className="cerros lejos" aria-hidden="true" />
      <div className="cerros cerca" aria-hidden="true" />
      <div className="torre">
        <svg className="tirantes" width={medida.ancho} height={alto} aria-hidden="true">
          {piezas.map((p) => {
            const centro = p.x + anchoBloque / 2;
            if (p.estado === 'CERRADO') return <line key={p.tema.id} className="soga" x1={centro} y1={0} x2={centro} y2={p.y} />;
            return p.tema.requiere.map((r) => {
              const base = porId.get(r)!;
              if (base.fila === p.fila - 1 && Math.abs(base.x - p.x) < anchoBloque * 0.7) return null;
              return (
                <line key={`${p.tema.id}-${r}`} className="puntal" x1={centro} y1={p.y + altoBloque - 3} x2={base.x + anchoBloque / 2} y2={base.y + 3} />
              );
            });
          })}
        </svg>
        <ul aria-label={`Temas de ${ruta.titulo}, de abajo hacia arriba`}>
          {[...piezas].sort((a, b) => a.fila - b.fila || a.x - b.x).map((p) => (
            <li key={`${ruta.id}/${p.tema.id}`} style={{ left: p.x, top: p.y, width: anchoBloque, height: altoBloque, zIndex: p.fila + 1 }}>
              <button
                ref={(n) => {
                  if (n) bloques.current.set(p.tema.id, n);
                  else bloques.current.delete(p.tema.id);
                }}
                className={`bloque t${p.i % 8} ${p.estado.toLowerCase()}${p.tema.id === actual ? ' toca' : ''}`}
                aria-pressed={p.tema.id === elegido}
                aria-label={`${p.tema.titulo}. ${NOMBRE_DE_ESTADO[p.estado]}${p.tema.id === actual ? '. Es el de ahora' : ''}.`}
                onClick={() => elegir(p.tema.id)}
              >
                <span className="cuerpo">
                  <span className="nombre">{corto(p.tema)}</span>
                </span>
                <span className="polvo" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="suelo" aria-hidden="true" />
    </div>
  );
}
