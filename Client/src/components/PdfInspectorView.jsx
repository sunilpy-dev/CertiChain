import React, { useState, useRef } from 'react';
import { api } from '../services/api';
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  FileText,
  UploadCloud,
  Hash,
  Info,
  RefreshCw,
  File,
  Cpu,
  Copy,
  Check,
  Link2,
} from 'lucide-react';

export const PdfInspectorView = () => {
  const [uploadedFile, setUploadedFile] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState(null);
  const [inspectionResult, setInspectionResult] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);
  const fileInputRef = useRef(null);

  const handleCopy = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(String(text));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleFileSelect = async (file) => {
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Invalid file format. Please select an authentic or test certificate in .pdf format.');
      return;
    }

    setError(null);
    setUploadedFile(file);
    setAnalyzing(true);
    setInspectionResult(null);

    try {
      const result = await api.inspectCertificatePdf(file);
      setInspectionResult(result);
    } catch (err) {
      setError(err.message || 'Failed to inspect certificate PDF document.');
      setInspectionResult(null);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const resetInspector = () => {
    setUploadedFile(null);
    setInspectionResult(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const renderFieldStatus = (fieldKey) => {
    if (!inspectionResult) return null;

    const status = inspectionResult.fieldComparison?.[fieldKey]?.status;

    if (status === 'MATCH') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Match
        </span>
      );
    }

    if (status === 'MISMATCH') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle className="w-3.5 h-3.5 text-rose-600" /> Mismatch
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
        <AlertTriangle className="w-3.5 h-3.5 text-slate-400" /> Not Extracted
      </span>
    );
  };

  const fieldRows = [
    { key: 'studentName', label: 'Graduate Name' },
    { key: 'rollNumber', label: 'University Roll Number', mono: true },
    { key: 'course', label: 'Conferred Program' },
    { key: 'department', label: 'Academic Department' },
    { key: 'cgpa', label: 'Cumulative GPA (CGPA)', isCgpa: true },
    { key: 'cohort', label: 'Cohort' },
    { key: 'graduationYear', label: 'Graduation Year' },
    { key: 'institution', label: 'Conferring Institution' },
    { key: 'issueDate', label: 'Date of Issue' },
    { key: 'issuingAuthority', label: 'Issuing Authority' },
  ];

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header Banner */}
      <div className="pb-5 border-b border-slate-200">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200">
            Cryptographic Document Inspector
          </span>
          <span className="text-xs text-slate-400">•</span>
          <span className="text-xs text-slate-500">Document Hash Diff & Tamper Analysis</span>
        </div>
        <h1 className="font-serif-academic text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
          PDF Integrity Inspector
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Perform byte-level SHA-256 cryptographic diff analysis between digital degree documents and the immutable smart contract registry.
        </p>
      </div>

      {/* File Upload Zone */}
      <div className="bg-white rounded-lg border border-slate-300 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <h3 className="text-sm font-bold text-[#0B192C]">Upload Degree Certificate PDF</h3>
            <p className="text-xs text-slate-500">
              Select or drop any CertiChain-issued certificate PDF file to compute its SHA-256 hash and verify its integrity against live blockchain ledger records.
            </p>
          </div>

          {uploadedFile && (
            <button
              onClick={resetInspector}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded shadow-2xs transition-colors cursor-pointer self-start sm:self-auto shrink-0"
            >
              Clear & Inspect Another
            </button>
          )}
        </div>

        {/* Real Drag & Drop File Upload Zone */}
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-lg p-6 sm:p-8 text-center transition-all cursor-pointer ${
            isDragOver
              ? 'border-[#0B192C] bg-blue-50/60 ring-2 ring-[#0B192C]'
              : uploadedFile
              ? 'border-emerald-400 bg-emerald-50/30'
              : 'border-slate-300 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-400'
          }`}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileSelect(e.target.files[0]);
              }
            }}
            accept=".pdf,application/pdf"
            className="hidden"
          />

          <div className="flex flex-col items-center justify-center space-y-2">
            <div className="p-3 bg-white rounded-full shadow-xs border border-slate-200">
              <UploadCloud className="w-8 h-8 text-[#0B192C]" />
            </div>

            {uploadedFile ? (
              <div className="space-y-1">
                <p className="text-xs font-bold text-emerald-900 flex items-center justify-center gap-1.5">
                  <File className="w-4 h-4 text-emerald-700" />
                  <span>{uploadedFile.name}</span>
                  <span className="text-[11px] font-normal text-slate-500">
                    ({(uploadedFile.size / 1024).toFixed(1)} KB)
                  </span>
                </p>
                <p className="text-[11px] text-slate-500">
                  Click or drag another PDF here to inspect a different file.
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-800">
                  Drag & drop certificate PDF here, or <span className="text-blue-700 underline">browse computer</span>
                </p>
                <p className="text-[11px] text-slate-500">
                  Supports standardized B.E. Degree certificate PDFs generated by CertiChain
                </p>
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded text-xs flex items-center gap-2">
            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {analyzing ? (
        <div className="py-16 text-center text-slate-500 bg-white rounded-lg border border-slate-300 shadow-xs">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-[#0B192C]" />
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-700">
            Calculating Cryptographic SHA-256 Byte Stream & Querying Ledger...
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Parsing PDF stream, verifying against live CertiChain smart contract, and detecting field-level discrepancies.
          </p>
        </div>
      ) : inspectionResult ? (
        <div className="space-y-6">
          {/* Verdict Banner */}
          {inspectionResult.status === 'VERIFIED' ? (
            <div className="bg-emerald-50 border border-emerald-300 rounded-lg p-5 sm:p-6 shadow-xs flex items-start gap-4">
              <div className="p-2.5 bg-emerald-600 text-white rounded-full shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                  Cryptographic Integrity Verified
                </div>
                <h2 className="font-serif-academic text-lg sm:text-xl font-bold text-emerald-950">
                  Document Matches On-Chain Anchor (100% Integrity Match)
                </h2>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  The SHA-256 document payload digest precisely matches the smart contract on-chain state hash. No unauthorized alterations, metadata tampering, or academic grade modifications detected.
                </p>
              </div>
            </div>
          ) : inspectionResult.status === 'BLOCKCHAIN_UNAVAILABLE' ? (
            <div className="bg-amber-50 border border-amber-300 rounded-lg p-5 sm:p-6 shadow-xs flex items-start gap-4">
              <div className="p-2.5 bg-amber-600 text-white rounded-full shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 bg-amber-200/70 px-2 py-0.5 rounded">
                    Blockchain Connection Unavailable
                  </span>
                  {inspectionResult.localRegistryCheck?.matches ? (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                      Local Registry Integrity: Match
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800 bg-rose-100 px-2 py-0.5 rounded border border-rose-300">
                      Local Registry Integrity: Discrepancy Detected
                    </span>
                  )}
                </div>
                <h2 className="font-serif-academic text-lg sm:text-xl font-bold text-amber-950">
                  Blockchain Verification Network Offline
                </h2>
                <p className="text-xs text-amber-900 leading-relaxed">
                  {inspectionResult.message || 'The blockchain verification network is currently unavailable. The certificate registry was found locally, but live on-chain verification could not be completed.'}
                </p>
                <div className="p-2.5 bg-amber-100/70 rounded border border-amber-200 text-[11px] text-amber-950 space-y-1">
                  <div>
                    <span className="font-bold">Local Registry SHA-256 Check:</span>{' '}
                    {inspectionResult.localRegistryCheck?.hashMatches ? 'Canonical hash matches uploaded document.' : 'Uploaded document hash does not match canonical database record.'}
                  </div>
                  <div className="text-amber-800 font-medium">
                    Live blockchain smart-contract proof status: <span className="font-bold uppercase">Not Available</span>
                  </div>
                </div>
              </div>
            </div>
          ) : inspectionResult.status === 'TAMPERED' ? (
            <div className="bg-rose-50 border border-rose-300 rounded-lg p-5 sm:p-6 shadow-xs flex items-start gap-4">
              <div className="p-2.5 bg-rose-600 text-white rounded-full shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-800">
                  Critical Security Alert: Cryptographic Hash / Payload Mismatch
                </div>
                <h2 className="font-serif-academic text-lg sm:text-xl font-bold text-rose-950">
                  Document Tampering Detected: Payload Mismatch
                </h2>
                <p className="text-xs text-rose-800 leading-relaxed">
                  {inspectionResult.message || 'The computed document hash differs from the canonical blockchain anchor. The document payload does not match the official immutable institutional record.'}
                </p>
              </div>
            </div>
          ) : inspectionResult.status === 'REVOKED' ? (
            <div className="bg-rose-50 border border-rose-300 rounded-lg p-5 sm:p-6 shadow-xs flex items-start gap-4">
              <div className="p-2.5 bg-rose-600 text-white rounded-full shrink-0">
                <XCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-800">
                  Revoked Academic Credential
                </div>
                <h2 className="font-serif-academic text-lg sm:text-xl font-bold text-rose-950">
                  Certificate Has Been Revoked on Blockchain Ledger
                </h2>
                <p className="text-xs text-rose-800 leading-relaxed">
                  {inspectionResult.message || 'This certificate was officially revoked by the issuing authority and is no longer recognized as an active credential.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-300 rounded-lg p-5 sm:p-6 shadow-xs flex items-start gap-4">
              <div className="p-2.5 bg-amber-600 text-white rounded-full shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                  Unregistered Document Hash
                </div>
                <h2 className="font-serif-academic text-lg sm:text-xl font-bold text-amber-950">
                  No Matching Confirmed Record Found on Blockchain
                </h2>
                <p className="text-xs text-amber-800 leading-relaxed">
                  {inspectionResult.message || 'The SHA-256 digest of this uploaded PDF does not correspond to any issued credential confirmed on the CertiChain blockchain ledger.'}
                </p>
              </div>
            </div>
          )}

          {/* Side-by-Side Diff Table */}
          <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-serif-academic text-base font-bold text-[#0B192C]">
                  Side-by-Side Attribute Comparison & Hash Validation
                </h3>
                <p className="text-xs text-slate-500">
                  Compares extracted PDF document stream directly against the canonical certificate record and blockchain integrity anchor.
                </p>
              </div>
              <span className="text-xs font-mono-crypto font-semibold text-slate-600 bg-white px-2.5 py-1 rounded border border-slate-300 self-start sm:self-auto">
                Algorithm: SHA-256 (FIPS 180-4)
              </span>
            </div>

            {/* Table View */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                    <th className="py-3 px-5">Credential Field</th>
                    <th className="py-3 px-5">Uploaded Document Payload</th>
                    <th className="py-3 px-5">Canonical Certificate Record</th>
                    <th className="py-3 px-5 text-right">Integrity Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {fieldRows.map((row) => {
                    const comp = inspectionResult.fieldComparison?.[row.key];
                    const isMismatch = comp?.status === 'MISMATCH';
                    const uploaded = comp?.uploaded;
                    const canonical = comp?.canonical;

                    let displayUploaded = uploaded;
                    let displayCanonical = canonical;

                    if (row.isCgpa) {
                      displayUploaded = uploaded ? (String(uploaded).includes('CGPA') ? uploaded : `${uploaded} CGPA`) : null;
                      displayCanonical = canonical ? (String(canonical).includes('CGPA') ? canonical : `${canonical} CGPA`) : null;
                    }

                    return (
                      <tr
                        key={row.key}
                        className={isMismatch ? 'bg-rose-50/40' : 'hover:bg-slate-50/70'}
                      >
                        <td className="py-3.5 px-5 font-bold text-slate-700 whitespace-nowrap">
                          {row.label}
                        </td>
                        <td className={`py-3.5 px-5 ${row.mono ? 'font-mono-crypto' : ''} ${isMismatch ? 'text-rose-900 font-semibold' : 'text-slate-900'}`}>
                          {displayUploaded ? (
                            <span>{displayUploaded}</span>
                          ) : (
                            <span className="text-slate-400 italic text-[11px]">Not Extracted</span>
                          )}
                        </td>
                        <td className={`py-3.5 px-5 ${row.mono ? 'font-mono-crypto' : ''} text-slate-900`}>
                          {displayCanonical ? (
                            <span>{displayCanonical}</span>
                          ) : (
                            <span className="text-slate-400 italic text-[11px]">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          {renderFieldStatus(row.key)}
                        </td>
                      </tr>
                    );
                  })}

                  {/* Cryptographic SHA-256 Digest Row */}
                  <tr className={!inspectionResult.isHashMatch ? 'bg-rose-50/60' : 'hover:bg-slate-50/70'}>
                    <td className="py-3.5 px-5 font-bold text-slate-700 whitespace-nowrap">
                      Document Payload Digest (SHA-256)
                    </td>
                    <td className="py-3.5 px-5 font-mono-crypto text-[11px] text-slate-800 break-all max-w-[220px]">
                      <div className="flex items-center gap-1.5">
                        <span title={inspectionResult.documentHash}>
                          {inspectionResult.documentHash || '—'}
                        </span>
                        {inspectionResult.documentHash && (
                          <button
                            type="button"
                            onClick={() => handleCopy(inspectionResult.documentHash, 'docHash')}
                            className="text-slate-400 hover:text-slate-600 shrink-0 cursor-pointer"
                            title="Copy Document Hash"
                          >
                            {copiedKey === 'docHash' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-5 font-mono-crypto text-[11px] text-slate-800 break-all max-w-[220px]">
                      <div className="flex items-center gap-1.5">
                        {inspectionResult.onChainHash && !/^0x0+$/.test(inspectionResult.onChainHash) ? (
                          <>
                            <span title={inspectionResult.onChainHash}>
                              {inspectionResult.onChainHash}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(inspectionResult.onChainHash, 'onChainHash')}
                              className="text-slate-400 hover:text-slate-600 shrink-0 cursor-pointer"
                              title="Copy On-Chain Hash"
                            >
                              {copiedKey === 'onChainHash' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">Not Available</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      {inspectionResult.status === 'BLOCKCHAIN_UNAVAILABLE' ? (
                        inspectionResult.localRegistryCheck?.hashMatches ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" /> Local Match
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            <XCircle className="w-3.5 h-3.5 text-rose-600" /> Local Mismatch
                          </span>
                        )
                      ) : inspectionResult.isHashMatch ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Match
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle className="w-3.5 h-3.5 text-rose-600" /> Mismatch
                        </span>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Blockchain Integrity Anchor Proof Card */}
          {inspectionResult.blockchain && (
            <div className="bg-white rounded-lg border border-slate-300 p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                <Cpu className="w-5 h-5 text-[#0B192C]" />
                <div>
                  <h3 className="font-serif-academic text-base font-bold text-[#0B192C]">
                    Blockchain Integrity Anchor
                  </h3>
                  <p className="text-xs text-slate-500">
                    Live smart-contract registry record anchoring cryptographic SHA-256 proof on decentralized ledger.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Blockchain Network</span>
                  <div className="font-semibold text-slate-800">
                    {inspectionResult.blockchain.network || 'Hardhat Local'}
                    <span className="ml-1 text-emerald-700 font-mono text-[11px]">
                      (Chain ID: {inspectionResult.blockchain.chainId || 31337})
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Smart Contract Address</span>
                  <div className="font-mono-crypto text-[11px] text-slate-800 truncate" title={inspectionResult.blockchain.contractAddress}>
                    {inspectionResult.blockchain.contractAddress || '0x5FbDB2315678afecb367f032d93F642f64180aa3'}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">On-Chain Ledger Status</span>
                  <div className="flex items-center gap-1.5">
                    {inspectionResult.blockchain.status === 'BLOCKCHAIN_UNAVAILABLE' ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800">
                        Unavailable (Offline)
                      </span>
                    ) : inspectionResult.blockchain.status === 'ON_CHAIN_RECORD_NOT_FOUND' || inspectionResult.blockchain.statusCode === 0 ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800">
                        Not Found (Code 0)
                      </span>
                    ) : (
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                        inspectionResult.blockchain.statusCode === 1
                          ? 'bg-emerald-100 text-emerald-800'
                          : inspectionResult.blockchain.statusCode === 2
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {inspectionResult.blockchain.status || 'ISSUED'} (Code {inspectionResult.blockchain.statusCode ?? 1})
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-slate-400">Issuer Authority Wallet</span>
                    {inspectionResult.blockchain.issuerWallet && (
                      <button
                        type="button"
                        onClick={() => handleCopy(inspectionResult.blockchain.issuerWallet, 'issuerWallet')}
                        className="text-slate-400 hover:text-slate-600 cursor-pointer"
                        title="Copy Wallet"
                      >
                        {copiedKey === 'issuerWallet' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                  <div className="font-mono-crypto text-[11px] text-slate-800 truncate" title={inspectionResult.blockchain.issuerWallet || 'Not Available'}>
                    {inspectionResult.blockchain.issuerWallet || 'Not Available'}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-slate-400">Issuance Transaction Hash</span>
                    {inspectionResult.blockchain.transactionHash && (
                      <button
                        type="button"
                        onClick={() => handleCopy(inspectionResult.blockchain.transactionHash, 'txHash')}
                        className="text-slate-400 hover:text-slate-600 cursor-pointer"
                        title="Copy Tx Hash"
                      >
                        {copiedKey === 'txHash' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                  <div className="font-mono-crypto text-[11px] text-slate-800 truncate" title={inspectionResult.blockchain.transactionHash || 'Not Available'}>
                    {inspectionResult.blockchain.transactionHash || 'Not Available'}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Block & Confirmations</span>
                  <div className="font-semibold text-slate-800">
                    {inspectionResult.blockchain.blockNumber !== null && inspectionResult.blockchain.blockNumber !== undefined ? (
                      <>
                        Block <span className="font-mono-crypto font-bold">#{inspectionResult.blockchain.blockNumber}</span>
                        <span className="ml-1.5 text-emerald-700 text-[11px]">
                          ({inspectionResult.blockchain.confirmations || 1} {inspectionResult.blockchain.confirmations === 1 ? 'confirmation' : 'confirmations'})
                        </span>
                      </>
                    ) : (
                      <span className="text-slate-400 italic text-[11px]">N/A</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Cryptographic Technical Spec Footnote */}
          <div className="p-4 bg-slate-50 rounded border border-slate-200 text-xs text-slate-600 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed">
              <span className="font-bold text-[#0B192C]">Integrity Verification Protocol:</span>{' '}
              CertiChain hashes candidate degree PDF byte streams locally using standard SHA-256 before querying the smart contract registrar mapping. Any byte altered in the PDF alters the resulting hash cascade, producing an immediate cryptographic mismatch without disclosing unencrypted student transcripts.
            </div>
          </div>
        </div>
      ) : (
        /* Empty State / Step-by-Step Guidance */
        <div className="bg-white rounded-lg border border-slate-300 p-8 text-center space-y-4 shadow-xs">
          <FileText className="w-10 h-10 text-slate-400 mx-auto" />
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="font-serif-academic text-base font-bold text-slate-800">
              No Document Selected for Integrity Analysis
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Upload any official diploma PDF file generated by the CertiChain system to verify its cryptographic hash against the smart contract anchor and detect any altered student attributes.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
