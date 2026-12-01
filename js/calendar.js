/* Lernkalender, klein und im Profil-Übersichtsfenster:
   - strip(): die letzten 14 Tage als kleine Punkte (voll = Tagesziel erreicht, Ring = gelernt, leer = nicht gelernt), immer sichtbar.
   - month(): Monatsansicht zum Aufklappen, mit ‹ › durch frühere Monate.
   Grundlage ist st.days (Antworten pro Tag). */
(function () {
  "use strict";
  var WF = window.WF, U = WF.util, ui = WF.ui, H = ui.H;
  function S() { return WF.store.data; }
  var off = 0;   /* 0 = aktueller Monat, 1 = Vormonat … */
  var MON = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  var WD = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  function earliest() { var ks = Object.keys(S().days || {}).filter(function (k) { return S().days[k] > 0; }).sort(); return ks[0] || U.today(); }
  H.calnav = function (d) { off = Math.max(0, off + (+d.v)); ui.refresh(); };

  function strip() {
    var st = S(), goal = WF.engine.consts.GOAL, now = new Date(), tk = U.today(), cells = "", act = 0;
    for (var i = 13; i >= 0; i--) {
      var day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i), k = U.dkey(day), n = st.days[k] || 0;
      if (n) act++;
      cells += '<span class="sd' + (n >= goal ? " full" : n ? " part" : "") + (k === tk ? " now" : "") + '" title="' + day.getDate() + "." + (day.getMonth() + 1) + ".: " + n + ' Antworten"><i>' + WD[day.getDay()].charAt(0) + "</i></span>";
    }
    return '<div class="cstrip" role="img" aria-label="Letzte 14 Tage: an ' + act + ' Tagen gelernt">' + cells + '</div><div class="cstripl small mute">Letzte 14 Tage · an ' + act + " gelernt</div>";
  }

  function month() {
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
    return '<div class="calm"><div class="calhead"><button class="calnav" data-act="calnav" data-v="1" aria-label="Vormonat"' + (canBack ? "" : " disabled") + '>‹</button><b>' + MON[mo] + " " + y + '</b><button class="calnav" data-act="calnav" data-v="-1" aria-label="Nächster Monat"' + (off ? "" : " disabled") + ">›</button></div>" +
      '<div class="calsum small mute"><b>' + act + "</b> Lerntage · <b>" + full + "</b> Ziel erreicht · <b>" + sum + "</b> Antworten</div>" +
      '<div class="calmonth" role="img" aria-label="' + MON[mo] + " " + y + ": an " + act + ' Tagen gelernt">' + cells + "</div>" +
      '<div class="calkey small mute"><span><i class="cday full"></i> Tagesziel</span><span><i class="cday part"></i> gelernt</span><span><i class="cday now"></i> heute</span></div></div>';
  }
  WF.calendar = { strip: strip, month: month };
})();
