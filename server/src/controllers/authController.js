const db = require('../config/database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../middlewares/authMiddleware');

// Precomputed valid bcrypt hash used to equalize timing when email does not exist
const DUMMY_PASSWORD_HASH = '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

async function login(req, res) {
  try {
    const { email, password, role } = req.body;

    if (!email || typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email wajib diisi.' 
      });
    }

    if (!password || typeof password !== 'string') {
      return res.status(400).json({ 
        success: false, 
        message: 'Password wajib diisi.' 
      });
    }

    if (role !== undefined && role !== null && typeof role !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Format peran portal tidak valid.'
      });
    }

    const trimmedEmail = email.trim();

    // Find user strictly by email
    const user = db.prepare(`
      SELECT id, name, email, password_hash, role, is_active, phone, sip_number,
             COALESCE(token_version, 1) AS token_version
      FROM users 
      WHERE LOWER(email) = LOWER(?)
    `).get(trimmedEmail);

    // Password verification FIRST (prevents unauthenticated email/status/role enumeration)
    const hasValidHash = Boolean(
      user?.password_hash &&
      (user.password_hash.startsWith('$2a$') || user.password_hash.startsWith('$2b$'))
    );
    const passwordValid = await bcrypt.compare(
      password,
      hasValidHash ? user.password_hash : DUMMY_PASSWORD_HASH
    );

    if (!user || !hasValidHash || !passwordValid) {
      return res.status(401).json({ 
        success: false, 
        message: 'Email atau password tidak valid.' 
      });
    }

    // Check account status only after valid credential proof
    if (user.is_active === 0) {
      return res.status(403).json({
        success: false,
        message: 'Akses Ditolak: Akun Anda telah dinonaktifkan oleh Administrator Klinik. Hubungi pihak manajemen untuk informasi lebih lanjut.'
      });
    }

    // Role validation: enforce that the user logs in through their assigned role
    if (role && user.role !== role.toLowerCase()) {
      return res.status(403).json({ 
        success: false, 
        message: 'Akses Ditolak (403 Forbidden): Akun Anda tidak memiliki izin untuk mengakses portal ini.' 
      });
    }

    // Generate cryptographically signed JWT token pinned to HS256 with token_version claim
    const token = jwt.sign(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        tv: user.token_version || 1
      },
      JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '12h' }
    );

    const userData = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone || '',
      sip_number: user.sip_number || '',
      token
    };

    res.json({
      success: true,
      message: `Login berhasil. Selamat datang ${user.name}!`,
      data: userData
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal server saat login.' });
  }
}

module.exports = {
  login
};
