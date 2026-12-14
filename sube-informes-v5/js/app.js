// Pantallas: carga → confirmación de archivos → informe.
(() => {
  const {el} = SC;
  const app = document.getElementById('app');
  const barra = document.getElementById('barra');
  const estado = document.getElementById('estado');
  const CLAVE = 'informes-youtube-v3';
  let leidos = [];   // [{ruta, texto}]
  let lotes = [];    // ver Lectura.agrupar
  let modelo = null;

  function aviso(texto, tipo) {
    estado.textContent = texto || '';
    estado.className = 'ap-estado' + (tipo ? ' ap-' + tipo : '');
    estado.hidden = !texto;
  }
  const claveLote = (l) => l.ruta + '|' + l.nombreBase;

  // ---------------------------------------------------------------- Guardado en el navegador
  function guardar() {
    try {
      const decisiones = Object.fromEntries(lotes.map((l) => [claveLote(l), {ambito: l.ambito, usar: l.usar, periodo: l.periodo}]));
      localStorage.setItem(CLAVE, JSON.stringify({leidos, decisiones}));
      return true;
    } catch (e) { return false; }
  }
  function recuperar() {
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE) || 'null');
      if (!g || !g.leidos || !g.leidos.length) return false;
      cargar(g.leidos);
      for (const l of lotes) {
        const d = g.decisiones && g.decisiones[claveLote(l)];
        if (d) { l.ambito = d.ambito; l.usar = d.usar; if (d.periodo) l.periodo = d.periodo; }
      }
      return true;
    } catch (e) { return false; }
  }

  function cargar(lista) {
    leidos = lista;
    const r = Lectura.agrupar(lista);
    lotes = r.lotes;
    modelo = null;
    if (r.ignorados.length) aviso('No reconocí estos archivos y los dejé afuera: ' + r.ignorados.join(', '), 'warn');
  }

  async function subir(archivos, sumar) {
    try {
      aviso('Leyendo archivos…');
      const nuevos = await Lectura.leerArchivos(archivos);
      if (!nuevos.length) throw new Error('No encontré archivos CSV en lo que elegiste.');
      const previos = sumar ? lotes.map((l) => ({clave: claveLote(l), ambito: l.ambito, usar: l.usar, periodo: l.periodo})) : [];
      cargar(sumar ? [...leidos, ...nuevos.filter((n) => !leidos.some((x) => x.ruta === n.ruta))] : nuevos);
      for (const p of previos) { const l = lotes.find((x) => claveLote(x) === p.clave); if (l) Object.assign(l, {ambito: p.ambito, usar: p.usar, periodo: p.periodo}); }
      aviso('');
      location.hash = '#/confirmar';
      if (location.hash === '#/confirmar') mostrar();
    } catch (e) {
      console.error(e);
      aviso('No se pudieron leer los archivos: ' + e.message, 'bad');
    }
  }

  // ---------------------------------------------------------------- Carga
  function pantallaCarga() {
    const C = window.CONFIG;
    const raiz = el('div', 'sc ap-carga');
    const head = el('header', 'sc-head');
    head.append(el('p', 'sc-kicker', C.canal + ' · YouTube'), el('h1', 'sc-h1', 'Informes de YouTube'),
      el('p', 'sc-lede', 'Subí lo que descargaste de YouTube Studio: uno o varios ZIP, o los CSV sueltos, de cualquier programa y período. La herramienta reconoce cada tabla, te pide confirmar de qué programa es y arma el informe con lo que haya. Todo se procesa en tu navegador.'));
    raiz.append(head);
    const drop = el('label', 'ap-drop');
    const input = el('input');
    input.type = 'file'; input.multiple = true; input.accept = '.csv,.zip'; input.id = 'archivos';
    drop.append(input, el('b', '', 'Elegí los ZIP o CSV'), el('span', '', 'o arrastralos acá, todos juntos'));
    raiz.append(drop);
    input.addEventListener('change', () => subir([...input.files], false));
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('sobre'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('sobre'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('sobre'); subir([...e.dataTransfer.files], false); });
    const ayuda = el('div', 'sc-card');
    ayuda.append(el('h2', 'sc-h3', 'Qué se puede subir'));
    const ul = el('ul', 'sc-ul');
    for (const t of [
      'Cualquier exportación de YouTube Studio (modo avanzado → Exportar → CSV): Contenido, Fuente de tráfico, Tipo de contenido, Ubicación geográfica, Edad, Género, Tipo de dispositivo y otras.',
      'De todo el canal o filtrada por una playlist (un programa). El nombre del ZIP dice de cuál es, y lo confirmás en el paso siguiente.',
      'Para ver chat, reacciones y comentarios de un programa, subí también el Contenido de todo el canal de las mismas fechas: YouTube no los exporta cuando se filtra por playlist.',
      'Para comparar con un período anterior, subí la misma exportación de las dos fechas.',
    ]) ul.append(el('li', '', t));
    ayuda.append(ul);
    raiz.append(ayuda);
    if (lotes.length) {
      const volver = el('a', 'ap-btn', 'Volver a los archivos ya cargados');
      volver.href = '#/confirmar';
      raiz.append(volver);
    }
    app.replaceChildren(raiz);
  }

  // ---------------------------------------------------------------- Confirmación
  function opcionesAmbito(l) {
    const C = window.CONFIG;
    const ops = [['', '— Elegí el programa —'], [Lectura.CANAL, 'Todo el canal'], ...C.programas.map((p) => [p.nombre, p.nombre])];
    const extras = new Set(lotes.map((x) => x.ambito).filter((a) => a && a.startsWith('otra:')));
    if (l.sugerido.ambito && l.sugerido.ambito.startsWith('otra:')) extras.add(l.sugerido.ambito);
    for (const a of extras) ops.push([a, 'Otra playlist: ' + a.slice(5)]);
    return ops;
  }
  function pantallaConfirmar() {
    const raiz = el('div', 'sc');
    const head = el('header', 'sc-head');
    head.append(el('p', 'sc-kicker', window.CONFIG.canal + ' · YouTube'), el('h1', 'sc-h1', 'Revisá lo que subiste'),
      el('p', 'sc-lede', 'Cada fila es una exportación de YouTube Studio. Confirmá de qué programa es cada una (viene sugerido por el nombre del archivo), revisá las fechas y destildá lo que no quieras usar.'));
    raiz.append(head);

    const barraAcc = el('div', 'ap-acciones-conf');
    const selTodos = el('select', 'dash-select');
    for (const [v, t] of opcionesAmbito({sugerido: {}})) selTodos.add(new Option(v ? t : 'Programa para todos…', v));
    const btnTodos = el('button', 'ap-btn', 'Aplicar a todos');
    btnTodos.type = 'button';
    btnTodos.addEventListener('click', () => { if (!selTodos.value) return; lotes.forEach((l) => { if (l.usar) l.ambito = selTodos.value; }); pantallaConfirmar(); });
    const sumar = el('label', 'ap-btn');
    const inSumar = el('input');
    inSumar.type = 'file'; inSumar.multiple = true; inSumar.accept = '.csv,.zip'; inSumar.hidden = true;
    inSumar.addEventListener('change', () => subir([...inSumar.files], true));
    sumar.append(inSumar, document.createTextNode('Sumar más archivos'));
    barraAcc.append(selTodos, btnTodos, sumar);
    raiz.append(barraAcc);

    const t = el('table', 'sc-table ap-conf');
    const cab = t.createTHead().insertRow();
    for (const h of ['Usar', 'Exportación', 'Tipo de tabla', 'Desde', 'Hasta', 'Programa']) cab.append(el('th', '', h));
    const cuerpo = t.createTBody();
    for (const l of lotes) {
      const tr = cuerpo.insertRow();
      tr.className = l.usar ? '' : 'ap-apagado';
      const chk = el('input'); chk.type = 'checkbox'; chk.checked = l.usar;
      chk.addEventListener('change', () => { l.usar = chk.checked; tr.className = l.usar ? '' : 'ap-apagado'; validar(); });
      const tdU = el('td'); tdU.append(chk);
      const tdA = el('td', 'sc-wrap');
      tdA.append(el('div', 'sc-strong', l.ruta.split('/').pop()), el('div', 'sc-muted', l.archivos.map((a) => `${a.nombre} (${a.filas.length} filas)`).join(' · ')));
      if (l.truncado) tdA.append(el('div', 'ap-warn-txt', 'YouTube cortó la tabla en 500 filas.'));
      const tdT = el('td', '', l.etiqueta);
      const fechas = ['desde', 'hasta'].map((k) => {
        const td = el('td');
        const inp = el('input', 'ap-fecha'); inp.type = 'date';
        inp.value = l.periodo ? l.periodo[k] : '';
        inp.addEventListener('change', () => { if (inp.value) { l.periodo = {...(l.periodo || {desde: inp.value, hasta: inp.value}), [k]: inp.value, origen: 'manual'}; } validar(); });
        td.append(inp);
        return td;
      });
      const tdP = el('td');
      const sel = el('select', 'dash-select');
      for (const [v, txt] of opcionesAmbito(l)) sel.add(new Option(txt, v));
      sel.value = l.ambito || '';
      sel.addEventListener('change', () => { l.ambito = sel.value; validar(); });
      tdP.append(sel);
      if (l.sugerido.ambito && l.ambito === l.sugerido.ambito) tdP.append(el('div', 'sc-muted ap-sug', 'Sugerido por el nombre del archivo'));
      tr.append(tdU, tdA, tdT, ...fechas, tdP);
    }
    const marco = el('div', 'sc-table-wrap sc-card');
    marco.append(t);
    raiz.append(marco);

    const pie = el('div', 'ap-pie');
    const msg = el('p', 'sc-note');
    const ir = el('button', 'ap-btn ap-primario', 'Armar el informe');
    ir.type = 'button';
    ir.addEventListener('click', () => {
      modelo = Modelo.construir(lotes);
      if (!guardar()) aviso('El navegador no tiene lugar para recordar estos archivos: la próxima vez vas a tener que volver a subirlos.', 'warn');
      location.hash = '#/informe/' + (modelo.ambitos[0] ? modelo.ambitos[0].slug : 'canal');
    });
    pie.append(msg, ir);
    raiz.append(pie);
    function validar() {
      const usados = lotes.filter((l) => l.usar);
      const sinProg = usados.filter((l) => !l.ambito).length;
      const sinFecha = usados.filter((l) => !l.periodo || !l.periodo.desde || !l.periodo.hasta).length;
      ir.disabled = !usados.length || sinProg > 0;
      msg.textContent = !usados.length ? 'Marcá al menos una exportación.' : sinProg ? `Falta elegir el programa en ${sinProg} ${sinProg === 1 ? 'fila' : 'filas'}.`
        : sinFecha ? `${sinFecha} sin fechas: se van a mostrar, pero no se pueden comparar con otros períodos.` : `${usados.length} exportaciones listas.`;
    }
    validar();
    app.replaceChildren(raiz);
  }

  // ---------------------------------------------------------------- Barra de navegación
  function armarBarra(ruta) {
    barra.replaceChildren();
    barra.hidden = !lotes.length;
    if (!lotes.length) return;
    const nav = el('nav', 'ap-nav');
    const links = [];
    if (modelo) {
      for (const a of modelo.ambitos) links.push(['#/informe/' + a.slug, a.nombre]);
      if (Informe.datosComparativo(modelo)) links.push(['#/informe/comparativo', 'Comparativo de programas']);
      if (modelo.ambitos.length > 1) links.push(['#/informe/todo', 'Todo junto']);
    }
    links.push(['#/confirmar', 'Revisar archivos'], ['#/tablas', 'Tablas']);
    for (const [href, txt] of links) {
      const a = el('a', href === location.hash ? 'activo' : '', txt);
      a.href = href;
      nav.append(a);
    }
    const acc = el('div', 'ap-acciones');
    const imp = el('button', '', 'Imprimir / PDF');
    imp.type = 'button';
    imp.addEventListener('click', () => window.print());
    const nuevo = el('a', 'ap-btn', 'Cargar otros archivos');
    nuevo.href = '#/cargar';
    acc.append(imp, nuevo);
    barra.append(nav, acc);
  }

  // ---------------------------------------------------------------- Rutas
  function mostrar() {
    const ruta = location.hash.replace(/^#\/?/, '');
    const m = /^informe\/(.+)$/.exec(ruta);
    if (!lotes.length || ruta === 'cargar') pantallaCarga();
    else if (ruta === 'confirmar') pantallaConfirmar();
    else if (ruta === 'tablas') Tablas.mostrar(app, leidos);
    else if (m) {
      if (!modelo) modelo = Modelo.construir(lotes);
      if (!modelo.ambitos.length) { location.hash = '#/confirmar'; return; }
      Informe.mostrar(app, modelo, decodeURIComponent(m[1]));
      document.title = (document.querySelector('#app h1') || {}).textContent + ' · ' + window.CONFIG.canal;
    } else { location.hash = modelo || lotes.some((l) => l.ambito) ? '#/informe/canal' : '#/confirmar'; return; }
    armarBarra(location.hash);
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', mostrar);
  let ancho = window.innerWidth, t = null;
  window.addEventListener('resize', () => {
    if (window.innerWidth === ancho || !/^#\/informe\//.test(location.hash)) return;
    ancho = window.innerWidth;
    clearTimeout(t);
    t = setTimeout(() => { const y = window.scrollY; Informe.mostrar(app, modelo, decodeURIComponent(location.hash.replace(/^#\/informe\//, ''))); window.scrollTo(0, y); }, 200);
  });
  // Al imprimir: abrir los desplegables
  window.addEventListener('beforeprint', () => document.querySelectorAll('.sc-details').forEach((d) => { d.dataset.cerrado = d.open ? '' : '1'; d.open = true; }));
  window.addEventListener('afterprint', () => document.querySelectorAll('.sc-details').forEach((d) => { if (d.dataset.cerrado) d.open = false; }));

  // Arranque: carpeta datos/ del sitio; si no hay, lo último que se usó en este navegador
  (async () => {
    const carpeta = await Lectura.leerCarpeta();
    if (carpeta.length) {
      cargar(carpeta);
      aviso('Datos de la carpeta datos/ del sitio. Confirmá los programas para armar el informe.', 'ok');
      location.hash = '#/confirmar';
      mostrar();
      return;
    }
    if (recuperar()) aviso('Se cargaron los archivos de la última vez en este navegador.', 'ok');
    mostrar();
  })();
})();
