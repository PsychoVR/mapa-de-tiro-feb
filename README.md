# Mapa de tiro FEB

Escribe un jugador y la app genera su mapa de tiro animado con los partidos jugados.

## Arrancar

Necesitas Node 20 o posterior.

```
npm install
npm start
```

Abre http://localhost:3000. `npm install` descarga también el navegador que usa la app.

La primera búsqueda en una liga tarda, porque lee la plantilla de cada equipo. Después queda guardada en `cache/`: calendario 3 horas, plantillas 3 días, partidos terminados 1 año. Borra la carpeta para empezar de cero.

## Cambiar de jugador

- Escribe otro nombre en el buscador.
- Elige en «Otro jugador del equipo».
- Pulsa uno de los últimos vistos.

Cada jugador tiene su propio enlace: copia la dirección del navegador.

## Web gratis, sin servidor

`npm run generar` lee todos los partidos de la liga y crea la carpeta `web/`: una web estática con buscador y un mapa por jugador.

- **GitHub Pages.** Sube esta carpeta a un repositorio público. En Settings > Pages elige «GitHub Actions». En Actions, lanza «Actualizar la web». Después se actualiza sola la madrugada del domingo, el lunes y el jueves. Las ligas se eligen en `.github/workflows/web.yml`.
- **FTP.** Sube el contenido de `web/` a una carpeta de tu alojamiento.

## Ponerla en un servidor, con búsqueda en directo

**Render.** Sube esta carpeta a un repositorio de GitHub. En Render, New > Blueprint y elige el repositorio: `render.yaml` ya lo configura todo. Usa un plan de pago, revisa el precio antes de aceptar. La clave aparece en Environment > `CLAVE`.

**Tu servidor, con Docker.**

```
echo "CLAVE=pon-aqui-tu-clave" > .env
docker compose up -d --build
```

Responde en el puerto 3000 de la propia máquina. Pon delante nginx o Caddy con HTTPS. El proxy debe añadir `X-Forwarded-For`.

El navegador pedirá usuario y clave: el usuario puede ser cualquiera. Para dejarla abierta a todo el mundo, quita `CLAVE`.

| Variable | Para qué | Por defecto |
|---|---|---|
| `CLAVE` | Clave de acceso | sin clave |
| `LIMITE_HORA` | Búsquedas por persona y hora | 40 |
| `A_LA_VEZ` | Búsquedas simultáneas | 4 |
| `PAUSA_MS` | Pausa entre páginas de la FEB | 800 |

## Cómo funciona

1. `feb.js` abre baloncestoenvivo.feb.es con un navegador sin ventana: calendario, plantillas y cada partido.
2. En cada partido lee el acta y recoge el JSON que la propia web pide para «Gráfico de tiro».
3. `tiros.js` pasa las coordenadas a metros. La FEB las da en porcentaje de la pista entera.
4. `public/mapa.js` dibuja la pista en Canvas 2D con una cámara en perspectiva.

Si el gráfico y el acta no coinciden, la app lo avisa en pantalla.

## Fotos y escudos

- Los escudos se cargan desde la web de la FEB.
- Las fotos las pones tú: guarda en `fotos/` una imagen por jugador, con su número de la FEB (`fotos/1997544.jpg`; es el número `c` de su ficha). Usa fotos con permiso.

## Límites

- No hay API pública de la FEB. Si cambian su web, habrá que ajustar `feb.js`.
- El aviso legal de la FEB prohíbe el uso comercial de sus contenidos sin autorización. Pídela antes de publicar la app o venderla.
- Con `npm start` solo responde en tu ordenador. `PORT` cambia el puerto y `HOST` la dirección.
- Si los datos no cuadran con las actas, la web no se actualiza y se queda la versión anterior.
