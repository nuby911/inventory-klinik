const db = require('../config/database');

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

module.exports = {
  getRecapReport
};
