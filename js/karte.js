/* Karte: Länder, Hauptstädte, Flüsse, Gebirge und Weltwunder lernen und abfragen, je Kontinent.
   Zwei Wege:
   - Lernen: Länder und Hauptstädte in bekannten Regionen (z. B. Nordafrika, Sahel), große bzw. bekannte zuerst, je bis zu 7 Orte;
     Flüsse und Gebirge in räumlich zusammenhängenden Teilen. Beim Üben kommen bis zu zwei früher gelernte Orte zur Wiederholung dazu.
     Jeder Teil: erst ansehen (alles beschriftet), dann üben, bis alles einmal richtig war. Fortschritt bleibt gespeichert,
     ein Ort gilt als „sicher“, wenn er in zwei Übungen beim ersten Versuch richtig war.
   - Quiz: 10 zufällige Fragen aus dem gewählten Gebiet.
   Tipps: 1. ein Kreis um den Bereich, 2. Nachbarländer bzw. „fließt durch …“. Jeder Tipp kostet XP.
   Daten: data/karte.json (Natural Earth, erzeugt mit tools/karte-bau.mjs). */
(function () {
  "use strict";
  var WF = window.WF, E = WF.engine, D = WF.data, U = WF.util, esc = U.esc, ui = WF.ui, H = ui.H, btn = ui.btn;
  function S() { return WF.store.data; }
  var MAP = null, G = null, NAMES = null;
  var KINDS = [["land", "Länder"], ["cap", "Hauptstädte"], ["river", "Flüsse"], ["mt", "Gebirge"], ["wonder", "Weltwunder"]];
  /* Punkt-Orte (Hauptstädte, Weltwunder): Antwort per Abstand in km statt per Fläche */
  function isPt(k) { return k === "cap" || k === "wonder"; }
  var WSET = [["neu", "Neue Sieben"], ["antik", "Antike Sieben"], ["natur", "Naturwunder"], ["modern", "Moderne Wunder"], ["alle", "Alle"]];
  /* Gebiet der Auswahl: bei Weltwundern die gewählte Gruppe, sonst der Erdteil */
  function area(c) { return c.k === "wonder" ? c.w : c.r; }
  function areaLab(c) { if (c.k === "wonder") return WSET.filter(function (x) { return x[0] === c.w; })[0][1]; return RLAB[c.r] || c.r; }
  var WTYP = { neu: "Neues Weltwunder (2007)", antik: "Antikes Weltwunder", natur: "Naturwunder (2011)", modern: "Modernes Weltwunder (1994)" }, WORD = ["neu", "antik", "natur", "modern"];
  /* Symbol eines Weltwunders (eigene Linienzeichnung 24×24, alle im gleichen Stil) */
  function icoSvg(it, cls) { return '<svg class="' + (cls || "kwic") + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + it.ico + '"/></svg>'; }
  function lands(it) { return [it.a].concat(it.ax || []); }
  var PACK = 7;
  function cfg() { var s = S().settings; s.map = s.map || {}; var m = s.map; m.k = m.k || "land"; m.r = m.r || "Europa"; m.mode = m.mode || "learn"; if (!WSET.some(function (w) { return w[0] === m.w; })) m.w = "neu"; return m; }
  function prog() { return S().mapL || (S().mapL = {}); }
  function load() {
    if (MAP) return Promise.resolve(MAP);
    function get(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + " " + r.status); return r.json(); }); }
    return Promise.all([get("data/karte.json"), get("data/wunder.json")]).then(function (a) { MAP = a[0]; MAP.wo = a[1].w; colorize(); return MAP; });
  }
  var EXTRA = { EH: "Westsahara", PS: "Palästinensische Gebiete", TW: "Taiwan", XK: "Kosovo", GL: "Grönland", PR: "Puerto Rico", FK: "Falklandinseln", NC: "Neukaledonien",
    TF: "Französische Süd- und Antarktisgebiete", AQ: "Antarktis", SJ: "Spitzbergen" };
  function nameOf(a2) { if (!NAMES) { NAMES = {}; Object.keys(WF.countryISO).forEach(function (n) { NAMES[WF.countryISO[n]] = n; }); } return NAMES[a2] || EXTRA[a2] || ""; }
  function regionNames() { var geo = D.raw.geo || D.raw.flags || {}; return Object.keys(geo).filter(function (r) { return r !== "Deutschland" && geo[r].caps; }); }
  function kindName(k) { return KINDS.filter(function (x) { return x[0] === k; })[0][1]; }

  /* ---------- Orte einer Auswahl ---------- */
  function items(k, region) {
    var out = [];
    if (k === "land") {
      var geo = D.raw.geo || D.raw.flags || {}, iso = WF.countryISO;
      regionNames().forEach(function (r) {
        if (region !== "Welt" && r !== region) return;
        geo[r].caps.split(";").forEach(function (x) {
          var n = x.split("|")[0], c = iso[n], m = c && MAP.c[c]; if (!m) return;
          var b = m.b; if ((b[2] - b[0]) * (b[3] - b[1]) < 0.05 || b[2] - b[0] > MAP.w / 2) return; /* winzig oder über die Datumsgrenze */
          out.push({ k: k, id: c, n: n, r: r, b: b, a: c });
        });
      });
    } else if (k === "cap") {
      MAP.caps.forEach(function (x) { if (region === "Welt" || x.r === region) out.push({ k: k, id: x.a, n: x.n, land: x.l, a: x.a, r: x.r, x: x.x, y: x.y, b: [x.x, x.y, x.x, x.y] }); });
    } else if (k === "wonder") {
      MAP.wo.forEach(function (x) { if (region === "alle" || x.t === region) out.push({ k: k, id: x.n, n: x.n, land: [x.a].concat(x.ax || []).map(nameOf).join(" und "), a: x.a, ax: x.ax, r: x.r, x: x.x, y: x.y, b: [x.x, x.y, x.x, x.y], t: x.t, i: x.i, ico: x.ico }); });
    } else {
      (k === "river" ? MAP.rv : MAP.mt).forEach(function (x) { if (region === "Welt" || x.r.indexOf(region) >= 0) out.push({ k: k, id: x.n, n: x.n, r: region === "Welt" ? x.r[0] : region, b: x.b, l: x.l || [] }); });
    }
    return out;
  }
  function center(it) { return [(it.b[0] + it.b[2]) / 2, (it.b[1] + it.b[3]) / 2]; }
  /* Räumliche Teile: Fläche so lange entlang der längeren Seite teilen, bis höchstens PACK Orte übrig sind */
  function split(list) {
    if (list.length <= PACK) return [list];
    var xs = list.map(function (i) { return center(i)[0]; }), ys = list.map(function (i) { return center(i)[1]; });
    var wide = Math.max.apply(null, xs) - Math.min.apply(null, xs) >= (Math.max.apply(null, ys) - Math.min.apply(null, ys)) * 1.2;
    var s = list.slice().sort(function (a, b) { return wide ? center(a)[0] - center(b)[0] : center(a)[1] - center(b)[1]; });
    var parts = Math.ceil(list.length / PACK), cut = Math.round(s.length * Math.floor(parts / 2) / parts) || Math.ceil(s.length / 2);
    return split(s.slice(0, cut)).concat(split(s.slice(cut)));
  }
  /* Lerngruppen für Länder und Hauptstädte: bekannte Regionen statt geometrischer Stücke, große bzw. bekannte Länder zuerst.
     So lernt man Afrika z. B. als Nordafrika, Sahel, Westküste, Golf von Guinea, Zentralafrika, Horn von Afrika, Ostafrika, Südliches Afrika, Inseln. */
  var GROUPS = [
    ["Europa", "Westeuropa", "FR GB IE NL BE"], ["Europa", "Mitteleuropa", "DE PL AT CH CZ SK HU LI"], ["Europa", "Nordeuropa", "NO SE FI DK IS"],
    ["Europa", "Baltikum und Osteuropa", "RU UA BY MD EE LV LT"], ["Europa", "Südeuropa", "ES IT PT GR CY MT AD"], ["Europa", "Balkan", "RO BG RS HR BA SI MK AL ME"],
    ["Asien", "Ostasien", "CN JP KR KP MN"], ["Asien", "Südasien", "IN PK BD NP BT MV"], ["Asien", "Südostasien (Festland)", "TH VN MM LA KH"],
    ["Asien", "Südostasien (Inseln)", "ID PH MY BN TL"], ["Asien", "Vorderasien", "TR IR IQ SY JO LB"], ["Asien", "Arabische Halbinsel", "SA YE OM AE QA KW BH"],
    ["Asien", "Kaukasus und Zentralasien", "KZ UZ TM AF KG TJ GE AZ AM"],
    ["Afrika", "Nordafrika", "EG LY DZ MA TN"], ["Afrika", "Niltal und Horn von Afrika", "SD SS ET ER SO"], ["Afrika", "Sahel", "ML NE TD MR BF"],
    ["Afrika", "Westküste", "SN GN SL LR GW GM CV"], ["Afrika", "Golf von Guinea", "NG GH CM GA TG ST"], ["Afrika", "Zentralafrika", "CD CG CF AO"],
    ["Afrika", "Ostafrika", "KE TZ UG RW MW"], ["Afrika", "Südliches Afrika", "ZA NA BW ZW ZM MZ LS"], ["Afrika", "Inseln im Indischen Ozean", "MG MU SC KM"],
    ["Nord- & Mittelamerika", "Nordamerika", "CA US MX"], ["Nord- & Mittelamerika", "Mittelamerika", "GT BZ HN SV NI CR PA"],
    ["Nord- & Mittelamerika", "Große Antillen", "CU HT DO JM BS"], ["Nord- & Mittelamerika", "Kleine Antillen", "TT BB GD VC LC DM AG KN"],
    ["Südamerika", "Atlantikseite", "BR VE GY SR"], ["Südamerika", "Andenstaaten", "CO PE EC CL"], ["Südamerika", "Südkegel", "AR UY PY"],
    ["Ozeanien", "Australien und Neuseeland", "AU NZ PG"], ["Ozeanien", "Melanesien und Polynesien", "FJ SB VU WS TO TV"], ["Ozeanien", "Mikronesien", "KI FM MH PW"]
  ];
  var MAXP = 8;
  function named(list, name) {
    /* Zu große Gruppen in gleich große Hälften (Reihenfolge bleibt: Bekanntes zuerst) */
    var n = Math.ceil(list.length / MAXP), out = [];
    for (var i = 0; i < n; i++) { var p = list.slice(Math.round(i * list.length / n), Math.round((i + 1) * list.length / n)); p.name = name + (n > 1 ? " " + (i + 1) : ""); out.push(p); }
    return out;
  }
  /* Orte mit ISO-Code (it.a) in Regionsgruppen teilen; auch für das Flaggen-Spiel (WF.geoGroups) */
  function groupPacks(all, region) {
    var by = {}, out = [], used = {};
    all.forEach(function (it) { by[it.a] = it; });
    GROUPS.forEach(function (g) {
      if (region !== "Welt" && g[0] !== region) return;
      var list = g[2].split(" ").map(function (a) { return by[a]; }).filter(Boolean);
      list.forEach(function (it) { used[it.a] = 1; });
      if (list.length) out = out.concat(named(list, g[1]));
    });
    var rest = all.filter(function (it) { return !used[it.a]; });
    if (rest.length) out = out.concat(named(rest, "Weitere"));
    return out;
  }
  WF.geoGroups = groupPacks;
  function packs(k, region) {
    var all = items(k, region);
    if (k === "land" || k === "cap") return groupPacks(all, region);
    /* Weltwunder: Auswahl statt Gebiet (region = "neu" | "antik" | "natur" | "modern" | "alle"); je Liste eine Gruppe */
    if (k === "wonder") {
      var out = [];
      WORD.forEach(function (t) { var l = all.filter(function (x) { return x.t === t; }); if (l.length) out = out.concat(named(l, WSET.filter(function (w) { return w[0] === t; })[0][1])); });
      return out;
    }
    /* Flüsse und Gebirge: räumlich zusammenhängende Teile */
    return split(all.sort(function (a, b) { return a.id < b.id ? -1 : 1; })).map(function (p, i) {
      p.sort(function (a, b) { return center(a)[1] - center(b)[1] || center(a)[0] - center(b)[0]; }); p.name = "Teil " + (i + 1); return p;
    });
  }
  function key(it) { return it.k + "|" + it.id; }
  function level(it) { return prog()[key(it)] || 0; }
  function sure(it) { return level(it) >= 2; }
  function learned(it) { return level(it) >= 1; }
  /* Ein Teil gilt als geschafft, wenn jeder Ort einmal beim ersten Versuch richtig war; „sicher“ erst nach zweimal */
  function packDone(p) { return p.every(learned); }
  /* Nächster offener Teil nach „from“ (vorwärts, dann von vorn); sind alle geschafft, der nächste noch nicht sichere */
  function nextPack(P, from) {
    var n = P.length, i, j;
    for (i = 1; i <= n; i++) { j = (from + i + n) % n; if (from < 0) j = i - 1; if (!packDone(P[j])) return j; }
    for (i = 1; i <= n; i++) { j = (from + i + n) % n; if (from < 0) j = i - 1; if (j !== from && !P[j].every(sure)) return j; }
    return -1;
  }

  /* ---------- Ausschnitt ---------- */
  /* Seitenverhältnis des Kartenkastens: ohne Inhalt wie bisher; mit Inhalt (cr = Breite/Höhe) so nah wie möglich daran,
     damit breite Gebiete (Welt, Europa) nicht in einem hohen Kasten mit viel Meer oben kleben */
  function ratio(cr) {
    var w = Math.min(560, window.innerWidth) - 32, hMax = Math.min(window.innerHeight * 0.58, w * 1.2), lo = Math.max(0.7, w / hMax);
    return cr ? Math.max(lo, Math.min(1.9, cr)) : Math.max(0.7, Math.min(1.6, w / hMax));
  }
  function fit(b, minW, pad) {
    var bw = b[2] - b[0], bh = b[3] - b[1], rt = ratio(Math.max(bw, minW || 60) / Math.max(bh, (minW || 60) / 1.9, 1));
    var ww = Math.max(minW || 60, bw * (pad || 1.3), bh * (pad || 1.3) * rt), wh = ww / rt;
    var x = (b[0] + b[2]) / 2 - ww / 2, y = (b[1] + b[3]) / 2 - wh / 2;
    /* Am Kartenrand nicht über die Karte hinausschieben; ist der Ausschnitt größer als die Karte, mittig lassen */
    if (ww <= MAP.w + 40) x = Math.max(-20, Math.min(MAP.w - ww + 20, x)); else x = (MAP.w - ww) / 2;
    if (wh <= MAP.h + 40) y = Math.max(-20, Math.min(MAP.h - wh + 20, y)); else y = (MAP.h - wh) / 2;
    return [x, y, ww, wh];
  }
  /* Quiz: Fenster um den Ort, der Ort liegt zufällig im mittleren Bereich (verrät die Lage nicht) */
  function around(b, minW) {
    var rt = ratio(), cw = b[2] - b[0], ch = b[3] - b[1];
    var ww = Math.max(minW, cw * 1.6, ch * 1.6 * rt), wh = ww / rt;
    var x = b[0] - (ww - cw) * (0.25 + Math.random() * 0.5), y = b[1] - (wh - ch) * (0.25 + Math.random() * 0.5);
    return [Math.max(0, Math.min(MAP.w - ww, x)), Math.max(0, Math.min(MAP.h - wh, y)), ww, wh];
  }
  /* Bildpunkte je Karteneinheit, geschätzt aus Fenstergröße (vor dem Zeichnen) bzw. gemessen (danach) */
  function ppuOf(vb) {
    var W = Math.min(window.innerWidth, 600), Hh = window.innerHeight * 0.6;
    return Math.min(W / vb[2], Hh / vb[3]);
  }
  function hits(b, vb) { return b[2] > vb[0] && b[0] < vb[0] + vb[2] && b[3] > vb[1] && b[1] < vb[1] + vb[3]; }
  /* Feste Ausschnitte je Erdteil (Kartenkoordinaten), damit die Karte im Quiz nicht bei jeder Frage springt */
  var REG = { "Europa": [434, 38, 618, 150], "Asien": [559, 81, 914, 295], "Afrika": [451, 137, 638, 376], "Nord- & Mittelamerika": [29, 28, 400, 241], "Südamerika": [271, 218, 423, 439], "Ozeanien": [771, 254, 1000, 414], "Welt": [0, 0, 1000, 520] };
  /* Kartenpunkt → Länge/Breite (Umkehrung der Natural-Earth-Projektion aus tools/karte-bau.mjs), für Entfernungen in km */
  var K = 182.78964407016804;
  function lonlat(x, y) {
    var X = (x - 500) / K, Y = (259.99825 - y) / K, f = Y, f2, f4;
    for (var i = 0; i < 25; i++) {
      f2 = f * f; f4 = f2 * f2;
      var g = f * (1.007226 + f2 * (0.015085 + f4 * (-0.044475 + 0.028874 * f2 - 0.005916 * f4))) - Y;
      var dg = 1.007226 + f2 * (3 * 0.015085 + f4 * (-7 * 0.044475 + 9 * 0.028874 * f2 - 11 * 0.005916 * f4));
      var st = g / dg; f -= st; if (Math.abs(st) < 1e-9) break;
    }
    f2 = f * f; f4 = f2 * f2;
    return [X / (0.8707 - 0.131979 * f2 + f4 * (-0.013791 + f4 * (0.003971 * f2 - 0.001529 * f4))), f];
  }
  function km(a, b) {
    var p = lonlat(a.x, a.y), q = lonlat(b.x, b.y), s1 = Math.sin((q[1] - p[1]) / 2), s2 = Math.sin((q[0] - p[0]) / 2);
    return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s1 * s1 + Math.cos(p[1]) * Math.cos(q[1]) * s2 * s2)));
  }
  function kmText(d) { return d < 100 ? Math.max(10, Math.round(d / 10) * 10) + " km" : (Math.round(d / 50) * 50).toLocaleString("de-DE") + " km"; }
  /* Nachbarn bekommen verschiedene Farben (gierige Färbung), damit Grenzen klar zu sehen sind */
  function colorize() {
    if (MAP.col) return; MAP.col = {};
    Object.keys(MAP.c).sort(function (a, b) { return (MAP.c[b].nb || []).length - (MAP.c[a].nb || []).length || (a < b ? -1 : 1); }).forEach(function (c) {
      var used = (MAP.c[c].nb || []).map(function (n) { return MAP.col[n]; });
      for (var i = 0; i < 5; i++) if (used.indexOf(i) < 0) { MAP.col[c] = i; break; }
      if (MAP.col[c] === undefined) MAP.col[c] = 0;
    });
  }
  function bboxOf(list) { var b = [1e9, 1e9, -1e9, -1e9]; list.forEach(function (i) { b = [Math.min(b[0], i.b[0]), Math.min(b[1], i.b[1]), Math.max(b[2], i.b[2]), Math.max(b[3], i.b[3])]; }); return b; }

  /* ---------- Zeichnen ---------- */
  /* o: { vb, k, target, focus: {id:1} (gesuchte Region hell), show: {id:"ok"|"bad"|"lbl"}, tapLand, hint, tap:{x,y} } */
  function draw(o) {
    var vb = o.vb, P = ppuOf(vb), fs = 13 / P, h = '<svg class="kmap" id="kmap" viewBox="' + vb.map(function (v) { return v.toFixed(1); }).join(" ") + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Karte">';
    h += '<rect x="' + (vb[0] - 50) + '" y="' + (vb[1] - 50) + '" width="' + (vb[2] + 100) + '" height="' + (vb[3] + 100) + '" class="ksea"/>';
    var tint = {}, small = "";
    if (o.hint >= 2 && o.target) (o.target.k === "land" ? (MAP.c[o.target.id].nb || []) : isPt(o.target.k) ? lands(o.target) : o.target.l || []).forEach(function (c) { tint[c] = 1; });
    Object.keys(MAP.c).forEach(function (c) {
      var m = MAP.c[c]; if (!hits(m.b, o.lim || vb)) return;
      var cls = "kc c" + (MAP.col ? MAP.col[c] : 0) + (o.focus && o.focus[c] ? " foc" : "") + (tint[c] ? " tint" : "") + (o.show && o.show[c] ? " " + o.show[c] : "");
      h += '<path class="' + cls + '" d="' + m.d + '"' + (o.tapLand ? ' data-c="' + c + '"' : "") + "/>";
      /* Kleinstaaten und Inseln: zusätzlich ein Kreis, damit man sie sieht und antippen kann */
      if ((o.focus && o.focus[c] || o.show && o.show[c]) && Math.max(m.b[2] - m.b[0], m.b[3] - m.b[1]) * P < 12 && m.b[2] - m.b[0] < MAP.w / 2)
        small += '<circle class="ksmall ' + cls + '" data-px="11" cx="' + ((m.b[0] + m.b[2]) / 2).toFixed(2) + '" cy="' + ((m.b[1] + m.b[3]) / 2).toFixed(2) + '" r="' + (11 / P).toFixed(2) + '"' + (o.tapLand ? ' data-c="' + c + '"' : "") + "/>";
    });
    h += small;
    if (o.k === "mt") MAP.mt.forEach(function (m) {
      if (!hits(m.b, o.lim || vb)) return;
      h += '<path class="kmt' + (o.show && o.show[m.n] ? " " + o.show[m.n] : "") + '" d="' + m.d + '"' + (o.tapFeat ? ' data-c="' + esc(m.n) + '"' : "") + "/>";
    });
    if (o.k === "river") MAP.rv.forEach(function (r) {
      if (!hits(r.b, o.lim || vb)) return;
      h += '<path class="krv' + (o.show && o.show[r.n] ? " " + o.show[r.n] : "") + '" d="' + r.d + '"/>';
      if (o.tapFeat) h += '<path class="krvhit" d="' + r.d + '" data-c="' + esc(r.n) + '"/>';
    });
    if (o.k === "cap" && o.dots) o.dots.forEach(function (d) {
      h += '<circle class="kdot ' + (d.cls || "") + '" data-px="6" cx="' + d.x + '" cy="' + d.y + '" r="' + (6 / P).toFixed(2) + '"/>';
    });
    /* Weltwunder: goldene Plakette mit dem eigenen Symbol statt Stadtpunkt */
    if (o.k === "wonder" && o.dots) o.dots.forEach(function (d) {
      h += '<circle class="kwon ' + (d.cls || "") + '" data-px="11" cx="' + d.x + '" cy="' + d.y + '" r="' + (11 / P).toFixed(2) + '"/>' +
        (d.ico ? '<svg class="kwico" data-ico="13" data-cx="' + d.x + '" data-cy="' + d.y + '" x="' + (d.x - 6.5 / P) + '" y="' + (d.y - 6.5 / P) + '" width="' + (13 / P) + '" height="' + (13 / P) + '" viewBox="0 0 24 24"><path d="' + d.ico + '"/></svg>' : "");
    });
    /* Tipp 1: Kreis um den Bereich, Mittelpunkt leicht versetzt */
    if (o.hint >= 1 && o.target && o.ring) h += '<circle class="khint" cx="' + o.ring[0].toFixed(1) + '" cy="' + o.ring[1].toFixed(1) + '" r="' + o.ring[2].toFixed(1) + '"/>';
    if (o.tap) h += '<line class="kline" x1="' + o.tap.x.toFixed(1) + '" y1="' + o.tap.y.toFixed(1) + '" x2="' + o.target.x + '" y2="' + o.target.y + '"/><circle class="kdot bad" data-px="6" cx="' + o.tap.x.toFixed(1) + '" cy="' + o.tap.y.toFixed(1) + '" r="' + (6 / P).toFixed(2) + '"/>';
    /* Lösung nach einem Fehler: pulsierender Ring um den richtigen Ort */
    if (o.solve) { var sb = o.solve.b, sr = Math.max(Math.hypot(sb[2] - sb[0], sb[3] - sb[1]) / 2 + 8 / P, 16 / P);
      h += '<circle class="ksolve" cx="' + ((sb[0] + sb[2]) / 2).toFixed(2) + '" cy="' + ((sb[1] + sb[3]) / 2).toFixed(2) + '" r="' + sr.toFixed(2) + '"/>'; }
    /* Beschriftungen */
    var placed = [];
    (o.labels || []).slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (l) {
      var f = fs * (l.s || 1), w = Math.max(2, String(l.t).length * 0.58) * f;
      var x = Math.max(vb[0] + w / 2 + 2 / P, Math.min(vb[0] + vb[2] - w / 2 - 2 / P, l.x)), y = Math.max(vb[1] + f * 0.8, Math.min(vb[1] + vb[3] - f * 0.6, l.y));
      for (var t = 0; t < 8; t++) {
        var clash = placed.filter(function (p) { return Math.abs(p.y - y) < (p.f + f) * 0.6 && Math.abs(p.x - x) < (p.w + w) / 2; })[0];
        if (!clash) break;
        y = clash.y + (clash.f + f) * 0.62;
      }
      placed.push({ x: x, y: y, w: w, f: f });
      h += '<text class="klabel ' + (l.cls || "") + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + f.toFixed(2) + '" data-px="' + (13 * (l.s || 1)).toFixed(1) + '" text-anchor="middle" dominant-baseline="middle">' + esc(l.t) + "</text>";
    });
    return h + "</svg>";
  }
  function labelFor(it, cls, s) {
    if (isPt(it.k)) return { x: it.x, y: it.y - (it.k === "wonder" ? 18 : 14) / ppuOf(G && G.vb ? G.vb : [0, 0, 100, 100]), t: it.n, cls: cls, s: s };
    var c = center(it); return { x: c[0], y: c[1], t: it.k === "land" ? nameOf(it.id) : it.n, cls: cls, s: s };
  }
  function flag(a2) { return a2 ? '<img class="kflag" src="img/flags/' + a2.toLowerCase() + '.svg" alt="">' : ""; }
  function promptOf(it) {
    if (it.k === "land") return flag(it.a) + "<span>Wo liegt <b>" + esc(it.n) + "</b>?</span>";
    if (it.k === "cap") return flag(it.a) + "<span>Wo liegt <b>" + esc(it.n) + '</b>? <span class="mute">(' + esc(it.land) + ")</span></span>";
    if (it.k === "wonder") return icoSvg(it, "kwic sm") + '<span>Wo liegt <b>' + esc(it.n) + "</b>?</span>";
    if (it.k === "river") return "<span>Wo fließt der Fluss <b>" + esc(it.n) + "</b>?</span>";
    return "<span>Wo liegt das Gebirge <b>" + esc(it.n) + "</b>?</span>";
  }
  function howTo(k) { return k === "cap" ? "Tippe dorthin, wo die Stadt liegt." : k === "wonder" ? "Tippe dorthin, wo es liegt." : k === "land" ? "Tippe auf das Land." : k === "river" ? "Tippe auf eine blaue Linie." : "Tippe auf eine braune Fläche."; }
  function hintText(it) {
    if (it.k === "land") { var nb = (MAP.c[it.id].nb || []).map(nameOf).filter(Boolean); return nb.length ? "Nachbarn: " + nb.join(", ") : "Ein Inselstaat ohne Landgrenzen."; }
    if (it.k === "cap") return "Die Stadt liegt in " + it.land + " (eingefärbt).";
    if (it.k === "wonder") return "Es liegt in " + it.land + " (eingefärbt).";
    var l = (it.l || []).map(nameOf).filter(Boolean);
    return l.length ? (it.k === "river" ? "Fließt u. a. durch: " : "Liegt u. a. in: ") + l.join(", ") : "";
  }

  /* ---------- Zoomen und Verschieben in der Karte (statt die ganze Seite zu zoomen) ----------
     Ein Finger verschiebt, zwei Finger zoomen, Mausrad zoomt, Knöpfe + − ⤢. Ein kurzes Tippen ohne Bewegung zählt als Antwort. */
  function mapBox(svg) {
    return '<div class="kwrap" id="kwrap">' + svg + '<div class="kzoom"><button class="kzb" data-act="kzoom" data-z="in" aria-label="Hineinzoomen">+</button><button class="kzb" data-act="kzoom" data-z="out" aria-label="Herauszoomen">−</button><button class="kzb" data-act="kzoom" data-z="reset" aria-label="Ausschnitt zurücksetzen">⤢</button></div></div>';
  }
  function setBase(vb) { G.base = vb.slice(); G.vb = vb.slice(); G.lim = [vb[0] - vb[2] * 0.6, vb[1] - vb[3] * 0.6, vb[2] * 2.2, vb[3] * 2.2]; }
  function setVb(vb) {
    var b = G.base, w = Math.max(b[2] / 10, Math.min(b[2] * 1.6, vb[2])), h = w * b[3] / b[2];
    var cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2, L = G.lim;
    cx = Math.max(L[0] + w / 2, Math.min(L[0] + L[2] - w / 2, cx)); cy = Math.max(L[1] + h / 2, Math.min(L[1] + L[3] - h / 2, cy));
    if (w >= L[2]) cx = L[0] + L[2] / 2; if (h >= L[3]) cy = L[1] + L[3] / 2;
    G.vb = [cx - w / 2, cy - h / 2, w, h];
    var el = document.getElementById("kmap"); if (!el) return;
    el.setAttribute("viewBox", G.vb.map(function (v) { return v.toFixed(2); }).join(" "));
    rescale();
  }
  /* Schrift, Punkte und Kreise behalten ihre Größe auf dem Bildschirm (nach dem Zeichnen und beim Zoomen) */
  function rescale() {
    var el = document.getElementById("kmap"); if (!el) return;
    var m = el.getScreenCTM(), P = m && m.a; if (!P) return;
    [].forEach.call(el.querySelectorAll("[data-ico]"), function (n) { var v = +n.getAttribute("data-ico") / P; n.setAttribute("width", v); n.setAttribute("height", v); n.setAttribute("x", +n.getAttribute("data-cx") - v / 2); n.setAttribute("y", +n.getAttribute("data-cy") - v / 2); });
    [].forEach.call(el.querySelectorAll("[data-px]"), function (n) { var v = (+n.getAttribute("data-px") / P).toFixed(3); if (n.tagName === "text") n.setAttribute("font-size", v); else n.setAttribute("r", v); });
  }
  function zoomAt(f, px, py) {
    var v = G.vb, nw = v[2] / f, nh = v[3] / f;
    if (px === undefined) { px = v[0] + v[2] / 2; py = v[1] + v[3] / 2; }
    setVb([px - (px - v[0]) * nw / v[2], py - (py - v[1]) * nh / v[3], nw, nh]);
  }
  H.kzoom = function (d) { if (!G || !G.vb) return; if (d.z === "reset") setVb(G.base); else zoomAt(d.z === "in" ? 1.6 : 1 / 1.6); };
  function svgPt(el, x, y) { var pt = el.createSVGPoint(); pt.x = x; pt.y = y; return pt.matrixTransform(el.getScreenCTM().inverse()); }
  function gestures(onTap) {
    var el = document.getElementById("kmap"); if (!el) return;
    var ps = {}, start = null, moved = false, pinch = null;
    function list() { return Object.keys(ps).map(function (k) { return ps[k]; }); }
    el.addEventListener("pointerdown", function (e) {
      ps[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (list().length === 1) { start = { x: e.clientX, y: e.clientY, vb: G.vb.slice(), t: e.target, time: Date.now() }; moved = false; pinch = null; }
      else { moved = true; var a = list(); pinch = { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), vb: G.vb.slice() }; }
      try { el.setPointerCapture(e.pointerId); } catch (x) { /* ältere Browser */ }
    });
    el.addEventListener("pointermove", function (e) {
      if (!ps[e.pointerId]) return;
      ps[e.pointerId] = { x: e.clientX, y: e.clientY };
      var a = list(), k = 1 / el.getScreenCTM().a;
      if (a.length >= 2 && pinch) {
        var d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), m = svgPt(el, (a[0].x + a[1].x) / 2, (a[0].y + a[1].y) / 2);
        var f = d / pinch.d, v = pinch.vb, nw = v[2] / f, nh = v[3] / f;
        setVb([m.x - (m.x - G.vb[0]) * nw / G.vb[2], m.y - (m.y - G.vb[1]) * nh / G.vb[3], nw, nh]);
        pinch = { d: d, vb: G.vb.slice() };
      } else if (a.length === 1 && start) {
        var dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (!moved && Math.hypot(dx, dy) > 8) moved = true;
        if (moved) setVb([start.vb[0] - dx * k, start.vb[1] - dy * k, start.vb[2], start.vb[3]]);
      }
    });
    function up(e) {
      if (!ps[e.pointerId]) return;
      delete ps[e.pointerId];
      if (!list().length) {
        if (start && !moved && Date.now() - start.time < 700 && e.type === "pointerup") onTap && onTap(start.t, svgPt(el, start.x, start.y), el.getScreenCTM().a);
        start = null; pinch = null;
      } else if (list().length === 1) { var r = list()[0]; start = { x: r.x, y: r.y, vb: G.vb.slice(), t: null, time: 0 }; pinch = null; }
    }
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", function (e) { e.preventDefault(); var p = svgPt(el, e.clientX, e.clientY); zoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, p.x, p.y); }, { passive: false });
  }

  /* ---------- Auswahl (Startseite der Karte) ---------- */
  var RLAB = { "Nord- & Mittelamerika": "Nordamerika" };
  function setup() {
    ui.setView(setup);
    var c = cfg(), regs = regionNames().concat(["Welt"]), learn = c.mode === "learn";
    /* Der Modus ergibt sich aus dem Einstieg: unter Lernen nur Lernen in Gruppen, unter Spielen nur das Quiz */
    var opts = ui.optSeg("Was", "kset", c.k, KINDS, { data: { f: "k" }, cols: 2, note: learn ? "In kleinen Gruppen: erst ansehen, dann üben, bis alles sitzt." : "10 zufällige Fragen. Tipps kosten XP." }) +
      (c.k === "wonder" ? ui.optSeg("Auswahl", "kset", c.w, WSET, { data: { f: "w" }, cols: 2 })
        : ui.optSeg("Gebiet", "kset", c.r, regs.map(function (r) { return [r, RLAB[r] || r]; }), { data: { f: "r" }, cols: 3 }));
    var body = "", start, hero = "";
    if (!learn) {
      var best = S().best["map_" + c.k + (c.k === "wonder" ? "_" + c.w : "")];
      start = { act: "kquiz", label: "Quiz starten", sub: "10 Fragen · " + kindName(c.k) + " · " + areaLab(c) + (best ? " · Rekord " + best : "") };
    } else {
      var P = packs(c.k, area(c)), all = [].concat.apply([], P), ok = all.filter(sure).length, lr = all.filter(learned).length, pd = P.filter(packDone).length, next = nextPack(P, -1);
      var go = next >= 0 ? (packDone(P[next]) ? "Festigen: " : "Weiter: ") + P[next].name : "Alles sicher. Im Quiz testen";
      var pct = all.length ? Math.round(lr / all.length * 100) : 0;
      hero = '<button class="khero" data-act="' + (next >= 0 ? "kexp" : "kset") + '"' + (next >= 0 ? ' data-p="' + next + '"' : ' data-f="mode" data-v="quiz"') + ">" +
        '<div class="khrow">' + ui.ring(pct, "#ffffff", pct + "%") + '<div class="grow"><div class="khn">' + esc(go) + '</div><div class="khs">' + lr + "/" + all.length + " gelernt · " + ok + " sicher · " + pd + "/" + P.length + " Gruppen</div>" +
        '<div class="khbar"><i style="width:' + pct + '%"></i></div></div><span class="khc" aria-hidden="true">›</span></div></button>';
      body += '<h2 class="khead">Gruppen</h2><div class="kparts">';
      P.forEach(function (p, i) {
        var s = p.filter(sure).length, l = p.filter(learned).length, done = l === p.length, all2 = s === p.length, names = p.map(function (x) { return x.n; });
        body += '<button class="item kpart' + (all2 ? " sure" : done ? " done" : "") + (i === next ? " next" : "") + '" data-act="kexp" data-p="' + i + '">' + ui.ring(l / p.length * 100, all2 ? "#f5b100" : "var(--accent)", all2 ? "★" : done ? "✓" : String(i + 1)) +
          '<div class="grow"><div class="t">' + esc(p.name) + (all2 ? ' <span class="kbadge gold">sicher</span>' : done ? ' <span class="kbadge">geschafft</span>' : l ? ' <span class="kbadge soft">' + l + "/" + p.length + "</span>" : "") + (i === next ? ' <span class="kbadge next">als Nächstes</span>' : "") +
          '</div><div class="small mute">' + esc(names.slice(0, 4).join(", ") + (names.length > 4 ? " …" : "")) + '</div></div><span class="chev">›</span></button>';
      });
      body += "</div>";
      if (next >= 0) start = { act: "kexp", label: (packDone(P[next]) ? "Festigen: " : "Weiter: ") + P[next].name, sub: P[next].length + " Orte · " + kindName(c.k) + " · " + areaLab(c), data: { p: next } };
      else if (all.length) { body += '<p class="small mute">Alles sicher. Stark! Teste dich im Quiz.</p>'; start = { act: "kset", label: "Im Quiz testen", data: { f: "mode", v: "quiz" } }; }
    }
    showPage(ui.setupPage({ title: learn ? "Karte lernen" : "Karte: Quiz", desc: "", top: hero, opts: opts, body: body, start: start }));
  }
  H.kset = function (d) { cfg()[d.f] = d.v; WF.store.save(); setup(); };
  /* Alle Bildschirme der Karte: unter Lernen im Lern-Farbton (orange), unter Spielen im Spiel-Farbton */
  function showPage(h) { ui.show(h, null, cfg().mode === "learn"); }
  H.kstart = function (d) { if (d && d.m) cfg().mode = d.m; ui.loading(); load().then(setup).catch(fail); };
  function fail(e) { console.error(e); ui.toast({ title: "Karte konnte nicht geladen werden" }); ui.go("home"); }

  /* ---------- Lernen: Teil ansehen ---------- */
  H.kexp = function (d) {
    var c = cfg(), P = packs(c.k, area(c)), p = P[+d.p]; if (!p) return;
    var vb = fit(bboxOf(p), isPt(c.k) ? 90 : 70);
    G = {}; setBase(vb);
    var focus = {}, show = {};
    p.forEach(function (it) { if (!isPt(it.k)) show[it.id] = "lbl"; else lands(it).forEach(function (a) { focus[a] = 1; }); });
    var mapH = draw({ vb: vb, lim: G.lim, k: c.k, focus: focus, show: show, dots: isPt(c.k) ? p.map(function (it) { return { x: it.x, y: it.y, cls: "ok", ico: it.ico }; }) : null,
      labels: p.map(function (it) { return labelFor(it, "ok", 0.95); }) });
    var list = p.map(function (it) { return '<li>' + flag(it.a) + "<b>" + esc(it.n) + "</b>" + (isPt(it.k) ? ' <span class="mute">' + esc(it.land) + "</span>" : "") + (sure(it) ? ' <span class="okc">✓</span>' : "") + (it.k === "wonder" ? '<div class="kwfact">' + icoSvg(it) + '<span><span class="kwtag ' + it.t + '">' + WTYP[it.t] + "</span> " + esc(it.i) + "</span></div>" : "") + "</li>"; }).join("");
    showPage('<div class="topbar"><button class="ghost" data-act="kstart">‹ Übersicht</button><span class="chip">' + esc(p.name) + "</span></div>" +
      '<p class="kq">Schau dir die Lage an. Danach übst du.</p>' + mapBox(mapH) + '<ul class="klist">' + list + "</ul>" +
      '<div class="nextbar">' + btn("kprac", "Jetzt üben", { primary: true, data: { p: d.p } }) + "</div>", null);
    gestures(null); rescale();
  };

  /* ---------- Üben (Teil) und Quiz ---------- */
  H.kprac = function (d) {
    var c = cfg(), p = packs(c.k, area(c))[+d.p]; if (!p) return;
    /* Am Ende kommen bis zu zwei schon gelernte Orte aus früheren Gruppen dazu (verteilte Wiederholung) */
    var rev = U.shuffle([].concat.apply([], packs(c.k, area(c)).filter(function (q, i) { return i !== +d.p; })).filter(learned)).slice(0, 2);
    rev.forEach(function (it) { it.rev = 1; });
    var queue = U.shuffle(p.slice()).concat(rev);
    G = { mode: "learn", pack: +d.p, k: c.k, queue: queue, first: {}, done: 0, total: queue.length, score: 0, xp: 0, pool: p, r: c.r };
    setBase(fit(bboxOf(p.concat(rev)), isPt(c.k) ? 90 : 70));
    ask();
  };
  H.kquiz = function () {
    var c = cfg(), list = U.shuffle(items(c.k, area(c))).slice(0, 10);
    if (list.length < 3) { ui.toast({ title: "Zu wenig für diese Auswahl" }); return; }
    G = { mode: "quiz", k: c.k, queue: list, first: {}, done: 0, total: list.length, score: 0, xp: 0, log: [], r: c.r };
    ask();
  };
  function head() {
    return '<div class="topbar"><button class="ghost" data-act="kquit">✕ Beenden</button><span class="chip">' + esc(kindName(G.k)) + (G.mode === "learn" ? " · " + esc(G.pool.name) : "") + '</span><span class="chip">' + Math.min(G.done + 1, G.total) + " / " + G.total + "</span></div>" + ui.bar(G.done / G.total * 100, "Fortschritt");
  }
  function cur() { return G.queue[0]; }
  function ask() {
    var it = cur(); if (!it) return end();
    G.it = it; G.q = { hint: 0, done: false };
    if (G.revealed) { G.vb = G.base.slice(); G.lim = G.revealed.lim; G.revealed = null; }   /* nach einer Lösungsansicht zurück zum gewohnten Ausschnitt */
    if (G.mode === "quiz") {
      /* Länder, Flüsse, Gebirge: fester Ausschnitt des Erdteils, die Karte springt nicht. Hauptstädte: Umgebung der Stadt. */
      var nb = isPt(it.k) ? around(it.b, it.r === "Europa" ? 80 : 150) : fit(REG[it.r] || REG.Welt, 60, 1.02);
      if (isPt(it.k) || !G.base || nb.join() !== G.base.join()) setBase(nb);
    }
    /* Kreis für Tipp 1: Mittelpunkt bis zu einem halben Radius versetzt */
    var c = isPt(it.k) ? [it.x, it.y] : center(it), rad = Math.max((it.b[2] - it.b[0]), (it.b[3] - it.b[1]), G.vb[2] * 0.08) * 0.9 + G.vb[2] * 0.06, ang = Math.random() * Math.PI * 2;
    G.q.ring = [c[0] + Math.cos(ang) * rad * 0.45, c[1] + Math.sin(ang) * rad * 0.45, rad];
    render();
  }
  function focusOf(it) { var f = {}; if (it.k === "land" || isPt(it.k)) { var reg = it.r; items("land", reg).forEach(function (x) { f[x.id] = 1; }); } return f; }
  function render(msg) {
    var it = G.it, q = G.q, show = {}, labels = [], dots = null;
    if (q.done) {
      if (isPt(it.k)) { dots = [{ x: it.x, y: it.y, cls: "ok", ico: it.ico }]; labels.push(labelFor(it, "ok")); }
      else { show[it.id] = "ok"; labels.push(labelFor(it, "ok")); if (q.wrong && q.wrong !== it.id) { show[q.wrong] = "bad"; var w = it.k === "land" ? { k: "land", id: q.wrong, b: MAP.c[q.wrong].b } : (it.k === "river" ? MAP.rv : MAP.mt).filter(function (x) { return x.n === q.wrong; }).map(function (x) { return { k: it.k, id: x.n, n: x.n, b: x.b }; })[0]; if (w) labels.push(labelFor(w, "bad")); } }
    }
    if (!q.done && q.hint >= 2 && it.k === "land") (MAP.c[it.id].nb || []).forEach(function (c) { var m = MAP.c[c]; if (m && hits(m.b, G.vb)) labels.push({ x: (m.b[0] + m.b[2]) / 2, y: (m.b[1] + m.b[3]) / 2, t: nameOf(c), cls: "nbl", s: 0.85 }); });
    var mapH = draw({ vb: G.vb, lim: G.lim, k: it.k, solve: q.done && q.missed ? it : null, target: it, hint: q.done ? 0 : q.hint, ring: q.ring, focus: focusOf(it), show: show, labels: labels, dots: dots,
      tapLand: !q.done && (it.k === "land" || isPt(it.k)), tapFeat: !q.done && (it.k === "river" || it.k === "mt"), tap: q.done && isPt(it.k) ? q.tap : null });
    var xp = G.mode === "quiz" ? [15, 10, 5][q.hint] : 10;
    var hintBox = !q.done && q.hint >= 2 ? '<p class="khinttxt">💡 ' + esc(hintText(it)) + "</p>" : !q.done && q.hint === 1 ? '<p class="khinttxt">💡 Es liegt im eingekreisten Bereich.</p>' : "";
    var foot = q.done ? (msg || "") + '<div class="nextbar">' + btn("knext", "Weiter", { primary: true }) + "</div>"
      : hintBox + '<div class="kfoot"><span class="small mute">' + howTo(it.k) + "</span>" + (q.hint < 2 ? '<button class="btn khbtn" data-act="khint">💡 Tipp' + (G.mode === "quiz" ? " (−5 XP)" : "") + "</button>" : "") + "</div>";
    showPage(head() + '<p class="kq">' + (it.rev && G.mode === "learn" ? '<span class="krev">Wiederholung</span>' : "") + promptOf(it) + "</p>" + mapBox(mapH) + foot, null);
    rescale();
    gestures(q.done ? null : function (t, pt, ppu) { var hit = t && t.closest ? t.closest("[data-c]") : null; answer(hit ? hit.getAttribute("data-c") : null, pt, ppu); });
  }
  H.khint = function () { if (G && G.q && !G.q.done && G.q.hint < 2) { G.q.hint++; render(); } };
  /* Abstand eines Punkts zur Box in Bildschirmpunkten */
  function boxPx(b, pt, ppu) { var dx = Math.max(b[0] - pt.x, 0, pt.x - b[2]), dy = Math.max(b[1] - pt.y, 0, pt.y - b[3]); return Math.hypot(dx, dy) * ppu; }
  /* Bewertung fingerfreundlich: Ein Finger trifft auf dem Handy nur auf etwa 1 cm genau.
     Hauptstadt: richtig bis 24 Bildpunkte neben dem Punkt oder bis 75 km. Kleine Länder: richtig, wenn der Finger knapp daneben liegt. */
  var FINGER = 24, KM_OK = 75;
  function answer(id, pt, ppu) {
    var it = G.it, q = G.q; if (!it || q.done) return;
    var ok;
    if (isPt(it.k)) {
      if (!pt) return;
      var dpx = Math.hypot(pt.x - it.x, pt.y - it.y) * ppu, dkm = km(pt, it);
      /* Richtiges Land getroffen zählt immer (fair bei kleinen Ländern), sonst Abstand */
      var inLand = lands(it).indexOf(id) >= 0;
      if (!inLand && pt) { var lb = MAP.c[it.a] && MAP.c[it.a].b; if (lb && Math.max(lb[2] - lb[0], lb[3] - lb[1]) * ppu < 40 && boxPx(lb, pt, ppu) <= FINGER * 0.6) inLand = true; }
      ok = inLand || dpx <= FINGER || dkm <= KM_OK;
      q.inLand = inLand;
      /* Beim Üben eines Teils: Liegt eine andere Stadt des Teils deutlich näher, war die andere gemeint */
      if (ok && G.mode === "learn") G.pool.forEach(function (o) { if (o !== it && Math.hypot(pt.x - o.x, pt.y - o.y) < Math.hypot(pt.x - it.x, pt.y - it.y) * 0.6) ok = false; });
      q.tap = pt; q.km = dkm;
    } else {
      if (id !== it.id && it.k === "land" && pt) {
        var b = it.b, small = Math.max(b[2] - b[0], b[3] - b[1]) * ppu < 40;
        if (small && boxPx(b, pt, ppu) <= FINGER * 0.6) id = it.id;
      }
      if (!id) return;       /* ins Meer getippt: nichts passiert */
      ok = id === it.id; if (!ok) q.wrong = id;
    }
    q.done = true; q.missed = !ok;
    var firstTry = !G.first[key(it)];
    G.first[key(it)] = 1;
    var gain = 0;
    if (ok) {
      G.queue.shift(); G.done++;
      if (firstTry && q.hint === 0) { G.score++; if (G.mode === "learn") prog()[key(it)] = Math.min(2, level(it) + 1); }
      gain = G.mode === "quiz" ? (firstTry ? [15, 10, 5][q.hint] : 0) : (firstTry ? (q.hint ? 5 : 10) : 0);
    } else {
      if (G.mode === "learn") { G.queue.push(G.queue.shift()); prog()[key(it)] = 0; }   /* kommt am Ende des Teils noch einmal */
      else { G.queue.shift(); G.done++; }
    }
    if (G.mode === "quiz") G.log.push({ n: it.n, ok: ok });
    if (gain && isPt(it.k) && q.km > KM_OK) gain = Math.max(3, gain - 5);   /* Treffer nur dank Fingertoleranz: etwas weniger XP */
    if (gain) { G.xp += gain; E.addXP(gain); }
    WF.store.save();
    var what = it.k === "land" ? (nameOf(q.wrong) || "ein anderes Land") : q.wrong;
    var msg = ok ? '<div class="fb ok"><b class="h">Richtig' + (gain ? " · +" + gain + " XP" : "") + "</b>" + (isPt(it.k) ? "<p>" + (q.km < 20 ? "Genau getroffen." : q.km > KM_OK && q.inLand ? "Richtiges Land getroffen. " + (it.k === "wonder" ? "Es liegt" : "Die Stadt liegt") + " etwa " + kmText(q.km) + " entfernt (" + (it.k === "wonder" ? "Plakette" : "grüner Punkt") + ")." : "Etwa " + kmText(q.km) + " daneben, zählt als Treffer.") + "</p>" : "") + "</div>"
      : '<div class="fb bad"><b class="h">Nicht ganz</b><p>' + (isPt(it.k) ? "Dein Tipp (rot) liegt etwa " + kmText(q.km) + " daneben. " + esc(it.n) + " ist " + (it.k === "wonder" ? "die goldene Plakette." : "der grüne Punkt.") : "Du hast <b>" + esc(what || "") + "</b> getippt. " + esc(it.n) + " ist grün.") +
        (G.mode === "learn" ? " Kommt gleich noch einmal." : "") + "</p></div>";
    if (it.k === "wonder") msg = msg.slice(0, -6) + '<div class="kwfact">' + icoSvg(it) + '<span><span class="kwtag ' + it.t + '">' + WTYP[it.t] + "</span> " + esc(it.i) + "</span></div></div>";
    if (!ok) reveal(it, q);
    render(msg);
  }
  /* Nach einem Fehler: Ausschnitt so legen, dass die richtige Lösung sicher zu sehen ist (samt Tipp bzw. getipptem Land) */
  function reveal(it, q) {
    var b = it.b.slice(), vb = G.vb;
    if (q.tap) b = [Math.min(b[0], q.tap.x), Math.min(b[1], q.tap.y), Math.max(b[2], q.tap.x), Math.max(b[3], q.tap.y)];
    var inside = it.b[0] >= vb[0] && it.b[2] <= vb[0] + vb[2] && it.b[1] >= vb[1] && it.b[3] <= vb[1] + vb[3];
    var tiny = Math.max(it.b[2] - it.b[0], it.b[3] - it.b[1]) * ppuOf(vb) < 6;
    if (inside && !tiny) return;
    var nv = fit(b, isPt(it.k) ? 40 : 30);
    if (inside && tiny) nv = fit(it.b, Math.min(vb[2], 60));
    G.revealed = { lim: G.lim.slice() };
    G.vb = nv; G.lim = [Math.min(G.lim[0], nv[0]), Math.min(G.lim[1], nv[1]), 0, 0];
    G.lim[2] = Math.max(G.base[0] + G.base[2] * 1.6, nv[0] + nv[2]) - G.lim[0]; G.lim[3] = Math.max(G.base[1] + G.base[3] * 1.6, nv[1] + nv[3]) - G.lim[1];
  }
  H.knext = function () { if (G.queue.length) ask(); else end(); };
  function end() {
    var c = cfg(), st = S();
    if (G.mode === "quiz") {
      var k = "map_" + G.k + (G.k === "wonder" ? "_" + c.w : ""), best = st.best[k] || 0; if (G.score > best) st.best[k] = G.score; WF.store.save();
      showPage(ui.endHero({ k: "Kartenquiz · " + kindName(G.k) + " · " + areaLab(c), big: G.score + " von " + G.total, sub: "beim ersten Versuch richtig", chips: ["+" + G.xp + " XP", "Rekord " + Math.max(best, G.score)].concat(G.score > best && best ? ["Neuer Rekord"] : []) }) +
        '<div class="card"><div class="kdots">' + G.log.map(function (o) { return '<span class="' + (o.ok ? "ok" : "bad") + '">' + esc(o.n) + "</span>"; }).join("") + "</div></div>" +
        ui.endBar({ act: "kquiz", label: "Nochmal", sub: "10 neue Fragen" }, [{ act: "kstart", label: "Auswahl" }]), null);
      return;
    }
    var P = packs(c.k, area(c)), p = P[G.pack], s = p.filter(sure).length, nextI = nextPack(P, G.pack);
    if (s === p.length) WF.emit("celebrate", { icon: "🗺", kind: "course", title: p.name + " sitzt", sub: kindName(G.k) + " · " + areaLab(c) });
    var more = [{ act: "kstart", label: "Übersicht" }], main;
    if (nextI >= 0 && packDone(p)) { main = { act: "kexp", label: packDone(P[nextI]) ? "Festigen" : "Weiter", sub: P[nextI].name, icon: "›", data: { p: nextI } }; if (s < p.length) more.push({ act: "kprac", label: "Nochmal", icon: "↻", data: { p: G.pack } }); }
    else if (s < p.length) main = { act: "kprac", label: "Gleich nochmal üben", sub: p.name, data: { p: G.pack } };
    else main = { act: "kstart", label: "Zur Übersicht", icon: "✓" }, more = [];
    showPage(ui.endHero({ k: kindName(G.k) + " · " + areaLab(c), big: esc(p.name), sub: packDone(p) ? "geschafft" : "noch nicht ganz", chips: [G.score + " von " + G.total + " beim ersten Versuch", s + " von " + p.length + " sicher", "+" + G.xp + " XP"] }) +
      (s < p.length ? '<p class="small mute">Sicher ist ein Ort, wenn du ihn zweimal beim ersten Versuch richtig hattest. Am besten morgen noch einmal üben.</p>' : "") +
      ui.endBar(main, more), null);
  }
  H.kquit = function () { setup(); };
  /* Spielen: nur das Quiz. Lernen: nur das Lernen in Gruppen (Kachel bei den Themen) */
  WF.registerEntry({ where: "home", order: 37, render: function () { return ui.row("kstart", ui.ICO.map, "Karte", "Länder, Hauptstädte, Flüsse, Gebirge und Weltwunder finden", { m: "quiz" }); } });
  WF.registerEntry({ where: "learntiles", order: 10, render: function () {
    return '<button class="ttile tcards" data-act="kstart" data-m="learn"><span class="ring tico" aria-hidden="true"><b>' + ui.ICO.map + '</b></span><span class="t">Karte<small>Länder, Städte, Weltwunder</small></span></button>';
  } });
})();
