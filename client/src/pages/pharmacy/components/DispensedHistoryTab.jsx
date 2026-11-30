import React, { useState, useMemo } from 'react';
import { Clock, Printer, PackageCheck } from 'lucide-react';
import { formatDateTimeWIB } from '../../../utils/dateUtils';
import { formatDoctorDisplay, formatPharmacistDisplay } from '../../../utils/brandConfig';
import { PrescriptionStatusBadge } from '../../../components/ui/StatusBadge';
import PaginationBar from '../../../components/ui/PaginationBar';

const PAGE_SIZE = 15;

function isOtcRx(rx) {
  return (
    rx.prescription_code?.startsWith('APT-') ||
    rx.prescription_type === 'otc' ||
    rx.doctor_role === 'apoteker' ||
    rx.medical_record_number === 'UMUM'
  );
}

export default function DispensedHistoryTab({ completedPrescriptions = [], onOpenEtiket }) {
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(completedPrescriptions.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return completedPrescriptions.slice(start, start + PAGE_SIZE);
  }, [completedPrescriptions, safePage]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
      <div className="border-b border-slate-200 pb-3 flex items-center gap-2">
        <PackageCheck className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
        <h2 className="font-bold text-base text-[#0f3d6b]">
          Riwayat Resep Selesai Diserahkan ({completedPrescriptions.length})
        </h2>
      </div>

      {/* Mobile Card View */}
      <div className="divide-y divide-slate-200 sm:hidden">
        {paginatedRows.length === 0 ? (
          <div className="py-8 text-center text-slate-600 text-sm">
            Belum ada riwayat resep yang diserahkan.
          </div>
        ) : (
          paginatedRows.map((rx) => {
            const otc = isOtcRx(rx);
            return (
              <div key={rx.id} className="py-3.5 space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono font-bold text-[#155ea3] tabular-nums">
                      {rx.prescription_code}
                    </span>
                    {otc && (
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded-full">
                        Pembelian Umum
                      </span>
                    )}
                  </div>
                  <PrescriptionStatusBadge status="completed" />
                </div>

                <div>
                  <div className="font-semibold text-slate-900">
                    {otc ? 'Pembeli Umum' : rx.patient_name}
                  </div>
                  {!otc && rx.medical_record_number && (
                    <div className="text-xs text-slate-600 font-mono tabular-nums">
                      {rx.medical_record_number}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                  <span>
                    {otc ? formatPharmacistDisplay(rx.doctor_name) : formatDoctorDisplay(rx.doctor_name)}
                  </span>
                  <div className="inline-flex items-center gap-1 font-mono bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>{formatDateTimeWIB(rx.created_at)}</span>
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenEtiket(rx)}
                    className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl text-xs font-semibold cursor-pointer transition"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                    <span>Cetak Struk</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left text-sm text-slate-700 border-collapse">
          <thead className="bg-slate-50 text-slate-700 font-bold uppercase text-xs border-y border-slate-200">
            <tr>
              <th className="py-3 px-3.5 whitespace-nowrap">No. Resep</th>
              <th className="py-3 px-3.5">Pasien / Pembeli</th>
              <th className="py-3 px-3.5">Penulis Resep / Asal</th>
              <th className="py-3 px-3.5 whitespace-nowrap">Waktu Resep Masuk</th>
              <th className="py-3 px-3.5 whitespace-nowrap">Status</th>
              <th className="py-3 px-3.5 text-right whitespace-nowrap">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginatedRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-600 text-sm">
                  Belum ada riwayat resep yang diserahkan.
                </td>
              </tr>
            ) : (
              paginatedRows.map((rx) => {
                const otc = isOtcRx(rx);
                return (
                  <tr key={rx.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-3.5 font-mono font-bold text-[#155ea3] whitespace-nowrap tabular-nums">
                      <div className="flex items-center gap-1.5">
                        <span>{rx.prescription_code}</span>
                        {otc && (
                          <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded">
                            Umum
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-slate-900">
                        {otc ? 'Pembeli Umum' : rx.patient_name}
                      </div>
                      {!otc && rx.medical_record_number && (
                        <div className="text-xs font-mono text-slate-600 tabular-nums">
                          {rx.medical_record_number}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3.5">
                      {otc ? (
                        <span className="font-medium text-slate-800">
                          {formatPharmacistDisplay(rx.doctor_name)}
                        </span>
                      ) : (
                        <span>{formatDoctorDisplay(rx.doctor_name)}</span>
                      )}
                    </td>
                    <td className="py-3 px-3.5 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                      {formatDateTimeWIB(rx.created_at)}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <PrescriptionStatusBadge status="completed" />
                    </td>
                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenEtiket(rx)}
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer transition"
                      >
                        <Printer className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                        <span>Cetak Struk</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <PaginationBar
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={completedPrescriptions.length}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
        itemLabel="resep"
      />
    </div>
  );
}
