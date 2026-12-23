import React, { useState } from "react";

import { validateLogin } from "../auth/policy.js";

export default function LoginPage({ onNavigate, onLogin, busy, notice }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (busy) return;

    const invalid = validateLogin(username, password);

    setError(invalid);

    if (invalid) return;

    try {
      await onLogin(username, password);
    } catch (error) {
      setError(
        error.status === 429
          ? "Terlalu banyak percobaan. Tunggu sebelum mencoba kembali."
          : error.message,
      );
    } finally {
      setPassword("");
    }
  };

  return (
    <div className="min-h-screen bg-atelier-radial flex items-center justify-center p-4 sm:p-8 relative overflow-hidden">
      {/* Main Container */}
      <div className="w-full max-w-235 relative flex flex-col lg:flex-row items-center justify-center">
        {/* Left Warm Terracotta Gradient Card - Desktop Only */}
        <div
          className="hidden lg:flex w-full lg:w-140 lg:h-130 rounded-[32px] p-8 sm:p-11 flex-col justify-between text-white shadow-luxury-canvas relative overflow-hidden"
          style={{
            background:
              "linear-gradient(135deg, #DE8555 0%, #C66B3D 55%, #A65328 100%)",
          }}
        >
          <div className="absolute -top-20 -left-16 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />

          <div className="absolute -bottom-24 right-10 w-72 h-72 rounded-full bg-espresso/20 blur-2xl pointer-events-none" />

          <div className="relative z-10 space-y-5 lg:pr-20">
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-none">
              LOG IN.
            </h1>

            <p className="text-sm sm:text-base text-white/90 leading-relaxed max-w-sm">
              Selamat datang di ORLIN Salon Banjarnegara. Masuk untuk mengelola
              pelanggan, transaksi, dan strategi promosi.
            </p>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate("landing-page")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/15 border border-white/30 text-xs font-bold tracking-wider uppercase hover:bg-white/25 transition-colors cursor-pointer"
              >
                <span>Kembali ke halaman utama</span>

                <span className="material-symbols-outlined text-base">
                  arrow_back
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Floating Dark Espresso Card */}
        <div className="w-full max-w-97.5 lg:min-h-137.5 bg-espresso-card/95 backdrop-blur-xl rounded-[28px] p-7 text-white shadow-luxury-overlay border border-white/10 lg:-ml-16 relative z-20 flex flex-col justify-between">
          {/* Card Header */}
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              {/* Back Button - Mobile Only */}
              <button
                type="button"
                onClick={() => onNavigate("landing-page")}
                aria-label="Kembali ke halaman utama"
                title="Kembali ke halaman utama"
                className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-xl"
                >
                  arrow_back
                </span>
              </button>

              <span className="text-xs font-bold tracking-widest text-white border-b-2 border-terracotta-light pb-1">
                MASUK
              </span>
            </div>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-5 my-auto py-4">
            <div>
              <h2 className="font-serif text-2xl font-bold text-white">
                Login
              </h2>


            </div>

            <div className="space-y-1.5 border-input-line pb-2">
              <label
                htmlFor="login-username"
                className="block text-[10px] font-bold tracking-widest uppercase text-white/60"
              >
                USERNAME
              </label>

              <input
                id="login-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full bg-transparent border-none outline-none text-sm text-white placeholder:text-white/30"
                placeholder="Masukkan username"
                autoComplete="username"
                maxLength={100}
                disabled={busy}
              />
            </div>

            <div className="space-y-1.5 border-input-line pb-2">
              <label
                htmlFor="login-password"
                className="block text-[10px] font-bold tracking-widest uppercase text-white/60"
              >
                KATA SANDI
              </label>

              <div className="flex items-center gap-2">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full bg-transparent border-none outline-none text-sm text-white placeholder:text-white/30"
                  placeholder="Masukkan kata sandi"
                  autoComplete="current-password"
                  disabled={busy}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"
                  }
                  className="text-white/60 hover:text-white cursor-pointer"
                >
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
              </div>
            </div>

            <p className="text-xs text-white/75 italic">
              Lupa kata sandi? Hubungi Owner untuk reset password.
            </p>

            {error && (
              <p role="alert" className="text-xs text-red-200 wrap-break-word">
                {error}
              </p>
            )}

            {!error && notice && (
              <p role="status" className="text-xs text-cream wrap-break-word">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3.5 rounded-xl bg-white text-espresso font-bold text-xs tracking-widest uppercase hover:bg-cream transition-colors shadow-lg cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {busy ? "MEMERIKSA SESI..." : "MASUK"}
            </button>
          </form>

          {/* Footer */}
          <div className="text-center text-xs text-white/60 pt-3 border-t border-white/10">
            Khusus pengguna internal ORLIN Salon.
          </div>
        </div>
      </div>
    </div>
  );
}
