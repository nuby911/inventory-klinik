import React, { useState } from 'react';
import { UserPlus, UserCheck } from 'lucide-react';
import Modal from '../../../components/ui/Modal';

const INITIAL_FORM = {
  name: '',
  gender: 'L',
  date_of_birth: '1995-01-01',
  phone: '',
  blood_type: 'O+',
  weight_kg: 60,
  insurance_type: 'Umum',
  allergies: 'Tidak Ada'
};

const ALLERGY_PRESETS = [
  'Tidak Ada',
  'Penisilin / Golongan Beta-Laktam',
  'Sulfa',
  'Aspirin / NSAID'
];

function NewPatientForm({ onSubmit, onCancel, isSubmitting }) {
  const [form, setForm] = useState(INITIAL_FORM);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <form onSubmit={handleSubmit} className="p-5 space-y-4 text-sm">
      <div>
        <label htmlFor="np-name" className="block text-slate-800 font-semibold mb-1.5">
          Nama Lengkap Pasien <span className="text-[#c81011]">*</span>
        </label>
        <input
          id="np-name"
          type="text"
          required
          autoFocus
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Contoh: Ny. Ratna Sari, Tn. Hendra..."
          className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-slate-900 font-medium focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="np-gender" className="block text-slate-700 font-medium mb-1.5">
            Jenis Kelamin
          </label>
          <select
            id="np-gender"
            value={form.gender}
            onChange={(e) => setForm({ ...form, gender: e.target.value })}
            className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-slate-900 bg-white focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
          >
            <option value="L">Laki-laki (L)</option>
            <option value="P">Perempuan (P)</option>
          </select>
        </div>

        <div>
          <label htmlFor="np-dob" className="block text-slate-700 font-medium mb-1.5">
            Tanggal Lahir
          </label>
          <input
            id="np-dob"
            type="date"
            value={form.date_of_birth}
            onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
            className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-slate-900 bg-white focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="np-blood" className="block text-slate-700 font-medium mb-1.5">
            Golongan Darah
          </label>
          <select
            id="np-blood"
            value={form.blood_type}
            onChange={(e) => setForm({ ...form, blood_type: e.target.value })}
            className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-slate-900 bg-white focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
          >
            {['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'].map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="np-weight" className="block text-slate-700 font-medium mb-1.5">
            Berat Badan (kg)
          </label>
          <input
            id="np-weight"
            type="number"
            step="0.5"
            min="1"
            value={form.weight_kg}
            onChange={(e) => setForm({ ...form, weight_kg: e.target.value })}
            className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-slate-900 bg-white font-semibold tabular-nums focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="np-insurance" className="block text-slate-700 font-medium mb-1.5">
            Penjamin / Asuransi
          </label>
          <select
            id="np-insurance"
            value={form.insurance_type}
            onChange={(e) => setForm({ ...form, insurance_type: e.target.value })}
            className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-slate-900 bg-white focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
          >
            <option value="Umum">Umum / Mandiri</option>
            <option value="BPJS Mandiri">BPJS Mandiri</option>
            <option value="BPJS PBI">BPJS PBI</option>
            <option value="Asuransi Swasta">Asuransi Swasta</option>
          </select>
        </div>

        <div>
          <label htmlFor="np-phone" className="block text-slate-700 font-medium mb-1.5">
            Nomor Telepon / WA
          </label>
          <input
            id="np-phone"
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="08xx-xxxx-xxxx"
            className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-slate-900 bg-white focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
          />
        </div>
      </div>

      <div>
        <label htmlFor="np-allergies" className="block text-slate-800 font-semibold mb-1.5">
          Riwayat Alergi Obat
        </label>
        <input
          id="np-allergies"
          type="text"
          value={form.allergies}
          onChange={(e) => setForm({ ...form, allergies: e.target.value })}
          placeholder="Contoh: Penisilin / Beta-Laktam, Sulfa, Aspirin, atau Tidak Ada"
          className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-slate-900 font-medium focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25"
        />
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          <span className="text-xs text-slate-600">Pilihan cepat:</span>
          {ALLERGY_PRESETS.map((al) => (
            <button
              key={al}
              type="button"
              onClick={() => setForm({ ...form, allergies: al })}
              className="min-h-[32px] px-2.5 py-1 bg-slate-100 hover:bg-blue-50 hover:text-[#0f3d6b] border border-slate-200 text-slate-700 rounded-lg text-xs font-medium cursor-pointer transition"
            >
              {al}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="min-h-[40px] px-4 py-2 text-slate-700 hover:text-slate-900 font-semibold rounded-xl text-sm hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="min-h-[40px] px-4 py-2 bg-[#155ea3] hover:bg-[#0f3d6b] text-white text-sm font-semibold rounded-xl shadow-xs transition cursor-pointer disabled:opacity-50 inline-flex items-center gap-2"
        >
          <UserCheck className="w-4 h-4" aria-hidden="true" />
          <span>{isSubmitting ? 'Mendaftarkan...' : 'Simpan & Mulai Resep'}</span>
        </button>
      </div>
    </form>
  );
}

export default function NewPatientModal({ isOpen, onClose, onCreatePatient, isCreating }) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={isCreating}
      titleId="new-patient-modal-title"
      title="Daftarkan Pasien Baru"
      subtitle="Masukkan data identitas dan alergi pasien untuk memulai peresepan"
      icon={
        <div className="w-9 h-9 rounded-xl bg-[#e8f2fc] text-[#155ea3] border border-[#b7d6f4] flex items-center justify-center">
          <UserPlus className="w-4 h-4" aria-hidden="true" />
        </div>
      }
      maxWidth="max-w-lg"
    >
      {isOpen && (
        <NewPatientForm
          onSubmit={onCreatePatient}
          onCancel={onClose}
          isSubmitting={isCreating}
        />
      )}
    </Modal>
  );
}
