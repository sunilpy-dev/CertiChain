import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { web3Service, formatWeb3Error, safeNormalizeAddress, extractAddressString } from '../services/web3Service';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from './StatusBadge';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  AlertTriangle,
  ShieldAlert,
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
  const { showToast, showSuccess, showError, showWarning, showInfo } = useToast();
  const setFeedback = (fb) => {
    if (fb && fb.message) {
      showToast({ type: fb.type || 'info', message: fb.message });
    }
  };
  const [activeTab, setActiveTab] = useState(currentTab);
  const [requests, setRequests] = useState([]);
  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [correctionFilter, setCorrectionFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [certDetails, setCertDetails] = useState(null);
  const [certLoading, setCertLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);
  const [rejectingRequest, setRejectingRequest] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [selectedCorrection, setSelectedCorrection] = useState(null);
  const [rejectingCorrection, setRejectingCorrection] = useState(null);
  const [correctionRejectionReason, setCorrectionRejectionReason] = useState('');
  const [correctionActionLoading, setCorrectionActionLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [issuingRequestId, setIssuingRequestId] = useState(null);
  const [unrecordedTxs, setUnrecordedTxs] = useState({});
  const [unrecordedRevocations, setUnrecordedRevocations] = useState({});

  // Phase 10: Progress Modal State (Parcel-Delivery Style)
  const [progressModal, setProgressModal] = useState({
    isOpen: false,
    type: 'issuance', // 'issuance' | 'revocation'
    title: '',
    steps: [],
    currentStepIndex: 0,
    startedAt: null,
    elapsedSeconds: 0,
    error: null,
    isComplete: false,
    txHash: null,
    confirmedAt: null,
  });

  // Phase 10.0.2: Wallet Mismatch Modal State
  const [walletMismatch, setWalletMismatch] = useState(null);

  // Phase 10: Revocation Modal State
  const [revokingCert, setRevokingCert] = useState(null);
  const [revocationReasonInput, setRevocationReasonInput] = useState('');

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

  // Live timer for active Progress Modal
  useEffect(() => {
    let interval = null;
    if (progressModal.isOpen && !progressModal.isComplete && !progressModal.error) {
      interval = setInterval(() => {
        setProgressModal((prev) => ({
          ...prev,
          elapsedSeconds: Math.floor((Date.now() - (prev.startedAt || Date.now())) / 1000),
        }));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [progressModal.isOpen, progressModal.isComplete, progressModal.error]);

  const formatDateTime = (dateVal) => {
    if (!dateVal) return '—';
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '—';
    const dateStr = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
    return `${dateStr} • ${timeStr}`;
  };

  const formatElapsed = (sec) => {
    const s = Math.max(0, sec || 0);
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
  };

  useEffect(() => {
    let normalizedTab = currentTab;
    if (currentTab === 'approved' || currentTab === 'registry') {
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
    try {
      const [reqRes, stuRes, deptRes, corrRes] = await Promise.all([
        api.listCertificateRequests().catch(() => ({ requests: [] })),
        api.listStudents().catch(() => ({ students: [] })),
        api.listDepartments().catch(() => ({ departments: [] })),
        api.listAcademicCorrections().catch(() => ({ corrections: [] })),
      ]);
      setRequests(reqRes?.requests || []);
      setStudents(stuRes?.students || []);
      setDepartments(deptRes?.departments || []);
      setCorrections(corrRes?.corrections || []);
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

  const handleApproveCorrection = async (correctionId) => {
    setCorrectionActionLoading(true);
    setFeedback(null);
    try {
      await api.approveAcademicCorrection(correctionId);
      setFeedback({
        type: 'success',
        message: 'Academic correction approved! Authoritative student profile and database records updated successfully.',
      });
      setSelectedCorrection(null);
      await fetchData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setCorrectionActionLoading(false);
    }
  };

  const handleRejectCorrection = async (e) => {
    e.preventDefault();
    if (!correctionRejectionReason.trim() || !rejectingCorrection) return;

    setCorrectionActionLoading(true);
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
      setCorrectionActionLoading(false);
    }
  };

  useEffect(() => {
    if (!selectedRequest) {
      setCertDetails(null);
      return;
    }
    const certLookupId = selectedRequest.certificate_id || selectedRequest.issued_certificate_id;
    const isIssuedOrRevoked = ['ISSUED', 'REVOKED'].includes(selectedRequest.status) || selectedRequest.certificate_status === 'REVOKED';
    if (isIssuedOrRevoked && certLookupId) {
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

    const startTime = Date.now();
    setProgressModal({
      isOpen: true,
      type: 'issuance',
      title: `Registering Certificate on Blockchain`,
      steps: [
        { title: '1. Verifying Issuer Wallet & Account', status: 'active', desc: 'Validating institutional authority and MetaMask account match.' },
        { title: '2. MetaMask Signature & Transaction Broadcast', status: 'pending', desc: 'Signing issueCertificate() transaction on Ethereum/Hardhat network.' },
        { title: '3. Ledger Mining & Block Confirmation', status: 'pending', desc: 'Awaiting block inclusion and cryptographic receipt verification.' },
        { title: '4. Authoritative Backend State Sync', status: 'pending', desc: 'Synchronizing on-chain record and updating certificate state to ISSUED.' },
      ],
      currentStepIndex: 0,
      startedAt: startTime,
      elapsedSeconds: 0,
      error: null,
      isComplete: false,
      txHash: null,
      confirmedAt: null,
    });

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
          setProgressModal((prev) => ({ ...prev, isOpen: false }));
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
            const connResult = await web3Service.connectWallet();
            connectedAccount = extractAddressString(connResult);
          } catch (connErr) {
            setProgressModal((prev) => ({ ...prev, isOpen: false }));
            setFeedback({
              type: 'error',
              message: 'Please connect your MetaMask wallet to proceed with blockchain issuance.',
            });
            return;
          }
        }

        const safeConnected = safeNormalizeAddress(connectedAccount);
        const safeRegistered = safeNormalizeAddress(registeredWallet);

        if (safeConnected && safeRegistered && safeConnected !== safeRegistered) {
          setProgressModal((prev) => ({ ...prev, isOpen: false }));
          setFeedback(null);
          setWalletMismatch({
            isOpen: true,
            registeredWallet,
            connectedWallet: extractAddressString(connectedAccount) || 'Unknown Account',
            certId: cert.certificate_id,
            requestId: request.id,
            originFlow: 'issuance',
            targetRequest: request,
          });
          return;
        }

        if (!safeConnected) {
          setProgressModal((prev) => ({ ...prev, isOpen: false }));
          setFeedback({
            type: 'error',
            message: 'Unable to resolve connected MetaMask wallet address.',
          });
          return;
        }

        // Check if institutional wallet is authorized on-chain
        const authCheck = await web3Service.checkIsAuthorizedIssuer(registeredWallet);
        if (!authCheck.isAuthorized) {
          setProgressModal((prev) => ({ ...prev, isOpen: false }));
          setFeedback({
            type: 'error',
            message: 'Connected institutional wallet is not authorized as an issuer on this contract. Please contact the Platform Administrator to authorize this wallet on-chain.',
          });
          return;
        }

        actualCertId = cert.certificate_id;

        // Step 1 Completed -> Step 2 Active
        setProgressModal((prev) => ({
          ...prev,
          title: `Registering Certificate on Blockchain (${cert.certificate_id})`,
          steps: [
            { title: '1. Verifying Issuer Wallet & Account', status: 'completed', desc: 'Institutional authority verified.' },
            { title: '2. MetaMask Signature & Transaction Broadcast', status: 'active', desc: 'Please confirm transaction in your MetaMask wallet extension...' },
            { title: '3. Ledger Mining & Block Confirmation', status: 'pending', desc: 'Awaiting block inclusion and cryptographic receipt verification.' },
            { title: '4. Authoritative Backend State Sync', status: 'pending', desc: 'Synchronizing on-chain record and updating certificate state to ISSUED.' },
          ],
          currentStepIndex: 1,
        }));

        console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${actualCertId}] Calling web3Service.issueCertificate()...`);
        // Execute on-chain issuance via MetaMask
        const txResult = await web3Service.issueCertificate(
          cert.certificate_id,
          cert.certificate_hash
        );

        console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${actualCertId}][TX:${txResult.transactionHash}] SUCCESS from web3Service.issueCertificate():`, txResult);

        txHashToRecord = txResult.transactionHash;

        // Step 2 & 3 Completed -> Step 4 Active
        setProgressModal((prev) => ({
          ...prev,
          steps: [
            { title: '1. Verifying Issuer Wallet & Account', status: 'completed', desc: 'Institutional authority verified.' },
            { title: '2. MetaMask Signature & Transaction Broadcast', status: 'completed', desc: 'Transaction signed and broadcasted.' },
            { title: '3. Ledger Mining & Block Confirmation', status: 'completed', desc: `Block #${txResult.blockNumber ?? 'confirmed'} mined on ledger.` },
            { title: '4. Authoritative Backend State Sync', status: 'active', desc: 'Updating database and generating cryptographic audit trail...' },
          ],
          currentStepIndex: 3,
          txHash: txResult.transactionHash,
        }));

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
        setProgressModal((prev) => ({
          ...prev,
          steps: [
            { title: '1. Verifying Issuer Wallet & Account', status: 'completed', desc: 'Institutional authority verified.' },
            { title: '2. MetaMask Signature & Transaction Broadcast', status: 'completed', desc: 'Reusing previously confirmed transaction hash.' },
            { title: '3. Ledger Mining & Block Confirmation', status: 'completed', desc: 'Confirmed on blockchain.' },
            { title: '4. Authoritative Backend State Sync', status: 'active', desc: 'Retrying backend state sync...' },
          ],
          currentStepIndex: 3,
          txHash: txHashToRecord,
        }));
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

      const finishTime = Date.now();
      setProgressModal((prev) => ({
        ...prev,
        steps: [
          { title: '1. Verifying Issuer Wallet & Account', status: 'completed', desc: 'Institutional authority verified.' },
          { title: '2. MetaMask Signature & Transaction Broadcast', status: 'completed', desc: 'Transaction signed and broadcasted.' },
          { title: '3. Ledger Mining & Block Confirmation', status: 'completed', desc: 'Block confirmed on blockchain ledger.' },
          { title: '4. Authoritative Backend State Sync', status: 'completed', desc: 'Certificate status officially marked ISSUED with cryptographic proof.' },
        ],
        currentStepIndex: 4,
        isComplete: true,
        confirmedAt: finishTime,
      }));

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

      const formatted = formatWeb3Error(err);
      if (formatted.code === 'WALLET_MISMATCH') {
        setProgressModal((prev) => ({ ...prev, isOpen: false }));
        setFeedback(null);
        setWalletMismatch({
          isOpen: true,
          registeredWallet: registeredWallet || '',
          connectedWallet: extractAddressString(connectedAccount) || 'Unknown Account',
          certId: cert?.certificate_id || actualCertId,
          requestId: request?.id,
          originFlow: 'issuance',
          targetRequest: request,
        });
        return;
      }
      const isBackendSync = Boolean(txHashToRecord);
      const errorObj = {
        code: isBackendSync ? 'BACKEND_SYNC_FAILED' : formatted.code || 'TRANSACTION_FAILED',
        title: isBackendSync
          ? 'Blockchain transaction confirmed, but final certificate synchronization failed.'
          : formatted.title || 'Transaction Error',
        message: isBackendSync
          ? `Blockchain transaction confirmed on-chain (Tx: ${txHashToRecord.slice(0, 10)}...), but authoritative backend synchronization failed: ${err.message}`
          : formatted.message,
        instruction: isBackendSync
          ? 'The transaction was mined on the ledger. Click "Sync Blockchain State" to retry without creating another transaction.'
          : formatted.instruction,
        txHash: txHashToRecord || null,
      };

      setProgressModal((prev) => {
        const updatedSteps = (prev.steps || []).map((step, idx) => {
          if (isBackendSync) {
            if (idx < 3) return { ...step, status: 'completed' };
            if (idx === 3) return { ...step, status: 'failed', desc: 'Authoritative backend synchronization failed.' };
          } else {
            if (idx === prev.currentStepIndex) {
              return { ...step, status: 'failed', desc: formatted.message };
            }
          }
          return step;
        });

        return {
          ...prev,
          steps: updatedSteps,
          error: errorObj,
        };
      });

      setFeedback({
        type: 'error',
        message: errorObj.message,
      });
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

  const handleInitiateRevoke = (request) => {
    setWalletMismatch(null);
    setRevokingCert(request);
    setRevocationReasonInput('');
  };

  const handleDismissMismatch = () => {
    setWalletMismatch(null);
    setRevokingCert(null);
    setRevocationReasonInput('');
    setActionLoading(false);
  };

  const handleExecuteRevocation = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!revokingCert) return;
    const trimmedReason = revocationReasonInput.trim();
    if (trimmedReason.length < 10) {
      setFeedback({
        type: 'error',
        message: 'A detailed revocation reason (minimum 10 characters) is strictly required for legal and audit compliance.',
      });
      return;
    }

    const certLookupId = revokingCert.certificate_id || revokingCert.issued_certificate_id;
    if (!certLookupId) {
      setFeedback({
        type: 'error',
        message: 'No certificate identifier found for this credential.',
      });
      return;
    }

    const targetCertToRevoke = revokingCert;
    let registeredWallet = null;
    let connectedAccount = null;
    const startTime = Date.now();
    let txHashToRecord = unrecordedRevocations[certLookupId]?.transactionHash;
    let actualCertId = certLookupId;

    setProgressModal({
      isOpen: true,
      type: 'revocation',
      title: `Revoking Certificate on Blockchain (${certLookupId})`,
      steps: [
        { title: '1. Validating Revocation Request & Issuer Wallet', status: txHashToRecord ? 'completed' : 'active', desc: 'Validating required reason and institutional authority.' },
        { title: '2. MetaMask Signature & Revocation Broadcast', status: txHashToRecord ? 'completed' : 'pending', desc: 'Signing revokeCertificate() transaction on Ethereum/Hardhat network.' },
        { title: '3. Ledger Mining & Block Confirmation', status: txHashToRecord ? 'completed' : 'pending', desc: 'Awaiting block inclusion and cryptographic receipt verification.' },
        { title: '4. Authoritative Revocation Recording', status: txHashToRecord ? 'active' : 'pending', desc: 'Recording revocation reason off-chain and updating state to REVOKED.' },
      ],
      currentStepIndex: txHashToRecord ? 3 : 0,
      startedAt: startTime,
      elapsedSeconds: 0,
      error: null,
      isComplete: false,
      txHash: txHashToRecord || null,
      confirmedAt: null,
    });

    setActionLoading(true);
    setFeedback(null);

    try {
      if (!txHashToRecord) {
        // 1. Fetch certificate details to get authoritative institutional wallet
        const certRes = await api.getCertificateById(certLookupId);
        const cert = certRes?.certificate;
        if (!cert || !cert.certificate_id) {
          throw new Error('Authoritative certificate record not found.');
        }

        actualCertId = cert.certificate_id;
        registeredWallet = cert.institution_wallet;
        if (!registeredWallet) {
          setProgressModal((prev) => ({ ...prev, isOpen: false }));
          setRevokingCert(null);
          setRevocationReasonInput('');
          setActionLoading(false);
          setFeedback({
            type: 'error',
            message: 'Target institution does not have an authorized issuer wallet configured.',
          });
          return;
        }

        // 2. Pre-check currently connected MetaMask account before initiating gas transaction
        connectedAccount = await web3Service.getConnectedAccount();
        if (!connectedAccount) {
          try {
            const connResult = await web3Service.connectWallet();
            connectedAccount = extractAddressString(connResult);
          } catch (connErr) {
            setProgressModal((prev) => ({ ...prev, isOpen: false }));
            setRevokingCert(null);
            setRevocationReasonInput('');
            setActionLoading(false);
            setFeedback({
              type: 'error',
              message: 'Please connect your MetaMask wallet to proceed with blockchain revocation.',
            });
            return;
          }
        }

        const safeConnected = safeNormalizeAddress(connectedAccount);
        const safeRegistered = safeNormalizeAddress(registeredWallet);

        if (safeConnected && safeRegistered && safeConnected !== safeRegistered) {
          // Pre-transaction verification failure: wallet mismatch
          // Immediately stop the revocation flow, close the revoke modal, and show only mismatch modal
          setProgressModal((prev) => ({ ...prev, isOpen: false }));
          setRevokingCert(null);
          setRevocationReasonInput('');
          setActionLoading(false);
          setFeedback(null); // Do NOT show generic error toast for expected wallet mismatch
          setWalletMismatch({
            isOpen: true,
            registeredWallet,
            connectedWallet: extractAddressString(connectedAccount) || 'Unknown Account',
            certId: cert.certificate_id,
            requestId: targetCertToRevoke?.id,
            originFlow: 'revocation',
            targetCert: targetCertToRevoke,
          });
          return;
        }

        if (!safeConnected) {
          setProgressModal((prev) => ({ ...prev, isOpen: false }));
          setRevokingCert(null);
          setRevocationReasonInput('');
          setActionLoading(false);
          setFeedback({
            type: 'error',
            message: 'Unable to resolve connected MetaMask wallet address.',
          });
          return;
        }

        // Check if institutional wallet is authorized on-chain
        const authCheck = await web3Service.checkIsAuthorizedIssuer(registeredWallet);
        if (!authCheck.isAuthorized) {
          setProgressModal((prev) => ({ ...prev, isOpen: false }));
          setRevokingCert(null);
          setRevocationReasonInput('');
          setActionLoading(false);
          setFeedback({
            type: 'error',
            message: 'Connected institutional wallet is not authorized as an issuer on this contract. Please contact the Platform Administrator to authorize this wallet on-chain.',
          });
          return;
        }

        // Step 1 Completed -> Step 2 Active
        setProgressModal((prev) => ({
          ...prev,
          steps: [
            { title: '1. Validating Revocation Request & Issuer Wallet', status: 'completed', desc: 'Reason and institutional authority validated.' },
            { title: '2. MetaMask Signature & Revocation Broadcast', status: 'active', desc: 'Please confirm revocation transaction in MetaMask...' },
            { title: '3. Ledger Mining & Block Confirmation', status: 'pending', desc: 'Awaiting block inclusion and cryptographic receipt verification.' },
            { title: '4. Authoritative Revocation Recording', status: 'pending', desc: 'Recording revocation reason off-chain and updating state to REVOKED.' },
          ],
          currentStepIndex: 1,
        }));

        // 3. Execute on-chain revocation via MetaMask
        const txResult = await web3Service.revokeCertificate(cert.certificate_id);
        txHashToRecord = txResult.transactionHash;

        // Step 2 & 3 Completed -> Step 4 Active
        setProgressModal((prev) => ({
          ...prev,
          steps: [
            { title: '1. Validating Revocation Request & Issuer Wallet', status: 'completed', desc: 'Reason and institutional authority validated.' },
            { title: '2. MetaMask Signature & Revocation Broadcast', status: 'completed', desc: 'Transaction signed and broadcasted.' },
            { title: '3. Ledger Mining & Block Confirmation', status: 'completed', desc: `Block #${txResult.blockNumber ?? 'confirmed'} mined on ledger.` },
            { title: '4. Authoritative Revocation Recording', status: 'active', desc: 'Recording revocation reason off-chain and updating state to REVOKED...' },
          ],
          currentStepIndex: 3,
          txHash: txResult.transactionHash,
        }));

        // Retain unrecorded revocation in local memory so retry doesn't double-call smart contract
        setUnrecordedRevocations((prev) => ({
          ...prev,
          [certLookupId]: {
            transactionHash: txResult.transactionHash,
            reason: trimmedReason,
          },
        }));
      } else {
        setProgressModal((prev) => ({
          ...prev,
          steps: [
            { title: '1. Validating Revocation Request & Issuer Wallet', status: 'completed', desc: 'Reason and institutional authority validated.' },
            { title: '2. MetaMask Signature & Revocation Broadcast', status: 'completed', desc: 'Reusing previously confirmed transaction hash.' },
            { title: '3. Ledger Mining & Block Confirmation', status: 'completed', desc: 'Confirmed on blockchain.' },
            { title: '4. Authoritative Revocation Recording', status: 'active', desc: 'Retrying backend state sync...' },
          ],
          currentStepIndex: 3,
          txHash: txHashToRecord,
        }));
      }

      // 4. Record & verify revocation transaction with backend
      await api.recordRevocationTransaction(actualCertId || certLookupId, {
        transactionHash: txHashToRecord,
        revocationReason: trimmedReason,
      });

      // Clear unrecorded revocation on success
      setUnrecordedRevocations((prev) => {
        const next = { ...prev };
        delete next[certLookupId];
        return next;
      });

      const finishTime = Date.now();
      setProgressModal((prev) => ({
        ...prev,
        steps: [
          { title: '1. Validating Revocation Request & Issuer Wallet', status: 'completed', desc: 'Reason and institutional authority validated.' },
          { title: '2. MetaMask Signature & Revocation Broadcast', status: 'completed', desc: 'Transaction signed and broadcasted.' },
          { title: '3. Ledger Mining & Block Confirmation', status: 'completed', desc: 'Block confirmed on blockchain ledger.' },
          { title: '4. Authoritative Revocation Recording', status: 'completed', desc: 'Certificate permanently marked REVOKED with audit log entry.' },
        ],
        currentStepIndex: 4,
        isComplete: true,
        confirmedAt: finishTime,
      }));

      setFeedback({
        type: 'success',
        message: `Certificate (${actualCertId || certLookupId}) has been permanently REVOKED on the blockchain and audit ledger! (Tx: ${txHashToRecord.slice(0, 10)}...)`,
      });

      setRevokingCert(null);
      setRevocationReasonInput('');
      setSelectedRequest(null);
      await fetchData();
    } catch (err) {
      const formatted = formatWeb3Error(err);
      if (formatted.code === 'WALLET_MISMATCH') {
        setProgressModal((prev) => ({ ...prev, isOpen: false }));
        setRevokingCert(null);
        setRevocationReasonInput('');
        setActionLoading(false);
        setFeedback(null);
        setWalletMismatch({
          isOpen: true,
          registeredWallet: registeredWallet || '',
          connectedWallet: extractAddressString(connectedAccount) || 'Unknown Account',
          certId: actualCertId || certLookupId,
          requestId: targetCertToRevoke?.id,
          originFlow: 'revocation',
          targetCert: targetCertToRevoke,
        });
        return;
      }

      const isBackendSync = Boolean(txHashToRecord);
      const errorObj = {
        code: isBackendSync ? 'BACKEND_SYNC_FAILED' : formatted.code || 'TRANSACTION_FAILED',
        title: isBackendSync
          ? 'Blockchain transaction confirmed, but final certificate synchronization failed.'
          : formatted.title || 'Transaction Error',
        message: isBackendSync
          ? `Blockchain transaction confirmed on-chain (Tx: ${txHashToRecord.slice(0, 10)}...), but authoritative revocation recording failed: ${err.message}`
          : formatted.message,
        instruction: isBackendSync
          ? 'The revocation was mined on the blockchain. Click "Retry Revocation" to record the off-chain state without creating another transaction.'
          : formatted.instruction,
        txHash: txHashToRecord || null,
      };

      setProgressModal((prev) => {
        const updatedSteps = (prev.steps || []).map((step, idx) => {
          if (isBackendSync) {
            if (idx < 3) return { ...step, status: 'completed' };
            if (idx === 3) return { ...step, status: 'failed', desc: 'Authoritative revocation recording failed.' };
          } else {
            if (idx === prev.currentStepIndex) {
              return { ...step, status: 'failed', desc: formatted.message };
            }
          }
          return step;
        });

        return {
          ...prev,
          steps: updatedSteps,
          error: errorObj,
        };
      });

      setFeedback({
        type: 'error',
        message: errorObj.message,
      });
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

  const awaitingApprovalCount = requests.filter((r) => r.status === 'DEPARTMENT_VERIFIED').length;
  const approvedCount = requests.filter((r) => r.status === 'APPROVED').length;
  const issuedCount = requests.filter((r) => r.status === 'ISSUED' && r.certificate_status !== 'REVOKED').length;
  const revokedCount = requests.filter((r) => r.status === 'REVOKED' || r.certificate_status === 'REVOKED').length;
  const pendingCorrectionsForRegistrar = corrections.filter((c) => c.status === 'DEPARTMENT_VERIFIED').length;

  const filteredRequests = requests.filter((req) => {
    const isRevoked = req.status === 'REVOKED' || req.certificate_status === 'REVOKED';
    let matchesStatus = false;
    if (statusFilter === 'ALL') {
      matchesStatus = true;
    } else if (statusFilter === 'REVOKED') {
      matchesStatus = isRevoked;
    } else if (statusFilter === 'ISSUED') {
      matchesStatus = req.status === 'ISSUED' && !isRevoked;
    } else {
      matchesStatus = req.status === statusFilter && !isRevoked;
    }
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

  return (
    <div className="space-y-6">
      {/* Header & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200">
              Institutional Registrar Office
            </span>
            <span className="text-xs text-slate-500 font-medium">
              {user?.institutionName || 'Institutional Academic Registry'}
            </span>
          </div>
          <h1 className="font-serif-academic text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
            {activeTab === 'students'
              ? 'Student Academic Registry & Provisioning'
              : activeTab === 'corrections'
              ? 'Student Academic Corrections Approval'
              : activeTab === 'approved'
              ? 'Approved Candidates Registry'
              : 'Degree Issuance & Approval Registry'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {activeTab === 'students'
              ? 'Institutional student enrollment, record management, and initial account provisioning.'
              : activeTab === 'corrections'
              ? 'Review department-verified student academic corrections and authorize immutable database record updates.'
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

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
              Pending Corrections
            </div>
            <div className="text-2xl font-extrabold text-indigo-600 mt-1">{pendingCorrectionsForRegistrar}</div>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-700 rounded border border-indigo-200/60">
            <FileText className="w-5 h-5" />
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

      {/* Primary Workspace View Switcher */}
      <div className="flex border-b border-slate-200 gap-4 text-xs font-semibold overflow-x-auto pb-1">
        <button
          onClick={() => setActiveTab('requests')}
          className={`pb-2.5 transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'requests' || activeTab === 'registry' || activeTab === 'approved'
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
      {/* 2. ACADEMIC CORRECTIONS APPROVAL VIEW */}
      {/* ======================================================== */}
      {activeTab === 'corrections' && (
        <div className="space-y-4">
          <div className="bg-white p-3.5 sm:p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col xl:flex-row gap-3 items-start xl:items-center justify-between">
            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
              {[
                { id: 'ALL', label: 'All Corrections' },
                { id: 'DEPARTMENT_VERIFIED', label: `Pending Approval (${pendingCorrectionsForRegistrar})` },
                { id: 'APPROVED', label: 'Approved' },
                { id: 'REJECTED', label: 'Rejected' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setCorrectionFilter(tab.id)}
                  className={`px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    correctionFilter === tab.id
                      ? 'bg-[#0B192C] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full xl:w-72 shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student, roll no..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
              />
            </div>
          </div>

          <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-slate-500">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#0B192C]" />
                <p className="text-xs font-semibold">Loading Corrections...</p>
              </div>
            ) : corrections.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <FileText className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <p className="text-sm font-bold text-slate-700">No Academic Correction Requests</p>
                <p className="text-xs text-slate-500 mt-1">No student academic correction submissions found.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {corrections
                  .filter((c) => {
                    const matchesFilter =
                      correctionFilter === 'ALL' || c.status === correctionFilter;
                    const q = searchQuery.toLowerCase();
                    const matchesSearch =
                      !searchQuery ||
                      c.student_name?.toLowerCase().includes(q) ||
                      c.roll_number?.toLowerCase().includes(q) ||
                      c.proposed_full_name?.toLowerCase().includes(q) ||
                      c.proposed_roll_number?.toLowerCase().includes(q);
                    return matchesFilter && matchesSearch;
                  })
                  .map((corr) => {
                    const isDeptVerified = corr.status === 'DEPARTMENT_VERIFIED';
                    return (
                      <div key={corr.id} className="p-4 sm:p-6 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <div className="flex items-start sm:items-center gap-3 min-w-0">
                            <div className="p-2.5 bg-purple-50 text-purple-700 rounded border border-purple-200 shrink-0">
                              <FileText className="w-5 h-5" />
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

                        {/* Proposed Values Summary Grid */}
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

                              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-purple-50/70 rounded border border-purple-200 text-xs">
                                <div className="text-purple-950 font-semibold">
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

                        {/* Verification & Approval Info */}
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
                          <div className="text-xs text-slate-600 space-y-1">
                            {corr.verified_at && (
                              <div className="text-emerald-800 font-medium flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Verified by Department Officer on {formatDateTime(corr.verified_at)}</span>
                              </div>
                            )}
                            {corr.approved_at && (
                              <div className="text-purple-800 font-medium flex items-center gap-1">
                                <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />
                                <span>Approved & Authoritative DB Updated on {formatDateTime(corr.approved_at)}</span>
                              </div>
                            )}
                            {corr.status === 'REJECTED' && (
                              <div className="text-rose-800 font-medium flex items-center gap-1">
                                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                <span>Rejected: {corr.rejection_reason || 'Department or Registrar rejection.'}</span>
                              </div>
                            )}
                          </div>

                          {isDeptVerified && (
                            <div className="flex items-center gap-2 self-start sm:self-auto">
                              <button
                                onClick={() => setSelectedCorrection(corr)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs cursor-pointer transition-colors"
                              >
                                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Review & Authorize Update</span>
                              </button>
                              <button
                                onClick={() => {
                                  setRejectingCorrection(corr);
                                  setCorrectionRejectionReason('');
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50 border border-rose-300 rounded cursor-pointer transition-colors"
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
      {/* 3. CERTIFICATE REQUESTS & APPROVAL REGISTRY VIEW */}
      {/* ======================================================== */}
      {(activeTab === 'requests' || activeTab === 'registry' || activeTab === 'approved') && (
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
          <div className="bg-white p-3.5 sm:p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col xl:flex-row gap-3 items-start xl:items-center justify-between">
            {/* Desktop / Tablet Filter Pills with Responsive Wrapping */}
            <div className="hidden md:flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
              {[
                { id: 'ALL', label: 'All Candidates' },
                { id: 'DEPARTMENT_VERIFIED', label: `Awaiting Approval (${awaitingApprovalCount})` },
                { id: 'APPROVED', label: `Approved (${approvedCount})` },
                { id: 'ISSUED', label: `Issued (${issuedCount})` },
                { id: 'REVOKED', label: `Revoked (${revokedCount})` },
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
                <option value="REVOKED">Revoked ({revokedCount})</option>
                <option value="PENDING_VERIFICATION">Pending Dept Review</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>

            <div className="relative w-full xl:w-72 shrink-0">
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
                      {filteredRequests.map((req) => {
                        const isRevoked = req.status === 'REVOKED' || req.certificate_status === 'REVOKED';

                        return (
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
                                  <span>Dept Verified ({formatDateTime(req.verified_at)})</span>
                                </div>
                              ) : (
                                <div className="text-slate-400 text-xs">Pending Dept Review</div>
                              )}
                            </td>

                            <td className="p-4">
                              <StatusBadge status={isRevoked ? 'REVOKED' : req.status} />
                            </td>

                            <td className="p-4 text-right">
                              {isRevoked ? (
                                <button
                                  onClick={() => setSelectedRequest(req)}
                                  className="px-3 py-1.5 rounded font-semibold text-xs text-slate-700 hover:bg-slate-100 border border-slate-300 transition-colors cursor-pointer"
                                >
                                  View Details
                                </button>
                              ) : req.status === 'DEPARTMENT_VERIFIED' ? (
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
                                  <button
                                    onClick={() => handleInitiateRevoke(req)}
                                    disabled={actionLoading}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs text-rose-700 hover:bg-rose-50 border border-rose-300 transition-colors disabled:opacity-50 cursor-pointer"
                                    title="Revoke Certificate on Blockchain"
                                  >
                                    <ShieldAlert className="w-3.5 h-3.5" />
                                    <span>Revoke</span>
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
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card Layout (Visible only on mobile <768px) */}
                <div className="md:hidden divide-y divide-slate-200">
                  {filteredRequests.map((req) => {
                    const isRevoked = req.status === 'REVOKED' || req.certificate_status === 'REVOKED';

                    return (
                      <div key={req.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900 text-sm">{req.student_name}</div>
                            <div className="font-mono-crypto text-xs text-[#0B192C] font-semibold mt-0.5">
                              {req.roll_number}
                            </div>
                          </div>
                          <StatusBadge status={isRevoked ? 'REVOKED' : req.status} />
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
                              {req.verified_at ? `Verified ${formatDateTime(req.verified_at)}` : 'Pending Dept'}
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
                            {formatDateTime(req.created_at)}
                          </span>

                          {isRevoked ? (
                            <button
                              onClick={() => setSelectedRequest(req)}
                              className="px-2.5 py-1.5 rounded font-semibold text-xs text-slate-700 hover:bg-slate-100 border border-slate-300 cursor-pointer"
                            >
                              View Details
                            </button>
                          ) : req.status === 'DEPARTMENT_VERIFIED' ? (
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
                              <button
                                onClick={() => handleInitiateRevoke(req)}
                                disabled={actionLoading}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs text-rose-700 hover:bg-rose-50 border border-rose-300 transition-colors disabled:opacity-50 cursor-pointer"
                                title="Revoke Certificate on Blockchain"
                              >
                                <ShieldAlert className="w-3.5 h-3.5" />
                                <span>Revoke</span>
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
                    );
                  })}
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

              {/* Candidate Revocation Alert Banner (Visible when REVOKED) */}
              {(selectedRequest.status === 'REVOKED' || selectedRequest.certificate_status === 'REVOKED' || certDetails?.status === 'REVOKED') && (
                <div className="p-4 bg-rose-50 rounded-lg border-2 border-rose-300 text-rose-950 space-y-2">
                  <div className="flex items-center gap-2 text-rose-700 font-bold text-xs uppercase tracking-wider">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Certificate Permanently Revoked</span>
                  </div>
                  <div className="text-xs space-y-1">
                    <p className="font-semibold text-rose-900">
                      Reason: <span className="font-normal">{certDetails?.revocation_reason || selectedRequest.revocation_reason || 'Administrative revocation by institutional registrar.'}</span>
                    </p>
                    {(certDetails?.revoked_at || selectedRequest.revoked_at) && (
                      <p className="text-[11px] text-rose-700 font-medium">
                        Revocation Timestamp: {formatDateTime(certDetails?.revoked_at || selectedRequest.revoked_at)}
                      </p>
                    )}
                    <p className="text-[10px] text-slate-500 pt-1">
                      This credential has been permanently revoked on the blockchain. It remains traceable for audit purposes, but is no longer valid.
                    </p>
                  </div>
                </div>
              )}

              {/* Blockchain Verification & On-Chain Proof (Visible when ISSUED or REVOKED) */}
              {(selectedRequest.status === 'ISSUED' || selectedRequest.status === 'REVOKED' || selectedRequest.certificate_status === 'REVOKED' || certDetails?.status === 'REVOKED') && (
                <div className="bg-purple-50/50 rounded-lg border border-purple-200 p-4 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-purple-200/70">
                    <div className="flex items-center gap-2">
                      <div className={`p-1.5 rounded ${(selectedRequest.status === 'REVOKED' || selectedRequest.certificate_status === 'REVOKED' || certDetails?.status === 'REVOKED') ? 'bg-rose-100 text-rose-700' : 'bg-purple-100 text-purple-700'}`}>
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
                    {(selectedRequest.status === 'REVOKED' || selectedRequest.certificate_status === 'REVOKED' || certDetails?.status === 'REVOKED') ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-300">
                        <ShieldAlert className="w-3 h-3 text-rose-600" /> Revoked on Blockchain
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified on Blockchain
                      </span>
                    )}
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
                            {formatDateTime(certDetails.blockchain.confirmedAt)}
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
              ) : (selectedRequest.status === 'ISSUED' && selectedRequest.certificate_status !== 'REVOKED' && certDetails?.status !== 'REVOKED') ? (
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
                  <button
                    onClick={() => handleInitiateRevoke(selectedRequest)}
                    disabled={actionLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 border border-rose-300 rounded shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Revoke Degree</span>
                  </button>
                </div>
              ) : (selectedRequest.status === 'REVOKED' || selectedRequest.certificate_status === 'REVOKED' || certDetails?.status === 'REVOKED') ? (
                <div className="flex flex-wrap gap-2">
                  {(selectedRequest.certificate_id || selectedRequest.issued_certificate_id) && (
                    <button
                      onClick={() => handleDownloadCertificate(selectedRequest.certificate_id || selectedRequest.issued_certificate_id, selectedRequest.roll_number)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded shadow-xs cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF (Revoked)</span>
                    </button>
                  )}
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
                onClick={handleDismissMismatch}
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
                onClick={handleDismissMismatch}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded border border-slate-300 cursor-pointer"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    let connectedAddr = await web3Service.getConnectedAccount();
                    if (!connectedAddr) {
                      const connResult = await web3Service.connectWallet();
                      connectedAddr = extractAddressString(connResult);
                    }

                    const safeConnected = safeNormalizeAddress(connectedAddr);
                    const safeRegistered = safeNormalizeAddress(walletMismatch?.registeredWallet);

                    if (safeConnected && safeRegistered && safeConnected === safeRegistered) {
                      const originFlow = walletMismatch?.originFlow;
                      const targetCert = walletMismatch?.targetCert;
                      const rawAddress = extractAddressString(connectedAddr);

                      setWalletMismatch(null);
                      setFeedback({
                        type: 'success',
                        message: `MetaMask wallet verified (${rawAddress.slice(0, 8)}...)! You can now proceed with ${originFlow === 'revocation' ? 'credential revocation' : 'blockchain issuance'}.`,
                      });

                      if (originFlow === 'revocation' && targetCert) {
                        setRevokingCert(targetCert);
                        setRevocationReasonInput('');
                      }
                    } else {
                      const rawAddress = extractAddressString(connectedAddr);
                      setWalletMismatch((prev) => ({
                        ...prev,
                        connectedWallet: rawAddress || (prev ? prev.connectedWallet : 'No account connected'),
                      }));
                      setFeedback({
                        type: 'error',
                        message: 'Connected wallet still does not match the registered institutional issuer address.',
                      });
                    }
                  } catch (e) {
                    setFeedback({ type: 'error', message: e?.message || 'Failed to reconnect wallet.' });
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

      {/* Phase 10: Revocation Confirmation Modal */}
      {revokingCert && !walletMismatch?.isOpen && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-rose-300 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-rose-200">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-rose-100 text-rose-800 rounded">
                  <ShieldAlert className="w-5 h-5 text-rose-600" />
                </div>
                <h3 className="font-serif-academic text-base font-bold text-slate-900">
                  Revoke Academic Credential
                </h3>
              </div>
              <button
                onClick={() => {
                  setRevokingCert(null);
                  setRevocationReasonInput('');
                }}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-3.5 bg-rose-50 rounded border border-rose-200 text-rose-950 text-xs space-y-1.5 leading-relaxed">
              <div className="font-bold text-rose-800 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>PERMANENT & IRREVERSIBLE ON-CHAIN ACTION</span>
              </div>
              <p>
                Revoking this certificate executes an on-chain transaction calling <code className="bg-rose-100 px-1 py-0.5 rounded font-mono text-[11px]">revokeCertificate()</code> on the CertiChain smart contract. The certificate status will permanently change to <strong>REVOKED</strong> on the blockchain and public verification portal.
              </p>
            </div>

            <div className="bg-slate-50 p-3 rounded border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500 font-semibold">Candidate:</span>
                <span className="font-bold text-slate-900">{revokingCert.student_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-semibold">Roll Number:</span>
                <span className="font-mono-crypto font-bold text-[#0B192C]">{revokingCert.roll_number}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-semibold">Certificate ID:</span>
                <span className="font-mono-crypto font-bold text-purple-900">{revokingCert.certificate_id || revokingCert.issued_certificate_id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-semibold">Course:</span>
                <span className="font-medium text-slate-800">{revokingCert.course}</span>
              </div>
            </div>

            <form onSubmit={handleExecuteRevocation} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Revocation Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  value={revocationReasonInput}
                  onChange={(e) => setRevocationReasonInput(e.target.value)}
                  placeholder="Provide an authoritative reason for revocation (e.g. Academic misconduct, degree re-issuance, administrative annulment)..."
                  rows={3}
                  required
                  minLength={10}
                  className="w-full p-2.5 rounded border border-slate-300 focus:border-rose-500 focus:ring-1 focus:ring-rose-500 outline-none text-xs"
                />
                <span className="text-[10px] text-slate-400 block mt-1">
                  Minimum 10 characters required for audit and legal traceability. This will be stored off-chain and displayed on public verification.
                </span>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setRevokingCert(null);
                    setRevocationReasonInput('');
                  }}
                  disabled={actionLoading}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded border border-slate-300 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || revocationReasonInput.trim().length < 10}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 rounded shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Signing & Revoking...</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Confirm & Revoke on Blockchain</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Parcel-Delivery Style Transaction Progress Modal (Issuance / Revocation) */}
      {progressModal?.isOpen && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-300 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-lg ${progressModal.type === 'revocation' ? 'bg-rose-100 text-rose-700' : 'bg-purple-100 text-purple-700'}`}>
                  {progressModal.type === 'revocation' ? <ShieldAlert className="w-5 h-5" /> : <Link2 className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="font-serif-academic text-base font-bold text-slate-900">
                    {progressModal.title}
                  </h3>
                  <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-0.5">
                    <span>Started: {formatDateTime(progressModal.startedAt)}</span>
                    <span className="inline-flex items-center gap-1 font-mono-crypto font-semibold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200">
                      <Clock className="w-3 h-3 text-purple-600" />
                      {formatElapsed(progressModal.elapsedSeconds)}
                    </span>
                  </div>
                </div>
              </div>
              {progressModal.isComplete || progressModal.error ? (
                <button
                  onClick={() => setProgressModal((prev) => ({ ...prev, isOpen: false }))}
                  className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
                >
                  ✕
                </button>
              ) : null}
            </div>

            {/* Error Display */}
            {progressModal.error && (
              <div className="p-4 bg-rose-50 rounded-lg border border-rose-200 text-rose-950 text-xs space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-rose-800">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span className="leading-tight">
                    {typeof progressModal.error === 'object' && progressModal.error?.title
                      ? progressModal.error.title
                      : 'Transaction Error'}
                  </span>
                </div>
                <p className="text-rose-900 leading-relaxed break-words text-xs">
                  {typeof progressModal.error === 'object'
                    ? progressModal.error.message
                    : String(progressModal.error)}
                </p>
                {typeof progressModal.error === 'object' && progressModal.error?.instruction && (
                  <div className="text-[11px] text-rose-950 font-medium bg-rose-100/70 p-2.5 rounded border border-rose-200/80 leading-relaxed break-words">
                    <span className="font-bold">Recovery Guide: </span>
                    {progressModal.error.instruction}
                  </div>
                )}
                {typeof progressModal.error === 'object' && progressModal.error?.txHash && (
                  <div className="pt-1 text-[11px] text-rose-900 flex items-center justify-between gap-2 border-t border-rose-200/60">
                    <span className="font-semibold">Mined Tx:</span>
                    <span className="font-mono-crypto font-bold truncate max-w-[240px]">
                      {progressModal.error.txHash}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(progressModal.error.txHash, 'errTxHash')}
                      className="text-rose-700 hover:text-rose-900 cursor-pointer font-mono font-bold text-[10px]"
                    >
                      {copiedKey === 'errTxHash' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Parcel Delivery Steps Stepper */}
            <div className="space-y-4 py-2">
              {progressModal.steps.map((step, idx) => {
                const isStepCompleted = step.status === 'completed';
                const isStepActive = step.status === 'active';
                const isStepFailed = step.status === 'failed';
                const isStepPending = step.status === 'pending';

                return (
                  <div key={idx} className="flex items-start gap-3 relative">
                    {/* Stepper Vertical Connector Line */}
                    {idx < progressModal.steps.length - 1 && (
                      <div
                        className={`absolute left-[15px] top-[30px] w-0.5 h-[calc(100%-8px)] ${
                          isStepCompleted ? 'bg-emerald-500' : 'bg-slate-200'
                        }`}
                      />
                    )}

                    {/* Step Icon / Indicator */}
                    <div
                      className={`relative z-10 flex items-center justify-center w-8 h-8 rounded-full shrink-0 border-2 transition-all ${
                        isStepCompleted
                          ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                          : isStepFailed
                          ? 'bg-rose-100 border-rose-600 text-rose-700 ring-4 ring-rose-100'
                          : isStepActive
                          ? progressModal.type === 'revocation'
                            ? 'bg-rose-50 border-rose-600 text-rose-700 ring-4 ring-rose-100'
                            : 'bg-purple-50 border-purple-600 text-purple-700 ring-4 ring-purple-100'
                          : 'bg-slate-100 border-slate-300 text-slate-400'
                      }`}
                    >
                      {isStepCompleted ? (
                        <Check className="w-4 h-4" />
                      ) : isStepFailed ? (
                        <XCircle className="w-4 h-4 text-rose-600" />
                      ) : isStepActive ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <span className="text-xs font-bold">{idx + 1}</span>
                      )}
                    </div>

                    {/* Step Details */}
                    <div className="flex-1 min-w-0 pt-0.5">
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-bold ${
                            isStepCompleted
                              ? 'text-emerald-900'
                              : isStepFailed
                              ? 'text-rose-900'
                              : isStepActive
                              ? 'text-slate-900'
                              : 'text-slate-400'
                          }`}
                        >
                          {step.title}
                        </span>
                        <span className="text-[10px] uppercase font-semibold">
                          {isStepCompleted && (
                            <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                              Completed
                            </span>
                          )}
                          {isStepFailed && (
                            <span className="text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200 font-semibold">
                              Failed
                            </span>
                          )}
                          {isStepActive && (
                            <span className={progressModal.type === 'revocation' ? 'text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200 animate-pulse' : 'text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200 animate-pulse'}>
                              In Progress
                            </span>
                          )}
                          {isStepPending && (
                            <span className="text-slate-400">Waiting</span>
                          )}
                        </span>
                      </div>
                      <p className={`text-[11px] mt-0.5 leading-relaxed break-words ${isStepFailed ? 'text-rose-700 font-medium' : isStepActive ? 'text-slate-700 font-medium' : 'text-slate-500'}`}>
                        {step.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Success Summary & On-Chain Confirmation */}
            {progressModal.isComplete && (
              <div className="p-3.5 bg-emerald-50 rounded-lg border border-emerald-200 text-emerald-950 space-y-2 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {progressModal.type === 'revocation' ? 'Certificate Revocation Verified & Synced!' : 'Blockchain Registration Verified & Synced!'}
                  </span>
                </div>
                {progressModal.txHash && (
                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between text-[11px] text-emerald-900">
                      <span className="font-semibold">Transaction Hash:</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(progressModal.txHash, 'progressTxHash')}
                        className="text-emerald-700 hover:text-emerald-900 p-0.5 cursor-pointer inline-flex items-center gap-1"
                        title="Copy Tx Hash"
                      >
                        {copiedKey === 'progressTxHash' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span className="text-[10px] font-mono">Copy</span>
                      </button>
                    </div>
                    <div className="font-mono-crypto text-[11px] text-emerald-900 font-semibold truncate bg-white/70 p-1.5 rounded border border-emerald-200" title={progressModal.txHash}>
                      {progressModal.txHash}
                    </div>
                  </div>
                )}
                {progressModal.confirmedAt && (
                  <div className="text-[11px] text-emerald-800 flex justify-between pt-1">
                    <span className="font-semibold">Confirmed At:</span>
                    <span>{formatDateTime(progressModal.confirmedAt)}</span>
                  </div>
                )}
              </div>
            )}

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
              {progressModal.isComplete ? (
                <button
                  type="button"
                  onClick={() => setProgressModal((prev) => ({ ...prev, isOpen: false }))}
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded shadow-xs cursor-pointer"
                >
                  Done
                </button>
              ) : progressModal.error ? (
                <div className="flex items-center gap-2">
                  {progressModal.type === 'revocation' ? (
                    <button
                      type="button"
                      onClick={() => handleExecuteRevocation({ preventDefault: () => {} })}
                      className="px-4 py-2 text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 rounded shadow-xs cursor-pointer"
                    >
                      Retry Revocation
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const req = requests.find((r) => r.id === issuingRequestId) || selectedRequest;
                        if (req) handleRegisterBlockchain(req);
                      }}
                      className="px-4 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs cursor-pointer"
                    >
                      Retry Issuance
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setProgressModal((prev) => ({ ...prev, isOpen: false }))}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded border border-slate-300 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              ) : (
                <div className="text-xs text-slate-500 italic flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-purple-700" />
                  <span>Processing transaction on blockchain... Please do not close.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Registrar Before vs After Review & Approval Modal */}
      {selectedCorrection && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-300 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-purple-700" />
                <div>
                  <h3 className="font-serif-academic text-lg font-bold text-[#0B192C]">
                    Review & Authorize Academic Correction
                  </h3>
                  <p className="text-xs text-slate-500">
                    Before vs Proposed record comparison for Correction #{selectedCorrection.id}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedCorrection(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Department Verification Stamp */}
              <div className="p-3.5 bg-emerald-50 rounded-lg border border-emerald-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <div className="font-bold text-emerald-950 text-xs">Department Officer Verified</div>
                    <div className="text-[11px] text-emerald-800 mt-0.5">
                      Verified on {formatDateTime(selectedCorrection.verified_at)}
                      {selectedCorrection.verified_by_name ? ` by ${selectedCorrection.verified_by_name}` : ''}
                    </div>
                  </div>
                </div>
                <StatusBadge status="DEPARTMENT_VERIFIED" />
              </div>

              {/* Student Justification */}
              <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                  Student Correction Justification & Evidence
                </span>
                <p className="text-slate-800 text-xs leading-relaxed italic">
                  "{selectedCorrection.correction_reason}"
                </p>
              </div>

              {/* Side-by-Side Comparison Table */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 font-bold text-[11px] uppercase tracking-wider text-slate-600 grid grid-cols-3">
                  <span>Record Field</span>
                  <span>Current / Before Value</span>
                  <span className="text-purple-800">Proposed / New Value</span>
                </div>
                <div className="divide-y divide-slate-200 bg-white text-xs">
                  {/* Full Name */}
                  <div className="px-4 py-2.5 grid grid-cols-3 items-center">
                    <span className="font-semibold text-slate-600">Full Name</span>
                    <span className="text-slate-700">{selectedCorrection.student_name || '—'}</span>
                    <span className="font-bold text-purple-950 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      {selectedCorrection.proposed_full_name}
                    </span>
                  </div>

                  {/* Roll Number */}
                  <div className="px-4 py-2.5 grid grid-cols-3 items-center">
                    <span className="font-semibold text-slate-600">Roll Number</span>
                    <span className="font-mono text-slate-700">{selectedCorrection.roll_number || '—'}</span>
                    <span className="font-mono font-bold text-purple-950 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      {selectedCorrection.proposed_roll_number}
                    </span>
                  </div>

                  {/* Course */}
                  <div className="px-4 py-2.5 grid grid-cols-3 items-center">
                    <span className="font-semibold text-slate-600">Degree Course</span>
                    <span className="text-slate-700">{selectedCorrection.current_course || '—'}</span>
                    <span className="font-bold text-purple-950 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      {selectedCorrection.proposed_course}
                    </span>
                  </div>

                  {/* Graduation Year */}
                  <div className="px-4 py-2.5 grid grid-cols-3 items-center">
                    <span className="font-semibold text-slate-600">Graduation Year</span>
                    <span className="text-slate-700">{selectedCorrection.current_graduation_year || '—'}</span>
                    <span className="font-bold text-purple-950 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      {selectedCorrection.proposed_graduation_year}
                    </span>
                  </div>

                  {/* Derived Academic Timeline */}
                  {selectedCorrection.proposed_graduation_year && (
                    <div className="px-4 py-2.5 grid grid-cols-3 items-center bg-purple-50/40">
                      <span className="font-semibold text-purple-900">Derived Academic Timeline</span>
                      <span className="text-slate-500">
                        {selectedCorrection.current_graduation_year ? `${selectedCorrection.current_graduation_year - 4} – ${selectedCorrection.current_graduation_year}` : '—'}
                      </span>
                      <span className="font-bold text-purple-950 bg-purple-100/70 px-2 py-0.5 rounded border border-purple-300">
                        {selectedCorrection.proposed_graduation_year - 4} – {selectedCorrection.proposed_graduation_year}
                      </span>
                    </div>
                  )}

                  {/* CGPA */}
                  <div className="px-4 py-2.5 grid grid-cols-3 items-center">
                    <span className="font-semibold text-slate-600">Cumulative GPA</span>
                    <span className="text-slate-700">{selectedCorrection.current_cgpa || '—'}</span>
                    <span className="font-extrabold text-purple-950 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      {selectedCorrection.proposed_cgpa} CGPA
                    </span>
                  </div>

                  {/* Grade */}
                  <div className="px-4 py-2.5 grid grid-cols-3 items-center">
                    <span className="font-semibold text-slate-600">Grade Classification</span>
                    <span className="text-slate-700">{selectedCorrection.current_grade || '—'}</span>
                    <span className="font-semibold text-purple-950 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      {selectedCorrection.proposed_grade || '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Warning Notice */}
              <div className="p-3 bg-amber-50 rounded border border-amber-200 text-xs text-amber-900 leading-relaxed space-y-1">
                <div>
                  <span className="font-bold">Authoritative Update Notice:</span> Approving this correction will atomically update the student's authoritative database profile (`student_profiles` & `users.full_name`) with derived cohort timeline (`admission_year = graduation_year - 4`) and record before/after audit entries.
                </div>
                <div className="text-[11px] text-emerald-800 font-semibold">
                  ✓ These corrected academic records will be used for the next certificate issuance.
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
              {selectedCorrection.status === 'DEPARTMENT_VERIFIED' ? (
                <div className="flex gap-2">
                  <button
                    onClick={() => handleApproveCorrection(selectedCorrection.id)}
                    disabled={correctionActionLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-purple-800 hover:bg-purple-900 rounded shadow-xs cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-300" />
                    <span>{correctionActionLoading ? 'Authorizing...' : 'Approve & Update Student Record'}</span>
                  </button>
                  <button
                    onClick={() => {
                      setRejectingCorrection(selectedCorrection);
                      setCorrectionRejectionReason('');
                    }}
                    disabled={correctionActionLoading}
                    className="px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 border border-rose-300 rounded cursor-pointer transition-colors"
                  >
                    Reject Correction
                  </button>
                </div>
              ) : (
                <div />
              )}

              <button
                onClick={() => setSelectedCorrection(null)}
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
              Specify the institutional justification for rejecting correction #{rejectingCorrection.id} for{' '}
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
                  placeholder="e.g. Discrepancy in official university registry archives."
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
                  disabled={correctionActionLoading || !correctionRejectionReason.trim()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {correctionActionLoading ? 'Rejecting...' : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
