# EduCRM — Hackathon Judge & Tester Credentials Sheet

> **Why this sheet is separate:** EduCRM's login screen intentionally contains **zero demo shortcuts or password hints** so it mirrors a real institutional deployment. Share this sheet with judges or testers evaluating the platform.

---

## 1. Access & Device Enrollment

| Field | Value |
| :--- | :--- |
| **Live Hosted URL** | https://educrm-zero-trust.onrender.com |
| **Local Dev URL** | http://127.0.0.1:3001 |
| **Campus Enrollment Code** | `CAMPUS-2027` |
| **Shared Staff Password** | `EduCRM@2027` |

> **First-Time Browser Registration:** Every new browser/laptop is automatically assigned a unique Device ID (`DEV-WEB-XXXXXX`) and **blocked with HTTP 403** until enrolled with `CAMPUS-2027`. Once enrolled, your real browser, OS, IP, and active sessions appear live in the **Manager → Devices & Sessions** console.

---

## 2. Authorized Staff Gmail Accounts

| Role | Name | Gmail Address | Password | Access Scope |
| :--- | :--- | :--- | :--- | :--- |
| **Counsellor** | Ananya Deshmukh (`CNS-01`) | `ananya.counsellor@gmail.com` | `EduCRM@2027` | Row-isolated to her own 8 masked leads, Pipeline, Follow-ups, Action Proxy |
| **Counsellor** | Rohan Kulkarni (`CNS-02`) | `rohan.counsellor@gmail.com` | `EduCRM@2027` | Row-isolated to his own 7 masked leads (cannot access Ananya's leads — HTTP 403) |
| **Counsellor** | Priya Venkatesh (`CNS-03`) | `priya.counsellor@gmail.com` | `EduCRM@2027` | Row-isolated to her own 7 masked leads |
| **Team Lead** | Vikramaditya Nair (`TL-01`) | `vikram.teamlead@gmail.com` | `EduCRM@2027` | Full campus queue, DPDP s.6 lead capture, Round-Robin assignment, SLA escalations |
| **Manager (Director)** | Dr. Meera Subramanian (`MGR-01`) | `meera.director@gmail.com` | `EduCRM@2027` | Executive Funnel, **Live Devices & Sessions Monitor (1-click Revoke)**, Red-Flagged Alerts, SHA-256 Audit Verifier |

---

## 3. Recommended 3-Minute Security Verification Walkthrough

1. **Test Unregistered Device Block (HTTP 403):**
   - Open https://educrm-zero-trust.onrender.com in a fresh browser/incognito window.
   - Without registering, try signing in with `ananya.counsellor@gmail.com` / `EduCRM@2027`.
   - **Expected:** Genuine **HTTP 403 Sign-In Blocked — Unregistered Device** screen + `CRITICAL` immutable audit ID.

2. **Enroll Your Real Device & Sign In:**
   - Click **Back to Login & Register This Device** → switch to **Register Device**.
   - Name your laptop/browser (e.g., `Judge Laptop`), enter Campus Enrollment Code **`CAMPUS-2027`**, and click **Register & Verify Device**.
   - Sign in as **Ananya (`ananya.counsellor@gmail.com` / `EduCRM@2027`)**.

3. **Verify Zero Raw PII & Action-Only Proxy:**
   - Open **Chrome DevTools → Network → `GET /api/leads`** and confirm zero raw 10-digit phone numbers or raw emails exist anywhere in the JSON response.
   - Click **Call** or **WhatsApp** on `Aarav Sharma` to dispatch via the masked proxy without exposing contact details.
   - Open the **Notes & Follow-ups** tab and save a note containing a fake phone/email (e.g., `+91 98450 99887` or `test@gmail.com`) — watch it get scrubbed locally to `[REDACTED-PHONE]` and `[REDACTED-EMAIL]` before saving.

4. **Trigger Anti-Exfiltration & Off-Network Guards:**
   - Click **Security & Demo Lab** (top right) → click **Test CSV (403)** or **Test JSON (403)** to verify unconditional export blocking.
   - Click **Open Incoming Event Simulator** → run **PII Leak Stress Test (WhatsApp)** to watch live local PII redaction (`Redacted • Local`).
   - Toggle **Simulate Off-Network / Unregistered Device** to trigger a live HTTP 403 perimeter block.

5. **Monitor Your Real Device & Test Live Revocation (Manager):**
   - Sign in as **Dr. Meera (`meera.director@gmail.com` / `EduCRM@2027`)** (either via Logout → Login or via **Security & Demo Lab → Switch Staff Session**).
   - Open **Devices & Sessions** in the left sidebar — see **your own real browser/laptop**, OS, screen info, IP, and active session live!
   - Open **Security & Audit** → inspect the red-flagged `CRITICAL` alerts you just triggered → click **Verify SHA-256 Audit Chain** to verify 100% cryptographic integrity.
   - *(Optional Live Kill-Switch Test)* In **Devices & Sessions**, click **Revoke** on any enrolled device to instantly terminate its session and block access with HTTP 403.
