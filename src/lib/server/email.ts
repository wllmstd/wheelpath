/* SERVER ONLY. Emails a notice to the team when a user sends a report, through Resend's HTTP API
   (free tier, no extra package). RESEND_API_KEY is read here and never reaches the browser.
   An email that fails is logged and never blocks the report itself. */
import { getNetwork } from './streets';
import { haversine } from '@/lib/engine/geo';
import { SEV } from '@/lib/engine/rules';
import type { LngLat } from '@/lib/engine/types';
import type { StoredReport } from '@/lib/reports';

const DEFAULT_TO = 'adminnwheelpath@gmail.com';
const DEFAULT_FROM = 'WheelPath <onboarding@resend.dev>';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** the name of the closest mapped street, to make the location readable */
async function nearestStreet(ll: LngLat): Promise<string | null> {
  try {
    const net = await getNetwork();
    let best: string | null = null, bd = 60;
    for (const e of net.edges) {
      const a = net.nodes[e.a].ll, b = net.nodes[e.b].ll;
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const d = haversine(ll, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        if (d < bd) { bd = d; best = e.name; }
      }
    }
    return best;
  } catch { return null; }
}

export async function reportEmail(r: StoredReport, origin: string) {
  const street = await nearestStreet([r.lng, r.lat]);
  const when = new Date(r.created_at).toLocaleString('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'long', timeStyle: 'short' }) + ' (Philippine time)';
  const coords = `${r.lat.toFixed(5)}, ${r.lng.toFixed(5)}`;
  const map = `https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lng}#map=19/${r.lat}/${r.lng}`;
  const photo = r.photo_url ? (r.photo_url.startsWith('http') ? r.photo_url : null) : null;
  const rows: [string, string, string?][] = [
    ['Category', r.title],
    ['Severity', SEV[r.sev].label],
    ['Description', r.note || 'No description given'],
    ['Near', street || 'No named street nearby'],
    ['Location', coords, map],
    ['Reported by', [r.reporter_name, r.reporter_email].filter(Boolean).join(' · ') || 'Not provided'],
    ['Submitted', when],
    ...(photo ? [['Photo', 'View photo', photo] as [string, string, string]] : r.photo_url ? [['Photo', 'Attached to the report in the admin dashboard'] as [string, string]] : []),
    ['Report ID', r.id],
  ];
  const review = `${origin}/admin`;
  return {
    subject: `WheelPath report: ${r.title}${street ? ' near ' + street : ''}`.replace(/[\r\n]+/g, ' ').slice(0, 180),
    text: rows.map(([k, v, href]) => `${k}: ${v}${href ? ' ' + href : ''}`).join('\n') + `\n\nReview it: ${review}\n`,
    html: `<div style="font-family:system-ui,Arial,sans-serif;color:#2C344C;max-width:560px">
<h2 style="color:#1C747C;margin:0 0 4px">New report waiting for review</h2>
<table style="border-collapse:collapse;width:100%">${rows.map(([k, v, href]) => `<tr><td style="padding:8px 12px 8px 0;border-bottom:1px solid #e3e8ea;vertical-align:top;color:#5b6472">${k}</td><td style="padding:8px 0;border-bottom:1px solid #e3e8ea;white-space:pre-wrap">${href ? `<a href="${esc(href)}">${esc(v)}</a>` : esc(v)}</td></tr>`).join('')}</table>
<p><a href="${esc(review)}" style="display:inline-block;background:#1C747C;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none">Open the admin dashboard</a></p></div>`,
  };
}

/** returns true when Resend accepted the message */
export async function notifyReport(r: StoredReport, origin: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn('[wheelpath] RESEND_API_KEY is not set, so no email was sent for report ' + r.id); return false; }
  try {
    const mail = await reportEmail(r, origin);
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': 'report-' + r.id },
      body: JSON.stringify({ from: process.env.REPORT_EMAIL_FROM || DEFAULT_FROM, to: [process.env.REPORT_NOTIFY_TO || DEFAULT_TO], ...mail }),
    });
    if (!res.ok) { console.error(`[wheelpath] report email failed (${res.status}): ${(await res.text()).slice(0, 300)}`); return false; }
    return true;
  } catch (e) { console.error('[wheelpath] report email failed: ' + (e as Error).message); return false; }
}
