// Gráficos y tablas de los informes (d3). Cada función dibuja en los elementos con data-draw="nombre".

const LVL = {alto: 'var(--color-ok)', medio: 'var(--color-warn)', bajo: 'var(--color-bad)'};
const LVL_TXT = {alto: 'Alto', medio: 'Medio', bajo: 'Bajo'};


const scLvl = (lv) => (lv ? ' lvl-' + lv : '');

function spWhere(rows, where) {
  const conds = where.split('&').map((c) => c.split('=').map(decodeURIComponent));
  return rows.find((r) => conds.every(([k, v]) => String(r[k]) === v));
}
function spSetLvl(target, lv) {
  target.classList.remove('lvl-alto', 'lvl-medio', 'lvl-bajo');
  if (lv) target.classList.add('lvl-' + lv);
}


// Un número o texto suelto; con data-lvl pinta su tarjeta según el nivel
dash.draw('num', (el) => {
  const d = dash.data(el.dataset.source);
  if (d.status === 'loading') return;
  el.classList.remove('dash-skeleton');
  if (d.status !== 'ok' || !Array.isArray(d.data)) { el.textContent = '—'; return; }
  const row = el.dataset.where ? spWhere(d.data, el.dataset.where) : d.data[Number(el.dataset.row || 0)];
  const v = row ? row[el.dataset.field] : null;
  el.textContent = SC.fmt(el.dataset.fmt || 'int', v);
  if (el.dataset.lvl) spSetLvl(el.closest('.sp-kpi') || el, row ? row[el.dataset.lvl] : null);
});

dash.draw('sel-name', (el) => { el.textContent = dash.params().programa || window.CONFIG.programas[0].nombre; });

// Línea semanal
dash.draw('semanal', (el) => {
  const rows = SC.ready(el, 'semanal');
  if (!rows) return;
  const data = rows.map((r) => ({...r, d: new Date(r.semana + 'T00:00:00Z')}));
  const w = Math.max(280, el.clientWidth), h = 260;
  const m = {t: 24, r: 16, b: 28, l: 48};
  const x = d3.scaleUtc(d3.extent(data, (r) => r.d), [m.l, w - m.r]);
  const y = d3.scaleLinear([0, d3.max(data, (r) => r.vistas_interesadas) * 1.12], [h - m.b, m.t]).nice();
  const svg = d3.create('svg').attr('width', w).attr('height', h).attr('role', 'img')
    .attr('aria-label', 'Línea de vistas interesadas por semana de todo el canal, de enero a diciembre de 2026');
  svg.append('g').attr('class', 'sc-grid').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(4).tickSize(-(w - m.l - m.r)).tickFormat(''))
    .call((g) => g.select('.domain').remove());
  svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(4).tickFormat((v) => SC.fmt('short', v)).tickSize(0).tickPadding(8))
    .call((g) => g.select('.domain').remove());
  svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(0,${h - m.b})`)
    .call(d3.axisBottom(x).ticks(d3.utcMonth.every(w < 520 ? 2 : 1)).tickFormat((d) => SC.MESES[d.getUTCMonth()]).tickSizeOuter(0));
  const color = dash.colors[0];
  svg.append('path').datum(data).style('fill', color).attr('opacity', 0.12)
    .attr('d', d3.area().x((r) => x(r.d)).y0(h - m.b).y1((r) => y(r.vistas_interesadas)));
  svg.append('path').datum(data).attr('fill', 'none').style('stroke', color).attr('stroke-width', 2)
    .attr('d', d3.line().x((r) => x(r.d)).y((r) => y(r.vistas_interesadas)));
  const max = data.reduce((a, r) => (r.vistas_interesadas > a.vistas_interesadas ? r : a), data[0]);
  svg.append('circle').attr('cx', x(max.d)).attr('cy', y(max.vistas_interesadas)).attr('r', 4).style('fill', color);
  const lbl = svg.append('text').attr('class', 'sc-annot').attr('y', y(max.vistas_interesadas) - 10)
    .text('Pico: ' + SC.fmt('int', max.vistas_interesadas) + ' (sem. ' + SC.fechaCorta(max.semana) + ')');
  const dot = svg.append('circle').attr('r', 4).style('fill', color).style('stroke', 'var(--color-bg)').attr('stroke-width', 2).attr('opacity', 0);
  const overlay = svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', w - m.l - m.r).attr('height', h - m.t - m.b).attr('fill', 'transparent');
  el.replaceChildren(svg.node());
  const tl = lbl.node().getComputedTextLength();
  lbl.attr('x', Math.min(Math.max(m.l, x(max.d) - tl / 2), w - m.r - tl));
  const tt = SC.tip(el);
  const bis = d3.bisector((r) => r.d).center;
  overlay.on('pointermove', (ev) => {
    const r = data[bis(data, x.invert(d3.pointer(ev)[0]))];
    dot.attr('cx', x(r.d)).attr('cy', y(r.vistas_interesadas)).attr('opacity', 1);
    const lines = [['Vistas interesadas', SC.fmt('int', r.vistas_interesadas)]];
    if (r.dias < 7) lines.push(['Semana parcial', r.dias + ' días con datos']);
    tt.show(ev, 'Semana del ' + SC.fecha(r.semana), lines);
  }).on('pointerleave', () => { dot.attr('opacity', 0); tt.hide(); });
});

// Línea semanal
dash.draw('semanal', (el) => {
  const rows = SC.ready(el, 'semanal');
  if (!rows) return;
  const data = rows.map((r) => ({...r, d: new Date(r.semana + 'T00:00:00Z')}));
  const w = Math.max(280, el.clientWidth), h = 260;
  const m = {t: 24, r: 16, b: 28, l: 48};
  const x = d3.scaleUtc(d3.extent(data, (r) => r.d), [m.l, w - m.r]);
  const y = d3.scaleLinear([0, d3.max(data, (r) => r.vistas_interesadas) * 1.12], [h - m.b, m.t]).nice();
  const svg = d3.create('svg').attr('width', w).attr('height', h).attr('role', 'img')
    .attr('aria-label', 'Línea de vistas interesadas por semana de todo el canal, de enero a diciembre de 2026');
  svg.append('g').attr('class', 'sc-grid').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(4).tickSize(-(w - m.l - m.r)).tickFormat(''))
    .call((g) => g.select('.domain').remove());
  svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(4).tickFormat((v) => SC.fmt('short', v)).tickSize(0).tickPadding(8))
    .call((g) => g.select('.domain').remove());
  svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(0,${h - m.b})`)
    .call(d3.axisBottom(x).ticks(d3.utcMonth.every(w < 520 ? 2 : 1)).tickFormat((d) => SC.MESES[d.getUTCMonth()]).tickSizeOuter(0));
  const color = dash.colors[0];
  svg.append('path').datum(data).style('fill', color).attr('opacity', 0.12)
    .attr('d', d3.area().x((r) => x(r.d)).y0(h - m.b).y1((r) => y(r.vistas_interesadas)));
  svg.append('path').datum(data).attr('fill', 'none').style('stroke', color).attr('stroke-width', 2)
    .attr('d', d3.line().x((r) => x(r.d)).y((r) => y(r.vistas_interesadas)));
  const max = data.reduce((a, r) => (r.vistas_interesadas > a.vistas_interesadas ? r : a), data[0]);
  svg.append('circle').attr('cx', x(max.d)).attr('cy', y(max.vistas_interesadas)).attr('r', 4).style('fill', color);
  const lbl = svg.append('text').attr('class', 'sc-annot').attr('y', y(max.vistas_interesadas) - 10)
    .text('Pico: ' + SC.fmt('int', max.vistas_interesadas) + ' (sem. ' + SC.fechaCorta(max.semana) + ')');
  const dot = svg.append('circle').attr('r', 4).style('fill', color).style('stroke', 'var(--color-bg)').attr('stroke-width', 2).attr('opacity', 0);
  const overlay = svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', w - m.l - m.r).attr('height', h - m.t - m.b).attr('fill', 'transparent');
  el.replaceChildren(svg.node());
  const tl = lbl.node().getComputedTextLength();
  lbl.attr('x', Math.min(Math.max(m.l, x(max.d) - tl / 2), w - m.r - tl));
  const tt = SC.tip(el);
  const bis = d3.bisector((r) => r.d).center;
  overlay.on('pointermove', (ev) => {
    const r = data[bis(data, x.invert(d3.pointer(ev)[0]))];
    dot.attr('cx', x(r.d)).attr('cy', y(r.vistas_interesadas)).attr('opacity', 1);
    const lines = [['Vistas interesadas', SC.fmt('int', r.vistas_interesadas)]];
    if (r.dias < 7) lines.push(['Semana parcial', r.dias + ' días con datos']);
    tt.show(ev, 'Semana del ' + SC.fecha(r.semana), lines);
  }).on('pointerleave', () => { dot.attr('opacity', 0); tt.hide(); });
});

