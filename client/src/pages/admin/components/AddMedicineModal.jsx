import React, { useEffect } from 'react';
import { Pill, Package, Boxes, Layers, Plus, X } from 'lucide-react';
import { generateMedCode } from './AdminZoneConfig';

export default function AddMedicineModal({
  isOpen,
  onClose,
  newMedForm,
  setNewMedForm,
  handleCategoryChange,
  onSubmit,
  isEditing = false
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-medicine-modal-title"
        className="bg-white rounded-xl max-w-lg w-full overflow-hidden shadow-xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh] my-auto text-xs"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 bg-white border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
              isEditing ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-blue-50 text-[#155ea3] border-blue-100'
            }`}>
              <Pill className="w-4 h-4" />
            </div>
            <div>
              <h3 id="add-medicine-modal-title" className="font-bold text-sm text-slate-900">
                {isEditing ? 'Edit Data Master Obat' : 'Pendaftaran Master Obat Baru'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {isEditing ? 'Perbarui informasi sediaan, lokasi rak, batas minimum, dan kontraindikasi' : 'Konfigurasi data sediaan, satuan bertingkat, dan lokasi rak'}
              </p>
            </div>
          </div>
          <button 
            type="button" 
            onClick={onClose} 
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition cursor-pointer"
            aria-label="Tutup Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* 1. Bentuk Sediaan (Kategori) */}
          <div>
            <label className="text-slate-700 font-semibold block mb-1.5">
              Bentuk Sediaan Obat <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'padat', label: 'Tablet / Kapsul', icon: Pill, sub: 'Oral padat' },
                { id: 'cair', label: 'Sirup / Cairan', icon: Package, sub: 'Oral cair / botol' },
                { id: 'salep', label: 'Salep / Krim', icon: Boxes, sub: 'Topikal / tube' },
                { id: 'injeksi', label: 'Injeksi / Ampul', icon: Layers, sub: 'Steril / ampul' }
              ].map(cat => {
                const isSelected = newMedForm.category === cat.id;
                const IconComp = cat.icon;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryChange(cat.id)}
                    className={`p-2.5 rounded-lg border text-left transition cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[#155ea3] text-white border-[#155ea3] shadow-xs'
                        : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1">
                      <IconComp className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-slate-400'}`} />
                      {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </div>
                    <div>
                      <div className="font-bold text-xs">{cat.label}</div>
                      <div className={`text-[10px] mt-0.5 ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>{cat.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Nama Obat & Kode Obat */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-2">
              <label className="text-slate-700 font-semibold block mb-1">
                Nama Obat & Kekuatan Sediaan <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: Paracetamol 500mg, Amoxicillin Sirup..."
                value={newMedForm.name}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewMedForm(prev => ({
                    ...prev,
                    name: val,
                    code: prev.code && !prev.code.startsWith('MED-') ? prev.code : generateMedCode(val, prev.category)
                  }));
                }}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-[#155ea3] focus:ring-1 focus:ring-[#155ea3]"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-slate-700 font-semibold">
                  Kode Obat <span className="text-rose-500">*</span>
                </label>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => setNewMedForm(p => ({ ...p, code: generateMedCode(p.name, p.category) }))}
                    className="text-[10px] text-[#155ea3] hover:underline font-semibold cursor-pointer"
                    title="Buat ulang kode acak"
                  >
                    Acak Kode
                  </button>
                )}
              </div>
              <input
                type="text"
                required
                disabled={isEditing}
                value={newMedForm.code}
                onChange={(e) => setNewMedForm({ ...newMedForm, code: e.target.value.toUpperCase() })}
                className="w-full font-mono font-semibold bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-[#155ea3] focus:ring-1 focus:ring-[#155ea3] uppercase disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>
          </div>

          {/* 3. Konfigurasi Multi-Satuan Berjenjang */}
          <div className="bg-slate-50/70 border border-slate-200 rounded-lg p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800 text-xs">
                Konversi Satuan & Kemasan
              </span>
              <span className="text-[10px] text-slate-500">
                {newMedForm.category === 'padat'
                  ? 'Hierarki: Box → Strip → Satuan Terkecil'
                  : 'Hierarki: Kemasan Besar → Satuan Terkecil'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="text-slate-600 block mb-1 font-medium">
                  Satuan Terkecil (Dasar):
                </label>
                <input
                  type="text"
                  required
                  value={newMedForm.base_unit}
                  onChange={(e) => setNewMedForm({ ...newMedForm, base_unit: e.target.value })}
                  placeholder="Tablet, Botol, Tube, dll"
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800 text-xs focus:outline-none focus:border-[#155ea3] focus:ring-1 focus:ring-[#155ea3]"
                />
              </div>

              {newMedForm.category === 'padat' && (
                <div>
                  <label className="text-slate-600 block mb-1 font-medium">
                    1 Strip Isi ({newMedForm.base_unit}):
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newMedForm.strip_ratio}
                    onChange={(e) => setNewMedForm({ ...newMedForm, strip_ratio: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800 text-xs focus:outline-none focus:border-[#155ea3] focus:ring-1 focus:ring-[#155ea3]"
                  />
                </div>
              )}

              <div className={newMedForm.category === 'padat' ? '' : 'sm:col-span-2'}>
                <label className="text-slate-600 block mb-1 font-medium">
                  {newMedForm.category === 'padat' ? `1 Box Isi (${newMedForm.base_unit}):` : `1 Box / Dus Isi (${newMedForm.base_unit}):`}
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={newMedForm.box_ratio}
                  onChange={(e) => setNewMedForm({ ...newMedForm, box_ratio: e.target.value })}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800 text-xs focus:outline-none focus:border-[#155ea3] focus:ring-1 focus:ring-[#155ea3]"
                />
              </div>
            </div>

            <div className="text-[11px] text-slate-600 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono">
              {newMedForm.category === 'padat' ? (
                <span>
                  Rasio: 1 Box = {newMedForm.box_ratio} {newMedForm.base_unit} · 1 Strip = {newMedForm.strip_ratio} {newMedForm.base_unit}
                </span>
              ) : (
                <span>
                  Rasio: 1 Kemasan Besar = {newMedForm.box_ratio} {newMedForm.base_unit}
                </span>
              )}
            </div>
          </div>

          {/* 4. Lokasi Rak & Batas Stok Alert */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-slate-700 font-semibold block mb-1">Lokasi Rak Penyimpanan:</label>
              <input
                type="text"
                required
                value={newMedForm.rack_location}
                onChange={(e) => setNewMedForm({ ...newMedForm, rack_location: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#155ea3] focus:ring-1 focus:ring-[#155ea3]"
                placeholder="Misal: Rak A-01, Rak C-02..."
              />
              <div className="text-[10px] text-slate-400 mt-1">
                Zona: A (Tablet), B (Kritis), C (Sirup), D (Salep), E (Injeksi)
              </div>
            </div>

            <div>
              <label className="text-slate-700 font-semibold block mb-1">Batas Minimum Stok (Alert):</label>
              <input
                type="number"
                min="1"
                required
                value={newMedForm.min_stock_alert}
                onChange={(e) => setNewMedForm({ ...newMedForm, min_stock_alert: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#155ea3] focus:ring-1 focus:ring-[#155ea3]"
              />
              <div className="text-[10px] text-slate-400 mt-1">
                Peringatan bila stok fisik di bawah angka ini
              </div>
            </div>
          </div>

          {/* 5. Kontraindikasi Alergi Pasien (Clinical Safety) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-slate-700 font-semibold">
                Kontraindikasi Alergi Pasien <span className="text-slate-400 font-normal">(Opsional)</span>:
              </label>
              <span className="text-[10px] text-slate-400">Peringatan saat dokter meresepkan</span>
            </div>
            <input
              type="text"
              placeholder="Kosongkan jika tidak ada, atau misal: Penisilin, Sulfa..."
              value={newMedForm.contraindications}
              onChange={(e) => setNewMedForm({ ...newMedForm, contraindications: e.target.value })}
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-rose-800 font-medium focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
            />
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              <span className="text-[10px] text-slate-400 font-medium">Pilihan cepat:</span>
              {[
                'Golongan Penisilin',
                'Golongan Sulfa',
                'Aspirin / NSAID',
                'Sefalosporin'
              ].map(allergy => (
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
                  className="text-[10px] bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded px-2 py-0.5 text-slate-700 transition cursor-pointer"
                >
                  + {allergy}
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-semibold text-xs transition cursor-pointer active:scale-[0.98]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-[#155ea3] hover:bg-[#0f3d6b] text-white rounded-lg font-semibold text-xs shadow-xs transition cursor-pointer flex items-center gap-1.5 active:scale-[0.98]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isEditing ? 'Simpan Perubahan Master Obat' : 'Daftarkan Master Obat'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
