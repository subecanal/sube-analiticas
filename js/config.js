// Configuración de la herramienta. Editá este archivo si cambian los programas.
//
// nombre: cómo se ve el programa en los informes.
// alias: otras formas en que puede aparecer en el nombre de los archivos o ZIP de YouTube Studio
//        (por ejemplo, el nombre de la playlist o el prefijo "02. streaming copa"). No importan mayúsculas ni acentos.
// tipo "vivo": programa regular en vivo; entra en el comparativo con colores.
// tipo "otro": formato complementario (especiales, recortes); aparece en el comparativo, en gris.
// El orden de la lista es el orden en que aparecen los programas.

window.CONFIG = {
  canal: 'SUBE Canal',
  aliasCanal: ['SUBE Canal', '00. completo', 'completo'],   // cómo se reconoce una exportación de todo el canal
  maxDuracionShort: 180,   // segundos: si no hay tabla "Tipo de contenido", hasta esta duración un video cuenta como Short
  programas: [
    {nombre: 'Streaming Copa', alias: ['02. streaming copa'], tipo: 'vivo',
      descripcion: 'El programa del torneo de fútbol amateur Copa del Rey: previas, jugadas y visitas de equipos.'},
    {nombre: 'Marcando la cancha', alias: ['03. marcando la cancha'], tipo: 'vivo',
      descripcion: 'Deporte platense y regional: ligas amateurs, futsal y agenda deportiva.'},
    {nombre: 'Falopa Informativa Nacional', alias: ['04. falopa informativa nacional', 'Falopa'], tipo: 'vivo',
      descripcion: 'Actualidad, política y economía en clave de humor.'},
    {nombre: 'El Amplificador', alias: ['05. el amplificador'], tipo: 'vivo',
      descripcion: 'Música y escena rockera de La Plata, con bandas invitadas.'},
    {nombre: 'Estación Freak', alias: ['06. estacion freak'], tipo: 'vivo',
      descripcion: 'Cultura pop, gaming, anime, cine y series.'},
    {nombre: '¿De qué viven?', alias: ['07. de que viven', 'De que viven'], tipo: 'vivo',
      descripcion: 'Entrevistas sobre cómo se vive de la cultura y el arte.'},
    {nombre: 'Chicha y Limonada', alias: ['08. chicha y limonada'], tipo: 'vivo',
      descripcion: 'Magazine de cultura pop, música y espectáculos.'},
    {nombre: 'Umbrales', alias: ['09. umbrales'], tipo: 'otro'},
    {nombre: 'Especiales', alias: ['10. programas especiales', 'programas especiales'], tipo: 'otro'},
    {nombre: 'Resúmenes y secciones', alias: ['10. resumenes y secciones', 'resumenes'], tipo: 'otro'},
  ],
};