// Barras apiladas por mes de publicación
dash.draw('mensual', (el) => {
  const rows = SC.ready(el, 'mensual');
  if (!rows) return;
  const w = Math.max(280, el.clientWidth), h = 300;
  const m = {t: 22, r: 8, b: 50, l: 48};
  const x = d3.scaleBand(rows.map((r) => r.mes), [m.l, w - m.r]).padding(0.22);
  const y = d3.scaleLinear([0, d3.max(rows, (r) => r.vistas_interesadas) * 1.1], [h - m.b, m.t]).nice();
  const svg = d3.create('svg').attr('width', w).attr('height', h).attr('role', 'img')
    .attr('aria-label', 'Barras apiladas de vistas interesadas por mes de publicación, separando Shorts y contenidos largos');
  svg.append('g').attr('class', 'sc-grid').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(4).tickSize(-(w - m.l - m.r)).tickFormat(''))
    .call((g) => g.select('.domain').remove());
  svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(4).tickFormat((v) => SC.fmt('short', v)).tickSize(0).tickPadding(8))
    .call((g) => g.select('.domain').remove());
  const ax = svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(0,${h - m.b})`)
    .call(d3.axisBottom(x).tickSize(0).tickPadding(8));
  ax.select('.domain').remove();
  ax.selectAll('.tick').append('text').attr('class', 'sc-sub').attr('y', 36).attr('text-anchor', 'middle')
    .text((mes) => { const r = rows.find((q) => q.mes === mes); return r.piezas + (x.bandwidth() > 34 ? ' pz.' : ''); });
  const g = svg.append('g');
  const bars = g.selectAll('g').data(rows).join('g');
  bars.append('rect').attr('x', (r) => x(r.mes)).attr('width', x.bandwidth())
    .attr('y', (r) => y(r.vi_largo)).attr('height', (r) => y(0) - y(r.vi_largo)).style('fill', dash.colors[0]);
  bars.append('rect').attr('x', (r) => x(r.mes)).attr('width', x.bandwidth())
    .attr('y', (r) => y(r.vi_largo + r.vi_short)).attr('height', (r) => y(r.vi_largo) - y(r.vi_largo + r.vi_short)).style('fill', dash.colors[1]);
  if (x.bandwidth() > 26) {
    bars.append('text').attr('class', 'sc-bar-val').attr('text-anchor', 'middle')
      .attr('x', (r) => x(r.mes) + x.bandwidth() / 2).attr('y', (r) => y(r.vistas_interesadas) - 5)
      .text((r) => SC.fmt('short', r.vistas_interesadas));
  }
  bars.append('rect').attr('x', (r) => x(r.mes) - x.step() * x.paddingInner() / 2).attr('width', x.step())
    .attr('y', m.t).attr('height', h - m.t - m.b).attr('fill', 'transparent').attr('class', 'sc-hit');
  el.replaceChildren(svg.node());
  // Si las etiquetas no entran en el ancho de cada barra, se sacan (el tooltip conserva el dato).
  const room = x.step() - 4;
  const vals = svg.selectAll('.sc-bar-val');
  if (vals.nodes().some((n) => n.getComputedTextLength() > room)) vals.remove();
  const subs = ax.selectAll('.sc-sub');
  if (subs.nodes().some((n) => n.getComputedTextLength() > room)) subs.text((mes) => rows.find((q) => q.mes === mes).piezas);
  if (subs.nodes().some((n) => n.getComputedTextLength() > room)) subs.remove();
  const ticks = ax.selectAll('.tick text:not(.sc-sub)');
  if (ticks.nodes().some((n) => n.getComputedTextLength() > room)) ticks.text((mes) => mes.slice(0, 1));
  const tt = SC.tip(el);
  bars.on('pointermove', (ev, r) => tt.show(ev, r.mes + ' 2026', [
    ['Piezas publicadas', r.piezas + ' (' + r.piezas_short + ' Shorts, ' + r.piezas_largo + ' largos)'],
    ['Vistas int. largos', SC.fmt('int', r.vi_largo)],
    ['Vistas int. Shorts', SC.fmt('int', r.vi_short)],
    ['Horas vistas', SC.fmt('h', r.horas)],
    ['Suscriptores netos', SC.fmt('signed', r.subs_netos)],
  ])).on('pointerleave', () => tt.hide());
});

// Barras 100 % Shorts vs. largos (HTML)
dash.draw('mix', (el) => {
  const rows = SC.ready(el, 'mix');
  if (!rows) return;
  const wrap = document.createElement('div');
  wrap.className = 'sc-mix';
  wrap.setAttribute('role', 'img');
  wrap.setAttribute('aria-label', 'Barras al 100 % con la parte de cada métrica que aportan Shorts y contenidos largos');
  let tt = null;
  for (const r of rows) {
    const row = document.createElement('div');
    row.className = 'sc-mix-row';
    const lab = document.createElement('div');
    lab.className = 'sc-mix-l';
    lab.textContent = r.metrica;
    const bar = document.createElement('div');
    bar.className = 'sc-mix-bar';
    for (const [k, c, label] of [['pct_short', 1, 'Shorts'], ['pct_largo', 0, 'Largos']]) {
      const seg = document.createElement('div');
      seg.className = 'sc-mix-seg';
      seg.style.width = r[k] + '%';
      seg.style.background = dash.colors[c];
      if (r[k] >= 9) seg.textContent = SC.fmt('pct', r[k]);
      seg.addEventListener('pointermove', (ev) => tt && tt.show(ev, r.metrica + ' · ' + label, [
        ['Parte del total', SC.fmt('pct', r[k])],
        ['Valor', SC.fmt('int', k === 'pct_short' ? r.short : r.largo)],
      ]));
      seg.addEventListener('pointerleave', () => tt && tt.hide());
      bar.append(seg);
    }
    row.append(lab, bar);
    wrap.append(row);
  }
  el.replaceChildren(wrap);
  tt = SC.tip(el);
});

// Fuentes: % de vistas interesadas vs. % de horas
dash.draw('fuentes', (el) => {
  const rows = SC.ready(el, 'fuentes_canal');
  if (!rows) return;
  const w = Math.max(280, el.clientWidth);
  const bh = 12, rowH = 18 + bh * 2 + 2 + 14;
  const h = rows.length * rowH;
  const max = d3.max(rows, (r) => Math.max(r.pct_vi, r.pct_horas));
  const x = d3.scaleLinear([0, max], [0, w - 60]);
  const svg = d3.create('svg').attr('width', w).attr('height', h).attr('role', 'img')
    .attr('aria-label', 'Para cada fuente de tráfico, porcentaje de vistas interesadas y porcentaje de horas vistas');
  const g = svg.selectAll('g').data(rows).join('g').attr('transform', (r, i) => `translate(0,${i * rowH})`);
  g.append('text').attr('class', 'sc-bar-label').attr('y', 13).text((r) => r.nombre);
  for (const [k, c, dy] of [['pct_vi', 0, 18], ['pct_horas', 1, 18 + bh + 2]]) {
    g.append('rect').attr('y', dy).attr('height', bh).attr('rx', 2).attr('width', (r) => Math.max(1, x(r[k]))).style('fill', dash.colors[c]);
    g.append('text').attr('class', 'sc-bar-val').attr('x', (r) => x(r[k]) + 6).attr('y', dy + bh / 2).attr('dy', '0.35em').text((r) => SC.fmt('pct', r[k]));
  }
  g.append('rect').attr('width', w).attr('height', rowH - 4).attr('fill', 'transparent');
  el.replaceChildren(svg.node());
  const tt = SC.tip(el);
  g.on('pointermove', (ev, r) => tt.show(ev, r.nombre, [
    ['Vistas interesadas', SC.fmt('int', r.vistas_interesadas) + ' (' + SC.fmt('pct', r.pct_vi) + ')'],
    ['Horas vistas', SC.fmt('h', r.horas) + ' (' + SC.fmt('pct', r.pct_horas) + ')'],
    ['Duración media de vista', SC.mmss(r.vista_media_seg)],
    ['CTR de miniatura', r.ctr == null ? 'no aplica' : SC.fmt('pct2', r.ctr)],
  ])).on('pointerleave', () => tt.hide());
});

const SC_FUENTES_TXT = {
  'Feed de Shorts': 'El carrusel vertical del celular: la gente desliza y le aparece un Short.',
  'Funciones de exploración': 'Recomendaciones de YouTube en la pantalla de inicio y en "Suscripciones".',
  'Externas': 'Links compartidos fuera de YouTube: WhatsApp, Instagram, X, webs.',
  'Búsqueda de YouTube': 'Gente que escribió algo en el buscador y encontró el video.',
  'Canales de usuario': 'Visitas que entraron por la página del canal de SUBE.',
  'Videos sugeridos': 'Recomendaciones al costado o al final de otro video.',
  'Directa o desconocida': 'Link pegado a mano, marcadores o apps que no informan el origen.',
  'Otras funciones de YouTube': 'Otras pantallas de YouTube (historial, "ver más tarde", etc.).',
  'Otras vías': 'Playlists, redirección desde otro vivo, notificaciones, pantallas finales y otras menores.',
};


dash.draw('fuentes_table', (el) => {
  const rows = SC.ready(el, 'fuentes_canal', 'tr');
  if (!rows) return;
  el.replaceChildren(...rows.map((r) => {
    const tr = document.createElement('tr');
    tr.dataset.key = r.fuente;
    SC.cell(tr, r.nombre, 'sc-strong');
    SC.cell(tr, SC_FUENTES_TXT[r.fuente] || '', 'sc-muted sc-wrap');
    SC.cell(tr, SC.fmt('int', r.vistas_interesadas), 'num');
    SC.cell(tr, SC.fmt('pct', r.pct_vi), 'num');
    SC.cell(tr, SC.fmt('int', r.horas), 'num');
    SC.cell(tr, SC.fmt('pct', r.pct_horas), 'num');
    SC.cell(tr, SC.mmss(r.vista_media_seg), 'num');
    SC.cell(tr, r.ctr == null ? '—' : SC.fmt('pct2', r.ctr), 'num');
    return tr;
  }));
});

dash.draw('prog_table', (el) => {
  const rows = SC.ready(el, 'programas', 'tr');
  if (!rows) return;
  el.replaceChildren(...rows.map((r) => {
    const tr = document.createElement('tr');
    tr.dataset.key = r.programa;
    SC.cell(tr, r.programa, 'sc-strong');
    SC.cell(tr, SC.fmt('int', r.episodios), 'num');
    SC.cell(tr, SC.fmt('int', r.vistas_interesadas), 'num');
    SC.cell(tr, SC.fmt('d1', r.vi_prom), 'num' + scLvl(r.nivel_vi_prom));
    SC.cell(tr, SC.fmt('d1', r.vi_mediana), 'num' + scLvl(r.nivel_vi_mediana));
    SC.cell(tr, SC.fmt('d1', r.horas_prom), 'num' + scLvl(r.nivel_horas_prom));
    SC.cell(tr, SC.mmss(r.vista_media_seg), 'num' + scLvl(r.nivel_vista_media_seg));
    SC.cell(tr, SC.fmt('pct', r.pct_reproducido), 'num' + scLvl(r.nivel_pct_reproducido));
    SC.cell(tr, SC.fmt('signed', r.subs_netos), 'num');
    SC.cell(tr, SC.fmt('d2', r.subs_100), 'num' + scLvl(r.nivel_subs_100));
    SC.cell(tr, SC.fmt('int', r.impresiones), 'num');
    SC.cell(tr, SC.fmt('pct2', r.ctr), 'num' + scLvl(r.nivel_ctr));
    return tr;
  }));
});

// Episodios del programa elegido
dash.draw('ep_bars', (el) => {
  const rows = SC.ready(el, 'episodios_sel');
  if (!rows) return;
  if (!rows.length) { const p = document.createElement('p'); p.className = 'sc-empty'; p.textContent = 'Este programa no tiene episodios publicados en 2026.'; el.replaceChildren(p); return; }
  const w = Math.max(280, el.clientWidth), h = 260;
  const m = {t: 22, r: 8, b: 30, l: 44};
  const lab = (r, i) => { const mm = /#\s?(\d+)/.exec(r.titulo); return mm ? '#' + mm[1] : String(i + 1); };
  const keys = rows.map((r) => r.id);
  const x = d3.scaleBand(keys, [m.l, w - m.r]).padding(0.18);
  const y = d3.scaleLinear([0, d3.max(rows, (r) => r.vistas_interesadas) * 1.12], [h - m.b, m.t]).nice();
  const svg = d3.create('svg').attr('width', w).attr('height', h).attr('role', 'img')
    .attr('aria-label', 'Barras de vistas interesadas de cada episodio del programa elegido, en orden de publicación');
  svg.append('g').attr('class', 'sc-grid').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(4).tickSize(-(w - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
  svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(4).tickFormat((v) => SC.fmt('short', v)).tickSize(0).tickPadding(8)).call((g) => g.select('.domain').remove());
  const every = Math.ceil(28 / Math.max(1, x.bandwidth()));
  svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(0,${h - m.b})`)
    .call(d3.axisBottom(x).tickSize(0).tickPadding(8).tickFormat((id, i) => (i % every === 0 ? lab(rows[i], i) : '')))
    .call((g) => g.select('.domain').remove());
  const mean = d3.mean(rows, (r) => r.vistas_interesadas);
  const g = svg.append('g').selectAll('g').data(rows).join('g');
  g.append('rect').attr('x', (r) => x(r.id)).attr('width', x.bandwidth()).attr('y', (r) => y(r.vistas_interesadas))
    .attr('height', (r) => y(0) - y(r.vistas_interesadas)).attr('rx', 2).style('fill', (r) => LVL[r.nivel_vistas_interesadas] || dash.colors[0]);
  if (x.bandwidth() > 26) {
    g.append('text').attr('class', 'sc-bar-val').attr('text-anchor', 'middle').attr('x', (r) => x(r.id) + x.bandwidth() / 2)
      .attr('y', (r) => y(r.vistas_interesadas) - 5).text((r) => SC.fmt('int', r.vistas_interesadas));
  }
  svg.append('line').attr('class', 'sc-ref').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(mean)).attr('y2', y(mean));
  svg.append('text').attr('class', 'sc-annot').attr('x', w - m.r).attr('y', y(mean) - 5).attr('text-anchor', 'end')
    .text('promedio ' + SC.fmt('d1', mean));
  g.append('rect').attr('x', (r) => x(r.id) - x.step() * x.paddingInner() / 2).attr('width', x.step()).attr('y', m.t).attr('height', h - m.t - m.b).attr('fill', 'transparent');
  el.replaceChildren(svg.node());
  const tt = SC.tip(el);
  g.on('pointermove', (ev, r) => tt.show(ev, r.titulo, [
    ['Publicado', SC.fecha(r.fecha)],
    ['Vistas interesadas', SC.fmt('int', r.vistas_interesadas)],
    ['Vistas', SC.fmt('int', r.vistas)],
    ['Horas vistas', SC.fmt('h1', r.horas)],
    ['Duración media de vista', SC.mmss(r.vista_media_seg) + ' (' + SC.fmt('pct', r.pct_reproducido) + ')'],
    ['Suscriptores netos', SC.fmt('signed', r.subs_netos)],
    ['Impresiones / CTR', SC.fmt('int', r.impresiones) + ' / ' + SC.fmt('pct2', r.ctr)],
  ])).on('pointerleave', () => tt.hide());
});

