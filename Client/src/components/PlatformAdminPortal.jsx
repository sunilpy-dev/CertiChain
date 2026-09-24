import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { api } from '../services/api';
import { web3Service } from '../services/web3Service';
import { useToast } from '../context/ToastContext';
import {
  ShieldCheck,
  Building2,
  Users,
  BarChart3,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  Award,
  FileText,
  Lock,
  Calendar,
  Mail,
  Activity,
  Plus,
  UserPlus,
  BookOpen,
  ChevronRight,
  Sparkles,
  Eye,
  EyeOff,
  Wallet,
  Globe,
  Edit3,
  Copy,
  Check,
  AlertTriangle,
} from 'lucide-react';

export const PlatformAdminPortal = ({ user, currentTab = 'institutions' }) => {
  const { showToast, showSuccess, showError, showWarning, showInfo } = useToast();
  const setFeedback = (fb) => {
    if (fb && fb.message) {
      showToast({ type: fb.type || 'info', message: fb.message });
    }
  };
  const [activeTab, setActiveTab] = useState(currentTab);
  const [institutions, setInstitutions] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal States
  const [showInstitutionModal, setShowInstitutionModal] = useState(false);
  const [editingInstitution, setEditingInstitution] = useState(null);
  const [showRotateWarningModal, setShowRotateWarningModal] = useState(false);
  const [institutionForm, setInstitutionForm] = useState({
    name: '',
    code: '',
    email_domain: '',
    address: '',
    wallet_address: '',
  });

  const [showDepartmentModal, setShowDepartmentModal] = useState(false);
  const [departmentForm, setDepartmentForm] = useState({
    institution_id: '',
    name: '',
    code: '',
  });

  const [showAuthorityModal, setShowAuthorityModal] = useState(false);
  const [authorityEmailLocal, setAuthorityEmailLocal] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authorityForm, setAuthorityForm] = useState({
    fullName: '',
    email: '',
    password: 'Password@123',
    role: 'INSTITUTION_ADMIN',
    institutionId: '',
    departmentId: '',
  });
  const [actionLoading, setActionLoading] = useState(false);
  const [walletConnecting, setWalletConnecting] = useState(false);
  const [authorizingWallet, setAuthorizingWallet] = useState(false);
  const [contractOwner, setContractOwner] = useState('');
  const [connectedWallet, setConnectedWallet] = useState('');
  const [institutionAuthMap, setInstitutionAuthMap] = useState({});
  const [liveWalletVerification, setLiveWalletVerification] = useState({
    status: 'UNCHECKED', // 'UNCHECKED' | 'NOT_CONFIGURED' | 'VERIFIED' | 'UNAUTHORIZED_ISSUER' | 'WALLET_MISMATCH' | 'NETWORK_MISMATCH' | 'VERIFICATION_UNAVAILABLE'
    connectedAddress: null,
    contractOwner: '',
    isContractOwner: false,
    isAuthorizedIssuer: false,
    chainId: null,
    rpcAvailable: false,
    message: '',
  });

  const isOwnerVerified = Boolean(
    connectedWallet &&
      contractOwner &&
      connectedWallet.trim().toLowerCase() === contractOwner.trim().toLowerCase()
  );

  const fetchOnChainState = async (insts = institutions) => {
    try {
      const [owner, connected] = await Promise.all([
        web3Service.getContractOwner().catch(() => ''),
        web3Service.getConnectedAccount().catch(() => ''),
      ]);
      setContractOwner(owner || '');
      setConnectedWallet(connected || '');

      if (insts && insts.length > 0) {
        const authResults = {};
        await Promise.all(
          insts.map(async (inst) => {
            if (inst.wallet_address && ethers.isAddress(inst.wallet_address.trim())) {
              const res = await web3Service
                .checkIsAuthorizedIssuer(inst.wallet_address.trim())
                .catch(() => ({ isAuthorized: false, owner: '' }));
              authResults[inst.id] = { isAuthorized: Boolean(res.isAuthorized), checked: true };
            } else {
              authResults[inst.id] = { isAuthorized: false, checked: false };
            }
          })
        );
        setInstitutionAuthMap(authResults);
      }
    } catch (err) {
      console.error('Error fetching on-chain state in PlatformAdminPortal:', err);
    }
  };

  const checkLiveWallet = async (walletAddress) => {
    if (!walletAddress || !ethers.isAddress(walletAddress.trim())) {
      setLiveWalletVerification({
        status: 'NOT_CONFIGURED',
        connectedAddress: null,
        contractOwner: '',
        isContractOwner: false,
        isAuthorizedIssuer: false,
        chainId: null,
        rpcAvailable: false,
        message: 'No valid EVM address configured.',
      });
      return;
    }

    try {
      const cleanTarget = ethers.getAddress(walletAddress.trim());
      const [authRes, owner, connected] = await Promise.all([
        web3Service.checkIsAuthorizedIssuer(cleanTarget),
        web3Service.getContractOwner().catch(() => ''),
        web3Service.getConnectedAccount().catch(() => ''),
      ]);
      const activeOwner = owner || authRes.owner || '';
      const activeConnected = connected ? ethers.getAddress(connected) : '';
      const isOwner = Boolean(
        activeConnected &&
        activeOwner &&
        activeConnected.toLowerCase() === activeOwner.toLowerCase()
      );
      setContractOwner(activeOwner);
      setConnectedWallet(activeConnected);
      setLiveWalletVerification({
        status: authRes.isAuthorized ? 'VERIFIED' : 'UNAUTHORIZED_ISSUER',
        connectedAddress: activeConnected,
        contractOwner: activeOwner,
        isContractOwner: isOwner,
        isAuthorizedIssuer: Boolean(authRes.isAuthorized),
        chainId: null,
        rpcAvailable: true,
        message: authRes.isAuthorized
          ? 'Institution issuer wallet is authorized on-chain.'
          : 'Pending Platform Authorization',
      });

      // Synchronize institutionAuthMap for the target institution if present
      const matchedInst = institutions.find(
        (i) => i.wallet_address && ethers.isAddress(i.wallet_address.trim()) &&
               ethers.getAddress(i.wallet_address.trim()) === cleanTarget
      );
      if (matchedInst) {
        setInstitutionAuthMap((prev) => ({
          ...prev,
          [matchedInst.id]: { isAuthorized: Boolean(authRes.isAuthorized), checked: true },
        }));
      }
    } catch (err) {
      setLiveWalletVerification({
        status: 'VERIFICATION_UNAVAILABLE',
        connectedAddress: null,
        contractOwner: '',
        isContractOwner: false,
        isAuthorizedIssuer: false,
        chainId: null,
        rpcAvailable: false,
        message: err.message || 'Verification unavailable.',
      });
    }
  };

  const handleAuthorizeIssuer = async (walletAddress) => {
    if (!walletAddress || !ethers.isAddress(walletAddress.trim())) {
      setFeedback({ type: 'error', message: 'Please provide a valid Ethereum wallet address to authorize.' });
      return;
    }

    const cleanWallet = ethers.getAddress(walletAddress.trim());

    // Refresh contract owner & connected wallet to ensure accurate state
    let activeOwner = contractOwner;
    let activeConnected = connectedWallet;
    try {
      activeOwner = await web3Service.getContractOwner();
      activeConnected = await web3Service.getConnectedAccount();
      setContractOwner(activeOwner);
      setConnectedWallet(activeConnected);
    } catch {
      // use current state
    }

    if (
      !activeConnected ||
      !activeOwner ||
      activeConnected.trim().toLowerCase() !== activeOwner.trim().toLowerCase()
    ) {
      setFeedback({
        type: 'error',
        message: `Wrong Wallet for Platform Authorization. Authorization must be performed using the CertiChain smart-contract owner wallet (${activeOwner || 'Contract Owner'}). Your connected wallet is ${activeConnected || 'None'}.`,
      });
      return;
    }

    setAuthorizingWallet(true);
    try {
      setFeedback({ type: 'info', message: 'Verifying on-chain authorization state and preparing transaction in MetaMask...' });
      const res = await web3Service.authorizeIssuerOnChain(cleanWallet);
      if (res.alreadyAuthorized) {
        setFeedback({
          type: 'info',
          message: 'Issuer Already Authorized: This institutional wallet is already authorized on-chain.',
        });
      } else {
        setFeedback({
          type: 'success',
          message: `Issuer Authorized: Wallet ${cleanWallet.slice(0, 6)}...${cleanWallet.slice(-4)} authorized as on-chain issuer! (Tx: ${res.transactionHash?.slice(0, 10)}...)`,
        });
      }
      // Re-read directly from blockchain to update state immediately
      await checkLiveWallet(cleanWallet);
      await fetchOnChainState(institutions);
    } catch (err) {
      if (err.code === 'ALREADY_AUTHORIZED') {
        setFeedback({
          type: 'info',
          message: 'Issuer Already Authorized: This institutional wallet is already authorized on-chain.',
        });
        await checkLiveWallet(cleanWallet);
        await fetchOnChainState(institutions);
      } else {
        setFeedback({ type: 'error', message: err.message || 'Blockchain transaction failed. Please try again.' });
      }
    } finally {
      setAuthorizingWallet(false);
    }
  };

  // Re-check live wallet verification when modal is open or wallet address changes
  useEffect(() => {
    if (showInstitutionModal && institutionForm.wallet_address) {
      checkLiveWallet(institutionForm.wallet_address);
    } else if (showInstitutionModal && !institutionForm.wallet_address) {
      setLiveWalletVerification({
        status: 'NOT_CONFIGURED',
        connectedAddress: null,
        contractOwner: '',
        isContractOwner: false,
        isAuthorizedIssuer: false,
        chainId: null,
        rpcAvailable: false,
        message: 'No wallet address configured.',
      });
    }
  }, [showInstitutionModal, institutionForm.wallet_address]);

  // Listen to MetaMask account/chain changes
  useEffect(() => {
    const unsubAccounts = web3Service.onAccountsChanged((accounts) => {
      const active = accounts && accounts[0] ? ethers.getAddress(accounts[0]) : '';
      setConnectedWallet(active);
      if (showInstitutionModal && institutionForm.wallet_address) {
        checkLiveWallet(institutionForm.wallet_address);
      }
      fetchOnChainState(institutions);
    });

    const unsubChain = web3Service.onChainChanged(() => {
      if (showInstitutionModal && institutionForm.wallet_address) {
        checkLiveWallet(institutionForm.wallet_address);
      }
      fetchOnChainState(institutions);
    });

    return () => {
      unsubAccounts();
      unsubChain();
    };
  }, [showInstitutionModal, institutionForm.wallet_address, institutions]);

  useEffect(() => {
    setActiveTab(currentTab);
  }, [currentTab]);

  const fetchData = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const [instRes, deptsRes, usersRes, statsRes] = await Promise.all([
        api.listInstitutions().catch(() => ({ institutions: [] })),
        api.listAdminDepartments().catch(() => ({ departments: [] })),
        api.listUsers().catch(() => ({ users: [] })),
        api.getSystemStats().catch(() => ({ stats: {} })),
      ]);
      const fetchedInsts = instRes?.institutions || [];
      const fetchedDepts = deptsRes?.departments || [];
      setInstitutions(fetchedInsts);
      setDepartments(fetchedDepts);
      setUsers(usersRes?.users || []);
      setStats(statsRes?.stats || null);

      if (fetchedInsts.length > 0) {
        if (!departmentForm.institution_id) {
          setDepartmentForm((prev) => ({ ...prev, institution_id: fetchedInsts[0].id }));
        }
        if (!authorityForm.institutionId) {
          setAuthorityForm((prev) => ({ ...prev, institutionId: fetchedInsts[0].id }));
        }
      }

      fetchOnChainState(fetchedInsts);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenCreateInstitution = () => {
    setEditingInstitution(null);
    setInstitutionForm({
      name: '',
      code: '',
      email_domain: '',
      address: '',
      wallet_address: '',
    });
    setShowInstitutionModal(true);
  };

  const handleOpenEditInstitution = (inst) => {
    setEditingInstitution(inst);
    setInstitutionForm({
      name: inst.name || '',
      code: inst.code || '',
      email_domain: inst.email_domain || '',
      address: inst.address || '',
      wallet_address: inst.wallet_address || '',
    });
    setShowInstitutionModal(true);
    if (inst.wallet_address && ethers.isAddress(inst.wallet_address.trim())) {
      checkLiveWallet(inst.wallet_address.trim());
    }
  };

  const handleConnectWallet = async () => {
    setWalletConnecting(true);
    setFeedback(null);
    try {
      const { address } = await web3Service.connectWallet();
      const checksummed = ethers.getAddress(address);
      setConnectedWallet(checksummed);

      const owner = await web3Service.getContractOwner().catch(() => '');
      setContractOwner(owner);

      const isOwner = owner && checksummed.toLowerCase() === owner.toLowerCase();

      if (isOwner) {
        setFeedback({
          type: 'success',
          message: `Platform Admin contract owner wallet (${checksummed.slice(0, 6)}...${checksummed.slice(-4)}) connected and verified on Hardhat blockchain!`,
        });
      } else {
        setFeedback({
          type: 'warning',
          message: `Connected MetaMask wallet is ${checksummed.slice(0, 6)}...${checksummed.slice(-4)}. Note: Authorizing institutional issuer wallets requires the Smart Contract Owner wallet (${owner ? `${owner.slice(0, 6)}...${owner.slice(-4)}` : 'Contract Owner'}).`,
        });
      }

      if (showInstitutionModal && institutionForm.wallet_address) {
        checkLiveWallet(institutionForm.wallet_address);
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setWalletConnecting(false);
    }
  };

  const handleSaveInstitution = async (e) => {
    if (e) e.preventDefault();

    // Check if rotating existing wallet
    if (
      editingInstitution &&
      editingInstitution.wallet_address &&
      institutionForm.wallet_address &&
      editingInstitution.wallet_address.toLowerCase() !== institutionForm.wallet_address.toLowerCase() &&
      !showRotateWarningModal
    ) {
      setShowRotateWarningModal(true);
      return;
    }

    setActionLoading(true);
    setFeedback(null);
    try {
      let normalizedWallet = null;
      if (institutionForm.wallet_address && institutionForm.wallet_address.trim()) {
        if (!ethers.isAddress(institutionForm.wallet_address.trim())) {
          throw new Error('Please enter a valid 42-character Ethereum address (0x...).');
        }
        normalizedWallet = ethers.getAddress(institutionForm.wallet_address.trim());
      }

      let normalizedDomain = institutionForm.email_domain.trim().toLowerCase();
      if (normalizedDomain.startsWith('@')) normalizedDomain = normalizedDomain.substring(1);

      if (!normalizedDomain) {
        throw new Error('Institution email domain is required (e.g. mu.edu.local).');
      }
      const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/;
      if (!domainRegex.test(normalizedDomain)) {
        throw new Error('Enter a valid institutional email domain (e.g. mu.edu.local or tsec.edu.local). Single-word domains like "@mu" are invalid.');
      }

      if (editingInstitution) {
        const res = await api.updateInstitution(editingInstitution.id, {
          name: institutionForm.name,
          email_domain: normalizedDomain,
          address: institutionForm.address,
          wallet_address: normalizedWallet,
        });
        setFeedback({
          type: 'success',
          message: res.message || `Institution "${institutionForm.name}" updated successfully!`,
        });
      } else {
        const res = await api.createInstitution({
          name: institutionForm.name,
          code: institutionForm.code,
          email_domain: normalizedDomain,
          address: institutionForm.address,
          wallet_address: normalizedWallet,
        });
        setFeedback({
          type: 'success',
          message: `Institution "${res.institution?.name}" (${res.institution?.code}) onboarded successfully!`,
        });
      }

      setShowInstitutionModal(false);
      setShowRotateWarningModal(false);
      setEditingInstitution(null);
      setInstitutionForm({ name: '', code: '', email_domain: '', address: '', wallet_address: '' });
      await fetchData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    setFeedback(null);
    try {
      const res = await api.createDepartment(departmentForm);
      setFeedback({
        type: 'success',
        message: `Department "${res.department?.name}" (${res.department?.code}) created successfully!`,
      });
      setShowDepartmentModal(false);
      setDepartmentForm({
        institution_id: institutions[0]?.id || '',
        name: '',
        code: '',
      });
      await fetchData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenAuthorityModal = () => {
    setShowPassword(false);
    const firstInst = institutions[0];
    const firstInstDepts = departments.filter((d) => (d.institution_id || d.institutionId) === firstInst?.id);
    setAuthorityEmailLocal('registrar');
    setAuthorityForm({
      fullName: '',
      email: '',
      password: 'Password@123',
      role: 'INSTITUTION_ADMIN',
      institutionId: firstInst?.id || '',
      departmentId: firstInstDepts[0]?.id || '',
    });
    setShowAuthorityModal(true);
  };

  const handleProvisionAuthority = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    setFeedback(null);
    try {
      const selectedInst = institutions.find((i) => i.id === authorityForm.institutionId);
      if (!selectedInst || !selectedInst.email_domain) {
        throw new Error('The selected institution does not have a configured email domain. Please configure an email domain for this institution first.');
      }
      const domain = selectedInst.email_domain.trim().toLowerCase();
      let cleanLocal = authorityEmailLocal.trim().toLowerCase();
      if (cleanLocal.includes('@')) {
        cleanLocal = cleanLocal.split('@')[0].trim();
      }
      if (!cleanLocal || !/^[a-zA-Z0-9._-]+$/.test(cleanLocal)) {
        throw new Error('Enter a valid institutional email address.');
      }
      const finalEmail = `${cleanLocal}@${domain}`;

      let targetDeptId = null;
      if (authorityForm.role === 'DEPARTMENT_OFFICER') {
        const availableDepts = departments.filter(
          (d) => (d.institution_id || d.institutionId) === authorityForm.institutionId
        );
        targetDeptId = (authorityForm.departmentId || availableDepts[0]?.id || '').trim();
        if (!targetDeptId) {
          throw new Error('Department ID is required for Department Officer accounts. Please select a valid department.');
        }
        const matchingDept = availableDepts.find((d) => d.id === targetDeptId);
        if (!matchingDept) {
          throw new Error('The selected department does not belong to the selected institution.');
        }
      }

      const payload = {
        fullName: authorityForm.fullName.trim(),
        email: finalEmail,
        password: authorityForm.password,
        role: authorityForm.role,
        roleAuthorityTier: authorityForm.role,
        institutionId: authorityForm.institutionId,
        institution_id: authorityForm.institutionId,
        departmentId: targetDeptId,
        department_id: targetDeptId,
      };

      const res = await api.provisionAuthority(payload);
      setFeedback({
        type: 'success',
        message: `${res.message || 'Authority account provisioned successfully!'}`,
      });
      setShowAuthorityModal(false);
      setAuthorityEmailLocal('');
      const defaultInst = institutions[0];
      const defaultDepts = departments.filter((d) => (d.institution_id || d.institutionId) === defaultInst?.id);
      setAuthorityForm({
        fullName: '',
        email: '',
        password: 'Password@123',
        role: 'INSTITUTION_ADMIN',
        institutionId: defaultInst?.id || '',
        departmentId: defaultDepts[0]?.id || '',
      });
      await fetchData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesRole = userRoleFilter === 'ALL' || u.role === userRoleFilter;
    const uName = u.fullName || u.full_name || '';
    const uEmail = u.email || '';
    const uInst = u.institutionName || u.institution_name || '';
    const uDept = u.departmentName || u.department_name || '';
    const matchesSearch =
      !searchQuery ||
      uName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      uEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
      uInst.toLowerCase().includes(searchQuery.toLowerCase()) ||
      uDept.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesRole && matchesSearch;
  });

  const filteredInstitutions = institutions.filter((inst) => {
    return (
      !searchQuery ||
      inst.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inst.code?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const filteredDepartments = departments.filter((d) => {
    return (
      !searchQuery ||
      d.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.institution_name?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const getRoleBadge = (role) => {
    switch (role) {
      case 'PLATFORM_ADMIN':
        return (
          <span className="px-2.5 py-0.5 rounded font-bold text-[10px] whitespace-nowrap bg-red-50 text-red-800 border border-red-200">
            Platform Admin
          </span>
        );
      case 'INSTITUTION_ADMIN':
        return (
          <span className="px-2.5 py-0.5 rounded font-bold text-[10px] whitespace-nowrap bg-purple-50 text-purple-800 border border-purple-200">
            Registrar / Admin
          </span>
        );
      case 'DEPARTMENT_OFFICER':
        return (
          <span className="px-2.5 py-0.5 rounded font-bold text-[10px] whitespace-nowrap bg-emerald-50 text-emerald-800 border border-emerald-200">
            Dept Officer
          </span>
        );
      case 'STUDENT':
        return (
          <span className="px-2.5 py-0.5 rounded font-bold text-[10px] whitespace-nowrap bg-blue-50 text-blue-800 border border-blue-200">
            Student
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded font-bold text-[10px] whitespace-nowrap bg-slate-100 text-slate-700">
            {role}
          </span>
        );
    }
  };

  const deptsForSelectedInst = departments.filter(
    (d) => (d.institution_id || d.institutionId) === authorityForm.institutionId
  );

  return (
    <div className="space-y-6">
      {/* Header & Context */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-red-50 text-red-800 border border-red-200">
              Platform Master Administration
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-500">Global System Orchestration</span>
          </div>
          <h1 className="font-serif-academic text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
            {activeTab === 'users'
              ? 'Institutional User Directory & RBAC'
              : activeTab === 'departments'
              ? 'Academic Department Registry'
              : activeTab === 'stats'
              ? 'Platform Analytics & Audit Metrics'
              : 'Registered Educational Institutions'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {activeTab === 'users'
              ? 'Global registry of authenticated accounts across all academic institutions and role tiers.'
              : activeTab === 'departments'
              ? 'Academic faculty departments, assigned officers, and department-level student tallies.'
              : activeTab === 'stats'
              ? 'Real-time telemetry, transaction throughput, and verifiable audit records.'
              : 'Multi-tenant educational institutions provisioned on the CertiChain decentralized network.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {activeTab === 'institutions' && (
            <button
              onClick={() => setShowInstitutionModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Onboard Institution</span>
            </button>
          )}

          {activeTab === 'departments' && (
            <button
              onClick={() => setShowDepartmentModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Department</span>
            </button>
          )}

          {activeTab === 'users' && (
            <button
              onClick={() => setShowAuthorityModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Provision Authority</span>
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

      {/* Global Telemetry Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Institutions</div>
            <div className="text-2xl font-extrabold text-[#0B192C] mt-1">
              {stats?.institutionsCount ?? institutions.length}
            </div>
          </div>
          <div className="p-3 bg-purple-50 text-purple-700 rounded border border-purple-200/60">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Departments</div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1">
              {departments.length}
            </div>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-700 rounded border border-emerald-200/60">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Users</div>
            <div className="text-2xl font-extrabold text-blue-600 mt-1">
              {stats?.usersCount ?? users.length}
            </div>
          </div>
          <div className="p-3 bg-blue-50 text-blue-700 rounded border border-blue-200/60">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Issued Credentials</div>
            <div className="text-2xl font-extrabold text-amber-600 mt-1">
              {stats?.certificatesCount ?? 0}
            </div>
          </div>
          <div className="p-3 bg-amber-50 text-amber-700 rounded border border-amber-200/60">
            <Award className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* View Switcher Tabs */}
      <div className="flex border-b border-slate-200 gap-4 text-xs font-semibold overflow-x-auto pb-1">
        <button
          onClick={() => setActiveTab('institutions')}
          className={`pb-2.5 transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'institutions'
              ? 'border-[#0B192C] text-[#0B192C] font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Educational Institutions ({institutions.length})
        </button>
        <button
          onClick={() => setActiveTab('departments')}
          className={`pb-2.5 transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'departments'
              ? 'border-[#0B192C] text-[#0B192C] font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Academic Departments ({departments.length})
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`pb-2.5 transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'users'
              ? 'border-[#0B192C] text-[#0B192C] font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          User Directory & RBAC ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('stats')}
          className={`pb-2.5 transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'stats'
              ? 'border-[#0B192C] text-[#0B192C] font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          System Audit & Metrics
        </button>
      </div>

      {/* ======================================================== */}
      {/* TAB 1: INSTITUTIONS */}
      {/* ======================================================== */}
      {activeTab === 'institutions' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search institution name or code..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
              />
            </div>
            <button
              onClick={handleOpenCreateInstitution}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#0B192C] rounded shadow-xs hover:bg-[#1E3E62] transition-colors cursor-pointer self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Onboard New Institution</span>
            </button>
          </div>

          <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-slate-500">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#0B192C]" />
                <p className="text-xs font-semibold">Loading Institutions...</p>
              </div>
            ) : filteredInstitutions.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <Building2 className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <p className="text-sm font-bold text-slate-700">No institutions found</p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="p-4">Institution Name & Domain</th>
                        <th className="p-4">Unique Code</th>
                        <th className="p-4">Issuer Wallet</th>
                        <th className="p-4">On-Chain Status</th>
                        <th className="p-4">Departments</th>
                        <th className="p-4">Users</th>
                        <th className="p-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredInstitutions.map((inst) => (
                        <tr key={inst.id} className="hover:bg-slate-50/75 transition-colors">
                          <td className="p-4">
                            <div className="font-bold text-slate-900 flex items-center gap-2">
                              <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                              <span>{inst.name}</span>
                            </div>
                            {inst.email_domain ? (
                              <div className="flex items-center gap-1 text-[11px] text-slate-500 font-mono-crypto mt-0.5 ml-6">
                                <Globe className="w-3 h-3 text-slate-400" />
                                <span>@{inst.email_domain}</span>
                              </div>
                            ) : (
                              <div className="text-[10px] text-amber-600 italic mt-0.5 ml-6">No email domain</div>
                            )}
                          </td>
                          <td className="p-4 font-mono-crypto font-bold text-[#0B192C]">{inst.code}</td>
                          <td className="p-4">
                            {inst.wallet_address ? (
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono-crypto font-semibold bg-slate-100 text-slate-800 border border-slate-300" title={`Configured Issuer Wallet: ${inst.wallet_address}`}>
                                <Wallet className="w-3 h-3 text-slate-600 shrink-0" />
                                <span>{inst.wallet_address.slice(0, 6)}...{inst.wallet_address.slice(-4)}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                                <span>Not configured</span>
                              </span>
                            )}
                          </td>
                          <td className="p-4">
                            {!inst.wallet_address ? (
                              <span className="text-[11px] text-slate-400 italic">—</span>
                            ) : institutionAuthMap[inst.id]?.isAuthorized ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>Authorized</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200" title="This wallet has not yet been authorized on-chain by Platform Admin.">
                                <AlertTriangle className="w-3 h-3 text-amber-600" />
                                <span>Not Authorized</span>
                              </span>
                            )}
                          </td>
                          <td className="p-4 text-slate-700 font-semibold">{inst.departments_count ?? '—'}</td>
                          <td className="p-4 text-slate-700 font-semibold">{inst.users_count ?? '—'}</td>
                          <td className="p-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {inst.wallet_address && !institutionAuthMap[inst.id]?.isAuthorized && (
                                <button
                                  onClick={() => handleOpenEditInstitution(inst)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded border border-amber-300 transition-colors cursor-pointer"
                                  title="Authorize this institution's registered issuer wallet on the smart contract"
                                >
                                  <ShieldCheck className="w-3 h-3 text-amber-700" />
                                  <span>Authorize</span>
                                </button>
                              )}
                              <button
                                onClick={() => handleOpenEditInstitution(inst)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0B192C] hover:bg-slate-100 rounded border border-slate-300 transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Configure</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card Layout */}
                <div className="md:hidden divide-y divide-slate-200">
                  {filteredInstitutions.map((inst) => (
                    <div key={inst.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                            <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                            <span>{inst.name}</span>
                          </div>
                          <div className="font-mono-crypto text-xs text-[#0B192C] font-semibold mt-0.5">
                            Code: {inst.code} {inst.email_domain ? `• @${inst.email_domain}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          {inst.wallet_address && !institutionAuthMap[inst.id]?.isAuthorized && (
                            <button
                              onClick={() => handleOpenEditInstitution(inst)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded border border-amber-300 shrink-0 cursor-pointer"
                            >
                              <ShieldCheck className="w-3 h-3 text-amber-700" />
                              <span>Authorize</span>
                            </button>
                          )}
                          <button
                            onClick={() => handleOpenEditInstitution(inst)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#0B192C] bg-slate-100 hover:bg-slate-200 rounded border border-slate-300 shrink-0 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Configure</span>
                          </button>
                        </div>
                      </div>

                      <div className="p-2.5 rounded bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400 text-[10px] font-bold uppercase">Issuer Wallet:</span>
                          {inst.wallet_address ? (
                            <span className="font-mono-crypto text-[11px] font-semibold text-slate-700">
                              {inst.wallet_address.slice(0, 6)}...{inst.wallet_address.slice(-4)}
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-slate-500">Not configured</span>
                          )}
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400 text-[10px] font-bold uppercase">On-Chain Status:</span>
                          {!inst.wallet_address ? (
                            <span className="text-[11px] text-slate-400 italic">—</span>
                          ) : institutionAuthMap[inst.id]?.isAuthorized ? (
                            <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Authorized</span>
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 text-amber-600" />
                              <span>Not Authorized</span>
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-200">
                          <div>
                            <span className="text-slate-400 text-[10px] font-bold block uppercase">Departments</span>
                            <span className="font-bold text-slate-800">{inst.departments_count ?? 0}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] font-bold block uppercase">Total Users</span>
                            <span className="font-bold text-slate-800">{inst.users_count ?? 0}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: DEPARTMENTS */}
      {/* ======================================================== */}
      {activeTab === 'departments' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search department, code, institution..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
              />
            </div>
            <button
              onClick={() => setShowDepartmentModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#0B192C] rounded shadow-xs hover:bg-[#1E3E62] transition-colors cursor-pointer self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Department</span>
            </button>
          </div>

          <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-slate-500">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#0B192C]" />
                <p className="text-xs font-semibold">Loading Departments...</p>
              </div>
            ) : filteredDepartments.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <BookOpen className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <p className="text-sm font-bold text-slate-700">No departments configured</p>
                <button
                  onClick={() => setShowDepartmentModal(true)}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B192C] rounded cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create First Department</span>
                </button>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="p-4">Department Name & Code</th>
                        <th className="p-4">Institution</th>
                        <th className="p-4">Assigned Department Officer</th>
                        <th className="p-4">Enrolled Students</th>
                        <th className="p-4 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredDepartments.map((dept) => (
                        <tr key={dept.id} className="hover:bg-slate-50/75 transition-colors">
                          <td className="p-4">
                            <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
                              <BookOpen className="w-4 h-4 text-slate-400 shrink-0" />
                              <span>{dept.name}</span>
                            </div>
                            <div className="font-mono-crypto font-bold text-[#0B192C] text-xs mt-0.5">
                              Code: {dept.code}
                            </div>
                          </td>
                          <td className="p-4 text-slate-800 font-semibold">{dept.institution_name}</td>
                          <td className="p-4">
                            {dept.officer_name ? (
                              <div>
                                <div className="font-bold text-emerald-800">{dept.officer_name}</div>
                                <div className="text-[11px] text-slate-500 font-mono-crypto">{dept.officer_email}</div>
                              </div>
                            ) : (
                              <span className="text-slate-400 italic text-[11px]">Unassigned</span>
                            )}
                          </td>
                          <td className="p-4 font-extrabold text-slate-900">{dept.students_count ?? 0} Students</td>
                          <td className="p-4 text-right">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-bold whitespace-nowrap bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Active
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card Layout */}
                <div className="md:hidden divide-y divide-slate-200">
                  {filteredDepartments.map((dept) => (
                    <div key={dept.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                            <BookOpen className="w-4 h-4 text-slate-400 shrink-0" />
                            <span>{dept.name}</span>
                          </div>
                          <div className="font-mono-crypto text-xs text-[#0B192C] font-semibold mt-0.5">
                            Code: {dept.code} • {dept.institution_name}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Active
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded border border-slate-200/80">
                        <div>
                          <span className="text-slate-400 text-[10px] font-bold block uppercase">Assigned Officer</span>
                          <span className="font-semibold text-slate-800 truncate block">
                            {dept.officer_name || 'None'}
                          </span>
                          {dept.officer_email && (
                            <span className="text-slate-500 text-[10px] font-mono-crypto block truncate">
                              {dept.officer_email}
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="text-slate-400 text-[10px] font-bold block uppercase">Enrolled Students</span>
                          <span className="font-extrabold text-slate-900">{dept.students_count ?? 0}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 3: USER DIRECTORY & RBAC */}
      {/* ======================================================== */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col xl:flex-row gap-3 items-start xl:items-center justify-between">
            <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
              {[
                { id: 'ALL', label: 'All Users' },
                { id: 'PLATFORM_ADMIN', label: 'Platform Admins' },
                { id: 'INSTITUTION_ADMIN', label: 'Registrars' },
                { id: 'DEPARTMENT_OFFICER', label: 'Dept Officers' },
                { id: 'STUDENT', label: 'Students' },
              ].map((filter) => (
                <button
                  key={filter.id}
                  onClick={() => setUserRoleFilter(filter.id)}
                  className={`px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    userRoleFilter === filter.id
                      ? 'bg-[#0B192C] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5 w-full xl:w-auto shrink-0">
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search user name, email, dept..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
                />
              </div>
              <button
                onClick={() => setShowAuthorityModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#0B192C] rounded shadow-xs hover:bg-[#1E3E62] transition-colors cursor-pointer shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Provision Authority</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-slate-500">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#0B192C]" />
                <p className="text-xs font-semibold">Loading Users...</p>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <Users className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <p className="text-sm font-bold text-slate-700">No users found</p>
              </div>
            ) : (
              <>
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="p-4">User Name</th>
                        <th className="p-4">Email</th>
                        <th className="p-4">Role Tier</th>
                        <th className="p-4">Institution</th>
                        <th className="p-4">Department Scope</th>
                        <th className="p-4">Created Date</th>
                        <th className="p-4 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredUsers.map((u) => {
                        const userName = u.fullName || u.full_name || '—';
                        const institutionName = u.institutionName || u.institution_name || 'Global Platform';
                        const departmentName = u.departmentName || u.department_name || '—';
                        const createdAt = u.createdAt || u.created_at;
                        const isActive = u.isActive ?? u.is_active ?? true;

                        return (
                          <tr key={u.id} className="hover:bg-slate-50/75 transition-colors">
                            <td className="p-4 font-bold text-slate-900">{userName}</td>
                            <td className="p-4 font-mono-crypto text-slate-600">{u.email}</td>
                            <td className="p-4">{getRoleBadge(u.role)}</td>
                            <td className="p-4 text-slate-700">{institutionName}</td>
                            <td className="p-4 text-slate-700">
                              {u.role === 'DEPARTMENT_OFFICER' ? (
                                <span className="font-semibold text-emerald-800">{departmentName}</span>
                              ) : u.role === 'INSTITUTION_ADMIN' ? (
                                <span className="text-purple-800 font-semibold text-[11px]">All Departments</span>
                              ) : (
                                <span className="text-slate-500 text-[11px]">{departmentName}</span>
                              )}
                            </td>
                            <td className="p-4 text-slate-500">
                              {createdAt ? new Date(createdAt).toLocaleDateString() : '—'}
                            </td>
                            <td className="p-4 text-right">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-bold whitespace-nowrap ${
                                  isActive
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {isActive ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card Layout (<768px Viewports) */}
                <div className="md:hidden divide-y divide-slate-200">
                  {filteredUsers.map((u) => {
                    const userName = u.fullName || u.full_name || '—';
                    const institutionName = u.institutionName || u.institution_name || 'Global Platform';
                    const departmentName = u.departmentName || u.department_name || '—';
                    const createdAt = u.createdAt || u.created_at;
                    const isActive = u.isActive ?? u.is_active ?? true;

                    return (
                      <div key={u.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900 text-sm">{userName}</div>
                            <div className="text-[11px] text-slate-500 font-mono-crypto mt-0.5">{u.email}</div>
                          </div>
                          {getRoleBadge(u.role)}
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded border border-slate-200/80">
                          <div>
                            <span className="text-slate-400 text-[10px] font-bold block uppercase">Institution</span>
                            <span className="text-slate-800 font-semibold truncate block">{institutionName}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] font-bold block uppercase">Department</span>
                            <span className="text-slate-800 font-semibold truncate block">
                              {u.role === 'INSTITUTION_ADMIN' ? 'All Departments' : departmentName}
                            </span>
                          </div>
                        </div>

                        <div className="text-[11px] text-slate-500 flex items-center justify-between pt-0.5">
                          <span>Created: {createdAt ? new Date(createdAt).toLocaleDateString() : '—'}</span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap ${
                              isActive
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {isActive ? 'Active' : 'Inactive'}
                          </span>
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
      {/* TAB 4: SYSTEM AUDIT & STATS */}
      {/* ======================================================== */}
      {activeTab === 'stats' && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg border border-slate-300 p-6 shadow-xs space-y-4">
            <h3 className="font-serif-academic text-lg font-bold text-[#0B192C]">
              Platform System Telemetry & Integrity
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-slate-400 font-bold uppercase text-[10px]">Total System Audit Records</span>
                <div className="text-xl font-extrabold text-[#0B192C]">{stats?.recentAuditLogs?.length ?? 0}+ Logs</div>
                <div className="text-[11px] text-slate-500">Audit trail active for all multi-tenant mutations</div>
              </div>

              <div className="p-4 rounded bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-slate-400 font-bold uppercase text-[10px]">Architecture Mode</span>
                <div className="text-xl font-extrabold text-emerald-700">Multi-Tenant RBAC</div>
                <div className="text-[11px] text-slate-500">Enforced by PostgreSQL & Express JWT</div>
              </div>

              <div className="p-4 rounded bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-slate-400 font-bold uppercase text-[10px]">Blockchain Status</span>
                <div className="text-xl font-extrabold text-blue-700">Hardhat Node Ready</div>
                <div className="text-[11px] text-slate-500">Smart contracts compiled & verified</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 1: ONBOARD / CONFIGURE INSTITUTION */}
      {/* ======================================================== */}
      {showInstitutionModal && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-300 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-serif-academic text-base font-bold text-[#0B192C] flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#0B192C]" />
                {editingInstitution ? 'Configure Institution & Issuer Wallet' : 'Onboard Educational Institution'}
              </h3>
              <button
                onClick={() => {
                  setShowInstitutionModal(false);
                  setEditingInstitution(null);
                }}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveInstitution} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Institution Name <span className="text-rose-600">*</span>
                </label>
                <input
                  required
                  type="text"
                  value={institutionForm.name}
                  onChange={(e) => setInstitutionForm({ ...institutionForm, name: e.target.value })}
                  placeholder="e.g. Indian Institute of Technology Bombay"
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Unique Code <span className="text-rose-600">*</span>
                  </label>
                  <input
                    required
                    type="text"
                    disabled={Boolean(editingInstitution)}
                    value={institutionForm.code}
                    onChange={(e) => setInstitutionForm({ ...institutionForm, code: e.target.value.toUpperCase() })}
                    placeholder="e.g. IITB-2026"
                    className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none font-mono-crypto uppercase disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Email Domain <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3 text-slate-400 font-mono-crypto">@</span>
                    <input
                      required
                      type="text"
                      value={institutionForm.email_domain}
                      onChange={(e) => {
                        let val = e.target.value.trim().toLowerCase();
                        if (val.startsWith('@')) val = val.substring(1);
                        setInstitutionForm({ ...institutionForm, email_domain: val });
                      }}
                      placeholder="e.g. iitb.local or iitb.edu"
                      className="w-full pl-7 pr-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none font-mono-crypto"
                    />
                  </div>
                  <p className="text-[10px] text-slate-500 mt-0.5">Used to validate Registrar & student emails.</p>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Campus Address
                </label>
                <input
                  type="text"
                  value={institutionForm.address}
                  onChange={(e) => setInstitutionForm({ ...institutionForm, address: e.target.value })}
                  placeholder="e.g. Powai, Mumbai, Maharashtra 400076"
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
                />
              </div>

              {/* Institution Issuer Wallet Section */}
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-[#0B192C] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <Wallet className="w-4 h-4 text-purple-700" />
                    <span>Designated Ethereum Issuer Wallet</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleConnectWallet}
                    disabled={walletConnecting}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-white bg-purple-700 hover:bg-purple-800 rounded shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {walletConnecting ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Wallet className="w-3 h-3" />}
                    <span>Connect & Verify</span>
                  </button>
                </div>

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  The authoritative Ethereum address that signs blockchain issuance transactions for this institution. Optional during initial onboarding, but mandatory before certificate issuance.
                </p>

                <input
                  type="text"
                  value={institutionForm.wallet_address}
                  onChange={(e) => setInstitutionForm({ ...institutionForm, wallet_address: e.target.value })}
                  placeholder="e.g. 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-purple-700 outline-none font-mono-crypto"
                />

                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 font-semibold">Registry Configuration:</span>
                    {institutionForm.wallet_address && ethers.isAddress(institutionForm.wallet_address.trim()) ? (
                      <span className="font-mono-crypto font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-300">
                        Configured: {institutionForm.wallet_address.slice(0, 6)}...{institutionForm.wallet_address.slice(-4)}
                      </span>
                    ) : institutionForm.wallet_address ? (
                      <span className="text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                        ✕ Invalid EVM Address Format
                      </span>
                    ) : (
                      <span className="text-amber-800 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        Not configured
                      </span>
                    )}
                  </div>

                  {institutionForm.wallet_address && ethers.isAddress(institutionForm.wallet_address.trim()) && (
                    <div className="space-y-2.5 pt-2 border-t border-slate-200">
                      {/* Live Blockchain Authorization Card */}
                      <div className="p-3 rounded bg-white border border-slate-200 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                          <span className="font-bold text-[#0B192C] flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4 text-purple-700" />
                            <span>Blockchain Issuer Authorization</span>
                          </span>
                          {liveWalletVerification.isAuthorizedIssuer ? (
                            <span className="font-mono-crypto font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>✓ Authorized Issuer</span>
                            </span>
                          ) : (
                            <span className="font-mono-crypto font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                              <span>⚠ Pending Platform Authorization</span>
                            </span>
                          )}
                        </div>

                        {/* Addresses Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                          <div className="p-2.5 rounded bg-slate-50 border border-slate-200 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-slate-500 font-bold uppercase text-[9px] tracking-wider">Target Issuer Wallet</span>
                              {institutionForm.wallet_address && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(institutionForm.wallet_address);
                                    showToast({ type: 'info', message: 'Target wallet address copied to clipboard.' });
                                  }}
                                  className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                                  title="Copy Target Wallet Address"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                            <div
                              className="font-mono-crypto font-bold text-slate-900 truncate"
                              title={institutionForm.wallet_address}
                            >
                              {institutionForm.wallet_address ? `${institutionForm.wallet_address.slice(0, 6)}...${institutionForm.wallet_address.slice(-4)}` : 'Not configured'}
                            </div>
                          </div>

                          <div className="p-2.5 rounded bg-slate-50 border border-slate-200 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-slate-500 font-bold uppercase text-[9px] tracking-wider">Smart Contract Owner</span>
                              {contractOwner && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(contractOwner);
                                    showToast({ type: 'info', message: 'Contract owner address copied to clipboard.' });
                                  }}
                                  className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                                  title="Copy Contract Owner Address"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                            <div
                              className="font-mono-crypto font-bold text-purple-950 truncate"
                              title={contractOwner || 'Reading from contract...'}
                            >
                              {contractOwner ? `${contractOwner.slice(0, 6)}...${contractOwner.slice(-4)}` : 'Reading on-chain...'}
                            </div>
                          </div>
                        </div>

                        {/* Platform Owner Wallet Check & Action */}
                        <div className="space-y-2 pt-1 border-t border-slate-100">
                          <div className="flex items-center justify-between text-[11px] min-w-0">
                            <span className="text-slate-500 font-semibold shrink-0">Connected MetaMask Account:</span>
                            <span className="font-mono-crypto font-semibold text-slate-800 truncate ml-2" title={connectedWallet}>
                              {connectedWallet ? `${connectedWallet.slice(0, 6)}...${connectedWallet.slice(-4)}` : 'Disconnected'}
                            </span>
                          </div>

                          {!connectedWallet ? (
                            <div className="flex items-center justify-between p-2 rounded bg-slate-50 border border-slate-200">
                              <span className="text-slate-600 text-[11px]">Connect contract owner wallet to authorize on-chain:</span>
                              <button
                                type="button"
                                onClick={handleConnectWallet}
                                disabled={walletConnecting}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-white bg-purple-700 hover:bg-purple-800 rounded shadow-xs cursor-pointer"
                              >
                                {walletConnecting ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Wallet className="w-3 h-3" />}
                                <span>Connect Owner Wallet</span>
                              </button>
                            </div>
                          ) : isOwnerVerified ? (
                            <div className="p-2.5 rounded bg-emerald-50/70 border border-emerald-200 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1 text-emerald-900 text-[11px] font-bold">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>✓ Platform owner wallet verified</span>
                                </span>

                                {liveWalletVerification.isAuthorizedIssuer ? (
                                  <button
                                    type="button"
                                    disabled
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-800 bg-emerald-100 rounded border border-emerald-300 opacity-90 cursor-default"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>Authorized</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleAuthorizeIssuer(institutionForm.wallet_address)}
                                    disabled={authorizingWallet}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    {authorizingWallet ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                                    <span>Authorize Issuer On-Chain</span>
                                  </button>
                                )}
                              </div>

                              {liveWalletVerification.isAuthorizedIssuer && (
                                <p className="text-emerald-800 text-[11px]">
                                  This institution wallet is officially authorized on the CertiChain smart contract and ready for credential issuance.
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-xs space-y-1.5">
                              <div className="flex items-center gap-1.5 text-rose-800 font-bold text-[11px]">
                                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                <span>Wrong Wallet for Platform Authorization</span>
                              </div>
                              <p className="text-slate-600 text-[11px] leading-relaxed">
                                Authorization must be performed using the CertiChain smart-contract owner wallet.
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] font-mono-crypto bg-white p-2 rounded border border-rose-200 min-w-0">
                                <div className="min-w-0 overflow-hidden">
                                  <span className="text-slate-500 block font-sans font-semibold text-[9px] uppercase tracking-wider mb-0.5">Connected Wallet</span>
                                  <div className="font-bold text-rose-900 truncate" title={connectedWallet}>
                                    {connectedWallet ? `${connectedWallet.slice(0, 6)}...${connectedWallet.slice(-4)}` : 'None'}
                                  </div>
                                </div>
                                <div className="min-w-0 overflow-hidden">
                                  <span className="text-slate-500 block font-sans font-semibold text-[9px] uppercase tracking-wider mb-0.5">Required Contract Owner</span>
                                  <div className="font-bold text-emerald-900 truncate" title={contractOwner}>
                                    {contractOwner ? `${contractOwner.slice(0, 6)}...${contractOwner.slice(-4)}` : 'None'}
                                  </div>
                                </div>
                              </div>
                              <p className="text-amber-800 text-[11px] font-medium pt-0.5">
                                Switch to the contract owner account in MetaMask and click Connect & Verify again.
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowInstitutionModal(false);
                    setEditingInstitution(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded border border-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading ? 'Saving...' : editingInstitution ? 'Save Changes' : 'Confirm Institution'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 1.5: WALLET ROTATION WARNING CONFIRMATION */}
      {/* ======================================================== */}
      {showRotateWarningModal && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-amber-300 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-amber-800 pb-2 border-b border-amber-200">
              <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
              <h3 className="font-serif-academic text-base font-bold text-slate-900">
                Confirm Issuer Wallet Rotation
              </h3>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              You are changing the registered issuer wallet for <span className="font-bold text-slate-900">{editingInstitution?.name}</span>.
            </p>

            <div className="p-3 rounded bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1">
              <div><span className="font-bold">Previous Wallet:</span> <code className="font-mono text-[10px]">{editingInstitution?.wallet_address}</code></div>
              <div><span className="font-bold">New Registered Wallet:</span> <code className="font-mono text-[10px]">{institutionForm.wallet_address}</code></div>
              <p className="pt-1.5 text-slate-600">
                • The new wallet will be enforced for all future certificate issuances.<br />
                • Previously issued blockchain certificates remain permanently valid and cryptographically verifiable with their historical on-chain issuer address.
              </p>
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowRotateWarningModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded border border-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSaveInstitution(null)}
                disabled={actionLoading}
                className="px-4 py-2 text-xs font-bold text-white bg-amber-700 hover:bg-amber-800 rounded shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {actionLoading ? 'Updating...' : 'Acknowledge & Confirm Rotation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: ADD DEPARTMENT */}
      {/* ======================================================== */}
      {showDepartmentModal && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-300 max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-serif-academic text-base font-bold text-[#0B192C] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#0B192C]" />
                Create Academic Department
              </h3>
              <button
                onClick={() => setShowDepartmentModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateDepartment} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Parent Institution <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={departmentForm.institution_id}
                  onChange={(e) => setDepartmentForm({ ...departmentForm, institution_id: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none bg-white font-semibold text-slate-800"
                >
                  {institutions.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name} ({inst.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Department Name <span className="text-rose-600">*</span>
                </label>
                <input
                  required
                  type="text"
                  value={departmentForm.name}
                  onChange={(e) => setDepartmentForm({ ...departmentForm, name: e.target.value })}
                  placeholder="e.g. Mechanical Engineering"
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Department Code <span className="text-rose-600">*</span>
                </label>
                <input
                  required
                  type="text"
                  value={departmentForm.code}
                  onChange={(e) => setDepartmentForm({ ...departmentForm, code: e.target.value.toUpperCase() })}
                  placeholder="e.g. ME"
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none font-mono-crypto uppercase"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Used for student roll-number validation and officer assignment (e.g. 2022-ME-001).
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowDepartmentModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded border border-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading ? 'Creating...' : 'Create Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: PROVISION AUTHORITY */}
      {/* ======================================================== */}
      {showAuthorityModal && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-300 max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-serif-academic text-base font-bold text-[#0B192C] flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#0B192C]" />
                Provision Authority Account
              </h3>
              <button
                onClick={() => setShowAuthorityModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleProvisionAuthority} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Full Name <span className="text-rose-600">*</span>
                </label>
                <input
                  required
                  type="text"
                  value={authorityForm.fullName}
                  onChange={(e) => setAuthorityForm({ ...authorityForm, fullName: e.target.value })}
                  placeholder="e.g. Dr. Rajesh Sharma"
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Assigned Institution <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={authorityForm.institutionId}
                  onChange={(e) => {
                    const newInstId = e.target.value;
                    const instDepts = departments.filter((d) => (d.institution_id || d.institutionId) === newInstId);
                    const newDeptId = instDepts[0]?.id || '';
                    setAuthorityForm((prev) => ({
                      ...prev,
                      institutionId: newInstId,
                      departmentId: newDeptId,
                    }));
                    if (authorityForm.role === 'DEPARTMENT_OFFICER') {
                      if (instDepts[0]?.code) {
                        setAuthorityEmailLocal('officer.' + instDepts[0].code.toLowerCase());
                      } else {
                        setAuthorityEmailLocal('officer');
                      }
                    }
                  }}
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none bg-white font-semibold text-slate-800"
                >
                  {institutions.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name} ({inst.code}) {inst.email_domain ? `[@${inst.email_domain}]` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Institutional Email <span className="text-rose-600">*</span>
                </label>
                {(() => {
                  const selectedInst = institutions.find((i) => i.id === authorityForm.institutionId);
                  const instDomain = selectedInst?.email_domain;
                  if (!instDomain) {
                    return (
                      <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                        ⚠ The selected institution has no configured email domain. Configure an email domain for this institution first.
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-1">
                      <div className="flex items-center">
                        <input
                          required
                          type="text"
                          value={authorityEmailLocal}
                          onChange={(e) => setAuthorityEmailLocal(e.target.value)}
                          placeholder={authorityForm.role === 'INSTITUTION_ADMIN' ? 'registrar' : 'officer.cse'}
                          className="w-full px-3 py-2 text-xs rounded-l border border-slate-300 focus:border-[#0B192C] outline-none font-mono-crypto"
                        />
                        <span className="px-3 py-2 bg-slate-100 border border-l-0 border-slate-300 text-slate-700 font-mono-crypto text-xs rounded-r shrink-0">
                          @{instDomain}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-mono-crypto">
                        Full email:{' '}
                        <span className="font-bold text-[#0B192C]">
                          {authorityEmailLocal.trim().toLowerCase()
                            ? `${authorityEmailLocal.trim().toLowerCase().split('@')[0]}@${instDomain}`
                            : `—@${instDomain}`}
                        </span>
                      </p>
                    </div>
                  );
                })()}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Initial Password <span className="text-rose-600">*</span>
                </label>
                <div className="relative flex items-center">
                  <input
                    required
                    type={showPassword ? 'text' : 'password'}
                    value={authorityForm.password}
                    onChange={(e) => setAuthorityForm({ ...authorityForm, password: e.target.value })}
                    placeholder="Password@123"
                    className="w-full pl-3.5 pr-10 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Role Authority Tier <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={authorityForm.role}
                  onChange={(e) => {
                    const newRole = e.target.value;
                    const instDepts = departments.filter(
                      (d) => (d.institution_id || d.institutionId) === authorityForm.institutionId
                    );
                    let targetDeptId = authorityForm.departmentId;
                    if (newRole === 'DEPARTMENT_OFFICER') {
                      if (!targetDeptId || !instDepts.some((d) => d.id === targetDeptId)) {
                        targetDeptId = instDepts[0]?.id || '';
                      }
                    }
                    setAuthorityForm((prev) => ({
                      ...prev,
                      role: newRole,
                      departmentId: targetDeptId,
                    }));
                    if (newRole === 'INSTITUTION_ADMIN') {
                      setAuthorityEmailLocal('registrar');
                    } else if (newRole === 'DEPARTMENT_OFFICER') {
                      const dept = instDepts.find((d) => d.id === targetDeptId) || instDepts[0];
                      setAuthorityEmailLocal(dept?.code ? `officer.${dept.code.toLowerCase()}` : 'officer.cse');
                    }
                  }}
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none bg-white font-semibold text-slate-800"
                >
                  <option value="INSTITUTION_ADMIN">Institution Administrator / Registrar (All Depts)</option>
                  <option value="DEPARTMENT_OFFICER">Department Officer (Specific Dept)</option>
                </select>
              </div>

              {authorityForm.role === 'DEPARTMENT_OFFICER' && (
                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Assigned Department <span className="text-rose-600">*</span>
                  </label>
                  {deptsForSelectedInst.length > 0 ? (
                    <select
                      required
                      value={authorityForm.departmentId || deptsForSelectedInst[0]?.id || ''}
                      onChange={(e) => {
                        const newDeptId = e.target.value;
                        setAuthorityForm((prev) => ({ ...prev, departmentId: newDeptId }));
                        const dept = deptsForSelectedInst.find((d) => d.id === newDeptId);
                        if (dept?.code) {
                          setAuthorityEmailLocal(`officer.${dept.code.toLowerCase()}`);
                        }
                      }}
                      className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none bg-white font-semibold text-slate-800"
                    >
                      {deptsForSelectedInst.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.code})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800 text-[11px]">
                      No departments exist in this institution. Please create a department first.
                    </div>
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAuthorityModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded border border-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || (authorityForm.role === 'DEPARTMENT_OFFICER' && deptsForSelectedInst.length === 0)}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading ? 'Provisioning...' : 'Confirm Provisioning'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
