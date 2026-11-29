const db = require('../config/database');
const { formatMultiUnitBreakdownFromUnits } = require('../services/fefoService');

// Precompiled statements compiled ONCE at module load
const stmtUnitsByMed = db.prepare(`
  SELECT medicine_id, unit_name, conversion_ratio, is_base_unit 
  FROM medicine_units 
  ORDER BY medicine_id, conversion_ratio DESC
`);

const stmtNearestBatches = db.prepare(`
  WITH RankedBatches AS (
    SELECT medicine_id, batch_number, expired_date, stock_qty,
           ROW_NUMBER() OVER (PARTITION BY medicine_id ORDER BY date(expired_date) ASC, id ASC) as rn
    FROM medicine_batches
    WHERE stock_qty > 0 AND date(expired_date) >= date('now', '+7 hours')
  )
  SELECT medicine_id, batch_number, expired_date, stock_qty
  FROM RankedBatches
  WHERE rn = 1
`);

function getMedicines(req, res) {
  try {
    const { category, search, status } = req.query;
    let query = `
      SELECT 
        v.medicine_id as id,
        v.code,
        v.name,
        v.category,
        v.base_unit,
        v.min_stock_alert,
        v.rack_location,
        v.contraindications,
        v.bpom_nie,
        v.barcode,
        v.sellable_stock as total_stock,
        v.sellable_stock,
        v.expired_stock,
        v.physical_stock
      FROM v_medicine_sellable_stock v
      WHERE 1=1
    `;
    const params = [];

    if (typeof category === 'string' && category && category !== 'all' && category !== 'Semua') {
      query += ` AND LOWER(v.category) = LOWER(?)`;
      params.push(category);
    }

    if (typeof search === 'string' && search.trim()) {
      query += ` AND (LOWER(v.name) LIKE ? OR LOWER(v.code) LIKE ? OR LOWER(COALESCE(v.bpom_nie, '')) LIKE ? OR LOWER(COALESCE(v.barcode, '')) LIKE ?)`;
      const term = `%${search.toLowerCase()}%`;
      params.push(term, term, term, term);
    }

    query += ` ORDER BY v.name ASC`;

    const medicines = db.prepare(query).all(...params);

    if (medicines.length === 0) {
      return res.json({ success: true, data: [] });
    }

    // 1. Batch load all units in ONE query and group into Map
    const allUnits = stmtUnitsByMed.all();
    const unitsMap = new Map();
    for (const u of allUnits) {
      if (!unitsMap.has(u.medicine_id)) unitsMap.set(u.medicine_id, []);
      unitsMap.get(u.medicine_id).push(u);
    }

    // 2. Batch load nearest expiring batch in ONE query using SQLite Window Function
    const allNearestBatches = stmtNearestBatches.all();
    const batchesMap = new Map();
    for (const b of allNearestBatches) {
      batchesMap.set(b.medicine_id, b);
    }

    const now = Date.now();
    const msInDay = 1000 * 60 * 60 * 24;

    const enriched = medicines.map(med => {
      const units = unitsMap.get(med.id) || [];
      const nearestBatch = batchesMap.get(med.id) || null;

      // Calculate stock status
      let stockStatus = 'Aman';
      if (med.total_stock === 0) {
        stockStatus = 'Habis';
      } else if (med.total_stock <= med.min_stock_alert) {
        stockStatus = 'Kritis';
      } else if (med.total_stock <= med.min_stock_alert * 2) {
        stockStatus = 'Menipis';
      }

      // Check if nearest batch is expiring within 60 days
      const isExpiringSoon = nearestBatch ? (() => {
        const diffTime = new Date(nearestBatch.expired_date).getTime() - now;
        return Math.ceil(diffTime / msInDay) <= 60;
      })() : false;

      return {
        ...med,
        units,
        breakdownText: formatMultiUnitBreakdownFromUnits(units, med.base_unit, med.total_stock),
        stockStatus,
        isExpiringSoon,
        nearestBatch
      };
    });

    if (typeof status === 'string' && status) {
      const filtered = enriched.filter(m => m.stockStatus.toLowerCase() === status.toLowerCase());
      return res.json({ success: true, data: filtered });
    }

    res.json({ success: true, data: enriched });
  } catch (error) {
    console.error('getMedicines error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memuat katalog obat.' });
  }
}

