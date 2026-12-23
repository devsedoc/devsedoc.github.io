/* =================================================================
   KIT: a small shape kit. Every shape is triangles for the graphics
   chip, plus a "chart": its own patch in the light map, the picture
   that holds the baked light (img/light.webp).
   ================================================================= */
(function (root) {
  "use strict";
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function norm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function lerp3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  /* What a surface is made of; the shader paints each one */
  var MAT = { matte: 0, gloss: 1, bulb: 2, tiles: 3, wood: 4, leaf: 5, metal: 6, screen: 7, road: 8 };

  function Kit(options) {
    var self = this;
    this.pos = []; this.nor = []; this.col = []; this.uv = []; this.idx = []; this.charts = [];
    this.baked = !(options && options.moving); // moving things carry no chart
    this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; // three axes, then the origin
    var stack = [];
    this.push = function () { stack.push(self.m.slice()); return self; };
    this.pop = function () { self.m = stack.pop(); return self; };
  }
  var K = Kit.prototype;

  /* Transforms: each one happens inside the ones before it */
  K.mul = function (b) {
    var a = this.m, o = [];
    for (var c = 0; c < 4; c++) for (var r = 0; r < 3; r++)
      o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2] + (c === 3 ? a[9 + r] : 0);
    this.m = o; return this;
  };
  K.move = function (x, y, z) { return this.mul([1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z]); };
  K.scale = function (x, y, z) { return this.mul([x, 0, 0, 0, y, 0, 0, 0, z, 0, 0, 0]); };
  K.rx = function (d) { var a = d * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return this.mul([1, 0, 0, 0, c, s, 0, -s, c, 0, 0, 0]); };
  K.ry = function (d) { var a = d * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return this.mul([c, 0, -s, 0, 1, 0, s, 0, c, 0, 0, 0]); };
  K.rz = function (d) { var a = d * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return this.mul([c, s, 0, -s, c, 0, 0, 0, 1, 0, 0, 0]); };
  K.at = function (x, y, z, fn) { this.push().move(x, y, z); fn(this); return this.pop(); };
  K.p = function (v) { var m = this.m; return [m[0] * v[0] + m[3] * v[1] + m[6] * v[2] + m[9], m[1] * v[0] + m[4] * v[1] + m[7] * v[2] + m[10], m[2] * v[0] + m[5] * v[1] + m[8] * v[2] + m[11]]; };
  K.n = function (v) { // right for uneven scaling too: divide by each axis' length squared
    var m = this.m, a = v[0] / (m[0] * m[0] + m[1] * m[1] + m[2] * m[2]), b = v[1] / (m[3] * m[3] + m[4] * m[4] + m[5] * m[5]), c = v[2] / (m[6] * m[6] + m[7] * m[7] + m[8] * m[8]);
    return norm([m[0] * a + m[3] * b + m[6] * c, m[1] * a + m[4] * b + m[7] * c, m[2] * a + m[5] * b + m[8] * c]);
  };

  K.vertex = function (p, n, color, mat, chart, cx, cy) {
    this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]);
    this.col.push(color[0], color[1], color[2], mat); this.uv.push(chart, cx, cy);
    return this.pos.length / 3 - 1;
  };
  /* A triangle, turned so it faces the way its corners' normals do */
  K.tri = function (a, b, c) {
    var P = this.pos, N = this.nor;
    function g(A, i) { return [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]]; }
    var f = cross(sub(g(P, b), g(P, a)), sub(g(P, c), g(P, a)));
    var s = dot(f, g(N, a)) + dot(f, g(N, b)) + dot(f, g(N, c));
    if (s >= 0) this.idx.push(a, b, c); else this.idx.push(a, c, b);
  };
  /* A chart is a w by h patch. spot(u, v) gives the place and facing of any point on it */
  K.chart = function (wide, high, density, spot) {
    if (!this.baked) return -1;
    density *= 1.4; var w = Math.max(2, Math.ceil(wide * density - 0.001) + 1), h = Math.max(2, Math.ceil(high * density - 0.001) + 1);
    this.charts.push({ w: Math.min(w, 500), h: Math.min(h, 500), spot: spot });
    return this.charts.length - 1;
  };

  /* BOX, given by two corners. o.bevel rounds the edges, o.skip leaves out
     faces nobody sees ("-y" and so on), o.face gives a face its own colour */
  K.box = function (x0, y0, z0, x1, y1, z1, color, o) {
    o = o || {};
    var lo = [x0, y0, z0], hi = [x1, y1, z1], self = this, mat = o.mat || 0;
    var size = [x1 - x0, y1 - y0, z1 - z0], thin = Math.min(size[0], size[1], size[2]);
    var bevel = o.bevel === 0 ? 0 : Math.min(o.bevel || 0.02, thin * 0.24);
    var dens = o.density || (Math.max(size[0], size[1], size[2]) > 2.5 ? 13 : 18);
    var skip = o.skip || "", names = ["x", "y", "z"], faces = {};
    var base = rgb(color);
    function key(a, s) { return (s > 0 ? "+" : "-") + names[a]; }
    function point(a, s, u, v, inset) { // on face a, u and v from 0 to 1
      var t = [0, 0, 0]; t[a] = s > 0 ? hi[a] : lo[a];
      var b = (a + 1) % 3, c = (a + 2) % 3;
      t[b] = lo[b] + inset + (size[b] - inset * 2) * u; t[c] = lo[c] + inset + (size[c] - inset * 2) * v;
      return t;
    }
    [0, 1, 2].forEach(function (a) {
      [-1, 1].forEach(function (s) {
        var k = key(a, s); if (skip.indexOf(k) >= 0) return;
        var b = (a + 1) % 3, c = (a + 2) % 3, n = [0, 0, 0]; n[a] = s;
        var mtx = self.m.slice(), N = self.n(n);
        var ch = self.chart(size[b], size[c], dens, function (u, v) {
          var keep = self.m; self.m = mtx; var P = self.p(point(a, s, u, v, bevel)); self.m = keep; return { p: P, n: N };
        });
        var fc = o.face && o.face[k] ? rgb(o.face[k]) : base, fm = o.faceMat && o.faceMat[k] != null ? o.faceMat[k] : mat;
        faces[k] = { ch: ch, n: N, col: fc, mat: fm };
        var q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(function (t) { return self.vertex(self.p(point(a, s, t[0], t[1], bevel)), N, fc, fm, ch, t[0], t[1]); });
        self.tri(q[0], q[1], q[2]); self.tri(q[0], q[2], q[3]);
      });
    });
    if (!bevel) return this;
    // rounded edges and corners borrow the light of the face beside them
    function vert(a, s, t, lend) {
      var b = (a + 1) % 3, c = (a + 2) % 3, l = lend || faces[key(a, s)], la = lend ? lend.axis : a;
      var n = [0, 0, 0]; n[a] = s;
      return self.vertex(self.p(point(a, s, t[b], t[c], bevel)), self.n(n), l.col, l.mat, l.ch, t[(la + 1) % 3], t[(la + 2) % 3]);
    }
    for (var a = 0; a < 3; a++) for (var b = a + 1; b < 3; b++) for (var sa = -1; sa < 2; sa += 2) for (var sb = -1; sb < 2; sb += 2) {
      var A = faces[key(a, sa)], B = faces[key(b, sb)]; if (!A && !B) continue;
      var lend = A || B; lend = { ch: lend.ch, col: lend.col, mat: lend.mat, axis: A ? a : b };
      var c3 = 3 - a - b, t0 = [0, 0, 0], t1; t0[a] = (sa + 1) / 2; t0[b] = (sb + 1) / 2; t1 = t0.slice(); t1[c3] = 1;
      var e = [vert(a, sa, t0, lend), vert(a, sa, t1, lend), vert(b, sb, t1, lend), vert(b, sb, t0, lend)];
      this.tri(e[0], e[1], e[2]); this.tri(e[0], e[2], e[3]);
    }
    [-1, 1].forEach(function (x) { [-1, 1].forEach(function (y) { [-1, 1].forEach(function (z) {
      var f = [faces[key(0, x)], faces[key(1, y)], faces[key(2, z)]], i = f[0] ? 0 : f[1] ? 1 : 2; if (!f[i]) return;
      var t = [(x + 1) / 2, (y + 1) / 2, (z + 1) / 2], l = { ch: f[i].ch, col: f[i].col, mat: f[i].mat, axis: i };
      self.tri(vert(0, x, t, l), vert(1, y, t, l), vert(2, z, t, l));
    }); }); });
    return this;
  };

  /* TURNED: a profile of [radius, height] points spun round the y axis.
     Pots, cups, tanks, balls, wheels. Sharp corners stay sharp unless o.smooth */
  K.turn = function (profile, color, o) {
    o = o || {};
    var self = this, seg = o.seg || 20, mtx = this.m.slice(), color3 = rgb(color), mat = o.mat || 0;
    var L = [0], big = 0, i, flip = o.inside ? -1 : 1;
    for (i = 0; i < profile.length; i++) { big = Math.max(big, profile[i][0]); if (i) L.push(L[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1])); }
    var total = L[L.length - 1] || 1;
    var segN = []; for (i = 0; i < profile.length - 1; i++) { var dr = profile[i + 1][0] - profile[i][0], dy = profile[i + 1][1] - profile[i][1], l = Math.hypot(dr, dy) || 1; segN.push([dy / l * flip, -dr / l * flip]); }
    function ptN(i, side) { // the normal at a profile point, seen from the piece below (0) or above (1)
      var A = segN[Math.max(0, i - 1)], B = segN[Math.min(segN.length - 1, i)];
      if (o.smooth || A[0] * B[0] + A[1] * B[1] > 0.8) { var x = A[0] + B[0], y = A[1] + B[1], q = Math.hypot(x, y) || 1; return [x / q, y / q]; }
      return side ? B : A;
    }
    function place(r, y, n, u) {
      var a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), keep = self.m; self.m = mtx;
      var out = { p: self.p([r * c, y, r * s]), n: self.n([n[0] * c, n[1], n[0] * s]) }; self.m = keep; return out;
    }
    var ch = this.chart(big * 6.28 * (o.smooth ? 0.7 : 1), total, o.density || 14, function (u, v) {
      var at = v * total, k = 0; while (k < profile.length - 2 && at > L[k + 1]) k++;
      var t = (at - L[k]) / ((L[k + 1] - L[k]) || 1), n0 = ptN(k, 1), n1 = ptN(k + 1, 0);
      return place(profile[k][0] + (profile[k + 1][0] - profile[k][0]) * t, profile[k][1] + (profile[k + 1][1] - profile[k][1]) * t, [n0[0] + (n1[0] - n0[0]) * t, n0[1] + (n1[1] - n0[1]) * t], u);
    });
    for (i = 0; i < profile.length - 1; i++) {
      var lowRow = [], highRow = [];
      for (var j = 0; j <= seg; j++) {
        var u = j / seg, a = place(profile[i][0], profile[i][1], ptN(i, 1), u), b = place(profile[i + 1][0], profile[i + 1][1], ptN(i + 1, 0), u);
        lowRow.push(this.vertex(a.p, a.n, color3, mat, ch, u, L[i] / total)); highRow.push(this.vertex(b.p, b.n, color3, mat, ch, u, L[i + 1] / total));
      }
      for (j = 0; j < seg; j++) {
        if (profile[i][0] > 1e-5) this.tri(lowRow[j], lowRow[j + 1], highRow[j]);
        if (profile[i + 1][0] > 1e-5) this.tri(lowRow[j + 1], highRow[j + 1], highRow[j]);
      }
    }
    return this;
  };
  /* An upright can: base centre, bottom radius, top radius, height */
  K.can = function (x, y, z, r0, r1, h, color, o) {
    this.push().move(x, y, z).turn([[0, 0], [r0, 0], [r1, h], [0, h]], color, o); return this.pop();
  };
  K.ball = function (x, y, z, r, color, o) {
    o = o || {}; var pts = [], n = o.rings || 9; for (var i = 0; i <= n; i++) { var a = -Math.PI / 2 + Math.PI * i / n; pts.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r]); }
    pts[0][0] = pts[n][0] = 0;
    this.push().move(x, y, z).turn(pts, color, Object.assign({ smooth: true, seg: 14 }, o)); return this.pop();
  };

  /* ROD through a list of points: wires, legs, frames, tails */
  K.rod = function (pts, r, color, o) {
    o = o || {};
    var self = this, seg = o.seg || 7, color3 = rgb(color), mat = o.mat || 0, n = pts.length, frames = [], total = 0, L = [0];
    for (var i = 1; i < n; i++) { total += len(sub(pts[i], pts[i - 1])); L.push(total); }
    var side = null;
    for (i = 0; i < n; i++) {
      var d = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
      if (!side) side = Math.abs(d[1]) < 0.9 ? norm(cross(d, [0, 1, 0])) : norm(cross(d, [1, 0, 0]));
      side = norm(sub(side, d.map(function (v) { return v * dot(side, d); })));
      frames.push([side, cross(d, side)]);
    }
    function rad(i) { return typeof r === "function" ? r(i / (n - 1)) : r; }
    var mtx = this.m.slice();
    function ring(i, u) {
      var a = u * 6.28318, f = frames[i], c = Math.cos(a), s = Math.sin(a), q = [f[0][0] * c + f[1][0] * s, f[0][1] * c + f[1][1] * s, f[0][2] * c + f[1][2] * s], R = rad(i), keep = self.m; self.m = mtx;
      var out = { p: self.p([pts[i][0] + q[0] * R, pts[i][1] + q[1] * R, pts[i][2] + q[2] * R]), n: self.n(q) }; self.m = keep; return out;
    }
    var ch = this.chart(0.05, total, o.density || 7, function (u, v) {
      var at = v * total, k = 0; while (k < n - 2 && at > L[k + 1]) k++;
      var t = (at - L[k]) / ((L[k + 1] - L[k]) || 1), a = ring(k, u), b = ring(k + 1, u); return { p: lerp3(a.p, b.p, t), n: norm(lerp3(a.n, b.n, t)) };
    });
    var rows = pts.map(function (_, i) { var row = []; for (var j = 0; j <= seg; j++) { var q = ring(i, j / seg); row.push(self.vertex(q.p, q.n, color3, mat, ch, j / seg, L[i] / total)); } return row; });
    for (i = 0; i < n - 1; i++) for (var j = 0; j < seg; j++) { this.tri(rows[i][j], rows[i][j + 1], rows[i + 1][j]); this.tri(rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]); }
    [0, n - 1].forEach(function (i) { // caps
      var d = norm(sub(pts[i], pts[i ? n - 2 : 1])), N = self.n(d), c = self.vertex(self.p(pts[i]), N, color3, mat, ch, 0.5, i ? 1 : 0), row = [];
      for (var j = 0; j <= seg; j++) row.push(self.vertex(ring(i, j / seg).p, N, color3, mat, ch, j / seg, i ? 1 : 0));
      for (j = 0; j < seg; j++) self.tri(c, row[j], row[j + 1]);
    });
    return this;
  };

  /* CUT-OUT: a flat outline (seen from the front, any star-shaped outline) given depth */
  K.cut = function (outline, z0, z1, color, o) {
    o = o || {};
    var self = this, color3 = rgb(color), mat = o.mat || 0, mtx = this.m.slice(), n = outline.length, dens = o.density || 14;
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, cx = 0, cy = 0, L = [0], total = 0;
    outline.forEach(function (p, i) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); cx += p[0] / n; cy += p[1] / n; var q = outline[(i + 1) % n]; total += Math.hypot(q[0] - p[0], q[1] - p[1]); L.push(total); });
    if (o.centre) { cx = o.centre[0]; cy = o.centre[1]; }
    function put(x, y, z, nn) { var keep = self.m; self.m = mtx; var r = { p: self.p([x, y, z]), n: self.n(nn) }; self.m = keep; return r; }
    [[z1, 1], [z0, -1]].forEach(function (f) {
      var ch = self.chart(x1 - x0, y1 - y0, dens, function (u, v) { return put(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, f[0], [0, 0, f[1]]); });
      function v(x, y) { var q = put(x, y, f[0], [0, 0, f[1]]); return self.vertex(q.p, q.n, color3, mat, ch, (x - x0) / (x1 - x0), (y - y0) / (y1 - y0)); }
      var c = v(cx, cy), ring = outline.map(function (p) { return v(p[0], p[1]); });
      for (var i = 0; i < n; i++) self.tri(c, ring[i], ring[(i + 1) % n]);
    });
    function edge(i) { var p = outline[i], q = outline[(i + 1) % n], nx = q[1] - p[1], ny = p[0] - q[0], l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; if (nx * ((p[0] + q[0]) / 2 - cx) + ny * ((p[1] + q[1]) / 2 - cy) < 0) { nx = -nx; ny = -ny; } return [nx, ny, 0]; }
    var ch = this.chart(total, Math.abs(z1 - z0), dens, function (u, v) {
      var at = u * total, i = 0; while (i < n - 1 && at > L[i + 1]) i++;
      var t = (at - L[i]) / ((L[i + 1] - L[i]) || 1), p = outline[i], q = outline[(i + 1) % n]; return put(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, z0 + (z1 - z0) * v, edge(i));
    });
    for (var i = 0; i < n; i++) {
      var e = edge(i), e0 = edge((i + n - 1) % n), e2 = edge((i + 1) % n), p = outline[i], q = outline[(i + 1) % n];
      var a = dot(e, e0) > 0.75 ? norm(lerp3(e, e0, 0.5)) : e, b = dot(e, e2) > 0.75 ? norm(lerp3(e, e2, 0.5)) : e;
      var w = [[p, z0, a, i, 0], [q, z0, b, i + 1, 0], [q, z1, b, i + 1, 1], [p, z1, a, i, 1]].map(function (d) { var s = put(d[0][0], d[0][1], d[1], d[2]); return self.vertex(s.p, s.n, color3, mat, ch, L[d[3]] / total, d[4]); });
      this.tri(w[0], w[1], w[2]); this.tri(w[0], w[2], w[3]);
    }
    return this;
  };

  /* Lay the charts out on one sheet, tallest first, in rows */
  K.pack = function (width) {
    var order = this.charts.map(function (c, i) { return i; }), C = this.charts, x = 1, y = 1, row = 0;
    order.sort(function (a, b) { return C[b].h - C[a].h || C[b].w - C[a].w || a - b; });
    order.forEach(function (i) { var c = C[i]; if (x + c.w + 1 > width) { x = 1; y += row + 2; row = 0; } c.x = x; c.y = y; x += c.w + 2; row = Math.max(row, c.h); });
    return y + row + 1;
  };

  root.Kit = Kit; root.MAT = MAT; root.kitMath = { rgb: rgb, sub: sub, dot: dot, cross: cross, len: len, norm: norm, lerp3: lerp3 };
})(typeof window === "undefined" ? globalThis : window);
