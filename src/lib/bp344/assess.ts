/* Rule-based assessment: runs the criteria for the pathway's type against what was recorded.
   Missing data is never treated as a pass. */
import { CRITERIA, type Criterion } from './criteria';
import { FIELDS } from './fields';
import type { Assessment, CriterionResult, Measurements, PathwayType, Status } from './types';

export const STATUS_LABEL: Record<Status, string> = { compliant: 'Meets BP 344', partial: 'Partly meets BP 344', noncompliant: 'Does not meet BP 344', insufficient: 'Insufficient data' };
export const STATUS_SHORT: Record<Status, string> = { compliant: 'Compliant', partial: 'Partly compliant', noncompliant: 'Non-compliant', insufficient: 'Insufficient data' };
export const STATUS_TAG: Record<Status, string> = { compliant: 'accessible', partial: 'partial', noncompliant: 'not', insufficient: 'limited' };

function recorded(c: Criterion, d: Measurements): string {
  const v = d[c.field];
  if (v === undefined) return 'Not recorded';
  const f = FIELDS.find((x) => x.key === c.field);
  if (f?.options) return 'Recorded: ' + (f.options.find(([k]) => k === v)?.[1] ?? v);
  return `Recorded: ${v} ${f?.unit ?? ''}`.trim();
}

export function assess(type: PathwayType, data: Measurements): Assessment {
  const results: CriterionResult[] = CRITERIA.filter((c) => c.types.includes(type) && (c.applies?.(data) ?? true)).map((c) => {
    const t = c.test(data);
    const result = t === null ? 'unknown' : (typeof t === 'object' ? t.ok : t) ? 'pass' : 'fail';
    const said = typeof t === 'object' && t ? t.note : t === null && data[c.field] !== undefined ? recorded(c, data) + ', more measurements are needed' : recorded(c, data);
    return { id: c.id, label: c.label, section: c.section, key: !!c.key, result, explanation: `${said}. Required: ${c.requirement}`, recommendation: result === 'fail' ? c.recommendation : null };
  });
  const checked = results.filter((r) => r.result !== 'unknown'), fails = checked.filter((r) => r.result === 'fail');
  const w = (r: CriterionResult) => (r.key ? 2 : 1), sum = (l: CriterionResult[]) => l.reduce((n, r) => n + w(r), 0);
  const status: Status = fails.some((r) => r.key) ? 'noncompliant' : fails.length ? 'partial' : checked.length < results.length || !results.length ? 'insufficient' : 'compliant';
  return { status, score: checked.length ? Math.round((100 * sum(checked.filter((r) => r.result === 'pass'))) / sum(checked)) : null, checked: checked.length, applicable: results.length, results };
}
