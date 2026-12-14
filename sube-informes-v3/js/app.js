// Carga de datos, navegación entre informes y dibujo de la página.
(() => {
  const app = document.getElementById('app');
  const barra = document.getElementById('barra');
  const estado = document.getElementById('estado');
  const CLAVE = 'informes-youtube-datos-v2';
  let datos = null; // todo lo que traen los CSV
  let vista = null; // lo del año elegido
  let anio = null;

  function aviso(texto, tipo) {
    estado.textContent = texto || '';
    estado.className = 'ap-estado' + (tipo ? ' ap-' + tipo : '');
    estado.hidden = !texto;
  }

  function usar(d, origen) {
    datos = d;
    try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) { /* el navegador no deja guardar: no pasa nada */ }
    if (d.soloTablas) {
      aviso(`${d.extras.length} archivos cargados. Para armar los informes falta la tabla de videos de todo el canal.`, 'warn');
      armarBarra();
      if (location.hash === '#/tablas') mostrar(); else location.hash = '#/tablas';
      return;
    }
    const pedido = Number(window.CONFIG.anio);
    elegirAnio(d.meta.anios.includes(pedido) ? pedido : d.meta.anios[0], origen);
    armarBarra();
    if (!location.hash || location.hash === '#/cargar') location.hash = '#/general';
    else mostrar();
  }

  // Deja a la vista los datos de un año y avisa si pueden estar incompletos
  function elegirAnio(n, origen) {
    anio = n;
    const d = Procesar.delAnio(datos, n);
    vista = d;
    dash.setData(d);
    const vivos = Plantillas.vivos();
    if (!vivos.some((p) => p.nombre === dash.params().programa)) {
      dash.params().programa = vivos[0] ? vivos[0].nombre : (d.contenidos[0] || {}).programa || '';
    }
    const avisos = [];
    const desde = datos.meta.exportDesde;
    if (desde && desde > n + '-01-01') avisos.push(`Los CSV traen datos desde el ${Plantillas.fechaLarga(desde)}: si el canal ya publicaba antes, las cifras de ${n} están incompletas.`);
    if (datos.meta.tope.length) avisos.push(`Alguna tabla llegó al máximo de 500 filas de YouTube Studio (${datos.meta.tope.join(', ')}): pueden faltar videos.`);
    if (datos.meta.faltan.length) avisos.push(`Faltaron ${datos.meta.faltan.length} archivos (ver "Cómo se armó este informe").`);
    avisos.push(...(datos.meta.notas || []).slice(0, 3));
    const base = `Datos ${origen || 'cargados'}: ${d.contenidos.length} contenidos publicados en ${n}.`;
    aviso([base, ...avisos].join(' '), avisos.length ? 'warn' : 'ok');
  }

  async function cargarArchivos(lista) {
    try {
      aviso('Leyendo archivos…');
      const mapa = await Procesar.leerArchivos(lista);
      const extras = mapa.extras || [];
      if (!extras.length) throw new Error('No se encontraron archivos CSV en lo que elegiste.');
      // Sin la tabla de videos del canal no hay informes, pero los archivos se pueden ver igual
      const principal = Procesar.norm(`${window.CONFIG.archivoCanal} - contenido - Datos de la tabla.csv`);
      usar(mapa.has(principal) ? {...Procesar.procesar(mapa), extras} : {soloTablas: true, extras}, 'cargados');
    } catch (e) {
      console.error(e);
      aviso('No se pudieron procesar los archivos: ' + e.message, 'bad');
    }
  }

  function armarBarra() {
    const solo = datos.soloTablas;
    const vivos = solo ? [] : Plantillas.vivos();
    barra.replaceChildren();
    const links = [...(solo ? [] : [['#/general', 'Informe general'], ['#/detallado', 'Informe por programa']]), ...vivos.map((p, i) => ['#/programa/' + (i + 1), (i + 1) + '. ' + p.nombre]), ['#/tablas', 'Tablas cargadas']];
    const nav = document.createElement('nav');
    nav.className = 'ap-nav';
    for (const [href, txt] of links) {
      const a = document.createElement('a');
      a.href = href; a.textContent = txt;
      nav.append(a);
    }
    const acciones = document.createElement('div');
    acciones.className = 'ap-acciones';
    const imprimir = document.createElement('button');
    imprimir.type = 'button'; imprimir.textContent = 'Imprimir / PDF';
    imprimir.addEventListener('click', () => window.print());
    const nuevo = document.createElement('a');
    nuevo.href = '#/cargar'; nuevo.textContent = 'Cargar otros CSV'; nuevo.className = 'ap-btn';
    const selector = document.createElement('select');
    selector.className = 'dash-select';
    selector.setAttribute('aria-label', 'Año del informe');
    for (const n of (solo ? [] : datos.meta.anios)) selector.add(new Option('Año ' + n, n));
    selector.value = anio;
    selector.addEventListener('change', () => cambiarAnio(Number(selector.value)));
    acciones.append(...(solo ? [] : [selector]), imprimir, nuevo);
    barra.append(nav, acciones);
    barra.hidden = false;
  }

  // Cambia de año sin salir del informe que se está mirando
  function cambiarAnio(n) {
    const m = /^#\/programa\/(\d+)$/.exec(location.hash);
    const abierto = m ? (Plantillas.vivos()[+m[1] - 1] || {}).nombre : null;
    elegirAnio(n);
    armarBarra();
    if (abierto) {
      const i = Plantillas.vivos().findIndex((p) => p.nombre === abierto);
      const destino = i >= 0 ? '#/programa/' + (i + 1) : '#/detallado';
      if (destino !== location.hash) { location.hash = destino; return; }
    }
    mostrar();
  }

  function marcarActivo() {
    barra.querySelectorAll('.ap-nav a').forEach((a) => a.classList.toggle('activo', a.getAttribute('href') === location.hash));
  }

  function pantallaCarga() {
    const C = window.CONFIG;
    app.innerHTML = `
<div class="sc ap-carga">
  <header class="sc-head">
    <p class="sc-kicker">${Plantillas.esc(C.canal)} · YouTube</p>
    <h1 class="sc-h1">Informes de YouTube</h1>
    <p class="sc-lede">Cargá las exportaciones de YouTube Studio y el sitio arma el informe general, el informe por programa y una página por cada programa. Los archivos se procesan en tu navegador: no se suben a ningún servidor.</p>
  </header>
  <label class="ap-drop" id="drop">
    <input type="file" id="archivos" multiple accept=".csv,.zip">
    <b>Elegí el ZIP o los CSV</b>
    <span>o arrastralos acá</span>
  </label>
  <div class="sc-card">
    <h2 class="sc-h3">Qué archivos hacen falta</h2>
    <p class="sc-what">Seleccionalos todos juntos (sueltos o en ZIP). Para separar por programa, el nombre del archivo, la carpeta o el ZIP tiene que incluir el nombre del programa:</p>
    <ul class="sc-ul">
      <li><b>${Plantillas.esc(C.archivoCanal)}</b>: «contenido - Datos de la tabla», «contenido - Totales» y «fuente de trafico - Datos de la tabla».</li>
      <li><b>Cada programa</b> (${C.programas.map((p) => Plantillas.esc(p.archivo)).join(', ')}): «contenido - Datos de la tabla» y «fuente de trafico - Datos de la tabla».</li>
    </ul>
    <p class="sc-note">Si un programa cambia de nombre o se suma uno nuevo, se edita en <code>js/config.js</code>. Si los CSV están en la carpeta <code>datos/</code> del repositorio, el sitio los carga solo al abrirse.</p>
  </div>
  ${datos ? '<p><a class="ap-btn" href="#/general">Volver a los informes con los datos actuales</a></p>' : ''}
</div>`;
    const input = app.querySelector('#archivos');
    input.addEventListener('change', () => cargarArchivos([...input.files]));
    const drop = app.querySelector('#drop');
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('sobre'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('sobre'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('sobre'); cargarArchivos([...e.dataTransfer.files]); });
  }

  function despuesDeDibujar() {
    app.querySelectorAll('.sc-sw-0').forEach((e) => { e.style.background = dash.colors[0]; });
    app.querySelectorAll('.sc-sw-1').forEach((e) => { e.style.background = dash.colors[1]; });
    app.querySelectorAll('.sc-sw-2').forEach((e) => { e.style.background = dash.colors[2]; });
    app.querySelectorAll('#prog-select').forEach((sel) => {
      sel.value = dash.params().programa;
      sel.addEventListener('change', () => dash.setParams({programa: sel.value}));
    });
  }

  function mostrar() {
    const ruta = location.hash.replace(/^#\/?/, '');
    if (!datos || ruta === 'cargar') { barra.hidden = !datos; pantallaCarga(); marcarActivo(); return; }
    const C = window.CONFIG;
    if (datos.soloTablas || ruta === 'tablas') {
      document.title = `Tablas cargadas · ${C.canal}`;
      Tablas.mostrar(app, datos.extras || []);
      marcarActivo();
      window.scrollTo(0, 0);
      return;
    }
    let html, titulo;
    const m = /^programa\/(\d+)$/.exec(ruta);
    if (ruta === 'detallado') { html = Plantillas.detallado(vista.meta); titulo = 'Informe por programa'; }
    else if (m) {
      html = Plantillas.programa(vista.meta, +m[1]);
      const p = Plantillas.vivos()[+m[1] - 1];
      titulo = p ? p.nombre : 'Programa';
    } else { html = Plantillas.general(vista.meta); titulo = 'Informe general'; }
    document.title = `${titulo} · ${C.canal} · ${anio}`;
    app.innerHTML = html;
    despuesDeDibujar();
    dash.redraw(app);
    marcarActivo();
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', mostrar);

  // Arranque: primero la carpeta datos/ del sitio; si no hay, lo último que se cargó en este navegador.
  (async () => {
    aviso('Buscando datos…');
    try {
      const mapa = await Procesar.leerCarpeta();
      if (mapa.size) { usar(Procesar.procesar(mapa), 'de la carpeta datos/'); return; }
    } catch (e) { console.warn(e); }
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE) || 'null');
      if (guardado && (guardado.soloTablas || (guardado.contenidos && guardado.meta && guardado.meta.anios))) { usar(guardado, 'cargados anteriormente en este navegador'); return; }
    } catch (e) { /* nada guardado */ }
    aviso('');
    mostrar();
  })();
})();
