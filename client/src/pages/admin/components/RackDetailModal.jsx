import React from 'react';
import { Printer } from 'lucide-react';
import { ZONE_THEMES, getZoneInfo, getExpiryStatus } from './AdminZoneConfig';
import { BRAND } from '../../../utils/brandConfig';
import { StockStatusBadge } from '../../../components/ui/StatusBadge';
import Modal from '../../../components/ui/Modal';

export default function RackDetailModal({ selectedRackDetail, onClose, openRestock }) {
  if (!selectedRackDetail) return null;

  const zoneInfo = getZoneInfo(selectedRackDetail.zone);
  const theme = ZONE_THEMES[selectedRackDetail.zone] || ZONE_THEMES.OTHER;

  return (
    <Modal
      isOpen={Boolean(selectedRackDetail)}
      onClose={onClose}
      titleId="rack-detail-modal-title"
      title={`Kompartemen ${selectedRackDetail.rackName}`}
      subtitle={`${zoneInfo.desc} · ${zoneInfo.label}`}
      topBarClassName={theme.accentBar}
      icon={
        <div
          className={`w-10 h-10 rounded-xl ${theme.bgLight} border ${theme.badge} flex items-center justify-center font-extrabold text-base`}
        >
          {selectedRackDetail.zone}
        </div>
      }
      headerActions={
        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-[36px] px-3.5 py-1.5 bg-[#155ea3] hover:bg-[#0f3d6b] text-white rounded-xl text-xs font-semibold cursor-pointer transition inline-flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
          title="Cetak label kompartemen fisik rak ini"
        >
          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Cetak Label Rak</span>
        </button>
      }
      footer={
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-slate-600">
            Pembaruan stok tersinkronisasi secara real-time
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-900 rounded-xl text-sm font-semibold cursor-pointer transition"
          >
            Tutup
          </button>
        </div>
      }
      maxWidth="max-w-4xl"
    >
      <div className="p-4 sm:p-6 space-y-5 text-sm text-slate-700">
        {/* Printable Shelf Label Card Preview */}
        <div
          id="print-area"
          className="p-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-slate-700 font-bold uppercase tracking-wider">
            <span>Preview Label Kompartemen Fisik Rak</span>
            <span className="text-[#155ea3] font-semibold">Standar Instalasi Farmasi</span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                {BRAND.upper} · Depo Farmasi
              </div>
              <div className="text-2xl font-black text-slate-900 tracking-tight font-mono">
                {selectedRackDetail.rackName}
              </div>
              <div className="text-sm font-semibold text-[#155ea3]">
                {zoneInfo.name} — {zoneInfo.label}
              </div>
              <p className="text-xs text-slate-600">
                Instruksi: Simpan pada suhu terkontrol sesuai pedoman Kemenkes/BPOM.
              </p>
            </div>

            <div className="shrink-0 flex flex-col items-center sm:items-end justify-center p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
              <div className="font-mono text-sm tracking-widest text-slate-900 bg-white px-3 py-1 rounded-lg border border-slate-300 font-bold">
                {selectedRackDetail.rackName.toUpperCase().replace(/\s+/g, '-')}
              </div>
              <span className="text-xs text-slate-600 mt-1 font-medium">Identifikasi Rak Fisik</span>
            </div>
          </div>
        </div>

        {/* Shelf Summary Stats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center sm:text-left">
            <div className="text-xs font-semibold text-slate-600 uppercase">Total SKU</div>
            <div className="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">
              {selectedRackDetail.meds.length} Obat
            </div>
          </div>
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center sm:text-left">
            <div className="text-xs font-semibold text-slate-600 uppercase">Total Stok</div>
            <div className="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">
              {selectedRackDetail.totalStock.toLocaleString()} Unit
            </div>
          </div>
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center sm:text-left">
            <div className="text-xs font-semibold text-slate-600 uppercase inline-flex items-center gap-1.5">
              {selectedRackDetail.expiringCount > 0 && (
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" aria-hidden="true" />
              )}
              <span>ED &lt; 60 Hari</span>
            </div>
            <div className="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">
              {selectedRackDetail.expiringCount} Batch
            </div>
          </div>
        </div>

        {/* Inventory Table for this Rack */}
        <div className="space-y-2.5">
          <div className="font-bold text-sm text-slate-900 flex items-center justify-between">
            <span>Daftar Seluruh Obat &amp; Batch di Kompartemen Ini</span>
            <span className="text-xs font-semibold text-slate-600 tabular-nums">
              {selectedRackDetail.meds.length} Item
            </span>
          </div>

          {selectedRackDetail.meds.length === 0 ? (
            <div className="text-center py-8 text-slate-600 italic bg-slate-50 rounded-xl border border-dashed border-slate-300 text-sm">
              Belum ada obat yang ditempatkan pada rak ini.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-700 border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase text-xs tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3">Kode &amp; Nama Obat</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Stok</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                    <th className="py-2.5 px-3">Rincian Batch</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedRackDetail.meds.map((med) => {
                    const medBatches =
                      selectedRackDetail.batchesByMedId?.get(med.id) ||
                      selectedRackDetail.batches.filter((b) => b.medicine_id === med.id);
                    return (
                      <tr key={med.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs text-slate-600">{med.code}</span>
                            <span className="text-xs px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 capitalize">
                              {med.category}
                            </span>
                          </div>
                          <div className="font-semibold text-slate-900 mt-0.5">{med.name}</div>
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                          {med.breakdownText || `${med.total_stock} ${med.base_unit}`}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <StockStatusBadge status={med.stockStatus || 'Aman'} />
                        </td>
                        <td className="py-2.5 px-3">
                          {medBatches.length === 0 ? (
                            <span className="text-slate-600 text-xs italic">Tidak ada batch</span>
                          ) : (
                            <div className="space-y-1">
                              {medBatches.map((b) => {
                                const expInfo = getExpiryStatus(b.expired_date);
                                return (
                                  <div
                                    key={b.id}
                                    className="flex items-center gap-1.5 text-xs whitespace-nowrap"
                                  >
                                    <span className="font-mono text-slate-800 font-semibold">
                                      #{b.batch_number}
                                    </span>
                                    <span className="text-slate-600 tabular-nums">
                                      ({b.stock_qty} {med.base_unit})
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded border text-xs whitespace-nowrap ${expInfo.color}`}
                                    >
                                      {expInfo.label}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              openRestock(med);
                            }}
                            className="min-h-[34px] px-3 py-1 bg-white hover:bg-[#e8f2fc] text-[#155ea3] border border-[#b7d6f4] rounded-lg text-xs font-semibold cursor-pointer transition whitespace-nowrap"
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
    </Modal>
  );
}
