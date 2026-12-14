// Motor de los informes: guarda los datos, resuelve los cálculos y vuelve a dibujar cuando algo cambia.
window.dash = (() => {
  let sources = {};
  const calcs = {};
  const cache = {};
  const draws = [];
  let params = {};
  function value(id) {
    if (Object.prototype.hasOwnProperty.call(sources, id)) return sources[id];
    if (calcs[id]) {
      if (!(id in cache)) cache[id] = calcs[id].fn(...calcs[id].inputs.map(value));
      return cache[id];
    }
    return null;
  }
  function limpiar() { for (const k in cache) delete cache[k]; }
  function redraw(root) {
    const base = root || document;
    for (const [name, fn] of draws) {
      base.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
        try { fn(el); } catch (e) { console.error('Error al dibujar ' + name, e); }
      });
    }
  }
  let w = window.innerWidth, t = null;
  window.addEventListener('resize', () => {
    if (window.innerWidth === w) return;
    w = window.innerWidth;
    clearTimeout(t);
    t = setTimeout(() => redraw(), 150);
  });
  window.addEventListener('beforeprint', () => redraw());
  return {
    colors: ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)'],
    calc(id, o) { calcs[id] = o; },
    data(id) {
      let v = null;
      try { v = value(id); } catch (e) { console.error('Error en el cálculo ' + id, e); return {status: 'error', data: []}; }
      return v == null ? {status: 'missing', data: []} : {status: 'ok', data: v};
    },
    value,
    draw(name, fn) { draws.push([name, fn]); },
    params() { return params; },
    setParams(p) { Object.assign(params, p); limpiar(); redraw(); },
    setData(d) { sources = d; limpiar(); },
    redraw,
    setLink() {}, refresh() {},
  };
})();

// Utilidades compartidas
window.SC = (() => {
  const loc = d3.formatLocale({decimal: ',', thousands: '.', grouping: [3], currency: ['$', '']});
  const int = loc.format(',.0f');
  const d1 = loc.format(',.1f');
  const d2 = loc.format(',.2f');
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const mmss = (s) => {
    if (s == null || !isFinite(s)) return '—';
    s = Math.round(s);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0');
  };
  const fecha = (iso) => {
    if (!iso) return '—';
    const d = new Date(String(iso).slice(0, 10) + 'T00:00:00Z');
    return d.getUTCDate() + ' ' + MESES[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  };
  const fechaCorta = (iso) => {
    const d = new Date(String(iso).slice(0, 10) + 'T00:00:00Z');
    return d.getUTCDate() + ' ' + MESES[d.getUTCMonth()];
  };
  function fmt(kind, v) {
    if (v == null || v === '' || (typeof v === 'number' && !isFinite(v))) return '—';
    const n = Number(v);
    switch (kind) {
      case 'd1': return d1(n);
      case 'd2': return d2(n);
      case 'pct': return d1(n) + ' %';
      case 'pct2': return d2(n) + ' %';
      case 'signed': return (n > 0 ? '+' : '') + int(n);
      case 'dur': return mmss(n);
      case 'h': return int(n) + ' h';
      case 'h1': return d1(n) + ' h';
      case 'short': return n >= 1e6 ? d1(n / 1e6) + ' M' : n >= 1e4 ? int(n / 1e3) + ' mil' : int(n);
      case 'text': return String(v);
      default: return int(n);
    }
  }
  function tip(el) {
    const t = document.createElement('div');
    t.className = 'sc-tip';
    t.hidden = true;
    el.appendChild(t);
    return {
      show(ev, title, lines) {
        t.replaceChildren();
        const h = document.createElement('div');
        h.className = 'sc-tip-t';
        h.textContent = title;
        t.append(h);
        for (const [k, v] of lines) {
          const row = document.createElement('div');
          row.className = 'sc-tip-r';
          const a = document.createElement('span');
          a.textContent = k;
          const b = document.createElement('b');
          b.textContent = v;
          row.append(a, b);
          t.append(row);
        }
        t.hidden = false;
        const [px, py] = d3.pointer(ev, el);
        const tw = t.offsetWidth, th = t.offsetHeight, ew = el.clientWidth, eh = el.clientHeight;
        let left = px + 14;
        if (left + tw > ew) left = Math.max(0, px - tw - 14);
        let top = py - th / 2;
        top = Math.max(0, Math.min(top, Math.max(0, eh - th)));
        t.style.left = left + 'px';
        t.style.top = top + 'px';
      },
      hide() { t.hidden = true; },
    };
  }
  // Devuelve los datos o null; se ocupa del esqueleto y del mensaje de error.
  function ready(el, id, empty) {
    const d = dash.data(id);
    if (d.status === 'loading') return null;
    el.classList.remove('dash-skeleton');
    if (d.status !== 'ok' || !Array.isArray(d.data)) {
      if (d.status === 'error' || d.status === 'missing') {
        const p = document.createElement(empty || 'p');
        p.className = 'sc-empty';
        p.textContent = 'No se pudieron cargar estos datos.';
        el.replaceChildren(p);
      } else {
        el.replaceChildren();
      }
      return null;
    }
    return d.data;
  }
  function cell(tr, text, cls) {
    const td = document.createElement('td');
    td.textContent = text;
    if (cls) td.className = cls;
    tr.append(td);
    return td;
  }
  return {fmt, mmss, fecha, fechaCorta, tip, ready, cell, MESES, int};
})();

