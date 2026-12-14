// Gráficos (d3). Cada función recibe una caja vacía ya insertada en la página y la llena.
// Todos tienen tooltip y se adaptan al ancho de la caja.
window.Graficos = (() => {
  const {fmt} = SC;
  const LVL = {alto: 'var(--color-ok)', medio: 'var(--color-warn)', bajo: 'var(--color-bad)'};
  const COL = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'];
  const ancho = (caja, min = 260) => Math.max(min, caja.clientWidth || 600);

  function ejeY(svg, y, m, w, fmtV) {
    svg.append('g').attr('class', 'sc-grid').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(4).tickSize(-(w - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
    svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(4).tickFormat(fmtV || ((v) => fmt('short', v))).tickSize(0).tickPadding(8)).call((g) => g.select('.domain').remove());
  }

  // Barras horizontales: filas [{nombre, valor, nivel?, color?, tip?: [[k, v]]}]
  function barrasH(caja, filas, o = {}) {
    const w = ancho(caja), bh = 14, rowH = 16 + bh + 10;
    const max = d3.max(filas, (r) => r.valor) || 1;
    const x = d3.scaleLinear([0, max], [0, w - (o.margenValor || 70)]);
    const svg = d3.create('svg').attr('width', w).attr('height', filas.length * rowH).attr('role', 'img').attr('aria-label', o.aria || '');
    const g = svg.selectAll('g').data(filas).join('g').attr('transform', (r, i) => `translate(0,${i * rowH})`);
    const lab = g.append('text').attr('class', (r) => 'sc-bar-label' + (r.destacado ? ' is-sel' : '')).attr('y', 12).text((r) => r.nombre);
    g.append('rect').attr('y', 16).attr('height', bh).attr('rx', 2).attr('width', (r) => Math.max(1, x(Math.max(0, r.valor))))
      .style('fill', (r) => r.color || (r.nivel ? LVL[r.nivel] : r.nivel === null ? 'var(--cds-chart-muted)' : COL[o.color || 0]));
    g.append('text').attr('class', 'sc-bar-val').attr('x', (r) => x(Math.max(0, r.valor)) + 6).attr('y', 16 + bh / 2).attr('dy', '0.35em').text((r) => r.etiqueta || fmt(o.fmt || 'int', r.valor));
    g.append('rect').attr('width', w).attr('height', rowH - 2).attr('fill', 'transparent');
    caja.replaceChildren(svg.node());
    recortar(lab, w - 4);
    const tt = SC.tip(caja);
    g.on('pointermove', (ev, r) => tt.show(ev, r.nombre, r.tip || [[o.nombreValor || 'Valor', r.etiqueta || fmt(o.fmt || 'int', r.valor)]])).on('pointerleave', () => tt.hide());
  }

  // Dos barras por fila (por ejemplo, % de vistas y % de horas): filas [{nombre, a, b, tip}]
  function barrasPares(caja, filas, o = {}) {
    const w = ancho(caja), bh = 12, rowH = 18 + bh * 2 + 2 + 14;
    const max = d3.max(filas, (r) => Math.max(r.a || 0, r.b || 0)) || 1;
    const x = d3.scaleLinear([0, max], [0, w - 60]);
    const svg = d3.create('svg').attr('width', w).attr('height', filas.length * rowH).attr('role', 'img').attr('aria-label', o.aria || '');
    const g = svg.selectAll('g').data(filas).join('g').attr('transform', (r, i) => `translate(0,${i * rowH})`);
    g.append('text').attr('class', 'sc-bar-label').attr('y', 13).text((r) => r.nombre);
    for (const [k, c, dy] of [['a', 0, 18], ['b', 1, 18 + bh + 2]]) {
      g.append('rect').attr('y', dy).attr('height', bh).attr('rx', 2).attr('width', (r) => Math.max(1, x(r[k] || 0))).style('fill', COL[c]);
      g.append('text').attr('class', 'sc-bar-val').attr('x', (r) => x(r[k] || 0) + 6).attr('y', dy + bh / 2).attr('dy', '0.35em').text((r) => fmt(o.fmt || 'pct', r[k]));
    }
    g.append('rect').attr('width', w).attr('height', rowH - 4).attr('fill', 'transparent');
    caja.replaceChildren(svg.node());
    const tt = SC.tip(caja);
    g.on('pointermove', (ev, r) => tt.show(ev, r.nombre, r.tip || [])).on('pointerleave', () => tt.hide());
  }

  // Barras apiladas al 100 %: filas [{nombre, partes: [{nombre, valor}]}]
  function barras100(caja, filas, nombres) {
    const wrap = SC.el('div', 'sc-mix');
    let tt = null;
    for (const r of filas) {
      const tot = d3.sum(r.partes, (p) => p.valor || 0);
      if (!tot) continue;
      const row = SC.el('div', 'sc-mix-row');
      const bar = SC.el('div', 'sc-mix-bar');
      r.partes.forEach((p, i) => {
        const v = (p.valor || 0) / tot * 100;
        if (!v) return;
        const seg = SC.el('div', 'sc-mix-seg', v >= 9 ? fmt('pct', v) : '');
        seg.style.width = v + '%';
        seg.style.background = COL[nombres.indexOf(p.nombre) % COL.length];
        seg.addEventListener('pointermove', (ev) => tt && tt.show(ev, r.nombre + ' · ' + p.nombre, [['Parte del total', fmt('pct', v)], ['Valor', fmt(r.fmt || 'int', p.valor)]]));
        seg.addEventListener('pointerleave', () => tt && tt.hide());
        bar.append(seg);
      });
      row.append(SC.el('div', 'sc-mix-l', r.nombre), bar);
      wrap.append(row);
    }
    caja.replaceChildren(wrap);
    tt = SC.tip(caja);
  }

  // Líneas en el tiempo: series [{nombre, puntos: [{d: Date, valor}], punteada?}]
  function lineas(caja, series, o = {}) {
    const w = ancho(caja, 280), h = o.alto || 250;
    const m = {t: 24, r: 16, b: 28, l: 48};
    const todos = series.flatMap((s) => s.puntos);
    if (!todos.length) return;
    const x = d3.scaleUtc(d3.extent(series[0].puntos, (p) => p.d), [m.l, w - m.r]);
    const y = d3.scaleLinear([0, (d3.max(todos, (p) => p.valor) || 1) * 1.12], [h - m.b, m.t]).nice();
    const svg = d3.create('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', o.aria || '');
    ejeY(svg, y, m, w);
    const diasT = (x.domain()[1] - x.domain()[0]) / 86400000;
    const fmtX = diasT > 120 ? (d) => SC.MESES[d.getUTCMonth()] : (d) => d.getUTCDate() + ' ' + SC.MESES[d.getUTCMonth()];
    svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(w < 520 ? 4 : 7).tickFormat(fmtX).tickSizeOuter(0));
    series.forEach((s, i) => {
      const color = s.color || COL[i % COL.length];
      if (i === 0 && series.length === 1) svg.append('path').datum(s.puntos).style('fill', color).attr('opacity', 0.1).attr('d', d3.area().x((p) => x(p.d)).y0(h - m.b).y1((p) => y(p.valor)));
      svg.append('path').datum(s.puntos).attr('fill', 'none').style('stroke', color).attr('stroke-width', s.punteada ? 1.5 : 2).attr('stroke-dasharray', s.punteada ? '4 3' : null)
        .attr('d', d3.line().x((p) => x(p.d)).y((p) => y(p.valor)));
    });
    const base = series[0].puntos;
    const max = base.reduce((a, p) => (p.valor > a.valor ? p : a), base[0]);
    if (o.pico !== false && max) {
      svg.append('circle').attr('cx', x(max.d)).attr('cy', y(max.valor)).attr('r', 4).style('fill', series[0].color || COL[0]);
      const lbl = svg.append('text').attr('class', 'sc-annot').attr('y', y(max.valor) - 10).text('Pico: ' + fmt('int', max.valor) + ' (' + SC.fechaCorta(max.d.toISOString()) + ')');
      caja.replaceChildren(svg.node());
      const tl = lbl.node().getComputedTextLength();
      lbl.attr('x', Math.min(Math.max(m.l, x(max.d) - tl / 2), w - m.r - tl));
    }
    const dot = svg.append('circle').attr('r', 4).style('fill', 'var(--color-fg)').attr('opacity', 0);
    const overlay = svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', w - m.l - m.r).attr('height', h - m.t - m.b).attr('fill', 'transparent');
    caja.replaceChildren(svg.node());
    const tt = SC.tip(caja);
    const bis = d3.bisector((p) => p.d).center;
    overlay.on('pointermove', (ev) => {
      const i = bis(base, x.invert(d3.pointer(ev)[0]));
      const p = base[i];
      dot.attr('cx', x(p.d)).attr('cy', y(p.valor)).attr('opacity', 1);
      tt.show(ev, (o.paso ? o.paso + ' del ' : '') + SC.fecha(p.d.toISOString()), series.map((s) => [s.nombre, fmt('int', (s.puntos[i] || {}).valor)]));
    }).on('pointerleave', () => { dot.attr('opacity', 0); tt.hide(); });
  }

  // Columnas por emisión con color de nivel y línea de promedio: filas [{clave, etiqueta, valor, nivel, tip}]
  function columnas(caja, filas, o = {}) {
    const w = ancho(caja, 280), h = o.alto || 250;
    const m = {t: 22, r: 8, b: 30, l: 44};
    const x = d3.scaleBand(filas.map((r) => r.clave), [m.l, w - m.r]).padding(0.18);
    const y = d3.scaleLinear([0, (d3.max(filas, (r) => r.valor) || 1) * 1.12], [h - m.b, m.t]).nice();
    const svg = d3.create('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', o.aria || '');
    ejeY(svg, y, m, w);
    const cada = Math.ceil(30 / Math.max(1, x.step()));
    svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(0,${h - m.b})`)
      .call(d3.axisBottom(x).tickSize(0).tickPadding(8).tickFormat((k, i) => (i % cada === 0 ? filas[i].etiqueta : ''))).call((g) => g.select('.domain').remove());
    const g = svg.append('g').selectAll('g').data(filas).join('g');
    g.append('rect').attr('x', (r) => x(r.clave)).attr('width', x.bandwidth()).attr('y', (r) => y(r.valor)).attr('height', (r) => y(0) - y(r.valor)).attr('rx', 2)
      .style('fill', (r) => (r.nivel ? LVL[r.nivel] : COL[0]));
    const media = d3.mean(filas, (r) => r.valor);
    if (filas.length > 2) {
      svg.append('line').attr('class', 'sc-ref').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(media)).attr('y2', y(media));
      svg.append('text').attr('class', 'sc-annot').attr('x', w - m.r).attr('y', y(media) - 5).attr('text-anchor', 'end').text('promedio ' + fmt('int', media));
    }
    g.append('rect').attr('x', (r) => x(r.clave) - (x.step() - x.bandwidth()) / 2).attr('width', x.step()).attr('y', m.t).attr('height', h - m.t - m.b).attr('fill', 'transparent');
    caja.replaceChildren(svg.node());
    const tt = SC.tip(caja);
    g.on('pointermove', (ev, r) => tt.show(ev, r.titulo || r.etiqueta, r.tip || [])).on('pointerleave', () => tt.hide());
  }

  // Columnas dobles por emisión (chat y reacciones)
  function columnasDobles(caja, filas, nombres, o = {}) {
    const w = ancho(caja, 280), h = o.alto || 250;
    const m = {t: 16, r: 8, b: 30, l: 44};
    const x = d3.scaleBand(filas.map((r) => r.clave), [m.l, w - m.r]).padding(0.16);
    const xi = d3.scaleBand(['a', 'b'], [0, x.bandwidth()]).padding(0.08);
    const y = d3.scaleLinear([0, (d3.max(filas, (r) => Math.max(r.a || 0, r.b || 0)) || 1) * 1.08], [h - m.b, m.t]).nice();
    const svg = d3.create('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', o.aria || '');
    ejeY(svg, y, m, w);
    const cada = Math.ceil(30 / Math.max(1, x.step()));
    svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(0,${h - m.b})`)
      .call(d3.axisBottom(x).tickSize(0).tickPadding(8).tickFormat((k, i) => (i % cada === 0 ? filas[i].etiqueta : ''))).call((g) => g.select('.domain').remove());
    const g = svg.append('g').selectAll('g').data(filas).join('g').attr('transform', (r) => `translate(${x(r.clave)},0)`);
    g.append('rect').attr('x', xi('a')).attr('width', xi.bandwidth()).attr('y', (r) => y(r.a || 0)).attr('height', (r) => y(0) - y(r.a || 0)).style('fill', COL[0]);
    g.append('rect').attr('x', xi('b')).attr('width', xi.bandwidth()).attr('y', (r) => y(r.b || 0)).attr('height', (r) => y(0) - y(r.b || 0)).style('fill', COL[1]);
    g.append('rect').attr('x', -(x.step() - x.bandwidth()) / 2).attr('width', x.step()).attr('y', m.t).attr('height', h - m.t - m.b).attr('fill', 'transparent');
    caja.replaceChildren(svg.node());
    const tt = SC.tip(caja);
    g.on('pointermove', (ev, r) => tt.show(ev, r.titulo || r.etiqueta, r.tip || [[nombres[0], fmt('int', r.a)], [nombres[1], fmt('int', r.b)]])).on('pointerleave', () => tt.hide());
  }

  // Dispersión impresiones (log) vs. CTR: puntos [{x, y, titulo, tip}]
  function dispersion(caja, puntos, o = {}) {
    const ps = puntos.filter((p) => p.x > 0 && p.y != null);
    if (ps.length < 3) return;
    const w = ancho(caja, 280), h = o.alto || 280;
    const m = {t: 12, r: 12, b: 40, l: 44};
    const x = d3.scaleLog([d3.min(ps, (p) => p.x) * 0.8, d3.max(ps, (p) => p.x) * 1.2], [m.l, w - m.r]);
    const y = d3.scaleLinear([0, (d3.max(ps, (p) => p.y) || 1) * 1.1], [h - m.b, m.t]).nice();
    const svg = d3.create('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', o.aria || '');
    ejeY(svg, y, m, w, (v) => v + ' %');
    const tv = [100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000].filter((v) => v >= x.domain()[0] && v <= x.domain()[1]);
    svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(0,${h - m.b})`).call(d3.axisBottom(x).tickValues(tv).tickFormat((v) => fmt('short', v)).tickSizeOuter(0));
    svg.append('text').attr('class', 'sc-sub-axis').attr('x', w - m.r).attr('y', h - 4).attr('text-anchor', 'end').text('impresiones →');
    svg.append('g').selectAll('circle').data(ps).join('circle').attr('cx', (p) => x(p.x)).attr('cy', (p) => y(p.y)).attr('r', 4.5)
      .style('fill', (p) => (p.nivel ? LVL[p.nivel] : COL[0])).attr('fill-opacity', 0.7);
    const ring = svg.append('circle').attr('r', 7).attr('fill', 'none').style('stroke', 'var(--color-fg)').attr('stroke-width', 1.5).attr('opacity', 0);
    const overlay = svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', w - m.l - m.r).attr('height', h - m.t - m.b).attr('fill', 'transparent');
    caja.replaceChildren(svg.node());
    const tt = SC.tip(caja);
    const del = d3.Delaunay.from(ps, (p) => x(p.x), (p) => y(p.y));
    overlay.on('pointermove', (ev) => {
      const [px, py] = d3.pointer(ev);
      const p = ps[del.find(px, py)];
      ring.attr('cx', x(p.x)).attr('cy', y(p.y)).attr('opacity', 1);
      tt.show(ev, p.titulo, p.tip || []);
    }).on('pointerleave', () => { ring.attr('opacity', 0); tt.hide(); });
  }

  // Recorta etiquetas que no entran
  function recortar(sel, max) {
    sel.each(function () {
      const t = d3.select(this);
      let s = t.text();
      while (this.getComputedTextLength && this.getComputedTextLength() > max && s.length > 8) { s = s.slice(0, -2); t.text(s.trimEnd() + '…'); }
    });
  }

  return {barrasH, barrasPares, barras100, lineas, columnas, columnasDobles, dispersion, LVL, COL};
})();
