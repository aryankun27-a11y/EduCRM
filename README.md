# EduCRM — Zero-Trust, Omnichannel Admissions CRM (DPDP Act Ready)

**Live Demo:** https://educrm-zero-trust.onrender.com  
**Tester Credentials & Walkthrough:** [TESTER_CREDENTIALS.md](./TESTER_CREDENTIALS.md)

**EduCRM** is a lightweight, low-cost, self-hostable admissions operations CRM engineered specifically for **Indian higher education institutions** preparing for full enforcement of the **Digital Personal Data Protection (DPDP) Act, 2023 (enforcement May 2027)**.

Instead of exposing raw applicant mobile numbers, parent numbers, and email addresses to hundreds of browser sessions and third-party SaaS clouds, EduCRM enforces a strict **Zero-Trust Perimeter + Zero Raw Client PII + Action-Only Proxy** architecture on a single self-hosted Node.js + SQLite process costing **under ₹90/counsellor seat/month** at campus scale.

---

## Core Capabilities

### 1. Core Zero-Trust Security Engine
- **Gmail + Password Sessions & Real Device Enrollment (`server/routes/auth.js`, `server/routes/devices.js`, `server/middleware/securityGate.js`)**: Every operational API request validates **all three**: network/workstation perimeter, an active registered device token in SQLite (`registered_devices`), and a valid SHA-256 hashed Bearer session (`sessions`). New browsers are genuinely blocked (`HTTP 403`) until enrolled with the institutional Campus Enrollment Code (`CAMPUS-2027`), and the Admissions Director can monitor all live browsers/sessions and **revoke any device in 1 click**.
- **Zero Raw PII on Client (`server/utils/piiMasker.js`)**: Raw student phone numbers, guardian phone numbers, and email addresses exist strictly inside server-side SQLite. Strict allowlist DTO serialization guarantees only masked strings (`+91 ••••• ••310`, `a•••@gmail.com`) ever enter API responses, React state, or Chrome DevTools Network payloads.
- **Action-Only Proxy (`server/routes/actions.js`)**: Counsellors dispatch **Call**, **WhatsApp**, **SMS (DLT)**, and **Email** actions via approved templates without ever seeing or copying raw contact details. Contact resolution occurs solely in server memory when bridging to campus SIP/WhatsApp/DLT/SMTP relays.
- **Auto-Redacting Counsellor Notes & Follow-ups (`server/routes/notes.js`)**: Counsellors can log notes and schedule follow-up reminders directly inside each student dossier or from the **Follow-ups** view; any accidental phone number, email, Aadhaar, or PAN typed in a note is scrubbed locally before persistence.
- **Anti-Exfiltration Controls (`server/routes/export.js`, `src/components/SecurityWatermark.jsx`)**:
  - All bulk export endpoints (`GET /api/export/csv`, `GET /api/export/json`, `/api/export/bulk`) unconditionally return **HTTP 403** and record `CRITICAL` alerts.
  - Sensitive student tables and timelines disable text selection (`user-select: none`), intercept clipboard copy events (logging `COPY_ATTEMPT_BLOCKED`), and block print output (`@media print`).
  - A live repeating diagonal SVG watermark renders the active staff code, name, campus IP, device ID, and IST timestamp across the viewport.
- **Immutable Hash-Chained Audit Log (`server/utils/auditLogger.js`, `server/db.js`)**:
  - Database-level SQLite `BEFORE UPDATE` and `BEFORE DELETE` triggers abort any tampering attempt (`IMMUTABLE_AUDIT_LOG`).
  - Sequential **SHA-256 hash chaining** links every log entry (`prev_hash` → `entry_hash`), verifiable on demand via `GET /api/audit/verify`.

