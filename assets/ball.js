/* A football in flat colours: 12 dark pieces and the seams between them, turned in space and laid out on a round of 50. One hard shade, like every solid here.
   tools/build.mjs draws it once into the page; assets/site.js turns it as it rolls along the line. */
(function () {
  'use strict';
  var SKP = window.SKP = window.SKP || {}, R = 50, G = (1 + Math.sqrt(5)) / 2, V = [], N = Math.hypot(1, G), i, j;
  [[0, 1, G], [1, G, 0], [G, 0, 1]].forEach(function (p) { [1, -1].forEach(function (a) { [1, -1].forEach(function (b) { var s = [a, b], k = 0; V.push(p.map(function (v) { return v ? v * s[k++] / N : 0; })); }); }); });
  var dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }, cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
  var unit = function (a) { var l = Math.sqrt(dot(a, a)); return [a[0] / l, a[1] / l, a[2] / l]; }, way = function (a, b, t) { return unit([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); };
  /* round every corner of the 20 sided body one dark piece; along the middle third of every edge one seam */
  var near = V.map(function (a) { return V.filter(function (b) { return b !== a && dot(a, b) > .4; }); }), dark = [], seams = [];
  V.forEach(function (a, n) {
    var u = unit(cross(a, near[n][0])), w = cross(a, u), P = near[n].map(function (b) { return { p: way(a, b, .345), t: Math.atan2(dot(b, w), dot(b, u)) }; }).sort(function (x, y) { return x.t - y.t; }).map(function (x) { return x.p; }), out = [];
    P.forEach(function (p, k) { var q = P[(k + 1) % 5]; for (j = 0; j < 4; j++) out.push(way(p, q, j / 4)); }); dark.push(out);
    near[n].forEach(function (b) { if (V.indexOf(b) > n) { var s = []; for (j = 0; j <= 6; j++) s.push(way(a, b, .345 + .31 * j / 6)); seams.push(s); } });
  });
  /* a turn about an axis that leans a little, so the pieces also travel round the side */
  function turner(t) {
    var a = unit([.24, .34, 1]), c = Math.cos(t), s = Math.sin(t), d = 1 - c, x = a[0], y = a[1], z = a[2], M = [c + x * x * d, x * y * d - z * s, x * z * d + y * s, y * x * d + z * s, c + y * y * d, y * z * d - x * s, z * x * d - y * s, z * y * d + x * s, c + z * z * d];
    return function (p) { return [M[0] * p[0] + M[1] * p[1] + M[2] * p[2], M[3] * p[0] + M[4] * p[1] + M[5] * p[2], M[6] * p[0] + M[7] * p[1] + M[8] * p[2]]; };
  }
  var f = function (v) { return Math.round(v * 10) / 10; };
  function paths(t) {
    var go = turner(t), a = '', b = '';
    dark.forEach(function (P) {
      var Q = P.map(go); if (!Q.some(function (q) { return q[2] > 0; })) return;
      a += Q.map(function (q, k) { var l = q[2] < 0 ? 1 / Math.max(.001, Math.hypot(q[0], q[1])) : 1; return (k ? 'L' : 'M') + f(q[0] * l * R) + ' ' + f(q[1] * l * R); }).join('') + 'Z';
    });
    seams.forEach(function (S) { var on = false; S.map(go).forEach(function (q) { if (q[2] > -.03) { b += (on ? 'L' : 'M') + f(q[0] * R) + ' ' + f(q[1] * R); on = true; } else on = false; }); });
    return [a, b];
  }
  var REST = .62;
  SKP.ball = {
    svg: function () { var p = paths(REST); return '<svg viewBox="-54 -54 108 108"><circle r="50" fill="#FFF"/><path class="b-seam" d="' + p[1] + '" fill="none" stroke="#8E8E99" stroke-width="2.4" stroke-linecap="round"/><path class="b-dark" d="' + p[0] + '" fill="#131317"/><path d="M-39.3 30.9A50 50 0 0 0 39.3 -30.9A50 24 -38.2 0 1 -39.3 30.9Z" fill="#131317" fill-opacity=".24"/><circle r="50" fill="none" stroke="#131317" stroke-width="5"/></svg>'; },
    turn: function (svg, t) { var p = paths(REST + t); svg.querySelector('.b-dark').setAttribute('d', p[0]); svg.querySelector('.b-seam').setAttribute('d', p[1]); }
  };
})();
