const db = require('../config/database');
const bcrypt = require('bcryptjs');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function disconnectUserSockets(req, userId) {
  const io = req.app?.get?.('io');
  if (io && typeof io.in === 'function') {
    io.in(`user:${userId}`).disconnectSockets(true);
  }
}

/**
 * List all users (Admin only)
 */
function getUsers(req, res) {
  try {
    const users = db.prepare(`
      SELECT id, name, email, role, 
             COALESCE(is_active, 1) AS is_active, 
             phone, sip_number, created_at 
      FROM users 
      ORDER BY is_active DESC, role ASC, name ASC
    `).all();
    res.json({ success: true, data: users });
  } catch (error) {
    console.error('getUsers error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memuat daftar staf.' });
  }
}

/**
 * Create a new user (Admin only)
 */
async function createUser(req, res) {
  try {
    const { name, email, password, role, phone, sip_number } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Nama lengkap wajib diisi.' });
    }

    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ success: false, message: 'Alamat email tidak valid.' });
    }

    if (!password || typeof password !== 'string' || password.trim().length < 6) {
      return res.status(400).json({ success: false, message: 'Password minimal 6 karakter (bukan spasi).' });
    }

    const validRoles = ['admin', 'dokter', 'apoteker'];
    if (!role || !validRoles.includes(role)) {
      return res.status(400).json({ success: false, message: 'Role harus salah satu dari: admin, dokter, apoteker.' });
    }

    const trimmedEmail = email.trim().toLowerCase();

    // Check duplicate email
    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(trimmedEmail);
    if (existing) {
      return res.status(400).json({ success: false, message: `Email '${trimmedEmail}' sudah terdaftar.` });
    }

    const password_hash = await bcrypt.hash(password, 10);

    const result = db.prepare(`
      INSERT INTO users (name, email, password_hash, role, is_active, phone, sip_number)
      VALUES (?, ?, ?, ?, 1, ?, ?)
    `).run(
      name.trim(),
      trimmedEmail,
      password_hash,
      role,
      phone && typeof phone === 'string' ? phone.trim() : null,
      sip_number && typeof sip_number === 'string' ? sip_number.trim() : null
    );

    const newUser = db.prepare(`
      SELECT id, name, email, role, is_active, phone, sip_number, created_at 
      FROM users WHERE id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({
      success: true,
      message: `Akun staf '${newUser.name}' (${newUser.role}) berhasil dibuat.`,
      data: newUser
    });
  } catch (error) {
    console.error('createUser error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat membuat akun staf.' });
  }
}

/**
 * Update an existing user (Admin only)
 */
async function updateUser(req, res) {
  try {
    const { id } = req.params;
    const { name, email, password, role, phone, sip_number } = req.body;

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Nama lengkap wajib diisi.' });
    }

    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ success: false, message: 'Alamat email tidak valid.' });
    }

    const validRoles = ['admin', 'dokter', 'apoteker'];
    if (!role || !validRoles.includes(role)) {
      return res.status(400).json({ success: false, message: 'Role harus salah satu dari: admin, dokter, apoteker.' });
    }

    const trimmedEmail = email.trim().toLowerCase();

    // Hash password before acquiring write transaction lock (avoids holding SQLite write lock during bcrypt)
    let password_hash = user.password_hash;
    let passwordChanged = false;
    if (password && typeof password === 'string' && password.trim()) {
      if (password.trim().length < 6) {
        return res.status(400).json({ success: false, message: 'Password baru minimal 6 karakter.' });
      }
      password_hash = await bcrypt.hash(password, 10);
      passwordChanged = true;
    }

    const updateTx = db.transaction(() => {
      const freshUser = db.prepare('SELECT id, role, is_active FROM users WHERE id = ?').get(id);
      if (!freshUser) return { errorStatus: 404, errorMsg: 'Pengguna tidak ditemukan.' };

      if (freshUser.role === 'admin' && role !== 'admin' && freshUser.is_active !== 0) {
        const remainingAdmins = db
          .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND is_active = 1 AND id != ?")
          .get(id);
        if (remainingAdmins.count === 0) {
          return {
            errorStatus: 400,
            errorMsg: 'Aksi Dibatalkan: Ini adalah satu-satunya akun Administrator yang aktif dalam sistem.'
          };
        }
      }

      const duplicate = db.prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ?').get(trimmedEmail, id);
      if (duplicate) {
        return { errorStatus: 400, errorMsg: `Email '${trimmedEmail}' sudah digunakan pengguna lain.` };
      }

      const shouldRevoke = passwordChanged || freshUser.role !== role;
      db.prepare(`
        UPDATE users
        SET name = ?, email = ?, password_hash = ?, role = ?, phone = ?, sip_number = ?,
            token_version = CASE WHEN ? = 1 THEN COALESCE(token_version, 1) + 1 ELSE COALESCE(token_version, 1) END
        WHERE id = ?
      `).run(
        name.trim(),
        trimmedEmail,
        password_hash,
        role,
        phone && typeof phone === 'string' ? phone.trim() : null,
        sip_number && typeof sip_number === 'string' ? sip_number.trim() : null,
        shouldRevoke ? 1 : 0,
        id
      );

      return { shouldRevoke };
    });

    const txResult = updateTx.immediate();
    if (txResult.errorStatus) {
      return res.status(txResult.errorStatus).json({ success: false, message: txResult.errorMsg });
    }

    if (txResult.shouldRevoke) {
      disconnectUserSockets(req, id);
    }

    const updatedUser = db.prepare(`
      SELECT id, name, email, role, is_active, phone, sip_number, created_at 
      FROM users WHERE id = ?
    `).get(id);

    res.json({
      success: true,
      message: `Data akun '${updatedUser.name}' berhasil diperbarui.`,
      data: updatedUser
    });
  } catch (error) {
    console.error('updateUser error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memperbarui akun.' });
  }
}

/**
 * Toggle user active/suspend status (Admin only)
 */
function toggleUserStatus(req, res) {
  try {
    const { id } = req.params;
    const { is_active } = req.body;

    const user = db.prepare('SELECT id, name, role, is_active FROM users WHERE id = ?').get(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    // Safeguard: cannot deactivate self
    if (Number(id) === req.user?.id) {
      return res.status(400).json({
        success: false,
        message: 'Aksi Dibatalkan: Anda tidak dapat menonaktifkan akun Anda sendiri saat sedang aktif login.'
      });
    }

    const nextStatus = is_active === true || is_active === 1 || is_active === '1' ? 1 : 0;

    // Atomic check + status update prevents concurrent last-admin deactivation race
    const toggleTx = db.transaction(() => {
      const freshUser = db.prepare('SELECT id, name, role, is_active FROM users WHERE id = ?').get(id);
      if (!freshUser) return { errorStatus: 404, errorMsg: 'Pengguna tidak ditemukan.' };
      if (freshUser.role === 'admin' && nextStatus === 0) {
        const remainingAdmins = db
          .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND is_active = 1 AND id != ?")
          .get(id);
        if (remainingAdmins.count === 0) {
          return {
            errorStatus: 400,
            errorMsg: 'Aksi Dibatalkan: Ini adalah satu-satunya akun Administrator yang aktif dalam sistem.'
          };
        }
      }
      db.prepare(`
        UPDATE users
        SET is_active = ?,
            token_version = CASE WHEN ? = 0 THEN COALESCE(token_version, 1) + 1 ELSE COALESCE(token_version, 1) END
        WHERE id = ?
      `).run(nextStatus, nextStatus, id);
      return { ok: true };
    });

    const txResult = toggleTx.immediate();
    if (txResult.errorStatus) {
      return res.status(txResult.errorStatus).json({ success: false, message: txResult.errorMsg });
    }

    // Security Hardening: Immediately disconnect active WebSocket sessions if user is deactivated
    if (nextStatus === 0) {
      disconnectUserSockets(req, id);
    }

    res.json({
      success: true,
      message: `Akun '${user.name}' berhasil ${nextStatus === 1 ? 'diaktifkan kembali' : 'dinonaktifkan (akses dicabut)'}.`,
      data: { id: Number(id), is_active: nextStatus }
    });
  } catch (error) {
    console.error('toggleUserStatus error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memperbarui status akun.' });
  }
}

/**
 * Change own password (Self-service, any authenticated role)
 */
async function changePassword(req, res) {
  try {
    const userId = req.user?.id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword || typeof currentPassword !== 'string') {
      return res.status(400).json({ success: false, message: 'Password saat ini dan password baru wajib diisi.' });
    }

    if (typeof newPassword !== 'string' || newPassword.trim().length < 6) {
      return res.status(400).json({ success: false, message: 'Password baru minimal 6 karakter.' });
    }

    const user = db.prepare('SELECT id, password_hash FROM users WHERE id = ?').get(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Password saat ini tidak sesuai.' });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    db.prepare('UPDATE users SET password_hash = ?, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?')
      .run(newHash, userId);

    disconnectUserSockets(req, userId);

    res.json({
      success: true,
      message: 'Password akun Anda berhasil diperbarui.'
    });
  } catch (error) {
    console.error('changePassword error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat mengubah password.' });
  }
}

module.exports = {
  getUsers,
  createUser,
  updateUser,
  toggleUserStatus,
  changePassword
};
