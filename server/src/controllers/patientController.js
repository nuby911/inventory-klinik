const db = require('../config/database');
const { getTodayWib } = require('../utils/clinicHelpers');

function getPatients(req, res) {
  try {
    const { search } = req.query;
    // ponytail: bounded at 500 patients; add server pagination when patient registry exceeds 500
    let query = `SELECT id, medical_record_number, name, gender, date_of_birth, phone, blood_type, weight_kg, insurance_type, allergies, created_at FROM patients WHERE medical_record_number != 'UMUM' AND medical_record_number NOT LIKE 'APT-%'`;
    const params = [];

    if (typeof search === 'string' && search.trim()) {
      query += ` AND (LOWER(name) LIKE ? OR LOWER(medical_record_number) LIKE ?)`;
      const term = `%${search.toLowerCase()}%`;
      params.push(term, term);
    }

    query += ` ORDER BY name ASC LIMIT 500`;
    const patients = db.prepare(query).all(...params);
    res.json({ success: true, data: patients });
  } catch (error) {
    console.error('getPatients error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memuat data pasien.' });
  }
}

function getPatientById(req, res) {
  try {
    const { id } = req.params;
    const patient = db.prepare('SELECT id, medical_record_number, name, gender, date_of_birth, phone, blood_type, weight_kg, insurance_type, allergies, created_at FROM patients WHERE id = ?').get(id);
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Pasien tidak ditemukan' });
    }

    const prescriptionHistory = db.prepare(`
      SELECT p.id, p.prescription_code, p.status, p.prescription_type, p.notes, p.created_at,
             u.name AS doctor_name,
             (SELECT COUNT(*) FROM prescription_items WHERE prescription_id = p.id) AS item_count
      FROM prescriptions p
      JOIN users u ON p.doctor_id = u.id
      WHERE p.patient_id = ?
      ORDER BY p.created_at DESC
      LIMIT 100
    `).all(id);

    res.json({
      success: true,
      data: {
        ...patient,
        prescriptionHistory
      }
    });
  } catch (error) {
    console.error('getPatientById error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat memuat profil pasien.' });
  }
}

function createPatient(req, res) {
  try {
    const {
      name,
      medical_record_number,
      gender,
      date_of_birth,
      phone,
      blood_type,
      weight_kg,
      insurance_type,
      allergies
    } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Nama lengkap pasien wajib diisi.' });
    }

    const trimmedName = name.trim();
    const cleanGender = (gender === 'P' || gender === 'Perempuan') ? 'P' : 'L';
    
    let safeWeight = null;
    if (weight_kg !== undefined && weight_kg !== null && String(weight_kg).trim() !== '') {
      const parsedWeight = Number(weight_kg);
      if (!Number.isFinite(parsedWeight) || parsedWeight <= 0 || parsedWeight > 500) {
        return res.status(400).json({ success: false, message: 'Berat badan pasien harus bernilai angka positif yang valid (kg).' });
      }
      safeWeight = parsedWeight;
    }

    const safeBloodType = typeof blood_type === 'string' && blood_type.trim() ? blood_type.trim() : null;
    const year = getTodayWib().slice(0, 4);

    const createPatientTx = db.transaction(() => {
      let rm = medical_record_number?.trim();
      if (!rm) {
        const maxRow = db.prepare('SELECT MAX(id) AS maxId FROM patients').get();
        rm = `RM-${year}-${String((maxRow?.maxId || 0) + 1).padStart(4, '0')}`;
      }
      if (db.prepare('SELECT id FROM patients WHERE medical_record_number = ?').get(rm)) {
        rm = `${rm}-${Math.floor(100 + Math.random() * 900)}`;
      }
      const resInsert = db.prepare(`
        INSERT INTO patients (medical_record_number, name, gender, date_of_birth, phone, blood_type, weight_kg, insurance_type, allergies, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        rm,
        trimmedName,
        cleanGender,
        date_of_birth || null,
        phone || null,
        safeBloodType,
        safeWeight,
        insurance_type || 'Umum',
        allergies || 'Tidak Ada',
        new Date().toISOString()
      );
      return db.prepare('SELECT id, medical_record_number, name, gender, date_of_birth, phone, blood_type, weight_kg, insurance_type, allergies, created_at FROM patients WHERE id = ?').get(resInsert.lastInsertRowid);
    });

    const createdPatient = createPatientTx.immediate();

    res.status(201).json({
      success: true,
      message: 'Pasien baru berhasil didaftarkan.',
      data: createdPatient
    });
  } catch (error) {
    console.error('createPatient error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan internal saat mendaftarkan pasien.' });
  }
}

module.exports = {
  getPatients,
  getPatientById,
  createPatient
};
