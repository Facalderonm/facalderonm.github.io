/* Background globes of the Talks page.
   A wire globe turns while the visitor scrolls. Raised geodesic arcs leave the home of the author and
   reach the cities of the institutions that hosted the talks. A ring marks the home: Bogota, and
   Bucaramanga in one drawing of Colombia. Each drawing shows one region: the south of America, the north, the Atlantic, the
   Pacific, or a near round piece of the sphere with Colombia. There are no coastlines: the graticule
   and the cities come from latitudes and longitudes. One color for the sphere, one for the arcs, one
   for the cities. The scene is a pure function of scroll. */
(function () {
  var D = Math.PI / 180, LINE = 1.5, GAP = 7;
  var g, C, ox, oy, R, M; // context, palette, centre, radius and rotation of the current globe
  var sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min;
  function smooth(t) { t = max(0, min(1, t)); return t * t * t * (t * (6 * t - 15) + 10); }

  /* ---- places: [latitude, longitude] ---- */
  function vec(a) { var p = a[0] * D, l = a[1] * D; return [cos(p) * cos(l), cos(p) * sin(l), sin(p)]; }
  var BOG = vec([4.64, -74.08]), MID = [5.8, -75], CAP = 6.4 * D; // home, and the round piece around Colombia
  var SOUTH = [[-34.92, -57.95], [-33.45, -70.66], [-31.42, -64.18], [-38, -57.56], [-33.04, -71.62], [-34.6, -58.38]];
  var NORTH = [[51.18, -115.57], [41.83, -71.4], [47.65, -122.3], [39.13, -84.5], [40, -83]];
  var EUROPE = [[50.85, 4.35], [44.43, 26.1]], PACIFIC = [[-37.42, 143.89]];
  var COLOMBIA = [[10.39, -75.51], [1.21, -77.28], [7.14, -73.12], [3.38, -76.53], [5.54, -73.36], [2.44, -76.61], [4.81, -75.69]];

  function route(a, b, lift) { // raised geodesic from a to b, sampled once
    var w = Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]), n = max(12, Math.ceil(w * 22)), p = [], i, j, s, h, u, v, q;
    for (i = 0; i <= n; i++) {
      s = i / n; u = sin((1 - s) * w) / sin(w); v = sin(s * w) / sin(w); q = [];
      h = 1 + lift * w * 4 * s * (1 - s);
      for (j = 0; j < 3; j++) q.push(h * (u * a[j] + v * b[j]));
      p.push(q);
    }
    return { p: p, n: n, end: b };
  }
  function routes(list, lift, home) { return list.map(function (c) { return route(home || BOG, vec(c), lift); }); }

  /* ---- orthographic projection ---- */
  function aim(lat, lon, roll) { // rotation that puts (lat, lon) in the centre of the disc
    var a = lat * D, l = lon * D, r = roll * D, e = [-sin(l), cos(l), 0], n = [-sin(a) * cos(l), -sin(a) * sin(l), cos(a)], j;
    M = [[], [], [cos(a) * cos(l), cos(a) * sin(l), sin(a)]];
    for (j = 0; j < 3; j++) { M[0][j] = cos(r) * e[j] - sin(r) * n[j]; M[1][j] = -sin(r) * e[j] - cos(r) * n[j]; }
  }
  function turn(v) { // x to the right, y down, z to the reader
    return [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2],
      M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]];
  }
  function circle(c, u, v, a, b) { // the visible part of c + u cos + v sin, from angle a to angle b
    c = turn(c); u = turn(u); v = turn(v);
    var B = Math.sqrt(u[2] * u[2] + v[2] * v[2]), f = Math.atan2(v[2], u[2]), q = B < 1e-9 ? (c[2] > 0 ? -1 : 1) : -c[2] / B, h, k, lo, hi;
    if (q >= 1) return;
    h = q <= -1 ? Math.PI : Math.acos(q);
    for (k = -1; k < 2; k++) {
      lo = max(a, f - h + k * 2 * Math.PI); hi = min(b, f + h + k * 2 * Math.PI);
      if (hi - lo > 1e-4) bow(c, u, v, lo, hi);
    }
  }
  function bow(c, u, v, a, b) { // Bezier pieces: the projection is affine, so the control points project too
    var n = Math.ceil((b - a) / 1.3), d = (b - a) / n, k = 4 / 3 * Math.tan(d / 4), i, t, s, e, S, E;
    function X(p, q) { return ox + R * (c[0] + p * u[0] + q * v[0]); }
    function Y(p, q) { return oy + R * (c[1] + p * u[1] + q * v[1]); }
    g.moveTo(X(cos(a), sin(a)), Y(cos(a), sin(a)));
    for (i = 0; i < n; i++) {
      t = a + i * d; s = cos(t); S = sin(t); e = cos(t + d); E = sin(t + d);
      g.bezierCurveTo(X(s - k * S, S + k * s), Y(s - k * S, S + k * s), X(e + k * E, E - k * e), Y(e + k * E, E - k * e), X(e, E), Y(e, E));
    }
  }

  /* ---- ink ---- */
  function graticule(lat0, lat1, lon0, lon1, step, col, alpha) {
    var l, p, r;
    g.beginPath();
    for (l = lon0; l <= lon1 && l < lon0 + 360; l += step) circle([0, 0, 0], [cos(l * D), sin(l * D), 0], [0, 0, 1], lat0 * D, lat1 * D);
    for (p = lat0; p <= lat1; p += step) {
      r = cos(p * D); if (r > 0.01) circle([0, 0, sin(p * D)], [r, 0, 0], [0, r, 0], lon0 * D, lon1 * D);
    }
    g.strokeStyle = C[col]; g.lineWidth = LINE; g.globalAlpha = alpha; g.stroke(); g.globalAlpha = 1;
  }
  function trace(a, s0, s1) { // the piece from s0 to s1 of a route, without the part behind the sphere
    var i, i0 = Math.floor(s0 * a.n), i1 = Math.ceil(s1 * a.n), P, Q = null, f, F = 0, t, on = false, s, k, A, B;
    for (i = i0; i <= i1; i++) {
      s = max(s0 * a.n, min(s1 * a.n, i)); k = min(a.n - 1, Math.floor(s)); t = s - k;
      A = a.p[k]; B = a.p[k + 1]; P = turn([A[0] + t * (B[0] - A[0]), A[1] + t * (B[1] - A[1]), A[2] + t * (B[2] - A[2])]);
      f = max(P[2], Math.sqrt(P[0] * P[0] + P[1] * P[1]) - 1);
      if (Q && (f > 0) !== (F > 0)) { // the route crosses the edge of the disc
        t = F / (F - f); t = [ox + R * (Q[0] + t * (P[0] - Q[0])), oy + R * (Q[1] + t * (P[1] - Q[1]))];
        if (on) g.lineTo(t[0], t[1]); else g.moveTo(t[0], t[1]);
        on = !on;
      }
      if (f > 0) { if (on) g.lineTo(ox + R * P[0], oy + R * P[1]); else g.moveTo(ox + R * P[0], oy + R * P[1]); on = true; }
      Q = P; F = f;
    }
  }
  function mark(v, r, col, ring) { // a city, or the ring of the home
    var p = turn(v), s = smooth(p[2] / 0.25);
    if (s < 0.02) return;
    g.beginPath(); g.arc(ox + R * p[0], oy + R * p[1], r * s, 0, 7);
    if (ring) { g.globalCompositeOperation = "destination-out"; g.fill(); g.globalCompositeOperation = "source-over"; g.strokeStyle = C[col]; g.lineWidth = LINE; g.stroke(); }
    else { g.fillStyle = C[col]; g.fill(); }
  }
  function flights(list, q, k) { // each route grows from the home, stays, and shrinks into the city
    var i, u, n = list.length, W = [], pass;
    for (i = 0; i < n; i++) { u = q + i / n * 0.8; u -= Math.floor(u); W.push([smooth((u - 0.55) / 0.42), smooth(u / 0.42)]); }
    for (pass = 0; pass < 2; pass++) {
      g.beginPath();
      for (i = 0; i < n; i++) if (W[i][1] - W[i][0] > 1e-3) trace(list[i], W[i][0], W[i][1]);
      if (!pass) { g.globalCompositeOperation = "destination-out"; g.lineWidth = GAP; g.lineCap = "butt"; }
      else { g.strokeStyle = C[k]; g.lineWidth = LINE + 0.2; }
      g.stroke(); g.globalCompositeOperation = "source-over"; g.lineCap = "round";
    }
    return W;
  }

  /* ---- drawings ---- */
  function globe(o, w, q) {
    aim(o.lat + 10 * sin(q * 2), o.lon + o.spin * w, o.roll + 6 * sin(q * 1.6 + 1));
    R *= o.size;
    graticule(-90, 90, -180, 180, 30, o.k[0], 0.42);
    g.beginPath(); g.arc(ox, oy, R, 0, 7); g.strokeStyle = C[o.k[0]]; g.lineWidth = LINE; g.stroke();
    finish(o, q);
  }
  function near(o, w, q) { // a round piece of the sphere seen from near, with Colombia in the middle
    var c = cos(CAP), h = sin(CAP), e = [-sin(MID[1] * D) * h, cos(MID[1] * D) * h, 0], n = vec(MID), p;
    var f = vec([MID[0] + 90, MID[1]]).map(function (x) { return x * h; }), rim = n.map(function (x) { return x * c; });
    aim(MID[0] + o.lat + 14 * sin(q * 2), MID[1] + o.lon + o.spin * w, o.roll + 8 * sin(q * 1.6 + 1));
    R *= 0.97 * o.size / h; p = turn(rim); ox -= R * p[0]; oy -= R * p[1];
    g.beginPath(); circle(rim, e, f, 0, 2 * Math.PI);
    g.strokeStyle = C[o.k[0]]; g.lineWidth = LINE; g.stroke();
    g.save(); g.clip(); graticule(-3, 15, -84, -66, 3, o.k[0], 0.42); g.restore();
    finish(o, q);
  }
  function finish(o, q) {
    var W = flights(o.to, q, o.k[1]), i;
    for (i = 0; i < o.to.length; i++) mark(o.to[i].end, 2 + 1.5 * smooth((W[i][1] - 0.8) / 0.2) * (1 - smooth((W[i][0] - 0.8) / 0.2)), o.k[2]);
    mark(o.to[0].p[0], 4.5, o.k[2], true);
  }

  // Colors: 0 red, 1 blue, 2 green, 3 ochre, 4 plum. k = [sphere, arcs, cities].
  function view(draw, to, lat, lon, roll, spin, size, k) {
    return { draw: draw, to: to, lat: lat, lon: lon, roll: roll, spin: spin, size: size, k: k };
  }
  var S = routes(SOUTH, 0.16), N = routes(NORTH, 0.12), E = routes(EUROPE, 0.08), P = routes(PACIFIC, 0.055), CO = routes(COLOMBIA, 0.5);
  var CB = routes(COLOMBIA.map(function (c) { return c[0] === 7.14 ? [4.64, -74.08] : c; }), 0.5, vec([7.14, -73.12])); // from Bucaramanga
  var LEFT = [
    view(globe, S, -12, -62, 14, 110, 1, [1, 0, 3]),                       // south of America
    view(near, CO, -42, 8, 14, 70, 1, [2, 0, 1]),                       // Colombia
    view(globe, N.concat(E), 58, -62, -8, 90, 0.92, [4, 2, 3]),            // seen from the north
    view(globe, P.concat(S.slice(1, 3)), -38, -125, 10, 80, 1, [3, 1, 0]), // Pacific
    view(globe, E.concat(S.slice(0, 2)), 6, -38, 22, -90, 0.86, [2, 4, 0]) // Atlantic, from the equator
  ];
  var RIGHT = [
    view(globe, E, 30, -32, -20, -90, 1, [4, 2, 3]),                       // Atlantic
    view(globe, N, 26, -92, -16, -100, 0.86, [3, 4, 2]),                   // north of America
    view(globe, P.concat(S.slice(0, 2)), -66, -110, 0, -90, 0.95, [1, 3, 0]), // seen from the south
    view(near, CB, 36, -14, -12, -70, 1, [4, 3, 1]),                      // Colombia from Bucaramanga, the home since 2025
    view(globe, S, -22, -70, -18, -110, 0.9, [0, 1, 4]),                   // south of America
    view(globe, N.concat(E, S, P), 10, -74, 12, 120, 1, [3, 0, 1])         // every region
  ];

  function column(view, scroll, list, side, speed, start, free, r) {
    var n = list.length, H = view.wide ? view.height : 800; // phones change the height while they scroll
    var pitch = max(0.86 * H, 3.1 * r), top = start * H - speed * scroll, i, o, w;
    for (i = Math.ceil((-1.3 * r - top) / pitch); top + i * pitch < view.height + 1.3 * r; i++) {
      o = list[((i % n) + n) % n];
      ox = side + (view.wide ? free * sin(i * 2.4 + start) : (start < 0.5 ? -r : r) * o.size); oy = top + i * pitch; R = r;
      w = (oy - H / 2) / (H + 2 * r); // place on the screen: 0 in the middle, 0.5 at the ends
      o.draw(o, w, scroll / 1300 + i * 0.37 + 0.46);
    }
  }

  window.BackdropScene = {
    render: function (ctx, view, scroll, colors) {
      var m = view.margin, r, side, free = 0;
      g = ctx; C = colors;
      g.save(); g.lineCap = "round"; g.lineJoin = "round";
      if (view.wide) { r = min(215, (m / 2 - 12) / 1.12); side = m / 2; free = max(0, m / 2 - 12 - 1.12 * r) * 0.8; }
      else { r = 165; side = max(17, m - 20); } // the edge of each disc enters this far
      column(view, scroll, LEFT, side, 0.67, 0.42, free, r);
      column(view, scroll, RIGHT, view.width - side, 0.62, 0.74, free, r);
      g.restore();
    }
  };
})();
