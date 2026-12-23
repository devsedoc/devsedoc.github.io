/* =================================================================
   BAKE: traces light round the building and writes img/light.webp.
   Only needed after changing building.js or kit.js. Not used by the page.

     npm install sharp
     node tools/bake.js [rays per point, default 64]

   Top half of the picture: daylight from the sky. Bottom half: the lamps.
   ================================================================= */
"use strict";
const { Worker, isMainThread, workerData, parentPort } = require("worker_threads");
const os = require("os"), path = require("path");
require("../kit.js"); require("../building.js");
const SHEET = 2048, SCALE = 2.4;

const built = makeBuilding(), kit = built.still, high = kit.pack(SHEET);

/* ---- the scene as triangles in a bounding-box tree ---------------- */
const P = kit.pos, I = kit.idx, C = kit.col, triCount = I.length / 3;
const lin = v => Math.pow(v / 255, 2.2);
const use = [];
for (let t = 0; t < triCount; t++) { const m = C[I[t * 3] * 4 + 3]; if (m !== MAT.bulb) use.push(t); }
const n = use.length, V = new Float32Array(n * 9), G = new Float32Array(n * 3), A = new Float32Array(n * 3), two = new Uint8Array(n), mid = new Float32Array(n * 3);
use.forEach((t, i) => {
  for (let c = 0; c < 3; c++) for (let a = 0; a < 3; a++) V[i * 9 + c * 3 + a] = P[I[t * 3 + c] * 3 + a];
  const e1 = [0, 1, 2].map(a => V[i * 9 + 3 + a] - V[i * 9 + a]), e2 = [0, 1, 2].map(a => V[i * 9 + 6 + a] - V[i * 9 + a]), g = kitMath.norm(kitMath.cross(e1, e2));
  for (let a = 0; a < 3; a++) { G[i * 3 + a] = g[a]; mid[i * 3 + a] = (V[i * 9 + a] + V[i * 9 + 3 + a] + V[i * 9 + 6 + a]) / 3; A[i * 3 + a] = Math.min(0.85, lin(C[I[t * 3] * 4 + a])); }
  two[i] = C[I[t * 3] * 4 + 3] === MAT.leaf ? 1 : 0;
});
const order = new Int32Array(n).map((_, i) => i), box = [], link = [];
(function split(a, b) {
  const me = link.length; link.push(null); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9];
  for (let i = a; i < b; i++) for (let c = 0; c < 3; c++) { for (let v = 0; v < 3; v++) { const x = V[order[i] * 9 + v * 3 + c]; if (x < lo[c]) lo[c] = x; if (x > hi[c]) hi[c] = x; } const m = mid[order[i] * 3 + c]; if (m < cl[c]) cl[c] = m; if (m > ch[c]) ch[c] = m; }
  box[me] = [...lo, ...hi];
  if (b - a <= 4) { link[me] = [-1, a, b]; return me; }
  // surface-area split over 12 bins on each axis
  let best = Infinity, ax = 0, cut = 0;
  for (let c = 0; c < 3; c++) { const w = ch[c] - cl[c]; if (w < 1e-6) continue;
    const N = 12, cnt = new Array(N).fill(0), bl = Array.from({ length: N }, () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
    for (let i = a; i < b; i++) { const t = order[i], q = Math.min(N - 1, Math.floor((mid[t * 3 + c] - cl[c]) / w * N)); cnt[q]++; for (let v = 0; v < 3; v++) for (let d = 0; d < 3; d++) { const x = V[t * 9 + v * 3 + d]; if (x < bl[q][d]) bl[q][d] = x; if (x > bl[q][3 + d]) bl[q][3 + d] = x; } }
    const area = s => { const x = s[3] - s[0], y = s[4] - s[1], z = s[5] - s[2]; return x < 0 ? 0 : x * y + y * z + z * x; }, join = (s, t) => [0, 1, 2].map(d => Math.min(s[d], t[d])).concat([3, 4, 5].map(d => Math.max(s[d], t[d])));
    for (let q = 1; q < N; q++) { let L = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], R = L, nl = 0, nr = 0; for (let j = 0; j < N; j++) if (j < q) { L = join(L, bl[j]); nl += cnt[j]; } else { R = join(R, bl[j]); nr += cnt[j]; } if (!nl || !nr) continue; const cost = area(L) * nl + area(R) * nr; if (cost < best) { best = cost; ax = c; cut = cl[c] + w * q / N; } } }
  let m; const part = Array.from(order.slice(a, b));
  if (best === Infinity) m = (a + b) >> 1; else { const L = part.filter(t => mid[t * 3 + ax] < cut), R = part.filter(t => !(mid[t * 3 + ax] < cut)); m = a + L.length; order.set(L.concat(R), a); if (m === a || m === b) m = (a + b) >> 1; }
  const l = split(a, m), r = split(m, b); link[me] = [l, r, ax]; return me;
})(0, n);
const B = new Float32Array(box.length * 6), K = new Int32Array(link.length * 3); box.forEach((b, i) => B.set(b, i * 6)); link.forEach((l, i) => K.set(l, i * 3));
const stack = new Int32Array(128); let hitT = 0;
function trace(ox, oy, oz, dx, dy, dz, far, any) { // index of the triangle hit, or -1
  const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let sp = 0, hit = -1, best = far; stack[sp++] = 0;
  while (sp) {
    const q = stack[--sp], o = q * 6;
    let a = (B[o] - ox) * ix, b = (B[o + 3] - ox) * ix, t0 = Math.min(a, b), t1 = Math.max(a, b);
    a = (B[o + 1] - oy) * iy; b = (B[o + 4] - oy) * iy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    a = (B[o + 2] - oz) * iz; b = (B[o + 5] - oz) * iz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    if (t1 < Math.max(t0, 0) || t0 > best) continue;
    if (K[q * 3] >= 0) { const l = K[q * 3], r = K[q * 3 + 1], d = K[q * 3 + 2] === 0 ? dx : K[q * 3 + 2] === 1 ? dy : dz; if (d > 0) { stack[sp++] = r; stack[sp++] = l; } else { stack[sp++] = l; stack[sp++] = r; } continue; }
    for (let i = K[q * 3 + 1]; i < K[q * 3 + 2]; i++) {
      const t = order[i], v = t * 9, ax = V[v], ay = V[v + 1], az = V[v + 2], e1x = V[v + 3] - ax, e1y = V[v + 4] - ay, e1z = V[v + 5] - az, e2x = V[v + 6] - ax, e2y = V[v + 7] - ay, e2z = V[v + 8] - az;
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det > -1e-12 && det < 1e-12) continue;
      const f = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = f * (sx * px + sy * py + sz * pz); if (u < 0 || u > 1) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, w = f * (dx * qx + dy * qy + dz * qz); if (w < 0 || u + w > 1) continue;
      const d = f * (e2x * qx + e2y * qy + e2z * qz); if (d > 1e-4 && d < best) { if (any) return t; best = d; hit = t; }
    }
  }
  hitT = best; return hit;
}