### 2. Unified Omnichannel Ingestion Gateway
- Single normalized ingestion bus (`POST /api/gateway/ingest`) supporting all **7 admissions channels**: `CALL`, `WHATSAPP`, `SMS`, `EMAIL`, `WEB_CHAT`, `VIDEO_CALL`, and `WALK_IN`.
- **100% Local PII Redactor & Intent Engine (`server/utils/localIntentEngine.js`)**: Strips incidental phone numbers, emails, Aadhaar numbers, and PAN identifiers locally *before* storage or intent classification. Generates concise 1-line summaries and admissions intent tags (`SCHOLARSHIP_INQUIRY`, `CAMPUS_VISIT_REQUEST`, `DROP_OFF_RISK`, `OFFER_ACCEPTANCE`, etc.) stamped **`Redacted • Local`** — **0 bytes sent to external AI APIs**.
- Built-in **"Simulate Incoming Event"** slide-over drawer with one-click demo presets (including a PII leak stress test).

### 3. Role-Based Operational Views (RBAC Enforced on Backend)
- **Counsellor (`CNS-01`, `CNS-02`, `CNS-03`)**: Strictly row-isolated to their own assigned masked leads (`GET /api/leads/:id` for another counsellor's lead returns HTTP 403 + `CRITICAL` audit event). Includes Split Workspace + 5-stage Pipeline Board (`New → Contacted → Campus Visit → Offered → Enrolled`), Action Proxy buttons, and Unified Chronological Timeline.
- **Team Lead (`TL-01`)**: Full masked campus queue, Lead Capture form with mandatory DPDP Act Section 6 consent checkbox, deterministic Round-Robin allocation (`POST /api/team/round-robin`), SLA breach flags (`>4h` first response, `>48h` follow-up), and live counsellor reassignment.
- **Manager (`MGR-01`)**: Executive conversion funnel metrics, counsellor SLA scorecard, 7-channel gateway mix, dedicated Red-Flagged Security Alerts feed, and searchable Immutable Audit Log with SHA-256 chain verifier.

---

## Tech Stack (Lean Self-Hostable Architecture)
- **Runtime**: Node.js 24+ (uses built-in `node:sqlite` WAL mode and `node:crypto` — zero native addon compilation required)
- **Backend**: Express 4 (`server/`)
- **Frontend**: React 19 + Vite 6 + Tailwind CSS v4 + Lucide Icons (`src/`)
- **Database**: Embedded SQLite (`data/educrm.db`) with WAL journaling & immutability triggers (upgradeable to PostgreSQL at >100k concurrent leads)

---

## Live Access & Testing

- **Live Website:** https://educrm-zero-trust.onrender.com
- **Judge & Tester Credentials:** See [TESTER_CREDENTIALS.md](./TESTER_CREDENTIALS.md) for authorized staff Gmail accounts and the `CAMPUS-2027` device enrollment code.

---

## 3-Minute Judge Demo Walkthrough

1. **Unregistered Device Block (HTTP 403):** Open https://educrm-zero-trust.onrender.com in a fresh browser and try signing in before registering — observe the genuine **HTTP 403 Sign-In Blocked** screen and recorded Audit Event ID.
2. **Real Browser Device Enrollment:** Click **Back to Login & Register This Device** → **Register Device** → name your laptop/phone, enter Campus Enrollment Code **`CAMPUS-2027`**, and register. Sign in as **Ananya (`ananya.counsellor@gmail.com`)**.
3. **Zero Raw PII & DevTools Proof:** Open Chrome DevTools → Network tab → inspect `GET /api/leads`. Confirm zero raw 10-digit phone numbers or raw emails exist anywhere in the JSON response; check `X-PII-Policy: ZERO-RAW-CLIENT-PII` headers and the subtle repeating diagonal watermark.
4. **Action-Only Proxy & Auto-Redacting Notes:** Select `Aarav Sharma` and click **Call** or **WhatsApp** to dispatch via masked proxy without exposing contact info. In **Notes & Follow-ups**, save a note containing a fake phone/email and watch it scrub locally to `[REDACTED-PHONE]` / `[REDACTED-EMAIL]`.
5. **Security & Demo Lab (Anti-Exfiltration & Omnichannel Bus):** Click **Security & Demo Lab** (top right) to test **CSV/JSON Export Block (HTTP 403)**, fire the **PII Leak Stress Test (WhatsApp)** (`Redacted • Local`), or toggle **Off-Network / Unregistered Device (HTTP 403)**.
6. **Manager Live Devices & Sessions + Cryptographic Audit Verification:** Sign in as **Dr. Meera (`meera.director@gmail.com`)** → open **Devices & Sessions** to see your **own real laptop/phone, OS, IP, and active session live** (with 1-click **Revoke**) → open **Security & Audit** and click **Verify SHA-256 Audit Chain**.

---

## Automated Security Verification
Run the 13-check zero-trust, zero-PII, device enrollment, RBAC, and audit immutability test suite:
```bash
npm run verify
```

---

## One-Click Cloud Deployment (Render / Railway)

EduCRM includes a ready-to-run [Dockerfile](./Dockerfile) (`node:24-slim`) and Render Blueprint ([render.yaml](./render.yaml)):
1. Connect this GitHub repository on **Render.com** (*New → Blueprint* or *New → Web Service → Docker*) or **Railway.app**.
2. Deploy with zero code changes — EduCRM automatically builds the Vite UI, binds to `0.0.0.0:$PORT`, auto-seeds synthetic Indian admissions data on startup, and captures real visitor IPs behind the platform reverse proxy.
3. Share [TESTER_CREDENTIALS.md](./TESTER_CREDENTIALS.md) (Campus Enrollment Code `CAMPUS-2027` + staff Gmail credentials) with judges or testers.

---

## Repository Deliverables
| File | Description |
| :--- | :--- |
| [TESTER_CREDENTIALS.md](./TESTER_CREDENTIALS.md) | Separate judge/tester Gmail credentials, `CAMPUS-2027` enrollment code, and 3-minute verification walkthrough |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Mermaid system diagrams covering the Zero-Trust office boundary, Action-Only Proxy, and Unified Omnichannel Bus |
| [SECURITY_NOTE.md](./SECURITY_NOTE.md) | 1-page DPDP Act (2023 / May 2027 enforcement) technical compliance mapping |
| [COST_SHEET.md](./COST_SHEET.md) | Exact ₹/seat/month lean self-hosted infrastructure & telephony pass-through cost model |
| [render.yaml](./render.yaml) & [Dockerfile](./Dockerfile) | Cloud deployment blueprint and Node 24 container for Render / Railway |
| [seed.js](./seed.js) | Standalone synthetic Indian admissions database seeder (`--reset` supported) |
| [scripts/verify-security.js](./scripts/verify-security.js) | Automated 13-check zero-trust, zero-PII, device enrollment, RBAC, and audit immutability verification suite |

---

## API Surface Summary
- `GET /api/health` — Service health probe (no PII)
- `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` — Gmail + password session authentication & revocation
- `GET /api/devices/status`, `POST /api/devices/enroll`, `GET /api/devices`, `PATCH /api/devices/:deviceToken/status`, `POST /api/devices/sessions/revoke` — Real browser device enrollment, live session monitoring, and 1-click revocation
- `GET /api/leads`, `GET /api/leads/:id`, `PATCH /api/leads/:id/stage`, `POST /api/leads` — Strictly masked, RBAC-scoped lead operations
- `GET /api/notes/upcoming`, `GET /api/notes/lead/:leadId`, `POST /api/notes`, `PATCH /api/notes/:noteId` — Auto-redacting counsellor notes & follow-up reminders
- `GET /api/actions/templates`, `POST /api/actions/dispatch` — Action-Only Proxy gateway (`CALL`, `WHATSAPP`, `SMS`, `EMAIL`)
- `POST /api/gateway/ingest`, `GET /api/gateway/leads-index` — Unified 7-channel normalized ingestion bus + local PII redactor
- `GET /api/team/overview`, `POST /api/team/round-robin`, `POST /api/team/reassign` — Team Lead queue & allocation APIs
- `GET /api/export/csv`, `GET /api/export/json`, `POST /api/export/bulk` — Unconditional HTTP 403 anti-exfiltration traps
- `GET /api/audit`, `GET /api/audit/verify`, `POST /api/audit/client-event` — Manager immutable hash-chained audit console
- `GET /api/analytics` — Conversion funnel, channel distribution, and security posture telemetry
