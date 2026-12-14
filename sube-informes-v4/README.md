# Informes de YouTube · SUBE Canal

Se suben los CSV (o ZIP) de YouTube Studio y se arma **un informe por cada tipo de dato y programa**, con el período que traigan los archivos (un día, una semana, un año). El nombre del archivo tiene que decir el programa o "completo". El comparativo anual de programas aparece solo si se cargan la tabla del canal y la de al menos un programa.

Sitio web estático que arma los informes de YouTube a partir de las exportaciones CSV de YouTube Studio:

- **Informe general**: foto del año, evolución, Shorts vs. largos, fuentes de tráfico, comparativo de programas y lo más visto.
- **Informe por programa**: comunidad (chat, reacciones, me gusta, recordatorios), análisis de títulos y un capítulo por programa.
- **Una página por programa**, en el orden de `js/config.js`.

Los colores verde, amarillo y rojo marcan valores altos, medios y bajos. Todo se calcula en el navegador: no hace falta servidor ni base de datos.

## Publicarlo en GitHub Pages

1. Creá un repositorio nuevo en GitHub (por ejemplo `informes-youtube`).
2. Subí todo el contenido de esta carpeta a la raíz del repositorio. Desde la web: **Add file → Upload files**, arrastrá los archivos y carpetas, y **Commit changes**.
3. En el repositorio, entrá a **Settings → Pages**. En **Build and deployment**, elegí **Deploy from a branch**, rama `main` y carpeta `/ (root)`. Guardá.
4. En uno o dos minutos el sitio queda en `https://TU-USUARIO.github.io/informes-youtube/`.

> En el plan gratuito de GitHub, Pages solo funciona con repositorios **públicos**. Ver más abajo qué implica para los datos.

## Cargar los datos

Exportá desde YouTube Studio las mismas tablas de siempre, con su nombre original:

- `00. completo - contenido - Datos de la tabla.csv`
- `00. completo - contenido - Totales.csv`
- `00. completo - fuente de trafico - Datos de la tabla.csv`
- Para cada programa: `NN. nombre - contenido - Datos de la tabla.csv` y `NN. nombre - fuente de trafico - Datos de la tabla.csv`

Hay dos formas de cargarlas:

**A. Desde el sitio (privado).** Abrí el sitio, tocá **Cargar otros CSV** y elegí el ZIP o los CSV sueltos. Los informes se arman al instante. Los datos quedan solo en ese navegador (se recuerdan para la próxima vez) y no se suben a ningún lado. Otra persona que abra el sitio no los ve.

**B. Desde el repositorio (compartido).** Subí los CSV a la carpeta `datos/` del repositorio, reemplazando los anteriores. Al abrir el sitio, se cargan solos para todos. Ojo: si el repositorio es público, **cualquiera puede descargar esos CSV**. Usá esta opción solo si eso no es un problema.

Cuando hay CSV en `datos/`, tienen prioridad sobre lo cargado en el navegador.

## Cambiar programas o ajustes

Todo se configura en `js/config.js`:

- `programas`: nombre visible, comienzo del nombre del archivo (`archivo`), tipo (`vivo` u `otro`) y una descripción. El orden de la lista es el orden de los informes. Para sumar un programa nuevo, agregá una línea con el mismo formato.
- `maxDuracionShort`: hasta cuántos segundos un video cuenta como Short (180 por defecto).
- `anio`: año que se muestra al abrir. `null` es el más reciente; poné un número (por ejemplo `2026`) para fijar otro.

## Ver otros años

El selector de la barra superior lista los años en que hay videos publicados. Para que cada año salga completo, exportá desde YouTube Studio con el período **Desde el principio**.

- YouTube Studio exporta hasta 500 filas por tabla. Si se llega a ese tope, el sitio lo avisa.
- Las métricas de cada video suman todo el período exportado, así que los años viejos tuvieron más tiempo para juntar vistas.
- Las fuentes de tráfico y el total del canal no se separan por año.

## Exportar a PDF

Botón **Imprimir / PDF** en la barra superior, y en la ventana de impresión **Guardar como PDF**. En el informe por programa, cada programa empieza en una hoja nueva.

## Probarlo en la computadora

Abrir `index.html` con doble clic funciona para cargar CSV desde el sitio. Para probar la carga automática desde `datos/` hace falta un servidor local, por ejemplo: `python3 -m http.server` en esta carpeta y abrir `http://localhost:8000`.

## Estructura

```
index.html          página principal
css/informes.css    estilos y colores de los informes (modo claro y oscuro)
css/sitio.css       barra de navegación y pantalla de carga
js/config.js        programas y ajustes
js/procesar.js      lectura de los CSV y armado de las tablas
js/motor.js         motor de datos y utilidades de formato
js/calculos.js      métricas: totales, promedios, niveles, rasgos de títulos
js/graficos.js      gráficos y tablas (d3)
js/plantillas.js    textos y estructura de cada informe
js/tablas.js        vista de cualquier CSV cargado
js/informes.js      informe de contenido y de fuentes de tráfico
js/app.js           carga de archivos y navegación
datos/              (opcional) CSV para carga automática
```

Usa [d3](https://d3js.org) para los gráficos y [JSZip](https://stuk.github.io/jszip/) para leer ZIP, cargados desde jsDelivr.

## Notas sobre los datos

- Las métricas se calculan sobre los contenidos **publicados en el año** elegido.
- La evolución semanal muestra lo mirado en el año elegido. Las fuentes de tráfico vienen de YouTube ya sumadas para todo el período exportado.
- Las exportaciones no incluyen los comentarios. Si se agrega la columna «Comentarios agregados», hay que sumarla en `js/procesar.js`.
- Los textos de cada programa se arman solos a partir de los datos: conviene leerlos junto con los gráficos.
