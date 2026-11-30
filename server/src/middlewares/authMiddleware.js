const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../config/database');

const JWT_SECRET =
  process.env.JWT_SECRET ||
  (process.env.NODE_ENV === 'test' ? crypto.randomBytes(32).toString('hex') : '');

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error(
    '[FATAL] JWT_SECRET wajib dikonfigurasi di environment (.env) dengan panjang minimal 32 karakter! Server dihentikan.'
  );
  process.exit(1);
}

// Prepared once at module load (hot path for every authenticated HTTP request & WS handshake)
const stmtVerifyUser = db.prepare(
  'SELECT id, role, is_active, COALESCE(token_version, 1) AS token_version FROM users WHERE id = ?'
);

/**
 * Verifies HS256 JWT signature + live DB active status & mandatory integer token_version.
 * Shared by both REST requireAuth and Socket.io handshake middleware.
 */
function verifyActiveSessionToken(token) {
  const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  const userRow = stmtVerifyUser.get(decoded.id);

  if (!userRow || userRow.is_active === 0) {
    const err = new Error(
      'Akses Ditolak (403 Forbidden): Akun Anda telah dinonaktifkan oleh administrator klinik.'
    );
    err.status = 403;
    throw err;
  }

  const tokenTv = Number(decoded.tv);
  if (!Number.isInteger(tokenTv) || tokenTv !== Number(userRow.token_version)) {
    const err = new Error(
      'Akses Ditolak (401 Unauthorized): Sesi Anda telah berakhir karena perubahan kredensial atau peran. Silakan login kembali.'
    );
    err.status = 401;
    throw err;
  }

  return {
    id: userRow.id,
    role: String(userRow.role).toLowerCase(),
    email: decoded.email,
    name: decoded.name
  };
}

/**
 * requireAuth — strictly verifies cryptographically signed JWT from Authorization Bearer header.
 */
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      req.user = verifyActiveSessionToken(token);
      return next();
    } catch (err) {
      if (err.status === 403 || err.status === 401) {
        return res.status(err.status).json({ success: false, message: err.message });
      }
      return res.status(401).json({
        success: false,
        message:
          'Akses Ditolak (401 Unauthorized): Token kedaluwarsa atau tidak valid. Silakan login kembali.'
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
  verifyActiveSessionToken,
  JWT_SECRET
};
