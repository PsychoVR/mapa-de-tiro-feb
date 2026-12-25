import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash, timingSafeEqual } from 'node:crypto';
import { buscar, mapa, LIGAS } from './feb.js';

const TIPOS = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8' };
const FICHEROS = { '/': 'index.html', '/mapa.js': 'mapa.js', '/mapa.css': 'mapa.css' };
const hoy = new Date(), actual = hoy.getFullYear() - (hoy.getMonth() < 7 ? 1 : 0);   // la temporada empieza en agosto

// Límites para tenerla en internet: peticiones por persona y hora, y trabajos a la vez.
const TOPE = Number(process.env.LIMITE_HORA ?? 40), A_LA_VEZ = Number(process.env.A_LA_VEZ ?? 4), visitas = new Map();
let trabajos = 0;
// Detrás de un proxy (Render, Fly, nginx) la IP real es la última que añade el proxy.
const quien = req => (process.env.PROXY === '1' && req.headers['x-forwarded-for']?.split(',').pop().trim()) || req.socket.remoteAddress;
function cabe(ip) {
  const ya = Date.now(), v = (visitas.get(ip) ?? []).filter(t => ya - t < 36e5);
  if (visitas.size > 5000) for (const [k, l] of visitas) if (ya - l.at(-1) > 36e5) visitas.delete(k);
  if (v.length >= TOPE) return false;
  v.push(ya); visitas.set(ip, v); return true;
}
const huella = s => createHash('sha256').update(s).digest();
const pasa = req => !process.env.CLAVE || timingSafeEqual(huella(Buffer.from((req.headers.authorization ?? '').replace(/^Basic /, ''), 'base64').toString().replace(/^[^:]*:/, '')), huella(process.env.CLAVE));

export const servidor = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://local'), q = k => (u.searchParams.get(k) ?? '').trim();
  if (u.pathname === '/salud') return res.end('ok');
  if (!pasa(req)) { res.writeHead(401, { 'www-authenticate': 'Basic realm="Mapa de tiro", charset="UTF-8"' }); return res.end('Hace falta la clave.'); }
  if (FICHEROS[u.pathname]) {
    const f = FICHEROS[u.pathname];
    res.writeHead(200, { 'content-type': TIPOS[f.split('.').pop()] });
    return res.end(await readFile(new URL('./public/' + f, import.meta.url)));
  }
  if (!['/api/ligas', '/api/buscar', '/api/mapa'].includes(u.pathname)) { res.writeHead(404); return res.end('No existe'); }
  // Una línea JSON por aviso de progreso; la última trae el resultado o el error.
  res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' });
  const di = o => res.write(JSON.stringify(o) + '\n'), avisar = paso => di({ paso });
  let mio = false;
  try {
    if (u.pathname !== '/api/ligas') {
      if (!cabe(quien(req))) throw new Error('Has hecho muchas búsquedas seguidas. Prueba dentro de un rato.');
      if (trabajos >= A_LA_VEZ) throw new Error('Hay varias búsquedas en marcha. Prueba en un minuto.');
      trabajos++; mio = true;
    }
    if (u.pathname === '/api/ligas') di({ ok: { ligas: LIGAS, actual } });
    else {
      const liga = q('liga'), temp = q('temp');
      if (!LIGAS[liga] || !/^20\d\d$/.test(temp)) throw new Error('Elige una liga y una temporada.');
      if (u.pathname === '/api/buscar') {
        if (q('q').length < 3) throw new Error('Escribe al menos tres letras del nombre.');
        di({ ok: await buscar(liga, temp, q('q'), avisar) });
      } else {
        if (!/^\d+$/.test(q('equipo')) || !/^\d+$/.test(q('jugador'))) throw new Error('Falta el jugador.');
        di({ ok: await mapa(liga, temp, q('equipo'), q('jugador'), q('nombre').slice(0, 80), avisar) });
      }
    }
  } catch (e) { console.error(e); di({ error: e.message.split('\n')[0] }); }
  if (mio) trabajos--;
  res.end();
});
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  const puerto = Number(process.env.PORT ?? 3000), host = process.env.HOST ?? '127.0.0.1';
  servidor.listen(puerto, host, () => console.log(`Mapa de tiro en http://localhost:${puerto}`));
}
