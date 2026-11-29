import React, { useState, useMemo } from 'react';
import { RefreshCw, Plus, Search } from 'lucide-react';
import { formatRackLabel } from '../../../utils/brandConfig';
import { getExpiryStatus } from './AdminZoneConfig';
import PaginationBar from '../../../components/ui/PaginationBar';

const PAGE_SIZE = 15;

export default function RestockBatchesTab({ batches = [], openRestock, loadAllData }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const filteredBatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return batches;
    return batches.filter(
      (b) =>
        b.medicine_name?.toLowerCase().includes(q) ||
        b.batch_number?.toLowerCase().includes(q) ||
        (b.rack_location || '').toLowerCase().includes(q)
    );
  }, [batches, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredBatches.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredBatches.slice(start, start + PAGE_SIZE);
  }, [filteredBatches, safePage]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <h2 className="font-bold text-base text-[#0f3d6b]">
            Daftar Batch Obat Fisik di Rak ({filteredBatches.length})
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Pelacakan nomor batch, tanggal kedaluwarsa (FEFO), dan lokasi rak fisik.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative sm:w-56">
            <Search
              className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Cari batch berdasarkan nama obat, nomor batch, atau rak"
              placeholder="Cari obat / batch / rak..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openRestock()}
              className="flex-1 sm:flex-initial min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-1.5 bg-[#155ea3] hover:bg-[#0f3d6b] text-white rounded-xl text-sm font-semibold cursor-pointer shadow-xs transition whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tambah Batch Masuk</span>
            </button>
            <button
              type="button"
              onClick={loadAllData}
              className="min-h-[38px] px-3.5 py-1.5 text-slate-700 hover:text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5 transition whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4 text-slate-600" aria-hidden="true" />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Card View */}
      <div className="divide-y divide-slate-200 sm:hidden">
        {paginatedRows.length === 0 ? (
          <div className="py-10 text-center text-slate-600 text-sm">
            Tidak ada data batch yang sesuai pencarian.
          </div>
        ) : (
          paginatedRows.map((b) => {
            const expInfo = getExpiryStatus(b.expired_date);
            return (
              <div key={b.id} className="py-3.5 space-y-2 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-slate-900">{b.medicine_name}</div>
                  <span className="font-semibold text-xs text-[#0f3d6b] bg-[#e8f2fc] border border-[#b7d6f4] px-2.5 py-0.5 rounded-full shrink-0 tabular-nums">
                    {b.stock_qty} {b.base_unit}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="font-mono font-semibold text-slate-800">#{b.batch_number}</span>
                  <span className="bg-slate-100 px-2 py-0.5 rounded font-medium text-slate-700">
                    {formatRackLabel(b.rack_location)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <span className="text-slate-600 font-mono tabular-nums">ED: {b.expired_date}</span>
                  <span className={`px-2 py-0.5 rounded border text-xs whitespace-nowrap ${expInfo.color}`}>
                    {expInfo.label}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left text-sm text-slate-700 border-collapse">
          <thead className="bg-slate-50 text-slate-700 font-bold uppercase text-xs border-y border-slate-200">
            <tr>
              <th className="py-3 px-3.5">Obat</th>
              <th className="py-3 px-3.5 whitespace-nowrap">Nomor Batch</th>
              <th className="py-3 px-3.5 whitespace-nowrap">Tanggal Kedaluwarsa</th>
              <th className="py-3 px-3.5 whitespace-nowrap">Stok Batch</th>
              <th className="py-3 px-3.5 whitespace-nowrap">Lokasi Rak</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginatedRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-slate-600 text-sm">
                  Tidak ada data batch yang sesuai pencarian.
                </td>
              </tr>
            ) : (
              paginatedRows.map((b) => {
                const expInfo = getExpiryStatus(b.expired_date);
                return (
                  <tr key={b.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-3.5 font-semibold text-slate-900">{b.medicine_name}</td>
                    <td className="py-3 px-3.5 font-mono text-slate-800 whitespace-nowrap">
                      #{b.batch_number}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {b.expired_date}
                        </span>
                        <span className={`px-2 py-0.5 rounded border text-xs whitespace-nowrap ${expInfo.color}`}>
                          {expInfo.label}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3.5 font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                      {b.stock_qty} {b.base_unit}
                    </td>
                    <td className="py-3 px-3.5 text-slate-700 whitespace-nowrap">
                      {formatRackLabel(b.rack_location)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <PaginationBar
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filteredBatches.length}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
        itemLabel="batch"
      />
    </div>
  );
}
