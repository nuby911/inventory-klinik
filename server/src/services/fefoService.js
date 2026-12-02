const db = require('../config/database');
const { CLINIC, getTodayWib } = require('../utils/clinicHelpers');

const stmtUnitByName = db.prepare(`
  SELECT conversion_ratio, is_base_unit
  FROM medicine_units
  WHERE medicine_id = ? AND LOWER(unit_name) = LOWER(?)
`);
const stmtMedBaseUnit = db.prepare('SELECT base_unit FROM medicines WHERE id = ?');
const stmtUnitsByMedId = db.prepare(`
  SELECT unit_name, conversion_ratio, is_base_unit
  FROM medicine_units
  WHERE medicine_id = ?
  ORDER BY conversion_ratio DESC
`);
const stmtActiveBatchesByMed = db.prepare(`
  SELECT id, batch_number, expired_date, stock_qty, rack_location, distributor
  FROM medicine_batches
  WHERE medicine_id = ? AND stock_qty > 0 AND expired_date >= ?
  ORDER BY expired_date ASC, id ASC
`);
const stmtRxForDispense = db.prepare(`
  SELECT p.id, p.prescription_code, p.status, pt.name AS patient_name, pt.medical_record_number
  FROM prescriptions p
  JOIN patients pt ON p.patient_id = pt.id
  WHERE p.id = ?
`);
const stmtRxItemsForDispense = db.prepare(`
  SELECT pi.id, pi.medicine_id, pi.unit_selected, pi.quantity_input, pi.quantity_base_unit,
         pi.dosage_instruction, m.name AS medicine_name, m.base_unit
  FROM prescription_items pi
  JOIN medicines m ON pi.medicine_id = m.id
  WHERE pi.prescription_id = ?
`);
const stmtUpdateBatch = db.prepare(`
  UPDATE medicine_batches SET stock_qty = stock_qty - ? WHERE id = ? AND stock_qty >= ?
`);
const stmtUpdateMed = db.prepare(`
  UPDATE medicines SET total_stock = total_stock - ? WHERE id = ? AND total_stock >= ?
`);
const stmtInsertItemBatch = db.prepare(`
  INSERT INTO prescription_item_batches
  (prescription_item_id, batch_id, batch_number, expired_date, dispensed_qty, pharmacist_id, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);
const stmtLockItemSellPrices = db.prepare(`
  UPDATE prescription_items
  SET unit_sell_price = COALESCE(
    (SELECT sell_price FROM medicines WHERE id = prescription_items.medicine_id),
    0
  )
  WHERE prescription_id = ? AND unit_sell_price IS NULL
`);
const stmtUpdateRxStatus = db.prepare(`
  UPDATE prescriptions SET status = 'completed'
  WHERE id = ? AND status IN ('pending', 'preparing')
`);

function convertToBaseUnit(medicineId, unitName, quantityInput) {
  const unit = stmtUnitByName.get(medicineId, unitName);
  if (!unit) {
    const med = stmtMedBaseUnit.get(medicineId);
    if (med && med.base_unit.toLowerCase() === unitName.toLowerCase()) {
      return Number(quantityInput);
    }
    throw new Error(`Satuan '${unitName}' tidak terdaftar untuk obat ID ${medicineId}`);
  }
  return Number(quantityInput) * unit.conversion_ratio;
}

function formatMultiUnitBreakdownFromUnits(units, baseUnit, totalStockBaseUnit) {
  if (!units || units.length === 0) {
    return `${totalStockBaseUnit} ${baseUnit || 'Unit'}`;
  }
  if (totalStockBaseUnit === 0) {
    const smallestUnit = units.find((u) => u.is_base_unit) || units[units.length - 1];
    return `0 ${smallestUnit.unit_name}`;
  }

  let remaining = totalStockBaseUnit;
  const parts = [];
  for (const u of units) {
    if (u.conversion_ratio > 1) {
      const count = Math.floor(remaining / u.conversion_ratio);
      if (count > 0) parts.push(`${count} ${u.unit_name}`);
      remaining %= u.conversion_ratio;
    } else if (remaining > 0 || parts.length === 0) {
      parts.push(`${remaining} ${u.unit_name}`);
    }
  }
  return parts.length > 0 ? parts.join(', ') : `0 ${units[units.length - 1].unit_name}`;
}

function formatMultiUnitBreakdown(medicineId, totalStockBaseUnit, prefetchedUnits = null) {
  const units = prefetchedUnits || stmtUnitsByMedId.all(medicineId);
  const med = units.length === 0 ? stmtMedBaseUnit.get(medicineId) : null;
  return formatMultiUnitBreakdownFromUnits(units, med ? med.base_unit : null, totalStockBaseUnit);
}

function allocateFromBatchList(batches, requiredBaseQty, simulatedBatchStock = null) {
  let remainingNeeded = requiredBaseQty;
  const allocation = [];

  for (const batch of batches) {
    if (remainingNeeded <= 0) break;
    const available =
      simulatedBatchStock && simulatedBatchStock.has(batch.id)
        ? simulatedBatchStock.get(batch.id)
        : batch.stock_qty;
    if (available <= 0) continue;

    const taken = Math.min(available, remainingNeeded);
    allocation.push({
      batchId: batch.id,
      batchNumber: batch.batch_number,
      expiredDate: batch.expired_date,
      rackLocation: batch.rack_location || CLINIC.defaultRack,
      distributor: batch.distributor,
      availableQty: available,
      takeQty: taken,
      remainingBatchQty: available - taken
    });

    if (simulatedBatchStock) simulatedBatchStock.set(batch.id, available - taken);
    remainingNeeded -= taken;
  }

  const isFulfilled = remainingNeeded <= 0;
  return { isFulfilled, requiredBaseQty, deficit: isFulfilled ? 0 : remainingNeeded, allocation };
}

/**
 * Preview FEFO batch allocation without committing changes (sargable via idx_batches_med_active_fefo)
 */
function previewFEFOAllocation(medicineId, requiredBaseQty, simulatedBatchStock = null) {
  const batches = stmtActiveBatchesByMed.all(medicineId, getTodayWib());
  return allocateFromBatchList(batches, requiredBaseQty, simulatedBatchStock);
}

/**
 * Execute FEFO deduction for a prescription with full BPOM Batch Traceability & ACID atomicity.
 * Uses .immediate() transaction + single IN(...) batch load to eliminate N+1 & SQLITE_BUSY lock upgrades.
 */
function dispensePrescriptionFEFO(prescriptionId, pharmacistUserId = null) {
  const executeTransaction = db.transaction(() => {
    const prescription = stmtRxForDispense.get(prescriptionId);
    if (!prescription) throw new Error('Resep tidak ditemukan');
    if (prescription.status === 'completed') throw new Error('Resep ini sudah selesai diproses sebelumnya.');
    if (prescription.status === 'cancelled') throw new Error('Resep ini telah dibatalkan dan tidak dapat diserahkan.');
    if (prescription.status !== 'pending' && prescription.status !== 'preparing') {
      throw new Error(`Resep dengan status '${prescription.status}' tidak dapat diserahkan.`);
    }

    const items = stmtRxItemsForDispense.all(prescriptionId);
    if (items.length === 0) throw new Error('Resep tidak memiliki item obat untuk diserahkan.');

    // Batch-load all active non-expired batches for all medicines in this prescription in ONE query
    const uniqueMedIds = [...new Set(items.map((it) => it.medicine_id))];
    const placeholders = uniqueMedIds.map(() => '?').join(',');
    const todayWib = getTodayWib();
    const allBatches = db.prepare(`
      SELECT id, medicine_id, batch_number, expired_date, stock_qty, rack_location, distributor
      FROM medicine_batches
      WHERE medicine_id IN (${placeholders}) AND stock_qty > 0 AND expired_date >= ?
      ORDER BY expired_date ASC, id ASC
    `).all(...uniqueMedIds, todayWib);

    const batchesByMed = new Map();
    for (const b of allBatches) {
      if (!batchesByMed.has(b.medicine_id)) batchesByMed.set(b.medicine_id, []);
      batchesByMed.get(b.medicine_id).push(b);
    }

    // Cumulative availability pre-check using already-loaded in-memory batches
    const totalNeededByMed = new Map();
    for (const item of items) {
      const cur = totalNeededByMed.get(item.medicine_id) || { name: item.medicine_name, base_unit: item.base_unit, qty: 0 };
      cur.qty += item.quantity_base_unit;
      totalNeededByMed.set(item.medicine_id, cur);
    }
    for (const [medId, need] of totalNeededByMed.entries()) {
      const availableTotal = (batchesByMed.get(medId) || []).reduce((sum, b) => sum + b.stock_qty, 0);
      if (availableTotal < need.qty) {
        throw new Error(`Stok obat ${need.name} tidak mencukupi untuk memenuhi resep (Kurang ${need.qty - availableTotal} ${need.base_unit}).`);
      }
    }

    const nowIso = new Date().toISOString();
    const dispensedDetails = [];
    const simulatedBatchStock = new Map();

    for (const item of items) {
      const preview = allocateFromBatchList(
        batchesByMed.get(item.medicine_id) || [],
        item.quantity_base_unit,
        simulatedBatchStock
      );
      if (!preview.isFulfilled) {
        throw new Error(`Stok batch untuk ${item.medicine_name} tidak mencukupi saat proses peracikan.`);
      }

      for (const alloc of preview.allocation) {
        if (stmtUpdateBatch.run(alloc.takeQty, alloc.batchId, alloc.takeQty).changes === 0) {
          throw new Error(`Gagal memotong stok batch ${alloc.batchNumber}: stok telah berubah secara bersamaan.`);
        }
        stmtInsertItemBatch.run(
          item.id,
          alloc.batchId,
          alloc.batchNumber,
          alloc.expiredDate,
          alloc.takeQty,
          pharmacistUserId || null,
          nowIso
        );
      }

      dispensedDetails.push({
        itemId: item.id,
        medicineId: item.medicine_id,
        medicineName: item.medicine_name,
        unitSelected: item.unit_selected,
        quantityInput: item.quantity_input,
        quantityBaseUnit: item.quantity_base_unit,
        dosageInstruction: item.dosage_instruction,
        batchesUsed: preview.allocation
      });
    }

    // Single UPDATE per distinct medicine (instead of per batch)
    for (const [medId, need] of totalNeededByMed.entries()) {
      if (stmtUpdateMed.run(need.qty, medId, need.qty).changes === 0) {
        throw new Error(`Gagal memotong stok master obat ${need.name}: stok master tidak mencukupi.`);
      }
    }

    stmtLockItemSellPrices.run(prescriptionId);

    if (stmtUpdateRxStatus.run(prescriptionId).changes === 0) {
      throw new Error('Resep ini sudah selesai diproses oleh apoteker lain atau telah dibatalkan.');
    }

    return {
      prescriptionId,
      prescriptionCode: prescription.prescription_code,
      patientName: prescription.patient_name,
      medicalRecordNumber: prescription.medical_record_number,
      dispensedItems: dispensedDetails
    };
  });

  return executeTransaction.immediate();
}

module.exports = {
  convertToBaseUnit,
  formatMultiUnitBreakdown,
  formatMultiUnitBreakdownFromUnits,
  previewFEFOAllocation,
  dispensePrescriptionFEFO
};
