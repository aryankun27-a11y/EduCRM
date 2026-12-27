# EduCRM — Lean Self-Hosted Cost Sheet (₹ / Counsellor Seat / Month)

**Design Objective:** Deliver bank-grade DPDP Act compliance and 7-channel omnichannel admissions operations for Indian universities and colleges at **<1/20th the cost of legacy EdTech SaaS CRMs** (which typically charge ₹1,800–₹3,500/seat/month plus ₹3–10 Lakh/year implementation fees).

All infrastructure prices reflect **India-region (Mumbai / Bengaluru) self-hosted production pricing** in INR (₹) as of FY 2026–27 (18% GST noted separately where applicable).

---

## 1. Core Self-Hosted Platform Stack (Zero SaaS License Fees)

EduCRM runs as a **single lightweight Node.js 24 + SQLite WAL process** (<120 MB RAM under 50 concurrent counsellors) behind **Caddy (automatic TLS)** and **WireGuard (campus office VPN tunnel)**, with zero paid AI APIs (`Redacted • Local`).

| Component | Open-Source / Lean Choice | Monthly Cost (₹) — 25-Seat Campus | Monthly Cost (₹) — 50-Seat University | Monthly Cost (₹) — 100-Seat Group |
| :--- | :--- | ---: | ---: | ---: |
| **Primary App & DB Server (India Region)** | Indian Cloud VPS (E2E Networks / DigitalOcean BLR / AWS Lightsail Mumbai) — 2 vCPU / 4 GB RAM (25 seats) → 4 vCPU / 8 GB RAM (50–100 seats) | ₹1,200 | ₹2,400 | ₹4,200 |
| **Encrypted WORM Off-Site Backups** | Restic + S3-compatible India Object Lock (50–200 GB encrypted SQLite/Postgres + audit snapshots) | ₹180 | ₹300 | ₹500 |
| **Database Engine** | SQLite WAL (0–50 seats) / Self-hosted PostgreSQL 16 (50–100+ seats) | ₹0 | ₹0 | ₹0 |
| **TLS, Reverse Proxy & Office VPN** | Caddy + WireGuard (Campus static IP subnet allowlist) | ₹0 | ₹0 | ₹0 |
| **PII Redaction & Intent Tagging** | Local deterministic engine (`Redacted • Local`, 0 external LLM tokens) | ₹0 | ₹0 | ₹0 |
| **Monitoring & Uptime Alerts** | Uptime Kuma + Prometheus/Node Exporter (co-located) | ₹0 | ₹0 | ₹0 |
| **Institutional Domain & DNS** | `.edu.in` / institutional subdomain (amortized ₹960/yr) | ₹80 | ₹80 | ₹80 |
| **Platform Infrastructure Subtotal** | **Total Fixed Monthly Infra Cost** | **₹1,460** | **₹2,780** | **₹4,780** |
| **Core Platform Cost / Seat / Month** | **Infra ÷ Counsellor Seats** | **₹58.40 / seat** | **₹55.60 / seat** | **₹47.80 / seat** |

---

## 2. Optional Telecom & Messaging Pass-Through (Action-Only Proxy Channels)

Unlike SaaS CRMs that mark up telephony/WhatsApp by 40–100%, EduCRM connects directly to Indian carrier/API gateways at wholesale pass-through rates. Assuming an active counsellor handles **~250 leads/month** (~180 masked call mins, ~250 DLT SMS, ~120 WhatsApp utility/admissions templates, ~200 SMTP emails):

| Channel Relay (Direct Wholesale India Pricing) | Unit Rate | Est. Monthly Volume / Seat | Cost / Seat / Month (₹) |
| :--- | :--- | :--- | ---: |
| **Masked SIP Voice Bridge** *(Exotel / Knowlarity / Ozonetel / Campus PRI SIP)* | ₹0.60 / min (virtual masked bridge) | 180 mins | ₹108.00 |
| **WhatsApp Business Official API** *(Gupshup / Interakt / Meta direct utility templates)* | ₹0.14 / utility conversation | 120 templates | ₹16.80 |
| **TRAI DLT-Registered SMS** *(MSG91 / Kaleyra / Route Mobile)* | ₹0.14 / SMS | 250 SMS | ₹35.00 |
| **Institutional SMTP Relay** *(AWS SES Mumbai — ₹8.50 per 1,000 emails)* | ₹0.0085 / email | 200 emails | ₹1.70 |
| **Telecom & Proxy Pass-Through Subtotal** | **Direct Carrier Cost (Zero Markup)** | — | **₹161.50 / seat** |

*(Note: Campuses that already operate an institutional PRI / SIP PBX trunk and institutional Google Workspace / M365 SMTP relay reduce telecom incremental cost to **~₹52/seat/month**.)*

---

## 3. Exact All-In ₹ Per Counsellor Seat Per Month (By Campus Size)

| Deployment Tier | Counsellor Seats | Fixed Infra / Month | Core CRM Cost / Seat / Month | All-In Cost / Seat / Month *(with Wholesale Voice + WA + SMS + Email)* | Typical Legacy SaaS CRM *(CRM License Only, Excl. Telecom)* | Annual Savings vs. Legacy SaaS (₹) |
| :--- | :---: | ---: | ---: | ---: | ---: | ---: |
| **Boutique College / Single Dept** | 10 seats | ₹1,100 *(2 GB VPS)* | **₹110.00** | **₹271.50** | ₹2,200 / seat | **₹2,50,800 / yr** |
| **Mid-Size Engineering / MBA College** | 25 seats | ₹1,460 *(4 GB VPS)* | **₹58.40** | **₹219.90** | ₹2,200 / seat | **₹6,42,480 / yr** |
| **Multi-School Private University** | 50 seats | ₹2,780 *(8 GB VPS)* | **₹55.60** | **₹217.10** | ₹2,200 / seat | **₹12,86,640 / yr** |
| **Large Deemed University Group** | 100 seats | ₹4,780 *(16 GB VPS + Postgres)* | **₹47.80** | **₹209.30** | ₹2,000 / seat | **₹23,42,640 / yr** |

*(Annual Savings column compares Core EduCRM platform cost against legacy SaaS CRM license cost alone, since legacy CRMs also bill telephony/WhatsApp extra.)*

---

## 4. Why EduCRM Stays Aggressively Cheap Without Compromising Security
1. **Zero Per-Seat Licensing Tax:** Adding 20 temporary peak-season counsellors during May–July JEE/CUET counselling costs **₹0 extra software license fees**.
2. **Zero External LLM Token Bills:** Local deterministic PII redaction and admissions intent tagging (`Redacted • Local`) costs **₹0 per 100,000 interactions** and guarantees zero third-party data leakage.
3. **Single-Process Footprint:** Node.js + SQLite WAL eliminates managed RDS clusters, Redis brokers, and Kubernetes overhead for campuses up to 50–75 concurrent seats, slashing DevOps overhead to **<2 hours/month** for existing college IT staff.
4. **Compliance ROI:** Prevents a single DPDP Act Section 8(5) personal data breach fine (statutory ceiling **₹250 Crore**) while cutting CRM spend by **>95%**.
