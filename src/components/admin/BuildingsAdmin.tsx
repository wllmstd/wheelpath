'use client';
/* Admin: building accessibility checklists. Pick a place, mark each item Yes / Partly / No / N/A, save.
   Saved checklists replace the sample answers that a few places show. */
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ANSWER_LABEL, ITEMS, SAMPLE_BUILDINGS, VERDICT_LABEL, VERDICT_SHORT, VERDICT_TAG, buildingFor, checkedCount, placeKey, verdict, type Answer, type Answers, type BuildingRecord } from '@/lib/buildings';
import { CATS } from '@/lib/engine/rules';
import type { Place } from '@/lib/engine/types';
import { agoText } from '@/lib/reports';
import { Icon } from '../ui';

const MiniMap = dynamic(() => import('./MiniMap'), { ssr: false, loading: () => <div className="minimap" /> });
type Filter = 'all' | 'checked' | 'sample' | 'none';
const ANSWERS: Answer[] = ['yes', 'partly', 'no', 'na'];

export default function BuildingsAdmin({ header }: { header: ReactNode }) {
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [saved, setSaved] = useState<Record<string, BuildingRecord>>({});
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [wide, setWide] = useState(false);
  useEffect(() => { const mq = window.matchMedia('(min-width: 900px)'); const f = () => setWide(mq.matches); f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, []);
  const say = useCallback((t: string) => { setToast(t); window.setTimeout(() => setToast((c) => (c === t ? null : c)), 3500); }, []);

  const load = useCallback(async () => {
    setErr(null);
    /* places come from the map data; saved checklists from the database. Show the places even if the database fails. */
    const [n, b] = await Promise.all([
      fetch('/api/streets').then((r) => r.json()).catch(() => ({})),
      fetch('/api/buildings', { cache: 'no-store' }).then(async (r) => ({ ok: r.ok, j: await r.json().catch(() => ({})) })).catch(() => ({ ok: false, j: {} })),
    ]);
    if (n.places) setPlaces(n.places); else setErr('The list of places did not load. Check your connection and try again.');
    if (b.ok) setSaved(Object.fromEntries((b.j.buildings as BuildingRecord[]).map((x) => [x.place_key, x])));
    else if (n.places) setErr('Saved checklists could not be loaded, so you cannot save changes yet. If this keeps happening, the buildings table may be missing in the database.');
  }, []);
  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => (places || []).map((p) => {
    const k = placeKey(p), info = buildingFor(p, saved);
    const kind: Filter = saved[k] ? 'checked' : SAMPLE_BUILDINGS[k] ? 'sample' : 'none';
    return { p, k, info, kind, v: info ? verdict(info.answers) : 'unknown' as const };
  }), [places, saved]);
  const counts = useMemo(() => { const c: Record<Filter, number> = { all: rows.length, checked: 0, sample: 0, none: 0 }; for (const r of rows) c[r.kind]++; return c; }, [rows]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) => (filter === 'all' || r.kind === filter) && (!t || r.p.name.toLowerCase().includes(t) || CATS[r.p.cat].label.toLowerCase().includes(t)))
      .sort((a, b) => (a.kind === 'checked' ? 0 : a.kind === 'sample' ? 1 : 2) - (b.kind === 'checked' ? 0 : b.kind === 'sample' ? 1 : 2) || a.p.name.localeCompare(b.p.name));
  }, [rows, filter, q]);
  const open = rows.find((r) => r.k === openKey) || null;
  useEffect(() => { if (wide && !open && list.length) setOpenKey(list[0].k); }, [wide, list, open]);

  return (
    <div className={'admin' + (wide ? ' wide' : '') + (!wide && open ? ' detail-open' : '')}>
      {header}
      <main className="admin-main">
        <section className="admin-list" aria-label="Buildings">
          <div className="admin-head">
            <h1>Building accessibility</h1>
            <p className="lead">Check each building’s entrance, ramp, door, elevator and toilet. Users see the result on the place card.</p>
          </div>
          <div className="stat-row" role="tablist" aria-label="Filter buildings">
            {([['all', 'All'], ['checked', 'Checked'], ['sample', 'Sample'], ['none', 'Not checked']] as [Filter, string][]).map(([f, l]) => (
              <button key={f} role="tab" aria-selected={filter === f} className={'stat' + (filter === f ? ' on' : '')} onClick={() => { setFilter(f); setOpenKey(null); }}><b>{counts[f]}</b><span>{l}</span></button>))}
          </div>
          <div className="admin-tools">
            <label className="admin-search"><Icon name="search" size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search places" aria-label="Search places" /></label>
          </div>
          {err && <div className="form-err" role="alert">{err} <button className="linkbtn" onClick={load}>Try again</button></div>}
          {!places && !err && <div className="spin center-spin" aria-label="Loading places" />}
          {places && <ul className="list admin-items">
            {list.map((r) => (
              <li key={r.k}><button className={openKey === r.k ? 'on' : ''} aria-current={openKey === r.k ? 'true' : undefined} onClick={() => setOpenKey(r.k)}>
                <span className="hz-ic bld-ic" style={{ background: CATS[r.p.cat].color + '22', color: CATS[r.p.cat].color }}><Icon name="building" size={20} /></span>
                <span className="grow"><b>{r.p.name}</b><small>{CATS[r.p.cat].label}{r.kind === 'checked' ? ` · checked ${agoText(saved[r.k].updated_at)}` : r.kind === 'sample' ? ' · sample data' : ''}</small>
                  <span className="row gap wrap tags"><span className={'tag t-' + VERDICT_TAG[r.v]}><i />{VERDICT_SHORT[r.v]}</span></span></span>
              </button></li>))}
            {!list.length && <li className="empty-state"><Icon name="building" size={34} /><b>No places here</b><span className="small">Try another filter or search.</span></li>}
          </ul>}
        </section>

        {open ? <Checklist key={open.k} place={open.p} k={open.k} saved={saved[open.k] || null} wide={wide} onBack={() => setOpenKey(null)}
          onSaved={(b) => { setSaved((s) => ({ ...s, [b.place_key]: b })); say('Checklist saved. Users see it now.'); }}
          onRemoved={() => { setSaved((s) => { const n = { ...s }; delete n[open.k]; return n; }); say('Saved checklist removed.'); }} onError={say} />
          : wide && <section className="admin-detail empty"><Icon name="building" size={40} /><p className="small">Choose a place to check its building.</p></section>}
      </main>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function Checklist({ place, k, saved, wide, onBack, onSaved, onRemoved, onError }: { place: Place; k: string; saved: BuildingRecord | null; wide: boolean; onBack: () => void; onSaved: (b: BuildingRecord) => void; onRemoved: () => void; onError: (m: string) => void }) {
  const [answers, setAnswers] = useState<Answers>(saved?.answers || {});
  const [notes, setNotes] = useState(saved?.notes || '');
  const [busy, setBusy] = useState(false);
  const sample = !saved ? SAMPLE_BUILDINGS[k] : undefined;
  const v = verdict(answers), dirty = JSON.stringify(answers) !== JSON.stringify(saved?.answers || {}) || notes !== (saved?.notes || '');
  const url = '/api/admin/buildings/' + encodeURIComponent(k.replace('/', ':'));

  async function save() {
    setBusy(true);
    try {
      const r = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ place_name: place.name, answers, notes }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'The checklist was not saved. Try again.');
      onSaved(j.building);
    } catch (e) { onError((e as Error).message); } finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true);
    try {
      const r = await fetch(url, { method: 'DELETE' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'That did not work. Try again.');
      setAnswers({}); setNotes(''); onRemoved();
    } catch (e) { onError((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <section className="admin-detail" aria-label={`Building checklist for ${place.name}`}>
      <div className="detail-head">
        {!wide && <button className="icon-btn" aria-label="Back to the list" onClick={onBack}><Icon name="back" /></button>}
        <div className="grow"><h2>{place.name}</h2><p className="small">{CATS[place.cat].label}{place.info.address ? ` · ${place.info.address}` : ''}</p></div>
        <span className={'tag t-' + VERDICT_TAG[v]}><i />{VERDICT_SHORT[v]}</span>
      </div>
      <div className="detail-body">
        <div className="media">
          <div className="map-wrap"><MiniMap ll={place.ll} sev={v === 'not' ? 3 : v === 'partial' ? 2 : 1} label={`Map showing ${place.name}`} /></div>
          <div className="bld-summary">
            <div className={'bld bld-' + v}><div className="row gap"><span className={'v-ic sm c-' + (v === 'unknown' ? 'limited' : v)}><Icon name="building" size={18} /></span>
              <div className="grow"><b>{VERDICT_LABEL[v]}</b><small>{checkedCount(answers)} of {ITEMS.length} items checked</small></div></div></div>
            {saved ? <p className="small">Last saved {agoText(saved.updated_at)}{saved.updated_by ? ` by ${saved.updated_by}` : ''}.</p>
              : sample ? <div className="store-note small">Users currently see <b>sample</b> answers for this place. Saving a checklist replaces them. <button className="linkbtn" onClick={() => { setAnswers(sample.answers); setNotes(''); }}>Start from the sample answers</button></div>
              : <p className="small">Not checked yet. Users see “Building not checked yet”.</p>}
            {place.info.wheelchair && <p className="small">OpenStreetMap says wheelchair: “{place.info.wheelchair}” (not verified).</p>}
            <p className="small">Key items decide whether a wheelchair user can get in. If any key item is “No”, the building is not accessible.</p>
          </div>
        </div>

        <form className="form" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <div className="check-list">{ITEMS.map((it) => (
            <div key={it.id} className={'check-row' + (it.key ? ' key' : '')}>
              <span className="grow"><b>{it.label}</b><small>{it.help}</small></span>
              <div className="ans-seg" role="radiogroup" aria-label={it.label}>
                {ANSWERS.map((a) => <button type="button" key={a} role="radio" aria-checked={answers[it.id] === a} className={(answers[it.id] === a ? 'on ' : '') + 'a-' + a}
                  onClick={() => setAnswers((s) => ({ ...s, [it.id]: a }))}>{ANSWER_LABEL[a]}</button>)}
                <button type="button" role="radio" aria-checked={answers[it.id] === undefined} className={answers[it.id] === undefined ? 'on' : ''} title="Not checked"
                  onClick={() => setAnswers((s) => { const n = { ...s }; delete n[it.id]; return n; })}>?</button>
              </div>
            </div>))}
          </div>
          <label className="field"><span>Notes (shown to users)</span><textarea className="input" rows={3} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="For example: ramp at the side gate, ask the guard to open it." /></label>
          <div className="detail-actions">
            <button className="btn" type="submit" disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save checklist'}</button>
            {dirty && <button type="button" className="btn line" onClick={() => { setAnswers(saved?.answers || {}); setNotes(saved?.notes || ''); }}>Undo changes</button>}
            <span className="grow" />
            {saved && <button type="button" className="btn line sm danger-text" disabled={busy} onClick={remove}><Icon name="trash" size={16} /> Remove saved checklist</button>}
          </div>
        </form>
      </div>
    </section>
  );
}
