import React from 'react';
import { BRAND } from '../../utils/brandConfig';

export function PrintSignatureColumn({
  heading,
  roleLabel,
  name,
  subtitle,
  monoSubtitle = false,
  spacerClass = 'h-14'
}) {
  return (
    <div>
      <div className="font-semibold">{heading}</div>
      {roleLabel && <div className="text-[7.5pt] text-neutral-700">{roleLabel}</div>}
      <div className={spacerClass} />
      <div className="font-bold underline underline-offset-2">{name}</div>
      {subtitle && (
        <div className={`text-[7.5pt] text-neutral-700 mt-0.5 ${monoSubtitle ? 'font-mono' : ''}`}>
          {subtitle}
        </div>
      )}
    </div>
  );
}

/**
 * Shared formal monochrome A4 print shell with Kop Surat Klinik El Medika,
 * repeating 12mm top/bottom page margins, metadata block, and signature footer.
 */
export default function OfficialPrintLayout({
  title,
  periodLabel,
  metadata,
  closingParagraph,
  printedDateLong,
  printedDateTime,
  signatures,
  footerLabel,
  children
}) {
  return (
    <table className="w-full border-collapse bg-white text-black font-sans text-[10pt] leading-[1.4]">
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
                    {title}
                  </h1>
                  <p className="text-[9pt] text-neutral-700 mt-1">
                    Periode Pelaporan: <strong className="text-black">{periodLabel}</strong>
                  </p>
                </div>
                {metadata}
              </section>

              {children}

              {/* PENUTUP & PENGESAHAN RESMI */}
              <footer className="break-inside-avoid pt-2">
                {closingParagraph && (
                  <p className="text-[8.5pt] text-neutral-800 mb-5 leading-relaxed">
                    {closingParagraph}
                  </p>
                )}

                <div className="text-right text-[9pt] text-black mb-4">
                  {BRAND.city}, {printedDateLong}
                </div>

                {signatures}

                <div className="mt-6 pt-2 border-t border-neutral-400 flex items-center justify-between text-[7.5pt] text-neutral-600">
                  <span>{footerLabel}</span>
                  <span className="font-mono tabular-nums">Dicetak: {printedDateTime}</span>
                </div>
              </footer>
            </div>
          </td>
        </tr>
      </tbody>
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
