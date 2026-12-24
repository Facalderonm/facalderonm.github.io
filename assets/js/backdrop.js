/* Background drawings.
   Draws knots and links in the page margins, behind the content. They turn in space and
   drift more slowly than the page while the visitor scrolls. Nothing moves by itself.
   A page with "ornament: strings" shows the string diagrams of strings.js instead.
   With "prefers-reduced-motion: reduce" the drawing stays still.
   The curves are the ones of herramientas/decoraciones.py, plus the figure-eight knot.
   The palette follows the light or dark mode of the page. */
(function () {
  "use strict";
  var canvas = document.querySelector(".ed-backdrop");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var ornaments = document.querySelectorAll(".ed-hero__ornament");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");
  var TAU = 2 * Math.PI, sin = Math.sin, cos = Math.cos;
  var system = window.matchMedia("(prefers-color-scheme: dark)");
  var RED = 0, BLUE = 1, GREEN = 2, OCHRE = 3, PLUM = 4;
  var LIGHT_COLORS = ["#b8342a", "#2e4a7d", "#1f7a72", "#c4861f", "#7b3f6e"];
  var DARK_COLORS = ["#ec7a69", "#8fabe0", "#5fbcb0", "#dfae55", "#c48ab7"];
  var STEP = 4; /* points per stroke */

  function ring(cx, cy, height) {
    return function (t) { return [cx + cos(t), cy + sin(t), height(t)]; };
  }

  /* Each knot: closed curves in space, one color per curve, and points per curve.
     The height stays small, so the drawing has no cusps at any tilt that render() uses. */
  function knot(name, colors, n, curves) {
    var strands = curves.map(function (f) {
      var pts = [];
      for (var i = 0; i < n; i++) pts.push(f((TAU * i) / n));
      return pts;
    });
    var r = 0;
    strands.forEach(function (s) {
      s.forEach(function (p) { r = Math.max(r, Math.hypot(p[0], p[1], p[2])); });
    });
    strands.forEach(function (s) {
      s.forEach(function (p) { p[0] /= r; p[1] /= r; p[2] /= r; });
    });
    return { name: name, colors: colors, strands: strands };
  }

  var KNOTS = [
    knot("hopf-link", [RED, BLUE], 160, [
      ring(-0.6, 0, function (t) { return 0.55 * sin(t); }),
      ring(0.6, 0, function (t) { return -0.55 * sin(t); })
    ]),
    knot("trefoil", [GREEN], 240, [
      function (t) { return [sin(t) + 2 * sin(2 * t), cos(t) - 2 * cos(2 * t), -0.6 * sin(3 * t)]; }
    ]),
    knot("cinquefoil", [OCHRE], 320, [
      function (t) {
        var d = 2.8 + cos(5 * t);
        return [d * cos(2 * t), d * sin(2 * t), -0.5 * sin(5 * t)];
      }
    ]),
    knot("borromean", [RED, OCHRE, BLUE], 160, [0, 1, 2].map(function (k) {
      var a = TAU / 4 + (TAU * k) / 3;
      return ring(0.62 * cos(a), 0.62 * sin(a), function (t) { return 0.2 * cos(3 * t); });
    })),
    knot("figure-eight", [PLUM], 280, [
      function (t) {
        var d = 2 + cos(2 * t);
        return [d * cos(3 * t), d * sin(3 * t), 0.5 * sin(4 * t)];
      }
    ])
  ];

  var first = 0;
  KNOTS.forEach(function (k, i) { if (k.name === canvas.getAttribute("data-first")) first = i; });
  var inner = !!canvas.getAttribute("data-first");
  var scene = canvas.getAttribute("data-first") === "strings" ? window.StringScene : null;

  function palette() {
    var mode = document.documentElement.getAttribute("data-mode");
    return (mode ? mode === "dark" : system.matches) ? DARK_COLORS : LIGHT_COLORS;
  }

  function draw(shape, x, y, radius, tiltX, tiltY, spin, line) {
    var colors = palette();
    var cx = cos(tiltX), sx = sin(tiltX), cy = cos(tiltY), sy = sin(tiltY), cz = cos(spin), sz = sin(spin);
    var strokes = [];
    shape.strands.forEach(function (pts, s) {
      var flat = pts.map(function (p) {
        var a = cz * p[0] - sz * p[1], b = sz * p[0] + cz * p[1];
        var c = cx * b - sx * p[2], d = sx * b + cx * p[2];
        return [x + radius * (cy * a + sy * d), y - radius * c, cy * d - sy * a];
      });
      for (var i = 0; i < flat.length; i += STEP) {
        strokes.push({ pts: flat, from: i, z: flat[(i + STEP / 2) % flat.length][2], color: colors[shape.colors[s]] });
      }
    });
    /* From back to front: each stroke first clears a gap in what lies under it. The colored
       line runs past both ends of the gap, to restore its own neighbors on tight curves. */
    strokes.sort(function (p, q) { return p.z - q.z; });
    strokes.forEach(function (s) {
      path(s, 0);
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineCap = "butt";
      ctx.lineWidth = line * 6;
      ctx.stroke();
      path(s, 2 * STEP);
      ctx.globalCompositeOperation = "source-over";
      ctx.lineCap = "round";
      ctx.lineWidth = line;
      ctx.strokeStyle = s.color;
      ctx.stroke();
    });
  }

  function path(s, extra) {
    var n = s.pts.length;
    ctx.beginPath();
    for (var j = -extra; j <= STEP + extra; j++) {
      var p = s.pts[(s.from + j + n) % n];
      if (j === -extra) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
    }
  }

  var width = 0, height = 0, margin = 0;

  function measure() {
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    var main = document.querySelector('[role="main"]');
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    margin = main ? Math.max(0, main.getBoundingClientRect().left) : 0;
  }

  function render(scroll) {
    ctx.clearRect(0, 0, width, height);
    /* Wide screens: inside the margin. Narrow screens: centered on the edge. */
    var wide = margin > 220;
    if (scene) {
      scene.render(ctx, { width: width, height: height, margin: margin, wide: wide }, scroll, palette());
      return;
    }
    var radius = wide ? Math.min(210, margin * 0.5) : Math.max(105, Math.min(170, width * 0.16));
    var inset = wide ? margin * 0.46 : 0;
    var line = wide ? 1.5 : 1.3;
    [0, 1].forEach(function (side) {
      var x = side ? width - inset : inset;
      var start = side ? height * (inner ? 0.42 : 1.02) : height * (inner ? 0.98 : 0.56);
      var speed = side ? 0.72 : 0.58;
      var gap = Math.max(height * 0.95, radius * 3);
      for (var k = 0; ; k++) {
        var y = start + k * gap - scroll * speed;
        if (y - radius > height) break;
        if (y + radius < 0) continue;
        var order = 2 * k + (inner ? 1 - side : side);
        var phase = order * 1.9;
        var turn = scroll * 0.0011 * (side ? -1 : 1);
        draw(KNOTS[(first + order) % KNOTS.length], x, y, radius,
          0.6 * sin(turn * 1.7 + phase), 0.7 * sin(turn * 1.3 + 0.6 * phase), turn + phase, line);
      }
    });
    ornaments.forEach(function (o) { o.style.transform = "rotate(" + (scroll * 0.045).toFixed(2) + "deg)"; });
  }

  var shown = 0, frame = 0, last = 0;

  function target() { return still.matches ? 0 : window.scrollY; }

  /* The drawing follows the scroll position with a short, smooth delay. */
  function tick(now) {
    var dt = Math.min(64, now - last || 16);
    last = now;
    shown += (target() - shown) * (1 - Math.exp(-dt / 110));
    if (Math.abs(target() - shown) < 0.3) shown = target();
    render(shown);
    frame = shown === target() ? 0 : requestAnimationFrame(tick);
  }

  function wake() {
    if (frame || shown === target()) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function reset() {
    measure();
    shown = target();
    render(shown);
  }

  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("resize", reset);
  window.addEventListener("load", reset);
  if (still.addEventListener) still.addEventListener("change", reset);
  document.addEventListener("site-mode", reset); /* sent by the script of the header */
  reset();
})();
