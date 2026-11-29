import { getDaysUntilExpiry } from '../../../utils/dateUtils';

export const ZONES_CONFIG = [
  {
    id: 'ALL',
    name: 'Semua Zona',
    label: 'Semua Rak',
    desc: 'Seluruh kompartemen lemari obat',
    badgeBg: 'bg-slate-100 text-slate-800 border-slate-200'
  },
  {
    id: 'A',
    name: 'Zona A',
    label: 'Tablet & Kapsul',
    desc: 'Sediaan oral padat (Analgetik, Antipiretik)',
    badgeBg: 'bg-[#e8f2fc] text-[#0f3d6b] border-[#b7d6f4]'
  },
  {
    id: 'B',
    name: 'Zona B',
    label: 'Antibiotik & Kritis',
    desc: 'Antibiotik, Kardiovaskular, Resep Keras',
    badgeBg: 'bg-sky-100 text-sky-900 border-sky-300'
  },
  {
    id: 'C',
    name: 'Zona C',
    label: 'Sirup & Cairan',
    desc: 'Sediaan sirup, suspensi & drops',
    badgeBg: 'bg-amber-100 text-amber-900 border-amber-300'
  },
  {
    id: 'D',
    name: 'Zona D',
    label: 'Salep & Topikal',
    desc: 'Sediaan salep, krim, gel & luar',
    badgeBg: 'bg-teal-100 text-teal-900 border-teal-300'
  },
  {
    id: 'E',
    name: 'Zona E',
    label: 'Injeksi & Ampul',
    desc: 'Sediaan steril injeksi, vial & infus',
    badgeBg: 'bg-rose-100 text-rose-900 border-rose-300'
  }
];

export function getZoneInfo(zoneLetter) {
  const found = ZONES_CONFIG.find((z) => z.id === zoneLetter);
  return (
    found || {
      id: zoneLetter,
      name: `Zona ${zoneLetter}`,
      label: 'Kompartemen Fisik',
      desc: 'Penyimpanan Obat',
      badgeBg: 'bg-slate-100 text-slate-800 border-slate-200'
    }
  );
}

export const ZONE_THEMES = {
  A: {
    accentBar: 'bg-[#155ea3]',
    cardBorder: 'hover:border-[#155ea3]/50',
    badge: 'bg-[#e8f2fc] text-[#0f3d6b] border-[#b7d6f4]',
    iconColor: 'text-[#155ea3]',
    bgLight: 'bg-[#e8f2fc]/70'
  },
  B: {
    accentBar: 'bg-[#0f3d6b]',
    cardBorder: 'hover:border-sky-400',
    badge: 'bg-sky-50 text-sky-900 border-sky-300',
    iconColor: 'text-[#0f3d6b]',
    bgLight: 'bg-sky-50/70'
  },
  C: {
    accentBar: 'bg-amber-600',
    cardBorder: 'hover:border-amber-300',
    badge: 'bg-amber-50 text-amber-900 border-amber-300',
    iconColor: 'text-amber-800',
    bgLight: 'bg-amber-50/70'
  },
  D: {
    accentBar: 'bg-teal-700',
    cardBorder: 'hover:border-teal-300',
    badge: 'bg-teal-50 text-teal-900 border-teal-300',
    iconColor: 'text-teal-800',
    bgLight: 'bg-teal-50/70'
  },
  E: {
    accentBar: 'bg-rose-700',
    cardBorder: 'hover:border-rose-300',
    badge: 'bg-rose-50 text-rose-900 border-rose-300',
    iconColor: 'text-rose-800',
    bgLight: 'bg-rose-50/70'
  },
  OTHER: {
    accentBar: 'bg-slate-700',
    cardBorder: 'hover:border-slate-300',
    badge: 'bg-slate-100 text-slate-800 border-slate-300',
    iconColor: 'text-slate-700',
    bgLight: 'bg-slate-50'
  }
};

export function getExpiryStatus(dateStr) {
  if (!dateStr) {
    return {
      label: 'Tanpa ED',
      shortLabel: 'No ED',
      color: 'bg-slate-100 text-slate-700 border-slate-300',
      isCritical: false,
      days: 999
    };
  }
  const diffDays = getDaysUntilExpiry(dateStr);

  if (diffDays <= 0) {
    return {
      label: 'Kedaluwarsa',
      shortLabel: 'Expired',
      color: 'bg-rose-100 text-rose-900 border-rose-300 font-bold',
      isCritical: true,
      days: diffDays
    };
  }
  if (diffDays <= 60) {
    return {
      label: `ED ${diffDays} hari`,
      shortLabel: `ED ${diffDays}h`,
      color: 'bg-amber-100 text-amber-900 border-amber-300 font-semibold',
      isCritical: true,
      days: diffDays
    };
  }
  if (diffDays <= 180) {
    return {
      label: `ED ${Math.round(diffDays / 30)} bln`,
      shortLabel: `ED ${Math.round(diffDays / 30)}b`,
      color: 'bg-[#e8f2fc] text-[#0f3d6b] border-[#b7d6f4]',
      isCritical: false,
      days: diffDays
    };
  }
  return {
    label: `ED ${dateStr}`,
    shortLabel: dateStr,
    color: 'bg-slate-50 text-slate-700 border-slate-300',
    isCritical: false,
    days: diffDays
  };
}

export function generateBatchDefaults(med) {
  const currentYear = new Date().getFullYear();
  const nextYearDate = new Date();
  nextYearDate.setFullYear(nextYearDate.getFullYear() + 1);
  const nextYearStr = nextYearDate.toISOString().split('T')[0];

  if (!med) {
    return {
      batch_number: `BCH-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`,
      expired_date: nextYearStr,
      unit_selected: 'Butir',
      quantity_input: 5,
      rack_location: 'Rak Utama'
    };
  }
  const defaultUnit =
    med.units && med.units.length > 0 ? med.units[0].unit_name : med.base_unit;
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return {
    batch_number: `BCH-${(med.code || 'MED').replace('MED-', '')}-${currentYear}-${randomSuffix}`,
    expired_date: nextYearStr,
    unit_selected: defaultUnit,
    quantity_input: 5,
    rack_location: med.rack_location || 'Rak Utama'
  };
}

export function generateMedCode(name = '', cat = 'padat') {
  let prefix = 'MED-TAB-';
  if (cat === 'cair') prefix = 'MED-SYR-';
  if (cat === 'salep') prefix = 'MED-CRM-';
  if (cat === 'injeksi') prefix = 'MED-INJ-';

  const clean = (name || '').replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase();
  const rand = Math.floor(10 + Math.random() * 90);
  return clean ? `MED-${clean}-${rand}` : `${prefix}${rand}`;
}
