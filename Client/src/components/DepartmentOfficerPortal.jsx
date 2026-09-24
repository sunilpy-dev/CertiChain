import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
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
  EyeOff,
  UserPlus,
  Users,
  Lock,
  Plus,
} from 'lucide-react';

export const DepartmentOfficerPortal = ({ user, currentTab = 'queue' }) => {
  const { showToast, showSuccess, showError, showWarning, showInfo } = useToast();
  const setFeedback = (fb) => {
    if (fb && fb.message) {
      showToast({ type: fb.type || 'info', message: fb.message });
    }
  };

  const formatDateTime = (dateVal) => {
    if (!dateVal) return '—';
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '—';
    const dateStr = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    return `${dateStr} · ${timeStr}`;
  };
  const [activeTab, setActiveTab] = useState(currentTab);
  const [requests, setRequests] = useState([]);
  const [students, setStudents] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [rejectingRequest, setRejectingRequest] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [selectedCorrection, setSelectedCorrection] = useState(null);
  const [rejectingCorrection, setRejectingCorrection] = useState(null);
  const [correctionRejectionReason, setCorrectionRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Student Provisioning Modal State
  const [showProvisionModal, setShowProvisionModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [provisionEmailLocal, setProvisionEmailLocal] = useState('');
  const [provisionForm, setProvisionForm] = useState({
    fullName: '',
    email: '',
    password: 'Password@123',
    rollNumber: '',
    course: 'Bachelor of Engineering in Computer Engineering',
    admissionYear: 2022,
    graduationYear: 2026,
    cgpa: 8.50,
    grade: 'First Class with Distinction',
  });
  const [provisioningLoading, setProvisioningLoading] = useState(false);

  useEffect(() => {
    let normalizedTab = currentTab;
    if (currentTab === 'queue' || currentTab === 'history') {
      normalizedTab = 'requests';
    }
    setActiveTab(normalizedTab);

    const params = new URLSearchParams(window.location.search);
    const urlStatus = params.get('status');
    if (urlStatus) {
      setStatusFilter(urlStatus.toUpperCase());
    } else {
      setStatusFilter('ALL');
    }
  }, [currentTab]);

  const fetchData = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const [reqRes, stuRes, corrRes] = await Promise.all([
        api.listCertificateRequests().catch(() => ({ requests: [] })),
        api.listStudents().catch(() => ({ students: [] })),
        api.listAcademicCorrections().catch(() => ({ corrections: [] })),
      ]);
      setRequests(reqRes?.requests || []);
      setStudents(stuRes?.students || []);
      setCorrections(corrRes?.corrections || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleVerifyCorrection = async (correctionId) => {
    setActionLoading(true);
    setFeedback(null);
    try {
      await api.verifyAcademicCorrection(correctionId);
      setFeedback({
        type: 'success',
        message: 'Academic correction verified successfully! Forwarded to Registrar for authoritative record update.',
      });
      setSelectedCorrection(null);
      await fetchData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectCorrection = async (e) => {
    e.preventDefault();
    if (!correctionRejectionReason.trim() || !rejectingCorrection) return;

    setActionLoading(true);
    setFeedback(null);
    try {
      await api.rejectAcademicCorrection(rejectingCorrection.id, correctionRejectionReason.trim());
      setFeedback({
        type: 'success',
        message: `Academic correction #${rejectingCorrection.id} rejected.`,
      });
      setRejectingCorrection(null);
      setCorrectionRejectionReason('');
      setSelectedCorrection(null);
      await fetchData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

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
      await fetchData();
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
      await fetchData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const handleProvisionStudent = async (e) => {
    e.preventDefault();
    setProvisioningLoading(true);
    setFeedback(null);
    try {
      const cleanLocal = provisionEmailLocal.trim().replace(/^@+/, '').split('@')[0];
      if (!cleanLocal) {
        setFeedback({ type: 'error', message: 'Please enter a valid student email username.' });
        setProvisioningLoading(false);
        return;
      }
      if (provisionForm.graduationYear !== provisionForm.admissionYear + 4) {
        setFeedback({
          type: 'error',
          message: `Graduation year (${provisionForm.graduationYear}) must be exactly 4 years after admission year (${provisionForm.admissionYear}) for Bachelor of Engineering programs (e.g., Admission: ${provisionForm.admissionYear}, Graduation: ${provisionForm.admissionYear + 4}).`,
        });
        setProvisioningLoading(false);
        return;
      }

      if (provisionForm.cgpa < 0 || provisionForm.cgpa > 10 || isNaN(provisionForm.cgpa)) {
        setFeedback({ type: 'error', message: 'CGPA must be a valid number between 0.00 and 10.00.' });
        setProvisioningLoading(false);
        return;
      }

      const institutionDomain = user?.institutionEmailDomain || (user?.email && user.email.includes('@') && user.email.split('@')[1].includes('.') ? user.email.split('@')[1] : '');
      if (!institutionDomain) {
        setFeedback({ type: 'error', message: 'No authoritative email domain configured for this institution.' });
        setProvisioningLoading(false);
        return;
      }
      const studentDomain = `student.${institutionDomain}`;
      const fullEmail = `${cleanLocal}@${studentDomain}`.toLowerCase();

      await api.provisionStudent({
        ...provisionForm,
        email: fullEmail,
        departmentId: user?.departmentId,
      });
      setFeedback({
        type: 'success',
        message: `Student ${provisionForm.fullName} (${provisionForm.rollNumber}) enrolled in ${user?.departmentName || 'department'} successfully!`,
      });
      setShowProvisionModal(false);
      setProvisionEmailLocal('');
      setProvisionForm({
        fullName: '',
        email: '',
        password: 'Password@123',
        rollNumber: '',
        course: `Bachelor of Technology in ${user?.departmentName || 'Computer Engineering'}`,
        admissionYear: 2022,
        graduationYear: 2026,
        cgpa: 8.50,
        grade: 'First Class with Distinction',
      });
      await fetchData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setProvisioningLoading(false);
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

  const filteredStudents = students.filter((s) => {
    const sName = s.fullName || s.full_name || '';
    const sRoll = s.rollNumber || s.roll_number || '';
    const sEmail = s.email || '';
    const sCourse = s.course || '';
    return (
      !searchQuery ||
      sName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sRoll.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sCourse.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const pendingCount = requests.filter((r) => r.status === 'PENDING_VERIFICATION').length;
  const verifiedCount = requests.filter(
    (r) => r.status === 'DEPARTMENT_VERIFIED' || r.status === 'APPROVED'
  ).length;
  const pendingCorrectionsCount = corrections.filter((c) => c.status === 'PENDING_VERIFICATION').length;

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
            <span className="text-xs text-slate-500 font-semibold">{user?.departmentName || 'Assigned Department'}</span>
          </div>
          <h1 className="font-serif-academic text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
            {activeTab === 'students'
              ? 'Department Student Registry & Enrollment'
              : activeTab === 'corrections'
              ? 'Student Academic Corrections Queue'
              : activeTab === 'history'
              ? 'Department Review Records'
              : 'Department Verification Queue'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {activeTab === 'students'
              ? `Departmental student roster for ${user?.departmentName || 'your department'}.`
              : activeTab === 'corrections'
              ? 'Verify student academic correction requests against departmental evidence before Registrar update.'
              : activeTab === 'history'
              ? 'Historical archive of evaluated and verified candidate requests.'
              : 'Evaluate academic records and verify degree eligibility prior to Registrar approval.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          {activeTab === 'students' && (
            <button
              onClick={() => setShowProvisionModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Enroll Student</span>
            </button>
          )}
          <button
            onClick={fetchData}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded border border-slate-300 transition-colors bg-white shadow-xs cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
              Pending Corrections
            </div>
            <div className="text-2xl font-extrabold text-indigo-600 mt-1">{pendingCorrectionsCount}</div>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-700 rounded border border-indigo-200/60">
            <FileCheck2 className="w-5 h-5" />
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
              Enrolled Students
            </div>
            <div className="text-2xl font-extrabold text-[#0B192C] mt-1">{students.length}</div>
          </div>
          <div className="p-3 bg-slate-100 text-slate-700 rounded border border-slate-200">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Primary Workspace View Switcher */}
      <div className="flex border-b border-slate-200 gap-4 text-xs font-semibold overflow-x-auto pb-1">
        <button
          onClick={() => setActiveTab('requests')}
          className={`pb-2.5 transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'requests' || activeTab === 'queue' || activeTab === 'history'
              ? 'border-[#0B192C] text-[#0B192C] font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Certificate Requests ({requests.length})
        </button>
        <button
          onClick={() => setActiveTab('corrections')}
          className={`pb-2.5 transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'corrections'
              ? 'border-[#0B192C] text-[#0B192C] font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Academic Corrections ({corrections.length})
        </button>
        <button
          onClick={() => setActiveTab('students')}
          className={`pb-2.5 transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'students'
              ? 'border-[#0B192C] text-[#0B192C] font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Department Students ({students.length})
        </button>
      </div>

      {/* ======================================================== */}
      {/* 1. DEPARTMENT STUDENTS TAB */}
      {/* ======================================================== */}
      {activeTab === 'students' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student, roll number, email..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
              />
            </div>
            <button
              onClick={() => setShowProvisionModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Enroll Student</span>
            </button>
          </div>

          <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-slate-500">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#0B192C]" />
                <p className="text-xs font-semibold">Loading Department Students...</p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <GraduationCap className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <p className="text-sm font-bold text-slate-700">No students enrolled in this department</p>
                <p className="text-xs text-slate-500 mt-1">Enroll students into your department to enable credential tracking.</p>
                <button
                  onClick={() => setShowProvisionModal(true)}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B192C] rounded cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Enroll First Student</span>
                </button>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="p-4">Student Name & Roll No</th>
                        <th className="p-4">Email</th>
                        <th className="p-4">Course</th>
                        <th className="p-4">Academic Evaluation</th>
                        <th className="p-4">Cohort Timeline</th>
                        <th className="p-4 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredStudents.map((stu) => {
                        const studentName = stu.fullName || stu.full_name || '—';
                        const rollNumber = stu.rollNumber || stu.roll_number || '—';
                        const email = stu.email || '—';
                        const course = stu.course || '—';
                        const cgpa = stu.cgpa !== null && stu.cgpa !== undefined ? stu.cgpa : '—';
                        const grade = stu.grade || '—';
                        const admissionYear = stu.admissionYear || stu.admission_year || '—';
                        const graduationYear = stu.graduationYear || stu.graduation_year || '—';

                        return (
                          <tr key={stu.id || stu.userId || stu.user_id} className="hover:bg-slate-50/75 transition-colors">
                            <td className="p-4">
                              <div className="font-bold text-slate-900 text-sm">{studentName}</div>
                              <div className="font-mono-crypto text-xs text-[#0B192C] font-semibold mt-0.5">
                                {rollNumber}
                              </div>
                            </td>
                            <td className="p-4 text-slate-600 font-mono text-[11px]">{email}</td>
                            <td className="p-4 text-slate-800 font-semibold">{course}</td>
                            <td className="p-4">
                              <div className="font-extrabold text-slate-900">{cgpa} CGPA</div>
                              {grade !== '—' && (
                                <div className="text-[10px] text-amber-800 font-bold uppercase mt-0.5">
                                  {grade}
                                </div>
                              )}
                            </td>
                            <td className="p-4 text-slate-600 whitespace-nowrap">
                              {admissionYear} – {graduationYear}
                            </td>
                            <td className="p-4 text-right">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3" />
                                Active
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-slate-200">
                  {filteredStudents.map((stu) => {
                    const studentName = stu.fullName || stu.full_name || '—';
                    const rollNumber = stu.rollNumber || stu.roll_number || '—';
                    const email = stu.email || '—';
                    const course = stu.course || '—';
                    const cgpa = stu.cgpa !== null && stu.cgpa !== undefined ? stu.cgpa : '—';
                    const grade = stu.grade || '—';
                    const admissionYear = stu.admissionYear || stu.admission_year || '—';
                    const graduationYear = stu.graduationYear || stu.graduation_year || '—';

                    return (
                      <div key={stu.id || stu.userId || stu.user_id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900 text-sm">{studentName}</div>
                            <div className="font-mono-crypto text-xs text-[#0B192C] font-semibold mt-0.5">
                              {rollNumber}
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            Active
                          </span>
                        </div>

                        <div className="text-xs text-slate-600 font-mono truncate">{email}</div>

                        <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded border border-slate-200/80">
                          <div>
                            <span className="text-slate-400 text-[10px] font-bold block">Course</span>
                            <span className="text-slate-800 font-semibold truncate block">{course}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] font-bold block">Evaluation</span>
                            <span className="font-bold text-slate-900">{cgpa} CGPA</span>
                          </div>
                        </div>

                        <div className="text-[11px] text-slate-500 flex items-center justify-between pt-0.5">
                          <span>Timeline Cohort</span>
                          <span className="font-semibold text-slate-700">{admissionYear} – {graduationYear}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. ACADEMIC CORRECTIONS TAB */}
      {/* ======================================================== */}
      {activeTab === 'corrections' && (
        <div className="space-y-4">
          {/* Status Filter Bar for Corrections */}
          <div className="bg-white p-3.5 sm:p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col xl:flex-row gap-3 items-start xl:items-center justify-between">
            <div className="hidden md:flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
              {[
                { id: 'ALL', label: 'All Corrections' },
                { id: 'PENDING_VERIFICATION', label: `Pending Review (${pendingCorrectionsCount})` },
                { id: 'DEPARTMENT_VERIFIED', label: 'Department Verified' },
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
              <label htmlFor="dept-corr-status-filter" className="sr-only">
                Filter Correction Status
              </label>
              <select
                id="dept-corr-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold rounded border border-slate-300 bg-slate-50 text-slate-800 focus:border-[#0B192C] outline-none"
              >
                <option value="ALL">All Corrections ({corrections.length})</option>
                <option value="PENDING_VERIFICATION">Pending Review ({pendingCorrectionsCount})</option>
                <option value="DEPARTMENT_VERIFIED">Department Verified</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>

            <div className="relative w-full xl:w-72 shrink-0">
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

          <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-slate-500">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#0B192C]" />
                <p className="text-xs font-semibold">Loading Academic Corrections...</p>
              </div>
            ) : corrections.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <FileCheck2 className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <p className="text-sm font-bold text-slate-700">No Academic Correction Requests</p>
                <p className="text-xs text-slate-500 mt-1">No pending student academic correction submissions for this department.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {corrections
                  .filter((c) => {
                    const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
                    if (!matchesStatus) return false;
                    if (!searchQuery) return true;
                    const q = searchQuery.toLowerCase();
                    return (
                      c.student_name?.toLowerCase().includes(q) ||
                      c.roll_number?.toLowerCase().includes(q) ||
                      c.proposed_full_name?.toLowerCase().includes(q) ||
                      c.proposed_roll_number?.toLowerCase().includes(q)
                    );
                  })
                  .map((corr) => {
                    const isPending = corr.status === 'PENDING_VERIFICATION';
                    return (
                      <div key={corr.id} className="p-4 sm:p-6 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <div className="flex items-start sm:items-center gap-3 min-w-0">
                            <div className="p-2.5 bg-indigo-50 text-indigo-700 rounded border border-indigo-200 shrink-0">
                              <FileCheck2 className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 text-sm flex items-center gap-2 flex-wrap">
                                <span>{corr.student_name || corr.proposed_full_name}</span>
                                <span className="font-mono text-xs text-[#0B192C] font-semibold">
                                  ({corr.roll_number || corr.proposed_roll_number})
                                </span>
                                <span className="text-xs text-slate-400 font-normal">•</span>
                                <span className="text-xs text-slate-500">Correction #{corr.id}</span>
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                Submitted {formatDateTime(corr.created_at)} • Reason:{' '}
                                <span className="text-slate-700 italic font-medium">{corr.correction_reason}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                            <StatusBadge status={corr.status} />
                          </div>
                        </div>

                        {/* Proposed Values Grid */}
                        {(() => {
                          const gradYear = corr.proposed_graduation_year || 2026;
                          const derivedTimeline = `${gradYear - 4} – ${gradYear}`;
                          return (
                            <div className="space-y-2">
                              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs bg-slate-50 p-3 rounded border border-slate-200">
                                <div>
                                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Proposed Name</span>
                                  <span className="font-bold text-slate-900 truncate block">{corr.proposed_full_name}</span>
                                </div>
                                <div>
                                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Proposed Roll No</span>
                                  <span className="font-mono text-[#0B192C] font-bold block">{corr.proposed_roll_number}</span>
                                </div>
                                <div>
                                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Proposed Course</span>
                                  <span className="text-slate-800 font-medium truncate block">{corr.proposed_course}</span>
                                </div>
                                <div>
                                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Proposed Grad Year</span>
                                  <span className="text-slate-800 font-bold block">{corr.proposed_graduation_year}</span>
                                </div>
                                <div>
                                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Proposed CGPA</span>
                                  <span className="text-slate-900 font-extrabold block">{corr.proposed_cgpa}</span>
                                </div>
                                <div>
                                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Proposed Grade</span>
                                  <span className="text-slate-800 font-semibold block">{corr.proposed_grade || '—'}</span>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-indigo-50/70 rounded border border-indigo-200 text-xs">
                                <div className="text-indigo-950 font-semibold">
                                  Derived Academic Timeline: <strong className="font-bold">{derivedTimeline}</strong> (4-Year Program)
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

                        {/* Status Details & Actions */}
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
                          <div className="text-xs text-slate-600">
                            {corr.verified_at ? (
                              <span className="text-emerald-800 font-medium flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                Verified on {formatDateTime(corr.verified_at)}
                              </span>
                            ) : corr.status === 'REJECTED' ? (
                              <span className="text-rose-800 font-medium flex items-center gap-1">
                                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                Rejected {corr.rejection_reason ? `: "${corr.rejection_reason}"` : ''}
                              </span>
                            ) : (
                              <span className="text-amber-800 font-medium flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-amber-600" />
                                Evidence review required before departmental sign-off.
                              </span>
                            )}
                          </div>

                          {isPending && (
                            <div className="flex items-center gap-2 self-start sm:self-auto">
                              <button
                                onClick={() => handleVerifyCorrection(corr.id)}
                                disabled={actionLoading}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded shadow-xs cursor-pointer disabled:opacity-50 transition-colors"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Verify Academic Record</span>
                              </button>
                              <button
                                onClick={() => {
                                  setRejectingCorrection(corr);
                                  setCorrectionRejectionReason('');
                                }}
                                disabled={actionLoading}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50 border border-rose-300 rounded cursor-pointer disabled:opacity-50 transition-colors"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. CERTIFICATE REQUESTS TAB */}
      {/* ======================================================== */}
      {(activeTab === 'requests' || activeTab === 'queue' || activeTab === 'history') && (
        <>
          {/* Filter & Search Bar */}
          <div className="bg-white p-3.5 sm:p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col xl:flex-row gap-3 items-start xl:items-center justify-between">
            {/* Desktop / Tablet Filter Pills */}
            <div className="hidden md:flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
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

            <div className="relative w-full xl:w-72 shrink-0">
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

          {/* Requests Container */}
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
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="p-4">Candidate & Roll No</th>
                        <th className="p-4">Degree Program</th>
                        <th className="p-4">Academic Evaluation</th>
                        <th className="p-4">Submission Date</th>
                        <th className="p-4">Verified At</th>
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

                          <td className="p-4 text-slate-600 whitespace-nowrap">
                            {formatDateTime(req.created_at)}
                          </td>

                          <td className="p-4 text-slate-600 whitespace-nowrap">
                            {req.verified_at ? (
                              <div className="font-semibold text-emerald-800 flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>{formatDateTime(req.verified_at)}</span>
                              </div>
                            ) : (
                              <span className="text-slate-400 font-normal">—</span>
                            )}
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

                {/* Mobile Card Layout */}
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

                      <div className="text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded border border-slate-200/80 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400 text-[10px] font-bold uppercase">Submitted</span>
                          <span className="font-semibold text-slate-700">{formatDateTime(req.created_at)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400 text-[10px] font-bold uppercase">Verified</span>
                          {req.verified_at ? (
                            <span className="font-semibold text-emerald-700 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                              {formatDateTime(req.verified_at)}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-normal">Pending</span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-slate-100">
                        {req.status === 'PENDING_VERIFICATION' ? (
                          <>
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
                          </>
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
        </>
      )}

      {/* ======================================================== */}
      {/* STUDENT ENROLLMENT MODAL (DEPARTMENT-LOCKED) */}
      {/* ======================================================== */}
      {showProvisionModal && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-300 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-serif-academic text-base font-bold text-[#0B192C] flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#0B192C]" />
                Enroll Student — {user?.departmentName || 'Department'}
              </h3>
              <button
                onClick={() => setShowProvisionModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            {/* Department Lock Notice */}
            <div className="p-3 bg-emerald-50 rounded border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                <strong>Department Scope Locked:</strong> You are provisioning directly into{' '}
                <strong>{user?.departmentName || 'your assigned department'}</strong>.
              </span>
            </div>

            <form onSubmit={handleProvisionStudent} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Student Full Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    required
                    type="text"
                    value={provisionForm.fullName}
                    onChange={(e) => setProvisionForm({ ...provisionForm, fullName: e.target.value })}
                    placeholder="e.g. Aarav Sharma"
                    className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    University Roll Number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    required
                    type="text"
                    value={provisionForm.rollNumber}
                    onChange={(e) => setProvisionForm({ ...provisionForm, rollNumber: e.target.value.toUpperCase() })}
                    placeholder="e.g. 2022-CSE-043"
                    className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none font-mono-crypto uppercase"
                  />
                  <p className="text-[10px] text-slate-500 mt-0.5">Must contain department code.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Student Institutional Email <span className="text-rose-600">*</span>
                  </label>
                  <div className="flex items-center rounded border border-slate-300 bg-white overflow-hidden focus-within:border-[#0B192C]">
                    <input
                      required
                      type="text"
                      value={provisionEmailLocal}
                      onChange={(e) => setProvisionEmailLocal(e.target.value.replace(/^@+/, '').split('@')[0])}
                      placeholder="e.g. sunil"
                      className="w-full px-3.5 py-2 text-xs outline-none bg-transparent font-mono-crypto"
                    />
                    <span className="px-2.5 py-2 bg-slate-100 text-slate-600 font-mono-crypto text-xs border-l border-slate-200 select-none whitespace-nowrap">
                      @{`student.${user?.institutionEmailDomain || (user?.email && user.email.includes('@') && user.email.split('@')[1].includes('.') ? user.email.split('@')[1] : 'institution.edu')}`}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Initial Password <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      value={provisionForm.password}
                      onChange={(e) => setProvisionForm({ ...provisionForm, password: e.target.value })}
                      placeholder="Password@123"
                      className="w-full pl-3.5 pr-9 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] font-mono-crypto outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 text-slate-400 hover:text-slate-600 cursor-pointer p-1"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Degree Program / Course <span className="text-rose-600">*</span>
                </label>
                <input
                  required
                  type="text"
                  value={provisionForm.course}
                  onChange={(e) => setProvisionForm({ ...provisionForm, course: e.target.value })}
                  placeholder={`e.g. Bachelor of Technology in ${user?.departmentName || 'Computer Engineering'}`}
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5 h-4 flex items-center whitespace-nowrap">
                    Admission Year
                  </label>
                  <input
                    type="number"
                    value={provisionForm.admissionYear}
                    onChange={(e) => {
                      const adm = parseInt(e.target.value, 10) || 2022;
                      setProvisionForm({ ...provisionForm, admissionYear: adm, graduationYear: adm + 4 });
                    }}
                    className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none font-medium text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5 h-4 flex items-center whitespace-nowrap">
                    Graduation Year
                  </label>
                  <input
                    type="number"
                    value={provisionForm.graduationYear}
                    onChange={(e) => {
                      const grad = parseInt(e.target.value, 10) || 2026;
                      setProvisionForm({ ...provisionForm, graduationYear: grad, admissionYear: grad - 4 });
                    }}
                    className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none font-medium text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5 h-4 flex items-center whitespace-nowrap">
                    CGPA <span className="text-rose-600 ml-0.5">*</span>
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    value={provisionForm.cgpa}
                    onChange={(e) => setProvisionForm({ ...provisionForm, cgpa: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5 h-4 flex items-center whitespace-nowrap">
                    Grade / Division <span className="text-rose-600 ml-0.5">*</span>
                  </label>
                  <input
                    required
                    type="text"
                    value={provisionForm.grade}
                    onChange={(e) => setProvisionForm({ ...provisionForm, grade: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none font-semibold text-slate-800"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowProvisionModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded border border-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={provisioningLoading}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {provisioningLoading ? 'Enrolling...' : 'Confirm Student Enrollment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block mb-1">
                    Workflow Status
                  </span>
                  <StatusBadge status={selectedRequest.status} />
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block mb-1">
                    Submitted On
                  </span>
                  <span className="font-semibold text-slate-800">{formatDateTime(selectedRequest.created_at)}</span>
                </div>
              </div>

              {selectedRequest.verified_at && (
                <div className="p-3.5 bg-emerald-50 rounded border border-emerald-200 space-y-1">
                  <div className="flex items-center gap-1.5 text-emerald-900 font-bold text-xs uppercase tracking-wider">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Department Verification</span>
                  </div>
                  <div className="text-emerald-800 font-semibold text-xs">
                    ✓ Verified by Department Officer
                  </div>
                  <div className="text-[11px] text-emerald-700 font-mono-crypto">
                    {formatDateTime(selectedRequest.verified_at)}
                  </div>
                </div>
              )}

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

      {/* Reject Correction Modal */}
      {rejectingCorrection && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-300 max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-serif-academic text-base font-bold text-rose-700 flex items-center gap-2">
                <XCircle className="w-5 h-5 text-rose-600" />
                Reject Academic Correction
              </h3>
              <button
                onClick={() => setRejectingCorrection(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              State the academic reason for rejecting correction request #{rejectingCorrection.id} for{' '}
              <span className="font-bold text-slate-900">{rejectingCorrection.student_name || rejectingCorrection.proposed_full_name}</span>.
            </p>

            <form onSubmit={handleRejectCorrection} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Rejection Reason <span className="text-rose-600">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={correctionRejectionReason}
                  onChange={(e) => setCorrectionRejectionReason(e.target.value)}
                  placeholder="e.g. Proposed CGPA does not match official semester grade ledger."
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-rose-600 focus:ring-1 focus:ring-rose-600 outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setRejectingCorrection(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded border border-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || !correctionRejectionReason.trim()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading ? 'Rejecting...' : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
