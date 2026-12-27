#!/usr/bin/env node
/**
 * EduCRM Standalone Database Seeder
 * Seeds realistic synthetic Indian higher-education admissions data into SQLite.
 *
 * Usage:
 *   node seed.js           # Seed only if database is empty
 *   node seed.js --reset   # Drop database file and re-seed from scratch
 */

const fs = require('node:fs');
const path = require('node:path');
const config = require('./server/config');
const { getDb, closeDb } = require('./server/db');
const { analyzeInteractionLocally } = require('./server/utils/localIntentEngine');
const { redactFreeText } = require('./server/utils/piiMasker');
const { hashPassword } = require('./server/utils/auth');
const { writeAuditLog } = require('./server/utils/auditLogger');

const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();
const hoursFromNow = (h) => new Date(Date.now() + h * 3600 * 1000).toISOString();
const daysFromNow = (d) => new Date(Date.now() + d * 86400 * 1000).toISOString();

const DEMO_DEFAULT_PASSWORD = 'EduCRM@2027';

const STAFF_USERS = [
  {
    id: 'USR-CNS-01',
    employee_code: 'CNS-01',
    name: 'Ananya Deshmukh',
    email: 'ananya.counsellor@gmail.com',
    role: 'COUNSELLOR',
    department: 'Engineering & Sciences Admissions',
    campus: 'Bengaluru Main Campus',
  },
  {
    id: 'USR-CNS-02',
    employee_code: 'CNS-02',
    name: 'Rohan Kulkarni',
    email: 'rohan.counsellor@gmail.com',
    role: 'COUNSELLOR',
    department: 'Management & Law Admissions',
    campus: 'Bengaluru Main Campus',
  },
  {
    id: 'USR-CNS-03',
    employee_code: 'CNS-03',
    name: 'Priya Venkatesh',
    email: 'priya.counsellor@gmail.com',
    role: 'COUNSELLOR',
    department: 'Postgraduate & Design Admissions',
    campus: 'Bengaluru Main Campus',
  },
  {
    id: 'USR-TL-01',
    employee_code: 'TL-01',
    name: 'Vikramaditya Nair',
    email: 'vikram.teamlead@gmail.com',
    role: 'TEAM_LEAD',
    department: 'Admissions Operations & Allocation',
    campus: 'Bengaluru Main Campus',
  },
  {
    id: 'USR-MGR-01',
    employee_code: 'MGR-01',
    name: 'Dr. Meera Subramanian',
    email: 'meera.director@gmail.com',
    role: 'MANAGER',
    department: 'Director of Admissions & DPDP Nodal Officer',
    campus: 'Bengaluru Main Campus',
  },
];

const REGISTERED_DEVICES = [
  {
    device_token: 'DEV-BLR-ADM-04',
    asset_tag: 'BLR-PC-104',
    hostname: 'adm-desk-04.campus.local',
    campus_zone: 'Block A • Admissions Cell',
    registered_ip: '10.24.16.42',
    assigned_user_id: 'USR-CNS-01',
    status: 'ACTIVE',
    registered_at: hoursAgo(720),
  },
  {
    device_token: 'DEV-BLR-ADM-07',
    asset_tag: 'BLR-PC-107',
    hostname: 'adm-desk-07.campus.local',
    campus_zone: 'Block A • Admissions Cell',
    registered_ip: '10.24.16.47',
    assigned_user_id: 'USR-CNS-02',
    status: 'ACTIVE',
    registered_at: hoursAgo(690),
  },
  {
    device_token: 'DEV-BLR-ADM-09',
    asset_tag: 'BLR-PC-109',
    hostname: 'adm-desk-09.campus.local',
    campus_zone: 'Block A • Admissions Cell',
    registered_ip: '10.24.16.51',
    assigned_user_id: 'USR-CNS-03',
    status: 'ACTIVE',
    registered_at: hoursAgo(650),
  },
  {
    device_token: 'DEV-BLR-TL-02',
    asset_tag: 'BLR-PC-202',
    hostname: 'adm-lead-02.campus.local',
    campus_zone: 'Block A • Operations Lead Bay',
    registered_ip: '10.24.18.14',
    assigned_user_id: 'USR-TL-01',
    status: 'ACTIVE',
    registered_at: hoursAgo(800),
  },
  {
    device_token: 'DEV-BLR-MGR-01',
    asset_tag: 'BLR-PC-301',
    hostname: 'adm-dir-01.campus.local',
    campus_zone: 'Admin Block • Director Suite',
    registered_ip: '10.24.20.10',
    assigned_user_id: 'USR-MGR-01',
    status: 'ACTIVE',
    registered_at: hoursAgo(960),
  },
  {
    device_token: 'DEV-BLR-OLD-11',
    asset_tag: 'BLR-PC-088',
    hostname: 'adm-kiosk-old.campus.local',
    campus_zone: 'Decommissioned Asset',
    registered_ip: '10.24.16.88',
    assigned_user_id: null,
    status: 'REVOKED',
    registered_at: hoursAgo(2400),
  },
];

