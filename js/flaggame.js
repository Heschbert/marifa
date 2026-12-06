/* Flaggen-Spiel (Spielen): aufgebaut wie die Karte.
   - Lernen: Länder eines Erdteils in Regionsgruppen (gleiche Gruppen wie die Karte, WF.geoGroups), erst ansehen, dann üben.
     Beim Üben kommen bis zu zwei früher gelernte Flaggen zur Wiederholung dazu. Sicher = zweimal beim ersten Versuch richtig.
   - Quiz: 10 zufällige Flaggen des Gebiets.
   - Frageart: Flagge → Land, Land → Flagge oder gemischt. Falschantworten bevorzugt aus ähnlich aussehenden Flaggen
     (WF.flagLookalike) und derselben Gruppe. Bilder: img/flags (flag-icons, MIT). */
(function () {
  "use strict";
  var WF = window.WF, E = WF.engine, D = WF.data, U = WF.util, esc = U.esc, ui = WF.ui, H = ui.H, btn = ui.btn;
  function S() { return WF.store.data; }
  var KINDS = [["which", "Flagge → Land"], ["pick", "Land → Flagge"], ["mix", "Gemischt"]];
  var RLAB = { "Nord- & Mittelamerika": "Nordamerika" };
  var G = null;

  function cfg() { var s = S().settings, c = s.flagg || (s.flagg = {}); c.mode = c.mode || "learn"; c.k = c.k || "which"; c.r = c.r || "Europa"; return c; }
  function prog() { return S().flagL || (S().flagL = {}); }
  function geo() { return D.raw.geo || D.raw.flags || {}; }
  function regionNames() { var g = geo(); return Object.keys(g).filter(function (r) { return r !== "Deutschland" && g[r].caps; }); }
  function items(region) {
    var g = geo(), iso = WF.countryISO, out = [];
    regionNames().forEach(function (r) {
      if (region !== "Welt" && r !== region) return;
      g[r].caps.split(";").forEach(function (x) { var n = x.split("|")[0], a = iso[n]; if (a) out.push({ n: n, a: a, r: r }); });
    });
    return out;
  }
  function packs(region) { return WF.geoGroups ? WF.geoGroups(items(region), region) : [items(region)]; }
  function key(it) { return "f|" + it.a; }
  function level(it) { return prog()[key(it)] || 0; }
  function learned(it) { return level(it) >= 1; }
  function sure(it) { return level(it) >= 2; }
  function packDone(p) { return p.every(learned); }
  function nextPack(P, from) {
    for (var i = from + 1; i < P.length; i++) if (!packDone(P[i])) return i;
    for (i = 0; i < P.length; i++) if (!packDone(P[i])) return i;
    for (i = 0; i < P.length; i++) if (!P[i].every(sure)) return i;
    return -1;
  }
  function img(a, cls) { return '<img class="' + (cls || "fgimg") + '" src="img/flags/' + a.toLowerCase() + '.svg" alt="Flagge">'; }
  function kindName(k) { return KINDS.filter(function (x) { return x[0] === k; })[0][1]; }

  /* ---------- Auswahl ---------- */
  function setup() {
    ui.setView(setup);
    var c = cfg(), learn = c.mode === "learn", regs = regionNames().concat(["Welt"]);
    var opts = ui.optSeg("Frage", "fgset", c.k, KINDS, { data: { f: "k" }, note: learn ? "In kleinen Gruppen: erst ansehen, dann üben, bis alles sitzt." : "10 zufällige Flaggen. Ähnliche Flaggen kommen gezielt als Falschantworten." }) +
      ui.optSeg("Gebiet", "fgset", c.r, regs.map(function (r) { return [r, RLAB[r] || r]; }), { data: { f: "r" }, cols: 3 });
    var body = "", start, hero = "";
    if (!learn) {
      var best = S().best["flag_" + c.k];
      start = { act: "fgquiz", label: "Quiz starten", sub: "10 Fragen · " + kindName(c.k) + " · " + (RLAB[c.r] || c.r) + (best ? " · Rekord " + best : "") };
    } else {
      var P = packs(c.r), all = [].concat.apply([], P), ok = all.filter(sure).length, lr = all.filter(learned).length, pd = P.filter(packDone).length, next = nextPack(P, -1);
      var pct = all.length ? Math.round(lr / all.length * 100) : 0, go = next >= 0 ? (packDone(P[next]) ? "Festigen: " : "Weiter: ") + P[next].name : "Alles sicher. Im Quiz testen";
      hero = '<button class="khero" data-act="' + (next >= 0 ? "fgexp" : "fgset") + '"' + (next >= 0 ? ' data-p="' + next + '"' : ' data-f="mode" data-v="quiz"') + ">" +
        '<div class="khrow">' + ui.ring(pct, "#ffffff", pct + "%") + '<div class="grow"><div class="khn">' + esc(go) + '</div><div class="khs">' + lr + "/" + all.length + " gelernt · " + ok + " sicher · " + pd + "/" + P.length + " Gruppen</div>" +
        '<div class="khbar"><i style="width:' + pct + '%"></i></div></div><span class="khc" aria-hidden="true">›</span></div></button>';
      body += '<h2 class="khead">Gruppen</h2><div class="kparts">';
      P.forEach(function (p, i) {
        var s = p.filter(sure).length, l = p.filter(learned).length, done = l === p.length, all2 = s === p.length;
        body += '<button class="item kpart' + (all2 ? " sure" : done ? " done" : "") + (i === next ? " next" : "") + '" data-act="fgexp" data-p="' + i + '">' + ui.ring(l / p.length * 100, all2 ? "#f5b100" : "var(--accent)", all2 ? "★" : done ? "✓" : String(i + 1)) +
          '<div class="grow"><div class="t">' + esc(p.name) + (all2 ? ' <span class="kbadge gold">sicher</span>' : done ? ' <span class="kbadge">geschafft</span>' : l ? ' <span class="kbadge soft">' + l + "/" + p.length + "</span>" : "") + (i === next ? ' <span class="kbadge next">als Nächstes</span>' : "") +
          '</div><div class="fgmini">' + p.slice(0, 6).map(function (x) { return img(x.a, "fgsm"); }).join("") + '</div></div><span class="chev">›</span></button>';
      });
      body += "</div>";
      if (next >= 0) start = { act: "fgexp", label: (packDone(P[next]) ? "Festigen: " : "Weiter: ") + P[next].name, sub: P[next].length + " Flaggen · " + (RLAB[c.r] || c.r), data: { p: next } };
      else if (all.length) start = { act: "fgset", label: "Im Quiz testen", data: { f: "mode", v: "quiz" } };
    }
    showPage(ui.setupPage({ title: learn ? "Flaggen lernen" : "Flaggen: Quiz", desc: "", top: hero, opts: opts, body: body, start: start }));
  }
  H.fgstart = function (d) { if (d && d.m) cfg().mode = d.m; setup(); };
  /* Alle Bildschirme der Flaggen: unter Lernen im Lern-Farbton, unter Spielen im Spiel-Farbton */
  function showPage(h) { ui.show(h, null, cfg().mode === "learn"); }
  H.fgset = function (d) { cfg()[d.f] = d.v; WF.store.save(); setup(); };

  /* ---------- Ansehen ---------- */
  H.fgexp = function (d) {
    var c = cfg(), p = packs(c.r)[+d.p]; if (!p) return;
    var grid = p.map(function (it) { return '<div class="fgcard">' + img(it.a) + "<b>" + esc(it.n) + "</b>" + (sure(it) ? '<span class="okc">✓</span>' : "") + "</div>"; }).join("");
    showPage('<div class="topbar"><button class="ghost" data-act="fgstart">‹ Übersicht</button><span class="chip">' + esc(p.name) + "</span></div>" +
      '<p class="kq">Präge dir die Flaggen ein. Danach übst du.</p><div class="fggrid">' + grid + "</div>" +
      '<div class="nextbar">' + btn("fgprac", "Jetzt üben", { primary: true, data: { p: d.p } }) + "</div>", null);
  };

  /* ---------- Üben und Quiz ---------- */
  H.fgprac = function (d) {
    var c = cfg(), P = packs(c.r), p = P[+d.p]; if (!p) return;
    var rev = U.shuffle([].concat.apply([], P.filter(function (q, i) { return i !== +d.p; })).filter(learned)).slice(0, 2);
    rev.forEach(function (it) { it.rev = 1; });
    var queue = U.shuffle(p.slice()).concat(rev);
    G = { mode: "learn", pack: +d.p, k: c.k, queue: queue, first: {}, done: 0, total: queue.length, score: 0, xp: 0, pool: p, all: items(c.r) };
    ask();
  };
  H.fgquiz = function () {
    var c = cfg(), all = items(c.r), list = U.shuffle(all.slice()).slice(0, 10);
    if (list.length < 4) { ui.toast({ title: "Zu wenig für diese Auswahl" }); return; }
    G = { mode: "quiz", k: c.k, queue: list, first: {}, done: 0, total: list.length, score: 0, xp: 0, log: [], all: all, pool: list };
    ask();
  };
  /* Falschantworten: erst ähnliche Flaggen, dann dieselbe Gruppe, dann derselbe Erdteil */
  function distractors(it) {
    var byN = {}, out = [], seen = {}; seen[it.a] = 1;
    G.all.forEach(function (x) { byN[x.n] = x; });
    function add(x) { if (x && !seen[x.a] && out.length < 3) { seen[x.a] = 1; out.push(x); } }
    (WF.flagLookalike || []).forEach(function (g) { if (g.indexOf(it.n) >= 0) U.shuffle(g.slice()).forEach(function (n) { add(byN[n]); }); });
    U.shuffle(G.pool.slice()).forEach(add);
    U.shuffle(G.all.filter(function (x) { return x.r === it.r; })).forEach(add);
    U.shuffle(G.all.slice()).forEach(add);
    return out;
  }
  function ask() {
    var it = G.queue[0]; if (!it) return end();
    var k = G.k === "mix" ? (Math.random() < 0.5 ? "which" : "pick") : G.k;
    G.q = { it: it, k: k, opts: U.shuffle([it].concat(distractors(it))), done: false, t0: Date.now() };
    render();
  }
  function head() {
    return '<div class="topbar"><button class="ghost" data-act="fgquit">✕ Beenden</button><span class="chip">Flaggen' + (G.mode === "learn" ? " · " + esc(G.pool.name || "") : "") + '</span><span class="chip">' + Math.min(G.done + 1, G.total) + " / " + G.total + "</span></div>" + ui.bar(G.done / G.total * 100, "Fortschritt");
  }
  function render(msg) {
    var q = G.q, it = q.it, h = head();
    h += (it.rev && G.mode === "learn" ? '<span class="krev">Wiederholung</span>' : "");
    if (q.k === "which") {
      h += '<p class="q">Zu welchem Land gehört diese Flagge?</p><div class="fgq">' + img(it.a, "fgbig") + "</div>";
      h += '<div id="opts" class="fgopts">' + q.opts.map(function (o, i) {
        var cls = q.done ? (o === it ? " ok" : o === q.chosen ? " bad" : " dim") : "";
        return '<button class="ans' + cls + '" data-act="fgpick" data-i="' + i + '"' + (q.done ? " disabled" : "") + ">" + esc(o.n) + "</button>";
      }).join("") + "</div>";
    } else {
      h += '<p class="q">Welche Flagge gehört zu <b>' + esc(it.n) + "</b>?</p>";
      h += '<div id="opts" class="fgflags">' + q.opts.map(function (o, i) {
        var cls = q.done ? (o === it ? " ok" : o === q.chosen ? " bad" : " dim") : "";
        return '<button class="fgf' + cls + '" data-act="fgpick" data-i="' + i + '"' + (q.done ? " disabled" : "") + ' aria-label="Flagge ' + (i + 1) + '">' + img(o.a) + (q.done ? "<span>" + esc(o.n) + "</span>" : "") + "</button>";
      }).join("") + "</div>";
    }
    if (q.done) h += (msg || "") + '<div class="nextbar">' + btn("fgnext", "Weiter", { primary: true }) + "</div>";
    showPage(h);
  }
  /* Auflösung ohne Neuaufbau: nur Klassen setzen, damit Bilder nicht neu laden und nichts springt */
  function paint(msg, pi, ok) {
    var q = G.q, it = q.it, box = document.getElementById("opts");
    if (!box) return render(msg);
    [].forEach.call(box.children, function (b, i) {
      var o = q.opts[i]; b.disabled = true;
      b.classList.add(o === it ? "ok" : i === pi ? "bad" : "dim");
      if (q.k !== "which") b.insertAdjacentHTML("beforeend", "<span>" + esc(o.n) + "</span>");
      if (i === pi && !ui.reduced()) b.classList.add(ok ? "pop" : "shake");
    });
    box.insertAdjacentHTML("afterend", msg + '<div class="nextbar">' + btn("fgnext", "Weiter", { primary: true }) + "</div>");
    var p = document.querySelector(".bar i"); if (p) p.style.width = (G.done / G.total * 100) + "%";
    if (G.queue[0]) { var im = new Image(); im.src = "img/flags/" + G.queue[0].a.toLowerCase() + ".svg"; }
    var ch = document.querySelectorAll(".topbar .chip"); if (ch.length) ch[ch.length - 1].textContent = Math.min(G.done + 1, G.total) + " / " + G.total;
  }
  H.fgpick = function (d) {
    var q = G && G.q; if (!q || q.done) return;
    /* Schutz vor Doppeltipp: Ein zweiter Tipp auf „Weiter“ landet sonst auf der neuen Antwort darunter */
    if (Date.now() - (q.t0 || 0) < 450) return;
    var it = q.it, o = q.opts[+d.i], ok = o === it;
    q.done = true; q.chosen = o;
    var firstTry = !G.first[key(it)]; G.first[key(it)] = 1;
    var gain = 0;
    if (ok) {
      G.queue.shift(); G.done++;
      if (firstTry) { G.score++; if (G.mode === "learn") prog()[key(it)] = Math.min(2, level(it) + 1); }
      gain = firstTry ? (G.mode === "quiz" ? 10 : 8) : 0;
    } else if (G.mode === "learn") { G.queue.push(G.queue.shift()); prog()[key(it)] = 0; }
    else { G.queue.shift(); G.done++; }
    if (G.mode === "quiz") G.log.push({ n: it.n, ok: ok });
    if (gain) { G.xp += gain; E.addXP(gain); }
    E.registerPlay(); WF.store.save();
    WF.emit("answered", { ok: ok, gain: gain, x: { retry: !firstTry, c: "Geographie" }, flaggame: true });
    var msg = ok ? '<div class="fb ok"><b class="h">Richtig' + (gain ? " · +" + gain + " XP" : "") + "</b><p>" + img(it.a, "fgsm") + " " + esc(it.n) + " (" + esc(it.r) + ")</p></div>"
      : '<div class="fb bad"><b class="h">Nicht ganz</b><p>' + (q.k === "which" ? "Das ist die Flagge von <b>" + esc(it.n) + "</b>." : "Die Flagge von <b>" + esc(it.n) + "</b> ist grün markiert.") +
        " Du hast " + img(o.a, "fgsm") + " <b>" + esc(o.n) + "</b> gewählt." + (G.mode === "learn" ? " Kommt gleich noch einmal." : "") + "</p></div>";
    paint(msg, +d.i, ok);
  };
  H.fgnext = function () { if (!G || !G.q || !G.q.done) return; if (G.queue.length) ask(); else end(); };
  H.fgquit = function () { setup(); };
  function end() {
    var c = cfg(), st = S();
    if (G.mode === "quiz") {
      var k = "flag_" + G.k, best = st.best[k] || 0; if (G.score > best) st.best[k] = G.score; WF.store.save();
      showPage(ui.endHero({ k: "Flaggen-Quiz · " + kindName(G.k) + " · " + (RLAB[c.r] || c.r), big: G.score + " von " + G.total, sub: "richtig", chips: ["+" + G.xp + " XP", "Rekord " + Math.max(best, G.score)].concat(G.score > best && best ? ["Neuer Rekord"] : []) }) +
        '<div class="card"><div class="kdots">' + G.log.map(function (o) { return '<span class="' + (o.ok ? "ok" : "bad") + '">' + esc(o.n) + "</span>"; }).join("") + "</div></div>" +
        ui.endBar({ act: "fgquiz", label: "Nochmal", sub: "10 neue Flaggen" }, [{ act: "fgstart", label: "Auswahl" }]), null);
      return;
    }
    var P = packs(c.r), p = P[G.pack], s = p.filter(sure).length, nextI = nextPack(P, G.pack);
    if (s === p.length) WF.emit("celebrate", { icon: "⚑", kind: "course", title: p.name + " sitzt", sub: "Flaggen · " + c.r });
    var more = [{ act: "fgstart", label: "Übersicht" }], main;
    if (nextI >= 0 && packDone(p)) { main = { act: "fgexp", label: packDone(P[nextI]) ? "Festigen" : "Weiter", sub: P[nextI].name, icon: "›", data: { p: nextI } }; if (s < p.length) more.push({ act: "fgprac", label: "Nochmal", icon: "↻", data: { p: G.pack } }); }
    else if (s < p.length) main = { act: "fgprac", label: "Gleich nochmal üben", sub: p.name, data: { p: G.pack } };
    else { main = { act: "fgstart", label: "Zur Übersicht", icon: "✓" }; more = []; }
    showPage(ui.endHero({ k: "Flaggen · " + (RLAB[c.r] || c.r), big: esc(p.name), sub: packDone(p) ? "geschafft" : "noch nicht ganz", chips: [G.score + " von " + G.total + " beim ersten Versuch", s + " von " + p.length + " sicher", "+" + G.xp + " XP"] }) +
      (s < p.length ? '<p class="small mute">Sicher ist eine Flagge, wenn du sie zweimal beim ersten Versuch richtig hattest. Am besten morgen noch einmal üben.</p>' : "") +
      ui.endBar(main, more), null);
  }
  WF.registerEntry({ where: "home", order: 38, render: function () { return ui.row("fgstart", ui.ICO.flag, "Flaggen", "Flaggen erkennen, je Erdteil", { m: "quiz" }); } });
  WF.registerEntry({ where: "learntiles", order: 20, render: function () {
    return '<button class="ttile tcards" data-act="fgstart" data-m="learn"><span class="ring tico" aria-hidden="true"><b>' + ui.ICO.flag + '</b></span><span class="t">Flaggen<small>je Erdteil in Gruppen</small></span></button>';
  } });
})();
