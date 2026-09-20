const fs = require('fs/promises');
const path = require('path');
const db = require('../config/db');
const config = require('../config/env');
const bcrypt = require('bcryptjs');


async function resetDatabase() {
  console.log('====================================================');
  console.log('CertiChain � Development Database Reset & Re-seeding');
  console.log('====================================================\n');

  try {
    // 1. Truncate tables in reverse foreign-key dependency order
    console.log('[1/4] Clearing test data tables (FK dependency order)...');
    await db.query(`
      TRUNCATE TABLE blockchain_transactions, audit_logs, certificates, certificate_requests, student_profiles, users, departments, institutions CASCADE;
    `);
    console.log('  ? All operational and test data tables truncated.');

    // 2. Re-seed base Institution
    console.log('[2/4] Seeding base institution & departments...');
    await db.query(`
      INSERT INTO institutions (id, name, code, email_domain, address, wallet_address)
      VALUES (
        'a0000000-0000-0000-0000-000000000001',
        'National Institute of Technology',
        'NIT-001',
        'nit.local',
        'Campus Road, Academic City, AC 12345',
        '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'
      );

      INSERT INTO departments (id, institution_id, name, code)
      VALUES 
        ('d0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Computer Engineering', 'CSE'),
        ('d0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'Information Technology', 'IT'),
        ('d0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'Electronics and Telecommunication', 'EXTC');
    `);
    console.log('  ? NIT-001 + 3 Academic Departments seeded.');

    // 3. Re-seed baseline 4 role accounts (Password@123)
    console.log('[3/4] Seeding baseline authentication role accounts (Password: Password@123)...');
    // Bcrypt hash for Password@123 with salt rounds 10
    const password = 'Password@123';
    const defaultPasswordHash = await bcrypt.hash(password, 10);

    await db.query(`
      INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
      VALUES
        ('f0000000-0000-0000-0000-000000000001', NULL, NULL, 'PLATFORM_ADMIN', 'Platform Administrator', 'admin@certichain.local', '${defaultPasswordHash}', true),
        ('f0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', NULL, 'INSTITUTION_ADMIN', 'Dr. Rajesh Registrar', 'registrar@nit.local', '${defaultPasswordHash}', true),
        ('f0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'DEPARTMENT_OFFICER', 'Prof. Sunita Sharma', 'officer.cse@nit.local', '${defaultPasswordHash}', true),
        ('f0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'STUDENT', 'Aarav Kumar', 'aarav.kumar@student.nit.local', '${defaultPasswordHash}', true);
    `);
    console.log('  ? 4 Baseline Accounts seeded (Platform Admin, Registrar, Dept Officer, Student).');

    // 4. Re-seed Student Profile
    console.log('[4/4] Seeding baseline student profile...');
    await db.query(`
      INSERT INTO student_profiles (id, user_id, institution_id, roll_number, course, department_id, admission_year, graduation_year, cgpa, grade)
      VALUES (
        'e0000000-0000-0000-0000-000000000001',
        'f0000000-0000-0000-0000-000000000004',
        'a0000000-0000-0000-0000-000000000001',
        '2022-CSE-042',
        'Bachelor of Engineering in Computer Engineering',
        'd0000000-0000-0000-0000-000000000001',
        2022,
        2026,
        8.65,
        'Distinction'
      );
    `);
    console.log('  ? Aarav Kumar (2022-CSE-042) academic profile seeded.');

    // Ensure storage directory is initialized
    await fs.mkdir(config.storage.certificatesDir, { recursive: true });

    console.log('\n====================================================');
    console.log('? Database Reset & Baseline Seeding COMPLETE!');
    console.log('  Login credentials:');
    console.log('  - Platform Admin:      admin@certichain.local       / Password@123');
    console.log('  - Registrar / Admin:   registrar@nit.local          / Password@123');
    console.log('  - Department Officer:  officer.cse@nit.local        / Password@123');
    console.log('  - Student:             aarav.kumar@student.nit.local / Password@123');
    console.log('====================================================\n');
    process.exit(0);
  } catch (err) {
    console.error('[ERROR] Database reset failed:', err);
    process.exit(1);
  }
}

resetDatabase();
