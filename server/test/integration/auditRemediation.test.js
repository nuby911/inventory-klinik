const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { db, seedTestFixtures } = require('../helpers/testDb');
const { createTestApp, startTestServer } = require('../helpers/testApp');
const { server: wsServer, io: wsIo } = require('../../src/server');
const { JWT_SECRET } = require('../../src/middlewares/authMiddleware');
const { toggleUserStatus } = require('../../src/controllers/userController');
const { io: socketClient } = require('../../../client/node_modules/socket.io-client');

describe('Audit Remediation Verification (WebSocket, Reports, Stock Consistency, Batches & Users)', () => {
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

  describe('1. Socket.io Handshake Authentication & CSP Headers (server.js)', () => {
    let wsPort;

    before(async () => {
      await new Promise((resolve) => {
        wsServer.listen(0, '127.0.0.1', () => {
          wsPort = wsServer.address().port;
          resolve();
        });
      });
    });

    after(async () => {
      await new Promise((resolve) => {
        wsIo.close(() => resolve());
      });
    });

    it('should allow valid JWT for active user to connect to Socket.io without ReferenceError', async () => {
      const token = jwt.sign(
        { id: 2, role: 'apoteker', email: 'apoteker@almedika.com', name: 'apt. Ratna Dewi' },
        JWT_SECRET,
        { expiresIn: '1h' }
      );

      const client = socketClient(`http://127.0.0.1:${wsPort}`, {
        transports: ['websocket'],
        auth: { token },
        reconnection: false
      });

      try {
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('WebSocket connect timeout')), 4000);
          client.on('connect', () => {
            clearTimeout(timer);
            resolve();
          });
          client.on('connect_error', (err) => {
            clearTimeout(timer);
            reject(err);
          });
        });

        assert.strictEqual(client.connected, true);
      } finally {
        client.disconnect();
      }
    });

    it('should reject deactivated user (is_active = 0) during Socket.io handshake', async () => {
      db.prepare('UPDATE users SET is_active = 0 WHERE id = 2').run();

      const token = jwt.sign(
        { id: 2, role: 'apoteker', email: 'apoteker@almedika.com', name: 'apt. Ratna Dewi' },
        JWT_SECRET,
        { expiresIn: '1h' }
      );

      const client = socketClient(`http://127.0.0.1:${wsPort}`, {
        transports: ['websocket'],
        auth: { token },
        reconnection: false
      });

      try {
        const err = await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Expected connect_error but timed out')), 4000);
          client.on('connect', () => {
            clearTimeout(timer);
            reject(new Error('Should not have connected with deactivated account'));
          });
          client.on('connect_error', (connectErr) => {
            clearTimeout(timer);
            resolve(connectErr);
          });
        });

        assert.match(err.message, /dinonaktifkan/i);
      } finally {
        client.disconnect();
      }
    });

    it('should reject Socket.io handshake when JWT token is missing', async () => {
      const client = socketClient(`http://127.0.0.1:${wsPort}`, {
        transports: ['websocket'],
        reconnection: false
      });

      try {
        const err = await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Expected connect_error but timed out')), 4000);
          client.on('connect', () => {
            clearTimeout(timer);
            reject(new Error('Should not have connected without token'));
          });
          client.on('connect_error', (connectErr) => {
            clearTimeout(timer);
            resolve(connectErr);
          });
        });

        assert.match(err.message, /token JWT diperlukan/i);
      } finally {
        client.disconnect();
      }
    });

    it('should include Google Fonts origins in Helmet CSP header', async () => {
      const res = await fetch(`http://127.0.0.1:${wsPort}/api/health`);
      assert.strictEqual(res.status, 200);
      const csp = res.headers.get('content-security-policy') || '';
      assert.match(csp, /https:\/\/fonts\.googleapis\.com/);
      assert.match(csp, /https:\/\/fonts\.gstatic\.com/);
    });
  });

  describe('2. Recap Report API (GET /api/reports/recap)', () => {
    it('should return HTTP 200 with prescription metrics across daily, weekly, monthly, and all periods', async () => {
      // Create a CITO prescription, a normal prescription, and a cancelled prescription
      const rx1Res = await fetch(`${serverInfo.url}/api/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({
          patient_id: 2,
          is_cito: true,
          items: [{ medicine_id: 1, unit_selected: 'Butir', quantity_input: 10, dosage_instruction: '3x1' }]
        })
      });
      assert.strictEqual(rx1Res.status, 201);
      const rx1 = (await rx1Res.json()).data;

      await fetch(`${serverInfo.url}/api/prescriptions/${rx1.id}/dispense`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'apoteker', 'x-user-id': '2' }
      });

      const rx2Res = await fetch(`${serverInfo.url}/api/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({
          patient_id: 2,
          items: [{ medicine_id: 1, unit_selected: 'Butir', quantity_input: 5, dosage_instruction: '2x1' }]
        })
      });
      const rx2 = (await rx2Res.json()).data;

      await fetch(`${serverInfo.url}/api/prescriptions/${rx2.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({ status: 'cancelled', cancellation_reason: 'Pasien batal menebus obat' })
      });

      for (const period of ['daily', 'weekly', 'monthly', 'all']) {
        const res = await fetch(`${serverInfo.url}/api/reports/recap?period=${period}`, {
          headers: { 'x-user-role': 'admin', 'x-user-id': '3' }
        });
        assert.strictEqual(res.status, 200, `Period '${period}' must return 200`);
        const body = await res.json();
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.metrics.totalPrescriptions, 2);
        assert.strictEqual(body.data.metrics.completedPrescriptions, 1);
        assert.strictEqual(body.data.metrics.cancelledPrescriptions, 1);
        assert.strictEqual(body.data.metrics.citoPrescriptions, 1);
        assert.strictEqual(body.data.metrics.completionRate, 50);
        assert.ok(Array.isArray(body.data.topMedicines));
        assert.ok(Array.isArray(body.data.dailyTrends));
        assert.ok(Array.isArray(body.data.prescriptions));
      }
    });
  });

  describe('3. Active Sellable Stock vs Expired Stock Consistency', () => {
    it('should exclude expired batch stock from getMedicineById, getKpiStats, and getEtiketData fallback', async () => {
      const kpiBeforeRes = await fetch(`${serverInfo.url}/api/medicines/kpis`, {
        headers: { 'x-user-role': 'admin', 'x-user-id': '3' }
      });
      const kpiBefore = await kpiBeforeRes.json();

      // Med 3 (Cefixime) has 0 active stock. Add an expired batch with 999 units.
      db.prepare(`
        INSERT INTO medicine_batches (id, medicine_id, batch_number, expired_date, stock_qty, rack_location, distributor)
        VALUES (50, 3, 'BATCH-EXPIRED-999', '2020-01-01', 999, 'Rak B-04', 'Test Dist')
      `).run();
      db.prepare('UPDATE medicines SET total_stock = 999 WHERE id = 3').run();

      // 1. getMedicineById must report sellable_stock (0) as total_stock
      const medRes = await fetch(`${serverInfo.url}/api/medicines/3`, {
        headers: { 'x-user-role': 'admin', 'x-user-id': '3' }
      });
      assert.strictEqual(medRes.status, 200);
      const medBody = await medRes.json();
      assert.strictEqual(medBody.data.total_stock, 0);
      assert.strictEqual(medBody.data.sellable_stock, 0);
      assert.strictEqual(medBody.data.expired_stock, 999);
      assert.strictEqual(medBody.data.physical_stock, 999);

      // 2. getKpiStats must treat Med 3 as criticalStock (0 sellable) and NOT count 2020 expired batch in criticalBatches
      const kpiRes = await fetch(`${serverInfo.url}/api/medicines/kpis`, {
        headers: { 'x-user-role': 'admin', 'x-user-id': '3' }
      });
      assert.strictEqual(kpiRes.status, 200);
      const kpiBody = await kpiRes.json();
      assert.strictEqual(kpiBody.data.criticalStock, 1);
      assert.strictEqual(kpiBody.data.criticalBatches, kpiBefore.data.criticalBatches);

      // 3. getEtiketData fallback on pending prescription must NOT pick expired batch
      const rxRes = await fetch(`${serverInfo.url}/api/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({
          patient_id: 2,
          items: [{ medicine_id: 3, unit_selected: 'Kapsul', quantity_input: 5, dosage_instruction: '2x1' }]
        })
      });
      assert.strictEqual(rxRes.status, 201);
      const rxId = (await rxRes.json()).data.id;

      const etiketRes = await fetch(`${serverInfo.url}/api/prescriptions/${rxId}/etiket`, {
        headers: { 'x-user-role': 'apoteker', 'x-user-id': '2' }
      });
      assert.strictEqual(etiketRes.status, 200);
      const etiketBody = await etiketRes.json();
      assert.strictEqual(etiketBody.data[0].batchNumber, '-');

      // Now add a valid future batch for Med 3 and verify fallback selects the active one
      db.prepare(`
        INSERT INTO medicine_batches (id, medicine_id, batch_number, expired_date, stock_qty, rack_location, distributor)
        VALUES (51, 3, 'BATCH-ACTIVE-2027', '2027-06-01', 20, 'Rak B-04', 'Test Dist')
      `).run();

      const etiketRes2 = await fetch(`${serverInfo.url}/api/prescriptions/${rxId}/etiket`, {
        headers: { 'x-user-role': 'apoteker', 'x-user-id': '2' }
      });
      const etiketBody2 = await etiketRes2.json();
      assert.strictEqual(etiketBody2.data[0].batchNumber, 'BATCH-ACTIVE-2027');
    });
  });

  describe('4. Batch Validation & Merging (POST /api/batches)', () => {
    it('should reject invalid rollover calendar dates like 2027-02-31 with 400 Bad Request', async () => {
      for (const badDate of ['2027-02-31', '2027-04-31', '2020-01-01']) {
        const res = await fetch(`${serverInfo.url}/api/batches`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-user-role': 'admin', 'x-user-id': '3' },
          body: JSON.stringify({
            medicine_id: 1,
            batch_number: 'BATCH-BAD-DATE',
            expired_date: badDate,
            unit_selected: 'Butir',
            quantity_input: 10
          })
        });
        assert.strictEqual(res.status, 400, `Date '${badDate}' should be rejected with 400`);
      }
    });

    it('should merge stock when adding to an existing batch_number and expired_date', async () => {
      // Seed fixture Batch 1 has medicine_id=1, batch_number='BATCH-PCT-001', expired_date='2027-01-15', stock_qty=30
      const res = await fetch(`${serverInfo.url}/api/batches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'admin', 'x-user-id': '3' },
        body: JSON.stringify({
          medicine_id: 1,
          batch_number: '  batch-pct-001 ',
          expired_date: '2027-01-15',
          unit_selected: 'Strip',
          quantity_input: 2 // 2 Strip = 20 Butir
        })
      });

      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.isMerged, true);

      const b1 = db.prepare('SELECT stock_qty FROM medicine_batches WHERE id = 1').get();
      assert.strictEqual(b1.stock_qty, 50);

      const med1 = db.prepare('SELECT total_stock FROM medicines WHERE id = 1').get();
      assert.strictEqual(med1.total_stock, 170);
    });
  });

  describe('5. User Management, Session Revocation & Password Change (/api/users)', () => {
    it('should prevent self-deactivation and deactivation of last active admin', async () => {
      // Self-deactivation (Admin id=3)
      const selfRes = await fetch(`${serverInfo.url}/api/users/3/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'admin', 'x-user-id': '3' },
        body: JSON.stringify({ is_active: 0 })
      });
      assert.strictEqual(selfRes.status, 400);

      // Create second admin (id 4) and try deactivating admin id 3 as admin id 4?
      // Better: verify last-active-admin safeguard when admin 4 tries to deactivate admin 3 after 4 is inactive?
      // Or test creating user -> login -> deactivating user -> API 403
      const createRes = await fetch(`${serverInfo.url}/api/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'admin', 'x-user-id': '3' },
        body: JSON.stringify({
          name: 'dr. Baru Almedika',
          email: 'dokter.baru@almedika.com',
          password: 'password123',
          role: 'dokter',
          sip_number: 'SIP.001/2026'
        })
      });
      assert.strictEqual(createRes.status, 201);
      const newUser = (await createRes.json()).data;

      // Login as newly created doctor
      const loginRes = await fetch(`${serverInfo.url}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'dokter.baru@almedika.com',
          password: 'password123',
          role: 'dokter'
        })
      });
      assert.strictEqual(loginRes.status, 200);
      const loginBody = await loginRes.json();
      const userToken = loginBody.data.token;

      // Change own password (wrong current password -> 400, right -> 200)
      const wrongPassRes = await fetch(`${serverInfo.url}/api/users/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userToken}` },
        body: JSON.stringify({ currentPassword: 'wrongpassword', newPassword: 'newpassword123' })
      });
      assert.strictEqual(wrongPassRes.status, 400);

      const okPassRes = await fetch(`${serverInfo.url}/api/users/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userToken}` },
        body: JSON.stringify({ currentPassword: 'password123', newPassword: 'newpassword123' })
      });
      assert.strictEqual(okPassRes.status, 200);

      // Login with new password succeeds
      const loginNewPass = await fetch(`${serverInfo.url}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'dokter.baru@almedika.com',
          password: 'newpassword123',
          role: 'dokter'
        })
      });
      assert.strictEqual(loginNewPass.status, 200);

      // Admin deactivates new user -> existing token is immediately rejected with 403
      const deactivateRes = await fetch(`${serverInfo.url}/api/users/${newUser.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'admin', 'x-user-id': '3' },
        body: JSON.stringify({ is_active: 0 })
      });
      assert.strictEqual(deactivateRes.status, 200);

      const revokedApiRes = await fetch(`${serverInfo.url}/api/medicines`, {
        headers: { 'Authorization': `Bearer ${userToken}` }
      });
      assert.strictEqual(revokedApiRes.status, 403);
      const revokedBody = await revokedApiRes.json();
      assert.match(revokedBody.message, /dinonaktifkan/i);
    });

    it('should reject role-spoofed token via DB role check and block deactivating the last active admin', async () => {
      // Spoofed x-user-role: admin on doctor id=1 must be rejected 403 because authMiddleware enforces DB role
      const spoofRes = await fetch(`${serverInfo.url}/api/users/3/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'admin', 'x-user-id': '1' },
        body: JSON.stringify({ is_active: 0 })
      });
      assert.strictEqual(spoofRes.status, 403);

      // Direct safeguard verification: cannot deactivate the sole remaining active admin
      let statusCode = 200;
      let responseBody = null;
      const mockReq = {
        params: { id: '3' },
        body: { is_active: 0 },
        user: { id: 999 },
        app: { get: () => null }
      };
      const mockRes = {
        status(code) {
          statusCode = code;
          return this;
        },
        json(payload) {
          responseBody = payload;
          return this;
        }
      };

      toggleUserStatus(mockReq, mockRes);
      assert.strictEqual(statusCode, 400);
      assert.match(responseBody.message, /satu-satunya akun Administrator/i);
    });
  });
});
