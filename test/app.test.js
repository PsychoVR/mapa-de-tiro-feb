// Imita las páginas de la FEB (misma estructura que la web real el 25-12-2026) y recorre la app entera.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, rm } from 'node:fs/promises';
import { chromium } from 'playwright';
process.env.PAUSA_MS = '0';
const { usarPreparacion, cerrar } = await import('../feb.js');
const { servidor } = await import('../server.js');
const { desajuste, aMetros, leerJSON } = await import('../tiros.js');
const D = JSON.parse(await readFile(new URL('./harguindey.json', import.meta.url), 'utf8'));
const CACHE = new URL('../cache/', import.meta.url), YO = '1997544', TOL = '1010318';
const de = j => D.tiros.filter(s => s[0] === j);
const quipo = (i, n) => `<div><a href="https://baloncestoenvivo.feb.es/Equipo.aspx?i=${i}">${n}</a></div>`;
// ida: metros → porcentajes de la FEB, repartiendo los tiros entre las dos canastas
const aFEB = (x, d, i) => { let X = d, Y = 7.5 - x; if (i % 2) { X = 28 - X; Y = 15 - Y; } return [X / .28, Y / .15]; };
const partido = (j, f) => ({ SHOTCHART: { TEAM: [{ name: 'TOLEDO', id: TOL, PLAYER: [{ no: '17', id: YO }] }, { name: 'RIVAL', id: '9', PLAYER: [{ no: '17', id: '5' }] }], SHOTS: [...de(j).map((s, i) => { const [x, y] = f(s[3], s[4], i); return { x: String(x), y: String(y), m: String(s[2]), player: '17', team: '0', quarter: '1' }; }), ...[[1, 2.5], [0, 8.6]].map(([x, d]) => ({ x: f(x, d, 0)[0], y: f(x, d, 0)[1], m: '1', player: '8', team: '0', quarter: '1' })), { x: '10', y: '70', m: '1', player: '17', team: '1', quarter: '2' }] } });

