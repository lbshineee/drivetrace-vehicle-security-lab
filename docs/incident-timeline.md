# DriveTrace Incident Timeline Template

| Time | Event | Evidence | Analyst note |
|---|---|---|---|
| T0 | Alice authenticates | `LOGIN_SUCCESS` audit record | Normal login |
| T1 | Alice lists assigned vehicles | `LIST_MY_VEHICLES`, resultCount=1 | Alice owns `VEH-1001` only |
| T2 | Alice sends command to `VEH-2002` | `VEHICLE_COMMAND` audit record | Cross-object command attempt |
| T3 | Command executes in vulnerable mode | outcome=`UNAUTHORIZED_EXECUTED` | High-severity finding |
| T4 | Patch enabled | server in secure mode | Ownership enforced |
| T5 | Retest performed | outcome=`BLOCKED_UNAUTHORIZED_OBJECT_ACCESS` | Fix verified |
