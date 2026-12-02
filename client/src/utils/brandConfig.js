/**
 * Single Source of Truth untuk identitas resmi Klinik El Medika & helper tampilan/ekspor bersama.
 */
export const BRAND = {
  name: 'Klinik El Medika',
  upper: 'KLINIK EL MEDIKA',
  subBrand: 'Rumah Sunat Elnara',
  tagline: 'Praktek Dokter & Sunat',
  city: 'Bandar Lampung',
  streetAddress: 'Jl. H. Komarudin, Rajabasa Raya, Bandar Lampung',
  phone: '0857-8332-3019',
  address: 'Jl. H. Komarudin, Rajabasa Raya, Bandar Lampung · Telp: 0857-8332-3019',
  sia: 'SIA: 445/028/SIP-A/2026',
  doctors: ['dr. Andrianus Mooy', 'dr. Puty Annisa Prilina'],
  csvPrefix: 'Rekap_Laporan_Klinik_El_Medika',
  logisticsCsvPrefix: 'Laporan_Logistik_Klinik_El_Medika'
};

export const ROLE_LABELS = {
  dokter: 'Dokter',
  apoteker: 'Apoteker',
  admin: 'Admin Logistik'
};

export const REPORT_PERIOD_OPTIONS = [
  { id: 'daily', label: 'Harian', shortLabel: 'Harian' },
  { id: 'weekly', label: 'Mingguan', shortLabel: 'Minggu' },
  { id: 'monthly', label: 'Bulanan', shortLabel: 'Bulan' },
  { id: 'all', label: 'Semua Periode', shortLabel: 'Semua' }
];

export function formatReportPeriodLabel(period, selectedDate) {
  if (period === 'daily') return `Harian (${selectedDate})`;
  if (period === 'weekly') return `7 Hari Terakhir s.d. ${selectedDate}`;
  if (period === 'monthly') return `Bulanan (${selectedDate.slice(0, 7)})`;
  return 'Semua Data';
}

export function formatRackLabel(rackLocation) {
  const raw = (rackLocation || 'Rak Utama').trim();
  return /^rak\b/i.test(raw) ? raw : `Rak ${raw}`;
}

export function formatDoctorDisplay(doctorName) {
  const name = (doctorName || 'Dokter').trim();
  if (/^(dr\.|drg\.|apt\.)/i.test(name)) return name;
  if (/^dokter$/i.test(name)) return 'Dokter Jaga';
  if (/^apoteker$/i.test(name)) return 'Apoteker Jaga';
  return `dr. ${name}`;
}

export function formatPharmacistDisplay(pharmacistName) {
  const name = (pharmacistName || 'Apoteker').trim();
  if (/^apt\./i.test(name)) return name;
  if (/^apoteker$/i.test(name)) return 'Apoteker Jaga';
  return `Apoteker: ${name}`;
}

const IDR_FORMATTER = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0
});

export function formatRupiah(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '-';
  return IDR_FORMATTER.format(Math.round(num)).replace(/\u00a0/g, ' ');
}

export function getInitials(name, fallback = 'KM') {
  if (!name) return fallback;
  const parts = String(name)
    .replace(/^(dr\.|drg\.|apt\.|sp\.[a-z]+)/gi, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return fallback;
  return parts.length >= 2
    ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    : parts[0].slice(0, 2).toUpperCase();
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, |, tab/CR) and triggers UTF-8 BOM CSV download.
 */
export function exportToCsv(filename, headers, rows) {
  const sanitize = (val) => {
    if (typeof val === 'number' && Number.isFinite(val)) return String(val);
    if (val === null || val === undefined || val === '') return '"-"';
    const cleaned = Array.from(String(val))
      .filter((ch) => {
        const code = ch.charCodeAt(0);
        return code >= 32 || code === 9 || code === 10 || code === 13;
      })
      .join('')
      .replace(/[\r\n]+/g, ' ')
      .trim();
    if (!cleaned || cleaned === '-') return '"-"';
    const guarded = /^[=+\-@|\t]/.test(cleaned) ? `'${cleaned}` : cleaned;
    return `"${guarded.replaceAll('"', '""')}"`;
  };
  const csvContent = [headers.join(','), ...rows.map((r) => r.map(sanitize).join(','))].join('\n');
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}