function scEpisodeRow(r) {
  const tr = document.createElement('tr');
  tr.dataset.key = r.id;
  SC.cell(tr, r.titulo, 'sc-wrap sc-title');
  SC.cell(tr, SC.fecha(r.fecha), 'sc-nowrap');
  return tr;
}


dash.draw('sel_table', (el) => {
  const rows = SC.ready(el, 'episodios_sel', 'tr');
  if (!rows) return;
  el.replaceChildren(...rows.slice().sort((a, b) => b.vistas_interesadas - a.vistas_interesadas).map((r) => {
    const tr = scEpisodeRow(r);
    SC.cell(tr, SC.fmt('int', r.vistas_interesadas), 'num' + scLvl(r.nivel_vistas_interesadas));
    SC.cell(tr, SC.fmt('int', r.vistas), 'num' + scLvl(r.nivel_vistas));
    SC.cell(tr, SC.fmt('d1', r.horas), 'num' + scLvl(r.nivel_horas));
    SC.cell(tr, SC.mmss(r.vista_media_seg), 'num' + scLvl(r.nivel_vista_media_seg));
    SC.cell(tr, SC.fmt('signed', r.subs_netos), 'num' + scLvl(r.nivel_subs_netos));
    SC.cell(tr, SC.fmt('int', r.impresiones), 'num');
    SC.cell(tr, SC.fmt('pct2', r.ctr), 'num' + scLvl(r.nivel_ctr));
    SC.cell(tr, SC.fmt('int', r.chat), 'num' + scLvl(r.nivel_chat));
    return tr;
  }));
});

