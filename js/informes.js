// Informes por tipo de archivo. Cada uno analiza solo lo que traen sus CSV y en el período que traigan.
window.Informes = (() => {
  const el = (tag, cls, texto) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texto != null) e.textContent = texto; return e; };
  const f = (k, v) => SC.fmt(k, v);
  const num = (v) => { const n = Number(v); return v === '' || v == null || !isFinite(n) ? 0 : n; };
  const seg = (v) => String(v || '').split(':').reduce((a, x) => a * 60 + num(x), 0);
  const suma = (rs, c) => d3.sum(rs, (r) => num(r[c]));
  const pct = (a, b) => (b ? a / b * 100 : 0);
  const DIA = 86400000;
  const DIAS = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];

  // ---------------------------------------------------------------- Agrupar archivos
  // Un informe por cada combinación de tipo (contenido o fuentes) y programa
  function agrupar(archivos) {
    const C = window.CONFIG;
    const items = archivos.map((a) => {
      const filas = Procesar.parseCSV(a.texto) || [];
      const col = new Set(Object.keys(filas[0] || {}));
      const ruta = Procesar.norm(a.ruta.replace(/[\\/]/g, ' '));
      let tipo = null, rol = null;
      if (col.has('Fuente de tráfico')) { tipo = 'fuentes'; rol = col.has('Fecha') ? 'grafico' : 'tabla'; }
      else if (col.has('Contenido') && col.has('Título del video')) { tipo = 'contenido'; rol = col.has('Fecha') ? 'grafico' : 'tabla'; }
      else if (col.has('Fecha') && col.has('Vistas interesadas') && col.size === 2) {
        rol = 'totales';
        tipo = /fuente|trafico/.test(ruta) ? 'fuentes' : /contenido/.test(ruta) ? 'contenido' : null;
      }
      return {ruta: a.ruta, filas, tipo, rol, base: Procesar.playlistDe(a.ruta)};
    }).filter((x) => x.rol);
    // Un "Totales" sin pista en el nombre acompaña a lo que se haya subido del mismo programa
    for (const x of items) if (!x.tipo) x.tipo = (items.find((y) => y.tipo && y.base === x.base) || {tipo: 'contenido'}).tipo;

    const grupos = new Map();
    for (const x of items) {
      const prog = C.programas.find((p) => p.archivo === x.base);
      const nombre = prog ? prog.nombre : x.base ? 'Todo el canal' : 'Sin programa identificado';
      const clave = x.tipo + '|' + nombre;
      const g = grupos.get(clave) || {tipo: x.tipo, programa: nombre, archivos: {}, repetidos: []};
      const antes = g.archivos[x.rol];
      if (antes) g.repetidos.push(antes.filas.length >= x.filas.length ? x.ruta : antes.ruta);
      if (!antes || x.filas.length > antes.filas.length) g.archivos[x.rol] = x;
      grupos.set(clave, g);
    }
    return [...grupos.values()].map((g) => ({...g, periodo: periodoDe(g),
      titulo: (g.tipo === 'fuentes' ? 'Fuentes de tráfico' : 'Contenido') + ' · ' + g.programa}))
      .sort((a, b) => a.titulo.localeCompare(b.titulo));
  }

  function periodoDe(g) {
    const {totales, grafico} = g.archivos;
    const fechas = ((totales || grafico || {}).filas || []).map((r) => r['Fecha']).filter((x) => /^\d{4}-\d\d-\d\d/.test(x)).sort();
    let desde = fechas[0], hasta = fechas[fechas.length - 1];
    if (!desde) { // YouTube pone las fechas en el nombre del ZIP
      const m = Object.values(g.archivos).map((a) => /(\d{4}-\d\d-\d\d)[_ ](\d{4}-\d\d-\d\d)/.exec(a.ruta)).find(Boolean);
      if (m) [, desde, hasta] = m;
    }
    return desde ? {desde, hasta, dias: Math.round((Date.parse(hasta) - Date.parse(desde)) / DIA) + 1} : null;
  }

  const textoPeriodo = (p) => (!p ? 'período no informado' : p.desde === p.hasta ? Plantillas.fechaLarga(p.desde)
    : `${Plantillas.fechaLarga(p.desde)} al ${Plantillas.fechaLarga(p.hasta)} (${p.dias} días)`);

  // ---------------------------------------------------------------- Piezas de la página
  function seccion(raiz, titulo, bajada) {
    const s = el('div', 'sc-card');
    s.append(el('h2', 'sc-h3', titulo));
    if (bajada) s.append(el('p', 'sc-what', bajada));
    raiz.append(s);
    return s;
  }
  function tarjetas(raiz, lista) {
    const g = el('div', 'sc-kpis sc-kpis-sm');
    for (const [titulo, valor, detalle] of lista) {
      const t = el('div', 'sc-card sc-kpi');
      t.append(el('div', 'sc-kpi-l', titulo), el('div', 'sc-kpi-v', valor));
      if (detalle) t.append(el('div', 'sc-kpi-d', detalle));
      g.append(t);
    }
    raiz.append(g);
  }
  function tabla(donde, columnas, filas) {
    const t = el('table', 'sc-table');
    const cab = t.createTHead().insertRow();
    columnas.forEach((c, i) => cab.append(el('th', i ? 'num' : '', c)));
    const cuerpo = t.createTBody();
    for (const fila of filas) {
      const tr = cuerpo.insertRow();
      fila.forEach((v, i) => tr.append(el('td', i ? 'num' : 'sc-wrap', v)));
    }
    const marco = el('div', 'sc-table-wrap');
    marco.append(t);
    donde.append(marco);
  }
  function lista(donde, frases) {
    const ul = el('ul', 'sp-list');
    for (const x of frases.filter(Boolean)) ul.append(el('li', '', x));
    donde.append(ul);
  }
  // Los gráficos se dibujan cuando la página ya está armada (necesitan conocer el ancho)
  function grafico(donde, pendientes, dibujo) {
    const c = el('div', 'sc-chart');
    donde.append(c);
    pendientes.push(() => dibujo(c));
  }

  // Agrupa valores diarios por día, semana o mes según el largo del período
  function serie(filas, dias) {
    const paso = dias <= 62 ? 'día' : dias <= 200 ? 'semana' : 'mes';
    const inicio = (s) => {
      const d = new Date(s + 'T00:00:00Z');
      if (paso === 'semana') d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
      if (paso === 'mes') d.setUTCDate(1);
      return d.getTime();
    };
    const puntos = d3.rollups(filas, (rs) => suma(rs, 'Vistas interesadas'), (r) => inicio(r['Fecha']))
      .map(([t, valor]) => ({d: new Date(t), valor})).sort((a, b) => a.d - b.d);
    return {paso, puntos};
  }

  function evolucion(raiz, pendientes, g) {
    const t = g.archivos.totales;
    if (!t || !g.periodo) return;
    const diario = t.filas.filter((r) => r['Fecha']);
    if (diario.length < 2) return;
    const {paso, puntos} = serie(diario, g.periodo.dias);
    const s = seccion(raiz, 'Cómo evolucionaron las vistas interesadas', `Suma por ${paso}.${paso !== 'día' ? ' El primero y el último pueden estar incompletos.' : ''}`);
    grafico(s, pendientes, (c) => Tablas.linea(c, puntos, (v) => f('short', v)));
    const total = suma(diario, 'Vistas interesadas');
    const pico = diario.reduce((a, r) => (num(r['Vistas interesadas']) > num(a['Vistas interesadas']) ? r : a), diario[0]);
    const frases = [];
    if (total) frases.push(`El mejor día fue el ${Plantillas.fechaLarga(pico['Fecha'])}, con ${f('int', num(pico['Vistas interesadas']))} vistas interesadas (${f('pct', pct(num(pico['Vistas interesadas']), total))} del período).`);
    if (diario.length >= 14) {
      const m = Math.floor(diario.length / 2);
      const a = d3.mean(diario.slice(0, m), (r) => num(r['Vistas interesadas'])), b = d3.mean(diario.slice(-m), (r) => num(r['Vistas interesadas']));
      if (a) frases.push(`En la segunda mitad del período el promedio diario ${b > a * 1.1 ? 'subió' : b < a * 0.9 ? 'bajó' : 'se mantuvo parecido'}: de ${f('int', a)} a ${f('int', b)}.`);
    }
    if (diario.length >= 21 && total) {
      const porDia = d3.range(7).map((n) => suma(diario.filter((r) => new Date(r['Fecha'] + 'T00:00:00Z').getUTCDay() === n), 'Vistas interesadas'));
      const n = d3.maxIndex(porDia);
      if (pct(porDia[n], total) >= 25) frases.push(`Los ${DIAS[n]} concentran el ${f('pct', pct(porDia[n], total))} de las vistas interesadas.`);
    }
    lista(s, frases);
  }

  // ---------------------------------------------------------------- Informe de contenido
  function contenido(raiz, pendientes, g) {
    const t = g.archivos.tabla;
    if (t) {
      const total = t.filas.find((r) => r['Contenido'] === 'Total');
      const videos = t.filas.filter((r) => r['Contenido'] !== 'Total' && r['Título del video']);
      const hay = (c) => videos.length && c in videos[0];
      const tot = (c) => (total && total[c] !== '' && total[c] != null ? num(total[c]) : suma(videos, c));
      const cortado = t.filas.some((r) => /^Mostrando los/.test(r['Contenido']));
      const vi = tot('Vistas interesadas');
      const esShort = (r) => num(r['Duración']) <= window.CONFIG.maxDuracionShort;
      const cortos = videos.filter(esShort), largos = videos.filter((r) => !esShort(r));
      tarjetas(raiz, [
        ['Videos en la tabla', f('int', videos.length), `${cortos.length} Shorts y ${largos.length} largos`],
        hay('Vistas interesadas') && ['Vistas interesadas', f('int', vi)],
        hay('Vistas') && ['Vistas', f('int', tot('Vistas'))],
        hay('Horas de reproducción') && ['Horas de reproducción', f('int', tot('Horas de reproducción'))],
        hay('Suscriptores') && ['Suscriptores netos', f('signed', tot('Suscriptores'))],
        hay('Impresiones de miniaturas') && ['CTR de miniaturas', f('pct2', tot('Tasa de clics de las miniaturas (%)')), `${f('int', tot('Impresiones de miniaturas'))} impresiones`],
        hay('Me gusta') && ['Me gusta', f('int', tot('Me gusta'))],
      ].filter(Boolean));
      if (cortado) raiz.append(el('p', 'sc-note', 'YouTube cortó esta tabla en 500 videos. Las tarjetas usan la fila "Total"; los rankings y la comparación de formatos, solo los 500 listados.'));

      const resumen = seccion(raiz, 'Lo principal');
      const top = videos.slice().sort((a, b) => num(b['Vistas interesadas']) - num(a['Vistas interesadas']));
      const horasC = suma(cortos, 'Horas de reproducción'), horasL = suma(largos, 'Horas de reproducción');
      const viC = suma(cortos, 'Vistas interesadas'), viL = suma(largos, 'Vistas interesadas');
      const nuevos = g.periodo ? videos.filter((r) => { const d = Procesar.fecha(r['Tiempo de publicación del video']); return d && d >= g.periodo.desde && d <= g.periodo.hasta; }) : null;
      lista(resumen, [
        top[0] && `El video más visto fue «${top[0]['Título del video']}», con ${f('int', num(top[0]['Vistas interesadas']))} vistas interesadas.`,
        cortos.length && largos.length && `Los Shorts traen el ${f('pct', pct(viC, viC + viL))} de las vistas interesadas y el ${f('pct', pct(horasC, horasC + horasL))} de las horas.`,
        top.length >= 20 && `Los 10 videos más vistos suman el ${f('pct', pct(suma(top.slice(0, 10), 'Vistas interesadas'), suma(videos, 'Vistas interesadas')))} de las vistas interesadas de la tabla.`,
        nuevos && `${nuevos.length} videos se publicaron dentro del período y suman ${f('int', suma(nuevos, 'Vistas interesadas'))} vistas interesadas; el resto (${videos.length - nuevos.length}) es anterior y suma ${f('int', suma(videos, 'Vistas interesadas') - suma(nuevos, 'Vistas interesadas'))}.`,
      ]);
      evolucion(raiz, pendientes, g);

      for (const [titulo, grupo] of [['Contenidos largos más vistos', largos], ['Shorts más vistos', cortos]]) {
        if (!grupo.length) continue;
        const s = seccion(raiz, titulo);
        tabla(s, ['Video', 'Publicado', 'Vistas int.', 'Horas', 'Vista media', 'Suscriptores'],
          grupo.slice().sort((a, b) => num(b['Vistas interesadas']) - num(a['Vistas interesadas'])).slice(0, 10).map((r) => [
            r['Título del video'], SC.fecha(Procesar.fecha(r['Tiempo de publicación del video'])), f('int', num(r['Vistas interesadas'])),
            f('d1', num(r['Horas de reproducción'])), SC.mmss(seg(r['Duración promedio de vistas'])), f('signed', num(r['Suscriptores']))]));
      }

      // Solo videos con impresiones suficientes: con pocas, el CTR no dice nada
      const conImp = videos.filter((r) => num(r['Impresiones de miniaturas']) >= 500).sort((a, b) => num(b['Tasa de clics de las miniaturas (%)']) - num(a['Tasa de clics de las miniaturas (%)']));
      if (conImp.length >= 6) {
        const s = seccion(raiz, 'Títulos y miniaturas', 'Videos con al menos 500 impresiones: los 5 con más clics y los 5 con menos.');
        tabla(s, ['Video', 'CTR', 'Impresiones'], [...conImp.slice(0, 5), ...conImp.slice(-5).filter((r) => !conImp.slice(0, 5).includes(r))]
          .map((r) => [r['Título del video'], f('pct2', num(r['Tasa de clics de las miniaturas (%)'])), f('int', num(r['Impresiones de miniaturas']))]));
      }

      const vivos = videos.filter((r) => num(r['Horas de transmisión']) > 0);
      if (vivos.length) {
        const s = seccion(raiz, 'Participación en los vivos', `${vivos.length} transmisiones: ${f('int', suma(vivos, 'Mensajes de chat'))} mensajes de chat y ${f('int', suma(vivos, 'Reacciones'))} reacciones.`);
        tabla(s, ['Transmisión', 'Chat', 'Reacciones', 'Me gusta'], vivos.slice().sort((a, b) => num(b['Mensajes de chat']) - num(a['Mensajes de chat'])).slice(0, 10)
          .map((r) => [r['Título del video'], f('int', num(r['Mensajes de chat'])), f('int', num(r['Reacciones'])), f('int', num(r['Me gusta']))]));
      }
    } else evolucion(raiz, pendientes, g);

    const gr = g.archivos.grafico;
    if (gr && g.periodo && g.periodo.dias > 1) {
      const porVideo = d3.groups(gr.filas.filter((r) => r['Fecha']), (r) => r['Título del video'])
        .sort((a, b) => suma(b[1], 'Vistas interesadas') - suma(a[1], 'Vistas interesadas')).slice(0, 5);
      const s = seccion(raiz, 'Día a día de los videos destacados', `YouTube solo exporta esta evolución para algunos videos (${porVideo.length} en este archivo).`);
      for (const [titulo, filas] of porVideo) {
        const {puntos} = serie(filas, g.periodo.dias);
        s.append(el('p', 'sc-read', `${titulo} · ${f('int', suma(filas, 'Vistas interesadas'))} vistas interesadas`));
        grafico(s, pendientes, (c) => Tablas.linea(c, puntos, (v) => f('short', v)));
      }
    }
  }

  // ---------------------------------------------------------------- Informe de fuentes de tráfico
  const EXPLICA = {
    'Externas': 'links compartidos fuera de YouTube: WhatsApp, redes, webs',
    'Funciones de exploración': 'recomendaciones en el inicio y suscripciones',
    'Búsqueda de YouTube': 'gente que lo buscó',
    'Canales de usuario': 'entradas desde la página del canal',
    'Videos sugeridos': 'recomendaciones junto a otros videos',
    'Feed de Shorts': 'el carrusel vertical de Shorts',
    'Directa o desconocida': 'link directo u origen no informado',
  };
  const nombreF = (x) => ({'Funciones de exploración': 'Inicio / Exploración', 'Externas': 'Fuentes externas', 'Canales de usuario': 'Página del canal'}[x] || x);

  function fuentes(raiz, pendientes, g) {
    const t = g.archivos.tabla;
    if (t) {
      const total = t.filas.find((r) => r['Fuente de tráfico'] === 'Total') || {};
      const filas = t.filas.filter((r) => r['Fuente de tráfico'] && r['Fuente de tráfico'] !== 'Total' && !/^Mostrando/.test(r['Fuente de tráfico']))
        .sort((a, b) => num(b['Vistas interesadas']) - num(a['Vistas interesadas']));
      const vi = suma(filas, 'Vistas interesadas'), horas = suma(filas, 'Horas de reproducción');
      tarjetas(raiz, [
        ['Vistas interesadas', f('int', num(total['Vistas interesadas']) || vi)],
        ['Vistas', f('int', num(total['Vistas']) || suma(filas, 'Vistas'))],
        ['Horas de reproducción', f('int', num(total['Horas de reproducción']) || horas)],
        ['Duración media de vista', SC.mmss(seg(total['Duración promedio de vistas']))],
        ['CTR de miniaturas', total['Tasa de clics de las miniaturas (%)'] ? f('pct2', num(total['Tasa de clics de las miniaturas (%)'])) : '—', `${f('int', num(total['Impresiones de miniaturas']))} impresiones`],
      ]);
      if (filas.length && vi) {
        const s = seccion(raiz, 'Lo principal');
        const p = filas[0];
        const relevantes = filas.filter((r) => pct(num(r['Vistas interesadas']), vi) >= 3);
        const ret = relevantes.reduce((a, r) => (seg(r['Duración promedio de vistas']) > seg(a['Duración promedio de vistas']) ? r : a), relevantes[0]);
        const conCtr = relevantes.filter((r) => num(r['Impresiones de miniaturas']) > 0).sort((a, b) => num(b['Tasa de clics de las miniaturas (%)']) - num(a['Tasa de clics de las miniaturas (%)']));
        const frase = (r) => nombreF(r['Fuente de tráfico']);
        lista(s, [
          `La vía principal es ${frase(p)}${EXPLICA[p['Fuente de tráfico']] ? ' (' + EXPLICA[p['Fuente de tráfico']] + ')' : ''}: ${f('pct', pct(num(p['Vistas interesadas']), vi))} de las vistas interesadas y ${f('pct', pct(num(p['Horas de reproducción']), horas))} de las horas.`,
          filas.length >= 3 && `Las tres primeras vías suman el ${f('pct', pct(suma(filas.slice(0, 3), 'Vistas interesadas'), vi))}.`,
          ret && `Donde más se quedan: ${frase(ret)}, con ${SC.mmss(seg(ret['Duración promedio de vistas']))} de vista media.`,
          conCtr.length > 1 && `La miniatura funciona mejor en ${frase(conCtr[0])} (CTR ${f('pct2', num(conCtr[0]['Tasa de clics de las miniaturas (%)']))}) y peor en ${frase(conCtr[conCtr.length - 1])} (${f('pct2', num(conCtr[conCtr.length - 1]['Tasa de clics de las miniaturas (%)']))}).`,
        ]);
        const b = seccion(raiz, 'Vistas interesadas por fuente', 'Porcentaje sobre el total.');
        grafico(b, pendientes, (c) => Tablas.barras(c, filas.slice(0, 10).map((r) => ({nombre: nombreF(r['Fuente de tráfico']), valor: pct(num(r['Vistas interesadas']), vi)})), (v) => f('pct', v)));
        const d = seccion(raiz, 'Detalle por fuente');
        tabla(d, ['Fuente', 'Vistas int.', '% vistas', '% horas', 'Vista media', 'CTR'], filas.map((r) => [
          nombreF(r['Fuente de tráfico']), f('int', num(r['Vistas interesadas'])), f('pct', pct(num(r['Vistas interesadas']), vi)),
          f('pct', pct(num(r['Horas de reproducción']), horas)), SC.mmss(seg(r['Duración promedio de vistas'])),
          r['Tasa de clics de las miniaturas (%)'] ? f('pct2', num(r['Tasa de clics de las miniaturas (%)'])) : '—']));
      }
    }
    evolucion(raiz, pendientes, g);
    const gr = g.archivos.grafico;
    if (gr && g.periodo && g.periodo.dias > 1) {
      const por = d3.groups(gr.filas.filter((r) => r['Fecha']), (r) => r['Fuente de tráfico'])
        .sort((a, b) => suma(b[1], 'Vistas interesadas') - suma(a[1], 'Vistas interesadas')).slice(0, 4);
      const s = seccion(raiz, 'Evolución de las principales vías', 'Cada gráfico tiene su propia escala.');
      const rejilla = el('div', 'sc-two');
      s.append(rejilla);
      for (const [nombre, filas] of por) {
        const caja = el('div');
        caja.append(el('p', 'sc-read', nombreF(nombre)));
        rejilla.append(caja);
        const {puntos} = serie(filas, g.periodo.dias);
        grafico(caja, pendientes, (c) => Tablas.linea(c, puntos, (v) => f('short', v)));
      }
    }
  }

  function mostrar(app, g) {
    const raiz = el('div', 'sc');
    const head = el('header', 'sc-head');
    head.append(el('p', 'sc-kicker', `${window.CONFIG.canal} · YouTube · ${textoPeriodo(g.periodo)}`), el('h1', 'sc-h1', g.titulo),
      el('p', 'sc-method', 'Archivos analizados: ' + Object.values(g.archivos).map((a) => a.ruta).join(' · ')));
    if (!g.periodo) head.append(el('p', 'sc-note', 'Para saber el período, subí también el "Totales.csv" o el "Datos del gráfico.csv" de la misma descarga.'));
    if (g.repetidos.length) head.append(el('p', 'sc-note', 'Había archivos repetidos; no usé: ' + g.repetidos.join(', ')));
    raiz.append(head);
    const pendientes = [];
    (g.tipo === 'fuentes' ? fuentes : contenido)(raiz, pendientes, g);
    app.replaceChildren(raiz);
    pendientes.forEach((d) => d());
  }

  return {agrupar, mostrar, textoPeriodo};
})();
