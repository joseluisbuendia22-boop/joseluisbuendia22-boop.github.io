/* Script común de todas las páginas, propio y pequeño. Hace cuatro cosas, y sin él la web es la misma:
   1. la copia para usar la web sin conexión, SOLO si el lector la pide (decisión del autor de 10/12/2026, por el
      art. 22.2 de la LSSI: lo que se guarda en el aparato tiene que ser para un servicio «expresamente
      solicitado»). La pide con el botón «Usar esta web sin conexión», al pie de cada página, o con los botones que
      guardan los tests de una subescala o el PDF de un bloque: entonces se apunta en el almacenamiento local
      (MARCA) y se registra el service worker (sw.js), que guarda en el aparato lo básico y, desde entonces, lo que
      se abre (con conexión, la página viene de la web, salvo que la web tarde más de ESPERA_RED, en sw.js, o dé un
      error suyo, 5xx: entonces se da la copia, y el aviso lo dice). Sin la marca no se registra nada ni se crea
      ninguna caché, y si hay un service worker o una caché de la web (de una prueba, por ejemplo), se quitan.
      «Dejar de usarla sin conexión» quita el service worker, las cachés de la web y la marca; el progreso de los
      tests no se toca. Cada botón hace lo que dice su rótulo, y el rótulo se pone al día si la copia se pide o se deja
      en otra pestaña o en otra página (al volver «Atrás»); en cada página, lo que se pide va de uno en uno;
   2. si la página que se ve es esa copia, lo dice arriba, con la fecha en que se guardó;
   3. donde la página lo ofrece, guarda para usar sin conexión los tests de una subescala o el PDF de un bloque;
   4. en el móvil, lleva a la vista la sección activa del menú, y el enlace que recibe el foco.
   No envía nada a nadie ni escribe HTML: crea los elementos uno a uno y les pone texto. */
