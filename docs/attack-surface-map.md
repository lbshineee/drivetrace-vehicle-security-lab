# DriveTrace Attack Surface Map

## External API endpoints

| Endpoint | Method | Auth required | Notes |
|---|---:|---:|---|
| `/health` | GET | No | Service status |
| `/api/login` | POST | No | Issues bearer token |
| `/api/me/vehicles` | GET | Yes | Lists assigned vehicles |
| `/api/vehicle/command` | POST | Yes | Main command surface |
| `/api/telemetry` | POST | No in MVP | Simulated telemetry ingestion |
| `/api/debug/sessions` | GET | No in MVP | Intentionally exposed debug endpoint for later remediation |

## Main attack chain

```text
Authenticated user
  -> obtains token
  -> lists assigned vehicle VEH-1001
  -> modifies request body to target VEH-2002
  -> API checks authentication but not ownership
  -> command executes against another user's vehicle
```

## Source files to audit

| File | Focus area |
|---|---|
| `backend/server.js` | Authentication, vehicle command authorization, audit logging |
| `backend/test-attack.js` | Reproduction and retest evidence |
| `detections/detect_command_abuse.js` | Detection rules for command abuse |
