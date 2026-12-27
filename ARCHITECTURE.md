# EduCRM — Zero-Trust System Architecture

EduCRM enforces **security by construction** for Indian higher-education admissions offices: raw applicant PII never leaves the campus server boundary, all outbound communications flow through an action-only proxy, and all seven admissions channels normalize through a local PII-redacting ingestion bus before touching storage or analytics.

---

## 1. End-to-End Zero-Trust Perimeter, Proxy Gateway & Unified Ingestion Bus

```mermaid
flowchart TB
    subgraph External["External Internet & Unmanaged Devices (Untrusted Zone)"]
        ExtDevice["Off-Network Laptop / Home ISP (49.36.x.x)"]
        StudentChannels["Applicant Channels (Voice SIP, WhatsApp, DLT SMS, Email, Web Chat, Video, Walk-in Kiosk)"]
    end

    subgraph OfficeBoundary["Campus Office Network Boundary (10.24.0.0/16 • 192.168.10.0/24)"]
        Workstation["MDM-Registered Campus Workstation (DEV-BLR-ADM-xx)"]
        BrowserUI["EduCRM Operational SPA (Zero Raw PII • Diagonal Watermark • Copy Blocked)"]
        Workstation --> BrowserUI
    end

    subgraph EdgeGate["Zero-Trust API Gate (Node.js / Express Single Process)"]
        SecMiddleware["Security Gate Middleware (CIDR Allowlist + Device Token Registry)"]
        Block403["HTTP 403 Access Blocked + CRITICAL Audit Write"]
        RBAC["Role & Row-Level RBAC (Counsellor / Team Lead / Manager)"]
        ExportTrap["Anti-Exfiltration Trap (/api/export/* -> Unconditional HTTP 403)"]
        MaskSerializer["Strict Allowlist PII Masker (+91 ••••• ••310, a•••@gmail.com)"]
        ActionProxy["Action-Only Proxy Dispatcher (/api/actions/dispatch)"]
        IngestBus["Unified Omnichannel Bus (POST /api/gateway/ingest)"]
        LocalNLP["Local PII Redactor & Intent Engine (Redacted • Local, 0 External AI)"]
    end

    subgraph DataPlane["Campus Encrypted Storage (SQLite WAL • Single Server)"]
        LeadsVault[("leads Table (Raw PII Vault — Server Memory Only)")]
        TimelineDB[("interactions Table (Pre-Redacted Normalized Timeline)")]
        DeviceReg[("registered_devices & users (MDM Registry + RBAC)")]
        AuditLedger[("audit_logs (Append-Only Triggers + SHA-256 Hash Chain)")]
    end

    subgraph TelecomRelays["Approved Telecom / Messaging Relays (Server-to-Server Only)"]
        SIP["Campus SIP / Exotel Masked Voice Bridge"]
        WA["WhatsApp Business Official Template API"]
        DLT["TRAI DLT-Registered SMS Gateway"]
        SMTP["Institutional SMTP Relay"]
    end

    ExtDevice -- "Blocked at Edge" --> SecMiddleware
    BrowserUI -- "HTTPS + X-Device-Token + Office IP" --> SecMiddleware
    SecMiddleware -- "IP or Device FAIL" --> Block403
    Block403 --> AuditLedger
    SecMiddleware -- "Verify Token" --> DeviceReg
    SecMiddleware -- "IP + Device PASS" --> RBAC

    RBAC -- "Export Attempt" --> ExportTrap
    ExportTrap --> AuditLedger
    RBAC -- "Read Leads / Timeline" --> MaskSerializer
    MaskSerializer -- "Masked DTOs Only" --> BrowserUI
    LeadsVault --> MaskSerializer
    TimelineDB --> MaskSerializer

    RBAC -- "Call / WA / SMS / Email Click" --> ActionProxy
    ActionProxy -- "In-Memory Raw Contact Lookup" --> LeadsVault
    ActionProxy --> SIP
    ActionProxy --> WA
    ActionProxy --> DLT
    ActionProxy --> SMTP
    ActionProxy --> LocalNLP
    ActionProxy --> AuditLedger

    StudentChannels -- "Normalized Webhook / Kiosk Event" --> IngestBus
    IngestBus -- "Match Lead ID Internally" --> LeadsVault
    IngestBus --> LocalNLP
    LocalNLP -- "Redacted Content + Intent Tag" --> TimelineDB
    IngestBus --> AuditLedger
```

---

## 2. Masked Action-Only Proxy & Zero-PII Data Flow

```mermaid
sequenceDiagram
    autonumber
    participant C as Counsellor Browser (Office LAN)
    participant G as Zero-Trust Security Gate
    participant P as Action-Only Proxy (/api/actions/dispatch)
    participant DB as SQLite Vault & Audit Ledger
    participant R as Campus SIP / WhatsApp / DLT Relay

    C->>G: POST /api/actions/dispatch {leadId: "LD-1001", channel: "WHATSAPP", templateId}
    G->>DB: Verify Office CIDR (10.24.0.0/16) & Active Device Token (DEV-BLR-ADM-04)
    G->>G: Enforce Counsellor Row-Level RBAC (LD-1001 assigned to CNS-01?)
    G->>P: Forward Verified SecurityContext
    P->>DB: SELECT phone_raw FROM leads WHERE id = 'LD-1001' (Server RAM Only)
    P->>R: Dispatch Approved Template to phone_raw -> Returns proxyRefId (WA-TPL-49210)
    P->>P: Run Local PII Redactor + Intent Tagger (Redacted • Local)
    P->>DB: INSERT redacted interaction into interactions + Update SLA timestamps
    P->>DB: APPEND SHA-256 hash-chained PROXY_ACTION_WHATSAPP to audit_logs
    P-->>C: HTTP 200 {dispatched: true, proxyRefId, maskedTarget: "+91 ••••• ••310", auditId}
    Note over C,P: Raw phone number is NEVER serialized in JSON response, DOM, or DevTools
```

---

## 3. Trust Boundaries & Production Hardening Notes

| Boundary | Enforcement Mechanism | Demo vs. Production Mode |
| :--- | :--- | :--- |
| **Network Perimeter** | IPv4 bitwise CIDR allowlist (`server/utils/cidr.js`) | Demo supports `X-Simulated-IP` header when `ENABLE_DEMO_SIMULATION=true`; production sets `ENABLE_DEMO_SIMULATION=false` and terminates TLS at campus WireGuard/Caddy reverse proxy (`X-Real-IP`). |
| **Device Identity** | `registered_devices` SQLite registry (`status = 'ACTIVE'`) | Production binds `X-Device-Token` to client mTLS certificates issued via institutional MDM (Intune / Fleet / Jamf). |
| **Client PII Isolation** | Allowlist serializer (`serializeLead`) + no raw PII search columns | Zero raw phones/emails in JSON responses; `Cache-Control: no-store` prevents browser disk caching. |
| **Audit Immutability** | SQLite `BEFORE UPDATE` & `BEFORE DELETE` `RAISE(ABORT)` triggers + SHA-256 hash chain | Production pairs local WAL SQLite with hourly append-only encrypted snapshots to WORM S3/Object Lock storage in an Indian region (`ap-south-1` Mumbai). |
| **Local Intelligence** | Deterministic Node.js regex redactor + admissions intent classifier | Zero external LLM/SaaS API keys required; zero cross-border student data transfer. |
