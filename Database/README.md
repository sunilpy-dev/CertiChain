# CertiChain — Database Setup Guide

## PostgreSQL Setup

1. Create database:
```sql
CREATE DATABASE certichain;
```

2. Run schema:
```bash
psql -U postgres -d certichain -f Database/schema.sql
```

3. Run seed data (development/testing):
```bash
psql -U postgres -d certichain -f Database/seed.sql
```

## Seed Accounts (Development)
All seeded user passwords are: `Password123!`

- **Platform Admin:** `admin@certichain.local`
- **Institution Admin / Registrar:** `registrar@nit.local`
- **Department Officer:** `officer.cse@nit.local`
- **Student:** `aarav.kumar@student.nit.local`
