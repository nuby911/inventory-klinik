import React, { useState } from 'react';
import { Pill, Package, Boxes, Layers, Plus, AlertTriangle } from 'lucide-react';
import { generateMedCode } from './AdminZoneConfig';
import { formatRupiah } from '../../../utils/brandConfig';
import Modal from '../../../components/ui/Modal';

const CATEGORY_CARDS = [
  { id: 'padat', label: 'Tablet / Kapsul', icon: Pill },
  { id: 'cair', label: 'Sirup / Cairan', icon: Package },
  { id: 'salep', label: 'Salep / Krim', icon: Boxes },
  { id: 'injeksi', label: 'Injeksi / Ampul', icon: Layers }
];

function AddMedicineForm({
  newMedForm,
  setNewMedForm,
  handleCategoryChange,
  onSubmit,
  onClose,
  isEditing,
  isSubmitting
}) {
  const [priceUnit, setPriceUnit] = useState('base');
  const [buyDraft, setBuyDraft] = useState(() =>
    Number(newMedForm.buy_price) > 0 ? String(Number(newMedForm.buy_price)) : ''
  );
  const [sellDraft, setSellDraft] = useState(() =>
    Number(newMedForm.sell_price) > 0 ? String(Number(newMedForm.sell_price)) : ''
  );

  const stripRatio = Math.max(1, Number(newMedForm.strip_ratio) || 1);
  const boxRatio = Math.max(1, Number(newMedForm.box_ratio) || 1);
  const baseUnitLabel = (newMedForm.base_unit || 'Unit').trim() || 'Unit';
  const largeUnitLabel = (newMedForm.large_unit_name || 'Box').trim() || 'Box';

  const priceUnitOptions = [{ id: 'base', label: `Per ${baseUnitLabel}`, ratio: 1 }];
  if (newMedForm.category === 'padat' && stripRatio > 1) {
    priceUnitOptions.push({ id: 'strip', label: 'Per Strip', ratio: stripRatio });
  }
  if (boxRatio > 1) {
    priceUnitOptions.push({ id: 'box', label: `Per ${largeUnitLabel}`, ratio: boxRatio });
  }

  const effectiveUnitOption =
    priceUnitOptions.find((o) => o.id === priceUnit) || priceUnitOptions[0];
  const activeRatio = effectiveUnitOption.ratio;

  const handleSelectPriceUnit = (nextOption) => {
    setPriceUnit(nextOption.id);
    const currentBuy = Number(newMedForm.buy_price) || 0;
    const currentSell = Number(newMedForm.sell_price) || 0;
    setBuyDraft(currentBuy > 0 ? String(currentBuy * nextOption.ratio) : '');
    setSellDraft(currentSell > 0 ? String(currentSell * nextOption.ratio) : '');
  };

  const handlePriceDraftChange = (field, rawVal) => {
    const cleaned = rawVal.replace(/[^\d]/g, '');
    if (field === 'buy_price') setBuyDraft(cleaned);
    else setSellDraft(cleaned);

    const parsed = cleaned === '' ? 0 : Math.max(0, Math.round(Number(cleaned) / activeRatio));
    setNewMedForm((prev) => ({ ...prev, [field]: parsed }));
  };

  const handleRatioChange = (ratioField, rawVal) => {
    setNewMedForm((prev) => {
      const next = { ...prev, [ratioField]: rawVal };
      const nextRatio = Math.max(1, Number(rawVal) || 1);
      if (
        (ratioField === 'strip_ratio' && effectiveUnitOption.id === 'strip') ||
        (ratioField === 'box_ratio' && effectiveUnitOption.id === 'box')
      ) {
        if (buyDraft !== '') next.buy_price = Math.max(0, Math.round(Number(buyDraft) / nextRatio));
        if (sellDraft !== '') next.sell_price = Math.max(0, Math.round(Number(sellDraft) / nextRatio));
      }
      return next;
    });
  };

  const buyPrice = Number(newMedForm.buy_price) || 0;
  const sellPrice = Number(newMedForm.sell_price) || 0;
  const hasAnyPrice = buyPrice > 0 || sellPrice > 0;
  const marginRp = sellPrice - buyPrice;
  const marginPct = buyPrice > 0 && sellPrice > 0 ? (marginRp / buyPrice) * 100 : null;
  const isBelowCost = buyPrice > 0 && sellPrice > 0 && sellPrice < buyPrice;

  return (
    <form onSubmit={onSubmit} className="p-5 space-y-4 text-sm">
      {/* 1. Bentuk Sediaan */}
      <div>
        <span className="text-xs text-slate-700 font-semibold block mb-1.5">
          Bentuk Sediaan Obat <span className="text-[#c81011]">*</span>
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Pilih bentuk sediaan obat">
          {CATEGORY_CARDS.map((cat) => {
            const isSelected = newMedForm.category === cat.id;
            const IconComp = cat.icon;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  handleCategoryChange(cat.id);
                  if (priceUnit !== 'base') {
                    setPriceUnit('base');
                    setBuyDraft(buyPrice > 0 ? String(buyPrice) : '');
                    setSellDraft(sellPrice > 0 ? String(sellPrice) : '');
                  }
                }}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex items-center gap-2 ${
                  isSelected
                    ? 'bg-[#155ea3] text-white border-[#155ea3] shadow-2xs'
                    : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300'
                }`}
              >
                <IconComp
                  className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-slate-500'}`}
                  aria-hidden="true"
                />
                <span className="font-bold text-xs leading-snug">{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Nama Obat & Kode */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2">
          <label htmlFor="med-name" className="text-xs text-slate-700 font-semibold block mb-1">
            Nama Obat &amp; Kekuatan Sediaan <span className="text-[#c81011]">*</span>
          </label>
          <input
            id="med-name"
            type="text"
            required
            placeholder="Contoh: Paracetamol 500mg"
            value={newMedForm.name}
            onChange={(e) => {
              const val = e.target.value;
              setNewMedForm((prev) => ({
                ...prev,
                name: val,
                code:
                  isEditing || (prev.code && !prev.code.startsWith('MED-'))
                    ? prev.code
                    : generateMedCode(val, prev.category)
              }));
            }}
            className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1 gap-1">
            <label htmlFor="med-code" className="text-xs text-slate-700 font-semibold">
              Kode Obat <span className="text-[#c81011]">*</span>
            </label>
            {!isEditing && (
              <button
                type="button"
                onClick={() =>
                  setNewMedForm((p) => ({ ...p, code: generateMedCode(p.name, p.category) }))
                }
                className="min-h-[28px] px-2 py-1 text-xs text-[#155ea3] hover:text-[#0f3d6b] hover:bg-blue-50 rounded-md font-semibold cursor-pointer transition"
              >
                Acak Kode
              </button>
            )}
          </div>
          <input
            id="med-code"
            type="text"
            required
            disabled={isEditing}
            value={newMedForm.code}
            onChange={(e) =>
              setNewMedForm({ ...newMedForm, code: e.target.value.toUpperCase() })
            }
            className="w-full min-h-[40px] font-mono font-semibold bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 uppercase focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25 disabled:bg-slate-100 disabled:text-slate-600"
          />
        </div>
      </div>

      {/* 3. Konfigurasi Multi-Satuan */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
        <span className="font-semibold text-slate-900 text-xs block">Konversi Satuan &amp; Kemasan</span>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="med-base-unit" className="text-xs text-slate-700 block mb-1 font-medium">
              Satuan Terkecil
            </label>
            <input
              id="med-base-unit"
              type="text"
              required
              disabled={isEditing}
              value={newMedForm.base_unit}
              onChange={(e) => setNewMedForm({ ...newMedForm, base_unit: e.target.value })}
              placeholder="Tablet, Botol, Tube"
              className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold text-slate-900 text-sm focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25 disabled:bg-slate-100 disabled:text-slate-600"
            />
          </div>

          {newMedForm.category === 'padat' && (
            <div>
              <label htmlFor="med-strip-ratio" className="text-xs text-slate-700 block mb-1 font-medium">
                1 Strip Isi ({baseUnitLabel})
              </label>
              <input
                id="med-strip-ratio"
                type="number"
                min="1"
                required
                value={newMedForm.strip_ratio}
                onChange={(e) => handleRatioChange('strip_ratio', e.target.value)}
                className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold text-slate-900 text-sm tabular-nums focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
              />
            </div>
          )}

          <div className={newMedForm.category === 'padat' ? '' : 'sm:col-span-2'}>
            <label htmlFor="med-box-ratio" className="text-xs text-slate-700 block mb-1 font-medium">
              1 {largeUnitLabel} Isi ({baseUnitLabel})
            </label>
            <input
              id="med-box-ratio"
              type="number"
              min="1"
              required
              value={newMedForm.box_ratio}
              onChange={(e) => handleRatioChange('box_ratio', e.target.value)}
              className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold text-slate-900 text-sm tabular-nums focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
            />
          </div>
        </div>

        <div className="text-xs text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-1.5 font-mono tabular-nums">
          {newMedForm.category === 'padat'
            ? `1 ${largeUnitLabel} = ${boxRatio} ${baseUnitLabel} · 1 Strip = ${stripRatio} ${baseUnitLabel}`
            : `1 ${largeUnitLabel} = ${boxRatio} ${baseUnitLabel}`}
        </div>
      </div>

      {/* 4. Harga Beli & Harga Jual */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-slate-900 text-xs">
            Harga Beli &amp; Harga Jual <span className="text-slate-500 font-normal">(Opsional)</span>
          </span>

          {priceUnitOptions.length > 1 && (
            <div
              className="inline-flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg border border-slate-200"
              role="group"
              aria-label="Satuan input harga"
            >
              {priceUnitOptions.map((opt) => {
                const active = effectiveUnitOption.id === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectPriceUnit(opt)}
                    className={`min-h-[28px] px-2 py-0.5 rounded-md text-xs font-semibold cursor-pointer transition whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#0f3d6b] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="med-buy-price" className="text-xs text-slate-700 block mb-1 font-medium">
              Harga Beli ({effectiveUnitOption.label})
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 pointer-events-none">
                Rp
              </span>
              <input
                id="med-buy-price"
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={buyDraft}
                onChange={(e) => handlePriceDraftChange('buy_price', e.target.value)}
                className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg pl-9 pr-3 py-1.5 font-semibold text-slate-900 text-sm tabular-nums focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
              />
            </div>
          </div>

          <div>
            <label htmlFor="med-sell-price" className="text-xs text-slate-700 block mb-1 font-medium">
              Harga Jual ({effectiveUnitOption.label})
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 pointer-events-none">
                Rp
              </span>
              <input
                id="med-sell-price"
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={sellDraft}
                onChange={(e) => handlePriceDraftChange('sell_price', e.target.value)}
                className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg pl-9 pr-3 py-1.5 font-semibold text-slate-900 text-sm tabular-nums focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
              />
            </div>
          </div>
        </div>

        {hasAnyPrice && (
          <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs space-y-1 tabular-nums">
            <div className="flex flex-wrap items-center justify-between gap-2 text-slate-800">
              <span>
                Tersimpan: <strong>Beli {formatRupiah(buyPrice)}</strong> ·{' '}
                <strong>Jual {formatRupiah(sellPrice)}</strong> / {baseUnitLabel}
              </span>
              {marginPct !== null && (
                <span
                  className={`font-semibold ${
                    isBelowCost ? 'text-amber-800' : 'text-slate-900'
                  }`}
                >
                  Margin {marginRp >= 0 ? '+' : ''}
                  {formatRupiah(marginRp)} ({marginRp >= 0 ? '+' : ''}
                  {marginPct.toFixed(1)}%)
                </span>
              )}
            </div>
            {sellPrice > 0 && priceUnitOptions.length > 1 && (
              <div className="text-slate-600 font-mono">
                {newMedForm.category === 'padat' && stripRatio > 1
                  ? `Jual 1 Strip ≈ ${formatRupiah(sellPrice * stripRatio)} · `
                  : ''}
                {boxRatio > 1 ? `1 ${largeUnitLabel} ≈ ${formatRupiah(sellPrice * boxRatio)}` : ''}
              </div>
            )}
          </div>
        )}

        {isBelowCost && (
          <div
            role="alert"
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium"
          >
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            <span>Harga jual lebih rendah dari harga beli.</span>
          </div>
        )}
      </div>

      {/* 5. Lokasi Rak & Min Stock */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="med-rack" className="text-xs text-slate-700 font-semibold block mb-1">
            Lokasi Rak Penyimpanan
          </label>
          <input
            id="med-rack"
            type="text"
            required
            value={newMedForm.rack_location}
            onChange={(e) => setNewMedForm({ ...newMedForm, rack_location: e.target.value })}
            className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
            placeholder="Misal: Rak A-01"
          />
        </div>

        <div>
          <label htmlFor="med-min-stock" className="text-xs text-slate-700 font-semibold block mb-1">
            Batas Minimum Stok
          </label>
          <input
            id="med-min-stock"
            type="number"
            min="1"
            required
            value={newMedForm.min_stock_alert}
            onChange={(e) => setNewMedForm({ ...newMedForm, min_stock_alert: e.target.value })}
            className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-medium text-slate-900 tabular-nums focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
          />
        </div>
      </div>

      {/* 6. Kontraindikasi Alergi */}
      <div>
        <label htmlFor="med-contra" className="text-xs text-slate-700 font-semibold block mb-1">
          Kontraindikasi Alergi Pasien <span className="text-slate-500 font-normal">(Opsional)</span>
        </label>
        <input
          id="med-contra"
          type="text"
          placeholder="Contoh: Penisilin, Sulfa..."
          value={newMedForm.contraindications}
          onChange={(e) => setNewMedForm({ ...newMedForm, contraindications: e.target.value })}
          className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-rose-900 font-medium focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
        />
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          {['Golongan Penisilin', 'Golongan Sulfa', 'Aspirin / NSAID', 'Sefalosporin'].map(
            (allergy) => (
              <button
                key={allergy}
                type="button"
                onClick={() => {
                  const current = newMedForm.contraindications.trim();
                  if (!current.includes(allergy)) {
                    setNewMedForm({
                      ...newMedForm,
                      contraindications: current ? `${current}, ${allergy}` : allergy
                    });
                  }
                }}
                className="min-h-[32px] text-xs bg-slate-100 hover:bg-blue-50 hover:text-[#0f3d6b] border border-slate-300 rounded-lg px-2.5 py-1 text-slate-700 font-medium transition cursor-pointer"
              >
                + {allergy}
              </button>
            )
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onClose}
          className="min-h-[40px] px-4 py-2 border border-slate-300 rounded-xl text-slate-700 hover:bg-slate-50 font-semibold text-sm transition cursor-pointer disabled:opacity-50"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="min-h-[40px] px-4 py-2 bg-[#155ea3] hover:bg-[#0f3d6b] text-white rounded-xl font-semibold text-sm shadow-xs transition cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>
            {isSubmitting
              ? 'Menyimpan...'
              : isEditing
              ? 'Simpan Perubahan'
              : 'Daftarkan Master Obat'}
          </span>
        </button>
      </div>
    </form>
  );
}

export default function AddMedicineModal({
  isOpen,
  onClose,
  newMedForm,
  setNewMedForm,
  handleCategoryChange,
  onSubmit,
  isEditing = false,
  isSubmitting = false
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={isSubmitting}
      titleId="add-medicine-modal-title"
      title={isEditing ? 'Edit Data Master Obat' : 'Pendaftaran Master Obat Baru'}
      icon={
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
            isEditing
              ? 'bg-amber-50 text-amber-800 border-amber-200'
              : 'bg-[#e8f2fc] text-[#155ea3] border-[#b7d6f4]'
          }`}
        >
          <Pill className="w-4 h-4" aria-hidden="true" />
        </div>
      }
      maxWidth="max-w-lg"
    >
      {isOpen && (
        <AddMedicineForm
          key={isEditing ? `edit-${newMedForm.code}` : 'new-med'}
          newMedForm={newMedForm}
          setNewMedForm={setNewMedForm}
          handleCategoryChange={handleCategoryChange}
          onSubmit={onSubmit}
          onClose={onClose}
          isEditing={isEditing}
          isSubmitting={isSubmitting}
        />
      )}
    </Modal>
  );
}
