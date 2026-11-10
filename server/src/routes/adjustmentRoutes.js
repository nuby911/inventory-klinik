const express = require('express');
const router = express.Router();

const {
  getAdjustments,
  getAdjustmentKpis,
  createAdjustment
} = require('../controllers/adjustmentController');

const { requireAuth, requireRole } = require('../middlewares/authMiddleware');

// ─────────────────────────────────────────────
// Adjustments & Returns
// ─────────────────────────────────────────────
router.get('/kpis', requireAuth, getAdjustmentKpis);
router.get('/',     requireAuth, getAdjustments);
router.post('/',    requireAuth, requireRole(['apoteker', 'admin']), createAdjustment);

module.exports = router;
