-- Development Seed Data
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
