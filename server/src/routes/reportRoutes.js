const express = require('express');
const router = express.Router();

const { getRecapReport } = require('../controllers/reportController');
const { requireAuth } = require('../middlewares/authMiddleware');

// ─────────────────────────────────────────────
// Reports & Recaps (Accessible by all authorized staff)
// ─────────────────────────────────────────────
router.get('/recap', requireAuth, getRecapReport);

module.exports = router;
