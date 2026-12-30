'use client';
/* Admin: pedestrian pathway information. Add or edit a record, mark it on the map, type in what was
   measured, and see the BP 344 assessment update as you go. */
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { STATUS_SHORT, STATUS_TAG, assess } from '@/lib/bp344/assess';
import { cleanMeasurements, fieldsFor } from '@/lib/bp344/fields';
import { PATHWAY_TYPES, type Measurements, type PathwayRecord, type PathwayType, type Status } from '@/lib/bp344/types';
import type { LngLat } from '@/lib/engine/types';
import { agoText } from '@/lib/reports';
import AssessmentView from '../AssessmentView';
import { Icon } from '../ui';

const LineMap = dynamic(() => import('./LineMap'), { ssr: false, loading: () => <div className="minimap" /> });
type Filter = Status | 'all';
const NEW = 'new';

export default function PathwaysAdmin({ header }: { header: ReactNode }) {
  const [rows, setRows] = useState<PathwayRecord[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [wide, setWide] = useState(false);
  useEffect(() => { const mq = window.matchMedia('(min-width: 900px)'); const f = () => setWide(mq.matches); f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, []);
  const say = useCallback((t: string) => { setToast(t); window.setTimeout(() => setToast((c) => (c === t ? null : c)), 3500); }, []);

  const load = useCallback(async () => {
    setErr(null);
    try {
      const r = await fetch('/api/admin/pathways', { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Pathways did not load.');
      setRows(j.pathways);
    } catch (e) { setErr((e as Error).message + ' If this keeps happening, the pathways table may be missing in the database.'); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const items = useMemo(() => (rows || []).map((r) => ({ r, a: assess(r.type, r.data) })), [rows]);
  const counts = useMemo(() => { const c: Record<Filter, number> = { all: items.length, compliant: 0, partial: 0, noncompliant: 0, insufficient: 0 }; for (const i of items) c[i.a.status]++; return c; }, [items]);
  const list = useMemo(() => { const t = q.trim().toLowerCase(); return items.filter((i) => (filter === 'all' || i.a.status === filter) && (!t || i.r.name.toLowerCase().includes(t) || PATHWAY_TYPES[i.r.type].label.toLowerCase().includes(t))); }, [items, filter, q]);
  const open = rows?.find((r) => r.id === openId) || null;
  const showForm = openId === NEW || !!open;

  return (
    <div className={'admin' + (wide ? ' wide' : '') + (!wide && showForm ? ' detail-open' : '')}>
      {header}
      <main className="admin-main">
        <section className="admin-list" aria-label="Pathways">
          <div className="admin-head">
            <h1>Pathway information</h1>
            <p className="lead">Record measurements from a site survey. Each one is checked against BP 344. Leave anything you did not measure empty.</p>
          </div>
          <div className="stat-row" role="tablist" aria-label="Filter pathways">
            {([['all', 'All'], ['compliant', 'Meets'], ['partial', 'Partly'], ['noncompliant', 'Fails'], ['insufficient', 'No data']] as [Filter, string][]).map(([f, l]) => (
              <button key={f} role="tab" aria-selected={filter === f} className={'stat' + (filter === f ? ' on' : '')} onClick={() => { setFilter(f); setOpenId(null); }}><b>{counts[f]}</b><span>{l}</span></button>))}
          </div>
          <div className="admin-tools">
            <label className="admin-search"><Icon name="search" size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search pathways" aria-label="Search pathways" /></label>
            <button className="btn sm" onClick={() => setOpenId(NEW)}><Icon name="plus" size={18} /> Add</button>
          </div>
          {err && <div className="form-err" role="alert">{err} <button className="linkbtn" onClick={load}>Try again</button></div>}
          {!rows && !err && <div className="spin center-spin" aria-label="Loading pathways" />}
          {rows && <ul className="list admin-items">
            {list.map(({ r, a }) => (
              <li key={r.id}><button className={openId === r.id ? 'on' : ''} aria-current={openId === r.id ? 'true' : undefined} onClick={() => setOpenId(r.id)}>
                <span className="hz-ic bld-ic path-ic">{a.score ?? '–'}</span>
                <span className="grow"><b>{r.name}</b><small>{PATHWAY_TYPES[r.type].label} · {r.surveyed_on ? `surveyed ${r.surveyed_on}` : `updated ${agoText(r.updated_at)}`}</small>
                  <span className="row gap wrap tags"><span className={'tag t-' + STATUS_TAG[a.status]}><i />{STATUS_SHORT[a.status]}</span></span></span>
              </button></li>))}
            {!list.length && <li className="empty-state"><Icon name="map" size={34} /><b>{rows.length ? 'No pathways here' : 'No pathways yet'}</b><span className="small">{rows.length ? 'Try another filter or search.' : 'Add one, or load the starting list with supabase/pathways.sql.'}</span></li>}
          </ul>}
        </section>

        {showForm ? <Form key={openId} record={open} wide={wide} onBack={() => setOpenId(null)} onError={say}
          onSaved={(p) => { setRows((l) => [...(l || []).filter((x) => x.id !== p.id), p].sort((a, b) => a.name.localeCompare(b.name))); setOpenId(p.id); say('Saved. Users see it on the map.'); }}
          onDeleted={(id) => { setRows((l) => (l || []).filter((x) => x.id !== id)); setOpenId(null); say('Pathway deleted.'); }} />
          : wide && <section className="admin-detail empty"><Icon name="map" size={40} /><p className="small">Choose a pathway, or press Add.</p></section>}
      </main>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function Form({ record, wide, onBack, onSaved, onDeleted, onError }: { record: PathwayRecord | null; wide: boolean; onBack: () => void; onSaved: (p: PathwayRecord) => void; onDeleted: (id: string) => void; onError: (m: string) => void }) {
  const [name, setName] = useState(record?.name || '');
  const [type, setType] = useState<PathwayType>(record?.type || 'walkway');
  const [line, setLine] = useState<LngLat[]>(record?.line || []);
  /* typed text is kept as is, and turned into numbers only for the check and on save */
  const [data, setData] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(record?.data || {}).map(([k, v]) => [k, String(v)])));
  const [notes, setNotes] = useState(record?.notes || '');
  const [day, setDay] = useState(record?.surveyed_on || '');
  const [by, setBy] = useState(record?.surveyed_by || '');
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const clean: Measurements = cleanMeasurements(type, data);
  const a = assess(type, clean);
  const set = (k: string, v: string) => setData((d) => ({ ...d, [k]: v }));
  const single = PATHWAY_TYPES[type].point;

  async function save() {
    setBusy(true); setErr(null);
    try {
      const r = await fetch('/api/admin/pathways' + (record ? '/' + record.id : ''), { method: record ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, type, line, data: clean, notes, surveyed_on: day, surveyed_by: by }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'The pathway was not saved. Try again.');
      onSaved(j.pathway);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true);
    try {
      const r = await fetch('/api/admin/pathways/' + record!.id, { method: 'DELETE' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'That did not work. Try again.');
      onDeleted(record!.id);
    } catch (e) { onError((e as Error).message); setBusy(false); }
  }

  return (
    <section className="admin-detail" aria-label="Pathway details">
      <div className="detail-head">
        {!wide && <button className="icon-btn" aria-label="Back to the list" onClick={onBack}><Icon name="back" /></button>}
        <div className="grow"><h2>{name || 'New pathway'}</h2><p className="small">{record ? `Last saved ${agoText(record.updated_at)}${record.updated_by ? ' by ' + record.updated_by : ''}` : 'Not saved yet'}</p></div>
        <span className={'tag t-' + STATUS_TAG[a.status]}><i />{STATUS_SHORT[a.status]}</span>
      </div>
      <form className="detail-body" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="media">
          <div className="map-wrap">
            <LineMap line={line} onAdd={(p) => setLine((l) => (single && l.length >= 1 && type !== 'ramp' && type !== 'stairs' ? [p] : [...l, p]))} />
            <p className="small">{single ? 'Tap the spot on the map.' : 'Tap along the path to draw it, point by point.'} {line.length} point{line.length === 1 ? '' : 's'}.</p>
            <div className="row gap"><button type="button" className="btn line sm" disabled={!line.length} onClick={() => setLine((l) => l.slice(0, -1))}>Undo point</button><button type="button" className="btn line sm" disabled={!line.length} onClick={() => setLine([])}>Clear</button></div>
          </div>
          <div className="bld-summary"><AssessmentView a={a} /></div>
        </div>

        <div className="form">
          <label className="field"><span>Name or location</span><input className="input" maxLength={120} required value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: A. Pablo St, school side" /></label>
          <label className="field"><span>Pathway type</span><select className="input" value={type} onChange={(e) => setType(e.target.value as PathwayType)}>{(Object.keys(PATHWAY_TYPES) as PathwayType[]).map((t) => <option key={t} value={t}>{PATHWAY_TYPES[t].label}</option>)}</select></label>
          <div className="check-list">{fieldsFor(type).map((f) => (
            <label key={f.key} className="check-row">
              <span className="grow"><b>{f.label}</b>{f.help && <small>{f.help}</small>}</span>
              {f.options
                ? <select className="input m-input" value={data[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)}><option value="">Not recorded</option>{f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                : f.unit
                  ? <span className="m-num"><input className="input m-input" type="number" step="any" min={f.min} max={f.max} inputMode={f.min! < 0 ? 'text' : 'decimal'} value={data[f.key] ?? ''} placeholder="Not recorded" onChange={(e) => set(f.key, e.target.value)} /><em>{f.unit}</em></span>
                  : <input className="input m-input" maxLength={300} value={data[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />}
            </label>))}
          </div>
          <div className="row gap wrap">
            <label className="field grow"><span>Survey date</span><input className="input" type="date" value={day} onChange={(e) => setDay(e.target.value)} /></label>
            <label className="field grow"><span>Surveyed by</span><input className="input" maxLength={120} value={by} onChange={(e) => setBy(e.target.value)} /></label>
          </div>
          <label className="field"><span>Notes (shown to users)</span><textarea className="input" rows={3} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
          {err && <div className="form-err" role="alert">{err}</div>}
          <div className="detail-actions">
            <button className="btn" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save pathway'}</button>
            <span className="grow" />
            {record && <button type="button" className="btn line sm danger-text" onClick={() => setConfirmDel(true)}><Icon name="trash" size={16} /> Delete</button>}
          </div>
        </div>
      </form>
      {confirmDel && <div className="modal-backdrop" onClick={() => setConfirmDel(false)}>
        <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="del-path" onClick={(e) => e.stopPropagation()}>
          <span className="v-ic c-not big-ic"><Icon name="trash" size={28} /></span>
          <h2 id="del-path">Delete this pathway?</h2>
          <p>“{record?.name}” and its measurements will be removed for good.</p>
          <div className="row gap full"><button className="btn line grow" autoFocus onClick={() => setConfirmDel(false)}>Cancel</button><button className="btn danger grow" disabled={busy} onClick={remove}>Delete</button></div>
        </div>
      </div>}
    </section>
  );
}
