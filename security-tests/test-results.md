# DriveTrace Security Regression Test Results

Generated: 2026-06-10T06:05:39.751Z

- PASS [FINDING-001] Vulnerable mode executes unauthorized cross-vehicle command.
- PASS [FINDING-002] Vulnerable mode exposes session debug endpoint.
- PASS [RETEST-001] Secure mode blocks unauthorized cross-vehicle command with HTTP 403.
- PASS [CONTROL-001] Secure mode still allows authorized owner command.
- PASS [RETEST-002] Secure mode disables exposed debug sessions endpoint.

## Coverage

| Test | Purpose | Expected secure result |
|---|---|---|
| FINDING-001 / RETEST-001 | Broken object-level authorization in vehicle command API | Unauthorized vehicle command receives HTTP 403 |
| CONTROL-001 | Authorized command flow still works after patch | Vehicle owner can still command owned vehicle |
| FINDING-002 / RETEST-002 | Exposed debug session endpoint | Debug endpoint returns HTTP 404 in secure mode |