if (isMainThread) {
  const rays = +process.argv[2] || 64, t0 = Date.now(), size = SHEET * high;
  const out = new Float32Array(new SharedArrayBuffer(size * 6 * 4)), next = new Int32Array(new SharedArrayBuffer(4)), jobs = Math.max(1, os.cpus().length - 2);
  let left = jobs;
  for (let j = 0; j < jobs; j++) new Worker(__filename, { workerData: { out: out.buffer, next: next.buffer, rays, seed: j + 1 } }).on("message", async () => {
    if (--left) return;
    const sharp = require("sharp"), px = Buffer.alloc(SHEET * high * 2 * 3);
    for (let i = 0; i < size; i++) for (let c = 0; c < 3; c++) { px[i * 3 + c] = Math.min(255, Math.sqrt(out[i * 6 + c] / SCALE) * 255 + 0.5); px[(size + i) * 3 + c] = Math.min(255, Math.sqrt(out[i * 6 + 3 + c] / SCALE) * 255 + 0.5); }
    const info = await sharp(px, { raw: { width: SHEET, height: high * 2, channels: 3 } }).webp({ quality: 86, smartSubsample: true, effort: 6 }).toFile(path.join(__dirname, "../img/light.webp"));
    console.log(`light.webp ${SHEET}x${high * 2}, ${(info.size / 1024) | 0} KB, ${((Date.now() - t0) / 1000) | 0}s, ${rays} rays`);
  }).on("error", e => { console.error(e); process.exit(1); });
} else {
  const { rays, seed } = workerData, out = new Float32Array(workerData.out), next = new Int32Array(workerData.next), lamps = built.lamps;
  let s = seed * 7919 + 13; const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const E = new Float64Array(6), th = new Float64Array(3), w = new Float64Array(lamps.length);
  function lampAt(x, y, z, nx, ny, nz) { // light from one lamp, chosen in proportion to how much it could give
    let sum = 0; for (let i = 0; i < lamps.length; i++) { const l = lamps[i].p, dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d2 = dx * dx + dy * dy + dz * dz; w[i] = d2 > 400 ? 0 : lamps[i].power / (d2 + 0.05); sum += w[i]; }
    if (!sum) return 0; let r = rnd() * sum, i = 0; while (i < lamps.length - 1 && r > w[i]) r -= w[i++];
    const l = lamps[i], a = rnd() * 6.2832, c = rnd() * 2 - 1, q = Math.sqrt(1 - c * c); let dx = l.p[0] + l.r * q * Math.cos(a) - x, dy = l.p[1] + l.r * c - y, dz = l.p[2] + l.r * q * Math.sin(a) - z;
    const d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2); dx /= d; dy /= d; dz /= d; const cos = dx * nx + dy * ny + dz * nz; if (cos <= 0) return 0;
    if (trace(x, y, z, dx, dy, dz, d - 0.02, true) >= 0) return 0; return Math.min(9, l.power * cos / (d2 + 0.05) * sum / w[i] / 6);
  }
  function gather(p, N) { // returns the share of rays that started inside something solid
    E.fill(0); let bad = 0; const side = Math.ceil(Math.sqrt(rays)), total = side * side;
    for (let i = 0; i < total; i++) {
      let x = p[0] + N[0] * 0.006, y = p[1] + N[1] * 0.006, z = p[2] + N[2] * 0.006, nx = N[0], ny = N[1], nz = N[2]; th[0] = th[1] = th[2] = 1;
      const d0 = lampAt(x, y, z, nx, ny, nz); E[3] += d0; E[4] += d0; E[5] += d0;
      for (let b = 0; b < 4; b++) {
        const u = b ? rnd() : ((i % side) + rnd()) / side, a = 6.2832 * (b ? rnd() : (Math.floor(i / side) + rnd()) / side), r = Math.sqrt(u), h = Math.sqrt(1 - u);
        let tx, ty, tz; if (Math.abs(ny) < 0.9) { const l = Math.hypot(nz, nx); tx = nz / l; ty = 0; tz = -nx / l; } else { const l = Math.hypot(ny, nz); tx = 0; ty = -nz / l; tz = ny / l; }
        const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx, ca = r * Math.cos(a), sa = r * Math.sin(a);
        const dx = tx * ca + bx * sa + nx * h, dy = ty * ca + by * sa + ny * h, dz = tz * ca + bz * sa + nz * h;
        const t = trace(x, y, z, dx, dy, dz, 1e6, false);
        if (t < 0) { const L = dy > 0 ? 0.85 + 0.35 * dy : 0.34; E[0] += th[0] * L; E[1] += th[1] * L; E[2] += th[2] * L; break; }
        const back = G[t * 3] * dx + G[t * 3 + 1] * dy + G[t * 3 + 2] * dz > 0; if (back && !two[t]) { if (!b) bad++; break; }
        const f = back ? -1 : 1; nx = G[t * 3] * f; ny = G[t * 3 + 1] * f; nz = G[t * 3 + 2] * f; x += dx * hitT + nx * 0.004; y += dy * hitT + ny * 0.004; z += dz * hitT + nz * 0.004;
        th[0] *= A[t * 3]; th[1] *= A[t * 3 + 1]; th[2] *= A[t * 3 + 2]; const l = Math.min(2.5, lampAt(x, y, z, nx, ny, nz)); E[3] += th[0] * l; E[4] += th[1] * l; E[5] += th[2] * l;
      }
    }
    for (let c = 0; c < 6; c++) E[c] /= total; return bad / total;
  }
  for (;;) {
    const ci = Atomics.add(next, 0, 1); if (ci >= kit.charts.length) break;
    const c = kit.charts[ci], W = c.w, H = c.h; let grid = new Float32Array(W * H * 6), ok = new Uint8Array(W * H), any = false;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = c.spot(i / (W - 1), j / (H - 1)); if (gather(q.p, q.n) < 0.2) { ok[j * W + i] = 1; any = true; grid.set(E, (j * W + i) * 6); } }
    if (!any) ok.fill(1);
    for (let pass = 0; pass < 40; pass++) { let gaps = 0; const was = ok.slice(); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { if (was[j * W + i]) continue; let k = 0; const m = new Float64Array(6); for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const u = i + x, v = j + y; if (u < 0 || v < 0 || u >= W || v >= H || !was[v * W + u]) continue; k++; for (let e = 0; e < 6; e++) m[e] += grid[(v * W + u) * 6 + e]; } if (k) { for (let e = 0; e < 6; e++) grid[(j * W + i) * 6 + e] = m[e] / k; ok[j * W + i] = 1; } else gaps++; } if (!gaps) break; }
    // smooth the grain, but keep the edges of shadows
    for (let pass = 0; pass < 2; pass++) { const src = grid.slice(); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (let ch = 0; ch < 6; ch += 3) { const o = (j * W + i) * 6 + ch, me = src[o] + src[o + 1] + src[o + 2]; let k = 0, r = 0, g = 0, b = 0; for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) { const u = i + x, v = j + y; if (u < 0 || v < 0 || u >= W || v >= H) continue; const q = (v * W + u) * 6 + ch, d = Math.abs(src[q] + src[q + 1] + src[q + 2] - me) / (me * 0.35 + 0.06), wt = Math.exp(-(x * x + y * y) / 3 - d * d); k += wt; r += src[q] * wt; g += src[q + 1] * wt; b += src[q + 2] * wt; } grid[o] = r / k; grid[o + 1] = g / k; grid[o + 2] = b / k; } }
    for (let j = -1; j <= H; j++) for (let i = -1; i <= W; i++) { const o = ((c.y + j) * SHEET + c.x + i) * 6, q = (Math.max(0, Math.min(H - 1, j)) * W + Math.max(0, Math.min(W - 1, i))) * 6; for (let e = 0; e < 6; e++) out[o + e] = grid[q + e]; }
  }
  parentPort.postMessage("done");
}
