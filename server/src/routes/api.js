const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');
const prescriptionRoutes = require('./prescriptionRoutes');
const medicineRoutes = require('./medicineRoutes');
const batchRoutes = require('./batchRoutes');
const patientRoutes = require('./patientRoutes');
const userRoutes = require('./userRoutes');
const reportRoutes = require('./reportRoutes');

// ─────────────────────────────────────────────
// Mount Modular Sub-Routers
// ─────────────────────────────────────────────
router.use('/auth', authRoutes);
router.use('/prescriptions', prescriptionRoutes);
router.use('/medicines', medicineRoutes);
router.use('/batches', batchRoutes);
router.use('/patients', patientRoutes);
router.use('/users', userRoutes);
router.use('/reports', reportRoutes);

module.exports = router;
