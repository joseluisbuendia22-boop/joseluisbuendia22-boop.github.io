/* Service worker de la web: la copia para usarla sin conexión.

   Solo se registra si el lector lo pide (el script común, estilos/app.js: el botón «Usar esta web sin conexión», al
   pie, o los que guardan los tests de una subescala o el PDF de un bloque). Si lo deja, el script común lo quita y
   borra sus cachés; mientras siga contestando a las páginas que ya estaban abiertas, no vuelve a crear ninguna (lo
   que contesta a las páginas solo lee y escribe en la caché si existe).

   Primero la red: con conexión, cada página y cada dato se piden a la web, así que se ve siempre la versión
   publicada, y lo que llega se guarda en el aparato. La copia guardada solo se usa si no hay conexión, si la web
   contesta con un error suyo (5xx) o si tarda más de ESPERA_RED en contestar; eso vale para todo lo que se pide y
   tiene copia (la página, y también su hoja de estilos, sus scripts, las preguntas y los PDF guardados, para que la
   copia se vea entera). Entonces la página lo dice (el script común lee la marca data-copia que se pone aquí en la
   etiqueta <html>) y lo que llegue después de la red se guarda para la próxima vez. Lo que no tiene copia se sigue
   esperando a la red, como siempre. Las esperas no se encadenan: cuando una página se ha dado de la copia, lo que ella
   pida después (su hoja, sus scripts, las preguntas) y tenga copia sale de la copia en el acto, sin esperar otra vez
   ESPERA_RED, y a la vez se pide a la web para ponerlo al día. Salvo lo que la página pide expresamente a la web (los
   botones de guardar, que piden con cache: 'no-cache' y no aceptan la copia): eso va a la web, como siempre.

   Al instalarse guarda lo básico (BASICO). Después, cada página y cada dato que se abre; los PDF, solo si se
   guardaron a propósito con su botón. VERSION, BASICO y HUELLAS los escribe el generador a partir del contenido de
   la web: cualquier cambio renueva este fichero, y con él el service worker. Al renovarse, y solo con red, cambia por
   lo nuevo lo que ha cambiado en la web: un fichero que se publica con otra fecha en el nombre (una edición nueva
   del PDF de un bloque) se cambia por la edición vigente, y lo que ya no está en la web se quita del aparato, para
   que no se siga leyendo sin conexión. La edición nueva de un PDF guardado se guarda también, en lugar de la vieja,
   en cuanto se abre con conexión (o con su botón), sin esperar a la renovación; y sin conexión, mientras no llega, se
   abre la edición que guardó el lector (la de ese mismo PDF, nunca la de otro bloque o subescala). El progreso de los
   tests no es de este fichero (va en el almacenamiento local del navegador) y no se toca.

   No envía nada a nadie: solo pide ficheros de la propia web. */
'use strict';

