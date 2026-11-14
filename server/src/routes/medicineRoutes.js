const express = require('express');
const router = express.Router();

const {
  getMedicines,
  getMedicineById,
  createMedicine,
  updateMedicine,
  getKpiStats
} = require('../controllers/medicineController');

const { requireAuth, requireRole } = require('../middlewares/authMiddleware');

// ─────────────────────────────────────────────
// Medicines
// NOTE: specific route (/kpis) MUST come before parameterized (/:id)
// ─────────────────────────────────────────────
router.get('/kpis', requireAuth, getKpiStats);
router.get('/',     requireAuth, getMedicines);
router.get('/:id',  requireAuth, getMedicineById);
router.post('/',    requireAuth, requireRole(['admin']), createMedicine);
router.put('/:id',   requireAuth, requireRole(['admin']), updateMedicine);

module.exports = router;
