# Peña Tercer Tiempo · 3tiemposfc.es

Web de la peña: pública para ver y con panel de administrador. Sin servidor propio:
**GitHub Pages** sirve los archivos y **Firebase Realtime Database** guarda los datos.

## Cómo está organizado el código

El código está repartido por partes en `src/`. Lo que se publica es `app.js`, que se genera
uniéndolos en orden:

```
python3 build.py         # genera app.js a partir de src/
python3 build.py check   # comprueba que app.js está al día
```

| Archivo | Qué hace |
|---|---|
| `00-base.js` | Arranque de Firebase, estado, utilidades, iconos y hojas |
| `00b-errores.js` | Aviso de errores (se guardan en /errors) |
| `01-estadisticas.js` | Puntos, tablas, rachas y medias |
| `02-datos-y-admin.js` | Escucha de datos, acceso de admin y datos privados |
| `03-navegacion.js` | Pintado de páginas y navegación |
| `04-inicio.js` … `18-ajustes.js` | Una página o apartado por archivo |
| `19-…` a `33-…` | Extras: lista de WhatsApp, logros, crónica, imágenes, premios, música, pronóstico, patrocinadores, fiabilidad… |
| `99-arranque.js` | Arranque final |

Otros archivos: `index.html` (estructura), `styles.css` (diseño), `sw.js` (funciona sin conexión),
`manifest.webmanifest` e iconos.

## Publicar un cambio
1. Editar el archivo de `src/` que toque.
2. `python3 build.py`
3. Subir la versión: `?v=N` en `index.html`, `pena3t-vN` en `sw.js` y `VERSION` en `src/00b-errores.js`.
4. Subir a GitHub `index.html`, `app.js`, `styles.css`, `sw.js` (y `src/` para tenerlo guardado).

## Seguridad (reglas de Firebase)
- Todo el mundo puede **leer** los datos públicos.
- Solo las cuentas que estén en `/admins` pueden **escribir**, y leer `/private` y `/errors`.
- `/errors` solo admite añadir avisos pequeños, sin leerlos.
