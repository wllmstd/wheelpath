/* The measurements an admin can record, and which pathway types use each one.
   Add a field here, then use it in criteria.ts. */
import type { Measurements, PathwayType } from './types';

export interface Field {
  key: string;
  label: string;
  types: PathwayType[];
  help?: string;
  unit?: string;
  min?: number;
  max?: number;
  /** choice fields; number fields leave this out */
  options?: [string, string][];
}

const YN: [string, string][] = [['yes', 'Yes'], ['no', 'No']];
const YNNA: [string, string][] = [...YN, ['na', 'Not needed here']];
const ALL: PathwayType[] = ['walkway', 'ramp', 'curb_ramp', 'dropped_sidewalk', 'crossing', 'stairs'];

export const FIELDS: Field[] = [
  { key: 'width_m', label: 'Clear width', unit: 'm', min: 0, max: 30, types: ['walkway', 'ramp', 'stairs'], help: 'Narrowest usable width, between poles, walls and other fixed things.' },
  { key: 'gradient_pct', label: 'Gradient (slope along the path)', unit: '%', min: -60, max: 60, types: ['walkway', 'ramp', 'curb_ramp'], help: 'Rise ÷ length × 100. Positive if it goes up from the first map point to the last.' },
  { key: 'cross_pct', label: 'Cross slope (side to side)', unit: '%', min: 0, max: 40, types: ['walkway', 'dropped_sidewalk'] },
  { key: 'surface', label: 'Surface condition', types: ['walkway', 'ramp', 'curb_ramp', 'dropped_sidewalk', 'crossing', 'stairs'], options: [['smooth', 'Smooth'], ['fair', 'Fair'], ['rough', 'Rough'], ['broken', 'Broken']] },
  { key: 'slip_resistant', label: 'Slip-resistant when wet and dry', types: ['walkway', 'ramp', 'curb_ramp', 'dropped_sidewalk', 'stairs'], options: YN },
  { key: 'level_diff_mm', label: 'Highest lip or level difference', unit: 'mm', min: 0, max: 1000, types: ['walkway', 'dropped_sidewalk'], help: 'For a dropped sidewalk: between it and the road or gutter. Enter 0 if flush.' },
  { key: 'obstructed', label: 'Anything blocking the clear path', types: ['walkway', 'ramp', 'curb_ramp', 'dropped_sidewalk', 'crossing'], options: YN, help: 'Poles, posts, parked vehicles, stalls, plants.' },
  { key: 'obstacle_note', label: 'Obstacles seen', types: ALL, help: 'Describe them. Leave empty if none.' },
  { key: 'headroom_m', label: 'Headroom', unit: 'm', min: 0, max: 30, types: ['walkway'], help: 'Lowest sign, branch or canopy above the path.' },
  { key: 'passing_space', label: 'Passing / turning space at least every 12 m', types: ['walkway'], options: YNNA, help: 'A space at least 1.80 m across. "Not needed" if the whole path is that wide or shorter than 12 m.' },
  { key: 'level_change_ramp', label: 'Ramp or dropped sidewalk at every change in level', types: ['walkway'], options: YNNA },
  { key: 'gratings', label: 'Gratings or drain covers on the path', types: ['walkway', 'curb_ramp', 'dropped_sidewalk'], options: [['none', 'None'], ['yes', 'Yes']] },
  { key: 'grating_gap_mm', label: 'Widest grating gap or hole', unit: 'mm', min: 0, max: 500, types: ['walkway', 'curb_ramp', 'dropped_sidewalk'], help: 'Only if there is a grating or cover.' },
  { key: 'tactile', label: 'Tactile guide or warning blocks', types: ['walkway', 'ramp', 'crossing', 'stairs'], options: YN },
  { key: 'ramp_length_m', label: 'Ramp length', unit: 'm', min: 0, max: 200, types: ['ramp'] },
  { key: 'rise_mm', label: 'Total height climbed', unit: 'mm', min: 0, max: 10000, types: ['ramp'] },
  { key: 'landings', label: 'Level landings, 1.80 m, at top and bottom', types: ['ramp'], options: YN },
  { key: 'mid_landing', label: 'Intermediate landing (ramps over 10.50 m)', types: ['ramp'], options: YNNA },
  { key: 'handrails', label: 'Handrails on both sides at 0.70 m and 0.90 m', types: ['ramp', 'stairs'], options: YN },
  { key: 'edge_protection', label: 'Raised edge at least 100 mm on open sides', types: ['ramp'], options: YNNA },
  { key: 'sidewalk_width_m', label: 'Width of the sidewalk at this curb ramp', unit: 'm', min: 0, max: 30, types: ['curb_ramp'] },
  { key: 'landing_depth_m', label: 'Depth of the level area at the bottom', unit: 'm', min: 0, max: 30, types: ['dropped_sidewalk'] },
  { key: 'dropped_both', label: 'Dropped sidewalk or flush access at both ends', types: ['crossing'], options: YN },
  { key: 'perpendicular', label: 'Goes straight across the road', types: ['crossing'], options: YN },
  { key: 'corner_m', label: 'Distance from the street corner', unit: 'm', min: 0, max: 500, types: ['crossing'] },
  { key: 'wide_road', label: 'Road is over 10 m wide or has 4 or more lanes', types: ['crossing'], options: YN },
  { key: 'median_m', label: 'Depth of the middle refuge island', unit: 'm', min: 0, max: 30, types: ['crossing'], help: 'Enter 0 if there is none. Only for wide roads.' },
  { key: 'riser_mm', label: 'Highest step (riser)', unit: 'mm', min: 0, max: 1000, types: ['stairs'] },
  { key: 'tread_mm', label: 'Shallowest step (tread)', unit: 'mm', min: 0, max: 2000, types: ['stairs'] },
  { key: 'alternative', label: 'Ramp or lift next to the stairs', types: ['stairs'], options: YN },
];

export const fieldsFor = (t: PathwayType) => FIELDS.filter((f) => f.types.includes(t));

/** keeps only known fields for the type, with values in range */
export function cleanMeasurements(t: PathwayType, raw: unknown): Measurements {
  const out: Measurements = {}, src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  for (const f of fieldsFor(t)) {
    const v = src[f.key];
    if (v === undefined || v === null || v === '') continue;
    if (f.options) { if (f.options.some(([k]) => k === v)) out[f.key] = v as string; }
    else if (f.unit) { const n = Number(v); if (Number.isFinite(n) && n >= f.min! && n <= f.max!) out[f.key] = Math.round(n * 100) / 100; }
    else { const s = String(v).trim().slice(0, 300); if (s) out[f.key] = s; }
  }
  return out;
}
