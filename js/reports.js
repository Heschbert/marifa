/* Gemeldete Fragen: werden auf dem Gerät gesammelt und im Profil angezeigt. Zusätzlich gibt es einen Link, der auf GitHub
   eine vorausgefüllte Fehlermeldung öffnet (braucht ein GitHub-Konto). Es wird nichts automatisch verschickt. */
(function () {
  "use strict";
  var WF = window.WF, E = WF.engine, D = WF.data, U = WF.util, esc = U.esc, ui = WF.ui, H = ui.H, btn = ui.btn;
  function S() { return WF.store.data; }
  function list() { return S().reports || (S().reports = []); }

  var REPO = "https://github.com/Heschbert/marifa/issues/new";
  function ghLink(r) {
    var x = D.byId && D.byId[r.id], file = "";
    D.topics.forEach(function (tp) { if (tp.c === r.c) file = tp.file; });
    var body = "**Frage:** " + r.q + "\n**Antwort laut App:** " + (r.a || "–") + "\n**Bereich:** " + (r.c || "–") + " · " + (r.s || "–") +
      "\n**ID:** " + r.id + (file && x && !x.key ? " (data/" + file + ")" : "") + "\n**Version:** " + (WF.VERSION || "") +
      "\n\n**Was stimmt nicht?**\n";
    return REPO + "?labels=" + encodeURIComponent("Frage") + "&title=" + encodeURIComponent("Frage prüfen: " + r.q.slice(0, 70)) + "&body=" + encodeURIComponent(body);
  }
  WF.reportLink = ghLink;
  H.report = function (d, t) {
    var x = E.cur(), l = list();
    if (!l.some(function (r) { return r.id === x.id; })) {
      var right = x.opts.filter(function (o) { return o.ok; })[0];
      l.push({ id: x.id, q: x.q, a: right ? right.t : "", c: x.c, s: x.s, at: U.today() });
      WF.store.save();
    }
    var r = list().filter(function (r) { return r.id === x.id; })[0];
    t.outerHTML = '<span class="mute">Gemerkt. <a href="' + esc(ghLink(r)) + '" target="_blank" rel="noopener noreferrer">Auf GitHub melden ›</a></span>';
  };

  function asText() {
    return list().map(function (r, i) {
      var x = D.byId && D.byId[r.id], file = "";
      D.topics.forEach(function (tp) { if (tp.c === r.c) file = tp.file; });
      return (i + 1) + ". [" + r.at + "] " + (r.c ? r.c + " · " + r.s + " · " : "") + "id " + r.id + (file && x && !x.key ? " (data/" + file + ")" : "") +
        "\n   Frage: " + r.q + (r.a ? "\n   Richtige Antwort laut App: " + r.a : "");
    }).join("\n\n");
  }
  H.repcopy = function () {
    var txt = asText();
    try { navigator.clipboard.writeText(txt).then(function () { ui.toast({ title: "Liste kopiert" }); }, fail); } catch (e) { fail(); }
    function fail() { var ta = document.getElementById("reptext"); if (ta) { ta.hidden = false; ta.value = txt; ta.select(); } ui.toast({ title: "Text unten markieren und kopieren" }); }
  };
  H.repdel = function (d) { list().splice(+d.i, 1); WF.store.save(); ui.refresh(); };
  H.repclear = function () { S().reports = []; WF.store.save(); ui.refresh(); };

  /* Kompakt im Bereich „Fortschritt sichern, Datenschutz“: eine Zeile je Meldung */
  WF.registerEntry({ where: "datamore", order: 10, render: function () {
    var l = list();
    if (!l.length) return "";
    var h = '<h3 class="subh">Gemeldete Fragen · ' + l.length + '</h3><div class="replist">';
    l.forEach(function (r, i) {
      h += '<div class="reprow"><span class="grow" title="' + esc(r.q) + '">' + esc(r.q) + '</span><a href="' + esc(ghLink(r)) + '" target="_blank" rel="noopener noreferrer" aria-label="Auf GitHub melden">GitHub</a><button class="link" data-act="repdel" data-i="' + i + '" aria-label="Entfernen">✕</button></div>';
    });
    h += '</div><div class="grid2" style="margin-top:8px">' + btn("repcopy", "Als Text kopieren") + btn("repclear", "Liste leeren") + "</div>";
    return h + '<textarea id="reptext" hidden readonly></textarea>';
  } });
})();
