import React from 'react';
import { Pill, Package, Boxes, Layers, Plus } from 'lucide-react';
import { generateMedCode } from './AdminZoneConfig';
import Modal from '../../../components/ui/Modal';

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
      subtitle={
        isEditing
          ? 'Perbarui informasi sediaan, lokasi rak, batas minimum, dan kontraindikasi'
          : 'Konfigurasi data sediaan, satuan bertingkat, dan lokasi rak'
      }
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
      <form onSubmit={onSubmit} className="p-5 space-y-4 text-sm">
        {/* 1. Bentuk Sediaan */}
        <div>
          <span className="text-xs text-slate-700 font-semibold block mb-1.5">
            Bentuk Sediaan Obat <span className="text-[#c81011]">*</span>
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Pilih bentuk sediaan obat">
            {[
              { id: 'padat', label: 'Tablet / Kapsul', icon: Pill, sub: 'Oral padat' },
              { id: 'cair', label: 'Sirup / Cairan', icon: Package, sub: 'Oral cair' },
              { id: 'salep', label: 'Salep / Krim', icon: Boxes, sub: 'Topikal / tube' },
              { id: 'injeksi', label: 'Injeksi / Ampul', icon: Layers, sub: 'Steril / ampul' }
            ].map((cat) => {
              const isSelected = newMedForm.category === cat.id;
              const IconComp = cat.icon;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[#155ea3] text-white border-[#155ea3] shadow-2xs'
                      : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-1">
                    <IconComp
                      className={`w-4 h-4 ${isSelected ? 'text-white' : 'text-slate-500'}`}
                      aria-hidden="true"
                    />
                    {isSelected && <span className="w-2 h-2 rounded-full bg-white" aria-hidden="true" />}
                  </div>
                  <div>
                    <div className="font-bold text-xs leading-snug">{cat.label}</div>
                    <div className={`text-xs mt-0.5 ${isSelected ? 'text-blue-100' : 'text-slate-600'}`}>
                      {cat.sub}
                    </div>
                  </div>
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
              placeholder="Contoh: Paracetamol 500mg, Amoxicillin Sirup..."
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
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="font-semibold text-slate-900 text-xs">Konversi Satuan &amp; Kemasan</span>
            <span className="text-xs text-slate-600">
              {newMedForm.category === 'padat'
                ? 'Box → Strip → Satuan Terkecil'
                : 'Kemasan Besar → Satuan Terkecil'}
            </span>
          </div>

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
                  1 Strip Isi ({newMedForm.base_unit})
                </label>
                <input
                  id="med-strip-ratio"
                  type="number"
                  min="1"
                  required
                  value={newMedForm.strip_ratio}
                  onChange={(e) => setNewMedForm({ ...newMedForm, strip_ratio: e.target.value })}
                  className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold text-slate-900 text-sm tabular-nums focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
                />
              </div>
            )}

            <div className={newMedForm.category === 'padat' ? '' : 'sm:col-span-2'}>
              <label htmlFor="med-box-ratio" className="text-xs text-slate-700 block mb-1 font-medium">
                {newMedForm.category === 'padat'
                  ? `1 Box Isi (${newMedForm.base_unit})`
                  : `1 Box / Dus Isi (${newMedForm.base_unit})`}
              </label>
              <input
                id="med-box-ratio"
                type="number"
                min="1"
                required
                value={newMedForm.box_ratio}
                onChange={(e) => setNewMedForm({ ...newMedForm, box_ratio: e.target.value })}
                className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold text-slate-900 text-sm tabular-nums focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
              />
            </div>
          </div>

          <div className="text-xs text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-1.5 font-mono tabular-nums">
            {newMedForm.category === 'padat'
              ? `Rasio: 1 Box = ${newMedForm.box_ratio} ${newMedForm.base_unit} · 1 Strip = ${newMedForm.strip_ratio} ${newMedForm.base_unit}`
              : `Rasio: 1 Kemasan Besar = ${newMedForm.box_ratio} ${newMedForm.base_unit}`}
          </div>
        </div>

        {/* 4. Lokasi Rak & Min Stock */}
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
              placeholder="Misal: Rak A-01, Rak C-02..."
            />
            <p className="text-xs text-slate-600 mt-1">
              Zona: A (Tablet), B (Kritis), C (Sirup), D (Salep), E (Injeksi)
            </p>
          </div>

          <div>
            <label htmlFor="med-min-stock" className="text-xs text-slate-700 font-semibold block mb-1">
              Batas Minimum Stok (Alert)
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
            <p className="text-xs text-slate-600 mt-1">
              Peringatan aktif bila stok di bawah angka ini
            </p>
          </div>
        </div>

        {/* 5. Kontraindikasi Alergi */}
        <div>
          <label htmlFor="med-contra" className="text-xs text-slate-700 font-semibold block mb-1">
            Kontraindikasi Alergi Pasien <span className="text-slate-600 font-normal">(Opsional)</span>
          </label>
          <input
            id="med-contra"
            type="text"
            placeholder="Kosongkan jika tidak ada, atau misal: Penisilin, Sulfa..."
            value={newMedForm.contraindications}
            onChange={(e) => setNewMedForm({ ...newMedForm, contraindications: e.target.value })}
            className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-rose-900 font-medium focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
          />
          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            <span className="text-xs text-slate-600 font-medium">Pilihan cepat:</span>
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
    </Modal>
  );
}