const VERSION = "ec889cf7cc0ea41a";
const BASICO = ["","temario/","tests/","sobre-mi/","sin-conexion.html","estilos/estilo.css","tests/tests.css","estilos/app.js","tests/importar.js","tests/indice.js","tests/practica.js","tests/progreso.js","tests/qr.js","favicon.svg","app.webmanifest","img/icono-180.png","img/icono-192.png","img/icono-512.png","img/icono-512-maskable.png","img/2026-12-29-recopilatorio-2026-720.webp","img/ilustracion-portada-720.webp","img/ilustracion-portada43-720.webp","img/ilustracion-temario-720.webp","img/ilustracion-temario-banda-720.webp","img/ilustracion-tests-480.webp","img/ilustracion-tests-banda-720.webp","img/web-retrato-480.webp"];
const HUELLAS = {"404.html":"25470fb12bd33c3f","app.webmanifest":"5d30c05e8bb27c22","aviso-legal/index.html":"2ac3e8879a2dec94","documentos/extremos-adicionales-en-la-fiscalizacion-limitada-previa-2026-12-11.pdf":"a5dfeaf0e1c10480","documentos/index.html":"485f5c8312b86fef","documentos/recopilatorio-2026-secretaria-intervencion-y-tesoreria-2026-12-29.pdf":"35ef08b2dfdf8aa5","estilos/app.js":"9d234004833b29b6","estilos/estilo.css":"e672e5131e5c3155","favicon.svg":"15f62d01f57bb242","img/2026-11-10-novedades-1080.webp":"390e408c0a6b2fce","img/2026-11-10-novedades-720.webp":"1a59f41ab67b0f36","img/2026-11-10-novedades-og.jpg":"67ca40b2cb78edb9","img/2026-11-17-doctrinal-1080.webp":"c302b9ccd0e74da6","img/2026-11-17-doctrinal-720.webp":"64cee8729ef1e448","img/2026-11-17-doctrinal-og.jpg":"ecbb2a9c4a1a5555","img/2026-12-01-supremo-1080.webp":"c13c048bff0c33df","img/2026-12-01-supremo-720.webp":"ed8b903257175b2d","img/2026-12-01-supremo-og.jpg":"09b5d49b7e6c6a5c","img/2026-12-11-tribunal-cuentas-1080.webp":"3d8643782d368925","img/2026-12-11-tribunal-cuentas-720.webp":"782d392c82d48a31","img/2026-12-11-tribunal-cuentas-og.jpg":"72dcf8cd99b96ff8","img/2026-12-29-recopilatorio-2026-1080.webp":"ed3e84396b25d8d2","img/2026-12-29-recopilatorio-2026-720.webp":"b470e2312364dc57","img/2026-12-29-recopilatorio-2026-og.jpg":"419a19eb523be13f","img/icono-180.png":"d85ae78bf338e76d","img/icono-192.png":"4ec90215025eff61","img/icono-512-maskable.png":"6dc190c96f0ec903","img/icono-512.png":"0bfe126f1db21d72","img/ilustracion-documentos-1440.webp":"6cc62c85f0b488db","img/ilustracion-documentos-720.webp":"0be3ace57caede25","img/ilustracion-error-360.webp":"1a8dd10720d24e76","img/ilustracion-error-720.webp":"c5ceb46071670583","img/ilustracion-materias-360.webp":"9eafb4de4744e704","img/ilustracion-materias-720.webp":"e445e2dadae26d96","img/ilustracion-portada-1440.webp":"a71983718e59c34f","img/ilustracion-portada-720.webp":"8a203d8670ea277e","img/ilustracion-portada43-1440.webp":"33162a80ee170ca5","img/ilustracion-portada43-720.webp":"51c0eb991c29a3b3","img/ilustracion-publicaciones-1440.webp":"8a56fdef8ee722c6","img/ilustracion-publicaciones-720.webp":"25315f4b15d928bc","img/ilustracion-temario-1440.webp":"6033a93558867bc7","img/ilustracion-temario-720.webp":"635da2307aee6f8a","img/ilustracion-temario-banda-1440.webp":"aa9ef09cddb7aebd","img/ilustracion-temario-banda-720.webp":"e194a62414c05c2f","img/ilustracion-tests-480.webp":"ab519224415c1d95","img/ilustracion-tests-720.webp":"aca3566dd9001c55","img/ilustracion-tests-banda-1314.webp":"f1f76145fdd4cb71","img/ilustracion-tests-banda-720.webp":"e210a8d616a4a383","img/tarjeta-inicio.jpg":"9e3237b416237549","img/tarjeta-sobre-mi.jpg":"c2a1205f02d53e83","img/tarjeta-temario-01-ital.jpg":"82f993ff07fb0fe5","img/tarjeta-temario-01-seal.jpg":"e4d43a766acd1896","img/tarjeta-temario-01-sial.jpg":"d133d17281ff6f7d","img/tarjeta-temario-02-ital.jpg":"86d6dc5178018d99","img/tarjeta-temario-02-seal.jpg":"451b5ae3b35d85b7","img/tarjeta-temario-02-sial.jpg":"dec2e74c313d98d9","img/tarjeta-temario-03-ital.jpg":"70aef175a6265e61","img/tarjeta-temario-03-seal.jpg":"95c54c1866ed2184","img/tarjeta-temario-03-sial.jpg":"b06e6519c38c76ac","img/tarjeta-temario-04-ital.jpg":"80f90dcbba772629","img/tarjeta-temario-04-seal.jpg":"cfe0232644923ace","img/tarjeta-temario-04-sial.jpg":"ff52ca5c6fa7753c","img/tarjeta-temario.jpg":"2f1f64e57f2d17e2","img/tarjeta-tests-ital.jpg":"8a9e77058fe37370","img/tarjeta-tests-seal.jpg":"641960e5ded37e70","img/tarjeta-tests-sial.jpg":"04cc0967739adeac","img/tarjeta-tests.jpg":"606ccc21e8f4bb1d","img/web-retrato-240.webp":"2c7dacf8b01bf486","img/web-retrato-480.webp":"3ad01d9dbca8a0f1","index.html":"399e25daabd827c8","privacidad/index.html":"60385b7df08a4f34","publicaciones/2026-11-10-novedades/index.html":"ca14a3dba78a56d1","publicaciones/2026-11-17-doctrinal/index.html":"f7451018a6a53369","publicaciones/2026-12-01-supremo/index.html":"07eca616e0706700","publicaciones/2026-12-11-tribunal-cuentas/index.html":"14599d177e133fa9","publicaciones/2026-12-29-recopilatorio-2026/index.html":"351614f1ae615ff2","publicaciones/index.html":"b4c154cc2239e0bd","sin-conexion.html":"bde7b590213d3c9f","sobre-mi/index.html":"5caacd167487c839","temario/01-estado-y-poderes/index.html":"f0bc0ab5c47867bc","temario/01-estado-y-poderes/ital/index.html":"9e755114bf434043","temario/01-estado-y-poderes/seal/index.html":"42d0d044774dcaba","temario/01-estado-y-poderes/sial/index.html":"f274ffec23a62571","temario/01-estado-y-poderes/temario-01-estado-y-poderes-ital-2026-12-28.pdf":"4459b7cdb6d79da3","temario/01-estado-y-poderes/temario-01-estado-y-poderes-seal-2026-12-28.pdf":"c22d2721eb894c8e","temario/01-estado-y-poderes/temario-01-estado-y-poderes-sial-2026-12-28.pdf":"6b41d5f32e7f2440","temario/02-la-administracion-y-sus-marcos/index.html":"4b59eccc673f0fb3","temario/02-la-administracion-y-sus-marcos/ital/index.html":"861204a640d16db9","temario/02-la-administracion-y-sus-marcos/seal/index.html":"3c742b3611db59bc","temario/02-la-administracion-y-sus-marcos/sial/index.html":"ed5431e865d4dd2e","temario/02-la-administracion-y-sus-marcos/temario-02-la-administracion-y-sus-marcos-ital-2026-12-28.pdf":"3b9c4ecba3b7e460","temario/02-la-administracion-y-sus-marcos/temario-02-la-administracion-y-sus-marcos-seal-2026-12-28.pdf":"85ce9028f058763c","temario/02-la-administracion-y-sus-marcos/temario-02-la-administracion-y-sus-marcos-sial-2026-12-28.pdf":"ed5dc18c7965d519","temario/03-el-acto-y-el-procedimiento/index.html":"a1a6296d6d98eb4c","temario/03-el-acto-y-el-procedimiento/ital/index.html":"88397e448680c51a","temario/03-el-acto-y-el-procedimiento/seal/index.html":"4353b6a04d941ed7","temario/03-el-acto-y-el-procedimiento/sial/index.html":"ab70fed6d4384ae8","temario/03-el-acto-y-el-procedimiento/temario-03-el-acto-y-el-procedimiento-ital-2026-12-28.pdf":"333fe558e8e03549","temario/03-el-acto-y-el-procedimiento/temario-03-el-acto-y-el-procedimiento-seal-2026-12-28.pdf":"d74426468218ae12","temario/03-el-acto-y-el-procedimiento/temario-03-el-acto-y-el-procedimiento-sial-2026-12-28.pdf":"fd49abacc26c76f1","temario/04-contratacion-actividad-patrimonio-y-hacienda/index.html":"f86dabc22fe37753","temario/04-contratacion-actividad-patrimonio-y-hacienda/ital/index.html":"3ef4c6865586f77b","temario/04-contratacion-actividad-patrimonio-y-hacienda/seal/index.html":"dde6063e67600e70","temario/04-contratacion-actividad-patrimonio-y-hacienda/sial/index.html":"7033609a16b5103f","temario/04-contratacion-actividad-patrimonio-y-hacienda/temario-04-contratacion-actividad-patrimonio-y-hacienda-ital-2026-12-29.pdf":"fdac59cbd5f94a64","temario/04-contratacion-actividad-patrimonio-y-hacienda/temario-04-contratacion-actividad-patrimonio-y-hacienda-seal-2026-12-29.pdf":"e09ad845c40cef06","temario/04-contratacion-actividad-patrimonio-y-hacienda/temario-04-contratacion-actividad-patrimonio-y-hacienda-sial-2026-12-29.pdf":"00ebf8bac3c1aac6","temario/index.html":"6155664451df4cfd","temas/index.html":"f9a3515f5ac91e1a","tests/datos/ital-especial.json":"94c0756fbca3bbd7","tests/datos/ital-general.json":"94094666d8c93a51","tests/datos/ital-simulacros.json":"1e5260a78e48fe84","tests/datos/seal-especial.json":"f7a5fdf5c5fcebcd","tests/datos/seal-general.json":"f03c042648ebf3f7","tests/datos/seal-simulacros.json":"f75510ac21721fd8","tests/datos/sial-especial.json":"22ec9a63bfd7ec0b","tests/datos/sial-general.json":"5b8530ab283cf88d","tests/datos/sial-simulacros.json":"64f83aa11e7021e2","tests/importar/index.html":"e3ddbe08e5682372","tests/importar.js":"50ab2a43b1b6a1da","tests/index.html":"fd588de6ecd02a95","tests/indice.js":"bb26fa3200dbdba4","tests/ital/index.html":"04bdd1368aab6ed3","tests/pdf/test-ital-parte-especial-2026-12-05.pdf":"608599b1d5885d78","tests/pdf/test-ital-parte-general-2026-12-05.pdf":"cb512a17858c513b","tests/pdf/test-ital-simulacros-2026-12-05.pdf":"1da6154de64137f2","tests/pdf/test-seal-parte-general-2026-12-05.pdf":"201c03b939926425","tests/pdf/test-seal-simulacros-2026-12-05.pdf":"83e02309d955a257","tests/pdf/test-sial-parte-especial-2026-12-05.pdf":"393fd87e3fdfe090","tests/pdf/test-sial-parte-general-2026-12-05.pdf":"ff2708aefed384c1","tests/pdf/test-sial-simulacros-2026-12-05.pdf":"75bc64c53b274542","tests/practica/index.html":"31956316f71ca545","tests/practica.js":"ee205ad840a0b96a","tests/progreso.js":"79987cbc38eb5028","tests/qr.js":"aaf56a38a1937e90","tests/seal/index.html":"be0e18c948348b81","tests/sial/index.html":"ea7fd844b4f3cff0","tests/tests.css":"5419e1eb0a49c9b9"};

