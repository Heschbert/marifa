#!/usr/bin/env node
/* Wendet das Ergebnis einer inhaltlichen Prüfung auf die Fragen an.
   Aufruf: node tools/review-apply.mjs pruefung.json
   pruefung.json: { "date": "JJJJ-MM-TT", "items": { "<id>": { "d": 1-3, "p": 1-3, "set": { Feld: Wert, … }, "del": true } } }
   - Jede aufgeführte ID gilt als geprüft und bekommt "rv": date (auch mit leerem Objekt {} = „geprüft, alles in Ordnung“).
   - "d"/"p" setzen Schwierigkeit und Relevanz neu, "set" ersetzt Felder (q, a, w, e, h, src …), "del" entfernt die Frage.
   - Antworten bleiben in der Reihenfolge „richtige zuerst“. Danach immer node tools/check.mjs laufen lassen. */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const DATA = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const patch = JSON.parse(readFileSync(process.argv[2], "utf8")), date = patch.date || new Date().toISOString().slice(0, 10);
const idx = JSON.parse(readFileSync(join(DATA, "index.json"), "utf8"));
const todo = new Set(Object.keys(patch.items)); let changed = 0, removed = 0, ok = 0;
for (const t of idx.topics) {
  const f = join(DATA, t.file), list = JSON.parse(readFileSync(f, "utf8")); let dirty = false;
  const keep = list.filter(q => {
    const p = patch.items[q.id]; if (!p) return true;
    todo.delete(q.id); dirty = true;
    if (p.del) { removed++; return false; }
    if (p.d) q.d = p.d; if (p.p) q.p = p.p;
    if (p.set) { Object.assign(q, p.set); changed++; } else ok++;
    q.rv = date; return true;
  });
  /* Feldreihenfolge wie bisher, nur Datei schreiben, wenn sich etwas tut */
  if (dirty) writeFileSync(f, JSON.stringify(keep, null, 1) + "\n");
}
console.log("geprüft ohne Textänderung " + ok + " · geändert " + changed + " · entfernt " + removed + (todo.size ? " · IDs nicht gefunden: " + [...todo].join(", ") : ""));
