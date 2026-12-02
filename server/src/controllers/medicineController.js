const db = require('../config/database');
const { formatMultiUnitBreakdownFromUnits } = require('../services/fefoService');
const {
  CLINIC,
  getTodayWib,
  addDaysYmd,
  computeDaysUntilExpiryWIB,
  classifyStockStatus
} = require('../utils/clinicHelpers');

const ALLOWED_CATEGORIES = ['padat', 'cair', 'salep', 'injeksi'];
const MAX_UNIT_PRICE_IDR = 1_000_000_000;

function parsePriceField(rawValue, label, fallback = 0) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return { ok: true, value: fallback };
  }
  const num = Number(rawValue);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0 || num > MAX_UNIT_PRICE_IDR) {
    return {
      ok: false,
      message: `${label} harus berupa bilangan bulat Rupiah antara 0 hingga Rp 1.000.000.000.`
    };
  }
  return { ok: true, value: num };
}

// Precompiled statements compiled ONCE at module load
const stmtUnitsByMed = db.prepare(`
  SELECT medicine_id, unit_name, conversion_ratio, is_base_unit
  FROM medicine_units
  ORDER BY medicine_id, conversion_ratio DESC
`);

const stmtNearestBatches = db.prepare(`
  WITH RankedBatches AS (
    SELECT medicine_id, batch_number, expired_date, stock_qty,
           ROW_NUMBER() OVER (PARTITION BY medicine_id ORDER BY expired_date ASC, id ASC) AS rn
    FROM medicine_batches
    WHERE stock_qty > 0 AND expired_date >= ?
  )
  SELECT medicine_id, batch_number, expired_date, stock_qty
  FROM RankedBatches
  WHERE rn = 1
`);

const stmtKpiSummary = db.prepare(`
  SELECT
    COUNT(*) AS totalMedicines,
    COALESCE(SUM(CASE WHEN sellable_stock = 0 OR sellable_stock <= min_stock_alert THEN 1 ELSE 0 END), 0) AS criticalStock,
    COALESCE(SUM(CASE WHEN sellable_stock > min_stock_alert AND sellable_stock <= min_stock_alert * 2 THEN 1 ELSE 0 END), 0) AS lowStock,
    COALESCE(SUM(CASE WHEN sellable_stock > min_stock_alert * 2 THEN 1 ELSE 0 END), 0) AS safeStock
  FROM v_medicine_sellable_stock
`);

const stmtCriticalBatchCount = db.prepare(`
  SELECT COUNT(*) AS count
  FROM medicine_batches
  WHERE stock_qty > 0 AND expired_date >= ? AND expired_date <= ?
`);

const stmtInsertExtraUnit = db.prepare(`
  INSERT INTO medicine_units (medicine_id, unit_name, conversion_ratio, is_base_unit)
  VALUES (?, ?, ?, 0)
`);

function insertExtraUnits(medId, baseUnit, units) {
  if (!Array.isArray(units)) return;
  const baseLower = String(baseUnit || '').trim().toLowerCase();
  for (const u of units) {
    const ratio = Number(u.conversion_ratio);
    const name = typeof u.unit_name === 'string' ? u.unit_name.trim() : '';
    if (name && name.toLowerCase() !== baseLower && Number.isInteger(ratio) && ratio > 1) {
      stmtInsertExtraUnit.run(medId, name, ratio);
    }
  }
}

function getMedicinePriceColumns(role, alias = '') {
  const prefix = alias ? `${alias}.` : '';
  if (role === 'admin') return `${prefix}buy_price, ${prefix}sell_price,`;
  if (role === 'apoteker') return `${prefix}sell_price,`;
  return '';
}

