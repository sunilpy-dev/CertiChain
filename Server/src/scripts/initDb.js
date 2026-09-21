const fs = require('fs');
const path = require('path');
const db = require('../config/db');

const schemaSql = `-- =============================================================================
-- CertiChain — PostgreSQL Database Schema
-- Version: 1.0 (Locked MVP Specification)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enum Types
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM (
        'PLATFORM_ADMIN',
        'INSTITUTION_ADMIN',
        'DEPARTMENT_OFFICER',
        'STUDENT'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE request_status AS ENUM (
        'PENDING_VERIFICATION',
        'DEPARTMENT_VERIFIED',
        'PENDING_APPROVAL',
        'APPROVED',
        'ISSUING',
        'ISSUED',
        'REJECTED',
        'REVOKED'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE certificate_status AS ENUM (
        'APPROVED',
        'ISSUING',
        'ISSUED',
        'REVOKED'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE tx_type AS ENUM (
        'ISSUE',
        'REVOKE'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE tx_status AS ENUM (
        'PENDING',
        'CONFIRMED',
        'FAILED'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 1. institutions
CREATE TABLE IF NOT EXISTS institutions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) UNIQUE NOT NULL,
    email_domain VARCHAR(100),
    address TEXT,
    wallet_address VARCHAR(42) UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Safe migration for existing databases
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'institutions' AND column_name = 'email_domain'
    ) THEN
        ALTER TABLE institutions ADD COLUMN email_domain VARCHAR(100);
    END IF;
END $$;

-- 2. departments
CREATE TABLE IF NOT EXISTS departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_institution_dept_code UNIQUE (institution_id, code)
);

-- 3. users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID REFERENCES institutions(id) ON DELETE SET NULL,
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    role user_role NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. student_profiles
CREATE TABLE IF NOT EXISTS student_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    roll_number VARCHAR(100) NOT NULL,
    course VARCHAR(255) NOT NULL,
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    admission_year SMALLINT,
    graduation_year SMALLINT,
    cgpa NUMERIC(4,2),
    grade VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_institution_roll_number UNIQUE (institution_id, roll_number)
);

-- 5. certificates
CREATE TABLE IF NOT EXISTS certificates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    certificate_id VARCHAR(100) UNIQUE NOT NULL,
    request_id UUID UNIQUE,
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE RESTRICT,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE RESTRICT,
    certificate_type VARCHAR(100) NOT NULL,
    student_name_snapshot VARCHAR(255) NOT NULL,
    roll_number_snapshot VARCHAR(100) NOT NULL,
    course_snapshot VARCHAR(255) NOT NULL,
    department_snapshot VARCHAR(255) NOT NULL,
    graduation_year_snapshot SMALLINT,
    cgpa_snapshot NUMERIC(4,2),
    grade_snapshot VARCHAR(50),
    issuing_authority VARCHAR(255) NOT NULL,
    issue_date DATE,
    status certificate_status NOT NULL DEFAULT 'APPROVED',
    storage_key VARCHAR(500),
    mime_type VARCHAR(100) DEFAULT 'application/pdf',
    file_size_bytes BIGINT,
    certificate_hash CHAR(64),
    issued_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    revocation_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. certificate_requests
CREATE TABLE IF NOT EXISTS certificate_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    certificate_id UUID REFERENCES certificates(id) ON DELETE SET NULL,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    department_id UUID NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
    requested_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status request_status NOT NULL DEFAULT 'PENDING_VERIFICATION',
    request_reason TEXT,
    rejection_reason TEXT,
    verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Foreign key constraint from certificates to certificate_requests
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_certificates_request_id'
    ) THEN
        ALTER TABLE certificates
        ADD CONSTRAINT fk_certificates_request_id
        FOREIGN KEY (request_id) REFERENCES certificate_requests(id) ON DELETE SET NULL;
    END IF;
END $$;

-- 7. blockchain_transactions
CREATE TABLE IF NOT EXISTS blockchain_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    certificate_id UUID NOT NULL REFERENCES certificates(id) ON DELETE CASCADE,
    tx_type tx_type NOT NULL,
    transaction_hash VARCHAR(100) UNIQUE NOT NULL,
    wallet_address VARCHAR(42) NOT NULL,
    block_number BIGINT,
    confirmations INTEGER DEFAULT 0,
    status tx_status NOT NULL DEFAULT 'PENDING',
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    confirmed_at TIMESTAMPTZ
);

-- 8. audit_logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    institution_id UUID REFERENCES institutions(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id UUID,
    metadata JSONB,
    ip_address INET,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. academic_corrections
CREATE TABLE IF NOT EXISTS academic_corrections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    department_id UUID NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
    proposed_full_name VARCHAR(255),
    proposed_roll_number VARCHAR(100),
    proposed_course VARCHAR(255),
    proposed_graduation_year SMALLINT,
    proposed_cgpa NUMERIC(4,2),
    proposed_grade VARCHAR(50),
    correction_reason TEXT NOT NULL,
    rejection_reason TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING_VERIFICATION',
    verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_institutions_code ON institutions(code);
CREATE INDEX IF NOT EXISTS idx_departments_institution_code ON departments(institution_id, code);
CREATE INDEX IF NOT EXISTS idx_student_profiles_roll ON student_profiles(institution_id, roll_number);
CREATE INDEX IF NOT EXISTS idx_certificates_cert_id ON certificates(certificate_id);
CREATE INDEX IF NOT EXISTS idx_certificates_cert_hash ON certificates(certificate_hash);
CREATE INDEX IF NOT EXISTS idx_certificates_status ON certificates(status);
CREATE INDEX IF NOT EXISTS idx_cert_requests_status ON certificate_requests(status);
CREATE INDEX IF NOT EXISTS idx_cert_requests_student_id ON certificate_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_blockchain_tx_hash ON blockchain_transactions(transaction_hash);
CREATE INDEX IF NOT EXISTS idx_blockchain_tx_cert_id ON blockchain_transactions(certificate_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_academic_corrections_student ON academic_corrections(student_id);
CREATE INDEX IF NOT EXISTS idx_academic_corrections_dept_status ON academic_corrections(department_id, status);
CREATE INDEX IF NOT EXISTS idx_academic_corrections_inst_status ON academic_corrections(institution_id, status);
`;

