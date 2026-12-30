const TIERRAS = ['#e6a552', '#e2855c', '#d0a077', '#e9c583', '#dd7458', '#c9a45f', '#e29a82', '#d59256'];

function azar(semilla: number): () => number {
  let s = semilla;
  return () => ((s = (Math.imul(s, 48271) >>> 0) % 2147483647) / 2147483647);
}

function lienzo(ancho: number, alto: number, pintar: (g: CanvasRenderingContext2D) => void): string | undefined {
  const c = document.createElement('canvas');
  c.width = ancho;
  c.height = alto;
  const g = c.getContext('2d');
  if (!g) return undefined;
  pintar(g);
  return `url(${c.toDataURL('image/png')})`;
}

function tapial(color: string, semilla: number) {
  const r = azar(semilla);
  return lienzo(320, 96, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 320, 96);
    for (let y = 8; y < 96; y += 12 + r() * 16) {
      g.fillStyle = r() < 0.5 ? 'rgba(92,36,14,.17)' : 'rgba(255,233,190,.22)';
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= 320; x += 20) g.lineTo(x, y + (r() - 0.5) * 5);
      g.lineTo(320, y + 3 + r() * 6);
      g.lineTo(0, y + 3 + r() * 6);
      g.fill();
    }
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = r() < 0.55 ? `rgba(84,34,12,${r() * 0.34})` : `rgba(255,240,206,${r() * 0.5})`;
      const t = r() < 0.97 ? 1 + r() * 1.4 : 3 + r() * 3;
      g.fillRect(r() * 320, r() * 96, t, t * 0.8);
    }
  });
}

function nube(semilla: number) {
  const r = azar(semilla);
  return lienzo(900, 260, (g) => {
    for (let n = 0; n < 4; n++) {
      const cx = 110 + n * 220 + r() * 60;
      const cy = 90 + r() * 90;
      for (let i = 0; i < 46; i++) {
        const x = cx + (r() - 0.5) * 170;
        const y = cy + (r() - 0.6) * 46;
        const radio = 14 + r() * 34;
        const d = g.createRadialGradient(x, y, 0, x, y, radio);
        d.addColorStop(0, 'rgba(255,250,240,.34)');
        d.addColorStop(1, 'rgba(255,250,240,0)');
        g.fillStyle = d;
        g.fillRect(x - radio, y - radio, radio * 2, radio * 2);
      }
    }
  });
}

function cordillera(semilla: number, claro: string, sombra: string, base: string, pico: number) {
  const r = azar(semilla);
  return lienzo(1200, 240, (g) => {
    let puntos = [240 - pico * 0.5];
    for (let x = 1; x <= 8; x++) puntos.push(240 - pico * (x % 2 ? 0.65 + r() * 0.35 : 0.25 + r() * 0.25));
    puntos[8] = puntos[0]!;
    for (let salto = 34; puntos.length < 120; salto *= 0.5) {
      puntos = puntos.flatMap((y, i) => (i + 1 < puntos.length ? [y, (y + puntos[i + 1]!) / 2 + (r() - 0.5) * salto] : [y]));
    }
    const ancho = 1200 / (puntos.length - 1);
    const cima = 240 - pico;
    const relleno = (color: string) => {
      const d = g.createLinearGradient(0, cima, 0, 240);
      d.addColorStop(0, color);
      d.addColorStop(1, base);
      return d;
    };
    g.beginPath();
    g.moveTo(0, 240);
    puntos.forEach((y, i) => g.lineTo(i * ancho, y));
    g.lineTo(1200, 240);
    g.fillStyle = relleno(claro);
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = relleno(sombra);
    const tramo = (puntos.length - 1) / 8;
    for (let i = tramo; i < puntos.length - 1; i += tramo * 2) {
      g.beginPath();
      g.moveTo(i * ancho, puntos[i]!);
      for (let j = i; j <= i + tramo; j++) g.lineTo(j * ancho, puntos[j]!);
      for (let k = 1; k <= 6; k++) g.lineTo((i + tramo * (1 - k / 6)) * ancho + (r() - 0.3) * 34 + 20 * (1 - k / 6), puntos[i]! + (240 - puntos[i]!) * (0.4 + k / 10));
      g.fill();
    }
    g.restore();
  });
}

/** Calcula las texturas de tierra y nubes y las deja como variables de CSS. */
export function pintarMateria(): void {
  const raiz = document.documentElement.style;
  TIERRAS.forEach((color, i) => {
    const imagen = tapial(color, 7919 * (i + 3));
    if (imagen) raiz.setProperty(`--tierra-${i}`, imagen);
    raiz.setProperty(`--tono-${i}`, color);
  });
  const lejos = cordillera(15485863, '#a9b4d6', '#8494c4', '#d6bfb4', 170);
  if (lejos) raiz.setProperty('--lejos', lejos);
  const cerca = cordillera(32452843, '#b8735a', '#8c4c3a', '#6a3426', 120);
  if (cerca) raiz.setProperty('--cerca', cerca);
  const imagen = nube(104729);
  if (imagen) raiz.setProperty('--nube', imagen);
  const suelo = tapial('#5b2d1a', 1299709);
  if (suelo) raiz.setProperty('--suelo', suelo);
}
