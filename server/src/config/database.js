const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const defaultDataDir = path.join(__dirname, '../../data');
const dbPath = process.env.DB_PATH || path.join(defaultDataDir, 'klinik_almedika.db');
if (dbPath !== ':memory:') {
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }
}

const db = new Database(dbPath);

// SQLite WAL concurrency & memory tuning
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('busy_timeout = 5000');
db.pragma('cache_size = -32000');
db.pragma('temp_store = MEMORY');

const CURRENT_SCHEMA_VERSION = 5;

function initSchema() {
  db.exec(`
    -- 1. Table Users
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT CHECK (role IN ('admin', 'dokter', 'apoteker')),
        is_active INTEGER DEFAULT 1,
        phone TEXT,
        sip_number TEXT,
        token_version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    -- 2. Table Patients
    CREATE TABLE IF NOT EXISTS patients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        medical_record_number TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        gender TEXT CHECK (gender IN ('L', 'P')),
        date_of_birth TEXT,
        phone TEXT,
        blood_type TEXT,
        weight_kg REAL,
        insurance_type TEXT DEFAULT 'Umum',
        allergies TEXT,
        created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    -- 3. Table Master Medicines
    CREATE TABLE IF NOT EXISTS medicines (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        category TEXT CHECK (category IN ('padat', 'cair', 'salep', 'injeksi')),
        base_unit TEXT NOT NULL,
        total_stock INTEGER DEFAULT 0,
        min_stock_alert INTEGER DEFAULT 10,
        rack_location TEXT,
        contraindications TEXT,
        bpom_nie TEXT,
        barcode TEXT,
        -- ponytail: current buy/sell price per base_unit on medicines; add price_history table only when accounting/billing requires it
        buy_price INTEGER NOT NULL DEFAULT 0 CHECK (buy_price >= 0),
        sell_price INTEGER NOT NULL DEFAULT 0 CHECK (sell_price >= 0),
        created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    -- 4. Table Medicine Units (Konversi Multi-Satuan)
    CREATE TABLE IF NOT EXISTS medicine_units (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        medicine_id INTEGER REFERENCES medicines(id) ON DELETE CASCADE,
        unit_name TEXT NOT NULL,
        conversion_ratio INTEGER NOT NULL,
        is_base_unit BOOLEAN DEFAULT 0
    );

    -- 5. Table Medicine Batches (FEFO Tracking)
    CREATE TABLE IF NOT EXISTS medicine_batches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        medicine_id INTEGER REFERENCES medicines(id) ON DELETE CASCADE,
        batch_number TEXT NOT NULL,
        expired_date TEXT NOT NULL,
        stock_qty INTEGER NOT NULL,
        rack_location TEXT,
        distributor TEXT,
        created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    -- 6. Table Prescriptions (Header)
    CREATE TABLE IF NOT EXISTS prescriptions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        prescription_code TEXT UNIQUE NOT NULL,
        patient_id INTEGER REFERENCES patients(id),
        doctor_id INTEGER REFERENCES users(id),
        status TEXT CHECK (status IN ('pending', 'preparing', 'completed', 'cancelled')) DEFAULT 'pending',
        is_cito BOOLEAN DEFAULT 0,
        prescription_type TEXT DEFAULT 'standard',
        notes TEXT,
        cancelled_by INTEGER REFERENCES users(id),
        cancelled_at TEXT,
        cancellation_reason TEXT,
        created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    -- 7. Table Prescription Items (Detail)
    CREATE TABLE IF NOT EXISTS prescription_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        prescription_id INTEGER REFERENCES prescriptions(id) ON DELETE CASCADE,
        medicine_id INTEGER REFERENCES medicines(id),
        unit_selected TEXT NOT NULL,
        quantity_input INTEGER NOT NULL,
        quantity_base_unit INTEGER NOT NULL,
        dosage_instruction TEXT NOT NULL,
        is_racikan BOOLEAN DEFAULT 0,
        racikan_name TEXT,
        notes TEXT,
        unit_sell_price INTEGER DEFAULT NULL CHECK (unit_sell_price IS NULL OR unit_sell_price >= 0)
    );

    -- 8. Table Prescription Item Batches (BPOM Drug Recall & Batch Traceability)
    CREATE TABLE IF NOT EXISTS prescription_item_batches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        prescription_item_id INTEGER NOT NULL REFERENCES prescription_items(id) ON DELETE CASCADE,
        batch_id INTEGER NOT NULL REFERENCES medicine_batches(id),
        batch_number TEXT NOT NULL,
        expired_date TEXT NOT NULL,
        dispensed_qty INTEGER NOT NULL CHECK (dispensed_qty > 0),
        pharmacist_id INTEGER REFERENCES users(id),
        created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
  `);

  const hasCol = (table, col) =>
    db.pragma(`table_info(${table})`).some((c) => c.name === col);

  const currentVersion = db.pragma('user_version', { simple: true });
  if (
    currentVersion >= CURRENT_SCHEMA_VERSION &&
    hasCol('medicines', 'buy_price') &&
    hasCol('medicines', 'sell_price') &&
    hasCol('prescription_items', 'unit_sell_price')
  ) {
    return;
  }

  // Versioned, atomic schema & index migration (runs once per DB version; fails fast on error)
  const runMigration = db.transaction(() => {
    if (!hasCol('users', 'is_active')) db.exec('ALTER TABLE users ADD COLUMN is_active INTEGER DEFAULT 1');
    if (!hasCol('users', 'phone')) db.exec('ALTER TABLE users ADD COLUMN phone TEXT');
    if (!hasCol('users', 'sip_number')) db.exec('ALTER TABLE users ADD COLUMN sip_number TEXT');
    if (!hasCol('users', 'token_version')) db.exec('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1');

    if (!hasCol('prescriptions', 'cancellation_reason')) db.exec('ALTER TABLE prescriptions ADD COLUMN cancellation_reason TEXT');
    if (!hasCol('prescriptions', 'cancelled_by')) db.exec('ALTER TABLE prescriptions ADD COLUMN cancelled_by INTEGER REFERENCES users(id)');
    if (!hasCol('prescriptions', 'cancelled_at')) db.exec('ALTER TABLE prescriptions ADD COLUMN cancelled_at TEXT');
    if (!hasCol('prescriptions', 'prescription_type')) db.exec("ALTER TABLE prescriptions ADD COLUMN prescription_type TEXT DEFAULT 'standard'");

    if (!hasCol('medicines', 'bpom_nie')) db.exec('ALTER TABLE medicines ADD COLUMN bpom_nie TEXT');
    if (!hasCol('medicines', 'barcode')) db.exec('ALTER TABLE medicines ADD COLUMN barcode TEXT');
    if (!hasCol('medicines', 'buy_price')) db.exec('ALTER TABLE medicines ADD COLUMN buy_price INTEGER NOT NULL DEFAULT 0 CHECK (buy_price >= 0)');
    if (!hasCol('medicines', 'sell_price')) db.exec('ALTER TABLE medicines ADD COLUMN sell_price INTEGER NOT NULL DEFAULT 0 CHECK (sell_price >= 0)');
    if (!hasCol('prescription_items', 'unit_sell_price')) {
      db.exec('ALTER TABLE prescription_items ADD COLUMN unit_sell_price INTEGER DEFAULT NULL CHECK (unit_sell_price IS NULL OR unit_sell_price >= 0)');
    }

    // Recreate view so existing databases pick up buy_price, sell_price, and sargable expired_date comparison
    db.exec(`
      DROP VIEW IF EXISTS v_medicine_sellable_stock;
      CREATE VIEW v_medicine_sellable_stock AS
      SELECT
          m.id AS medicine_id,
          m.code,
          m.name,
          m.category,
          m.base_unit,
          m.min_stock_alert,
          m.rack_location,
          m.contraindications,
          m.bpom_nie,
          m.barcode,
          m.buy_price,
          m.sell_price,
          COALESCE(SUM(CASE WHEN b.expired_date >= date('now', '+7 hours') THEN b.stock_qty ELSE 0 END), 0) AS sellable_stock,
          COALESCE(SUM(CASE WHEN b.expired_date < date('now', '+7 hours') THEN b.stock_qty ELSE 0 END), 0) AS expired_stock,
          COALESCE(SUM(b.stock_qty), 0) AS physical_stock
      FROM medicines m
      LEFT JOIN medicine_batches b ON m.id = b.medicine_id
      GROUP BY m.id;
    `);

    // Normalize legacy CURRENT_TIMESTAMP ('YYYY-MM-DD HH:MM:SS') rows to canonical UTC ISO-8601
    // so ORDER BY created_at DESC and half-open sargable range predicates are 100% consistent
    for (const tbl of ['users', 'patients', 'medicines', 'medicine_batches', 'prescriptions', 'prescription_item_batches']) {
      db.exec(`
        UPDATE ${tbl}
        SET created_at = REPLACE(created_at, ' ', 'T') || '.000Z'
        WHERE created_at IS NOT NULL AND created_at NOT LIKE '%T%';
      `);
    }

    // Replace suboptimal indexes & create covering / partial indexes verified via EXPLAIN QUERY PLAN
    db.exec(`
      DROP INDEX IF EXISTS idx_batches_med_fefo;
      DROP INDEX IF EXISTS idx_prescriptions_patient;

      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_nocase ON users(LOWER(email));
      CREATE INDEX IF NOT EXISTS idx_users_role_active ON users(role, is_active, id);
      CREATE INDEX IF NOT EXISTS idx_patients_name ON patients(name);
      CREATE INDEX IF NOT EXISTS idx_medicines_cat_name ON medicines(category, name);
      CREATE INDEX IF NOT EXISTS idx_medicines_barcode ON medicines(barcode) WHERE barcode IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_units_med_ratio ON medicine_units(medicine_id, conversion_ratio DESC);

      -- Partial active-stock indexes eliminate TEMP B-TREE sorts in FEFO & expiry monitoring
      CREATE INDEX IF NOT EXISTS idx_batches_med_active_fefo ON medicine_batches(medicine_id, expired_date ASC, id ASC) WHERE stock_qty > 0;
      CREATE INDEX IF NOT EXISTS idx_batches_active_expiry ON medicine_batches(expired_date ASC, id ASC) WHERE stock_qty > 0;
      CREATE INDEX IF NOT EXISTS idx_batches_created_at ON medicine_batches(created_at DESC, id DESC);

      -- Prescription & BPOM traceability time-range + covering indexes
      CREATE INDEX IF NOT EXISTS idx_prescriptions_status_created ON prescriptions(status, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_prescriptions_created_at ON prescriptions(created_at DESC, id DESC);
      CREATE INDEX IF NOT EXISTS idx_prescriptions_patient_created ON prescriptions(patient_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_prescriptions_doctor ON prescriptions(doctor_id);
      CREATE INDEX IF NOT EXISTS idx_prescription_items_rx ON prescription_items(prescription_id);
      CREATE INDEX IF NOT EXISTS idx_prescription_items_med ON prescription_items(medicine_id);
      CREATE INDEX IF NOT EXISTS idx_prescription_item_batches_item ON prescription_item_batches(prescription_item_id);
      CREATE INDEX IF NOT EXISTS idx_pib_batch_qty ON prescription_item_batches(batch_id, dispensed_qty);
      CREATE INDEX IF NOT EXISTS idx_pib_created_at ON prescription_item_batches(created_at DESC, prescription_item_id, dispensed_qty);
    `);

    db.pragma(`user_version = ${CURRENT_SCHEMA_VERSION}`);
  });

  runMigration.immediate();
}

initSchema();

module.exports = db;
