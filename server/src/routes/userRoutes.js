const express = require('express');
const router = express.Router();

const { 
  getUsers, 
  createUser, 
  updateUser, 
  toggleUserStatus, 
  changePassword 
} = require('../controllers/userController');
const { requireAuth, requireRole } = require('../middlewares/authMiddleware');

// ─────────────────────────────────────────────
// Users Management
// ─────────────────────────────────────────────

// Self-service: Any authenticated user can change their own password
router.post('/change-password', requireAuth, changePassword);

// Admin-only management routes
router.get('/', requireAuth, requireRole(['admin']), getUsers);
router.post('/', requireAuth, requireRole(['admin']), createUser);
router.put('/:id', requireAuth, requireRole(['admin']), updateUser);
router.patch('/:id/status', requireAuth, requireRole(['admin']), toggleUserStatus);

module.exports = router;
