# Signal Ark

**Offline-first emergency communication for when the network fails.**

Built for the **AWS Student Builder Group Doomsday Challenge 2026** (ABV-IIITM Gwalior), **Track 02: Final Signal, Emergency Communication**.

**Live demo:** https://signal-ark-3mt6.vercel.app
**Responder view:** open the live demo and tap the **Responder** tab
**Repository:** https://github.com/synora09/signal-ark

<!-- Add 2-3 screenshots here: Citizen App, Bulletins with a conflict card, Responder dashboard with map -->

---

## The problem

After a disaster, communication often breaks down. People can't reach their families, can't tell which updates are true, and rescuers can't see who needs help. Most emergency apps stop working at exactly the moment the network does.

## The solution

Signal Ark keeps working through outages. Every SOS request, check-in and action is saved **on the device first** and uploaded automatically as soon as a connection returns. If mobile data stays down, a queued SOS can be sent as a **prefilled SMS** to a responder number with one tap, since text messages often get through when data does not. Conflicting alerts are flagged so people know which source to trust, and responders see a ranked list of who needs help most urgently.

## Track requirements covered

| Track 02 requirement | How Signal Ark covers it |
|---|---|
| SOS reporting and rescue request management | Citizen SOS form, offline queue, responder dashboard with Acknowledge / Resolve |
| Verified emergency bulletins and info verification | Bulletins with source, timestamp and trust level, sorted by trust, with automatic conflict detection |
| Community safety check-ins | "I'm Safe" / "Need Help" check-ins with name search |
| Innovation edge: simulate a communication disruption or conflicting alerts | **Simulate Outage** button and **Inject conflicting alert** button |

## Features

- **Offline-first SOS.** Requests are saved in IndexedDB with status `queued`, then uploaded to Supabase automatically (on load, when the browser comes back online, when an outage ends, and every 15 seconds). Statuses: queued, sent, acknowledged, resolved.
- **Simulate Outage mode.** One click forces the app offline so the behaviour can be demonstrated without touching your wifi.
- **Verified bulletins.** Each bulletin shows its source, time and trust level (Official, Verified, Unverified).
- **Conflict detection.** Contradicting bulletins about the same topic and area are flagged with both sources and a recommendation based on trust level, then recency.
- **Community check-ins.** Mark yourself safe or in need of help (queued offline too) and search for a person's latest check-in.
- **Responder dashboard.** SOS requests ranked by priority (medical, rescue, shelter, food and water, then number of people, then waiting time), a live map, and "delayed by outage" labels on requests that were stuck offline.
- **SMS fallback.** For queued requests, a "Send via SMS" button opens a prefilled text message, and "Copy SOS text" copies the same message.
- **Demo mode and onboarding.** A realistic flood scenario (12 SOS requests, 8 bulletins with 2 conflicts, 10 check-ins) loads automatically on first visit, and a 3-step guide explains the app. No login is needed.
- **Installable PWA.** Service worker and web manifest let the app be added to the home screen and opened without a connection.

## Try it in 60 seconds

1. Open https://signal-ark-3mt6.vercel.app (the demo data loads on its own).
2. Tap **Simulate Outage**, then send an SOS. It shows **QUEUED** and a "Saved offline" message.
3. Turn the outage off. Within seconds the request changes to **SENT**.
4. Open **Check Bulletins** and tap **Inject conflicting alert** to see a new conflict card.
5. Open **Responder** to see the ranked requests and the map. Tap **Acknowledge** on one.

## How it works

```
Citizen phone                          Cloud                      Responder
┌──────────────┐   sync when online   ┌──────────────┐  reads    ┌──────────────┐
│ SOS form     │ ───────────────────► │  Supabase    │ ────────► │ Ranked list  │
│ IndexedDB    │   (retry every 15s)  │  (Postgres)  │           │ + map        │
│ queue        │ ◄─────────────────── │              │ ◄──────── │ Acknowledge/ │
└──────────────┘   status updates     └──────────────┘  updates  │ Resolve      │
                                                                 └──────────────┘
```

## Tech stack

- React, TypeScript, Vite
- IndexedDB for the offline queue
- Supabase (Postgres) for shared data
- Leaflet and OpenStreetMap for the map
- vite-plugin-pwa (service worker and manifest)
- Deployed on Vercel
- Built with AI-assisted development tools (Antigravity)

## Run locally

```bash
git clone https://github.com/synora09/signal-ark.git
cd signal-ark
npm install
cp .env.example .env     # then fill in your own values
npm run dev
```

### Environment variables

| Name | Purpose |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anon / publishable key |
| `VITE_RESPONDER_SMS` | Phone number used by the SMS fallback |

### Database

Create three tables in Supabase: `sos_requests`, `bulletins` and `checkins`. The `sos_requests` table has `id`, `need_type`, `people_count`, `note`, `lat`, `lng`, `status`, `created_at_client` and `synced_at`. SOS and check-in IDs are generated on the device, so retrying a sync never creates duplicates.

## Limitations and future work

- **Open demo permissions.** To keep the demo login-free, the database allows anonymous read and write access, and all data is fictional. A real deployment would use authenticated responders, least-privilege permissions and per-request ownership.
- **No connectivity at all.** A phone that never reaches any network keeps its request queued. The SMS fallback is manual: the text is not read automatically by the dashboard.
- **Next steps:** an SMS-to-dashboard gateway, QR or Bluetooth phone-to-phone relay so a nearby phone can upload an SOS for someone else, satellite SOS integration, AI-assisted conflict explanations, and push notifications for responders.

## Team

- <Your name>, ABV-IIITM Gwalior
- <Teammate names, if any>

## Acknowledgements

Built for the AWS Student Builder Group Doomsday Challenge 2026 at ABV-IIITM Gwalior. Map data © OpenStreetMap contributors.
