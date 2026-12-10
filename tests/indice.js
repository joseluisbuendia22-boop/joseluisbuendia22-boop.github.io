/* Páginas de tests de cada subescala: lo que llevas hecho en cada tema y simulacro (según lo que la
   práctica guarda en este navegador) y la caja «Tu progreso», para guardarlo en un archivo, cargarlo desde
   un archivo o pasarlo al móvil con un código QR. Sin este script, la página sigue siendo la misma lista. */
(function () {
  'use strict';

  var P = window.ILProgreso;
  var caja = document.getElementById('progreso');
  if (!P || !caja) { return; }
  var lim = P.limites(caja.getAttribute('data-limites'));
  var el = P.el, vacia = P.vacia;
  var QR_VERSION_MAXIMA = 15;   /* la mayor que se lee bien desde una pantalla (medido) */
  var QR_LADO = 384;            /* píxeles CSS con los que se quiere ver el código */

  var estado = el('p', { clase: 't-sr', role: 'status', 'aria-live': 'polite' });
  function anuncia(texto) {
    estado.textContent = '';
    window.setTimeout(function () { estado.textContent = texto; }, 50);
  }

  /* ---------- lo hecho, fila a fila ---------- */

  function marcaFilas() {
    var d = P.lee(lim), por = {}, abiertos = {};
    Object.keys(d.practica).forEach(function (id) {
      var partes = id.split('|'), clave = partes[0] + '|' + partes[1];
      if (partes[2].charAt(0) === 'R') { return; }
      var x = por[clave] || (por[clave] = { n: 0, ac: 0 });
      x.n += 1;
      x.ac += d.practica[id];
    });
    Object.keys(d.examenes).forEach(function (k) { abiertos[k] = true; });
    Array.prototype.forEach.call(document.querySelectorAll('ol.t-con-hecho'), function (ol) { ol.classList.remove('t-con-hecho'); });
    Array.prototype.forEach.call(document.querySelectorAll('li[data-p]'), function (li) {
      var clave = li.getAttribute('data-p'), total = +li.getAttribute('data-n'), x = por[clave];
      var acc = li.querySelector('.t-acc'), viejo = li.querySelector('.t-hecho');
      if (viejo) { viejo.parentNode.removeChild(viejo); }
      if (!acc || !(total > 0) || (!x && !abiertos[clave])) { return; }
      var hecho = el('span', { clase: 't-hecho' });
      if (x) {
        /* Acertadas de las que tiene el tema y, si no son todas las hechas, cuántas lleva hechas (lo guardado no
           distingue una fallada de una dejada en blanco). */
        var ac = Math.min(x.ac, total), hechas = Math.min(x.n, total);
        var enHechas = hechas === 1 ? '1 hecha' : hechas + ' hechas';
        /* La cifra lleva su rótulo a la vista, «22/30 acertadas», para que no se lea como «hechas»; la raya de
           debajo, solo bajo la cifra. */
        var cifra = el('span', { clase: 't-cifra', texto: ac + '/' + total });
        cifra.style.setProperty('--hecho', Math.round(100 * ac / total) + '%');
        hecho.appendChild(el('span', { clase: 't-acertadas', 'aria-hidden': 'true' }, [cifra, ' acertadas']));
        if (hechas > ac) { hecho.appendChild(el('span', { clase: 't-hechas', 'aria-hidden': 'true', texto: enHechas })); }
        hecho.appendChild(el('span', { clase: 't-sr', texto: (ac === 1 ? '1 acertada de ' + total : ac + ' de ' + total + ' acertadas') +
          (hechas > ac ? '; ' + enHechas : '') }));
      }
      if (abiertos[clave]) { hecho.appendChild(el('span', { clase: 't-abierto', texto: 'Examen sin entregar' })); }
      /* Delante de «Practicar» (o de «Examen», en los simulacros) y detrás de «Leer en el temario», si lo hay: el
         orden de la fila es el mismo en la página que en pantalla. */
      acc.insertBefore(hecho, acc.querySelector('a:not(.t-leer)') || acc.firstChild);
      /* En pantalla ancha, la cifra va en una columna propia de la lista, delante de «Practicar», que queda en el
         mismo sitio en todas las filas; en las filas sin nada que poner ahí, la ocupa el enunciado (tests.css). */
      if (li.parentNode) { li.parentNode.classList.add('t-con-hecho'); }
    });
  }

  /* ---------- la caja «Tu progreso» ---------- */

  var resumen = el('p', { tabindex: '-1', clase: 't-resumen' });
  var guardar = el('button', { type: 'button', clase: 't-sec', texto: 'Guardar mi progreso en un archivo' });
  var cargar = el('button', { type: 'button', clase: 't-sec', texto: 'Cargar progreso desde un archivo' });
  var pasar = el('button', { type: 'button', clase: 't-sec', texto: 'Pasar al móvil con un código QR' });
  var archivo = el('input', { type: 'file', accept: '.json,application/json', clase: 't-sr', tabindex: '-1', 'aria-hidden': 'true' });
  var botones = el('p', { clase: 't-acciones' }, [guardar, cargar, pasar]);
  var nota = el('p', { clase: 't-nota' });
  var respuesta = el('div', { clase: 't-respuesta', role: 'region', 'aria-label': 'Resultado', tabindex: '-1' });
  respuesta.hidden = true;
  var borrar = el('button', { type: 'button', clase: 't-borrar' });

  vacia(caja);
  caja.appendChild(el('h2', { id: 'progreso-tit', clase: 'rotulo', texto: 'Tu progreso' }));
  caja.appendChild(estado);
  caja.appendChild(resumen);
  caja.appendChild(botones);
  caja.appendChild(archivo);
  caja.appendChild(nota);
  caja.appendChild(respuesta);
  caja.appendChild(el('p', { clase: 't-progreso' }, [borrar]));
  caja.setAttribute('aria-labelledby', 'progreso-tit');

  function pintaResumen() {
    var d = P.lee(lim), r = P.resumen(d), hay = !P.vacio(d);
    resumen.textContent = hay
      ? 'En este navegador llevas ' + P.enPalabras(r) + ', contando las tres subescalas. Para seguir en otro aparato, guárdalo en un archivo o pásalo con un código QR.'
      : 'Todavía no hay progreso guardado en este navegador. Si lo tienes en otro aparato, puedes traerlo con un archivo o con un código QR.';
    guardar.hidden = !hay;
    borrar.hidden = !hay;
    pasar.hidden = true;
    nota.hidden = true;
    if (!hay) { return; }
    P.aFragmento(d).then(function (frag) {
      var cabe = !!window.ILQR && !!window.ILQR.codifica(new TextEncoder().encode(direccion(frag)), 'M', QR_VERSION_MAXIMA);
      pasar.hidden = !cabe;
      nota.hidden = cabe;
      nota.textContent = cabe ? '' : 'Tu progreso es demasiado grande para un código QR que se lea bien desde la pantalla. Para pasarlo a otro aparato, usa el archivo.';
    });
  }

  function direccion(frag) {
    var u = new URL(caja.getAttribute('data-importar') || '../importar/', window.location.href);
    u.search = '';
    u.hash = frag;
    return u.href;
  }

  /* El lado del código en píxeles CSS: el que se quiere (QR_LADO) o, si no cabe, el ancho que deja la caja. Así el
     navegador no lo reduce y cada módulo sigue siendo un cuadrado de píxeles enteros de la pantalla. */
  function ladoQR() {
    respuesta.hidden = false;
    var cs = window.getComputedStyle(respuesta);
    var ancho = respuesta.clientWidth - parseFloat(cs.paddingLeft || '0') - parseFloat(cs.paddingRight || '0') - 2;
    return Math.max(120, Math.min(QR_LADO, Math.floor(ancho)));
  }

  function muestra(nodos, enfocar) {
    vacia(respuesta);
    nodos.forEach(function (n) { respuesta.appendChild(n); });
    respuesta.hidden = false;
    if (enfocar) { respuesta.focus({ preventScroll: true }); respuesta.scrollIntoView({ block: 'nearest' }); }
  }

  function cerrar() {
    return el('p', { clase: 't-acciones' }, [(function () {
      var b = el('button', { type: 'button', clase: 't-sec', texto: 'Cerrar' });
      b.addEventListener('click', function () { vacia(respuesta); respuesta.hidden = true; pasar.focus(); });
      return b;
    }())]);
  }

  guardar.addEventListener('click', function () {
    var ahora = new Date(), d = P.lee(lim);
    var url = URL.createObjectURL(new Blob([P.aArchivo(d, ahora)], { type: 'application/json' }));
    var a = el('a', { href: url, download: P.nombreArchivo(ahora) });
    a.hidden = true;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    muestra([el('p', { texto: 'Se descarga «' + P.nombreArchivo(ahora) + '», con ' + P.enPalabras(P.resumen(d)) +
      '. Ábrelo en el otro aparato desde esta misma página, con «Cargar progreso desde un archivo».' })], false);
    anuncia('Archivo descargado.');
  });

  cargar.addEventListener('click', function () { archivo.click(); });

  archivo.addEventListener('change', function () {
    var f = archivo.files && archivo.files[0];
    archivo.value = '';
    if (!f) { return; }
    function error(texto) {
      muestra([el('p', { clase: 't-error', texto: texto })], true);
      anuncia(texto);
    }
    if (f.size > P.MAX_ARCHIVO) { error('El archivo es demasiado grande para ser un progreso de los tests. No se ha cargado nada.'); return; }
    var lector = new FileReader();
    lector.onerror = function () { error('No se ha podido leer el archivo. No se ha cargado nada.'); };
    lector.onload = function () {
      var nuevo;
      try { nuevo = P.deArchivo(String(lector.result), lim); } catch (err) {
        error(err instanceof P.Fallo ? err.texto : 'No se ha podido leer el archivo. No se ha cargado nada.');
        return;
      }
      respuesta.hidden = false;
      P.confirma(respuesta, nuevo, lim, 'El archivo', function (aplicado) {
        if (aplicado) { pintaResumen(); marcaFilas(); anuncia('Progreso cargado.'); }
        respuesta.appendChild(cerrar());
        respuesta.focus({ preventScroll: true });
      });
      anuncia('Comprueba lo que trae el archivo y confirma si quieres sustituir tu progreso.');
    };
    lector.readAsText(f);
  });

  pasar.addEventListener('click', function () {
    var d = P.lee(lim);
    P.aFragmento(d).then(function (frag) {
      var qr = window.ILQR.codifica(new TextEncoder().encode(direccion(frag)), 'M', QR_VERSION_MAXIMA);
      if (!qr) {
        muestra([el('p', { texto: 'Tu progreso no cabe en un código QR que se lea bien desde la pantalla. Usa «Guardar mi progreso en un archivo» y ábrelo en el otro aparato.' })], true);
        return;
      }
      var lienzo = window.ILQR.lienzo(qr, 4, ladoQR(), 'Código QR con tu progreso de los tests');
      muestra([
        el('div', { clase: 't-qr-marco' }, [lienzo]),
        el('p', { texto: 'El código lleva ' + P.enPalabras(P.resumen(d)) + '. Escanéalo con la cámara del móvil: se abrirá esta ' +
          'web y te pedirá que lo confirmes antes de sustituir el progreso que tenga.' }),
        el('p', { clase: 't-nota', texto: 'El progreso va dentro de la propia dirección, detrás del signo #, una parte que el navegador no envía a la web. El código vale para lo que llevas ahora: si sigues practicando, genera otro.' }),
        cerrar()
      ], true);
      anuncia('Código QR listo para escanear.');
    });
  });

  /* Borrar, con la misma confirmación en dos pasos que la página de práctica. */
  (function () {
    var desde = 0, espera = null, NORMAL = 'Borrar mi progreso en este navegador';
    borrar.textContent = NORMAL;
    borrar.addEventListener('click', function () {
      var ahora = Date.now();
      if (desde && ahora - desde >= 700 && ahora - desde <= 5000) {
        window.clearTimeout(espera);
        desde = 0;
        P.borra();
        borrar.textContent = NORMAL;
        vacia(respuesta);
        respuesta.hidden = true;
        pintaResumen();
        marcaFilas();
        anuncia('Progreso borrado.');
        resumen.focus({ preventScroll: true });
        return;
      }
      if (desde && ahora - desde < 700) { return; }
      desde = ahora;
      borrar.textContent = 'Pulsa otra vez para borrarlo todo';
      anuncia('Pulsa otra vez el botón para borrar todo tu progreso.');
      window.clearTimeout(espera);
      espera = window.setTimeout(function () { desde = 0; borrar.textContent = NORMAL; }, 5000);
    });
  }());

  /* Si se practica en otra pestaña, la lista se pone al día. */
  window.addEventListener('storage', function (ev) {
    if (ev.key === null || ev.key === P.CLAVE || ev.key === P.CLAVE_EXAMEN) { pintaResumen(); marcaFilas(); }
  });
  /* Al volver con «Atrás» desde la práctica, la página puede salir de la caché sin volver a ejecutarse. */
  window.addEventListener('pageshow', function (ev) { if (ev.persisted) { pintaResumen(); marcaFilas(); } });

  caja.hidden = false;
  pintaResumen();
  marcaFilas();
}());
