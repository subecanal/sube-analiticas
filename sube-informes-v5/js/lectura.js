// Lectura de lo que se sube: ZIP o CSV de YouTube Studio.
// Cada CSV se reconoce por sus columnas (no por el nombre) y se agrupa en "lotes":
// un lote es una exportación de YouTube (Datos de la tabla + Datos del gráfico + Totales).
window.Lectura = (() => {
  const CANAL = '__canal__';

  // ---------------------------------------------------------------- CSV
  function separador(texto) {
    const linea = String(texto).split(/\r?\n/)[0].replace(/"[^"]*"/g, '');
    return [',', ';', '\t'].sort((a, b) => linea.split(b).length - linea.split(a).length)[0];
  }
  function parseCSV(texto, sep) {
    if (texto == null) return null;
    texto = String(texto).replace(/^﻿/, '');
    sep = sep || separador(texto);
    const filas = [];
    let fila = [], campo = '', comillas = false;
    for (let i = 0; i < texto.length; i++) {
      const c = texto[i];
      if (comillas) {
        if (c === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else comillas = false; } else campo += c;
      } else if (c === '"') comillas = true;
      else if (c === sep) { fila.push(campo); campo = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && texto[i + 1] === '\n') i++;
        fila.push(campo); campo = '';
        if (fila.length > 1 || fila[0] !== '') filas.push(fila);
        fila = [];
      } else campo += c;
    }
    if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
    if (!filas.length) return [];
    const cab = filas[0].map((h) => h.trim());
    // Si el CSV pasó por Excel (punto y coma), los números vienen como 1.234,5
    const arreglar = sep === ';' ? (v) => (/^-?[\d.]+,\d+$|^-?\d{1,3}(\.\d{3})+$/.test(v) ? v.replace(/\./g, '').replace(',', '.') : v) : (v) => v;
    return filas.slice(1).map((f) => Object.fromEntries(cab.map((h, i) => [h, f[i] === undefined ? '' : arreglar(f[i].trim())])));
  }

  // ---------------------------------------------------------------- Qué tabla es
  const DIMENSIONES = {
    'Contenido': ['contenido', 'Contenido'],
    'Fuente de tráfico': ['fuente', 'Fuentes de tráfico'],
    'Tipo de contenido': ['formato', 'Tipo de contenido'],
    'Ubicación geográfica': ['geo', 'Ubicación geográfica'],
    'Ciudad': ['ciudad', 'Ciudades'],
    'Edad del usuario': ['edad', 'Edad'],
    'Género del usuario': ['genero', 'Género'],
    'Tipo de dispositivo': ['dispositivo', 'Dispositivos'],
  };
  function dimDe(columna) {
    if (DIMENSIONES[columna]) return {dim: DIMENSIONES[columna][0], etiqueta: DIMENSIONES[columna][1], columna};
    return {dim: 'otra:' + columna, etiqueta: columna, columna};
  }
  // rol: tabla (una fila por elemento), grafico (fecha × elemento), totales (fecha y totales)
  function detectar(filas) {
    const cols = Object.keys((filas && filas[0]) || {});
    if (!cols.length) return null;
    if (cols[0] === 'Fecha') {
      const otras = cols.slice(1);
      const dimCol = otras.find((c) => DIMENSIONES[c]) || otras.find((c) => filas.slice(0, 20).some((r) => r[c] !== '' && SC.num(r[c]) == null && SC.seg(r[c]) == null));
      return dimCol ? {rol: 'grafico', ...dimDe(dimCol), columnas: cols} : {rol: 'totales', dim: null, etiqueta: 'Evolución diaria', columnas: cols};
    }
    return {rol: 'tabla', ...dimDe(cols[0]), columnas: cols};
  }

  // ---------------------------------------------------------------- A qué programa pertenece (sugerencia)
  function candidatos() {
    const C = window.CONFIG;
    const out = C.aliasCanal.map((a) => [SC.norm(a), CANAL]);
    for (const p of C.programas) for (const a of [p.nombre, ...(p.alias || [])]) {
      out.push([SC.norm(a), p.nombre]);
      out.push([SC.norm(a).replace(/^\d+ /, ''), p.nombre]);
    }
    return out.filter(([a]) => a.length >= 3).sort((a, b) => b[0].length - a[0].length);
  }
  // Nombre de YouTube: "Contenido_2026-11-15_2026-12-13_El_Amplificador.zip"
  const RE_YT = /(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})_(.+?)(\.zip)?$/i;
  function sugerir(ruta) {
    const partes = ruta.split('/').map((p) => p.replace(/\.(csv|zip)$/i, '')).reverse();
    const cand = candidatos();
    for (const parte of partes) {
      const m = RE_YT.exec(parte);
      const texto = SC.norm(m ? m[3].replace(/_/g, ' ') : parte);
      if (!texto) continue;
      const hit = cand.find(([a]) => (m ? texto === a || texto.includes(a) : (' ' + texto + ' ').includes(' ' + a + ' ')));
      if (hit) return {ambito: hit[1], motivo: 'nombre'};
      if (m) return {ambito: 'otra:' + m[3].replace(/_/g, ' ').trim(), motivo: 'nombre'};
    }
    return {ambito: '', motivo: null};
  }

  // ---------------------------------------------------------------- Lotes
  const sinRol = (n) => SC.norm(n.replace(/\.csv$/i, '')).replace(/\b(datos de la tabla|datos del grafico|totales)\b/g, '').trim();
  function agrupar(leidos) {
    const lotes = new Map();
    const ignorados = [];
    for (const a of leidos) {
      const filas0 = parseCSV(a.texto);
      const info = detectar(filas0);
      if (!info) { ignorados.push(a.ruta); continue; }
      const truncado = filas0.some((r) => /^Mostrando los/i.test(String(Object.values(r)[0])));
      const filas = filas0.filter((r) => !/^Mostrando los/i.test(String(Object.values(r)[0])));
      const partes = a.ruta.split('/');
      const archivo = partes.pop();
      const clave = partes.join('/') + '|' + sinRol(archivo);
      const lote = lotes.get(clave) || {id: 'l' + (lotes.size + 1), ruta: partes.join('/') || archivo, nombreBase: sinRol(archivo), archivos: []};
      lote.archivos.push({nombre: archivo, ruta: a.ruta, texto: a.texto, filas, truncado, ...info});
      lotes.set(clave, lote);
    }
    const out = [];
    for (const l of lotes.values()) {
      const tabla = l.archivos.find((x) => x.rol === 'tabla');
      const graf = l.archivos.find((x) => x.rol === 'grafico');
      const ref = tabla || graf || l.archivos[0];
      l.dim = ref.dim || 'totales';
      l.etiqueta = ref.etiqueta;
      l.truncado = l.archivos.some((x) => x.truncado);
      // Período: el que dice el nombre del ZIP de YouTube (es el que se pidió al exportar);
      // si no hay nombre de YouTube, las fechas de "Totales" o del gráfico
      const fechas = l.archivos.filter((x) => x.rol !== 'tabla').flatMap((x) => x.filas.map((r) => r['Fecha'])).filter((f) => /^\d{4}-\d\d-\d\d/.test(f)).sort();
      const m = RE_YT.exec(l.ruta) || l.archivos.map((x) => RE_YT.exec(x.ruta)).find(Boolean);
      if (m) l.periodo = {desde: m[1], hasta: m[2], origen: 'nombre'};
      else if (fechas.length) l.periodo = {desde: fechas[0], hasta: fechas[fechas.length - 1], origen: 'fechas'};
      else l.periodo = null;
      l.sugerido = sugerir(l.archivos[0].ruta);
      l.ambito = l.sugerido.ambito;
      l.usar = true;
      out.push(l);
    }
    const orden = ['contenido', 'formato', 'fuente', 'geo', 'ciudad', 'edad', 'genero', 'dispositivo'];
    out.sort((a, b) => (a.ambito === CANAL ? -1 : 0) - (b.ambito === CANAL ? -1 : 0) || String(a.ambito).localeCompare(String(b.ambito))
      || (orden.indexOf(a.dim) + 1 || 99) - (orden.indexOf(b.dim) + 1 || 99));
    return {lotes: out, ignorados};
  }

  // ---------------------------------------------------------------- Archivos
  async function leerArchivos(lista) {
    const leidos = [];
    for (const f of lista) {
      if (/\.zip$/i.test(f.name)) {
        if (!window.JSZip) throw new Error('No se pudo cargar el lector de ZIP. Revisá la conexión o subí los CSV sueltos.');
        const zip = await window.JSZip.loadAsync(f);
        for (const e of Object.values(zip.files)) {
          if (!e.dir && /\.csv$/i.test(e.name) && !/__MACOSX/.test(e.name)) leidos.push({ruta: f.name + '/' + e.name, texto: await e.async('string')});
        }
      } else if (/\.csv$/i.test(f.name)) {
        leidos.push({ruta: f.webkitRelativePath || f.name, texto: await f.text()});
      }
    }
    return leidos;
  }

  // Carpeta datos/ del sitio: lee datos/lista.txt (un archivo por línea, ZIP o CSV)
  async function leerCarpeta() {
    try {
      const r = await fetch('datos/lista.txt', {cache: 'no-store'});
      if (!r.ok) return [];
      const nombres = (await r.text()).split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith('#'));
      const archivos = [];
      for (const n of nombres) {
        const resp = await fetch('datos/' + n.split('/').map(encodeURIComponent).join('/'), {cache: 'no-store'});
        if (!resp.ok) continue;
        const blob = await resp.blob();
        archivos.push(new File([blob], n.split('/').pop()));
      }
      return leerArchivos(archivos);
    } catch (e) { return []; }
  }

  const nombreAmbito = (a) => (a === CANAL ? 'Todo el canal' : String(a || '').replace(/^otra:/, ''));
  return {CANAL, parseCSV, detectar, agrupar, leerArchivos, leerCarpeta, sugerir, nombreAmbito, separador};
})();
