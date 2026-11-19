import React, { useMemo } from 'react';
import { Plus } from 'lucide-react';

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
  const filteredMeds = useMemo(() => {
    return medicines.filter(m => {
      const matchQuery = m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          m.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (m.rack_location || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchCat = selectedCategory === 'Semua' || m.category.toLowerCase() === selectedCategory.toLowerCase();
      return matchQuery && matchCat;
    });
  }, [medicines, searchQuery, selectedCategory]);

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 space-y-3 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
          <input
            type="text"
            placeholder="Cari obat, kode, rak..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full sm:w-56 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-slate-500"
          />
          <div className="flex items-center gap-1 overflow-x-auto pb-1 max-w-full scrollbar-none">
            {['Semua', 'padat', 'cair', 'salep', 'injeksi'].map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setSelectedCategory(c)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition whitespace-nowrap ${
                  selectedCategory === c ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {c === 'Semua' ? 'Semua' : c.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={loadAllData}
            className="flex-1 sm:flex-initial px-3 py-1.5 text-slate-600 hover:text-slate-900 bg-slate-100 rounded-lg text-xs font-medium cursor-pointer text-center"
          >
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={openAddMedModal}
            className="flex-1 sm:flex-initial px-3.5 py-1.5 bg-[#155ea3] hover:bg-[#0f3d6b] text-white text-xs font-semibold rounded-lg cursor-pointer text-center whitespace-nowrap shadow-xs flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Obat</span>
          </button>
        </div>
      </div>

      {/* Mobile Card View for Medicines */}
      <div className="divide-y divide-slate-100 sm:hidden">
        {filteredMeds.map(med => (
          <div key={med.id} className="py-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-bold text-slate-900 text-xs">{med.name}</div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-mono text-[10px] text-slate-500">{med.code}</span>
                  <span className="text-[10px] uppercase font-bold text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded">
                    {med.category}
                  </span>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border shrink-0 ${
                med.stockStatus === 'Aman'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : med.stockStatus === 'Menipis'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}>
                {med.stockStatus}
              </span>
            </div>

            <div className="bg-slate-50 border border-slate-100 rounded-lg p-2 text-[11px] space-y-1">
              <div className="flex items-center justify-between text-slate-700">
                <span className="text-slate-500">Stok Fisik:</span>
                <span className="font-bold text-slate-900">{med.breakdownText}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-slate-500">Lokasi Rak:</span>
                <span className="font-medium text-slate-800">{med.rack_location || 'Rak Utama'}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1 gap-2">
              <div className="text-[10px] text-slate-400 font-mono">
                Total: {med.total_stock} {med.base_unit}
              </div>
              <div className="flex items-center gap-1.5">
                {openEditMedModal && (
                  <button
                    type="button"
                    onClick={() => openEditMedModal(med)}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer active:scale-95 transition-transform"
                  >
                    Edit
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openRestock(med)}
                  className="px-3 py-1.5 bg-[#155ea3] hover:bg-[#0f3d6b] text-white rounded-lg text-xs font-semibold cursor-pointer shadow-2xs active:scale-95 transition-transform"
                >
                  + Restock
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table View */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-600">
          <thead className="bg-slate-50 text-slate-800 font-bold uppercase text-[10px] border-y border-slate-200">
            <tr>
              <th className="py-2.5 px-3">Kode & Nama Obat</th>
              <th className="py-2.5 px-2">Kategori & Rak</th>
              <th className="py-2.5 px-3">Konversi Satuan Berjenjang</th>
              <th className="py-2.5 px-3">Total Stok Fisik</th>
              <th className="py-2.5 px-2">Status</th>
              <th className="py-2.5 px-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium">
            {filteredMeds.map(med => (
              <tr key={med.id} className="hover:bg-slate-50 transition">
                <td className="py-2.5 px-3">
                  <div className="font-bold text-slate-900">{med.name}</div>
                  <div className="font-mono text-[11px] text-slate-400">{med.code}</div>
                </td>
                <td className="py-2.5 px-2">
                  <span className="text-[10px] font-semibold uppercase text-slate-700">{med.category}</span>
                  <div className="text-[11px] text-slate-500 mt-0.5">{med.rack_location || 'Rak Utama'}</div>
                </td>
                <td className="py-2.5 px-3">
                  <div className="flex flex-wrap items-center gap-1 font-mono text-[10px] text-slate-600">
                    {med.units && med.units.map((u, uIdx) => (
                      <React.Fragment key={uIdx}>
                        <span className="bg-slate-100 px-1 py-0.2 rounded border border-slate-200">
                          {u.conversion_ratio > 1 ? `1 ${u.unit_name} = ${u.conversion_ratio} ${med.base_unit}` : u.unit_name}
                        </span>
                        {uIdx < med.units.length - 1 && <span className="text-slate-400">→</span>}
                      </React.Fragment>
                    ))}
                  </div>
                </td>
                <td className="py-2.5 px-3">
                  <div className="font-semibold text-slate-800">{med.breakdownText}</div>
                  <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                    {med.total_stock} {med.base_unit}
                  </div>
                </td>
                <td className="py-2.5 px-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                    med.stockStatus === 'Aman'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : med.stockStatus === 'Menipis'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}>
                    {med.stockStatus}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    {openEditMedModal && (
                      <button
                        type="button"
                        onClick={() => openEditMedModal(med)}
                        className="px-2 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs font-medium cursor-pointer transition"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openRestock(med)}
                      className="px-2.5 py-1 bg-[#155ea3] hover:bg-[#0f3d6b] text-white rounded text-xs font-medium cursor-pointer transition shadow-2xs"
                    >
                      + Restock
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
