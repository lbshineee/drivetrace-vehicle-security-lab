# Interview Walkthrough

Use this as the 60-second explanation if an interviewer asks about DriveTrace.

## 60-second version

DriveTrace is a simulated connected-vehicle red-team lab. I built a mock vehicle command backend, demo accounts, assigned vehicles, structured audit logs, a telemetry simulator, and mock CAN-style log analysis. The main security finding is broken object-level authorization: Alice owns `VEH-1001`, but in vulnerable mode she can modify the `vehicleId` and send an `UNLOCK` command to Bob's `VEH-2002`. I documented the exploit path, impact, root cause, fix, and retest results.

I then implemented secure mode, which enforces vehicle ownership before command execution, disables an exposed debug sessions endpoint, and adds a repeatable security regression suite. The test suite proves the vulnerable behavior, verifies the patch, and checks that legitimate owner commands still work.

## Why this is relevant to red team work

- It models a realistic product-security issue: authorization failure in a command API.
- It includes source-code review, exploit reproduction, remediation, and retesting.
- It avoids targeting real systems and keeps the work scoped to a safe simulation.
- It connects offensive thinking with engineering-quality regression tests.

## Best technical details to mention

- The vulnerability is not authentication bypass; Alice is authenticated. The issue is missing object-level authorization.
- The fix must preserve normal product behavior: Alice should still be able to command her own vehicle.
- The audit log records `UNAUTHORIZED_EXECUTED` in vulnerable mode and `BLOCKED_UNAUTHORIZED_OBJECT_ACCESS` in secure mode.
- The CI workflow runs the regression suite on push/pull request.
