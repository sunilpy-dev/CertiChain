import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { web3Service } from '../services/web3Service';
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
  Download,
  FileText,
  Plus,
  UserPlus,
  Users,
  Blocks,
  ExternalLink,
  Cpu,
  Wallet,
  Check,
} from 'lucide-react';

export const RegistrarPortal = ({ user, currentTab = 'registry' }) => {
  const [activeTab, setActiveTab] = useState(currentTab);
  const [requests, setRequests] = useState([]);
  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [rejectingRequest, setRejectingRequest] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Blockchain Issuance Progress Modal State
  const [blockchainModal, setBlockchainModal] = useState({
    open: false,
    request: null,
    step: 'IDLE', // 'CONNECTING' | 'SIGNING' | 'MINING' | 'VERIFYING' | 'SYNCING' | 'SUCCESS' | 'ERROR'
    message: '',
    txData: null,
    error: null,
  });

  // Student Provisioning Modal State
  const [showProvisionModal, setShowProvisionModal] = useState(false);
  const [provisionForm, setProvisionForm] = useState({
    fullName: '',
    email: '',
    password: 'Password@123',
    rollNumber: '',
    departmentId: '',
    course: 'Bachelor of Engineering in Computer Engineering',
    admissionYear: 2022,
    graduationYear: 2026,
    cgpa: 8.50,
    grade: 'First Class with Distinction',
  });
  const [provisioningLoading, setProvisioningLoading] = useState(false);

  useEffect(() => {
    setActiveTab(currentTab);
    if (currentTab === 'approved') {
      setStatusFilter('ALL');
    } else if (currentTab === 'registry') {
      setStatusFilter('DEPARTMENT_VERIFIED');
    }
  }, [currentTab]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [reqRes, stuRes, deptRes] = await Promise.all([
        api.listCertificateRequests().catch(() => ({ requests: [] })),
        api.listStudents().catch(() => ({ students: [] })),
        api.listDepartments().catch(() => ({ departments: [] })),
      ]);
      setRequests(reqRes?.requests || []);
      setStudents(stuRes?.students || []);
      setDepartments(deptRes?.departments || []);
      if (deptRes?.departments?.length > 0 && !provisionForm.departmentId) {
        setProvisionForm((prev) => ({ ...prev, departmentId: deptRes.departments[0].id }));
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleApprove = async (requestId) => {
    setActionLoading(true);
    setFeedback(null);
    try {
      await api.approveCertificateRequest(requestId);
      setFeedback({
        type: 'success',
        message: 'Degree certificate approved for official issuance! Ready for standardized certificate PDF generation.',
      });
      setSelectedRequest(null);
      fetchData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const handleGenerateCertificate = async (requestId) => {
    setActionLoading(true);
    setFeedback(null);
    try {
      const res = await api.generateCertificate(requestId);
      setFeedback({
        type: 'success',
        message: `Standardized Certificate PDF (${res.certificate?.certificate_id}) generated successfully! Cryptographic SHA-256 registered.`,
      });
      setSelectedRequest(null);
      fetchData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDownloadCertificate = async (certId, rollNumber) => {
    try {
      await api.downloadCertificatePdf(certId, `Certificate-${rollNumber || certId}.pdf`);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleRegisterOnBlockchain = async (req) => {
    setActionLoading(true);
    setFeedback(null);
    setBlockchainModal({
      open: true,
      request: req,
      step: 'CONNECTING',
      message: 'Checking MetaMask wallet and network...',
      txData: null,
      error: null,
    });

    try {
      const certId = req.issued_certificate_id || req.certificate_id;
      let certHash = req.certificate_hash;

      if (!certHash) {
        setBlockchainModal((prev) => ({ ...prev, message: 'Retrieving certificate hash from registry...' }));
        const certRes = await api.getCertificateById(certId);
        certHash = certRes?.certificate?.certificate_hash;
      }

      if (!certHash) {
        throw new Error('Certificate cryptographic SHA-256 hash not found.');
      }

      const txResult = await web3Service.issueCertificateOnChain(
        certId,
        certHash,
        (statusMsg) => {
          setBlockchainModal((prev) => ({
            ...prev,
            message: statusMsg,
            step: statusMsg.includes('signature')
              ? 'SIGNING'
              : statusMsg.includes('Mining') || statusMsg.includes('broadcast')
              ? 'MINING'
              : statusMsg.includes('Verifying')
              ? 'VERIFYING'
              : 'CONNECTING',
          }));
        }
      );

      setBlockchainModal((prev) => ({
        ...prev,
        step: 'SYNCING',
        message: 'Synchronizing on-chain record with institutional registry...',
      }));

      await api.recordBlockchainIssuance(certId, {
        transactionHash: txResult.transactionHash,
        walletAddress: txResult.walletAddress,
        blockNumber: txResult.blockNumber,
        confirmations: 1,
      });

      setBlockchainModal((prev) => ({
        ...prev,
        step: 'SUCCESS',
        message: `Certificate ${certId} successfully registered on blockchain!`,
        txData: txResult,
      }));

      setFeedback({
        type: 'success',
        message: `Degree Certificate (${certId}) successfully registered on Blockchain! Tx: ${txResult.transactionHash.slice(0, 10)}... (Block #${txResult.blockNumber})`,
      });

      fetchData();
    } catch (err) {
      setBlockchainModal((prev) => ({
        ...prev,
        step: 'ERROR',
        error: err.message || 'Blockchain registration failed.',
      }));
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
      fetchData();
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
      await api.provisionStudent(provisionForm);
      setFeedback({
        type: 'success',
        message: `Student ${provisionForm.fullName} (${provisionForm.rollNumber}) provisioned successfully!`,
      });
      setShowProvisionModal(false);
      setProvisionForm({
        fullName: '',
        email: '',
        password: 'Password@123',
        rollNumber: '',
        departmentId: departments[0]?.id || '',
        course: 'Bachelor of Engineering in Computer Engineering',
        admissionYear: 2022,
        graduationYear: 2026,
        cgpa: 8.50,
        grade: 'First Class with Distinction',
      });
      fetchData();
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
      req.department_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.course?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const filteredStudents = students.filter((s) => {
    const sName = s.fullName || s.full_name || '';
    const sRoll = s.rollNumber || s.roll_number || '';
    const sEmail = s.email || '';
    const sDept = s.departmentName || s.department_name || '';
    const sCourse = s.course || '';
    return (
      !searchQuery ||
      sName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sRoll.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sDept.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sCourse.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const awaitingApprovalCount = requests.filter((r) => r.status === 'DEPARTMENT_VERIFIED').length;
  const approvedCount = requests.filter((r) => r.status === 'APPROVED').length;
  const issuedCount = requests.filter((r) => r.status === 'ISSUED').length;
  const totalApprovedAndIssuedCount = approvedCount + issuedCount;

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
            {activeTab === 'students'
              ? 'Student Academic Registry & Provisioning'
              : activeTab === 'approved'
              ? 'Approved & Issued Credentials Registry'
              : 'Degree Issuance & Approval Registry'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {activeTab === 'students'
              ? 'Institutional student enrollment, record management, and initial account provisioning.'
              : activeTab === 'approved'
              ? 'Portfolio of officially approved candidates, generated certificate PDFs, and blockchain-anchored credentials.'
              : 'Executive review of department-verified academic candidates for official degree conferral.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          {activeTab === 'students' && (
            <button
              onClick={() => setShowProvisionModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Provision New Student</span>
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
              Approved & Issued Degrees
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-extrabold text-emerald-600">{totalApprovedAndIssuedCount}</span>
              <span className="text-[11px] text-slate-500 font-medium">
                ({approvedCount} approved • {issuedCount} on-chain)
              </span>
            </div>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-700 rounded border border-emerald-200/60">
            <ShieldCheck className="w-5 h-5" />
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

      {/* View Navigation Switcher */}
      <div className="flex border-b border-slate-200 gap-4 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('registry')}
          className={`pb-2.5 transition-colors border-b-2 cursor-pointer ${
            activeTab === 'registry'
              ? 'border-[#0B192C] text-[#0B192C] font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Approval Registry ({awaitingApprovalCount})
        </button>
        <button
          onClick={() => setActiveTab('approved')}
          className={`pb-2.5 transition-colors border-b-2 cursor-pointer ${
            activeTab === 'approved'
              ? 'border-[#0B192C] text-[#0B192C] font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Approved & Issued Candidates ({totalApprovedAndIssuedCount})
        </button>
        <button
          onClick={() => setActiveTab('students')}
          className={`pb-2.5 transition-colors border-b-2 cursor-pointer ${
            activeTab === 'students'
              ? 'border-[#0B192C] text-[#0B192C] font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Student Registry & Provisioning ({students.length})
        </button>
      </div>

      {/* ======================================================== */}
      {/* 1. STUDENT REGISTRY & PROVISIONING VIEW */}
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
                <p className="text-xs font-semibold">Loading Student Registry...</p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <GraduationCap className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <p className="text-sm font-bold text-slate-700">No students enrolled matching criteria</p>
                <button
                  onClick={() => setShowProvisionModal(true)}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B192C] rounded cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Provision First Student</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                    <tr>
                      <th className="p-4">Student Name & Roll No</th>
                      <th className="p-4">Email</th>
                      <th className="p-4">Department & Course</th>
                      <th className="p-4">Academic Evaluation</th>
                      <th className="p-4">Cohort Timeline</th>
                      <th className="p-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredStudents.map((stu) => {
                      const studentName = stu.fullName || stu.full_name || '—';
                      const rollNumber = stu.rollNumber || stu.roll_number || '—';
                      const departmentName = stu.departmentName || stu.department_name || '—';
                      const admissionYear = stu.admissionYear ?? stu.admission_year ?? '—';
                      const graduationYear = stu.graduationYear ?? stu.graduation_year ?? '—';

                      return (
                        <tr key={stu.id} className="hover:bg-slate-50/75 transition-colors">
                          <td className="p-4">
                            <div className="font-bold text-slate-900 text-sm">{studentName}</div>
                            <div className="font-mono-crypto text-xs text-[#0B192C] font-semibold mt-0.5">
                              {rollNumber}
                            </div>
                          </td>
                          <td className="p-4 text-slate-600 font-mono-crypto">{stu.email}</td>
                          <td className="p-4">
                            <div className="font-semibold text-slate-800">{stu.course}</div>
                            <div className="text-[11px] text-slate-500">{departmentName}</div>
                          </td>
                          <td className="p-4">
                            <div className="font-extrabold text-slate-900">{stu.cgpa} CGPA</div>
                            {stu.grade && (
                              <div className="text-[10px] text-amber-800 font-bold uppercase mt-0.5">
                                {stu.grade}
                              </div>
                            )}
                          </td>
                          <td className="p-4 text-slate-600">
                            {admissionYear} – {graduationYear}
                          </td>
                          <td className="p-4 text-right">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Enrolled
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. APPROVAL REGISTRY & APPROVED CANDIDATES VIEW */}
      {/* ======================================================== */}
      {(activeTab === 'registry' || activeTab === 'approved') && (
        <>
          {/* Phase 5 Preparation Callout Banner */}
          <div className="bg-blue-50/60 p-4 rounded-lg border border-blue-200 text-xs text-slate-700 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <span className="font-bold text-[#0B192C] block">
                Standardized Certificate PDF Issuance:
              </span>
              Approved requests produce a high-fidelity diploma PDF with embedded QR verification code and deterministic SHA-256 registered on the ledger.
            </div>
          </div>

          {/* Filter Tabs & Search */}
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
            <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
              {[
                { id: 'ALL', label: 'All Candidates' },
                { id: 'DEPARTMENT_VERIFIED', label: `Awaiting Approval (${awaitingApprovalCount})` },
                { id: 'APPROVED', label: `Approved (${approvedCount})` },
                { id: 'ISSUED', label: `Blockchain Registered (${issuedCount})` },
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

          {/* Requests Container: Desktop Table */}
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
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                    <tr>
                      <th className="p-4">Candidate & Roll No</th>
                      <th className="p-4">Department & Program</th>
                      <th className="p-4">Academic Evaluation</th>
                      <th className="p-4">Lifecycle Milestone & Timestamp</th>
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
                          {req.status === 'ISSUED' ? (
                            <div className="text-purple-900 flex items-center gap-1.5 font-semibold text-xs">
                              <Blocks className="w-4 h-4 text-purple-600 shrink-0" />
                              <div>
                                <span>Issued on Blockchain</span>
                                <div className="text-[11px] text-slate-500 font-normal">
                                  {req.certificate_issued_at || req.tx_confirmed_at
                                    ? new Date(req.certificate_issued_at || req.tx_confirmed_at).toLocaleString()
                                    : req.approved_at
                                    ? new Date(req.approved_at).toLocaleDateString()
                                    : 'Confirmed'}
                                </div>
                              </div>
                            </div>
                          ) : req.status === 'APPROVED' ? (
                            <div className="text-emerald-900 flex items-center gap-1.5 font-semibold text-xs">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              <div>
                                <span>Approved by Registrar</span>
                                <div className="text-[11px] text-slate-500 font-normal">
                                  {req.approved_at ? new Date(req.approved_at).toLocaleString() : 'Approved'}
                                </div>
                              </div>
                            </div>
                          ) : req.verified_at ? (
                            <div className="text-blue-900 flex items-center gap-1.5 font-semibold text-xs">
                              <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                              <div>
                                <span>Dept Verified</span>
                                <div className="text-[11px] text-slate-500 font-normal">
                                  {new Date(req.verified_at).toLocaleString()}
                                </div>
                              </div>
                            </div>
                          ) : req.status === 'REJECTED' ? (
                            <div className="text-rose-900 flex items-center gap-1.5 font-semibold text-xs">
                              <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                              <div>
                                <span>Request Rejected</span>
                                <div className="text-[11px] text-slate-500 font-normal">
                                  {req.updated_at ? new Date(req.updated_at).toLocaleDateString() : 'Concluded'}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="text-slate-500 text-xs">
                              <div>Requested</div>
                              <div className="text-[11px] text-slate-400">
                                {req.created_at ? new Date(req.created_at).toLocaleDateString() : 'Pending'}
                              </div>
                            </div>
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
                          ) : req.status === 'APPROVED' ? (
                            <div className="flex items-center justify-end gap-2">
                              {req.certificate_id || req.issued_certificate_id ? (
                                <>
                                  <button
                                    onClick={() => handleRegisterOnBlockchain(req)}
                                    disabled={actionLoading}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs text-white bg-purple-900 hover:bg-purple-800 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                                    title="Register Cryptographic Proof on Blockchain"
                                  >
                                    <Blocks className="w-3.5 h-3.5 text-purple-300" />
                                    <span>Register on Blockchain</span>
                                  </button>
                                  <button
                                    onClick={() => handleDownloadCertificate(req.certificate_id || req.issued_certificate_id, req.roll_number)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 transition-colors cursor-pointer"
                                    title="Download Generated Certificate PDF"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Download PDF</span>
                                  </button>
                                </>
                              ) : (
                                <button
                                  onClick={() => handleGenerateCertificate(req.id)}
                                  disabled={actionLoading}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs text-white bg-[#0B192C] hover:bg-[#1E3E62] transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                                  title="Generate Official Diploma PDF"
                                >
                                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                                  <span>Generate PDF</span>
                                </button>
                              )}
                              <button
                                onClick={() => setSelectedRequest(req)}
                                className="p-1.5 text-slate-500 hover:text-slate-800 rounded hover:bg-slate-100 cursor-pointer"
                                title="Inspect Details"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </div>
                          ) : req.status === 'ISSUED' ? (
                            <div className="flex items-center justify-end gap-2">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-bold text-[11px] text-purple-900 bg-purple-50 border border-purple-200 shadow-2xs">
                                <Blocks className="w-3.5 h-3.5 text-purple-600" />
                                <span>Blockchain Registered</span>
                              </span>
                              <button
                                onClick={() => handleDownloadCertificate(req.issued_certificate_id || req.certificate_id || req.id, req.roll_number)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 transition-colors cursor-pointer"
                                title="Download Officially Issued Certificate PDF"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Download PDF</span>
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
            )}
          </div>
        </>
      )}

      {/* Provision Student Modal */}
      {showProvisionModal && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-300 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#0B192C]" />
                <h3 className="font-serif-academic text-lg font-bold text-[#0B192C]">
                  Provision New Student Account
                </h3>
              </div>
              <button
                onClick={() => setShowProvisionModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleProvisionStudent} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Student Full Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={provisionForm.fullName}
                    onChange={(e) => setProvisionForm({ ...provisionForm, fullName: e.target.value })}
                    placeholder="e.g. Priya Sharma"
                    className="w-full px-3 py-2 rounded border border-slate-300 focus:border-[#0B192C] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    University Roll Number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={provisionForm.rollNumber}
                    onChange={(e) => setProvisionForm({ ...provisionForm, rollNumber: e.target.value })}
                    placeholder="e.g. 2022-CSE-088"
                    className="w-full px-3 py-2 rounded border border-slate-300 focus:border-[#0B192C] font-mono-crypto outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Student Email <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={provisionForm.email}
                    onChange={(e) => setProvisionForm({ ...provisionForm, email: e.target.value })}
                    placeholder="e.g. priya.sharma@student.nit.local"
                    className="w-full px-3 py-2 rounded border border-slate-300 focus:border-[#0B192C] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Initial Password <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={provisionForm.password}
                    onChange={(e) => setProvisionForm({ ...provisionForm, password: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-slate-300 focus:border-[#0B192C] font-mono-crypto outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Department <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={provisionForm.departmentId}
                  onChange={(e) => setProvisionForm({ ...provisionForm, departmentId: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-slate-300 focus:border-[#0B192C] outline-none bg-white"
                >
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Degree Course / Program
                </label>
                <input
                  type="text"
                  required
                  value={provisionForm.course}
                  onChange={(e) => setProvisionForm({ ...provisionForm, course: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-slate-300 focus:border-[#0B192C] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Admission Year
                  </label>
                  <input
                    type="number"
                    value={provisionForm.admissionYear}
                    onChange={(e) => setProvisionForm({ ...provisionForm, admissionYear: parseInt(e.target.value) || 2022 })}
                    className="w-full px-3 py-2 rounded border border-slate-300 focus:border-[#0B192C] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Graduation Year
                  </label>
                  <input
                    type="number"
                    value={provisionForm.graduationYear}
                    onChange={(e) => setProvisionForm({ ...provisionForm, graduationYear: parseInt(e.target.value) || 2026 })}
                    className="w-full px-3 py-2 rounded border border-slate-300 focus:border-[#0B192C] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    CGPA
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={provisionForm.cgpa}
                    onChange={(e) => setProvisionForm({ ...provisionForm, cgpa: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded border border-slate-300 focus:border-[#0B192C] outline-none font-bold"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Grade
                  </label>
                  <input
                    type="text"
                    value={provisionForm.grade}
                    onChange={(e) => setProvisionForm({ ...provisionForm, grade: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-slate-300 focus:border-[#0B192C] outline-none font-semibold"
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
                  className="px-4 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {provisioningLoading ? 'Enrolling...' : 'Enroll & Provision Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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

              {/* Certificate Lifecycle Timeline */}
              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-3">
                <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#0B192C]" />
                  <span>Certificate Lifecycle Timeline</span>
                </div>

                <div className="space-y-2.5 text-xs">
                  {/* Step 1: Request Submitted */}
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-slate-800">1. Request Submitted</div>
                      <div className="text-[11px] text-slate-500">
                        {selectedRequest.created_at ? new Date(selectedRequest.created_at).toLocaleString() : '—'}
                      </div>
                    </div>
                  </div>

                  {/* Step 2: Department Verification */}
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

                  {/* Step 3: Registrar Approval */}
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
                          ? 'Awaiting Registrar Approval'
                          : 'Pending prerequisites'}
                      </div>
                    </div>
                  </div>

                  {/* Step 4: PDF Generated */}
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
                          ? 'Ready for PDF generation'
                          : 'Pending approval'}
                      </div>
                    </div>
                  </div>

                  {/* Step 5: Blockchain Registration */}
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
                            : selectedRequest.updated_at
                            ? new Date(selectedRequest.updated_at).toLocaleString()
                            : 'Confirmed on Blockchain'
                          : (selectedRequest.certificate_id || selectedRequest.issued_certificate_id)
                          ? 'Ready for MetaMask Blockchain Issuance'
                          : 'Pending PDF generation'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cryptographic & Blockchain Fingerprint Info */}
              {(selectedRequest.certificate_id || selectedRequest.issued_certificate_id) && (
                <div className="p-3.5 bg-slate-900 rounded text-slate-100 space-y-2 border border-slate-700">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Cryptographic Diploma Record
                    </span>
                    <span className="font-mono-crypto text-[11px] font-bold text-slate-200">
                      {selectedRequest.issued_certificate_id || selectedRequest.certificate_id}
                    </span>
                  </div>

                  {selectedRequest.certificate_hash && (
                    <div className="text-[10px] font-mono-crypto text-slate-400 break-all">
                      <span className="text-slate-500 font-bold block">SHA-256 PDF Hash:</span>
                      0x{selectedRequest.certificate_hash.toLowerCase()}
                    </div>
                  )}

                  {selectedRequest.transaction_hash && (
                    <div className="pt-2 border-t border-slate-800 text-[10px] font-mono-crypto text-purple-300 space-y-0.5">
                      <div className="flex items-center gap-1 text-purple-400 font-bold">
                        <Blocks className="w-3 h-3" />
                        <span>Hardhat Blockchain Issuance Proof</span>
                      </div>
                      <div className="break-all"><span className="text-slate-400">Tx:</span> {selectedRequest.transaction_hash}</div>
                      <div><span className="text-slate-400">Block:</span> #{selectedRequest.block_number}</div>
                    </div>
                  )}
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
              ) : selectedRequest.status === 'APPROVED' ? (
                <div className="flex gap-2">
                  {selectedRequest.certificate_id || selectedRequest.issued_certificate_id ? (
                    <>
                      <button
                        onClick={() => {
                          const reqToIssue = selectedRequest;
                          setSelectedRequest(null);
                          handleRegisterOnBlockchain(reqToIssue);
                        }}
                        disabled={actionLoading}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-purple-900 hover:bg-purple-800 rounded shadow-xs cursor-pointer"
                      >
                        <Blocks className="w-3.5 h-3.5 text-purple-300" />
                        <span>Register on Blockchain</span>
                      </button>
                      <button
                        onClick={() => handleDownloadCertificate(selectedRequest.certificate_id || selectedRequest.issued_certificate_id, selectedRequest.roll_number)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded shadow-xs cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download PDF</span>
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => handleGenerateCertificate(selectedRequest.id)}
                      disabled={actionLoading}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>Generate Certificate PDF</span>
                    </button>
                  )}
                </div>
              ) : selectedRequest.status === 'ISSUED' ? (
                <div className="flex gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded font-bold text-xs text-purple-900 bg-purple-50 border border-purple-200">
                    <Blocks className="w-3.5 h-3.5 text-purple-700" />
                    <span>Blockchain Registered</span>
                  </span>
                  <button
                    onClick={() => handleDownloadCertificate(selectedRequest.issued_certificate_id || selectedRequest.certificate_id || selectedRequest.id, selectedRequest.roll_number)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded shadow-xs cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download PDF</span>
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

      {/* Blockchain Issuance Progress Modal */}
      {blockchainModal.open && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-purple-200 max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Blocks className="w-5 h-5 text-purple-700" />
                <h3 className="font-serif-academic text-lg font-bold text-[#0B192C]">
                  Blockchain Certificate Issuance
                </h3>
              </div>
              {blockchainModal.step === 'SUCCESS' || blockchainModal.step === 'ERROR' ? (
                <button
                  onClick={() => setBlockchainModal((prev) => ({ ...prev, open: false }))}
                  className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
                >
                  ✕
                </button>
              ) : null}
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-purple-50/60 rounded border border-purple-100 space-y-1">
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>Candidate:</span>
                  <span className="font-bold text-slate-800">{blockchainModal.request?.student_name}</span>
                </div>
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>Certificate ID:</span>
                  <span className="font-mono-crypto font-bold text-purple-900">
                    {blockchainModal.request?.issued_certificate_id || blockchainModal.request?.certificate_id}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>Network:</span>
                  <span className="font-semibold text-slate-700">Hardhat Localhost (Chain ID 31337)</span>
                </div>
              </div>

              {/* Progress Steps Timeline */}
              <div className="space-y-2 py-2">
                <div className="flex items-center gap-2.5">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    blockchainModal.step === 'CONNECTING' ? 'bg-purple-600 text-white animate-pulse' :
                    ['SIGNING', 'MINING', 'VERIFYING', 'SYNCING', 'SUCCESS'].includes(blockchainModal.step) ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                  }`}>
                    {['SIGNING', 'MINING', 'VERIFYING', 'SYNCING', 'SUCCESS'].includes(blockchainModal.step) ? '✓' : '1'}
                  </div>
                  <span className={['CONNECTING', 'SIGNING', 'MINING', 'VERIFYING', 'SYNCING', 'SUCCESS'].includes(blockchainModal.step) ? 'font-bold text-slate-900' : 'text-slate-400'}>
                    Wallet & Network Verification
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    blockchainModal.step === 'SIGNING' ? 'bg-purple-600 text-white animate-pulse' :
                    ['MINING', 'VERIFYING', 'SYNCING', 'SUCCESS'].includes(blockchainModal.step) ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                  }`}>
                    {['MINING', 'VERIFYING', 'SYNCING', 'SUCCESS'].includes(blockchainModal.step) ? '✓' : '2'}
                  </div>
                  <span className={['SIGNING', 'MINING', 'VERIFYING', 'SYNCING', 'SUCCESS'].includes(blockchainModal.step) ? 'font-bold text-slate-900' : 'text-slate-400'}>
                    MetaMask Transaction Signature
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    blockchainModal.step === 'MINING' ? 'bg-purple-600 text-white animate-pulse' :
                    ['VERIFYING', 'SYNCING', 'SUCCESS'].includes(blockchainModal.step) ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                  }`}>
                    {['VERIFYING', 'SYNCING', 'SUCCESS'].includes(blockchainModal.step) ? '✓' : '3'}
                  </div>
                  <span className={['MINING', 'VERIFYING', 'SYNCING', 'SUCCESS'].includes(blockchainModal.step) ? 'font-bold text-slate-900' : 'text-slate-400'}>
                    Block Mining (1 Confirmation)
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    blockchainModal.step === 'VERIFYING' || blockchainModal.step === 'SYNCING' ? 'bg-purple-600 text-white animate-pulse' :
                    blockchainModal.step === 'SUCCESS' ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                  }`}>
                    {blockchainModal.step === 'SUCCESS' ? '✓' : '4'}
                  </div>
                  <span className={['VERIFYING', 'SYNCING', 'SUCCESS'].includes(blockchainModal.step) ? 'font-bold text-slate-900' : 'text-slate-400'}>
                    Read-Back Verification & Registry Sync
                  </span>
                </div>
              </div>

              {/* Status Message Banner */}
              {blockchainModal.step !== 'SUCCESS' && blockchainModal.step !== 'ERROR' && (
                <div className="p-3 bg-slate-50 rounded border border-slate-200 flex items-center gap-2 text-slate-700">
                  <RefreshCw className="w-4 h-4 animate-spin text-purple-700 shrink-0" />
                  <span className="leading-snug">{blockchainModal.message}</span>
                </div>
              )}

              {blockchainModal.step === 'SUCCESS' && (
                <div className="p-3.5 bg-emerald-50 rounded border border-emerald-200 space-y-2 text-emerald-950">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Registration Confirmed On-Chain!</span>
                  </div>
                  <div className="font-mono-crypto text-[11px] space-y-1 text-emerald-900">
                    <div className="break-all"><span className="font-bold">Tx Hash:</span> {blockchainModal.txData?.transactionHash}</div>
                    <div><span className="font-bold">Block:</span> #{blockchainModal.txData?.blockNumber}</div>
                    <div className="break-all"><span className="font-bold">Signer:</span> {blockchainModal.txData?.walletAddress}</div>
                  </div>
                </div>
              )}

              {blockchainModal.step === 'ERROR' && (
                <div className="p-3.5 bg-rose-50 rounded border border-rose-200 text-rose-900 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-rose-800">
                    <AlertCircle className="w-4 h-4 text-rose-600" />
                    <span>Transaction Failed</span>
                  </div>
                  <p className="text-[11px] leading-relaxed">{blockchainModal.error}</p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setBlockchainModal((prev) => ({ ...prev, open: false }))}
                disabled={!['SUCCESS', 'ERROR'].includes(blockchainModal.step)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
              >
                {blockchainModal.step === 'SUCCESS' ? 'Done' : 'Dismiss'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
