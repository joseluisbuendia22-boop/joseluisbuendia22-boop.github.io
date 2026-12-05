/* Práctica de tests: corrige en el navegador, sin enviar nada a ningún sitio.
   Lee las preguntas de tests/datos/<id>.json (de la propia web) y guarda el
   progreso solo en el almacenamiento local de este navegador. */
(function () {
  'use strict';

  var CLAVE = 'il-tests-1';
  var CLAVE_EXAMEN = 'il-tests-examen-1';
  var LETRAS = ['A', 'B', 'C', 'D'];
  var DURACION = 120 * 60 * 1000;
  var PAUSA_CONFIRMAR = 700;
  var raiz = document.getElementById('test');
  if (!raiz) { return; }
  var BASE = raiz.getAttribute('data-datos') || '../datos/';
  var tituloBase = document.title;

  /* ---------- utilidades ---------- */

  function el(tag, attrs, hijos) {
    var n = document.createElement(tag);
    var k;
    if (attrs) {
      for (k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k) || attrs[k] === null || attrs[k] === undefined) { continue; }
        if (k === 'texto') { n.textContent = attrs[k]; }
        else if (k === 'clase') { n.className = attrs[k]; }
        else if (k === 'oculto') { n.hidden = !!attrs[k]; }
        else { n.setAttribute(k, attrs[k]); }
      }
    }
    (hijos || []).forEach(function (h) {
      if (h === null || h === undefined) { return; }
      n.appendChild(typeof h === 'string' ? document.createTextNode(h) : h);
    });
    return n;
  }

  function vacia(n) { while (n.firstChild) { n.removeChild(n.firstChild); } }

  function boton(texto, clase, accion) {
    var b = el('button', { type: 'button', clase: clase || 'boton', texto: texto });
    b.addEventListener('click', accion);
    return b;
  }

  function enlace(texto, href, clase) { return el('a', { href: href, clase: clase || null, texto: texto }); }

  function dec(x) { return x.toFixed(2).replace('.', ','); }

  function neta(ac, er) { return ac - er / 3; }

  function reloj(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return h + ':' + (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  function baraja(lista) {
    var a = lista.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) {
      j = Math.floor(Math.random() * (i + 1));
      t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function numero(p) { return p.r ? 'Reserva ' + String(p.n).replace(/^R/, '') : String(p.n); }

  function temario(p) {
    if (!p.t || !p.tp) { return null; }
    return 'En el temario: ' + (p.tp === 'general' ? 'Parte General' : 'Parte Especial') + ', tema ' + p.t + '.';
  }

  /* Región que leen los lectores de pantalla: una sola, siempre presente. */
  var estado = el('p', { clase: 't-sr', role: 'status', 'aria-live': 'polite' });
  function anuncia(texto) {
    estado.textContent = '';
    window.setTimeout(function () { estado.textContent = texto; }, 50);
  }

  /* Una tecla mantenida repite la pulsación del botón: se anula, para que Intro
     mantenido no confirme, no entregue y no responda sin querer. */
  document.addEventListener('keydown', function (ev) {
    if (ev.repeat && (ev.key === 'Enter' || ev.key === ' ') && ev.target && ev.target.tagName === 'BUTTON') {
      ev.preventDefault();
    }
  }, true);

  function aviso(texto, enlaces) {
    vacia(raiz);
    raiz.appendChild(el('div', { clase: 't-aviso', role: 'alert' }, [el('p', { texto: texto })].concat(enlaces || [])));
  }

  /* Botón que pide confirmación: la segunda pulsación cuenta solo si llega
     después de una pausa (un doble clic no confirma) y antes de 5 segundos. */
  function dosPasos(b, textoNormal, textoConfirmar, avisoConfirmar, accion) {
    var desde = 0, espera = null;
    b.textContent = textoNormal;
    b.addEventListener('click', function () {
      var ahora = Date.now();
      if (desde && ahora - desde >= PAUSA_CONFIRMAR && ahora - desde <= 5000) {
        window.clearTimeout(espera);
        desde = 0;
        accion();
        return;
      }
      if (desde && ahora - desde < PAUSA_CONFIRMAR) { return; }
      desde = ahora;
      b.textContent = textoConfirmar;
      anuncia(avisoConfirmar);
      window.clearTimeout(espera);
      espera = window.setTimeout(function () {
        desde = 0;
        if (!b.disabled) { b.textContent = textoNormal; }
      }, 5000);
    });
    return b;
  }

  /* ---------- progreso en este navegador ---------- */

  function leeProgreso() {
    try {
      var x = JSON.parse(window.localStorage.getItem(CLAVE) || '{}');
      return (x && typeof x === 'object' && x.r && typeof x.r === 'object' && !Array.isArray(x.r)) ? x : { r: {} };
    } catch (err) { return { r: {} }; }
  }

  function guardaProgreso(p) {
    try { window.localStorage.setItem(CLAVE, JSON.stringify(p)); return true; } catch (err) { return false; }
  }

  /* resultados: {id: true si acertó, false si falló o la dejó en blanco} */
  function anota(resultados) {
    var p = leeProgreso();
    Object.keys(resultados).forEach(function (id) { p.r[id] = resultados[id] ? 1 : 0; });
    guardaProgreso(p);
  }

  function borrado(contenedor) {
    var b = el('button', { type: 'button', clase: 't-borrar' });
    dosPasos(b, 'Borrar mi progreso en este navegador', 'Pulsa otra vez para borrarlo todo',
      'Pulsa otra vez el botón para borrar todo tu progreso.', function () {
        try { window.localStorage.removeItem(CLAVE); window.localStorage.removeItem(CLAVE_EXAMEN); } catch (err) { /* nada que borrar */ }
        b.textContent = 'Progreso borrado';
        b.disabled = true;
        anuncia('Progreso borrado.');
      });
    contenedor.appendChild(el('p', { clase: 't-progreso' }, [b]));
  }

  /* ---------- parámetros ---------- */

  var q = new URLSearchParams(window.location.search);
  var docId = q.get('d') || '';
  var sec = q.get('s') || '';
  var modo = q.get('m') === 'simulacro' ? 'simulacro' : 'estudio';
  var soloFalladas = q.get('f') === '1';
  var cuantas = parseInt(q.get('n') || '0', 10) || 0;
  var volver = enlace('Volver a los tests', '../', 't-volver');

  if (!/^(ital|sial|seal)-(general|especial|simulacros)$/.test(docId) || !/^(\d{1,3}|todo)$/.test(sec)) {
    aviso('No se reconoce el test pedido.', [volver]);
    return;
  }
  var subId = docId.split('-')[0];
  volver = enlace('Volver a la lista', '../' + subId + '/', 't-volver');

  function enlacePractica(extra) {
    var p = new URLSearchParams({ d: docId, s: sec });
    if (modo === 'simulacro') { p.set('m', 'simulacro'); }
    if (cuantas) { p.set('n', String(cuantas)); }
    Object.keys(extra || {}).forEach(function (k) {
      if (extra[k] === null) { p.delete(k); } else { p.set(k, extra[k]); }
    });
    return '?' + p.toString();
  }

  /* ---------- carga ---------- */

  vacia(raiz);
  raiz.appendChild(el('p', { clase: 'vacio', texto: 'Cargando las preguntas…' }));

  window.fetch(BASE + docId + '.json', { credentials: 'same-origin' })
    .then(function (r) { if (!r.ok) { throw new Error(String(r.status)); } return r.json(); })
    .then(arranca)
    .catch(function () {
      aviso('No se han podido cargar las preguntas. Comprueba la conexión y vuelve a intentarlo.', [volver]);
    });

  function arranca(datos) {
    var etiquetaDoc = datos.subescala_nombre + ' (' + datos.subescala + ')';
    var parteNombre = { general: 'Parte General', especial: 'Parte Especial', simulacros: 'Simulacros' }[datos.parte];
    var esSimulacro = datos.parte === 'simulacros';
    var unidad = esSimulacro ? 'simulacro' : 'tema';
    var lista = [], titulo, seccion = null;

    datos.secciones.forEach(function (s) {
      if (sec !== 'todo' && String(s.n) !== sec) { return; }
      seccion = s;
      (s.preguntas || []).forEach(function (p) {
        lista.push({ p: p, s: s, id: docId + '|' + s.n + '|' + p.n });
      });
    });
    if (sec !== 'todo' && seccion && seccion.en_preparacion) {
      aviso('La batería de este tema está en preparación.', [volver]);
      return;
    }
    if (!lista.length) { aviso('Ese tema o simulacro no existe.', [volver]); return; }

    if (sec === 'todo') {
      titulo = parteNombre + ': preguntas al azar';
      lista = lista.filter(function (x) { return !x.p.r; });
    } else if (esSimulacro) {
      titulo = 'Simulacro ' + seccion.n;
    } else {
      titulo = 'Tema ' + seccion.n + '. ' + seccion.titulo;
    }

    if (soloFalladas) {
      var pr = leeProgreso().r;
      lista = lista.filter(function (x) { return pr[x.id] === 0; });
      titulo += ' · repaso de las falladas';
      if (!lista.length) {
        aviso('No tienes preguntas falladas ni dejadas en blanco guardadas en este navegador para este ' + unidad + '.',
          [enlace('Practicar el ' + unidad + ' entero', enlacePractica({ f: null })), ' · ', volver]);
        return;
      }
    }
    if (sec === 'todo') {
      lista = baraja(lista);
      if (cuantas > 0) { lista = lista.slice(0, Math.min(cuantas, 100)); }
    }

    document.title = titulo + ' · ' + tituloBase;
    var cabecera = el('div', { clase: 't-cab' }, [
      el('p', { clase: 't-ruta', texto: etiquetaDoc + ' · ' + parteNombre }),
      el('h1', { texto: titulo })
    ]);

    if (modo === 'simulacro' && esSimulacro && sec !== 'todo' && !soloFalladas) {
      simulacro(lista, cabecera);
    } else {
      estudio(lista, cabecera, esSimulacro || sec === 'todo', unidad);
    }
  }

  function origenDe(x) {
    return /^Simulacro/.test(x.s.titulo || '') || !x.s.titulo ? 'Simulacro ' + x.s.n + ' · ' : 'Tema ' + x.s.n + ' · ';
  }

  function enControl(t) {
    return !!(t && t.closest && t.closest('a, input, textarea, select, summary, [contenteditable]'));
  }

  /* ---------- modo estudio: corrección pregunta a pregunta ---------- */

  function estudio(lista, cabecera, mostrarOrigen, unidad) {
    var i = 0, ac = 0, er = 0, bl = 0, rac = 0, rer = 0, falladas = [], respondida = false, responder = null;
    var principales = lista.filter(function (x) { return !x.p.r; }).length;
    var reservas = lista.length - principales;
    vacia(raiz);
    raiz.appendChild(cabecera);
    raiz.appendChild(estado);
    var marcador = el('p', { clase: 't-marcador' });
    var zona = el('div', { clase: 't-zona' });
    raiz.appendChild(marcador);
    raiz.appendChild(zona);
    var pie = el('div', { clase: 't-pie-test' });
    raiz.appendChild(pie);
    pie.appendChild(el('p', { clase: 't-nota', texto: 'Atajos de teclado, con el foco en la pregunta: A, B, C y D (o 1 a 4) para responder; Intro o flecha derecha para pasar a la siguiente.' }));
    if (reservas) {
      pie.appendChild(el('p', { clase: 't-nota', texto: (reservas === 1 ? 'La de reserva va' : 'Las ' + reservas + ' de reserva van') +
        ' al final y, como en el examen, no suman en la puntuación.' }));
    }
    borrado(pie);

    function pintaMarcador() {
      marcador.textContent = 'Pregunta ' + Math.min(i + 1, lista.length) + ' de ' + lista.length +
        ' · Aciertos ' + ac + ' · Errores ' + er + ' · En blanco ' + bl +
        ' · Puntuación neta ' + dec(neta(ac, er));
    }

    function siguiente() {
      i += 1;
      if (i >= lista.length) { final(); } else { pinta(); }
    }

    function pinta() {
      respondida = false;
      pintaMarcador();
      vacia(zona);
      var x = lista[i], p = x.p;
      var art = el('article', { clase: 't-pregunta', 'aria-labelledby': 't-enun' });
      var enun = el('p', { clase: 't-enun', id: 't-enun', tabindex: '-1' }, [
        el('span', { clase: 't-num', texto: (mostrarOrigen ? origenDe(x) : '') + numero(p) + '.' }), ' ', p.e
      ]);
      art.appendChild(enun);
      var ops = el('div', { clase: 't-opciones', role: 'group', 'aria-label': 'Opciones de respuesta' });
      var botones = p.o.map(function (texto, k) {
        var b = el('button', { type: 'button', clase: 't-op' }, [
          el('span', { clase: 't-letra', texto: LETRAS[k] + ')' }), ' ', texto
        ]);
        b.addEventListener('click', function (ev) { if (reciente(ev)) { return; } responde(k); });
        ops.appendChild(b);
        return b;
      });
      art.appendChild(ops);
      var fb = el('div', { clase: 't-feedback', oculto: true });
      art.appendChild(fb);
      var acciones = el('div', { clase: 't-acciones' });
      var blanco = boton('Dejar en blanco', 't-sec', function (ev) { if (reciente(ev)) { return; } responde(null); });
      var sig = boton(i + 1 < lista.length ? 'Siguiente' : 'Ver el resultado', 'boton', function () {
        if (Date.now() - respondidaEn < 400) { return; }
        siguiente();
      });
      sig.hidden = true;
      acciones.appendChild(blanco);
      acciones.appendChild(sig);
      art.appendChild(acciones);
      zona.appendChild(art);
      enun.focus({ preventScroll: true });
      if (i > 0) { art.scrollIntoView({ block: 'nearest' }); }
      var respondidaEn = 0;
      var pintadaEn = Date.now();
      /* el segundo clic de un doble clic en «Siguiente» no debe responder la pregunta nueva */
      function reciente(ev) { return (ev && ev.detail > 1) || Date.now() - pintadaEn < 400; }

      function responde(k) {
        if (respondida) { return; }
        respondida = true;
        respondidaEn = Date.now();
        botones.forEach(function (b) { b.disabled = true; });
        botones[p.c].classList.add('t-bien');
        var texto, r = {};
        if (k === null) {
          if (p.r) { /* la reserva en blanco no suma */ } else { bl += 1; }
          texto = 'En blanco. La respuesta correcta es la ' + LETRAS[p.c] + '.';
          fb.className = 't-feedback t-fb-blanco';
          falladas.push(x);
          r[x.id] = false;
        } else if (k === p.c) {
          if (p.r) { rac += 1; } else { ac += 1; }
          texto = 'Correcta.';
          fb.className = 't-feedback t-fb-bien';
          r[x.id] = true;
        } else {
          if (p.r) { rer += 1; } else { er += 1; }
          botones[k].classList.add('t-mal');
          texto = 'Incorrecta. La respuesta correcta es la ' + LETRAS[p.c] + '.';
          fb.className = 't-feedback t-fb-mal';
          falladas.push(x);
          r[x.id] = false;
        }
        anota(r);
        if (k !== null) { botones[k].setAttribute('aria-pressed', 'true'); }
        vacia(fb);
        fb.appendChild(el('p', { clase: 't-veredicto', texto: texto }));
        fb.appendChild(el('p', { clase: 't-fund' }, [el('strong', { texto: 'Fundamento: ' }), p.f]));
        var tm = temario(p);
        if (tm) { fb.appendChild(el('p', { clase: 't-fund', texto: tm })); }
        if (p.r) { fb.appendChild(el('p', { clase: 't-nota', texto: 'Pregunta de reserva: en el examen solo cuenta si se anula alguna de las 100, y aquí no suma.' })); }
        fb.hidden = false;
        blanco.hidden = true;
        sig.hidden = false;
        sig.focus({ preventScroll: true });
        acciones.scrollIntoView({ block: 'nearest' });
        anuncia(texto + ' Fundamento: ' + p.f);
        pintaMarcador();
      }
      responder = responde;
    }

    document.addEventListener('keydown', function (ev) {
      if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.repeat) { return; }
      if (i >= lista.length || enControl(ev.target) || !zona.contains(ev.target)) { return; }
      var tecla = (ev.key || '').toLowerCase();
      var k = tecla.length === 1 ? 'abcd'.indexOf(tecla) : -1;
      if (k < 0 && tecla.length === 1) { k = '1234'.indexOf(tecla); }
      if (k >= 0 && !respondida && responder) { ev.preventDefault(); responder(k); return; }
      if ((ev.key === 'Enter' || ev.key === 'ArrowRight') && respondida) {
        if (ev.key === 'Enter' && ev.target && ev.target.tagName === 'BUTTON') { return; }
        ev.preventDefault(); siguiente();
      }
    });

    function final() {
      vacia(zona);
      marcador.textContent = 'Terminado.';
      var res = el('section', { clase: 't-resultado', 'aria-labelledby': 't-res' }, [
        el('h2', { id: 't-res', tabindex: '-1', texto: 'Resultado' }),
        principales ? el('p', { clase: 't-cifras', texto: 'Aciertos ' + ac + ' · Errores ' + er + ' · En blanco ' + bl + ' · de ' + principales }) : null,
        principales ? el('p', { clase: 't-neta' }, [
          'Puntuación neta: ', el('strong', { texto: dec(neta(ac, er)) }),
          ' de ' + principales + ' (aciertos − errores ÷ 3), un ' + dec(100 * neta(ac, er) / principales) + ' %.'
        ]) : null,
        reservas ? el('p', { clase: 't-nota', texto: 'Reserva, que no suma: aciertos ' + rac + ' · errores ' + rer + ' · de ' + reservas + '.' }) : null
      ]);
      if (falladas.length) {
        var ol = el('ol', { clase: 't-falladas' });
        falladas.forEach(function (x) {
          ol.appendChild(el('li', null, [
            el('span', { clase: 't-num', texto: (mostrarOrigen ? origenDe(x) : '') + numero(x.p) + '. ' }), x.p.e, ' ',
            el('strong', { texto: '→ ' + LETRAS[x.p.c] + ') ' + x.p.o[x.p.c] })
          ]));
        });
        res.appendChild(el('h3', { texto: 'Las que has fallado o dejado en blanco' }));
        res.appendChild(ol);
      }
      res.appendChild(el('p', { clase: 't-acciones' }, [
        enlace('Repetir', enlacePractica({ f: null }), 'boton'), ' ',
        sec !== 'todo' && falladas.length ? enlace('Repasar las falladas y en blanco', enlacePractica({ f: '1' }), 't-sec-enlace') : null, ' ',
        volver
      ]));
      zona.appendChild(res);
      res.querySelector('h2').focus();
      anuncia(principales ? 'Terminado. Puntuación neta ' + dec(neta(ac, er)) + ' de ' + principales + '.' : 'Terminado.');
    }

    pinta();
  }

  /* ---------- modo examen: el simulacro entero, con reloj ---------- */

  /* Intentos a medias, uno por simulacro: {"<doc>|<n>": {inicio, m}}. */
  function leeIntentos() {
    try {
      var x = JSON.parse(window.localStorage.getItem(CLAVE_EXAMEN) || '{}');
      return (x && typeof x === 'object' && !Array.isArray(x)) ? x : {};
    } catch (err) { return {}; }
  }

  function leeIntento(clave) {
    var x = leeIntentos()[clave];
    return (x && typeof x.inicio === 'number' && x.m && typeof x.m === 'object') ? x : null;
  }

  function guardaIntento(clave, x) {
    var t = leeIntentos();
    t[clave] = x;
    try { window.localStorage.setItem(CLAVE_EXAMEN, JSON.stringify(t)); } catch (err) { /* sin almacenamiento, sigue en memoria */ }
  }

  function borraIntento(clave) {
    var t = leeIntentos();
    delete t[clave];
    try {
      if (Object.keys(t).length) { window.localStorage.setItem(CLAVE_EXAMEN, JSON.stringify(t)); }
      else { window.localStorage.removeItem(CLAVE_EXAMEN); }
    } catch (err) { /* nada */ }
  }

  function simulacro(lista, cabecera) {
    var principales = lista.filter(function (x) { return !x.p.r; });
    var reserva = lista.filter(function (x) { return x.p.r; });
    var clave = docId + '|' + sec;
    var previo = leeIntento(clave);
    var retomado = !!(previo && Object.keys(previo.m).length);
    var vencido = retomado && Date.now() - previo.inicio >= DURACION;
    var marcadas = retomado ? previo.m : {};
    var inicio = retomado ? previo.inicio : Date.now();
    var entregado = false, temporizador = null;
    if (previo && !retomado) { borraIntento(clave); }

    /* Se guarda desde la primera marca: abrir el examen y marcharse no deja nada pendiente. */
    function guarda() {
      if (Object.keys(marcadas).length) { guardaIntento(clave, { inicio: inicio, m: marcadas }); }
      else { borraIntento(clave); }
    }

    vacia(raiz);
    raiz.appendChild(cabecera);
    raiz.appendChild(estado);
    raiz.appendChild(el('p', { clase: 't-nota', texto:
      principales.length + ' preguntas y ' + reserva.length + ' de reserva. 120 minutos. Cada error descuenta un tercio de un acierto; ' +
      'en blanco no penaliza. Pulsa una opción para marcarla y otra vez para dejarla en blanco. Al entregar verás la corrección. ' +
      'Si cierras o recargas la página, el intento se retoma con el tiempo que quede.' }));
    if (vencido) {
      raiz.appendChild(el('p', { clase: 't-aviso', texto: 'El intento que dejaste a medias ya había superado los 120 minutos: se corrige con lo que marcaste. Las que dejaste en blanco no cambian tu progreso guardado.' }));
    } else if (retomado) {
      raiz.appendChild(el('p', { clase: 't-aviso', texto: 'Has vuelto a un intento sin entregar: se conservan tus respuestas y el reloj sigue corriendo desde que empezaste.' }));
    }

    var tiempo = el('span', { clase: 't-tiempo', role: 'timer', 'aria-live': 'off', texto: reloj(DURACION - (Date.now() - inicio)) });
    var cuenta = el('span', { clase: 't-cuenta' });
    var entregar = el('button', { type: 'button', clase: 'boton' });
    dosPasos(entregar, 'Entregar', 'Pulsa otra vez', 'Pulsa otra vez Entregar para corregir el examen.', function () { corrige(false); });
    var barra = el('div', { clase: 't-barra' }, [
      el('span', null, ['Tiempo ', tiempo]), cuenta, entregar
    ]);
    raiz.appendChild(barra);

    function pintaCuenta() {
      var n = principales.filter(function (x) { return marcadas[x.id] !== undefined; }).length;
      cuenta.textContent = 'Respondidas ' + n + '/' + principales.length;
    }

    function bloque(x) {
      var p = x.p;
      var art = el('article', { clase: 't-pregunta t-examen', id: 'p-' + p.n });
      art.appendChild(el('p', { clase: 't-enun' }, [el('span', { clase: 't-num', texto: numero(p) + '.' }), ' ', p.e]));
      var ops = el('div', { clase: 't-opciones', role: 'group', 'aria-label': 'Opciones de la pregunta ' + numero(p) });
      var botones = p.o.map(function (texto, k) {
        var b = el('button', { type: 'button', clase: 't-op', 'aria-pressed': marcadas[x.id] === k ? 'true' : 'false' }, [
          el('span', { clase: 't-letra', texto: LETRAS[k] + ')' }), ' ', texto
        ]);
        b.addEventListener('click', function (ev) {
          if (entregado) { return; }
          /* el segundo clic de un doble clic no desmarca lo que el primero acaba de marcar */
          if (ev && ev.detail > 1) { return; }
          if (marcadas[x.id] === k) { delete marcadas[x.id]; } else { marcadas[x.id] = k; }
          botones.forEach(function (o, j) { o.setAttribute('aria-pressed', marcadas[x.id] === j ? 'true' : 'false'); });
          guarda();
          pintaCuenta();
        });
        ops.appendChild(b);
        return b;
      });
      art.appendChild(ops);
      x.botones = botones;
      x.art = art;
      return art;
    }

    var cuerpo = el('div', { clase: 't-examen-cuerpo' });
    principales.forEach(function (x) { cuerpo.appendChild(bloque(x)); });
    if (reserva.length) {
      cuerpo.appendChild(el('h2', { clase: 'rotulo', texto: 'Preguntas de reserva' }));
      cuerpo.appendChild(el('p', { clase: 't-nota', texto: 'Solo se valoran si se anula alguna de las 100 anteriores. Aquí se corrigen, pero no suman en la puntuación.' }));
      reserva.forEach(function (x) { cuerpo.appendChild(bloque(x)); });
    }
    raiz.appendChild(cuerpo);
    var pie = el('div', { clase: 't-pie-test' });
    var entregarAbajo = el('button', { type: 'button', clase: 'boton' });
    dosPasos(entregarAbajo, 'Entregar el examen', '¿Entregar? Pulsa otra vez', 'Pulsa otra vez para corregir el examen.', function () { corrige(false); });
    pie.appendChild(el('p', { clase: 't-acciones' }, [entregarAbajo]));
    raiz.appendChild(pie);
    borrado(pie);
    pintaCuenta();

    function alSalir(ev) {
      if (entregado) { return; }
      ev.preventDefault();
      ev.returnValue = '';
    }
    window.addEventListener('beforeunload', alSalir);

    function tic() {
      var queda = DURACION - (Date.now() - inicio);
      tiempo.textContent = reloj(queda);
      if (queda <= 0) { corrige(true); }
    }
    temporizador = window.setInterval(tic, 1000);
    tic();

    function corrige(porTiempo) {
      if (entregado) { return; }
      entregado = true;
      window.clearInterval(temporizador);
      window.removeEventListener('beforeunload', alSalir);
      borraIntento(clave);
      var ac = 0, er = 0, bl = 0, rac = 0, rer = 0, resultados = {};
      lista.forEach(function (x) {
        var k = marcadas[x.id], p = x.p;
        x.botones.forEach(function (b) { b.disabled = true; });
        x.botones[p.c].classList.add('t-bien');
        var v;
        if (k === undefined) {
          if (!p.r) { bl += 1; }
          if (!vencido) { resultados[x.id] = false; }
          v = el('p', { clase: 't-veredicto t-fb-blanco', texto: 'En blanco. Correcta: ' + LETRAS[p.c] + '.' });
        } else if (k === p.c) {
          if (p.r) { rac += 1; } else { ac += 1; }
          resultados[x.id] = true;
          v = el('p', { clase: 't-veredicto t-fb-bien', texto: 'Correcta.' });
        } else {
          if (p.r) { rer += 1; } else { er += 1; }
          x.botones[k].classList.add('t-mal');
          resultados[x.id] = false;
          v = el('p', { clase: 't-veredicto t-fb-mal', texto: 'Incorrecta. Correcta: ' + LETRAS[p.c] + '.' });
        }
        var fb = el('div', { clase: 't-feedback' }, [v, el('p', { clase: 't-fund' }, [el('strong', { texto: 'Fundamento: ' }), p.f])]);
        var tm = temario(p);
        if (tm) { fb.appendChild(el('p', { clase: 't-fund', texto: tm })); }
        x.art.appendChild(fb);
      });
      anota(resultados);
      var empleado = Math.min(Date.now() - inicio, DURACION);
      vacia(barra);
      barra.className = 't-barra t-barra-fin';
      barra.appendChild(el('span', { texto: porTiempo ? 'Se acabó el tiempo: examen entregado.' : 'Examen entregado.' }));
      entregarAbajo.parentNode.removeChild(entregarAbajo);
      var res = el('section', { clase: 't-resultado', 'aria-labelledby': 't-res' }, [
        el('h2', { id: 't-res', tabindex: '-1', texto: 'Resultado' }),
        el('p', { clase: 't-cifras', texto: 'Aciertos ' + ac + ' · Errores ' + er + ' · En blanco ' + bl + ' · de ' + principales.length }),
        el('p', { clase: 't-neta' }, [
          'Puntuación neta: ', el('strong', { texto: dec(neta(ac, er)) }),
          ' de ' + principales.length + ' (aciertos − errores ÷ 3). Tiempo empleado: ' + reloj(empleado) + '.'
        ]),
        reserva.length ? el('p', { clase: 't-nota', texto: 'Reserva, que no suma: aciertos ' + rac + ' · errores ' + rer + ' · de ' + reserva.length + '.' }) : null,
        el('p', { clase: 't-nota', texto: 'Debajo tienes cada pregunta corregida, con la respuesta correcta y su fundamento.' }),
        el('p', { clase: 't-acciones' }, [enlace('Repetir el simulacro', enlacePractica({}), 'boton'), ' ',
          enlace('Repasar las falladas y en blanco', enlacePractica({ m: null, f: '1' }), 't-sec-enlace'), ' ', volver])
      ]);
      raiz.insertBefore(res, cuerpo);
      res.querySelector('h2').focus();
      anuncia((porTiempo ? 'Se acabó el tiempo. ' : '') + 'Examen entregado. Puntuación neta ' + dec(neta(ac, er)) + ' de ' + principales.length + '.');
    }
  }
}());
