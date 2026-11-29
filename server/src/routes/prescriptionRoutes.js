const express = require('express');
const router = express.Router();

const {
  getPrescriptions,
  getPrescriptionById,
  createPrescription,
  updatePrescriptionStatus,
  dispensePrescription,
  getEtiketData
} = require('../controllers/prescriptionController');

const { requireAuth, requireRole } = require('../middlewares/authMiddleware');

// ─────────────────────────────────────────────
// Prescriptions
// Dokter & Apoteker : create (E-resep dokter & resep pembelian langsung apoteker)
// Apoteker: read, update status, dispense, etiket
// Semua   : read (dashboard analytics)
// ─────────────────────────────────────────────
router.get('/',               requireAuth, getPrescriptions);
router.get('/:id',           requireAuth, requireRole(['dokter', 'apoteker']), getPrescriptionById);
router.post('/',              requireAuth, requireRole(['dokter', 'apoteker']), createPrescription);
router.patch('/:id/status',   requireAuth, requireRole(['apoteker', 'dokter']), updatePrescriptionStatus);
router.post('/:id/dispense',  requireAuth, requireRole(['apoteker']), dispensePrescription);
router.get('/:id/etiket',     requireAuth, requireRole(['apoteker']), getEtiketData);

module.exports = router;
