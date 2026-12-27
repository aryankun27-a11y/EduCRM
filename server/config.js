const path = require('node:path');

const config = {
  HOST: process.env.HOST || '0.0.0.0',
  PORT: Number(process.env.PORT || 3001),
  NODE_ENV: process.env.NODE_ENV || 'development',
  DB_PATH: process.env.DB_PATH
    ? path.resolve(process.env.DB_PATH)
    : path.join(__dirname, '..', 'data', 'educrm.db'),
  OFFICE_ALLOWED_CIDRS: (
    process.env.OFFICE_ALLOWED_CIDRS || '10.24.0.0/16,192.168.10.0/24,172.16.4.0/24'
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  CAMPUS_ENROLLMENT_CODE: (process.env.CAMPUS_ENROLLMENT_CODE || 'CAMPUS-2027').trim(),
  ENABLE_DEMO_SIMULATION: process.env.ENABLE_DEMO_SIMULATION !== 'false',
  SLA_FIRST_RESPONSE_HOURS: Number(process.env.SLA_FIRST_RESPONSE_HOURS || 4),
  SLA_FOLLOWUP_HOURS: Number(process.env.SLA_FOLLOWUP_HOURS || 48),
  PIPELINE_STAGES: ['New', 'Contacted', 'Campus Visit', 'Offered', 'Enrolled'],
  CHANNELS: ['CALL', 'WHATSAPP', 'SMS', 'EMAIL', 'WEB_CHAT', 'VIDEO_CALL', 'WALK_IN'],
};

module.exports = config;
