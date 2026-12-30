/* The tools he works with, as solid blocks with real weight: they tumble in, pile up, and can be pushed and thrown.
   A small solver for convex blocks: where two blocks touch (separating axis, clipped edge), then impulses, a few rounds per step.
   Without JavaScript, or with reduced motion, the same tiles simply stand in rows. */
(function () {
  'use strict';
  var SKP = window.SKP = window.SKP || {}, DT = 1 / 120, ROUNDS = 12, GRIP = .5, SLOP = .5;

  function Block(points, mass, turn) { this.local = points; this.p = points.map(function () { return [0, 0]; }); this.im = mass ? 1 / mass : 0; this.ii = mass ? 1 / turn : 0; this.x = this.y = this.a = this.vx = this.vy = this.va = 0; this.r = Math.max.apply(null, points.map(function (q) { return Math.hypot(q[0], q[1]); })); }
  Block.prototype.place = function () { var c = Math.cos(this.a), s = Math.sin(this.a), i, q; for (i = 0; i < this.p.length; i++) { q = this.local[i]; this.p[i][0] = this.x + q[0] * c - q[1] * s; this.p[i][1] = this.y + q[0] * s + q[1] * c; } };
  function bar(w, h, x, y) { var b = new Block([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], 0, 0); b.x = x; b.y = y; b.place(); return b; }

  /* The face of A that keeps B furthest away. */
  function face(A, B) {
    var best = -1e9, at = 0, nx = 0, ny = 0, P = A.p, Q = B.p, i, j;
    for (i = 0; i < P.length; i++) {
      var a = P[i], b = P[(i + 1) % P.length], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y), low = 1e9; x /= l; y /= l;
      for (j = 0; j < Q.length; j++) { var d = x * (Q[j][0] - a[0]) + y * (Q[j][1] - a[1]); if (d < low) low = d; }
      if (low > best) { best = low; at = i; nx = x; ny = y; if (best > 0) break; }
    }
    return { gap: best, i: at, x: nx, y: ny };
  }
  /* Up to two points where A and B touch. The normal runs from A to B. */
  function touch(A, B, out) {
    var f = face(A, B); if (f.gap > 0) return; var g = face(B, A); if (g.gap > 0) return;
    var flip = g.gap > f.gap + .4, R = flip ? B : A, I = flip ? A : B, h = flip ? g : f, n = R.p.length, m = I.p.length, a = R.p[h.i], b = R.p[(h.i + 1) % n], low = 1e9, k = 0, i;
    for (i = 0; i < m; i++) { var u = I.p[i], v = I.p[(i + 1) % m], d = ((v[1] - u[1]) * h.x + (u[0] - v[0]) * h.y) / Math.hypot(v[0] - u[0], v[1] - u[1]); if (d < low) { low = d; k = i; } }
    var p = I.p[k].slice(), q = I.p[(k + 1) % m].slice(), tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty); tx /= l; ty /= l;
    var s0 = (p[0] - a[0]) * tx + (p[1] - a[1]) * ty, s1 = (q[0] - a[0]) * tx + (q[1] - a[1]) * ty;
    [[p, s0, s1], [q, s1, s0]].forEach(function (e) {
      var s = e[1], o = e[2], w = e[0]; if ((s < 0 && o < 0) || (s > l && o > l)) return; var c = Math.min(l, Math.max(0, s)), t = s === o ? 0 : (c - s) / (o - s), z = e[0] === p ? q : p;
      var X = w[0] + (z[0] - w[0]) * t, Y = w[1] + (z[1] - w[1]) * t, gap = (X - a[0]) * h.x + (Y - a[1]) * h.y; if (gap > 0) return;
      out.push({ A: A, B: B, x: X, y: Y, nx: flip ? -h.x : h.x, ny: flip ? -h.y : h.y, gap: gap, pn: 0, pt: 0 });
    });
  }

  /* host: the section. list: the ul with the tiles. */
  function Pile(host, list) { this.host = host; this.list = list; this.items = Array.prototype.slice.call(list.children); this.blocks = []; this.hits = []; this.t = 0; this.tick = 0; this.last = 0; this.held = null; this.on = false; this.rest = 0; }
  Pile.prototype.size = function () {
    this.W = this.host.clientWidth; this.H = this.host.clientHeight; var T = 1200;
    this.still = [bar(this.W * 5, T, this.W / 2, this.H - this.foot() + T / 2), bar(T, this.H * 6, -T / 2, this.H / 2), bar(T, this.H * 6, this.W + T / 2, this.H / 2)]; this.wake();
  };
  /* how strongly a tile turns the right way up, in the air and among others, so its word can be read */
  Pile.prototype.air = 80; Pile.prototype.help = 200;
  Pile.prototype.foot = function () { return this.W < 900 ? 7 : 10; };
  Pile.prototype.start = function () {
    var self = this, W, small; this.list.classList.add('live'); this.size(); W = this.W; small = W < 900; this.G = small ? 2100 : 3000; this.on = true;
    var top = Math.max(0, this.H - window.innerHeight) - 90;
    this.blocks = this.items.map(function (e, i) {
      var w = e.offsetWidth, h = e.offsetHeight, c = Math.min(w, h) * .14, X = w / 2, Y = h / 2, m = w * h;
      var b = new Block([[-X + c, -Y], [X - c, -Y], [X, -Y + c], [X, Y - c], [X - c, Y], [-X + c, Y], [-X, Y - c], [-X, -Y + c]], m, m * (w * w + h * h) / 12);
      var u = (i * .618 + .22) % 1; b.el = e; b.w = X; b.h = Y; b.x = W * (.12 + .76 * u); b.y = top - b.r; b.a = ((i * .37) % 1 - .5) * .5; b.va = ((i * .53) % 1 - .5) * 2; b.vx = ((i * .71) % 1 - .5) * 160; b.at = i * (small ? .075 : .085); b.place(); return b;
    });
    this.show();
  };
  Pile.prototype.step = function () {
    var live = this.blocks.filter(function (b) { return b.at <= this.t; }, this), all = live.concat(this.still), hits = [], self = this, G = this.G, i, j, r, k;
    this.t += DT;
    live.forEach(function (b) { b.vy += G * DT; var v = Math.hypot(b.vx, b.vy); if (v > 2600) { b.vx *= 2600 / v; b.vy *= 2600 / v; } var c = Math.cos(b.a); b.va -= (b.met ? c > .35 || v < 40 ? 0 : Math.sin(b.a) * self.help : Math.sin(b.a) * self.air) * DT; b.met = false; b.va = Math.max(-16, Math.min(16, b.va * .9985)); });
    for (i = 0; i < all.length; i++) for (j = i + 1; j < all.length; j++) { var A = all[i], B = all[j]; if (!A.im && !B.im) continue; if (A.im && B.im && Math.hypot(A.x - B.x, A.y - B.y) > A.r + B.r) continue; touch(A, B, hits); }
    /* a touch that was there a moment ago starts with the push it had: that keeps a pile quiet */
    hits.forEach(function (c) {
      for (k = 0; k < self.hits.length; k++) { var o = self.hits[k]; if (o.A === c.A && o.B === c.B && Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 5) { c.pn = o.pn; c.pt = o.pt; break; } }
      var A = c.A, B = c.B, ax = c.x - A.x, ay = c.y - A.y, bx = c.x - B.x, by = c.y - B.y, tx = -c.ny, ty = c.nx, an = ax * c.ny - ay * c.nx, bn = bx * c.ny - by * c.nx, at = ax * ty - ay * tx, bt = bx * ty - by * tx, v;
      c.mn = 1 / (A.im + B.im + an * an * A.ii + bn * bn * B.ii); c.mt = 1 / (A.im + B.im + at * at * A.ii + bt * bt * B.ii);
      v = (B.vx - B.va * by - A.vx + A.va * ay) * c.nx + (B.vy + B.va * bx - A.vy - A.va * ax) * c.ny;
      c.push = Math.min(260, Math.max(0, -c.gap - SLOP) * .16 / DT) + (v < -260 ? -v * .16 : 0); hit(c, c.pn * c.nx + c.pt * tx, c.pn * c.ny + c.pt * ty);
    });
    function hit(c, x, y) { var A = c.A, B = c.B; A.vx -= x * A.im; A.vy -= y * A.im; A.va -= ((c.x - A.x) * y - (c.y - A.y) * x) * A.ii; B.vx += x * B.im; B.vy += y * B.im; B.va += ((c.x - B.x) * y - (c.y - B.y) * x) * B.ii; }
    if (this.held) this.pull();
    for (r = 0; r < ROUNDS; r++) hits.forEach(function (c) {
      var A = c.A, B = c.B, ax = c.x - A.x, ay = c.y - A.y, bx = c.x - B.x, by = c.y - B.y, x = B.vx - B.va * by - A.vx + A.va * ay, y = B.vy + B.va * bx - A.vy - A.va * ax, tx = -c.ny, ty = c.nx;
      var n0 = c.pn; c.pn = Math.max(0, n0 + c.mn * (c.push - x * c.nx - y * c.ny)); hit(c, (c.pn - n0) * c.nx, (c.pn - n0) * c.ny);
      x = B.vx - B.va * by - A.vx + A.va * ay; y = B.vy + B.va * bx - A.vy - A.va * ax; var t0 = c.pt, m = GRIP * c.pn; c.pt = Math.max(-m, Math.min(m, t0 - c.mt * (x * tx + y * ty))); hit(c, (c.pt - t0) * tx, (c.pt - t0) * ty);
    });
    this.hits = hits; var fast = 0; hits.forEach(function (c) { c.A.met = c.B.met = true; });
    live.forEach(function (b) { b.x += b.vx * DT; b.y += b.vy * DT; b.a += b.va * DT; b.place(); fast = Math.max(fast, Math.abs(b.vx), Math.abs(b.vy), Math.abs(b.va) * 40); });
    this.slow = fast < 120 && !this.held ? (this.slow || 0) + 1 : 0; var drag = this.slow > 60 ? .9 : fast < 30 && !this.held ? .97 : 1; if (drag < 1) live.forEach(function (b) { b.vx *= drag; b.vy *= drag; b.va *= drag; });      // nearly still: let it stop for good
    this.rest = fast < 12 && live.length === this.blocks.length && !this.held ? this.rest + 1 : 0;
    /* or: in the last half second nothing has moved by half a pixel. A pile that only creeps comes to its rest softly (fade, in frame). */
    if (++this.tick % 60 === 0) { var moved = this.held || live.length < this.blocks.length ? 1e9 : 0; live.forEach(function (b) { moved = Math.max(moved, Math.abs(b.x - b.ox), Math.abs(b.y - b.oy), Math.abs(b.a - b.oa) * b.r); b.ox = b.x; b.oy = b.y; b.oa = b.a; }); if (moved < .5) this.rest = 60; else if (moved < 14 && !this.fade) this.fade = 1; }
  };
  Pile.prototype.wake = function () { this.rest = this.fade = 0; };
  /* A held tile follows the pointer like something on a short, soft string. */
  Pile.prototype.pull = function () {
    var h = this.held, b = h.b, c = Math.cos(b.a), s = Math.sin(b.a), rx = h.x * c - h.y * s, ry = h.x * s + h.y * c, k = .3;
    var X = ((h.px - b.x - rx) * 15 - (b.vx - b.va * ry)) * k, Y = ((h.py - b.y - ry) * 15 - (b.vy + b.va * rx)) * k, m = 1 / (b.im + (rx * rx + ry * ry) * b.ii);
    b.vx += X * m * b.im; b.vy += Y * m * b.im; b.va += (rx * Y - ry * X) * m * b.ii;
  };
  /* The bare pointer is a round stick: it shoves what it meets. */
  Pile.prototype.shove = function (x, y, vx, vy) {
    var v = Math.min(1500, Math.hypot(vx, vy)), R = 16; if (v < 40) return; this.wake();
    this.blocks.forEach(function (b) {
      var best = -1e9, nx = 0, ny = 0, i; if (Math.hypot(b.x - x, b.y - y) > b.r + R) return;
      for (i = 0; i < b.p.length; i++) { var a = b.p[i], q = b.p[(i + 1) % b.p.length], X = q[1] - a[1], Y = a[0] - q[0], l = Math.hypot(X, Y), d = ((x - a[0]) * X + (y - a[1]) * Y) / l; if (d > best) { best = d; nx = X / l; ny = Y / l; } }
      if (best > R) return; var k = v / Math.max(1, Math.hypot(vx, vy)), rx = x - b.x, ry = y - b.y, w = (vx * k - b.vx + b.va * ry) * -nx + (vy * k - b.vy - b.va * rx) * -ny; if (w <= 0) return;
      var c = rx * -ny - ry * -nx, P = w * .8 / (b.im + c * c * b.ii); b.vx -= nx * P * b.im; b.vy -= ny * P * b.im; b.va += c * P * b.ii;
    });
  };
  Pile.prototype.show = function () {
    this.blocks.forEach(function (b) {
      var c = Math.cos(b.a), s = Math.sin(b.a), d = b.d || (b.d = parseFloat(getComputedStyle(b.el).getPropertyValue('--deep')) || 9);
      b.el.style.transform = 'translate(' + (b.x - b.w).toFixed(1) + 'px,' + (b.y - b.h).toFixed(1) + 'px) rotate(' + b.a.toFixed(4) + 'rad)';
      b.el.style.setProperty('--sx', (d * s).toFixed(1) + 'px'); b.el.style.setProperty('--sy', (d * c).toFixed(1) + 'px');      // the side always points down, however the tile lies
    });
  };
  /* Called once per picture while the section is on screen. */
  Pile.prototype.frame = function (now) {
    if (!this.on) return; var d = this.last ? Math.min(.05, (now - this.last) / 1000) : DT * 2; this.last = now; if (this.rest > 50) { this.last = 0; return; }
    if (this.fade) { this.fade -= d / 1.5; if (this.fade <= 0) { this.wake(); this.rest = 60; return; } d *= this.fade; }          // its time runs slower and slower, then stands
    this.over = Math.min(6 * DT, (this.over || 0) + d); while (this.over >= DT) { this.step(); this.over -= DT; } this.show();
  };
  Pile.prototype.listen = function () {
    var self = this, host = this.host, was = null;
    function spot(e) { var r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    host.addEventListener('pointermove', function (e) {
      var q = spot(e), t = e.timeStamp; if (self.held && e.pointerType === 'mouse' && !(e.buttons & 1)) self.held = null;      // let go outside the window
      if (self.held) { self.held.px = q[0]; self.held.py = Math.min(q[1], self.H - 10); self.wake(); }
      else if (e.pointerType === 'mouse' && self.on && was && t - was[2] < 80 && t > was[2]) self.shove(q[0], q[1], (q[0] - was[0]) / (t - was[2]) * 1000, (q[1] - was[1]) / (t - was[2]) * 1000);
      was = [q[0], q[1], t];
    });
    this.list.addEventListener('pointerdown', function (e) {
      var el = e.target.closest('li'), b = self.blocks.filter(function (b) { return b.el === el; })[0]; if (!b || !self.on) return; var q = spot(e), c = Math.cos(-b.a), s = Math.sin(-b.a), X = q[0] - b.x, Y = q[1] - b.y;
      self.held = { b: b, x: X * c - Y * s, y: X * s + Y * c, px: q[0], py: q[1] }; self.wake(); self.last = 0; try { el.setPointerCapture(e.pointerId); } catch (x) { /* the pointer may be gone already */ } if (e.pointerType === 'mouse') e.preventDefault();
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { window.addEventListener(n, function () { self.held = null; }, true); });      // wherever it is let go
  };
  SKP.Pile = Pile;
})();
