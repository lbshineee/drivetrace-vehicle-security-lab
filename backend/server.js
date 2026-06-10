import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';

const PORT = Number(process.env.PORT || 3000);
const SECURITY_MODE = process.env.SECURITY_MODE || (process.env.ENFORCE_OWNERSHIP === 'true' ? 'secure' : 'vulnerable');
const ENFORCE_OWNERSHIP = SECURITY_MODE === 'secure' || process.env.ENFORCE_OWNERSHIP === 'true';
const ALLOW_DEBUG_SESSIONS = SECURITY_MODE !== 'secure' || process.env.ALLOW_DEBUG_SESSIONS === 'true';
const AUDIT_LOG = new URL('./audit.log', import.meta.url);

const users = [
  { id: 'U-100', email: 'alice@example.com', password: 'password123', role: 'driver' },
  { id: 'U-200', email: 'bob@example.com', password: 'password123', role: 'driver' },
  { id: 'U-900', email: 'analyst@example.com', password: 'password123', role: 'analyst' }
];

const vehicles = [
  { id: 'VEH-1001', ownerUserId: 'U-100', vin: 'SIMVIN0000001001', displayName: 'Alice Model X Sim', state: { locked: true, climate: 'off' } },
  { id: 'VEH-2002', ownerUserId: 'U-200', vin: 'SIMVIN0000002002', displayName: 'Bob Model 3 Sim', state: { locked: true, climate: 'off' } }
];

const sessions = new Map();
const telemetry = [];

function writeAudit(event) {
  const record = {
    ts: new Date().toISOString(),
    enforceOwnership: ENFORCE_OWNERSHIP,
    ...event
  };
  fs.appendFileSync(AUDIT_LOG, JSON.stringify(record) + '\n');
}

function json(res, status, body) {
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
    // Deliberately basic security headers for MVP; improve in remediation phase.
    'X-DriveTrace-Lab': 'simulated-security-lab'
  });
  res.end(payload);
}

