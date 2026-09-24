import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from './StatusBadge';
import {
  GraduationCap,
  Award,
  Send,
  FileText,
  AlertCircle,
  Clock,
  CheckCircle2,
  RefreshCw,
  Building,
  ShieldCheck,
  Calendar,
  Lock,
  User,
  Hash,
  BookOpen,
  ArrowRight,
  Plus,
  Download,
  Sparkles,
  Link2,
  Copy,
  Check,
} from 'lucide-react';

export const StudentPortal = ({ user, currentTab = 'portfolio', onSelectTab }) => {
  const { showToast, showSuccess, showError, showWarning, showInfo } = useToast();
  const setFeedback = (fb) => {
    if (fb && fb.message) {
      showToast({ type: fb.type || 'info', message: fb.message });
    }
  };
  const [profile, setProfile] = useState(null);
  const [requests, setRequests] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [submitting, setSubmitting] = useState(false);
  const [requestReason, setRequestReason] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);

  // Step 4: Academic Correction State
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [submittingCorrection, setSubmittingCorrection] = useState(false);
  const [correctionForm, setCorrectionForm] = useState({
    proposedFullName: '',
    proposedRollNumber: '',
    proposedCourse: '',
    proposedGraduationYear: 2026,
    proposedCgpa: '',
    proposedGrade: '',
    correctionReason: '',
  });

  const formatDateTime = (dateVal) => {
    if (!dateVal) return '—';
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '—';
    const dateStr = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
    return `${dateStr} • ${timeStr}`;
  };

  const handleCopy = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(String(text));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleDownloadCertificate = async (certId) => {
    try {
      await api.downloadCertificatePdf(certId, `Degree-Certificate-${profile?.rollNumber || certId}.pdf`);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [profileRes, requestsRes, certsRes, correctionsRes] = await Promise.all([
        api.getStudentProfile().catch(() => null),
        api.listCertificateRequests().catch(() => ({ requests: [] })),
        api.getMyCertificates().catch(() => ({ certificates: [] })),
        api.listAcademicCorrections().catch(() => ({ corrections: [] })),
      ]);

      if (profileRes?.profile) {
        setProfile(profileRes.profile);
      }
      setRequests(requestsRes?.requests || []);
      setCertificates(certsRes?.certificates || (Array.isArray(certsRes) ? certsRes : []));
      setCorrections(correctionsRes?.corrections || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlStatus = params.get('status');
    if (urlStatus) {
      setStatusFilter(urlStatus.toUpperCase());
    } else {
      setStatusFilter('ALL');
    }
  }, [currentTab]);

  const handleOpenCorrectionModal = () => {
    setCorrectionForm({
      proposedFullName: profile?.fullName || '',
      proposedRollNumber: profile?.rollNumber || '',
      proposedCourse: profile?.course || '',
      proposedGraduationYear: profile?.graduationYear || 2026,
      proposedCgpa: profile?.cgpa || '',
      proposedGrade: profile?.grade || '',
      correctionReason: '',
    });
    setShowCorrectionModal(true);
  };

  const handleSubmitCorrection = async (e) => {
    e.preventDefault();
    setSubmittingCorrection(true);
    setFeedback(null);

    try {
      await api.createAcademicCorrection({
        proposed_full_name: correctionForm.proposedFullName,
        proposed_roll_number: correctionForm.proposedRollNumber,
        proposed_course: correctionForm.proposedCourse,
        proposed_graduation_year: correctionForm.proposedGraduationYear,
        proposed_cgpa: correctionForm.proposedCgpa,
        proposed_grade: correctionForm.proposedGrade,
        correction_reason: correctionForm.correctionReason,
      });

      setShowCorrectionModal(false);
      setFeedback({
        type: 'success',
        message: 'Academic correction request submitted successfully! Your department will evaluate the proposed changes.',
      });
      await fetchData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSubmittingCorrection(false);
    }
  };

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      await api.createCertificateRequest({
        request_reason: requestReason,
        certificate_type: 'BE_DEGREE',
      });
      setRequestReason('');
      setShowModal(false);
      setFeedback({
        type: 'success',
        message: 'Certificate request submitted successfully! Your department will evaluate your academic eligibility.',
      });
      fetchData();
      if (onSelectTab) {
        onSelectTab('requests');
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !profile) {
    return (
      <div className="py-20 text-center text-slate-500">
        <RefreshCw className="w-7 h-7 animate-spin mx-auto mb-3 text-[#0B192C]" />
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
          Loading Academic Records...
        </p>
      </div>
    );
  }

  // Active Request Calculation (non-terminal request in progress)
  const activeRequest = requests.find((r) =>
    ['PENDING_VERIFICATION', 'DEPARTMENT_VERIFIED', 'PENDING_APPROVAL', 'APPROVED', 'ISSUING'].includes(r.status)
  );
  const hasActiveRequest = Boolean(activeRequest);
  const latestRequest = requests.length > 0 ? requests[0] : null;
  const isLatestRejected = latestRequest?.status === 'REJECTED' && !hasActiveRequest;

  // Active Correction & Eligibility Calculation (Step 4)
  const activeCorrection = corrections.find((c) =>
    ['PENDING_VERIFICATION', 'DEPARTMENT_VERIFIED'].includes(c.status)
  );
  const hasActiveCorrection = Boolean(activeCorrection);
  const latestCorrection = corrections.length > 0 ? corrections[0] : null;

  // Mutual exclusion rule: Student cannot submit correction if an active certificate request exists OR active correction exists
  const isCorrectionBlocked = hasActiveCorrection || hasActiveRequest;

  // Revocation & Issued checks
  const revokedRequests = requests.filter((r) => r.status === 'REVOKED');
  const latestRevokedRequest = revokedRequests.length > 0 ? revokedRequests[0] : null;
  const latestCert = certificates.length > 0 ? certificates[0] : null;

  const isRevoked = latestCert?.status === 'REVOKED' || (
    latestRevokedRequest && (
      !latestCert ||
      new Date(latestRevokedRequest.updated_at || latestRevokedRequest.created_at).getTime() >= new Date(latestCert.issued_at || latestCert.created_at).getTime()
    )
  );

  const revocationTime = latestRevokedRequest
    ? new Date(latestRevokedRequest.updated_at || latestRevokedRequest.created_at).getTime()
    : (latestCert?.revoked_at ? new Date(latestCert.revoked_at).getTime() : 0);

  const approvedCorrectionAfterRevocation = corrections.find(
    (c) => c.status === 'APPROVED' && (!latestRevokedRequest || new Date(c.approved_at || c.updated_at).getTime() >= revocationTime)
  );

  const isRevokedWithoutCorrection = isRevoked && !approvedCorrectionAfterRevocation;

  // Issued certificate check
  const issuedCerts = certificates.filter((c) => c.status === 'ISSUED');
  const latestIssuedCert = issuedCerts.length > 0 ? issuedCerts[0] : null;
  const issuedRequests = requests.filter((r) => r.status === 'ISSUED');
  const latestIssuedRequest = issuedRequests.length > 0 ? issuedRequests[0] : null;
  const hasIssuedCert = !isRevoked && (Boolean(latestIssuedCert) || Boolean(latestIssuedRequest));

  const issuanceTime = latestIssuedCert
    ? new Date(latestIssuedCert.issued_at || latestIssuedCert.created_at).getTime()
    : (latestIssuedRequest ? new Date(latestIssuedRequest.updated_at || latestIssuedRequest.created_at).getTime() : 0);

  const approvedCorrectionAfterIssuance = corrections.find(
    (c) => c.status === 'APPROVED' && new Date(c.approved_at || c.updated_at).getTime() > issuanceTime
  );

  const isIssuedWithoutCorrection = hasIssuedCert && !approvedCorrectionAfterIssuance;

  // Final Certificate Request Eligibility:
  const isEligibleForCert = !hasActiveRequest && !hasActiveCorrection && !isRevokedWithoutCorrection && !isIssuedWithoutCorrection;

  const hasApprovedCorrectionForNewCert = (isRevoked && Boolean(approvedCorrectionAfterRevocation)) || (hasIssuedCert && Boolean(approvedCorrectionAfterIssuance));

  const certButtonTooltip = hasActiveRequest
    ? 'An active certificate request is currently in progress'
    : hasActiveCorrection
    ? 'Certificate requests are unavailable while your academic correction is under review.'
    : isRevokedWithoutCorrection
    ? 'Your previous certificate was revoked. Submit and approve an Academic Correction Request first.'
    : isIssuedWithoutCorrection
    ? 'Certificate already issued. A new request is available only after revocation or an approved academic record correction.'
    : hasApprovedCorrectionForNewCert
    ? 'Submit request for a new certificate with approved academic corrections'
    : 'Submit a new certificate request';

  const certButtonLabel = hasActiveRequest
    ? 'Request In Progress'
    : hasActiveCorrection
    ? 'Correction In Progress'
    : isRevokedWithoutCorrection
    ? 'Correction Required'
    : isIssuedWithoutCorrection
    ? 'Certificate Issued'
    : hasApprovedCorrectionForNewCert
    ? 'Request New Certificate'
    : 'Request Certificate';

  const certButtonShortLabel = hasActiveRequest
    ? 'Request In Progress'
    : hasActiveCorrection
    ? 'Correction In Progress'
    : isRevokedWithoutCorrection
    ? 'Correction Required'
    : isIssuedWithoutCorrection
    ? 'Certificate Issued'
    : hasApprovedCorrectionForNewCert
    ? 'New Request'
    : 'New Request';

  const correctionButtonTooltip = hasActiveCorrection
    ? 'Academic correction already in progress. You cannot submit another correction until the current request is completed.'
    : hasActiveRequest
    ? 'Academic correction is unavailable while your certificate request is being processed.'
    : 'Submit an academic record correction request';

  const filteredRequests = requests.filter((req) => {
    if (statusFilter === 'ALL') return true;
    return req.status === statusFilter;
  });

  const filteredCorrections = corrections.filter((corr) => {
    if (statusFilter === 'ALL') return true;
    return corr.status === statusFilter;
  });

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* ======================================================== */}
      {/* 1. ACADEMIC PORTFOLIO VIEW (currentTab === 'portfolio') */}
      {/* ======================================================== */}
      {currentTab === 'portfolio' && (
        <>
          {/* Top Banner & Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                  Student Academic Workspace
                </span>
                <span className="text-xs text-slate-400">•</span>
                <span className="text-xs text-slate-500 truncate max-w-[200px] sm:max-w-none">
                  {profile?.institutionName || user?.institutionName || 'Institutional Academic Workspace'}
                </span>
              </div>
              <h1 className="font-serif-academic text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
                Academic Portfolio & Records
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Authoritative institutional academic credentials and degree eligibility snapshot.
              </p>
            </div>

            <div className="flex items-center gap-2.5 self-start sm:self-auto">
              <button
                onClick={fetchData}
                className="p-2.5 rounded border border-slate-300 hover:bg-slate-100 text-slate-700 transition-colors bg-white shadow-xs cursor-pointer"
                title="Refresh portfolio records"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                onClick={handleOpenCorrectionModal}
                disabled={isCorrectionBlocked}
                title={correctionButtonTooltip}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-semibold rounded transition-colors shadow-xs ${
                  isCorrectionBlocked
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed border border-slate-300'
                    : 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 cursor-pointer'
                }`}
              >
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>Request Correction</span>
              </button>
              <button
                onClick={() => isEligibleForCert && setShowModal(true)}
                disabled={!isEligibleForCert}
                title={certButtonTooltip}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white rounded transition-colors shadow-xs ${
                  !isEligibleForCert
                    ? 'bg-slate-400 cursor-not-allowed opacity-75'
                    : 'bg-[#0B192C] hover:bg-[#1E3E62] cursor-pointer'
                }`}
              >
                <Send className="w-4 h-4" />
                <span>{certButtonLabel}</span>
              </button>
            </div>
          </div>

          {/* Revocation Warning Banner (Correction Required) */}
          {isRevokedWithoutCorrection && (
            <div className="bg-rose-50 border border-rose-300 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start sm:items-center gap-3">
                <div className="p-2 bg-rose-100 text-rose-900 rounded shrink-0">
                  <AlertCircle className="w-5 h-5 text-rose-600" />
                </div>
                <div>
                  <div className="text-xs font-bold text-rose-950 flex items-center gap-2">
                    <span>Certificate Revoked — Academic Correction Required</span>
                    <StatusBadge status="REVOKED" />
                  </div>
                  <div className="text-[11px] text-rose-800 mt-0.5">
                    Your previous degree certificate was revoked. You must submit an Academic Correction Request and have it verified by your Department and approved by the Registrar before requesting a new certificate.
                  </div>
                </div>
              </div>

              <button
                onClick={handleOpenCorrectionModal}
                disabled={isCorrectionBlocked}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 rounded shadow-xs cursor-pointer self-start sm:self-auto shrink-0 transition-colors disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Request Academic Correction</span>
              </button>
            </div>
          )}

          {/* Active Correction Status Banner */}
          {hasActiveCorrection && activeCorrection && (
            <div className="bg-amber-50 border border-amber-300 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start sm:items-center gap-3">
                <div className="p-2 bg-amber-100 text-amber-900 rounded shrink-0">
                  <Clock className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <div className="text-xs font-bold text-amber-950 flex items-center gap-2">
                    <span>Academic Correction Request In Progress</span>
                    <StatusBadge status={activeCorrection.status} />
                  </div>
                  <div className="text-[11px] text-amber-800 mt-0.5">
                    Submitted on {formatDateTime(activeCorrection.created_at)}. Degree certificate requests are locked until your Department and the Registrar complete the evaluation and approval.
                  </div>
                </div>
              </div>

              <button
                onClick={() => onSelectTab && onSelectTab('corrections')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 hover:text-amber-950 underline self-start sm:self-auto cursor-pointer"
              >
                <span>View Correction Status</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Approved Correction Notification Banner (Unlocked Eligibility) */}
          {hasApprovedCorrectionForNewCert && !hasActiveRequest && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start sm:items-center gap-3">
                <div className="p-2 bg-emerald-100 text-emerald-900 rounded shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                </div>
                <div>
                  <div className="text-xs font-bold text-emerald-950 flex items-center gap-2">
                    <span>Academic Records Corrected</span>
                    <StatusBadge status="APPROVED" />
                  </div>
                  <div className="text-[11px] text-emerald-800 mt-0.5">
                    Your academic correction has been officially approved and your institutional records are updated! You may now request a new degree certificate.
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded shadow-xs cursor-pointer self-start sm:self-auto shrink-0 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Request New Certificate</span>
              </button>
            </div>
          )}

          {/* Active Request Status Banner */}
          {hasActiveRequest && activeRequest && (
            <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 text-blue-900 rounded shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800 flex flex-wrap items-center gap-2">
                    <span>Degree Certificate Request Active</span>
                    <StatusBadge status={activeRequest.status} />
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Submitted on {new Date(activeRequest.created_at).toLocaleDateString()} • Multi-stage institutional verification in progress.
                  </div>
                </div>
              </div>

              <button
                onClick={() => onSelectTab && onSelectTab('requests')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B192C] hover:text-[#1E3E62] underline self-start sm:self-auto cursor-pointer"
              >
                <span>View Request Lifecycle</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Previous Rejection Banner (Allows Resubmission) */}
          {isLatestRejected && (
            <div className="bg-amber-50 border border-amber-300 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start sm:items-center gap-3">
                <div className="p-2 bg-amber-100 text-amber-900 rounded shrink-0">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-amber-900 flex items-center gap-2">
                    <span>Previous Request Rejected</span>
                    <StatusBadge status="REJECTED" />
                  </div>
                  <div className="text-[11px] text-amber-800 mt-0.5">
                    {latestRequest.rejection_reason ? `Feedback: "${latestRequest.rejection_reason}" — ` : ''}
                    You may submit a new degree certificate request.
                  </div>
                </div>
              </div>

              <button
                onClick={() => isEligibleForCert && setShowModal(true)}
                disabled={!isEligibleForCert}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs cursor-pointer self-start sm:self-auto shrink-0 disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Submit New Request</span>
              </button>
            </div>
          )}

          {/* Complete Official Academic Record Card */}
          {profile && (
            <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
              {/* Card Header */}
              <div className="bg-gradient-to-r from-[#0B192C] to-[#1E3E62] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-white/10 border border-white/15 rounded text-amber-300 shrink-0">
                    <GraduationCap className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase font-bold tracking-wider text-slate-300">
                      Authoritative Degree Record
                    </div>
                    <div className="font-serif-academic text-base sm:text-xl font-bold text-white truncate">
                      {profile.course}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                  <button
                    onClick={handleOpenCorrectionModal}
                    disabled={isCorrectionBlocked}
                    title={correctionButtonTooltip}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded text-xs font-semibold transition-colors ${
                      isCorrectionBlocked
                        ? 'bg-white/10 text-slate-400 cursor-not-allowed border border-white/10 opacity-60'
                        : 'bg-white/10 hover:bg-white/20 text-white border border-white/20 cursor-pointer'
                    }`}
                  >
                    <Sparkles className="w-3 h-3 text-amber-300" />
                    <span>Request Correction</span>
                  </button>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 text-xs font-semibold">
                    <Lock className="w-3 h-3 text-emerald-300" />
                    <span>Institutional Verified</span>
                  </span>
                </div>
              </div>

              {/* Complete Academic Information Grid */}
              <div className="p-5 sm:p-6 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
                  {/* Full Name */}
                  <div className="p-3.5 rounded bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                      <User className="w-3.5 h-3.5" />
                      <span>Student Full Name</span>
                    </div>
                    <div className="text-sm font-bold text-slate-900">{profile.fullName}</div>
                    <div className="text-[11px] text-slate-500">{profile.email}</div>
                  </div>

                  {/* University Roll Number */}
                  <div className="p-3.5 rounded bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                      <Hash className="w-3.5 h-3.5" />
                      <span>University Roll Number</span>
                    </div>
                    <div className="font-mono-crypto text-sm font-bold text-[#0B192C]">
                      {profile.rollNumber}
                    </div>
                    <div className="text-[11px] text-slate-500">{profile.departmentName}</div>
                  </div>

                  {/* Institution */}
                  <div className="p-3.5 rounded bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                      <Building className="w-3.5 h-3.5" />
                      <span>Conferring Institution</span>
                    </div>
                    <div className="text-sm font-bold text-slate-900">{profile.institutionName}</div>
                    <div className="text-[11px] text-slate-500">Autonomous University Registry</div>
                  </div>

                  {/* Degree Program */}
                  <div className="p-3.5 rounded bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Curriculum & Program</span>
                    </div>
                    <div className="text-sm font-bold text-slate-900">{profile.course}</div>
                    <div className="text-[11px] text-slate-500">Dept: {profile.departmentName}</div>
                  </div>

                  {/* Academic Timeline */}
                  <div className="p-3.5 rounded bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Degree Cohort Timeline</span>
                    </div>
                    <div className="text-sm font-bold text-slate-900">
                      {profile.admissionYear || 2022} – {profile.graduationYear || 2026}
                    </div>
                    <div className="text-[11px] text-slate-500">Conferral Year: {profile.graduationYear || 2026}</div>
                  </div>

                  {/* Academic Performance */}
                  <div className="p-3.5 rounded bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                      <Award className="w-3.5 h-3.5" />
                      <span>Academic Evaluation</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-extrabold text-[#0B192C]">{profile.cgpa} CGPA</span>
                      {profile.grade && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded uppercase bg-amber-100 text-amber-900 border border-amber-300">
                          {profile.grade}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">Officially Certified Performance</div>
                  </div>
                </div>

                {/* Institutional Security Notice */}
                <div className="p-3.5 bg-blue-50/60 rounded border border-blue-200 text-xs text-slate-700 flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                  <div className="text-[11px] leading-relaxed">
                    <span className="font-bold text-[#0B192C]">Authoritative Institutional Data:</span>{' '}
                    All student academic fields above are verified by {profile?.institutionName || user?.institutionName || 'the institution'} and protected from direct mutation. Certificate issuance will permanently snapshot these credentials.
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ======================================================== */}
      {/* 2. CERTIFICATE REQUESTS VIEW (currentTab === 'requests') */}
      {/* ======================================================== */}
      {currentTab === 'requests' && (
        <>
          {/* Header & Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                  Certificate Request Lifecycle
                </span>
                <span className="text-xs text-slate-400">•</span>
                <span className="text-xs text-slate-500">
                  {profile?.departmentName || 'Computer Engineering Department'}
                </span>
              </div>
              <h1 className="font-serif-academic text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
                Certificate Requests & Status
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Submit degree certificate requests and track progress through Department Verification and Registrar Approval.
              </p>
            </div>

            <div className="flex items-center gap-2.5 self-start sm:self-auto">
              <button
                onClick={fetchData}
                className="p-2.5 rounded border border-slate-300 hover:bg-slate-100 text-slate-700 transition-colors bg-white shadow-xs cursor-pointer"
                title="Refresh requests"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                onClick={handleOpenCorrectionModal}
                disabled={isCorrectionBlocked}
                title={correctionButtonTooltip}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-semibold rounded transition-colors shadow-xs ${
                  isCorrectionBlocked
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed border border-slate-300'
                    : 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 cursor-pointer'
                }`}
              >
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>Request Correction</span>
              </button>
              <button
                onClick={() => isEligibleForCert && setShowModal(true)}
                disabled={!isEligibleForCert}
                title={certButtonTooltip}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white rounded transition-colors shadow-xs ${
                  !isEligibleForCert
                    ? 'bg-slate-400 cursor-not-allowed opacity-75'
                    : 'bg-[#0B192C] hover:bg-[#1E3E62] cursor-pointer'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>{certButtonShortLabel}</span>
              </button>
            </div>
          </div>

          {/* Revocation Warning Banner (Correction Required) */}
          {isRevokedWithoutCorrection && (
            <div className="bg-rose-50 border border-rose-300 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start sm:items-center gap-3">
                <div className="p-2 bg-rose-100 text-rose-900 rounded shrink-0">
                  <AlertCircle className="w-5 h-5 text-rose-600" />
                </div>
                <div>
                  <div className="text-xs font-bold text-rose-950 flex items-center gap-2">
                    <span>Certificate Revoked — Academic Correction Required</span>
                    <StatusBadge status="REVOKED" />
                  </div>
                  <div className="text-[11px] text-rose-800 mt-0.5">
                    Your previous certificate was revoked. You must submit an Academic Correction Request and have it approved before submitting a new certificate request.
                  </div>
                </div>
              </div>

              <button
                onClick={handleOpenCorrectionModal}
                disabled={isCorrectionBlocked}
                title={correctionButtonTooltip}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded shadow-xs self-start sm:self-auto shrink-0 transition-colors ${
                  isCorrectionBlocked
                    ? 'bg-rose-300 text-rose-100 cursor-not-allowed opacity-60'
                    : 'text-white bg-rose-700 hover:bg-rose-800 cursor-pointer'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Request Academic Correction</span>
              </button>
            </div>
          )}

          {/* Active Correction Status Banner */}
          {hasActiveCorrection && activeCorrection && (
            <div className="bg-amber-50 border border-amber-300 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start sm:items-center gap-3">
                <div className="p-2 bg-amber-100 text-amber-900 rounded shrink-0">
                  <Clock className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <div className="text-xs font-bold text-amber-950 flex items-center gap-2">
                    <span>Academic Correction In Progress</span>
                    <StatusBadge status={activeCorrection.status} />
                  </div>
                  <div className="text-[11px] text-amber-800 mt-0.5">
                    Your correction request is under review. Degree certificate requests are blocked until approval.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Active Request Notice Banner */}
          {hasActiveRequest && activeRequest && (
            <div className="bg-blue-50/80 border border-blue-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 text-blue-900 rounded shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800 flex flex-wrap items-center gap-2">
                    <span>Active Certificate Request in Progress</span>
                    <StatusBadge status={activeRequest.status} />
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Your certificate request is currently undergoing institutional review. You cannot submit another request until this is resolved.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Previous Rejection Banner */}
          {isLatestRejected && (
            <div className="bg-amber-50 border border-amber-300 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start sm:items-center gap-3">
                <div className="p-2 bg-amber-100 text-amber-900 rounded shrink-0">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-amber-900 flex items-center gap-2">
                    <span>Previous Request Rejected</span>
                    <StatusBadge status="REJECTED" />
                  </div>
                  <div className="text-[11px] text-amber-800 mt-0.5">
                    {latestRequest.rejection_reason ? `Evaluation Note: "${latestRequest.rejection_reason}" — ` : ''}
                    You may submit a new degree certificate request addressing these requirements.
                  </div>
                </div>
              </div>

              <button
                onClick={() => isEligibleForCert && setShowModal(true)}
                disabled={!isEligibleForCert}
                title={certButtonTooltip}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white rounded shadow-xs self-start sm:self-auto shrink-0 ${
                  !isEligibleForCert
                    ? 'bg-slate-400 cursor-not-allowed opacity-75'
                    : 'bg-[#0B192C] hover:bg-[#1E3E62] cursor-pointer'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Submit New Request</span>
              </button>
            </div>
          )}

          {/* Responsive Status Filter Bar */}
          <div className="bg-white p-3.5 sm:p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col lg:flex-row gap-3 items-start lg:items-center justify-between">
            {/* Desktop / Tablet Filter Pills */}
            <div className="hidden sm:flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
              {[
                { id: 'ALL', label: 'All Requests' },
                { id: 'PENDING_VERIFICATION', label: 'Pending Dept' },
                { id: 'DEPARTMENT_VERIFIED', label: 'Verified' },
                { id: 'APPROVED', label: 'Approved' },
                { id: 'ISSUED', label: 'Issued' },
                { id: 'REVOKED', label: 'Revoked' },
                { id: 'REJECTED', label: 'Rejected' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-[#0B192C] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Mobile Filter Select Dropdown */}
            <div className="sm:hidden w-full">
              <label htmlFor="student-status-filter" className="sr-only">
                Filter by Status
              </label>
              <select
                id="student-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold rounded border border-slate-300 bg-slate-50 text-slate-800 focus:border-[#0B192C] outline-none"
              >
                <option value="ALL">All Requests ({requests.length})</option>
                <option value="PENDING_VERIFICATION">Pending Dept Review</option>
                <option value="DEPARTMENT_VERIFIED">Department Verified</option>
                <option value="APPROVED">Registrar Approved</option>
                <option value="ISSUED">Issued</option>
                <option value="REVOKED">Revoked</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>

            <div className="text-xs font-bold text-slate-500 self-end sm:self-auto shrink-0">
              Showing {filteredRequests.length} of {requests.length}
            </div>
          </div>

          {/* Submitted Requests List & Tracking Cards */}
          <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-6 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-serif-academic text-lg font-bold text-[#0B192C]">
                  Request History & Progress Timeline
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Multi-stage institutional approval and academic verification record.
                </p>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded bg-slate-100 text-slate-700 border border-slate-200">
                {filteredRequests.length} {filteredRequests.length === 1 ? 'Record' : 'Records'}
              </span>
            </div>

            {filteredRequests.length === 0 ? (
              <div className="p-10 sm:p-14 text-center text-slate-500">
                <FileText className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <h3 className="text-sm font-bold text-slate-700">No Matching Certificate Requests</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  {statusFilter !== 'ALL'
                    ? `No requests found with status "${statusFilter}".`
                    : 'Submit your degree certificate request to initiate official institutional verification.'}
                </p>
                {isEligibleForCert && (
                  <button
                    onClick={() => setShowModal(true)}
                    className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Request Degree Certificate
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {filteredRequests.map((req) => {
                  const certId = req.certificate_id || req.issued_certificate_id;
                  const matchingCert = certificates.find(
                    (c) => c.id === certId || c.certificate_id === certId || c.request_id === req.id
                  );
                  const isRevoked = req.status === 'REVOKED' || req.certificate_status === 'REVOKED' || matchingCert?.status === 'REVOKED';
                  const isIssued = req.status === 'ISSUED' || matchingCert?.status === 'ISSUED';
                  const blockchain = matchingCert?.blockchain;

                  return (
                    <div key={req.id} className="p-4 sm:p-6 space-y-4">
                      {/* Header Row */}
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-start sm:items-center gap-3 min-w-0">
                          <div className="p-2.5 bg-slate-100 text-[#0B192C] rounded border border-slate-200 shrink-0">
                            <Award className="w-5 h-5 text-[#0B192C]" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 text-sm truncate">
                              Bachelor of Engineering Degree Certificate
                            </div>
                            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                              <span>Submitted on {formatDateTime(req.created_at)}</span>
                              <span>•</span>
                              <span>Department: {req.department_name || profile?.departmentName}</span>
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 self-start sm:self-auto">
                          <StatusBadge status={isRevoked ? 'REVOKED' : req.status} />
                        </div>
                      </div>

                      {/* Request Statement */}
                      {req.request_reason && (
                        <div className="bg-slate-50 p-3.5 rounded border border-slate-200 text-xs text-slate-700">
                          <span className="font-bold text-slate-900">Student Statement: </span>
                          {req.request_reason}
                        </div>
                      )}

                      {/* Rejection Alert */}
                      {req.status === 'REJECTED' && req.rejection_reason && (
                        <div className="bg-rose-50 p-3.5 rounded border border-rose-200 text-xs text-rose-900 flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold">Evaluation Feedback / Rejection Note: </span>
                            {req.rejection_reason}
                          </div>
                        </div>
                      )}

                      {/* Student Request Lifecycle: Vertical Progress Timeline */}
                      <div className="pt-3 pb-1 border-t border-slate-100">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                          Request Lifecycle & Verification Pipeline
                        </div>

                        {(() => {
                          const isDeptDone = Boolean(req.verified_at || ['DEPARTMENT_VERIFIED', 'APPROVED', 'ISSUED', 'REVOKED'].includes(req.status));
                          const isDeptRejected = req.status === 'REJECTED' && !req.verified_at;
                          const isDeptActive = req.status === 'PENDING_VERIFICATION';

                          const isRegDone = Boolean(req.approved_at || ['APPROVED', 'ISSUED', 'REVOKED'].includes(req.status));
                          const isRegRejected = req.status === 'REJECTED' && Boolean(req.verified_at);
                          const isRegActive = req.status === 'DEPARTMENT_VERIFIED';

                          const isIssueDone = ['ISSUED', 'REVOKED'].includes(req.status) || matchingCert?.status === 'ISSUED' || matchingCert?.status === 'REVOKED';
                          const isIssueActive = req.status === 'APPROVED' && !isIssueDone;

                          const issueTimestamp = (req.issued_at || matchingCert?.issued_at || matchingCert?.blockchain?.confirmedAt)
                            ? formatDateTime(req.issued_at || matchingCert?.issued_at || matchingCert?.blockchain?.confirmedAt)
                            : null;

                          const steps = [
                            {
                              id: 'submitted',
                              title: '1. Request Submitted',
                              state: 'COMPLETED',
                              timestamp: req.created_at ? formatDateTime(req.created_at) : null,
                              description: 'Official degree issuance request registered in student registry portal.',
                            },
                            {
                              id: 'dept',
                              title: '2. Department Verification',
                              state: isDeptRejected ? 'REJECTED' : isDeptDone ? 'COMPLETED' : isDeptActive ? 'ACTIVE' : 'PENDING',
                              timestamp: req.verified_at ? formatDateTime(req.verified_at) : null,
                              description: isDeptRejected
                                ? (req.rejection_reason || 'Academic eligibility verification was not approved.')
                                : isDeptDone
                                ? 'Academic transcript, CGPA, and course credentials verified by Department Officer.'
                                : isDeptActive
                                ? 'Under evaluation by Department Officer for academic records check.'
                                : 'Awaiting department verification clearance.',
                            },
                            {
                              id: 'registrar',
                              title: '3. Registrar Approval',
                              state: isRegRejected ? 'REJECTED' : isRegDone ? 'COMPLETED' : isRegActive ? 'ACTIVE' : 'PENDING',
                              timestamp: req.approved_at ? formatDateTime(req.approved_at) : null,
                              description: isRegRejected
                                ? (req.rejection_reason || 'Registrar institutional review concluded.')
                                : isRegDone
                                ? 'Institutional approval granted by Registrar.'
                                : isRegActive
                                ? 'Currently in Institutional Registrar approval queue.'
                                : 'Pending department verification clearance.',
                            },
                            {
                              id: 'issuance',
                              title: '4. Blockchain Registration & Issuance',
                              state: isIssueDone ? 'COMPLETED' : isIssueActive ? 'ACTIVE' : 'PENDING',
                              timestamp: issueTimestamp,
                              description: isIssueDone
                                ? 'Official degree certificate generated with embedded QR verification code and cryptographic hash registered on the ledger.'
                                : isIssueActive
                                ? 'Approved by Registrar. Awaiting official diploma PDF generation and blockchain registration.'
                                : 'Pending institutional approval clearance.',
                            },
                          ];

                          if (isRevoked) {
                            steps.push({
                              id: 'revocation',
                              title: '5. Certificate Revocation',
                              state: 'REJECTED',
                              timestamp: (req.revoked_at || matchingCert?.revoked_at || (matchingCert?.status === 'REVOKED' ? matchingCert?.blockchain?.confirmedAt : null))
                                ? formatDateTime(req.revoked_at || matchingCert?.revoked_at || (matchingCert?.status === 'REVOKED' ? matchingCert?.blockchain?.confirmedAt : null))
                                : null,
                              description: `Certificate revoked by Registrar. Reason: "${req.revocation_reason || matchingCert?.revocation_reason || 'Administrative revocation'}". Revocation status recorded on the blockchain ledger.`,
                            });
                          }

                          return (
                            <div className="relative pl-1 sm:pl-2">
                              {steps.map((step, idx) => {
                                const isLast = idx === steps.length - 1;

                                return (
                                  <div key={step.id} className="relative flex items-start gap-3.5 pb-5 last:pb-1">
                                    {/* Vertical connecting line */}
                                    {!isLast && (
                                      <div
                                        className={`absolute left-[15px] top-8 bottom-0 w-0.5 ${
                                          step.state === 'COMPLETED' ? 'bg-emerald-400' : 'bg-slate-200'
                                        }`}
                                      />
                                    )}

                                    {/* Step Indicator Circle */}
                                    <div className="relative z-10 shrink-0">
                                      {step.state === 'COMPLETED' ? (
                                        <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center ring-4 ring-emerald-50 shadow-xs">
                                          <CheckCircle2 className="w-4 h-4" />
                                        </div>
                                      ) : step.state === 'ACTIVE' ? (
                                        <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center ring-4 ring-blue-100 shadow-xs animate-pulse">
                                          <Clock className="w-4 h-4" />
                                        </div>
                                      ) : step.state === 'REJECTED' ? (
                                        <div className="w-8 h-8 rounded-full bg-rose-600 text-white flex items-center justify-center ring-4 ring-rose-100 shadow-xs">
                                          <AlertCircle className="w-4 h-4" />
                                        </div>
                                      ) : (
                                        <div className="w-8 h-8 rounded-full bg-white border-2 border-slate-300 text-slate-400 flex items-center justify-center text-xs font-bold">
                                          <span className="w-2 h-2 rounded-full bg-slate-300" />
                                        </div>
                                      )}
                                    </div>

                                    {/* Step Details */}
                                    <div className="min-w-0 flex-1 pt-1">
                                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <span
                                            className={`text-xs sm:text-sm font-bold ${
                                              step.state === 'COMPLETED'
                                                ? 'text-slate-900'
                                                : step.state === 'ACTIVE'
                                                ? 'text-blue-900'
                                                : step.state === 'REJECTED'
                                                ? 'text-rose-900'
                                                : 'text-slate-500'
                                            }`}
                                          >
                                            {step.title}
                                          </span>

                                          {step.state === 'ACTIVE' && (
                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                                              Current Stage
                                            </span>
                                          )}
                                          {step.state === 'COMPLETED' && (
                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                              Completed
                                            </span>
                                          )}
                                          {step.state === 'REJECTED' && (
                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                              {step.id === 'revocation' ? 'Revoked' : 'Rejected'}
                                            </span>
                                          )}
                                        </div>

                                        {step.timestamp && (
                                          <span className="text-[11px] font-mono-crypto text-slate-500">
                                            {step.timestamp}
                                          </span>
                                        )}
                                      </div>

                                      <p
                                        className={`text-xs mt-1 leading-relaxed ${
                                          step.state === 'COMPLETED'
                                            ? 'text-slate-600'
                                            : step.state === 'ACTIVE'
                                            ? 'text-blue-800 font-medium'
                                            : step.state === 'REJECTED'
                                            ? 'text-rose-700'
                                            : 'text-slate-400'
                                        }`}
                                      >
                                        {step.description}
                                      </p>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>

                      {/* Generated / Issued Certificate Section */}
                      {(req.certificate_id || req.issued_certificate_id || matchingCert) && (() => {
                        if (isRevoked) {
                          return (
                            <div className="bg-rose-50/80 border border-rose-300 rounded-lg p-4 sm:p-5 space-y-3.5 shadow-xs">
                              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-rose-200">
                                <div className="flex items-center gap-3">
                                  <div className="p-2.5 bg-rose-600 text-white rounded shrink-0">
                                    <AlertCircle className="w-5 h-5" />
                                  </div>
                                  <div>
                                    <div className="text-xs sm:text-sm font-serif-academic font-bold text-rose-950 flex flex-wrap items-center gap-2">
                                      <span>CERTIFICATE REVOKED</span>
                                      <span className="font-mono-crypto px-2 py-0.5 rounded bg-rose-100 text-rose-900 text-xs font-semibold">
                                        {matchingCert?.certificate_id || certId}
                                      </span>
                                      <span className="px-2 py-0.5 rounded bg-rose-200 text-rose-950 text-[10px] font-bold uppercase tracking-wider">
                                        Revoked on Blockchain
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-rose-800 mt-0.5">
                                      This certificate was officially revoked and is no longer a valid credential. Traceability remains preserved on the ledger.
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Official Revocation Notice Box */}
                              <div className="p-3 bg-white/90 rounded border border-rose-200 text-xs space-y-1">
                                <div className="flex items-center gap-1.5 text-rose-900 font-bold uppercase text-[10px] tracking-wider">
                                  <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                                  <span>Official Revocation Reason</span>
                                </div>
                                <p className="text-rose-950 font-medium italic">
                                  "{req.revocation_reason || matchingCert?.revocation_reason || 'Administrative Revocation'}"
                                </p>
                                <div className="text-[11px] text-rose-700 font-mono-crypto pt-1">
                                  Revoked on: {formatDateTime(req.revoked_at || matchingCert?.revoked_at || blockchain?.confirmedAt)}
                                </div>
                              </div>

                              {/* Immutable On-Chain Proof Grid */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                <div className="p-2.5 bg-white rounded border border-rose-200/80 space-y-0.5">
                                  <span className="text-slate-400 text-[10px] font-bold uppercase block">Blockchain Status</span>
                                  <div className="font-bold text-rose-700 font-mono-crypto">
                                    REVOKED
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white rounded border border-rose-200/80 space-y-0.5">
                                  <span className="text-slate-400 text-[10px] font-bold uppercase block">Network & Chain ID</span>
                                  <div className="font-semibold text-slate-800">
                                    {blockchain?.network || 'Hardhat Local'}
                                    <span className="ml-1.5 font-mono text-[11px] text-slate-600 font-bold">
                                      (Chain ID: {blockchain?.chainId || 31337})
                                    </span>
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white rounded border border-rose-200/80 space-y-0.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-slate-400 text-[10px] font-bold uppercase">Transaction Hash</span>
                                    {blockchain?.transactionHash && (
                                      <button
                                        type="button"
                                        onClick={() => handleCopy(blockchain.transactionHash, 'stuTxHash')}
                                        className="text-slate-400 hover:text-slate-700 transition-colors p-0.5 cursor-pointer"
                                        title="Copy Transaction Hash"
                                      >
                                        {copiedKey === 'stuTxHash' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                      </button>
                                    )}
                                  </div>
                                  <div className="font-mono-crypto text-[11px] text-slate-800 font-medium truncate" title={blockchain?.transactionHash}>
                                    {blockchain?.transactionHash || '—'}
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white rounded border border-rose-200/80 space-y-0.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-slate-400 text-[10px] font-bold uppercase">Issuer Authority Wallet</span>
                                    {blockchain?.walletAddress && (
                                      <button
                                        type="button"
                                        onClick={() => handleCopy(blockchain.walletAddress, 'stuWallet')}
                                        className="text-slate-400 hover:text-slate-700 transition-colors p-0.5 cursor-pointer"
                                        title="Copy Issuer Wallet Address"
                                      >
                                        {copiedKey === 'stuWallet' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                      </button>
                                    )}
                                  </div>
                                  <div className="font-mono-crypto text-[11px] text-slate-800 font-medium truncate" title={blockchain?.walletAddress}>
                                    {blockchain?.walletAddress || '—'}
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white rounded border border-rose-200/80 space-y-0.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-slate-400 text-[10px] font-bold uppercase">Certificate Hash (SHA-256)</span>
                                    {matchingCert?.certificate_hash && (
                                      <button
                                        type="button"
                                        onClick={() => handleCopy(matchingCert.certificate_hash, 'stuCertHash')}
                                        className="text-slate-400 hover:text-slate-700 transition-colors p-0.5 cursor-pointer"
                                        title="Copy SHA-256 Hash"
                                      >
                                        {copiedKey === 'stuCertHash' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                      </button>
                                    )}
                                  </div>
                                  <div className="font-mono-crypto text-[11px] text-slate-800 font-medium truncate" title={matchingCert?.certificate_hash}>
                                    {matchingCert?.certificate_hash || '—'}
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white rounded border border-rose-200/80 space-y-0.5">
                                  <span className="text-slate-400 text-[10px] font-bold uppercase block">Revocation Timestamp</span>
                                  <div className="text-[11px] text-rose-900 font-semibold font-mono-crypto">
                                    {formatDateTime(req.revoked_at || matchingCert?.revoked_at || blockchain?.confirmedAt)}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        }

                        if (isIssued && blockchain) {
                          return (
                            <div className="bg-emerald-50/70 border border-emerald-300 rounded-lg p-4 sm:p-5 space-y-3.5 shadow-xs">
                              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-emerald-200/70">
                                <div className="flex items-center gap-3">
                                  <div className="p-2.5 bg-emerald-600 text-white rounded shrink-0">
                                    <Award className="w-5 h-5" />
                                  </div>
                                  <div>
                                    <div className="text-xs sm:text-sm font-serif-academic font-bold text-emerald-950 flex flex-wrap items-center gap-2">
                                      <span>Blockchain Verified Degree Credential</span>
                                      <span className="font-mono-crypto px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-xs font-semibold">
                                        {matchingCert?.certificate_id || certId}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-emerald-800 mt-0.5">
                                      Officially conferred degree registered with cryptographic SHA-256 hash on CertiChain smart contract.
                                    </div>
                                  </div>
                                </div>

                                <button
                                  onClick={() => handleDownloadCertificate(matchingCert?.certificate_id || certId)}
                                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs transition-colors cursor-pointer self-start sm:self-auto shrink-0"
                                >
                                  <Download className="w-4 h-4" />
                                  <span>Download Official Degree PDF</span>
                                </button>
                              </div>

                              {/* Immutable On-Chain Proof Grid */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                <div className="p-2.5 bg-white rounded border border-emerald-200/80 space-y-0.5">
                                  <span className="text-slate-400 text-[10px] font-bold uppercase block">Network & Chain ID</span>
                                  <div className="font-semibold text-slate-800">
                                    {blockchain.network || 'Hardhat Local'}
                                    <span className="ml-1.5 font-mono text-[11px] text-emerald-700 font-bold">
                                      (Chain ID: {blockchain.chainId || 31337})
                                    </span>
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white rounded border border-emerald-200/80 space-y-0.5">
                                  <span className="text-slate-400 text-[10px] font-bold uppercase block">Block & Confirmations</span>
                                  <div className="font-semibold text-slate-800">
                                    Block <span className="font-mono-crypto font-bold text-slate-900">#{blockchain.blockNumber ?? '—'}</span>
                                    <span className="ml-1.5 text-[11px] text-emerald-700 font-semibold">
                                      ({blockchain.confirmations || 1} {blockchain.confirmations === 1 ? 'confirmation' : 'confirmations'})
                                    </span>
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white rounded border border-emerald-200/80 space-y-0.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-slate-400 text-[10px] font-bold uppercase">Transaction Hash</span>
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(blockchain.transactionHash, 'stuTxHash')}
                                      className="text-slate-400 hover:text-slate-700 transition-colors p-0.5 cursor-pointer"
                                      title="Copy Transaction Hash"
                                    >
                                      {copiedKey === 'stuTxHash' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                  <div className="font-mono-crypto text-[11px] text-slate-800 font-medium truncate" title={blockchain.transactionHash}>
                                    {blockchain.transactionHash}
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white rounded border border-emerald-200/80 space-y-0.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-slate-400 text-[10px] font-bold uppercase">Issuer Authority Wallet</span>
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(blockchain.walletAddress, 'stuWallet')}
                                      className="text-slate-400 hover:text-slate-700 transition-colors p-0.5 cursor-pointer"
                                      title="Copy Issuer Wallet Address"
                                    >
                                      {copiedKey === 'stuWallet' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                  <div className="font-mono-crypto text-[11px] text-slate-800 font-medium truncate" title={blockchain.walletAddress}>
                                    {blockchain.walletAddress}
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white rounded border border-emerald-200/80 space-y-0.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-slate-400 text-[10px] font-bold uppercase">Certificate Hash (SHA-256)</span>
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(matchingCert?.certificate_hash, 'stuCertHash')}
                                      className="text-slate-400 hover:text-slate-700 transition-colors p-0.5 cursor-pointer"
                                      title="Copy SHA-256 Hash"
                                    >
                                      {copiedKey === 'stuCertHash' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                  <div className="font-mono-crypto text-[11px] text-slate-800 font-medium truncate" title={matchingCert?.certificate_hash}>
                                    {matchingCert?.certificate_hash || '—'}
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white rounded border border-emerald-200/80 space-y-0.5">
                                  <span className="text-slate-400 text-[10px] font-bold uppercase block">Issue & Ledger Timestamp</span>
                                  <div className="text-[11px] text-slate-700 font-semibold font-mono-crypto">
                                    {formatDateTime(blockchain.confirmedAt || matchingCert?.issued_at)}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div className="p-4 bg-amber-50/80 border border-amber-300 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                            <div className="flex items-center gap-3">
                              <div className="p-2.5 bg-amber-600 text-white rounded shrink-0">
                                <Clock className="w-5 h-5" />
                              </div>
                              <div>
                                <div className="text-xs font-bold text-amber-950 flex items-center gap-2">
                                  <span>Blockchain Registration Pending</span>
                                  <span className="font-mono-crypto px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[11px]">
                                    {matchingCert?.certificate_id || certId}
                                  </span>
                                </div>
                                <div className="text-[11px] text-amber-800 mt-0.5">
                                  Standardized diploma PDF generated. Official download will become available once blockchain registration is confirmed on the ledger by the Registrar.
                                </div>
                              </div>
                            </div>

                            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-100/90 border border-amber-300 rounded self-start sm:self-auto shrink-0">
                              <Clock className="w-3.5 h-3.5" />
                              <span>Pending On-Chain Registration</span>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </>
      )}

      {/* ======================================================== */}
      {/* 3. ACADEMIC CORRECTIONS VIEW (currentTab === 'corrections') */}
      {/* ======================================================== */}
      {currentTab === 'corrections' && (
        <>
          {/* Header & Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                  Academic Governance
                </span>
                <span className="text-xs text-slate-400">•</span>
                <span className="text-xs text-slate-500">
                  {profile?.departmentName || 'Computer Engineering Department'}
                </span>
              </div>
              <h1 className="font-serif-academic text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
                Academic Correction Requests
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Submit academic profile modification requests and track Department verification and Registrar approval.
              </p>
            </div>

            <div className="flex items-center gap-2.5 self-start sm:self-auto">
              <button
                onClick={fetchData}
                className="p-2.5 rounded border border-slate-300 hover:bg-slate-100 text-slate-700 transition-colors bg-white shadow-xs cursor-pointer"
                title="Refresh corrections"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                onClick={handleOpenCorrectionModal}
                disabled={isCorrectionBlocked}
                title={correctionButtonTooltip}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-semibold rounded transition-colors shadow-xs ${
                  isCorrectionBlocked
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed border border-slate-300'
                    : 'bg-[#0B192C] text-white hover:bg-[#1E3E62] cursor-pointer'
                }`}
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>
                  {hasActiveCorrection
                    ? 'Correction In Progress'
                    : hasActiveRequest
                    ? 'Certificate In Progress'
                    : 'New Correction Request'}
                </span>
              </button>
            </div>
          </div>

          {/* Active Correction Status Banner */}
          {hasActiveCorrection && activeCorrection && (
            <div className="bg-amber-50 border border-amber-300 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start sm:items-center gap-3">
                <div className="p-2 bg-amber-100 text-amber-900 rounded shrink-0">
                  <Clock className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <div className="text-xs font-bold text-amber-950 flex items-center gap-2">
                    <span>Academic Correction Request In Progress</span>
                    <StatusBadge status={activeCorrection.status} />
                  </div>
                  <div className="text-[11px] text-amber-800 mt-0.5">
                    Submitted on {formatDateTime(activeCorrection.created_at)}. Your request is undergoing institutional review.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Revocation Warning Banner (Correction Required) */}
          {isRevokedWithoutCorrection && (
            <div className="bg-rose-50 border border-rose-300 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start sm:items-center gap-3">
                <div className="p-2 bg-rose-100 text-rose-900 rounded shrink-0">
                  <AlertCircle className="w-5 h-5 text-rose-600" />
                </div>
                <div>
                  <div className="text-xs font-bold text-rose-950 flex items-center gap-2">
                    <span>Certificate Revoked — Academic Correction Required</span>
                    <StatusBadge status="REVOKED" />
                  </div>
                  <div className="text-[11px] text-rose-800 mt-0.5">
                    Your previous certificate was revoked. Submit an Academic Correction Request and obtain approvals before requesting a new certificate.
                  </div>
                </div>
              </div>

              <button
                onClick={handleOpenCorrectionModal}
                disabled={isCorrectionBlocked}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 rounded shadow-xs cursor-pointer self-start sm:self-auto shrink-0 transition-colors disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Submit Correction</span>
              </button>
            </div>
          )}

          {/* Active Request Notice Banner */}
          {hasActiveRequest && activeRequest && (
            <div className="bg-blue-50/80 border border-blue-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 text-blue-900 rounded shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800 flex flex-wrap items-center gap-2">
                    <span>Active Degree Certificate Request in Progress</span>
                    <StatusBadge status={activeRequest.status} />
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    You have an active certificate request undergoing institutional review. Academic correction requests are locked until that request is resolved.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Responsive Status Filter Bar */}
          <div className="bg-white p-3.5 sm:p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col lg:flex-row gap-3 items-start lg:items-center justify-between">
            {/* Desktop / Tablet Filter Pills */}
            <div className="hidden sm:flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
              {[
                { id: 'ALL', label: 'All Corrections' },
                { id: 'PENDING_VERIFICATION', label: 'Pending Verification' },
                { id: 'DEPARTMENT_VERIFIED', label: 'Department Verified' },
                { id: 'APPROVED', label: 'Approved' },
                { id: 'REJECTED', label: 'Rejected' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-[#0B192C] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Mobile Filter Select Dropdown */}
            <div className="sm:hidden w-full">
              <label htmlFor="student-corr-status-filter" className="sr-only">
                Filter by Status
              </label>
              <select
                id="student-corr-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold rounded border border-slate-300 bg-slate-50 text-slate-800 focus:border-[#0B192C] outline-none"
              >
                <option value="ALL">All Corrections ({corrections.length})</option>
                <option value="PENDING_VERIFICATION">Pending Verification</option>
                <option value="DEPARTMENT_VERIFIED">Department Verified</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>

            <div className="text-xs font-bold text-slate-500 self-end sm:self-auto shrink-0">
              Showing {filteredCorrections.length} of {corrections.length}
            </div>
          </div>

          {/* Academic Corrections List & Tracking Cards */}
          <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-600" />
                  <h2 className="font-serif-academic text-lg font-bold text-[#0B192C]">
                    Academic Correction Requests
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Official history of academic profile modifications, department verifications, and registrar approvals.
                </p>
              </div>

              <span className="text-xs font-bold px-2.5 py-1 rounded bg-slate-100 text-slate-700 border border-slate-200 self-start sm:self-auto">
                {filteredCorrections.length} {filteredCorrections.length === 1 ? 'Record' : 'Records'}
              </span>
            </div>

            {filteredCorrections.length === 0 ? (
              <div className="p-8 text-center text-slate-500">
                <ShieldCheck className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                <h3 className="text-sm font-bold text-slate-700">No Academic Corrections Found</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  {statusFilter !== 'ALL'
                    ? `No correction requests matching status "${statusFilter}".`
                    : 'Your academic record has not had any correction requests. If your credentials need updating or your certificate was revoked, submit a correction request above.'}
                </p>
                {!isCorrectionBlocked && (
                  <button
                    onClick={handleOpenCorrectionModal}
                    className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Request Academic Correction</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {filteredCorrections.map((corr) => (
                  <div key={corr.id} className="p-4 sm:p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <div className="p-2.5 bg-amber-50 text-amber-800 rounded border border-amber-200 shrink-0">
                          <Sparkles className="w-5 h-5 text-amber-700" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 text-sm flex items-center gap-2 flex-wrap">
                            <span>Correction #{corr.id}</span>
                            <span className="text-xs text-slate-400 font-normal">•</span>
                            <span className="text-xs text-slate-600 font-medium">Submitted {formatDateTime(corr.created_at)}</span>
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Reason: <span className="text-slate-700 italic font-medium">{corr.correction_reason}</span>
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 self-start sm:self-auto">
                        <StatusBadge status={corr.status} />
                      </div>
                    </div>

                    {/* Proposed vs Previous Values Grid */}
                    {(() => {
                      const gradYear = corr.proposed_graduation_year || profile?.graduationYear || 2026;
                      const admYear = gradYear - 4;
                      const derivedTimeline = `${admYear} – ${gradYear}`;

                      return (
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs bg-slate-50 p-3 rounded border border-slate-200">
                            <div>
                              <span className="text-[10px] text-slate-400 font-bold uppercase block">Full Name</span>
                              <span className="font-bold text-slate-800 truncate block">{corr.proposed_full_name || profile?.fullName}</span>
                              {corr.proposed_full_name && corr.proposed_full_name !== profile?.fullName && (
                                <span className="text-[10px] text-slate-400 block line-through truncate">{profile?.fullName}</span>
                              )}
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 font-bold uppercase block">Roll No</span>
                              <span className="font-mono text-slate-800 font-bold block">{corr.proposed_roll_number || profile?.rollNumber}</span>
                              {corr.proposed_roll_number && corr.proposed_roll_number !== profile?.rollNumber && (
                                <span className="text-[10px] text-slate-400 font-mono block line-through truncate">{profile?.rollNumber}</span>
                              )}
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 font-bold uppercase block">Course</span>
                              <span className="text-slate-800 font-medium truncate block">{corr.proposed_course || profile?.course}</span>
                              {corr.proposed_course && corr.proposed_course !== profile?.course && (
                                <span className="text-[10px] text-slate-400 block line-through truncate">{profile?.course}</span>
                              )}
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 font-bold uppercase block">Grad Year</span>
                              <span className="text-slate-800 font-bold block">{gradYear}</span>
                              {corr.proposed_graduation_year && corr.proposed_graduation_year !== profile?.graduationYear && (
                                <span className="text-[10px] text-slate-400 block line-through">{profile?.graduationYear}</span>
                              )}
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 font-bold uppercase block">CGPA</span>
                              <span className="text-slate-800 font-extrabold block">{corr.proposed_cgpa !== null && corr.proposed_cgpa !== undefined ? corr.proposed_cgpa : profile?.cgpa}</span>
                              {corr.proposed_cgpa !== null && corr.proposed_cgpa !== undefined && parseFloat(corr.proposed_cgpa) !== parseFloat(profile?.cgpa) && (
                                <span className="text-[10px] text-slate-400 block line-through">{profile?.cgpa}</span>
                              )}
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 font-bold uppercase block">Grade</span>
                              <span className="text-slate-800 font-semibold block">{corr.proposed_grade || profile?.grade || '—'}</span>
                              {corr.proposed_grade && corr.proposed_grade !== profile?.grade && (
                                <span className="text-[10px] text-slate-400 block line-through truncate">{profile?.grade}</span>
                              )}
                            </div>
                          </div>

                          {/* Authoritative Derived Timeline & Notice */}
                          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-blue-50/70 rounded border border-blue-200 text-xs">
                            <div className="flex items-center gap-1.5 text-blue-950 font-semibold">
                              <Calendar className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                              <span>Derived Academic Timeline: <strong className="font-bold">{derivedTimeline}</strong> (4-Year Bachelor of Engineering)</span>
                            </div>
                            {corr.status === 'APPROVED' && (
                              <div className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>These corrected academic records will be used for the next certificate issuance.</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Verification Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2">
                      <div className="p-3 bg-slate-50 rounded border border-slate-200">
                        <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">
                          1. Department Officer Verification
                        </div>
                        {corr.verified_at ? (
                          <div className="flex items-center gap-1.5 text-emerald-800 font-medium">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>Verified on {formatDateTime(corr.verified_at)}</span>
                          </div>
                        ) : corr.status === 'REJECTED' && !corr.verified_at ? (
                          <div className="flex items-center gap-1.5 text-rose-800 font-medium">
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                            <span>Rejected by Department Officer</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-slate-500">
                            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>Awaiting Department Verification</span>
                          </div>
                        )}
                      </div>

                      <div className="p-3 bg-slate-50 rounded border border-slate-200">
                        <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">
                          2. Registrar Record Update & Approval
                        </div>
                        {corr.approved_at ? (
                          <div className="flex items-center gap-1.5 text-emerald-800 font-medium">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>Approved & Updated on {formatDateTime(corr.approved_at)}</span>
                          </div>
                        ) : corr.status === 'REJECTED' && corr.verified_at ? (
                          <div className="flex items-center gap-1.5 text-rose-800 font-medium">
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                            <span>Rejected by Registrar</span>
                          </div>
                        ) : corr.status === 'DEPARTMENT_VERIFIED' ? (
                          <div className="flex items-center gap-1.5 text-amber-800 font-medium">
                            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>Pending Final Registrar Review & Database Update</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-slate-400">
                            <Clock className="w-4 h-4 shrink-0" />
                            <span>Awaiting Stage 1 Verification</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {corr.rejection_reason && (
                      <div className="bg-rose-50 p-3 rounded border border-rose-200 text-xs text-rose-900 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">Rejection Feedback: </span>
                          {corr.rejection_reason}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* New Certificate Request Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-300 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-[#0B192C]" />
                <h3 className="font-serif-academic text-lg font-bold text-[#0B192C]">
                  Request Degree Certificate
                </h3>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateRequest} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Degree Program
                </label>
                <input
                  type="text"
                  readOnly
                  value={profile?.course || 'Bachelor of Engineering in Computer Engineering'}
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded font-semibold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Academic Department
                </label>
                <input
                  type="text"
                  readOnly
                  value={profile?.departmentName || 'Computer Engineering'}
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded text-slate-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Statement / Purpose of Request <span className="text-slate-400 normal-case">(Optional)</span>
                </label>
                <textarea
                  rows={3}
                  value={requestReason}
                  onChange={(e) => setRequestReason(e.target.value)}
                  placeholder="e.g. Completed all coursework, final semester examinations, and capstone project."
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] focus:ring-1 focus:ring-[#0B192C] outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded border border-slate-300 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded flex items-center gap-1.5 shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Submitting...' : 'Submit Request'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Step 4: Academic Correction Modal */}
      {showCorrectionModal && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-300 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-600" />
                <div>
                  <h3 className="font-serif-academic text-lg font-bold text-[#0B192C]">
                    Submit Academic Correction Request
                  </h3>
                  <p className="text-xs text-slate-500">
                    Propose corrections to your official institutional academic record.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCorrectionModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitCorrection} className="space-y-4">
              <div className="p-3 bg-amber-50 rounded border border-amber-200 text-xs text-amber-900">
                <span className="font-bold">Multi-Stage Governance Notice:</span> Proposed modifications are submitted to your Department Officer for evidence verification, followed by Registrar authoritative review before records are updated.
              </div>

              {/* Side-by-side or clear fields comparison */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Full Name */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-semibold text-slate-700 uppercase tracking-wider text-[11px]">
                      Full Name *
                    </label>
                    <span className="text-slate-400 text-[10px]">Current: {profile?.fullName}</span>
                  </div>
                  <input
                    type="text"
                    required
                    value={correctionForm.proposedFullName}
                    onChange={(e) => setCorrectionForm({ ...correctionForm, proposedFullName: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] focus:ring-1 focus:ring-[#0B192C] outline-none"
                    placeholder="Enter correct full name"
                  />
                </div>

                {/* Roll Number */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-semibold text-slate-700 uppercase tracking-wider text-[11px]">
                      Roll Number *
                    </label>
                    <span className="text-slate-400 text-[10px]">Current: {profile?.rollNumber}</span>
                  </div>
                  <input
                    type="text"
                    required
                    value={correctionForm.proposedRollNumber}
                    onChange={(e) => setCorrectionForm({ ...correctionForm, proposedRollNumber: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs font-mono rounded border border-slate-300 focus:border-[#0B192C] focus:ring-1 focus:ring-[#0B192C] outline-none"
                    placeholder="Enter correct roll number"
                  />
                </div>

                {/* Degree Course */}
                <div className="space-y-1 sm:col-span-2">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-semibold text-slate-700 uppercase tracking-wider text-[11px]">
                      Degree / Program *
                    </label>
                    <span className="text-slate-400 text-[10px]">Current: {profile?.course}</span>
                  </div>
                  <input
                    type="text"
                    required
                    value={correctionForm.proposedCourse}
                    onChange={(e) => setCorrectionForm({ ...correctionForm, proposedCourse: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] focus:ring-1 focus:ring-[#0B192C] outline-none"
                    placeholder="Enter correct degree program name"
                  />
                </div>

                {/* Graduation Year */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-semibold text-slate-700 uppercase tracking-wider text-[11px]">
                      Graduation Year *
                    </label>
                    <span className="text-slate-400 text-[10px]">Current: {profile?.graduationYear}</span>
                  </div>
                  <input
                    type="number"
                    required
                    min={2000}
                    max={2100}
                    value={correctionForm.proposedGraduationYear}
                    onChange={(e) => setCorrectionForm({ ...correctionForm, proposedGraduationYear: parseInt(e.target.value, 10) || '' })}
                    className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] focus:ring-1 focus:ring-[#0B192C] outline-none"
                  />
                </div>

                {/* CGPA */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-semibold text-slate-700 uppercase tracking-wider text-[11px]">
                      CGPA * (0.00 - 10.00)
                    </label>
                    <span className="text-slate-400 text-[10px]">Current: {profile?.cgpa}</span>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    required
                    value={correctionForm.proposedCgpa}
                    onChange={(e) => setCorrectionForm({ ...correctionForm, proposedCgpa: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] focus:ring-1 focus:ring-[#0B192C] outline-none"
                    placeholder="e.g. 8.75"
                  />
                </div>

                {/* Grade */}
                <div className="space-y-1 sm:col-span-2">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-semibold text-slate-700 uppercase tracking-wider text-[11px]">
                      Academic Grade / Classification
                    </label>
                    <span className="text-slate-400 text-[10px]">Current: {profile?.grade || '—'}</span>
                  </div>
                  <input
                    type="text"
                    value={correctionForm.proposedGrade}
                    onChange={(e) => setCorrectionForm({ ...correctionForm, proposedGrade: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] focus:ring-1 focus:ring-[#0B192C] outline-none"
                    placeholder="e.g. First Class with Distinction"
                  />
                </div>

                {/* Reason for Correction */}
                <div className="space-y-1 sm:col-span-2">
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider text-[11px]">
                    Reason & Justification for Correction *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={correctionForm.correctionReason}
                    onChange={(e) => setCorrectionForm({ ...correctionForm, correctionReason: e.target.value })}
                    placeholder="Detailed explanation of the correction (e.g. Typographical error in name spelling, revaluation CGPA revision, certificate revocation remedy)."
                    className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] focus:ring-1 focus:ring-[#0B192C] outline-none"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCorrectionModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded border border-slate-300 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCorrection}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded flex items-center gap-1.5 shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{submittingCorrection ? 'Submitting...' : 'Submit Academic Correction'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