dash.draw('top', (el) => {
  const rows = SC.ready(el, 'contenidos', 'tr');
  if (!rows) return;
  const formato = el.dataset.formato;
  const top = rows.filter((r) => r.formato === formato).sort((a, b) => b.vistas_interesadas - a.vistas_interesadas).slice(0, 10);
  el.replaceChildren(...top.map((r) => {
    const tr = scEpisodeRow(r);
    if (formato === 'Largo') SC.cell(tr, r.programa, 'sc-muted');
    SC.cell(tr, SC.fmt('int', r.vistas_interesadas), 'num');
    SC.cell(tr, SC.mmss(r.vista_media_seg), 'num');
    SC.cell(tr, SC.fmt('pct', r.pct_reproducido), 'num');
    SC.cell(tr, SC.fmt('signed', r.subs_netos), 'num');
    SC.cell(tr, SC.fmt('int', r.me_gusta), 'num');
    return tr;
  }));
});

// Tabla de calor de los programas
const SP_COLS = [
  ['episodios', 'int', null], ['vi_prom', 'd1', 'nivel_vi_prom'], ['vista_media_seg', 'dur', 'nivel_vista_media_seg'],
  ['ctr', 'pct2', 'nivel_ctr'], ['subs_100', 'd2', 'nivel_subs_100'], ['chat_ep', 'd1', 'nivel_chat_ep'],
  ['chat_hora', 'int', 'nivel_chat_hora'], ['reac_ep', 'd1', 'nivel_reac_ep'], ['likes_ep', 'd1', 'nivel_likes_ep'],
  ['rec_ep', 'd1', 'nivel_rec_ep'], ['inter_100', 'd1', 'nivel_inter_100'],
];

