import React, { useState, useMemo } from 'react';
import { Search, Grid, List, ChevronRight, RefreshCw, X } from 'lucide-react';
import {
  ZONES_CONFIG,
  ZONE_THEMES,
  getZoneInfo,
  getExpiryStatus
} from './AdminZoneConfig';
import { StockStatusBadge } from '../../../components/ui/StatusBadge';
import PaginationBar from '../../../components/ui/PaginationBar';

const GRID_PAGE_SIZE = 9;
const TABLE_PAGE_SIZE = 12;

export default function RackLayoutTab({
  loading,
  loadAllData,
  medicines,
  batches,
  kpis,
  openRestock,
  setSelectedRackDetail
}) {
  const [selectedZone, setSelectedZone] = useState('ALL');
  const [rackSearch, setRackSearch] = useState('');
  const [rackFilterStatus, setRackFilterStatus] = useState('all');
  const [rackViewMode, setRackViewMode] = useState('grid');
  const [currentPage, setCurrentPage] = useState(1);

  const rackGroups = useMemo(() => {
    const map = new Map();

    medicines.forEach((m) => {
      const rackName = (m.rack_location || 'Rak Utama').trim();
      if (!map.has(rackName)) {
        const match = rackName.match(/Rak\s*([A-Za-z])/i);
        const zoneKey = match ? match[1].toUpperCase() : 'OTHER';
        map.set(rackName, { rackName, zone: zoneKey, meds: [], batches: [] });
      }
      map.get(rackName).meds.push(m);
    });

    batches.forEach((b) => {
      const rackName = (b.rack_location || 'Rak Utama').trim();
      if (map.has(rackName)) {
        map.get(rackName).batches.push(b);
      } else {
        const match = rackName.match(/Rak\s*([A-Za-z])/i);
        const zoneKey = match ? match[1].toUpperCase() : 'OTHER';
        map.set(rackName, { rackName, zone: zoneKey, meds: [], batches: [b] });
      }
    });

    const list = Array.from(map.values()).map((rack) => {
      rack.meds.sort((a, b) => a.name.localeCompare(b.name));
      rack.batches.sort((a, b) => new Date(a.expired_date) - new Date(b.expired_date));

      const totalStock = rack.meds.reduce((acc, m) => acc + (m.total_stock || 0), 0);
      const hasLowStock = rack.meds.some(
        (m) =>
          m.stockStatus === 'Menipis' ||
          m.stockStatus === 'Kritis' ||
          m.total_stock <= (m.min_stock_alert || 10)
      );
      const expiringBatches = rack.batches.filter(
        (b) => b.expired_date && getExpiryStatus(b.expired_date).days <= 60
      );

      return {
        ...rack,
        totalStock,
        hasLowStock,
        hasExpiringBatch: expiringBatches.length > 0,
        expiringCount: expiringBatches.length
      };
    });

    return list.sort((a, b) => a.rackName.localeCompare(b.rackName, undefined, { numeric: true }));
  }, [medicines, batches]);

  const filteredRacks = useMemo(() => {
    return rackGroups.filter((rack) => {
      if (selectedZone !== 'ALL' && rack.zone !== selectedZone) return false;
      if (rackFilterStatus === 'safe' && (rack.hasLowStock || rack.hasExpiringBatch)) return false;
      if (rackFilterStatus === 'low' && !rack.hasLowStock) return false;
      if (rackFilterStatus === 'expiring' && !rack.hasExpiringBatch) return false;

      if (rackSearch.trim()) {
        const q = rackSearch.toLowerCase();
        const matchRack = rack.rackName.toLowerCase().includes(q);
        const matchMed = rack.meds.some(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.code.toLowerCase().includes(q) ||
            (m.category && m.category.toLowerCase().includes(q))
        );
        const matchBatch = rack.batches.some(
          (b) =>
            b.batch_number.toLowerCase().includes(q) ||
            (b.distributor && b.distributor.toLowerCase().includes(q))
        );
        return matchRack || matchMed || matchBatch;
      }
      return true;
    });
  }, [rackGroups, selectedZone, rackFilterStatus, rackSearch]);

  const pageSize = rackViewMode === 'grid' ? GRID_PAGE_SIZE : TABLE_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(filteredRacks.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRacks = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRacks.slice(start, start + pageSize);
  }, [filteredRacks, safePage, pageSize]);

  const zoneCounts = useMemo(() => {
    const counts = { ALL: rackGroups.length };
    ZONES_CONFIG.forEach((z) => {
      if (z.id !== 'ALL') {
        counts[z.id] = rackGroups.filter((r) => r.zone === z.id).length;
      }
    });
    return counts;
  }, [rackGroups]);

  return (
    <div className="space-y-4">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs min-w-0">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Slot Rak</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {rackGroups.length} <span className="text-sm font-medium text-slate-500">Rak</span>
          </div>
          <div className="text-xs text-slate-600 mt-1">5 Zona Kompartemen</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs min-w-0">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total SKU Tersimpan</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {kpis ? kpis.totalMedicines : medicines.length}{' '}
            <span className="text-sm font-medium text-slate-500">Obat</span>
          </div>
          <div className="text-xs text-slate-600 mt-1 tabular-nums">
            {kpis ? kpis.safeStock : '-'} stok aman
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs min-w-0">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider inline-flex items-center gap-1.5">
            {rackGroups.some((r) => r.hasLowStock) && (
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
            )}
            <span>Rak Butuh Restock</span>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {rackGroups.filter((r) => r.hasLowStock).length}{' '}
            <span className="text-sm font-medium text-slate-500">Rak</span>
          </div>
          <div className="text-xs text-slate-600 mt-1">Stok &lt; batas minimum</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs min-w-0">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider inline-flex items-center gap-1.5">
            {rackGroups.some((r) => r.expiringCount > 0) && (
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" aria-hidden="true" />
            )}
            <span>Batch ED &lt; 60 Hari</span>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {rackGroups.reduce((acc, r) => acc + (r.expiringCount || 0), 0)}{' '}
            <span className="text-sm font-medium text-slate-500">Batch</span>
          </div>
          <div className="text-xs text-slate-600 mt-1">Perlu rotasi FEFO</div>
        </div>
      </div>

      {/* Zona Selector Pills */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#0f3d6b]">
            Filter Zona Kompartemen Fisik
          </h2>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-600 tabular-nums">
              Menampilkan <strong className="text-slate-900">{filteredRacks.length}</strong> dari{' '}
              {rackGroups.length} rak
            </span>
            <button
              type="button"
              onClick={loadAllData}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer transition"
              title="Sinkronisasi data rak"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#155ea3]' : ''}`} aria-hidden="true" />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter zona rak">
          {ZONES_CONFIG.map((zone) => {
            const isSelected = selectedZone === zone.id;
            const count = zoneCounts[zone.id] || 0;
            return (
              <button
                key={zone.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setSelectedZone(zone.id);
                  setCurrentPage(1);
                }}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition inline-flex items-center gap-1.5 border ${
                  isSelected
                    ? 'bg-[#155ea3] text-white border-[#155ea3] shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-blue-50 hover:text-[#0f3d6b]'
                }`}
              >
                <span>{zone.name}</span>
                <span className={isSelected ? 'text-blue-100 font-normal' : 'text-slate-600 font-normal'}>
                  ({zone.label})
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                    isSelected ? 'bg-white text-[#0f3d6b]' : 'bg-slate-200 text-slate-800'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search, Status Filter & View Mode Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="relative w-full sm:flex-1 sm:max-w-md">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Cari kode rak, nama obat, atau nomor batch"
              placeholder="Cari kode rak, nama obat, batch..."
              value={rackSearch}
              onChange={(e) => {
                setRackSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full min-h-[38px] pl-9 pr-8 py-1.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25 transition"
            />
            {rackSearch && (
              <button
                type="button"
                aria-label="Hapus kata kunci pencarian rak"
                onClick={() => {
                  setRackSearch('');
                  setCurrentPage(1);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter status persediaan rak"
            value={rackFilterStatus}
            onChange={(e) => {
              setRackFilterStatus(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full sm:w-auto min-h-[38px] px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-slate-800 text-sm font-medium focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25 cursor-pointer"
          >
            <option value="all">Semua Status Persediaan</option>
            <option value="safe">Stok Aman</option>
            <option value="low">Perlu Restock</option>
            <option value="expiring">Ada Batch ED &lt; 60 Hari</option>
          </select>
        </div>

        <div
          className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 w-full sm:w-auto shrink-0"
          role="group"
          aria-label="Mode tampilan rak"
        >
          <button
            type="button"
            aria-pressed={rackViewMode === 'grid'}
            onClick={() => {
              setRackViewMode('grid');
              setCurrentPage(1);
            }}
            className={`flex-1 sm:flex-initial min-h-[34px] justify-center px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition inline-flex items-center gap-1.5 ${
              rackViewMode === 'grid'
                ? 'bg-white text-[#0f3d6b] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Grid className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Visual Rak</span>
          </button>
          <button
            type="button"
            aria-pressed={rackViewMode === 'table'}
            onClick={() => {
              setRackViewMode('table');
              setCurrentPage(1);
            }}
            className={`flex-1 sm:flex-initial min-h-[34px] justify-center px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition inline-flex items-center gap-1.5 ${
              rackViewMode === 'table'
                ? 'bg-white text-[#0f3d6b] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tabel Data</span>
          </button>
        </div>
      </div>

      {/* Empty State */}
      {filteredRacks.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 mx-auto flex items-center justify-center">
            <Search className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="font-bold text-slate-900 text-sm">
            Tidak ada rak atau obat yang cocok dengan filter
          </div>
          <p className="text-xs text-slate-600 max-w-sm mx-auto">
            Coba ubah kata kunci pencarian, pilih zona kompartemen lain, atau kembalikan filter status ke default.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedZone('ALL');
              setRackSearch('');
              setRackFilterStatus('all');
              setCurrentPage(1);
            }}
            className="min-h-[38px] px-4 py-2 bg-[#155ea3] hover:bg-[#0f3d6b] text-white rounded-xl text-xs font-semibold cursor-pointer transition"
          >
            Reset Semua Filter
          </button>
        </div>
      ) : rackViewMode === 'grid' ? (
        /* Visual Grid Mode */
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {paginatedRacks.map((rack) => {
              const zoneInfo = getZoneInfo(rack.zone);
              const theme = ZONE_THEMES[rack.zone] || ZONE_THEMES.OTHER;

              return (
                <div
                  key={rack.rackName}
                  className={`bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs hover:shadow-md transition flex flex-col ${theme.cardBorder}`}
                >
                  <div className={`h-1.5 w-full ${theme.accentBar}`} />

                  <div className="p-4 pb-3">
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div
                          className={`w-9 h-9 rounded-xl ${theme.bgLight} border ${theme.badge} flex items-center justify-center font-extrabold text-sm shrink-0`}
                        >
                          {rack.zone}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-bold text-sm text-slate-900 tracking-tight truncate">
                            {rack.rackName}
                          </h3>
                          <span className="text-xs font-medium text-slate-600 truncate block">
                            {zoneInfo.label}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        {rack.hasExpiringBatch && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-900 border border-rose-200 whitespace-nowrap tabular-nums">
                            {rack.expiringCount} ED Dekat
                          </span>
                        )}
                        {rack.hasLowStock ? (
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200 whitespace-nowrap">
                            Perlu Restock
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-900 border border-emerald-200 whitespace-nowrap">
                            Stok Aman
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 mt-3 tabular-nums">
                      <span>
                        <strong className="text-slate-900">{rack.meds.length}</strong> SKU Obat
                      </span>
                      <span className="font-medium">
                        Total:{' '}
                        <strong className="text-slate-900">{rack.totalStock.toLocaleString()}</strong> Unit
                      </span>
                    </div>
                  </div>

                  <div className="px-4 pb-4 flex-1 flex flex-col justify-between">
                    <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-0.5">
                      {rack.meds.length === 0 ? (
                        <div className="text-center py-6 text-slate-600 text-xs italic bg-slate-50 rounded-xl border border-dashed border-slate-200">
                          Kompartemen rak ini belum dialokasikan obat.
                        </div>
                      ) : (
                        rack.meds.map((med) => {
                          const medBatches = rack.batches.filter((b) => b.medicine_id === med.id);

                          return (
                            <div
                              key={med.id}
                              className="p-3 bg-slate-50/80 rounded-xl border border-slate-200 space-y-2"
                            >
                              <div className="flex items-start justify-between gap-2 min-w-0">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 font-semibold">
                                      {med.code}
                                    </span>
                                    <span className="text-xs px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700 capitalize">
                                      {med.category}
                                    </span>
                                  </div>
                                  <h4 className="font-semibold text-sm text-slate-900 mt-1 leading-snug break-words">
                                    {med.name}
                                  </h4>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => openRestock(med)}
                                  className="min-h-[32px] px-2.5 py-1 bg-white hover:bg-[#e8f2fc] text-[#155ea3] border border-[#b7d6f4] rounded-lg text-xs font-semibold cursor-pointer shrink-0 transition whitespace-nowrap"
                                  title={`Restock batch untuk ${med.name}`}
                                >
                                  + Restock
                                </button>
                              </div>

                              <div className="flex items-center justify-between text-xs pt-1.5 border-t border-slate-200/70 gap-2">
                                <span className="font-semibold text-slate-800 truncate tabular-nums">
                                  {med.breakdownText || `${med.total_stock} ${med.base_unit}`}
                                </span>
                                <StockStatusBadge status={med.stockStatus || 'Aman'} />
                              </div>

                              {medBatches.length > 0 && (
                                <div className="space-y-1.5 pt-1.5 border-t border-slate-200/60">
                                  <div className="text-xs font-semibold text-slate-600 flex items-center justify-between">
                                    <span>Batch Aktif ({medBatches.length})</span>
                                    <span className="font-mono text-slate-600">FEFO</span>
                                  </div>
                                  <div className="space-y-1">
                                    {medBatches.map((b) => {
                                      const expInfo = getExpiryStatus(b.expired_date);
                                      return (
                                        <div
                                          key={b.id}
                                          className="flex items-center justify-between text-xs bg-white px-2.5 py-1 rounded-lg border border-slate-200 gap-2 min-w-0"
                                        >
                                          <div className="flex items-center gap-1.5 min-w-0 flex-1 truncate">
                                            <span className="font-mono text-slate-800 font-semibold truncate">
                                              #{b.batch_number}
                                            </span>
                                            <span className="text-slate-600 shrink-0 tabular-nums">
                                              ({b.stock_qty} {med.base_unit})
                                            </span>
                                          </div>
                                          <span
                                            className={`px-1.5 py-0.5 rounded border text-xs shrink-0 whitespace-nowrap ${expInfo.color}`}
                                          >
                                            {expInfo.shortLabel}
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-200 flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-600">Kompartemen Farmasi</span>
                      <button
                        type="button"
                        onClick={() => setSelectedRackDetail(rack)}
                        className="min-h-[34px] px-3 py-1 text-xs font-semibold text-[#155ea3] hover:text-[#0f3d6b] hover:bg-[#e8f2fc] rounded-lg transition inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <span>Detail &amp; Label</span>
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 px-4 pb-3 pt-1 shadow-2xs">
            <PaginationBar
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={filteredRacks.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              itemLabel="rak"
            />
          </div>
        </div>
      ) : (
        /* Tabular Table Mode */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden p-4 space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-700 border-collapse">
              <thead className="bg-slate-50 border-y border-slate-200 text-slate-700 font-bold uppercase text-xs tracking-wider">
                <tr>
                  <th className="py-3 px-3 whitespace-nowrap">Kompartemen Rak</th>
                  <th className="py-3 px-3 whitespace-nowrap">Zona</th>
                  <th className="py-3 px-3">Kode &amp; Nama Obat</th>
                  <th className="py-3 px-3 whitespace-nowrap">Kategori</th>
                  <th className="py-3 px-3">Stok &amp; Multi-Satuan</th>
                  <th className="py-3 px-3 whitespace-nowrap">Status</th>
                  <th className="py-3 px-3">Batch &amp; ED</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedRacks.flatMap((rack) => {
                  const zoneInfo = getZoneInfo(rack.zone);
                  const theme = ZONE_THEMES[rack.zone] || ZONE_THEMES.OTHER;

                  if (rack.meds.length === 0) {
                    return (
                      <tr key={rack.rackName} className="hover:bg-slate-50">
                        <td className="py-3 px-3 font-bold text-slate-900 whitespace-nowrap">
                          {rack.rackName}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded text-xs font-semibold border ${theme.badge}`}>
                            {zoneInfo.name}
                          </span>
                        </td>
                        <td colSpan={5} className="py-3 px-3 text-slate-600 italic text-xs">
                          Belum ada obat dialokasikan di rak ini
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedRackDetail(rack)}
                            className="px-2.5 py-1 text-[#155ea3] hover:text-[#0f3d6b] font-semibold text-xs cursor-pointer"
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  }

                  return rack.meds.map((med, mIdx) => {
                    const medBatches = rack.batches.filter((b) => b.medicine_id === med.id);

                    return (
                      <tr key={`${rack.rackName}-${med.id}`} className="hover:bg-slate-50">
                        <td className="py-3 px-3 whitespace-nowrap">
                          {mIdx === 0 ? (
                            <div>
                              <span className="font-bold text-slate-900">{rack.rackName}</span>
                              <div className="text-xs text-slate-600">{rack.meds.length} SKU</div>
                            </div>
                          ) : (
                            <span className="text-slate-600 font-mono text-xs">↳ {rack.rackName}</span>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded text-xs font-semibold border ${theme.badge}`}>
                            {zoneInfo.name}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-mono text-xs text-slate-600">{med.code}</div>
                          <div className="font-semibold text-slate-900">{med.name}</div>
                        </td>
                        <td className="py-3 px-3 capitalize whitespace-nowrap">{med.category}</td>
                        <td className="py-3 px-3 font-semibold text-slate-900 tabular-nums">
                          {med.breakdownText || `${med.total_stock} ${med.base_unit}`}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <StockStatusBadge status={med.stockStatus || 'Aman'} />
                        </td>
                        <td className="py-3 px-3">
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
                                    <span className="font-mono text-slate-800">#{b.batch_number}</span>
                                    <span className="text-slate-600 tabular-nums">
                                      ({b.stock_qty} {med.base_unit})
                                    </span>
                                    <span className={`px-1.5 py-0.5 rounded border text-xs ${expInfo.color}`}>
                                      {expInfo.label}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openRestock(med)}
                              className="min-h-[34px] px-2.5 py-1 bg-white hover:bg-[#e8f2fc] text-[#155ea3] border border-[#b7d6f4] rounded-lg text-xs font-semibold cursor-pointer transition whitespace-nowrap"
                            >
                              Restock
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedRackDetail(rack)}
                              className="min-h-[34px] px-2.5 py-1 text-slate-700 hover:text-[#0f3d6b] font-semibold text-xs cursor-pointer"
                            >
                              Detail
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  });
                })}
              </tbody>
            </table>
          </div>

          <PaginationBar
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={filteredRacks.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            itemLabel="rak"
          />
        </div>
      )}
    </div>
  );
}
