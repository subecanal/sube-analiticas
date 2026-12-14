// Cálculos de los informes. Reciben las tablas que arma procesar.js y devuelven filas listas para dibujar.


dash.calc('kpis', {
  title: 'Totales de lo publicado en el año',
  description: 'Suma de cada métrica sobre los contenidos publicados en el año y su peso sobre el total del canal.',
  inputs: ['contenidos', 'canal'],
  fn: (contenidos, canal) => {
    const sum = (k) => contenidos.reduce((a, r) => a + (Number(r[k]) || 0), 0);
    const vi = sum('vistas_interesadas');
    const imp = sum('impresiones');
    const horas = sum('horas');
    const total = canal[0] || {};
    const r1 = (v) => Math.round(v * 10) / 10;
    return [{
      piezas: contenidos.length,
      shorts: contenidos.filter((r) => r.formato === 'Short').length,
      largos: contenidos.filter((r) => r.formato === 'Largo').length,
      vistas_interesadas: vi,
      vistas: sum('vistas'),
      horas: Math.round(horas),
      subs_netos: sum('subs_netos'),
      subs_ganados: sum('subs_ganados'),
      subs_perdidos: sum('subs_perdidos'),
      impresiones: imp,
      ctr: Math.round(contenidos.reduce((a, r) => a + r.impresiones * r.ctr, 0) / imp * 100) / 100,
      me_gusta: sum('me_gusta'),
      chat: sum('chat'),
      reacciones: sum('reacciones'),
      vista_media_seg: Math.round(contenidos.reduce((a, r) => a + r.vista_media_seg * r.vistas_interesadas, 0) / vi),
      pct_vi_canal: r1(vi / Number(total.vistas_interesadas) * 100),
      pct_horas_canal: r1(horas / Number(total.horas) * 100),
      pct_interesadas: r1(vi / sum('vistas') * 100),
    }];
  },
});

dash.calc('semanal', {
  title: 'Vistas interesadas por semana (todo el canal)',
  description: 'Suma semanal (lunes a domingo) de las vistas interesadas diarias de todo el canal, sin importar el año de publicación.',
  inputs: ['diario'],
  fn: (diario) => {
    const semanas = new Map();
    for (const r of diario) {
      const d = new Date(r.fecha + 'T00:00:00Z');
      d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
      const k = d.toISOString().slice(0, 10);
      const s = semanas.get(k) || {semana: k, vistas_interesadas: 0, dias: 0};
      s.vistas_interesadas += Number(r.vistas_interesadas) || 0;
      s.dias += 1;
      semanas.set(k, s);
    }
    return [...semanas.values()].sort((a, b) => a.semana.localeCompare(b.semana));
  },
});

dash.calc('mensual', {
  title: 'Rendimiento por mes de publicación',
  description: 'Contenidos publicados en el año agrupados por el mes en que se publicaron, separados en Shorts (hasta 3 minutos) y contenidos largos.',
  inputs: ['contenidos'],
  fn: (contenidos) => {
    const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    return meses.map((mes, i) => {
      const rows = contenidos.filter((r) => Number(r.mes_num) === i + 1);
      const s = rows.filter((r) => r.formato === 'Short');
      const l = rows.filter((r) => r.formato === 'Largo');
      const sum = (rs, k) => rs.reduce((a, r) => a + (Number(r[k]) || 0), 0);
      return {
        mes_num: i + 1, mes,
        piezas: rows.length, piezas_short: s.length, piezas_largo: l.length,
        vi_short: sum(s, 'vistas_interesadas'), vi_largo: sum(l, 'vistas_interesadas'),
        vistas_interesadas: sum(rows, 'vistas_interesadas'),
        horas: Math.round(sum(rows, 'horas') * 10) / 10,
        subs_netos: sum(rows, 'subs_netos'),
      };
    });
  },
});

