import React, { useState, useEffect } from 'react';
import { X, AlertTriangle, FileText } from 'lucide-react';
import { api } from '../../services/api';

const QUICK_REASONS = [
  'Resep perlu revisi / perbaikan dosis',
  'Pasien menolak atau membatalkan obat',
  'Kontraindikasi / riwayat alergi obat',
  'Stok fisik di apotek tidak tersedia'
];

export default function CancelPrescriptionModal({ isOpen, onClose, prescription, onSuccess }) {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setError(null);
      setLoading(false);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && !loading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen || !prescription) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed) {
      setError('Alasan pembatalan resep wajib diisi sesuai standar audit medis.');
      return;
    }
    if (trimmed.length < 5) {
      setError('Alasan pembatalan terlalu singkat (minimal 5 karakter).');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await api.updatePrescriptionStatus(prescription.id, 'cancelled', trimmed);
      if (res.success) {
        if (onSuccess) {
          onSuccess(res.data);
        }
        onClose();
      } else {
        setError(res.message || 'Gagal membatalkan resep.');
      }
    } catch (err) {
      setError(err.message || 'Terjadi kesalahan sistem saat membatalkan resep.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-fade-in">
      <div 
        className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden transform transition-all"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-prescription-title"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-rose-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-100 flex items-center justify-center text-rose-700 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 id="cancel-prescription-title" className="text-sm font-bold text-slate-900">
                Batalkan Lembar Resep
              </h3>
              <p className="text-[11px] text-slate-500 font-mono">
                {prescription.prescription_code} • {prescription.patient_name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg transition-colors disabled:opacity-50"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-amber-900 text-[11px] leading-relaxed">
            <span className="font-bold">Perhatian Klinis:</span> Pembatalan resep akan menghentikan alur peracikan obat di apotek. Log audit mencatat nama petugas, waktu, dan alasan pembatalan ini sesuai Permenkes No. 24/2022.
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              Pilih Alasan Cepat:
            </label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_REASONS.map((qr) => (
                <button
                  key={qr}
                  type="button"
                  onClick={() => setReason(qr)}
                  className="px-2.5 py-1 text-[11px] rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors text-left"
                >
                  {qr}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cancellation-reason" className="block text-xs font-bold text-slate-700">
              Alasan Pembatalan Resmi <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="cancellation-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Tuliskan alasan klinis pembatalan resep..."
              className="w-full text-xs p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-hidden transition resize-none"
              required
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Kembali
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 active:scale-98 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              {loading ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Membatalkan...</span>
                </>
              ) : (
                <>
                  <FileText className="w-3.5 h-3.5" />
                  <span>Konfirmasi Batalkan Resep</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
