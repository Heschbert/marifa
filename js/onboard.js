/* Einstieg für neue Nutzer: vier kurze Bildschirme (Willkommen, Interessen, Probefrage, Tagesziel).
   Erscheint nur beim allerersten Start ohne Spielstand. Bestehende Spielstände gelten als eingerichtet.
   Interessen landen in st.settings.fav und bestimmen „Deine Themen“ im Lernen. */
(function () {
  "use strict";
  var WF = window.WF, D = WF.data, U = WF.util, esc = U.esc, ui = WF.ui, H = ui.H, btn = ui.btn;
  function S() { return WF.store.data; }
  var pick = [], tq = null;
  var EMO = { "Mathematik": "🧮", "Geographie": "🌍", "Geschichte": "🏛️", "Naturwissenschaft & Technik": "⚙️", "Gesundheit": "🩺", "Wirtschaft & Geld": "💶", "Politik & Recht": "⚖️", "Denken & Psychologie": "🧠", "Kultur & Sprache": "🎭", "Sport": "⚽", "Film & Musik": "🎬", "Religion": "🕊️", "Sprachen": "💬", "Natur & Tiere": "🦊", "Angeberwissen": "🤓" };
  var N = 4;
  function dots(n) { return '<div class="obdots">' + [0, 1, 2, 3].slice(0, N).map(function (i) { return "<i" + (i === n ? ' class="on"' : "") + "></i>"; }).join("") + "</div>"; }
  function top(n, back) { return '<div class="obtop">' + (back ? '<button class="obback" data-act="' + back + '" aria-label="Zurück">‹</button>' : "<span></span>") + dots(n) + '<button class="link obsk" data-act="obskip">Überspringen</button></div>'; }
  function step1() {
    ui.show('<div class="onb">' + top(0) + '<div class="oblogo" aria-hidden="true"><span>m</span><i>?</i></div><h1>Willkommen bei Marifa</h1>' +
      '<p class="mute">Spielerisch das wichtigste Wissen lernen, ein paar Minuten am Tag.</p><ul class="obl">' +
      '<li><span class="obic" aria-hidden="true">🎮</span><div><b>Spielen</b><span>Quiz, Blitz, Duelle und jeden Tag ein Rätsel</span></div></li>' +
      '<li><span class="obic" aria-hidden="true">🔁</span><div><b>Lernen</b><span>Falsches kommt wieder, bis es sitzt</span></div></li>' +
      '<li><span class="obic" aria-hidden="true">🎓</span><div><b>Kurse</b><span>Fachwissen Schritt für Schritt mit Urkunde</span></div></li></ul>' +
      '<p class="small mute">Kein Konto, keine Werbung. Dein Fortschritt bleibt auf diesem Gerät.</p>' +
      btn("ob2", "Los, einrichten", { primary: true }) + "</div>", null);
  }
  function tile(t) {
    var on = pick.indexOf(t.c) >= 0, n = D.catN[t.c] || 0;
    return '<button class="obt' + (on ? " on" : "") + '" style="--tc:' + ui.topicColor(t.c) + '" aria-pressed="' + on + '" data-act="obpick" data-c="' + esc(t.c) + '"><span class="obe" aria-hidden="true">' + (EMO[t.c] || "❓") + '</span><span class="obn">' + esc(t.c) + '</span><span class="small mute">' + n + ' Fragen</span><span class="obck" aria-hidden="true">✓</span></button>';
  }
  function cnt() { return pick.length ? pick.length + (pick.length === 1 ? " Thema" : " Themen") + " gewählt" : "Noch nichts gewählt"; }
  function nextLbl() { return pick.length ? "Weiter mit " + pick.length + (pick.length === 1 ? " Thema" : " Themen") : "Weiter mit allen Themen"; }
  function syncBar() {
    var c = document.querySelector(".obcnt"), b = document.querySelector('[data-act="ob3"]'), a = document.querySelector('[data-act="oball"]');
    if (c) c.textContent = cnt();
    if (b) b.textContent = nextLbl();
    if (a) a.textContent = pick.length === D.topics.length ? "Keine" : "Alle";
  }
  H.ob1 = step1;
  H.ob2 = function () {
    if (!pick.length) pick = (S().settings.fav || []).slice();
    var h = '<div class="onb">' + top(1, "ob1") + "<h1>Was interessiert dich?</h1><p class=\"mute\">Tippe an, was dich reizt. Diese Themen kommen öfter dran; spielen kannst du trotzdem alles.</p>" +
      '<div class="obbar"><span class="obcnt">' + cnt() + '</span><button class="link" data-act="oball">' + (pick.length === D.topics.length ? "Keine" : "Alle") + "</button></div><div class=\"obgrid\">";
    D.topics.forEach(function (t) { h += tile(t); });
    ui.show(h + '</div><div class="obfoot">' + btn("ob3", nextLbl(), { primary: true }) + "</div></div>", null);
  };
  H.obpick = function (d, el) {
    var i = pick.indexOf(d.c); if (i >= 0) pick.splice(i, 1); else pick.push(d.c);
    el.classList.toggle("on", i < 0); el.setAttribute("aria-pressed", String(i < 0));
    if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) {}
    syncBar();
  };
  H.oball = function () {
    var all = pick.length === D.topics.length;
    pick = all ? [] : D.topics.map(function (t) { return t.c; });
    document.querySelectorAll(".obt").forEach(function (b) { b.classList.toggle("on", !all); b.setAttribute("aria-pressed", String(!all)); });
    syncBar();
  };
  /* Probefrage: eine leichte Frage aus den gewählten Themen, zählt nicht in die Statistik */
  function sample() {
    var cats = pick.length ? pick : D.cats();
    var pool = D.Q.filter(function (q) { return cats.indexOf(q.c) >= 0 && q.d === 1 && q.a && q.a.length === 4 && q.id; });
    if (!pool.length) pool = D.Q.filter(function (q) { return q.d === 1 && q.a && q.a.length === 4; });
    if (!pool.length) return null;
    var q = pool[Math.floor(Math.random() * pool.length)], o = [0, 1, 2, 3];
    for (var i = 3; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = o[i]; o[i] = o[j]; o[j] = t; }
    return { q: q, o: o, done: -1 };
  }
  H.ob3 = function () {
    S().settings.fav = pick.slice(); WF.store.save();
    if (!tq) tq = sample();
    if (!tq) return H.ob4();
    var q = tq.q, h = '<div class="onb">' + top(2, "ob2") + "<h1>Probier’s aus</h1><p class=\"mute\">So sieht eine Frage aus. Diese zählt noch nicht.</p>" +
      '<div class="card obq"><span class="pill" style="--tc:' + ui.topicColor(q.c) + '">' + (EMO[q.c] || "") + " " + esc(q.c) + '</span><p class="obqt">' + esc(q.q) + '</p><div class="obans">';
    tq.o.forEach(function (k) {
      var cls = tq.done < 0 ? "" : k === 0 ? " ok" : k === tq.done ? " bad" : " dim";
      h += '<button class="obopt' + cls + '" data-act="obans" data-k="' + k + '"' + (tq.done >= 0 ? " disabled" : "") + ">" + esc(q.a[k]) + "</button>";
    });
    h += "</div>";
    if (tq.done >= 0) h += '<div class="obfb ' + (tq.done === 0 ? "ok" : "bad") + '"><b>' + (tq.done === 0 ? "Richtig! 🎉" : "Knapp daneben.") + "</b> " + esc(q.e || "") + "</div>";
    h += "</div>";
    h += tq.done >= 0 ? btn("ob4", "Weiter", { primary: true }) + '<div style="height:8px"></div><button class="link" data-act="obnew">Noch eine Frage</button>' : '<button class="link" data-act="ob4">Ohne Probefrage weiter</button>';
    ui.show(h + "</div>", null);
  };
  H.obans = function (d) { if (tq && tq.done < 0) { tq.done = +d.k; H.ob3(); } };
  H.obnew = function () { tq = sample(); H.ob3(); };
  H.ob4 = function () {
    S().settings.fav = pick.slice();
    if (!S().settings.goal) S().settings.goal = "10";
    WF.store.save();
    var g = String(S().settings.goal);
    var opt = [["5", "Locker", "5 Fragen", "ca. 2 Min.", "☕"], ["10", "Normal", "10 Fragen", "ca. 4 Min.", "🚶"], ["20", "Ehrgeizig", "20 Fragen", "ca. 8 Min.", "🚀"]];
    ui.show('<div class="onb">' + top(3, tq ? "ob3" : "ob2") + "<h1>Dein Tagesziel</h1><p class=\"mute\">Jeder erreichte Tag zählt für deine Serie und bringt +50 XP. Später im Profil änderbar.</p><div class=\"obgoals\">" +
      opt.map(function (o) { var on = g === o[0]; return '<button class="obgoal' + (on ? " on" : "") + '" aria-pressed="' + on + '" data-act="obgoal" data-v="' + o[0] + '"><span class="obe" aria-hidden="true">' + o[4] + '</span><span class="grow"><b>' + o[1] + "</b><span>" + o[2] + " · " + o[3] + '</span></span><span class="obrad" aria-hidden="true"></span></button>'; }).join("") +
      "</div>" + btn("obdone", "Los geht’s", { primary: true }) + "</div>", null);
  };
  H.obgoal = function (d) {
    S().settings.goal = d.v; WF.store.save();
    document.querySelectorAll(".obgoal").forEach(function (b) { var on = b.getAttribute("data-v") === d.v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
  };
  function finish() { S().settings.onboarded = 1; WF.store.save(); ui.go("home"); }
  H.obdone = finish;
  H.obskip = finish;
  WF.on("ready", function () {
    var st = S();
    if (st.settings.onboarded) return;
    if (st.tot.t > 0 || /^#d/.test(location.hash || "")) { st.settings.onboarded = 1; WF.store.save(); return; }
    step1();
  });
  /* Lernen: „Deine Themen“ als Startpunkt, wenn Interessen gewählt sind */
  H.favgo = function () { var f = S().settings.fav || []; if (f.length) ui.startWith("learn", { c: null, s: null, sel: f }); };
  /* Tagesziel im Profil änderbar */
  WF.registerEntry({ where: "settings", order: 1, render: function () {
    if (!S().settings.goal) S().settings.goal = "10";
    return ui.prefSeg("Tagesziel", "goal", [["5", "5 Fragen"], ["10", "10 Fragen"], ["20", "20 Fragen"]]);
  } });
})();