function getMedicineById(req, res) {
  try {
    const { id } = req.params;
    const medicine = db.prepare(`
      SELECT medicine_id as id, code, name, category, base_unit, min_stock_alert,
             rack_location, contraindications, bpom_nie, barcode,
             sellable_stock as total_stock, sellable_stock, expired_stock, physical_stock
      FROM v_medicine_sellable_stock
      WHERE medicine_id = ?
    `).get(id);
    if (!medicine) {
      return res.status(404).json({ success: false, message: 'Obat tidak ditemukan' });
    }

    const units = db.prepare('SELECT * FROM medicine_units WHERE medicine_id = ? ORDER BY conversion_ratio DESC').all(id);
    const batches = db.prepare('SELECT * FROM medicine_batches WHERE medicine_id = ? ORDER BY expired_date ASC').all(id);

    res.json({
      success: true,
      data: {
        ...medicine,
        units,
        batches,
        breakdownText: formatMultiUnitBreakdownFromUnits(units, medicine.base_unit, medicine.total_stock)
      }
    });
  } catch (error) {
    console.error('getMedicineById error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
}

function createMedicine(req, res) {
  try {
    const { code, name, category, base_unit, min_stock_alert, rack_location, contraindications, bpom_nie, barcode, units } = req.body;

    if (!code || !name || !base_unit || !code.trim() || !name.trim() || !base_unit.trim()) {
      return res.status(400).json({ success: false, message: 'Kode, nama, dan satuan dasar (base unit) wajib diisi' });
    }

    const trimmedCode = code.trim().toUpperCase();
    const trimmedName = name.trim();
    const trimmedBaseUnit = base_unit.trim();

    const existing = db.prepare('SELECT id FROM medicines WHERE code = ?').get(trimmedCode);
    if (existing) {
      return res.status(409).json({ success: false, message: `Kode obat '${trimmedCode}' sudah terdaftar dalam master obat klinik.` });
    }

    const ALLOWED_CATEGORIES = ['padat', 'cair', 'salep', 'injeksi'];
    const resolvedCategory = (category || 'padat').toLowerCase().trim();
    if (!ALLOWED_CATEGORIES.includes(resolvedCategory)) {
      return res.status(400).json({
        success: false,
        message: `Kategori sediaan tidak valid ('${category}'). Pilih salah satu dari: ${ALLOWED_CATEGORIES.join(', ')}`
      });
    }

    const parsedMinAlert = min_stock_alert !== undefined ? Number(min_stock_alert) : 10;
    const safeMinAlert = Number.isFinite(parsedMinAlert) && parsedMinAlert >= 0 ? Math.floor(parsedMinAlert) : 10;

    const insertTx = db.transaction(() => {
      const info = db.prepare(`
        INSERT INTO medicines (code, name, category, base_unit, total_stock, min_stock_alert, rack_location, contraindications, bpom_nie, barcode)
        VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
      `).run(
        trimmedCode,
        trimmedName,
        resolvedCategory,
        trimmedBaseUnit,
        safeMinAlert,
        (typeof rack_location === 'string' && rack_location.trim()) || 'Rak Umum',
        typeof contraindications === 'string' && contraindications.trim() ? contraindications.trim() : null,
        typeof bpom_nie === 'string' && bpom_nie.trim() ? bpom_nie.trim() : null,
        typeof barcode === 'string' && barcode.trim() ? barcode.trim() : null
      );

      const medId = info.lastInsertRowid;

      // Always insert base unit
      db.prepare(`
        INSERT INTO medicine_units (medicine_id, unit_name, conversion_ratio, is_base_unit)
        VALUES (?, ?, 1, 1)
      `).run(medId, trimmedBaseUnit);

      // Insert extra units (strict positive integer ratio)
      if (units && Array.isArray(units)) {
        const insertUnit = db.prepare(`
          INSERT INTO medicine_units (medicine_id, unit_name, conversion_ratio, is_base_unit)
          VALUES (?, ?, ?, 0)
        `);
        for (const u of units) {
          const ratio = Number(u.conversion_ratio);
          if (
            typeof u.unit_name === 'string' &&
            u.unit_name.trim() &&
            u.unit_name.trim().toLowerCase() !== trimmedBaseUnit.toLowerCase() &&
            Number.isFinite(ratio) &&
            Number.isInteger(ratio) &&
            ratio > 1
          ) {
            insertUnit.run(medId, u.unit_name.trim(), ratio);
          }
        }
      }

      return medId;
    });

    const newMedId = insertTx();
    res.status(201).json({ success: true, message: 'Master obat berhasil ditambahkan', medicineId: newMedId });
  } catch (error) {
    console.error('createMedicine error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat menambahkan obat.' });
  }
}

function getKpiStats(req, res) {
  try {
    const allMeds = db.prepare('SELECT medicine_id as id, sellable_stock as total_stock, min_stock_alert FROM v_medicine_sellable_stock').all();
    const totalMedicines = allMeds.length;

    let safeStock = 0;
    let lowStock = 0;
    let criticalStock = 0;

    for (const m of allMeds) {
      if (m.total_stock === 0 || m.total_stock <= m.min_stock_alert) {
        criticalStock++;
      } else if (m.total_stock <= m.min_stock_alert * 2) {
        lowStock++;
      } else {
        safeStock++;
      }
    }

    // Critical near-expiry active batches (0 to 60 days ahead)
    const criticalBatches = db.prepare(`
      SELECT COUNT(*) as count 
      FROM medicine_batches 
      WHERE stock_qty > 0
        AND date(expired_date) >= date('now', '+7 hours')
        AND date(expired_date) <= date('now', '+7 hours', '+60 days')
    `).get().count;

    res.json({
      success: true,
      data: {
        totalMedicines,
        safeStock,
        lowStock,
        criticalStock,
        criticalBatches
      }
    });
  } catch (error) {
    console.error('getKpiStats error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
}

function updateMedicine(req, res) {
  try {
    const { id } = req.params;
    const {
      name,
      category,
      min_stock_alert,
      rack_location,
      contraindications,
      bpom_nie,
      barcode,
      units
    } = req.body;

    const existing = db.prepare('SELECT * FROM medicines WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Data obat tidak ditemukan.' });
    }

    const ALLOWED_CATEGORIES = ['padat', 'cair', 'salep', 'injeksi'];
    const resolvedCategory = category ? category.toLowerCase().trim() : existing.category;
    if (!ALLOWED_CATEGORIES.includes(resolvedCategory)) {
      return res.status(400).json({
        success: false,
        message: `Kategori sediaan tidak valid ('${category}'). Pilih salah satu dari: ${ALLOWED_CATEGORIES.join(', ')}`
      });
    }

    const trimmedName = typeof name === 'string' && name.trim() ? name.trim() : null;
    const trimmedRack = typeof rack_location === 'string' && rack_location.trim() ? rack_location.trim() : null;
    const parsedMinAlert = min_stock_alert !== undefined ? Number(min_stock_alert) : existing.min_stock_alert;
    const safeMinAlert = Number.isFinite(parsedMinAlert) && parsedMinAlert >= 0
      ? Math.floor(parsedMinAlert)
      : existing.min_stock_alert;

    const updateTx = db.transaction(() => {
      db.prepare(`
        UPDATE medicines SET
          name = COALESCE(?, name),
          category = ?,
          min_stock_alert = ?,
          rack_location = COALESCE(?, rack_location),
          contraindications = ?,
          bpom_nie = ?,
          barcode = ?
        WHERE id = ?
      `).run(
        trimmedName,
        resolvedCategory,
        safeMinAlert,
        trimmedRack,
        contraindications !== undefined ? (typeof contraindications === 'string' && contraindications.trim() ? contraindications.trim() : null) : existing.contraindications,
        bpom_nie !== undefined ? (typeof bpom_nie === 'string' && bpom_nie.trim() ? bpom_nie.trim() : null) : existing.bpom_nie,
        barcode !== undefined ? (typeof barcode === 'string' && barcode.trim() ? barcode.trim() : null) : existing.barcode,
        id
      );

      if (units && Array.isArray(units)) {
        db.prepare('DELETE FROM medicine_units WHERE medicine_id = ? AND is_base_unit = 0').run(id);
        const insertUnit = db.prepare(`
          INSERT INTO medicine_units (medicine_id, unit_name, conversion_ratio, is_base_unit)
          VALUES (?, ?, ?, 0)
        `);
        for (const u of units) {
          const ratio = Number(u.conversion_ratio);
          if (
            typeof u.unit_name === 'string' &&
            u.unit_name.trim() &&
            u.unit_name.trim().toLowerCase() !== existing.base_unit.toLowerCase() &&
            Number.isFinite(ratio) &&
            Number.isInteger(ratio) &&
            ratio > 1
          ) {
            insertUnit.run(id, u.unit_name.trim(), ratio);
          }
        }
      }
    });

    updateTx();

    const updated = db.prepare('SELECT * FROM medicines WHERE id = ?').get(id);
    res.json({ success: true, message: 'Data master obat berhasil diperbarui.', data: updated });
  } catch (error) {
    console.error('updateMedicine error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memperbarui obat.' });
  }
}

module.exports = {
  getMedicines,
  getMedicineById,
  createMedicine,
  updateMedicine,
  getKpiStats
};
