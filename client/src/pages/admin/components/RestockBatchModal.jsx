import React from 'react';
import { PackagePlus } from 'lucide-react';
import { generateBatchDefaults } from './AdminZoneConfig';
import Modal from '../../../components/ui/Modal';

export default function RestockBatchModal({
  isOpen,
  onClose,
  selectedMed,
  setSelectedMed,
  medicines,
  restockForm,
  setRestockForm,
  onSubmit,
  isSubmitting = false
}) {
  if (!isOpen || !selectedMed) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={isSubmitting}
      titleId="restock-batch-modal-title"
      title="Penerimaan / Restock Batch Obat"
      subtitle="Pencatatan nomor batch, tanggal kedaluwarsa, dan kuantitas stok masuk"
      icon={
        <div className="w-9 h-9 rounded-xl bg-[#e8f2fc] text-[#155ea3] border border-[#b7d6f4] flex items-center justify-center">
          <PackagePlus className="w-4 h-4" aria-hidden="true" />
        </div>
      }
      maxWidth="max-w-md"
    >
      <form onSubmit={onSubmit} className="p-5 space-y-4 text-sm">
        <div>
          <label htmlFor="restock-med" className="text-xs text-slate-700 block mb-1 font-semibold">
            Pilih Obat <span className="text-[#c81011]">*</span>
          </label>
          <select
            id="restock-med"
            value={selectedMed.id}
            onChange={(e) => {
              const chosen = medicines.find((m) => String(m.id) === String(e.target.value));
              if (chosen) {
                setSelectedMed(chosen);
                setRestockForm(generateBatchDefaults(chosen));
              }
            }}
            className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-2 font-semibold text-slate-900 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
          >
            {medicines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.code}) — Stok: {m.total_stock} {m.base_unit}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="restock-batch-no" className="text-xs text-slate-700 block mb-1 font-semibold">
            Nomor Batch Pabrik <span className="text-[#c81011]">*</span>
          </label>
          <input
            id="restock-batch-no"
            type="text"
            required
            value={restockForm.batch_number}
            onChange={(e) => setRestockForm({ ...restockForm, batch_number: e.target.value })}
            className="w-full min-h-[40px] font-mono bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="restock-ed" className="text-xs text-slate-700 block mb-1 font-semibold">
              Tanggal ED <span className="text-[#c81011]">*</span>
            </label>
            <input
              id="restock-ed"
              type="date"
              required
              value={restockForm.expired_date}
              onChange={(e) => setRestockForm({ ...restockForm, expired_date: e.target.value })}
              className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
            />
          </div>
          <div>
            <label htmlFor="restock-rack" className="text-xs text-slate-700 block mb-1 font-semibold">
              Lokasi Rak
            </label>
            <input
              id="restock-rack"
              type="text"
              value={restockForm.rack_location}
              onChange={(e) => setRestockForm({ ...restockForm, rack_location: e.target.value })}
              className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="restock-unit" className="text-xs text-slate-700 block mb-1 font-semibold">
              Satuan Diterima
            </label>
            <select
              id="restock-unit"
              value={restockForm.unit_selected}
              onChange={(e) => setRestockForm({ ...restockForm, unit_selected: e.target.value })}
              className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
            >
              {selectedMed.units &&
                selectedMed.units.map((u) => (
                  <option key={u.unit_name} value={u.unit_name}>
                    {u.unit_name}
                    {u.conversion_ratio > 1 ? ` (${u.conversion_ratio} ${selectedMed.base_unit})` : ''}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label htmlFor="restock-qty" className="text-xs text-slate-700 block mb-1 font-semibold">
              Jumlah Diterima <span className="text-[#c81011]">*</span>
            </label>
            <input
              id="restock-qty"
              type="number"
              min="1"
              required
              value={restockForm.quantity_input}
              onChange={(e) => setRestockForm({ ...restockForm, quantity_input: e.target.value })}
              className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-semibold tabular-nums focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 text-slate-700 hover:bg-slate-100 rounded-xl font-semibold text-sm transition cursor-pointer disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="min-h-[40px] px-5 py-2 bg-[#155ea3] hover:bg-[#0f3d6b] text-white rounded-xl font-semibold text-sm shadow-xs transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Menyimpan...' : 'Simpan Batch'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