dash.calc('mix', {
  title: 'Shorts vs. contenidos largos',
  description: 'Qué parte de cada métrica aportan los Shorts (hasta 3 minutos) y los contenidos largos publicados en el año.',
  inputs: ['contenidos'],
  fn: (contenidos) => {
    const metricas = [
      ['piezas', 'Piezas publicadas'],
      ['impresiones', 'Impresiones'],
      ['vistas', 'Vistas'],
      ['vistas_interesadas', 'Vistas interesadas'],
      ['horas', 'Horas de reproducción'],
      ['subs_netos', 'Suscriptores netos'],
      ['me_gusta', 'Me gusta'],
    ];
    const val = (rs, k) => (k === 'piezas' ? rs.length : rs.reduce((a, r) => a + (Number(r[k]) || 0), 0));
    const s = contenidos.filter((r) => r.formato === 'Short');
    const l = contenidos.filter((r) => r.formato === 'Largo');
    return metricas.map(([clave, metrica]) => {
      const vs = val(s, clave), vl = val(l, clave);
      const pct = Math.round(vs / (vs + vl) * 1000) / 10;
      return {clave, metrica, short: Math.round(vs), largo: Math.round(vl), pct_short: pct, pct_largo: Math.round((100 - pct) * 10) / 10};
    });
  },
});

dash.calc('formatos', {
  title: 'Resumen por formato',
  description: 'Totales y conversión de Shorts (hasta 3 minutos) y contenidos largos publicados en el año.',
  inputs: ['contenidos'],
  fn: (contenidos) => ['Short', 'Largo'].map((formato) => {
    const rs = contenidos.filter((r) => r.formato === formato);
    const sum = (k) => rs.reduce((a, r) => a + (Number(r[k]) || 0), 0);
    const vi = sum('vistas_interesadas'), subs = sum('subs_netos'), imp = sum('impresiones');
    return {
      formato, piezas: rs.length, vistas_interesadas: vi, horas: Math.round(sum('horas')), subs_netos: subs,
      vi_por_sub: subs ? Math.round(vi / subs) : null,
      vista_media_seg: vi ? Math.round(rs.reduce((a, r) => a + r.vista_media_seg * r.vistas_interesadas, 0) / vi) : null,
      ctr: imp ? Math.round(rs.reduce((a, r) => a + r.impresiones * r.ctr, 0) / imp * 100) / 100 : null,
    };
  }),
});

dash.calc('fuentes_canal', {
  title: 'Fuentes de tráfico de todo el canal',
  description: 'Por dónde llegaron las vistas interesadas de todo el canal en el año: las 8 vías principales y el resto sumado en "Otras vías".',
  inputs: ['fuentes'],
  fn: (fuentes) => {
    const nombres = {
      'Feed de Shorts': 'Feed de Shorts',
      'Funciones de exploración': 'Inicio / Exploración',
      'Externas': 'Fuentes externas',
      'Búsqueda de YouTube': 'Búsqueda de YouTube',
      'Canales de usuario': 'Página del canal',
      'Videos sugeridos': 'Videos sugeridos',
      'Directa o desconocida': 'Directa o desconocida',
      'Otras funciones de YouTube': 'Otras funciones de YouTube',
      'Playlists': 'Playlists',
      'Live Redirect': 'Redirección desde otro vivo',
    };
    const rows = fuentes.filter((r) => r.ambito === 'Canal completo').sort((a, b) => b.vistas_interesadas - a.vistas_interesadas);
    const totVi = rows.reduce((a, r) => a + r.vistas_interesadas, 0);
    const totH = rows.reduce((a, r) => a + r.horas, 0);
    const top = rows.slice(0, 8);
    const resto = rows.slice(8);
    const out = top.map((r) => ({
      fuente: r.fuente, nombre: nombres[r.fuente] || r.fuente,
      vistas_interesadas: r.vistas_interesadas, horas: Math.round(r.horas),
      vista_media_seg: r.vista_media_seg, impresiones: r.impresiones, ctr: r.ctr,
    }));
    if (resto.length) {
      const vi = resto.reduce((a, r) => a + r.vistas_interesadas, 0);
      out.push({
        fuente: 'Otras vías', nombre: 'Otras vías',
        vistas_interesadas: vi, horas: Math.round(resto.reduce((a, r) => a + r.horas, 0)),
        vista_media_seg: Math.round(resto.reduce((a, r) => a + r.vista_media_seg * r.vistas_interesadas, 0) / vi),
        impresiones: null, ctr: null,
      });
    }
    return out.map((r) => ({...r, pct_vi: Math.round(r.vistas_interesadas / totVi * 1000) / 10, pct_horas: Math.round(r.horas / totH * 1000) / 10}));
  },
});

