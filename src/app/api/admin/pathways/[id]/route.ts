import { NextResponse } from 'next/server';
import { cleanPathway } from '@/lib/bp344/record';
import { AREA } from '@/lib/config';
import { getSession } from '@/lib/server/session';
import { errorResponse, getStore } from '@/lib/server/store';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ id: string }> };
const denied = () => NextResponse.json({ error: 'Admins only. Sign in as admin@wheelpath.com.' }, { status: 401 });
const missing = () => NextResponse.json({ error: 'That pathway no longer exists.' }, { status: 404 });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PUT(req: Request, { params }: Ctx) {
  const s = await getSession();
  if (s?.role !== 'admin') return denied();
  const { id } = await params;
  if (!UUID.test(id)) return missing();
  const c = cleanPathway(await req.json().catch(() => null), [AREA.lng, AREA.lat], AREA.roadRadius + 200);
  if ('error' in c) return NextResponse.json({ error: c.error }, { status: 400 });
  try {
    const row = await getStore().pathways.update(id, c.value, s.email);
    return row ? NextResponse.json({ pathway: row }) : missing();
  } catch (e) { return errorResponse(e); }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const s = await getSession();
  if (s?.role !== 'admin') return denied();
  const { id } = await params;
  if (!UUID.test(id)) return missing();
  try { return (await getStore().pathways.remove(id)) ? NextResponse.json({ ok: true }) : missing(); } catch (e) { return errorResponse(e); }
}
