/* Background blackboard figures of the Teaching page.
   They are the figures that a teacher draws in these courses: the circle and its wave, a phase
   portrait, secant and tangent, coin tosses under the bell curve, a linear map with its eigenlines,
   and Taylor polynomials of the sine. They move while the visitor scrolls, and the geometry of every
   frame is computed, not imitated. Inside a figure one color stands for one kind of object.
   The scene is a pure function of scroll. */
(function () {
  var LINE = 1.6, DOT = 3.6, W = 130; // W: half width of the box of a figure
  var g, C, ox, oy, s; // context, palette, origin and scale of the current figure
  var sin = Math.sin, cos = Math.cos, exp = Math.exp, sqrt = Math.sqrt, PI = Math.PI;

  /* ---- ink ---- */
  function to(x, y) { g.lineTo(ox + s * x, oy + s * y); }
  function move(x, y) { g.moveTo(ox + s * x, oy + s * y); }
  function ink(col) { g.strokeStyle = C[col]; g.lineWidth = LINE; g.stroke(); }
  function plot(f, a, b, n, col) { // parametric curve f(u) = [x, y]
    var i, p; g.beginPath();
    for (i = 0; i <= n; i++) { p = f(a + (b - a) * i / n); to(p[0], p[1]); }
    ink(col);
  }
  function segment(x0, y0, x1, y1, col) { g.beginPath(); move(x0, y0); to(x1, y1); ink(col); }
  function dot(x, y, col) { g.beginPath(); g.arc(ox + s * x, oy + s * y, DOT, 0, 7); g.fillStyle = C[col]; g.fill(); }
  function ease(f) { return f * f * (3 - 2 * f); }
  function level(t, n) { // goes back and forth between the stages 0 and n: [stage, eased fraction]
    var L = 0.4 + (n - 0.8) * (0.5 - 0.5 * cos(t)), i = Math.floor(L);
    return [i, ease(L - i)];
  }

  /* ---- the figures, in a box of about 260 x 420, centre at 0,0 ---- */

  // Derivative: the second point slides through the first one, and the secant passes through the tangent.
  function derivative(t, k) {
    var A = 74, w = 56, y0 = 115 * sin(t * 0.7), h = 95 * sin(t * 1.3 + 1), e = h / 2 / w, r = sqrt(h * h + 900);
    function x(y) { return A * sin(y / w); }
    function line(m, up, down, col) { segment(x(y0) - m * up, y0 - up, x(y0) + m * down, y0 + down, col); }
    var m = A / w * cos(y0 / w), n = A / w * cos(y0 / w + e) * (Math.abs(e) < 1e-6 ? 1 : sin(e) / e); // exact slopes
    plot(function (y) { return [x(y), y]; }, -215, 215, 90, k[0]);
    line(n, 22 + (r - h) / 2, 22 + (r + h) / 2, k[2]);
    line(m, 100 / sqrt(1 + m * m), 100 / sqrt(1 + m * m), k[1]);
    dot(x(y0 + h), y0 + h, k[2]); dot(x(y0), y0, k[1]);
  }

  // Taylor polynomials of the sine. The centre moves, and the next two terms grow from zero.
  // Seen from the centre, the polynomial fades for good once it has left the strip of the sine,
  // and near the ends of the window, where a new term moves it fast.
  function taylor(t, k) {
    var l = level(t * 0.4, 4), a = 1.4 * sin(t * 0.6 + 0.5), u = 20, v = 60, E = W / u, base = g.globalAlpha, side, x, y, z, m, n, dx, q;
    var d = [sin(a), cos(a), -sin(a), -cos(a)];
    function T(x) {
      var p = 1, r = 0, j;
      for (j = 0; j <= 2 * l[0] + 3; j++) { r += (j > 2 * l[0] + 1 ? l[1] : 1) * d[j % 4] * p; p *= (x - a) / (j + 1); }
      return r;
    }
    plot(function (x) { return [u * x, -v * sin(x)]; }, -E, E, 90, k[0]);
    g.lineCap = "butt";
    for (side = -1; side < 2; side += 2) {
      x = a; y = sin(a); m = 0; dx = 0.05; q = 1; g.beginPath(); move(u * x, -v * y);
      while (x * side < E && q > 0) { // m: largest height so far, q: opacity
        x = side * Math.min(E, x * side + dx); z = T(x); m = Math.max(m, Math.abs(z));
        dx = Math.min(0.08, 0.09 * dx / Math.max(1e-3, Math.abs(z - y))); y = z; to(u * x, -v * y);
        n = Math.max(0, x * side / E - 0.65) / 0.35;
        if (m > 1.25 || n > 0) { ink(k[1]); q = (1 - ease(Math.min(1, Math.max(0, m - 1.25) / 2.2))) * (1 - ease(n)); g.globalAlpha = base * q; g.beginPath(); move(u * x, -v * y); }
      }
      ink(k[1]); g.globalAlpha = base;
    }
    g.lineCap = "round"; dot(u * a, -v * sin(a), k[1]);
  }

  // Trigonometry: the point turns, and its horizontal coordinate runs down as a wave.
  function wave(t, k) {
    var R = 88, y = -120, y1 = -12, w = 44, a = 1.5 * t;
    plot(function (u) { return [R * cos(u), y + R * sin(u)]; }, 0, 2 * PI, 90, k[0]);
    plot(function (u) { return [R * cos(a - u), y1 + w * u]; }, 0, 5.2, 80, k[1]);
    segment(0, y, R * cos(a), y + R * sin(a), k[2]); segment(R * cos(a), y + R * sin(a), R * cos(a), y1, k[2]);
    dot(R * cos(a), y + R * sin(a), k[2]); dot(R * cos(a), y1, k[2]);
  }

  // Linear map: a square grid and its inscribed circle under A. The two eigenlines stay, and the points
  // on them move by the eigenvalues. The ellipse stays inscribed in the parallelogram.
  function linear(t, k) {
    var p = 1.2, q = -0.3, a = exp(0.36 * sin(t)), b = exp(0.3 * sin(t + 2.3)), u = 43, i;
    var D = cos(p) * sin(q) - sin(p) * cos(q); // the eigenvectors have the angles p and q
    function A(x, y) {
      var c = a * (x * sin(q) - y * cos(q)) / D, d = b * (cos(p) * y - sin(p) * x) / D;
      return [c * cos(p) + d * cos(q), c * sin(p) + d * sin(q)];
    }
    function image(x0, y0, x1, y1) { var P = A(x0, y0), Q = A(x1, y1); move(P[0], P[1]); to(Q[0], Q[1]); }
    function eigen(z, L, l) {
      segment(-L * cos(z), -L * sin(z), L * cos(z), L * sin(z), k[1]);
      dot(l * cos(z), l * sin(z), k[1]); dot(-l * cos(z), -l * sin(z), k[1]);
    }
    g.beginPath();
    for (i = -2; i < 3; i++) { image(i * u, -2 * u, i * u, 2 * u); image(-2 * u, i * u, 2 * u, i * u); }
    ink(k[0]);
    plot(function (z) { return A(2 * u * cos(z), 2 * u * sin(z)); }, 0, 2 * PI, 70, k[2]);
    eigen(p, 205, 2 * u * a); eigen(q, W, 2 * u * b);
  }

  // Phase portrait of a linear system: four states and their orbits during one period. The closed
  // orbits open into spirals, outward and inward. At the extremes each orbit ends in the next state.
  function phase(t, k) {
    var Q = 1.62, c = Math.log(Q) / (2 * PI) * sin(t), z = -0.8 * t, i, f, p;
    function orbit(r) { return function (u) { var e = r * exp(c * u), x = e * cos(u + z), y = e * sin(u + z); return [x + 0.25 * y, 1.55 * y]; }; }
    for (i = 0; i < 4; i++) {
      f = orbit(98 / Math.pow(Q, i)); p = f(-PI);
      plot(f, -PI, PI, 80, k[0]); dot(p[0], p[1], k[1]);
    }
    dot(0, 0, k[1]);
  }

  // Statistics: number of heads in n coin tosses, and the normal density with the same mean and variance.
  // The next coin has a bias that grows from 0 to 1/2, so that every histogram is a true distribution.
  function bell(t, k) {
    var l = level(t, 7), n = l[0] + 2, p = l[1] / 2, d = sqrt(n / 4 + p * (1 - p)), y = 110, S = 33, V = 590, b = 1, c = 0, i, h, x0, x1, last = 0;
    function x(j) { return Math.max(-W, Math.min(W, S * (j - n / 2 - p) / d)); }
    g.beginPath(); move(-W, y); to(W, y);
    for (i = 0; i <= n + 1; i++) { // b and c: binomial coefficients of i and i - 1
      h = V * d * ((1 - p) * b + p * c) / Math.pow(2, n); x0 = x(i - 0.5); x1 = x(i + 0.5);
      move(x0, y); to(x0, y - Math.max(h, last)); move(x0, y - h); to(x1, y - h); last = h;
      c = b; b = b * (n - i) / (i + 1);
    }
    move(x1, y - last); to(x1, y); ink(k[0]);
    plot(function (z) { return [S * z, y - V * exp(-z * z / 2) / sqrt(2 * PI)]; }, -W / S, W / S, 80, k[1]);
  }

  // Colors: 0 red, 1 blue, 2 green, 3 ochre, 4 plum.
  var LEFT = [[wave, [1, 0, 3]], [phase, [4, 3]], [derivative, [2, 0, 3]], [bell, [3, 1]], [linear, [1, 3, 0]], [taylor, [2, 4]]];
  var RIGHT = [[bell, [2, 0]], [linear, [4, 3, 2]], [taylor, [1, 0]], [wave, [2, 4, 3]], [phase, [1, 0]], [derivative, [4, 1, 3]]];

  function column(view, scroll, list, side, speed, start, free) {
    var H = view.wide ? view.height : 800; // phones change the height while they scroll
    var pitch = Math.max(560 * s, Math.min(0.95 * H, 700 * s)), top = start * H - speed * scroll, i, d;
    for (i = Math.ceil((-230 * s - top) / pitch); top + i * pitch < view.height + 230 * s; i++) {
      d = list[((i % 6) + 6) % 6];
      ox = side + free * sin(i * 2.4 + start); oy = top + i * pitch;
      if (!view.wide && d[0] === wave) ox += (side < view.width / 2 ? 40 : -40) * s; // a narrow figure: closer to the page
      d[0](scroll / 235 + i * 1.7 + start * 3, d[1]);
    }
  }

  window.BackdropScene = {
    render: function (ctx, view, scroll, colors) {
      var m = view.margin, reach, free = 0;
      g = ctx; C = colors;
      g.save(); g.lineCap = "round"; g.lineJoin = "round";
      if (view.wide) { s = Math.min(1.3, (m / 2 - 14) / 135); reach = m / 2; free = Math.max(0, m / 2 - 14 - 135 * s) * 0.7; }
      else { s = 0.95; reach = Math.max(26, m - 8) - 135 * s; }
      column(view, scroll, LEFT, reach, 0.62, 0.44, free);
      column(view, scroll, RIGHT, view.width - reach, 0.74, 0.8, free);
      g.restore();
    }
  };
})();
