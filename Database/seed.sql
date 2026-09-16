-- =============================================================================
-- CertiChain — Development Seed Data (Safe Dummy Data)
-- Passwords are bcrypt hashes for: Password123!
-- =============================================================================

-- 1. Insert Institution
INSERT INTO institutions (id, name, code, address, wallet_address)
VALUES (
    'a0000000-0000-0000-0000-000000000001',
    'National Institute of Technology',
    'NIT-001',
    'Campus Road, Academic City, AC 12345',
    '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'
) ON CONFLICT (code) DO NOTHING;

-- 2. Insert Departments
INSERT INTO departments (id, institution_id, name, code)
VALUES 
    ('d0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Computer Engineering', 'CSE'),
    ('d0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'Information Technology', 'IT'),
    ('d0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'Electronics and Telecommunication', 'EXTC')
ON CONFLICT (institution_id, code) DO NOTHING;

-- 3. Insert Users (Password: Password123!)
-- Hash generated with bcrypt: $2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi
INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
VALUES
    -- Platform Admin
    ('u0000000-0000-0000-0000-000000000001', NULL, NULL, 'PLATFORM_ADMIN', 'Platform Administrator', 'admin@certichain.local', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', true),
    -- Institution Admin / Registrar
    ('u0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', NULL, 'INSTITUTION_ADMIN', 'Dr. Rajesh Registrar', 'registrar@nit.local', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', true),
    -- Department Officer (CSE)
    ('u0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'DEPARTMENT_OFFICER', 'Prof. Sunita Sharma', 'officer.cse@nit.local', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', true),
    -- Student
    ('u0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'STUDENT', 'Aarav Kumar', 'aarav.kumar@student.nit.local', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', true)
ON CONFLICT (email) DO NOTHING;

-- 4. Insert Student Profile
INSERT INTO student_profiles (id, user_id, institution_id, roll_number, course, department_id, admission_year, graduation_year, cgpa, grade)
VALUES (
    's0000000-0000-0000-0000-000000000001',
    'u0000000-0000-0000-0000-000000000004',
    'a0000000-0000-0000-0000-000000000001',
    '2022-CSE-042',
    'Bachelor of Engineering in Computer Engineering',
    'd0000000-0000-0000-0000-000000000001',
    2022,
    2026,
    8.65,
    'First Class Distinction'
) ON CONFLICT (institution_id, roll_number) DO NOTHING;
