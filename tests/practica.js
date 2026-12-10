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
    raiz.appendChild(el('div', { clase: 't-cab' }, [el('h1', { texto: 'Practicar' })]));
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

  if (!docId) {
    /* Una fila por subescala, como al elegirla en el temario: zonas táctiles holgadas y separadas. */
    aviso('Elige primero una subescala.');
    raiz.appendChild(el('ul', { clase: 't-elige', role: 'list' }, [
      ['Intervención-Tesorería (ITAL)', '../ital/'], ['Secretaría-Intervención (SIAL)', '../sial/'], ['Secretaría (SEAL)', '../seal/']
    ].map(function (x) { return el('li', null, [enlace(x[0], x[1])]); })));
    return;
  }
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
      aviso('La batería de este tema aún no está publicada.', [volver]);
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
    var sep = function () { return el('span', { 'aria-hidden': 'true', texto: '/' }); };
    var migas = el('nav', { clase: 'migas', 'aria-label': 'Ruta' }, [
      enlace('Tests', '../'), sep(), enlace(etiquetaDoc, '../' + subId + '/'), sep(),
      enlace(parteNombre, '../' + subId + '/#' + datos.parte)
    ]);
    /* El h1, corto y en la letra de los titulares; el enunciado del tema, debajo y en la del texto. */
    var corto = sec === 'todo' ? parteNombre + ': preguntas al azar'
      : esSimulacro ? 'Simulacro ' + seccion.n : 'Tema ' + seccion.n + ' · ' + parteNombre;
    if (soloFalladas) { corto += ' · repaso de las falladas'; }
    var cabecera = el('div', { clase: 't-cab' }, [
      migas, el('h1', { texto: corto }),
      (sec !== 'todo' && !esSimulacro) ? el('p', { clase: 't-cab-enun', texto: seccion.titulo }) : null
    ]);

    /* Lo siguiente que practicar al acabar: el tema o el simulacro que viene después y tenga preguntas. */
    var sigSec = null;
    if (sec !== 'todo' && !soloFalladas) {
      datos.secciones.some(function (s) {
        if (s.n > seccion.n && !s.en_preparacion && (s.preguntas || []).length) { sigSec = s.n; return true; }
        return false;
      });
    }

    if (modo === 'simulacro' && esSimulacro && sec !== 'todo' && !soloFalladas) {
      simulacro(lista, cabecera, sigSec);
    } else {
      estudio(lista, cabecera, esSimulacro || sec === 'todo', unidad, sigSec);
    }
  }

  function origenDe(x) {
    return /^Simulacro/.test(x.s.titulo || '') || !x.s.titulo ? 'Simulacro ' + x.s.n + ' · ' : 'Tema ' + x.s.n + ' · ';
  }

  function enControl(t) {
    return !!(t && t.closest && t.closest('a, input, textarea, select, summary, [contenteditable]'));
  }

  /* ---------- panel de preguntas: cómo va cada una y saltar a cualquiera ---------- */

  /* En pantalla ancha va en la columna de la derecha, abierto y fijo al desplazarse; en el móvil, plegado.
     Cada casilla es un botón con su rótulo («Pregunta 7: fallada») y el estado va también en un signo, no
     solo en el color. Con el teclado, el panel es una sola parada del tabulador y las flechas recorren
     las casillas. */
  var SIGNOS = { pendiente: '', respondida: '●', acertada: '✓', fallada: '✗', blanco: '–' };
  var ESTADOS = { pendiente: 'sin responder', respondida: 'respondida', acertada: 'acertada', fallada: 'fallada', blanco: 'en blanco' };
  var ancho = window.matchMedia ? window.matchMedia('(min-width: 62rem)') : { matches: false };

  function rejilla(lista, alElegir) {
    var n = 0, activa = 0;
    var cuenta = el('span', { clase: 't-panel-cuenta' });
    var sum = el('summary', { clase: 't-panel-res' }, [el('span', { clase: 't-panel-tit', texto: 'Preguntas' }), ' ', cuenta]);
    var ol = el('ol', { clase: 't-rejilla', role: 'list' });
    var leyenda = el('p', { clase: 't-leyenda' });
    /* La leyenda, antes de las casillas: explica los signos y se ve aunque el panel no quepa entero. Con muchas
       preguntas (un simulacro), el panel es más ancho en pantalla ancha, para que quepa en menos filas. */
    var det = el('details', { clase: 't-panel-det' }, [sum, leyenda, ol]);
    var nodo = el('nav', { clase: lista.length > 40 ? 't-panel t-panel-ancho' : 't-panel', 'aria-label': 'Preguntas del test' }, [det]);
    var casillas = lista.map(function (x, k) {
      var res = String(x.p.n).replace(/^R/, '');
      var corto = x.p.r ? 'R' + res : String(++n);
      var signo = el('span', { clase: 't-signo', 'aria-hidden': 'true' });
      var b = el('button', { type: 'button', clase: 't-casilla t-c-pendiente', tabindex: k === 0 ? '0' : '-1' },
        [el('span', { clase: 't-cn', 'aria-hidden': 'true', texto: corto }), signo]);
      b.addEventListener('click', function () {
        enfoca(k, false);
        if (!ancho.matches) { det.open = false; }
        alElegir(k);
      });
      ol.appendChild(el('li', null, [b]));
      var c = { b: b, signo: signo, nombre: x.p.r ? 'Reserva ' + res : 'Pregunta ' + corto };
      c.b.setAttribute('aria-label', c.nombre + ': ' + ESTADOS.pendiente);
      return c;
    });

    function enfoca(k, mover) {
      casillas[activa].b.setAttribute('tabindex', '-1');
      activa = Math.max(0, Math.min(casillas.length - 1, k));
      casillas[activa].b.setAttribute('tabindex', '0');
      if (mover) { casillas[activa].b.focus(); }
    }

    ol.addEventListener('keydown', function (ev) {
      if (ev.altKey || ev.ctrlKey || ev.metaKey) { return; }
      var cols = 1, y0 = casillas[0].b.offsetTop;
      while (cols < casillas.length && casillas[cols].b.offsetTop === y0) { cols++; }
      var paso = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[ev.key];
      if (paso) { ev.preventDefault(); enfoca(activa + paso, true); }
      else if (ev.key === 'Home') { ev.preventDefault(); enfoca(0, true); }
      else if (ev.key === 'End') { ev.preventDefault(); enfoca(casillas.length - 1, true); }
    });

    /* En pantalla ancha el panel no se pliega: el resumen hace de título. */
    function coloca() {
      det.open = ancho.matches;
      sum.setAttribute('tabindex', ancho.matches ? '-1' : '0');
    }
    sum.addEventListener('click', function (ev) { if (ancho.matches) { ev.preventDefault(); } });
    if (ancho.addEventListener) { ancho.addEventListener('change', coloca); }
    coloca();

    return {
      nodo: nodo,
      marca: function (k, estado) {
        var c = casillas[k];
        c.b.className = 't-casilla t-c-' + estado;
        c.signo.textContent = SIGNOS[estado];
        c.b.setAttribute('aria-label', c.nombre + ': ' + ESTADOS[estado]);
      },
      actual: function (k) {
        casillas.forEach(function (c, j) {
          if (j === k) { c.b.setAttribute('aria-current', 'step'); } else { c.b.removeAttribute('aria-current'); }
        });
        if (k >= 0) { enfoca(k, false); }
      },
      cuenta: function (texto) { cuenta.textContent = texto; },
      leyenda: function (texto) { leyenda.textContent = texto; }
    };
  }

  /* ---------- modo estudio: corrección pregunta a pregunta ---------- */

  function estudio(lista, cabecera, mostrarOrigen, unidad, sigSec) {
    /* res[k]: la respuesta a la pregunta k, {k: opción o null si en blanco, ok}; sin responder, nada. */
    var i = 0, res = [], enResultado = false, responder = null, respondida = false, primera = true;
    var principales = lista.filter(function (x) { return !x.p.r; }).length;
    var reservas = lista.length - principales;
    vacia(raiz);
    raiz.appendChild(cabecera);
    raiz.appendChild(estado);
    var marcador = el('p', { clase: 't-marcador' });
    var panel = rejilla(lista, function (k) { enResultado = false; i = k; pinta(); });
    panel.leyenda('✓\u00a0acertada · ✗\u00a0fallada · –\u00a0en\u00a0blanco');
    var zona = el('div', { clase: 't-zona' });
    raiz.appendChild(marcador);
    raiz.appendChild(panel.nodo);
    raiz.appendChild(zona);
    var pie = el('div', { clase: 't-pie-test' });
    raiz.appendChild(pie);
    pie.appendChild(el('p', { clase: 't-nota t-atajos', texto: 'Atajos de teclado: A, B, C y D (o 1 a 4) para responder; Intro o flecha derecha para pasar a la siguiente. En el panel de preguntas, las flechas llevan de una casilla a otra.' }));
    if (reservas) {
      pie.appendChild(el('p', { clase: 't-nota', texto: (reservas === 1 ? 'La de reserva va' : 'Las ' + reservas + ' de reserva van') +
        ' al final y, como en el examen, no suman en la puntuación.' }));
    }
    borrado(pie);

    function cuenta() {
      var c = { ac: 0, er: 0, bl: 0, rac: 0, rer: 0, hechas: 0 };
      res.forEach(function (r, k) {
        if (!r) { return; }
        var p = lista[k].p;
        c.hechas += 1;
        if (r.k === null) { if (!p.r) { c.bl += 1; } }
        else if (r.ok) { if (p.r) { c.rac += 1; } else { c.ac += 1; } }
        else if (p.r) { c.rer += 1; } else { c.er += 1; }
      });
      return c;
    }

    /* La siguiente sin responder, después de la actual (y, si no queda ninguna detrás, desde el principio). */
    function pendiente() {
      for (var d = 1; d <= lista.length; d++) {
        var k = (i + d) % lista.length;
        if (!res[k]) { return k; }
      }
      return -1;
    }

    function pintaMarcador() {
      var c = cuenta();
      /* Espacios duros dentro de cada dato: la línea solo se parte después de un punto medio. */
      marcador.textContent = 'Pregunta\u00a0' + (i + 1) + '\u00a0de\u00a0' + lista.length +
        '\u00a0· Aciertos\u00a0' + c.ac + '\u00a0· Errores\u00a0' + c.er + '\u00a0· En\u00a0blanco\u00a0' + c.bl +
        '\u00a0· Puntuación\u00a0neta\u00a0' + dec(neta(c.ac, c.er));
      /* Lo que guarda el navegador no distingue la fallada de la dejada en blanco, y el panel muestra solo esta
         sesión: «hechas en esta sesión» (la lista de la subescala da lo acertado de todas las veces). */
      panel.cuenta(c.hechas + ' de ' + lista.length + ' hechas en esta sesión');
    }

    function siguiente() {
      var k = pendiente();
      if (k < 0) { final(); } else { i = k; pinta(); }
    }

    function pinta() {
      respondida = false;
      enResultado = false;
      pintaMarcador();
      panel.actual(i);
      vacia(zona);
      var x = lista[i], p = x.p;
      var art = el('article', { clase: 't-pregunta', 'aria-labelledby': 't-enun' });
      var enun = el('h2', { clase: 't-enun', id: 't-enun', tabindex: '-1' }, [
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
      var sig = boton('Siguiente', 'boton', function () {
        if (Date.now() - respondidaEn < 400) { return; }
        siguiente();
      });
      sig.hidden = true;
      acciones.appendChild(blanco);
      acciones.appendChild(sig);
      art.appendChild(acciones);
      zona.appendChild(art);
      /* Al cargar la página el foco no se mueve (los atajos funcionan igual con el foco en la página); después,
         cada pregunta nueva lo recibe en su enunciado. */
      if (!primera) { enun.focus({ preventScroll: true }); }
      var respondidaEn = 0;
      var pintadaEn = Date.now();
      /* el segundo clic de un doble clic en «Siguiente» no debe responder la pregunta nueva */
      function reciente(ev) { return (ev && ev.detail > 1) || Date.now() - pintadaEn < 400; }

      /* La corrección de la pregunta: al responderla y al volver a ella desde el panel. */
      function muestra(k, recien) {
        respondida = true;
        botones.forEach(function (b) { b.disabled = true; });
        botones[p.c].classList.add('t-bien');
        var texto;
        if (k === null) {
          texto = 'En blanco. La respuesta correcta es la ' + LETRAS[p.c] + '.';
          fb.className = 't-feedback t-fb-blanco';
        } else if (k === p.c) {
          texto = 'Correcta.';
          fb.className = 't-feedback t-fb-bien';
        } else {
          botones[k].classList.add('t-mal');
          texto = 'Incorrecta. La respuesta correcta es la ' + LETRAS[p.c] + '.';
          fb.className = 't-feedback t-fb-mal';
        }
        if (k !== null) { botones[k].setAttribute('aria-pressed', 'true'); }
        vacia(fb);
        fb.appendChild(el('p', { clase: 't-veredicto', texto: texto }));
        fb.appendChild(el('p', { clase: 't-fund' }, [el('strong', { texto: 'Fundamento: ' }), p.f]));
        var tm = temario(p);
        if (tm) { fb.appendChild(el('p', { clase: 't-fund', texto: tm })); }
        if (p.r) { fb.appendChild(el('p', { clase: 't-nota', texto: 'Pregunta de reserva: en el examen solo cuenta si se anula alguna de las 100, y aquí no suma.' })); }
        fb.hidden = false;
        blanco.hidden = true;
        sig.textContent = pendiente() < 0 ? 'Ver el resultado' : 'Siguiente';
        sig.hidden = false;
        if (recien) {
          sig.focus({ preventScroll: true });
          acciones.scrollIntoView({ block: 'nearest' });
          anuncia(texto + ' Fundamento: ' + p.f);
        }
      }

      function responde(k) {
        if (respondida || res[i]) { return; }
        respondidaEn = Date.now();
        var ok = k !== null && k === p.c, r = {};
        res[i] = { k: k, ok: ok };
        r[x.id] = ok;
        anota(r);
        panel.marca(i, k === null ? 'blanco' : ok ? 'acertada' : 'fallada');
        pintaMarcador();
        muestra(k, true);
      }
      responder = responde;
      if (res[i]) { muestra(res[i].k, false); }
      if (!primera) { art.scrollIntoView({ block: 'nearest' }); }
      primera = false;
    }

    document.addEventListener('keydown', function (ev) {
      if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.repeat) { return; }
      var enPagina = ev.target === document.body || ev.target === document.documentElement;
      if (enResultado || enControl(ev.target) || !(zona.contains(ev.target) || enPagina)) { return; }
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
      enResultado = true;
      vacia(zona);
      panel.actual(-1);
      marcador.textContent = 'Terminado.';
      var c = cuenta(), ac = c.ac, er = c.er, bl = c.bl;
      var falladas = lista.filter(function (x, k) { return res[k] && !res[k].ok; });
      var res2 = el('section', { clase: 't-resultado', 'aria-labelledby': 't-res' }, [
        el('h2', { id: 't-res', tabindex: '-1', texto: 'Resultado' }),
        principales ? el('p', { clase: 't-cifras', texto: 'Aciertos ' + ac + ' · Errores ' + er + ' · En blanco ' + bl + ' · de ' + principales }) : null,
        principales ? el('p', { clase: 't-neta' }, [
          'Puntuación neta: ', el('strong', { texto: dec(neta(ac, er)) }),
          ' de ' + principales + ' (aciertos − errores ÷ 3), un ' + dec(100 * neta(ac, er) / principales) + ' %.'
        ]) : null,
        reservas ? el('p', { clase: 't-nota', texto: 'Reserva, que no suma: aciertos ' + c.rac + ' · errores ' + c.rer + ' · de ' + reservas + '.' }) : null
      ]);
      if (falladas.length) {
        var ol = el('ol', { clase: 't-falladas' });
        falladas.forEach(function (x) {
          ol.appendChild(el('li', null, [
            el('span', { clase: 't-num', texto: (mostrarOrigen ? origenDe(x) : '') + numero(x.p) + '. ' }), x.p.e, ' ',
            el('strong', { texto: '→ ' + LETRAS[x.p.c] + ') ' + x.p.o[x.p.c] })
          ]));
        });
        res2.appendChild(el('h3', { texto: 'Las que has fallado o dejado en blanco' }));
        res2.appendChild(ol);
      }
      res2.appendChild(el('p', { clase: 't-acciones' }, [
        sigSec ? enlace((unidad === 'simulacro' ? 'Siguiente simulacro' : 'Siguiente tema') + ' (' + sigSec + ')',
          enlacePractica({ s: String(sigSec), f: null }), 'boton') : null, sigSec ? ' ' : null,
        enlace('Repetir', enlacePractica({ f: null }), sigSec ? 't-sec-enlace' : 'boton'), ' ',
        sec !== 'todo' && falladas.length ? enlace('Repasar las falladas y en blanco', enlacePractica({ f: '1' }), 't-sec-enlace') : null, ' ',
        volver
      ]));
      zona.appendChild(res2);
      res2.querySelector('h2').focus();
      anuncia(principales ? 'Terminado. Puntuación neta ' + dec(neta(ac, er)) + ' de ' + principales + '.' : 'Terminado.');
    }

    pintaMarcador();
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

  function simulacro(lista, cabecera, sigSec) {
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
    lista.forEach(function (x, k) { x.k = k; });
    var panel = rejilla(lista, function (k) {
      var x = lista[k], h = x.art.querySelector('.t-enun');
      x.art.scrollIntoView({ block: 'start' });
      h.setAttribute('tabindex', '-1');
      h.focus({ preventScroll: true });
    });
    panel.leyenda('●\u00a0respondida. Los aciertos y los fallos se ven al entregar.');
    raiz.appendChild(panel.nodo);

    function pintaCuenta() {
      var n = principales.filter(function (x) { return marcadas[x.id] !== undefined; }).length;
      cuenta.textContent = 'Respondidas ' + n + '/' + principales.length;
      /* El mismo recuento que la barra, y las de reserva aparte. */
      var r = reserva.filter(function (x) { return marcadas[x.id] !== undefined; }).length;
      panel.cuenta(n + ' de ' + principales.length + ' respondidas' + (reserva.length ? ' · reserva: ' + r + ' de ' + reserva.length : ''));
    }

    /* Cada enunciado es un encabezado: h2 las cien, h3 las de reserva, debajo de su rótulo. */
    function bloque(x, nivel) {
      var p = x.p;
      var art = el('article', { clase: 't-pregunta t-examen', id: 'p-' + p.n, 'aria-labelledby': 'e-' + p.n });
      art.appendChild(el(nivel || 'h2', { clase: 't-enun', id: 'e-' + p.n }, [el('span', { clase: 't-num', texto: numero(p) + '.' }), ' ', p.e]));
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
          panel.marca(x.k, marcadas[x.id] === undefined ? 'pendiente' : 'respondida');
          guarda();
          pintaCuenta();
        });
        ops.appendChild(b);
        return b;
      });
      art.appendChild(ops);
      x.botones = botones;
      x.art = art;
      if (marcadas[x.id] !== undefined) { panel.marca(x.k, 'respondida'); }
      return art;
    }

    var cuerpo = el('div', { clase: 't-examen-cuerpo' });
    principales.forEach(function (x) { cuerpo.appendChild(bloque(x)); });
    if (reserva.length) {
      cuerpo.appendChild(el('h2', { clase: 'rotulo', texto: 'Preguntas de reserva' }));
      cuerpo.appendChild(el('p', { clase: 't-nota', texto: 'Solo se valoran si se anula alguna de las 100 anteriores. Aquí se corrigen, pero no suman en la puntuación.' }));
      reserva.forEach(function (x) { cuerpo.appendChild(bloque(x, 'h3')); });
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

    /* Avisos del tiempo para quien no ve el reloj: a los 10 minutos y al último minuto. */
    var aviso10 = false, aviso1 = false;
    function tic() {
      var queda = DURACION - (Date.now() - inicio);
      tiempo.textContent = reloj(queda);
      if (!aviso10 && queda <= 600000 && queda > 60000) { aviso10 = true; anuncia('Quedan 10 minutos.'); tiempo.classList.add('t-poco'); }
      if (!aviso1 && queda <= 60000 && queda > 0) { aviso1 = true; anuncia('Queda 1 minuto.'); tiempo.classList.add('t-poco'); }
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
        panel.marca(x.k, k === undefined ? 'blanco' : k === p.c ? 'acertada' : 'fallada');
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
      panel.leyenda('✓\u00a0acertada · ✗\u00a0fallada · –\u00a0en\u00a0blanco');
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
        el('p', { clase: 't-acciones' }, [
          sigSec ? enlace('Siguiente simulacro (' + sigSec + ')', enlacePractica({ s: String(sigSec) }), 'boton') : null, sigSec ? ' ' : null,
          enlace('Repetir el simulacro', enlacePractica({}), sigSec ? 't-sec-enlace' : 'boton'), ' ',
          enlace('Repasar las falladas y en blanco', enlacePractica({ m: null, f: '1' }), 't-sec-enlace'), ' ', volver])
      ]);
      raiz.insertBefore(res, cuerpo);
      res.querySelector('h2').focus();
      anuncia((porTiempo ? 'Se acabó el tiempo. ' : '') + 'Examen entregado. Puntuación neta ' + dec(neta(ac, er)) + ' de ' + principales.length + '.');
    }
  }
}());
