// Utilidades compartidas: formato de números y fechas, tooltips, armado de elementos.
window.SC = (() => {
  const loc = d3.formatLocale({decimal: ',', thousands: '.', grouping: [3], currency: ['$', '']});
  const int = loc.format(',.0f');
  const d1 = loc.format(',.1f');
  const d2 = loc.format(',.2f');
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const mmss = (s) => {
    if (s == null || !isFinite(s)) return '—';
    s = Math.round(s);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0');
  };
  const fecha = (iso) => {
    if (!iso || !/^\d{4}-\d\d-\d\d/.test(iso)) return '—';
    const d = new Date(String(iso).slice(0, 10) + 'T00:00:00Z');
    return d.getUTCDate() + ' ' + MESES[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  };
  const fechaCorta = (iso) => {
    if (!iso || !/^\d{4}-\d\d-\d\d/.test(iso)) return '—';
    const d = new Date(String(iso).slice(0, 10) + 'T00:00:00Z');
    return d.getUTCDate() + ' ' + MESES[d.getUTCMonth()];
  };
  const fechaLarga = (iso) => {
    if (!iso || !/^\d{4}-\d\d-\d\d/.test(iso)) return '—';
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    return d + ' de ' + MESES_L[m - 1] + ' de ' + y;
  };
  // "15 de noviembre al 13 de diciembre de 2026 (29 días)"
  const periodo = (p, conDias = true) => {
    if (!p || !p.desde) return 'período no informado';
    const mismoAnio = p.desde.slice(0, 4) === p.hasta.slice(0, 4);
    const a = mismoAnio ? fechaLarga(p.desde).replace(/ de \d{4}$/, '') : fechaLarga(p.desde);
    if (p.desde === p.hasta) return fechaLarga(p.desde);
    return `${a} al ${fechaLarga(p.hasta)}${conDias ? ` (${dias(p)} días)` : ''}`;
  };
  const periodoCorto = (p) => (!p || !p.desde ? 'sin fechas' : p.desde === p.hasta ? fecha(p.desde) : `${fechaCorta(p.desde)} – ${fecha(p.hasta)}`);
  const dias = (p) => Math.round((Date.parse(p.hasta) - Date.parse(p.desde)) / 86400000) + 1;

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
      case 'short': return Math.abs(n) >= 1e6 ? d1(n / 1e6) + ' M' : Math.abs(n) >= 1e4 ? int(n / 1e3) + ' mil' : int(n);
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

  // Crea un elemento con clase y texto (el texto nunca se interpreta como HTML)
  function el(tag, cls, texto) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto != null) e.textContent = texto;
    return e;
  }
  // Párrafo con partes en negrita: frase(['Texto ', {b: 'negrita'}, ' más texto'])
  function frase(partes, cls = 'sc-read', tag = 'p') {
    const p = el(tag, cls);
    for (const x of partes) {
      if (x == null || x === false) continue;
      if (typeof x === 'object' && 'b' in x) p.append(el('b', x.cls || '', x.b));
      else p.append(document.createTextNode(String(x)));
    }
    return p;
  }

  const norm = (t) => String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const slug = (t) => norm(t).replace(/ /g, '-') || 'x';
  const num = (v) => {
    if (v === '' || v == null) return null;
    const n = Number(String(v).replace(/,/g, ''));
    return isFinite(n) ? n : null;
  };
  const seg = (v) => {
    if (v == null || v === '') return null;
    const p = String(v).split(':').map(Number);
    return p.some((x) => !isFinite(x)) ? null : p.reduce((a, x) => a * 60 + x, 0);
  };
  const pct = (a, b) => (b ? a / b * 100 : null);
  const mediana = (xs) => {
    const s = xs.filter((x) => x != null && isFinite(x)).sort((a, b) => a - b);
    const n = s.length;
    return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null;
  };
  // Nivel de cada fila frente a las demás: tercios (emisiones) o puestos extremos (programas)
  function niveles(filas, clave, modo = 'tercios') {
    const s = filas.filter((r) => r[clave] != null && isFinite(r[clave])).slice().sort((a, b) => b[clave] - a[clave]);
    const n = s.length;
    const out = new Map();
    if (n < 3) return out;
    if (s[0][clave] === s[n - 1][clave]) return out; // todos iguales: no hay nada que destacar
    const k = Math.max(1, Math.round(n * 2 / 7));
    // Empates: todo el grupo toma la posición del medio, así reciben el mismo nivel
    const medio = new Map();
    s.forEach((r, j) => { const v = r[clave]; const m = medio.get(v) || [j, j]; m[1] = j; medio.set(v, m); });
    s.forEach((r) => {
      const [p0, p1] = medio.get(r[clave]);
      const i = (p0 + p1) / 2;
      const nivel = modo === 'tercios' ? (i < n / 3 ? 'alto' : i >= (2 * n) / 3 ? 'bajo' : 'medio') : (i < k ? 'alto' : i >= n - k ? 'bajo' : 'medio');
      out.set(r, nivel);
    });
    return out;
  }
  const lista = (xs) => (xs.length <= 1 ? xs.join('') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]);

  return {fmt, mmss, fecha, fechaCorta, fechaLarga, periodo, periodoCorto, dias, tip, el, frase, norm, slug, num, seg, pct, mediana, niveles, lista, MESES, MESES_L, int};
})();
