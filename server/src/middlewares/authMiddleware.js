const jwt = require('jsonwebtoken');
const db = require('../config/database');

const DEFAULT_SECRET = 'almedika_secure_clinical_jwt_secret_key_production_2026_salt_911';
const JWT_SECRET = process.env.JWT_SECRET || DEFAULT_SECRET;

if (
  process.env.NODE_ENV === 'production' &&
  (!process.env.JWT_SECRET || process.env.JWT_SECRET === DEFAULT_SECRET || process.env.JWT_SECRET.length < 32)
) {
  console.error('[FATAL] JWT_SECRET wajib dikonfigurasi dengan aman di production (minimal 32 karakter)! Server dihentikan.');
  process.exit(1);
}

/**
 * requireAuth — strictly verifies cryptographically signed JWT from Authorization Bearer header.
 */
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });

      // Real-time active status, role & token_version verification (closes zombie token gap)
      const userRow = db
        .prepare('SELECT id, role, is_active, COALESCE(token_version, 1) AS token_version FROM users WHERE id = ?')
        .get(decoded.id);
      if (!userRow || userRow.is_active === 0) {
        return res.status(403).json({
          success: false,
          message: 'Akses Ditolak (403 Forbidden): Akun Anda telah dinonaktifkan oleh administrator klinik.'
        });
      }

      if (decoded.tv !== undefined && Number(decoded.tv) !== Number(userRow.token_version)) {
        return res.status(401).json({
          success: false,
          message: 'Akses Ditolak (401 Unauthorized): Sesi Anda telah berakhir karena perubahan kredensial atau peran. Silakan login kembali.'
        });
      }

      req.user = {
        id: userRow.id,
        role: String(userRow.role).toLowerCase(),
        email: decoded.email,
        name: decoded.name
      };
      return next();
    } catch {
      return res.status(401).json({
        success: false,
        message: 'Akses Ditolak (401 Unauthorized): Token kedaluwarsa atau tidak valid. Silakan login kembali.'
      });
    }
  }

  return res.status(401).json({
    success: false,
    message: 'Akses Ditolak (401 Unauthorized): Sesi tidak valid. Silakan login kembali.'
  });
}

function requireRole(allowedRoles = []) {
  const roles = (Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles]).map(r => r.toLowerCase());

  return (req, res, next) => {
    const userRole = req.user?.role;

    if (!userRole) {
      return res.status(401).json({
        success: false,
        message: 'Akses Ditolak (401 Unauthorized): Kredensial pengguna tidak terdeteksi.'
      });
    }

    if (!roles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: `Akses Ditolak (403 Forbidden): Peran '${userRole.toUpperCase()}' dilarang mengakses data ini. Diperlukan peran: ${roles.join(', ').toUpperCase()}.`
      });
    }

    next();
  };
}

module.exports = {
  requireAuth,
  requireRole,
  JWT_SECRET
};
