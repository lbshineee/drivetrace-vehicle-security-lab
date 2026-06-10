import fs from 'node:fs';

const file = process.argv[2] || 'simulated_can_log.csv';
const text = fs.readFileSync(file, 'utf8').trim();
const [header, ...lines] = text.split(/\r?\n/);
const columns = header.split(',');
const rows = lines.map(line => {
  const values = line.split(',');
  return Object.fromEntries(columns.map((col, i) => [col, values[i]]));
});

const byVehicle = new Map();
for (const row of rows) {
  if (!byVehicle.has(row.vehicleId)) byVehicle.set(row.vehicleId, []);
  byVehicle.get(row.vehicleId).push(row);
}

const findings = [];
for (const [vehicleId, events] of byVehicle) {
  const lockEvents = events.filter(e => e.signal === 'DOOR_LOCK');
  if (lockEvents.length >= 6) {
    findings.push({
      severity: 'medium',
      vehicleId,
      signal: 'DOOR_LOCK',
      count: lockEvents.length,
      finding: 'Repeated lock/unlock events in short window; possible command abuse or test pattern.'
    });
  }
}

console.log('\nDriveTrace CAN-style anomaly analysis');
console.log('====================================');
if (findings.length === 0) {
  console.log('No findings.');
} else {
  for (const finding of findings) {
    console.log(JSON.stringify(finding, null, 2));
  }
}
