/* =================================================================
   ROOMS: the pictures on the walls, and one working toy per room.
   In the project rooms, every toy is something that really happened.

   Rooms.start(engine) paints the pictures and wires the buttons.
   Rooms.things is read by tour.js each frame to place moving parts.
   ================================================================= */
var Rooms = (function () {
  "use strict";
  var $ = function (s, el) { return (el || document).querySelector(s); }, all = function (s, el) { return [].slice.call((el || document).querySelectorAll(s)); };
  var engine = null, FONT = '"Anek Latin", "Segoe UI", sans-serif';
  var toy = { bills: [], keys: [], labelled: false, cricket: { arrive: 1.6, bowled: 0, swung: 0, runs: 0, done: false, total: 0, balls: 0 }, wake: function () {} }; // what tour.js needs to know

  function sheet(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; var g = c.getContext("2d"); g.textBaseline = "alphabetic"; return g; }
  function show(name, g) { if (engine) { engine.picture(name, g.canvas); toy.wake(); } }
  function say(box, text) { $(".toy__say", box).textContent = text; }
  var dice = 3; function rnd() { dice = (dice * 16807) % 2147483647; return dice / 2147483647; }

  /* ---- fourth floor: the chalkboard ------------------------------- */
  var LINES = ["{", '  "firstName": "Asha",', '  "email": "asha@example.com",', '  "password": "$2b$10$Xk\u2026",', '  "token": "8f41c\u2026",', '  "accountType": "Student"', "}"];
  var board, plugged = false;
  function drawBoard(wipe) { // wipe runs 0 to 1 as the duster crosses the two leaked lines
    var g = board = board || sheet(1200, 632), W = 1200, H = 632; dice = 3;
    g.fillStyle = "#2c5a49"; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 60; i++) { g.fillStyle = "rgba(235,245,235," + (0.008 + rnd() * 0.02) + ")"; g.beginPath(); g.ellipse(rnd() * W, rnd() * H, 60 + rnd() * 190, 14 + rnd() * 36, rnd() - 0.5, 0, 7); g.fill(); }
    g.font = "500 34px " + FONT; g.fillStyle = "rgba(242,200,75,0.95)"; g.fillText("What signup sends back", 56, 66); g.strokeStyle = "rgba(242,200,75,0.8)"; g.lineWidth = 3; g.beginPath(); g.moveTo(56, 82); g.lineTo(392, 80); g.stroke();
    g.font = "500 52px " + FONT;
    LINES.forEach(function (t, i) {
      var leak = i === 3 || i === 4, y = 146 + i * 70; if (leak && wipe >= 1) return;
      g.save(); if (leak && wipe > 0) { g.beginPath(); g.rect(60 + wipe * 900, y - 60, 1200, 80); g.clip(); }
      g.fillStyle = leak ? "#ffb3a7" : "rgba(247,250,244,0.94)"; g.fillText(t.trim(), t[0] === " " ? 116 : 56, y);
      if (leak) { g.strokeStyle = "#ffb3a7"; g.lineWidth = 4; g.beginPath(); g.moveTo(112, y + 12); g.quadraticCurveTo(330, y + 18, 560, y + 9); g.stroke(); }
      g.restore();
    });
    if (wipe > 0) { g.fillStyle = "rgba(235,245,235,0.07)"; g.fillRect(90, 296, wipe * 720, 150); }
    if (wipe >= 1) { g.font = "500 44px " + FONT; g.fillStyle = "rgba(190,240,190,0.95)"; g.fillText("the hash and the token stay on the server", 116, 390); }
    // chalk is never quite solid
    g.globalCompositeOperation = "destination-over"; g.globalCompositeOperation = "source-over"; for (i = 0; i < 2600; i++) { g.fillStyle = "rgba(44,90,73," + rnd() * 0.5 + ")"; g.fillRect(rnd() * W, rnd() * H, 2, 2); }
    show("board", g);
  }
  function chalkboard(box) {
    var button = $("button", box);
    button.addEventListener("click", function () {
      plugged = !plugged; button.textContent = plugged ? "Break it again" : "Plug the leak";
      say(box, plugged ? "Now the User model deletes them whenever it turns into JSON, so they never leave the server. No route has to remember to." : "In the course project it grew from, signup sent the whole user back, password hash and all. It's on the chalkboard.");
      if (!plugged || matchMedia("(prefers-reduced-motion: reduce)").matches) return drawBoard(plugged ? 1 : 0);
      var t0 = performance.now(), last = -1; (function step(now) { var t = Math.min(1, (now - t0) / 700); if (t - last > 0.07 || t === 1) { last = t; drawBoard(t); } if (t < 1 && plugged) requestAnimationFrame(step); })(t0);
    });
  }

  /* ---- fifth floor: the bill printer ------------------------------- */
  var TOTALS = ["$2,182", "$2,475", "$847"], printed = 0; // the three real answers
  function drawBill(slot, total, note, good) {
    var g = sheet(384, 650), y = 650; g.fillStyle = "#fffdf6"; g.fillRect(0, 0, 384, y); g.fillStyle = "#1d2426"; g.textAlign = "center";
    g.font = "640 44px " + FONT; g.fillText("ModelThrift", 192, 74); g.font = "500 28px " + FONT; g.fillText(note, 192, 118);
    g.setLineDash([8, 8]); g.strokeStyle = "#1d2426"; g.lineWidth = 2; [146, 334].forEach(function (v) { g.beginPath(); g.moveTo(28, v); g.lineTo(356, v); g.stroke(); });
    g.font = "500 30px " + FONT; g.fillText("Monthly", 192, 200); g.font = "700 88px " + FONT; g.fillStyle = good ? "#14603c" : "#b3261e"; g.fillText(total, 192, 290, 340);
    g.fillStyle = "#1d2426"; for (var i = 0, x = 60; x < 320; i++) { var w = 2 + (i * 7 % 5) * 1.6; g.fillRect(x, 372, w, 70); x += w + 3 + (i * 3 % 4); }
    show("bill" + slot, g);
  }
  function printer(box) {
    var print = $("[data-print]", box), fix = $("[data-fix]", box), good = 0;
    function out(total, note, ok) {
      var slot = printed % 3; printed++; drawBill(slot, total, note, ok);
      toy.bills = toy.bills.filter(function (b) { return b.slot !== slot; }); toy.bills.unshift({ slot: slot, born: performance.now(), tilt: ((printed * 37) % 11 - 5) * 1.4 }); toy.wake();
    }
    print.addEventListener("click", function () {
      if (fix.getAttribute("aria-pressed") === "true") { good = good % 8 + 1; out("Same bill", "Same words, try " + good + " of 8", true); }
      else { var n = printed % 3; out(TOTALS[n], "Same words, try " + (n + 1), false); say(box, "Same words. This time it says " + TOTALS[n] + " a month."); }
    });
    fix.addEventListener("click", function () {
      var on = fix.getAttribute("aria-pressed") !== "true"; fix.setAttribute("aria-pressed", on); fix.textContent = on ? "Fixed" : "Fix the bill"; printed = 0; good = 0;
      say(box, on ? "I gave the prompt a typical size for each kind of work and moved the token sums into code. After that, the same text gave the same numbers 8 times out of 8." : "I described the same workload three times and got three different bills. Print them.");
      print.click();
    });
    out(TOTALS[0], "Same words, try 1", false); toy.bills[0].born = -1e4;
  }

  /* ---- third floor: other cities' skies ------------------------------ */
  var skies = {};
  function cities(box) {
    all("[data-city]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.getAttribute("aria-pressed") === "true") { Rooms.city(null); say(box, "Back to Bengaluru."); return mark(null); }
        var at = b.dataset.city.split(","), name = b.textContent; mark(b); say(box, "Asking Open-Meteo about " + name + ".");
        (skies[name] = skies[name] || weather(at[0], at[1], "auto")).then(function (w) {
          if (b.getAttribute("aria-pressed") !== "true") return; // they've moved on
          Rooms.city({ minutes: w.minutes(), cover: w.cover, rain: w.rain, sunrise: w.sunrise, sunset: w.sunset });
          say(box, name + ", " + clock(w.minutes()) + ". It's " + w.text + " there right now.");
        }, function () { delete skies[name]; mark(null); say(box, "Open-Meteo didn't answer. Try again in a moment."); });
      });
    });
    function mark(on) { all("[data-city]", box).forEach(function (b) { b.setAttribute("aria-pressed", String(b === on)); }); }
    Rooms.leaveCity = function () { mark(null); say(box, "Pick a city and look out of the window. Its real weather and local time come here."); };
  }
  function clock(m) { m = ((Math.round(m) % 1440) + 1440) % 1440; var h = Math.floor(m / 60), q = m % 60; return (h % 12 || 12) + ":" + (q < 10 ? "0" : "") + q + (h < 12 ? " am" : " pm"); }
  function words(c) { return c === 0 ? "clear" : c <= 2 ? "partly cloudy" : c === 3 ? "cloudy" : c <= 48 ? "misty" : c <= 57 ? "drizzling" : c <= 67 || (c >= 80 && c <= 82) ? "raining" : c <= 77 || c === 85 || c === 86 ? "snowing" : "stormy"; }
  function weather(lat, lon, zone) {
    function mins(iso) { return +iso.slice(11, 13) * 60 + +iso.slice(14, 16); }
    return fetch("https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon + "&current=temperature_2m,weather_code,cloud_cover&daily=sunrise,sunset&timezone=" + encodeURIComponent(zone) + "&forecast_days=1")
      .then(function (r) { if (!r.ok) throw new Error("weather " + r.status); return r.json(); })
      .then(function (d) { var c = d.current.weather_code, wet = words(c); return { cover: 0.12 + d.current.cloud_cover / 100 * 0.85, rain: wet === "raining" || wet === "stormy" ? 1 : wet === "drizzling" ? 0.6 : 0, text: Math.round(d.current.temperature_2m) + "\u00b0 and " + wet, sunrise: mins(d.daily.sunrise[0]), sunset: mins(d.daily.sunset[0]), minutes: function () { var n = new Date(); return (n.getUTCHours() * 60 + n.getUTCMinutes() + d.utc_offset_seconds / 60 + 2880) % 1440; } }; });
  }

  /* ---- second floor: the cork board ---------------------------------- */
  function drawCork(person, face) {
    var g = sheet(1240, 637), W = 1240, H = 637, i; dice = 9; g.fillStyle = "#c08a55"; g.fillRect(0, 0, W, H);
    for (i = 0; i < 5200; i++) { g.fillStyle = rnd() > 0.5 ? "rgba(90,54,24,0.28)" : "rgba(240,200,150,0.26)"; g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 4, 2 + rnd() * 3); }
    function card(x, y, w, h, turn, color, fn) { g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(turn); g.shadowColor = "rgba(40,20,5,0.45)"; g.shadowBlur = 14; g.shadowOffsetY = 6; g.fillStyle = color; g.fillRect(-w / 2, -h / 2, w, h); g.shadowColor = "transparent"; g.translate(-w / 2, -h / 2); fn(w, h); g.restore(); }
    function lines(x, y, w, n) { g.fillStyle = "rgba(60,50,40,0.35)"; for (var j = 0; j < n; j++) g.fillRect(x, y + j * 18, w * (0.65 + rnd() * 0.35), 5); }
    // the suspects round the edges
    card(48, 44, 190, 150, -0.06, "#fbf6e8", function (w) { g.fillStyle = "#7fa6b5"; g.fillRect(14, 14, w - 28, 88); g.fillStyle = "#4f7a6a"; g.beginPath(); g.moveTo(14, 102); g.lineTo(70, 50); g.lineTo(108, 84); g.lineTo(136, 62); g.lineTo(w - 14, 102); g.fill(); lines(16, 116, 130, 1); });
    card(66, 262, 170, 130, 0.05, "#ffe58a", function () { lines(20, 28, 130, 5); }); card(44, 446, 210, 140, -0.03, "#fbf6e8", function (w) { lines(18, 24, w - 40, 6); });
    card(1006, 50, 176, 176, 0.07, "#fbf6e8", function (w) { g.fillStyle = "#3b4a52"; g.fillRect(14, 14, w - 28, 116); g.fillStyle = "#e8b04a"; for (var j = 0; j < 14; j++) g.fillRect(26 + (j % 5) * 26, 30 + Math.floor(j / 5) * 30, 12, 14); lines(16, 146, 120, 1); });
    card(1000, 300, 190, 120, -0.05, "#f7b7a8", function () { lines(20, 26, 145, 5); }); card(1010, 474, 176, 118, 0.04, "#fbf6e8", function () { lines(18, 24, 135, 4); });
    var hub = [620, 92], pins = [[143, 58], [152, 276], [150, 460], [1092, 64], [1096, 314], [1098, 486]];
    g.strokeStyle = "#c62a20"; g.lineWidth = 4; pins.forEach(function (p) { g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo((p[0] + hub[0]) / 2, (p[1] + hub[1]) / 2 + 34, hub[0], hub[1]); g.stroke(); });
    card(312, 78, 616, 486, 0.012, "#fffdf6", function (w, h) {
      g.save(); g.beginPath(); g.rect(34, 40, 190, 190); g.clip(); if (face) g.drawImage(face, 34, 40, 190, 190); else { g.fillStyle = "#b9c6c4"; g.fillRect(34, 40, 190, 190); g.fillStyle = "#5e706d"; g.beginPath(); g.arc(129, 112, 40, 0, 7); g.arc(129, 236, 76, 0, 7); g.fill(); } g.restore();
      g.fillStyle = "#23201c"; g.font = "640 54px " + FONT; g.fillText(person.name, 252, 92, w - 280); g.font = "500 36px " + FONT; g.fillStyle = "#8a3024"; g.fillText("@" + person.login, 252, 140, w - 280);
      g.fillStyle = "#23201c"; g.font = "500 30px " + FONT; g.fillText(person.since, 252, 190, w - 280);
      g.strokeStyle = "rgba(60,50,40,0.4)"; g.lineWidth = 2; g.beginPath(); g.moveTo(34, 262); g.lineTo(w - 34, 262); g.stroke();
      person.facts.forEach(function (f, i) { g.font = "700 64px " + FONT; g.fillText(f[0], 34 + i * 192, 340, 176); g.font = "500 30px " + FONT; g.fillText(f[1], 34 + i * 192, 380, 176); });
      g.font = "500 30px " + FONT; g.fillText(person.note, 34, 440, w - 68);
    });
    [hub].concat(pins).forEach(function (p) { g.fillStyle = "rgba(40,20,5,0.4)"; g.beginPath(); g.arc(p[0] + 3, p[1] + 5, 12, 0, 7); g.fill(); g.fillStyle = "#d8362a"; g.beginPath(); g.arc(p[0], p[1], 12, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,0.6)"; g.beginPath(); g.arc(p[0] - 4, p[1] - 4, 3.5, 0, 7); g.fill(); });
    show("cork", g);
  }
  var EMPTY = { name: "Who is it?", login: "username", since: "Case still open", facts: [["?", "repos"], ["?", "followers"], ["?", "following"]], note: "Type a name to pin someone up here" };
  function short(n) { return n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e4 ? Math.round(n / 1e3) + "k" : n.toLocaleString("en-IN"); }
  function cork(form) {
    var input = $("input", form), ticket = 0;
    form.addEventListener("submit", function (e) {
      e.preventDefault(); var who = (input.value.trim() || "octocat").replace(/^@/, ""), mine = ++ticket;
      if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(who)) return say(form, "That isn't a GitHub username. They use letters, numbers and dashes.");
      say(form, "Looking for " + who + ".");
      fetch("https://api.github.com/users/" + encodeURIComponent(who)).then(function (r) {
        if (r.status === 404) throw new Error("Nobody on GitHub is called " + who + ". Check the spelling?"); if (r.status === 403 || r.status === 429) throw new Error("GitHub allows 60 lookups an hour, and they're used up. Try again later."); if (!r.ok) throw new Error("GitHub had a problem. Try again in a moment."); return r.json();
      }).then(function (u) {
        if (mine !== ticket) return; var person = { name: u.name || u.login, login: u.login, since: "On GitHub since " + u.created_at.slice(0, 4), facts: [[short(u.public_repos), "repos"], [short(u.followers), "followers"], [short(u.following), "following"]], note: u.location ? "Last seen in " + u.location : "Whereabouts unknown" };
        drawCork(person); say(form, "Found. " + person.name + " is on the board: " + person.facts[0][0] + " public repos, " + person.facts[1][0] + " followers.");
        var face = new Image(); face.crossOrigin = "anonymous"; face.onload = function () { if (mine === ticket) drawCork(person, face); }; face.src = u.avatar_url + (u.avatar_url.indexOf("?") < 0 ? "?" : "&") + "s=240";
      }).catch(function (err) { if (mine === ticket) say(form, err instanceof TypeError ? "Couldn't reach GitHub. Check your connection?" : err.message); });
    });
  }

  /* ---- first floor: the piano ------------------------------------------ */
  var WHITE = [["A", 60], ["S", 62], ["D", 64], ["F", 65], ["G", 67], ["H", 69], ["J", 71], ["K", 72]], BLACK = [["W", 61, 1], ["E", 63, 2], ["T", 66, 4], ["Y", 68, 5], ["U", 70, 6]], audio;
  WHITE.forEach(function (w, i) { toy.keys.push({ letter: w[0], midi: w[1], x: -1.96 + i * 0.56, down: 0, i: i }); });
  BLACK.forEach(function (b, i) { toy.keys.push({ letter: b[0], midi: b[1], x: -2.24 + b[2] * 0.56, black: true, down: 0, i: 8 + i }); });
  function letters() {
    var g = sheet(1632, 96); g.textAlign = "center"; g.fillStyle = "#fffaf0"; g.fillRect(0, 0, 768, 96); g.fillStyle = "#2a2430"; g.fillRect(768, 0, 900, 96); g.font = "700 76px " + FONT;
    toy.keys.forEach(function (k, i) { if (!k.black && k.midi >= 69 && !toy.labelled) return; g.fillStyle = k.black ? "#fffaf0" : k.midi >= 69 ? "#b3261e" : "#2a2430"; g.fillText(k.letter, i * 96 + 48, 74); }); show("letters", g);
  }
  function tone(midi) {
    var Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return; audio = audio || new Ctx(); if (audio.state === "suspended") audio.resume();
    var now = audio.currentTime + 0.005, gain = audio.createGain(); gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(0.2, now + 0.008); gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2); gain.connect(audio.destination);
    [[1, "triangle", 1], [2, "sine", 0.35], [3, "sine", 0.12]].forEach(function (p) { var o = audio.createOscillator(), l = audio.createGain(); o.type = p[1]; o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12) * p[0]; l.gain.value = p[2]; o.connect(l); l.connect(gain); o.start(now); o.stop(now + 1.25); });
  }
  function press(k) { tone(k.midi); k.until = performance.now() + 170; toy.wake(); }
  function piano(box) {
    var label = $("[data-label]", box), near = false;
    label.addEventListener("click", function () { toy.labelled = !toy.labelled; label.setAttribute("aria-pressed", toy.labelled); label.textContent = toy.labelled ? "Labelled" : "Label the keys"; letters(); say(box, toy.labelled ? "They're H, J and K. The black keys already showed theirs, so I made the white ones do the same and added a test." : "The last three white keys had no letter. Click the piano, or type A to K to play it."); });
    $("[data-scale]", box).addEventListener("click", function () { WHITE.forEach(function (_, i) { setTimeout(function () { press(toy.keys[i]); }, i * 210); }); });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { near = e[0].isIntersecting; }, { threshold: 0.35 }).observe($("#open-source"));
    addEventListener("keydown", function (e) { if (!near || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; var k = toy.keys.filter(function (k) { return k.letter === e.key.toUpperCase(); })[0]; if (k) press(k); });
  }

  /* ---- ground floor: hand-painted signs --------------------------------- */
  function signs() {
    var g = sheet(6 * 300, 250); g.textAlign = "center";
    [["AI", "#b3261e", "#ffe9a8"], ["Frontend", "#0f4f8a", "#ffffff"], ["Backend", "#f5bd2c", "#7c1512"], ["Database", "#14603c", "#fff2b8"], ["Languages", "#fdf6e3", "#0f4f8a"], ["Tools", "#d9541e", "#fff6dc"]].forEach(function (s, i) {
      g.fillStyle = s[1]; g.fillRect(i * 300, 0, 300, 250); g.strokeStyle = s[2]; g.lineWidth = 6; g.strokeRect(i * 300 + 14, 14, 272, 222); g.fillStyle = s[2]; g.font = "760 " + (s[0].length < 3 ? 130 : s[0].length < 6 ? 92 : 66) + "px " + FONT; g.fillText(s[0], i * 300 + 150, s[0].length < 3 ? 172 : s[0].length < 6 ? 156 : 148, 244);
    }); show("signs", g);
  }

  /* ---- the roof: Devang's room, and a game of cricket --------------- */
  function drawRoom() {
    var g = sheet(1168, 224); g.fillStyle = "#c8432f"; g.fillRect(0, 0, 1168, 224); g.strokeStyle = "#f2c84b"; g.lineWidth = 8; g.strokeRect(14, 14, 1140, 196); // the name board
    g.textAlign = "left"; g.font = "740 138px " + FONT; g.fillStyle = "#6b1d14"; g.fillText("Devang Sharma", 54, 166, 760); g.fillStyle = "#fff6df"; g.fillText("Devang Sharma", 46, 158, 760);
    g.textAlign = "right"; g.font = '600 74px "Nirmala UI", "Noto Sans Devanagari", "Kohinoor Devanagari", sans-serif'; g.fillStyle = "#f2c84b"; g.fillText("\u0926\u0947\u0935\u093e\u0902\u0917", 1112, 142, 290); show("name", g);

    g = sheet(1140, 516); g.fillStyle = "#6fbfb6"; g.fillRect(0, 0, 1140, 516); // three posters
    function poster(x, bg, draw) { g.save(); g.translate(x, 0); g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(8, 10, 350, 506); g.fillStyle = "#fbf3df"; g.fillRect(0, 0, 350, 506); g.beginPath(); g.rect(16, 16, 318, 474); g.clip(); g.fillStyle = bg; g.fillRect(16, 16, 318, 474); draw(); g.restore(); }
    function round(x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    poster(0, "#f6b26b", function () { // home: Agra across the river
      round(175, 190, 92, "#fbe3a6"); g.fillStyle = "#fff8ec"; g.fillRect(105, 236, 140, 84); g.fillRect(34, 316, 282, 16); g.beginPath(); g.moveTo(140, 238); g.bezierCurveTo(108, 196, 150, 160, 175, 128); g.bezierCurveTo(200, 160, 242, 196, 210, 238); g.fill(); [46, 292].forEach(function (x) { g.fillRect(x, 170, 12, 150); round(x + 6, 168, 10, "#fff8ec"); }); [118, 232].forEach(function (x) { round(x, 232, 17, "#fff8ec"); });
      g.fillStyle = "#c9854a"; g.beginPath(); g.moveTo(152, 320); g.lineTo(152, 274); g.quadraticCurveTo(175, 244, 198, 274); g.lineTo(198, 320); g.fill(); g.fillStyle = "#3f8f9a"; g.fillRect(16, 332, 318, 160); g.fillStyle = "rgba(255,248,236,0.4)"; for (var i = 0; i < 6; i++) g.fillRect(60 + i * 14, 350 + i * 13, 230 - i * 28, 5); g.fillStyle = "#fff8ec"; g.textAlign = "center"; g.font = "700 62px " + FONT; g.fillText("Agra", 175, 468); });
    poster(395, "#24386b", function () { // a night train under a big moon
      round(236, 130, 66, "#ffe9b8"); for (var i = 0; i < 40; i++) { g.fillStyle = "rgba(255,255,255," + rnd() + ")"; g.fillRect(16 + rnd() * 318, 16 + rnd() * 300, 3, 3); } g.fillStyle = "#3b5596"; g.beginPath(); g.moveTo(16, 330); g.lineTo(110, 200); g.lineTo(190, 300); g.lineTo(262, 226); g.lineTo(334, 320); g.lineTo(334, 400); g.lineTo(16, 400); g.fill(); g.fillStyle = "#162447"; g.fillRect(16, 384, 318, 120);
      g.fillStyle = "#e2553d"; g.fillRect(40, 336, 130, 50); g.fillRect(178, 336, 156, 50); g.fillStyle = "#ffe08a"; for (i = 0; i < 9; i++) if (i !== 4) g.fillRect(52 + i * 32, 346, 20, 18); g.fillStyle = "rgba(255,224,138,0.35)"; for (i = 0; i < 9; i++) if (i !== 4) g.fillRect(52 + i * 32, 402, 20, 50); });
    poster(790, "#2f7d5b", function () { // match day
      g.strokeStyle = "rgba(255,255,255,0.55)"; g.lineWidth = 6; g.beginPath(); g.arc(175, 300, 104, 0, 7); g.moveTo(16, 300); g.lineTo(334, 300); g.stroke(); g.strokeStyle = "#fbf3df"; g.lineWidth = 10; [0, 1, 2].forEach(function (i) { g.beginPath(); g.moveTo(40 + i * 20, 470 - i * 26); g.lineTo(120 + i * 20, 382 - i * 26); g.stroke(); }); g.save(); g.translate(208, 268); g.rotate(-0.6); round(0, 0, 76, "#c9302a"); g.strokeStyle = "#fbf3df"; g.lineWidth = 5; [-9, 9].forEach(function (y) { g.beginPath(); g.moveTo(-74, y); g.lineTo(74, y); g.stroke(); }); g.restore(); g.fillStyle = "#fbf3df"; g.textAlign = "center"; g.font = "760 76px " + FONT; g.fillText("Howzat", 175, 108); });
    show("posters", g);

    g = sheet(320, 184); g.fillStyle = "#6db7ee"; g.fillRect(0, 0, 320, 184); function px(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x * 8, y * 8, w * 8, h * 8); } // paused game on the telly: the dog, a gap, a flag
    px(4, 3, 5, 1, "#fff"); px(5, 2, 3, 1, "#fff"); px(24, 4, 6, 1, "#fff"); px(0, 18, 17, 5, "#8a5a32"); px(0, 17, 17, 1, "#4fae4a"); px(22, 18, 18, 5, "#8a5a32"); px(22, 17, 18, 1, "#4fae4a"); px(13, 9, 4, 1, "#d8553a"); px(14, 7, 1, 1, "#f2c84b"); px(16, 7, 1, 1, "#f2c84b"); px(35, 8, 1, 9, "#fff"); px(31, 8, 4, 3, "#d8553a");
    px(8, 14, 5, 2, "#d39a5b"); px(12, 12, 3, 2, "#d39a5b"); px(12, 11, 1, 1, "#d39a5b"); px(14, 11, 1, 1, "#d39a5b"); px(14, 12.4, 0.6, 0.6, "#1d1a1a"); px(7, 12, 1, 2, "#d39a5b"); px(8, 16, 1, 1, "#fbf1df"); px(12, 16, 1, 1, "#fbf1df"); show("tv", g);

    g = sheet(360, 224); g.fillStyle = "#141a2a"; g.fillRect(0, 0, 360, 224); [[0, 90, "#e58ac0"], [1, 150, "#7fd1c0"], [1, 200, "#f2c84b"], [2, 120, "#dfe6f2"], [2, 176, "#7fd1c0"], [1, 60, "#e58ac0"], [0, 40, "#dfe6f2"]].forEach(function (l, i) { g.fillStyle = l[2]; g.fillRect(24 + l[0] * 26, 26 + i * 25, l[1], 11); }); show("laptop", g);
  }
  var RUNS = { 6: "Six. That one's on the next roof.", 4: "Four, all the way to the wall.", 1: "Got a bit of bat on it. One run." };
  function cricket(box) {
    var button = $("button", box), C = toy.cricket;
    function tally() { return " " + C.total + (C.total === 1 ? " run" : " runs") + " off " + C.balls + (C.balls === 1 ? " ball." : " balls."); }
    function over(text) { C.balls++; button.textContent = "Bowl again"; say(box, text + tally()); }
    Rooms.miss = function () { C.done = true; over("Bowled."); };
    button.addEventListener("click", function () {
      var now = performance.now(), age = (now - C.bowled) / 1000;
      if (C.bowled && !C.done && !C.runs && age < C.arrive) { // a swing: how close to the right moment was it?
        if (C.swung) return; C.swung = now; var off = Math.abs(age - C.arrive * 0.88), runs = off < 0.09 ? 6 : off < 0.18 ? 4 : off < 0.3 ? 1 : 0; if (runs) { C.runs = runs; C.total += runs; over(RUNS[runs]); }
      } else { C.bowled = now; C.swung = 0; C.runs = 0; C.done = false; button.textContent = "Hit"; }
      toy.wake();
    });
  }

  function start(e) {
    engine = e; cricket($('[data-toy="cricket"]')); chalkboard($('[data-toy="board"]')); cities($('[data-toy="cities"]')); cork($('[data-toy="cork"]')); piano($('[data-toy="piano"]')); printer($('[data-toy="bills"]'));
    function paint() { drawBoard(plugged ? 1 : 0); drawCork(EMPTY); letters(); signs(); drawRoom(); }
    paint(); drawBill(1, TOTALS[1], "Same words, try 2"); drawBill(2, TOTALS[2], "Same words, try 3");
    if (document.fonts && document.fonts.load) Promise.all(["500", "640", "760"].map(function (w) { return document.fonts.load(w + ' 40px "Anek Latin"'); })).then(function () { paint(); drawBill(0, TOTALS[0], "Same words, try 1"); });
  }
  return { start: start, toy: toy, press: press, weather: weather, clock: clock, city: function () {}, leaveCity: function () {}, miss: function () {} };
})();
