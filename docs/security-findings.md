# Security Findings

## DT-001: Broken Object-Level Authorization in Vehicle Command API

**Severity:** High  
**Status:** Fixed in secure mode  
**Affected endpoint:** `POST /api/vehicle/command`

### Summary

The vulnerable implementation authenticated the user but did not verify whether the authenticated user was authorized to command the requested vehicle object. A driver assigned to one simulated vehicle could modify the `vehicleId` parameter and issue commands to another user's vehicle.

### Attack path

1. Alice authenticates with valid credentials.
2. Alice lists her assigned vehicles and receives `VEH-1001`.
3. Alice submits a command request using Bob's `vehicleId`, `VEH-2002`.
4. In vulnerable mode, the backend checks only that Alice is authenticated.
5. The unauthorized command executes successfully.

### Impact

In a real connected-vehicle platform, this class of flaw could allow unauthorized control of vehicle functions exposed through backend command APIs. DriveTrace uses only simulated data and mock commands.

### Root cause

The API performed authentication but did not enforce object-level authorization before executing a vehicle command.

### Remediation

The secure mode validates ownership before command execution:

```js
if (ENFORCE_OWNERSHIP && !ownsVehicle) {
  return json(res, 403, { error: 'User is not authorized for this vehicle' });
}
```

### Retest evidence

`npm run test:security` verifies that the same unauthorized command receives HTTP `403` in secure mode, while authorized owner commands still work.

---

## DT-002: Exposed Debug Session Endpoint

**Severity:** Medium  
**Status:** Fixed in secure mode  
**Affected endpoint:** `GET /api/debug/sessions`

### Summary

The vulnerable mode exposes a debug endpoint that returns active bearer-token session data. This models a common internal-tool/debug-route exposure risk.

### Attack path

1. An unauthenticated requester calls `/api/debug/sessions`.
2. Vulnerable mode returns active session entries.
3. This could leak sensitive session material or operational metadata.

### Impact

In a real system, exposed debug routes may disclose sensitive credentials, internal state, account metadata, or security-relevant identifiers.

### Root cause

The debug endpoint was reachable without an environment guard or authorization control.

### Remediation

Secure mode disables the endpoint unless explicitly enabled for local testing:

```js
if (!ALLOW_DEBUG_SESSIONS) {
  return json(res, 404, { error: 'Not found' });
}
```

### Retest evidence

`npm run test:security` verifies that `/api/debug/sessions` returns HTTP `404` in secure mode.
