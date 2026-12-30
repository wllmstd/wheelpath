/* Writes supabase/pathways.sql: the pathways table plus a starting inventory of the named streets around
   the school, taken from data/osm-snapshot.json. Only LOCATIONS come from OpenStreetMap. No measurement
   is filled in: every record starts as "Insufficient data" until it is surveyed.
   Run: node scripts/make-pathway-sql.mjs */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const LAT = 14.69198, LNG = 120.96665, RADIUS = Number(process.env.INVENTORY_RADIUS) || 300;
const dist = (p) => Math.hypot((p.lon - LNG) * 111320 * Math.cos((LAT * Math.PI) / 180), (p.lat - LAT) * 110540);
const osm = JSON.parse(readFileSync(new URL('../data/osm-snapshot.json', import.meta.url), 'utf8'));
const HW = /^(primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|footway)$/;
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const uuid = (s) => { const h = createHash('md5').update(s).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20)}`; };

const rows = [], seen = {};
for (const e of osm.elements) {
  const t = e.tags || {};
  if (e.type !== 'way' || !t.name || !HW.test(t.highway || '') || t.access === 'private') continue;
  const line = (e.geometry || []).filter((p) => dist(p) <= RADIUS).map((p) => [+p.lon.toFixed(7), +p.lat.toFixed(7)]);
  if (line.length < 2) continue;
  seen[t.name] = (seen[t.name] || 0) + 1;
  const name = seen[t.name] > 1 ? `${t.name} (part ${seen[t.name]})` : t.name;
  const tags = ['highway', 'sidewalk', 'width', 'surface', 'incline', 'wheelchair', 'lit'].filter((k) => t[k]).map((k) => `${k}=${t[k]}`).join(', ');
  const notes = `Location from OpenStreetMap way ${e.id}. Not yet surveyed. OSM tags (not measurements): ${tags || 'none'}.`;
  rows.push(`  (${q(uuid('osm-way-' + e.id))}, ${q(name)}, 'walkway', ${q(JSON.stringify(line))}, ${q(notes)})`);
}

const table = readFileSync(new URL('../supabase/pathways.table.sql', import.meta.url), 'utf8');
writeFileSync(new URL('../supabase/pathways.sql', import.meta.url), `${table}
-- Starting inventory: ${rows.length} named street stretches within ${RADIUS} m of the school.
-- Locations (c) OpenStreetMap contributors, ODbL. No measurements are included.
insert into public.pathways (id, name, type, line, notes) values
${rows.join(',\n')}
on conflict (id) do nothing;

notify pgrst, 'reload schema';
`);
console.log(`supabase/pathways.sql: ${rows.length} records`);
