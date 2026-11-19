import React, { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import { ZONE_THEMES, getZoneInfo, getExpiryStatus } from './AdminZoneConfig';

export default function RackDetailModal({
  selectedRackDetail,
  onClose,
  openRestock
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && selectedRackDetail) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedRackDetail, onClose]);

  if (!selectedRackDetail) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rack-detail-modal-title"
        className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] my-auto animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Top Accent Bar */}
        <div className={`h-2 w-full ${ZONE_THEMES[selectedRackDetail.zone]?.accentBar || 'bg-slate-700'}`} />

        {/* Modal Header */}
        <div className="p-3.5 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl ${ZONE_THEMES[selectedRackDetail.zone]?.bgLight || 'bg-slate-100'} border ${ZONE_THEMES[selectedRackDetail.zone]?.badge || 'border-slate-200'} flex items-center justify-center font-black text-base text-slate-800 shrink-0`}>
              {selectedRackDetail.zone}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 id="rack-detail-modal-title" className="text-base sm:text-lg font-black text-slate-900 tracking-tight truncate">
                  Kompartemen {selectedRackDetail.rackName}
                </h3>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 ${ZONE_THEMES[selectedRackDetail.zone]?.badge || 'bg-slate-100'}`}>
                  {getZoneInfo(selectedRackDetail.zone).name}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                {getZoneInfo(selectedRackDetail.zone).desc} • {getZoneInfo(selectedRackDetail.zone).label}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer transition flex items-center gap-1.5 shadow-xs"
              title="Cetak label kompartemen fisik rak ini"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Label Rak</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-3.5 sm:p-6 overflow-y-auto space-y-4 sm:space-y-5 text-xs text-slate-700">
          {/* Printable Shelf Label Card Preview */}
          <div id="print-area" className="p-3.5 sm:p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 space-y-2.5 sm:space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-700 font-bold uppercase tracking-wider">
              <span>Preview Label Kompartemen Fisik Rak</span>
              <span className="text-[#155ea3] font-semibold text-[10px]">Standar Instalasi Farmasi</span>
            </div>

            <div className="bg-white p-3.5 sm:p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
              <div className="space-y-1">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Klinik ALMEDIKA • Depo Farmasi</div>
                <div className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight font-mono">
                  {selectedRackDetail.rackName}
                </div>
                <div className="text-xs font-semibold text-[#155ea3]">
                  {getZoneInfo(selectedRackDetail.zone).name} — {getZoneInfo(selectedRackDetail.zone).label}
                </div>
                <div className="text-[11px] text-slate-500">
                  Instruksi: Simpan pada suhu terkontrol sesuai pedoman Kemenkes/BPOM.
                </div>
              </div>

              <div className="shrink-0 flex flex-col items-center sm:items-end justify-center p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-center">
                <div className="font-mono text-xs tracking-widest text-slate-800 bg-white px-3 py-1 rounded border border-slate-300 font-bold">
                  {selectedRackDetail.rackName.toUpperCase().replace(/\s+/g, '-')}
                </div>
                <div className="text-[9px] text-slate-500 mt-1 uppercase font-semibold">Identifikasi Rak Fisik</div>
              </div>
            </div>
          </div>

          {/* Shelf Summary Stats */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="p-2.5 sm:p-3 bg-slate-50 rounded-xl border border-slate-200 min-w-0 text-center sm:text-left">
              <div className="text-[10px] font-semibold text-slate-500 uppercase truncate">Total SKU</div>
              <div className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">{selectedRackDetail.meds.length} Obat</div>
            </div>
            <div className="p-2.5 sm:p-3 bg-slate-50 rounded-xl border border-slate-200 min-w-0 text-center sm:text-left">
              <div className="text-[10px] font-semibold text-slate-500 uppercase truncate">Total Stok</div>
              <div className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">{selectedRackDetail.totalStock.toLocaleString()} Unit</div>
            </div>
            <div className="p-2.5 sm:p-3 bg-slate-50 rounded-xl border border-slate-200 min-w-0 text-center sm:text-left">
              <div className="text-[10px] font-semibold text-slate-500 uppercase truncate">ED &lt; 60 Hari</div>
              <div className={`text-base sm:text-lg font-extrabold mt-0.5 ${selectedRackDetail.expiringCount > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                {selectedRackDetail.expiringCount} Batch
              </div>
            </div>
          </div>

          {/* Inventory Table for this Rack */}
          <div className="space-y-2">
            <div className="font-bold text-sm text-slate-900 flex items-center justify-between">
              <span>Daftar Seluruh Obat & Batch di Kompartemen Ini:</span>
              <span className="text-xs font-normal text-slate-500">{selectedRackDetail.meds.length} Item</span>
            </div>

            {selectedRackDetail.meds.length === 0 ? (
              <div className="text-center py-8 text-slate-400 italic bg-slate-50 rounded-xl border border-dashed border-slate-200">
                Belum ada obat yang ditempatkan pada rak ini.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Kode & Nama Obat</th>
                      <th className="py-2.5 px-3">Kategori</th>
                      <th className="py-2.5 px-3">Stok & Multi-Satuan</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Rincian Batch</th>
                      <th className="py-2.5 px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {selectedRackDetail.meds.map(med => {
                      const medBatches = selectedRackDetail.batches.filter(b => b.medicine_id === med.id);
                      return (
                        <tr key={med.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3">
                            <span className="font-mono text-[10px] text-slate-500">{med.code}</span>
                            <div className="font-bold text-slate-900">{med.name}</div>
                          </td>
                          <td className="py-2.5 px-3 capitalize">{med.category}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-800">
                            {med.breakdownText || `${med.total_stock} ${med.base_unit}`}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              med.stockStatus === 'Aman' ? 'text-emerald-700 bg-emerald-100/60' :
                              med.stockStatus === 'Menipis' ? 'text-amber-700 bg-amber-100/60' : 'text-rose-700 bg-rose-100/60'
                            }`}>
                              {med.stockStatus || 'Aman'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            {medBatches.length === 0 ? (
                              <span className="text-slate-400 text-[11px] italic">Tidak ada batch</span>
                            ) : (
                              <div className="space-y-1">
                                {medBatches.map(b => {
                                  const expInfo = getExpiryStatus(b.expired_date);
                                  return (
                                    <div key={b.id} className="flex items-center gap-1.5 text-[11px]">
                                      <span className="font-mono text-slate-700 font-semibold">#{b.batch_number}</span>
                                      <span className="text-slate-500">({b.stock_qty} {med.base_unit})</span>
                                      <span className={`px-1 py-0.2 rounded border text-[9px] ${expInfo.color}`}>
                                        {expInfo.label}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                openRestock(med);
                              }}
                              className="px-2.5 py-1 bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-xs font-semibold cursor-pointer transition shadow-2xs"
                            >
                              + Restock
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            Pembaruan stok otomatis tersinkronisasi via Socket.io
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer transition"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
