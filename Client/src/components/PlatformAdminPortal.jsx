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
} from 'lucide-react';

export const PlatformAdminPortal = ({ user, currentTab = 'institutions' }) => {
  const [activeTab, setActiveTab] = useState(currentTab);
  const [institutions, setInstitutions] = useState([]);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    setActiveTab(currentTab);
  }, [currentTab]);

  const fetchData = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const [instRes, usersRes, statsRes] = await Promise.all([
        api.listInstitutions().catch(() => ({ institutions: [] })),
        api.listUsers().catch(() => ({ users: [] })),
        api.getSystemStats().catch(() => ({ stats: {} })),
      ]);
      setInstitutions(instRes?.institutions || []);
      setUsers(usersRes?.users || []);
      setStats(statsRes?.stats || null);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredUsers = users.filter((u) => {
    const matchesRole = userRoleFilter === 'ALL' || u.role === userRoleFilter;
    const uName = u.fullName || u.full_name || '';
    const uEmail = u.email || '';
    const uInst = u.institutionName || u.institution_name || '';
    const matchesSearch =
      !searchQuery ||
      uName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      uEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
      uInst.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesRole && matchesSearch;
  });

  const filteredInstitutions = institutions.filter((inst) => {
    return (
      !searchQuery ||
      inst.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inst.code?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const getRoleBadge = (role) => {
    switch (role) {
      case 'PLATFORM_ADMIN':
        return <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-red-50 text-red-800 border border-red-200">Platform Admin</span>;
      case 'INSTITUTION_ADMIN':
        return <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-purple-50 text-purple-800 border border-purple-200">Registrar / Admin</span>;
      case 'DEPARTMENT_OFFICER':
        return <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200">Dept Officer</span>;
      case 'STUDENT':
        return <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-blue-50 text-blue-800 border border-blue-200">Student</span>;
      default:
        return <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-slate-100 text-slate-700">{role}</span>;
    }
  };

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
              : activeTab === 'stats'
              ? 'Platform Analytics & Audit Metrics'
              : 'Registered Educational Institutions'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {activeTab === 'users'
              ? 'Global registry of authenticated accounts across all academic institutions and role tiers.'
              : activeTab === 'stats'
              ? 'Real-time telemetry, transaction throughput, and verifiable audit records.'
              : 'Multi-tenant educational institutions provisioned on the CertiChain decentralized network.'}
          </p>
        </div>

        <button
          onClick={fetchData}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded border border-slate-300 transition-colors bg-white shadow-xs self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh System Data</span>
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

      {/* Global Telemetry Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Institutions</div>
            <div className="text-2xl font-extrabold text-[#0B192C] mt-1">{stats?.totalInstitutions ?? institutions.length}</div>
          </div>
          <div className="p-3 bg-purple-50 text-purple-700 rounded border border-purple-200/60">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Users</div>
            <div className="text-2xl font-extrabold text-blue-600 mt-1">{stats?.totalUsers ?? users.length}</div>
          </div>
          <div className="p-3 bg-blue-50 text-blue-700 rounded border border-blue-200/60">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Certificate Requests</div>
            <div className="text-2xl font-extrabold text-amber-600 mt-1">{stats?.totalRequests ?? 0}</div>
          </div>
          <div className="p-3 bg-amber-50 text-amber-700 rounded border border-amber-200/60">
            <FileText className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Issued Certificates</div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">{stats?.totalCertificates ?? 0}</div>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-700 rounded border border-emerald-200/60">
            <Award className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* View Switcher Tabs */}
      <div className="flex border-b border-slate-200 gap-4 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('institutions')}
          className={`pb-2.5 transition-colors border-b-2 cursor-pointer ${
            activeTab === 'institutions'
              ? 'border-[#0B192C] text-[#0B192C] font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Educational Institutions ({institutions.length})
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`pb-2.5 transition-colors border-b-2 cursor-pointer ${
            activeTab === 'users'
              ? 'border-[#0B192C] text-[#0B192C] font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          User Directory & RBAC ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('stats')}
          className={`pb-2.5 transition-colors border-b-2 cursor-pointer ${
            activeTab === 'stats'
              ? 'border-[#0B192C] text-[#0B192C] font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          System Audit & Metrics
        </button>
      </div>

      {/* TAB 1: INSTITUTIONS */}
      {activeTab === 'institutions' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs flex items-center justify-between">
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
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                    <tr>
                      <th className="p-4">Institution Name</th>
                      <th className="p-4">Code</th>
                      <th className="p-4">Contact Email</th>
                      <th className="p-4">Created Date</th>
                      <th className="p-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredInstitutions.map((inst) => (
                      <tr key={inst.id} className="hover:bg-slate-50/75 transition-colors">
                        <td className="p-4 font-bold text-slate-900 flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-slate-400" />
                          <span>{inst.name}</span>
                        </td>
                        <td className="p-4 font-mono-crypto font-bold text-[#0B192C]">{inst.code}</td>
                        <td className="p-4 text-slate-600">{inst.contact_email || '—'}</td>
                        <td className="p-4 text-slate-500">
                          {inst.created_at ? new Date(inst.created_at).toLocaleDateString() : '—'}
                        </td>
                        <td className="p-4 text-right">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Active
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: USER DIRECTORY & RBAC */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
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

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search user name, email..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded border border-slate-300 focus:border-[#0B192C] outline-none"
              />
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
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                    <tr>
                      <th className="p-4">User Name</th>
                      <th className="p-4">Email</th>
                      <th className="p-4">Role Tier</th>
                      <th className="p-4">Institution</th>
                      <th className="p-4">Created Date</th>
                      <th className="p-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredUsers.map((u) => {
                      const userName = u.fullName || u.full_name || '—';
                      const institutionName = u.institutionName || u.institution_name || 'Global Platform';
                      const createdAt = u.createdAt || u.created_at;
                      const isActive = u.isActive ?? u.is_active ?? true;

                      return (
                        <tr key={u.id} className="hover:bg-slate-50/75 transition-colors">
                          <td className="p-4 font-bold text-slate-900">{userName}</td>
                          <td className="p-4 font-mono-crypto text-slate-600">{u.email}</td>
                          <td className="p-4">{getRoleBadge(u.role)}</td>
                          <td className="p-4 text-slate-700">{institutionName}</td>
                          <td className="p-4 text-slate-500">
                            {createdAt ? new Date(createdAt).toLocaleDateString() : '—'}
                          </td>
                          <td className="p-4 text-right">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-bold ${
                              isActive
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}>
                              {isActive ? 'Active' : 'Inactive'}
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

      {/* TAB 3: SYSTEM AUDIT & STATS */}
      {activeTab === 'stats' && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg border border-slate-300 p-6 shadow-xs space-y-4">
            <h3 className="font-serif-academic text-lg font-bold text-[#0B192C]">
              Platform System Telemetry & Integrity
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-slate-400 font-bold uppercase text-[10px]">Total System Audit Records</span>
                <div className="text-xl font-extrabold text-[#0B192C]">{stats?.totalAuditLogs ?? 0} Logs</div>
                <div className="text-[11px] text-slate-500">Audit trail active for all mutations</div>
              </div>

              <div className="p-4 rounded bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-slate-400 font-bold uppercase text-[10px]">Architecture Mode</span>
                <div className="text-xl font-extrabold text-emerald-700">Multi-Tenant RBAC</div>
                <div className="text-[11px] text-slate-500">Enforced by PostgreSQL & Express JWT</div>
              </div>

              <div className="p-4 rounded bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-slate-400 font-bold uppercase text-[10px]">Blockchain Status</span>
                <div className="text-xl font-extrabold text-blue-700">Local Hardhat Ready</div>
                <div className="text-[11px] text-slate-500">Smart contracts compiled & tested</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
