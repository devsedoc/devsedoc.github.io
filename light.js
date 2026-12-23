/* =================================================================
   LIGHT: a time of day and some weather in, every colour of the scene
   out. Nothing here touches the page, so it's cheap to call each frame.

   Light.at(minutes, { cover, rain })   minutes since midnight there
   Light.now()                          the real minutes in Bengaluru
   ================================================================= */
var Light = (function () {
  "use strict";
  var sunrise = 6 * 60 + 25, sunset = 18 * 60 + 15; // replaced by live values

  /* Sky colours at a few sun heights, in degrees above the horizon */
  var KEYS = [
    { at: -18, top: "#070d22", mid: "#0f1c3a", low: "#243357", cloud: "#2a3757", shade: "#0c1429" },
    { at: -7,  top: "#141f49", mid: "#33366e", low: "#94536f", cloud: "#514a7a", shade: "#1f2650" },
    { at: -1,  top: "#263c78", mid: "#74497d", low: "#f28d57", cloud: "#dd7a7d", shade: "#523f72" },
    { at: 5,   top: "#7fa3d2", mid: "#b9a3bd", low: "#ffc27c", cloud: "#ffd4ad", shade: "#957f9e" },
    { at: 14,  top: "#5a9fd8", mid: "#a3cfea", low: "#fbe6c4", cloud: "#fffaf0", shade: "#a9bccb" },
    { at: 60,  top: "#4f9fe0", mid: "#9bd0f2", low: "#dff2fa", cloud: "#ffffff", shade: "#b4c8d6" }
  ].map(function (k) { var o = { at: k.at }; ["top", "mid", "low", "cloud", "shade"].forEach(function (n) { o[n] = rgb(k[n]); }); return o; });
  var RAIN = { top: rgb("#76899a"), mid: rgb("#93a6b1"), low: rgb("#b9c8ce"), cloud: rgb("#a9b8c0"), shade: rgb("#6b7c87") };
  var RAIN_NIGHT = rgb("#0a1020");
  var NAMES = ["top", "mid", "low", "cloud", "shade"];

  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function step(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function lin(c) { return [Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2)]; }
  function lum(c) { var l = lin(c); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; }

  function sun(m) {
    m = ((m % 1440) + 1440) % 1440;
    var day = (m - sunrise) / (sunset - sunrise);
    if (day >= 0 && day <= 1) return { up: true, along: day, height: 68 * Math.sin(Math.PI * day) };
    var along = ((m - sunset + 1440) % 1440) / (1440 - (sunset - sunrise));
    return { up: false, along: along, height: -52 * Math.sin(Math.PI * along) };
  }
  /* Moon phase: 0 is new, 0.5 is full */
  function phase() { return ((Date.now() / 86400000 - 10962.76) / 29.530588) % 1; }
  function now() { var d = new Date(); return (d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + 330) % 1440; }

  function at(m, w) {
    var s = sun(m), h = s.height, i = 0; while (i < KEYS.length - 2 && h > KEYS[i + 1].at) i++;
    var a = KEYS[i], b = KEYS[i + 1], t = clamp((h - a.at) / (b.at - a.at), 0, 1), night = step(5, -5, h), wet = w.rain * 0.85, sky = {};
    NAMES.forEach(function (k) { sky[k] = mix(mix(a[k], b[k], t), mix(RAIN[k], mix(RAIN[k], RAIN_NIGHT, 0.84), night), wet); });

    // Direct light: the sun, then the moon once the sun has gone. It swings from left to right
    var low = 1 - step(2, 26, h), power = step(-1.5, 8, h) * (1 - wet) * (1 - w.cover * 0.45);
    var along = s.along, a0 = Math.PI * (s.up ? along : 0.62), lift = s.up ? Math.max(0.16, Math.sin(Math.PI * along) * 1.15) : 0.95;
    var dir = [-Math.cos(a0) * 1.05, lift, 0.62], l = Math.hypot(dir[0], dir[1], dir[2]); dir = dir.map(function (v) { return v / l; });
    var sunCol = mix([1.0, 0.93, 0.8], [1.0, 0.5, 0.2], low).map(function (v) { return v * 2.1 * power; });
    var moon = step(-6, -14, h) * (1 - w.cover * 0.6) * (1 - wet); if (!s.up && moon > 0) sunCol = [0.1 * moon, 0.14 * moon, 0.26 * moon];

    // Light from the whole sky, which the baked map spreads round the rooms
    var dayAmb = mix(lin(sky.mid), [0.8, 0.86, 0.94], 0.42 * (1 - night)), bright = 1.0 - 0.18 * wet;
    var ambient = night < 1 ? mix(dayAmb.map(function (v) { return v * 1.18 * bright; }), [0.035, 0.055, 0.12], night) : [0.035, 0.055, 0.12];

    // The strip of sky behind the words. It always lands on one clear side of mid grey
    var base = mix(sky.mid, sky.low, 0.35), dark = lum(base) < 0.26, veil = base, n;
    for (n = 0; n < 24 && (dark ? lum(veil) > 0.09 : lum(veil) < 0.5); n++) veil = mix(veil, dark ? [0.05, 0.06, 0.16] : [0.96, 0.97, 0.98], 0.1);
    return { sky: sky, sun: s, dir: dir, sunCol: sunCol, ambient: ambient, night: night, lamp: Math.max(step(7, -3, h), wet * 0.6), veil: veil, dark: dark, phase: phase(), rain: w.rain, cover: w.cover, low: low };
  }
  return { at: at, now: now, step: step, clamp: clamp, setSun: function (up, down) { sunrise = up; sunset = down; } };
})();
