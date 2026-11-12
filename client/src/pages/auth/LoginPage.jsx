import React, { useState } from 'react';
import { 
  User, 
  Lock, 
  Eye, 
  EyeOff, 
  AlertCircle,
  HelpCircle,
  X,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';

export default function LoginPage() {
  const { login, loading, error, setError } = useAuth();
  const [selectedRole, setSelectedRole] = useState('dokter');
  const [email, setEmail] = useState('dokter@almedika.com');
  const [password, setPassword] = useState('password123');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [localError, setLocalError] = useState(null);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);

  const roles = [
    {
      id: 'dokter',
      label: 'Dokter',
      name: 'Dokter',
      roleTitle: 'Pemeriksa Rawat Jalan',
      email: 'dokter@almedika.com',
      defaultPass: 'password123'
    },
    {
      id: 'apoteker',
      label: 'Apoteker',
      name: 'Apoteker',
      roleTitle: 'Instalasi Farmasi',
      email: 'apoteker@almedika.com',
      defaultPass: 'password123'
    },
    {
      id: 'admin',
      label: 'Logistik',
      name: 'Logistik',
      roleTitle: 'Gudang & Logistik',
      email: 'admin@almedika.com',
      defaultPass: 'password123'
    }
  ];

  const handleRoleSelect = (roleObj) => {
    setSelectedRole(roleObj.id);
    setEmail(roleObj.email);
    setPassword(roleObj.defaultPass);
    setLocalError(null);
    if (setError) setError(null);
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setLocalError(null);
    if (setError) setError(null);

    try {
      await login({
        email,
        password,
        role: selectedRole
      });
      window.history.replaceState(null, '', `/${selectedRole}/dashboard`);
    } catch (err) {
      setLocalError(err.message || 'Kredensial tidak sesuai atau peran akun tidak cocok.');
    }
  };

  const activeRole = roles.find(r => r.id === selectedRole) || roles[0];

  return (
    <div className="min-h-screen w-full relative flex items-center justify-center p-4 sm:p-6 lg:p-10 select-none overflow-x-hidden bg-[#07172b]">
      
      {/* ───────────────────────────────────────────────────────────
          Background Layer with Authentic Signboard Image & Vignette
          ─────────────────────────────────────────────────────────── */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        {/* Real Illuminated Signboard Photo Background */}
        <img 
          src="/elnara-hero-bg.jpg" 
          alt="Rumah Sunat Elnara Background" 
          className="w-full h-full object-cover object-center filter blur-[6px] sm:blur-[8px] scale-110 opacity-35"
        />

        {/* Deep Clinical Navy Gradient Overlay for High Readability */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#061424]/95 via-[#0b2440]/90 to-[#0f3d6b]/85" />

        {/* Subtle Ambient Radial Light mimicking Yellow/Gold Sign Neon Glow */}
        <div className="absolute -top-24 left-1/4 w-[500px] h-[500px] bg-amber-400/15 rounded-full blur-[130px]" />
        <div className="absolute -bottom-24 right-1/4 w-[500px] h-[500px] bg-sky-500/15 rounded-full blur-[120px]" />
      </div>

      {/* ───────────────────────────────────────────────────────────
          Main Layout Container (Two Columns on Desktop, Stacked on Mobile)
          ─────────────────────────────────────────────────────────── */}
      <div className="relative z-10 w-full max-w-6xl mx-auto flex flex-col justify-center">
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* ═══════════════════════════════════════════════════════════
              LEFT COLUMN: Hero Branding & Authentic Signboard Showcase
              ═══════════════════════════════════════════════════════════ */}
          <div className="lg:col-span-7 flex flex-col justify-center text-white space-y-6">
            
            {/* Top Badge */}
            <div className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-200 text-xs font-semibold backdrop-blur-md shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Praktek Dokter & Rumah Sunat Modern</span>
            </div>

            {/* Main Headline */}
            <div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight text-white drop-shadow-md">
                Klinik <span className="text-white">EL</span><span className="text-[#ff4d4f]">Medika</span>
                <span className="block text-2xl sm:text-3xl lg:text-3xl text-sky-200 font-bold mt-1">
                  Rumah Sunat ELNARA
                </span>
              </h1>
              <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                Sistem Informasi Manajemen Farmasi & Rawat Jalan Terpadu dengan alokasi otomatis First-Expired, First-Out (FEFO), skrining kontraindikasi klinis, dan E-Resep real-time.
              </p>
            </div>

            {/* Authentic Hero Showcase Frame (Illuminated Signboard Photo) */}
            <div className="relative rounded-3xl overflow-hidden border border-white/20 shadow-[0_20px_50px_rgba(2,12,30,0.7)] group bg-slate-900/40 backdrop-blur-md">
              <div className="relative aspect-[16/9] w-full overflow-hidden">
                <img 
                  src="/elnara-hero-bg.jpg" 
                  alt="Signboard Resmi Rumah Sunat Elnara" 
                  className="w-full h-full object-cover object-center transform group-hover:scale-105 transition-transform duration-700 ease-out"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
                
                {/* Overlay Content */}
                <div className="absolute bottom-3 left-4 right-4 sm:bottom-4 sm:left-5 sm:right-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-xs sm:text-sm font-bold text-white tracking-wide flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                      RUMAH SUNAT ELNARA
                    </div>
                    <div className="text-[11px] sm:text-xs text-amber-200 font-medium">
                      Sunat Tanpa Suntik · Ramah Anak · Berizin Resmi
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 self-start sm:self-auto">
                    <span className="px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-xs text-[10px] sm:text-[11px] font-semibold text-white border border-white/20">
                      Aman
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-xs text-[10px] sm:text-[11px] font-semibold text-white border border-white/20">
                      Nyaman
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-amber-400/30 backdrop-blur-xs text-[10px] sm:text-[11px] font-semibold text-amber-200 border border-amber-300/30">
                      Modern
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Pillars */}
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10 text-center">
                <ShieldCheck className="w-5 h-5 text-emerald-400 mx-auto mb-1" />
                <div className="text-xs font-bold text-white">Steril & Aman</div>
                <div className="text-[10px] text-slate-300 hidden sm:block">Prosedur medis terstandar</div>
              </div>
              <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10 text-center">
                <CheckCircle2 className="w-5 h-5 text-sky-400 mx-auto mb-1" />
                <div className="text-xs font-bold text-white">E-Resep FEFO</div>
                <div className="text-[10px] text-slate-300 hidden sm:block">Kontrol kedaluwarsa ketat</div>
              </div>
              <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10 text-center">
                <Clock className="w-5 h-5 text-amber-400 mx-auto mb-1" />
                <div className="text-xs font-bold text-white">Real-Time Sync</div>
                <div className="text-[10px] text-slate-300 hidden sm:block">Antrean dokter ke farmasi</div>
              </div>
            </div>

          </div>

          {/* ═══════════════════════════════════════════════════════════
              RIGHT COLUMN: Glassmorphism Login Panel
              ═══════════════════════════════════════════════════════════ */}
          <div className="lg:col-span-5 w-full">
            <div className="w-full bg-gradient-to-b from-white/15 to-white/5 backdrop-blur-2xl rounded-[32px] sm:rounded-[36px] border border-white/25 shadow-[0_25px_60px_rgba(2,12,30,0.6)] p-6 sm:p-8 relative overflow-hidden">
              
              {/* Subtle Ambient Glow inside Card */}
              <div className="absolute top-0 right-0 w-48 h-48 bg-amber-400/10 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-48 h-48 bg-[#155ea3]/20 rounded-full blur-3xl pointer-events-none" />

              {/* Card Header */}
              <div className="relative z-10 text-center mb-6">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-white/15 border border-white/30 text-white mb-3 shadow-inner">
                  <Lock className="w-6 h-6 text-sky-200" />
                </div>
                <h2 className="text-white text-lg sm:text-xl font-bold tracking-wider uppercase drop-shadow-xs">
                  Autentikasi Pegawai
                </h2>
                <p className="text-xs text-sky-200/80 mt-1">
                  Pilih peran tugas untuk mengisi akun demo secara otomatis
                </p>
              </div>

              {/* Role Selector Pills */}
              <div className="relative z-10 flex items-center justify-center gap-2 sm:gap-2.5 mb-5">
                {roles.map((r) => {
                  const isSelected = selectedRole === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleRoleSelect(r)}
                      className={`flex-1 py-2 sm:py-2.5 px-2 rounded-full text-xs font-bold transition-all duration-200 cursor-pointer shadow-md text-center ${
                        isSelected
                          ? 'bg-[#ec1415] text-white shadow-lg shadow-rose-950/40 ring-2 ring-white/90 scale-102'
                          : 'bg-[#0f3d6b]/80 text-white/90 hover:bg-[#155ea3] hover:text-white border border-white/15'
                      }`}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>

              {/* Active Role Info Pill */}
              <div className="relative z-10 flex justify-center mb-5">
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-black/30 backdrop-blur-xs text-white/95 text-[11px] sm:text-xs font-medium border border-white/15">
                  <span className="w-2 h-2 rounded-full bg-[#ec1415] animate-pulse" />
                  <span>Akses: <strong>{activeRole.name}</strong> ({activeRole.roleTitle})</span>
                </div>
              </div>

              {/* Error Notification */}
              {(localError || error) && (
                <div className="relative z-10 mb-4 px-4 py-2.5 bg-white text-rose-700 text-xs font-semibold rounded-2xl shadow-md flex items-center justify-center gap-2 border border-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[#ec1415]" />
                  <span className="truncate">{localError || error}</span>
                </div>
              )}

              {/* Form Inputs */}
              <form onSubmit={handleSubmit} className="relative z-10 space-y-4">
                
                {/* Email Input */}
                <div className="relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#155ea3] text-white flex items-center justify-center shadow-xs">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@almedika.com"
                    className="w-full h-12 pl-13 pr-4 rounded-full bg-white text-slate-800 font-medium text-xs sm:text-sm border border-slate-200 shadow-inner focus:outline-hidden focus:ring-2 focus:ring-[#155ea3] transition"
                  />
                </div>

                {/* Password Input */}
                <div className="relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#155ea3] text-white flex items-center justify-center shadow-xs">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full h-12 pl-13 pr-11 rounded-full bg-white text-slate-800 font-medium text-xs sm:text-sm border border-slate-200 shadow-inner focus:outline-hidden focus:ring-2 focus:ring-[#155ea3] transition font-mono tracking-wider"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-1"
                    title={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Auxiliary Links */}
                <div className="flex items-center justify-between text-xs text-white/95 px-2 font-medium">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-3.5 h-3.5 rounded border-white/60 bg-white/20 text-[#155ea3] focus:ring-0 cursor-pointer accent-[#155ea3]"
                    />
                    <span>Ingat Saya</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setForgotModalOpen(true)}
                    className="text-sky-200 hover:text-white hover:underline cursor-pointer"
                  >
                    Bantuan Sandi?
                  </button>
                </div>

                {/* Submit Button */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-full bg-gradient-to-r from-[#155ea3] via-[#0f3d6b] to-[#155ea3] hover:from-[#ec1415] hover:to-[#c91011] text-white font-bold text-sm tracking-wider shadow-lg shadow-black/40 hover:shadow-rose-950/50 transition-all duration-200 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 border border-white/20"
                  >
                    {loading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Memproses Sesi...</span>
                      </>
                    ) : (
                      <span>Masuk Sistem Terpadu</span>
                    )}
                  </button>
                </div>

              </form>

            </div>
          </div>

        </div>

        {/* ───────────────────────────────────────────────────────────
            Footer Info
            ─────────────────────────────────────────────────────────── */}
        <div className="mt-8 text-center text-xs text-white/70 font-medium space-y-1">
          <p className="tracking-widest uppercase text-amber-200/90 text-[11px] font-semibold">
            —— Nyaman · Modern · Profesional ——
          </p>
          <p>© {new Date().getFullYear()} Klinik ELMedika · Rumah Sunat ELNARA · Bandar Lampung</p>
        </div>

      </div>

      {/* ───────────────────────────────────────────────────────────
          Reset Password Assistance Modal
          ─────────────────────────────────────────────────────────── */}
      {forgotModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 text-slate-800 text-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 text-[#155ea3] font-bold text-sm">
                <HelpCircle className="w-5 h-5 text-[#155ea3]" />
                <span>Bantuan Akses Sandi</span>
              </div>
              <button
                type="button"
                onClick={() => setForgotModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-600 leading-relaxed">
              Untuk alasan keamanan rekam medis dan data obat klinik, pengaturan ulang kata sandi dilakukan secara internal oleh <strong>IT Administrator Klinik ELMedika</strong>.
            </p>
            <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 font-medium space-y-1">
              <div>Akun Demo Default:</div>
              <div className="font-mono text-[11px] font-semibold text-blue-950">Password: password123</div>
            </div>
            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={() => setForgotModalOpen(false)}
                className="px-4 py-1.5 bg-[#155ea3] hover:bg-[#0f3d6b] text-white font-semibold rounded-lg text-xs"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
