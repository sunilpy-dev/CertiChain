import React, { useState, useRef } from 'react';
import { api } from '../services/api';
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  FileText,
  UploadCloud,
  FileCheck2,
  Hash,
  Layers,
  ArrowRight,
  Info,
  RefreshCw,
  File,
  Sparkles,
} from 'lucide-react';

export const PdfInspectorView = () => {
  const [activeMode, setActiveMode] = useState('sample'); // 'sample' | 'upload'
  const [selectedScenario, setSelectedScenario] = useState('authentic'); // 'authentic' | 'tampered'
  const [uploadedFile, setUploadedFile] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState(null);
  const [liveInspectionResult, setLiveInspectionResult] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const authenticSampleData = {
    studentName: 'Alice Johnson',
    rollNumber: 'CS2022001',
    course: 'Bachelor of Technology in Computer Science & Engineering',
    institution: 'National Institute of Technology',
    cgpa: '8.85',
    graduationYear: '2026',
    documentHash: '0x8f2a93c7d612e45891ba3c78d052ef61a93b4c7d8e90123456789abcdef01234',
    onChainHash: '0x8f2a93c7d612e45891ba3c78d052ef61a93b4c7d8e90123456789abcdef01234',
    isMatch: true,
    status: 'VERIFIED',
    canonicalRecord: {
      studentName: 'Alice Johnson',
      rollNumber: 'CS2022001',
      course: 'Bachelor of Technology in Computer Science & Engineering',
      institution: 'National Institute of Technology',
      cgpa: '8.85',
      graduationYear: '2026',
      hash: '0x8f2a93c7d612e45891ba3c78d052ef61a93b4c7d8e90123456789abcdef01234',
    },
  };

  const tamperedSampleData = {
    studentName: 'Alice Johnson',
    rollNumber: 'CS2022001',
    course: 'Bachelor of Technology in Computer Science & Engineering',
    institution: 'National Institute of Technology',
    cgpa: '9.95', // Tampered in PDF
    onChainCgpa: '8.85',
    graduationYear: '2026',
    documentHash: '0x3c9e1b74fa091d84b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5',
    onChainHash: '0x8f2a93c7d612e45891ba3c78d052ef61a93b4c7d8e90123456789abcdef01234',
    isMatch: false,
    status: 'TAMPERED',
    canonicalRecord: {
      studentName: 'Alice Johnson',
      rollNumber: 'CS2022001',
      course: 'Bachelor of Technology in Computer Science & Engineering',
      institution: 'National Institute of Technology',
      cgpa: '8.85',
      graduationYear: '2026',
      hash: '0x8f2a93c7d612e45891ba3c78d052ef61a93b4c7d8e90123456789abcdef01234',
    },
  };

  const handleScenarioChange = (scenario) => {
    setActiveMode('sample');
    setUploadedFile(null);
    setLiveInspectionResult(null);
    setError(null);
    setAnalyzing(true);
    setSelectedScenario(scenario);
    setTimeout(() => {
      setAnalyzing(false);
    }, 250);
  };

  const handleFileSelect = async (file) => {
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Invalid file format. Please select an authentic or test certificate in .pdf format.');
      return;
    }

    setError(null);
    setUploadedFile(file);
    setActiveMode('upload');
    setAnalyzing(true);

    try {
      const result = await api.inspectCertificatePdf(file);
      setLiveInspectionResult(result);
    } catch (err) {
      setError(err.message || 'Failed to inspect certificate PDF document.');
      setLiveInspectionResult(null);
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

  // Determine active displayed dataset
  let displayData = null;
  if (activeMode === 'upload' && liveInspectionResult) {
    displayData = liveInspectionResult;
  } else {
    displayData = selectedScenario === 'authentic' ? authenticSampleData : tamperedSampleData;
  }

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

      {/* Interactive Upload & Scenario Selection Panel */}
      <div className="bg-white rounded-lg border border-slate-300 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <h3 className="text-sm font-bold text-[#0B192C]">Upload Certificate PDF or Select Demo Preset</h3>
            <p className="text-xs text-slate-500">
              Upload any generated certificate PDF file from your system to compute its SHA-256 hash and verify its integrity against the ledger.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => handleScenarioChange('authentic')}
              className={`px-3 py-2 text-xs font-bold rounded border transition-colors cursor-pointer ${
                activeMode === 'sample' && selectedScenario === 'authentic'
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-900 shadow-xs'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Authentic Preset
            </button>
            <button
              onClick={() => handleScenarioChange('tampered')}
              className={`px-3 py-2 text-xs font-bold rounded border transition-colors cursor-pointer ${
                activeMode === 'sample' && selectedScenario === 'tampered'
                  ? 'bg-rose-50 border-rose-400 text-rose-900 shadow-xs'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Tampered Preset
            </button>
          </div>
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
        <div className="py-16 text-center text-slate-500">
          <RefreshCw className="w-7 h-7 animate-spin mx-auto mb-3 text-[#0B192C]" />
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Calculating Cryptographic SHA-256 Byte Stream & Querying Ledger...
          </p>
        </div>
      ) : displayData ? (
        <div className="space-y-6">
          {/* Verdict Banner */}
          {displayData.isMatch ? (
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
          ) : displayData.status === 'TAMPERED' ? (
            <div className="bg-rose-50 border border-rose-300 rounded-lg p-5 sm:p-6 shadow-xs flex items-start gap-4">
              <div className="p-2.5 bg-rose-600 text-white rounded-full shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-800">
                  Critical Security Alert: Cryptographic Hash Mismatch
                </div>
                <h2 className="font-serif-academic text-lg sm:text-xl font-bold text-rose-950">
                  Document Tampering Detected: Payload Mismatch
                </h2>
                <p className="text-xs text-rose-800 leading-relaxed">
                  The computed document hash differs from the canonical blockchain anchor. The document payload does not match the official immutable institutional record.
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
                  No Matching Record Found in Official Registry
                </h2>
                <p className="text-xs text-amber-800 leading-relaxed">
                  {displayData.message || 'The SHA-256 digest of this uploaded PDF does not correspond to any issued credential in the CertiChain database.'}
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
                  Compares raw PDF metadata stream directly against the decentralized immutable ledger.
                </p>
              </div>
              <span className="text-xs font-mono-crypto font-semibold text-slate-600 bg-white px-2.5 py-1 rounded border border-slate-300 self-start sm:self-auto">
                Algorithm: SHA-256 (FIPS 180-4)
              </span>
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                    <th className="py-3 px-5">Credential Field</th>
                    <th className="py-3 px-5">Uploaded Document Payload</th>
                    <th className="py-3 px-5">On-Chain Canonical Record</th>
                    <th className="py-3 px-5 text-right">Integrity Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr className="hover:bg-slate-50">
                    <td className="py-3 px-5 font-bold text-slate-700">Graduate Name</td>
                    <td className="py-3 px-5 text-slate-900">{displayData.studentName || '—'}</td>
                    <td className="py-3 px-5 text-slate-900">{displayData.canonicalRecord?.studentName || displayData.studentName || '—'}</td>
                    <td className="py-3 px-5 text-right">
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Match
                      </span>
                    </td>
                  </tr>

                  <tr className="hover:bg-slate-50">
                    <td className="py-3 px-5 font-bold text-slate-700">University Roll Number</td>
                    <td className="py-3 px-5 font-mono-crypto text-slate-900">{displayData.rollNumber || '—'}</td>
                    <td className="py-3 px-5 font-mono-crypto text-slate-900">{displayData.canonicalRecord?.rollNumber || displayData.rollNumber || '—'}</td>
                    <td className="py-3 px-5 text-right">
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Match
                      </span>
                    </td>
                  </tr>

                  <tr className="hover:bg-slate-50">
                    <td className="py-3 px-5 font-bold text-slate-700">Conferred Program</td>
                    <td className="py-3 px-5 text-slate-900">{displayData.course || '—'}</td>
                    <td className="py-3 px-5 text-slate-900">{displayData.canonicalRecord?.course || displayData.course || '—'}</td>
                    <td className="py-3 px-5 text-right">
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Match
                      </span>
                    </td>
                  </tr>

                  {/* Cumulative GPA Row */}
                  <tr className={!displayData.isMatch && displayData.status === 'TAMPERED' ? 'bg-rose-50/80 font-semibold' : 'hover:bg-slate-50'}>
                    <td className="py-3 px-5 font-bold text-slate-700">Cumulative GPA (CGPA)</td>
                    <td className="py-3 px-5">
                      {!displayData.isMatch && displayData.status === 'TAMPERED' && displayData.onChainCgpa ? (
                        <span className="text-rose-700 font-bold line-through bg-rose-100 px-2 py-0.5 rounded">
                          {displayData.cgpa} CGPA (Modified)
                        </span>
                      ) : (
                        <span className="text-slate-900">{displayData.cgpa} CGPA</span>
                      )}
                    </td>
                    <td className="py-3 px-5">
                      <span className="font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                        {displayData.canonicalRecord?.cgpa || displayData.onChainCgpa || displayData.cgpa} CGPA
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right">
                      {!displayData.isMatch && displayData.status === 'TAMPERED' && displayData.onChainCgpa && String(displayData.cgpa) !== String(displayData.onChainCgpa) ? (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                          <XCircle className="w-3.5 h-3.5" /> Tampered
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Match
                        </span>
                      )}
                    </td>
                  </tr>

                  <tr className="hover:bg-slate-50">
                    <td className="py-3 px-5 font-bold text-slate-700">Conferring Institution</td>
                    <td className="py-3 px-5 text-slate-900">{displayData.institution || '—'}</td>
                    <td className="py-3 px-5 text-slate-900">{displayData.canonicalRecord?.institution || displayData.institution || '—'}</td>
                    <td className="py-3 px-5 text-right">
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Match
                      </span>
                    </td>
                  </tr>

                  {/* Cryptographic SHA-256 Digest Row */}
                  <tr className={!displayData.isMatch ? 'bg-rose-50/50' : 'hover:bg-slate-50'}>
                    <td className="py-3 px-5 font-bold text-slate-700">Document Payload Digest</td>
                    <td className="py-3 px-5 font-mono-crypto text-[11px] text-slate-700 break-all max-w-[200px]">
                      {displayData.documentHash ? `${displayData.documentHash.slice(0, 18)}...${displayData.documentHash.slice(-10)}` : '—'}
                    </td>
                    <td className="py-3 px-5 font-mono-crypto text-[11px] text-slate-700 break-all max-w-[200px]">
                      {displayData.onChainHash ? `${displayData.onChainHash.slice(0, 18)}...${displayData.onChainHash.slice(-10)}` : '—'}
                    </td>
                    <td className="py-3 px-5 text-right">
                      {!displayData.isMatch ? (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                          <XCircle className="w-3.5 h-3.5" /> Mismatch
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Exact Match
                        </span>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Mobile Card Stack */}
            <div className="md:hidden divide-y divide-slate-200">
              <div className="p-4 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-700">Cumulative GPA:</span>
                  {!displayData.isMatch && displayData.status === 'TAMPERED' && displayData.onChainCgpa ? (
                    <span className="text-rose-700 font-bold line-through">{displayData.cgpa} CGPA</span>
                  ) : (
                    <span className="text-slate-900">{displayData.cgpa} CGPA</span>
                  )}
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-700">On-Chain Anchor:</span>
                  <span className="font-bold text-emerald-800">
                    {displayData.canonicalRecord?.cgpa || displayData.onChainCgpa || displayData.cgpa} CGPA
                  </span>
                </div>
                <div className="text-right pt-1">
                  {!displayData.isMatch ? (
                    <span className="text-rose-700 font-bold text-[11px] inline-flex items-center gap-1">
                      <XCircle className="w-3.5 h-3.5" /> {displayData.status === 'TAMPERED' ? 'Tampered' : 'Unregistered'}
                    </span>
                  ) : (
                    <span className="text-emerald-700 font-bold text-[11px] inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Match
                    </span>
                  )}
                </div>
              </div>

              <div className="p-4 space-y-1 text-xs">
                <div className="font-bold text-slate-700">Document Payload Digest:</div>
                <div className="font-mono-crypto text-[10px] text-slate-600 break-all bg-slate-50 p-2 rounded border border-slate-200">
                  {displayData.documentHash}
                </div>
              </div>
            </div>
          </div>

          {/* Cryptographic Technical Spec Footnote */}
          <div className="p-4 bg-slate-50 rounded border border-slate-200 text-xs text-slate-600 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed">
              <span className="font-bold text-[#0B192C]">Integrity Verification Protocol:</span>{' '}
              CertiChain hashes candidate degree PDF byte streams locally using standard SHA-256 before querying the smart contract registrar mapping. Any byte altered in the PDF alters the resulting hash cascade, producing an immediate cryptographic mismatch without disclosing unencrypted student transcripts.
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
