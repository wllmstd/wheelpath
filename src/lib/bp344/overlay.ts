/* Connects surveyed pathway records to the routing network.
   A street stretch uses surveyed values only when width, gradient and surface were ALL recorded,
   so measured and simulated values are never mixed on one stretch. */
import { makeProjection, segProject } from '@/lib/engine/geo';
import type { GEdge, GNode, LngLat, Network } from '@/lib/engine/types';
import { assess } from './assess';
import type { PathwayRecord } from './types';

const NEAR = 8; // m
const PARALLEL = Math.cos((30 * Math.PI) / 180);

/** +1 / -1 (same or opposite direction) when the street stretch runs along the record's line, else 0 */
function along(net: Network, e: GEdge, pts: [number, number][]): 1 | -1 | 0 {
  const a = net.nodes[e.a], b = net.nodes[e.b], ex = b.x - a.x, ey = b.y - a.y, el = Math.hypot(ex, ey) || 1;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], sx = x1 - x0, sy = y1 - y0, sl = Math.hypot(sx, sy) || 1;
    const dot = (ex * sx + ey * sy) / (el * sl);
    if (Math.abs(dot) >= PARALLEL && segProject(e.mx, e.my, x0, y0, x1, y1).d <= NEAR) return dot >= 0 ? 1 : -1;
  }
  return 0;
}

/** the walkway records that describe a street stretch */
export function recordsAlong<T extends PathwayRecord>(net: Network, records: T[], e: GEdge): T[] {
  const P = makeProjection(net.anchor);
  return records.filter((r) => r.type === 'walkway' && along(net, e, r.line.map((ll) => P.toLocal(ll))) !== 0);
}

export function applyPathways(net: Network, records: PathwayRecord[]): Network {
  const P = makeProjection(net.anchor), xy = (ll: LngLat) => P.toLocal(ll);
  const walks = records.filter((r) => r.type === 'walkway' && r.line.length > 1 && typeof r.data.width_m === 'number' && typeof r.data.gradient_pct === 'number' && r.data.surface)
    .map((r) => ({ r, pts: r.line.map(xy) }));
  const curbs = records.filter((r) => r.type === 'curb_ramp' || r.type === 'dropped_sidewalk').map((r) => {
    const a = assess(r.type, r.data);
    const ok = a.results.filter((x) => x.key).every((x) => x.result === 'pass');
    const steep = a.results.some((x) => x.id === 'c-gradient' && x.result === 'fail');
    return { pts: r.line.map(xy), curb: steep ? ('steep' as const) : ok ? ('ok' as const) : null };
  }).filter((c) => c.curb);
  if (!walks.length && !curbs.length) return net;

  const edges = net.edges.map((e): GEdge => {
    if (e.kind === 'stairs') return e;
    for (const { r, pts } of walks) {
      const dir = along(net, e, pts);
      if (!dir) continue;
      const g = r.data.gradient_pct as number;
      return { ...e, width: r.data.width_m as number, slope: dir * g, surface: r.data.surface as GEdge['surface'], surveyed: true, gap: false, source: 'survey' };
    }
    return e;
  });
  const nodes: Record<string, GNode> = { ...net.nodes };
  for (const c of curbs) {
    let best: GNode | null = null, bd = NEAR;
    for (const n of Object.values(net.nodes)) { const d = Math.hypot(n.x - c.pts[0][0], n.y - c.pts[0][1]); if (n.curb && d < bd) { bd = d; best = n; } }
    if (best) nodes[best.id] = { ...best, curb: c.curb };
  }
  return { ...net, edges, nodes };
}
