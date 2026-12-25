// Convierte el JSON de tiros de la FEB en metros sobre media pista.
// x: metros desde el eje de la canasta. d: metros desde la línea de fondo.
const ARO = 1.575;
const num = v => Number(String(v ?? '').replace(',', '.'));
const anotado = v => ['1', 'true', 'made', 'm'].includes(String(v).toLowerCase());
const clave = (o, ...ks) => { const m = Object.keys(o).find(k => ks.includes(k.toLowerCase())); return m === undefined ? undefined : o[m]; };

/** Busca los tiros y los equipos en cualquier nivel del JSON, por si la FEB cambia el envoltorio. */
export function leerJSON(json) {
  let tiros = null, equipos = null;
  const ver = o => {
    if (Array.isArray(o)) {
      const p = o[0];
      if (p && typeof p === 'object') {
        const ks = Object.keys(p).map(k => k.toLowerCase());
        if (!tiros && ['x', 'y', 'm', 'player'].every(k => ks.includes(k))) { tiros = o; return; }
        if (!equipos && ks.includes('player') && Array.isArray(clave(p, 'player'))) equipos = o;
      }
      o.forEach(ver);
    } else if (o && typeof o === 'object') Object.values(o).forEach(ver);
  };
  ver(json);
  if (!tiros) return null;
  return {
    tiros: tiros.map(t => ({ x: num(clave(t, 'x')), y: num(clave(t, 'y')), m: anotado(clave(t, 'm')), equipo: num(clave(t, 'team')), dorsal: String(clave(t, 'player')).trim(), cuarto: num(clave(t, 'quarter')) || 0, reloj: clave(t, 't') ?? '' })),
    jugadores: (equipos ?? []).flatMap((e, i) => clave(e, 'player').map(p => ({ equipo: i, dorsal: String(clave(p, 'no')).trim(), id: String(clave(p, 'id') ?? ''), t3: num(clave(p, 'p3a')), t3m: num(clave(p, 'p3m')) }))),
  };
}

// La FEB da cada tiro en porcentaje de la pista entera: x a lo largo (28 m) e y a lo ancho (15 m).
// Comprobado el 25-12-2026 contra posiciones conocidas: coincide con unos 5 cm de diferencia.
export function aMetros(t) {
  let d = t.x * .28, l = t.y * .15;
  if (d > 14) { d = 28 - d; l = 15 - l; }   // la otra canasta, girada 180°
  return { x: 7.5 - l, d };                 // x positiva: a la derecha de quien ataca
}
export const distancia = p => Math.hypot(p.x, p.d - ARO);
// Positivo: detrás de la línea de tres. Recta a 6,60 m en las esquinas y arco de 6,75 m.
export const margen3 = p => p.d < 2.99 ? Math.max(Math.abs(p.x) - 6.6, distancia(p) - 6.75) : distancia(p) - 6.75;

/** Parte de los triples que no cuadra con el acta. Si sube mucho, la FEB ha cambiado las coordenadas. */
export function desajuste(partidos) {
  let error = 0, total = 0;
  for (const { tiros, jugadores } of partidos) for (const j of jugadores.filter(j => j.equipo < 2)) {
    const suyos = tiros.filter(t => t.equipo === j.equipo && t.dorsal === j.dorsal);
    error += Math.abs(suyos.filter(t => margen3(aMetros(t)) > 0).length - (j.t3 || 0)); total += suyos.length;
  }
  return total ? error / total : 1;
}

/** Tiros de un jugador en un partido. Si el recuento de triples no cuadra con el acta, reclasifica los más cercanos a la línea. */
export function tirosDe(partido, { equipo, dorsal, t3 }) {
  const r = partido.tiros.filter(t => t.equipo === equipo && t.dorsal === String(dorsal))
    .map(t => { const p = aMetros(t); return { ...p, m: t.m ? 1 : 0, k: margen3(p) }; });
  const orden = [...r].sort((a, b) => b.k - a.k), n = Number.isFinite(t3) ? t3 : r.filter(p => p.k > 0).length;
  orden.forEach((p, i) => { p.v = i < n ? 3 : 2; });
  return r.map(p => [p.v, p.m, +p.x.toFixed(2), +p.d.toFixed(2)]);
}
