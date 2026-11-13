import React, { useState } from 'react';
import { 
  User, 
  Lock, 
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
    <div className="min-h-dvh w-full relative flex flex-col justify-center items-center p-4 sm:p-6 overflow-y-auto font-sans">
      
      {/* ───────────────────────────────────────────────────────────
          Full-Screen Background Wallpaper (Level & Clean Signboard)
          ─────────────────────────────────────────────────────────── */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none">
        <img 
          src="/elnara-bg.jpg" 
          alt="Rumah Sunat Elnara Background" 
          className="w-full h-full object-cover object-center scale-105 sm:scale-110"
        />

        {/* Soft Ambient Vignette for visual depth */}
        <div className="absolute inset-0 bg-black/10 pointer-events-none" />
      </div>

      {/* ───────────────────────────────────────────────────────────
          Main Frosted-Glass Login Card (Centered & 30% More Frosted/Blurred)
          ─────────────────────────────────────────────────────────── */}
      <div className="relative z-10 w-full max-w-[520px] my-auto bg-slate-950/55 backdrop-blur-3xl backdrop-blur-[54px] rounded-[32px] sm:rounded-[40px] border border-white/30 shadow-[0_25px_60px_rgba(0,0,0,0.6)] ring-1 ring-white/15 p-6 sm:p-9 overflow-hidden">
        
        {/* Subtle Brand Logo Watermark Inside Card */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.07]">
          <img src="/logo.png" alt="watermark" className="w-80 h-80 object-contain filter invert brightness-200" />
        </div>

        {/* Brand Header with Clinic Logo & Typography (Inside Card) */}
        <div className="relative z-10 flex items-center justify-center gap-3 sm:gap-3.5 mb-4 text-white select-none">
          <img 
            src="/logo-badge.png" 
            alt="Logo Klinik ELMedika" 
            className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 drop-shadow-lg rounded-full object-contain ring-2 ring-white/40 bg-white" 
          />
          <div className="flex flex-col">
            <div className="font-extrabold text-xl sm:text-2xl tracking-tight leading-none text-white drop-shadow-md">
              <span>Klinik </span>
              <span className="text-white">EL</span>
              <span className="text-[#ff4d4f]">Medika</span>
            </div>
            <span className="font-semibold text-[11px] sm:text-xs tracking-wider uppercase text-sky-200/90 mt-1.5 drop-shadow-xs">
              Praktek Dokter & Rumah Sunat Modern
            </span>
            <span className="text-[10px] font-medium tracking-widest uppercase text-white/70 mt-0.5 drop-shadow-xs">
              SIM Farmasi
            </span>
          </div>
        </div>

        {/* Divider with User Login Label */}
        <div className="relative z-10 flex items-center justify-center my-3.5 select-none">
          <div className="border-t border-white/20 w-12" />
          <span className="px-3 text-[11px] text-white/70 font-light tracking-[0.25em] uppercase">
            USER LOGIN
          </span>
          <div className="border-t border-white/20 w-12" />
        </div>

        {/* Role Selector Pills */}
        <div className="relative z-10 flex items-center justify-center gap-2 sm:gap-3 mb-5 select-none">
          {roles.map((r) => {
            const isSelected = selectedRole === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => handleRoleSelect(r)}
                className={`px-4 sm:px-6 py-2 rounded-full text-xs sm:text-sm font-bold tracking-wide transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#155ea3] to-[#0f3d6b] text-white shadow-lg shadow-black/40 border border-white/40 ring-2 ring-white/30 scale-105'
                    : 'bg-white/10 text-white/80 hover:bg-white/20 hover:text-white border border-white/15 backdrop-blur-xs'
                }`}
              >
                {r.label}
              </button>
            );
          })}
        </div>

        {/* Error Notification */}
        {(localError || error) && (
          <div className="relative z-10 mb-4 px-4 py-2.5 bg-rose-500/90 text-white text-xs font-semibold rounded-xl shadow-md flex items-center gap-2 border border-rose-400">
            <AlertCircle className="w-4 h-4 shrink-0 text-white" />
            <span className="truncate">{localError || error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="relative z-10 space-y-4 sm:space-y-4.5">
          {/* Email Input */}
          <div className="relative">
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
              <User className="w-5 h-5" />
            </div>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Username atau Email"
              className="w-full h-12 sm:h-13 pl-12 pr-4 rounded-full bg-white/95 text-slate-900 font-medium text-xs sm:text-sm border border-white/30 shadow-inner focus:outline-hidden focus:ring-2 focus:ring-[#155ea3] transition placeholder:text-slate-400"
            />
          </div>

          {/* Password Input */}
          <div className="relative">
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
              <Lock className="w-5 h-5" />
            </div>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full h-12 sm:h-13 pl-12 pr-11 rounded-full bg-white/95 text-slate-900 font-medium text-xs sm:text-sm border border-white/30 shadow-inner focus:outline-hidden focus:ring-2 focus:ring-[#155ea3] transition font-mono tracking-wider placeholder:text-slate-400"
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

          {/* Auxiliary Links (Remember Me & Forgot Password) */}
          <div className="flex items-center justify-between text-xs sm:text-sm text-white/95 px-3 py-1 font-medium">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-white/60 bg-white/20 text-[#155ea3] focus:ring-0 cursor-pointer accent-[#155ea3]"
              />
              <span className="drop-shadow-xs">Remember Me</span>
            </label>
            <button
              type="button"
              onClick={() => setForgotModalOpen(true)}
              className="text-white/90 hover:text-white hover:underline cursor-pointer drop-shadow-xs"
            >
              Lupa Sandi?
            </button>
          </div>

          {/* Login Submit Button */}
          <div className="flex justify-center pt-2">
            <button
              type="submit"
              disabled={loading}
              className="min-w-[180px] px-8 py-2.5 sm:py-3 rounded-full bg-gradient-to-r from-[#155ea3] to-[#0f3d6b] hover:from-[#ec1415] hover:to-[#c91011] text-white font-bold text-sm sm:text-base tracking-wider shadow-lg shadow-black/40 hover:shadow-rose-950/50 transition-all duration-200 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 border border-white/20"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Memproses...</span>
                </>
              ) : (
                <span>Masuk Sistem</span>
              )}
            </button>
          </div>

        </form>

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
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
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
                className="px-4 py-1.5 bg-[#155ea3] hover:bg-[#0f3d6b] text-white font-semibold rounded-lg text-xs cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────
          Footer Info with Clinic Slogan
          ─────────────────────────────────────────────────────────── */}
      <div className="relative z-10 mt-6 text-center text-xs text-white/80 font-medium space-y-1 select-none">
        <p className="tracking-widest uppercase text-sky-200/90 text-[11px] drop-shadow-xs">
          —— Nyaman, Modern, Profesional ——
        </p>
        <p className="drop-shadow-xs">© {new Date().getFullYear()} Klinik ELMedika · Rumah Sunat ELNARA · Bandar Lampung</p>
      </div>

    </div>
  );
}
