/* BP 344 criteria, 2024 Revised Implementing Rules and Regulations, as published by the NCDA:
   https://ncda.gov.ph/revised-2024-rules-and-regulations-implementing-batas-pambansa-344/
   The section labels (A.1, B.3 ...) follow that page. The team should confirm every figure against the
   Official Gazette PDF before the results are relied on.

   To update a rule: change its limit or text here and raise RULES_VERSION. Nothing else needs to change. */
import type { Measurements, PathwayType } from './types';

export const RULES_VERSION = '2024-IRR.1';
export const SOURCE_URL = 'https://ncda.gov.ph/revised-2024-rules-and-regulations-implementing-batas-pambansa-344/';

export const LIMITS = {
  walkwayWidth: 1.5, walkwayGradient: 5 /* 1:20 */, crossSlope: 1 /* 1:100 */, walkwayLip: 6, headroom: 2.2,
  gratingGap: 13,
  rampWidth: 1.2, rampGradient: 5, rampGradientShort: 6.67 /* 1:15 */, rampShortLength: 10.5, rampShortRise: 700, handrailRise: 170,
  curbRampGradient: 6.67, curbRampSidewalk: 3.3,
  droppedLip: 19, droppedLanding: 1.5,
  cornerDistance: 2, median: 1.5,
  riser: 150, tread: 300, stairWidth: 1.5,
} as const;

export interface Criterion {
  id: string;
  types: PathwayType[];
  label: string;
  section: string;
  key?: boolean;
  requirement: string;
  recommendation: string;
  /** false = does not apply to this record (left out of the score) */
  applies?: (d: Measurements) => boolean;
  /** true = meets it, false = does not, null = not enough data. `note` overrides the recorded value text. */
  test: (d: Measurements) => boolean | null | { ok: boolean; note: string };
  /** measurement shown in the explanation */
  field: string;
}

const num = (d: Measurements, k: string) => (typeof d[k] === 'number' ? (d[k] as number) : null);
const atLeast = (k: string, min: number) => (d: Measurements) => { const v = num(d, k); return v == null ? null : v >= min; };
const atMost = (k: string, max: number) => (d: Measurements) => { const v = num(d, k); return v == null ? null : Math.abs(v) <= max; };
/** choice field: passes on `good`; "na" also passes */
const is = (k: string, ...good: string[]) => (d: Measurements) => (d[k] === undefined ? null : good.includes(d[k] as string));
const firm = (d: Measurements) => (d.surface === undefined ? null : d.surface === 'smooth' || d.surface === 'fair');

