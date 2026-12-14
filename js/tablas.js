// Vista genérica: muestra cualquier CSV cargado, sea cual sea su contenido.
window.Tablas = (() => {
  const el = (tag, cls, texto) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texto != null) e.textContent = texto; return e; };

  // Separador según la primera línea: coma (YouTube), punto y coma o tabulación (si pasó por Excel)
  function separador(texto) {
    const linea = String(texto).split(/\r?\n/)[0].replace(/"[^"]*"/g, '');
    return [',', ';', '\t'].sort((a, b) => linea.split(b).length - linea.split(a).length)[0];
  }

  function numero(v, sep) {
    let s = String(v).trim();
    if (/^\d+(:\d\d){1,2}$/.test(s)) return s.split(':').reduce((a, x) => a * 60 + Number(x), 0);
    if (sep === ';') s = s.replace(/\./g, '').replace(',', '.');
    return s !== '' && isFinite(Number(s)) ? Number(s) : null;
  }

  function analizar(texto) {
    const sep = separador(texto);
    const filas = Lectura.parseCSV(texto, sep) || [];
    const columnas = Object.keys(filas[0] || {});
    const total = (f) => String(f[columnas[0]]).trim() === 'Total';
    const datos = filas.filter((f) => !total(f));
    const metricas = columnas.filter((c) => {
      const llenos = datos.map((f) => f[c]).filter((v) => v !== '');
      return llenos.length && llenos.filter((v) => numero(v, sep) != null).length / llenos.length > 0.8;
    });
    const fecha = columnas.find((c) => /^(fecha|date)$/i.test(c));
    const textos = columnas.filter((c) => !metricas.includes(c) && c !== fecha);
    const etiqueta = textos.find((c) => /t[ií]tulo|title/i.test(c)) || textos[0] || columnas[0];
    return {sep, columnas, datos, metricas, fecha, etiqueta};
  }

  // Los porcentajes, promedios y duraciones se promedian; el resto se suma
  const esPromedio = (c, filas) => /%|promedio|average|ctr/i.test(c) || filas.some((f) => String(f[c]).includes(':'));
  const formato = (c, filas) => (v) => (filas.some((f) => String(f[c]).includes(':')) ? SC.mmss(v) : SC.fmt(Number.isInteger(v) ? 'int' : 'd2', v));

  function agrupar(t, clave, metrica) {
    const grupos = d3.rollups(t.datos.filter((f) => numero(f[metrica], t.sep) != null),
      (fs) => (esPromedio(metrica, t.datos) ? d3.mean : d3.sum)(fs, (f) => numero(f[metrica], t.sep)), (f) => f[clave]);
    return grupos.map(([nombre, valor]) => ({nombre, valor}));
  }

  function barras(caja, filas, fmt) {
    const w = Math.max(280, caja.clientWidth), rowH = 40;
    const max = d3.max(filas, (r) => r.valor) || 1;
    const x = d3.scaleLinear([0, max], [0, w - 90]);
    const svg = d3.create('svg').attr('width', w).attr('height', filas.length * rowH);
    const g = svg.selectAll('g').data(filas).join('g').attr('transform', (r, i) => `translate(0,${i * rowH})`);
    const largo = Math.floor(w / 7);
    g.append('text').attr('class', 'sc-bar-label').attr('y', 12).text((r) => (r.nombre.length > largo ? r.nombre.slice(0, largo) + '…' : r.nombre));
    g.append('rect').attr('y', 17).attr('height', 14).attr('rx', 2).attr('width', (r) => Math.max(1, x(Math.max(0, r.valor)))).style('fill', 'var(--chart-1)');
    g.append('text').attr('class', 'sc-bar-val').attr('x', (r) => x(Math.max(0, r.valor)) + 6).attr('y', 28).text((r) => fmt(r.valor));
    caja.replaceChildren(svg.node());
  }

  function linea(caja, puntos, fmt) {
    const w = Math.max(280, caja.clientWidth), h = 260, m = {t: 12, r: 12, b: 28, l: 60};
    const x = d3.scaleUtc(d3.extent(puntos, (p) => p.d), [m.l, w - m.r]);
    const y = d3.scaleLinear([Math.min(0, d3.min(puntos, (p) => p.valor)), d3.max(puntos, (p) => p.valor) || 1], [h - m.b, m.t]).nice();
    const svg = d3.create('svg').attr('width', w).attr('height', h);
    svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(fmt));
    svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(0,${h - m.b})`)
      .call(d3.axisBottom(x).ticks(d3.utcDay.count(...x.domain()) < 12 ? d3.utcDay.every(1) : w < 520 ? 4 : 8).tickFormat((d) => d.getUTCDate() + '/' + (d.getUTCMonth() + 1) + '/' + String(d.getUTCFullYear()).slice(2)));
    svg.append('path').datum(puntos).attr('fill', 'none').style('stroke', 'var(--chart-1)').attr('stroke-width', 2)
      .attr('d', d3.line().x((p) => x(p.d)).y((p) => y(p.valor)));
    caja.replaceChildren(svg.node());
  }

  function tarjeta(archivo) {
    const t = analizar(archivo.texto);
    const card = el('div', 'sc-card');
    card.append(el('h2', 'sc-h3', archivo.ruta));
    if (!t.datos.length) { card.append(el('p', 'sc-empty', 'El archivo no tiene filas de datos.')); return {card, dibujar: () => {}}; }
    card.append(el('p', 'sc-what', `${SC.fmt('int', t.datos.length)} filas y ${t.columnas.length} columnas.`));
    const select = el('select', 'dash-select');
    for (const c of t.metricas) select.add(new Option(c, c));
    const preferida = t.metricas.find((c) => /vistas interesadas/i.test(c)) || t.metricas.find((c) => /vistas|views/i.test(c));
    if (preferida) select.value = preferida;
    const nota = el('p', 'sc-note');
    const caja = el('div', 'sc-chart');
    if (t.metricas.length) card.append(select, caja, nota);

    const tabla = el('table', 'sc-table');
    const cab = tabla.createTHead().insertRow();
    for (const c of t.columnas) cab.append(el('th', '', c));
    const cuerpo = tabla.createTBody();
    for (const f of t.datos.slice(0, 100)) {
      const tr = cuerpo.insertRow();
      for (const c of t.columnas) tr.append(el('td', '', f[c]));
    }
    const marco = el('div', 'sc-table-wrap sc-table-tall sp-mt');
    marco.append(tabla);
    card.append(marco);
    if (t.datos.length > 100) card.append(el('p', 'sc-note', 'La tabla muestra las primeras 100 filas; el gráfico usa todas.'));

    function dibujar() {
      const c = select.value;
      if (!c) return;
      const fmt = formato(c, t.datos);
      const como = esPromedio(c, t.datos) ? 'promedio' : 'suma';
      if (t.fecha) {
        const puntos = agrupar(t, t.fecha, c).map((p) => ({d: new Date(p.nombre), valor: p.valor})).filter((p) => !isNaN(p.d)).sort((a, b) => a.d - b.d);
        if (puntos.length > 1) { nota.textContent = `Evolución por fecha (${como} de cada día).`; linea(caja, puntos, fmt); return; }
      }
      const filas = agrupar(t, t.etiqueta, c).sort((a, b) => b.valor - a.valor).slice(0, 15);
      nota.textContent = `Los ${filas.length} valores más altos por «${t.etiqueta}».`;
      barras(caja, filas, fmt);
    }
    select.addEventListener('change', dibujar);
    return {card, dibujar};
  }

  function mostrar(app, archivos) {
    const raiz = el('div', 'sc');
    const head = el('header', 'sc-head');
    head.append(el('p', 'sc-kicker', window.CONFIG.canal + ' · YouTube'), el('h1', 'sc-h1', 'Tablas cargadas'),
      el('p', 'sc-lede', 'Cada archivo tal como vino, con un gráfico de la métrica que elijas.'));
    raiz.append(head);
    const tarjetas = archivos.map(tarjeta);
    raiz.append(...tarjetas.map((x) => x.card));
    if (!archivos.length) raiz.append(el('p', 'sc-empty', 'Para ver las tablas, volvé a cargar los CSV.'));
    app.replaceChildren(raiz);
    tarjetas.forEach((x) => x.dibujar());
  }

  return {mostrar, barras, linea};
})();
