import React, { useState } from 'react';
import { AlertTriangle, FileText } from 'lucide-react';
import { api } from '../../services/api';
import Modal from '../ui/Modal';
import FeedbackBanner from '../ui/FeedbackBanner';

const QUICK_REASONS = [
  'Resep perlu revisi / perbaikan dosis',
  'Pasien menolak atau membatalkan obat',
  'Kontraindikasi / riwayat alergi obat',
  'Stok fisik di apotek tidak tersedia'
];

function CancelPrescriptionForm({ prescription, onClose, onSuccess }) {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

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
        onSuccess?.(res.data);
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
    <form onSubmit={handleSubmit} className="p-5 space-y-4">
      {error && <FeedbackBanner type="error" message={error} onDismiss={() => setError(null)} />}

      <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 text-xs leading-relaxed">
        <span className="font-bold">Perhatian Klinis:</span> Pembatalan resep akan menghentikan alur peracikan obat di apotek. Log audit mencatat nama petugas, waktu, dan alasan pembatalan sesuai Permenkes No. 24/2022.
      </div>

      <div className="space-y-2">
        <span className="block text-sm font-semibold text-slate-700">
          Pilih Alasan Cepat
        </span>
        <div className="flex flex-wrap gap-2">
          {QUICK_REASONS.map((qr) => (
            <button
              key={qr}
              type="button"
              onClick={() => setReason(qr)}
              className="px-3 py-1.5 min-h-[32px] text-xs font-medium rounded-lg border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 transition-colors text-left"
            >
              {qr}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="cancellation-reason" className="block text-sm font-semibold text-slate-700">
          Alasan Pembatalan Resmi <span className="text-[#c81011]">*</span>
        </label>
        <textarea
          id="cancellation-reason"
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Tuliskan alasan klinis pembatalan resep…"
          className="w-full text-sm p-3 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-500 focus:ring-2 focus:ring-rose-500/30 focus:border-rose-600 transition-colors resize-none"
          required
        />
      </div>

      <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-200">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="px-4 py-2 min-h-[40px] border border-slate-300 bg-white rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
        >
          Kembali
        </button>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 min-h-[40px] bg-rose-700 hover:bg-rose-800 active:scale-[0.98] text-white rounded-lg text-sm font-semibold transition-[background-color,transform] duration-150 disabled:opacity-50 flex items-center gap-2"
        >
          {loading ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" aria-hidden="true" />
              <span>Membatalkan…</span>
            </>
          ) : (
            <>
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Konfirmasi Batalkan Resep</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}

export default function CancelPrescriptionModal({ isOpen, onClose, prescription, onSuccess }) {
  return (
    <Modal
      isOpen={Boolean(isOpen && prescription)}
      onClose={onClose}
      titleId="cancel-prescription-title"
      title="Batalkan Lembar Resep"
      subtitle={prescription ? `${prescription.prescription_code} · ${prescription.patient_name}` : ''}
      maxWidth="max-w-lg"
      icon={
        <div className="w-9 h-9 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
          <AlertTriangle className="w-5 h-5" aria-hidden="true" />
        </div>
      }
    >
      {isOpen && prescription && (
        <CancelPrescriptionForm
          key={prescription.id}
          prescription={prescription}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
}
