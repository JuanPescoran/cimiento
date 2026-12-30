"""Recorre la versión compilada en 360x640 y 1280x800. Fuera de CI: necesita Playwright y Chromium.

npm run compilar
python scripts/recorrido.py
"""
import functools
import json
import re
import shutil
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
GIT = json.loads((RAIZ / 'src/rutas/git-por-dentro.json').read_text(encoding='utf-8'))
PREGUNTAS = {p['enunciado']: p for t in GIT['temas'] for p in t['preguntas']}
CLAVE = 'cimiento:v1:git-por-dentro'


class Mudo(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}

    def log_message(self, *args):
        pass


def progreso(temas):
    respuestas = {
        f"{t['id']}/{p['id']}": [{'fecha': f'{f}T10:00:00-05:00', 'acierto': True} for f in temas[t['id']]]
        for t in GIT['temas'] if t['id'] in temas for p in t['preguntas']
    }
    return json.dumps({'version': 1, 'ruta': GIT['id'], 'respuestas': respuestas})


def acertar(pagina, teclado):
    pregunta = PREGUNTAS[pagina.inner_text('h1.enunciado')]
    if 'opciones' in pregunta:
        buena = re.compile('^' + re.escape(pregunta['opciones'][pregunta['correcta']]) + '$')
        boton = pagina.locator('.opciones button span', has_text=buena).locator('..')
        if teclado:
            boton.focus()
            pagina.keyboard.press('Enter')
        else:
            boton.click()
    else:
        correcta = pregunta['correcta']
        pagina.fill('#respuesta', correcta if isinstance(correcta, str) else correcta[0])
        pagina.press('#respuesta', 'Enter')
    expect(pagina.locator('.veredicto')).to_have_text('Acertaste.')
    expect(pagina.locator('.veredicto')).to_be_focused()
    expect(pagina.get_by_role('link', name='Compruébalo en la fuente')).to_be_visible()


