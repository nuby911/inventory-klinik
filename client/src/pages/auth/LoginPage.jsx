import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  HelpCircle,
  Stethoscope,
  Pill,
  Warehouse
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { BRAND } from '../../utils/brandConfig';
import FeedbackBanner from '../../components/ui/FeedbackBanner';
import Modal from '../../components/ui/Modal';

const IS_DEMO_MODE = import.meta.env.DEV;

const ROLES = [
  {
    id: 'dokter',
    label: 'Dokter',
    roleTitle: 'Pemeriksa Rawat Jalan',
    icon: Stethoscope
  },
  {
    id: 'apoteker',
    label: 'Apoteker',
    roleTitle: 'Instalasi Farmasi',
    icon: Pill
  },
  {
    id: 'admin',
    label: 'Logistik',
    roleTitle: 'Gudang & Logistik',
    icon: Warehouse
  }
];

// Dev-only autofill credentials; dead-code eliminated in production builds
const DEV_DEMO_CREDENTIALS = import.meta.env.DEV
  ? {
      dokter: { email: 'andrianus@almedika.com', password: 'password123' },
      apoteker: { email: 'apoteker@almedika.com', password: 'password123' },
      admin: { email: 'admin@almedika.com', password: 'password123' }
    }
  : null;

export default function LoginPage() {
  const { login, loading, error, setError } = useAuth();
  const [selectedRole, setSelectedRole] = useState('dokter');
  const [email, setEmail] = useState(() => DEV_DEMO_CREDENTIALS?.dokter?.email || '');
  const [password, setPassword] = useState(() => DEV_DEMO_CREDENTIALS?.dokter?.password || '');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState(null);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);

  const handleRoleSelect = (roleObj) => {
    setSelectedRole(roleObj.id);
    if (DEV_DEMO_CREDENTIALS?.[roleObj.id]) {
      setEmail(DEV_DEMO_CREDENTIALS[roleObj.id].email);
      setPassword(DEV_DEMO_CREDENTIALS[roleObj.id].password);
    }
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
    <main className="min-h-dvh w-full relative flex items-center justify-center p-4 sm:p-6 lg:p-12 overflow-y-auto font-sans bg-[#081c36]">
      {/* Full-Screen Space & Animated Clouds Background (Optimized WebP, Decorative) */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none" aria-hidden="true">
        <img
          src="/space-sky.webp"
          alt=""
          width={1600}
          height={900}
          className="w-full h-full object-cover object-bottom"
        />

        <div className="absolute -bottom-6 -left-[5%] w-[110%] h-[34vh] min-h-[200px] max-h-[360px] opacity-75 animate-clouds-back">
          <img
            src="/clouds-back.webp"
            alt=""
            width={1440}
            height={214}
            className="w-full h-full object-cover object-top"
          />
        </div>

        <div className="absolute -bottom-2 -left-[4%] w-[108%] h-[30vh] min-h-[180px] max-h-[320px] animate-clouds-front">
          <img
            src="/clouds-bottom.webp"
            alt=""
            width={1440}
            height={214}
            className="w-full h-full object-cover object-top"
          />
        </div>
      </div>

      {/* Desktop Flying Rocket (Decorative, GPU transform only) */}
      <div
        aria-hidden="true"
        className="hidden lg:block fixed -bottom-6 lg:-bottom-8 xl:-bottom-10 left-[29%] lg:left-[32%] xl:left-[35%] w-36 lg:w-44 xl:w-52 pointer-events-none select-none z-10 animate-rocket-desktop"
      >
        <img
          src="/space-rocket.webp"
          alt=""
          width={420}
          height={546}
          className="w-full h-auto drop-shadow-xl"
        />
      </div>

      {/* Main Responsive Layout Container */}
      <div className="relative z-10 w-full max-w-6xl xl:max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-6 lg:gap-12 xl:gap-16 my-auto">
        {/* Left (Desktop) / Top (Mobile): Rumah Sunat Elnara Badge */}
        <div className="relative w-full max-w-[280px] sm:max-w-[360px] lg:max-w-[500px] xl:max-w-[540px] flex items-center justify-center shrink-0 animate-astronaut-levitate">
          <img
            src="/elnara-badge-glow.webp"
            alt={`${BRAND.subBrand} — ${BRAND.name}`}
            width={960}
            height={718}
            fetchPriority="high"
            className="w-full h-auto select-none hover-lift-subtle"
          />
          {/* Mobile Rocket: Tucked cleanly beside badge so login card stays 100% unobstructed */}
          <div
            aria-hidden="true"
            className="lg:hidden absolute -bottom-3 -right-4 w-16 sm:w-20 pointer-events-none select-none z-20 animate-rocket-mobile"
          >
            <img
              src="/space-rocket.webp"
              alt=""
              width={420}
              height={546}
              className="w-full h-auto drop-shadow-lg"
            />
          </div>
        </div>

        {/* Right (Desktop) / Bottom (Mobile): Login Card */}
        <div className="relative w-full max-w-[440px] sm:max-w-[460px] bg-white rounded-2xl p-6 sm:p-8 shadow-2xl border border-slate-200/80 text-slate-800">

          {/* Card Header with Unified Brand */}
          <div className="mb-5">
            <div className="flex items-center gap-2 mb-2.5">
              <img
                src="/logo-badge.webp"
                alt=""
                aria-hidden="true"
                width={28}
                height={28}
                className="w-7 h-7 object-contain shrink-0"
              />
              <span className="text-sm font-bold text-[#0f3d6b]">
                {BRAND.name}
              </span>
              {IS_DEMO_MODE && (
                <span className="ml-auto px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold">
                  Mode Demo (Dev)
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#0f3d6b] tracking-tight leading-tight">
              Masuk ke Sistem Klinik
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Pilih portal tugas dan masukkan kredensial akun Anda.
            </p>
          </div>

          {/* Portal Role Selector */}
          <div className="mb-5">
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Portal Akses
            </span>
            <div
              role="radiogroup"
              aria-label="Pilih peran portal akses"
              className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200 select-none"
            >
              {ROLES.map((r) => {
                const isSelected = selectedRole === r.id;
                const RoleIcon = r.icon;
                return (
                  <button
                    key={r.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => handleRoleSelect(r)}
                    className={`min-h-[38px] py-2 px-2 rounded-lg text-sm font-semibold transition-[background-color,color] duration-150 inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-[#155ea3] text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200/70'
                    }`}
                  >
                    <RoleIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{r.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Error Notification (Full text, never truncated) */}
          {(localError || error) && (
            <FeedbackBanner
              type="error"
              message={localError || error}
              onDismiss={() => {
                setLocalError(null);
                if (setError) setError(null);
              }}
              className="mb-4"
            />
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Alamat Email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                required
                spellCheck={false}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@klinikelmedika.com"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-500 text-sm font-medium focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/20 transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-sm font-semibold text-slate-700">
                  Kata Sandi
                </label>
                <button
                  type="button"
                  onClick={() => setForgotModalOpen(true)}
                  className="text-xs font-semibold text-[#155ea3] hover:text-[#0f3d6b] hover:underline min-h-[32px] px-1 inline-flex items-center"
                >
                  Lupa Password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi…"
                  className="w-full h-11 pl-3.5 pr-11 rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-500 text-sm font-medium focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/20 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-md"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-lg bg-[#155ea3] hover:bg-[#0f3d6b] active:scale-[0.98] text-white font-bold text-sm transition-[background-color,transform] duration-150 disabled:opacity-50 flex items-center justify-center gap-2 mt-1"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" aria-hidden="true" />
                  <span>Memproses…</span>
                </>
              ) : (
                <span>Masuk ke Portal</span>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Password / Account Access Help Modal */}
      <Modal
        isOpen={forgotModalOpen}
        onClose={() => setForgotModalOpen(false)}
        titleId="forgot-password-title"
        title="Bantuan Akses Akun"
        subtitle={`Sistem Informasi ${BRAND.name}`}
        maxWidth="max-w-sm"
        icon={
          <div className="w-9 h-9 rounded-lg bg-[#e8f2fc] text-[#155ea3] flex items-center justify-center">
            <HelpCircle className="w-5 h-5" aria-hidden="true" />
          </div>
        }
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setForgotModalOpen(false)}
              className="px-4 py-2 min-h-[38px] bg-[#155ea3] hover:bg-[#0f3d6b] text-white font-semibold rounded-lg text-sm transition-colors"
            >
              Mengerti
            </button>
          </div>
        }
      >
        <div className="p-5 space-y-3 text-sm text-slate-700 leading-relaxed">
          <p>
            Pendaftaran akun staf baru dan pemulihan kata sandi dikelola terpusat oleh{' '}
            <strong className="text-slate-900">Administrator IT {BRAND.name} &amp; {BRAND.subBrand}</strong>.
          </p>
          {import.meta.env.DEV && (
            <div className="p-3 bg-[#e8f2fc] border border-[#b7d6f4] rounded-lg text-[#0f3d6b] text-xs space-y-1">
              <div className="font-bold">Info Mode Pengembangan (DEV):</div>
              <div className="font-mono">Gunakan akun seed lokal pengembangan.</div>
            </div>
          )}
        </div>
      </Modal>
    </main>
  );
}
