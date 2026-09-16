# CertiChain — Dependency & Supply-Chain Security Policy

## Purpose

Protect CertiChain from malicious, compromised, typosquatted, abandoned, vulnerable, or unnecessary dependencies and downloaded tools.

## Mandatory Rules

### 1. Verify Before Install

Before adding a dependency, verify:

- official package name,
- official repository/homepage,
- legitimate maintainer or organization,
- stable version,
- compatibility,
- current security advisories,
- maintenance/activity,
- license compatibility where relevant.

### 2. Official Sources

Prefer:

- official npm registry package,
- official GitHub repository,
- official vendor/project documentation,
- official release artifacts.

Do not use random download sites or unofficial mirrors when an official source exists.

### 3. Stable Versions

Prefer a current stable release that is compatible and security-safe.

Do not automatically choose:
- alpha,
- beta,
- nightly,
- experimental,
- deprecated,
- abandoned versions.

"Newest" is not automatically "safest."

### 4. Security Advisories

Before adding or upgrading a security-sensitive dependency, check current advisories.

If a version is affected by an unresolved critical/high-severity vulnerability, do not use it.

Previously reported vulnerabilities must be evaluated based on the affected versions and available patched releases; do not label an entire project permanently unsafe merely because it once had an advisory.

### 5. Tailwind CSS

Use a stable Tailwind CSS release from major version 4 or newer unless a documented compatibility/security reason requires another version.

Do not downgrade merely to silence an unrelated build problem.

### 6. Axios and Similar Libraries

The project may use a dependency only after checking its current package/release/security status.

Do not assume a library is safe merely because it is popular.

Do not assume a library is unsafe forever merely because a past supply-chain/security incident occurred.

### 7. Dependency Minimization

Before adding a package, ask:

`Can the requirement be safely implemented with the existing stack or standard library?`

If yes, avoid adding another dependency.

### 8. Lockfiles

Use the package manager's lockfile.

Do not manually rewrite lockfiles.

Review unexpected dependency-tree changes.

### 9. Installation Scripts

Do not execute arbitrary installation scripts or downloaded binaries from unknown sources.

If a package requests unusual privileged/system access, stop and investigate.

### 10. Suspicious Packages

Stop if a package appears:

- typosquatted,
- malicious,
- suspiciously named,
- unexpectedly maintained by an unrelated publisher,
- abandoned,
- deprecated,
- or inconsistent with the official project.

Report the concern and propose a safe alternative.

### 11. Existing Remix IDE

The user already has Remix IDE installed.

Do not reinstall, replace, or download another Remix distribution unless explicitly requested.

### 12. Documentation

When a dependency materially affects architecture or security, record the decision in `PROJECT_MEMORY.md` or `CHANGELOG.md`.

## Security-First Rule

When dependency safety cannot be established confidently, **do not install it just to keep progress moving**. Stop, explain the uncertainty, and seek a safe verified path.
