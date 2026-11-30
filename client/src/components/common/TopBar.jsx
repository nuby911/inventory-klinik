import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Bell,
  Home,
  Menu,
  KeyRound,
  LogOut,
  X
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { useSocket } from '../../context/useSocket';
import LiveClock from './LiveClock';
import ChangePasswordModal from './ChangePasswordModal';
import { BRAND } from '../../utils/brandConfig';

const ROLE_LABELS = {
  dokter: 'Dokter',
  apoteker: 'Apoteker',
  admin: 'Admin Logistik'
};

export default function TopBar({ activeSubTab, setActiveSubTab, onToggleMobile }) {
  const { currentUser, logout } = useAuth();
  const { incomingAlert, setIncomingAlert, isConnected } = useSocket();
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const searchContainerRef = useRef(null);
  const notifContainerRef = useRef(null);
  const accountContainerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setShowSearchDropdown(false);
      }
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
      if (accountContainerRef.current && !accountContainerRef.current.contains(e.target)) {
        setShowAccountMenu(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowSearchDropdown(false);
        setShowNotifications(false);
        setShowAccountMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const roleShortcuts = {
    dokter: [
      { id: 'dashboard', label: 'Dashboard Operasional', desc: 'Ringkasan antrean dan stok' },
      { id: 'write_prescription', label: 'Tulis E-Resep', desc: 'Tulis resep obat standar untuk pasien' },
      { id: 'prescription_history', label: 'Riwayat Resep', desc: 'Daftar resep yang telah dibuat' },
      { id: 'medicine_catalog', label: 'Katalog Obat', desc: 'Daftar sediaan dan stok obat klinik' },
      { id: 'reports', label: 'Laporan Rekapitulasi', desc: 'Rekap harian, mingguan, bulanan' }
    ],
    apoteker: [
      { id: 'dashboard', label: 'Dashboard Operasional', desc: 'Ringkasan antrean dan stok obat' },
      { id: 'queue_dispensing', label: 'Antrean Resep Farmasi', desc: 'Verifikasi 5 benar & penyiapan obat' },
      { id: 'otc_prescription', label: 'Pembelian Umum', desc: 'Pelayanan pembeli umum obat langsung di apotek' },
      { id: 'stock_monitoring', label: 'Peringatan Stok', desc: 'Monitoring obat menipis & stok kritis' },
      { id: 'dispensed_history', label: 'Riwayat Penyerahan', desc: 'Daftar obat yang telah diserahkan' },
      { id: 'reports', label: 'Laporan Rekapitulasi', desc: 'Rekapitulasi farmasi periodik' }
    ],
    admin: [
      { id: 'dashboard', label: 'Dashboard Operasional', desc: 'Ringkasan inventori dan stok' },
      { id: 'inventory_master', label: 'Master Obat & Satuan', desc: 'Katalog obat & multi-satuan' },
      { id: 'restock_batches', label: 'Penerimaan Batch (Restock)', desc: 'Penerimaan stok batch obat masuk' },
      { id: 'logistics_overview', label: 'Tata Letak Rak', desc: 'Posisi rak penyimpanan fisik' },
      { id: 'user_management', label: 'Kelola Staf & Akun', desc: 'Manajemen akun dokter, apoteker, dan admin' },
      { id: 'reports', label: 'Laporan Logistik & Inventori', desc: 'Rekapitulasi stok, penerimaan batch, pengadaan & audit ED' }
    ]
  };

  const trimmedQuery = searchQuery.trim();
  const matchingShortcuts = (roleShortcuts[currentUser?.role] || []).filter((item) => {
    if (!trimmedQuery) return false;
    const q = trimmedQuery.toLowerCase();
    return item.label.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q);
  });

  const handleSearchKeyDown = (e) => {
    if (!showSearchDropdown || !trimmedQuery) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (matchingShortcuts.length ? (prev + 1) % matchingShortcuts.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (matchingShortcuts.length ? (prev - 1 + matchingShortcuts.length) % matchingShortcuts.length : 0));
    } else if (e.key === 'Enter' && matchingShortcuts[highlightedIndex]) {
      e.preventDefault();
      setActiveSubTab?.(matchingShortcuts[highlightedIndex].id);
      setSearchQuery('');
      setShowSearchDropdown(false);
    }
  };

  const getSubTabInfo = () => {
    switch (activeSubTab) {
      case 'dashboard':
        return {
          title: 'Dashboard Operasional',
          category: 'Menu Utama',
          desc: 'Pemantauan real-time antrean resep, ketersediaan stok obat, dan kedaluwarsa batch'
        };
      case 'reports':
        if (currentUser?.role === 'admin') {
          return {
            title: 'Laporan Logistik & Inventori',
            category: 'Menu Utama',
            desc: 'Rekapitulasi stok obat, penerimaan batch masuk, daftar pengadaan, dan audit kedaluwarsa (FEFO)'
          };
        }
        return {
          title: 'Rekap & Laporan Operasional',
          category: 'Menu Utama',
          desc: 'Rekapitulasi periodik peresepan dan pelayanan farmasi (Harian, Mingguan, Bulanan)'
        };
      case 'write_prescription':
        return {
          title: 'Konsultasi & Tulis E-Resep',
          category: 'Pelayanan Medis',
          desc: 'Peresepan obat elektronik dengan validasi kontraindikasi alergi pasien'
        };
      case 'prescription_history':
        return {
          title: 'Riwayat Resep Dokter',
          category: 'Pelayanan Medis',
          desc: 'Pemantauan status penyiapan dan penyerahan obat di apotek secara real-time'
        };
      case 'medicine_catalog':
        return {
          title: 'Katalog & Stok Live Obat',
          category: 'Pelayanan Medis',
          desc: 'Informasi sediaan, lokasi rak fisik, dan ketersediaan stok klinik'
        };
      case 'queue_dispensing':
        return {
          title: 'Antrean Resep Farmasi',
          category: 'Instalasi Farmasi',
          desc: 'Verifikasi 5 Benar Farmasi, pemotongan FEFO, dan cetak struk obat'
        };
      case 'otc_prescription':
        return {
          title: 'Pembelian Umum Apotek',
          category: 'Instalasi Farmasi',
          desc: 'Pelayanan obat langsung untuk pembeli umum dengan integrasi FEFO & cetak struk'
        };
      case 'stock_monitoring':
      case 'expiry_monitoring':
        return {
          title: 'Peringatan Stok Obat',
          category: 'Instalasi Farmasi',
          desc: 'Monitoring obat di bawah batas minimum dan evaluasi stok kritis klinik'
        };
      case 'dispensed_history':
        return {
          title: 'Riwayat Penyerahan Obat',
          category: 'Instalasi Farmasi',
          desc: 'Arsip e-resep yang telah selesai dipotong stok dan diserahkan'
        };
      case 'inventory_master':
        return {
          title: 'Master Obat & Rasio Multi-Satuan',
          category: 'Logistik & Gudang',
          desc: 'Pengaturan hirarki konversi kemasan (Box/Strip/Satuan dasar) dan batas alert'
        };
      case 'restock_batches':
        return {
          title: 'Penerimaan Batch Masuk (Restock)',
          category: 'Logistik & Gudang',
          desc: 'Pencatatan batch fisik diterima, tanggal ED, dan kalkulasi otomatis ke satuan dasar'
        };
      case 'logistics_overview':
        return {
          title: 'Tata Letak Rak & Logistik',
          category: 'Logistik & Gudang',
          desc: 'Informasi posisi rak fisik, kapasitas kompartemen, dan rotasi FEFO instalasi farmasi'
        };
      case 'user_management':
        return {
          title: 'Kelola Staf & Akun Pengguna',
          category: 'Manajemen Klinik',
          desc: 'Manajemen akun dokter, apoteker, staf logistik, status aktif, dan izin praktik'
        };
      default:
        return {
          title: 'Dashboard Operasional',
          category: 'Menu Utama',
          desc: `SIM Farmasi & Klinik Terpadu ${BRAND.name}`
        };
    }
  };

  const info = getSubTabInfo();
  const roleDisplay = ROLE_LABELS[currentUser?.role] || currentUser?.role || '';
  const userName = (currentUser?.name || '').trim();
  const showRoleBadge = userName.toLowerCase() !== roleDisplay.toLowerCase() && userName.toLowerCase() !== (currentUser?.role || '').toLowerCase();
  const userInitials = (userName || roleDisplay)
    .replace(/^(dr\.|drg\.|apt\.)\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || 'KM';

  return (
    <header className="sticky top-0 z-30 lg:static bg-[#0f3d6b] text-white border-b border-white/15 shadow-xs lg:shadow-none no-print">
      {/* Real-time Alert Banner */}
      {incomingAlert && (
        <div
          role="status"
          aria-live="polite"
          className="px-3.5 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-2.5 text-xs sm:text-sm font-medium bg-[#155ea3] text-white border-b border-white/20"
        >
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className="font-bold text-xs bg-white/20 px-2 py-0.5 rounded-md shrink-0">
              {incomingAlert.title}
            </span>
            <span className="break-words">{incomingAlert.message}</span>
            {incomingAlert.timestamp && (
              <span className="text-white/85 font-mono text-xs tabular-nums">({incomingAlert.timestamp})</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIncomingAlert(null)}
            aria-label="Tutup notifikasi resep baru"
            className="text-white/90 hover:text-white p-1.5 min-w-[32px] min-h-[32px] rounded-lg hover:bg-white/15 flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Top Utility Navbar Row (Slim 56px single-row App Bar on Mobile; full toolbar on Desktop) */}
      <div className="px-3 sm:px-6 lg:px-8 h-14 lg:h-auto lg:py-2.5 flex items-center justify-between gap-2.5 lg:border-b lg:border-white/10">
        {/* Left: Mobile Menu + Compact Page Title (< lg) | Quick Search (>= lg) */}
        <div className="flex items-center gap-2.5 flex-1 min-w-0 lg:max-w-md">
          <button
            type="button"
            onClick={onToggleMobile}
            className="lg:hidden p-2 min-w-[40px] min-h-[40px] rounded-xl bg-white/10 active:scale-[0.96] hover:bg-white/20 text-white transition-[background-color,transform] duration-150 flex items-center justify-center shrink-0"
            aria-label="Buka menu navigasi"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>

          {/* Compact Native-Style Mobile Page Title (replaces bulky 120px second header row on phones!) */}
          <div className="lg:hidden min-w-0 flex-1">
            <h1 className="text-[15px] font-bold tracking-tight text-white truncate leading-tight">
              {info.title}
            </h1>
            <div className="text-[11px] text-white/75 truncate leading-tight mt-0.5">
              {BRAND.name} · {roleDisplay}
            </div>
          </div>

          {/* Search Box with Quick Navigation Dropdown (Desktop >= lg) */}
          <div ref={searchContainerRef} className="relative w-full max-w-xs hidden lg:block">
            <Search className="w-4 h-4 text-white/75 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setHighlightedIndex(0);
                setShowSearchDropdown(true);
              }}
              onFocus={() => setShowSearchDropdown(true)}
              onKeyDown={handleSearchKeyDown}
              aria-label="Cari fitur, menu, atau pintasan"
              placeholder="Cari menu atau pintasan…"
              className="w-full h-9 bg-white/12 hover:bg-white/18 focus:bg-white/22 text-white placeholder:text-white/75 text-sm pl-9 pr-3 rounded-lg border border-white/20 transition-colors font-medium"
            />

            {showSearchDropdown && trimmedQuery && (
              <div
                role="listbox"
                aria-label="Hasil pintasan menu"
                className="origin-top-left absolute left-0 top-full mt-2 w-80 bg-white text-slate-800 rounded-xl shadow-xl border border-slate-200 py-2 z-50 ui-popover-panel"
              >
                <div className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 border-b border-slate-100">
                  Pintasan Menu ({matchingShortcuts.length})
                </div>
                {matchingShortcuts.length === 0 ? (
                  <div className="px-3.5 py-4 text-sm text-slate-600 text-center">
                    Tidak ada menu yang cocok dengan &ldquo;{trimmedQuery}&rdquo;.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                    {matchingShortcuts.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={idx === highlightedIndex}
                        onClick={() => {
                          setActiveSubTab?.(item.id);
                          setSearchQuery('');
                          setShowSearchDropdown(false);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 transition-colors flex flex-col ${
                          idx === highlightedIndex ? 'bg-[#e8f2fc]' : 'hover:bg-slate-50'
                        }`}
                      >
                        <span className="font-semibold text-sm text-slate-900">{item.label}</span>
                        <span className="text-xs text-slate-600 mt-0.5">{item.desc}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Notifications & User Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 relative shrink-0">
          <div ref={notifContainerRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowAccountMenu(false);
              }}
              aria-label="Pemberitahuan Sistem"
              aria-expanded={showNotifications}
              aria-haspopup="dialog"
              className="p-2 min-w-[40px] min-h-[40px] lg:min-w-[38px] lg:min-h-[38px] rounded-xl lg:rounded-lg bg-white/10 active:scale-[0.96] hover:bg-white/20 text-white transition-[background-color,transform] duration-150 relative flex items-center justify-center"
              title="Pemberitahuan Sistem"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              <span
                aria-hidden="true"
                className={`absolute top-2 right-2 lg:top-1.5 lg:right-1.5 w-2 h-2 rounded-full ring-2 ring-[#0f3d6b] ${
                  incomingAlert ? 'bg-amber-400' : isConnected ? 'bg-emerald-400' : 'bg-rose-400'
                }`}
              />
            </button>

            {showNotifications && (
              <div
                role="region"
                aria-label="Panel Pemberitahuan Sistem"
                className="origin-top-right absolute right-0 top-12 w-[calc(100vw-1.5rem)] max-w-[320px] bg-white rounded-2xl sm:rounded-xl shadow-xl border border-slate-200 z-50 p-3.5 text-sm text-slate-800 ui-popover-panel"
              >
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-200">
                  <span className="font-bold text-slate-900">Pemberitahuan Sistem</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold border ${
                    isConnected
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                      : 'bg-rose-50 text-rose-900 border-rose-200'
                  }`}>
                    {isConnected ? 'Real-Time Aktif' : 'Terputus'}
                  </span>
                </div>
                <div className="py-3 space-y-2.5">
                  {incomingAlert ? (
                    <div className="p-3 bg-[#e8f2fc] border border-[#b7d6f4] rounded-lg text-[#0f3d6b] flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-sm">{incomingAlert.title || 'Resep Baru Masuk'}</div>
                        <div className="text-xs text-slate-700 mt-0.5 break-words">{incomingAlert.message || incomingAlert.text}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIncomingAlert(null)}
                        aria-label="Hapus pemberitahuan ini"
                        className="text-slate-600 hover:text-slate-900 p-1 rounded"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 bg-slate-50 rounded-lg text-center text-slate-600 text-xs">
                      Semua sistem klinik berjalan normal. Tidak ada insiden aktif.
                    </div>
                  )}
                  <div className="text-xs text-slate-600 flex items-center justify-between pt-1">
                    <span>Sinkronisasi WebSocket</span>
                    <span className={`font-mono font-semibold ${isConnected ? 'text-emerald-800' : 'text-rose-800'}`}>
                      {isConnected ? 'Tersambung (WIB)' : 'Terputus'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Compact Profile Avatar & Popover (isolates Password & Logout cleanly from accidental taps) */}
          <div ref={accountContainerRef} className="relative lg:hidden">
            <button
              type="button"
              onClick={() => {
                setShowAccountMenu(!showAccountMenu);
                setShowNotifications(false);
              }}
              aria-label="Menu akun pengguna"
              aria-expanded={showAccountMenu}
              aria-haspopup="menu"
              className="min-w-[40px] min-h-[40px] px-2 rounded-xl bg-white/15 active:scale-[0.96] hover:bg-white/25 text-white border border-white/20 text-xs font-extrabold tracking-wide flex items-center justify-center transition-[background-color,transform] duration-150"
            >
              {userInitials}
            </button>

            {showAccountMenu && (
              <div
                role="menu"
                aria-label="Opsi akun"
                className="origin-top-right absolute right-0 top-12 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 z-50 p-2 text-slate-800 ui-popover-panel"
              >
                <div className="px-3 py-2.5 border-b border-slate-100">
                  <div className="font-bold text-sm text-slate-900 truncate">
                    {userName || roleDisplay}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5 flex items-center justify-between gap-2">
                    <span>{roleDisplay}</span>
                    <span className={`font-semibold ${isConnected ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {isConnected ? '● Online' : '● Offline'}
                    </span>
                  </div>
                </div>

                <div className="pt-1.5 space-y-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowAccountMenu(false);
                      setPasswordModalOpen(true);
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-2.5 transition-colors text-left"
                  >
                    <KeyRound className="w-4 h-4 text-[#155ea3] shrink-0" aria-hidden="true" />
                    <span>Ubah Password</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowAccountMenu(false);
                      logout();
                    }}
                    aria-label="Keluar dari akun"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-2.5 transition-colors text-left"
                  >
                    <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Keluar dari Akun</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Desktop User Pill, Password & Logout (>= lg) */}
          <div className="hidden lg:flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-lg border border-white/15 min-w-0">
            <span className="text-sm font-semibold text-white max-w-[180px] truncate">
              {userName || roleDisplay}
            </span>
            {showRoleBadge && (
              <span className="inline-flex text-xs font-semibold bg-white/15 text-white border border-white/25 px-2 py-0.5 rounded-md whitespace-nowrap">
                {roleDisplay}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setPasswordModalOpen(true)}
            aria-label="Ubah Password Akun"
            className="hidden lg:flex px-3 py-1.5 min-w-[38px] min-h-[38px] rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors items-center justify-center gap-1.5 text-xs font-semibold"
            title="Ubah Password Akun"
          >
            <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Password</span>
          </button>

          <button
            type="button"
            onClick={logout}
            aria-label="Keluar dari akun"
            className="hidden lg:flex px-3 py-1.5 min-w-[38px] min-h-[38px] rounded-lg bg-white/10 hover:bg-[#c81011] text-white transition-colors items-center justify-center gap-1.5 text-xs font-semibold"
            title="Keluar / Ganti Akun"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </div>

      {/* Desktop Header Context Bar (Hidden on mobile < lg to reclaim 115px+ of above-the-fold space!) */}
      <div className="hidden lg:block px-8 py-4">
        <div className="flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-white leading-snug">
              {info.title}
            </h1>

            <div className="flex items-center gap-1.5 text-xs text-white/85 mt-1 font-medium flex-wrap">
              <Home className="w-3.5 h-3.5 text-white/80 shrink-0" aria-hidden="true" />
              <span>/</span>
              <span>{info.category}</span>
              <span>·</span>
              <span className="text-white/80">{info.desc}</span>
            </div>
          </div>

          <LiveClock />
        </div>
      </div>

      {/* Self-service Change Password Modal */}
      <ChangePasswordModal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
      />
    </header>
  );
}
