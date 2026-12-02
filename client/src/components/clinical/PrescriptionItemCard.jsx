import React from 'react';
import { X, Minus, Plus } from 'lucide-react';
import { formatRupiah } from '../../utils/brandConfig';

export default function PrescriptionItemCard({
  item,
  index,
  unitLabel = 'Satuan Ambil',
  qtyLabel = 'Jumlah',
  conversionLabel = 'Konversi Stok',
  signaLabel = 'Aturan Pakai (Signa)',
  signaPresets = [],
  showPrice = false,
  unitSellPrice,
  onUnitChange,
  onQtyChange,
  onQtySet,
  onSignaChange,
  onRemove
}) {
  const idPrefix = `rx-item-${item.medicine_id}-${index}`;
  const resolvedSellPrice = Number(unitSellPrice ?? item.sell_price) || 0;
  const itemSubtotal = resolvedSellPrice * (Number(item.quantity_base_unit) || 0);

  return (
    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center shrink-0 tabular-nums">
            {index + 1}
          </span>
          <span className="font-semibold text-slate-900 text-sm">{item.medicine_name}</span>
          <span className="font-mono text-xs text-slate-600">({item.medicine_code})</span>
        </div>

        <button
          type="button"
          onClick={() => onRemove(index)}
          aria-label={`Hapus ${item.medicine_name} dari resep`}
          title="Hapus item"
          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-4">
          <label
            htmlFor={`${idPrefix}-unit`}
            className="text-xs font-medium text-slate-700 block mb-1"
          >
            {unitLabel}
          </label>
          <select
            id={`${idPrefix}-unit`}
            value={item.unit_selected}
            onChange={(e) => onUnitChange(index, e.target.value)}
            className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-900 text-sm font-medium focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
          >
            {item.availableUnits.map((u) => (
              <option key={u.unit_name} value={u.unit_name}>
                {u.unit_name}
                {u.conversion_ratio > 1 ? ` (${u.conversion_ratio} ${item.base_unit})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-4">
          <label
            htmlFor={`${idPrefix}-qty`}
            className="text-xs font-medium text-slate-700 block mb-1"
          >
            {qtyLabel}
          </label>
          <div className="flex items-center bg-white border border-slate-300 rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => onQtyChange(index, -1)}
              aria-label={`Kurangi jumlah ${item.medicine_name}`}
              className="w-9 h-9 flex items-center justify-center bg-slate-100 text-slate-800 hover:bg-slate-200 transition cursor-pointer shrink-0"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <input
              id={`${idPrefix}-qty`}
              type="number"
              min="1"
              value={item.quantity_input}
              onChange={(e) => onQtySet(index, e.target.value)}
              className="w-full h-9 text-center text-sm font-semibold text-slate-900 tabular-nums focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onQtyChange(index, 1)}
              aria-label={`Tambah jumlah ${item.medicine_name}`}
              className="w-9 h-9 flex items-center justify-center bg-slate-100 text-slate-800 hover:bg-slate-200 transition cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="sm:col-span-4">
          <span className="text-xs font-medium text-slate-700 block mb-1">{conversionLabel}</span>
          <div className="min-h-[38px] bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg text-slate-900 text-sm font-semibold flex items-center justify-center tabular-nums">
            {item.quantity_base_unit} {item.base_unit}
          </div>
        </div>
      </div>

      {showPrice && (
        <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs tabular-nums">
          {resolvedSellPrice > 0 ? (
            <>
              <span className="text-slate-600">
                @ {formatRupiah(resolvedSellPrice)} /{item.base_unit}
              </span>
              <span className="font-bold text-slate-900">{formatRupiah(itemSubtotal)}</span>
            </>
          ) : (
            <span className="text-slate-500">Harga belum diatur</span>
          )}
        </div>
      )}

      <div>
        <label
          htmlFor={`${idPrefix}-signa`}
          className="text-xs font-medium text-slate-700 block mb-1"
        >
          {signaLabel}
        </label>
        <input
          id={`${idPrefix}-signa`}
          type="text"
          value={item.dosage_instruction}
          onChange={(e) => onSignaChange(index, e.target.value)}
          className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-slate-900 text-sm focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
        />
        {signaPresets.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {signaPresets.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => onSignaChange(index, opt)}
                className="min-h-[32px] text-xs bg-white border border-slate-300 text-slate-700 rounded-lg px-2.5 py-1 hover:bg-blue-50 hover:border-[#155ea3] hover:text-[#0f3d6b] transition cursor-pointer"
              >
                {opt}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
