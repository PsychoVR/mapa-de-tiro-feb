// Lee la web pública de la FEB con un navegador sin ventana, igual que lo haría una persona.
import { chromium } from 'playwright';
import { mkdir, readFile, writeFile, rename, stat } from 'node:fs/promises';
import { leerJSON, desajuste, tirosDe } from './tiros.js';

const WEB = 'https://baloncestoenvivo.feb.es', DIR = new URL('./cache/', import.meta.url), PAUSA = Number(process.env.PAUSA_MS ?? 800);
export const LIGAS = { 1: 'Primera FEB', 2: 'Segunda FEB', 3: 'Tercera FEB', 4: 'LF Endesa', 67: 'LF Challenge', 9: 'LF 2' };
export const llano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ARGS = ['--disable-dev-shm-usage'];
const espera = ms => new Promise(r => setTimeout(r, ms));

let nav, cola = Promise.resolve(), preparar = async () => {};
export const usarPreparacion = f => { preparar = f; };   // solo para las pruebas
export const cerrar = async () => { await (await nav)?.close(); nav = null; };
/** Una página cada vez y con pausa, para no cargar la web de la FEB. */
function pagina(fn) {
  const tarea = cola.then(async () => {
    nav ??= chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ARGS } : { args: ARGS }).catch(e => { nav = null; throw e; });
    const ctx = await (await nav).newContext({ locale: 'es-ES' }), p = await ctx.newPage();
    p.setDefaultTimeout(25000);
    try { await preparar(p); await p.route('**/*', r => ['image', 'font', 'media'].includes(r.request().resourceType()) ? r.abort() : r.fallback()); return await fn(p); } finally { await ctx.close(); await espera(PAUSA); }
  });
  cola = tarea.catch(() => {});
  return tarea;
}
const enCurso = new Map();
/** Lee de la caché o crea el dato. Dos personas que piden lo mismo a la vez comparten la descarga. */
function guardado(nombre, horas, crear) {
  if (!enCurso.has(nombre)) enCurso.set(nombre, leeOCrea(nombre, horas, crear).finally(() => enCurso.delete(nombre)));
  return enCurso.get(nombre);
}
async function leeOCrea(nombre, horas, crear) {
  const f = new URL(nombre + '.json', DIR);
  try { if (Date.now() - (await stat(f)).mtimeMs < horas * 36e5) return JSON.parse(await readFile(f, 'utf8')); } catch {}
  const v = await crear();
  await mkdir(DIR, { recursive: true }); const tmp = new URL(nombre + '.tmp', DIR); await writeFile(tmp, JSON.stringify(v)); await rename(tmp, f);
  return v;
}

/** Todos los partidos de una liga, con todos sus grupos. */
export const calendario = (liga, temp) => guardado(`cal-${liga}-${temp}`, 3, () => pagina(async p => {
  await p.goto(`${WEB}/calendario.aspx?g=${liga}&t=${temp}`, { waitUntil: 'domcontentloaded' });
  const leer = () => p.evaluate(() => [...document.querySelectorAll('h1')].flatMap(h => {
    const j = h.textContent.match(/Jornada\s+(\d+)/i), t = h.parentElement.querySelector('table');
    if (!j || !t) return [];
    return [...t.rows].flatMap(r => {
      const e = [...r.querySelectorAll('a[href*="quipo.aspx"]')], g = r.querySelector('a[href*="artido.aspx"]');
      if (e.length < 2 || !g) return [];
      const id = a => new URL(a.href).searchParams;
      return [{ jornada: +j[1], id: id(g).get('p'), jugado: /^\s*\d+\s*-\s*\d+\s*$/.test(g.textContent), local: { id: id(e[0]).get('i'), nombre: e[0].textContent.trim() }, visitante: { id: id(e[1]).get('i'), nombre: e[1].textContent.trim() } }];
    });
  }));
  // El segundo desplegable elige el grupo y recarga la página.
  const grupos = p.locator('select').nth(1), hay = await grupos.count();
  const valores = hay ? await grupos.locator('option').evaluateAll(o => o.map(x => x.value)) : [null];
  const todos = [];
  for (let i = 0; i < valores.length; i++) {
    if (i) {
      const recarga = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 10000 }).catch(() => {});
      await p.locator('select').nth(1).selectOption(valores[i]); await recarga; await espera(PAUSA);
    }
    todos.push(...await leer());
  }
  const unicos = [...new Map(todos.map(x => [x.id, x])).values()];
  if (!unicos.length) throw new Error('El calendario de la FEB ha llegado vacío.');
  return unicos;
}));

