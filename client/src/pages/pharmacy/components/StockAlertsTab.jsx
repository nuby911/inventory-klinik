import React, { useState, useMemo } from 'react';
import { Search, PackageSearch, AlertOctagon, AlertTriangle, PackageX } from 'lucide-react';
import { formatRackLabel } from '../../../utils/brandConfig';
import { usePagination } from '../../../hooks/usePagination';
import { StockStatusBadge } from '../../../components/ui/StatusBadge';
import KpiCard from '../../../components/ui/KpiCard';
import PaginationBar from '../../../components/ui/PaginationBar';

const PAGE_SIZE = 15;

export default function StockAlertsTab({ lowStockMeds = [] }) {
  const [stockSearchQuery, setStockSearchQuery] = useState('');
  const [stockStatusFilter, setStockStatusFilter] = useState('all');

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

  const {
    currentPage: safePage,
    setCurrentPage,
    totalPages,
    paginatedItems: paginatedRows
  } = usePagination(filteredStockMeds, PAGE_SIZE);

  const { criticalCount, warningCount, outCount } = useMemo(() => {
    let critical = 0;
    let warning = 0;
    let out = 0;
    for (const m of lowStockMeds) {
      if (m.stockStatus === 'Kritis') critical++;
      else if (m.stockStatus === 'Menipis') warning++;
      if (m.stockStatus === 'Habis' || m.total_stock === 0) out++;
    }
    return { criticalCount: critical, warningCount: warning, outCount: out };
  }, [lowStockMeds]);

  return (
    <div className="space-y-4">
      {/* Summary Cards — Quiet Clinical Neutral KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <KpiCard
          label="Perlu Restock"
          value={lowStockMeds.length}
          unit="Obat"
          subtext="Stok di bawah batas aman"
          icon={PackageSearch}
        />
        <KpiCard
          label="Stok Kritis"
          value={criticalCount}
          subtext="≤ batas minimum klinik"
          icon={AlertOctagon}
          alertTone={criticalCount > 0 ? 'rose' : null}
        />
        <KpiCard
          label="Stok Menipis"
          value={warningCount}
          subtext="Mendekati batas minimum"
          icon={AlertTriangle}
          alertTone={warningCount > 0 ? 'amber' : null}
        />
        <KpiCard
          label="Stok Habis (0)"
          value={outCount}
          subtext="Segera hubungi logistik"
          icon={PackageX}
          alertTone={outCount > 0 ? 'crimson' : null}
        />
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
