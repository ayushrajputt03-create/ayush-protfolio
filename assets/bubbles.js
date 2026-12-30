/* The bubbles in the first screen: what he works with, one logo in each. The list is in data.js; places and sizes are in site.css
   (.bubble-1 to .bubble-6), so the page is complete without this script.
   Here: the line as it bends into the edge of a bubble, the slow drift, the way a bubble gives when the mouse comes near or a finger
   taps it, and the rise on load. site.js calls size() after it has measured the page and frame() while the first screen is in view.
   Each bubble is drawn in one small canvas: the bent line, the logo, the light on top. For the browser that is far less work than
   moving four layers for each of them. */
(function () {
  'use strict';
  var SKP = window.SKP = window.SKP || {}, D = document, W = window, TAU = Math.PI * 2;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; }, unit = function (v) { return clamp(v, 0, 1); }, r2 = function (v) { return Math.round(v * 100) / 100; }, r4 = function (v) { return Math.round(v * 1e4) / 1e4; };

  /* ---------- what a bubble does to the things around it ---------- */
  /* Seen through its middle everything is straight. From HOLD of the way out it takes in more and more, up to REACH radii at the edge.
     bent(d): where in the bubble (0 middle, 1 edge) something shows that lies d radii away. glint(d): where the film mirrors it. */
  var HOLD = .46, REACH = 1.95, TABLE = [];
  (function () { for (var i = 0, p = 0; i <= 80; i++) { var d = HOLD + (REACH - HOLD) * i / 80; while (p < 1 && look(p) < d) p += .0005; TABLE.push(p); } function look(p) { var u = p < HOLD ? 0 : (p - HOLD) / (1 - HOLD); return p + (REACH - 1) * Math.pow(u, 2.3); } })();
  function bent(d) { if (d <= HOLD) return d; if (d >= REACH) return 1 + (d - REACH) * .16; var i = (d - HOLD) / (REACH - HOLD) * 80, k = i | 0; return TABLE[k] + (TABLE[k + 1] - TABLE[k]) * (i - k); }
  function glint(d) { return d < .9 ? d + .08 : .8 + .18 / (1 + 1.1 * (d - .9)); }

  /* his hair, face, ear and neck, as parts of the photo's width and height: no bubble comes over them */
  var HEAD = [[.285, .15], [.31, .045], [.43, .03], [.59, .07], [.695, .2], [.645, .44], [.61, .51], [.595, .66], [.527, .79], [.42, .655], [.35, .61], [.318, .44], [.332, .31], [.29, .28]];
  function toShape(x, y, P) {                                            // how far a point is from a closed shape, 0 inside
    var best = 1e9, inside = false, i, j, a, b, t, dx, dy;
    for (i = 0, j = P.length - 1; i < P.length; j = i++) {
      a = P[j]; b = P[i]; dx = b[0] - a[0]; dy = b[1] - a[1]; t = unit(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1));
      best = Math.min(best, Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y)); if ((a[1] > y) !== (b[1] > y) && x < dx * (y - a[1]) / dy + a[0]) inside = !inside;
    }
    return inside ? 0 : best;
  }
  function toBox(x, y, q) { return Math.hypot(Math.max(q[0] - x, x - q[2], 0), Math.max(q[1] - y, y - q[3], 0)); }

  /* ---------- the way each one moves: its own path, its own time, never in step ---------- */
  /* a, b: seconds for one swing across and down. c, d: a smaller swing on top. p to s: where in the swing it starts. w: the wobble of its shape. */
  var WAY = [
    { a: 9.1, b: 7.3, c: 5.3, d: 4.1, p: .4, q: 2.1, r: 1.2, s: 4.0, w: 3.7 }, { a: 7.7, b: 8.7, c: 4.3, d: 5.1, p: 3.3, q: .9, r: 5.0, s: 2.2, w: 3.1 },
    { a: 10.3, b: 8.1, c: 5.9, d: 4.7, p: 5.2, q: 3.7, r: 2.6, s: .3, w: 4.1 }, { a: 8.3, b: 6.7, c: 4.9, d: 3.9, p: 1.6, q: 5.4, r: 3.8, s: 1.1, w: 3.4 },
    { a: 6.9, b: 7.9, c: 4.5, d: 5.5, p: 2.5, q: 4.6, r: .7, s: 3.1, w: 2.9 }, { a: 9.7, b: 7.1, c: 5.7, d: 4.3, p: 4.4, q: 1.7, r: 5.9, s: 5.2, w: 3.9 }
  ];

  function sheet(w, h) { var c = D.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function loaded(i) { return i.complete && i.naturalWidth > 0; }
  /* a picture at just the size it is drawn, made smaller by halves so that it stays sharp */
  function shrunk(img, w, h) {
    var from = img, sw = img.naturalWidth, sh = img.naturalHeight, c, k;
    while (sw >= w * 2) { sw /= 2; sh /= 2; c = sheet(sw, sh); k = c.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(from, 0, 0, c.width, c.height); from = c; }
    c = sheet(w, h); k = c.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(from, 0, 0, c.width, c.height); return c;
  }

  SKP.bubbles = function (hero, calm) {
    var css = getComputedStyle(D.documentElement), VIOLET = css.getPropertyValue('--v').trim(), DARK = css.getPropertyValue('--vd').trim();
    var list = Array.prototype.slice.call(hero.querySelectorAll('.bubble')).map(function (el) {
      var i = +el.dataset.place - 1, st = getComputedStyle(el), film = sheet(1, 1), view = sheet(1, 1), b = { el: el, i: i, way: WAY[i % WAY.length], logo: el.querySelector('.bubble-logo img'), skin: el.querySelector('.bubble-skin'), app: !!el.querySelector('.bubble-app'), part: parseFloat(st.getPropertyValue('--logo')) || .5, back: +st.zIndex < 5,
        film: film, c: film.getContext('2d'), view: view, v: view.getContext('2d'), sign: null, light: null, half: 0, x: 0, y: 0, R: 0, lim: [], strips: [],
        sx: 0, sy: 0, ox: 0, oy: 0, vx: 0, vy: 0, p: 0, q: 0, z: 0, vp: 0, vq: 0, vz: 0, born: calm ? -1e9 : null, up: false, drawn: false, shown: true };
      view.className = 'bubble-view'; view.setAttribute('aria-hidden', 'true'); el.insertBefore(view, el.firstChild);
      [b.logo, b.skin].forEach(function (img) { if (!loaded(img)) img.addEventListener('load', function () { if (b.R && b.shown) { pictures(b); draw(b); } }); });
      return b;
    });
    var last = null, left = 0, mouse = null, phone = false, scale = 2;

    /* ---------- drawing ---------- */
    function trace(c, pts, x, y, R, f) {                                // one side of the strip after the other, every point moved to where it shows
      c.beginPath();
      for (var i = 0; i < pts.length; i += 2) { var dx = (pts[i] - x) / R, dy = (pts[i + 1] - y) / R, d = Math.hypot(dx, dy) || 1e-6, k = f(d) / d; if (i) c.lineTo(dx * k, dy * k); else c.moveTo(dx * k, dy * k); }
      c.closePath();
    }
    function film(b) {                                                   // the line, bent into the edge
      var c = b.c, x = b.x + b.ox, y = b.y + b.oy, n = b.film.width, R = b.R; b.fx = b.ox; b.fy = b.oy;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, n, n); if (!b.strips.length) return;
      c.setTransform(n / 2, 0, 0, n / 2, n / 2, n / 2); c.save(); c.beginPath(); c.arc(0, 0, .985, 0, 7); c.clip();
      /* the film mirrors the line: once near the side that faces it, once upside down on the other side, weaker */
      b.strips.forEach(function (s) { trace(c, s.far, x, y, R, glint); c.fillStyle = b.near; c.fill(); c.save(); c.scale(-1, -1); trace(c, s.far, x, y, R, glint); c.fillStyle = b.twin; c.fill(); c.restore(); });
      /* and through its edge the line itself shows, bent round */
      b.strips.forEach(function (s) { if (!s.top) return; trace(c, s.side, x, y, R, bent); c.fillStyle = DARK; c.fill(); trace(c, s.top, x, y, R, bent); c.fillStyle = VIOLET; c.fill(); });
      c.restore();
    }
    function pictures(b) {                                               // the logo and the light at the size of this bubble. The logo keeps its form and its colours
      if (!loaded(b.logo) || !loaded(b.skin)) return; var w = b.part * 2 * b.R * scale, h = w * b.logo.naturalHeight / b.logo.naturalWidth, c, k, r;
      b.sign = shrunk(b.logo, w, h); if (b.app) { c = sheet(w, h); k = c.getContext('2d'); w = c.width; h = c.height; r = w * .225; k.beginPath(); k.moveTo(r, 0); k.arcTo(w, 0, w, h, r); k.arcTo(w, h, 0, h, r); k.arcTo(0, h, 0, 0, r); k.arcTo(0, 0, w, 0, r); k.closePath(); k.clip(); k.drawImage(b.sign, 0, 0); b.sign = c; }
      b.light = shrunk(b.skin, 2.08 * b.R * scale, 2.08 * b.R * scale);
    }
    function draw(b) {
      if (!b.sign) return; var v = b.v, n = b.view.width, m = n / 2, x = m + b.ox * scale, y = m + b.oy * scale, A = 1 + b.p + b.z, E = 1 - b.p + b.z, f = b.film, s = b.sign, l = b.light;
      if (Math.abs(b.ox - b.fx) + Math.abs(b.oy - b.fy) > .3) film(b);
      v.setTransform(1, 0, 0, 1, 0, 0); v.clearRect(0, 0, n, n);
      v.setTransform(A, b.q, b.q, E, x, y); v.drawImage(f, -f.width / 2, -f.height / 2);
      v.setTransform(1, 0, 0, 1, m + (b.ox * .7 - b.vx * .035) * scale, m + (b.oy * .7 - b.vy * .035) * scale); v.drawImage(s, -s.width / 2, -s.height / 2);          // the logo hangs inside: it moves a little less than its bubble, and a little later
      v.setTransform(A, b.q, b.q, E, x, y); v.drawImage(l, -l.width / 2, -l.height / 2);
      if (!b.drawn) { b.drawn = true; b.el.classList.add('drawn'); if (b.up) b.el.style.transform = ''; }
    }

    /* ---------- where they stand, and how much room each one has ---------- */
    /* lines: the parts of the line round here, as site.js keeps them. words: boxes no bubble may touch. him: his photo's box. */
    function size(o) {
      var head = HEAD.map(function (q) { return [o.him.x + o.him.w * q[0], o.him.y + o.him.h * q[1]]; }); phone = !o.wide; scale = clamp(W.devicePixelRatio || 1, 2, 3); var most = phone ? 9 : 17;
      list.forEach(function (b) { if (b.moved) ['--cx', '--cy', '--r'].forEach(function (k) { b.el.style.removeProperty(k); }); b.moved = false; });
      list.forEach(function (b) { b.shown = b.el.offsetWidth > 0; if (b.shown) { b.R = b.el.offsetWidth / 2; b.x = b.el.offsetLeft + b.R; b.y = b.el.offsetTop + b.R; } });
      /* how much room there is for a bubble round a point: off the words, the buttons, his face, the edge of the window and the other bubbles. Its rim may just touch the line, no more. */
      function free(x, y, R, by, me) {
        var E = R * 1.07, m = Math.min(x, o.w - x, phone ? 1e9 : o.h - y) - E - 4, t = Math.min(3, R * .06), i, q; for (i = 0; i < o.words.length; i++) m = Math.min(m, toBox(x, y, o.words[i]) - E - 5); m = Math.min(m, toShape(x, y, head) - E - 6);          // E: as wide as it gets when it wobbles
        for (i = 0; i < list.length; i++) if (list[i] !== me && list[i].shown) m = Math.min(m, (Math.hypot(list[i].x - x, list[i].y - y) - list[i].R - R - 12) / 2);
        for (i = 0; i < by.length; i++) { q = by[i]; m = Math.min(m, Math.min(Math.hypot(q[0] - x, q[1] - y), Math.hypot(q[0] - x, q[1] + q[2] * .32 - y)) - q[2] - R + t); } return m;
      }
      /* its place is in the styles. When that leaves it no room, it takes the nearest one that has some, and is a little smaller if there is none. */
      function settle(b) {
        var by = [], reach = phone ? 44 : 76, want = phone ? 6 : 10, best = null, i, j, k, f, cost;
        o.lines.forEach(function (s) { for (var i = 0; i <= s.n; i++) if (Math.hypot(s.x[i] - b.x, s.y[i] - b.y) - s.w[i] / 2 < b.R + reach * 1.5 + 30) by.push([s.x[i], s.y[i], s.w[i] / 2]); });
        if (free(b.x, b.y, b.R, by, b) >= 2) return;
        for (k = 1; k > .7; k -= .1) {
          for (i = -reach; i <= reach; i += 4) for (j = -reach; j <= reach; j += 4) { f = Math.min(want, free(b.x + i, b.y + j, b.R * k, by, b)); cost = f - Math.hypot(i, j) * .05; if (!best || cost > best.cost) best = { cost: cost, f: f, x: b.x + i, y: b.y + j, R: b.R * k }; }
          if (best.f >= want * .6) break; if (k > .75) best = null;
        }
        b.x = best.x; b.y = best.y; b.R = best.R; b.moved = true;
      }
      list.forEach(function (b) { if (b.shown) settle(b); });
      list.forEach(function (b) {
        if (!b.shown) return; var R = b.R, x = b.x, y = b.y, n = Math.round(R * 2 * scale), far = 1e9, by = []; b.strips = [];
        if (b.moved) { b.el.style.setProperty('--cx', r2(x) + 'px'); b.el.style.setProperty('--cy', r2(y) + 'px'); b.el.style.setProperty('--r', r2(R) + 'px'); }
        o.lines.forEach(function (s) {
          var run = null, i, dx, dy, d, side; function close() { if (run && run.i.length > 1) b.strips.push(run); run = null; }
          for (i = 0; i <= s.n; i++) {
            dx = s.x[i] - x; dy = s.y[i] - y; d = Math.hypot(dx, dy); side = d - s.w[i] / 2; far = Math.min(far, side, Math.hypot(dx, dy + s.w[i] * .16) - s.w[i] / 2); if (side < R + most + 30) by.push([s.x[i], s.y[i], s.w[i] / 2]);
            if (side < R * 7) { (run = run || { i: [], s: s }).i.push(i); } else close();
          }
          close();
        });
        b.strips = b.strips.map(function (run) {
          var s = run.s, near = [], out = {}, R1 = R * REACH + 26;
          function shape(ids, drop) { var a = [], z = [], g = []; ids.forEach(function (i) { var h = s.w[i] / 2, o = drop * s.w[i]; a.push(s.x[i] + s.nx[i] * h, s.y[i] + s.ny[i] * h + o); z.push([s.x[i] - s.nx[i] * h, s.y[i] - s.ny[i] * h + o]); }); z.reverse().forEach(function (q) { g.push(q[0], q[1]); }); return a.concat(g); }
          run.i.forEach(function (i) { if (Math.hypot(s.x[i] - x, s.y[i] - y) - s.w[i] / 2 < R1 + 30) near.push(i); });
          out.far = shape(run.i, 0); if (!(b.back && s.on === 'front') && near.length > 1 && near[near.length - 1] - near[0] === near.length - 1) { out.top = shape(near, 0); out.side = shape(near, .16); }
          return out;
        });
        /* how far it may go from its place, in 16 directions */
        b.far = far; b.free = free(x, y, R, by, b); b.lim = []; for (var k = 0; k < 16; k++) { var ca = Math.cos(k * TAU / 16), sa = Math.sin(k * TAU / 16), l = 0; while (l < most && free(x + ca * (l + 1), y + sa * (l + 1), R, by, b) >= 0) l++; b.lim.push(l); }
        /* how far below its place it may be born: small, and never on a word, on his face or on the line. The one behind the line comes up from behind it. */
        var way = function (low) { for (var u = .08; u < 1.2; u += .08) { var Y = y + low * Math.pow(1 - u / 1.25, 3), r = R * grown(u) + 1; if (toShape(x, Y, head) < r || o.words.some(function (q) { return toBox(x, Y, q) < r; })) return false; } return true; };
        for (b.low = phone ? 34 : 58; b.low > 0; b.low -= 2) if (o.words.every(function (q) { return toBox(x, y + b.low, q) > R * .45; }) && toShape(x, y + b.low, head) > R * .45 && way(b.low) && (b.back || by.every(function (q) { return Math.hypot(q[0] - x, q[1] - y - b.low) - q[2] > R * .35; }))) break;
        /* its canvas: room for the drift and for a squash all round */
        b.half = Math.ceil(R * 1.3 + most + 2); b.film.width = b.film.height = n; b.view.width = b.view.height = Math.round(b.half * 2 * scale); b.view.style.cssText = 'left:' + r2(R - b.half) + 'px;top:' + r2(R - b.half) + 'px;width:' + b.half * 2 + 'px;height:' + b.half * 2 + 'px';
        var g = b.near = b.c.createRadialGradient(0, 0, .7, 0, 0, 1), kk = clamp(1.15 - (far - R) / (R * 3.4), .3, 1); [[0, 0], [.45, .1], [.78, .42], [.95, .95], [1, .8]].forEach(function (q) { g.addColorStop(q[0], 'rgba(146,108,255,' + r2(q[1] * kk) + ')'); });
        g = b.twin = b.c.createRadialGradient(0, 0, .74, 0, 0, 1); [[0, 0], [.4, .12], [.7, .3], [.92, .34], [1, .1]].forEach(function (q) { g.addColorStop(q[0], 'rgba(170,140,255,' + r2(q[1] * kk) + ')'); });
        pictures(b); film(b); draw(b);
      });
      last = null;
    }

    /* ---------- moving ---------- */
    var STEP = 1 / 120;
    function step(b, t) {
      var w = b.way, k = phone ? 8 : 14, X = k * (.8 * Math.sin(TAU * t / w.a + w.p) + .34 * Math.sin(TAU * t / w.c + w.r)), Y = k * (.8 * Math.sin(TAU * t / w.b + w.q) + .34 * Math.sin(TAU * t / w.d + w.s)), d, f, s, l;
      if (mouse && b.born !== null) {                                    // it gives way, softly, and never further than it has room
        var dx = b.x + b.ox - mouse.x, dy = b.y + b.oy - mouse.y; d = Math.hypot(dx, dy) || 1; f = unit(1 - (d - b.R * .3) / (b.R + 90)); f = f * f * 34; X += dx / d * f; Y += dy / d * f;
      }
      b.vx += (46 * (X - b.sx) - 6.4 * b.vx) * STEP; b.vy += (46 * (Y - b.sy) - 6.4 * b.vy) * STEP; b.sx += b.vx * STEP; b.sy += b.vy * STEP;
      l = Math.hypot(b.sx, b.sy); d = (Math.atan2(b.sy, b.sx) / TAU * 16 + 16) % 16; f = d | 0; d -= f; f = b.lim[f] * (1 - d) + b.lim[(f + 1) % 16] * d; s = l > .01 ? (f > .1 ? f * Math.tanh(l / f) / l : 0) : 1; b.ox = b.sx * s; b.oy = b.sy * s;          // the nearer to the end of its room, the slower
      /* its shape: p is wider and lower, q leans, z is bigger. A slow wobble of its own, a stretch along the way it moves, and what a tap leaves behind. */
      var v = Math.hypot(b.vx, b.vy), a = 2 * Math.atan2(b.vy, b.vx), e = Math.min(.07, v / (b.R * 9)), P = .019 * Math.sin(TAU * t / w.w + w.p) + .011 * Math.sin(TAU * t / (w.w * .61) + w.q) + e * Math.cos(a), Q = .016 * Math.sin(TAU * t / (w.w * 1.17) + w.r) + .010 * Math.sin(TAU * t / (w.w * .7) + w.s) + e * Math.sin(a);
      b.vp += (190 * (P - b.p) - 4.6 * b.vp) * STEP; b.vq += (190 * (Q - b.q) - 4.6 * b.vq) * STEP; b.vz += (240 * -b.z - 9 * b.vz) * STEP; b.p += b.vp * STEP; b.q += b.vq * STEP; b.z += b.vz * STEP;
    }
    function grown(u) { return u <= 0 ? 0 : 1 - Math.exp(-4.6 * u) * Math.cos(6.4 * u); }          // u: seconds since it was let go
    function rise(b, now) {                                              // coming up: the only time the whole element moves (or as long as its pictures are not there yet)
      if (b.up && b.drawn) return; var u = b.born === null ? 0 : (now - b.born) / 1000, g = grown(u), lift = b.low * Math.pow(1 - unit(u / 1.25), 3), x = b.drawn ? 0 : b.ox, y = b.drawn ? 0 : b.oy;
      if (b.hid !== (g <= 0)) { b.hid = g <= 0; b.el.style.visibility = b.hid ? 'hidden' : ''; }
      if (u > 2.4) { g = 1; lift = 0; b.up = true; }
      b.el.style.transform = b.up && b.drawn ? '' : 'translate3d(' + r2(x) + 'px,' + r2(y + lift) + 'px,0) scale(' + r4(Math.max(g, .001)) + ')'; b.el.style.willChange = b.up ? '' : 'transform';
    }
    /* y: how far the page is scrolled. A fast screen does not need more than about 70 pictures a second for something this slow. */
    function frame(now, y) {
      if (calm || (last !== null && now >= last && now - last < 12)) return; var dt = last === null ? 0 : clamp((now - last) / 1000, 0, .06); last = now; left += dt;
      var t = now / 1000; while (left >= STEP) { left -= STEP; for (var i = 0; i < list.length; i++) if (list[i].shown) step(list[i], t - left); }
      list.forEach(function (b) { if (!b.shown) return; rise(b, now); if (b.born !== null && !(b.y + b.half < y)) draw(b); });
    }
    /* t: seconds into the opening. They come up one after the other, from left to right, once the line has gone round him. */
    function open(t, now) { list.forEach(function (b, n) { if (b.born === null && t > 1.15 + n * .19) { b.born = now - (t > 2.6 ? 3e3 : 0); b.vp = -1.1; b.vy = -40; } }); }
    function tap(x, y) { list.forEach(function (b) { if (!b.shown || b.born === null) return; var dx = b.x + b.ox - x, dy = b.y + b.oy - y, d = Math.hypot(dx, dy), a = 2 * Math.atan2(dy, dx); if (d > b.R + 8) return; b.vp -= 2.9 * Math.cos(a); b.vq -= 2.9 * Math.sin(a); b.vz -= 1.3; if (d > 2) { b.vx += dx / d * 60; b.vy += dy / d * 60; } }); }
    if (!calm && list.length) {
      var at = function (e) { var r = hero.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      W.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') mouse = at(e); }, { passive: true }); D.documentElement.addEventListener('pointerleave', function () { mouse = null; });
      D.addEventListener('pointerdown', function (e) { var q = at(e); tap(q.x, q.y); }, { passive: true });
    }
    return { list: list, size: size, frame: frame, open: open, tap: tap, rest: function () { last = null; } };
  };
})();
