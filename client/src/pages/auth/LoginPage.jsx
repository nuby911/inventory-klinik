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
    <div className="min-h-screen w-full relative flex items-center justify-between p-6 sm:p-10 lg:p-16 overflow-hidden bg-[#07172b] select-none font-sans">
      
      {/* ───────────────────────────────────────────────────────────
          Full-Screen Edge-to-Edge Background Wallpaper
          ─────────────────────────────────────────────────────────── */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <img 
          src="/elnara-fullscreen.jpg" 
          alt="Rumah Sunat Elnara Background" 
          className="w-full h-full object-cover object-left-center"
        />

        {/* Cinematic Vignette Overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#07172b]/25 to-[#07172b]/85" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#05111f]/75 via-transparent to-[#05111f]/35" />
      </div>

      {/* ───────────────────────────────────────────────────────────
          Main Viewport Content (Split: Left Typography, Right Card)
          ─────────────────────────────────────────────────────────── */}
      <div className="relative z-10 w-full max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-10 lg:gap-16">
        
        {/* ═══════════════════════════════════════════════════════════
            LEFT SIDE: Clean Editorial Typography (Matching Reference)
            ═══════════════════════════════════════════════════════════ */}
        <div className="flex-1 w-full text-white space-y-4 sm:space-y-5">
          <p className="text-xs sm:text-sm font-bold tracking-[0.25em] uppercase text-sky-200">
            KLINIK ALMEDIKA
          </p>

          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-[0.92] text-white drop-shadow-xl">
            RUMAH SUNAT
            <span className="block text-sky-100">ELNARA</span>
          </h1>

          <div className="space-y-2 pt-2 max-w-xl">
            <p className="text-lg sm:text-xl font-bold text-white drop-shadow-md">
              Praktek Dokter & Pelayanan Medis Modern
            </p>
            <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed font-medium">
              Sistem Informasi Manajemen Farmasi & Rawat Jalan Terpadu dengan kontrol ketat FEFO, verifikasi 5 benar E-Resep, dan rekam medis digital.
            </p>
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════════════
            RIGHT SIDE: Floating Frosted-Glass Card (Matching Reference)
            ═══════════════════════════════════════════════════════════ */}
        <div className="w-full lg:w-[400px] shrink-0">
          <div className="w-full bg-white/20 backdrop-blur-2xl rounded-2xl border border-white/35 shadow-[0_25px_60px_rgba(0,0,0,0.65)] p-7 sm:p-8 text-white relative">
            
            {/* Brand Header inside Card (Like TripNest in Reference) */}
            <div className="mb-6">
              <div className="text-2xl font-black tracking-tight text-white leading-none">
                Klinik <span className="text-white">EL</span><span className="text-[#ff4d4f]">Medika</span>
              </div>
              <p className="text-xs text-sky-100/80 font-semibold mt-1">
                SIM Farmasi & Rawat Jalan
              </p>
            </div>

            {/* Clean Segmented Role Tabs (No Cheesy Icons) */}
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/25 backdrop-blur-xs border border-white/15 mb-5">
              {roles.map((r) => {
                const isSelected = selectedRole === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleRoleSelect(r)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all duration-150 cursor-pointer text-center ${
                      isSelected
                        ? 'bg-[#1a56db] text-white shadow-md'
                        : 'text-white/70 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>

            {/* Error Notification */}
            {(localError || error) && (
              <div className="mb-4 px-3.5 py-2 bg-rose-500/90 text-white text-xs font-semibold rounded-xl shadow-md flex items-center gap-2 border border-rose-400">
                <AlertCircle className="w-4 h-4 shrink-0 text-white" />
                <span className="truncate">{localError || error}</span>
              </div>
            )}

            {/* Clean Form (Direct Reference Alignment) */}
            <form onSubmit={handleSubmit} className="space-y-4">
              
              {/* Email Field */}
              <div>
                <label className="block text-xs font-bold text-white/95 mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="w-full h-11 px-4 rounded-xl bg-white/15 border border-white/30 text-white placeholder:text-white/50 text-sm font-medium focus:outline-hidden focus:border-white transition"
                />
              </div>

              {/* Password Field */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-white/95">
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
                    className="w-full h-11 pl-4 pr-11 rounded-xl bg-white/15 border border-white/30 text-white placeholder:text-white/50 text-sm font-medium focus:outline-hidden focus:border-white transition font-mono"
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

              {/* Primary Solid Blue Submit Button (SIGN IN) */}
              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-xl bg-[#1d63ed] hover:bg-[#1855d1] active:scale-[0.98] text-white font-bold text-sm tracking-wider uppercase shadow-lg shadow-blue-600/40 transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
              >
                {loading ? (
                  <span>AUTHENTICATING...</span>
                ) : (
                  <span>SIGN IN</span>
                )}
              </button>

              {/* Minimal Divider (or) */}
              <div className="relative flex items-center justify-center my-3">
                <div className="border-t border-white/20 w-full" />
                <span className="px-3 text-[11px] text-white/60 font-semibold uppercase">
                  or
                </span>
                <div className="border-t border-white/20 w-full" />
              </div>

              {/* Secondary Clean Action Button */}
              <button
                type="button"
                onClick={handleSubmit}
                className="w-full h-10 rounded-xl bg-white/10 hover:bg-white/20 active:scale-[0.98] border border-white/25 text-white text-xs font-semibold flex items-center justify-center transition cursor-pointer"
              >
                Masuk Otomatis ({activeRole.name})
              </button>

              {/* Footer inside Card */}
              <div className="text-center text-xs text-white/70 pt-2">
                <span>Butuh Bantuan Akses? </span>
                <button
                  type="button"
                  onClick={() => setForgotModalOpen(true)}
                  className="text-white font-bold underline hover:text-sky-200 cursor-pointer"
                >
                  Hubungi Administrator
                </button>
              </div>

            </form>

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
              Pengaturan ulang kata sandi dilakukan secara internal oleh <strong>Administrator IT Klinik ELMedika</strong>.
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
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
