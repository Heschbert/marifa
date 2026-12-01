// Prüft, dass kein Knopf-Handler (H.name = …) in zwei Dateien definiert wird. Sonst überschreibt die später
// geladene Datei die frühere still, und Knöpfe tun plötzlich etwas anderes (so geschehen mit „lnext“ in 3.28).
// Absichtliche Umhüllungen (conf.js ruft den alten Handler weiter auf) stehen in ALLOW.
// Aufruf: node tools/check-handlers.mjs
import { readdirSync, readFileSync } from "fs";
const dir = new URL("../js/", import.meta.url).pathname, ALLOW = new Set(["next", "pick"]);
const seen = {};
for (const f of readdirSync(dir).filter(f => f.endsWith(".js")))
  for (const m of readFileSync(dir + f, "utf8").matchAll(/\bH\.([A-Za-z0-9_]+) = /g)) (seen[m[1]] = seen[m[1]] || new Set()).add(f);
const bad = Object.entries(seen).filter(([n, fs]) => fs.size > 1 && !ALLOW.has(n));
bad.forEach(([n, fs]) => console.log("Doppelter Handler H." + n + ": " + [...fs].join(", ")));
console.log(bad.length ? bad.length + " Konflikte." : "Keine doppelten Handler.");
process.exit(bad.length ? 1 : 0);