dash.draw('com_table', (el) => {
  const rows = SC.ready(el, 'comunidad', 'tr');
  if (!rows) return;
  el.replaceChildren(...rows.map((r) => {
    const tr = document.createElement('tr');
    tr.dataset.key = r.programa;
    const a = document.createElement('td');
    a.className = 'sc-strong';
    const link = document.createElement('a');
    link.href = '#/programa/' + r.orden;
    link.textContent = r.orden + '. ' + r.programa;
    a.append(link);
    tr.append(a);
    for (const [k, f, lv] of SP_COLS) {
      const td = SC.cell(tr, SC.fmt(f, r[k]), 'num');
      if (lv) td.classList.add('lvl-' + r[lv]);
    }
    return tr;
  }));
});

// Interacciones cada 100 vistas interesadas, apiladas
dash.draw('stack', (el) => {
  const rows = SC.ready(el, 'comunidad');
  if (!rows) return;
  const keys = [['chat_100', 'Chat'], ['reac_100', 'Reacciones'], ['likes_100', 'Me gusta']];
  const data = rows.slice().sort((a, b) => b.inter_100 - a.inter_100);
  const w = Math.max(260, el.clientWidth), bh = 16, rowH = 16 + bh + 10;
  const max = d3.max(data, (r) => r.inter_100) || 1;
  const x = d3.scaleLinear([0, max], [0, w - 56]);
  const svg = d3.create('svg').attr('width', w).attr('height', data.length * rowH).attr('role', 'img')
    .attr('aria-label', 'Mensajes de chat, reacciones y me gusta cada 100 vistas interesadas, por programa');
  const g = svg.selectAll('g').data(data).join('g').attr('transform', (r, i) => `translate(0,${i * rowH})`);
  g.append('text').attr('class', 'sc-bar-label').attr('y', 12).text((r) => r.programa);
  keys.forEach(([k], j) => {
    g.append('rect').attr('y', 16).attr('height', bh)
      .attr('x', (r) => x(keys.slice(0, j).reduce((s, [kk]) => s + r[kk], 0)))
      .attr('width', (r) => Math.max(0, x(r[k]))).style('fill', dash.colors[j]);
  });
  g.append('text').attr('class', 'sc-bar-val').attr('x', (r) => x(r.inter_100) + 6).attr('y', 16 + bh / 2).attr('dy', '0.35em').text((r) => SC.fmt('d1', r.inter_100));
  g.append('rect').attr('width', w).attr('height', rowH - 2).attr('fill', 'transparent');
  el.replaceChildren(svg.node());
  const tt = SC.tip(el);
  g.on('pointermove', (ev, r) => tt.show(ev, r.programa, [
    ...keys.map(([k, l]) => [l + ' cada 100', SC.fmt('d1', r[k])]),
    ['Total cada 100', SC.fmt('d1', r.inter_100)],
  ])).on('pointerleave', () => tt.hide());
});

