const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { db, seedTestFixtures } = require('../helpers/testDb');
const { createTestApp, startTestServer } = require('../helpers/testApp');

describe('Medicine Update API (PUT /api/medicines/:id)', () => {
  let serverInfo;
  let app;

  before(async () => {
    app = createTestApp();
    serverInfo = await startTestServer(app);
  });

  after(async () => {
    if (serverInfo) await serverInfo.close();
  });

  beforeEach(() => {
    seedTestFixtures();
  });

  it('should allow Admin to update medicine details (name, rack, min_stock, contraindications)', async () => {
    const res = await fetch(`${serverInfo.url}/api/medicines/1`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-user-role': 'admin',
        'x-user-id': '3'
      },
      body: JSON.stringify({
        name: 'Paracetamol Forte 650mg',
        min_stock_alert: 25,
        rack_location: 'Rak A-01-REVISED',
        contraindications: 'Hipersensitivitas paracetamol berat'
      })
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.strictEqual(body.success, true);
    assert.strictEqual(body.data.name, 'Paracetamol Forte 650mg');
    assert.strictEqual(body.data.min_stock_alert, 25);
    assert.strictEqual(body.data.rack_location, 'Rak A-01-REVISED');
  });

  it('should prohibit Dokter from updating medicine (403 Forbidden)', async () => {
    const res = await fetch(`${serverInfo.url}/api/medicines/1`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-user-role': 'dokter',
        'x-user-id': '1'
      },
      body: JSON.stringify({
        name: 'Hacked Name'
      })
    });

    assert.strictEqual(res.status, 403);
  });

  it('should return 404 when updating non-existent medicine', async () => {
    const res = await fetch(`${serverInfo.url}/api/medicines/999999`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-user-role': 'admin',
        'x-user-id': '3'
      },
      body: JSON.stringify({
        name: 'Non Existent'
      })
    });

    assert.strictEqual(res.status, 404);
  });
});
