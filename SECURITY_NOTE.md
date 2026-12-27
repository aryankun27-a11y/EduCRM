# EduCRM Security & DPDP Act (2023 / May 2027) Compliance Note

**Document Scope:** 1-Page Executive Control Mapping for Indian Higher Education Admissions  
**Applicable Law:** Digital Personal Data Protection (DPDP) Act, 2023 & DPDP Rules (full enforcement effective May 2027)  
**Institutional Role:** Data Fiduciary (University / College Admissions Office) processing Personal Data of Data Principals (Prospective Students & Guardians, including minors under Section 9)

---

## 1. Threat Model in Indian Higher-Education Admissions
Indian admissions cells routinely handle 5,000–100,000+ high-value prospective student records per cycle across temporary seasonal counsellors, outsourced calling desks, and branch offices. Historically, bulk CSV exports, personal-phone WhatsApp forwarding, and shared SaaS logins have led to widespread coaching/competitor data leaks. Under the **DPDP Act Schedule**, failure to maintain **Reasonable Security Safeguards** to prevent a Personal Data Breach carries statutory penalties of **up to ₹250 Crore**.

EduCRM eliminates structural data-leak pathways by ensuring **counsellors can operate at full speed without ever possessing raw student contact data**.

---

## 2. Direct Mapping: DPDP Act Provisions → EduCRM Technical Controls

| DPDP Act Provision | Legal Obligation on Institution | Implemented EduCRM Technical Control | Evidence / Verification Path |
| :--- | :--- | :--- | :--- |
| **Section 4 & 6** *(Lawful Purpose & Verifiable Consent)* | Process applicant personal data only with free, specific, informed, unconditional consent for a clear purpose. | Lead capture API (`POST /api/leads`) enforces mandatory `dpdpConsentGranted = true` (rejects with HTTP `400 DPDP_CONSENT_REQUIRED`), storing immutable consent timestamp and explicit purpose (`Admissions Counselling & Application Processing`). | `leads.dpdp_consent_timestamp`, `dpdp_purpose`, Manager Dashboard DPDP Coverage KPI (`100%`). |
| **Section 8(5)** *(Reasonable Security Safeguards)* | Protect personal data in possession/control by taking reasonable security safeguards to prevent personal data breaches. | **1. Zero-Trust Perimeter Gate:** Bitwise IPv4 CIDR allowlist + active campus MDM device token required on every `/api/*` request (else HTTP `403`).<br>**2. Zero Raw Client PII:** Strict server-side allowlist serializer masks all phones (`+91 ••••• ••310`) and emails (`a•••@gmail.com`); raw contact fields cannot be searched or returned.<br>**3. Action-Only Proxy:** Call/WhatsApp/SMS/Email dispatched via server-side relays (`POST /api/actions/dispatch`) without revealing contact numbers.<br>**4. Anti-Exfiltration:** Bulk CSV/JSON exports unconditionally return HTTP `403`; `user-select: none`, clipboard copy interception, `@media print` blocking, and live diagonal counsellor/IP/timestamp watermarking deter screen capture. | `server/middleware/securityGate.js`, `server/utils/piiMasker.js`, `server/routes/export.js`, `npm run verify`. |
| **Section 8(6) & DPDP Rules** *(Breach Detection, Forensics & Audit Retention)* | Maintain tamper-evident access logs sufficient to detect unauthorized access and notify the Data Protection Board of India & affected principals upon breach. | **Append-Only Immutable Audit Ledger:** SQLite `BEFORE UPDATE` and `BEFORE DELETE` triggers abort log modification at the engine level, reinforced by a sequential **SHA-256 cryptographic hash chain**. Every lead view, proxy action, stage change, RBAC denial, blocked export, and off-network attempt is logged with timestamp, actor, role, device token, and source IP. | `audit_logs` table, `GET /api/audit/verify` cryptographic chain verifier, Manager Red-Flagged Alert Console. |
| **Section 8(7)** *(Storage Limitation & Purpose Erasure)* | Erase personal data when the specified admissions purpose is no longer served or consent is withdrawn. | Every lead carries an explicit `dpdp_retention_until` expiry date (default 12 months post-intake cycle) enabling automated scheduled anonymization/purging of `phone_raw` and `email_raw` while preserving anonymized funnel counts. | `leads.dpdp_retention_until` schema field. |
| **Section 8(1) & 16** *(Data Minimization & Cross-Border Transfer Risk)* | Avoid unnecessary sharing of raw personal data with external processors or unvetted AI APIs. | Unified omnichannel ingestion (`POST /api/gateway/ingest`) executes **100% local PII redaction** (scrubbing phones, emails, Aadhaar, and PAN into `[REDACTED-*]` tokens) and **100% local intent tagging** (`Redacted • Local`). **Zero bytes** of student text or PII are transmitted to third-party LLM APIs. | `server/utils/localIntentEngine.js`, `externalAiBytesSent: 0` metric. |
| **Section 9** *(Processing Personal Data of Children / Minors <18)* | Apply heightened safeguards and guardian involvement for undergraduate applicants under 18. | Guardian name and masked guardian mobile are tracked separately; no behavioural tracking, ad-tech retargeting, or third-party analytics pixels exist in the operational SPA. | `leads.guardian_name`, `guardian_phone_raw` (masked server-side), zero third-party client scripts. |

---

## 3. Operational Hardening Checklist for Campus Go-Live
1. Set `ENABLE_DEMO_SIMULATION=false` in `.env` so IP resolution trusts only the campus WireGuard / Caddy reverse proxy.
2. Provision SQLite disk volume with **LUKS full-disk encryption** (AES-256) and nightly encrypted Restic backups to an **Indian region (Mumbai / Hyderabad)** immutable object bucket (Object Lock / WORM).
3. Issue short-lived client certificates (mTLS) via campus MDM bound to `registered_devices.device_token`; revoke lost laptops in one click (`status = 'REVOKED'`).
4. Route institutional OIDC/SSO (Google Workspace for Education / Microsoft Entra ID) into `req.securityContext.user` with mandatory hardware/TOTP MFA.