export const plantilla = equipo => guardado(`eq-${equipo.id}`, 72, () => pagina(async p => {
  await p.goto(`${WEB}/Equipo.aspx?i=${equipo.id}`, { waitUntil: 'domcontentloaded' });
  const l = await p.locator('a[href*="ugador.aspx"]').evaluateAll(as => as.map(a => ({ id: new URL(a.href).searchParams.get('c'), nombre: a.textContent.replace(/\s+/g, ' ').trim() })));
  l.forEach(j => { j.nombre = titulo(j.nombre); });
  return [...new Map(l.filter(j => j.id && j.nombre).map(j => [j.id, { ...j, equipo: equipo.id, club: equipo.nombre }])).values()];
}));

/** Busca por nombre en todas las plantillas de la liga. La primera vez tarda: abre una página por equipo. */
export async function buscar(liga, temp, texto, avisar = () => {}) {
  const cal = await calendario(liga, temp);
  const equipos = [...new Map(cal.flatMap(x => [x.local, x.visitante]).map(e => [e.id, e])).values()];
  const todos = [];
  for (const [i, e] of equipos.entries()) { avisar(`Leyendo plantillas: ${i + 1} de ${equipos.length}`); todos.push(...await plantilla(e)); }
  const partes = llano(texto).split(/\s+/).filter(Boolean);
  return todos.filter(j => partes.every(q => llano(j.nombre).includes(q))).slice(0, 30);
}

/** Actas y tiros de un partido. Terminado el partido no cambian, así que se guardan un año. */
const fallos = new Map();   // un partido que falla no se reintenta en 10 minutos
export async function partido(id) {
  const f = fallos.get(id);
  if (f && Date.now() - f.t < 6e5) throw f.e;
  try { return await leePartido(id); } catch (e) { fallos.set(id, { t: Date.now(), e }); throw e; }
}
const leePartido = id => guardado(`acta-${id}`, 8760, () => pagina(async p => {
  const vistos = [];
  p.on('response', r => { if (/json/i.test(r.headers()['content-type'] ?? '')) vistos.push(r.json().then(leerJSON, () => null)); });
  await p.goto(`${WEB}/Partido.aspx?p=${id}`, { waitUntil: 'domcontentloaded' });
  await p.locator('table a[href*="ugador.aspx"]').first().waitFor();
  const acta = await p.locator('table').evaluateAll(ts => ts.filter(t => t.querySelector('a[href*="ugador.aspx"]')).slice(0, 2).flatMap((t, equipo) => [...t.rows].flatMap(r => {
    const a = r.querySelector('a[href*="ugador.aspx"]'); if (!a) return [];
    const c = [...r.cells].map(x => x.innerText.trim()), n = [...r.cells].indexOf(a.closest('td'));
    const f = i => { const m = c[i].match(/^(\d+)\s*\/\s*(\d+)/); return m ? [+m[1], +m[2]] : [NaN, NaN]; };
    return [{ id: new URL(a.href).searchParams.get('c'), equipo, dorsal: c[n - 1], t2: f(n + 3), t3: f(n + 4) }];
  })));
  await p.getByText('Gráfico de tiro', { exact: true }).click();
  let datos = null;
  for (let i = 0; i < 40 && !datos; i++) { await espera(500); datos = (await Promise.all(vistos)).find(Boolean) ?? null; }
  if (!datos) throw new Error('este partido no ha devuelto gráfico de tiro.');
  if (!acta.length || acta.some(a => !(a.t2[1] >= a.t2[0] && a.t3[1] >= a.t3[0]))) throw new Error('el acta de este partido no se ha podido leer.');
  datos.jugadores = acta.map(a => ({ equipo: a.equipo, dorsal: a.dorsal, id: a.id, t3: a.t3[1], t3m: a.t3[0] }));
  return { acta, datos };
}));

