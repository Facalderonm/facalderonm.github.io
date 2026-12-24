/* Background rolling circles of the Miscellany page.
   The page is about trips, so wheels roll in it. A circle rolls without slipping on a segment
   or on another circle, and a point fixed to it traces its course: cycloid, epicycloid, deltoid,
   astroid and trochoids with petals. The trace grows while the visitor scrolls. When the curve
   closes, the circle keeps rolling and the oldest part of the trace fades. In each drawing one
   color stands for the traced curve and one for the mechanism (circle, radius and track).
   The scene is a pure function of scroll. */
(function () {
  var LINE = 1.6, DOT = 3.8, TAU = 2 * Math.PI;
  var STEPS = 60;     // samples per turn of the rolling circle
  var LAP = 1050;     // scroll px for one closed curve
  var FADE = 0.5, PIECES = 18; // faded fraction of the closed curve, and its steps of opacity
  var g, C, ox, oy, R; // context, palette, centre and half width of the current drawing
  var sin = Math.sin, cos = Math.cos;

  /* ---- mechanisms: a pose has the centre c, the pen p and the turn of the circle ----
     Lengths are fractions of the half width R. A mechanism has: r radius of the rolling circle,
     turns of that circle in a closed curve, w and h half width and half height of the drawing,
     pose(q, d) at the fraction q of the closed curve with the pen at distance d * r. */

  // Circle of radius r on a fixed circle of radius a, with a / r = n / m.
  // side = 1: outside (epicycloid). side = -1: inside (hypocycloid).
  function wheel(n, m, side, dmax, tilt) {
    var k = n / m, a = 1 / Math.max(1, 1 + (side + dmax) / k), r = a / k, b = a + side * r;
    return {
      a: a, r: r, w: 1, h: 1, turns: n + side * m,
      pose: function (q, d) {
        var t = TAU * m * q, u = side * b / r * t + tilt;
        t += tilt;
        return { x: b * cos(t), y: b * sin(t), px: b * cos(t) - side * d * r * cos(u), py: b * sin(t) - side * d * r * sin(u) };
      }
    };
  }

  // Circle on the two sides of a vertical segment of length 2 pi r. At each end the circle turns
  // about the end point, so the contact never slips and the velocity has no jump.
  // The trace starts at the upper end of the segment, where the pen touches it if d = 1.
  function rail(dmax, h) {
    var r = h / (Math.PI + 1 + dmax), L = TAU * r, H = L / 2;
    return {
      rail: H, r: r, w: r * (1 + dmax), h: h, turns: 3,
      pose: function (q, d) {
        var f = TAU * 3 * q, s, x, y, e; // f: angle of the radius, s: way of the contact
        s = (f - 3 * TAU * Math.floor(f / (3 * TAU))) * r;
        if (s < L) { x = r; y = s - H; }
        else if (s < 1.5 * L) { e = (s - L) / r; x = r * cos(e); y = H + r * sin(e); }
        else if (s < 2.5 * L) { x = -r; y = 2 * L - s; }
        else { e = (s - 2.5 * L) / r; x = -r * cos(e); y = -H - r * sin(e); }
        return { x: x, y: y, px: x - d * r * cos(f), py: y - d * r * sin(f) };
      }
    };
  }

  /* ---- ink ---- */
  function soft(x, e) { return (x + Math.sqrt(x * x + e * e)) / 2; } // smooth max(x, 0)
  function stroke(col, alpha) { g.globalAlpha = alpha; g.strokeStyle = C[col]; g.lineWidth = LINE; g.stroke(); }
  function circle(x, y, r) { g.beginPath(); g.arc(ox + R * x, oy + R * y, R * r, 0, TAU); }
  function path(M, d, q0, q1) { // the grid of samples is fixed, so the cusps stay sharp
    var n = STEPS * M.turns, i = Math.floor(q0 * n) + 1, p = M.pose(q0, d);
    g.beginPath(); g.moveTo(ox + R * p.px, oy + R * p.py);
    for (; i < q1 * n; i++) { p = M.pose(i / n, d); g.lineTo(ox + R * p.px, oy + R * p.py); }
    p = M.pose(q1, d); g.lineTo(ox + R * p.px, oy + R * p.py);
  }

  // q: closed curves traced since the start. d: distance of the pen, in radii of the circle.
  function draw(M, q, d, main, second) {
    var len = 1 - soft(1 - soft(q, 0.06), 0.06), tail = q - len; // the trace grows up to a closed curve
    var gone = soft(tail, 0.02), F = FADE * gone / (gone + 0.25), P = M.pose(q, d), i, x, y;
    if (M.rail) { g.beginPath(); g.moveTo(ox, oy - R * M.rail); g.lineTo(ox, oy + R * M.rail); }
    else circle(0, 0, M.a);
    stroke(second, 0.7);
    g.lineCap = "butt";
    for (i = 0; i < PIECES; i++) { path(M, d, tail + F * i / PIECES, tail + F * (i + 1) / PIECES); stroke(main, (i + 0.5) / PIECES); }
    path(M, d, tail + F, q); stroke(main, 1);
    g.lineCap = "round";
    circle(P.x, P.y, M.r); stroke(second, 1);
    x = ox + R * P.px; y = oy + R * P.py;
    g.beginPath(); g.moveTo(ox + R * P.x, oy + R * P.y); g.lineTo(x, y); stroke(second, 1);
    g.beginPath(); g.arc(x, y, DOT, 0, TAU); g.fillStyle = C[main]; g.fill();
  }

  // Colors: 0 red, 1 blue, 2 green, 3 ochre, 4 plum. Each entry: mechanism, colors, pen range.
  var UP = -Math.PI / 2;
  var LEFT = [
    [wheel(6, 1, -1, 2.6, UP), 4, 2, 1, 2.6],   // hypotrochoid, six petals that open
    [wheel(5, 2, 1, 1, UP), 2, 4, 1, 1],        // epicycloid with five cusps in two turns
    [wheel(4, 1, -1, 1, UP), 3, 1, 1, 1],       // astroid
    [rail(1.7, 1.5), 2, 3, 1, 1.7]              // trochoid on the two sides of a segment
  ];
  var RIGHT = [
    [wheel(3, 1, -1, 1, UP), 1, 3, 1, 1],       // deltoid
    [rail(1, 1.5), 0, 1, 1, 1],                 // cycloid on the two sides of a segment
    [wheel(7, 2, -1, 2.1, UP), 4, 2, 0.9, 2.1], // hypotrochoid, seven petals in two turns
    [wheel(5, 1, 1, 1, UP), 0, 1, 1, 1]         // epicycloid with five cusps
  ];

  function column(view, scroll, list, side, speed, start, free, edge) {
    var H = view.wide ? view.height : 800; // phones change the height while they scroll
    var pitch = Math.max(3.8 * R, 0.6 * H), top = start * H - speed * scroll, i, e, y, q, d;
    for (i = Math.ceil((-1.6 * R - top) / pitch); (y = top + i * pitch) < view.height + 1.6 * R; i++) {
      e = list[((i % 4) + 4) % 4];
      ox = view.wide ? side + free * sin(i * 2.4 + start) : (side ? view.width - edge + e[0].w * R : edge - e[0].w * R);
      oy = y;
      q = (1.12 * H - y) / speed / LAP;
      d = (e[3] + e[4]) / 2 - (e[4] - e[3]) / 2 * cos(TAU * (q - 0.25) / 1.3); // petals open while the trace grows
      draw(e[0], q, d, e[1], e[2]);
    }
  }

  window.BackdropScene = {
    render: function (ctx, view, scroll, colors) {
      var m = view.margin, wide = view.wide, free;
      g = ctx; C = colors;
      R = wide ? Math.min(215, m / 2 - 16) : 170;
      free = wide ? (m / 2 - 16 - R) * 0.7 : 0;
      g.save(); g.lineCap = "round"; g.lineJoin = "round";
      column(view, scroll, LEFT, wide ? m / 2 : 0, 0.74, 0.45, free, Math.max(21, m - 12));
      column(view, scroll, RIGHT, wide ? view.width - m / 2 : 1, 0.62, 0.7, free, Math.max(21, m - 12));
      g.restore();
    }
  };
})();
