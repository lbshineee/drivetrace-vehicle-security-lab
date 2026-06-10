import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const backendDir = path.join(rootDir, 'backend');
const auditLogPath = path.join(backendDir, 'audit.log');
const resultPath = path.join(__dirname, 'test-results.md');

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitForHealth(baseUrl, timeoutMs = 5000) {
  const started = Date.now();
  let lastError = null;
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/health`);
      if (res.ok) return await res.json();
    } catch (err) {
      lastError = err;
    }
    await sleep(150);
  }
  throw new Error(`API did not become healthy at ${baseUrl}: ${lastError?.message || 'timeout'}`);
}

function startApi({ port, securityMode }) {
  const child = spawn(process.execPath, ['server.js'], {
    cwd: backendDir,
    env: {
      ...process.env,
      PORT: String(port),
      SECURITY_MODE: securityMode,
      ENFORCE_OWNERSHIP: securityMode === 'secure' ? 'true' : 'false'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let stdout = '';
  let stderr = '';
  child.stdout.on('data', chunk => { stdout += chunk.toString(); });
  child.stderr.on('data', chunk => { stderr += chunk.toString(); });

  return {
    process: child,
    async stop() {
      if (child.exitCode !== null) return;
      child.kill('SIGTERM');
      await new Promise(resolve => child.once('exit', resolve));
    },
    output() {
      return { stdout, stderr };
    }
  };
}

async function request(baseUrl, method, path, body, token) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });

  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

async function loginAsAlice(baseUrl) {
  const login = await request(baseUrl, 'POST', '/api/login', {
    email: 'alice@example.com',
    password: 'password123'
  });
  assert.equal(login.status, 200, 'Alice login should succeed');
  assert.ok(login.json.token, 'Login response should contain a bearer token');
  return login.json.token;
}

async function testVulnerableMode() {
  const port = 3101;
  const baseUrl = `http://127.0.0.1:${port}`;
  const api = startApi({ port, securityMode: 'vulnerable' });
  const findings = [];

  try {
    const health = await waitForHealth(baseUrl);
    assert.equal(health.mode, 'vulnerable');

    const token = await loginAsAlice(baseUrl);

    const unauthorizedCommand = await request(baseUrl, 'POST', '/api/vehicle/command', {
      vehicleId: 'VEH-2002',
      command: 'UNLOCK'
    }, token);

    assert.equal(unauthorizedCommand.status, 200, 'Vulnerable mode should reproduce unauthorized command execution');
    assert.equal(unauthorizedCommand.json.status, 'executed');
    findings.push('PASS [FINDING-001] Vulnerable mode executes unauthorized cross-vehicle command.');

    const debug = await request(baseUrl, 'GET', '/api/debug/sessions');
    assert.equal(debug.status, 200, 'Vulnerable mode should expose debug sessions endpoint');
    assert.ok(Array.isArray(debug.json.sessions), 'Debug endpoint should return sessions array in vulnerable mode');
    findings.push('PASS [FINDING-002] Vulnerable mode exposes session debug endpoint.');

    return findings;
  } finally {
    await api.stop();
  }
}

async function testSecureMode() {
  const port = 3102;
  const baseUrl = `http://127.0.0.1:${port}`;
  const api = startApi({ port, securityMode: 'secure' });
  const results = [];

  try {
    const health = await waitForHealth(baseUrl);
    assert.equal(health.mode, 'secure');

    const token = await loginAsAlice(baseUrl);

    const unauthorizedCommand = await request(baseUrl, 'POST', '/api/vehicle/command', {
      vehicleId: 'VEH-2002',
      command: 'UNLOCK'
    }, token);

    assert.equal(unauthorizedCommand.status, 403, 'Secure mode should block unauthorized cross-vehicle command');
    results.push('PASS [RETEST-001] Secure mode blocks unauthorized cross-vehicle command with HTTP 403.');

    const authorizedCommand = await request(baseUrl, 'POST', '/api/vehicle/command', {
      vehicleId: 'VEH-1001',
      command: 'LOCK'
    }, token);

    assert.equal(authorizedCommand.status, 200, 'Secure mode should still allow Alice to command her own vehicle');
    assert.equal(authorizedCommand.json.status, 'executed');
    results.push('PASS [CONTROL-001] Secure mode still allows authorized owner command.');

    const debug = await request(baseUrl, 'GET', '/api/debug/sessions');
    assert.equal(debug.status, 404, 'Secure mode should disable exposed debug sessions endpoint');
    results.push('PASS [RETEST-002] Secure mode disables exposed debug sessions endpoint.');

    return results;
  } finally {
    await api.stop();
  }
}

function writeResults(lines) {
  const timestamp = new Date().toISOString();
  const content = `# DriveTrace Security Regression Test Results\n\nGenerated: ${timestamp}\n\n${lines.map(line => `- ${line}`).join('\n')}\n\n## Coverage\n\n| Test | Purpose | Expected secure result |\n|---|---|---|\n| FINDING-001 / RETEST-001 | Broken object-level authorization in vehicle command API | Unauthorized vehicle command receives HTTP 403 |\n| CONTROL-001 | Authorized command flow still works after patch | Vehicle owner can still command owned vehicle |\n| FINDING-002 / RETEST-002 | Exposed debug session endpoint | Debug endpoint returns HTTP 404 in secure mode |\n`;
  fs.writeFileSync(resultPath, content);
}

async function main() {
  if (fs.existsSync(auditLogPath)) fs.rmSync(auditLogPath);

  console.log('\n[DriveTrace] Running repeatable security regression suite\n');
  const vulnerableFindings = await testVulnerableMode();
  const secureResults = await testSecureMode();
  const all = [...vulnerableFindings, ...secureResults];

  for (const line of all) console.log(line);
  writeResults(all);

  console.log(`\nResults written to ${path.relative(rootDir, resultPath)}\n`);
}

main().catch(err => {
  console.error('\n[FAILED] Security regression suite failed.');
  console.error(err.stack || err.message);
  process.exit(1);
});
