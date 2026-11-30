const db = require('../config/database');
const { formatMultiUnitBreakdownFromUnits } = require('../services/fefoService');

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function computeDaysUntilExpiryWIB(expiredDateStr, todayWib) {
  if (!expiredDateStr) return null;
  const dateOnly = String(expiredDateStr).slice(0, 10);
  const expMs = Date.parse(`${dateOnly}T00:00:00Z`);
  const todayMs = Date.parse(`${todayWib}T00:00:00Z`);
  if (isNaN(expMs) || isNaN(todayMs)) return null;
  return Math.round((expMs - todayMs) / MS_PER_DAY);
}

function buildDateFilter(dateColumn, period, targetDate, startDate, endDate) {
  // Use '+7 hours' to translate SQLite UTC timestamps to Indonesia Western Time (WIB)
  const wibCol = `DATE(${dateColumn}, '+7 hours')`;
  const wibMonth = `strftime('%Y-%m', ${dateColumn}, '+7 hours')`;

  if (startDate && endDate) {
    return {
      clause: `WHERE ${wibCol} BETWEEN DATE(?) AND DATE(?)`,
      params: [startDate, endDate]
    };
  }
  if (period === 'daily') {
    return {
      clause: `WHERE ${wibCol} = DATE(?)`,
      params: [targetDate]
    };
  }
  if (period === 'weekly') {
    return {
      clause: `WHERE ${wibCol} BETWEEN DATE(?, '-6 days') AND DATE(?)`,
      params: [targetDate, targetDate]
    };
  }
  if (period === 'monthly') {
    return {
      clause: `WHERE ${wibMonth} = strftime('%Y-%m', ?)`,
      params: [targetDate]
    };
  }
  if (period === 'all') {
    return {
      clause: ``,
      params: []
    };
  }
  return {
    clause: `WHERE ${wibCol} = DATE(?)`,
    params: [targetDate]
  };
}

