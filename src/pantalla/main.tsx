import { createRoot } from 'react-dom/client';
import { hoy, nuevoProgreso, type Ruta } from '../nucleo/indice.ts';
import cicd from '../rutas/cicd-github-actions.json';
import git from '../rutas/git-por-dentro.json';

function ahora(): string {
  const fecha = new Date();
  const dos = (n: number) => String(Math.trunc(Math.abs(n))).padStart(2, '0');
  const zona = -fecha.getTimezoneOffset();
  const local = new Date(fecha.getTime() + zona * 60_000).toISOString().slice(0, 19);
  return `${local}${zona < 0 ? '-' : '+'}${dos(zona / 60)}:${dos(zona % 60)}`;
}

function Texto() {
  const lineas = [git as Ruta, cicd as Ruta].flatMap((ruta) => [
    ruta.titulo,
    ...hoy(ruta, nuevoProgreso(ruta), ahora(), 20).toca.map(
      (t) => `  ${ruta.temas.find((x) => x.id === t.temaId)!.titulo} (${t.minutos} min). ${t.motivo}`,
    ),
    '',
  ]);
  return <pre style={{ whiteSpace: 'pre-wrap' }}>{['Lo que toca hoy (20 minutos)', '', ...lineas].join('\n')}</pre>;
}

createRoot(document.getElementById('raiz')!).render(<Texto />);
