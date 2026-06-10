# DriveTrace Red-Team Report

## Executive Summary

DriveTrace is a simulated connected-vehicle platform used to practice safe red-team assessment workflow. The assessment identified two security issues: broken object-level authorization in the vehicle command API and an exposed debug sessions endpoint. Both findings are reproducible in vulnerable mode and remediated in secure mode.

This report documents scope, methodology, findings, impact, remediation, and retest evidence.

## Scope

### In scope

- Mock connected-vehicle backend API
- Demo user accounts and vehicle ownership model
- Vehicle command workflow
- Audit logging
- Simulated telemetry and mock CAN-style logs
- Local-only security testing against the DriveTrace lab

### Out of scope

- Real vehicles
- Tesla systems
- Third-party systems
- Real CAN bus hardware
- Internet-facing infrastructure

## Methodology

1. Reviewed backend routes and authorization logic.
2. Mapped the vehicle command attack surface.
3. Authenticated as a normal driver account.
4. Attempted cross-vehicle command execution by modifying the `vehicleId` request parameter.
5. Reviewed audit logs for execution and blocking evidence.
6. Implemented secure mode controls.
7. Re-ran regression tests to confirm remediation and preserve expected owner behavior.

## Findings

| ID | Finding | Severity | Status |
|---|---|---:|---|
| DT-001 | Broken object-level authorization in vehicle command API | High | Fixed in secure mode |
| DT-002 | Exposed debug sessions endpoint | Medium | Fixed in secure mode |

## Finding DT-001: Broken Object-Level Authorization

### Affected endpoint

`POST /api/vehicle/command`

### Summary

The vulnerable implementation authenticated the user but did not verify whether the user owned the requested vehicle before executing a command. This allowed Alice, who owns `VEH-1001`, to send an `UNLOCK` command to Bob's `VEH-2002` by modifying the `vehicleId` request parameter.

### Reproduction

1. Start vulnerable mode:

```bash
cd backend
npm start
```

2. Run the attack reproduction:

```bash
npm run attack:vuln
```

3. Observe that the unauthorized cross-vehicle command executes.

### Impact

In a real connected-vehicle backend, this class of issue could allow unauthorized users to control vehicle functions exposed through backend command APIs. DriveTrace uses only safe simulated commands and mock vehicle records.

### Root cause

The API enforced authentication but skipped object-level authorization before command execution.

### Remediation

Secure mode validates ownership before executing a vehicle command:

```js
const ownsVehicle = isVehicleOwner(session.userId, vehicleId);

if (ENFORCE_OWNERSHIP && !ownsVehicle) {
  return json(res, 403, { error: 'User is not authorized for this vehicle' });
}
```

### Retest

```bash
npm run test:security
```

Secure mode returns HTTP `403` for unauthorized cross-vehicle commands while still allowing owners to command their assigned vehicles.

## Finding DT-002: Exposed Debug Sessions Endpoint

### Affected endpoint

`GET /api/debug/sessions`

### Summary

Vulnerable mode exposes active session entries through a debug endpoint. This models a common internal debug-route exposure risk.

### Reproduction

Run the security regression suite:

```bash
npm run test:security
```

The vulnerable-mode test confirms that `/api/debug/sessions` returns session data.

### Impact

In a real system, exposed debug endpoints can leak credentials, session material, internal identifiers, and operational state.

### Remediation

Secure mode disables the debug endpoint by default unless explicitly enabled for local testing:

```js
if (!ALLOW_DEBUG_SESSIONS) {
  return json(res, 404, { error: 'Not found' });
}
```

### Retest

The regression suite confirms that secure mode returns HTTP `404` for `/api/debug/sessions`.

## Retest Evidence

`security-tests/security-regression.js` launches both vulnerable and secure modes, reproduces the vulnerable behavior, verifies remediations, and writes results to `security-tests/test-results.md`.

Expected result:

```text
PASS [FINDING-001] Vulnerable mode executes unauthorized cross-vehicle command.
PASS [FINDING-002] Vulnerable mode exposes session debug endpoint.
PASS [RETEST-001] Secure mode blocks unauthorized cross-vehicle command with HTTP 403.
PASS [CONTROL-001] Secure mode still allows authorized owner command.
PASS [RETEST-002] Secure mode disables exposed debug sessions endpoint.
```

## Lessons Learned

- Authentication is not sufficient for command APIs; object-level authorization is required.
- Security fixes should preserve legitimate product behavior.
- Debug routes need explicit environment guards and authorization controls.
- A useful security project should include reproduction, remediation, and retesting—not only vulnerable code.