dash.calc('programas', {
  title: 'Comparativo de programas y formatos',
  description: 'Una fila por programa o formato, solo con episodios publicados en el año. Promedios por episodio; CTR ponderado por impresiones; vista media ponderada por vistas interesadas.',
  inputs: ['contenidos'],
  fn: (contenidos) => {
    const regulares = window.CONFIG.programas.filter((p) => p.tipo === 'vivo').map((p) => p.nombre);
    const otros = window.CONFIG.programas.filter((p) => p.tipo !== 'vivo').map((p) => p.nombre);
    const r1 = (v) => Math.round(v * 10) / 10;
    const rows = [...regulares, ...otros].filter((programa) => contenidos.some((r) => r.programa === programa)).map((programa) => {
      const rs = contenidos.filter((r) => r.programa === programa);
      const sum = (k) => rs.reduce((a, r) => a + (Number(r[k]) || 0), 0);
      const vi = sum('vistas_interesadas');
      const imp = sum('impresiones');
      const orden = rs.map((r) => r.vistas_interesadas).sort((a, b) => a - b);
      const n = orden.length;
      const mediana = n ? (n % 2 ? orden[(n - 1) / 2] : (orden[n / 2 - 1] + orden[n / 2]) / 2) : null;
      return {
        programa, tipo: regulares.includes(programa) ? 'Programa en vivo' : 'Otro formato',
        episodios: n,
        vistas_interesadas: vi,
        vi_prom: n ? r1(vi / n) : null,
        vi_mediana: mediana,
        vistas: sum('vistas'),
        horas: Math.round(sum('horas')),
        horas_prom: n ? r1(sum('horas') / n) : null,
        vista_media_seg: vi ? Math.round(rs.reduce((a, r) => a + r.vista_media_seg * r.vistas_interesadas, 0) / vi) : null,
        pct_reproducido: vi ? r1(rs.reduce((a, r) => a + r.pct_reproducido * r.vistas_interesadas, 0) / vi) : null,
        subs_netos: sum('subs_netos'),
        subs_100: vi ? Math.round(sum('subs_netos') / vi * 10000) / 100 : null,
        impresiones: imp,
        ctr: imp ? Math.round(rs.reduce((a, r) => a + r.impresiones * r.ctr, 0) / imp * 100) / 100 : null,
        me_gusta: sum('me_gusta'),
        chat: sum('chat'),
        reacciones: sum('reacciones'),
        horas_al_aire: r1(sum('horas_al_aire')),
      };
    });
    // Nivel frente a los otros programas en vivo: los mejores puestos alto, los últimos bajo. Los formatos complementarios no llevan nivel.
    const vivos = rows.filter((r) => r.tipo === 'Programa en vivo');
    const extremo = Math.max(1, Math.round(vivos.length * 2 / 7));
    for (const k of ['vi_prom', 'vi_mediana', 'horas_prom', 'vista_media_seg', 'pct_reproducido', 'subs_100', 'ctr']) {
      vivos.slice().sort((a, b) => b[k] - a[k]).forEach((r, i) => { r['nivel_' + k] = i < extremo ? 'alto' : i >= vivos.length - extremo ? 'bajo' : 'medio'; });
    }
    return rows;
  },
});

dash.calc('programa_sel', {
  title: 'Programa elegido: totales',
  description: 'La fila del comparativo que corresponde al programa elegido en el selector.',
  inputs: ['programas'],
  fn: (programas) => {
    const elegido = dash.params().programa || window.CONFIG.programas[0].nombre;
    return programas.filter((r) => r.programa === elegido);
  },
});

dash.calc('episodios_sel', {
  title: 'Programa elegido: episodios',
  description: 'Episodios publicados en el año del programa elegido, en orden de publicación.',
  inputs: ['contenidos'],
  fn: (contenidos) => {
    const elegido = dash.params().programa || window.CONFIG.programas[0].nombre;
    const rows = contenidos.filter((r) => r.programa === elegido).sort((a, b) => a.fecha.localeCompare(b.fecha)).map((r) => ({...r}));
    // Nivel de cada emisión frente a las demás del programa: tercio superior, medio e inferior
    for (const k of ['vistas_interesadas', 'vistas', 'horas', 'vista_media_seg', 'subs_netos', 'ctr', 'chat']) {
      const s = rows.slice().sort((a, b) => b[k] - a[k]);
      s.forEach((r, i) => { r['nivel_' + k] = i < s.length / 3 ? 'alto' : i >= (2 * s.length) / 3 ? 'bajo' : 'medio'; });
    }
    return rows;
  },
});

