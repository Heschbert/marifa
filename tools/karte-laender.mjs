// Ersetzt in data/karte.json nur die Länderflächen durch die feinere Auflösung 1:50 Mio. (world-atlas countries-50m).
// Gleiche Projektion wie tools/karte-bau.mjs (Natural Earth, Breite 1000), Hauptstädte, Flüsse und Gebirge bleiben unverändert.
// Dadurch sind Grenzen beim Hineinzoomen klar, und Kleinstaaten wie Luxemburg, Andorra oder Malta sind enthalten.
// Aufruf:  node tools/karte-laender.mjs <node_modules-Ordner mit world-atlas, topojson-client, d3-geo, i18n-iso-countries>
import { readFileSync, writeFileSync } from "fs";
import { createRequire } from "module";
const [nm] = process.argv.slice(2);
const req = createRequire(nm + "/");
const topo = req("topojson-client"), d3 = req("d3-geo"), iso = req("i18n-iso-countries");
const base = new URL("..", import.meta.url).pathname;
const file = base + "data/karte.json";
const out = JSON.parse(readFileSync(file, "utf8"));

const W = 1000, proj = d3.geoNaturalEarth1().fitWidth(W, { type: "Sphere" });
const r2 = v => Math.round(v * 10) / 10;
const TOL = 0.3;         /* Punkte näher als 0,3 Einheiten (bei Europa-Zoom unter 1 Pixel) fallen weg */
const MIN = 0.5;         /* Inseln kleiner als das entfallen, außer es ist die größte Fläche des Landes */

function ringPts(ring) {
  const pts = []; let last = null;
  for (const c of ring) {
    const p = proj(c); if (!p) continue;
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < TOL) continue;
    pts.push(p); last = p;
  }
  return pts;
}
function bb(pts) { let b = [1e9, 1e9, -1e9, -1e9]; for (const p of pts) b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])]; return b; }
function shape(geom) {
  const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.type === "MultiPolygon" ? geom.coordinates : [];
  const parts = polys.map(poly => poly.map(ringPts).filter(r => r.length > 2)).filter(p => p.length);
  /* Ringe über die Datumsgrenze (Fidschi, Russland): an Sprüngen auftrennen */
  const size = p => { const b = bb(p[0]); return Math.max(b[2] - b[0], b[3] - b[1]); };
  const big = Math.max(...parts.map(size));
  let d = "", b = [1e9, 1e9, -1e9, -1e9];
  /* Box nur über den Hauptteil und nahe Inseln (Frankreich ohne Französisch-Guayana, Norwegen ohne Spitzbergen) */
  if (!parts.length) return { d: "", b: [] };
  const main = parts.find(p => size(p) === big), mb = bb(main[0]), pad = Math.max(mb[2] - mb[0], mb[3] - mb[1]) * 0.25 + 3;
  const near = p => { const q = bb(p[0]); return q[2] > mb[0] - pad && q[0] < mb[2] + pad && q[3] > mb[1] - pad && q[1] < mb[3] + pad; };
  for (const p of parts) {
    if (size(p) < MIN && size(p) < big) continue;
    const isNear = near(p);
    for (const ring of p) {
      let seg = [];
      const flush = () => { if (seg.length > 2) d += "M" + seg.map(q => r2(q[0]) + "," + r2(q[1])).join("L") + "Z"; seg = []; };
      for (let i = 0; i < ring.length; i++) {
        if (seg.length && Math.abs(ring[i][0] - seg[seg.length - 1][0]) > W / 2) flush();
        seg.push(ring[i]);
      }
      flush();
      const rb = bb(ring); if (isNear) b = [Math.min(b[0], rb[0]), Math.min(b[1], rb[1]), Math.max(b[2], rb[2]), Math.max(b[3], rb[3])];
    }
  }
  /* Bei Ländern über die Datumsgrenze die Box auf den Hauptteil begrenzen */
  return { d: d, b: b.map(v => Math.round(v * 10) / 10) };
}

const world = JSON.parse(readFileSync(nm + "/world-atlas/countries-50m.json", "utf8"));
const fc = topo.feature(world, world.objects.countries);
const old = out.c, c = {};
/* Nur Länder, die die App kennt (js/flags.js), plus die bisherigen */
const known = new Set([...readFileSync(base + "js/flags.js", "utf8").matchAll(/"[^"]+": "([A-Z]{2})"/g)].map(m => m[1]).concat(Object.keys(old)));
for (const f of fc.features) {
  const a2 = iso.numericToAlpha2(f.id); if (!a2 || !known.has(a2)) continue;
  const s = shape(f.geometry); if (!s.d) continue;
  /* Box der alten Daten behalten, wenn sie enger ist (Länder über die Datumsgrenze) */
  if (old[a2] && (s.b[2] - s.b[0]) > W / 2) s.b = old[a2].b;
  c[a2] = s;
}
const geoms = world.objects.countries.geometries, nb = topo.neighbors(geoms);
geoms.forEach((g, i) => { const a2 = iso.numericToAlpha2(g.id); if (!a2 || !c[a2]) return;
  c[a2].nb = [...new Set(nb[i].map(j => iso.numericToAlpha2(geoms[j].id)).filter(x => x && x !== a2 && c[x]))]; });
out.c = c;
out.src = "Natural Earth (gemeinfrei), Länder 1:50 Mio. über world-atlas (ISC)";
writeFileSync(file, JSON.stringify(out));
console.log(Object.keys(c).length, "Länder,", Math.round(JSON.stringify(out).length / 1024), "KB");
