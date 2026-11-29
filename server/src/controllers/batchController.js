const db = require('../config/database');
const { convertToBaseUnit } = require('../services/fefoService');

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function computeDaysUntilExpiryWIB(expiredDateStr) {
  const todayWib = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const expMs = Date.parse(`${expiredDateStr}T00:00:00Z`);
  const todayMs = Date.parse(`${todayWib}T00:00:00Z`);
  return Math.round((expMs - todayMs) / MS_PER_DAY);
}

function getBatches(req, res) {
  try {
    const { medicine_id, expiring_soon } = req.query;
    let query = `
      SELECT b.*, m.name as medicine_name, m.code as medicine_code, m.base_unit
      FROM medicine_batches b
      JOIN medicines m ON b.medicine_id = m.id
      WHERE b.stock_qty > 0
    `;
    const params = [];

    if (medicine_id) {
      query += ` AND b.medicine_id = ?`;
      params.push(medicine_id);
    }

    if (expiring_soon) {
      query += ` AND date(b.expired_date) <= date('now', '+7 hours', '+60 days')`;
    }

    query += ` ORDER BY b.expired_date ASC`;

    const batches = db.prepare(query).all(...params);

    const enriched = batches.map(b => {
      const diffDays = computeDaysUntilExpiryWIB(b.expired_date);
      return {
        ...b,
        daysUntilExpiry: diffDays,
        isExpired: diffDays < 0,
        isCritical: diffDays >= 0 && diffDays <= 60
      };
    });

    res.json({ success: true, data: enriched });
  } catch (error) {
    console.error('getBatches error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memuat data batch.' });
  }
}

function getExpiringBatches(req, res) {
  try {
    const parsedDays = Number(req.query.days);
    const days = Number.isFinite(parsedDays) && parsedDays > 0 ? Math.min(Math.floor(parsedDays), 3650) : 60;
    const batches = db.prepare(`
      SELECT b.*, m.name as medicine_name, m.code as medicine_code, m.base_unit
      FROM medicine_batches b
      JOIN medicines m ON b.medicine_id = m.id
      WHERE b.stock_qty > 0 AND date(b.expired_date) <= date('now', '+7 hours', '+' || ? || ' days')
      ORDER BY b.expired_date ASC
    `).all(days);

    const enriched = batches.map(b => {
      const diffDays = computeDaysUntilExpiryWIB(b.expired_date);
      return {
        ...b,
        daysUntilExpiry: diffDays,
        isExpired: diffDays < 0,
        isCritical: diffDays >= 0 && diffDays <= 60
      };
    });

    res.json({ success: true, data: enriched });
  } catch (error) {
    console.error('getExpiringBatches error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memuat batch mendekati ED.' });
  }
}

function addBatch(req, res) {
  try {
    const { medicine_id, batch_number, expired_date, unit_selected, quantity_input, rack_location, distributor } = req.body;

    if (!medicine_id || !batch_number || !expired_date || quantity_input === undefined || quantity_input === null) {
      return res.status(400).json({ success: false, message: 'Obat, nomor batch, tanggal ED, dan kuantitas wajib diisi' });
    }

    const qtyNumber = Number(quantity_input);
    if (!Number.isFinite(qtyNumber) || qtyNumber <= 0 || qtyNumber > 1000000) {
      return res.status(400).json({ success: false, message: 'Kuantitas obat masuk harus berupa angka positif valid lebih besar dari 0' });
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    const parsedDate = new Date(`${expired_date}T00:00:00.000Z`);
    if (
      typeof expired_date !== 'string' ||
      !dateRegex.test(expired_date) ||
      isNaN(parsedDate.getTime()) ||
      !parsedDate.toISOString().startsWith(expired_date)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Format atau tanggal kalender kedaluwarsa tidak valid (gunakan format YYYY-MM-DD yang sah)'
      });
    }

    if (computeDaysUntilExpiryWIB(expired_date) <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Tanggal kedaluwarsa batch harus berada di masa depan.'
      });
    }

    const med = db.prepare('SELECT * FROM medicines WHERE id = ?').get(medicine_id);
    if (!med) {
      return res.status(404).json({ success: false, message: 'Obat tidak ditemukan' });
    }

    const cleanBatchNo = String(batch_number).trim();
    if (!cleanBatchNo) {
      return res.status(400).json({ success: false, message: 'Nomor batch tidak boleh kosong.' });
    }
    const unitToUse = unit_selected || med.base_unit;
    let qtyBase;
    try {
      qtyBase = convertToBaseUnit(medicine_id, unitToUse, qtyNumber);
    } catch (convErr) {
      return res.status(400).json({ success: false, message: convErr.message || 'Satuan obat tidak valid.' });
    }
    if (!Number.isFinite(qtyBase) || !Number.isInteger(qtyBase) || qtyBase <= 0) {
      return res.status(400).json({
        success: false,
        message: `Hasil konversi stok batch (${qtyBase} ${med.base_unit}) harus berupa bilangan bulat positif.`
      });
    }

    const saveBatchTx = db.transaction(() => {
      const nowIso = new Date().toISOString();
      const existingBatch = db.prepare(`
        SELECT id, stock_qty, rack_location, distributor 
        FROM medicine_batches 
        WHERE medicine_id = ? AND LOWER(TRIM(batch_number)) = LOWER(?) AND expired_date = ?
      `).get(medicine_id, cleanBatchNo, expired_date);

      let batchId;
      let isMerged = false;

      if (existingBatch) {
        batchId = existingBatch.id;
        isMerged = true;
        db.prepare(`
          UPDATE medicine_batches 
          SET stock_qty = stock_qty + ?,
              rack_location = COALESCE(?, rack_location),
              distributor = COALESCE(?, distributor)
          WHERE id = ?
        `).run(qtyBase, rack_location || null, distributor || null, existingBatch.id);
      } else {
        const insertBatchStmt = db.prepare(`
          INSERT INTO medicine_batches (medicine_id, batch_number, expired_date, stock_qty, rack_location, distributor, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(medicine_id, cleanBatchNo, expired_date, qtyBase, rack_location || med.rack_location, distributor || 'Supplier Utama', nowIso);
        batchId = insertBatchStmt.lastInsertRowid;
      }

      // Update medicine total stock
      db.prepare('UPDATE medicines SET total_stock = total_stock + ? WHERE id = ?').run(qtyBase, medicine_id);

      return { batchId, isMerged };
    });

    const result = saveBatchTx();

    const io = req.app.get('io');
    if (io) {
      io.emit('stock:updated');
    }

    res.status(result.isMerged ? 200 : 201).json({
      success: true,
      message: result.isMerged
        ? `Stok batch ${cleanBatchNo} berhasil diperbarui (ditambah ${quantity_input} ${unitToUse} = ${qtyBase} ${med.base_unit}).`
        : `Batch ${cleanBatchNo} baru berhasil ditambahkan (${quantity_input} ${unitToUse} = ${qtyBase} ${med.base_unit}).`,
      batchId: result.batchId,
      isMerged: result.isMerged
    });
  } catch (error) {
    console.error('addBatch error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat menyimpan batch obat.' });
  }
}

module.exports = {
  getBatches,
  getExpiringBatches,
  addBatch
};