// Rasgos de los títulos: índice de CTR con y sin el rasgo
dash.draw('titulos', (el) => {
  const rows = SC.ready(el, 'titulos');
  if (!rows) return;
  const w = Math.max(280, el.clientWidth), bh = 12, rowH = 18 + bh * 2 + 2 + 14;
  const left = 0, right = 88;
  const max = Math.max(140, d3.max(rows, (r) => Math.max(r.ctr_con, r.ctr_sin)));
  const x = d3.scaleLinear([0, max], [left, w - right]);
  const svg = d3.create('svg').attr('width', w).attr('height', rows.length * rowH + 16).attr('role', 'img')
    .attr('aria-label', 'Índice de CTR de los títulos con y sin cada rasgo; 100 es la mediana del programa');
  const g = svg.selectAll('g').data(rows).join('g').attr('transform', (r, i) => `translate(0,${i * rowH})`);
  g.append('text').attr('class', 'sc-bar-label').attr('y', 13).text((r) => r.rasgo);
  g.append('rect').attr('y', 18).attr('height', bh).attr('rx', 2).attr('x', x(0)).attr('width', (r) => x(r.ctr_con) - x(0)).style('fill', (r) => LVL[r.nivel]);
  g.append('rect').attr('y', 18 + bh + 2).attr('height', bh).attr('rx', 2).attr('x', x(0)).attr('width', (r) => x(r.ctr_sin) - x(0)).style('fill', 'var(--cds-chart-muted)');
  g.append('text').attr('class', 'sc-bar-val').attr('x', (r) => x(r.ctr_con) + 6).attr('y', 18 + bh / 2).attr('dy', '0.35em').text((r) => 'con: ' + SC.fmt('int', r.ctr_con) + ' (' + r.con_n + ')');
  g.append('text').attr('class', 'sc-bar-val').attr('x', (r) => x(r.ctr_sin) + 6).attr('y', 18 + bh * 1.5 + 2).attr('dy', '0.35em').text((r) => 'sin: ' + SC.fmt('int', r.ctr_sin));
  g.append('rect').attr('width', w).attr('height', rowH - 4).attr('fill', 'transparent');
  svg.append('line').attr('class', 'sc-ref').attr('x1', x(100)).attr('x2', x(100)).attr('y1', 14).attr('y2', rows.length * rowH);
  svg.append('text').attr('class', 'sc-annot').attr('x', x(100)).attr('y', rows.length * rowH + 12).attr('text-anchor', 'middle').text('100 = mediana del programa');
  el.replaceChildren(svg.node());
  const tt = SC.tip(el);
  g.on('pointermove', (ev, r) => tt.show(ev, r.rasgo, [
    ['Índice CTR con el rasgo', SC.fmt('int', r.ctr_con) + ' (' + r.con_n + ' títulos)'],
    ['Índice CTR sin el rasgo', SC.fmt('int', r.ctr_sin) + ' (' + r.sin_n + ' títulos)'],
    ['Diferencia', (r.dif_ctr > 0 ? '+' : '') + r.dif_ctr + ' puntos'],
    ['Índice de vistas int. con / sin', SC.fmt('int', r.vi_con) + ' / ' + SC.fmt('int', r.vi_sin)],
  ])).on('pointerleave', () => tt.hide());
});

// Dispersión CTR vs. impresiones (todas las emisiones)
dash.draw('scatter', (el) => {
  const rows0 = SC.ready(el, 'episodios');
  if (!rows0) return;
  const rows = rows0.filter((r) => r.impresiones > 0);
  const w = Math.max(280, el.clientWidth), h = 300;
  const m = {t: 12, r: 12, b: 40, l: 44};
  const x = d3.scaleLog([d3.min(rows, (r) => r.impresiones) * 0.8, d3.max(rows, (r) => r.impresiones) * 1.2], [m.l, w - m.r]);
  const y = d3.scaleLinear([0, d3.max(rows, (r) => r.ctr) * 1.1], [h - m.b, m.t]).nice();
  const svg = d3.create('svg').attr('width', w).attr('height', h).attr('role', 'img')
    .attr('aria-label', 'Cada punto es una emisión: impresiones en el eje horizontal (escala logarítmica) y CTR en el vertical');
  svg.append('g').attr('class', 'sc-grid').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(5).tickSize(-(w - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
  svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(5).tickFormat((v) => v + ' %').tickSize(0).tickPadding(8)).call((g) => g.select('.domain').remove());
  const tv = [1000, 2000, 5000, 10000, 20000, 50000].filter((v) => v >= x.domain()[0] && v <= x.domain()[1]);
  svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(0,${h - m.b})`)
    .call(d3.axisBottom(x).tickValues(tv).tickFormat((v) => SC.fmt('short', v)).tickSizeOuter(0));
  svg.append('text').attr('class', 'sc-sub-axis').attr('x', w - m.r).attr('y', h - 4).attr('text-anchor', 'end').text('impresiones →');
  svg.append('g').selectAll('circle').data(rows).join('circle')
    .attr('cx', (r) => x(r.impresiones)).attr('cy', (r) => y(r.ctr)).attr('r', 4.5)
    .style('fill', dash.colors[0]).attr('fill-opacity', 0.65);
  const overlay = svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', w - m.l - m.r).attr('height', h - m.t - m.b).attr('fill', 'transparent');
  const ring = svg.append('circle').attr('r', 7).attr('fill', 'none').style('stroke', 'var(--color-fg)').attr('stroke-width', 1.5).attr('opacity', 0);
  el.replaceChildren(svg.node());
  const tt = SC.tip(el);
  const del = d3.Delaunay.from(rows, (r) => x(r.impresiones), (r) => y(r.ctr));
  overlay.on('pointermove', (ev) => {
    const [px, py] = d3.pointer(ev);
    const r = rows[del.find(px, py)];
    ring.attr('cx', x(r.impresiones)).attr('cy', y(r.ctr)).attr('opacity', 1);
    tt.show(ev, r.gancho, [['Programa', r.programa], ['Impresiones', SC.fmt('int', r.impresiones)], ['CTR', SC.fmt('pct2', r.ctr)], ['Vistas interesadas', SC.fmt('int', r.vistas_interesadas)]]);
  }).on('pointerleave', () => { ring.attr('opacity', 0); tt.hide(); });
});

function spRows(el) {
  const rows = SC.ready(el, el.dataset.source || 'episodios');
  if (!rows) return null;
  return rows.filter((r) => r.programa === el.dataset.prog);
}


// Vistas interesadas por emisión, color por nivel dentro del programa
dash.draw('ep_vi', (el) => {
  const rows = spRows(el);
  if (!rows) return;
  const w = Math.max(280, el.clientWidth), h = 250;
  const m = {t: 22, r: 8, b: 30, l: 40};
  const x = d3.scaleBand(rows.map((r) => r.id), [m.l, w - m.r]).padding(0.18);
  const y = d3.scaleLinear([0, d3.max(rows, (r) => r.vistas_interesadas) * 1.12], [h - m.b, m.t]).nice();
  const svg = d3.create('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', 'Vistas interesadas de cada emisión, en orden de publicación, coloreadas por nivel');
  svg.append('g').attr('class', 'sc-grid').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(4).tickSize(-(w - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
  svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(4).tickFormat((v) => SC.fmt('short', v)).tickSize(0).tickPadding(8)).call((g) => g.select('.domain').remove());
  const every = Math.ceil(26 / Math.max(1, x.step()));
  svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(0,${h - m.b})`)
    .call(d3.axisBottom(x).tickSize(0).tickPadding(8).tickFormat((id, i) => (i % every === 0 ? rows[i].ep : ''))).call((g) => g.select('.domain').remove());
  const mean = d3.mean(rows, (r) => r.vistas_interesadas);
  const g = svg.append('g').selectAll('g').data(rows).join('g');
  g.append('rect').attr('x', (r) => x(r.id)).attr('width', x.bandwidth()).attr('y', (r) => y(r.vistas_interesadas))
    .attr('height', (r) => y(0) - y(r.vistas_interesadas)).attr('rx', 2).style('fill', (r) => LVL[r.nivel_vistas_interesadas]);
  svg.append('line').attr('class', 'sc-ref').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(mean)).attr('y2', y(mean));
  svg.append('text').attr('class', 'sc-annot').attr('x', w - m.r).attr('y', y(mean) - 5).attr('text-anchor', 'end').text('promedio ' + SC.fmt('int', mean));
  g.append('rect').attr('x', (r) => x(r.id) - (x.step() - x.bandwidth()) / 2).attr('width', x.step()).attr('y', m.t).attr('height', h - m.t - m.b).attr('fill', 'transparent');
  el.replaceChildren(svg.node());
  const tt = SC.tip(el);
  g.on('pointermove', (ev, r) => tt.show(ev, r.ep + ' · ' + r.gancho, [
    ['Publicado', SC.fecha(r.fecha)], ['Vistas interesadas', SC.fmt('int', r.vistas_interesadas) + ' (' + LVL_TXT[r.nivel_vistas_interesadas] + ')'],
    ['Horas vistas', SC.fmt('h1', r.horas)], ['Vista media', SC.mmss(r.vista_media_seg)], ['Suscriptores netos', SC.fmt('signed', r.subs_netos)],
  ])).on('pointerleave', () => tt.hide());
});

