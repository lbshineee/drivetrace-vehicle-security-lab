const baseUrl = process.env.BASE_URL || 'http://localhost:3000';

function randomTelemetry(vehicleId) {
  const speed = Math.max(0, Math.round(30 + Math.random() * 50));
  const battery = Math.max(10, Math.round(80 - Math.random() * 10));
  return {
    vehicleId,
    eventType: 'heartbeat',
    speedMph: speed,
    batteryPct: battery,
    locked: Math.random() > 0.2,
    lat: 37.3947 + Math.random() / 100,
    lon: -122.1503 + Math.random() / 100
  };
}

async function sendTelemetry(event) {
  const res = await fetch(baseUrl + '/api/telemetry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(event)
  });
  return res.status;
}

async function main() {
  const vehicles = ['VEH-1001', 'VEH-2002'];
  for (let i = 0; i < 10; i++) {
    const vehicleId = vehicles[i % vehicles.length];
    const event = randomTelemetry(vehicleId);
    const status = await sendTelemetry(event);
    console.log(`[telemetry] ${vehicleId} -> HTTP ${status}`, event);
    await new Promise(resolve => setTimeout(resolve, 250));
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
