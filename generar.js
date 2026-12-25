// Genera la web estática: un fichero de datos por jugador y un índice para el buscador.
import { mkdir, writeFile, cp, rm, readdir } from 'node:fs/promises';
import { calendario, plantilla, partido, mapa, cerrar, apellidos, partesNombre, LIGAS } from './feb.js';

export async function generar({ ligas, temp, salida, di = console.log }) {
  await rm(salida, { recursive: true, force: true });
  await mkdir(new URL('datos/', salida), { recursive: true });
  const indice = [], FOTOS = new URL('./fotos/', import.meta.url), fotos = await readdir(FOTOS).catch(() => []);
  let raros = 0;
  for (const liga of ligas) {
    const jugados = (await calendario(liga, temp)).filter(x => x.jugado);
    let mal = 0;
    if (process.env.MUESTRA) {
      const { desajuste, margen3, aMetros } = await import('./tiros.js');
      for (const x of jugados.slice(-14)) { const { datos } = await partido(x.id); di(`${x.local.nombre} - ${x.visitante.nombre}: ${Math.round(100 * desajuste([datos]))} %, ${datos.tiros.length} tiros`); }
      const { datos } = await partido(process.env.MUESTRA);
      for (const j of datos.jugadores) { const s = datos.tiros.filter(t => t.equipo === j.equipo && t.dorsal === j.dorsal); di(`${j.equipo} ${j.dorsal}: ${s.length} tiros, ${s.filter(t => margen3(aMetros(t)) > 0).length} triples por posición, ${j.t3} en el acta`); }
      for (const e of [0, 1]) for (const c of [1, 2, 3, 4]) { const s = datos.tiros.filter(t => t.equipo === e && t.cuarto === c); di(`equipo ${e} cuarto ${c}: ${s.length} tiros, x media ${Math.round(s.reduce((a, t) => a + t.x, 0) / s.length)}`); }
      di('BRUTO ' + JSON.stringify(datos.tiros.filter(t => t.equipo === 1).map(t => [t.dorsal, t.m ? 1 : 0, +t.x.toFixed(1), +t.y.toFixed(1)])));
      return [];
    }
    for (const [i, x] of jugados.entries()) {
      try { await partido(x.id); } catch (e) { mal++; di(`  ${x.local.nombre} - ${x.visitante.nombre}: ${e.message}`); if (mal >= 8 && mal > (i + 1) / 2) throw new Error('Fallan demasiados partidos seguidos. La FEB ha cambiado la web o bloquea este servidor.'); }
      if ((i + 1) % 20 === 0) di(`${LIGAS[liga]}: ${i + 1} de ${jugados.length} partidos`);
    }
    if (mal > jugados.length * .2) throw new Error(`Han fallado ${mal} de ${jugados.length} partidos: no se actualiza la web.`);
    const equipos = [...new Map(jugados.flatMap(x => [x.local, x.visitante]).map(e => [e.id, e])).values()];
    const ape = {};
    for (const e of equipos) for (const x of jugados.filter(x => [x.local.id, x.visitante.id].includes(e.id)).slice(-2)) Object.assign(ape, await apellidos(x.id).catch(() => ({})));
    for (const e of equipos) for (const j of await plantilla(e)) {
      try {
        const { compis, avisos, ...m } = await mapa(liga, temp, j.equipo, j.id, j.nombre), f = `${j.equipo}-${j.id}`;
        m.partes = partesNombre(j.nombre, ape[j.id]);
        const foto = fotos.find(n => n.replace(/\.(jpe?g|png|webp)$/i, '') === j.id); if (foto) m.foto = 'fotos/' + foto;
        if (avisos.length) { raros++; if (raros <= 15) di(`  ${j.nombre}: ${avisos.join(' ')}`); }
        await writeFile(new URL(`datos/${f}.json`, salida), JSON.stringify(m));
        const [club] = m.sub.split(', ');
        indice.push({ f, e: j.equipo, n: j.nombre, c: club, l: LIGAS[liga], t: `${m.tiros.filter(s => s[2]).length}/${m.tiros.length}` });
      } catch (err) { if (!/no tiene partidos|no ha tirado/.test(err.message)) di(`  ${j.nombre}: ${err.message}`); }
    }
  }
  if (!indice.length) throw new Error('No ha salido ningún jugador.');
  di(`${raros} de ${indice.length} jugadores con avisos`);
  if (raros > indice.length * .25) throw new Error('Demasiados datos no cuadran con las actas: no se actualiza la web.');
  await writeFile(new URL('jugadores.json', salida), JSON.stringify({ fecha: new Date().toISOString(), jugadores: indice }));
  for (const [de, a] of [['estatica.html', 'index.html'], ['mapa.js', 'mapa.js'], ['mapa.css', 'mapa.css']]) await cp(new URL('./public/' + de, import.meta.url), new URL(a, salida));
  if (fotos.length) await cp(FOTOS, new URL('fotos/', salida), { recursive: true });
  await writeFile(new URL('.nojekyll', salida), '');
  di(`${indice.length} jugadores listos`);
  return indice;
}
if (process.argv[1]?.endsWith('generar.js')) {
  const h = new Date(), temp = process.env.TEMPORADA || String(h.getFullYear() - (h.getMonth() < 7 ? 1 : 0));
  const ligas = (process.env.LIGAS || '2').split(',').map(s => s.trim()).filter(l => LIGAS[l]);
  try { await generar({ ligas, temp, salida: new URL('./web/', import.meta.url) }); } catch (e) { console.error(e.message); process.exitCode = 1; }
  await cerrar();
}