dash.calc('fuentes_sel', {
  title: 'Programa elegido: fuentes de tráfico',
  description: 'Fuentes de tráfico de la playlist del programa elegido (las 6 principales y el resto sumado).',
  inputs: ['fuentes'],
  fn: (fuentes) => {
    const elegido = dash.params().programa || window.CONFIG.programas[0].nombre;
    const nombres = {
      'Funciones de exploración': 'Inicio / Exploración', 'Externas': 'Fuentes externas',
      'Canales de usuario': 'Página del canal', 'Live Redirect': 'Redirección desde otro vivo',
    };
    const rows = fuentes.filter((r) => r.ambito === elegido).sort((a, b) => b.vistas_interesadas - a.vistas_interesadas);
    const tot = rows.reduce((a, r) => a + r.vistas_interesadas, 0);
    const top = rows.slice(0, 6).map((r) => ({fuente: r.fuente, nombre: nombres[r.fuente] || r.fuente, vistas_interesadas: r.vistas_interesadas, vista_media_seg: r.vista_media_seg, ctr: r.ctr}));
    const resto = rows.slice(6);
    if (resto.length) top.push({fuente: 'Otras vías', nombre: 'Otras vías', vistas_interesadas: resto.reduce((a, r) => a + r.vistas_interesadas, 0), vista_media_seg: null, ctr: null});
    return top.map((r) => ({...r, pct_vi: tot ? Math.round(r.vistas_interesadas / tot * 1000) / 10 : 0}));
  },
});

// ---- Informe por programa

