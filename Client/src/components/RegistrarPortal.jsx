import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { web3Service, formatWeb3Error } from '../services/web3Service';
import { StatusBadge } from './StatusBadge';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  AlertTriangle,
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
  Link2,
  Copy,
  Check,
  Eye,
  EyeOff,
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
  const [certDetails, setCertDetails] = useState(null);
  const [certLoading, setCertLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);
  const [rejectingRequest, setRejectingRequest] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [issuingRequestId, setIssuingRequestId] = useState(null);
  const [unrecordedTxs, setUnrecordedTxs] = useState({});
  const [feedback, setFeedback] = useState(null);

  // Phase 10.0.2: Wallet Mismatch Modal State
  const [walletMismatch, setWalletMismatch] = useState(null);

  // Student Provisioning Modal State
  const [showProvisionModal, setShowProvisionModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [provisionEmailLocal, setProvisionEmailLocal] = useState('');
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
      setStatusFilter('APPROVED');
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

  useEffect(() => {
    if (!selectedRequest) {
      setCertDetails(null);
      return;
    }
    const certLookupId = selectedRequest.certificate_id || selectedRequest.issued_certificate_id;
    if (selectedRequest.status === 'ISSUED' && certLookupId) {
      setCertLoading(true);
      api.getCertificateById(certLookupId)
        .then((res) => {
          setCertDetails(res?.certificate || null);
        })
        .catch(() => {
          setCertDetails(null);
        })
        .finally(() => {
          setCertLoading(false);
        });
    } else {
      setCertDetails(null);
    }
  }, [selectedRequest]);

  const handleCopy = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(String(text));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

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

  const handleRegisterBlockchain = async (request) => {
    if (!request || actionLoading) return;
    const certLookupId = request.certificate_id || request.issued_certificate_id;
    const correlationId = `reg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    console.log(`[DIAGNOSTIC][CID:${correlationId}][REQ:${request.id}] START handleRegisterBlockchain()`, {
      requestId: request.id,
      studentName: request.student_name,
      rollNumber: request.roll_number,
      certLookupId,
      existingUnrecordedTx: unrecordedTxs[request.id],
    });

    if (!certLookupId) {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][REQ:${request.id}] FAILURE - Certificate not yet generated`);
      setFeedback({
        type: 'error',
        message: 'Certificate must be generated before it can be registered on the blockchain.',
      });
      return;
    }

    setActionLoading(true);
    setIssuingRequestId(request.id);
    setFeedback(null);

    let txHashToRecord = unrecordedTxs[request.id]?.transactionHash;
    let actualCertId = unrecordedTxs[request.id]?.certificateId;

    try {
      // 1. If no unrecorded confirmed transaction hash exists from prior attempt, execute on-chain
      if (!txHashToRecord) {
        console.log(`[DIAGNOSTIC][CID:${correlationId}][REQ:${request.id}] Fetching certificate details for issuance...`);
        const certRes = await api.getCertificateById(certLookupId);
        const cert = certRes?.certificate;
        if (!cert || !cert.certificate_id || !cert.certificate_hash) {
          console.error(`[DIAGNOSTIC][CID:${correlationId}][REQ:${request.id}] FAILURE - Certificate record or hash missing`, certRes);
          throw new Error('Authoritative certificate record or cryptographic hash not found.');
        }

        // Phase 10.0.2: Institutional Issuer-Wallet Enforcement & Mismatch Pre-Check
        const registeredWallet = cert.institution_wallet;
        if (!registeredWallet) {
          setFeedback({
            type: 'error',
            message: 'Target institution does not have a registered authorized issuer wallet configured. Please contact the Platform Administrator.',
          });
          return;
        }

        // Pre-check currently connected MetaMask account before initiating gas transaction
        let connectedAccount = await web3Service.getConnectedAccount();
        if (!connectedAccount) {
          try {
            connectedAccount = await web3Service.connectWallet();
          } catch (connErr) {
            setFeedback({
              type: 'error',
              message: 'Please connect your MetaMask wallet to proceed with blockchain issuance.',
            });
            return;
          }
        }

        if (connectedAccount && registeredWallet) {
          if (connectedAccount.toLowerCase() !== registeredWallet.toLowerCase()) {
            setWalletMismatch({
              isOpen: true,
              registeredWallet,
              connectedWallet: connectedAccount,
              certId: cert.certificate_id,
              requestId: request.id,
            });
            return;
          }
        }

        actualCertId = cert.certificate_id;

        console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${actualCertId}] Calling web3Service.issueCertificate()...`);
        // Execute on-chain issuance via MetaMask
        const txResult = await web3Service.issueCertificate(
          cert.certificate_id,
          cert.certificate_hash
        );

        console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${actualCertId}][TX:${txResult.transactionHash}] SUCCESS from web3Service.issueCertificate():`, txResult);

        txHashToRecord = txResult.transactionHash;

        // Retain unrecorded transaction in local memory to allow safe retry if backend sync fails
        setUnrecordedTxs((prev) => ({
          ...prev,
          [request.id]: {
            transactionHash: txResult.transactionHash,
            certificateId: cert.certificate_id,
            blockNumber: txResult.blockNumber,
          },
        }));
      } else {
        console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${actualCertId}][TX:${txHashToRecord}] Reusing previously confirmed transaction hash for backend sync retry`);
      }

      // 2. Record & verify transaction with backend
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${actualCertId || certLookupId}][TX:${txHashToRecord}] START api.recordBlockchainTransaction()...`);
      const recordRes = await api.recordBlockchainTransaction(actualCertId || certLookupId, {
        transactionHash: txHashToRecord,
      });
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${actualCertId || certLookupId}][TX:${txHashToRecord}] SUCCESS api.recordBlockchainTransaction():`, recordRes);

      // Clear unrecorded transaction on success
      setUnrecordedTxs((prev) => {
        const next = { ...prev };
        delete next[request.id];
        return next;
      });

      setFeedback({
        type: 'success',
        message: `Certificate (${actualCertId || certLookupId}) successfully issued and recorded on the blockchain! (Tx: ${txHashToRecord.slice(0, 10)}...)`,
      });

      setSelectedRequest(null);
      await fetchData();
    } catch (err) {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${actualCertId || certLookupId}][TX:${txHashToRecord || 'NONE'}] FAILURE in handleRegisterBlockchain():`, {
        errorMessage: err.message,
        errorCode: err.code,
        txHashToRecord,
        wasRecordedCalled: Boolean(txHashToRecord),
      });

      if (txHashToRecord) {
        setFeedback({
          type: 'error',
          message: `Blockchain transaction confirmed on-chain (Tx: ${txHashToRecord.slice(0, 10)}...), but backend recording failed: ${err.message}. Click "Sync Blockchain State" to retry without creating another transaction.`,
        });
      } else {
        const formatted = formatWeb3Error(err);
        setFeedback({
          type: 'error',
          message: formatted.message || 'Blockchain transaction failed.',
        });
      }
    } finally {
      setActionLoading(false);
      setIssuingRequestId(null);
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
      const cleanLocal = provisionEmailLocal.trim().replace(/^@+/, '').split('@')[0];
      if (!cleanLocal) {
        setFeedback({ type: 'error', message: 'Please enter a valid student email username.' });
        setProvisioningLoading(false);
        return;
      }
      if (provisionForm.graduationYear < provisionForm.admissionYear) {
        setFeedback({ type: 'error', message: 'Graduation year cannot be earlier than admission year.' });
        setProvisioningLoading(false);
        return;
      }

      const baseDomain = user?.institutionEmailDomain || 'nit.local';
      const studentDomain = `student.${baseDomain}`;
      const fullEmail = `${cleanLocal}@${studentDomain}`.toLowerCase();

      await api.provisionStudent({
        ...provisionForm,
        email: fullEmail,
      });
      setFeedback({
        type: 'success',
        message: `Student ${provisionForm.fullName} (${provisionForm.rollNumber}) provisioned successfully!`,
      });
      setShowProvisionModal(false);
      setProvisionEmailLocal('');
      const defaultDept = departments[0];
      setProvisionForm({
        fullName: '',
        email: '',
        password: 'Password@123',
        rollNumber: '',
        departmentId: defaultDept?.id || '',
        course: defaultDept ? `Bachelor of Technology in ${defaultDept.name}` : 'Bachelor of Technology in Computer Engineering',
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
              ? 'Approved Candidates Registry'
              : 'Degree Issuance & Approval Registry'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {activeTab === 'students'
              ? 'Institutional student enrollment, record management, and initial account provisioning.'
              : activeTab === 'approved'
              ? 'Archive of approved candidates and generated certificate PDF credentials.'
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
              Approved Degrees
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
          Approved Candidates ({approvedCount})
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
              <>
                {/* Desktop Table (Hidden on mobile <768px) */}
                <div className="hidden md:block overflow-x-auto">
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

                {/* Mobile Card Layout (Visible only on mobile <768px) */}
                <div className="md:hidden divide-y divide-slate-200">
                  {filteredStudents.map((stu) => {
                    const studentName = stu.fullName || stu.full_name || '—';
                    const rollNumber = stu.rollNumber || stu.roll_number || '—';
                    const departmentName = stu.departmentName || stu.department_name || '—';
                    const admissionYear = stu.admissionYear ?? stu.admission_year ?? '—';
                    const graduationYear = stu.graduationYear ?? stu.graduation_year ?? '—';

                    return (
                      <div key={stu.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900 text-sm">{studentName}</div>
                            <div className="font-mono-crypto text-xs text-[#0B192C] font-semibold mt-0.5">
                              {rollNumber}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono-crypto mt-0.5">{stu.email}</div>
                          </div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Enrolled
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded border border-slate-200/80">
                          <div>
                            <span className="text-slate-400 text-[10px] font-bold block">Course & Dept</span>
                            <span className="text-slate-800 font-semibold truncate block">{stu.course}</span>
                            <span className="text-slate-500 text-[10px] truncate block">{departmentName}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] font-bold block">Academic Performance</span>
                            <span className="font-bold text-slate-900">{stu.cgpa} CGPA</span>
                            {stu.grade && (
                              <span className="text-slate-600 text-[10px] block truncate">{stu.grade}</span>
                            )}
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
          <div className="bg-white p-3.5 sm:p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
            {/* Desktop Filter Pills */}
            <div className="hidden md:flex items-center gap-1.5 w-auto overflow-x-auto pb-1 md:pb-0">
              {[
                { id: 'ALL', label: 'All Candidates' },
                { id: 'DEPARTMENT_VERIFIED', label: `Awaiting Approval (${awaitingApprovalCount})` },
                { id: 'APPROVED', label: `Approved (${approvedCount})` },
                { id: 'ISSUED', label: `Issued (${issuedCount})` },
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

            {/* Mobile Filter Dropdown */}
            <div className="md:hidden w-full">
              <label htmlFor="registrar-status-filter" className="sr-only">
                Filter Candidates by Status
              </label>
              <select
                id="registrar-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold rounded border border-slate-300 bg-slate-50 text-slate-800 focus:border-[#0B192C] outline-none"
              >
                <option value="ALL">All Candidates ({requests.length})</option>
                <option value="DEPARTMENT_VERIFIED">Awaiting Approval ({awaitingApprovalCount})</option>
                <option value="APPROVED">Approved ({approvedCount})</option>
                <option value="ISSUED">Issued ({issuedCount})</option>
                <option value="PENDING_VERIFICATION">Pending Dept Review</option>
                <option value="REJECTED">Rejected</option>
              </select>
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
                                  onClick={() => setSelectedRequest(req)}
                                  className="px-3 py-1.5 rounded font-semibold text-xs text-slate-700 hover:bg-slate-100 border border-slate-300 transition-colors cursor-pointer"
                                >
                                  View Details
                                </button>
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
                              </div>
                            ) : req.status === 'APPROVED' ? (
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => setSelectedRequest(req)}
                                  className="px-3 py-1.5 rounded font-semibold text-xs text-slate-700 hover:bg-slate-100 border border-slate-300 transition-colors cursor-pointer"
                                >
                                  View Details
                                </button>
                                {req.certificate_id || req.issued_certificate_id ? (
                                  <>
                                    <button
                                      onClick={() => handleDownloadCertificate(req.certificate_id || req.issued_certificate_id, req.roll_number)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 transition-colors cursor-pointer"
                                      title="Download Generated Certificate PDF"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                      <span>Download PDF</span>
                                    </button>
                                    <button
                                      onClick={() => handleRegisterBlockchain(req)}
                                      disabled={actionLoading}
                                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded font-bold text-xs text-white bg-purple-700 hover:bg-purple-800 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                                      title={unrecordedTxs[req.id] ? "Sync Confirmed Transaction with Backend" : "Register Certificate on Blockchain"}
                                    >
                                      {issuingRequestId === req.id ? (
                                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Link2 className="w-3.5 h-3.5 text-purple-200" />
                                      )}
                                      <span>{issuingRequestId === req.id ? (unrecordedTxs[req.id] ? 'Syncing...' : 'Registering...') : (unrecordedTxs[req.id] ? 'Sync Blockchain State' : 'Register on Blockchain')}</span>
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
                              </div>
                            ) : req.status === 'ISSUED' ? (
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => setSelectedRequest(req)}
                                  className="px-3 py-1.5 rounded font-semibold text-xs text-slate-700 hover:bg-slate-100 border border-slate-300 transition-colors cursor-pointer"
                                >
                                  View Details
                                </button>
                                {req.certificate_id || req.issued_certificate_id ? (
                                  <button
                                    onClick={() => handleDownloadCertificate(req.certificate_id || req.issued_certificate_id, req.roll_number)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 transition-colors cursor-pointer"
                                    title="Download Generated Certificate PDF"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Download PDF</span>
                                  </button>
                                ) : null}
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
                          <span className="text-slate-400 text-[10px] font-bold block">Program</span>
                          <span className="text-slate-800 font-semibold truncate block">{req.course}</span>
                          <span className="text-slate-500 text-[10px] truncate block">{req.department_name}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 text-[10px] font-bold block">Academic Evaluation</span>
                          <span className="font-bold text-slate-900">{req.cgpa} CGPA {req.grade && `(${req.grade})`}</span>
                          <span className="text-emerald-700 text-[10px] font-semibold block mt-0.5">
                            {req.verified_at ? `Verified ${new Date(req.verified_at).toLocaleDateString()}` : 'Pending Dept'}
                          </span>
                        </div>
                      </div>

                      {req.request_reason && (
                        <div className="text-xs text-slate-600 bg-white p-2 rounded border border-slate-100">
                          <span className="text-[10px] font-bold text-slate-400 block uppercase">Student Reason:</span>
                          <p className="line-clamp-2">{req.request_reason}</p>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <span className="text-[11px] text-slate-400">
                          {new Date(req.created_at).toLocaleDateString()}
                        </span>

                        {req.status === 'DEPARTMENT_VERIFIED' ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => setSelectedRequest(req)}
                              className="px-2.5 py-1.5 rounded font-semibold text-xs text-slate-700 hover:bg-slate-100 border border-slate-300 transition-colors cursor-pointer"
                            >
                              View Details
                            </button>
                            <button
                              onClick={() => handleApprove(req.id)}
                              disabled={actionLoading}
                              className="px-3 py-1.5 rounded font-bold text-xs text-white bg-[#0B192C] hover:bg-[#1E3E62] transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                            >
                              Approve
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
                        ) : req.status === 'APPROVED' ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => setSelectedRequest(req)}
                              className="px-2.5 py-1.5 rounded font-semibold text-xs text-slate-700 hover:bg-slate-100 border border-slate-300 transition-colors cursor-pointer"
                            >
                              View Details
                            </button>
                            {req.certificate_id || req.issued_certificate_id ? (
                              <>
                                <button
                                  onClick={() => handleDownloadCertificate(req.certificate_id || req.issued_certificate_id, req.roll_number)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 transition-colors cursor-pointer"
                                  title="Download PDF"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download PDF</span>
                                </button>
                                <button
                                  onClick={() => handleRegisterBlockchain(req)}
                                  disabled={actionLoading}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs text-white bg-purple-700 hover:bg-purple-800 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                                  title={unrecordedTxs[req.id] ? "Sync Confirmed Transaction with Backend" : "Register Certificate on Blockchain"}
                                >
                                  {issuingRequestId === req.id ? (
                                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Link2 className="w-3.5 h-3.5 text-purple-200" />
                                  )}
                                  <span>{issuingRequestId === req.id ? (unrecordedTxs[req.id] ? 'Syncing...' : 'Registering...') : (unrecordedTxs[req.id] ? 'Sync Blockchain State' : 'Register on Blockchain')}</span>
                                </button>
                              </>
                            ) : (
                              <button
                                onClick={() => handleGenerateCertificate(req.id)}
                                disabled={actionLoading}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs text-white bg-[#0B192C] hover:bg-[#1E3E62] transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                                title="Generate PDF"
                              >
                                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                                <span>Generate PDF</span>
                              </button>
                            )}
                          </div>
                        ) : req.status === 'ISSUED' ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => setSelectedRequest(req)}
                              className="px-2.5 py-1.5 rounded font-semibold text-xs text-slate-700 hover:bg-slate-100 border border-slate-300 transition-colors cursor-pointer"
                            >
                              View Details
                            </button>
                            {req.certificate_id || req.issued_certificate_id ? (
                              <button
                                onClick={() => handleDownloadCertificate(req.certificate_id || req.issued_certificate_id, req.roll_number)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 transition-colors cursor-pointer"
                                title="Download PDF"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Download PDF</span>
                              </button>
                            ) : null}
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
                    onChange={(e) => setProvisionForm({ ...provisionForm, rollNumber: e.target.value.toUpperCase() })}
                    placeholder="e.g. 2022-CSE-088"
                    className="w-full px-3 py-2 rounded border border-slate-300 focus:border-[#0B192C] font-mono-crypto uppercase outline-none"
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
                      type="text"
                      required
                      value={provisionEmailLocal}
                      onChange={(e) => setProvisionEmailLocal(e.target.value.replace(/^@+/, '').split('@')[0])}
                      placeholder="e.g. sunil"
                      className="w-full px-3 py-2 text-xs outline-none bg-transparent font-mono-crypto"
                    />
                    <span className="px-2.5 py-2 bg-slate-100 text-slate-600 font-mono-crypto text-xs border-l border-slate-200 select-none whitespace-nowrap">
                      @student.{user?.institutionEmailDomain || 'nit.local'}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Initial Password <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={provisionForm.password}
                      onChange={(e) => setProvisionForm({ ...provisionForm, password: e.target.value })}
                      className="w-full pl-3 pr-9 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] font-mono-crypto outline-none"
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
                  Department <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={provisionForm.departmentId}
                  onChange={(e) => {
                    const newDeptId = e.target.value;
                    const selectedDept = departments.find((d) => d.id === newDeptId);
                    setProvisionForm({
                      ...provisionForm,
                      departmentId: newDeptId,
                      course: selectedDept ? `Bachelor of Technology in ${selectedDept.name}` : provisionForm.course,
                    });
                  }}
                  className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none bg-white font-medium text-slate-800"
                >
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Degree Course / Program <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={provisionForm.course}
                  onChange={(e) => setProvisionForm({ ...provisionForm, course: e.target.value })}
                  placeholder="e.g. Bachelor of Technology in Computer Engineering"
                  className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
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
                    onChange={(e) => setProvisionForm({ ...provisionForm, admissionYear: parseInt(e.target.value, 10) || 2022 })}
                    className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none font-medium text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5 h-4 flex items-center whitespace-nowrap">
                    Graduation Year
                  </label>
                  <input
                    type="number"
                    min={provisionForm.admissionYear}
                    value={provisionForm.graduationYear}
                    onChange={(e) => setProvisionForm({ ...provisionForm, graduationYear: parseInt(e.target.value, 10) || 2026 })}
                    className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none font-medium text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5 h-4 flex items-center whitespace-nowrap">
                    CGPA <span className="text-rose-600 ml-0.5">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    required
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
                    type="text"
                    required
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

              {/* Blockchain Verification & On-Chain Proof (Visible when ISSUED) */}
              {selectedRequest.status === 'ISSUED' && (
                <div className="bg-purple-50/50 rounded-lg border border-purple-200 p-4 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-purple-200/70">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 bg-purple-100 text-purple-700 rounded">
                        <Link2 className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-serif-academic font-bold text-slate-900 text-xs sm:text-sm">
                          Blockchain Verification & On-Chain Proof
                        </h4>
                        <p className="text-[10px] text-slate-500">
                          Immutable registration record on CertiChain smart contract
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified on Blockchain
                    </span>
                  </div>

                  {certLoading ? (
                    <div className="py-6 text-center text-slate-500">
                      <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-1 text-purple-700" />
                      <span className="text-[11px]">Loading verified blockchain ledger record...</span>
                    </div>
                  ) : certDetails?.blockchain ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 bg-white rounded border border-slate-200/90 space-y-0.5">
                        <span className="text-slate-400 text-[10px] font-bold uppercase block">Network & Chain ID</span>
                        <div className="font-semibold text-slate-800">
                          {certDetails.blockchain.network || 'Hardhat Local'}
                          <span className="ml-1.5 font-mono text-[11px] text-purple-700 font-bold">
                            (Chain ID: {certDetails.blockchain.chainId || 31337})
                          </span>
                        </div>
                      </div>

                      <div className="p-2.5 bg-white rounded border border-slate-200/90 space-y-0.5">
                        <span className="text-slate-400 text-[10px] font-bold uppercase block">Block & Confirmations</span>
                        <div className="font-semibold text-slate-800">
                          Block <span className="font-mono-crypto font-bold text-slate-900">#{certDetails.blockchain.blockNumber ?? '—'}</span>
                          <span className="ml-1.5 text-[11px] text-emerald-700 font-semibold">
                            ({certDetails.blockchain.confirmations || 1} {certDetails.blockchain.confirmations === 1 ? 'confirmation' : 'confirmations'})
                          </span>
                        </div>
                      </div>

                      <div className="p-2.5 bg-white rounded border border-slate-200/90 space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400 text-[10px] font-bold uppercase">Contract Address</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(certDetails.blockchain.contractAddress, 'contract')}
                            className="text-slate-400 hover:text-slate-700 transition-colors p-0.5 cursor-pointer"
                            title="Copy Contract Address"
                          >
                            {copiedKey === 'contract' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        <div className="font-mono-crypto text-[11px] text-slate-800 font-medium truncate" title={certDetails.blockchain.contractAddress}>
                          {certDetails.blockchain.contractAddress}
                        </div>
                      </div>

                      <div className="p-2.5 bg-white rounded border border-slate-200/90 space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400 text-[10px] font-bold uppercase">Transaction Hash</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(certDetails.blockchain.transactionHash, 'txHash')}
                            className="text-slate-400 hover:text-slate-700 transition-colors p-0.5 cursor-pointer"
                            title="Copy Transaction Hash"
                          >
                            {copiedKey === 'txHash' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        <div className="font-mono-crypto text-[11px] text-purple-900 font-semibold truncate" title={certDetails.blockchain.transactionHash}>
                          {certDetails.blockchain.transactionHash}
                        </div>
                      </div>

                      <div className="p-2.5 bg-white rounded border border-slate-200/90 space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400 text-[10px] font-bold uppercase">Issuer Wallet</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(certDetails.blockchain.walletAddress, 'wallet')}
                            className="text-slate-400 hover:text-slate-700 transition-colors p-0.5 cursor-pointer"
                            title="Copy Issuer Wallet Address"
                          >
                            {copiedKey === 'wallet' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        <div className="font-mono-crypto text-[11px] text-slate-800 font-medium truncate" title={certDetails.blockchain.walletAddress}>
                          {certDetails.blockchain.walletAddress}
                        </div>
                      </div>

                      <div className="p-2.5 bg-white rounded border border-slate-200/90 space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400 text-[10px] font-bold uppercase">Certificate Hash (SHA-256)</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(certDetails.certificate_hash, 'certHash')}
                            className="text-slate-400 hover:text-slate-700 transition-colors p-0.5 cursor-pointer"
                            title="Copy Certificate SHA-256 Hash"
                          >
                            {copiedKey === 'certHash' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        <div className="font-mono-crypto text-[11px] text-slate-800 font-medium truncate" title={certDetails.certificate_hash}>
                          {certDetails.certificate_hash || '—'}
                        </div>
                      </div>

                      {certDetails.blockchain.confirmedAt && (
                        <div className="sm:col-span-2 p-2.5 bg-white rounded border border-slate-200/90 flex items-center justify-between">
                          <span className="text-slate-400 text-[10px] font-bold uppercase">Confirmed On-Chain Timestamp</span>
                          <span className="text-[11px] text-slate-700 font-semibold font-mono-crypto">
                            {new Date(certDetails.blockchain.confirmedAt).toLocaleString()}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 bg-amber-50 rounded border border-amber-200 text-amber-900 text-xs">
                      <span className="font-semibold">Blockchain transaction record is pending or being finalized.</span>
                    </div>
                  )}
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
                <div className="flex flex-wrap gap-2">
                  {selectedRequest.certificate_id || selectedRequest.issued_certificate_id ? (
                    <>
                      <button
                        onClick={() => handleDownloadCertificate(selectedRequest.certificate_id || selectedRequest.issued_certificate_id, selectedRequest.roll_number)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded shadow-xs cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download PDF</span>
                      </button>
                      <button
                        onClick={() => handleRegisterBlockchain(selectedRequest)}
                        disabled={actionLoading}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-purple-700 hover:bg-purple-800 rounded shadow-xs disabled:opacity-50 cursor-pointer"
                        title={unrecordedTxs[selectedRequest.id] ? "Sync Confirmed Transaction with Backend" : "Register Certificate on Blockchain"}
                      >
                        {issuingRequestId === selectedRequest.id ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Link2 className="w-3.5 h-3.5 text-purple-200" />
                        )}
                        <span>{issuingRequestId === selectedRequest.id ? (unrecordedTxs[selectedRequest.id] ? 'Syncing...' : 'Registering...') : (unrecordedTxs[selectedRequest.id] ? 'Sync Blockchain State' : 'Register on Blockchain')}</span>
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
                <div className="flex flex-wrap gap-2">
                  {selectedRequest.certificate_id || selectedRequest.issued_certificate_id ? (
                    <button
                      onClick={() => handleDownloadCertificate(selectedRequest.certificate_id || selectedRequest.issued_certificate_id, selectedRequest.roll_number)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded shadow-xs cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Certificate PDF</span>
                    </button>
                  ) : null}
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

      {/* Phase 10.0.2: Institutional Issuer-Wallet Mismatch Modal */}
      {walletMismatch?.isOpen && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-amber-300 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-amber-200">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-amber-100 text-amber-800 rounded">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                </div>
                <h3 className="font-serif-academic text-base font-bold text-slate-900">
                  Issuer Wallet Mismatch Detected
                </h3>
              </div>
              <button
                onClick={() => setWalletMismatch(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Your connected MetaMask account does not match the registered institutional issuer wallet for this institution. Blockchain transactions must originate from the authoritative issuer wallet.
            </p>

            <div className="space-y-3 text-xs bg-slate-50 p-3.5 rounded border border-slate-200">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    Authoritative Institution Wallet (Required)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(walletMismatch.registeredWallet, 'mismatch_reg')}
                    className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                    title="Copy Required Wallet"
                  >
                    {copiedKey === 'mismatch_reg' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <div className="font-mono-crypto text-xs text-emerald-800 font-bold bg-emerald-50/80 p-2 rounded border border-emerald-200 truncate">
                  {walletMismatch.registeredWallet}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    Currently Connected MetaMask Wallet
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(walletMismatch.connectedWallet, 'mismatch_conn')}
                    className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                    title="Copy Connected Wallet"
                  >
                    {copiedKey === 'mismatch_conn' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <div className="font-mono-crypto text-xs text-rose-800 font-bold bg-rose-50/80 p-2 rounded border border-rose-200 truncate">
                  {walletMismatch.connectedWallet || 'No account connected'}
                </div>
              </div>
            </div>

            <div className="p-3 bg-amber-50 rounded border border-amber-200 text-amber-900 text-[11px] leading-relaxed">
              <strong>Action Required:</strong> Please open your MetaMask extension and switch to the authoritative institutional issuer account shown above, then click <strong>"Retry Verification"</strong>.
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setWalletMismatch(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded border border-slate-300 cursor-pointer"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const acc = await web3Service.connectWallet();
                    if (acc && acc.toLowerCase() === walletMismatch.registeredWallet.toLowerCase()) {
                      setWalletMismatch(null);
                      setFeedback({
                        type: 'success',
                        message: `MetaMask wallet verified (${acc.slice(0, 8)}...)! You can now proceed with blockchain issuance.`,
                      });
                    } else {
                      setWalletMismatch((prev) => ({
                        ...prev,
                        connectedWallet: acc || prev.connectedWallet,
                      }));
                      setFeedback({
                        type: 'error',
                        message: 'Connected wallet still does not match the registered institutional issuer address.',
                      });
                    }
                  } catch (e) {
                    setFeedback({ type: 'error', message: e.message || 'Failed to reconnect wallet.' });
                  }
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs cursor-pointer"
              >
                Retry Verification
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
