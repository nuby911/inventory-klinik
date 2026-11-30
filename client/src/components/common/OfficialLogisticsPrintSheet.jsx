import React from 'react';
import { formatDateID, formatDateTimeWIB } from '../../utils/dateUtils';
import { BRAND, formatRackLabel, formatPharmacistDisplay } from '../../utils/brandConfig';

export default function OfficialLogisticsPrintSheet({
  periodLabel,
  currentUser,
  metrics = {},
  reorderList = [],
  receivedBatches = [],
  expiryAudit = [],
  inventoryMovement = [],
  signatories = {}
}) {
  const now = new Date();
  const printedDateLong = formatDateID(now, 'full').replace(/^[^,]+,\s*/, '');
  const printedDateTime = formatDateTimeWIB(now);

  const rawName = (currentUser?.name || signatories.admin?.name || '').trim();
  const adminDisplayName =
    !rawName || rawName.toLowerCase() === 'admin' ? 'Admin Logistik' : rawName;
  const printedByDisplay =
    adminDisplayName.toLowerCase() === 'admin logistik'
      ? 'Admin Logistik'
      : `${adminDisplayName} (Admin Logistik)`;

  const totalDispensedQty = inventoryMovement.reduce(
    (sum, m) => sum + (Number(m.dispensed_in_period) || 0),
    0
  );

  return (
    <table className="w-full border-collapse bg-white text-black font-sans text-[10pt] leading-[1.4]">
      {/* Repeating 12mm top spacer across every printed page */}
      <thead>
        <tr>
          <td className="p-0 border-0">
            <div className="h-[12mm]" />
          </td>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td className="px-[14mm] py-0 border-0 align-top">
            <div className="official-report-doc">
              {/* KOP SURAT RESMI KLINIK */}
              <header className="pb-2.5 mb-4">
                <div className="flex items-center gap-4 pb-2.5">
                  <img
                    src="/logo-badge.webp"
                    alt={`Logo ${BRAND.name}`}
                    width={56}
                    height={56}
                    className="w-14 h-14 object-contain shrink-0 grayscale contrast-125"
                  />
                  <div className="flex-1 text-center pr-14">
                    <div className="text-[15pt] font-extrabold uppercase tracking-[0.06em] text-black leading-tight">
                      {BRAND.upper}
                    </div>
                    <div className="text-[10pt] font-bold uppercase tracking-[0.04em] text-neutral-800 mt-0.5">
                      Instalasi Farmasi &amp; {BRAND.subBrand}
                    </div>
                    <div className="text-[8.5pt] text-neutral-700 mt-0.5">{BRAND.address}</div>
                    <div className="text-[8.5pt] font-medium text-neutral-700">{BRAND.sia}</div>
                  </div>
                </div>
                <div className="border-b-[2.5px] border-black" />
                <div className="border-b border-black mt-[2px]" />
              </header>

              {/* JUDUL & METADATA FORMAL */}
              <section className="mb-4 break-inside-avoid">
                <div className="text-center mb-3">
                  <h1 className="text-[12pt] font-extrabold uppercase tracking-[0.05em] text-black underline underline-offset-4">
                    LAPORAN REKAPITULASI LOGISTIK &amp; INVENTORI OBAT
                  </h1>
                  <p className="text-[9pt] text-neutral-700 mt-1">
                    Periode Pelaporan: <strong className="text-black">{periodLabel}</strong>
                  </p>
                </div>

                <table className="report-data-table w-full border-collapse border border-neutral-800 text-[8.5pt]">
                  <tbody>
                    <tr>
                      <td className="border border-neutral-400 bg-neutral-100 font-semibold px-2.5 py-1.5 w-[18%]">
                        Unit Kerja
                      </td>
                      <td className="border border-neutral-400 px-2.5 py-1.5 w-[32%]">
                        Gudang Logistik &amp; Inventori Farmasi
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
                  </tbody>
                </table>
              </section>

              {/* BAGIAN I: RINGKASAN KONDISI GUDANG */}
              <section className="mb-5 break-inside-avoid">
                <h2 className="text-[10pt] font-bold uppercase tracking-wide text-black mb-1.5">
                  I. Ringkasan Kondisi Gudang &amp; Mutasi Inventori
                </h2>

                <table className="w-full border-collapse border border-neutral-800 text-[8.5pt]">
                  <thead>
                    <tr className="bg-neutral-100 text-black font-bold text-center">
                      <th className="border border-neutral-500 px-2 py-1.5">Master Obat</th>
                      <th className="border border-neutral-500 px-2 py-1.5">Perlu Pengadaan</th>
                      <th className="border border-neutral-500 px-2 py-1.5">Batch Masuk</th>
                      <th className="border border-neutral-500 px-2 py-1.5">Unit Keluar (FEFO)</th>
                      <th className="border border-neutral-500 px-2 py-1.5">Peringatan ED</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="text-center">
                      <td className="border border-neutral-400 px-2 py-2">
                        <div className="text-[12.5pt] font-extrabold text-black tabular-nums">
                          {metrics.totalMedicines || 0}
                        </div>
                        <div className="text-[7.5pt] text-neutral-600 tabular-nums">
                          {(metrics.totalSellableUnits || 0).toLocaleString('id-ID')} unit layak jual
                        </div>
                      </td>
                      <td className="border border-neutral-400 px-2 py-2">
                        <div className="text-[12.5pt] font-extrabold text-black tabular-nums">
                          {metrics.reorderNeededCount || 0}
                        </div>
                        <div className="text-[7.5pt] text-neutral-600 tabular-nums">
                          {metrics.outOfStockCount || 0} habis · {metrics.criticalStockCount || 0} kritis ·{' '}
                          {metrics.lowStockCount || 0} menipis
                        </div>
                      </td>
                      <td className="border border-neutral-400 px-2 py-2">
                        <div className="text-[12.5pt] font-extrabold text-black tabular-nums">
                          {metrics.receivedBatchCount || 0}
                        </div>
                        <div className="text-[7.5pt] text-neutral-600 tabular-nums">
                          {(metrics.receivedUnitsTotal || 0).toLocaleString('id-ID')} unit diterima
                        </div>
                      </td>
                      <td className="border border-neutral-400 px-2 py-2">
                        <div className="text-[12.5pt] font-extrabold text-black tabular-nums">
                          {(metrics.dispensedUnitsTotal || 0).toLocaleString('id-ID')}
                        </div>
                        <div className="text-[7.5pt] text-neutral-600 tabular-nums">
                          {metrics.dispensedEventsCount || 0} pemotongan batch
                        </div>
                      </td>
                      <td className="border border-neutral-400 px-2 py-2">
                        <div className="text-[12.5pt] font-extrabold text-black tabular-nums">
                          {(metrics.nearExpiryBatchCount || 0) + (metrics.expiredBatchCount || 0)}
                        </div>
                        <div className="text-[7.5pt] text-neutral-600 tabular-nums">
                          {metrics.nearExpiryBatchCount || 0} ED ≤60h · {metrics.expiredBatchCount || 0} karantina
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </section>

              {/* BAGIAN II: DAFTAR OBAT PERLU PENGADAAN (REORDER) */}
              <section className="mb-5">
                <h2 className="text-[10pt] font-bold uppercase tracking-wide text-black mb-1.5">
                  II. Daftar Obat Perlu Pengadaan / Restock ({reorderList.length} Sediaan)
                </h2>

                {reorderList.length === 0 ? (
                  <div className="border border-neutral-400 px-3 py-3 text-center text-[8.5pt] text-neutral-600 italic">
                    Seluruh stok obat berada dalam batas aman. Tidak ada kebutuhan pengadaan mendesak.
                  </div>
                ) : (
                  <table className="report-data-table w-full border-collapse border border-neutral-800 text-[8pt]">
                    <thead>
                      <tr className="bg-neutral-100 text-black font-bold">
                        <th className="border border-neutral-500 px-1.5 py-1.5 text-center w-[5%]">No</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-left w-[15%]">Kode</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-left">Nama Sediaan Obat</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-left w-[12%]">Rak</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-right w-[13%]">Stok Aktif</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-right w-[10%]">Batas Min</th>
                        <th className="border border-neutral-500 px-1.5 py-1.5 text-center w-[10%]">Status</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-right w-[14%]">Saran Order</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reorderList.map((med, idx) => (
                        <tr key={med.id || idx} className="break-inside-avoid">
                          <td className="border border-neutral-400 px-1.5 py-1 text-center tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 font-mono tabular-nums">
                            {med.code}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 font-medium text-black">
                            {med.name}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 whitespace-nowrap">
                            {formatRackLabel(med.rack_location)}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 text-right font-semibold tabular-nums whitespace-nowrap">
                            {med.sellable_stock} {med.base_unit}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 text-right tabular-nums whitespace-nowrap">
                            {med.min_stock_alert}
                          </td>
                          <td className="border border-neutral-400 px-1.5 py-1 text-center font-bold uppercase text-[7.5pt]">
                            {med.stockStatus}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 text-right font-semibold tabular-nums whitespace-nowrap">
                            +{med.recommendedOrderQty} {med.base_unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>

              {/* BAGIAN III: REKAP PENERIMAAN BATCH MASUK (RESTOCK) */}
              <section className="mb-5">
                <h2 className="text-[10pt] font-bold uppercase tracking-wide text-black mb-1.5">
                  III. Rekapitulasi Penerimaan Batch Masuk ({receivedBatches.length} Batch)
                </h2>

                {receivedBatches.length === 0 ? (
                  <div className="border border-neutral-400 px-3 py-3 text-center text-[8.5pt] text-neutral-600 italic">
                    Tidak terdapat penerimaan batch obat masuk pada periode ini.
                  </div>
                ) : (
                  <table className="report-data-table w-full border-collapse border border-neutral-800 text-[8pt]">
                    <thead>
                      <tr className="bg-neutral-100 text-black font-bold">
                        <th className="border border-neutral-500 px-1.5 py-1.5 text-center w-[5%]">No</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-left w-[15%]">Waktu Terima</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-left">Nama Sediaan Obat</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-left w-[15%]">No. Batch</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-center w-[11%]">Tgl. ED</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-left w-[15%]">Distributor</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-right w-[13%]">Jumlah Masuk</th>
                      </tr>
                    </thead>
                    <tbody>
                      {receivedBatches.map((b, idx) => (
                        <tr key={b.id || idx} className="break-inside-avoid">
                          <td className="border border-neutral-400 px-1.5 py-1 text-center tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 font-mono tabular-nums whitespace-nowrap">
                            {formatDateTimeWIB(b.created_at)}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 font-medium text-black">
                            <div>{b.medicine_name}</div>
                            <div className="text-[7pt] font-mono text-neutral-600">
                              {b.medicine_code} · {formatRackLabel(b.rack_location)}
                            </div>
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 font-mono font-semibold tabular-nums">
                            {b.batch_number}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 font-mono text-center tabular-nums whitespace-nowrap">
                            {b.expired_date}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1">
                            {b.distributor || 'Supplier Utama'}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 text-right font-semibold tabular-nums whitespace-nowrap">
                            {b.received_qty} {b.base_unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>

              {/* BAGIAN IV: AUDIT KEDALUWARSA & STOK KARANTINA */}
              <section className="mb-5">
                <h2 className="text-[10pt] font-bold uppercase tracking-wide text-black mb-1.5">
                  IV. Audit Batch Mendekati Kedaluwarsa (≤ 60 Hari) &amp; Karantina ({expiryAudit.length} Batch)
                </h2>

                {expiryAudit.length === 0 ? (
                  <div className="border border-neutral-400 px-3 py-3 text-center text-[8.5pt] text-neutral-600 italic">
                    Tidak terdapat batch obat yang kedaluwarsa atau mendekati ED dalam 60 hari ke depan.
                  </div>
                ) : (
                  <table className="report-data-table w-full border-collapse border border-neutral-800 text-[8pt]">
                    <thead>
                      <tr className="bg-neutral-100 text-black font-bold">
                        <th className="border border-neutral-500 px-1.5 py-1.5 text-center w-[5%]">No</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-left w-[16%]">No. Batch</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-left">Nama Sediaan Obat</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-left w-[12%]">Rak</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-right w-[13%]">Sisa Stok</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-center w-[12%]">Tgl. ED</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-center w-[16%]">Status FEFO</th>
                      </tr>
                    </thead>
                    <tbody>
                      {expiryAudit.map((b, idx) => (
                        <tr key={b.id || idx} className="break-inside-avoid">
                          <td className="border border-neutral-400 px-1.5 py-1 text-center tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 font-mono font-semibold tabular-nums">
                            {b.batch_number}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 font-medium text-black">
                            {b.medicine_name}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 whitespace-nowrap">
                            {formatRackLabel(b.rack_location)}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 text-right font-semibold tabular-nums whitespace-nowrap">
                            {b.stock_qty} {b.base_unit}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 font-mono text-center tabular-nums whitespace-nowrap">
                            {b.expired_date}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 text-center font-bold tabular-nums">
                            {b.isExpired
                              ? 'KEDALUWARSA (KARANTINA)'
                              : b.daysUntilExpiry === 0
                              ? 'ED HARI INI'
                              : `${b.daysUntilExpiry} hari lagi`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>

              {/* BAGIAN V: POSISI STOK & PERGERAKAN KELUAR PER RAK */}
              <section className="mb-6">
                <h2 className="text-[10pt] font-bold uppercase tracking-wide text-black mb-1.5">
                  V. Posisi Stok Akhir &amp; Rekap Pengeluaran per Rak ({inventoryMovement.length} Sediaan)
                </h2>

                {inventoryMovement.length === 0 ? (
                  <div className="border border-neutral-400 px-3 py-3 text-center text-[8.5pt] text-neutral-600 italic">
                    Belum ada data master obat tercatat.
                  </div>
                ) : (
                  <table className="report-data-table w-full border-collapse border border-neutral-800 text-[8pt]">
                    <thead>
                      <tr className="bg-neutral-100 text-black font-bold">
                        <th className="border border-neutral-500 px-1.5 py-1.5 text-center w-[4%]">No</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-left w-[14%]">Kode</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-left">Nama Sediaan Obat</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-left w-[11%]">Rak</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-right w-[13%]">Keluar Periode</th>
                        <th className="border border-neutral-500 px-2 py-1.5 text-right w-[22%]">Stok Layak Jual</th>
                        <th className="border border-neutral-500 px-1.5 py-1.5 text-center w-[9%]">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inventoryMovement.map((m, idx) => (
                        <tr key={m.id || idx} className="break-inside-avoid align-top">
                          <td className="border border-neutral-400 px-1.5 py-1 text-center tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 font-mono tabular-nums whitespace-nowrap">
                            {m.code}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 font-medium text-black">
                            {m.name}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 whitespace-nowrap">
                            {formatRackLabel(m.rack_location)}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 text-right font-semibold tabular-nums whitespace-nowrap">
                            {m.dispensed_in_period} {m.base_unit}
                          </td>
                          <td className="border border-neutral-400 px-2 py-1 text-right tabular-nums">
                            <div className="font-semibold text-black">
                              {m.sellable_stock} {m.base_unit}
                            </div>
                            <div className="text-[7pt] text-neutral-600">{m.breakdownText}</div>
                          </td>
                          <td className="border border-neutral-400 px-1.5 py-1 text-center font-semibold">
                            {m.stockStatus}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-neutral-100 font-bold">
                        <td colSpan={4} className="border border-neutral-500 px-2 py-1.5 text-right uppercase text-[7.5pt]">
                          Total Akumulasi Gudang ({inventoryMovement.length} Sediaan)
                        </td>
                        <td className="border border-neutral-500 px-2 py-1.5 text-right tabular-nums">
                          {totalDispensedQty.toLocaleString('id-ID')} unit
                        </td>
                        <td className="border border-neutral-500 px-2 py-1.5 text-right tabular-nums">
                          {(metrics.totalSellableUnits || 0).toLocaleString('id-ID')} unit layak jual
                        </td>
                        <td className="border border-neutral-500 px-1.5 py-1.5 text-center">—</td>
                      </tr>
                    </tbody>
                  </table>
                )}
              </section>

              {/* PENUTUP & PENGESAHAN RESMI LOGISTIK (3 KOLOM) */}
              <footer className="break-inside-avoid pt-2">
                <p className="text-[8.5pt] text-neutral-800 mb-5 leading-relaxed">
                  Demikian laporan rekapitulasi logistik, penerimaan batch, pengadaan, dan audit
                  kedaluwarsa (FEFO) ini disusun berdasarkan data inventori Sistem Informasi{' '}
                  {BRAND.name} untuk dipergunakan sebagaimana mestinya.
                </p>

                <div className="text-right text-[9pt] text-black mb-4">
                  Bandar Lampung, {printedDateLong}
                </div>

                <div className="grid grid-cols-3 gap-6 text-center text-[8.5pt] text-black">
                  <div>
                    <div className="font-semibold">Dibuat Oleh,</div>
                    <div className="text-[7.5pt] text-neutral-700">Admin Logistik</div>
                    <div className="h-14" />
                    <div className="font-bold underline underline-offset-2">{adminDisplayName}</div>
                    <div className="text-[7.5pt] text-neutral-700 mt-0.5">Gudang &amp; Inventori</div>
                  </div>

                  <div>
                    <div className="font-semibold">Diperiksa Oleh,</div>
                    <div className="text-[7.5pt] text-neutral-700">Penanggung Jawab Farmasi</div>
                    <div className="h-14" />
                    <div className="font-bold underline underline-offset-2">
                      {signatories.pharmacist?.name
                        ? formatPharmacistDisplay(signatories.pharmacist.name)
                        : 'Apoteker Penanggung Jawab'}
                    </div>
                    <div className="text-[7.5pt] text-neutral-700 mt-0.5 font-mono">
                      {signatories.pharmacist?.sip_number || 'SIPA. .............................'}
                    </div>
                  </div>

                  <div>
                    <div className="font-semibold">Mengetahui / Menyetujui,</div>
                    <div className="text-[7.5pt] text-neutral-700">Pimpinan Klinik</div>
                    <div className="h-14" />
                    <div className="font-bold underline underline-offset-2">
                      Pimpinan {BRAND.name}
                    </div>
                    <div className="text-[7.5pt] text-neutral-700 mt-0.5">{BRAND.subBrand}</div>
                  </div>
                </div>

                <div className="mt-6 pt-2 border-t border-neutral-400 flex items-center justify-between text-[7.5pt] text-neutral-600">
                  <span>Dokumen Resmi Internal · Logistik &amp; Inventori {BRAND.name}</span>
                  <span className="font-mono tabular-nums">Dicetak: {printedDateTime}</span>
                </div>
              </footer>
            </div>
          </td>
        </tr>
      </tbody>
      {/* Repeating 12mm bottom spacer across every printed page */}
      <tfoot>
        <tr>
          <td className="p-0 border-0">
            <div className="h-[12mm]" />
          </td>
        </tr>
      </tfoot>
    </table>
  );
}
