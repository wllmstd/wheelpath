import { NextResponse } from 'next/server';
import { getSession } from '@/lib/server/session';
import { errorResponse, getStore } from '@/lib/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/pathways -> the recorded pathway information (signed-in users). Admin emails are left out. */
export async function GET() {
  if (!(await getSession())) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  try {
    const rows = await getStore().pathways.list();
    return NextResponse.json({ pathways: rows.map(({ updated_by: _b, ...r }) => r) }, { headers: { 'Cache-Control': 'no-store' } }); // eslint-disable-line @typescript-eslint/no-unused-vars
  } catch (e) { return errorResponse(e); }
}
