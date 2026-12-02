import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Printer, ReceiptText, Tag, Scissors } from 'lucide-react';
import { formatDateID, formatDateTimeWIB, formatExpiryShort } from '../../utils/dateUtils';
import {
  BRAND,
  formatDoctorDisplay,
  formatPharmacistDisplay,
  formatRupiah
} from '../../utils/brandConfig';
import { calculateAge, isOtcPrescription } from '../../utils/clinicalUtils';
import Modal from '../ui/Modal';

const GENERIC_DEFAULT_NOTES = new Set([
  'gunakan sesuai aturan pakai.',
  'gunakan sesuai petunjuk dokter.',
  'obat luar - tidak boleh ditelan',
  'obat luar — tidak boleh ditelan'
]);

function formatPharmacistName(name) {
  const cleaned = (name || '').trim();
  return !cleaned || /^apoteker$/i.test(cleaned) ? 'Apoteker Jaga' : cleaned;
}

function hasCustomNote(note) {
  if (!note || typeof note !== 'string') return false;
  const normalized = note.trim().toLowerCase();
  return Boolean(normalized) && !GENERIC_DEFAULT_NOTES.has(normalized);
}

function ThermalReceiptContent({ items, viewMode, paperSize, filterType, showPrice = false }) {
  const is58 = paperSize === '58mm';
  const baseText = is58 ? 'text-[10.5px] leading-[1.32]' : 'text-[11.5px] leading-[1.38]';
  const subText = is58 ? 'text-[9.5px] leading-[1.28]' : 'text-[10px] leading-[1.32]';
  const titleText = is58 ? 'text-[12px]' : 'text-[13.5px]';
  const signaText = is58 ? 'text-[11px]' : 'text-[12px]';
  const paperPadding = is58 ? 'px-3 py-3' : 'px-4 py-3.5';
  const previewWidth = is58 ? 'w-full max-w-[260px]' : 'w-full max-w-[336px]';

  if (items.length === 0) {
    return (
      <div className="p-6 text-center text-sm text-slate-600 bg-white rounded-xl border border-slate-200 max-w-sm mx-auto">
        Tidak ada obat untuk kategori{' '}
        {filterType === 'white' ? 'Obat Dalam (Putih)' : 'Obat Luar (Biru)'}.
      </div>
    );
  }

  const head = items[0];
  const isOtc = isOtcPrescription(head);

  const patientAge = !isOtc && head.patientDateOfBirth ? calculateAge(head.patientDateOfBirth) : null;
  const patientSuffix = [
    patientAge !== null ? `${patientAge} Thn` : null,
    head.patientGender === 'L' ? 'L' : head.patientGender === 'P' ? 'P' : null
  ]
    .filter(Boolean)
    .join('/');

  const printedNow = formatDateTimeWIB(new Date());

  /* MODE 1 (DEFAULT): Struk Penyerahan Obat Ringkas (Standar Thermal Apotek & RS — hemat kertas meski banyak item) */
  if (viewMode === 'receipt') {
    const totalSellPrice = items.reduce((sum, it) => sum + (Number(it.subtotal) || 0), 0);
    const hasUnpricedItem = items.some((it) => (Number(it.unitSellPrice) || 0) <= 0);
    return (
      <div
        className={`thermal-sheet mx-auto bg-white text-slate-950 font-mono border border-slate-300 shadow-md print:shadow-none print:border-0 ${previewWidth} ${paperPadding} ${baseText}`}
      >
        {/* Kop Instalasi Farmasi */}
        <div className="text-center pb-2 border-b-2 border-dashed border-slate-800">
          <div className="flex items-center justify-center gap-2 mb-0.5">
            <img
              src="/logo-badge.webp"
              alt=""
              aria-hidden="true"
              width={24}
              height={24}
              className={`${is58 ? 'w-5 h-5' : 'w-6 h-6'} object-contain shrink-0 grayscale contrast-125`}
            />
            <span className={`font-extrabold tracking-wide uppercase text-slate-950 ${titleText}`}>
              {head.clinicName || BRAND.upper}
            </span>
          </div>
          <div className={`font-bold uppercase tracking-wider text-slate-800 ${subText}`}>
            Instalasi Farmasi · {BRAND.subBrand}
          </div>
          <div className={`text-slate-700 mt-0.5 ${subText}`}>
            {BRAND.streetAddress}
          </div>
          <div className={`text-slate-700 ${subText}`}>
            Telp: {BRAND.phone} · {BRAND.sia}
          </div>
        </div>

        {/* Judul Struk */}
        <div className="py-1.5 text-center border-b-2 border-dashed border-slate-800">
          <div className="font-extrabold uppercase tracking-wider text-slate-950">
            STRUK PENYERAHAN OBAT
          </div>
        </div>

        {/* Blok Data Administrasi & Pasien */}
        <div className="py-2 border-b border-dashed border-slate-700 space-y-0.5">
          <div className="flex justify-between gap-2">
            <span className="text-slate-700 shrink-0">{isOtc ? 'No. Struk' : 'No. Resep'}</span>
            <span className="font-bold text-right tabular-nums">{head.prescriptionCode}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-700 shrink-0">Tanggal</span>
            <span className="font-semibold text-right tabular-nums">
              {formatDateTimeWIB(head.date)}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-700 shrink-0">{isOtc ? 'Pembeli' : 'Pasien'}</span>
            <span className="font-bold text-right">
              {isOtc
                ? 'Pembeli Umum'
                : `${head.patientName}${patientSuffix ? ` (${patientSuffix})` : ''}`}
            </span>
          </div>
          {isOtc ? (
            <div className="flex justify-between gap-2">
              <span className="text-slate-700 shrink-0">Layanan</span>
              <span className="font-semibold text-right">Pembelian Umum</span>
            </div>
          ) : (
            <>
              <div className="flex justify-between gap-2">
                <span className="text-slate-700 shrink-0">No. RM</span>
                <span className="font-semibold text-right tabular-nums">
                  {head.medicalRecordNumber}
                </span>
              </div>
              {head.doctorName && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-700 shrink-0">Dokter</span>
                  <span className="font-semibold text-right">
                    {formatDoctorDisplay(head.doctorName)}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Header Daftar Obat */}
        <div className="py-1 border-b border-dashed border-slate-700 flex items-center justify-between font-bold uppercase tracking-wide text-slate-900">
          <span>Daftar Obat &amp; Pemakaian</span>
          <span className="tabular-nums">{items.length} Item</span>
        </div>

        {/* Rincian Setiap Obat (Ringkas & Padat — nyaman untuk 1 maupun banyak obat) */}
        <div className="divide-y divide-dashed divide-slate-400">
          {items.map((item, idx) => {
            const isBlue = Boolean(item.isExternal);
            const showNote = hasCustomNote(item.notes);
            return (
              <div key={item.itemId ?? `${item.medicineName}-${idx}`} className="py-2 space-y-1 break-inside-avoid">
                {/* Baris 1: Nama Obat & Jumlah */}
                <div className="flex items-start justify-between gap-2 font-bold text-slate-950">
                  <span className="break-words">
                    {idx + 1}. {item.medicineName}
                  </span>
                  <span className="shrink-0 whitespace-nowrap tabular-nums">{item.quantity}</span>
                </div>

                {/* Baris Harga Item (opsional, khusus Struk Obat) */}
                {showPrice && (
                  <div className={`flex flex-wrap items-baseline justify-between gap-x-2 tabular-nums ${subText}`}>
                    {(Number(item.unitSellPrice) || 0) > 0 ? (
                      <>
                        <span className="text-slate-700">
                          {item.quantityBaseUnit} {item.baseUnit} x {formatRupiah(item.unitSellPrice)}
                        </span>
                        <span className="font-bold text-slate-950 shrink-0">
                          {formatRupiah(item.subtotal)}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-slate-600">Harga belum diatur</span>
                        <span className="text-slate-700 shrink-0">-</span>
                      </>
                    )}
                  </div>
                )}

                {/* Penanda Wajib bila Obat Luar (tidak boleh ditelan) */}
                {isBlue && (
                  <div>
                    <span
                      className={`inline-block px-1.5 py-0.5 font-extrabold uppercase tracking-wide bg-slate-950 text-white print:bg-black print:text-white ${subText}`}
                    >
                      OBAT LUAR · JANGAN DITELAN
                    </span>
                  </div>
                )}

                {/* Baris 2: Aturan Pemakaian (ringkas, tegas, mudah dibaca pasien) */}
                <div className={`font-extrabold text-slate-950 ${signaText}`}>
                  <span className="font-semibold text-slate-700">Pakai: </span>
                  <span>{item.dosageInstruction}</span>
                </div>

                {/* Baris 3: Batch & Expired Date (Traceability BPOM) */}
                <div className={`flex flex-wrap items-center justify-between gap-x-2 text-slate-700 ${subText}`}>
                  <span>
                    Batch: <strong className="text-slate-900 tabular-nums">{item.batchNumber}</strong>
                  </span>
                  <span>
                    ED:{' '}
                    <strong className="text-slate-900 tabular-nums">
                      {formatExpiryShort(item.expiredDate)}
                    </strong>
                  </span>
                </div>

                {/* Catatan khusus bila ada */}
                {showNote && (
                  <div className={`text-slate-700 italic ${subText}`}>
                    Ket: {item.notes}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Ringkasan & Akuntabilitas Apoteker */}
        <div className="pt-2 pb-1.5 border-t-2 border-dashed border-slate-800 space-y-0.5">
          {showPrice && (
            <div className="pb-1.5 mb-1 border-b border-dashed border-slate-700 space-y-0.5">
              <div className="flex justify-between gap-2 font-extrabold text-slate-950 tabular-nums">
                <span>TOTAL HARGA OBAT</span>
                <span className="shrink-0">{formatRupiah(totalSellPrice)}</span>
              </div>
              {hasUnpricedItem && (
                <div className={`text-slate-700 ${subText}`}>
                  * Sebagian item belum memiliki harga.
                </div>
              )}
            </div>
          )}
          <div className="flex justify-between gap-2 font-bold">
            <span>Total Item</span>
            <span className="tabular-nums">{items.length} Jenis Obat</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-700 shrink-0">Apoteker</span>
            <span className="font-bold text-right">
              {formatPharmacistName(head.pharmacistSign)}
            </span>
          </div>
          {head.pharmacistSip && (
            <div className={`flex justify-between gap-2 text-slate-700 ${subText}`}>
              <span className="shrink-0">STRA/SIPA</span>
              <span className="text-right break-all">{head.pharmacistSip}</span>
            </div>
          )}
        </div>

        {/* Peringatan Penggunaan & Penyimpanan Obat Standar RS/Apotek */}
        <div className={`py-1.5 border-t border-dashed border-slate-700 text-slate-800 space-y-0.5 ${subText}`}>
          <div className="font-bold uppercase text-slate-950">Perhatian:</div>
          <div>• Minum/gunakan obat sesuai aturan pakai.</div>
          <div>• Simpan di tempat sejuk, kering &amp; jauh dari anak.</div>
        </div>

        {/* Footer Ucapan */}
        <div className={`pt-1.5 border-t-2 border-dashed border-slate-800 text-center space-y-0.5 ${subText}`}>
          <div className="font-extrabold text-slate-950 uppercase tracking-wide">
            Semoga Lekas Sembuh · Terima Kasih
          </div>
          <div className="text-slate-600 tabular-nums">Dicetak: {printedNow}</div>
        </div>
      </div>
    );
  }

  /* MODE 2: Label Tempel Per Obat (Permenkes 73 — siap gunting/sobek untuk tiap plastik klip obat) */
  return (
    <div className={`thermal-labels-wrap mx-auto space-y-4 print:space-y-3 ${previewWidth}`}>
      {items.map((item, idx) => {
        const isBlue = Boolean(item.isExternal);
        return (
          <div key={item.itemId ?? `${item.medicineName}-${idx}`} className="break-inside-avoid">
            <div
              className={`thermal-sheet bg-white text-slate-950 font-mono border-2 shadow-sm print:shadow-none ${
                isBlue
                  ? 'border-[#155ea3] print:border-black'
                  : 'border-slate-800 print:border-black'
              } ${paperPadding} ${baseText}`}
            >
              {/* Header Label */}
              <div className="text-center pb-2 border-b border-dashed border-slate-800">
                <div className={`font-extrabold uppercase tracking-wide text-slate-950 ${titleText}`}>
                  {item.clinicName || BRAND.upper}
                </div>
                <div className={`text-slate-700 ${subText}`}>
                  Instalasi Farmasi · {BRAND.sia}
                </div>
                <div className="mt-1.5">
                  <span
                    className={`inline-block w-full py-0.5 font-extrabold uppercase tracking-wider text-center ${
                      isBlue
                        ? 'bg-[#0f3d6b] text-white print:bg-black print:text-white'
                        : 'border border-slate-900 text-slate-950'
                    } ${subText}`}
                  >
                    {isBlue
                      ? 'OBAT LUAR (BIRU) · JANGAN DITELAN'
                      : 'OBAT DALAM (PUTIH)'}
                  </span>
                </div>
              </div>

              {/* Identitas Pasien & Tanggal */}
              <div className={`py-2 border-b border-dashed border-slate-700 space-y-0.5 ${subText}`}>
                <div className="flex justify-between gap-2">
                  <span>
                    No: <strong className="tabular-nums">{item.prescriptionCode}</strong>
                  </span>
                  <span className="tabular-nums">Tgl: {formatDateID(item.date)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>
                    {isOtc ? 'Pembeli' : 'Pasien'}:{' '}
                    <strong className="text-slate-950">
                      {isOtc ? 'Pembeli Umum' : item.patientName}
                    </strong>
                  </span>
                  {!isOtc && (
                    <span className="tabular-nums">RM: {item.medicalRecordNumber}</span>
                  )}
                </div>
              </div>

              {/* Nama Obat & Aturan Pakai */}
              <div className="py-2 text-center space-y-1">
                <div className={`font-extrabold text-slate-950 ${titleText}`}>
                  {item.medicineName}
                </div>
                <div className="font-bold text-slate-800 tabular-nums">Jumlah: {item.quantity}</div>
                <div className="border-y-2 border-slate-900 py-1.5 my-1">
                  <div className={`font-extrabold text-slate-950 leading-snug ${signaText}`}>
                    {item.dosageInstruction}
                  </div>
                </div>
                {hasCustomNote(item.notes) && (
                  <div className={`italic text-slate-700 ${subText}`}>{item.notes}</div>
                )}
              </div>

              {/* Footer Batch, ED, Apoteker */}
              <div className={`pt-1.5 border-t border-dashed border-slate-800 flex flex-wrap justify-between gap-1 text-slate-800 ${subText}`}>
                <span>
                  Batch: <strong className="tabular-nums">{item.batchNumber}</strong>
                </span>
                <span>
                  ED: <strong className="tabular-nums">{formatExpiryShort(item.expiredDate)}</strong>
                </span>
                <span className="w-full text-center font-bold text-slate-950 pt-0.5">
                  {formatPharmacistDisplay(item.pharmacistSign)}
                </span>
              </div>
            </div>

            {/* Garis Potong antara label */}
            {idx < items.length - 1 && (
              <div className="flex items-center gap-2 pt-3 text-slate-500 text-[10px] font-mono select-none">
                <Scissors className="w-3 h-3 shrink-0" aria-hidden="true" />
                <div className="flex-1 border-b border-dashed border-slate-400" />
                <span>Potong di sini</span>
                <div className="flex-1 border-b border-dashed border-slate-400" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function EtiketModal({ isOpen, onClose, etiketData }) {
  const [viewMode, setViewMode] = useState('receipt'); // 'receipt' | 'labels'
  const [paperSize, setPaperSize] = useState('80mm'); // '80mm' | '58mm'
  const [filterType, setFilterType] = useState('all'); // 'all' | 'white' | 'blue'
  const [showPrice, setShowPrice] = useState(true);
  const [prevSessionKey, setPrevSessionKey] = useState(null);

  // Reset mode/filter cleanly whenever modal opens for a different prescription
  const sessionKey = isOpen && Array.isArray(etiketData) && etiketData[0]
    ? `${etiketData[0].prescriptionCode}-${etiketData.length}`
    : null;
  if (sessionKey && sessionKey !== prevSessionKey) {
    setPrevSessionKey(sessionKey);
    if (viewMode !== 'receipt') setViewMode('receipt');
    if (filterType !== 'all') setFilterType('all');
    if (!showPrice) setShowPrice(true);
  }

  const hasAnyPricedItem = useMemo(
    () => Array.isArray(etiketData) && etiketData.some((it) => (Number(it.unitSellPrice) || 0) > 0),
    [etiketData]
  );
  const effectiveShowPrice = viewMode === 'receipt' && showPrice && hasAnyPricedItem;

  const filteredItems = useMemo(() => {
    if (!Array.isArray(etiketData)) return [];
    // In unified Struk Obat mode, always show all items so nothing is accidentally omitted from the receipt
    if (viewMode === 'receipt') return etiketData;
    return etiketData.filter((item) => {
      if (filterType === 'white') return !item.isExternal;
      if (filterType === 'blue') return Boolean(item.isExternal);
      return true;
    });
  }, [etiketData, viewMode, filterType]);

  // Activate isolated print portal whenever modal is open (works for both button click & Ctrl+P)
  useEffect(() => {
    if (!isOpen || !etiketData) return undefined;
    document.body.classList.add('printing-etiket');
    return () => {
      document.body.classList.remove('printing-etiket');
    };
  }, [isOpen, etiketData]);

  if (!isOpen || !etiketData) return null;

  const handlePrint = () => {
    window.print();
  };

  const printPortal =
    typeof document !== 'undefined'
      ? createPortal(
          <div id="etiket-print-root" data-paper={paperSize} aria-hidden="true">
            <ThermalReceiptContent
              items={filteredItems}
              viewMode={viewMode}
              paperSize={paperSize}
              filterType={filterType}
              showPrice={effectiveShowPrice}
            />
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        titleId="etiket-modal-title"
        title="Cetak Struk Obat"
        icon={
          <div className="w-9 h-9 rounded-xl bg-[#e8f2fc] text-[#155ea3] border border-[#b7d6f4] flex items-center justify-center">
            <ReceiptText className="w-4 h-4" aria-hidden="true" />
          </div>
        }
        maxWidth="max-w-xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-600 hidden sm:inline whitespace-nowrap">
              Siap cetak {paperSize === '80mm' ? 'Thermal 80mm / A4' : 'Thermal 58mm'}
            </span>
            <div className="flex items-center gap-2 ml-auto shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] px-4 py-1.5 text-sm text-slate-700 hover:text-slate-900 font-semibold rounded-xl hover:bg-slate-200/70 transition cursor-pointer whitespace-nowrap"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={handlePrint}
                disabled={filteredItems.length === 0}
                className="min-h-[38px] px-4 py-2 bg-[#155ea3] hover:bg-[#0f3d6b] text-white text-sm font-semibold rounded-xl shadow-xs transition cursor-pointer disabled:opacity-50 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{viewMode === 'receipt' ? 'Cetak Struk' : 'Cetak Label'}</span>
              </button>
            </div>
          </div>
        }
      >
        {/* Print Mode & Paper Width Controls */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Mode Switcher: Struk Obat (Default) vs Label Tempel */}
            <div
              className="inline-flex items-center bg-slate-200/70 p-0.5 rounded-xl border border-slate-200"
              role="group"
              aria-label="Pilih format cetak"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'receipt'}
                onClick={() => setViewMode('receipt')}
                className={`min-h-[32px] px-3 py-1 rounded-lg font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  viewMode === 'receipt'
                    ? 'bg-white text-[#0f3d6b] shadow-2xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <ReceiptText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Struk Obat</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'labels'}
                onClick={() => setViewMode('labels')}
                className={`min-h-[32px] px-3 py-1 rounded-lg font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  viewMode === 'labels'
                    ? 'bg-white text-[#0f3d6b] shadow-2xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <Tag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Label Per Obat</span>
              </button>
            </div>

            {/* Right Controls: Receipt Price Toggle + Paper Width Switcher */}
            <div className="flex items-center gap-2">
              {viewMode === 'receipt' && hasAnyPricedItem && (
                <button
                  type="button"
                  data-testid="toggle-receipt-price"
                  aria-pressed={showPrice}
                  onClick={() => setShowPrice((prev) => !prev)}
                  className={`min-h-[34px] px-3 py-1 rounded-xl font-semibold border transition cursor-pointer whitespace-nowrap ${
                    showPrice
                      ? 'bg-[#155ea3] text-white border-[#155ea3] shadow-2xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {showPrice ? 'Harga: Tampil' : 'Harga: Sembunyi'}
                </button>
              )}

              <div
                className="inline-flex items-center bg-slate-200/70 p-0.5 rounded-xl border border-slate-200"
                role="group"
                aria-label="Pilih lebar kertas thermal"
              >
                {['80mm', '58mm'].map((size) => (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={paperSize === size}
                    onClick={() => setPaperSize(size)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg font-mono font-semibold transition cursor-pointer ${
                      paperSize === size
                        ? 'bg-[#155ea3] text-white shadow-2xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Filter Putih/Biru hanya tampil di mode Label Per Obat (khusus pemakaian 2 kertas stiker warna berbeda) */}
          {viewMode === 'labels' && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70">
              <span className="text-slate-700 font-semibold">Filter Kertas Label:</span>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter tipe label">
                <button
                  type="button"
                  aria-pressed={filterType === 'all'}
                  onClick={() => setFilterType('all')}
                  className={`min-h-[30px] px-2.5 py-0.5 rounded-full font-semibold transition cursor-pointer ${
                    filterType === 'all'
                      ? 'bg-[#155ea3] text-white shadow-2xs'
                      : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  Semua ({etiketData.length})
                </button>
                <button
                  type="button"
                  aria-pressed={filterType === 'white'}
                  onClick={() => setFilterType('white')}
                  className={`min-h-[30px] px-2.5 py-0.5 rounded-full font-semibold transition cursor-pointer ${
                    filterType === 'white'
                      ? 'bg-[#155ea3] text-white shadow-2xs'
                      : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  Obat Dalam (Putih)
                </button>
                <button
                  type="button"
                  aria-pressed={filterType === 'blue'}
                  onClick={() => setFilterType('blue')}
                  className={`min-h-[30px] px-2.5 py-0.5 rounded-full font-semibold transition cursor-pointer ${
                    filterType === 'blue'
                      ? 'bg-[#155ea3] text-white shadow-2xs'
                      : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  Obat Luar (Biru)
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Realistic Paper Preview Surface */}
        <div className="p-4 sm:p-6 bg-slate-200/70">
          <ThermalReceiptContent
            items={filteredItems}
            viewMode={viewMode}
            paperSize={paperSize}
            filterType={filterType}
            showPrice={effectiveShowPrice}
          />
        </div>
      </Modal>

      {printPortal}
    </>
  );
}
