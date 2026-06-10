# DriveTrace Remediation Report

## DT-001 Remediation: Object-Level Authorization Enforcement

### Fix summary

The vehicle command path now rejects requests where the authenticated user's `userId` does not match the target vehicle's `ownerUserId`.

### Security control

Server-side ownership check:

```text
session.userId must equal vehicle.ownerUserId before command execution
```

### Retest evidence

| Test | Vulnerable mode | Secure mode |
|---|---:|---:|
| Alice commands Alice vehicle | 200 | 200 |
| Alice commands Bob vehicle | 200 vulnerable | 403 blocked |
| Invalid vehicle ID | 404 | 404 |
| Invalid command | 400 | 400 |

### Next hardening items

- Remove or protect `/api/debug/sessions`
- Add command rate limiting
- Add structured security headers
- Require authentication for telemetry ingestion or use device identity
- Add CI tests for authorization boundaries
- Add correlation between API commands and telemetry/CAN-style events
