/* Página «Cargar progreso»: recibe el progreso que otro aparato pasa con un código QR, en el fragmento de
   la dirección (#p=…), que el navegador no envía al servidor. Lo comprueba entero y solo lo guarda en este
   navegador si se confirma con «Sí, sustituir mi progreso». Después quita el progreso de la dirección. */
(function () {
  'use strict';

  var P = window.ILProgreso;
  var caja = document.getElementById('importar');
  if (!P || !caja) { return; }
  var lim = P.limites(caja.getAttribute('data-limites'));
  var el = P.el, vacia = P.vacia;

  function limpiaDireccion() {
    if (window.location.hash) { window.history.replaceState(null, '', window.location.pathname + window.location.search); }
  }

  function seguir() {
    return el('ul', { clase: 't-elige', role: 'list' }, [
      ['Intervención-Tesorería (ITAL)', '../ital/'], ['Secretaría-Intervención (SIAL)', '../sial/'], ['Secretaría (SEAL)', '../seal/']
    ].map(function (x) { return el('li', null, [el('a', { href: x[1], texto: x[0] })]); }));
  }

  function final(aplicado) {
    limpiaDireccion();
    caja.appendChild(el('p', { texto: aplicado ? 'Sigue practicando en tu subescala:' : 'Volver a los tests de tu subescala:' }));
    caja.appendChild(seguir());
    var h = caja.querySelector('p');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
  }

  function procesa() {
    var hash = window.location.hash;
    vacia(caja);
    caja.hidden = false;
    if (!/^#p=/.test(hash)) {
      caja.appendChild(el('p', { texto: 'Esta dirección no lleva ningún progreso. Para pasarlo desde otro aparato, abre en él la página de tests de tu subescala y pulsa «Pasar al móvil con un código QR»; después, escanea el código con la cámara de este.' }));
      caja.appendChild(seguir());
      return;
    }
    caja.appendChild(el('p', { clase: 'vacio', texto: 'Leyendo el progreso…' }));
    P.deFragmento(hash, lim).then(function (nuevo) {
      P.confirma(caja, nuevo, lim, 'El código trae', final);
    }, function (err) {
      vacia(caja);
      caja.appendChild(el('p', { clase: 't-error', role: 'alert', texto: err instanceof P.Fallo ? err.texto
        : 'El código no lleva un progreso de los tests que se pueda leer. No se ha cargado nada.' }));
      final(false);
    });
  }

  /* Un segundo código abierto en la misma pestaña solo cambia el fragmento: la página no se recarga. */
  window.addEventListener('hashchange', function () { if (/^#p=/.test(window.location.hash)) { procesa(); } });
  procesa();
}());
