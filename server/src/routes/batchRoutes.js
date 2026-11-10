const express = require('express');
const router = express.Router();

const {
  getBatches,
  getExpiringBatches,
  addBatch
} = require('../controllers/batchController');

const { requireAuth, requireRole } = require('../middlewares/authMiddleware');

// ─────────────────────────────────────────────
// Batches
// NOTE: /expiring must come before /:id or general routes
// ─────────────────────────────────────────────
router.get('/expiring', requireAuth, getExpiringBatches);
router.get('/',         requireAuth, getBatches);
router.post('/',        requireAuth, requireRole(['admin']), addBatch);

module.exports = router;
