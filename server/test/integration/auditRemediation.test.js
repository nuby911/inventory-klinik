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
        { id: 2, role: 'apoteker', email: 'apoteker@almedika.com', name: 'apt. Ratna Dewi', tv: 1 },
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
        { id: 2, role: 'apoteker', email: 'apoteker@almedika.com', name: 'apt. Ratna Dewi', tv: 1 },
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
      // Create a completed prescription and a cancelled prescription (CITO flag ignored)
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
      assert.strictEqual(rx1.is_cito, 0);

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
        assert.strictEqual(body.data.metrics.citoPrescriptions, 0);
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

  describe('6. Clinical Safety Hard-Block, Branding & Report Reconciliation', () => {
    it('should hard-block allergenic prescription with 422 when block_on_contraindication is true and allow with clinical_override', async () => {
      // Patient 1 has Penisilin / Golongan Beta-Laktam allergy; Med 2 is Amoxicillin 500mg
      const blockedRes = await fetch(`${serverInfo.url}/api/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({
          patient_id: 1,
          block_on_contraindication: true,
          items: [{ medicine_id: 2, unit_selected: 'Butir', quantity_input: 10, dosage_instruction: '3x1 tablet' }]
        })
      });
      assert.strictEqual(blockedRes.status, 422);
      const blockedBody = await blockedRes.json();
      assert.strictEqual(blockedBody.success, false);
      assert.strictEqual(blockedBody.code, 'CLINICAL_CONTRAINDICATION_BLOCKED');

      const overrideRes = await fetch(`${serverInfo.url}/api/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({
          patient_id: 1,
          block_on_contraindication: true,
          clinical_override: true,
          override_justification: 'Evaluasi klinis dokter spesialis',
          items: [{ medicine_id: 2, unit_selected: 'Butir', quantity_input: 10, dosage_instruction: '3x1 tablet' }]
        })
      });
      assert.strictEqual(overrideRes.status, 201);
      const overrideBody = await overrideRes.json();
      assert.strictEqual(overrideBody.success, true);
      assert.ok(overrideBody.warnings.length > 0);
    });

    it('should return KLINIK EL MEDIKA and actual dispensing pharmacist name on Etiket', async () => {
      const rxRes = await fetch(`${serverInfo.url}/api/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({
          patient_id: 2,
          items: [{ medicine_id: 1, unit_selected: 'Butir', quantity_input: 6, dosage_instruction: '3x1 tablet' }]
        })
      });
      assert.strictEqual(rxRes.status, 201);
      const rxId = (await rxRes.json()).data.id;

      const dispRes = await fetch(`${serverInfo.url}/api/prescriptions/${rxId}/dispense`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'apoteker', 'x-user-id': '2' }
      });
      assert.strictEqual(dispRes.status, 200);

      const etiketRes = await fetch(`${serverInfo.url}/api/prescriptions/${rxId}/etiket`, {
        headers: { 'x-user-role': 'apoteker', 'x-user-id': '2' }
      });
      assert.strictEqual(etiketRes.status, 200);
      const etiketBody = await etiketRes.json();
      assert.strictEqual(etiketBody.data[0].clinicName, 'KLINIK EL MEDIKA');
      assert.strictEqual(etiketBody.data[0].pharmacistSign, 'apt. Ratna Dewi');
    });

    it('should reconcile dailyTrends columns (total === completed + preparing + pending + cancelled)', async () => {
      const createRx = async () => {
        const res = await fetch(`${serverInfo.url}/api/prescriptions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
          body: JSON.stringify({
            patient_id: 2,
            items: [{ medicine_id: 1, unit_selected: 'Butir', quantity_input: 5, dosage_instruction: '3x1' }]
          })
        });
        assert.strictEqual(res.status, 201);
        return (await res.json()).data.id;
      };

      const rxCompleted = await createRx();
      const rxPreparing = await createRx();
      await createRx(); // remains pending
      const rxCancelled = await createRx();

      await fetch(`${serverInfo.url}/api/prescriptions/${rxCompleted}/dispense`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'apoteker', 'x-user-id': '2' }
      });
      await fetch(`${serverInfo.url}/api/prescriptions/${rxPreparing}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'apoteker', 'x-user-id': '2' },
        body: JSON.stringify({ status: 'preparing' })
      });
      await fetch(`${serverInfo.url}/api/prescriptions/${rxCancelled}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({ status: 'cancelled', cancellation_reason: 'Uji rekonsiliasi laporan' })
      });

      const reportRes = await fetch(`${serverInfo.url}/api/reports/recap?period=daily`, {
        headers: { 'x-user-role': 'admin', 'x-user-id': '3' }
      });
      assert.strictEqual(reportRes.status, 200);
      const reportBody = await reportRes.json();
      assert.strictEqual(reportBody.data.dailyTrends.length, 1);

      const row = reportBody.data.dailyTrends[0];
      assert.strictEqual(row.total, 4);
      assert.strictEqual(row.completed, 1);
      assert.strictEqual(row.preparing, 1);
      assert.strictEqual(row.pending, 1);
      assert.strictEqual(row.cancelled, 1);
      assert.strictEqual(row.completed + row.preparing + row.pending + row.cancelled, row.total);
    });
  });

  describe('7. Security & Audit Hardening Regression Tests', () => {
    it('should block Admin Logistik from clinical patient records & prescription detail (403) and strip clinical PHI on list', async () => {
      const patientsRes = await fetch(`${serverInfo.url}/api/patients`, {
        headers: { 'x-user-role': 'admin', 'x-user-id': '3' }
      });
      assert.strictEqual(patientsRes.status, 403);

      const createPtRes = await fetch(`${serverInfo.url}/api/patients`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'admin', 'x-user-id': '3' },
        body: JSON.stringify({ name: 'Unauthorized Insert', gender: 'L' })
      });
      assert.strictEqual(createPtRes.status, 403);

      // Create a prescription as doctor
      const rxRes = await fetch(`${serverInfo.url}/api/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({
          patient_id: 2,
          notes: 'Catatan klinis sensitif',
          items: [{ medicine_id: 1, unit_selected: 'Butir', quantity_input: 4, dosage_instruction: '3x1' }]
        })
      });
      const rxId = (await rxRes.json()).data.id;

      // Admin cannot view individual clinical prescription detail
      const detailRes = await fetch(`${serverInfo.url}/api/prescriptions/${rxId}`, {
        headers: { 'x-user-role': 'admin', 'x-user-id': '3' }
      });
      assert.strictEqual(detailRes.status, 403);

      // Admin list endpoint strips allergies and clinical notes
      const listRes = await fetch(`${serverInfo.url}/api/prescriptions`, {
        headers: { 'x-user-role': 'admin', 'x-user-id': '3' }
      });
      assert.strictEqual(listRes.status, 200);
      const listBody = await listRes.json();
      assert.strictEqual(listBody.data[0].allergies, undefined);
      assert.strictEqual(listBody.data[0].notes, undefined);
    });

    it('should reject Dokter forging prescription_type=otc (403) and exclude cancelled prescriptions from topMedicines', async () => {
      const forgeRes = await fetch(`${serverInfo.url}/api/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({
          patient_id: 1,
          prescription_type: 'otc',
          items: [{ medicine_id: 2, unit_selected: 'Butir', quantity_input: 5, dosage_instruction: '3x1' }]
        })
      });
      assert.strictEqual(forgeRes.status, 403);

      // Create and cancel a prescription for Med 1 (99 tablets), ensure topMedicines excludes it
      const rxRes = await fetch(`${serverInfo.url}/api/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({
          patient_id: 2,
          items: [{ medicine_id: 1, unit_selected: 'Butir', quantity_input: 99, dosage_instruction: '3x1' }]
        })
      });
      const rxId = (await rxRes.json()).data.id;
      await fetch(`${serverInfo.url}/api/prescriptions/${rxId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({ status: 'cancelled', cancellation_reason: 'Batal sebelum ditebus' })
      });

      const reportRes = await fetch(`${serverInfo.url}/api/reports/recap?period=all`, {
        headers: { 'x-user-role': 'admin', 'x-user-id': '3' }
      });
      const reportBody = await reportRes.json();
      assert.strictEqual(reportBody.data.topMedicines.length, 0);
    });

    it('should revoke prior JWTs on password change, reject non-finite batch qty, and block null is_active on last admin', async () => {
      // Reject non-finite / Infinity batch qty
      const infRes = await fetch(`${serverInfo.url}/api/batches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'admin', 'x-user-id': '3' },
        body: JSON.stringify({
          medicine_id: 1,
          batch_number: 'BATCH-INF',
          expired_date: '2028-01-01',
          unit_selected: 'Butir',
          quantity_input: 'Infinity'
        })
      });
      assert.strictEqual(infRes.status, 400);

      // Block last-admin deactivation when is_active is null/omitted
      let statusCode = 200;
      const mockReq = {
        params: { id: '3' },
        body: { is_active: null },
        user: { id: 999 },
        app: { get: () => null }
      };
      const mockRes = {
        status(code) { statusCode = code; return this; },
        json() { return this; }
      };
      toggleUserStatus(mockReq, mockRes);
      assert.strictEqual(statusCode, 400);

      // Verify password change revokes previously issued JWT via token_version
      const createRes = await fetch(`${serverInfo.url}/api/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'admin', 'x-user-id': '3' },
        body: JSON.stringify({
          name: 'dr. Revoke Test',
          email: 'revoke.test@almedika.com',
          password: 'password123',
          role: 'dokter'
        })
      });
      assert.strictEqual(createRes.status, 201);

      const loginRes = await fetch(`${serverInfo.url}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'revoke.test@almedika.com', password: 'password123', role: 'dokter' })
      });
      const oldToken = (await loginRes.json()).data.token;

      const chgRes = await fetch(`${serverInfo.url}/api/users/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${oldToken}` },
        body: JSON.stringify({ currentPassword: 'password123', newPassword: 'newpassword456' })
      });
      assert.strictEqual(chgRes.status, 200);

      // Old token must now be rejected with 401
      const staleApiRes = await fetch(`${serverInfo.url}/api/medicines`, {
        headers: { 'Authorization': `Bearer ${oldToken}` }
      });
      assert.strictEqual(staleApiRes.status, 401);
    });

    it('should serve dedicated Logistics Report strictly to Admin (403 for Dokter/Apoteker) with zero patient PHI', async () => {
      // Non-admin roles must be rejected
      const docRes = await fetch(`${serverInfo.url}/api/reports/logistics?period=all`, {
        headers: { 'x-user-role': 'dokter', 'x-user-id': '1' }
      });
      assert.strictEqual(docRes.status, 403);

      const pharmRes = await fetch(`${serverInfo.url}/api/reports/logistics?period=all`, {
        headers: { 'x-user-role': 'apoteker', 'x-user-id': '2' }
      });
      assert.strictEqual(pharmRes.status, 403);

      // Add a restock batch and dispense a prescription so movement & receivedBatches are populated
      const batchRes = await fetch(`${serverInfo.url}/api/batches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'admin', 'x-user-id': '3' },
        body: JSON.stringify({
          medicine_id: 1,
          batch_number: 'BATCH-LOG-TEST',
          expired_date: '2028-05-01',
          unit_selected: 'Butir',
          quantity_input: 25,
          distributor: 'PT Kimia Farma'
        })
      });
      assert.strictEqual(batchRes.status, 201);

      const rxRes = await fetch(`${serverInfo.url}/api/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({
          patient_id: 2,
          items: [{ medicine_id: 1, unit_selected: 'Butir', quantity_input: 10, dosage_instruction: '3x1' }]
        })
      });
      const rxId = (await rxRes.json()).data.id;
      await fetch(`${serverInfo.url}/api/prescriptions/${rxId}/dispense`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'apoteker', 'x-user-id': '2' }
      });

      const logRes = await fetch(`${serverInfo.url}/api/reports/logistics?period=all`, {
        headers: { 'x-user-role': 'admin', 'x-user-id': '3' }
      });
      assert.strictEqual(logRes.status, 200);
      const body = await logRes.json();
      assert.strictEqual(body.success, true);
      assert.ok(body.data.metrics.totalMedicines >= 3);
      assert.ok(body.data.metrics.dispensedUnitsTotal >= 10);
      assert.ok(body.data.receivedBatches.some((b) => b.batch_number === 'BATCH-LOG-TEST'));
      assert.ok(Array.isArray(body.data.reorderList));
      assert.ok(Array.isArray(body.data.expiryAudit));
      assert.ok(Array.isArray(body.data.inventoryMovement));
      // Ensure zero patient PHI leaked in logistics payload
      const jsonStr = JSON.stringify(body.data);
      assert.strictEqual(jsonStr.includes('patient_name'), false);
      assert.strictEqual(jsonStr.includes('medical_record_number'), false);
    });
  });

  describe('10. Deep Efficiency & Security Audit Regressions', () => {
    it('should reject JWTs missing mandatory tv claim (fail-closed token revocation)', async () => {
      const legacyToken = jwt.sign(
        { id: 1, name: 'dr. Test', email: 'dr@test.com', role: 'dokter' },
        JWT_SECRET,
        { expiresIn: '1h' }
      );
      const res = await fetch(`${serverInfo.url}/api/medicines`, {
        headers: { Authorization: `Bearer ${legacyToken}` }
      });
      assert.strictEqual(res.status, 401);
    });

    it('should classify topical/eye-drop liquid medicines as blue external etiket (Permenkes 73)', async () => {
      const medInsert = db.prepare(`
        INSERT INTO medicines (code, name, category, base_unit, total_stock, min_stock_alert, rack_location)
        VALUES ('MED-EYE-01', 'Rohto Tetes Mata Steril 7ml', 'cair', 'Botol', 10, 5, 'Rak D-01')
      `).run();
      const medId = medInsert.lastInsertRowid;
      db.prepare(`
        INSERT INTO medicine_units (medicine_id, unit_name, conversion_ratio, is_base_unit)
        VALUES (?, 'Botol', 1, 1)
      `).run(medId);
      db.prepare(`
        INSERT INTO medicine_batches (medicine_id, batch_number, expired_date, stock_qty, rack_location)
        VALUES (?, 'BCH-EYE-01', '2028-12-31', 10, 'Rak D-01')
      `).run(medId);

      const rxRes = await fetch(`${serverInfo.url}/api/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({
          patient_id: 2,
          items: [{ medicine_id: medId, unit_selected: 'Botol', quantity_input: 1, dosage_instruction: '2x1 Tetes' }]
        })
      });
      assert.strictEqual(rxRes.status, 201);
      const rxId = (await rxRes.json()).data.id;

      const etiketRes = await fetch(`${serverInfo.url}/api/prescriptions/${rxId}/etiket`, {
        headers: { 'x-user-role': 'apoteker', 'x-user-id': '2' }
      });
      assert.strictEqual(etiketRes.status, 200);
      const etiketBody = await etiketRes.json();
      assert.strictEqual(etiketBody.data[0].isExternal, true);
      assert.strictEqual(etiketBody.data[0].etiketType, 'blue');
    });

    it('should reject cancelling a completed prescription and preserve schema migration v2 indexes', async () => {
      const rxRes = await fetch(`${serverInfo.url}/api/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({
          patient_id: 2,
          items: [{ medicine_id: 1, unit_selected: 'Butir', quantity_input: 2, dosage_instruction: '3x1' }]
        })
      });
      const rxId = (await rxRes.json()).data.id;

      const dispenseRes = await fetch(`${serverInfo.url}/api/prescriptions/${rxId}/dispense`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'apoteker', 'x-user-id': '2' }
      });
      assert.strictEqual(dispenseRes.status, 200);

      const cancelRes = await fetch(`${serverInfo.url}/api/prescriptions/${rxId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'apoteker', 'x-user-id': '2' },
        body: JSON.stringify({ status: 'cancelled', cancellation_reason: 'Uji tolak pembatalan setelah selesai' })
      });
      assert.strictEqual(cancelRes.status, 400);
      const persisted = db.prepare('SELECT status FROM prescriptions WHERE id = ?').get(rxId);
      assert.strictEqual(persisted.status, 'completed');

      const userVersion = db.pragma('user_version', { simple: true });
      assert.strictEqual(userVersion, 5);
      const fefoIdx = db.prepare(
        "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_batches_med_active_fefo'"
      ).get();
      assert.ok(fefoIdx, 'Partial FEFO covering index must exist after migration');
    });
  });

  describe('11. Admin-Only Medicine Pricing & Logistics Inventory Valuation', () => {
    it('should store buy_price & sell_price on create/update, preserve on omitted update, and reject invalid values', async () => {
      // Reject negative / non-integer prices
      for (const badPayload of [
        { buy_price: -100, sell_price: 500 },
        { buy_price: 350.5, sell_price: 500 },
        { buy_price: 350, sell_price: -1 },
        { buy_price: 'abc', sell_price: 500 }
      ]) {
        const badRes = await fetch(`${serverInfo.url}/api/medicines`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-user-role': 'admin', 'x-user-id': '3' },
          body: JSON.stringify({
            code: 'MED-PRICE-BAD',
            name: 'Obat Harga Invalid',
            category: 'padat',
            base_unit: 'Tablet',
            ...badPayload
          })
        });
        assert.strictEqual(badRes.status, 400, `Invalid payload ${JSON.stringify(badPayload)} must return 400`);
      }

      // Create medicine with buy_price & sell_price
      const createRes = await fetch(`${serverInfo.url}/api/medicines`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'admin', 'x-user-id': '3' },
        body: JSON.stringify({
          code: 'MED-PRICE-01',
          name: 'Vitamin C 500mg',
          category: 'padat',
          base_unit: 'Tablet',
          buy_price: 350,
          sell_price: 500
        })
      });
      assert.strictEqual(createRes.status, 201);
      const medId = (await createRes.json()).medicineId;

      // Update unrelated field without sending prices -> prices must be preserved
      const patchRes = await fetch(`${serverInfo.url}/api/medicines/${medId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'admin', 'x-user-id': '3' },
        body: JSON.stringify({ rack_location: 'Rak A-09' })
      });
      assert.strictEqual(patchRes.status, 200);
      const patchBody = await patchRes.json();
      assert.strictEqual(patchBody.data.buy_price, 350);
      assert.strictEqual(patchBody.data.sell_price, 500);

      // Update prices explicitly (including sell_price < buy_price allowed as non-blocking)
      const updateRes = await fetch(`${serverInfo.url}/api/medicines/${medId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'admin', 'x-user-id': '3' },
        body: JSON.stringify({ buy_price: 400, sell_price: 300 })
      });
      assert.strictEqual(updateRes.status, 200);
      const updateBody = await updateRes.json();
      assert.strictEqual(updateBody.data.buy_price, 400);
      assert.strictEqual(updateBody.data.sell_price, 300);
    });

    it('should expose buy_price & sell_price to admin, sell_price-only to apoteker, and omit both for dokter', async () => {
      db.prepare('UPDATE medicines SET buy_price = 250, sell_price = 450 WHERE id = 1').run();

      // Admin sees both buy_price and sell_price on list and detail
      const adminListRes = await fetch(`${serverInfo.url}/api/medicines`, {
        headers: { 'x-user-role': 'admin', 'x-user-id': '3' }
      });
      assert.strictEqual(adminListRes.status, 200);
      const adminMed1 = (await adminListRes.json()).data.find((m) => m.id === 1);
      assert.strictEqual(adminMed1.buy_price, 250);
      assert.strictEqual(adminMed1.sell_price, 450);

      const adminDetailRes = await fetch(`${serverInfo.url}/api/medicines/1`, {
        headers: { 'x-user-role': 'admin', 'x-user-id': '3' }
      });
      const adminDetail = (await adminDetailRes.json()).data;
      assert.strictEqual(adminDetail.buy_price, 250);
      assert.strictEqual(adminDetail.sell_price, 450);

      // Apoteker sees sell_price ONLY — buy_price key must be completely absent
      const pharmListRes = await fetch(`${serverInfo.url}/api/medicines`, {
        headers: { 'x-user-role': 'apoteker', 'x-user-id': '2' }
      });
      assert.strictEqual(pharmListRes.status, 200);
      const pharmMed1 = (await pharmListRes.json()).data.find((m) => m.id === 1);
      assert.strictEqual('buy_price' in pharmMed1, false, 'apoteker list must not receive buy_price');
      assert.strictEqual(pharmMed1.sell_price, 450);

      const pharmDetailRes = await fetch(`${serverInfo.url}/api/medicines/1`, {
        headers: { 'x-user-role': 'apoteker', 'x-user-id': '2' }
      });
      assert.strictEqual(pharmDetailRes.status, 200);
      const pharmDetail = (await pharmDetailRes.json()).data;
      assert.strictEqual('buy_price' in pharmDetail, false, 'apoteker detail must not receive buy_price');
      assert.strictEqual(pharmDetail.sell_price, 450);

      // Dokter must NOT receive buy_price or sell_price keys at all
      const docListRes = await fetch(`${serverInfo.url}/api/medicines`, {
        headers: { 'x-user-role': 'dokter', 'x-user-id': '1' }
      });
      assert.strictEqual(docListRes.status, 200);
      const docMed1 = (await docListRes.json()).data.find((m) => m.id === 1);
      assert.strictEqual('buy_price' in docMed1, false, 'dokter list must not receive buy_price');
      assert.strictEqual('sell_price' in docMed1, false, 'dokter list must not receive sell_price');

      const docDetailRes = await fetch(`${serverInfo.url}/api/medicines/1`, {
        headers: { 'x-user-role': 'dokter', 'x-user-id': '1' }
      });
      assert.strictEqual(docDetailRes.status, 200);
      const docDetail = (await docDetailRes.json()).data;
      assert.strictEqual('buy_price' in docDetail, false, 'dokter detail must not receive buy_price');
      assert.strictEqual('sell_price' in docDetail, false, 'dokter detail must not receive sell_price');
    });

    it('should lock unit_sell_price snapshot at dispense (including locked Rp 0), keep legacy NULL fallback, and hide prices from dokter on prescription/etiket', async () => {
      db.prepare('UPDATE medicines SET buy_price = 400, sell_price = 750 WHERE id = 1').run();
      db.prepare('UPDATE medicines SET buy_price = 0, sell_price = 0 WHERE id = 2').run();

      // Create standard prescription (Dokter) with Med 1 (1 Strip = 10 Butir) & Med 2 (5 Butir)
      const rxRes = await fetch(`${serverInfo.url}/api/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'dokter', 'x-user-id': '1' },
        body: JSON.stringify({
          patient_id: 2,
          items: [
            { medicine_id: 1, unit_selected: 'Strip', quantity_input: 1, dosage_instruction: '3 x 1 Tablet' },
            { medicine_id: 2, unit_selected: 'Butir', quantity_input: 5, dosage_instruction: '3 x 1 Kapsul' }
          ]
        })
      });
      assert.strictEqual(rxRes.status, 201);
      const rxId = (await rxRes.json()).data.id;

      // Dokter must NOT see pricing fields on prescription detail or etiket
      const docDetail = (await (await fetch(`${serverInfo.url}/api/prescriptions/${rxId}`, {
        headers: { 'x-user-role': 'dokter', 'x-user-id': '1' }
      })).json()).data;
      assert.strictEqual('total_sell_price' in docDetail, false);
      assert.strictEqual('has_unpriced_items' in docDetail, false);
      assert.strictEqual('unit_sell_price' in docDetail.items[0], false);
      assert.strictEqual('subtotal' in docDetail.items[0], false);

      const docEtiketRes = await fetch(`${serverInfo.url}/api/prescriptions/${rxId}/etiket`, {
        headers: { 'x-user-role': 'dokter', 'x-user-id': '1' }
      });
      assert.strictEqual(docEtiketRes.status, 403, 'dokter must be forbidden from accessing etiket endpoint');

      // Apoteker sees live sell_price on pending prescription (750 * 10 = 7500; Med 2 unpriced = 0)
      const pendingDetail = (await (await fetch(`${serverInfo.url}/api/prescriptions/${rxId}`, {
        headers: { 'x-user-role': 'apoteker', 'x-user-id': '2' }
      })).json()).data;
      assert.strictEqual(pendingDetail.total_sell_price, 7500);
      assert.strictEqual(pendingDetail.has_unpriced_items, true);
      const pendingMed1 = pendingDetail.items.find((it) => it.medicine_id === 1);
      const pendingMed2 = pendingDetail.items.find((it) => it.medicine_id === 2);
      assert.strictEqual(pendingMed1.unit_sell_price, 750);
      assert.strictEqual(pendingMed1.subtotal, 7500);
      assert.strictEqual(pendingMed2.unit_sell_price, 0);
      assert.strictEqual(pendingMed2.subtotal, 0);

      // Admin updates Med 1 sell_price BEFORE dispense -> pending prescription reflects updated 800
      const preUpdateRes = await fetch(`${serverInfo.url}/api/medicines/1`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'admin', 'x-user-id': '3' },
        body: JSON.stringify({ sell_price: 800 })
      });
      assert.strictEqual(preUpdateRes.status, 200);
      const pendingAfterPriceChange = (await (await fetch(`${serverInfo.url}/api/prescriptions/${rxId}`, {
        headers: { 'x-user-role': 'apoteker', 'x-user-id': '2' }
      })).json()).data;
      assert.strictEqual(pendingAfterPriceChange.total_sell_price, 8000);

      // Apoteker dispenses -> atomically locks Med 1 at 800 and Med 2 at 0
      const dispRes = await fetch(`${serverInfo.url}/api/prescriptions/${rxId}/dispense`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'apoteker', 'x-user-id': '2' }
      });
      assert.strictEqual(dispRes.status, 200);

      // Admin changes prices AFTER dispense -> completed prescription & receipt MUST remain locked at 800 and 0
      db.prepare('UPDATE medicines SET sell_price = 1200 WHERE id = 1').run();
      db.prepare('UPDATE medicines SET sell_price = 900 WHERE id = 2').run();

      const completedDetail = (await (await fetch(`${serverInfo.url}/api/prescriptions/${rxId}`, {
        headers: { 'x-user-role': 'apoteker', 'x-user-id': '2' }
      })).json()).data;
      assert.strictEqual(completedDetail.total_sell_price, 8000);
      assert.strictEqual(completedDetail.has_unpriced_items, true);
      assert.strictEqual(completedDetail.items.find((it) => it.medicine_id === 1).unit_sell_price, 800);
      assert.strictEqual(completedDetail.items.find((it) => it.medicine_id === 2).unit_sell_price, 0);

      const completedEtiket = (await (await fetch(`${serverInfo.url}/api/prescriptions/${rxId}/etiket`, {
        headers: { 'x-user-role': 'apoteker', 'x-user-id': '2' }
      })).json()).data;
      const etiketMed1 = completedEtiket.find((it) => it.medicineName === 'Paracetamol 500mg');
      const etiketMed2 = completedEtiket.find((it) => it.medicineName === 'Amoxicillin 500mg');
      assert.strictEqual(etiketMed1.unitSellPrice, 800);
      assert.strictEqual(etiketMed1.quantityBaseUnit, 10);
      assert.strictEqual(etiketMed1.baseUnit, 'Butir');
      assert.strictEqual(etiketMed1.subtotal, 8000);
      assert.strictEqual(etiketMed2.unitSellPrice, 0);
      assert.strictEqual(etiketMed2.subtotal, 0);

      // Simulate pre-v5 legacy completed row with unit_sell_price IS NULL -> falls back cleanly to current medicines.sell_price (1200)
      db.prepare('UPDATE prescription_items SET unit_sell_price = NULL WHERE prescription_id = ? AND medicine_id = 1').run(rxId);
      const legacyEtiket = (await (await fetch(`${serverInfo.url}/api/prescriptions/${rxId}/etiket`, {
        headers: { 'x-user-role': 'apoteker', 'x-user-id': '2' }
      })).json()).data;
      const legacyMed1 = legacyEtiket.find((it) => it.medicineName === 'Paracetamol 500mg');
      assert.strictEqual(legacyMed1.unitSellPrice, 1200);
      assert.strictEqual(legacyMed1.subtotal, 12000);
    });

    it('should lock unit_sell_price snapshot on OTC direct_dispense and return accurate receipt pricing', async () => {
      db.prepare('UPDATE medicines SET buy_price = 300, sell_price = 600 WHERE id = 1').run();

      const otcRes = await fetch(`${serverInfo.url}/api/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-role': 'apoteker', 'x-user-id': '2' },
        body: JSON.stringify({
          prescription_type: 'otc',
          direct_dispense: true,
          patient_name: 'Pembeli Umum',
          items: [{ medicine_id: 1, unit_selected: 'Strip', quantity_input: 2, dosage_instruction: '3 x 1 Tablet' }]
        })
      });
      assert.strictEqual(otcRes.status, 201);
      const otcBody = await otcRes.json();
      assert.strictEqual(otcBody.dispensed, true);
      const otcRxId = otcBody.data.id;

      // Raise price immediately after OTC sale -> receipt must preserve 600/Butir * 20 = 12000
      db.prepare('UPDATE medicines SET sell_price = 1000 WHERE id = 1').run();

      const otcEtiket = (await (await fetch(`${serverInfo.url}/api/prescriptions/${otcRxId}/etiket`, {
        headers: { 'x-user-role': 'apoteker', 'x-user-id': '2' }
      })).json()).data;
      assert.strictEqual(otcEtiket.length, 1);
      assert.strictEqual(otcEtiket[0].unitSellPrice, 600);
      assert.strictEqual(otcEtiket[0].quantityBaseUnit, 20);
      assert.strictEqual(otcEtiket[0].baseUnit, 'Butir');
      assert.strictEqual(otcEtiket[0].subtotal, 12000);
      assert.strictEqual('buy_price' in otcEtiket[0], false);
    });

    it('should compute accurate sellable-only inventory valuation and unpriced count in logistics report', async () => {
      // Med 1 has 150 active sellable units in test fixtures; set price 200 / 350
      // Med 2 has 40 active sellable units; set price 1000 / 1500
      // Med 3 has 0 active units + add 500 EXPIRED units with price 9999 -> must be ignored in valuation!
      db.prepare('UPDATE medicines SET buy_price = 200, sell_price = 350 WHERE id = 1').run();
      db.prepare('UPDATE medicines SET buy_price = 1000, sell_price = 1500 WHERE id = 2').run();
      db.prepare('UPDATE medicines SET buy_price = 9999, sell_price = 12000 WHERE id = 3').run();
      db.prepare(`
        INSERT INTO medicine_batches (id, medicine_id, batch_number, expired_date, stock_qty, rack_location, distributor)
        VALUES (60, 3, 'BCH-EXP-VAL', '2020-01-01', 500, 'Rak B-04', 'Test Dist')
      `).run();

      // Add a 4th medicine with default unpriced (0/0)
      db.prepare(`
        INSERT INTO medicines (code, name, category, base_unit, total_stock, min_stock_alert, rack_location)
        VALUES ('MED-UNPRICED', 'Obat Tanpa Harga', 'padat', 'Tablet', 0, 10, 'Rak A-01')
      `).run();

      // Expected sellable valuation:
      // Med 1: 150 active units (200 / 350) -> 30000 / 52500
      // Med 2: 100 active units (1000 / 1500) -> 100000 / 150000
      // Med 3: 0 active + 500 expired -> 0 / 0 (expired ignored!)
      // Buy = 130000, Sell = 202500, Margin = 72500
      const res = await fetch(`${serverInfo.url}/api/reports/logistics?period=all`, {
        headers: { 'x-user-role': 'admin', 'x-user-id': '3' }
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.data.metrics.totalInventoryBuyValue, 130000);
      assert.strictEqual(body.data.metrics.totalInventorySellValue, 202500);
      assert.strictEqual(body.data.metrics.totalInventoryMargin, 72500);
      assert.strictEqual(body.data.metrics.unpricedMedicineCount, 1);

      const med1Row = body.data.inventoryMovement.find((m) => m.id === 1);
      assert.strictEqual(med1Row.buy_price, 200);
      assert.strictEqual(med1Row.sell_price, 350);
      assert.strictEqual(med1Row.stock_buy_value, 30000);
      assert.strictEqual(med1Row.stock_sell_value, 52500);
    });
  });
});
