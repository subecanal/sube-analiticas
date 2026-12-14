// Configuración del sitio. Editá este archivo si cambian los programas o los nombres de las carpetas de YouTube Studio.
//
// "archivo" es el comienzo del nombre de los CSV de cada playlist, tal como los exporta YouTube Studio
// (por ejemplo, "02. streaming copa - contenido - Datos de la tabla.csv" → archivo: "02. streaming copa").
// tipo "vivo": programa regular en vivo; entra en el informe por programa y tiene su página propia.
// tipo "otro": formato complementario (especiales, recortes); solo entra en el comparativo del informe general.
// El orden de la lista es el orden en que aparecen los programas en los informes.

window.CONFIG = {
  canal: 'SUBE Canal',
  archivoCanal: '00. completo',       // carpeta con los datos de todo el canal
  maxDuracionShort: 180,              // segundos: hasta esta duración un video cuenta como Short
  anio: null,                         // año que se muestra al abrir: null = el más reciente; o un número, por ejemplo 2026
  programas: [
    {nombre: 'Streaming Copa', archivo: '02. streaming copa', tipo: 'vivo',
      descripcion: 'El programa del torneo de fútbol amateur Copa del Rey: previas, jugadas y visitas de equipos.'},
    {nombre: 'Marcando la cancha', archivo: '03. marcando la cancha', tipo: 'vivo',
      descripcion: 'Deporte platense y regional: ligas amateurs, futsal y agenda deportiva.'},
    {nombre: 'Falopa Informativa Nacional', archivo: '04. falopa informativa nacional', tipo: 'vivo',
      descripcion: 'Actualidad, política y economía en clave de humor.'},
    {nombre: 'El Amplificador', archivo: '05. el amplificador', tipo: 'vivo',
      descripcion: 'Música y escena rockera de La Plata, con bandas invitadas.'},
    {nombre: 'Estación Freak', archivo: '06. estacion freak', tipo: 'vivo',
      descripcion: 'Cultura pop, gaming, anime, cine y series.'},
    {nombre: '¿De qué viven?', archivo: '07. de que viven', tipo: 'vivo',
      descripcion: 'Entrevistas sobre cómo se vive de la cultura y el arte.'},
    {nombre: 'Chicha y Limonada', archivo: '08. chicha y limonada', tipo: 'vivo',
      descripcion: 'Magazine de cultura pop, música y espectáculos.'},
    {nombre: 'Umbrales', archivo: '09. umbrales', tipo: 'otro'},
    {nombre: 'Especiales', archivo: '10. programas especiales', tipo: 'otro'},
    {nombre: 'Resúmenes y secciones', archivo: '10. resumenes y secciones', tipo: 'otro'},
  ],
};
