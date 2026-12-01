/* Wissensleiter: 15 Stufen im Stil einer Quizshow, die Fragen werden mit jeder Stufe schwerer.
   - Stufe 1–5 leichte, 6–10 mittlere, 11–15 schwere Fragen; innerhalb einer Gruppe steht Kernwissen vorn, Randwissen hinten.
   - Nach jeder richtigen Antwort: Punkte sichern und aufhören oder weiterspielen. Bei einem Fehler fällt man auf die letzte
     Sicherheitsstufe (Stufe 5 und 10).
   - Drei Joker, jeder einmal pro Spiel: 50:50, Publikum, Telefon. Publikum und Telefon sind simuliert, liegen mit steigender
     Stufe häufiger daneben und können auch falsch sein.
   Punkte werden zu XP (ein Zehntel). Darstellung: dunkelblaue Bühne mit goldenen Akzenten (body.ldr). */
(function () {
  "use strict";
  var WF = window.WF, E = WF.engine, D = WF.data, U = WF.util, esc = U.esc, ui = WF.ui, H = ui.H, btn = ui.btn;
  function S() { return WF.store.data; }
  var PTS = [10, 20, 30, 50, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000, 3000], SAFE = [4, 9], N = PTS.length, LET = ["A", "B", "C", "D", "E", "F"];
  var SVG = function (p) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>"; };
  var JOK = [["fifty", "50:50", SVG('<circle cx="12" cy="12" r="8"/><path d="M12 4v16"/><path d="M12 4a8 8 0 010 16z" fill="currentColor"/>')],
    ["aud", "Publikum", SVG('<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c2.9.3 5 2.7 5 5.8"/>')],
    ["tel", "Telefon", SVG('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/>')]];
  var L = null;

  /* 15 Fragen: je Gruppe 5, Kernwissen (p=1) zuerst, Randwissen (p=3) zuletzt */
  function pick() {
    var c = S().settings.playC || null, out = [], used = {};
    [1, 2, 3].forEach(function (d) {
      var cand = D.real.filter(function (x) { return x.a && (x.d || 2) === d && (!c || x.c === c); });
      if (cand.length < 5) cand = D.real.filter(function (x) { return x.a && (x.d || 2) === d; });
      var tier = [];
      E.order(cand).forEach(function (x) { if (tier.length < 5 && !used[x.id]) { used[x.id] = 1; tier.push(E.prep(x)); } });
      tier.sort(function (a, b) { return a.p - b.p; });
      out = out.concat(tier);
    });
    return out;
  }
  function safeBelow(i) { var s = -1; SAFE.forEach(function (k) { if (k < i) s = k; }); return s; }
  function nextSafe(i) { for (var j = 0; j < SAFE.length; j++) if (SAFE[j] >= i) return SAFE[j]; return -1; }
  function visible(x) { var v = []; x.opts.forEach(function (o, k) { if (L.hidden.indexOf(k) < 0) v.push(k); }); return v; }

  function segs() {
    var h = '<div class="lsegs" aria-hidden="true">';
    for (var k = 0; k < N; k++) h += '<i class="' + (k < L.i ? "done" : k === L.i ? "cur" : "") + (SAFE.indexOf(k) >= 0 ? " safe" : "") + '"></i>';
    return h + "</div>";
  }
  function ladderList() {
    var h = '<ol class="ladder" aria-label="Alle Stufen">';
    for (var k = N - 1; k >= 0; k--) {
      var cls = (k === L.i ? " cur" : k < L.i ? " done" : "") + (SAFE.indexOf(k) >= 0 ? " safe" : "");
      h += '<li class="' + cls.trim() + '"><span>' + (k + 1) + (SAFE.indexOf(k) >= 0 ? " ◆" : "") + "</span><b>" + PTS[k] + "</b></li>";
    }
    return h + "</ol>";
  }
  function jokers() {
    var h = '<div class="ljoks" role="group" aria-label="Joker">';
    JOK.forEach(function (j) {
      var used = !!L.used[j[0]];
      h += '<button class="ljok' + (used ? " used" : "") + '" data-act="ljok" data-j="' + j[0] + '"' + (used || L.answered ? " disabled" : "") + ' aria-label="' + j[1] + (used ? " (schon benutzt)" : "") + '">' + j[2] + "<span>" + j[1] + "</span></button>";
    });
    return h + "</div>";
  }
  function panels() {
    var h = "", x = L.qs[L.i];
    if (L.aud) {
      h += '<div class="lpanel"><b>Publikum</b>';
      x.opts.forEach(function (o, k) { if (L.hidden.indexOf(k) >= 0) return; h += '<div class="lbar"><span>' + LET[k] + '</span><em><i style="width:' + L.aud[k] + '%"></i></em><span>' + L.aud[k] + " %</span></div>"; });
      h += "</div>";
    }
    if (L.tel) h += '<div class="lpanel"><b>Telefon</b><p>„' + L.tel.say + " <b>" + LET[L.tel.k] + "</b>: " + WF.util.ot(x.opts[L.tel.k].t) + '“</p></div>';
    return h;
  }

  H.ladder = function () {
    ui.markRet();
    L = { qs: pick(), i: 0, used: {}, hidden: [], aud: null, tel: null, answered: false };
    if (L.qs.length < N) { ui.toast({ title: "Zu wenige Fragen" }); return; }
    q();
  };
  function q() {
    var x = L.qs[L.i], got = L.i > 0 ? PTS[L.i - 1] : 0, ns = nextSafe(L.i), sb = safeBelow(L.i);
    var h = '<div class="topbar"><button class="ghost" data-act="lquit">✕ Beenden</button><span class="chip">Wissensleiter</span></div>';
    h += '<div class="lhead"><div><div class="lstn">Stufe ' + (L.i + 1) + "<small>/ " + N + '</small></div><span class="lfor">für <b>' + PTS[L.i] + "</b> Punkte</span></div>" +
      '<div class="lmeta"><span>Aktuell <b>' + got + "</b></span><span>◆ Sicher <b>" + (sb >= 0 ? PTS[sb] : 0) + "</b></span></div></div>";
    h += segs() + '<p class="lgoal small">Noch ' + (N - L.i) + (N - L.i === 1 ? " Stufe" : " Stufen") + " bis ganz oben" + (ns >= 0 && ns !== L.i ? " · ◆ bei Stufe " + (ns + 1) : ns === L.i ? " · ◆ Sicherheitsstufe" : "") + "</p>";
    h += '<details class="ladbox"><summary class="small">Alle Stufen</summary>' + ladderList() + "</details>";
    h += '<div class="qmeta">' + esc(x.c) + " · " + "●".repeat(x.d) + "○".repeat(3 - x.d) + '</div><p class="q">' + WF.util.qh(x) + "</p>";
    h += jokers() + (L.i === 0 && !L.used.fifty && !L.used.aud && !L.used.tel ? '<p class="small mute lhint">Drei Joker, jeder einmal pro Spiel. Publikum und Telefon können danebenliegen.</p>' : "") + panels();
    h += '<div id="opts" role="group" aria-label="Antworten">';
    x.opts.forEach(function (o, k) { var g = L.hidden.indexOf(k) >= 0; h += '<button class="ans' + (g ? " gone" : "") + '" data-act="lpick" data-i="' + k + '"' + (g ? " disabled" : "") + ">" + WF.util.ot(o.t) + "</button>"; });
    ui.show(h + '</div><div id="fb" aria-live="polite"></div>', null, "ldr");
  }

  /* Publikum: bevorzugt die richtige Antwort, mit steigender Stufe immer unsicherer, ab Stufe 7 manchmal sogar falsch */
  function crowd(x) {
    var vis = visible(x), right = vis.filter(function (k) { return x.opts[k].ok; })[0], wrong = vis.filter(function (k) { return !x.opts[k].ok; });
    var fav = wrong.length && Math.random() < Math.max(0, (L.i - 5) * 0.03) ? wrong[Math.floor(Math.random() * wrong.length)] : right;
    var m = Math.max(0.32, Math.min(0.93, 0.9 - 0.035 * L.i + (Math.random() - 0.5) * 0.16)); if (vis.length === 2) m = Math.max(m, 0.55);
    var rest = vis.filter(function (k) { return k !== fav; }), w = rest.map(function () { return 0.3 + Math.random(); }), ws = w.reduce(function (a, b) { return a + b; }, 0), out = [], sum = 0;
    rest.forEach(function (k, i) { out[k] = Math.floor((1 - m) * 100 * w[i] / ws); sum += out[k]; });
    out[fav] = 100 - sum;
    return out;
  }
  /* Telefon: der Freund liegt mit steigender Stufe häufiger falsch */
  function phone(x) {
    var vis = visible(x), right = vis.filter(function (k) { return x.opts[k].ok; })[0], wrong = vis.filter(function (k) { return !x.opts[k].ok; });
    var k = Math.random() < Math.max(0.45, 0.93 - 0.035 * L.i) || !wrong.length ? right : wrong[Math.floor(Math.random() * wrong.length)];
    var says = ["Ich bin mir ziemlich sicher:", "Hm, ich würde sagen:", "Das weiß ich noch:", "Ich glaube, es ist"];
    return { k: k, say: says[Math.floor(Math.random() * says.length)] };
  }
  H.ljok = function (d) {
    if (!L || L.answered || L.used[d.j]) return;
    var x = L.qs[L.i], vis = visible(x); L.used[d.j] = 1;
    if (d.j === "fifty") {
      var w = vis.filter(function (k) { return !x.opts[k].ok; });
      L.hidden = L.hidden.concat(U.shuffle(w).slice(0, Math.max(0, vis.length - 2)));
      L.aud = null; L.tel = null;   /* frühere Tipps passen nicht mehr zu den übrigen Antworten */
    } else if (d.j === "aud") L.aud = crowd(x);
    else L.tel = phone(x);
    q();
  };
  H.lpick = function (d) {
    if (L.answered) return; L.answered = true;
    var x = L.qs[L.i], k = +d.i, ok = x.opts[k].ok, btns = document.querySelectorAll("#opts .ans");
    x.opts.forEach(function (o, j) { btns[j].disabled = true; btns[j].classList.add(o.ok ? "ok" : j === k ? "bad" : "dim"); });
    document.querySelectorAll(".ljok").forEach(function (b) { b.disabled = true; });
    if (!ui.reduced()) btns[k].classList.add(ok ? "pop" : "shake");
    WF.emit("answered", { ok: ok, gain: 0, x: { retry: false, c: x.c }, ladder: true });
    E.registerPlay();
    L.lastOk = ok; E.markSeen(x.id); WF.store.save();
    var right = x.opts.filter(function (o) { return o.ok; })[0], f;
    if (ok) {
      var seg = document.querySelector(".lsegs i.cur"); if (seg) seg.classList.add("won");
      var last = L.i === N - 1, sv = SAFE.indexOf(L.i) >= 0;
      f = '<div class="fb ok"><b class="h">Richtig · ' + PTS[L.i] + " Punkte" + (last ? " · ganz oben!" : "") + "</b>" + (sv ? '<p class="small"><b>◆ Sicherheitsstufe:</b> Diese Punkte sind dir jetzt sicher.</p>' : "") + (x.e ? '<p class="small">' + esc(x.e) + "</p>" : "") + "</div>";
      f += '<div class="nextbar">' + (last ? btn("lend", "Ganz oben! Abschließen", { primary: true, data: { p: PTS[N - 1] } }) :
        '<div class="grid2">' + btn("lend", "Aufhören", { sub: PTS[L.i] + " Punkte sichern", data: { p: PTS[L.i], stopped: 1 } }) + btn("lnext", "Weiter", { primary: true, sub: "um " + PTS[L.i + 1] + " Punkte" }) + "</div>") + "</div>";
    } else {
      var s = safeBelow(L.i), keep = s >= 0 ? PTS[s] : 0; L.keep = keep;
      f = '<div class="fb bad"><b class="h">Leider falsch</b><p>Richtig: <b>' + WF.util.ot(right.t) + "</b></p>" + (x.e ? '<p class="small">' + esc(x.e) + "</p>" : "") + "<p>Du fällst zurück auf " + keep + " Punkte.</p></div>" + '<div class="nextbar">' + btn("lend", "Ergebnis", { primary: true, data: { p: keep } }) + "</div>";
    }
    document.getElementById("fb").innerHTML = f;
    var fb = document.getElementById("fb"); if (fb && fb.scrollIntoView) fb.scrollIntoView({ behavior: ui.reduced() ? "auto" : "smooth", block: "nearest" });
  };
  H.lnext = function () { L.i++; L.hidden = []; L.aud = null; L.tel = null; L.answered = false; q(); };
  H.lquit = function () {
    if (L.i === 0 && !L.answered) return ui.back();
    H.lend({ p: L.answered ? (L.lastOk ? PTS[L.i] : L.keep || 0) : PTS[L.i - 1], stopped: L.answered ? (L.lastOk ? 1 : 0) : 1 });
  };
  H.lend = function (d) {
    var p = +d.p || 0, st = S(); st.best.ladder = st.best.ladder || 0;
    var rec = p > st.best.ladder; if (rec) st.best.ladder = p;
    var xp = Math.round(p / 10); if (xp) E.addXP(xp); WF.store.save();
    WF.emit("ladderEnd", { p: p });
    /* Erreichte Stufe: Anzahl richtig beantworteter Stufen */
    var top = L ? (L.answered && L.lastOk ? L.i + 1 : L.i) : 0, top15 = top >= N;
    var msg = top15 ? "Ganz oben angekommen!" : p === 0 ? "Diesmal leider leer ausgegangen." : d.stopped ? "Klug aufgehört und gesichert." : "Auf die Sicherheitsstufe gefallen.";
    var lad = '<div class="lend-ladder" aria-hidden="true">';
    for (var k = 0; k < N; k++) lad += '<i class="' + (k < top ? "on" : "") + (SAFE.indexOf(k) >= 0 ? " safe" : "") + '" style="height:' + (14 + k * 4) + 'px"></i>';
    lad += "</div>";
    ui.show('<div class="lend">' + '<div class="lend-medal' + (top15 ? " gold" : p ? "" : " zero") + '"><b>' + p + "</b><span>Punkte</span></div>" +
      "<h1>" + esc(msg) + '</h1><p class="mute">Stufe ' + top + " von " + N + (st.best.ladder ? " · Rekord " + st.best.ladder : "") + "</p>" + lad +
      '<div class="lend-chips"><span class="chip">+' + xp + " XP</span>" + (rec ? '<span class="chip recchip">Neuer Rekord</span>' : "") + "</div></div>" +
      ui.endBar({ act: "ladder", label: "Nochmal", sub: "Wissensleiter" }, [{ act: "back", label: "Zurück" }]), null, "ldr");
    if (rec && p > 0) WF.emit("celebrate", { icon: "⇧", kind: "record", title: "Neuer Rekord", sub: "Wissensleiter · " + p + " Punkte" });
  };
  WF.registerEntry({ where: "home", order: 25, render: function (c) {
    return ui.row("ladder", "⇧", "Wissensleiter", "15 Stufen, 3 Joker, immer schwerer" + (c.st.best.ladder ? " · Rekord " + c.st.best.ladder : ""), {});
  } });
})();
