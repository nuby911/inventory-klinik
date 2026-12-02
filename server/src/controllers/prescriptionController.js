const db = require('../config/database');
const { convertToBaseUnit, dispensePrescriptionFEFO } = require('../services/fefoService');
const {
  CLINIC,
  getTodayWib,
  isExternalMedicine,
  isOtcPrescription
} = require('../utils/clinicHelpers');

const ALLERGY_STOP_WORDS = new Set([
  'alergi', 'golongan', 'turunan', 'turunannya', 'riwayat', 'dan', 'atau', 'pada', 'berat', 'akut'
]);

function emitToClinicalStaff(io, event, data) {
  if (!io) return;
  if (typeof io.to === 'function') {
    io.to('role:apoteker').to('role:dokter').emit(event, data);
  } else if (typeof io.emit === 'function') {
    io.emit(event, data);
  }
}

/**
 * Check allergy vs contraindication bidirectionally with tokenization
 */
function checkAllergyConflict(allergyStr, contraStr) {
  if (!allergyStr || !contraStr) return false;
  const allergyLower = allergyStr.toLowerCase().trim();
  if (allergyLower === 'tidak ada' || allergyLower === 'none' || allergyLower === '-') return false;

  const clean = (str) => str.toLowerCase().replace(/[^a-z0-9\s,/]/g, ' ');
  const stopWords = ALLERGY_STOP_WORDS;

  const tokenize = (str) => clean(str)
    .split(/[,/]/)
    .flatMap(phrase => phrase.trim().split(/\s+/))
    .map(w => w.trim())
    .filter(w => w.length > 2 && !stopWords.has(w));

  const allergyTokens = tokenize(allergyStr);
  const contraTokens = tokenize(contraStr);

  const directOverlap = allergyTokens.some(aToken =>
    contraTokens.some(cToken => cToken.includes(aToken) || aToken.includes(cToken))
  );

  if (directOverlap) return true;

  const allergyPhrases = allergyStr.toLowerCase().split(/[,/]/).map(s => s.trim()).filter(Boolean);
  const contraPhrases = contraStr.toLowerCase().split(/[,/]/).map(s => s.trim()).filter(Boolean);
  return allergyPhrases.some(a => contraPhrases.some(c => a.includes(c) || c.includes(a)));
}

function getPrescriptions(req, res) {
  try {
    const { status } = req.query;
    const parsedLimit = Number(req.query.limit);
    // ponytail: capped at 500 recent prescriptions; switch to cursor pagination when active clinic volume exceeds 500/view
    const rowLimit = Number.isInteger(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 500) : 500;
    const isAdminLogistics = req.user?.role === 'admin';

    const clinicalCols = isAdminLogistics
      ? ''
      : ', p.notes, pt.allergies, pt.date_of_birth, pt.blood_type, pt.weight_kg';

    const whereSql = status ? 'WHERE p.status = ?' : '';
    const params = status ? [status, rowLimit] : [rowLimit];

    const prescriptions = db.prepare(`
      WITH page_rx AS (
        SELECT p.id, p.prescription_code, p.patient_id, p.doctor_id, p.status,
               p.is_cito, p.prescription_type, p.notes,
               p.cancelled_by, p.cancelled_at, p.cancellation_reason, p.created_at
        FROM prescriptions p
        ${whereSql}
        ORDER BY p.created_at DESC, p.id DESC
        LIMIT ?
      )
      SELECT p.id, p.prescription_code, p.patient_id, p.doctor_id, p.status,
             p.is_cito, p.prescription_type, p.cancelled_by, p.cancelled_at,
             p.cancellation_reason, p.created_at,
             pt.name AS patient_name, pt.medical_record_number, pt.gender, pt.insurance_type
             ${clinicalCols},
             u.name AS doctor_name, u.role AS doctor_role,
             cu.name AS cancelled_by_name,
             COALESCE(cnt.item_count, 0) AS item_count
      FROM page_rx p
      JOIN patients pt ON p.patient_id = pt.id
      JOIN users u ON p.doctor_id = u.id
      LEFT JOIN users cu ON p.cancelled_by = cu.id
      LEFT JOIN (
        SELECT prescription_id, COUNT(*) AS item_count
        FROM prescription_items
        WHERE prescription_id IN (SELECT id FROM page_rx)
        GROUP BY prescription_id
      ) cnt ON cnt.prescription_id = p.id
      ORDER BY p.created_at DESC, p.id DESC
    `).all(...params);

    res.json({ success: true, data: prescriptions });
  } catch (error) {
    console.error('getPrescriptions error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memuat daftar resep.' });
  }
}

