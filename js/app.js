// Carga de archivos y navegación entre informes.
(() => {
  const app = document.getElementById('app');
  const barra = document.getElementById('barra');
  const estado = document.getElementById('estado');
  const CLAVE = 'informes-youtube-archivos';
  let archivos = [];  // {ruta, texto}
  let informes = [];  // uno por tipo de CSV y programa
  let anual = null;   // datos para el comparativo de programas, si hay con qué armarlo
  let anio = null;

  function aviso(texto, tipo) {
    estado.textContent = texto || '';
    estado.className = 'ap-estado' + (tipo ? ' ap-' + tipo : '');
    estado.hidden = !texto;
  }

  function usar(lista, origen) {
    archivos = lista;
    informes = Informes.agrupar(lista);
    anual = armarAnual(lista);
    try { localStorage.setItem(CLAVE, JSON.stringify(lista)); } catch (e) { /* el navegador no deja guardar: no pasa nada */ }
    aviso(`Datos ${origen}: ${lista.length} archivos, ${informes.length} informes.`, 'ok');
    const inicio = informes.length ? '#/informe/0' : '#/tablas';
    if (location.hash === inicio) mostrar(); else location.hash = inicio;
  }

  // El comparativo necesita la tabla de todo el canal y la de al menos un programa
  function armarAnual(lista) {
    try {
      const mapa = Procesar.clasificar(lista);
      const tiene = (base) => mapa.has(Procesar.norm(`${base} - contenido - Datos de la tabla.csv`));
      const C = window.CONFIG;
      if (!tiene(C.archivoCanal) || !C.programas.some((p) => tiene(p.archivo))) return null;
      const d = Procesar.procesar(mapa);
      anio = d.meta.anios.includes(Number(C.anio)) ? Number(C.anio) : d.meta.anios[0];
      return d;
    } catch (e) { console.warn(e); return null; }
  }

  async function cargarArchivos(lista) {
    try {
      aviso('Leyendo archivos…');
      const leidos = (await Procesar.leerArchivos(lista)).extras;
      if (!leidos.length) throw new Error('No se encontraron archivos CSV en lo que elegiste.');
      usar(leidos, 'cargados');
    } catch (e) {
      console.error(e);
      aviso('No se pudieron procesar los archivos: ' + e.message, 'bad');
    }
  }

  const enAnual = (ruta) => /^(general|detallado|programa\/\d+)$/.test(ruta);

  function armarBarra(ruta) {
    barra.replaceChildren();
    barra.hidden = !archivos.length;
    const links = informes.map((g, i) => ['#/informe/' + i, g.titulo]);
    if (anual) links.push(['#/general', 'Comparativo de programas']);
    if (anual && enAnual(ruta)) links.push(['#/detallado', 'Por programa'], ...Plantillas.vivos().map((p, i) => ['#/programa/' + (i + 1), p.nombre]));
    links.push(['#/tablas', 'Tablas cargadas']);
    const nav = document.createElement('nav');
    nav.className = 'ap-nav';
    for (const [href, txt] of links) {
      const a = document.createElement('a');
      a.href = href; a.textContent = txt;
      a.classList.toggle('activo', href === location.hash);
      nav.append(a);
    }
    const acciones = document.createElement('div');
    acciones.className = 'ap-acciones';
    if (anual && enAnual(ruta)) {
      const sel = document.createElement('select');
      sel.className = 'dash-select';
      sel.setAttribute('aria-label', 'Año de publicación');
      for (const n of anual.meta.anios) sel.add(new Option('Publicado en ' + n, n));
      sel.value = anio;
      sel.addEventListener('change', () => { anio = Number(sel.value); mostrar(); });
      acciones.append(sel);
    }
    const imprimir = document.createElement('button');
    imprimir.type = 'button'; imprimir.textContent = 'Imprimir / PDF';
    imprimir.addEventListener('click', () => window.print());
    const nuevo = document.createElement('a');
    nuevo.href = '#/cargar'; nuevo.textContent = 'Cargar otros CSV'; nuevo.className = 'ap-btn';
    acciones.append(imprimir, nuevo);
    barra.append(nav, acciones);
  }

  function pantallaCarga() {
    app.innerHTML = `
<div class="sc ap-carga">
  <header class="sc-head">
    <p class="sc-kicker">${Plantillas.esc(window.CONFIG.canal)} · YouTube</p>
    <h1 class="sc-h1">Informes de YouTube</h1>
    <p class="sc-lede">Subí lo que descargaste de YouTube Studio. Se arma un informe por cada tipo de dato (contenido, fuentes de tráfico) y por programa, con el período que traigan los archivos. Todo se procesa en tu navegador.</p>
  </header>
  <label class="ap-drop" id="drop">
    <input type="file" id="archivos" multiple accept=".csv,.zip">
    <b>Elegí el ZIP o los CSV</b>
    <span>o arrastralos acá, todos juntos</span>
  </label>
  <div class="sc-card">
    <h2 class="sc-h3">Cómo nombrar los archivos</h2>
    <p class="sc-what">El nombre del archivo o del ZIP tiene que decir el programa (o "completo" para todo el canal). Por ejemplo: <code>02. streaming copa - fuente de trafico - Datos de la tabla.csv</code>. Los "Totales.csv" conviene que digan además "contenido" o "fuente de trafico". Cada carga reemplaza la anterior.</p>
  </div>
</div>`;
    const input = app.querySelector('#archivos');
    input.addEventListener('change', () => cargarArchivos([...input.files]));
    const drop = app.querySelector('#drop');
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('sobre'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('sobre'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('sobre'); cargarArchivos([...e.dataTransfer.files]); });
  }

  function comparativo(ruta) {
    dash.setData(Procesar.delAnio(anual, anio));
    const meta = Procesar.delAnio(anual, anio).meta;
    const vivos = Plantillas.vivos();
    if (!vivos.some((p) => p.nombre === dash.params().programa)) dash.params().programa = vivos[0] ? vivos[0].nombre : '';
    const m = /^programa\/(\d+)$/.exec(ruta);
    app.innerHTML = m ? Plantillas.programa(meta, +m[1]) : ruta === 'detallado' ? Plantillas.detallado(meta) : Plantillas.general(meta);
    for (const i of [0, 1, 2]) app.querySelectorAll('.sc-sw-' + i).forEach((e) => { e.style.background = dash.colors[i]; });
    app.querySelectorAll('#prog-select').forEach((sel) => {
      sel.value = dash.params().programa;
      sel.addEventListener('change', () => dash.setParams({programa: sel.value}));
    });
    dash.redraw(app);
  }

  function mostrar() {
    const ruta = location.hash.replace(/^#\/?/, '');
    if (!archivos.length || ruta === 'cargar') { armarBarra(ruta); pantallaCarga(); return; }
    const m = /^informe\/(\d+)$/.exec(ruta);
    let titulo = 'Tablas cargadas';
    if (anual && enAnual(ruta)) { comparativo(ruta); titulo = 'Comparativo de programas'; }
    else if (m && informes[+m[1]]) { Informes.mostrar(app, informes[+m[1]]); titulo = informes[+m[1]].titulo; }
    else Tablas.mostrar(app, archivos);
    armarBarra(ruta);
    document.title = `${titulo} · ${window.CONFIG.canal}`;
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', mostrar);
  window.addEventListener('resize', (() => {
    let w = window.innerWidth, t;
    return () => {
      if (window.innerWidth === w) return;
      w = window.innerWidth;
      clearTimeout(t);
      t = setTimeout(() => { if (!enAnual(location.hash.slice(2))) mostrar(); }, 200);
    };
  })());

  // Arranque: primero la carpeta datos/ del sitio; si no hay, lo último que se cargó en este navegador.
  (async () => {
    try {
      const mapa = await Procesar.leerCarpeta();
      if (mapa.size) { usar([...mapa].map(([ruta, texto]) => ({ruta, texto})), 'de la carpeta datos/'); return; }
    } catch (e) { console.warn(e); }
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE) || 'null');
      if (guardado && guardado.length) { usar(guardado, 'cargados antes en este navegador'); return; }
    } catch (e) { /* nada guardado */ }
    mostrar();
  })();
})();
