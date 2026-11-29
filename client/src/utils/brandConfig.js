/**
 * Single Source of Truth untuk identitas resmi Klinik El Medika.
 */
export const BRAND = {
  name: 'Klinik El Medika',
  upper: 'KLINIK EL MEDIKA',
  subBrand: 'Rumah Sunat Elnara',
  tagline: 'Praktek Dokter & Sunat',
  printTagline: 'Praktek Dokter & Rumah Sunat Modern — SIM Farmasi & Rawat Jalan Terpadu',
  streetAddress: 'Jl. H. Komarudin, Rajabasa Raya, Bandar Lampung',
  phone: '0857-8332-3019',
  address: 'Jl. H. Komarudin, Rajabasa Raya, Bandar Lampung · Telp: 0857-8332-3019',
  sia: 'SIA: 445/028/SIP-A/2026 · APOTEK RAWAT JALAN',
  doctors: ['dr. Andrianus Mooy', 'dr. Puty Annisa Prilina'],
  csvPrefix: 'Rekap_Laporan_Klinik_El_Medika',
};

/**
 * Mencegah duplikasi awalan seperti "Rak: Rak C-03" menjadi "Rak C-03".
 */
export function formatRackLabel(rackLocation) {
  const raw = (rackLocation || 'Rak Utama').trim();
  return /^rak\b/i.test(raw) ? raw : `Rak ${raw}`;
}

/**
 * Format nama dokter/apoteker agar tidak pernah mencetak "dr. Dokter" atau "Dokter: Dokter".
 */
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