def recorrer(navegador, url, ancho, alto):
    fallos = []

    def abrir(guardado=None, sin_almacen=False, **opciones):
        contexto = navegador.new_context(viewport={'width': ancho, 'height': alto}, timezone_id='America/Lima', **opciones)
        pagina = contexto.new_page()
        pagina.on('console', lambda m: fallos.append(m.text) if m.type in ('error', 'warning') else None)
        pagina.on('pageerror', lambda e: fallos.append(str(e)))
        pagina.on('request', lambda r: fallos.append('salió a ' + r.url) if r.url.startswith('http') and not r.url.startswith(url) else None)
        pagina.clock.set_fixed_time('2026-12-30T10:00:00-05:00')
        if guardado:
            pagina.add_init_script(
                f'if (!sessionStorage.listo) {{ localStorage.setItem({json.dumps(CLAVE)}, {json.dumps(guardado)}); sessionStorage.listo = 1 }}')
        if sin_almacen:
            pagina.add_init_script("Object.defineProperty(window, 'localStorage', { get() { throw new Error('bloqueado') } })")
        pagina.goto(url)
        pagina.wait_for_selector('.bloque')
        pagina.evaluate('document.fonts.ready.then(() => true)')
        return pagina

    def sin_desborde(pagina):
        assert pagina.evaluate('document.documentElement.scrollWidth') <= ancho, 'hay desborde horizontal'

    pagina = abrir(progreso({'blobs': ['2026-12-29']}))
    sin_desborde(pagina)
    base = pagina.get_by_role('button', name=re.compile('^Blobs')).bounding_box()
    assert base['y'] + base['height'] <= alto, f'el cimiento no entra en la primera pantalla: {base}'
    for numero in range(3):
        acertar(pagina, teclado=True)
        if numero < 2:
            pagina.get_by_role('button', name='Siguiente pregunta').press('Enter')
            expect(pagina.locator('h1.enunciado')).to_be_focused()
    expect(pagina.locator('.logro')).to_contain_text('Blobs quedó firme. Ahora se abre: Árboles.')
    pagina.get_by_role('button', name='Verlo en la obra').click()
    expect(pagina.locator('.cuenta')).to_have_text('Tu obra: 1 de 12 bloques firmes')
    pagina.reload()
    expect(pagina.locator('.cuenta')).to_have_text('Tu obra: 1 de 12 bloques firmes')
    pagina.get_by_role('button', name=re.compile('^Rebase')).press('Enter')
    expect(pagina.locator('.ficha')).to_contain_text('Se abre cuando todo eso haya quedado firme.')

    pagina.get_by_text('Guardar o recuperar tu avance').click()
    with pagina.expect_download() as descarga:
        pagina.get_by_role('button', name='Descargar mi avance').click()
    exportado = Path(descarga.value.path()).read_text(encoding='utf-8')
    assert len(json.loads(exportado)['respuestas']) == 3
    entrada = pagina.get_by_label('Traer un avance guardado')
    entrada.set_input_files({'name': 'a.json', 'mimeType': 'application/json', 'buffer': b'{}'})
    expect(pagina.get_by_text('No es un progreso de Cimiento')).to_be_visible()
    entrada.set_input_files({'name': 'a.json', 'mimeType': 'application/json', 'buffer': progreso({}).encode()})
    pagina.get_by_role('button', name='Reemplazar mi avance').click()
    expect(pagina.locator('.cuenta')).to_have_text('Tu obra: 0 de 12 bloques firmes')

    pagina.get_by_text('Estudiar tu propia ruta').click()
    pagina.get_by_label('Pega aquí la ruta en JSON').fill('{"version": 1}')
    pagina.get_by_role('button', name='Revisar y levantar la obra').click()
    expect(pagina.get_by_text('La ruta no se sostiene')).to_be_visible()
    assert 'tiene estos errores' in pagina.get_by_label('Errores para la IA').input_value()
    trampa = '<img src=x onerror=alert(1)>'
    enlace = 'https://ejemplo.pe/x'
    preguntas = [{'id': f'p{i}', 'enunciado': trampa, 'opciones': [trampa, 'no'], 'correcta': 0, 'porque': trampa, 'enlace': enlace} for i in range(3)]
    propia = {'version': 1, 'id': 'mia', 'titulo': trampa, 'temas': [
        {'id': 'uno', 'titulo': trampa, 'resumen': trampa, 'enlace': enlace, 'requiere': [], 'preguntas': preguntas}]}
    pagina.get_by_label('Pega aquí la ruta en JSON').fill(json.dumps(propia))
    pagina.get_by_role('button', name='Revisar y levantar la obra').click()
    expect(pagina.locator('h1.enunciado')).to_have_text(trampa)
    assert pagina.locator('img').count() == 0, 'el texto de la ruta se pintó como HTML'
    sin_desborde(pagina)
    pagina.get_by_text('Pedir una ruta a una IA').click()
    pagina.get_by_label('¿Qué quieres estudiar?').fill('redes')
    pagina.get_by_role('button', name='Armar el pedido').click()
    assert 'redes' in pagina.get_by_label('Pedido para la IA').input_value()
    pagina.get_by_label('Ruta de estudio').select_option('cicd-github-actions')
    sin_desborde(pagina)

    pagina = abrir(sin_almacen=True)
    expect(pagina.get_by_text('Este navegador no deja guardar').first).to_be_visible()
    acertar(pagina, teclado=False)

    pagina = abrir(progreso({'blobs': ['2027-01-05']}), reduced_motion='reduce')
    pagina.get_by_role('button', name='Corregir esas fechas').click()
    expect(pagina.get_by_role('button', name='Corregir esas fechas')).to_have_count(0)
    assert pagina.evaluate('document.getAnimations().length') == 0, 'hay animaciones con movimiento reducido'

    assert not fallos, fallos


def main():
    with tempfile.TemporaryDirectory() as carpeta:
        shutil.copytree(RAIZ / 'dist', Path(carpeta) / 'cimiento')
        servidor = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Mudo, directory=carpeta))
        threading.Thread(target=servidor.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{servidor.server_port}/cimiento/'
        with sync_playwright() as p:
            navegador = p.chromium.launch()
            for ancho, alto in ((360, 640), (1280, 800)):
                recorrer(navegador, url, ancho, alto)
                print(f'{ancho}x{alto}: bien')
            navegador.close()
        servidor.shutdown()


if __name__ == '__main__':
    main()
