# CertiChain — RBAC Specification

## Roles

- PLATFORM_ADMIN
- INSTITUTION_ADMIN
- DEPARTMENT_OFFICER
- STUDENT
- PUBLIC_VERIFIER

## Permission Matrix

| Capability | Platform Admin | Institution Admin | Department Officer | Student | Public |
|---|---:|---:|---:|---:|---:|
| Manage institutions | YES | NO | NO | NO | NO |
| Manage institution admins | YES | NO | NO | NO | NO |
| Manage institution users | NO | YES | NO | NO | NO |
| View assigned students | NO | YES | YES | OWN | NO |
| Manage academic data | NO | YES | YES | LIMITED OWN | NO |
| Create certificate request | NO | YES | YES | YES | NO |
| Verify academic eligibility | NO | YES | YES | NO | NO |
| Approve certificate issuance | NO | YES | NO | NO | NO |
| Generate certificate | NO | YES | NO | NO | NO |
| Initiate blockchain issuance | NO | YES | NO | NO | NO |
| View blockchain proof | YES | YES | YES | OWN | PUBLIC RESULT |
| Revoke certificate | NO | YES | NO | NO | NO |
| View own certificates | NO | YES | YES | YES | NO |
| Download own/authorized certificate | NO | YES | YES | YES | NO |
| Public certificate verification | YES | YES | YES | YES | YES |
| Upload PDF for integrity check | YES | YES | YES | YES | YES |
| Modify issued certificate | NO | NO | NO | NO | NO |

## Backend Enforcement

Every protected API must verify:

1. Authentication.
2. Role.
3. Institution/department ownership where applicable.
4. Resource ownership where applicable.

Frontend visibility is not considered security.

## Blockchain Authorization

Application RBAC and blockchain authorization are separate.

The smart contract must only permit authorized issuer wallet actions.

The Student wallet must never be accepted as an issuer.

## Public Access

Public verification must expose only the fields explicitly allowed by the product specification.