/** Apellidos tal como salen en el acta («A. HARGUINDEY MANEIRO»), para no confundirlos con segundos nombres. */
export const apellidos = id => guardado(`nom-${id}`, 8760, () => pagina(async p => {
  await p.goto(`${WEB}/Partido.aspx?p=${id}`, { waitUntil: 'domcontentloaded' });
  const l = p.locator('table a[href*="ugador.aspx"]'); await l.first().waitFor();
  return Object.fromEntries(await l.evaluateAll(as => as.map(a => [new URL(a.href).searchParams.get('c'), a.textContent.trim().replace(/^(\p{L}\.[\s-]*)+/u, '')])));
}));
/** [nombre, apellido que va en grande, resto] */
export function partesNombre(nombre, ape) {
  const t = nombre.split(' '), a = ape && llano(nombre).endsWith(llano(ape)) ? ape.split(/\s+/).length : t.length > 3 ? 2 : Math.max(1, t.length - 1);
  const i = Math.max(0, t.length - a); let k = i + 1;
  while (k < t.length && /^(de|del|la|las|los|el|y|a|da|do|dos|di|van|von|der|den|al|el|ben|san|mc|o)$/i.test(t[k - 1])) k++;
  return [t.slice(0, i).join(' '), t.slice(i, k).join(' '), t.slice(k).join(' ')];
}
const titulo = s => s.toLowerCase().replace(/(^|[\s.'-])\p{L}/gu, c => c.toUpperCase()).replace(/ (De|Del|La|Las|Los|El|Y)(?= )/g, m => m.toLowerCase()).replace(/\b(Uemc|Sdp|Cb|Ucam|Ud|Cd)\b/g, m => m.toUpperCase()).replace('Bcbadajoz', 'BCBadajoz');
const corto = s => titulo( s.replace(/\b(club baloncesto|baloncesto|basket|fs)\b/gi, '').replace(/(^|\s)c\.?\s?b\.?(?=\s|$)/gi, '').replace(/\s+/g, ' ').trim() || s);

export async function mapa(liga, temp, equipo, jugador, nombre, avisar = () => {}) {
  const suyos = (await calendario(liga, temp)).filter(x => x.jugado && [x.local.id, x.visitante.id].includes(equipo)).sort((a, b) => a.jornada - b.jornada);
  const rivalDe = x => x.local.id === equipo ? 'ante ' + corto(x.visitante.nombre) : 'en la pista de ' + corto(x.local.nombre);
  const leidos = [], avisos = [];
  for (const [i, x] of suyos.entries()) {
    avisar(`Leyendo partidos: ${i + 1} de ${suyos.length}`);
    try { leidos.push({ x, ...await partido(x.id) }); } catch (e) { avisos.push(`${rivalDe(x)}: ${e.message}`); }
  }
  const con = leidos.map(l => ({ ...l, yo: l.acta.find(a => a.id === jugador) })).filter(l => l.yo);
  if (!con.length) throw new Error('Este jugador no tiene partidos con gráfico de tiro en esta temporada.');
  const malo = desajuste(leidos.map(l => l.datos));
  if (malo > .12) avisos.push(`Las posiciones no encajan bien con el acta (${Math.round(malo * 100)} % de desajuste).`);
  const partidos = [], tiros = [];
  for (const { x, yo, datos } of con) {
    const t = tirosDe(datos, { equipo: yo.equipo, dorsal: yo.dorsal, t3: yo.t3[1] }), oficial = yo.t2[1] + yo.t3[1], dentro = yo.t2[0] + yo.t3[0];
    if (t.length !== oficial || t.filter(s => s[1]).length !== dentro) avisos.push(`${rivalDe(x)}: el gráfico trae ${t.filter(s => s[1]).length}/${t.length} y el acta ${dentro}/${oficial}.`);
    if (!t.length) continue;
    partidos.push({ j: x.jornada, rival: rivalDe(x), e: x.local.id === equipo ? x.visitante.id : x.local.id });
    t.forEach(s => tiros.push([partidos.length, ...s]));
  }
  if (!tiros.length) throw new Error('Este jugador no ha tirado a canasta en los partidos leídos.');
  const u = suyos[0], club = u.local.id === equipo ? u.local.nombre : u.visitante.nombre;
  const compis = await plantilla({ id: equipo, nombre: club }).catch(() => []);
  return { compis, id: jugador, equipo, partes: partesNombre(nombre), nombre, dorsal: con.at(-1).yo.dorsal, sub: `${corto(club)}, ${LIGAS[liga]} ${temp}-${String(+temp + 1).slice(2)}`, partidos, tiros, avisos, nota: `Datos: FEB, hasta el partido ${partidos.at(-1).rival}.` };
}
