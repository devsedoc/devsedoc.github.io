/* =================================================================
   TOUR: scrolling moves the camera through the building.

   1. Stops: where the camera stands for each part of the page
   2. Springs: the camera is pulled towards its place, never set to it,
      so a big jump of the mouse wheel still becomes one smooth move
   3. The clock and the weather
   4. A frame: work out where everything is, then hand it to engine.js
   5. Clicks on the building   6. Watching the frame rate
   ================================================================= */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }, all = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var root = document.documentElement, canvas = $("#world"), still = matchMedia("(prefers-reduced-motion: reduce)");
  $("#year").textContent = new Date().getFullYear();

  var stopsOnPage = all("[data-stop]"), liftButtons = all(".lift a");
  /* The header and the lift only need to know which section is on screen */
  var links = all('.top__nav a[href^="#"]');
  function sections(i) {
    var el = stopsOnPage[i], home = el.id ? el : el.closest("article"), group = el.closest("article") ? "#work" : "#" + home.id;
    links.forEach(function (a) { if (live && a.hash === group) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    document.body.classList.toggle("is-inside", i > 0);
    liftButtons.forEach(function (a) { if (home && a.hash === "#" + home.id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  }

  /* The two header menus: one opens at a time, Escape or a click elsewhere closes it */
  var menus = all("[aria-controls][data-menu]");
  function menu(open) { menus.forEach(function (b) { var on = b === open; b.setAttribute("aria-expanded", on); document.getElementById(b.getAttribute("aria-controls")).classList.toggle("is-open", on); }); }
  menus.forEach(function (b) { b.addEventListener("click", function () { menu(b.getAttribute("aria-expanded") === "true" ? null : b); }); });
  document.addEventListener("keydown", function (e) { if (e.key !== "Escape") return; var open = menus.filter(function (b) { return b.getAttribute("aria-expanded") === "true"; })[0]; if (open) { menu(null); open.focus(); } });
  document.addEventListener("click", function (e) { if (!e.target.closest("[data-menu], .scene__panel") || e.target.closest(".top__nav a")) menu(null); });

  /* On a wide window the page moves one stop at a time and the words stay put:
     html.step holds them still (style.css) and .is-on shows one stop's words */
  var shownWords = -1, free = 0, lastWheel = 0, lastPush = 0, pushed = 0;
  function stepped() { return root.classList.contains("step") && innerWidth > 860; }
  function words(i) { if (i === shownWords) return; shownWords = i; stopsOnPage.forEach(function (el, n) { el.classList.toggle("is-on", n === i); }); }
  function nearStop() { return Math.max(0, Math.min(stopsOnPage.length - 1, Math.round(scrollY / stopsOnPage[0].offsetHeight))); }
  function box(el) { return el.querySelector(".say, .sheet"); }
  function goTo(i) { i = Math.max(0, Math.min(stopsOnPage.length - 1, i)); scrollTo({ top: stopsOnPage[i].getBoundingClientRect().top + scrollY, behavior: still.matches ? "auto" : "smooth" }); }
  /* Every stop fits one screen. A wide window makes long words a little smaller. A small one gives
     them room from the picture, down to 30% of the screen. Past that, the words scroll inside their card */
  function fit() {
    var on = stepped(), tall = root.clientHeight, phone = !on && root.classList.contains("step"), low = tall < 480 ? $(".top").offsetHeight : tall * 0.3;
    function length(b) { return b.lastElementChild.getBoundingClientRect().bottom - b.getBoundingClientRect().top + b.scrollTop + 24; }
    stopsOnPage.forEach(function (el, i) {
      var b = box(el), z = 1, long = false; b.style.removeProperty("--fit"); el.style.removeProperty("--room"); el.style.fontSize = b.style.paddingBottom = "";
      while (on && z > 0.8 && b.scrollHeight > b.clientHeight + 1) { z -= 0.03; b.style.setProperty("--fit", z.toFixed(2)); }
      if (phone && i) {
        var need = length(b); if (need > tall - low && need < (tall - low) * 1.12) { el.style.fontSize = "0.9375rem"; need = length(b); }
        long = need > tall - low + 1; el.style.setProperty("--room", Math.round(Math.max(low, Math.min(tall * 0.44, tall - need))) + "px");
        var over = b.scrollHeight - b.clientHeight; if (over > 0 && over <= 14) { b.style.paddingBottom = 24 - over - 1 + "px"; long = false; } // a stray pixel would swallow a whole swipe
      }
      el.classList.toggle("is-long", long); if (long || (on && b.scrollHeight > b.clientHeight + 1)) b.tabIndex = 0; else b.removeAttribute("tabindex"); // the keyboard can scroll it too
    });
  }
  function own(e, down) { // is there still text to scroll under the pointer?
    var b = e.target.closest && e.target.closest(".say, .sheet"); return b && b.scrollHeight > b.clientHeight + 2 && (down ? b.scrollTop + b.clientHeight < b.scrollHeight - 2 : b.scrollTop > 2);
  }
  /* One turn of the wheel, or one swipe on a touchpad, is one stop */
  addEventListener("wheel", function (e) {
    if (!stepped() || e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY) || (e.target.closest && e.target.closest(".chat")) || own(e, e.deltaY > 0)) return;
    e.preventDefault(); var now = performance.now(), push = Math.abs(e.deltaY) * (e.deltaMode ? 33 : 1), quiet = e.timeStamp - lastWheel, fresh = quiet > 450 || (quiet > 160 && push >= lastPush) || push > lastPush * 1.6 + 8; // a swipe only fades, so weaker movement after a hiccup is still the same swipe
    if (fresh && quiet > 160) pushed = 0; lastWheel = e.timeStamp; lastPush = push; if (now < free || !(fresh || pushed)) return; // what is left of the last swipe
    pushed += e.deltaY; if (Math.abs(pushed) < 24) return; var way = pushed > 0 ? 1 : -1; pushed = 0; free = now + 620; goTo(nearStop() + way);
  }, { passive: false });
  addEventListener("keydown", function (e) {
    if (!stepped() || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || (e.key === " " && /^(BUTTON|A)$/.test(e.target.tagName))) return;
    var way = e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey) ? 1 : e.key === "ArrowUp" || e.key === "PageUp" || e.key === " " ? -1 : 0; if (!way) return;
    e.preventDefault(); if (performance.now() < free) return; free = performance.now() + 420; goTo(nearStop() + way);
  });
  /* Tab reaches every floor's links, so go to the floor they are on */
  $("main").addEventListener("focusin", function (e) { if (!stepped()) return; var i = stopsOnPage.indexOf(e.target.closest("[data-stop]")); if (i >= 0 && i !== nearStop() && e.target.matches(":focus-visible")) goTo(i); });

  /* The words come first. The building starts once they are on screen */
  var live = false;
  function goFlat() { live = false; root.classList.add("flat"); root.classList.remove("dark", "live", "step"); fit(); } // no 3D: a picture of the building instead
  function plain() { if (live) return; sections(stepped() ? nearStop() : scrollY > innerHeight * 0.6 ? 1 : 0); words(nearStop()); }
  addEventListener("scroll", plain, { passive: true }); fit(); plain(); Rooms.start(); if (document.fonts) document.fonts.ready.then(fit);
  if (!window.WebGL2RenderingContext) return goFlat();
  requestAnimationFrame(function () { setTimeout(function () { Engine.start(canvas, function (engine) { if (engine) run(engine); else goFlat(); }); }, 0); });

  function run(engine) {
  /* 1. STOPS --------------------------------------------------------
     at: what to look at. wide, high: how much of it must fit.
     turn, tilt: the camera's angle in degrees. lift: the lift's height. */
  function screen(room, turn) { var s = engine.look[room]; return { at: [s.at[0] + 0.3, s.at[1] - 0.08, s.at[2]], wide: 2.42, high: 1.5, turn: turn, tilt: 5, close: true }; }
  function put(a, b) { for (var k in b) a[k] = b[k]; return a; }
  var STOPS = {
    hero: { at: [-0.3, 17.9, -2], wide: 12.2, high: 22.4, turn: -24, tilt: 4, lift: 24 },
    roof: { at: [-0.95, 25.4, -2.2], wide: 10, high: 5, turn: 11, tilt: 9.5, lift: 24 },
    thrift: { at: [-0.75, 21.8, -2], wide: 9.3, high: 4.5, turn: 12, tilt: 6, lift: 20 }, thriftClose: put(screen(5, -12), { lift: 20 }),
    learn: { at: [-0.75, 17.8, -2], wide: 8.7, high: 4.5, turn: -14, tilt: 6, lift: 16 }, learnClose: put(screen(4, -9), { lift: 16 }),
    sky: { at: [-0.75, 13.8, -2], wide: 8.7, high: 4.5, turn: -13, tilt: 4, lift: 12 }, skyClose: put(screen(3, -9), { lift: 12 }),
    detective: { at: [-0.75, 9.8, -2], wide: 9.3, high: 4.5, turn: 12, tilt: 6, lift: 8 }, detectiveClose: put(screen(2, -12), { lift: 8 }),
    music: { at: [-0.95, 5.6, -1.9], wide: 9.3, high: 4.4, turn: -9, tilt: 14, lift: 4 },
    shops: { at: [-0.55, 2.0, -0.4], wide: 8.8, high: 4.6, turn: 13, tilt: 4, lift: 0 },
    street: { at: [0.1, 6.6, -0.5], wide: 15, high: 14.5, turn: 20, tilt: 3, lift: 0 }
  };
  var FOV = 26 * Math.PI / 180, path = stopsOnPage.map(function (el) { return STOPS[el.dataset.stop]; });
  var W = 0, H = 0, small = false, tops = [], headHigh = 64, wordsEnd = 0.5, textEnd = 400;

  /* Fit each stop into the free part of the window. Runs on resize, never while scrolling */
  function measure() {
    var ww = innerWidth, hh = canvas.clientHeight; small = ww <= 860; W = ww; H = hh; headHigh = $(".top").offsetHeight;
    fit(); var view = innerHeight, max = root.scrollHeight - view;
    path.forEach(function (s, i) {
      var x0, x1, y0, y1;
      if (small) { x0 = 8; x1 = ww - 8; y0 = headHigh + 8; y1 = box(stopsOnPage[i]).getBoundingClientRect().top - stopsOnPage[i].getBoundingClientRect().top - 10; y1 = Math.max(y1, y0 + 40); if (i === 0) { y0 = textEnd = Math.max(view * 0.5, $(".stop--hero .say").getBoundingClientRect().bottom + scrollY + 8); y1 = y0 + view; } }
      else if (i === 0) { x0 = ww * 0.52; x1 = ww * 0.985; y0 = headHigh + 4; y1 = view - 6; }
      else if (s.close) { x0 = ww * 0.42; x1 = ww - 74; y0 = headHigh + 16; y1 = view - 16; }
      else { x0 = Math.max(ww * 0.36, stopsOnPage[i].querySelector(".say").getBoundingClientRect().right + 22); x1 = ww - 66; y0 = headHigh + 10; y1 = view - 10; }
      var unit = Math.min((x1 - x0) / s.wide, (y1 - y0) / s.high); // pixels per metre at the target
      s.dist = hh / (2 * Math.tan(FOV / 2) * unit); s.sx = (x0 + x1) / ww - 1; s.sy = 1 - (y0 + y1) / hh; if (small && i === 0) s.sy = 1 - 2 * (y0 + s.high * unit * 0.5) / hh;
    });
    tops = stopsOnPage.map(function (el, i) { var r = el.getBoundingClientRect(), t = r.top + scrollY; if (stepped()) return t; if (i === 0 || small) return i ? t : 0; var words = el.querySelector("h2, h3").getBoundingClientRect().top + scrollY; return Math.min(t + r.height / 2 - view / 2, words - headHigh - 20); }); // text taller than the window starts at its heading
    tops[tops.length - 1] = small ? Math.min(max, tops[tops.length - 1]) : max; for (var i = tops.length - 2; i > 0; i--) tops[i] = Math.min(tops[i], tops[i + 1] - 1);
    var h1 = document.createRange(); h1.selectNodeContents($(".stop--hero .say")); wordsEnd = 0; [].forEach.call(h1.getClientRects(), function (b) { if (b.width < ww * 0.9) wordsEnd = Math.max(wordsEnd, b.right / ww); });
  }
  function ease(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  /* Where the page is, in stops: 2.4 means 40% of the way from stop 2 to stop 3 */
  function place(y) {
    var n = tops.length - 1; if (y >= tops[n]) return n; var i = 0; while (i < n - 1 && y >= tops[i + 1]) i++;
    if (small && i > 0) return i + ease(1 - (tops[i + 1] - y) / (innerHeight * 0.75)); // the camera waits until the card is well on its way
    return i + ease((y - tops[i]) / (tops[i + 1] - tops[i]));
  }

  /* 2. SPRINGS: exact for any frame length, and they never overshoot -- */
  function Spring(v, pull) { this.x = v; this.v = 0; this.pull = pull; }
  Spring.prototype.to = function (goal, dt) { var d = this.x - goal, e = Math.exp(-this.pull * dt), q = (this.v + this.pull * d) * dt; this.v = (this.v - this.pull * q) * e; this.x = goal + (d + q) * e; return this.x; };
  var at = new Spring(0, 6.5), lookX = new Spring(0, 5), lookY = new Spring(0, 5), opening = new Spring(1, 2.1), hop = { y: 0, v: 0 };
  var mouse = { x: 0, y: 0, px: -1, py: -1, on: false };

  /* 3. THE CLOCK AND THE WEATHER ------------------------------------- */
  var slider = $("#hour"), time = $(".clock__time"), reset = $(".clock__live"), rainButton = $(".clock__rain"), pauseButton = $(".scene__pause"), outside = $("[data-weather]");
  var real = { cover: 0.35, rain: 0, text: "" }, held = null, city = null, forced = null, turns = 0; // held: the slider. forced: the rain button
  var minutes = Light.now(), sky = { cover: real.cover, rain: 0 }, shownDark = null, strip = null, toldAt = 0, shownTime = "", sunTimes = null;
  /* Going down the building, the day goes by, and it's evening by the time you reach the street */
  function dayAhead() { var d = (20 * 60 + 25 - Light.now() + 1440) % 1440; return d < 300 ? d + 1440 : d; }
  function wanted() { return held != null ? held : city ? city.minutes : Light.now() + dayAhead() * Math.max(0, at.x - 0.15) / (path.length - 1.15); }
  function nearest() { turns = Math.round((minutes - wanted()) / 1440); }
  function setCity(c) { city = c; held = null; forced = null; rainButton.setAttribute("aria-pressed", "false"); var s = c || sunTimes; if (s) Light.setSun(s.sunrise, s.sunset); nearest(); wake(); }
  Rooms.city = setCity;
  slider.addEventListener("input", function () { held = +slider.value; if (city) { Rooms.leaveCity(); city = null; } nearest(); wake(); });
  rainButton.addEventListener("click", function () { var on = rainButton.getAttribute("aria-pressed") !== "true"; rainButton.setAttribute("aria-pressed", on); forced = on ? 1 : 0; wake(); });
  reset.addEventListener("click", function () { held = null; forced = null; if (city) Rooms.leaveCity(); rainButton.setAttribute("aria-pressed", "false"); setCity(null); slider.focus(); });
  function tellTime() { outside.textContent = "Live conditions in Bengaluru: " + Rooms.clock(Light.now()) + (real.text ? ", " + real.text : ""); }
  /* Clouds, fans and the dog's tail can be stopped, and the choice is remembered */
  var paused = false; try { paused = localStorage.getItem("paused") === "1"; } catch (e) { /* private window */ }
  pauseButton.setAttribute("aria-pressed", paused);
  pauseButton.addEventListener("click", function () { paused = !paused; pauseButton.setAttribute("aria-pressed", paused); try { localStorage.setItem("paused", paused ? "1" : "0"); } catch (e) { /* private window */ } wake(); });
  tellTime(); setInterval(tellTime, 30000);
  if (window.fetch) Rooms.weather(12.97, 77.59, "Asia/Kolkata").then(function (w) { real = w; sunTimes = { sunrise: w.sunrise, sunset: w.sunset }; if (!city) Light.setSun(w.sunrise, w.sunset); tellTime(); wake(); }, function () { /* the clock still sets the sky */ });

  /* 4. A FRAME ------------------------------------------------------- */
  var LIFT = engine.lift, clock = 20, shownStop = -1, busy = 0, lamps = new Float32Array(8), bloom = 0, view = null, eye = null, began = 0;
  function wake() { busy = performance.now(); if (still.matches && ready) requestAnimationFrame(tick); }
  Rooms.toy.wake = wake;
  function mat(x, y, z, ry, rx, rz, sx, sy, sz) { // place, turn, size
    var a = (ry || 0), b = (rx || 0), c = (rz || 0), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c); sx = sx || 1; sy = sy || sx; sz = sz || sx;
    return new Float32Array([(ca * cc + sa * sb * sc) * sx, cb * sc * sx, (-sa * cc + ca * sb * sc) * sx, 0, (-ca * sc + sa * sb * cc) * sy, cb * cc * sy, (sa * sc + ca * sb * cc) * sy, 0, sa * cb * sz, -sb * sz, ca * cb * sz, 0, x, y, z, 1]);
  }
  var PIANO = (function () { var m = engine.look.piano; return new Float32Array([m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, m[9], m[10], m[11], 1]); })();
  var PAPER = engine.look.paper, P0 = PAPER.at, PT = Math.atan2(PAPER.axes[6], PAPER.axes[8]);
  var FANS = [[0.1, 5, -2.2], [0.3, 4, -2.3], [-0.4, 3, -3.4], [0.2, 2, -2.4], [-0.2, 1, -2.0]];

  var reach = 99, mid = 0; function seen(y) { return Math.abs(y - mid) < reach; } // skip whatever is on floors out of view
  function parts(now, s, light, m) {
    var t = [], i, y, L = Rooms.toy, floor = Math.floor(s + 0.5);
    // the lift, and the dog who rides it with you
    y = liftY; t.push(["car", mat(LIFT[0], y, LIFT[1]), 0.62, 0.55, 7]); t.push(["cable", mat(LIFT[0], y + 2.2, LIFT[1], 0, 0, 0, 1, Math.max(0.01, 27 - y - 2.2), 1), 0.5, 0.2, 7]);
    var cy = y + 0.06 + hop.y, cz = LIFT[1] + 0.05, big = 1.7, hx = lookX.x * 0.55, hy = -lookY.x * 0.3, squash = 1 + hop.v * 0.02, wag = Math.sin(clock * 7) * (hop.y > 0 ? 0.5 : 0.22) * (0.6 + 0.4 * Math.sin(clock * 0.7));
    t.push(["dog", mat(LIFT[0], cy, cz, 0.12, 0, 0, big, big * squash, big), 0.8, 0.8, 7]); t.push(["head", mat(LIFT[0] + 0.01, cy + 0.53 * big * squash, cz + 0.045 * big, 0.12 + hx, hy, Math.sin(clock * 0.5) * 0.09, big), 0.85, 0.85, 7]);
    t.push(["tail", mat(LIFT[0] + 0.1 * big, cy + 0.06, cz - 0.1 * big, wag, 0, wag * 0.4, big), 0.7, 0.7, 7]);
    if (seen(25)) { t.push(["bat", mat(2.12, 25.12, -0.95, 0, 0, 0, 1.25), 0.95, 0.6, 6]); t.push(["stumps", mat(2.66, 24, -0.95, 0.75, 0, 0, 1.2), 0.95, 0.6, 6]); t.push(["ball", mat(1.7, 24.06, -0.8, 0.6, 0.3, 0, 1.7), 0.95, 0.6, 6]); }
    // washing in the breeze
    if (seen(26)) [-2.72, -2.2, -1.68].forEach(function (x, i) { var u = (x + 3.1) / 1.8; t.push(["cloth" + i, mat(x, 24 + 2.05 - Math.sin(u * Math.PI) * 0.08, -3.2, 0, 0.1 + Math.sin(clock * 1.1 + i * 0.9) * 0.09, Math.sin(clock * 0.9 + i) * 0.02), 0.95, 0.22, 6]); });
    FANS.forEach(function (f) { if (seen(f[1] * 4 + 3)) t.push(["fan", mat(f[0], f[1] * 4 + 3.18, f[2], clock * 2.6 + f[1]), 0.36, 0.6, f[1]]); });
    // the classroom clock tells the time outside
    if (seen(19)) { t.push(["dial", mat(1.2, 19.22, -4.57, 0, 0, 0, 0.76), 0.4, 0.6, 4]); t.push(["hand", mat(1.2, 19.22, -4.51, 0, 0, -(m / 60) * Math.PI * 2, 0.76, 0.16, 0.76), 0.4, 0.6, 4]); t.push(["hand", mat(1.2, 19.22, -4.505, 0, 0, -(m / 720) * Math.PI * 2, 1.1, 0.11, 0.76), 0.4, 0.6, 4]); }
    if (seen(27)) t.push(["cups", mat(3.2, 27.2, -4.3, clock * (1.4 + light.rain * 4)), 0.95, 0.1, 6]);
    // bills: the newest rises out of the printer, older ones drift down to the counter's edge
    L.bills.forEach(function (b, i) {
      var age = (now - b.born) / 1000, rise = ease(age / 0.9), gone = i ? ease(((now - L.bills[0].born) / 1000) / 0.8) : 0, name = "bill" + b.slot;
      if (still.matches) rise = 1, gone = i ? 1 : 0; b.away = b.away || 0; b.away = Math.max(b.away, (i - 1) + gone); if (!i) b.away = 0; var k = b.away; if (age < 1.2 || (i && gone < 1)) busy = now;
      if (!seen(P0[1])) return;
      if (k <= 0) t.push(["paper", mat(P0[0], P0[1] - 1.3 * (1 - rise), P0[2], PT), 0.62, 0.95, 5, name, P0[1]]);
      else { var kk = Math.min(2, k), side = kk * 0.86; t.push(["paper", mat(P0[0] - Math.cos(PT) * side, P0[1] + Math.sin(Math.min(1, k) * Math.PI) * 0.2, P0[2] + Math.sin(PT) * side + kk * 0.03, PT, 0, kk * 0.035 + b.tilt * 0.006, 1), 0.6, 0.9, 5, name, P0[1]]); }
    });
    // piano keys
    var ready = L.keys; for (i = 0; i < ready.length; i++) { var k = ready[i], goal = k.until > now ? 1 : 0; k.down += (goal - k.down) * 0.45; if (goal || k.down > 0.01) busy = now; if (!seen(5.5)) continue;
      var a = k.black ? mat(k.x, 0.46 - k.down * 0.07, -0.76) : mat(k.x, 0.36, -0.76, 0, k.down * 0.045); t.push([k.black ? "black" : "white", engine.multiply(PIANO, a), 0.5, 0.88 - k.down * 0.18, 1]);
      t.push(["letter" + k.i, engine.multiply(engine.multiply(PIANO, a), mat(0, k.black ? 0.2015 : 0.1315, k.black ? 0.74 : 1.33, 0, -Math.PI / 2, 0, k.black ? 0.8 : 1.35)), 0.6, 0.88, 1, "letters"]); }
    // shop shutters roll up as you come down
    if (seen(1.5)) for (i = 0; i < 6; i++) { var up = ease((s - (path.length - 2.75) - i * 0.045) / 0.45), full = 2.62, hh = full * (1 - up) + 0.16; t.push(["shutter", mat(-2.7 + i * 1.08, full - hh, -0.02, 0, 0, 0, 1, hh, 1), 0.6, 0.35, 7]); }
    // the auto pulls up at the end
    var arrive = 1 - Math.pow(1 - Math.max(0, Math.min(1, (s - (path.length - 2) - 0.05) / 0.95)), 2.2), ax = 26 - arrive * 21.6; t.push(["auto", mat(ax, -0.3 + Math.sin(clock * 21) * 0.006 * (1 + 2 * (1 - arrive)), 5.4, 0, 0, 0, 1.28), 0.92, 0.4, 7]);
    return t;
  }

  var liftY = 24;
  function mixStops(s) { // the camera between two stops
    var i = Math.min(path.length - 2, Math.max(0, Math.floor(s))), t = s - i, a = path[i], b = path[i + 1], o = {};
    function m(x, y, k) { return x + (y - x) * k; }
    // Leaving a close-up, back out first and then go down. Arriving at one, the other way round
    var back = t, along = t; if (a.close) { back = 1 - Math.pow(1 - t, 1.9); along = Math.pow(t, 1.35); } else if (b.close) { back = Math.pow(t, 1.25); along = 1 - Math.pow(1 - t, 1.5); }
    o.at = [m(a.at[0], b.at[0], along), m(a.at[1], b.at[1], along), m(a.at[2], b.at[2], along)]; o.dist = Math.exp(m(Math.log(a.dist), Math.log(b.dist), back)); o.turn = m(a.turn, b.turn, t); o.tilt = m(a.tilt, b.tilt, t); o.sx = m(a.sx, b.sx, t); o.sy = m(a.sy, b.sy, t); o.lift = m(a.lift, b.lift, t); o.veil = m(a.close ? 0 : i ? 1 : 0.86, b.close ? 0 : 1, t); return o;
  }

  function render(now, dt) {
    var goal = place(scrollY); if (still.matches) { at.x = Math.round(goal); at.v = 0; } else at.to(goal, dt);
    var s = at.x, near = Math.max(0, Math.min(path.length - 1, Math.round(goal))); if (near !== shownStop) { if (city && shownStop >= 0 && stopsOnPage[near].closest("#skycast") == null) { Rooms.leaveCity(); setCity(null); } shownStop = near; sections(near); }
    var spot = Math.round(goal); words(Math.abs(goal - spot) < 0.04 && Math.abs(s - spot) < 0.2 ? spot : -1); // the words leave before the camera does, and come back as it arrives
    var c = mixStops(s); liftY = c.lift; lookX.to(mouse.x, dt); lookY.to(mouse.y, dt); if (hop.y > 0 || hop.v > 0) { hop.v -= 9 * dt; hop.y += hop.v * dt; if (hop.y < 0) hop.y = hop.v = 0; busy = now; }
    // the time of day eases towards where it should be
    var want = wanted() + turns * 1440, gap = want - minutes; if (Math.abs(gap) > 720 && held == null) { nearest(); gap = wanted() + turns * 1440 - minutes; } minutes += still.matches ? gap : gap * (1 - Math.exp(-dt * (held != null ? 14 : 6)));
    var wx = city || real, rain = forced == null ? wx.rain : forced ? 1 : 0, k = still.matches ? 1 : 1 - Math.exp(-dt * 2.5); sky.rain += (rain - sky.rain) * k; sky.cover += (Math.max(wx.cover, rain * 0.92) - sky.cover) * k;
    var light = Light.at(minutes, sky), i; for (i = 0; i < 8; i++) lamps[i] = Light.step(0.1 + (i * 5 % 8) * 0.07, 0.42 + (i * 5 % 8) * 0.07, light.lamp) * (i < 6 ? 0.68 : 0.98) + (i < 6 ? 0.32 : 0.02); // rooms keep a little lamplight by day
    // the ink flips between dark and white once, and the strip behind the words follows
    if (light.dark !== shownDark) { shownDark = light.dark; root.classList.toggle("dark", light.dark); }
    var flow = still.matches || !strip ? 1 : 1 - Math.exp(-dt * 9); strip = strip ? strip.map(function (v, i) { return v + (light.veil[i] - v) * flow; }) : light.veil.slice(); if (Math.abs(strip[0] - light.veil[0]) > 0.004) busy = now;
    var label = Rooms.clock(minutes); if (label !== shownTime && (now - toldAt > 80 || still.matches)) { toldAt = now; shownTime = label; time.textContent = label; if (document.activeElement !== slider || held == null) slider.value = ((Math.round(minutes) % 1440) + 1440) % 1440; slider.setAttribute("aria-valuetext", label); }
    var off = held == null && forced == null && !city; if (reset.hidden !== off) { reset.hidden = off; }

    // on arrival the camera swings in from the side
    var wide = still.matches ? 0 : opening.to(0, dt); if (wide > 0.002) { busy = now; c.turn -= 34 * wide; c.dist *= 1 + 0.35 * wide; c.tilt += 7 * wide; }
    var drift = still.matches ? 0 : 1, turn = (c.turn + lookX.x * 3.2 * drift) * Math.PI / 180, tilt = (c.tilt - lookY.x * 1.6 * drift) * Math.PI / 180, ct = Math.cos(tilt);
    eye = [c.at[0] + Math.sin(turn) * ct * c.dist, c.at[1] + Math.sin(tilt) * c.dist, c.at[2] + Math.cos(turn) * ct * c.dist];
    view = engine.multiply(engine.perspective(FOV, W / H, Math.max(0.4, c.dist * 0.12), 420, c.sx, c.sy), engine.lookAt(eye, c.at));
    var horizon = Math.max(-0.2, Math.min(0.62, 0.5 + (c.sy - Math.tan(tilt) / Math.tan(FOV / 2)) * 0.5 + 0.02)), low = Math.max(0.12, horizon), u = light.sun, arc = Math.sin(Math.PI * u.along), left = small ? 0.12 : Math.min(0.8, wordsEnd + 0.03), sunAt = [Math.max(left, 0.42) + (0.97 - Math.max(left, 0.42)) * u.along + (c.turn - path[0].turn) * -0.004, low + arc * (0.84 - low)];
    var ns = u.up ? [sunAt, [0.8, -1]] : [[u.along < 0.5 ? 0.97 : left, low + u.height * 0.012], [Math.max(left, 0.56) + u.along * (0.95 - Math.max(left, 0.56)), low + 0.08 + arc * (0.8 - low)]];
    if (small) { var beside = 1 - (textEnd + 76) / H; if (u.up) ns[0] = [0.1 + 0.82 * u.along, Math.min(sunAt[1], beside)]; else ns[1] = [0.1 + 0.82 * u.along, beside]; } // never behind the words
    var calmTo = 0.3 + Math.max(0, 1 - s) * Math.max(0, wordsEnd - 0.36); // the calm sky reaches as far as the words do
    reach = c.dist * Math.tan(FOV / 2) * (1 + Math.abs(c.sy)) * 1.15 + 2.2; mid = c.at[1];
    engine.draw({ light: light, view: view, eye: eye, time: clock, lamps: lamps, horizon: horizon, yaw: c.turn * 0.012, sun: ns[0], moon: ns[1], veil: small ? [2, 3, 0.9 * Math.max(0, 1 - s * 1.5)] : [calmTo, calmTo + 0.3, 0.86 * c.veil], veilCol: strip, cssHigh: H, things: parts(now, s, light, minutes) });
    if (Math.abs(at.v) > 0.0008 || Math.abs(goal - s) > 0.0008 || Math.abs(gap) > 0.4 || Math.abs(rain - sky.rain) > 0.01 || Math.abs(lookX.v) > 0.004) busy = now;
  }

  /* 6. THE LOOP, and a quieter picture if the graphics chip can't keep up -- */
  var ready = false, last = 0, odd = false, sharp = 1, slow = 0, fine = 0, typical = 16.7, warm = 0, smaller = false;
  function resize(force) {
    var w = innerWidth, h = canvas.clientHeight; if (!force && w === W && Math.abs(h - H) < 2) return;
    measure(); size();
  }
  function size() { var dpr = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.75) * sharp, most = Math.sqrt(3.2e6 / (W * H * dpr * dpr)); if (most < 1) dpr *= most; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  function tick(now) {
    if (!still.matches) requestAnimationFrame(tick); if (!ready || document.hidden) { last = now; return; }
    var gap = now - last, dt = Math.min(0.05, Math.max(0.001, gap / 1000)); 
    // nothing moving but the clouds, the fans and the dog's tail: every other frame will do
    odd = !odd; if (!still.matches && now - busy > 2500 && (odd || paused)) return;
    last = now; if (smaller) { smaller = false; size(); } /* resizing wipes the canvas, so only just before drawing */ clock += still.matches || paused ? 0 : Math.min(dt, 0.05); render(now, dt);
    if (now - busy < 2500 && gap < 200 && ++warm > 40) { if (gap > typical * 1.55) { slow++; } else fine++; if (slow + fine >= 90) { if (slow > 22 && sharp > 0.55) { sharp *= 0.84; smaller = true; warm = 0; } slow = fine = 0; } }
  }
  addEventListener("resize", function () { resize(false); wake(); }); addEventListener("scroll", wake, { passive: true });
  if ("ResizeObserver" in window) new ResizeObserver(function () { measure(); wake(); }).observe($("main"));
  if (still.addEventListener) still.addEventListener("change", function () { requestAnimationFrame(tick); });
  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); ready = false; goFlat(); });

  /* 5. CLICKS ON THE BUILDING ----------------------------------------- */
  function project(p) { var v = view, w = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15]; return [((v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12]) / w * 0.5 + 0.5) * W, (0.5 - (v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13]) / w * 0.5) * H]; }
  function inside(x, y, corners) { var q = corners.map(project), hit = false; for (var i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) hit = !hit; return hit; }
  function onPiano(x, y, z) { var m = PIANO; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
  var ROOMS = [["#skills", 0], ["#open-source", 1], ["#devdetective", 2], ["#skycast", 3], ["#learnloop", 4], ["#modelthrift", 5], ["#about", 6]];
  function under(x, y) { // what's at this point of the window
    if (!view) return null; var dog = [LIFT[0], liftY + 0.5, LIFT[1] + 0.1], c = project(dog), r = project([dog[0], dog[1] + 0.55, dog[2]]); if (Math.hypot(x - c[0], y - c[1]) < Math.max(14, Math.abs(c[1] - r[1]))) return { dog: true };
    var name = stopsOnPage[shownStop].dataset.stop, i; if (name === "hero" || name === "street") { for (i = 0; i < 7; i++) { var y0 = ROOMS[i][1] * 4; if (inside(x, y, [[-3.4, y0, 0], [3.4, y0, 0], [3.4, y0 + 3.6, 0], [-3.4, y0 + 3.6, 0]])) return { go: ROOMS[i][0] }; } }
    if (name === "music") { var K = Rooms.toy.keys; for (i = K.length - 1; i >= 0; i--) { var k = K[i], h = k.black ? 0.66 : 0.49, w = k.black ? 0.15 : 0.27, z1 = k.black ? 0.19 : 0.84; if (inside(x, y, [onPiano(k.x - w, h, -0.76), onPiano(k.x + w, h, -0.76), onPiano(k.x + w, h, z1), onPiano(k.x - w, h, z1)])) return { key: k }; } }
    var room = { thrift: 5, learn: 4, sky: 3, detective: 2 }[name]; if (room) { var a = engine.look[room].at; if (inside(x, y, [[a[0] - 0.75, a[1] - 0.55, a[2]], [a[0] + 0.75, a[1] - 0.55, a[2]], [a[0] + 0.75, a[1] + 0.55, a[2]], [a[0] - 0.75, a[1] + 0.55, a[2]]])) return { closer: shownStop + 1 }; }
    return null;
  }
  canvas.addEventListener("click", function (e) {
    var u = under(e.clientX, e.clientY); if (!u) return; var way = still.matches ? "auto" : "smooth";
    if (u.dog && !hop.y) { hop.v = 2.3; wake(); } else if (u.go) $(u.go).scrollIntoView({ behavior: way }); else if (u.key) Rooms.press(u.key); else if (u.closer) scrollTo({ top: tops[u.closer], behavior: way });
  });
  var fine2 = matchMedia("(hover: hover) and (pointer: fine)");
  addEventListener("pointermove", function (e) { if (!fine2.matches) return; mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; mouse.px = e.clientX; mouse.py = e.clientY; mouse.on = e.target === canvas; if (ready) { var u = mouse.on && under(mouse.px, mouse.py); canvas.style.cursor = u ? "pointer" : ""; } }, { passive: true });

  /* Links land on the stop itself, so the room is centred when you get there */
  all('a[href^="#"]').forEach(function (a) { a.addEventListener("click", function (e) {
    if (a.hash === "#main") return; var t = $(a.hash === "#work" ? "#modelthrift" : a.hash); if (!t) return; var stop = t.matches("[data-stop]") ? t : t.querySelector("[data-stop]"), i = stopsOnPage.indexOf(stop); if (i < 0) return;
    e.preventDefault(); history.pushState(null, "", a.hash); scrollTo({ top: tops[i], behavior: still.matches ? "auto" : "smooth" }); var h = stop.querySelector("h1, h2"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); h.style.outline = "none"; }
  }); });

  /* ---- start: the light first, then the pictures as they arrive ------- */
  /* Unpacked away from the main thread where the browser can, so nothing stutters */
  function tag(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }
  function load(src) {
    if (!window.createImageBitmap || !window.fetch) return tag(src);
    return fetch(src).then(function (r) { if (!r.ok) throw new Error(src); return r.blob(); }).then(function (b) { return createImageBitmap(b, { colorSpaceConversion: "none", premultiplyAlpha: "none" }); }).catch(function () { return tag(src); });
  }
  resize(true); at.x = place(scrollY); if (at.x > 0.2) opening.x = 0; liftY = mixStops(at.x).lift; minutes = wanted();
  Promise.all([load("img/light.webp"), Rooms.paint(engine)]).then(function (got) {
    engine.setLight(got[0]); ready = live = true; root.classList.add("live"); shownStop = -1; last = performance.now(); busy = last; requestAnimationFrame(tick); requestAnimationFrame(function () { canvas.classList.add("is-ready"); });
    // one picture at a time, so uploading them never holds up a frame
    return ["learnloop-home", "learnloop-signup", "modelthrift-report", "modelthrift-phone", "skycast", "skycast-phone", "devdetective"].reduce(function (p, n) { return p.then(function () { return load("img/" + n + ".webp").then(function (i) { engine.picture(n, i); if (i.close) i.close(); wake(); }, function () {}); }); }, Promise.resolve());
  }, function () { goFlat(); });

  window.Tour = { at: at, tops: function () { return tops; }, hold: function (m, rain) { held = m; if (rain != null) forced = rain; nearest(); minutes = m; }, sharp: function () { return sharp; } }; // handy when testing
  }
})();
