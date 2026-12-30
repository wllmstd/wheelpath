'use client';
/* Score, failed criteria, explanations and recommendations for one pathway. */
import { useState } from 'react';
import { STATUS_LABEL } from '@/lib/bp344/assess';
import type { Assessment, CriterionResult } from '@/lib/bp344/types';

const TONE = { compliant: 'accessible', partial: 'partial', noncompliant: 'not', insufficient: 'unknown' } as const;

export default function AssessmentView({ a, defaultOpen = false }: { a: Assessment; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const fails = a.results.filter((r) => r.result === 'fail'), unknown = a.results.filter((r) => r.result === 'unknown'), passes = a.results.filter((r) => r.result === 'pass');
  const row = (r: CriterionResult) => (
    <li key={r.id} className={'crit crit-' + r.result}>
      <span className="ans-ic" aria-hidden="true">{r.result === 'pass' ? '✓' : r.result === 'fail' ? '✕' : '?'}</span>
      <span className="grow"><b>{r.label}</b><small>{r.explanation} ({r.section})</small>{r.recommendation && <small className="fix">Fix: {r.recommendation}</small>}</span>
    </li>
  );
  return (
    <div className={'bld bld-' + TONE[a.status]}>
      <div className="row gap">
        <span className="score" aria-label={a.score == null ? 'No score yet' : `Accessibility score ${a.score} out of 100`}>{a.score ?? '–'}</span>
        <div className="grow"><b>{STATUS_LABEL[a.status]}</b><small>{a.checked} of {a.applicable} criteria checked{fails.length ? ` · ${fails.length} not met` : ''}</small></div>
      </div>
      <button type="button" className="linkbtn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? 'Hide assessment' : 'See assessment'}</button>
      {open && <>
        {fails.length > 0 && <><h4 className="crit-h">Not met</h4><ul className="crits">{fails.map(row)}</ul></>}
        {unknown.length > 0 && <><h4 className="crit-h">Needs data</h4><ul className="crits">{unknown.map(row)}</ul></>}
        {passes.length > 0 && <><h4 className="crit-h">Met</h4><ul className="crits">{passes.map(row)}</ul></>}
        <p className="small">The score covers checked criteria only. Automated guide based on the 2024 Revised IRR of BP 344, not an official certification.</p>
      </>}
    </div>
  );
}
