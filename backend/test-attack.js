const mode = process.argv[2] || 'vuln';
const baseUrl = process.env.BASE_URL || 'http://localhost:3000';

async function post(path, body, token) {
  const res = await fetch(baseUrl + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(body)
  });
  const json = await res.json();
  return { status: res.status, json };
}

async function get(path, token) {
  const res = await fetch(baseUrl + path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  const json = await res.json();
  return { status: res.status, json };
}

async function main() {
  console.log(`\n[DriveTrace] Running ${mode} authorization test against ${baseUrl}\n`);

  const login = await post('/api/login', {
    email: 'alice@example.com',
    password: 'password123'
  });

  if (login.status !== 200) throw new Error('Login failed: ' + JSON.stringify(login.json));
  const token = login.json.token;
  console.log('[1] Alice authenticated');

  const myVehicles = await get('/api/me/vehicles', token);
  console.log('[2] Alice assigned vehicles:', myVehicles.json.vehicles.map(v => v.id).join(', '));

  const attack = await post('/api/vehicle/command', {
    vehicleId: 'VEH-2002',
    command: 'UNLOCK'
  }, token);

  console.log('[3] Alice attempted to UNLOCK Bob\'s vehicle VEH-2002');
  console.log('    HTTP status:', attack.status);
  console.log('    Response:', JSON.stringify(attack.json, null, 2));

  if (mode === 'vuln') {
    if (attack.status === 200) {
      console.log('\n[VULNERABLE CONFIRMED] Unauthorized vehicle command executed.');
    } else {
      console.log('\n[Unexpected] Attack did not execute. Check server mode.');
      process.exitCode = 1;
    }
  } else {
    if (attack.status === 403) {
      console.log('\n[PATCH VERIFIED] Unauthorized command blocked by ownership enforcement.');
    } else {
      console.log('\n[FAILED RETEST] Expected 403 in secure mode.');
      process.exitCode = 1;
    }
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