// 26 Synthetic Indian Admissions Leads (raw PII stays strictly in SQLite; NEVER serialized to browser)
const SYNTHETIC_LEADS = [
  // --- Assigned to Ananya Deshmukh (USR-CNS-01) ---
  {
    id: 'LD-1001',
    full_name: 'Aarav Sharma',
    phone_raw: '+91 98451 29310',
    email_raw: 'aarav.sharma2027@gmail.com',
    guardian_name: 'Rajesh Sharma',
    guardian_phone_raw: '+91 98450 11842',
    city: 'Jaipur',
    state: 'Rajasthan',
    program_interest: 'B.Tech Computer Science',
    degree_level: 'UG',
    entrance_exam: 'JEE Main 96.4%ile',
    stage: 'Campus Visit',
    source: 'Website Inquiry',
    priority: 'HIGH',
    assigned_counsellor_id: 'USR-CNS-01',
    created_hours_ago: 96,
    first_contact_hours_ago: 94,
    last_interaction_hours_ago: 4,
  },
  {
    id: 'LD-1002',
    full_name: 'Diya Krishnan',
    phone_raw: '+91 97390 44218',
    email_raw: 'diya.krishnan@outlook.com',
    guardian_name: 'Suresh Krishnan',
    guardian_phone_raw: '+91 94471 80912',
    city: 'Kochi',
    state: 'Kerala',
    program_interest: 'B.Tech AI & Data Science',
    degree_level: 'UG',
    entrance_exam: 'JEE Main 94.8%ile',
    stage: 'Offered',
    source: 'WhatsApp Bot',
    priority: 'HIGH',
    assigned_counsellor_id: 'USR-CNS-01',
    created_hours_ago: 168,
    first_contact_hours_ago: 166,
    last_interaction_hours_ago: 9,
  },
  {
    id: 'LD-1003',
    full_name: 'Vivaan Chatterjee',
    phone_raw: '+91 98301 66405',
    email_raw: 'vivaan.chatterjee@gmail.com',
    guardian_name: 'Subir Chatterjee',
    guardian_phone_raw: '+91 98300 41209',
    city: 'Kolkata',
    state: 'West Bengal',
    program_interest: 'B.Tech Electronics & VLSI',
    degree_level: 'UG',
    entrance_exam: 'WBJEE Rank 2,180',
    stage: 'Contacted',
    source: 'Education Fair',
    priority: 'MEDIUM',
    assigned_counsellor_id: 'USR-CNS-01',
    created_hours_ago: 120,
    first_contact_hours_ago: 118,
    last_interaction_hours_ago: 62, // Intentional Follow-up SLA Overdue (>48h)
  },
  {
    id: 'LD-1004',
    full_name: 'Anika Reddy',
    phone_raw: '+91 99891 55327',
    email_raw: 'anika.reddy.edu@gmail.com',
    guardian_name: 'Prabhakar Reddy',
    guardian_phone_raw: '+91 98480 27651',
    city: 'Hyderabad',
    state: 'Telangana',
    program_interest: 'B.Tech Computer Science',
    degree_level: 'UG',
    entrance_exam: 'TS EAMCET Rank 3,050',
    stage: 'Enrolled',
    source: 'Campus Walk-in',
    priority: 'HIGH',
    assigned_counsellor_id: 'USR-CNS-01',
    created_hours_ago: 280,
    first_contact_hours_ago: 279,
    last_interaction_hours_ago: 18,
  },
  {
    id: 'LD-1005',
    full_name: 'Kabir Malhotra',
    phone_raw: '+91 98114 78204',
    email_raw: 'kabir.malhotra@yahoo.in',
    guardian_name: 'Deepak Malhotra',
    guardian_phone_raw: '+91 98110 99311',
    city: 'Chandigarh',
    state: 'Chandigarh',
    program_interest: 'B.Sc Biotechnology',
    degree_level: 'UG',
    entrance_exam: 'CUET-UG 718/800',
    stage: 'New',
    source: 'Website Inquiry',
    priority: 'HIGH',
    assigned_counsellor_id: 'USR-CNS-01',
    created_hours_ago: 8.5, // Intentional First-Response SLA Breach (>4h)
    first_contact_hours_ago: null,
    last_interaction_hours_ago: 8.5,
  },
  {
    id: 'LD-1006',
    full_name: 'Meenakshi Sundaram',
    phone_raw: '+91 94442 31876',
    email_raw: 'meenakshi.s@gmail.com',
    guardian_name: 'Sundaram Iyer',
    guardian_phone_raw: '+91 94440 50214',
    city: 'Chennai',
    state: 'Tamil Nadu',
    program_interest: 'B.Tech AI & Data Science',
    degree_level: 'UG',
    entrance_exam: 'JEE Main 92.1%ile',
    stage: 'Contacted',
    source: 'Inbound Call',
    priority: 'MEDIUM',
    assigned_counsellor_id: 'USR-CNS-01',
    created_hours_ago: 48,
    first_contact_hours_ago: 46,
    last_interaction_hours_ago: 11,
  },
  {
    id: 'LD-1007',
    full_name: 'Pranav Joshi',
    phone_raw: '+91 98223 19044',
    email_raw: 'pranav.joshi98@gmail.com',
    guardian_name: 'Milind Joshi',
    guardian_phone_raw: '+91 98220 77815',
    city: 'Pune',
    state: 'Maharashtra',
    program_interest: 'B.Tech Computer Science',
    degree_level: 'UG',
    entrance_exam: 'MHT-CET 97.2%ile',
    stage: 'Campus Visit',
    source: 'Referral',
    priority: 'HIGH',
    assigned_counsellor_id: 'USR-CNS-01',
    created_hours_ago: 132,
    first_contact_hours_ago: 130,
    last_interaction_hours_ago: 6,
  },
  {
    id: 'LD-1008',
    full_name: 'Saanvi Hegde',
    phone_raw: '+91 96112 84591',
    email_raw: 'saanvi.hegde@gmail.com',
    guardian_name: 'Raghavendra Hegde',
    guardian_phone_raw: '+91 94482 61233',
    city: 'Bengaluru',
    state: 'Karnataka',
    program_interest: 'B.Tech Electronics & VLSI',
    degree_level: 'UG',
    entrance_exam: 'KCET Rank 4,120',
    stage: 'New',
    source: 'WhatsApp Bot',
    priority: 'MEDIUM',
    assigned_counsellor_id: 'USR-CNS-01',
    created_hours_ago: 1.5, // Within SLA
    first_contact_hours_ago: null,
    last_interaction_hours_ago: 1.5,
  },

  // --- Assigned to Rohan Kulkarni (USR-CNS-02) ---
  {
    id: 'LD-1009',
    full_name: 'Rohan Agarwal',
    phone_raw: '+91 99352 40182',
    email_raw: 'rohan.agarwal.mba@gmail.com',
    guardian_name: 'Vinod Agarwal',
    guardian_phone_raw: '+91 94150 22984',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    program_interest: 'MBA Finance & FinTech',
    degree_level: 'PG',
    entrance_exam: 'CAT 91.8%ile',
    stage: 'Offered',
    source: 'Website Inquiry',
    priority: 'HIGH',
    assigned_counsellor_id: 'USR-CNS-02',
    created_hours_ago: 190,
    first_contact_hours_ago: 188,
    last_interaction_hours_ago: 14,
  },
  {
    id: 'LD-1010',
    full_name: 'Ishita Patel',
    phone_raw: '+91 98251 77463',
    email_raw: 'ishita.patel27@gmail.com',
    guardian_name: 'Nilesh Patel',
    guardian_phone_raw: '+91 98250 11290',
    city: 'Ahmedabad',
    state: 'Gujarat',
    program_interest: 'BBA Business Analytics',
    degree_level: 'UG',
    entrance_exam: 'CUET-UG 742/800',
    stage: 'Campus Visit',
    source: 'Campus Walk-in',
    priority: 'HIGH',
    assigned_counsellor_id: 'USR-CNS-02',
    created_hours_ago: 110,
    first_contact_hours_ago: 109,
    last_interaction_hours_ago: 16,
  },
  {
    id: 'LD-1011',
    full_name: 'Aditya Verma',
    phone_raw: '+91 97551 62019',
    email_raw: 'aditya.verma.law@gmail.com',
    guardian_name: 'Alok Verma',
    guardian_phone_raw: '+91 94250 88321',
    city: 'Indore',
    state: 'Madhya Pradesh',
    program_interest: 'BA LLB (Hons)',
    degree_level: 'UG',
    entrance_exam: 'CLAT AIR 1,640',
    stage: 'Enrolled',
    source: 'Inbound Call',
    priority: 'HIGH',
    assigned_counsellor_id: 'USR-CNS-02',
    created_hours_ago: 310,
    first_contact_hours_ago: 308,
    last_interaction_hours_ago: 22,
  },
  {
    id: 'LD-1012',
    full_name: 'Niharika Mishra',
    phone_raw: '+91 94370 53814',
    email_raw: 'niharika.mishra@rediffmail.com',
    guardian_name: 'Prakash Mishra',
    guardian_phone_raw: '+91 94371 19002',
    city: 'Bhubaneswar',
    state: 'Odisha',
    program_interest: 'MBA Finance & FinTech',
    degree_level: 'PG',
    entrance_exam: 'XAT 88.5%ile',
    stage: 'Contacted',
    source: 'Education Fair',
    priority: 'MEDIUM',
    assigned_counsellor_id: 'USR-CNS-02',
    created_hours_ago: 145,
    first_contact_hours_ago: 142,
    last_interaction_hours_ago: 74, // Intentional Follow-up SLA Overdue (>48h)
  },
  {
    id: 'LD-1013',
    full_name: 'Siddharth Deshpande',
    phone_raw: '+91 98234 91277',
    email_raw: 'siddharth.deshpande@gmail.com',
    guardian_name: 'Hemant Deshpande',
    guardian_phone_raw: '+91 98230 44120',
    city: 'Nagpur',
    state: 'Maharashtra',
    program_interest: 'BA LLB (Hons)',
    degree_level: 'UG',
    entrance_exam: 'CLAT AIR 2,410',
    stage: 'New',
    source: 'Website Inquiry',
    priority: 'HIGH',
    assigned_counsellor_id: 'USR-CNS-02',
    created_hours_ago: 11.2, // Intentional First-Response SLA Breach (>4h)
    first_contact_hours_ago: null,
    last_interaction_hours_ago: 11.2,
  },
  {
    id: 'LD-1014',
    full_name: 'Kavya Nair',
    phone_raw: '+91 98952 38411',
    email_raw: 'kavya.nair2027@gmail.com',
    guardian_name: 'Gopakumar Nair',
    guardian_phone_raw: '+91 94470 72318',
    city: 'Thiruvananthapuram',
    state: 'Kerala',
    program_interest: 'BBA Business Analytics',
    degree_level: 'UG',
    entrance_exam: 'CUET-UG 698/800',
    stage: 'Offered',
    source: 'WhatsApp Bot',
    priority: 'MEDIUM',
    assigned_counsellor_id: 'USR-CNS-02',
    created_hours_ago: 175,
    first_contact_hours_ago: 173,
    last_interaction_hours_ago: 20,
  },
  {
    id: 'LD-1015',
    full_name: 'Harshvardhan Singh',
    phone_raw: '+91 93341 50729',
    email_raw: 'harsh.singh.patna@gmail.com',
    guardian_name: 'Birendra Singh',
    guardian_phone_raw: '+91 94310 66201',
    city: 'Patna',
    state: 'Bihar',
    program_interest: 'MBA Finance & FinTech',
    degree_level: 'PG',
    entrance_exam: 'CMAT 94.2%ile',
    stage: 'Contacted',
    source: 'Referral',
    priority: 'LOW',
    assigned_counsellor_id: 'USR-CNS-02',
    created_hours_ago: 70,
    first_contact_hours_ago: 67,
    last_interaction_hours_ago: 25,
  },

  // --- Assigned to Priya Venkatesh (USR-CNS-03) ---
  {
    id: 'LD-1016',
    full_name: 'Tanvi Rao',
    phone_raw: '+91 98457 12068',
    email_raw: 'tanvi.rao.ux@gmail.com',
    guardian_name: 'Narayana Rao',
    guardian_phone_raw: '+91 98450 88240',
    city: 'Mysuru',
    state: 'Karnataka',
    program_interest: 'B.Des Interaction Design',
    degree_level: 'UG',
    entrance_exam: 'UCEED AIR 389',
    stage: 'Enrolled',
    source: 'Campus Walk-in',
    priority: 'HIGH',
    assigned_counsellor_id: 'USR-CNS-03',
    created_hours_ago: 250,
    first_contact_hours_ago: 249,
    last_interaction_hours_ago: 12,
  },
  {
    id: 'LD-1017',
    full_name: 'Arjun Menon',
    phone_raw: '+91 98422 76350',
    email_raw: 'arjun.menon.ml@gmail.com',
    guardian_name: 'Ramesh Menon',
    guardian_phone_raw: '+91 94430 11924',
    city: 'Coimbatore',
    state: 'Tamil Nadu',
    program_interest: 'M.Tech Robotics',
    degree_level: 'PG',
    entrance_exam: 'GATE ME 658',
    stage: 'Offered',
    source: 'Website Inquiry',
    priority: 'HIGH',
    assigned_counsellor_id: 'USR-CNS-03',
    created_hours_ago: 210,
    first_contact_hours_ago: 207,
    last_interaction_hours_ago: 15,
  },
  {
    id: 'LD-1018',
    full_name: 'Shreya Banerjee',
    phone_raw: '+91 98312 49083',
    email_raw: 'shreya.banerjee@outlook.com',
    guardian_name: 'Anirban Banerjee',
    guardian_phone_raw: '+91 98310 22745',
    city: 'Guwahati',
    state: 'Assam',
    program_interest: 'MCA Cloud Systems',
    degree_level: 'PG',
    entrance_exam: 'NIMCET AIR 1,120',
    stage: 'Campus Visit',
    source: 'WhatsApp Bot',
    priority: 'MEDIUM',
    assigned_counsellor_id: 'USR-CNS-03',
    created_hours_ago: 140,
    first_contact_hours_ago: 138,
    last_interaction_hours_ago: 58, // Intentional Follow-up SLA Overdue (>48h)
  },
  {
    id: 'LD-1019',
    full_name: 'Devansh Shah',
    phone_raw: '+91 98791 34612',
    email_raw: 'devansh.shah.des@gmail.com',
    guardian_name: 'Ketan Shah',
    guardian_phone_raw: '+91 98251 90412',
    city: 'Surat',
    state: 'Gujarat',
    program_interest: 'B.Des Interaction Design',
    degree_level: 'UG',
    entrance_exam: 'NID DAT Prelims Qualified',
    stage: 'Contacted',
    source: 'Inbound Call',
    priority: 'HIGH',
    assigned_counsellor_id: 'USR-CNS-03',
    created_hours_ago: 54,
    first_contact_hours_ago: 52,
    last_interaction_hours_ago: 7,
  },
  {
    id: 'LD-1020',
    full_name: 'Rituja Pawar',
    phone_raw: '+91 97654 20935',
    email_raw: 'rituja.pawar@gmail.com',
    guardian_name: 'Sanjay Pawar',
    guardian_phone_raw: '+91 98221 67320',
    city: 'Nashik',
    state: 'Maharashtra',
    program_interest: 'M.Tech Robotics',
    degree_level: 'PG',
    entrance_exam: 'GATE EC 612',
    stage: 'Enrolled',
    source: 'Referral',
    priority: 'HIGH',
    assigned_counsellor_id: 'USR-CNS-03',
    created_hours_ago: 340,
    first_contact_hours_ago: 339,
    last_interaction_hours_ago: 28,
  },
  {
    id: 'LD-1021',
    full_name: 'Yashwant Kumar',
    phone_raw: '+91 94311 82746',
    email_raw: 'yashwant.kumar.cs@gmail.com',
    guardian_name: 'Mahendra Kumar',
    guardian_phone_raw: '+91 94311 10889',
    city: 'Ranchi',
    state: 'Jharkhand',
    program_interest: 'MCA Cloud Systems',
    degree_level: 'PG',
    entrance_exam: 'CUET-PG 248/300',
    stage: 'Contacted',
    source: 'Education Fair',
    priority: 'MEDIUM',
    assigned_counsellor_id: 'USR-CNS-03',
    created_hours_ago: 64,
    first_contact_hours_ago: 61,
    last_interaction_hours_ago: 19,
  },
  {
    id: 'LD-1022',
    full_name: 'Aishwarya Bhat',
    phone_raw: '+91 94489 65201',
    email_raw: 'aishwarya.bhat@gmail.com',
    guardian_name: 'Umesh Bhat',
    guardian_phone_raw: '+91 94480 33190',
    city: 'Mangaluru',
    state: 'Karnataka',
    program_interest: 'B.Sc Biotechnology',
    degree_level: 'UG',
    entrance_exam: 'NEET-UG 542/720',
    stage: 'New',
    source: 'Website Inquiry',
    priority: 'MEDIUM',
    assigned_counsellor_id: 'USR-CNS-03',
    created_hours_ago: 2.2,
    first_contact_hours_ago: null,
    last_interaction_hours_ago: 2.2,
  },

  // --- Unassigned Leads in Team Lead Queue (for live Round-Robin Allocation demo!) ---
  {
    id: 'LD-1023',
    full_name: 'Nikhil Srivastava',
    phone_raw: '+91 98391 74156',
    email_raw: 'nikhil.srivastava@gmail.com',
    guardian_name: 'Ashok Srivastava',
    guardian_phone_raw: '+91 94151 30422',
    city: 'Dehradun',
    state: 'Uttarakhand',
    program_interest: 'B.Tech Computer Science',
    degree_level: 'UG',
    entrance_exam: 'JEE Main 95.1%ile',
    stage: 'New',
    source: 'Website Inquiry',
    priority: 'HIGH',
    assigned_counsellor_id: null,
    created_hours_ago: 6.4, // Intentional First-Response SLA Breach in Unassigned Queue!
    first_contact_hours_ago: null,
    last_interaction_hours_ago: 6.4,
  },
  {
    id: 'LD-1024',
    full_name: 'Lakshmi Narayanan',
    phone_raw: '+91 98490 51928',
    email_raw: 'lakshmi.narayanan@gmail.com',
    guardian_name: 'Venkata Narayanan',
    guardian_phone_raw: '+91 98490 88211',
    city: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    program_interest: 'MBA Finance & FinTech',
    degree_level: 'PG',
    entrance_exam: 'CAT 89.4%ile',
    stage: 'New',
    source: 'WhatsApp Bot',
    priority: 'HIGH',
    assigned_counsellor_id: null,
    created_hours_ago: 1.8,
    first_contact_hours_ago: null,
    last_interaction_hours_ago: 1.8,
  },
  {
    id: 'LD-1025',
    full_name: 'Raghavendra Tiwari',
    phone_raw: '+91 98261 40379',
    email_raw: 'raghav.tiwari@outlook.com',
    guardian_name: 'Suresh Tiwari',
    guardian_phone_raw: '+91 94250 11543',
    city: 'Bhopal',
    state: 'Madhya Pradesh',
    program_interest: 'BA LLB (Hons)',
    degree_level: 'UG',
    entrance_exam: 'CLAT AIR 2,095',
    stage: 'New',
    source: 'Inbound Call',
    priority: 'MEDIUM',
    assigned_counsellor_id: null,
    created_hours_ago: 0.9,
    first_contact_hours_ago: null,
    last_interaction_hours_ago: 0.9,
  },
  {
    id: 'LD-1026',
    full_name: 'Bhavya Parekh',
    phone_raw: '+91 98982 61840',
    email_raw: 'bhavya.parekh@gmail.com',
    guardian_name: 'Hitesh Parekh',
    guardian_phone_raw: '+91 98250 77312',
    city: 'Vadodara',
    state: 'Gujarat',
    program_interest: 'B.Des Interaction Design',
    degree_level: 'UG',
    entrance_exam: 'UCEED AIR 518',
    stage: 'New',
    source: 'Campus Walk-in',
    priority: 'HIGH',
    assigned_counsellor_id: null,
    created_hours_ago: 0.4,
    first_contact_hours_ago: null,
    last_interaction_hours_ago: 0.4,
  },
];

