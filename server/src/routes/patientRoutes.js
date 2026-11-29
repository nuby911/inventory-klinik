const express = require('express');
const router = express.Router();

const {
  getPatients,
  getPatientById,
  createPatient
} = require('../controllers/patientController');

const { requireAuth, requireRole } = require('../middlewares/authMiddleware');

// ─────────────────────────────────────────────
// Patients (Clinical Staff Only — Admin Logistik excluded per least-privilege EMR policy)
// ─────────────────────────────────────────────
router.get('/',     requireAuth, requireRole(['dokter', 'apoteker']), getPatients);
router.post('/',    requireAuth, requireRole(['dokter', 'apoteker']), createPatient);
router.get('/:id',  requireAuth, requireRole(['dokter', 'apoteker']), getPatientById);

module.exports = router;
