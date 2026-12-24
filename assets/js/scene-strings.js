/* Background string diagrams of the Research page.
   Five diagrams of the theory of Hopf algebras, read from top to bottom: bialgebra, antipode,
   Frobenius ladder, partial action and Yang-Baxter. They change shape while the visitor
   scrolls, always through isotopies or identities. One color stands for one object: a diagram
   in a single Hopf algebra has a single color. The scene is a pure function of scroll:
   backdrop.js calls render() and sets the size, the palette and the opacity. */
(function () {
  var N = 26;            // samples per Bezier piece
  var LINE = 1.6, GAP = 11, RING = 6.5, DOT = 3.6;
  var g, C, ox, oy, sx, sy; // context, palette, origin and scale of the current diagram
  var sin = Math.sin;

  /* ---- curves: sampled Bezier chains with a table of arc length ---- */
  function curve(a) { // a = [x0,y0, c1x,c1y,c2x,c2y,x,y, ...]
    var p = [a[0], a[1]], l = [0], v = [], x0 = a[0], y0 = a[1], L = 0, i, j, t, u, x, y;
    function tangent(t, u) {
      var dx = u * u * (a[i] - x0) + 2 * u * t * (a[i + 2] - a[i]) + t * t * (a[i + 4] - a[i + 2]);
      var dy = u * u * (a[i + 1] - y0) + 2 * u * t * (a[i + 3] - a[i + 1]) + t * t * (a[i + 5] - a[i + 3]);
      var m = Math.sqrt(dx * dx + dy * dy); v.push(dx / m, dy / m);
    }
    for (i = 2; i < a.length; i += 6) {
      if (i === 2) tangent(0, 1);
      for (j = 1; j <= N; j++) {
        t = j / N; u = 1 - t;
        x = u * u * u * x0 + 3 * u * u * t * a[i] + 3 * u * t * t * a[i + 2] + t * t * t * a[i + 4];
        y = u * u * u * y0 + 3 * u * u * t * a[i + 1] + 3 * u * t * t * a[i + 3] + t * t * t * a[i + 5];
        L += Math.sqrt(Math.pow(x - p[p.length - 2], 2) + Math.pow(y - p[p.length - 1], 2));
        p.push(x, y); l.push(L); tangent(t, u);
      }
      x0 = a[i + 4]; y0 = a[i + 5];
    }
    return { p: p, l: l, v: v, L: L };
  }
  function at(c, s) { // point and unit tangent at the fraction s of the length
    var d = s * c.L, i = 1, n = c.l.length - 1, p = c.p, v = c.v, f, h, k, dx, dy, m;
    while (i < n && c.l[i] < d) i++;
    f = (d - c.l[i - 1]) / (c.l[i] - c.l[i - 1]); h = 1 - f; k = 2 * i;
    dx = h * v[k - 2] + f * v[k]; dy = h * v[k - 1] + f * v[k + 1]; m = Math.sqrt(dx * dx + dy * dy);
    return { x: h * p[k - 2] + f * p[k], y: h * p[k - 1] + f * p[k + 1], tx: dx / m, ty: dy / m };
  }
  function cross(a, b) { // fraction of the length of a where a meets b, or -1
    var p = a.p, q = b.p, i, j, rx, ry, qx, qy, d, t, u;
    for (i = 0; i < p.length - 2; i += 2) for (j = 0; j < q.length - 2; j += 2) {
      if ((q[j + 1] < p[i + 1] && q[j + 3] < p[i + 1] && q[j + 1] < p[i + 3] && q[j + 3] < p[i + 3]) ||
        (q[j + 1] > p[i + 1] && q[j + 3] > p[i + 1] && q[j + 1] > p[i + 3] && q[j + 3] > p[i + 3])) continue; // no overlap in height
      rx = p[i + 2] - p[i]; ry = p[i + 3] - p[i + 1]; qx = q[j + 2] - q[j]; qy = q[j + 3] - q[j + 1];
      d = rx * qy - ry * qx; if (!d) continue;
      t = ((q[j] - p[i]) * qy - (q[j + 1] - p[i + 1]) * qx) / d;
      u = ((q[j] - p[i]) * ry - (q[j + 1] - p[i + 1]) * rx) / d;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return (a.l[i / 2] + t * (a.l[i / 2 + 1] - a.l[i / 2])) / a.L;
    }
    return -1;
  }

  /* ---- ink ---- */
  function X(x) { return ox + sx * x; }
  function Y(y) { return oy + sy * y; }
  function trace(c, s0, s1) { // the piece from s0 to s1, rounded through the midpoints of the samples
    var a = at(c, s0), b = at(c, s1), px = X(a.x), py = Y(a.y), i, x, y, first = true;
    g.beginPath(); g.moveTo(px, py);
    for (i = 1; i < c.l.length - 1; i++) if (c.l[i] > s0 * c.L && c.l[i] < s1 * c.L) {
      x = X(c.p[2 * i]); y = Y(c.p[2 * i + 1]);
      if (first) g.lineTo((px + x) / 2, (py + y) / 2); else g.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      px = x; py = y; first = false;
    }
    if (!first) g.quadraticCurveTo(px, py, (px + X(b.x)) / 2, (py + Y(b.y)) / 2);
    g.lineTo(X(b.x), Y(b.y));
  }
  function ink(c, col, s0, s1) {
    trace(c, s0 || 0, s1 === undefined ? 1 : s1);
    g.strokeStyle = C[col]; g.lineWidth = LINE; g.stroke();
  }
  function over(c, col, under) { // draw c above the strings in the list
    var i, s, h = 15 / c.L;
    for (i = 0; i < under.length; i++) {
      s = cross(c, under[i]); if (s < 0) continue;
      g.globalCompositeOperation = "destination-out"; g.lineCap = "butt"; g.lineWidth = GAP;
      trace(c, Math.max(0, s - h), Math.min(1, s + h)); g.stroke();
      g.globalCompositeOperation = "source-over"; g.lineCap = "round";
    }
    ink(c, col);
  }
  function dot(x, y, col) { g.beginPath(); g.arc(X(x), Y(y), DOT, 0, 7); g.fillStyle = C[col]; g.fill(); }
  function ring(p, col) {
    g.beginPath(); g.arc(X(p.x), Y(p.y), RING, 0, 7);
    g.globalCompositeOperation = "destination-out"; g.fill();
    g.globalCompositeOperation = "source-over"; g.strokeStyle = C[col]; g.lineWidth = LINE; g.stroke();
  }
  function drop(x0, y0, x1, y1) { // string with vertical ends
    var h = (y1 - y0) * 0.45; return curve([x0, y0, x0, y0 + h, x1, y1 - h, x1, y1]);
  }

  /* ---- the diagrams, in a box of about 280 x 600, centre at 0,0 ---- */

  // Bialgebra: the coproduct of a product. The braiding slides along the strings.
  function bialgebra(t, k) {
    var a = sin(t), d = 80 + 18 * a, y1 = -122 + 34 * sin(t + 1.9), y2 = 122 + 34 * sin(t + 0.6);
    var yc = 46 * sin(t + 1.2), th = 0.6 + 0.12 * a, h = 40, vx = h * sin(th), vy = h * Math.cos(th);
    var K = 46, O = 64 - 12 * a;
    var A = curve([-d, y1, -d + K, y1, -vx, yc - vy, 0, yc, vx, yc + vy, d - K, y2, d, y2]);
    var B = curve([d, y1, d - K, y1, vx, yc - vy, 0, yc, -vx, yc + vy, -d + K, y2, -d, y2]);
    ink(drop(-60, -300, -d, y1), k[0]); ink(drop(60, -300, d, y1), k[0]);
    ink(curve([-d, y1, -d - O, y1, -d - O, y2, -d, y2]), k[0]);
    ink(curve([d, y1, d + O, y1, d + O, y2, d, y2]), k[0]);
    ink(B, k[0]); over(A, k[0], [B]);
    ink(drop(-d, y2, -60, 300), k[0]); ink(drop(d, y2, 60, 300), k[0]);
  }

  // Antipode: x1 S(x2) x3. The feet of the middle string slide over the top and the bottom.
  function antipode(t, k) {
    var w = 98 + 24 * sin(t + 0.8), h = 142 - 14 * sin(t + 0.8), q = 0.5523, H = 95;
    var loop = curve([0, -h, w * q, -h, w, -h * q, w, 0, w, h * q, w * q, h, 0, h,
      -w * q, h, -w, h * q, -w, 0, -w, -h * q, -w * q, -h, 0, -h]);
    var u = 0.15 * sin(t), P = at(loop, u < 0 ? 1 + u : u), Q = at(loop, 0.5 + 0.15 * sin(t + 0.9)), M, s;
    ink(loop, k[0]);
    M = curve([P.x, P.y, P.x - P.ty * H, P.y + P.tx * H, Q.x - Q.ty * H, Q.y + Q.tx * H, Q.x, Q.y]);
    s = 0.5 + 0.2 * sin(t + 2.2);
    ink(M, k[0]); ring(at(M, s), k[0]);
    ink(drop(0, -300, 0, -h), k[0]); ink(drop(0, h, 0, 300), k[0]);
  }

  // Frobenius ladder: each bridge tilts from one side of the identity to the other.
  // Three modules, and two algebras that act on them through the bridges.
  function frobenius(t, k) {
    var i, S = [], b = 14 * sin(t + 0.5);
    for (i = -1; i < 2; i++) S.push(curve([i * 80, -300, i * 80, -200, i * (108 + b), -120, i * (108 + b), 0,
      i * (108 + b), 120, i * 80, 200, i * 80, 300]));
    function bridge(A, B, s, r, col) {
      var P = at(A, s + r), Q = at(B, s - r), e = 70;
      ink(curve([P.x, P.y, P.x + e, P.y, Q.x - e, Q.y, Q.x, Q.y]), col);
    }
    for (i = 0; i < 3; i++) ink(S[i], k[i]);
    bridge(S[0], S[1], 0.29, 0.09 * sin(t), k[3]);
    bridge(S[1], S[2], 0.5, 0.09 * sin(t + 2.1), k[4]);
    bridge(S[0], S[1], 0.71, 0.09 * sin(t + 4.2), k[3]);
  }

  // Partial action: h.(k.a) = (h1.1)(h2 k.a). The unit starts inside the arch of h.
  // One color for the Hopf algebra and one for the algebra.
  function partial(t, k) {
    var a = sin(t), y1 = -165 + 16 * sin(t + 1), w = 52 + 9 * a, hx = -78, ux = -70, uy = -78 + 28 * sin(t + 2.4);
    var my = -30 + 30 * sin(t + 0.3), mx = 24, ax = 122, f2 = 66 + 40 * sin(t + 2.2), yb = 190 + 14 * a;
    var one = curve([ux, uy, ux, yb - 70, -30, yb, 26, yb]), F = at(one, 0.42 + 0.15 * sin(t + 1.2)), v1 = F.y - y1, v2 = my - y1;
    ink(drop(hx, -300, hx, y1), k[0]);
    ink(curve([hx, y1, hx - w * 0.55, y1, hx - w, y1 + 0.2 * v1, hx - w, y1 + 0.5 * v1,
      hx - w, y1 + 0.82 * v1, F.x - F.ty * 45, F.y + F.tx * 45, F.x, F.y]), k[0]);
    ink(curve([hx, y1, hx + w * 0.7, y1, mx - 38, y1 + 0.2 * v2, mx - 38, y1 + 0.58 * v2,
      mx - 38, y1 + 0.84 * v2, mx - 24, my, mx, my]), k[0]);
    ink(curve([42, -300, 42, -210, 64, my - 120, 64, my - 45, 64, my - 20, mx + 22, my, mx, my]), k[0]);
    ink(curve([mx, my, mx, my + 50, ax - 60, f2, ax, f2]), k[0]);
    ink(one, k[1]); dot(ux, uy, k[1]);
    ink(curve([112, -300, 112, -190, ax, -110, ax, f2, ax, f2 + 0.6 * (yb - f2), 84, yb, 26, yb]), k[1]);
    ink(drop(26, yb, 26, 300), k[1]);
  }

  // Yang-Baxter: the middle string slides through the crossing of the other two, over one and
  // under the other. The three crossings have the same sign.
  function yangBaxter(t, k) {
    var B = 104 * sin(t), yc = 30 * sin(t + 1.3), th = 0.75 + 0.14 * sin(t + 0.6), h = 78, vx = h * sin(th), vy = h * Math.cos(th);
    var A = curve([-96, -300, -96, -190, -vx, yc - vy, 0, yc, vx, yc + vy, 96, 190, 96, 300]);
    var D = curve([96, -300, 96, -190, vx, yc - vy, 0, yc, -vx, yc + vy, -96, 190, -96, 300]);
    var M = curve([0, -300, 0, -190, B, yc - 130, B, yc, B, yc + 130, 0, 190, 0, 300]);
    var s1 = cross(D, M), s2 = cross(D, A), e = 14 / D.L;
    var r = Math.sqrt((s1 - s2) * (s1 - s2) + e * e) / 2, mid = (s1 + s2) / 2; // smooth when s1 passes s2
    var f = Math.max(0, Math.min(1, (2 * r * D.L - 34) / 60)), half = r * f * f * (3 - 2 * f);
    var c = r + (1 - f) * 9 / D.L; // close crossings share one gap
    ink(D, k[1], 0, mid - c); ink(D, k[1], mid + c, 1);
    g.lineCap = "butt";
    if (half > 0) ink(D, k[1], mid - half, mid + half); // the piece between two close crossings fades to nothing
    g.lineCap = "round";
    over(M, k[2], [D]); over(A, k[0], [D, M]);
  }

  // Colors: 0 red, 1 blue, 2 green, 3 ochre, 4 plum.
  var LEFT = [[yangBaxter, [4, 0, 2]], [partial, [2, 1]], [bialgebra, [0]], [antipode, [3]], [frobenius, [1, 2, 4, 3, 0]]];
  var RIGHT = [[antipode, [1]], [frobenius, [4, 2, 0, 3, 1]], [yangBaxter, [1, 3, 0]], [partial, [4, 3]], [bialgebra, [2]]];

  function column(view, scroll, list, side, speed, start, free) {
    var H = view.wide ? view.height : 800; // phones change the height while they scroll
    var pitch = Math.max(800 * sy, Math.min(0.95 * H, 950 * sy)), top = start * H - speed * scroll, i, d;
    var k0 = Math.ceil((-310 * sy - top) / pitch);
    for (i = k0; top + i * pitch < view.height + 310 * sy; i++) {
      d = list[((i % 5) + 5) % 5];
      ox = side + free * sin(i * 2.4 + start); oy = top + i * pitch;
      d[0](scroll / 235 + i * 1.7 + start * 3, d[1]);
    }
  }

  window.BackdropScene = {
    render: function (ctx, view, scroll, colors) {
      var m = view.margin, reach, free = 0;
      g = ctx; C = colors;
      g.save(); g.lineCap = "round"; g.lineJoin = "round";
      if (view.wide) { sx = Math.min(1.15, (m / 2 - 14) / 142); sy = Math.min(1.12, 0.45 + 0.62 * sx); reach = m / 2; free = Math.max(0, m / 2 - 14 - 142 * sx) * 0.7; }
      else { sx = 0.8; sy = 0.95; reach = Math.max(22, m - 8) - 142 * sx; }
      column(view, scroll, LEFT, reach, 0.62, 0.46, free);
      column(view, scroll, RIGHT, view.width - reach, 0.74, 0.78, free);
      g.restore();
    }
  };
})();