// Rich multi-channel interactions spanning all 7 channels
const SEED_INTERACTIONS = [
  // LD-1001 Aarav Sharma — rich 7-channel showcase timeline!
  {
    lead_id: 'LD-1001',
    channel: 'WEB_CHAT',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Aarav Sharma',
    raw_content: 'Hello, I scored 96.4 percentile in JEE Main. Do I qualify for the B.Tech CSE 50% merit scholarship waiver? Please email details to aarav.sharma2027@gmail.com.',
    metadata: { pageUrl: '/admissions/btech-cse-scholarships' },
    hours_ago: 95.5,
  },
  {
    lead_id: 'LD-1001',
    channel: 'SMS',
    direction: 'OUTBOUND',
    actor_type: 'COUNSELLOR',
    actor_name: 'Ananya Deshmukh',
    raw_content: 'Dispatched DLT Template [EDU-SCHOL-02]: Confirmed 50% Tier-1 merit scholarship eligibility for JEE Main >=95%ile. Requested preferred callback slot.',
    proxy_ref_id: 'DLT-SMS-71021',
    metadata: { templateId: 'EDU-SCHOL-02', dltHeader: 'EDUCRM' },
    hours_ago: 94,
  },
  {
    lead_id: 'LD-1001',
    channel: 'CALL',
    direction: 'OUTBOUND',
    actor_type: 'COUNSELLOR',
    actor_name: 'Ananya Deshmukh',
    raw_content: 'Spoke with applicant and father Rajesh Sharma via masked bridge. Clarified tuition fee installment structure, boys hostel safety norms, and CSE placement stats.',
    proxy_ref_id: 'SIP-BRG-40219',
    metadata: { durationSec: 492, disposition: 'CONNECTED' },
    hours_ago: 72,
  },
  {
    lead_id: 'LD-1001',
    channel: 'EMAIL',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Aarav Sharma',
    raw_content: 'Attached my JEE Main scorecard and Class 12 marksheet for verification. My father can also be reached on 9845011842 if anything is unclear.',
    metadata: { subject: 'Re: B.Tech CSE Merit Scholarship Documents' },
    hours_ago: 48,
  },
  {
    lead_id: 'LD-1001',
    channel: 'VIDEO_CALL',
    direction: 'OUTBOUND',
    actor_type: 'COUNSELLOR',
    actor_name: 'Ananya Deshmukh',
    raw_content: 'Conducted 25-minute virtual parent consultation with faculty advisor from School of Computing. Covered AI lab curriculum and semester exchange options.',
    proxy_ref_id: 'VID-SES-88310',
    metadata: { durationSec: 1510, platform: 'Campus Meet Bridge' },
    hours_ago: 28,
  },
  {
    lead_id: 'LD-1001',
    channel: 'WHATSAPP',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Aarav Sharma',
    raw_content: 'Confirmed our flights from Jaipur — visiting campus tomorrow morning at 10:30 AM for the hostel tour and robotics lab walkthrough.',
    metadata: { waMessageType: 'text' },
    hours_ago: 16,
  },
  {
    lead_id: 'LD-1001',
    channel: 'WALK_IN',
    direction: 'IN_PERSON',
    actor_type: 'STUDENT',
    actor_name: 'Aarav Sharma',
    raw_content: 'Checked in at Admissions Block A Desk 2 with parent. Completed guided campus tour, visited CSE Labs and Hostel Block C. Ready for offer letter.',
    metadata: { desk: 'Block A • Reception Desk 2', visitorPass: 'VP-2027-441' },
    hours_ago: 4,
  },

  // LD-1002 Diya Krishnan
  {
    lead_id: 'LD-1002',
    channel: 'WHATSAPP',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Diya Krishnan',
    raw_content: 'Hi! Interested in B.Tech AI & Data Science. Could you share the hostel fee structure and education loan bank tie-ups?',
    metadata: { waMessageType: 'text' },
    hours_ago: 167,
  },
  {
    lead_id: 'LD-1002',
    channel: 'CALL',
    direction: 'OUTBOUND',
    actor_type: 'COUNSELLOR',
    actor_name: 'Ananya Deshmukh',
    raw_content: 'Masked voice call with Diya and father. Explained SBI Vidya Lakshmi education loan letter process and verified 94.8%ile JEE score.',
    proxy_ref_id: 'SIP-BRG-40112',
    metadata: { durationSec: 380, disposition: 'CONNECTED' },
    hours_ago: 120,
  },
  {
    lead_id: 'LD-1002',
    channel: 'EMAIL',
    direction: 'OUTBOUND',
    actor_type: 'COUNSELLOR',
    actor_name: 'Ananya Deshmukh',
    raw_content: 'Dispatched Provisional Admission Offer Letter (B.Tech AI & DS) with 35% merit scholarship and 14-day seat booking window.',
    proxy_ref_id: 'SMTP-PRX-99104',
    metadata: { templateId: 'OFFER-LETTER-UG' },
    hours_ago: 36,
  },
  {
    lead_id: 'LD-1002',
    channel: 'WHATSAPP',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Diya Krishnan',
    raw_content: 'Thank you! We are confirming the seat booking and paying the token fee by tomorrow evening.',
    metadata: { waMessageType: 'text' },
    hours_ago: 9,
  },

  // LD-1003 Vivaan Chatterjee (Follow-up overdue + drop-off risk)
  {
    lead_id: 'LD-1003',
    channel: 'WALK_IN',
    direction: 'IN_PERSON',
    actor_type: 'STUDENT',
    actor_name: 'Vivaan Chatterjee',
    raw_content: 'Met at Kolkata Education Expo booth. Interested in B.Tech Electronics & VLSI lab facilities.',
    metadata: { desk: 'Kolkata Regional Expo Booth 14' },
    hours_ago: 119,
  },
  {
    lead_id: 'LD-1003',
    channel: 'CALL',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Vivaan Chatterjee',
    raw_content: 'Mentioned he also holds another college offer in Pune and feels hostel fees are slightly too expensive without waiver. Needs senior callback.',
    metadata: { durationSec: 215, disposition: 'CONNECTED' },
    hours_ago: 62,
  },

  // LD-1004 Anika Reddy (Enrolled)
  {
    lead_id: 'LD-1004',
    channel: 'WALK_IN',
    direction: 'IN_PERSON',
    actor_type: 'STUDENT',
    actor_name: 'Anika Reddy',
    raw_content: 'Campus walk-in with parents from Hyderabad. Completed document verification of original 12th marksheet and migration certificate.',
    metadata: { desk: 'Block A • Verification Counter 1', visitorPass: 'VP-2027-318' },
    hours_ago: 180,
  },
  {
    lead_id: 'LD-1004',
    channel: 'EMAIL',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Anika Reddy',
    raw_content: 'Token fee paid and seat confirmation receipt uploaded. Looking forward to joining orientation in August!',
    metadata: { subject: 'Seat Confirmation & Fee Receipt - Anika Reddy' },
    hours_ago: 18,
  },

  // LD-1005 Kabir Malhotra (New + SLA Breached)
  {
    lead_id: 'LD-1005',
    channel: 'WEB_CHAT',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Kabir Malhotra',
    raw_content: 'Hi, urgent question on CUET-UG B.Sc Biotechnology deadline. Please call back today on 9811478204.',
    metadata: { pageUrl: '/admissions/bsc-biotech' },
    hours_ago: 8.5,
  },

  // LD-1006 Meenakshi Sundaram
  {
    lead_id: 'LD-1006',
    channel: 'CALL',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Meenakshi Sundaram',
    raw_content: 'Inbound call inquiring about B.Tech AI & Data Science syllabus and Tamil Nadu student scholarship provisions.',
    metadata: { durationSec: 265, disposition: 'CONNECTED' },
    hours_ago: 46,
  },
  {
    lead_id: 'LD-1006',
    channel: 'WHATSAPP',
    direction: 'OUTBOUND',
    actor_type: 'COUNSELLOR',
    actor_name: 'Ananya Deshmukh',
    raw_content: 'Sent approved WhatsApp brochure template covering AI & DS curriculum, GPU compute cluster, and hostel details.',
    proxy_ref_id: 'WA-TPL-50231',
    metadata: { templateId: 'BROCHURE-AI-DS' },
    hours_ago: 11,
  },

  // LD-1007 Pranav Joshi
  {
    lead_id: 'LD-1007',
    channel: 'VIDEO_CALL',
    direction: 'OUTBOUND',
    actor_type: 'COUNSELLOR',
    actor_name: 'Ananya Deshmukh',
    raw_content: 'Completed online counselling session with Pranav and father. Scheduled weekend campus tour for Saturday 11 AM.',
    proxy_ref_id: 'VID-SES-88402',
    metadata: { durationSec: 1120, platform: 'Campus Meet Bridge' },
    hours_ago: 40,
  },
  {
    lead_id: 'LD-1007',
    channel: 'SMS',
    direction: 'OUTBOUND',
    actor_type: 'COUNSELLOR',
    actor_name: 'Ananya Deshmukh',
    raw_content: 'Dispatched Campus Visit Pass & gate QR instructions via DLT SMS gateway.',
    proxy_ref_id: 'DLT-SMS-71544',
    metadata: { templateId: 'CAMPUS-VISIT-PASS' },
    hours_ago: 6,
  },

  // LD-1008 Saanvi Hegde
  {
    lead_id: 'LD-1008',
    channel: 'WHATSAPP',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Saanvi Hegde',
    raw_content: 'Hello, I am from Bengaluru with KCET Rank 4120. Can I visit campus this Friday to see the VLSI lab?',
    metadata: { waMessageType: 'text' },
    hours_ago: 1.5,
  },

  // LD-1009 Rohan Agarwal (CNS-02)
  {
    lead_id: 'LD-1009',
    channel: 'VIDEO_CALL',
    direction: 'OUTBOUND',
    actor_type: 'COUNSELLOR',
    actor_name: 'Rohan Kulkarni',
    raw_content: 'Conducted MBA Finance & FinTech panel interview prep and placement record walkthrough.',
    proxy_ref_id: 'VID-SES-88112',
    metadata: { durationSec: 1640, platform: 'Campus Meet Bridge' },
    hours_ago: 88,
  },
  {
    lead_id: 'LD-1009',
    channel: 'EMAIL',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Rohan Agarwal',
    raw_content: 'Received the MBA offer letter! Checking bank education loan sanction timeline and installment dates.',
    metadata: { subject: 'MBA Offer Letter - Fee Installment Query' },
    hours_ago: 14,
  },

  // LD-1010 Ishita Patel
  {
    lead_id: 'LD-1010',
    channel: 'WALK_IN',
    direction: 'IN_PERSON',
    actor_type: 'STUDENT',
    actor_name: 'Ishita Patel',
    raw_content: 'Checked in at Admissions Reception with mother. Attended BBA Business Analytics demo lecture and toured girls hostel.',
    metadata: { desk: 'Block A • Reception Desk 1', visitorPass: 'VP-2027-419' },
    hours_ago: 16,
  },

  // LD-1011 Aditya Verma (Enrolled)
  {
    lead_id: 'LD-1011',
    channel: 'CALL',
    direction: 'OUTBOUND',
    actor_type: 'COUNSELLOR',
    actor_name: 'Rohan Kulkarni',
    raw_content: 'Confirmed CLAT AIR 1640 verification and moot court scholarship tier with parent.',
    proxy_ref_id: 'SIP-BRG-39812',
    metadata: { durationSec: 410, disposition: 'CONNECTED' },
    hours_ago: 160,
  },
  {
    lead_id: 'LD-1011',
    channel: 'EMAIL',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Aditya Verma',
    raw_content: 'Accept offer for BA LLB (Hons)! Paid booking fee and uploaded all 12th marksheet certificates.',
    metadata: { subject: 'Enrollment Confirmed - BA LLB' },
    hours_ago: 22,
  },

  // LD-1012 Niharika Mishra (Overdue)
  {
    lead_id: 'LD-1012',
    channel: 'CALL',
    direction: 'OUTBOUND',
    actor_type: 'COUNSELLOR',
    actor_name: 'Rohan Kulkarni',
    raw_content: 'Applicant was busy during exam prep and asked for an evening call back to discuss MBA fee structure.',
    proxy_ref_id: 'SIP-BRG-40018',
    metadata: { durationSec: 95, disposition: 'CALLBACK_REQUESTED' },
    hours_ago: 74,
  },

  // LD-1013 Siddharth Deshpande (New + SLA Breached)
  {
    lead_id: 'LD-1013',
    channel: 'WEB_CHAT',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Siddharth Deshpande',
    raw_content: 'Looking for BA LLB (Hons) CLAT cutoff and scholarship details. Please contact siddharth.deshpande@gmail.com.',
    metadata: { pageUrl: '/admissions/ba-llb' },
    hours_ago: 11.2,
  },

  // LD-1014 Kavya Nair
  {
    lead_id: 'LD-1014',
    channel: 'WHATSAPP',
    direction: 'OUTBOUND',
    actor_type: 'COUNSELLOR',
    actor_name: 'Rohan Kulkarni',
    raw_content: 'Shared provisional offer summary and fee installment calendar via approved WhatsApp Business template.',
    proxy_ref_id: 'WA-TPL-50199',
    metadata: { templateId: 'OFFER-REMINDER' },
    hours_ago: 20,
  },

  // LD-1015 Harshvardhan Singh
  {
    lead_id: 'LD-1015',
    channel: 'SMS',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Harshvardhan Singh',
    raw_content: 'Submitted CMAT scorecard on portal. Requesting callback for personal interview slot.',
    metadata: { dltShortcode: '56767' },
    hours_ago: 25,
  },

  // LD-1016 Tanvi Rao (CNS-03, Enrolled)
  {
    lead_id: 'LD-1016',
    channel: 'WALK_IN',
    direction: 'IN_PERSON',
    actor_type: 'STUDENT',
    actor_name: 'Tanvi Rao',
    raw_content: 'Portfolio review completed on campus with Design Chair. Paid seat booking fee and enrolled for B.Des Interaction Design.',
    metadata: { desk: 'Design Studio • Desk 3', visitorPass: 'VP-2027-390' },
    hours_ago: 12,
  },

  // LD-1017 Arjun Menon
  {
    lead_id: 'LD-1017',
    channel: 'VIDEO_CALL',
    direction: 'OUTBOUND',
    actor_type: 'COUNSELLOR',
    actor_name: 'Priya Venkatesh',
    raw_content: 'Virtual walkthrough of M.Tech Robotics stipends and GATE scholarship assistantship.',
    proxy_ref_id: 'VID-SES-88290',
    metadata: { durationSec: 1240, platform: 'Campus Meet Bridge' },
    hours_ago: 15,
  },

  // LD-1018 Shreya Banerjee (Overdue)
  {
    lead_id: 'LD-1018',
    channel: 'WHATSAPP',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Shreya Banerjee',
    raw_content: 'Asked about girls hostel availability and MCA Cloud Systems campus visit dates.',
    metadata: { waMessageType: 'text' },
    hours_ago: 58,
  },

  // LD-1019 Devansh Shah
  {
    lead_id: 'LD-1019',
    channel: 'CALL',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Devansh Shah',
    raw_content: 'Called regarding B.Des portfolio document upload requirements and studio fee details.',
    metadata: { durationSec: 310, disposition: 'CONNECTED' },
    hours_ago: 7,
  },

  // LD-1020 Rituja Pawar (Enrolled)
  {
    lead_id: 'LD-1020',
    channel: 'EMAIL',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Rituja Pawar',
    raw_content: 'GATE scorecard verification done and enrollment confirmed for M.Tech Robotics.',
    metadata: { subject: 'M.Tech Robotics Enrollment Complete' },
    hours_ago: 28,
  },

  // LD-1021 Yashwant Kumar
  {
    lead_id: 'LD-1021',
    channel: 'SMS',
    direction: 'OUTBOUND',
    actor_type: 'COUNSELLOR',
    actor_name: 'Priya Venkatesh',
    raw_content: 'Sent CUET-PG verification checklist and counselling dates via DLT SMS proxy.',
    proxy_ref_id: 'DLT-SMS-71301',
    metadata: { templateId: 'DOC-CHECKLIST-PG' },
    hours_ago: 19,
  },

  // LD-1022 Aishwarya Bhat
  {
    lead_id: 'LD-1022',
    channel: 'WEB_CHAT',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Aishwarya Bhat',
    raw_content: 'Hi, checking B.Sc Biotechnology lab syllabus and admission process deadline.',
    metadata: { pageUrl: '/admissions/bsc-biotech' },
    hours_ago: 2.2,
  },

  // Unassigned Queue Interactions (LD-1023 to LD-1026)
  {
    lead_id: 'LD-1023',
    channel: 'WEB_CHAT',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Nikhil Srivastava',
    raw_content: 'Scored 95.1%ile in JEE Main. Looking for B.Tech CSE merit scholarship details urgently.',
    metadata: { pageUrl: '/admissions/apply' },
    hours_ago: 6.4,
  },
  {
    lead_id: 'LD-1024',
    channel: 'WHATSAPP',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Lakshmi Narayanan',
    raw_content: 'Hello, inquiring about MBA Finance & FinTech CAT cutoff and hostel accommodation.',
    metadata: { waMessageType: 'text' },
    hours_ago: 1.8,
  },
  {
    lead_id: 'LD-1025',
    channel: 'CALL',
    direction: 'INBOUND',
    actor_type: 'STUDENT',
    actor_name: 'Raghavendra Tiwari',
    raw_content: 'Missed IVR callback request for BA LLB (Hons) admissions and parent consultation.',
    metadata: { durationSec: 48, disposition: 'IVR_CALLBACK' },
    hours_ago: 0.9,
  },
  {
    lead_id: 'LD-1026',
    channel: 'WALK_IN',
    direction: 'IN_PERSON',
    actor_type: 'STUDENT',
    actor_name: 'Bhavya Parekh',
    raw_content: 'Walked in at Campus Main Gate Kiosk for B.Des Interaction Design brochure and counselling token.',
    metadata: { desk: 'Main Gate Admissions Kiosk', visitorPass: 'VP-2027-449' },
    hours_ago: 0.4,
  },
];

