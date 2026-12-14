// Lectura de los CSV de YouTube Studio y armado de las tablas que usan los informes.
// Es la misma lógica con la que se armaron los informes originales: una fila por video,
// filtrada por año de publicación, con su programa según la playlist en la que figura.

window.Procesar = (() => {
  // Normaliza nombres de archivo: minúsculas, sin acentos, sin carpetas ni espacios dobles.
  function norm(nombre) {
    return String(nombre).split(/[\\/]/).pop()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/\s+/g, ' ').trim();
  }

  // Parser de CSV con comillas (los títulos y las fechas traen comas adentro).
  function parseCSV(texto, sep = ',') {
    if (texto == null) return null;
    texto = String(texto).replace(/^﻿/, '');
    const filas = [];
    let fila = [], campo = '', comillas = false;
    for (let i = 0; i < texto.length; i++) {
      const c = texto[i];
      if (comillas) {
        if (c === '"') {
          if (texto[i + 1] === '"') { campo += '"'; i++; } else comillas = false;
        } else campo += c;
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
    return filas.slice(1).map((f) => Object.fromEntries(cab.map((h, i) => [h, f[i] === undefined ? '' : f[i]])));
  }

  const num = (v) => { if (v === '' || v == null) return null; const n = Number(String(v).replace(/,/g, '')); return isFinite(n) ? n : null; };
  const MESES = {jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
    ene: 0, abr: 3, ago: 7, set: 8, dic: 11};
  // Fechas de publicación: "Aug 25, 2026", "25 ago 2026", "2026-08-25" o "25/08/2026".
  function fecha(v) {
    const s = String(v || '').trim().toLowerCase().replace(/\./g, '');
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    if (m) return iso(+m[1], +m[2] - 1, +m[3]);
    m = /^([a-z]{3})[a-z]* (\d{1,2}),? (\d{4})$/.exec(s);
    if (m && m[1] in MESES) return iso(+m[3], MESES[m[1]], +m[2]);
    m = /^(\d{1,2}) (?:de )?([a-z]{3})[a-z]*(?: de)? (\d{4})$/.exec(s);
    if (m && m[2] in MESES) return iso(+m[3], MESES[m[2]], +m[1]);
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    if (m) return iso(+m[3], +m[2] - 1, +m[1]);
    return null;
  }
  function iso(y, mo, d) { return y + '-' + String(mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0'); }
  function segundos(v) {
    if (v == null || v === '') return null;
    const p = String(v).split(':').map(Number);
    if (p.some((x) => !isFinite(x))) return null;
    return p.reduce((a, x) => a * 60 + x, 0);
  }

  // archivos: Map(nombre normalizado → texto del CSV)
  function procesar(archivos) {
    const C = window.CONFIG;
    const get = (base, tipo, tabla) => archivos.get(norm(`${base} - ${tipo} - ${tabla}.csv`));
    const faltan = [];
    const tablaCanal = parseCSV(get(C.archivoCanal, 'contenido', 'Datos de la tabla'));
    if (!tablaCanal) throw new Error(`Falta el archivo principal: "${C.archivoCanal} - contenido - Datos de la tabla.csv".`);
    const total = tablaCanal.find((r) => r['Contenido'] === 'Total') || {};
    const videos = tablaCanal.filter((r) => r['Contenido'] && r['Contenido'] !== 'Total');
    for (const r of videos) r._pub = fecha(r['Tiempo de publicación del video']);

    const diarioCSV = parseCSV(get(C.archivoCanal, 'contenido', 'Totales'));
    if (!diarioCSV) faltan.push(`${C.archivoCanal} - contenido - Totales.csv`);
    const diario = (diarioCSV || []).filter((r) => r['Fecha'])
      .map((r) => ({fecha: r['Fecha'], vistas_interesadas: num(r['Vistas interesadas']) || 0}));

    // YouTube Studio exporta como máximo 500 filas por tabla: si se llega, pueden faltar videos
    const tope = [];
    if (videos.length >= 500) tope.push(C.archivoCanal);

    // Programa de cada video según la playlist (el primero que lo nombra gana)
    const programaDe = new Map();
    for (const p of C.programas) {
      const t = parseCSV(get(p.archivo, 'contenido', 'Datos de la tabla'));
      if (!t) { faltan.push(`${p.archivo} - contenido - Datos de la tabla.csv`); continue; }
      if (t.filter((r) => r['Contenido'] && r['Contenido'] !== 'Total').length >= 500) tope.push(p.archivo);
      for (const r of t) if (r['Contenido'] && r['Contenido'] !== 'Total' && !programaDe.has(r['Contenido'])) programaDe.set(r['Contenido'], p.nombre);
    }

    const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const contenidos = videos.filter((r) => r._pub).map((r) => {
      const dur = num(r['Duración']) || 0;
      const formato = dur <= C.maxDuracionShort ? 'Short' : 'Largo';
      const imp = num(r['Impresiones de miniaturas']) || 0, ctr = num(r['Tasa de clics de las miniaturas (%)']) || 0;
      return {
        id: r['Contenido'], titulo: r['Título del video'], fecha: r._pub,
        mes_num: +r._pub.slice(5, 7), mes: meses[+r._pub.slice(5, 7) - 1],
        formato, programa: programaDe.get(r['Contenido']) || (formato === 'Short' ? 'Shorts' : 'Otros vivos y largos'),
        duracion_seg: dur,
        vistas_interesadas: num(r['Vistas interesadas']) || 0, vistas: num(r['Vistas']) || 0,
        horas: Math.round((num(r['Horas de reproducción']) || 0) * 100) / 100,
        vista_media_seg: segundos(r['Duración promedio de vistas']) || 0,
        pct_reproducido: num(r['Porcentaje promedio reproducido (%)']) || 0,
        subs_ganados: num(r['Suscriptores obtenidos']) || 0, subs_perdidos: num(r['Suscriptores perdidos']) || 0,
        subs_netos: num(r['Suscriptores']) || 0,
        me_gusta: num(r['Me gusta']) || 0, no_me_gusta: num(r['No me gusta']) || 0,
        impresiones: imp, ctr, clics_estimados: Math.round(imp * ctr / 100),
        chat: num(r['Mensajes de chat']) || 0, recordatorios: num(r['Recordatorios fijados']) || 0,
        reacciones: num(r['Reacciones']) || 0,
        horas_al_aire: Math.round((num(r['Horas de transmisión']) || 0) * 100) / 100,
      };
    }).sort((a, b) => a.fecha.localeCompare(b.fecha));

    const canal = [{
      vistas_interesadas: num(total['Vistas interesadas']) || 0, vistas: num(total['Vistas']) || 0,
      horas: num(total['Horas de reproducción']) || 0, subs_netos: num(total['Suscriptores']) || 0,
      impresiones: num(total['Impresiones de miniaturas']) || 0, ctr: num(total['Tasa de clics de las miniaturas (%)']) || 0,
      videos_con_actividad: videos.length,
    }];

    const fuentes = [];
    const ambitos = [[C.archivoCanal, 'Canal completo'], ...C.programas.map((p) => [p.archivo, p.nombre])];
    for (const [base, ambito] of ambitos) {
      const t = parseCSV(get(base, 'fuente de trafico', 'Datos de la tabla'));
      if (!t) { faltan.push(`${base} - fuente de trafico - Datos de la tabla.csv`); continue; }
      for (const r of t) {
        if (!r['Fuente de tráfico'] || r['Fuente de tráfico'] === 'Total') continue;
        fuentes.push({
          ambito, fuente: r['Fuente de tráfico'],
          vistas_interesadas: num(r['Vistas interesadas']) || 0, vistas: num(r['Vistas']) || 0,
          horas: Math.round((num(r['Horas de reproducción']) || 0) * 100) / 100,
          vista_media_seg: segundos(r['Duración promedio de vistas']),
          impresiones: num(r['Impresiones de miniaturas']), ctr: num(r['Tasa de clics de las miniaturas (%)']),
        });
      }
    }
    const fechas = diario.map((r) => r.fecha).sort();
    const anios = [...new Set(contenidos.map((r) => +r.fecha.slice(0, 4)))].sort((a, b) => b - a);
    if (!anios.length) throw new Error('La tabla del canal no tiene videos con fecha de publicación reconocible.');
    return {
      contenidos, canal, diario, fuentes,
      meta: {anios, tope, notas: archivos.notas || [], exportDesde: fechas[0] || null, exportHasta: fechas[fechas.length - 1] || null, faltan, cargado: new Date().toISOString()},
    };
  }

  // Recorta los datos a un año: contenidos publicados ese año y vistas diarias de ese año.
  // Las fuentes de tráfico y el total del canal vienen ya sumados y no se pueden recortar.
  function delAnio(d, anio) {
    const enAnio = (r) => +r.fecha.slice(0, 4) === anio;
    const {exportDesde, exportHasta} = d.meta;
    const desde = exportDesde && exportDesde > anio + '-01-01' ? exportDesde : anio + '-01-01';
    const hasta = exportHasta && exportHasta < anio + '-12-31' ? exportHasta : anio + '-12-31';
    return {
      anio,
      contenidos: d.contenidos.filter(enAnio), diario: d.diario.filter(enAnio), canal: d.canal, fuentes: d.fuentes,
      meta: {...d.meta, anio, desde, hasta},
    };
  }

  // Qué tabla es, según sus columnas (el nombre del archivo puede ser cualquiera)
  function tipoDe(filas) {
    const col = new Set(Object.keys((filas && filas[0]) || {}));
    if (col.has('Fuente de tráfico') && !col.has('Fecha')) return ['fuente de trafico', 'Datos de la tabla'];
    if (col.has('Contenido') && col.has('Tiempo de publicación del video') && !col.has('Fecha')) return ['contenido', 'Datos de la tabla'];
    if (col.has('Fecha') && col.has('Vistas interesadas') && !col.has('Contenido') && !col.has('Fuente de tráfico')) return ['contenido', 'Totales'];
    return null;
  }

  // De qué playlist es, buscando el nombre en el archivo, la carpeta o el ZIP (de adentro hacia afuera)
  function playlistDe(ruta) {
    const C = window.CONFIG;
    const limpio = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const sinNumero = (t) => limpio(t).replace(/^\d+ /, '');
    for (const parte of ruta.split(/[\\/]/).reverse().map(limpio)) {
      const p = C.programas.find((q) => parte.includes(sinNumero(q.archivo)) || parte.includes(limpio(q.nombre)));
      if (p) return p.archivo;
      if (parte.includes(sinNumero(C.archivoCanal))) return C.archivoCanal;
    }
    return null;
  }

  // Lee lo que eligió la persona: CSV sueltos y/o ZIP (con o sin carpetas adentro).
  async function leerArchivos(lista) {
    const leidos = [];
    for (const f of lista) {
      if (/\.zip$/i.test(f.name)) {
        if (!window.JSZip) throw new Error('No se pudo cargar el lector de ZIP. Revisá la conexión o subí los CSV sueltos.');
        const zip = await window.JSZip.loadAsync(f);
        for (const entrada of Object.values(zip.files)) {
          if (!entrada.dir && /\.csv$/i.test(entrada.name) && !/__MACOSX/.test(entrada.name)) leidos.push({ruta: f.name + '/' + entrada.name, texto: await entrada.async('string')});
        }
      } else if (/\.csv$/i.test(f.name)) {
        leidos.push({ruta: f.webkitRelativePath || f.name, texto: await f.text()});
      }
    }
    return clasificar(leidos);
  }

  function clasificar(leidos) {
    const C = window.CONFIG;
    const mapa = new Map();
    const filasDe = new Map();
    const sinPlaylist = [];
    const noSirven = [];
    const guardar = (base, tipo, a) => {
      const clave = norm(`${base} - ${tipo[0]} - ${tipo[1]}.csv`);
      if ((filasDe.get(clave) || 0) >= a.filas) return; // si hay dos, queda la más completa
      filasDe.set(clave, a.filas);
      mapa.set(clave, a.texto);
    };
    for (const a of leidos) {
      const filas = parseCSV(a.texto);
      let tipo = tipoDe(filas);
      if (tipo && tipo[1] === 'Totales' && /fuente|trafico/.test(norm(a.ruta.replace(/[\\/]/g, ' ')))) tipo = ['fuente de trafico', 'Totales'];
      if (!tipo) { noSirven.push({...a, columnas: Object.keys((filas && filas[0]) || {})}); continue; }
      a.filas = filas.length;
      const base = playlistDe(a.ruta);
      if (base) guardar(base, tipo, a); else sinPlaylist.push({...a, tipo});
    }
    // Lo que no nombra ningún programa se toma como del canal completo, si no vino uno con ese nombre
    const notas = [];
    sinPlaylist.sort((x, y) => y.filas - x.filas);
    for (const a of sinPlaylist) {
      const clave = norm(`${C.archivoCanal} - ${a.tipo[0]} - ${a.tipo[1]}.csv`);
      if (mapa.has(clave)) notas.push(`No usé «${a.ruta}»: no sé de qué programa es.`);
      else {
        guardar(C.archivoCanal, a.tipo, a);
        notas.push(`Tomé «${a.ruta}» como dato de todo el canal.`);
      }
    }
    mapa.notas = notas;
    mapa.extras = leidos.map(({ruta, texto}) => ({ruta, texto}));
    return mapa;
  }

  // Busca los CSV en la carpeta datos/ del sitio (para quien los sube al repositorio).
  async function leerCarpeta() {
    const C = window.CONFIG;
    const bases = [C.archivoCanal, ...C.programas.map((p) => p.archivo)];
    const pedidos = [];
    for (const b of bases) {
      for (const [tipo, tabla] of [['contenido', 'Datos de la tabla'], ['fuente de trafico', 'Datos de la tabla']]) pedidos.push(`${b} - ${tipo} - ${tabla}.csv`);
    }
    pedidos.push(`${C.archivoCanal} - contenido - Totales.csv`);
    const mapa = new Map();
    // Primero el archivo principal: si no está, no hay carpeta datos/ y no se pide nada más.
    try {
      const r = await fetch('datos/' + encodeURIComponent(pedidos[0]), {cache: 'no-store'});
      if (!r.ok) return mapa;
    } catch (e) { return mapa; }
    await Promise.all(pedidos.map(async (nombre) => {
      try {
        const r = await fetch('datos/' + encodeURIComponent(nombre), {cache: 'no-store'});
        if (r.ok) mapa.set(norm(nombre), await r.text());
      } catch (e) { /* sin carpeta datos/ */ }
    }));
    return mapa;
  }

  return {procesar, delAnio, clasificar, playlistDe, leerArchivos, leerCarpeta, parseCSV, norm, fecha};
})();
