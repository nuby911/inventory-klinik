const db = require('../config/database');
const { convertToBaseUnit, dispensePrescriptionFEFO } = require('../services/fefoService');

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
  const stopWords = new Set(['alergi', 'golongan', 'turunan', 'turunannya', 'riwayat', 'dan', 'atau', 'pada', 'berat', 'akut']);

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
    let query = `
      SELECT p.*, pt.name as patient_name, pt.medical_record_number, pt.allergies,
             pt.gender, pt.date_of_birth, pt.blood_type, pt.weight_kg, pt.insurance_type,
             u.name as doctor_name, u.role as doctor_role,
             cu.name as cancelled_by_name,
             (SELECT COUNT(*) FROM prescription_items WHERE prescription_id = p.id) as item_count
      FROM prescriptions p
      JOIN patients pt ON p.patient_id = pt.id
      JOIN users u ON p.doctor_id = u.id
      LEFT JOIN users cu ON p.cancelled_by = cu.id
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      query += ` AND p.status = ?`;
      params.push(status);
    }

    // Emergency CITO prescriptions always prioritized at the top of the queue
    query += ` ORDER BY p.is_cito DESC, p.created_at DESC`;

    const prescriptions = db.prepare(query).all(...params);
    res.json({ success: true, data: prescriptions });
  } catch (error) {
    console.error('getPrescriptions error:', error);
    res.status(500).json({ success: false, message: error.message });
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

    const items = db.prepare(`
      SELECT pi.*, m.name as medicine_name, m.code as medicine_code, m.base_unit, m.rack_location, m.category
      FROM prescription_items pi
      JOIN medicines m ON pi.medicine_id = m.id
      WHERE pi.prescription_id = ?
    `).all(id);

    res.json({
      success: true,
      data: {
        ...prescription,
        items
      }
    });
  } catch (error) {
    console.error('getPrescriptionById error:', error);
    res.status(500).json({ success: false, message: error.message });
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

    const isOtc = prescription_type === 'otc' || userRole === 'apoteker';
    const effectiveType = isOtc ? 'otc' : 'standard';

    // Walk-in buyer support: if neither ID nor name given for OTC, default to walk-in buyer
    const effectivePatientName = (patient_name && typeof patient_name === 'string' && patient_name.trim())
      ? patient_name.trim()
      : (!patient_id && isOtc ? 'Pembeli Umum (Apotek)' : patient_name);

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

    // Safety Contraindication, Stock Warning & Discrete Integer Validation
    const warnings = [];
    const allergiesToCheck = patient_id 
      ? db.prepare('SELECT allergies FROM patients WHERE id = ?').get(patient_id)?.allergies 
      : patient_allergies;

    for (const item of items) {
      const med = db.prepare('SELECT id, name, category, base_unit, contraindications FROM medicines WHERE id = ?').get(item.medicine_id);
      if (!med) {
        return res.status(404).json({ success: false, message: `Obat ID ${item.medicine_id} tidak ditemukan dalam katalog klinik.` });
      }

      const qtyBaseUnit = convertToBaseUnit(item.medicine_id, item.unit_selected, item.quantity_input);

      // Integer quantity validation for solid medicines (prevents decimal tablets in inventory)
      if (!item.is_racikan && (med.category === 'padat' || ['Tablet', 'Kapsul', 'Butir', 'Kaplet'].includes(med.base_unit))) {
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
          if (!req.body.clinical_override && !isOtc && req.body.block_on_contraindication) {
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

      // 2. Pre-check sellable stock in apotek
      const sellableStock = db.prepare(`
        SELECT COALESCE(SUM(stock_qty), 0) as stock 
        FROM medicine_batches 
        WHERE medicine_id = ? AND stock_qty > 0 AND date(expired_date) >= date('now', '+7 hours')
      `).get(item.medicine_id)?.stock || 0;

      if (sellableStock < qtyBaseUnit) {
        warnings.push(`PERINGATAN STOK: Sisa stok aktif '${med.name}' di apotek (${sellableStock} ${med.base_unit}) kurang dari jumlah resep (${qtyBaseUnit} ${med.base_unit}). Resep tetap dikirim namun memerlukan restock sebelum penyerahan.`);
      }
    }

    const year = new Date().getFullYear();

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
          isOtc ? 'Umum (Apotek Bebas)' : 'Umum'
        );
        resolvedPatientId = insertP.lastInsertRowid;
      }

      const patient = db.prepare('SELECT id FROM patients WHERE id = ?').get(resolvedPatientId);
      if (!patient) {
        throw new Error('Pasien tidak ditemukan');
      }

      const nowIso = new Date().toISOString();
      const isCitoVal = (req.body.is_cito === true || req.body.is_cito === 1 || req.body.is_cito === '1') ? 1 : 0;
      const insertRx = db.prepare(`
        INSERT INTO prescriptions (prescription_code, patient_id, doctor_id, status, is_cito, notes, prescription_type, created_at)
        VALUES (?, ?, ?, 'pending', ?, ?, ?, ?)
      `).run(prescription_code, resolvedPatientId, creator_id, isCitoVal, notes || null, effectiveType, nowIso);

      const rxId = insertRx.lastInsertRowid;

      const insertItem = db.prepare(`
        INSERT INTO prescription_items 
        (prescription_id, medicine_id, unit_selected, quantity_input, quantity_base_unit, dosage_instruction, is_racikan, racikan_name, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const item of items) {
        const qtyBaseUnit = convertToBaseUnit(item.medicine_id, item.unit_selected, item.quantity_input);
        insertItem.run(
          rxId,
          item.medicine_id,
          item.unit_selected,
          item.quantity_input,
          qtyBaseUnit,
          item.dosage_instruction,
          item.is_racikan ? 1 : 0,
          item.racikan_name || null,
          item.notes || null
        );
      }

      return rxId;
    });

    const newRxId = createTransaction();

    // Direct dispensing support for immediate OTC sales
    let dispensedResult = null;
    if (isOtc && direct_dispense && userRole === 'apoteker') {
      try {
        dispensedResult = dispensePrescriptionFEFO(newRxId, creator_id);
      } catch (dispenseErr) {
        warnings.push(`Peringatan Penyerahan Otomatis: Resep tercatat namun penyerahan langsung tertunda (${dispenseErr.message}). Selesaikan melalui antrean farmasi.`);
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
        : (isOtc ? 'Resep apotek berhasil dibuat dan masuk antrean farmasi' : 'E-Resep berhasil dikirim ke Farmasi secara real-time'),
      warnings,
      data: createdRx,
      dispensed: Boolean(dispensedResult)
    });
  } catch (error) {
    console.error('createPrescription error:', error);
    res.status(500).json({ success: false, message: error.message });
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
      const updateRes = db.prepare(`
        UPDATE prescriptions 
        SET status = 'cancelled', 
            cancelled_by = ?, 
            cancelled_at = ?, 
            cancellation_reason = ? 
        WHERE id = ?
      `).run(req.user.id, nowIso, reason.trim(), id);

      if (updateRes.changes === 0) {
        return res.status(404).json({ success: false, message: 'Resep tidak ditemukan' });
      }

      const io = req.app.get('io');
      emitToClinicalStaff(io, 'prescription:status_changed', { 
        id: Number(id), 
        status: 'cancelled',
        cancelled_by_name: req.user.name,
        cancellation_reason: reason.trim()
      });

      return res.json({ 
        success: true, 
        message: 'Resep berhasil dibatalkan dan alasan tercatat dalam rekam medis klinik.' 
      });
    }

    const updateRes = db.prepare('UPDATE prescriptions SET status = ? WHERE id = ?').run(status, id);
    if (updateRes.changes === 0) {
      return res.status(404).json({ success: false, message: 'Resep tidak ditemukan' });
    }

    const io = req.app.get('io');
    emitToClinicalStaff(io, 'prescription:status_changed', { id: Number(id), status });

    res.json({ success: true, message: `Status resep diubah menjadi ${status}` });
  } catch (error) {
    console.error('updatePrescriptionStatus error:', error);
    res.status(500).json({ success: false, message: error.message });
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
      SELECT p.prescription_code, p.created_at, pt.name as patient_name, pt.medical_record_number,
             pt.date_of_birth, u.name as doctor_name
      FROM prescriptions p
      JOIN patients pt ON p.patient_id = pt.id
      JOIN users u ON p.doctor_id = u.id
      WHERE p.id = ?
    `).get(id);

    if (!prescription) {
      return res.status(404).json({ success: false, message: 'Resep tidak ditemukan' });
    }

    const items = db.prepare(`
      SELECT pi.id as item_id, pi.medicine_id, pi.unit_selected, pi.quantity_input, pi.dosage_instruction, pi.notes,
             pi.is_racikan, pi.racikan_name,
             m.name as medicine_name, m.category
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
                 mb.batch_number, mb.expired_date, mb.rack_location
          FROM prescription_item_batches pib
          JOIN medicine_batches mb ON mb.id = pib.batch_id
          WHERE pib.prescription_item_id IN (${placeholders})
        `).all(...itemIds)
      : [];

    const batchesByItemId = {};
    allDispensedBatches.forEach(b => {
      if (!batchesByItemId[b.prescription_item_id]) batchesByItemId[b.prescription_item_id] = [];
      batchesByItemId[b.prescription_item_id].push(b);
    });

    const etiketItems = items.map(item => {
      // Prioritize actual dispensed batch from BPOM audit table (from pre-fetched map)
      const dispensedBatches = batchesByItemId[item.item_id] || [];
      let batchInfo = dispensedBatches.length > 0 ? dispensedBatches[0] : null;

      // Fallback to nearest active non-expired batch if not yet dispensed
      if (!batchInfo) {
        batchInfo = db.prepare(`
          SELECT batch_number, expired_date 
          FROM medicine_batches 
          WHERE medicine_id = ? AND stock_qty > 0 AND date(expired_date) >= date('now', '+7 hours')
          ORDER BY date(expired_date) ASC, id ASC LIMIT 1
        `).get(item.medicine_id);
      }

      const isExternal = ['salep', 'tetes', 'cair_luar'].includes(item.category?.toLowerCase());

      return {
        clinicName: 'KLINIK ELMEDIKA',
        clinicAddress: 'Jl. Pemuda No. 45, Telp: (0727) 321889',
        prescriptionCode: prescription.prescription_code,
        date: prescription.created_at,
        patientName: prescription.patient_name,
        medicalRecordNumber: prescription.medical_record_number,
        medicineName: item.medicine_name,
        quantity: `${item.quantity_input} ${item.unit_selected}`,
        dosageInstruction: item.dosage_instruction,
        batchNumber: batchInfo ? batchInfo.batch_number : '-',
        expiredDate: batchInfo ? batchInfo.expired_date : '-',
        pharmacistSign: 'Apoteker',
        category: item.category || 'padat',
        isExternal: isExternal,
        etiketType: isExternal ? 'blue' : 'white',
        isRacikan: Boolean(item.is_racikan),
        racikanName: item.racikan_name || null,
        notes: item.notes || (isExternal ? 'OBAT LUAR - TIDAK BOLEH DITELAN' : 'Gunakan sesuai petunjuk dokter.')
      };
    });

    res.json({ success: true, data: etiketItems });
  } catch (error) {
    console.error('getEtiketData error:', error);
    res.status(500).json({ success: false, message: error.message });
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