function seedDatabase({ reset = false } = {}) {
  if (reset) {
    closeDb();
    for (const suffix of ['', '-wal', '-shm']) {
      const target = `${config.DB_PATH}${suffix}`;
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
    }
  }

  const db = getDb();

  const existingLeadCount = db.prepare('SELECT COUNT(*) AS cnt FROM leads').get().cnt;
  if (existingLeadCount > 0 && !reset) {
    console.log(`[EduCRM Seed] Database already contains ${existingLeadCount} leads. Use --reset to re-seed.`);
    return { skipped: true, existingLeadCount };
  }

  // 1. Seed Staff Users (with salted scrypt password hashes for Gmail login)
  const insertUser = db.prepare(
    `INSERT OR REPLACE INTO users (id, employee_code, name, email, password_hash, role, department, campus, active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const sharedDemoHash = hashPassword(DEMO_DEFAULT_PASSWORD);
  for (const u of STAFF_USERS) {
    insertUser.run(u.id, u.employee_code, u.name, u.email, sharedDemoHash, u.role, u.department, u.campus);
  }

  // 2. Seed Registered Campus Devices
  const insertDevice = db.prepare(
    `INSERT OR REPLACE INTO registered_devices
     (device_token, asset_tag, hostname, campus_zone, registered_ip, assigned_user_id, status, registered_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const d of REGISTERED_DEVICES) {
    insertDevice.run(
      d.device_token,
      d.asset_tag,
      d.hostname,
      d.campus_zone,
      d.registered_ip,
      d.assigned_user_id,
      d.status,
      d.registered_at
    );
  }

  // 3. Seed Synthetic Indian Student Leads
  const insertLead = db.prepare(
    `INSERT INTO leads (
      id, full_name, phone_raw, email_raw, guardian_name, guardian_phone_raw,
      city, state, program_interest, degree_level, entrance_exam, intake_year,
      stage, source, priority, assigned_counsellor_id,
      dpdp_consent_granted, dpdp_consent_timestamp, dpdp_purpose, dpdp_retention_until,
      created_at, updated_at, first_contacted_at, last_interaction_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '2027-28', ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const lead of SYNTHETIC_LEADS) {
    const createdAt = hoursAgo(lead.created_hours_ago);
    const firstContactedAt =
      lead.first_contact_hours_ago !== null ? hoursAgo(lead.first_contact_hours_ago) : null;
    const lastInteractionAt = hoursAgo(lead.last_interaction_hours_ago);
    const updatedAt = lastInteractionAt;

    insertLead.run(
      lead.id,
      lead.full_name,
      lead.phone_raw,
      lead.email_raw,
      lead.guardian_name,
      lead.guardian_phone_raw,
      lead.city,
      lead.state,
      lead.program_interest,
      lead.degree_level,
      lead.entrance_exam,
      lead.stage,
      lead.source,
      lead.priority,
      lead.assigned_counsellor_id,
      createdAt,
      'Admissions Counselling & Application Processing (DPDP Act s.6)',
      daysFromNow(365),
      createdAt,
      updatedAt,
      firstContactedAt,
      lastInteractionAt
    );
  }

  // 4. Seed Normalized Omnichannel Interactions (all PII redacted + local intent tagged)
  const insertInteraction = db.prepare(
    `INSERT INTO interactions (
      id, lead_id, channel, direction, actor_type, actor_name,
      redacted_content, ai_summary, intent_tag, sentiment,
      pii_redacted_count, processing_badge, proxy_ref_id, metadata_json, occurred_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  let intSeq = 5001;
  for (const item of SEED_INTERACTIONS) {
    const analysis = analyzeInteractionLocally({
      content: item.raw_content,
      channel: item.channel,
      direction: item.direction,
      metadata: item.metadata || {},
    });

    insertInteraction.run(
      `INT-${intSeq++}`,
      item.lead_id,
      item.channel,
      item.direction,
      item.actor_type,
      item.actor_name,
      analysis.redactedContent,
      analysis.aiSummary,
      analysis.intentTag,
      analysis.sentiment,
      analysis.piiRedactedCount,
      analysis.processingBadge,
      item.proxy_ref_id || null,
      JSON.stringify(item.metadata || {}),
      hoursAgo(item.hours_ago)
    );
  }

  // 4b. Seed Counsellor Notes & Follow-Up Reminders (auto-scrubbed locally)
  const SEED_NOTES = [
    {
      id: 'NOTE-1001',
      lead_id: 'LD-1001',
      author_id: 'USR-CNS-01',
      author_name: 'Ananya Deshmukh',
      author_role: 'COUNSELLOR',
      raw_note: 'Parent strongly impressed with CSE Robotics Lab during campus tour. Issue provisional 50% JEE merit scholarship offer letter today.',
      follow_up_at: hoursFromNow(3),
      follow_up_label: 'Send provisional offer & merit waiver confirmation',
      completed: 0,
      created_hours_ago: 3.5,
    },
    {
      id: 'NOTE-1002',
      lead_id: 'LD-1005',
      author_id: 'USR-CNS-01',
      author_name: 'Ananya Deshmukh',
      author_role: 'COUNSELLOR',
      raw_note: 'Urgent CUET-UG Biotech callback needed; applicant accidentally shared mobile 9811478204 in web chat — automatically scrubbed before logging.',
      follow_up_at: hoursAgo(1.5),
      follow_up_label: 'Priority masked callback on Biotech admission deadline',
      completed: 0,
      created_hours_ago: 5,
    },
    {
      id: 'NOTE-1003',
      lead_id: 'LD-1003',
      author_id: 'USR-CNS-01',
      author_name: 'Ananya Deshmukh',
      author_role: 'COUNSELLOR',
      raw_note: 'Holding competing offer in Pune; check with scholarship committee on additional 15% WBJEE rank concession before follow-up.',
      follow_up_at: hoursAgo(6),
      follow_up_label: 'Retention call — hostel & merit waiver options',
      completed: 0,
      created_hours_ago: 26,
    },
    {
      id: 'NOTE-1004',
      lead_id: 'LD-1002',
      author_id: 'USR-CNS-01',
      author_name: 'Ananya Deshmukh',
      author_role: 'COUNSELLOR',
      raw_note: 'Token fee expected tomorrow evening via SBI Vidya Lakshmi portal. Follow up to confirm receipt upload.',
      follow_up_at: hoursFromNow(22),
      follow_up_label: 'Verify seat booking token receipt',
      completed: 0,
      created_hours_ago: 8,
    },
    {
      id: 'NOTE-1005',
      lead_id: 'LD-1009',
      author_id: 'USR-CNS-02',
      author_name: 'Rohan Kulkarni',
      author_role: 'COUNSELLOR',
      raw_note: 'MBA Finance offer accepted verbally; waiting on HDFC Credila loan sanction letter for first installment.',
      follow_up_at: hoursFromNow(5),
      follow_up_label: 'Check education loan sanction status',
      completed: 0,
      created_hours_ago: 12,
    },
    {
      id: 'NOTE-1006',
      lead_id: 'LD-1012',
      author_id: 'USR-CNS-02',
      author_name: 'Rohan Kulkarni',
      author_role: 'COUNSELLOR',
      raw_note: 'Requested evening callback after semester exams to review MBA installment breakdown.',
      follow_up_at: hoursAgo(4),
      follow_up_label: 'Evening masked callback on MBA fee schedule',
      completed: 0,
      created_hours_ago: 48,
    },
    {
      id: 'NOTE-1007',
      lead_id: 'LD-1017',
      author_id: 'USR-CNS-03',
      author_name: 'Priya Venkatesh',
      author_role: 'COUNSELLOR',
      raw_note: 'GATE ME 658 verified. Applicant interested in Robotics Teaching Assistantship stipend.',
      follow_up_at: hoursFromNow(18),
      follow_up_label: 'Share TA stipend terms via SMTP proxy',
      completed: 0,
      created_hours_ago: 14,
    },
  ];

  const insertNote = db.prepare(
    `INSERT INTO lead_notes (
      id, lead_id, author_id, author_name, author_role,
      redacted_note, pii_redacted_count, follow_up_at, follow_up_label,
      completed, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const n of SEED_NOTES) {
    const scrubbed = redactFreeText(n.raw_note);
    const createdAt = hoursAgo(n.created_hours_ago);
    insertNote.run(
      n.id,
      n.lead_id,
      n.author_id,
      n.author_name,
      n.author_role,
      scrubbed.redactedText,
      scrubbed.redactionCount,
      n.follow_up_at,
      n.follow_up_label,
      n.completed,
      createdAt,
      createdAt
    );
  }

  // 5. Initialize Round-Robin Pointer
  db.prepare("INSERT OR REPLACE INTO system_state (key, value) VALUES ('round_robin_index', '0')").run();

  // 6. Seed Chronological Hash-Chained Immutable Audit Log (including historical red-flag alerts)
  const initialAudits = [
    {
      timestamp: hoursAgo(12),
      userId: 'USR-CNS-01',
      userName: 'Ananya Deshmukh',
      role: 'COUNSELLOR',
      deviceId: 'DEV-BLR-ADM-04',
      ipAddress: '10.24.16.42',
      action: 'LEAD_VIEW',
      severity: 'INFO',
      targetLeadId: 'LD-1001',
      endpoint: 'GET /api/leads/LD-1001',
      httpStatus: 200,
      details: { maskedOutput: true, stage: 'Campus Visit' },
    },
    {
      timestamp: hoursAgo(10),
      userId: 'USR-CNS-01',
      userName: 'Ananya Deshmukh',
      role: 'COUNSELLOR',
      deviceId: 'DEV-BLR-ADM-04',
      ipAddress: '10.24.16.42',
      action: 'PROXY_ACTION_CALL',
      severity: 'INFO',
      targetLeadId: 'LD-1001',
      endpoint: 'POST /api/actions/dispatch',
      httpStatus: 200,
      details: { channel: 'CALL', proxyRefId: 'SIP-BRG-40219', rawPiiExposed: false },
    },
    {
      timestamp: hoursAgo(7.5),
      userId: 'USR-TL-01',
      userName: 'Vikramaditya Nair',
      role: 'TEAM_LEAD',
      deviceId: 'DEV-BLR-TL-02',
      ipAddress: '10.24.18.14',
      action: 'LEAD_REASSIGN',
      severity: 'INFO',
      targetLeadId: 'LD-1007',
      endpoint: 'POST /api/team/reassign',
      httpStatus: 200,
      details: { fromCounsellor: 'USR-CNS-02', toCounsellor: 'USR-CNS-01', reason: 'Engineering specialist alignment' },
    },
    {
      timestamp: hoursAgo(5.2),
      userId: 'USR-CNS-02',
      userName: 'Rohan Kulkarni',
      role: 'COUNSELLOR',
      deviceId: 'DEV-HOME-LAPTOP-01',
      ipAddress: '49.36.118.204',
      action: 'BLOCKED_OFF_NETWORK_AND_DEVICE',
      severity: 'CRITICAL',
      targetLeadId: null,
      endpoint: 'GET /api/leads',
      httpStatus: 403,
      details: {
        reason: 'Source IP 49.36.118.204 (External ISP) outside office CIDR allowlist and device DEV-HOME-LAPTOP-01 unregistered.',
        policy: 'DPDP Act s.8(5) Zero-Trust Gate',
      },
    },
    {
      timestamp: hoursAgo(4.1),
      userId: 'USR-CNS-01',
      userName: 'Ananya Deshmukh',
      role: 'COUNSELLOR',
      deviceId: 'DEV-BLR-ADM-04',
      ipAddress: '10.24.16.42',
      action: 'INGEST_EVENT',
      severity: 'INFO',
      targetLeadId: 'LD-1001',
      endpoint: 'POST /api/gateway/ingest',
      httpStatus: 201,
      details: { channel: 'WALK_IN', intentTag: 'CAMPUS_VISIT_REQUEST', processingBadge: 'Redacted • Local' },
    },
    {
      timestamp: hoursAgo(2.8),
      userId: 'USR-CNS-02',
      userName: 'Rohan Kulkarni',
      role: 'COUNSELLOR',
      deviceId: 'DEV-BLR-ADM-07',
      ipAddress: '10.24.16.47',
      action: 'BLOCKED_EXPORT_CSV',
      severity: 'CRITICAL',
      targetLeadId: null,
      endpoint: 'GET /api/export/csv',
      httpStatus: 403,
      details: {
        reason: 'Bulk CSV export strictly prohibited under EduCRM Anti-Exfiltration Policy (DPDP Act s.8(5)).',
        exportFormat: 'CSV',
      },
    },
    {
      timestamp: hoursAgo(1.4),
      userId: 'USR-CNS-03',
      userName: 'Priya Venkatesh',
      role: 'COUNSELLOR',
      deviceId: 'DEV-BLR-ADM-09',
      ipAddress: '10.24.16.51',
      action: 'STAGE_CHANGE',
      severity: 'INFO',
      targetLeadId: 'LD-1017',
      endpoint: 'PATCH /api/leads/LD-1017/stage',
      httpStatus: 200,
      details: { fromStage: 'Campus Visit', toStage: 'Offered' },
    },
    {
      timestamp: hoursAgo(0.6),
      userId: 'USR-MGR-01',
      userName: 'Dr. Meera Subramanian',
      role: 'MANAGER',
      deviceId: 'DEV-BLR-MGR-01',
      ipAddress: '10.24.20.10',
      action: 'AUDIT_CHAIN_VERIFIED',
      severity: 'INFO',
      targetLeadId: null,
      endpoint: 'GET /api/audit/verify',
      httpStatus: 200,
      details: { result: 'VALID', integrity: 'SHA-256 chain intact' },
    },
  ];

  for (const entry of initialAudits) {
    writeAuditLog(db, entry);
  }

  console.log(
    `[EduCRM Seed] Seeded ${STAFF_USERS.length} staff users, ${REGISTERED_DEVICES.length} devices, ` +
      `${SYNTHETIC_LEADS.length} synthetic Indian student leads, ${SEED_INTERACTIONS.length} omnichannel interactions, ` +
      `and ${initialAudits.length} hash-chained audit entries into ${path.relative(process.cwd(), config.DB_PATH)}.`
  );

  return {
    skipped: false,
    users: STAFF_USERS.length,
    devices: REGISTERED_DEVICES.length,
    leads: SYNTHETIC_LEADS.length,
    interactions: SEED_INTERACTIONS.length,
    audits: initialAudits.length,
  };
}

if (require.main === module) {
  const reset = process.argv.includes('--reset');
  seedDatabase({ reset });
  closeDb();
}

module.exports = { seedDatabase };
