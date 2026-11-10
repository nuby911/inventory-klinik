const express = require('express');
const router = express.Router();

const { getUsers } = require('../controllers/patientController');
const { requireAuth, requireRole } = require('../middlewares/authMiddleware');

// ─────────────────────────────────────────────
// Users (Admin only)
// ─────────────────────────────────────────────
router.get('/', requireAuth, requireRole(['admin']), getUsers);

module.exports = router;