export const CRITERIA: Criterion[] = [
  /* shared */
  { id: 'surface', types: ['walkway', 'ramp', 'curb_ramp', 'dropped_sidewalk', 'crossing', 'stairs'], field: 'surface', key: true, label: 'Stable, even surface', section: 'A.2 Floors and surfaces', requirement: 'The surface must be level and stable (recorded as smooth or fair).', recommendation: 'Repair cracks and holes and resurface loose or uneven parts.', test: firm },
  { id: 'slip', types: ['walkway', 'ramp', 'curb_ramp', 'dropped_sidewalk', 'stairs'], field: 'slip_resistant', label: 'Slip resistance', section: 'A.2 Floors and surfaces', requirement: 'Slip-resistant when wet and dry.', recommendation: 'Use a slip-resistant finish.', test: is('slip_resistant', 'yes') },
  { id: 'clear', types: ['walkway', 'ramp', 'curb_ramp', 'dropped_sidewalk', 'crossing'], field: 'obstructed', key: true, label: 'Clear of obstructions', section: 'B.3 Walkways and pathways', requirement: 'Street furniture, poles and other barriers must stay out of the path.', recommendation: 'Move the obstruction out of the clear path or widen the path around it.', test: is('obstructed', 'no') },
  { id: 'grating', types: ['walkway', 'curb_ramp', 'dropped_sidewalk'], field: 'grating_gap_mm', key: true, label: 'Grating and cover gaps', section: 'A.3–A.4 Covers and gratings', requirement: `Gaps and holes no wider than ${LIMITS.gratingGap} mm.`, recommendation: 'Replace with a flush, fine-mesh grating set across the direction of travel.', applies: (d) => d.gratings !== 'none', test: (d) => { const v = num(d, 'grating_gap_mm'); return v == null ? null : v <= LIMITS.gratingGap; } },

  /* walkways */
  { id: 'w-width', types: ['walkway'], field: 'width_m', key: true, label: 'Walkway width', section: 'B.3 Walkways and pathways', requirement: `At least ${LIMITS.walkwayWidth.toFixed(2)} m clear (1.80 m where two wheelchairs must pass).`, recommendation: `Widen the clear path to at least ${LIMITS.walkwayWidth.toFixed(2)} m.`, test: atLeast('width_m', LIMITS.walkwayWidth) },
  { id: 'w-gradient', types: ['walkway'], field: 'gradient_pct', key: true, label: 'Walkway gradient', section: 'B.3 Walkways and pathways', requirement: 'No steeper than 1:20 (5%) wherever possible.', recommendation: 'Regrade to 1:20 or gentler, or provide a compliant ramp.', test: atMost('gradient_pct', LIMITS.walkwayGradient) },
  { id: 'w-cross', types: ['walkway'], field: 'cross_pct', label: 'Cross slope', section: 'B.3 Walkways and pathways', requirement: 'No more than 1:100 (1%).', recommendation: 'Re-level the path so it does not tilt sideways.', test: atMost('cross_pct', LIMITS.crossSlope) },
  { id: 'w-lip', types: ['walkway'], field: 'level_diff_mm', key: true, label: 'Surface edges', section: 'B.3 Walkways and pathways', requirement: `No lip higher than ${LIMITS.walkwayLip} mm.`, recommendation: 'Grind down or fill raised edges.', test: atMost('level_diff_mm', LIMITS.walkwayLip) },
  { id: 'w-level', types: ['walkway'], field: 'level_change_ramp', key: true, label: 'Ramps at changes in level', section: 'A.1 Ramps', requirement: 'Every change in level needs a ramp, curb ramp, dropped sidewalk or lift.', recommendation: 'Add a ramp or dropped sidewalk at the step.', test: is('level_change_ramp', 'yes', 'na') },
  { id: 'w-head', types: ['walkway'], field: 'headroom_m', label: 'Headroom', section: 'B.3 Walkways and pathways', requirement: `At least ${LIMITS.headroom} m.`, recommendation: 'Trim or raise anything hanging over the path.', test: atLeast('headroom_m', LIMITS.headroom) },
  { id: 'w-pass', types: ['walkway'], field: 'passing_space', label: 'Passing and turning spaces', section: 'B.3 Walkways and pathways', requirement: 'Spaces of at least 1.80 m no more than 12 m apart.', recommendation: 'Add a widened passing space every 12 m.', test: is('passing_space', 'yes', 'na') },
  { id: 'w-tactile', types: ['walkway'], field: 'tactile', label: 'Tactile guide blocks', section: 'B.3 and A.7 Tactile surfaces', requirement: 'Directional tactile blocks on unobstructed walkways.', recommendation: 'Install directional and warning tactile blocks.', test: is('tactile', 'yes') },

  /* ramps */
  { id: 'r-width', types: ['ramp'], field: 'width_m', key: true, label: 'Ramp width', section: 'A.1 Ramps', requirement: `At least ${LIMITS.rampWidth.toFixed(2)} m clear.`, recommendation: 'Widen the ramp.', test: atLeast('width_m', LIMITS.rampWidth) },
  { id: 'r-gradient', types: ['ramp'], field: 'gradient_pct', key: true, label: 'Ramp gradient', section: 'A.1 Ramps (Table A.1.1)', requirement: 'No steeper than 1:20 (5%). Up to 1:15 (6.67%) only as a special case: at most 10.50 m long and 700 mm high.', recommendation: 'Lengthen the ramp so it is 1:20 or gentler.', test: (d) => {
    const g = num(d, 'gradient_pct'); if (g == null) return null;
    const a = Math.abs(g); if (a <= LIMITS.rampGradient) return true;
    const len = num(d, 'ramp_length_m'), rise = num(d, 'rise_mm');
    if (a > LIMITS.rampGradientShort) return false;
    if ((len != null && len > LIMITS.rampShortLength) || (rise != null && rise > LIMITS.rampShortRise)) return false;
    if (len == null || rise == null) return null;
    return { ok: true, note: `${a}% is accepted only as a short special-case ramp (${len} m long, ${rise} mm high)` };
  } },
  { id: 'r-landing', types: ['ramp'], field: 'landings', key: true, label: 'Top and bottom landings', section: 'A.1 Ramps', requirement: 'Level areas of at least 1.80 m at the top and bottom.', recommendation: 'Provide level landings at both ends.', test: is('landings', 'yes') },
  { id: 'r-mid', types: ['ramp'], field: 'mid_landing', label: 'Intermediate landing', section: 'A.1 Ramps', requirement: 'Needed on ramps longer than 10.50 m.', recommendation: 'Add a 1.80 m level landing partway up.', applies: (d) => (num(d, 'ramp_length_m') ?? Infinity) > LIMITS.rampShortLength, test: (d) => (num(d, 'ramp_length_m') == null || d.mid_landing === undefined ? null : d.mid_landing === 'yes') },
  { id: 'r-rails', types: ['ramp'], field: 'handrails', label: 'Handrails', section: 'A.5 Handrails', requirement: `Handrails at 0.70 m and 0.90 m on ramps climbing more than ${LIMITS.handrailRise} mm.`, recommendation: 'Install continuous handrails on both sides.', applies: (d) => (num(d, 'rise_mm') ?? Infinity) > LIMITS.handrailRise, test: (d) => (d.handrails === 'yes' ? true : num(d, 'rise_mm') == null || d.handrails === undefined ? null : false) },
  { id: 'r-edge', types: ['ramp'], field: 'edge_protection', label: 'Edge protection', section: 'A.1 Ramps', requirement: 'Raised edges of at least 100 mm.', recommendation: 'Add a raised kerb along open sides.', test: is('edge_protection', 'yes', 'na') },
  { id: 'r-tactile', types: ['ramp'], field: 'tactile', label: 'Tactile warning', section: 'A.1 and A.7', requirement: 'Warning blocks 600 mm deep, 300 mm before the top and bottom.', recommendation: 'Add tactile warning strips at the head and foot.', test: is('tactile', 'yes') },

  /* curb ramps */
  { id: 'c-gradient', types: ['curb_ramp'], field: 'gradient_pct', key: true, label: 'Curb ramp gradient', section: 'B.2 Curb ramps', requirement: 'No steeper than 1:15 (6.67%).', recommendation: 'Rebuild the curb ramp at 1:15 or gentler.', test: atMost('gradient_pct', LIMITS.curbRampGradient) },
  { id: 'c-sidewalk', types: ['curb_ramp'], field: 'sidewalk_width_m', label: 'Sidewalk wide enough for a curb ramp', section: 'B.2 Curb ramps', requirement: `Curb ramps only where the sidewalk is wider than ${LIMITS.curbRampSidewalk} m; otherwise use a dropped sidewalk.`, recommendation: 'Replace the curb ramp with a dropped sidewalk.', test: (d) => { const v = num(d, 'sidewalk_width_m'); return v == null ? null : v > LIMITS.curbRampSidewalk; } },

  /* dropped sidewalks */
  { id: 'd-lip', types: ['dropped_sidewalk'], field: 'level_diff_mm', key: true, label: 'Step to the road', section: 'B.1 Dropped sidewalks', requirement: `No more than ${LIMITS.droppedLip} mm above the road or gutter.`, recommendation: 'Lower the edge until it is nearly flush with the road.', test: atMost('level_diff_mm', LIMITS.droppedLip) },
  { id: 'd-cross', types: ['dropped_sidewalk'], field: 'cross_pct', label: 'Cross slope', section: 'B.1 Dropped sidewalks', requirement: 'No more than 1:100 (1%).', recommendation: 'Re-level the dropped section.', test: atMost('cross_pct', LIMITS.crossSlope) },
  { id: 'd-depth', types: ['dropped_sidewalk'], field: 'landing_depth_m', key: true, label: 'Level area at the bottom', section: 'B.1 Dropped sidewalks', requirement: `At least ${LIMITS.droppedLanding.toFixed(2)} m deep.`, recommendation: 'Deepen the level area so a wheelchair can wait and turn.', test: atLeast('landing_depth_m', LIMITS.droppedLanding) },

  /* crossings */
  { id: 'x-access', types: ['crossing'], field: 'dropped_both', key: true, label: 'Step-free at both ends', section: 'B.1 Dropped sidewalks', requirement: 'Dropped sidewalks are required at pedestrian crossings.', recommendation: 'Add dropped sidewalks at both ends.', test: is('dropped_both', 'yes') },
  { id: 'x-straight', types: ['crossing'], field: 'perpendicular', label: 'Straight across', section: 'B.5 Pedestrian crossings', requirement: 'As close to a right angle to the road as possible.', recommendation: 'Realign the crossing to go straight across.', test: is('perpendicular', 'yes') },
  { id: 'x-corner', types: ['crossing'], field: 'corner_m', label: 'Away from the corner', section: 'B.5 Pedestrian crossings', requirement: `At least ${LIMITS.cornerDistance} m from the street corner.`, recommendation: 'Move the crossing farther from the corner.', test: atLeast('corner_m', LIMITS.cornerDistance) },
  { id: 'x-median', types: ['crossing'], field: 'median_m', key: true, label: 'Refuge island on wide roads', section: 'B.5 Pedestrian crossings', requirement: `A refuge at least ${LIMITS.median} m deep on roads over 10 m or four lanes.`, recommendation: 'Add a refuge island in the middle of the road.', applies: (d) => d.wide_road !== 'no', test: (d) => { const v = num(d, 'median_m'); return d.wide_road === undefined || v == null ? null : v >= LIMITS.median; } },
  { id: 'x-tactile', types: ['crossing'], field: 'tactile', label: 'Tactile guide strips', section: 'B.5 and A.7', requirement: 'Directional tactile strips near the crossing.', recommendation: 'Add directional tactile strips leading to the crossing.', test: is('tactile', 'yes') },

  /* stairs */
  { id: 's-alt', types: ['stairs'], field: 'alternative', key: true, label: 'Step-free alternative', section: 'A.10 Stairs', requirement: 'Stairs on an accessible route need a ramp, lift or escalator beside them.', recommendation: 'Provide a compliant ramp or lift.', test: is('alternative', 'yes') },
  { id: 's-riser', types: ['stairs'], field: 'riser_mm', label: 'Step height', section: 'A.10 Stairs', requirement: `Risers no higher than ${LIMITS.riser} mm.`, recommendation: 'Rebuild with lower steps.', test: atMost('riser_mm', LIMITS.riser) },
  { id: 's-tread', types: ['stairs'], field: 'tread_mm', label: 'Step depth', section: 'A.10 Stairs', requirement: `Treads at least ${LIMITS.tread} mm.`, recommendation: 'Rebuild with deeper steps.', test: atLeast('tread_mm', LIMITS.tread) },
  { id: 's-width', types: ['stairs'], field: 'width_m', label: 'Stair width', section: 'A.10 Stairs', requirement: `At least ${LIMITS.stairWidth.toFixed(2)} m clear.`, recommendation: 'Widen the stairs.', test: atLeast('width_m', LIMITS.stairWidth) },
  { id: 's-rails', types: ['stairs'], field: 'handrails', label: 'Handrails', section: 'A.5 Handrails', requirement: 'Handrails on both sides of stairs.', recommendation: 'Install handrails on both sides.', test: is('handrails', 'yes') },
  { id: 's-tactile', types: ['stairs'], field: 'tactile', label: 'Tactile warning', section: 'A.10 and A.7', requirement: 'Warning blocks 300 mm before the top, bottom and landings.', recommendation: 'Add tactile warning blocks.', test: is('tactile', 'yes') },
];
