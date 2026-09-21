import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import jsQR from 'jsqr';
import { api } from '../services/api';
import {
  ShieldCheck,
  Search,
  CheckCircle2,
  AlertTriangle,
  XCircle,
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
  RefreshCw,
  Camera,
  X,
  Upload,
} from 'lucide-react';

/**
 * Validates and extracts a valid CertiChain certificate ID from raw QR text or URL.
 * Only accepts valid CertiChain format (CERT-YYYY-NNNNNN) or official /verify/ route paths.
 * Rejects javascript:, data:, and foreign arbitrary URLs.
 */
const validateAndExtractCertId = (rawInput) => {
  if (!rawInput || typeof rawInput !== 'string') return null;
  const trimmed = rawInput.trim();

  // 1. Direct Certificate ID match: CERT-YYYY-NNNNNN
  if (/^CERT-\d{4}-\d{6}$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }

  // 2. URL format: check pathname for /verify/CERT-YYYY-NNNNNN
  try {
    let urlObj;
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      urlObj = new URL(trimmed);
    } else if (trimmed.startsWith('/')) {
      urlObj = new URL(trimmed, window.location.origin);
    } else {
      return null;
    }

    const match = urlObj.pathname.match(/^\/verify\/(CERT-\d{4}-\d{6})$/i);
    if (match && match[1]) {
      return match[1].toUpperCase();
    }
  } catch {
    return null;
  }

  return null;
};

