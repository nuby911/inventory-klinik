import React, { useEffect } from 'react';
import { generateBatchDefaults } from './AdminZoneConfig';

export default function RestockBatchModal({
  isOpen,
  onClose,
  selectedMed,
  setSelectedMed,
  medicines,
  restockForm,
  setRestockForm,
  onSubmit
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !selectedMed) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="restock-batch-modal-title"
        className="bg-white rounded-xl max-w-md w-full overflow-hidden shadow-xl border border-slate-200 text-xs animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="px-4 py-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
          <div>
            <div id="restock-batch-modal-title" className="font-bold text-sm text-slate-900">Penerimaan / Restock Batch Obat</div>
            <div className="text-[11px] text-slate-500">Pencatatan nomor batch dan kuantitas stok masuk</div>
          </div>
          <button 
            type="button"
            onClick={onClose} 
            className="text-slate-500 hover:text-slate-800 text-sm font-bold"
          >
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-4 space-y-3">
          <div>
            <label className="text-slate-700 block mb-1 font-semibold">Pilih Obat:</label>
            <select
              value={selectedMed.id}
              onChange={(e) => {
                const chosen = medicines.find(m => String(m.id) === String(e.target.value));
                if (chosen) {
                  setSelectedMed(chosen);
                  setRestockForm(generateBatchDefaults(chosen));
                }
              }}
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {medicines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.code}) - Stok: {m.total_stock} {m.base_unit}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-slate-700 block mb-1 font-semibold">Nomor Batch Pabrik:</label>
            <input
              type="text"
              required
              value={restockForm.batch_number}
              onChange={(e) => setRestockForm({ ...restockForm, batch_number: e.target.value })}
              className="w-full font-mono bg-white border border-slate-300 rounded px-2 py-1"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-slate-700 block mb-1 font-semibold">Tanggal ED:</label>
              <input
                type="date"
                required
                value={restockForm.expired_date}
                onChange={(e) => setRestockForm({ ...restockForm, expired_date: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded px-2 py-1"
              />
            </div>
            <div>
              <label className="text-slate-700 block mb-1 font-semibold">Lokasi Rak:</label>
              <input
                type="text"
                value={restockForm.rack_location}
                onChange={(e) => setRestockForm({ ...restockForm, rack_location: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded px-2 py-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-slate-700 block mb-1 font-semibold">Satuan Diterima:</label>
              <select
                value={restockForm.unit_selected}
                onChange={(e) => setRestockForm({ ...restockForm, unit_selected: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded px-2 py-1"
              >
                {selectedMed.units && selectedMed.units.map(u => (
                  <option key={u.unit_name} value={u.unit_name}>
                    {u.unit_name} {u.conversion_ratio > 1 ? `(${u.conversion_ratio} ${selectedMed.base_unit})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-slate-700 block mb-1 font-semibold">Jumlah Diterima:</label>
              <input
                type="number"
                min="1"
                required
                value={restockForm.quantity_input}
                onChange={(e) => setRestockForm({ ...restockForm, quantity_input: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded px-2 py-1"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1 text-slate-600 hover:text-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded font-medium"
            >
              Simpan Batch
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
