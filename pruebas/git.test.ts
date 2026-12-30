import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

let carpeta: string;

function git(...args: string[]): string {
  return execFileSync('git', args, {
    cwd: carpeta,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_CONFIG_GLOBAL: join(carpeta, 'sin-config'),
      GIT_AUTHOR_NAME: 'Prueba',
      GIT_AUTHOR_EMAIL: 'prueba@ejemplo.pe',
      GIT_COMMITTER_NAME: 'Prueba',
      GIT_COMMITTER_EMAIL: 'prueba@ejemplo.pe',
    },
  }).trim();
}
const escribir = (nombre: string, texto: string) => writeFileSync(join(carpeta, nombre), texto);
const leer = (nombre: string) => readFileSync(join(carpeta, nombre), 'utf8');
function commit(nombre: string, texto: string, mensaje = nombre): string {
  escribir(nombre, texto);
  git('add', nombre);
  git('commit', '-q', '-m', mensaje);
  return git('rev-parse', 'HEAD');
}
const padres = (ref = 'HEAD') => git('cat-file', '-p', ref).split('\n').filter((l) => l.startsWith('parent ')).length;

beforeEach(() => {
  carpeta = mkdtempSync(join(tmpdir(), 'cimiento-git-'));
  git('init', '-q', '-b', 'main');
  git('config', 'core.autocrlf', 'false');
});
afterEach(() => rmSync(carpeta, { recursive: true, force: true }));