const CACHE = 'intervencionlocal';
const NUEVA = CACHE + '-nueva';   // lo básico de una versión nueva, aparte, hasta que ha llegado entero
const ESPERA_RED = 8000;          // ms que se espera a la web antes de dar la copia guardada, si la hay
const RAIZ = new URL('./', self.location.href).href;
const SIN_CONEXION = RAIZ + 'sin-conexion.html';
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
// Las páginas que se han dado de la copia (el resultingClientId de su navegación): lo que pidan después y tenga copia
// sale de la copia en el acto. Solo las últimas (DE_LA_COPIA_MAX), y solo mientras vive este service worker.
const DE_LA_COPIA = new Set();
const DE_LA_COPIA_MAX = 50;

/* La dirección con la que se guarda: sin consulta ni fragmento (la página de práctica es la misma con cualquier
   tema). */
function clave(url) {
  const u = new URL(url);
  u.search = '';
  u.hash = '';
  return u.href;
}

/* El fichero de la web que corresponde a una dirección, como en HUELLAS («tests/» es «tests/index.html»). */
function fichero(url) {
  const k = clave(url);
  if (k.indexOf(RAIZ) !== 0) { return null; }
  let ruta;
  try { ruta = decodeURIComponent(k.slice(RAIZ.length)); } catch (e) { return null; }
  return (ruta === '' || ruta.endsWith('/')) ? ruta + 'index.html' : ruta;
}