function getRecapReport(req, res) {
  try {
    const { period = 'daily', date, startDate, endDate } = req.query;

    // Resolve date boundary in WIB (defaults to targetDate or current date in Asia/Jakarta)
    const todayWib = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
    const targetDate = date || todayWib;

    const rxFilter = buildDateFilter('p.created_at', period, targetDate, startDate, endDate);
    const whereClause = rxFilter.clause;
    const params = rxFilter.params;

    // 1. Prescription summary
    const rxSummary = db.prepare(`
      SELECT 
        COUNT(*) as total_prescriptions,
        SUM(CASE WHEN p.status = 'completed' THEN 1 ELSE 0 END) as completed_count,
        SUM(CASE WHEN p.status = 'preparing' THEN 1 ELSE 0 END) as preparing_count,
        SUM(CASE WHEN p.status = 'pending' THEN 1 ELSE 0 END) as pending_count,
        SUM(CASE WHEN p.status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_count,
        SUM(CASE WHEN p.is_cito = 1 THEN 1 ELSE 0 END) as cito_count,
        SUM(CASE WHEN p.prescription_type = 'otc' THEN 1 ELSE 0 END) as otc_count
      FROM prescriptions p
      ${whereClause}
    `).get(...params);

    // 2. Prescription details with patient and doctor info (pre-aggregated items eliminate correlated subqueries)
    const isAdminLogistics = req.user?.role === 'admin';
    const rawPrescriptions = db.prepare(`
      SELECT 
        p.id,
        p.prescription_code,
        p.prescription_type,
        p.status,
        ${isAdminLogistics ? 'NULL as notes' : 'p.notes'},
        p.created_at,
        pat.name as patient_name,
        pat.medical_record_number,
        u.name as doctor_name,
        u.role as doctor_role,
        COALESCE(agg.item_count, 0) as item_count,
        agg.medicines_summary
      FROM prescriptions p
      LEFT JOIN patients pat ON p.patient_id = pat.id
      LEFT JOIN users u ON p.doctor_id = u.id
      LEFT JOIN (
        SELECT
          pi.prescription_id,
          COUNT(*) as item_count,
          GROUP_CONCAT(m.name || ' (' || pi.quantity_input || ' ' || pi.unit_selected || ')', ', ') as medicines_summary
        FROM prescription_items pi
        JOIN medicines m ON pi.medicine_id = m.id
        GROUP BY pi.prescription_id
      ) agg ON agg.prescription_id = p.id
      ${whereClause}
      ORDER BY p.created_at DESC
      LIMIT 500
    `).all(...params);
    const prescriptions = rawPrescriptions;

    // 3. Top dispensed / prescribed medicines in the period (excludes cancelled prescriptions!)
    const itemFilter = buildDateFilter('p.created_at', period, targetDate, startDate, endDate);
    const topMedWhere = itemFilter.clause
      ? `${itemFilter.clause} AND p.status != 'cancelled'`
      : `WHERE p.status != 'cancelled'`;
    const topMedicines = db.prepare(`
      SELECT 
        m.id,
        m.code as medicine_code,
        m.name as medicine_name,
        m.category,
        m.base_unit,
        COUNT(pi.id) as prescription_frequency,
        COALESCE(SUM(pi.quantity_base_unit), 0) as total_quantity_base
      FROM prescription_items pi
      JOIN prescriptions p ON pi.prescription_id = p.id
      JOIN medicines m ON pi.medicine_id = m.id
      ${topMedWhere}
      GROUP BY m.id
      ORDER BY total_quantity_base DESC
      LIMIT 10
    `).all(...itemFilter.params);

    // 4. Daily trends inside the selected range (grouped by WIB date)
    const dailyTrends = db.prepare(`
      SELECT 
        DATE(p.created_at, '+7 hours') as date,
        COUNT(*) as total,
        SUM(CASE WHEN p.status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN p.status = 'preparing' THEN 1 ELSE 0 END) as preparing,
        SUM(CASE WHEN p.status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN p.status = 'cancelled' THEN 1 ELSE 0 END) as cancelled
      FROM prescriptions p
      ${whereClause}
      GROUP BY DATE(p.created_at, '+7 hours')
      ORDER BY date ASC
    `).all(...params);

    const titledDoctors = db.prepare(`
      SELECT id, name, sip_number FROM users
      WHERE role = 'dokter' AND is_active = 1
        AND (LOWER(name) LIKE 'dr.%' OR LOWER(name) LIKE 'drg.%')
      ORDER BY id ASC
    `).all();
    const doctorSignatories =
      titledDoctors.length > 0
        ? titledDoctors
        : db.prepare(`
            SELECT id, name, sip_number FROM users
            WHERE role = 'dokter' AND is_active = 1
            ORDER BY id ASC LIMIT 2
          `).all();
    const doctorSignatory = doctorSignatories[0] || null;

    const pharmacistSignatory = db.prepare(`
      SELECT name, sip_number FROM users
      WHERE role = 'apoteker' AND is_active = 1
      ORDER BY id ASC LIMIT 1
    `).get();

    const totalRx = rxSummary?.total_prescriptions || 0;
    const completedRx = rxSummary?.completed_count || 0;
    const completionRate = totalRx > 0 ? Math.round((completedRx / totalRx) * 100) : 0;

    res.json({
      success: true,
      data: {
        period,
        targetDate,
        dateRange: {
          startDate: startDate || (period === 'weekly' ? `${targetDate} (7 hari)` : targetDate),
          endDate: endDate || targetDate
        },
        signatories: {
          doctor: doctorSignatory || null,
          doctors: doctorSignatories,
          pharmacist: pharmacistSignatory || null
        },
        metrics: {
          totalPrescriptions: totalRx,
          completedPrescriptions: completedRx,
          preparingPrescriptions: rxSummary?.preparing_count || 0,
          pendingPrescriptions: rxSummary?.pending_count || 0,
          cancelledPrescriptions: rxSummary?.cancelled_count || 0,
          citoPrescriptions: rxSummary?.cito_count || 0,
          otcPrescriptions: rxSummary?.otc_count || 0,
          completionRate,
          totalAdjustments: 0,
          totalAdjustedUnits: 0,
          returCount: 0,
          damagedCount: 0,
          expiredCount: 0
        },
        topMedicines,
        dailyTrends,
        prescriptions,
        truncated: totalRx > prescriptions.length
      }
    });
  } catch (error) {
    console.error('getRecapReport error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memuat rekap laporan.' });
  }
}

/**
 * Logistics & Inventory Recap Report (Strictly Admin Logistik — zero patient PHI)
 */
