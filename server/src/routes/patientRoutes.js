const express = require('express');
const router = express.Router();

const {
  getPatients,
  getPatientById,
  createPatient
} = require('../controllers/patientController');

const { requireAuth, requireRole } = require('../middlewares/authMiddleware');

// ─────────────────────────────────────────────
// Patients
// ─────────────────────────────────────────────
router.get('/',     requireAuth, requireRole(['dokter', 'apoteker', 'admin']), getPatients);
router.post('/',    requireAuth, requireRole(['dokter', 'apoteker', 'admin']), createPatient);
router.get('/:id',  requireAuth, requireRole(['dokter', 'apoteker', 'admin']), getPatientById);

module.exports = router;