async function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1_000_000) {
        req.destroy();
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function getBearerToken(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return null;
  return auth.slice('Bearer '.length).trim();
}

function getSession(req) {
  const token = getBearerToken(req);
  if (!token) return null;
  return sessions.get(token) || null;
}

function requireAuth(req, res) {
  const session = getSession(req);
  if (!session) {
    json(res, 401, { error: 'Authentication required' });
    return null;
  }
  return session;
}

function isVehicleOwner(userId, vehicleId) {
  return vehicles.some(v => v.id === vehicleId && v.ownerUserId === userId);
}

function findVehicle(vehicleId) {
  return vehicles.find(v => v.id === vehicleId);
}

function allowedCommand(command) {
  return ['LOCK', 'UNLOCK', 'CLIMATE_ON', 'CLIMATE_OFF'].includes(command);
}

async function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'GET' && url.pathname === '/health') {
    return json(res, 200, {
      status: 'ok',
      service: 'DriveTrace API',
      mode: SECURITY_MODE,
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/login') {
    const body = await readJson(req);
    const user = users.find(u => u.email === body.email && u.password === body.password);
    if (!user) {
      writeAudit({ type: 'LOGIN_FAILED', email: body.email, ip: req.socket.remoteAddress });
      return json(res, 401, { error: 'Invalid credentials' });
    }

    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, { userId: user.id, email: user.email, role: user.role });
    writeAudit({ type: 'LOGIN_SUCCESS', userId: user.id, email: user.email, ip: req.socket.remoteAddress });
    return json(res, 200, { token, user: { id: user.id, email: user.email, role: user.role } });
  }

  if (req.method === 'GET' && url.pathname === '/api/me/vehicles') {
    const session = requireAuth(req, res);
    if (!session) return;

    const assigned = vehicles
      .filter(v => v.ownerUserId === session.userId)
      .map(v => ({ id: v.id, vin: v.vin, displayName: v.displayName, state: v.state }));

    writeAudit({ type: 'LIST_MY_VEHICLES', userId: session.userId, resultCount: assigned.length });
    return json(res, 200, { vehicles: assigned });
  }

  if (req.method === 'POST' && url.pathname === '/api/vehicle/command') {
    const session = requireAuth(req, res);
    if (!session) return;

    const body = await readJson(req);
    const { vehicleId, command } = body;
    const vehicle = findVehicle(vehicleId);

    if (!vehicle) {
      writeAudit({ type: 'VEHICLE_COMMAND', outcome: 'VEHICLE_NOT_FOUND', userId: session.userId, vehicleId, command });
      return json(res, 404, { error: 'Vehicle not found' });
    }

    if (!allowedCommand(command)) {
      writeAudit({ type: 'VEHICLE_COMMAND', outcome: 'INVALID_COMMAND', userId: session.userId, vehicleId, command });
      return json(res, 400, { error: 'Unsupported command' });
    }

    const ownsVehicle = isVehicleOwner(session.userId, vehicleId);

    // Vulnerability: in default mode, authenticated users can command any vehicle ID.
    // Secure mode enforces object-level authorization.
    if (ENFORCE_OWNERSHIP && !ownsVehicle) {
      writeAudit({
        type: 'VEHICLE_COMMAND',
        outcome: 'BLOCKED_UNAUTHORIZED_OBJECT_ACCESS',
        userId: session.userId,
        userEmail: session.email,
        vehicleId,
        command,
        ownsVehicle
      });
      return json(res, 403, { error: 'User is not authorized for this vehicle' });
    }

    if (command === 'LOCK') vehicle.state.locked = true;
    if (command === 'UNLOCK') vehicle.state.locked = false;
    if (command === 'CLIMATE_ON') vehicle.state.climate = 'on';
    if (command === 'CLIMATE_OFF') vehicle.state.climate = 'off';

    writeAudit({
      type: 'VEHICLE_COMMAND',
      outcome: ownsVehicle ? 'AUTHORIZED_EXECUTED' : 'UNAUTHORIZED_EXECUTED',
      userId: session.userId,
      userEmail: session.email,
      vehicleId,
      command,
      ownsVehicle
    });

    return json(res, 200, {
      status: 'executed',
      warning: ownsVehicle ? undefined : 'LAB VULNERABILITY: unauthorized command executed because ownership was not enforced',
      vehicle: { id: vehicle.id, state: vehicle.state }
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/telemetry') {
    const body = await readJson(req);
    telemetry.push({ ts: new Date().toISOString(), ...body });
    if (telemetry.length > 500) telemetry.shift();
    writeAudit({ type: 'TELEMETRY_RECEIVED', vehicleId: body.vehicleId, eventType: body.eventType || 'heartbeat' });
    return json(res, 202, { status: 'accepted' });
  }

  if (req.method === 'GET' && url.pathname === '/api/debug/sessions') {
    // Intentionally exposed in vulnerable mode to model a common internal-tool exposure.
    // Secure mode disables the endpoint unless ALLOW_DEBUG_SESSIONS=true is explicitly set.
    if (!ALLOW_DEBUG_SESSIONS) {
      writeAudit({ type: 'DEBUG_SESSIONS_BLOCKED', ip: req.socket.remoteAddress });
      return json(res, 404, { error: 'Not found' });
    }

    writeAudit({ type: 'DEBUG_SESSIONS_ACCESSED', ip: req.socket.remoteAddress });
    return json(res, 200, { sessions: Array.from(sessions.entries()) });
  }

  return json(res, 404, { error: 'Not found' });
}

const server = http.createServer((req, res) => {
  route(req, res).catch(err => {
    writeAudit({ type: 'SERVER_ERROR', message: err.message });
    json(res, 500, { error: 'Internal server error', detail: err.message });
  });
});

server.listen(PORT, () => {
  console.log(`DriveTrace API listening on http://localhost:${PORT}`);
  console.log(`Mode: ${SECURITY_MODE.toUpperCase()}${ENFORCE_OWNERSHIP ? ' - ownership enforced' : ' - ownership not enforced'}`);
});
