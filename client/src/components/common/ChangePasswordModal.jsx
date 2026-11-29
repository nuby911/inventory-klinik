import React, { useState } from 'react';
import { Lock, KeyRound, Eye, EyeOff } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/useAuth';
import Modal from '../ui/Modal';
import FeedbackBanner from '../ui/FeedbackBanner';

function ChangePasswordForm({ currentUser, onClose }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!currentPassword) {
      setError('Password saat ini wajib diisi.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setError('Password baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi password baru tidak cocok.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.changePassword({ currentPassword, newPassword });
      setSuccessMsg(res.message || 'Password akun berhasil diubah.');
      setTimeout(() => {
        onClose();
      }, 1400);
    } catch (err) {
      setError(err.message || 'Gagal mengubah password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-5 space-y-4">
      {/* User Identity Summary */}
      <div className="flex items-center justify-between gap-2 bg-slate-50 rounded-xl p-3 border border-slate-200 text-sm">
        <div className="min-w-0">
          <div className="font-semibold text-slate-900 truncate">{currentUser?.name}</div>
          <div className="text-xs text-slate-600 font-mono truncate">{currentUser?.email}</div>
        </div>
        <span className="text-xs font-semibold uppercase bg-[#e8f2fc] text-[#0f3d6b] border border-[#b7d6f4] px-2.5 py-0.5 rounded-full shrink-0">
          {currentUser?.role}
        </span>
      </div>

      {error && <FeedbackBanner type="error" message={error} onDismiss={() => setError(null)} />}
      {successMsg && <FeedbackBanner type="success" message={successMsg} />}

      {/* Current Password */}
      <div>
        <label htmlFor="cp-current" className="block text-sm font-semibold text-slate-700 mb-1">
          Password Saat Ini <span className="text-[#c81011]">*</span>
        </label>
        <div className="relative">
          <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            id="cp-current"
            name="currentPassword"
            type={showCurrent ? 'text' : 'password'}
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Masukkan password saat ini…"
            className="w-full h-10 bg-white border border-slate-300 rounded-lg pl-9 pr-11 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/20"
          />
          <button
            type="button"
            onClick={() => setShowCurrent(!showCurrent)}
            aria-label={showCurrent ? 'Sembunyikan password saat ini' : 'Tampilkan password saat ini'}
            className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-md"
          >
            {showCurrent ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* New Password */}
      <div>
        <label htmlFor="cp-new" className="block text-sm font-semibold text-slate-700 mb-1">
          Password Baru <span className="text-[#c81011]">*</span>
        </label>
        <div className="relative">
          <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            id="cp-new"
            name="newPassword"
            type={showNew ? 'text' : 'password'}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimal 6 karakter…"
            className="w-full h-10 bg-white border border-slate-300 rounded-lg pl-9 pr-11 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/20"
          />
          <button
            type="button"
            onClick={() => setShowNew(!showNew)}
            aria-label={showNew ? 'Sembunyikan password baru' : 'Tampilkan password baru'}
            className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-md"
          >
            {showNew ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Confirm Password */}
      <div>
        <label htmlFor="cp-confirm" className="block text-sm font-semibold text-slate-700 mb-1">
          Konfirmasi Password Baru <span className="text-[#c81011]">*</span>
        </label>
        <div className="relative">
          <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            id="cp-confirm"
            name="confirmPassword"
            type={showConfirm ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Ulangi password baru…"
            className="w-full h-10 bg-white border border-slate-300 rounded-lg pl-9 pr-11 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/20"
          />
          <button
            type="button"
            onClick={() => setShowConfirm(!showConfirm)}
            aria-label={showConfirm ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'}
            className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-md"
          >
            {showConfirm ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="px-4 py-2 min-h-[40px] rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 min-h-[40px] rounded-lg text-sm font-semibold text-white bg-[#155ea3] hover:bg-[#0f3d6b] transition-colors flex items-center gap-2 disabled:opacity-50"
        >
          {loading ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" aria-hidden="true" />
              <span>Menyimpan…</span>
            </>
          ) : (
            <span>Simpan Password Baru</span>
          )}
        </button>
      </div>
    </form>
  );
}

export default function ChangePasswordModal({ isOpen, onClose }) {
  const { currentUser } = useAuth();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      titleId="modal-change-password-title"
      title="Ubah Password Akun"
      subtitle="Perbarui kata sandi untuk keamanan akses klinik"
      maxWidth="max-w-md"
      icon={
        <div className="w-9 h-9 rounded-lg bg-[#e8f2fc] text-[#155ea3] flex items-center justify-center">
          <KeyRound className="w-5 h-5" aria-hidden="true" />
        </div>
      }
    >
      {isOpen && <ChangePasswordForm currentUser={currentUser} onClose={onClose} />}
    </Modal>
  );
}
