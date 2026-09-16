import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { StatusBadge } from './StatusBadge';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  Search,
  Building,
  GraduationCap,
  Award,
  Clock,
  Sparkles,
  ChevronRight,
} from 'lucide-react';

export const RegistrarPortal = ({ user, currentTab = 'registry' }) => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [rejectingRequest, setRejectingRequest] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (currentTab === 'approved') {
      setStatusFilter('APPROVED');
    } else if (currentTab === 'registry') {
      setStatusFilter('DEPARTMENT_VERIFIED');
    }
  }, [currentTab]);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const data = await api.listCertificateRequests();
      setRequests(data?.requests || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleApprove = async (requestId) => {
    setActionLoading(true);
    setFeedback(null);
    try {
      await api.approveCertificateRequest(requestId);
      setFeedback({
        type: 'success',
        message: 'Degree certificate approved for official issuance! Ready for Phase 5 blockchain credential stamping.',
      });
      setSelectedRequest(null);
      fetchRequests();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectionReason.trim()) return;

    setActionLoading(true);
    setFeedback(null);
    try {
      await api.rejectCertificateRequest(rejectingRequest.id, rejectionReason.trim());
      setFeedback({
        type: 'success',
        message: `Request for ${rejectingRequest.student_name} (${rejectingRequest.roll_number}) rejected.`,
      });
      setRejectingRequest(null);
      setRejectionReason('');
      setSelectedRequest(null);
      fetchRequests();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const filteredRequests = requests.filter((req) => {
    const matchesStatus = statusFilter === 'ALL' || req.status === statusFilter;
    const matchesSearch =
      !searchQuery ||
      req.student_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.roll_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.department_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.course?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const awaitingApprovalCount = requests.filter((r) => r.status === 'DEPARTMENT_VERIFIED').length;
  const approvedCount = requests.filter((r) => r.status === 'APPROVED').length;

  return (
    <div className="space-y-6">
      {/* Header & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200">
              Institutional Registrar Office
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-500">National Institute of Technology</span>
          </div>
          <h1 className="font-serif-academic text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
            {currentTab === 'approved' ? 'Approved Candidates Registry' : 'Degree Issuance & Approval Registry'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {currentTab === 'approved'
              ? 'Archive of approved candidates awaiting Phase 5 blockchain credential stamping.'
              : 'Executive review of department-verified academic candidates for official university degree conferral.'}
          </p>
        </div>

        <button
          onClick={fetchRequests}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded border border-slate-300 transition-colors bg-white shadow-xs self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{currentTab === 'approved' ? 'Refresh Approved' : 'Refresh Registry'}</span>
        </button>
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

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Awaiting Executive Approval
            </div>
            <div className="text-2xl font-extrabold text-amber-600 mt-1">{awaitingApprovalCount}</div>
          </div>
          <div className="p-3 bg-amber-50 text-amber-700 rounded border border-amber-200/60">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Approved for Official Issuance
            </div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">{approvedCount}</div>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-700 rounded border border-emerald-200/60">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Total Institutional Records
            </div>
            <div className="text-2xl font-extrabold text-[#0B192C] mt-1">{requests.length}</div>
          </div>
          <div className="p-3 bg-slate-100 text-slate-700 rounded border border-slate-200">
            <Building className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Phase 5 Preparation Callout Banner */}
      <div className="bg-blue-50/60 p-4 rounded-lg border border-blue-200 text-xs text-slate-700 flex items-start gap-3">
        <Sparkles className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-bold text-[#0B192C] block">
            Phase 4 Lifecycle Checkpoint:
          </span>
          Requests approved by the Registrar achieve the terminal status of{' '}
          <span className="font-bold text-emerald-800">APPROVED</span>. In Phase 5, approved candidates will proceed to cryptographic PDF generation, SHA-256 fingerprinting, and on-chain blockchain registration.
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          {[
            { id: 'ALL', label: 'All Candidates' },
            { id: 'DEPARTMENT_VERIFIED', label: `Awaiting Approval (${awaitingApprovalCount})` },
            { id: 'APPROVED', label: 'Approved' },
            { id: 'PENDING_VERIFICATION', label: 'Pending Dept' },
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

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search candidate, roll no, department..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
          />
        </div>
      </div>

      {/* Requests Container: Desktop Table + Mobile Card Transformation */}
      <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-500">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#0B192C]" />
            <p className="text-xs font-semibold">Loading Registrar Registry...</p>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <Award className="w-12 h-12 mx-auto mb-3 text-slate-300" />
            <p className="text-sm font-bold text-slate-700">No candidates match search criteria</p>
            <p className="text-xs text-slate-500 mt-1">
              All institutional requests in this category have been processed.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table (Hidden on mobile <768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="p-4">Candidate & Roll No</th>
                    <th className="p-4">Department & Program</th>
                    <th className="p-4">Academic Evaluation</th>
                    <th className="p-4">Verification Milestone</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Registrar Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/75 transition-colors">
                      <td className="p-4">
                        <div className="font-bold text-slate-900 text-sm">{req.student_name}</div>
                        <div className="font-mono-crypto text-xs text-[#0B192C] font-semibold mt-0.5">
                          {req.roll_number}
                        </div>
                      </td>

                      <td className="p-4">
                        <div className="text-slate-800 font-semibold">{req.course}</div>
                        <div className="text-[11px] text-slate-500">{req.department_name}</div>
                      </td>

                      <td className="p-4">
                        <div className="font-extrabold text-slate-900">{req.cgpa} CGPA</div>
                        {req.grade && (
                          <div className="text-[10px] text-amber-800 font-bold uppercase mt-0.5">
                            {req.grade}
                          </div>
                        )}
                      </td>

                      <td className="p-4">
                        {req.verified_at ? (
                          <div className="text-emerald-800 flex items-center gap-1.5 font-semibold text-xs">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>Dept Verified ({new Date(req.verified_at).toLocaleDateString()})</span>
                          </div>
                        ) : (
                          <div className="text-slate-400 text-xs">Pending Dept Review</div>
                        )}
                      </td>

                      <td className="p-4">
                        <StatusBadge status={req.status} />
                      </td>

                      <td className="p-4 text-right">
                        {req.status === 'DEPARTMENT_VERIFIED' ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleApprove(req.id)}
                              disabled={actionLoading}
                              className="px-3.5 py-1.5 rounded font-bold text-xs text-white bg-[#0B192C] hover:bg-[#1E3E62] transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => {
                                setRejectingRequest(req);
                                setRejectionReason('');
                              }}
                              disabled={actionLoading}
                              className="px-3.5 py-1.5 rounded font-bold text-xs text-rose-700 hover:bg-rose-50 border border-rose-300 transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              Reject
                            </button>
                            <button
                              onClick={() => setSelectedRequest(req)}
                              className="p-1.5 text-slate-500 hover:text-slate-800 rounded hover:bg-slate-100 cursor-pointer"
                              title="Inspect Details"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setSelectedRequest(req)}
                            className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded border border-slate-300 transition-colors cursor-pointer"
                          >
                            View Details
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Layout (Visible only on mobile <768px) */}
            <div className="md:hidden divide-y divide-slate-200">
              {filteredRequests.map((req) => (
                <div key={req.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{req.student_name}</div>
                      <div className="font-mono-crypto text-xs text-[#0B192C] font-semibold mt-0.5">
                        {req.roll_number}
                      </div>
                    </div>
                    <StatusBadge status={req.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded border border-slate-200/80">
                    <div>
                      <span className="text-slate-400 text-[10px] font-bold block">Department</span>
                      <span className="text-slate-800 font-semibold truncate block">{req.department_name}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] font-bold block">Academic Standing</span>
                      <span className="font-bold text-slate-900">{req.cgpa} CGPA {req.grade && `(${req.grade})`}</span>
                    </div>
                  </div>

                  {req.verified_at && (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-800 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Dept Verified ({new Date(req.verified_at).toLocaleDateString()})</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-slate-400">
                      {new Date(req.created_at).toLocaleDateString()}
                    </span>

                    {req.status === 'DEPARTMENT_VERIFIED' ? (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleApprove(req.id)}
                          disabled={actionLoading}
                          className="px-3.5 py-1.5 rounded font-bold text-xs text-white bg-[#0B192C] hover:bg-[#1E3E62] transition-colors shadow-xs disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => {
                            setRejectingRequest(req);
                            setRejectionReason('');
                          }}
                          disabled={actionLoading}
                          className="px-3.5 py-1.5 rounded font-bold text-xs text-rose-700 hover:bg-rose-50 border border-rose-300 transition-colors disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setSelectedRequest(req)}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded border border-slate-300"
                      >
                        View Details
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Rejection Modal */}
      {rejectingRequest && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-300 max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-serif-academic text-base font-bold text-rose-700 flex items-center gap-2">
                <XCircle className="w-5 h-5 text-rose-600" />
                Reject Degree Candidate
              </h3>
              <button
                onClick={() => setRejectingRequest(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Specify the institutional or administrative reason for rejecting{' '}
              <span className="font-bold text-slate-900">{rejectingRequest.student_name}</span>'s request ({rejectingRequest.roll_number}).
            </p>

            <form onSubmit={handleReject} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Rejection Reason <span className="text-rose-600">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g. Disciplinary hold or pending administrative clearance."
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-rose-600 focus:ring-1 focus:ring-rose-600 outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setRejectingRequest(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded border border-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || !rejectionReason.trim()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading ? 'Rejecting...' : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Candidate Institutional Snapshot Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-300 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-[#0B192C]" />
                <h3 className="font-serif-academic text-lg font-bold text-[#0B192C]">
                  Degree Candidate Evaluation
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded border border-slate-200">
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Candidate Name</span>
                  <span className="font-bold text-slate-900 text-sm">{selectedRequest.student_name}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">University Roll No</span>
                  <span className="font-mono-crypto font-bold text-[#0B192C]">{selectedRequest.roll_number}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Department</span>
                  <span className="font-semibold text-slate-800">{selectedRequest.department_name}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Academic Standing</span>
                  <span className="font-extrabold text-slate-900">{selectedRequest.cgpa} CGPA ({selectedRequest.grade})</span>
                </div>
              </div>

              <div>
                <span className="text-slate-400 uppercase text-[10px] font-bold block mb-1">
                  Lifecycle State
                </span>
                <StatusBadge status={selectedRequest.status} />
              </div>

              {selectedRequest.verified_at && (
                <div className="p-3 bg-emerald-50 rounded border border-emerald-200 text-emerald-900">
                  <span className="font-bold block">Department Verification Timestamp:</span>
                  <span className="text-[11px]">{new Date(selectedRequest.verified_at).toLocaleString()}</span>
                </div>
              )}

              {selectedRequest.approved_at && (
                <div className="p-3 bg-purple-50 rounded border border-purple-200 text-purple-900">
                  <span className="font-bold block">Registrar Approval Timestamp:</span>
                  <span className="text-[11px]">{new Date(selectedRequest.approved_at).toLocaleString()}</span>
                </div>
              )}

              {selectedRequest.rejection_reason && (
                <div>
                  <span className="text-rose-600 uppercase text-[10px] font-bold block mb-1">
                    Rejection Feedback
                  </span>
                  <p className="p-3 bg-rose-50 rounded border border-rose-200 text-rose-900 leading-relaxed">
                    {selectedRequest.rejection_reason}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
              {selectedRequest.status === 'DEPARTMENT_VERIFIED' ? (
                <div className="flex gap-2">
                  <button
                    onClick={() => handleApprove(selectedRequest.id)}
                    disabled={actionLoading}
                    className="px-4 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs cursor-pointer"
                  >
                    Approve Degree
                  </button>
                  <button
                    onClick={() => {
                      setRejectingRequest(selectedRequest);
                      setRejectionReason('');
                    }}
                    disabled={actionLoading}
                    className="px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 border border-rose-300 rounded cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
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
    </div>
  );
};
