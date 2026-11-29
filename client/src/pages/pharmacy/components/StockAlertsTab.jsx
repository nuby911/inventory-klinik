import React, { useState, useMemo } from 'react';
import { Search, PackageSearch, AlertOctagon, AlertTriangle, PackageX } from 'lucide-react';
import { formatRackLabel } from '../../../utils/brandConfig';
import { StockStatusBadge } from '../../../components/ui/StatusBadge';
import PaginationBar from '../../../components/ui/PaginationBar';

const PAGE_SIZE = 15;

export default function StockAlertsTab({ lowStockMeds = [] }) {
  const [stockSearchQuery, setStockSearchQuery] = useState('');
  const [stockStatusFilter, setStockStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const filteredStockMeds = useMemo(() => {
    const q = stockSearchQuery.trim().toLowerCase();
    return lowStockMeds.filter((m) => {
      const matchesSearch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        (m.rack_location && m.rack_location.toLowerCase().includes(q));
      const matchesStatus = stockStatusFilter === 'all' || m.stockStatus === stockStatusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [lowStockMeds, stockSearchQuery, stockStatusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredStockMeds.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredStockMeds.slice(start, start + PAGE_SIZE);
  }, [filteredStockMeds, safePage]);

  const criticalCount = lowStockMeds.filter((m) => m.stockStatus === 'Kritis').length;
  const warningCount = lowStockMeds.filter((m) => m.stockStatus === 'Menipis').length;
  const outCount = lowStockMeds.filter(
    (m) => m.stockStatus === 'Habis' || m.total_stock === 0
  ).length;

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">Perlu Restock</div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1 tabular-nums">
              {lowStockMeds.length}{' '}
              <span className="text-sm font-medium text-slate-600">Obat</span>
            </div>
            <p className="text-xs text-slate-600 mt-1">Stok di bawah batas aman</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#e8f2fc] text-[#155ea3] flex items-center justify-center shrink-0">
            <PackageSearch className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-rose-50/50 p-4 rounded-2xl border border-rose-200 shadow-2xs flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-rose-800 uppercase tracking-wider">Stok Kritis</div>
            <div className="text-2xl sm:text-3xl font-bold text-rose-800 mt-1 tabular-nums">
              {criticalCount}
            </div>
            <p className="text-xs text-rose-800 mt-1">≤ batas minimum klinik</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
            <AlertOctagon className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-amber-50/50 p-4 rounded-2xl border border-amber-200 shadow-2xs flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-amber-900 uppercase tracking-wider">Stok Menipis</div>
            <div className="text-2xl sm:text-3xl font-bold text-amber-900 mt-1 tabular-nums">
              {warningCount}
            </div>
            <p className="text-xs text-amber-900 mt-1">Mendekati batas minimum</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">Stok Habis (0)</div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1 tabular-nums">
              {outCount}
            </div>
            <p className="text-xs text-slate-600 mt-1">Segera hubungi logistik</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <PackageX className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
          <div>
            <h2 className="font-bold text-base text-[#0f3d6b]">
              Peringatan Stok Obat Menipis &amp; Kritis
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Daftar sediaan obat farmasi yang berada di bawah batas minimum dan membutuhkan pengadaan.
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
                aria-label="Cari obat berdasarkan nama, kode, atau lokasi rak"
                placeholder="Cari obat / kode / rak..."
                value={stockSearchQuery}
                onChange={(e) => {
                  setStockSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full min-h-[38px] pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
              />
            </div>
            <select
              aria-label="Filter berdasarkan status stok"
              value={stockStatusFilter}
              onChange={(e) => {
                setStockStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="min-h-[38px] text-sm bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-slate-900 font-medium focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
            >
              <option value="all">Semua Status</option>
              <option value="Kritis">Kritis</option>
              <option value="Menipis">Menipis</option>
              <option value="Habis">Habis</option>
            </select>
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="divide-y divide-slate-200 sm:hidden">
          {paginatedRows.length === 0 ? (
            <div className="py-8 text-center text-slate-600 text-sm">
              Tidak ada obat yang berada dalam status peringatan stok.
            </div>
          ) : (
            paginatedRows.map((m) => (
              <div key={m.id} className="py-3.5 space-y-2.5 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900">{m.name}</div>
                    <div className="text-xs text-slate-600 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono">{m.code}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{m.category || '-'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRackLabel(m.rack_location)}</span>
                    </div>
                  </div>
                  <StockStatusBadge status={m.stockStatus} />
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600">Sisa Stok:</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {m.breakdownText} ({m.total_stock} {m.base_unit})
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600">Batas Minimum:</span>
                    <span className="font-medium text-slate-800 tabular-nums">
                      {m.min_stock_alert} {m.base_unit}
                    </span>
                  </div>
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
                <th className="py-3 px-3.5 whitespace-nowrap">Kategori</th>
                <th className="py-3 px-3.5 whitespace-nowrap">Lokasi Rak</th>
                <th className="py-3 px-3.5">Sisa Stok Fisik</th>
                <th className="py-3 px-3.5 whitespace-nowrap">Batas Minimum</th>
                <th className="py-3 px-3.5 text-right whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-600 text-sm">
                    Tidak ada obat yang berada dalam status peringatan stok.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-slate-900">{m.name}</div>
                      <div className="font-mono text-xs text-slate-600">{m.code}</div>
                    </td>
                    <td className="py-3 px-3.5 capitalize text-slate-700 whitespace-nowrap">
                      {m.category || '-'}
                    </td>
                    <td className="py-3 px-3.5 font-medium text-slate-800 whitespace-nowrap">
                      {formatRackLabel(m.rack_location)}
                    </td>
                    <td className="py-3 px-3.5 font-semibold text-slate-900 tabular-nums">
                      {m.breakdownText}{' '}
                      <span className="text-slate-600 font-normal">
                        ({m.total_stock} {m.base_unit})
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-slate-700 whitespace-nowrap tabular-nums">
                      {m.min_stock_alert} {m.base_unit}
                    </td>
                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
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
          totalItems={filteredStockMeds.length}
          pageSize={PAGE_SIZE}
          onPageChange={setCurrentPage}
          itemLabel="obat"
        />
      </div>
    </div>
  );
}
