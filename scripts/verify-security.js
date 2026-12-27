#!/usr/bin/env node
/**
 * EduCRM Automated Zero-Trust, Zero-PII, RBAC & Audit Immutability Verification Suite
 * Runs against an isolated temporary SQLite DB so the live workspace database remains untouched.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Point DB_PATH to isolated verification DB before loading app modules
const testDbPath = path.join(__dirname, '..', 'data', 'verify-test.db');
process.env.DB_PATH = testDbPath;
process.env.ENABLE_DEMO_SIMULATION = 'true';

const { createApp } = require('../server/index');
const { getDb, closeDb } = require('../server/db');
const { seedDatabase } = require('../seed');

const OFFICE_HEADERS = {
  CNS1: {
    'X-Demo-User-Id': 'USR-CNS-01',
    'X-Simulated-IP': '10.24.16.42',
    'X-Device-Token': 'DEV-BLR-ADM-04',
  },
  TL: {
    'X-Demo-User-Id': 'USR-TL-01',
    'X-Simulated-IP': '10.24.18.14',
    'X-Device-Token': 'DEV-BLR-TL-02',
  },
  MGR: {
    'X-Demo-User-Id': 'USR-MGR-01',
    'X-Simulated-IP': '10.24.20.10',
    'X-Device-Token': 'DEV-BLR-MGR-01',
  },
};

function cleanupTestDb() {
  closeDb();
  for (const suffix of ['', '-wal', '-shm']) {
    const f = `${testDbPath}${suffix}`;
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
}

async function runTests() {
  cleanupTestDb();
  seedDatabase({ reset: true });

  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  let passed = 0;
  async function test(name, fn) {
    try {
      await fn();
      passed += 1;
      console.log(`  [PASS] ${name}`);
    } catch (err) {
      console.error(`  [FAIL] ${name}`);
      console.error(`         ${err.message}`);
      throw err;
    }
  }

  async function apiFetch(route, { method = 'GET', headers = {}, body } = {}) {
    const res = await fetch(`${baseUrl}${route}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, headers: res.headers, text, json };
  }

  console.log('\n=== EduCRM Zero-Trust & DPDP Security Verification Suite ===');

  try {
    // Gather all raw PII directly from SQLite to assert ZERO leaks across every HTTP response
    const db = getDb();
    const rawRows = db.prepare('SELECT phone_raw, email_raw, guardian_phone_raw FROM leads').all();
    const rawSecrets = [];
    for (const r of rawRows) {
      const pDigits = r.phone_raw.replace(/\D/g, '').slice(-10);
      rawSecrets.push(pDigits, r.phone_raw, r.email_raw.toLowerCase());
      if (r.guardian_phone_raw) {
        rawSecrets.push(r.guardian_phone_raw.replace(/\D/g, '').slice(-10), r.guardian_phone_raw);
      }
    }

    function assertZeroRawPii(responseText, contextLabel) {
      const lower = responseText.toLowerCase();
      for (const secret of rawSecrets) {
        assert.ok(
          !lower.includes(secret.toLowerCase()),
          `RAW PII LEAK detected in ${contextLabel}: leaked "${secret}"`
        );
      }
    }

    await test('1. Health endpoint and built SPA serve HTTP 200 without student data', async () => {
      const health = await apiFetch('/api/health');
      assert.equal(health.status, 200);
      assert.equal(health.json.dpdpComplianceMode, 'ENFORCED');

      const spa = await apiFetch('/');
      assert.equal(spa.status, 200);
      assert.ok(spa.text.includes('EduCRM'));
    });

    await test('2. Device & Network Gate blocks Off-Network + Unregistered Device with HTTP 403 & logs audit', async () => {
      const res = await apiFetch('/api/leads', {
        headers: {
          'X-Demo-User-Id': 'USR-CNS-01',
          'X-Simulated-IP': '49.36.142.88',
          'X-Device-Token': 'DEV-UNKNOWN-EXT',
        },
      });
      assert.equal(res.status, 403);
      assert.equal(res.json.blocked, true);
      assert.equal(res.json.code, 'BLOCKED_OFF_NETWORK_AND_DEVICE');
      assert.equal(res.json.checks.ipAllowlist.passed, false);
      assert.equal(res.json.checks.deviceRegistry.passed, false);
      assert.ok(res.json.auditId.startsWith('AUD-'));
    });

    await test('3. Device & Network Gate blocks Revoked Device even from valid Office IP (HTTP 403)', async () => {
      const res = await apiFetch('/api/leads', {
        headers: {
          'X-Demo-User-Id': 'USR-CNS-01',
          'X-Simulated-IP': '10.24.16.42',
          'X-Device-Token': 'DEV-BLR-OLD-11',
        },
      });
      assert.equal(res.status, 403);
      assert.equal(res.json.code, 'BLOCKED_UNREGISTERED_DEVICE');
      assert.equal(res.json.checks.ipAllowlist.passed, true);
      assert.equal(res.json.checks.deviceRegistry.passed, false);
    });

    await test('4. Device & Network Gate blocks Off-Network IP even with valid Device Token (HTTP 403)', async () => {
      const res = await apiFetch('/api/leads', {
        headers: {
          'X-Demo-User-Id': 'USR-CNS-01',
          'X-Simulated-IP': '103.87.142.19',
          'X-Device-Token': 'DEV-BLR-ADM-04',
        },
      });
      assert.equal(res.status, 403);
      assert.equal(res.json.code, 'BLOCKED_OFF_NETWORK_ACCESS');
      assert.equal(res.json.checks.ipAllowlist.passed, false);
      assert.equal(res.json.checks.deviceRegistry.passed, true);
    });

    await test('5. Zero Raw PII on Client across ALL operational API responses & hardened headers', async () => {
      const endpoints = [
        { route: '/api/leads', headers: OFFICE_HEADERS.MGR },
        { route: '/api/leads/LD-1001', headers: OFFICE_HEADERS.CNS1 },
        { route: '/api/gateway/leads-index', headers: OFFICE_HEADERS.MGR },
        { route: '/api/analytics', headers: OFFICE_HEADERS.MGR },
        { route: '/api/audit', headers: OFFICE_HEADERS.MGR },
      ];
      for (const ep of endpoints) {
        const res = await apiFetch(ep.route, { headers: ep.headers });
        assert.equal(res.status, 200, `Expected 200 on ${ep.route}`);
        assert.equal(res.headers.get('x-zero-trust-perimeter'), 'ENFORCED');
        assert.ok(res.headers.get('x-pii-policy').includes('ZERO-RAW-CLIENT-PII'));
        assertZeroRawPii(res.text, ep.route);
      }

      const lead1 = await apiFetch('/api/leads/LD-1001', { headers: OFFICE_HEADERS.CNS1 });
      assert.equal(lead1.json.lead.maskedPhone, '+91 ••••• ••310');
      assert.equal(lead1.json.lead.maskedEmail, 'a•••@gmail.com');
    });

    await test('6. Action-Only Proxy dispatches Call/WhatsApp/SMS/Email without exposing raw contact info', async () => {
      for (const ch of ['CALL', 'WHATSAPP', 'SMS', 'EMAIL']) {
        const res = await apiFetch('/api/actions/dispatch', {
          method: 'POST',
          headers: OFFICE_HEADERS.CNS1,
          body: { leadId: 'LD-1001', channel: ch },
        });
        assert.equal(res.status, 200);
        assert.equal(res.json.dispatched, true);
        assert.ok(res.json.proxyRefId);
        assert.ok(res.json.auditId);
        assertZeroRawPii(res.text, `POST /api/actions/dispatch (${ch})`);
      }
    });

    await test('7. Anti-Exfiltration blocks bulk CSV & JSON exports with HTTP 403 and CRITICAL audit logs', async () => {
      const csv = await apiFetch('/api/export/csv', { headers: OFFICE_HEADERS.CNS1 });
      assert.equal(csv.status, 403);
      assert.equal(csv.json.code, 'EXPORT_BLOCKED_ANTI_EXFILTRATION');
      assert.ok(csv.json.auditId);

      const js = await apiFetch('/api/export/json', { headers: OFFICE_HEADERS.MGR });
      assert.equal(js.status, 403);
      assert.equal(js.json.code, 'EXPORT_BLOCKED_ANTI_EXFILTRATION');
      assert.ok(js.json.auditId);
    });

    await test('8. Unified Omnichannel Gateway (/api/gateway/ingest) redacts raw PII locally & tags intent', async () => {
      const res = await apiFetch('/api/gateway/ingest', {
        method: 'POST',
        headers: OFFICE_HEADERS.CNS1,
        body: {
          leadId: 'LD-1001',
          channel: 'WHATSAPP',
          direction: 'INBOUND',
          content:
            'Please email scholarship form to secret.student99@gmail.com or call +91 98450 99887. Aadhaar 4512 8890 1234 attached.',
        },
      });
      assert.equal(res.status, 201);
      assert.equal(res.json.ingested, true);
      assert.equal(res.json.redactionReport.processingBadge, 'Redacted • Local');
      assert.equal(res.json.redactionReport.piiRedactedCount, 3);
      assert.equal(res.json.redactionReport.externalAiCallsMade, 0);
      assert.equal(res.json.interaction.intentTag, 'SCHOLARSHIP_INQUIRY');
      assert.ok(res.json.interaction.redactedContent.includes('[REDACTED-EMAIL]'));
      assert.ok(res.json.interaction.redactedContent.includes('[REDACTED-PHONE]'));
      assert.ok(res.json.interaction.redactedContent.includes('[REDACTED-AADHAAR]'));
      assert.ok(!res.text.includes('secret.student99@gmail.com'));
      assert.ok(!res.text.includes('98450 99887'));
      assert.ok(!res.text.includes('4512 8890 1234'));
    });

    await test('9. Strict RBAC isolates Counsellor rows and blocks Manager/Team Lead endpoints', async () => {
      const cnsLeads = await apiFetch('/api/leads', { headers: OFFICE_HEADERS.CNS1 });
      assert.equal(cnsLeads.status, 200);
      assert.ok(cnsLeads.json.leads.every((l) => l.assignedCounsellorId === 'USR-CNS-01'));

      // LD-1009 belongs to USR-CNS-02
      const forbiddenLead = await apiFetch('/api/leads/LD-1009', { headers: OFFICE_HEADERS.CNS1 });
      assert.equal(forbiddenLead.status, 403);
      assert.equal(forbiddenLead.json.error, 'RBAC_FORBIDDEN');

      // Counsellor cannot access Manager audit log
      const forbiddenAudit = await apiFetch('/api/audit', { headers: OFFICE_HEADERS.CNS1 });
      assert.equal(forbiddenAudit.status, 403);

      // Counsellor cannot trigger Team Lead round-robin
      const forbiddenRr = await apiFetch('/api/team/round-robin', {
        method: 'POST',
        headers: OFFICE_HEADERS.CNS1,
      });
      assert.equal(forbiddenRr.status, 403);
    });

    await test('10. Team Lead DPDP Consent gate on Lead Capture + Round-Robin Allocation', async () => {
      const noConsent = await apiFetch('/api/leads', {
        method: 'POST',
        headers: OFFICE_HEADERS.TL,
        body: {
          fullName: 'Test Student',
          phoneRaw: '+91 99001 12233',
          emailRaw: 'test.student@gmail.com',
          city: 'Pune',
          state: 'Maharashtra',
          programInterest: 'B.Tech Computer Science',
          dpdpConsentGranted: false,
        },
      });
      assert.equal(noConsent.status, 400);
      assert.equal(noConsent.json.error, 'DPDP_CONSENT_REQUIRED');

      const withConsent = await apiFetch('/api/leads', {
        method: 'POST',
        headers: OFFICE_HEADERS.TL,
        body: {
          fullName: 'Vedant Deshmukh',
          phoneRaw: '+91 99001 12233',
          emailRaw: 'vedant.d@gmail.com',
          city: 'Pune',
          state: 'Maharashtra',
          programInterest: 'B.Tech Computer Science',
          autoAssignRoundRobin: false,
          dpdpConsentGranted: true,
        },
      });
      assert.equal(withConsent.status, 201);
      assert.equal(withConsent.json.lead.maskedPhone, '+91 ••••• ••233');
      assert.equal(withConsent.json.lead.maskedEmail, 'v•••@gmail.com');
      assert.ok(!withConsent.text.includes('99001'));

      const rr = await apiFetch('/api/team/round-robin', {
        method: 'POST',
        headers: OFFICE_HEADERS.TL,
      });
      assert.equal(rr.status, 200);
      assert.ok(rr.json.allocatedCount >= 4);
    });

    await test('11. Gmail + Password Login, Session Binding, Logout Revocation & Auto-Redacting Notes', async () => {
      // Wrong password must return 401
      const badLogin = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'X-Simulated-IP': '10.24.16.42',
          'X-Device-Token': 'DEV-BLR-ADM-04',
        },
        body: { email: 'ananya.counsellor@gmail.com', password: 'WrongPassword!' },
      });
      assert.equal(badLogin.status, 401);

      // Off-network login must be blocked with HTTP 403
      const offNetLogin = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'X-Simulated-IP': '49.36.142.88',
          'X-Device-Token': 'DEV-UNKNOWN-EXT',
        },
        body: { email: 'ananya.counsellor@gmail.com', password: 'EduCRM@2027' },
      });
      assert.equal(offNetLogin.status, 403);
      assert.equal(offNetLogin.json.blocked, true);

      // Valid Gmail + Password login returns Bearer session token
      const loginRes = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'X-Simulated-IP': '10.24.16.42',
          'X-Device-Token': 'DEV-BLR-ADM-04',
        },
        body: { email: 'ananya.counsellor@gmail.com', password: 'EduCRM@2027' },
      });
      assert.equal(loginRes.status, 200);
      assert.ok(loginRes.json.token);
      assert.equal(loginRes.json.user.email, 'ananya.counsellor@gmail.com');

      const sessionHeaders = {
        Authorization: `Bearer ${loginRes.json.token}`,
        'X-Simulated-IP': '10.24.16.42',
        'X-Device-Token': 'DEV-BLR-ADM-04',
      };

      // Session works for protected APIs
      const meLeads = await apiFetch('/api/leads', { headers: sessionHeaders });
      assert.equal(meLeads.status, 200);

      // Creating a note containing accidental PII scrubs it locally before saving
      const noteRes = await apiFetch('/api/notes', {
        method: 'POST',
        headers: sessionHeaders,
        body: {
          leadId: 'LD-1001',
          content: 'Parent asked to call +91 98451 11223 or email parent.private@gmail.com tomorrow.',
          followUpAt: new Date(Date.now() + 7200 * 1000).toISOString(),
          followUpLabel: 'Follow up with parent on scholarship',
        },
      });
      assert.equal(noteRes.status, 201);
      assert.equal(noteRes.json.redactionReport.piiRedactedCount, 2);
      assert.ok(noteRes.json.note.redactedNote.includes('[REDACTED-PHONE]'));
      assert.ok(noteRes.json.note.redactedNote.includes('[REDACTED-EMAIL]'));
      assert.ok(!noteRes.text.includes('98451 11223'));
      assert.ok(!noteRes.text.includes('parent.private@gmail.com'));

      // Logout revokes session token immediately
      const logoutRes = await apiFetch('/api/auth/logout', {
        method: 'POST',
        headers: sessionHeaders,
      });
      assert.equal(logoutRes.status, 200);

      const afterLogout = await apiFetch('/api/leads', { headers: sessionHeaders });
      assert.equal(afterLogout.status, 401);
    });

    await test('12. Real Browser Device Enrollment (CAMPUS-2027), Live Session Tracking & Instant Revocation', async () => {
      const freshDeviceToken = 'DEV-WEB-99AA11';

      // Unregistered device status reports UNREGISTERED
      const preStatus = await apiFetch('/api/devices/status', {
        headers: { 'X-Device-Token': freshDeviceToken, 'X-Simulated-IP': '10.24.16.42' },
      });
      assert.equal(preStatus.status, 200);
      assert.equal(preStatus.json.registered, false);

      // Login on unregistered device is genuinely blocked (HTTP 403)
      const blockedLogin = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'X-Device-Token': freshDeviceToken, 'X-Simulated-IP': '10.24.16.42' },
        body: { email: 'ananya.counsellor@gmail.com', password: 'EduCRM@2027' },
      });
      assert.equal(blockedLogin.status, 403);
      assert.equal(blockedLogin.json.code, 'BLOCKED_UNREGISTERED_DEVICE');

      // Wrong enrollment code is rejected with HTTP 403
      const badCode = await apiFetch('/api/devices/enroll', {
        method: 'POST',
        headers: { 'X-Simulated-IP': '10.24.16.42' },
        body: {
          deviceToken: freshDeviceToken,
          deviceName: 'Judge Test Laptop',
          enrollmentCode: 'WRONG-CODE',
        },
      });
      assert.equal(badCode.status, 403);
      assert.equal(badCode.json.error, 'INVALID_ENROLLMENT_CODE');

      // Valid CAMPUS-2027 enrollment registers the device
      const enrolled = await apiFetch('/api/devices/enroll', {
        method: 'POST',
        headers: { 'X-Simulated-IP': '10.24.16.42' },
        body: {
          deviceToken: freshDeviceToken,
          deviceName: 'Judge Test Laptop',
          campusZone: 'Demo Booth',
          browserInfo: 'Chrome on Windows',
          screenInfo: '1920x1080 • Asia/Kolkata',
          enrollmentCode: 'CAMPUS-2027',
        },
      });
      assert.equal(enrolled.status, 201);
      assert.equal(enrolled.json.enrolled, true);
      assert.equal(enrolled.json.device.deviceToken, freshDeviceToken);

      // Sign in on the newly enrolled device succeeds and tracks real session
      const devLogin = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'X-Device-Token': freshDeviceToken, 'X-Simulated-IP': '10.24.16.42' },
        body: { email: 'ananya.counsellor@gmail.com', password: 'EduCRM@2027' },
      });
      assert.equal(devLogin.status, 200);
      assert.equal(devLogin.json.activeDevice.deviceToken, freshDeviceToken);

      const devHeaders = {
        Authorization: `Bearer ${devLogin.json.token}`,
        'X-Device-Token': freshDeviceToken,
        'X-Simulated-IP': '10.24.16.42',
      };

      // Manager sees the real enrolled device and active session in /api/devices
      const mgrDevices = await apiFetch('/api/devices', { headers: OFFICE_HEADERS.MGR });
      assert.equal(mgrDevices.status, 200);
      assert.ok(mgrDevices.json.devices.some((d) => d.deviceToken === freshDeviceToken && d.status === 'ACTIVE'));
      assert.ok(mgrDevices.json.activeSessions.some((s) => s.deviceToken === freshDeviceToken));

      // Manager revokes the device -> immediately kills session and blocks next request (HTTP 403)
      const revokeRes = await apiFetch(`/api/devices/${freshDeviceToken}/status`, {
        method: 'PATCH',
        headers: OFFICE_HEADERS.MGR,
        body: { status: 'REVOKED' },
      });
      assert.equal(revokeRes.status, 200);
      assert.equal(revokeRes.json.device.status, 'REVOKED');
      assert.ok(revokeRes.json.revokedSessionsCount >= 1);

      const blockedAfterRevoke = await apiFetch('/api/leads', { headers: devHeaders });
      assert.equal(blockedAfterRevoke.status, 403);

      // Revoked device cannot self-enroll around Manager revocation
      const reEnrollBlocked = await apiFetch('/api/devices/enroll', {
        method: 'POST',
        headers: { 'X-Simulated-IP': '10.24.16.42' },
        body: {
          deviceToken: freshDeviceToken,
          deviceName: 'Bypass Attempt',
          enrollmentCode: 'CAMPUS-2027',
        },
      });
      assert.equal(reEnrollBlocked.status, 403);
      assert.equal(reEnrollBlocked.json.error, 'DEVICE_REVOKED');
    });

    await test('13. SQLite Immutability Triggers abort UPDATE/DELETE & SHA-256 Hash Chain verifies 100%', async () => {
      assert.throws(
        () => db.prepare("UPDATE audit_logs SET action = 'TAMPERED' WHERE seq = 1").run(),
        /IMMUTABLE_AUDIT_LOG/
      );
      assert.throws(
        () => db.prepare('DELETE FROM audit_logs WHERE seq = 1').run(),
        /IMMUTABLE_AUDIT_LOG/
      );

      const verifyRes = await apiFetch('/api/audit/verify', { headers: OFFICE_HEADERS.MGR });
      assert.equal(verifyRes.status, 200);
      assert.equal(verifyRes.json.valid, true);
      assert.equal(verifyRes.json.verifiedCount, verifyRes.json.totalEntries);
      assert.ok(verifyRes.json.totalEntries >= 20);
    });

    console.log(`\nALL ${passed} SECURITY & FUNCTIONAL CHECKS PASSED!\n`);
  } finally {
    server.close();
    cleanupTestDb();
  }
}

runTests().catch((err) => {
  console.error('\nVerification failed:', err);
  process.exit(1);
});
