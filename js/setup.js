/* Einstellungen vor dem Spiel: Nach der Wahl eines Modus lassen sich Themen (alle, einzelne oder eigene Auswahl
   aus Themen und Bereichen), Schwierigkeit und ein, zwei modusspezifische Optionen wählen. Voreinstellungen sind gesetzt,
   die letzte Wahl je Modus wird gemerkt (settings.setup[modus]). Neue Modi tragen sich in OPTS ein. */
(function () {
  "use strict";
  var WF = window.WF, D = WF.data, U = WF.util, esc = U.esc, ui = WF.ui, H = ui.H, btn = ui.btn;
  function S() { return WF.store.data; }

  /* Optionen je Modus: [Schlüssel, Bezeichnung, [[Wert, Text], …], Standard] */
  var OPTS = {
    learn: [["len", "Länge", [["endless", "Ohne Ende"], ["10", "10 Fragen"], ["20", "20 Fragen"]], "endless"]],
    classic: [["n", "Fragen", [["10", "10"], ["20", "20"], ["30", "30"]], "10"], ["helps", "Hilfen", [["limited", "Je 1 Joker"], ["none", "Ohne"]], "limited"]],
    blitz: [["timer", "Zeit", [["60", "60 s"], ["90", "90 s"], ["120", "120 s"]], "60"]],
    survive: [["lives", "Leben", [["1", "1"], ["3", "3"], ["5", "5"]], "3"]]
  };
  var SU = null;

  function conf(m) {
    var st = S().settings, all = st.setup || (st.setup = {}), c = all[m] || (all[m] = { sel: [], o: {} });
    (OPTS[m] || []).forEach(function (o) { if (c.o[o[0]] === undefined) c.o[o[0]] = o[3]; });
    return c;
  }
  function chip(key, label, on, act) {
    return '<button class="schip' + (on ? " on" : "") + '" data-act="' + (act || "sutog") + '" data-k="' + esc(key) + '" aria-pressed="' + on + '">' + esc(label) + "</button>";
  }
  function view() {
    ui.setView(view);
    var m = WF.modes[SU.m], c = conf(SU.m), sel = c.sel, allOn = !sel.length;
    var opts = ui.diffSeg();
    (OPTS[SU.m] || []).forEach(function (o) { opts += ui.optSeg(o[1], "suopt", c.o[o[0]], o[2], { data: { k: o[0] } }); });
    var h = "";
    /* Themen als geordnete Liste: Häkchen wählt das ganze Thema, „Bereiche“ klappt die Unterbereiche auf */
    var open = SU.open || (SU.open = {});
    h += '<h2>Themen</h2><div class="glist sulist">';
    h += '<button class="surow' + (allOn ? " on" : "") + '" data-act="suall"><span class="sucheck" aria-hidden="true">' + (allOn ? "✓" : "") + '</span><span class="grow"><b>Alle Themen</b><span class="small mute">gemischt aus allem</span></span></button>';
    D.topics.forEach(function (t) {
      var whole = sel.indexOf(t.c) >= 0, part = sel.filter(function (k) { return k.indexOf(t.c + "|") === 0; }).length, isOpen = open[t.c] || part > 0 && open[t.c] !== false;
      h += '<div class="surow' + (whole ? " on" : part ? " part" : "") + '"><button class="sucheck" data-act="sutop" data-k="' + esc(t.c) + '" aria-pressed="' + whole + '" aria-label="' + esc(t.c) + ' ganz wählen">' + (whole ? "✓" : part ? "–" : "") + "</button>" +
        '<button class="grow sulabel" data-act="sutop" data-k="' + esc(t.c) + '"><b>' + esc(t.c) + '</b><span class="small mute">' + (whole ? "ganzes Thema" : part ? part + " von " + t.subs.length + " Bereichen" : t.subs.length + " Bereiche") + "</span></button>" +
        '<button class="suopen" data-act="suexp" data-k="' + esc(t.c) + '" aria-expanded="' + !!isOpen + '">Bereiche <span aria-hidden="true">' + (isOpen ? "⌃" : "⌄") + "</span></button></div>";
      if (isOpen) {
        h += '<div class="susubs"><div class="schips">';
        t.subs.forEach(function (sb) { var k = t.c + "|" + sb; h += chip(k, sb, whole || sel.indexOf(k) >= 0, "susub"); });
        h += "</div></div>";
      }
    });
    h += "</div>";
    var n = count(c.sel);
    ui.show(ui.setupPage({ title: m.title, desc: m.desc || "", opts: opts, body: h, start: { act: "sugo", label: "Los geht’s", sub: (allOn ? "Alle Themen" : n + " Fragen zur Auswahl"), off: !n } }), ui.tab(), SU.m === "learn");
  }
  function count(sel) {
    if (!sel.length) return D.Q.length;
    return D.Q.filter(function (x) { return WF.engine.inSel(x, sel); }).length;
  }
  function scopeOf(sel) {
    if (!sel.length) return { c: null, s: null };
    if (sel.length === 1) { var p = sel[0].split("|"); return { c: p[0], s: p[1] || null }; }
    return { c: null, s: null, sel: sel.slice() };
  }
  H.setup = function (d) { SU = { m: d.m }; view(); };
  H.sutog = function (d) {
    var c = conf(SU.m), i = c.sel.indexOf(d.k);
    if (i >= 0) c.sel.splice(i, 1); else c.sel.push(d.k);
    WF.store.save(); view();
  };
  /* Ganzes Thema an/aus (Unterbereiche dieses Themas fallen dabei weg) */
  H.sutop = function (d) {
    var c = conf(SU.m), on = c.sel.indexOf(d.k) >= 0;
    c.sel = c.sel.filter(function (k) { return k !== d.k && k.indexOf(d.k + "|") !== 0; });
    if (!on) c.sel.push(d.k);
    WF.store.save(); view();
  };
  /* Einzelner Bereich: ist das ganze Thema gewählt, wird es in „alle Bereiche außer diesem“ aufgelöst */
  H.susub = function (d) {
    var c = conf(SU.m), t = d.k.split("|")[0], i = c.sel.indexOf(d.k), ti = c.sel.indexOf(t);
    if (ti >= 0) { c.sel.splice(ti, 1); D.topics.filter(function (x) { return x.c === t; })[0].subs.forEach(function (sb) { if (t + "|" + sb !== d.k) c.sel.push(t + "|" + sb); }); }
    else if (i >= 0) c.sel.splice(i, 1); else c.sel.push(d.k);
    WF.store.save(); view();
  };
  H.suexp = function (d) { var o = SU.open || (SU.open = {}); var part = conf(SU.m).sel.some(function (k) { return k.indexOf(d.k + "|") === 0; }); var cur = o[d.k] || part && o[d.k] !== false; o[d.k] = !cur; view(); };
  H.suall = function () { conf(SU.m).sel = []; WF.store.save(); view(); };
  H.suopt = function (d) { conf(SU.m).o[d.k] = d.v; WF.store.save(); view(); };
  H.sugo = function () {
    var c = conf(SU.m), o = c.o, opts = {};
    if (o.n) opts.n = +o.n;
    if (o.helps) opts.helps = o.helps;
    if (o.timer) opts.timer = +o.timer;
    if (o.lives) opts.lives = +o.lives;
    if (o.len) { opts.endless = o.len === "endless"; if (o.len !== "endless") opts.n = +o.len; }
    ui.startWith(SU.m, scopeOf(c.sel), opts);
  };
  WF.setup = { open: function (m) { H.setup({ m: m }); } };

  /* Lernen: eigene Auswahl über denselben Bildschirm */
  WF.registerEntry({ where: "areas", order: 2, render: function () { return ui.row("setup", "✚", "Eigene Auswahl", "Themen und Bereiche frei kombinieren, ohne Ende lernen", { m: "learn" }); } });
})();
