/* =================================================================
   ENGINE: draws the building, the city and the sky with WebGL 2.
   No library. The soft light comes from img/light.webp, so each frame
   only looks light up instead of working it out, and stays quick.

   Engine.start(canvas, done) builds the scene in short steps, so the page
   can still scroll meanwhile. done(null) means WebGL 2 is missing.
   ================================================================= */
var Engine = (function () {
  "use strict";

  /* ---- small matrices, column by column -------------------------- */
  function multiply(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
  function lookAt(e, t) {
    var M = kitMath, z = M.norm(M.sub(e, t)), x = M.norm(M.cross([0, 1, 0], z)), y = M.cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -M.dot(x, e), -M.dot(y, e), -M.dot(z, e), 1]);
  }
  function perspective(fov, aspect, near, far, sx, sy) { // sx, sy slide the picture sideways, like a shift lens
    var f = 1 / Math.tan(fov / 2); return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -sx, -sy, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
  }
  function ortho(w, h, near, far) { return new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]); }

  /* ---- shaders ----------------------------------------------------- */
  var HEAD = "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2DShadow;\n";
  var NOISE = "float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }" +
    "float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }";
  // filmic curve, back to screen colours, and a pinch of dither against banding
  var OUT = "vec3 film(vec3 c){ c *= 1.06; c = c * (1.0 + c * 0.16) / (1.0 + c * 0.72); return pow(clamp(c, 0.0, 1.0), vec3(0.4545)); }" +
    "vec3 dither(vec3 c){ return c + (hash(gl_FragCoord.xy) - 0.5) / 170.0; }";
  var VEIL = "uniform vec4 veil; uniform vec3 veilCol; uniform vec2 size; vec3 calm(vec3 c){ float k = veil.z * (1.0 - smoothstep(veil.x, veil.y, gl_FragCoord.x / size.x)); return mix(c, veilCol, k); }";

  var SOLID_V = HEAD + "layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec4 col; layout(location=3) in vec2 uv;" +
    "uniform mat4 view, model, shadow; out vec3 W, N, C; out vec2 L; out vec4 S; flat out int mat;" +
    "void main(){ vec4 w = model * vec4(pos, 1.0); W = w.xyz; N = mat3(model) * nor; C = col.rgb; L = uv; mat = int(col.a * 255.0 + 0.5); S = shadow * vec4(W + normalize(N) * 0.035, 1.0); gl_Position = view * w; }";

  var SOLID_F = HEAD + "in vec3 W, N, C; in vec2 L; in vec4 S; flat in int mat; out vec4 o;" +
    "uniform sampler2D light, pic; uniform sampler2DShadow sunMap; uniform vec3 eye, dir, sunCol, ambient, skyTop, skyLow; uniform float lamps[8]; uniform vec4 plain; uniform int mode; uniform float clipY, time, night;" + NOISE + OUT + VEIL +
    "float line(float d, float w){ float a = fwidth(d) + 1e-5; return 1.0 - smoothstep(w - a, w + a, abs(d)); }" +
    "void main(){" +
    "  if (W.y < clipY) discard; vec3 n = normalize(N), v = normalize(eye - W); if (mode == 2) { vec3 t = texture(pic, C.rg).rgb; o = vec4(t * (0.985 - 0.05 * night), 1.0); return; }" +
    "  vec3 base = mode == 1 ? pow(texture(pic, C.rg).rgb, vec3(2.2)) : pow(C, vec3(2.2));" +
    "  vec3 q = W + n * 0.06; int room = plain.x > 0.0 ? int(plain.w) : (abs(q.x) < 3.4 && q.z < 0.08 && q.z > -4.7 && q.y > 0.0 && q.y < 23.7) ? int(q.y / 4.0) : q.y > 23.6 ? 6 : 7;" +
    "  float glow = lamps[room]; vec3 day, lamp;" +
    "  if (plain.x > 0.0) { day = vec3(plain.y) * (0.72 + 0.28 * n.y); lamp = vec3(plain.z) * (0.62 + 0.38 * dot(n, normalize(vec3(0.15, 0.85, 0.5)))); }" +
    "  else { day = texture(light, L * vec2(1.0, 0.5)).rgb; lamp = texture(light, L * vec2(1.0, 0.5) + vec2(0.0, 0.5)).rgb; day *= day * 2.4; lamp *= lamp * 2.4; }" +
    "  float inside = room < 6 && plain.x == 0.0 ? 1.0 : 0.0; day = mix(day, pow(day, vec3(0.66)) * 1.85, inside);" +
    // surfaces
    "  float gloss = 0.0;" +
    "  if (mode == 0) {" +
    "  if (mat == 3) { vec2 t = W.xz / 0.62, c = fract(t) - 0.5; float r = length(c), k = length(abs(c) - 0.5); vec3 blue = pow(vec3(0.24, 0.42, 0.55), vec3(2.2)), red = pow(vec3(0.70, 0.29, 0.20), vec3(2.2)); if (room == 0) { blue = red; red = pow(vec3(0.22, 0.38, 0.34), vec3(2.2)); }" +
    "    float w = fwidth(t.x) + fwidth(t.y), fade = 1.0 - smoothstep(0.25, 0.8, w); base = mix(base, blue, (1.0 - smoothstep(0.2 - w, 0.2 + w, k)) * 0.85 * fade); base = mix(base, red, (1.0 - smoothstep(0.17 - w, 0.17 + w, r)) * 0.85 * fade); base = mix(base, vec3(0.8, 0.76, 0.66), (1.0 - smoothstep(0.075 - w, 0.075 + w, r)) * fade); base *= 1.0 - 0.35 * max(line(c.x - 0.5 + step(c.x, 0.0), 0.008), line(c.y - 0.5 + step(c.y, 0.0), 0.008)) * fade; gloss = 0.5; }" +
    "  else if (mat == 4) { float row = floor(W.z / 0.24), sx = W.x + hash(vec2(row, 3.0)) * 3.0, end = floor(sx / 1.7); base *= 0.84 + 0.3 * hash(vec2(row, end)) + 0.1 * (noise(vec2(W.x * 3.0, W.z * 46.0)) - 0.5); base *= 1.0 - 0.45 * max(line(fract(W.z / 0.24) - 0.5 + step(fract(W.z / 0.24), 0.5) - 0.5, 0.014), line((fract(sx / 1.7) - 0.5) * 1.7 + (fract(sx / 1.7) < 0.5 ? 0.85 : -0.85), 0.006)); gloss = 0.45; }" +
    "  else if (mat == 1) gloss = 0.5; else if (mat == 6) gloss = 0.8;" +
    "  else if (mat == 8) { base *= 0.88 + 0.22 * noise(W.xz * 9.0); float dash = line(W.z - 7.1, 0.07) * step(0.45, fract(W.x / 3.2)); base = mix(base, vec3(0.75), dash); gloss = 0.12; }" +
    "  }" +
    "  float nl = dot(n, dir); if (mat == 5) nl = abs(nl) * 0.75 + 0.18; nl = max(nl, 0.0);" +
    "  vec3 s = S.xyz * 0.5 + 0.5; float lit = 0.0; if (nl > 0.0 && sunCol.r + sunCol.b > 0.002) { if (all(greaterThan(s, vec3(0.0))) && all(lessThan(s, vec3(1.0)))) { float e = 1.0 / 2048.0; lit = 0.25 * (texture(sunMap, s + vec3(-e, -e * 0.5, -0.0009)) + texture(sunMap, s + vec3(e * 0.5, -e, -0.0009)) + texture(sunMap, s + vec3(e, e * 0.5, -0.0009)) + texture(sunMap, s + vec3(-e * 0.5, e, -0.0009))); } else lit = 1.0; }" +
    "  vec3 warm = vec3(1.0, 0.70, 0.40) * glow; vec3 c = base * (day * ambient + lamp * warm * 1.6 + sunCol * nl * lit);" +
    "  if (gloss > 0.0) { float fr = pow(1.0 - max(dot(n, v), 0.0), 4.0); vec3 r = reflect(-v, n), h = normalize(v + dir); c += gloss * (0.06 + fr) * (day * mix(skyLow, skyTop, clamp(r.y, 0.0, 1.0)) * 0.55 + lamp * warm * 0.35); c += gloss * sunCol * lit * pow(max(dot(n, h), 0.0), 60.0) * 0.5; }" +
    "  if (mat == 2 && mode == 0) c = base * (day * ambient * 0.8 + vec3(1.0, 0.86, 0.62) * 2.6 * glow);" +
    "  c = film(c); if (W.y < 0.06 && plain.x == 0.0) c = calm(c); o = vec4(dither(c), 1.0); }";

  var DEPTH_V = HEAD + "layout(location=0) in vec3 pos; uniform mat4 view, model; void main(){ gl_Position = view * model * vec4(pos, 1.0); }";
  var DEPTH_F = HEAD + "void main(){}";

  /* The city: one box or one leafy ball, drawn hundreds of times */
  var CITY_V = HEAD + "layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec3 at; layout(location=3) in vec3 dim; layout(location=4) in vec4 col; uniform mat4 view; out vec3 W, N, C; out vec2 U; flat out float seed; flat out float kind; out float up;" +
    "void main(){ W = at + pos * dim; N = normalize(nor / dim); C = col.rgb; seed = fract(at.x * 0.173 + at.z * 0.311); kind = col.a; up = pos.y * dim.y; U = abs(nor.x) > 0.5 ? vec2((pos.z + 0.5) * dim.z, up) : vec2((pos.x + 0.5) * dim.x, up); gl_Position = view * vec4(W, 1.0); }";
  var CITY_F = HEAD + "in vec3 W, N, C; in vec2 U; flat in float seed; flat in float kind; in float up; out vec4 o; uniform vec3 dir, sunCol, ambient, skyLow, skyMid; uniform float night, horizon;" + NOISE + OUT + VEIL +
    "void main(){ vec3 base = pow(C, vec3(2.2)), n = normalize(N); float nl = kind > 0.9 ? dot(n, dir) * 0.6 + 0.4 : max(dot(n, dir), 0.0), ao = kind > 0.9 ? 0.55 + 0.45 * n.y : 0.5 + 0.5 * smoothstep(0.0, 9.0, W.y); vec3 glow = vec3(0.0);" +
    "  if (kind < 0.1 && abs(n.y) < 0.5) { vec2 g = vec2(1.15, 1.5), c = U / g, i = floor(c), f = fract(c); vec2 w = fwidth(c); float far = smoothstep(0.35, 0.9, max(w.x, w.y)); vec2 e = smoothstep(vec2(0.26, 0.3) - w, vec2(0.26, 0.3) + w, f) * (1.0 - smoothstep(vec2(0.74, 0.8) - w, vec2(0.74, 0.8) + w, f));" +
    "    float win = mix(e.x * e.y, 0.2, far), h = hash(i + seed * 91.0), on = smoothstep(h * 0.5 + 0.35, h * 0.5 + 0.45, night) * step(0.5, hash(i * 1.7 + seed * 37.0)); on = mix(on, 0.42 * night, far); base = mix(base, base * 0.28 + skyLow * 0.05, win * 0.8); base *= 1.0 - 0.13 * (1.0 - smoothstep(0.03, 0.03 + w.y, f.y)) * (1.0 - far);" +
    "    glow = mix(vec3(1.0, 0.62, 0.26), vec3(0.85, 0.9, 0.8), step(0.85, h)) * win * on * 1.15; }" +
    "  vec3 c = base * (ambient * ao * (0.75 + 0.25 * n.y) + sunCol * nl * 0.72) + glow;" +
    "  float d = max(0.0, -W.z - 7.0), fog = 1.0 - exp(-d * 0.0125) * mix(0.8, 0.96, smoothstep(0.0, 22.0, W.y)); vec3 haze = pow(mix(skyLow, skyMid, 0.35), vec3(1.0)); c = mix(c, haze, clamp(fog, 0.0, 0.97) * (1.0 - 0.3 * night));" +
    "  o = vec4(dither(calm(pow(clamp(c, 0.0, 1.0), vec3(0.4545)))), 1.0); }";

  /* The sky's soft parts, painted small and stretched */
  var FULL_V = HEAD + "out vec2 uv; void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); uv = p * 0.5 + 0.5; gl_Position = vec4(p, 1.0, 1.0); }";
  var SKY_F = HEAD + "in vec2 uv; out vec4 o; uniform float aspect, time, cover, rain, sunUp, horizon, yaw, night; uniform vec3 top, mid, low, cloud, shade, sunTint; uniform vec2 sun;" + NOISE +
    "float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * noise(p); p = mat2(1.6,1.2,-1.2,1.6) * p; a *= 0.5; } return v; }" +
    "void main(){ float h = clamp((uv.y - horizon) / 0.72, 0.0, 1.0); vec3 c = mix(low, mid, smoothstep(0.0, 0.42, h)); c = mix(c, top, smoothstep(0.3, 1.0, h)); float dry = 1.0 - clamp(rain * 1.3, 0.0, 1.0), d = distance(vec2(uv.x * aspect, uv.y), vec2(sun.x * aspect, sun.y));" +
    "  c = 1.0 - (1.0 - c) * (1.0 - sunTint * (exp(-d * 3.2) * 0.42 + exp(-d * 11.0) * 0.4) * sunUp * dry);" +
    "  float z = 1.0 / (h + 0.22); vec2 q = vec2((uv.x - 0.5) * aspect * z * 1.1 + yaw, z * 1.5) + vec2(time * 0.012, time * 0.004); float warp = fbm(q * 0.7) * 0.7, f = fbm(q * 1.35 + warp), edge = mix(0.66, 0.27, cover), body = smoothstep(edge, edge + 0.24, f), under = fbm(q * 1.35 + vec2(0.12, -0.16) + warp);" +
    "  float light = clamp(0.55 + (f - under) * 2.6 + (1.0 - body) * 0.35, 0.0, 1.0); vec3 cc = mix(shade, cloud, light) + sunTint * exp(-d * 3.4) * 0.3 * sunUp * dry; float amount = body * smoothstep(0.0, 0.16, h) * 0.94; c = mix(c, cc, amount); o = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 200.0, 1.0 - amount); }";
  /* ...and its sharp parts: sun, moon and stars, at full size */
  var STARS_F = HEAD + "in vec2 uv; out vec4 o; uniform sampler2D soft; uniform float aspect, time, rain, night, phase, horizon, px, sunUp; uniform vec2 sun, moon;" + NOISE + VEIL +
    "void main(){ vec4 s = texture(soft, uv); vec3 c = s.rgb; float clear = s.a, dry = 1.0 - clamp(rain * 1.3, 0.0, 1.0); vec2 p = vec2(uv.x * aspect, uv.y); float h = clamp((uv.y - horizon) / 0.72, 0.0, 1.0), e = 1.5 / size.y;" +
    "  float d = distance(p, vec2(sun.x * aspect, sun.y)); c = mix(c, vec3(1.0, 0.97, 0.88), smoothstep(0.046 + e, 0.046 - e, d) * step(0.5, sunUp) * dry * (0.35 + 0.65 * clear));" +
    "  if (night > 0.02) { vec2 g = gl_FragCoord.xy / (px * 34.0), i = floor(g), f = fract(g) - 0.5; float r1 = hash(i), r2 = hash(i + 41.0), r3 = hash(i + 97.0); float star = smoothstep(0.055, 0.0, length(f - (vec2(r1, r2) - 0.5) * 0.8)) * step(0.45, r3) * (0.3 + 0.7 * r2 * r2) * (0.75 + 0.25 * sin(time * 1.4 + r1 * 40.0)); c += vec3(0.92, 0.95, 1.0) * star * night * smoothstep(0.05, 0.5, h) * clear * dry;" +
    "    vec2 m = (p - vec2(moon.x * aspect, moon.y)) / 0.042; float r = length(m); if (r < 1.03) { vec3 n = vec3(m, sqrt(max(0.0, 1.0 - r * r))); float a = phase * 6.28318, l = smoothstep(-0.02, 0.12, dot(n, vec3(sin(a), 0.0, -cos(a)))), sea = 0.86 + 0.14 * noise(m * 2.6 + 4.0); c = mix(c, vec3(0.97, 0.95, 0.88) * sea, l * night * smoothstep(1.0, 0.95, r) * dry * (0.3 + 0.7 * clear)); } c += vec3(0.5, 0.56, 0.7) * exp(-r * 0.55) * 0.16 * night * dry; }" +
    "  o = vec4(calm(c), 1.0); }";
  var RAIN_F = HEAD + "in vec2 uv; out vec4 o; uniform float aspect, time, rain, night;" + NOISE + "void main(){ vec2 p = vec2(uv.x * aspect, uv.y); float w = 0.0; for (int i = 0; i < 3; i++) { float k = float(i); vec2 g = vec2(p.x + p.y * 0.09, p.y) * vec2(64.0 + k * 34.0, 2.6 + k * 0.9); g.y += time * (7.5 - k * 1.4); float col = hash(vec2(floor(g.x), k)); g.y += col * 9.0; float s = hash(floor(g) + k * 13.0); w += step(0.8, s) * smoothstep(0.5, 0.3, abs(fract(g.x) - 0.5) * 3.2) * smoothstep(0.0, 0.9, fract(g.y)) * (0.3 - k * 0.07); } o = vec4(mix(vec3(0.92, 0.96, 1.0), vec3(0.62, 0.72, 0.9), night), w * rain); }";

  function start(canvas, done) { // each yield below hands the browser a turn
    var job = steps(canvas);
    (function next() {
      var r; try { r = job.next(); } catch (e) { console.warn("3D scene:", e); return done(null); }
      if (r.done) done(r.value); else setTimeout(next, r.value || 0);
    })();
  }
  function* steps(canvas) {
    var gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    if (!gl) return null;
    var failed = null;
    function program(vs, fs) {
      var p = gl.createProgram(); [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) { var x = gl.createShader(s[0]); gl.shaderSource(x, s[1]); gl.compileShader(x); gl.attachShader(p, x); p["log" + s[0]] = x; });
      gl.linkProgram(p); var found = {}; return { p: p, at: function (n) { return n in found ? found[n] : (found[n] = gl.getUniformLocation(p, n)); } };
    }
    // Ask for all of them first and check after, so the driver can compile them side by side
    var solid = program(SOLID_V, SOLID_F), depth = program(DEPTH_V, DEPTH_F), city = program(CITY_V, CITY_F), sky = program(FULL_V, SKY_F), stars = program(FULL_V, STARS_F), rainy = program(FULL_V, RAIN_F);
    var side = gl.getExtension("KHR_parallel_shader_compile"), all = [solid, depth, city, sky, stars, rainy];
    for (var wait = 0; side && wait < 150 && all.some(function (s) { return gl.getProgramParameter(s.p, side.COMPLETION_STATUS_KHR) === false; }); wait++) yield 25;
    all.forEach(function (s) { if (!gl.getProgramParameter(s.p, gl.LINK_STATUS)) failed = gl.getProgramInfoLog(s.p) + gl.getShaderInfoLog(s.p["log" + gl.FRAGMENT_SHADER]) + gl.getShaderInfoLog(s.p["log" + gl.VERTEX_SHADER]); });
    if (failed) { console.warn("3D scene:", failed); return null; }

    /* ---- geometry -------------------------------------------------- */
    yield; var built = yield* buildingSteps(); yield; var high = built.still.pack(2048), empty = gl.createVertexArray();
    function upload(kit, extra) {
      var n = kit.pos.length / 3, buf = new ArrayBuffer(n * 24), f = new Float32Array(buf), i8 = new Int8Array(buf), u8 = new Uint8Array(buf), u16 = new Uint16Array(buf), C = kit.charts;
      for (var i = 0; i < n; i++) {
        f[i * 6] = kit.pos[i * 3]; f[i * 6 + 1] = kit.pos[i * 3 + 1]; f[i * 6 + 2] = kit.pos[i * 3 + 2];
        for (var a = 0; a < 3; a++) i8[i * 24 + 12 + a] = Math.round(kit.nor[i * 3 + a] * 127);
        for (a = 0; a < 4; a++) u8[i * 24 + 16 + a] = kit.col[i * 4 + a];
        var c = C[kit.uv[i * 3]]; if (c) { u16[i * 12 + 10] = Math.round((c.x + 0.5 + kit.uv[i * 3 + 1] * (c.w - 1)) / 2048 * 65535); u16[i * 12 + 11] = Math.round((c.y + 0.5 + kit.uv[i * 3 + 2] * (c.h - 1)) / high * 65535); }
      }
      var idx = kit.idx.slice(); extra.forEach(function (p) { p.start = idx.length; idx.push(p.first, p.first + 1, p.first + 2, p.first, p.first + 2, p.first + 3); });
      var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 24, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_SHORT, true, 24, 20);
      gl.bindVertexArray(null); return { vao: vao, count: kit.idx.length };
    }
    yield; var still = upload(built.still, built.panels); yield; var moving = upload(built.moving.kit, []), parts = built.moving.parts;

    /* The city behind: the same one on every visit */
    yield;
    var seed = 5; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; } function between(a, b) { return a + (b - a) * rnd(); }
    var PAINT = ["#e6d3b1", "#d9b9a0", "#c9d6cf", "#e8e1d0", "#b9c7d3", "#dcb48f", "#c98f78", "#d8cfa8", "#a9bfae", "#e3c4bb"], GREEN = ["#4c7d46", "#5b8a4a", "#3f6f45", "#6d9450", "#507a3c"];
    var boxes = [], balls = [];
    function tree(x, y, z, r) { var g = GREEN[Math.floor(rnd() * 5)]; for (var i = 0; i < 9; i++) { var a = i * 2.4, q = i ? Math.sqrt(i / 9) * r : 0, s = r * between(0.42, 0.62); put(balls, x + Math.cos(a) * q, y + (i ? between(-0.1, 0.35) : 0.55) * r - q * 0.18, z + Math.sin(a) * q, s * 1.15, s * 0.82, s * 1.05, rnd() > 0.7 ? GREEN[Math.floor(rnd() * 5)] : g, 255); } put(boxes, x, 0, z, 0.35, y, 0.35, "#5a4632", 128); }
    function put(list, x, y, z, w, h, d, hex, kind) { var c = kitMath.rgb(hex); list.push({ f: [x, y, z, w, h, d], c: [c[0], c[1], c[2], kind] }); }
    put(boxes, 0, -1.2, -100, 400, 1.02, 182, "#71875a", 128);
    for (var z = -15; z > -135; z -= between(7, 11)) for (var x = -30 + z * 0.75; x < 34 - z * 0.75;) {
      var w = between(5, 10), d = between(5, 8), h = between(4.5, 10.5) + (rnd() > 0.9 ? between(3, 8) : 0) - z * 0.012, cx = x + w / 2, cz = z + between(-2, 2), hex = PAINT[Math.floor(rnd() * PAINT.length)];
      if (rnd() > 0.13) {
        put(boxes, cx, 0, cz, w, h, d, hex, 0); put(boxes, cx, h, cz, w + 0.5, 0.5, d + 0.5, ["#e2d4b8", "#c9745a", "#d8c9ab", "#b9c4b2", "#d9a98a"][Math.floor(rnd() * 5)], 128);
        if (rnd() > 0.3) { var sw = between(2, 3); put(boxes, cx + between(-w / 2 + sw / 2, w / 2 - sw / 2), h, cz - 1, sw, 2.2, 2.6, hex, 128); }
        if (rnd() > 0.35) put(boxes, cx + between(-w / 2 + 1, w / 2 - 1), h, cz + between(-1.5, 1.5), 1.3, between(1.5, 2.1), 1.3, "#23292c", 128);
      }
      if (rnd() > 0.35) tree(x + between(-1, w), between(3.4, 7), cz + d / 2 + 1.8, between(1.7, 2.9));
      x += w + between(0.6, 4);
    }
    for (x = -40; x < 46; x += between(2.6, 4.6)) if (x < -8 || x > 12) tree(x, between(1.6, 3.8), between(-12, -7.5), between(1.3, 2.3));
    function many(pos, nor, list) {
      var vao = gl.createVertexArray(), buf = new ArrayBuffer(list.length * 28), f = new Float32Array(buf), u = new Uint8Array(buf); gl.bindVertexArray(vao);
      list.forEach(function (b, i) { f.set(b.f, i * 7); u.set(b.c, i * 28 + 24); });
      [pos, nor].forEach(function (a, i) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0); });
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
      [[2, 3, gl.FLOAT, false, 0], [3, 3, gl.FLOAT, false, 12], [4, 4, gl.UNSIGNED_BYTE, true, 24]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], a[2], a[3], 28, a[4]); gl.vertexAttribDivisor(a[0], 1); });
      gl.bindVertexArray(null); return { vao: vao, count: pos.length / 3, many: list.length };
    }
    var bp = [], bn = []; [[0, 1, 1], [0, 1, -1], [1, 0, 1], [1, 0, -1], [2, 0, 1]].forEach(function () {});
    [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]]].forEach(function (s) { [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(function (c) { for (var i = 0; i < 3; i++) { bp.push((s[0][i] + s[1][i] * c[0] + s[2][i] * c[1]) / 2 + (i === 1 ? 0.5 : 0)); bn.push(s[0][i]); } }); });
    var lump = new Kit({ moving: true }), lp = [], ln = []; lump.ball(0, 0, 0, 1, "#ffffff", { seg: 9, rings: 6 });
    lump.idx.forEach(function (i) { var p = lump.pos.slice(i * 3, i * 3 + 3), k = 1 + 0.14 * Math.sin(p[0] * 7 + p[1] * 5) * Math.cos(p[2] * 6 + p[1] * 3); lp.push(p[0] * k, p[1] * k, p[2] * k); ln.push(lump.nor[i * 3], lump.nor[i * 3 + 1], lump.nor[i * 3 + 2]); });
    var blocks = many(bp, bn, boxes), trees = many(lp, ln, balls);

    /* ---- textures and targets --------------------------------------- */
    yield;
    var aniso = gl.getExtension("EXT_texture_filter_anisotropic"), most = aniso ? Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    function texture(px, source, mips) {
      var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); paint(t, source || new Uint8Array(px || [60, 66, 64]), mips, !source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t;
    }
    function paint(t, source, mips, dot) {
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (dot) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, source); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, source);
      if (mips && !dot) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, most); } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    var pics = {}, lightTex = texture([150, 150, 150]);
    function picture(name, source) { if (pics[name]) paint(pics[name], source, true); else pics[name] = texture(null, source, true); }
    built.panels.forEach(function (p) { pics[p.name] = pics[p.name] || texture([40, 46, 48]); });

    var SUN = 2048, sunTex = gl.createTexture(), sunTo = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sunTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SUN, SUN);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, sunTo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sunTex, 0); gl.drawBuffers([gl.NONE]);
    var softTex = gl.createTexture(), softTo = gl.createFramebuffer(), softW = 0, softH = 0;
    function softSize(w, h) { if (w === softW && h === softH) return; softW = w; softH = h; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, softTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); }); gl.bindFramebuffer(gl.FRAMEBUFFER, softTo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, softTex, 0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    /* ---- a frame ------------------------------------------------------ */
    yield;
    var ONE = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), lastDir = [9, 9, 9], sunView = ONE;
    function v3(s, n, c) { gl.uniform3f(s.at(n), c[0], c[1], c[2]); }
    function linear(c) { return [Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2)]; }
    function drawPart(s, name) { var p = parts[name]; gl.drawElements(gl.TRIANGLES, p[1], gl.UNSIGNED_INT, p[0] * 4); }

    function draw(f) {
      var W = canvas.width, H = canvas.height, L = f.light, i;
      // 1. The sun's view, only when the sun has moved
      if (Math.abs(L.dir[0] - lastDir[0]) + Math.abs(L.dir[1] - lastDir[1]) + Math.abs(L.dir[2] - lastDir[2]) > 0.002 && L.sunCol[0] + L.sunCol[2] > 0.002) {
        lastDir = L.dir.slice(); var c = [1, 12, -1.5], e = [c[0] + L.dir[0] * 40, c[1] + L.dir[1] * 40, c[2] + L.dir[2] * 40]; sunView = multiply(ortho(15, 17, 5, 80), lookAt(e, c));
        gl.bindFramebuffer(gl.FRAMEBUFFER, sunTo); gl.viewport(0, 0, SUN, SUN); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
        gl.useProgram(depth.p); gl.uniformMatrix4fv(depth.at("view"), false, sunView); gl.uniformMatrix4fv(depth.at("model"), false, ONE); gl.bindVertexArray(still.vao); gl.drawElements(gl.TRIANGLES, still.count, gl.UNSIGNED_INT, 0); gl.disable(gl.POLYGON_OFFSET_FILL);
      }
      // 2. Clouds and sky colours, painted at a third of the size
      softSize(Math.max(64, Math.round(W / 3)), Math.max(64, Math.round(H / 3))); gl.bindFramebuffer(gl.FRAMEBUFFER, softTo); gl.viewport(0, 0, softW, softH); gl.disable(gl.DEPTH_TEST); gl.useProgram(sky.p); gl.bindVertexArray(empty);
      var up = L.sun.up ? 1 : Math.max(0, 1 + L.sun.height / 12) * 0.49, aspect = W / H;
      gl.uniform1f(sky.at("aspect"), aspect); gl.uniform1f(sky.at("time"), f.time); gl.uniform1f(sky.at("cover"), Math.max(L.cover, L.rain * 0.9)); gl.uniform1f(sky.at("rain"), L.rain); gl.uniform1f(sky.at("sunUp"), up); gl.uniform1f(sky.at("horizon"), f.horizon); gl.uniform1f(sky.at("yaw"), f.yaw);
      ["top", "mid", "low", "cloud", "shade"].forEach(function (n) { v3(sky, n, L.sky[n]); }); v3(sky, "sunTint", [1, 0.94 - 0.4 * L.low, 0.8 - 0.52 * L.low]); gl.uniform2f(sky.at("sun"), f.sun[0], f.sun[1]); gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 3. The building
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lightTex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sunTex); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, softTex); gl.activeTexture(gl.TEXTURE3);
      var low = linear(L.sky.low), mid = linear(L.sky.mid), s = solid; gl.useProgram(s.p);
      gl.uniform1i(s.at("light"), 0); gl.uniform1i(s.at("sunMap"), 1); gl.uniform1i(s.at("pic"), 3); gl.uniformMatrix4fv(s.at("view"), false, f.view); gl.uniformMatrix4fv(s.at("shadow"), false, sunView); gl.uniformMatrix4fv(s.at("model"), false, ONE);
      v3(s, "eye", f.eye); v3(s, "dir", L.dir); v3(s, "sunCol", L.sunCol); v3(s, "ambient", L.ambient); v3(s, "skyTop", linear(L.sky.top)); v3(s, "skyLow", low); gl.uniform1fv(s.at("lamps"), f.lamps); gl.uniform1f(s.at("night"), L.night); gl.uniform1f(s.at("clipY"), -99); gl.uniform4f(s.at("plain"), 0, 0, 0, 0); gl.uniform1i(s.at("mode"), 0); gl.uniform2f(s.at("size"), W, H); gl.uniform4f(s.at("veil"), f.veil[0], f.veil[1], f.veil[2], 0); v3(s, "veilCol", f.veilCol);
      gl.bindVertexArray(still.vao); gl.drawElements(gl.TRIANGLES, still.count, gl.UNSIGNED_INT, 0);
      for (i = 0; i < built.panels.length; i++) { var p = built.panels[i]; gl.uniform1i(s.at("mode"), p.lit ? 2 : 1); gl.bindTexture(gl.TEXTURE_2D, pics[p.name]); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_INT, p.start * 4); }
      // 4. Whatever moves: [part, matrix, daylight, lamplight, room, picture, clip height]
      gl.bindVertexArray(moving.vao); var mode = -1, clip = null;
      for (i = 0; i < f.things.length; i++) {
        var t = f.things[i], want = t[5] ? 1 : 0; if (want !== mode) gl.uniform1i(s.at("mode"), mode = want); if (want) gl.bindTexture(gl.TEXTURE_2D, pics[t[5]]);
        var cl = t[6] == null ? -99 : t[6]; if (cl !== clip) gl.uniform1f(s.at("clipY"), clip = cl);
        gl.uniformMatrix4fv(s.at("model"), false, t[1]); gl.uniform4f(s.at("plain"), 1, t[2], t[3], t[4]); drawPart(s, t[0]);
      }
      // 5. The city, then the sky wherever nothing has been drawn
      s = city; gl.useProgram(s.p); gl.uniformMatrix4fv(s.at("view"), false, f.view); v3(s, "dir", L.dir); v3(s, "sunCol", L.sunCol); v3(s, "ambient", L.ambient); v3(s, "skyLow", low); v3(s, "skyMid", mid); gl.uniform1f(s.at("night"), L.night); gl.uniform2f(s.at("size"), W, H); gl.uniform4f(s.at("veil"), f.veil[0], f.veil[1], f.veil[2], 0); v3(s, "veilCol", f.veilCol);
      [blocks, trees].forEach(function (m) { gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, m.many); });
      s = stars; gl.useProgram(s.p); gl.bindVertexArray(empty); gl.uniform1i(s.at("soft"), 2); gl.uniform1f(s.at("aspect"), aspect); gl.uniform1f(s.at("time"), f.time); gl.uniform1f(s.at("rain"), L.rain); gl.uniform1f(s.at("night"), L.night); gl.uniform1f(s.at("phase"), L.phase); gl.uniform1f(s.at("horizon"), f.horizon); gl.uniform1f(s.at("px"), H / f.cssHigh); gl.uniform1f(s.at("sunUp"), L.sun.up ? 1 : 0); gl.uniform2f(s.at("sun"), f.sun[0], f.sun[1]); gl.uniform2f(s.at("moon"), f.moon[0], f.moon[1]); gl.uniform2f(s.at("size"), W, H); gl.uniform4f(s.at("veil"), f.veil[0], f.veil[1], f.veil[2], 0); v3(s, "veilCol", f.veilCol); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (L.rain > 0.01) { s = rainy; gl.useProgram(s.p); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(s.at("aspect"), aspect); gl.uniform1f(s.at("time"), f.time); gl.uniform1f(s.at("rain"), L.rain); gl.uniform1f(s.at("night"), L.night); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); }
    }

    return { gl: gl, draw: draw, picture: picture, setLight: function (img) { paint(lightTex, img, false); }, look: built.look, lift: built.lift, multiply: multiply, lookAt: lookAt, perspective: perspective };
  }
  return { start: start };
})();