/* Si el fichero es de la web publicada (y no una propiedad heredada de cualquier objeto). */
function enLaWeb(f) {
  return f !== null && Object.prototype.hasOwnProperty.call(HUELLAS, f);
}

/* La edición vigente de un fichero que lleva su fecha en el nombre (temario-01-…-ital-2026-12-07.pdf): el de la web
   con el mismo nombre y otra fecha, la más reciente. Si no hay ninguno, null. */
function sucesor(f) {
  const m = /^(.*-)\d{4}-\d{2}-\d{2}(\.[A-Za-z0-9]+)$/.exec(f);
  if (!m) { return null; }
  const otros = Object.keys(HUELLAS).filter(function (g) {
    return g !== f && g.indexOf(m[1]) === 0 && g.endsWith(m[2]) &&
      /^\d{4}-\d{2}-\d{2}$/.test(g.slice(m[1].length, g.length - m[2].length));
  });
  return otros.length ? otros.sort().pop() : null;
}

/* Lo retirado de la web: ya no está en ella y no tiene edición vigente que lo sustituya. Lo que sí la tiene no se
   quita sin más: la renovación lo cambia por la edición vigente, y si esa descarga falla, se queda hasta la próxima. */
function retirada(f) {
  return f !== null && !enLaWeb(f) && !sucesor(f);
}