test('pasa los porcentajes de la FEB a metros', () => {
  // tiros reales del partido ante Cáceres, comparados con su posición conocida
  for (const [x, y, X, D] of [[31.01, 68.62, -2.8, 8.7], [74.13, 81.47, 4.7, 7.2]]) { const p = aMetros({ x, y }); assert.ok(Math.abs(p.x - X) < .1 && Math.abs(p.d - D) < .1); }
  const p = D.partidos.map(({ j }) => ({ ...leerJSON(partido(j, aFEB)), jugadores: [{ equipo: 0, dorsal: '17', t3: de(j).filter(s => s[1] === 3).length }] }));
  assert.ok(desajuste(p) < .05);
});
const PREP = p => p.route('**/*', r => {
    const u = new URL(r.request().url()), html = body => r.fulfill({ contentType: 'text/html; charset=utf-8', body });
    if (u.pathname === '/calendario.aspx') {
      const grupo = u.searchParams.get('gr') ?? 'A';
      const filas = grupo === 'A' ? [...D.partidos, { j: 13 }].map(({ j }) => `<div><h1>Jornada ${j} 03/10/2026</h1><table><tr><th>Local</th><th>Resultado</th><th>Visitante</th></tr><tr><td>${quipo(TOL, 'CLUB BALONCESTO TOLEDO BASKET')}</td><td><a href="https://baloncestoenvivo.feb.es/Partido.aspx?p=${j}">${j > 11 ? '03/01/2027 12:00' : '82-78'}</a></td><td>${quipo('9', 'C.B. GETAFE')}</td></tr></table></div>`).join('') : `<div><h1>Jornada 1 03/10/2026</h1><table><tr><td>${quipo('77', 'OTRO')}</td><td><a href="/Partido.aspx?p=900">70-60</a></td><td>${quipo('78', 'MAS')}</td></tr></table></div>`;
      return html(`<select><option>2026/2027</option></select><select onchange="location='/calendario.aspx?gr='+this.value"><option value="A">A</option><option value="B" ${grupo === 'B' ? 'selected' : ''}>B</option></select>${filas}`);
    }
    if (u.pathname === '/Equipo.aspx') return html(u.searchParams.get('i') === TOL ? `<a href="/Jugador.aspx?i=${TOL}&c=${YO}">ALEJANDRO HARGUINDEY MANEIRO</a><a href="/Jugador.aspx?i=${TOL}&c=22">OTRO COMPAÑERO</a>` : '<p>Sin plantilla</p>');
    if (u.pathname === '/Partido.aspx') {
      const j = +u.searchParams.get('p'), c = v => `${de(j).filter(s => s[1] === v && s[2]).length}/${de(j).filter(s => s[1] === v).length}`;
      const tabla = (i, id, n, a, b) => `<table><tr><th>I</th></tr><tr><td>*</td><td>17</td><td><a href="/Jugador.aspx?i=${i}&c=${id}&med=0">${n}</a></td><td>31:12</td><td>13</td><td>${a}<span style="display:none">50%</span></td><td>${b}</td></tr></table>`;
      return html(`<a href="#" onclick="fetch('https://datos.feb.es/tiros/${j}')">Gráfico de tiro</a>${tabla(TOL, YO, 'A. HARGUINDEY MANEIRO', c(2), c(3)).replace('</table>', `<tr><td></td><td>8</td><td><a href="/Jugador.aspx?i=${TOL}&c=22&med=0">O. COMPAÑERO</a></td><td>10:00</td><td>5</td><td>1/1</td><td>1/1</td></tr></table>`)}${tabla('9', '5', 'R. RIVAL', '1/1', '0/0')}`);
    }
    if (u.hostname === 'datos.feb.es') return r.fulfill({ json: partido(+u.pathname.split('/').pop(), aFEB), headers: { 'access-control-allow-origin': '*' } });
    return r.abort();
  });
const simular = () => usarPreparacion(PREP);
test('del nombre al mapa, en el navegador', async t => {
  await rm(CACHE, { recursive: true, force: true });
  simular();

  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const nav = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  t.after(async () => { await nav.close(); servidor.close(); await cerrar(); await rm(CACHE, { recursive: true, force: true }); });
  const p = await nav.newPage({ viewport: { width: 390, height: 1300 } }), errores = [];
  p.on('pageerror', e => errores.push(e.message));
  await p.goto(`http://127.0.0.1:${servidor.address().port}/`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelector('#liga').options.length);
  await p.fill('#q', 'zzzz'); await p.click('#bus button'); await p.waitForFunction(() => /No hay/.test(document.querySelector('#est').textContent));
  await p.fill('#q', 'alejandro harguindey'); await p.click('#bus button');
  await p.waitForSelector('main:not([hidden])', { timeout: 60000 });
  await p.evaluate(() => { const e = document.getElementById('tl'); e.value = 1000; e.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(400);
  assert.equal(await p.textContent('#mk') + await p.textContent('#at'), '44/92');
  assert.equal(await p.textContent('#m3') + await p.textContent('#a3'), '19/44');
  assert.match(await p.textContent('#zones'), /24\/46.*1\/2.*19\/44/s);
  assert.equal(await p.textContent('#est'), '');
  assert.match(await p.textContent('#nota'), /Mejor partido: ante Getafe, 7 canastas/);
  // cambio a un compañero, vuelta con los vistos y enlace directo
  await p.selectOption('#compi', '22');
  await p.waitForFunction(() => /Otro.*Compañero/.test(document.querySelector('#nom').textContent));
  await p.evaluate(() => { const e = document.getElementById('tl'); e.value = 1000; e.dispatchEvent(new Event('input')); }); await p.waitForTimeout(300);
  assert.equal(await p.textContent('#mk') + await p.textContent('#at'), '22/22');
  assert.equal(await p.textContent('#m3') + await p.textContent('#a3'), '11/11');
  if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO.replace('.png', '2.png') });
  await p.click('#rec button:has-text("Harguindey")');
  await p.waitForFunction(() => /Harguindey/.test(document.querySelector('#nom').textContent));
  assert.match(p.url(), /jugador=1997544/);
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForSelector('main:not([hidden])');
  assert.match(await p.textContent('#nom'), /Harguindey/);
  process.env.CLAVE = 'abc'; const base = new URL(p.url()).origin;
  assert.equal((await fetch(base)).status, 401);
  assert.equal((await fetch(base, { headers: { authorization: 'Basic ' + btoa('x:abc') } })).status, 200);
  assert.equal((await fetch(base + '/salud')).status, 200);
  delete process.env.CLAVE;
  await p.fill('#tono', '#1b3f8f'); await p.waitForTimeout(200);
  if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO });
  assert.deepEqual(errores, []);
});

