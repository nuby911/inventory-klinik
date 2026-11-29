import React, { useState } from 'react';
import {
  UserPlus,
  UserCheck,
  Mail,
  Phone,
  Lock,
  FileBadge,
  Eye,
  EyeOff
} from 'lucide-react';
import { api } from '../../../services/api';
import Modal from '../../../components/ui/Modal';
import FeedbackBanner from '../../../components/ui/FeedbackBanner';

function UserFormContent({ userToEdit, onSaved, onClose, setBusy }) {
  const isEdit = Boolean(userToEdit);

  const [formData, setFormData] = useState(() =>
    userToEdit
      ? {
          name: userToEdit.name || '',
          email: userToEdit.email || '',
          role: userToEdit.role || 'dokter',
          phone: userToEdit.phone || '',
          sip_number: userToEdit.sip_number || '',
          password: ''
        }
      : {
          name: '',
          email: '',
          role: 'dokter',
          phone: '',
          sip_number: '',
          password: ''
        }
  );

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!formData.name.trim()) {
      setError('Nama lengkap staf wajib diisi.');
      return;
    }

    if (!formData.email.trim() || !formData.email.includes('@')) {
      setError('Alamat email staf tidak valid.');
      return;
    }

    if (!isEdit && (!formData.password || formData.password.length < 6)) {
      setError('Password awal akun minimal 6 karakter.');
      return;
    }

    if (isEdit && formData.password && formData.password.length < 6) {
      setError('Jika ingin mereset password, minimal 6 karakter.');
      return;
    }

    setLoading(true);
    setBusy(true);
    try {
      if (isEdit) {
        await api.updateUser(userToEdit.id, formData);
      } else {
        await api.createUser(formData);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan data pengguna.');
    } finally {
      setLoading(false);
      setBusy(false);
    }
  };

  const getSipLabel = () => {
    if (formData.role === 'dokter') return 'Nomor SIP (Surat Izin Praktik Dokter)';
    if (formData.role === 'apoteker') return 'Nomor STRA / SIPA (Izin Praktik Apoteker)';
    return 'Nomor Pegawai / NIP (Opsional)';
  };

  const getSipPlaceholder = () => {
    if (formData.role === 'dokter') return 'Contoh: SIP.446.1/123/DINKES/2024';
    if (formData.role === 'apoteker') return 'Contoh: STRA.19951012/STRA-KEMKES/2023';
    return 'Nomor identitas pegawai internal';
  };

  return (
    <form onSubmit={handleSubmit} className="p-5 space-y-4 text-sm">
      <FeedbackBanner type="error" message={error} onDismiss={() => setError(null)} />

      {/* Role Selection */}
      <div>
        <span className="block text-xs font-semibold text-slate-700 mb-1.5">
          Role &amp; Tanggung Jawab Klinis <span className="text-[#c81011]">*</span>
        </span>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Pilih role staf">
          {[
            {
              id: 'dokter',
              label: 'Dokter',
              desc: 'Medis & E-Resep',
              activeClass: 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600 text-emerald-950',
              dotClass: 'bg-emerald-600'
            },
            {
              id: 'apoteker',
              label: 'Apoteker',
              desc: 'Farmasi & Etiket',
              activeClass: 'border-teal-600 bg-teal-50 ring-1 ring-teal-600 text-teal-950',
              dotClass: 'bg-teal-600'
            },
            {
              id: 'admin',
              label: 'Admin',
              desc: 'Logistik & Staf',
              activeClass: 'border-[#155ea3] bg-[#e8f2fc] ring-1 ring-[#155ea3] text-[#0f3d6b]',
              dotClass: 'bg-[#155ea3]'
            }
          ].map((opt) => {
            const active = formData.role === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFormData((prev) => ({ ...prev, role: opt.id }))}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                  active
                    ? opt.activeClass
                    : 'border-slate-300 hover:border-slate-400 bg-white text-slate-800'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs">{opt.label}</span>
                  <span
                    className={`w-2 h-2 rounded-full ${active ? opt.dotClass : 'bg-slate-300'}`}
                    aria-hidden="true"
                  />
                </div>
                <span className="text-xs text-slate-600 leading-tight">{opt.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Full Name */}
      <div>
        <label htmlFor="user-modal-name" className="block text-xs font-semibold text-slate-700 mb-1">
          Nama Lengkap beserta Gelar <span className="text-[#c81011]">*</span>
        </label>
        <input
          id="user-modal-name"
          type="text"
          name="name"
          required
          autoFocus
          value={formData.name}
          onChange={handleChange}
          placeholder={
            formData.role === 'dokter'
              ? 'misal: dr. Budi Santoso, Sp.A'
              : formData.role === 'apoteker'
              ? 'misal: apt. Siti Rahmawati, S.Farm'
              : 'misal: Ahmad Fauzi'
          }
          className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25 transition"
        />
      </div>

      {/* Email & Phone Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="user-modal-email" className="block text-xs font-semibold text-slate-700 mb-1">
            Alamat Email (Login) <span className="text-[#c81011]">*</span>
          </label>
          <div className="relative">
            <Mail
              className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="user-modal-email"
              type="email"
              name="email"
              required
              value={formData.email}
              onChange={handleChange}
              placeholder="staf@almedika.com"
              className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25 transition"
            />
          </div>
        </div>

        <div>
          <label htmlFor="user-modal-phone" className="block text-xs font-semibold text-slate-700 mb-1">
            Nomor WhatsApp / Telepon
          </label>
          <div className="relative">
            <Phone
              className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="user-modal-phone"
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="0812-xxxx-xxxx"
              className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25 transition"
            />
          </div>
        </div>
      </div>

      {/* SIP / License Number */}
      <div>
        <label htmlFor="user-modal-sip" className="block text-xs font-semibold text-slate-700 mb-1">
          {getSipLabel()}
        </label>
        <div className="relative">
          <FileBadge
            className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="user-modal-sip"
            type="text"
            name="sip_number"
            value={formData.sip_number}
            onChange={handleChange}
            placeholder={getSipPlaceholder()}
            className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-900 font-mono placeholder:font-sans placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25 transition"
          />
        </div>
      </div>

      {/* Password Section */}
      <div className="pt-2 border-t border-slate-200">
        <div className="flex items-center justify-between mb-1">
          <label htmlFor="user-modal-password" className="block text-xs font-semibold text-slate-700">
            {isEdit ? 'Reset Password (Opsional)' : 'Password Awal Akun'}{' '}
            {!isEdit && <span className="text-[#c81011]">*</span>}
          </label>
          {isEdit && (
            <span className="text-xs text-slate-600">Kosongkan jika tidak diubah</span>
          )}
        </div>
        <div className="relative">
          <Lock
            className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="user-modal-password"
            type={showPassword ? 'text' : 'password'}
            name="password"
            required={!isEdit}
            value={formData.password}
            onChange={handleChange}
            placeholder={isEdit ? 'Masukkan password baru untuk reset' : 'Minimal 6 karakter'}
            className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl pl-9 pr-11 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25 transition"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            className="absolute inset-y-0 right-1 px-2.5 flex items-center text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            {showPassword ? (
              <EyeOff className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Eye className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={loading}
          className="min-h-[40px] px-5 py-2 rounded-xl text-sm font-semibold text-white bg-[#155ea3] hover:bg-[#0f3d6b] transition cursor-pointer shadow-xs disabled:opacity-50"
        >
          {loading ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Buat Akun Staf'}
        </button>
      </div>
    </form>
  );
}

export default function UserModal({ isOpen, onClose, userToEdit, onSaved }) {
  const [busy, setBusy] = useState(false);
  const isEdit = Boolean(userToEdit);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={busy}
      titleId="modal-user-title"
      title={isEdit ? 'Perbarui Data Staf' : 'Tambah Staf & Akun Baru'}
      subtitle={
        isEdit
          ? `Mengubah informasi akun untuk ${userToEdit.name}`
          : 'Daftarkan dokter, apoteker, atau staf logistik baru ke sistem klinik'
      }
      icon={
        <div className="w-9 h-9 rounded-xl bg-[#e8f2fc] text-[#155ea3] border border-[#b7d6f4] flex items-center justify-center">
          {isEdit ? (
            <UserCheck className="w-4 h-4" aria-hidden="true" />
          ) : (
            <UserPlus className="w-4 h-4" aria-hidden="true" />
          )}
        </div>
      }
      maxWidth="max-w-lg"
    >
      {isOpen && (
        <UserFormContent
          key={userToEdit?.id || 'new-user'}
          userToEdit={userToEdit}
          onSaved={onSaved}
          onClose={onClose}
          setBusy={setBusy}
        />
      )}
    </Modal>
  );
}