// Chat y reacciones por emisión
dash.draw('ep_comm', (el) => {
  const rows = spRows(el);
  if (!rows) return;
  const w = Math.max(280, el.clientWidth), h = 250;
  const m = {t: 16, r: 8, b: 30, l: 40};
  const x = d3.scaleBand(rows.map((r) => r.id), [m.l, w - m.r]).padding(0.16);
  const xi = d3.scaleBand(['chat', 'reacciones'], [0, x.bandwidth()]).padding(0.08);
  const y = d3.scaleLinear([0, d3.max(rows, (r) => Math.max(r.chat, r.reacciones)) * 1.08 || 1], [h - m.b, m.t]).nice();
  const svg = d3.create('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', 'Mensajes de chat y reacciones de cada emisión en vivo');
  svg.append('g').attr('class', 'sc-grid').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(4).tickSize(-(w - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
  svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(4).tickFormat((v) => SC.fmt('short', v)).tickSize(0).tickPadding(8)).call((g) => g.select('.domain').remove());
  const every = Math.ceil(26 / Math.max(1, x.step()));
  svg.append('g').attr('class', 'sc-axis').attr('transform', `translate(0,${h - m.b})`)
    .call(d3.axisBottom(x).tickSize(0).tickPadding(8).tickFormat((id, i) => (i % every === 0 ? rows[i].ep : ''))).call((g) => g.select('.domain').remove());
  const g = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (r) => `translate(${x(r.id)},0)`);
  g.append('rect').attr('x', xi('chat')).attr('width', xi.bandwidth()).attr('y', (r) => y(r.chat)).attr('height', (r) => y(0) - y(r.chat)).style('fill', dash.colors[0]);
  g.append('rect').attr('x', xi('reacciones')).attr('width', xi.bandwidth()).attr('y', (r) => y(r.reacciones)).attr('height', (r) => y(0) - y(r.reacciones)).style('fill', dash.colors[1]);
  g.append('rect').attr('x', -(x.step() - x.bandwidth()) / 2).attr('width', x.step()).attr('y', m.t).attr('height', h - m.t - m.b).attr('fill', 'transparent');
  el.replaceChildren(svg.node());
  const tt = SC.tip(el);
  g.on('pointermove', (ev, r) => tt.show(ev, r.ep + ' · ' + r.gancho, [
    ['Mensajes de chat', SC.fmt('int', r.chat) + ' (' + LVL_TXT[r.nivel_chat] + ')'],
    ['Chat por hora al aire', SC.fmt('int', r.chat_hora)],
    ['Reacciones', SC.fmt('int', r.reacciones) + ' (' + LVL_TXT[r.nivel_reacciones] + ')'],
    ['Me gusta', SC.fmt('int', r.me_gusta)], ['Recordatorios', SC.fmt('int', r.recordatorios)],
    ['Minutos al aire', SC.fmt('int', r.minutos_aire)],
  ])).on('pointerleave', () => tt.hide());
});

