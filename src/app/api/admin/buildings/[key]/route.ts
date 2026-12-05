import { NextResponse } from 'next/server';
import { cleanAnswers, isPlaceKey } from '@/lib/buildings';
import { getSession } from '@/lib/server/session';
import { errorResponse, getStore } from '@/lib/server/store';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ key: string }> };
const denied = () => NextResponse.json({ error: 'Admins only. Sign in as admin@wheelpath.com.' }, { status: 401 });

/** PUT { place_name, answers, notes } -> saves the building checklist for one place (admin only).
    The URL uses node:123 for the OpenStreetMap id node/123. */
export async function PUT(req: Request, { params }: Ctx) {
  const s = await getSession();
  if (s?.role !== 'admin') return denied();
  const key = decodeURIComponent((await params).key).replace(':', '/'); // node:123 in the URL -> node/123
  if (!isPlaceKey(key)) return NextResponse.json({ error: 'Unknown place.' }, { status: 400 });
  const b = await req.json().catch(() => ({}));
  const place_name = String(b.place_name || '').trim().slice(0, 120);
  if (!place_name) return NextResponse.json({ error: 'Missing place name.' }, { status: 400 });
  try {
    const row = await getStore().buildings.save({
      place_key: key, place_name, answers: cleanAnswers(b.answers), notes: String(b.notes || '').trim().slice(0, 1000) || null,
      updated_at: new Date().toISOString(), updated_by: s.email,
    });
    return NextResponse.json({ building: row });
  } catch (e) { return errorResponse(e); }
}

/** DELETE -> removes the saved checklist (the place goes back to sample data or "not checked") */
export async function DELETE(_req: Request, { params }: Ctx) {
  const s = await getSession();
  if (s?.role !== 'admin') return denied();
  const key = decodeURIComponent((await params).key).replace(':', '/'); // node:123 in the URL -> node/123
  if (!isPlaceKey(key)) return NextResponse.json({ error: 'Unknown place.' }, { status: 400 });
  try { return NextResponse.json({ ok: await getStore().buildings.remove(key) }); } catch (e) { return errorResponse(e); }
}