describe('lo que afirma la ruta «Git por dentro», con git de verdad', () => {
  it('blobs y árboles: el nombre está en el árbol, no en el blob', () => {
    escribir('a.txt', 'igual\n');
    escribir('b.txt', 'igual\n');
    git('add', 'a.txt', 'b.txt');
    git('commit', '-q', '-m', 'dos');
    const blob = git('rev-parse', 'HEAD:a.txt');
    expect(git('rev-parse', 'HEAD:b.txt')).toBe(blob);
    expect(git('cat-file', '-t', blob)).toBe('blob');
    expect(git('cat-file', '-p', blob)).toBe('igual');
    expect(existsSync(join(carpeta, '.git/objects', blob.slice(0, 2), blob.slice(2)))).toBe(true);
    git('mv', 'a.txt', 'c.txt');
    git('commit', '-q', '-m', 'renombra');
    expect(git('rev-parse', 'HEAD:c.txt')).toBe(blob);
    expect(git('cat-file', '-p', 'HEAD^{tree}')).toContain(`100644 blob ${blob}\tc.txt`);
  });

  it('commits: árbol, padres y un id que depende del mensaje', () => {
    const uno = commit('a.txt', '1\n');
    expect(padres()).toBe(0);
    expect(git('cat-file', '-p', uno)).toMatch(/^tree [0-9a-f]{40}\n/);
    expect(git('cat-file', '-p', uno)).not.toContain('main');
    git('commit', '-q', '--amend', '-m', 'otro mensaje');
    expect(git('rev-parse', 'HEAD')).not.toBe(uno);
  });

  it('índice: entra lo que se agregó, y reset lo saca sin tocar el archivo', () => {
    commit('a.txt', '1\n');
    escribir('a.txt', '2\n');
    git('add', 'a.txt');
    escribir('a.txt', '3\n');
    git('commit', '-q', '-m', 'con lo agregado');
    expect(git('show', 'HEAD:a.txt')).toBe('2');
    git('add', 'a.txt');
    git('reset', '-q', 'a.txt');
    expect(git('diff', '--cached', '--name-only')).toBe('');
    expect(leer('a.txt')).toBe('3\n');
  });

  it('ramas y HEAD', () => {
    const uno = commit('a.txt', '1\n');
    git('branch', 'prueba');
    expect(git('rev-list', '--all', '--count')).toBe('1');
    expect(leer('.git/HEAD')).toBe('ref: refs/heads/main\n');
    const dos = commit('a.txt', '2\n');
    expect(git('rev-parse', 'main')).toBe(dos);
    expect(git('rev-parse', 'prueba')).toBe(uno);
    git('tag', 'v1', uno);
    git('checkout', '-q', 'v1');
    expect(leer('.git/HEAD').trim()).toBe(uno);
  });

  it.each([
    ['--soft', 'a.txt', '', '2\n'],
    ['--mixed', '', 'a.txt', '2\n'],
    ['--hard', '', '', '1\n'],
    ['', '', 'a.txt', '2\n'],
  ])('reset %s', (modo, enIndice, soloEnDisco, contenido) => {
    const uno = commit('a.txt', '1\n');
    commit('a.txt', '2\n');
    git('reset', '-q', ...(modo ? [modo] : []), 'HEAD~1');
    expect(git('rev-parse', 'main')).toBe(uno);
    expect(git('diff', '--cached', '--name-only')).toBe(enIndice);
    expect(git('diff', '--name-only')).toBe(soloEnDisco);
    expect(leer('a.txt')).toBe(contenido);
  });

  it('fusión: fast-forward, dos padres y conflicto que se marca con add', () => {
    commit('a.txt', '1\n');
    git('checkout', '-q', '-b', 'arreglo');
    const punta = commit('b.txt', 'b\n');
    git('checkout', '-q', 'main');
    git('merge', '-q', 'arreglo');
    expect(git('rev-parse', 'HEAD')).toBe(punta);
    git('checkout', '-q', '-b', 'otra');
    commit('a.txt', 'otra\n');
    git('checkout', '-q', 'main');
    commit('a.txt', 'main\n');
    expect(() => git('merge', 'otra')).toThrow();
    escribir('a.txt', 'las dos\n');
    git('add', 'a.txt');
    expect(git('diff', '--name-only', '--diff-filter=U')).toBe('');
    git('commit', '-q', '--no-edit');
    expect(padres()).toBe(2);
  });

  it('rebase: commits nuevos, historia en línea y los mismos archivos que al fusionar', () => {
    commit('a.txt', '1\n');
    git('checkout', '-q', '-b', 'tema');
    const original = commit('b.txt', 'b\n');
    git('checkout', '-q', 'main');
    commit('c.txt', 'c\n');
    git('checkout', '-q', '-b', 'fusionada');
    git('merge', '-q', '--no-edit', 'tema');
    git('checkout', '-q', 'tema');
    git('rebase', '-q', 'main');
    expect(git('rev-parse', 'HEAD')).not.toBe(original);
    expect(padres()).toBe(1);
    expect(git('rev-parse', 'HEAD^{tree}')).toBe(git('rev-parse', 'fusionada^{tree}'));
  });

  it('etiquetas y referencias remotas', () => {
    const uno = commit('a.txt', '1\n');
    git('tag', 'ligera');
    git('tag', '-a', 'anotada', '-m', 'v');
    expect(git('cat-file', '-t', 'ligera')).toBe('commit');
    expect(git('cat-file', '-t', 'anotada')).toBe('tag');
    git('update-ref', 'refs/remotes/origin/main', uno);
    git('checkout', '-q', 'origin/main');
    commit('a.txt', '2\n');
    expect(git('rev-parse', 'origin/main')).toBe(uno);
  });

  it('refspec: el + permite actualizar aunque no sea un avance', () => {
    const uno = commit('a.txt', '1\n');
    commit('a.txt', '2\n');
    git('branch', 'destino');
    git('reset', '-q', '--hard', uno);
    commit('a.txt', '3\n');
    expect(() => git('fetch', '-q', '.', 'refs/heads/main:refs/heads/destino')).toThrow();
    git('fetch', '-q', '.', '+refs/heads/main:refs/heads/destino');
    expect(git('rev-parse', 'destino')).toBe(git('rev-parse', 'main'));
  });

  it('recuperar: reflog, rama nueva y fsck', () => {
    commit('a.txt', '1\n');
    const perdido = commit('a.txt', '2\n');
    git('reset', '-q', '--hard', 'HEAD~1');
    expect(git('reflog', '--format=%H')).toContain(perdido);
    expect(git('fsck', '--full', '--no-reflogs')).toContain(`dangling commit ${perdido}`);
    git('branch', 'recuperada', perdido);
    expect(git('show', 'recuperada:a.txt')).toBe('2');
  });

  it('gc: al quitar líneas, la versión que queda entera es la antigua, que es la más grande', () => {
    const base = Array.from({ length: 3000 }, (_, i) => `${i}\n`).join('');
    commit('g.txt', base);
    const viejo = git('rev-parse', 'HEAD:g.txt');
    commit('g.txt', base.slice(0, base.indexOf('2000\n')));
    const nuevo = git('rev-parse', 'HEAD:g.txt');
    git('gc', '-q');
    const paquete = readdirSync(join(carpeta, '.git/objects/pack')).find((n) => n.endsWith('.idx'))!;
    const lineas = git('verify-pack', '-v', `.git/objects/pack/${paquete}`).split('\n');
    const campos = (id: string) => lineas.find((l) => l.startsWith(id))!.split(/\s+/);
    expect(campos(viejo)).toHaveLength(5);
    expect(campos(nuevo)[6]).toBe(viejo);
  });

  it('gc: empaqueta referencias, y al agregar líneas la versión nueva queda entera', () => {
    const base = Array.from({ length: 400 }, (_, i) => `linea numero ${i}\n`).join('');
    commit('grande.txt', base);
    const viejo = git('rev-parse', 'HEAD:grande.txt');
    commit('grande.txt', `${base}una linea mas\n`);
    const nuevo = git('rev-parse', 'HEAD:grande.txt');
    git('gc', '-q');
    expect(existsSync(join(carpeta, '.git/refs/heads/main'))).toBe(false);
    expect(leer('.git/packed-refs')).toContain('refs/heads/main');
    expect(git('count-objects', '-v')).toMatch(/^count: 0$/m);
    const paquete = readdirSync(join(carpeta, '.git/objects/pack')).find((n) => n.endsWith('.idx'))!;
    const lineas = git('verify-pack', '-v', `.git/objects/pack/${paquete}`).split('\n');
    const campos = (id: string) => lineas.find((l) => l.startsWith(id))!.split(/\s+/);
    expect(campos(nuevo)).toHaveLength(5);
    expect(campos(viejo)).toHaveLength(7);
    expect(campos(viejo)[6]).toBe(nuevo);
  });
});
