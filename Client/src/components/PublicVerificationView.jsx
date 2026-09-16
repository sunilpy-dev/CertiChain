import React, { useState } from 'react';
import {
  ShieldCheck,
  Search,
  CheckCircle2,
  AlertTriangle,
  Building,
  GraduationCap,
  Calendar,
  Hash,
  Award,
  ExternalLink,
  QrCode,
  FileCheck,
  Cpu,
  Copy,
  Check,
} from 'lucide-react';

export const PublicVerificationView = () => {
  const [searchQuery, setSearchQuery] = useState('CERT-2026-000001');
  const [copiedField, setCopiedField] = useState(null);
  const [activeTab, setActiveTab] = useState('ledger');
  const [hasSearched, setHasSearched] = useState(true);

  // Sample verified record data matching CertiChain schema and UI specs
  const certificateData = {
    certificateId: 'CERT-2026-000001',
    status: 'VERIFIED_ON_CHAIN',
    studentName: 'Alice Johnson',
    rollNumber: 'CS2022001',
    course: 'Bachelor of Technology in Computer Science & Engineering',
    institution: 'National Institute of Technology',
    department: 'Department of Computer Science & Engineering',
    cgpa: '8.85',
    grade: 'First Class with Distinction',
    admissionYear: 2022,
    graduationYear: 2026,
    issuedAt: '2026-06-15T10:30:00Z',
    transactionHash: '0x8f2a93c7d612e45891ba3c78d052ef61a93b4c7d8e90123456789abcdef01234',
    merkleRoot: '0x4a7f9b2c8e1d35a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0',
    contractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
    blockNumber: '19482715',
    registrarSigner: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
    network: 'Ethereum Mainnet / Sepolia Proof-of-Authority',
  };

  const handleCopy = (text, fieldName) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setHasSearched(true);
  };

  const isValidMatch = searchQuery.trim().toUpperCase() === 'CERT-2026-000001' || searchQuery.trim().startsWith('0x');

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header Banner */}
      <div className="pb-5 border-b border-slate-200">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
            Public Verification Engine
          </span>
          <span className="text-xs text-slate-400">•</span>
          <span className="text-xs text-slate-500">Cryptographic Proof Validation</span>
        </div>
        <h1 className="font-serif-academic text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
          Public Certificate Verification
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Verify academic credential authenticity directly against the immutable smart contract ledger.
        </p>
      </div>

      {/* Search Input Bar */}
      <div className="bg-white rounded-lg border border-slate-300 p-4 sm:p-5 shadow-xs">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Enter Certificate ID (e.g., CERT-2026-000001) or Transaction Hash"
              className="w-full pl-11 pr-4 py-3 text-xs sm:text-sm font-mono-crypto bg-slate-50 border border-slate-300 rounded focus:bg-white focus:border-[#0B192C] focus:outline-hidden transition-colors"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-xs sm:text-sm font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs transition-colors cursor-pointer shrink-0"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Verify Credential</span>
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-medium">Quick Demo Samples:</span>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('CERT-2026-000001');
              setHasSearched(true);
            }}
            className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[#0B192C] font-mono-crypto text-[11px] border border-slate-200 cursor-pointer"
          >
            CERT-2026-000001 (Valid)
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('CERT-2026-999999');
              setHasSearched(true);
            }}
            className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 font-mono-crypto text-[11px] border border-slate-200 cursor-pointer"
          >
            CERT-2026-999999 (Unregistered)
          </button>
        </div>
      </div>

      {hasSearched && isValidMatch ? (
        <div className="space-y-6">
          {/* Main Verdict Card */}
          <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
            {/* Card Header with Formal Gold/Navy Banner */}
            <div className="bg-gradient-to-r from-[#0B192C] via-[#1E3E62] to-[#0B192C] text-white p-5 sm:p-7 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-emerald-500/20 border border-emerald-400/40 rounded-full text-emerald-300 shrink-0">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold uppercase tracking-wider mb-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Cryptographically Valid & Immutable</span>
                  </div>
                  <h2 className="font-serif-academic text-xl sm:text-2xl font-bold text-white tracking-tight">
                    Official Degree Credential Verified
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Issued and signed by {certificateData.institution}
                  </p>
                </div>
              </div>

              <div className="text-right self-start md:self-auto border-t md:border-t-0 border-white/10 pt-3 md:pt-0">
                <div className="text-[10px] uppercase font-bold text-slate-300 tracking-wider">
                  Certificate Serial ID
                </div>
                <div className="font-mono-crypto text-sm font-bold text-amber-300">
                  {certificateData.certificateId}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Conferred: June 2026
                </div>
              </div>
            </div>

            {/* Academic Credential Payload */}
            <div className="p-5 sm:p-7 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
                {/* Graduate Name */}
                <div className="p-3.5 rounded bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                    Conferred Recipient
                  </div>
                  <div className="text-sm font-bold text-slate-900">{certificateData.studentName}</div>
                  <div className="font-mono-crypto text-[11px] text-slate-500">
                    Roll: {certificateData.rollNumber}
                  </div>
                </div>

                {/* Degree Awarded */}
                <div className="p-3.5 rounded bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                    Degree Conferred
                  </div>
                  <div className="text-sm font-bold text-slate-900">{certificateData.course}</div>
                  <div className="text-[11px] text-slate-500">{certificateData.department}</div>
                </div>

                {/* Academic Standing */}
                <div className="p-3.5 rounded bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                    Academic Evaluation
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-[#0B192C]">{certificateData.cgpa} CGPA</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase bg-amber-100 text-amber-900 border border-amber-300">
                      {certificateData.grade}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">Cohort: {certificateData.admissionYear} – {certificateData.graduationYear}</div>
                </div>
              </div>

              {/* Tab Navigation for Technical Proofs */}
              <div className="border-b border-slate-200 flex gap-4 text-xs font-semibold">
                <button
                  onClick={() => setActiveTab('ledger')}
                  className={`pb-2.5 transition-colors border-b-2 cursor-pointer ${
                    activeTab === 'ledger'
                      ? 'border-[#0B192C] text-[#0B192C] font-bold'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  On-Chain Ledger Proof
                </button>
                <button
                  onClick={() => setActiveTab('signatures')}
                  className={`pb-2.5 transition-colors border-b-2 cursor-pointer ${
                    activeTab === 'signatures'
                      ? 'border-[#0B192C] text-[#0B192C] font-bold'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Institutional Signatures
                </button>
                <button
                  onClick={() => setActiveTab('qr')}
                  className={`pb-2.5 transition-colors border-b-2 cursor-pointer ${
                    activeTab === 'qr'
                      ? 'border-[#0B192C] text-[#0B192C] font-bold'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  QR Code & Audit Check
                </button>
              </div>

              {/* Tab Content */}
              {activeTab === 'ledger' && (
                <div className="space-y-4">
                  <div className="p-4 rounded bg-slate-900 text-slate-100 font-mono-crypto text-xs space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-slate-800">
                      <span className="text-slate-400">Transaction Hash:</span>
                      <div className="flex items-center gap-2">
                        <span className="text-amber-400 break-all">{certificateData.transactionHash}</span>
                        <button
                          onClick={() => handleCopy(certificateData.transactionHash, 'tx')}
                          className="text-slate-400 hover:text-white cursor-pointer"
                          title="Copy hash"
                        >
                          {copiedField === 'tx' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-slate-800">
                      <span className="text-slate-400">Merkle Proof Root:</span>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-200 break-all">{certificateData.merkleRoot}</span>
                        <button
                          onClick={() => handleCopy(certificateData.merkleRoot, 'merkle')}
                          className="text-slate-400 hover:text-white cursor-pointer"
                          title="Copy Merkle Root"
                        >
                          {copiedField === 'merkle' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-[11px]">
                      <div>
                        <span className="text-slate-400 block">Smart Contract:</span>
                        <span className="text-slate-200">{certificateData.contractAddress.slice(0, 10)}...{certificateData.contractAddress.slice(-8)}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Block Height:</span>
                        <span className="text-emerald-400">#{certificateData.blockNumber}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Network:</span>
                        <span className="text-slate-200">Ethereum Sepolia (PoA)</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'signatures' && (
                <div className="p-4 rounded bg-slate-50 border border-slate-200 space-y-3 text-xs">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-slate-900">Registrar Sign-off Signature</div>
                      <div className="font-mono-crypto text-[11px] text-slate-600 mt-0.5">
                        Signer: {certificateData.registrarSigner}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Cryptographically signed with official institution ECDSA private key.
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 pt-3 border-t border-slate-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-slate-900">Department Verification Stamping</div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        Verified by Department of Computer Science & Engineering Academic Board.
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'qr' && (
                <div className="p-6 rounded bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center gap-6">
                  <div className="p-4 bg-white rounded border border-slate-300 shadow-xs shrink-0 text-center">
                    <QrCode className="w-28 h-28 text-[#0B192C] mx-auto" />
                    <span className="font-mono-crypto text-[10px] text-slate-500 mt-2 block">
                      {certificateData.certificateId}
                    </span>
                  </div>
                  <div className="space-y-2 text-xs text-slate-600">
                    <h4 className="font-bold text-slate-900 text-sm">Instant Mobile Verification QR Code</h4>
                    <p className="leading-relaxed">
                      Scanning this cryptographic QR code directs third-party evaluators directly to the public on-chain proof verification endpoint.
                    </p>
                    <div className="pt-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700">
                        <FileCheck className="w-3.5 h-3.5" />
                        <span>Payload Digest: SHA-256 Validated</span>
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : hasSearched ? (
        /* Not Found Warning */
        <div className="bg-white rounded-lg border border-rose-200 p-8 text-center space-y-3 shadow-xs">
          <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto" />
          <h3 className="font-serif-academic text-lg font-bold text-slate-900">
            Certificate Record Not Found
          </h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            No active on-chain certificate record was found matching <span className="font-mono-crypto font-bold text-rose-700">"{searchQuery}"</span>. Please confirm the Certificate Serial ID or Transaction Digest.
          </p>
        </div>
      ) : null}
    </div>
  );
};