dash.calc('episodios', {
  title: 'Episodios del año de los programas en vivo',
  description: 'Cada emisión publicada en el año con tasas de comunidad, rasgos del título y su nivel (alto, medio, bajo) frente a las otras emisiones del mismo programa.',
  inputs: ['contenidos'],
  fn: (contenidos) => {
    const orden = (window.CONFIG.programas.filter((p) => p.tipo === 'vivo').map((p) => p.nombre));
    const gancho = (t) => String(t).split('|')[0].replace(/#\s?\d+/g, '').replace(/\s+/g, ' ').trim();
    const rasgos = {
      pregunta: (g) => /[¿?]/.test(g),
      numero: (g) => /\d/.test(g),
      emoji: (g) => /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]/u.test(g),
      dos_puntos: (g) => g.includes(':'),
      invitado: (g) => /\b(con|visita|visitan|recibimos|lleg[oó]|se sube|entrevista|invitad)/i.test(g),
      mayusculas: (g) => { const l = g.replace(/[^\p{L}]/gu, ''); return l.length > 0 && l.replace(/[^\p{Lu}]/gu, '').length / l.length > 0.8; },
      corto: (g) => g.length <= 45,
    };
    const r1 = (v) => Math.round(v * 10) / 10;
    const out = [];
    for (const programa of orden) {
      const rs = contenidos.filter((r) => r.programa === programa).sort((a, b) => a.fecha.localeCompare(b.fecha));
      if (!rs.length) continue;
      const med = (k) => { const s = rs.map((r) => r[k]).sort((a, b) => a - b); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
      const medCtr = med('ctr'), medVi = med('vistas_interesadas');
      const rows = rs.map((r, i) => {
        const g = gancho(r.titulo);
        const m = /#\s?(\d+)/.exec(r.titulo);
        const row = {
          id: r.id, programa, titulo: r.titulo, gancho: g, ep: m ? '#' + m[1] : String(i + 1), fecha: r.fecha,
          vistas_interesadas: r.vistas_interesadas, vistas: r.vistas, horas: r.horas,
          vista_media_seg: r.vista_media_seg, pct_reproducido: r.pct_reproducido,
          subs_netos: r.subs_netos, impresiones: r.impresiones, ctr: r.ctr,
          chat: r.chat, reacciones: r.reacciones, me_gusta: r.me_gusta, no_me_gusta: r.no_me_gusta,
          recordatorios: r.recordatorios, minutos_aire: Math.round(r.horas_al_aire * 60),
          chat_100: r.vistas_interesadas ? r1(r.chat / r.vistas_interesadas * 100) : null,
          chat_hora: r.horas_al_aire ? Math.round(r.chat / r.horas_al_aire) : null,
          indice_ctr: medCtr ? Math.round(r.ctr / medCtr * 100) : null,
          indice_vi: medVi ? Math.round(r.vistas_interesadas / medVi * 100) : null,
          largo_gancho: g.length,
        };
        for (const [k, f] of Object.entries(rasgos)) row['t_' + k] = f(g) ? 1 : 0;
        return row;
      });
      // Nivel de cada emisión frente a las demás del mismo programa: tercio superior, medio e inferior
      for (const k of ['vistas_interesadas', 'ctr', 'chat', 'reacciones', 'me_gusta', 'vista_media_seg', 'subs_netos', 'chat_hora']) {
        const s = rows.filter((r) => r[k] != null).slice().sort((a, b) => b[k] - a[k]);
        const n = s.length;
        s.forEach((r, i) => { r['nivel_' + k] = i < n / 3 ? 'alto' : i >= (2 * n) / 3 ? 'bajo' : 'medio'; });
      }
      out.push(...rows);
    }
    return out;
  },
});

dash.calc('comunidad', {
  title: 'Comunidad y rendimiento por programa',
  description: 'Una fila por programa, con promedios por emisión, tasas de participación y su nivel frente a los otros 6 programas (los mejores puestos: alto; los últimos: bajo).',
  inputs: ['episodios'],
  fn: (episodios) => {
    const orden = (window.CONFIG.programas.filter((p) => p.tipo === 'vivo').map((p) => p.nombre));
    const r1 = (v) => Math.round(v * 10) / 10;
    const r2 = (v) => Math.round(v * 100) / 100;
    const rows = orden.filter((programa) => episodios.some((r) => r.programa === programa)).map((programa, idx) => {
      const rs = episodios.filter((r) => r.programa === programa);
      const n = rs.length;
      const sum = (k) => rs.reduce((a, r) => a + (Number(r[k]) || 0), 0);
      const vi = sum('vistas_interesadas'), imp = sum('impresiones'), aire = sum('minutos_aire') / 60;
      const top = (k, dir = 1) => rs.reduce((a, r) => (dir * r[k] > dir * a[k] ? r : a), rs[0]);
      const mejorCtr = top('ctr'), peorCtr = top('ctr', -1), topChat = top('chat'), topVi = top('vistas_interesadas'), topSubs = top('subs_netos');
      return {
        orden: idx + 1, programa, episodios: n,
        vi_prom: r1(vi / n), horas_prom: r1(sum('horas') / n),
        vista_media_seg: Math.round(rs.reduce((a, r) => a + r.vista_media_seg * r.vistas_interesadas, 0) / vi),
        ctr: r2(rs.reduce((a, r) => a + r.impresiones * r.ctr, 0) / imp),
        impresiones_ep: Math.round(imp / n),
        subs_netos: sum('subs_netos'), subs_100: r2(sum('subs_netos') / vi * 100),
        chat_total: sum('chat'), chat_ep: r1(sum('chat') / n), reac_ep: r1(sum('reacciones') / n), likes_ep: r1(sum('me_gusta') / n),
        rec_ep: r1(sum('recordatorios') / n), recordatorios: sum('recordatorios'),
        chat_hora: Math.round(sum('chat') / aire), reac_hora: Math.round(sum('reacciones') / aire),
        chat_100: r1(sum('chat') / vi * 100), reac_100: r1(sum('reacciones') / vi * 100), likes_100: r1(sum('me_gusta') / vi * 100),
        inter_100: r1((sum('chat') + sum('reacciones') + sum('me_gusta')) / vi * 100),
        aprobacion: r1(sum('me_gusta') / Math.max(1, sum('me_gusta') + sum('no_me_gusta')) * 100),
        minutos_aire_ep: Math.round(aire * 60 / n),
        vi_1a: Math.round(rs.slice(0, Math.floor(n / 2)).reduce((s, r) => s + r.vistas_interesadas, 0) / Math.floor(n / 2)),
        vi_2a: Math.round(rs.slice(Math.floor(n / 2)).reduce((s, r) => s + r.vistas_interesadas, 0) / (n - Math.floor(n / 2))),
        chat_1a: Math.round(rs.slice(0, Math.floor(n / 2)).reduce((s, r) => s + r.chat, 0) / Math.floor(n / 2)),
        chat_2a: Math.round(rs.slice(Math.floor(n / 2)).reduce((s, r) => s + r.chat, 0) / (n - Math.floor(n / 2))),
        n_mayusculas: sum('t_mayusculas'), n_pregunta: sum('t_pregunta'), n_emoji: sum('t_emoji'), n_invitado: sum('t_invitado'),
        top_vi_gancho: topVi.gancho, top_vi: topVi.vistas_interesadas,
        mejor_ctr_gancho: mejorCtr.gancho, mejor_ctr: mejorCtr.ctr,
        peor_ctr_gancho: peorCtr.gancho, peor_ctr: peorCtr.ctr,
        top_chat_gancho: topChat.gancho, top_chat: topChat.chat,
        top_subs_gancho: topSubs.gancho, top_subs: topSubs.subs_netos,
      };
    });
    // Nivel frente a los otros programas: puestos 1-2 alto, 3-5 medio, 6-7 bajo
    for (const k of ['vi_prom', 'horas_prom', 'vista_media_seg', 'ctr', 'subs_100', 'chat_ep', 'reac_ep', 'likes_ep', 'rec_ep', 'chat_hora', 'reac_hora', 'chat_100', 'reac_100', 'likes_100', 'inter_100', 'aprobacion']) {
      const s = rows.slice().sort((a, b) => b[k] - a[k]);
      const extremo = Math.max(1, Math.round(s.length * 2 / 7));
      s.forEach((r, i) => { r['nivel_' + k] = i < extremo ? 'alto' : i >= s.length - extremo ? 'bajo' : 'medio'; });
    }
    return rows;
  },
});

dash.calc('titulos', {
  title: 'Rasgos de los títulos y su efecto',
  description: 'Para cada rasgo del título, mediana del índice de CTR y de vistas (100 = mediana de su programa) en las emisiones que lo tienen y en las que no.',
  inputs: ['episodios'],
  fn: (episodios) => {
    const rasgos = [
      ['emoji', 'Emoji en el título'],
      ['numero', 'Cifra en el título (ranking, año, cantidad)'],
      ['dos_puntos', 'Estructura «GANCHO: detalle»'],
      ['invitado', 'Nombra un invitado o visita'],
      ['corto', 'Título corto (hasta 45 caracteres)'],
      ['mayusculas', 'Todo en mayúsculas'],
      ['pregunta', 'Formulado como pregunta'],
    ];
    if (!episodios.length) return [];
    const mediana = (xs) => { const s = xs.slice().sort((a, b) => a - b); const n = s.length; return n ? Math.round(n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
    return rasgos.map(([k, rasgo]) => {
      const con = episodios.filter((r) => r['t_' + k] === 1), sin = episodios.filter((r) => r['t_' + k] === 0);
      const ctrCon = mediana(con.map((r) => r.indice_ctr)), ctrSin = mediana(sin.map((r) => r.indice_ctr));
      const dif = Math.round(ctrCon - ctrSin);
      return {
        clave: k, rasgo, con_n: con.length, sin_n: sin.length,
        ctr_con: ctrCon, ctr_sin: ctrSin, dif_ctr: dif,
        vi_con: mediana(con.map((r) => r.indice_vi)), vi_sin: mediana(sin.map((r) => r.indice_vi)),
        nivel: dif >= 5 ? 'alto' : dif <= -5 ? 'bajo' : 'medio',
      };
    });
  },
});

dash.calc('fuentes_prog', {
  title: 'Fuentes de tráfico por programa',
  description: 'Las 5 vías principales de cada programa y el resto sumado, como porcentaje de sus vistas interesadas.',
  inputs: ['fuentes'],
  fn: (fuentes) => {
    const orden = (window.CONFIG.programas.filter((p) => p.tipo === 'vivo').map((p) => p.nombre));
    const nombres = {
      'Funciones de exploración': 'Inicio / Exploración', 'Externas': 'Fuentes externas',
      'Canales de usuario': 'Página del canal', 'Live Redirect': 'Redirección desde otro vivo',
      'Otras funciones de YouTube': 'Otras funciones de YouTube',
    };
    const out = [];
    for (const programa of orden) {
      const rows = fuentes.filter((r) => r.ambito === programa).sort((a, b) => b.vistas_interesadas - a.vistas_interesadas);
      const tot = rows.reduce((a, r) => a + r.vistas_interesadas, 0);
      const top = rows.slice(0, 5).map((r) => ({programa, fuente: r.fuente, nombre: nombres[r.fuente] || r.fuente, vistas_interesadas: r.vistas_interesadas, vista_media_seg: r.vista_media_seg, ctr: r.ctr}));
      const resto = rows.slice(5);
      if (resto.length) top.push({programa, fuente: 'Otras vías', nombre: 'Otras vías', vistas_interesadas: resto.reduce((a, r) => a + r.vistas_interesadas, 0), vista_media_seg: null, ctr: null});
      out.push(...top.map((r) => ({...r, pct_vi: tot ? Math.round(r.vistas_interesadas / tot * 1000) / 10 : 0})));
    }
    return out;
  },
});