function getLogisticsReport(req, res) {
  try {
    const { period = 'daily', date, startDate, endDate } = req.query;

    const todayWib = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
    const targetDate = date || todayWib;

    // 1. Pre-load all multi-unit ratios in one query
    const allUnits = db.prepare(`
      SELECT medicine_id, unit_name, conversion_ratio, is_base_unit
      FROM medicine_units
      ORDER BY medicine_id, conversion_ratio DESC
    `).all();
    const unitsMap = new Map();
    for (const u of allUnits) {
      if (!unitsMap.has(u.medicine_id)) unitsMap.set(u.medicine_id, []);
      unitsMap.get(u.medicine_id).push(u);
    }

    // 2. Inventory snapshot + outgoing FEFO movement in selected period (zero patient PHI)
    const dispenseFilter = buildDateFilter('pib.created_at', period, targetDate, startDate, endDate);
    const medRows = db.prepare(`
      SELECT
        v.medicine_id AS id,
        v.code,
        v.name,
        v.category,
        v.base_unit,
        v.min_stock_alert,
        v.rack_location,
        v.sellable_stock,
        v.expired_stock,
        v.physical_stock,
        COALESCE(out_agg.dispensed_in_period, 0) AS dispensed_in_period,
        COALESCE(out_agg.dispensed_transactions, 0) AS dispensed_transactions
      FROM v_medicine_sellable_stock v
      LEFT JOIN (
        SELECT
          pi.medicine_id,
          COALESCE(SUM(pib.dispensed_qty), 0) AS dispensed_in_period,
          COUNT(pib.id) AS dispensed_transactions
        FROM prescription_item_batches pib
        JOIN prescription_items pi ON pi.id = pib.prescription_item_id
        ${dispenseFilter.clause}
        GROUP BY pi.medicine_id
      ) out_agg ON out_agg.medicine_id = v.medicine_id
      ORDER BY dispensed_in_period DESC, v.name ASC
    `).all(...dispenseFilter.params);

    let totalSellableUnits = 0;
    let expiredStockUnits = 0;
    let outOfStockCount = 0;
    let criticalStockCount = 0;
    let lowStockCount = 0;
    let dispensedUnitsTotal = 0;
    let dispensedEventsCount = 0;

    const inventoryMovement = medRows.map((m) => {
      const units = unitsMap.get(m.id) || [];
      const minAlert = Number(m.min_stock_alert) || 10;
      const sellable = Number(m.sellable_stock) || 0;
      const expired = Number(m.expired_stock) || 0;
      const dispensed = Number(m.dispensed_in_period) || 0;
      const dispensedTx = Number(m.dispensed_transactions) || 0;

      totalSellableUnits += sellable;
      expiredStockUnits += expired;
      dispensedUnitsTotal += dispensed;
      dispensedEventsCount += dispensedTx;

      let stockStatus = 'Aman';
      if (sellable === 0) {
        stockStatus = 'Habis';
        outOfStockCount++;
      } else if (sellable <= minAlert) {
        stockStatus = 'Kritis';
        criticalStockCount++;
      } else if (sellable <= minAlert * 2) {
        stockStatus = 'Menipis';
        lowStockCount++;
      }

      const targetSafeStock = Math.max(minAlert * 3, 20);
      const recommendedOrderQty = stockStatus === 'Aman' ? 0 : Math.max(targetSafeStock - sellable, minAlert);

      return {
        ...m,
        min_stock_alert: minAlert,
        sellable_stock: sellable,
        expired_stock: expired,
        dispensed_in_period: dispensed,
        dispensed_transactions: dispensedTx,
        stockStatus,
        recommendedOrderQty,
        breakdownText: formatMultiUnitBreakdownFromUnits(units, m.base_unit, sellable)
      };
    });

    const severityOrder = { Habis: 0, Kritis: 1, Menipis: 2 };
    const reorderList = inventoryMovement
      .filter((m) => m.stockStatus !== 'Aman')
      .sort((a, b) => {
        const diff = (severityOrder[a.stockStatus] ?? 9) - (severityOrder[b.stockStatus] ?? 9);
        if (diff !== 0) return diff;
        return a.sellable_stock - b.sellable_stock || a.name.localeCompare(b.name);
      });

    // 3. Incoming Restock Batches received in selected period
    const batchFilter = buildDateFilter('b.created_at', period, targetDate, startDate, endDate);
    const receivedBatches = db.prepare(`
      SELECT
        b.id,
        b.medicine_id,
        b.batch_number,
        b.expired_date,
        b.stock_qty AS current_qty,
        b.stock_qty + COALESCE(d.total_dispensed, 0) AS received_qty,
        b.rack_location,
        b.distributor,
        b.created_at,
        m.code AS medicine_code,
        m.name AS medicine_name,
        m.base_unit
      FROM medicine_batches b
      JOIN medicines m ON m.id = b.medicine_id
      LEFT JOIN (
        SELECT batch_id, SUM(dispensed_qty) AS total_dispensed
        FROM prescription_item_batches
        GROUP BY batch_id
      ) d ON d.batch_id = b.id
      ${batchFilter.clause}
      ORDER BY b.created_at DESC, b.id DESC
      LIMIT 500
    `).all(...batchFilter.params);

    const receivedUnitsTotal = receivedBatches.reduce((sum, b) => sum + (Number(b.received_qty) || 0), 0);

    // 4. Expiry & Quarantine Audit (FEFO): all active/quarantined batches with stock > 0 expiring <= 60 days or already expired
    const rawExpiryRows = db.prepare(`
      SELECT
        b.id,
        b.medicine_id,
        b.batch_number,
        b.expired_date,
        b.stock_qty,
        b.rack_location,
        b.distributor,
        m.code AS medicine_code,
        m.name AS medicine_name,
        m.base_unit
      FROM medicine_batches b
      JOIN medicines m ON m.id = b.medicine_id
      WHERE b.stock_qty > 0
        AND date(b.expired_date) <= date('now', '+7 hours', '+60 days')
      ORDER BY date(b.expired_date) ASC, b.id ASC
    `).all();

    let expiredBatchCount = 0;
    let nearExpiryBatchCount = 0;

    const expiryAudit = rawExpiryRows.map((row) => {
      const daysUntilExpiry = computeDaysUntilExpiryWIB(row.expired_date, todayWib);
      const isExpired = daysUntilExpiry !== null && daysUntilExpiry < 0;
      let expiryStatus = 'Waspada';
      if (isExpired) {
        expiryStatus = 'Kedaluwarsa';
        expiredBatchCount++;
      } else {
        nearExpiryBatchCount++;
        if (daysUntilExpiry !== null && daysUntilExpiry <= 30) {
          expiryStatus = 'Kritis';
        }
      }
      return {
        ...row,
        daysUntilExpiry,
        isExpired,
        expiryStatus
      };
    });

    // 5. Signatories tailored for Logistics Report (Admin Logistik + Apoteker Verifier)
    const adminSignatory =
      (req.user?.id
        ? db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(req.user.id)
        : null) ||
      db.prepare("SELECT id, name, email FROM users WHERE role = 'admin' AND is_active = 1 ORDER BY id ASC LIMIT 1").get();

    const pharmacistSignatory = db.prepare(`
      SELECT name, sip_number FROM users
      WHERE role = 'apoteker' AND is_active = 1
      ORDER BY id ASC LIMIT 1
    `).get();

    res.json({
      success: true,
      data: {
        period,
        targetDate,
        dateRange: {
          startDate: startDate || (period === 'weekly' ? `${targetDate} (7 hari)` : targetDate),
          endDate: endDate || targetDate
        },
        signatories: {
          admin: adminSignatory || null,
          pharmacist: pharmacistSignatory || null
        },
        metrics: {
          totalMedicines: inventoryMovement.length,
          totalSellableUnits,
          outOfStockCount,
          criticalStockCount,
          lowStockCount,
          reorderNeededCount: outOfStockCount + criticalStockCount + lowStockCount,
          nearExpiryBatchCount,
          expiredBatchCount,
          expiredStockUnits,
          receivedBatchCount: receivedBatches.length,
          receivedUnitsTotal,
          dispensedUnitsTotal,
          dispensedEventsCount
        },
        reorderList,
        receivedBatches,
        expiryAudit,
        inventoryMovement
      }
    });
  } catch (error) {
    console.error('getLogisticsReport error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memuat laporan logistik.' });
  }
}

module.exports = {
  getRecapReport,
  getLogisticsReport
};
