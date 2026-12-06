/* Interaktive Elemente für Kurslektionen (Animationen und Simulationen).
   In einer Lektion: "figs": [{ "after": <Absatz>, "w": "<name>", "cap": "<Bildunterschrift>" }].
   Vorhanden: coin, birthday, tree2, dice, bayes, monty, galton, normal, pi, ecublock, ecustate, crank, dtc, uds, iumpr, sae, lambda, pipe, slo, wurf, pendel, welle, ohm, brechung, lichtuhr, zwilling, gps, photo, spalt, tunnel, canary, mind, serie, zgs, ki95, phack, overfit, embed, gd, neuron, attn, temp, thresh, compute.
   Alles läuft lokal im Browser, ohne externe Bibliotheken. Bedienung über data-act / data-input (CSP-tauglich). */
(function () {
  "use strict";
  var WF = window.WF, ui = WF.ui, H = ui.H, U = WF.util, esc = U.esc;
  var KW = WF.kw = {}, ST = {};
  var css = getComputedStyle(document.documentElement);
  function col(n, f) { return (css.getPropertyValue(n) || f).trim() || f; }
  function fmt(x, d) { return (Math.round(x * Math.pow(10, d || 0)) / Math.pow(10, d || 0)).toLocaleString("de-DE"); }
  function pct(x, d) { return fmt(x * 100, d === undefined ? 1 : d) + " %"; }
  function el(id) { return document.getElementById(id); }
  function b(act, label, id, primary) { return '<button class="btn kwb' + (primary ? " primary" : "") + '" data-act="' + act + '" data-id="' + id + '">' + label + "</button>"; }
  function range(id, inp, min, max, step, val, label) {
    return '<label class="kwr"><span>' + label + ' <b id="' + id + "-" + inp + 'v"></b></span><input type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" data-input="' + inp + '" data-id="' + id + '"></label>';
  }
  var n = 0;
  /* HTML-Platzhalter in der Lektion */
  KW.html = function (f) { var id = "kw" + (++n); return '<figure class="fig kwfig"><div class="kw" id="' + id + '" data-w="' + esc(f.w) + '"></div>' + (f.cap ? "<figcaption>" + esc(f.cap) + "</figcaption>" : "") + "</figure>"; };
  /* Nach dem Anzeigen: alle Platzhalter füllen */
  KW.mount = function () {
    [].forEach.call(document.querySelectorAll(".kw[data-w]"), function (e) { if (W[e.dataset.w]) W[e.dataset.w](e.id); });
    /* Safari gibt SVGs mit height:auto sonst teils keine Höhe: Seitenverhältnis aus der viewBox fest setzen */
    [].forEach.call(document.querySelectorAll(".kw svg.kwsvg[viewBox]"), function (g) { var v = g.getAttribute("viewBox").split(/\s+/); g.style.aspectRatio = v[2] + " / " + v[3]; });
  };
  var W = {};

  /* ---------- Münzwurf: Gesetz der großen Zahlen ---------- */
  W.coin = function (id) {
    ST[id] = { n: 0, k: 0, hist: [] };
    el(id).innerHTML = '<div class="kwstat" id="' + id + '-s"></div><svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 140"></svg>' +
      '<div class="kwrow">' + b("kwcoin", "+10", id) + b("kwcoin100", "+100", id) + b("kwcoin1k", "+1.000", id, true) + b("kwcoinr", "Neu", id) + "</div>";
    drawCoin(id);
  };
  function flip(id, m) { var s = ST[id]; for (var i = 0; i < m; i++) { s.n++; if (Math.random() < 0.5) s.k++; if (s.n <= 50 || s.n % Math.ceil(s.n / 200) === 0) s.hist.push([s.n, s.k / s.n]); } drawCoin(id); }
  function drawCoin(id) {
    var s = ST[id], g = el(id + "-g"); if (!g) return;
    el(id + "-s").innerHTML = s.n ? "<b>" + fmt(s.n) + "</b> Würfe · Kopf <b>" + fmt(s.k) + "</b> · Anteil <b>" + pct(s.k / s.n) + "</b>" : "Noch keine Würfe. Starte unten.";
    var maxN = Math.max(10, s.n), lx = function (x) { return 10 + Math.log(x) / Math.log(maxN) * 285; }, ly = function (y) { return 130 - y * 120; };
    var h = '<line x1="10" x2="295" y1="' + ly(0.5) + '" y2="' + ly(0.5) + '" class="kwref"/><text x="296" y="' + (ly(0.5) - 3) + '" class="kwt" text-anchor="end">50 %</text>';
    if (s.hist.length > 1) h += '<polyline class="kwline" points="' + s.hist.map(function (p) { return lx(p[0]).toFixed(1) + "," + ly(p[1]).toFixed(1); }).join(" ") + '"/>';
    h += '<text x="10" y="138" class="kwt">1</text><text x="295" y="138" class="kwt" text-anchor="end">' + fmt(maxN) + " Würfe (log)</text>";
    g.innerHTML = h;
  }
  H.kwcoin = function (d) { flip(d.id, 10); };
  H.kwcoin100 = function (d) { flip(d.id, 100); };
  H.kwcoin1k = function (d) { flip(d.id, 1000); };
  H.kwcoinr = function (d) { ST[d.id] = { n: 0, k: 0, hist: [] }; drawCoin(d.id); };

  /* ---------- Geburtstagsparadoxon ---------- */
  function bday(k) { var p = 1; for (var i = 0; i < k; i++) p *= (365 - i) / 365; return 1 - p; }
  W.birthday = function (id) {
    el(id).innerHTML = '<div class="kwbig" id="' + id + '-p"></div>' + range(id, "kwbday", 2, 80, 1, 23, "Personen:") + '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 120"></svg>';
    H.kwbday(el(id).querySelector("input"));
  };
  H.kwbday = function (inp) {
    var id = inp.dataset.id, k = +inp.value, p = bday(k);
    el(id + "-kwbdayv").textContent = k;
    el(id + "-p").innerHTML = pct(p) + '<span class="small mute"> Wahrscheinlichkeit für mindestens einen gemeinsamen Geburtstag</span>';
    var pts = []; for (var i = 2; i <= 80; i++) pts.push((10 + (i - 2) / 78 * 280).toFixed(1) + "," + (110 - bday(i) * 100).toFixed(1));
    var x = 10 + (k - 2) / 78 * 280, y = 110 - p * 100;
    el(id + "-g").innerHTML = '<line x1="10" x2="290" y1="60" y2="60" class="kwref"/><text x="290" y="56" class="kwt" text-anchor="end">50 %</text><polyline class="kwline" points="' + pts.join(" ") + '"/>' +
      '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="5" class="kwdot"/><text x="10" y="119" class="kwt">2</text><text x="290" y="119" class="kwt" text-anchor="end">80 Personen</text>';
  };

  /* ---------- Baumdiagramm mit zwei Stufen ---------- */
  W.tree2 = function (id) { el(id).innerHTML = range(id, "kwtree", 5, 95, 5, 50, "Trefferwahrscheinlichkeit p =") + '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 170"></svg>'; H.kwtree(el(id).querySelector("input")); };
  H.kwtree = function (inp) {
    var id = inp.dataset.id, p = +inp.value / 100, q = 1 - p; el(id + "-kwtreev").textContent = fmt(p, 2);
    function br(x1, y1, x2, y2, t) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="kwbr"/><text x="' + ((x1 + x2) / 2) + '" y="' + ((y1 + y2) / 2 - 4) + '" class="kwt" text-anchor="middle">' + t + "</text>"; }
    var h = br(20, 85, 110, 40, fmt(p, 2)) + br(20, 85, 110, 130, fmt(q, 2)) + br(120, 40, 200, 18, fmt(p, 2)) + br(120, 40, 200, 62, fmt(q, 2)) + br(120, 130, 200, 108, fmt(p, 2)) + br(120, 130, 200, 152, fmt(q, 2));
    h += '<text x="114" y="44" class="kwn">T</text><text x="114" y="134" class="kwn">N</text>';
    [["TT", 18, p * p], ["TN", 62, p * q], ["NT", 108, q * p], ["NN", 152, q * q]].forEach(function (r) { h += '<text x="206" y="' + (r[1] + 4) + '" class="kwn">' + r[0] + ' = <tspan class="kwv">' + pct(r[2]) + "</tspan></text>"; });
    el(id + "-g").innerHTML = h;
  };

  /* ---------- Zwei Würfel ---------- */
  W.dice = function (id) {
    ST[id] = { c: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], n: 0 };
    el(id).innerHTML = '<div class="kwstat" id="' + id + '-s"></div><svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 150"></svg><div class="kwrow">' + b("kwdice", "+100 Würfe", id) + b("kwdice1k", "+1.000", id, true) + b("kwdicer", "Neu", id) + "</div>";
    drawDice(id);
  };
  function roll(id, m) { var s = ST[id]; for (var i = 0; i < m; i++) { s.c[Math.ceil(Math.random() * 6) + Math.ceil(Math.random() * 6)]++; s.n++; } drawDice(id); }
  function drawDice(id) {
    var s = ST[id], h = "", w = 22, theo = [0, 0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
    el(id + "-s").innerHTML = s.n ? fmt(s.n) + " Würfe · Balken: gewürfelt, Rahmen: Theorie" : "Würfle unten. Der Rahmen zeigt die theoretische Verteilung.";
    for (var k = 2; k <= 12; k++) {
      var x = 14 + (k - 2) * 25.5, th = theo[k] / 36 * 600, sh = s.n ? s.c[k] / s.n * 600 : 0;
      h += '<rect x="' + x + '" y="' + (130 - sh) + '" width="' + w + '" height="' + sh + '" class="kwbar"/><rect x="' + x + '" y="' + (130 - th) + '" width="' + w + '" height="' + th + '" class="kwth"/><text x="' + (x + w / 2) + '" y="144" class="kwt" text-anchor="middle">' + k + "</text>";
    }
    el(id + "-g").innerHTML = h;
  }
  H.kwdice = function (d) { roll(d.id, 100); }; H.kwdice1k = function (d) { roll(d.id, 1000); };
  H.kwdicer = function (d) { ST[d.id] = { c: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], n: 0 }; drawDice(d.id); };

  /* ---------- Bayes mit natürlichen Häufigkeiten ---------- */
  W.bayes = function (id) {
    ST[id] = { prev: 1, sens: 90, fp: 9 };
    el(id).innerHTML = range(id, "kwbprev", 0.5, 20, 0.5, 1, "Krank sind (%):") + range(id, "kwbsens", 50, 100, 1, 90, "Test erkennt Kranke (%):") + range(id, "kwbfp", 0, 20, 0.5, 9, "Fehlalarm bei Gesunden (%):") +
      '<div class="kwgrid" id="' + id + '-g"></div><div class="kwstat" id="' + id + '-s"></div><div class="kwleg"><span class="tp">krank, positiv</span><span class="fn">krank, negativ</span><span class="fp">gesund, positiv</span><span class="tn">gesund, negativ</span></div>';
    drawBayes(id);
  };
  function drawBayes(id) {
    var s = ST[id], sick = Math.round(1000 * s.prev / 100), tp = Math.round(sick * s.sens / 100), fn = sick - tp, fp = Math.round((1000 - sick) * s.fp / 100), tn = 1000 - sick - fp;
    ["prev", "sens", "fp"].forEach(function (k) { var v = el(id + "-kwb" + k + "v"); if (v) v.textContent = fmt(s[k], 1).replace(".", ","); });
    var cells = []; [[tp, "tp"], [fn, "fn"], [fp, "fp"], [tn, "tn"]].forEach(function (c) { for (var i = 0; i < c[0]; i++) cells.push(c[1]); });
    el(id + "-g").innerHTML = cells.map(function (c) { return '<i class="' + c + '"></i>'; }).join("");
    var pos = tp + fp;
    el(id + "-s").innerHTML = "Von 1.000 Personen sind <b>" + sick + "</b> krank. Positiv getestet: <b>" + pos + "</b>, davon wirklich krank: <b>" + tp + "</b>. Ein positiver Test bedeutet also <b>" + (pos ? pct(tp / pos) : "–") + "</b> Wahrscheinlichkeit, krank zu sein.";
  }
  H.kwbprev = function (i) { ST[i.dataset.id].prev = +i.value; drawBayes(i.dataset.id); };
  H.kwbsens = function (i) { ST[i.dataset.id].sens = +i.value; drawBayes(i.dataset.id); };
  H.kwbfp = function (i) { ST[i.dataset.id].fp = +i.value; drawBayes(i.dataset.id); };

  /* ---------- Ziegenproblem ---------- */
  W.monty = function (id) { ST[id] = { stay: [0, 0], sw: [0, 0] }; newMonty(id); };
  function newMonty(id) {
    var s = ST[id]; s.car = Math.floor(Math.random() * 3); s.pick = -1; s.open = -1; s.done = false; drawMonty(id, "Wähle eine Tür.");
  }
  function drawMonty(id, msg) {
    var s = ST[id], h = '<div class="kwdoors">';
    for (var i = 0; i < 3; i++) {
      var shown = s.done || i === s.open, txt = shown ? (i === s.car ? "🚗" : "🐐") : "🚪";
      h += '<button class="kwdoor' + (i === s.pick ? " pick" : "") + (shown ? " open" : "") + '" data-act="kwmpick" data-id="' + id + '" data-d="' + i + '"' + (s.pick >= 0 ? " disabled" : "") + "><span>" + txt + "</span><small>Tür " + (i + 1) + "</small></button>";
    }
    h += "</div><p class=\"kwstat\">" + msg + "</p>";
    if (s.pick >= 0 && !s.done) h += '<div class="kwrow">' + b("kwmstay", "Bleiben", id) + b("kwmswitch", "Wechseln", id, true) + "</div>";
    if (s.done) h += '<div class="kwrow">' + b("kwmnew", "Neue Runde", id, true) + "</div>";
    var r = function (a) { return a[1] ? pct(a[0] / a[1], 0) + " von " + a[1] : "–"; };
    h += '<div class="kwstat small">Deine Runden: Bleiben gewinnt ' + r(s.stay) + ", Wechseln gewinnt " + r(s.sw) + "</div>" + '<div class="kwrow">' + b("kwmsim", "1.000 Runden simulieren", id) + '</div><div class="kwstat small" id="' + id + '-sim"></div>';
    el(id).innerHTML = h;
  }
  H.kwmpick = function (d) {
    var s = ST[d.id]; if (s.pick >= 0) return; s.pick = +d.d;
    var opts = [0, 1, 2].filter(function (i) { return i !== s.pick && i !== s.car; }); s.open = opts[Math.floor(Math.random() * opts.length)];
    drawMonty(d.id, "Hinter Tür " + (s.open + 1) + " steht eine Ziege. Bleibst du bei Tür " + (s.pick + 1) + " oder wechselst du?");
  };
  function finishMonty(id, sw) {
    var s = ST[id], fin = sw ? [0, 1, 2].filter(function (i) { return i !== s.pick && i !== s.open; })[0] : s.pick, win = fin === s.car;
    (sw ? s.sw : s.stay)[1]++; if (win) (sw ? s.sw : s.stay)[0]++; s.pick = fin; s.done = true;
    drawMonty(id, (win ? "Gewonnen! 🚗" : "Leider eine Ziege.") + " Du hast " + (sw ? "gewechselt" : "behalten") + ".");
  }
  H.kwmstay = function (d) { finishMonty(d.id, false); }; H.kwmswitch = function (d) { finishMonty(d.id, true); }; H.kwmnew = function (d) { newMonty(d.id); };
  H.kwmsim = function (d) {
    var st = 0, sw = 0; for (var i = 0; i < 1000; i++) { var car = Math.floor(Math.random() * 3), pick = Math.floor(Math.random() * 3); if (pick === car) st++; else sw++; }
    el(d.id + "-sim").innerHTML = "Simulation mit 1.000 Runden: Bleiben gewinnt <b>" + st + "</b>-mal (" + pct(st / 1000, 0) + "), Wechseln gewinnt <b>" + sw + "</b>-mal (" + pct(sw / 1000, 0) + ").";
  };

  /* ---------- Galtonbrett (Animation) ---------- */
  var ROWS = 10;
  W.galton = function (id) {
    ST[id] = { bins: new Array(ROWS + 1).fill(0), balls: [], n: 0, raf: 0 };
    el(id).innerHTML = '<canvas class="kwcan" id="' + id + '-c" width="600" height="420"></canvas><div class="kwstat" id="' + id + '-s">Lass Kugeln fallen.</div><div class="kwrow">' + b("kwg10", "+10 Kugeln", id) + b("kwg100", "+100 Kugeln", id, true) + b("kwgr", "Neu", id) + "</div>";
    drawGalton(id);
  };
  function addBalls(id, m) {
    var s = ST[id]; for (var i = 0; i < m; i++) s.balls.push({ row: -1 - i * 0.6, x: 0, path: [] });
    if (!s.raf) s.raf = requestAnimationFrame(function step() { tickGalton(id); if (ST[id] && ST[id].balls.length && el(id + "-c")) ST[id].raf = requestAnimationFrame(step); else if (ST[id]) ST[id].raf = 0; });
  }
  function tickGalton(id) {
    var s = ST[id], fast = s.balls.length > 30 ? 0.35 : 0.12;
    s.balls.forEach(function (bl) {
      var before = Math.floor(bl.row); bl.row += fast;
      if (Math.floor(bl.row) > before && bl.row >= 0 && bl.row <= ROWS) bl.x += Math.random() < 0.5 ? 0 : 1;
    });
    s.balls = s.balls.filter(function (bl) { if (bl.row > ROWS + 0.5) { s.bins[bl.x]++; s.n++; return false; } return true; });
    drawGalton(id);
  }
  function drawGalton(id) {
    var s = ST[id], c = el(id + "-c"); if (!c) return; var g = c.getContext("2d"), W2 = c.width, H2 = c.height;
    g.clearRect(0, 0, W2, H2);
    var top = 30, gap = 22, cx = W2 / 2, binTop = top + ROWS * gap + 20;
    g.fillStyle = col("--mute", "#888");
    for (var r = 0; r < ROWS; r++) for (var k = 0; k <= r; k++) { g.beginPath(); g.arc(cx + (k - r / 2) * 40, top + r * gap, 3, 0, 7); g.fill(); }
    var max = Math.max.apply(null, s.bins.concat([1])), acc = col("--accent", "#2b8a3e");
    for (var i = 0; i <= ROWS; i++) {
      var x = cx + (i - ROWS / 2) * 40, hgt = s.bins[i] / max * (H2 - binTop - 20);
      g.fillStyle = acc; g.globalAlpha = 0.85; g.fillRect(x - 16, H2 - 18 - hgt, 32, hgt); g.globalAlpha = 1;
      g.fillStyle = col("--mute", "#888"); g.font = "16px sans-serif"; g.textAlign = "center"; g.fillText(String(s.bins[i]), x, H2 - 2);
    }
    g.fillStyle = col("--fg", "#222");
    s.balls.forEach(function (bl) { if (bl.row < 0) return; var r = Math.min(bl.row, ROWS); g.beginPath(); g.arc(cx + (bl.x - Math.floor(r) / 2) * 40 + (r % 1 - 0.5) * 8, top + r * gap - 10, 6, 0, 7); g.fill(); });
    var st = el(id + "-s"); if (st) st.textContent = s.n ? s.n + " Kugeln gefallen. Jede springt 10-mal zufällig links oder rechts: binomialverteilt mit n = 10, p = 0,5." : "Lass Kugeln fallen.";
  }
  H.kwg10 = function (d) { addBalls(d.id, 10); }; H.kwg100 = function (d) { addBalls(d.id, 100); };
  H.kwgr = function (d) { var s = ST[d.id]; s.bins = new Array(ROWS + 1).fill(0); s.balls = []; s.n = 0; drawGalton(d.id); };

  /* ---------- Normalverteilung ---------- */
  function erf(x) { var t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; }
  W.normal = function (id) { el(id).innerHTML = range(id, "kwnorm", 0.5, 3, 0.5, 1, "Bereich μ ± kσ, k =") + '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 140"></svg><div class="kwbig" id="' + id + '-p"></div>'; H.kwnorm(el(id).querySelector("input")); };
  H.kwnorm = function (inp) {
    var id = inp.dataset.id, k = +inp.value, share = erf(k / Math.SQRT2);
    el(id + "-kwnormv").textContent = fmt(k, 1);
    var X = function (z) { return 150 + z * 45; }, Y = function (z) { return 120 - Math.exp(-z * z / 2) * 100; }, pts = [], area = [];
    for (var z = -3.3; z <= 3.31; z += 0.1) pts.push(X(z).toFixed(1) + "," + Y(z).toFixed(1));
    for (var z2 = -k; z2 <= k + 0.001; z2 += 0.05) area.push(X(z2).toFixed(1) + "," + Y(z2).toFixed(1));
    var h = '<polygon class="kwarea" points="' + X(-k) + ",120 " + area.join(" ") + " " + X(k) + ',120"/><polyline class="kwline" points="' + pts.join(" ") + '"/><line x1="0" x2="300" y1="120" y2="120" class="kwref"/>';
    [-3, -2, -1, 0, 1, 2, 3].forEach(function (z) { h += '<text x="' + X(z) + '" y="134" class="kwt" text-anchor="middle">' + (z === 0 ? "μ" : (z > 0 ? "+" : "−") + Math.abs(z) + "σ") + "</text>"; });
    el(id + "-g").innerHTML = h;
    el(id + "-p").innerHTML = pct(share) + '<span class="small mute"> der Werte liegen innerhalb von μ ± ' + fmt(k, 1) + "σ</span>";
  };

  /* ---------- π mit Zufallspunkten ---------- */
  W.pi = function (id) {
    ST[id] = { n: 0, k: 0 };
    el(id).innerHTML = '<canvas class="kwcan sq" id="' + id + '-c" width="400" height="400"></canvas><div class="kwbig" id="' + id + '-p"></div><div class="kwrow">' + b("kwpi", "+100 Punkte", id) + b("kwpi1k", "+1.000", id, true) + b("kwpir", "Neu", id) + "</div>";
    resetPi(id);
  };
  function resetPi(id) {
    ST[id] = { n: 0, k: 0 }; var c = el(id + "-c"), g = c.getContext("2d"); g.clearRect(0, 0, 400, 400);
    g.strokeStyle = col("--mute", "#888"); g.lineWidth = 2; g.strokeRect(1, 1, 398, 398); g.beginPath(); g.arc(0, 400, 398, -Math.PI / 2, 0); g.stroke();
    el(id + "-p").innerHTML = '<span class="small mute">Punkte im Viertelkreis × 4 ÷ alle Punkte ≈ π</span>';
  }
  function dots(id, m) {
    var s = ST[id], g = el(id + "-c").getContext("2d");
    for (var i = 0; i < m; i++) { var x = Math.random(), y = Math.random(), inn = x * x + y * y <= 1; s.n++; if (inn) s.k++; g.fillStyle = inn ? col("--accent", "#2b8a3e") : col("--bad", "#c62828"); g.fillRect(x * 400 - 1.5, 400 - y * 400 - 1.5, 3, 3); }
    el(id + "-p").innerHTML = "π ≈ " + fmt(4 * s.k / s.n, 4) + '<span class="small mute"> aus ' + fmt(s.n) + " Punkten (wahr: 3,1416)</span>";
  }
  H.kwpi = function (d) { dots(d.id, 100); }; H.kwpi1k = function (d) { dots(d.id, 1000); }; H.kwpir = function (d) { resetPi(d.id); };
  /* ---------- Motorsteuergerät: Blockschaltbild zum Antippen ---------- */
  var BLK = {
    sens: ["Sensoren", "Kurbel- und Nockenwelle, Luftmasse oder Saugrohrdruck, Lambdasonden, Temperaturen, Klopfsensoren und das Fahrpedal mit zwei unabhängigen Kanälen."],
    inp: ["Eingangsschaltung", "Schutzbeschaltung, Filter und Spannungsteiler; die 5-V-Sensorversorgung. Spezielle Auswertebausteine gibt es z. B. für Klopf- oder Lambdasignale."],
    core: ["Rechenkerne", "Mehrere Kerne teilen sich zeitgesteuerte, winkelsynchrone und Kommunikations-Aufgaben. Lockstep-Kerne rechnen sicherheitsrelevante Teile doppelt."],
    mem: ["Flash und RAM", "Flash: Programm und Kalibrierdaten, ohne Strom erhalten. RAM: schnelle Variablen. Lernwerte und Fehlerspeicher liegen nichtflüchtig, oft als emuliertes EEPROM."],
    adc: ["ADC", "Analog-Digital-Wandler machen aus Sensorspannungen Zahlen für die Software."],
    gtm: ["Timer (z. B. GTM)", "Misst die Zahnflanken des Kurbelwellensignals, rechnet die Winkeluhr und erzeugt die Pulse für Einspritzung und Zündung."],
    hsm: ["Sicherheitsmodul (HSM)", "Verwaltet kryptografische Schlüssel: Secure Boot, geschütztes Flashen, abgesicherte Botschaften."],
    out: ["Endstufen", "Low-Side- und High-Side-Schalter, H-Brücken und spezielle Treiber für Injektoren und Zündung. Sie messen Strom und Spannung zur Diagnose."],
    act: ["Aktoren", "Einspritzventile, Zündspulen, Drosselklappe, Nockenwellenversteller, Pumpen, Ventile, Lüfter und Relais."],
    pwr: ["Spannungsversorgung", "KL30 Dauerplus, KL31 Masse, KL15 Zündung. Regler erzeugen 5 V, 3,3 V und Kernspannung; für Direkteinspritzung oft eine Hochspannung. Muss Spannungseinbrüche beim Start überstehen."],
    wd: ["Überwachung", "Ein separater Baustein prüft den Controller (Watchdog, Frage-Antwort im E-Gas-Konzept Ebene 3) und kann die Endstufen unabhängig abschalten."],
    can: ["CAN FD und Sub-CAN", "Hauptkommunikation mit anderen Steuergeräten; dazu oft ein eigener, abgetrennter Bus (Sub-CAN) zu direkten Partnern. Aufbau herstellerspezifisch."],
    fr: ["FlexRay", "Deterministischer Bus mit festem Zeitraster, bis 10 Mbit/s; in neueren Architekturen oft durch CAN FD und Ethernet ersetzt."],
    lin: ["LIN", "Einfacher Master-Slave-Bus für intelligente Sensoren und Aktoren, z. B. Generator- oder Batteriesensor."],
    eth: ["Ethernet", "Automotive Ethernet (100BASE-T1 und schneller) für hohe Datenraten, Diagnose und Flashen über DoIP."]
  };
  W.ecublock = function (id) {
    function bx(k, x, y, w, h, t, sub) {
      return '<g class="kwblk" data-act="kwblk" data-id="' + id + '" data-k="' + k + '" role="button" tabindex="0" aria-label="' + esc(BLK[k][0]) + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="7"/><text x="' + (x + w / 2) + '" y="' + (y + h / 2 + (sub ? -2 : 4)) + '" text-anchor="middle" class="kwn">' + t + "</text>" +
        (sub ? '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 10) + '" text-anchor="middle" class="kwt">' + sub + "</text>" : "") + "</g>";
    }
    function ar(x1, y1, x2, y2) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="kwbr"/><path d="M' + x2 + " " + y2 + " l-6 -4 v8 z" + '" class="kwah" transform="rotate(' + (Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI) + " " + x2 + " " + y2 + ')"/>'; }
    var h = '<svg class="kwsvg" viewBox="0 0 320 290">' +
      bx("pwr", 6, 4, 150, 36, "Versorgung", "KL30 · KL31 · KL15") + bx("wd", 164, 4, 150, 36, "Überwachung", "Watchdog") +
      '<rect x="112" y="52" width="96" height="164" rx="10" class="kwmcu"/><text x="160" y="66" text-anchor="middle" class="kwt">Mikrocontroller</text>' +
      bx("core", 118, 72, 84, 26, "Kerne") + bx("mem", 118, 102, 84, 26, "Flash · RAM") + bx("adc", 118, 132, 40, 26, "ADC") + bx("gtm", 162, 132, 40, 26, "GTM") + bx("hsm", 118, 162, 84, 26, "HSM") +
      bx("sens", 6, 72, 46, 116, "Sen-", "soren") + bx("inp", 60, 72, 44, 116, "Ein-", "gänge") + bx("out", 216, 72, 44, 116, "End-", "stufen") + bx("act", 268, 72, 46, 116, "Akto-", "ren") +
      ar(52, 130, 59, 130) + ar(104, 145, 117, 145) + ar(203, 130, 215, 130) + ar(260, 130, 267, 130) + ar(160, 40, 160, 51) + ar(239, 40, 239, 71) +
      '<line x1="160" y1="216" x2="160" y2="232" class="kwbr"/><line x1="40" y1="232" x2="280" y2="232" class="kwbr"/>' +
      [40, 120, 200, 280].map(function (x) { return '<line x1="' + x + '" y1="232" x2="' + x + '" y2="244" class="kwbr"/>'; }).join("") +
      bx("can", 6, 244, 70, 40, "CAN FD", "Sub-CAN") + bx("fr", 86, 244, 70, 40, "FlexRay") + bx("lin", 166, 244, 68, 40, "LIN") + bx("eth", 244, 244, 70, 40, "Ethernet") +
      "</svg>";
    el(id).innerHTML = '<div class="kwstat small mute">Tippe auf einen Baustein.</div>' + h + '<div class="kwinfo" id="' + id + '-i" aria-live="polite"><b>Signalfluss</b><br>Sensoren → Eingänge → Mikrocontroller → Endstufen → Aktoren. Darunter die Busse zu anderen Steuergeräten.</div>';
  };
  H.kwblk = function (d) {
    var r = el(d.id); if (!r) return;
    [].forEach.call(r.querySelectorAll(".kwblk"), function (g) { g.classList.toggle("on", g.dataset.k === d.k); });
    var b = BLK[d.k]; el(d.id + "-i").innerHTML = "<b>" + esc(b[0]) + "</b><br>" + esc(b[1]);
  };

  /* ---------- Motorsteuergerät: Zustandssimulator ---------- */
  var SN = { off: "Stromlos", sleep: "Schlaf", init: "Initialisierung", run: "Betrieb", limp: "Notlauf", post: "Nachlauf", prog: "Programmieren" };
  var SI = { off: "Kein Dauerplus (KL30): Das Steuergerät ist stromlos. RAM-Inhalte sind weg, nichtflüchtig gespeicherte Daten bleiben.", sleep: "Nur KL30 liegt an. Minimaler Ruhestrom; ein Weckgrund (KL15, Busbotschaft, Diagnose) startet das Gerät.",
    init: "Startup: Speicher prüfen, Lernwerte laden, Treiber und Kommunikation starten, Überwachungen testen.", run: "Alle Funktionen laufen. Solange KL15 an ist oder der Bus das Gerät braucht, bleibt es wach.",
    limp: "Ein schwerer Fehler: Ersatzwerte und Leistungsbegrenzung. Der Notlauf bleibt bis zum nächsten Fahrzyklus, auch wenn der Fehler verschwindet.", post: "Zündung aus: Lernwerte und Fehlerspeicher werden gesichert, Lüfter und Pumpen laufen nach. Dann schläft das Gerät ein.",
    prog: "Programmiersitzung: Der Bootloader übernimmt, Anwendung angehalten. Nach dem Ende folgt ein Reset (UDS 0x11) und eine neue Initialisierung." };
  var SIG = [["kl30", "KL30 Batterie"], ["kl15", "KL15 Zündung"], ["bus", "Buswecken"], ["prog", "Programmieren"], ["fault", "Schwerer Fehler"]];
  W.ecustate = function (id) {
    ST[id] = { s: "sleep", t: 0, kl30: true, kl15: false, bus: false, prog: false, fault: false, log: [] };
    el(id).innerHTML = '<div class="kwst" id="' + id + '-s"></div><div class="kwbig" id="' + id + '-n"></div><div class="kwinfo" id="' + id + '-i" aria-live="polite"></div>' +
      '<div class="kwtog" id="' + id + '-b"></div><div class="small mute" id="' + id + '-l"></div>';
    drawState(id);
    ST[id].iv = setInterval(function () { if (!el(id)) { clearInterval(ST[id].iv); return; } tickState(id); }, 300);
  };
  function go(id, s, why) { var S = ST[id]; if (S.s === s) return; S.s = s; S.t = { init: 6, post: 14 }[s] || 0; if (why) { S.log.unshift(why); S.log = S.log.slice(0, 3); } drawState(id); }
  function tickState(id) {
    var S = ST[id], wake = S.kl15 || S.bus || S.prog;
    if (!S.kl30) return go(id, "off", "KL30 getrennt → stromlos");
    switch (S.s) {
      case "off": return go(id, "sleep", "KL30 da → Schlaf");
      case "sleep": if (wake) go(id, "init", (S.kl15 ? "KL15" : S.bus ? "Busbotschaft" : "Diagnose") + " weckt → Initialisierung"); return;
      case "init": if (--S.t > 0) return drawState(id); return S.prog ? go(id, "prog", "Init fertig, Programmieranforderung → Bootloader") : S.fault ? go(id, "limp", "Init fertig, Fehler erkannt → Notlauf") : go(id, "run", "Init fertig → Betrieb");
      case "run": if (S.prog) return go(id, "prog", "Diagnose 0x10 02 → Programmiersitzung"); if (S.fault) return go(id, "limp", "Fehler bestätigt → Notlauf"); if (!S.kl15 && !S.bus) go(id, "post", "Kein Weckgrund mehr → Nachlauf"); return;
      case "limp": if (S.prog) return go(id, "prog", "Diagnose 0x10 02 → Programmiersitzung"); if (!S.kl15 && !S.bus) go(id, "post", "Kein Weckgrund mehr → Nachlauf"); return;
      case "prog": if (!S.prog) go(id, "init", "Programmieren beendet → Reset (0x11) → Initialisierung"); return;
      case "post": if (S.kl15 || S.prog) return go(id, "init", "Wieder geweckt im Nachlauf → neu starten");
        if (S.bus) return go(id, "run", "Bus braucht das Gerät → Betrieb");
        if (--S.t > 0) return drawState(id); S.fault = false; return go(id, "sleep", "Daten gesichert → Schlaf");
    }
  }
  function drawState(id) {
    var S = ST[id]; if (!el(id + "-s")) return;
    el(id + "-s").innerHTML = ["off", "sleep", "init", "run", "limp", "post", "prog"].map(function (k) { return '<span class="' + (S.s === k ? "on" : "") + '">' + SN[k] + "</span>"; }).join("");
    el(id + "-n").innerHTML = SN[S.s] + (S.s === "init" || S.s === "post" ? '<span class="small mute"> ' + "●".repeat(Math.max(0, S.t)) + "</span>" : "");
    el(id + "-i").textContent = SI[S.s];
    el(id + "-b").innerHTML = SIG.map(function (g) { return '<button class="btn kwb' + (S[g[0]] ? " primary" : "") + '" aria-pressed="' + !!S[g[0]] + '" data-act="kwsig" data-id="' + id + '" data-k="' + g[0] + '">' + (S[g[0]] ? "● " : "○ ") + g[1] + "</button>"; }).join("");
    el(id + "-l").innerHTML = S.log.length ? "Zuletzt: " + S.log.map(esc).join(" · ") : "Schalte Signale und beobachte den Zustand.";
  }
  H.kwsig = function (d) { var S = ST[d.id]; if (!S) return; S[d.k] = !S[d.k]; drawState(d.id); tickState(d.id); };

  /* ---------- Geberrad 60-2 mit Sensorsignal und Synchronisation ---------- */
  W.crank = function (id) {
    ST[id] = { a: 0, run: true, rpm: 1000, tr: [], sync: false, cnt: 0, last: null, norm: 6, prev: 0, glitch: false, msg: "Suche Lücke …", rev: 0, ok: 0 };
    el(id).innerHTML = '<canvas class="kwcan" id="' + id + '-c" width="600" height="470"></canvas><div class="kwstat" id="' + id + '-s"></div>' +
      range(id, "kwrpm", 200, 6000, 100, 1000, "Drehzahl (1/min):") +
      '<div class="kwrow">' + b("kwcrun", "Pause", id) + b("kwcglitch", "Störimpuls", id) + b("kwcnew", "Neu starten", id, true) + "</div>";
    H.kwrpm(el(id).querySelector("input"));
    var last = 0;
    (function step(ts) {
      var S = ST[id], c = el(id + "-c"); if (!S || !c) return;
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
      if (S.run) { S.acc = (S.acc || 0) + S.rpm * 0.05 * dt; while (S.acc >= 0.5) { sample(id, 0.5); S.acc -= 0.5; } }
      drawCrank(id); requestAnimationFrame(step);
    })(0);
  };
  function present(rel) { var k = Math.floor(rel / 6); return k < 58 && rel - k * 6 < 3; }
  function sample(id, d) {
    var S = ST[id], before = present(S.a % 360); S.a += d;
    var now = present(S.a % 360), edge = !before && now;
    if (S.glitch) { S.glitch = false; edge = true; S.tr.push(2); } else S.tr.push(now ? 1 : 0);
    if (S.tr.length > 360) S.tr.shift();
    if (!edge) return;
    var delta = S.last === null ? 0 : S.a - S.last; S.last = S.a;
    if (!delta) return;
    if (delta > 2 * S.norm) {
      if (!S.sync) { S.sync = true; S.msg = "Lücke erkannt → synchron"; S.ok++; }
      else if (S.cnt !== 57) { S.sync = false; S.msg = "Zahnzahl passt nicht (" + (S.cnt + 1) + " statt 58) → Synchronisation verloren, Einspritzung und Zündung kurz aus"; }
      else { S.msg = "Synchron ✓"; S.rev++; }
      S.cnt = 0;
    } else { if (delta > S.norm * 0.6) S.norm = delta; S.cnt++; }
  }
  function drawCrank(id) {
    var S = ST[id], c = el(id + "-c"), g = c.getContext("2d"), acc = col("--accent", "#2b8a3e"), mute = col("--mute", "#888"), fg = col("--fg", "#222"), bad = col("--bad", "#c62828");
    g.clearRect(0, 0, 600, 470);
    var cx = 300, cy = 175, R = 140;
    g.save(); g.translate(cx, cy); g.rotate(-S.a * Math.PI / 180);
    g.fillStyle = mute; g.beginPath(); g.arc(0, 0, R - 14, 0, 2 * Math.PI); g.fill();
    for (var k = 0; k < 58; k++) { var a0 = (k * 6 - 90) * Math.PI / 180, a1 = (k * 6 + 3 - 90) * Math.PI / 180; g.beginPath(); g.arc(0, 0, R, a0, a1); g.arc(0, 0, R - 15, a1, a0, true); g.closePath(); g.fillStyle = k === 0 ? acc : fg; g.fill(); }
    g.fillStyle = col("--card", "#fff"); g.beginPath(); g.arc(0, 0, 28, 0, 2 * Math.PI); g.fill();
    g.restore();
    g.fillStyle = bad; g.fillRect(cx - 9, cy - R - 34, 18, 26); g.font = "15px system-ui, sans-serif"; g.textAlign = "left"; g.fillStyle = fg; g.fillText("Sensor", cx + 16, cy - R - 16);
    g.fillStyle = mute; g.fillText("Lücke: 2 Zähne fehlen · farbig: erster Zahn nach der Lücke", 12, 340);
    var y0 = 440, hgt = 60; g.strokeStyle = mute; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y0); g.lineTo(600, y0); g.stroke();
    g.strokeStyle = acc; g.lineWidth = 2.5; g.beginPath();
    S.tr.forEach(function (v, i) { var x = 600 - (S.tr.length - i) * (600 / 360), y = v === 2 ? y0 - hgt - 10 : y0 - v * hgt * 0.8; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    g.stroke(); g.fillStyle = mute; g.fillText("Sensorsignal über Kurbelwinkel (letzte 180°)", 12, 466);
    var tz = 1000 / S.rpm;
    el(id + "-s").innerHTML = "Zahnzeit <b>" + fmt(tz, 3) + " ms</b> · Lücke ≈ <b>" + fmt(3 * tz, 3) + " ms</b><br>" + (S.sync ? '<span style="color:var(--ok)">' + esc(S.msg) + "</span> · Zahn <b>" + (S.cnt + 1) + "</b> · Kurbelwinkel ab Lücke <b>" + (S.cnt * 6) + "°</b>" : '<span style="color:var(--bad)">' + esc(S.msg) + "</span>");
  }
  H.kwrpm = function (inp) { var S = ST[inp.dataset.id]; S.rpm = +inp.value; el(inp.dataset.id + "-kwrpmv").textContent = fmt(S.rpm) + " (Animation verlangsamt)"; };
  H.kwcrun = function (d, t) { var S = ST[d.id]; S.run = !S.run; t.textContent = S.run ? "Pause" : "Weiter"; };
  H.kwcglitch = function (d) { ST[d.id].glitch = true; };
  H.kwcnew = function (d) { var S = ST[d.id]; S.sync = false; S.cnt = 0; S.last = null; S.msg = "Neu gestartet: Position unbekannt, suche Lücke …"; S.a += Math.random() * 360; S.tr = []; };
  /* ---------- Fehlercode-Entschlüssler (SAE J2012) ---------- */
  var DTCL = { P: "Powertrain: Motor und Getriebe", C: "Chassis: Fahrwerk, Bremsen, Lenkung", B: "Body: Karosserie und Innenraum", U: "Network: Kommunikation zwischen Steuergeräten" };
  var DTCP = { "0": "Luft-/Kraftstoffzumessung, Zusatzemissionen", "1": "Luft-/Kraftstoffzumessung", "2": "Luft-/Kraftstoffzumessung (Einspritzkreise)", "3": "Zündung und Aussetzer", "4": "Zusätzliche Abgasregelung (z. B. Katalysator, AGR)", "5": "Geschwindigkeit, Leerlauf, Hilfseingänge", "6": "Steuergerät und Ausgänge", "7": "Getriebe", "8": "Getriebe", "9": "Getriebe", A: "Hybrid/Elektroantrieb", B: "Hybrid/Elektroantrieb", C: "Hybrid/Elektroantrieb" };
  var DTCN = { P0301: "Aussetzer Zylinder 1 erkannt", P0300: "Zufällige/mehrere Aussetzer", P0420: "Katalysatorwirkungsgrad unter Schwelle (Bank 1)", P0171: "System zu mager (Bank 1)", P0442: "Kleines Leck Tankentlüftung", P0128: "Kühlmitteltemperatur unter Regelschwelle", U0100: "Kommunikation zum Motorsteuergerät verloren" };
  W.dtc = function (id) {
    el(id).innerHTML = '<label class="kwr"><span>Fehlercode:</span><input class="kwin" maxlength="5" value="P0301" autocomplete="off" autocapitalize="characters" spellcheck="false" data-input="kwdtc" data-id="' + id + '" aria-label="Fehlercode"></label>' +
      '<div class="kwrow">' + ["P0301", "P0420", "P0171", "U0100", "C0035", "B1234"].map(function (c) { return '<button class="btn kwb" data-act="kwdtcx" data-id="' + id + '" data-k="' + c + '">' + c + "</button>"; }).join("") + "</div>" +
      '<div class="kwdtc" id="' + id + '-d"></div><div class="kwinfo small" id="' + id + '-h"></div>';
    H.kwdtc(el(id).querySelector("input"));
  };
  H.kwdtcx = function (d) { var i = el(d.id).querySelector("input"); i.value = d.k; H.kwdtc(i); };
  H.kwdtc = function (inp) {
    var id = inp.dataset.id, s = inp.value.toUpperCase().replace(/[^PCBU0-9A-F]/g, ""), out = el(id + "-d"), hx = el(id + "-h");
    if (!/^[PCBU][0-3][0-9A-F]{3}$/.test(s)) { out.innerHTML = ""; hx.textContent = "Format: Buchstabe P, C, B oder U, dann eine Ziffer 0–3 und drei Zeichen 0–9 oder A–F (z. B. P0301)."; return; }
    var L = s[0], d1 = s[1], d2 = s[2], gen = d1 === "0" || (L === "P" && d1 === "2"), man = d1 === "1" || (L !== "P" && d1 === "2");
    var parts = [[L, DTCL[L]], [d1, gen ? "Genormter Code (gleich bei allen Herstellern)" : man ? "Herstellerspezifischer Code" : L === "P" ? "Gemischt: teils herstellerspezifisch, teils genormt" : "Reserviert"],
      [d2, L === "P" ? DTCP[d2] || "Teilsystem" : "Teilbereich innerhalb der Gruppe"], [s.slice(3), "Konkreter Fehler (laut Tabelle)" + (DTCN[s] ? ": " + DTCN[s] : "")]];
    out.innerHTML = parts.map(function (p) { return '<div class="kwdc"><b>' + esc(p[0]) + "</b><span>" + esc(p[1]) + "</span></div>"; }).join("");
    var v = ("PCBU".indexOf(L) << 14) | (+d1 << 12) | (parseInt(d2, 16) << 8) | parseInt(s.slice(3), 16);
    hx.innerHTML = "Im UDS-Fehlerspeicher als zwei Byte: <b>0x" + ("0000" + v.toString(16).toUpperCase()).slice(-4) + "</b>, dazu ein drittes Byte für die Fehlerart (FTB), z. B. 0x13 Unterbrechung." + (DTCN[s] ? "" : " Die genaue Bedeutung steht in SAE J2012 oder in den Herstellerdaten.");
  };

  /* ---------- UDS-Simulator (vereinfachtes Demo-Steuergerät) ---------- */
  var UREQ = [["1003", "10 03", "Extended Session"], ["1002", "10 02", "Programming Session"], ["22F190", "22 F1 90", "VIN lesen"], ["221234", "22 12 34", "Unbekannte DID"], ["2701", "27 01", "Seed anfordern"],
    ["2702ok", "27 02 + Key", "Richtiger Key"], ["2702bad", "27 02 + Key", "Falscher Key"], ["2EF190", "2E F1 90 …", "VIN schreiben"], ["190208", "19 02 08", "Bestätigte Fehler"], ["3101FF00", "31 01 FF 00", "Speicher löschen"], ["3E00", "3E 00", "TesterPresent"], ["1101", "11 01", "ECU-Reset"]];
  var NRC = { "7F": "serviceNotSupportedInActiveSession", "7E": "subFunctionNotSupportedInActiveSession", "31": "requestOutOfRange", "33": "securityAccessDenied", "35": "invalidKey", "36": "exceededNumberOfAttempts", "24": "requestSequenceError", "22": "conditionsNotCorrect" };
  function hex2(n) { return ("0" + n.toString(16).toUpperCase()).slice(-2); }
  W.uds = function (id) {
    ST[id] = { ses: 1, unl: false, seed: null, bad: 0, log: [] };
    el(id).innerHTML = '<div class="kwst" id="' + id + '-s"></div><div class="kwgridb">' + UREQ.map(function (r) { return '<button class="btn kwb" data-act="kwuds" data-id="' + id + '" data-k="' + r[0] + '"><b>' + r[1] + "</b><small>" + r[2] + "</small></button>"; }).join("") + "</div>" +
      '<div class="kwlog" id="' + id + '-l" aria-live="polite"></div><button class="link small" data-act="kwudsr" data-id="' + id + '">Zurücksetzen</button>';
    drawUds(id);
  };
  function udsAnswer(S, k) {
    var neg = function (sid, c, why) { return ["7F " + sid + " " + c, false, "Negative Antwort: " + NRC[c] + ". " + why]; };
    switch (k) {
      case "1003": S.ses = 3; S.unl = false; S.seed = null; return ["50 03 00 32 01 F4", true, "Extended Session aktiv. 00 32 = P2 50 ms, 01 F4 = P2* 5.000 ms (in 10-ms-Schritten)."];
      case "1002": if (S.ses === 1) return neg("10", "22", "Viele Steuergeräte erlauben die Programmiersitzung nur aus der Extended Session."); S.ses = 2; S.unl = false; S.seed = null; return ["50 02 00 32 01 F4", true, "Programming Session aktiv: Der Bootloader übernimmt."];
      case "22F190": var vin = "MARIFA00000000001"; return ["62 F1 90 " + vin.split("").map(function (c) { return hex2(c.charCodeAt(0)); }).join(" "), true, "Positive Antwort 0x62 mit der VIN als ASCII: " + vin + " (Demo-Wert)."];
      case "221234": return neg("22", "31", "Diese Kennung kennt das Steuergerät nicht.");
      case "2701": if (S.ses === 1) return neg("27", "7F", "SecurityAccess gibt es nicht in der Default Session."); if (S.bad >= 3) return neg("27", "36", "Zu viele Fehlversuche. Erst nach einer Wartezeit oder einem Reset geht es weiter.");
        S.seed = Math.floor(Math.random() * 0xFFFFFFFF) >>> 0; var sd = ("00000000" + S.seed.toString(16).toUpperCase()).slice(-8).match(/../g).join(" "); return ["67 01 " + sd, true, "Seed erhalten. Der Tester berechnet daraus den Key (hier ein einfacher Demo-Algorithmus: Seed XOR 5A5A5A5A)."];
      case "2702ok": case "2702bad": if (S.ses === 1) return neg("27", "7F", "Nicht in der Default Session."); if (S.seed === null) return neg("27", "24", "Erst den Seed anfordern (27 01).");
        S.seed = null; if (k === "2702bad") { S.bad++; return neg("27", S.bad >= 3 ? "36" : "35", S.bad >= 3 ? "Dritter Fehlversuch: gesperrt." : "Falscher Key (Versuch " + S.bad + " von 3)."); } S.unl = true; S.bad = 0; return ["67 02", true, "Entsperrt. Geschützte Dienste sind jetzt erlaubt."];
      case "2EF190": if (S.ses === 1) return neg("2E", "7F", "Schreiben ist in der Default Session nicht erlaubt."); if (!S.unl) return neg("2E", "33", "Erst mit SecurityAccess entsperren."); return ["6E F1 90", true, "Geschrieben. (Echte Steuergeräte schützen die VIN meist stärker.)"];
      case "190208": return ["59 02 FF 03 01 00 2F 04 20 00 08", true, "Zwei bestätigte Fehler: P0301 (Status 0x2F: aktuell, ausstehend, bestätigt) und P0420 (Status 0x08: bestätigt, gerade nicht aktiv)."];
      case "3101FF00": if (S.ses !== 2) return neg("31", "7F", "Speicher löschen geht nur in der Programming Session."); if (!S.unl) return neg("31", "33", "Erst entsperren."); return ["71 01 FF 00 00", true, "Routine gestartet: Speicher gelöscht. Jetzt könnte mit 34/36/37 neue Software übertragen werden."];
      case "3E00": return ["7E 00", true, "TesterPresent: Die aktuelle Sitzung bleibt offen."];
      case "1101": S.ses = 1; S.unl = false; S.seed = null; return ["51 01", true, "Reset: zurück in der Default Session, Sperre wieder aktiv."];
    }
  }
  H.kwuds = function (d) {
    var S = ST[d.id], r = UREQ.filter(function (x) { return x[0] === d.k; })[0], a = udsAnswer(S, d.k);
    var req = d.k === "2702ok" || d.k === "2702bad" ? "27 02 …" : d.k === "2EF190" ? "2E F1 90 …" : r[1];
    S.log.unshift({ q: req, a: a[0], ok: a[1], t: a[2] }); S.log = S.log.slice(0, 4); drawUds(d.id);
  };
  H.kwudsr = function (d) { W.uds(d.id); };
  function drawUds(id) {
    var S = ST[id]; el(id + "-s").innerHTML = ["Default", "Programming", "Extended"].map(function (n, i) { return '<span class="' + (S.ses === i + 1 ? "on" : "") + '">' + n + "</span>"; }).join("") + '<span class="' + (S.unl ? "on" : "") + '">' + (S.unl ? "🔓 entsperrt" : "🔒 gesperrt") + "</span>";
    el(id + "-l").innerHTML = S.log.length ? S.log.map(function (x, i) { return '<div class="kwmsg' + (x.ok ? " ok" : " bad") + (i ? " old" : "") + '"><code>→ ' + esc(x.q) + "</code><code>← " + esc(x.a) + "</code><span>" + esc(x.t) + "</span></div>"; }).join("") : '<p class="small mute">Tippe eine Anfrage an. Tipp: Erst 27 01 in der Default Session probieren, dann 10 03.</p>';
  }

  /* ---------- IUMPR-Rechner ---------- */
  var TRIP = { k: ["Kurzstrecke", false, 0.05], p: ["Pendeln", true, 0.45], a: ["Autobahn", true, 0.8] };
  W.iumpr = function (id) {
    ST[id] = { n: 0, d: 0, ign: 0 };
    el(id).innerHTML = range(id, "kwiu", 1, 5, 1, 2, "Freigabebedingungen (1 locker … 5 streng):") +
      '<div class="kwrow">' + b("kwiuk", "+ Kurzstrecke", id) + b("kwiup", "+ Pendeln", id) + b("kwiua", "+ Autobahn", id) + b("kwiu20", "+20 gemischt", id, true) + "</div>" +
      '<div class="kwbig" id="' + id + '-r"></div><svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 54"></svg><div class="kwstat small" id="' + id + '-s"></div><button class="link small" data-act="kwiur" data-id="' + id + '">Zurücksetzen</button>';
    H.kwiu(el(id).querySelector("input"));
  };
  function trip(id, t) {
    var S = ST[id], T = TRIP[t], strict = +el(id).querySelector("input").value, p = T[2] * (1.2 - 0.2 * strict);
    S.ign++; if (T[1]) S.d++; if (Math.random() < p) S.n++;
  }
  function drawIu(id) {
    var S = ST[id], r = S.d ? S.n / S.d : 0, X = function (v) { return 10 + Math.min(1, v) * 280; };
    el(id + "-r").innerHTML = (S.d ? fmt(r, 3) : "–") + '<span class="small mute"> IUMPR = ' + S.n + " ÷ " + S.d + "</span>";
    el(id + "-g").innerHTML = '<rect x="10" y="14" width="280" height="16" rx="8" class="kwtrack"/><rect x="10" y="14" width="' + (X(r) - 10).toFixed(1) + '" height="16" rx="8" class="' + (r >= 0.336 ? "kwgood" : r >= 0.1 ? "kwmid" : "kwlow") + '"/>' +
      [[0.1, "EU 0,1"], [0.336, "CARB 0,336"]].map(function (t) { return '<line x1="' + X(t[0]) + '" x2="' + X(t[0]) + '" y1="8" y2="36" class="kwref"/><text x="' + X(t[0]) + '" y="48" class="kwt" text-anchor="middle">' + t[1] + "</text>"; }).join("");
    el(id + "-s").innerHTML = "Zähler <b>" + S.n + "</b> · Nenner <b>" + S.d + "</b> · Zündzyklen <b>" + S.ign + "</b><br>" + (S.d < 5 ? "Fahre ein paar Runden." : r >= 0.336 ? "Schafft auch die strenge CARB-Quote." : r >= 0.1 ? "Schafft die EU-Mindestquote 0,1." : "Unter der Mindestquote: Freigabebedingungen lockern oder Monitor früher laufen lassen.") + " Kurzstrecken unter 10 Minuten zählen nicht für den Nenner.";
  }
  H.kwiu = function (inp) { el(inp.dataset.id + "-kwiuv").textContent = inp.value; drawIu(inp.dataset.id); };
  H.kwiuk = function (d) { trip(d.id, "k"); drawIu(d.id); }; H.kwiup = function (d) { trip(d.id, "p"); drawIu(d.id); }; H.kwiua = function (d) { trip(d.id, "a"); drawIu(d.id); };
  H.kwiu20 = function (d) { for (var i = 0; i < 20; i++) trip(d.id, ["k", "k", "p", "p", "a"][Math.floor(Math.random() * 5)]); drawIu(d.id); };
  H.kwiur = function (d) { ST[d.id] = { n: 0, d: 0, ign: 0 }; drawIu(d.id); };

  /* ---------- SAE-Stufen vergleichen ---------- */
  var SAE = [
    ["Keine Automatisierung", "Mensch", "Mensch", "Mensch", "–", "Warnsysteme, z. B. Spurverlassenswarnung"],
    ["Assistiert", "Mensch + System (längs oder quer)", "Mensch", "Mensch", "Begrenzt", "Abstandsregeltempomat"],
    ["Teilautomatisiert", "System (längs und quer)", "Mensch", "Mensch", "Begrenzt", "Spurführung mit Abstandsregelung"],
    ["Bedingt automatisiert", "System", "System", "Mensch nach Aufforderung", "Begrenzt (ODD)", "Stau- und Autobahnpilot nach UN R157"],
    ["Hochautomatisiert", "System", "System", "System", "Begrenzt (ODD)", "Robotaxi oder Shuttle in festem Gebiet"],
    ["Vollautomatisiert", "System", "System", "System", "Unbegrenzt", "Gibt es bisher nicht"]];
  W.sae = function (id) {
    el(id).innerHTML = '<div class="kwsae" role="group" aria-label="Stufe wählen">' + [0, 1, 2, 3, 4, 5].map(function (i) { return '<button class="btn kwb" data-act="kwsae" data-id="' + id + '" data-k="' + i + '">' + i + "</button>"; }).join("") + '</div><div id="' + id + '-t"></div>';
    H.kwsae({ id: id, k: "2" });
  };
  H.kwsae = function (d) {
    var i = +d.k, s = SAE[i], who = function (t) { return '<span class="' + (/System/.test(t) ? "sys" : /Mensch/.test(t) ? "hum" : "") + '">' + esc(t) + "</span>"; };
    [].forEach.call(el(d.id).querySelectorAll(".kwsae button"), function (x) { x.classList.toggle("primary", x.dataset.k === d.k); });
    el(d.id + "-t").innerHTML = '<div class="kwbig">Stufe ' + i + '<span class="small mute"> · ' + esc(s[0]) + "</span></div>" +
      '<div class="kwtab"><div>Lenken und Bremsen</div>' + who(s[1]) + "<div>Umgebung überwachen</div>" + who(s[2]) + "<div>Rückfallebene</div>" + who(s[3]) + "<div>Einsatzbereich</div><span>" + esc(s[4]) + "</span><div>Beispiel</div><span>" + esc(s[5]) + "</span></div>" +
      '<div class="kwinfo small">' + (i < 3 ? "Der Mensch fährt und muss ständig aufmerksam sein. Das ist Assistenz, keine Automatisierung." : i === 3 ? "Im Einsatzbereich darf sich der Mensch abwenden, muss aber nach Aufforderung rechtzeitig übernehmen." : "Kein Mensch muss eingreifen; das System erreicht bei Problemen selbst einen sicheren Zustand.") + "</div>";
  };
  /* ---------- Lambda: Sprungsonde, Breitbandsonde und Kat-Fenster (schematisch) ---------- */
  function jumpV(l) { return 0.45 - 0.4 * Math.tanh((l - 1) * 60); }
  function pumpRel(l) { return (l - 1) / l; }
  function convOx(l) { return 0.3 + 0.68 / (1 + Math.exp(-(l - 0.988) * 400)); }
  function convNox(l) { return 0.05 + 0.93 / (1 + Math.exp((l - 1.008) * 400)); }
  W.lambda = function (id) {
    el(id).innerHTML = range(id, "kwlam", 0.8, 1.2, 0.005, 1, "λ =") + '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 200"></svg>' +
      '<div class="kwlamv" id="' + id + '-v"></div><p class="small mute" style="margin:6px 0 0">Schematische Kurven zum Verständnis, keine Messdaten eines bestimmten Sensors.</p>';
    H.kwlam(el(id).querySelector("input"));
  };
  H.kwlam = function (inp) {
    var id = inp.dataset.id, l = +inp.value, X = function (v) { return 20 + (v - 0.8) / 0.4 * 270; };
    el(id + "-kwlamv").textContent = fmt(l, 3) + (l < 0.995 ? " (fett)" : l > 1.005 ? " (mager)" : " (stöchiometrisch)");
    function curve(f, y0, h) { var p = []; for (var v = 0.8; v <= 1.2001; v += 0.004) p.push(X(v).toFixed(1) + "," + (y0 - f(v) * h).toFixed(1)); return p.join(" "); }
    var g = '<rect x="' + X(0.993) + '" y="6" width="' + (X(1.007) - X(0.993)) + '" height="186" class="kwwin"/>' +
      '<text x="22" y="16" class="kwn">Sprungsonde (V)</text><polyline class="kwline" points="' + curve(function (v) { return jumpV(v) / 0.9; }, 70, 55) + '"/>' +
      '<text x="22" y="86" class="kwn">Breitband: Pumpstrom</text><line x1="20" x2="290" y1="118" y2="118" class="kwref"/><polyline class="kwline b2" points="' + curve(function (v) { return pumpRel(v) / 0.25; }, 118, 22) + '"/>' +
      '<text x="22" y="150" class="kwn">Kat-Umsatz</text><polyline class="kwline c1" points="' + curve(convOx, 192, 34) + '"/><polyline class="kwline c2" points="' + curve(convNox, 192, 34) + '"/>' +
      '<line x1="' + X(l) + '" x2="' + X(l) + '" y1="4" y2="196" class="kwcur"/>' +
      '<text x="20" y="200" class="kwt">0,8</text><text x="' + X(1) + '" y="200" class="kwt" text-anchor="middle">1,0</text><text x="290" y="200" class="kwt" text-anchor="end">1,2</text>';
    el(id + "-g").innerHTML = g;
    var ip = pumpRel(l);
    el(id + "-v").innerHTML = '<span><b>' + fmt(jumpV(l), 2) + " V</b>Sprungsonde</span><span><b>" + (Math.abs(ip) < 0.004 ? "≈ 0" : ip > 0 ? "+ positiv" : "− negativ") + "</b>Pumpstrom</span>" +
      '<span class="c1"><b>' + Math.round(convOx(l) * 100) + " %</b>CO/HC</span><span class=\"c2\"><b>" + Math.round(convNox(l) * 100) + " %</b>NOx</span>";
  };
  /* ---------- CI/CD-Pipeline-Simulator ---------- */
  var STG = { lint: ["Lint", 1], build: ["Build", 3], unit: ["Unit-Tests", 4], integ: ["Integration", 8], stage: ["Deploy Test", 3], e2e: ["End-to-End", 15], prod: ["Freigabe", 1] };
  var BUGS = [["", "Kein Fehler"], ["lint", "Tippfehler"], ["unit", "Logikfehler"], ["integ", "Schnittstellenfehler"], ["e2e", "Fehler in der Oberfläche"]];
  W.pipe = function (id) {
    ST[id] = { bug: "unit", fast: true, run: 0, res: null };
    el(id).innerHTML = '<div class="kwst" id="' + id + '-b"></div><div class="kwrow">' + b("kwpord", "Reihenfolge wechseln", id) + b("kwpgo", "▶ Commit pushen", id, true) + "</div>" +
      '<div class="kwpipe" id="' + id + '-p"></div><div class="kwinfo small" id="' + id + '-i" aria-live="polite"></div>';
    drawPipe(id);
  };
  function pipeOrder(S) { return S.fast ? ["lint", "build", "unit", "integ", "stage", "e2e", "prod"] : ["build", "stage", "e2e", "integ", "unit", "lint", "prod"]; }
  function drawPipe(id, upto, failAt) {
    var S = ST[id]; if (!el(id + "-b")) return;
    el(id + "-b").innerHTML = BUGS.map(function (x) { return '<span class="' + (S.bug === x[0] ? "on" : "") + '" data-act="kwpbug" data-id="' + id + '" data-k="' + x[0] + '" role="button" tabindex="0">' + x[1] + "</span>"; }).join("");
    var t = 0;
    el(id + "-p").innerHTML = pipeOrder(S).map(function (k, i) {
      t += STG[k][1]; var cls = upto === undefined || i > upto ? "" : k === failAt ? "bad" : "ok";
      return '<div class="kwps ' + cls + '"><b>' + STG[k][0] + "</b><small>" + STG[k][1] + " min · Σ " + t + "</small></div>";
    }).join('<span class="kwpa">›</span>');
  }
  H.kwpbug = function (d) { ST[d.id].bug = d.k; drawPipe(d.id); el(d.id + "-i").textContent = ""; };
  H.kwpord = function (d) { var S = ST[d.id]; S.fast = !S.fast; drawPipe(d.id); el(d.id + "-i").textContent = S.fast ? "Schnelle Prüfungen zuerst (fail fast)." : "Ungünstig: langsame Tests zuerst."; };
  H.kwpgo = function (d) {
    var S = ST[d.id], ord = pipeOrder(S), i = 0, t = 0, run = ++S.run;
    (function step() {
      if (S.run !== run || !el(d.id)) return;
      var k = ord[i]; t += STG[k][1];
      var fail = S.bug && k === S.bug;
      drawPipe(d.id, i, fail ? k : null);
      if (fail) { el(d.id + "-i").innerHTML = "❌ Gestoppt bei <b>" + STG[k][0] + "</b>. Feedback nach <b>" + t + " Minuten</b>." + (t > 10 ? " Zu spät: Wer schnelle Prüfungen zuerst laufen lässt, erfährt viele Fehler in wenigen Minuten." : " Schnelles Feedback: so soll es sein."); return; }
      if (++i < ord.length) setTimeout(step, 380); else el(d.id + "-i").innerHTML = "✅ Alles grün nach <b>" + t + " Minuten</b>. Dieses Artefakt ist auslieferbar." + (S.bug ? "" : "");
    })();
  };

  /* ---------- SLO- und Fehlerbudget-Rechner ---------- */
  W.slo = function (id) {
    ST[id] = { slo: 99.9, used: 0 };
    el(id).innerHTML = '<div class="kwsae">' + [99, 99.5, 99.9, 99.95, 99.99].map(function (v) { return '<button class="btn kwb" data-act="kwslo" data-id="' + id + '" data-k="' + v + '">' + String(v).replace(".", ",") + "</button>"; }).join("") + "</div>" +
      '<div class="kwbig" id="' + id + '-r"></div><svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 30"></svg>' +
      '<div class="kwrow">' + b("kwslo5", "+ Störung 5 min", id) + b("kwslo30", "+ Störung 30 min", id) + b("kwslor", "Neu", id) + '</div><div class="kwinfo small" id="' + id + '-i"></div>';
    drawSlo(id);
  };
  function drawSlo(id) {
    var S = ST[id], budget = 43200 * (100 - S.slo) / 100, left = budget - S.used, f = Math.max(0, Math.min(1, S.used / budget));
    [].forEach.call(el(id).querySelectorAll(".kwsae button"), function (x) { x.classList.toggle("primary", +x.dataset.k === S.slo); });
    el(id + "-r").innerHTML = fmt(budget, budget < 10 ? 2 : 1) + ' min<span class="small mute"> Fehlerbudget pro 30 Tage bei ' + String(S.slo).replace(".", ",") + " %</span>";
    el(id + "-g").innerHTML = '<rect x="0" y="6" width="300" height="18" rx="9" class="kwtrack"/><rect x="0" y="6" width="' + (f * 300).toFixed(1) + '" height="18" rx="9" class="' + (f >= 1 ? "kwlow" : f > 0.7 ? "kwmid" : "kwgood") + '"/>';
    el(id + "-i").innerHTML = "Verbraucht <b>" + fmt(S.used) + " min</b> · " + (left < 0 ? "überzogen um <b>" + fmt(-left, 1) : "übrig <b>" + fmt(left, 1)) + " min</b><br>" +
      (left < 0 ? "Budget überzogen: Jetzt hat Stabilität Vorrang, riskante Releases warten." : f > 0.7 ? "Budget wird knapp: vorsichtiger ausliefern." : "Genug Budget: Das Team darf Neues ausprobieren.");
  }
  H.kwslo = function (d) { ST[d.id].slo = +d.k; drawSlo(d.id); };
  H.kwslo5 = function (d) { ST[d.id].used += 5; drawSlo(d.id); }; H.kwslo30 = function (d) { ST[d.id].used += 30; drawSlo(d.id); };
  H.kwslor = function (d) { ST[d.id].used = 0; drawSlo(d.id); };

  /* ---------- Physik: Wurfparabel ---------- */
  function val(id, inp) { return +el(id).querySelector('[data-input="' + inp + '"]').value; }
  W.wurf = function (id) {
    el(id).innerHTML = range(id, "kwwa", 10, 80, 5, 45, "Winkel") + range(id, "kwwv", 5, 30, 1, 20, "Abwurfgeschwindigkeit") +
      '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 150"></svg><div class="kwstat" id="' + id + '-s"></div>';
    drawWurf(id);
  };
  function wpath(a, v) {
    var g = 9.81, r = a * Math.PI / 180, vx = v * Math.cos(r), vy = v * Math.sin(r), T = 2 * vy / g, pts = [];
    for (var i = 0; i <= 40; i++) { var t = T * i / 40; pts.push((10 + vx * t * 3).toFixed(1) + "," + (140 - (vy * t - g * t * t / 2) * 3).toFixed(1)); }
    return { pts: pts.join(" "), R: vx * T, H: vy * vy / (2 * g), T: T };
  }
  function drawWurf(id) {
    var a = val(id, "kwwa"), v = val(id, "kwwv"), w = wpath(a, v), ref = wpath(45, v);
    el(id + "-kwwav").textContent = a + "°"; el(id + "-kwwvv").textContent = v + " m/s";
    el(id + "-g").innerHTML = '<line x1="0" x2="300" y1="140" y2="140" class="kwbr"/>' + (a !== 45 ? '<polyline class="kwth" points="' + ref.pts + '"/>' : "") +
      '<polyline class="kwline" points="' + w.pts + '"/><circle class="kwdot" r="4" cx="10" cy="140"/>';
    el(id + "-s").innerHTML = "Weite <b>" + fmt(w.R, 1) + " m</b> · Gipfelhöhe <b>" + fmt(w.H, 1) + " m</b> · Flugzeit <b>" + fmt(w.T, 1) + " s</b>" +
      (a !== 45 ? '<br><span class="small mute">Gestrichelt: 45° mit gleicher Geschwindigkeit (' + fmt(ref.R, 1) + " m)</span>" : "");
  }
  H.kwwa = function (i) { drawWurf(i.dataset.id); }; H.kwwv = function (i) { drawWurf(i.dataset.id); };

  /* ---------- Physik: Fadenpendel ---------- */
  W.pendel = function (id) {
    ST[id] = { t0: performance.now() };
    el(id).innerHTML = range(id, "kwpl", 0.1, 3, 0.1, 1, "Pendellänge") + '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 170"></svg><div class="kwstat" id="' + id + '-s"></div>';
    H.kwpl(el(id).querySelector("input"));
    (function tick() { var e = el(id); if (!e) return; drawPendel(id); requestAnimationFrame(tick); })();
  };
  H.kwpl = function (inp) {
    var id = inp.dataset.id, L = +inp.value, S = ST[id];
    S.L = L; S.T = 2 * Math.PI * Math.sqrt(L / 9.81); S.t0 = performance.now();
    el(id + "-kwplv").textContent = fmt(L, 1) + " m";
    el(id + "-s").innerHTML = "Schwingungsdauer Erde <b>" + fmt(S.T, 2) + " s</b> · Mond <b>" + fmt(2 * Math.PI * Math.sqrt(L / 1.62), 2) + " s</b>" +
      '<br><span class="small mute">T = 2π · √(L ÷ g), unabhängig von der Masse</span>';
  };
  function drawPendel(id) {
    var S = ST[id], t = (performance.now() - S.t0) / 1000, ph = 0.35 * Math.cos(2 * Math.PI * t / S.T), len = 20 + S.L / 3 * 130;
    var x = 150 + len * Math.sin(ph), y = 10 + len * Math.cos(ph);
    el(id + "-g").innerHTML = '<line x1="110" x2="190" y1="10" y2="10" class="kwbr"/><line x1="150" y1="10" x2="150" y2="' + (10 + len) + '" class="kwref"/>' +
      '<line x1="150" y1="10" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="kwbr"/><circle class="kwdot" r="9" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '"/>';
  }

  /* ---------- Physik: Interferenz zweier Quellen ---------- */
  W.welle = function (id) {
    el(id).innerHTML = range(id, "kwid", 1, 6, 0.5, 3, "Abstand der Quellen (in Wellenlängen)") + range(id, "kwil", 8, 30, 1, 14, "Wellenlänge (Pixel)") +
      '<canvas class="kwcan" id="' + id + '-c" width="240" height="160"></canvas>';
    drawWelle(id);
  };
  function drawWelle(id) {
    var d = val(id, "kwid"), lam = val(id, "kwil"), c = el(id + "-c"), g = c.getContext("2d"), W_ = c.width, H_ = c.height, im = g.createImageData(W_, H_);
    el(id + "-kwidv").textContent = fmt(d, 1); el(id + "-kwilv").textContent = lam;
    var ac = col("--accent", "#2b8a3e"), m = /^#([0-9a-f]{6})$/i.exec(ac), R = m ? parseInt(m[1].slice(0, 2), 16) : 43, G = m ? parseInt(m[1].slice(2, 4), 16) : 138, B = m ? parseInt(m[1].slice(4, 6), 16) : 62;
    var s1 = W_ / 2 - d * lam / 2, s2 = W_ / 2 + d * lam / 2, k = 2 * Math.PI / lam;
    for (var y = 0; y < H_; y++) for (var x = 0; x < W_; x++) {
      var r1 = Math.hypot(x - s1, y + 2), r2 = Math.hypot(x - s2, y + 2), a1 = 1 / Math.sqrt(r1 + 8), a2 = 1 / Math.sqrt(r2 + 8);
      var I = (a1 * a1 + a2 * a2 + 2 * a1 * a2 * Math.cos(k * (r1 - r2))) / (4 * a1 * a2), v = Math.max(0, Math.min(1, I)), o = (y * W_ + x) * 4;
      im.data[o] = R; im.data[o + 1] = G; im.data[o + 2] = B; im.data[o + 3] = Math.round(v * 255);
    }
    g.clearRect(0, 0, W_, H_); g.putImageData(im, 0, 0);
    g.fillStyle = col("--fg", "#111"); [s1, s2].forEach(function (sx) { g.beginPath(); g.arc(sx, 3, 3, 0, 2 * Math.PI); g.fill(); });
  }
  H.kwid = function (i) { drawWelle(i.dataset.id); }; H.kwil = function (i) { drawWelle(i.dataset.id); };

  /* ---------- Physik: Ohmsches Gesetz ---------- */
  W.ohm = function (id) {
    el(id).innerHTML = range(id, "kwou", 0, 24, 1, 12, "Spannung U") + range(id, "kwor", 1, 100, 1, 10, "Widerstand R") +
      '<div class="kwbig" id="' + id + '-p"></div><svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 40"></svg>';
    drawOhm(id);
  };
  function drawOhm(id) {
    var U = val(id, "kwou"), R = val(id, "kwor"), I = U / R, P = U * I;
    el(id + "-kwouv").textContent = U + " V"; el(id + "-kworv").textContent = R + " Ω";
    el(id + "-p").innerHTML = "I = " + fmt(I, I < 1 ? 3 : 2) + ' A<span class="small mute">Leistung P = U · I = ' + fmt(P, P < 10 ? 2 : 1) + " W · Strom I = U ÷ R</span>";
    var f = Math.min(1, Math.sqrt(I / 24)), f2 = Math.min(1, Math.sqrt(P / 576));
    el(id + "-g").innerHTML = '<text x="0" y="12" class="kwt">Strom</text><rect x="40" y="3" width="260" height="12" rx="6" class="kwtrack"/><rect x="40" y="3" width="' + (f * 260).toFixed(1) + '" height="12" rx="6" class="kwbar"/>' +
      '<text x="0" y="34" class="kwt">Leistung</text><rect x="40" y="25" width="260" height="12" rx="6" class="kwtrack"/><rect x="40" y="25" width="' + (f2 * 260).toFixed(1) + '" height="12" rx="6" class="kwbar"/>';
  }
  H.kwou = function (i) { drawOhm(i.dataset.id); }; H.kwor = function (i) { drawOhm(i.dataset.id); };

  /* ---------- Physik: Brechung und Totalreflexion ---------- */
  W.brechung = function (id) {
    ST[id] = { up: false };
    el(id).innerHTML = '<div class="kwrow">' + b("kwbrd", "Luft → Wasser", id, true) + b("kwbru", "Wasser → Luft", id) + "</div>" + range(id, "kwba", 0, 85, 1, 40, "Einfallswinkel") +
      '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 200"></svg><div class="kwstat" id="' + id + '-s"></div>';
    drawBrech(id);
  };
  function drawBrech(id) {
    var S = ST[id], a = val(id, "kwba"), n1 = S.up ? 1.33 : 1, n2 = S.up ? 1 : 1.33, r = a * Math.PI / 180, sb = n1 * Math.sin(r) / n2, tot = sb > 1;
    el(id + "-kwbav").textContent = a + "°";
    [].forEach.call(el(id).querySelectorAll(".kwrow button"), function (x, i) { x.classList.toggle("primary", (i === 1) === S.up); });
    var cx = 150, cy = 100, L = 90, dir = 1;
    var ix = cx - L * Math.sin(r), iy = cy - dir * L * Math.cos(r), rx = cx + L * Math.sin(r), ry = iy;
    var h = '<rect x="0" y="' + (S.up ? 0 : 100) + '" width="300" height="100" class="kwarea"/><line x1="0" x2="300" y1="100" y2="100" class="kwbr"/><line x1="150" x2="150" y1="10" y2="190" class="kwref"/>' +
      '<text x="6" y="' + (S.up ? 94 : 16) + '" class="kwt">' + (S.up ? "Wasser" : "Luft") + '</text><text x="6" y="' + (S.up ? 116 : 194) + '" class="kwt">' + (S.up ? "Luft" : "Wasser") + "</text>" +
      '<line x1="' + ix.toFixed(1) + '" y1="' + iy.toFixed(1) + '" x2="150" y2="100" class="kwline"/>' +
      '<line x1="150" y1="100" x2="' + rx.toFixed(1) + '" y2="' + ry.toFixed(1) + '" class="' + (tot ? "kwline" : "kwth") + '"/>';
    var txt;
    if (tot) txt = "<b>Totalreflexion</b>: Das Licht kann nicht austreten (Grenzwinkel ≈ 48,8°).";
    else { var bb = Math.asin(sb), tx = cx + L * Math.sin(bb), ty = cy + dir * L * Math.cos(bb); h += '<line x1="150" y1="100" x2="' + tx.toFixed(1) + '" y2="' + ty.toFixed(1) + '" class="kwline"/>'; txt = "Gebrochen unter <b>" + fmt(bb * 180 / Math.PI, 1) + "°</b> zum Lot (" + (S.up ? "vom Lot weg" : "zum Lot hin") + ") · gestrichelt: reflektierter Anteil"; }
    el(id + "-g").innerHTML = h; el(id + "-s").innerHTML = txt;
  }
  H.kwba = function (i) { drawBrech(i.dataset.id); };
  H.kwbrd = function (d) { ST[d.id].up = false; drawBrech(d.id); }; H.kwbru = function (d) { ST[d.id].up = true; drawBrech(d.id); };

  /* ---------- Relativität: Lichtuhr (ruhend und bewegt) ---------- */
  W.lichtuhr = function (id) {
    ST[id] = { t0: performance.now() };
    el(id).innerHTML = range(id, "kwlu", 0, 0.95, 0.05, 0.6, "Geschwindigkeit der rechten Uhr") + '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 150"></svg><div class="kwstat" id="' + id + '-s"></div>';
    H.kwlu(el(id).querySelector("input"));
    (function tick() { if (!el(id)) return; drawLU(id); requestAnimationFrame(tick); })();
  };
  H.kwlu = function (inp) {
    var id = inp.dataset.id, b = +inp.value, S = ST[id], g = 1 / Math.sqrt(1 - b * b);
    S.b = b; S.g = g; S.t0 = performance.now();
    el(id + "-kwluv").textContent = fmt(b, 2) + " c";
    el(id + "-s").innerHTML = "γ = <b>" + fmt(g, 2) + "</b> · Während die ruhende Uhr 10-mal tickt, tickt die bewegte <b>" + fmt(10 / g, 1) + "</b>-mal" +
      '<br><span class="small mute">Das Licht ist in beiden Uhren gleich schnell, läuft rechts aber im Zickzack.</span>';
  };
  function drawLU(id) {
    var S = ST[id], t = (performance.now() - S.t0) / 1000, T0 = 2.4, h = 100, top = 25, bot = top + h;
    function y(T) { var f = (t % T) / T; return f < 0.5 ? bot - f * 2 * h : top + (f - 0.5) * 2 * h; }
    var y1 = y(T0), T1 = T0 * S.g, x0 = 160, span = 120, vx = S.b * 2 * h / T0, xs = x0 + ((t * vx) % span);
    var y2 = y(T1), trail = "", n = 40, px = -1;
    /* Spur des Lichts: Zickzack (Licht läuft für den ruhenden Beobachter schräg) */
    for (var i = n; i >= 0; i--) { var tt = t - i * 0.04; if (tt < 0) continue; var ff = (tt % T1) / T1, yy = ff < 0.5 ? bot - ff * 2 * h : top + (ff - 0.5) * 2 * h, xx = x0 + ((tt * vx) % span); trail += (px >= 0 && xx >= px ? "L" : "M") + xx.toFixed(1) + " " + yy.toFixed(1); px = xx; }
    el(id + "-g").innerHTML = '<text x="35" y="14" class="kwt">ruhend</text><text x="190" y="14" class="kwt">bewegt</text>' +
      '<line x1="30" x2="70" y1="' + top + '" y2="' + top + '" class="kwbr"/><line x1="30" x2="70" y1="' + bot + '" y2="' + bot + '" class="kwbr"/><circle class="kwdot" r="5" cx="50" cy="' + y1.toFixed(1) + '"/>' +
      '<path d="' + trail + '" class="kwline" style="opacity:.45;stroke-width:1.5"/>' +
      '<line x1="' + (xs - 20) + '" x2="' + (xs + 20) + '" y1="' + top + '" y2="' + top + '" class="kwbr"/><line x1="' + (xs - 20) + '" x2="' + (xs + 20) + '" y1="' + bot + '" y2="' + bot + '" class="kwbr"/><circle class="kwdot" r="5" cx="' + xs.toFixed(1) + '" cy="' + y2.toFixed(1) + '"/>';
  }

  /* ---------- Relativität: Zwillingsreise ---------- */
  var ZIELE = [["Proxima Centauri", 4.24], ["Sirius", 8.6], ["Wega", 25], ["Galaxienzentrum", 26000]];
  W.zwilling = function (id) {
    ST[id] = { z: 0 };
    el(id).innerHTML = '<div class="kwrow">' + ZIELE.map(function (z, i) { return '<button class="btn kwb" data-act="kwzz" data-id="' + id + '" data-z="' + i + '">' + z[0] + "</button>"; }).join("") + "</div>" +
      range(id, "kwzv", 0.1, 0.999, 0.001, 0.8, "Geschwindigkeit") + '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 64"></svg><div class="kwstat" id="' + id + '-s"></div>';
    drawZw(id);
  };
  function yrs(x) { return x >= 100 ? fmt(x, 0) : fmt(x, 1); }
  function drawZw(id) {
    var S = ST[id], z = ZIELE[S.z], v = val(id, "kwzv"), g = 1 / Math.sqrt(1 - v * v), te = 2 * z[1] / v, tr = te / g;
    el(id + "-kwzvv").textContent = fmt(v, 3) + " c";
    [].forEach.call(el(id).querySelectorAll(".kwrow button"), function (x, i) { x.classList.toggle("primary", i === S.z); });
    el(id + "-g").innerHTML = '<text x="0" y="12" class="kwt">Erde</text><rect x="70" y="3" width="230" height="12" rx="6" class="kwtrack"/><rect x="70" y="3" width="230" height="12" rx="6" class="kwbar"/>' +
      '<text x="0" y="34" class="kwt">Reisende</text><rect x="70" y="25" width="230" height="12" rx="6" class="kwtrack"/><rect x="70" y="25" width="' + Math.max(2, 230 * tr / te).toFixed(1) + '" height="12" rx="6" class="kwbar"/>' +
      '<text x="70" y="56" class="kwt">γ = ' + fmt(g, 2) + "</text>";
    el(id + "-s").innerHTML = "Hin und zurück zu " + z[0] + " (" + fmt(z[1], z[1] < 10 ? 2 : 0) + " Lichtjahre): Erde <b>" + yrs(te) + " Jahre</b> · an Bord <b>" + yrs(tr) + " Jahre</b>" +
      '<br><span class="small mute">Ohne Beschleunigungsphasen gerechnet.</span>';
  }
  H.kwzv = function (i) { drawZw(i.dataset.id); };
  H.kwzz = function (d) { ST[d.id].z = +d.z; drawZw(d.id); };

  /* ---------- Relativität: Uhren auf Satellitenbahnen ---------- */
  W.gps = function (id) {
    el(id).innerHTML = range(id, "kwgh", 0, 40000, 100, 20200, "Flughöhe") +
      '<div class="kwrow">' + [["ISS", 400], ["GPS", 20200], ["Geostationär", 35786]].map(function (p) { return '<button class="btn kwb" data-act="kwgp" data-id="' + id + '" data-h="' + p[1] + '">' + p[0] + "</button>"; }).join("") + "</div>" +
      '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 70"></svg><div class="kwbig" id="' + id + '-p"></div>';
    drawGps(id);
  };
  function drawGps(id) {
    var hkm = val(id, "kwgh"), GM = 3.986004e14, c2 = 8.98755e16, R = 6.371e6, r = R + hkm * 1000, day = 86400e6;
    var grav = GM / c2 * (1 / R - 1 / r) * day, vel = -GM / (2 * r * c2) * day, net = grav + vel, sc = 280 / 50;
    el(id + "-kwghv").textContent = fmt(hkm, 0) + " km";
    el(id + "-g").innerHTML = '<line x1="150" x2="150" y1="0" y2="70" class="kwref"/>' +
      '<rect x="150" y="6" width="' + (grav * sc / 2).toFixed(1) + '" height="14" rx="4" style="fill:#2f9e44"/><text x="154" y="32" class="kwt">Höhe: +' + fmt(grav, 1) + " µs</text>" +
      '<rect x="' + (150 + vel * sc / 2).toFixed(1) + '" y="40" width="' + (-vel * sc / 2).toFixed(1) + '" height="14" rx="4" style="fill:#e03131"/><text x="8" y="66" class="kwt">Geschwindigkeit: ' + fmt(vel, 1) + " µs</text>";
    el(id + "-p").innerHTML = (net >= 0 ? "+" : "") + fmt(net, 1) + ' µs pro Tag<span class="small mute">' + (Math.abs(net) < 0.5 ? "Beide Effekte heben sich fast auf." : net > 0 ? "Die Uhr geht vor. Ortsfehler ohne Korrektur: etwa " + fmt(net * 0.3, 1) + " km pro Tag." : "Die Uhr geht nach, die Geschwindigkeit überwiegt.") + "</span>";
  }
  H.kwgh = function (i) { drawGps(i.dataset.id); };
  H.kwgp = function (d) { var r = el(d.id).querySelector('[data-input="kwgh"]'); r.value = d.h; drawGps(d.id); };
  /* ---------- Quanten: Photoeffekt ---------- */
  var METALLE = [["Cäsium", 2.1], ["Kalium", 2.3], ["Zink", 4.3]];
  function lamCol(l) {
    if (l < 380) return "#8e7cc3"; if (l > 700) return "#a61e1e";
    var st = [[380, [120, 60, 200]], [440, [70, 70, 255]], [490, [0, 170, 230]], [530, [40, 180, 60]], [580, [230, 210, 0]], [620, [255, 120, 0]], [700, [220, 30, 30]]];
    for (var i = 1; i < st.length; i++) if (l <= st[i][0]) { var a = st[i - 1], z = st[i], t = (l - a[0]) / (z[0] - a[0]); return "rgb(" + a[1].map(function (v, k) { return Math.round(v + (z[1][k] - v) * t); }).join(",") + ")"; }
    return "#d00";
  }
  W.photo = function (id) {
    ST[id] = { m: 1 };
    el(id).innerHTML = '<div class="kwrow">' + METALLE.map(function (m, i) { return '<button class="btn kwb" data-act="kwphm" data-id="' + id + '" data-m="' + i + '">' + m[0] + "</button>"; }).join("") + "</div>" +
      range(id, "kwphl", 200, 750, 5, 450, "Wellenlänge") + range(id, "kwphi", 0, 100, 10, 50, "Helligkeit") +
      '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 130"></svg><div class="kwstat" id="' + id + '-s"></div>';
    drawPhoto(id);
  };
  function drawPhoto(id) {
    var S = ST[id], l = val(id, "kwphl"), I = val(id, "kwphi"), m = METALLE[S.m], E = 1240 / l, ek = E - m[1], c = lamCol(l);
    el(id + "-kwphlv").textContent = l + " nm" + (l < 380 ? " (UV)" : l > 700 ? " (Infrarot)" : "");
    el(id + "-kwphiv").textContent = I + " %";
    [].forEach.call(el(id).querySelectorAll(".kwrow button"), function (x, i) { x.classList.toggle("primary", i === S.m); });
    var h = '<rect x="10" y="20" width="26" height="40" rx="6" class="kwarea"/><text x="8" y="74" class="kwt">Lampe</text>';
    if (I > 0) h += '<polygon points="36,28 36,52 190,95 190,65" style="fill:' + c + ";opacity:" + (0.15 + 0.6 * I / 100).toFixed(2) + '"/>';
    h += '<rect x="190" y="50" width="16" height="70" rx="3" style="fill:#9aa0a6"/><text x="186" y="128" class="kwt">' + m[0] + "</text>";
    var n = ek > 0 ? Math.round(I / 10) : 0, len = ek > 0 ? 18 + 30 * Math.sqrt(ek / 4) : 0;
    for (var i = 0; i < n; i++) {
      var a = (-70 + 140 * (i + 0.5) / n) * Math.PI / 180, x0 = 208, y0 = 85, x1 = x0 + len * Math.cos(a), y1 = y0 + len * Math.sin(a) * 0.9;
      h += '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + x1.toFixed(1) + '" y2="' + y1.toFixed(1) + '" class="kwref"/><circle cx="' + x1.toFixed(1) + '" cy="' + y1.toFixed(1) + '" r="3.5" class="kwdot"/>';
    }
    el(id + "-g").innerHTML = h;
    var t = "Ein Photon: <b>" + fmt(E, 2) + " eV</b> · Austrittsarbeit " + m[0] + ": <b>" + fmt(m[1], 1) + " eV</b><br>";
    if (I === 0) t += "Kein Licht, keine Elektronen.";
    else if (ek <= 0) t += "<b>Keine Elektronen.</b> Ein Photon hat zu wenig Energie, egal wie hell die Lampe ist.";
    else t += "Elektronen lösen sich mit bis zu <b>" + fmt(ek, 2) + " eV</b> Bewegungsenergie. Mehr Helligkeit bedeutet mehr Elektronen, nicht schnellere.";
    el(id + "-s").innerHTML = t;
  }
  H.kwphl = function (i) { drawPhoto(i.dataset.id); }; H.kwphi = function (i) { drawPhoto(i.dataset.id); };
  H.kwphm = function (d) { ST[d.id].m = +d.m; drawPhoto(d.id); };

  /* ---------- Quanten: Doppelspalt mit einzelnen Teilchen ---------- */
  var SPB = 120;
  W.spalt = function (id) {
    el(id).innerHTML = '<canvas class="kwcan" id="' + id + '-c" width="600" height="320"></canvas><div class="kwstat" id="' + id + '-s"></div><div class="kwrow">' +
      b("kwsp1", "+1", id) + b("kwsp100", "+100", id) + b("kwsp1k", "+1.000", id, true) + b("kwspw", "Weg messen: aus", id) + b("kwspr", "Neu", id) + "</div>";
    ST[id] = { n: 0, w: false, bins: new Array(SPB).fill(0) }; drawSpalt(id, true);
  };
  function spInt(x, w) { var a = Math.PI * 1.15 * x, e = a === 0 ? 1 : Math.pow(Math.sin(a) / a, 2); return w ? e : e * Math.pow(Math.cos(Math.PI * 6 * x), 2); }
  function drawSpalt(id, clear, pts, last) {
    var S = ST[id], c = el(id + "-c"); if (!c) return; var g = c.getContext("2d"), Wc = c.width;
    if (clear) g.clearRect(0, 0, Wc, c.height);
    g.fillStyle = col("--accent", "#2b8a3e");
    (pts || []).forEach(function (p) { g.fillRect(p[0] * Wc - 1, p[1] - 1, 2.4, 2.4); });
    if (last) { g.fillStyle = "#e03131"; g.beginPath(); g.arc(last[0] * Wc, last[1], 5, 0, 7); g.fill(); }
    g.clearRect(0, 236, Wc, 84);
    var max = Math.max.apply(null, S.bins.concat([1])), bw = Wc / SPB;
    g.fillStyle = col("--mute", "#888");
    for (var i = 0; i < SPB; i++) { var hh = S.bins[i] / max * 78; g.fillRect(i * bw + 1, 318 - hh, bw - 2, hh); }
    el(id + "-s").innerHTML = "<b>" + fmt(S.n) + "</b> Teilchen · " + (S.w ? "Weg wird gemessen: kein Streifenmuster" : "Weg unbekannt: Interferenz möglich") + (S.n < 50 ? '<br><span class="small mute">Einzelne Treffer wirken zufällig. Schicke mehr Teilchen.</span>' : "");
  }
  function shoot(id, k) {
    var S = ST[id], pts = [], p;
    for (var i = 0; i < k; i++) {
      var x; do { x = Math.random() * 2 - 1; } while (Math.random() > spInt(x, S.w));
      p = [(x + 1) / 2, 6 + Math.random() * 222]; pts.push(p);
      S.bins[Math.min(SPB - 1, Math.floor((x + 1) / 2 * SPB))]++; S.n++;
    }
    if (k === 1) drawSpalt(id, false, [], p); else drawSpalt(id, false, pts);
  }
  H.kwsp1 = function (d) { shoot(d.id, 1); }; H.kwsp100 = function (d) { shoot(d.id, 100); }; H.kwsp1k = function (d) { shoot(d.id, 1000); };
  H.kwspr = function (d) { var S = ST[d.id]; S.n = 0; S.bins = new Array(SPB).fill(0); drawSpalt(d.id, true); };
  H.kwspw = function (d, t) { var S = ST[d.id]; S.w = !S.w; t.textContent = "Weg messen: " + (S.w ? "an" : "aus"); t.classList.toggle("primary", S.w); H.kwspr(d); };

  /* ---------- Quanten: Tunneleffekt ---------- */
  W.tunnel = function (id) {
    ST[id] = { v: 1 };
    el(id).innerHTML = '<div class="kwrow">' + b("kwtu1", "Barriere 1 eV", id, true) + b("kwtu4", "4,5 eV (Rastertunnelmikroskop)", id) + "</div>" +
      range(id, "kwtd", 0.1, 1, 0.05, 0.3, "Dicke der Barriere") + '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 130"></svg><div class="kwstat" id="' + id + '-s"></div>';
    drawTunnel(id);
  };
  function grossZahl(x) {
    if (x < 1e6) return fmt(x, 0);
    if (x < 1e9) return fmt(x / 1e6, 1) + " Millionen";
    if (x < 1e12) return fmt(x / 1e9, 1) + " Milliarden";
    return fmt(x / 1e12, 1) + " Billionen";
  }
  function drawTunnel(id) {
    var S = ST[id], d = val(id, "kwtd"), kap = 5.123e9 * Math.sqrt(S.v), T = Math.exp(-2 * kap * d * 1e-9), A = 34, y0 = 78, x0 = 90, px = 130, x1 = x0 + d * px, lam = 30;
    el(id + "-kwtdv").textContent = fmt(d, 2) + " nm";
    [].forEach.call(el(id).querySelectorAll(".kwrow button"), function (x, i) { x.classList.toggle("primary", (i === 1) === (S.v > 1)); });
    var h = '<rect x="' + x0 + '" y="8" width="' + (x1 - x0).toFixed(1) + '" height="114" class="kwarea"/><text x="' + (x0 + 2) + '" y="128" class="kwt">Barriere</text><line x1="0" x2="300" y1="' + y0 + '" y2="' + y0 + '" class="kwref"/>';
    var p1 = [], p2 = [], p3 = [], x;
    for (x = 0; x <= x0; x += 1) p1.push(x + "," + (y0 - A * Math.cos(2 * Math.PI * (x - x0) / lam)).toFixed(1));
    for (x = x0; x <= x1; x += 1) p2.push(x.toFixed(1) + "," + (y0 - A * Math.exp(-kap * (x - x0) / px * 1e-9)).toFixed(1));
    var a2 = A * Math.sqrt(T);
    for (x = x1; x <= 300; x += 1) p3.push(x.toFixed(1) + "," + (y0 - a2 * Math.cos(2 * Math.PI * (x - x1) / lam)).toFixed(1));
    h += '<polyline points="' + p1.join(" ") + '" class="kwline"/><polyline points="' + p2.join(" ") + '" class="kwline"/><polyline points="' + p3.join(" ") + '" class="kwline"/>';
    el(id + "-g").innerHTML = h;
    var t = "Durchlasswahrscheinlichkeit ≈ <b>" + (T >= 0.001 ? pct(T, T >= 0.1 ? 0 : 1) : "unter 0,1 %") + "</b> · etwa <b>1 von " + grossZahl(1 / T) + "</b> Elektronen kommt durch";
    t += '<br><span class="small mute">Elektron ' + (S.v > 1 ? "4,5" : "1") + " eV unter der Barrierenhöhe; Näherung T ≈ e^(−2κd).</span>";
    el(id + "-s").innerHTML = t;
  }
  H.kwtd = function (i) { drawTunnel(i.dataset.id); };
  H.kwtu1 = function (d) { ST[d.id].v = 1; drawTunnel(d.id); }; H.kwtu4 = function (d) { ST[d.id].v = 4.5; drawTunnel(d.id); };
  /* ---------- DevOps: Canary-Release begrenzt den Schaden ---------- */
  W.canary = function (id) {
    el(id).innerHTML = range(id, "kwcy", 1, 100, 1, 5, "Erste Stufe") + '<div class="kwrow">' +
      [["1 %", 1], ["5 %", 5], ["25 %", 25], ["Alle auf einmal", 100]].map(function (p) { return '<button class="btn kwb" data-act="kwcyp" data-id="' + id + '" data-p="' + p[1] + '">' + p[0] + "</button>"; }).join("") + "</div>" +
      '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 124"></svg><div class="kwbig" id="' + id + '-p"></div>';
    drawCanary(id);
  };
  function drawCanary(id) {
    var p = val(id, "kwcy"), h = "";
    el(id + "-kwcyv").textContent = p + " %";
    [].forEach.call(el(id).querySelectorAll(".kwrow button"), function (x) { x.classList.toggle("primary", +x.dataset.p === p); });
    for (var i = 0; i < 100; i++) { var x = 30 + (i % 20) * 12.5, y = 12 + Math.floor(i / 20) * 22; h += '<circle cx="' + x + '" cy="' + y + '" r="4.6" ' + (i < p ? 'style="fill:#e03131"' : 'class="kwarea"') + "/>"; }
    h += '<text x="30" y="120" class="kwt">1 Punkt = 1 % der Nutzer · rot = fehlerhaftes Update</text>';
    el(id + "-g").innerHTML = h;
    el(id + "-p").innerHTML = fmt(p * 10000) + ' betroffen<span class="small mute">von 1.000.000 Nutzern. ' + (p >= 100 ? "Ohne Staffelung trifft der Fehler sofort alle." : "Die Überwachung stoppt das Ausrollen nach der ersten Stufe; " + fmt(1e6 - p * 10000) + " Nutzer bleiben verschont.") + "</span>";
  }
  H.kwcy = function (i) { drawCanary(i.dataset.id); };
  H.kwcyp = function (d) { el(d.id).querySelector('[data-input="kwcy"]').value = d.p; drawCanary(d.id); };
  /* ---------- Wahrscheinlichkeit: „mindestens einmal“ ---------- */
  W.mind = function (id) {
    el(id).innerHTML = '<div class="kwrow">' + [["Eine Sechs", 16.7], ["Sechserpasch", 2.8], ["1 % Risiko", 1]].map(function (x) { return '<button class="btn kwb" data-act="kwmdp" data-id="' + id + '" data-p="' + x[1] + '">' + x[0] + "</button>"; }).join("") + "</div>" +
      range(id, "kwmdq", 0.5, 50, 0.1, 16.7, "Chance pro Versuch") + range(id, "kwmdn", 1, 200, 1, 4, "Anzahl Versuche") +
      '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 120"></svg><div class="kwbig" id="' + id + '-p"></div>';
    drawMind(id);
  };
  function drawMind(id) {
    var q = val(id, "kwmdq") / 100, n = val(id, "kwmdn"), P = 1 - Math.pow(1 - q, n), pts = [];
    el(id + "-kwmdqv").textContent = fmt(q * 100, 1) + " %"; el(id + "-kwmdnv").textContent = n;
    [].forEach.call(el(id).querySelectorAll(".kwrow button"), function (x) { x.classList.toggle("primary", Math.abs(+x.dataset.p - q * 100) < 0.05); });
    for (var k = 0; k <= 200; k += 2) pts.push((20 + k * 1.35).toFixed(1) + "," + (105 - 95 * (1 - Math.pow(1 - q, k))).toFixed(1));
    var x = 20 + n * 1.35, y = 105 - 95 * P;
    el(id + "-g").innerHTML = '<line x1="20" x2="290" y1="105" y2="105" class="kwref"/><line x1="20" x2="290" y1="57.5" y2="57.5" class="kwref"/><text x="0" y="13" class="kwt">100 %</text><text x="0" y="60" class="kwt">50 %</text><text x="270" y="116" class="kwt">200</text>' +
      '<polyline points="' + pts.join(" ") + '" class="kwline"/><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="5" class="kwdot"/>';
    el(id + "-p").innerHTML = pct(P) + '<span class="small mute">Chance auf mindestens einen Treffer = 1 − (1 − ' + fmt(q, 3) + ")<sup>" + n + "</sup>. Einfach addiert wären es " + fmt(n * q * 100, 0) + (n * q >= 1 ? " %, also unmöglich." : " %.") + "</span>";
  }
  H.kwmdq = function (i) { drawMind(i.dataset.id); }; H.kwmdn = function (i) { drawMind(i.dataset.id); };
  H.kwmdp = function (d) { el(d.id).querySelector('[data-input="kwmdq"]').value = d.p; drawMind(d.id); };

  /* ---------- Wahrscheinlichkeit: Serien in echtem Zufall ---------- */
  function longRun(a) { var best = 1, cur = 1, at = 0, s = 0; for (var i = 1; i < a.length; i++) { if (a[i] === a[i - 1]) cur++; else { cur = 1; } if (cur > best) { best = cur; at = i - cur + 1; } } return { len: best, at: at }; }
  W.serie = function (id) {
    ST[id] = { tot: 0, hit: 0 };
    el(id).innerHTML = '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 150"></svg><div class="kwstat" id="' + id + '-s"></div><div class="kwrow">' + b("kwsr1", "100 neue Würfe", id, true) + b("kwsr100", "+1.000 Folgen", id) + "</div>";
    H.kwsr1({ id: id });
  };
  H.kwsr1 = function (d) {
    var a = [], i; for (i = 0; i < 100; i++) a.push(Math.random() < 0.5 ? 1 : 0);
    var r = longRun(a), S = ST[d.id], h = "";
    S.tot++; if (r.len >= 6) S.hit++;
    for (i = 0; i < 100; i++) { var x = 12 + (i % 20) * 14, y = 12 + Math.floor(i / 20) * 26, run = i >= r.at && i < r.at + r.len;
      h += '<circle cx="' + x + '" cy="' + y + '" r="6" style="fill:' + (a[i] ? "#1c7ed6" : "#f59f00") + (run ? ";stroke:#e03131;stroke-width:3" : "") + '"/>'; }
    h += '<text x="12" y="146" class="kwt">blau = Kopf · orange = Zahl · rot umrandet: längste Serie</text>';
    el(d.id + "-g").innerHTML = h; serieStat(d.id, r.len);
  };
  H.kwsr100 = function (d) {
    var S = ST[d.id]; for (var k = 0; k < 1000; k++) { var a = []; for (var i = 0; i < 100; i++) a.push(Math.random() < 0.5 ? 1 : 0); S.tot++; if (longRun(a).len >= 6) S.hit++; }
    serieStat(d.id, null);
  };
  function serieStat(id, len) {
    var S = ST[id];
    el(id + "-s").innerHTML = (len ? "Längste Serie in dieser Folge: <b>" + len + "</b><br>" : "") + "Folgen mit einer Serie von 6 oder mehr: <b>" + fmt(S.hit) + " von " + fmt(S.tot) + "</b> (" + pct(S.hit / S.tot, 0) + ")" +
      '<br><span class="small mute">Ausgedachte Folgen haben fast nie so lange Serien.</span>';
  }

  /* ---------- Wahrscheinlichkeit: zentraler Grenzwertsatz ---------- */
  var ZB = 50;
  W.zgs = function (id) {
    ST[id] = { n: 1, bins: new Array(ZB).fill(0), cnt: 0, sum: 0, sq: 0 };
    el(id).innerHTML = '<div class="kwrow">' + [1, 2, 5, 30].map(function (n) { return '<button class="btn kwb" data-act="kwzn" data-id="' + id + '" data-n="' + n + '">' + (n === 1 ? "1 Würfel" : "Schnitt aus " + n) + "</button>"; }).join("") + "</div>" +
      '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 130"></svg><div class="kwstat" id="' + id + '-s"></div><div class="kwrow">' + b("kwzgo", "+1.000 Durchgänge", id, true) + "</div>";
    H.kwzgo({ id: id });
  };
  H.kwzn = function (d) { ST[d.id] = { n: +d.n, bins: new Array(ZB).fill(0), cnt: 0, sum: 0, sq: 0 }; H.kwzgo(d); };
  H.kwzgo = function (d) {
    var S = ST[d.id];
    for (var k = 0; k < 1000; k++) { var t = 0; for (var i = 0; i < S.n; i++) t += 1 + Math.floor(Math.random() * 6); var m = t / S.n; S.bins[Math.min(ZB - 1, Math.floor((m - 1) / 5 * ZB))]++; S.cnt++; S.sum += m; S.sq += m * m; }
    var max = Math.max.apply(null, S.bins), h = '<line x1="10" x2="290" y1="112" y2="112" class="kwref"/>';
    for (var j = 0; j < ZB; j++) { var hh = S.bins[j] / max * 100; if (hh > 0) h += '<rect x="' + (10 + j * 5.6).toFixed(1) + '" y="' + (112 - hh).toFixed(1) + '" width="4.8" height="' + hh.toFixed(1) + '" class="kwbar"/>'; }
    for (var v = 1; v <= 6; v++) h += '<text x="' + (8 + (v - 1) / 5 * 280) + '" y="126" class="kwt">' + v + "</text>";
    el(d.id + "-g").innerHTML = h;
    [].forEach.call(el(d.id).querySelectorAll('[data-act="kwzn"]'), function (x) { x.classList.toggle("primary", +x.dataset.n === S.n); });
    var mean = S.sum / S.cnt, sd = Math.sqrt(Math.max(0, S.sq / S.cnt - mean * mean));
    el(d.id + "-s").innerHTML = fmt(S.cnt) + " Durchgänge · Mittel <b>" + fmt(mean, 2) + "</b> · Streuung <b>" + fmt(sd, 2) + "</b> (Theorie 1,71 ÷ √" + S.n + " = " + fmt(1.708 / Math.sqrt(S.n), 2) + ")";
  };

  /* ---------- Wahrscheinlichkeit: Was 95 % Konfidenz bedeutet ---------- */
  function randn() { var u = 1 - Math.random(), v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  W.ki95 = function (id) {
    ST[id] = { n: 1000, list: [], tot: 0, hit: 0 };
    el(id).innerHTML = '<div class="kwrow">' + [100, 1000].map(function (n) { return '<button class="btn kwb" data-act="kwkin" data-id="' + id + '" data-n="' + n + '">' + fmt(n) + " Befragte</button>"; }).join("") + "</div>" +
      '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 170"></svg><div class="kwstat" id="' + id + '-s"></div><div class="kwrow">' + b("kwki", "+20 Umfragen", id, true) + "</div>";
    H.kwki({ id: id });
  };
  H.kwkin = function (d) { ST[d.id] = { n: +d.n, list: [], tot: 0, hit: 0 }; H.kwki(d); };
  H.kwki = function (d) {
    var S = ST[d.id], TRUE = 0.4;
    for (var k = 0; k < 20; k++) {
      var x = 0; for (var i = 0; i < S.n; i++) if (Math.random() < TRUE) x++;
      var ph = x / S.n, se = Math.sqrt(ph * (1 - ph) / S.n), lo = ph - 1.96 * se, hi = ph + 1.96 * se, ok = lo <= TRUE && TRUE <= hi;
      S.list.push([lo, hi, ok]); S.tot++; if (ok) S.hit++;
    }
    S.list = S.list.slice(-20);
    function X(v) { return 150 + (v - TRUE) * (S.n === 100 ? 600 : 1800); }
    var h = '<line x1="150" x2="150" y1="0" y2="160" style="stroke:var(--fg);stroke-width:1.5"/><text x="154" y="168" class="kwt">wahrer Wert 40 %</text>';
    S.list.forEach(function (r, i) { var y = 6 + i * 7.6; h += '<line x1="' + Math.max(2, X(r[0])).toFixed(1) + '" x2="' + Math.min(298, X(r[1])).toFixed(1) + '" y1="' + y + '" y2="' + y + '" style="stroke:' + (r[2] ? "var(--accent)" : "#e03131") + ';stroke-width:3;stroke-linecap:round"/>'; });
    el(d.id + "-g").innerHTML = h;
    [].forEach.call(el(d.id).querySelectorAll('[data-act="kwkin"]'), function (x) { x.classList.toggle("primary", +x.dataset.n === S.n); });
    el(d.id + "-s").innerHTML = "Intervalle mit dem wahren Wert: <b>" + fmt(S.hit) + " von " + fmt(S.tot) + "</b> (" + pct(S.hit / S.tot, 0) + ") · rot: daneben" +
      '<br><span class="small mute">Bei 1.000 Befragten ist jedes Intervall etwa ±3 Punkte breit, bei 100 etwa ±10.</span>';
  };

  /* ---------- Wahrscheinlichkeit: viele Tests, falsche Treffer ---------- */
  W.phack = function (id) {
    ST[id] = { tot: 0, hit: 0 };
    el(id).innerHTML = '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 96"></svg><div class="kwstat" id="' + id + '-s"></div><div class="kwrow">' + b("kwph", "20 wirkungslose Mittel testen", id, true) + b("kwph100", "+100 Studien", id) + "</div>";
    H.kwph({ id: id });
  };
  function phRun(S) { var ps = [], any = false; for (var i = 0; i < 20; i++) { var p = Math.random(); ps.push(p); if (p < 0.05) any = true; } S.tot++; if (any) S.hit++; return ps; }
  H.kwph = function (d) {
    var S = ST[d.id], ps = phRun(S), h = "";
    ps.forEach(function (p, i) { var x = 4 + (i % 10) * 29.4, y = 4 + Math.floor(i / 10) * 44, sig = p < 0.05;
      h += '<rect x="' + x.toFixed(1) + '" y="' + y + '" width="26" height="38" rx="6" style="fill:' + (sig ? "#e03131" : "var(--soft)") + '"/><text x="' + (x + 13).toFixed(1) + '" y="' + (y + 24) + '" text-anchor="middle" style="font-size:8.5px;fill:' + (sig ? "#fff" : "var(--mute)") + '">' + fmt(p, 2) + "</text>"; });
    el(d.id + "-g").innerHTML = h; phStat(d.id, ps.filter(function (p) { return p < 0.05; }).length);
  };
  H.kwph100 = function (d) { var S = ST[d.id]; for (var k = 0; k < 100; k++) phRun(S); phStat(d.id, null); };
  function phStat(id, n) {
    var S = ST[id];
    el(id + "-s").innerHTML = (n !== null ? (n ? "<b>" + n + " Scheintreffer</b> mit p < 0,05, obwohl kein Mittel wirkt.<br>" : "Diesmal kein Scheintreffer.<br>") : "") +
      "Studien mit mindestens einem Scheintreffer: <b>" + fmt(S.hit) + " von " + fmt(S.tot) + "</b> (" + pct(S.hit / S.tot, 0) + "; Theorie 64 %)";
  }
  /* ======================= KI-Kurs ======================= */
  function seeded(n) { var x = n; return function () { x = (x * 16807) % 2147483647; return (x - 1) / 2147483646; }; }
  function gauss(r) { var u = 0, v = 0; while (!u) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function sup(e) { return String(e).split("").map(function (c) { return "⁰¹²³⁴⁵⁶⁷⁸⁹⁻"["0123456789-".indexOf(c)]; }).join(""); }
  function sci(x) { var e = Math.floor(Math.log10(x)), m = x / Math.pow(10, e); return fmt(m, 1) + " · 10" + sup(e); }

  /* ---------- KI: Overfitting mit Polynomen ---------- */
  function polyFit(xs, ys, deg) {
    var n = deg + 1, A = [], i, j, k;
    for (i = 0; i < n; i++) { A.push([]); for (j = 0; j <= n; j++) A[i].push(0); }
    xs.forEach(function (x, t) { var p = []; for (i = 0; i < n; i++) p.push(Math.pow(x, i)); for (i = 0; i < n; i++) { for (j = 0; j < n; j++) A[i][j] += p[i] * p[j]; A[i][n] += p[i] * ys[t]; } });
    for (i = 0; i < n; i++) A[i][i] += 1e-9;
    for (i = 0; i < n; i++) { var m = i; for (k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k; var tmp = A[i]; A[i] = A[m]; A[m] = tmp;
      for (k = i + 1; k < n; k++) { var f = A[k][i] / A[i][i]; for (j = i; j <= n; j++) A[k][j] -= f * A[i][j]; } }
    var c = []; for (i = n - 1; i >= 0; i--) { var sm = A[i][n]; for (j = i + 1; j < n; j++) sm -= A[i][j] * c[j]; c[i] = sm / A[i][i]; }
    return function (x) { var y = 0; for (var q = 0; q < n; q++) y += c[q] * Math.pow(x, q); return y; };
  }
  W.overfit = function (id) {
    var r = seeded(7), f = function (x) { return Math.sin(x * 2.6); }, tr = [], te = [], i;
    for (i = 0; i < 12; i++) { var x = -1 + 2 * (i + 0.5) / 12 + (r() - 0.5) * 0.08; tr.push([x, f(x) + gauss(r) * 0.22]); }
    for (i = 0; i < 12; i++) { var z = -0.95 + 1.9 * r(); te.push([z, f(z) + gauss(r) * 0.22]); }
    ST[id] = { tr: tr, te: te };
    el(id).innerHTML = '<div class="kwrow">' + [[1, "Zu einfach"], [3, "Passend"], [11, "Zu genau"]].map(function (x) { return '<button class="btn kwb" data-act="kwofp" data-id="' + id + '" data-v="' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div>" +
      range(id, "kwofd", 1, 11, 1, 1, "Komplexität (Grad des Polynoms)") + '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 170"></svg>' +
      '<div class="kwleg"><span class="fp">Trainingsdaten</span><span class="tp">Testdaten (nie gesehen)</span></div><div class="kwstat" id="' + id + '-s"></div>';
    drawOverfit(id);
  };
  function drawOverfit(id) {
    var S = ST[id], d = val(id, "kwofd"), g = polyFit(S.tr.map(function (p) { return p[0]; }), S.tr.map(function (p) { return p[1]; }), d);
    var X = function (x) { return 150 + x * 140; }, Y = function (y) { return 85 - y * 52; }, pts = [], x;
    el(id + "-kwofdv").textContent = d;
    [].forEach.call(el(id).querySelectorAll(".kwrow button"), function (b) { b.classList.toggle("primary", +b.dataset.v === d); });
    for (x = -1; x <= 1.0001; x += 0.01) pts.push(X(x).toFixed(1) + "," + Math.max(-20, Math.min(190, Y(g(x)))).toFixed(1));
    var mse = function (a) { return a.reduce(function (s, p) { return s + Math.pow(g(p[0]) - p[1], 2); }, 0) / a.length; };
    var h = '<line x1="10" x2="290" y1="85" y2="85" class="kwref"/><polyline points="' + pts.join(" ") + '" class="kwline"/>';
    S.tr.forEach(function (p) { h += '<circle cx="' + X(p[0]).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="4" fill="#4dabf7"/>'; });
    S.te.forEach(function (p) { h += '<rect x="' + (X(p[0]) - 3.5).toFixed(1) + '" y="' + (Y(p[1]) - 3.5).toFixed(1) + '" width="7" height="7" fill="#e03131"/>'; });
    el(id + "-g").innerHTML = h;
    var a = mse(S.tr), b2 = mse(S.te);
    el(id + "-s").innerHTML = "Fehler Training: <b>" + fmt(a, 3) + "</b> · Fehler Test: <b>" + (b2 > 99 ? "über 99" : fmt(b2, 3)) + "</b><br>" +
      '<span class="small mute">' + (d <= 1 ? "Underfitting: Selbst die Trainingsdaten werden schlecht getroffen." : d >= 8 ? "Overfitting: Training fast perfekt, bei neuen Daten liegt die Kurve daneben." : "Gute Generalisierung: Beide Fehler sind klein.") + "</span>";
  }
  H.kwofd = function (i) { drawOverfit(i.dataset.id); };
  H.kwofp = function (d) { el(d.id).querySelector('[data-input="kwofd"]').value = d.v; drawOverfit(d.id); };

  /* ---------- KI: Embeddings als Orte (vereinfachte 2D-Karte) ---------- */
  var EMB = { "Mann": [-0.9, -0.5], "Frau": [-0.9, 0.35], "König": [0.55, -0.45], "Königin": [0.55, 0.4], "Junge": [-1.95, -0.55], "Mädchen": [-1.95, 0.3],
    "Paris": [1.2, -1.15], "Frankreich": [0.25, -1.2], "Rom": [1.25, -1.6], "Italien": [0.3, -1.65], "Hund": [-0.6, 1.3], "Katze": [-0.15, 1.45], "Welpe": [-1.4, 1.2] };
  var ANA = [["König", "Mann", "Frau"], ["Paris", "Frankreich", "Italien"], ["Welpe", "Hund", "Katze"]];
  W.embed = function (id) {
    ST[id] = { k: 0 };
    el(id).innerHTML = '<div class="kwrow">' + ANA.map(function (a, i) { return '<button class="btn kwb" data-act="kwemb" data-id="' + id + '" data-k="' + i + '">' + a[0] + " − " + a[1] + " + " + a[2] + "</button>"; }).join("") + "</div>" +
      '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 200"></svg><div class="kwstat" id="' + id + '-s"></div>';
    H.kwemb({ id: id, k: 0 });
  };
  H.kwemb = function (d) {
    var a = ANA[+d.k], P = function (w) { return [150 + EMB[w][0] * 70, 100 - EMB[w][1] * 50]; };
    var v = [EMB[a[0]][0] - EMB[a[1]][0] + EMB[a[2]][0], EMB[a[0]][1] - EMB[a[1]][1] + EMB[a[2]][1]];
    var best = null, bd = 1e9; Object.keys(EMB).forEach(function (w) { if (a.indexOf(w) >= 0) return; var dd = Math.hypot(EMB[w][0] - v[0], EMB[w][1] - v[1]); if (dd < bd) { bd = dd; best = w; } });
    [].forEach.call(el(d.id).querySelectorAll(".kwrow button"), function (b) { b.classList.toggle("primary", b.dataset.k === String(d.k)); });
    var h = '<defs><marker id="' + d.id + '-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" class="kwah"/></marker></defs>';
    Object.keys(EMB).forEach(function (w) { var p = P(w), on = a.indexOf(w) >= 0 || w === best;
      h += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (on ? 4.5 : 3) + '" class="' + (on ? "kwdot" : "kwah") + '"/><text x="' + (p[0] + 6) + '" y="' + (p[1] + 3) + '" class="' + (on ? "kwn" : "kwt") + '">' + w + "</text>"; });
    var p1 = P(a[1]), p2 = P(a[2]), p0 = P(a[0]), pr = [150 + v[0] * 70, 100 - v[1] * 50];
    h += '<line x1="' + p1[0] + '" y1="' + p1[1] + '" x2="' + p2[0] + '" y2="' + p2[1] + '" stroke="#e07c00" stroke-width="2" marker-end="url(#' + d.id + '-ah)"/>';
    h += '<line x1="' + p0[0] + '" y1="' + p0[1] + '" x2="' + pr[0] + '" y2="' + pr[1] + '" stroke="#e07c00" stroke-width="2" stroke-dasharray="4 3" marker-end="url(#' + d.id + '-ah)"/>';
    el(d.id + "-g").innerHTML = h;
    el(d.id + "-s").innerHTML = "Gleiche Richtung wie von <b>" + a[1] + "</b> zu <b>" + a[2] + "</b>, angesetzt bei <b>" + a[0] + "</b>: Nächstes Wort ist <b>" + best + "</b>." +
      '<br><span class="small mute">Vereinfachte Karte mit ausgedachten Orten. Echte Embeddings haben Hunderte Dimensionen, das Prinzip ist dasselbe.</span>';
  };

  /* ---------- KI: Gradientenabstieg und Lernrate ---------- */
  W.gd = function (id) {
    el(id).innerHTML = '<div class="kwrow">' + [[0.05, "Zu klein"], [0.3, "Gut"], [0.95, "Zu groß"], [1.05, "Viel zu groß"]].map(function (x) { return '<button class="btn kwb" data-act="kwgdp" data-id="' + id + '" data-v="' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div>" +
      range(id, "kwgdl", 0.01, 1.1, 0.01, 0.3, "Lernrate") + '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 160"></svg><div class="kwstat" id="' + id + '-s"></div>';
    drawGd(id);
  };
  function drawGd(id) {
    var lr = val(id, "kwgdl"), L = function (w) { return Math.pow(w - 2, 2); }, w = -3, path = [w], i;
    for (i = 0; i < 12; i++) { w = w - lr * 2 * (w - 2); path.push(w); }
    el(id + "-kwgdlv").textContent = fmt(lr, 2);
    [].forEach.call(el(id).querySelectorAll(".kwrow button"), function (b) { b.classList.toggle("primary", Math.abs(+b.dataset.v - lr) < 0.005); });
    var X = function (w) { return 150 + (w - 2) * 26; }, Y = function (l) { return 145 - l * 4.6; }, pts = [];
    for (var q = -3.4; q <= 7.4; q += 0.1) pts.push(X(q).toFixed(1) + "," + Y(L(q)).toFixed(1));
    var h = '<polyline points="' + pts.join(" ") + '" class="kwline"/><text x="146" y="157" class="kwt">Minimum</text>', prev = null;
    path.forEach(function (p, k) { if (Math.abs(p - 2) > 5.5) return; var c = [X(p), Y(L(p))];
      if (prev) h += '<line x1="' + prev[0].toFixed(1) + '" y1="' + prev[1].toFixed(1) + '" x2="' + c[0].toFixed(1) + '" y2="' + c[1].toFixed(1) + '" stroke="#e07c00" stroke-width="1.5"/>';
      h += '<circle cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" r="' + (k ? 3.5 : 5) + '" fill="#e07c00"/>'; prev = c; });
    el(id + "-g").innerHTML = h;
    var end = L(path[path.length - 1]);
    el(id + "-s").innerHTML = "Verlust nach 12 Schritten: <b>" + (end > 999 ? "über 999" : fmt(end, 3)) + "</b> (Start: 25)<br>" +
      '<span class="small mute">' + (lr < 0.1 ? "Kleine Schritte: kommt kaum voran." : lr < 0.6 ? "Zügig ins Tal." : lr < 1 ? "Springt hin und her über das Tal, kommt aber langsam an." : lr === 1 ? "Springt ewig zwischen zwei Punkten hin und her." : "Jeder Schritt landet höher: Das Training divergiert.") + "</span>";
  }
  H.kwgdl = function (i) { drawGd(i.dataset.id); };
  H.kwgdp = function (d) { el(d.id).querySelector('[data-input="kwgdl"]').value = d.v; drawGd(d.id); };

  /* ---------- KI: ein künstliches Neuron (Joggen-Beispiel) ---------- */
  W.neuron = function (id) {
    ST[id] = { x: [1, 1, 0] };
    el(id).innerHTML = '<div class="kwtog" style="grid-template-columns:repeat(3,1fr)">' + ["☀️ Sonne", "⏰ Zeit", "🌧️ Regen"].map(function (t, i) { return '<button class="btn kwb" data-act="kwnx" data-id="' + id + '" data-i="' + i + '">' + t + "</button>"; }).join("") + "</div>" +
      range(id, "kwnw0", -5, 5, 1, 2, "Gewicht Sonne") + range(id, "kwnw1", -5, 5, 1, 3, "Gewicht Zeit") + range(id, "kwnw2", -5, 5, 1, -4, "Gewicht Regen") + range(id, "kwnb", -5, 5, 1, -2, "Bias") +
      '<div class="kwbig" id="' + id + '-p"></div>';
    drawNeuron(id);
  };
  function drawNeuron(id) {
    var S = ST[id], w = [val(id, "kwnw0"), val(id, "kwnw1"), val(id, "kwnw2")], bi = val(id, "kwnb"), sum = bi, parts = [];
    [0, 1, 2].forEach(function (i) { el(id + "-kwnw" + i + "v").textContent = (w[i] > 0 ? "+" : "") + w[i]; sum += w[i] * S.x[i]; parts.push(S.x[i] + " · " + (w[i] < 0 ? "(" + w[i] + ")" : w[i])); });
    el(id + "-kwnbv").textContent = (bi > 0 ? "+" : "") + bi;
    [].forEach.call(el(id).querySelectorAll(".kwtog button"), function (b) { b.classList.toggle("primary", !!S.x[+b.dataset.i]); });
    el(id + "-p").innerHTML = (sum > 0 ? "Joggen 🏃" : "Lieber nicht 🛋️") + '<span class="small mute">' + parts.join(" + ") + " + Bias " + (bi < 0 ? "(" + bi + ")" : bi) + " = <b>" + sum + "</b>. ReLU gibt " + Math.max(0, sum) + " weiter; positiv heißt joggen.</span>";
  }
  H.kwnx = function (d) { var S = ST[d.id]; S.x[+d.i] = S.x[+d.i] ? 0 : 1; drawNeuron(d.id); };
  H.kwnw0 = H.kwnw1 = H.kwnw2 = H.kwnb = function (i) { drawNeuron(i.dataset.id); };

  /* ---------- KI: Attention (Beispielwerte) ---------- */
  var ATT = { h: { s: ["Die", "Katze", "jagte", "die", "Maus", ",", "weil", "sie", "hungrig", "war"], w: [0.03, 0.55, 0.08, 0.02, 0.18, 0.01, 0.03, 0.02, 0.06, 0.02] },
              a: { s: ["Die", "Katze", "jagte", "die", "Maus", ",", "weil", "sie", "verängstigt", "war"], w: [0.02, 0.17, 0.07, 0.03, 0.57, 0.01, 0.03, 0.02, 0.06, 0.02] } };
  W.attn = function (id) {
    el(id).innerHTML = '<div class="kwtog">' + b("kwath", "… hungrig war", id) + b("kwata", "… verängstigt war", id) + '</div><svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 172"></svg><div class="kwstat" id="' + id + '-s"></div>';
    drawAttn(id, "h");
  };
  function drawAttn(id, k) {
    var A = ATT[k], h = "", n = A.s.length, bw = 300 / n, mx = 0, mi = 0;
    [].forEach.call(el(id).querySelectorAll(".kwtog button"), function (x) { x.classList.toggle("primary", x.dataset.act === (k === "h" ? "kwath" : "kwata")); });
    A.w.forEach(function (w, i) { if (w > mx) { mx = w; mi = i; } var x = i * bw, hh = w * 150;
      h += '<rect x="' + (x + 3).toFixed(1) + '" y="' + (110 - hh).toFixed(1) + '" width="' + (bw - 6).toFixed(1) + '" height="' + hh.toFixed(1) + '" rx="3" class="kwbar"' + (i === 7 ? ' style="opacity:.25"' : "") + "/>" +
        '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (106 - hh).toFixed(1) + '" text-anchor="middle" class="kwt">' + Math.round(w * 100) + "</text>" +
        '<text transform="translate(' + (x + bw / 2 + 3).toFixed(1) + ',120) rotate(-40)" text-anchor="end" class="' + (i === 7 ? "kwn" : "kwt") + '">' + esc(A.s[i]) + "</text>"; });
    el(id + "-g").innerHTML = h;
    el(id + "-s").innerHTML = "Worauf achtet <b>„sie“</b>? Am stärksten auf <b>„" + A.s[mi] + "“</b> (" + Math.round(mx * 100) + " %)." +
      '<br><span class="small mute">Werte zur Veranschaulichung ausgedacht. Echte Modelle haben viele Köpfe, die jeweils auf anderes achten.</span>';
  }
  H.kwath = function (d) { drawAttn(d.id, "h"); }; H.kwata = function (d) { drawAttn(d.id, "a"); };

  /* ---------- KI: Temperatur beim nächsten Token ---------- */
  var TMP = [["Brot", 3.0], ["Müsli", 2.6], ["Eier", 2.1], ["Obst", 1.7], ["Pizza", 0.3], ["Schrauben", -2.5]];
  W.temp = function (id) {
    ST[id] = { out: [] };
    el(id).innerHTML = '<p class="kwstat">„Zum Frühstück esse ich gern …“</p>' + range(id, "kwtt", 0, 2, 0.05, 1, "Temperatur") +
      '<svg class="kwsvg" id="' + id + '-g" viewBox="0 0 300 150"></svg><div class="kwrow">' + b("kwtd", "10-mal ziehen", id, true) + '</div><div class="kwstat" id="' + id + '-s"></div>';
    drawTemp(id);
  };
  function tprobs(T) {
    if (T < 0.01) return TMP.map(function (x, i) { return i ? 0 : 1; });
    var e = TMP.map(function (x) { return Math.exp(x[1] / T); }), s = e.reduce(function (a, b2) { return a + b2; }, 0);
    return e.map(function (x) { return x / s; });
  }
  function drawTemp(id) {
    var T = val(id, "kwtt"), p = tprobs(T), h = "";
    el(id + "-kwttv").textContent = T < 0.01 ? "0 (immer das Wahrscheinlichste)" : fmt(T, 2);
    p.forEach(function (q, i) { var y = 8 + i * 23, w = q * 190;
      h += '<text x="0" y="' + (y + 12) + '" class="kwn">' + TMP[i][0] + '</text><rect x="70" y="' + y + '" width="' + Math.max(1, w).toFixed(1) + '" height="16" rx="3" class="kwbar"/><text x="' + (74 + w).toFixed(1) + '" y="' + (y + 12) + '" class="kwt">' + (q < 0.001 && q > 0 ? "< 0,1" : fmt(q * 100, 1)) + " %</text>"; });
    el(id + "-g").innerHTML = h;
    var S = ST[id]; el(id + "-s").innerHTML = S.out.length ? "Gezogen: " + S.out.join(", ") : '<span class="small mute">Ziehe ein paar Mal und vergleiche niedrige mit hoher Temperatur.</span>';
  }
  H.kwtt = function (i) { ST[i.dataset.id].out = []; drawTemp(i.dataset.id); };
  H.kwtd = function (d) { var p = tprobs(val(d.id, "kwtt")), o = [];
    for (var k = 0; k < 10; k++) { var r = Math.random(), i = 0; while (i < p.length - 1 && r >= p[i]) { r -= p[i]; i++; } o.push(TMP[i][0]); }
    ST[d.id].out = o; drawTemp(d.id); };

  /* ---------- KI: Schwelle, Precision und Recall ---------- */
  W.thresh = function (id) {
    var r = seeded(11), sc = [], i;
    for (i = 0; i < 990; i++) sc.push([Math.max(0, Math.min(99, 22 + gauss(r) * 13)), 0]);
    for (i = 0; i < 10; i++) sc.push([Math.max(0, Math.min(99, 70 + gauss(r) * 14)), 1]);
    ST[id] = { sc: sc };
    el(id).innerHTML = '<p class="kwstat">1.000 Zahlungen, davon 10 Betrug. Das Modell gibt jeder Zahlung einen Verdachtswert von 0 bis 100.</p>' +
      '<div class="kwrow">' + b("kwthn", "Nie Alarm", id) + "</div>" + range(id, "kwtht", 0, 100, 1, 50, "Alarm ab Verdachtswert") +
      '<div class="kwdtc" id="' + id + '-c"></div><div class="kwstat" id="' + id + '-s"></div>';
    drawThresh(id);
  };
  function drawThresh(id) {
    var t = val(id, "kwtht"), tp = 0, fp = 0, fn = 0, tn = 0;
    ST[id].sc.forEach(function (x) { var al = x[0] >= t; if (x[1]) { if (al) tp++; else fn++; } else { if (al) fp++; else tn++; } });
    el(id + "-kwthtv").textContent = t >= 100 ? "nie" : t;
    var acc = (tp + tn) / 1000, pr = tp + fp ? tp / (tp + fp) : null, rc = tp / 10;
    el(id + "-c").innerHTML = [["Treffer", tp], ["Fehlalarm", fp], ["Übersehen", fn], ["Richtig still", tn]].map(function (x) { return '<div class="kwdc"><b>' + x[1] + "</b><span>" + x[0] + "</span></div>"; }).join("");
    el(id + "-s").innerHTML = "Genauigkeit <b>" + pct(acc, 1) + "</b> · Precision <b>" + (pr === null ? "–" : pct(pr, 0)) + "</b> · Recall <b>" + pct(rc, 0) + "</b><br>" +
      '<span class="small mute">' + (tp === 0 ? "Hohe Genauigkeit, aber kein einziger Betrug gefunden." : rc === 1 && pr < 0.2 ? "Alles gefunden, aber die meisten Alarme sind falsch." : "Höhere Schwelle: weniger Fehlalarme, mehr Übersehenes. Niedrigere: umgekehrt.") + "</span>";
  }
  H.kwtht = function (i) { drawThresh(i.dataset.id); };
  H.kwthn = function (d) { el(d.id).querySelector('[data-input="kwtht"]').value = 100; drawThresh(d.id); };

  /* ---------- KI: Trainingsaufwand ≈ 6 · Parameter · Tokens ---------- */
  W.compute = function (id) {
    el(id).innerHTML = '<div class="kwrow">' + b("kwcpc", "Chinchilla", id) + b("kwcpg", "Gopher", id) + "</div>" +
      range(id, "kwcpn", 8, 12.5, 0.005, 10.845, "Parameter") + range(id, "kwcpd", 10, 14, 0.005, 12.145, "Trainings-Tokens") +
      '<div class="kwbig" id="' + id + '-p"></div>';
    drawCompute(id);
  };
  function drawCompute(id) {
    var N = Math.pow(10, val(id, "kwcpn")), D2 = Math.pow(10, val(id, "kwcpd")), C = 6 * N * D2, r = D2 / N;
    var big = function (x) { return x >= 1e12 ? fmt(x / 1e12, 1) + " Billionen" : x >= 1e9 ? fmt(x / 1e9, 1) + " Milliarden" : fmt(x / 1e6, 0) + " Millionen"; };
    el(id + "-kwcpnv").textContent = big(N); el(id + "-kwcpdv").textContent = big(D2);
    el(id + "-p").innerHTML = sci(C) + '<span class="small mute">Rechenoperationen fürs Training. ' + fmt(r, 0) + " Tokens pro Parameter" + (r < 10 ? ": eher zu wenig Daten für die Größe (Faustregel etwa 20)." : r > 40 ? ": viele Daten für die Größe." : ": nahe der Chinchilla-Faustregel von etwa 20.") +
      "<br>" + (C >= 1e25 ? "Über 10²⁵: In der EU gilt das Modell als KI mit allgemeinem Verwendungszweck mit systemischem Risiko (Vermutung)." : "Unter der EU-Schwelle von 10²⁵ für systemisches Risiko.") + "</span>";
  }
  H.kwcpn = H.kwcpd = function (i) { drawCompute(i.dataset.id); };
  H.kwcpc = function (d) { el(d.id).querySelector('[data-input="kwcpn"]').value = Math.log10(70e9); el(d.id).querySelector('[data-input="kwcpd"]').value = Math.log10(1.4e12); drawCompute(d.id); };
  H.kwcpg = function (d) { el(d.id).querySelector('[data-input="kwcpn"]').value = Math.log10(280e9); el(d.id).querySelector('[data-input="kwcpd"]').value = Math.log10(300e9); drawCompute(d.id); };
})();
