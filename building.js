/* =================================================================
   BUILDING: every room, prop and lamp, in metres-ish.
   x runs left to right, y up, z towards the street. Each floor is
   4 high; rooms are 6.6 wide, 4.6 deep and open at the front (z = 0).

   makeBuilding() returns { still, moving, lamps, look }
   The light in img/light.webp was baked for exactly this geometry, so
   move a wall or a table and the light has to be baked again.
   ================================================================= */
(function (root) {
  "use strict";
  var MAT = root.MAT, FLOOR = 4, HALF = 3.3, BACK = -4.6;

  root.makeBuilding = function () { var job = root.buildingSteps(), r; do r = job.next(); while (!r.done); return r.value; };
  /* The same, a floor at a time: each yield lets the browser breathe */
  root.buildingSteps = function* () {
    var k = new root.Kit(), lamps = [], look = {}, panels = [];
    var seed = 11; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function pick(a) { return a[Math.floor(rnd() * a.length)]; }

    /* A flat picture: a screen, a board, a sign. area is its part of the texture */
    function panel(name, w, h, o) {
      o = o || {};
      var m = k.m.slice(), N = k.n([0, 0, 1]), a = o.area || [0, 0, 1, 1];
      function spot(u, v) { var keep = k.m; k.m = m; var P = k.p([(u - 0.5) * w, (v - 0.5) * h, 0]); k.m = keep; return { p: P, n: N }; }
      var ch = k.chart(w, h, 8, spot), first = k.pos.length / 3;
      [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(function (t) {
        k.vertex(spot(t[0], t[1]).p, N, [(a[0] + (a[2] - a[0]) * t[0]) * 255, (1 - a[1] - (a[3] - a[1]) * t[1]) * 255, 0], o.lit ? MAT.screen : 0, ch, t[0], t[1]);
      });
      panels.push({ name: name, first: first, lit: !!o.lit });
    }

    /* ---- furniture ------------------------------------------------ */
    function table(w, d, h, top, leg) {
      k.box(-w / 2, h - 0.07, -d / 2, w / 2, h, d / 2, top, { mat: MAT.gloss, bevel: 0.02 });
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (s) { k.box(s[0] * (w / 2 - 0.1) - 0.04, 0, s[1] * (d / 2 - 0.1) - 0.04, s[0] * (w / 2 - 0.1) + 0.04, h - 0.07, s[1] * (d / 2 - 0.1) + 0.04, leg || top, { skip: "-y+y", bevel: 0.012, density: 10 }); });
    }
    function desk(w, d, color, dark) { // a desk with drawers on one side
      k.box(-w / 2, 0.92, -d / 2, w / 2, 1, d / 2, color, { mat: MAT.gloss });
      k.box(w / 2 - 0.62, 0, -d / 2 + 0.05, w / 2 - 0.05, 0.92, d / 2 - 0.05, dark, { skip: "-y+y" });
      for (var i = 0; i < 3; i++) { k.box(w / 2 - 0.58, 0.06 + i * 0.29, d / 2 - 0.06, w / 2 - 0.09, 0.31 + i * 0.29, d / 2 - 0.02, color, { skip: "-z", bevel: 0.01, density: 10 }); k.box(w / 2 - 0.42, 0.2 + i * 0.29, d / 2 - 0.02, w / 2 - 0.25, 0.225 + i * 0.29, d / 2 + 0.015, "#d9b46a", { bevel: 0, density: 6 }); }
      k.box(-w / 2 + 0.05, 0, -d / 2 + 0.05, -w / 2 + 0.13, 0.92, d / 2 - 0.05, dark, { skip: "-y+y" });
      k.box(-w / 2 + 0.13, 0.45, -d / 2 + 0.05, w / 2 - 0.62, 0.9, -d / 2 + 0.09, dark, { bevel: 0 });
    }
    function chair(color, leg) {
      k.box(-0.27, 0.5, -0.27, 0.27, 0.57, 0.27, color, { bevel: 0.02 });
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (s) { k.rod([[s[0] * 0.24, 0, s[1] * 0.24], [s[0] * 0.21, 0.5, s[1] * 0.21]], 0.025, leg, { seg: 6 }); });
      k.rod([[-0.22, 0.55, 0.23], [-0.23, 1.18, 0.3]], 0.024, leg, { seg: 6 }); k.rod([[0.22, 0.55, 0.23], [0.23, 1.18, 0.3]], 0.024, leg, { seg: 6 });
      k.box(-0.27, 0.86, 0.25, 0.27, 1.2, 0.3, color, { bevel: 0.02 });
    }
    function books(w, h, colors) { // a row of books standing on y = 0
      for (var x = 0; x < w - 0.05;) { var t = 0.05 + rnd() * 0.06, bh = h * (0.7 + rnd() * 0.3); if (rnd() > 0.08) k.box(x, 0, 0, Math.min(w, x + t - 0.005), bh, 0.2 + rnd() * 0.05, pick(colors), { bevel: 0.008, density: 8, skip: "-y-z" }); x += t; }
    }
    function pile(n, w, d, colors) { for (var i = 0, y = 0; i < n; i++) { var t = 0.05 + rnd() * 0.05; k.push().move((rnd() - 0.5) * 0.05, y, (rnd() - 0.5) * 0.05).ry((rnd() - 0.5) * 22).box(-w / 2, 0, -d / 2, w / 2, t, d / 2, pick(colors), { bevel: 0.01, density: 10 }).pop(); y += t; } }
    function shelf(w, h, d, rows, wood, fill) {
      k.box(-w / 2, 0, 0, -w / 2 + 0.06, h, d, wood); k.box(w / 2 - 0.06, 0, 0, w / 2, h, d, wood);
      k.box(-w / 2 + 0.06, 0, 0, w / 2 - 0.06, h, 0.03, wood, { bevel: 0, skip: "-x+x-y+y" });
      for (var i = 0; i <= rows; i++) { var y = i * (h - 0.05) / rows; k.box(-w / 2 + 0.06, y, 0.03, w / 2 - 0.06, y + 0.05, d, wood, { skip: "-x+x-z", bevel: 0.01 }); if (i < rows) k.at(-w / 2 + 0.08, y + 0.05, 0.05, function () { fill(i, w - 0.16, (h - 0.05) / rows - 0.05); }); }
    }
    function pot(r, h, color) { k.turn([[0, 0], [r * 0.7, 0], [r, h], [r * 1.12, h], [r * 1.12, h * 1.16], [r * 0.92, h * 1.16], [r * 0.9, h], [0, h]], color, { seg: 16 }); }
    function leaves(n, l, w, lift, color, color2) { // arching leaves from one point
      for (var i = 0; i < n; i++) {
        var a = i / n * 6.283 + rnd() * 0.5, L = l * (0.75 + rnd() * 0.4), up = lift * (0.6 + rnd() * 0.7), c = i % 2 ? color : color2, col = root.kitMath.rgb(c);
        var pts = []; for (var j = 0; j <= 5; j++) { var t = j / 5; pts.push([L * t * (1 - 0.15 * t), up * Math.sin(t * 2.2) - 0.1 * t * t, w * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08))]); }
        k.push().ry(a * 57.3);
        var ch = k.chart(L, w * 2, 5, (function (P, m) { return function (u, v) { var f = u * 5, j = Math.min(4, Math.floor(f)), t = f - j, x = P[j][0] + (P[j + 1][0] - P[j][0]) * t, y = P[j][1] + (P[j + 1][1] - P[j][1]) * t, ww = P[j][2] + (P[j + 1][2] - P[j][2]) * t, keep = k.m; k.m = m; var r = { p: k.p([x, y + 0.01, (v - 0.5) * 2 * ww]), n: k.n([0, 1, 0]) }; k.m = keep; return r; }; })(pts, k.m.slice()));
        var N = k.n([-0.25, 1, 0]), rows = pts.map(function (p, j) { return [-1, 0, 1].map(function (s) { return k.vertex(k.p([p[0], p[1] - (s ? 0.03 : 0), p[2] * s]), N, col, MAT.leaf, ch, j / 5, (s + 1) / 2); }); });
        for (j = 0; j < 5; j++) for (var s = 0; s < 2; s++) { k.tri(rows[j][s], rows[j][s + 1], rows[j + 1][s]); k.tri(rows[j][s + 1], rows[j + 1][s + 1], rows[j + 1][s]); }
        k.pop();
      }
    }
    function plant(r, h, color, n, l, lift) { pot(r, h, color); k.at(0, h, 0, function () { leaves(n || 9, l || 0.6, 0.1, lift || 0.5, "#3f8a4a", "#2e6e41"); }); }
    function monitor(name, room) {
      k.can(0, 0, 0, 0.24, 0.22, 0.025, "#2b2f33", { mat: MAT.metal, seg: 22 });
      k.box(-0.05, 0.02, -0.06, 0.05, 0.45, -0.02, "#2b2f33", { bevel: 0.01 });
      k.box(-0.78, 0.3, -0.03, 0.78, 1.46, 0.025, "#1d2023", { bevel: 0.018 });
      k.at(0, 0.88, 0.0265, function () { panel(name, 1.5, 1.09, { lit: true }); look[room] = { at: k.p([0, 0, 0]), n: k.n([0, 0, 1]) }; });
      k.box(-0.36, 0, 0.32, 0.36, 0.022, 0.56, "#e8e4da", { bevel: 0.008 }); // keyboard
      for (var r = 0; r < 4; r++) k.box(-0.33, 0.022, 0.345 + r * 0.05, 0.33, 0.032, 0.382 + r * 0.05, "#c9c5ba", { bevel: 0, density: 6, skip: "-y" });
      k.box(0.46, 0, 0.36, 0.56, 0.035, 0.52, "#e8e4da", { bevel: 0.014 });
    }
    function phone(name) { // leaning on a little wooden stand
      k.box(-0.17, 0, -0.1, 0.17, 0.05, 0.12, "#b98652", { bevel: 0.012 });
      k.push().move(0, 0.04, 0.02).rx(-9).box(-0.19, 0, -0.03, 0.19, 0.8, 0.005, "#17191b", { bevel: 0.02 });
      k.at(0, 0.4, 0.0062, function () { panel(name, 0.35, 0.757, { lit: true }); }); k.pop();
    }
    function pendant(x, y, z, drop, color, room, power) { // a hanging enamel lamp
      k.rod([[x, y, z], [x, y - drop, z]], 0.012, "#2a2a28", { seg: 5, density: 3 });
      k.push().move(x, y - drop - 0.28, z).turn([[0.34, 0], [0.31, 0.08], [0.12, 0.22], [0.05, 0.28], [0, 0.28]], color, { seg: 22, mat: MAT.gloss, smooth: true })
        .turn([[0.33, 0.004], [0.3, 0.075], [0.115, 0.21], [0, 0.21]], "#fff3d6", { seg: 22, inside: true }).pop();
      k.ball(x, y - drop - 0.22, z, 0.085, "#ffe2a6", { mat: MAT.bulb, rings: 7, seg: 12, density: 4 });
      lamps.push({ p: k.p([x, y - drop - 0.25, z]), r: 0.1, power: power || 13, room: room });
    }
    /* A wall in the x/y plane with an opening [x0, y0, x1, y1] */
    function wallZ(x0, y0, x1, y1, z0, z1, inside, outside, hole) {
      var o = { bevel: 0, face: { "+z": inside, "-z": outside }, density: 12 };
      if (!hole) return k.box(x0, y0, z0, x1, y1, z1, inside, o);
      k.box(x0, y0, z0, hole[0], y1, z1, inside, o); k.box(hole[2], y0, z0, x1, y1, z1, inside, o);
      k.box(hole[0], y0, z0, hole[2], hole[1], z1, inside, o); k.box(hole[0], hole[3], z0, hole[2], y1, z1, inside, o);
    }
    function wallX(x0, x1, y0, y1, z0, z1, left, right, hole) {
      var o = { bevel: 0, face: { "-x": left, "+x": right }, density: 12 };
      if (!hole) return k.box(x0, y0, z0, x1, y1, z1, left, o);
      k.box(x0, y0, z0, x1, y1, hole[0], left, o); k.box(x0, y0, hole[2], x1, y1, z1, left, o);
      k.box(x0, y0, hole[0], x1, hole[1], hole[2], left, o); k.box(x0, hole[3], hole[0], x1, y1, hole[2], left, o);
    }
    function grille(w, h, bars, frame, bar) { // a window frame with the bars every Indian window has
      k.box(-w / 2, 0, -0.06, w / 2, 0.09, 0.09, frame); k.box(-w / 2, h - 0.09, -0.06, w / 2, h, 0.09, frame);
      k.box(-w / 2, 0.09, -0.06, -w / 2 + 0.09, h - 0.09, 0.09, frame, { skip: "-y+y" }); k.box(w / 2 - 0.09, 0.09, -0.06, w / 2, h - 0.09, 0.09, frame, { skip: "-y+y" });
      for (var i = 1; i < bars; i++) { var x = -w / 2 + w * i / bars; k.rod([[x, 0.09, 0], [x, h - 0.09, 0]], 0.014, bar, { seg: 5, density: 3, mat: MAT.metal }); }
      k.box(-w / 2 + 0.09, h / 2 - 0.02, -0.02, w / 2 - 0.09, h / 2 + 0.02, 0.02, bar, { bevel: 0, density: 6 });
    }
    function rug(rx, rz, color, color2) { k.push().scale(rx, 1, rz).can(0, 0, 0, 1, 1, 0.02, color, { seg: 40 }).can(0, 0.02, 0, 0.84, 0.84, 0.004, color2, { seg: 40 }).can(0, 0.024, 0, 0.72, 0.72, 0.004, color, { seg: 40 }).pop(); }
    function picture(w, h, color, inside) { k.box(-w / 2, -h / 2, 0, w / 2, h / 2, 0.05, color, { bevel: 0.015, density: 10 }); k.box(-w / 2 + 0.06, -h / 2 + 0.06, 0.05, w / 2 - 0.06, h / 2 - 0.06, 0.054, inside, { bevel: 0, density: 6, skip: "-z" }); }

    /* ---- the shell ------------------------------------------------ */
    var MINT = "#c4e2d3", CREAM = "#fbf3df", OXIDE = "#a8412c";
    // paint inside: ground, music, detective, sky, learn, thrift
    var paint = ["#e8d9b5", "#ef8d78", "#6f3036", "#2f5688", "#efb544", "#a9cfa0"];
    var side = ["#dccba2", "#e67f6b", "#642a30", "#2a4e7d", "#e5a836", "#9cc493"];
    var ground = [MAT.tiles, MAT.wood, MAT.wood, MAT.tiles, MAT.gloss, MAT.tiles];
    var floorColor = ["#cfc3a4", "#b9784a", "#7e4a2c", "#dfe6e4", "#b04a33", "#e9dcc0"];
    var backHole = [null, [1.5, 1.3, 2.7, 2.9], null, [-2.75, 0.95, 0.75, 3.15], [1.45, 1.55, 2.75, 2.95], [-0.3, 1.5, 0.75, 2.95]];
    for (var f = 0; f < 6; f++) {
      k.push().move(0, f * FLOOR, 0);
      k.box(-3.5, -0.38, -4.8, 3.5, 0, 0.14, OXIDE, { bevel: 0.03, face: { "-y": "#f4efe2", "+y": floorColor[f] }, faceMat: { "+y": ground[f] }, density: 13 });
      var h = 3.62;
      if (f) {
        wallZ(-3.5, 0, 3.5, h, -4.8, BACK, paint[f], MINT, backHole[f]);
        wallX(-3.5, -HALF, 0, h, BACK, 0, MINT, side[f]);
        wallX(HALF, 3.5, 0, h, BACK, 0, side[f], MINT, f === 4 || f === 2 ? null : [-3.1, 1.3, -1.7, 2.9]);
        if (backHole[f]) { var b = backHole[f]; k.at((b[0] + b[2]) / 2, b[1], -4.68, function () { grille(b[2] - b[0], b[3] - b[1], f === 3 ? 14 : 7, CREAM, "#5b6f6c"); }); }
        if (f !== 4 && f !== 2) k.push().move(3.4, 1.3, -2.4).ry(90), grille(1.4, 1.6, 7, CREAM, "#5b6f6c"), k.pop();
        k.box(-HALF, 0, BACK, HALF, 0.14, BACK + 0.03, f === 2 ? "#4a1f1f" : CREAM, { skip: "-y-z", bevel: 0.008 }); // skirting
      }
      // painted columns at the open front
      k.box(-3.56, 0, -0.16, -3.24, h, 0.1, CREAM, { skip: "-y+y" }); k.box(3.24, 0, -0.16, 3.56, h, 0.1, CREAM, { skip: "-y+y" });
      if (f) { // a sun shade over the side window, and a pipe down the wall
        if (f !== 4 && f !== 2) k.box(3.5, 2.98, -3.3, 4.05, 3.06, -1.5, OXIDE);
      }
      k.pop();
    }
    k.rod([[3.62, 0, -4.2], [3.62, 24.4, -4.2]], 0.06, "#e8e2d0", { density: 4 });
    // roof slab
    k.push().move(0, 24, 0);
    k.box(-3.6, -0.38, -4.9, 3.6, 0, 0.24, OXIDE, { bevel: 0.03, face: { "-y": "#f4efe2", "+y": "#c9b99a" }, density: 13 });
    k.pop();

    yield;
    /* ---- LEARNLOOP, fourth floor: a classroom ---------------------- */
    k.push().move(0, 16, 0);
    k.box(-3.02, 1.02, BACK, 0.92, 3.18, BACK + 0.07, "#8a5a32"); // chalkboard
    k.at(-1.05, 2.1, BACK + 0.0715, function () { panel("board", 3.76, 1.98); });
    k.box(-2.8, 0.94, BACK + 0.05, 0.7, 0.99, BACK + 0.2, "#8a5a32", { bevel: 0.01 });
    [["#ffffff", -2.2], ["#f2c84b", -1.95], ["#e88a9a", -1.76]].forEach(function (c) { k.rod([[c[1], 1.005, BACK + 0.13], [c[1] + 0.12, 1.005, BACK + 0.13]], 0.014, c[0], { seg: 6 }); });
    k.box(-0.2, 0.99, BACK + 0.07, 0.12, 1.07, BACK + 0.18, "#4a5b6a", { bevel: 0.015 });
    k.push().move(2.1, 0, -2.75).ry(-7); desk(2.2, 1.15, "#b06a3a", "#8a4c28");
    k.at(-0.12, 1, -0.12, function () { monitor("learnloop-home", 4); }); k.push().move(0.86, 1, 0.12).ry(-12); phone("learnloop-signup"); k.pop();
    k.at(-0.92, 1, 0.3, function () { pile(3, 0.26, 0.34, ["#c8432f", "#2f6d8a", "#f1e6c8", "#3f7d55"]); }); k.pop();
    k.push().move(1.9, 0, -1.55).ry(0); k.pop();
    [[-2.05, -2.55], [-2.05, -1.05], [0.05, -1.05], [-0.1, -2.6]].forEach(function (p, i) { // desks and benches
      k.push().move(p[0], 0, p[1]).ry((i % 2 ? 1 : -1) * 2);
      k.push().move(0, 0.74, -0.12).rx(6).box(-0.72, -0.03, -0.27, 0.72, 0.03, 0.27, "#d99a55", { mat: MAT.gloss }).pop();
      [-0.62, 0.62].forEach(function (x) { k.box(x - 0.03, 0, -0.34, x + 0.03, 0.72, -0.27, "#33413f", { bevel: 0.01 }); k.box(x - 0.03, 0, 0.05, x + 0.03, 0.7, 0.12, "#33413f", { bevel: 0.01 }); k.box(x - 0.03, 0.03, -0.3, x + 0.03, 0.09, 0.66, "#33413f", { bevel: 0.01 }); k.box(x - 0.03, 0.05, 0.5, x + 0.03, 0.42, 0.57, "#33413f", { bevel: 0.01 }); });
      k.box(-0.72, 0.41, 0.38, 0.72, 0.46, 0.68, "#d99a55", { mat: MAT.gloss });
      if (i === 0) k.push().move(-0.3, 0.8, -0.1).rx(6).box(-0.17, 0, -0.12, 0.17, 0.02, 0.12, "#fbf6e8", { bevel: 0.004 }).box(0.002, 0.02, -0.12, 0.006, 0.022, 0.12, "#c9bfa8", { bevel: 0 }).pop();
      if (i === 1) k.at(0.25, 0.78, -0.05, function () { pile(2, 0.22, 0.3, ["#2f6d8a", "#e0563c", "#f1e6c8"]); });
      if (i === 2) { k.at(-0.2, 0.78, -0.08, function () { pile(3, 0.22, 0.3, ["#3f7d55", "#f2c84b", "#c8432f"]); }); }
      k.pop();
    });
    k.at(2.55, 2.98, BACK, function () {}); 
    k.at(-2.75, 0, -4.05, function () { plant(0.2, 0.34, "#c2623d", 10, 0.6, 0.62); });
    k.push().move(HALF, 0.02, -0.98).ry(-90); k.at(0, 0, 0, function () { shelf(1.62, 2.15, 0.34, 4, "#9a5b30", function (i, w, hh) { if (i === 3) { k.at(0.3, 0, 0.14, function () { globe(); }); k.at(0.72, 0, 0.02, function () { books(w - 0.72, hh, ["#c8432f", "#2f6d8a", "#f1e6c8", "#3f7d55", "#f2c84b"]); }); } else books(w, hh, ["#c8432f", "#2f6d8a", "#f1e6c8", "#3f7d55", "#e79a3a", "#7a3f63"]); }); }); k.pop();
    function globe() { k.can(0, 0, 0, 0.12, 0.09, 0.03, "#5a3820"); k.rod([[0, 0.02, 0], [0, 0.08, 0]], 0.015, "#c9a24a"); k.ball(0, 0.24, 0, 0.16, "#3f8fb0", { mat: MAT.gloss }); k.rod([[-0.13, 0.12, 0], [-0.19, 0.24, 0], [-0.12, 0.38, 0], [0.02, 0.43, 0]], 0.01, "#c9a24a", { mat: MAT.metal }); k.push().move(0.05, 0.28, 0.115).ry(20).scale(1, 0.8, 0.45).ball(0, 0, 0, 0.09, "#7fb069", { rings: 6, seg: 9 }).pop(); k.push().move(-0.08, 0.19, 0.11).ry(-35).scale(0.7, 1, 0.4).ball(0, 0, 0, 0.075, "#7fb069", { rings: 6, seg: 9 }).pop(); }
    pendant(-1.1, 3.6, -1.9, 0.62, "#2f7d62", 4, 15); pendant(1.7, 3.6, -1.6, 0.62, "#2f7d62", 4, 11);
    k.pop();

    yield;
    /* ---- MODELTHRIFT, fifth floor: an accounts office --------------- */
    k.push().move(0, 20, 0);
    var REDS = ["#b8322a", "#a52a26", "#c73f30", "#b8322a", "#8e2422"];
    k.push().move(-2.05, 0, BACK + 0.02); shelf(2.1, 3.0, 0.42, 5, "#7a4a2a", function (i, w, hh) {
      if (i === 2) { k.at(0.02, 0, 0, function () { books(0.8, hh, REDS); }); k.at(1.3, 0, 0.18, function () { pile(4, 0.42, 0.3, REDS); }); }
      else if (i === 4) { k.at(0.35, 0, 0.16, function () { pile(3, 0.4, 0.28, ["#e8dcc0", "#d9c9a2"]); }); k.at(1.0, 0, 0.0, function () { books(0.85, hh, REDS); }); }
      else books(w, hh, REDS);
    }); k.pop();
    // the counter with the bill printer
    k.push().move(-1.55, 0, -1.75).ry(9); k.box(-1.15, 0, -0.4, 1.15, 0.98, 0.4, "#7a4a2a", { skip: "-y+y" }); k.box(-1.22, 0.98, -0.47, 1.22, 1.06, 0.47, "#c58a52", { mat: MAT.gloss });
    for (var i = 0; i < 3; i++) k.box(-1.05 + i * 0.72, 0.12, 0.4, -0.41 + i * 0.72, 0.86, 0.425, "#8c5733", { skip: "-z", bevel: 0.012 });
    k.at(0.2, 1.06, 0, function () { // printer body; the paper itself moves, so it lives below
      k.box(-0.52, 0, -0.34, 0.52, 0.34, 0.34, "#e9e4d6", { bevel: 0.05 }); k.box(-0.5, 0.34, -0.32, 0.5, 0.46, -0.06, "#d8d2c2", { bevel: 0.035 }); k.box(-0.42, 0.335, -0.045, 0.42, 0.352, 0.03, "#23282a", { bevel: 0 });
      k.box(0.26, 0.34, 0.1, 0.42, 0.365, 0.24, "#d9482b", { bevel: 0.01 }); k.box(-0.4, 0.34, 0.12, 0.1, 0.35, 0.22, "#7fae8f", { bevel: 0.004 });
      look.paper = { at: k.p([0, 0.34, -0.01]), axes: k.m.slice(0, 9) };
    });
    k.at(-0.85, 1.06, 0.05, function () { for (var i = 0; i < 4; i++) k.can((i % 2) * 0.15 - 0.05, 0, i > 1 ? 0.16 : 0, 0.062, 0.062, 0.05 + rnd() * 0.2, "#e2b33c", { mat: MAT.metal, seg: 16 }); }); k.pop();
    // desk
    k.push().move(1.95, 0, -2.7).ry(-8); desk(2.25, 1.15, "#9c5f35", "#74421f"); k.at(-0.12, 1, -0.12, function () { monitor("modelthrift-report", 5); }); k.push().move(0.88, 1, 0.12).ry(-12); phone("modelthrift-phone"); k.pop();
    k.at(-0.9, 1, 0.32, function () { k.push().ry(16).box(-0.13, 0, -0.18, 0.13, 0.045, 0.18, "#2f3a3c", { bevel: 0.012 }).box(-0.1, 0.045, -0.15, 0.1, 0.052, -0.08, "#a9c9a5", { bevel: 0 }); for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) k.box(-0.1 + c * 0.052, 0.045, -0.055 + r * 0.05, -0.062 + c * 0.052, 0.058, -0.02 + r * 0.05, c === 3 ? "#e79a3a" : "#e8e4da", { bevel: 0, density: 5, skip: "-y" }); k.pop(); }); k.pop();
    // steel safe with a balance on top
    k.push().move(2.72, 0, -4.02); k.box(-0.48, 0.05, -0.46, 0.48, 1.3, 0.46, "#5f7c86", { mat: MAT.metal, bevel: 0.03 }); k.box(-0.42, 0.12, 0.46, 0.42, 1.23, 0.5, "#6d8c97", { mat: MAT.metal, skip: "-z" }); k.push().move(0.1, 0.72, 0.5).rx(90).can(0, 0, 0, 0.11, 0.09, 0.05, "#d8dcd8", { mat: MAT.metal }).pop(); k.rod([[-0.24, 0.6, 0.53], [-0.24, 0.84, 0.53]], 0.022, "#d8dcd8", { mat: MAT.metal });
    k.at(0, 1.3, 0, function () { k.can(0, 0, 0, 0.17, 0.13, 0.05, "#c9a24a", { mat: MAT.metal }); k.rod([[0, 0.04, 0], [0, 0.62, 0]], 0.02, "#c9a24a", { mat: MAT.metal }); k.rod([[-0.36, 0.54, 0], [0, 0.6, 0], [0.36, 0.66, 0]], 0.014, "#c9a24a", { mat: MAT.metal }); [[-0.36, 0.54], [0.36, 0.66]].forEach(function (p) { k.rod([[p[0], p[1], 0], [p[0] - 0.1, p[1] - 0.32, 0]], 0.005, "#c9a24a", { seg: 4 }); k.rod([[p[0], p[1], 0], [p[0] + 0.1, p[1] - 0.32, 0]], 0.005, "#c9a24a", { seg: 4 }); k.can(p[0], p[1] - 0.36, 0, 0.07, 0.13, 0.04, "#c9a24a", { mat: MAT.metal }); }); }); k.pop();
    k.push().move(1.9, 2.55, BACK).box(-0.36, -0.5, 0, 0.36, 0.42, 0.03, "#fbf6e8", { bevel: 0.006 }).box(-0.36, 0.2, 0.03, 0.36, 0.42, 0.036, "#c8432f", { bevel: 0 }); for (i = 0; i < 28; i++) k.box(-0.3 + (i % 7) * 0.088, 0.1 - Math.floor(i / 7) * 0.13, 0.03, -0.25 + (i % 7) * 0.088, 0.15 - Math.floor(i / 7) * 0.13, 0.033, i % 7 ? "#6b7270" : "#c8432f", { bevel: 0, density: 4, skip: "-z" }); k.pop();
    k.push().move(0.85, 0, -1.0).ry(200); chair("#c8432f", "#33413f"); k.pop();
    pendant(-1.45, 3.6, -1.7, 0.7, "#c8432f", 5, 14); pendant(1.6, 3.6, -1.7, 0.6, "#c8432f", 5, 12);
    k.pop();

    yield;
    /* ---- SKYCAST, third floor: a weather room ----------------------- */
    k.push().move(0, 12, 0);
    k.at(-0.9, 0, -2.0, function () { rug(1.75, 1.05, "#f1e6c8", "#e0563c"); });
    k.push().move(-1.25, 0, -2.1); // telescope
    [90, 210, 330].forEach(function (d) { var a = d * Math.PI / 180; k.rod([[Math.cos(a) * 0.46, 0.02, Math.sin(a) * 0.46], [0, 1.18, 0]], 0.026, "#8a5a32", { density: 6 }); });
    k.can(0, 1.14, 0, 0.07, 0.07, 0.12, "#c9a24a", { mat: MAT.metal }); k.push().move(0, 1.34, 0).ry(-24).rx(-64);
    k.turn([[0, -0.62], [0.055, -0.62], [0.055, -0.46], [0.085, -0.44], [0.085, 0.1], [0.12, 0.14], [0.12, 0.9], [0.145, 0.9], [0.145, 1.02], [0.12, 1.02], [0.11, 0.96], [0, 0.96]], "#f4efe2", { mat: MAT.gloss, seg: 20 }); k.turn([[0.124, 0.18], [0.124, 0.26]], "#c9a24a", { mat: MAT.metal, seg: 20 }); k.turn([[0.09, -0.4], [0.09, -0.32]], "#c9a24a", { mat: MAT.metal, seg: 20 }); k.pop(); k.pop();
    k.push().move(1.95, 0, -2.7).ry(-8); desk(2.2, 1.15, "#e8e2d2", "#c7c0ac"); k.at(-0.12, 1, -0.12, function () { monitor("skycast", 3); }); k.push().move(0.86, 1, 0.12).ry(-12); phone("skycast-phone"); k.pop();
    k.at(-0.88, 1, 0.3, function () { k.can(0, 0, 0, 0.075, 0.06, 0.15, "#e0563c", { mat: MAT.gloss, seg: 16 }); }); k.pop();
    // barometer, thermometer, umbrella stand, plants, paper clouds
    k.push().move(1.5, 2.6, BACK + 0.02).rx(90).can(0, 0, 0, 0.3, 0.28, 0.07, "#8a5a32", { seg: 28 }).can(0, 0.07, 0, 0.23, 0.23, 0.012, "#fbf6e8", { seg: 28 }).pop(); k.rod([[1.5, 2.6, BACK + 0.11], [1.62, 2.74, BACK + 0.11]], 0.012, "#c8432f"); 
    k.box(2.3, 2.05, BACK, 2.5, 3.0, BACK + 0.04, "#fbf6e8", { bevel: 0.01 }); k.rod([[2.4, 2.18, BACK + 0.05], [2.4, 2.72, BACK + 0.05]], 0.016, "#c8432f"); k.ball(2.4, 2.17, BACK + 0.055, 0.035, "#c8432f", { rings: 6, seg: 10 });
    k.push().move(-2.9, 0, -0.62); k.turn([[0, 0], [0.17, 0], [0.19, 0.55], [0.165, 0.55], [0.15, 0.03], [0, 0.03]], "#d9b46a", { mat: MAT.metal, seg: 18 }); k.rod([[-0.05, 0.05, 0], [0.09, 1.02, 0.03]], function (t) { return 0.065 * (1 - t * 0.75); }, "#c8432f", { seg: 9 }); k.rod([[0.09, 1.0, 0.03], [0.11, 1.12, 0.03], [0.17, 1.15, 0.03], [0.2, 1.09, 0.03]], 0.014, "#5a3820"); k.rod([[0.08, 0.05, 0.05], [-0.07, 0.98, -0.03]], function (t) { return 0.06 * (1 - t * 0.75); }, "#f2c84b", { seg: 9 }); k.pop();
    k.at(-2.75, 0, -3.95, function () { plant(0.24, 0.4, "#f1e6c8", 12, 0.78, 0.95); }); k.at(0.62, 0, -4.1, function () { plant(0.17, 0.28, "#e0563c", 9, 0.42, 0.55); });
    [[-2.2, 2.75, -1.35, 1], [-0.35, 3.0, -1.0, 0.75], [1.2, 2.85, -1.2, 0.85]].forEach(function (c) { k.rod([[c[0], 3.6, c[2]], [c[0], c[1] + 0.12, c[2]]], 0.006, "#dfe6e4", { seg: 4, density: 3 }); k.push().move(c[0], c[1], c[2]).scale(c[3], c[3], c[3]); k.ball(0, 0, 0, 0.2, "#ffffff", { density: 9 }); k.ball(-0.22, -0.05, 0, 0.14, "#ffffff", { density: 9 }); k.ball(0.22, -0.04, 0, 0.15, "#ffffff", { density: 9 }); k.ball(0.09, 0.07, 0.04, 0.15, "#ffffff", { density: 9 }); k.pop(); });
    lamp3(); function lamp3() { // a paper moon for a lamp
      k.rod([[0.2, 3.6, -2.2], [0.2, 3.0, -2.2]], 0.01, "#dfe6e4", { seg: 4, density: 3 }); k.ball(0.2, 2.72, -2.2, 0.3, "#ffe9bd", { mat: MAT.bulb, seg: 22, rings: 12, density: 5 }); lamps.push({ p: k.p([0.2, 2.72, -2.2]), r: 0.33, power: 21, room: 3 });
    }
    k.pop();

    yield;
    /* ---- DEVDETECTIVE, second floor: a detective's office ----------- */
    k.push().move(0, 8, 0);
    k.box(-HALF, 0.14, BACK, HALF, 1.0, BACK + 0.05, "#5b341f", { skip: "-y-z" }); k.box(-HALF, 1.0, BACK, HALF, 1.07, BACK + 0.09, "#6d4227", { skip: "-z" });
    for (i = 0; i < 9; i++) k.box(-3.2 + i * 0.72, 0.24, BACK + 0.05, -2.62 + i * 0.72, 0.9, BACK + 0.066, "#643a23", { skip: "-z", bevel: 0.012 });
    k.box(-3.05, 1.2, BACK, 0.75, 3.24, BACK + 0.06, "#4a2a18"); k.at(-1.15, 2.22, BACK + 0.0615, function () { panel("cork", 3.62, 1.86); });
    // corner: hat stand
    k.push().move(-2.8, 0, -1.1); k.can(0, 0, 0, 0.22, 0.18, 0.05, "#3b2113"); k.rod([[0, 0.04, 0], [0, 2.1, 0]], 0.028, "#3b2113"); [20, 140, 260].forEach(function (d) { var a = d * Math.PI / 180; k.rod([[0, 1.86, 0], [Math.cos(a) * 0.16, 1.9, Math.sin(a) * 0.16], [Math.cos(a) * 0.22, 2.02, Math.sin(a) * 0.22]], 0.017, "#3b2113"); });
    k.push().move(0.02, 2.1, 0).rz(-7).turn([[0, 0.0], [0.3, -0.015], [0.31, 0.005], [0.18, 0.02], [0.165, 0.16], [0.11, 0.2], [0, 0.17]], "#8d7652", { seg: 22 }).turn([[0.183, 0.02], [0.176, 0.07]], "#2b2320", { seg: 22 }).pop();
    k.push().move(0.13, 0.62, 0.1).ry(30); k.cut([[-0.14, 1.26], [0.14, 1.26], [0.27, 1.0], [0.24, 0.55], [0.34, 0], [-0.34, 0], [-0.24, 0.55], [-0.27, 1.0]], -0.06, 0.07, "#b59a6a"); k.box(-0.25, 0.56, -0.07, 0.25, 0.64, 0.085, "#8d7652", { bevel: 0.01 }); k.pop(); k.pop();
    // armchair and rug
    k.at(-1.15, 0, -1.85, function () { rug(1.55, 1.0, "#2f5d50", "#d9b46a"); }); k.push().move(-1.35, 0.02, -2.1).ry(24);
    k.box(-0.42, 0.14, -0.4, 0.42, 0.42, 0.42, "#7d3b22", { bevel: 0.05 }); k.box(-0.38, 0.42, -0.26, 0.38, 0.56, 0.44, "#94492b", { bevel: 0.05 }); k.push().move(0, 0.4, -0.36).rx(-8).box(-0.46, 0, -0.12, 0.46, 0.86, 0.12, "#7d3b22", { bevel: 0.07 }).pop(); k.box(-0.6, 0.14, -0.42, -0.4, 0.74, 0.46, "#7d3b22", { bevel: 0.06 }); k.box(0.4, 0.14, -0.42, 0.6, 0.74, 0.46, "#7d3b22", { bevel: 0.06 }); [[-0.5, -0.32], [0.5, -0.32], [0.5, 0.36], [-0.5, 0.36]].forEach(function (p) { k.can(p[0], 0, p[1], 0.03, 0.04, 0.15, "#3b2113", { seg: 8 }); }); k.pop();
    k.push().move(-0.2, 0.02, -1.35); k.can(0, 0, 0, 0.16, 0.12, 0.03, "#3b2113"); k.rod([[0, 0.02, 0], [0, 0.55, 0]], 0.025, "#3b2113"); k.can(0, 0.55, 0, 0.26, 0.26, 0.04, "#5b341f", { mat: MAT.gloss, seg: 24 }); k.can(0.06, 0.59, 0.03, 0.05, 0.065, 0.1, "#fbf6e8", { mat: MAT.gloss, seg: 14 }); k.at(-0.09, 0.59, -0.05, function () { pile(2, 0.16, 0.22, ["#2f5d50", "#c9a24a"]); }); k.pop();
    // filing cabinets and desk
    [2.05, 2.72].forEach(function (x, j) { k.push().move(x, 0, -4.18); k.box(-0.31, 0, -0.32, 0.31, 1.5, 0.32, j ? "#4f6b58" : "#5c7a66", { mat: MAT.metal }); for (var r = 0; r < 3; r++) { k.box(-0.27, 0.06 + r * 0.48, 0.32, 0.27, 0.5 + r * 0.48, 0.345, "#6d8c77", { mat: MAT.metal, skip: "-z", bevel: 0.01 }); k.box(-0.08, 0.32 + r * 0.48, 0.345, 0.08, 0.36 + r * 0.48, 0.375, "#d9b46a", { bevel: 0.006, density: 6 }); } k.pop(); });
    k.at(2.05, 1.5, -4.18, function () { pile(3, 0.36, 0.28, ["#e8dcc0", "#d9c9a2", "#c9a24a"]); }); k.at(2.75, 1.5, -4.18, function () { k.ball(0, 0.17, 0, 0.15, "#e8dcc0", { mat: MAT.gloss }); k.can(0, 0, 0, 0.11, 0.08, 0.05, "#e8dcc0"); });
    k.push().move(1.95, 0, -2.55).ry(-8); desk(2.2, 1.15, "#6d3f22", "#4f2b15"); k.at(0, 1, -0.12, function () { monitor("devdetective", 2); });
    k.push().move(0.93, 1, 0.1); k.can(0, 0, 0, 0.12, 0.1, 0.03, "#c9a24a", { mat: MAT.metal }); k.rod([[0, 0.02, 0], [0, 0.42, -0.02]], 0.014, "#c9a24a", { mat: MAT.metal }); k.push().move(0, 0.42, 0.02).rx(10).cut([[-0.2, 0], [0.2, 0], [0.17, 0.09], [0.1, 0.13], [-0.1, 0.13], [-0.17, 0.09]], -0.09, 0.09, "#1f7a4d", { mat: MAT.gloss }).box(-0.17, -0.02, -0.05, 0.17, -0.001, 0.05, "#ffe2a6", { mat: MAT.bulb, bevel: 0, density: 5 }).pop(); lamps.push({ p: k.p([0, 0.36, 0.05]), r: 0.06, power: 3.2, room: 2 }); k.pop();
    k.push().move(-0.9, 1.012, 0.36).ry(35); k.rod([[0.1, 0, 0], [0.34, 0, 0]], 0.02, "#3b2113"); (function () { var r = []; for (var i = 0; i <= 20; i++) r.push([Math.cos(i / 20 * 6.283) * 0.12 - 0.02, 0.004, Math.sin(i / 20 * 6.283) * 0.12]); k.rod(r, 0.014, "#c9a24a", { mat: MAT.metal, seg: 6 }); })(); k.pop(); k.pop();
    pendant(-1.2, 3.6, -1.9, 0.4, "#c9a24a", 2, 21); pendant(1.5, 3.6, -1.5, 0.4, "#c9a24a", 2, 13);
    k.pop();

    yield;
    /* ---- MUSIC BLOCKS, first floor: a music room -------------------- */
    k.push().move(0, 4, 0);
    // the big piano's stand; the keys move, so they live below
    k.push().move(-0.35, 0, -1.95).rx(13); k.box(-2.42, 0.06, -0.98, 2.42, 0.34, 0.9, "#3a2a3f", { bevel: 0.04, mat: MAT.gloss }); k.box(-2.42, 0.34, -0.98, 2.42, 0.62, -0.78, "#3a2a3f", { bevel: 0.03, mat: MAT.gloss }); k.box(-2.42, 0.34, -0.8, -2.28, 0.5, 0.9, "#3a2a3f", { bevel: 0.03, mat: MAT.gloss }); k.box(2.28, 0.34, -0.8, 2.42, 0.5, 0.9, "#3a2a3f", { bevel: 0.03, mat: MAT.gloss }); look.piano = k.m.slice(); k.pop();
    [-2.3, 1.6].forEach(function (x) { k.box(x - 0.1, 0, -2.9, x + 0.1, 0.42, -2.6, "#2b1f30"); });
    // program blocks, the kind Music Blocks is made of, stacked on the wall
    function piece(w, h, color) { // a puzzle piece with a notch and a tab
      var t = 0.07; k.cut([[0, 0], [0.18, 0], [0.22, -t], [0.38, -t], [0.42, 0], [w, 0], [w, h], [0.42, h], [0.38, h - t], [0.22, h - t], [0.18, h], [0, h]], 0, 0.12, color, { centre: [w * 0.6, h / 2] });
    }
    [["#f2c84b", 1.7, 0, 0], ["#4fa3c7", 1.35, 0.3, 1], ["#57b37e", 1.6, 0.3, 2], ["#a06cc4", 1.15, 0.3, 3], ["#f2c84b", 1.1, 0, 4]].forEach(function (b) { k.at(-2.75 + b[2], 2.95 - b[3] * 0.36, BACK, function () { piece(b[1], 0.35, b[0]); }); }); k.box(-2.75, 1.86, BACK, -2.45, 2.95, BACK + 0.12, "#f2c84b", { bevel: 0.012 });
    // guitar on the wall
    k.push().move(0.35, 1.52, BACK + 0.06).rz(-8); (function () { var o = []; for (var i = 0; i < 30; i++) { var a = i / 30 * 6.283, r = 0.3 + 0.055 * Math.cos(2 * a) + (Math.sin(a) < 0 ? 0.055 : 0); o.push([Math.cos(a) * r * 0.95, Math.sin(a) * r * 1.22]); } k.cut(o, 0, 0.12, "#c9793a", { mat: MAT.gloss }); })(); k.push().move(0, 0.05, 0.12).rx(90).can(0, 0, 0, 0.1, 0.1, 0.006, "#2b1a10", { seg: 22 }).pop(); k.box(-0.035, 0.18, 0.07, 0.035, 1.12, 0.14, "#5a3820"); k.box(-0.06, 1.12, 0.06, 0.06, 1.36, 0.12, "#3b2113"); k.box(-0.1, -0.2, 0.12, 0.1, -0.16, 0.14, "#3b2113", { bevel: 0.005 }); for (i = 0; i < 4; i++) k.rod([[-0.02 + i * 0.014, -0.18, 0.146], [-0.02 + i * 0.014, 1.2, 0.146]], 0.0022, "#f4efe2", { seg: 3, density: 2 }); k.pop();
    // tabla, speaker, stool, plant
    k.push().move(2.72, 0, -1.0); k.turn([[0, 0], [0.16, 0], [0.24, 0.1], [0.26, 0.24], [0.2, 0.38], [0.18, 0.4], [0, 0.4]], "#b9bec0", { mat: MAT.metal, seg: 24 }); k.can(0, 0.4, 0, 0.18, 0.18, 0.012, "#f1e6c8", { seg: 24 }); k.can(0.03, 0.412, 0, 0.065, 0.065, 0.004, "#22201f", { seg: 18 }); k.pop();
    k.push().move(2.36, 0, -0.55); k.turn([[0, 0], [0.17, 0], [0.17, 0.12], [0.13, 0.46], [0, 0.46]], "#7a4a2a", { seg: 24 }); k.can(0, 0.46, 0, 0.13, 0.13, 0.012, "#f1e6c8", { seg: 24 }); k.can(0, 0.472, 0, 0.05, 0.05, 0.004, "#22201f", { seg: 18 }); k.pop();
    k.push().move(2.7, 0, -4.05).ry(-16); k.box(-0.36, 0, -0.34, 0.36, 1.35, 0.34, "#33283a"); [[0.42, 0.24], [0.98, 0.15]].forEach(function (s) { k.push().move(0, s[0], 0.34).rx(90).turn([[s[1], 0], [s[1], 0.035], [s[1] * 0.86, 0.035], [s[1] * 0.45, 0.005], [0, 0.03]], "#6b5a75", { seg: 26 }).pop(); }); k.pop();
    k.push().move(2.7, 1.35, -4.05); k.box(-0.3, 0, -0.24, 0.3, 0.12, 0.24, "#f1e6c8"); k.can(-0.04, 0.12, 0, 0.21, 0.21, 0.016, "#1b1a1c", { mat: MAT.gloss, seg: 28 }); k.can(-0.04, 0.136, 0, 0.07, 0.07, 0.003, "#e0563c", { seg: 18 }); k.rod([[0.22, 0.12, -0.14], [0.22, 0.2, -0.14], [0.07, 0.17, 0.02]], 0.011, "#c9a24a", { mat: MAT.metal }); k.pop();
    k.at(-2.8, 0, -0.75, function () { plant(0.22, 0.36, "#f2c84b", 11, 0.6, 0.7); });
    pendant(-1.6, 3.6, -1.5, 0.3, "#f2c84b", 1, 16); pendant(1.3, 3.6, -1.5, 0.3, "#4fa3c7", 1, 16);
    k.pop();

    yield;
    /* ---- GROUND FLOOR: a row of six little shops --------------------- */
    var goods = [["#4fa3c7", "#a06cc4", "#f2c84b"], ["#4fa3c7", "#7fc4d9", "#ffffff"], ["#e0563c", "#e79a3a", "#f1e6c8"], ["#57b37e", "#2f7d62", "#d9e6a8"], ["#2f6d8a", "#c8432f", "#f1e6c8"], ["#e79a3a", "#8a5a32", "#d8dcd8"]];
    for (var s = 0; s < 6; s++) {
      var x0 = -3.24 + s * 1.08, x1 = x0 + 1.08;
      if (s) k.box(x0 - 0.05, 0, -2.6, x0 + 0.05, 3.62, 0.06, CREAM, { skip: "-y+y" });
      k.box(x0 + 0.05, 0, -2.6, x1 - 0.05, 3.62, -2.5, ["#e9c7a0", "#bcd8dc", "#e8b9a0", "#c4dcb4", "#d9d2b8", "#e6cf9a"][s], { bevel: 0, density: 10 });
      k.box(x0 + 0.05, 2.62, -0.1, x1 - 0.05, 3.62, 0.0, "#3a2c22", { skip: "-x+x" });
      (function (s) { k.at((x0 + x1) / 2, 3.1, 0.012, function () { k.box(-0.5, -0.42, -0.02, 0.5, 0.42, 0.03, "#f4efe2", { bevel: 0.012 }); k.at(0, 0, 0.0315, function () { panel("signs", 0.96, 0.8, { area: [s / 6, 0, (s + 1) / 6, 1] }); }); }); })(s);
      // counter, shelves of goods, jars
      k.box(x0 + 0.08, 0, -0.75, x1 - 0.08, 0.85, -0.35, ["#c8432f", "#2f6d8a", "#e79a3a", "#2f7d62", "#7a4a2a", "#5c7a66"][s], { skip: "-y" }); k.box(x0 + 0.06, 0.85, -0.8, x1 - 0.06, 0.91, -0.3, "#e8dcc0", { mat: MAT.gloss });
      for (var r = 0; r < 3; r++) { k.box(x0 + 0.05, 0.95 + r * 0.55, -2.5, x1 - 0.05, 0.99 + r * 0.55, -2.15, "#8a5a32", { skip: "-z-x+x", bevel: 0.006 }); for (var q = 0; q < 4; q++) { var gx = x0 + 0.17 + q * 0.245, gh = 0.16 + rnd() * 0.2, c = goods[s][(q + r) % 3]; if (rnd() > 0.45) k.can(gx, 0.99 + r * 0.55, -2.3, 0.085, 0.08, gh, c, { seg: 12, density: 9, mat: MAT.gloss }); else k.box(gx - 0.095, 0.99 + r * 0.55, -2.42, gx + 0.095, 0.99 + r * 0.55 + gh, -2.2, c, { bevel: 0.012, density: 9 }); } }
      for (q = 0; q < 3; q++) { k.can(x0 + 0.27 + q * 0.27, 0.91, -0.6, 0.085, 0.085, 0.2, goods[s][q], { seg: 14, density: 10, mat: MAT.gloss }); k.can(x0 + 0.27 + q * 0.27, 1.11, -0.6, 0.07, 0.07, 0.045, "#c8432f", { seg: 14, density: 8 }); }
      k.push().rod([[(x0 + x1) / 2, 3.6, -1.1], [(x0 + x1) / 2, 2.5, -1.1]], 0.01, "#2a2a28", { seg: 4, density: 3 }).ball((x0 + x1) / 2, 2.42, -1.1, 0.08, "#ffe2a6", { mat: MAT.bulb, rings: 7, seg: 12, density: 4 }).pop(); lamps.push({ p: [(x0 + x1) / 2, 2.4, -1.1], r: 0.1, power: 4.4, room: 0 });
      // a striped awning
      for (q = 0; q < 6; q++) k.push().move(x0 + 0.04 + q * 0.1667, 2.66, 0.02).rx(24).box(0, -0.02, 0, 0.1667, 0.02, 0.86, q % 2 ? "#fbf3df" : goods[s][0], { bevel: 0, density: 7 }).pop();
    }
    wallX(-3.5, -HALF, 0, 3.62, BACK, 0, MINT, side[0]); wallX(HALF, 3.5, 0, 3.62, BACK, 0, side[0], MINT); k.box(-3.5, 0, -4.8, 3.5, 3.62, -4.6, MINT, { bevel: 0, density: 5 });

    yield;
    /* ---- THE STREET -------------------------------------------------- */
    k.box(-12, -0.4, 0.14, 14, -0.06, 2.9, "#c9c0ad", { density: 6, bevel: 0.02, mat: MAT.matte }); k.box(-12, -0.4, -9, -3.5, -0.06, 0.14, "#8fa06f", { density: 3, bevel: 0 }); k.box(3.5, -0.4, -9, 14, -0.06, 0.14, "#8fa06f", { density: 3, bevel: 0 });
    for (i = 0; i < 26; i++) k.box(-12 + i, -0.4, 2.9, -11 + i, -0.02, 3.12, i % 2 ? "#23272a" : "#f1c232", { density: 7, bevel: 0.02 });
    k.box(-12, -0.6, 3.12, 14, -0.3, 11, "#4a5054", { density: 5, bevel: 0, mat: MAT.road }); k.box(-12, -0.6, 11, 14, -0.08, 14, "#c9c0ad", { density: 3, bevel: 0 });
    [-60, 14].forEach(function (x) { k.box(x, -0.4, 0.14, x + (x < 0 ? 48 : 46), -0.06, 2.9, "#c9c0ad", { density: 0.7, bevel: 0 }); k.box(x, -0.6, 3.1, x + (x < 0 ? 48 : 46), -0.3, 11, "#4a5054", { density: 0.7, bevel: 0, mat: MAT.road }); k.box(x, -0.6, 11, x + (x < 0 ? 48 : 46), -0.08, 14, "#c9c0ad", { density: 0.7, bevel: 0 }); });
    [11.8, 6.2].forEach(function (x, i) { // street lamps
      k.can(x, -0.06, 2.45, 0.14, 0.12, 0.3, "#3b4a4c", { seg: 12 }); k.rod([[x, 0.2, 2.45], [x, 5.2, 2.45], [x + (i ? -0.25 : 0.25), 5.6, 2.45], [x + (i ? -1.0 : 1.0), 5.72, 2.45]], 0.055, "#3b4a4c", { mat: MAT.metal, density: 5 }); var lx = x + (i ? -1.25 : 1.25);
      k.push().move(lx, 5.6, 2.45).turn([[0.24, 0], [0.18, 0.12], [0, 0.17]], "#3b4a4c", { seg: 16 }).pop(); k.ball(lx, 5.6, 2.45, 0.13, "#ffe2a6", { mat: MAT.bulb, density: 4 }); lamps.push({ p: [lx, 5.52, 2.45], r: 0.14, power: 24, room: 7 });
    });
    // a tea bench, crates, pots in front of the shops
    k.push().move(5.2, -0.06, 0.9).ry(-10); k.box(-0.8, 0.42, -0.2, 0.8, 0.48, 0.2, "#8a5a32", { mat: MAT.gloss }); k.box(-0.68, 0, -0.16, -0.6, 0.42, 0.16, "#5a3820"); k.box(0.6, 0, -0.16, 0.68, 0.42, 0.16, "#5a3820"); [-0.4, 0.15].forEach(function (x) { k.can(x, 0.48, 0, 0.04, 0.05, 0.1, "#d8dcd8", { mat: MAT.metal, seg: 12 }); }); k.pop();
    [[-3.0, 1.35, "#c2623d"], [3.15, 1.3, "#2f6d8a"], [4.15, 0.55, "#c2623d"]].forEach(function (p) { k.at(p[0], -0.06, p[1], function () { plant(0.2, 0.32, p[2], 9, 0.5, 0.6); }); });
    // the gulmohar tree beside the building
    k.push().move(7.6, -0.1, -2.6); k.rod([[0, 0, 0], [0.12, 1.6, 0], [-0.1, 3.0, 0.1], [0.1, 4.2, 0]], function (t) { return 0.27 - t * 0.12; }, "#6b4a33", { seg: 10, density: 8 }); k.rod([[-0.05, 2.9, 0.1], [-0.9, 4.0, 0.5], [-1.7, 4.7, 0.6]], function (t) { return 0.13 - t * 0.07; }, "#6b4a33"); k.rod([[0.05, 3.3, 0.05], [1.0, 4.3, -0.2], [1.9, 4.9, 0]], function (t) { return 0.12 - t * 0.07; }, "#6b4a33");
    for (i = 0; i < 40; i++) { var a = i * 2.399, R = Math.sqrt(i / 40) * 2.5, up = 5.35 - R * R * 0.16 + (rnd() - 0.5) * 0.55, br = 0.42 + rnd() * 0.42; k.push().move(Math.cos(a) * R, up, Math.sin(a) * R * 0.85).ry(rnd() * 360).rx(rnd() * 30).scale(1.25, 0.62, 1.05).ball(0, 0, 0, br, i % 3 === 0 ? "#4e8f45" : i % 3 === 1 ? "#e2512f" : "#3d7a3e", { mat: MAT.leaf, rings: 6, seg: 9, density: 4 }).pop(); } k.pop();
    // coconut palm, taller than the third floor
    k.push().move(6.2, -0.1, -7.2); k.rod([[0, 0, 0], [0.25, 4, 0], [0.75, 8, 0.1], [1.5, 12.2, 0.2]], function (t) { return 0.21 - t * 0.09; }, "#8b7658", { seg: 9, density: 4 }); k.at(1.5, 12.2, 0.2, function () { leaves(15, 3.4, 0.34, 1.5, "#4b8a45", "#3b7440"); for (var i = 0; i < 5; i++) k.ball(Math.cos(i * 1.25) * 0.24, -0.22, Math.sin(i * 1.25) * 0.24, 0.17, "#7c9a45", { rings: 6, seg: 9 }); }); k.pop();

    yield;
    /* ---- THE TERRACE ------------------------------------------------- */
    k.push().move(0, 24, 0);
    k.box(-3.6, 0, 0.06, 3.6, 0.2, 0.24, MINT, { skip: "-y" }); k.box(-3.68, 0.2, 0.0, 3.68, 0.27, 0.3, CREAM); k.box(-3.6, 0, -4.9, 3.6, 0.95, -4.72, MINT, { skip: "-y" }); k.box(-3.68, 0.95, -4.98, 3.68, 1.03, -4.66, CREAM); k.box(-3.6, 0, -4.72, -3.42, 0.95, 0.06, MINT, { skip: "-y" }); k.box(3.42, 0, -4.72, 3.6, 0.95, 0.06, MINT, { skip: "-y" }); k.box(-3.68, 0.95, -4.66, -3.36, 1.03, 0.0, CREAM); k.box(3.36, 0.95, -4.66, 3.68, 1.03, 0.0, CREAM);
    /* Devang's room: a barsati, the one-room place on top of an Indian building. Everything in it is his */
    var RX0 = -1.0, RX1 = 3.3, RB = -4.55, RF = -1.95, RH = 2.62, TEAL = "#6fbfb6", TEAL2 = "#62b0a8";
    k.box(RX0, 0, RB, RX1, 0.06, RF, "#b9784a", { mat: MAT.wood, skip: "-y" });
    k.box(RX0 - 0.14, 0, RB - 0.12, RX1 + 0.1, RH, RB, MINT, { face: { "+z": TEAL }, bevel: 0, skip: "-y+y" });
    k.box(RX0 - 0.14, 0, RB, RX0, RH, RF, MINT, { face: { "+x": TEAL2 }, bevel: 0, skip: "-y+y" }); k.box(RX1, 0, RB, RX1 + 0.1, RH, RF, MINT, { face: { "-x": TEAL2 }, bevel: 0, skip: "-y+y" });
    k.box(RX0 - 0.17, 0, RF, RX0 + 0.03, RH, RF + 0.12, CREAM, { skip: "-y+y" }); k.box(RX1 - 0.03, 0, RF, RX1 + 0.13, RH, RF + 0.12, CREAM, { skip: "-y+y" });
    k.box(RX0 - 0.3, RH, RB - 0.25, RX1 + 0.2, RH + 0.14, RF + 0.14, OXIDE, { face: { "-y": "#f4efe2" } });
    // his name over it, painted by hand like a shop sign
    k.box(-0.35, RH + 0.14, RF - 0.02, 2.65, RH + 0.76, RF + 0.05, "#fbf3df", { bevel: 0.02 }); k.at(1.15, RH + 0.45, RF + 0.0515, function () { panel("name", 2.92, 0.56); });
    [0.1, 2.2].forEach(function (x) { k.rod([[x, RH + 0.6, RF - 0.02], [x, RH + 0.14, RF - 0.5]], 0.02, "#5b6f6c", { seg: 5, density: 3 }); });
    [0.45, 1.85].forEach(function (x) { k.rod([[x, RH + 0.76, RF], [x, RH + 1.0, RF + 0.1], [x, RH + 1.02, RF + 0.34]], 0.014, "#3b4a4c", { seg: 6, density: 3 }); k.push().move(x, RH + 0.93, RF + 0.36).turn([[0.09, 0], [0.07, 0.05], [0, 0.09]], "#3b4a4c", { seg: 14 }).pop(); k.ball(x, RH + 0.93, RF + 0.36, 0.04, "#ffe2a6", { mat: MAT.bulb, rings: 6, seg: 9, density: 4 }); lamps.push({ p: k.p([x, RH + 0.88, RF + 0.38]), r: 0.05, power: 1.6, room: 6 }); });
    // bed under the guitar
    k.push().move(2.42, 0.06, RB + 0.5); k.box(-0.86, 0.2, -0.46, 0.84, 0.32, 0.46, "#8a5a32", { bevel: 0.02 }); [[-0.8, -0.4], [0.78, -0.4], [-0.8, 0.4], [0.78, 0.4]].forEach(function (p) { k.box(p[0] - 0.04, 0, p[1] - 0.04, p[0] + 0.04, 0.2, p[1] + 0.04, "#6e4526", { skip: "-y+y" }); });
    k.box(0.78, 0.2, -0.46, 0.85, 0.86, 0.46, "#8a5a32", { bevel: 0.02 }); k.box(-0.84, 0.32, -0.44, 0.78, 0.5, 0.44, "#f4efe2", { bevel: 0.05 }); k.box(-0.86, 0.36, -0.46, 0.28, 0.53, 0.47, "#d8553a", { bevel: 0.05 }); k.box(0.1, 0.37, -0.462, 0.3, 0.54, 0.472, "#f2c84b", { bevel: 0.03 }); k.push().move(0.54, 0.56, 0).rz(12).scale(0.17, 0.085, 0.3).ball(0, 0, 0, 1, "#ffffff", { seg: 16 }).pop(); k.pop();
    k.push().move(2.35, 1.42, RB + 0.03).rz(64).scale(0.8, 0.8, 0.8); // the guitar
    k.cut([[-0.2, -0.3], [0, -0.36], [0.2, -0.3], [0.29, -0.14], [0.26, 0.02], [0.17, 0.12], [0.2, 0.25], [0.13, 0.36], [0, 0.39], [-0.13, 0.36], [-0.2, 0.25], [-0.17, 0.12], [-0.26, 0.02], [-0.29, -0.14]], 0, 0.1, "#d98f3c", { mat: MAT.gloss, centre: [0, 0] });
    k.box(-0.03, 0.3, 0.1, 0.03, 1.06, 0.13, "#4a2a18", { bevel: 0.006 }); k.box(-0.06, 1.04, 0.07, 0.06, 1.24, 0.12, "#6e4526", { bevel: 0.01 }); k.push().move(0, 0.12, 0.101).rx(90).can(0, 0, 0, 0.075, 0.075, 0.003, "#2a1a10").pop(); k.box(-0.09, -0.17, 0.1, 0.09, -0.14, 0.115, "#4a2a18", { bevel: 0.004 }); k.pop();
    // books, with a marble Taj Mahal from home on top
    k.push().move(1.06, 0.06, RB); shelf(0.84, 1.08, 0.3, 2, "#8a5a32", function (r, w, h) { books(w * (r === 1 ? 0.7 : 0.96), h * 0.9, ["#d8553a", "#f2c84b", "#fbf3df", "#2f5688", "#e79bb0", "#7fae8f"]); if (r === 1) k.at(w * 0.85, 0, 0.12, function () { k.ball(0, 0.09, 0, 0.09, "#c23b2a", { seg: 14, mat: MAT.gloss }); }); });
    k.push().move(0, 1.08, 0.16).scale(0.86, 0.86, 0.5); (function () { var M = "#fffdf8", S = "#e9e2d6";
      k.box(-0.5, 0, -0.3, 0.5, 0.05, 0.3, S, { bevel: 0.008 }); k.box(-0.2, 0.05, -0.17, 0.2, 0.33, 0.17, M, { bevel: 0.03 }); k.box(-0.085, 0.05, 0.16, 0.085, 0.37, 0.19, M, { bevel: 0.006 });
      k.cut([[-0.055, 0], [0.055, 0], [0.055, 0.17], [0.03, 0.225], [0, 0.25], [-0.03, 0.225], [-0.055, 0.17]], 0.19, 0.194, "#8c97a3"); k.cut([[-0.03, 0], [0.03, 0], [0.03, 0.1], [0, 0.14], [-0.03, 0.1]], 0.171, 0.175, "#8c97a3");
      k.push().move(0, 0.33, 0).turn([[0.1, 0], [0.1, 0.07], [0.135, 0.13], [0.14, 0.19], [0.1, 0.27], [0.04, 0.33], [0.012, 0.37], [0.012, 0.43], [0, 0.45]], M, { seg: 22, smooth: true }).pop();
      [[-0.145, 0.06], [0.145, 0.06]].forEach(function (p) { k.push().move(p[0], 0.33, p[1]).turn([[0.045, 0], [0.045, 0.04], [0.058, 0.07], [0.035, 0.12], [0, 0.17]], M, { seg: 12, smooth: true }).pop(); });
      [[-0.43, 0.23], [0.43, 0.23], [-0.43, -0.23], [0.43, -0.23]].forEach(function (p) { k.push().move(p[0], 0.05, p[1]).turn([[0.032, 0], [0.024, 0.46], [0.04, 0.47], [0.03, 0.49], [0.034, 0.52], [0, 0.58]], M, { seg: 10 }).pop(); }); })(); k.pop(); k.pop();
    // the console corner: telly on a stand, controller, a cushion to sit on
    k.push().move(0.03, 0.06, RB + 0.27); k.box(-0.52, 0, -0.2, 0.52, 0.36, 0.2, "#6e4526", { bevel: 0.015 }); k.box(-0.47, 0.06, 0.19, -0.02, 0.3, 0.215, "#8a5a32", { bevel: 0.008 }); k.box(0.02, 0.06, 0.19, 0.47, 0.3, 0.215, "#8a5a32", { bevel: 0.008 });
    k.box(-0.46, 0.44, -0.05, 0.46, 1.0, -0.01, "#17191b", { bevel: 0.012 }); k.box(-0.12, 0.36, -0.08, 0.12, 0.45, 0.02, "#17191b"); k.at(0, 0.72, -0.0085, function () { panel("tv", 0.87, 0.5, { lit: true }); }); k.box(0.24, 0.36, 0.02, 0.44, 0.42, 0.17, "#f1f1ee", { bevel: 0.012 }); k.pop();
    k.push().move(0.2, 0.09, RB + 1.02).ry(16); k.box(-0.1, 0, -0.045, 0.1, 0.045, 0.05, "#f1f1ee", { bevel: 0.016 }); [-1, 1].forEach(function (s) { k.push().move(s * 0.095, 0.02, 0.05).ry(s * 18).scale(0.035, 0.028, 0.075).ball(0, 0, 0, 1, "#f1f1ee", { seg: 10 }).pop(); k.can(s * 0.045, 0.045, 0.012, 0.014, 0.017, 0.016, "#2a2a28", { seg: 8 }); }); k.pop();
    k.push().move(0.28, 0.17, RB + 1.5).scale(0.36, 0.12, 0.32).ball(0, 0, 0, 1, "#e9a13b", { seg: 22 }).pop();
    k.at(0.02, 1.56, RB + 0.012, function () { panel("posters", 1.9, 0.86); });
    // the desk by the wall: laptop and filter coffee
    k.push().move(RX0 + 0.36, 0.06, -2.75).ry(90); table(1.15, 0.62, 0.78, "#d99a55", "#8a5a32"); k.push().move(-0.12, 0.78, 0.02).box(-0.24, 0, -0.17, 0.24, 0.02, 0.17, "#d8dcd8", { mat: MAT.metal, bevel: 0.006 }).move(0, 0.02, -0.17).rx(-14).box(-0.24, 0, -0.015, 0.24, 0.32, 0, "#d8dcd8", { mat: MAT.metal, bevel: 0.006 }); k.at(0, 0.165, 0.0015, function () { panel("laptop", 0.45, 0.28, { lit: true }); }); k.pop();
    k.at(0.38, 0.78, 0.08, function () { k.turn([[0, 0], [0.09, 0], [0.1, 0.05], [0.085, 0.05], [0.08, 0.015], [0, 0.015]], "#c9a24a", { mat: MAT.metal, seg: 16 }); k.turn([[0, 0.01], [0.045, 0.01], [0.055, 0.13], [0.07, 0.14], [0.05, 0.135], [0.05, 0.12], [0, 0.12]], "#c9a24a", { mat: MAT.metal, seg: 16 }); }); k.pop();
    // speaker, football, and a lamp over it all
    k.push().move(3.02, 0.06, -2.55).ry(-24); k.box(-0.2, 0, -0.18, 0.2, 0.82, 0.18, "#2a2a30"); [[0.25, 0.14], [0.58, 0.09]].forEach(function (s) { k.push().move(0, s[0], 0.181).rx(90).can(0, 0, 0, s[1], s[1], 0.012, "#4b4b55", { seg: 20 }).can(0, 0.012, 0, s[1] * 0.4, s[1] * 0.3, 0.01, "#e9a13b", { seg: 14 }).pop(); }); k.pop();
    k.push().move(1.62, 0.2, -2.3).ry(20); k.ball(0, 0, 0, 0.14, "#fbfaf5", { seg: 22, rings: 14 }); [[0, 0, 1], [0.86, 0.3, 0.42], [-0.86, 0.3, 0.42], [0, 0.9, 0.42], [0.53, -0.72, 0.42], [-0.53, -0.72, 0.42]].forEach(function (d) { k.push().move(d[0] * 0.118, d[1] * 0.118, d[2] * 0.118).scale(0.045, 0.045, 0.045).ball(0, 0, 0, 0.72, "#22242a", { seg: 8, rings: 6 }).pop(); }); k.pop();
    pendant(-0.35, RH, -2.6, 0.12, "#f2c84b", 6, 13);
    k.push().move(2.2, RH + 0.14, -3.7); k.box(-0.7, 0, -0.7, 0.7, 0.1, 0.7, "#b8b2a2"); k.push().move(0, -0.28, 0).scale(0.86, 0.86, 0.86); // the black water tank
    k.at(0, 0.38, 0, function () { k.turn([[0, 0], [0.64, 0], [0.66, 0.1], [0.62, 0.14], [0.66, 0.2], [0.66, 0.42], [0.62, 0.46], [0.66, 0.52], [0.66, 0.74], [0.62, 0.78], [0.66, 0.84], [0.66, 1.02], [0.5, 1.2], [0.26, 1.27], [0.26, 1.4], [0, 1.42]], "#22282b", { seg: 28, mat: MAT.gloss }); }); k.pop(); k.pop();
    k.at(-3.0, 0, -3.95, function () { plant(0.24, 0.36, "#c2623d", 12, 0.7, 0.85); }); k.at(-2.35, 0, -4.3, function () { plant(0.2, 0.3, "#2f6d8a", 10, 0.5, 0.65); }); k.at(-3.05, 0, -2.0, function () { plant(0.2, 0.3, "#c2623d", 10, 0.5, 0.6); });
    // washing line posts and a string of bulbs
    k.rod([[-3.1, 0, -3.2], [-3.1, 2.1, -3.2]], 0.035, "#5b6f6c"); k.rod([[-1.3, 0, -3.2], [-1.3, 2.1, -3.2]], 0.035, "#5b6f6c"); k.rod([[-3.1, 2.05, -3.2], [-2.2, 1.97, -3.2], [-1.3, 2.05, -3.2]], 0.008, "#e8e2d0", { seg: 4, density: 3 });
    k.rod([[-3.4, 0.9, -0.1], [-3.4, 2.5, -0.1]], 0.03, "#5b6f6c"); k.rod([[3.4, 0.9, -0.1], [3.4, 2.5, -0.1]], 0.03, "#5b6f6c"); (function () { var p = []; for (var i = 0; i <= 16; i++) { var t = i / 16; p.push([-3.4 + 6.8 * t, 2.45 - Math.sin(t * Math.PI) * 0.5, -0.1]); } k.rod(p, 0.008, "#2a2a28", { seg: 4, density: 3 }); for (i = 1; i < 16; i += 2) { k.ball(p[i][0], p[i][1] - 0.07, p[i][2], 0.055, "#ffe2a6", { mat: MAT.bulb, rings: 6, seg: 9, density: 4 }); lamps.push({ p: k.p([p[i][0], p[i][1] - 0.07, p[i][2]]), r: 0.06, power: 1.7, room: 6 }); } })();
    k.pop();

    yield;
    /* ---- THE LIFT's open shaft, on the left --------------------------- */
    var LX0 = -4.95, LX1 = -3.62, LZ0 = -1.55, LZ1 = -0.2;
    [[LX0, LZ0], [LX1, LZ0], [LX1, LZ1], [LX0, LZ1]].forEach(function (p) { k.box(p[0] - 0.045, -0.06, p[1] - 0.045, p[0] + 0.045, 27, p[1] + 0.045, "#c8432f", { density: 5, bevel: 0.01 }); });
    for (i = 0; i <= 27; i += 1) { if (i % 2 && i !== 27) continue; k.box(LX0, i - 0.03, LZ0 - 0.03, LX1, i + 0.03, LZ0 + 0.03, "#c8432f", { density: 5, bevel: 0 }); k.box(LX0 - 0.03, i - 0.03, LZ0, LX0 + 0.03, i + 0.03, LZ1, "#c8432f", { density: 5, bevel: 0 }); if (i % 4 === 0 && i) k.box(LX0, i - 0.36, LZ1 - 0.03, LX1, i - 0.28, LZ1 + 0.03, "#c8432f", { density: 5, bevel: 0 }); }
    k.box(LX0 - 0.1, 27, LZ0 - 0.1, LX1 + 0.1, 27.5, LZ1 + 0.1, "#c4e2d3"); k.box(LX0 - 0.2, 27.5, LZ0 - 0.2, LX1 + 0.2, 27.6, LZ1 + 0.2, OXIDE);

    yield; return { still: k, moving: movingParts(), lamps: lamps, look: look, panels: panels, lift: [(LX0 + LX1) / 2, (LZ0 + LZ1) / 2] };
  };

  /* Everything that moves is modelled round its own origin, once each */
  function movingParts() {
    var k = new root.Kit({ moving: true }), parts = {}, MAT = root.MAT;
    function part(name, fn) { var a = k.idx.length; fn(); parts[name] = [a, k.idx.length - a]; }
    part("car", function () { // lift car
      k.box(-0.58, -0.02, -0.58, 0.58, 0.06, 0.58, "#7a4a2a"); k.box(-0.58, 2.1, -0.58, 0.58, 2.2, 0.58, "#c8432f"); k.box(-0.58, 0.06, -0.58, 0.58, 2.1, -0.54, "#f1d9a0", { bevel: 0 });
      [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (s) { k.box(s[0] * 0.55 - 0.03, 0.06, s[1] * 0.55 - 0.03, s[0] * 0.55 + 0.03, 2.1, s[1] * 0.55 + 0.03, "#c9a24a", { bevel: 0.01 }); });
      k.box(-0.57, 0.75, -0.55, -0.53, 0.8, 0.55, "#c9a24a", { bevel: 0.01 });
      k.ball(0, 2.06, 0, 0.1, "#ffe2a6", { mat: MAT.bulb });
    });
    part("cable", function () { k.box(-0.012, 0, -0.012, 0.012, 1, 0.012, "#2a2a28", { bevel: 0 }); });
    part("dog", function () { // an Indian street dog, sitting, looking at you
      var G = "#d39a5b", W = "#fbf1df";
      k.push().move(0, 0.21, -0.03).rx(-20).scale(0.14, 0.24, 0.16).ball(0, 0, 0, 1, G, { seg: 22, rings: 14 }).pop(); k.push().move(0, 0.25, 0.055).rx(-14).scale(0.098, 0.18, 0.095).ball(0, 0, 0, 1, W, { seg: 18, rings: 12 }).pop();
      k.push().move(0, 0.4, 0.02).turn([[0.085, -0.05], [0.07, 0.06], [0, 0.06]], G, { seg: 16, smooth: true }).turn([[0.083, -0.012], [0.092, 0.0], [0.08, 0.014]], "#c8302a", { seg: 20 }).pop(); k.ball(0, 0.385, 0.105, 0.018, "#f2c84b", { mat: MAT.metal, seg: 10, rings: 6 });
      [-1, 1].forEach(function (s) {
        k.push().move(s * 0.115, 0.085, -0.02).scale(0.06, 0.1, 0.13).ball(0, 0, 0, 1, G, { seg: 14 }).pop(); k.push().move(s * 0.125, 0.022, 0.1).scale(0.036, 0.024, 0.07).ball(0, 0, 0, 1, W, { seg: 12 }).pop();
        k.rod([[s * 0.06, 0.25, 0.09], [s * 0.062, 0.12, 0.125], [s * 0.062, 0.03, 0.13]], function (t) { return 0.036 - t * 0.008; }, G, { seg: 10 }); k.push().move(s * 0.062, 0.024, 0.15).scale(0.036, 0.026, 0.055).ball(0, 0, 0, 1, W, { seg: 12 }).pop();
      });
    });
    part("head", function () {
      var G = "#d39a5b", W = "#fbf1df", D = "#a8703a";
      k.push().scale(0.108, 0.105, 0.112).ball(0, 0, 0, 1, G, { seg: 24, rings: 15 }).pop(); k.push().move(0, -0.034, 0.1).rx(8).scale(0.052, 0.044, 0.092).ball(0, 0, 0, 1, W, { seg: 18, rings: 12 }).pop(); k.push().move(0, 0.03, 0.075).rx(24).scale(0.022, 0.075, 0.04).ball(0, 0, 0, 1, W, { seg: 12 }).pop();
      k.push().move(0, -0.012, 0.188).scale(0.02, 0.015, 0.014).ball(0, 0, 0, 1, "#1d1a1a", { seg: 12, rings: 7, mat: MAT.gloss }).pop(); k.push().move(0, -0.078, 0.135).rx(14).scale(0.018, 0.022, 0.03).ball(0, 0, 0, 1, "#e58a8a", { seg: 10, rings: 7 }).pop();
      [-1, 1].forEach(function (s) {
        k.push().move(s * 0.07, 0.07, -0.015).rz(-s * 20).scale(1, 1, 0.55).turn([[0.045, 0], [0.036, 0.06], [0.018, 0.115], [0, 0.14]], G, { seg: 14, smooth: true }).pop(); k.push().move(s * 0.07, 0.076, 0.004).rz(-s * 20).scale(0.62, 0.74, 0.4).turn([[0.045, 0], [0.036, 0.06], [0.018, 0.115], [0, 0.14]], "#e2a596", { seg: 12, smooth: true }).pop();
        k.push().move(s * 0.044, 0.02, 0.093).scale(0.0165, 0.019, 0.012).ball(0, 0, 0, 1, "#2a1a12", { seg: 12, mat: MAT.gloss }).pop(); k.push().move(s * 0.04, 0.027, 0.104).scale(0.005, 0.006, 0.004).ball(0, 0, 0, 1, "#ffffff", { seg: 6, rings: 4 }).pop(); k.push().move(s * 0.045, 0.05, 0.09).rz(s * 12).scale(0.016, 0.006, 0.01).ball(0, 0, 0, 1, D, { seg: 8, rings: 5 }).pop();
      });
    });
    part("tail", function () { k.rod([[0, 0, 0], [0.07, 0.03, -0.02], [0.12, 0.1, -0.01], [0.12, 0.18, 0.01], [0.07, 0.22, 0.02], [0.03, 0.19, 0.03]], function (t) { return 0.03 - t * 0.012; }, "#d39a5b", { seg: 10 }); k.ball(0.03, 0.19, 0.03, 0.02, "#fbf1df", { seg: 10, rings: 7 }); });
    // cricket on the roof: bat hangs from its handle, bowling comes along x
    part("bat", function () { k.rod([[0, 0, 0], [0, -0.3, 0]], 0.02, "#2f5688", { seg: 8 }); k.box(-0.025, -0.88, -0.062, 0.02, -0.27, 0.062, "#e6c48b", { bevel: 0.01 }); k.box(0.018, -0.84, -0.022, 0.04, -0.36, 0.022, "#d6ae6e", { bevel: 0.01 }); k.box(-0.027, -0.52, -0.05, -0.0255, -0.36, 0.05, "#c8302a", { bevel: 0 }); });
    part("ball", function () { k.ball(0, 0, 0, 0.05, "#c9302a", { mat: MAT.gloss, seg: 16, rings: 10 }); k.push().scale(1, 0.12, 1).ball(0, 0, 0, 0.0515, "#fbf1df", { seg: 16, rings: 6 }).pop(); });
    part("stumps", function () { [-0.09, 0, 0.09].forEach(function (z) { k.rod([[0, 0, z], [0, 0.7, z]], 0.017, "#e6c48b", { seg: 8 }); }); k.box(-0.012, 0.7, -0.1, 0.012, 0.72, -0.005, "#c98a3c", { bevel: 0.004 }); k.box(-0.012, 0.7, 0.005, 0.012, 0.72, 0.1, "#c98a3c", { bevel: 0.004 }); });
    part("fan", function () { k.rod([[0, 0.02, 0], [0, 0.4, 0]], 0.018, "#e8e2d0"); k.can(0, -0.06, 0, 0.09, 0.11, 0.1, "#e8e2d0", { seg: 18 }); for (var i = 0; i < 3; i++) k.push().ry(i * 120).box(0.1, -0.02, -0.03, 0.2, 0, 0.03, "#c9a24a", { bevel: 0 }).rx(7).box(0.18, -0.018, -0.075, 0.82, -0.004, 0.075, "#f4efe2", { bevel: 0.004 }).pop(); });
    [["#e0563c", 0.44, 0.62], ["#fbf3df", 0.34, 0.8], ["#2f6d8a", 0.5, 0.52], ["#f2c84b", 0.38, 0.7], ["#57b37e", 0.42, 0.56]].forEach(function (c, i) {
      part("cloth" + i, function () { // shirt-ish: a sheet with a fold, pegged on top
        var w = c[1], h = c[2], col = root.kitMath.rgb(c[0]), rows = [], N = 6; for (var j = 0; j <= N; j++) { var row = []; for (var q = 0; q <= N; q++) { var u = q / N, v = j / N, z = Math.sin(u * 9 + i) * 0.03 * v, zx = Math.cos(u * 9 + i) * 0.27 * v; row.push(k.vertex([(u - 0.5) * w * (1 - 0.06 * v), -v * h, z], root.kitMath.norm([-zx, 0, 1]), col, MAT.leaf, -1, 0, 0)); } rows.push(row); }
        for (j = 0; j < N; j++) for (q = 0; q < N; q++) { k.tri(rows[j][q], rows[j][q + 1], rows[j + 1][q]); k.tri(rows[j][q + 1], rows[j + 1][q + 1], rows[j + 1][q]); }
        k.box(-w * 0.4, -0.03, -0.015, -w * 0.4 + 0.03, 0.05, 0.02, "#8a5a32", { bevel: 0 }); k.box(w * 0.4 - 0.03, -0.03, -0.015, w * 0.4, 0.05, 0.02, "#8a5a32", { bevel: 0 });
      });
    });
    part("white", function () { k.box(-0.27, 0, 0, 0.27, 0.13, 1.6, "#fffaf0", { bevel: 0.025, mat: MAT.gloss }); });
    part("black", function () { k.box(-0.15, 0, 0, 0.15, 0.2, 0.95, "#2a2430", { bevel: 0.03, mat: MAT.gloss }); });
    part("cups", function () { k.rod([[0, -0.3, 0], [0, 0.03, 0]], 0.012, "#5b6f6c"); for (var i = 0; i < 3; i++) k.push().ry(i * 120).rod([[0, 0, 0], [0.24, 0, 0]], 0.008, "#5b6f6c").move(0.27, 0, 0).rx(90).turn([[0, -0.05], [0.04, -0.035], [0.055, 0], [0.045, 0], [0, -0.035]], "#e0563c", { seg: 12 }).pop(); });
    part("shutter", function () { for (var i = 0; i < 16; i++) k.push().move(0, i / 16, 0).scale(1, 1 / 16, 1).box(-0.47, 0.06, -0.02, 0.47, 0.94, 0.012, i % 2 ? "#8fa3a6" : "#9db0b2", { bevel: 0, mat: MAT.metal }).pop(); });
    part("hand", function () { k.box(-0.012, -0.03, 0, 0.012, 1, 0.012, "#23272a", { bevel: 0 }); });
    part("dial", function () { k.push().rx(90).can(0, 0, 0, 0.3, 0.3, 0.05, "#7a4a2a", { seg: 30 }).can(0, 0.05, 0, 0.25, 0.25, 0.006, "#fbf6e8", { seg: 30 }).pop(); for (var i = 0; i < 12; i++) k.push().rz(i * 30).box(-0.008, 0.19, 0.056, 0.008, i % 3 ? 0.22 : 0.235, 0.06, "#23272a", { bevel: 0 }).pop(); });
    part("auto", function () { // Bengaluru's are green below and yellow on top. It drives towards -x
      var GR = "#1f7a4d", YE = "#f2b51f", BK = "#22282a";
      k.cut([[-1.18, 0.42], [-1.1, 0.34], [1.1, 0.34], [1.24, 0.46], [1.26, 0.86], [0.42, 0.9], [0.32, 0.62], [-0.38, 0.6], [-0.5, 0.92], [-0.94, 0.94], [-1.1, 0.8]], -0.6, 0.6, GR, { mat: MAT.gloss, centre: [0, 0.5] });
      k.cut([[-0.9, 1.7], [-0.72, 1.82], [1.12, 1.84], [1.24, 1.7], [1.26, 0.86], [1.12, 0.86], [1.08, 1.6], [-0.74, 1.6]], -0.62, 0.62, YE, { centre: [0.2, 1.72] });
      k.push().move(-0.93, 0.92, 0).rz(-15).box(-0.02, 0, -0.55, 0.01, 0.76, 0.55, "#a9cfd6", { mat: MAT.gloss, bevel: 0.004 }).pop(); [-0.58, 0.58].forEach(function (z) { k.rod([[-0.94, 0.9, z], [-0.75, 1.7, z]], 0.025, BK); k.rod([[0.35, 0.9, z], [0.35, 1.66, z]], 0.022, BK); });
      k.box(0.55, 0.6, -0.52, 1.1, 0.8, 0.52, "#7c3b2c", { bevel: 0.05 }); k.box(0.98, 0.78, -0.52, 1.14, 1.35, 0.52, "#8f4736", { bevel: 0.05 }); k.box(-0.3, 0.58, -0.25, 0.05, 0.76, 0.25, "#7c3b2c", { bevel: 0.05 }); k.rod([[-0.72, 0.85, 0], [-0.6, 1.16, 0]], 0.03, BK); k.rod([[-0.58, 1.14, -0.3], [-0.6, 1.17, 0], [-0.58, 1.14, 0.3]], 0.02, BK);
      k.ball(-1.12, 0.72, 0, 0.12, "#ffe2a6", { mat: MAT.bulb, seg: 14 }); k.push().move(-1.02, 0.42, 0).scale(1, 0.75, 0.62).ball(0, 0, 0, 0.32, GR, { mat: MAT.gloss, seg: 16 }).pop(); k.box(-1.245, 0.42, -0.2, -1.2, 0.54, 0.2, "#f1c232", { bevel: 0.006 });
      [[-0.92, 0], [0.78, -0.52], [0.78, 0.52]].forEach(function (w) { k.push().move(w[0], 0.27, w[1] - 0.07).rx(90).can(0, 0, 0, 0.27, 0.27, 0.14, "#17191a", { seg: 22 }).can(0, 0.14, 0, 0.13, 0.12, 0.012, "#b9bdbb", { mat: MAT.metal, seg: 18 }).pop(); });
      k.box(-0.9, 0.86, 0.6, 0.35, 0.9, 0.62, YE, { bevel: 0 });
    });
    // Things with a picture on them carry their picture coordinates where the colour would be
    function pic(x0, y0, x1, y1, z, u0, u1) { var i = [[x0, y0, u0, 1], [x1, y0, u1, 1], [x1, y1, u1, 0], [x0, y1, u0, 0]].map(function (c) { return k.vertex([c[0], c[1], z], [0, 0, 1], [c[2] * 255, c[3] * 255, 0], 0, -1, 0, 0); }); k.tri(i[0], i[1], i[2]); k.tri(i[0], i[2], i[3]); }
    for (var n = 0; n < 13; n++) (function (n) { part("letter" + n, function () { pic(-0.13, -0.13, 0.13, 0.13, 0, n * 15 / 255, (n + 1) * 15 / 255); }); })(n);
    part("paper", function () { // a bill curling back as it leaves the printer
      var rows = []; for (var j = 0; j <= 14; j++) { var v = j / 14, a = v * v * 0.9, y = 1.32 * (v - 0.18 * v * v * v), z = -0.34 * v * v, N = root.kitMath.norm([0, Math.sin(a), Math.cos(a)]); rows.push([0, 1].map(function (u) { return k.vertex([(u - 0.5) * 0.78, y, z], N, [u * 255, (1 - v) * 255, 0], 0, -1, 0, 0); })); }
      for (j = 0; j < 14; j++) { k.tri(rows[j][0], rows[j][1], rows[j + 1][0]); k.tri(rows[j][1], rows[j + 1][1], rows[j + 1][0]); }
    });
    return { kit: k, parts: parts };
  }
})(typeof window === "undefined" ? globalThis : window);
