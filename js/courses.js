/* Kurse (4.0): gezieltes Fachwissen, aufgebaut wie ein Spiel.
   Kurse-Tab: Farbkopf, „Weiter in …“-Karte, Filter nach Fachbereich, Kursliste. Kurs-Seite: Module als aufklappbare Karten,
   darin die Stationen als Zeitleiste: Lektionen, Karteikarten und Modultest; am Ende die Abschlussprüfung.
   Eine Lektion läuft Karte für Karte: Abschnitte, dazwischen passende Fragen, „Das Wichtigste“, restliche Fragen, Ergebnis.
   Gesperrte Module lassen sich mit einem kurzen Test überspringen. Punkte, Serie und Tagesziel zählen wie im Rest der App.
   Inhalte: data/courses/index.json + eine JSON-Datei je Kurs (Format siehe LEITFADEN-KURSE.md).
   Fragetypen: mc (eine richtig), multi (mehrere richtig), order (Reihenfolge), num (Zahl eingeben).
   Fortschritt: st.course[kursId] = { lessons, mods, final, qs, cards, chest, last, at }. Die IDs ändern sich nie. */
(function () {
  "use strict";
  var WF = window.WF, E = WF.engine, U = WF.util, esc = U.esc, ui = WF.ui, H = ui.H, btn = ui.btn;
  function S() { return WF.store.data; }
  var PASS = 80, TEST_N = 15, FINAL_N = 20, SKIP_N = 10, CHEST_XP = 50;
  var C = WF.courses = { list: [], byId: {}, loaded: false };

  function getJSON(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(u + " " + r.status); return r.json(); }); }
  C.load = function () {
    if (C.loaded) return Promise.resolve();
    return getJSON("data/courses/index.json").then(function (idx) {
      C.idx = idx;
      return Promise.all(idx.courses.map(function (f) { return getJSON("data/courses/" + f.file); }));
    }).then(function (arr) {
      C.list = arr; arr.forEach(prepare);
      arr.forEach(function (c, i) { var e = C.idx.courses[i] || {}; c.fac = e.fac || ""; c.ico = e.ico || ""; });
      C.loaded = true;
    });
  };
  function prepare(c) {
    C.byId[c.id] = c; c.qs = []; c.cards = []; c.mById = {}; c.lById = {};
    c.modules.forEach(function (m) {
      m.course = c; m.qs = []; m.cards = []; c.mById[m.id] = m;
      (m.lessons || []).forEach(function (l) {
        l.mod = m; c.lById[l.id] = l;
        (l.qs || []).forEach(function (q) { q.lesson = l; m.qs.push(q); c.qs.push(q); });
        (l.cards || []).forEach(function (k) { k.lesson = l; m.cards.push(k); c.cards.push(k); });
      });
    });
  }
  function P(cid) {
    var st = S(), a = st.course || (st.course = {});
    return a[cid] || (a[cid] = { lessons: {}, mods: {}, final: null, qs: {}, cards: {}, last: null });
  }

  /* ---------- Status ---------- */
  function ready(m) { return m.lessons && m.lessons.length > 0; }
  function lessonDone(c, l) { return P(c.id).lessons[l.id] !== undefined; }
  function lessonsDone(m) { return m.lessons.filter(function (l) { return lessonDone(m.course, l); }).length; }
  function modPassed(m) { var r = P(m.course.id).mods[m.id]; return !!(r && r.pass); }
  /* Alles frei: pro Kurs (p.open) oder global über den Testschalter in den Einstellungen */
  function dev() { return (S().settings || {}).cdev === "on"; }
  function freeAll(c) { return !!P(c.id).open || dev(); }
  function modOpen(m) {
    var c = m.course, prev = null;
    if (freeAll(c)) return ready(m);
    for (var i = 0; i < c.modules.length && c.modules[i] !== m; i++) if (ready(c.modules[i])) prev = c.modules[i];
    return ready(m) && (!prev || modPassed(prev));
  }
  function allPassed(c) { return freeAll(c) || c.modules.filter(ready).every(modPassed); }
  function nLessons(c) { var n = 0; c.modules.forEach(function (m) { n += (m.lessons || []).length; }); return n; }
  function nDone(c) { var p = P(c.id), n = 0; c.modules.forEach(function (m) { (m.lessons || []).forEach(function (l) { if (p.lessons[l.id] !== undefined) n++; }); }); return n; }
  function started(c) { var p = P(c.id); return !!p.at || nDone(c) > 0; }
  function progress(c) {
    var total = 1, done = 0;
    c.modules.filter(ready).forEach(function (m) { total += m.lessons.length + 1; done += lessonsDone(m) + (modPassed(m) ? 1 : 0); });
    var f = P(c.id).final; if (f && f.pass) done++;
    return total ? done / total * 100 : 0;
  }
  function due(c) {
    var p = P(c.id), t = U.today(), q = c.qs.filter(function (x) { var r = p.qs[x.id]; return r && r.due && r.due <= t; });
    var k = c.cards.filter(function (x) { var r = p.cards[x.id]; return r && r.due && r.due <= t; });
    return { q: q, k: k };
  }
  /* Sterne wie im Spiel: 0 bis 5 in halben Schritten, direkt aus dem Prozentwert (60 % = 3 Sterne) */
  function stars(v) { return v === undefined ? 0 : Math.round(v / 10) / 2; }
  function starTxt(n) { return "★★★".slice(0, n) + "☆☆☆".slice(n); }
  function sources(list) {
    if (!list || !list.length) return "";
    return '<ul class="srcs">' + list.map(function (s) { return "<li>" + (s.u ? '<a href="' + esc(s.u) + '" target="_blank" rel="noopener">' + esc(s.n) + "</a>" : esc(s.n)) + "</li>"; }).join("") + "</ul>";
  }
  /* Alter des Inhaltsstands in Monaten ("11/2026" → Monate bis heute). Lektionen mit vol: true veralten schnell. */
  function ageMonths(c) {
    var m = /^(\d{1,2})\/(\d{4})$/.exec(c.stand || ""); if (!m) return 0;
    var d = new Date(); return (d.getFullYear() - +m[2]) * 12 + (d.getMonth() + 1 - +m[1]);
  }
  function volNote(c, l) {
    if (!l.vol) return "";
    var old = ageMonths(c) >= 6;
    return '<div class="card ' + (old ? "volold" : "vol") + '"><b>' + (old ? "⚠ Stand älter als 6 Monate" : "Stand " + esc(c.stand)) + '</b><p class="small mute" style="margin:2px 0 0">' +
      (old ? "Diese Lektion behandelt Regeln oder Marktdaten, die sich oft ändern (Stand " + esc(c.stand) + "). Vor Entscheidungen die Quellen prüfen." : "Regeln oder Marktdaten, die sich oft ändern. Vor Entscheidungen die Quellen prüfen.") + "</p></div>";
  }
  function withCourses(f) { if (C.loaded) return f(); ui.loading(); C.load().then(f).catch(function (e) { ui.failed(String(e && e.message || e)); }); }
  function facOf(c) { return (C.idx.faculties || []).filter(function (f) { return f.id === c.fac; })[0] || { ico: "🎓", t: "" }; }
  function wc(c) { return "w-" + (c.fac || "mathe"); }
  function icoOf(c) { return c.ico || facOf(c).ico || "🎓"; }
  function lastCourse() {
    var best = null;
    C.list.forEach(function (c) { var p = P(c.id); if (p.at && (!best || p.at > P(best.id).at)) best = c; });
    return best;
  }
  function dayCount() { return (S().days || {})[U.today()] || 0; }
  function goalRing() {
    var g = E.consts.GOAL, n = Math.min(dayCount(), g);
    return '<span class="c4pill" title="Tagesziel"><i class="c4ring" style="--p:' + Math.round(n / g * 100) + '"></i>' + n + "/" + g + "</span>";
  }

  /* ---------- Stationen eines Kurses ----------
     Reihenfolge: je Modul die Lektionen, die Karteikarten und der Modultest; am Ende die Abschlussprüfung.
     „now“ ist die erste offene, noch nicht erledigte Station. */
  function stations(c) {
    var p = P(c.id), out = [], now = null, ch = p.chest || {};
    c.modules.forEach(function (m, mi) {
      if (!ready(m)) return;
      var open = modOpen(m), all = lessonsDone(m) === m.lessons.length || freeAll(c);
      m.lessons.forEach(function (l, i) {
        var done = lessonDone(c, l), av = open && (i === 0 || lessonDone(c, m.lessons[i - 1]) || freeAll(c));
        out.push({ k: "les", m: m, mi: mi, l: l, i: i, done: done, av: av || done, t: l.title });
      });
      out.push({ k: "chest", m: m, mi: mi, done: !!ch[m.id], av: open && all, t: "Karteikarten" });
      out.push({ k: "boss", m: m, mi: mi, done: modPassed(m), av: (open && all) || modPassed(m), t: "Modultest" });
    });
    var f = p.final;
    out.push({ k: "final", done: !!(f && f.pass), av: allPassed(c), t: "Abschlussprüfung" });
    out.forEach(function (s, i) { s.idx = i; if (!now && s.av && !s.done) now = s; });
    if (now) now.now = true;
    return { list: out, now: now };
  }
  function face(s) {
    if (s.k === "chest") return "🎁";
    if (s.k === "boss") return "👑";
    if (s.k === "final") return "🏆";
    return s.done ? "✓" : s.now ? "★" : s.av ? String(s.i + 1) : "🔒";
  }
  function stLabel(s) {
    if (s.k === "les") return "Lektion " + (s.i + 1) + " starten";
    if (s.k === "chest") return "Karteikarten starten";
    if (s.k === "boss") return "Modultest starten";
    return "Abschlussprüfung starten";
  }
  function runStation(c, s) {
    if (s.k === "les") return startLesson(c.id, s.l.id);
    if (s.k === "chest") return startChest(c.id, s.m.id);
    if (s.k === "boss") return startTest(c.id, s.m.id);
    return startFinal(c.id);
  }

  /* ---------- 1 · Kurse-Tab ---------- */
  function lesNr(st, s) { return st.list.filter(function (x) { return x.k === "les" && x.idx <= s.idx; }).length; }
  function list() {
    ui.setView(function () { withCourses(list); });
    var lc = lastCourse(), h = ui.sechead("course", "Kurse", "Fachwissen Schritt für Schritt, mit Tests und Zertifikat.");
    var g = E.consts.GOAL, stats = [["🔥 " + E.curStreak(), E.curStreak() === 1 ? "Tag" : "Tage"], [Math.min(dayCount(), g) + "/" + g, "heute"]];
    if (lc) {
      var st = stations(lc), s = st.now;
      h += ui.hub({ k: "Weiter in " + lc.title, t: s ? esc(s.t) : "Alles geschafft", sub: s && s.m ? "Modul " + (s.mi + 1) + (s.k === "les" ? " · Lektion " + (s.i + 1) + " von " + s.m.lessons.length : "") : "",
        stats: stats.concat([[nDone(lc) + "/" + nLessons(lc), "Lektionen"]]),
        main: s ? { act: "c4run", label: "▶ Weiterlernen", data: { c: lc.id, i: s.idx } } : { act: "crs1", label: "Zum Kurs", data: { c: lc.id } } });
    } else h += ui.hub({ t: "Such dir unten einen Kurs aus", sub: "Jede Lektion dauert etwa 8 Minuten.", stats: stats });
    var facs = (C.idx.faculties || []).filter(function (f) { return C.list.some(function (c) { return c.fac === f.id; }); });
    var sel = S().settings.cfac4 || "";
    if (sel && !facs.some(function (f) { return f.id === sel; })) sel = "";
    h += '<h2>Alle Kurse</h2><div class="c4chips" role="group" aria-label="Fachbereich">' + [{ id: "", t: "Alle" }].concat(facs).map(function (f) {
      return '<button class="c4chip' + (f.id === sel ? " on" : "") + '" data-act="c4fac" data-v="' + esc(f.id) + '" aria-pressed="' + (f.id === sel) + '">' + esc(f.t) + "</button>";
    }).join("") + "</div>";
    h += '<div class="c4list">';
    C.list.filter(function (c) { return !sel || c.fac === sel; }).forEach(function (c) {
      var n = nLessons(c), d = nDone(c), go = started(c);
      h += '<button class="c4row ' + wc(c) + '" data-act="crs1" data-c="' + esc(c.id) + '"><span class="ic" aria-hidden="true">' + esc(icoOf(c)) + '</span><span class="t"><b>' + esc(c.title) + '</b><span class="m">' +
        (d ? d + " von " + n + " Lektionen" : n + " Lektionen · " + c.modules.length + " Module") + "</span>" + (go ? '<span class="c4pb"><i style="width:' + Math.max(3, progress(c)) + '%"></i></span>' : "") + '</span><span class="chev" aria-hidden="true">›</span></button>';
    });
    h += "</div>";
    var plan = C.idx.planned || [];
    if (plan.length) h += '<h2>Bald verfügbar</h2><div class="c4chips wrap">' + plan.map(function (x) { return '<span class="c4chip off" title="' + esc(x.sub || "") + '">' + esc(x.t) + "</span>"; }).join("") + "</div>";
    ui.show(h, "courses", "course");
  }
  H.c4fac = function (d) { S().settings.cfac4 = d.v; WF.store.save(); ui.refresh(); };
  /* Station starten: gesperrt → kurzer Hinweis statt Fenster */
  H.c4run = function (d) {
    withCourses(function () {
      var c = C.byId[d.c]; if (!c) return;
      var s = stations(c).list[+d.i]; if (!s) return course(c.id);
      if (!s.av) return ui.toast({ title: "Noch gesperrt", sub: s.k === "les" ? (modOpen(s.m) ? "Erst die Lektion davor abschließen." : "Erst das Modul davor abschließen oder per Kurztest überspringen.") : s.k === "final" ? "Erst alle Modultests bestehen." : "Erst alle Lektionen des Moduls abschließen." });
      var sc = document.getElementById("scroller"); if (document.querySelector(".c4mods")) C.back = { c: c.id, top: sc ? sc.scrollTop : 0 };
      if ((s.k === "boss" || s.k === "final") && s.done && d.re !== "1") return doneInfo(c, s);
      runStation(c, s);
    });
  };

  /* Bereits bestandener Test: altes Ergebnis zeigen, Wiederholen nur auf Wunsch */
  function doneInfo(c, s) {
    var p = P(c.id), r = s.k === "boss" ? p.mods[s.m.id] || {} : p.final || {}, skip = s.k === "boss" && r.skip;
    var t = s.k === "boss" ? "Modultest · " + s.m.title : "Abschlussprüfung";
    var h = ui.endHero({ k: t, big: (r.best || 0) + " %", tone: "good", sub: skip ? "Per Kurztest übersprungen. Den eigentlichen Modultest hast du noch nicht gemacht." : "Bestanden" + (r.at ? " am " + esc(r.at.split("-").reverse().join(".")) : "") + ". Dein bestes Ergebnis bleibt gespeichert, auch wenn du wiederholst." });
    h += ui.endBar({ act: "c4run", label: skip ? "Modultest jetzt machen" : "Test wiederholen", icon: "↻", data: { c: c.id, i: s.idx, re: 1 } }, [pathBtn(c)]);
    ui.show('<div class="c4res">' + h + "</div>", null, "course");
  }

  /* ---------- 2 · Kurs-Seite: Module als Karten, darin die Stationen als Zeitleiste ----------
     Nur das aktuelle Modul ist aufgeklappt. Ein Tipp auf eine Station startet sie sofort. */
  function course(cid) {
    var c = C.byId[cid]; if (!c) return list();
    ui.setView(function () { withCourses(function () { course(cid); }); });
    var p = P(cid), st = stations(c), now = st.now, pr = Math.round(progress(c)), mods = c.modules.filter(ready);
    var nL = nLessons(c), nD = nDone(c), nStars = 0, tests = 0;
    mods.forEach(function (m) { if (modPassed(m)) tests++; m.lessons.forEach(function (l) { nStars += stars(p.lessons[l.id]); }); });
    var h = '<header class="sechead sh-course c4head"><div class="shrow"><button class="ghost shback" data-act="crs" aria-label="Zurück zu den Kursen">‹</button><div class="grow"><h1>' + esc(c.title) + "</h1><p>" + mods.length + " Module · " + nL + " Lektionen</p></div></div></header>";
    var f = p.final, cert = f && f.pass;
    h += ui.hub({ lead: ui.ring(pr, "var(--course)", pr + "%"), k: now ? (started(c) ? "Als Nächstes" : "Los geht’s") : "Kurs geschafft", t: now ? esc(now.t) : cert ? "🎓 Zertifikat erhalten" : "Alles erledigt",
      sub: now && now.m ? "Modul " + (now.mi + 1) + (now.k === "les" ? " · Lektion " + (now.i + 1) + " · ca. " + (now.l.min || 5) + " Min." : "") : cert ? "Bestanden mit " + f.best + " %" : "",
      stats: [[nD + "/" + nL, "Lektionen"], [String(nStars).replace(".", ",") + "★", "von " + nL * 5], [tests + "/" + mods.length, "Tests"]],
      main: now ? { act: "c4run", label: "▶ " + (now.k === "les" ? (started(c) ? "Weiterlernen" : "Kurs starten") : stLabel(now)), data: { c: cid, i: now.idx } } : null,
      more: { key: "cmore", label: "Glossar, Wiederholen, Infos", html: moreHtml(c) } });
    var vols = 0; c.modules.forEach(function (m) { m.lessons.forEach(function (l) { if (l.vol) vols++; }); });
    if (vols && ageMonths(c) >= 6) h += '<div class="card volold" style="margin-top:12px"><b>⚠ Teile des Kurses sind älter als 6 Monate</b><p class="small mute" style="margin:2px 0 0">' + vols + " Lektionen mit Regeln oder Marktdaten haben den Stand " + esc(c.stand) + ". Bitte vor Entscheidungen prüfen.</p></div>";
    var openSet = (p.ui || {});
    h += '<h2>Inhalt</h2><div class="c4mods">';
    mods.forEach(function (m) {
      var mi = c.modules.indexOf(m), ss = st.list.filter(function (s) { return s.m === m; }), unl = modOpen(m), passed = modPassed(m), ld = lessonsDone(m), nl = m.lessons.length, r = p.mods[m.id];
      var isOpen = openSet[m.id] !== undefined ? !!openSet[m.id] : !!(now && now.m === m);
      var sub = passed ? (r && r.skip ? "⏩ Per Kurztest übersprungen · " + r.best + " %" : "✓ Bestanden" + (r && r.best ? " · Test " + r.best + " %" : "")) : unl ? ld + " von " + nl + " Lektionen" + (ld === nl ? " · Test offen" : "") : "🔒 Gesperrt";
      h += '<section class="c4mod' + (passed ? " done" : unl ? "" : " lock") + (isOpen ? " open" : "") + (now && now.m === m ? " cur" : "") + '"><button class="c4modh" data-act="c4tog" data-c="' + esc(cid) + '" data-m="' + esc(m.id) + '" aria-expanded="' + isOpen + '"><span class="c4modn" aria-hidden="true">' + (passed ? "✓" : mi + 1) + '</span><span class="c4modt"><b>' + esc(m.title) + "</b><span>" + sub + "</span>" +
        (unl ? '<span class="c4pb"><i style="width:' + Math.round((ld + (passed ? 1 : 0)) / (nl + 1) * 100) + '%"></i></span>' : "") + '</span><span class="c4chev" aria-hidden="true">⌄</span></button>';
      if (isOpen) {
        h += '<div class="c4modb">';
        var prevM = null; for (var pi = 0; pi < mi; pi++) if (ready(c.modules[pi])) prevM = c.modules[pi];
        if (!unl && prevM) h += '<p class="c4lockhint">🔒 Frei, sobald du den Modultest von Modul ' + (c.modules.indexOf(prevM) + 1) + " mit mindestens " + PASS + " % bestehst.</p>";
        h += '<ul class="c4tl">';
        ss.forEach(function (s) {
          var cls = s.done ? "done" : s.now ? "now" : s.av ? "" : "lock", ico, t, sb;
          if (s.k === "les") { var sc = stars(p.lessons[s.l.id]); ico = s.done ? "✓" : String(s.i + 1); t = s.l.title; sb = (s.l.min || 5) + " Min." + (s.done ? " · " + WF.starsHtml(sc, "xs") : ""); }
          else if (s.k === "chest") { ico = "🃏"; t = "Karteikarten"; sb = m.cards.length + " Begriffe wiederholen" + (s.done ? " · erledigt" : " · +" + CHEST_XP + " XP"); }
          else { ico = "🏁"; t = "Modultest"; sb = s.done ? (r && r.skip ? "Übersprungen per Kurztest (" + r.best + " %)" : "Bestanden" + (r && r.best ? " mit " + r.best + " %" : "")) : Math.min(TEST_N, m.qs.length) + " Fragen · ab " + PASS + " % ist das nächste Modul frei"; }
          h += '<li><button class="c4row2 ' + cls + '" data-act="c4run" data-c="' + esc(cid) + '" data-i="' + s.idx + '"' + (s.av ? "" : ' aria-disabled="true"') + '><span class="c4dot" aria-hidden="true"><i>' + ico + '</i></span><span class="c4tt"><b>' + esc(t) + "</b><span>" + sb + "</span></span>" +
            (s.now ? '<span class="c4go">Start</span>' : s.av ? '<span class="c4ar" aria-hidden="true">›</span>' : "") + "</button></li>";
        });
        h += "</ul>";
        if (!unl) h += '<button class="c4skip" data-act="c4skipgo" data-c="' + esc(cid) + '" data-m="' + esc(m.id) + '">⏩ Schon Vorwissen? Kurztest über ' + (mi === 1 ? "Modul 1" : "Modul 1–" + mi) + " machen und direkt hier einsteigen</button>";
        h += "</div>";
      }
      h += "</section>";
    });
    var fin = st.list[st.list.length - 1];
    h += '</div><button class="c4fin' + (fin.done ? " done" : fin.av ? " open" : "") + '" data-act="c4run" data-c="' + esc(cid) + '" data-i="' + fin.idx + '"><span class="ic" aria-hidden="true">🎓</span><span class="grow"><b>Abschlussprüfung</b><span class="small mute">' +
      (cert ? "Bestanden mit " + f.best + " % · Zertifikat vom " + esc(f.at.split("-").reverse().join(".")) : Math.min(FINAL_N, c.qs.length) + " Fragen nach allen Modultests · danach dein Zertifikat") + "</span></span>" + (fin.av ? '<span class="c4ar" aria-hidden="true">›</span>' : "") + "</button>";
    ui.show(h, "courses", "course");
    if (C.back && C.back.c === cid) { var sc = document.getElementById("scroller"); if (sc) sc.scrollTop = C.back.top; C.back = null; }
  }
  function moreHtml(c) {
    var p = P(c.id), du = due(c), n = du.q.length + du.k.length;
    function row(act, ico, t, sub) { return ui.row(act, ico, t, sub, { c: c.id }); }
    return (n ? row("crev", "↻", "Wiederholen", n + " fällig") : "") + row("cgloss", "A–Z", "Glossar", c.cards.length + " Begriffe zum Nachschlagen") +
      '<p class="small mute" style="margin:10px 2px">' + esc(c.sub) + "<br><b>Für:</b> " + esc(c.audience) + "<br><b>Stand:</b> " + esc(c.stand) + "<br><b>Qualität:</b> " + esc(c.review) + " Fehler kannst du bei jeder Frage melden.</p>" +
      (p.open ? '<button class="link small" data-act="copen" data-c="' + esc(c.id) + '">Module wieder der Reihe nach</button><br>' : "") +
      '<button class="link small c4reset" data-act="c4reset" data-c="' + esc(c.id) + '">Kurs zurücksetzen</button>';
  }
  H.c4tog = function (d) {
    var c = C.byId[d.c], m = c && c.mById[d.m]; if (!m) return;
    var p = P(c.id), u = p.ui || (p.ui = {}), now = stations(c).now, cur = u[m.id] !== undefined ? !!u[m.id] : !!(now && now.m === m);
    u[m.id] = !cur; WF.store.save(); ui.refresh();
  };
  function skipPool(c, m) { var out = []; for (var i = 0; i < c.modules.length && c.modules[i] !== m; i++) if (!modPassed(c.modules[i])) out = out.concat(c.modules[i].qs); return out; }
  H.c4skipgo = function (d) { var c = C.byId[d.c], m = c && c.mById[d.m]; if (!m) return; run({ c: c, kind: "skip", mod: m, title: "Kurztest zum Einstieg in Modul " + (c.modules.indexOf(m) + 1), cards: qCards(U.shuffle(skipPool(c, m)).slice(0, SKIP_N)) }); };
  /* Zurücksetzen in zwei Schritten: erster Tipp fragt nach, zweiter löscht */
  H.c4reset = function (d, t) {
    if (!t.classList.contains("sure")) { t.classList.add("sure"); t.textContent = "Wirklich? Nochmal tippen zum Zurücksetzen"; return; }
    var st = S(); if (st.course) delete st.course[d.c]; WF.store.save(); ui.toast({ title: "Kurs zurückgesetzt" }); course(d.c);
  };
  H.copen = function (d) { var p = P(d.c); p.open = !p.open; WF.store.save(); course(d.c); };

  /* ---------- Antippbare Fachbegriffe ---------- */
  function glossTerms(c, l) {
    var out = [];
    l.cards.forEach(function (cd) {
      var f = cd.f.split(" (")[0].split(" / ")[0].trim();
      if (f.length >= 3 && !/^[0-9x ]+$/i.test(f)) out.push({ t: f, id: cd.id });
    });
    return out.sort(function (a, b) { return b.t.length - a.t.length; });
  }
  function markTerms(html, terms, used, cid) {
    terms.forEach(function (x) {
      if (used[x.id]) return;
      var e = esc(x.t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), re = new RegExp("(^|[^\\wäöüÄÖÜß>-])(" + e + ")(?=[^\\wäöüÄÖÜß]|$)", "i"), m = re.exec(html);
      if (!m || html.slice(0, m.index + 1).lastIndexOf("<") > html.slice(0, m.index + 1).lastIndexOf(">")) return;
      used[x.id] = 1;
      html = html.slice(0, m.index) + m[1] + '<button class="gl" data-act="cgl" data-c="' + esc(cid) + '" data-k="' + esc(x.id) + '">' + m[2] + "</button>" + html.slice(m.index + m[0].length);
    });
    return html;
  }
  H.cgl = function (d, t) {
    var c = C.byId[d.c], cd = c && c.cards.filter(function (x) { return x.id === d.k; })[0], par = t.closest("p"); if (!cd || !par) return;
    var nx = par.nextElementSibling;
    if (nx && nx.classList.contains("gldef") && nx.dataset.k === d.k) { nx.remove(); t.classList.remove("on"); return; }
    if (nx && nx.classList.contains("gldef")) nx.remove();
    [].forEach.call(par.querySelectorAll(".gl.on"), function (x) { x.classList.remove("on"); }); t.classList.add("on");
    par.insertAdjacentHTML("afterend", '<div class="gldef" data-k="' + esc(d.k) + '"><b>' + esc(cd.f) + "</b> " + esc(cd.b) + "</div>");
  };
  function words(t) { return (String(t).toLowerCase().match(/[a-zäöüß0-9]{4,}/g) || []); }

  /* ---------- 3 · Lektion Karte für Karte ----------
     Karten: Abschnitte der Lektion (getrennt an „## “), nach einem Abschnitt die Frage, die am besten dazu passt (höchstens drei),
     dann „Das Wichtigste“ mit Quellen, dann die übrigen Fragen. Falsch beantwortete Fragen kommen am Ende noch einmal. */
  function qCards(qs) { return qs.map(function (q) { return { k: "q", q: q }; }); }
  function lessonCards(c, l) {
    var steps = [[]];
    l.body.forEach(function (t, i) { if (t.indexOf("## ") === 0 && steps[steps.length - 1].length) steps.push([]); steps[steps.length - 1].push(i); });
    var pool = U.shuffle(l.qs.slice()), used = 0, out = [];
    if (l.qs.some(function (q) { return q.s != null; })) {
      // Feste Zuordnung: q.s = Nummer des Abschnitts, nach dem die Frage kommt
      steps.forEach(function (idx, k) { out.push({ k: "text", idx: idx, n: k }); l.qs.forEach(function (q) { if (q.s === k) out.push({ k: "q", q: q }); }); });
      out.push({ k: "key" });
      return out.concat(qCards(l.qs.filter(function (q) { return q.s == null || q.s >= steps.length; })));
    }
    steps.forEach(function (idx, k) {
      out.push({ k: "text", idx: idx, n: k });
      if (k === steps.length - 1 || used >= 3) return;
      var tw = words(idx.map(function (i) { return l.body[i]; }).join(" ")), best = -1, bs = 0;
      pool.forEach(function (q, j) {
        var sc = 0; words(q.q + " " + (q.t === "mc" ? q.o[q.a] : "") + " " + (q.e || "")).forEach(function (w) { if (tw.indexOf(w) >= 0) sc++; });
        if (sc > bs) { bs = sc; best = j; }
      });
      if (best >= 0 && bs >= 3) { out.push({ k: "q", q: pool[best] }); pool.splice(best, 1); used++; }
    });
    out.push({ k: "key" });
    return out.concat(qCards(pool));
  }
  var R = null;
  function startLesson(cid, lid) {
    var c = C.byId[cid], l = c && c.lById[lid]; if (!l) return list();
    var p = P(cid); p.last = lid; p.at = Date.now(); WF.store.save();
    run({ c: c, kind: "lesson", lesson: l, title: l.title, rep: lessonDone(c, l), cards: lessonCards(c, l) });
  }
  function startTest(cid, mid) { var c = C.byId[cid], m = c.mById[mid]; P(cid).at = Date.now(); run({ c: c, kind: "test", mod: m, title: "Modultest · " + m.title, cards: qCards(U.shuffle(m.qs.slice()).slice(0, TEST_N)) }); }
  function startFinal(cid) { var c = C.byId[cid]; if (!allPassed(c)) return; P(cid).at = Date.now(); run({ c: c, kind: "final", title: "Abschlussprüfung", cards: qCards(U.shuffle(c.qs.slice()).slice(0, FINAL_N)) }); }
  function run(cfg) {
    var nq = cfg.cards.filter(function (x) { return x.k === "q"; }).length;
    R = { cfg: cfg, c: cfg.c, cards: cfg.cards, i: 0, first: {}, ok: 0, nq: nq, wrong: [], again: {}, xp: 0, done: false, sel: [] };
    if (!cfg.cards.length) return course(cfg.c.id);
    rShow();
  }
  function test() { return R.cfg.kind !== "lesson" && R.cfg.kind !== "fix"; }
  function rShow() {
    var cd = R.cards[R.i], c = R.c, l = R.cfg.lesson, body = "", q = cd.k === "q" ? cd.q : null, need = !!q;
    R.done = false; R.sel = [];
    if (cd.k === "text") {
      var idx = cd.idx, first = l.body[idx[0]] || "", head = first.indexOf("## ") === 0 ? first.slice(3) : cd.n === 0 ? l.title : "", rest = head && first.indexOf("## ") === 0 ? idx.slice(1) : idx;
      var fi = {}; (l.figs || []).forEach(function (f) { (fi[f.after] = fi[f.after] || []).push(f); });
      R.terms = R.terms || glossTerms(c, l); R.used = R.used || {};
      body = '<div class="k">' + (cd.n === 0 ? "Modul " + (c.modules.indexOf(l.mod) + 1) + " · " + esc(l.mod.title) : "Weiter geht’s") + "</div><h2>" + esc(head || l.title) + "</h2>" + (cd.n === 0 ? volNote(c, l) + (l.goal ? '<p class="c4goal"><b>Ziel</b> ' + esc(l.goal) + "</p>" : "") : "");
      if (head && first.indexOf("## ") === 0) (fi[idx[0]] || []).forEach(function (f) { body += figHtml(f); });
      rest.forEach(function (i) { body += "<p>" + markTerms(esc(l.body[i]), R.terms, R.used, c.id) + "</p>"; (fi[i] || []).forEach(function (f) { body += figHtml(f); }); });
    } else if (cd.k === "key") {
      body = '<div class="k">Das Wichtigste</div><h2>Merk dir</h2>' + (l.key && l.key.length ? '<ul class="c4sum">' + l.key.map(function (k) { return "<li>" + esc(k) + "</li>"; }).join("") + "</ul>" : "") +
        (l.src && l.src.length ? '<details class="c4src"><summary>Quellen (' + l.src.length + ")</summary>" + sources(l.src) + "</details>" : "") +
        (R.cards.length > R.i + 1 ? '<p class="c4next">Jetzt du: ' + (R.cards.length - R.i - 1) + (R.cards.length - R.i - 1 === 1 ? " Frage" : " Fragen") + "</p>" : "");
    } else {
      body = '<div class="k">' + (test() ? esc(R.cfg.title) : R.again[q.id] ? "Nochmal" : "Kurz-Check") + '</div><p class="q c4q">' + esc(q.q) + "</p>" + qBody(q);
    }
    var pct = Math.round(R.i / R.cards.length * 100), last = R.i === R.cards.length - 1;
    var tap = q && q.t === "mc";
    var h = '<div class="c4l"><div class="topbar"><button class="ghost" data-act="c4quit">✕ Beenden</button><span class="chip">' + (R.i + 1) + " / " + R.cards.length + "</span></div>" + ui.bar(pct, "Fortschritt") +
      '<div class="c4lb">' + body + '<div id="c4fb" aria-live="polite"></div></div>' +
      '<div class="nextbar" id="c4nb"' + (tap ? " hidden" : "") + ">" + btn("c4go", need ? "Prüfen" : last ? "Abschließen" : "Weiter", { primary: true, off: need && q.t !== "num" }).replace("<button ", '<button id="c4go" ') + "</div></div>";
    ui.show(h, null, "course");
    if (WF.kw) WF.kw.mount();
    var inp = document.getElementById("cnum");
    if (inp) { inp.addEventListener("keydown", function (e) { if (e.key === "Enter") H.c4go(); }); inp.addEventListener("input", calcShow); }
  }
  function figHtml(f) { return f.w && WF.kw ? WF.kw.html(f) : '<figure class="fig"><img src="' + esc(f.src) + '" alt="' + esc(f.cap) + '" loading="lazy"><figcaption>' + esc(f.cap) + "</figcaption></figure>"; }
  function perm(q) { if (!q._p) q._p = U.shuffle(q.o.map(function (_, i) { return i; })); return q._p; }
  function qBody(q) {
    q._p = null;
    if (q.t === "mc" || q.t === "multi") return (q.t === "multi" ? '<p class="small mute c4qh">Mehrere Antworten richtig. Wähle alle passenden.</p>' : "") +
      '<div id="opts" role="group" aria-label="Antworten">' + perm(q).map(function (k) { return '<button class="ans" data-act="c4pick" data-k="' + k + '" aria-pressed="false">' + esc(q.o[k]) + "</button>"; }).join("") + "</div>";
    if (q.t === "order") return '<p class="small mute c4qh">Tippe in der richtigen Reihenfolge an.</p><div id="copts" role="group" aria-label="Elemente">' +
      perm(q).map(function (k) { return '<button class="ans tl" data-act="c4pick" data-k="' + k + '"><span class="num" aria-hidden="true"></span><span>' + esc(q.o[k]) + "</span></button>"; }).join("") + "</div>";
    return '<div class="numin"><input id="cnum" inputmode="none" autocomplete="off" placeholder="Zahl oder Rechnung" aria-label="Antwort in ' + esc(q.unit || "") + '"><span>' + esc(q.unit || "") + '</span></div><div class="calcres small mute" id="cres" aria-live="polite"></div>' + calcPad();
  }
  function cur() { var cd = R && R.cards[R.i]; return cd && cd.k === "q" ? cd.q : null; }
  H.c4pick = function (d, t) {
    var q = cur(); if (!q || R.done) return;
    var k = +d.k, i = R.sel.indexOf(k);
    if (q.t === "mc") return finish(k === q.a, [k]);
    else {
      if (i >= 0) R.sel.splice(i, 1); else R.sel.push(k);
      if (q.t === "multi") { t.classList.toggle("sel", i < 0); t.setAttribute("aria-pressed", String(i < 0)); }
      else [].forEach.call(document.querySelectorAll("#copts .ans"), function (b) { var p = R.sel.indexOf(+b.dataset.k); b.classList.toggle("sel", p >= 0); b.querySelector(".num").textContent = p >= 0 ? p + 1 : ""; });
    }
    var go = document.getElementById("c4go"); if (go) go.disabled = q.t === "order" ? R.sel.length < q.o.length : !R.sel.length;
  };
  H.c4go = function () {
    var q = cur();
    if (q && !R.done) {
      if (q.t === "mc") { if (!R.sel.length) return; return finish(R.sel[0] === q.a, R.sel); }
      if (q.t === "multi") { if (!R.sel.length) return; return finish(q.a.slice().sort().join() === R.sel.slice().sort().join(), R.sel); }
      if (q.t === "order") { if (R.sel.length < q.o.length) return; return finish(R.sel.every(function (k, i) { return k === i; }), R.sel); }
      var v = calc(document.getElementById("cnum").value);
      if (v === null) return ui.toast({ title: "Bitte eine Zahl oder gültige Rechnung eingeben" });
      var nc = numCheck(q, v); R.note = nc.note;
      return finish(nc.ok, [v]);
    }
    R.i++;
    if (R.i >= R.cards.length) return rEnd(false);
    rShow();
  };
  /* ---------- Taschenrechner für Zahlenfragen ----------
     Eigener kleiner Parser (kein eval, CSP-tauglich): + − × ÷ ^ √ und Klammern, Komma als Dezimaltrennzeichen. */
  function numTok(t) {
    /* Komma = Dezimaltrennzeichen; Punkt nur als Tausendertrennzeichen, wenn danach genau drei Ziffern folgen (7.300) */
    if (t.indexOf(",") >= 0) t = t.replace(/\./g, "").replace(",", "."); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
    return /^(\d+\.?\d*|\.\d+)$/.test(t) ? parseFloat(t) : NaN;
  }
  function calc(str) {
    var s = String(str || "").replace(/\s/g, "").replace(/[×*]/g, "*").replace(/[÷:/]/g, "/").replace(/[−–]/g, "-");
    if (!s) return null;
    var toks = s.match(/[\d.,]+|[-+*/^()√]/g); if (!toks || toks.join("") !== s) return null;
    var i = 0;
    function peek() { return toks[i]; }
    function expr() { var v = term(); while (peek() === "+" || peek() === "-") { var o = toks[i++], r = term(); v = o === "+" ? v + r : v - r; } return v; }
    function term() { var v = unary(); while (peek() === "*" || peek() === "/") { var o = toks[i++], r = unary(); v = o === "*" ? v * r : v / r; } return v; }
    function unary() { if (peek() === "-") { i++; return -unary(); } if (peek() === "+") { i++; return unary(); } if (peek() === "√") { i++; return Math.sqrt(unary()); } return power(); }
    function power() { var b = prim(); if (peek() === "^") { i++; return Math.pow(b, unary()); } return b; }
    function prim() { var t = toks[i++]; if (t === "(") { var v = expr(); if (toks[i] === ")") i++; return v; } if (t === undefined) return NaN; return numTok(t); }
    var v = expr();
    return i === toks.length && isFinite(v) ? v : null;
  }
  /* Zahl prüfen. Mengenwörter („Tausend“) und Vorsilben (kWh, km, kJ …): Auch der ausgeschriebene Wert
     in der Grundeinheit zählt als richtig, z. B. 100.800 statt 100 Tausend oder 2.000 Wh statt 2 kWh. */
  var SCALE = [[/^tausend/i, 1e3], [/^(millionen|mio)/i, 1e6], [/^(milliarden|mrd)/i, 1e9], [/^k(?=[A-Za-zΩ])/, 1e3], [/^M(?=[A-Za-zΩ])/, 1e6], [/^G(?=[A-Za-zΩ])/, 1e9]];
  function numCheck(q, v) {
    var tol = q.tol || 0, u = (q.unit || "").trim();
    if (Math.abs(v - q.a) <= tol + 1e-9) return { ok: true };
    for (var i = 0; i < SCALE.length; i++) {
      if (!SCALE[i][0].test(u)) continue;
      var f = SCALE[i][1], w = v / f;
      if (Math.abs(w - q.a) <= tol + 1e-9) {
        var base = u.replace(SCALE[i][0], "");
        return { ok: true, note: base ? "Gerechnet in " + base + ": " + calcFmt(v) + " " + base + " = " + calcFmt(w) + " " + u + "." : calcFmt(v) + " = " + calcFmt(w) + " " + u + "." };
      }
    }
    return { ok: false };
  }
  function calcFmt(v) { return (Math.round(v * 1e6) / 1e6).toLocaleString("de-DE", { maximumFractionDigits: 6 }); }
  function calcShow() {
    var inp = document.getElementById("cnum"), out = document.getElementById("cres"); if (!inp || !out) return;
    var t = inp.value, v = calc(t);
    out.textContent = /[-+×÷*/^√()−]/.test(t.replace(/^-/, "")) ? (v === null ? "Rechnung unvollständig" : "= " + calcFmt(v)) : "";
  }
  function calcPad() {
    /* Wie ein Handy-Rechner: Ziffern links, 0 breit unten, Löschen oben rechts weit weg von der 0. */
    var K = ["7", "8", "9", "÷", "⌫", "4", "5", "6", "×", "C", "1", "2", "3", "−", "^", "0", ",", "+", "√", "(", ")", "="];
    return '<div class="calc" role="group" aria-label="Taschenrechner">' + K.map(function (k) {
      var cls = /\d|,/.test(k) ? "" : k === "=" ? " eq wide3" : k === "⌫" || k === "C" ? " op del" : " op";
      if (k === "0") cls += " wide2";
      return '<button class="ck' + cls + '" data-act="ckey" data-k="' + k + '"' + (k === "⌫" ? ' aria-label="Letztes Zeichen löschen"' : k === "C" ? ' aria-label="Alles löschen"' : "") + ">" + k + "</button>";
    }).join("") + "</div>";
  }
  H.ckey = function (d) {
    var inp = document.getElementById("cnum"); if (!inp || inp.disabled) return;
    if (d.k === "C") inp.value = ""; else if (d.k === "⌫") inp.value = inp.value.slice(0, -1);
    else if (d.k === "=") { var v = calc(inp.value); if (v === null) return ui.toast({ title: "Rechnung unvollständig" }); inp.value = calcFmt(v).replace(/\./g, ""); }
    else inp.value += d.k;
    calcShow();
  };
  function rightText(q) {
    if (q.t === "mc") return q.o[q.a];
    if (q.t === "multi") return q.a.map(function (k) { return q.o[k]; }).join(" · ");
    if (q.t === "order") return q.o.join(" → ");
    return String(q.a).replace(".", ",") + " " + (q.unit || "");
  }
  /* Mehr Erklärung bei falschen Antworten: Glossarbegriff zur gewählten Antwort, dazu der passende Absatz der Lektion */
  function explainMore(c, q, given) {
    var h = "", seen = {};
    if ((q.t === "mc" || q.t === "multi") && given.length) {
      given.filter(function (k) { return q.t === "mc" || q.a.indexOf(k) < 0; }).forEach(function (k) {
        var opt = String(q.o[k] || "").toLowerCase(); if (!opt) return;
        var cd = c.cards.filter(function (x) { var f = x.f.split(" (")[0].toLowerCase(); return f.length >= 3 && (opt.indexOf(f) >= 0 || f.indexOf(opt) >= 0); })[0];
        if (cd && !seen[cd.f]) { seen[cd.f] = 1; h += '<p class="small"><b>Zur Unterscheidung · ' + esc(cd.f) + ":</b> " + esc(cd.b) + "</p>"; }
      });
    }
    var l = q.lesson, qw = words(q.q + " " + rightText(q) + " " + (q.e || "")), best = null, bs = 0;
    l.body.forEach(function (t) {
      if (t.indexOf("## ") === 0) return;
      var tw = words(t), sc = 0; qw.forEach(function (w) { if (tw.indexOf(w) >= 0) sc++; });
      if (sc > bs) { bs = sc; best = t; }
    });
    if (best && bs >= 2) h += '<details class="cexp"><summary>Aus der Lektion nachlesen</summary><p>' + esc(best) + "</p></details>";
    return h;
  }
  function finish(ok, given) {
    var q = cur(), c = R.c, p = P(c.id), firstTry = !R.first[q.id];
    if (q.t !== "num") R.note = "";
    R.done = true;
    if (q.t === "mc" || q.t === "multi") {
      var right = q.t === "mc" ? [q.a] : q.a;
      [].forEach.call(document.querySelectorAll("#opts .ans"), function (b) {
        var k = +b.dataset.k, chosen = given.indexOf(k) >= 0, r = right.indexOf(k) >= 0; b.disabled = true; b.classList.remove("sel");
        b.classList.add(r ? "ok" : chosen ? "bad" : "dim");
      });
    } else if (q.t === "order") {
      [].forEach.call(document.querySelectorAll("#copts .ans"), function (b) { var k = +b.dataset.k; b.disabled = true; b.classList.add(given.indexOf(k) === k ? "ok" : "bad"); });
    } else { var inp = document.getElementById("cnum"); inp.disabled = true; inp.classList.add(ok ? "ok" : "bad"); var pad = document.querySelector(".calc"); if (pad) pad.remove(); }
    /* Werten: nur der erste Versuch zählt. Eine schon geschaffte Lektion nochmal zu machen bringt weniger Punkte. */
    var gain = 0;
    if (firstTry) {
      R.first[q.id] = ok ? 1 : -1; if (ok) R.ok++; else R.wrong.push(q);
      var rec = p.qs[q.id] || (p.qs[q.id] = { b: 0 }); E.schedule(rec, ok);
      gain = R.cfg.rep ? (ok ? 2 : 0) : (ok ? 10 : 2);
      if (gain) E.addXP(gain); R.xp += gain; E.registerPlay();
    }
    if (!ok && (R.cfg.kind === "lesson" || R.cfg.kind === "fix") && !R.again[q.id]) { R.again[q.id] = 1; R.cards.push({ k: "q", q: q }); }
    WF.store.save();
    WF.emit("answered", { ok: ok, gain: gain, x: { retry: !firstTry, c: c.title, id: q.id }, course: true });
    var fb = document.getElementById("c4fb"), go = document.getElementById("c4go"), nb = document.getElementById("c4nb");
    fb.className = "fb " + (ok ? "ok" : "bad");
    fb.innerHTML = "<b class=\"h\">" + (ok ? "Richtig" : "Nicht ganz") + (gain ? " · +" + gain + " XP" : "") + "</b>" +
      (ok ? (R.note ? "<p>" + esc(R.note) + "</p>" : "") : "<p>Richtig: <b>" + esc(rightText(q)) + "</b></p>") + (q.e ? "<p>" + esc(q.e) + "</p>" : "") + (ok ? "" : explainMore(c, q, given)) +
      '<p class="small c4rep"><button class="link" data-act="creport">Fehler melden</button></p>';
    nb.hidden = false; go.disabled = false; go.textContent = R.i + 1 >= R.cards.length ? "Abschließen" : "Weiter";
    try { go.focus({ preventScroll: true }); } catch (e) {}
  }
  H.creport = function (d, t) {
    var q = cur(); if (!q) return;
    var l = S().reports || (S().reports = []);
    if (!l.some(function (r) { return r.id === q.id; })) { l.push({ id: q.id, q: q.q, a: rightText(q), c: R.c.title, s: q.lesson.title, at: U.today() }); WF.store.save(); }
    t.outerHTML = '<span class="mute">Gemeldet. Die Liste steht im Profil.</span>';
  };
  H.c4quit = function () {
    if (!R) return list();
    if (test() && Object.keys(R.first).length) return rEnd(true);
    course(R.c.id);
  };

  /* ---------- 4 · Ergebnis ---------- */
  function days(n) { return n + (n === 1 ? " Tag" : " Tage"); }
  function chips(xp, pct) { return ["+" + xp + " XP", "🔥 " + days(E.curStreak()), pct + " % richtig"]; }
  function starRow(n) { return '<div class="c4stars5">' + WF.starsHtml(n, "big") + '<span class="small mute">' + String(n).replace(".", ",") + " von 5 Sternen</span></div>"; }
  function nextUp(c, m) {
    var p = P(c.id), h = "";
    if (m && modOpen(m)) {
      var left = m.lessons.length - lessonsDone(m), chest = !!(p.chest || {})[m.id];
      var t = left > 0 ? "Noch " + left + (left === 1 ? " Lektion" : " Lektionen") + " bis zu den Karteikarten" : !chest ? "Jetzt die Karteikarten wiederholen" : !modPassed(m) ? "Jetzt wartet der Modultest" : "Modul geschafft";
      h += '<div class="c4up"><span class="ic" aria-hidden="true">' + (left > 0 || !chest ? "🃏" : !modPassed(m) ? "👑" : "✓") + '</span><div class="t"><b>' + t + '</b><span class="c4pb"><i style="width:' + Math.round(lessonsDone(m) / m.lessons.length * 100) + '%"></i></span></div></div>';
    }
    var g = E.consts.GOAL, n = dayCount();
    h += '<div class="c4up"><span class="ic" aria-hidden="true">' + (n >= g ? "✅" : "🎯") + '</span><div class="t"><b>' + (n >= g ? "Tagesziel geschafft" : "Tagesziel: " + n + " von " + g + " Antworten") + '</b><span class="c4pb gold"><i style="width:' + Math.min(100, n / g * 100) + '%"></i></span></div></div>';
    return h;
  }
  function nextMain(c) {
    var s = stations(c).now;
    return s ? { act: "c4run", label: s.k === "les" ? "Nächste Lektion" : stLabel(s), icon: s.k === "les" ? "▶" : face(s), data: { c: c.id, i: s.idx } } : { act: "crs1", label: "Zum Kurs", icon: "✓", data: { c: c.id } };
  }
  function pathBtn(c) { return { act: "crs1", label: "Kurs", icon: "‹", data: { c: c.id } }; }
  function rEnd(aborted) {
    var k = R.cfg, c = k.c, p = P(c.id), n = Object.keys(R.first).length, total = aborted ? n : R.nq, pct = total ? Math.round(R.ok / total * 100) : 100, pass = pct >= PASS && !aborted;
    var h = "", bar = "";
    if (k.kind === "lesson") {
      p.lessons[k.lesson.id] = Math.max(p.lessons[k.lesson.id] || 0, pct); WF.store.save();
      h = ui.endHero({ k: "Lektion geschafft", big: pct + " %", sub: esc(k.lesson.title), extra: starRow(stars(pct)), chips: chips(R.xp, pct) }) + nextUp(c, k.lesson.mod);
      bar = ui.endBar(nextMain(c), [pathBtn(c)].concat(R.wrong.length ? [{ act: "c4fix", label: "Fehler", icon: "↻" }] : []));
    } else if (k.kind === "fix") {
      h = ui.endHero({ k: "Fehler nachgeübt", big: R.ok + " von " + total, sub: "beim ersten Versuch richtig", chips: chips(R.xp, pct) }) + nextUp(c, null);
      bar = ui.endBar(nextMain(c), [pathBtn(c)]);
    } else {
      var msg = "";
      if (k.kind === "test") {
        var r = p.mods[k.mod.id] || (p.mods[k.mod.id] = { best: 0, pass: false }), firstPass = pass && !r.pass;
        if (!aborted && !(r.skip && !pass)) r.best = Math.max(r.skip ? 0 : r.best, pct);
        if (pass) { r.pass = true; r.skip = false; if (!r.at) r.at = U.today(); }
        if (firstPass) { E.addXP(50); R.xp += 50; WF.emit("celebrate", { icon: "👑", kind: "course", title: "Modul bestanden", sub: k.mod.title + " · +50 XP" }); }
        msg = pass ? "Das nächste Modul ist frei." : "Ab " + PASS + " % geht es weiter.";
      } else if (k.kind === "skip") {
        if (pass) { for (var i = 0; i < c.modules.length && c.modules[i] !== k.mod; i++) { var mm = c.modules[i]; if (ready(mm) && !modPassed(mm)) p.mods[mm.id] = { best: pct, pass: true, skip: true }; } }
        msg = pass ? "Modul " + (c.modules.indexOf(k.mod) + 1) + " ist frei. Die Module davor gelten als übersprungen; ihre Lektionen und Modultests kannst du jederzeit nachholen." : "Ab " + PASS + " % darfst du springen. Oder lern dich der Reihe nach hin.";
      } else if (k.kind === "final") {
        var f = p.final, firstF = pass && !(f && f.pass);
        if (pass) p.final = { pass: true, best: Math.max(pct, (f && f.best) || 0), at: (f && f.pass && f.at) || U.today() };
        if (firstF) { E.addXP(150); R.xp += 150; WF.emit("celebrate", { icon: "🎓", kind: "course", title: "Zertifikat erhalten", sub: c.title + " · +150 XP" }); }
        msg = pass ? "Dein Zertifikat steht im Profil und im Kursmenü." : "Ab " + PASS + " % gibt es das Zertifikat.";
      } else msg = "Was du falsch hattest, kommt bald wieder.";
      WF.store.save();
      var review = k.kind === "review";
      h = ui.endHero({ k: k.title, big: pct + " %", tone: review ? "" : pass ? "good" : "bad", sub: (review ? "" : aborted ? "Abgebrochen. " : pass ? "Bestanden. " : "Noch nicht bestanden. ") + R.ok + " von " + total + " richtig. " + esc(msg), chips: chips(R.xp, pct) });
      if (R.wrong.length) {
        h += "<h2>Zum Nachlesen</h2><div class=\"card\">";
        R.wrong.forEach(function (q) { h += '<div class="wrong"><b>' + esc(q.q) + "</b><br>Richtig: " + esc(rightText(q)) + (q.e ? '<br><span class="mute">' + esc(q.e) + "</span>" : "") + "<br><span class=\"small mute\">Aus: " + esc(q.lesson.title) + "</span></div>"; });
        h += "</div>";
      }
      var again = k.kind === "test" ? { act: "c4test", label: "Nochmal", icon: "↻", data: { c: c.id, m: k.mod.id } } : k.kind === "final" ? { act: "c4final", label: "Nochmal", icon: "↻", data: { c: c.id } } : k.kind === "skip" ? { act: "c4skipgo", label: "Nochmal", icon: "↻", data: { c: c.id, m: k.mod.id } } : null;
      bar = ui.endBar(pass || review || !again ? nextMain(c) : again, [pathBtn(c)]);
    }
    ui.show('<div class="c4res">' + h + bar + "</div>", null, "course");
  }
  H.c4fix = function () { if (!R || !R.wrong.length) return; run({ c: R.c, kind: "fix", title: "Fehler nachüben", rep: true, cards: qCards(U.shuffle(R.wrong.slice())) }); };
  H.c4test = function (d) { withCourses(function () { startTest(d.c, d.m); }); };
  H.c4final = function (d) { withCourses(function () { startFinal(d.c); }); };
  H.crev = function (d) {
    var c = C.byId[d.c], du = due(c);
    if (du.q.length) run({ c: c, kind: "review", title: "Wiederholen", cards: qCards(U.shuffle(du.q).slice(0, TEST_N)) });
    else if (du.k.length) runCards({ c: c, title: "Wiederholen", items: du.k });
  };

  /* ---------- Karteikarten (am Modulende und Wiederholung) ---------- */
  var K = null;
  function startChest(cid, mid) { var c = C.byId[cid], m = c.mById[mid]; P(cid).at = Date.now(); runCards({ c: c, mod: m, chest: true, title: "Karteikarten · " + m.title, items: m.cards }); }
  function runCards(cfg) {
    var p = P(cfg.c.id), t = U.today();
    var items = cfg.items.slice().sort(function (a, b) { function key(x) { var r = p.cards[x.id]; return !r ? 1 : r.due && r.due <= t ? 0 : 2 + r.b; } return key(a) - key(b); });
    if (!items.length) return course(cfg.c.id);
    K = { cfg: cfg, list: items, i: 0, known: 0, again: {}, xp: 0 }; kShow();
  }
  function kShow() {
    var k = K.list[K.i];
    var h = '<div class="topbar"><button class="ghost" data-act="ckquit">✕ Beenden</button><span class="chip">' + (K.i + 1) + " / " + K.list.length + "</span></div>" + ui.bar(K.i / K.list.length * 100, "Fortschritt") +
      '<div class="qmeta">' + esc(K.cfg.title) + (K.again[k.id] ? " · nochmal" : "") + '</div><button class="flash" data-act="kflip" aria-live="polite"><span class="small mute">Begriff</span><b>' + esc(k.f) + '</b><span class="small mute">Antippen zum Umdrehen</span></button><div id="kbtn"></div>';
    ui.show(h, null, "course");
  }
  H.kflip = function (d, t) {
    var k = K.list[K.i]; if (t.classList.contains("back")) return;
    t.classList.add("back"); t.innerHTML = '<span class="small mute">' + esc(k.f) + "</span><p>" + esc(k.b) + "</p>";
    document.getElementById("kbtn").innerHTML = '<div class="grid2" style="margin-top:12px">' + btn("kans", "Nochmal", { data: { v: 0 } }) + btn("kans", "Wusste ich", { primary: true, data: { v: 1 } }) + "</div>";
  };
  H.kans = function (d) {
    var k = K.list[K.i], ok = d.v === "1", p = P(K.cfg.c.id);
    if (!K.again[k.id]) { var r = p.cards[k.id] || (p.cards[k.id] = { b: 0 }); E.schedule(r, ok); if (ok) { K.known++; E.addXP(2); K.xp += 2; } E.registerPlay(); WF.emit("courseCard", { ok: ok }); }
    if (!ok && !K.again[k.id]) { K.again[k.id] = 1; K.list.push(k); }
    WF.store.save();
    K.i++; if (K.i >= K.list.length) return kEnd(); kShow();
  };
  H.ckquit = function () { kEnd(); };
  function kEnd() {
    var k = K.cfg, c = k.c, p = P(c.id), total = K.list.length - Object.keys(K.again).length, done = K.i >= K.list.length, first = false;
    if (k.chest && done) { var ch = p.chest || (p.chest = {}); first = !ch[k.mod.id]; ch[k.mod.id] = 1; if (first) { E.addXP(CHEST_XP); K.xp += CHEST_XP; } WF.store.save(); }
    var h = ui.endHero({ k: k.chest && done ? (first ? "Karteikarten geschafft · +" + CHEST_XP + " XP" : "Karteikarten") : "Karteikarten", big: K.known + " von " + total, sub: "beim ersten Mal gewusst. Was du nicht wusstest, kommt bald wieder.", chips: chips(K.xp, total ? Math.round(K.known / total * 100) : 0) }) + (k.mod ? nextUp(c, k.mod) : "");
    ui.show('<div class="c4res">' + h + ui.endBar(nextMain(c), [pathBtn(c)]) + "</div>", null, "course");
  }

  /* ---------- Glossar: alle Karteikarten des Kurses A–Z, mit Suche ---------- */
  function gloss(cid, q) {
    var c = C.byId[cid]; if (!c) return list();
    ui.setView(function () { withCourses(function () { gloss(cid, q); }); });
    var h = '<button class="ghost" data-act="crs1" data-c="' + esc(cid) + '">‹ ' + esc(c.title) + '</button><h1>Glossar</h1>' +
      '<input class="search" id="gq" data-input="cgq" data-c="' + esc(cid) + '" placeholder="Begriff suchen …" autocomplete="off" value="' + esc(q || "") + '"><div id="glist">' + glossList(c, q) + "</div>";
    ui.show(h, "courses", "course");
    var i = document.getElementById("gq"); if (i && q) { i.focus(); i.setSelectionRange(q.length, q.length); }
  }
  function glossList(c, q) {
    var t = (q || "").toLowerCase().trim(), items = c.cards.slice().sort(function (a, b) { return a.f.localeCompare(b.f, "de"); }), seen = {}, h = "", letter = "";
    items.forEach(function (k) {
      if (seen[k.f]) return; seen[k.f] = 1;
      if (t && (k.f + " " + k.b).toLowerCase().indexOf(t) < 0) return;
      var L = k.f.charAt(0).toUpperCase(); if (!t && L !== letter) { letter = L; h += "<h2>" + esc(L) + "</h2>"; }
      h += '<div class="card gl"><b>' + esc(k.f) + '</b><p class="small" style="margin:4px 0 0">' + esc(k.b) + '</p><span class="small mute">Aus: ' + esc(k.lesson.title) + "</span></div>";
    });
    return h || '<p class="mute">Kein Begriff gefunden.</p>';
  }
  H.cgloss = function (d) { withCourses(function () { gloss(d.c, ""); }); };
  H.cgq = function (inp) { var c = C.byId[inp.dataset.c]; if (c) document.getElementById("glist").innerHTML = glossList(c, inp.value); };

  /* ---------- Navigation ---------- */
  ui.views = ui.views || {};
  ui.views.courses = function () { withCourses(list); };
  H.crs = function () { withCourses(list); };
  H.crs1 = function (d) { withCourses(function () { var p = P(d.c); if (!p.at) { p.at = Date.now(); WF.store.save(); } course(d.c); }); };
  H.cles = function (d) { withCourses(function () { startLesson(d.c, d.l); }); };
  /* Kopfband-Symbol bei Kurse: im zuletzt genutzten Kurs an der aktuellen Station weitermachen */
  H.cgoany = function () {
    withCourses(function () {
      var c = lastCourse(); if (!c) return list();
      var s = stations(c).now; if (s) runStation(c, s); else course(c.id);
    });
  };

  /* ---------- Einträge in anderen Bereichen ---------- */
  WF.registerEntry({ where: "profiletop", order: 5, render: function () {
    if (!C.loaded) return "";
    var h = "";
    C.list.forEach(function (c) { var f = P(c.id).final; if (f && f.pass) h += '<div class="card cert"><b>🎓 ' + esc(c.title) + '</b><p class="small mute">Zertifikat vom ' + esc(f.at.split("-").reverse().join(".")) + " · " + f.best + " %</p></div>"; });
    return h ? "<h2>Zertifikate</h2>" + h : "";
  } });
  WF.registerEntry({ where: "settings", order: 20, render: function () {
    return ui.prefSeg("Kurse zum Testen", "cdev", [["off", "Der Reihe nach"], ["on", "Alles frei"]]) +
      '<p class="small mute" style="margin:-6px 0 12px">„Alles frei“ öffnet in allen Kursen sofort alle Lektionen, Tests und die Abschlussprüfung. Dein Fortschritt bleibt erhalten.</p>';
  } });
  WF.on("ready", function () { C.load().then(function () { ui.refreshTab(); }).catch(function (e) { console.error(e); }); });
})();
