import { NextResponse } from 'next/server';
import { getSession } from '@/lib/server/session';
import { errorResponse, getStore } from '@/lib/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/buildings -> every saved building checklist (signed-in people only) */
export async function GET() {
  if (!(await getSession())) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  try {
    const rows = await getStore().buildings.list();
    return NextResponse.json({ buildings: rows.map(({ updated_by: _b, ...r }) => r) }, { headers: { 'Cache-Control': 'no-store' } }); // eslint-disable-line @typescript-eslint/no-unused-vars
  } catch (e) { return errorResponse(e); }
}
