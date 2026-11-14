import React, { useState, useEffect } from 'react';
import { 
  X, 
  UserPlus, 
  UserCheck, 
  Mail, 
  Phone, 
  Shield, 
  Lock, 
  FileBadge, 
  AlertCircle,
  Eye,
  EyeOff
} from 'lucide-react';
import { api } from '../../../services/api';

export default function UserModal({ isOpen, onClose, userToEdit, onSaved }) {
  const isEdit = Boolean(userToEdit);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'dokter',
    phone: '',
    sip_number: '',
    password: ''
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      if (userToEdit) {
        setFormData({
          name: userToEdit.name || '',
          email: userToEdit.email || '',
          role: userToEdit.role || 'dokter',
          phone: userToEdit.phone || '',
          sip_number: userToEdit.sip_number || '',
          password: ''
        });
      } else {
        setFormData({
          name: '',
          email: '',
          role: 'dokter',
          phone: '',
          sip_number: '',
          password: ''
        });
      }
      setShowPassword(false);
      setError(null);
    }
  }, [isOpen, userToEdit]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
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
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div 
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-user-title"
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150 max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-[#155ea3] flex items-center justify-center shadow-xs">
              {isEdit ? <UserCheck className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            </div>
            <div>
              <h2 id="modal-user-title" className="text-sm font-bold text-slate-900 leading-tight">
                {isEdit ? 'Perbarui Data Staf' : 'Tambah Staf & Akun Baru'}
              </h2>
              <p className="text-[11px] text-slate-500">
                {isEdit 
                  ? `Mengubah informasi akun untuk ${userToEdit.name}` 
                  : 'Daftarkan dokter, apoteker, atau staf logistik baru ke sistem klinik'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition cursor-pointer"
            title="Tutup (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Role Selection Tabs */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Role & Tanggung Jawab Klinis <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, role: 'dokter' }))}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                  formData.role === 'dokter'
                    ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500 text-emerald-900'
                    : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs">Dokter</span>
                  <span className={`w-2 h-2 rounded-full ${formData.role === 'dokter' ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                </div>
                <span className="text-[10px] text-slate-500 leading-tight">Pelayanan Medis & Tulis Resep</span>
              </button>

              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, role: 'apoteker' }))}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                  formData.role === 'apoteker'
                    ? 'border-teal-500 bg-teal-50/70 ring-1 ring-teal-500 text-teal-900'
                    : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs">Apoteker</span>
                  <span className={`w-2 h-2 rounded-full ${formData.role === 'apoteker' ? 'bg-teal-500' : 'bg-slate-300'}`} />
                </div>
                <span className="text-[10px] text-slate-500 leading-tight">Instalasi Farmasi & Dispensing</span>
              </button>

              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, role: 'admin' }))}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                  formData.role === 'admin'
                    ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500 text-indigo-900'
                    : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs">Admin</span>
                  <span className={`w-2 h-2 rounded-full ${formData.role === 'admin' ? 'bg-indigo-500' : 'bg-slate-300'}`} />
                </div>
                <span className="text-[10px] text-slate-500 leading-tight">Logistik Stok & Manajemen</span>
              </button>
            </div>
          </div>

          {/* Full Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Lengkap beserta Gelar <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="name"
              required
              autoFocus
              value={formData.name}
              onChange={handleChange}
              placeholder={formData.role === 'dokter' ? 'misal: dr. Budi Santoso, Sp.A' : formData.role === 'apoteker' ? 'misal: apt. Siti Rahmawati, S.Farm' : 'misal: Ahmad Fauzi'}
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#155ea3] focus:border-transparent transition"
            />
          </div>

          {/* Email & Phone Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Alamat Email (Login) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  name="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="staf@almedika.com"
                  className="w-full bg-white border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#155ea3] focus:border-transparent transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nomor WhatsApp / Telepon
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="0812-xxxx-xxxx"
                  className="w-full bg-white border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#155ea3] focus:border-transparent transition"
                />
              </div>
            </div>
          </div>

          {/* SIP / License Number */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700">
                {getSipLabel()}
              </label>
              <span className="text-[10px] text-slate-400">Untuk rekam medis elektronik</span>
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <FileBadge className="w-4 h-4" />
              </div>
              <input
                type="text"
                name="sip_number"
                value={formData.sip_number}
                onChange={handleChange}
                placeholder={getSipPlaceholder()}
                className="w-full bg-white border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 font-mono placeholder:font-sans placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#155ea3] focus:border-transparent transition"
              />
            </div>
          </div>

          {/* Password Section */}
          <div className="pt-1 border-t border-slate-100">
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700">
                {isEdit ? 'Reset Password (Opsional)' : 'Password Awal Akun'} {!isEdit && <span className="text-rose-500">*</span>}
              </label>
              {isEdit && (
                <span className="text-[10px] text-slate-400">Kosongkan jika tidak ingin diubah</span>
              )}
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                required={!isEdit}
                value={formData.password}
                onChange={handleChange}
                placeholder={isEdit ? 'Masukkan password baru untuk reset' : 'Minimal 6 karakter'}
                className="w-full bg-white border border-slate-300 rounded-xl pl-9 pr-10 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#155ea3] focus:border-transparent transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                title={showPassword ? 'Sembunyikan' : 'Tampilkan'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#155ea3] hover:bg-[#0e4377] transition cursor-pointer flex items-center gap-1.5 shadow-xs disabled:opacity-50"
            >
              {loading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <span>{isEdit ? 'Simpan Perubahan' : 'Buat Akun Staf'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
