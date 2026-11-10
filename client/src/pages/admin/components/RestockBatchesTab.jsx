import React from 'react';
import { RefreshCw } from 'lucide-react';

export default function RestockBatchesTab({
  batches,
  openRestock,
  loadAllData
}) {
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 space-y-3 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <div className="font-bold text-xs uppercase tracking-wide text-slate-800">
              Daftar Batch Obat Fisik di Rak
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Pelacakan nomor batch, tanggal kadaluarsa, dan lokasi rak fisik
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => openRestock()}
              className="flex-1 sm:flex-initial px-3.5 py-1.5 bg-[#155ea3] hover:bg-[#0f3d6b] text-white rounded-lg text-xs font-semibold cursor-pointer shadow-xs transition text-center whitespace-nowrap"
            >
              + Tambah Batch Masuk
            </button>
            <button
              type="button"
              onClick={loadAllData}
              className="px-3 py-1.5 text-slate-600 hover:text-slate-900 bg-slate-100 rounded-lg text-xs font-medium cursor-pointer inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        {/* Mobile Card View for Batches */}
        <div className="divide-y divide-slate-100 sm:hidden">
          {batches.map(b => (
            <div key={b.id} className="py-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-slate-900 text-xs">{b.medicine_name}</div>
                <span className="font-semibold text-xs text-[#155ea3] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                  {b.stock_qty} {b.base_unit}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span className="font-mono text-slate-500">#{b.batch_number}</span>
                <span className="bg-slate-100 px-2 py-0.5 rounded text-[10px] font-medium text-slate-700">
                  {b.rack_location || 'Rak Utama'}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 pt-0.5">
                Kadaluarsa: <span className="font-bold text-slate-700">{b.expired_date}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table View */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-slate-800 font-bold uppercase text-[10px] border-y border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Obat</th>
                <th className="py-2.5 px-3">Nomor Batch</th>
                <th className="py-2.5 px-3">Tanggal Expired</th>
                <th className="py-2.5 px-3">Stok Batch</th>
                <th className="py-2.5 px-3">Lokasi Rak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {batches.map(b => (
                <tr key={b.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-bold text-slate-900">{b.medicine_name}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-700">#{b.batch_number}</td>
                  <td className="py-2.5 px-3 font-bold">{b.expired_date}</td>
                  <td className="py-2.5 px-3 font-semibold text-slate-800">{b.stock_qty} {b.base_unit}</td>
                  <td className="py-2.5 px-3">{b.rack_location || 'Rak Utama'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
