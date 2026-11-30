const express = require('express');
const router = express.Router();

const { getRecapReport, getLogisticsReport } = require('../controllers/reportController');
const { requireAuth, requireRole } = require('../middlewares/authMiddleware');

// ─────────────────────────────────────────────
// Reports & Recaps
// ─────────────────────────────────────────────
router.get('/recap', requireAuth, getRecapReport);
router.get('/logistics', requireAuth, requireRole(['admin']), getLogisticsReport);

module.exports = router;
