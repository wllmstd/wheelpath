# WheelPath

Accessibility-first pedestrian navigation for wheelchair users. Research prototype built with **Next.js, React, TypeScript and Node.js**, focused on the streets around Valenzuela City School of Mathematics and Science (A. Pablo St, Valenzuela City).

## What is real and what is simulated

| Real | Simulated (labelled in the app) |
|---|---|
| Street and path geometry, street names, places (OpenStreetMap) | Sidewalk widths, slopes, surfaces, curb ramps |
| Base map tiles (OpenFreeMap, from OpenStreetMap data), and any pathway measurements your team records | The 9 hazard reports and their comments |
| Your phone's location, if you turn it on | The demo starting position |

Streets and places are loaded within 1.5 km of the school (`AREA.roadRadius` in `src/lib/config.ts`; refresh the data with `npm run fetch-streets`). Simulated values cover the same 1.5 km circle (blocking problems are rarer beyond the first 500 m) and are generated deterministically from OpenStreetMap way IDs, so everyone sees the same values. Stretches with no data are never rated accessible. **This is not a field survey.** The scoring thresholds are prototype defaults and must be confirmed against the NCDA 2024 Revised IRR checklist (BP 344).

## Run it

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
```

Production build: `npm run build` then `npm start`.

To use your phone's GPS, open the app over **https** (browsers only allow location on secure pages, or on `localhost`).

## How the GIS works

- **Everything is GeoJSON in [lng, lat].** Pathways, hazards, places and routes are MapLibre GeoJSON sources drawn by map layers, so zooming, panning and rotating never move them off their location.
- **Hazards have fixed geometry**: a `Point`, a `LineString` (a blocked stretch) or a `Polygon` (an affected area). The engine attaches each one to the pathway stretches it touches (`Engine.spansFor`): a point to the nearest pathway within 20 m, a line to stretches within 6 m of it, a polygon to stretches inside it. Scoring, routing costs, barriers and the 25 m buffer all use these stretches. A user report keeps the exact point that was picked; it is not moved onto the path.
- **Places** are the real OpenStreetMap features at their mapped coordinates, with whatever OSM records (address, opening hours, phone, website, `wheelchair=*` tag). "Set as destination" routes from the current starting position.
- **Live location** uses `watchPosition()` while it is switched on and clears the watch when it is switched off or the page closes. The raw GPS fix is shown as the blue dot with its accuracy circle; the matched point on the pedestrian network is a separate teal dot. If permission is denied or the position is unavailable, WheelPath says so and does not switch to the demo position on its own. Outside the area with data, the real position is shown but routes are not rated.
- **Navigation**: with live GPS, each fix is projected onto the route; two fixes more than 30 m off trigger a new route from the raw position. In demo mode, simulated time advances along the route's own geometry at the engine's wheelchair travel speeds (slower on slopes and rough surfaces), with pause, resume, stop, arrival, and a "Simulate a wrong turn" action that leaves the path onto a real side street and re-routes.
- **Data sources** are labelled on every value: Simulated, User report or Surveyed (the last is reserved for field data).

## Street data

The server loads streets in this order:

1. `data/osm-snapshot.json` (committed with the app, so it works without any outside server),
2. a cache in the system temp folder (7 days),
3. the public Overpass servers (`overpass-api.de`, `overpass.private.coffee`, `maps.mail.ru`), identifying itself with a User-Agent.

Refresh the snapshot with `npm run fetch-streets` (retries with back-off when the servers are busy). The data is © OpenStreetMap contributors, ODbL; keep the attribution visible.

## Reports, photos and the admin dashboard

- Anyone can report a problem, with an optional photo (phones can take one with the camera). A report starts as **pending** and is **not** shown on the map or used for routing until an admin approves it. After sending, the app shows a "waiting for approval" message, and the Problems tab lists the person's own reports with their status.
- **Sign-in required**: people must sign in before they see the map (`/` shows the sign-in screen until then). Sign out is in Settings → Account. Sending reports also requires sign-in.
- **Only two accounts can sign in**; every other email is refused:

  | Account | Role | Password comes from |
  |---|---|---|
  | `admin@wheelpath.com` | Admin (opens `/admin`) | `WHEELPATH_ADMIN_PASSWORD` |
  | `user@wheelpath.com` | User | `WHEELPATH_USER_PASSWORD` |

  The passwords are environment variables (Vercel settings, or `.env.local` on your computer), so they never appear in the code on GitHub. The session is a cookie signed with `SESSION_SECRET`.
- **Admin dashboard**: `/admin`. Admins can approve, reject (with an optional reason), mark as fixed, hide from the map, edit (problem, severity, notes, and the location by dragging the pin) or delete a report. It works on phones and on wide screens.
- Photos are resized in the browser (longest side 1600 px, JPEG) before upload, then checked on the server (JPEG, PNG or WebP, 6 MB at most).

## Wheelchair travel time (ETA)

Times are for a wheelchair, not walking (`ETA` in `src/lib/engine/rules.ts`):

- Base speed **0.67 m/s** (about 2.4 km/h) when the wheelchair type is not specified, from the team's literature review.
- Slower on uphill slopes (6 % slower per % of grade above 2 %, never below 35 % of the base speed), on steep downhills (80 %), on rough (75 %) or broken (50 %) surfaces, on paths narrower than 1.20 m (85 %) and on stretches with no data (90 %). Stairs count as 10 % (help needed).
- Extra seconds at each street crossing (5 with a good curb ramp, 15 steep, 40 missing, 10 not surveyed) and for each reported problem on the route (10 / 30 / 60 s by severity).
- "What's on the way" shows where the time goes and the walking-pace time for comparison.

The factors are **prototype values**: calibrate them with the studies and field timing.

## Building accessibility

Each place can have a checklist: step-free entrance, clear path from the gate, door at least 0.80 m, ramp no steeper than 1:12 with handrails, elevator or ground-floor services, accessible toilet, accessible parking, low counter. Answers: Yes / Partly / No / N/A / not checked. If a key item (entrance, path, door) is "No", the building is **not accessible**; if all checked items are Yes or N/A it is **accessible**; otherwise **partly accessible**.

- Admins fill checklists in `/admin` → **Buildings**. Users see the result on the place card and on the route card for the destination.
- Four places carry **sample** answers (`SAMPLE_BUILDINGS` in `src/lib/buildings.ts`) until a checklist is saved for them.
- Stored in the Supabase `buildings` table (see `supabase/schema.sql`), keyed by the place's OpenStreetMap id.

### Storage: Supabase

1. Create a free project at supabase.com.
2. In the SQL Editor, run [`supabase/schema.sql`](supabase/schema.sql). It creates the `reports` table (row-level security on, no public access) and the public `report-photos` bucket.
3. In Project Settings → API, copy the Project URL and the **service_role** (or **secret**) key.
4. Put them in `.env.local` for local work, and in Vercel → Project → Settings → Environment Variables for the live site:
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, a long random `SESSION_SECRET`, `WHEELPATH_ADMIN_PASSWORD` and `WHEELPATH_USER_PASSWORD`. Redeploy after adding them.

Without Supabase settings, `npm run dev` keeps reports in a local `.wheelpath-data/` folder (ignored by git), so you can try everything offline. On Vercel the app refuses to save reports until Supabase is configured, because Vercel's disk is not permanent.

API: `GET /api/buildings` · `PUT|DELETE /api/admin/buildings/:key` (key like `node:123`) · `GET /api/reports` (approved only) · `GET /api/reports?ids=…` (your own, any status) · `POST /api/reports` (multipart) · `GET /api/admin/reports` · `PATCH|DELETE /api/admin/reports/:id` · `POST /api/auth/login|logout` · `GET /api/auth/me`.

## Email notice for reports (Resend)

Every report a user sends is also emailed to **adminnwheelpath@gmail.com** with the category, severity, description, nearest street, coordinates with a map link, the account that sent it, the time (Philippine time), the photo link and a link to `/admin`. The email is sent after the app has answered, so a mail problem never loses or delays a report; failures are written to the server log.

1. Sign up at [resend.com](https://resend.com) **with adminnwheelpath@gmail.com**. Without a verified domain, Resend delivers only to the account's own address, from `onboarding@resend.dev`. To send elsewhere, verify a domain and set `REPORT_EMAIL_FROM` and `REPORT_NOTIFY_TO`.
2. Create an API key ("Sending access").
3. Add `RESEND_API_KEY` in Vercel → Project → Settings → Environment Variables (mark it Sensitive), or in `.env.local`. Redeploy.
4. Send a test report and check the inbox (and spam). Resend → Emails shows what was sent.

The free tier allows 100 emails a day and 3,000 a month (checked December 2026).

## Pathway information and BP 344 assessment

Admins record surveyed pathways in `/admin` → **Pathways**: draw the path on the map, pick its type (sidewalk or walkway, ramp, curb ramp, dropped sidewalk, crossing, stairs) and type in what was measured. Users see them on the map (measured ones edged in purple, unmeasured ones as a thin purple dotted line; Settings → Map can hide them), with a score, what is not met, why, and what would fix it.

**Set up:** run [`supabase/pathways.sql`](supabase/pathways.sql) once in the Supabase SQL Editor. It creates the `pathways` table and a starting list of named street stretches within 300 m of the school. Only their **locations** come from OpenStreetMap. No measurements are included, so each shows *Insufficient data* until surveyed. Running it again does not overwrite edits. `node scripts/make-pathway-sql.mjs` regenerates it (`INVENTORY_RADIUS` changes the 300 m).

**How results are decided** (`src/lib/bp344/`):

- Each pathway type has its own criteria. An unrecorded value is never a pass.
- *Does not meet*: a key criterion fails. *Partly meets*: only other criteria fail. *Insufficient data*: nothing failed but something is not recorded. *Meets*: every applicable criterion passes.
- Score (0–100): passed ÷ checked, key criteria counting double. Always read it with "x of y criteria checked".

**Effect on routing:** a street stretch uses surveyed values only when a walkway record has width, gradient and surface all filled in; measured and sample values are never mixed on one stretch. A surveyed curb ramp or dropped sidewalk updates the curb state of the nearest junction. Other record types are shown but do not change routes.

**Updating rules:** edit `src/lib/bp344/criteria.ts` (limits and text) and `fields.ts` (what can be recorded), then raise `RULES_VERSION`.

**Please verify:** the figures were taken from the [NCDA page for the 2024 Revised IRR](https://ncda.gov.ph/revised-2024-rules-and-regulations-implementing-batas-pambansa-344/). The Official Gazette PDF is a scan and was not checked line by line. The grouping of criteria into key and other, and the score, are WheelPath's own choices, not part of BP 344. This is not an official compliance certificate.

API: `GET /api/pathways` · `GET|POST /api/admin/pathways` · `PUT|DELETE /api/admin/pathways/:id`.

## Deploy

- **Vercel**: import the GitHub repo and add the Supabase and `SESSION_SECRET` environment variables (see above).
- **Any Node host** (Render, Railway, a VPS): `npm run build`, then run `node .next/standalone/server.js` after copying `.next/static` to `.next/standalone/.next/static` and `data/` to `.next/standalone/data` (or just `npm start`).
- Optional environment variables are listed in `.env.example` (map style URL, Overpass User-Agent).

Before a public pilot, check the current terms of OpenFreeMap and the Overpass servers; they are free public services, not guaranteed production APIs.

## Code map

```
src/lib/config.ts              focus area, map style URL
src/lib/engine/types.ts        GIS types (GeoJSON [lng, lat] order)
src/lib/engine/rules.ts        accessibility rules and labels (prototype defaults)
src/lib/engine/build.ts        OSM -> routing network + simulated accessibility layer
src/lib/engine/engine.ts       hazard spatial join, scoring, snapping, weighted Dijkstra, alternatives, turn-by-turn, positions along a route
src/lib/server/streets.ts      server-only street loading (snapshot, cache, Overpass)
src/app/api/streets/route.ts   GET /api/streets -> the network as JSON
src/components/MapView.tsx     MapLibre map: GeoJSON layers for pathways, hazards, places, routes, GPS position
src/components/WheelPathApp.tsx screens: map, search, route, navigation, arrival, reports, report form, preferences, sign-in, about; top navbar on wide screens
src/components/admin/          admin dashboard (/admin) and its small location map
src/lib/reports.ts             report statuses and how an approved report becomes a map hazard
src/lib/bp344/                 BP 344 criteria, assessment, measurement fields, routing overlay
src/lib/server/email.ts        report email through Resend
src/lib/server/store.ts        report storage: Supabase (REST + Storage) or a local folder in development
src/lib/server/session.ts      prototype sign-in (signed cookie; admin@wheelpath.com is the admin)
src/app/api/reports, admin/, auth/  the report, admin and sign-in API
supabase/schema.sql            database table and photo bucket
src/hooks/useGeolocation.ts    watchPosition() with visible states (off, requesting, active, denied, unavailable), retry and cleanup
legacy/index.html              the earlier single-file prototype
```

In the browser console, `window.wheelpath.engine` exposes the routing engine and `window.wheelpathMap` the MapLibre map, for inspection.

## Not built yet

- Live push of new reports (the app checks for newly approved reports every minute and when the tab is reopened).
- Importing real survey data (GeoJSON of segments with width, slope, surface; curb-ramp points; hazards) in place of the simulated layer.
- Comments on reports are kept in the browser only.
