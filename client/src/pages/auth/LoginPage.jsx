import React, { useState } from 'react';
import { 
  Eye, 
  EyeOff, 
  AlertCircle,
  HelpCircle,
  X,
  ShieldCheck,
  Sparkles,
  ArrowRight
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
      roleTitle: 'Gudang & Inventori',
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
    <div className="min-h-screen w-full bg-[#05111f] flex items-center justify-center p-3 sm:p-6 lg:p-8 select-none overflow-x-hidden font-sans">
      
      {/* ───────────────────────────────────────────────────────────
          Main Panoramic Container (Matching Reference Card Mockup)
          ─────────────────────────────────────────────────────────── */}
      <div className="relative w-full max-w-7xl min-h-[640px] lg:min-h-[720px] rounded-[28px] sm:rounded-[36px] overflow-hidden shadow-[0_30px_90px_rgba(0,0,0,0.85)] border border-white/15 flex flex-col justify-between bg-[#07172b]">
        
        {/* Full-Bleed Panoramic Background Image */}
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
          <img 
            src="/elnara-panoramic.jpg" 
            alt="Rumah Sunat Elnara Background" 
            className="w-full h-full object-cover object-left-center filter contrast-105 brightness-95"
          />

          {/* Subtle Atmospheric Gradient for Cinematic Lighting */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#07172b]/30 to-[#07172b]/85" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#05111f]/80 via-transparent to-[#05111f]/40" />
        </div>

        {/* ───────────────────────────────────────────────────────────
            Foreground Content: Split into Left Hero & Right Glass Card
            ─────────────────────────────────────────────────────────── */}
        <div className="relative z-10 w-full h-full flex-1 p-6 sm:p-10 lg:p-14 flex flex-col lg:flex-row items-center justify-between gap-8 lg:gap-12">
          
          {/* ═══════════════════════════════════════════════════════════
              LEFT SECTION: Bold Hero Typography (Direct Reference Match)
              ═══════════════════════════════════════════════════════════ */}
          <div className="flex-1 w-full flex flex-col justify-center text-white space-y-4 sm:space-y-6 pt-4 lg:pt-0">
            
            {/* Category Eyebrow Tag */}
            <div className="inline-flex items-center gap-2 self-start px-3.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[11px] sm:text-xs font-bold tracking-[0.2em] uppercase text-sky-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>KLINIK & RUMAH SUNAT MODERN</span>
            </div>

            {/* Massive Bold Headline (Like EXPLORE HORIZONS) */}
            <div className="space-y-1">
              <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-[0.92] text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)]">
                SUNAT
                <span className="block text-sky-100">MODERN</span>
              </h1>
            </div>

            {/* Subtitle & Storyline */}
            <div className="max-w-xl space-y-2">
              <p className="text-base sm:text-xl lg:text-2xl font-bold text-white drop-shadow-md">
                Metode Sunat Tanpa Suntik: Aman, Nyaman, dan Ramah Anak
              </p>
              <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed drop-shadow-sm font-medium">
                Sistem Informasi Manajemen Farmasi & Rawat Jalan Terpadu Klinik ELMedika dengan kontrol otomatis First-Expired, First-Out (FEFO), skrining kontraindikasi alergi klinis, dan E-Resep real-time.
              </p>
            </div>

            {/* Micro Feature Pills */}
            <div className="pt-2 flex flex-wrap items-center gap-2 sm:gap-3 text-xs font-semibold text-white/95">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/35 backdrop-blur-md border border-white/15">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Steril & Berizin Resmi</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/35 backdrop-blur-md border border-white/15">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span>Tanpa Jarum Suntik</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/35 backdrop-blur-md border border-white/15">
                <span className="text-sky-300 font-bold">FEFO</span>
                <span>Audit Mutu Farmasi</span>
              </div>
            </div>

          </div>

          {/* ═══════════════════════════════════════════════════════════
              RIGHT SECTION: Floating Glassmorphism Login Card
              ═══════════════════════════════════════════════════════════ */}
          <div className="w-full lg:w-[440px] shrink-0">
            <div className="w-full bg-white/20 hover:bg-white/22 backdrop-blur-2xl rounded-[30px] sm:rounded-[34px] border border-white/35 shadow-[0_25px_60px_rgba(0,0,0,0.65)] p-6 sm:p-8 text-white transition-all duration-300 relative overflow-hidden">
              
              {/* Subtle Card Inner Ambient Glow */}
              <div className="absolute top-0 right-0 w-36 h-36 bg-amber-300/15 rounded-full blur-2xl pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-36 h-36 bg-blue-500/20 rounded-full blur-2xl pointer-events-none" />

              {/* Brand Header inside Card (Like TripNest in Reference) */}
              <div className="relative z-10 flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <img 
                    src="/logo-badge.png" 
                    alt="Logo Klinik ELMedika" 
                    className="w-10 h-10 rounded-xl p-0.5 bg-white shadow-md object-contain ring-2 ring-white/50" 
                  />
                  <div>
                    <div className="text-lg font-black tracking-tight text-white leading-none">
                      Klinik <span className="text-white">EL</span><span className="text-[#ff4d4f]">Medika</span>
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200 mt-1">
                      Rumah Sunat ELNARA
                    </div>
                  </div>
                </div>

                <div className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-full bg-black/30 border border-white/20 text-white/90">
                  SIM Farmasi
                </div>
              </div>

              {/* Quick Role Segmented Selector Pills */}
              <div className="relative z-10 flex items-center gap-1.5 p-1 rounded-2xl bg-black/30 backdrop-blur-xs border border-white/15 mb-4">
                {roles.map((r) => {
                  const isSelected = selectedRole === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleRoleSelect(r)}
                      className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer text-center ${
                        isSelected
                          ? 'bg-[#1a56db] text-white shadow-md shadow-blue-900/50 scale-102 ring-1 ring-white/40'
                          : 'text-white/75 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>

              {/* Active Role Info Chip */}
              <div className="relative z-10 flex items-center justify-center gap-2 mb-4 text-[11px] text-white/90 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Login sebagai: <strong>{activeRole.name}</strong> ({activeRole.roleTitle})</span>
              </div>

              {/* Error Notification */}
              {(localError || error) && (
                <div className="relative z-10 mb-4 px-3.5 py-2 bg-rose-500/90 text-white text-xs font-semibold rounded-xl shadow-md flex items-center gap-2 border border-rose-400">
                  <AlertCircle className="w-4 h-4 shrink-0 text-white" />
                  <span className="truncate">{localError || error}</span>
                </div>
              )}

              {/* Form (Direct Reference Alignment) */}
              <form onSubmit={handleSubmit} className="relative z-10 space-y-4">
                
                {/* Email Field */}
                <div>
                  <label className="block text-xs font-bold text-white/95 mb-1.5 tracking-wide">
                    Email
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your email"
                      className="w-full h-11 px-4 rounded-xl bg-white/15 hover:bg-white/20 focus:bg-white/25 border border-white/30 focus:border-white text-white placeholder:text-white/50 text-sm font-medium outline-hidden transition shadow-inner"
                    />
                  </div>
                </div>

                {/* Password Field */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-white/95 tracking-wide">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setForgotModalOpen(true)}
                      className="text-[11px] font-semibold text-white/80 hover:text-white underline cursor-pointer"
                    >
                      Forgot Password
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full h-11 pl-4 pr-11 rounded-xl bg-white/15 hover:bg-white/20 focus:bg-white/25 border border-white/30 focus:border-white text-white placeholder:text-white/50 text-sm font-medium outline-hidden transition font-mono tracking-wider shadow-inner"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/70 hover:text-white cursor-pointer p-1"
                      title={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Remember Me Option */}
                <div className="flex items-center justify-between text-xs text-white/85">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-3.5 h-3.5 rounded border-white/40 bg-white/20 text-[#1d63ed] focus:ring-0 accent-[#1d63ed] cursor-pointer"
                    />
                    <span>Ingat sesi ini</span>
                  </label>
                  <span className="text-[11px] text-white/60">SIM Farmasi v1.1</span>
                </div>

                {/* Primary Solid Blue Submit Button (Matching SIGN IN in Reference) */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 rounded-xl bg-[#1d63ed] hover:bg-[#1855d1] active:scale-[0.98] text-white font-black text-sm tracking-wider uppercase shadow-lg shadow-blue-600/40 hover:shadow-blue-600/60 transition-all duration-150 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 mt-2 border border-white/20"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>AUTHENTICATING...</span>
                    </>
                  ) : (
                    <span>SIGN IN</span>
                  )}
                </button>

                {/* Divider (or) */}
                <div className="relative flex items-center justify-center my-3.5">
                  <div className="border-t border-white/25 w-full" />
                  <span className="px-3 text-[11px] text-white/70 font-semibold uppercase tracking-wider">
                    or
                  </span>
                  <div className="border-t border-white/25 w-full" />
                </div>

                {/* Secondary Fast Action (Simulating the Google Sign In Bar) */}
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="w-full h-11 rounded-xl bg-white/15 hover:bg-white/25 active:scale-[0.98] border border-white/30 text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
                >
                  <span>🩺 Masuk Langsung Sebagai {activeRole.name}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-white/80" />
                </button>

                {/* Bottom Assistance Link */}
                <div className="text-center text-xs text-white/80 pt-1">
                  <span>Butuh Bantuan Akses? </span>
                  <button
                    type="button"
                    onClick={() => setForgotModalOpen(true)}
                    className="text-white font-bold underline hover:text-amber-200 cursor-pointer"
                  >
                    Hubungi Admin
                  </button>
                </div>

              </form>

            </div>
          </div>

        </div>

        {/* ───────────────────────────────────────────────────────────
            Bottom Panoramic Footer Bar
            ─────────────────────────────────────────────────────────── */}
        <div className="relative z-10 px-6 sm:px-10 py-3.5 bg-black/40 backdrop-blur-md border-t border-white/10 flex flex-col sm:flex-row items-center justify-between text-[11px] text-white/70 gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Klinik ELMedika & Rumah Sunat ELNARA · Bandar Lampung</span>
          </div>
          <div className="tracking-wider uppercase text-amber-200/90 font-semibold">
            —— Nyaman · Modern · Profesional ——
          </div>
        </div>

      </div>

      {/* ───────────────────────────────────────────────────────────
          Reset Password Assistance Modal
          ─────────────────────────────────────────────────────────── */}
      {forgotModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-slate-900 text-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-white/20 text-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2 text-sky-400 font-bold text-sm">
                <HelpCircle className="w-5 h-5 text-sky-400" />
                <span>Bantuan Akses Sandi</span>
              </div>
              <button
                type="button"
                onClick={() => setForgotModalOpen(false)}
                className="text-white/60 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-300 leading-relaxed">
              Untuk keamanan rekam medis dan integritas farmasi, reset kata sandi dilakukan secara internal oleh <strong>Administrator IT Klinik ELMedika</strong>.
            </p>
            <div className="p-3 bg-white/10 border border-white/15 rounded-xl text-white font-medium space-y-1">
              <div className="text-[11px] text-slate-300">Akun Demo Default:</div>
              <div className="font-mono text-xs font-bold text-amber-300">Password: password123</div>
            </div>
            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={() => setForgotModalOpen(false)}
                className="px-4 py-2 bg-[#1d63ed] hover:bg-[#1855d1] text-white font-bold rounded-xl text-xs cursor-pointer shadow-md"
              >
                Tutup & Mengerti
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
