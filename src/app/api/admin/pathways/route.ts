import { NextResponse } from 'next/server';
import { cleanPathway } from '@/lib/bp344/record';
import { AREA } from '@/lib/config';
import { getSession } from '@/lib/server/session';
import { errorResponse, getStore } from '@/lib/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const denied = () => NextResponse.json({ error: 'Admins only. Sign in as admin@wheelpath.com.' }, { status: 401 });

/** GET -> every record with who last changed it (admin only) */
export async function GET() {
  if ((await getSession())?.role !== 'admin') return denied();
  try { return NextResponse.json({ pathways: await getStore().pathways.list() }, { headers: { 'Cache-Control': 'no-store' } }); } catch (e) { return errorResponse(e); }
}

/** POST { name, type, line, data, notes, surveyed_on, surveyed_by } -> a new record (admin only) */
export async function POST(req: Request) {
  const s = await getSession();
  if (s?.role !== 'admin') return denied();
  const c = cleanPathway(await req.json().catch(() => null), [AREA.lng, AREA.lat], AREA.roadRadius + 200);
  if ('error' in c) return NextResponse.json({ error: c.error }, { status: 400 });
  try { return NextResponse.json({ pathway: await getStore().pathways.create(c.value, s.email) }, { status: 201 }); } catch (e) { return errorResponse(e); }
}
