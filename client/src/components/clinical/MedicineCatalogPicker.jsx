import React, { useMemo } from 'react';
import { Pill, Search, Check } from 'lucide-react';
import { formatRackLabel, formatRupiah } from '../../utils/brandConfig';
import { usePagination } from '../../hooks/usePagination';
import PaginationBar from '../ui/PaginationBar';

const CATEGORY_OPTIONS = [
  { id: 'Semua', label: 'Semua' },
  { id: 'padat', label: 'Tablet' },
  { id: 'cair', label: 'Sirup' },
  { id: 'salep', label: 'Salep' },
  { id: 'injeksi', label: 'Injeksi' }
];

export default function MedicineCatalogPicker({
  title = 'Pilih Obat di Klinik',
  medicines = [],
  loading = false,
  searchQuery = '',
  onSearchChange,
  selectedCategory = 'Semua',
  onCategoryChange,
  selectedItems = [],
  isContraindicated,
  onAddMedicine,
  addLabel = 'Pilih',
  addedLabel = '+ Tambah Lagi',
  searchPlaceholder = 'Cari nama obat, kode, atau rak...',
  pageSize = 10,
  showPrice = false
}) {
  const {
    currentPage: safePage,
    setCurrentPage,
    totalPages,
    paginatedItems: paginatedMeds
  } = usePagination(medicines, pageSize);

  const selectedItemsMap = useMemo(() => {
    const map = new Map();
    for (const item of selectedItems) {
      map.set(item.medicine_id, item);
    }
    return map;
  }, [selectedItems]);

  return (
    <div className="space-y-2.5 sm:space-y-3">
      {/* Header + Search + Category Filter */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 space-y-2.5 sm:space-y-3 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold text-sm text-[#0f3d6b] flex items-center gap-2">
            <Pill className="w-4 h-4 text-[#155ea3] shrink-0" aria-hidden="true" />
            <span>{title}</span>
          </h2>
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            {medicines.length} sediaan
          </span>
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label={title}
            placeholder={searchPlaceholder}
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
          />
        </div>

        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5"
          role="group"
          aria-label="Filter bentuk sediaan"
        >
          {CATEGORY_OPTIONS.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onCategoryChange(cat.id);
                  setCurrentPage(1);
                }}
                className={`shrink-0 whitespace-nowrap min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-[background-color,color,transform] duration-150 active:scale-[0.96] ${
                  active
                    ? 'bg-[#155ea3] text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Paginated Medicine Cards */}
      <div className="space-y-2">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-600 bg-white rounded-2xl border border-slate-200">
            Memuat katalog obat...
          </div>
        ) : paginatedMeds.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600 bg-white rounded-2xl border border-dashed border-slate-300">
            Tidak ada obat yang cocok dengan pencarian.
          </div>
        ) : (
          paginatedMeds.map((med) => {
            const contra = isContraindicated ? isContraindicated(med) : false;
            const selectedItem = selectedItemsMap.get(med.id);
            const isOutOfStock = (med.total_stock ?? 0) <= 0;
            const isLowStock = !isOutOfStock && med.total_stock <= (med.min_stock_alert || 10);

            return (
              <div
                key={med.id}
                className={`bg-white rounded-xl p-3 sm:p-3.5 border transition-colors shadow-2xs ${
                  contra
                    ? 'border-rose-300 bg-rose-50/40'
                    : selectedItem
                    ? 'border-[#155ea3] bg-[#e8f2fc]/40'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 flex items-center gap-1.5 flex-wrap">
                      <span>{med.name}</span>
                      {selectedItem && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e8f2fc] text-[#0f3d6b] border border-[#b7d6f4] text-xs font-semibold tabular-nums">
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>
                            {selectedItem.quantity_input} {selectedItem.unit_selected}
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      <span className="font-mono">{med.code}</span> · {formatRackLabel(med.rack_location)}
                    </div>
                  </div>

                  <span
                    className={`font-mono font-semibold text-xs px-2.5 py-0.5 rounded-lg border shrink-0 tabular-nums ${
                      isOutOfStock
                        ? 'bg-rose-50 text-rose-900 border-rose-200'
                        : isLowStock
                        ? 'bg-amber-50 text-amber-900 border-amber-200'
                        : 'bg-slate-100 text-slate-800 border-slate-200'
                    }`}
                  >
                    {med.total_stock} {med.base_unit}
                  </span>
                </div>

                <div className="mt-2 pt-2 sm:mt-2.5 sm:pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-slate-600 font-medium block truncate">
                      {med.breakdownText || `${med.total_stock} ${med.base_unit}`}
                    </span>
                    {showPrice && (
                      <span className="block mt-0.5 tabular-nums">
                        {(Number(med.sell_price) || 0) > 0 ? (
                          <>
                            <span className="font-semibold text-slate-900">
                              {formatRupiah(med.sell_price)}
                            </span>{' '}
                            <span className="text-slate-500">/{med.base_unit}</span>
                          </>
                        ) : (
                          <span className="text-slate-500">Harga belum diatur</span>
                        )}
                      </span>
                    )}
                  </div>

                  {contra ? (
                    <span className="text-xs font-semibold text-rose-900 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg shrink-0">
                      Kontraindikasi Alergi
                    </span>
                  ) : isOutOfStock ? (
                    <span className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg shrink-0">
                      Stok Kosong
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAddMedicine(med)}
                      className="min-h-[38px] sm:min-h-[34px] px-3.5 sm:px-3 py-1.5 sm:py-1 bg-[#155ea3] hover:bg-[#0f3d6b] text-white rounded-lg font-semibold cursor-pointer transition-[background-color,transform] duration-150 active:scale-[0.96] text-xs shrink-0 whitespace-nowrap"
                    >
                      {selectedItem ? addedLabel : addLabel}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {!loading && medicines.length > pageSize && (
        <div className="bg-white rounded-2xl border border-slate-200 px-4 pb-3 pt-1 shadow-2xs">
          <PaginationBar
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={medicines.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            itemLabel="sediaan"
          />
        </div>
      )}
    </div>
  );
}
