/* Codificador de códigos QR (norma ISO/IEC 18004), escrito para esta web: modo byte, los cuatro niveles de
   corrección de errores (Reed-Solomon sobre GF(256)), versiones 1 a 40 y la máscara de menor penalización
   según las cuatro reglas de la norma. No usa nada de fuera ni habla con la red.

   ILQR.codifica(bytes, nivel, versionMaxima) -> {version, tam, oscuro(x, y)} o null si no cabe.
   ILQR.lienzo(qr, margen, ladoCss, etiqueta) -> un <canvas> con el código, pintado píxel a píxel. */
(function (raiz) {
  'use strict';

  /* Por nivel (L, M, Q, H) y versión (índice 1 a 40): bytes de corrección por bloque y número de bloques. */
  var CORRECCION = {
    L: [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    M: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    Q: [0, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    H: [0, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
  };
  var BLOQUES = {
    L: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    M: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    Q: [0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    H: [0, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
  };
  /* Bits del nivel en la información de formato. */
  var NIVEL_BITS = { L: 1, M: 0, Q: 3, H: 2 };

  /* Módulos disponibles para datos y corrección en una versión: todo menos los patrones de función. */
  function modulosDeDatos(v) {
    var r = (16 * v + 128) * v + 64;
    if (v >= 2) {
      var n = Math.floor(v / 7) + 2;
      r -= (25 * n - 10) * n - 55;
      if (v >= 7) { r -= 36; }
    }
    return r;
  }

  function bytesDeDatos(v, nivel) {
    return Math.floor(modulosDeDatos(v) / 8) - CORRECCION[nivel][v] * BLOQUES[nivel][v];
  }

  /* Capacidad en modo byte: 4 bits de modo, 8 o 16 de longitud. */
  function capacidad(v, nivel) {
    return Math.floor((bytesDeDatos(v, nivel) * 8 - 4 - (v < 10 ? 8 : 16)) / 8);
  }

  /* ---------- Reed-Solomon sobre GF(2^8), polinomio 0x11D ---------- */

  function multiplica(x, y) {
    var z = 0, i;
    for (i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }

  function divisor(grado) {
    var r = [], i, j, raizG = 1;
    for (i = 0; i < grado; i++) { r.push(0); }
    r[grado - 1] = 1;
    for (i = 0; i < grado; i++) {
      for (j = 0; j < grado; j++) {
        r[j] = multiplica(r[j], raizG);
        if (j + 1 < grado) { r[j] ^= r[j + 1]; }
      }
      raizG = multiplica(raizG, 0x02);
    }
    return r;
  }

  function resto(datos, div) {
    var r = div.map(function () { return 0; });
    datos.forEach(function (b) {
      var f = b ^ r.shift();
      r.push(0);
      div.forEach(function (c, i) { r[i] ^= multiplica(c, f); });
    });
    return r;
  }

  /* ---------- la matriz ---------- */

  function Matriz(v) {
    this.v = v;
    this.tam = 17 + 4 * v;
    this.m = [];
    this.f = [];
    for (var y = 0; y < this.tam; y++) {
      this.m.push(new Array(this.tam).fill(false));
      this.f.push(new Array(this.tam).fill(false));
    }
  }

  Matriz.prototype.pon = function (x, y, oscuro) { this.m[y][x] = oscuro; this.f[y][x] = true; };

  Matriz.prototype.buscador = function (cx, cy) {
    for (var dy = -4; dy <= 4; dy++) {
      for (var dx = -4; dx <= 4; dx++) {
        var d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
        if (x >= 0 && x < this.tam && y >= 0 && y < this.tam) { this.pon(x, y, d !== 2 && d !== 4); }
      }
    }
  };

  Matriz.prototype.alineacion = function (cx, cy) {
    for (var dy = -2; dy <= 2; dy++) {
      for (var dx = -2; dx <= 2; dx++) { this.pon(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
    }
  };

  function posicionesAlineacion(v) {
    if (v === 1) { return []; }
    var n = Math.floor(v / 7) + 2, paso = Math.floor((v * 8 + n * 3 + 5) / (n * 4 - 4)) * 2, r = [6], p;
    for (p = 17 + 4 * v - 7; r.length < n; p -= paso) { r.splice(1, 0, p); }
    return r;
  }

  Matriz.prototype.formato = function (nivel, mascara) {
    var datos = (NIVEL_BITS[nivel] << 3) | mascara, r = datos, i, t = this.tam;
    for (i = 0; i < 10; i++) { r = (r << 1) ^ ((r >>> 9) * 0x537); }
    var bits = ((datos << 10) | r) ^ 0x5412;
    function bit(k) { return ((bits >>> k) & 1) !== 0; }
    for (i = 0; i <= 5; i++) { this.pon(8, i, bit(i)); }
    this.pon(8, 7, bit(6));
    this.pon(8, 8, bit(7));
    this.pon(7, 8, bit(8));
    for (i = 9; i < 15; i++) { this.pon(14 - i, 8, bit(i)); }
    for (i = 0; i < 8; i++) { this.pon(t - 1 - i, 8, bit(i)); }
    for (i = 8; i < 15; i++) { this.pon(8, t - 15 + i, bit(i)); }
    this.pon(8, t - 8, true);
  };

  Matriz.prototype.version = function () {
    if (this.v < 7) { return; }
    var r = this.v, i;
    for (i = 0; i < 12; i++) { r = (r << 1) ^ ((r >>> 11) * 0x1F25); }
    var bits = (this.v << 12) | r;
    for (i = 0; i < 18; i++) {
      var b = ((bits >>> i) & 1) !== 0, a = this.tam - 11 + (i % 3), c = Math.floor(i / 3);
      this.pon(a, c, b);
      this.pon(c, a, b);
    }
  };

  Matriz.prototype.funciones = function (nivel) {
    var t = this.tam, i, j, al = posicionesAlineacion(this.v), n = al.length;
    for (i = 0; i < t; i++) { this.pon(6, i, i % 2 === 0); this.pon(i, 6, i % 2 === 0); }
    this.buscador(3, 3);
    this.buscador(t - 4, 3);
    this.buscador(3, t - 4);
    for (i = 0; i < n; i++) {
      for (j = 0; j < n; j++) {
        if (!((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0))) { this.alineacion(al[i], al[j]); }
      }
    }
    this.formato(nivel, 0);
    this.version();
  };

  Matriz.prototype.colocaDatos = function (cw) {
    var t = this.tam, i = 0, der, ver, j, x, y, sube;
    for (der = t - 1; der >= 1; der -= 2) {
      if (der === 6) { der = 5; }
      for (ver = 0; ver < t; ver++) {
        for (j = 0; j < 2; j++) {
          x = der - j;
          sube = ((der + 1) & 2) === 0;
          y = sube ? t - 1 - ver : ver;
          if (!this.f[y][x] && i < cw.length * 8) {
            this.m[y][x] = ((cw[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0;
            i++;
          }
        }
      }
    }
  };

  function enMascara(k, x, y) {
    switch (k) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return (x * y) % 2 + (x * y) % 3 === 0;
      case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
      default: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
    }
  }

  Matriz.prototype.aplicaMascara = function (k) {
    for (var y = 0; y < this.tam; y++) {
      for (var x = 0; x < this.tam; x++) {
        if (!this.f[y][x] && enMascara(k, x, y)) { this.m[y][x] = !this.m[y][x]; }
      }
    }
  };

  /* Penalización de la norma: tramos de 5 o más iguales (N1 = 3), bloques de 2 × 2 (N2 = 3), patrones
     parecidos al del buscador, 1:1:3:1:1 con 4 claros a un lado (N3 = 40), y desequilibrio entre oscuros y
     claros (N4 = 10 por cada 5 % de desviación del 50 %). */
  var PATRON_A = [true, false, true, true, true, false, true, false, false, false, false];
  var PATRON_B = [false, false, false, false, true, false, true, true, true, false, true];

  Matriz.prototype.penalizacion = function () {
    var t = this.tam, m = this.m, p = 0, x, y, k, oscuros = 0;
    function linea(get) {
      var r = 0, tramo = 1, i, j, a, b;
      for (i = 1; i < t; i++) {
        if (get(i) === get(i - 1)) { tramo++; } else { if (tramo >= 5) { r += 3 + tramo - 5; } tramo = 1; }
      }
      if (tramo >= 5) { r += 3 + tramo - 5; }
      for (i = 0; i + 11 <= t; i++) {
        a = true; b = true;
        for (j = 0; j < 11; j++) {
          if (get(i + j) !== PATRON_A[j]) { a = false; }
          if (get(i + j) !== PATRON_B[j]) { b = false; }
        }
        if (a) { r += 40; }
        if (b) { r += 40; }
      }
      return r;
    }
    for (y = 0; y < t; y++) { p += linea(function (i) { return m[y][i]; }); }
    for (x = 0; x < t; x++) { p += linea(function (i) { return m[i][x]; }); }
    for (y = 0; y < t - 1; y++) {
      for (x = 0; x < t - 1; x++) {
        k = m[y][x];
        if (k === m[y][x + 1] && k === m[y + 1][x] && k === m[y + 1][x + 1]) { p += 3; }
      }
    }
    for (y = 0; y < t; y++) { for (x = 0; x < t; x++) { if (m[y][x]) { oscuros++; } } }
    var total = t * t;
    p += (Math.ceil(Math.abs(oscuros * 20 - total * 10) / total) - 1) * 10;
    return p;
  };

  /* ---------- de los bytes a los codewords ---------- */

  function codewords(bytes, v, nivel) {
    var bits = [], i;
    function pon(valor, n) { for (var k = n - 1; k >= 0; k--) { bits.push((valor >>> k) & 1); } }
    pon(4, 4);
    pon(bytes.length, v < 10 ? 8 : 16);
    for (i = 0; i < bytes.length; i++) { pon(bytes[i], 8); }
    var cap = bytesDeDatos(v, nivel) * 8;
    pon(0, Math.min(4, cap - bits.length));
    pon(0, (8 - bits.length % 8) % 8);
    var datos = [];
    for (i = 0; i < bits.length; i += 8) {
      var b = 0;
      for (var j = 0; j < 8; j++) { b = (b << 1) | bits[i + j]; }
      datos.push(b);
    }
    for (var relleno = 0xEC; datos.length < cap / 8; relleno ^= 0xEC ^ 0x11) { datos.push(relleno); }

    var nb = BLOQUES[nivel][v], ec = CORRECCION[nivel][v], brutos = Math.floor(modulosDeDatos(v) / 8);
    var cortos = nb - brutos % nb, largoCorto = Math.floor(brutos / nb), div = divisor(ec), bloques = [], pos = 0;
    for (i = 0; i < nb; i++) {
      var d = datos.slice(pos, pos + largoCorto - ec + (i < cortos ? 0 : 1));
      pos += d.length;
      var r = resto(d, div);
      if (i < cortos) { d.push(0); }
      bloques.push(d.concat(r));
    }
    var res = [];
    for (i = 0; i < bloques[0].length; i++) {
      for (var k = 0; k < bloques.length; k++) {
        if (i !== largoCorto - ec || k >= cortos) { res.push(bloques[k][i]); }
      }
    }
    return res;
  }

  function codifica(bytes, nivel, versionMaxima) {
    nivel = nivel || 'M';
    var max = Math.min(40, versionMaxima || 40), v;
    for (v = 1; v <= max; v++) { if (capacidad(v, nivel) >= bytes.length) { break; } }
    if (v > max) { return null; }
    var cw = codewords(bytes, v, nivel), mejor = null, mejorP = Infinity, k;
    for (k = 0; k < 8; k++) {
      var q = new Matriz(v);
      q.funciones(nivel);
      q.colocaDatos(cw);
      q.aplicaMascara(k);
      q.formato(nivel, k);
      var p = q.penalizacion();
      if (p < mejorP) { mejor = q; mejorP = p; mejor.mascara = k; }
    }
    var m = mejor.m;
    return {
      version: v, tam: mejor.tam, nivel: nivel, mascara: mejor.mascara,
      oscuro: function (x, y) { return x >= 0 && y >= 0 && x < mejor.tam && y < mejor.tam && m[y][x]; }
    };
  }

  /* Un <canvas> con el código: cada módulo, un cuadrado de píxeles enteros de la pantalla (sin suavizado), y
     el margen claro de la norma alrededor. ladoCss es el tamaño máximo con que se quiere ver. */
  function lienzo(qr, margen, ladoCss, etiqueta) {
    var lado = qr.tam + 2 * margen, ppp = Math.max(1, Math.min(4, raiz.devicePixelRatio || 1));
    var k = Math.max(2, Math.floor(ladoCss * ppp / lado)), x, y;
    var c = document.createElement('canvas');
    c.width = lado * k;
    c.height = lado * k;
    c.className = 't-qr';
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', etiqueta);
    c.textContent = etiqueta;
    var g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#000';
    for (y = 0; y < qr.tam; y++) {
      for (x = 0; x < qr.tam; x++) { if (qr.oscuro(x, y)) { g.fillRect((x + margen) * k, (y + margen) * k, k, k); } }
    }
    /* El tamaño en pantalla, en píxeles CSS, que da exactamente k píxeles de la pantalla por módulo. */
    c.style.width = (lado * k / ppp) + 'px';
    return c;
  }

  raiz.ILQR = { codifica: codifica, capacidad: capacidad, lienzo: lienzo };
}(typeof window !== 'undefined' ? window : globalThis));
