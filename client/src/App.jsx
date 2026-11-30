import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import {
  LayoutDashboard,
  ClipboardPenLine,
  History,
  Pill,
  ClipboardList,
  AlertTriangle,
  Boxes,
  PackagePlus,
  Warehouse,
  FileBarChart2,
  Store
} from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import { SocketProvider } from './context/SocketContext';
import { useSocket } from './context/useSocket';
import { api } from './services/api';
import Sidebar from './components/common/Sidebar';
import TopBar from './components/common/TopBar';
import ErrorBoundary from './components/common/ErrorBoundary';
import FeedbackBanner from './components/ui/FeedbackBanner';
import LoginPage from './pages/auth/LoginPage';

// Code Splitting: Lazy-load dashboard, role portals, and report views
const DashboardAnalytics = lazy(() => import('./components/common/DashboardAnalytics'));
const DoctorPortal = lazy(() => import('./pages/doctor/DoctorPortal'));
const PharmacyPortal = lazy(() => import('./pages/pharmacy/PharmacyPortal'));
const AdminPortal = lazy(() => import('./pages/admin/AdminPortal'));
const ReportRecapView = lazy(() => import('./components/common/ReportRecapView'));
const LogisticsReportView = lazy(() => import('./components/common/LogisticsReportView'));

function PortalFallback() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[350px] p-8 text-center" role="status" aria-live="polite">
      <div className="w-9 h-9 border-3 border-[#155ea3] border-t-transparent rounded-full animate-spin mb-3" />
      <p className="text-sm font-medium text-slate-600">Memuat modul kerja klinik…</p>
    </div>
  );
}

// Role routes definitions to prevent URL link modification bypass
const ROUTE_RULES = {
  admin: {
    name: 'Admin Logistik',
    defaultTab: 'dashboard',
    subtabs: ['dashboard', 'reports', 'inventory_master', 'restock_batches', 'logistics_overview', 'user_management']
  },
  dokter: {
    name: 'Dokter Spesialis',
    defaultTab: 'dashboard',
    subtabs: ['dashboard', 'reports', 'write_prescription', 'prescription_history', 'medicine_catalog']
  },
  apoteker: {
    name: 'Apoteker',
    defaultTab: 'dashboard',
    subtabs: ['dashboard', 'reports', 'queue_dispensing', 'otc_prescription', 'stock_monitoring', 'dispensed_history']
  }
};

