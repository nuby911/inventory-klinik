const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();

const { 
  getUsers, 
  createUser, 
  updateUser, 
  toggleUserStatus, 
  changePassword 
} = require('../controllers/userController');
const { requireAuth, requireRole } = require('../middlewares/authMiddleware');

const changePasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    message: 'Terlalu banyak percobaan ubah password. Silakan coba lagi dalam 15 menit.'
  }
});

// ─────────────────────────────────────────────
// Users Management
// ─────────────────────────────────────────────

// Self-service: Any authenticated user can change their own password
router.post('/change-password', requireAuth, changePasswordLimiter, changePassword);

// Admin-only management routes
router.get('/', requireAuth, requireRole(['admin']), getUsers);
router.post('/', requireAuth, requireRole(['admin']), createUser);
router.put('/:id', requireAuth, requireRole(['admin']), updateUser);
router.patch('/:id/status', requireAuth, requireRole(['admin']), toggleUserStatus);

module.exports = router;
