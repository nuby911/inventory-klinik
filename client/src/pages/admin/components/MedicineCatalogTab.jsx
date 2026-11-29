import React, { useState, useMemo } from 'react';
import { Plus, RefreshCw, Search, ArrowUpDown } from 'lucide-react';
import { formatRackLabel } from '../../../utils/brandConfig';
import { StockStatusBadge } from '../../../components/ui/StatusBadge';
import PaginationBar from '../../../components/ui/PaginationBar';

const PAGE_SIZE = 15;

const STATUS_WEIGHT = {
  Habis: 0,
  Kritis: 1,
  Menipis: 2,
  Aman: 3
};

export default function MedicineCatalogTab({
  medicines,
  searchQuery,
  setSearchQuery,
  selectedCategory,
  setSelectedCategory,
  loadAllData,
  openAddMedModal,
  openEditMedModal,
  openRestock
}) {
  const [sortBy, setSortBy] = useState('name'); // 'name' | 'stock' | 'status'
  const [sortDir, setSortDir] = useState('asc'); // 'asc' | 'desc'
  const [currentPage, setCurrentPage] = useState(1);

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
    setCurrentPage(1);
  };

  const filteredMeds = useMemo(() => {
    const q = searchQuery.toLowerCase();
    const list = medicines.filter((m) => {
      const matchQuery =
        m.name.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        (m.rack_location || '').toLowerCase().includes(q);
      const matchCat =
        selectedCategory === 'Semua' ||
        m.category?.toLowerCase() === selectedCategory.toLowerCase();
      return matchQuery && matchCat;
    });

    const factor = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortBy === 'stock') {
        return ((a.total_stock || 0) - (b.total_stock || 0)) * factor;
      }
      if (sortBy === 'status') {
        const wa = STATUS_WEIGHT[a.stockStatus] ?? 3;
        const wb = STATUS_WEIGHT[b.stockStatus] ?? 3;
        return (wa - wb) * factor;
      }
      return a.name.localeCompare(b.name) * factor;
    });
  }, [medicines, searchQuery, selectedCategory, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredMeds.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedMeds = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredMeds.slice(start, start + PAGE_SIZE);
  }, [filteredMeds, safePage]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Cari obat berdasarkan nama, kode, atau lokasi rak"
              placeholder="Cari obat, kode, rak..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
            />
          </div>

          <div
            className="flex items-center gap-1.5 flex-wrap"
            role="group"
            aria-label="Filter kategori bentuk sediaan"
          >
            {['Semua', 'padat', 'cair', 'salep', 'injeksi'].map((c) => {
              const active = selectedCategory === c;
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedCategory(c);
                    setCurrentPage(1);
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition whitespace-nowrap ${
                    active
                      ? 'bg-[#155ea3] text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {c === 'Semua' ? 'Semua' : c.toUpperCase()}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 w-full lg:w-auto">
          <button
            type="button"
            onClick={loadAllData}
            className="flex-1 lg:flex-initial min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-slate-700 hover:text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl text-sm font-semibold cursor-pointer transition whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4 text-slate-600" aria-hidden="true" />
            <span>Muat Ulang</span>
          </button>
          <button
            type="button"
            onClick={openAddMedModal}
            className="flex-1 lg:flex-initial min-h-[38px] px-4 py-1.5 bg-[#155ea3] hover:bg-[#0f3d6b] text-white text-sm font-semibold rounded-xl cursor-pointer whitespace-nowrap shadow-xs inline-flex items-center justify-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Tambah Obat</span>
          </button>
        </div>
      </div>

      {/* Mobile Card View */}
      <div className="divide-y divide-slate-200 sm:hidden">
        {paginatedMeds.length === 0 ? (
          <div className="py-10 text-center text-slate-600 text-sm">
            Tidak ada obat yang cocok dengan filter pencarian.
          </div>
        ) : (
          paginatedMeds.map((med) => (
            <div key={med.id} className="py-3.5 space-y-2.5 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">{med.name}</div>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <span className="font-mono text-xs text-slate-600">{med.code}</span>
                    <span className="text-xs uppercase font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                      {med.category}
                    </span>
                  </div>
                </div>
                <StockStatusBadge status={med.stockStatus} />
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs space-y-1">
                <div className="flex items-center justify-between text-slate-700">
                  <span className="text-slate-600">Stok Fisik:</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{med.breakdownText}</span>
                </div>
                <div className="flex items-center justify-between text-slate-700">
                  <span className="text-slate-600">Lokasi Rak:</span>
                  <span className="font-medium text-slate-900">
                    {formatRackLabel(med.rack_location)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 gap-2">
                <div className="text-xs text-slate-600 font-mono tabular-nums">
                  Total: {med.total_stock} {med.base_unit}
                </div>
                <div className="flex items-center gap-2">
                  {openEditMedModal && (
                    <button
                      type="button"
                      onClick={() => openEditMedModal(med)}
                      className="min-h-[36px] px-3 py-1 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer transition"
                    >
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openRestock(med)}
                    className="min-h-[36px] px-3 py-1 bg-[#155ea3] hover:bg-[#0f3d6b] text-white rounded-lg text-xs font-semibold cursor-pointer shadow-2xs transition whitespace-nowrap"
                  >
                    + Restock
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table View with Sticky Header & Sorting */}
      <div className="hidden sm:block overflow-x-auto max-h-[640px] overflow-y-auto">
        <table className="w-full text-left text-sm text-slate-700 border-collapse">
          <thead className="sticky top-0 z-10 bg-slate-50 text-slate-700 font-bold uppercase text-xs border-y border-slate-200">
            <tr>
              <th className="py-2 px-3.5">
                <button
                  type="button"
                  onClick={() => toggleSort('name')}
                  className="inline-flex items-center gap-1 min-h-[28px] py-1 hover:text-[#0f3d6b] cursor-pointer uppercase"
                >
                  <span>Kode &amp; Nama Obat</span>
                  <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </th>
              <th className="py-2 px-3 whitespace-nowrap">Kategori &amp; Rak</th>
              <th className="py-2 px-3.5">Konversi Satuan Berjenjang</th>
              <th className="py-2 px-3.5 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('stock')}
                  className="inline-flex items-center gap-1 min-h-[28px] py-1 hover:text-[#0f3d6b] cursor-pointer uppercase"
                >
                  <span>Total Stok</span>
                  <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </th>
              <th className="py-2 px-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('status')}
                  className="inline-flex items-center gap-1 min-h-[28px] py-1 hover:text-[#0f3d6b] cursor-pointer uppercase"
                >
                  <span>Status</span>
                  <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </th>
              <th className="py-2 px-3.5 text-right whitespace-nowrap">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginatedMeds.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-600 text-sm">
                  Tidak ada obat yang cocok dengan filter pencarian.
                </td>
              </tr>
            ) : (
              paginatedMeds.map((med) => (
                <tr key={med.id} className="hover:bg-slate-50/80 transition">
                  <td className="py-3 px-3.5">
                    <div className="font-semibold text-slate-900">{med.name}</div>
                    <div className="font-mono text-xs text-slate-600">{med.code}</div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="text-xs font-semibold uppercase text-slate-800">
                      {med.category}
                    </span>
                    <div className="text-xs text-slate-600 mt-0.5">
                      {formatRackLabel(med.rack_location)}
                    </div>
                  </td>
                  <td className="py-3 px-3.5">
                    <div className="flex flex-wrap items-center gap-1 font-mono text-xs text-slate-700">
                      {med.units &&
                        med.units.map((u, uIdx) => (
                          <React.Fragment key={u.unit_name || uIdx}>
                            <span className="bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 whitespace-nowrap">
                              {u.conversion_ratio > 1
                                ? `1 ${u.unit_name} = ${u.conversion_ratio} ${med.base_unit}`
                                : u.unit_name}
                            </span>
                            {uIdx < med.units.length - 1 && (
                              <span className="text-slate-500" aria-hidden="true">→</span>
                            )}
                          </React.Fragment>
                        ))}
                    </div>
                  </td>
                  <td className="py-3 px-3.5 whitespace-nowrap">
                    <div className="font-semibold text-slate-900 tabular-nums">
                      {med.breakdownText}
                    </div>
                    <div className="text-xs text-slate-600 font-mono mt-0.5 tabular-nums">
                      {med.total_stock} {med.base_unit}
                    </div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <StockStatusBadge status={med.stockStatus} />
                  </td>
                  <td className="py-3 px-3.5 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      {openEditMedModal && (
                        <button
                          type="button"
                          onClick={() => openEditMedModal(med)}
                          className="min-h-[34px] px-3 py-1 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer transition"
                        >
                          Edit
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openRestock(med)}
                        className="min-h-[34px] px-3 py-1 bg-[#155ea3] hover:bg-[#0f3d6b] text-white rounded-lg text-xs font-semibold cursor-pointer transition shadow-2xs whitespace-nowrap"
                      >
                        + Restock
                      </button>
                    </div>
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
        totalItems={filteredMeds.length}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
        itemLabel="obat"
      />
    </div>
  );
}
