# DriveTrace

**DriveTrace: Red-Team Assessment of a Simulated Connected Vehicle Platform**

DriveTrace is a safe security lab that models a connected-vehicle command platform and documents a realistic red-team/product-security workflow:

- vehicle command API
- user-to-vehicle authorization
- audit logging
- telemetry simulation
- mock CAN-style message analysis
- exploit reproduction
- remediation and retesting
- repeatable security regression tests
- detection logic for suspicious command behavior

> **Scope note:** This project uses only simulated vehicle data and mock CAN-style messages. It does not target real vehicles, real Tesla systems, or any third-party infrastructure.

## Why this matters

Connected-vehicle systems depend on strict authorization around vehicle ownership and command execution. DriveTrace models how a broken object-level authorization flaw could allow an authenticated user to send commands to a vehicle they do not own, then demonstrates secure remediation and regression testing.

## Current attack chains

### DT-001: Broken object-level authorization

A normal user can authenticate, then modify a `vehicleId` parameter and send commands to a vehicle they do not own. Vulnerable mode demonstrates the bug. Secure mode enforces ownership checks and blocks the attack.

### DT-002: Exposed debug sessions endpoint

Vulnerable mode exposes `/api/debug/sessions`, modeling a common internal debug-route exposure. Secure mode disables the endpoint by default.

See [`docs/security-findings.md`](docs/security-findings.md) for write-ups.

## Repository layout

```text
backend/              Mock connected-vehicle API and audit logging
telemetry-simulator/  Simulated vehicle telemetry generator
can-simulator/        Mock CAN-style log and anomaly analyzer
detections/           Detection scripts for suspicious command activity
security-tests/       Repeatable security regression suite
docs/                 Threat model, findings, reports, and interview walkthrough
.github/workflows/    CI workflow for security regression tests
```

## Quick start

Requires Node.js 18+.

### One-command security regression test

From the repository root:

```bash
npm run test:security
```

Expected output:

```text
PASS [FINDING-001] Vulnerable mode executes unauthorized cross-vehicle command.
PASS [FINDING-002] Vulnerable mode exposes session debug endpoint.
PASS [RETEST-001] Secure mode blocks unauthorized cross-vehicle command with HTTP 403.
PASS [CONTROL-001] Secure mode still allows authorized owner command.
PASS [RETEST-002] Secure mode disables exposed debug sessions endpoint.
```

The test writes a Markdown summary to:

```text
security-tests/test-results.md
```

### Manual vulnerable-mode demo

```bash
cd backend
npm start
```

In a second terminal:

```bash
cd backend
npm run attack:vuln
```

### Manual secure-mode retest

```bash
cd backend
npm run start:secure
```

In a second terminal:

```bash
cd backend
npm run attack:secure
```

### Run telemetry simulation

```bash
cd telemetry-simulator
node simulate-telemetry.js
```

### Run command-abuse detection on audit logs

```bash
cd detections
node detect_command_abuse.js ../backend/audit.log
```

### Run mock CAN-style analysis

```bash
cd can-simulator
node analyze-can.js simulated_can_log.csv
```

## Demo accounts

| User | Password | Assigned vehicles |
|---|---|---|
| alice@example.com | password123 | VEH-1001 |
| bob@example.com | password123 | VEH-2002 |
| analyst@example.com | password123 | none / analyst role |

## What this project demonstrates

- Secure backend/API engineering
- Source-code auditing mindset
- Broken object-level authorization testing
- Safe exploit reproduction in a controlled lab
- Remediation and retesting discipline
- Security regression testing
- Audit-log-based detection thinking
- Automotive-security awareness using mock vehicle command and CAN-style data

## Resume bullet draft

**DriveTrace — Simulated Connected Vehicle Red-Team Lab**
- Built a simulated connected-vehicle platform with authentication, fleet APIs, vehicle command workflows, telemetry logs, and mock CAN-style messages to model vehicle software attack surfaces.
- Conducted source-code review and security testing to identify broken object-level authorization in vehicle command APIs; documented exploit path, impact, affected code, remediation, and retest results in a red-team style report.
- Implemented authorization fixes, security regression tests, structured audit logs, and detection logic for suspicious command attempts across simulated fleet telemetry.

## Interview prep

See [`docs/interview-walkthrough.md`](docs/interview-walkthrough.md) for a concise explanation of the project, its relevance to red-team work, and technical talking points.