(function () {
  'use strict';

  var CACHE = 'intervencionlocal';   /* el mismo nombre que en sw.js */
  var MARCA = 'intervencionlocal-sin-conexion';   /* «1»: el lector ha pedido la copia sin conexión */
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre',
    'noviembre', 'diciembre'];
  var manifiesto = document.querySelector('link[rel="manifest"]');
  if (!manifiesto) { return; }
  var RAIZ = new URL('./', manifiesto.href).href;   /* el manifiesto está en la raíz de la web */
  var conSW = 'serviceWorker' in navigator && window.isSecureContext && 'caches' in window;
  /* El almacenamiento local, si el navegador deja leerlo (solo se lee; se escribe la marca al pedir la copia). */
  var almacen = null;
  try { almacen = window.localStorage; almacen.getItem(MARCA); } catch (e) { almacen = null; }

  function el(tag, props) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === 'texto') { n.textContent = props[k]; } else if (k === 'clase') { n.className = props[k]; } else { n.setAttribute(k, props[k]); }
    });
    return n;
  }

  function fechaLarga(d) { return d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear(); }
  function dos(n) { return (n < 10 ? '0' : '') + n; }
  function fecha(iso) { var d = new Date(iso); return iso && !isNaN(d.getTime()) ? d : null; }
  /* Lo que ocupa, en megas de un millón de bytes (RD 2032/2009), con un decimal y coma: a la décima más cercana (la
     mitad, hacia arriba) y nunca menos de 0,1 MB. Es la regla del generador para los tamaños de los PDF; y la cifra
     de cada caja de guardar (data-bytes) ya viene redondeada a la décima, así que la nota dice lo mismo que la suma. */
  function mb(bytes) { var d = Math.max(1, Math.round(bytes / 100000)); return Math.floor(d / 10) + ',' + (d % 10) + ' MB'; }
  function clave(url) { var u = new URL(url, window.location.href); u.search = ''; u.hash = ''; return u.href; }

  /* ---------- 1. la copia sin conexión, solo a petición ---------- */

  function pedida() {
    try { return !!almacen && almacen.getItem(MARCA) === '1'; } catch (e) { return false; }
  }

  /* Las cachés de la web: la de la copia y la aparte de una versión nueva (sw.js, CACHE y NUEVA). */
  function deLaWeb(nombre) { return nombre === CACHE || nombre.indexOf(CACHE + '-') === 0; }

  /* Fuera el service worker de la web y todas sus cachés. No toca el almacenamiento local (ni la marca, que quita
     quien llama, ni el progreso de los tests). Solo lee lo que hay: si no hay nada, no crea nada. */
  function quitaCopia() {
    return navigator.serviceWorker.getRegistrations().then(function (rs) {
      return Promise.all(rs.filter(function (r) { return r.scope.indexOf(RAIZ) === 0; })
        .map(function (r) { return r.unregister(); }));
    }).then(function () {
      return window.caches.keys();
    }).then(function (nombres) {
      return Promise.all(nombres.filter(deLaWeb).map(function (n) { return window.caches['delete'](n); }));
    });
  }

  /* Espera a que el service worker del registro esté activo, es decir, instalado con lo básico ya guardado (si la
     instalación falla, no llega a activarse). (No se llama «activo»: ese nombre es, más abajo, el enlace activo del
     menú, y lo taparía.) */
  function esperaActivo(reg) {
    return new Promise(function (ok, mal) {
      /* Si hay uno nuevo instalándose (o esperando), es ese el que tiene que llegar a activo, aunque ya haya otro. */
      var w = reg.installing || reg.waiting || reg.active;
      if (!w) { mal(new Error('sin service worker')); return; }
      if (w.state === 'activated') { ok(reg); return; }
      w.addEventListener('statechange', function () {
        if (w.state === 'activated') { ok(reg); } else if (w.state === 'redundant') { mal(new Error('no se ha instalado')); }
      });
    });
  }

  /* Si lo básico está guardado (la portada es lo primero de lo básico). */
  function hayCopia() {
    return window.caches.match(RAIZ, { cacheName: CACHE }).then(Boolean);
  }

  function registra(script) {
    return navigator.serviceWorker.register(RAIZ + script, { scope: RAIZ }).then(esperaActivo);
  }

  /* El lector pide la copia: la marca y el service worker, ya activo y con lo básico guardado. Si en esta misma página
     se acaba de dejar de usar, el navegador puede devolver el service worker que se estaba quitando, ya sin copia
     (no se instala otra vez porque el fichero es el mismo): entonces se registra con otra dirección, para que se
     instale de nuevo y guarde lo básico. Si no se instala (sin conexión, sin sitio), todo vuelve a como estaba: sin
     marca, sin service worker y sin cachés. */
  function activaCopia() {
    try { almacen.setItem(MARCA, '1'); } catch (e) { return Promise.reject(e); }
    return registra('sw.js').then(hayCopia).then(function (si) {
      return si || registra('sw.js?otra-vez=' + Date.now()).then(hayCopia);
    }).then(function (si) {
      if (!si) { throw new Error('sin copia'); }
    }).catch(function (error) {
      return desactivaCopia().then(function () { throw error; }, function () { throw error; });
    });
  }

  /* El lector deja de usarla: la marca, lo primero (así ninguna página que se abra mientras tanto vuelve a
     registrarlo), y después el service worker y las cachés. */
  function desactivaCopia() {
    try { if (almacen) { almacen.removeItem(MARCA); } } catch (e) { return Promise.reject(e); }
    return quitaCopia();
  }

  /* Al pedir la copia o dejarla, aquí o en otra pestaña, el control del pie y las cajas de guardar de la página se
     ponen al día. */
  var alDia = [];
  function alCambiar() {
    alDia.forEach(function (f) { f(); });
  }

  /* Lo que pide el lector en esta página (pedir la copia, dejarla, guardar o quitar unos tests o un PDF), de uno en
     uno: lo que se pide mientras otra cosa está en marcha espera a que acabe, y mientras tanto el control del pie no
     admite nada (sale como no disponible), para no deshacer a medias lo que está haciendo una caja de guardar. Lo que
     se hace solo al cargar la página (deFondo) va también en orden, pero no deja el pie como no disponible: lo que
     pida el lector mientras tanto espera a que acabe. */
  var cola = Promise.resolve(), enMarcha = 0;
  function enOrden(accion, deFondo) {
    if (!deFondo) { enMarcha += 1; alCambiar(); }
    var hecho = cola.then(accion);
    var listo = function () { if (!deFondo) { enMarcha -= 1; alCambiar(); } };
    cola = hecho.then(listo, listo);
    return hecho;
  }

  if (conSW && almacen) {
    window.addEventListener('load', function () {
      if (pedida()) {
        registra('sw.js').catch(function () { /* sin copia: la web funciona igual */ });
      } else {
        /* Fuera lo que hubiera, en orden con lo que pida el lector: si pulsa antes de que acabe, su petición espera (si
           no, esto podría quitar a medias la copia que acaba de pedir); y si para entonces ya la ha pedido, no se
           quita nada. */
        enOrden(function () { return pedida() ? null : quitaCopia(); }, true)
          .catch(function () { /* se intentará al abrir otra página */ });
      }
    });
    /* La marca cambia en otra pestaña (o se borra todo el almacenamiento); la página vuelve de la caché de ida y
       vuelta del navegador («Atrás»), o se vuelve a ver: los rótulos, al día. */
    window.addEventListener('storage', function (ev) {
      if (ev.key === MARCA || ev.key === null) { alCambiar(); }
    });
    window.addEventListener('pageshow', function (ev) {
      if (ev.persisted) { alCambiar(); }
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') { alCambiar(); }
    });
  }

  /* El control del pie: «Usar esta web sin conexión» o, si ya se usa, «Dejar de usarla sin conexión». Sin script,
     sin service worker o sin almacenamiento local, no sale (el hueco lleva «hidden»). */
  var cajaPie = document.querySelector('.pie-copia');
  if (cajaPie && conSW && almacen) {
    (function () {
      var boton = el('button', { type: 'button', clase: 'pie-boton' });
      var nota = el('p', { clase: 'pie-nota', id: 'pie-copia-nota' });
      var estado = el('p', { clase: 'pie-copia-estado', role: 'status', 'aria-live': 'polite' });
      var mostrada = false;   /* lo que dice ahora el botón: true, «Dejar…»; false, «Usar…» */
      boton.setAttribute('aria-describedby', nota.id);
      cajaPie.appendChild(boton);
      cajaPie.appendChild(nota);
      cajaPie.appendChild(estado);
      function pinta() {
        mostrada = pedida();
        boton.textContent = mostrada ? 'Dejar de usarla sin conexión' : 'Usar esta web sin conexión';
        nota.textContent = mostrada ? 'Se guardan en este aparato lo básico de la web y lo que abres desde que lo pediste, para usarla sin conexión.'
          : 'Guarda en este aparato lo básico de la web, menos de un megabyte, y desde entonces cada página que abras y las preguntas que practiques, para usarla sin conexión.';
        if (enMarcha) { boton.setAttribute('aria-disabled', 'true'); } else { boton.removeAttribute('aria-disabled'); }
      }
      function anuncia(texto) {
        estado.textContent = '';
        window.setTimeout(function () { estado.textContent = texto; }, 50);
      }
      /* Hace lo que dice el botón, no lo que diga la marca en ese momento: si otra pestaña la ha cambiado y el rótulo
         aún no se ha puesto al día, «Dejar…» no vuelve a guardar nada, ni «Usar…» quita nada. */
      boton.addEventListener('click', function () {
        if (enMarcha) { return; }
        var quitando = mostrada;
        anuncia(quitando ? 'Quitando…' : 'Guardando…');
        enOrden(quitando ? desactivaCopia : activaCopia).then(function () {
          anuncia(quitando ? 'Quitado de este aparato.' : 'Guardado.');
        }, function () {
          anuncia(quitando ? 'No se ha podido quitar. Vuelve a intentarlo.'
            : 'No se ha podido guardar. Comprueba la conexión y el espacio libre del aparato, y vuelve a intentarlo.');
        });
      });
      pinta();
      cajaPie.hidden = false;
      alDia.push(pinta);
    }());
  }

  /* ---------- 2. el aviso de copia ---------- */

  var copia = document.documentElement.getAttribute('data-copia');
  if (copia !== null) {
    var d = fecha(copia);
    /* Sin conexión, o con conexión pero sin respuesta de la web: lo marca el service worker (data-copia-motivo="web")
       si la web tarda o da un error suyo; y, si el navegador dice que hay conexión, lo que ha fallado es la web (un
       corte, un fallo al buscar su dirección, la web caída), no el aparato. */
    var noContesta = document.documentElement.getAttribute('data-copia-motivo') === 'web' || navigator.onLine === true;
    var aviso = el('p', { clase: 'aviso-copia', role: 'status' });
    var franja = document.querySelector('.franja-id');
    if (franja && franja.parentNode) { franja.parentNode.insertBefore(aviso, franja.nextSibling); } else { document.body.insertBefore(aviso, document.body.firstChild); }
    var recarga = function () { return el('a', { href: window.location.pathname + window.location.search, texto: 'recarga la página' }); };
    window.setTimeout(function () {
      aviso.textContent = '';
      aviso.appendChild(document.createTextNode((noContesta ? 'La web no contesta ahora' : 'Sin conexión') + ': '));
      if (d) {
        /* La fecha y la hora no se parten por dentro. */
        aviso.appendChild(document.createTextNode('estás usando la copia guardada el '));
        aviso.appendChild(el('span', { clase: 'nw', texto: fechaLarga(d) }));
        aviso.appendChild(document.createTextNode(' a las ' + dos(d.getHours()) + ':' + dos(d.getMinutes()) + '.'));
      } else {
        aviso.appendChild(document.createTextNode('estás usando una copia guardada en este aparato.'));
      }
      if (noContesta) {
        aviso.appendChild(document.createTextNode(' Para intentarlo otra vez, '));
        aviso.appendChild(recarga());
        aviso.appendChild(document.createTextNode('.'));
      }
    }, 50);
    window.addEventListener('online', function () {
      aviso.textContent = '';
      aviso.appendChild(document.createTextNode('Ha vuelto la conexión: '));
      aviso.appendChild(recarga());
      aviso.appendChild(document.createTextNode(' para ver la versión publicada.'));
    });
  }

  /* ---------- 3. guardar para usar sin conexión ---------- */

  var TEXTOS = {
    tests: {
      guardar: 'Guardar para usar sin conexión',
      nota: function (t) { return 'Guarda en este aparato las preguntas de esta subescala y la página de práctica, para practicar sin conexión. Ocupa ' + t + '.'; },
      guardado: function (f) { return 'Guardado en este aparato' + (f ? ' el ' + f : '') + ': puedes practicar esta subescala sin conexión.'; },
      quitar: 'Quitar de este aparato',
      quitado: 'Quitado de este aparato.',
      /* Con la copia sin conexión pedida, las preguntas que se practican con conexión se guardan solas (como cada
         página que se abre), y la práctica pide la parte entera (general, especial o simulacros), no el tema:
         quitarlas no impide que vuelvan, y se dice. */
      vuelven: ' Si vuelves a practicar con conexión, se volverán a guardar las preguntas de la parte que abras (general, especial o simulacros).'
    },
    pdf: {
      guardar: 'Guardar el PDF para leerlo sin conexión',
      nota: function (t) { return 'Ocupa ' + t + ' en este aparato, con esta página.'; },
      guardado: function (f) { return 'PDF guardado en este aparato' + (f ? ' el ' + f : '') + ': puedes leerlo sin conexión, también desde «Leer en el PDF».'; },
      quitar: 'Quitar el PDF de este aparato',
      quitado: 'Quitado de este aparato.',
      vuelven: ''
    },
    /* Lo que se añade a la nota mientras la copia sin conexión no está pedida: guardar la pide también. */
    activa: ' Al guardar, se activa también «Usar esta web sin conexión», al pie de la página.',
    /* Lo que se añade al quitar, si la copia sin conexión sigue pedida: quitar unos tests o un PDF no la quita. */
    sigue: ' La copia para usar la web sin conexión sigue activada; para quitarla entera, pulsa «Dejar de usarla sin conexión», al pie de la página.'
  };

  function hex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
  }

  /* Igual que en sw.js: la copia lleva la fecha en que se guarda y su huella. */
  function guardaEn(cache, url, res) {
    return res.arrayBuffer().then(function (cuerpo) {
      return window.crypto.subtle.digest('SHA-256', cuerpo).then(function (h) {
        var cab = new Headers({ 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream',
          'X-Guardado': new Date().toISOString(), 'X-Huella': hex(h).slice(0, 16) });
        return cache.put(clave(url), new Response(cuerpo, { status: 200, headers: cab }));
      });
    });
  }

  /* Direcciones de la propia web, sin consulta ni fragmento; cualquier otra cosa, fuera. */
  function lista(texto) {
    return (texto || '').split(/\s+/).filter(Boolean).map(function (u) { return clave(u); })
      .filter(function (u) { return u.indexOf(RAIZ) === 0; });
  }

  var cajas = 0;

  function preparaGuardar(caja) {
    var T = TEXTOS[caja.getAttribute('data-tipo')];
    var urls = lista(caja.getAttribute('data-guardar')), quitar = lista(caja.getAttribute('data-quitar'));
    var bytes = parseInt(caja.getAttribute('data-bytes'), 10);
    if (!T || !urls.length || !quitar.length || !(bytes > 0)) { return; }
    var boton = el('button', { type: 'button', clase: 't-sec' });
    var nota = el('span', { clase: 't-guardar-nota', id: 'guardar-nota-' + (++cajas) });
    /* El lector de pantalla anuncia con el botón lo que ocupa, o desde cuándo está guardado. */
    boton.setAttribute('aria-describedby', nota.id);
    var estado = el('span', { clase: 't-guardar-estado', role: 'status', 'aria-live': 'polite' });
    var guardado = false, ocupado = false;   /* guardado: lo que dice ahora el botón (true, «Quitar…») */
    caja.appendChild(boton);
    caja.appendChild(nota);
    caja.appendChild(estado);

    function pinta(si, cuando) {
      guardado = si;
      boton.textContent = si ? T.quitar : T.guardar;
      nota.textContent = si ? T.guardado(cuando ? fechaLarga(cuando) : '') : T.nota(mb(bytes)) + (pedida() ? '' : TEXTOS.activa);
    }

    /* Lo que hay guardado, sin crear nada: si la caché no existe, no hay nada guardado. */
    function mira() {
      return Promise.all(urls.map(function (u) { return window.caches.match(u, { cacheName: CACHE }); })).then(function (rs) {
        var todas = rs.every(Boolean), cuando = null;
        rs.forEach(function (r, i) {
          var f = r && quitar.indexOf(urls[i]) >= 0 ? fecha(r.headers.get('X-Guardado')) : null;
          if (f && (!cuando || f < cuando)) { cuando = f; }
        });
        pinta(todas, cuando);
      });
    }

    /* Solo se guarda lo que llega de la web. Si la web tarda o da un error suyo, el service worker contesta con la
       copia que ya había (lleva X-Guardado, que la web no manda nunca): guardarla otra vez le pondría la fecha de
       hoy a una copia vieja, y el aviso de copia daría una fecha falsa. Entonces, «No se ha podido guardar». */
    function guarda() {
      /* Guardar es pedir la copia sin conexión: antes, la marca y el service worker, activo. */
      return (pedida() ? Promise.resolve() : activaCopia()).then(function () {
        return window.caches.open(CACHE);
      }).then(function (c) {
        return Promise.all(urls.map(function (u) {
          return window.fetch(u, { cache: 'no-cache', credentials: 'same-origin' }).then(function (res) {
            if (!res.ok || res.type !== 'basic' || res.redirected || res.headers.has('X-Guardado')) { throw new Error('respuesta'); }
            return guardaEn(c, u, res);
          });
        }));
      });
    }

    function quita() {
      return window.caches.has(CACHE).then(function (hay) {
        return hay ? window.caches.open(CACHE).then(function (c) {
          return Promise.all(quitar.map(function (u) { return c['delete'](u); }));
        }) : null;
      });
    }

    function anuncia(texto) {
      estado.textContent = '';
      window.setTimeout(function () { estado.textContent = texto; }, 50);
    }

    /* Como en el pie, hace lo que dice el botón; y va en orden con lo demás que se pida en la página. */
    boton.addEventListener('click', function () {
      if (ocupado) { return; }
      ocupado = true;
      boton.setAttribute('aria-disabled', 'true');
      var quitando = guardado;
      anuncia(quitando ? 'Quitando…' : 'Guardando…');
      enOrden(quitando ? quita : guarda).then(function () {
        return mira().then(function () { anuncia(quitando ? T.quitado + (pedida() ? T.vuelven + TEXTOS.sigue : '') : 'Guardado.'); });
      }, function () {
        return mira().then(function () {
          anuncia(quitando ? 'No se ha podido quitar. Vuelve a intentarlo.'
            : 'No se ha podido guardar. Comprueba la conexión y el espacio libre del aparato, y vuelve a intentarlo.');
        });
      }).then(function () {
        ocupado = false;
        boton.removeAttribute('aria-disabled');
      });
    });

    /* Se enseña ya, sin guardar; en cuanto se sabe lo que hay guardado, se pone al día. */
    pinta(false, null);
    caja.hidden = false;
    mira().catch(function () { caja.hidden = true; /* el navegador no deja guardar: sin botón */ });
    alDia.push(function () { mira().catch(function () { /* se queda como estaba */ }); });
  }

  if (conSW && almacen && window.crypto && window.crypto.subtle) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-guardar]'), preparaGuardar);
  }

  /* ---------- 4. el menú del móvil ---------- */

  var nav = document.querySelector('.navegacion');
  if (nav) {
    var desborda = function () { return nav.scrollWidth > nav.clientWidth + 1; };
    var activo = nav.querySelector('a[aria-current]');
    var css = window.CSS && window.CSS.supports && window.CSS.supports('scroll-initial-target', 'nearest');
    /* Donde la hoja de estilos no puede abrir el menú en la sección activa, se hace aquí, centrándola. */
    if (activo && !css && desborda()) {
      var a = activo.getBoundingClientRect(), n = nav.getBoundingClientRect();
      nav.scrollLeft += (a.left + a.width / 2) - (n.left + n.width / 2);
    }
    /* Con el teclado, el enlace que recibe el foco se ve entero, aunque estuviera en el borde. */
    nav.addEventListener('focusin', function (ev) {
      if (desborda() && ev.target && ev.target.scrollIntoView) { ev.target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    });
  }
}());
