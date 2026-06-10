import fs from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('Usage: node detect_command_abuse.js <audit.log>');
  process.exit(1);
}

if (!fs.existsSync(file)) {
  console.error(`Audit log not found: ${file}`);
  process.exit(1);
}

const records = fs.readFileSync(file, 'utf8')
  .trim()
  .split(/\r?\n/)
  .filter(Boolean)
  .map(line => JSON.parse(line));

const findings = [];

for (const r of records) {
  if (r.type === 'VEHICLE_COMMAND' && r.outcome === 'UNAUTHORIZED_EXECUTED') {
    findings.push({
      severity: 'high',
      rule: 'DT-AUTH-001',
      title: 'Unauthorized vehicle command executed',
      userId: r.userId,
      userEmail: r.userEmail,
      vehicleId: r.vehicleId,
      command: r.command,
      ts: r.ts
    });
  }

  if (r.type === 'VEHICLE_COMMAND' && r.outcome === 'BLOCKED_UNAUTHORIZED_OBJECT_ACCESS') {
    findings.push({
      severity: 'medium',
      rule: 'DT-AUTH-002',
      title: 'Unauthorized vehicle command attempt blocked',
      userId: r.userId,
      userEmail: r.userEmail,
      vehicleId: r.vehicleId,
      command: r.command,
      ts: r.ts
    });
  }

  if (r.type === 'DEBUG_SESSIONS_ACCESSED') {
    findings.push({
      severity: 'medium',
      rule: 'DT-EXPOSURE-001',
      title: 'Debug session endpoint accessed',
      ts: r.ts,
      ip: r.ip
    });
  }
}

console.log('\nDriveTrace detection results');
console.log('============================');
console.log(`Analyzed ${records.length} audit records.`);

if (findings.length === 0) {
  console.log('No findings.');
} else {
  for (const finding of findings) {
    console.log(JSON.stringify(finding, null, 2));
  }
}
