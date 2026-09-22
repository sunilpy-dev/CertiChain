# CertiChain — Database Setup Guide

The `Database/` directory contains the relational PostgreSQL DDL schemas, safe seed data, and migration files for CertiChain.

---

## Prerequisites

- **PostgreSQL:** Version 14 or higher
- **Extensions:** `uuid-ossp`, `pgcrypto` (automatically initialized by `schema.sql`)

---

## Database Initialization

### 1. Create Database
Connect to your PostgreSQL server and create the database:
```sql
CREATE DATABASE certichain;
```

### 2. Apply Relational Schema
Apply the DDL schema to create tables, custom enum types, constraints, and indexes:
```bash
psql -U postgres -d certichain -f Database/schema.sql
```

### 3. Load Safe Development Seed Data (Optional for Demo)
Populate institutional tenants, departments, authority accounts, and student profiles for local testing:
```bash
psql -U postgres -d certichain -f Database/seed.sql
```

---

## Schema Overview

- **`institutions`:** Multi-tenant institution profiles, custom email domains, and registered issuer EVM wallet addresses.
- **`departments`:** Academic departments within institutions with unique composite codes.
- **`users`:** Authenticated user credentials (bcrypt password hashes) and role assignments.
- **`student_profiles`:** Live academic records (roll number, course, admission/graduation years, CGPA, grade).
- **`certificate_requests`:** Student certificate requests and two-stage review state transitions.
- **`academic_corrections`:** Proposed academic profile corrections and review workflows.
- **`certificates`:** Generated degree certificates with immutable academic snapshots, storage keys, and SHA-256 digests.
- **`blockchain_transactions`:** On-chain transaction receipts, confirmation counts, and block numbers.
- **`audit_logs`:** Append-only security and administrative event logs with metadata snapshots.

---

## Development Seed Accounts

All default development seed accounts use the password: `Password@123`

> **Note:** Integration tests may use separate fixture passwords (such as `Password123!`) for temporary test-created accounts; these are isolated test fixtures and are not the default seeded development credentials.

| Role | Email | Institution / Department | Default Password |
| :--- | :--- | :--- | :--- |
| **Platform Admin** | `admin@certichain.local` | Platform System Administrator | `Password@123` |
| **Institution Admin (Registrar)** | `registrar@nit.local` | National Institute of Technology | `Password@123` |
| **Department Officer** | `officer.cse@nit.local` | Computer Science & Engineering (NIT) | `Password@123` |
| **Department Officer** | `officer.ece@nit.local` | Electronics & Communication (NIT) | `Password@123` |
| **Student** | `aarav.kumar@student.nit.local` | Computer Science & Engineering (NIT) | `Password@123` |
