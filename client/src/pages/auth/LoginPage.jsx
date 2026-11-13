import React, { useState } from 'react';
import { 
  Eye, 
  EyeOff, 
  AlertCircle,
  HelpCircle,
  X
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

  return (
    <div className="min-h-dvh w-full relative flex items-center justify-center p-4 sm:p-6 lg:p-12 overflow-y-auto font-sans">
      
      {/* ───────────────────────────────────────────────────────────
          Full-Screen Space, Stars, Planets & Animated Clouds Background
          - Layer 1: Base Deep Space Sky with Stars & Planets
          - Layer 2: Deep Back Clouds Layer (Slow Ambient Drift & 2.5D Parallax)
          - Layer 3: Main Foreground Clouds Layer (Gentle Organic Breathing)
          ─────────────────────────────────────────────────────────── */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none">
        {/* Starry Sky Base */}
        <img 
          src="/space-sky.jpg" 
          alt="Rumah Sunat Elnara Space Sky" 
          className="w-full h-full object-cover object-bottom"
        />

        {/* Back Cloud Layer (Parallax Depth & Ambient Drift) */}
        <div className="absolute -bottom-6 -left-[5%] w-[110%] h-[35vh] min-h-[220px] max-h-[380px] opacity-75 animate-clouds-back pointer-events-none">
          <img 
            src="/clouds-back.png" 
            alt="Back Clouds" 
            className="w-full h-full object-cover object-top"
          />
        </div>

        {/* Front Cloud Layer (Main Fluffy Atmosphere with Soft Breathing Wave) */}
        <div className="absolute -bottom-2 -left-[4%] w-[108%] h-[32vh] min-h-[200px] max-h-[350px] animate-clouds-front pointer-events-none">
          <img 
            src="/clouds-bottom.png" 
            alt="Front Clouds" 
            className="w-full h-full object-cover object-top drop-shadow-[0_-8px_20px_rgba(3,18,44,0.15)]"
          />
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────
          Desktop Flying Rocket:
          Emerging from bottom clouds between Logo and Card, pointing up-right.
          Animated with Zero-Gravity Float, Engine Thruster Pulse, and Interactive Hover.
          ─────────────────────────────────────────────────────────── */}
      <div className="hidden lg:block fixed -bottom-6 lg:-bottom-8 xl:-bottom-10 left-[28%] lg:left-[31%] xl:left-[34%] w-40 lg:w-48 xl:w-56 pointer-events-none select-none z-10 animate-rocket-desktop">
        <div className="w-full h-full animate-engine-pulse transition-transform duration-300 hover:scale-105 pointer-events-auto cursor-pointer">
          <img 
            src="/space-rocket.png" 
            alt="Space Rocket" 
            className="w-full h-auto drop-shadow-2xl"
          />
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────
          Main Responsive Layout Container
          - Desktop (lg:): Two-column side-by-side (Logo Left, Form Right)
          - Mobile (< lg): Stacked vertically (Logo Top, Form Bottom)
          ─────────────────────────────────────────────────────────── */}
      <div className="relative z-10 w-full max-w-6xl xl:max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-8 lg:gap-12 xl:gap-16 my-auto">
        
        {/* Left Side (Desktop) / Top Side (Mobile): Illuminated Elnara Logo Badge */}
        <div className="relative w-full max-w-[330px] sm:max-w-[390px] lg:max-w-[520px] xl:max-w-[580px] flex items-center justify-center shrink-0 animate-astronaut-levitate">
          {/* Logo Badge: Clean, floating, illuminated */}
          <img 
            src="/elnara-badge-glow.png" 
            alt="Rumah Sunat Elnara - Sunat Tanpa Suntik" 
            className="w-full h-auto drop-shadow-[0_0_50px_rgba(253,224,71,0.45)] select-none hover:scale-[1.02] transition-transform duration-300"
          />
        </div>

        {/* Right Side (Desktop) / Bottom Side (Mobile): Clean White Floating Card */}
        <div className="relative w-full max-w-[440px] sm:max-w-[460px] bg-white/95 backdrop-blur-xl rounded-[28px] sm:rounded-[32px] p-7 sm:p-9 shadow-[0_25px_60px_rgba(3,18,44,0.45)] border border-white/60 text-slate-800">
          
          {/* Mobile Flying Rocket: Peeking out from the right shoulder of the card, pointing up-left */}
          <div className="lg:hidden absolute -top-16 -right-2 sm:-top-20 sm:right-0 w-24 sm:w-28 pointer-events-none select-none z-20 animate-rocket-mobile">
            <img 
              src="/space-rocket.png" 
              alt="Space Rocket" 
              className="w-full h-auto drop-shadow-lg animate-engine-pulse"
            />
          </div>
          
          {/* Card Header */}
          <div className="mb-5 sm:mb-6">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0e2744] tracking-tight">
              {/* Dynamic Header: "Selamat Datang" on desktop, "Masuk ke Akun Anda" on mobile */}
              <span className="lg:hidden">Masuk ke Akun Anda</span>
              <span className="hidden lg:inline">Selamat Datang</span>
            </h1>
            <p className="text-xs sm:text-sm font-medium text-slate-500 mt-1">
              Silakan login ke akun Anda
            </p>
          </div>

          {/* Quick Clinic Role Switcher */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/80 mb-5 select-none">
            {roles.map((r) => {
              const isSelected = selectedRole === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => handleRoleSelect(r)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all duration-150 cursor-pointer text-center ${
                    isSelected
                      ? 'bg-[#0e2744] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>

          {/* Error Notification */}
          {(localError || error) && (
            <div className="mb-4 px-3.5 py-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span className="truncate">{localError || error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* Username / Email Field */}
            <div>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Username / Email"
                className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-[#0e2744]/20 focus:border-[#0e2744] transition shadow-xs"
              />
            </div>

            {/* Password Field */}
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full h-12 pl-4 pr-11 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-[#0e2744]/20 focus:border-[#0e2744] transition font-mono tracking-wider shadow-xs"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-1"
                title={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                aria-label={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {/* Auxiliary Row: Ingat Saya & Lupa Password */}
            <div className="flex items-center justify-between text-xs text-slate-600 font-medium pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0e2744] focus:ring-0 accent-[#0e2744] cursor-pointer"
                />
                <span>Ingat Saya</span>
              </label>
              <button
                type="button"
                onClick={() => setForgotModalOpen(true)}
                className="text-xs font-semibold text-slate-600 hover:text-[#0e2744] hover:underline cursor-pointer"
              >
                Lupa Password?
              </button>
            </div>

            {/* Primary Submit Button: MASUK */}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl bg-[#0e2744] hover:bg-[#153a63] active:scale-[0.98] text-white font-bold text-sm tracking-widest uppercase shadow-md transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>MEMPROSES...</span>
                </>
              ) : (
                <span>MASUK</span>
              )}
            </button>

            {/* Footer Sign-up / Contact Admin */}
            <div className="text-center text-xs text-slate-500 font-medium pt-3">
              <span>Belum punya akun? </span>
              <button
                type="button"
                onClick={() => setForgotModalOpen(true)}
                className="text-[#0e2744] font-bold hover:underline cursor-pointer"
              >
                Daftar sekarang
              </button>
            </div>

          </form>

        </div>

      </div>

      {/* ───────────────────────────────────────────────────────────
          Reset Password / Register Assistance Modal
          ─────────────────────────────────────────────────────────── */}
      {forgotModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 text-slate-800 text-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 text-[#0e2744] font-bold text-sm">
                <HelpCircle className="w-5 h-5 text-[#0e2744]" />
                <span>Bantuan Akses Akun</span>
              </div>
              <button
                type="button"
                onClick={() => setForgotModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-600 leading-relaxed">
              Pendaftaran akun baru dan pemulihan kata sandi SIM Farmasi dikelola secara terpusat oleh <strong>Administrator IT Klinik ELMedika & Rumah Sunat Elnara</strong>.
            </p>
            <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 font-medium space-y-1">
              <div>Kredensial Demo Tersedia:</div>
              <div className="font-mono text-[11px] text-blue-950">Password Default: password123</div>
            </div>
            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={() => setForgotModalOpen(false)}
                className="px-4 py-1.5 bg-[#0e2744] hover:bg-[#153a63] text-white font-semibold rounded-lg text-xs cursor-pointer"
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
