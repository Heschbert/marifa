#!/usr/bin/env node
/* Inhaltliches Prüfraster für die handgeschriebenen Fragen (ergänzt tools/check.mjs, das die Form prüft).
   Findet Fragen, die ein Mensch bzw. eine zweite Prüfung ansehen muss. Es ändert nichts.
   Aufruf:  node tools/audit.mjs [--md datei.md] [--topic Datei.json]
   Prüfungen:
   - E  Erklärung passt nicht zur Antwort: keine Zahl und kein tragendes Wort der richtigen Antwort kommt in „e“ vor
   - Z  zeitabhängig: Wörter wie aktuell, derzeit, Rekord, größte, bisher, Jahreszahlen ab 2015, aber kein „Stand“
   - D  Dublette: gleiche Frage oder gleiche richtige Antwort bei sehr ähnlicher Frage
   - A  Antworten: richtige Antwort steckt wörtlich in einer falschen oder umgekehrt
   - Q  keine Quelle (src) – nur gezählt
   - R  noch nicht geprüft (kein „rv“) – nur gezählt
   Felder, die die Prüfung festhält: "rv": "JJJJ-MM-TT" (inhaltlich geprüft), "src": Quelle, "zOk": true (zeitabhängig, aber bewusst so). */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const DATA = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const args = process.argv.slice(2), mdAt = args.indexOf("--md"), tAt = args.indexOf("--topic");
const idx = JSON.parse(readFileSync(join(DATA, "index.json"), "utf8"));
const STOP = new Set("der die das den dem des ein eine einer eines einem einen und oder mit von vom zum zur im in am an auf aus bei für über unter nach vor als wie es er sie ist sind war wurde werden wird hat haben kein keine nicht nur auch sehr mehr etwa rund ca um bis zu so sich seine ihre sein ihr dass".split(" "));
const norm = s => String(s || "").toLowerCase().replace(/[„“"'‚‘’().,;:!?–-]/g, " ").replace(/\s+/g, " ").trim();
const words = s => norm(s).split(" ").filter(w => w.length > 2 && !STOP.has(w));
const nums = s => (String(s || "").match(/\d[\d.,]*/g) || []).map(n => n.replace(/[.,]$/, ""));
const TIME = /\b(aktuell|derzeit|zurzeit|momentan|heute|heutig|bisher|bislang|jüngst|neueste?|zuletzt|amtierend|Rekord\w*|größte\w*|höchste\w*|meiste\w*|längste\w*|amtiert)\b/i;
const out = { E: [], Z: [], D: [], A: [] }, stat = { n: 0, src: 0, rv: 0 };
const seenQ = {}, byAns = {};

for (const t of idx.topics) {
  if (tAt >= 0 && t.file !== args[tAt + 1]) continue;
  const list = JSON.parse(readFileSync(join(DATA, t.file), "utf8"));
  list.forEach((q, i) => {
    stat.n++; if (q.src) stat.src++; if (q.rv) stat.rv++;
    const at = t.file + " #" + (i + 1) + " [" + (q.id || "") + "]", right = q.a[0], txt = q.q;
    /* E: Erklärung bezieht sich nicht auf die Antwort */
    const rn = nums(right), rw = words(right), e = norm(q.e), en = nums(q.e).join(" ");
    const hitN = rn.length && rn.some(n => en.includes(n.replace(/\./g, "")) || norm(q.e).includes(norm(n)));
    const hitW = rw.some(w => e.includes(w.slice(0, Math.max(4, w.length - 2))));
    if (q.e && !hitN && !hitW && !q.eOk) out.E.push(at + "  " + txt + "  →  " + right + "  |  e: " + q.e);
    /* Z: zeitabhängig ohne Stand */
    const all = txt + " " + q.a.join(" ") + " " + (q.e || "");
    const yrs = (all.match(/\b(20[1-9]\d)\b/g) || []).filter(y => +y >= 2015);
    if ((TIME.test(txt + " " + right) || yrs.length) && !/Stand/.test(txt) && !q.zOk) out.Z.push(at + "  " + txt + "  →  " + right);
    /* D: Dubletten */
    const k = norm(txt);
    if (seenQ[k]) out.D.push(at + "  gleiche Frage wie " + seenQ[k]); else seenQ[k] = at;
    const ak = norm(right) + "|" + t.c;
    (byAns[ak] = byAns[ak] || []).push({ at, w: new Set(words(txt)) });
    /* A: Antwort steckt in einer anderen */
    const nr = norm(right);
    q.a.slice(1).forEach(x => { const nx = norm(x); if (nr.length > 3 && nx.length > 3 && (nx.includes(nr) || nr.includes(nx))) out.A.push(at + "  „" + right + "“ ↔ „" + x + "“"); });
  });
}
for (const k in byAns) {
  const l = byAns[k]; if (l.length < 2) continue;
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const a = l[i].w, b = l[j].w, inter = [...a].filter(x => b.has(x)).length, uni = new Set([...a, ...b]).size;
    if (uni && inter / uni >= 0.5) out.D.push(l[j].at + "  ähnlich wie " + l[i].at + " (gleiche Antwort)");
  }
}
const NAMES = { E: "Erklärung passt evtl. nicht zur Antwort", Z: "zeitabhängig ohne „Stand“", D: "Dubletten", A: "Antwort steckt in anderer Antwort" };
let md = "# Prüfraster Fragen\n\n" + stat.n + " Fragen · mit Quelle " + stat.src + " · inhaltlich geprüft (rv) " + stat.rv + "\n";
for (const k of ["E", "Z", "D", "A"]) { md += "\n## " + k + " · " + NAMES[k] + " · " + out[k].length + "\n\n" + out[k].map(x => "- " + x).join("\n") + "\n"; }
console.log(stat.n + " Fragen · Quelle " + stat.src + " · geprüft " + stat.rv + " · E " + out.E.length + " · Z " + out.Z.length + " · D " + out.D.length + " · A " + out.A.length);
if (mdAt >= 0) writeFileSync(args[mdAt + 1], md);
