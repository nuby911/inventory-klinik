import React, { useEffect } from 'react';
import {
  LayoutDashboard,
  History,
  Pill,
  ClipboardList,
  ClipboardPenLine,
  AlertTriangle,
  PackagePlus,
  PackageCheck,
  Boxes,
  Warehouse,
  FileBarChart2,
  Users,
  Store,
  X
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { BRAND } from '../../utils/brandConfig';

export default function Sidebar({
  activeSubTab,
  setActiveSubTab,
  mobileOpen,
  setMobileOpen,
  pendingQueueCount = 0
}) {
  const { currentUser } = useAuth();

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen, setMobileOpen]);

  const getNavSections = () => {
    const navSections = [
      {
        category: 'Menu Utama',
        items: [
          { id: 'dashboard', label: 'Dashboard Operasional', icon: LayoutDashboard },
          { id: 'reports', label: 'Rekap & Laporan', icon: FileBarChart2 }
        ]
      }
    ];

    if (currentUser?.role === 'dokter') {
      navSections.push({
        category: 'Pelayanan Medis',
        items: [
          { id: 'write_prescription', label: 'Tulis E-Resep', icon: ClipboardPenLine },
          { id: 'prescription_history', label: 'Riwayat Resep', icon: History },
          { id: 'medicine_catalog', label: 'Katalog & Stok Obat', icon: Pill }
        ]
      });
    } else if (currentUser?.role === 'apoteker') {
      navSections.push({
        category: 'Instalasi Farmasi',
        items: [
          {
            id: 'queue_dispensing',
            label: 'Antrean Resep Farmasi',
            icon: ClipboardList,
            badge: pendingQueueCount > 0 ? `${pendingQueueCount}` : null
          },
          { id: 'otc_prescription', label: 'Pembelian Umum', icon: Store },
          { id: 'stock_monitoring', label: 'Peringatan Stok', icon: AlertTriangle },
          { id: 'dispensed_history', label: 'Riwayat Penyerahan', icon: PackageCheck }
        ]
      });
    } else if (currentUser?.role === 'admin') {
      navSections.push({
        category: 'Logistik & Gudang',
        items: [
          { id: 'inventory_master', label: 'Master Obat & Satuan', icon: Boxes },
          { id: 'restock_batches', label: 'Penerimaan Batch', icon: PackagePlus },
          { id: 'logistics_overview', label: 'Tata Letak Rak Fisik', icon: Warehouse }
        ]
      });

      navSections.push({
        category: 'Manajemen Klinik',
        items: [
          { id: 'user_management', label: 'Kelola Staf & Akun', icon: Users }
        ]
      });
    }

    return navSections;
  };

  const navSections = getNavSections();

  return (
    <>
      {mobileOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        aria-label="Navigasi Utama Klinik"
        className={`
          fixed lg:sticky top-0 left-0 z-50 lg:z-30
          w-[272px] lg:w-64 h-[100dvh] lg:h-screen bg-white text-slate-700 flex flex-col shrink-0 border-r border-[#d4e7f3] shadow-2xl lg:shadow-none
          transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] no-print
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Brand Clinic Header */}
        <div className="px-4 py-4 flex items-center justify-between border-b border-[#e2eef6] bg-[#f8fbfe]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shrink-0 border border-slate-200 overflow-hidden p-0.5">
              <img
                src="/logo-badge.webp"
                alt={`Logo ${BRAND.name}`}
                width={40}
                height={40}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-[15px] text-[#0f3d6b] tracking-tight leading-tight">
                <span>Klinik El </span>
                <span className="text-[#c81011]">Medika</span>
              </div>
              <div className="text-xs font-semibold text-[#155ea3] leading-tight mt-0.5 truncate">
                {BRAND.tagline}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="text-slate-600 hover:text-slate-900 p-2 min-w-[36px] min-h-[36px] rounded-lg hover:bg-slate-200/70 lg:hidden flex items-center justify-center transition-colors"
            aria-label="Tutup menu navigasi"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Sections */}
        <nav aria-label="Menu modul klinik" className="flex-1 px-3 py-4 space-y-6 overflow-y-auto">
          {navSections.map((section) => (
            <div key={section.category} className="space-y-1.5">
              <div className="px-3 text-xs font-semibold text-slate-500">
                {section.category}
              </div>

              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSubTab === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => {
                        setActiveSubTab(item.id);
                        setMobileOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 min-h-[44px] rounded-lg text-sm transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98] text-left ${
                        isActive
                          ? 'bg-[#155ea3] text-white font-semibold'
                          : 'text-slate-700 hover:bg-[#eef5fc] hover:text-[#0f3d6b] font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-[#155ea3]'}`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.label}</span>
                      </span>

                      {item.badge && (
                        <span
                          aria-label={`${item.badge} menunggu`}
                          className={`text-xs font-bold px-2 py-0.5 rounded-full tabular-nums shrink-0 ${
                            isActive
                              ? 'bg-white text-[#0f3d6b]'
                              : 'bg-[#e8f2fc] text-[#0f3d6b]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Mobile Drawer Account Footer */}
        <div className="lg:hidden px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t border-[#e2eef6] bg-[#f8fbfe]">
          <div className="text-xs font-bold text-slate-900 truncate">
            {currentUser?.name || 'Staf Klinik'}
          </div>
          <div className="text-[11px] text-slate-600 capitalize mt-0.5 truncate">
            {currentUser?.role === 'admin'
              ? 'Admin Logistik'
              : currentUser?.role || 'Pengguna'}{' '}
            · {BRAND.name}
          </div>
        </div>
      </aside>
    </>
  );
}
