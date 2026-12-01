/* Lernkalender als Monatsansicht: Wochen Mo–So, jeder Tag ein Kreis.
   Voll gefüllt = Tagesziel erreicht, Ring = gelernt, aber Ziel nicht ganz, leer = nicht gelernt, heute umrandet.
   Darüber drei Zahlen zum Monat, mit ‹ › blättert man durch frühere Monate. Grundlage: st.days (Antworten pro Tag). */
(function () {
  "use strict";
  var WF = window.WF, U = WF.util, ui = WF.ui, H = ui.H;
  function S() { return WF.store.data; }
  var off = 0;   /* 0 = aktueller Monat, 1 = Vormonat … */
  var MON = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  function earliest() { var ks = Object.keys(S().days || {}).filter(function (k) { return S().days[k] > 0; }).sort(); return ks[0] || U.today(); }
  H.calnav = function (d) { off = Math.max(0, off + (+d.v)); ui.refresh(); };
  WF.registerEntry({ where: "profile", order: 8, render: function () {
    var st = S(), goal = WF.engine.consts.GOAL, now = new Date(), tk = U.today();
    var m = new Date(now.getFullYear(), now.getMonth() - off, 1), y = m.getFullYear(), mo = m.getMonth(), days = new Date(y, mo + 1, 0).getDate();
    var first = (m.getDay() + 6) % 7, cells = "", act = 0, full = 0, sum = 0;
    ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].forEach(function (w) { cells += '<span class="cwd">' + w + "</span>"; });
    for (var i = 0; i < first; i++) cells += "<span></span>";
    for (var d = 1; d <= days; d++) {
      var k = U.dkey(new Date(y, mo, d)), n = st.days[k] || 0, fut = k > tk;
      if (n) { act++; sum += n; }
      if (n >= goal) full++;
      cells += '<span class="cday' + (fut ? " fut" : n >= goal ? " full" : n ? " part" : "") + (k === tk ? " now" : "") + '" title="' + d + ". " + MON[mo] + ": " + n + ' Antworten">' + d + "</span>";
    }
    var canBack = U.dkey(new Date(y, mo, 1)) > earliest().slice(0, 8) + "01";
    return '<h2>Lernkalender</h2><div class="card calm">' +
      '<div class="calhead"><button class="calnav" data-act="calnav" data-v="1" aria-label="Vormonat"' + (canBack ? "" : " disabled") + '>‹</button><b>' + MON[mo] + " " + y + '</b><button class="calnav" data-act="calnav" data-v="-1" aria-label="Nächster Monat"' + (off ? "" : " disabled") + ">›</button></div>" +
      '<div class="calstats"><span><b>' + act + "</b> Lerntage</span><span><b>" + full + "</b> Ziel erreicht</span><span><b>" + sum + "</b> Antworten</span></div>" +
      '<div class="calmonth" role="img" aria-label="' + MON[mo] + " " + y + ": an " + act + ' Tagen gelernt">' + cells + "</div>" +
      '<div class="calkey small mute"><span><i class="cday full"></i> Tagesziel</span><span><i class="cday part"></i> gelernt</span><span><i class="cday now"></i> heute</span></div></div>';
  } });
})();
