/* Building accessibility: a short checklist per place (entrance, ramp, door, elevator, toilet…).
   Admins fill it in the admin dashboard; a few places carry SAMPLE answers until they are surveyed.
   Item wording follows common BP 344 requirements; confirm against the NCDA 2024 Revised IRR checklist. */
import type { Place } from '@/lib/engine/types';

export type Answer = 'yes' | 'partly' | 'no' | 'na';
export type Answers = Partial<Record<ItemId, Answer>>;
export type BuildingVerdict = 'accessible' | 'partial' | 'not' | 'unknown';

export const ITEMS = [
  { id: 'entrance', label: 'Step-free entrance', help: 'Level, or with a ramp. No steps to get in.', key: true },
  { id: 'route', label: 'Clear path from the gate to the entrance', help: 'Smooth, wide enough, no obstacles.', key: true },
  { id: 'door', label: 'Doorway at least 0.80 m wide', help: 'Main entrance door, clear width.', key: true },
  { id: 'ramp', label: 'Ramp no steeper than 1:12, with handrails', help: 'Mark N/A if the entrance is level.', key: false },
  { id: 'elevator', label: 'Elevator, or all services on the ground floor', help: 'Can a wheelchair user reach every service?', key: false },
  { id: 'toilet', label: 'Accessible toilet', help: 'Wide door, grab bars, turning space.', key: false },
  { id: 'parking', label: 'Accessible parking slot near the entrance', help: 'Marked slot, close to the door.', key: false },
  { id: 'counter', label: 'Low counter or help desk', help: 'Reachable from a wheelchair.', key: false },
] as const;
export type ItemId = (typeof ITEMS)[number]['id'];
export const ITEM_IDS = ITEMS.map((i) => i.id) as ItemId[];

export const ANSWER_LABEL: Record<Answer, string> = { yes: 'Yes', partly: 'Partly', no: 'No', na: 'N/A' };
export const VERDICT_LABEL: Record<BuildingVerdict, string> = {
  accessible: 'Accessible building', partial: 'Partly accessible building', not: 'Building not accessible', unknown: 'Building not checked yet',
};
export const VERDICT_SHORT: Record<BuildingVerdict, string> = { accessible: 'Accessible', partial: 'Partly accessible', not: 'Not accessible', unknown: 'Not checked' };
/** tag colours shared with route verdicts */
export const VERDICT_TAG: Record<BuildingVerdict, string> = { accessible: 'accessible', partial: 'partial', not: 'not', unknown: 'limited' };

/** a stored checklist (Supabase table `buildings`, or the local store) */
export interface BuildingRecord {
  place_key: string;
  place_name: string;
  answers: Answers;
  notes: string | null;
  updated_at: string;
  updated_by: string | null;
}
/** what the app shows for one place */
export interface BuildingInfo { answers: Answers; notes: string | null; source: 'survey' | 'sample'; updated_at: string | null }

/** a stable key for a place: its OpenStreetMap id when it has one */
export const placeKey = (p: Pick<Place, 'id' | 'info'>) => p.info.osm || (p.id === 'p1' ? 'focus' : p.id);
export const isPlaceKey = (k: unknown): k is string => typeof k === 'string' && /^(focus|p\d{1,4}|(node|way|relation)\/\d{1,15})$/.test(k);
export const isAnswer = (a: unknown): a is Answer => a === 'yes' || a === 'partly' || a === 'no' || a === 'na';
export function cleanAnswers(x: unknown): Answers {
  const out: Answers = {};
  if (x && typeof x === 'object') for (const id of ITEM_IDS) { const v = (x as Record<string, unknown>)[id]; if (isAnswer(v)) out[id] = v; }
  return out;
}

/** Key items (entrance, path to it, door) decide whether a wheelchair user can get in at all. */
export function verdict(a: Answers): BuildingVerdict {
  const keys = ITEMS.filter((i) => i.key).map((i) => a[i.id]);
  if (keys.some((v) => v === 'no')) return 'not';
  if (keys.some((v) => v === undefined)) return 'unknown';
  const all = ITEM_IDS.map((id) => a[id]).filter((v): v is Answer => v !== undefined);
  return all.every((v) => v === 'yes' || v === 'na') && keys.every((v) => v === 'yes' || v === 'na') ? 'accessible' : 'partial';
}
export const checkedCount = (a: Answers) => ITEM_IDS.filter((id) => a[id] !== undefined).length;

/** SAMPLE answers for a few places, shown until an admin saves a real checklist. Not a survey. */
export const SAMPLE_BUILDINGS: Record<string, { answers: Answers; notes: string }> = {
  focus: { answers: { entrance: 'yes', route: 'yes', door: 'yes', ramp: 'partly', elevator: 'no', toilet: 'partly', parking: 'no', counter: 'yes' }, notes: 'Sample: ramp at the main gate has a handrail on one side only. Upper-floor classrooms are reached by stairs.' },
  'node/12847059966': { answers: { entrance: 'yes', route: 'yes', door: 'yes', ramp: 'yes', elevator: 'yes', toilet: 'yes', parking: 'yes', counter: 'partly' }, notes: 'Sample: the reading desk is high; staff help at the side table.' },
  'node/255060785': { answers: { entrance: 'yes', route: 'partly', door: 'yes', ramp: 'yes', elevator: 'yes', toilet: 'yes', parking: 'yes', counter: 'yes' }, notes: 'Sample: tricycles sometimes park in front of the ramp.' },
  'way/121389262': { answers: { entrance: 'no', route: 'yes', door: 'yes', ramp: 'no', elevator: 'no', toilet: 'no', parking: 'na', counter: 'partly' }, notes: 'Sample: three steps at the main entrance and no ramp.' },
};

/** the checklist shown for a place: a saved survey wins over sample answers */
export function buildingFor(p: Pick<Place, 'id' | 'info'>, saved: Record<string, BuildingRecord>): BuildingInfo | null {
  const k = placeKey(p), r = saved[k];
  if (r) return { answers: r.answers, notes: r.notes, source: 'survey', updated_at: r.updated_at };
  const s = SAMPLE_BUILDINGS[k];
  return s ? { answers: s.answers, notes: s.notes, source: 'sample', updated_at: null } : null;
}
