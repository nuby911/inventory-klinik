const jwt = require('jsonwebtoken');

const DEFAULT_SECRET = 'almedika_secure_clinical_jwt_secret_key_production_2026_salt_911';
const JWT_SECRET = process.env.JWT_SECRET || DEFAULT_SECRET;

if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET === DEFAULT_SECRET)) {
  console.warn('\x1b[33m%s\x1b[0m', '⚠️  [SECURITY WARNING]: JWT_SECRET is not configured or using default fallback in production! Set a custom JWT_SECRET in production environment variables.');
}

/**
 * requireAuth — strictly verifies cryptographically signed JWT from Authorization Bearer header.
 */
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = {
        id: decoded.id,
        role: String(decoded.role).toLowerCase(),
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
