import React, { useState } from 'react';
import {
  Lock,
  Mail,
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  UserCheck,
  Building2,
  Award,
  Fingerprint,
} from 'lucide-react';

export const LoginForm = ({ onLogin, loading, error }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email || !password) return;
    onLogin(email, password);
  };

  const handleSelectDemo = (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
  };

  return (
    <div className="min-h-screen w-full flex bg-[#F8FAFC]">
      {/* LEFT SIDE: Brand & Cryptographic Visual Experience (Hidden completely on mobile/tablet, visible ONLY on desktop lg+) */}
      <div className="hidden lg:flex w-1/2 bg-[#0B192C] text-white p-12 xl:p-16 flex-col justify-between relative overflow-hidden">
        {/* Subtle Archival Lattice Background */}
        <div
          className="absolute inset-0 opacity-[0.03] pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(#ffffff 1px, transparent 1px)`,
            backgroundSize: '24px 24px',
          }}
        />

        {/* Top: Brand Header */}
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <img
              src="/Logo.png"
              alt="CertiChain Logo"
              className="w-10 h-10 object-contain shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-bold tracking-tight text-white">CertiChain</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider bg-amber-400/10 text-amber-300 border border-amber-400/20">
                  Academic Registry
                </span>
              </div>
              <p className="text-xs text-slate-400">Decentralized Degree Verification Platform</p>
            </div>
          </div>
        </div>

        {/* Middle: Editorial Value Statement & Certificate Visual Preview */}
        <div className="relative z-10 my-auto space-y-6 max-w-lg">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-blue-950/60 border border-blue-800/40 text-blue-200 text-xs font-medium">
              <Fingerprint className="w-3.5 h-3.5 text-blue-400" />
              <span>SHA-256 PDF Cryptographic Registration</span>
            </div>
            <h1 className="font-serif-academic text-3xl xl:text-4xl font-bold text-white tracking-tight leading-tight">
              Immutable Proof of Academic Distinction
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Empowering universities, graduates, and credential evaluators with tamper-evident degree verification backed by immutable ledger proofs.
            </p>
          </div>

          {/* Certificate Artifact Preview Card */}
          <div className="relative bg-[#0F243E] border border-slate-700/60 rounded-lg p-5 shadow-2xl">
            {/* Archival Double Border */}
            <div className="border border-amber-400/20 rounded p-4 bg-gradient-to-b from-[#132c4c] to-[#0d2037] space-y-3">
              <div className="flex items-center justify-between border-b border-slate-700/50 pb-2">
                <div className="flex items-center gap-2 text-slate-200 text-xs font-semibold uppercase tracking-wider">
                  <Award className="w-4 h-4 text-amber-400" />
                  <span>National Institute of Technology</span>
                </div>
                <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800/50">
                  LEDGER VERIFIED
                </span>
              </div>

              <div>
                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                  Conferred Degree
                </div>
                <div className="font-serif-academic text-base text-white font-bold tracking-wide">
                  Bachelor of Engineering in Computer Engineering
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                <div>
                  <span className="text-slate-400 block text-[10px]">Graduate Candidate</span>
                  <span className="text-slate-200 font-medium">Aarav Kumar (2022-CSE-042)</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Academic Standing</span>
                  <span className="text-amber-300 font-semibold">8.65 CGPA • Distinction</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-700/50 flex items-center justify-between text-[10px] font-mono-crypto text-slate-400">
                <span className="truncate max-w-[200px]">SHA-256: 0x8a92f...7e41c</span>
                <span className="text-blue-300 font-medium">Version 1.0.0 Ready</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom: Institutional Security Notice */}
        <div className="relative z-10 pt-4 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
          <span>Official University Registry Network</span>
          <span className="font-mono text-slate-500">v1.0.0</span>
        </div>
      </div>

      {/* RIGHT SIDE / MOBILE FULL VIEW: Clean Institutional Sign-In Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-8 lg:p-12 xl:p-16 min-h-screen">
        <div className="w-full max-w-md space-y-6">
          {/* Top Brand Logo for Mobile/Tablet */}
          <div className="flex items-center gap-3 lg:hidden pb-2 border-b border-slate-200">
            <img
              src="/Logo.png"
              alt="CertiChain Logo"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold tracking-tight text-[#0B192C]">CertiChain</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider bg-blue-50 text-blue-800 border border-blue-200">
                  Academic Registry
                </span>
              </div>
              <p className="text-[11px] text-slate-500">National Institute of Technology</p>
            </div>
          </div>

          {/* Form Header */}
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
              <Building2 className="w-3.5 h-3.5 text-slate-400" />
              <span>Academic Credential Registry</span>
            </div>
            <h2 className="font-serif-academic text-2xl sm:text-3xl font-bold text-[#0B192C]">
              Institutional Sign In
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Access your student portfolio or institutional administrative queue.
            </p>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="p-3.5 rounded bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5 shadow-xs">
              <span className="font-bold shrink-0 mt-0.5">Authentication Error:</span>
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                University Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@nit.local"
                  className="w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm rounded border border-slate-300 focus:border-[#0B192C] focus:ring-1 focus:ring-[#0B192C] bg-white outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 text-xs sm:text-sm rounded border border-slate-300 focus:border-[#0B192C] focus:ring-1 focus:ring-[#0B192C] bg-white outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded font-semibold text-xs sm:text-sm text-white bg-[#0B192C] hover:bg-[#1E3E62] transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <span>Authenticating with Server...</span>
              ) : (
                <>
                  <span>Sign In to CertiChain</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Demo Identities Section */}
          <div className="pt-6 border-t border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Select Demo Persona
              </span>
              <span className="text-[10px] text-slate-400 font-mono">Password: Password@123</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {/* Platform Admin Persona */}
              <button
                type="button"
                onClick={() => handleSelectDemo('admin@certichain.local', 'Password@123')}
                className={`p-3 rounded border text-left transition-all flex items-center justify-between cursor-pointer ${
                  email === 'admin@certichain.local'
                    ? 'border-[#0B192C] bg-red-50/50 ring-1 ring-[#0B192C]'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 bg-white'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 bg-red-100 text-red-700 rounded shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      Platform Admin: Vikram Malhotra
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      admin@certichain.local • Platform Operations
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-red-700 shrink-0 ml-2">Select</span>
              </button>

              {/* Student Persona */}
              <button
                type="button"
                onClick={() => handleSelectDemo('aarav.kumar@student.nit.local', 'Password@123')}
                className={`p-3 rounded border text-left transition-all flex items-center justify-between cursor-pointer ${
                  email === 'aarav.kumar@student.nit.local'
                    ? 'border-[#0B192C] bg-blue-50/50 ring-1 ring-[#0B192C]'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 bg-white'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 bg-blue-100 text-blue-700 rounded shrink-0">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      Student: Aarav Kumar
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      aarav.kumar@student.nit.local • B.E. Computer Eng
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-blue-700 shrink-0 ml-2">Select</span>
              </button>

              {/* Department Officer Persona */}
              <button
                type="button"
                onClick={() => handleSelectDemo('officer.cse@nit.local', 'Password@123')}
                className={`p-3 rounded border text-left transition-all flex items-center justify-between cursor-pointer ${
                  email === 'officer.cse@nit.local'
                    ? 'border-[#0B192C] bg-emerald-50/50 ring-1 ring-[#0B192C]'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 bg-white'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 bg-emerald-100 text-emerald-700 rounded shrink-0">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      Dept Officer: Prof. Sunita Sharma
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      officer.cse@nit.local • Computer Engineering
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-emerald-700 shrink-0 ml-2">Select</span>
              </button>

              {/* Registrar Persona */}
              <button
                type="button"
                onClick={() => handleSelectDemo('registrar@nit.local', 'Password@123')}
                className={`p-3 rounded border text-left transition-all flex items-center justify-between cursor-pointer ${
                  email === 'registrar@nit.local'
                    ? 'border-[#0B192C] bg-purple-50/50 ring-1 ring-[#0B192C]'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 bg-white'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 bg-purple-100 text-purple-700 rounded shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      Registrar: Dr. Rajesh Verma
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      registrar@nit.local • University Registrar Office
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-purple-700 shrink-0 ml-2">Select</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
