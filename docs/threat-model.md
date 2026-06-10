# DriveTrace Threat Model

## System under assessment

DriveTrace is a simulated connected-vehicle platform with:

- user authentication
- user-to-vehicle assignments
- vehicle command API
- telemetry ingestion endpoint
- audit logging
- simulated CAN-style messages

## Assets

| Asset | Security goal |
|---|---|
| Vehicle command API | Only authorized users can issue commands to assigned vehicles |
| Session tokens | Tokens cannot be exposed through debug endpoints or logs |
| Vehicle telemetry | Telemetry cannot be modified or misused to hide suspicious behavior |
| Audit logs | Logs must preserve enough context for incident investigation |
| User-to-vehicle mapping | Object-level access must be enforced consistently |

## Trust boundaries

1. External client to backend API
2. Backend API to internal vehicle command handler
3. Telemetry simulator to backend ingestion endpoint
4. Backend application to audit log

## Primary attacker model

An authenticated low-privilege user attempts to control or inspect another user's simulated vehicle by modifying request parameters.

## Top risks

| Risk | Category | Impact |
|---|---|---|
| Broken object-level authorization | API security | Unauthorized command execution |
| Exposed debug endpoint | Security exposure | Session/token leakage |
| Insufficient audit context | Detection gap | Investigation difficulty |
| Missing command-rate limits | Abuse prevention | Repeated suspicious commands |
