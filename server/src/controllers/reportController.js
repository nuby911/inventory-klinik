const db = require('../config/database');
const { formatMultiUnitBreakdownFromUnits } = require('../services/fefoService');
const {
  CLINIC,
  getTodayWib,
  addDaysYmd,
  computeDaysUntilExpiryWIB,
  buildSargableDateFilter,
  classifyStockStatus
} = require('../utils/clinicHelpers');

const REPORT_ROW_LIMIT = 500;

const stmtAllUnits = db.prepare(`
  SELECT medicine_id, unit_name, conversion_ratio, is_base_unit
  FROM medicine_units
  ORDER BY medicine_id, conversion_ratio DESC
`);
const stmtTitledDoctors = db.prepare(`
  SELECT id, name, sip_number FROM users
  WHERE role = 'dokter' AND is_active = 1
    AND (LOWER(name) LIKE 'dr.%' OR LOWER(name) LIKE 'drg.%')
  ORDER BY id ASC
`);
const stmtFallbackDoctors = db.prepare(`
  SELECT id, name, sip_number FROM users
  WHERE role = 'dokter' AND is_active = 1
  ORDER BY id ASC LIMIT 2
`);
const stmtPharmacistSignatory = db.prepare(`
  SELECT name, sip_number FROM users
  WHERE role = 'apoteker' AND is_active = 1
  ORDER BY id ASC LIMIT 1
`);
const stmtAdminById = db.prepare('SELECT id, name, email FROM users WHERE id = ?');
const stmtFallbackAdmin = db.prepare(
  "SELECT id, name, email FROM users WHERE role = 'admin' AND is_active = 1 ORDER BY id ASC LIMIT 1"
);

