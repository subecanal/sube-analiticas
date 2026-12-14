// Modelo de datos: a partir de los lotes confirmados, ordena todo por programa ("ámbito"),
// tipo de tabla y período, y prepara las filas que usan los informes.
window.Modelo = (() => {
  const {num, seg} = SC;
  const CANAL = Lectura.CANAL;
  const clavePeriodo = (p) => (p ? p.desde + '_' + p.hasta : 'sin');
  const mismoPeriodo = (a, b) => a && b && a.desde === b.desde && a.hasta === b.hasta;

  // ---------------------------------------------------------------- Lectura de cada lote
  const archivo = (lote, rol) => lote && lote.archivos.find((a) => a.rol === rol);
  function tabla(lote) {
    const a = archivo(lote, 'tabla');
    if (!a) return {total: null, filas: []};
    const col = a.columnas[0];
    return {total: a.filas.find((r) => r[col] === 'Total') || null, filas: a.filas.filter((r) => r[col] !== 'Total' && r[col] !== ''), columna: col, columnas: a.columnas};
  }
  function serieTotales(lote) {
    const a = archivo(lote, 'totales');
    if (!a) return null;
    const col = a.columnas.find((c) => c === 'Vistas interesadas') || a.columnas[1];
    return {metrica: col, puntos: a.filas.filter((r) => /^\d{4}-\d\d-\d\d/.test(r['Fecha'])).map((r) => ({fecha: r['Fecha'], valor: num(r[col]) || 0}))};
  }
  function serieGrafico(lote) {
    const a = archivo(lote, 'grafico');
    if (!a) return null;
    const dimCol = a.columna;
    const metrica = a.columnas.find((c) => c === 'Vistas interesadas') || a.columnas[a.columnas.length - 1];
    const etiqueta = dimCol === 'Contenido' && a.columnas.includes('Título del video') ? 'Título del video' : dimCol;
    const filas = a.filas.filter((r) => /^\d{4}-\d\d-\d\d/.test(r['Fecha'])).map((r) => ({fecha: r['Fecha'], clave: r[etiqueta] || r[dimCol], valor: num(r[metrica]) || 0}));
    return {metrica, filas};
  }

  // Métricas de una fila de YouTube (cualquier tabla). Lo que no viene queda en null.
  function metricas(r) {
    if (!r) return null;
    const g = (c) => (c in r ? num(r[c]) : null);
    return {
      vi: g('Vistas interesadas'), vistas: g('Vistas'), horas: g('Horas de reproducción'),
      vm: 'Duración promedio de vistas' in r ? seg(r['Duración promedio de vistas']) : null,
      pct: g('Porcentaje promedio reproducido (%)'),
      subs: g('Suscriptores'), subsGan: g('Suscriptores obtenidos'), subsPer: g('Suscriptores perdidos'),
      likes: g('Me gusta'), dislikes: g('No me gusta'), comentarios: g('Comentarios agregados'), compartidos: g('Elementos compartidos'),
      impresiones: g('Impresiones de miniaturas'), ctr: g('Tasa de clics de las miniaturas (%)'),
      chat: g('Mensajes de chat'), reacciones: g('Reacciones'), recordatorios: g('Recordatorios fijados'), horasAire: g('Horas de transmisión'),
      alcance: g('Alcance único'), compania: g('Tasa de visualización en compañía'),
      viPct: g('Vistas interesadas (%)'), vistasPct: g('Vistas (%)'), horasPct: g('Horas de reproducción (%)'),
    };
  }

  // Videos de una tabla de Contenido
  function videos(lote) {
    const t = tabla(lote);
    const maxShort = window.CONFIG.maxDuracionShort;
    return t.filas.map((r) => {
      const m = metricas(r);
      const dur = num(r['Duración']);
      const titulo = r['Título del video'] || r['Contenido'];
      return {
        id: r['Contenido'], titulo, gancho: gancho(titulo),
        publicado: fechaPub(r['Tiempo de publicación del video']),
        duracion: dur, formato: dur != null && dur <= maxShort ? 'Short' : 'Largo',
        ...m,
        activo: [m.vi, m.vistas, m.horas].some((x) => x != null && x > 0),
      };
    });
  }
  const MESES = {jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11, ene: 0, abr: 3, ago: 7, set: 8, dic: 11};
  function fechaPub(v) {
    const s = String(v || '').trim().toLowerCase().replace(/\./g, '');
    const iso = (y, mo, d) => y + '-' + String(mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    if (m) return iso(+m[1], +m[2] - 1, +m[3]);
    m = /^([a-z]{3})[a-z]* (\d{1,2}),? (\d{4})$/.exec(s);
    if (m && m[1] in MESES) return iso(+m[3], MESES[m[1]], +m[2]);
    m = /^(\d{1,2}) (?:de )?([a-z]{3})[a-z]*(?: de)? (\d{4})$/.exec(s);
    if (m && m[2] in MESES) return iso(+m[3], MESES[m[2]], +m[1]);
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    if (m) return iso(+m[3], +m[2] - 1, +m[1]);
    return null;
  }
  // El "gancho" del título: lo que va antes del primer "|", sin el número de emisión
  const gancho = (t) => String(t || '').split('|')[0].replace(/#\s?\d+/g, '').replace(/\s+/g, ' ').trim() || String(t || '');
  const episodio = (t) => { const m = /#\s?(\d+)/.exec(String(t || '')); return m ? '#' + m[1] : null; };

  // Rasgos del título que se analizan
  const RASGOS = [
    ['emoji', 'Emoji en el título', 'con emoji', (g) => /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]/u.test(g)],
    ['numero', 'Cifra en el título', 'con una cifra', (g) => /\d/.test(g)],
    ['dos_puntos', 'Estructura «GANCHO: detalle»', 'con estructura «GANCHO: detalle»', (g) => g.includes(':')],
    ['invitado', 'Nombra un invitado o visita', 'que nombran a un invitado', (g) => /\b(con|visita|visitan|recibimos|lleg[oó]|se sube|entrevista|invitad)/i.test(g)],
    ['corto', 'Título corto (hasta 45 caracteres)', 'cortos', (g) => g.length <= 45],
    ['mayusculas', 'Todo en mayúsculas', 'todo en mayúsculas', (g) => { const l = g.replace(/[^\p{L}]/gu, ''); return l.length > 0 && l.replace(/[^\p{Lu}]/gu, '').length / l.length > 0.8; }],
    ['pregunta', 'Formulado como pregunta', 'formulados como pregunta', (g) => /[¿?]/.test(g)],
  ];

  // ---------------------------------------------------------------- Armado
  function construir(lotes) {
    const C = window.CONFIG;
    const usados = lotes.filter((l) => l.usar && l.ambito);
    const ambitos = new Map();
    for (const l of usados) {
      const a = ambitos.get(l.ambito) || {id: l.ambito, nombre: Lectura.nombreAmbito(l.ambito), esCanal: l.ambito === CANAL,
        conf: C.programas.find((p) => p.nombre === l.ambito) || null, porDim: {}};
      (a.porDim[l.dim] = a.porDim[l.dim] || []).push(l);
      ambitos.set(l.ambito, a);
    }
    for (const a of ambitos.values()) {
      for (const d of Object.keys(a.porDim)) a.porDim[d].sort((x, y) => String(y.periodo && y.periodo.hasta).localeCompare(String(x.periodo && x.periodo.hasta)) || SC.dias(y.periodo || {desde: '2000-01-01', hasta: '2000-01-01'}) - SC.dias(x.periodo || {desde: '2000-01-01', hasta: '2000-01-01'}));
      // Período principal: el más reciente; a igual fin, el más largo
      const todos = Object.values(a.porDim).flat().filter((l) => l.periodo);
      todos.sort((x, y) => y.periodo.hasta.localeCompare(x.periodo.hasta) || SC.dias(y.periodo) - SC.dias(x.periodo));
      a.periodo = todos[0] ? todos[0].periodo : null;
      a.slug = a.esCanal ? 'canal' : SC.slug(a.nombre);
    }
    // Orden: canal, programas de la configuración, otras playlists
    const ordenConf = C.programas.map((p) => p.nombre);
    const lista = [...ambitos.values()].sort((x, y) => (y.esCanal - x.esCanal) || ((ordenConf.indexOf(x.id) + 1 || 999) - (ordenConf.indexOf(y.id) + 1 || 999)) || x.nombre.localeCompare(y.nombre));
    return {ambitos: lista, porId: ambitos, lotes: usados};
  }

  // Lote actual y anterior de un tipo de tabla en un ámbito
  function actual(amb, dim) { const ls = amb.porDim[dim] || []; return ls.find((l) => mismoPeriodo(l.periodo, amb.periodo)) || ls[0] || null; }
  function anterior(amb, dim) {
    const act = actual(amb, dim);
    if (!act || !act.periodo) return null;
    // El anterior tiene que terminar antes de que empiece el actual (no sirve comparar con un período que lo contiene)
    const previos = (amb.porDim[dim] || []).filter((l) => l !== act && l.periodo && l.periodo.hasta <= act.periodo.desde);
    previos.sort((x, y) => y.periodo.hasta.localeCompare(x.periodo.hasta) || Math.abs(SC.dias(x.periodo) - SC.dias(act.periodo)) - Math.abs(SC.dias(y.periodo) - SC.dias(act.periodo)));
    return previos[0] || null;
  }
  // Serie diaria del período: cualquier "Totales" del ámbito con ese período
  function evolucion(amb, periodo) {
    const ls = Object.values(amb.porDim).flat().filter((l) => mismoPeriodo(l.periodo, periodo) && archivo(l, 'totales'));
    const pref = ls.find((l) => l.dim === 'contenido') || ls[0];
    return pref ? serieTotales(pref) : null;
  }

  // Videos de un programa con la comunidad completada desde el Contenido de todo el canal (mismo período)
  function videosConComunidad(modelo, amb, lote) {
    const vs = videos(lote);
    if (amb.esCanal) return {videos: vs, cruce: false};
    const canal = modelo.porId.get(CANAL);
    const loteCanal = canal && (canal.porDim.contenido || []).find((l) => mismoPeriodo(l.periodo, lote.periodo));
    if (!loteCanal) return {videos: vs, cruce: false, faltaCanal: true};
    const porId = new Map(videos(loteCanal).map((v) => [v.id, v]));
    let cruzados = 0;
    for (const v of vs) {
      const c = porId.get(v.id);
      if (!c) continue;
      cruzados++;
      for (const k of ['chat', 'reacciones', 'recordatorios', 'horasAire', 'likes', 'dislikes', 'comentarios', 'compartidos', 'subsGan', 'subsPer']) if (v[k] == null && c[k] != null) v[k] = c[k];
    }
    return {videos: vs, cruce: cruzados > 0};
  }

  const hay = (filas, k) => filas.some((r) => r[k] != null);
  const suma = (filas, k) => filas.reduce((a, r) => a + (r[k] || 0), 0);
  const ponderado = (filas, k, peso) => { const w = suma(filas.filter((r) => r[k] != null), peso); return w ? filas.reduce((a, r) => a + (r[k] != null ? r[k] * (r[peso] || 0) : 0), 0) / w : null; };

  return {construir, actual, anterior, evolucion, tabla, serieTotales, serieGrafico, metricas, videos, videosConComunidad, gancho, episodio, RASGOS,
    hay, suma, ponderado, mismoPeriodo, clavePeriodo, CANAL};
})();
