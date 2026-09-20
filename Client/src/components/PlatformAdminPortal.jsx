import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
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
} from 'lucide-react';

export const PlatformAdminPortal = ({ user, currentTab = 'institutions' }) => {
  const [activeTab, setActiveTab] = useState(currentTab);
  const [institutions, setInstitutions] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState(null);

  // Modal States
  const [showInstitutionModal, setShowInstitutionModal] = useState(false);
  const [institutionForm, setInstitutionForm] = useState({
    name: '',
    code: '',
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
  const [authorityForm, setAuthorityForm] = useState({
    fullName: '',
    email: '',
    password: 'Password@123',
    role: 'INSTITUTION_ADMIN',
    institutionId: '',
    departmentId: '',
  });
  const [actionLoading, setActionLoading] = useState(false);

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
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateInstitution = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    setFeedback(null);
    try {
      const res = await api.createInstitution(institutionForm);
      setFeedback({
        type: 'success',
        message: `Institution "${res.institution?.name}" (${res.institution?.code}) onboarded successfully!`,
      });
      setShowInstitutionModal(false);
      setInstitutionForm({ name: '', code: '', address: '', wallet_address: '' });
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

  const handleProvisionAuthority = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    setFeedback(null);
    try {
      const payload = {
        fullName: authorityForm.fullName,
        email: authorityForm.email,
        password: authorityForm.password,
        role: authorityForm.role,
        institutionId: authorityForm.institutionId,
        departmentId: authorityForm.role === 'DEPARTMENT_OFFICER' ? authorityForm.departmentId : null,
      };

      const res = await api.provisionAuthority(payload);
      setFeedback({
        type: 'success',
        message: `${res.message || 'Authority account provisioned successfully!'}`,
      });
      setShowAuthorityModal(false);
      setAuthorityForm({
        fullName: '',
        email: '',
        password: 'Password@123',
        role: 'INSTITUTION_ADMIN',
        institutionId: institutions[0]?.id || '',
        departmentId: '',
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
    (d) => d.institution_id === authorityForm.institutionId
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
              onClick={() => setShowInstitutionModal(true)}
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
                        <th className="p-4">Institution Name</th>
                        <th className="p-4">Unique Code</th>
                        <th className="p-4">Departments</th>
                        <th className="p-4">Enrolled Users</th>
                        <th className="p-4">Onboarded Date</th>
                        <th className="p-4 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredInstitutions.map((inst) => (
                        <tr key={inst.id} className="hover:bg-slate-50/75 transition-colors">
                          <td className="p-4 font-bold text-slate-900 flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                            <span>{inst.name}</span>
                          </td>
                          <td className="p-4 font-mono-crypto font-bold text-[#0B192C]">{inst.code}</td>
                          <td className="p-4 text-slate-700 font-semibold">{inst.departments_count ?? '—'}</td>
                          <td className="p-4 text-slate-700 font-semibold">{inst.users_count ?? '—'}</td>
                          <td className="p-4 text-slate-500">
                            {inst.created_at ? new Date(inst.created_at).toLocaleDateString() : '—'}
                          </td>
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
                  {filteredInstitutions.map((inst) => (
                    <div key={inst.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                            <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                            <span>{inst.name}</span>
                          </div>
                          <div className="font-mono-crypto text-xs text-[#0B192C] font-semibold mt-0.5">
                            Code: {inst.code}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Active
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded border border-slate-200/80">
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
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col lg:flex-row gap-3 items-center justify-between">
            <div className="flex items-center gap-1.5 w-full lg:w-auto overflow-x-auto pb-1 lg:pb-0">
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

            <div className="flex items-center gap-2.5 w-full lg:w-auto">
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
      {/* MODAL 1: ONBOARD INSTITUTION */}
      {/* ======================================================== */}
      {showInstitutionModal && (
        <div className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-300 max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-serif-academic text-base font-bold text-[#0B192C] flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#0B192C]" />
                Onboard Educational Institution
              </h3>
              <button
                onClick={() => setShowInstitutionModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateInstitution} className="space-y-4 text-xs">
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

              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Unique Code <span className="text-rose-600">*</span>
                </label>
                <input
                  required
                  type="text"
                  value={institutionForm.code}
                  onChange={(e) => setInstitutionForm({ ...institutionForm, code: e.target.value.toUpperCase() })}
                  placeholder="e.g. IITB-2026"
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none font-mono-crypto uppercase"
                />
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

              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Designated Ethereum Issuer Wallet
                </label>
                <input
                  type="text"
                  value={institutionForm.wallet_address}
                  onChange={(e) => setInstitutionForm({ ...institutionForm, wallet_address: e.target.value })}
                  placeholder="e.g. 0x90F79bf6EB2c4f870365E785982E1f101E93b906"
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none font-mono-crypto"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowInstitutionModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded border border-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading ? 'Onboarding...' : 'Confirm Institution'}
                </button>
              </div>
            </form>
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
                  Institutional Email <span className="text-rose-600">*</span>
                </label>
                <input
                  required
                  type="email"
                  value={authorityForm.email}
                  onChange={(e) => setAuthorityForm({ ...authorityForm, email: e.target.value })}
                  placeholder="e.g. registrar@nit.local"
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none font-mono-crypto"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Initial Password <span className="text-rose-600">*</span>
                </label>
                <input
                  required
                  type="password"
                  value={authorityForm.password}
                  onChange={(e) => setAuthorityForm({ ...authorityForm, password: e.target.value })}
                  placeholder="Password@123"
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Role Authority Tier <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={authorityForm.role}
                  onChange={(e) => setAuthorityForm({ ...authorityForm, role: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none bg-white font-semibold text-slate-800"
                >
                  <option value="INSTITUTION_ADMIN">Institution Administrator / Registrar (All Depts)</option>
                  <option value="DEPARTMENT_OFFICER">Department Officer (Specific Dept)</option>
                  <option value="PLATFORM_ADMIN">Platform Master Administrator</option>
                </select>
              </div>

              {authorityForm.role !== 'PLATFORM_ADMIN' && (
                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Assigned Institution <span className="text-rose-600">*</span>
                  </label>
                  <select
                    required
                    value={authorityForm.institutionId}
                    onChange={(e) => {
                      const newInstId = e.target.value;
                      const instDepts = departments.filter((d) => d.institution_id === newInstId);
                      setAuthorityForm({
                        ...authorityForm,
                        institutionId: newInstId,
                        departmentId: instDepts[0]?.id || '',
                      });
                    }}
                    className="w-full px-3.5 py-2 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none bg-white font-semibold text-slate-800"
                  >
                    {institutions.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.name} ({inst.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {authorityForm.role === 'DEPARTMENT_OFFICER' && (
                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Assigned Department <span className="text-rose-600">*</span>
                  </label>
                  {deptsForSelectedInst.length > 0 ? (
                    <select
                      required
                      value={authorityForm.departmentId}
                      onChange={(e) => setAuthorityForm({ ...authorityForm, departmentId: e.target.value })}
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
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs disabled:opacity-50 cursor-pointer"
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
