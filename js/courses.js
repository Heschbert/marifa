/* Kurse (4.0): gezieltes Fachwissen, aufgebaut wie ein Spiel.
   Kurse-Tab: „Weiter im Kurs“-Karte, Filter nach Fachbereich, Kursliste. Ein Kurs ist ein Pfad aus Stationen:
   je Modul die Lektionen, eine Karteikarten-Truhe und der Modultest, am Ende die Abschlussprüfung.
   Eine Lektion läuft Karte für Karte: Abschnitte, dazwischen passende Fragen, „Das Wichtigste“, restliche Fragen, Ergebnis.
   Gesperrte Module lassen sich mit einem kurzen Test überspringen. Punkte, Serie und Tagesziel zählen wie im Rest der App.
   Inhalte: data/courses/index.json + eine JSON-Datei je Kurs (Format siehe LEITFADEN-KURSE.md).
   Fragetypen: mc (eine richtig), multi (mehrere richtig), order (Reihenfolge), num (Zahl eingeben).
   Fortschritt: st.course[kursId] = { lessons, mods, final, qs, cards, chest, last, at }. Die IDs ändern sich nie. */
(function () {
  "use strict";
  var WF = window.WF, E = WF.engine, U = WF.util, esc = U.esc, ui = WF.ui, H = ui.H;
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
  function modOpen(m) {
    var c = m.course, prev = null;
    if (P(c.id).open) return ready(m);
    for (var i = 0; i < c.modules.length && c.modules[i] !== m; i++) if (ready(c.modules[i])) prev = c.modules[i];
    return ready(m) && (!prev || modPassed(prev));
  }
  function allPassed(c) { return !!P(c.id).open || c.modules.filter(ready).every(modPassed); }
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
  function stars(v) { return v === undefined ? 0 : v >= 100 ? 3 : v >= 70 ? 2 : 1; }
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
     Reihenfolge: je Modul die Lektionen, die Truhe (Karteikarten) und der Modultest; am Ende die Abschlussprüfung.
     „now“ ist die erste offene, noch nicht erledigte Station. */
  function stations(c) {
    var p = P(c.id), out = [], now = null, ch = p.chest || {};
    c.modules.forEach(function (m, mi) {
      if (!ready(m)) return;
      var open = modOpen(m), all = lessonsDone(m) === m.lessons.length || !!p.open;
      m.lessons.forEach(function (l, i) {
        var done = lessonDone(c, l), av = open && (i === 0 || lessonDone(c, m.lessons[i - 1]) || !!p.open);
        out.push({ k: "les", m: m, mi: mi, l: l, i: i, done: done, av: av || done, t: l.title });
      });
      out.push({ k: "chest", m: m, mi: mi, done: !!ch[m.id], av: open && all, t: "Karteikarten-Truhe" });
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
    if (s.k === "chest") return "Truhe öffnen";
    if (s.k === "boss") return "Modultest starten";
    return "Abschlussprüfung starten";
  }
  function runStation(c, s) {
    if (s.k === "les") return startLesson(c.id, s.l.id);
    if (s.k === "chest") return startChest(c.id, s.m.id);
    if (s.k === "boss") return startTest(c.id, s.m.id);
    return startFinal(c.id);
  }

  /* ---------- Fenster von unten ---------- */
  function sheetBox(c) { return '<div class="c4dim" data-act="c4close"></div><div class="c4sheet ' + wc(c) + '" role="dialog" aria-modal="true"><div class="c4grab" aria-hidden="true"></div><div id="c4sin"></div></div>'; }
  function openSheet(h) {
    var s = app().querySelector(".c4sheet"), d = app().querySelector(".c4dim"); if (!s) return;
    s.querySelector("#c4sin").innerHTML = h; s.classList.add("open"); d.classList.add("open");
    var b = s.querySelector("button"); if (b) try { b.focus({ preventScroll: true }); } catch (e) {}
  }
  function app() { return document.getElementById("app"); }
  H.c4close = function () { var s = app().querySelector(".c4sheet.open"); if (!s) return false; s.classList.remove("open"); app().querySelector(".c4dim").classList.remove("open"); return true; };
  ui.closeSheet = H.c4close;
  function meta(list) { return '<div class="c4meta">' + list.filter(Boolean).map(function (x) { return "<span>" + x + "</span>"; }).join("") + "</div>"; }
  function b3(act, label, data, o) {
    o = o || {}; var d = "";
    for (var k in (data || {})) d += " data-" + k + '="' + esc(data[k]) + '"';
    return '<button class="b3' + (o.cls ? " " + o.cls : "") + '" data-act="' + act + '"' + d + (o.off ? " disabled" : "") + (o.id ? ' id="' + o.id + '"' : "") + ">" + label + "</button>";
  }
  function blink(act, label, data, cls) {
    var d = ""; for (var k in (data || {})) d += " data-" + k + '="' + esc(data[k]) + '"';
    return '<button class="c4bl' + (cls ? " " + cls : "") + '" data-act="' + act + '"' + d + ">" + label + "</button>";
  }

  /* ---------- 1 · Kurse-Tab ---------- */
  function miniPath(c, st) {
    var L = st.list, at = st.now ? st.now.idx : L.length - 1, from = Math.max(0, at - 1), out = "";
    var seg = L.slice(from, from + 4);
    seg.forEach(function (s, i) {
      if (i) out += '<span class="ln' + (s.done || s.now ? " done" : "") + '"></span>';
      var lab = s.k === "les" ? (s.done ? "✓" : String(s.i + 1)) : face(s);
      out += '<span class="d' + (s.done ? " done" : s.now ? " now" : "") + '">' + lab + "</span>";
    });
    return '<div class="c4mini" aria-hidden="true">' + out + "</div>";
  }
  function list() {
    ui.setView(function () { withCourses(list); });
    var lc = lastCourse(), h = '<div class="c4tab">';
    h += '<div class="c4top"><h1>Kurse</h1><span class="c4pill" title="Serie">🔥 ' + E.curStreak() + "</span>" + goalRing() + "</div>";
    if (lc) {
      var st = stations(lc), s = st.now;
      h += '<section class="c4cur ' + wc(lc) + '"><span class="c4wm" aria-hidden="true">' + esc(icoOf(lc)) + '</span>' +
        '<button class="c4curt" data-act="crs1" data-c="' + esc(lc.id) + '"><span class="k">Weiter im Kurs' + (s && s.m ? " · Modul " + (s.mi + 1) : "") + '</span><b>' + esc(lc.title) + '</b><span class="s">' +
        (s ? (s.k === "les" ? "Lektion " + (st.list.filter(function (x) { return x.k === "les" && x.idx <= s.idx; }).length) + " von " + nLessons(lc) : esc(s.t)) : "Alles geschafft") + "</span></button>" +
        miniPath(lc, st) + (s ? b3("c4run", esc(stLabel(s)), { c: lc.id, i: s.idx }, { cls: "inv" }) : b3("crs1", "Zum Kurs", { c: lc.id }, { cls: "inv" })) + "</section>";
    } else {
      h += '<section class="c4cur w-mathe"><span class="c4wm" aria-hidden="true">🎓</span><span class="k">Willkommen</span><b class="c4big">Lerne ein Fach Schritt für Schritt</b><span class="s">Kurze Lektionen, Fragen, Truhen und Tests. Such dir unten einen Kurs aus.</span></section>';
    }
    var facs = (C.idx.faculties || []).filter(function (f) { return C.list.some(function (c) { return c.fac === f.id; }); });
    var sel = S().settings.cfac4 || "";
    if (sel && !facs.some(function (f) { return f.id === sel; })) sel = "";
    h += '<h3 class="c4sec">Alle Kurse</h3><div class="c4chips" role="group" aria-label="Fachbereich">' + [{ id: "", t: "Alle" }].concat(facs).map(function (f) {
      return '<button class="c4chip' + (f.id === sel ? " on" : "") + '" data-act="c4fac" data-v="' + esc(f.id) + '" aria-pressed="' + (f.id === sel) + '">' + esc(f.t) + "</button>";
    }).join("") + "</div>";
    h += '<div class="c4list">';
    C.list.filter(function (c) { return !sel || c.fac === sel; }).forEach(function (c) {
      var n = nLessons(c), d = nDone(c), go = started(c);
      h += '<button class="c4row ' + wc(c) + '" data-act="' + (go ? "crs1" : "c4new") + '" data-c="' + esc(c.id) + '"><span class="ic" aria-hidden="true">' + esc(icoOf(c)) + '</span><span class="t"><b>' + esc(c.title) + '</b><span class="m">' +
        (d ? d + " von " + n + " Lektionen" : n + " Lektionen · " + c.modules.length + " Module") + "</span>" + (go ? '<span class="c4pb"><i style="width:' + Math.max(3, progress(c)) + '%"></i></span>' : "") + '</span><span class="chev" aria-hidden="true">›</span></button>';
    });
    h += "</div>";
    var plan = C.idx.planned || [];
    if (plan.length) h += '<h3 class="c4sec">Bald verfügbar</h3><div class="c4chips wrap">' + plan.map(function (x) { return '<span class="c4chip off" title="' + esc(x.sub || "") + '">' + esc(x.t) + "</span>"; }).join("") + "</div>";
    h += "</div>" + sheetBox(lc || C.list[0]);
    ui.show(h, "courses", "kurs");
  }
  H.c4fac = function (d) { S().settings.cfac4 = d.v; WF.store.save(); ui.refresh(); };
  function minutes(c) { var n = 0; c.modules.forEach(function (m) { (m.lessons || []).forEach(function (l) { n += l.min || 4; }); }); return n; }
  H.c4new = function (d) {
    var c = C.byId[d.c]; if (!c) return;
    var s = app().querySelector(".c4sheet"); if (s) s.className = "c4sheet " + wc(c);
    var mi = minutes(c);
    openSheet('<div class="k">' + esc(facOf(c).t || "Kurs") + '</div><h2>' + esc(c.title) + '</h2><p class="s">' + esc(c.sub) + "</p>" +
      meta(["📘 " + nLessons(c) + " Lektionen", "🧩 " + c.modules.length + " Module", "⏱ ca. " + (mi >= 90 ? Math.round(mi / 60) + " Std." : mi + " Min."), "🏆 Zertifikat"]) +
      '<p class="s small">Für: ' + esc(c.audience) + "</p>" + b3("crs1", "Kurs starten", { c: c.id }) +
      '<p class="s small c4hint">Schon Vorwissen? Im Kurs lässt sich jedes Modul mit einem kurzen Test überspringen.</p>');
  };
  H.c4run = function (d) { withCourses(function () { var c = C.byId[d.c]; if (!c) return; var s = stations(c).list[+d.i]; if (s && s.av) runStation(c, s); else course(c.id); }); };

  /* ---------- 2 · Pfad ---------- */
  function course(cid) {
    var c = C.byId[cid]; if (!c) return list();
    ui.setView(function () { withCourses(function () { course(cid); }); });
    var p = P(cid), st = stations(c), pr = progress(c);
    var h = '<div class="c4path ' + wc(c) + '"><header class="c4ph"><button class="ghost c4icb" data-act="crs" aria-label="Zurück zu den Kursen">‹</button><div class="t"><b>' + esc(c.title) + '</b><span class="c4pb"><i style="width:' + Math.max(2, pr) + '%"></i></span></div>' +
      '<button class="c4icb" data-act="c4menu" data-c="' + esc(cid) + '" aria-label="Kursmenü">⋯</button></header>';
    var vols = 0; c.modules.forEach(function (m) { m.lessons.forEach(function (l) { if (l.vol) vols++; }); });
    if (vols && ageMonths(c) >= 6) h += '<div class="card volold" style="margin:16px 0 0"><b>⚠ Teile des Kurses sind älter als 6 Monate</b><p class="small mute" style="margin:2px 0 0">' + vols + " Lektionen mit Regeln oder Marktdaten haben den Stand " + esc(c.stand) + ". Bitte vor Entscheidungen prüfen.</p></div>";
    var k = 0;
    c.modules.forEach(function (m, mi) {
      if (!ready(m)) return;
      var open = modOpen(m), ld = lessonsDone(m), nl = m.lessons.length, passed = modPassed(m), chest = !!(p.chest || {})[m.id], lv = (c.levels || []).filter(function (x) { return x.id === m.level; })[0];
      var dn = ld + (chest ? 1 : 0) + (passed ? 1 : 0), tot = nl + 2, r = p.mods[m.id];
      h += '<section class="c4world' + (open ? "" : " locked") + (passed ? " won" : "") + '" id="c4m-' + esc(m.id) + '"><div class="k">Modul ' + (mi + 1) + (lv ? " · " + esc(lv.title) : "") + "</div><h2>" + esc(m.title) + "</h2>" +
        '<div class="row"><span class="c4pb"><i style="width:' + dn / tot * 100 + '%"></i></span>' + dn + "/" + tot + "</div>";
      if (!open) h += '<button class="c4skip" data-act="c4skip" data-c="' + esc(cid) + '" data-m="' + esc(m.id) + '">⏩ Hierher springen</button>';
      else if (ld < nl) h += '<div class="hint">🎁 Noch ' + (nl - ld) + (nl - ld === 1 ? " Lektion" : " Lektionen") + " bis zur Truhe</div>";
      else if (!passed) h += '<div class="hint">👑 Der Modultest wartet' + (chest ? "" : " · die Truhe ist offen") + "</div>";
      else h += '<div class="hint">✓ Geschafft' + (r && r.best ? " · Test " + r.best + " %" : "") + (chest ? "" : " · 🎁 Truhe noch zu") + "</div>";
      h += '</section><div class="c4nodes">';
      st.list.filter(function (s) { return s.m === m; }).forEach(function (s, j) {
        var x = Math.round(Math.sin(j * 0.95 + mi * 2) * 62), cls = s.done ? "done" : s.now ? "now" : s.av ? "open" : "lock";
        var sc = s.k === "les" ? stars(p.lessons[s.l.id]) : 0;
        h += '<button class="c4node ' + cls + (s.k !== "les" ? " sq" : "") + '" style="--x:' + x + 'px" data-act="c4st" data-c="' + esc(cid) + '" data-i="' + s.idx + '" aria-label="' + esc(s.t + (s.done ? ", erledigt" : s.av ? "" : ", gesperrt")) + '">' +
          (s.now ? '<span class="tip"><em>' + (started(c) ? "WEITER" : "START") + "</em>" + esc(s.t) + "</span>" : "") + '<span class="disc">' + face(s) + "</span>" +
          (sc ? '<span class="st" aria-hidden="true">' + starTxt(sc) + "</span>" : "") + "</button>";
        k++;
      });
      h += "</div>";
    });
    var fin = st.list[st.list.length - 1], f = p.final;
    h += '<div class="c4trophy ' + (fin.done ? "done" : fin.now ? "now" : fin.av ? "open" : "lock") + '"><button class="disc" data-act="c4st" data-c="' + esc(cid) + '" data-i="' + fin.idx + '" aria-label="Abschlussprüfung">🏆</button><b>Abschlussprüfung</b><span class="small mute">' +
      (f && f.pass ? "Bestanden mit " + f.best + " % · Zertifikat erhalten" : FINAL_N + " Fragen · danach dein Zertifikat") + "</span></div>";
    h += "</div>" + sheetBox(c);
    ui.show(h, "courses", "kurs");
    var now = app().querySelector(".c4node.now"), sc = document.getElementById("scroller");
    if (now && sc && !ui.keepScrollNow) { var r0 = now.getBoundingClientRect(); if (r0.top > sc.clientHeight * 0.7) sc.scrollTop += r0.top - sc.clientHeight * 0.45; }
  }
  H.c4st = function (d) {
    var c = C.byId[d.c]; if (!c) return;
    var s = stations(c).list[+d.i]; if (!s) return;
    var h = "", go = s.av ? b3("c4run", s.done ? (s.k === "les" ? "Wiederholen" : s.k === "chest" ? "Nochmal öffnen" : "Nochmal versuchen") : "Starten", { c: c.id, i: s.idx }) : '<button class="b3" disabled>🔒 Noch gesperrt</button>';
    if (s.k === "les") {
      var v = P(c.id).lessons[s.l.id], n = stars(v);
      h = '<div class="k">Modul ' + (s.mi + 1) + " · Lektion " + (s.i + 1) + "</div><h2>" + esc(s.l.title) + '</h2><p class="s">' +
        (s.done ? "Geschafft mit " + starTxt(n) + " (" + v + " %). Nochmal machen bringt weniger Punkte, frischt aber auf." : s.av ? "Lesen, verstehen, Fragen beantworten." : "Wird frei, wenn du die Station davor geschafft hast.") + "</p>" +
        meta(["⏱ " + (s.l.min || 4) + " Min.", "❓ " + s.l.qs.length + " Fragen", s.l.cards.length ? "🃏 " + s.l.cards.length + " Begriffe" : ""]) + go;
    } else if (s.k === "chest") {
      h = '<div class="k">Modul ' + (s.mi + 1) + "</div><h2>🎁 Karteikarten-Truhe</h2><p class=\"s\">" +
        (s.done ? "Schon geöffnet. Die Karten kannst du jederzeit wiederholen." : s.av ? "Wiederhole die Begriffe des Moduls als Karteikarten. Beim ersten Öffnen gibt es +" + CHEST_XP + " Punkte." : "Öffnet sich, wenn alle Lektionen des Moduls geschafft sind.") + "</p>" +
        meta(["🃏 " + s.m.cards.length + " Karten", s.done ? "" : "✨ +" + CHEST_XP + " Punkte"]) + go;
    } else if (s.k === "boss") {
      var r = P(c.id).mods[s.m.id];
      h = '<div class="k">Modul ' + (s.mi + 1) + "</div><h2>👑 Modultest · " + esc(s.m.title) + '</h2><p class="s">' +
        (s.done ? "Bestanden" + (r && r.best ? " mit " + r.best + " %" : "") + ". Nochmal geht jederzeit." : s.av ? "Fragen aus dem ganzen Modul. Ab " + PASS + " % bestanden, dann ist das nächste Modul frei." : "Wird frei, wenn alle Lektionen des Moduls geschafft sind.") + "</p>" +
        meta(["❓ " + Math.min(TEST_N, s.m.qs.length) + " Fragen", "🎯 ab " + PASS + " %", r && !r.pass && r.best ? "Bisher " + r.best + " %" : ""]) + go;
    } else {
      var f = P(c.id).final;
      h = '<div class="k">Kursabschluss</div><h2>🏆 Abschlussprüfung</h2><p class="s">' +
        (s.done ? "Bestanden mit " + f.best + " %. Dein Zertifikat steht im Profil." : s.av ? "Fragen aus dem ganzen Kurs. Ab " + PASS + " % bekommst du das Zertifikat." : "Wird frei, wenn alle Modultests bestanden sind.") + "</p>" +
        meta(["❓ " + Math.min(FINAL_N, c.qs.length) + " Fragen", "🎯 ab " + PASS + " %"]) + go;
    }
    openSheet(h);
  };
  H.c4skip = function (d) {
    var c = C.byId[d.c], m = c && c.mById[d.m]; if (!m) return;
    var n = Math.min(SKIP_N, skipPool(c, m).length);
    openSheet('<div class="k">Modul ' + (c.modules.indexOf(m) + 1) + "</div><h2>Direkt hierher springen?</h2><p class=\"s\">Kurzer Test aus den Modulen davor. Ab " + PASS + " % gelten ihre Tests als bestanden und dieses Modul ist frei. Die Lektionen bleiben offen zum Nachholen.</p>" +
      meta(["❓ " + n + " Fragen", "🎯 ab " + PASS + " %"]) + b3("c4skipgo", "Test starten", { c: c.id, m: m.id }));
  };
  function skipPool(c, m) { var out = []; for (var i = 0; i < c.modules.length && c.modules[i] !== m; i++) if (!modPassed(c.modules[i])) out = out.concat(c.modules[i].qs); return out; }
  H.c4skipgo = function (d) { var c = C.byId[d.c], m = c && c.mById[d.m]; if (!m) return; run({ c: c, kind: "skip", mod: m, title: "Einstufung · " + m.title, cards: qCards(U.shuffle(skipPool(c, m)).slice(0, SKIP_N)) }); };
  H.c4menu = function (d) {
    var c = C.byId[d.c]; if (!c) return;
    var p = P(c.id), du = due(c), n = du.q.length + du.k.length, f = p.final;
    function it(act, ico, t) { return '<button data-act="' + act + '" data-c="' + esc(c.id) + '"><span aria-hidden="true">' + ico + "</span>" + t + "</button>"; }
    openSheet('<div class="c4menu">' + (n ? it("crev", "↻", "Wiederholen · " + n + " fällig") : "") + it("cgloss", "A–Z", "Glossar · " + c.cards.length + " Begriffe") + it("c4about", "i", "Über den Kurs") +
      it("c4cert", "🏆", "Zertifikat" + (f && f.pass ? " · erhalten" : "")) + (p.open ? it("copen", "⇅", "Module wieder der Reihe nach") : "") + it("c4reset", "↺", "Kurs zurücksetzen") + "</div>");
  };
  H.c4about = function (d) {
    var c = C.byId[d.c]; if (!c) return;
    openSheet('<div class="k">Über den Kurs</div><h2>' + esc(c.title) + '</h2><p class="s">' + esc(c.sub) + "</p>" + meta(["📘 " + nLessons(c) + " Lektionen", "Stand " + esc(c.stand)]) +
      '<p class="s small"><b>Für:</b> ' + esc(c.audience) + '</p><p class="s small"><b>Qualität:</b> ' + esc(c.review) + " Jede Lektion nennt ihre Quellen. Fehler kannst du bei jeder Frage melden.</p>");
  };
  H.c4cert = function (d) {
    var c = C.byId[d.c], f = c && P(c.id).final; if (!c) return;
    openSheet(f && f.pass ? '<div class="c4certbox"><div class="ic">🎓</div><div class="k">Zertifikat</div><h2>' + esc(c.title) + '</h2><p class="s">Abschlussprüfung bestanden am ' + esc(f.at.split("-").reverse().join(".")) + " mit " + f.best + " %. Gilt für den bisher verfügbaren Kursinhalt.</p></div>"
      : '<div class="k">Zertifikat</div><h2>Noch nicht erhalten</h2><p class="s">Das Zertifikat gibt es nach bestandener Abschlussprüfung am Ende des Pfads.</p>');
  };
  H.c4reset = function (d) {
    openSheet('<div class="k">Kurs zurücksetzen</div><h2>Wirklich von vorn anfangen?</h2><p class="s">Lektionen, Sterne, Tests, Truhen und Zertifikat dieses Kurses werden gelöscht. Deine Punkte und deine Serie bleiben.</p>' +
      b3("c4resetok", "Ja, zurücksetzen", { c: d.c }, { cls: "bad" }) + blink("c4close", "Abbrechen"));
  };
  H.c4resetok = function (d) { var st = S(); if (st.course) delete st.course[d.c]; WF.store.save(); course(d.c); };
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
      body = '<div class="k">' + (cd.n === 0 ? "Modul " + (c.modules.indexOf(l.mod) + 1) + " · " + esc(l.mod.title) : "Weiter geht’s") + "</div><h2>" + esc(head || l.title) + "</h2>" + (cd.n === 0 ? volNote(c, l) : "");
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
    var h = '<div class="c4l ' + wc(c) + '"><div class="c4lh"><button class="ghost c4x" data-act="c4quit" aria-label="Beenden">✕</button><div class="c4lbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + Math.max(4, pct) + '%"></i></div>' +
      (test() ? '<span class="c4cnt">' + (R.i + 1) + "/" + R.cards.length + "</span>" : "") + '</div><div class="c4lb c4pop">' + body + "</div></div>" +
      '<div class="c4foot ' + wc(c) + '" id="c4f"><div class="in"><div class="c4fb" id="c4fb" aria-live="polite"></div>' + b3("c4go", need ? "Prüfen" : last ? "Abschließen" : "Weiter", null, { off: need && q.t !== "num", id: "c4go" }) + "</div></div>";
    ui.show(h, null, "kurs");
    if (WF.kw) WF.kw.mount();
    var inp = document.getElementById("cnum");
    if (inp) { inp.addEventListener("keydown", function (e) { if (e.key === "Enter") H.c4go(); }); inp.addEventListener("input", calcShow); }
  }
  function figHtml(f) { return f.w && WF.kw ? WF.kw.html(f) : '<figure class="fig"><img src="' + esc(f.src) + '" alt="' + esc(f.cap) + '" loading="lazy"><figcaption>' + esc(f.cap) + "</figcaption></figure>"; }
  function perm(q) { if (!q._p) q._p = U.shuffle(q.o.map(function (_, i) { return i; })); return q._p; }
  function qBody(q) {
    q._p = null;
    if (q.t === "mc" || q.t === "multi") return (q.t === "multi" ? '<p class="small mute c4qh">Mehrere Antworten richtig. Wähle alle passenden.</p>' : "") +
      '<div id="opts" role="group" aria-label="Antworten">' + perm(q).map(function (k) { return '<button class="c4o" data-act="c4pick" data-k="' + k + '" aria-pressed="false">' + esc(q.o[k]) + "</button>"; }).join("") + "</div>";
    if (q.t === "order") return '<p class="small mute c4qh">Tippe in der richtigen Reihenfolge an.</p><div id="copts" role="group" aria-label="Elemente">' +
      perm(q).map(function (k) { return '<button class="c4o tl" data-act="c4pick" data-k="' + k + '"><span class="num" aria-hidden="true"></span><span>' + esc(q.o[k]) + "</span></button>"; }).join("") + "</div>";
    return '<div class="numin"><input id="cnum" inputmode="none" autocomplete="off" placeholder="Zahl oder Rechnung" aria-label="Antwort in ' + esc(q.unit || "") + '"><span>' + esc(q.unit || "") + '</span></div><div class="calcres small mute" id="cres" aria-live="polite"></div>' + calcPad();
  }
  function cur() { var cd = R && R.cards[R.i]; return cd && cd.k === "q" ? cd.q : null; }
  H.c4pick = function (d, t) {
    var q = cur(); if (!q || R.done) return;
    var k = +d.k, i = R.sel.indexOf(k);
    if (q.t === "mc") { R.sel = [k]; [].forEach.call(document.querySelectorAll("#opts .c4o"), function (b) { var on = b === t; b.classList.toggle("sel", on); b.setAttribute("aria-pressed", String(on)); }); }
    else {
      if (i >= 0) R.sel.splice(i, 1); else R.sel.push(k);
      if (q.t === "multi") { t.classList.toggle("sel", i < 0); t.setAttribute("aria-pressed", String(i < 0)); }
      else [].forEach.call(document.querySelectorAll("#copts .c4o"), function (b) { var p = R.sel.indexOf(+b.dataset.k); b.classList.toggle("sel", p >= 0); b.querySelector(".num").textContent = p >= 0 ? p + 1 : ""; });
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
      return finish(Math.abs(v - q.a) <= (q.tol || 0), [v]);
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
  function calcFmt(v) { return (Math.round(v * 1e6) / 1e6).toLocaleString("de-DE", { maximumFractionDigits: 6 }); }
  function calcShow() {
    var inp = document.getElementById("cnum"), out = document.getElementById("cres"); if (!inp || !out) return;
    var t = inp.value, v = calc(t);
    out.textContent = /[-+×÷*/^√()−]/.test(t.replace(/^-/, "")) ? (v === null ? "Rechnung unvollständig" : "= " + calcFmt(v)) : "";
  }
  function calcPad() {
    var K = ["7", "8", "9", "(", ")", "4", "5", "6", "×", "÷", "1", "2", "3", "+", "−", "0", ",", "^", "√", "⌫"];
    return '<div class="calc" role="group" aria-label="Taschenrechner">' + K.map(function (k) { return '<button class="ck' + (/\d|,/.test(k) ? "" : " op") + '" data-act="ckey" data-k="' + k + '"' + (k === "⌫" ? ' aria-label="Löschen"' : "") + ">" + k + "</button>"; }).join("") +
      '<button class="ck op wide2" data-act="ckey" data-k="C">C</button><button class="ck eq wide3" data-act="ckey" data-k="=">=</button></div>';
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
    R.done = true;
    if (q.t === "mc" || q.t === "multi") {
      var right = q.t === "mc" ? [q.a] : q.a;
      [].forEach.call(document.querySelectorAll("#opts .c4o"), function (b) {
        var k = +b.dataset.k, chosen = given.indexOf(k) >= 0, r = right.indexOf(k) >= 0; b.disabled = true; b.classList.remove("sel");
        b.classList.add(r ? "ok" : chosen ? "bad" : "dim");
      });
    } else if (q.t === "order") {
      [].forEach.call(document.querySelectorAll("#copts .c4o"), function (b) { var k = +b.dataset.k; b.disabled = true; b.classList.add(given.indexOf(k) === k ? "ok" : "bad"); });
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
    var f = document.getElementById("c4f"), fb = document.getElementById("c4fb"), go = document.getElementById("c4go");
    f.classList.add(ok ? "ok" : "bad");
    fb.innerHTML = "<b class=\"h\">" + (ok ? "Richtig!" : "Nicht ganz") + (gain ? ' <span class="xp">+' + gain + "</span>" : "") + "</b>" +
      (ok ? "" : "<p>Richtig: <b>" + esc(rightText(q)) + "</b></p>") + (q.e ? "<p>" + esc(q.e) + "</p>" : "") + (ok ? "" : explainMore(c, q, given)) +
      '<p class="small c4rep"><button class="link" data-act="creport">Fehler melden</button></p>';
    go.disabled = false; go.textContent = R.i + 1 >= R.cards.length ? "Abschließen" : "Weiter"; go.classList.add(ok ? "ok" : "bad");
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
  function boxes(xp, pct) {
    return '<div class="c4boxes"><div class="b1"><span>Punkte</span><b>+' + xp + '</b></div><div class="b2"><span>Serie</span><b>🔥 ' + E.curStreak() + '</b></div><div class="b3x"><span>Richtig</span><b>' + pct + " %</b></div></div>";
  }
  function nextUp(c, m) {
    var p = P(c.id), h = "";
    if (m && modOpen(m)) {
      var left = m.lessons.length - lessonsDone(m), chest = !!(p.chest || {})[m.id];
      var t = left > 0 ? "Noch " + left + (left === 1 ? " Lektion" : " Lektionen") + " bis zur Truhe" : !chest ? "Die Truhe ist offen" : !modPassed(m) ? "Jetzt wartet der Modultest" : "Modul geschafft";
      h += '<div class="c4up"><span class="ic" aria-hidden="true">' + (left > 0 || !chest ? "🎁" : !modPassed(m) ? "👑" : "✓") + '</span><div class="t"><b>' + t + '</b><span class="c4pb"><i style="width:' + Math.round(lessonsDone(m) / m.lessons.length * 100) + '%"></i></span></div></div>';
    }
    var g = E.consts.GOAL, n = dayCount();
    h += '<div class="c4up"><span class="ic" aria-hidden="true">' + (n >= g ? "✅" : "🎯") + '</span><div class="t"><b>' + (n >= g ? "Tagesziel geschafft" : "Tagesziel: " + n + " von " + g + " Antworten") + '</b><span class="c4pb gold"><i style="width:' + Math.min(100, n / g * 100) + '%"></i></span></div></div>';
    return h;
  }
  function nextBtn(c, fallback) {
    var s = stations(c).now;
    return s ? b3("c4run", esc(s.k === "les" ? "Nächste Lektion" : stLabel(s)), { c: c.id, i: s.idx }) : b3("crs1", fallback || "Zum Pfad", { c: c.id });
  }
  function rEnd(aborted) {
    var k = R.cfg, c = k.c, p = P(c.id), n = Object.keys(R.first).length, total = aborted ? n : R.nq, pct = total ? Math.round(R.ok / total * 100) : 100, pass = pct >= PASS && !aborted;
    var h = '<div class="c4res ' + wc(c) + '">', foot = "";
    if (k.kind === "lesson") {
      p.lessons[k.lesson.id] = Math.max(p.lessons[k.lesson.id] || 0, pct); WF.store.save();
      var s = stars(pct);
      h += '<h1 class="c4pop">Lektion geschafft!</h1><p class="mute">' + esc(k.lesson.title) + '</p><div class="c4stars" aria-label="' + s + ' von 3 Sternen">' + [1, 2, 3].map(function (i) { return '<span class="' + (i <= s ? "on" : "") + '">★</span>'; }).join("") + "</div>" +
        boxes(R.xp, pct) + nextUp(c, k.lesson.mod);
      foot = nextBtn(c) + (R.wrong.length ? blink("c4fix", "Fehler nachüben (" + R.wrong.length + ")") : "") + blink("crs1", "Zum Pfad", { c: c.id }, "mute");
    } else if (k.kind === "fix") {
      h += '<h1 class="c4pop">Nachgeübt</h1><p class="mute">' + R.ok + " von " + total + " beim ersten Versuch richtig.</p>" + boxes(R.xp, pct) + nextUp(c, null);
      foot = nextBtn(c) + blink("crs1", "Zum Pfad", { c: c.id }, "mute");
    } else {
      var msg = "";
      if (k.kind === "test") {
        var r = p.mods[k.mod.id] || (p.mods[k.mod.id] = { best: 0, pass: false }), firstPass = pass && !r.pass;
        if (!aborted) r.best = Math.max(r.best, pct);
        if (pass) r.pass = true;
        if (firstPass) { E.addXP(50); R.xp += 50; WF.emit("celebrate", { icon: "👑", kind: "course", title: "Modul bestanden", sub: k.mod.title + " · +50 Punkte" }); }
        msg = pass ? "Das nächste Modul ist frei." : "Ab " + PASS + " % geht es weiter.";
      } else if (k.kind === "skip") {
        if (pass) { for (var i = 0; i < c.modules.length && c.modules[i] !== k.mod; i++) { var mm = c.modules[i]; if (ready(mm) && !modPassed(mm)) p.mods[mm.id] = { best: pct, pass: true, skip: true }; } }
        msg = pass ? "Modul " + (c.modules.indexOf(k.mod) + 1) + " ist frei. Die übersprungenen Lektionen bleiben offen." : "Ab " + PASS + " % darfst du springen. Oder lern dich der Reihe nach hin.";
      } else if (k.kind === "final") {
        var f = p.final, firstF = pass && !(f && f.pass);
        if (pass) p.final = { pass: true, best: Math.max(pct, (f && f.best) || 0), at: (f && f.pass && f.at) || U.today() };
        if (firstF) { E.addXP(150); R.xp += 150; WF.emit("celebrate", { icon: "🎓", kind: "course", title: "Zertifikat erhalten", sub: c.title + " · +150 Punkte" }); }
        msg = pass ? "Dein Zertifikat steht im Profil und im Kursmenü." : "Ab " + PASS + " % gibt es das Zertifikat.";
      } else msg = "Was du falsch hattest, kommt bald wieder.";
      WF.store.save();
      var review = k.kind === "review";
      h += '<h1 class="c4pop">' + (review ? "Wiederholt" : aborted ? "Abgebrochen" : pass ? "Bestanden!" : "Noch nicht geschafft") + '</h1><p class="mute">' + esc(k.title) + '</p><div class="c4score' + (pass || review ? " ok" : "") + '">' + pct + ' %</div><p class="mute">' + R.ok + " von " + total + " richtig. " + esc(msg) + "</p>" + boxes(R.xp, pct);
      if (R.wrong.length) {
        h += '<details class="card c4wrong"><summary><b>Zum Nachlesen</b> <span class="mute">(' + R.wrong.length + ")</span></summary>";
        R.wrong.forEach(function (q) { h += '<div class="wrong"><b>' + esc(q.q) + "</b><br>Richtig: " + esc(rightText(q)) + (q.e ? '<br><span class="mute">' + esc(q.e) + "</span>" : "") + "<br><span class=\"small mute\">Aus: " + esc(q.lesson.title) + "</span></div>"; });
        h += "</details>";
      }
      var again = k.kind === "test" ? b3("c4test", "Nochmal versuchen", { c: c.id, m: k.mod.id }) : k.kind === "final" ? b3("c4final", "Nochmal versuchen", { c: c.id }) : k.kind === "skip" ? b3("c4skipgo", "Nochmal versuchen", { c: c.id, m: k.mod.id }) : "";
      foot = (pass || review || !again ? nextBtn(c) : again) + blink("crs1", "Zum Pfad", { c: c.id }, "mute");
    }
    h += "</div>";
    R.endFoot = true;
    ui.show(h + '<div class="c4foot ' + wc(c) + '"><div class="in">' + foot + "</div></div>", null, "kurs");
  }
  H.c4fix = function () { if (!R || !R.wrong.length) return; run({ c: R.c, kind: "fix", title: "Fehler nachüben", rep: true, cards: qCards(U.shuffle(R.wrong.slice())) }); };
  H.c4test = function (d) { withCourses(function () { startTest(d.c, d.m); }); };
  H.c4final = function (d) { withCourses(function () { startFinal(d.c); }); };
  H.crev = function (d) {
    var c = C.byId[d.c], du = due(c);
    if (du.q.length) run({ c: c, kind: "review", title: "Wiederholen", cards: qCards(U.shuffle(du.q).slice(0, TEST_N)) });
    else if (du.k.length) runCards({ c: c, title: "Wiederholen", items: du.k });
  };

  /* ---------- Karteikarten (Truhe und Wiederholung) ---------- */
  var K = null;
  function startChest(cid, mid) { var c = C.byId[cid], m = c.mById[mid]; P(cid).at = Date.now(); runCards({ c: c, mod: m, chest: true, title: "Truhe · " + m.title, items: m.cards }); }
  function runCards(cfg) {
    var p = P(cfg.c.id), t = U.today();
    var items = cfg.items.slice().sort(function (a, b) { function key(x) { var r = p.cards[x.id]; return !r ? 1 : r.due && r.due <= t ? 0 : 2 + r.b; } return key(a) - key(b); });
    if (!items.length) return course(cfg.c.id);
    K = { cfg: cfg, list: items, i: 0, known: 0, again: {}, xp: 0 }; kShow();
  }
  function kShow() {
    var k = K.list[K.i], c = K.cfg.c, pct = Math.round(K.i / K.list.length * 100);
    var h = '<div class="c4l ' + wc(c) + '"><div class="c4lh"><button class="ghost c4x" data-act="ckquit" aria-label="Beenden">✕</button><div class="c4lbar"><i style="width:' + Math.max(4, pct) + '%"></i></div><span class="c4cnt">' + (K.i + 1) + "/" + K.list.length + "</span></div>" +
      '<div class="c4lb c4pop"><div class="k">' + esc(K.cfg.title) + (K.again[k.id] ? " · nochmal" : "") + '</div><button class="c4flash" data-act="kflip" aria-live="polite"><span class="small mute">Begriff</span><b>' + esc(k.f) + '</b><span class="small mute">Antippen zum Umdrehen</span></button></div></div>' +
      '<div class="c4foot ' + wc(c) + '" id="c4f"><div class="in c4two" id="kbtn">' + b3("kflip", "Umdrehen") + "</div></div>";
    ui.show(h, null, "kurs");
  }
  H.kflip = function () {
    var k = K.list[K.i], t = document.querySelector(".c4flash"); if (!t || t.classList.contains("back")) return;
    t.classList.add("back"); t.innerHTML = '<span class="small mute">' + esc(k.f) + "</span><p>" + esc(k.b) + "</p>";
    document.getElementById("kbtn").innerHTML = b3("kans", "Nochmal", { v: 0 }, { cls: "grey" }) + b3("kans", "Wusste ich", { v: 1 }, { cls: "ok" });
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
    var k = K.cfg, c = k.c, p = P(c.id), total = K.list.length - Object.keys(K.again).length, done = K.i >= K.list.length, h = "";
    if (k.chest && done) {
      var ch = p.chest || (p.chest = {}), first = !ch[k.mod.id];
      ch[k.mod.id] = 1; if (first) { E.addXP(CHEST_XP); K.xp += CHEST_XP; } WF.store.save();
      h += '<div class="c4res ' + wc(c) + '"><div class="c4chest c4pop" aria-hidden="true">🎁</div><h1>' + (first ? "Truhe geöffnet!" : "Karten wiederholt") + '</h1><p class="mute">' + esc(k.mod.title) + "</p>";
    } else h += '<div class="c4res ' + wc(c) + '"><h1 class="c4pop">Karteikarten</h1><p class="mute">' + esc(k.title) + "</p>";
    h += boxes(K.xp, total ? Math.round(K.known / total * 100) : 0) + '<p class="mute small">' + K.known + " von " + total + " beim ersten Mal gewusst. Was du nicht wusstest, kommt bald wieder.</p>" + (k.mod ? nextUp(c, k.mod) : "") + "</div>";
    ui.show(h + '<div class="c4foot ' + wc(c) + '"><div class="in">' + nextBtn(c) + blink("crs1", "Zum Pfad", { c: c.id }, "mute") + "</div></div>", null, "kurs");
  }

  /* ---------- Glossar: alle Karteikarten des Kurses A–Z, mit Suche ---------- */
  function gloss(cid, q) {
    var c = C.byId[cid]; if (!c) return list();
    ui.setView(function () { withCourses(function () { gloss(cid, q); }); });
    var h = '<button class="ghost" data-act="crs1" data-c="' + esc(cid) + '">‹ ' + esc(c.title) + '</button><h1>Glossar</h1>' +
      '<input class="search" id="gq" data-input="cgq" data-c="' + esc(cid) + '" placeholder="Begriff suchen …" autocomplete="off" value="' + esc(q || "") + '"><div id="glist">' + glossList(c, q) + "</div>";
    ui.show(h, "courses", "kurs");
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
  WF.on("ready", function () { C.load().then(function () { ui.refreshTab(); }).catch(function (e) { console.error(e); }); });
})();
