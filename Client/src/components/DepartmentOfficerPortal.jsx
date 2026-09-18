import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { StatusBadge } from './StatusBadge';
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  Search,
  UserCheck,
  Building,
  GraduationCap,
  FileCheck2,
  Clock,
  Award,
  ChevronRight,
  Eye,
} from 'lucide-react';

export const DepartmentOfficerPortal = ({ user, currentTab = 'queue' }) => {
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
    if (currentTab === 'queue') {
      setStatusFilter('PENDING_VERIFICATION');
    } else if (currentTab === 'history') {
      setStatusFilter('ALL');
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

  const handleVerify = async (requestId) => {
    setActionLoading(true);
    setFeedback(null);
    try {
      await api.verifyCertificateRequest(requestId);
      setFeedback({
        type: 'success',
        message: 'Academic eligibility verified successfully! Candidate transitioned to DEPARTMENT_VERIFIED.',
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
      req.course?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const pendingCount = requests.filter((r) => r.status === 'PENDING_VERIFICATION').length;
  const verifiedCount = requests.filter(
    (r) => r.status === 'DEPARTMENT_VERIFIED' || r.status === 'APPROVED'
  ).length;

  return (
    <div className="space-y-6">
      {/* Header & Department Context */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
              Department Officer Workspace
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-500">Computer Engineering Department</span>
          </div>
          <h1 className="font-serif-academic text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
            {currentTab === 'history' ? 'Department Review Records' : 'Department Verification Queue'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {currentTab === 'history'
              ? 'Historical archive of evaluated and verified candidate requests.'
              : 'Evaluate academic records and verify degree eligibility prior to Registrar approval.'}
          </p>
        </div>

        <button
          onClick={fetchRequests}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded border border-slate-300 transition-colors bg-white shadow-xs self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{currentTab === 'history' ? 'Refresh Records' : 'Refresh Queue'}</span>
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

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Awaiting Verification
            </div>
            <div className="text-2xl font-extrabold text-amber-600 mt-1">{pendingCount}</div>
          </div>
          <div className="p-3 bg-amber-50 text-amber-700 rounded border border-amber-200/60">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Verified Candidates
            </div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">{verifiedCount}</div>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-700 rounded border border-emerald-200/60">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Total Department Submissions
            </div>
            <div className="text-2xl font-extrabold text-[#0B192C] mt-1">{requests.length}</div>
          </div>
          <div className="p-3 bg-slate-100 text-slate-700 rounded border border-slate-200">
            <FileCheck2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-3.5 sm:p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
        {/* Desktop Filter Pills */}
        <div className="hidden md:flex items-center gap-1.5 w-auto overflow-x-auto pb-1 md:pb-0">
          {[
            { id: 'ALL', label: 'All Candidates' },
            { id: 'PENDING_VERIFICATION', label: `Pending Review (${pendingCount})` },
            { id: 'DEPARTMENT_VERIFIED', label: 'Verified' },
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

        {/* Mobile Filter Dropdown */}
        <div className="md:hidden w-full">
          <label htmlFor="dept-status-filter" className="sr-only">
            Filter Candidate Status
          </label>
          <select
            id="dept-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs font-semibold rounded border border-slate-300 bg-slate-50 text-slate-800 focus:border-[#0B192C] outline-none"
          >
            <option value="ALL">All Candidates ({requests.length})</option>
            <option value="PENDING_VERIFICATION">Pending Review ({pendingCount})</option>
            <option value="DEPARTMENT_VERIFIED">Department Verified ({verifiedCount})</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student, roll number..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
          />
        </div>
      </div>

      {/* Requests Container: Desktop Table + Mobile Card Transformation */}
      <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-500">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#0B192C]" />
            <p className="text-xs font-semibold">Loading Department Queue...</p>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <UserCheck className="w-12 h-12 mx-auto mb-3 text-slate-300" />
            <p className="text-sm font-bold text-slate-700">No matching candidates in queue</p>
            <p className="text-xs text-slate-500 mt-1">
              All student certificate requests matching this filter have been processed.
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
                    <th className="p-4">Degree Program</th>
                    <th className="p-4">Academic Evaluation</th>
                    <th className="p-4">Submission Date</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Department Action</th>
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

                      <td className="p-4 text-slate-600">
                        {new Date(req.created_at).toLocaleDateString()}
                      </td>

                      <td className="p-4">
                        <StatusBadge status={req.status} />
                      </td>

                      <td className="p-4 text-right">
                        {req.status === 'PENDING_VERIFICATION' ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setSelectedRequest(req)}
                              className="px-3 py-1.5 rounded font-semibold text-xs text-slate-700 hover:bg-slate-100 border border-slate-300 transition-colors cursor-pointer"
                            >
                              View Details
                            </button>
                            <button
                              onClick={() => handleVerify(req.id)}
                              disabled={actionLoading}
                              className="px-3.5 py-1.5 rounded font-bold text-xs text-white bg-emerald-700 hover:bg-emerald-800 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                            >
                              Verify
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
                      <span className="text-slate-400 text-[10px] font-bold block">Course</span>
                      <span className="text-slate-800 font-semibold truncate block">{req.course}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] font-bold block">Academic Evaluation</span>
                      <span className="font-bold text-slate-900">{req.cgpa} CGPA {req.grade && `(${req.grade})`}</span>
                    </div>
                  </div>

                  {req.request_reason && (
                    <div className="text-xs text-slate-600 bg-white p-2 rounded border border-slate-100">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Reason:</span>
                      <p className="line-clamp-2">{req.request_reason}</p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <span className="text-[11px] text-slate-400">
                      {new Date(req.created_at).toLocaleDateString()}
                    </span>

                    {req.status === 'PENDING_VERIFICATION' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => setSelectedRequest(req)}
                          className="px-2.5 py-1.5 rounded font-semibold text-xs text-slate-700 hover:bg-slate-100 border border-slate-300 transition-colors cursor-pointer"
                        >
                          View Details
                        </button>
                        <button
                          onClick={() => handleVerify(req.id)}
                          disabled={actionLoading}
                          className="px-3 py-1.5 rounded font-bold text-xs text-white bg-emerald-700 hover:bg-emerald-800 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                        >
                          Verify
                        </button>
                        <button
                          onClick={() => {
                            setRejectingRequest(req);
                            setRejectionReason('');
                          }}
                          disabled={actionLoading}
                          className="px-3 py-1.5 rounded font-bold text-xs text-rose-700 hover:bg-rose-50 border border-rose-300 transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setSelectedRequest(req)}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded border border-slate-300 cursor-pointer"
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

      {/* Rejection Reason Modal */}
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
              Specify the academic eligibility reason for rejecting{' '}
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
                  placeholder="e.g. Incomplete lab course credits or outstanding graduation clearance."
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

      {/* Candidate Academic Evaluation Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-300 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-[#0B192C]" />
                <h3 className="font-serif-academic text-lg font-bold text-[#0B192C]">
                  Academic Candidate Evaluation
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
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Conferred Course</span>
                  <span className="font-semibold text-slate-800">{selectedRequest.course}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Academic Standing</span>
                  <span className="font-extrabold text-slate-900">{selectedRequest.cgpa} CGPA ({selectedRequest.grade})</span>
                </div>
              </div>

              <div>
                <span className="text-slate-400 uppercase text-[10px] font-bold block mb-1">
                  Workflow Status
                </span>
                <StatusBadge status={selectedRequest.status} />
              </div>

              {selectedRequest.request_reason && (
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block mb-1">
                    Candidate Statement
                  </span>
                  <p className="p-3 bg-slate-50 rounded border border-slate-200 text-slate-700 leading-relaxed">
                    {selectedRequest.request_reason}
                  </p>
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
              {selectedRequest.status === 'PENDING_VERIFICATION' ? (
                <div className="flex gap-2">
                  <button
                    onClick={() => handleVerify(selectedRequest.id)}
                    disabled={actionLoading}
                    className="px-4 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded shadow-xs cursor-pointer"
                  >
                    Verify Eligibility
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
