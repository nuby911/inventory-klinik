import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Grid, 
  List, 
  ChevronRight, 
  RefreshCw, 
  X 
} from 'lucide-react';
import { 
  ZONES_CONFIG, 
  ZONE_THEMES, 
  getZoneInfo, 
  getExpiryStatus 
} from './AdminZoneConfig';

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
  const [rackFilterStatus, setRackFilterStatus] = useState('all'); // 'all', 'safe', 'low', 'expiring'
  const [rackViewMode, setRackViewMode] = useState('grid'); // 'grid' | 'table'

  const rackGroups = useMemo(() => {
    const map = new Map();

    medicines.forEach(m => {
      const rackName = (m.rack_location || 'Rak Utama').trim();
      if (!map.has(rackName)) {
        const match = rackName.match(/Rak\s*([A-Za-z])/i);
        const zoneKey = match ? match[1].toUpperCase() : 'OTHER';
        map.set(rackName, {
          rackName,
          zone: zoneKey,
          meds: [],
          batches: []
        });
      }
      map.get(rackName).meds.push(m);
    });

    batches.forEach(b => {
      const rackName = (b.rack_location || 'Rak Utama').trim();
      if (map.has(rackName)) {
        map.get(rackName).batches.push(b);
      } else {
        const match = rackName.match(/Rak\s*([A-Za-z])/i);
        const zoneKey = match ? match[1].toUpperCase() : 'OTHER';
        map.set(rackName, {
          rackName,
          zone: zoneKey,
          meds: [],
          batches: [b]
        });
      }
    });

    const list = Array.from(map.values()).map(rack => {
      rack.meds.sort((a, b) => a.name.localeCompare(b.name));
      rack.batches.sort((a, b) => new Date(a.expired_date) - new Date(b.expired_date));

      const totalStock = rack.meds.reduce((acc, m) => acc + (m.total_stock || 0), 0);
      const hasLowStock = rack.meds.some(m => m.stockStatus === 'Menipis' || m.stockStatus === 'Kritis' || m.total_stock <= (m.min_stock_alert || 10));
      
      // Pure calculation using days from getExpiryStatus to avoid Date.now() impure function warning
      const expiringBatches = rack.batches.filter(b => {
        if (!b.expired_date) return false;
        return getExpiryStatus(b.expired_date).days <= 60;
      });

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
    return rackGroups.filter(rack => {
      if (selectedZone !== 'ALL' && rack.zone !== selectedZone) {
        return false;
      }

      if (rackFilterStatus === 'safe' && (rack.hasLowStock || rack.hasExpiringBatch)) return false;
      if (rackFilterStatus === 'low' && !rack.hasLowStock) return false;
      if (rackFilterStatus === 'expiring' && !rack.hasExpiringBatch) return false;

      if (rackSearch.trim()) {
        const q = rackSearch.toLowerCase();
        const matchRack = rack.rackName.toLowerCase().includes(q);
        const matchMed = rack.meds.some(m => 
          m.name.toLowerCase().includes(q) || 
          m.code.toLowerCase().includes(q) ||
          (m.category && m.category.toLowerCase().includes(q))
        );
        const matchBatch = rack.batches.some(b => 
          b.batch_number.toLowerCase().includes(q) ||
          (b.distributor && b.distributor.toLowerCase().includes(q))
        );
        return matchRack || matchMed || matchBatch;
      }

      return true;
    });
  }, [rackGroups, selectedZone, rackFilterStatus, rackSearch]);

  const zoneCounts = useMemo(() => {
    const counts = { ALL: rackGroups.length };
    ZONES_CONFIG.forEach(z => {
      if (z.id !== 'ALL') {
        counts[z.id] = rackGroups.filter(r => r.zone === z.id).length;
      }
    });
    return counts;
  }, [rackGroups]);

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        <div className="space-y-1">
          <div className="inline-block px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[#155ea3] text-[11px] font-semibold tracking-wide">
            Logistik & Instalasi Farmasi
          </div>
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
            Tata Letak Rak & Kompartemen Obat
          </h2>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Pemantauan lokasi fisik kompartemen rak, kapasitas penyimpanan, tanggal kedaluwarsa batch, dan rotasi FEFO obat.
          </p>
        </div>
        <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
          <button
            type="button"
            onClick={loadAllData}
            className="w-full md:w-auto px-3.5 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold cursor-pointer transition flex items-center justify-center gap-1.5 active:scale-[0.98]"
            title="Sinkronisasi data rak"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang Data</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 text-xs">
        <div className="bg-white p-2.5 sm:p-3.5 rounded-xl border border-slate-200 shadow-xs min-w-0">
          <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider truncate">Total Slot Rak</div>
          <div className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">{rackGroups.length} Rak</div>
          <div className="text-[10px] text-slate-500 mt-0.5 truncate">5 Zona Kompartemen</div>
        </div>

        <div className="bg-white p-2.5 sm:p-3.5 rounded-xl border border-slate-200 shadow-xs min-w-0">
          <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider truncate">Total SKU Tersimpan</div>
          <div className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5 truncate">{kpis ? kpis.totalMedicines : medicines.length} Obat</div>
          <div className="text-[10px] text-emerald-600 font-medium mt-0.5 truncate">{kpis ? kpis.safeStock : '-'} stok aman</div>
        </div>

        <div className="bg-white p-2.5 sm:p-3.5 rounded-xl border border-slate-200 shadow-xs min-w-0">
          <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider truncate">Rak Butuh Restock</div>
          <div className="text-lg sm:text-xl font-extrabold text-amber-700 mt-0.5">
            {rackGroups.filter(r => r.hasLowStock).length} Rak
          </div>
          <div className="text-[10px] text-amber-600 font-medium mt-0.5 truncate">Stok &lt; batas minimum</div>
        </div>

        <div className="bg-white p-2.5 sm:p-3.5 rounded-xl border border-slate-200 shadow-xs min-w-0">
          <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider truncate">Batch ED &lt; 60 Hari</div>
          <div className="text-lg sm:text-xl font-extrabold text-rose-700 mt-0.5">
            {rackGroups.reduce((acc, r) => acc + (r.expiringCount || 0), 0)} Batch
          </div>
          <div className="text-[10px] text-rose-600 font-medium mt-0.5 truncate">Perlu rotasi FEFO</div>
        </div>
      </div>

      {/* Zona Selector Pills */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <span className="text-xs font-bold text-slate-700">
            Filter Berdasarkan Zona Kompartemen Fisik:
          </span>
          <span className="text-[11px] text-slate-500">
            Menampilkan <span className="font-bold text-slate-800">{filteredRacks.length}</span> dari {rackGroups.length} rak
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-thin">
          {ZONES_CONFIG.map(zone => {
            const isSelected = selectedZone === zone.id;
            const count = zoneCounts[zone.id] || 0;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => setSelectedZone(zone.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition flex items-center gap-2 border shrink-0 ${
                  isSelected 
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs' 
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>{zone.name}</span>
                <span className="text-[10px] font-normal opacity-75">({zone.label})</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search, Status Filter & View Mode Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white p-2.5 sm:p-3 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 w-full sm:w-auto">
          {/* Search Bar */}
          <div className="relative w-full sm:flex-1 sm:max-w-md">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari kode rak, nama obat, batch..."
              value={rackSearch}
              onChange={(e) => setRackSearch(e.target.value)}
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
            />
            {rackSearch && (
              <button 
                type="button"
                onClick={() => setRackSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Status Filter */}
          <div className="text-xs w-full sm:w-auto">
            <select
              value={rackFilterStatus}
              onChange={(e) => setRackFilterStatus(e.target.value)}
              className="w-full sm:w-auto px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 text-xs font-medium focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="all">Semua Status Persediaan</option>
              <option value="safe">Stok Aman</option>
              <option value="low">Perlu Restock</option>
              <option value="expiring">Ada Batch ED &lt; 60 Hari</option>
            </select>
          </div>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => setRackViewMode('grid')}
            className={`flex-1 sm:flex-initial justify-center px-3 py-1.5 rounded text-xs font-semibold cursor-pointer transition flex items-center gap-1.5 ${
              rackViewMode === 'grid' 
                ? 'bg-white text-indigo-700 shadow-xs' 
                : 'text-slate-600 hover:text-slate-900'
            }`}
            title="Tampilan Visual Rak Kompartemen"
          >
            <Grid className="w-3.5 h-3.5" />
            <span>Visual Rak</span>
          </button>
          <button
            type="button"
            onClick={() => setRackViewMode('table')}
            className={`flex-1 sm:flex-initial justify-center px-3 py-1.5 rounded text-xs font-semibold cursor-pointer transition flex items-center gap-1.5 ${
              rackViewMode === 'table' 
                ? 'bg-white text-indigo-700 shadow-xs' 
                : 'text-slate-600 hover:text-slate-900'
            }`}
            title="Tampilan Tabel Inventori"
          >
            <List className="w-3.5 h-3.5" />
            <span>Tabel Data</span>
          </button>
        </div>
      </div>

      {/* Empty State */}
      {filteredRacks.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
            <Search className="w-6 h-6" />
          </div>
          <div className="font-bold text-slate-800 text-sm">Tidak ada rak atau obat yang cocok dengan filter</div>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Coba ubah kata kunci pencarian, pilih zona kompartemen lain, atau kembalikan filter status ke default.
          </p>
          <button
            type="button"
            onClick={() => { setSelectedZone('ALL'); setRackSearch(''); setRackFilterStatus('all'); }}
            className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold cursor-pointer hover:bg-slate-800 transition"
          >
            Reset Semua Filter
          </button>
        </div>
      ) : rackViewMode === 'grid' ? (
        /* Visual Grid Mode */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
          {filteredRacks.map(rack => {
            const zoneInfo = getZoneInfo(rack.zone);
            const theme = ZONE_THEMES[rack.zone] || ZONE_THEMES.OTHER;

            return (
              <div
                key={rack.rackName}
                className={`bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition flex flex-col ${theme.cardBorder}`}
              >
                {/* Accent Color Bar */}
                <div className={`h-1.5 w-full ${theme.accentBar}`} />

                {/* Card Header */}
                <div className="p-3 sm:p-3.5 pb-2 sm:pb-2.5">
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <div className={`w-8 h-8 rounded-lg ${theme.bgLight} border ${theme.badge} flex items-center justify-center font-black text-sm shrink-0`}>
                        {rack.zone}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-extrabold text-sm text-slate-900 tracking-tight truncate block">
                          {rack.rackName}
                        </h3>
                        <span className="text-[11px] font-medium text-slate-500 truncate block">
                          {zoneInfo.label}
                        </span>
                      </div>
                    </div>

                    {/* Status Badges */}
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {rack.hasExpiringBatch && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-800 border border-rose-200 whitespace-nowrap">
                          {rack.expiringCount} Batch ED Dekat
                        </span>
                      )}
                      {rack.hasLowStock ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
                          Perlu Restock
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
                          Stok Aman
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Shelf Statistics Pill */}
                  <div className="flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100 mt-2">
                    <span className="truncate mr-2"><strong className="text-slate-800">{rack.meds.length}</strong> SKU Obat</span>
                    <span className="shrink-0 font-medium">Total: <strong className="text-slate-800">{rack.totalStock.toLocaleString()}</strong> Unit</span>
                  </div>
                </div>

                {/* Shelf Compartment Contents */}
                <div className="px-3 sm:px-3.5 pb-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1 scrollbar-thin">
                    {rack.meds.length === 0 ? (
                      <div className="text-center py-6 text-slate-400 text-xs italic bg-slate-50 rounded-lg border border-dashed border-slate-200">
                        Kompartemen rak ini belum dialokasikan obat.
                      </div>
                    ) : (
                      rack.meds.map(med => {
                        const medBatches = rack.batches.filter(b => b.medicine_id === med.id);

                        return (
                          <div
                            key={med.id}
                            className="p-2 sm:p-2.5 bg-slate-50/70 hover:bg-slate-100/80 rounded-lg border border-slate-200 transition space-y-1.5"
                          >
                            {/* Medicine Info Row */}
                            <div className="flex items-start justify-between gap-2 min-w-0">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-200 text-slate-700 font-semibold">
                                    {med.code}
                                  </span>
                                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200/60 text-slate-600 capitalize">
                                    {med.category}
                                  </span>
                                </div>
                                <h4 className="font-bold text-xs text-slate-900 mt-0.5 leading-snug break-words">
                                  {med.name}
                                </h4>
                              </div>
                              <button
                                type="button"
                                onClick={() => openRestock(med)}
                                className="px-2 py-1 bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-[11px] font-semibold cursor-pointer shrink-0 transition flex items-center gap-1 shadow-2xs whitespace-nowrap active:scale-95"
                                title={`Restock batch untuk ${med.name}`}
                              >
                                + Restock
                              </button>
                            </div>

                            {/* Stock Quantity & Status */}
                            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200/60 gap-2">
                              <div className="min-w-0 flex-1">
                                <span className="font-bold text-slate-800 text-[11px] sm:text-xs truncate block">
                                  {med.breakdownText || `${med.total_stock} ${med.base_unit}`}
                                </span>
                              </div>
                              <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold shrink-0 whitespace-nowrap ${
                                med.stockStatus === 'Aman' ? 'text-emerald-700 bg-emerald-100/60' :
                                med.stockStatus === 'Menipis' ? 'text-amber-700 bg-amber-100/60' : 'text-rose-700 bg-rose-100/60'
                              }`}>
                                {med.stockStatus || 'Aman'}
                              </span>
                            </div>

                            {/* Active Batches under this Medicine */}
                            {medBatches.length > 0 && (
                              <div className="space-y-1 pt-1.5 border-t border-slate-200/50">
                                <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                                  <span>Batch Aktif ({medBatches.length})</span>
                                  <span className="font-normal text-slate-400 text-[9px]">FEFO</span>
                                </div>
                                <div className="space-y-1">
                                  {medBatches.map(b => {
                                    const expInfo = getExpiryStatus(b.expired_date);
                                    return (
                                      <div
                                        key={b.id}
                                        className="flex items-center justify-between text-[11px] bg-white px-2 py-1 rounded border border-slate-200/80 shadow-2xs gap-1.5 min-w-0"
                                      >
                                        <div className="flex items-center gap-1 min-w-0 flex-1 truncate">
                                          <span className="font-mono text-slate-700 font-semibold text-[10px] sm:text-[11px] truncate">#{b.batch_number}</span>
                                          <span className="text-slate-500 font-medium text-[10px] shrink-0">({b.stock_qty} {med.base_unit})</span>
                                        </div>
                                        <span className={`px-1.5 py-0.2 rounded border text-[9px] sm:text-[10px] shrink-0 whitespace-nowrap font-medium ${expInfo.color}`}>
                                          <span className="hidden sm:inline">{expInfo.label}</span>
                                          <span className="sm:hidden">{expInfo.shortLabel}</span>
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

                  {/* Card Footer: Detail & Label Rack */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400 truncate">Kompartemen Farmasi</span>
                    <button
                      type="button"
                      onClick={() => setSelectedRackDetail(rack)}
                      className="px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <span>Detail</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Tabular Table Mode */
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-2.5 px-3">Kompartemen Rak</th>
                  <th className="py-2.5 px-3">Zona Sediaan</th>
                  <th className="py-2.5 px-3">Kode & Nama Obat</th>
                  <th className="py-2.5 px-3">Kategori</th>
                  <th className="py-2.5 px-3">Total Stok & Multi-Satuan</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Batch & Tanggal Kedaluwarsa</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredRacks.flatMap(rack => {
                  const zoneInfo = getZoneInfo(rack.zone);
                  const theme = ZONE_THEMES[rack.zone] || ZONE_THEMES.OTHER;

                  if (rack.meds.length === 0) {
                    return (
                      <tr key={rack.rackName} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold text-slate-900">{rack.rackName}</td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${theme.badge}`}>
                            {zoneInfo.name} ({zoneInfo.label})
                          </span>
                        </td>
                        <td colSpan={5} className="py-2.5 px-3 text-slate-400 italic">
                          Belum ada obat dialokasikan di rak ini
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedRackDetail(rack)}
                            className="px-2 py-1 text-slate-600 hover:text-indigo-600 font-semibold"
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  }

                  return rack.meds.map((med, mIdx) => {
                    const medBatches = rack.batches.filter(b => b.medicine_id === med.id);

                    return (
                      <tr key={`${rack.rackName}-${med.id}`} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold text-slate-900">
                          {mIdx === 0 ? (
                            <div>
                              <span className="font-extrabold text-slate-900">{rack.rackName}</span>
                              <div className="text-[10px] text-slate-500">{rack.meds.length} SKU</div>
                            </div>
                          ) : (
                            <span className="text-slate-400 font-mono text-[10px]">↳ {rack.rackName}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${theme.badge}`}>
                            {zoneInfo.name}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-mono text-[10px] text-slate-500">{med.code}</div>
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
                                    <span className="font-mono text-slate-700">#{b.batch_number}</span>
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
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openRestock(med)}
                              className="px-2 py-1 bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-xs font-semibold cursor-pointer transition shadow-2xs"
                            >
                              Restock
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedRackDetail(rack)}
                              className="px-2 py-1 text-slate-600 hover:text-slate-900 font-semibold"
                              title="Lihat Detail Rak"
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
        </div>
      )}
    </div>
  );
}
