/* The drawing kit for the project films: solid shapes, flat colours, one hard light, one camera.
   A film is a pure function of time: SKP.film(name, { length, still, setup(k), draw(k, t, view) }).
   One WebGL picture is shared by every card; a card only draws while it is on the screen.
   Triangulation is Mapbox Earcut (ISC licence, copyright 2016 Mapbox), shortened. */
(function () {
  'use strict';
  var SKP = window.SKP = window.SKP || {};

  /* ---------- time and easing ---------- */
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var seg = function (t, a, b) { return clamp((t - a) / (b - a), 0, 1); };
  var ease = {
    in2: function (x) { return x * x; }, out2: function (x) { return 1 - (1 - x) * (1 - x); },
    in3: function (x) { return x * x * x; }, out3: function (x) { return 1 - Math.pow(1 - x, 3); },
    out5: function (x) { return 1 - Math.pow(1 - x, 5); }, in5: function (x) { return Math.pow(x, 5); },
    io3: function (x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; },
    io5: function (x) { return x < .5 ? 16 * Math.pow(x, 5) : 1 - Math.pow(-2 * x + 2, 5) / 2; },
    sine: function (x) { return .5 - .5 * Math.cos(Math.PI * x); },
    back: function (x, s) { s = s == null ? 1.4 : s; var y = x - 1; return 1 + y * y * ((s + 1) * y + s); }
  };
  /* A knock that rings out: 0 before the hit, then a fading wave. t in seconds since the hit. */
  var ring = function (t, freq, fade) { return t <= 0 ? 0 : Math.sin(t * freq * 6.2832) * Math.exp(-t * fade); };

  /* ---------- matrices, column major ---------- */
  function mul(a, b) {
    var o = new Float32Array(16), i, j;
    for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) o[i * 4 + j] = a[j] * b[i * 4] + a[4 + j] * b[i * 4 + 1] + a[8 + j] * b[i * 4 + 2] + a[12 + j] * b[i * 4 + 3];
    return o;
  }
  function persp(fov, asp, n, f) { var s = 1 / Math.tan(fov / 2), r = 1 / (n - f); return new Float32Array([s / asp, 0, 0, 0, 0, s, 0, 0, 0, 0, (f + n) * r, -1, 0, 0, 2 * f * n * r, 0]); }
  function ortho(w, h, n, f) { return new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); }
  var sub = function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; };
  var cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
  var dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; };
  var norm = function (a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  function look(eye, at, up) {
    var z = norm(sub(eye, at)), x = norm(cross(up, z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
  }
  /* A chain of moves: k.at(x,y,z).rz(a).s(b) */
  function T(m) { this.m = m || new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  T.prototype = {
    t: function (x, y, z) { var m = this.m, o = new Float32Array(m), i; for (i = 0; i < 4; i++) o[12 + i] = m[i] * x + m[4 + i] * y + m[8 + i] * (z || 0) + m[12 + i]; return new T(o); },
    s: function (x, y, z) { if (y == null) y = z = x; var m = this.m, o = new Float32Array(m), i; for (i = 0; i < 4; i++) { o[i] = m[i] * x; o[4 + i] = m[4 + i] * y; o[8 + i] = m[8 + i] * z; } return new T(o); },
    rx: function (a) { var c = Math.cos(a), s = Math.sin(a); return new T(mul(this.m, [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1])); },
    ry: function (a) { var c = Math.cos(a), s = Math.sin(a); return new T(mul(this.m, [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1])); },
    rz: function (a) { var c = Math.cos(a), s = Math.sin(a); return new T(mul(this.m, [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])); },
    x: function (o) { return new T(mul(this.m, o.m)); }
  };

  /* ---------- outlines ---------- */
  function box2(w, h, r, n) {
    var p = [], c = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 1], [-w / 2 + r, -h / 2 + r, 2], [w / 2 - r, -h / 2 + r, 3]], i, j, a;
    if (r <= 0) return [[w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2], [w / 2, -h / 2]];
    n = n || 10;
    for (i = 0; i < 4; i++) for (j = 0; j <= n; j++) { a = (c[i][2] + j / n) * Math.PI / 2; p.push([c[i][0] + Math.cos(a) * r, c[i][1] + Math.sin(a) * r]); }
    return p;
  }
  function ring2(r, n) { var p = [], i; for (i = 0; i < n; i++) p.push([Math.cos(i / n * 6.283185) * r, Math.sin(i / n * 6.283185) * r]); return p; }
  function area(p) { var a = 0, i, q; for (i = 0; i < p.length; i++) { q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; }
  function flat(d, scale, dx, dy, fine) {                                   /* path text to points */
    var out = [], cur = null, x = 0, y = 0, N = fine || 7, k = d.match(/[MLHVQCZ]|-?\d+/g), i = 0, c = '', num = function () { return +k[i++]; };
    var put = function (a, b) { cur.push([a * scale + dx, b * scale + dy]); x = a; y = b; };
    while (i < k.length) {
      if (/[A-Z]/.test(k[i])) c = k[i++];
      if (c === 'Z') { continue; }
      if (c === 'M') { cur = []; out.push(cur); put(num(), num()); c = 'L'; }
      else if (c === 'L') put(num(), num());
      else if (c === 'H') put(num(), y);
      else if (c === 'V') put(x, num());
      else if (c === 'Q') { var x0 = x, y0 = y, a = num(), b = num(), e = num(), f = num(), j, t, u; for (j = 1; j <= N; j++) { t = j / N; u = 1 - t; put(u * u * x0 + 2 * u * t * a + t * t * e, u * u * y0 + 2 * u * t * b + t * t * f); } }
    }
    return out.map(function (p) { var a = p[0], b = p[p.length - 1]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) p.pop(); return p; });
  }

  /* ---------- earcut (Mapbox, ISC), without the z-order index: our shapes are small ---------- */
  var ear = (function () {
    function Node(i, x, y) { this.i = i; this.x = x; this.y = y; this.prev = this.next = null; this.steiner = false; }
    var ins = function (i, x, y, last) { var p = new Node(i, x, y); if (!last) { p.prev = p; p.next = p; } else { p.next = last.next; p.prev = last; last.next.prev = p; last.next = p; } return p; };
    var del = function (p) { p.next.prev = p.prev; p.prev.next = p.next; };
    var ar = function (p, q, r) { return (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y); };
    var eq = function (a, b) { return a.x === b.x && a.y === b.y; };
    var inT = function (ax, ay, bx, by, cx, cy, px, py) { return (cx - px) * (ay - py) >= (ax - px) * (cy - py) && (ax - px) * (by - py) >= (bx - px) * (ay - py) && (bx - px) * (cy - py) >= (cx - px) * (by - py); };
    function list(p, cw, base) { var last = null, i; if (cw === (area(p) > 0)) for (i = 0; i < p.length; i++) last = ins(base + i, p[i][0], p[i][1], last); else for (i = p.length - 1; i >= 0; i--) last = ins(base + i, p[i][0], p[i][1], last); if (last && eq(last, last.next)) { del(last); last = last.next; } return last; }
    function filt(s, e) { if (!s) return s; if (!e) e = s; var p = s, again; do { again = false; if (!p.steiner && (eq(p, p.next) || ar(p.prev, p, p.next) === 0)) { del(p); p = e = p.prev; if (p === p.next) break; again = true; } else p = p.next; } while (again || p !== e); return e; }
    function isEar(e) { var a = e.prev, b = e, c = e.next, p; if (ar(a, b, c) >= 0) return false; p = c.next; while (p !== a) { if (inT(a.x, a.y, b.x, b.y, c.x, c.y, p.x, p.y) && ar(p.prev, p, p.next) >= 0) return false; p = p.next; } return true; }
    function clip(e, tri, pass) {
      if (!e) return; var stop = e, a, c;
      while (e.prev !== e.next) {
        a = e.prev; c = e.next;
        if (isEar(e)) { tri.push(a.i, e.i, c.i); del(e); e = c.next; stop = c.next; continue; }
        e = c;
        if (e === stop) { if (!pass) clip(filt(e), tri, 1); else if (pass === 1) clip(cure(filt(e), tri), tri, 2); else split(e, tri); break; }
      }
    }
    var sg = function (n) { return n > 0 ? 1 : n < 0 ? -1 : 0; };
    var on = function (p, q, r) { return q.x <= Math.max(p.x, r.x) && q.x >= Math.min(p.x, r.x) && q.y <= Math.max(p.y, r.y) && q.y >= Math.min(p.y, r.y); };
    function hit(p1, q1, p2, q2) { var a = sg(ar(p1, q1, p2)), b = sg(ar(p1, q1, q2)), c = sg(ar(p2, q2, p1)), d = sg(ar(p2, q2, q1)); return (a !== b && c !== d) || (a === 0 && on(p1, p2, q1)) || (b === 0 && on(p1, q2, q1)) || (c === 0 && on(p2, p1, q2)) || (d === 0 && on(p2, q1, q2)); }
    function cure(s, tri) { var p = s; do { var a = p.prev, b = p.next.next; if (!eq(a, b) && hit(a, p, p.next, b) && loc(a, b) && loc(b, a)) { tri.push(a.i, p.i, b.i); del(p); del(p.next); p = s = b; } p = p.next; } while (p !== s); return filt(p); }
    function loc(a, b) { return ar(a.prev, a, a.next) < 0 ? ar(a, b, a.next) >= 0 && ar(a, a.prev, b) >= 0 : ar(a, b, a.prev) < 0 || ar(a, a.next, b) < 0; }
    function mid(a, b) { var p = a, i = false, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; do { if ((p.y > y) !== (p.next.y > y) && p.next.y !== p.y && x < (p.next.x - p.x) * (y - p.y) / (p.next.y - p.y) + p.x) i = !i; p = p.next; } while (p !== a); return i; }
    function cuts(a, b) { var p = a; do { if (p.i !== a.i && p.next.i !== a.i && p.i !== b.i && p.next.i !== b.i && hit(p, p.next, a, b)) return true; p = p.next; } while (p !== a); return false; }
    function good(a, b) { return a.next.i !== b.i && a.prev.i !== b.i && !cuts(a, b) && ((loc(a, b) && loc(b, a) && mid(a, b) && (ar(a.prev, a, b.prev) || ar(a, b.prev, b))) || (eq(a, b) && ar(a.prev, a, a.next) > 0 && ar(b.prev, b, b.next) > 0)); }
    function halve(a, b) { var a2 = new Node(a.i, a.x, a.y), b2 = new Node(b.i, b.x, b.y), an = a.next, bp = b.prev; a.next = b; b.prev = a; a2.next = an; an.prev = a2; b2.next = a2; a2.prev = b2; bp.next = b2; b2.prev = bp; return b2; }
    function split(s, tri) { var a = s; do { var b = a.next.next; while (b !== a.prev) { if (a.i !== b.i && good(a, b)) { var c = halve(a, b); a = filt(a, a.next); c = filt(c, c.next); clip(a, tri, 0); clip(c, tri, 0); return; } b = b.next; } a = a.next; } while (a !== s); }
    function bridge(h, o) {
      var p = o, qx = -Infinity, m = null, x;
      do { if (h.y <= p.y && h.y >= p.next.y && p.next.y !== p.y) { x = p.x + (h.y - p.y) * (p.next.x - p.x) / (p.next.y - p.y); if (x <= h.x && x > qx) { qx = x; m = p.x < p.next.x ? p : p.next; if (x === h.x) return m; } } p = p.next; } while (p !== o);
      if (!m) return null;
      var stop = m, mx = m.x, my = m.y, tan = Infinity, t; p = m;
      do { if (h.x >= p.x && p.x >= mx && h.x !== p.x && inT(h.y < my ? h.x : qx, h.y, mx, my, h.y < my ? qx : h.x, h.y, p.x, p.y)) { t = Math.abs(h.y - p.y) / (h.x - p.x); if (loc(p, h) && (t < tan || (t === tan && (p.x > m.x || (p.x === m.x && ar(m.prev, m, p.prev) < 0 && ar(p.next, m, m.next) < 0))))) { m = p; tan = t; } } p = p.next; } while (p !== stop);
      return m;
    }
    return function (outer, holes) {
      var tri = [], o = list(outer, true, 0), base = outer.length, q = [];
      holes.forEach(function (h) { var l = list(h, false, base), p = l, left = l; if (l) { if (l === l.next) l.steiner = true; do { if (p.x < left.x || (p.x === left.x && p.y < left.y)) left = p; p = p.next; } while (p !== l); q.push(left); } base += h.length; });
      q.sort(function (a, b) { return a.x - b.x; });
      q.forEach(function (h) { var b = bridge(h, o); if (b) { var r = halve(b, h); filt(r, r.next); o = filt(b, b.next); } });
      clip(o, tri, 0); return tri;
    };
  })();

  /* ---------- solids ---------- */
  /* shapes: [{outer, holes}]. Face ids: 0 front, 1 side, 2 bevel, 3 back. */
  function solid(shapes, depth, bevel, uvBox) {
    var v = [], idx = [], n = 0, z1 = depth / 2, z0 = -depth / 2, b = bevel || 0;
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    shapes.forEach(function (s) { s.outer.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }); });
    if (uvBox) { x0 = uvBox[0]; y0 = uvBox[1]; x1 = uvBox[2]; y1 = uvBox[3]; }
    var put = function (x, y, z, nx, ny, nz, f) { v.push(x, y, z, nx, ny, nz, (x - x0) / (x1 - x0), (y - y0) / (y1 - y0), f); return n++; };
    shapes.forEach(function (s) {
      var outer = area(s.outer) > 0 ? s.outer : s.outer.slice().reverse();
      var holes = s.holes.map(function (h) { return area(h) < 0 ? h : h.slice().reverse(); });
      var rings = [outer].concat(holes), inner = rings.map(function (p) {
        if (!b) return p;
        return p.map(function (q, i) {
          var a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], l1 = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, l2 = Math.hypot(c[0] - q[0], c[1] - q[1]) || 1;
          var n1 = [(q[1] - a[1]) / l1, -(q[0] - a[0]) / l1], n2 = [(c[1] - q[1]) / l2, -(c[0] - q[0]) / l2], d = Math.max(.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
          return [q[0] - (n1[0] + n2[0]) / d * b, q[1] - (n1[1] + n2[1]) / d * b];
        });
      });
      var tri = ear(inner[0], inner.slice(1)), base = n;
      inner.forEach(function (p) { p.forEach(function (q) { put(q[0], q[1], z1, 0, 0, 1, 0); }); });
      for (var i = 0; i < tri.length; i += 3) idx.push(base + tri[i], base + tri[i + 1], base + tri[i + 2]);
      base = n; rings.forEach(function (p) { p.forEach(function (q) { put(q[0], q[1], z0, 0, 0, -1, 3); }); });
      tri = ear(rings[0], rings.slice(1));
      for (i = 0; i < tri.length; i += 3) idx.push(base + tri[i], base + tri[i + 2], base + tri[i + 1]);
      rings.forEach(function (p, r) {
        var q = inner[r];
        for (var i = 0; i < p.length; i++) {
          var j = (i + 1) % p.length, dx = p[j][0] - p[i][0], dy = p[j][1] - p[i][1], l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l, a;
          a = put(p[i][0], p[i][1], z0, nx, ny, 0, 1); put(p[j][0], p[j][1], z0, nx, ny, 0, 1); put(p[j][0], p[j][1], z1 - b, nx, ny, 0, 1); put(p[i][0], p[i][1], z1 - b, nx, ny, 0, 1);
          idx.push(a, a + 1, a + 2, a, a + 2, a + 3);
          if (b) { var h = Math.SQRT1_2; a = put(p[i][0], p[i][1], z1 - b, nx * h, ny * h, h, 2); put(p[j][0], p[j][1], z1 - b, nx * h, ny * h, h, 2); put(q[j][0], q[j][1], z1, nx * h, ny * h, h, 2); put(q[i][0], q[i][1], z1, nx * h, ny * h, h, 2); idx.push(a, a + 1, a + 2, a, a + 2, a + 3); }
        }
      });
    });
    return { v: new Float32Array(v), i: new Uint16Array(idx), count: idx.length };
  }
  /* set: another weight of the letters (letters.js); without it the heavy one. */
  function word(text, size, depth, bevel, track, set) {
    var L = set ? SKP.letters[set] : SKP.letters.g, s = size / (L.em || 1000), x = 0, shapes = [], c, g, i;
    for (i = 0; i < text.length; i++) {
      c = text[i]; if (c === ' ') { x += size * .26; continue; }
      g = L[c]; if (!g) continue;
      var pts = flat(g[1], s, x, 0, set ? 16 : 0), big = [], small = [];
      pts.forEach(function (p) { (area(p) < 0 ? big : small).push(p); });       /* font outlines run clockwise */
      if (!big.length) { big = small; small = []; }
      big.forEach(function (o) { shapes.push({ outer: o, holes: small.filter(function (h) { return inside(h[0], o); }) }); });
      x += g[0] * s + (track || 0) * size;
    }
    x -= (track || 0) * size;
    var h = 643 * size / 1000;
    shapes.forEach(function (sh) { [sh.outer].concat(sh.holes).forEach(function (p) { p.forEach(function (q) { q[0] -= x / 2; q[1] -= h / 2; }); }); });
    var m = solid(shapes, depth, bevel); m.w = x; m.h = h; return m;
  }
  function inside(p, o) { var c = false, i, j; for (i = 0, j = o.length - 1; i < o.length; j = i++) if ((o[i][1] > p[1]) !== (o[j][1] > p[1]) && p[0] < (o[j][0] - o[i][0]) * (p[1] - o[i][1]) / (o[j][1] - o[i][1]) + o[i][0]) c = !c; return c; }

  /* ---------- colours: front, lit side, dark side, edge, and what a shadow does to the front ---------- */
  var hex = function (h) { var n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  var paint = function (front, lit, dark, edge, shade, back) { return { f: hex(front), l: hex(lit), d: hex(dark), e: hex(edge), s: hex(shade), b: hex(back || dark) }; };
  /* The colours stand once, in the page's styles (site.css, :root). k.look has the violet, its dark side and its light side; k.dye('grey') gives the ground of that name. */
  var dye = function (name, or) { var v = getComputedStyle(document.documentElement).getPropertyValue('--' + name).trim(); return /^#[0-9a-f]{6}$/i.test(v) ? v : or; };
  var mix = function (a, b, t) { var p = hex(a), q = hex(b); return '#' + p.map(function (v, i) { return ('0' + Math.round((v + (q[i] - v) * t) * 255).toString(16)).slice(-2); }).join(''); };
  function colours() {
    var v = dye('v', '#7C4DFF'), d = dye('vd', '#4A1FC9'), l = dye('vl', '#B9A5FF'), P = Kit.prototype;
    P.look = { v: v, vd: d, vl: l, vm: mix(v, d, .36), ve: mix(v, l, .72), pale: dye('g-pale', '#E6DDFF'), lilac: dye('g-lilac', '#BFACFF') };
    P.tone = {
      white: paint('#FFFFFF', '#D8D8DE', '#9C9CA7', '#FFFFFF', '#BDBDC7'),
      black: paint('#141418', '#2E2E38', '#0A0A0D', '#5A5A68', '#050507'),
      violet: paint(v, mix(v, d, .36), d, mix(v, l, .72), d),
      pale: paint('#E6DDFF', '#C7B8FA', '#9A84E0', '#F4EFFF', '#A996E6'),
      grey: paint('#CDCDD5', '#B4B4BE', '#7C7C88', '#E9E9ED', '#92929E'),
      dark: paint('#2A2A33', '#3C3C48', '#0F0F13', '#5A5A68', '#141419')
    };
  }

  /* ---------- the one WebGL picture ---------- */
  var gl, cv, one, many, aside, shadowTex, shadowFb, SH = 2048, dead = false, blank;
  var VS = '#version 300 es\nin vec3 aP;in vec3 aN;in vec2 aU;in float aF;uniform mat4 uV,uM,uL;out vec3 vN;out vec2 vU;out vec3 vS;flat out float vF;flat out vec2 vO;void main(){vec4 w=uM*vec4(aP,1.);vec3 n=normalize(mat3(uM)*aN);vN=n;vU=aU;vF=aF;vO=vec2(0.);vec4 l=uL*vec4(w.xyz+n*.012,1.);vS=l.xyz*.5+.5;gl_Position=uV*w;}';
  var FS = '#version 300 es\nprecision highp float;precision highp sampler2DShadow;in vec3 vN;in vec2 vU;in vec3 vS;flat in float vF;flat in vec2 vO;uniform vec3 uD,cF,cL,cD,cE,cS,cB,cG;uniform vec4 uK;uniform float uLn;uniform sampler2D uT;uniform vec4 uR,uB;uniform float uOn,uPx;uniform sampler2DShadow uSh;out vec4 o;'
    + 'float sun(){if(vS.x<=0.||vS.x>=1.||vS.y<=0.||vS.y>=1.||vS.z>=1.)return 1.;float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture(uSh,vec3(vS.xy+vec2(i,j)*uPx,vS.z-.0009));return smoothstep(.28,.72,s/9.);}'
    + 'void main(){vec3 n=normalize(vN);float d=dot(n,uD);float s=d<=.02?0.:sun();vec3 c;if(uK.a>0.){float a=(1.-s)*uK.a;o=vec4(uK.rgb*a,a);return;}'
    + 'if(vF<.5||(vF>2.5&&uOn>1.5)){if(uOn>.5){vec4 t=vF<.5?texture(uT,uR.xy+vec2(vU.x,1.-vU.y)*uR.zw+vec2(vO.x,0.)):texture(uT,uB.xy+vU*uB.zw+vec2(vO.x,0.));c=mix(t.rgb*mix(vec3(1.),cS,.92),t.rgb,s);}else c=mix(cS,cF,s);}'
    + 'else if(vF<1.5){c=mix(cD,cL,smoothstep(.10,.16,d)*s);}'
    + 'else if(vF<2.5){c=uLn>.5?cE:mix(cD,mix(cL,cE,smoothstep(.42,.50,d)),s);}'
    + 'else c=mix(cB*.8,cB,s);if(vO.y>0.&&vF>.5&&vF<2.5)c=mix(c,cG*mix(.62,1.,s*step(.1,d)),vO.y);o=vec4(c,1.);}';
  var SVS = '#version 300 es\nin vec3 aP;uniform mat4 uM,uL;void main(){gl_Position=uL*uM*vec4(aP,1.);}';
  var SFS = '#version 300 es\nprecision mediump float;void main(){}';
  /* The same for a crowd. aI: where a copy lies, when it starts to turn, which look it has. uW: the time, how long a turn takes, how high the hop is, one look's width in the art. */
  var TURN = 'in vec4 aI;uniform vec4 uW;vec3 fN;float fG;vec3 turn(vec3 p,vec3 n){float q=uW.x-aI.z,u=clamp(q/uW.y,0.,1.),a=-3.14159265*u*u*(3.-2.*u),c=cos(a),s=sin(a),z=q-uW.y;fG=sin(3.14159265*u);fN=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);p.z+=uW.z*(fG+(z>0.?.16*abs(sin(z*11.))*exp(-z*7.):0.));p.xy+=aI.xy;return p;}';
  var MVS = VS.replace('void main(){vec4 w=uM*vec4(aP,1.);vec3 n=normalize(mat3(uM)*aN);', TURN + 'void main(){vec4 w=uM*vec4(turn(aP,aN),1.);vec3 n=normalize(mat3(uM)*fN);').replace('vO=vec2(0.);', 'vO=vec2(aI.w*uW.w,fG);');
  var MSV = SVS.replace('void main(){gl_Position=uL*uM*vec4(aP,1.);}', TURN + 'void main(){gl_Position=uL*uM*vec4(turn(aP,vec3(0.)),1.);}');
  /* The drawing programs are only asked for here. The graphics card builds them on the side, and the first picture that needs one checks it (know). */
  function compile(a, b) {
    var p = gl.createProgram();
    p.parts = [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]].map(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(p, s); return s; });
    ['aP', 'aN', 'aU', 'aF', 'aI'].forEach(function (n, i) { gl.bindAttribLocation(p, i, n); });
    gl.linkProgram(p); return p;
  }
  var pair = function (a, b, c, d) { return { p: compile(a, b), sp: compile(c, d) }; };
  var know = function (o) {
    if (o.u) return o;
    [o.p, o.sp].forEach(function (p) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) + p.parts.map(function (s) { return gl.getShaderInfoLog(s); }).join(' ')); });
    o.u = loc(o.p, 'uV uM uL uD cF cL cD cE cS cB cG uK uLn uT uR uB uOn uPx uSh uW'); o.su = loc(o.sp, 'uM uL uW'); return o;
  };
  var loc = function (p, names) { var o = {}; names.split(' ').forEach(function (n) { o[n] = gl.getUniformLocation(p, n); }); return o; };
  function start() {
    if (gl || dead) return !!gl;
    try {
      cv = document.createElement('canvas'); cv.width = cv.height = 16;
      gl = cv.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' });
      if (!gl) throw new Error('no webgl2');
      one = pair(VS, FS, SVS, SFS); many = pair(MVS, FS, MSV, SFS); aside = gl.getExtension('KHR_parallel_shader_compile'); colours();
      SH = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), window.innerWidth > 900 ? 3072 : 2048);
      shadowTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shadowTex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SH, SH);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      shadowFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
      cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); dead = true; gl = null; document.documentElement.classList.add('no-films'); });
      return true;
    } catch (e) { dead = true; gl = null; document.documentElement.classList.add('no-films'); if (window.console) console.warn('films: ' + e.message); return false; }
  }
  function mesh(g, spots) {
    var vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(), sb;
    gl.bindVertexArray(vao);
    if (spots) { sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, spots, gl.STATIC_DRAW); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(4, 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, g.v, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 1, 32]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 36, a[2]); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.i, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao: vao, n: g.count, w: g.w, h: g.h, many: spots ? spots.length / 4 : 0 };
  }

  /* ---------- what a film gets to work with ---------- */
  var NONE = [0, 0, 0, 0], WHOLE = [0, 0, 1, 1];
  function Kit() { this.items = []; this.sun = null; this.cam = null; this.bg = [0, 0, 0]; }
  Kit.prototype = {
    clamp: clamp, lerp: lerp, seg: seg, ease: ease, ring: ring, paint: paint, hex: hex, mix: mix, dye: dye, PI: Math.PI,
    slab: function (w, h, d, r, bevel, n) { return mesh(solid([{ outer: box2(w, h, r || 0, n), holes: [] }], d, bevel || 0)); },
    disc: function (r, d, bevel, hole, n) { return mesh(solid([{ outer: ring2(r, n || 64), holes: hole ? [ring2(hole, n || 64)] : [] }], d, bevel || 0)); },
    shape: function (points, d, bevel, holes) { return mesh(solid([{ outer: points, holes: holes || [] }], d, bevel || 0)); },
    /* A turned solid: profile is a list of [radius, height], from the bottom up. Three flat tones: dark, lit, edge. */
    lathe: function (profile, n) {
      var v = [], idx = [], N = n || 48, M = profile.length, i, j, a, p, q, r, l, c, s;
      for (i = 0; i < M; i++) {
        p = profile[Math.max(0, i - 1)]; q = profile[Math.min(M - 1, i + 1)]; r = q[1] - p[1]; l = p[0] - q[0]; a = Math.hypot(r, l) || 1; r /= a; l /= a;
        for (j = 0; j <= N; j++) { a = j / N * 6.2831853; c = Math.cos(a); s = Math.sin(a); v.push(c * profile[i][0], s * profile[i][0], profile[i][1], c * r, s * r, l, j / N, i / (M - 1), 2); }
      }
      for (i = 0; i < M - 1; i++) for (j = 0; j < N; j++) { a = i * (N + 1) + j; idx.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); }
      return mesh({ v: new Float32Array(v), i: new Uint16Array(idx), count: idx.length });
    },
    word: function (s, size, d, bevel, track, set) { var g = word(s, size, d, bevel, track, set), m = mesh(g); m.w = g.w; m.h = g.h; return m; },
    /* Many copies of one slab, each at its own place. spots: x, y, when it starts to turn over, which look (0, 1, 2 ...), for every copy. */
    crowd: function (w, h, d, r, n, spots) { return mesh(solid([{ outer: box2(w, h, r || 0, n), holes: [] }], d, 0), new Float32Array(spots)); },
    /* o: time, long (one turn, in seconds), hop, front and back (parts of the art for the first look), step (one look's width in the art), crest (the colour of the sides while a copy turns) */
    flock: function (m, at, paint, art, o) { this.items.push([m, at.m, paint, art, o.front, o]); },
    /* Flat art for the face of a solid: draw(ctx, w, h) */
    art: function (w, h, draw) {
      var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d'); draw.call(this, x, w, h);
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      var a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(a.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      return t;
    },
    /* A picture held in the code (data address), painted on a face as soon as it is decoded. */
    photo: function (src) { var t = this.art(4, 4, function (x) { x.fillStyle = '#131317'; x.fillRect(0, 0, 4, 4); }); this.wait = Promise.all([this.wait, this.fill(t, src)]); return t; },
    /* The picture is decoded beside the page's own work where the browser can, so the scroll never waits for it. */
    fill: function (t, src) {
      var put = function (im) { if (gl) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); } if (im.close) im.close(); };
      var old = function () { return new Promise(function (ok) { var im = new Image(); im.onload = function () { put(im); ok(); }; im.onerror = ok; im.src = src; }); };
      if (!window.createImageBitmap || !/^data:[^,]+;base64,/.test(src)) return old();
      try { var cut = src.indexOf(','), raw = atob(src.slice(cut + 1)), n = raw.length, b = new Uint8Array(n), i; for (i = 0; i < n; i++) b[i] = raw.charCodeAt(i); return createImageBitmap(new Blob([b], { type: src.slice(5, src.indexOf(';')) }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then(put).catch(old); } catch (e) { return old(); }
    },
    /* Heavy type drawn from the outlines, so art never waits for a font. Returns its width. */
    type: function (x, s, px, py, size, track, set) { var k = size / 643, i, g, at = px; for (i = 0; i < s.length; i++) { if (s[i] === ' ') { at += size * .4; continue; } g = SKP.letters[set || 'g'][s[i]]; if (!g) continue; x.save(); x.translate(at, py); x.scale(k, -k); x.fill(new Path2D(g[1])); x.restore(); at += g[0] * k + (track || 0) * size; } return at - px; },
    at: function (x, y, z) { return new T().t(x || 0, y || 0, z || 0); },
    /* A colour, or the name of a ground in the page's styles ('grey' is --g-grey), or null: nothing behind, the page shows through. */
    ground: function (h) { this.bg = h === null ? null : hex(h[0] === '#' ? h : dye('g-' + h, '#17171D')); },
    /* A surface that is not drawn itself and only shows the shadows that fall on it. */
    shadow: function (h, a) { var p = paint(h, h, h, h, h); p.k = hex(h).concat(a); p.noCast = true; return p; },
    /* dir points from the scene to the light. size is half the width the shadows must cover. */
    light: function (dir, centre, size) { this.sun = { d: norm(dir), c: centre || [0, 0, 0], s: size || 8 }; },
    /* fit: the width and height that must stay in view at the point looked at */
    camera: function (c) { this.cam = c; },
    put: function (m, at, paint, art, part) { this.items.push([m, at.m, paint, art || null, part || WHOLE]); }
  };

  function render(film, t, w, h) {
    var k = film.kit; k.items.length = 0;
    film.draw(k, t, { w: w, h: h, aspect: w / h });
    var c = k.cam, fov = (c.fov || 26) * Math.PI / 180, asp = w / h, tan = Math.tan(fov / 2), cut = Math.min(asp, film.broad || asp), low = asp > 1.9 && film.afar;
    var dist = Math.max(c.fit[1] / 2 / tan, c.fit[0] / 2 / (tan * cut)) * (low ? low[0] : 1), dir = norm(c.from), at = c.at || [0, 0, 0];
    var eye = [at[0] + dir[0] * dist, at[1] + dir[1] * dist, at[2] + dir[2] * dist];
    var see = look(eye, at, c.up || [0, 1, 0]); if (low) { see[12] -= low[1] * 2 * dist * tan; see[13] -= low[2] * 2 * dist * tan; }          // afar, in a low card: the same scene from a little further off, a little higher or lower
    if (cut < asp) fov = 2 * Math.atan(tan * cut / asp);          // broad: in a picture lower than this the film is not drawn smaller, it loses a strip at the top and the bottom, as its still does
    var V = mul(persp(fov, asp, Math.max(.5, dist - (c.near || 40)), dist + (c.far || 60)), see);
    if (c.roll) V = mul(new Float32Array([Math.cos(c.roll), Math.sin(c.roll) * asp, 0, 0, -Math.sin(c.roll) / asp, Math.cos(c.roll), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), V);
    var s = k.sun, D = 40, up = Math.abs(s.d[1]) > .95 ? [1, 0, 0] : [0, 1, 0];
    var L = mul(ortho(s.s, s.s, 1, D * 2), look([s.c[0] + s.d[0] * D, s.c[1] + s.d[1] * D, s.c[2] + s.d[2] * D], s.c, up));
    var i, it, p, U, now, begin = function (o, shade) { if (now === o) return U; now = know(o); gl.useProgram(shade ? o.sp : o.p); return U = shade ? o.su : o.u; }, lit = [];
    var each = function () { if (it[5]) gl.drawElementsInstanced(gl.TRIANGLES, it[0].n, gl.UNSIGNED_SHORT, 0, it[0].many); else gl.drawElements(gl.TRIANGLES, it[0].n, gl.UNSIGNED_SHORT, 0); };
    /* shadows */
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb); gl.viewport(0, 0, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.cullFace(gl.FRONT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2);
    for (i = 0; i < k.items.length; i++) { it = k.items[i]; if (it[2].noCast) continue; p = it[5] ? many : one; if (now !== p) { begin(p, true); gl.uniformMatrix4fv(U.uL, false, L); } if (it[5]) gl.uniform4f(U.uW, it[5].time, it[5].long, it[5].hop, it[5].step); gl.uniformMatrix4fv(U.uM, false, it[1]); gl.bindVertexArray(it[0].vao); each(); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.cullFace(gl.BACK);
    /* picture */
    if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, w); cv.height = Math.max(cv.height, h); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, cv.height - h, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, cv.height - h, w, h);
    if (k.bg) gl.clearColor(k.bg[0], k.bg[1], k.bg[2], 1); else gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shadowTex); gl.activeTexture(gl.TEXTURE0); now = null;
    for (i = 0; i < k.items.length; i++) {
      it = k.items[i]; p = it[5] ? many : one;
      if (now !== p) { begin(p); if (lit.indexOf(p) < 0) { lit.push(p); gl.uniformMatrix4fv(U.uV, false, V); gl.uniformMatrix4fv(U.uL, false, L); gl.uniform3fv(U.uD, s.d); gl.uniform1f(U.uPx, 1 / SH); gl.uniform1i(U.uSh, 1); gl.uniform1i(U.uT, 0); } }
      if (it[5]) { gl.uniform4f(U.uW, it[5].time, it[5].long, it[5].hop, it[5].step); gl.uniform4fv(U.uB, it[5].back); gl.uniform3fv(U.cG, it[5].crest); }
      p = it[2]; gl.uniformMatrix4fv(U.uM, false, it[1]);
      gl.uniform3fv(U.cF, p.f); gl.uniform3fv(U.cL, p.l); gl.uniform3fv(U.cD, p.d); gl.uniform3fv(U.cE, p.e); gl.uniform3fv(U.cS, p.s); gl.uniform3fv(U.cB, p.b); gl.uniform4fv(U.uK, p.k || NONE); gl.uniform1f(U.uLn, p.line ? 1 : 0);
      gl.uniform1f(U.uOn, it[5] ? 2 : it[3] ? 1 : 0); gl.uniform4fv(U.uR, it[4]); gl.bindTexture(gl.TEXTURE_2D, it[3] || blank);
      gl.bindVertexArray(it[0].vao); each();
    }
    gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST);
  }

  /* ---------- films on the page ---------- */
  var films = {}, live = [];
  SKP.film = function (name, f) { films[name] = f; };
  SKP.films = {
    all: films,
    /* Draws one film at a moment into a 2D canvas. */
    paint: function (name, canvas, t, w, h) {
      var f = films[name]; if (!f || !start()) return false;
      if (!f.kit) { f.kit = new Kit(); f.setup(f.kit); }
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      render(f, t, w, h);
      var x = canvas.getContext('2d', { alpha: !!f.clear }); if (f.clear) x.clearRect(0, 0, w, h); x.drawImage(cv, 0, 0, w, h, 0, 0, w, h);
      return true;
    },
    /* Starts the drawing, without waiting for it. False: this browser cannot. */
    ready: start,
    /* True once the graphics card has built the programs, so the first picture holds nothing up. */
    built: function () { return !gl || !aside || [one.p, one.sp, many.p, many.sp].every(function (p) { return gl.getProgramParameter(p, aside.COMPLETION_STATUS_KHR); }); }
  };
})();
