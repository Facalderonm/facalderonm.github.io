/* Background graphs of the Events page.
   A graph is a gathering: the vertices are people and the edges join the ones who meet.
   Each drawing is one fixed graph (Petersen, K3,3, friendship, cube, Heawood, cocktail party). Its vertices
   travel with the scroll between two or three classical drawings of that same graph, so the
   motion shows a graph isomorphism. The edge list never changes. Every vertex runs on its own
   ellipse, which passes through its place in each classical drawing. The isomorphisms and the
   shapes of the ellipses come from a search that keeps the vertices apart during the motion.
   One color stands for one kind of vertex or edge. The scene is a pure function of scroll. */
(function () {
  var PI = Math.PI, sin = Math.sin, cos = Math.cos, sqrt = Math.sqrt;
  var RED = 0, BLUE = 1, GREEN = 2, OCHRE = 3, PLUM = 4;

  /* ---- classical drawings: a list of places, and the angle of the arc between two places ---- */
  function circle(n, r, a) { // n places on a circle that starts at the angle a
    var o = [], i;
    for (i = 0; i < n; i++) o.push([r * cos(a + 2 * PI * i / n), r * sin(a + 2 * PI * i / n)]);
    return o;
  }
  function columns(n, w, h) { // two columns of n places
    var o = [], i;
    for (i = 0; i < 2 * n; i++) o.push([i < n ? -w : w, -h + 2 * h * (i % n) / (n - 1)]);
    return o;
  }
  function rim(n) { // neighbors among the first n places are joined along the circle
    return function (i, j) {
      if (i >= n || j >= n) return 0;
      var d = (j - i + n) % n;
      return d === 1 ? 2 * PI / n : d === n - 1 ? -2 * PI / n : 0;
    };
  }
  function orbits(n, r, a, q, b) { // two concentric n-gons that alternate: even places and odd places
    var P = circle(n, r, a), Q = circle(n, q, b);
    return range(2 * n, function (i) { return (i % 2 ? Q : P)[i >> 1]; });
  }
  function straight() { return 0; }
  function range(n, f) { var o = [], i; for (i = 0; i < n; i++) o.push(f(i)); return o; }

  // Friendship graph: hub 0 and four pairs. Petals, a wheel without every second rim edge, a fan.
  var petals = [[0, 0]], fan = [[-110, 0]];
  range(8, function (i) {
    var a = PI / 4 + (i >> 1) * PI / 2 + (i % 2 ? 0.3 : -0.3), b = -1.12 + 0.32 * i;
    petals.push([165 * cos(a), 165 * sin(a)]); fan.push([-110 + 215 * cos(b), 211 * sin(b)]);
  });
  function leaf(i, j) { // both sides of a petal bend outwards
    if (i && j) return i < j ? 1.5 : -1.5;
    return (i + j) % 2 ? (i ? -0.3 : 0.3) : (i ? 0.3 : -0.3);
  }
  function hubRim(i, j) { return i && j ? (i < j ? PI / 4 : -PI / 4) : 0; }

  function nested(k) { // the outer triangle becomes a circle
    return function (i, j) { return (j - i + 6) % 6 === 2 && i % 2 === k ? 2 * PI / 3 : 0; };
  }

  /* ---- a moving graph: position = m + p cos t + q sin t, and the same for the arcs ---- */
  // drawings: [places, arc, isomorphism from the vertices to the places]
  // bend: with two drawings, the sine part of each vertex
  function moving(edges, dots, drawings, bend) {
    var L = drawings.map(function (d) {
      var s = d[2];
      return { z: dots.map(function (c, v) { return d[0][s ? s[v] : v]; }),
        a: edges.map(function (e) { return s ? d[1](s[e[0]], s[e[1]]) : d[1](e[0], e[1]); }) };
    });
    function harmonic(a, b, c) {
      return c === undefined ? [(a + b) / 2, (a - b) / 2, 0]
        : [(a + b + c) / 3, (2 * a - b - c) / 3, (b - c) / sqrt(3)];
    }
    var three = L.length > 2, G = { n: dots.length, k: L.length, e: edges, dots: dots };
    G.v = dots.map(function (c, v) {
      var A = L[0].z[v], B = L[1].z[v], D = three ? L[2].z[v] : [];
      var x = harmonic(A[0], B[0], D[0]), y = harmonic(A[1], B[1], D[1]);
      if (!three) { x[2] = bend[v][0]; y[2] = bend[v][1]; }
      return x.concat(y);
    });
    G.a = edges.map(function (e, i) { return harmonic(L[0].a[i], L[1].a[i], three ? L[2].a[i] : undefined); });
    // the box that holds the whole motion
    var b = [1e9, -1e9, 1e9, -1e9], j, i, u, f, P;
    for (j = 0; j < 60; j++) {
      P = pose(G, j * PI / 30);
      for (i = 0; i < edges.length; i++) for (u = 0; u <= 1; u += 0.25) {
        f = P.c[i];
        [0, 1].forEach(function (h) {
          var w = 1 - u, z = w * w * w * f[h] + 3 * w * w * u * f[h + 2] + 3 * w * u * u * f[h + 4] + u * u * u * f[h + 6];
          b[2 * h] = Math.min(b[2 * h], z); b[2 * h + 1] = Math.max(b[2 * h + 1], z);
        });
      }
    }
    G.cx = (b[0] + b[1]) / 2; G.cy = (b[2] + b[3]) / 2; G.w = (b[1] - b[0]) / 2; G.h = (b[3] - b[2]) / 2;
    return G;
  }
  function pose(G, t) { // places of the vertices, and one Bezier piece for each edge
    var c = cos(t), s = sin(t), z = G.v.map(function (m) { return [m[0] + m[1] * c + m[2] * s, m[3] + m[4] * c + m[5] * s]; });
    return { z: z, c: G.e.map(function (e, i) {
      var A = z[e[0]], B = z[e[1]], m = G.a[i], a = m[0] + m[1] * c + m[2] * s, dx = B[0] - A[0], dy = B[1] - A[1];
      var h = 1 / (3 * cos(a / 4) * cos(a / 4)), x = h * cos(a / 2), y = h * sin(a / 2); // circular arc of angle a
      return [A[0], A[1], A[0] + x * dx + y * dy, A[1] + x * dy - y * dx,
        B[0] - x * dx + y * dy, B[1] - x * dy - y * dx, B[0], B[1]];
    }) };
  }

  /* ---- the six graphs. An edge is [vertex, vertex, color] ---- */
  function ring(n, f) { return range(n, function (i) { return [i, (i + 1) % n, f(i)]; }); }
  var TOP = -PI / 2;

  // Petersen: two 5-cycles and the perfect matching between them.
  // The pentagram in the pentagon, and the 9-cycle around one vertex, with threefold symmetry.
  // The motion keeps the mirror symmetry that both drawings share.
  var petersen = moving(
    ring(5, function () { return GREEN; }).concat(range(5, function (i) { return [5 + i, 5 + (i + 2) % 5, BLUE]; }),
      range(5, function (i) { return [i, 5 + i, OCHRE]; })),
    range(10, function (i) { return i < 5 ? GREEN : BLUE; }),
    [[circle(5, 150, -TOP).concat(circle(5, 75, -TOP)), straight],
      [circle(9, 150, TOP).concat([[0, 0]]), rim(9), [9, 6, 7, 2, 3, 0, 5, 8, 1, 4]]],
    [[0, 54], [19, -8], [-18, 43], [18, 43], [-19, -8], [0, 58], [15, -23], [-12, 1], [12, 1], [-15, -23]]);
  petersen.flip = true; // the usual picture: straight pentagon, one vertex at the top

  // Cube: one color for each of the three directions. Nested squares, and two columns.
  var cube = moving(
    ring(4, function (i) { return i % 2 ? BLUE : GREEN; }).concat(
      range(4, function (i) { return [4 + i, 4 + (i + 1) % 4, i % 2 ? BLUE : GREEN]; }),
      range(4, function (i) { return [i, 4 + i, OCHRE]; })),
    range(8, function () { return PLUM; }),
    [[circle(4, 187, PI / 4).concat(circle(4, 82, PI / 4)), straight],
      [columns(4, 95, 175), straight, [2, 6, 0, 4, 7, 3, 5, 1]]],
    [[6, 76], [8, 20], [-21, 12], [31, -19], [29, -52], [-57, -56], [48, 41], [105, -30]]);

  // Cocktail party graph (octahedron): each person meets everybody but the own partner.
  // Two triangles and the 6-cycle between them, with threefold symmetry in every frame.
  var party = moving(
    ring(6, function () { return OCHRE; }).concat(range(6, function (i) { return [i, (i + 2) % 6, i % 2 ? GREEN : PLUM]; })),
    range(6, function (i) { return i % 2 ? GREEN : PLUM; }),
    [[circle(6, 150, TOP), function (i, j) { return (j - i + 6) % 6 === 1 ? PI / 3 : -0.8; }],
      [orbits(3, 165, TOP + 0.15, 80, TOP - 0.15 + PI / 3), nested(0)],
      [orbits(3, 80, TOP + 0.15, 165, TOP - 0.15 + PI / 3), nested(1)]]);

  // K3,3: two colors of vertices. The 6-cycle with its diameters, and two columns.
  var k33 = moving(
    ring(6, function () { return GREEN; }).concat(range(3, function (i) { return [i, i + 3, GREEN]; })),
    range(6, function (i) { return i % 2 ? RED : BLUE; }),
    [[circle(6, 150, -PI / 3), rim(6)], [columns(3, 95, 165), straight, [0, 4, 2, 5, 1, 3]]],
    [[-93, 36], [-5, -112], [111, 25], [93, -36], [5, 112], [-111, -25]]);

  // Heawood: the points and the lines of the Fano plane. The 14-cycle with chords, the points
  // around the lines, and the lines around the points. Sevenfold symmetry in every frame.
  var heawood = moving(
    ring(14, function () { return PLUM; }).concat(range(7, function (i) { return [2 * i, (2 * i + 5) % 14, PLUM]; })),
    range(14, function (i) { return i % 2 ? OCHRE : BLUE; }),
    [[circle(14, 162, TOP), rim(14)], [orbits(7, 166, TOP + 0.15, 95, TOP + 0.3 + PI / 7), straight],
      [orbits(7, 95, TOP - 0.3, 166, TOP - 0.15 + PI / 7), straight]]);

  // Friendship graph: any two people have exactly one common friend.
  var friendship = moving(
    range(8, function (i) { return [0, i + 1, BLUE]; }).concat(range(4, function (i) { return [2 * i + 1, 2 * i + 2, RED]; })),
    range(9, function (i) { return i ? RED : BLUE; }),
    [[[[0, 0]].concat(circle(8, 150, TOP + PI / 8)), hubRim], [petals, leaf, [0, 7, 8, 1, 2, 3, 4, 5, 6]],
      [fan, straight, [0, 3, 4, 5, 6, 7, 8, 1, 2]]]);

  var LEFT = [petersen, k33, friendship, heawood, party, cube];
  var RIGHT = [friendship, heawood, party, cube, petersen, k33]; // no graph shows in both margins at once

  function draw(g, C, G, x, y, s, t) {
    var P = pose(G, t), i, c, z;
    function X(a) { return x + s * (a - G.cx); }
    function Y(a) { return y + (G.flip ? -s : s) * (a - G.cy); }
    for (i = 0; i < G.e.length; i++) {
      c = P.c[i]; g.beginPath(); g.moveTo(X(c[0]), Y(c[1]));
      g.bezierCurveTo(X(c[2]), Y(c[3]), X(c[4]), Y(c[5]), X(c[6]), Y(c[7]));
      g.strokeStyle = C[G.e[i][2]]; g.stroke();
    }
    for (i = 0; i < G.n; i++) {
      z = P.z[i]; g.beginPath(); g.arc(X(z[0]), Y(z[1]), 2.4 + 1.6 * s, 0, 7);
      g.fillStyle = C[G.dots[i]]; g.fill();
    }
  }
  function reach(G, t, sign) { // smooth bound of the extent towards the page
    var P = pose(G, t), sum = 0;
    P.c.forEach(function (c) { // three points inside each edge. The vertices are the end points
      [(27 * c[0] + 27 * c[2] + 9 * c[4] + c[6]) / 64, (c[0] + 3 * c[2] + 3 * c[4] + c[6]) / 8,
        (c[0] + 9 * c[2] + 27 * c[4] + 27 * c[6]) / 64].forEach(function (x) { sum += Math.exp(sign * (x - G.cx) / 9); });
    });
    P.z.forEach(function (z) { sum += Math.exp(sign * (z[0] - G.cx) / 9); });
    return 9 * Math.log(sum);
  }
  function column(g, C, view, scroll, list, right, speed, start, phase) {
    var m = view.margin, H = view.wide ? view.height : 800; // phones change the height while they scroll
    var pitch = Math.max(0.78 * H, 620), top = start * H - speed * scroll, i, G, s, d, t;
    for (i = Math.ceil((-260 - top) / pitch); top + i * pitch < view.height + 260; i++) {
      G = list[((i % 6) + 6) % 6]; t = scroll / 235 + i * 1.7 + phase;
      t -= 0.5 * sin(G.k * t) / G.k; // slower near the classical drawings
      if (view.wide) {
        s = Math.min(1.1, (m / 2 - 16) / G.w);
        d = m / 2 + (m / 2 - 16 - G.w * s) * 0.7 * sin(i * 2.4 + start);
      } else { s = 0.85; d = Math.max(16, m - 12) - s * reach(G, t, right ? -1 : 1); }
      draw(g, C, G, right ? view.width - d : d, top + i * pitch, s, t);
    }
  }

  window.BackdropScene = {
    render: function (ctx, view, scroll, colors) {
      ctx.save(); ctx.lineWidth = 1.6; ctx.lineCap = ctx.lineJoin = "round";
      column(ctx, colors, view, scroll, LEFT, false, 0.62, 0.36, 0);
      column(ctx, colors, view, scroll, RIGHT, true, 0.74, 0.7, -0.2);
      ctx.restore();
    }
  };
})();