function getPrescriptionById(req, res) {
  try {
    const { id } = req.params;
    const prescription = db.prepare(`
      SELECT p.*, pt.name as patient_name, pt.medical_record_number, pt.allergies,
             pt.gender, pt.date_of_birth, pt.blood_type, pt.weight_kg, pt.insurance_type, pt.phone,
             u.name as doctor_name, u.role as doctor_role,
             cu.name as cancelled_by_name
      FROM prescriptions p
      JOIN patients pt ON p.patient_id = pt.id
      JOIN users u ON p.doctor_id = u.id
      LEFT JOIN users cu ON p.cancelled_by = cu.id
      WHERE p.id = ?
    `).get(id);

    if (!prescription) {
      return res.status(404).json({ success: false, message: 'Resep tidak ditemukan' });
    }

    const canViewSellPrice = req.user?.role === 'apoteker' || req.user?.role === 'admin';
    const priceSelectSql = canViewSellPrice
      ? ', COALESCE(pi.unit_sell_price, m.sell_price, 0) AS unit_sell_price'
      : '';

    const rawItems = db.prepare(`
      SELECT pi.id, pi.prescription_id, pi.medicine_id, pi.unit_selected,
             pi.quantity_input, pi.quantity_base_unit, pi.dosage_instruction,
             pi.is_racikan, pi.racikan_name, pi.notes,
             m.name AS medicine_name, m.code AS medicine_code, m.base_unit, m.rack_location, m.category
             ${priceSelectSql}
      FROM prescription_items pi
      JOIN medicines m ON pi.medicine_id = m.id
      WHERE pi.prescription_id = ?
    `).all(id);

    const items = canViewSellPrice
      ? rawItems.map((it) => {
          const unitPrice = Number(it.unit_sell_price) || 0;
          return {
            ...it,
            unit_sell_price: unitPrice,
            subtotal: (Number(it.quantity_base_unit) || 0) * unitPrice
          };
        })
      : rawItems;

    const responseData = canViewSellPrice
      ? {
          ...prescription,
          items,
          total_sell_price: items.reduce((sum, it) => sum + it.subtotal, 0),
          has_unpriced_items: items.some((it) => it.unit_sell_price === 0)
        }
      : {
          ...prescription,
          items
        };

    res.json({
      success: true,
      data: responseData
    });
  } catch (error) {
    console.error('getPrescriptionById error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memuat detail resep.' });
  }
}