function getMedicines(req, res) {
  try {
    const { category, search, status } = req.query;
    const priceColumns = getMedicinePriceColumns(req.user?.role, 'v');
    let query = `
      SELECT
        v.medicine_id AS id,
        v.code,
        v.name,
        v.category,
        v.base_unit,
        v.min_stock_alert,
        v.rack_location,
        v.contraindications,
        v.bpom_nie,
        v.barcode,
        ${priceColumns}
        v.sellable_stock AS total_stock,
        v.sellable_stock,
        v.expired_stock,
        v.physical_stock
      FROM v_medicine_sellable_stock v
      WHERE 1=1
    `;
    const params = [];

    if (typeof category === 'string' && category && category !== 'all' && category !== 'Semua') {
      query += ` AND v.category = ?`;
      params.push(category.toLowerCase().trim());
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

    const todayWib = getTodayWib();
    const unitsMap = new Map();
    for (const u of stmtUnitsByMed.all()) {
      if (!unitsMap.has(u.medicine_id)) unitsMap.set(u.medicine_id, []);
      unitsMap.get(u.medicine_id).push(u);
    }

    const batchesMap = new Map();
    for (const b of stmtNearestBatches.all(todayWib)) {
      batchesMap.set(b.medicine_id, b);
    }

    const enriched = medicines.map((med) => {
      const units = unitsMap.get(med.id) || [];
      const nearestBatch = batchesMap.get(med.id) || null;
      const stockStatus = classifyStockStatus(med.total_stock, med.min_stock_alert);
      const isExpiringSoon = nearestBatch
        ? computeDaysUntilExpiryWIB(nearestBatch.expired_date, todayWib) <= CLINIC.nearExpiryDays
        : false;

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
      return res.json({
        success: true,
        data: enriched.filter((m) => m.stockStatus.toLowerCase() === status.toLowerCase())
      });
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
    const priceColumns = getMedicinePriceColumns(req.user?.role);
    const medicine = db.prepare(`
      SELECT medicine_id AS id, code, name, category, base_unit, min_stock_alert,
             rack_location, contraindications, bpom_nie, barcode,
             ${priceColumns}
             sellable_stock AS total_stock, sellable_stock, expired_stock, physical_stock
      FROM v_medicine_sellable_stock
      WHERE medicine_id = ?
    `).get(id);
    if (!medicine) {
      return res.status(404).json({ success: false, message: 'Obat tidak ditemukan' });
    }

    const units = db.prepare('SELECT id, medicine_id, unit_name, conversion_ratio, is_base_unit FROM medicine_units WHERE medicine_id = ? ORDER BY conversion_ratio DESC').all(id);
    const batches = db.prepare('SELECT id, medicine_id, batch_number, expired_date, stock_qty, rack_location, distributor, created_at FROM medicine_batches WHERE medicine_id = ? ORDER BY expired_date ASC').all(id);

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
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memuat detail obat.' });
  }
}

function createMedicine(req, res) {
  try {
    const {
      code,
      name,
      category,
      base_unit,
      min_stock_alert,
      rack_location,
      contraindications,
      bpom_nie,
      barcode,
      buy_price,
      sell_price,
      units
    } = req.body;

    if (!code || !name || !base_unit || !code.trim() || !name.trim() || !base_unit.trim()) {
      return res.status(400).json({ success: false, message: 'Kode, nama, dan satuan dasar (base unit) wajib diisi' });
    }

    const parsedBuy = parsePriceField(buy_price, 'Harga beli', 0);
    if (!parsedBuy.ok) return res.status(400).json({ success: false, message: parsedBuy.message });

    const parsedSell = parsePriceField(sell_price, 'Harga jual', 0);
    if (!parsedSell.ok) return res.status(400).json({ success: false, message: parsedSell.message });

    const trimmedCode = code.trim().toUpperCase();
    const trimmedName = name.trim();
    const trimmedBaseUnit = base_unit.trim();

    if (db.prepare('SELECT id FROM medicines WHERE code = ?').get(trimmedCode)) {
      return res.status(409).json({ success: false, message: `Kode obat '${trimmedCode}' sudah terdaftar dalam master obat klinik.` });
    }

    const resolvedCategory = (category || 'padat').toLowerCase().trim();
    if (!ALLOWED_CATEGORIES.includes(resolvedCategory)) {
      return res.status(400).json({
        success: false,
        message: `Kategori sediaan tidak valid ('${category}'). Pilih salah satu dari: ${ALLOWED_CATEGORIES.join(', ')}`
      });
    }

    const parsedMinAlert = min_stock_alert !== undefined ? Number(min_stock_alert) : CLINIC.defaultMinStock;
    const safeMinAlert = Number.isFinite(parsedMinAlert) && parsedMinAlert >= 0 ? Math.floor(parsedMinAlert) : CLINIC.defaultMinStock;

    const insertTx = db.transaction(() => {
      const info = db.prepare(`
        INSERT INTO medicines (code, name, category, base_unit, total_stock, min_stock_alert, rack_location, contraindications, bpom_nie, barcode, buy_price, sell_price)
        VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        trimmedCode,
        trimmedName,
        resolvedCategory,
        trimmedBaseUnit,
        safeMinAlert,
        (typeof rack_location === 'string' && rack_location.trim()) || CLINIC.defaultRack,
        typeof contraindications === 'string' && contraindications.trim() ? contraindications.trim() : null,
        typeof bpom_nie === 'string' && bpom_nie.trim() ? bpom_nie.trim() : null,
        typeof barcode === 'string' && barcode.trim() ? barcode.trim() : null,
        parsedBuy.value,
        parsedSell.value
      );

      const medId = info.lastInsertRowid;
      db.prepare('INSERT INTO medicine_units (medicine_id, unit_name, conversion_ratio, is_base_unit) VALUES (?, ?, 1, 1)').run(medId, trimmedBaseUnit);
      insertExtraUnits(medId, trimmedBaseUnit, units);
      return medId;
    });

    const newMedId = insertTx.immediate();
    res.status(201).json({ success: true, message: 'Master obat berhasil ditambahkan', medicineId: newMedId });
  } catch (error) {
    console.error('createMedicine error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat menambahkan obat.' });
  }
}

function getKpiStats(req, res) {
  try {
    const todayWib = getTodayWib();
    const summary = stmtKpiSummary.get();
    const criticalBatches = stmtCriticalBatchCount.get(
      todayWib,
      addDaysYmd(todayWib, CLINIC.nearExpiryDays)
    ).count;

    res.json({
      success: true,
      data: {
        totalMedicines: summary.totalMedicines || 0,
        safeStock: summary.safeStock || 0,
        lowStock: summary.lowStock || 0,
        criticalStock: summary.criticalStock || 0,
        criticalBatches
      }
    });
  } catch (error) {
    console.error('getKpiStats error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memuat statistik obat.' });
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
      buy_price,
      sell_price,
      units
    } = req.body;

    const existing = db.prepare(
      'SELECT id, category, base_unit, min_stock_alert, contraindications, bpom_nie, barcode, buy_price, sell_price FROM medicines WHERE id = ?'
    ).get(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Data obat tidak ditemukan.' });
    }

    const resolvedCategory = category ? category.toLowerCase().trim() : existing.category;
    if (!ALLOWED_CATEGORIES.includes(resolvedCategory)) {
      return res.status(400).json({
        success: false,
        message: `Kategori sediaan tidak valid ('${category}'). Pilih salah satu dari: ${ALLOWED_CATEGORIES.join(', ')}`
      });
    }

    const parsedBuy = parsePriceField(buy_price, 'Harga beli', existing.buy_price ?? 0);
    if (!parsedBuy.ok) return res.status(400).json({ success: false, message: parsedBuy.message });

    const parsedSell = parsePriceField(sell_price, 'Harga jual', existing.sell_price ?? 0);
    if (!parsedSell.ok) return res.status(400).json({ success: false, message: parsedSell.message });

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
          barcode = ?,
          buy_price = ?,
          sell_price = ?
        WHERE id = ?
      `).run(
        trimmedName,
        resolvedCategory,
        safeMinAlert,
        trimmedRack,
        contraindications !== undefined ? (typeof contraindications === 'string' && contraindications.trim() ? contraindications.trim() : null) : existing.contraindications,
        bpom_nie !== undefined ? (typeof bpom_nie === 'string' && bpom_nie.trim() ? bpom_nie.trim() : null) : existing.bpom_nie,
        barcode !== undefined ? (typeof barcode === 'string' && barcode.trim() ? barcode.trim() : null) : existing.barcode,
        parsedBuy.value,
        parsedSell.value,
        id
      );

      if (Array.isArray(units)) {
        db.prepare('DELETE FROM medicine_units WHERE medicine_id = ? AND is_base_unit = 0').run(id);
        insertExtraUnits(id, existing.base_unit, units);
      }
    });

    updateTx.immediate();

    const io = req.app.get('io');
    if (io && typeof io.emit === 'function') {
      io.emit('stock:updated');
    }

    const updated = db.prepare(
      'SELECT id, code, name, category, base_unit, total_stock, min_stock_alert, rack_location, contraindications, bpom_nie, barcode, buy_price, sell_price FROM medicines WHERE id = ?'
    ).get(id);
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
