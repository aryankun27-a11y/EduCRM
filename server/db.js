const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const config = require('./config');

let dbInstance = null;

function ensureSchema(db) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      employee_code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('COUNSELLOR', 'TEAM_LEAD', 'MANAGER')),
      department TEXT NOT NULL,
      campus TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      device_token TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      revoked_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS registered_devices (
      device_token TEXT PRIMARY KEY,
      asset_tag TEXT NOT NULL,
      hostname TEXT NOT NULL,
      campus_zone TEXT NOT NULL,
      registered_ip TEXT NOT NULL,
      last_ip TEXT,
      user_agent TEXT,
      screen_info TEXT,
      enrollment_method TEXT NOT NULL DEFAULT 'MDM_PRESEEDED',
      assigned_user_id TEXT REFERENCES users(id),
      last_user_name TEXT,
      last_user_email TEXT,
      status TEXT NOT NULL CHECK(status IN ('ACTIVE', 'REVOKED')),
      registered_at TEXT NOT NULL,
      last_seen_at TEXT,
      revoked_at TEXT,
      revoked_by TEXT
    );

    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      phone_raw TEXT NOT NULL,
      email_raw TEXT NOT NULL,
      guardian_name TEXT,
      guardian_phone_raw TEXT,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      program_interest TEXT NOT NULL,
      degree_level TEXT NOT NULL CHECK(degree_level IN ('UG', 'PG')),
      entrance_exam TEXT NOT NULL,
      intake_year TEXT NOT NULL DEFAULT '2027-28',
      stage TEXT NOT NULL CHECK(stage IN ('New', 'Contacted', 'Campus Visit', 'Offered', 'Enrolled')),
      source TEXT NOT NULL,
      priority TEXT NOT NULL CHECK(priority IN ('HIGH', 'MEDIUM', 'LOW')),
      assigned_counsellor_id TEXT REFERENCES users(id),
      dpdp_consent_granted INTEGER NOT NULL DEFAULT 1,
      dpdp_consent_timestamp TEXT NOT NULL,
      dpdp_purpose TEXT NOT NULL DEFAULT 'Admissions Counselling & Application Processing (DPDP Act s.6)',
      dpdp_retention_until TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      first_contacted_at TEXT,
      last_interaction_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_leads_assigned ON leads(assigned_counsellor_id);
    CREATE INDEX IF NOT EXISTS idx_leads_stage ON leads(stage);
    CREATE INDEX IF NOT EXISTS idx_leads_phone ON leads(phone_raw);
    CREATE INDEX IF NOT EXISTS idx_leads_email ON leads(email_raw);

    CREATE TABLE IF NOT EXISTS interactions (
      id TEXT PRIMARY KEY,
      lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      channel TEXT NOT NULL CHECK(channel IN ('CALL', 'WHATSAPP', 'SMS', 'EMAIL', 'WEB_CHAT', 'VIDEO_CALL', 'WALK_IN')),
      direction TEXT NOT NULL CHECK(direction IN ('INBOUND', 'OUTBOUND', 'IN_PERSON')),
      actor_type TEXT NOT NULL CHECK(actor_type IN ('STUDENT', 'COUNSELLOR', 'SYSTEM', 'GUARDIAN')),
      actor_name TEXT NOT NULL,
      redacted_content TEXT NOT NULL,
      ai_summary TEXT NOT NULL,
      intent_tag TEXT NOT NULL,
      sentiment TEXT NOT NULL,
      pii_redacted_count INTEGER NOT NULL DEFAULT 0,
      processing_badge TEXT NOT NULL DEFAULT 'Redacted • Local',
      proxy_ref_id TEXT,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      occurred_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_interactions_lead_time ON interactions(lead_id, occurred_at DESC);
    CREATE INDEX IF NOT EXISTS idx_interactions_channel ON interactions(channel);

    CREATE TABLE IF NOT EXISTS lead_notes (
      id TEXT PRIMARY KEY,
      lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      author_id TEXT NOT NULL REFERENCES users(id),
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      redacted_note TEXT NOT NULL,
      pii_redacted_count INTEGER NOT NULL DEFAULT 0,
      follow_up_at TEXT,
      follow_up_label TEXT,
      completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_lead_notes_lead ON lead_notes(lead_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_lead_notes_followup ON lead_notes(completed, follow_up_at);

    CREATE TABLE IF NOT EXISTS audit_logs (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      id TEXT UNIQUE NOT NULL,
      timestamp TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      role TEXT NOT NULL,
      device_id TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      action TEXT NOT NULL,
      severity TEXT NOT NULL CHECK(severity IN ('INFO', 'WARN', 'CRITICAL')),
      target_lead_id TEXT,
      endpoint TEXT NOT NULL,
      http_status INTEGER NOT NULL,
      details_json TEXT NOT NULL,
      prev_hash TEXT NOT NULL,
      entry_hash TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_audit_severity ON audit_logs(severity);
    CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs(action);
    CREATE INDEX IF NOT EXISTS idx_audit_time ON audit_logs(timestamp DESC);

    CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
    BEFORE UPDATE ON audit_logs
    BEGIN
      SELECT RAISE(ABORT, 'IMMUTABLE_AUDIT_LOG: Updates to audit_logs are strictly prohibited');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
    BEFORE DELETE ON audit_logs
    BEGIN
      SELECT RAISE(ABORT, 'IMMUTABLE_AUDIT_LOG: Deletions from audit_logs are strictly prohibited');
    END;

    CREATE TABLE IF NOT EXISTS system_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

function getDb(customPath) {
  if (customPath) {
    const dir = path.dirname(customPath);
    fs.mkdirSync(dir, { recursive: true });
    const customDb = new DatabaseSync(customPath);
    ensureSchema(customDb);
    return customDb;
  }

  if (!dbInstance) {
    const dir = path.dirname(config.DB_PATH);
    fs.mkdirSync(dir, { recursive: true });
    dbInstance = new DatabaseSync(config.DB_PATH);
    ensureSchema(dbInstance);
  }
  return dbInstance;
}

function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

module.exports = {
  getDb,
  closeDb,
  ensureSchema,
};
