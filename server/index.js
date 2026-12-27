const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const config = require('./config');
const { getDb } = require('./db');
const { seedDatabase } = require('../seed');
const { securityGate } = require('./middleware/securityGate');

const authRouter = require('./routes/auth');
const devicesRouter = require('./routes/devices');
const leadsRouter = require('./routes/leads');
const actionsRouter = require('./routes/actions');
const gatewayRouter = require('./routes/gateway');
const notesRouter = require('./routes/notes');
const teamRouter = require('./routes/team');
const exportRouter = require('./routes/export');
const auditRouter = require('./routes/audit');
const analyticsRouter = require('./routes/analytics');

function createApp() {
  // Auto-seed on first startup if database has zero leads
  const db = getDb();
  const leadCount = db.prepare('SELECT COUNT(*) AS cnt FROM leads').get().cnt;
  if (leadCount === 0) {
    seedDatabase({ reset: false });
  }

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // Lightweight health endpoint (no student data)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'EduCRM Zero-Trust Admissions Engine',
      dpdpComplianceMode: 'ENFORCED',
      timestamp: new Date().toISOString(),
    });
  });

  // Gmail + Password Authentication & Device Enrollment endpoints (perimeter-enforced internally)
  app.use('/api/auth', authRouter);
  app.use('/api/devices', devicesRouter);

  // Public demo context for rendering Security & Demo Lab even during a 403 block.
  // Contains ZERO student data or PII.
  app.get('/api/demo/context', (_req, res) => {
    const staff = db
      .prepare(
        `SELECT u.id, u.employee_code AS employeeCode, u.name, u.email, u.role, u.department, u.campus,
                d.device_token AS defaultDeviceToken, d.registered_ip AS defaultOfficeIp, d.asset_tag AS assetTag
         FROM users u
         LEFT JOIN registered_devices d ON d.assigned_user_id = u.id AND d.status = 'ACTIVE'
         WHERE u.active = 1
         ORDER BY CASE u.role WHEN 'COUNSELLOR' THEN 1 WHEN 'TEAM_LEAD' THEN 2 ELSE 3 END, u.id ASC`
      )
      .all();

    res.json({
      demoSimulationEnabled: config.ENABLE_DEMO_SIMULATION,
      allowedCidrs: config.OFFICE_ALLOWED_CIDRS,
      pipelineStages: config.PIPELINE_STAGES,
      channels: config.CHANNELS,
      slaConfig: {
        firstResponseHours: config.SLA_FIRST_RESPONSE_HOURS,
        followUpHours: config.SLA_FOLLOWUP_HOURS,
      },
      staff,
      networkProfiles: {
        office: {
          mode: 'OFFICE',
          label: 'Office Network',
          description: 'Campus LAN (10.24.0.0/16) + MDM Registered Workstation',
          ip: '10.24.16.42',
          deviceToken: 'DEV-BLR-ADM-04',
        },
        offNetwork: {
          mode: 'OFF_NETWORK',
          label: 'Off-Network / Unregistered Device',
          description: 'External Residential ISP (49.36.142.88) + Unenrolled Device',
          ip: '49.36.142.88',
          deviceToken: 'DEV-UNKNOWN-EXT',
        },
      },
    });
  });

  // === ZERO-TRUST PERIMETER + AUTH SESSION GATE ON ALL OPERATIONAL APIs ===
  app.use('/api/leads', securityGate, leadsRouter);
  app.use('/api/actions', securityGate, actionsRouter);
  app.use('/api/gateway', securityGate, gatewayRouter);
  app.use('/api/notes', securityGate, notesRouter);
  app.use('/api/team', securityGate, teamRouter);
  app.use('/api/export', securityGate, exportRouter);
  app.use('/api/audit', securityGate, auditRouter);
  app.use('/api/analytics', securityGate, analyticsRouter);

  // Serve built Vite SPA in production / single-process self-hosted mode
  const distDir = path.join(__dirname, '..', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      return res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Fallback 404 for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'NOT_FOUND', message: 'API endpoint not found.' });
  });

  return app;
}

if (require.main === module) {
  const app = createApp();
  app.listen(config.PORT, config.HOST, () => {
    console.log(`[EduCRM] Zero-Trust Server listening on http://${config.HOST === '0.0.0.0' ? '127.0.0.1' : config.HOST}:${config.PORT}`);
    console.log(`[EduCRM] Office CIDR Allowlist: ${config.OFFICE_ALLOWED_CIDRS.join(', ')}`);
  });
}

module.exports = { createApp };