const seedSql = `-- Development Seed Data
INSERT INTO institutions (id, name, code, email_domain, address, wallet_address)
VALUES (
    'a0000000-0000-0000-0000-000000000001',
    'National Institute of Technology',
    'NIT-001',
    'nit.local',
    'Campus Road, Academic City, AC 12345',
    '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'
) ON CONFLICT (code) DO UPDATE SET email_domain = EXCLUDED.email_domain, wallet_address = EXCLUDED.wallet_address;

INSERT INTO departments (id, institution_id, name, code)
VALUES 
    ('d0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Computer Engineering', 'CSE'),
    ('d0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'Information Technology', 'IT'),
    ('d0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'Electronics and Telecommunication', 'EXTC')
ON CONFLICT (institution_id, code) DO NOTHING;

INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
VALUES
    ('f0000000-0000-0000-0000-000000000001', NULL, NULL, 'PLATFORM_ADMIN', 'Platform Administrator', 'admin@certichain.local', '$2b$10$vzaz9bOwRbBHczlwyyWbUuy8UAuxit/GaVkWzsZAI5Eyj6XfXbw6K', true),
    ('f0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', NULL, 'INSTITUTION_ADMIN', 'Dr. Rajesh Registrar', 'registrar@nit.local', '$2b$10$vzaz9bOwRbBHczlwyyWbUuy8UAuxit/GaVkWzsZAI5Eyj6XfXbw6K', true),
    ('f0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'DEPARTMENT_OFFICER', 'Prof. Sunita Sharma', 'officer.cse@nit.local', '$2b$10$vzaz9bOwRbBHczlwyyWbUuy8UAuxit/GaVkWzsZAI5Eyj6XfXbw6K', true),
    ('f0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'STUDENT', 'Aarav Kumar', 'aarav.kumar@student.nit.local', '$2b$10$vzaz9bOwRbBHczlwyyWbUuy8UAuxit/GaVkWzsZAI5Eyj6XfXbw6K', true)
ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name, password_hash = EXCLUDED.password_hash;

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
) ON CONFLICT (institution_id, roll_number) DO UPDATE SET user_id = EXCLUDED.user_id, course = EXCLUDED.course, department_id = EXCLUDED.department_id, cgpa = EXCLUDED.cgpa, grade = EXCLUDED.grade;
`;

async function initDb() {
  console.log('Initializing CertiChain PostgreSQL database...');
  
  fs.writeFileSync(path.resolve(__dirname, '../../../Database/schema.sql'), schemaSql, 'utf8');
  fs.writeFileSync(path.resolve(__dirname, '../../../Database/seed.sql'), seedSql, 'utf8');

  try {
    console.log('Applying schema...');
    await db.query(schemaSql);
    console.log('Schema applied successfully.');

    console.log('Applying seed data...');
    await db.query(seedSql);
    console.log('Seed data applied successfully.');

    process.exit(0);
  } catch (err) {
    console.error('Database initialization error:', err);
    process.exit(1);
  }
}

initDb();