// CTR de cada título, ordenado
dash.draw('ep_ctr', (el) => {
  const rows0 = spRows(el);
  if (!rows0) return;
  const rows = rows0.slice().sort((a, b) => b.ctr - a.ctr);
  const w = Math.max(260, el.clientWidth), bh = 12, rowH = 16 + bh + 9;
  const x = d3.scaleLinear([0, d3.max(rows, (r) => r.ctr) || 1], [0, w - 150]);
  const svg = d3.create('svg').attr('width', w).attr('height', rows.length * rowH).attr('role', 'img').attr('aria-label', 'CTR de cada título, de mayor a menor, coloreado por nivel');
  const g = svg.selectAll('g').data(rows).join('g').attr('transform', (r, i) => `translate(0,${i * rowH})`);
  const lab = g.append('text').attr('class', 'sc-bar-label').attr('y', 12).text((r) => r.ep + ' · ' + r.gancho);
  g.append('rect').attr('y', 16).attr('height', bh).attr('rx', 2).attr('width', (r) => Math.max(1, x(r.ctr))).style('fill', (r) => LVL[r.nivel_ctr]);
  g.append('text').attr('class', 'sc-bar-val').attr('x', (r) => x(r.ctr) + 6).attr('y', 16 + bh / 2).attr('dy', '0.35em')
    .text((r) => SC.fmt('pct2', r.ctr) + ' · ' + SC.fmt('short', r.impresiones) + ' impr.');
  g.append('rect').attr('width', w).attr('height', rowH - 2).attr('fill', 'transparent');
  el.replaceChildren(svg.node());
  // Recorta los títulos que no entran en el ancho
  lab.each(function () {
    const t = d3.select(this);
    let s = t.text();
    while (this.getComputedTextLength() > w - 4 && s.length > 8) { s = s.slice(0, -2); t.text(s.trimEnd() + '…'); }
  });
  const tt = SC.tip(el);
  g.on('pointermove', (ev, r) => tt.show(ev, r.titulo, [
    ['CTR', SC.fmt('pct2', r.ctr) + ' (' + LVL_TXT[r.nivel_ctr] + ')'], ['Impresiones', SC.fmt('int', r.impresiones)],
    ['Índice CTR (100 = mediana)', SC.fmt('int', r.indice_ctr)], ['Vistas interesadas', SC.fmt('int', r.vistas_interesadas)],
  ])).on('pointerleave', () => tt.hide());
});

// Tabla de emisiones con celdas coloreadas por nivel
dash.draw('ep_table', (el) => {
  const rows = spRows(el);
  if (!rows) return;
  const cols = [
    ['vistas_interesadas', 'int', 'nivel_vistas_interesadas'], ['vista_media_seg', 'dur', 'nivel_vista_media_seg'],
    ['ctr', 'pct2', 'nivel_ctr'], ['impresiones', 'int', null], ['chat', 'int', 'nivel_chat'], ['chat_hora', 'int', 'nivel_chat_hora'],
    ['reacciones', 'int', 'nivel_reacciones'], ['me_gusta', 'int', 'nivel_me_gusta'], ['subs_netos', 'signed', 'nivel_subs_netos'],
  ];
  el.replaceChildren(...rows.map((r) => {
    const tr = document.createElement('tr');
    tr.dataset.key = r.id;
    SC.cell(tr, r.ep, 'sc-nowrap');
    SC.cell(tr, r.gancho, 'sc-wrap sc-title');
    SC.cell(tr, SC.fechaCorta(r.fecha), 'sc-nowrap');
    for (const [k, f, lv] of cols) {
      const td = SC.cell(tr, SC.fmt(f, r[k]), 'num');
      if (lv && r[lv]) td.classList.add('lvl-' + r[lv]);
    }
    return tr;
  }));
});

// Barras horizontales genéricas: una métrica por fila, opcionalmente filtradas por programa (data-prog)
dash.draw('hbar', (el) => {
  const rows0 = el.dataset.prog ? spRows(el) : SC.ready(el, el.dataset.source);
  if (!rows0) return;
  const f = el.dataset.field, lab = el.dataset.label, fmt = el.dataset.fmt || 'int';
  let rows = rows0.filter((r) => r[f] != null && isFinite(r[f]));
  if (el.dataset.sort !== 'none') rows = rows.slice().sort((a, b) => b[f] - a[f]);
  const sel = dash.params().programa || window.CONFIG.programas[0].nombre;
  const w = Math.max(240, el.clientWidth), bh = 14, rowH = 16 + bh + 10;
  const x = d3.scaleLinear([0, d3.max(rows, (r) => r[f]) || 1], [0, w - 64]);
  const svg = d3.create('svg').attr('width', w).attr('height', rows.length * rowH).attr('role', 'img').attr('aria-label', el.dataset.aria || '');
  const g = svg.selectAll('g').data(rows).join('g').attr('transform', (r, i) => `translate(0,${i * rowH})`);
  g.append('text').attr('class', (r) => 'sc-bar-label' + (el.dataset.hl && r[lab] === sel ? ' is-sel' : '')).attr('y', 12).text((r) => r[lab]);
  g.append('rect').attr('y', 16).attr('height', bh).attr('rx', 2).attr('width', (r) => Math.max(1, x(r[f])))
    .style('fill', (r) => (el.dataset.lvl ? LVL[r['nivel_' + f]] || 'var(--cds-chart-muted)' : dash.colors[Number(el.dataset.color || 0)]))
    .attr('opacity', (r) => (el.dataset.hl && r[lab] !== sel ? 0.55 : 1));
  g.append('text').attr('class', 'sc-bar-val').attr('x', (r) => x(r[f]) + 6).attr('y', 16 + bh / 2).attr('dy', '0.35em').text((r) => SC.fmt(fmt, r[f]));
  g.append('rect').attr('width', w).attr('height', rowH - 2).attr('fill', 'transparent');
  el.replaceChildren(svg.node());
  const tt = SC.tip(el);
  const extras = (el.dataset.extra || '').split(';').filter(Boolean).map((s) => s.split('|'));
  g.on('pointermove', (ev, r) => tt.show(ev, r[lab], [[el.dataset.name || 'Valor', SC.fmt(fmt, r[f])], ...extras.map(([k, l, fm]) => [l, SC.fmt(fm, r[k])])]))
    .on('pointerleave', () => tt.hide());
});

// Al imprimir o exportar a PDF: abrir los desplegables y volver a cerrarlos después
let scPrintOpened = [];
window.addEventListener('beforeprint', () => {
  document.querySelectorAll('.sc-details').forEach((d) => {
    if (!d.open) { d.open = true; if (!scPrintOpened.includes(d)) scPrintOpened.push(d); }
  });
});
window.addEventListener('afterprint', () => { scPrintOpened.forEach((d) => { d.open = false; }); scPrintOpened = []; });