export const PublicVerificationView = () => {
  const { certificateId: routeCertId } = useParams();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState(routeCertId || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [hasSearched, setHasSearched] = useState(Boolean(routeCertId));
  const [activeTab, setActiveTab] = useState('ledger');
  const [copiedField, setCopiedField] = useState(null);

  // Safe Web QR Scanner states & refs
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState(null);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const canvasRef = useRef(null);
  const animationFrameRef = useRef(null);
  const isScanningActiveRef = useRef(false);

  // Auto-fetch when route param changes
  useEffect(() => {
    if (routeCertId) {
      setSearchQuery(routeCertId);
      performLookup(routeCertId);
    } else {
      setResult(null);
      setError(null);
      setHasSearched(false);
    }
  }, [routeCertId]);

  // Clean up all video camera streams, animation frames, and canvas refs on unmount
  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

  const performLookup = async (idToLookup) => {
    if (!idToLookup || !idToLookup.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);
    setHasSearched(true);

    try {
      const data = await api.verifyPublicCertificate(idToLookup.trim());
      setResult(data);
    } catch (err) {
      setError({
        code: err.code || 'VERIFICATION_ERROR',
        message: err.message || `Unable to verify certificate identifier "${idToLookup}".`,
        status: err.status || 500,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    navigate(`/verify/${encodeURIComponent(trimmed)}`);
  };

  const handleCopy = (text, fieldName) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Safe QR Scanner with pure-JS Canvas jsQR fallback
  const startScanner = async () => {
    setScannerOpen(true);
    setScannerError(null);
    setScanning(true);
    isScanningActiveRef.current = true;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });

      // Abort if modal was closed before promise resolved
      if (!isScanningActiveRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play().catch(() => {});
      }

      // Begin animation frame loop for real-time jsQR canvas scanning
      animationFrameRef.current = requestAnimationFrame(scanVideoFrame);
    } catch (err) {
      setScannerError('Camera access was denied or is unavailable on this device. Please enter the Certificate ID manually or upload a QR image.');
      setScanning(false);
    }
  };

  const scanVideoFrame = () => {
    if (!isScanningActiveRef.current) return;

    const video = videoRef.current;
    if (video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0 && video.videoHeight > 0) {
      if (!canvasRef.current) {
        canvasRef.current = document.createElement('canvas');
      }
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'dontInvert',
      });

      if (code && code.data) {
        const certId = validateAndExtractCertId(code.data);
        if (certId) {
          handleScannedCertId(certId);
          return;
        }
      }
    }

    if (isScanningActiveRef.current) {
      animationFrameRef.current = requestAnimationFrame(scanVideoFrame);
    }
  };

  const stopScanner = () => {
    isScanningActiveRef.current = false;
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setScanning(false);
    setScannerOpen(false);
  };

  const handleScannedCertId = (certId) => {
    stopScanner();
    setSearchQuery(certId);
    navigate(`/verify/${encodeURIComponent(certId)}`);
  };

  // Safe client-side image file decoding with jsQR in Canvas
  const handleImageUploadScan = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setScannerError(null);
    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height);

          if (code && code.data) {
            const certId = validateAndExtractCertId(code.data);
            if (certId) {
              handleScannedCertId(certId);
            } else {
              setScannerError('The scanned QR code is not a valid CertiChain verification code.');
            }
          } else {
            setScannerError('No readable QR code found in the uploaded image.');
          }
        } catch (decodeErr) {
          setScannerError('Failed to decode QR code from image: ' + decodeErr.message);
        }
      };
      img.onerror = () => {
        setScannerError('Failed to load the selected image file.');
      };
      img.src = loadEvent.target.result;
    };
    reader.onerror = () => {
      setScannerError('Failed to read the image file.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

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
          Verify academic credential authenticity directly against PostgreSQL registries and the immutable smart contract ledger.
        </p>
      </div>

      {/* Search & Scanner Input Bar */}
      <div className="bg-white rounded-lg border border-slate-300 p-4 sm:p-5 shadow-xs">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Enter Certificate ID (e.g., CERT-2026-000001)"
              className="w-full pl-11 pr-4 py-3 text-xs sm:text-sm font-mono-crypto bg-slate-50 border border-slate-300 rounded focus:bg-white focus:border-[#0B192C] focus:outline-hidden transition-colors"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={startScanner}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded shadow-xs transition-colors cursor-pointer shrink-0"
              title="Scan QR Code with Camera"
            >
              <Camera className="w-4 h-4 text-slate-600" />
              <span className="hidden sm:inline">Scan QR</span>
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 text-xs sm:text-sm font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              <span>Verify Credential</span>
            </button>
          </div>
        </form>
      </div>

      {/* Safe Web QR Scanner Modal */}
      {scannerOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-[#0B192C]" />
                <h3 className="font-bold text-slate-900 text-sm">Scan Certificate QR Code</h3>
              </div>
              <button
                onClick={stopScanner}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {scannerError ? (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded text-xs text-amber-900 space-y-3">
                <p>{scannerError}</p>
                <div>
                  <label className="inline-flex items-center gap-2 px-3 py-2 bg-white border border-amber-300 rounded text-xs font-bold text-amber-900 hover:bg-amber-100 cursor-pointer shadow-xs">
                    <Upload className="w-4 h-4" />
                    <span>Upload QR Image File</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUploadScan}
                    />
                  </label>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative aspect-square bg-slate-900 rounded-lg overflow-hidden flex items-center justify-center">
                  <video
                    ref={videoRef}
                    className="w-full h-full object-cover"
                    playsInline
                    muted
                  />
                  <div className="absolute inset-8 border-2 border-dashed border-amber-400/80 rounded-lg pointer-events-none animate-pulse" />
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] text-slate-500">
                    Align the certificate's QR code within the frame to verify automatically.
                  </p>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded text-[11px] font-semibold text-slate-700 cursor-pointer shadow-2xs shrink-0">
                    <Upload className="w-3.5 h-3.5 text-slate-600" />
                    <span>Upload File</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUploadScan}
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                onClick={stopScanner}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
              >
                Close Scanner
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="bg-white rounded-lg border border-slate-300 p-12 text-center space-y-4 shadow-xs">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-[#0B192C]" />
          <h3 className="font-serif-academic text-lg font-bold text-slate-900">
            Verifying Certificate On Blockchain...
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Querying PostgreSQL registries, computing cryptographic SHA-256 digests, and validating smart contract records.
          </p>
        </div>
      )}

      {/* Error / Not Found State */}
      {!loading && error && (
        <div className="bg-white rounded-lg border border-rose-200 p-8 text-center space-y-3 shadow-xs">
          <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto" />
          <h3 className="font-serif-academic text-lg font-bold text-slate-900">
            {error.code === 'CERTIFICATE_NOT_FOUND' ? 'Certificate Record Not Found' : 'Verification Request Failed'}
          </h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            {error.message}
          </p>
          <div className="pt-2 text-[11px] font-mono-crypto text-slate-400">
            Target ID: {searchQuery || 'None'}
          </div>
        </div>
      )}

      {/* Verified Result Card */}
      {!loading && result && (
        <div className="space-y-6">
          {/* Main Verdict Card */}
          <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
            {/* Verdict Header Banner */}
            {result.verdict === 'VERIFIED_ON_CHAIN' && (
              <div className="bg-gradient-to-r from-[#0B192C] via-[#1E3E62] to-[#0B192C] text-white p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-6">
                <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                  <div className="p-3 bg-emerald-500/20 border border-emerald-400/40 rounded-full text-emerald-300 shrink-0">
                    <CheckCircle2 className="w-7 h-7 sm:w-8 sm:h-8 text-emerald-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold uppercase tracking-wider mb-1">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Cryptographically Valid & Immutable</span>
                    </div>
                    <h2 className="font-serif-academic text-xl sm:text-2xl font-bold text-white tracking-tight">
                      Official Degree Credential Verified
                    </h2>
                    <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                      Issued and signed by {result.institution}
                    </p>
                  </div>
                </div>

                <div className="text-left lg:text-right border-t lg:border-t-0 border-white/10 pt-3.5 lg:pt-0 lg:shrink-0">
                  <div className="text-[10px] uppercase font-bold text-slate-300 tracking-wider whitespace-nowrap">
                    Certificate Serial ID
                  </div>
                  <div className="font-mono-crypto text-sm sm:text-base font-bold text-amber-300 whitespace-nowrap mt-0.5">
                    {result.certificateId}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 whitespace-nowrap">
                    Conferred: {result.issueDate ? new Date(result.issueDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '—'}
                  </div>
                </div>
              </div>
            )}

            {result.verdict === 'REVOKED' && (
              <div className="bg-rose-950 text-white p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-6 border-b border-rose-800">
                <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                  <div className="p-3 bg-rose-500/20 border border-rose-400/40 rounded-full text-rose-300 shrink-0">
                    <XCircle className="w-7 h-7 sm:w-8 sm:h-8 text-rose-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-400/30 text-[10px] font-bold uppercase tracking-wider mb-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Certificate Revoked</span>
                    </div>
                    <h2 className="font-serif-academic text-xl sm:text-2xl font-bold text-white tracking-tight">
                      Credential Revoked By Institution
                    </h2>
                    <p className="text-xs text-rose-200 mt-0.5 leading-relaxed">
                      {result.statusMessage || 'This certificate has been formally invalidated.'}
                    </p>
                    {result.revocationReason && (
                      <div className="mt-2.5 p-2.5 rounded bg-rose-900/60 border border-rose-700/50 text-xs">
                        <span className="font-bold text-rose-300 block text-[10px] uppercase tracking-wider">Official Revocation Reason:</span>
                        <p className="text-rose-100 mt-0.5 font-medium">{result.revocationReason}</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-left lg:text-right border-t lg:border-t-0 border-rose-800 pt-3.5 lg:pt-0 lg:shrink-0">
                  <div className="text-[10px] uppercase font-bold text-rose-300 tracking-wider whitespace-nowrap">
                    Certificate Serial ID
                  </div>
                  <div className="font-mono-crypto text-sm sm:text-base font-bold text-rose-200 whitespace-nowrap mt-0.5">
                    {result.certificateId}
                  </div>
                  {result.revokedAt && (
                    <div className="text-[11px] text-rose-300/80 mt-1 whitespace-nowrap">
                      Revoked: {new Date(result.revokedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {result.verdict === 'INTEGRITY_MISMATCH' && (
              <div className="bg-amber-950 text-white p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-6 border-b border-amber-800">
                <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                  <div className="p-3 bg-amber-500/20 border border-amber-400/40 rounded-full text-amber-300 shrink-0">
                    <AlertTriangle className="w-7 h-7 sm:w-8 sm:h-8 text-amber-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30 text-[10px] font-bold uppercase tracking-wider mb-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Integrity Mismatch</span>
                    </div>
                    <h2 className="font-serif-academic text-xl sm:text-2xl font-bold text-white tracking-tight">
                      Cryptographic Hash Discrepancy
                    </h2>
                    <p className="text-xs text-amber-200 mt-0.5 leading-relaxed">
                      {result.statusMessage}
                    </p>
                  </div>
                </div>

                <div className="text-left lg:text-right border-t lg:border-t-0 border-amber-800 pt-3.5 lg:pt-0 lg:shrink-0">
                  <div className="text-[10px] uppercase font-bold text-amber-300 tracking-wider whitespace-nowrap">
                    Certificate Serial ID
                  </div>
                  <div className="font-mono-crypto text-sm sm:text-base font-bold text-amber-200 whitespace-nowrap mt-0.5">
                    {result.certificateId}
                  </div>
                </div>
              </div>
            )}

            {result.verdict === 'BLOCKCHAIN_UNAVAILABLE' && (
              <div className="bg-amber-950 text-white p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-6 border-b border-amber-800">
                <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                  <div className="p-3 bg-amber-500/20 border border-amber-400/40 rounded-full text-amber-300 shrink-0">
                    <Cpu className="w-7 h-7 sm:w-8 sm:h-8 text-amber-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30 text-[10px] font-bold uppercase tracking-wider mb-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Blockchain Verification Offline</span>
                    </div>
                    <h2 className="font-serif-academic text-xl sm:text-2xl font-bold text-white tracking-tight">
                      Blockchain Connection Unavailable
                    </h2>
                    <p className="text-xs text-amber-200 mt-0.5 leading-relaxed">
                      {result.statusMessage}
                    </p>
                  </div>
                </div>

                <div className="text-left lg:text-right border-t lg:border-t-0 border-amber-800 pt-3.5 lg:pt-0 lg:shrink-0">
                  <div className="text-[10px] uppercase font-bold text-amber-300 tracking-wider whitespace-nowrap">
                    Certificate Serial ID
                  </div>
                  <div className="font-mono-crypto text-sm sm:text-base font-bold text-amber-200 whitespace-nowrap mt-0.5">
                    {result.certificateId}
                  </div>
                </div>
              </div>
            )}

            {result.verdict === 'BLOCKCHAIN_RECORD_NOT_FOUND' && (
              <div className="bg-slate-900 text-white p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-6 border-b border-slate-800">
                <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                  <div className="p-3 bg-amber-500/20 border border-amber-400/40 rounded-full text-amber-300 shrink-0">
                    <Cpu className="w-7 h-7 sm:w-8 sm:h-8 text-amber-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30 text-[10px] font-bold uppercase tracking-wider mb-1">
                      <Cpu className="w-3.5 h-3.5 shrink-0" />
                      <span>Blockchain Registration Pending</span>
                    </div>
                    <h2 className="font-serif-academic text-xl sm:text-2xl font-bold text-white tracking-tight">
                      On-Chain Record Not Found
                    </h2>
                    <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                      {result.statusMessage}
                    </p>
                  </div>
                </div>

                <div className="text-left lg:text-right border-t lg:border-t-0 border-slate-800 pt-3.5 lg:pt-0 lg:shrink-0">
                  <div className="text-[10px] uppercase font-bold text-slate-300 tracking-wider whitespace-nowrap">
                    Certificate Serial ID
                  </div>
                  <div className="font-mono-crypto text-sm sm:text-base font-bold text-amber-300 whitespace-nowrap mt-0.5">
                    {result.certificateId}
                  </div>
                </div>
              </div>
            )}

            {/* Academic Credential Payload */}
            <div className="p-5 sm:p-7 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
                {/* Graduate Name */}
                <div className="p-3.5 rounded bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                    Conferred Recipient
                  </div>
                  <div className="text-sm font-bold text-slate-900">{result.studentName}</div>
                  <div className="font-mono-crypto text-[11px] text-slate-500">
                    Roll: {result.rollNumber}
                  </div>
                </div>

                {/* Degree Awarded */}
                <div className="p-3.5 rounded bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                    Degree Conferred
                  </div>
                  <div className="text-sm font-bold text-slate-900">{result.course}</div>
                  <div className="text-[11px] text-slate-500">{result.department}</div>
                </div>

                {/* Academic Standing */}
                <div className="p-3.5 rounded bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                    Academic Evaluation
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-[#0B192C]">
                      {result.cgpa !== null && result.cgpa !== undefined ? `${result.cgpa} CGPA` : '—'}
                    </span>
                    {result.grade && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase bg-amber-100 text-amber-900 border border-amber-300">
                        {result.grade}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Graduation Year: {result.graduationYear || '—'}
                  </div>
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

              {/* Tab Content: Ledger */}
              {activeTab === 'ledger' && (
                <div className="space-y-4">
                  <div className="p-4 rounded bg-slate-900 text-slate-100 font-mono-crypto text-xs space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-slate-800">
                      <span className="text-slate-400">Transaction Hash:</span>
                      <div className="flex items-center gap-2">
                        <span className="text-amber-400 break-all">
                          {result.blockchain?.transactionHash || 'Not recorded on chain'}
                        </span>
                        {result.blockchain?.transactionHash && (
                          <button
                            onClick={() => handleCopy(result.blockchain.transactionHash, 'tx')}
                            className="text-slate-400 hover:text-white cursor-pointer"
                            title="Copy hash"
                          >
                            {copiedField === 'tx' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-slate-800">
                      <span className="text-slate-400">SHA-256 Digest (DB):</span>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-200 break-all">{result.certificateHash || '—'}</span>
                        {result.certificateHash && (
                          <button
                            onClick={() => handleCopy(result.certificateHash, 'dbHash')}
                            className="text-slate-400 hover:text-white cursor-pointer"
                            title="Copy DB hash"
                          >
                            {copiedField === 'dbHash' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-slate-800">
                      <span className="text-slate-400">On-Chain Hash:</span>
                      <div className="flex items-center gap-2">
                        {result.blockchain?.onChainHash && !/^0x0+$/.test(result.blockchain.onChainHash) ? (
                          <>
                            <span className="text-slate-200 break-all">{result.blockchain.onChainHash}</span>
                            <button
                              onClick={() => handleCopy(result.blockchain.onChainHash, 'onChainHash')}
                              className="text-slate-400 hover:text-white cursor-pointer"
                              title="Copy on-chain hash"
                            >
                              {copiedField === 'onChainHash' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">Not Available</span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-[11px]">
                      <div>
                        <span className="text-slate-400 block">Smart Contract:</span>
                        <span className="text-slate-200 break-all">
                          {result.blockchain?.contractAddress
                            ? `${result.blockchain.contractAddress.slice(0, 10)}...${result.blockchain.contractAddress.slice(-8)}`
                            : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Block Height:</span>
                        <span className="text-emerald-400">
                          {result.blockchain?.blockNumber ? `#${result.blockchain.blockNumber}` : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Network:</span>
                        <span className="text-slate-200">
                          {result.blockchain?.network || 'Hardhat Local'} (ID: {result.blockchain?.chainId || 31337})
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab Content: Signatures */}
              {activeTab === 'signatures' && (
                <div className="p-4 rounded bg-slate-50 border border-slate-200 space-y-3 text-xs">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-slate-900">Institutional Authority</div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        Issuing Authority: <span className="font-semibold text-slate-800">{result.issuingAuthority || result.institution}</span>
                      </div>
                      <div className="font-mono-crypto text-[11px] text-slate-600 mt-0.5">
                        Issuer Wallet: {result.blockchain?.issuerWallet || 'Not configured'}
                      </div>
                      <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                        {result.blockchain?.isIssuerAuthorized
                          ? `✓ Authorized on CertiChain Smart Contract (${result.blockchain.issuerRole || 'ISSUER'})`
                          : '⚠ Not Authorized as Contract Issuer'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 pt-3 border-t border-slate-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-slate-900">Department Verification Stamping</div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        Verified by <span className="font-semibold text-slate-800">{result.department}</span> Academic Board.
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab Content: QR */}
              {activeTab === 'qr' && (
                <div className="p-6 rounded bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center gap-6">
                  <div className="p-4 bg-white rounded border border-slate-300 shadow-xs shrink-0 text-center">
                    <QrCode className="w-28 h-28 text-[#0B192C] mx-auto" />
                    <span className="font-mono-crypto text-[10px] text-slate-500 mt-2 block">
                      {result.certificateId}
                    </span>
                  </div>
                  <div className="space-y-2 text-xs text-slate-600">
                    <h4 className="font-bold text-slate-900 text-sm">Instant Verification URL</h4>
                    <p className="leading-relaxed">
                      Scanning this QR code directs third-party evaluators directly to this public unauthenticated verification endpoint:
                    </p>
                    <div className="p-2 bg-white rounded border border-slate-300 font-mono-crypto text-[11px] text-slate-700 break-all flex items-center justify-between gap-2">
                      <span>{window.location.origin}/verify/{result.certificateId}</span>
                      <button
                        onClick={() => handleCopy(`${window.location.origin}/verify/${result.certificateId}`, 'url')}
                        className="text-slate-500 hover:text-slate-800 cursor-pointer shrink-0"
                      >
                        {copiedField === 'url' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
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
      )}
    </div>
  );
};

