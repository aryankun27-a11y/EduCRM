const crypto = require('node:crypto');
const { redactFreeText } = require('./piiMasker');

const GENESIS_HASH = '0'.repeat(64);

function computeEntryHash(prevHash, payload) {
  const canonical = [
    prevHash,
    payload.timestamp,
    payload.user_id,
    payload.user_name,
    payload.role,
    payload.device_id,
    payload.ip_address,
    payload.action,
    payload.severity,
    payload.target_lead_id || '',
    payload.endpoint,
    String(payload.http_status),
    payload.details_json,
  ].join('|');

  return crypto.createHash('sha256').update(canonical).digest('hex');
}

function sanitizeDetails(details) {
  if (!details) return '{}';
  const str = typeof details === 'string' ? details : JSON.stringify(details);
  const { redactedText } = redactFreeText(str);
  return redactedText;
}

function writeAuditLog(
  db,
  {
    timestamp = new Date().toISOString(),
    userId = 'UNKNOWN',
    userName = 'Unauthenticated Actor',
    role = 'UNKNOWN',
    deviceId = 'UNREGISTERED',
    ipAddress = '0.0.0.0',
    action,
    severity = 'INFO',
    targetLeadId = null,
    endpoint = '/',
    httpStatus = 200,
    details = {},
  }
) {
  const prevRow = db.prepare('SELECT seq, entry_hash FROM audit_logs ORDER BY seq DESC LIMIT 1').get();
  const prevHash = prevRow ? prevRow.entry_hash : GENESIS_HASH;
  const nextSeq = prevRow ? prevRow.seq + 1 : 1;
  const id = `AUD-${String(nextSeq).padStart(5, '0')}`;
  const detailsJson = sanitizeDetails(details);

  const payload = {
    timestamp,
    user_id: userId,
    user_name: userName,
    role,
    device_id: deviceId,
    ip_address: ipAddress,
    action,
    severity,
    target_lead_id: targetLeadId,
    endpoint,
    http_status: httpStatus,
    details_json: detailsJson,
  };

  const entryHash = computeEntryHash(prevHash, payload);

  db.prepare(
    `INSERT INTO audit_logs (
      id, timestamp, user_id, user_name, role, device_id, ip_address,
      action, severity, target_lead_id, endpoint, http_status, details_json,
      prev_hash, entry_hash
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    payload.timestamp,
    payload.user_id,
    payload.user_name,
    payload.role,
    payload.device_id,
    payload.ip_address,
    payload.action,
    payload.severity,
    payload.target_lead_id,
    payload.endpoint,
    payload.http_status,
    payload.details_json,
    prevHash,
    entryHash
  );

  return {
    id,
    seq: nextSeq,
    ...payload,
    prev_hash: prevHash,
    entry_hash: entryHash,
  };
}

function verifyAuditChain(db) {
  const rows = db.prepare('SELECT * FROM audit_logs ORDER BY seq ASC').all();
  let expectedPrev = GENESIS_HASH;
  let verifiedCount = 0;

  for (const row of rows) {
    if (row.prev_hash !== expectedPrev) {
      return {
        valid: false,
        totalEntries: rows.length,
        verifiedCount,
        brokenAtSeq: row.seq,
        brokenId: row.id,
        reason: 'PREV_HASH_MISMATCH',
      };
    }

    const recomputed = computeEntryHash(row.prev_hash, row);
    if (recomputed !== row.entry_hash) {
      return {
        valid: false,
        totalEntries: rows.length,
        verifiedCount,
        brokenAtSeq: row.seq,
        brokenId: row.id,
        reason: 'ENTRY_HASH_TAMPERED',
      };
    }

    expectedPrev = row.entry_hash;
    verifiedCount += 1;
  }

  return {
    valid: true,
    totalEntries: rows.length,
    verifiedCount,
    brokenAtSeq: null,
    latestHash: expectedPrev,
    verifiedAt: new Date().toISOString(),
  };
}

module.exports = {
  GENESIS_HASH,
  writeAuditLog,
  verifyAuditChain,
};
