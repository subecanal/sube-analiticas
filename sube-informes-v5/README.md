# Informes de YouTube · SUBE Canal

Una página web que lee las exportaciones de YouTube Studio y arma un informe con lo que encuentre.
No depende de nombres de archivo fijos: subís lo que tengas (de todo el canal o de un programa, de cualquier período) y el informe se adapta.

## Cómo se usa

1. En YouTube Studio → Estadísticas → **Modo avanzado**, elegí las fechas y, si querés un programa, filtrá por su playlist.
2. Elegí la pestaña (Contenido, Fuente de tráfico, etc.) y tocá **Exportar → Valores separados por comas (.csv)**. Se descarga un ZIP.
3. Abrí la página y subí los ZIP (o los CSV sueltos), todos juntos.
4. En **Revisá lo que subiste**, confirmá de qué programa es cada exportación. Viene sugerido por el nombre del ZIP (`..._SUBE_Canal.zip` → todo el canal, `..._El_Amplificador.zip` → El Amplificador). Si no lo reconoce, lo elegís a mano.
5. **Armar el informe**. Arriba aparece un menú con una página por programa, el comparativo de programas (si hay datos) y «Todo junto» para imprimir.

El navegador recuerda lo último que cargaste. Para empezar de cero, usá **Cargar otros archivos**.

## Qué aparece según lo que subas

| Si subís… | Aparece |
|---|---|
| Cualquier exportación | Resumen con los totales y evolución día a día |
| **Contenido** | Ranking de videos o emisiones con colores, análisis de títulos y CTR, y el día a día de los 5 más vistos |
| **Contenido de todo el canal** + **Contenido de una playlist**, mismas fechas | La comunidad del programa: chat, reacciones, comentarios y recordatorios. YouTube no exporta esas columnas cuando se filtra por playlist, así que se cruzan desde el canal |
| **Contenido de 2 o más programas**, mismas fechas | Comparativo de programas: por emisión, tasas, comunidad y rasgos de los títulos |
| **Fuente de tráfico** | Por dónde llega la audiencia, con una explicación de cada vía |
| **Tipo de contenido** | Vivos, Shorts y videos según la clasificación de YouTube |
| **Ubicación geográfica, Edad, Género, Tipo de dispositivo** | Quién mira |
| **La misma exportación de un período anterior** | Subas y bajas: ▲▼ en los totales, la línea del período anterior y la variación por fuente |
| Otra tabla de YouTube | Un gráfico simple con sus valores principales |

Al final de cada página hay una lista de **qué sumar para ver más**.

### Colores

Verde, amarillo y rojo comparan contra el resto:
- En un programa: las emisiones se dividen en tercios (superior, medio e inferior).
- En el comparativo: los 2 mejores y los 2 últimos entre los programas en vivo. Umbrales, Especiales y Resúmenes van en gris.

## Subirlo a GitHub Pages

1. Creá un repositorio y subí **el contenido** de esta carpeta: `index.html`, `css/`, `js/`, `datos/`, `.nojekyll`.
   `index.html` tiene que quedar en la raíz del repositorio, no dentro de otra carpeta.
2. En el repositorio: **Settings → Pages → Source: Deploy from a branch → main / (root)**.
3. En un par de minutos queda en `https://<tu-usuario>.github.io/<repositorio>/`.
4. Después de actualizar archivos, si el navegador sigue mostrando la versión vieja: **Ctrl + Shift + R**.

### Privacidad

Lo que subís desde el navegador **no se sube a ningún lado**: se procesa en tu computadora.
Solo si ponés archivos en la carpeta `datos/` quedan publicados, y en un repositorio público cualquiera los puede descargar.

### Opcional: que el sitio cargue solo sus datos

Si querés que la página abra siempre con ciertos archivos (por ejemplo, para compartirla con el equipo):

1. Subí los ZIP a `datos/`.
2. Creá `datos/lista.txt` con un nombre de archivo por línea.
   Igual vas a tener que confirmar los programas al abrir.

## Ajustes (`js/config.js`)

- `programas`: nombre, alias (cómo aparece en el nombre del ZIP o de la playlist), `tipo: 'vivo'` u `'otro'` (los «otro» no se colorean en el comparativo) y una descripción corta.
  Para sumar un programa nuevo, agregás una línea.
- `maxDuracionShort`: hasta cuántos segundos un video cuenta como Short (180).

## Archivos

```
index.html
css/informes.css    estilos del informe
css/sitio.css       estilos de las pantallas (carga, confirmación, menú)
js/config.js        canal y programas
js/utilidades.js    formatos de números y fechas, colores por nivel
js/lectura.js       lee ZIP y CSV, reconoce cada tabla y su período
js/modelo.js        agrupa por programa y período, cruza la comunidad
js/graficos.js      gráficos (d3)
js/informe.js       las secciones del informe
js/tablas.js        vista de las tablas tal cual vienen
js/app.js           pantallas y navegación
```
