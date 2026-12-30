/* The page script. Everything the line does comes from the scroll position alone, so going up undoes what going down did.
   Parts: 1 the clock, 2 the line, 3 routes, 4 the 60 day climb, 5 the opening, 6 stops, 7 films and clips, 8 the small panel and the gallery, 9 the bar.
   The two forms have their own script: assets/forms.js. */
(function () {
  'use strict';
  var SKP = window.SKP, D = document, W = window, root = D.documentElement, NS = 'http://www.w3.org/2000/svg';
  var $ = function (s, p) { return (p || D).querySelector(s); }, $$ = function (s, p) { return Array.prototype.slice.call((p || D).querySelectorAll(s)); };
  var calm = root.classList.contains('still');
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; }, unit = function (v) { return clamp(v, 0, 1); };
  var lerp = function (a, b, t) { return a + (b - a) * t; }, seg = function (t, a, b) { return unit((t - a) / (b - a)); };
  var smooth = function (t) { return t * t * (3 - 2 * t); }, out3 = function (t) { return 1 - Math.pow(1 - t, 3); }, io2 = function (t) { return t < .5 ? 2 * t * t : 1 - Math.pow(2 - 2 * t, 2) / 2; };
  var back = function (t, s) { s = s === undefined ? 1.70158 : s; t -= 1; return t * t * ((s + 1) * t + s) + 1; };
  var spring = function (t) { return t <= 0 ? 0 : 1 - Math.exp(-7.5 * t) * Math.cos(13 * t); };          // t in seconds, settles in about .6
  var n1 = function (v) { return Math.round(v * 10) / 10; };

  /* ---------- 1. the clock: films, the opening and clips all read it, so a capture can step the page by hand ---------- */
  var clock = SKP.clock = { hand: !!W.SKP_HAND, now: function () { return performance.now(); } };

  /* ---------- 2. the line: a solid ribbon with a width, a dark side and a hard shadow ---------- */
  /* A route is a list of knots [x, y, heading in degrees, width, handle in, handle out]. Headings: 0 right, 90 down, 180 left, 270 up. */
  function curves(knots) {
    var out = [], i, a, b, far, ha, hb, ra, rb;
    for (i = 1; i < knots.length; i++) {
      a = knots[i - 1]; b = knots[i]; far = Math.hypot(b[0] - a[0], b[1] - a[1]); ha = far * (a[5] || .39); hb = far * (b[4] || .39);
      ra = a[2] * Math.PI / 180; rb = b[2] * Math.PI / 180;
      out.push([a[0], a[1], a[0] + Math.cos(ra) * ha, a[1] + Math.sin(ra) * ha, b[0] - Math.cos(rb) * hb, b[1] - Math.sin(rb) * hb, b[0], b[1], a[3], b[3]]);
    }
    return out;
  }
  /* Evenly spaced points along the curves, with the way out to each side and the width at every point. */
  function sample(cs, step) {
    var X = [], Y = [], V = [], A = [0], at = [0], i, j, m, c, t, u, x, y, L = 0;
    var far = cs.map(function (c) { return Math.hypot(c[6] - c[0], c[7] - c[1]) || 1; }), grow = cs.map(function (c, i) { return (c[9] - c[8]) / far[i]; });
    var G = grow.map(function (b, i) { var a = i ? grow[i - 1] : 0; return a * b > 0 ? 2 * a * b / (a + b) : 0; }).concat(0);           // how fast the width changes at each knot, so a taper never pauses there
    for (i = 0; i < cs.length; i++) {
      c = cs[i]; m = Math.max(3, Math.ceil((Math.hypot(c[2] - c[0], c[3] - c[1]) + Math.hypot(c[4] - c[2], c[5] - c[3]) + Math.hypot(c[6] - c[4], c[7] - c[5])) / Math.min(6, step || 6)));
      for (j = i ? 1 : 0; j <= m; j++) {
        t = j / m; u = 1 - t; x = u * u * u * c[0] + 3 * u * u * t * c[2] + 3 * u * t * t * c[4] + t * t * t * c[6]; y = u * u * u * c[1] + 3 * u * u * t * c[3] + 3 * u * t * t * c[5] + t * t * t * c[7];
        if (X.length) { L += Math.hypot(x - X[X.length - 1], y - Y[Y.length - 1]); A.push(L); }
        X.push(x); Y.push(y); V.push(lerp(c[8], c[9], smooth(t)) + far[i] * (G[i] * t * u * u - G[i + 1] * t * t * u));
      }
      at.push(L);
    }
    var n = Math.max(2, Math.ceil(L / (step || 6))), s = { n: n, L: L, step: L / n, x: [], y: [], w: [], nx: [], ny: [], at: at }, k = 0, l, f, dx, dy, d;
    for (i = 0; i <= n; i++) {
      l = L * i / n; while (k < A.length - 2 && A[k + 1] < l) k++;
      f = A[k + 1] > A[k] ? (l - A[k]) / (A[k + 1] - A[k]) : 0; s.x.push(lerp(X[k], X[k + 1], f)); s.y.push(lerp(Y[k], Y[k + 1], f)); s.w.push(lerp(V[k], V[k + 1], f));
    }
    for (i = 0; i <= n; i++) { dx = s.x[Math.min(n, i + 1)] - s.x[Math.max(0, i - 1)]; dy = s.y[Math.min(n, i + 1)] - s.y[Math.max(0, i - 1)]; d = Math.hypot(dx, dy) || 1; s.nx.push(-dy / d); s.ny.push(dx / d); }
    c = cs[0]; d = Math.hypot(c[2] - c[0], c[3] - c[1]); if (d) { s.nx[0] = -(c[3] - c[1]) / d; s.ny[0] = (c[2] - c[0]) / d; }                      // the exact heading at both ends
    c = cs[cs.length - 1]; d = Math.hypot(c[6] - c[4], c[7] - c[5]); if (d) { s.nx[n] = -(c[7] - c[5]) / d; s.ny[n] = (c[6] - c[4]) / d; }
    return s;
  }
  function point(s, l) {                                            // a little outside both ends is allowed, so parts can meet cleanly
    var e = l < 0 ? 0 : l > s.L ? s.n : -1, o = l < 0 ? l : l - s.L;
    if (e >= 0) return { x: s.x[e] + s.ny[e] * o, y: s.y[e] - s.nx[e] * o, w: s.w[e], nx: s.nx[e], ny: s.ny[e] };
    var p = clamp(l / s.step, 0, s.n), i = Math.min(p | 0, s.n - 1), f = p - i;
    return { x: lerp(s.x[i], s.x[i + 1], f), y: lerp(s.y[i], s.y[i + 1], f), w: lerp(s.w[i], s.w[i + 1], f), nx: lerp(s.nx[i], s.nx[i + 1], f), ny: lerp(s.ny[i], s.ny[i + 1], f) };
  }
  /* The part from length a to b as a closed shape, moved by (ox, oy) widths. A moving end is round. With taper, a moved shape
     closes on the line's own last edge, so nothing of it shows past the end. */
  function strip(s, a, b, ox, oy, round, taper) {
    if (b - a < .5) return '';
    var l = '', r = '', i, j, k, p, h, x, y, d, t, was = null, end = Math.min(s.n, Math.floor((b - .5) / s.step)), list = [a];
    for (i = Math.max(0, Math.ceil((a + .5) / s.step)); i <= end; i++) list.push(i);
    function edge(px, py, w, nx, ny) { h = w / 2; x = px + ox * w; y = py + oy * w; l += (l ? 'L' : 'M') + n1(x + nx * h) + ' ' + n1(y + ny * h); r = 'L' + n1(x - nx * h) + ' ' + n1(y - ny * h) + r; }
    /* where the line turns sharply between two points, a few more points make the corner round */
    function turn(p) {
      d = was.nx * p.nx + was.ny * p.ny; if (d > .985) return;
      t = Math.atan2(was.nx * p.ny - was.ny * p.nx, d); k = Math.ceil(Math.abs(t) / .13);
      for (j = 1; j < k; j++) edge(lerp(was.x, p.x, j / k), lerp(was.y, p.y, j / k), lerp(was.w, p.w, j / k), was.nx * Math.cos(t * j / k) - was.ny * Math.sin(t * j / k), was.nx * Math.sin(t * j / k) + was.ny * Math.cos(t * j / k));
    }
    function put(p) { if (was) turn(p); edge(p.x, p.y, p.w, p.nx, p.ny); was = p; }
    put(point(s, a));
    for (i = 1; i < list.length; i++) { p = list[i]; put({ x: s.x[p], y: s.y[p], w: s.w[p], nx: s.nx[p], ny: s.ny[p] }); }
    p = point(s, b); turn(p); h = p.w / 2; x = p.x + ox * p.w; y = p.y + oy * p.w;
    l += 'L' + n1(x + p.nx * h) + ' ' + n1(y + p.ny * h); r = (round ? 'A' + n1(h) + ' ' + n1(h) + ' 0 0 0 ' : 'L') + n1(x - p.nx * h) + ' ' + n1(y - p.ny * h) + r;
    if (taper) { p = point(s, s.L - 1.5); h = p.w / 2; l += 'L' + n1(p.x + p.nx * h) + ' ' + n1(p.y + p.ny * h); r = 'L' + n1(p.x - p.nx * h) + ' ' + n1(p.y - p.ny * h) + r; }
    return l + r + 'Z';
  }
  /* How far a shift by (ox, oy) widths moves a cut along the line. Sides and shadows are cut that much earlier, so two parts meet without a mark. */
  function fall(s, l, ox, oy) { var p = point(s, l); return (ox * p.ny - oy * p.nx) * p.w; }
  function make(tag, cls, into) { var e = D.createElementNS(NS, tag); if (cls) e.setAttribute('class', cls); if (into) into.appendChild(e); return e; }
  /* layers: named svgs. look: how far the side and the shadow fall, in widths. */
  function Line(layers, look) { this.layers = layers; this.look = look; this.parts = []; this.segs = []; this.keys = []; this.L = 0; this.drawn = -1; }
  Line.prototype.set = function (list) {                              // list: [{ on: layer, knots or curves }]
    var me = this, L = 0;
    this.segs = list.map(function (d) { var s = sample(d.curves || curves(d.knots), d.step); s.on = d.on; s.from = L; L += s.L; return s; });
    this.L = L; this.drawn = -1;
    while (this.parts.length > this.segs.length) { var old = this.parts.pop(); old.g.remove(); }
    this.segs.forEach(function (s, i) {
      var p = me.parts[i];
      if (!p) { p = me.parts[i] = { g: make('g') }; p.sh = make('path', 'r-sh', p.g); p.sd = make('path', 'r-sd', p.g); p.tp = make('path', 'r-tp', p.g); }
      p.state = null; me.layers[s.on].appendChild(p.g);
    });
    if (!this.dot) this.dot = make('circle', 'r-dot');
  };
  Line.prototype.where = function (L) { for (var i = 0; i < this.segs.length - 1; i++) if (L <= this.segs[i].from + this.segs[i].L) break; return i; };
  Line.prototype.head = function (L) { var s = this.segs[this.where(L)]; return point(s, L - s.from); };
  Line.prototype.draw = function (L, headless) {
    L = clamp(L, 0, this.L); if (L === this.drawn && this.headless === headless) return; this.drawn = L; this.headless = headless;
    var me = this, live = this.where(L), k = this.look;
    this.segs.forEach(function (s, i) {
      var p = me.parts[i], b = clamp(L - s.from, 0, s.L), state = i < live ? 'full' : i > live ? 'none' : 'live' + b;
      if (p.state === state) return; p.state = state;
      if (state === 'none') { p.sh.setAttribute('d', ''); p.sd.setAttribute('d', ''); p.tp.setAttribute('d', ''); return; }
      var round = i === live && !headless, flat = i < live || (headless && b > s.L - 1), end = flat ? s.L : b, lap = i < live ? .6 : flat ? 1 : 0, tip = me.tip && flat && i === me.segs.length - 1, cut = tip ? s.w[s.n] * .24 : 0;
      p.sh.setAttribute('d', strip(s, i ? -fall(s, 0, k.sx, k.sy) : 0, end - (flat ? fall(s, end, k.sx, k.sy) : 0) - cut, k.sx, k.sy, round, tip));
      p.sd.setAttribute('d', strip(s, i ? -fall(s, 0, 0, k.side) - .6 : 0, end - (flat ? fall(s, end, 0, k.side) : 0) + lap - cut, 0, k.side, round, tip));
      p.tp.setAttribute('d', strip(s, i ? -1 : 0, end + lap, 0, 0, round));
    });
    var h = this.head(L); this.now = h;
    if (headless || L < 2) this.dot.remove();
    else { this.dot.setAttribute('cx', n1(h.x)); this.dot.setAttribute('cy', n1(h.y)); this.dot.setAttribute('r', n1(h.w * .17)); var g = this.parts[live].g; if (this.dot.parentNode !== g) g.appendChild(this.dot); }
  };
  /* Which length belongs to a scroll position. Keys pin places on the line to scroll positions; between two keys the head
     moves evenly, and going round a loop takes scroll too, so it never jumps. */
  Line.prototype.pace = function (keys, last) {
    var e = 0, E = [0], me = this, i, prev = -1e9;
    this.each = 12; var n = Math.ceil(this.L / this.each), a = this.head(0), b;
    for (i = 1; i <= n; i++) { b = this.head(Math.min(this.L, i * this.each)); e += Math.max(b.y - a.y, Math.hypot(b.x - a.x, b.y - a.y) * .5); E.push(e); a = b; }
    this.E = E;
    keys.forEach(function (k, j) { k[0] = Math.max(k[0], prev + 6); if (last !== undefined) k[0] = Math.min(k[0], last - (keys.length - 1 - j) * 10); prev = k[0]; });
    this.keys = keys.map(function (k) { return { s: k[0], l: k[1], e: me.effort(k[1]) }; });
  };
  Line.prototype.effort = function (l) { var p = clamp(l / this.each, 0, this.E.length - 1.000001), i = p | 0; return lerp(this.E[i], this.E[i + 1], p - i); };
  Line.prototype.reach = function (y) {
    var K = this.keys, i, a, b, e, lo, hi, m;
    if (!K.length || y <= K[0].s) return K.length && y > K[0].s - 1 ? K[0].l : 0; if (y >= K[K.length - 1].s) return K[K.length - 1].l;
    for (i = 1; i < K.length; i++) if (y <= K[i].s) break;
    a = K[i - 1]; b = K[i]; e = lerp(a.e, b.e, (y - a.s) / (b.s - a.s)); lo = 0; hi = this.E.length - 1;
    while (hi - lo > 1) { m = (lo + hi) >> 1; if (this.E[m] <= e) lo = m; else hi = m; }
    return clamp((lo + (e - this.E[lo]) / ((this.E[hi] - this.E[lo]) || 1)) * this.each, a.l, b.l);
  };

  /* ---------- 3. routes: the line is drawn through what is really on the page, so it follows any size or open stop ---------- */
  var hero = $('.hero'), black = $('.black'), white = $('.white'), last = $('.last'), can = $('.can'), climb = $('.climb'), pin = $('.climb-pin');
  var LOOK = { side: .16, sx: .16, sy: .34 };
  var ribbon = new Line({ back: $('.rib-back'), front: $('.rib-front') }, LOOK); ribbon.tip = true;
  var one = new Line({ back: $('.line-back', black), front: $('.line-front', black) }, LOOK);
  var rise = new Line({ front: $('.climb-line') }, LOOK);
  var two = new Line({ back: $('.line-back', white), front: $('.line-front', white) }, LOOK);
  var three = new Line({ back: $('.line-back', last), front: $('.line-front', last) }, LOOK);
  var wall = $('.wall'), four = new Line({ back: $('.line-back', wall), front: $('.line-front', wall) }, LOOK);
  var five = new Line({ back: $('.line-back', can), front: $('.line-front', can) }, LOOK);
  var geo = {}, arrivals = [], wide = true, pairs = true;      // wide: a laptop. pairs: a tablet or a laptop, cards side by side
  /* Where things lie in the layout, whatever their transforms are doing right now. */
  function box(e, ref) { var x = 0, y = 0, w = e.offsetWidth, h = e.offsetHeight, n = e; while (n && n !== ref) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return { x: x, y: y, w: w, h: h, cx: x + w / 2, cy: y + h / 2, r: x + w, b: y + h }; }
  var pageY = function (e) { return box(e, null).y; };

  /* Down behind the logo, out below it, up one side, over the top across its own tail, and away down the other side.
     side: 1 goes up on the left and leaves on the right, -1 the other way round. */
  function knot(c, r, w, side, from, exit, into) {
    var x = function (v) { return c.cx + v * r * side; }, y = function (v) { return c.cy + v * r; }, h = function (a) { return side > 0 ? a : (540 - a) % 360; };
    return {
      behind: from.concat([[x(0), y(-1.55), 90, w, into || .5], [x(0), y(.74), 90, w]]),
      round: [[x(0), y(.74), 90, w], [x(-.5), y(1.2), h(180), w, .5, .42], [x(-1), y(.12), 270, w, .42], [x(0), y(-1), h(0), w], [x(1), y(0), 90, w]].concat(exit)
    };
  }

  function measure() {
    var vw = root.clientWidth, vh = root.clientHeight; wide = vw >= 900; pairs = vw >= 640; geo.vh = vh; geo.vw = vw; geo.focus = vh * (wide ? .6 : .58);
    geo.max = Math.max(1, root.scrollHeight - vh); arrivals = []; laid++;
    heroRoute(vw, vh); blackRoute(vw, vh); climbRoute(vw, vh); geo.lastX = wide && form.offsetWidth ? box(form, null).x + (form.offsetWidth - 62) * .72 : vw - 91; geo.formX = form.offsetWidth ? road() : geo.lastX; geo.wallX = wide ? vw * .6 : vw * .3; whiteRoute(vw, vh); wallRoute(vw, vh); canRoute(vw); lastRoute(vw, vh); marks(); bubbleRoom(vw); if (pile && pile.on && (pile.W !== can.clientWidth || pile.H !== can.clientHeight)) { var tool = pile.blocks[0]; if (tool && Math.abs(tool.el.offsetHeight - 2 * tool.h) > 1) { pile.t = 0; pile.start(); } else pile.size(); }
  }

  var bubbles = SKP.bubbles($('.hero'), calm);
  function heroRoute(vw) {
    var H = box(hero, null), him = box($('.him'), hero), n = box($('.name'), hero), g, u, pad = parseFloat(getComputedStyle(root).getPropertyValue('--pad')), x = function (f) { return him.x + him.w * f; }, y = function (f) { return him.y + him.h * f; };
    geo.heroH = H.h; geo.exitX = 0;
    if (wide) {
      g = n.x + n.w * .516; u = him.h / 675;                      // straight down through the symmetric gap between AYUSH and SINGH, behind portrait, round, and across his chest
      var low = y(.86), out = Math.min(him.w * .36, vw - 47 * u - 14 - x(.7)), left = H.h - low, roomy = left >= 172.7 * u + 24, drop = roomy ? 172.7 * u : Math.max(left, 172.7 * u);
      ribbon.set([
        { on: 'back', knots: [[g, -90, 90, 108 * u], [g + 2, y(.18), 92, 114 * u], [x(.16), y(.52), 178, 96 * u, .5, .5], [x(.01), y(.71), 96, 104 * u, .46, .4]] },
        { on: 'front', knots: [[x(.01), y(.71), 96, 104 * u], [x(.28), y(.865), 6, 128 * u, .5, .34], [x(.74), low, 1, 130 * u, .36, .333], [x(.74) + out, low + drop, 90, 92 * u, .444]].concat(roomy ? [[x(.74) + out, H.h, 90, 92 * u]] : []) }
      ]);
      geo.push = n.y + 130 + 60;
    } else {
      u = him.h / 414; g = n.y + (n.w - 2 * pad) * .388;           // in from the right, behind the K and the P, behind him, round, and across his chest
      ribbon.set([
        { on: 'back', knots: [[vw + 60, g + 6, 186, 46 * u], [x(.6), g + 4, 176, 50 * u], [-30, y(.56), 98, 52 * u, .5, .42]] },
        { on: 'front', knots: [[-30, y(.56), 98, 52 * u], [x(.52), y(.937), 3, 62 * u, .5, .4], [vw + 4, y(.977) + 66 * u, 88, 48 * u, .56], [vw - 25, H.h, 91, 27]] }
      ]);
      geo.push = 110;
    }
    var e = ribbon.segs[1], c = [[-80, -80], wide ? [e.x[e.n] - him.x + 30, -80] : [him.w + 80, -80]], i; geo.exitX = e.x[e.n]; geo.exitY = e.y[e.n]; geo.exitW = e.w[e.n];
    // Tuck cutout bottom seamlessly inside the violet ribbon's front edge so no straight cut shows
    if (wide) {
      for (i = e.n; i >= 0; i -= 3) { g = e.w[i] / 2 - 9; c.push([e.x[i] - e.nx[i] * g - him.x, e.y[i] - e.ny[i] * g - him.y]); }
      c.push([e.x[0] - him.x - 60, e.y[0] - him.y], [-80, -80]);
      $('.him').style.clipPath = 'polygon(' + c.map(function (q) { return n1(q[0]) + 'px ' + n1(q[1]) + 'px'; }).join(',') + ')';
    } else {
      $('.him').style.clipPath = 'none';
    }
  }

  /* The bubbles stand beside the line (bubbles.js). They need to know where the line runs and which words and buttons lie near. */
  function bubbleRoom(vw) {
    if (!bubbles.list.length) return;
    var top = hero.getBoundingClientRect(), n = far.getBoundingClientRect(), home = box(far, hero), out = [], up = home.y - (n.top - top.top);
    var at = function (r, dy) { return [r.left - top.left, r.top - top.top + (dy || 0), r.right - top.left, r.bottom - top.top + (dy || 0)]; };
    [0, 1].forEach(function (k) {                                          // his name, both halves. It scrolls a little slower than the rest, so the room it moves into is kept free as well
      var rs = letters.filter(function (e) { return e.getClientRects().length && (+e.dataset.i > 4) === !!k; }).map(function (e) { return at(e.getBoundingClientRect(), up); }); if (!rs.length) return;
      var edge = function (i, f) { return f.apply(null, rs.map(function (r) { return r[i]; })); }, more = wide ? 0 : 20; out.push([edge(0, Math.min) - more, edge(1, Math.min), edge(2, Math.max) + more, edge(3, Math.max) * 1.13]);
    });
    ['.title', '.lead-line'].forEach(function (s) {
      var w = D.createTreeWalker($(s, hero), 4), g = D.createRange(); while (w.nextNode()) { g.selectNodeContents(w.currentNode); Array.prototype.forEach.call(g.getClientRects(), function (r) { if (r.width > 2) out.push(at(r)); }); }
    });
    $$('.btns .btn', hero).forEach(function (e) { var r = at(e.getBoundingClientRect()); r[3] += 6; out.push(r); });
    bubbles.size({ w: vw, h: geo.heroH, wide: wide, him: box($('.him'), hero), words: out, lines: ribbon.segs.concat(one.segs) });
  }

  function blackRoute(vw) {
    var t = box($('.tiles', black), black), top = geo.exitY, w = geo.w = wide ? clamp(vw * .0236, 26, 36) : 21, r = t.w / 2 + w * .5 + (wide ? 24 : 13), end = box(climb, black).y, gx = geo.gate = wide ? 96 : 32, x0 = geo.exitX, W0 = geo.exitW;
    /* Solved for eleven window sizes, so the bend never changes its curve in one step (uturn_solve.py, and join_solve.py for the phone). */
    var from = wide ? [[x0, top - 2, 90, W0, 0, .25], [lerp(x0, t.cx, .465), t.cy - r * 2.645, 195, lerp(W0, w, .66), .663, .368]] : [[x0, top - 2, 90, W0, 0, .547], [lerp(x0, t.cx, .68), t.cy - r * 2.6, 183.8, lerp(W0, w, .6), .342, .589]];
    var k = knot(t, r, w, wide ? 1 : -1, from, [[gx, t.cy + r * 2.9, 90, w, .5, .4], [gx, end, 90, w]], wide ? .521 : .3);
    one.set([{ on: 'back', knots: k.behind }, { on: 'front', knots: k.round }]);
    var a = one.segs[0], b = one.segs[1], f = geo.focus, base = pageY(black), n = a.at.length, at = function (y) { return base + y - f; };
    geo.start = 90;
    one.pace([[0, geo.start], [Math.max(140, at(t.cy - r * 1.55)), a.at[n - 2]], [at(t.cy + r * .1), a.L], [at(t.cy + r * 1.1), b.from + b.at[3]], [at(t.cy + r * 1.7), b.from + b.at[4]], [at(t.cy + r * 2.9), b.from + b.at[5]], [at(end), one.L]]);
    arrivals.push({ line: one, el: $('.tiles', black), a: a.L - r * 1.35, b: a.L + r * .7 });
    $$('.posts .tile', black).forEach(function (e, i) { var l = b.from + b.at[1] + i * r * .42; arrivals.push({ line: one, el: e, a: l, b: l + r * 1.7 }); });      // the other places he posts pop up one by one
  }

  /* ---------- 4. the climb: the page's line becomes the real running total of 60 days ---------- */
  var views = SKP.views.days, JUMP = 30, TOP = views[59], reel = $('.climb-reel'), area = $('.climb-area path'), count = $('.count'), dates = $$('.climb-dates span');
  /* The heading turns to the opposite of whatever lies under it. The app icon must keep its own colours, so it stands above the heading, in the place the heading keeps free. */
  var ig = $('.climb .ig'), igOut = ig.cloneNode(); igOut.className = 'ig-out'; ig.style.visibility = 'hidden'; pin.appendChild(igOut);
  function climbRoute(vw, vh) {
    var w = geo.w, H = pin.clientHeight, x0 = geo.gate + (wide ? 74 : 26), x1 = vw - (wide ? 150 : 40), yb = H * (wide ? .85 : .845), high = H * (wide ? .64 : .5), c = geo.c = { H: H, yb: yb, px: [], py: [] }, i, m = [], d = [], cs = [], h = (x1 - x0) / 59;
    for (i = 0; i < 60; i++) { c.px.push(x0 + h * i); c.py.push(yb - views[i] / TOP * high); }
    var days = c.days = [0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 29, 30, 32, 35, 38, 41, 44, 47, 50, 53, 56, 59], N = days.length - 1, X = days.map(function (i) { return c.px[i]; }), Y = days.map(function (i) { return c.py[i]; });      // real totals, every third day
    for (i = 0; i < N; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
    for (i = 0; i <= N; i++) m.push(i === 0 ? d[0] : i === N ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    for (i = 0; i < N; i++) { var g = (X[i + 1] - X[i]) / 3; cs.push([X[i], Y[i], X[i] + g, Y[i] + m[i] * g, X[i + 1] - g, Y[i + 1] - m[i + 1] * g, X[i + 1], Y[i + 1], w, w]); }
    var lead = curves([[geo.gate, -2, 90, w], [geo.gate, c.py[0] - (wide ? 74 : 40), 90, w], [c.px[0], c.py[0], Math.atan2(m[0], 1) * 180 / Math.PI, w, .55]]);
    var tail = curves([[c.px[59], c.py[59], 0, w], [vw + 80, c.py[59] - 6, 0, w]]);
    rise.set([{ on: 'front', curves: lead.concat(cs, tail), step: 3 }]);
    c.at = rise.segs[0].at; c.lead = lead.length; c.top = pageY(climb); c.run = climb.offsetHeight - H;
    var R = c.run, f = geo.focus, day = function (i) { return c.at[c.lead + days.indexOf(i)]; };
    c.keys = [[c.top - f, 0], [c.top + R * .03, c.at[1]], [c.top + R * .07, day(0)], [c.top + R * .37, day(JUMP - 1)], [c.top + R * .46, day(JUMP)], [c.top + R * .76, day(59)], [c.top + R * .9, rise.L]];
    /* the reel stands on the ridge, right after the jump */
    var y = c.py[JUMP + 2], head = box($('.climb h3'), pin), rh = Math.min(y - (wide ? 92 : Math.max(H * .26, head.b + 12)), H * (wide ? .43 : .3)), rw = rh * 9 / 16, rx = c.px[JUMP] + w * .7;
    c.reel = { x: rx, w: rw, a: day(JUMP) - h * .3, b: day(JUMP) + rw * .9 };
    reel.style.width = n1(rw) + 'px'; reel.style.left = n1(rx) + 'px'; reel.style.top = n1(y - rh + w * .4) + 'px';
    var g = box(ig, pin); igOut.style.cssText = 'left:' + g.x + 'px;top:' + g.y + 'px;width:' + g.w + 'px;height:' + g.h + 'px;border-radius:22%';
    pin.style.setProperty('--yb', n1(H - yb) + 'px'); [0, JUMP, 59].forEach(function (i, j) { if (dates[j]) dates[j].style.left = n1(c.px[i]) + 'px'; });
  }
  function dayAt(L) { var c = geo.c, i = 0, n = c.days.length - 1; if (L <= c.at[c.lead]) return 0; while (i < n && c.at[c.lead + i + 1] <= L) i++; return i >= n ? 59 : lerp(c.days[i], c.days[i + 1], (L - c.at[c.lead + i]) / (c.at[c.lead + i + 1] - c.at[c.lead + i])); }
  function climbDraw(y) {
    var c = geo.c, K = c.keys, L = K[K.length - 1][1], i, s = rise.segs[0], q = calm ? 0 : io2(seg(y, c.top + c.run * .84, c.top + c.run * .985));
    if (!calm) { if (y <= K[0][0]) L = 0; else for (i = 1; i < K.length; i++) if (y <= K[i][0]) { L = lerp(K[i - 1][1], K[i][1], (y - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); break; } }
    if (c.L === L && c.q === q) return; c.L = L; c.q = q; geo.white = q;
    rise.draw(L);
    var d = dayAt(L), i0 = Math.min(58, d | 0), v = L < c.at[c.lead] ? 0 : lerp(views[i0], views[i0 + 1], d - i0);
    count.textContent = Math.min(50, Math.round(v)).toLocaleString('en-US');
    var land = '', h = rise.now, first = Math.ceil(c.at[1] / s.step), last = Math.floor(L / s.step), up = function (y) { return n1(lerp(y, -20, q)); };
    if (last > first) {
      var from = c.yb - 1; land = 'M-2 ' + (c.H + 2) + 'L-2 ' + up(from) + 'L' + n1(geo.gate) + ' ' + up(from);
      for (i = Math.ceil(c.at[c.lead] / s.step); i <= last; i++) land += 'L' + n1(s.x[i]) + ' ' + up(s.y[i]);
      land += 'L' + n1(h.x) + ' ' + up(Math.min(h.y, from)) + 'L' + n1(h.x) + ' ' + (c.H + 2) + 'Z';
    }
    area.setAttribute('d', land);
    /* on a phone the line climbs too steeply to pass under his face, so the reel stands in front of it and folds down when the page turns white */
    var p = seg(L, c.reel.a, c.reel.b), stay = wide ? 1 : 1 - io2(seg(q, 0, .45)), e = back(p, 1.3) * stay;
    reel.style.visibility = p > .001 && stay > .001 ? 'visible' : 'hidden'; reel.style.setProperty('--up', n1((1 - e) * -88) + 'deg'); reel.style.setProperty('--say', n1((1 - out3(seg(p, .55, 1)) * stay) * 112) + '%');
    dates.forEach(function (e, j) { e.classList.toggle('on', d >= [0, JUMP - .5, 58.5][j] && L >= c.at[c.lead]); });
  }

  /* The line through the white part. Every piece starts where the last one ended, so stops and cards can come and go without counting anything. */
  function whiteRoute(vw) {
    var w = geo.w, T = $('#school99-stop'), M = $('#du-stop'), at = function (e) { return box(e, white); }, t = at($('.tiles', T)), r = t.w / 2 + w * .5 + (wide ? 24 : 13), big = at($('.big', T)), second = at($('.second', T)), slabs = $$('.slab', white), A = slabs.map(at), nA = A.length, m = at($('.tiles', M)), r2 = m.w * .6 + w * .5 + (wide ? 14 : 10);
    var h2 = at($('.projects h2')), R = vw - (wide ? 62 : 27), Lx = wide ? 80 : 30, bx = function (u) { return big.x + big.w * u; }, by = function (u) { return big.y + big.h * u; }, W1 = w * (wide ? 1.18 : .74), u1 = m.cy - r2 * 2.5;
    var list = [], K = [], pops = [], k, a, b, one41, two41, S, C;
    var put = function (on, knots) { list.push({ on: on, knots: knots }); return list.length - 1; }, tip = function () { var q = list[list.length - 1].knots; return q[q.length - 1]; };
    var key = function (y, seg, knot) { K.push([y, seg, knot]); };                                                         // when height y is at the focus of the screen, the head is at this knot
    var round = function (q, rad, soon) { a = put('back', k.behind); b = put('front', k.round); key(q.cy - rad * 1.55, a, -2); key(q.cy + rad * .1, a, -1); key(q.cy + rad * (soon ? .72 : 1.1), b, 3); key(q.cy + rad * (soon ? 1.12 : 1.7), b, 4); };      // soon: the next stop is close, so it leaves early and never has to rush
    /* 1: round the Truemeds logo */
    k = knot(t, r, w, wide ? -1 : 1, [[vw + 60, t.cy - r * 2.5, 180, w]], wide ? [[bx(1.03), by(.06), 112, w, .42, .4]] : [[R, t.cy + r * 2.2, 90, w], [R, by(.02), 90, w]]);
    round(t, r); pops.push([$('.tiles', T), a, r]);
    /* 2: through 41%: behind the sign, over the 1, behind the 4 */
    one41 = put('back', [wide ? [bx(1.03), by(.06), 112, w] : [R, by(.02), 90, w, 0, .5], [bx(.517), by(.55), 167, W1, .42, .34]]); two41 = put('front', [[bx(.517), by(.55), 167, W1], [bx(.327), by(.622), 166, W1]]);      // it changes sides in the gaps between the figures, where nothing stands over it
    key(by(wide ? .06 : .02), one41, 0);
    /* 3: down, behind the achievements, and round MICA. On a wide screen they stand in one row, on a small one left and right by turns. */
    var tall = Math.max(0, vw - 390) * .11, down = [[bx(.327), by(.622), 166, W1]], hit = [];
    if (wide) {
      down.push([bx(.045), by(1.0), 112, W1, .42, .4], [Lx, second.y + second.h * .5, 88, w, .4, .4]);
      if (nA) {
        var end = A[nA - 1], ya = end.cy + 24, half = (u1 - ya) / 2, xo = Math.min(end.r + 210, vw - 58 - half), room = Math.min(half * 1.24, vw - 58 - xo);      // out at the right, round, and back to MICA's logo
        down.push([Lx + 8, A[0].y - 30, 86, w]); A.forEach(function (q, i) { hit.push(down.push([q.cx, q.cy + (i ? 24 : 20), i ? 0 : 8, w, i ? .39 : .5, .4]) - 1); });
        if (xo > end.cx + 40) down.push([xo, ya, 0, w, .4, .39]); else down[down.length - 1] = [xo, ya, 0, w, .4, .39];
        down.push([xo + room, ya + half, 90, w, .39, .39], [xo, u1, 180, w, .39, .4]);
      }
      down.push([m.cx + r2 * 2.3, u1, 180, w]);
    } else {
      down.push([Lx, second.y - 76 - tall, 90, lerp(W1, w, .5), .46, .4], [Lx + 50, second.y - 26 - tall, 1, w, .4, .4], [R, second.y + 34, 90, w, .5, .4]); if (nA) down.push([R, A[0].y - 50, 90, w]);
      A.forEach(function (q, i) { hit.push(down.push(i % 2 ? [q.cx - 20, q.cy + 20, 6, w, .46, .4] : [q.cx + 20, q.cy + 14, 176, w, .5, .4]) - 1); down.push(i % 2 ? [R + 2, q.b + 44, 92, w, .46, .5] : [32, q.b + 24, 92, w, .46, .5]); });
      if (!nA || nA % 2 === 0) down.push([m.cx + r2 * 2, u1, 180, w, .46, .4]);
    }
    k = knot(m, r2, w, -1, down, []); a = list.length; key(by(1.05), a, 1); if (nA) { key(A[0].cy - (wide ? 130 : 0), a, hit[0]); if (nA > 1) key(A[nA - 1].cy + (wide ? 60 : 0), a, hit[nA - 1]); }
    var awards = a; round(m, r2, wide && $('.stop-mini', white)); pops.push([$('.tiles', M), a, r2]);
    /* 4: the early stops, a snake: straight across, a bend behind each logo, and back */
    var side = wide ? vw - 134 : R + 3, turn = function (q, y, dir) { return [q, y, dir > 0 ? 0 : 180, w]; };
    S = $$('.stop-mini', white).map(function (e) { var q = at(e), z = at($('.tiles', e)); return { el: e, y: q.y, b: q.b, cx: z.cx, cy: z.cy, rad: z.w / 2, dir: e.classList.contains('side-right') ? 1 : -1 }; });
    var rolls = null;
    S.forEach(function (s, i) {
      var from = tip(), was = i ? S[i - 1].cx : from[0], half = Math.min((s.b - s.y) / 2, Math.abs(s.cx - was) / 2), next = S[i + 1], q = [from], n;
      if (!i) q.push([from[0], s.y - half, 90, w], turn(from[0] + half * s.dir, s.y, s.dir));
      if (Math.abs(s.cx - half * s.dir - q[q.length - 1][0]) > 8) q.push(turn(s.cx - half * s.dir, s.y, s.dir));
      if (i && $('.ball', s.el)) rolls = { el: $('.ball', s.el), seg: list.length, from: q[q.length - 1][0] === from[0] ? 0 : q.length - 2, x: from[0], dir: s.dir };
      n = q.push([s.cx, s.cy, 90, w]) - 1; if (next) q.push(turn(s.cx - Math.min(half, Math.abs(next.cx - s.cx) / 2) * s.dir, s.b, -s.dir)); else if (s.dir < 0) q.push(turn(s.cx + half, s.b, 1), turn(side - half, s.b, 1));
      a = put('back', q); key(s.cy, a, n); pops.push([$('.tiles', s.el), a, s.rad, n]);
    });
    /* 5: past the title and once behind the cards: down at the right, along behind the middle row, and on to the way out. The cards are solid, so it shows only in the gaps between them, at the height of the films and never near a name. */
    var title = a = put('back', S.length ? [tip(), [side, h2.cy + 10, 90, w, .5, .4]] : [tip(), [Lx, h2.y - 96, 90, w], [Lx + (wide ? 230 : 120), h2.y - 44, 0, w, .52, .4], [side - (wide ? 200 : 60), h2.y - 44, 0, w], [side, h2.cy + 10, 90, w, .52, .4]]); key(h2.cy + 10, a, -1);
    C = shown().map(function (e) { var q = at($('.card-face', e)), f = at($('.screen', e)); return { y: q.y, cx: q.cx, w: q.w, b: q.b, cy: f.cy }; });
    var rows = []; C.forEach(function (q, i) { if (!i || q.y > C[i - 1].y + 8) rows.push([]); rows[rows.length - 1].push(q); });
    var kn = [tip()], from = kn[0][0], bar2 = !wide && !filters.hidden ? at(filters).b - (pairs ? 14 : 42) : 0, middle = rows[rows.length - 1 >> 1], over = middle.concat(rows[0]).reduce(function (p, q) { return Math.abs(q.cx - geo.wallX) < Math.abs(p.cx - geo.wallX) ? q : p; }).cx, x0 = from;
    if (bar2) kn.push([from, bar2, 90, w]);                  // past the filters first
    if (!wide) { x0 = rows[0][rows[0].length - 1].cx; kn.push([x0, rows[0][0].cy, 90, w, .5, .5]); }
    var dir = over > x0 ? 1 : -1, bow = Math.min(wide ? 100 : 44, Math.abs(over - x0) / 2, middle[0].b - 26 - middle[0].cy, wide ? 1e4 : middle[0].cy - middle[0].y - w / 2 - 6, middle[0].cy - (wide ? h2.cy + 20 : middle === rows[0] ? 1e4 : rows[0][0].cy));
    if (bow > 20) kn.push([x0, middle[0].cy - bow, 90, w], turn(x0 + bow * dir, middle[0].cy, dir), turn(over - bow * dir, middle[0].cy, dir), [over, middle[0].cy + bow, 90, w]); else kn.push([over, middle[0].cy, 90, w, .5, .5]);
    kn.push([over, middle[0].b - 24, 90, w]); a = put('back', kn); var land = at($('.projects-head')).y - 84 + geo.focus, late = middle[0].cy - Math.min(170, geo.vh * .19); if (bow > 20) { if (late > land - 30) key(land - 30, a, -5); key(late, a, -5); } key(late > land - 30 ? middle[0].cy + 8 : Math.min(middle[0].cy + 8, land - 12), a, -2);
    key(Math.max(middle[0].cy + 60, land + 60), a, -1);          // whoever lands here from the bar finds it gone through; it waits behind its card and goes on with the scroll
    /* 6: out through the bottom edge, above the next stop */
    var foot = white.offsetHeight, low = rows[rows.length - 1][0].b; var ex = geo.wallX;
    var out = tip(), mid = lerp(Math.max(low, out[1]), foot, .48), bend = Math.min(120, foot - mid), way = ex > out[0] ? 1 : -1, far = Math.abs(ex - out[0]) > bend * 2 + 20;
    a = put('back', [out].concat(out[1] < mid - bend - 20 ? [[out[0], mid - bend, 90, w]] : [], far ? [turn(out[0] + bend * way, mid, way), turn(ex - bend * way, mid, way)] : [], [[ex, foot, 90, w], [ex, foot + w, 90, w]])); key(foot, a, -2);
    two.set(list);
    var s = two.segs, len = function (i, j) { return s[i].from + s[i].at[j < 0 ? s[i].at.length + j : j]; }, base = pageY(white), f = geo.focus; two.title = len(title, -1);
    K = K.map(function (q) { return [base + q[0] - f, len(q[1], q[2])]; }).sort(function (p, q) { return p[1] - q[1]; }); K.unshift([Math.min(base - geo.vh * .3, K[0][0] - 160), 0]); K.push([base + foot + w - f, two.L]);
    two.pace(K, geo.max - 2);
    var pop = function (e, l, rad) { arrivals.push({ line: two, el: e, a: l - rad * 1.35, b: l + rad * .7 }); };
    pops.forEach(function (p) { pop(p[0], len(p[1], p[3] === undefined ? -1 : p[3]), p[2]); });
    /* the sign, the 1 and the 4 hop as the line goes through them, and the awards lift as it runs below */
    var number = SKP.films && SKP.films.all['forty-one']; if (number) { number.hop = number.hop || [0, 0, 0]; [[lerp(len(one41, 0), len(one41, 1), .62), 2], [lerp(len(two41, 0), len(two41, 1), .5), 1], [len(awards, 0) + 90, 0]].forEach(function (h) { arrivals.push({ line: two, a: h[0] - 130, b: h[0] + 210, hop: true, set: function (v) { number.hop[h[1]] = v; } }); }); }
    slabs.forEach(function (e, i) { var l = len(awards, hit[i]); arrivals.push({ line: two, el: e, a: l - (wide ? 230 : 170), b: l + 40 }); });
    /* the football runs ahead of the line and stops at the end of its sentence */
    if (rolls && SKP.ball) {
      var ballAt = at(rolls.el), svg = $('svg', rolls.el), path = s[rolls.seg], lay = ballAt.cx - rolls.x, gap = ballAt.w * .5 + w * .75, stopAt = path.from, h; for (var li = 0; li <= path.n && (path.x[li] - (ballAt.cx - gap * rolls.dir)) * rolls.dir < 0; li++) stopAt = path.from + li * path.step;
      var run = Math.abs(lay) - gap - 10; arrivals.push({ line: two, a: stopAt - run, b: stopAt, even: true, set: function (v) { h = -(1 - v) * run * rolls.dir; rolls.el.style.transform = v < 1 ? 'translateX(' + n1(h) + 'px)' : ''; SKP.ball.turn(svg, h / (ballAt.w * .46)); } });
    }
  }

  /* Through the wall: in front of the word, behind the edits, one bend at a time, through the gaps between them (places as in data.js: hundredths of the width, steps down). */
  function wallRoute(vw) {
    var w = geo.w, u = vw / 100, H = wall.offsetHeight, v = H / parseFloat(wall.style.getPropertyValue(wide ? '--h' : '--ph')), base = pageY(wall), f = geo.focus, list = [], K = [[base - w - f, 0]], from = [geo.wallX, -w, 90, w], s;
    (wide ? [[58.7, 42, 90], [46, 70, 180], [37.4, 84, 90], [52, 102, 0]] : [[30, 54, 90], [53, 180, 0], [80, 232, 90], [53, 287, 180], [26, 342, 90], [50, 405, 0]]).map(function (b) { return [b[0] * u, b[1] * v, b[2], w, .5, .5]; }).concat([[geo.lastX, H - 30, 90, w, .5, .5], [geo.lastX, H + w, 90, w]])
      .forEach(function (b) { list.push({ on: 'back', knots: [from, b] }); K.push([base + b[1] - f, list.length - 1]); from = b.slice(0, 4); });
    four.set(list); s = four.segs; four.pace(K.map(function (k, i) { return i ? [k[0], s[k[1]].from + s[k[1]].at[1]] : k; }), geo.max - 2);
  }

  /* The skills. From one side to the other between the groups, always on the free side of the words, then down behind the tools. */
  function canRoute(vw) {
    var w = geo.w, at = function (e) { return box(e, can); }, base = pageY(can), f = geo.focus, groups = $$('.group', can), G = groups.map(at), h2 = at($('h2', can)), H = can.offsetHeight, L = wide ? 80 : 30, R = vw - (wide ? 62 : 28), x = geo.lastX, kn = [[x, -w, 90, w]], low = h2.b, mark = [];
    function across(to, y, rad) { var d = to > x ? 1 : -1; rad = Math.min(rad, Math.abs(to - x) / 2); kn.push([x, y - rad, 90, w], [x + rad * d, y, d > 0 ? 0 : 180, w]); if (Math.abs(to - x) > rad * 2 + 8) kn.push([to - rad * d, y, d > 0 ? 0 : 180, w]); kn.push([to, y + rad, 90, w]); x = to; }
    G.forEach(function (q, i) { var y = lerp(low, q.y, .5); across(i % 2 ? R : L, y, Math.min(110, (q.y - low) * .5 - 4)); mark.push(kn.length - 1); low = q.b; });
    var next = at($('.can-tools', can)); across(geo.formX, lerp(low, next.y, .5), Math.min(110, (next.y - low) * .5 - 4)); kn.push([geo.formX, H + w, 90, w]);
    five.set([{ on: 'back', knots: kn }]); var l = five.segs[0].at, K = [[base - w - f, 0], [base - f, w]]; mark.forEach(function (j, i) { K.push([base + G[i].y - f, l[j]]); }); K.push([base + H - f, five.L - w], [base + H + w - f, five.L]); five.pace(K, geo.max - 2);
    groups.forEach(function (e, i) { arrivals.push({ line: five, el: e, a: l[mark[i]] - 150, b: l[mark[i]] + 170, even: true }); });
  }

  /* The last stop. The line falls straight down beside the card with the form and waits at the question that is next; its road goes on as a groove.
     Every answer lets it run on, and when all are there it turns in behind the card, level with the button (fill below, called by assets/forms.js). */
  var form = $('#contact-form'), card = $('.plate', form), send = $('.send', form), asks = ['#c-name', '#c-company', '#c-email', '.chip', '#c-message'].map(function (s) { return $(s, form); }), groove = null, fill = { at: 0, now: 0, from: 0, t: null, marks: [0, 0, 0, 0, 0, 0] };
  function road() { var by = parseFloat(getComputedStyle(form).getPropertyValue('--by')), c = box(card, null); return wide ? c.x - by / 2 : (c.r + D.documentElement.clientWidth) / 2; }      // on a laptop between the title and the card, on a phone in the middle of the strip at its right
  function lastRoute(vw) {
    var w = geo.w, at = function (e) { return box(e, last); }, base = pageY(last), f = geo.focus, x = geo.formX, g; if (groove) groove.remove(); groove = null;
    if (!form.offsetWidth) { var low = at($('.end-mail')).y - (wide ? 44 : 26); three.set([{ on: 'back', knots: [[x, -w, 90, w], [x, low, 90, w]] }]); three.pace([[base - w - f, 0], [base + low - f, three.L]], geo.max - 2); fill.marks = asks.map(function () { return three.L; }).concat(three.L); return; }
    var q = at(send).cy, turn = wide ? 58 : 40, way = wide ? 1 : -1, a = way > 0 ? 0 : 180, y = asks.map(function (e) { return at(e).cy; });
    three.set([
      { on: 'back', knots: [[x, -w, 90, w], [x, y[0], 90, w]] },
      { on: 'back', knots: [[x, y[0], 90, w], [x, q - turn, 90, w], [x + turn * way, q, a, w], [at(card).cx, q, a, w]] }
    ]);
    fill.marks = y.map(function (v) { return v + w; }).concat(three.L); fill.now = fill.at ? fill.marks[fill.at] : 0; fill.t = null;
    g = three.segs[1]; groove = make('path', 'r-track'); groove.setAttribute('d', strip(g, 0, g.L, 0, 0, true)); g = three.layers.back; g.insertBefore(groove, g.firstChild);
    three.pace([[base - w - f, 0], [base + y[0] - f, fill.marks[0]]], geo.max - 2);
  }
  /* the first n of the five needed answers are in: the line runs on to the next question */
  function filled(n) { if (n === fill.at) return; fill.from = Math.max(fill.now, three.drawn); fill.at = n; fill.t = calm ? null : clock.now(); if (calm) fill.now = n ? fill.marks[n] : 0; lastY = null; }
  function filling(now) {
    if (fill.t === null) return false; var to = fill.marks[fill.at], u = seg((now - fill.t) / 1000, 0, .35 + Math.abs(to - fill.from) / 1500);
    fill.now = lerp(fill.from, to, io2(u)); if (u >= 1) { fill.t = null; if (!fill.at) fill.now = 0; } return true;
  }

  function shown() { return $$('.card').filter(function (e) { return !e.hidden; }); }

  /* What the line sets off when it gets there: 0 before, 1 after, with a little overshoot. */
  function arrive() {
    arrivals.forEach(function (a) {
      var p = calm ? 1 : seg(a.line.drawn, a.a, a.b), v = a.even ? p : a.hop ? Math.sin(Math.PI * p) * (1 - p * .35) : back(p, 2.2); v = Math.round(v * 1000) / 1000;
      if (a.v !== v) { a.v = v; if (a.set) a.set(v); else a.el.style.setProperty('--p', v); }
    });
  }

  /* ---------- 5. the opening: under two seconds. The line drops through his name, pushes it apart and goes round him. ---------- */
  var t0 = null, was = 0, opened = !root.classList.contains('pre'), letters = $$('.name .lt'), far = $('.name'), hit = null;
  function apart(e) { var kp = +e.dataset.i > 4; return e.closest('.name-tall') ? (kp ? -30 : 0) : kp ? -150 : 0; }
  function opening(now, y) {
    if (calm || opened) { if (ribbon.drawn !== ribbon.L) ribbon.draw(ribbon.L, true); bubbles.open(9, now); return 1; }
    if (t0 === null) t0 = now; else if (!clock.hand && now - was > 60) t0 += now - was - 60; was = now;          // a busy phone pauses the opening, it does not skip a part of it
    var t = Math.max((now - t0) / 1000, y / (geo.vh * .2) * 2.7), all = ribbon.L + geo.start, p = seg(t, .22, 1.7), L = all * (1 - Math.pow(1 - p, 1.75));
    ribbon.draw(Math.min(L, ribbon.L), L > ribbon.L - 1); bubbles.open(t, now);
    if (hit === null && L >= geo.push) hit = t; var push = hit === null ? 0 : t - hit > .8 ? 1 : spring(t - hit); letters.forEach(function (e) { e.style.transform = 'translate(' + n1(apart(e) * (1 - push)) + 'px,0)'; });
    root.classList.remove('pre');
    if (t > 2.7) { opened = true; letters.forEach(function (e) { e.style.transform = ''; }); ribbon.draw(ribbon.L, true); }
    return seg(L, ribbon.L, all);
  }
  /* His name scrolls a little slower than he does. */
  function depth(y) { if (calm || y > geo.heroH * 1.1) return; far.style.transform = 'translateY(' + n1(y * .13) + 'px)'; }

  /* ---------- 6. stops open in place ---------- */
  $$('.stop').forEach(function (s) {
    var b = $('.open', s); if (!b || !$('.fold-in', s).textContent.trim()) return; b.hidden = false; b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', function () { var on = s.classList.toggle('is-open'); b.setAttribute('aria-expanded', String(on)); });
  });

  /* The filters. The cards that stay glide to their new places, the line draws itself again from the title down. */
  var filters = $('.filters'), redraw = null; filters.hidden = false;
  function pick(kind) {
    var cards = $$('.card'), was = cards.map(function (e) { return e.hidden ? null : e.getBoundingClientRect(); });
    $$('button', filters).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.show === kind)); });
    cards.forEach(function (e) { e.hidden = kind !== 'all' && e.dataset.kind.split(' ').indexOf(kind) < 0; });
    measure(); lastY = null; if (calm) return; redraw = { at: clock.now(), from: two.title };
    cards.forEach(function (e, i) {
      if (e.hidden || !e.animate) return; var a = was[i], b = e.getBoundingClientRect();
      e.animate(a ? [{ transformOrigin: '0 0', transform: 'translate(' + n1(a.left - b.left) + 'px,' + n1(a.top - b.top) + 'px) scale(' + Math.round(1000 * a.width / b.width) / 1000 + ')' }, { transformOrigin: '0 0', transform: 'none' }] : [{ opacity: 0 }, { opacity: 0, offset: .35 }, { opacity: 1 }], { duration: 640, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    });
  }
  filters.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && b.getAttribute('aria-pressed') !== 'true') pick(b.dataset.show); });
  D.addEventListener('click', function (e) { var a = e.target.closest('.jump'), c = a && D.getElementById(a.hash.slice(1)); if (c && c.hidden) pick('all'); });

  /* ---------- the wall: near edits drift faster than the page, far ones slower. Each one is in its place when it passes the middle. ---------- */
  var pieces = $$('.piece').map(function (e) { var d = (e.dataset.depth || '0 0').split(' ').map(Number); return { el: e, wide: d[0], phone: d[1], v: $('video', e) || $('.wall-card-art', e) }; }), chose = 0;
  function drift(y) {
    if (calm || y + geo.vh < geo.wallTop - 200 || y > geo.canTop + 200) return;
    pieces.forEach(function (p) { var d = y + geo.vh / 2 - p.y; if (Math.abs(d) < geo.vh * 1.6) p.el.style.translate = '0 ' + n1(d * -.3 * (wide ? p.wide : p.phone)) + 'px'; });
  }
  /* Only the few edits nearest the middle play: two on a phone, four on a wide screen. */
  function choose(now, y) {
    if (calm || now - chose < 240) return; chose = now; var h = geo.vh, on = panel || y + h < geo.wallTop || y > geo.canTop ? [] : pieces.map(function (p) { var r = p.v.getBoundingClientRect(); return { p: p, d: Math.abs((r.top + r.bottom) / 2 - h / 2), see: Math.min(r.bottom, h) - Math.max(r.top, 0) > r.height * .3 }; }).filter(function (q) { return q.see; }).sort(function (a, b) { return a.d - b.d; }).slice(0, phone.matches ? 2 : 4).map(function (q) { return q.p; });
    pieces.forEach(function (p) { var go = on.indexOf(p) >= 0; if (p.on !== go) { p.on = go; roll(p.v, go); } });
  }

  /* ---------- the tools: they fall in when the end of the skills is on screen ---------- */
  var pile = SKP.Pile && !calm ? new SKP.Pile(can, $('.tools')) : null, pileSeen = false;
  if (pile && 'IntersectionObserver' in W) {
    var floor = D.createElement('span'); floor.className = 'floor'; can.appendChild(floor);
    pile.list.classList.add('live'); pile.listen(); new IntersectionObserver(function (es) { pileSeen = es[es.length - 1].isIntersecting; if (!pileSeen) pile.last = 0; else if (!pile.on) pile.start(); }, { rootMargin: '0px 0px 0px 0px' }).observe(floor);
  } else pile = null;

  /* ---------- 7. films and clips play only in view ---------- */
  var phone = matchMedia('(max-width: 899px)'), films = [], seen = new Map();
  function Film(canvas) { this.c = canvas; this.name = canvas.dataset.film; this.f = SKP.films && SKP.films.all[this.name]; this.on = this.go = false; this.at = this.rest = this.f ? this.f.flat || this.f.still : 0; this.last = this.since = 0; }
  Film.prototype.size = function () { var on = this.c.parentNode, w = on.clientWidth, h = on.clientHeight, k = Math.min(Math.max(W.devicePixelRatio || 1, phone.matches ? 1 : 2), 2, Math.sqrt((phone.matches ? 640000 : 1500000) / Math.max(1, w * h))); this.w = Math.round(w * k); this.h = Math.round(h * k); return w > 0; };
  /* A film that fails keeps its still picture and never stops the page. One whose pictures are still on their way (late) waits on its still. */
  Film.prototype.paint = function () {
    if (this.dead || !this.f || !this.size()) return;
    try { if (SKP.films.paint(this.name, this.c, this.at, this.w, this.h) && !this.f.late) { this.c.parentNode.classList.add('on'); return true; } }
    catch (e) { this.dead = true; this.c.parentNode.classList.remove('on'); if (W.console) console.error('film ' + this.name + ': ' + e.message); }
  };
  $$('canvas[data-film]').forEach(function (c) { if (SKP.films && SKP.films.all[c.dataset.film]) films.push(new Film(c)); });
  if (!SKP.films || !W.WebGL2RenderingContext) { root.classList.add('no-films'); films = []; }          // the drawing itself starts later (warm), so the first screen never waits for it
  /* All the cards stand in one look, but only three films play at a time (a phone: two), and the one under the pointer or the focus as well. They take turns: a film runs on to the picture it began with, its best one,
     and stops there, and the one that has waited longest goes on. So no card stands still in the middle of a move. Each is painted thirty times a second, a part of them in every frame.
     pulse is the screen's own rhythm, lag what comes out of it, load the share of the time that goes into the painting: when the page falls behind or has to work too hard there is room for fewer, and later, if all is well, for one more again. */
  var LOT = 3, laid = 0, room = LOT, pulse = 17, lag = 17, load = 0, spent = 0, beat = 0, tired = 0, fresh = 0, patience = 9000;
  films.forEach(function (f, i) {
    f.since = i * 7 % films.length - films.length;          // the first ones to play stand apart from each other
    var e = f.c.closest('.card-face'); if (!e) return; f.hot = false;
    e.addEventListener('pointerenter', function (q) { if (q.pointerType !== 'touch') f.hot = true; }); e.addEventListener('focus', function () { f.hot = e.matches(':focus-visible'); }); ['pointerleave', 'blur'].forEach(function (n) { e.addEventListener(n, function () { f.hot = false; }); });
  });
  function measured(now, n) {
    if (clock.hand) return pulse; var dt = now - beat; beat = now; if (dt <= 0 || dt > 250) return pulse; pulse += (dt - pulse) * (dt < pulse ? .06 : .002); lag += (dt - lag) * .04; load += (spent / dt - load) * .03; spent = 0;
    if (n > 1 && (load > .42 || lag > 20 && lag > pulse * 1.4)) { fresh = now; if (!tired) tired = now; else if (now - tired > 900) { room = Math.max(phone.matches ? 1 : 2, Math.ceil(Math.min(room, n) * .6)); tired = now + 1600; patience *= 2; } }
    else { tired = 0; if (load > .3) fresh = now; if (now - fresh > patience) { fresh = now; if (room < LOT) room++; } }
    return Math.min(dt, pulse * 1.2);
  }
  function play(now) {
    if (calm || !films.length) return; var on, wait = [], most = phone.matches ? Math.min(room, 2) : room, step, gap;
    if (panel) on = films.filter(function (f) { return f.big; });
    else {
      on = films.filter(function (f) { if (!f.on) f.go = false; else if (f.hot && !f.go) { f.go = true; f.last = 0; } return f.go; }); wait = films.filter(function (f) { return f.on && !f.go; }).sort(function (a, b) { return a.since - b.since; });
      while (on.length < most && wait.length) { step = wait.shift(); step.go = true; step.last = 0; on.push(step); }
      step = films.filter(function (f) { return f.on && !f.go && f.set !== laid; })[0]; if (step) { step.at = step.rest; if (step.paint()) step.set = laid; }          // the others show the picture they rest on, drawn once at their real size
    }
    step = measured(now, on.length); gap = 33.4 * Math.max(1, on.length / (most + 2)); wait.t = performance.now();
    on.filter(function (f) { return now - f.last >= gap - 4; }).sort(function (a, b) { return a.last - b.last; }).slice(0, clock.hand ? 99 : Math.max(1, Math.ceil(on.length * step / gap - .08))).forEach(function (f) {
      var T = f.f ? f.f.length : 1, left = (f.at - f.rest + T) % T; if (f.last && f.f && !f.f.late) f.at = (f.at + Math.min(.1, (now - f.last) / 1000)) % T; f.last = now;
      if (!f.big && !f.hot && (wait.length || on.length > most) && (f.at - f.rest + T) % T < left) { f.at = f.rest; f.go = false; f.since = now; }
      f.paint();
    });
    spent = performance.now() - wait.t;
  }
  /* The first picture of a clip loads a screen and a half ahead; the wall gets all of its pictures together. */
  function dress(v) { if (v.dataset.poster) { v.poster = v.dataset.poster; v.dataset.poster = ''; } }
  if ('IntersectionObserver' in W) {
    var ahead = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { ahead.unobserve(e.target); $$('video[data-poster]', e.target).forEach(dress); } }); }, { rootMargin: '150% 0px' });
    $$('.climb, .card, .wall').forEach(function (e) { ahead.observe(e); });
  } else $$('video[data-poster]').forEach(dress);
  /* What is far from the screen lets go of its films, clips and boards (class away), so the scroll stays light on a phone. */
  if ('IntersectionObserver' in W) {
    var nearby = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('away', !e.isIntersecting); }); }, { rootMargin: '80% 0px' });
    $$('.climb, .card, .wall, .can').forEach(function (e) { nearby.observe(e); });
  }
  function stir(v) { if (!v.src && v.dataset.src) { v.src = v.dataset.src; } }
  function roll(v, go) { if (calm || !v || typeof v.play !== 'function') return; if (go) { stir(v); v.muted = true; var p = v.play(); if (p && p.catch) p.catch(function () {}); } else if (v.src && typeof v.pause === 'function') v.pause(); }
  if ('IntersectionObserver' in W) {
    var near = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting && !calm) stir(e.target); }); }, { rootMargin: '60% 0px' });
    var view = new IntersectionObserver(function (es) { es.forEach(function (e) { roll(e.target, e.isIntersecting && e.intersectionRatio > .2); }); }, { threshold: [0, .21, .5] });
    var sight = new IntersectionObserver(function (es) { es.forEach(function (e) { seen.get(e.target).on = e.isIntersecting && e.intersectionRatio > .28; }); }, { threshold: [0, .3] });          // a film plays while about a third of it is in view
    $$('video[data-src]').forEach(function (v) { if (!v.closest('.table, .wall, .panel')) { near.observe(v); view.observe(v); } });
    films.forEach(function (f) { seen.set(f.c, f); sight.observe(f.c); });
  }
  /* A pair is one clip: the first version in its left half, the finished one in its right half. The large window shows the right half (site.css);
     the small one is painted from the left half of the same picture, so the two can never drift apart. */
  function twin(v, c) {
    var g = c.getContext('2d'), on = false;
    function paint() { var w = v.videoWidth / 2, h = v.videoHeight; if (!w) return; if (c.width !== w) { c.width = w; c.height = h; } g.drawImage(v, 0, 0, w, h, 0, 0, w, h); }
    function step() { if (v.paused) { on = false; return; } paint(); if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(step); else requestAnimationFrame(step); }
    ['playing', 'timeupdate'].forEach(function (n) { v.addEventListener(n, function () { if (!on && !v.paused) { on = true; step(); } }); }); ['loadeddata', 'seeked'].forEach(function (n) { v.addEventListener(n, paint); });
  }
  /* The table on the client card: one reel after the other in front, first version and finished; behind it one board at a time turns over. */
  var bench = $('.table'), benchOn = false, benchGo = function () {};
  if (bench && !calm && 'IntersectionObserver' in W) (function () {
    var duo = $('.duo', bench), list = bench.dataset.turn ? bench.dataset.turn.split(',').map(function (t) { return t.split('|'); }) : [], at = 0, spare = null, flips = $$('.flip', bench).filter(function (e) { return $('.face-b', e); }), turn = 0;
    function fit(d, k) { var v = $('video', d), pic = 'assets/posters/' + list[k][0] + '.jpg'; v.poster = pic; v.dataset.poster = ''; v.dataset.src = v.src = 'assets/loops/' + list[k][0] + '.mp4'; $('.win-old .pane', d).style.backgroundImage = 'url(' + pic + ')'; $('.win-old .win-label', d).textContent = list[k][1]; }
    function ready(d) { var v = $('video', d); v.loop = false; twin(v, $('canvas', d)); v.addEventListener('ended', change); }
    function change() {
      var from = duo, to = spare; at = (at + 1) % list.length; duo = to; spare = from;
      $$('.win', from).forEach(function (e, i) { e.animate([{ transform: 'none' }, { transform: 'rotateY(' + (i ? 92 : 92) + 'deg)' }], { duration: 300, delay: i * 70, easing: 'cubic-bezier(.6, 0, 1, .7)', fill: 'forwards' }); });
      setTimeout(function () {
        to.hidden = false; $$('.win', to).forEach(function (e, i) { e.animate([{ transform: 'rotateY(-92deg)' }, { transform: 'none' }], { duration: 520, delay: i * 70, easing: 'cubic-bezier(.2, 1.35, .4, 1)', fill: 'backwards' }); }); if (benchOn && !panel) roll($('video', to), true);
        from.hidden = true; $$('.win', from).forEach(function (e) { e.getAnimations().forEach(function (a) { a.cancel(); }); }); fit(from, (at + 1) % list.length); $('video', from).preload = 'auto';
      }, 370);
    }
    if (list.length > 1) { ready(duo); spare = duo.cloneNode(true); $$('noscript', spare).forEach(function (e) { e.remove(); }); spare.hidden = true; duo.parentNode.appendChild(spare); fit(spare, 1); ready(spare); } else if (list.length) twin($('video', duo), $('canvas', duo));
    benchGo = function () { if (duo) $$('video', duo).forEach(function (v) { roll(v, benchOn && !panel); }); if (benchOn && list.length > 1 && $('video', spare).preload !== 'auto') $('video', spare).preload = 'auto'; };
    new IntersectionObserver(function (es) { benchOn = es[es.length - 1].isIntersecting; benchGo(); }, { threshold: .2 }).observe(bench);
    setInterval(function () {
      if (!benchOn || panel || !flips.length) return; var e = flips[turn++ % flips.length], over = e.classList.toggle('over'), up = bench.offsetWidth * .2, a = over ? 0 : 180;
      e.animate([{ transform: 'translateZ(0) rotateY(' + a + 'deg)' }, { transform: 'translateZ(' + n1(up) + 'px) rotateY(' + (a + 90) + 'deg)' }, { transform: 'translateZ(0) rotateY(' + (a + 180) + 'deg)' }], { duration: 900, easing: 'cubic-bezier(.45, 0, .2, 1)' });
    }, 1700);
  })();
  /* Get each film ready while nothing else is going on: first the drawing itself, then one film after the other. It waits while the page is being scrolled, but not for ever. */
  var tries = 0, held = 0, moved = 0;
  function warm() {
    var f = films.filter(function (f) { return !f.f.kit; })[0]; if (!f || calm || !SKP.films.ready()) return;
    if (!SKP.films.built() && tries++ < 40) { setTimeout(warm, 100); return; }
    if (performance.now() - moved < 260 && held++ < 30) { setTimeout(warm, 180); return; }
    SKP.films.early = true; f.paint(); SKP.films.early = false; f.c.parentNode.classList.remove('on'); (W.requestIdleCallback || function (g) { setTimeout(g, 300); })(warm, { timeout: 4000 });
  }

  /* ---------- 8. the small panel ---------- */
  var panel = null, asked = null, place = 0, waiting = [], others = [$('.bar'), $('main'), $('.skip')];
  $$('.panel').forEach(function (p) { p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.tabIndex = -1; $('.close', p).hidden = false; D.body.appendChild(p); });
  function raise(p, seat) { asked = seat; place = W.scrollY; panel = p; p.classList.add('show'); others.forEach(function (e) { if (e) e.inert = true; }); }
  function grow(p, from) {
    waiting = $$('video[data-src]', $('main')).filter(function (v) { return !v.paused && !v.closest('.table'); }); benchGo(); waiting.forEach(function (v) { v.pause(); });      // one thing plays at a time
    var sheet = $('.panel-in', p), a = from.getBoundingClientRect(), b = sheet.getBoundingClientRect();
    if (!calm && sheet.animate) {
      sheet.animate([{ transform: 'translate(' + n1(a.left + a.width / 2 - b.left - b.width / 2) + 'px,' + n1(a.top + a.height / 2 - b.top - b.height / 2) + 'px) scale(' + n1(100 * a.width / b.width) / 100 + ',' + n1(100 * a.height / b.height) / 100 + ')' }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2, 1.12, .3, 1)' });
      p.animate([{ '--dim': 0 }, { '--dim': 1 }], { duration: 260 });
    }
    p.focus({ preventScroll: true });
  }
  function trail(id) { try { history.pushState({ skp: id }, ''); } catch (e) { /* a file opened from disk may not allow it */ } }
  function show(card) {
    var p = D.getElementById(card.id + '-panel'), sheet = $('.panel-in', p), pic = $('.panel-film', p), src = $('.screen', card), canvas = $('canvas[data-film]', src);
    if (p.classList.contains('gallery')) { raise(p, $('.card-face', card)); shelf(p).open(); grow(p, src); return; }
    if (!pic) { pic = D.createElement('div'); pic.className = 'panel-film'; pic.style.setProperty('--ground', card.style.getPropertyValue('--ground')); var im = $('.still', src); if (im) { im = im.cloneNode(); im.removeAttribute('loading'); im.removeAttribute('id'); im.alt = ''; if (im.dataset.tall) im.src = phone.matches ? im.dataset.wide : im.dataset.tall; pic.appendChild(im); } sheet.insertBefore(pic, sheet.firstChild); }
    raise(p, $('.card-face', card));
    if (canvas && films.length && !calm) { var c = D.createElement('canvas'); c.dataset.film = canvas.dataset.film; pic.appendChild(c); var f = new Film(c), small = films.filter(function (x) { return x.c === canvas; })[0]; f.big = f.on = true; f.at = small ? small.at : f.at; films.push(f); f.paint(); }
    grow(p, src);
  }
  /* The gallery: one piece at a time. Only the piece in view plays; the ones beside it are made ready. */
  function shelf(p) {
    if (p.shelf) return p.shelf; var strip = $('.strip', p), shots = $$('.shot', strip), n = shots.length, at = 0, on = false, count = $('.g-at', p), steps = $$('.step-b', p); $('.steps-b', p).hidden = n < 2;
    shots.forEach(function (s) {
      var v = $('video', s), c = $('canvas', s), pane = $('[data-sound]', s), b; if (v && c) twin(v, c); if (!pane) return;
      b = D.createElement('button'); b.type = 'button'; b.className = 'sound'; b.textContent = 'Play with sound'; pane.parentNode.appendChild(b); s.quiet = function () { if (v.dataset.loud) { delete v.dataset.loud; v.muted = true; v.src = v.dataset.src; } };
      b.addEventListener('click', function () { if (v.dataset.loud) { if (v.paused) v.play(); else v.muted = !v.muted; return; } v.dataset.loud = '1'; v.src = pane.dataset.sound; v.muted = false; var q = v.play(); if (q && q.catch) q.catch(function () {}); });
      ['volumechange', 'emptied', 'play'].forEach(function (e) { v.addEventListener(e, function () { b.textContent = !v.dataset.loud ? 'Play with sound' : v.muted ? 'Unmute' : 'Mute'; }); });
    });
    function see(i) {
      at = clamp(i, 0, n - 1); count.textContent = at + 1 + ' / ' + n; steps[0].disabled = !at; steps[1].disabled = at === n - 1;
      shots.forEach(function (s, j) { var v = $('video', s); if (!v) return; if (Math.abs(j - at) < 2) { dress(v); if (!calm && j !== at) v.preload = 'auto'; } if (j === at && on) roll(v, true); else { if (s.quiet) s.quiet(); if (!v.paused) v.pause(); } });
    }
    function go(i, quick) { strip.scrollTo({ left: clamp(i, 0, n - 1) * strip.clientWidth, behavior: quick || calm ? 'auto' : 'smooth' }); }
    strip.addEventListener('scroll', function () { var i = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth)); if (i !== at && on) see(i); }, { passive: true });
    steps.forEach(function (b) { b.addEventListener('click', function () { go(at + +b.dataset.go); }); });
    p.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); go(at + d); } });
    W.addEventListener('resize', function () { if (on) go(at, true); });
    /* the quiet line: to the form, with the answer already given */
    $('.ask a', p).addEventListener('click', function (e) {
      e.preventDefault(); hide(true); try { history.replaceState(null, '', '#contact'); } catch (x) { /* a file opened from disk may not allow it */ }
      var c = $('input[value="A project"]', form); if (c) { c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); c.focus({ preventScroll: true }); } $('#contact').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    });
    return p.shelf = { open: function () { on = true; go(0, true); see(0); }, close: function () { on = false; see(0); go(0, true); } };
  }
  function hide(quiet) {
    if (!panel) return; var p = panel; panel = null; p.classList.remove('show'); others.forEach(function (e) { if (e) e.inert = false; });
    films = films.filter(function (f) { if (f.big) f.c.remove(); return !f.big; }); if (p.shelf) p.shelf.close();
    waiting.forEach(function (v) { roll(v, true); }); waiting = []; benchGo();
    if (Math.abs(W.scrollY - place) > 1) W.scrollTo({ top: place, behavior: 'instant' }); if (asked) asked.focus({ preventScroll: true });
    if (!quiet && history.state && history.state.skp) { hide.mine = true; history.back(); }
  }
  $$('.card').forEach(function (c) { if (D.getElementById(c.id + '-panel')) $('.card-face', c).addEventListener('click', function () { show(c); trail(c.id); }); });
  $$('.panel').forEach(function (p) {
    p.addEventListener('click', function (e) { if (e.target === p || e.target.closest('.close')) hide(); });
    p.addEventListener('wheel', function (e) { if (!e.target.closest('.panel-in')) e.preventDefault(); }, { passive: false }); p.addEventListener('touchmove', function (e) { if (!e.target.closest('.panel-in')) e.preventDefault(); }, { passive: false });
  });
  W.addEventListener('popstate', function () { if (hide.mine) { hide.mine = false; return; } hide(true); });
  D.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (panel) hide(); else menu(false); } });

  /* ---------- 9. the bar ---------- */
  var bar = $('.bar'), where = $('.where'), nav = $('#menu'), words = $('.roll-in'), places = [], said = words.textContent;
  function menu(on) { nav.classList.toggle('show', on); if (phone.matches) where.setAttribute('aria-expanded', String(on)); }
  function pill() { if (phone.matches) { where.setAttribute('aria-expanded', 'false'); where.setAttribute('aria-controls', 'menu'); } else { where.removeAttribute('aria-expanded'); where.removeAttribute('aria-controls'); } $('.vh', where).textContent = phone.matches ? 'Menu. You are at ' : 'Back to the start of '; }        // a menu on a phone, a way back up on a wide screen
  pill(); if (phone.addEventListener) phone.addEventListener('change', function () { menu(false); pill(); });
  where.addEventListener('click', function () { if (phone.matches) menu(!nav.classList.contains('show')); else { var p = places[geo.place]; if (p && p.land) p.land.scrollIntoView(); else W.scrollTo({ top: p && p.el ? pageY(p.el) - 120 : 0 }); } });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) menu(false); }); D.addEventListener('click', function (e) { if (!e.target.closest('.bar')) menu(false); });
  function marks() {
    var mid = function (e) { return box(e, null).cy; };                 // the label changes as the line gets to a stop's logo
    places = [{ y: -1, text: 'Ayush Singh' }].concat($$('.stop').map(function (s) { return { y: mid($('.tiles', s)), text: s.dataset.label, el: s }; }), [{ y: mid($('#projects h2')), text: 'Projects', el: $('#projects h2'), land: $('#projects') }, { y: pageY(wall) + geo.vh * .3, text: 'Showcase', el: wall, land: wall }, { y: pageY(can) + geo.vh * .24, text: 'Skills', el: can }, { y: pageY(last) + geo.vh * .24, text: 'Contact', el: $('#contact') }]);
    geo.whiteTop = pageY(white); geo.wallTop = pageY(wall); geo.canTop = pageY(can); geo.lastTop = pageY(last); pieces.forEach(function (p) { p.y = pageY(p.el) + p.el.offsetHeight / 2; });
  }
  function label(y) {
    var i = places.length - 1, f = y + geo.focus + geo.vh * .06; if (y < 40) i = 0; else while (i > 0 && places[i].y > f) i--;
    if (y >= geo.max - 4) i = places.length - 1;
    var on = y + 40 >= geo.lastTop ? 'black' : y + 40 >= geo.canTop ? 'white' : y + 40 >= geo.wallTop ? 'black' : y + 40 >= geo.whiteTop || geo.white > .72 ? 'white' : 'black'; if (bar.dataset.on !== on) bar.dataset.on = on;
    if (places[i].text === said) return; var up = i > (geo.place || 0); geo.place = i; said = places[i].text;
    if (words.animate && !calm) {
      var box = words.parentNode, w0 = box.offsetWidth;
      Array.prototype.slice.call(box.querySelectorAll('.roll-in')).forEach(function (el) { el.remove(); });
      words = document.createElement('span'); words.className = 'roll-in'; words.textContent = said; box.appendChild(words);
      var w1 = words.offsetWidth;
      box.animate([{ width: w0 + 'px' }, { width: w1 + 'px' }], { duration: 240, easing: 'cubic-bezier(.2,0,0,1)' });
      words.animate([{ transform: 'translateY(' + (up ? 95 : -95) + '%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.16,1,.3,1)' });
    } else words.textContent = said;
  }

  /* ---------- the loop ---------- */
  var stale = true, lastY = null;
  function frame() {
    var now = clock.now(), y = W.scrollY;
    if (stale) { stale = false; measure(); lastY = null; }
    var go = opening(now, y); if (redraw || filling(now)) lastY = null;
    if (y !== lastY || !opened) {
      if (lastY !== null) moved = performance.now(); lastY = y; var L = calm ? one.L : one.reach(y); if (!opened && !calm) L = Math.max(geo.start * go, y > 8 ? L : 0);
      one.draw(L, L >= one.L); climbDraw(y); L = calm ? two.L : two.reach(y); if (redraw) { var u = seg((now - redraw.at) / 1000, .1, .95); if (u >= 1) redraw = null; else if (L > redraw.from) L = lerp(redraw.from, L, 1 - Math.pow(1 - u, 3)); } two.draw(L, L >= two.L); L = calm ? four.L : four.reach(y); four.draw(L, L >= four.L); L = calm ? five.L : five.reach(y); five.draw(L, L >= five.L); three.draw(calm ? Math.max(fill.marks[0], fill.now) : Math.max(three.reach(y), fill.now)); arrive(); depth(y); drift(y); label(y);
    }
    if (y < geo.heroH + 120) bubbles.frame(now, y); else bubbles.rest();
    play(now); choose(now, y); if (pile && y + geo.vh > geo.canTop + 200 && y < geo.lastTop) pile.frame(now);
  }
  SKP.page = { frame: frame, room: function (n) { if (n) room = LOT = n; return { room: room, load: +load.toFixed(2), lag: +lag.toFixed(1), pulse: +pulse.toFixed(1) }; }, geo: geo, bubbles: bubbles, lines: { ribbon: ribbon, one: one, rise: rise, two: two, four: four, five: five, three: three }, pile: pile, films: function () { return films; }, show: show, hide: hide, filled: filled, calm: calm, stale: function () { stale = true; },
    open: function (p, seat) { raise(p, seat); grow(p, seat); trail(p.id); } };
  function tick() { if (!clock.hand) frame(); requestAnimationFrame(tick); }
  if ('ResizeObserver' in W) { var ro = new ResizeObserver(function () { stale = true; }); [hero, $('.journey-dark'), climb, white, wall, can, last].forEach(function (e) { ro.observe(e); }); }
  W.addEventListener('resize', function () { stale = true; });
  if (D.fonts && D.fonts.ready) D.fonts.ready.then(function () { stale = true; });
  tick();
  W.addEventListener('load', function () { setTimeout(warm, 1800); });
})();