test('web estática para GitHub Pages o FTP', async t => {
  const { generar } = await import('../generar.js'), http = await import('node:http');
  await rm(CACHE, { recursive: true, force: true }); simular();
  const salida = new URL('../web-prueba/', import.meta.url);
  const r = await generar({ ligas: ['2'], temp: '2026', salida, di() {} });
  assert.deepEqual((await import('../feb.js')).partesNombre('Alejandro Harguindey Maneiro', 'HARGUINDEY MANEIRO'), ['Alejandro', 'Harguindey', 'Maneiro']);
  assert.deepEqual((await import('../feb.js')).partesNombre('Riley Callahan Hayes', 'HAYES'), ['Riley Callahan', 'Hayes', '']);
  assert.deepEqual(r.map(j => j.n).sort(), ['Alejandro Harguindey Maneiro', 'Otro Compañero']);
  const s = http.createServer(async (q, a) => { try { const f = q.url.split('?')[0].replace('/sub/', '') || 'index.html'; const b = await readFile(new URL(f, salida)); a.writeHead(200, { 'content-type': f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.json') ? 'application/json' : 'text/html; charset=utf-8' }); a.end(b); } catch { a.writeHead(404); a.end(); } });
  await new Promise(k => s.listen(0, '127.0.0.1', k));
  const nav = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  t.after(async () => { await nav.close(); s.close(); await cerrar(); await rm(CACHE, { recursive: true, force: true }); await rm(salida, { recursive: true, force: true }); });
  const p = await nav.newPage({ viewport: { width: 390, height: 900 } }), errores = []; p.on('pageerror', e => errores.push(e.message));
  await p.goto(`http://127.0.0.1:${s.address().port}/sub/`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => /2 jugadores/.test(document.querySelector('#est').textContent));
  await p.fill('#q', 'harguin'); if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO.replace('.png', '3.png') });
  await p.click('#lista button'); await p.waitForSelector('main:not([hidden])');
  await p.fill('#q', 'otro'); await p.press('#q', 'Enter');
  await p.waitForFunction(() => /Otro.*Compañero/.test(document.querySelector('#nom').textContent));
  await p.goBack(); await p.waitForFunction(() => /Harguindey/.test(document.querySelector('#nom').textContent));
  await p.evaluate(() => { const e = document.getElementById('tl'); e.value = 1000; e.dispatchEvent(new Event('input')); }); await p.waitForTimeout(300);
  assert.equal(await p.textContent('#mk') + await p.textContent('#at'), '44/92');
  if (process.env.FOTO) { await p.setViewportSize({ width: 390, height: 1500 }); await p.waitForTimeout(400); await p.screenshot({ path: process.env.FOTO.replace('.png', '4.png') }); await p.setViewportSize({ width: 1240, height: 1000 }); await p.waitForTimeout(400); await p.screenshot({ path: process.env.FOTO.replace('.png', '5.png') }); }
  assert.deepEqual(errores, []);
});
