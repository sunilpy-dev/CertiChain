import React, { useState, useEffect } from 'react';
import { ShieldCheck, Award, FileCheck2, Database, Link as ChainIcon } from 'lucide-react';

function App() {
  const [serverStatus, setServerStatus] = useState({ status: 'checking...', database: 'checking...' });

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => setServerStatus(data))
      .catch(() => setServerStatus({ status: 'offline', database: 'unavailable' }));
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      {/* Institutional Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600 text-white rounded-lg shadow-xs">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-slate-900">CertiChain</span>
              <span className="hidden sm:inline-block ml-2 text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                Academic Integrity Platform
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-slate-50 border border-slate-200 text-slate-600">
              <div className={`w-2 h-2 rounded-full ${serverStatus.status === 'ok' ? 'bg-emerald-500' : 'bg-amber-500'}`}></div>
              <span className="text-xs font-medium">Backend: {serverStatus.status}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Blockchain-Backed Academic Certificate Verification
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed">
            Tamper-evident proof of academic credentials. The cryptographic SHA-256 fingerprint of the finalized certificate PDF is registered directly on-chain.
          </p>
        </div>

        {/* Core Architecture Overview Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
            <div className="p-3 bg-indigo-50 text-indigo-700 w-fit rounded-lg mb-4">
              <Award className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">Institutional Issuance</h2>
            <p className="mt-2 text-sm text-slate-600">
              Department Officers review student eligibility and Registrars approve & issue degree certificates via MetaMask.
            </p>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
            <div className="p-3 bg-emerald-50 text-emerald-700 w-fit rounded-lg mb-4">
              <ChainIcon className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">On-Chain Proof</h2>
            <p className="mt-2 text-sm text-slate-600">
              Immutable registration of certificate ID, SHA-256 PDF hash, issuer address, and real-time revocation status.
            </p>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
            <div className="p-3 bg-blue-50 text-blue-700 w-fit rounded-lg mb-4">
              <FileCheck2 className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">Public & PDF Verification</h2>
            <p className="mt-2 text-sm text-slate-600">
              Instant verification via QR / Certificate ID and tamper detection comparing uploaded PDF hashes against blockchain records.
            </p>
          </div>
        </div>

        {/* System Architecture Status Card */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs max-w-xl mx-auto">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-4 flex items-center gap-2">
            <Database className="w-4 h-4 text-slate-400" />
            Phase 1 Foundation Status
          </h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-600">Frontend Tier:</span>
              <span className="font-semibold text-emerald-600">React 19 + Vite + Tailwind v4</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-600">Backend Tier:</span>
              <span className="font-semibold text-emerald-600">Node.js + Express (Port 5000)</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-600">Blockchain Tier:</span>
              <span className="font-semibold text-emerald-600">Hardhat + Solidity 0.8.28</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-600">Database Tier:</span>
              <span className="font-semibold text-emerald-600">PostgreSQL Schema (8 Tables)</span>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="max-w-7xl mx-auto px-4 text-center text-xs text-slate-500">
          CertiChain — Academic Certificate Issuance & Verification System (MVP Phase 1 Initialized)
        </div>
      </footer>
    </div>
  );
}

export default App;