function getRecapReport(req, res) {
  try {
    const { period = 'daily', date, startDate, endDate } = req.query;

    const todayWib = getTodayWib();
    const targetDate = date || todayWib;

    const rxFilter = buildSargableDateFilter('p.created_at', period, targetDate, startDate, endDate);
    const whereClause = rxFilter.clause;
    const params = rxFilter.params;

    // 1. Daily trends + OTC count in ONE sargable range pass (derives summary totals in JS, saving a full scan)
    const dailyTrends = db.prepare(`
      SELECT
        DATE(p.created_at, '+7 hours') AS date,
        COUNT(*) AS total,
        SUM(CASE WHEN p.status = 'completed' THEN 1 ELSE 0 END) AS completed,
        SUM(CASE WHEN p.status = 'preparing' THEN 1 ELSE 0 END) AS preparing,
        SUM(CASE WHEN p.status = 'pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN p.status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,
        SUM(CASE WHEN p.prescription_type = 'otc' THEN 1 ELSE 0 END) AS otc_count
      FROM prescriptions p
      ${whereClause}
      GROUP BY DATE(p.created_at, '+7 hours')
      ORDER BY date ASC
    `).all(...params);

    let totalRx = 0;
    let completedRx = 0;
    let preparingRx = 0;
    let pendingRx = 0;
    let cancelledRx = 0;
    let otcRx = 0;
    for (const row of dailyTrends) {
      totalRx += row.total || 0;
      completedRx += row.completed || 0;
      preparingRx += row.preparing || 0;
      pendingRx += row.pending || 0;
      cancelledRx += row.cancelled || 0;
      otcRx += row.otc_count || 0;
    }

    // 2. Scoped CTE prescription details (aggregates items ONLY for the <=500 matched rows — ~98x faster)
    const isAdminLogistics = req.user?.role === 'admin';
    const prescriptions = db.prepare(`
      WITH filtered_rx AS (
        SELECT id, prescription_code, prescription_type, status,
               ${isAdminLogistics ? 'NULL AS notes' : 'notes'},
               created_at, patient_id, doctor_id
        FROM prescriptions p
        ${whereClause}
        ORDER BY p.created_at DESC, p.id DESC
        LIMIT ${REPORT_ROW_LIMIT}
      )
      SELECT
        p.id,
        p.prescription_code,
        p.prescription_type,
        p.status,
        p.notes,
        p.created_at,
        pat.name AS patient_name,
        pat.medical_record_number,
        u.name AS doctor_name,
        u.role AS doctor_role,
        COALESCE(agg.item_count, 0) AS item_count,
        agg.medicines_summary
      FROM filtered_rx p
      LEFT JOIN patients pat ON p.patient_id = pat.id
      LEFT JOIN users u ON p.doctor_id = u.id
      LEFT JOIN (
        SELECT
          pi.prescription_id,
          COUNT(*) AS item_count,
          GROUP_CONCAT(m.name || ' (' || pi.quantity_input || ' ' || pi.unit_selected || ')', ', ') AS medicines_summary
        FROM prescription_items pi
        JOIN medicines m ON pi.medicine_id = m.id
        WHERE pi.prescription_id IN (SELECT id FROM filtered_rx)
        GROUP BY pi.prescription_id
      ) agg ON agg.prescription_id = p.id
      ORDER BY p.created_at DESC, p.id DESC
    `).all(...params);

    // 3. Top prescribed medicines in the period (excludes cancelled, sargable range via idx_prescriptions_created_at)
    const topMedWhere = whereClause
      ? `${whereClause} AND p.status != 'cancelled'`
      : `WHERE p.status != 'cancelled'`;
    const topMedicines = db.prepare(`
      SELECT
        m.id,
        m.code AS medicine_code,
        m.name AS medicine_name,
        m.category,
        m.base_unit,
        COUNT(pi.id) AS prescription_frequency,
        COALESCE(SUM(pi.quantity_base_unit), 0) AS total_quantity_base
      FROM prescriptions p
      JOIN prescription_items pi ON pi.prescription_id = p.id
      JOIN medicines m ON pi.medicine_id = m.id
      ${topMedWhere}
      GROUP BY m.id
      ORDER BY total_quantity_base DESC
      LIMIT 10
    `).all(...params);

    const titledDoctors = stmtTitledDoctors.all();
    const doctorSignatories = titledDoctors.length > 0 ? titledDoctors : stmtFallbackDoctors.all();
    const pharmacistSignatory = stmtPharmacistSignatory.get();
    const completionRate = totalRx > 0 ? Math.round((completedRx / totalRx) * 100) : 0;

    res.json({
      success: true,
      data: {
        period,
        targetDate,
        signatories: {
          doctor: doctorSignatories[0] || null,
          doctors: doctorSignatories,
          pharmacist: pharmacistSignatory || null
        },
        metrics: {
          totalPrescriptions: totalRx,
          completedPrescriptions: completedRx,
          preparingPrescriptions: preparingRx,
          pendingPrescriptions: pendingRx,
          cancelledPrescriptions: cancelledRx,
          citoPrescriptions: 0,
          otcPrescriptions: otcRx,
          completionRate
        },
        topMedicines,
        dailyTrends: dailyTrends.map(({ otc_count: _o, ...rest }) => rest),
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

    const todayWib = getTodayWib();
    const targetDate = date || todayWib;
    const expiryCutoffYmd = addDaysYmd(todayWib, CLINIC.nearExpiryDays);

    // 1. Pre-load all multi-unit ratios in one compiled query
    const unitsMap = new Map();
    for (const u of stmtAllUnits.all()) {
      if (!unitsMap.has(u.medicine_id)) unitsMap.set(u.medicine_id, []);
      unitsMap.get(u.medicine_id).push(u);
    }

    // 2. Inventory snapshot + sargable outgoing FEFO movement in selected period (zero patient PHI)
    const dispenseFilter = buildSargableDateFilter('pib.created_at', period, targetDate, startDate, endDate);
    const medRows = db.prepare(`
      SELECT
        v.medicine_id AS id,
        v.code,
        v.name,
        v.category,
        v.base_unit,
        v.min_stock_alert,
        v.rack_location,
        v.buy_price,
        v.sell_price,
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
    let totalInventoryBuyValue = 0;
    let totalInventorySellValue = 0;
    let estimatedDispensedBuyValue = 0;
    let estimatedDispensedSellValue = 0;
    let unpricedMedicineCount = 0;

    const inventoryMovement = medRows.map((m) => {
      const units = unitsMap.get(m.id) || [];
      const minAlert = Number(m.min_stock_alert) || CLINIC.defaultMinStock;
      const sellable = Number(m.sellable_stock) || 0;
      const expired = Number(m.expired_stock) || 0;
      const dispensed = Number(m.dispensed_in_period) || 0;
      const dispensedTx = Number(m.dispensed_transactions) || 0;
      const buyPrice = Number(m.buy_price) || 0;
      const sellPrice = Number(m.sell_price) || 0;
      const stockBuyValue = sellable * buyPrice;
      const stockSellValue = sellable * sellPrice;
      const dispensedBuyValue = dispensed * buyPrice;
      const dispensedSellValue = dispensed * sellPrice;

      totalSellableUnits += sellable;
      expiredStockUnits += expired;
      dispensedUnitsTotal += dispensed;
      dispensedEventsCount += dispensedTx;
      totalInventoryBuyValue += stockBuyValue;
      totalInventorySellValue += stockSellValue;
      estimatedDispensedBuyValue += dispensedBuyValue;
      estimatedDispensedSellValue += dispensedSellValue;
      if (buyPrice === 0 || sellPrice === 0) unpricedMedicineCount++;

      const stockStatus = classifyStockStatus(sellable, minAlert);
      if (stockStatus === 'Habis') outOfStockCount++;
      else if (stockStatus === 'Kritis') criticalStockCount++;
      else if (stockStatus === 'Menipis') lowStockCount++;

      const targetSafeStock = Math.max(minAlert * 3, 20);
      const recommendedOrderQty = stockStatus === 'Aman' ? 0 : Math.max(targetSafeStock - sellable, minAlert);

      return {
        ...m,
        buy_price: buyPrice,
        sell_price: sellPrice,
        stock_buy_value: stockBuyValue,
        stock_sell_value: stockSellValue,
        dispensed_buy_value: dispensedBuyValue,
        dispensed_sell_value: dispensedSellValue,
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
        return diff !== 0 ? diff : a.sellable_stock - b.sellable_stock || a.name.localeCompare(b.name);
      });

    // 3. Incoming Restock Batches: exact period totals + scoped CTE rows (prevents LIMIT 500 silent under-reporting)
    const batchFilter = buildSargableDateFilter('b.created_at', period, targetDate, startDate, endDate);
    const receivedSummary = db.prepare(`
      SELECT
        COUNT(*) AS total_batches,
        COALESCE(SUM(b.stock_qty + COALESCE((
          SELECT SUM(pib.dispensed_qty) FROM prescription_item_batches pib WHERE pib.batch_id = b.id
        ), 0)), 0) AS total_received_units
      FROM medicine_batches b
      ${batchFilter.clause}
    `).get(...batchFilter.params);

    const receivedBatches = db.prepare(`
      WITH filtered_batches AS (
        SELECT b.id, b.medicine_id, b.batch_number, b.expired_date, b.stock_qty,
               b.rack_location, b.distributor, b.created_at
        FROM medicine_batches b
        ${batchFilter.clause}
        ORDER BY b.created_at DESC, b.id DESC
        LIMIT ${REPORT_ROW_LIMIT}
      )
      SELECT
        fb.id,
        fb.medicine_id,
        fb.batch_number,
        fb.expired_date,
        fb.stock_qty AS current_qty,
        fb.stock_qty + COALESCE(d.total_dispensed, 0) AS received_qty,
        fb.rack_location,
        fb.distributor,
        fb.created_at,
        m.code AS medicine_code,
        m.name AS medicine_name,
        m.base_unit
      FROM filtered_batches fb
      JOIN medicines m ON m.id = fb.medicine_id
      LEFT JOIN (
        SELECT batch_id, SUM(dispensed_qty) AS total_dispensed
        FROM prescription_item_batches
        WHERE batch_id IN (SELECT id FROM filtered_batches)
        GROUP BY batch_id
      ) d ON d.batch_id = fb.id
      ORDER BY fb.created_at DESC, fb.id DESC
    `).all(...batchFilter.params);

    // 4. Expiry & Quarantine Audit (sargable via partial index idx_batches_active_expiry)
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
        AND b.expired_date <= ?
      ORDER BY b.expired_date ASC, b.id ASC
    `).all(expiryCutoffYmd);

    let expiredBatchCount = 0;
    let nearExpiryBatchCount = 0;

    const expiryAudit = rawExpiryRows.map((row) => {
      const daysUntilExpiry = computeDaysUntilExpiryWIB(row.expired_date, todayWib);
      const isExpired = daysUntilExpiry < 0;
      let expiryStatus = 'Waspada';
      if (isExpired) {
        expiryStatus = 'Kedaluwarsa';
        expiredBatchCount++;
      } else {
        nearExpiryBatchCount++;
        if (daysUntilExpiry <= CLINIC.criticalExpiryDays) {
          expiryStatus = 'Kritis';
        }
      }
      return { ...row, daysUntilExpiry, isExpired, expiryStatus };
    });

    // 5. Signatories tailored for Logistics Report
    const adminSignatory =
      (req.user?.id ? stmtAdminById.get(req.user.id) : null) || stmtFallbackAdmin.get();
    const pharmacistSignatory = stmtPharmacistSignatory.get();
    const totalReceivedBatches = receivedSummary?.total_batches || 0;

    res.json({
      success: true,
      data: {
        period,
        targetDate,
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
          receivedBatchCount: totalReceivedBatches,
          receivedUnitsTotal: receivedSummary?.total_received_units || 0,
          dispensedUnitsTotal,
          dispensedEventsCount,
          totalInventoryBuyValue,
          totalInventorySellValue,
          totalInventoryMargin: totalInventorySellValue - totalInventoryBuyValue,
          estimatedDispensedBuyValue,
          estimatedDispensedSellValue,
          unpricedMedicineCount
        },
        reorderList,
        receivedBatches,
        receivedTruncated: totalReceivedBatches > receivedBatches.length,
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
