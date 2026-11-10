const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const { login } = require('../controllers/authController');

// Rate limiting for login (Anti-Brute Force)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 menit
  max: 15, // Maksimal 15 percobaan per 15 menit per IP
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test', // Skip in automated test runner
  message: {
    success: false,
    message: 'Terlalu banyak percobaan login gagal dari perangkat Anda. Silakan coba kembali dalam 15 menit.'
  }
});

router.post('/login', loginLimiter, login);

module.exports = router;
