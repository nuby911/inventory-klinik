import React, { useState } from 'react';
import { Eye, EyeOff, AlertCircle, HelpCircle, X } from 'lucide-react';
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
    <div className="min-h-dvh w-full relative flex items-center justify-center p-4 sm:p-8 lg:p-12 overflow-hidden font-sans">
      
      {/* ───────────────────────────────────────────────────────────
          Full-Screen Background Wallpaper (Level & Clean, No Text Overlay)
          ─────────────────────────────────────────────────────────── */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none">
        <img 
          src="/elnara-bg.jpg" 
          alt="Rumah Sunat Elnara Background" 
          className="w-full h-full object-cover object-center"
        />

        {/* Subtle Vignette to enhance focus without darkening the photo */}
        <div className="absolute inset-0 bg-black/15 pointer-events-none" />
      </div>

      {/* ───────────────────────────────────────────────────────────
          Main Container (Anchors to Right on Desktop within Max Bounds)
          ─────────────────────────────────────────────────────────── */}
      <div className="relative z-10 w-full max-w-7xl mx-auto flex items-center justify-center lg:justify-end">
        
        {/* Floating Frosted-Glass Login Card */}
        <div className="w-full max-w-[420px] bg-slate-950/50 backdrop-blur-2xl rounded-3xl border border-white/20 shadow-[0_25px_60px_rgba(0,0,0,0.65)] ring-1 ring-white/10 p-7 sm:p-9 text-white">
          
          {/* Brand Header */}
          <div className="mb-6">
            <h1 className="text-2xl font-black tracking-tight text-white leading-none">
              Klinik <span className="text-white">EL</span><span className="text-[#ff4d4f]">Medika</span>
            </h1>
            <p className="text-xs text-slate-300 font-medium mt-1">
              SIM Farmasi & E-Resep Terpadu
            </p>
          </div>

          {/* Role Selector Tabs (Neutral Frosted Glass, No Color Clashing) */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/30 border border-white/15 mb-5 select-none">
            {roles.map((r) => {
              const isSelected = selectedRole === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => handleRoleSelect(r)}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all duration-150 cursor-pointer text-center ${
                    isSelected
                      ? 'bg-white/20 text-white shadow-sm border border-white/25'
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
            <div className="mb-4 px-3.5 py-2.5 bg-rose-500/90 text-white text-xs font-semibold rounded-xl shadow-md flex items-center gap-2 border border-rose-400">
              <AlertCircle className="w-4 h-4 shrink-0 text-white" />
              <span className="truncate">{localError || error}</span>
            </div>
          )}

          {/* Form Inputs (48px Touch Ergonomics, WCAG Compliant Contrast) */}
          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* Email Field */}
            <div>
              <label className="block text-xs font-bold text-white/95 mb-1.5">
                Email Pegawai
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@almedika.com"
                className="w-full h-12 px-4 rounded-xl bg-white/15 border border-white/25 text-white placeholder:text-slate-300/60 text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500/80 focus:border-white focus:bg-white/20 transition shadow-inner"
              />
            </div>

            {/* Password Field */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-white/95">
                  Kata Sandi
                </label>
                <button
                  type="button"
                  onClick={() => setForgotModalOpen(true)}
                  className="text-[11px] font-semibold text-white/80 hover:text-white underline cursor-pointer"
                >
                  Lupa Sandi?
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
                  className="w-full h-12 pl-4 pr-11 rounded-xl bg-white/15 border border-white/25 text-white placeholder:text-slate-300/60 text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500/80 focus:border-white focus:bg-white/20 transition font-mono tracking-wider shadow-inner"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/70 hover:text-white cursor-pointer p-1"
                  title={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                  aria-label={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Primary Submit Button (Undisputed CTA Focus with Micro-Spinner) */}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white font-bold text-sm tracking-wider uppercase shadow-lg shadow-blue-600/40 transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>MEMVERIFIKASI...</span>
                </>
              ) : (
                <span>SIGN IN</span>
              )}
            </button>

            {/* Minimal Divider */}
            <div className="relative flex items-center justify-center my-3 select-none">
              <div className="border-t border-white/20 w-full" />
              <span className="px-3 text-[11px] text-white/60 font-semibold uppercase">
                atau
              </span>
              <div className="border-t border-white/20 w-full" />
            </div>

            {/* Secondary Quick Login Action */}
            <button
              type="button"
              onClick={handleSubmit}
              className="w-full h-11 rounded-xl bg-white/10 hover:bg-white/20 active:scale-[0.98] border border-white/20 text-white text-xs font-semibold flex items-center justify-center transition cursor-pointer"
            >
              Masuk Cepat sebagai {activeRole.name}
            </button>

            {/* Clinical Security & Trust Signposting Footer */}
            <div className="pt-3 border-t border-white/15 text-center text-[11px] text-white/60 space-y-1">
              <div className="flex items-center justify-center gap-1.5 font-medium text-slate-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>Enkripsi Sesi Terproteksi AES-256</span>
              </div>
              <p>© {new Date().getFullYear()} Klinik ELMedika · Bandar Lampung</p>
            </div>

          </form>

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
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs cursor-pointer shadow-md"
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
