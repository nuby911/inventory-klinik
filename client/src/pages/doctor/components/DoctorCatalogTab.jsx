import React, { useState, useMemo } from 'react';
import { Search } from 'lucide-react';
import { formatRackLabel } from '../../../utils/brandConfig';
import { StockStatusBadge } from '../../../components/ui/StatusBadge';
import PaginationBar from '../../../components/ui/PaginationBar';

const PAGE_SIZE = 15;

export default function DoctorCatalogTab({ medicines = [], searchQuery, onSearchChange }) {
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(medicines.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedMeds = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return medicines.slice(start, start + PAGE_SIZE);
  }, [medicines, safePage]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <h2 className="font-bold text-sm text-[#0f3d6b]">
          Katalog Referensi Obat &amp; Sisa Stok Fisik ({medicines.length})
        </h2>
        <div className="relative w-full sm:w-64">
          <Search
            className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Cari obat berdasarkan nama atau kode"
            placeholder="Cari obat..."
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
          />
        </div>
      </div>

      {/* Mobile Card View */}
      <div className="divide-y divide-slate-200 sm:hidden">
        {paginatedMeds.length === 0 ? (
          <div className="py-8 text-center text-slate-600 text-sm">
            Tidak ada obat yang cocok dengan pencarian.
          </div>
        ) : (
          paginatedMeds.map((m) => (
            <div key={m.id} className="py-3.5 space-y-2.5 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">{m.name}</div>
                  <div className="text-xs text-slate-600 mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono">{m.code}</span>
                    <span aria-hidden="true">·</span>
                    <span className="uppercase font-semibold">{m.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRackLabel(m.rack_location)}</span>
                  </div>
                </div>
                <StockStatusBadge status={m.stockStatus} />
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">Stok Fisik:</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {m.breakdownText} ({m.total_stock} {m.base_unit})
                  </span>
                </div>
                {m.contraindications && (
                  <div className="text-rose-800 font-medium">
                    Kontraindikasi: {m.contraindications}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left text-sm text-slate-700 border-collapse">
          <thead className="bg-slate-50 text-slate-700 font-bold uppercase text-xs border-y border-slate-200">
            <tr>
              <th className="py-3 px-3.5">Kode &amp; Nama Obat</th>
              <th className="py-3 px-3 whitespace-nowrap">Bentuk</th>
              <th className="py-3 px-3.5 whitespace-nowrap">Lokasi Rak</th>
              <th className="py-3 px-3.5">Ketersediaan Stok Fisik</th>
              <th className="py-3 px-3.5">Peringatan Kontraindikasi</th>
              <th className="py-3 px-3 text-right whitespace-nowrap">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginatedMeds.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-600">
                  Tidak ada obat yang cocok dengan pencarian.
                </td>
              </tr>
            ) : (
              paginatedMeds.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/80 transition">
                  <td className="py-3 px-3.5">
                    <div className="font-semibold text-slate-900">{m.name}</div>
                    <div className="font-mono text-xs text-slate-600">{m.code}</div>
                  </td>
                  <td className="py-3 px-3 uppercase text-xs font-semibold text-slate-700 whitespace-nowrap">
                    {m.category}
                  </td>
                  <td className="py-3 px-3.5 text-slate-700 font-medium whitespace-nowrap">
                    {formatRackLabel(m.rack_location)}
                  </td>
                  <td className="py-3 px-3.5">
                    <div className="font-semibold text-slate-900 tabular-nums">{m.breakdownText}</div>
                    <div className="text-xs text-slate-600 tabular-nums">
                      Total: {m.total_stock} {m.base_unit}
                    </div>
                  </td>
                  <td className="py-3 px-3.5 text-rose-800 text-xs font-medium">
                    {m.contraindications || '—'}
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    <StockStatusBadge status={m.stockStatus} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <PaginationBar
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={medicines.length}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
        itemLabel="obat"
      />
    </div>
  );
}
