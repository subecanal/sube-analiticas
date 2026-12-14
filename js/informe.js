// Informe adaptable: cada sección aparece solo si hay datos para armarla.
window.Informe = (() => {
  const {el, frase, fmt, num} = SC;
  const M = Modelo;
  const CANAL = Lectura.CANAL;
  let pendientes = [];

  // ---------------------------------------------------------------- Piezas
  function modulo(raiz, titulo, id) {
    const s = el('section', 'sc-sec');
    if (id) s.id = id;
    s.append(el('h2', 'sc-h2', titulo));
    raiz.append(s);
    return s;
  }
  function tarjeta(cont, titulo, bajada) {
    const c = el('div', 'sc-card');
    if (titulo) c.append(el('h3', 'sc-h3', titulo));
    if (bajada) c.append(el('p', 'sc-what', bajada));
    cont.append(c);
    return c;
  }
  function grilla(cont, cls = 'sc-two') { const g = el('div', cls); cont.append(g); return g; }
  function grafico(cont, dibujar, alto = 240) {
    const caja = el('div', 'sc-chart');
    caja.style.minHeight = alto + 'px';
    cont.append(caja);
    pendientes.push(() => dibujar(caja));
    return caja;
  }
  function lista(cont, frases) {
    const xs = frases.filter(Boolean);
    if (!xs.length) return null;
    const ul = el('ul', 'sp-list');
    for (const x of xs) ul.append(typeof x === 'string' ? el('li', '', x) : (() => { const li = el('li'); li.append(x); return li; })());
    cont.append(ul);
    return ul;
  }
  function nota(cont, texto) { cont.append(el('p', 'sc-note', texto)); }
  function leyenda(cont, nombres) {
    const d = el('div', 'sc-legend');
    nombres.forEach((n, i) => { const s = el('span'); const sw = el('i', 'sc-sw'); sw.style.background = Graficos.COL[i]; s.append(sw, document.createTextNode(n)); d.append(s); });
    cont.append(d);
  }
  // columnas: [{t, num?, cls?}]; filas: [[valor | {v, cls}]]
  function tabla(cont, columnas, filas, alta) {
    const t = el('table', 'sc-table');
    const cab = t.createTHead().insertRow();
    for (const c of columnas) cab.append(el('th', c.num ? 'num' : '', c.t));
    const cuerpo = t.createTBody();
    for (const f of filas) {
      const tr = cuerpo.insertRow();
      f.forEach((v, i) => {
        const o = v && typeof v === 'object' ? v : {v};
        const c = columnas[i] || {};
        tr.append(el('td', [c.num ? 'num' : '', c.cls || '', o.cls || ''].join(' ').trim(), o.v == null ? '—' : String(o.v)));
      });
    }
    const marco = el('div', 'sc-table-wrap' + (alta ? ' sc-table-tall' : ''));
    marco.append(t);
    cont.append(marco);
  }
  // Tarjetas de métricas: [{l, v, d?, delta?, nivel?}]
  function tarjetas(cont, items, chicas) {
    const g = el('div', 'sc-kpis' + (chicas ? ' sc-kpis-sm' : ''));
    for (const it of items.filter(Boolean)) {
      const c = el('div', 'sc-card sc-kpi sp-kpi' + (it.nivel ? ' lvl-' + it.nivel : ''));
      c.append(el('div', 'sc-kpi-l', it.l), el('div', 'sc-kpi-v', it.v));
      if (it.delta) c.append(deltaEl(it.delta));
      if (it.d) c.append(el('div', 'sc-kpi-d', it.d));
      g.append(c);
    }
    cont.append(g);
  }
  // Variación contra el período anterior
  function delta(actual, previo, menosEsMejor) {
    if (actual == null || previo == null || !isFinite(actual) || !isFinite(previo) || previo === 0) return null;
    const p = (actual - previo) / Math.abs(previo) * 100;
    return {p, bien: menosEsMejor ? p < 0 : p > 0, previo};
  }
  function deltaEl(d) {
    const igual = Math.abs(d.p) < 0.5;
    return el('div', 'sc-delta ' + (igual ? 'igual' : d.bien ? 'sube' : 'baja'), (igual ? '= ' : d.p > 0 ? '▲ ' : '▼ ') + fmt('d1', Math.abs(d.p)) + ' % vs. período anterior');
  }
  const lv = (mapa, r) => (mapa && mapa.get(r) ? 'lvl-' + mapa.get(r) : '');

  // Nombres más claros para las fuentes de tráfico
  const FUENTES = {
    'Funciones de exploración': ['Inicio / Exploración', 'Recomendaciones en la pantalla de inicio y en «Suscripciones».'],
    'Externas': ['Fuentes externas', 'Links compartidos fuera de YouTube: WhatsApp, redes, webs.'],
    'Canales de usuario': ['Página del canal', 'Entradas desde la página del canal.'],
    'Búsqueda de YouTube': ['Búsqueda de YouTube', 'Gente que lo buscó en YouTube.'],
    'Videos sugeridos': ['Videos sugeridos', 'Recomendaciones al costado o al final de otro video.'],
    'Feed de Shorts': ['Feed de Shorts', 'El carrusel vertical de Shorts.'],
    'Directa o desconocida': ['Directa o desconocida', 'Link pegado a mano u origen no informado.'],
    'Otras funciones de YouTube': ['Otras funciones de YouTube', 'Historial, «ver más tarde» y otras pantallas.'],
    'Playlists': ['Playlists', 'Desde una lista de reproducción.'],
    'Live Redirect': ['Redirección desde otro vivo', 'Al terminar otro vivo, YouTube llevó a la audiencia a este.'],
    'Notificaciones': ['Notificaciones', 'Avisos de nuevo video o vivo.'],
    'Shorts relacionados': ['Shorts relacionados', 'Desde un Short relacionado.'],
    'Feed vertical de vivos': ['Feed vertical de vivos', 'El carrusel vertical de transmisiones en vivo.'],
  };
  const infoFuente = (f) => FUENTES[String(f).replace(/\s+/g, ' ').trim()];
  const nombreFuente = (f) => (infoFuente(f) ? infoFuente(f)[0] : f);
  let paises = null;
  const nombrePais = (c) => {
    try { paises = paises || new Intl.DisplayNames(['es'], {type: 'region'}); return /^[A-Z]{2}$/.test(c) ? paises.of(c) : c; } catch (e) { return c; }
  };

  // Agrupa una serie diaria por día, semana o mes según el largo
  function agruparSerie(puntos) {
    const dias = puntos.length;
    const paso = dias <= 62 ? 'Día' : dias <= 200 ? 'Semana' : 'Mes';
    const inicio = (s) => {
      const d = new Date(s + 'T00:00:00Z');
      if (paso === 'Semana') d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
      if (paso === 'Mes') d.setUTCDate(1);
      return d.getTime();
    };
    const pts = d3.rollups(puntos, (rs) => d3.sum(rs, (r) => r.valor), (r) => inicio(r.fecha)).map(([t, valor]) => ({d: new Date(t), valor})).sort((a, b) => a.d - b.d);
    return {paso, puntos: pts};
  }

  // ---------------------------------------------------------------- Página de un ámbito
  function pagina(raiz, modelo, amb) {
    const C = window.CONFIG;
    const p = amb.periodo;
    const head = el('header', 'sc-head');
    head.append(el('p', 'sc-kicker', `${C.canal} · YouTube · ${SC.periodo(p)}`), el('h1', 'sc-h1', amb.nombre));
    if (amb.conf && amb.conf.descripcion) head.append(el('p', 'sc-lede', amb.conf.descripcion));
    const usados = Object.values(amb.porDim).flat();
    head.append(el('p', 'sc-method', 'Archivos de este informe: ' + usados.map((l) => `${l.etiqueta} (${SC.periodoCorto(l.periodo)})`).join(' · ')));
    raiz.append(head);
    const destacados = el('div', 'sc-card sp-insights');
    destacados.append(el('h3', 'sc-h3', 'Lo principal'));
    raiz.append(destacados);
    const principal = [];
    const faltan = [];

    resumen(raiz, modelo, amb, principal);
    evolucion(raiz, amb, principal);
    formatos(raiz, amb, principal);
    contenidos(raiz, modelo, amb, principal, faltan);
    fuentes(raiz, amb, principal);
    audiencia(raiz, amb, principal);
    for (const d of Object.keys(amb.porDim).filter((d) => d.startsWith('otra:'))) otraTabla(raiz, amb, d);

    // Qué sumar para ver más
    const tiene = (d) => (amb.porDim[d] || []).length > 0;
    if (!tiene('contenido')) faltan.push(`Contenido${amb.esCanal ? '' : ' de esta playlist'}: para ver el ranking de videos, los títulos y su CTR.`);
    if (!tiene('fuente')) faltan.push(`Fuente de tráfico${amb.esCanal ? '' : ' de esta playlist'}: para saber por dónde llega la audiencia.`);
    if (amb.esCanal) {
      if (!tiene('formato')) faltan.push('Tipo de contenido: para separar vivos, Shorts y videos como los clasifica YouTube.');
      for (const [d, t] of [['geo', 'Ubicación geográfica'], ['edad', 'Edad del usuario'], ['genero', 'Género del usuario'], ['dispositivo', 'Tipo de dispositivo']]) if (!tiene(d)) faltan.push(`${t}: para conocer a la audiencia.`);
      const progs = modelo.ambitos.filter((a) => !a.esCanal && (a.porDim.contenido || []).length);
      if (progs.length < 2) faltan.push('Contenido de dos o más programas del mismo período (exportado con el filtro de cada playlist): para el comparativo de programas.');
    }
    if (!Object.keys(amb.porDim).some((d) => M.anterior(amb, d))) faltan.push('La misma exportación de un período anterior (por ejemplo, la semana o el mes previo): para comparar y ver subas y bajas.');
    if (faltan.length) {
      const s = modulo(raiz, 'Para ver más', 'faltan-' + amb.slug);
      const c = tarjeta(s, null, 'Este informe se armó con lo que subiste. Sumando estas exportaciones de YouTube Studio aparecen más secciones:');
      lista(c, faltan);
    }
    if (!lista(destacados, principal)) destacados.remove();
  }

  // ---------------------------------------------------------------- Resumen
  function resumen(raiz, modelo, amb, principal) {
    const dims = ['contenido', 'formato', 'fuente', 'dispositivo', 'geo'];
    const dim = dims.find((d) => { const l = M.actual(amb, d); return l && M.tabla(l).total; });
    if (!dim) return;
    const act = M.actual(amb, dim), ant = M.anterior(amb, dim);
    const t = M.metricas(M.tabla(act).total);
    const a = ant ? M.metricas(M.tabla(ant).total) : null;
    const disp = M.actual(amb, 'dispositivo');
    const td = disp ? M.metricas(M.tabla(disp).total) : null;
    const d = (k, menos) => (a ? delta(t[k], a[k], menos) : null);
    const s = modulo(raiz, 'Resumen del período', 'resumen-' + amb.slug);
    s.append(el('p', 'sc-what', `Totales del ${SC.periodo(act.periodo)}${ant ? `, comparados con ${SC.periodo(ant.periodo)}` : ''}. Incluyen todo lo que se miró en esas fechas, también videos publicados antes.`));
    tarjetas(s, [
      t.vi != null && {l: 'Vistas interesadas', v: fmt('int', t.vi), delta: d('vi'), d: 'Reproducciones en las que la persona se quedó mirando.'},
      t.vistas != null && {l: 'Vistas', v: fmt('int', t.vistas), delta: d('vistas'), d: t.vi != null && t.vistas ? `El ${fmt('pct', t.vi / t.vistas * 100)} fueron vistas interesadas.` : null},
      t.horas != null && {l: 'Horas de reproducción', v: fmt('h', t.horas), delta: d('horas'), d: 'Tiempo total mirado: lo que más pesa para que YouTube recomiende.'},
      t.vm != null && {l: 'Duración media de vista', v: SC.mmss(t.vm), delta: d('vm'), d: 'Cuánto se queda cada vista, en promedio.'},
      t.subs != null && {l: 'Suscriptores netos', v: fmt('signed', t.subs), delta: d('subs'), d: t.subsGan != null ? `${fmt('int', t.subsGan)} altas y ${fmt('int', t.subsPer)} bajas.` : null},
      t.impresiones != null && t.impresiones > 0 && {l: 'Impresiones', v: fmt('int', t.impresiones), delta: d('impresiones'), d: 'Veces que YouTube mostró una miniatura.'},
      t.ctr != null && t.impresiones > 0 && {l: 'CTR de miniaturas', v: fmt('pct2', t.ctr), delta: d('ctr'), d: 'De cada 100 impresiones, cuántas terminaron en clic.'},
      t.likes != null && {l: 'Me gusta', v: fmt('int', t.likes), delta: d('likes')},
      t.comentarios != null && {l: 'Comentarios', v: fmt('int', t.comentarios), delta: d('comentarios')},
      t.compartidos != null && {l: 'Veces compartido', v: fmt('int', t.compartidos), delta: d('compartidos')},
      td && td.alcance != null && {l: 'Personas distintas', v: fmt('int', td.alcance), d: 'Alcance único: cuántas personas vieron algo.'},
    ]);
    if (t.vi != null && a && a.vi != null) {
      const dd = delta(t.vi, a.vi);
      if (dd) principal.push(`Las vistas interesadas ${Math.abs(dd.p) < 3 ? 'se mantuvieron estables' : dd.p > 0 ? 'subieron un ' + fmt('d1', dd.p) + ' %' : 'bajaron un ' + fmt('d1', -dd.p) + ' %'} frente al período anterior (de ${fmt('int', a.vi)} a ${fmt('int', t.vi)}).`);
    }
    {
      if (t.vi != null) principal.unshift(`Del ${SC.periodo(act.periodo, false)} hubo ${fmt('int', t.vi)} vistas interesadas${t.horas != null ? ` y ${fmt('int', t.horas)} horas de reproducción` : ''}${t.subs != null ? `, con ${fmt('signed', t.subs)} suscriptores netos` : ''}.`);
    }
  }

  // ---------------------------------------------------------------- Evolución
  function evolucion(raiz, amb, principal) {
    const serie = M.evolucion(amb, amb.periodo);
    if (!serie || serie.puntos.length < 2) return;
    const ag = agruparSerie(serie.puntos);
    const series = [{nombre: serie.metrica, puntos: ag.puntos}];
    // Período anterior alineado día por día
    const antLote = Object.keys(amb.porDim).map((d) => M.anterior(amb, d)).find((l) => l && l.archivos.some((a) => a.rol === 'totales'));
    let antSerie = null;
    if (antLote) {
      antSerie = M.serieTotales(antLote);
      const ag2 = agruparSerie(antSerie.puntos);
      if (ag2.paso === ag.paso) series.push({nombre: 'Período anterior', punteada: true, color: 'var(--cds-chart-reference)', puntos: ag.puntos.map((p, i) => ({d: p.d, valor: (ag2.puntos[i] || {}).valor})).filter((p) => p.valor != null)});
    }
    const s = modulo(raiz, 'Cómo evolucionó', 'evolucion-' + amb.slug);
    const c = tarjeta(s, `${serie.metrica} por ${ag.paso.toLowerCase()}`, ag.paso !== 'Día' ? 'El primero y el último pueden estar incompletos.' : null);
    if (series.length > 1) leyenda(c, ['Este período', 'Período anterior']);
    grafico(c, (caja) => Graficos.lineas(caja, series, {paso: ag.paso, aria: 'Evolución de ' + serie.metrica}), 250);
    const pts = serie.puntos;
    const total = d3.sum(pts, (p) => p.valor);
    const pico = pts.reduce((a, p) => (p.valor > a.valor ? p : a), pts[0]);
    const frases = [];
    if (total) frases.push(`El mejor día fue el ${SC.fechaLarga(pico.fecha)}, con ${fmt('int', pico.valor)} (${fmt('pct', pico.valor / total * 100)} del período).`);
    if (pts.length >= 14) {
      const m = Math.floor(pts.length / 2);
      const a = d3.mean(pts.slice(0, m), (p) => p.valor), b = d3.mean(pts.slice(-m), (p) => p.valor);
      if (a) frases.push(`En la segunda mitad del período el promedio diario ${b > a * 1.1 ? 'subió' : b < a * 0.9 ? 'bajó' : 'se mantuvo parecido'}: de ${fmt('int', a)} a ${fmt('int', b)}.`);
    }
    if (pts.length >= 21 && total) {
      const DIAS = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];
      const porDia = d3.range(7).map((n) => d3.sum(pts.filter((p) => new Date(p.fecha + 'T00:00:00Z').getUTCDay() === n), (p) => p.valor));
      const n = d3.maxIndex(porDia);
      if (porDia[n] / total >= 0.2) frases.push(`Los ${DIAS[n]} concentran el ${fmt('pct', porDia[n] / total * 100)} del período: es el día más fuerte.`);
    }
    lista(c, frases);
    if (frases[0]) principal.push(frases[0]);
  }

  // ---------------------------------------------------------------- Formatos
  function formatos(raiz, amb, principal) {
    const lote = M.actual(amb, 'formato');
    if (!lote) return;
    const t = M.tabla(lote);
    const filas = t.filas.map((r) => ({nombre: r[t.columna], ...M.metricas(r)})).filter((r) => (r.vi || 0) + (r.horas || 0) > 0);
    if (!filas.length) return;
    const s = modulo(raiz, 'Vivos, Shorts y videos', 'formatos-' + amb.slug);
    const c = tarjeta(s, 'Qué parte de cada métrica aporta cada formato', 'Clasificación de YouTube. Si todos rindieran igual, las barras estarían cortadas en el mismo lugar.');
    const nombres = filas.map((r) => r.nombre);
    leyenda(c, nombres);
    const metr = [['vi', 'Vistas interesadas'], ['horas', 'Horas de reproducción'], ['subs', 'Suscriptores netos'], ['impresiones', 'Impresiones'], ['likes', 'Me gusta'], ['comentarios', 'Comentarios']]
      .filter(([k]) => filas.some((r) => r[k]));
    grafico(c, (caja) => Graficos.barras100(caja, metr.map(([k, n]) => ({nombre: n, partes: filas.map((r) => ({nombre: r.nombre, valor: Math.max(0, r[k] || 0)}))})), nombres), 200);
    tabla(c, [{t: 'Formato'}, {t: 'Vistas int.', num: 1}, {t: 'Horas', num: 1}, {t: 'Vista media', num: 1}, {t: '% visto', num: 1}, {t: 'CTR', num: 1}, {t: 'Subs', num: 1}],
      filas.map((r) => [r.nombre, fmt('int', r.vi), fmt('int', r.horas), SC.mmss(r.vm), fmt('pct', r.pct), r.ctr != null ? fmt('pct2', r.ctr) : '—', fmt('signed', r.subs)]));
    const totVi = d3.sum(filas, (r) => r.vi || 0), totH = d3.sum(filas, (r) => r.horas || 0);
    const orden = filas.slice().sort((a, b) => (b.vi || 0) - (a.vi || 0));
    const fr = [SC.lista(orden.filter((r) => r.vi / totVi >= 0.05).map((r) => `${r.nombre}: ${fmt('pct', r.vi / totVi * 100)} de las vistas interesadas y ${fmt('pct', (r.horas || 0) / totH * 100)} de las horas`)) + '.'];
    const conVm = orden.filter((r) => r.vi / totVi >= 0.05 && r.vm != null).sort((a, b) => b.vm - a.vm);
    if (conVm.length > 1) fr.push(`Cada vista dura ${SC.mmss(conVm[0].vm)} en ${conVm[0].nombre.toLowerCase()} contra ${SC.mmss(conVm[conVm.length - 1].vm)} en ${conVm[conVm.length - 1].nombre.toLowerCase()}: por eso las horas se reparten distinto que las vistas.`);
    lista(c, fr);
    principal.push(fr[0]);
  }

  // ---------------------------------------------------------------- Contenidos, títulos y comunidad
  function contenidos(raiz, modelo, amb, principal, faltan) {
    const lote = M.actual(amb, 'contenido');
    if (!lote) return;
    const {videos, cruce, faltaCanal} = M.videosConComunidad(modelo, amb, lote);
    const p = lote.periodo;
    const activos = videos.filter((v) => v.activo);
    const enPeriodo = activos.filter((v) => p && v.publicado && v.publicado >= p.desde && v.publicado <= p.hasta);
    const s = modulo(raiz, amb.esCanal ? 'Videos' : 'Emisiones', 'contenidos-' + amb.slug);
    const c0 = el('p', 'sc-what', `${fmt('int', activos.length)} ${amb.esCanal ? 'videos' : 'videos de la playlist'} tuvieron vistas en el período; ${fmt('int', enPeriodo.length)} se publicaron dentro de esas fechas.${videos.length > activos.length ? ` Otros ${fmt('int', videos.length - activos.length)} no tuvieron actividad.` : ''}`);
    s.append(c0);
    if (lote.truncado) nota(s, 'YouTube corta esta tabla en 500 videos: los rankings usan solo esos. Los totales del resumen sí incluyen todo.');
    if (!activos.length) return;

    const top = activos.slice().sort((a, b) => (b.vi || 0) - (a.vi || 0))[0];
    if (top) principal.push(`Lo más visto: «${top.titulo}», con ${fmt('int', top.vi)} vistas interesadas.`);

    if (amb.esCanal) {
      for (const [titulo, grupo] of [['Contenidos largos más vistos', activos.filter((v) => v.formato === 'Largo')], ['Shorts más vistos', activos.filter((v) => v.formato === 'Short')]]) {
        if (!grupo.length) continue;
        const c = tarjeta(s, titulo, titulo.startsWith('Shorts') ? `Videos de hasta ${window.CONFIG.maxDuracionShort} segundos.` : null);
        const top10 = grupo.slice().sort((a, b) => (b.vi || 0) - (a.vi || 0)).slice(0, 10);
        tabla(c, [{t: 'Video', cls: 'sc-wrap sc-title'}, {t: 'Publicado'}, {t: 'Vistas int.', num: 1}, {t: 'Horas', num: 1}, {t: 'Vista media', num: 1}, {t: 'CTR', num: 1}, {t: 'Subs', num: 1}],
          top10.map((v) => [v.titulo, SC.fecha(v.publicado), fmt('int', v.vi), fmt('d1', v.horas), SC.mmss(v.vm), v.ctr != null && v.impresiones ? fmt('pct2', v.ctr) : '—', fmt('signed', v.subs)]));
      }
    } else {
      // Emisiones en orden de publicación, con color por tercio
      const eps = activos.filter((v) => v.formato === 'Largo').sort((a, b) => String(a.publicado).localeCompare(String(b.publicado)));
      if (eps.length >= 2) {
        const nvi = SC.niveles(eps, 'vi'), nvm = SC.niveles(eps, 'vm'), nctr = SC.niveles(eps.filter((e) => e.impresiones), 'ctr'), nsub = SC.niveles(eps, 'subs');
        const c = tarjeta(s, 'Vistas interesadas de cada emisión en el período', 'En orden de publicación. Verde, amarillo y rojo: tercio superior, medio e inferior frente a las demás emisiones.');
        grafico(c, (caja) => Graficos.columnas(caja, eps.map((v, i) => ({clave: v.id, etiqueta: M.episodio(v.titulo) || String(i + 1), titulo: v.titulo, valor: v.vi || 0, nivel: nvi.get(v),
          tip: [['Publicado', SC.fecha(v.publicado)], ['Vistas interesadas', fmt('int', v.vi)], ['Horas', fmt('h1', v.horas)], ['Vista media', SC.mmss(v.vm)], ['Suscriptores', fmt('signed', v.subs)]]})), {aria: 'Vistas interesadas por emisión'}), 250);
        tabla(c, [{t: 'Ep.'}, {t: 'Título', cls: 'sc-wrap sc-title'}, {t: 'Publicado'}, {t: 'Vistas int.', num: 1}, {t: 'Horas', num: 1}, {t: 'Vista media', num: 1}, {t: 'Impr.', num: 1}, {t: 'CTR', num: 1}, {t: 'Subs', num: 1}],
          eps.map((v) => [M.episodio(v.titulo) || '', v.gancho, SC.fechaCorta(v.publicado), {v: fmt('int', v.vi), cls: lv(nvi, v)}, fmt('d1', v.horas), {v: SC.mmss(v.vm), cls: lv(nvm, v)},
            fmt('int', v.impresiones), {v: v.impresiones ? fmt('pct2', v.ctr) : '—', cls: lv(nctr, v)}, {v: fmt('signed', v.subs), cls: lv(nsub, v)}]), eps.length > 15);
      }
    }
    titulos(s, activos.filter((v) => v.formato === 'Largo'), principal);
    comunidad(s, amb, videos, enPeriodo, cruce, principal, faltan, faltaCanal);

    // Día a día de los más vistos (YouTube exporta solo los 5 primeros)
    const g = M.serieGrafico(lote);
    if (g && g.filas.length) {
      const porVideo = d3.groups(g.filas, (r) => r.clave).sort((a, b) => d3.sum(b[1], (r) => r.valor) - d3.sum(a[1], (r) => r.valor)).slice(0, 5);
      const ag = porVideo.map(([k, fs]) => ({nombre: Modelo.gancho(k), puntos: agruparSerie(fs.map((r) => ({fecha: r.fecha, valor: r.valor}))).puntos}));
      if (ag[0] && ag[0].puntos.length > 2) {
        const c = tarjeta(s, 'Día a día de los videos más vistos', 'YouTube exporta esta evolución solo para los 5 videos con más vistas del período.');
        leyenda(c, ag.map((x) => x.nombre.length > 40 ? x.nombre.slice(0, 38) + '…' : x.nombre));
        grafico(c, (caja) => Graficos.lineas(caja, ag, {pico: false, aria: 'Vistas interesadas diarias de los videos más vistos'}), 250);
      }
    }
  }

  function titulos(s, largos, principal) {
    const cand = largos.filter((v) => v.impresiones >= 100 && v.ctr != null);
    if (cand.length < 3) return;
    const orden = cand.slice().sort((a, b) => b.ctr - a.ctr);
    const muestra = orden.length > 24 ? [...orden.slice(0, 12), ...orden.slice(-12)] : orden;
    const nctr = SC.niveles(cand, 'ctr');
    const g = grilla(s);
    const c = tarjeta(g, 'Cómo funcionó cada título', `CTR de miniatura y título (videos con al menos 100 impresiones)${orden.length > 24 ? ': los 12 mejores y los 12 peores' : ''}. Un CTR bajo con muchas impresiones significa que YouTube lo mostró a gente nueva y no convenció.`);
    grafico(c, (caja) => Graficos.barrasH(caja, muestra.map((v) => ({nombre: (M.episodio(v.titulo) ? M.episodio(v.titulo) + ' · ' : '') + v.gancho, valor: v.ctr, nivel: nctr.get(v),
      etiqueta: fmt('pct2', v.ctr) + ' · ' + fmt('short', v.impresiones) + ' impr.', tip: [['CTR', fmt('pct2', v.ctr)], ['Impresiones', fmt('int', v.impresiones)], ['Vistas interesadas', fmt('int', v.vi)]]})), {margenValor: 150, aria: 'CTR por título'}), 300);
    const c2 = tarjeta(g, 'Más impresiones, menos clics', 'Cada punto es un video. Cuando YouTube lo muestra a mucha gente que no conoce el canal, el CTR baja.');
    grafico(c2, (caja) => Graficos.dispersion(caja, cand.map((v) => ({x: v.impresiones, y: v.ctr, nivel: nctr.get(v), titulo: v.titulo, tip: [['Impresiones', fmt('int', v.impresiones)], ['CTR', fmt('pct2', v.ctr)], ['Vistas interesadas', fmt('int', v.vi)]]})), {aria: 'CTR según impresiones'}), 280);
    const fr = [`Mejor CTR: «${orden[0].gancho}» (${fmt('pct2', orden[0].ctr)} sobre ${fmt('int', orden[0].impresiones)} impresiones).`,
      `Menor CTR: «${orden[orden.length - 1].gancho}» (${fmt('pct2', orden[orden.length - 1].ctr)} sobre ${fmt('int', orden[orden.length - 1].impresiones)} impresiones).`];
    // Rasgos del título (con suficientes títulos)
    if (cand.length >= 12) {
      const med = SC.mediana(cand.map((v) => v.ctr));
      for (const [k, , txt, f] of M.RASGOS) {
        const con = cand.filter((v) => f(v.gancho)), sin = cand.filter((v) => !f(v.gancho));
        if (con.length < 3 || sin.length < 3) continue;
        const a = SC.mediana(con.map((v) => v.ctr)) / med * 100, b = SC.mediana(sin.map((v) => v.ctr)) / med * 100;
        if (Math.abs(a - b) >= 10) fr.push(`Los ${con.length} títulos ${txt} tuvieron ${a > b ? 'más' : 'menos'} clics: índice ${fmt('int', a)} contra ${fmt('int', b)} del resto (100 = CTR mediano).`);
      }
    }
    lista(c2, fr);
  }

  function comunidad(s, amb, videos, enPeriodo, cruce, principal, faltan, faltaCanal) {
    const vivos = videos.filter((v) => v.activo && (v.chat != null || v.reacciones != null) && ((v.horasAire || 0) > 0 || (v.chat || 0) > 0));
    if (!vivos.length) {
      if (!amb.esCanal && faltaCanal) faltan.push('Contenido de todo el canal del mismo período: para sumar chat, reacciones, comentarios y recordatorios de esta playlist (YouTube no los exporta cuando se filtra por playlist).');
      return;
    }
    const pub = vivos.filter((v) => enPeriodo.includes(v));
    const base = pub.length ? pub : vivos;
    const sum = (k) => d3.sum(base, (v) => v[k] || 0);
    const horasAire = sum('horasAire');
    const n = base.length;
    const c = tarjeta(s, 'Comunidad en los vivos', `${pub.length ? `Las ${n} transmisiones publicadas en el período` : `Las ${n} transmisiones con actividad en el período`}.${cruce ? ' Chat, reacciones y comentarios salen del Contenido de todo el canal.' : ''}`);
    const vi = sum('vi');
    tarjetas(c, [
      {l: 'Mensajes de chat por emisión', v: fmt('d1', sum('chat') / n), d: `${fmt('int', sum('chat'))} en total`},
      horasAire > 0 && {l: 'Chat por hora al aire', v: fmt('int', sum('chat') / horasAire), d: 'Qué tan conversado es el vivo, sin que influya cuánto dura.'},
      {l: 'Reacciones por emisión', v: fmt('d1', sum('reacciones') / n)},
      M.hay(base, 'recordatorios') && {l: 'Recordatorios por emisión', v: fmt('d1', sum('recordatorios') / n), d: 'Gente que pidió aviso antes del vivo.'},
      M.hay(base, 'comentarios') && {l: 'Comentarios', v: fmt('int', sum('comentarios'))},
      M.hay(base, 'compartidos') && {l: 'Veces compartido', v: fmt('int', sum('compartidos'))},
      vi > 0 && {l: 'Interacciones cada 100 vistas int.', v: fmt('d1', (sum('chat') + sum('reacciones') + sum('likes') + sum('comentarios')) / vi * 100), d: 'Chat + reacciones + me gusta + comentarios.'},
    ], true);
    const orden = base.slice().sort((a, b) => String(a.publicado).localeCompare(String(b.publicado)));
    if (orden.length >= 2) {
      leyenda(c, ['Mensajes de chat', 'Reacciones']);
      grafico(c, (caja) => Graficos.columnasDobles(caja, orden.map((v, i) => ({clave: v.id, etiqueta: amb.esCanal ? SC.fechaCorta(v.publicado) : M.episodio(v.titulo) || String(i + 1), titulo: v.titulo, a: v.chat, b: v.reacciones,
        tip: [['Chat', fmt('int', v.chat)], ['Reacciones', fmt('int', v.reacciones)], ['Me gusta', fmt('int', v.likes)], ['Comentarios', fmt('int', v.comentarios)], ['Recordatorios', fmt('int', v.recordatorios)]]})), ['Chat', 'Reacciones'], {aria: 'Chat y reacciones por emisión'}), 240);
    }
    const masChat = base.reduce((a, v) => ((v.chat || 0) > (a.chat || 0) ? v : a), base[0]);
    if (masChat && masChat.chat) principal.push(`El vivo con más chat fue «${masChat.gancho}», con ${fmt('int', masChat.chat)} mensajes.`);
  }

  // ---------------------------------------------------------------- Fuentes
  function fuentes(raiz, amb, principal) {
    const lote = M.actual(amb, 'fuente');
    if (!lote) return;
    const t = M.tabla(lote);
    const filas = t.filas.map((r) => ({fuente: r[t.columna], ...M.metricas(r)})).filter((r) => (r.vi || 0) > 0).sort((a, b) => b.vi - a.vi);
    if (!filas.length) return;
    const ant = M.anterior(amb, 'fuente');
    const antMap = ant ? new Map(M.tabla(ant).filas.map((r) => [r[M.tabla(ant).columna], M.metricas(r)])) : null;
    const antTot = antMap ? d3.sum([...antMap.values()], (r) => r.vi || 0) : 0;
    const vi = d3.sum(filas, (r) => r.vi), horas = d3.sum(filas, (r) => r.horas || 0);
    const top = filas.slice(0, 8);
    if (filas.length > 8) {
      const resto = filas.slice(8);
      top.push({fuente: 'Otras vías', vi: d3.sum(resto, (r) => r.vi), horas: d3.sum(resto, (r) => r.horas || 0), vm: null, ctr: null});
    }
    const s = modulo(raiz, '¿Por dónde llega la audiencia?', 'fuentes-' + amb.slug);
    const g = grilla(s, 'sc-two sc-two-wide');
    const c = tarjeta(g, 'Peso de cada fuente en vistas y en horas', 'Si una vía tiene más horas que vistas, trae gente que se queda; si es al revés, gente de paso.');
    leyenda(c, ['% de vistas interesadas', '% de horas']);
    grafico(c, (caja) => Graficos.barrasPares(caja, top.map((r) => ({nombre: nombreFuente(r.fuente), a: r.vi / vi * 100, b: horas ? (r.horas || 0) / horas * 100 : 0,
      tip: [['Vistas interesadas', fmt('int', r.vi)], ['Horas', fmt('h1', r.horas)], ['Vista media', SC.mmss(r.vm)], ['CTR', r.ctr != null ? fmt('pct2', r.ctr) : 'no aplica']]})), {aria: 'Fuentes de tráfico'}), 380);
    const c2 = tarjeta(g, 'Cómo leerlo');
    const p0 = filas[0];
    const relevantes = filas.filter((r) => r.vi / vi >= 0.03);
    const ret = relevantes.filter((r) => r.vm != null).sort((a, b) => b.vm - a.vm)[0];
    const conCtr = relevantes.filter((r) => r.impresiones > 0 && r.ctr != null).sort((a, b) => b.ctr - a.ctr);
    const fr = [
      `La vía principal es ${nombreFuente(p0.fuente)}: ${fmt('pct', p0.vi / vi * 100)} de las vistas interesadas y ${fmt('pct', (p0.horas || 0) / horas * 100)} de las horas.`,
      filas.length >= 3 && `Las tres primeras vías suman el ${fmt('pct', d3.sum(filas.slice(0, 3), (r) => r.vi) / vi * 100)}.`,
      ret && `Donde más se quedan: ${nombreFuente(ret.fuente)}, con ${SC.mmss(ret.vm)} de vista media.`,
      conCtr.length > 1 && `La miniatura funciona mejor en ${nombreFuente(conCtr[0].fuente)} (CTR ${fmt('pct2', conCtr[0].ctr)}) y peor en ${nombreFuente(conCtr[conCtr.length - 1].fuente)} (${fmt('pct2', conCtr[conCtr.length - 1].ctr)}).`,
    ];
    if (antMap && antTot) {
      const cambios = filas.filter((r) => r.vi / vi >= 0.03).map((r) => ({r, d: r.vi / vi * 100 - ((antMap.get(r.fuente) || {}).vi || 0) / antTot * 100})).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
      if (cambios[0] && Math.abs(cambios[0].d) >= 3) fr.push(`El cambio más grande frente al período anterior: ${nombreFuente(cambios[0].r.fuente)} ${cambios[0].d > 0 ? 'ganó' : 'perdió'} ${fmt('d1', Math.abs(cambios[0].d))} puntos de participación.`);
    }
    lista(c2, fr);
    principal.push(fr[0]);
    const c3 = tarjeta(s, 'Detalle por fuente');
    const cols = [{t: 'Fuente'}, {t: 'Qué es', cls: 'sc-muted sc-wrap'}, {t: 'Vistas int.', num: 1}, {t: '% vistas', num: 1}, {t: '% horas', num: 1}, {t: 'Vista media', num: 1}, {t: 'CTR', num: 1}];
    if (antMap) cols.push({t: 'Vistas vs. anterior', num: 1});
    tabla(c3, cols, filas.map((r) => {
      const fila = [nombreFuente(r.fuente), infoFuente(r.fuente) ? infoFuente(r.fuente)[1] : '', fmt('int', r.vi), fmt('pct', r.vi / vi * 100), fmt('pct', (r.horas || 0) / horas * 100), SC.mmss(r.vm), r.ctr != null && r.impresiones ? fmt('pct2', r.ctr) : '—'];
      if (antMap) { const d = delta(r.vi, (antMap.get(r.fuente) || {}).vi); fila.push(d ? {v: (d.p > 0 ? '+' : '') + fmt('d1', d.p) + ' %', cls: d.p > 0 ? 'sc-sube' : 'sc-baja'} : '—'); }
      return fila;
    }));
    nota(c3, 'El CTR solo existe donde hay miniatura para tocar: en el Feed de Shorts el video arranca solo, y en las externas el clic ocurre fuera de YouTube.');
    // Evolución de las principales vías
    const gr = M.serieGrafico(lote);
    if (gr && gr.filas.length) {
      const por = d3.groups(gr.filas, (r) => r.clave).sort((a, b) => d3.sum(b[1], (r) => r.valor) - d3.sum(a[1], (r) => r.valor)).slice(0, 4);
      const series = por.map(([k, fs]) => ({nombre: nombreFuente(k), puntos: agruparSerie(fs).puntos}));
      if (series[0] && series[0].puntos.length > 2) {
        const c4 = tarjeta(s, 'Evolución de las principales vías');
        leyenda(c4, series.map((x) => x.nombre));
        grafico(c4, (caja) => Graficos.lineas(caja, series, {pico: false, aria: 'Evolución por fuente de tráfico'}), 250);
      }
    }
  }

  // ---------------------------------------------------------------- Audiencia
  function audiencia(raiz, amb, principal) {
    const dims = ['geo', 'ciudad', 'edad', 'genero', 'dispositivo'].filter((d) => M.actual(amb, d));
    if (!dims.length) return;
    const s = modulo(raiz, 'Quién mira', 'audiencia-' + amb.slug);
    const g = grilla(s);
    // Total de vistas interesadas del mismo período, para pasar porcentajes a cantidades
    const totalVi = (periodo) => {
      for (const d of ['contenido', 'formato', 'fuente', 'dispositivo', 'geo']) {
        const l = (amb.porDim[d] || []).find((x) => M.mismoPeriodo(x.periodo, periodo));
        const t = l && M.tabla(l).total;
        if (t && num(t['Vistas interesadas']) != null) return num(t['Vistas interesadas']);
      }
      return null;
    };
    for (const d of dims) {
      const lote = M.actual(amb, d);
      const t = M.tabla(lote);
      let filas = t.filas.map((r) => ({nombre: r[t.columna], ...M.metricas(r)}));
      if (d === 'geo' || d === 'ciudad') {
        filas = filas.filter((r) => r.vi > 0).sort((a, b) => b.vi - a.vi).slice(0, 10);
        if (!filas.length) continue;
        const tot = M.tabla(lote).total ? num(M.tabla(lote).total['Vistas interesadas']) : d3.sum(filas, (r) => r.vi);
        const c = tarjeta(g, d === 'geo' ? 'Países' : 'Ciudades', 'Los principales, según vistas interesadas.');
        grafico(c, (caja) => Graficos.barrasH(caja, filas.map((r) => ({nombre: d === 'geo' ? nombrePais(r.nombre) : r.nombre, valor: r.vi, etiqueta: fmt('pct', r.vi / tot * 100) + ' · ' + fmt('int', r.vi),
          tip: [['Vistas interesadas', fmt('int', r.vi)], ['Horas', fmt('h1', r.horas)], ['Vista media', SC.mmss(r.vm)]]})), {margenValor: 110, aria: 'Vistas por ubicación'}), 200);
        const f0 = `${d === 'geo' ? nombrePais(filas[0].nombre) : filas[0].nombre} concentra el ${fmt('pct', filas[0].vi / tot * 100)} de las vistas interesadas.`;
        lista(c, [f0]);
        principal.push(f0);
      } else if (d === 'edad' || d === 'genero') {
        filas = filas.filter((r) => r.viPct != null);
        if (!filas.length) continue;
        if (d === 'edad') { const ed = (x) => +((String(x).match(/\d+/) || [999])[0]); filas.sort((a, b) => ed(a.nombre) - ed(b.nombre)); }
        const tot = totalVi(lote.periodo);
        const c = tarjeta(g, d === 'edad' ? 'Edad' : 'Género', `Porcentaje de las vistas interesadas${tot ? ' (y su equivalente aproximado en vistas)' : ''}. YouTube solo informa a quienes tienen esos datos en su cuenta.`);
        grafico(c, (caja) => Graficos.barrasH(caja, filas.map((r) => ({nombre: r.nombre, valor: r.viPct, color: d === 'genero' ? Graficos.COL[filas.indexOf(r)] : null,
          etiqueta: fmt('pct', r.viPct) + (tot ? ' · ≈' + fmt('int', r.viPct / 100 * tot) : ''),
          tip: [['% de vistas interesadas', fmt('pct', r.viPct)], ['% de horas', fmt('pct', r.horasPct)], ['Vista media', SC.mmss(r.vm)]]})), {margenValor: 120, aria: 'Audiencia por ' + d}), d === 'edad' ? 230 : 90);
        const mayor = filas.reduce((a, r) => (r.viPct > a.viPct ? r : a), filas[0]);
        const masHoras = filas.reduce((a, r) => ((r.horasPct || 0) > (a.horasPct || 0) ? r : a), filas[0]);
        const fr = [`${d === 'edad' ? 'El grupo de ' + mayor.nombre.toLowerCase() : mayor.nombre === 'Masculino' ? 'El público masculino' : mayor.nombre === 'Femenino' ? 'El público femenino' : mayor.nombre} suma el ${fmt('pct', mayor.viPct)} de las vistas interesadas.`];
        if (masHoras.horasPct != null) {
          if (masHoras !== mayor) fr.push(`En tiempo mirado el que más pesa es ${masHoras.nombre.toLowerCase()}: ${fmt('pct', masHoras.horasPct)} de las horas, con ${SC.mmss(masHoras.vm)} de vista media.`);
          else if (masHoras.horasPct - masHoras.viPct > 5) fr.push(`En tiempo mirado pesa todavía más: ${fmt('pct', masHoras.horasPct)} de las horas, con ${SC.mmss(masHoras.vm)} de vista media.`);
        }
        lista(c, fr);
        principal.push(fr[0]);
      } else if (d === 'dispositivo') {
        filas = filas.filter((r) => r.vi > 0).sort((a, b) => b.vi - a.vi);
        if (!filas.length) continue;
        const tot = d3.sum(filas, (r) => r.vi);
        const c = tarjeta(g, 'Dispositivos', 'Dónde se mira.');
        grafico(c, (caja) => Graficos.barrasH(caja, filas.map((r) => ({nombre: r.nombre, valor: r.vi, etiqueta: fmt('pct', r.vi / tot * 100) + ' · vista media ' + SC.mmss(r.vm),
          tip: [['Vistas interesadas', fmt('int', r.vi)], ['Horas', fmt('h1', r.horas)], ['Vista media', SC.mmss(r.vm)], ['Personas distintas', fmt('int', r.alcance)], ['Personas por vista', r.compania != null ? fmt('d2', r.compania) : '—']]})), {margenValor: 190, aria: 'Vistas por dispositivo'}), 170);
        const fr = [`${filas[0].nombre} trae el ${fmt('pct', filas[0].vi / tot * 100)} de las vistas interesadas, con ${SC.mmss(filas[0].vm)} de vista media.`];
        const largo = filas.filter((r) => r.vi / tot >= 0.05).sort((a, b) => (b.vm || 0) - (a.vm || 0))[0];
        if (largo && largo !== filas[0]) fr.push(`Donde más se quedan es en ${largo.nombre.toLowerCase()}: ${SC.mmss(largo.vm)} de vista media.`);
        const grupo = filas.filter((r) => r.compania > 1.1).sort((a, b) => b.compania - a.compania)[0];
        if (grupo) fr.push(`En ${grupo.nombre === 'TV' ? 'la TV' : grupo.nombre.toLowerCase()} se mira acompañado: ${fmt('d2', grupo.compania)} personas por vista.`);
        lista(c, fr);
        principal.push(fr[0]);
      }
    }
  }

  // Cualquier otra tabla de YouTube (sistema operativo, idioma, estado de suscripción…)
  function otraTabla(raiz, amb, dim) {
    const lote = M.actual(amb, dim);
    const t = M.tabla(lote);
    const metrica = t.columnas.find((c) => c === 'Vistas interesadas') || t.columnas.find((c) => t.filas.some((r) => num(r[c]) != null) && c !== t.columna);
    if (!metrica) return;
    const filas = t.filas.map((r) => ({nombre: r[t.columna], valor: num(r[metrica])})).filter((r) => r.valor != null).sort((a, b) => b.valor - a.valor).slice(0, 12);
    if (!filas.length) return;
    const s = modulo(raiz, lote.etiqueta, 'otra-' + SC.slug(dim) + '-' + amb.slug);
    const c = tarjeta(s, `${metrica} por ${lote.etiqueta.toLowerCase()}`, 'Tabla de YouTube sin análisis específico: se muestran los valores principales.');
    grafico(c, (caja) => Graficos.barrasH(caja, filas, {fmt: /%/.test(metrica) ? 'pct' : 'int', nombreValor: metrica}), 200);
  }

  // ---------------------------------------------------------------- Comparativo de programas
  function datosComparativo(modelo) {
    const progs = modelo.ambitos.filter((a) => !a.esCanal && (a.porDim.contenido || []).length);
    const porPeriodo = d3.groups(progs.flatMap((a) => a.porDim.contenido.map((l) => ({a, l}))), (x) => M.clavePeriodo(x.l.periodo));
    porPeriodo.sort((x, y) => y[1].length - x[1].length || y[0].localeCompare(x[0]));
    if (!porPeriodo.length || porPeriodo[0][1].length < 2) return null;
    const items = porPeriodo[0][1];
    const periodo = items[0].l.periodo;
    const filas = items.map(({a, l}) => {
      const {videos, cruce} = M.videosConComunidad(modelo, a, l);
      const total = M.metricas(M.tabla(l).total) || {};
      const activos = videos.filter((v) => v.activo);
      const pub = activos.filter((v) => v.formato === 'Largo' && v.publicado && v.publicado >= periodo.desde && v.publicado <= periodo.hasta);
      const n = pub.length;
      const vivos = pub.filter((v) => v.chat != null || v.reacciones != null);
      const s = (xs, k) => d3.sum(xs, (v) => v[k] || 0);
      const aire = s(vivos, 'horasAire');
      const viPub = s(pub, 'vi');
      return {
        amb: a, nombre: a.nombre, vivo: a.conf ? a.conf.tipo === 'vivo' : false, cruce,
        vi: total.vi, horas: total.horas, subs: total.subs, impresiones: total.impresiones, ctr: total.ctr,
        activos: activos.length, publicados: n,
        viEp: n ? viPub / n : null, horasEp: n ? s(pub, 'horas') / n : null,
        vm: M.ponderado(pub.length ? pub : activos, 'vm', 'vi'),
        subs100: total.vi ? (total.subs || 0) / total.vi * 100 : null,
        chatEp: vivos.length ? s(vivos, 'chat') / vivos.length : null,
        chatHora: aire ? s(vivos, 'chat') / aire : null,
        reacEp: vivos.length ? s(vivos, 'reacciones') / vivos.length : null,
        recEp: vivos.length && M.hay(vivos, 'recordatorios') ? s(vivos, 'recordatorios') / vivos.length : null,
        inter100: vivos.length && viPub ? (s(vivos, 'chat') + s(vivos, 'reacciones') + s(vivos, 'likes') + s(vivos, 'comentarios')) / s(vivos, 'vi') * 100 : null,
        pub,
      };
    });
    return {periodo, filas};
  }

  function comparativo(raiz, modelo) {
    const d = datosComparativo(modelo);
    if (!d) return false;
    const {periodo, filas} = d;
    const C = window.CONFIG;
    const head = el('header', 'sc-head');
    head.append(el('p', 'sc-kicker', `${C.canal} · YouTube · ${SC.periodo(periodo)}`), el('h1', 'sc-h1', 'Comparativo de programas'),
      el('p', 'sc-lede', `${filas.length} programas con su exportación de Contenido para estas fechas. Para comparar programas de distinto tamaño se usan promedios por emisión y tasas.`));
    raiz.append(head);
    const vivos = filas.filter((r) => r.vivo);
    const niv = {};
    for (const k of ['vi', 'viEp', 'horasEp', 'vm', 'subs100', 'ctr', 'chatEp', 'chatHora', 'reacEp', 'recEp', 'inter100']) niv[k] = SC.niveles(vivos, k, 'extremos');
    const k = Math.max(1, Math.round(vivos.length * 2 / 7));
    const ley = tarjeta(raiz, 'Cómo leer los colores');
    const pills = el('div', 'sp-legend');
    for (const [c, t] of [['alto', 'Alto'], ['medio', 'Medio'], ['bajo', 'Bajo']]) pills.append(el('span', 'sp-pill lvl-' + c, t));
    ley.append(pills, el('p', 'sc-what', `Cada programa en vivo se compara con los demás: los ${k} mejores en cada métrica en verde, los ${k} últimos en rojo y el resto en amarillo. Los formatos complementarios van en gris. Con menos de 3 programas no se colorea.`));

    const s = modulo(raiz, 'Rendimiento', 'comp-rend');
    s.append(el('p', 'sc-what', `«Por emisión» usa solo las emisiones publicadas dentro del período. «Vistas int. del período» incluye también episodios viejos que siguieron sumando vistas.`));
    const g = el('div', 'sc-four');
    s.append(g);
    for (const [key, titulo, f, extra] of [['viEp', 'Vistas interesadas por emisión', 'd1'], ['horasEp', 'Horas vistas por emisión', 'd1'], ['subs100', 'Suscriptores cada 100 vistas int.', 'd2'], ['ctr', 'CTR de miniaturas', 'pct2']]) {
      const datos = filas.filter((r) => r[key] != null).sort((a, b) => b[key] - a[key]);
      if (!datos.length) continue;
      const c = tarjeta(g, titulo);
      grafico(c, (caja) => Graficos.barrasH(caja, datos.map((r) => ({nombre: r.nombre, valor: r[key], nivel: r.vivo ? (niv[key].get(r) || undefined) : null})), {fmt: f, nombreValor: titulo}), 300);
    }
    const c = tarjeta(s, 'Tabla comparativa');
    tabla(c, [{t: 'Programa'}, {t: 'Emisiones publicadas', num: 1}, {t: 'Vistas int. del período', num: 1}, {t: 'Vistas int./em.', num: 1}, {t: 'Horas/em.', num: 1}, {t: 'Vista media', num: 1}, {t: 'Subs/100', num: 1}, {t: 'CTR', num: 1}],
      filas.map((r) => [r.nombre, fmt('int', r.publicados), {v: fmt('int', r.vi), cls: lv(niv.vi, r)}, {v: fmt('d1', r.viEp), cls: lv(niv.viEp, r)}, {v: fmt('d1', r.horasEp), cls: lv(niv.horasEp, r)},
        {v: SC.mmss(r.vm), cls: lv(niv.vm, r)}, {v: fmt('d2', r.subs100), cls: lv(niv.subs100, r)}, {v: fmt('pct2', r.ctr), cls: lv(niv.ctr, r)}]));
    const lider = (key, dir = 1) => vivos.filter((r) => r[key] != null).sort((a, b) => dir * (b[key] - a[key]))[0];
    const fr = [];
    const l1 = lider('viEp'), l2 = lider('subs100'), l3 = lider('vm'), l4 = lider('ctr', -1);
    if (l1) fr.push(`${l1.nombre} lidera en alcance: ${fmt('d1', l1.viEp)} vistas interesadas por emisión.`);
    if (l2) fr.push(`${l2.nombre} es el que mejor convierte: ${fmt('d2', l2.subs100)} suscriptores cada 100 vistas interesadas.`);
    if (l3) fr.push(`${l3.nombre} retiene más tiempo: ${SC.mmss(l3.vm)} de vista media.`);
    if (l4 && l4 !== l1) fr.push(`${l4.nombre} tiene el CTR más bajo (${fmt('pct2', l4.ctr)}): ahí conviene revisar miniaturas y títulos.`);
    lista(c, fr);
    const pocos = filas.filter((r) => r.publicados > 0 && r.publicados < 3).map((r) => `${r.nombre} (${r.publicados})`);
    if (pocos.length) nota(c, `Con pocas emisiones los promedios cambian mucho de un período a otro: ${SC.lista(pocos)}.`);

    // Comunidad
    const conCom = filas.filter((r) => r.chatEp != null);
    if (conCom.length >= 2) {
      const s2 = modulo(raiz, 'Comunidad', 'comp-com');
      const c2 = tarjeta(s2, 'Participación en los vivos', 'Emisiones publicadas en el período. Chat, reacciones y comentarios salen del Contenido de todo el canal.');
      tabla(c2, [{t: 'Programa'}, {t: 'Chat/em.', num: 1}, {t: 'Chat/hora', num: 1}, {t: 'Reacc./em.', num: 1}, {t: 'Record./em.', num: 1}, {t: 'Interac./100', num: 1}],
        conCom.map((r) => [r.nombre, {v: fmt('d1', r.chatEp), cls: lv(niv.chatEp, r)}, {v: fmt('int', r.chatHora), cls: lv(niv.chatHora, r)}, {v: fmt('d1', r.reacEp), cls: lv(niv.reacEp, r)},
          {v: fmt('d1', r.recEp), cls: lv(niv.recEp, r)}, {v: fmt('d1', r.inter100), cls: lv(niv.inter100, r)}]));
      nota(c2, 'Interacciones cada 100 vistas: chat + reacciones + me gusta + comentarios por cada 100 vistas interesadas.');
    } else if (!modelo.porId.get(CANAL) || !(modelo.porId.get(CANAL).porDim.contenido || []).some((l) => M.mismoPeriodo(l.periodo, periodo))) {
      nota(raiz, 'Para comparar la comunidad (chat, reacciones, comentarios), subí también Contenido de todo el canal de estas mismas fechas.');
    }

    // Títulos de todos los programas, con índice por programa
    const eps = filas.flatMap((r) => {
      const xs = r.pub.filter((v) => v.impresiones >= 100 && v.ctr != null);
      const med = SC.mediana(xs.map((v) => v.ctr));
      return med ? xs.map((v) => ({...v, indice: v.ctr / med * 100, programa: r.nombre})) : [];
    });
    if (eps.length >= 15) {
      const s3 = modulo(raiz, 'Qué tienen los títulos que funcionan', 'comp-tit');
      const c3 = tarjeta(s3, 'Índice de CTR con y sin cada rasgo', `100 es el CTR mediano de cada programa. ${eps.length} emisiones analizadas. Verde: el rasgo suma 5 puntos o más; rojo: resta 5 o más.`);
      const rasgos = M.RASGOS.map(([key, nombre, , fn]) => {
        const con = eps.filter((v) => fn(v.gancho)), sin = eps.filter((v) => !fn(v.gancho));
        if (con.length < 2 || sin.length < 2) return null;
        const a = SC.mediana(con.map((v) => v.indice)), b = SC.mediana(sin.map((v) => v.indice));
        return {nombre, a, b, n: con.length, nivel: a - b >= 5 ? 'alto' : a - b <= -5 ? 'bajo' : 'medio'};
      }).filter(Boolean);
      grafico(c3, (caja) => Graficos.barrasH(caja, rasgos.map((r) => ({nombre: r.nombre, valor: r.a, nivel: r.nivel, etiqueta: `con: ${fmt('int', r.a)} · sin: ${fmt('int', r.b)} (${r.n})`,
        tip: [['Índice con el rasgo', fmt('int', r.a)], ['Índice sin el rasgo', fmt('int', r.b)], ['Títulos con el rasgo', fmt('int', r.n)]]})), {margenValor: 170, aria: 'Índice de CTR por rasgo del título'}), 300);
      nota(c3, 'Son tendencias: hay pocos títulos por rasgo y cada emisión tiene además su tema e invitado. Conviene probar y volver a medir.');
    }
    return true;
  }

  // ---------------------------------------------------------------- Glosario
  function glosario(raiz) {
    const s = el('section', 'sc-sec');
    const d = el('details', 'sc-details');
    d.append(el('summary', '', 'Glosario: qué mide cada métrica'));
    const dl = el('dl', 'sc-dl');
    for (const [t, x] of [
      ['Vistas interesadas', 'Reproducciones en las que la persona se quedó mirando, superando el abandono inicial. La mejor medida de audiencia real.'],
      ['Impresiones y CTR', 'Impresiones: veces que YouTube mostró la miniatura. CTR: de cada 100 impresiones, cuántas terminaron en clic. Al agrupar se pondera por impresiones.'],
      ['Horas de reproducción', 'Tiempo total mirado. Es lo que más pesa para que YouTube recomiende.'],
      ['Duración media de vista y % visto', 'Cuánto se queda cada vista y qué parte del video representa. Conviene comparar entre contenidos de duración parecida.'],
      ['Suscriptores netos', 'Altas menos bajas atribuidas a cada video.'],
      ['Chat por hora al aire', 'Mensajes del chat en vivo divididos por las horas de transmisión.'],
      ['Personas distintas (alcance único)', 'Cuántas personas vieron algo, sin contar dos veces a la misma.'],
      ['Personas por vista (visualización en compañía)', 'Estimación de YouTube de cuántas personas miran juntas cada vista. Más de 1 significa que se mira en grupo.'],
      ['Colores', 'Verde, amarillo y rojo comparan contra el resto (otras emisiones del programa u otros programas): no son valores buenos o malos en términos absolutos.'],
    ]) dl.append(el('dt', '', t), el('dd', '', x));
    d.append(dl);
    s.append(d);
    raiz.append(s);
  }

  // ---------------------------------------------------------------- Entrada
  function mostrar(app, modelo, ruta) {
    pendientes = [];
    const raiz = el('div', 'sc');
    raiz.lang = 'es';
    if (ruta === 'comparativo') {
      if (!comparativo(raiz, modelo)) raiz.append(el('p', 'sc-empty', 'Para el comparativo hace falta el Contenido de dos o más programas del mismo período.'));
    } else if (ruta === 'todo') {
      modelo.ambitos.forEach((a, i) => { const sub = el('div', 'sc ap-bloque' + (i ? ' ap-salto' : '')); pagina(sub, modelo, a); raiz.append(sub); });
      const sub = el('div', 'sc ap-bloque ap-salto');
      if (comparativo(sub, modelo)) raiz.append(sub);
    } else {
      const amb = modelo.ambitos.find((a) => a.slug === ruta) || modelo.ambitos[0];
      if (amb) pagina(raiz, modelo, amb);
    }
    glosario(raiz);
    app.replaceChildren(raiz);
    for (const f of pendientes) { try { f(); } catch (e) { console.error(e); } }
  }

  return {mostrar, datosComparativo};
})();
