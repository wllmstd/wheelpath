/* Validation of a pathway record sent by the admin dashboard. */
import { haversine } from '@/lib/engine/geo';
import type { LngLat } from '@/lib/engine/types';
import { cleanMeasurements } from './fields';
import { PATHWAY_TYPES, type PathwayRecord, type PathwayType } from './types';

export type PathwayInput = Omit<PathwayRecord, 'id' | 'updated_at' | 'updated_by'>;

export function cleanPathway(raw: unknown, centre: LngLat, maxDist: number): { value: PathwayInput } | { error: string } {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const name = String(b.name ?? '').trim().slice(0, 120);
  if (!name) return { error: 'Give the pathway a name or location.' };
  const type = b.type as PathwayType;
  if (!PATHWAY_TYPES[type]) return { error: 'Choose the pathway type.' };
  const line = (Array.isArray(b.line) ? b.line : []).slice(0, 500)
    .filter((p): p is LngLat => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isFinite(n)))
    .map((p): LngLat => [+p[0].toFixed(7), +p[1].toFixed(7)]);
  if (line.length < (PATHWAY_TYPES[type].point ? 1 : 2)) return { error: PATHWAY_TYPES[type].point ? 'Mark the spot on the map.' : 'Mark at least two points on the map.' };
  if (line.some((p) => haversine(p, centre) > maxDist)) return { error: 'That location is outside the mapped area.' };
  const day = String(b.surveyed_on ?? '').trim();
  if (day && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day)))) return { error: 'Use a valid survey date.' };
  return { value: {
    name, type, line, data: cleanMeasurements(type, b.data),
    notes: String(b.notes ?? '').trim().slice(0, 1000) || null,
    surveyed_on: day || null,
    surveyed_by: String(b.surveyed_by ?? '').trim().slice(0, 120) || null,
  } };
}
