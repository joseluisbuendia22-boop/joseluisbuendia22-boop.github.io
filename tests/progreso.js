/* Progreso de los tests: lo que la práctica guarda en este navegador y cómo llevarlo a otro aparato, en un
   archivo o con un código QR. Lo usan las páginas de tests de cada subescala y la de cargar el progreso.

   Nada sale de aquí hacia la web: el archivo se genera en el navegador, y el código QR lleva el progreso en
   el fragmento de la dirección (lo que va detrás de #), que el navegador no envía al servidor.

   Todo lo que llega de fuera (un archivo o un código) se comprueba entero antes de usarlo: estructura,
   claves conocidas, tamaños y tipos. Si algo no encaja, no se carga nada. Su texto nunca se pinta en la
   página: solo cifras calculadas aquí. */
(function (raiz) {
  'use strict';

  var CLAVE = 'il-tests-1';
  var CLAVE_EXAMEN = 'il-tests-examen-1';
  var FORMATO = 'progreso-tests-intervencion-local';
  var VERSION = 1;
  var MAX_ARCHIVO = 3 * 1024 * 1024;
  var MAX_COMPACTO = 256 * 1024;
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre',
    'octubre', 'noviembre', 'diciembre'];
  var DOC = '(?:ital|sial|seal)-(?:general|especial|simulacros)';
  var ID = new RegExp('^(' + DOC + ')\\|([1-9]\\d{0,2})\\|([1-9]\\d{0,2}|R[1-9])$');
  var EXAMEN = /^((?:ital|sial|seal)-simulacros)\|([1-9]\d{0,2})$/;

  function propio(o, k) { return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined; }

  function esObjeto(x) {
    return x !== null && typeof x === 'object' && !Array.isArray(x) && Object.getPrototypeOf(x) === Object.prototype;
  }

  function soloClaves(x, permitidas) {
    return Object.keys(x).every(function (k) { return permitidas.indexOf(k) >= 0; });
  }

  function Fallo(texto) { this.texto = texto; }

  function miles(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  function fechaLarga(d) { return d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear(); }

  /* Qué preguntas existen, por documento: «ital-general:97:30:0 …» (secciones, preguntas y reservas). */
  function limites(texto) {
    var r = {};
    String(texto || '').split(' ').forEach(function (t) {
      var m = new RegExp('^(' + DOC + '):([1-9]\\d{0,2}):([1-9]\\d{0,2}):(\\d)$').exec(t);
      if (m) { r[m[1]] = { s: +m[2], q: +m[3], r: +m[4] }; }
    });
    return r;
  }

  function totalPosible(lim) {
    return Object.keys(lim).reduce(function (a, k) { return a + lim[k].s * (lim[k].q + lim[k].r); }, 0);
  }

  /* La clave de una pregunta, «documento|sección|número», si existe en los tests. */
  function pregunta(id, lim) {
    var m = typeof id === 'string' ? ID.exec(id) : null;
    var l = m && propio(lim, m[1]);
    if (!l || +m[2] > l.s) { return null; }
    if (m[3].charAt(0) === 'R' ? +m[3].slice(1) > l.r : +m[3] > l.q) { return null; }
    return { doc: m[1], s: m[2], q: m[3] };
  }

  /* Deja solo lo válido y cuenta lo que no lo era. Devuelve objetos nuevos, sin nada del original. */
  function normaliza(practica, examenes, lim) {
    var r = { practica: {}, examenes: {}, descartadas: 0 }, maxPractica = totalPosible(lim);
    if (!esObjeto(practica) || !esObjeto(examenes)) { r.descartadas = 1; return r; }
    var ids = Object.keys(practica);
    if (ids.length > maxPractica) { r.descartadas = ids.length; return r; }
    ids.forEach(function (id) {
      var v = practica[id];
      if (pregunta(id, lim) && (v === 0 || v === 1)) { r.practica[id] = v; } else { r.descartadas++; }
    });
    var claves = Object.keys(examenes);
    if (claves.length > maxPractica) { r.descartadas += claves.length; return r; }
    claves.forEach(function (k) {
      var x = examenes[k], m = EXAMEN.exec(k), l = m && propio(lim, m[1]);
      if (!l || +m[2] > l.s || !esObjeto(x) || !soloClaves(x, ['inicio', 'm']) || !esObjeto(x.m) ||
          typeof x.inicio !== 'number' || !isFinite(x.inicio) || x.inicio < 1e12 || x.inicio > Date.now() + 864e5) {
        r.descartadas++;
        return;
      }
      var marcas = {}, ks = Object.keys(x.m), bien = ks.length > 0 && ks.length <= l.q + l.r;
      ks.forEach(function (id) {
        var v = x.m[id];
        if (!bien || id.indexOf(k + '|') !== 0 || !pregunta(id, lim) || [0, 1, 2, 3].indexOf(v) < 0) { bien = false; return; }
        marcas[id] = v;
      });
      if (bien) { r.examenes[k] = { inicio: x.inicio, m: marcas }; } else { r.descartadas++; }
    });
    return r;
  }

  /* ---------- este navegador ---------- */

  function leeCrudo() {
    var p = {}, e = {}, x;
    try {
      x = JSON.parse(raiz.localStorage.getItem(CLAVE) || '{}');
      if (esObjeto(x) && esObjeto(x.r)) { p = x.r; }
    } catch (err) { /* sin progreso legible */ }
    try {
      x = JSON.parse(raiz.localStorage.getItem(CLAVE_EXAMEN) || '{}');
      if (esObjeto(x)) { e = x; }
    } catch (err) { /* sin intentos legibles */ }
    return { practica: p, examenes: e };
  }

  /* El progreso guardado, solo lo que corresponde a preguntas que existen. */
  function lee(lim) {
    var c = leeCrudo(), n = normaliza(c.practica, c.examenes, lim);
    return { practica: n.practica, examenes: n.examenes };
  }

  function resumen(d) {
    var ids = Object.keys(d.practica), ac = 0;
    ids.forEach(function (id) { if (d.practica[id] === 1) { ac++; } });
    return { hechas: ids.length, acertadas: ac, examenes: Object.keys(d.examenes).length };
  }

  function vacio(d) { return !Object.keys(d.practica).length && !Object.keys(d.examenes).length; }

  /* Sustituye el progreso de este navegador. Si no cabe, deja el que había. */
  function aplica(d) {
    var ls = raiz.localStorage, antes = [ls.getItem(CLAVE), ls.getItem(CLAVE_EXAMEN)];
    try {
      ls.setItem(CLAVE, JSON.stringify({ r: d.practica }));
      if (Object.keys(d.examenes).length) { ls.setItem(CLAVE_EXAMEN, JSON.stringify(d.examenes)); }
      else { ls.removeItem(CLAVE_EXAMEN); }
      return true;
    } catch (err) {
      try {
        if (antes[0] === null) { ls.removeItem(CLAVE); } else { ls.setItem(CLAVE, antes[0]); }
        if (antes[1] === null) { ls.removeItem(CLAVE_EXAMEN); } else { ls.setItem(CLAVE_EXAMEN, antes[1]); }
      } catch (err2) { /* se deja como esté */ }
      return false;
    }
  }

  function borra() {
    try { raiz.localStorage.removeItem(CLAVE); raiz.localStorage.removeItem(CLAVE_EXAMEN); } catch (err) { /* nada */ }
  }

  /* ---------- el archivo ---------- */

  function aArchivo(d, ahora) {
    return JSON.stringify({ formato: FORMATO, version: VERSION, guardado: ahora.toISOString(),
      practica: d.practica, examenes: d.examenes }, null, 1);
  }

  function nombreArchivo(ahora) {
    var m = ahora.getMonth() + 1, dd = ahora.getDate();
    return 'progreso-tests-' + ahora.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd + '.json';
  }

  function deArchivo(texto, lim) {
    if (typeof texto !== 'string' || texto.length > MAX_ARCHIVO) {
      throw new Fallo('El archivo es demasiado grande para ser un progreso de los tests. No se ha cargado nada.');
    }
    var x;
    try { x = JSON.parse(texto); } catch (err) { x = null; }
    if (!esObjeto(x) || x.formato !== FORMATO) {
      throw new Fallo('El archivo no es un progreso guardado desde esta web. No se ha cargado nada.');
    }
    if (x.version !== VERSION) {
      throw new Fallo('El archivo es de una versión del progreso que esta página no reconoce. No se ha cargado nada.');
    }
    if (!soloClaves(x, ['formato', 'version', 'guardado', 'practica', 'examenes'])) {
      throw new Fallo('El archivo trae datos que no son de un progreso de los tests. No se ha cargado nada.');
    }
    var guardado = null;
    if (x.guardado !== undefined) {
      guardado = typeof x.guardado === 'string' && x.guardado.length <= 40 &&
        /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(x.guardado) ? new Date(x.guardado) : null;
      if (!guardado || isNaN(guardado.getTime())) {
        throw new Fallo('El archivo trae una fecha que no se entiende. No se ha cargado nada.');
      }
    }
    var n = normaliza(x.practica, x.examenes === undefined ? {} : x.examenes, lim);
    if (n.descartadas) {
      throw new Fallo('El archivo tiene datos que no corresponden a ninguna pregunta de los tests. No se ha cargado nada.');
    }
    return { practica: n.practica, examenes: n.examenes, guardado: guardado };
  }

  /* ---------- la forma compacta, para el código QR ---------- */

  /* Por documento y sección, una cadena: un carácter por pregunta (1 acertada, 0 fallada, . sin dato; en los
     exámenes sin entregar, la opción marcada, 0 a 3) y, tras «~», las de reserva. */
  function aCompacto(d) {
    var p = {}, e = {};
    function pon(destino, id, ch) {
      var x = ID.exec(id), doc = x[1], s = x[2], q = x[3];
      destino[doc] = destino[doc] || {};
      var sec = destino[doc][s] = destino[doc][s] || { a: [], r: [] };
      var lista = q.charAt(0) === 'R' ? sec.r : sec.a, i = +(q.charAt(0) === 'R' ? q.slice(1) : q) - 1;
      while (lista.length < i) { lista.push('.'); }
      lista[i] = ch;
    }
    function cadena(sec) {
      for (var i = 0; i < sec.a.length; i++) { if (sec.a[i] === undefined) { sec.a[i] = '.'; } }
      for (i = 0; i < sec.r.length; i++) { if (sec.r[i] === undefined) { sec.r[i] = '.'; } }
      return sec.a.join('') + (sec.r.length ? '~' + sec.r.join('') : '');
    }
    var grupos = {};
    Object.keys(d.practica).forEach(function (id) { pon(grupos, id, String(d.practica[id])); });
    Object.keys(grupos).forEach(function (doc) {
      p[doc] = {};
      Object.keys(grupos[doc]).forEach(function (s) { p[doc][s] = cadena(grupos[doc][s]); });
    });
    Object.keys(d.examenes).forEach(function (k) {
      var x = EXAMEN.exec(k), g = {};
      Object.keys(d.examenes[k].m).forEach(function (id) { pon(g, id, String(d.examenes[k].m[id])); });
      e[x[1]] = e[x[1]] || {};
      e[x[1]][x[2]] = { i: d.examenes[k].inicio, m: cadena(g[x[1]][x[2]]) };
    });
    var r = { v: 1, p: p };
    if (Object.keys(e).length) { r.e = e; }
    return JSON.stringify(r);
  }

  function deCompacto(texto, lim) {
    var x, practica = {}, examenes = {}, malo = new Fallo('El código no lleva un progreso de los tests que se pueda leer. No se ha cargado nada.');
    if (typeof texto !== 'string' || texto.length > MAX_COMPACTO) { throw malo; }
    try { x = JSON.parse(texto); } catch (err) { throw malo; }
    if (!esObjeto(x) || x.v !== 1 || !esObjeto(x.p) || !soloClaves(x, ['v', 'p', 'e']) || (x.e !== undefined && !esObjeto(x.e))) { throw malo; }
    function recorre(grupo, alPreguntar) {
      Object.keys(grupo).forEach(function (doc) {
        var l = propio(lim, doc);
        if (!l || !esObjeto(grupo[doc])) { throw malo; }
        Object.keys(grupo[doc]).forEach(function (s) {
          if (!/^[1-9]\d{0,2}$/.test(s) || +s > l.s) { throw malo; }
          alPreguntar(doc, s, l, grupo[doc][s]);
        });
      });
    }
    function expande(cad, l, signos, destino, pref) {
      var m = typeof cad === 'string' ? new RegExp('^([' + signos + '.]{0,' + l.q + '})(?:~([' + signos + '.]{1,' + Math.max(1, l.r) + '}))?$').exec(cad) : null;
      if (!m || (m[2] && !l.r)) { throw malo; }
      m[1].split('').forEach(function (ch, i) { if (ch !== '.') { destino[pref + (i + 1)] = +ch; } });
      (m[2] || '').split('').forEach(function (ch, i) { if (ch !== '.') { destino[pref + 'R' + (i + 1)] = +ch; } });
    }
    recorre(x.p, function (doc, s, l, cad) { expande(cad, l, '01', practica, doc + '|' + s + '|'); });
    recorre(x.e || {}, function (doc, s, l, ex) {
      if (!/-simulacros$/.test(doc) || !esObjeto(ex) || !soloClaves(ex, ['i', 'm'])) { throw malo; }
      var marcas = {};
      expande(ex.m, l, '0-3', marcas, doc + '|' + s + '|');
      examenes[doc + '|' + s] = { inicio: ex.i, m: marcas };
    });
    var n = normaliza(practica, examenes, lim);
    if (n.descartadas) { throw malo; }
    return { practica: n.practica, examenes: n.examenes, guardado: null };
  }

  /* ---------- compresión y base64url ---------- */

  function aBase64url(bytes) {
    var s = '', i;
    for (i = 0; i < bytes.length; i++) { s += String.fromCharCode(bytes[i]); }
    return raiz.btoa(s).split('+').join('-').split('/').join('_').replace(/=+$/, '');
  }

  function deBase64url(t) {
    var s = raiz.atob(t.split('-').join('+').split('_').join('/')), b = new Uint8Array(s.length), i;
    for (i = 0; i < s.length; i++) { b[i] = s.charCodeAt(i); }
    return b;
  }

  /* Lee un flujo de bytes hasta un máximo: un código hostil no puede llenar la memoria al descomprimirse. */
  function leeFlujo(flujo, maximo) {
    var lector = flujo.getReader(), trozos = [], total = 0;
    function sigue() {
      return lector.read().then(function (r) {
        if (r.done) {
          var b = new Uint8Array(total), pos = 0;
          trozos.forEach(function (t) { b.set(t, pos); pos += t.length; });
          return b;
        }
        total += r.value.length;
        if (total > maximo) { lector.cancel(); throw new Fallo('El código no lleva un progreso de los tests que se pueda leer. No se ha cargado nada.'); }
        trozos.push(r.value);
        return sigue();
      });
    }
    return sigue();
  }

  /* El fragmento de la dirección: «p=1» + «z» (deflate-raw) o «j» (sin comprimir) + base64url. */
  function aFragmento(d) {
    var bytes = new raiz.TextEncoder().encode(aCompacto(d));
    var cs = null;
    try { cs = typeof raiz.CompressionStream === 'function' ? new raiz.CompressionStream('deflate-raw') : null; } catch (err) { cs = null; }
    if (!cs) { return Promise.resolve('p=1j' + aBase64url(bytes)); }
    return leeFlujo(new raiz.Blob([bytes]).stream().pipeThrough(cs), MAX_COMPACTO).then(function (z) {
      return 'p=1z' + aBase64url(z);
    });
  }

  function deFragmento(hash, lim) {
    var m = /^#?p=1([zj])([A-Za-z0-9_-]{2,12000})$/.exec(hash || '');
    if (!m) { return Promise.reject(new Fallo('La dirección no lleva un progreso de los tests que se pueda leer. No se ha cargado nada.')); }
    var bytes;
    try { bytes = deBase64url(m[2]); } catch (err) {
      return Promise.reject(new Fallo('La dirección no lleva un progreso de los tests que se pueda leer. No se ha cargado nada.'));
    }
    var texto;
    if (m[1] === 'j') {
      texto = Promise.resolve(bytes);
    } else {
      var ds = null;
      try { ds = typeof raiz.DecompressionStream === 'function' ? new raiz.DecompressionStream('deflate-raw') : null; } catch (err) { ds = null; }
      if (!ds) {
        return Promise.reject(new Fallo('Este navegador no sabe descomprimir el progreso del código. Pásalo con un archivo: «Guardar mi progreso en un archivo» en el otro aparato y «Cargar progreso desde un archivo» en este.'));
      }
      texto = leeFlujo(new raiz.Blob([bytes]).stream().pipeThrough(ds), MAX_COMPACTO);
    }
    return texto.then(function (b) {
      var t;
      try { t = new raiz.TextDecoder('utf-8', { fatal: true }).decode(b); } catch (err) {
        throw new Fallo('El código no lleva un progreso de los tests que se pueda leer. No se ha cargado nada.');
      }
      return deCompacto(t, lim);
    }, function (err) {
      throw err instanceof Fallo ? err : new Fallo('El código no lleva un progreso de los tests que se pueda leer. No se ha cargado nada.');
    });
  }

  /* ---------- piezas de la página ---------- */

  function el(tag, attrs, hijos) {
    var n = raiz.document.createElement(tag), k;
    Object.keys(attrs || {}).forEach(function (k2) {
      k = attrs[k2];
      if (k === null || k === undefined) { return; }
      if (k2 === 'texto') { n.textContent = k; } else if (k2 === 'clase') { n.className = k; } else { n.setAttribute(k2, k); }
    });
    (hijos || []).forEach(function (h) {
      if (h !== null && h !== undefined) { n.appendChild(typeof h === 'string' ? raiz.document.createTextNode(h) : h); }
    });
    return n;
  }

  function vacia(n) { while (n.firstChild) { n.removeChild(n.firstChild); } }

  function enPalabras(r) {
    /* «Hechas», no «respondidas»: lo guardado cuenta también las dejadas en blanco (y no las distingue de las
       falladas). Es la misma palabra que en la fila de cada tema y en el panel de la práctica. */
    return miles(r.hechas) + (r.hechas === 1 ? ' pregunta hecha' : ' preguntas hechas') +
      ' (' + miles(r.acertadas) + (r.acertadas === 1 ? ' acertada' : ' acertadas') + ')' +
      (r.examenes ? (r.examenes === 1 ? ' y 1 examen sin entregar' : ' y ' + r.examenes + ' exámenes sin entregar') : '');
  }

  /* El paso de confirmar: qué trae, qué sustituye y el botón «Sí, sustituir mi progreso». */
  function confirma(caja, nuevo, lim, origen, alTerminar) {
    vacia(caja);
    var actual = resumen(lee(lim)), r = resumen(nuevo);
    var cuando = nuevo.guardado ? ', guardado el ' + fechaLarga(nuevo.guardado) : '';
    caja.appendChild(el('p', null, [el('strong', { texto: origen + cuando + ': ' }), enPalabras(r) + '.']));
    caja.appendChild(el('p', { texto: actual.hechas || actual.examenes
      ? 'Si lo cargas, sustituye el progreso que hay ahora en este navegador: ' + enPalabras(actual) + '.'
      : 'Ahora no hay progreso guardado en este navegador.' }));
    var si = el('button', { type: 'button', clase: 'boton', texto: 'Sí, sustituir mi progreso' });
    var no = el('button', { type: 'button', clase: 't-sec', texto: 'Cancelar' });
    caja.appendChild(el('p', { clase: 't-acciones' }, [si, no]));
    caja.hidden = false;
    si.addEventListener('click', function () {
      if (aplica(nuevo)) {
        vacia(caja);
        caja.appendChild(el('p', { clase: 't-hecho-msg', texto: 'Progreso cargado: ' + enPalabras(r) + '.' }));
        alTerminar(true);
      } else {
        vacia(caja);
        caja.appendChild(el('p', { clase: 't-error', texto: 'El navegador no ha dejado guardarlo (puede que no quede espacio o que no admita guardar datos de esta web). Tu progreso no ha cambiado.' }));
        alTerminar(false);
      }
    });
    no.addEventListener('click', function () {
      vacia(caja);
      caja.appendChild(el('p', { texto: 'No se ha cambiado nada.' }));
      alTerminar(false);
    });
    si.focus();
  }

  raiz.ILProgreso = {
    limites: limites, lee: lee, resumen: resumen, vacio: vacio, aplica: aplica, borra: borra,
    aArchivo: aArchivo, nombreArchivo: nombreArchivo, deArchivo: deArchivo,
    aCompacto: aCompacto, deCompacto: deCompacto, aFragmento: aFragmento, deFragmento: deFragmento,
    Fallo: Fallo, MAX_ARCHIVO: MAX_ARCHIVO, miles: miles, enPalabras: enPalabras, confirma: confirma,
    el: el, vacia: vacia, CLAVE: CLAVE, CLAVE_EXAMEN: CLAVE_EXAMEN
  };
}(typeof window !== 'undefined' ? window : globalThis));