/* Una dirección que lleva la fecha al final del nombre (…/temario-01-…-ital-2026-12-14.pdf), partida en lo de antes
   de la fecha, la fecha y la extensión; si no la lleva, null. */
function conFecha(url) {
  return /^(.*-)(\d{4}-\d{2}-\d{2})(\.[A-Za-z0-9]+)$/.exec(clave(url));
}

/* Las otras ediciones guardadas de un PDF: las de la copia con la misma dirección y otra fecha en el nombre (las de
   su bloque y su subescala, nunca las de otro PDF), separadas en anteriores y posteriores a la suya. */
async function otrasEdiciones(cache, url) {
  const m = conFecha(url), out = { anteriores: [], posteriores: [] };
  if (!m || !/^\.pdf$/i.test(m[3])) { return out; }
  for (const req of await cache.keys()) {
    const o = conFecha(req.url);
    if (o && o[1] === m[1] && o[3] === m[3] && o[2] !== m[2]) { (o[2] < m[2] ? out.anteriores : out.posteriores).push(req.url); }
  }
  return out;
}

function hex(buf) {
  return Array.from(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
}

/* Guarda una respuesta con la fecha en que se guarda y su huella (la misma que calcula el generador). */
async function guarda(cache, url, res) {
  const cuerpo = await res.arrayBuffer();
  const huella = hex(await crypto.subtle.digest('SHA-256', cuerpo)).slice(0, 16);
  const cab = new Headers({
    'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream',
    'X-Guardado': new Date().toISOString(),
    'X-Huella': huella
  });
  await cache.put(clave(url), new Response(cuerpo, { status: 200, headers: cab }));
}

async function trae(url) {
  const res = await fetch(url, { cache: 'no-cache', credentials: 'same-origin' });
  if (!res.ok || res.type !== 'basic' || res.redirected) { throw new Error('respuesta no guardable'); }
  return res;
}

/* Pone al día una copia: si ya está en «cache» y es la del contenido actual, no se pide nada; si no, se pide y se
   guarda en «destino» (por omisión, la misma caché). */
async function alDia(cache, url, obligatorio, destino) {
  const vieja = await cache.match(clave(url));
  const f = fichero(url);
  if (vieja && enLaWeb(f) && vieja.headers.get('X-Huella') === HUELLAS[f]) { return; }
  try {
    await guarda(destino || cache, url, await trae(url));
  } catch (e) {
    if (obligatorio) { throw e; }
  }
}

/* Con la versión nueva ya instalándose (lo que exige red): lo guardado que ha cambiado en la web se cambia por lo
   nuevo; lo que ya no está en la web se cambia por su edición vigente, si la tiene, o se quita. Primero, lo barato:
   se quita lo retirado que no tiene edición vigente, sin pedir nada; así no espera a las descargas, que pueden no
   caber en el medio minuto de la instalación. Después, las descargas. Si una petición falla, eso se queda como
   estaba. */
async function renueva(cache) {
  const guardadas = await cache.keys();
  for (const req of guardadas) {
    if (retirada(fichero(req.url))) { await cache.delete(req); }
  }
  for (const req of guardadas) {
    const f = fichero(req.url);
    if (f === null || retirada(f)) { continue; }
    if (enLaWeb(f)) { await alDia(cache, req.url, false); continue; }
    const g = sucesor(f);
    try { await guarda(cache, RAIZ + g, await trae(RAIZ + g)); } catch (e) { continue; }
    await cache.delete(req);
  }
}

function espera(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

/* La caché de la copia, si existe; si no, null. Lo que contesta a las páginas la usa en vez de caches.open, que la
   crearía: si el lector ha dejado de usar la web sin conexión, sus cachés se han borrado y no vuelven. */
async function laCopia() {
  return (await caches.has(CACHE)) ? caches.open(CACHE) : null;
}

/* Una página que se ha dado de la copia: lo que pida después, de la copia en el acto. */
function deLaCopia(ev, res) {
  if (res && res.type !== 'error' && ev.request.mode === 'navigate' && ev.resultingClientId) {
    DE_LA_COPIA.add(ev.resultingClientId);
    if (DE_LA_COPIA.size > DE_LA_COPIA_MAX) { DE_LA_COPIA.delete(DE_LA_COPIA.values().next().value); }
  }
  return res;
}

self.addEventListener('install', function (ev) {
  ev.waitUntil((async function () {
    const cache = await caches.open(CACHE);
    // Lo básico que haya cambiado se guarda primero aparte: si algo no llega, la versión nueva no se instala y la
    // copia sigue entera como estaba, sin mezclar dos versiones. La caché aparte se borra al acabar, haya llegado
    // todo o no, para que no ocupe sitio.
    await caches.delete(NUEVA);
    try {
      const nueva = await caches.open(NUEVA);
      await Promise.all(BASICO.map(function (r) { return alDia(cache, RAIZ + r, true, nueva); }));
      for (const req of await nueva.keys()) { await cache.put(req, await nueva.match(req)); }
    } finally {
      await caches.delete(NUEVA);
    }
    // Las páginas que ya están abiertas, para que la primera también quede guardada.
    const abiertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    await Promise.all(abiertas.map(function (c) { return fichero(c.url) ? alDia(cache, c.url, false) : null; }));
    // Lo que se guardó antes y ha cambiado: como mucho medio minuto aquí; lo que falte, al abrirlo con conexión
    // (lo que ha cambiado se guarda de nuevo; la edición nueva de un PDF guardado, en lugar de la vieja; lo retirado,
    // que la web da por no encontrado, se quita).
    await Promise.race([renueva(cache), espera(30000)]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function (ev) {
  const req = ev.request;
  if (req.method !== 'GET' || req.headers.has('range') || fichero(req.url) === null) { return; }
  if (fichero(req.url) === 'sw.js') { return; }
  ev.respondWith(responde(ev));
});

async function responde(ev) {
  const req = ev.request;
  const pagina = req.mode === 'navigate';
  // Las páginas, los datos de los tests y los PDF se piden siempre a la web, aunque el navegador tenga uno reciente
  // (si no ha cambiado, la web contesta que sigue igual, sin mandarlo otra vez): así no se ve una copia vieja
  // pudiendo traer la nueva, y una corrección llega en cuanto hay red. La excepción, abajo: si la web tarda más de
  // ESPERA_RED o contesta con un error suyo (5xx), se da la copia guardada, si la hay, y la página lo dice.
  const fresca = pagina || /\.(json|pdf)$/i.test(new URL(req.url).pathname);
  let guardando = null;
  const pedido = fetch(fresca ? new Request(req, { cache: 'no-cache' }) : req).then(function (res) {
    if (res.type === 'basic' && !res.redirected) {
      if (res.ok) {
        guardando = apunta(res.clone(), req.url);
      } else if ((res.status === 404 || res.status === 410) && retirada(fichero(req.url))) {
        // Lo que la web ya no tiene (ni está en la versión publicada ni tiene edición vigente): fuera también de la
        // copia, para que no se siga leyendo sin conexión aunque la renovación no haya llegado a quitarlo. Una
        // edición vieja con sucesora se queda: la cambia la renovación (si se quitara aquí, la nueva no llegaría).
        guardando = olvida(req.url);
      }
    }
    return res;
  });
  // Lo que llegue de la red se guarda aunque, mientras, se haya servido la copia.
  ev.waitUntil(pedido.then(function () { return guardando; }, function () { return null; }));
  // Lo que pide una página que se ha dado de la copia: si tiene copia, ya, sin esperar a la web (que se ha pedido
  // igual, arriba, y lo que llegue se guarda). Si no la tiene, como todo lo demás. Lo que la página pide expresamente a
  // la web (no-cache, reload, no-store: así piden los botones de guardar, que rechazan la copia) no: va a la web.
  const aLaWeb = req.cache === 'no-cache' || req.cache === 'reload' || req.cache === 'no-store';
  if (!pagina && !aLaWeb && ev.clientId && DE_LA_COPIA.has(ev.clientId)) {
    const guardada = await guardadaDe(req, false, '');
    if (guardada) { return guardada; }
  }
  // Todo lo que se pide (la página, su hoja de estilos, sus scripts, las preguntas, un PDF guardado) igual: si la web
  // tarda o da un 5xx y hay copia, la copia; así la copia de una página se ve con su estilo y con el aviso.
  let res;
  try {
    res = await Promise.race([pedido, espera(ESPERA_RED)]);
  } catch (sinRed) {
    return deLaCopia(ev, await copia(req, pagina));
  }
  if (res === undefined) {
    // La web tarda: si está guardado, la copia (una página, marcada, lo dice); si no, se sigue esperando a la red.
    const guardada = await guardadaDe(req, pagina, 'web');
    if (guardada) { return deLaCopia(ev, guardada); }
    try { return await pedido; } catch (sinRed) { return deLaCopia(ev, await copia(req, pagina)); }
  }
  if (res.status >= 500) {
    // La web contesta con un error suyo: mejor la copia, si la hay, que el error.
    const guardada = await guardadaDe(req, pagina, 'web');
    if (guardada) { return deLaCopia(ev, guardada); }
  }
  return res;
}

/* Quita de la copia lo que la web ya no tiene. */
async function olvida(url) {
  try {
    const cache = await laCopia();
    if (cache) { await cache.delete(clave(url)); }
  } catch (e) {
    // Si no se puede, se queda como estaba: la renovación lo quitará.
  }
}

/* Lo que llega con conexión se guarda. Un PDF, solo si el lector lo guardó con su botón: ese mismo, o una edición
   anterior suya, que entonces se cambia por la que llega (la vieja se quita después de guardar la nueva, y si la
   nueva no se puede guardar, la vieja se queda). Nunca una edición anterior en lugar de una posterior ya guardada. */
async function apunta(res, url) {
  try {
    const cache = await laCopia();
    if (!cache) { return; }
    let viejas = [];
    if (/\.pdf$/i.test(new URL(url).pathname)) {
      const otras = await otrasEdiciones(cache, url);
      if (!(await cache.match(clave(url))) && (!otras.anteriores.length || otras.posteriores.length)) { return; }
      viejas = otras.anteriores;
    }
    await guarda(cache, url, res);
    for (const v of viejas) { await cache.delete(v); }
  } catch (e) {
    // Sin sitio para guardar: la página ya se ha servido, y la copia se queda como estaba.
  }
}

/* La copia guardada de lo que se pide, o null. Si es una página, con la marca de copia (y el motivo, si no es la
   falta de conexión). */
async function guardadaDe(req, pagina, motivo) {
  const cache = await laCopia();
  if (!cache) { return null; }
  const k = clave(req.url);
  const ruta = new URL(k).pathname;
  let res = await cache.match(k);
  if (!res && pagina && /\/index\.html$/.test(ruta)) { res = await cache.match(k.replace(/index\.html$/, '')); }
  if (!res && pagina && !/(\/|\.[A-Za-z0-9]+)$/.test(ruta)) { res = await cache.match(k + '/'); }
  if (!res) {
    // La misma ilustración, guardada en otro tamaño.
    const m = /^(.*-)(\d+)(\.webp)$/.exec(k);
    if (m) {
      for (const w of ['720', '480', '1080', '1440', '240']) {
        if (w !== m[2] && (res = await cache.match(m[1] + w + m[3]))) { break; }
      }
    }
  }
  if (!res) { return null; }
  return pagina && (res.headers.get('Content-Type') || '').indexOf('text/html') === 0 ? marca(res, motivo) : res;
}

/* Sin conexión: la copia guardada; si no está y es un PDF, otra edición suya guardada (la que guardó el lector, hasta
   que llegue la nueva); si no, y es una página, la página «sin conexión»; si no, un fallo. */
async function copia(req, pagina) {
  const res = (await guardadaDe(req, pagina, '')) || (await otraEdicion(req));
  if (res) { return res; }
  const cache = pagina ? await laCopia() : null;
  if (cache) {
    const aviso = await cache.match(SIN_CONEXION);
    if (aviso) { return aviso; }
  }
  return Response.error();
}

/* Otra edición guardada del PDF que se pide, o null: de las de su mismo nombre con otra fecha, la más reciente. Puede
   llevar algo que la nueva corrige: es la que guardó el lector, y solo se da sin conexión. */
async function otraEdicion(req) {
  const cache = await laCopia();
  if (!cache) { return null; }
  const otras = await otrasEdiciones(cache, req.url);
  const todas = otras.anteriores.concat(otras.posteriores).sort();
  return todas.length ? ((await cache.match(todas[todas.length - 1])) || null) : null;
}

/* La página guardada, con la fecha de la copia en <html data-copia="…"> para que el script común lo diga, y, si la
   copia se da porque la web no contesta (y no por falta de conexión), data-copia-motivo="web". La fecha es la que se
   apuntó al guardarla, y solo se pone si tiene la forma de una fecha. */
async function marca(res, motivo) {
  const fecha = res.headers.get('X-Guardado') || '';
  const texto = await res.text();
  const marcado = texto.replace('<html lang="es">', '<html lang="es" data-copia="' + (ISO.test(fecha) ? fecha : '') + '"' +
    (motivo === 'web' ? ' data-copia-motivo="web"' : '') + '>');
  return new Response(marcado, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
