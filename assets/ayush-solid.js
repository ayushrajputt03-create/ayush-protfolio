/* Clean 3D-extruded vector SVG typography matching the exact .solid (.sf / .sl / .sd) style */
(function () {
  'use strict';
  function make3D(svg, text, opts) {
    if (!svg) return;
    var ns = 'http://www.w3.org/2000/svg';
    var lines = Array.isArray(text) ? text : [text];
    var fs = opts.fontSize || 200;
    var lh = opts.lineHeight || fs * 0.92;
    var dx = opts.dx || 1.1;
    var dy = opts.dy || 1.45;
    var depth = opts.depth || 16;
    var weight = opts.weight || 880;
    var tracking = opts.tracking || '-0.055em';
    var W = opts.width || 1800;
    var H = opts.height || Math.ceil(lines.length * lh + fs * 0.3 + depth * dy);
    var padTop = opts.padTop || 0;

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = '';

    var back = document.createElementNS(ns, 'g');
    var side = document.createElementNS(ns, 'g');
    var front = document.createElementNS(ns, 'g');

    // Smooth stepped 3D extrusion along (dx, dy)
    for (var s = depth; s >= 1; s--) {
      var cls = s > depth * 0.45 ? 'sd' : 'sl';
      lines.forEach(function (line, li) {
        var t = document.createElementNS(ns, 'text');
        t.textContent = line;
        t.setAttribute('x', String((opts.x !== undefined ? opts.x : W / 2) + s * dx));
        t.setAttribute('y', String(padTop + fs * 0.84 + li * lh + s * dy));
        t.setAttribute('text-anchor', opts.anchor || 'middle');
        t.setAttribute('font-family', 'Switzer, system-ui, sans-serif');
        t.setAttribute('font-weight', String(weight));
        t.setAttribute('font-size', String(fs));
        t.setAttribute('letter-spacing', tracking);
        t.setAttribute('stroke-linejoin', 'round');
        t.setAttribute('class', cls);
        (s > depth * 0.45 ? back : side).appendChild(t);
      });
    }

    lines.forEach(function (line, li) {
      var t = document.createElementNS(ns, 'text');
      t.textContent = line;
      t.setAttribute('x', String(opts.x !== undefined ? opts.x : W / 2));
      t.setAttribute('y', String(padTop + fs * 0.84 + li * lh));
      t.setAttribute('text-anchor', opts.anchor || 'middle');
      t.setAttribute('font-family', 'Switzer, system-ui, sans-serif');
      t.setAttribute('font-weight', String(weight));
      t.setAttribute('font-size', String(fs));
      t.setAttribute('letter-spacing', tracking);
      if (opts.halo) {
        t.setAttribute('stroke', opts.halo);
        t.setAttribute('stroke-width', '5');
        t.setAttribute('paint-order', 'stroke fill');
        t.setAttribute('stroke-linejoin', 'round');
      }
      t.setAttribute('class', 'sf');
      front.appendChild(t);
    });

    svg.appendChild(back);
    svg.appendChild(side);
    svg.appendChild(front);
  }

  function renderAll() {
    // Hero wide lockup: symmetric "AYUSH" left + wide clean center gap (0.516) + "SINGH" right
    var wide = document.querySelector('.name-wide');
    if (wide) {
      wide.setAttribute('viewBox', '0 0 1835 280');
      wide.innerHTML = '';
      var ns = 'http://www.w3.org/2000/svg';
      var parts = [
        { txt: 'AYUSH', x: 10, anchor: 'start', fs: 222, idx: 0 },
        { txt: 'SINGH', x: 1824, anchor: 'end', fs: 222, idx: 5 }
      ];
      for (var s = 18; s >= 1; s--) {
        var cls = s > 8 ? 'sd' : 'sl';
        parts.forEach(function (p) {
          var t = document.createElementNS(ns, 'text');
          t.textContent = p.txt;
          t.setAttribute('x', String(p.x + s * 1.1));
          t.setAttribute('y', String(212 + s * 1.45));
          t.setAttribute('text-anchor', p.anchor);
          t.setAttribute('font-family', 'Switzer, system-ui, sans-serif');
          t.setAttribute('font-weight', '900');
          t.setAttribute('font-size', String(p.fs));
          t.setAttribute('letter-spacing', '-0.055em');
          t.setAttribute('stroke-linejoin', 'round');
          t.setAttribute('class', cls);
          wide.appendChild(t);
        });
      }
      parts.forEach(function (p) {
        var g = document.createElementNS(ns, 'g');
        g.setAttribute('class', 'lt');
        g.setAttribute('data-i', String(p.idx));
        var t = document.createElementNS(ns, 'text');
        t.textContent = p.txt;
        t.setAttribute('x', String(p.x));
        t.setAttribute('y', '212');
        t.setAttribute('text-anchor', p.anchor);
        t.setAttribute('font-family', 'Switzer, system-ui, sans-serif');
        t.setAttribute('font-weight', '900');
        t.setAttribute('font-size', String(p.fs));
        t.setAttribute('letter-spacing', '-0.055em');
        t.setAttribute('class', 'sf');
        g.appendChild(t);
        wide.appendChild(g);
      });
    }

    // Hero tall mobile lockup: stacked "AYUSH / SINGH"
    make3D(document.querySelector('.name-tall'), ['AYUSH', 'SINGH'], {
      width: 680, height: 390, fontSize: 176, lineHeight: 158, padTop: 8, depth: 12, dx: 1.1, dy: 1.35, weight: 900
    });

    // Wall backdrop 3D wordmark
    make3D(document.querySelector('.wall h2 svg'), 'Builds', {
      width: 1400, height: 336, fontSize: 280, padTop: 8, depth: 18, dx: 1.2, dy: 1.5, weight: 900
    });

    // Achievement 3D numbers standing crisply above each tilted slab
    document.querySelectorAll('.slab svg.solid[data-num]').forEach(function (svg) {
      var isWhiteCard = svg.closest('.slab-white') !== null;
      make3D(svg, svg.dataset.num, {
        width: 280,
        height: 154,
        fontSize: 112,
        padTop: 12,
        depth: 10,
        dx: 1.05,
        dy: 1.25,
        weight: 900,
        halo: isWhiteCard ? '#FFFFFF' : null
      });
    });

    // Mount the exact SKP.ball geometric football SVG
    var ballSlot = document.querySelector('.ball');
    if (ballSlot && !ballSlot.querySelector('svg') && window.SKP && window.SKP.ball) {
      ballSlot.innerHTML = window.SKP.ball.svg();
    }
  }

  renderAll();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(renderAll);
  }
})();
