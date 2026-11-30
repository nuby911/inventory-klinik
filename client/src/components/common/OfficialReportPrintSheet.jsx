import React from 'react';
import { formatDateID, formatDateTimeWIB } from '../../utils/dateUtils';
import {
  BRAND,
  ROLE_LABELS,
  formatDoctorDisplay,
  formatPharmacistDisplay
} from '../../utils/brandConfig';
import { isOtcPrescription } from '../../utils/clinicalUtils';
import OfficialPrintLayout, { PrintSignatureColumn } from './OfficialPrintLayout';

const STATUS_TEXT = {
  pending: 'Menunggu',
  preparing: 'Diracik',
  completed: 'Selesai',
  cancelled: 'Dibatalkan'
};

function OfficialReportPrintSheet({
  periodLabel,
  currentUser,
  metrics,
  topMedicines = [],
  dailyTrends = [],
  prescriptions = [],
  signatories = {}
}) {
  const now = new Date();
  const printedDateLong = formatDateID(now, 'full').replace(/^[^,]+,\s*/, '');
  const printedDateTime = formatDateTimeWIB(now);
  const roleLabel = ROLE_LABELS[currentUser?.role] || currentUser?.role || 'Petugas';
  const rawName = (currentUser?.name || '').trim();
  const printedByDisplay =
    !rawName
      ? roleLabel
      : rawName.toLowerCase() === roleLabel.toLowerCase() ||
        rawName.toLowerCase() === (currentUser?.role || '').toLowerCase()
      ? rawName
      : `${rawName} (${roleLabel})`;

  const totalTopQty = topMedicines.reduce((sum, m) => sum + (Number(m.total_quantity_base) || 0), 0);
  const totalTopFreq = topMedicines.reduce(
    (sum, m) => sum + (Number(m.prescription_frequency) || 0),
    0
  );

  const dailyTotals = dailyTrends.reduce(
    (acc, t) => ({
      total: acc.total + (Number(t.total) || 0),
      completed: acc.completed + (Number(t.completed) || 0),
      preparing: acc.preparing + (Number(t.preparing) || 0),
      pending: acc.pending + (Number(t.pending) || 0),
      cancelled: acc.cancelled + (Number(t.cancelled) || 0)
    }),
    { total: 0, completed: 0, preparing: 0, pending: 0, cancelled: 0 }
  );
  const overallDailyRate =
    dailyTotals.total > 0 ? Math.round((dailyTotals.completed / dailyTotals.total) * 100) : 0;

  const activeDoctors =
    Array.isArray(signatories.doctors) && signatories.doctors.length > 0
      ? signatories.doctors
      : signatories.doctor
      ? [signatories.doctor]
      : BRAND.doctors.map((name) => ({ name, sip_number: null }));

  const doctorsSummaryLine = activeDoctors.map((d) => formatDoctorDisplay(d.name)).join(' · ');

  const pharmacistName = signatories.pharmacist?.name
    ? formatPharmacistDisplay(signatories.pharmacist.name)
    : 'Apoteker Penanggung Jawab';
  const pharmacistSip = signatories.pharmacist?.sip_number || 'SIPA. .............................';
  const hasTwoDoctors = activeDoctors.length >= 2;
  const sigSpacer = hasTwoDoctors ? 'h-14' : 'h-16';

  const pharmacistAndDirectorSigs = (
    <>
      <PrintSignatureColumn
        heading="Penanggung Jawab Farmasi,"
        name={pharmacistName}
        subtitle={pharmacistSip}
        monoSubtitle
        spacerClass={sigSpacer}
      />
      <PrintSignatureColumn
        heading="Mengetahui / Menyetujui,"
        name={`Pimpinan ${BRAND.name}`}
        subtitle={BRAND.subBrand}
        spacerClass={sigSpacer}
      />
    </>
  );

  return (
    <OfficialPrintLayout
      title="LAPORAN REKAPITULASI PELAYANAN FARMASI & PERESEPAN"
      periodLabel={periodLabel}
      printedDateLong={printedDateLong}
      printedDateTime={printedDateTime}
      footerLabel={`Dokumen Resmi Internal · SIM Farmasi ${BRAND.name}`}
      closingParagraph={`Demikian laporan rekapitulasi pelayanan farmasi dan peresepan ini disusun berdasarkan data operasional Sistem Informasi ${BRAND.name} untuk dipergunakan sebagaimana mestinya.`}
      metadata={
        <table className="report-data-table w-full border-collapse border border-neutral-800 text-[8.5pt]">
          <tbody>
            <tr>
              <td className="border border-neutral-400 bg-neutral-100 font-semibold px-2.5 py-1.5 w-[18%]">
                Unit Pelayanan
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5 w-[32%]">
                Instalasi Farmasi &amp; Pelayanan Medis
              </td>
              <td className="border border-neutral-400 bg-neutral-100 font-semibold px-2.5 py-1.5 w-[18%]">
                Tanggal Cetak
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5 w-[32%] tabular-nums">
                {printedDateTime}
              </td>
            </tr>
            <tr>
              <td className="border border-neutral-400 bg-neutral-100 font-semibold px-2.5 py-1.5">
                Periode Data
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5 font-semibold">
                {periodLabel}
              </td>
              <td className="border border-neutral-400 bg-neutral-100 font-semibold px-2.5 py-1.5">
                Dicetak Oleh
              </td>
              <td className="border border-neutral-400 px-2.5 py-1.5">{printedByDisplay}</td>
            </tr>
            <tr>
              <td className="border border-neutral-400 bg-neutral-100 font-semibold px-2.5 py-1.5">
                Dokter Praktik
              </td>
              <td colSpan={3} className="border border-neutral-400 px-2.5 py-1.5 font-semibold text-black">
                {doctorsSummaryLine}
              </td>
            </tr>
          </tbody>
        </table>
      }
      signatures={
        hasTwoDoctors ? (
          <div className="space-y-6 text-center text-[8.5pt] text-black">
            <div className="grid grid-cols-2 gap-10">
              {activeDoctors.slice(0, 2).map((doc, idx) => (
                <PrintSignatureColumn
                  key={doc.id || doc.name || idx}
                  heading={`Dokter Praktik ${idx === 0 ? 'I' : 'II'},`}
                  name={formatDoctorDisplay(doc.name)}
                  subtitle={doc.sip_number || 'SIP. ..............................'}
                  monoSubtitle
                  spacerClass="h-14"
                />
              ))}
            </div>
            <div className="grid grid-cols-2 gap-10">{pharmacistAndDirectorSigs}</div>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-6 text-center text-[8.5pt] text-black">
            <PrintSignatureColumn
              heading="Penanggung Jawab Medis,"
              name={
                activeDoctors[0]?.name
                  ? formatDoctorDisplay(activeDoctors[0].name)
                  : 'Dokter Penanggung Jawab'
              }
              subtitle={activeDoctors[0]?.sip_number || 'SIP. ..............................'}
              monoSubtitle
              spacerClass="h-16"
            />
            {pharmacistAndDirectorSigs}
          </div>
        )
      }
    >
      {/* BAGIAN I: RINGKASAN KINERJA PELAYANAN */}
      <section className="mb-5 break-inside-avoid">
        <h2 className="text-[10pt] font-bold uppercase tracking-wide text-black mb-1.5">
          I. Ringkasan Kinerja Pelayanan Resep
        </h2>

        <table className="w-full border-collapse border border-neutral-800 text-[9pt]">
          <thead>
            <tr className="bg-neutral-100 text-black font-bold text-center">
              <th className="border border-neutral-500 px-2.5 py-1.5">Total Resep Masuk</th>
              <th className="border border-neutral-500 px-2.5 py-1.5">Selesai Diserahkan</th>
              <th className="border border-neutral-500 px-2.5 py-1.5">Menunggu / Diracik</th>
              <th className="border border-neutral-500 px-2.5 py-1.5">Resep Dibatalkan</th>
              <th className="border border-neutral-500 px-2.5 py-1.5">Pembelian Umum</th>
            </tr>
          </thead>
          <tbody>
            <tr className="text-center">
              <td className="border border-neutral-400 px-2.5 py-2">
                <div className="text-[13pt] font-extrabold text-black tabular-nums">
                  {metrics.totalPrescriptions || 0}
                </div>
                <div className="text-[7.5pt] text-neutral-600">lembar resep</div>
              </td>
              <td className="border border-neutral-400 px-2.5 py-2">
                <div className="text-[13pt] font-extrabold text-black tabular-nums">
                  {metrics.completedPrescriptions || 0}
                </div>
                <div className="text-[7.5pt] text-neutral-700 font-semibold tabular-nums">
                  ({metrics.completionRate || 0}% terselesaikan)
                </div>
              </td>
              <td className="border border-neutral-400 px-2.5 py-2">
                <div className="text-[13pt] font-extrabold text-black tabular-nums">
                  {(metrics.pendingPrescriptions || 0) + (metrics.preparingPrescriptions || 0)}
                </div>
                <div className="text-[7.5pt] text-neutral-600 tabular-nums">
                  {metrics.pendingPrescriptions || 0} tunggu · {metrics.preparingPrescriptions || 0} diracik
                </div>
              </td>
              <td className="border border-neutral-400 px-2.5 py-2">
                <div className="text-[13pt] font-extrabold text-black tabular-nums">
                  {metrics.cancelledPrescriptions || 0}
                </div>
                <div className="text-[7.5pt] text-neutral-600">tercatat audit</div>
              </td>
              <td className="border border-neutral-400 px-2.5 py-2">
                <div className="text-[13pt] font-extrabold text-black tabular-nums">
                  {metrics.otcPrescriptions || 0}
                </div>
                <div className="text-[7.5pt] text-neutral-600">transaksi bebas</div>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* BAGIAN II: REKAPITULASI PENGELUARAN OBAT TERBANYAK */}
      <section className="mb-5">
        <h2 className="text-[10pt] font-bold uppercase tracking-wide text-black mb-1.5">
          II. Rekapitulasi Pengeluaran Obat Terbanyak (Top {topMedicines.length})
        </h2>

        {topMedicines.length === 0 ? (
          <div className="border border-neutral-400 px-3 py-3 text-center text-[8.5pt] text-neutral-600 italic">
            Tidak terdapat data pengeluaran obat pada periode pelaporan ini.
          </div>
        ) : (
          <table className="report-data-table w-full border-collapse border border-neutral-800 text-[8.5pt]">
            <thead>
              <tr className="bg-neutral-100 text-black font-bold">
                <th className="border border-neutral-500 px-2 py-1.5 text-center w-[6%]">No</th>
                <th className="border border-neutral-500 px-2 py-1.5 text-left w-[17%]">Kode Obat</th>
                <th className="border border-neutral-500 px-2.5 py-1.5 text-left">Nama Sediaan Obat</th>
                <th className="border border-neutral-500 px-2 py-1.5 text-center w-[12%]">Kategori</th>
                <th className="border border-neutral-500 px-2 py-1.5 text-center w-[13%]">Frekuensi</th>
                <th className="border border-neutral-500 px-2.5 py-1.5 text-right w-[18%]">Total Keluar</th>
              </tr>
            </thead>
            <tbody>
              {topMedicines.map((med, idx) => (
                <tr key={med.id || idx} className="break-inside-avoid">
                  <td className="border border-neutral-400 px-2 py-1 text-center tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="border border-neutral-400 px-2 py-1 font-mono text-[8pt] tabular-nums">
                    {med.medicine_code || '-'}
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-1 font-medium text-black">
                    {med.medicine_name}
                  </td>
                  <td className="border border-neutral-400 px-2 py-1 text-center capitalize">
                    {med.category || '-'}
                  </td>
                  <td className="border border-neutral-400 px-2 py-1 text-center tabular-nums">
                    {med.prescription_frequency || 0}x
                  </td>
                  <td className="border border-neutral-400 px-2.5 py-1 text-right font-semibold tabular-nums whitespace-nowrap">
                    {med.total_quantity_base || 0} {med.base_unit}
                  </td>
                </tr>
              ))}
              <tr className="bg-neutral-100 font-bold">
                <td colSpan={4} className="border border-neutral-500 px-2.5 py-1.5 text-right uppercase text-[8pt]">
                  Total Akumulasi Top {topMedicines.length} Obat
                </td>
                <td className="border border-neutral-500 px-2 py-1.5 text-center tabular-nums">
                  {totalTopFreq}x
                </td>
                <td className="border border-neutral-500 px-2.5 py-1.5 text-right tabular-nums">
                  {totalTopQty} Unit Dasar
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </section>

      {/* BAGIAN III: REKAPITULASI AKTIVITAS HARIAN */}
      <section className="mb-5">
        <h2 className="text-[10pt] font-bold uppercase tracking-wide text-black mb-1.5">
          III. Rekapitulasi Aktivitas Resep Harian
        </h2>

        {dailyTrends.length === 0 ? (
          <div className="border border-neutral-400 px-3 py-3 text-center text-[8.5pt] text-neutral-600 italic">
            Tidak terdapat catatan aktivitas resep harian pada periode ini.
          </div>
        ) : (
          <table className="report-data-table w-full border-collapse border border-neutral-800 text-[8.5pt]">
            <thead>
              <tr className="bg-neutral-100 text-black font-bold">
                <th className="border border-neutral-500 px-2.5 py-1.5 text-left">Tanggal</th>
                <th className="border border-neutral-500 px-2 py-1.5 text-center">Total</th>
                <th className="border border-neutral-500 px-2 py-1.5 text-center">Selesai</th>
                <th className="border border-neutral-500 px-2 py-1.5 text-center">Diracik</th>
                <th className="border border-neutral-500 px-2 py-1.5 text-center">Menunggu</th>
                <th className="border border-neutral-500 px-2 py-1.5 text-center">Batal</th>
                <th className="border border-neutral-500 px-2.5 py-1.5 text-right">Tingkat Layanan</th>
              </tr>
            </thead>
            <tbody>
              {dailyTrends.map((t) => {
                const rate = t.total > 0 ? Math.round((t.completed / t.total) * 100) : 0;
                return (
                  <tr key={t.date} className="break-inside-avoid">
                    <td className="border border-neutral-400 px-2.5 py-1 font-mono tabular-nums">
                      {t.date}
                    </td>
                    <td className="border border-neutral-400 px-2 py-1 text-center font-semibold tabular-nums">
                      {t.total || 0}
                    </td>
                    <td className="border border-neutral-400 px-2 py-1 text-center tabular-nums">
                      {t.completed || 0}
                    </td>
                    <td className="border border-neutral-400 px-2 py-1 text-center tabular-nums">
                      {t.preparing || 0}
                    </td>
                    <td className="border border-neutral-400 px-2 py-1 text-center tabular-nums">
                      {t.pending || 0}
                    </td>
                    <td className="border border-neutral-400 px-2 py-1 text-center tabular-nums">
                      {t.cancelled || 0}
                    </td>
                    <td className="border border-neutral-400 px-2.5 py-1 text-right font-semibold tabular-nums">
                      {rate}%
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-neutral-100 font-bold">
                <td className="border border-neutral-500 px-2.5 py-1.5 uppercase text-[8pt]">
                  Total Periode ({dailyTrends.length} Hari)
                </td>
                <td className="border border-neutral-500 px-2 py-1.5 text-center tabular-nums">
                  {dailyTotals.total}
                </td>
                <td className="border border-neutral-500 px-2 py-1.5 text-center tabular-nums">
                  {dailyTotals.completed}
                </td>
                <td className="border border-neutral-500 px-2 py-1.5 text-center tabular-nums">
                  {dailyTotals.preparing}
                </td>
                <td className="border border-neutral-500 px-2 py-1.5 text-center tabular-nums">
                  {dailyTotals.pending}
                </td>
                <td className="border border-neutral-500 px-2 py-1.5 text-center tabular-nums">
                  {dailyTotals.cancelled}
                </td>
                <td className="border border-neutral-500 px-2.5 py-1.5 text-right tabular-nums">
                  {overallDailyRate}%
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </section>

      {/* BAGIAN IV: RINCIAN SELURUH TRANSAKSI RESEP */}
      <section className="mb-6">
        <h2 className="text-[10pt] font-bold uppercase tracking-wide text-black mb-1.5">
          IV. Rincian Daftar Transaksi Resep ({prescriptions.length} Transaksi)
        </h2>

        {prescriptions.length === 0 ? (
          <div className="border border-neutral-400 px-3 py-3 text-center text-[8.5pt] text-neutral-600 italic">
            Tidak terdapat rincian transaksi resep pada periode ini.
          </div>
        ) : (
          <table className="report-data-table w-full border-collapse border border-neutral-800 text-[8pt]">
            <thead>
              <tr className="bg-neutral-100 text-black font-bold">
                <th className="border border-neutral-500 px-1.5 py-1.5 text-center w-[4%]">No</th>
                <th className="border border-neutral-500 px-2 py-1.5 text-left w-[14%]">No. Resep</th>
                <th className="border border-neutral-500 px-2 py-1.5 text-left w-[15%]">Waktu (WIB)</th>
                <th className="border border-neutral-500 px-2 py-1.5 text-left w-[17%]">Pasien / Pembeli</th>
                <th className="border border-neutral-500 px-2 py-1.5 text-left w-[14%]">Pemeriksa</th>
                <th className="border border-neutral-500 px-2 py-1.5 text-left">Rincian Obat</th>
                <th className="border border-neutral-500 px-1.5 py-1.5 text-center w-[10%]">Status</th>
              </tr>
            </thead>
            <tbody>
              {prescriptions.map((p, idx) => {
                const otc = isOtcPrescription(p);
                return (
                  <tr key={p.id || idx} className="break-inside-avoid align-top">
                    <td className="border border-neutral-400 px-1.5 py-1 text-center tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-neutral-400 px-2 py-1 font-mono font-semibold whitespace-nowrap tabular-nums">
                      {p.prescription_code}
                    </td>
                    <td className="border border-neutral-400 px-2 py-1 font-mono whitespace-nowrap tabular-nums">
                      {formatDateTimeWIB(p.created_at)}
                    </td>
                    <td className="border border-neutral-400 px-2 py-1">
                      <div className="font-semibold text-black">
                        {otc ? 'Pembeli Umum' : (p.patient_name || 'Pasien')}
                      </div>
                      {!otc && p.medical_record_number && (
                        <div className="font-mono text-[7.5pt] text-neutral-600 tabular-nums">
                          {p.medical_record_number}
                        </div>
                      )}
                    </td>
                    <td className="border border-neutral-400 px-2 py-1">
                      {otc
                        ? formatPharmacistDisplay(p.doctor_name)
                        : formatDoctorDisplay(p.doctor_name)}
                    </td>
                    <td className="border border-neutral-400 px-2 py-1 break-words leading-snug">
                      {p.medicines_summary || `${p.item_count || 0} item obat`}
                    </td>
                    <td className="border border-neutral-400 px-1.5 py-1 text-center font-semibold whitespace-nowrap">
                      {STATUS_TEXT[p.status] || p.status}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </OfficialPrintLayout>
  );
}

export default React.memo(OfficialReportPrintSheet);