function createPrescription(req, res) {
  try {
    const { 
      patient_id, 
      patient_name, 
      patient_gender, 
      patient_date_of_birth, 
      patient_allergies, 
      patient_phone,
      notes, 
      items,
      prescription_type,
      direct_dispense 
    } = req.body;

    // Identity binding: supports both doctor and pharmacist
    const creator_id = req.user?.id;
    const userRole = req.user?.role;
    if (!creator_id || !Number.isInteger(Number(creator_id))) {
      return res.status(401).json({
        success: false,
        message: 'Sesi pengguna tidak valid. Silakan login kembali.'
      });
    }

    if (prescription_type === 'otc' && userRole !== 'apoteker') {
      return res.status(403).json({
        success: false,
        message: 'Akses Ditolak: Transaksi Pembelian Umum (OTC) hanya dapat dibuat oleh Apoteker.'
      });
    }

    const isOtc = userRole === 'apoteker';
    const effectiveType = isOtc ? 'otc' : 'standard';

    // Walk-in buyer support: default OTC transactions cleanly to 'Pembeli Umum'
    const effectivePatientName = (patient_name && typeof patient_name === 'string' && patient_name.trim())
      ? patient_name.trim()
      : (!patient_id && isOtc ? 'Pembeli Umum' : patient_name);

    if ((!patient_id && !effectivePatientName) || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Data pasien/pembeli dan item resep wajib diisi' });
    }

    if (items.length > 50) {
      return res.status(400).json({ success: false, message: 'Maksimal 50 item obat per lembar resep.' });
    }

    // Validate item inputs including strict number check, dosage instructions & medicine existence
    for (const item of items) {
      const qty = Number(item.quantity_input);
      if (!item.medicine_id || !item.unit_selected || !Number.isFinite(qty) || qty <= 0) {
        return res.status(400).json({ success: false, message: 'Setiap item obat wajib memiliki satuan dan jumlah kuantitas angka valid lebih dari 0.' });
      }
      if (!item.dosage_instruction || typeof item.dosage_instruction !== 'string' || !item.dosage_instruction.trim()) {
        return res.status(400).json({ success: false, message: 'Setiap item obat wajib memiliki aturan pakai (signa) yang jelas.' });
      }
    }

    // Validate patient existence upfront if patient_id is provided
    let allergiesToCheck = patient_allergies;
    if (patient_id) {
      const existingPatient = db.prepare('SELECT id, allergies FROM patients WHERE id = ?').get(patient_id);
      if (!existingPatient) {
        return res.status(404).json({ success: false, message: 'Data pasien tidak ditemukan.' });
      }
      allergiesToCheck = existingPatient.allergies;
    }

    // Safety Contraindication, Stock Warning & Discrete Integer Validation (compute qtyBaseUnit once per item)
    const warnings = [];
    const preparedItems = [];
    // Batch-load all requested medicines in ONE query (eliminates N+1)
    const requestedMedIds = [...new Set(items.map((it) => Number(it.medicine_id)))];
    const medPlaceholders = requestedMedIds.map(() => '?').join(',');
    const medMap = new Map(
      db
        .prepare(
          `SELECT id, name, category, base_unit, contraindications FROM medicines WHERE id IN (${medPlaceholders})`
        )
        .all(...requestedMedIds)
        .map((m) => [m.id, m])
    );

    const cumulativeDemand = new Map();

    for (const item of items) {
      const med = medMap.get(Number(item.medicine_id));
      if (!med) {
        return res.status(404).json({ success: false, message: `Obat ID ${item.medicine_id} tidak ditemukan dalam katalog klinik.` });
      }

      let qtyBaseUnit;
      try {
        qtyBaseUnit = convertToBaseUnit(item.medicine_id, item.unit_selected, item.quantity_input);
      } catch (convErr) {
        return res.status(400).json({ success: false, message: convErr.message || 'Satuan obat tidak valid.' });
      }

      // Unconditional integer quantity validation for solid medicines (prevents decimal tablets in inventory)
      if (med.category === 'padat' || ['Tablet', 'Kapsul', 'Butir', 'Kaplet'].includes(med.base_unit)) {
        if (!Number.isInteger(qtyBaseUnit)) {
          return res.status(400).json({
            success: false,
            message: `Jumlah sediaan obat padat '${med.name}' harus bernilai bilangan bulat utuh (${qtyBaseUnit} ${med.base_unit}). Kuantitas desimal tidak diizinkan.`
          });
        }
      }

      // 1. Clinical safety: Allergy conflict check
      if (allergiesToCheck && med.contraindications) {
        const hasConflict = checkAllergyConflict(allergiesToCheck, med.contraindications);
        if (hasConflict) {
          const validOverride =
            userRole === 'dokter' &&
            Boolean(req.body.clinical_override) &&
            typeof req.body.override_justification === 'string' &&
            req.body.override_justification.trim().length > 0;

          if (!validOverride && !isOtc && req.body.block_on_contraindication) {
            return res.status(422).json({
              success: false,
              code: 'CLINICAL_CONTRAINDICATION_BLOCKED',
              message: `Peringatan Keselamatan Pasien: Obat '${med.name}' kontraindikasi dengan riwayat alergi pasien (${allergiesToCheck}). Peresepan dibatalkan sistem. Sertakan 'clinical_override: true' dan 'override_justification' untuk lanjut.`,
              contraindication: [`${med.name} vs ${allergiesToCheck}`]
            });
          }
          warnings.push(`KONTRAINDIKASI: ${med.name} berisiko memicu alergi pasien (${allergiesToCheck}).`);
        }
      }

      preparedItems.push({ item, med, qtyBaseUnit });
      cumulativeDemand.set(med.id, {
        med,
        totalNeeded: (cumulativeDemand.get(med.id)?.totalNeeded || 0) + qtyBaseUnit
      });
    }

    // 2. Cumulative sellable stock pre-check in ONE grouped query (sargable via idx_batches_med_active_fefo)
    const todayWib = getTodayWib();
    const demandIds = [...cumulativeDemand.keys()];
    const stockMap = new Map();
    if (demandIds.length > 0) {
      const ph = demandIds.map(() => '?').join(',');
      for (const row of db
        .prepare(
          `SELECT medicine_id, COALESCE(SUM(stock_qty), 0) AS stock
           FROM medicine_batches
           WHERE medicine_id IN (${ph}) AND stock_qty > 0 AND expired_date >= ?
           GROUP BY medicine_id`
        )
        .all(...demandIds, todayWib)) {
        stockMap.set(row.medicine_id, row.stock);
      }
    }
    for (const [medId, { med, totalNeeded }] of cumulativeDemand.entries()) {
      const sellableStock = stockMap.get(medId) || 0;
      if (sellableStock < totalNeeded) {
        warnings.push(`PERINGATAN STOK: Sisa stok aktif '${med.name}' di apotek (${sellableStock} ${med.base_unit}) kurang dari jumlah resep (${totalNeeded} ${med.base_unit}). Resep tetap dikirim namun memerlukan restock sebelum penyerahan.`);
      }
    }

    const year = Number(todayWib.slice(0, 4));

    // Atomic transaction creating patient (if new) and prescription
    const createTransaction = db.transaction(() => {
      // Generate collision-safe prescription code inside atomic transaction
      const maxIdRow = db.prepare('SELECT MAX(id) as maxId FROM prescriptions').get();
      const nextNum = (maxIdRow?.maxId || 0) + 1;
      const codePrefix = isOtc ? 'APT' : 'ER';
      let prescription_code = `${codePrefix}-${year}-${String(nextNum).padStart(4, '0')}`;
      const existingCode = db.prepare('SELECT id FROM prescriptions WHERE prescription_code = ?').get(prescription_code);
      if (existingCode) {
        prescription_code = `${codePrefix}-${year}-${String(nextNum).padStart(4, '0')}-${Math.floor(100 + Math.random() * 900)}`;
      }

      let resolvedPatientId = patient_id;

      if (!resolvedPatientId && effectivePatientName) {
        if (isOtc && effectivePatientName.toLowerCase() === 'pembeli umum') {
          const existingWalkin = db.prepare("SELECT id FROM patients WHERE medical_record_number = 'UMUM'").get();
          if (existingWalkin) {
            resolvedPatientId = existingWalkin.id;
          } else {
            const insertWalkin = db.prepare(`
              INSERT INTO patients (medical_record_number, name, gender, date_of_birth, phone, allergies, insurance_type)
              VALUES ('UMUM', 'Pembeli Umum', 'L', NULL, NULL, 'Tidak Ada', 'Umum')
            `).run();
            resolvedPatientId = insertWalkin.lastInsertRowid;
          }
        } else {
          const pMaxRow = db.prepare('SELECT MAX(id) as maxId FROM patients').get();
          const pNextNum = (pMaxRow?.maxId || 0) + 1;
          const rmPrefix = isOtc ? 'APT' : 'RM';
          let rm = `${rmPrefix}-${year}-${String(pNextNum).padStart(4, '0')}`;
          const existingRM = db.prepare('SELECT id FROM patients WHERE medical_record_number = ?').get(rm);
          if (existingRM) {
            rm = `${rm}-${Math.floor(100 + Math.random() * 900)}`;
          }
          const insertP = db.prepare(`
            INSERT INTO patients (medical_record_number, name, gender, date_of_birth, phone, allergies, insurance_type)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `).run(
            rm,
            effectivePatientName,
            (patient_gender === 'P' || patient_gender === 'Perempuan') ? 'P' : 'L',
            patient_date_of_birth || null,
            patient_phone || null,
            patient_allergies || 'Tidak Ada',
            'Umum'
          );
          resolvedPatientId = insertP.lastInsertRowid;
        }
      }

      const patient = db.prepare('SELECT id FROM patients WHERE id = ?').get(resolvedPatientId);
      if (!patient) {
        throw new Error('Pasien tidak ditemukan');
      }

      const nowIso = new Date().toISOString();
      // Antrean berjalan kronologis; label CITO dinonaktifkan
      const isCitoVal = 0;
      const insertRx = db.prepare(`
        INSERT INTO prescriptions (prescription_code, patient_id, doctor_id, status, is_cito, notes, prescription_type, created_at)
        VALUES (?, ?, ?, 'pending', ?, ?, ?, ?)
      `).run(prescription_code, resolvedPatientId, creator_id, isCitoVal, notes || null, effectiveType, nowIso);

      const rxId = insertRx.lastInsertRowid;

      const insertItem = db.prepare(`
        INSERT INTO prescription_items 
        (prescription_id, medicine_id, unit_selected, quantity_input, quantity_base_unit, dosage_instruction, is_racikan, racikan_name, notes)
        VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?)
      `);

      for (const { item, qtyBaseUnit } of preparedItems) {
        insertItem.run(
          rxId,
          item.medicine_id,
          item.unit_selected,
          item.quantity_input,
          qtyBaseUnit,
          item.dosage_instruction,
          item.notes || null
        );
      }

      return rxId;
    });

    const newRxId = createTransaction.immediate();

    // Direct dispensing support for immediate OTC sales
    let dispensedResult = null;
    let directDispenseError = null;
    if (isOtc && direct_dispense && userRole === 'apoteker') {
      try {
        dispensedResult = dispensePrescriptionFEFO(newRxId, creator_id);
      } catch (dispenseErr) {
        directDispenseError = dispenseErr.message || 'Stok tidak mencukupi untuk penyerahan langsung';
        warnings.push(`Peringatan Penyerahan Otomatis: Resep tercatat namun penyerahan langsung tertunda (${directDispenseError}). Selesaikan melalui antrean farmasi.`);
      }
    }

    // Fetch full created prescription to emit via Socket.io
    const createdRx = db.prepare(`
      SELECT p.*, pt.name as patient_name, pt.medical_record_number, pt.allergies,
             u.name as doctor_name, u.role as doctor_role,
             (SELECT COUNT(*) FROM prescription_items WHERE prescription_id = p.id) as item_count
      FROM prescriptions p
      JOIN patients pt ON p.patient_id = pt.id
      JOIN users u ON p.doctor_id = u.id
      WHERE p.id = ?
    `).get(newRxId);

    // Emit live event through Socket.io strictly to clinical role rooms
    const io = req.app.get('io');
    emitToClinicalStaff(io, 'prescription:new', createdRx);

    if (dispensedResult) {
      emitToClinicalStaff(io, 'prescription:dispensed', dispensedResult);
      if (io && typeof io.emit === 'function') {
        io.emit('stock:updated');
      }
    }

    res.status(201).json({
      success: true,
      message: dispensedResult
        ? 'Penjualan obat apotek berhasil diselesaikan dan stok langsung terpotong (FEFO)'
        : directDispenseError
        ? `Transaksi tercatat di antrean namun penyerahan langsung gagal: ${directDispenseError}`
        : (isOtc ? 'Resep apotek berhasil dibuat dan masuk antrean farmasi' : 'E-Resep berhasil dikirim ke Farmasi secara real-time'),
      warnings,
      data: createdRx,
      dispensed: Boolean(dispensedResult)
    });
  } catch (error) {
    console.error('createPrescription error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat menyimpan resep.' });
  }
}

function updatePrescriptionStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['pending', 'preparing', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status tidak valid' });
    }

    const currentRx = db.prepare('SELECT id, doctor_id, status FROM prescriptions WHERE id = ?').get(id);
    if (!currentRx) {
      return res.status(404).json({ success: false, message: 'Resep tidak ditemukan' });
    }

    if (req.user?.role === 'dokter' && currentRx.doctor_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Akses Ditolak: Anda hanya dapat membatalkan resep yang Anda tulis sendiri.'
      });
    }

    // Terminal state locks
    if (currentRx.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Resep yang telah selesai (completed) tidak dapat diubah statusnya demi integritas stok farmasi.'
      });
    }

    if (currentRx.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Resep yang telah dibatalkan (cancelled) tidak dapat diubah statusnya.'
      });
    }

    // Completion is strictly reserved for the dispensing transaction
    if (status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Perubahan status ke Selesai (completed) hanya dapat dilakukan melalui proses penyerahan obat (dispense).'
      });
    }

    // Role-specific status guards
    if (req.user?.role === 'dokter' && (status !== 'cancelled' || currentRx.status !== 'pending')) {
      return res.status(403).json({
        success: false,
        message: 'Dokter hanya memiliki izin untuk membatalkan (cancelled) resep yang masih berstatus menunggu (pending).'
      });
    }

    if (status === 'cancelled') {
      const reason = req.body.cancellation_reason || req.body.reason;
      if (!reason || typeof reason !== 'string' || !reason.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Alasan pembatalan resep wajib diisi untuk kepatuhan rekam medis elektronik klinik.'
        });
      }

      const nowIso = new Date().toISOString();
      // Atomic state guard prevents TOCTOU race overwriting a concurrently completed prescription
      const isDokter = req.user?.role === 'dokter';
      const updateRes = db.prepare(`
        UPDATE prescriptions
        SET status = 'cancelled',
            cancelled_by = ?,
            cancelled_at = ?,
            cancellation_reason = ?
        WHERE id = ?
          AND status IN ('pending', 'preparing')
          AND (? = 0 OR (doctor_id = ? AND status = 'pending'))
      `).run(req.user.id, nowIso, reason.trim(), id, isDokter ? 1 : 0, req.user.id);

      if (updateRes.changes === 0) {
        return res.status(409).json({
          success: false,
          message: 'Status resep telah berubah secara bersamaan dan tidak dapat dibatalkan.'
        });
      }

      const io = req.app.get('io');
      emitToClinicalStaff(io, 'prescription:status_changed', {
        id: Number(id),
        status: 'cancelled',
        cancelled_by_name: req.user.name,
        cancelled_at: nowIso,
        cancellation_reason: reason.trim()
      });

      return res.json({
        success: true,
        message: 'Resep berhasil dibatalkan dan alasan tercatat dalam rekam medis klinik.'
      });
    }

    const updateRes = db.prepare(`
      UPDATE prescriptions
      SET status = ?
      WHERE id = ? AND status IN ('pending', 'preparing')
    `).run(status, id);
    if (updateRes.changes === 0) {
      return res.status(409).json({
        success: false,
        message: 'Status resep telah berubah (selesai atau dibatalkan) dan tidak dapat diperbarui.'
      });
    }

    const io = req.app.get('io');
    emitToClinicalStaff(io, 'prescription:status_changed', { id: Number(id), status });

    res.json({ success: true, message: `Status resep diubah menjadi ${status}` });
  } catch (error) {
    console.error('updatePrescriptionStatus error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memperbarui status resep.' });
  }
}

