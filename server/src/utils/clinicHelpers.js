// Single source of truth for backend clinic metadata, inventory thresholds & WIB date/range math.
// ponytail: env-backed config; migrate to a clinic_settings DB table only when multi-branch management is needed.

const MS_PER_DAY = 86_400_000;
const WIB_TIMEZONE = process.env.CLINIC_TZ || 'Asia/Jakarta';
const WIB_OFFSET_HOURS = 7;

const CLINIC = Object.freeze({
  name: process.env.CLINIC_NAME || 'Klinik El Medika',
  upper: (process.env.CLINIC_NAME || 'Klinik El Medika').toUpperCase(),
  address:
    process.env.CLINIC_ADDRESS ||
    'Jl. H. Komarudin, Rajabasa Raya, Bandar Lampung · Telp: 0857-8332-3019',
  nearExpiryDays: Number(process.env.NEAR_EXPIRY_DAYS) || 60,
  criticalExpiryDays: Number(process.env.CRITICAL_EXPIRY_DAYS) || 30,
  defaultMinStock: 10,
  defaultRack: 'Rak Utama',
  defaultDistributor: 'Supplier Utama'
});

const EXTERNAL_MEDICINE_PATTERN =
  /\b(salep|krim|cream|gel|tetes\s*mata|tetes\s*telinga|eye\s*drop|ear\s*drop|obat\s*luar|minyak\s*kayu\s*putih|koyo|plester|betadine|antiseptik|lotion|bedak|inhaler|spray|topikal|insto|rohto|salonpas)\b/i;

const WIB_ISO_DATE_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: WIB_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

function getTodayWib() {
  return WIB_ISO_DATE_FMT.format(new Date());
}

function addDaysYmd(yyyyMmDd, days) {
  const d = new Date(`${yyyyMmDd}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function wibDateToUtcStart(yyyyMmDd) {
  const sign = WIB_OFFSET_HOURS >= 0 ? '+' : '-';
  const hh = String(Math.abs(WIB_OFFSET_HOURS)).padStart(2, '0');
  return new Date(`${yyyyMmDd}T00:00:00.000${sign}${hh}:00`).toISOString();
}

function computeDaysUntilExpiryWIB(expiredDateStr, todayWib = getTodayWib()) {
  if (!expiredDateStr) return 9999;
  const expMs = Date.parse(`${String(expiredDateStr).slice(0, 10)}T00:00:00Z`);
  const todayMs = Date.parse(`${todayWib}T00:00:00Z`);
  if (!Number.isFinite(expMs) || !Number.isFinite(todayMs)) return 9999;
  return Math.round((expMs - todayMs) / MS_PER_DAY);
}

/**
 * Builds a sargable half-open UTC ISO range [startUtc, endUtc) for a WIB period
 * so SQLite can seek directly on created_at indexes without wrapping columns in DATE()/strftime().
 */
function buildSargableDateFilter(dateColumn, period, targetDate, startDate, endDate) {
  if (period === 'all' && !(startDate && endDate)) {
    return { clause: '', params: [] };
  }

  let startYmd = targetDate;
  let endExclusiveYmd = addDaysYmd(targetDate, 1);

  if (startDate && endDate) {
    startYmd = startDate;
    endExclusiveYmd = addDaysYmd(endDate, 1);
  } else if (period === 'weekly') {
    startYmd = addDaysYmd(targetDate, -6);
  } else if (period === 'monthly') {
    const [y, m] = targetDate.split('-').map(Number);
    startYmd = `${y}-${String(m).padStart(2, '0')}-01`;
    endExclusiveYmd = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  }

  return {
    clause: `WHERE ${dateColumn} >= ? AND ${dateColumn} < ?`,
    params: [wibDateToUtcStart(startYmd), wibDateToUtcStart(endExclusiveYmd)]
  };
}

function classifyStockStatus(sellableStock, minAlert = CLINIC.defaultMinStock) {
  const alert = Number(minAlert) || CLINIC.defaultMinStock;
  if (sellableStock <= 0) return 'Habis';
  if (sellableStock <= alert) return 'Kritis';
  if (sellableStock <= alert * 2) return 'Menipis';
  return 'Aman';
}

function isExternalMedicine(category, medicineName = '') {
  if (String(category || '').toLowerCase() === 'salep') return true;
  return EXTERNAL_MEDICINE_PATTERN.test(String(medicineName || ''));
}

function isOtcPrescription(rx) {
  if (!rx) return false;
  return (
    rx.prescription_type === 'otc' ||
    rx.doctor_role === 'apoteker' ||
    String(rx.prescription_code || '').startsWith('APT-') ||
    rx.medical_record_number === 'UMUM'
  );
}

module.exports = {
  MS_PER_DAY,
  WIB_TIMEZONE,
  CLINIC,
  getTodayWib,
  addDaysYmd,
  wibDateToUtcStart,
  computeDaysUntilExpiryWIB,
  buildSargableDateFilter,
  classifyStockStatus,
  isExternalMedicine,
  isOtcPrescription
};
