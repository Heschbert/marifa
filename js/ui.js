/* Oberfläche: Bildschirme und Bedienung. Enthält keine Spiellogik, die steckt in engine.js und modes.js. */
(function () {
  "use strict";
  var WF = window.WF, E = WF.engine, D = WF.data, U = WF.util, esc = U.esc;
  function S() { return WF.store.data; }
  var app = document.getElementById("app"), tabs = document.getElementById("tabs"), toastEl = document.getElementById("toast");
  var tick = null, H = {}, ui = WF.ui = {}, openState = {};

  function stopTick() { if (tick) { clearInterval(tick); tick = null; } }
  var view = null;
  var keepScroll = false, keepTop = 0;
  var KEEP = { diff: 1, pref: 1, kset: 1, fgset: 1, suopt: 1, sutog: 1, suall: 1, sutop: 1, susub: 1, suexp: 1, dnum: 1, drounds: 1, dmode: 1, dest: 1, djoker: 1, c4fac: 1, c4tog: 1, calnav: 1, topicpick: 1, repdel: 1 };
  function show(html, tab, learn) {
    stopTick();
    if (ui.glow && !(E.s && !E.s.over && html.indexOf('id="opts"') >= 0)) ui.glow(0);
    /* Aufgeklappte Bereiche merken, bevor neu gezeichnet wird. */
    [].forEach.call(app.querySelectorAll("details[data-keep]"), function (d) { openState[d.dataset.keep] = d.open; });
    keepTop = keepScroll ? (document.getElementById("scroller") || {}).scrollTop || 0 : 0;
    app.innerHTML = html;
    document.body.classList.toggle("learn", learn === true);
    document.body.classList.toggle("course", learn === "course");
    document.body.classList.toggle("pub", learn === "pub");
    document.body.classList.toggle("ldr", learn === "ldr");
    document.body.classList.toggle("kurs", learn === "kurs");
    document.body.classList.toggle("prof", tab === "profile" && !learn);
    document.body.classList.toggle("play", !learn && tab !== "profile" && tab !== "courses");
    tabs.hidden = !tab;
    document.body.classList.toggle("hastabs", !!tab);
    [].forEach.call(tabs.children, function (b) { b.classList.toggle("on", b.dataset.t === tab); });
    [].forEach.call(tabs.children, function (b) { if (b.dataset.t === tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    var sc = document.getElementById("scroller"); if (sc) sc.scrollTop = keepScroll ? keepTop : 0; else window.scrollTo(0, 0);
    /* Bildschirmleser: Fokus auf die Überschrift bzw. Frage des neuen Bildschirms setzen. */
    var head = app.querySelector("h1, .q");
    if (head) { head.setAttribute("tabindex", "-1"); try { head.focus({ preventScroll: true }); } catch (e) {} }
  }
  /* Kurze Ansage für Bildschirmleser (unsichtbar). */
  var sr = document.getElementById("sr");
  ui.say = function (t) { if (!sr) return; sr.textContent = ""; setTimeout(function () { sr.textContent = t; }, 50); };
  ui.reduced = function () { return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; };
  function bar(p, label) { p = Math.round(Math.max(0, Math.min(100, p))); return '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '"' + (label ? ' aria-label="' + esc(label) + '"' : "") + '><i style="width:' + p + '%"></i></div>'; }
  function btn(act, label, o) {
    o = o || {};
    var d = "";
    for (var k in (o.data || {})) d += " data-" + k + '="' + esc(o.data[k]) + '"';
    return '<button class="btn' + (o.primary ? " primary" : "") + '" data-act="' + act + '"' + d + (o.off ? " disabled" : "") + ">" + esc(label) + (o.sub ? "<small>" + esc(o.sub) + "</small>" : "") + "</button>";
  }
  /* Meldungen nacheinander statt übereinander. Bei vielen auf einmal wird jede kürzer gezeigt (höchstens 6 in der Schlange). */
  var tq = [], tBusy = false;
  function toast(t) { if (tq.length < 6) tq.push(t); if (!tBusy) nextToast(); }
  function nextToast() {
    var t = tq.shift(); if (!t) { tBusy = false; return; }
    tBusy = true;
    var el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = "<b>" + esc(t.title) + "</b>" + (t.sub ? esc(t.sub) : "");
    toastEl.appendChild(el);
    setTimeout(function () { el.remove(); nextToast(); }, tq.length > 2 ? 1500 : 2400);
  }
  WF.on("toast", toast);

  /* Feier-Anzeige für Level, Abzeichen, Modul, Zertifikat, Rekord: mittig, gut sichtbar, schließt nach 3,5 s
     oder per Tippen. Mehrere kommen nacheinander. */
  var cq = [], cBusy = false;
  function celebrate(c) { if (cq.length < 5) cq.push(c); if (!cBusy) nextCeleb(); }
  function nextCeleb() {
    var c = cq.shift(); if (!c) { cBusy = false; return; }
    cBusy = true;
    var el = document.createElement("div");
    el.className = "celeb k-" + (c.kind || "x");
    el.setAttribute("role", "dialog"); el.setAttribute("aria-live", "assertive");
    var sparks = ""; if (!ui.reduced()) for (var i = 0; i < 14; i++) sparks += '<i style="--a:' + (i * 360 / 14) + 'deg;--d:' + (i % 3) * 0.06 + 's"></i>';
    el.innerHTML = '<div class="celeb-card"><div class="celeb-icon">' + sparks + "<b>" + esc(c.icon || "★") + '</b></div><div class="celeb-t">' + esc(c.title) + '</div><div class="celeb-s">' + esc(c.sub || "") + '</div><div class="celeb-tap">Tippen zum Schließen</div></div>';
    document.body.appendChild(el);
    var gone = false, close = function () { if (gone) return; gone = true; el.classList.add("out"); setTimeout(function () { el.remove(); nextCeleb(); }, 220); };
    el.addEventListener("click", close);
    setTimeout(close, 3500);
  }
  ui.celebrate = celebrate;
  WF.on("celebrate", celebrate);

  /* Combo-Glow: leuchtender Rand, der mit jeder richtigen Antwort in Folge stärker wird */
  var glowEl = document.createElement("div"); glowEl.id = "glow"; glowEl.setAttribute("aria-hidden", "true"); document.body.appendChild(glowEl);
  ui.glow = function (streak) {
    var lv = streak >= 10 ? 4 : streak >= 6 ? 3 : streak >= 3 ? 2 : streak >= 1 ? 1 : 0;
    glowEl.className = lv ? "g" + lv : "";
  };

  ui.H = H; ui.show = show; ui.btn = btn; ui.bar = bar; ui.toast = toast; ui.row = function () { return row.apply(null, arguments); };
  ui.prefSeg = function () { return prefSeg.apply(null, arguments); }; ui.start = function (id, c, s) { start(id, c, s); };
  ui.refresh = function () { if (view) view(); };
  /* Nur neu zeichnen, wenn gerade eine Hauptseite mit Menüleiste zu sehen ist (nicht mitten im Spiel oder Duell) */
  ui.refreshTab = function () { if (view && !tabs.hidden) view(); };
  ui.setView = function (f) { view = f; };

  /* Gemeinsame Bausteine: Schwierigkeit und Rubrik sind überall gleich bedienbar. */
  var DIFFS = [["auto", "Auto"], ["1", "Leicht"], ["2", "Mittel"], ["3", "Schwer"]];
  ui.diffSeg = function () {
    var d = S().settings.difficulty;
    return ui.optSeg("Schwierigkeit", "diff", d, DIFFS, { note: d === "auto" ? "Passt sich je Bereich an dein Können an." : "Bevorzugt Fragen dieser Stufe." });
  };
  /* Einheitliche Spiel-Einstellungen: jede Zeile ist Überschrift + Knopfleiste, gleiche Optik in allen Spielen.
     opts: [[Wert, Text], …]; cols: Spalten (Standard: Anzahl der Optionen, höchstens 4); note: kurzer Hinweis darunter. */
  ui.optSeg = function (label, act, cur, opts, o) {
    o = o || {};
    var cols = o.cols || Math.min(opts.length, 4), extra = o.data ? Object.keys(o.data).map(function (k) { return " data-" + k + '="' + esc(o.data[k]) + '"'; }).join("") : "";
    return '<div class="cfg ocfg"><label>' + esc(label) + '</label><div class="seg" role="group" aria-label="' + esc(label) + '" style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr))">' +
      opts.map(function (v) { var on = String(cur) === String(v[0]); return '<button aria-pressed="' + on + '" class="' + (on ? "on" : "") + '" data-act="' + act + '"' + extra + ' data-v="' + esc(v[0]) + '">' + esc(v[1]) + "</button>"; }).join("") + "</div>" +
      (o.note ? '<p class="small mute onote">' + o.note + "</p>" : "") + "</div>";
  };
  /* Einheitliche Startseite eines Spiels: Zurück, Titel, ein Satz, Einstellungen in einer Karte, Startknopf unten fest. */
  ui.setupPage = function (p) {
    return '<button class="ghost" data-act="' + (p.back || "home") + '">‹ Zurück</button><h1 class="sph1">' + esc(p.title) + "</h1>" + (p.desc ? '<p class="mute sdesc">' + esc(p.desc) + "</p>" : "") + (p.top || "") +
      (p.opts ? '<div class="card scard">' + p.opts + "</div>" : "") + (p.body || "") +
      (p.start ? '<div class="nextbar">' + btn(p.start.act, p.start.label, { primary: true, sub: p.start.sub, data: p.start.data, off: p.start.off }) + "</div>" : "");
  };
  /* Einheitliche Übersicht unter dem Kopfband jeder Rubrik („Hub“): Was steht an, drei Kennzahlen, EIN Hauptknopf,
     alles Weitere in einem aufklappbaren Bereich. o: { lead, k, t, sub, stats: [[Wert, Text, act?]], main: {act,label,data}, more: {label, html, key} } */
  ui.hub = function (o) {
    var h = '<section class="hub">';
    h += '<div class="hubtop">' + (o.lead || "") + '<div class="grow">' + (o.k ? '<div class="hubk">' + esc(o.k) + "</div>" : "") + (o.t ? '<div class="hubt">' + o.t + "</div>" : "") + (o.sub ? '<div class="hubs">' + o.sub + "</div>" : "") + "</div></div>";
    if (o.stats && o.stats.length) h += '<div class="hubchips">' + o.stats.map(function (x) { return (x[2] ? '<button data-act="' + x[2] + '"' + (x[3] !== undefined ? ' data-c="' + esc(x[3]) + '"' : "") + ">" : "<span>") + "<b>" + x[0] + "</b> " + esc(x[1]) + (x[2] ? "</button>" : "</span>"); }).join("") + "</div>";
    if (o.extra) h += o.extra;
    if (o.main) h += btn(o.main.act, o.main.label, { primary: true, data: o.main.data, sub: o.main.sub }).replace('class="btn primary"', 'class="btn primary hubgo"');
    /* more: ein Bereich oder eine Liste mehrerer aufklappbarer Bereiche { key, label, html } */
    [].concat(o.more || []).forEach(function (m) { h += '<details class="hubmore" data-keep="' + m.key + '"' + ui.keepOpen(m.key) + '><summary><span>' + m.label + '</span><span class="hubchev" aria-hidden="true">⌄</span></summary><div class="hubin">' + m.html + "</div></details>"; });
    return h + "</section>";
  };
  /* Einheitliches Spielende: großer Ergebnis-Kopf und unten fest eine Aktionsleiste
     (links kleine Zweit-Aktionen mit Symbol, rechts der große Hauptknopf). */
  ui.endHero = function (o) {
    return '<div class="endhero' + (o.tone ? " " + o.tone : "") + '">' + (o.k ? '<div class="ehk">' + esc(o.k) + "</div>" : "") + '<div class="ehbig">' + o.big + "</div>" +
      (o.sub ? '<div class="ehsub">' + o.sub + "</div>" : "") + (o.extra || "") +
      (o.chips && o.chips.length ? '<div class="ehchips">' + o.chips.map(function (c) { return '<span class="ehchip">' + c + "</span>"; }).join("") + "</div>" : "") + "</div>";
  };
  ui.endBar = function (main, more) {
    function data(d) { var x = ""; for (var k in (d || {})) x += " data-" + k + '="' + esc(d[k]) + '"'; return x; }
    return '<div class="endbar">' + (more || []).map(function (b) {
      return '<button class="endsec" data-act="' + b.act + '"' + data(b.data) + '><span class="eic" aria-hidden="true">' + (b.icon || "‹") + "</span><span>" + esc(b.label) + "</span></button>";
    }).join("") + '<button class="endmain" data-act="' + main.act + '"' + data(main.data) + '><span class="eic" aria-hidden="true">' + (main.icon || "↻") + "</span><span>" + esc(main.label) + (main.sub ? "<small>" + esc(main.sub) + "</small>" : "") + "</span></button></div>";
  };
  ui.rubrikSel = function () {
    var cur = S().settings.playC || "";
    return '<div class="cfg"><label>Rubrik</label><select id="rub" class="inp"><option value="">Alle Themen</option>' + D.topics.map(function (t) { return '<option value="' + esc(t.c) + '"' + (t.c === cur ? " selected" : "") + ">" + esc(t.c) + "</option>"; }).join("") + "</select></div>";
  };
  ui.playC = function () { return S().settings.playC || null; };
  app.addEventListener("change", function (e) { if (e.target.id === "rub") { S().settings.playC = e.target.value; WF.store.save(); if (view === home) home(); } });
  /* Eingabefelder mit data-input="name" rufen H[name](feld) bei jeder Eingabe auf (z. B. Suche). */
  app.addEventListener("input", function (e) { var f = e.target.dataset && H[e.target.dataset.input]; if (f) f(e.target); });
  /* Aufgeklappte Bereiche (details mit data-keep) bleiben nach dem Neuzeichnen offen; show() liest den Zustand vorher aus. */
  ui.keepOpen = function (k) {
    var d = app.querySelector('details[data-keep="' + k + '"]');
    if (d) openState[k] = d.open;
    return openState[k] ? " open" : "";
  };
  function prefSeg(label, key, opts) { return ui.optSeg(label, "pref", S().settings[key], opts, { data: { k: key } }); }
  ui.applyPrefs = function () {
    var st = S().settings, r = document.documentElement;
    if (st.theme === "light" || st.theme === "dark") r.setAttribute("data-theme", st.theme); else r.removeAttribute("data-theme");
    r.style.setProperty("--fs", { s: .92, m: 1, l: 1.12 }[st.font] || 1);
  };
  H.pref = function (d) { S().settings[d.k] = d.v; WF.store.save(); ui.applyPrefs(); profile(); };
  /* Farbe je Thema (gleiche Reihenfolge wie die Kacheln auf der Startseite) */
  var PAL = ["#2f5bea", "#e8590c", "#7a4bf0", "#d6336c", "#0c8599", "#2b8a3e", "#c2410c", "#4c6ef5"];
  ui.topicColor = function (c) { for (var i = 0; i < D.topics.length; i++) if (D.topics[i].c === c) return PAL[i % PAL.length]; return PAL[0]; };
  function ring(pct, col, label) {
    return '<span class="ring" style="--p:' + (pct > 0 ? Math.max(pct, 3) : 0) + ";--c:" + col + '" aria-hidden="true"><b>' + label + "</b></span>";
  }
  ui.ring = ring;
  /* „Was kann ich schon?“: je Thema ein Ring (Anteil gemeistert), darunter gesehen und Trefferquote. */
  function knowledgeMap() {
    var worst = null, totN = 0, totM = 0, totS = 0, tiles = "";
    D.topics.forEach(function (t) {
      var n = E.totalIn(t.c), k = E.knownIn(t.c), p = E.levelPct(t.c), a = E.accIn(t.c);
      totN += n; totM += p * n; totS += k;
      tiles += '<button class="kt" data-act="stat" data-c="' + esc(t.c) + '"><span class="ktdot" style="background:' + ui.topicColor(t.c) + '"></span><span class="t">' + esc(t.c) + '</span><span class="ktpct">' + E.fmtPct(p) + ' %</span><span class="ktbar"><i style="width:' + Math.max(1, Math.min(100, p)) + "%;background:" + ui.topicColor(t.c) + '"></i></span><span class="small mute">' + k + " von " + n + " gewusst" + (a.t ? " · " + U.pct(a.r, a.t) + " % richtig" : "") + "</span></button>";
      t.subs.forEach(function (sb) { var sa = E.accIn(t.c, sb); if (sa.t >= 5 && (!worst || U.pct(sa.r, sa.t) < worst.p)) worst = { c: t.c, n: sb, p: U.pct(sa.r, sa.t) }; });
    });
    var tp = totN ? totM / totN : 0;
    /* Eine Karte: Gesamtstand, darunter aufklappbar je Thema, dann der Weg zu allen Statistiken */
    var h = '<div class="card kbox"><div class="ksum">' + ring(tp, "var(--accent)", E.fmtPct(tp) + "%") + '<div class="grow"><b>Wissensstand ' + E.fmtPct(tp) + ' %</b><p class="small mute" style="margin:2px 0 0">' + totS + " von " + totN + " Fragen gewusst. Wiederholen nach Tagen füllt den Ring ganz.</p></div></div>";
    h += '<details class="kin" data-keep="kmap"' + ui.keepOpen("kmap") + '><summary><span>Wissen je Thema</span><span class="hubchev" aria-hidden="true">⌄</span></summary><div class="ktiles">' + tiles + "</div></details>";
    h += '<button class="kin krow" data-act="stat" data-c=""><span>Alle Statistiken</span><span aria-hidden="true">›</span></button></div>';
    return h;
  }
  H.diff = function (d) { S().settings.difficulty = d.v; WF.store.save(); if (view) view(); };
  ui.loading = function () { app.innerHTML = '<div class="loadc mute">Lädt …</div>'; tabs.hidden = true; };
  ui.failed = function (m) { app.innerHTML = '<div class="loadc"><p>Die Fragen konnten nicht geladen werden.</p><p class="mute small">' + esc(m) + '</p>' + btn("boot", "Nochmal versuchen") + "</div>"; };
  H.boot = function () { WF.boot(); };

  ui.views = ui.views || {};
  /* Zurück: Man kommt dorthin zurück, woher man kam. lastTab ist die zuletzt gewählte Rubrik (Spielen, Lernen, Kurse, Profil),
     ret die Seite, von der aus ein Spiel gestartet wurde (z. B. Einstellungen, Themenseite). */
  var lastTab = "home", ret = null, TABS = { home: 1, areas: 1, courses: 1, profile: 1 };
  ui.go = function (name, a, b) { if (TABS[name]) { lastTab = name; ret = null; } (({ home: home, areas: areas, profile: profile, scope: scope })[name] || ui.views[name])(a, b); };
  ui.tab = function () { return lastTab; };
  ui.back = function () { var r = ret; ret = null; if (r) r(); else ui.go(lastTab); };
  H.back = function () { ui.back(); };
  ui.markRet = function () { if (view) ret = view; };
  /* System-Zurück (Android-Taste, Wischgeste, Browser-Pfeil): Ein Schutz-Eintrag im Verlauf fängt sie ab, damit die App
     nicht geschlossen wird. Sie wirkt wie der Zurück- bzw. Beenden-Knopf oben auf der Seite (alle haben die Klasse „ghost“).
     Ohne solchen Knopf: in der App zurück; auf einer Rubrik-Startseite zu „Spielen“; erst dort verlässt Zurück die App. */
  (function () {
    if (!window.history || !history.pushState) return;
    var armed = false;
    function arm() { try { history.pushState({ wf: 1 }, ""); armed = true; } catch (e) { armed = false; } }
    window.addEventListener("popstate", function () {
      if (!armed) return;
      armed = false;
      var cel = document.querySelector(".celeb:not(.out)");
      if (cel) { cel.click(); arm(); return; }
      if (ui.closeSheet && ui.closeSheet()) { arm(); return; }
      var b = app.querySelector("button.ghost");
      if (b && !b.disabled) { b.click(); arm(); return; }
      if (tabs.hidden) { ui.back(); arm(); return; }
      if (lastTab !== "home") { ui.go("home"); arm(); return; }
      history.back();
    });
    arm();
  })();
  tabs.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) ui.go(b.dataset.t); });
  /* Tippen auf den oberen Rand (schmaler Streifen ganz oben) oder auf freie Fläche im Kopfband scrollt nach oben */
  function toTop() { var sc = document.getElementById("scroller"); if (!sc) return; try { sc.scrollTo({ top: 0, behavior: ui.reduced() ? "auto" : "smooth" }); } catch (e) { sc.scrollTop = 0; } }
  var tt = document.getElementById("totop"); if (tt) tt.addEventListener("click", toTop);
  app.addEventListener("click", function (e) {
    if (e.target.closest("[data-act], a, button, input, textarea, select, summary")) return;
    if (e.target.closest(".sechead, .topbar")) toTop();
  });
  app.addEventListener("click", function (e) {
    var t = e.target.closest("[data-act]");
    if (!t || t.disabled) return;
    var f = H[t.dataset.act];
    /* Auswahlknöpfe, die nur dieselbe Seite neu zeichnen: Die Seite bleibt an ihrer Stelle, statt nach oben zu springen */
    keepScroll = !!KEEP[t.dataset.act];
    try { if (f) f(t.dataset, t); } finally { keepScroll = false; }
  });

  function start(id, c, s) {
    if (view) ret = view;
    if (!E.start(id, { c: c || null, s: s || null })) { toast({ title: "Keine passenden Fragen", sub: id === "missed" ? "Hier gibt es noch keine Fehler." : "" }); return; }
    quiz();
  }
  H.start = function (d) { start(d.m, d.c, d.s); };
  ui.startWith = function (id, scope, opts) {
    if (view) ret = view;
    if (!E.start(id, scope, opts)) { toast({ title: "Keine passenden Fragen" }); return; }
    quiz();
  };

  /* Kopfbereich der Rubriken: farbiges Band mit Symbol, damit man sofort sieht, wo man ist. */
  /* Schlichte Linien-Symbole (gleicher Stil wie die Menüleiste) */
  var ICO = ui.ICO = {
    map: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0113 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>',
    flag: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/></svg>',
    cards: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="14" height="12" rx="2"/><path d="M7 7V5a2 2 0 012-2h10a2 2 0 012 2v10a2 2 0 01-2 2h-2"/></svg>'
  };
  var SECICO = {"prof": "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21c0-4 4-6 8-6s8 2 8 6\"/></svg>", "play": "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M8 5v14l11-7z\"/></svg>", "learn": "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 5h6a3 3 0 013 3v12a2 2 0 00-2-2H4zM20 5h-6a3 3 0 00-3 3v12a2 2 0 012-2h7z\"/></svg>", "course": "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M2 9l10-5 10 5-10 5z\"/><path d=\"M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5\"/><path d=\"M22 9v6\"/></svg>"};
  ui.sechead = function (kind, title, sub, extra) {
    return '<header class="sechead sh-' + kind + '"><div class="shrow"><button class="shic" data-act="secgo" data-k="' + kind + '" aria-label="' + ({ play: "Jetzt spielen", learn: "Lernen starten", course: "Kurs fortsetzen", prof: "Level ansehen" }[kind] || title) + '">' + (SECICO[kind] || "") + '</button><div class="grow"><h1>' + esc(title) + "</h1>" + (sub ? "<p>" + esc(sub) + "</p>" : "") + "</div></div>" + (extra || "") + "</header>";
  };

  /* ---------- Spielen (Startseite, blau) ---------- */
  function pills() {
    var st = S(), L = E.levelOf(st.xp), strk = E.curStreak(), today = st.days[U.today()] || 0;
    return '<div class="pills"><button class="pill lvl" data-act="levels" aria-label="Levelübersicht öffnen">Level ' + L + " · " + E.titleOf(L) + ' ›</button><button class="pill" data-act="streakinfo" aria-label="Serie und Serienschutz erklären">Serie ' + strk + ((st.streak.freeze || 0) ? " · 🛡 " + st.streak.freeze : "") + ' ›</button></div>';
  }
  function row(act, ico, title, sub, data, off) {
    var d = ""; for (var k in (data || {})) d += " data-" + k + '="' + esc(data[k]) + '"';
    return '<button class="item' + (off ? " off" : "") + '" data-act="' + act + '"' + d + (off ? " disabled" : "") + '><span class="ico" aria-hidden="true">' + ico + '</span><div class="grow"><div class="t">' + esc(title) + '</div><div class="small mute">' + esc(sub) + '</div></div><span class="chev" aria-hidden="true">›</span></button>';
  }
  /* Spielen: oben EIN großer Knopf für eine schnelle Runde, darunter kompakt „Heute“ (Tagesrätsel, Aufgaben, Themenwoche …),
     dann die weiteren Spielarten als schmale Kacheln. Weniger auf einmal, klarer Fokus. */
  function home() {
    view = home;
    var st = S(), goal = E.consts.GOAL, today = Math.min(st.days[U.today()] || 0, goal), topic = st.settings.playC || "Alle Themen";
    /* Kopfband wie bei den anderen Rubriken (ohne Zusatzzeile). Level und Serie stehen oben in der Hauptkarte. */
    var L = E.levelOf(st.xp), strk = E.curStreak(), fr = st.streak.freeze || 0;
    var h = ui.sechead("play", "Spielen", "Teste dein Wissen in kurzen Runden. Jeden Tag ein bisschen klüger.");
    h += ui.hub({ t: "10 Fragen · " + esc(topic),
      stats: [["Level " + L, "", "levels"], ["🔥 " + strk, strk === 1 ? "Tag" : "Tage", "streakinfo"], [today >= goal ? "✓" : today + "/" + goal, "heute"]],
      main: { act: "quick", label: "▶ Jetzt spielen" },
      more: { key: "playset", label: "Thema und Schwierigkeit", html: ui.rubrikSel() + ui.diffSeg() } });
    var ctx = { st: st };
    var today2 = WF.slot("today", ctx);
    if (today2) h += '<h2>Heute</h2><div class="card tlist">' + today2 + "</div>";
    h += '<h2>Weitere Spiele</h2><div class="card glist gamelist">' + WF.slot("home", ctx, 11, 40) + "</div>";
    var fr = WF.slot("home", ctx, 40);
    if (fr) h += '<h2>Mit Freunden</h2><div class="tiles mini">' + fr + "</div>";
    show(h, "home", false);
  }
  /* Das Symbol im Kopfband ist selbst ein Startknopf (viele tippen intuitiv darauf) */
  H.secgo = function (d) {
    var st = S();
    if (d.k === "play") return H.quick();
    if (d.k === "learn") {
      var last = st.settings.last, fav = st.settings.fav || [];
      if (last) return start("learn", last.c, last.s);
      if (fav.length) return ui.startWith("learn", { c: null, s: null, sel: fav });
      return start("learn", null, null);
    }
    if (d.k === "course" && H.cgoany) return H.cgoany();
    if (d.k === "prof" && H.levels) return H.levels();
  };
  H.quick = function () { ui.startWith("classic", { c: ui.playC(), s: null }); };
  H.topicpick = function () { openState.topicpick = !openState.topicpick; home(); };
  /* Tagesrätsel als erste Zeile in „Heute“ */
  WF.registerEntry({ where: "today", order: 0, render: function () {
    var st = S(), done = st.dailyDone[U.today()];
    if (!done) return '<button class="trow hot" data-act="start" data-m="daily"><span class="tic">☀</span><span class="grow"><b>Tagesrätsel</b><span class="small mute">5 Fragen, für alle gleich</span></span><span class="tgo">Spielen</span></button>';
    var txt = done.n && done.n < E.consts.DAILY_N ? "abgebrochen" : done.s + " von " + E.consts.DAILY_N;
    return '<div class="trow"><span class="tic ok">✓</span><span class="grow"><b>Tagesrätsel</b><span class="small mute">' + txt + " · morgen gibt es ein neues</span></span>" + (done.log ? '<button class="link small" data-act="share">Teilen</button>' : "") + "</div>";
  } });
  H.play = function (d) { start(d.m, ui.playC(), null); };

  /* ---------- Lernen (orange) ---------- */
  /* Lernen: EIN großer Knopf zum Weiterlernen, darunter Themen als Kacheln, die direkt starten.
     Lernpfade kompakt, alles Weitere (Suche, Merkliste, Schwierigkeit …) unter „Mehr“. */
  function areas() {
    view = areas;
    var st = S(), last = st.settings.last, fav = st.settings.fav || [], due = E.dueList({}).length;
    var h = ui.sechead("learn", "Lernen", "Ohne Zeitdruck. Was du nicht weißt, kommt wieder, bis es sitzt.");
    var title = last ? (last.s || last.c) : fav.length ? "Deine Themen" : "Alle Themen", tp = 0, tn = 0, mis = E.missedList({}).length, sav = E.savedList().length;
    D.topics.forEach(function (t) { var n = E.totalIn(t.c); tn += n; tp += E.levelPct(t.c) * n; }); tp = tn ? tp / tn : 0;
    var sub = due ? due + (due === 1 ? " Wiederholung ist" : " Wiederholungen sind") + " fällig und kommen zuerst." : last ? "Dort machst du weiter." : "Du lernst, was noch nicht sitzt.";
    h += ui.hub({ k: last ? "Weiter mit" : "", t: esc(title),
      stats: [[E.fmtPct(tp) + " %", "Wissen", "stat", ""], [String(due), "fällig"], [String(mis), "Fehler"]],
      main: last || !fav.length ? { act: "start", label: last ? "Weiterlernen" : "Lernen starten", data: { m: "learn", c: last ? last.c || "" : "", s: last ? last.s || "" : "" } } : { act: "favgo", label: "Lernen starten" },
      more: { key: "learnmore", label: "Wiederholen, Merkliste, Suche, Einstellungen", html: WF.slot("areas", { st: st }) + '<div style="margin-top:10px">' + ui.diffSeg() + "</div>" } });
    h += '<h2>Themen</h2><div class="ttiles">';
    D.topics.forEach(function (t) {
      var p = E.levelPct(t.c);
      h += '<button class="ttile" data-act="start" data-m="learn" data-c="' + esc(t.c) + '" data-s="">' + ring(p, ui.topicColor(t.c), E.fmtPct(p) + "%") + '<span class="t">' + esc(t.c) + "</span></button>";
    });
    h += '<button class="ttile tcards" data-act="cards" data-c="" data-s=""><span class="ring tico" aria-hidden="true"><b>' + ICO.cards + '</b></span><span class="t">Karteikarten<small>aus allen Themen</small></span></button>';
    h += WF.slot("learntiles", { st: st });
    h += '</div><button class="link small" style="margin-top:10px" data-act="setup" data-m="learn">Bereiche einzeln auswählen ›</button>';
    show(h, "areas", true);
  }
  function progressItem(c, s, title, sub) {
    var n = E.totalIn(c, s), k = E.knownIn(c, s), p = E.levelPct(c, s);
    return '<button class="item" data-act="scope" data-c="' + esc(c) + '" data-s="' + esc(s || "") + '">' + (n ? ring(p, ui.topicColor(c), E.fmtPct(p) + "%") : "") + '<div class="grow"><div class="t">' + esc(title) + '</div><div class="small mute">' + esc(sub || "") + (n ? (sub ? " · " : "") + k + " von " + n + " gewusst" : "") + '</div></div><span class="chev" aria-hidden="true">›</span></button>';
  }
  function scope(c, s) {
    s = s || null;
    view = function () { scope(c, s); };
    var n = E.totalIn(c, s), k = E.knownIn(c, s), lp = E.levelPct(c, s), acc = E.accIn(c, s), d = { c: c, s: s || "" };
    function dm(id) { return { m: id, c: d.c, s: d.s }; }
    var h = '<button class="ghost" data-act="' + (s ? "scope" : "areas") + '" data-c="' + esc(c) + '" data-s="">‹ Zurück</button>';
    h += "<h1>" + esc(s || c) + "</h1>";
    if (n) h += '<div class="card ksum">' + ring(lp, ui.topicColor(c), E.fmtPct(lp) + "%") + '<div class="grow"><b>Wissensstand ' + E.fmtPct(lp) + ' %</b><p class="small mute" style="margin:2px 0 0">' + (s ? esc(c) + " · " : "") + k + " von " + n + " gewusst" + (acc.t ? " · " + U.pct(acc.r, acc.t) + " % richtig" : "") + "</p></div></div>";
    else h += '<p class="mute">' + (s ? esc(c) + " · " : "") + "Zufällig erzeugte Aufgaben</p>";
    h += '<div class="hero" style="margin-top:16px"><h3>Lernen</h3><p>Erst, was noch nicht sitzt.</p>' + btn("start", "Lernrunde starten", { data: dm("learn") }) + "</div>";
    h += WF.slot("scope", { c: c, s: s, n: n });
    h += '<div class="card cfg" style="margin:12px 0">' + ui.diffSeg() + "</div>";
    h += '<div class="playc"><h2>In diesem Bereich spielen</h2><div class="grid2">' + btn("start", "Test", { sub: "10 Fragen", data: dm("classic") }) + btn("start", "Blitz", { sub: "60 Sekunden", data: dm("blitz") }) + "</div>" + '<div style="margin-top:10px">' + btn("start", "Überleben", { sub: "3 Leben", data: dm("survive") }) + "</div></div>";
    if (!s) {
      h += "<h2>Bereiche</h2>";
      D.subsOf(c).forEach(function (x) { h += progressItem(c, x, x, ""); });
    }
    show(h, "areas", true);
  }
  H.areas = function () { areas(); };
  H.scope = function (d) { scope(d.c, d.s || null); };

  /* ---------- Quiz ---------- */
  function dots(d) { return '<span aria-hidden="true">' + "●".repeat(d) + "○".repeat(3 - d) + '</span><span class="sr-only">Schwierigkeit ' + ["leicht", "mittel", "schwer"][d - 1] + "</span>"; }
  function livesLabel(s) { return s.lives + " von " + s.m.lives + " Leben"; }
  function quiz() {
    var s = E.s, m = s.m, x = E.cur(), info, prog = "";
    /* Blitz: Uhr steht während der Auflösung und läuft mit der neuen Frage weiter */
    if (m.timer && s.left != null) { s.endAt = Date.now() + s.left * 1000; s.left = null; }
    if (m.lives) { var hs = ""; for (var i = 0; i < m.lives; i++) hs += i < s.lives ? "♥" : "♡"; info = '<span class="chip lives" id="lv" role="img" aria-label="' + livesLabel(s) + '">' + hs + "</span>"; }
    else if (m.timer) { info = '<span class="chip" id="tm" role="timer" aria-live="off">' + Math.ceil(E.timeLeft()) + " s</span>"; prog = '<div class="bar" aria-hidden="true"><i id="tb" style="width:' + (E.timeLeft() / m.timer * 100) + '%"></i></div>'; }
    else if (m.extend) { info = '<span class="chip">' + (s.score + s.wrong.length) + " beantwortet</span>"; }
    else { info = '<span class="chip">' + (s.idx + 1) + " / " + s.round.length + "</span>"; prog = bar(s.idx / s.round.length * 100, "Fortschritt der Runde"); }
    if (!m.learn && !m.timer) prog += '<div class="qtime" id="qt" aria-hidden="true"><i></i></div>';
    var h = '<div class="topbar"><button class="ghost" data-act="quit">✕ Beenden</button>' + (m.learn ? '<span class="mode-tag">Lernen</span>' : "") + (s.streak > 1 ? '<span class="chip combo" id="combo">' + comboTxt(s.streak) + "</span>" : '<span class="chip combo" id="combo" hidden></span>') + info + "</div>" + prog;
    h += '<div class="qmeta">' + esc(x.c) + " · " + esc(x.s) + " · " + dots(x.d || 2) + (x.retry ? " · Wiederholung" : "") + "</div>";
    h += '<p class="q">' + U.qh(x) + "</p>";
    /* Ein Feature kann den Antwortbereich ersetzen (z. B. freie Eingabe, typein.js). */
    var custom = WF.answerArea ? WF.answerArea(x, s) : null;
    if (m.helps !== "none") {
      var lim = m.helps === "limited";
      h += '<div class="helps-label">Hilfen</div><div class="helps">' + (custom ? "" : '<button data-act="fifty"' + (E.canHelp("fifty") ? "" : " disabled") + ">50:50" + (lim ? " (" + s.jokers.fifty + ")" : "") + "</button>") + '<button data-act="hint"' + (E.canHelp("hint") ? "" : " disabled") + ">Hinweis" + (lim ? " (" + s.jokers.hint + ")" : "") + "</button></div>";
      if (x.hintShown) h += '<div class="hint">' + esc(x.h) + "</div>";
    }
    if (custom) h += custom;
    else {
      h += '<div id="opts" class="' + (x.big ? "bigopts" : "") + '" role="group" aria-label="Antworten">';
      x.opts.forEach(function (o, i) {
        var gone = x.hidden.indexOf(i) >= 0;
        h += '<button class="ans' + (gone ? " gone" : "") + '" data-act="pick" data-i="' + i + '"' + (gone ? " disabled" : "") + ">" + WF.util.ot(o.t) + "</button>";
      });
      h += "</div>";
    }
    h += '<div id="fb" aria-live="polite"></div>';
    show(h, null, !!m.learn);
    if (m.timer) tick = setInterval(function () {
      var t = E.timeLeft(), tm = document.getElementById("tm"), tb = document.getElementById("tb");
      if (tm) tm.textContent = Math.ceil(t) + " s";
      if (tb) tb.style.width = (t / m.timer * 100) + "%";
      if (t <= 0) { stopTick(); E.finish(); result(); }
    }, 200);
  }
  H.fifty = function () { if (E.useFifty()) quiz(); };
  H.hint = function () { if (E.useHint()) quiz(); };
  /* Schutz vor Doppeltipp auf „Weiter“: kurz nach dem Anzeigen zählt ein Tipp noch nicht als Antwort */
  H.pick = function (d) { if (E.s && !E.s.m.auto && Date.now() - E.s.shownAt < 450) return; var r = E.answer(+d.i); if (r) paint(r); };

  ui.paint = function (r) { paint(r); };
  ui.refreshQuiz = function () { quiz(); };
  function comboTxt(n) { var m = E.mult(n); return "🔥 " + n + (m > 1 ? " · ×" + m : ""); }
  ui.comboTxt = comboTxt;
  function paint(r) {
    var s = E.s, x = r.x, btns = app.querySelectorAll(".ans");
    x.opts.forEach(function (o, i) {
      var b = btns[i];
      if (!b) return;
      b.disabled = true;
      if (b.classList.contains("gone")) return;
      if (o.ok) b.classList.add("ok"); else if (i === r.picked) b.classList.add("bad"); else b.classList.add("dim");
      if (o.ok || i === r.picked) b.setAttribute("aria-label", o.t + (o.ok ? (i === r.picked ? ", deine Antwort, richtig" : ", richtige Antwort") : ", deine Antwort, falsch"));
    });
    ui.say(r.ok ? "Richtig." : "Falsch. Richtig ist: " + x.opts.filter(function (o) { return o.ok; })[0].t);
    /* Hilfen bleiben an ihrem Platz (nur gesperrt), damit nichts nach oben springt */
    [].forEach.call(app.querySelectorAll(".helps button"), function (b) { b.disabled = true; });
    var lv = document.getElementById("lv");
    if (lv) { var hs = ""; for (var i = 0; i < s.m.lives; i++) hs += i < s.lives ? "♥" : "♡"; lv.textContent = hs; lv.setAttribute("aria-label", livesLabel(s)); }
    /* Spielgefühl: Animation, fliegende Punkte, Combo-Anzeige, Zeitbalken anhalten */
    var qt = document.getElementById("qt"); if (qt) qt.classList.add("stop");
    ui.glow(r.ok ? s.streak : 0);
    var cb = document.getElementById("combo");
    if (cb) { if (r.ok && s.streak > 1) { cb.hidden = false; cb.textContent = comboTxt(s.streak); cb.classList.remove("bump"); void cb.offsetWidth; cb.classList.add("bump"); } else if (!r.ok) cb.hidden = true; }
    var pb = r.picked >= 0 ? btns[r.picked] : null;
    if (pb && !ui.reduced()) { pb.classList.add(r.ok ? "pop" : "shake"); if (r.ok && r.gain) { var fl = document.createElement("span"); fl.className = "floatxp"; fl.textContent = "+" + r.gain; pb.appendChild(fl); } }
    if (s.m.auto) { if (s.m.timer) { stopTick(); s.left = E.timeLeft(); } s.adv = setTimeout(next, r.ok ? 600 : 1300); return; }
    var auto = false; /* Automatisch weiter nur im Blitz (s.m.auto, siehe oben): sonst bleibt die Auflösung stehen */
    var right = x.opts.filter(function (o) { return o.ok; })[0], picked = r.picked >= 0 ? x.opts[r.picked] : r.given;
    var f = '<div class="fb ' + (r.ok ? "ok" : "bad") + '"><b class="h">' + (r.ok ? "Richtig" + (r.gain ? " · +" + r.gain + " XP" : "") + (r.mult > 1 ? ' <span class="multi">×' + r.mult + "</span>" : "") : "Nicht ganz") + "</b>";
    if (r.slow) f += '<p class="small">Länger überlegt? Die Frage kommt bald wieder, bis sie sitzt.</p>';
    if (auto) f += '<button class="link small" data-act="fbmore">Erklärung ansehen</button><div class="fbmore" hidden>';
    if (!r.ok) {
      f += "<p>Richtig: <b>" + WF.util.ot(right.t) + "</b></p>";
      if (r.typed) f += '<p class="small">Deine Eingabe: „' + esc(picked.t) + '“</p>';
      if (picked.why) f += "<p><b>Warum nicht " + WF.util.oq(picked.t) + "?</b> " + esc(picked.why) + "</p>";
    }
    if (x.e) f += "<p>" + (x.p === 1 ? '<span class="core">Kernwissen</span> ' : "") + esc(x.e) + "</p>";
    if (x.m) f += '<p class="esel"><b>Eselsbrücke:</b> ' + esc(x.m) + "</p>";
    if (x.src) f += '<p class="small mute">Quelle: ' + esc(x.src) + "</p>";
    f += '<p class="small" style="margin-top:8px;display:flex;gap:16px"><button class="link" data-act="save">' + (S().saved[x.id] ? "★ Gemerkt" : "☆ Merken") + '</button><button class="link" data-act="report">Frage melden</button></p>';
    if (r.mastered) f += '<p class="small"><b>Gemeistert.</b> Das sitzt jetzt.</p>';
    var rq = !x.gen && S().qs[x.id];
    if (rq && rq.due && !r.requeued) {
      var dd = Math.round((new Date(rq.due + "T12:00:00") - new Date(WF.util.today() + "T12:00:00")) / 864e5);
      f += '<p class="small mute nextrev">' + (dd <= 0 ? "🔁 Kommt heute noch einmal dran." : "🔁 Nächste Wiederholung in " + (dd === 1 ? "1 Tag" : dd + " Tagen") + (rq.hard ? " · Problemfrage: oft verwechselt" : "") + ".") + "</p>";
    }
    if (r.requeued) f += '<p class="small">Die Frage kommt gleich noch einmal.</p>';
    var others = x.opts.filter(function (o, i) { return o.why && i !== r.picked && !o.ok; });
    if (others.length) {
      f += "<details><summary>Die anderen Antworten</summary><ul>";
      others.forEach(function (o) { f += "<li><b>" + WF.util.ot(o.t) + ":</b> " + esc(o.why) + "</li>"; });
      f += "</ul></details>";
    }
    if (auto) f += "</div>";
    f += "</div>";
    var box = document.getElementById("fb");
    box.innerHTML = f;
    /* „Weiter“ klebt unten am Bildschirm; die Seite scrollt nicht von selbst (weniger Bewegung) */
    box.insertAdjacentHTML("afterend", '<div class="nextbar">' + btn("next", r.last ? "Ergebnis ansehen" : "Weiter", { primary: true }) + "</div>");
    var nb0 = app.querySelector(".nextbar");
    if (box.getBoundingClientRect().top > window.innerHeight - 120 && nb0) nb0.insertAdjacentHTML("afterbegin", '<button class="fbhint" data-act="fbjump">↓ Erklärung</button>');
    var nb = app.querySelector('.nextbar [data-act="next"]'); if (nb) try { nb.focus({ preventScroll: true }); } catch (e) {}
    if (auto && nb) {
      nb.classList.add("autobar"); nb.insertAdjacentHTML("beforeend", '<i aria-hidden="true"></i>');
      s.adv = setTimeout(next, 1800);
      box.addEventListener("click", function (ev) { if (!ev.target.closest('[data-act="next"]')) { E.clearAdv(); nb.classList.remove("autobar"); } });
    }
  }
  H.fbjump = function (d, t) { var b = document.getElementById("fb"); if (b) b.scrollIntoView({ behavior: "auto", block: "start" }); t.remove(); };
  H.fbmore = function (d, t) { E.clearAdv(); var m = app.querySelector(".fbmore"); if (m) m.hidden = false; t.remove(); var nb = app.querySelector(".autobar"); if (nb) nb.classList.remove("autobar"); };
  H.save = function (d, t) {
    var x = E.cur(), sv = S().saved;
    if (sv[x.id]) { delete sv[x.id]; t.textContent = "☆ Merken"; } else { sv[x.id] = 1; t.textContent = "★ Gemerkt"; }
    WF.store.save();
  };
  /* H.report steht in reports.js */
  function next() { if (!E.s) return; E.next() === "result" ? result() : quiz(); }
  H.next = next;
  H.quit = function () {
    var s = E.s;
    E.clearAdv();
    if (s.score + s.wrong.length === 0) { s.over = true; ui.back(); return; }
    E.finish(); result();
  };

  /* ---------- Ergebnis ---------- */
  function result() {
    view = null;
    var s = E.s, m = s.m, n = s.score + s.wrong.length;
    /* Kopf: Ergebnis groß, Sterne aus game.js (Slot "resulthead"), Kennzahlen als Chips */
    var h = ui.endHero({ k: m.title + (s.scope.sel ? " · Eigene Auswahl" : s.scope.s || s.scope.c ? " · " + (s.scope.s || s.scope.c) : ""), big: m.timer || m.lives ? s.score + " richtig" : s.score + " von " + n,
      extra: WF.slot("resulthead", { s: s }), chips: ["+" + s.roundXP + " XP", "Beste Serie " + s.best].concat(s.record ? ["Neuer Rekord"] : []).concat(s.mastNew ? [s.mastNew + " neu gemeistert"] : []) });
    h += WF.slot("result", { s: s });
    s.newBadges.forEach(function (b) { h += '<div class="card"><b>Abzeichen: ' + esc(b.n) + "</b><br><span class=\"small mute\">" + esc(b.d) + "</span></div>"; });
    if (s.wrong.length) {
      h += "<h2>Das kannst du noch mitnehmen</h2>" + '<div class="card">';
      s.wrong.forEach(function (w) {
        h += '<div class="wrong"><b>' + esc(w.q) + "</b><br>Richtig: " + WF.util.ot(w.right) + '<br><span class="mute">Deine Antwort: ' + WF.util.ot(w.given) + (w.why ? " – " + esc(w.why) : "") + "</span>" + (w.e ? "<br>" + esc(w.e) : "") + "</div>";
      });
      h += "</div>";
    }
    h += m.daily ? ui.endBar({ act: "back", label: "Fertig", icon: "✓" }) : ui.endBar({ act: "again", label: "Nochmal", sub: m.title }, [{ act: "back", label: "Zurück" }]);
    show(h, null, !!m.learn);
  }
  H.home = function () { ui.go(lastTab); };
  H.again = function () { var s = E.s; ui.startWith(s.m.id, s.scope, s.opts); };

  /* ---------- Profil ---------- */
  function profile() {
    view = profile;
    var st = S(), L = E.levelOf(st.xp), a = E.lvlStart(L), b = E.lvlStart(L + 1), t = st.tot, diff = st.settings.difficulty;
    /* Profil als „Ausweis“: bewusst anders als die Spiel-Rubriken (ruhig, mittig, gruppierte Listen). */
    var lp = L >= E.MAXLVL ? 100 : U.pct(st.xp - a, b - a), nm = (st.settings.myName || "").trim();
    var nb = Object.keys(st.badges).length, badgeHtml = '<div class="badges">';
    WF.badges.forEach(function (b) { badgeHtml += '<div class="badge' + (st.badges[b.id] ? "" : " off") + '"><b>' + esc(b.n) + "</b><span>" + esc(b.d) + "</span></div>"; });
    badgeHtml += "</div>";
    var h = ui.sechead("prof", "Profil", "Dein Stand und deine Erfolge. Alles bleibt auf diesem Gerät.");
    h += ui.hub({ lead: '<button class="idav" data-act="levels" aria-label="Levelübersicht öffnen">' + ring(lp, "var(--prof)", String(L)) + "</button>",
      k: "Level " + L + " · " + esc(E.titleOf(L)), t: "", sub: '<button class="link" data-act="levels">' + (L >= E.MAXLVL ? "Höchstlevel erreicht" : st.xp + " XP · noch " + (b - st.xp) + " bis Level " + (L + 1)) + " ›</button>",
      stats: [[String(t.r), "richtig"], [U.pct(t.r, t.t) + " %", "Treffer"], [String(st.streak.best), "beste Serie"]],
      extra: WF.calendar ? WF.calendar.strip() : "",
      more: [{ key: "pcal", label: "Lernkalender", html: WF.calendar ? WF.calendar.month() : "" }, { key: "badges", label: "Abzeichen · " + nb + " von " + WF.badges.length, html: badgeHtml },
        { key: "settings", label: "Einstellungen", html: ui.diffSeg() + prefSeg("Schrift", "font", [["s", "Klein"], ["m", "Normal"], ["l", "Groß"]]) + prefSeg("Darstellung", "theme", [["auto", "Auto"], ["light", "Hell"], ["dark", "Dunkel"]]) + WF.slot("settings") }] });
    h += WF.slot("profiletop", { st: st });
    h += "<h2>Was kann ich schon?</h2>" + knowledgeMap();
    h += WF.slot("profile", { st: st });
    h += "<h2>Daten</h2>";
    h += '<details class="card more" data-keep="data"' + ui.keepOpen("data") + '><summary><b>Fortschritt sichern, Datenschutz</b><span class="small mute">Code für ein anderes Gerät, Zurücksetzen</span></summary><div class="morein">' + '<div><p class="small mute">Der Fortschritt liegt nur auf diesem Gerät. Mit dem Code ziehst du ihn auf ein anderes Gerät um.</p>';
    h += btn("copy", "Code kopieren", { primary: true }) + '<textarea id="code" placeholder="Hier erscheint dein Code. Zum Laden einen Code einfügen." spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off"></textarea>' + btn("imp", "Code laden") + "</div>";
    h += WF.slot("datamore", { st: st });
    h += '<h3 class="subh">Zurücksetzen</h3><div id="rs">' + btn("reset1", "Fortschritt löschen") + "</div>";
    h += '<h3 class="subh">Datenschutz</h3><div class="small"><p style="margin:0">Marifa hat keine Konten, keine Werbung und kein Tracking. Dein Fortschritt wird nur auf diesem Gerät gespeichert (im Browser-Speicher) und nirgendwohin gesendet. Beim Laden der App verarbeitet der Hoster technisch bedingt deine IP-Adresse, wie bei jeder Website.</p></div></div></details>';
    h += WF.slot("profileend", { st: st });
    show(h, "profile");
  }
  H.exp = function () { document.getElementById("code").value = WF.store.exportCode(); };
  H.copy = function () {
    var ta = document.getElementById("code");
    ta.value = WF.store.exportCode();
    ta.select();
    try { navigator.clipboard.writeText(ta.value).then(function () { toast({ title: "Kopiert" }); }, function () { toast({ title: "Zum Kopieren Text markieren" }); }); } catch (e) { toast({ title: "Zum Kopieren Text markieren" }); }
  };
  H.imp = function () {
    if (WF.store.importCode(document.getElementById("code").value)) { toast({ title: "Fortschritt geladen" }); home(); }
    else toast({ title: "Code ließ sich nicht laden", sub: "Bitte den ganzen Code kopieren, er beginnt mit WF1: und ist sehr lang." });
  };
  H.reset1 = function () { document.getElementById("rs").innerHTML = '<p class="small mute">Wirklich alles löschen? Das lässt sich nicht rückgängig machen.</p><div class="grid2">' + btn("reset2", "Ja, löschen") + btn("profile", "Abbrechen") + "</div>"; };
  H.reset2 = function () { WF.store.reset(); toast({ title: "Zurückgesetzt" }); home(); };
  H.profile = function () { profile(); };
})();
