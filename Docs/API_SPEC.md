# CertiChain — API Specification

## 1. API Principles

- Base path: `/api`
- JSON for normal request/response bodies.
- Multipart upload for PDF verification.
- Authentication through secure bearer token/session mechanism as implemented.
- Backend enforces RBAC.
- Consistent HTTP status codes.
- Never expose private keys, password hashes, or internal filesystem paths.
- Validate all input server-side.

## 2. Authentication

### POST `/api/auth/register`

Purpose: create an allowed account.

Request:
```json
{
  "fullName": "Aarav Sharma",
  "email": "aarav@example.com",
  "password": "..."
}
```

Registration rules depend on role/institution onboarding. Public self-registration must not allow arbitrary creation of privileged roles.

Response: authenticated user/session or pending registration result.

### POST `/api/auth/login`

Request:
```json
{
  "email": "aarav@example.com",
  "password": "..."
}
```

Response:
```json
{
  "user": {
    "id": "...",
    "fullName": "Aarav Sharma",
    "role": "STUDENT",
    "institutionId": "..."
  }
}
```

### GET `/api/auth/me`

Returns the current authenticated user's safe profile.

## 3. Institution/Admin APIs

### GET `/api/institutions`

Platform Admin only.

### POST `/api/institutions`

Platform Admin only.

### GET `/api/institutions/:institutionId/users`

Institution Admin or authorized Platform Admin.

### POST `/api/institutions/:institutionId/users`

Create/activate an institution user with an approved role.

Never allow arbitrary public role escalation.

## 4. Student APIs

### GET `/api/students/me`

Return current student's profile.

### PUT `/api/students/me`

Update allowed student profile fields.

### POST `/api/certificate-requests`

Student creates a certificate request.

Request:
```json
{
  "certificateType": "BE_DEGREE"
}
```

Initial status:
`PENDING_VERIFICATION`

### GET `/api/certificate-requests`

Student sees own requests. Authorized institutional users see requests within their scope.

### GET `/api/certificate-requests/:requestId`

Return request details according to role.

## 5. Department Verification

### POST `/api/certificate-requests/:requestId/verify`

Department Officer only.

Request:
```json
{
  "decision": "VERIFY"
}
```

Successful result moves:
`PENDING_VERIFICATION → DEPARTMENT_VERIFIED`

### POST `/api/certificate-requests/:requestId/reject`

Department Officer or authorized reviewer.

Request:
```json
{
  "reason": "Academic eligibility requirements not satisfied."
}
```

Moves request to `REJECTED`.

## 6. Registrar Approval

### POST `/api/certificate-requests/:requestId/approve`

Institution Admin only.

Moves:
`PENDING_APPROVAL → APPROVED`

The backend must verify that the request has completed department verification.

### POST `/api/certificate-requests/:requestId/reject`

Institution Admin only.

## 7. Certificate Generation

### POST `/api/certificate-requests/:requestId/generate`

Institution Admin only.

Actions:
1. Validate request is `APPROVED`.
2. Generate Certificate ID.
3. Generate standardized PDF.
4. Generate QR.
5. Save PDF to controlled local storage.
6. Calculate SHA-256.
7. Save certificate metadata/hash.
8. Prepare for blockchain issuance.

This operation must not by itself claim that blockchain issuance has happened.

## 8. Blockchain Issuance

### POST `/api/certificates/:certificateId/issue`

Institution Admin only.

The implementation must coordinate the approved wallet/blockchain flow.

Possible response states:
- transaction submitted,
- confirmation pending,
- confirmed,
- failed.

The application must not mark `ISSUED` before confirmation.

### GET `/api/certificates/:certificateId/blockchain`

Authorized users may retrieve blockchain proof/transaction metadata.

## 9. Certificate APIs

### GET `/api/certificates/my`

Student's own certificates.

### GET `/api/certificates/:certificateId`

Authenticated authorized access.

### GET `/api/certificates/:certificateId/download`

Controlled file response.

Never expose absolute filesystem paths.

## 10. Public Verification

### GET `/api/verification/certificates/:certificateId`

Public endpoint.

Response should include only permitted public fields:

```json
{
  "found": true,
  "certificate": {
    "certificateId": "CERT-2026-000001",
    "studentName": "Aarav Sharma",
    "course": "B.E. Computer Engineering",
    "department": "Computer Engineering",
    "graduationYear": 2026,
    "institution": "Example Institute",
    "issueDate": "2026-09-15",
    "status": "ISSUED"
  },
  "blockchain": {
    "registered": true,
    "issuerWallet": "0x...",
    "transactionHash": "0x..."
  }
}
```

Do not expose passwords, email addresses, internal IDs, storage keys, or unnecessary private data.

## 11. PDF Integrity Verification

### POST `/api/verification/certificates/:certificateId/pdf`

Multipart upload with one PDF.

Server actions:
1. Validate MIME/type and file signature.
2. Apply file-size limit.
3. Calculate SHA-256.
4. Compare against official certificate hash.
5. Where supported, extract standardized fields.
6. Compare fields against issued snapshot.
7. Return a clear integrity result.

Example:
```json
{
  "certificateId": "CERT-2026-000001",
  "hashMatch": false,
  "overallResult": "TAMPERED",
  "fieldChecks": [
    {
      "field": "cgpa",
      "official": "8.65",
      "uploaded": "10.00",
      "match": false
    }
  ]
}
```

Do not persist uploaded verification PDFs unless explicitly required; process them transiently where possible.

## 12. Revocation

### POST `/api/certificates/:certificateId/revoke`

Institution Admin only.

Request:
```json
{
  "reason": "Certificate revoked due to an administrative correction."
}
```

The reason is stored off-chain.

Blockchain revocation must succeed/confirm before the final certificate status is considered revoked.

## 13. Error Format

Use a consistent structure:

```json
{
  "error": {
    "code": "CERTIFICATE_NOT_FOUND",
    "message": "Certificate could not be found."
  }
}
```

Do not return stack traces or secrets to clients.

## 14. HTTP Status Guidance

- `200` successful read/action
- `201` created
- `400` validation error
- `401` unauthenticated
- `403` authenticated but forbidden
- `404` resource not found
- `409` state/conflict issue
- `413` upload too large
- `422` semantically invalid request
- `500` unexpected server error
- `503` dependency unavailable, such as blockchain node

## 15. API State Rule

API routes must respect the certificate lifecycle and reject invalid transitions rather than forcing a status.