const ROLE_BOTTOM_NAV = {
  dokter: [
    { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
    { id: 'write_prescription', label: 'E-Resep', icon: ClipboardPenLine },
    { id: 'prescription_history', label: 'Riwayat', icon: History },
    { id: 'medicine_catalog', label: 'Katalog', icon: Pill },
    { id: 'reports', label: 'Laporan', icon: FileBarChart2 }
  ],
  apoteker: [
    { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
    { id: 'queue_dispensing', label: 'Antrean', icon: ClipboardList },
    { id: 'otc_prescription', label: 'Beli Umum', icon: Store },
    { id: 'stock_monitoring', label: 'Stok', icon: AlertTriangle },
    { id: 'reports', label: 'Laporan', icon: FileBarChart2 }
  ],
  admin: [
    { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
    { id: 'inventory_master', label: 'Master', icon: Boxes },
    { id: 'restock_batches', label: 'Restock', icon: PackagePlus },
    { id: 'logistics_overview', label: 'Tata Rak', icon: Warehouse },
    { id: 'reports', label: 'Laporan', icon: FileBarChart2 }
  ]
};

function evaluatePathForRole(role, pathname, fallbackTab = 'dashboard') {
  const fullPath = (pathname || '/').toLowerCase();
  const segments = fullPath.split('/').filter(Boolean);
  const primarySegment = segments[0] || '';
  const secondarySegment = segments[1] || '';

  if (!role) {
    return { tab: 'dashboard', canonicalPath: '/login', alert: null, shouldLogout: false };
  }
  if (fullPath === '/login') {
    return { tab: 'dashboard', canonicalPath: '/login', alert: null, shouldLogout: true };
  }

  const myRules = ROUTE_RULES[role];
  if (!myRules) {
    return { tab: 'dashboard', canonicalPath: '/', alert: null, shouldLogout: false };
  }

  let targetRole = null;
  if (primarySegment === 'admin' || primarySegment === 'logistik') targetRole = 'admin';
  else if (primarySegment === 'dokter' || primarySegment === 'doctor') targetRole = 'dokter';
  else if (primarySegment === 'apoteker' || primarySegment === 'pharmacy' || primarySegment === 'farmasi') targetRole = 'apoteker';

  if (targetRole && targetRole !== role) {
    const targetName = ROUTE_RULES[targetRole]?.name || targetRole.toUpperCase();
    const safeTab = myRules.subtabs.includes(fallbackTab) ? fallbackTab : 'dashboard';
    return {
      tab: safeTab,
      canonicalPath: `/${role}/${safeTab}`,
      alert: {
        title: 'Akses Ditolak (403 Forbidden)',
        message: `Percobaan membuka rute '/${primarySegment}' diblokir. Akun Anda terautentikasi sebagai '${myRules.name}', bukan '${targetName}'. URL dikembalikan secara aman ke ruang kerja Anda.`
      },
      shouldLogout: false
    };
  }

  if (targetRole === role) {
    if (secondarySegment && myRules.subtabs.includes(secondarySegment)) {
      return { tab: secondarySegment, canonicalPath: `/${role}/${secondarySegment}`, alert: null, shouldLogout: false };
    }
    return { tab: 'dashboard', canonicalPath: `/${role}/dashboard`, alert: null, shouldLogout: false };
  }

  if (myRules.subtabs.includes(primarySegment)) {
    return { tab: primarySegment, canonicalPath: `/${role}/${primarySegment}`, alert: null, shouldLogout: false };
  }

  return { tab: 'dashboard', canonicalPath: `/${role}/dashboard`, alert: null, shouldLogout: false };
}

function MainApp() {
  const { currentUser, logout } = useAuth();
  const { socket, isConnected } = useSocket();
  const role = currentUser?.role || null;
  const [pendingQueueCount, setPendingQueueCount] = useState(0);

  useEffect(() => {
    if (role !== 'apoteker') return undefined;
    let active = true;
    let debounceTimer = null;

    const fetchWaiting = () => {
      api
        .getPrescriptions({ status: 'pending' })
        .then((res) => {
          if (active && Array.isArray(res.data)) {
            setPendingQueueCount(res.data.length);
          }
        })
        .catch(() => {});
    };

    const debouncedFetch = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(fetchWaiting, 300);
    };

    fetchWaiting();
    if (socket) {
      socket.on('prescription:new', debouncedFetch);
      socket.on('prescription:status_changed', debouncedFetch);
      socket.on('prescription:dispensed', debouncedFetch);
    }
    // Only poll as a fallback when WebSocket is disconnected
    const interval = isConnected ? null : setInterval(fetchWaiting, 30000);
    return () => {
      active = false;
      clearTimeout(debounceTimer);
      if (interval) clearInterval(interval);
      if (socket) {
        socket.off('prescription:new', debouncedFetch);
        socket.off('prescription:status_changed', debouncedFetch);
        socket.off('prescription:dispensed', debouncedFetch);
      }
    };
  }, [role, socket, isConnected]);

  const [routeState, setRouteState] = useState(() => {
    const initial = evaluatePathForRole(role, window.location.pathname, 'dashboard');
    return { role, tab: initial.tab, alert: initial.alert };
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  // Keep derived state synchronized when user logs in / switches role without calling setState in useEffect
  const activeSubTab =
    routeState.role === role && role && ROUTE_RULES[role]?.subtabs.includes(routeState.tab)
      ? routeState.tab
      : evaluatePathForRole(role, window.location.pathname, 'dashboard').tab;

  const activeSubTabRef = useRef(activeSubTab);
  useEffect(() => {
    activeSubTabRef.current = activeSubTab;
  }, [activeSubTab]);

  const securityAlert = routeState.role === role ? routeState.alert : null;

  const syncHistoryPath = useCallback((targetPath) => {
    if (window.location.pathname.toLowerCase() !== targetPath.toLowerCase()) {
      window.history.replaceState(null, '', targetPath);
    }
  }, []);

  useEffect(() => {
    if (!role) {
      syncHistoryPath('/login');
      return;
    }

    const resolved = evaluatePathForRole(role, window.location.pathname, activeSubTabRef.current);
    if (resolved.shouldLogout) {
      logout();
      return;
    }
    syncHistoryPath(resolved.canonicalPath);

    const handlePopState = () => {
      const next = evaluatePathForRole(role, window.location.pathname, activeSubTabRef.current);
      if (next.shouldLogout) {
        logout();
        return;
      }
      syncHistoryPath(next.canonicalPath);
      setRouteState({ role, tab: next.tab, alert: next.alert });
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [role, logout, syncHistoryPath]);

  const handleTabChange = useCallback(
    (newTab) => {
      setRouteState({ role, tab: newTab, alert: null });
      if (role) {
        window.history.pushState(null, '', `/${role}/${newTab}`);
      }
    },
    [role]
  );

  const handleToggleMobile = useCallback(() => {
    setMobileOpen((prev) => !prev);
  }, []);

  if (!currentUser) {
    return <LoginPage />;
  }

  return (
    <div className="min-h-screen flex bg-[#edf6fb] text-slate-800 font-sans">
      {/* Skip Link for Keyboard & Screen Reader Users (WCAG 2.4.1) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-4 focus:py-2.5 focus:rounded-lg focus:bg-[#155ea3] focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Langsung ke konten utama
      </a>

      {/* 1. Left Sidebar Navigation (Strictly Role-Guarded) */}
      <Sidebar
        activeSubTab={activeSubTab}
        setActiveSubTab={handleTabChange}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        pendingQueueCount={pendingQueueCount}
      />

      {/* 2. Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Semantic Top Context Header */}
        <TopBar
          activeSubTab={activeSubTab}
          setActiveSubTab={handleTabChange}
          onToggleMobile={handleToggleMobile}
        />

        {/* Security Alert Banner (Shown if link modification / bypass attempt occurs) */}
        {securityAlert && (
          <div className="px-4 sm:px-6 lg:px-8 pt-4">
            <FeedbackBanner
              type="error"
              title={securityAlert.title}
              message={securityAlert.message}
              onDismiss={() => setRouteState((prev) => ({ ...prev, alert: null }))}
            />
          </div>
        )}

        {/* Dedicated Workspace View based on Logged-in Role */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-3 py-3.5 sm:px-6 sm:py-5 lg:px-8 lg:py-6 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-8 focus:outline-hidden"
        >
          <ErrorBoundary>
            <Suspense fallback={<PortalFallback />}>
              {activeSubTab === 'reports' ? (
                currentUser?.role === 'admin' ? <LogisticsReportView /> : <ReportRecapView />
              ) : activeSubTab === 'dashboard' || !ROUTE_RULES[currentUser?.role]?.subtabs.includes(activeSubTab) ? (
                <DashboardAnalytics setActiveSubTab={handleTabChange} />
              ) : (
                <>
                  {currentUser.role === 'dokter' && (
                    <DoctorPortal activeSubTab={activeSubTab} />
                  )}

                  {currentUser.role === 'apoteker' && (
                    <PharmacyPortal activeSubTab={activeSubTab} setActiveSubTab={handleTabChange} />
                  )}

                  {currentUser.role === 'admin' && (
                    <AdminPortal activeSubTab={activeSubTab} />
                  )}
                </>
              )}
            </Suspense>
          </ErrorBoundary>
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Navigasi Bawah Mobile"
          className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 lg:hidden shadow-[0_-4px_20px_rgba(15,61,107,0.08)] px-1 pt-1 pb-[calc(0.375rem+env(safe-area-inset-bottom))] flex items-center justify-around no-print"
        >
          {(ROLE_BOTTOM_NAV[currentUser?.role] || []).map((item) => {
            const Icon = item.icon;
            const isActive = activeSubTab === item.id;
            const showQueueBadge = item.id === 'queue_dispensing' && pendingQueueCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleTabChange(item.id)}
                className={`flex flex-col items-center justify-center flex-1 min-h-[52px] py-1 px-1 rounded-xl transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.95] relative ${
                  isActive
                    ? 'text-[#155ea3] font-bold'
                    : 'text-slate-500 hover:text-slate-900 font-medium'
                }`}
              >
                <span className={`relative px-3 py-1 rounded-full transition-colors ${isActive ? 'bg-[#e8f2fc]' : ''}`}>
                  <Icon className={`w-5 h-5 ${isActive ? 'text-[#155ea3]' : 'text-slate-500'}`} aria-hidden="true" />
                  {showQueueBadge && (
                    <span
                      aria-label={`${pendingQueueCount} resep menunggu`}
                      className="absolute -top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#c81011] text-white text-[10px] font-extrabold leading-none flex items-center justify-center tabular-nums ring-2 ring-white"
                    >
                      {pendingQueueCount > 99 ? '99+' : pendingQueueCount}
                    </span>
                  )}
                </span>
                <span className="text-[11px] leading-tight mt-0.5 truncate max-w-[70px]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <MainApp />
      </SocketProvider>
    </AuthProvider>
  );
}
