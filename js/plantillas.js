// Plantillas HTML de los informes. Los textos que dependen de los datos se arman acá,
// a partir de los cálculos, para que cambien solos cuando se cargan CSV nuevos.

window.Plantillas = (() => {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const enc = (s) => String(s).replace(/%/g, '%25').replace(/&/g, '%26').replace(/=/g, '%3D');
  const f = (kind, v) => SC.fmt(kind, v);
  const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MESES_N = {Ene: 'enero', Feb: 'febrero', Mar: 'marzo', Abr: 'abril', May: 'mayo', Jun: 'junio', Jul: 'julio', Ago: 'agosto', Sep: 'septiembre', Oct: 'octubre', Nov: 'noviembre', Dic: 'diciembre'};
  const fechaLarga = (iso) => { if (!iso) return '—'; const [y, m, d] = iso.split('-').map(Number); return d + ' de ' + MESES_L[m - 1] + ' de ' + y; };
  const periodo = (meta) => meta.desde && meta.hasta ? `${fechaLarga(meta.desde).replace(/ de \d{4}$/, meta.desde.slice(0, 4) === meta.hasta.slice(0, 4) ? '' : '$&')} al ${fechaLarga(meta.hasta)}` : 'año ' + meta.anio;
  const val = (id) => dash.value(id) || [];

  // Un número que se dibuja desde los datos
  function N(source, field, opts = {}) {
    const where = opts.where ? ` data-where="${esc(opts.where)}"` : ` data-row="${opts.row || 0}"`;
    const tag = opts.tag || 'b';
    return `<${tag} data-draw="num" data-source="${source}" data-field="${field}"${where}${opts.fmt ? ` data-fmt="${opts.fmt}"` : ''}${opts.lvl ? ` data-lvl="${opts.lvl}"` : ''}${opts.cls ? ` class="${opts.cls}"` : ''}>—</${tag}>`;
  }
  const wP = (p) => 'programa=' + enc(p);
  const vivos = () => window.CONFIG.programas.filter((p) => p.tipo === 'vivo' && val('comunidad').some((r) => r.programa === p.nombre));
  const leader = (rows, k, dir = 1) => rows.reduce((a, r) => (r[k] != null && (a == null || dir * r[k] > dir * a[k]) ? r : a), null);
  const lista = (xs) => xs.length <= 1 ? xs.join('') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1];

  // ---------------------------------------------------------------- Informe general
  function general(meta) {
    const C = window.CONFIG;
    const mensual = val('mensual');
    const mejorMes = leader(mensual, 'vistas_interesadas');
    const fc = val('fuentes_canal');
    const hay = (fuente) => fc.some((r) => r.fuente === fuente);
    const progs = val('programas');
    const reg = progs.filter((r) => r.tipo === 'Programa en vivo');
    const lid = leader(reg, 'vi_prom'), conv = leader(reg, 'subs_100'), ret = leader(reg, 'vista_media_seg'), ctrBajo = leader(reg, 'ctr', -1);
    const extremo = Math.max(1, Math.round(reg.length * 2 / 7));
    const chicos = progs.filter((r) => r.episodios < 5).map((r) => `${esc(r.programa)} (${r.episodios})`);
    const opciones = progs.map((r) => `<option>${esc(r.programa)}</option>`).join('');
    const sel = dash.params().programa || (progs[0] && progs[0].programa) || '';
    const fuentesLectura = [];
    if (hay('Feed de Shorts')) fuentesLectura.push(`<p class="sc-read">El <b>Feed de Shorts</b> trae el ${N('fuentes_canal', 'pct_vi', {where: 'fuente=Feed de Shorts', fmt: 'pct'})} de las vistas interesadas pero el ${N('fuentes_canal', 'pct_horas', {where: 'fuente=Feed de Shorts', fmt: 'pct'})} de las horas: mucha gente, poco tiempo.</p>`);
    if (hay('Funciones de exploración')) fuentesLectura.push(`<p class="sc-read"><b>Inicio / Exploración</b> aporta el ${N('fuentes_canal', 'pct_horas', {where: 'fuente=Funciones de exploración', fmt: 'pct'})} del tiempo visto, con un CTR de ${N('fuentes_canal', 'ctr', {where: 'fuente=Funciones de exploración', fmt: 'pct2'})}. Que YouTube nos recomiende en la portada depende de que los videos retengan.</p>`);
    fuentesLectura.push('<p class="sc-read"><b>Fuentes externas</b> (WhatsApp, Instagram) y <b>Búsqueda</b> reflejan la difusión propia y que los títulos responden a lo que la gente busca.</p>');
    if (hay('Videos sugeridos')) fuentesLectura.push(`<p class="sc-read">En <b>Videos sugeridos</b> la miniatura aparece mucho pero pocos tocan: CTR de ${N('fuentes_canal', 'ctr', {where: 'fuente=Videos sugeridos', fmt: 'pct2'})}.</p>`);

    const kpi = (id, label, field, fmt, desc) => `
    <div class="sc-card sc-kpi" id="${id}">
      <div class="sc-kpi-l">${label}</div>
      ${N('kpis', field, {fmt, tag: 'div', cls: 'sc-kpi-v'})}
      <div class="sc-kpi-d">${desc}</div>
    </div>`;

    return `
<div class="sc" lang="es">
<header class="sc-head" id="inicio">
  <p class="sc-kicker">${esc(C.canal)} · YouTube · ${esc(periodo(meta))}</p>
  <h1 class="sc-h1">Métricas de YouTube ${meta.anio}</h1>
  <p class="sc-lede">Los ${N('kpis', 'piezas')} contenidos publicados en ${meta.anio} sumaron ${N('kpis', 'vistas_interesadas')} vistas interesadas (el ${N('kpis', 'pct_vi_canal', {fmt: 'pct'})} de todo el canal) y ${N('kpis', 'subs_netos', {fmt: 'signed'})} suscriptores netos. Los Shorts traen el ${N('mix', 'pct_short', {where: 'clave=vistas_interesadas', fmt: 'pct'})} de las vistas interesadas y el ${N('mix', 'pct_short', {where: 'clave=horas', fmt: 'pct'})} de las horas.</p>
  <p class="sc-method">Criterio: salvo donde se indica, todo se calcula solo sobre contenidos <b>publicados en ${meta.anio}</b>, para medir la producción del año y no las vistas residuales de videos anteriores. Un <b>Short</b> es todo contenido de hasta ${C.maxDuracionShort} segundos.</p>
</header>

<section class="sc-sec" id="foto-general">
  <h2 class="sc-h2">1. Foto general del año</h2>
  <p class="sc-what">Cada tarjeta es una métrica de YouTube Studio sumada sobre lo publicado en ${meta.anio}. Debajo del número, qué significa en la práctica.</p>
  <div class="sc-kpis">
    ${kpi('kpi-piezas', 'Piezas publicadas', 'piezas', 'int', `${N('kpis', 'shorts', {tag: 'span'})} Shorts y ${N('kpis', 'largos', {tag: 'span'})} contenidos largos (vivos, especiales, columnas).`)}
    ${kpi('kpi-impresiones', 'Impresiones', 'impresiones', 'int', 'Veces que YouTube mostró una miniatura nuestra en la pantalla de alguien. Es la gente que pasa por la vidriera.')}
    ${kpi('kpi-ctr', 'Tasa de clics (CTR)', 'ctr', 'pct2', 'De cada 100 impresiones, cuántas terminaron en clic. Mide cuánto atraen la miniatura y el título.')}
    ${kpi('kpi-vistas', 'Vistas', 'vistas', 'int', 'Toda reproducción iniciada, aunque la persona se haya ido a los dos segundos o haya deslizado el Short.')}
    ${kpi('kpi-vi', 'Vistas interesadas', 'vistas_interesadas', 'int', `Reproducciones en las que la persona se quedó mirando. Son el ${N('kpis', 'pct_interesadas', {tag: 'span', fmt: 'pct'})} de las vistas: la medida más fiel de audiencia real.`)}
    ${kpi('kpi-horas', 'Horas de reproducción', 'horas', 'h', 'Tiempo total que la audiencia pasó mirando. Es lo que más pesa para que YouTube recomiende el canal.')}
    ${kpi('kpi-vm', 'Duración media de vista', 'vista_media_seg', 'dur', 'Minutos que se queda, en promedio, cada vista interesada (mezcla Shorts cortos y vivos largos).')}
    ${kpi('kpi-subs', 'Suscriptores netos', 'subs_netos', 'signed', `${N('kpis', 'subs_ganados', {tag: 'span'})} altas menos ${N('kpis', 'subs_perdidos', {tag: 'span'})} bajas generadas desde estos contenidos.`)}
    ${kpi('kpi-interaccion', 'Interacción', 'me_gusta', 'int', `"Me gusta", más ${N('kpis', 'chat', {tag: 'span'})} mensajes de chat y ${N('kpis', 'reacciones', {tag: 'span'})} reacciones durante los vivos.`)}
  </div>
</section>

<section class="sc-sec" id="evolucion">
  <h2 class="sc-h2">2. Evolución en el tiempo</h2>
  <div class="sc-two">
    <div class="sc-card">
      <h3 class="sc-h3">Vistas interesadas por semana · todo el canal</h3>
      <p class="sc-what">Fecha en que se miró, no en que se publicó. Incluye videos de cualquier año. Sirve para ver picos de audiencia y cuándo el canal "se movió".</p>
      <div class="sc-chart" data-draw="semanal" style="min-height:260px"></div>
      <p class="sc-read">La primera y la última semana pueden estar incompletas.</p>
    </div>
    <div class="sc-card">
      <h3 class="sc-h3">Vistas interesadas según el mes de publicación</h3>
      <p class="sc-what">Cada barra suma lo que rindió todo lo publicado ese mes, hasta hoy. Debajo, cuántas piezas se publicaron.</p>
      <div class="sc-legend"><span><i class="sc-sw sc-sw-0"></i>Largos</span><span><i class="sc-sw sc-sw-1"></i>Shorts</span></div>
      <div class="sc-chart" data-draw="mensual" style="min-height:300px"></div>
      ${mejorMes && mejorMes.vistas_interesadas ? `<p class="sc-read">El mes de publicación que más rindió fue <b>${MESES_N[mejorMes.mes]}</b>: ${N('mensual', 'vistas_interesadas', {where: 'mes=' + mejorMes.mes})} vistas interesadas con ${N('mensual', 'piezas', {where: 'mes=' + mejorMes.mes})} piezas publicadas. Los meses más recientes todavía siguen sumando vistas, así que comparan en desventaja.</p>` : ''}
    </div>
  </div>
</section>

<section class="sc-sec" id="formatos">
  <h2 class="sc-h2">3. Shorts vs. contenidos largos</h2>
  <div class="sc-card">
    <h3 class="sc-h3">Qué parte de cada métrica aporta cada formato</h3>
    <p class="sc-what">Cada barra es el 100 % de una métrica. Si los dos formatos rindieran igual, todas las barras estarían cortadas en el mismo lugar que "Piezas publicadas".</p>
    <div class="sc-legend"><span><i class="sc-sw sc-sw-1"></i>Shorts</span><span><i class="sc-sw sc-sw-0"></i>Largos</span></div>
    <div class="sc-chart" data-draw="mix" style="min-height:220px"></div>
    <p class="sc-read">Los Shorts traen el ${N('mix', 'pct_short', {where: 'clave=vistas_interesadas', fmt: 'pct'})} de las vistas interesadas, con una vista media de ${N('formatos', 'vista_media_seg', {where: 'formato=Short', fmt: 'dur'})}. Los largos concentran el ${N('mix', 'pct_largo', {where: 'clave=horas', fmt: 'pct'})} de las horas. Para sumar un suscriptor, un Short necesita en promedio ${N('formatos', 'vi_por_sub', {where: 'formato=Short'})} vistas interesadas; un contenido largo, ${N('formatos', 'vi_por_sub', {where: 'formato=Largo'})}.</p>
  </div>
</section>

<section class="sc-sec" id="fuentes">
  <h2 class="sc-h2">4. ¿Por dónde llega la audiencia?</h2>
  <div class="sc-two sc-two-wide">
    <div class="sc-card">
      <h3 class="sc-h3">Peso de cada fuente en vistas y en horas · todo el canal</h3>
      <p class="sc-what">Una fuente de tráfico es el camino por el que alguien llegó al video. Comparar las dos barras muestra si esa vía trae gente que se queda (más horas que vistas) o gente de paso.</p>
      <div class="sc-legend"><span><i class="sc-sw sc-sw-0"></i>% de vistas interesadas</span><span><i class="sc-sw sc-sw-1"></i>% de horas vistas</span></div>
      <div class="sc-chart" data-draw="fuentes" style="min-height:420px"></div>
    </div>
    <div class="sc-card">
      <h3 class="sc-h3">Cómo leerlo</h3>
      ${fuentesLectura.join('\n      ')}
      <p class="sc-note">Este cuadro es de todo el canal, incluidos videos de años anteriores: YouTube no exporta las fuentes filtradas por fecha de publicación.</p>
    </div>
  </div>
  <div class="sc-card">
    <h3 class="sc-h3">Detalle de fuentes de tráfico</h3>
    <div class="sc-table-wrap">
      <table class="sc-table">
        <thead><tr><th>Fuente</th><th>Qué es</th><th class="num">Vistas int.</th><th class="num">%</th><th class="num">Horas</th><th class="num">%</th><th class="num">Vista media</th><th class="num">CTR</th></tr></thead>
        <tbody data-draw="fuentes_table"></tbody>
      </table>
    </div>
    <p class="sc-note">El CTR solo existe donde hay miniatura para tocar: en el Feed de Shorts el video arranca solo, y en externas el clic ocurre fuera de YouTube.</p>
  </div>
</section>

<section class="sc-sec" id="programas">
  <h2 class="sc-h2">5. Comparativo de programas</h2>
  <p class="sc-what">Los programas tienen distinta cantidad de episodios, así que para compararlos se usan promedios <b>por episodio</b> y tasas, no totales. Solo episodios publicados en ${meta.anio}.</p>
  <div class="sc-card">
    <h3 class="sc-h3">Cómo leer los colores</h3>
    <div class="sp-legend"><span class="sp-pill lvl-alto">Alto</span><span class="sp-pill lvl-medio">Medio</span><span class="sp-pill lvl-bajo">Bajo</span></div>
    <p class="sc-what"><b>En los gráficos, la tabla y las tarjetas de programa</b>, cada programa en vivo se compara con los demás programas en vivo: los ${extremo} mejores en esa métrica van en verde, los del medio en amarillo y los ${extremo} últimos en rojo. Los formatos complementarios van en gris porque tienen otro formato y, a veces, pocas piezas. <b>En el gráfico y la tabla de emisiones del programa elegido</b>, cada emisión se compara con las demás del mismo programa: el tercio superior en verde, el medio en amarillo y el inferior en rojo. Rojo no significa "malo": significa "por debajo del resto".</p>
  </div>
  <div class="sc-four">
    <div class="sc-card"><h3 class="sc-h3">Vistas interesadas por episodio</h3><p class="sc-what">Alcance real de cada emisión.</p>
      <div class="sc-chart" data-draw="hbar" data-source="programas" data-field="vi_prom" data-label="programa" data-fmt="d1" data-hl="1" data-lvl="1" data-name="Promedio por episodio" data-extra="vi_mediana|Mediana|d1;episodios|Episodios|int" style="min-height:400px"></div></div>
    <div class="sc-card"><h3 class="sc-h3">Horas vistas por episodio</h3><p class="sc-what">Profundidad: cuánto tiempo total genera cada emisión.</p>
      <div class="sc-chart" data-draw="hbar" data-source="programas" data-field="horas_prom" data-label="programa" data-fmt="d1" data-hl="1" data-lvl="1" data-name="Horas por episodio" data-extra="horas|Horas totales|int" style="min-height:400px"></div></div>
    <div class="sc-card"><h3 class="sc-h3">Suscriptores cada 100 vistas interesadas</h3><p class="sc-what">Conversión: qué tanto el programa convierte audiencia en comunidad.</p>
      <div class="sc-chart" data-draw="hbar" data-source="programas" data-field="subs_100" data-label="programa" data-fmt="d2" data-color="1" data-hl="1" data-lvl="1" data-name="Subs cada 100 vistas int." data-extra="subs_netos|Suscriptores netos|signed" style="min-height:400px"></div></div>
    <div class="sc-card"><h3 class="sc-h3">CTR de la miniatura</h3><p class="sc-what">Atractivo de portada y título (ponderado por impresiones).</p>
      <div class="sc-chart" data-draw="hbar" data-source="programas" data-field="ctr" data-label="programa" data-fmt="pct2" data-color="1" data-hl="1" data-lvl="1" data-name="CTR" data-extra="impresiones|Impresiones|int" style="min-height:400px"></div></div>
  </div>
  ${lid ? `<div class="sc-card">
    <h3 class="sc-h3">Cómo leerlo</h3>
    <p class="sc-read">Entre los programas en vivo, <b>${esc(lid.programa)}</b> lidera en alcance con ${N('programas', 'vi_prom', {where: wP(lid.programa), fmt: 'd1'})} vistas interesadas por emisión. <b>${esc(conv.programa)}</b> es el que mejor convierte: ${N('programas', 'subs_100', {where: wP(conv.programa), fmt: 'd2'})} suscriptores cada 100 vistas interesadas. <b>${esc(ret.programa)}</b> retiene más tiempo a cada espectador (${N('programas', 'vista_media_seg', {where: wP(ret.programa), fmt: 'dur'})} de vista media), y <b>${esc(ctrBajo.programa)}</b> tiene el CTR más bajo (${N('programas', 'ctr', {where: wP(ctrBajo.programa), fmt: 'pct2'})}): ahí la mejora pasa por miniaturas y títulos.</p>
    <p class="sc-note">${chicos.length ? `Con pocos episodios los promedios son menos estables: ${lista(chicos)}. ` : ''}Si promedio y mediana se separan mucho, un episodio puntual infla el promedio.</p>
  </div>` : ''}
  <div class="sc-card">
    <h3 class="sc-h3">Tabla comparativa</h3>
    <div class="sc-table-wrap">
      <table class="sc-table">
        <thead><tr><th>Programa</th><th class="num">Ep.</th><th class="num">Vistas int.</th><th class="num">Prom./ep.</th><th class="num">Mediana</th><th class="num">Horas/ep.</th><th class="num">Vista media</th><th class="num">% visto</th><th class="num">Subs</th><th class="num">Subs/100</th><th class="num">Impresiones</th><th class="num">CTR</th></tr></thead>
        <tbody data-draw="prog_table"></tbody>
      </table>
    </div>
  </div>
</section>

<section class="sc-sec" id="detalle">
  <h2 class="sc-h2">6. Informe por programa</h2>
  <div class="sc-picker">
    <label for="prog-select">Programa</label>
    <select class="dash-select" id="prog-select" aria-label="Programa">${opciones.replace(`<option>${esc(sel)}</option>`, `<option selected>${esc(sel)}</option>`)}</select>
  </div>
  <div class="sc-kpis sc-kpis-sm">
    <div class="sc-card sc-kpi"><div class="sc-kpi-l">Episodios</div>${N('programa_sel', 'episodios', {tag: 'div', cls: 'sc-kpi-v'})}</div>
    <div class="sc-card sc-kpi sp-kpi"><div class="sc-kpi-l">Vistas interesadas</div>${N('programa_sel', 'vistas_interesadas', {tag: 'div', cls: 'sc-kpi-v', lvl: 'nivel_vi_prom'})}<div class="sc-kpi-d">${N('programa_sel', 'vi_prom', {tag: 'span', fmt: 'd1'})} por episodio</div></div>
    <div class="sc-card sc-kpi sp-kpi"><div class="sc-kpi-l">Horas vistas</div>${N('programa_sel', 'horas', {tag: 'div', cls: 'sc-kpi-v', fmt: 'h', lvl: 'nivel_horas_prom'})}<div class="sc-kpi-d">${N('programa_sel', 'horas_prom', {tag: 'span', fmt: 'd1'})} h por episodio</div></div>
    <div class="sc-card sc-kpi sp-kpi"><div class="sc-kpi-l">Vista media</div>${N('programa_sel', 'vista_media_seg', {tag: 'div', cls: 'sc-kpi-v', fmt: 'dur', lvl: 'nivel_vista_media_seg'})}<div class="sc-kpi-d">${N('programa_sel', 'pct_reproducido', {tag: 'span', fmt: 'pct'})} de cada emisión</div></div>
    <div class="sc-card sc-kpi sp-kpi"><div class="sc-kpi-l">Suscriptores netos</div>${N('programa_sel', 'subs_netos', {tag: 'div', cls: 'sc-kpi-v', fmt: 'signed', lvl: 'nivel_subs_100'})}<div class="sc-kpi-d">${N('programa_sel', 'subs_100', {tag: 'span', fmt: 'd2'})} cada 100 vistas int.</div></div>
    <div class="sc-card sc-kpi sp-kpi"><div class="sc-kpi-l">CTR</div>${N('programa_sel', 'ctr', {tag: 'div', cls: 'sc-kpi-v', fmt: 'pct2', lvl: 'nivel_ctr'})}<div class="sc-kpi-d">sobre ${N('programa_sel', 'impresiones', {tag: 'span'})} impresiones</div></div>
    <div class="sc-card sc-kpi"><div class="sc-kpi-l">Participación en vivo</div>${N('programa_sel', 'chat', {tag: 'div', cls: 'sc-kpi-v'})}<div class="sc-kpi-d">mensajes de chat, ${N('programa_sel', 'reacciones', {tag: 'span'})} reacciones y ${N('programa_sel', 'me_gusta', {tag: 'span'})} "Me gusta"</div></div>
  </div>
  <div class="sc-two sc-two-wide">
    <div class="sc-card">
      <h3 class="sc-h3">Vistas interesadas por episodio · <span data-draw="sel-name">—</span></h3>
      <p class="sc-what">En orden de publicación, con color según el nivel frente a las demás emisiones del programa. La línea punteada es el promedio: los episodios por encima son los que conviene estudiar (invitados, temas, títulos).</p>
      <div class="sc-chart" data-draw="ep_bars" style="min-height:260px"></div>
    </div>
    <div class="sc-card">
      <h3 class="sc-h3">Por dónde llegó su audiencia</h3>
      <p class="sc-what">% de vistas interesadas de la playlist del programa según la fuente. Si la playlist incluye episodios de años anteriores, también cuentan acá.</p>
      <div class="sc-chart" data-draw="hbar" data-source="fuentes_sel" data-field="pct_vi" data-label="nombre" data-fmt="pct" data-sort="none" data-name="% de vistas interesadas" data-extra="vistas_interesadas|Vistas interesadas|int;vista_media_seg|Vista media|dur;ctr|CTR|pct2" style="min-height:280px"></div>
    </div>
  </div>
  <div class="sc-card">
    <h3 class="sc-h3">Todas las emisiones del año, de la más vista a la menos vista</h3>
    <div class="sc-table-wrap sc-table-tall">
      <table class="sc-table">
        <thead><tr><th>Emisión</th><th>Fecha</th><th class="num">Vistas int.</th><th class="num">Vistas</th><th class="num">Horas</th><th class="num">Vista media</th><th class="num">Subs</th><th class="num">Impr.</th><th class="num">CTR</th><th class="num">Chat</th></tr></thead>
        <tbody data-draw="sel_table"></tbody>
      </table>
    </div>
  </div>
</section>

<section class="sc-sec" id="tops">
  <h2 class="sc-h2">7. Lo más visto del año</h2>
  <div class="sc-card">
    <h3 class="sc-h3">Top 10 Shorts</h3>
    <p class="sc-what">El "% visto" puede pasar del 100 % porque los Shorts se repiten en bucle.</p>
    <div class="sc-table-wrap"><table class="sc-table">
      <thead><tr><th>Short</th><th>Fecha</th><th class="num">Vistas int.</th><th class="num">Vista media</th><th class="num">% visto</th><th class="num">Subs</th><th class="num">Me gusta</th></tr></thead>
      <tbody data-draw="top" data-formato="Short"></tbody></table></div>
  </div>
  <div class="sc-card">
    <h3 class="sc-h3">Top 10 contenidos largos</h3>
    <div class="sc-table-wrap"><table class="sc-table">
      <thead><tr><th>Contenido</th><th>Fecha</th><th>Programa</th><th class="num">Vistas int.</th><th class="num">Vista media</th><th class="num">% visto</th><th class="num">Subs</th><th class="num">Me gusta</th></tr></thead>
      <tbody data-draw="top" data-formato="Largo"></tbody></table></div>
  </div>
</section>

${glosario()}
${metodoGeneral(meta)}
</div>`;
  }

  function glosario() {
    return `<section class="sc-sec" id="glosario">
  <details class="sc-details">
    <summary>Glosario: qué mide cada métrica</summary>
    <dl class="sc-dl">
      <dt>Impresiones</dt><dd>Veces que YouTube mostró la miniatura y el título de un video en la pantalla de alguien (inicio, búsqueda, sugeridos). No cuenta el Feed de Shorts, donde el video arranca solo.</dd>
      <dt>CTR (tasa de clics de la miniatura)</dt><dd>Clics ÷ impresiones. Un 4 % significa que 4 de cada 100 personas que vieron la portada la tocaron. Al agrupar varios videos se pondera por impresiones.</dd>
      <dt>Vistas</dt><dd>Toda reproducción iniciada, aunque dure segundos.</dd>
      <dt>Vistas interesadas</dt><dd>Reproducciones en las que la persona se quedó mirando, superando el abandono inicial. Es la mejor medida de audiencia real.</dd>
      <dt>Horas de reproducción</dt><dd>Suma del tiempo mirado. Mide profundidad de consumo; es la señal que más pesa para que YouTube recomiende.</dd>
      <dt>Duración media de vista</dt><dd>Tiempo promedio que se queda cada vista. Al agrupar, se pondera por vistas interesadas, igual que YouTube Studio.</dd>
      <dt>% visto</dt><dd>La duración media de vista dividida por la duración del video. Conviene comparar solo entre contenidos de duración parecida.</dd>
      <dt>Suscriptores netos</dt><dd>Altas menos bajas atribuidas a cada video.</dd>
      <dt>Suscriptores cada 100 vistas interesadas</dt><dd>Conversión de audiencia en comunidad. Permite comparar programas de distinto tamaño.</dd>
      <dt>Promedio vs. mediana</dt><dd>La mediana es el episodio "del medio". Si el promedio es mucho mayor, uno o dos episodios muy vistos lo están inflando.</dd>
      <dt>Chat, reacciones y recordatorios</dt><dd>Participación durante la transmisión en vivo. Solo existen para vivos.</dd>
    </dl>
  </details>
</section>`;
  }

  function metodoGeneral(meta) {
    const C = window.CONFIG;
    return `<section class="sc-sec" id="metodo">
  <details class="sc-details">
    <summary>Cómo se armó este informe</summary>
    <ul class="sc-ul">
      <li>Fuente: exportaciones CSV de YouTube Studio, del ${esc(fechaLarga(meta.desde))} al ${esc(fechaLarga(meta.hasta))}.</li>
      <li>Base: la tabla del canal completo (${esc(C.archivoCanal)}), filtrada por fecha de publicación en ${meta.anio}. Cada video se asigna a su programa según la playlist en la que figura; los Shorts son los contenidos de hasta ${C.maxDuracionShort} segundos.</li>
      <li>La evolución semanal y las fuentes de tráfico no se pueden filtrar por año de publicación porque YouTube las exporta ya agregadas.</li>
      <li>Los contenidos largos que no están en ninguna playlist de programa cuentan en los totales y en los formatos, pero no en el comparativo de programas.</li>
      ${meta.faltan && meta.faltan.length ? `<li>Archivos que no se encontraron al cargar: ${esc(meta.faltan.join('; '))}.</li>` : ''}
    </ul>
  </details>
</section>`;
  }

  // ---------------------------------------------------------------- Informe por programa
  function leyenda(individual) {
    const n = vivos().length;
    const k = Math.max(1, Math.round(n * 2 / 7));
    return `<section class="sc-sec" id="colores">
  <div class="sc-card">
    <h2 class="sc-h3">Cómo leer los colores</h2>
    <div class="sp-legend"><span class="sp-pill lvl-alto">Alto</span><span class="sp-pill lvl-medio">Medio</span><span class="sp-pill lvl-bajo">Bajo</span></div>
    <p class="sc-what"><b>En las tarjetas${individual ? '' : ' y en la tabla comparativa'}</b>, cada programa se compara con los otros ${n - 1}: los ${k} mejores en esa métrica van en verde, los del medio en amarillo y los ${k} últimos en rojo. <b>En los gráficos y tablas de cada programa</b>, cada emisión se compara con las demás del mismo programa: el tercio superior en verde, el medio en amarillo y el inferior en rojo. Rojo no significa "malo" en términos absolutos: significa "por debajo del resto".</p>
  </div>
</section>`;
  }

  function detallado(meta) {
    const C = window.CONFIG;
    const com = val('comunidad');
    const tit = val('titulos');
    const inter = leader(com, 'inter_100'), chat = leader(com, 'chat_ep'), subs = leader(com, 'subs_100');
    const suman = tit.filter((r) => r.dif_ctr >= 5), restan = tit.filter((r) => r.dif_ctr <= -5);
    const nav = vivos().map((p, i) => `<a class="sp-nav-a" href="#/programa/${i + 1}"><span class="sp-badge sp-badge-sm">${i + 1}</span>${esc(p.nombre)}</a>`).join('');
    const nEp = val('episodios').length;
    return `
<div class="sc" lang="es">
<header class="sc-head">
  <p class="sc-kicker">${esc(C.canal)} · YouTube · Emisiones en vivo publicadas del ${esc(periodo(meta))}</p>
  <h1 class="sc-h1">Informe detallado por programa</h1>
  ${inter ? `<p class="sc-lede">Rendimiento, comunidad y títulos de los ${com.length} programas en vivo. ${esc(inter.programa)} genera la mayor participación relativa (${N('comunidad', 'inter_100', {where: wP(inter.programa), fmt: 'd1'})} interacciones cada 100 vistas interesadas), ${esc(chat.programa)} el mayor volumen de chat (${N('comunidad', 'chat_ep', {where: wP(chat.programa), fmt: 'd1'})} mensajes por emisión) y ${esc(subs.programa)} la mejor conversión a suscriptores (${N('comunidad', 'subs_100', {where: wP(subs.programa), fmt: 'd2'})} cada 100 vistas interesadas).</p>` : ''}
  <nav class="sp-nav" aria-label="Programas">${nav}</nav>
</header>
${leyenda(false)}
<section class="sc-sec" id="comunidad">
  <h2 class="sc-h2">La comunidad de cada programa, lado a lado</h2>
  <p class="sc-what">Para comparar programas con distinta cantidad de emisiones y de audiencia se usan promedios por emisión y tasas. Las tres métricas de comunidad que más dicen:</p>
  <div class="sp-defs">
    <div class="sc-card"><b>Chat por hora al aire</b><p class="sc-what">Mensajes escritos en el chat en vivo divididos por las horas que estuvo al aire. Mide qué tan conversado es el vivo, sin que influya cuánto dura.</p></div>
    <div class="sc-card"><b>Interacciones cada 100 vistas interesadas</b><p class="sc-what">Chat + reacciones + me gusta por cada 100 personas que se quedaron mirando. Mide qué tan involucrada está la audiencia, sin que influya su tamaño.</p></div>
    <div class="sc-card"><b>Recordatorios por emisión</b><p class="sc-what">Personas que tocaron "Recordarme" antes de que empiece el vivo. Es la señal más directa de fidelidad.</p></div>
  </div>
  <div class="sc-card">
    <h3 class="sc-h3">Tabla comparativa</h3>
    <div class="sc-table-wrap"><table class="sc-table">
      <thead><tr><th>Programa</th><th class="num">Emisiones</th><th class="num">Vistas int./em.</th><th class="num">Vista media</th><th class="num">CTR</th><th class="num">Subs/100</th><th class="num">Chat/em.</th><th class="num">Chat/hora</th><th class="num">Reacc./em.</th><th class="num">Me gusta/em.</th><th class="num">Record./em.</th><th class="num">Interac./100</th></tr></thead>
      <tbody data-draw="com_table"></tbody></table></div>
  </div>
  <div class="sc-card">
    <h3 class="sc-h3">Interacciones cada 100 vistas interesadas</h3>
    <p class="sc-what">Qué tipo de participación genera cada comunidad: algunas conversan (chat), otras reaccionan con un toque (reacciones) y otras aprueban (me gusta).</p>
    <div class="sc-legend"><span><i class="sc-sw sc-sw-0"></i>Chat</span><span><i class="sc-sw sc-sw-1"></i>Reacciones</span><span><i class="sc-sw sc-sw-2"></i>Me gusta</span></div>
    <div class="sc-chart" data-draw="stack" style="min-height:280px"></div>
  </div>
  <p class="sc-note">Las exportaciones de YouTube Studio que usa este sitio no incluyen los comentarios, así que la comunidad se mide con chat en vivo, reacciones, me gusta, recordatorios y suscriptores.</p>
</section>

<section class="sc-sec" id="titulos">
  <h2 class="sc-h2">Qué tienen los títulos que funcionan</h2>
  <p class="sc-what">El CTR de un título depende mucho del programa, así que para comparar se usa un <b>índice de CTR</b>: 100 es el CTR mediano de ese programa; 130 significa un 30 % más de clics que lo habitual para ese programa. Se analizaron las ${nEp} emisiones de los programas en vivo.</p>
  <div class="sc-two">
    <div class="sc-card">
      <h3 class="sc-h3">Índice de CTR con y sin cada rasgo</h3>
      <p class="sc-what">Barra de color: títulos que tienen el rasgo (verde si suma 5 puntos o más, rojo si resta 5 o más). Barra gris: los que no lo tienen. Entre paréntesis, cuántos títulos lo tienen.</p>
      <div class="sc-chart" data-draw="titulos" style="min-height:440px"></div>
    </div>
    <div class="sc-card">
      <h3 class="sc-h3">Más impresiones, menos CTR</h3>
      <p class="sc-what">Cada punto es una emisión. Cuando YouTube muestra un video a mucha gente que no conoce el canal, el CTR baja: los títulos que dependen de conocer el programa o al invitado son los que más caen.</p>
      <div class="sc-chart" data-draw="scatter" style="min-height:300px"></div>
      <h3 class="sc-h3 sp-mt">Cómo leerlo</h3>
      <p class="sc-read">${suman.length ? `Suman: ${lista(suman.map((r) => `<b>${esc(r.rasgo.toLowerCase())}</b> (índice ${r.ctr_con})`))}. ` : 'Ningún rasgo suma 5 puntos o más. '}${restan.length ? `Restan: ${lista(restan.map((r) => `<b>${esc(r.rasgo.toLowerCase())}</b> (índice ${r.ctr_con})`))}.` : ''}</p>
      <p class="sc-note">Son tendencias, no reglas: hay pocos títulos por rasgo y cada emisión tiene además su tema e invitado. Conviene probarlas y volver a medir.</p>
    </div>
  </div>
</section>
${vivos().map((p, i) => seccionPrograma(p, i + 1, meta)).join('\n')}
${metodoDetallado(meta)}
</div>`;
  }

  function metodoDetallado(meta) {
    return `<section class="sc-sec" id="metodo">
  <details class="sc-details">
    <summary>Cómo se armó este informe</summary>
    <ul class="sc-ul">
      <li>Fuente: exportaciones CSV de YouTube Studio del canal completo y de la playlist de cada programa, del ${esc(fechaLarga(meta.desde))} al ${esc(fechaLarga(meta.hasta))}. Solo emisiones publicadas en ${meta.anio}.</li>
      <li>CTR del programa: ponderado por impresiones. Vista media: ponderada por vistas interesadas, igual que en YouTube Studio.</li>
      <li>Rasgos de los títulos: se analiza el texto antes del primer «|» (el gancho), sin el número de emisión. Cifra: cualquier número en el gancho. Invitado: palabras como «con», «visita», «recibimos», «se sube», «entrevista». Corto: hasta 45 caracteres.</li>
      <li>Primera y segunda mitad: las emisiones de cada programa ordenadas por fecha y partidas en dos mitades iguales.</li>
      <li>Los textos de cada programa se arman solos a partir de los datos: conviene leerlos junto con los gráficos.</li>
    </ul>
  </details>
</section>`;
  }

  // Textos de cada programa, armados a partir de sus datos
  function hallazgos(nombre) {
    const c = val('comunidad').find((r) => r.programa === nombre);
    if (!c) return [];
    const eps = val('episodios').filter((r) => r.programa === nombre);
    const fu = val('fuentes_prog').filter((r) => r.programa === nombre && r.fuente !== 'Otras vías');
    const wp = wP(nombre);
    const nivelTxt = {alto: 'de los más altos', medio: 'en la mitad', bajo: 'de los más bajos'};
    const out = [];

    // Comunidad
    let t = `Promedia ${N('comunidad', 'chat_ep', {where: wp, fmt: 'd1'})} mensajes de chat y ${N('comunidad', 'reac_ep', {where: wp, fmt: 'd1'})} reacciones por emisión (${N('comunidad', 'chat_hora', {where: wp})} mensajes por hora al aire). Con ${N('comunidad', 'inter_100', {where: wp, fmt: 'd1'})} interacciones cada 100 vistas interesadas, su nivel de participación está ${nivelTxt[c.nivel_inter_100]} del canal`;
    t += `, y convierte ${N('comunidad', 'subs_100', {where: wp, fmt: 'd2'})} suscriptores cada 100 vistas interesadas (${nivelTxt[c.nivel_subs_100]}).`;
    if (fu.length) t += ` La principal vía de llegada es ${esc(fu[0].nombre)}: ${N('fuentes_prog', 'pct_vi', {where: wp + '&fuente=' + enc(fu[0].fuente), fmt: 'pct'})} de sus vistas interesadas.`;
    if (c.vi_1a && c.vi_2a) {
      const cambio = (c.vi_2a - c.vi_1a) / c.vi_1a;
      const verbo = cambio > 0.08 ? 'subió' : cambio < -0.08 ? 'bajó' : 'se mantuvo estable';
      t += ` Entre la primera y la segunda mitad de la temporada, el promedio de vistas interesadas ${verbo} (de ${N('comunidad', 'vi_1a', {where: wp})} a ${N('comunidad', 'vi_2a', {where: wp})}) y el chat pasó de ${N('comunidad', 'chat_1a', {where: wp})} a ${N('comunidad', 'chat_2a', {where: wp})} mensajes por emisión.`;
    }
    out.push(['Comunidad', t]);

    // Títulos
    const mejor = eps.reduce((a, r) => (r.ctr > a.ctr ? r : a), eps[0]);
    const peor = eps.reduce((a, r) => (r.ctr < a.ctr ? r : a), eps[0]);
    let tt = `El título con mejor CTR fue «${esc(mejor.gancho)}» (${N('episodios', 'ctr', {where: 'id=' + enc(mejor.id), fmt: 'pct2'})} sobre ${N('episodios', 'impresiones', {where: 'id=' + enc(mejor.id)})} impresiones) y el de menor, «${esc(peor.gancho)}» (${N('episodios', 'ctr', {where: 'id=' + enc(peor.id), fmt: 'pct2'})} sobre ${N('episodios', 'impresiones', {where: 'id=' + enc(peor.id)})} impresiones).`;
    if (peor.impresiones > mejor.impresiones * 2) tt += ' El de menor CTR recibió muchas más impresiones: YouTube lo mostró a público que no conoce el programa y el título no alcanzó para que hagan clic.';
    const rasgos = [['pregunta', 'formulados como pregunta'], ['emoji', 'con emoji'], ['numero', 'con una cifra'], ['invitado', 'que nombran a un invitado'], ['dos_puntos', 'con estructura «GANCHO: detalle»'], ['mayusculas', 'todo en mayúsculas']];
    const comp = rasgos.map(([k, txt]) => {
      const con = eps.filter((r) => r['t_' + k]), sin = eps.filter((r) => !r['t_' + k]);
      if (con.length < 2 || sin.length < 2) return null;
      const m = (xs) => { const s = xs.map((r) => r.indice_ctr).sort((a, b) => a - b); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
      return {k, txt, n: con.length, con: Math.round(m(con)), sin: Math.round(m(sin))};
    }).filter((x) => x && Math.abs(x.con - x.sin) >= 10).sort((a, b) => Math.abs(b.con - b.sin) - Math.abs(a.con - a.sin));
    if (comp.length) {
      const x = comp[0];
      tt += ` En este programa, los ${x.n} títulos ${x.txt} tuvieron un índice de CTR de ${x.con}, frente a ${x.sin} de los demás (100 = su mediana).`;
    }
    out.push(['Títulos', tt]);

    // Para probar
    const ideas = [];
    if (c.nivel_ctr === 'bajo') ideas.push('Revisar miniaturas y títulos: el CTR está entre los más bajos. Probar un protagonista o un tema concreto en el título, en lugar de una lista de temas.');
    if (c.nivel_chat_hora === 'bajo' || c.nivel_inter_100 === 'bajo') ideas.push('Sumar dinámicas en vivo (preguntas, votaciones, pedidos) para que la audiencia participe del chat.');
    if (c.nivel_rec_ep === 'bajo') ideas.push('Pedir que activen el recordatorio antes de cada vivo (en redes y al cierre de la emisión anterior).');
    if (c.nivel_subs_100 === 'bajo') ideas.push('Invitar a suscribirse en los momentos de más audiencia del vivo.');
    if (c.vi_1a && c.vi_2a && c.vi_2a < c.vi_1a * 0.85) ideas.push('El alcance viene en baja: revisar día y horario, y reforzar la difusión por redes y grupos.');
    if (comp.length && comp[0].con < comp[0].sin) ideas.push(`Probar menos títulos ${comp[0].txt}.`);
    if (comp.length && comp[0].con > comp[0].sin) ideas.push(`Repetir lo que funcionó: más títulos ${comp[0].txt}.`);
    if (!ideas.length) ideas.push('Mantener la fórmula: está en la mitad alta en las métricas principales. Conviene estudiar los episodios por encima del promedio para repetir lo que los hizo funcionar.');
    out.push(['Para probar', ideas.slice(0, 3).join(' ')]);
    return out;
  }

  function seccionPrograma(p, i, meta, individual) {
    const w = wP(p.nombre);
    const tiles = [
      ['Vistas int. por emisión', 'vi_prom', 'd1'], ['Horas vistas por emisión', 'horas_prom', 'd1'], ['Vista media', 'vista_media_seg', 'dur'],
      ['CTR de miniatura', 'ctr', 'pct2'], ['Subs cada 100 vistas int.', 'subs_100', 'd2'], ['Chat por emisión', 'chat_ep', 'd1'],
      ['Chat por hora al aire', 'chat_hora', 'int'], ['Reacciones por emisión', 'reac_ep', 'd1'], ['Me gusta por emisión', 'likes_ep', 'd1'],
      ['Recordatorios por emisión', 'rec_ep', 'd1'], ['Interacciones cada 100 vistas', 'inter_100', 'd1'],
    ].map(([l, fld, fm]) => `<div class="sc-card sp-kpi"><div class="sc-kpi-l">${l}</div>${N('comunidad', fld, {where: w, fmt: fm, lvl: 'nivel_' + fld, tag: 'div', cls: 'sc-kpi-v'})}</div>`).join('\n    ');
    const ins = hallazgos(p.nombre).map(([k, t]) => `<p class="sp-ins"><b class="sp-ins-k">${k}.</b> ${t}</p>`).join('\n    ');
    const dp = `data-prog="${esc(p.nombre)}"`;
    const n = vivos().length;
    return `
<section class="sp-prog${individual ? ' sp-solo' : ''}" id="p${i}">
  <header class="sp-prog-head">
    <span class="sp-badge">${i}</span>
    <div>
      <h2 class="sp-h2">${esc(p.nombre)}</h2>
      <p class="sp-sub">${esc(p.descripcion || '')} ${N('comunidad', 'episodios', {where: w})} emisiones en vivo en ${meta.anio}, de ${N('comunidad', 'minutos_aire_ep', {where: w})} minutos al aire en promedio.</p>
    </div>
  </header>
  <h3 class="sc-h3">Frente a los otros ${n - 1} programas</h3>
  <div class="sp-kpis">
    ${tiles}
  </div>
  <div class="sc-card sp-insights">
    ${ins}
  </div>
  <div class="sc-two">
    <div class="sc-card">
      <h3 class="sc-h3">Vistas interesadas de cada emisión</h3>
      <p class="sc-what">En orden de publicación. Color según el nivel frente a las demás emisiones del programa.</p>
      <div class="sc-chart" data-draw="ep_vi" ${dp} style="min-height:250px"></div>
    </div>
    <div class="sc-card">
      <h3 class="sc-h3">Chat y reacciones de cada emisión</h3>
      <p class="sc-what">Participación durante el vivo. Pasá el cursor para ver me gusta, recordatorios y minutos al aire.</p>
      <div class="sc-legend"><span><i class="sc-sw sc-sw-0"></i>Mensajes de chat</span><span><i class="sc-sw sc-sw-1"></i>Reacciones</span></div>
      <div class="sc-chart" data-draw="ep_comm" ${dp} style="min-height:250px"></div>
    </div>
  </div>
  <div class="sc-two">
    <div class="sc-card">
      <h3 class="sc-h3">Cómo funcionó cada título</h3>
      <p class="sc-what">CTR de la miniatura y el título, de mayor a menor, con las impresiones que recibió. Un CTR bajo con muchas impresiones indica que YouTube lo mostró a público nuevo y no convenció.</p>
      <div class="sc-chart" data-draw="ep_ctr" ${dp} style="min-height:300px"></div>
    </div>
    <div class="sc-card">
      <h3 class="sc-h3">Por dónde llega su audiencia</h3>
      <p class="sc-what">% de las vistas interesadas de la playlist según la fuente de tráfico. Si la playlist incluye episodios de años anteriores, también cuentan acá.</p>
      <div class="sc-chart" data-draw="hbar" data-source="fuentes_prog" ${dp} data-field="pct_vi" data-label="nombre" data-fmt="pct" data-sort="none" data-name="% de vistas interesadas" data-extra="vistas_interesadas|Vistas interesadas|int;vista_media_seg|Vista media|dur;ctr|CTR|pct2" style="min-height:240px"></div>
      <h3 class="sc-h3 sp-mt">Lo más destacado</h3>
      <ul class="sp-list">
        <li>Emisión más vista: «${N('comunidad', 'top_vi_gancho', {where: w, fmt: 'text', tag: 'span'})}», con ${N('comunidad', 'top_vi', {where: w})} vistas interesadas.</li>
        <li>Mejor título (CTR): «${N('comunidad', 'mejor_ctr_gancho', {where: w, fmt: 'text', tag: 'span'})}», ${N('comunidad', 'mejor_ctr', {where: w, fmt: 'pct2'})}.</li>
        <li>Título con menor CTR: «${N('comunidad', 'peor_ctr_gancho', {where: w, fmt: 'text', tag: 'span'})}», ${N('comunidad', 'peor_ctr', {where: w, fmt: 'pct2'})}.</li>
        <li>Más chat: «${N('comunidad', 'top_chat_gancho', {where: w, fmt: 'text', tag: 'span'})}», con ${N('comunidad', 'top_chat', {where: w})} mensajes.</li>
        <li>Más suscriptores: «${N('comunidad', 'top_subs_gancho', {where: w, fmt: 'text', tag: 'span'})}», con ${N('comunidad', 'top_subs', {where: w, fmt: 'signed'})}.</li>
      </ul>
    </div>
  </div>
  <div class="sc-card">
    <h3 class="sc-h3">Todas las emisiones</h3>
    <p class="sc-what">Cada celda se colorea según el nivel de esa emisión frente a las demás del programa: verde, tercio superior; amarillo, tercio medio; rojo, tercio inferior.</p>
    <div class="sc-table-wrap"><table class="sc-table">
      <thead><tr><th>Ep.</th><th>Título</th><th>Fecha</th><th class="num">Vistas int.</th><th class="num">Vista media</th><th class="num">CTR</th><th class="num">Impr.</th><th class="num">Chat</th><th class="num">Chat/h</th><th class="num">Reacc.</th><th class="num">Me gusta</th><th class="num">Subs</th></tr></thead>
      <tbody data-draw="ep_table" ${dp}></tbody></table></div>
  </div>
</section>`;
  }

  function programa(meta, i) {
    const p = vivos()[i - 1];
    if (!p) return '<div class="sc"><p class="sc-empty">No hay datos de ese programa.</p></div>';
    return `<div class="sc" lang="es">
<header class="sc-head"><p class="sc-kicker">${esc(window.CONFIG.canal)} · YouTube · Informe por programa · ${esc(periodo(meta))}</p></header>
${leyenda(true)}
${seccionPrograma(p, i, meta, true)}
${metodoDetallado(meta)}
</div>`;
  }

  return {general, detallado, programa, vivos, esc, fechaLarga, periodo};
})();
