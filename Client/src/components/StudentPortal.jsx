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
  Blocks,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
  XCircle,
  Eye,
} from 'lucide-react';

export const StudentPortal = ({ user, currentTab = 'portfolio', onSelectTab }) => {
  const [profile, setProfile] = useState(null);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [requestReason, setRequestReason] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [feedback, setFeedback] = useState(null);

  // Filter, Search, Pagination State for Request History
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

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
      const [profileRes, requestsRes] = await Promise.all([
        api.getStudentProfile().catch(() => null),
        api.listCertificateRequests().catch(() => ({ requests: [] })),
      ]);

      if (profileRes?.profile) {
        setProfile(profileRes.profile);
      }
      setRequests(requestsRes?.requests || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Reset pagination when filter or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, searchQuery]);

  // Active (non-rejected) request check
  const activeRequest = requests.find((r) => r.status !== 'REJECTED');
  const latestRequest = requests.length > 0 ? requests[0] : null;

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
        message: 'Certificate request submitted successfully! Your academic department will evaluate your degree eligibility.',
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

  // Filtered requests calculation
  const filteredRequests = requests.filter((req) => {
    const matchesStatus = statusFilter === 'ALL' || req.status === statusFilter;
    const reqIdStr = req.id ? req.id.toLowerCase() : '';
    const certIdStr = (req.issued_certificate_id || req.certificate_id || '').toLowerCase();
    const courseStr = (req.course || profile?.course || '').toLowerCase();
    const reasonStr = (req.request_reason || '').toLowerCase();
    const query = searchQuery.toLowerCase().trim();

    const matchesSearch =
      !query ||
      reqIdStr.includes(query) ||
      certIdStr.includes(query) ||
      courseStr.includes(query) ||
      reasonStr.includes(query);

    return matchesStatus && matchesSearch;
  });

  // Pagination calculation
  const totalPages = Math.ceil(filteredRequests.length / pageSize) || 1;
  const paginatedRequests = filteredRequests.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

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
                onClick={() => setShowModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded transition-colors shadow-xs cursor-pointer"
              >
                {activeRequest ? (
                  <>
                    <Eye className="w-4 h-4" />
                    <span>View Request Status</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Request Certificate</span>
                  </>
                )}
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

          {/* Active Request Status / Issued Certificate Banner */}
          {activeRequest && (
            activeRequest.status === 'ISSUED' ? (
              <div className="bg-gradient-to-r from-purple-900 to-[#1E3E62] text-white rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md border border-purple-800">
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className="p-3 bg-white/10 rounded-lg text-purple-200 shrink-0 border border-white/10">
                    <Award className="w-7 h-7 text-amber-300" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-serif-academic text-base sm:text-lg font-bold">
                        Official Degree Certificate Issued
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Blockchain Confirmed
                      </span>
                    </div>
                    <div className="text-xs text-purple-200 mt-1 flex items-center gap-2 flex-wrap">
                      <span>ID: <strong className="font-mono-crypto text-white">{activeRequest.issued_certificate_id || activeRequest.certificate_id}</strong></span>
                      <span>•</span>
                      <span>Issued: {new Date(activeRequest.certificate_issued_at || activeRequest.updated_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 self-start md:self-auto shrink-0">
                  <button
                    onClick={() => handleDownloadCertificate(activeRequest.issued_certificate_id || activeRequest.certificate_id || activeRequest.id)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-purple-950 bg-amber-400 hover:bg-amber-300 rounded shadow-sm transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Certificate (PDF)</span>
                  </button>
                  <button
                    onClick={() => {
                      setSelectedRequest(activeRequest);
                      if (onSelectTab) onSelectTab('requests');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 rounded border border-white/20 transition-colors cursor-pointer"
                  >
                    <span>View Proof</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-300 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 text-blue-900 rounded shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-800 flex items-center gap-2">
                      <span>Degree Certificate Request Active</span>
                      <StatusBadge status={activeRequest.status} />
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Submitted on {new Date(activeRequest.created_at).toLocaleDateString()} • In institutional verification pipeline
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
            )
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
                onClick={() => setShowModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded transition-colors shadow-xs cursor-pointer"
              >
                {activeRequest ? (
                  <>
                    <Eye className="w-4 h-4" />
                    <span>View Active Request</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>New Request</span>
                  </>
                )}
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

          {/* Filter Bar & Search Container */}
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
            <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
              {[
                { id: 'ALL', label: `All (${requests.length})` },
                {
                  id: 'PENDING_VERIFICATION',
                  label: `Pending Dept (${requests.filter((r) => r.status === 'PENDING_VERIFICATION').length})`,
                },
                {
                  id: 'DEPARTMENT_VERIFIED',
                  label: `Dept Verified (${requests.filter((r) => r.status === 'DEPARTMENT_VERIFIED').length})`,
                },
                {
                  id: 'APPROVED',
                  label: `Approved (${requests.filter((r) => r.status === 'APPROVED').length})`,
                },
                {
                  id: 'ISSUED',
                  label: `Issued on Blockchain (${requests.filter((r) => r.status === 'ISSUED').length})`,
                },
                {
                  id: 'REJECTED',
                  label: `Rejected (${requests.filter((r) => r.status === 'REJECTED').length})`,
                },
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

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search request ID, program, reason..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
              />
            </div>
          </div>

          {/* Compact Requests Table Container */}
          <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-serif-academic text-lg font-bold text-[#0B192C]">
                  Request History
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Multi-stage institutional approval and blockchain degree issuance log.
                </p>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded bg-slate-100 text-slate-700 border border-slate-200">
                {filteredRequests.length} {filteredRequests.length === 1 ? 'Record' : 'Records'}
              </span>
            </div>

            {requests.length === 0 ? (
              <div className="p-10 sm:p-14 text-center text-slate-500">
                <FileText className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <h3 className="text-sm font-bold text-slate-700">You have not submitted a degree certificate request yet.</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Submit your official degree certificate request to initiate department academic evaluation.
                </p>
                <button
                  onClick={() => setShowModal(true)}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Request Degree Certificate</span>
                </button>
              </div>
            ) : filteredRequests.length === 0 ? (
              <div className="p-10 sm:p-12 text-center text-slate-500">
                <Search className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                <h3 className="text-sm font-bold text-slate-700">
                  {searchQuery ? 'No requests match your search.' : 'No requests match the selected filter.'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Try adjusting your search terms or filter selection.
                </p>
                <button
                  onClick={() => {
                    setStatusFilter('ALL');
                    setSearchQuery('');
                  }}
                  className="mt-3 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded border border-slate-300 cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                    <tr>
                      <th className="p-4">Request ID</th>
                      <th className="p-4">Submitted On</th>
                      <th className="p-4">Academic Program</th>
                      <th className="p-4">Current Status</th>
                      <th className="p-4">Last Updated</th>
                      <th className="p-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {paginatedRequests.map((req) => {
                      const lastUpdatedDate =
                        req.certificate_issued_at ||
                        req.approved_at ||
                        req.verified_at ||
                        req.updated_at ||
                        req.created_at;

                      return (
                        <tr key={req.id} className="hover:bg-slate-50/75 transition-colors">
                          <td className="p-4">
                            <div className="font-mono-crypto font-bold text-[#0B192C]">
                              {req.issued_certificate_id || req.id.slice(0, 8)}...
                            </div>
                            {req.issued_certificate_id && (
                              <div className="text-[10px] text-purple-700 font-medium mt-0.5">
                                Cert ID: {req.issued_certificate_id}
                              </div>
                            )}
                          </td>

                          <td className="p-4 text-slate-600">
                            <div>{new Date(req.created_at).toLocaleDateString()}</div>
                            <div className="text-[11px] text-slate-400">
                              {new Date(req.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </td>

                          <td className="p-4">
                            <div className="font-semibold text-slate-800">
                              {req.course || profile?.course || 'Bachelor of Engineering in Computer Engineering'}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {req.department_name || profile?.departmentName || 'Computer Engineering'}
                            </div>
                          </td>

                          <td className="p-4">
                            <StatusBadge status={req.status} />
                          </td>

                          <td className="p-4 text-slate-600">
                            <div>{new Date(lastUpdatedDate).toLocaleDateString()}</div>
                            <div className="text-[11px] text-slate-400">
                              {new Date(lastUpdatedDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </td>

                          <td className="p-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {req.status === 'ISSUED' && (
                                <button
                                  onClick={() => handleDownloadCertificate(req.issued_certificate_id || req.certificate_id || req.id)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs text-white bg-purple-900 hover:bg-purple-800 transition-colors shadow-xs cursor-pointer"
                                  title="Download Officially Issued Degree Certificate PDF"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download PDF</span>
                                </button>
                              )}
                              <button
                                onClick={() => setSelectedRequest(req)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded border border-slate-300 transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 text-slate-500" />
                                <span>View Details</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Controls */}
            {filteredRequests.length > 0 && (
              <div className="p-4 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
                <div>
                  Showing{' '}
                  <span className="font-bold text-slate-900">
                    {(currentPage - 1) * pageSize + 1}
                  </span>{' '}
                  to{' '}
                  <span className="font-bold text-slate-900">
                    {Math.min(currentPage * pageSize, filteredRequests.length)}
                  </span>{' '}
                  of <span className="font-bold text-slate-900">{filteredRequests.length}</span> records
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-slate-500 mr-2">
                    Page <span className="font-bold text-slate-800">{currentPage}</span> of{' '}
                    <span className="font-bold text-slate-800">{totalPages}</span>
                  </span>

                  <button
                    onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                    disabled={currentPage === 1}
                    className="p-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    title="Previous Page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    className="p-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    title="Next Page"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* ======================================================== */}
      {/* 3. DETAILED REQUEST LIFECYCLE MODAL (selectedRequest) */}
      {/* ======================================================== */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-300 max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-[#0B192C]" />
                <h3 className="font-serif-academic text-lg font-bold text-[#0B192C]">
                  Certificate Request Details
                </h3>
              </div>
              <button
                onClick={() => setSelectedRequest(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Request Metadata Card */}
              <div className="grid grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-lg border border-slate-200">
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Degree Program</span>
                  <span className="font-bold text-slate-900">{selectedRequest.course || profile?.course}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Academic Department</span>
                  <span className="font-semibold text-slate-800">{selectedRequest.department_name || profile?.departmentName}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Current Lifecycle State</span>
                  <div className="mt-0.5">
                    <StatusBadge status={selectedRequest.status} />
                  </div>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Request ID</span>
                  <span className="font-mono-crypto font-bold text-slate-700">{selectedRequest.id}</span>
                </div>
              </div>

              {/* Student Statement if provided */}
              {selectedRequest.request_reason && (
                <div className="bg-slate-50 p-3.5 rounded border border-slate-200 text-xs text-slate-700">
                  <span className="font-bold text-slate-900 block mb-0.5">Submission Statement:</span>
                  <p className="text-slate-600">{selectedRequest.request_reason}</p>
                </div>
              )}

              {/* Rejection Notice if rejected */}
              {selectedRequest.status === 'REJECTED' && selectedRequest.rejection_reason && (
                <div className="bg-rose-50 p-3.5 rounded border border-rose-200 text-xs text-rose-900 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-rose-800">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Evaluation Feedback / Rejection Reason:</span>
                  </div>
                  <p className="text-rose-950 pl-5">{selectedRequest.rejection_reason}</p>
                </div>
              )}

              {/* 5-Stage Certificate Lifecycle Timeline */}
              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-3">
                <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#0B192C]" />
                  <span>Certificate Lifecycle Timeline</span>
                </div>

                <div className="space-y-3 text-xs">
                  {/* Stage 1: Request Submitted */}
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-slate-800">1. Request Submitted</div>
                      <div className="text-[11px] text-slate-500">
                        {new Date(selectedRequest.created_at).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {/* Stage 2: Department Verification */}
                  <div className="flex items-start gap-2.5">
                    {selectedRequest.verified_at ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : selectedRequest.status === 'REJECTED' ? (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-bold text-slate-800">2. Department Verification</div>
                      <div className="text-[11px] text-slate-500">
                        {selectedRequest.verified_at
                          ? new Date(selectedRequest.verified_at).toLocaleString()
                          : selectedRequest.status === 'REJECTED'
                          ? 'Review concluded'
                          : 'Pending evaluation by Department Officer'}
                      </div>
                    </div>
                  </div>

                  {/* Stage 3: Registrar Approval */}
                  <div className="flex items-start gap-2.5">
                    {selectedRequest.approved_at ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : selectedRequest.status === 'REJECTED' ? (
                      <XCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    ) : (
                      <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-bold text-slate-800">3. Registrar Approval</div>
                      <div className="text-[11px] text-slate-500">
                        {selectedRequest.approved_at
                          ? new Date(selectedRequest.approved_at).toLocaleString()
                          : selectedRequest.status === 'DEPARTMENT_VERIFIED'
                          ? 'In Executive Registrar Review Queue'
                          : 'Pending prerequisites'}
                      </div>
                    </div>
                  </div>

                  {/* Stage 4: Diploma PDF Generated */}
                  <div className="flex items-start gap-2.5">
                    {(selectedRequest.certificate_id || selectedRequest.issued_certificate_id || selectedRequest.certificate_generated_at || selectedRequest.status === 'ISSUED') ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-bold text-slate-800">4. Diploma PDF Generated</div>
                      <div className="text-[11px] text-slate-500">
                        {selectedRequest.certificate_generated_at
                          ? new Date(selectedRequest.certificate_generated_at).toLocaleString()
                          : (selectedRequest.certificate_id || selectedRequest.issued_certificate_id)
                          ? (selectedRequest.updated_at ? new Date(selectedRequest.updated_at).toLocaleString() : 'Generated')
                          : selectedRequest.status === 'ISSUED'
                          ? (selectedRequest.certificate_issued_at || selectedRequest.tx_confirmed_at
                              ? new Date(selectedRequest.certificate_issued_at || selectedRequest.tx_confirmed_at).toLocaleString()
                              : 'Generated')
                          : selectedRequest.status === 'APPROVED'
                          ? 'Scheduled for PDF rendering'
                          : 'Pending approval'}
                      </div>
                    </div>
                  </div>

                  {/* Stage 5: Hardhat Blockchain Issuance */}
                  <div className="flex items-start gap-2.5">
                    {selectedRequest.status === 'ISSUED' ? (
                      <Blocks className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                    ) : (
                      <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-bold text-slate-800">5. Hardhat Blockchain Issuance</div>
                      <div className="text-[11px] text-slate-500">
                        {selectedRequest.status === 'ISSUED'
                          ? selectedRequest.certificate_issued_at || selectedRequest.tx_confirmed_at
                            ? new Date(selectedRequest.certificate_issued_at || selectedRequest.tx_confirmed_at).toLocaleString()
                            : 'Confirmed on Blockchain'
                          : (selectedRequest.certificate_id || selectedRequest.issued_certificate_id)
                          ? 'Awaiting MetaMask Blockchain Issuance by Registrar'
                          : 'Pending PDF generation'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Blockchain Proof Panel if ISSUED */}
              {selectedRequest.status === 'ISSUED' && (
                <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-purple-800 flex items-center gap-1.5">
                      <Blocks className="w-3.5 h-3.5 text-purple-700" />
                      Hardhat Blockchain Proof
                    </span>
                    <span className="font-mono-crypto text-xs font-bold text-purple-900">
                      {selectedRequest.issued_certificate_id || selectedRequest.certificate_id}
                    </span>
                  </div>

                  {selectedRequest.certificate_hash && (
                    <div className="text-[10px] font-mono-crypto text-slate-600 break-all">
                      <span className="font-bold text-slate-700">SHA-256 PDF Hash: </span>
                      0x{selectedRequest.certificate_hash.toLowerCase()}
                    </div>
                  )}

                  {selectedRequest.transaction_hash && (
                    <div className="text-[10px] font-mono-crypto text-purple-700 break-all">
                      <span className="font-bold">Transaction Hash: </span>
                      {selectedRequest.transaction_hash} (Block #{selectedRequest.block_number})
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
              {selectedRequest.status === 'ISSUED' ? (
                <button
                  onClick={() => handleDownloadCertificate(selectedRequest.issued_certificate_id || selectedRequest.certificate_id || selectedRequest.id)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-purple-900 hover:bg-purple-800 rounded shadow-xs cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Official Certificate</span>
                </button>
              ) : (
                <div />
              )}

              <button
                onClick={() => setSelectedRequest(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded border border-slate-300 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 4. NEW REQUEST MODAL / RESTRICTION UX (showModal) */}
      {/* ======================================================== */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-300 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-[#0B192C]" />
                <h3 className="font-serif-academic text-lg font-bold text-[#0B192C]">
                  {activeRequest ? 'Certificate Request Status' : 'Request Degree Certificate'}
                </h3>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            {activeRequest ? (
              <div className="space-y-4 text-xs">
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-amber-950 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-amber-900">
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      {activeRequest.status === 'ISSUED'
                        ? 'Degree Certificate Already Issued'
                        : 'Active Certificate Request in Progress'}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-900 leading-relaxed">
                    {activeRequest.status === 'PENDING_VERIFICATION' &&
                      'You already have an active degree certificate request submitted on ' +
                        new Date(activeRequest.created_at).toLocaleDateString() +
                        ' that is currently awaiting academic evaluation by your department officer.'}
                    {activeRequest.status === 'DEPARTMENT_VERIFIED' &&
                      'Your certificate request has been verified by your department and is currently awaiting executive approval by the Registrar Office.'}
                    {activeRequest.status === 'APPROVED' &&
                      'Your certificate request has been approved by the Registrar and is currently in the queue for final blockchain registration.'}
                    {activeRequest.status === 'ISSUED' &&
                      'Your official Bachelor of Engineering degree certificate has already been issued on the blockchain. You cannot submit another request.'}
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 rounded border border-slate-200 space-y-1.5">
                  <div className="flex justify-between text-slate-500 text-[11px]">
                    <span>Degree Program:</span>
                    <span className="font-semibold text-slate-800">{profile?.course}</span>
                  </div>
                  <div className="flex justify-between text-slate-500 text-[11px]">
                    <span>Academic Department:</span>
                    <span className="font-semibold text-slate-800">{profile?.departmentName}</span>
                  </div>
                  <div className="flex justify-between text-slate-500 text-[11px] items-center">
                    <span>Current Status:</span>
                    <StatusBadge status={activeRequest.status} />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                  {activeRequest.status === 'ISSUED' && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowModal(false);
                        handleDownloadCertificate(activeRequest.issued_certificate_id || activeRequest.certificate_id || activeRequest.id);
                      }}
                      className="px-4 py-2 text-xs font-bold text-white bg-purple-900 hover:bg-purple-800 rounded flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Official Certificate</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      if (onSelectTab) onSelectTab('requests');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded border border-slate-300 transition-colors cursor-pointer"
                  >
                    View in Request History
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateRequest} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Degree Program
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={profile?.course || 'Bachelor of Engineering in Computer Engineering'}
                    className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded font-semibold text-slate-800 cursor-not-allowed"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Derived automatically from your authoritative student academic profile.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Academic Department
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={profile?.departmentName || 'Computer Engineering'}
                    className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded text-slate-700 cursor-not-allowed"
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
            )}
          </div>
        </div>
      )}
    </div>
  );
};
