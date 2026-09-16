# CertiChain — UI/UX Design Specification

## Design Goal

The UI should communicate **trust, institutional authority, verification, and clarity**.

It must look like a credible academic/institutional platform rather than a generic cryptocurrency dashboard.

The blockchain should be visible where it provides useful trust evidence, but the interface must remain understandable to a non-technical evaluator.

## Design Principles

1. Clean and professional institutional appearance.
2. Clear hierarchy and readable typography.
3. Minimal visual clutter.
4. Strong status communication.
5. Consistent components across roles.
6. Responsive desktop-first design with usable mobile verification.
7. Do not overuse blockchain/crypto imagery.
8. Verification results should be understandable at a glance.
9. Errors and loading states must be designed, not improvised.
10. Accessibility and keyboard usability should be considered.

## Visual Direction

Preferred visual language:

- Modern academic institution.
- Professional and trustworthy.
- Subtle premium feel.
- Light, clean surfaces.
- Restrained use of gradients/decorative effects.
- Clear cards, tables, forms, badges, and confirmation panels.
- Avoid excessive glassmorphism, neon crypto aesthetics, or gaming-style dashboards.

Exact color tokens and typography may be refined through Stitch, but the resulting design must preserve this direction.

## Application Shell

Authenticated pages should use:

- left/sidebar navigation on desktop,
- compact navigation on smaller screens,
- top bar with user identity and institution context,
- consistent page title and breadcrumb/context area,
- reusable cards/tables/forms,
- consistent status badges.

## Role Dashboards

### Platform Admin
Focus:
- institution overview,
- user/institution management,
- platform activity,
- audit information.

### Institution Admin / Registrar
Focus:
- pending approvals,
- certificates awaiting issuance,
- issued/revoked certificates,
- blockchain issuance activity,
- important actions.

### Department Officer
Focus:
- pending student verification,
- academic information,
- certificate requests,
- verification/rejection actions.

### Student
Focus:
- certificate request,
- current request status,
- issued certificates,
- download/share,
- verification information.

## Public Verification Page

This is a high-priority screen.

The page should immediately communicate:

- certificate found/not found,
- current status,
- student name,
- institution,
- course/department,
- issue date,
- certificate ID,
- blockchain proof summary.

Example hierarchy:

`CERTIFICATE VERIFICATION`

`✓ Certificate Found`

`VALID / REVOKED / NOT FOUND / TAMPERED`

Then official details and proof information.

## PDF Integrity Result

Use a clear comparison panel.

Example:

```text
Certificate Integrity Check

Certificate ID       ✓ MATCH
Student Name         ✓ MATCH
Course               ✓ MATCH
Graduation Year      ✓ MATCH

CGPA
Official             8.65
Uploaded             10.00
                     ✗ MISMATCH

Overall
✗ Certificate Modified
```

Do not make the user understand hashes to understand the result.

Technical hash/transaction information can be shown in a secondary "Blockchain Proof" section.

## Certificate Preview

The certificate itself should look like an academic certificate.

Include:

- institution identity,
- certificate title,
- student details,
- academic information,
- certificate ID,
- issue information,
- QR code,
- verification instruction.

Avoid making the certificate look like a crypto/NFT collectible.

## Forms

Forms should:

- clearly label required fields,
- validate inline,
- show useful errors,
- preserve entered data when possible,
- confirm destructive actions.

## Status System

Use consistent visual status badges for:

- Pending Verification
- Department Verified
- Pending Approval
- Approved
- Issuing
- Issued / Valid
- Rejected
- Revoked
- Tampered / Integrity Failed

Do not rely on color alone; pair status with text/icon where appropriate.

## Loading and Error States

Every asynchronous workflow must have intentional states.

Examples:
- blockchain transaction pending,
- PDF generating,
- certificate verification loading,
- upload processing,
- wallet connection failure,
- blockchain unavailable,
- certificate not found.

## Stitch Usage

Stitch should be used to explore and produce UI designs from this specification.

Generated designs are proposals, not permission to change product requirements.

Before implementation:
1. Compare design against `PRD.md`.
2. Remove features not in scope.
3. Preserve role boundaries.
4. Preserve verification flow.
5. Approve the design direction.
6. Antigravity implements the approved design.

## UI Anti-Patterns

Avoid:
- fake blockchain metrics,
- meaningless crypto terminology,
- unnecessary charts,
- excessive animations,
- hidden critical actions,
- role permissions represented only visually,
- public exposure of private data,
- adding screens solely because a design generator produced them.

## UI Reference Image Policy

The images stored under `Docs/UI/` are authoritative visual references
for layout, hierarchy, spacing, component structure, typography,
interaction patterns, and visual presentation.

However, text, technologies, integrations, blockchain networks,
storage systems, protocols, or features visually represented in the
reference images are NOT automatically part of the product scope.

The implementation MUST follow the locked project architecture,
PRD, RULES.md, SCOPE_GUARD.md, and technical specifications.

For example, if a reference image displays:

- IPFS
- Sepolia
- Etherscan
- W3C Verifiable Credentials
- Zero-Knowledge Proofs
- ERC standards
- Cloud storage

these must NOT be implemented unless they are explicitly approved
by the project's locked documentation or by human instruction.

The UI should reproduce the intended user experience using the
actual CertiChain architecture.

Reference images are visual specifications, not technology specifications.