function dispensePrescription(req, res) {
  try {
    const { id } = req.params;
    // Strict identity binding to authenticated pharmacist ID
    const pharmacist_id = req.user?.id;
    if (!pharmacist_id || !Number.isInteger(Number(pharmacist_id))) {
      return res.status(401).json({
        success: false,
        message: 'Sesi apoteker tidak valid. Silakan login kembali.'
      });
    }

    const result = dispensePrescriptionFEFO(Number(id), pharmacist_id);

    const io = req.app.get('io');
    emitToClinicalStaff(io, 'prescription:dispensed', result);
    if (io && typeof io.emit === 'function') {
      io.emit('stock:updated');
    }

    res.json({
      success: true,
      message: 'Dispensing obat berhasil diproses dan stok telah diperbarui.',
      data: result
    });
  } catch (error) {
    console.error('dispensePrescription error:', error);
    res.status(400).json({ success: false, message: error.message });
  }
}

function getEtiketData(req, res) {
  try {
    const { id } = req.params;
    const prescription = db.prepare(`
      SELECT p.prescription_code, p.prescription_type, p.notes as prescription_notes, p.created_at,
             pt.name as patient_name, pt.medical_record_number, pt.date_of_birth, pt.gender,
             u.name as doctor_name, u.role as doctor_role, u.sip_number as doctor_sip
      FROM prescriptions p
      JOIN patients pt ON p.patient_id = pt.id
      JOIN users u ON p.doctor_id = u.id
      WHERE p.id = ?
    `).get(id);

    if (!prescription) {
      return res.status(404).json({ success: false, message: 'Resep tidak ditemukan' });
    }

    const isOtc = isOtcPrescription(prescription);
    const canViewSellPrice = req.user?.role === 'apoteker' || req.user?.role === 'admin';

    const items = db.prepare(`
      SELECT pi.id AS item_id, pi.medicine_id, pi.unit_selected, pi.quantity_input,
             pi.quantity_base_unit, pi.dosage_instruction, pi.notes,
             m.name AS medicine_name, m.category, m.base_unit,
             COALESCE(pi.unit_sell_price, m.sell_price, 0) AS unit_sell_price
      FROM prescription_items pi
      JOIN medicines m ON pi.medicine_id = m.id
      WHERE pi.prescription_id = ?
    `).all(id);

    // Refactored: single-query batch lookup (eliminates N+1)
    const itemIds = items.map(i => i.item_id);
    const placeholders = itemIds.map(() => '?').join(',');

    const allDispensedBatches = itemIds.length > 0
      ? db.prepare(`
          SELECT pib.prescription_item_id, pib.batch_id, pib.dispensed_qty AS quantity_dispensed_base,
                 mb.batch_number, mb.expired_date, mb.rack_location,
                 u.name AS pharmacist_name, u.sip_number AS pharmacist_sip
          FROM prescription_item_batches pib
          JOIN medicine_batches mb ON mb.id = pib.batch_id
          LEFT JOIN users u ON u.id = pib.pharmacist_id
          WHERE pib.prescription_item_id IN (${placeholders})
        `).all(...itemIds)
      : [];

    const batchesByItemId = {};
    allDispensedBatches.forEach(b => {
      if (!batchesByItemId[b.prescription_item_id]) batchesByItemId[b.prescription_item_id] = [];
      batchesByItemId[b.prescription_item_id].push(b);
    });

    const currentPharmacistRow =
      req.user?.role === 'apoteker' && req.user?.id
        ? db.prepare('SELECT name, sip_number FROM users WHERE id = ?').get(req.user.id)
        : null;

    let fallbackPharmacistRow;
    const getFallbackPharmacist = () => {
      if (fallbackPharmacistRow === undefined) {
        fallbackPharmacistRow = db
          .prepare("SELECT name, sip_number FROM users WHERE role = 'apoteker' AND is_active = 1 ORDER BY id ASC LIMIT 1")
          .get() || null;
      }
      return fallbackPharmacistRow;
    };

    // Batch-load nearest active non-expired batch for any undispensed medicines (sargable via partial FEFO index)
    const missingMedIds = [
      ...new Set(
        items
          .filter((it) => !(batchesByItemId[it.item_id]?.length > 0))
          .map((it) => it.medicine_id)
      )
    ];
    const fallbackBatchesByMedId = {};
    if (missingMedIds.length > 0) {
      const medPlaceholders = missingMedIds.map(() => '?').join(',');
      const nearestRows = db.prepare(`
        WITH RankedBatches AS (
          SELECT medicine_id, batch_number, expired_date,
                 ROW_NUMBER() OVER (PARTITION BY medicine_id ORDER BY expired_date ASC, id ASC) AS rn
          FROM medicine_batches
          WHERE medicine_id IN (${medPlaceholders})
            AND stock_qty > 0
            AND expired_date >= ?
        )
        SELECT medicine_id, batch_number, expired_date
        FROM RankedBatches
        WHERE rn = 1
      `).all(...missingMedIds, getTodayWib());
      nearestRows.forEach((row) => {
        fallbackBatchesByMedId[row.medicine_id] = row;
      });
    }

    const etiketItems = items.map(item => {
      const dispensedBatches = batchesByItemId[item.item_id] || [];
      let batchInfo = dispensedBatches.length > 0 ? dispensedBatches[0] : null;
      const dispensedPharmacistName = batchInfo?.pharmacist_name || null;
      const dispensedPharmacistSip = batchInfo?.pharmacist_sip || null;

      if (!batchInfo) {
        batchInfo = fallbackBatchesByMedId[item.medicine_id] || null;
      }

      const isExternal = isExternalMedicine(item.category, item.medicine_name);
      const resolvedPharmacistSign =
        dispensedPharmacistName ||
        currentPharmacistRow?.name ||
        (req.user?.role === 'apoteker' && req.user?.name ? req.user.name : null) ||
        getFallbackPharmacist()?.name ||
        'Apoteker Penanggung Jawab';
      const resolvedPharmacistSip = dispensedPharmacistName
        ? dispensedPharmacistSip
        : currentPharmacistRow
        ? (currentPharmacistRow.sip_number || null)
        : (getFallbackPharmacist()?.sip_number || null);

      const defaultNote = isExternal
        ? 'OBAT LUAR — TIDAK BOLEH DITELAN'
        : isOtc
        ? 'Gunakan sesuai aturan pakai.'
        : 'Gunakan sesuai petunjuk dokter.';

      const unitSellPrice = Number(item.unit_sell_price) || 0;
      const quantityBaseUnit = Number(item.quantity_base_unit) || 0;

      const baseEtiketItem = {
        itemId: item.item_id,
        clinicName: CLINIC.upper,
        clinicAddress: CLINIC.address,
        prescriptionCode: prescription.prescription_code,
        prescriptionType: isOtc ? 'otc' : 'standard',
        isOtc,
        date: prescription.created_at,
        patientName: isOtc ? 'Pembeli Umum' : prescription.patient_name,
        medicalRecordNumber: isOtc ? '-' : prescription.medical_record_number,
        patientGender: isOtc ? null : prescription.gender,
        patientDateOfBirth: isOtc ? null : prescription.date_of_birth,
        doctorName: prescription.doctor_name,
        doctorRole: prescription.doctor_role,
        medicineName: item.medicine_name,
        quantity: `${item.quantity_input} ${item.unit_selected}`,
        dosageInstruction: item.dosage_instruction,
        batchNumber: batchInfo ? batchInfo.batch_number : '-',
        expiredDate: batchInfo ? batchInfo.expired_date : '-',
        pharmacistSign: resolvedPharmacistSign,
        pharmacistSip: resolvedPharmacistSip,
        category: item.category || 'padat',
        isExternal: isExternal,
        etiketType: isExternal ? 'blue' : 'white',
        notes: item.notes || defaultNote
      };

      return canViewSellPrice
        ? {
            ...baseEtiketItem,
            unitSellPrice,
            quantityBaseUnit,
            baseUnit: item.base_unit,
            subtotal: quantityBaseUnit * unitSellPrice
          }
        : baseEtiketItem;
    });

    res.json({ success: true, data: etiketItems });
  } catch (error) {
    console.error('getEtiketData error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memuat data struk obat.' });
  }
}

module.exports = {
  getPrescriptions,
  getPrescriptionById,
  createPrescription,
  updatePrescriptionStatus,
  dispensePrescription,
  getEtiketData
};
