/* High-craft procedural animated 2D canvases for Ayush Singh's portfolio.
   Every single card (12 projects + proof + climb reel + 6 unique showcase wall cards) has its own
   bespoke composition in the exact #08080A / #17171D / #E6E6EA / #7C4DFF / #4A1FC9 / #B9A5FF / #FFFFFF palette. */
(function () {
  'use strict';
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var V = '#7C4DFF', VD = '#4A1FC9', VL = '#B9A5FF';
  var K = '#17171D', K2 = '#1D1D25', K3 = '#2A2A37', INK = '#131317';
  var W = '#FFFFFF', P = '#E6E6EA', P2 = '#D2D2DC', M = '#8E8E99', DARK_M = '#5B5B65';

  function rr(c, x, y, w, h, r, fill, stroke, lw) {
    c.beginPath(); c.roundRect(x, y, w, h, r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.stroke(); }
  }
  function dot(c, x, y, r, fill) {
    c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  function tx(c, s, x, y, col, sz, mono, align) {
    c.fillStyle = col || W;
    c.textAlign = align || 'left';
    c.font = (mono ? '600 ' : '800 ') + (sz || 14) + 'px ' + (mono ? "'Geist Mono', monospace" : 'Switzer, system-ui, sans-serif');
    c.fillText(s, x, y);
    c.textAlign = 'left';
  }
  function hardCard(c, x, y, w, h, r, fill, shadowCol, ox, oy, stroke, sw) {
    rr(c, x + (ox || 5), y + (oy || 6), w, h, r, shadowCol || VD);
    rr(c, x, y, w, h, r, fill, stroke, sw);
  }
  function gridDots(c, w, h, step, col) {
    c.fillStyle = col;
    for (var gx = step / 2; gx < w; gx += step) {
      for (var gy = step / 2; gy < h; gy += step) {
        c.fillRect(gx, gy, 2, 2);
      }
    }
  }

  var DRAW = {
    /* Giant sculptural 50+ proof graphic sitting transparently on white */
    proof: function (c, w, h, t) {
      c.clearRect(0, 0, w, h);
      var by = Math.round(h * 0.72);
      var pulse = Math.sin(t * 1.4) * 2;
      c.font = '900 ' + Math.round(h * 0.78) + 'px Switzer, system-ui, sans-serif';
      c.textBaseline = 'alphabetic';
      c.lineJoin = 'round';
      // 3-layer crisp extrusion matching hero solid type
      for (var s = 14; s >= 1; s--) {
        c.fillStyle = s > 6 ? VD : V;
        c.fillText('50+', 22 + s * 1.15, by + s * 1.3 + pulse * 0.25);
      }
      c.fillStyle = INK;
      c.fillText('50+', 22, by);
      // Crisp pill tag underneath
      hardCard(c, 26, by + 24, 412, 42, 21, W, P2, 4, 5, INK, 2.5);
      dot(c, 50, by + 45, 6, V);
      tx(c, 'SCHOOLS PITCHED · LONI–GZB–SAHIBABAD', 68, by + 50, INK, 14, true);
    },

    /* 1. School99 ERP — Live K–12 SaaS operations dashboard (proportional, crisp at card & modal sizes) */
    school99: function (c, w, h, t) {
      var s = Math.min(w / 480, h / 320);
      var ox = (w - 480 * s) / 2;
      var oy = (h - 320 * s) / 2;
      c.fillStyle = K; c.fillRect(0, 0, w, h);
      gridDots(c, w, h, 26, 'rgba(185,165,255,0.08)');
      c.save();
      c.translate(ox, oy);
      c.scale(s, s);

      var W0 = 480, H0 = 320;
      hardCard(c, 22, 20, W0 - 44, H0 - 40, 18, '#101015', '#060608', 6, 7, '#343446', 2);

      // Subtle animated sheen across the app frame
      c.save();
      c.beginPath(); c.roundRect(22, 20, W0 - 44, H0 - 40, 18); c.clip();
      var sheenX = ((t * 58) % (W0 + 220)) - 140;
      var sg = c.createLinearGradient(sheenX, 0, sheenX + 120, H0);
      sg.addColorStop(0, 'rgba(124,77,255,0)');
      sg.addColorStop(0.5, 'rgba(185,165,255,0.065)');
      sg.addColorStop(1, 'rgba(124,77,255,0)');
      c.fillStyle = sg;
      c.fillRect(sheenX, 0, 140, H0);
      c.restore();

      // Sidebar with smoothly sliding active indicator
      rr(c, 36, 34, 88, H0 - 68, 12, '#1A1A23');
      var navItems = ['ADM', 'ATT', 'FEE', 'RPT'];
      var rawIdx = (t * 0.65) % 4;
      var activeIdx = Math.floor(rawIdx);
      var frac = rawIdx - activeIdx;
      var slide = frac > 0.78 ? ((frac - 0.78) / 0.22) : 0;
      var ease = slide * slide * (3 - 2 * slide);
      var nextIdx = (activeIdx + 1) % 4;
      var pillY = activeIdx === 3 && ease > 0.5 ? 48 : 48 + (activeIdx + (activeIdx < 3 ? ease : 0)) * 44;
      rr(c, 46, pillY, 68, 30, 9, V);
      navItems.forEach(function (lbl, i) {
        var on = (ease < 0.5 ? i === activeIdx : i === nextIdx);
        if (!on) rr(c, 46, 48 + i * 44, 68, 30, 9, 'rgba(39,39,52,0.72)');
        tx(c, lbl, 80, 68 + i * 44, on ? W : M, 10, true, 'center');
      });
      // Mini status bar at bottom of sidebar
      var syncPct = 0.65 + 0.35 * Math.sin(t * 1.4);
      rr(c, 48, 240, 64, 6, 3, '#272734');
      rr(c, 48, 240, Math.round(64 * syncPct), 6, 3, VL);
      tx(c, 'SYNC', 80, 260, '#6F6F82', 8.5, true, 'center');

      // Top header with pulsing live dot
      var pulseR = 5 + (Math.sin(t * 3.4) * 0.5 + 0.5) * 4.5;
      dot(c, 150, 52, pulseR, 'rgba(34,197,94,0.28)');
      dot(c, 150, 52, 4.5, '#22C55E');
      var navStatus = ['ADMISSIONS SYNC', 'ATTENDANCE LIVE', 'FEE LEDGER OK', 'REPORTS READY'][activeIdx];
      tx(c, 'SCHOOL99 · ' + navStatus, 162, 56, VL, 10.5, true);
      tx(c, 'St. Thomas School, Loni', 144, 82, W, 18, false);

      // KPI pills with smooth micro-motion
      var att = (96.2 + Math.sin(t * 0.9) * 0.5).toFixed(1) + '%';
      rr(c, 144, 96, 134, 38, 10, '#1C1C26', '#2D2D3D', 1.5);
      tx(c, att, 156, 120, W, 16, false);
      tx(c, 'ATTEND', 222, 119, VL, 9, true);

      rr(c, 290, 96, 138, 38, 10, V);
      var feeTag = activeIdx === 2 ? 'FEES SYNCED' : 'LIVE PAID';
      tx(c, feeTag, 359, 120, W, 11, true, 'center');

      // Animated bar chart + floating peak line
      var base = [0.42, 0.68, 0.54, 0.82, 0.66, 0.94, 0.78];
      var hi = (activeIdx * 2 + 1) % 7;
      var pts = [];
      base.forEach(function (b, i) {
        var bh = Math.max(20, (b + Math.sin(t * 2.2 + i * 0.75) * 0.075) * 116);
        var bx = 148 + i * 40;
        var by = H0 - 46 - bh;
        rr(c, bx, by, 28, bh, 8, i === hi ? V : i === (hi + 1) % 7 ? VL : '#313142');
        pts.push([bx + 14, by - 5]);
      });
      // Smooth trend line gliding above the bars
      c.strokeStyle = 'rgba(185,165,255,0.68)';
      c.lineWidth = 2;
      c.beginPath();
      pts.forEach(function (p, i) { if (i === 0) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); });
      c.stroke();
      pts.forEach(function (p, i) {
        dot(c, p[0], p[1], i === hi ? 4.2 : 2.5, i === hi ? W : VL);
      });

      // Tiny animated cursor badge sweeping over active bar
      var cp = pts[hi];
      var floatY = Math.sin(t * 3.1) * 3;
      rr(c, cp[0] - 22, cp[1] - 26 + floatY, 44, 18, 9, W);
      tx(c, ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'][hi], cp[0], cp[1] - 13.5 + floatY, INK, 8.5, true, 'center');

      c.restore();
    },

    /* 2. Hospital Management ERP — Config-driven module toggles on paper */
    hms: function (c, w, h, t) {
      c.fillStyle = P; c.fillRect(0, 0, w, h);
      gridDots(c, w, h, 24, 'rgba(19,19,23,0.08)');
      var mods = [
        { k: 'OPD', sub: 'Patients & Queue' },
        { k: 'BILLING', sub: 'Invoices & Dues' },
        { k: 'LAB', sub: 'Diagnostics' },
        { k: 'AUTH', sub: 'Multi-tenant RLS' }
      ];
      mods.forEach(function (m, i) {
        var cw = (w - 86) / 2, ch = (h - 102) / 2;
        var x = 34 + (i % 2) * (cw + 18), y = 30 + Math.floor(i / 2) * (ch + 16);
        var on = Math.floor(t * 0.75 + i) % 3 !== 0;
        hardCard(c, x, y, cw, ch, 16, on ? INK : W, on ? V : '#B2B2BF', 5, 6, INK, 2.5);
        // Toggle switch
        rr(c, x + cw - 52, y + 16, 36, 20, 10, on ? V : P2);
        dot(c, x + cw - (on ? 26 : 42), y + 26, 7, W);
        tx(c, m.k, x + 16, y + ch - 30, on ? W : INK, 18, false);
        tx(c, m.sub, x + 16, y + ch - 12, on ? VL : DARK_M, 10, true);
      });
      rr(c, 34, h - 42, w - 68, 26, 13, W, INK, 2);
      tx(c, 'SUPABASE POSTGRES · 20+ FACILITIES STUDIED', w / 2, h - 25, VD, 10, true, 'center');
    },

    /* 3. MS Glass Co Website — Commercial showcase browser frame */
    msglass: function (c, w, h, t) {
      c.fillStyle = K; c.fillRect(0, 0, w, h);
      hardCard(c, 24, 22, w - 48, h - 44, 16, '#111118', '#050507', 6, 7, '#343446', 2);
      // Browser top chrome
      rr(c, 24, 22, w - 48, 32, [16, 16, 0, 0], '#22222E');
      dot(c, 44, 38, 4.5, V); dot(c, 58, 38, 4.5, VL); dot(c, 72, 38, 4.5, '#5B5B6E');
      rr(c, 98, 30, w - 160, 16, 8, '#14141C');
      tx(c, 'msglassco.com', 112, 42, M, 9.5, true);
      var sh = Math.sin(t * 1.4) * 5;
      // Glass hero block with crisp diagonal sheen
      hardCard(c, 42, 74 + sh * 0.4, w * 0.48, h - 118, 14, V, VD, 5, 6);
      c.save(); c.beginPath(); c.roundRect(42, 74 + sh * 0.4, w * 0.48, h - 118, 14); c.clip();
      c.fillStyle = 'rgba(255,255,255,0.16)';
      c.beginPath(); c.moveTo(60 + sh * 3, 60); c.lineTo(120 + sh * 3, 60); c.lineTo(20 + sh * 3, h); c.lineTo(-40 + sh * 3, h); c.closePath(); c.fill();
      c.restore();
      tx(c, 'MS GLASS', 60, h * 0.48, W, 24, false);
      tx(c, 'CO. LIVE SITE', 60, h * 0.48 + 20, '#EAE5FF', 11, true);
      rr(c, 60, h * 0.48 + 38, 118, 28, 14, INK);
      tx(c, 'GET QUOTE →', 119, h * 0.48 + 56, W, 10, true, 'center');
      // Right stacked cards
      hardCard(c, w * 0.59, 74 - sh * 0.35, w * 0.31, (h - 134) / 2, 12, W, '#5D5D6E', 4, 5);
      tx(c, 'LEAD FLOW', w * 0.615, 104 - sh * 0.35, VD, 10, true);
      tx(c, '1-Tap Call', w * 0.615, 128 - sh * 0.35, INK, 16, false);
      hardCard(c, w * 0.59, 74 + (h - 102) / 2, w * 0.31, (h - 134) / 2, 12, '#21212D', '#0A0A0E', 4, 5, '#3A3A4A', 1.5);
      tx(c, 'MOBILE', w * 0.615, 74 + (h - 102) / 2 + 30, VL, 10, true);
      tx(c, 'Fast UI', w * 0.615, 74 + (h - 102) / 2 + 54, W, 16, false);
    },

    /* 4. NXT Eleveta Media — Agency brand system card */
    nxtsite: function (c, w, h, t) {
      c.fillStyle = P; c.fillRect(0, 0, w, h);
      hardCard(c, 26, 24, w - 52, h - 48, 20, W, '#9E9EB0', 6, 7, INK, 2.5);
      // Left bold black block
      hardCard(c, 44, 42, w * 0.43, h - 84, 15, INK, V, 5, 6);
      tx(c, 'NXT', 64, h * 0.42, W, 42, false);
      tx(c, 'ELEVETA', 64, h * 0.42 + 24, VL, 13, true);
      tx(c, 'MEDIA · NCR', 64, h - 62, M, 10, true);
      // Right stacked service pills
      var svcs = ['META ADS', 'LOCAL SEO', 'WEBSITES', 'AI DECKS'];
      svcs.forEach(function (s, i) {
        var active = Math.floor(t * 1.1) % 4 === i;
        var y = 44 + i * ((h - 96) / 4);
        rr(c, w * 0.55, y, w * 0.34, 42, 21, active ? V : '#F0F0F5', active ? INK : '#C8C8D4', 2);
        tx(c, s, w * 0.72, y + 26, active ? W : INK, 11.5, true, 'center');
      });
    },

    /* 5. 50-School Outreach — Animated conversion funnel */
    outreach: function (c, w, h, t) {
      c.fillStyle = K; c.fillRect(0, 0, w, h);
      gridDots(c, w, h, 24, 'rgba(185,165,255,0.08)');
      var rows = [
        { s: '50 SCHOOLS', n: '50', p: 0.96 },
        { s: 'WHATSAPP SEQ', n: '50', p: 0.84 },
        { s: 'PITCH DECKS', n: '24', p: 0.68 },
        { s: 'LIVE DEMOS', n: '09', p: 0.52 },
        { s: 'PAYING LIVE', n: '01', p: 0.38 }
      ];
      tx(c, 'B2B OUTBOUND FUNNEL', 26, 30, VL, 10, true);
      var step = (h - 68) / 5;
      rows.forEach(function (r, i) {
        var y = 46 + i * step;
        var bw = (w - 56) * r.p;
        var on = Math.floor(t * 1.2) % 5 >= i;
        var bh = Math.min(36, step - 10);
        if (on && i === 4) hardCard(c, 26, y, Math.max(bw, 130), bh, 10, V, VD, 4, 5);
        else rr(c, 26, y, Math.max(bw, 130), bh, 10, on ? '#2C2C3D' : '#1B1B24', on ? VL : '#30303E', 1.5);
        tx(c, r.s, 40, y + bh * 0.64, on ? W : M, 10.5, true);
        if (bw > 140) tx(c, r.n, 26 + bw - 28, y + bh * 0.64, on ? (i === 4 ? W : VL) : M, 11, true);
      });
    },

    /* 6. Jewellery Retail ERP — Gold curve + HUID/GST compliance chips */
    jewellery: function (c, w, h, t) {
      c.fillStyle = P; c.fillRect(0, 0, w, h);
      hardCard(c, 26, 22, w - 52, h - 44, 18, W, '#A6A6B6', 6, 7, INK, 2.5);
      tx(c, 'VERTICAL SAAS · SCOPING', 48, 54, VD, 10.5, true);
      tx(c, 'Live Gold Rate Sync', 48, 82, INK, 22, false);
      // Shaded area under curve
      c.beginPath();
      c.moveTo(48, h - 98);
      for (var x = 0; x <= w - 96; x += 12) {
        var y = h * 0.56 - Math.sin(x / 38 + t * 1.8) * 18 - x * 0.08;
        c.lineTo(48 + x, y);
      }
      c.lineTo(w - 48, h - 98); c.closePath();
      c.fillStyle = 'rgba(124,77,255,0.16)'; c.fill();
      c.strokeStyle = V; c.lineWidth = 4; c.beginPath();
      for (var x2 = 0; x2 <= w - 96; x2 += 12) {
        var y2 = h * 0.56 - Math.sin(x2 / 38 + t * 1.8) * 18 - x2 * 0.08;
        if (x2 === 0) c.moveTo(48 + x2, y2); else c.lineTo(48 + x2, y2);
      }
      c.stroke();
      ['HUID', 'GST BILL', 'EXCHANGE'].forEach(function (b, i) {
        var cw = (w - 116) / 3;
        var active = Math.floor(t * 0.9) % 3 === i;
        rr(c, 48 + i * (cw + 10), h - 76, cw, 34, 17, active ? INK : '#F0F0F5', INK, 2);
        tx(c, b, 48 + i * (cw + 10) + cw / 2, h - 55, active ? W : INK, 10, true, 'center');
      });
    },

    /* 7. School Admission Campaigns — Trio of tilted Reel/Ad/Poster cards */
    campaigns: function (c, w, h, t) {
      c.fillStyle = K; c.fillRect(0, 0, w, h);
      gridDots(c, w, h, 28, 'rgba(255,255,255,0.06)');
      var cards = [
        { lbl: 'REEL', sub: 'Hook + CTA', fill: W, txt: INK, accent: V },
        { lbl: 'META AD', sub: 'Parent Leads', fill: V, txt: W, accent: '#FFFFFF' },
        { lbl: 'POSTER', sub: 'Admissions', fill: W, txt: INK, accent: INK }
      ];
      cards.forEach(function (cd, i) {
        var off = Math.sin(t * 1.6 + i * 1.2) * 6;
        var cw = Math.min(126, (w - 108) / 3);
        var ch = h - 76;
        var x = 36 + i * (cw + 18);
        var y = 36 + (i === 1 ? -10 : 10) + off;
        hardCard(c, x, y, cw, ch, 16, cd.fill, i === 1 ? VD : '#060609', 5, 7, INK, 2.5);
        rr(c, x + 12, y + 14, cw - 24, ch * 0.48, 10, i === 1 ? 'rgba(255,255,255,0.22)' : '#EAEAF2');
        dot(c, x + cw / 2, y + 14 + ch * 0.24, 14, cd.accent);
        tx(c, cd.lbl, x + 14, y + ch - 34, cd.txt, 14, false);
        tx(c, cd.sub, x + 14, y + ch - 16, i === 1 ? '#EAE5FF' : DARK_M, 9.5, true);
      });
    },

    /* 8. Local SEO & GBP — Interactive Maps grid + pulsing rank pin */
    gbp: function (c, w, h, t) {
      c.fillStyle = P; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#CFCFDA'; c.lineWidth = 2;
      for (var i = 0; i <= 7; i++) {
        c.beginPath(); c.moveTo(0, i * (h / 6)); c.lineTo(w, i * (h / 6)); c.stroke();
        c.beginPath(); c.moveTo(i * (w / 7), 0); c.lineTo(i * (w / 7), h); c.stroke();
      }
      // Subtle diagonal road
      c.strokeStyle = W; c.lineWidth = 10;
      c.beginPath(); c.moveTo(0, h * 0.72); c.lineTo(w, h * 0.16); c.stroke();
      var p = 20 + Math.sin(t * 2.5) * 7;
      dot(c, w * 0.52, h * 0.42, p * 2.1, 'rgba(124,77,255,0.22)');
      dot(c, w * 0.52, h * 0.42, p * 1.35, 'rgba(124,77,255,0.3)');
      hardCard(c, w * 0.52 - 24, h * 0.42 - 24, 48, 48, 24, V, VD, 0, 5, INK, 2.5);
      dot(c, w * 0.52, h * 0.42, 9, W);
      hardCard(c, 32, h - 74, w - 64, 50, 16, INK, V, 5, 5);
      tx(c, '★ 4.9 · DELHI NCR LOCAL PACK', 52, h - 44, W, 12.5, true);
    },

    /* 9. AI Proposals — Animated prompt + deck generator lines */
    studio: function (c, w, h, t) {
      c.fillStyle = K; c.fillRect(0, 0, w, h);
      hardCard(c, 28, 24, w - 56, h - 48, 18, '#13131C', VD, 5, 6, V, 2.5);
      dot(c, 54, 52, 6, V);
      tx(c, 'AI CONTENT & K–12 PROPOSALS', 68, 56, VL, 10.5, true);
      var prog = (t * 0.55) % 1;
      [
        { lbl: 'HOOK', p: 0.92, c: V },
        { lbl: 'SCRIPT', p: 0.78, c: VL },
        { lbl: 'DECK', p: 0.85, c: '#3A3A4F' },
        { lbl: 'SEND', p: 0.62, c: W }
      ].forEach(function (r, i) {
        var y = 78 + i * 44;
        rr(c, 48, y, 56, 26, 8, '#232331');
        tx(c, r.lbl, 76, y + 17, M, 9.5, true, 'center');
        var fw = Math.max(28, (w - 172) * r.p * Math.min(1, prog * 1.45 + 0.35));
        rr(c, 116, y + 3, fw, 20, 10, r.c);
      });
    },

    /* 10. Client Creatives — Overlapping RAW vs EDITED studio frame */
    clients: function (c, w, h, t) {
      c.fillStyle = P; c.fillRect(0, 0, w, h);
      var off = Math.sin(t * 1.35) * 5;
      hardCard(c, 34, 48 - off, w * 0.42, h - 78, 16, W, '#A6A6B6', 5, 6, INK, 2.5);
      tx(c, 'RAW', 52, 74 - off, DARK_M, 10.5, true);
      for (var i = 0; i < 4; i++) rr(c, 52, 92 + i * 24 - off, w * 0.3, 12, 6, '#DFDFE8');
      hardCard(c, w * 0.44, 24 + off, w * 0.48, h - 56, 18, INK, VD, 6, 7, W, 2.5);
      rr(c, w * 0.44 + 16, 48 + off, w * 0.48 - 32, h * 0.46, 12, V);
      dot(c, w * 0.68, 48 + h * 0.23 + off, 16, W);
      tx(c, 'EDITED REEL', w * 0.44 + 18, h - 56 + off, W, 13, false);
      tx(c, 'READY TO POST', w * 0.44 + 18, h - 39 + off, VL, 9.5, true);
    },

    /* 11. RBAC & Security Hardening */
    rbacs: function (c, w, h, t) {
      c.fillStyle = K; c.fillRect(0, 0, w, h);
      hardCard(c, 28, 24, w - 56, h - 48, 18, '#121219', '#050507', 5, 6, '#323244', 2);
      var items = ['ROLE-BASED ACCESS', 'FIRESTORE RULES', 'SUPABASE RLS'];
      items.forEach(function (lbl, i) {
        var pulse = Math.floor(t * 1.1) % 3 === i;
        var y = 48 + i * ((h - 96) / 3);
        hardCard(c, 48, y, w - 96, 46, 12, pulse ? V : '#1E1E29', pulse ? VD : '#0B0B10', 3, 4);
        dot(c, 72, y + 23, 8, pulse ? W : '#22C55E');
        tx(c, lbl, 92, y + 28, W, 12, true);
        tx(c, pulse ? 'VERIFIED' : 'LOCKED', w - 132, y + 28, pulse ? '#EAE5FF' : VL, 9.5, true);
      });
    },

    /* 12. Founder Scaling Playbook */
    du: function (c, w, h, t) {
      c.fillStyle = P; c.fillRect(0, 0, w, h);
      hardCard(c, 28, 24, w - 56, h - 48, 18, W, '#A6A6B6', 6, 7, INK, 2.5);
      tx(c, 'NXT · OPERATING PLAYBOOK', 48, 56, VD, 10.5, true);
      tx(c, 'Scale System', 48, 92, INK, 28, false);
      ['SCRIPTS', 'CHARTER', 'SOPs', 'RETAIN'].forEach(function (s, i) {
        var cw = (w - 118) / 4;
        var on = Math.floor(t * 0.9) % 4 === i;
        rr(c, 48 + i * (cw + 8), h - 84, cw, 38, 12, on ? V : '#EFEFF4', INK, 2);
        tx(c, s, 48 + i * (cw + 8) + cw / 2, h - 61, on ? W : INK, 9.5, true, 'center');
      });
    },

    /* ---------- 4 Unique Portrait Wall Cards (#showcase) ---------- */
    wallCard: function (c, w, h, t, key) {
      if (key === 0) {
        // School99 Mobile Dashboard
        c.fillStyle = '#15151E'; c.fillRect(0, 0, w, h);
        gridDots(c, w, h, 24, 'rgba(185,165,255,0.07)');
        hardCard(c, 18, 24, w - 36, h - 48, 22, '#0E0E14', VD, 4, 5, '#333345', 2);
        var mp = 5 + (Math.sin(t * 3.2) * 0.5 + 0.5) * 4;
        dot(c, 42, 54, mp, 'rgba(34,197,94,0.28)');
        dot(c, 42, 54, 5, '#22C55E');
        tx(c, 'SCHOOL99 · LIVE', 56, 58, VL, 10.5, true);
        tx(c, 'Daily Ops', 34, 96, W, 24, false);
        hardCard(c, 32, 118, w - 64, 96, 14, V, VD, 4, 5);
        // Sweeping glass sheen on KPI card
        c.save(); c.beginPath(); c.roundRect(32, 118, w - 64, 96, 14); c.clip();
        var kx = ((t * 95) % (w + 120)) - 90;
        c.fillStyle = 'rgba(255,255,255,0.12)';
        c.beginPath(); c.moveTo(kx, 118); c.lineTo(kx + 42, 118); c.lineTo(kx + 12, 214); c.lineTo(kx - 30, 214); c.closePath(); c.fill();
        c.restore();
        tx(c, (96.4 + Math.sin(t * 1.1) * 0.6).toFixed(1) + '%', 48, 166, W, 32, false);
        tx(c, 'ATTENDANCE & FEES SYNCED', 48, 194, '#EAE5FF', 9.2, true);
        var activeRow = Math.floor(t * 0.9) % 4;
        ['Admissions', 'Attendance', 'Marksheets', 'Receipts'].forEach(function (r, i) {
          var on = activeRow === i;
          var shift = on ? Math.sin(t * 3.1) * 1.5 : 0;
          rr(c, 32, 238 + i * 48 + shift, w - 64, 36, 10, on ? '#2B2B3C' : '#1B1B26', on ? VL : '#2D2D3E', 1.5);
          tx(c, r, 48, 261 + i * 48 + shift, W, 12, false);
          if (on) dot(c, w - 50, 256 + i * 48 + shift, 8, 'rgba(124,77,255,0.28)');
          dot(c, w - 50, 256 + i * 48 + shift, 4.5, on ? V : '#444458');
        });
      } else if (key === 1) {
        // Meta Ads Funnel
        c.fillStyle = '#181822'; c.fillRect(0, 0, w, h);
        tx(c, 'META ADS · NCR', 26, 48, VL, 11, true);
        tx(c, 'ROAS Flow', 26, 82, W, 26, false);
        var vals = [0.4, 0.62, 0.52, 0.85, 0.96];
        vals.forEach(function (v, i) {
          var bh = (v + Math.sin(t * 2 + i) * 0.05) * 180;
          rr(c, 28 + i * 44, 290 - bh, 32, bh, 8, i >= 3 ? V : '#353548');
        });
        hardCard(c, 24, 322, w - 48, 112, 16, W, VD, 4, 5);
        tx(c, 'LEAD CAMPAIGN', 40, 356, VD, 10, true);
        tx(c, 'Schools & Retail', 40, 386, INK, 18, false);
        tx(c, 'Hook → Reel → Form', 40, 412, DARK_M, 11, true);
      } else if (key === 2) {
        // Hospital ERP Spec
        c.fillStyle = '#14141B'; c.fillRect(0, 0, w, h);
        tx(c, 'MODULAR HMS', 26, 48, VL, 11, true);
        tx(c, 'Config Toggles', 26, 82, W, 24, false);
        ['OPD Queue', 'Billing', 'Lab Tests', 'Pharmacy', 'IPD Beds'].forEach(function (m, i) {
          var on = Math.floor(t * 0.9 + i) % 3 !== 0;
          var y = 116 + i * 62;
          rr(c, 24, y, w - 48, 48, 14, on ? INK : '#1E1E29', on ? VL : '#333345', 2);
          tx(c, m, 40, y + 30, W, 14, false);
          rr(c, w - 76, y + 14, 38, 20, 10, on ? V : '#38384A');
          dot(c, w - (on ? 48 : 66), y + 24, 7, W);
        });
      } else {
        // Local SEO Pack
        c.fillStyle = '#E6E6EA'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#CECEDB'; c.lineWidth = 2;
        for (var g = 0; g < 10; g++) {
          c.beginPath(); c.moveTo(0, g * 52); c.lineTo(w, g * 52); c.stroke();
          c.beginPath(); c.moveTo(g * 44, 0); c.lineTo(g * 44, h); c.stroke();
        }
        var pr = 24 + Math.sin(t * 2.4) * 7;
        dot(c, w / 2, h * 0.42, pr * 2, 'rgba(124,77,255,0.2)');
        hardCard(c, w / 2 - 26, h * 0.42 - 26, 52, 52, 26, V, VD, 0, 5, INK, 2.5);
        dot(c, w / 2, h * 0.42, 10, W);
        hardCard(c, 22, h - 134, w - 44, 106, 18, INK, V, 5, 6);
        tx(c, '★ 4.9 RATING', 38, h - 98, VL, 11, true);
        tx(c, 'Maps Top 3', 38, h - 66, W, 22, false);
        tx(c, 'GBP · DELHI NCR', 38, h - 42, M, 10, true);
      }
    }
  };

  window.AY_DRAW = DRAW;

  function renderAll(ms) {
    var t = (ms || 1400) * 0.001;
    document.querySelectorAll('canvas.c2d[data-art]').forEach(function (cv) {
      var fn = DRAW[cv.dataset.art];
      if (!fn) return;
      var ctx = cv.getContext('2d');
      if (cv.dataset.art === 'wallCard') fn(ctx, cv.width, cv.height, t, Number(cv.dataset.k || 0));
      else fn(ctx, cv.width, cv.height, t);
    });
    if (!reduced) requestAnimationFrame(renderAll);
  }
  renderAll(1400);
  document.addEventListener('DOMContentLoaded', function () { renderAll(1400); });
  requestAnimationFrame(renderAll);

  // HiDPI canvas when a project modal opens (renders immediately on frame 1)
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.card-face');
    if (!btn) return;
    var card = btn.closest('.card');
    var srcCv = card && card.querySelector('canvas[data-art]');
    var panel = card && document.getElementById(card.id + '-panel');
    var pf = panel && panel.querySelector('.panel-film');
    if (!srcCv || !pf) return;
    var c = pf.querySelector('canvas.c2d');
    if (!c) {
      c = document.createElement('canvas');
      c.width = 960; c.height = 640; c.className = 'c2d';
      c.dataset.art = srcCv.dataset.art;
      pf.appendChild(c);
    }
    var fn = DRAW[c.dataset.art];
    if (fn) fn(c.getContext('2d'), c.width, c.height, performance.now() * 0.001);
  });
})();
