import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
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
  const [profile, setProfile] = useState(null);
  const [requests, setRequests] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [submitting, setSubmitting] = useState(false);
  const [requestReason, setRequestReason] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);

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
      const [profileRes, requestsRes, certsRes] = await Promise.all([
        api.getStudentProfile().catch(() => null),
        api.listCertificateRequests().catch(() => ({ requests: [] })),
        api.getMyCertificates().catch(() => ({ certificates: [] })),
      ]);

      if (profileRes?.profile) {
        setProfile(profileRes.profile);
      }
      setRequests(requestsRes?.requests || []);
      setCertificates(certsRes?.certificates || (Array.isArray(certsRes) ? certsRes : []));
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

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

  const activeRequest = requests.find((r) =>
    ['PENDING_VERIFICATION', 'DEPARTMENT_VERIFIED', 'PENDING_APPROVAL', 'APPROVED', 'ISSUING', 'ISSUED'].includes(r.status)
  );
  const hasActiveRequest = Boolean(activeRequest);
  const latestRequest = requests.length > 0 ? requests[0] : null;
  const isLatestRejected = latestRequest?.status === 'REJECTED' && !hasActiveRequest;

  const filteredRequests = requests.filter((req) => {
    if (statusFilter === 'ALL') return true;
    return req.status === statusFilter;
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
                  {profile?.institutionName || 'National Institute of Technology'}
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
                onClick={() => !hasActiveRequest && setShowModal(true)}
                disabled={hasActiveRequest}
                title={hasActiveRequest ? 'You already have an active certificate request in progress' : 'Submit a new certificate request'}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white rounded transition-colors shadow-xs ${
                  hasActiveRequest
                    ? 'bg-slate-400 cursor-not-allowed opacity-75'
                    : 'bg-[#0B192C] hover:bg-[#1E3E62] cursor-pointer'
                }`}
              >
                <Send className="w-4 h-4" />
                <span>{hasActiveRequest ? 'Request In Progress' : 'Request Certificate'}</span>
              </button>
            </div>
          </div>

          {feedback && (
            <div
              className={`p-4 rounded border text-xs flex items-start gap-2.5 shadow-xs ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{feedback.message}</span>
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
                onClick={() => setShowModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs cursor-pointer self-start sm:self-auto shrink-0"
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
                    All student academic fields above are verified by the National Institute of Technology and protected from direct mutation. Certificate issuance will permanently snapshot these credentials.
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
                onClick={() => !hasActiveRequest && setShowModal(true)}
                disabled={hasActiveRequest}
                title={hasActiveRequest ? 'An active certificate request is currently in progress' : 'Submit a new certificate request'}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white rounded transition-colors shadow-xs ${
                  hasActiveRequest
                    ? 'bg-slate-400 cursor-not-allowed opacity-75'
                    : 'bg-[#0B192C] hover:bg-[#1E3E62] cursor-pointer'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>{hasActiveRequest ? 'Request In Progress' : 'New Request'}</span>
              </button>
            </div>
          </div>

          {feedback && (
            <div
              className={`p-4 rounded border text-xs flex items-start gap-2.5 shadow-xs ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{feedback.message}</span>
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
                onClick={() => setShowModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs cursor-pointer self-start sm:self-auto shrink-0"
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
                {!hasActiveRequest && (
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

      {/* New Request Modal */}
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
    </div>
  );
};
